import { assignWork, elapseWork, reserved, settleShifts, teamAction, validWorker, workforceStep } from './team.js';
import { agencyAction, listings, newAgency } from './agency.js';
import { availableCareer } from './careers.js';
import { addTransaction as entry, economy } from './economy.js';
import {
  capacity, dailyObjective, marketPrice, occupied, office, priceOf, productId, products,
  stockOf, suppliers, totalStock, unitCost,
} from './catalog.js';

export const SAVE_KEY = 'btb-living-world-v3';
const LEGACY_SAVE_KEYS = ['btb-build-your-team-v3', 'btb-first-mile-dispatch-v3', 'btb-first-mile-v3', 'btb-entrepreneur-v3', 'btb-bedroom-v2', 'btb-bedroom-v1'];
export const money = cents => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD',
}).format(cents / 100);

export function newGame(career = 'commerce') {
  return {
    version: 3, venue: career, ventures: career ? [career] : [], reputation: 50,
    accounts: { revenue: 0, expenses: 0, cashFlow: 0 }, debt: 0, agency: newAgency(), reviews: [],
    workers: [], interviews: [], personal: 50000, business: 0, minute: 480, day: 1,
    stock: 0, price: 2900,
    ads: 0, dispatchOrder: 0, orders: [], shipped: 0, nextOrder: 1, failed: false,
    ledger: [], office: false, officeVisited: false, funded: false, shippedToday: 0,
    deliveries: [], stockByProduct: { lamp: 0, notebook: 0 },
    prices: { lamp: products.lamp.market, notebook: products.notebook.market },
    lastMessage: career === 'agency' ? 'Visit the listing desk to sign your first property.'
      : career ? 'Tap the laptop to walk over. You have $500 to start.' : 'Choose how to invest your first $500.',
  };
}

export function loadGame(storage) {
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY) ?? LEGACY_SAVE_KEYS.map(key => storage.getItem(key)).find(Boolean) ?? 'null');
    const defaults = newGame();
    if (saved?.version === 1) {
      Object.assign(saved, {
        version: 2, office: false, officeVisited: false, shippedToday: 0, funded: saved.business > 0,
        stockByProduct: defaults.stockByProduct, prices: defaults.prices, deliveries: [],
      });
    }
    if (saved?.version === 2) {
      const { venue, ventures, reputation, accounts, debt, agency, reviews } = defaults;
      Object.assign(saved, { version: 3, venue, ventures, reputation, accounts, debt, agency, reviews });
      delete saved.hunger;
      delete saved.energy;
      delete saved.happiness;
    }
    if (saved?.version === 3) {
      saved.workers ??= [];
      saved.interviews ??= [];
    }
    if (saved?.version === 3 && saved.dispatchOrder === undefined) saved.dispatchOrder = 0;
    if (saved?.version === 3 && Object.entries(defaults).every(([key, value]) =>
      Array.isArray(value) ? Array.isArray(saved[key]) :
        typeof saved[key] === typeof value && (typeof value !== 'number' || Number.isFinite(saved[key])))) {
      const validProducts = ['lamp', 'notebook'].every(id =>
        Number.isSafeInteger(saved.stockByProduct?.[id]) && saved.stockByProduct[id] >= 0 &&
        Number.isSafeInteger(saved.prices?.[id]) && saved.prices[id] >= 900 && saved.prices[id] <= 9000);
      const validOrders = saved.orders.every(order => order && Number.isSafeInteger(order.id) &&
        Number.isSafeInteger(order.price) && order.price > 0 && typeof order.packed === 'boolean' &&
        Object.hasOwn(products, productId(order)));
      const validDeliveries = saved.deliveries.every(item => item && Object.hasOwn(products, item.product) &&
        Number.isSafeInteger(item.remaining) && item.remaining > 0 &&
        Number.isSafeInteger(item.quantity) && item.quantity > 0);
      const validCareer = saved.ventures.every(availableCareer) &&
        (saved.ventures.includes(saved.venue) || (!saved.venue && !saved.ventures.length));
      const validAgency = saved.agency && ['listings', 'market', 'showing', 'offer'].includes(saved.agency.stage) &&
        (saved.agency.stage === 'listings' || Object.hasOwn(listings, saved.agency.listing));
      if (validOrders && !saved.orders.some(order => order.id === saved.dispatchOrder && order.packed)) saved.dispatchOrder = 0;
      if (validProducts && validOrders && validDeliveries && validCareer && validAgency && saved.workers.length <= (saved.office ? 3 : 1) && saved.workers.every(validWorker) &&
          new Set(saved.workers.map(worker => worker.id)).size === saved.workers.length && saved.accounts &&
          Number.isInteger(saved.minute) && saved.minute >= 0 && saved.minute < 1440) return saved;
    }
  } catch {
    // Browser storage may be disabled or the save may be corrupt.
  }
  return newGame('');
}

