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
const needs = ['hunger', 'energy', 'happiness'].map(id => $(id));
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
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio ||= new Context();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  const notes = {
    tap: [450, 520], fail: [220, 147], pack: [167, 220, 330],
    ship: [392, 494, 659], sleep: [392, 330, 262], meal: [294, 370],
    lease: [262, 392, 523, 659],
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
  needs.forEach(meter => { meter.value = meter.id === 'hunger' ? 100 - state.hunger : state[meter.id]; });
  message.textContent = state.lastMessage + (message.dataset.save ? ' Saving is unavailable.' : '');
  const next = objective(state);
  const target = [...stations, officeDesk].find(station => station.id === next.station);
  marker = state.failed ? undefined : target;
  objectiveButton.textContent = state.failed ? 'Career ended' : next.text;
  objectiveButton.disabled = !marker;
  const today = dailyObjective(state);
  daily.textContent = today.shipped >= today.goal ? 'Daily shipping goal complete'
    : `Today · ${today.shipped}/${today.goal} shipped · ${money(today.reward)} bonus`;
  room?.update(state);
}

const titles = { laptop: 'Shop Studio', pack: 'Packing desk', storage: 'Shipping shelf', fridge: 'Mini fridge', bed: 'Bed', menu: 'Career menu' };
const button = (action, label) => `<button data-action="${action}">${label}</button>`;
const packedCount = () => state.orders.filter(order => order.packed).length;
function laptop() {
  const tabs = [['shop', 'Store'], ['orders', 'Orders'], ['bank', 'Bank'], ['lease', 'Property']];
  const bar = '<div class="tabs" role="tablist" aria-label="Laptop applications">' + tabs.map(([id, label]) =>
    `<button role="tab" aria-selected="${id === tab}" data-tab="${id}">${label}</button>`).join('') + '</div>';
  const bank = `<p>Personal <strong>${money(state.personal)}</strong> · Business <strong>${money(state.business)}</strong></p>
    <p class="hint">Daily costs · $18 personal · $2 hosting once trading${state.office ? ' · $7 office rent' : ''}.</p>
    <div class="actions">${button('fund', 'Invest $100')}${button('withdraw', 'Draw $25')}</div>
    <h3>Recent transactions</h3><ul class="ledger" id="ledger"></ul>`;
  const orders = `<p>${state.orders.length - packedCount()} to pack · ${packedCount()} ready to ship · ${state.shipped} shipped</p>
    <p class="hint">Pack at the workbench, then ship from the shelf. Each order keeps its original sale price.</p>
    <ul class="ledger">${state.orders.map(order => `<li>#${order.id} · ${products[productId(order)].name} · ${money(order.price)} · ${order.packed ? 'Packed' : 'Awaiting packing'}</li>`).join('')}</ul>
    ${state.deliveries.length ? '<h3>Incoming inventory</h3><ul class="ledger">' + state.deliveries.map(item =>
      `<li>${item.quantity} × ${products[item.product].name} · ${item.remaining} min</li>`).join('') + '</ul>' : ''}
    <div class="actions">${button('wait', 'Advance 2 hours')}</div>`;
  const product = products[selected];
  const price = priceOf(state, selected);
  const net = price - Math.round(price * 0.08) - product.postage;
  const margin = net - product.cost;
  const wholesaleMargin = net - unitCost(selected, 'wholesale');
  const options = Object.entries(products).map(([id, item]) =>
    `<option value="${id}" ${id === selected ? 'selected' : ''}>${item.name}</option>`).join('');
  const shop = `<p><label class="picker">Product listing<select id="product">${options}</select></label></p>
    <p>${stockOf(state, selected)} units in stock · ${occupied(state)}/${capacity(state)} spaces committed</p>
    <p class="hint">Market price ${money(marketPrice(state, selected))} · Shipping ${money(product.postage)} · Marketplace fee 8%.</p>
    <form id="price-form"><label>Listing price in USD<input name="price" type="number" inputmode="decimal" min="9" max="90" step="0.01" value="${price / 100}" required></label><button>Update price</button></form>
    <h3>Suppliers</h3>
    <p class="hint">Local · 5 units in 30 game minutes · ${money(margin)} contribution per sale.<br>Wholesale · 8 units in 3 game hours · ${money(wholesaleMargin)} contribution per sale.</p>
    <div class="actions">${button('buy', `Buy 5 units · ${money(product.cost * suppliers.local.quantity)}`)}
    ${button('wholesale', `Order 8 units · ${money(unitCost(selected, 'wholesale') * suppliers.wholesale.quantity)}`)}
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
    laptop,
    pack: () => `<p>${state.orders.length - packedCount()} orders awaiting packing.</p>${button('pack', 'Pack one order')}`,
    storage: () => `<p>${totalStock(state)} units in stock · ${packedCount()} parcels ready.</p>${button('ship', state.orders.some(order => order.packed) ? 'Ship one parcel · ' + money(products[productId(state.orders.find(order => order.packed))].postage) : 'Ship one parcel')}`,
    fridge: () => `<p>Eat to reduce hunger and improve happiness.</p>${button('meal', 'Eat a meal · $6.50')}`,
    bed: () => `<p>Sleep to refill energy. Food and daily expenses still matter as time passes.</p>${button('sleep', 'Sleep 8 hours')}`,
    menu: () => `<p>${objective(state).text}</p><p class="hint">Tap the floor to walk or tap furniture to use it. You can also move with the joystick or WASD and press E to interact.</p>
      <div class="actions">${button('wait', 'Wait 2 hours')}${button('mute', muted ? 'Unmute' : 'Mute')}${button('restart', 'Restart career')}</div>`,
  };
  panel.innerHTML = `<div class="panel-head"><h2 id="panel-title">${titles[active]}</h2><button data-action="close" aria-label="Close">✕</button></div>${contents[active]()}<p id="panel-status" role="status"></p>`;
  panel.toggleAttribute('data-laptop', active === 'laptop');
  panel.setAttribute('aria-labelledby', 'panel-title');
  $('panel-status').textContent = state.lastMessage;
  const ledger = $('ledger');
  if (ledger) {
    for (const item of state.ledger) {
      const row = document.createElement('li');
      row.textContent = `Day ${item.day} · ${item.account} · ${money(item.amount)} · ${item.label}`;
      ledger.append(row);
    }
  }
  if (state.failed) {
    panel.querySelectorAll('[data-action], form button').forEach(control => {
      control.disabled = !['close', 'restart', 'mute'].includes(control.dataset.action);
    });
  }
}

