// Browser QA with Playwright: opens every page in real Chromium, runs a short play script,
// saves screenshots and reports console errors / page errors.
// Usage: node scripts/qa.mjs [baseUrl] [--offline]
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const offline = args.includes('--offline');
const base = args.find((a) => !a.startsWith('--')) || 'http://127.0.0.1:4173';
const outDir = process.env.QA_OUT || path.join(os.tmpdir(), 'gameverse-qa');
await mkdir(outDir, { recursive: true });

const registry = JSON.parse(await readFile(path.resolve('src/registry/games.json'), 'utf8'));
const OFFLINE_FILES = Object.fromEntries(registry.games.map((g) => [g.id, g.file]));

// steps: click (logical 1280x720 coords), key (down+up after `hold` ms), hold (down), up, wait, shot
const SCRIPTS = {
  moba: [
    { wait: 600 }, { shot: 'moba-menu' },
    { click: [640, 396] }, { wait: 300 }, { shot: 'moba-pick' },
    { click: [640, 624] }, { wait: 1200 }, { shot: 'moba-play' },
    { hold: 'd', ms: 500 }, { hold: 's', ms: 400 }, { key: 'q' }, { wait: 500 },
    { key: 'e' }, { wait: 400 }, { key: 'r' }, { wait: 600 }, { shot: 'moba-fight' },
    { key: 'b' }, { wait: 400 }, { key: '1' }, { wait: 300 }, { shot: 'moba-shop' },
    { key: 'b' }, { wait: 2500 }, { shot: 'moba-late' },
  ],
  'warrior-h5': [
    { wait: 600 }, { shot: 'warrior-menu' },
    { click: [640, 590] }, { wait: 900 }, { shot: 'warrior-play' },
    { hold: 'd', ms: 500 }, { up: 'd' },
    { key: 'j' }, { wait: 180 }, { key: 'j' }, { wait: 180 }, { key: 'j' }, { wait: 450 }, { shot: 'warrior-fight' },
    { key: 'k' }, { wait: 300 }, { key: 'w' }, { wait: 350 }, { key: 'q' }, { wait: 600 }, { shot: 'warrior-ult' },
    { hold: 'j', ms: 600 }, { wait: 300 }, { shot: 'warrior-late' },
  ],
  pubg: [
    { wait: 600 }, { shot: 'pubg-menu' },
    { click: [640, 610] }, { wait: 900 }, { shot: 'pubg-play' },
    { hold: 'd', ms: 500 }, { up: 'd' },
    { click: [900, 300] }, { wait: 250 }, { shot: 'pubg-aim' },
    { hold: ' ', ms: 900 }, { wait: 300 }, { shot: 'pubg-fight' },
    { key: 'r' }, { wait: 600 }, { key: 'q' }, { wait: 250 }, { key: 'h' }, { wait: 400 },
    { hold: 'Shift', ms: 500 }, { hold: 'a', ms: 600 }, { up: 'a' },
    { key: 'c' }, { wait: 200 }, { hold: ' ', ms: 800 }, { wait: 400 }, { shot: 'pubg-late' },
  ],
  gta6: [
    { wait: 700 }, { shot: 'gta6-menu' },
    { click: [640, 610] }, { wait: 900 }, { shot: 'gta6-play' },
    { key: 'f' }, { wait: 350 }, { shot: 'gta6-car' },
    { hold: 'w', ms: 1200 }, { up: 'w' }, { hold: ' ', ms: 150 }, { hold: 'a', ms: 450 }, { up: 'a' }, { wait: 250 }, { shot: 'gta6-drive' },
    { hold: 'w', ms: 900 }, { up: 'w' }, { key: 'f' }, { wait: 300 },
    { hold: 'w', ms: 700 }, { up: 'w' },
    { click: [760, 330] }, { wait: 180 }, { shot: 'gta6-shoot' },
    { key: 'p' }, { wait: 300 }, { shot: 'gta6-pause' }, { key: 'p' }, { wait: 400 },
    { hold: 'w', ms: 500 }, { up: 'w' }, { wait: 600 }, { shot: 'gta6-late' },
  ],
  hub: [
    { wait: 700 }, { shot: 'hub-top' },
    { clickSel: '.chip[data-filter="arcade"]' }, { wait: 300 }, { shot: 'hub-filter' },
    { clickSel: '.chip[data-filter="all"]' },
    { scrollSel: '#grid' }, { wait: 500 }, { shot: 'hub-cards' },
  ],
  chess: [
    { wait: 600 }, { shot: 'chess-menu' },
    { click: [775, 458] }, { wait: 500 }, { shot: 'chess-pvp' },
    // hai người chơi: Nf3 Nf6 Ng1 Ng8 lặp hai lần -> hòa do lặp thế 3 lần
    { click: [571, 633] }, { wait: 220 }, { click: [493, 477] }, { wait: 280 },
    { click: [571, 87] }, { wait: 220 }, { click: [493, 243] }, { wait: 280 },
    { click: [493, 477] }, { wait: 220 }, { click: [571, 633] }, { wait: 280 },
    { click: [493, 243] }, { wait: 220 }, { click: [571, 87] }, { wait: 400 }, { shot: 'chess-repeat2' },
    { click: [571, 633] }, { wait: 220 }, { click: [493, 477] }, { wait: 280 },
    { click: [571, 87] }, { wait: 220 }, { click: [493, 243] }, { wait: 280 },
    { click: [493, 477] }, { wait: 220 }, { click: [571, 633] }, { wait: 280 },
    { click: [493, 243] }, { wait: 220 }, { click: [571, 87] }, { wait: 500 }, { shot: 'chess-draw' },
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
  minesweeper: [
    { wait: 600 }, { shot: 'minesweeper-menu' },
    { click: [640, 358] }, { wait: 500 },
    { click: [400, 148] }, { wait: 600 }, { shot: 'minesweeper-play' },
  ],
  '2048': [
    { wait: 600 }, { shot: '2048-menu' },
    { click: [475, 376] }, { wait: 700 },
    { key: 'ArrowLeft' }, { wait: 200 }, { key: 'ArrowDown' }, { wait: 300 }, { shot: '2048-play' },
  ],
  caro: [
    { wait: 600 }, { shot: 'caro-menu' },
    { click: [475, 374] }, { wait: 700 },
    { click: [625, 377] }, { wait: 1300 },
    { click: [625, 411] }, { wait: 1300 }, { shot: 'caro-play' },
  ],
  brick: [
    { wait: 600 }, { shot: 'brick-menu' },
    { click: [640, 531] }, { wait: 700 },
    { key: ' ' }, { wait: 800 }, { hold: 'ArrowLeft', ms: 300 }, { wait: 300 }, { shot: 'brick-play' },
  ],
  mecung: [
    { wait: 600 }, { shot: 'mecung-menu' },
    { click: [640, 547] }, { wait: 700 },
    { hold: 'ArrowLeft', ms: 900 }, { up: 'ArrowLeft' }, { wait: 200 },
    { hold: 'ArrowUp', ms: 700 }, { up: 'ArrowUp' }, { wait: 200 }, { shot: 'mecung-play' },
    { hold: 'ArrowRight', ms: 600 }, { up: 'ArrowRight' }, { key: 'p' }, { wait: 300 }, { shot: 'mecung-pause' }, { key: 'p' }, { wait: 400 },
    { hold: 'ArrowDown', ms: 800 }, { up: 'ArrowDown' }, { wait: 500 }, { shot: 'mecung-late' },
  ],
  sudoku: [
    { wait: 600 }, { shot: 'sudoku-menu' },
    { click: [412, 440] }, { wait: 800 }, { shot: 'sudoku-play' },
    { click: [336, 374] }, { wait: 250 }, { key: '5' }, { wait: 350 }, { shot: 'sudoku-wrong' },
    { key: 'h' }, { wait: 350 }, { key: 'ArrowRight' }, { key: 'h' }, { wait: 350 },
    { click: [1101, 370] }, { wait: 350 }, { shot: 'sudoku-hint' },
    { key: 'p' }, { wait: 300 }, { shot: 'sudoku-pause' }, { key: 'p' }, { wait: 300 },
    { key: 'Escape' }, { wait: 400 }, { click: [640, 527] }, { wait: 700 }, { shot: 'sudoku-daily' },
  ],
  thapcanh: [
    { wait: 700 }, { shot: 'thapcanh-menu' },
    { click: [300, 245] }, { wait: 900 }, { shot: 'thapcanh-play' },
    { click: [1060, 143] }, { wait: 200 }, { click: [200, 200] }, { wait: 400 }, { shot: 'thapcanh-place' },
    { key: 'q' }, { wait: 300 }, { key: '2' }, { wait: 200 }, { key: 'n' }, { wait: 400 }, { shot: 'thapcanh-wave' },
    { key: 'Escape' }, { wait: 300 },
  ],
  flappy: [
    { wait: 600 }, { shot: 'flappy-menu' },
    { click: [640, 531] }, { wait: 700 },
    { key: ' ' }, { wait: 450 }, { key: ' ' }, { wait: 350 }, { shot: 'flappy-play' },
  ],
  pikachu: [
    { wait: 600 }, { shot: 'pikachu-menu' },
    { click: [640, 371] }, { wait: 700 },
    { click: [182, 214] }, { wait: 250 }, { key: 'h' }, { wait: 400 }, { shot: 'pikachu-play' },
  ],
  survival: [
    { wait: 600 }, { shot: 'survival-menu' },
    { click: [640, 572] }, { wait: 700 }, { shot: 'survival-drop' },
    { click: [600, 400] }, { wait: 800 },
    { key: ' ' }, { hold: 'd', ms: 500 }, { up: 'd' }, { key: 'w' }, { wait: 1200 }, { shot: 'survival-play' },
    { key: 'e' }, { wait: 350 }, { key: 'f' }, { hold: ' ', ms: 900 }, { wait: 500 }, { shot: 'survival-play2' },
  ],
  dino: [
    { wait: 600 }, { shot: 'dino-menu' },
    { click: [640, 536] }, { wait: 3400 },
    { hold: 'ArrowUp', ms: 420 }, { up: 'ArrowUp' }, { wait: 160 }, { shot: 'dino-jump' },
    { wait: 1500 }, { shot: 'dino-play' },
  ],
  pong: [
    { wait: 600 }, { shot: 'pong-menu' },
    { click: [512, 424] }, { wait: 1900 },
    { hold: 'ArrowDown', ms: 500 }, { wait: 900 }, { shot: 'pong-play' },
  ],
  blackjack: [
    { wait: 600 }, { shot: 'blackjack-menu' },
    { click: [640, 520] }, { wait: 400 }, { shot: 'blackjack-play' },
  ],
  dice: [
    { wait: 600 }, { shot: 'dice-menu' },
    { click: [640, 520] }, { wait: 400 }, { shot: 'dice-play' },
  ],
  connect4: [
    { wait: 600 }, { shot: 'connect4-menu' },
    { click: [640, 580] }, { wait: 500 }, { shot: 'connect4-play' },
    { click: [640, 360] }, { wait: 400 }, { shot: 'connect4-drop' },
  ],
  battleship: [
    { wait: 600 }, { shot: 'battleship-menu' },
    { click: [640, 560] }, { wait: 500 }, { shot: 'battleship-play' },
    { click: [400, 300] }, { wait: 400 }, { shot: 'battleship-fire' },
  ],
  slingshot: [
    { wait: 600 }, { shot: 'slingshot-menu' },
    { click: [640, 560] }, { wait: 500 }, { shot: 'slingshot-play' },
  ],
  rhythm: [
    { wait: 600 }, { shot: 'rhythm-menu' },
    { click: [640, 560] }, { wait: 500 }, { shot: 'rhythm-play' },
  ],
  mahjong: [
    { wait: 600 }, { shot: 'mahjong-menu' },
    { click: [640, 560] }, { wait: 500 }, { shot: 'mahjong-play' },
  ],
  zombie: [
    { wait: 600 }, { shot: 'zombie-menu' },
    { click: [640, 560] }, { wait: 500 }, { shot: 'zombie-play' },
  ],
  football: [
    { wait: 700 }, { shot: 'football-menu' },
    { click: [640, 525] }, { wait: 500 }, { shot: 'football-kickoff' },
    { hold: 'd', ms: 700 }, { key: ' ' }, { wait: 500 }, { shot: 'football-shot' },
    { hold: 's', ms: 400 }, { hold: 'd', ms: 500 }, { key: ' ' }, { wait: 1200 }, { shot: 'football-play' },
  ],
  roguelike: [
    { wait: 700 }, { shot: 'roguelike-menu' },
    { click: [640, 510] }, { wait: 700 },
    { hold: 'd', ms: 600 }, { wait: 1800 }, { shot: 'roguelike-play' },
    { hold: 'a', ms: 900 }, { hold: 's', ms: 700 }, { wait: 4500 }, { shot: 'roguelike-late' },
    { key: '1' }, { wait: 400 }, { shot: 'roguelike-levelup' },
  ],
  td: [
    { wait: 700 }, { shot: 'td-menu' },
    { click: [640, 519] }, { wait: 800 }, { shot: 'td-start' },
    { click: [150, 130] }, { wait: 250 }, { key: '3' }, { click: [390, 370] }, { wait: 250 },
    { key: '2' }, { click: [660, 340] }, { wait: 300 }, { shot: 'td-built' },
    { key: ' ' }, { wait: 2600 }, { shot: 'td-wave1' },
    { click: [1145, 690] }, { wait: 2800 }, { shot: 'td-wave2' },
  ],
  idle: [
    { wait: 700 }, { shot: 'idle-menu' },
    { click: [640, 519] }, { wait: 900 }, { shot: 'idle-start' },
    { click: [862, 420] }, { wait: 200 }, { click: [862, 420] }, { wait: 200 }, { click: [862, 420] }, { wait: 200 }, { shot: 'idle-hit' },
    { click: [862, 420] }, { wait: 200 }, { click: [862, 420] }, { wait: 200 }, { click: [862, 420] }, { wait: 350 }, { shot: 'idle-kill' },
    { key: '1' }, { wait: 300 }, { key: '2' }, { wait: 300 }, { click: [640, 632] }, { wait: 500 }, { shot: 'idle-upgrade' },
  ],
  basketball: [
    { wait: 700 }, { shot: 'basketball-menu' },
    { click: [640, 519] }, { wait: 800 }, { shot: 'basketball-ready' },
    { drag: [200, 590, 112, 706] }, { wait: 350 }, { shot: 'basketball-flight' },
    { wait: 1100 }, { shot: 'basketball-score' },
    { drag: [200, 590, 130, 690] }, { wait: 1400 }, { shot: 'basketball-next' },
  ],
  drift: [
    { wait: 700 }, { shot: 'drift-menu' },
    { click: [640, 519] }, { wait: 500 },
    { hold: 'w', ms: 900 }, { wait: 200 }, { shot: 'drift-play' },
    { hold: 'd', ms: 160 }, { hold: 'w', ms: 600 }, { hold: 'd', ms: 200 }, { hold: 'w', ms: 500 }, { shot: 'drift-corner' },
    { hold: 'd', ms: 160 }, { hold: 'w', ms: 700 }, { hold: 'a', ms: 140 }, { hold: 'w', ms: 600 }, { shot: 'drift-late' },
  ],
  whack: [
    { wait: 600 }, { shot: 'whack-menu' },
    { click: [640, 552] }, { wait: 1250 },
    { click: [640, 416] }, { wait: 250 }, { click: [460, 416] }, { wait: 250 },
    { click: [820, 416] }, { wait: 250 }, { click: [640, 256] }, { wait: 150 }, { shot: 'whack-play' },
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
    // domcontentloaded: không chờ font/CSS ngoài (Google Fonts chậm có thể làm timeout cả loạt trang)
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('canvas', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(250);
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
      if (step.drag) {
        const b = await box();
        if (!b) throw new Error('no canvas for drag');
        const pt = (p) => [b.l + (p[0] / 1280) * b.w, b.t + (p[1] / 720) * b.h];
        const [x1, y1] = pt(step.drag);
        const [x2, y2] = pt(step.drag.slice(2, 4));
        await page.mouse.move(x1, y1);
        await page.mouse.down();
        await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 });
        await page.mouse.move(x2, y2, { steps: 6 });
        await page.waitForTimeout(160);
        await page.mouse.up();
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
