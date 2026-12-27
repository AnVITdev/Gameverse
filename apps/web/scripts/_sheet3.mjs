// TEMP: contact sheet of rendered frames on a blue background.
import { chromium } from 'playwright';
import { readdir, readFile } from 'node:fs/promises';
const dir = process.argv[2];
const out = process.argv[3];
const prefix = process.argv[4] || '';
const thumbH = process.argv[5] || 220;
const files = (await readdir(dir)).filter((f) => f.endsWith('.png') && f.startsWith(prefix)).sort();
let html = `<body style="margin:0;background:#16557a;color:#fff;font:700 11px monospace;display:flex;flex-wrap:wrap;gap:4px;padding:6px;width:1380px">`;
for (const f of files) {
  const b64 = (await readFile(dir + '/' + f)).toString('base64');
  html += `<div style="background:#1d6387;border:1px solid #2a7aa3;text-align:center;padding:2px"><img src="data:image/png;base64,${b64}" style="height:${thumbH}px;display:block;margin:0 auto"><div>${f.replace('.png', '')}</div></div>`;
}
html += `</body>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
await p.setContent(html, { waitUntil: 'load' });
await p.waitForTimeout(300);
await p.screenshot({ path: out, type: 'jpeg', quality: 85, fullPage: true });
await b.close();
console.log('sheet', out, files.length);
