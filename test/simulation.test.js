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

test('sleep rolls the day and charges expenses to the appropriate accounts', () => {
  const state = { ...newGame(), minute: 1260, stock: 2, energy: 7, business: 1000 };
  const next = perform(state, 'sleep', undefined, quiet);
  assert.equal(next.day, 2);
  assert.equal(next.minute, 300);
  assert.equal(next.personal, 48200);
  assert.equal(next.business, 800);
  assert.equal(next.energy, 100);
  assert(next.hunger > state.hunger);
});

test('bankruptcy stops clock and actions', () => {
  const state = { ...newGame(), personal: 100, minute: 1439 };
  const finish = act(state, 'tick');
  assert.equal(finish.failed, true);
  assert.match(finish.lastMessage, /Bankruptcy/);
  assert.equal(act(finish, 'wait'), finish);
});

test('restrictions preserve stock and prevent unpaid shipping or meals', () => {
  const state = { ...newGame(), personal: 0, orders: [{ id: 1, price: 2900, packed: true }] };
  assert.equal(act(state, 'ship').orders.length, 1);
  assert.equal(act(state, 'meal').hunger, state.hunger);
  assert.match(act({ ...state, energy: 1 }, 'ship').lastMessage, /need food or rest/);
});

test('valid saves load, and malformed or inaccessible saves start clean', () => {
  const saved = act(newGame(), 'fund', 10000);
  assert.deepEqual(loadGame({ getItem: key => key === SAVE_KEY && JSON.stringify(saved) }), saved);
  assert.deepEqual(loadGame({ getItem: () => '{"version":1}' }), newGame());
  assert.deepEqual(loadGame({ getItem: () => { throw Error('blocked'); } }), newGame());
});

test('physical action feedback survives a new order in the same hour', () => {
  const start = { ...newGame(), minute: 590, stock: 3,
    orders: [{ id: 1, price: 2900, packed: false }], nextOrder: 2 };
  const packed = act(start, 'pack');
  assert.equal(packed.orders.length, 2);
  assert.match(packed.lastMessage, /Order #1 packed/);
});
