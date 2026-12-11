import { createRoom, stations } from './room.js';
import { GOODS, loadGame, money, newGame, perform, SAVE_KEY } from './simulation.js';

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
let room, nearby, active, tab = 'shop', elapsed = 0, audio;
let muted = false;
const keys = new Set();
const joystick = $('joystick');
const thumb = joystick.firstElementChild;
let pointer = null;
const touch = { x: 0, y: 0 };
const labels = stations.map(point => {
  const label = document.createElement('span');
  label.textContent = point.name;
  $('labels').append(label);
  return label;
});

function play(success = true) {
  if (muted) return;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio ||= new Context();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  const start = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(success ? 410 : 180, start);
  oscillator.frequency.exponentialRampToValueAtTime(success ? 660 : 120, start + 0.12);
  gain.gain.setValueAtTime(0.045, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.18);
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
  needs.forEach(meter => { meter.value = state[meter.id]; });
  message.textContent = state.lastMessage + (message.dataset.save ? ' Saving is unavailable.' : '');
  room?.update(state);
}

const titles = { laptop: 'Shop Studio', pack: 'Packing desk', storage: 'Shipping shelf', fridge: 'Mini fridge', bed: 'Bed', menu: 'Career menu' };
const button = (action, label) => `<button data-action="${action}">${label}</button>`;
const packedCount = () => state.orders.filter(order => order.packed).length;
const progress = () => state.shipped < 5
  ? `First milestone · ${state.shipped}/5 orders shipped`
  : `Milestone reached · ${state.shipped} shipped. Build toward $750 in business cash for your next facility.`;

function laptop() {
  const tabs = [['shop', 'Store'], ['orders', 'Orders'], ['bank', 'Bank']];
  const bar = '<div class="tabs" role="tablist" aria-label="Laptop applications">' + tabs.map(([id, label]) =>
    `<button role="tab" aria-selected="${id === tab}" data-tab="${id}">${label}</button>`).join('') + '</div>';
  const bank = `<p>Personal <strong>${money(state.personal)}</strong> · Business <strong>${money(state.business)}</strong></p>
    <p class="hint">Set aside $18 per day for living costs. The shop pays $2 per day once active.</p>
    <div class="actions">${button('fund', 'Invest $100')}${button('withdraw', 'Draw $25')}</div>
    <h3>Recent transactions</h3><ul class="ledger" id="ledger"></ul>`;
  const orders = `<p>${state.orders.length - packedCount()} to pack · ${packedCount()} ready to ship · ${state.shipped} shipped</p>
    <p class="hint">Pack at the workbench, then ship from the shelf. Each order keeps its original sale price.</p>
    <ul class="ledger">${state.orders.map(order => `<li>#${order.id} · ${money(order.price)} · ${order.packed ? 'Packed' : 'Awaiting packing'}</li>`).join('')}</ul>`;
  const margin = state.price - Math.round(state.price * 0.08) - (GOODS.cost + GOODS.postage) * 100;
  const shop = `<p><strong>Desktop organizer</strong> · ${state.stock} unpacked units</p>
    <p class="hint">Typical price $29 · Shipping $4 · Marketplace fee 8% · Margin ${money(margin)} per unit before ads and hosting.</p>
    <form id="price-form"><label>Listing price in USD<input name="price" type="number" inputmode="decimal" min="15" max="60" step="0.01" value="${state.price / 100}" required></label><button>Update price</button></form>
    <div class="actions">${button('buy', 'Buy 5 units · $60')}${button('advertise', state.ads ? 'Campaign active' : 'Run ads · $10')}</div>
    ${state.business < GOODS.cost * 500 && !state.stock ? '<p class="hint">Open Bank and invest $100 to buy your first inventory.</p>' : ''}
    <p class="hint">Demand is checked hourly from 08:00 to 22:00. Buyers respond to price and advertising.</p>`;
  return bar + { shop, orders, bank }[tab];
}

