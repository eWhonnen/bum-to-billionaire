import assert from 'node:assert/strict';
import test from 'node:test';
import { candidates } from '../slice/team.js';
import { newGame, perform, loadGame, SAVE_KEY } from '../slice/simulation.js';

const quiet = () => 0.98;
const act = (state, action, payload, random = quiet) => perform(state, action, payload, random);
const hire = (state, rank = 0) => {
  const { id } = candidates(state)[rank];
  return act(act(state, 'team-interview', { id }), 'team-hire', { id });
};
const queue = (state, id, kind, repeat = true) => act(state, 'team-assign', { id, kind, repeat });
const orders = (count, packed = false) => Array.from({ length: count }, (_, i) => ({ id: i + 1, price: 2900, packed }));

test('interview gates hiring and the annex sets a real headcount limit', () => {
  let state = { ...newGame(), business: 60000 };
  const [first, second] = candidates(state);
  assert.equal(act(state, 'team-hire', { id: first.id }).workers.length, 0);
  state = hire(state);
  assert.equal(state.workers.length, 1);
  assert.equal(hire(state, 1).workers.length, 1);
  state = hire({ ...state, office: true }, 1);
  assert.deepEqual(state.workers.map(worker => worker.id), [first.id, second.id]);
  assert.notDeepEqual(candidates(state), candidates({ ...state, day: 4 }));
});

test('repeat pack and dispatch reserve work and create stock, sale, fee and payroll records while away', () => {
  let state = hire({ ...newGame(), business: 40000, stock: 4,
    ventures: ['commerce', 'agency'], orders: orders(4), nextOrder: 5 });
  const id = state.workers[0].id;
  state = queue(state, id, 'pack');
  state = queue(state, id, 'ship');
  state = act(state, 'team-priority', { id, kind: 'ship' });
  assert.equal(state.workers[0].active.order, 1);
  state = act(state, 'travel', 'agency');
  for (let i = 0; i < 4; i++) state = act(state, 'wait');
  assert.equal(state.venue, 'agency');
  assert.equal(state.stock, 0);
  assert.equal(state.shipped, 4);
  assert.equal(state.orders.length, 0);
  assert.equal(state.workers[0].completed, 8);
  assert.equal(state.workers[0].paid, 7200);
  assert.equal(state.business, 40000 + 4 * (2900 - 400 - 232) + 600 - 7200);
  assert.equal(state.ledger.filter(item => item.label.startsWith('Payroll')).length, 1);
  assert(state.ledger.some(item => item.label.includes('Sale #1 · Avery Chen') && item.venue === 'commerce'));
  state = act(state, 'wait');
  assert.equal(state.workers[0].paid, 7200);
});

test('manual and delegated fulfillment cannot claim the same parcel', () => {
  let state = hire({ ...newGame(), business: 30000, orders: orders(1, true) });
  const id = state.workers[0].id;
  state = queue(state, id, 'ship');
  assert.equal(state.workers[0].active.order, 1);
  assert.equal(act(state, 'stage').dispatchOrder, 0);
  assert.equal(act(state, 'ship').shipped, 0);
  state = act(state, 'wait');
  assert.equal(state.shipped, 1);
  assert.equal(state.orders.length, 0);

  state = hire({ ...newGame(), business: 30000, orders: orders(1, true) });
  state = act(state, 'stage');
  state = queue(state, id, 'ship');
  assert.equal(state.workers[0].active, null);
  assert.equal(act(state, 'handoff', 1).shipped, 1);
});

test('packing stations limit concurrent work and the annex unlocks a second bench', () => {
  let state = hire({ ...newGame(), office: true, business: 80000, stock: 5, orders: orders(3) });
  state = hire(state, 1);
  state = hire(state, 2);
  for (const worker of state.workers) state = queue(state, worker.id, 'pack');
  assert.deepEqual(state.workers.map(worker => worker.active?.bay), [0, 1, undefined]);
  assert.equal(new Set(state.workers.filter(worker => worker.active).map(worker => worker.active.order)).size, 2);
});