function failIfInsolvent(state) {
  if (state.personal >= 0 && state.business >= 0) return;
  state.failed = true;
  state.lastMessage = 'Bankruptcy. You could not cover your bills. Start a new career from the menu.';
}

function advance(state, minutes, random) {
  let remaining = minutes;
  while (remaining > 0 && !state.failed) {
    assignWork(state);
    const minuteBefore = state.minute;
    const nextDelivery = state.deliveries.reduce((next, item) => Math.min(next, item.remaining), Infinity);
    const step = workforceStep(state, Math.min(remaining, 60 - (state.minute % 60), nextDelivery));
    remaining -= step;
    state.minute += step;
    if (state.minute === 1440) {
      state.minute = 0;
      state.day++;
      state.shippedToday = 0;
      if (state.shipped || totalStock(state) || state.orders.length || state.deliveries.length) entry(state, 'business', -200, 'Shop hosting', 'operations', 'commerce');
      if (state.office) entry(state, 'business', -office.rent, 'Office rent', 'operations', 'commerce');
      if (state.agency.brokerage) entry(state, 'business', -2000, 'Brokerage overhead', 'operations', 'agency');
      if (state.day >= 4 && state.ventures.includes('commerce') && state.office && state.day % 9 === 0) {
        entry(state, 'business', -1800, 'Carrier disruption surcharge', 'operations', 'commerce');
        state.lastMessage = 'A carrier disruption added an $18 operating surcharge.';
      }
      if (state.debt) entry(state, 'business', -Math.ceil(state.debt * economy(state.day).apr / 3650000), 'Revolving credit interest');
      failIfInsolvent(state);
    }

    for (const delivery of state.deliveries) {
      delivery.remaining -= step;
      if (delivery.remaining <= 0) {
        addStock(state, delivery.product, delivery.quantity);
        state.lastMessage = `${products[delivery.product].name} shipment delivered to your shelf.`;
      }
    }
    state.deliveries = state.deliveries.filter(item => item.remaining > 0);
    if (!state.failed) {
      elapseWork(state, step, minuteBefore, finishOrder, addStock);
      settleShifts(state, random);
      failIfInsolvent(state);
    }

    if (!state.failed && state.minute % 60 === 0 && state.minute >= 480 && state.minute <= 1320) {
      const market = economy(state.day);
      for (const [id, product] of Object.entries(products)) {
        const reserved = state.orders.filter(order => !order.packed && productId(order) === id).length;
        if (stockOf(state, id) <= reserved) continue;
        const price = priceOf(state, id);
        const chance = product.demand * (state.ads ? 1.9 : 1) * (marketPrice(state, id) / price) ** 2
          * market.demand * (0.8 + 0.004 * state.reputation) * (1 - (market.competitorCount - 3) * 0.065);
        if (random() < Math.min(0.93, chance)) {
          state.orders.push({ id: state.nextOrder++, product: id, price, packed: false, orderedAt: state.day * 1440 + state.minute });
          state.lastMessage = `New ${product.name.toLowerCase()} order. Pack it at the workbench.`;
        }
      }
    }
    state.ads = Math.max(0, state.ads - step);
  }
}

function addStock(state, id, quantity) {
  if (id === 'organizer') state.stock += quantity;
  else state.stockByProduct[id] += quantity;
}