function renderPanel() {
  const contents = {
    laptop,
    pack: () => `<p>${state.orders.length - packedCount()} orders awaiting packing.</p>${button('pack', 'Pack one order')}`,
    storage: () => `<p>${state.stock} units in stock · ${packedCount()} parcels ready.</p>${button('ship', 'Ship one parcel · $4')}`,
    fridge: () => `<p>Eat to reduce hunger and improve happiness.</p>${button('meal', 'Eat a meal · $6.50')}`,
    bed: () => `<p>Sleep to refill energy. Food and daily expenses still matter as time passes.</p>${button('sleep', 'Sleep 8 hours')}`,
    menu: () => `<p>${progress()}</p><p class="hint">Drag the joystick or use WASD/arrow keys. Approach furniture and tap Interact or press E.</p>
      <div class="actions">${button('wait', 'Wait 2 hours')}${button('mute', muted ? 'Unmute' : 'Mute')}${button('restart', 'Restart career')}</div>`,
  };
  panel.innerHTML = `<div class="panel-head"><h2 id="panel-title">${titles[active]}</h2><button data-action="close" aria-label="Close">✕</button></div>${contents[active]()}<p id="panel-status" role="status"></p>`;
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

function open(id) {
  active = id;
  keys.clear();
  resetJoystick();
  if (room) room.input.x = room.input.y = 0;
  renderPanel();
  if (!panel.open) panel.showModal();
}
function change(action, value) {
  const beforePacked = packedCount();
  const beforeShipped = state.shipped;
  state = perform(state, action, value);
  refresh();
  if (action !== 'tick') play(!state.failed && !/Insufficient|need food|No orders|before shipping/.test(state.lastMessage));
  if (beforePacked !== packedCount() || beforeShipped !== state.shipped) room?.animate();
  if (state.failed && (!panel.open || active !== 'menu')) open('menu');
  else if (panel.open) renderPanel();
}

function useStation() {
  if (nearby && !state.failed && !panel.open) {
    play();
    open(nearby.id);
  }
}

$('menu').addEventListener('click', () => open('menu'));
interact.addEventListener('click', useStation);
[...$('camera').children].forEach((control, index) => {
  control.addEventListener('click', () => room?.rotate(index === 0 ? -0.18 : 0.18));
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
      refresh();
      panel.close();
    }
  } else if (action === 'mute') {
    muted = !muted;
    renderPanel();
  } else if (action) change(action, { fund: 10000, withdraw: 2500 }[action]);
});
panel.addEventListener('submit', event => {
  event.preventDefault();
  change('price', Math.round(Number(new FormData(event.target).get('price')) * 100));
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
  room = createRoom(document.querySelector('canvas'), (near, position, seconds) => {
    const x = touch.x + held('d', 'arrowright') - held('a', 'arrowleft');
    const y = touch.y + held('s', 'arrowdown') - held('w', 'arrowup');
    const length = Math.max(1, Math.hypot(x, y));
    room.input.x = state.failed || panel.open ? 0 : x / length;
    room.input.y = state.failed || panel.open ? 0 : y / length;
    labels.forEach((label, index) => {
      label.style.left = `${position[index][0]}%`;
      label.style.top = `${position[index][1]}%`;
      label.classList.toggle('near', near === stations[index]);
    });
    if (near !== nearby || interact.disabled !== (!near || state.failed)) {
      nearby = near;
      interact.disabled = !near || state.failed;
      interact.textContent = near ? `Use ${near.name}` : 'Approach an object';
    }
    if (!panel.open && !state.failed && !document.hidden) {
      elapsed += seconds;
      if (elapsed >= 2.5) {
        elapsed -= 2.5;
        change('tick');
      }
    }
  });
  refresh();
} catch (error) {
  console.error(error);
  message.textContent = 'The bedroom needs WebGL. Try opening this link in Safari or another current browser.';
}
