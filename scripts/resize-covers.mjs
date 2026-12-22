// Downloads generated covers, then downsizes them to 960px JPEG for fast loading.
import { chromium } from 'playwright';
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';

const dir = path.resolve('public/covers');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const f of await readdir(dir)) {
  if (!f.endsWith('.jpg')) continue;
  const p = path.join(dir, f);
  const before = (await stat(p)).size;
  if (before < 300 * 1024) continue; // already small
  const b64 = (await readFile(p)).toString('base64');
  const dataUrl = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = 960, h = Math.round((img.height / img.width) * w);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.8);
  }, 'data:image/jpeg;base64,' + b64);
  const out = Buffer.from(dataUrl.split(',')[1], 'base64');
  await writeFile(p, out);
  console.log(`${f}: ${(before / 1024).toFixed(0)} KB -> ${(out.length / 1024).toFixed(0)} KB`);
}
await browser.close();