function open(id, station) {
  active = id;
  keys.clear();
  resetJoystick();
  if (room) {
    room.input.x = room.input.y = 0;
    room.cancelWalk();
    if (id === 'laptop') room.animate('laptop', Infinity, station);
  }
  renderPanel();
  if (!panel.open) panel.showModal();
}
function change(action, value) {
  const previous = state;
  state = perform(state, action, value);
  refresh();
  const animated = {
    pack: packedCount() > previous.orders.filter(order => order.packed).length,
    ship: state.shipped > previous.shipped,
    meal: state.personal < previous.personal,
    sleep: state.energy === 100 && !state.failed && (state.minute !== previous.minute || state.day !== previous.day),
  };
  if (animated[action] && !state.failed) {
    panel.close();
    room?.animate(action, action === 'sleep' ? 2.2 : 1.45);
    message.classList.remove('feedback');
    requestAnimationFrame(() => message.classList.add('feedback'));
  }
  if (action !== 'tick') {
    const failed = state.failed || /Insufficient|need food|No orders|before shipping|shelf is full|Ship five/.test(state.lastMessage);
    play(failed ? 'fail' : action);
  }
  if (state.failed && (!panel.open || active !== 'menu')) open('menu');
  else if (panel.open) renderPanel();
}

function useStation(station = nearby) {
  if (station && !state.failed && !panel.open) {
    play();
    if (station === officeDesk) {
      state = perform(state, 'visit-office');
      refresh();
    }
    open(station === officeDesk ? 'laptop' : station.id, station);
  }
}

$('menu').addEventListener('click', () => open('menu'));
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
  if (active === 'laptop' && !panel.open) room?.clearAction();
});
panel.addEventListener('change', event => {
  if (event.target.id !== 'product' || !Object.hasOwn(products, event.target.value)) return;
  selected = event.target.value;
  renderPanel();
  $('product')?.focus();
});
panel.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control) return;
  if (control.dataset.tab) {
    tab = control.dataset.tab;
    renderPanel();
    panel.querySelector('[aria-selected="true"]')?.focus();
    return;
  }
  const action = control.dataset.action;
  if (action === 'close') panel.close();
  else if (action === 'restart') {
    if (window.confirm('Start a new career and replace this playtest save?')) {
      state = newGame();
      elapsed = 0;
      tab = 'shop';
      selected = 'organizer';
      refresh();
      panel.close();
    }
  } else if (action === 'mute') {
    muted = !muted;
    renderPanel();
  } else if (action === 'buy' || action === 'wholesale') {
    change('buy', { product: selected, supplier: action === 'wholesale' ? 'wholesale' : 'local' });
  } else if (action) change(action, { fund: 10000, withdraw: 2500 }[action]);
});
panel.addEventListener('submit', event => {
  event.preventDefault();
  change('price', { product: selected, price: Math.round(Number(new FormData(event.target).get('price')) * 100) });
});
const movement = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']);
window.addEventListener('keydown', event => {
  if (panel.open) return;
  const key = event.key.toLowerCase();
  if (movement.has(key)) {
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
  room = createRoom(canvas, (near, position, seconds, busy) => {
    const x = touch.x + held('d', 'arrowright') - held('a', 'arrowleft');
    const y = touch.y + held('s', 'arrowdown') - held('w', 'arrowup');
    const length = Math.max(1, Math.hypot(x, y));
    room.input.x = state.failed || panel.open ? 0 : x / length;
    room.input.y = state.failed || panel.open ? 0 : y / length;
    objectiveButton.disabled = !marker || busy;
    const guide = !busy && marker && position.find(item => item.station === marker);
    wayfinder.style.display = guide && !near ? 'block' : 'none';
    if (guide && !near) {
      wayfinder.style.left = `${guide.x}%`;
      wayfinder.style.top = `${guide.y}%`;
    }
    if (near !== nearby || interact.disabled !== (!near || state.failed)) {
      nearby = near;
      interact.disabled = !near || state.failed;
      interact.textContent = near ? `Use ${near.name}` : 'Approach an object';
    }
    if (!busy && !panel.open && !state.failed && !document.hidden) {
      elapsed += seconds;
      if (elapsed >= 2.5) {
        elapsed -= 2.5;
        change('tick');
      }
    }
  }, useStation);
  refresh();
} catch (error) {
  console.error(error);
  message.textContent = 'The bedroom needs WebGL. Try opening this link in Safari or another current browser.';
}
