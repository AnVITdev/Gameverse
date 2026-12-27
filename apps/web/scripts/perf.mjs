// CPU frame-cost probe with Playwright + CDP Performance metrics.
// Headless Chromium throttles rAF and renders WebGL in software, so wall-clock FPS is not
// representative here. Instead we measure how much main-thread time each frame costs
// (ScriptDuration / TaskDuration per rendered frame) — the number that matters for 60 FPS.
// Usage: node scripts/perf.mjs [baseUrl] [id1,id2,...]
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const base = args.find((a) => !a.includes(',')) || 'http://127.0.0.1:4173';
const ids = (args.find((a) => a.includes(',')) || 'moba,warrior-h5,pubg,survival,horror,boom,snake,tetris').split(',');
const RUN_MS = 2500;
// Frame budget: 16.6ms total; keep JS under 9ms/frame and total main-thread under 12ms/frame.
const SCRIPT_BUDGET = 9;
const TASK_BUDGET = 12;

const browser = await chromium.launch();
let worst = 0;
for (const id of ids) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(`${base}/${id}.html`, { waitUntil: 'load', timeout: 15000 });
  await page.waitForTimeout(900);
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { l: r.left, t: r.top, w: r.width, h: r.height };
  });
  if (box) {
    await page.mouse.click(box.l + box.w * 0.5, box.t + box.h * 0.86);
    await page.waitForTimeout(500);
    await page.keyboard.down('d');
  }
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const m0 = await read();
  // count rendered frames during the window
  await page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        window.__frames = 0;
        const t0 = performance.now();
        const tick = () => {
          window.__frames++;
          if (performance.now() - t0 < ms) requestAnimationFrame(tick);
          else resolve(window.__frames);
        };
        requestAnimationFrame(tick);
      }),
    RUN_MS,
  );
  const m1 = await read();
  const frames = Math.max(1, await page.evaluate(() => window.__frames));
  await page.keyboard.up('d').catch(() => {});
  const scriptMs = ((m1.ScriptDuration - m0.ScriptDuration) * 1000) / frames;
  const taskMs = ((m1.TaskDuration - m0.TaskDuration) * 1000) / frames;
  const layoutMs = ((m1.LayoutDuration - m0.LayoutDuration) * 1000) / frames;
  const ok = scriptMs <= SCRIPT_BUDGET && taskMs <= TASK_BUDGET && errors.length === 0;
  if (!ok) worst++;
  console.log(
    `${ok ? 'ok  ' : 'WARN'} ${id.padEnd(11)} frames=${String(frames).padStart(3)} script=${scriptMs.toFixed(2)}ms task=${taskMs.toFixed(2)}ms layout=${layoutMs.toFixed(2)}ms err=${errors.length}`,
  );
  await ctx.close();
}
await browser.close();
console.log(worst === 0 ? 'PERF OK' : `PERF WARN (${worst})`);
process.exit(0);