function finishOrder(state, id, worker) {
  const index = state.orders.findIndex(order => order.id === id && order.packed);
  if (index === -1) return false;
  const order = state.orders[index];
  const postage = products[productId(order)].postage;
  if (state.business < postage) return false;
  entry(state, 'business', -postage, 'Shipping label', 'operations', 'commerce');
  state.orders.splice(index, 1);
  if (state.dispatchOrder === id) state.dispatchOrder = 0;
  entry(state, 'business', order.price, worker ? `Sale #${id} · ${worker}` : `Sale #${id}`, 'revenue', 'commerce');
  entry(state, 'business', -Math.round(order.price * 0.08), 'Marketplace fee', 'operations', 'commerce');
  state.shipped++;
  state.shippedToday++;
  const daily = dailyObjective(state);
  if (daily.shipped === daily.goal) entry(state, 'business', daily.reward, 'Daily marketplace bonus', 'revenue', 'commerce');
  const delayed = Number.isFinite(order.orderedAt) && state.day * 1440 + state.minute - order.orderedAt > 1440;
  state.reputation = Math.max(0, Math.min(100, state.reputation + (delayed ? -2 : 1)));
  state.reviews.unshift({ order: id, stars: delayed ? 2 : 5 });
  state.reviews.length = Math.min(8, state.reviews.length);
  state.lastMessage = worker ? `${worker} shipped order #${id}. Payment deposited.` : `Order #${id} shipped. Payment deposited.`;
  return true;
}

