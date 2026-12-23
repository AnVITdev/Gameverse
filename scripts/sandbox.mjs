// Sandbox smoke test: chạy bản offline (public/downloads/*.html) trong hồ sơ Chromium tách biệt
// (thư mục tạm riêng, không dùng chung dữ liệu với trình duyệt của bạn), tự chơi một đoạn ngắn
// và kiểm tra: canvas vẽ được, khung hình chạy, cảnh thay đổi theo thao tác, không có lỗi console.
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
  console.error('Không tìm thấy game id:', id);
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

console.log(`# sandbox: ${id} (${game.file}) — hồ sơ tạm ${profile}`);
await page.goto(url, { waitUntil: 'load', timeout: 20000 });
await page.waitForTimeout(1300);

const info = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  if (!c) return null;
  const r = c.getBoundingClientRect();
  return { w: c.width, h: c.height, cssW: Math.round(r.width), cssH: Math.round(r.height), gl: !!document.querySelector('.g-gl'), title: document.title };
});
if (!info) {
  console.error('FAIL: không có canvas');
  await ctx.close();
  await rm(profile, { recursive: true, force: true });
  process.exit(1);
}
console.log(`canvas ${info.w}x${info.h} (hiển thị ${info.cssW}x${info.cssH}) · postFX=${info.gl ? 'on' : 'off'} · "${info.title}"`);
await shot('1-menu');

const box = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const r = c.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
});
const at = (lx, ly) => ({ x: box.x + (box.w * lx) / 1280, y: box.y + (box.h * ly) / 720 });

// đếm khung hình thật trong 600ms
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

// vào game bằng nút bắt đầu trên canvas (menu ở giữa dưới)
const p0 = at(640, 609);
await page.mouse.click(p0.x, p0.y);
await page.waitForTimeout(1000);
const h2 = await hashCanvas();
await shot('2-play');

// lên xe, lái, drift, xuống xe, bắn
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

// lưu trữ cục bộ (kỷ lục/điểm) trong hồ sơ tạm
const store = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('gv'))));

const checks = [
  ['canvas vẽ được (có nội dung)', h0 !== 0 && h0 !== -1],
  // Chromium headless vẽ WebGL bằng phần mềm (chậm hơn GPU thật), nên chỉ cần >4 khung/0.6s
  ['game chạy khung hình (>4 khung/0.6s)', frames > 4],
  ['bấm nút bắt đầu vào được game', h2 !== h1],
  ['lên xe + lái làm cảnh đổi', h3 !== h2],
  ['xuống xe + bắn làm cảnh đổi', h4 !== h3],
  ['không lỗi console', errors.length === 0],
];
// ghi chú: menu tĩnh (không chuyển động) là bình thường với một số game, không tính là lỗi
if (h0 === h1) console.log('note menu tĩnh (không đổi theo thời gian) — bỏ qua kiểm tra chuyển động menu');
console.log(`khung/0.6s = ${frames} · hash ${h0} → ${h1} → ${h2} → ${h3} → ${h4}`);
for (const [name, ok] of checks) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
if (errors.length) for (const e of errors.slice(0, 5)) console.log('  ! ' + e);
const keys = Object.keys(store);
console.log(`localStorage: ${keys.length ? keys.map((k) => `${k}=${typeof store[k] === 'string' ? store[k] : JSON.stringify(store[k])}`).join(', ') : '(trống)'}`);
if (wantShots) console.log('Ảnh chụp: ' + shotDir);
const pass = checks.every(([, ok]) => ok);
await ctx.close();
await rm(profile, { recursive: true, force: true });
console.log(pass ? 'SANDBOX PASS' : 'SANDBOX FAIL');
process.exit(pass ? 0 : 1);
