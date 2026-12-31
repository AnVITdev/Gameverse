// Builds one self-contained offline HTML file per game into public/downloads.
// Game list comes from src/registry/games.json (single source of truth).
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const registry = JSON.parse(await readFile(path.join(root, 'src/registry/games.json'), 'utf8'));
const GAMES = Object.fromEntries(registry.games.filter((g) => g.download !== false).map((g) => [g.id, { title: g.title, file: g.file, dir: g.dir, download: g.download }]));

const only = process.argv.slice(2);
await mkdir(path.join(root, 'public/downloads'), { recursive: true });
for (const [id, meta] of Object.entries(GAMES)) {
  if (only.length && !only.includes(id)) continue;
  const res = await build({
    stdin: {
      contents: `import { mount } from '../games/${meta.dir}/${id}';\nimport '../engine/ui.css';\nmount(document.getElementById('app'), true);\n`,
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
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="description" content="${meta.title} — offline game, download and play.">
<title>${meta.title}</title>
<style>${css}</style>
</head>
<body class="standalone">
<a href="../index.html" style="position:fixed;top:8px;left:8px;z-index:9999;padding:6px 12px;border-radius:10px;background:rgba(6,8,20,.85);color:#fff;text-decoration:none;font:700 13px system-ui,sans-serif;border:1px solid rgba(255,255,255,.2)">← Home</a>
<div id="app"></div>
<script>window.__GV_CHAR_BASE='../characters/main/';</script>
<script>${js}</script>
</body>
</html>`;
  const out = path.join(root, 'public/downloads', meta.file);
  await writeFile(out, html, 'utf8');
  console.log(`standalone ${id} -> public/downloads/${meta.file} (${(html.length / 1024).toFixed(0)} KB)`);
}