export function perform(current, action, value, random = Math.random) {
  if (current.failed) return current;
  if (action === 'start') return !current.venue && availableCareer(value) ? newGame(value) : current;
  if (!current.venue) return current;
  const state = structuredClone(current);
  const say = message => { state.lastMessage = message; };
  const spend = (account, amount, label, category) => {
    if (state[account] < amount) {
      say(`Insufficient ${account} funds.`);
      return false;
    }
    entry(state, account, -amount, label, category);
    return true;
  };
  const time = (minutes, announceOrders = false) => {
    const feedback = state.lastMessage;
    advance(state, minutes, random);
    if (!state.failed && !announceOrders) state.lastMessage = feedback;
  };
  if (action.startsWith('team-')) {
    teamAction(state, action, value);
    assignWork(state);
    failIfInsolvent(state);
    return state;
  }
  if (state.venue === 'agency' && ['buy', 'price', 'advertise', 'lease', 'visit-office', 'pack', 'stage', 'handoff', 'ship'].includes(action)) return current;
  if (action.startsWith('agency-')) {
    if (state.venue !== 'agency') return current;
    agencyAction(state, action, value, time, random);
    return state;
  }

  switch (action) {
    case 'travel':
      if (!state.ventures.includes(value)) return current;
      state.venue = value;
      say(value === 'agency' ? 'You arrived at the real estate agency.' : 'You arrived at your e-commerce workspace.');
      break;
    case 'diversify': {
      if (!availableCareer(value) || state.ventures.includes(value)) return current;
      const fee = value === 'agency' ? 7500 : 10000;
      if (spend('business', fee, 'New venture setup')) {
        state.ventures.push(value);
        say('Venture established. Visit it from the career menu.');
      }
      break;
    }
    case 'borrow':
      if (state.debt + 10000 > 30000 || state.reputation < 45) { say('The bank declined this draw.'); break; }
      state.debt += 10000;
      entry(state, 'business', 10000, 'Credit draw', 'financing');
      say('$100 drawn on your revolving business credit.');
      break;
    case 'repay': {
      const amount = Math.min(state.debt, Math.max(0, state.business), 10000);
      if (!amount) { say('No payment available.'); break; }
      entry(state, 'business', -amount, 'Principal repayment', 'financing');
      state.debt -= amount;
      say(`${money(amount)} of principal repaid.`);
      break;
    }

    case 'fund':
    case 'withdraw': {
      const from = action === 'fund' ? 'personal' : 'business';
      const to = action === 'fund' ? 'business' : 'personal';
      if (!Number.isSafeInteger(value) || value <= 0) return current;
      if (spend(from, value, 'Transfer out', 'transfer')) {
        entry(state, to, value, 'Transfer in', 'transfer');
        if (action === 'fund') state.funded = true;
        say(`Transferred ${money(value)} to ${to}.`);
      }
      break;
    }
    case 'buy': {
      const { product = 'organizer', supplier = 'local' } = value ?? {};
      if (!Object.hasOwn(products, product) || !Object.hasOwn(suppliers, supplier)) return current;
      const { quantity, minutes } = suppliers[supplier];
      if (occupied(state) + quantity > capacity(state)) { say('The shelf is full. Ship orders to free space.'); break; }
      if (!spend('business', Math.round(unitCost(product, supplier, state) * quantity), `${products[product].name} ×${quantity}`)) break;
      state.deliveries.push({ product, quantity, remaining: minutes });
      say(supplier === 'local'
        ? `${quantity} units delivered to your storage shelf.`
        : `${quantity} units ordered. Delivery in ${minutes / 60} hours.`);
      if (supplier === 'local') time(minutes);
      break;
    }
    case 'price': {
      const { product = 'organizer', price = value } = typeof value === 'object' && value !== null ? value : {};
      if (!Object.hasOwn(products, product) || !Number.isSafeInteger(price) || price < 900 || price > 9000) return current;
      if (product === 'organizer') state.price = price;
      else state.prices[product] = price;
      say(`Listing updated to ${money(price)}.`);
      break;
    }
    case 'visit-office':
      if (!state.office) return current;
      state.officeVisited = true;
      say('Office tour complete. Your second computer is ready.');
      break;
    case 'lease':
      if (state.office) break;
      if (state.shipped < 5 || state.business < office.cost + office.reserve) {
        say('Ship five orders and save $190 in the business account to lease the office.');
        break;
      }
      entry(state, 'business', -office.cost, 'Office deposit');
      state.office = true;
      say('Office unlocked. Walk through the open side of the room to see your new workspace.');
      break;
    case 'advertise':
      if (state.ads > 0) { say('Your campaign is already active.'); break; }
      if (spend('business', 1000, 'Advertising campaign')) {
        state.ads = 480;
        say('Campaign live for eight in-game hours.');
      }
      break;
    case 'wait':
      say('Two hours passed.');
      time(120, true);
      break;
    case 'tick':
      time(1, true);
      break;
    case 'pack': {
      if (state.workers.some(worker => worker.active?.kind === 'pack' && worker.active.bay === 0)) {
        say('An employee is using this packing bench.'); break;
      }
      const order = state.orders.find(item => !item.packed && !reserved(state, item.id));
      if (!order) { say('No orders to pack yet.'); break; }
      order.packed = true;
      addStock(state, productId(order), -1);
      say(`Order #${order.id} packed. Take it to the shipping shelf.`);
      time(30);
      break;
    }
    case 'stage': {
      if (state.dispatchOrder) return current;
      if (state.workers.some(worker => worker.active?.kind === 'ship')) {
        say('An employee is using the loading bay.'); break;
      }
      const order = state.orders.find(item => item.packed && !reserved(state, item.id));
      if (!order) { say('Pack an order before calling the carrier.'); break; }
      if (state.business < products[productId(order)].postage) { say('Insufficient business funds for postage.'); break; }
      state.dispatchOrder = order.id;
      say(`Carrier dispatched for order #${order.id}. Meet them at the loading bay.`);
      break;
    }
    case 'handoff':
    case 'ship': {
      if (action === 'handoff' && (!state.dispatchOrder || state.dispatchOrder !== value)) return current;
      const order = state.orders.find(item => item.packed && !reserved(state, item.id) &&
        (!state.dispatchOrder || item.id === state.dispatchOrder));
      if (!order) { say('Pack an unassigned order before shipping.'); break; }
      if (!finishOrder(state, order.id)) { say('Insufficient business funds for postage.'); break; }
      time(20);
      break;
    }
    default:
      return current;
  }
  assignWork(state);
  return state;
}
