import { foley } from './foley.js';
import { teamPanel } from './team-panel.js';
import { reserved, scheduled } from './team.js';
import { ambientAudio, audioContext, icon, streetMix } from './interface.js';
import { agencyObjective, commission, listings } from './agency.js';
import { agencyStations } from './agency-room.js';
import { careers } from './careers.js';
import { economy, valuation } from './economy.js';
import { createRoom, officeDesk, stations } from './room.js';
import { loadGame, money, newGame, perform, SAVE_KEY } from './simulation.js';
import {
  capacity, dailyObjective, marketPrice, objective, occupied, office, priceOf,
  productId, products, stockOf, suppliers, totalStock, unitCost,
} from './catalog.js';

const $ = id => document.getElementById(id);
const personal = $('personal');
const business = $('business');
const day = $('day');
const time = $('time');
const message = $('message');
const interact = $('interact');
const panel = $('panel');
const region = $('region');
const reputation = $('reputation');
const locationTitle = $('location');
const phoneDot = $('phone-dot');
const notifications = [];
document.querySelectorAll('[data-icon]').forEach(button => button.insertAdjacentHTML('afterbegin', icon(button.dataset.icon)));
let timeSpeed = 1, teamTab = 'Recruitment', selectedWorker;
let state = loadGame({ getItem: key => window.localStorage.getItem(key) });
let room, nearby, active, tab = 'shop', elapsed = 0, audio, selected = 'organizer', marker;
let muted = false;
const keys = new Set();
const joystick = $('joystick');
const thumb = joystick.firstElementChild;
let pointer = null;
const touch = { x: 0, y: 0 };
const canvas = document.querySelector('canvas');
const wayfinder = $('wayfinder');
const objectiveButton = $('objective');
const daily = $('daily');

function play(kind = 'tap') {
  if (muted) return;
  audio ||= audioContext();
  if (!audio) return;
  foley(audio, kind);
  const notes = {
    tap: [450, 520], fail: [220, 147], pack: [167, 220, 330],
    ship: [392, 494, 659], greet: [370, 454], stage: [313, 313, 580], sign: [392, 494, 659],
    lease: [262, 392, 523, 659], reward: [330, 440, 554, 659, 880],
  }[kind] ?? [450, 520];
  for (const [index, pitch] of notes.entries()) {
    const start = audio.currentTime + index * 0.064;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = kind === 'pack' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(pitch, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.036, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.13);
  }
  if (kind === 'ship' || kind === 'lease') navigator.vibrate?.(35);
}

function refresh() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    message.dataset.save = 'Unavailable';
  }
  personal.textContent = money(state.personal);
  business.textContent = money(state.business);
  day.textContent = `Day ${state.day}`;
  time.textContent = `${String(Math.floor(state.minute / 60)).padStart(2, '0')}:${String(state.minute % 60).padStart(2, '0')}`;
  const market = economy(state.day);
  region.textContent = `${market.season} · ${market.conditions}`;
  reputation.textContent = `REP ${state.reputation}`;
  locationTitle.textContent = state.venue === 'agency' ? 'JUNIPER AGENCY' : state.office ? 'FIRST MILE · ANNEX' : 'FIRST MILE STUDIO';
  message.textContent = state.lastMessage + (message.dataset.save ? ' Saving is unavailable.' : '');
  const next = state.venue === 'agency' ? agencyObjective(state) : objective(state);
  const target = [...stations, officeDesk, ...agencyStations].find(station => station.id === next.station);
  marker = state.failed || !state.venue ? undefined : target;
  objectiveButton.textContent = state.failed ? 'Career ended' : state.venue ? next.text : 'Choose a career';
  objectiveButton.disabled = !marker;
  const today = dailyObjective(state);
  daily.textContent = state.venue === 'agency' ? `${state.agency.sales} closings · ${state.agency.brokerage ? 'Brokerage established' : state.agency.sales < 3 ? `${3 - state.agency.sales} more to qualify for a brokerage` : 'Brokerage available at the listing desk'}` : today.shipped >= today.goal ? 'Daily shipping goal complete'
    : `Today · ${today.shipped}/${today.goal} shipped · ${money(today.reward)} bonus`;
  const ready = state.orders.filter(order => order.packed).length;
  phoneDot.hidden = !state.orders.length && !notifications.length;
  phoneDot.textContent = ready || state.orders.length || '•';
  const teamControl = $('team');
  teamControl.hidden = !state.ventures.includes('commerce');
  $('team-count').textContent = state.workers.filter(worker => scheduled(worker, state.minute)).length || '';
  room?.update(state);
}

