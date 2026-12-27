// TEMP tool: render CC0 Poly Haven / Kenney 3D models into isometric sprite frames.
// Usage: node scripts/_render.mjs <spec.json> [jobFileKey...]
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = 'C:/Users/VIET AN/AppData/Local/Temp/opencode/ph';
const specPath = process.argv[2];
const onlyKeys = process.argv.slice(3);
const spec = JSON.parse(await readFile(specPath, 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => {
  try {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const fp = path.join(ROOT, u);
    const buf = await readFile(fp);
    res.writeHead(200, { 'content-type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'access-control-allow-origin': '*' });
    res.end(buf);
  } catch (e) { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('pageerr', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:${port}/render/index.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
await mkdir(path.join(ROOT, 'out'), { recursive: true });
for (const job of spec.jobs) {
  if (onlyKeys.length && !onlyKeys.some((k) => job.name.startsWith(k))) continue;
  if (job.skip) continue;
  const t0 = Date.now();
  try {
    const r = await page.evaluate(async (j) => {
      try { return await window.renderJob(j); } catch (e) { return { err: String(e && e.stack || e) }; }
    }, job);
    if (r.err) { console.log('ERR', job.name, r.err.slice(0, 500)); continue; }
    const b64 = r.png.replace(/^data:image\/png;base64,/, '');
    await writeFile(path.join(ROOT, 'out', job.name + '.png'), Buffer.from(b64, 'base64'));
    console.log('ok', job.name, r.png.length, 'b64chars', Date.now() - t0 + 'ms', JSON.stringify(r.box));
  } catch (e) { console.log('FAIL', job.name, String(e).slice(0, 300)); }
}
await browser.close();
server.close();
