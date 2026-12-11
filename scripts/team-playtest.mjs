import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { newGame, SAVE_KEY } from '../slice/simulation.js';

const url = process.env.PLAYTEST_URL ?? 'http://localhost:3000/slice/';
const directory = process.env.CAPTURE_DIR;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ ...devices['iPhone 13'], deviceScaleFactor: 1,
    ignoreHTTPSErrors: process.env.PLAYTEST_CLOUD_PROXY === '1' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Unable to load')) errors.push(message.text());
  });
  const fixture = {
    ...newGame(), business: 20000, stock: 4, ventures: ['commerce', 'agency'], nextOrder: 5,
    orders: Array.from({ length: 4 }, (_, index) => ({ id: index + 1, price: 2900, packed: false })),
  };
  await page.addInitScript(([key, state]) => {
    Math.random = () => 0.98;
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
  }, [SAVE_KEY, fixture]);
  await page.goto(url);

  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  const capture = async filename => {
    if (!directory) return;
    await mkdir(directory, { recursive: true });
    await page.screenshot({ path: `${directory}/${filename}.png` });
  };
  await tap('Continue career');
  await tap('Pause clock');
  await tap('Open team');
  await tap('Interview Avery Chen');
  await capture('recruitment-portrait');
  await tap('Hire Avery Chen');
  await page.getByRole('heading', { name: 'Avery Chen' }).waitFor();
  await tap('Add assignment');
  await page.getByLabel('Task', { exact: true }).selectOption('ship');
  await tap('Add assignment');
  await page.getByRole('listitem').filter({ hasText: 'Dispatch parcels' }).getByRole('button', { name: 'Move first' }).tap();
  await capture('active-queue-portrait');
  await tap('Close');
  await page.waitForTimeout(12000);
  await capture('packing-portrait');
  await page.setViewportSize({ width: 844, height: 390 });
  await capture('packing-landscape');
  await page.setViewportSize({ width: 390, height: 664 });

  await page.reload();
  await tap('Continue career');
  await tap('Pause clock');
  await tap('Game menu');
  await tap('Visit the agency');
  await tap('Game menu');
  for (let i = 0; i < 4; i++) await tap('Wait 2 hours');
  await tap('Close');
  await page.getByText('$224.72', { exact: true }).waitFor();
  await tap('Open team');
  await page.getByText('$72.00', { exact: true }).first().waitFor();
  await capture('paid-shift-portrait');
  const result = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  assert.equal(result.venue, 'agency');
  assert.equal(result.shipped, 4);
  assert.equal(result.stock, 0);
  assert.equal(result.workers[0].paid, 7200);
  assert.equal(result.workers[0].completed, 8);
  assert.equal(result.ledger.filter(event => event.label.startsWith('Payroll')).length, 1);
  assert.deepEqual(errors, []);
  console.log('Team touch playthrough passed: interviewed, hired, prioritized, packed, shipped four orders and paid $72 while away.');
} finally {
  await browser.close();
}