test('training improves skill, one-off jobs leave the queue, and firing settles accrued pay', () => {
  let state = hire({ ...newGame(), business: 45000, orders: orders(1) });
  const id = state.workers[0].id;
  const skill = state.workers[0].skill;
  state = act(state, 'team-train', { id });
  assert.equal(state.business, 43200);
  state = queue(state, id, 'care', false);
  state = act(state, 'wait');
  assert.equal(state.workers[0].skill, skill + 10);
  assert.equal(state.orders[0].assisted, true);
  assert.equal(state.workers[0].queue.length, 0);
  state = act(state, 'team-fire', { id });
  assert.equal(state.workers.length, 0);
  assert.equal(state.business, 41400);
});

test('manager automates stock, and promotion, resignation and dismissal change the roster', () => {
  let state = hire({ ...newGame(), business: 95000 }, 3);
  const id = state.workers[0].id;
  state = act(state, 'team-auto', { id });
  assert.equal(state.workers[0].active.kind, 'stock');
  state = act(state, 'wait');
  assert.equal(state.stock, 10);
  assert(state.ledger.some(item => item.label.startsWith('Restock')));

  let trainee = hire({ ...newGame(), business: 30000, minute: 960 });
  trainee.workers[0].xp = 3;
  trainee = act(trainee, 'team-promote', { id: trainee.workers[0].id });
  assert.equal(trainee.workers[0].role, 'Specialist');
  assert.equal(trainee.workers[0].wage, 1300);
  trainee = act(trainee, 'team-shift', { id: trainee.workers[0].id, shift: 'late' });
  trainee.minute = 1319;
  trainee.workers[0].lowDays = 1;
  trainee.workers[0].morale = 5;
  trainee = act(trainee, 'tick', undefined, () => 0);
  assert.equal(trainee.workers.length, 0);
  assert.match(trainee.lastMessage, /resigned/);
});

test('an active assignment survives a save and a 0.6.1 save migrates with an empty roster', () => {
  let state = hire({ ...newGame(), business: 30000, stock: 2, orders: orders(2) });
  state = queue(state, state.workers[0].id, 'pack');
  assert.deepEqual(loadGame({ getItem: key => key === SAVE_KEY ? JSON.stringify(state) : null }), state);
  const { workers, interviews, ...legacy } = newGame();
  const save = { ...legacy, business: 3560, dispatchOrder: 1, orders: orders(1, true) };
  const migrated = loadGame({ getItem: key => key === 'btb-first-mile-dispatch-v3' ? JSON.stringify(save) : null });
  assert.equal(migrated.business, 3560);
  assert.equal(migrated.dispatchOrder, 1);
  assert.deepEqual(migrated.workers, []);
});

test('idle workers still cost wages and can bankrupt an overstaffed operation', () => {
  let state = hire({ ...newGame(), business: 3000 });
  assert.equal(state.workers.length, 1);
  for (let i = 0; i < 4; i++) state = act(state, 'wait');
  assert.equal(state.shipped, 0);
  assert.equal(state.workers[0].paid, 7200);
  assert.equal(state.business, -4200);
  assert.equal(state.failed, true);
});

test('manager briefs idle colleagues without overwriting an owner assignment', () => {
  let state = hire({ ...newGame(), office: true, business: 95000 }, 3);
  state = hire(state);
  state = hire(state, 1);
  const [manager, first, second] = state.workers;
  state = queue(state, second.id, 'care', false);
  state = act(state, 'team-auto', { id: manager.id });
  assert.deepEqual(state.workers.find(worker => worker.id === first.id).queue.map(task => task.kind), ['pack', 'ship']);
  assert.deepEqual(state.workers.find(worker => worker.id === second.id).queue, [{ kind: 'care', repeat: false }]);
});

test('Living World imports a 0.7 active shift and preserves reservations and payroll', () => {
  let state = hire({ ...newGame(), business: 30000, stock: 2, orders: orders(2) });
  state = queue(state, state.workers[0].id, 'pack');
  state = act(state, 'tick');
  const oldKey = 'btb-build-your-team-v3';
  assert.notEqual(SAVE_KEY, oldKey);
  const migrated = loadGame({ getItem: key => key === oldKey ? JSON.stringify(state) : null });
  assert.deepEqual(migrated, state);
  assert.equal(migrated.workers[0].worked, 1);
});