const titles = {
  team: 'First Mile Team', title: 'Bum to Billionaire', phone: 'Phone', credits: 'Asset credits', laptop: 'Shop Studio', pack: 'Packing desk', storage: 'Shipping shelf', menu: 'Career menu',
  careers: 'Choose your starting career', agencyDesk: 'Listings and clients', showing: 'Showing terrace',
  closing: 'Closing table', finances: 'Business finance',
};
const button = (action, label, value) => `<button data-action="${action}"${value ? ` data-value="${value}"` : ''}>${label}</button>`;
const careerName = id => careers.find(career => career.id === id)?.name;
const titleScreen = () => `<div class="title-scene">
  <p class="title-location">HARBOR DISTRICT</p>
  <h1>Bum to<br><em>Billionaire</em></h1>
  <p class="title-subtitle">Build a business from your first $500.</p>
  ${button('enter', state.venue ? 'Continue career' : 'Start career')}
</div>`;

const careerCards = () => `<p class="career-intro">Choose where to start with $500.</p><div class="careers">${careers.map(career =>
  `<article class="career ${career.playable ? 'career-live' : ''}">
  ${career.playable ? `<span class="career-icon">${icon(career.id === 'agency' ? 'key' : 'box')}</span>` : ''}
  <h3>${career.name}</h3><p>${career.description}</p>
  ${career.playable ? button('start', `Start as ${career.name.toLowerCase()}`, career.id) : '<small>In development</small>'}</article>`).join('')}</div>`;

function phone() {
  const pending = state.orders.filter(order => !order.packed).length;
  const dispatch = state.orders.filter(order => order.packed).length;
  const recent = notifications.length ? notifications.map((_, i) =>
    `<li><small>${notifications[i].sender}</small><strong data-notice="${i}"></strong></li>`).join('') : '';
  return `<div class="phone-home">
    <div class="phone-apps">
      ${button('phone-go', `${icon('pin')} Follow objective`)}
      ${state.venue === 'commerce' ? button('phone-desk', `${icon('box')} Call supplier`) : ''}
      ${state.venue === 'commerce' && dispatch ? button('phone-carrier', `${icon('phone')} Call carrier`) : ''}
      ${button('wait', `${icon('fast')} Next 2 hours`)}
    </div>
    <h3>Messages</h3>
    <ul class="messages">
      ${state.venue === 'commerce' ? `<li><small>ORDER DESK</small><strong>${pending} to pack · ${dispatch} ready for dispatch</strong></li>` : ''}
      ${recent}
      <li><small>LOCAL MARKET</small><strong>${economy(state.day).conditions} market · Day ${state.day}</strong></li>
    </ul>
  </div>`;
}

function notification(sender, text) {
  notifications.unshift({ sender, text });
  if (notifications.length > 5) notifications.pop();
}

let rewardTimeout;
function reward(text, detail) {
  const element = $('reward');
  element.replaceChildren();
  const amount = document.createElement('strong');
  amount.textContent = text;
  const label = document.createElement('small');
  label.textContent = detail;
  element.append(amount, label);
  element.classList.remove('active');
  requestAnimationFrame(() => element.classList.add('active'));
  clearTimeout(rewardTimeout);
  rewardTimeout = setTimeout(() => element.classList.remove('active'), 2750);
}

function finance() {
  const market = economy(state.day);
  const { revenue, expenses, cashFlow } = state.accounts;
  return `<p>Cash revenue <strong>${money(revenue)}</strong> · Operating outflows <strong>${money(expenses)}</strong></p>
    <p>Cash operating result <strong>${money(revenue - expenses)}</strong> · Net cash flow before owner transfers <strong>${money(cashFlow)}</strong></p>
    <p>Indicative business value <strong>${money(valuation(state))}</strong> · Credit balance <strong>${money(state.debt)}</strong></p>
    <div class="actions">${button('fund', 'Invest $100')}${button('withdraw', 'Draw $25')}
    ${button('borrow', 'Borrow $100')}${button('repay', 'Repay up to $100')}</div>
    <p class="hint">Variable credit APR ${(market.apr / 100).toFixed(2)}% · $300 credit limit. Interest accrues daily. Revenue and outflows are tracked on a cash basis since 0.4.</p>
    <h3>Recent transactions</h3><ul class="ledger" id="ledger"></ul>`;
}

