import { economy } from './economy.js';

export const products = {
  organizer: { name: 'Desk organizer', cost: 1200, market: 2900, postage: 400, demand: 0.38, color: '#aa814f' },
  lamp: { name: 'Reading lamp', cost: 1950, market: 4500, postage: 650, demand: 0.27, color: '#648c7b' },
  notebook: { name: 'Notebook set', cost: 650, market: 1900, postage: 300, demand: 0.41, color: '#9b6975' },
};

export const suppliers = {
  local: { name: 'Local distributor', quantity: 5, minutes: 30, discount: 1 },
  wholesale: { name: 'Regional wholesale', quantity: 8, minutes: 180, discount: 0.8 },
};

export const productId = order => order.product ?? 'organizer';
export const unitCost = (product, supplier, state) => Math.round(products[product].cost * suppliers[supplier].discount * (state ? economy(state.day).costs : 1));
export const stockOf = (state, id) => id === 'organizer' ? state.stock : state.stockByProduct[id];
export const totalStock = state => Object.keys(products).reduce((total, id) => total + stockOf(state, id), 0);
export const priceOf = (state, id) => id === 'organizer' ? state.price : state.prices[id];
export const office = { cost: 16000, reserve: 3000, rent: 700, capacity: 48 };
export const capacity = state => state.office ? office.capacity : 18;
export const occupied = state => totalStock(state) + state.orders.filter(order => order.packed).length
  + state.deliveries.reduce((sum, delivery) => sum + delivery.quantity, 0);

export function marketPrice(state, id) {
  const phase = Object.keys(products).indexOf(id);
  return Math.round(products[id].market * (1 + Math.sin((state.day - 1) * 1.4 + phase) * 0.15));
}

export function dailyObjective(state) {
  const goal = 2;
  return { goal, shipped: state.shippedToday, reward: goal * 300 };
}

export function objective(state) {
  if (state.office && !state.officeVisited) return { text: 'Tour your new office', station: 'officeLaptop' };
  if (state.dispatchOrder) return { text: 'Meet the carrier at the loading bay', station: 'dock' };
  const available = state.orders.filter(order => !state.workers.some(worker => worker.active?.order === order.id));
  if (available.some(order => order.packed)) return { text: 'Collect parcel from the shipping shelf', station: 'storage' };
  if (available.length) return { text: state.shipped ? 'Pack the next order' : 'Pack your first order', station: 'pack' };
  if (state.orders.length && state.workers.some(worker => worker.active?.order)) {
    return { text: `Team working · ${state.orders.length} open order${state.orders.length === 1 ? '' : 's'}` };
  }
  if (state.shipped === 0) {
    if (totalStock(state) || state.deliveries.length) return { text: 'Check Orders or advance time', station: 'laptop' };
    if (!state.funded && state.business < 6000) return { text: 'Open laptop → Bank → Invest $100', station: 'laptop' };
    return { text: 'Open Store and buy stock', station: 'laptop' };
  }
  if (state.shipped < 5) return { text: `First five shipments · ${state.shipped}/5` };
  if (!state.office) return { text: `Office lease · ${Math.min(100, Math.floor(state.business / (office.cost + office.reserve) * 100))}% funded` };
  const { goal, shipped } = dailyObjective(state);
  return { text: `Today’s shipments · ${Math.min(shipped, goal)}/${goal}` };
}
