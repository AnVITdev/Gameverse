// Builds one self-contained offline HTML file per game into public/downloads.
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const GAMES = {
  chess: { title: 'Cờ Vua', file: 'co-vua.html' },
  ludo: { title: 'Cờ Cá Ngựa', file: 'co-ca-ngua.html' },
  oanquan: { title: 'Ô Ăn Quan', file: 'o-an-quan.html' },
  horror: { title: 'Ánh Sáng Cuối Đường', file: 'anh-sang-cuoi-duong.html' },
  boom: { title: 'Bùm! Bùm!', file: 'bum-bum.html' },
  snake: { title: 'Rắn Thần', file: 'ran-than.html' },
  sokoban: { title: 'Đẩy Thùng', file: 'day-thung.html' },
  tetris: { title: 'Xếp Gạch', file: 'xep-gach.html' },
  memory: { title: 'Trí Nhớ', file: 'tri-nho.html' },
};

await mkdir(path.join(root, 'public/downloads'), { recursive: true });
for (const [id, meta] of Object.entries(GAMES)) {
  const res = await build({
    stdin: {
      contents: `import { mount } from '../games/${id}';\nimport '../engine/ui.css';\nmount(document.getElementById('app'), true);\n`,
      resolveDir: path.join(root, 'src/entries'),
      loader: 'ts',
    },
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2020',
    write: false,
    outfile: path.join(root, 'public/downloads', meta.file.replace(/\.html$/, '.js')),
    legalComments: 'none',
  });
  const js = res.outputFiles.find((f) => f.path.endsWith('.js'))?.text ?? '';
  const css = res.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';
  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="description" content="${meta.title} - game offline, tai ve la choi.">
<title>${meta.title}</title>
<style>${css}</style>
</head>
<body class="standalone">
<div id="app"></div>
<script>${js}</script>
</body>
</html>`;
  const out = path.join(root, 'public/downloads', meta.file);
  await writeFile(out, html, 'utf8');
  console.log(`standalone ${id} -> public/downloads/${meta.file} (${(html.length / 1024).toFixed(0)} KB)`);
}
