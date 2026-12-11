import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, devices } from 'playwright';

const target = process.env.PLAYTEST_URL ?? 'http://localhost:3000/slice/';
const output = process.env.CAPTURE_DIR ?? '/tmp/btb06';
const prefix = process.env.CAPTURE_PREFIX ?? 'after';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
await mkdir(output, { recursive: true });
try {
  const page = await browser.newPage({ ...devices['iPhone 13'], deviceScaleFactor: 1,
    ignoreHTTPSErrors: process.env.PLAYTEST_CLOUD_PROXY === '1' });
  const broken = [];
  page.on('pageerror', error => broken.push(error.message));
  page.on('response', response => { if (response.status() >= 400 && /\/media\//.test(response.url())) broken.push(response.url()); });
  page.on('console', message => { if (message.type() === 'error' && message.text().includes('Unable to load')) broken.push(message.text()); });
  await page.goto(target);
  if (await page.getByRole('button', { name: 'Start career', exact: true }).count()) {
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${output}/${prefix}-title.png` });
    await page.getByRole('button', { name: 'Start career', exact: true }).tap();
  }
  await page.getByRole('button', { name: 'Start as e-commerce entrepreneur' }).tap();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${output}/${prefix}-portrait.png` });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: `${output}/${prefix}-landscape.png` });
  if (await page.getByRole('button', { name: 'Open phone' }).count()) {
    await page.getByRole('button', { name: 'Open phone' }).tap();
    await page.getByRole('heading', { name: 'Messages' }).waitFor();
    await page.screenshot({ path: `${output}/${prefix}-phone.png` });
  }
  assert.deepEqual(broken, []);
} finally {
  await browser.close();
}
