// Browser QA with Playwright: opens every page in real Chromium, runs a short play script,
// saves screenshots and reports console errors / page errors.
// Usage: node scripts/qa.mjs [baseUrl] [--offline]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const offline = args.includes('--offline');
const base = args.find((a) => !a.startsWith('--')) || 'http://127.0.0.1:4173';
const outDir = process.env.QA_OUT || path.join(os.tmpdir(), 'gameverse-qa');
await mkdir(outDir, { recursive: true });

const OFFLINE_FILES = {
  chess: 'co-vua.html', ludo: 'co-ca-ngua.html', oanquan: 'o-an-quan.html', horror: 'anh-sang-cuoi-duong.html',
  boom: 'bum-bum.html', snake: 'ran-than.html', sokoban: 'day-thung.html', tetris: 'xep-gach.html', memory: 'tri-nho.html',
};

// steps: click (logical 1280x720 coords), key (down+up after `hold` ms), hold (down), up, wait, shot
const SCRIPTS = {
  hub: [
    { wait: 700 }, { shot: 'hub-top' },
    { clickSel: '.chip[data-filter="kinh-di"]' }, { wait: 300 }, { shot: 'hub-filter' },
    { clickSel: '.chip[data-filter="all"]' },
    { scrollSel: '#grid' }, { wait: 500 }, { shot: 'hub-cards' },
  ],
  chess: [
    { wait: 600 }, { shot: 'chess-menu' },
    { click: [505, 408] }, { wait: 500 },
    { click: [415, 555] }, { wait: 250 }, { click: [415, 399] }, { wait: 1600 }, { shot: 'chess-play' },
  ],
  ludo: [
    { wait: 600 }, { shot: 'ludo-menu' },
    { click: [640, 462] }, { wait: 900 },
    { key: ' ' }, { wait: 1500 }, { shot: 'ludo-roll' },
    { key: ' ' }, { wait: 3500 }, { shot: 'ludo-play' },
  ],
  oanquan: [
    { wait: 600 }, { shot: 'oanquan-menu' },
    { click: [640, 552] }, { wait: 1200 }, { shot: 'oanquan-play' },
  ],
  horror: [
    { wait: 600 }, { shot: 'horror-menu' },
    { click: [640, 592] }, { wait: 800 },
    { hold: 'd', ms: 500 }, { hold: 's', ms: 400 }, { hold: 'a', ms: 500 }, { wait: 500 }, { shot: 'horror-play' },
    { hold: 'w', ms: 500 }, { hold: 'd', ms: 600 }, { hold: 's', ms: 500 }, { hold: 'a', ms: 500 },
    { wait: 7000 }, { shot: 'horror-late' },
  ],
  boom: [
    { wait: 600 }, { shot: 'boom-menu' },
    { click: [640, 532] }, { wait: 700 },
    { hold: 'd', ms: 400 }, { key: ' ' }, { wait: 900 }, { shot: 'boom-play' },
  ],
  snake: [
    { wait: 600 }, { shot: 'snake-menu' },
    { click: [640, 529] }, { wait: 700 },
    { key: 'ArrowRight' }, { wait: 500 }, { key: 'ArrowDown' }, { wait: 600 }, { shot: 'snake-play' },
  ],
  sokoban: [
    { wait: 600 }, { shot: 'sokoban-menu' },
    { click: [335, 308] }, { wait: 900 }, { key: 'ArrowRight' }, { wait: 250 }, { key: 'ArrowUp' }, { wait: 400 }, { shot: 'sokoban-play' },
  ],
  tetris: [
    { wait: 600 }, { shot: 'tetris-menu' },
    { click: [640, 532] }, { wait: 800 },
    { key: 'ArrowLeft' }, { key: 'ArrowUp' }, { wait: 150 }, { key: ' ' }, { wait: 900 }, { shot: 'tetris-play' },
  ],
  memory: [
    { wait: 600 }, { shot: 'memory-menu' },
    { click: [640, 532] }, { wait: 800 }, { shot: 'memory-play' },
  ],
};

const only = (process.env.QA_ONLY || '').split(',').filter(Boolean);
const IDS = (offline ? Object.keys(OFFLINE_FILES) : ['hub', ...Object.keys(OFFLINE_FILES)]).filter((id) => only.length === 0 || only.includes(id));

const browser = await chromium.launch();
let failed = 0;
for (const id of IDS) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  const url = offline
    ? 'file:///' + path.resolve('public/downloads', OFFLINE_FILES[id]).replace(/\\/g, '/')
    : `${base}/${id === 'hub' ? '' : id + '.html'}`;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 15000 });
    const box = async () =>
      page.evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c) return null;
        const r = c.getBoundingClientRect();
        return { l: r.left, t: r.top, w: r.width, h: r.height };
      });
    for (const step of SCRIPTS[id]) {
      if (step.wait) await page.waitForTimeout(step.wait);
      if (step.shot) await page.screenshot({ path: path.join(outDir, `${step.shot}.jpg`), type: 'jpeg', quality: 70 });
      if (step.clickSel) await page.click(step.clickSel);
      if (step.scrollSel) await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'start' }), step.scrollSel);
      if (step.click) {
        const b = await box();
        if (!b) throw new Error('no canvas for click');
        await page.mouse.click(b.l + (step.click[0] / 1280) * b.w, b.t + (step.click[1] / 720) * b.h);
      }
      if (step.key) await page.keyboard.press(step.key === ' ' ? 'Space' : step.key);
      if (step.hold) {
        await page.keyboard.down(step.hold);
        await page.waitForTimeout(step.ms);
        await page.keyboard.up(step.hold);
      }
    }
    const state = await page.evaluate(() => ({
      canvas: !!document.querySelector('canvas'),
      gl: !!document.querySelector('canvas.g-gl.on'),
      title: document.title,
      canvSize: (() => {
        const c = document.querySelector('canvas');
        return c ? `${c.width}x${c.height}` : 'none';
      })(),
    }));
    const bad = errors.length > 0;
    if (bad) failed++;
    console.log(`${bad ? 'FAIL' : 'ok  '} ${id.padEnd(8)} ${url} canvas=${state.canvSize} gl=${state.gl ? 'on' : 'off'} errors=${errors.length}`);
    for (const e of errors.slice(0, 6)) console.log('      ' + e);
  } catch (e) {
    failed++;
    console.log(`FAIL ${id.padEnd(8)} ${url} -> ${e.message.split('\n')[0]}`);
    for (const er of errors.slice(0, 6)) console.log('      ' + er);
  }
  await ctx.close();
}
await browser.close();
console.log(`\nScreenshots: ${outDir}`);
console.log(failed === 0 ? 'QA PASS' : `QA FAIL (${failed} page(s))`);
process.exit(failed === 0 ? 0 : 1);
