import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, devices } from 'playwright';
import { newGame, perform, SAVE_KEY } from '../slice/simulation.js';

const url = process.env.PLAYTEST_URL ?? 'http://localhost:3000/slice/';
const output = resolve(process.env.CAPTURE_DIR ?? '/tmp/btb08/current');
const key = process.env.PLAYTEST_SAVE_KEY ?? SAVE_KEY;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'] });
await mkdir(output, { recursive: true });

let state = { ...newGame(), business: 45500, stock: 5, minute: 847, nextOrder: 5,
  orders: Array.from({ length: 4 }, (_, index) => ({ id: index + 1, price: 2900, packed: index === 2 })) };
for (const [action, value] of [
  ['team-interview', { id: 2 }], ['team-hire', { id: 2 }],
  ['team-assign', { id: 2, kind: 'pack', repeat: true }],
]) state = perform(state, action, value, () => 0.98);

try {
  const page = await browser.newPage({ ...devices['iPhone 13'], deviceScaleFactor: 1,
    ignoreHTTPSErrors: process.env.PLAYTEST_CLOUD_PROXY === '1' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (!response.ok() && /\/media\//.test(response.url())) errors.push(response.url());
  });
  page.on('console', message => {
    if (message.type() === 'error' && /Unable to load/.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(([saveKey, save]) => {
    Math.random = () => 0.98;
    if (!localStorage.getItem(saveKey)) localStorage.setItem(saveKey, JSON.stringify(save));
  }, [key, state]);
  await page.goto(url);
  await page.getByRole('button', { name: 'Continue career' }).tap();
  await page.waitForLoadState('networkidle');
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', frame => {
    frames.push({ at: frame.metadata.timestamp, data: frame.data });
    cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 81, maxWidth: 390, maxHeight: 664, everyNthFrame: 1 });
  await page.getByRole('button', { name: 'Collect parcel from the shipping shelf', exact: true }).tap();
  await page.getByRole('button', { name: 'Meet the carrier at the loading bay', exact: true }).tap();
  const handoff = page.getByRole('button', { name: 'Hand parcel to carrier' });
  await handoff.waitFor({ timeout: 50000 });
  await page.screenshot({ path: resolve(output, 'handoff.png') });
  await handoff.tap();
  await page.locator('#reward.active').waitFor();
  await page.screenshot({ path: resolve(output, 'shipment.png') });
  await page.waitForTimeout(1600);
  await cdp.send('Page.stopScreencast');
  assert(frames.length > 6, 'A running visual capture should contain multiple animation frames');
  const list = [];
  for (const [index, frame] of frames.entries()) {
    const file = 'frame-' + String(index).padStart(4, '0') + '.jpg';
    await writeFile(resolve(output, file), Buffer.from(frame.data, 'base64'));
    list.push(`file '${file}'`);
    list.push('duration ' + Math.max(0.042, Math.min(0.45, (frames[index + 1]?.at ?? frame.at + 0.1) - frame.at)));
  }
  await writeFile(resolve(output, 'frames.txt'), list.join('\n') + '\n');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: resolve(output, 'landscape.png') });
  assert.deepEqual(errors, []);
  console.log(`Recorded ${frames.length} real WebGL frames through parcel collection and handoff.`);
} finally {
  await browser.close();
}
