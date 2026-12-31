// Sandbox smoke test: run offline version (public/downloads/*.html) in separate Chromium profile
// (private temporary folder, does not share data with your browser), play a short game yourself
// and check: the canvas is drawn, the frame runs, the scene changes according to the operation, there are no console errors.
// Usage: node scripts/sandbox.mjs [id] [--shots]
import { chromium } from 'playwright';
import { mkdtemp, rm, readFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--')) || 'gta6';
const wantShots = args.includes('--shots');
const registry = JSON.parse(await readFile(path.resolve('src/registry/games.json'), 'utf8'));
const game = registry.games.find((x) => x.id === id);
if (!game) {
  console.error('Game id not found:', id);
  process.exit(1);
}
const file = path.resolve('public/downloads', game.file);
const url = pathToFileURL(file).href;
const profile = await mkdtemp(path.join(os.tmpdir(), 'gv-sandbox-'));
const shotDir = path.join(os.tmpdir(), 'gv-sandbox-shots');
if (wantShots) await mkdir(shotDir, { recursive: true });

const errors = [];
const ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 1440, height: 900 } });
const page = ctx.pages()[0] || (await ctx.newPage());
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});
const shot = async (name) => {
  if (wantShots) await page.screenshot({ path: path.join(shotDir, `${id}-${name}.jpg`), type: 'jpeg', quality: 80 });
};
const hashCanvas = () =>
  page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return -1;
    const g = c.getContext('2d');
    if (!g) return -2;
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 397) h = (h * 31 + d[i] + (d[i + 1] << 8)) | 0;
    return h;
  });

console.log(`# sandbox: ${id} (${game.file}) — temporary profile ${profile}`);
await page.goto(url, { waitUntil: 'load', timeout: 20000 });
await page.waitForTimeout(1300);

const info = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  if (!c) return null;
  const r = c.getBoundingClientRect();
  return { w: c.width, h: c.height, cssW: Math.round(r.width), cssH: Math.round(r.height), gl: !!document.querySelector('.g-gl'), title: document.title };
});
if (!info) {
  console.error('FAIL: no canvas');
  await ctx.close();
  await rm(profile, { recursive: true, force: true });
  process.exit(1);
}
console.log(`canvas ${info.w}x${info.h} (display ${info.cssW}x${info.cssH}) · postFX=${info.gl ? 'on' : 'off'} · "${info.title}"`);
await shot('1-menu');

const box = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const r = c.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
});
const at = (lx, ly) => ({ x: box.x + (box.w * lx) / 1280, y: box.y + (box.h * ly) / 720 });

// count real frames in 600ms
const frames = await page.evaluate(
  () =>
    new Promise((res) => {
      let n = 0;
      const t0 = performance.now();
      const tick = () => {
        n++;
        if (performance.now() - t0 < 600) requestAnimationFrame(tick);
        else res(n);
      };
      requestAnimationFrame(tick);
    }),
);
const h0 = await hashCanvas();
await page.waitForTimeout(350);
const h1 = await hashCanvas();

// Enter the game using the start button on the canvas (menu in the bottom middle)
const p0 = at(640, 609);
await page.mouse.click(p0.x, p0.y);
await page.waitForTimeout(1000);
const h2 = await hashCanvas();
await shot('2-play');

// Get in the car, drive, drift, get out, shoot
await page.keyboard.press('f');
await page.waitForTimeout(320);
await page.keyboard.down('w');
await page.waitForTimeout(1250);
const h3 = await hashCanvas();
await shot('3-drive');
await page.keyboard.down(' ');
await page.keyboard.down('d');
await page.waitForTimeout(450);
await page.keyboard.up('d');
await page.keyboard.up(' ');
await page.waitForTimeout(200);
await page.keyboard.up('w');
await page.keyboard.press('f');
await page.waitForTimeout(320);
await page.keyboard.down('w');
await page.waitForTimeout(600);
await page.keyboard.up('w');
const p1 = at(760, 330);
await page.mouse.click(p1.x, p1.y);
await page.waitForTimeout(300);
await shot('4-shoot');
const h4 = await hashCanvas();

// Local storage (record/score) in temporary profile
const store = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('gv'))));

const checks = [
  ['drawable canvas (with content)', h0 !== 0 && h0 !== -1],
  // Chromium headless draws WebGL in software (slower than real GPU), so only needs >4 frames/0.6s
  ['game running frames (>4 frames/0.6s)', frames > 4],
  ['Press the start button to enter the game', h2 !== h1],
  ['Get in the car + drive to change the scene', h3 !== h2],
  ['Get out of the car + shoot to change the scene', h4 !== h3],
  ['no console error', errors.length === 0],
];
// Note: Static menu (no movement) is normal for some games, not considered an error
if (h0 === h1) console.log('note static menu (unchanged over time) — ignores checking for menu movement');
console.log(`khung/0.6s = ${frames} · hash ${h0} → ${h1} → ${h2} → ${h3} → ${h4}`);
for (const [name, ok] of checks) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
if (errors.length) for (const e of errors.slice(0, 5)) console.log('  ! ' + e);
const keys = Object.keys(store);
console.log(`localStorage: ${keys.length ? keys.map((k) => `${k}=${typeof store[k] === 'string' ? store[k] : JSON.stringify(store[k])}`).join(', ') : '(empty)'}`);
if (wantShots) console.log('Photo:' + shotDir);
const pass = checks.every(([, ok]) => ok);
await ctx.close();
await rm(profile, { recursive: true, force: true });
console.log(pass ? 'SANDBOX PASS' : 'SANDBOX FAIL');
process.exit(pass ? 0 : 1);
