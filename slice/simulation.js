export const SAVE_KEY = 'btb-bedroom-v1';
export const GOODS = Object.freeze({ cost: 12, postage: 4, marketPrice: 29 });
export const money = cents => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD',
}).format(cents / 100);

export function newGame() {
  return {
    version: 1, personal: 50000, business: 0, minute: 480, day: 1,
    hunger: 24, energy: 90, happiness: 75, stock: 0, price: 2900,
    ads: 0, orders: [], shipped: 0, nextOrder: 1, failed: false,
    ledger: [], lastMessage: 'Use the joystick to reach the laptop and open your shop.',
  };
}

export function loadGame(storage) {
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY));
    const defaults = newGame();
    if (saved?.version === 1 && Object.entries(defaults).every(([key, value]) =>
      Array.isArray(value) ? Array.isArray(saved[key]) :
        typeof saved[key] === typeof value && (typeof value !== 'number' || Number.isFinite(saved[key])))) {
      return saved;
    }
  } catch {
    // Browser storage may be disabled or the save may be corrupt.
  }
  return newGame();
}

function entry(state, account, amount, label) {
  state[account] += amount;
  state.ledger.unshift({ day: state.day, account, amount, label });
  state.ledger.length = Math.min(16, state.ledger.length);
}

function failIfInsolvent(state) {
  if (state.personal >= 0 && state.business >= 0) return;
  state.failed = true;
  state.lastMessage = 'Bankruptcy. You could not cover your bills. Start a new career from the menu.';
}

function advance(state, minutes, random) {
  let remaining = minutes;
  while (remaining > 0 && !state.failed) {
    const step = Math.min(remaining, 60 - (state.minute % 60));
    remaining -= step;
    state.minute += step;
    state.hunger = Math.min(100, state.hunger + step / 28);
    state.energy = Math.max(0, state.energy - step / 24);
    if (state.hunger > 65 || state.energy < 25) state.happiness = Math.max(0, state.happiness - step / 35);

    if (state.minute === 1440) {
      state.minute = 0;
      state.day++;
      entry(state, 'personal', -1800, 'Daily living expenses');
      if (state.shipped || state.stock || state.orders.length) entry(state, 'business', -200, 'Shop hosting');
      failIfInsolvent(state);
    }

    const available = state.stock - state.orders.filter(order => !order.packed).length;
    if (!state.failed && state.minute % 60 === 0 && state.minute >= 480 && state.minute <= 1320 && available > 0) {
      const chance = (state.ads ? 0.72 : 0.38) * (2900 / state.price) ** 2;
      if (random() < chance) {
        state.orders.push({ id: state.nextOrder++, price: state.price, packed: false });
        state.lastMessage = 'New order received. Pack it at the workbench.';
      }
    }
    state.ads = Math.max(0, state.ads - step);
  }
}

export function perform(current, action, value, random = Math.random) {
  if (current.failed) return current;
  const state = structuredClone(current);
  const say = message => { state.lastMessage = message; };
  const spend = (account, amount, label) => {
    if (state[account] < amount) {
      say(`Insufficient ${account} funds.`);
      return false;
    }
    entry(state, account, -amount, label);
    return true;
  };
  const time = (minutes, announceOrders = false) => {
    const feedback = state.lastMessage;
    advance(state, minutes, random);
    if (!state.failed && !announceOrders) state.lastMessage = feedback;
  };
  const physical = () => {
    if (state.energy >= 10 && state.hunger < 95) return true;
    say('You need food or rest before doing more physical work.');
    return false;
  };

  switch (action) {
    case 'fund':
    case 'withdraw': {
      const from = action === 'fund' ? 'personal' : 'business';
      const to = action === 'fund' ? 'business' : 'personal';
      if (!Number.isSafeInteger(value) || value <= 0) return current;
      if (spend(from, value, 'Transfer out')) {
        entry(state, to, value, 'Transfer in');
        say(`Transferred ${money(value)} to ${to}.`);
      }
      break;
    }
    case 'buy':
      if (spend('business', GOODS.cost * 500, 'Inventory ×5')) {
        state.stock += 5;
        say('Five products delivered to your storage shelf.');
        time(30);
      }
      break;
    case 'price':
      if (!Number.isSafeInteger(value) || value < 1500 || value > 6000) return current;
      state.price = value;
      say(`Listing updated to ${money(value)}.`);
      break;
    case 'advertise':
      if (state.ads > 0) { say('Your campaign is already active.'); break; }
      if (spend('business', 1000, 'Advertising campaign')) {
        state.ads = 480;
        say('Campaign live for eight in-game hours.');
      }
      break;
    case 'meal':
      if (spend('personal', 650, 'Meal')) {
        state.hunger = Math.max(0, state.hunger - 58);
        state.happiness = Math.min(100, state.happiness + 8);
        say('You ate a meal.');
        time(20);
      }
      break;
    case 'sleep':
      say('You got eight hours of sleep.');
      time(480);
      state.energy = 100;
      state.happiness = Math.min(100, state.happiness + 12);
      break;
    case 'wait':
      say('Two hours passed.');
      time(120, true);
      break;
    case 'tick':
      time(1, true);
      break;
    case 'pack': {
      const order = state.orders.find(item => !item.packed);
      if (!order) { say('No orders to pack yet.'); break; }
      if (!physical()) break;
      order.packed = true;
      state.stock--;
      state.energy -= 5;
      say(`Order #${order.id} packed. Take it to the shipping shelf.`);
      time(30);
      break;
    }
    case 'ship': {
      const index = state.orders.findIndex(order => order.packed);
      if (index === -1) { say('Pack an order before shipping.'); break; }
      if (!physical()) break;
      if (!spend('business', GOODS.postage * 100, 'Shipping label')) break;
      const [order] = state.orders.splice(index, 1);
      entry(state, 'business', order.price, `Sale #${order.id}`);
      entry(state, 'business', -Math.round(order.price * 0.08), 'Marketplace fee');
      state.shipped++;
      state.happiness = Math.min(100, state.happiness + 4);
      say(`Order #${order.id} shipped. Payment deposited.`);
      time(20);
      break;
    }
    default:
      return current;
  }
  return state;
}
