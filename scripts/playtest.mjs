import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const url = process.env.PLAYTEST_URL ?? 'http://localhost:3000/slice/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    ...devices['iPhone 13'],
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: process.env.PLAYTEST_CLOUD_PROXY === '1',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { Math.random = () => 0.01; });
  await page.goto(url);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);

  async function click(name) {
    await page.getByRole('button', { name, exact: true }).tap();
  }

  await click('Start career');
  await click('Start as e-commerce entrepreneur');
  await page.getByText('$500.00', { exact: true }).waitFor();
  await click('Pause clock');
  await click('Open laptop → Bank → Invest $100');
  await page.getByRole('heading', { name: 'Shop Studio' }).waitFor({ timeout: 15000 });
  await page.getByRole('tab', { name: 'Bank' }).tap();
  await click('Invest $100');
  await page.getByRole('tab', { name: 'Store' }).tap();
  await page.locator('#product').selectOption('lamp');
  await page.getByText(/^Market price/).waitFor();
  await page.locator('#product').selectOption('organizer');
  await click(/^Buy 5 units/);
  await click(/^Run ads/);
  await page.getByRole('tab', { name: 'Orders' }).tap();
  await click('Advance 2 hours');
  await click('Close');
  await click('Pack your first order');
  await page.locator('#message').filter({ hasText: 'Order #1 packed' }).waitFor();
  await click('Collect parcel from the shipping shelf');
  await page.getByText('$30.00', { exact: true }).waitFor();
  await click('Meet the carrier at the loading bay');
  const handoff = page.getByRole('button', { name: 'Hand parcel to carrier' });
  await handoff.waitFor({ timeout: 25000 });
  if (process.env.CAPTURE_DIR) {
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/loading-bay-portrait.png' });
  }
  await handoff.tap();
  await page.locator('#message').filter({ hasText: 'Order #1 shipped' }).waitFor();
  if (process.env.CAPTURE_DIR) {
    await page.locator('#reward strong').waitFor({ state: 'attached' });
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/dispatch-portrait.png' });
  }
  await page.getByText('$52.68', { exact: true }).waitFor();
  await page.reload();
  await click('Continue career');
  await page.getByText('$52.68', { exact: true }).waitFor();

  await page.setViewportSize({ width: 844, height: 390 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 844);
  await click('Zoom in');
  await click('Rotate camera right');
  await page.getByRole('button', { name: 'Game menu' }).tap();
  await page.getByRole('heading', { name: 'Career menu' }).waitFor();
  await page.setViewportSize({ width: 390, height: 664 });
  await page.evaluate(() => {
    const key = 'btb-first-mile-dispatch-v3';
    const save = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...save, business: 26500, shipped: 5 }));
  });
  await page.reload();
  await click('Continue career');
  await page.getByText('$265.00', { exact: true }).waitFor();
  await click('Open phone');
  await click('Call supplier');
  await page.getByRole('heading', { name: 'Shop Studio' }).waitFor({ timeout: 15000 });
  await page.getByRole('tab', { name: 'Property' }).tap();
  await click('Lease studio office');
  await click('Close');
  await click('Tour your new office');
  await page.getByRole('heading', { name: 'Shop Studio' }).waitFor({ timeout: 20000 });
  await page.getByText('Office tour complete.', { exact: false }).last().waitFor();
  await click('Close');
  await click('Game menu');
  await click('Open agency · $75');
  await click('Visit the agency');
  await click('Choose a listing at the agency desk');
  await page.getByRole('heading', { name: 'Listings and clients' }).waitFor({ timeout: 15000 });
  await click('Sign Juniper Studio listing');
  await click('Network for leads · 6 hours');
  await click('Close');
  await click('Meet the buyer at the showing');
  await page.getByRole('heading', { name: 'Showing terrace' }).waitFor({ timeout: 15000 });
  await click('Host the showing');
  await click('Negotiate the offer at the closing table');
  await page.getByRole('heading', { name: 'Closing table' }).waitFor({ timeout: 15000 });
  await click('Send counteroffer');
  await page.locator('#message').filter({ hasText: 'Commission deposited' }).waitFor();
  await page.reload();
  await click('Continue career');
  await click('Choose a listing at the agency desk');
  await page.getByRole('heading', { name: 'Listings and clients' }).waitFor({ timeout: 15000 });
  assert.deepEqual(errors, []);
  console.log('Mobile touch playtest passed: select products, fund, buy, advertise, pack, ship, reload, camera controls, landscape, office lease, diversification, agency showing, negotiation, and commission.');
} finally {
  await browser.close();
}