function agencyDeskPanel() {
  const job = state.agency;
  const listing = listings[job.listing];
  const opportunities = Object.entries(listings).map(([id, home]) =>
    `<article class="career"><h3>${home.name}</h3><p>Asking ${money(home.asking)} · Commission at asking ${money(commission(home.asking, job.brokerage))}</p>
    ${button('agency-list', `Sign ${home.name} listing`, id)}</article>`).join('');
  const marketing = listing && job.stage === 'market'
    ? `<p>Active listing · ${listing.name}</p><div class="actions">
       ${button('agency-lead', 'Network for leads · 6 hours', 'network')}
       ${button('agency-lead', `Run a campaign · ${money(Math.round(listing.fee * economy(state.day).costs))}`, 'campaign')}</div>`
    : '<p>Follow the career objective to finish the active deal.</p>';
  return (job.stage === 'listings' ? `<div class="careers">${opportunities}</div>` : marketing + button('agency-release', 'Release active listing'))
    + `<div class="actions">${button('finances', 'Open business finance')}${job.brokerage ? ''
      : button('agency-brokerage', 'Open brokerage · $2,200')}</div>
    <p class="hint">${job.brokerage ? 'You retain 2.5% of each sale and pay $20 per day in overhead.'
      : 'Starter agents retain 1.2% of the sale. Close 3 sales to unlock a brokerage.'}</p>`;
}

