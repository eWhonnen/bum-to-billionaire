import assert from 'node:assert/strict';
import test from 'node:test';
import { economy } from '../slice/economy.js';
import { newGame, perform, loadGame, SAVE_KEY } from '../slice/simulation.js';

const favorable = (state, action, value) => perform(state, action, value, () => 0.01);
const adverse = (state, action, value) => perform(state, action, value, () => 0.99);

test('career select grants $500 and prevents starting an unavailable industry', () => {
  const selection = newGame('');
  assert.equal(favorable(selection, 'start', 'coffee'), selection);
  const agent = favorable(selection, 'start', 'agency');
  assert.equal(agent.personal, 50000);
  assert.deepEqual(agent.ventures, ['agency']);
  assert.equal(agent.business, 0);
});

test('an agent can close a commission deal without paying for a lead', () => {
  let state = newGame('agency');
  state = favorable(state, 'agency-list', 'studio');
  state = favorable(state, 'agency-lead', 'network');
  assert.equal(state.agency.stage, 'showing');
  state = favorable(state, 'agency-show');
  assert.equal(state.agency.stage, 'offer');
  assert.equal(favorable(state, 'agency-negotiate', 'accept').agency.stage, 'offer');
  state = favorable(state, 'agency-negotiate', 'counter');
  assert.equal(state.agency.sales, 1);
  assert.equal(state.agency.stage, 'listings');
  assert.equal(state.personal, 50000);
  assert.equal(state.business, 141750);
  assert.equal(state.accounts.revenue, 141750);
  assert.equal(state.reputation, 56);
  assert.deepEqual(loadGame({ getItem: key => key === SAVE_KEY ? JSON.stringify(state) : null }), state);
});

test('campaign spending is retained when prospects walk and a counter can fail', () => {
  let state = favorable(newGame('agency'), 'fund', 10000);
  state = favorable(state, 'agency-list', 'duplex');
  state = adverse(state, 'agency-lead', 'campaign');
  assert.equal(state.business, 5200);
  assert.equal(state.agency.stage, 'market');
  state = favorable(state, 'agency-lead', 'network');
  state = favorable(state, 'agency-show');
  state = adverse(state, 'agency-negotiate', 'counter');
  assert.equal(state.agency.stage, 'market');
  assert.equal(state.agency.sales, 0);
  assert.equal(state.reputation, 48);
});

test('a closing funds a second business and orders still generate while visiting the agency', () => {
  let state = { ...newGame('agency'), business: 60000 };
  state = favorable(state, 'diversify', 'commerce');
  assert.deepEqual(state.ventures, ['agency', 'commerce']);
  assert.equal(state.business, 50000);
  state = favorable(state, 'travel', 'commerce');
  state = favorable(state, 'buy');
  state = favorable(state, 'travel', 'agency');
  state = favorable(state, 'wait');
  assert(state.orders.length > 0);
  assert.equal(state.stock, 5);
});

test('revolving credit charges interest, and market regimes change', () => {
  let state = favorable(newGame(), 'borrow');
  assert.equal(state.debt, 10000);
  state = favorable({ ...state, minute: 1439 }, 'tick');
  assert(state.business < 10000);
  assert.equal(state.debt, 10000);
  state = favorable(state, 'repay');
  assert.equal(state.business, 0);
  assert(state.debt > 0);
  const markets = Array.from({ length: 30 }, (_, day) => economy(day + 1));
  assert(markets.some(market => market.conditions === 'Boom'));
  assert(markets.some(market => market.conditions === 'Recession'));
  assert(markets.some(market => market.competitors.some(rival => rival.status === 'Exited market')));
});

test('0.3 migration preserves active commerce and removes survival stats', () => {
  const { venue, ventures, reputation, accounts, debt, agency, reviews, ...old } = newGame();
  const saved = { ...old, version: 2, personal: 37200, business: 21234, energy: 0, hunger: 100, happiness: 12,
    office: true, officeVisited: true, stock: 4, orders: [{ id: 4, price: 3000, packed: true }] };
  const migrated = loadGame({ getItem: key => key === 'btb-bedroom-v2' ? JSON.stringify(saved) : null });
  assert.equal(migrated.business, 21234);
  assert.equal(migrated.office, true);
  assert.equal(migrated.orders[0].packed, true);
  assert.equal('hunger' in migrated, false);
  assert.deepEqual(migrated.ventures, ['commerce']);
});

test('First Mile loads the prior Entrepreneur’s World browser save', () => {
  const prior = { ...newGame('agency'), business: 19200 };
  const saved = loadGame({ getItem: key => key === 'btb-entrepreneur-v3' ? JSON.stringify(prior) : null });
  assert.deepEqual(saved, prior);
  assert.notEqual(SAVE_KEY, 'btb-entrepreneur-v3');
});
