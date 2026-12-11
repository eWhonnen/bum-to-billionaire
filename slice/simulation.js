import {
  capacity, dailyObjective, marketPrice, occupied, office, priceOf, productId, products,
  stockOf, suppliers, totalStock, unitCost,
} from './catalog.js';

export const SAVE_KEY = 'btb-bedroom-v2';
const LEGACY_SAVE_KEY = 'btb-bedroom-v1';
export const money = cents => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD',
}).format(cents / 100);

export function newGame() {
  return {
    version: 2, personal: 50000, business: 0, minute: 480, day: 1,
    hunger: 24, energy: 90, happiness: 75, stock: 0, price: 2900,
    ads: 0, orders: [], shipped: 0, nextOrder: 1, failed: false,
    ledger: [], office: false, officeVisited: false, funded: false, shippedToday: 0,
    deliveries: [], stockByProduct: { lamp: 0, notebook: 0 },
    prices: { lamp: products.lamp.market, notebook: products.notebook.market },
    lastMessage: 'Tap the laptop to walk over. You have $500 to start.',
  };
}

export function loadGame(storage) {
  try {
    const saved = JSON.parse(storage.getItem(SAVE_KEY) ?? storage.getItem(LEGACY_SAVE_KEY));
    const defaults = newGame();
    if (saved?.version === 1) {
      Object.assign(saved, {
        version: 2, office: false, officeVisited: false, shippedToday: 0, funded: saved.business > 0,
        stockByProduct: defaults.stockByProduct, prices: defaults.prices, deliveries: [],
      });
    }
    if (saved?.version === 2 && Object.entries(defaults).every(([key, value]) =>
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
      if (validProducts && validOrders && validDeliveries && saved.minute >= 0 && saved.minute < 1440) return saved;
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
    const nextDelivery = state.deliveries.reduce((next, item) => Math.min(next, item.remaining), Infinity);
    const step = Math.min(remaining, 60 - (state.minute % 60), nextDelivery);
    remaining -= step;
    state.minute += step;
    state.hunger = Math.min(100, state.hunger + step / 28);
    state.energy = Math.max(0, state.energy - step / 24);
    if (state.hunger > 65 || state.energy < 25) state.happiness = Math.max(0, state.happiness - step / 35);

    if (state.minute === 1440) {
      state.minute = 0;
      state.day++;
      state.shippedToday = 0;
      entry(state, 'personal', -1800, 'Daily living expenses');
      if (state.shipped || totalStock(state) || state.orders.length || state.deliveries.length) entry(state, 'business', -200, 'Shop hosting');
      if (state.office) entry(state, 'business', -office.rent, 'Office rent');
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

    if (!state.failed && state.minute % 60 === 0 && state.minute >= 480 && state.minute <= 1320) {
      for (const [id, product] of Object.entries(products)) {
        const reserved = state.orders.filter(order => !order.packed && productId(order) === id).length;
        if (stockOf(state, id) <= reserved) continue;
        const price = priceOf(state, id);
        const chance = product.demand * (state.ads ? 1.9 : 1) * (marketPrice(state, id) / price) ** 2;
        if (random() < Math.min(0.93, chance)) {
          state.orders.push({ id: state.nextOrder++, product: id, price, packed: false });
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
      if (!spend('business', unitCost(product, supplier) * quantity, `${products[product].name} ×${quantity}`)) break;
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
      addStock(state, productId(order), -1);
      state.energy -= 5;
      say(`Order #${order.id} packed. Take it to the shipping shelf.`);
      time(30);
      break;
    }
    case 'ship': {
      const index = state.orders.findIndex(order => order.packed);
      if (index === -1) { say('Pack an order before shipping.'); break; }
      if (!physical()) break;
      if (!spend('business', products[productId(state.orders[index])].postage, 'Shipping label')) break;
      const [order] = state.orders.splice(index, 1);
      entry(state, 'business', order.price, `Sale #${order.id}`);
      entry(state, 'business', -Math.round(order.price * 0.08), 'Marketplace fee');
      state.shipped++;
      state.shippedToday++;
      const daily = dailyObjective(state);
      if (daily.shipped === daily.goal) entry(state, 'business', daily.reward, 'Daily marketplace bonus');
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