function closingPanel() {
  const job = state.agency;
  if (job.stage !== 'offer') return '<p>Bring an active buyer offer to this table.</p>';
  const listing = listings[job.listing];
  const minimum = Math.round(listing.asking * listing.minimum);
  return `<p>${listing.name} · Buyer offer <strong>${money(job.offer)}</strong></p>
    <p>Seller reserve ${money(minimum)} · Accepting pays ${money(commission(job.offer, job.brokerage))} if the reserve is met.</p>
    <p class="hint">A counter clears the reserve but can lose the buyer. Demand and reputation affect the odds.</p>
    <div class="actions">${button('agency-negotiate', 'Accept and close', 'accept')}
    ${button('agency-negotiate', 'Send counteroffer', 'counter')}</div>`;
}
const packedCount = () => state.orders.filter(order => order.packed).length;
function laptop() {
  const tabs = [['shop', 'Store'], ['orders', 'Orders'], ['bank', 'Bank'], ['lease', 'Property']];
  const bar = '<div class="tabs" role="tablist" aria-label="Laptop applications">' + tabs.map(([id, label]) =>
    `<button role="tab" aria-selected="${id === tab}" data-tab="${id}">${label}</button>`).join('') + '</div>';
  const bank = finance();
  const orders = `<p>${state.orders.length - packedCount()} to pack · ${packedCount()} ready to ship · ${state.shipped} shipped</p>
    <p class="hint">Pack at the workbench, then ship from the shelf. Each order keeps its original sale price.</p>
    <ul class="ledger">${state.orders.map(order => `<li>#${order.id} · ${products[productId(order)].name} · ${money(order.price)} · ${order.packed ? 'Packed' : 'Awaiting packing'}</li>`).join('')}</ul>
    ${state.deliveries.length ? '<h3>Incoming inventory</h3><ul class="ledger">' + state.deliveries.map(item =>
      `<li>${item.quantity} × ${products[item.product].name} · ${item.remaining} min</li>`).join('') + '</ul>' : ''}
    ${state.reviews.length ? '<h3>Recent customer reviews</h3><ul class="ledger">' + state.reviews.map(review =>
      `<li>#${Number(review.order)} · ${Number(review.stars)}/5 · ${review.stars === 5 ? 'Quick fulfillment' : 'Delivery took too long'}</li>`).join('') + '</ul>' : ''}
    <div class="actions">${button('wait', 'Advance 2 hours')}</div>`;
  const product = products[selected];
  const price = priceOf(state, selected);
  const net = price - Math.round(price * 0.08) - product.postage;
  const margin = net - unitCost(selected, 'local', state);
  const wholesaleMargin = net - unitCost(selected, 'wholesale', state);
  const options = Object.entries(products).map(([id, item]) =>
    `<option value="${id}" ${id === selected ? 'selected' : ''}>${item.name}</option>`).join('');
  const shop = `<p><label class="picker">Product listing<select id="product">${options}</select></label></p>
    <p>${stockOf(state, selected)} units in stock · ${occupied(state)}/${capacity(state)} spaces committed</p>
    <p class="hint">Market price ${money(marketPrice(state, selected))} · Shipping ${money(product.postage)} · Marketplace fee 8%.</p>
    <form id="price-form"><label>Listing price in USD<input name="price" type="number" inputmode="decimal" min="9" max="90" step="0.01" value="${price / 100}" required></label><button>Update price</button></form>
    <h3>Suppliers</h3>
    <p class="hint">Local · 5 units in 30 game minutes · ${money(margin)} contribution per sale.<br>Wholesale · 8 units in 3 game hours · ${money(wholesaleMargin)} contribution per sale.</p>
    <div class="actions">${button('buy', `Buy 5 units · ${money(unitCost(selected, 'local', state) * suppliers.local.quantity)}`)}
    ${button('wholesale', `Order 8 units · ${money(unitCost(selected, 'wholesale', state) * suppliers.wholesale.quantity)}`)}
    ${button('advertise', state.ads ? 'Campaign active' : 'Run ads · $10')}</div>
    <p class="hint">Demand changes daily. Buyers compare your listing with the market price during trading hours, 08:00–22:00.</p>`;
  const lease = state.office ? '<p>Your office is open. Use the extra workspace to the right of the bedroom.</p>'
    : `<p><strong>Studio office</strong> · ${money(office.cost)} deposit · ${money(office.rent)} daily rent</p>
       <p>Includes a second computer and room for ${office.capacity} units. Qualify with five shipments and ${money(office.cost + office.reserve)} in business cash.</p>
       <p class="hint">${Math.min(5, state.shipped)}/5 shipments · ${money(state.business)} available</p>${button('lease', 'Lease studio office')}`;
  return bar + `<div class="app-body">${{ shop, orders, bank, lease }[tab]}</div>`;
}

function renderPanel() {
  const contents = {
    title: titleScreen,
    team: () => teamPanel(state, teamTab, selectedWorker, money),
    phone,
    credits: () => `<p>Character, truck, package and pallet by Quaternius. Taxi by Kay Lousberg. Textured models and surfaces from Poly Haven.</p>
      <p><a href="https://poly.pizza/m/wn85Xr9lM3">Planter &amp; Bushes</a> by J-Toastie and <a href="https://poly.pizza/m/PbjJ35eNTs">Small Pot Plant</a> by Nick Slough are licensed under <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. The game scales and places both models.</p>
      <p><a href="https://poly.pizza/m/snDq7v3GRO">Pallet Truck</a> by KolosStudios and <a href="https://poly.pizza/m/eFQ60hneKwL">Traffic Cone</a> by Adam Marc Williams are licensed under <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. The game scales and places both models.</p>
      <p>New office and warehouse props by jeff cobesign, Jarlan Perez, Sierra Maple, Poly by Google, and J-Toastie. Source links and CC BY 3.0 terms are in the <a href="https://ewhonnen.github.io/bum-to-billionaire/playtest/media/asset-licenses.md">full license record</a>.</p>`,
    laptop,
    pack: () => `<p>${state.orders.filter(order => !order.packed && !reserved(state, order.id)).length} unassigned orders awaiting packing.</p>${button('pack', 'Pack one order')}`,
    storage: () => `<p>${totalStock(state)} units in stock · ${packedCount()} parcels ready.</p>${button('stage', state.orders.some(order => order.packed && !reserved(state, order.id)) ? 'Collect one parcel · ' + money(products[productId(state.orders.find(order => order.packed))].postage) : 'Collect one parcel')}`,
    careers: careerCards,
    agencyDesk: agencyDeskPanel,
    showing: () => state.agency.stage === 'showing'
      ? `<p>A buyer is waiting for the ${listings[state.agency.listing].name} showing.</p>${button('agency-show', 'Host the showing')}`
      : '<p>Schedule a showing at the listing desk to meet a buyer here.</p>',
    closing: closingPanel,
    finances: finance,
    menu: () => {
      const market = economy(state.day);
      const ventures = careers.filter(career => career.playable).map(career => {
        if (state.venue === career.id) return '';
        if (state.ventures.includes(career.id)) return button('travel', `Visit ${career.id === 'agency' ? 'the agency' : 'e-commerce'}`, career.id);
        return button('diversify', `Open ${career.id === 'agency' ? 'agency · $75' : 'e-commerce · $100'}`, career.id);
      }).join('');
      return `<p>${careerName(state.venue)} · ${market.region} · Local market ${market.conditions.toLowerCase()} · ${market.competitorCount} active competitors</p>
      <p class="hint">Tap furniture to interact or use the joystick. Operating businesses share the clock and treasury. Online orders continue arriving while you visit the agency.</p>
      <p class="hint">${market.competitors.map(rival => rival.name + ' · ' + rival.status).join('<br>')}</p>
      <div class="actions">${button('wait', 'Wait 2 hours')}${button('finances', 'Business finance')}${ventures}
      ${button('mute', muted ? 'Unmute' : 'Mute')}${button('credits', 'Asset credits')}${button('restart', 'Restart career')}</div>`;
    },
  };
  panel.innerHTML = active === 'title' ? titleScreen() :
    `<div class="panel-head"><h2 id="panel-title">${titles[active]}</h2>${active === 'careers' ? '' : button('close', icon('close'))}</div>${contents[active]()}<p id="panel-status" role="status"></p>`;
  panel.querySelector('[data-action="close"]')?.setAttribute('aria-label', 'Close');
  panel.toggleAttribute('data-title', active === 'title');
  panel.toggleAttribute('data-phone', active === 'phone');
  panel.toggleAttribute('data-team', active === 'team');
  panel.setAttribute('aria-label', active === 'title' ? 'Bum to Billionaire title screen' : titles[active]);
  panel.querySelectorAll('[data-notice]').forEach(element => { element.textContent = notifications[Number(element.dataset.notice)].text; });
  panel.toggleAttribute('data-laptop', active === 'laptop');
  panel.toggleAttribute('data-careers', active === 'careers');
  if ($('panel-status')) $('panel-status').textContent = state.lastMessage;
  const ledger = $('ledger');
  if (ledger) {
    for (const item of state.ledger) {
      const row = document.createElement('li');
      row.textContent = `Day ${item.day} · ${item.account}${item.venue ? ' · ' + (item.venue === 'agency' ? 'Agency' : 'Commerce') : ''} · ${money(item.amount)} · ${item.label}`;
      ledger.append(row);
    }
  }
  if (state.failed && active !== 'title') {
    panel.querySelectorAll('[data-action], form button').forEach(control => {
      control.disabled = !['close', 'restart', 'mute'].includes(control.dataset.action);
    });
  }
}

function open(id, station) {
  active = id;
  $('world').classList.toggle('title-mode', id === 'title');
  keys.clear();
  resetJoystick();
  if (room) {
    room.input.x = room.input.y = 0;
    room.cancelWalk();
    if (id === 'laptop' || id === 'agencyDesk') room.animate('laptop', Infinity, station);
    else if (room) room.clearAction();
  }
  renderPanel();
  if (!panel.open) panel.showModal();
}
function change(action, value) {
  const previous = state;
  state = perform(state, action, value);
  const laborPaid = state.workers.reduce((sum, worker) => sum + worker.paid, 0)
    - previous.workers.reduce((sum, worker) => sum + worker.paid, 0);
  if (laborPaid > 0) notification('FIRST MILE PAYROLL', `${money(laborPaid)} paid in wages`);
  if (state.shipped > previous.shipped && !['ship', 'handoff'].includes(action)) {
    notification('FIRST MILE TEAM', `${state.shipped - previous.shipped} team shipment(s) completed`);
  }
  if (state.workers.length > previous.workers.length) {
    notification('FIRST MILE TEAM', 'New employee on the floor.');
    reward('New hire', 'TEAM EXPANDED');
    room?.spotlight('hire');
    play('reward');
  }
  if (state.dispatchOrder && !previous.dispatchOrder) {
    notification('CARRIER', `Pickup booked · order #${state.dispatchOrder}`);
  }
  if (state.shipped > previous.shipped) {
    const milestone = state.shipped === 1 || state.shipped === 5;
    const proceeds = state.business - previous.business;
    reward((proceeds > 0 ? '+' : '') + money(proceeds), milestone ? (state.shipped === 1 ? 'FIRST SHIPMENT' : 'FIVE SHIPMENTS') : 'DISPATCH COMPLETE');
    notification('CARRIER', `Parcel accepted · ${state.shipped} shipped`);
    if (milestone) { play('reward'); if (action === 'handoff') room?.spotlight('ship'); }
  } else if (state.agency.sales > previous.agency.sales) {
    const proceeds = state.business - previous.business;
    reward((proceeds > 0 ? '+' : '') + money(proceeds), 'COMMISSION DEPOSITED');
    notification('JUNIPER AGENCY', 'The commission has cleared.');
    room?.spotlight('close');
  } else if (state.office && !previous.office) {
    reward('Annex unlocked', 'WORKSPACE EXPANDED');
    notification('PROPERTY', 'The annex is ready. Walk into your new workspace.');
    room?.spotlight('lease');
  }
  if (state.orders.length > previous.orders.length && state.shipped === previous.shipped) {
    notification('ORDER DESK', `${state.orders.length} active orders · check the workbench.`);
  }
  refresh();
  const animated = {
    pack: packedCount() > previous.orders.filter(order => order.packed).length,
    ship: state.shipped > previous.shipped,
    greet: action === 'agency-show' && previous.agency.stage === 'showing',
    sign: action === 'agency-negotiate' && state.agency.sales > previous.agency.sales,
  };
  const animation = action === 'handoff' ? 'ship' : action === 'agency-show' ? 'greet' : action === 'agency-negotiate' ? 'sign' : action;
  if (animated[animation] && !state.failed) {
    panel.close();
    room?.animate(animation, 1.45);
    message.classList.remove('feedback');
    requestAnimationFrame(() => message.classList.add('feedback'));
  }
  if (action !== 'tick') {
    const failed = state.failed || /Insufficient|employee is using|No orders|before shipping|shelf is full|Ship five|declined|rejected|walked away|No qualified/.test(state.lastMessage);
    play(failed ? 'fail' : animation);
  }
  if (state.failed && (!panel.open || active !== 'menu')) open('menu');
  else if (panel.open) renderPanel();
}

