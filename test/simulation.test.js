import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGame, newGame, perform, SAVE_KEY } from '../slice/simulation.js';

const demand = () => 0;
const quiet = () => 1;
const act = (state, action, value) => perform(state, action, value, demand);

test('retail cycle preserves pricing, inventory, and account balances', () => {
  const start = newGame();
  let state = act(start, 'fund', 10000);
  state = act(state, 'buy');
  state = act(state, 'advertise');
  state = act(state, 'wait');
  assert.equal(state.orders.length, 2);
  assert.equal(state.stock, 5);
  state = act(state, 'price', 3500);
  state = act(state, 'pack');
  assert.equal(state.stock, 4);
  assert.equal(state.orders[0].packed, true);
  state = act(state, 'ship');
  assert.equal(state.shipped, 1);
  assert.equal(state.business, 3000 - 400 + 2900 - 232);
  assert.equal(state.personal, 40000);
  assert.equal(start.personal, 50000);
  assert.equal(start.stock, 0);
});

test('demand reserves existing inventory and cannot oversell', () => {
  let state = act(newGame(), 'fund', 10000);
  state = act(state, 'buy');
  for (let i = 0; i < 5; i++) state = act(state, 'wait');
  assert.equal(state.orders.length, 5);
  state = act(state, 'pack');
  assert.equal(state.orders.filter(order => !order.packed).length, state.stock);
});

test('time charges business expenses without personal survival bills', () => {
  const state = { ...newGame(), minute: 1380, stock: 2, business: 1000 };
  const next = perform(state, 'wait', undefined, quiet);
  assert.equal(next.day, 2);
  assert.equal(next.minute, 60);
  assert.equal(next.personal, 50000);
  assert.equal(next.business, 800);
  assert.equal(next.accounts.expenses, 200);
});

test('business bankruptcy stops clock and actions', () => {
  const state = { ...newGame(), business: 100, stock: 1, minute: 1439 };
  const finish = act(state, 'tick');
  assert.equal(finish.failed, true);
  assert.match(finish.lastMessage, /Bankruptcy/);
  assert.equal(act(finish, 'wait'), finish);
});

test('unpaid shipping keeps the item and survival chores are gone', () => {
  const state = { ...newGame(), orders: [{ id: 1, price: 2900, packed: true }] };
  assert.equal(act(state, 'ship').orders.length, 1);
  assert.equal(act(state, 'meal'), state);
  assert.equal(act(state, 'sleep'), state);
});

test('valid saves load, and malformed or inaccessible saves start clean', () => {
  const saved = act(newGame(), 'fund', 10000);
  assert.deepEqual(loadGame({ getItem: key => key === SAVE_KEY && JSON.stringify(saved) }), saved);
  assert.deepEqual(loadGame({ getItem: () => '{"version":1}' }), newGame(''));
  assert.deepEqual(loadGame({ getItem: () => { throw Error('blocked'); } }), newGame(''));
});

test('physical action feedback survives a new order in the same hour', () => {
  const start = { ...newGame(), minute: 590, stock: 3,
    orders: [{ id: 1, price: 2900, packed: false }], nextOrder: 2 };
  const packed = act(start, 'pack');
  assert.equal(packed.orders.length, 2);
  assert.match(packed.lastMessage, /Order #1 packed/);
});

test('legacy careers keep account balances, price, inventory and orders', () => {
  const {
    office, officeVisited, shippedToday, funded, prices, stockByProduct, deliveries, ...legacy
  } = newGame();
  legacy.version = 1;
  legacy.business = 9652;
  legacy.price = 3100;
  legacy.stock = 3;
  legacy.orders = [{ id: 1, price: 2900, packed: false }];
  const migrated = loadGame({ getItem: key => key === 'btb-bedroom-v1' ? JSON.stringify(legacy) : null });
  assert.equal(migrated.business, legacy.business);
  assert.equal(migrated.price, 3100);
  assert.equal(migrated.stock, 3);
  assert.equal(act(migrated, 'pack').stock, 2);
  assert.deepEqual(migrated.deliveries, []);
});

test('wholesale holds shelf space and delivers at the actual lead time', () => {
  let state = { ...newGame(), business: 25000 };
  state = perform(state, 'buy', { product: 'notebook', supplier: 'wholesale' }, quiet);
  assert.equal(state.business, 20840);
  assert.equal(state.stockByProduct.notebook, 0);
  assert.equal(state.deliveries[0].remaining, 180);
  state = perform(state, 'wait', undefined, quiet);
  assert.equal(state.deliveries[0].remaining, 60);
  state = perform(state, 'wait', undefined, quiet);
  assert.equal(state.stockByProduct.notebook, 8);
  assert.deepEqual(state.deliveries, []);
  assert.equal(state.stock, 0);
});

test('product demand responds to price and uses the correct shipping fee', () => {
  const start = { ...newGame(), ads: 300, business: 1000, stockByProduct: { lamp: 3, notebook: 0 } };
  const run = (price, random) => perform(
    perform(start, 'price', { product: 'lamp', price }, quiet), 'wait', undefined, random);
  assert.equal(run(9000, () => 0.25).orders.length, 0);
  let state = run(4000, () => 0.25);
  assert.equal(state.orders.length, 2);
  assert.equal(state.orders[0].product, 'lamp');
  state = perform(state, 'pack', undefined, quiet);
  assert.equal(state.stockByProduct.lamp, 2);
  state = perform(state, 'ship', undefined, quiet);
  assert.equal(state.business, 1000 - 650 + 4000 - 320);
});

test('daily bonus pays once and the office expands storage with rent and a reserve', () => {
  let state = { ...newGame(), shipped: 4, shippedToday: 1, business: 20000,
    orders: [1, 2].map(id => ({ id, price: 2900, packed: true })) };
  assert.equal(act(state, 'lease').office, false);
  state = perform(state, 'ship', undefined, quiet);
  assert.equal(state.shipped, 5);
  assert.equal(state.business, 20000 - 400 + 2900 - 232 + 600);
  state = perform(state, 'ship', undefined, quiet);
  assert.equal(state.ledger.filter(item => item.label === 'Daily marketplace bonus').length, 1);
  state = act(state, 'lease');
  assert.equal(state.office, true);
  assert.equal(state.business, 9136);
  state = perform({ ...state, minute: 1439 }, 'tick', undefined, quiet);
  assert.equal(state.business, 8236);
  assert.equal(state.shippedToday, 0);
  assert.equal(act(state, 'lease').business, state.business);
  const filled = { ...state, stock: 18 };
  assert.equal(perform(filled, 'buy', undefined, quiet).stock, 23);
  assert.equal(perform({ ...filled, office: false }, 'buy', undefined, quiet).stock, 18);
});

test('a booked pickup survives reload and pays exactly once after handoff', () => {
  const packed = { ...newGame(), business: 1200, orders: [{ id: 4, price: 2900, packed: true }] };
  const staged = act(packed, 'stage');
  assert.equal(staged.dispatchOrder, 4);
  assert.equal(staged.business, 1200);
  assert.equal(act(staged, 'handoff', 5), staged);
  assert.deepEqual(loadGame({ getItem: key => key === SAVE_KEY ? JSON.stringify(staged) : null }), staged);
  const shipped = act(staged, 'handoff', 4);
  assert.equal(shipped.dispatchOrder, 0);
  assert.equal(shipped.shipped, 1);
  assert.equal(shipped.business, 3468);
  assert.equal(act(shipped, 'handoff', 4), shipped);
});
