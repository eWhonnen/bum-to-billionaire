import { addTransaction, economy } from './economy.js';

export const listings = {
  studio: { name: 'Juniper Studio', asking: 12500000, minimum: 0.91, appeal: 0.71, fee: 2200 },
  terrace: { name: 'Oak Terrace', asking: 22600000, minimum: 0.95, appeal: 0.56, fee: 3500 },
  duplex: { name: 'Harbor Duplex', asking: 31900000, minimum: 0.97, appeal: 0.45, fee: 4800 },
};

export const newAgency = () => ({ stage: 'listings', listing: null, sales: 0, offer: 0, brokerage: false });
export const commission = (price, brokerage = false) => Math.round(price * (brokerage ? 0.025 : 0.012));

export function agencyObjective(state) {
  const steps = {
    listings: ['Choose a listing at the agency desk', 'agencyDesk'],
    market: ['Recruit a buyer at the agency desk', 'agencyDesk'],
    showing: ['Meet the buyer at the showing', 'showing'],
    offer: ['Negotiate the offer at the closing table', 'closing'],
  };
  const [text, station] = steps[state.agency.stage];
  return { text, station };
}

export function agencyAction(state, action, value, time, random) {
  const job = state.agency;
  const listing = listings[job.listing];
  const market = economy(state.day);
  const say = text => { state.lastMessage = text; };
  function spend(amount, label) {
    if (state.business < amount) { say('Insufficient business funds. Transfer cash at the agency desk.'); return false; }
    addTransaction(state, 'business', -amount, label);
    return true;
  }
  switch (action) {
    case 'agency-release':
      if (job.stage === 'listings') return;
      job.stage = 'listings';
      job.listing = null;
      job.offer = 0;
      say('Listing released. Any campaign fees remain spent.');
      return;
    case 'agency-list':
      if (job.stage !== 'listings' || !Object.hasOwn(listings, value)) return;
      job.listing = value;
      job.stage = 'market';
      say('Listing signed. Recruit a buyer to schedule a showing.');
      return;
    case 'agency-lead':
      if (job.stage !== 'market') return;
      if (value === 'campaign') {
        if (!spend(Math.round(listing.fee * market.costs), 'Listing campaign')) return;
        time(120);
      } else if (value === 'network') time(360);
      else return;
      if (state.failed) return;
      if (random() < Math.min(0.95, listing.appeal * market.demand + (value === 'campaign' ? 0.22 : 0) +
          (state.reputation - 50) * 0.004 - (market.competitorCount - 3) * 0.035)) {
        job.stage = 'showing';
        say('A qualified buyer booked a showing. Meet them on the terrace.');
      } else say('No qualified leads this round. Try networking again or pay for a campaign.');
      return;
    case 'agency-show':
      if (job.stage !== 'showing') return;
      time(90);
      if (state.failed) return;
      if (random() > Math.min(0.96, 0.79 * market.demand + state.reputation * 0.002)) {
        job.stage = 'market';
        state.reputation = Math.max(0, state.reputation - 1);
        say('The buyer walked away after the showing. The listing is still active.');
        return;
      }
      job.offer = Math.round(listing.asking * (listing.minimum + (random() - 0.40) * 0.09));
      job.stage = 'offer';
      say('The buyer submitted an offer. Head to the closing table.');
      return;
    case 'agency-negotiate': {
      if (job.stage !== 'offer' || !['accept', 'counter'].includes(value)) return;
      const amount = value === 'counter' ? Math.max(job.offer, Math.round(listing.asking * (listing.minimum + 0.035))) : job.offer;
      const sellerMinimum = listing.asking * listing.minimum;
      if (value === 'accept' && amount < sellerMinimum) { say('The seller’s reserve is higher. Counter to keep the deal alive.'); return; }
      time(180);
      if (state.failed) return;
      if (value === 'counter' && random() >= Math.min(0.93, 0.58 * market.demand + state.reputation * 0.003)) {
        job.stage = 'market';
        job.offer = 0;
        state.reputation = Math.max(0, state.reputation - 2);
        say('The buyer rejected the counter. Find a new buyer.');
        return;
      }
      addTransaction(state, 'business', commission(amount, job.brokerage), 'Closing commission', 'revenue');
      job.sales++;
      job.stage = 'listings';
      job.listing = null;
      job.offer = 0;
      state.reputation = Math.min(100, state.reputation + 6);
      say('Sale closed. Commission deposited into your business account.');
      return;
    }
    case 'agency-brokerage':
      if (job.brokerage || job.sales < 3) { say('Close three sales to qualify for your own brokerage.'); return; }
      if (spend(220000, 'Brokerage setup')) {
        job.brokerage = true;
        say('Brokerage established. You now retain the full commission split.');
      }
      return;
    default:
      return;
  }
}