function useStation(station = nearby) {
  if (station && !state.failed && !panel.open) {
    if (station.id === 'pack' && state.orders.some(order => !order.packed && !reserved(state, order.id))) {
      change('pack');
      return;
    }
    if (station.id === 'storage' && state.orders.some(order => order.packed && !reserved(state, order.id))) {
      change('stage');
      if (state.dispatchOrder) message.textContent = state.lastMessage = 'Carry the parcel to the loading bay.';
      return;
    }
    if (station.id === 'dock') {
      if (state.dispatchOrder && room.carrierReady()) change('handoff', state.dispatchOrder);
      else if (state.dispatchOrder) message.textContent = 'The carrier is pulling in.';
      else message.textContent = 'Collect a packed parcel from the shipping shelf to call the carrier.';
      return;
    }
    play();
    if (station === officeDesk) {
      state = perform(state, 'visit-office');
      refresh();
    }
    open(station === officeDesk ? 'laptop' : station.id, station);
  }
}

$('menu').addEventListener('click', () => open('menu'));
$('phone').addEventListener('click', () => open('phone'));
function openTeam(id) {
  selectedWorker = id ?? selectedWorker;
  teamTab = state.workers.length ? 'Roster' : 'Recruitment';
  open('team');
}
$('team').addEventListener('click', () => openTeam());
$('clock').addEventListener('click', event => {
  const button = event.target.closest('[data-speed]');
  if (!button) return;
  timeSpeed = Number(button.dataset.speed);
  for (const control of $('clock').querySelectorAll('[data-speed]')) {
    control.setAttribute('aria-pressed', Number(control.dataset.speed) === timeSpeed);
  }
  play();
});
document.addEventListener('visibilitychange', () => ambientAudio(!document.hidden && !muted && state.venue && active !== 'title'));
interact.addEventListener('click', () => useStation());
objectiveButton.addEventListener('click', () => { if (marker && !state.failed) room?.goTo(marker); });
$('camera').addEventListener('click', event => {
  const mode = event.target.closest('button')?.dataset.camera;
  if (!mode || !room) return;
  if (mode === 'left' || mode === 'right') room.rotate(mode === 'left' ? -0.21 : 0.21);
  else room.zoom(mode === 'in' ? 0.18 : -0.18);
});
let drag;
canvas.addEventListener('pointerdown', event => {
  if (drag || !event.isPrimary) return;
  drag = { id: event.pointerId, x: event.clientX, moved: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId || (!drag.moved && Math.abs(event.clientX - drag.x) < 12)) return;
  drag.moved = true;
  room?.rotate((event.clientX - drag.x) * 0.007);
  drag.x = event.clientX;
});
canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  if (!drag.moved && !panel.open && !state.failed) room?.pick(event.clientX, event.clientY);
  drag = undefined;
});
canvas.addEventListener('lostpointercapture', () => { drag = undefined; });
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  room?.zoom(-Math.sign(event.deltaY) * 0.12);
}, { passive: false });
panel.addEventListener('close', () => {
  if (['laptop', 'agencyDesk'].includes(active) && !panel.open) room?.clearAction();
});
panel.addEventListener('cancel', event => { if (!state.venue || active === 'title') event.preventDefault(); });
panel.addEventListener('change', event => {
  if (event.target.id !== 'product' || !Object.hasOwn(products, event.target.value)) return;
  selected = event.target.value;
  renderPanel();
  $('product')?.focus();
});
panel.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control) return;
  if (control.dataset.teamTab) {
    teamTab = control.dataset.teamTab;
    renderPanel();
    return;
  }
  if (control.dataset.tab) {
    tab = control.dataset.tab;
    renderPanel();
    panel.querySelector('[aria-selected="true"]')?.focus();
    return;
  }
  const action = control.dataset.action;
  if (action?.startsWith('team-')) {
    const id = Number(control.dataset.id);
    if (action === 'team-select') {
      selectedWorker = id;
      renderPanel();
      return;
    }
    if (action === 'team-fire' && !window.confirm('Dismiss this employee and settle earned wages?')) return;
    const before = state.workers.length;
    change(action, { id, kind: control.dataset.kind, shift: control.dataset.kind });
    if (action === 'team-hire' && state.workers.length > before) openTeam(id);
    return;
  }
  if (action === 'enter') {
    ambientAudio(!muted);
    if (!state.venue) open('careers');
    else if (state.failed) open('menu');
    else {
      active = undefined;
      $('world').classList.remove('title-mode');
      panel.close();
    }
  } else if (['phone-go', 'phone-desk', 'phone-carrier'].includes(action)) {
    const station = action === 'phone-desk' ? stations[0] :
      action === 'phone-carrier' ? stations.find(item => item.id === (state.dispatchOrder ? 'dock' : 'storage')) : marker;
    if (action !== 'phone-go') {
      play('greet');
      notification(action === 'phone-desk' ? 'SUPPLIER' : 'CARRIER',
        action === 'phone-desk' ? 'Local and wholesale quotes are available at your workstation.'
          : 'Collect the ready parcel, then meet the carrier at the loading bay.');
    }
    if (station) {
      panel.close();
      room?.goTo(station);
    }
  } else if (action === 'close') panel.close();
  else if (action === 'finances' || action === 'credits') open(action);
  else if (action === 'start' || action === 'travel') {
    change(action, control.dataset.value);
    if (state.venue) panel.close();
  }
  else if (action === 'restart') {
    if (window.confirm('Start a new career and replace this playtest save?')) {
      state = newGame('');
      elapsed = 0;
      tab = 'shop';
      selected = 'organizer';
      refresh();
      open('careers');
    }
  } else if (action === 'mute') {
    muted = !muted;
    ambientAudio(!muted);
    renderPanel();
  } else if (action === 'buy' || action === 'wholesale') {
    change('buy', { product: selected, supplier: action === 'wholesale' ? 'wholesale' : 'local' });
  } else if (action) change(action, control.dataset.value ?? { fund: 10000, withdraw: 2500 }[action]);
});
panel.addEventListener('submit', event => {
  event.preventDefault();
  const values = new FormData(event.target);
  if (event.target.id === 'assignment-form') {
    change('team-assign', { id: Number(event.target.dataset.id), kind: values.get('kind'), repeat: values.has('repeat') });
  } else change('price', { product: selected, price: Math.round(Number(values.get('price')) * 100) });
});
const movement = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']);
window.addEventListener('keydown', event => {
  if (panel.open) return;
  const key = event.key.toLowerCase();
  if (movement.has(key) || key === 'shift') {
    event.preventDefault();
    keys.add(key);
  }
  if (key === 'e' && !event.repeat) useStation();
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); resetJoystick(); });

