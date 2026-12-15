import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const url = process.env.PLAYTEST_URL ?? 'http://localhost:3000/slice/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ ...devices['iPhone 13'] });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { Math.random = () => 0.01; });
  await page.goto(url);
  await page.getByText('$500.00', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);

  const cdp = await page.context().newCDPSession(page);
  async function walkTo(label, x, y) {
    const rect = await page.locator('#joystick').boundingBox();
    const point = { x: rect.x + rect.width / 2 + x * 34, y: rect.y + rect.height / 2 + y * 34 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    try {
      await page.getByRole('button', { name: `Use ${label}`, exact: true }).waitFor({ timeout: 12000 });
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await page.getByRole('button', { name: `Use ${label}`, exact: true }).tap();
  }
  await walkTo('Laptop', 0.03, -1);
  await page.getByRole('tab', { name: 'Bank' }).tap();
  await page.getByRole('button', { name: 'Invest $100' }).tap();
  await page.getByRole('tab', { name: 'Store' }).tap();
  await page.getByRole('button', { name: 'Buy 5 units' }).tap();
  await page.getByRole('button', { name: 'Run ads' }).tap();
  await page.getByRole('button', { name: 'Close' }).tap();
  await page.getByRole('button', { name: 'Game menu' }).tap();
  await page.getByRole('button', { name: 'Wait 2 hours' }).tap();
  await page.getByRole('button', { name: 'Close' }).tap();

  await walkTo('Packing desk', 0.96, 0.27);
  await page.getByRole('button', { name: 'Pack one order' }).tap();
  assert.match(await page.locator('#panel-status').textContent(), /Order #1 packed/);
  await page.getByRole('button', { name: 'Close' }).tap();
  await walkTo('Shipping shelf', 0.83, 0.56);
  await page.getByRole('button', { name: 'Ship one parcel' }).tap();
  assert.match(await page.locator('#panel-status').textContent(), /Order #1 shipped/);
  await page.getByText('$52.68', { exact: true }).waitFor();
  await page.reload();
  await page.getByText('$52.68', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('iPhone viewport touch playtest passed: fund, buy, advertise, pack, ship, reload.');
} finally {
  await browser.close();
}