function updateJoystick(event) {
  const rect = joystick.getBoundingClientRect();
  const x = event.clientX - rect.left - rect.width / 2;
  const y = event.clientY - rect.top - rect.height / 2;
  const length = Math.max(30, Math.hypot(x, y));
  touch.x = x / length;
  touch.y = y / length;
  thumb.style.transform = `translate(${touch.x * 28}px, ${touch.y * 28}px)`;
}
function resetJoystick() {
  pointer = null;
  touch.x = touch.y = 0;
  thumb.style.transform = '';
}
joystick.addEventListener('pointerdown', event => {
  if (pointer !== null) return;
  pointer = event.pointerId;
  joystick.setPointerCapture(pointer);
  updateJoystick(event);
});
joystick.addEventListener('pointermove', event => {
  if (event.pointerId === pointer) updateJoystick(event);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => { if (event.pointerId === pointer) resetJoystick(); });
}

const held = (...names) => names.some(name => keys.has(name)) ? 1 : 0;
try {
  let nextStep = 0, previousStreet = false;
  room = createRoom(canvas, (near, position, seconds, busy, walking, outdoors) => {
    nextStep -= seconds;
    if (!muted && walking && nextStep <= 0) {
      foley(audio, 'steps', outdoors ? 1.18 : 0.72);
      nextStep = 0.39;
    }
    if (outdoors !== previousStreet) {
      if (!muted) foley(audio, 'door');
      previousStreet = outdoors;
    }
    streetMix(outdoors ? 1 : 0);
    const x = touch.x + held('d', 'arrowright') - held('a', 'arrowleft');
    const y = touch.y + held('s', 'arrowdown') - held('w', 'arrowup');
    const length = Math.max(1, Math.hypot(x, y));
    room.input.x = state.failed || panel.open ? 0 : x / length;
    room.input.y = state.failed || panel.open ? 0 : y / length;
    room.input.sprint = keys.has('shift') || Math.hypot(touch.x, touch.y) > 0.99;
    objectiveButton.disabled = !marker || busy;
    const guide = !busy && marker && position.find(item => item.station === marker);
    wayfinder.style.display = guide && !near ? 'block' : 'none';
    if (guide && !near) {
      wayfinder.style.left = `${guide.x}%`;
      wayfinder.style.top = `${guide.y}%`;
    }
    const label = near?.id === 'dock'
      ? !state.dispatchOrder ? 'Loading bay' : room.carrierReady() ? 'Hand parcel to carrier' : 'Carrier approaching'
      : near?.id === 'pack' && state.orders.some(order => !order.packed && !reserved(state, order.id)) ? 'Pack order'
      : near?.id === 'storage' && state.orders.some(order => order.packed && !reserved(state, order.id)) ? 'Collect parcel'
      : near ? `Use ${near.name}` : 'Approach an object';
    const disabled = !near || state.failed || (near.id === 'dock' && state.dispatchOrder && !room.carrierReady());
    nearby = near;
    if (interact.disabled !== Boolean(disabled)) interact.disabled = Boolean(disabled);
    if (interact.textContent !== label) interact.textContent = label;
    const pickupReady = Boolean(state.dispatchOrder && room.carrierReady());
    $('world').classList.toggle('handoff-ready', pickupReady);
    if (pickupReady && message.textContent === 'The carrier is pulling in.') message.textContent = 'Carrier ready for handoff.';
    room.setPresentation(active === 'title', timeSpeed, panel.open);
    if (!busy && !panel.open && !state.failed && !document.hidden) {
      elapsed += seconds * timeSpeed;
      if (elapsed >= 1.3) {
        elapsed -= 1.3;
        change('tick');
      }
    }
  }, station => {
    if (station.id !== 'dock') useStation(station);
    else if (state.dispatchOrder) message.textContent = room.carrierReady()
      ? 'Carrier ready for handoff.' : 'The carrier is pulling in.';
  }, openTeam);
  refresh();
  open('title');
} catch (error) {
  console.error(error);
  message.textContent = 'The game needs WebGL. Try opening this link in Safari or another current browser.';
}
