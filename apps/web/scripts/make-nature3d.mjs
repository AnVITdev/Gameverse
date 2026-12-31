// Bakes the existing CC0 3D nature models (trees, bushes, rocks) from public/3d/assets/extra
// into an isometric sprite atlas (transparent PNG, embedded as data URL) for the 2D canvas games
// (haitrinh, gta6). Output: src/engine/nature3d.ts
// Usage: node scripts/make-nature3d.mjs   (run from apps/web)
//
// NOTE: the current atlas (src/engine/nature3d.ts, 1078x1878, WebP) has been extended by 18 frames
// actual nature Poly Haven CC0 (ph_tree_a..d, ph_quiver, ph_trunk, ph_fern_a/b, ph_shrub_a/b,
// ph_grass_a/b/c, ph_boulder, ph_cliff_a/b, ph_mount, ph_moonrock) bake outside the repo from the model loaded in
// polyhaven.com (no original model stored in repo). This script only bakes the original 12 frames (tree_large...
// rock_moss_c) — keep the same 12 keys because gta6/render.ts uses tree_large/tree_small. If run again
// script, need to add 18 ph_* frames (with 5-column grid layout) or keep the expanded version.
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('public/3d');
const OUT = path.resolve('src/engine/nature3d.ts');
const CELL = 256;

// key -> model file (relative to public/3d)
const MODELS = [
  ['tree_large', 'assets/extra/kits-cc0/kenney_city-kit-suburban/Models/GLB format/tree-large.glb'],
  ['tree_small', 'assets/extra/kits-cc0/kenney_city-kit-suburban/Models/GLB format/tree-small.glb'],
  ['common_dead', 'assets/extra/nature/CommonTree_Dead_1.glb'],
  ['birch_dead', 'assets/extra/nature/BirchTree_Dead_1.glb'],
  ['willow_dead', 'assets/extra/nature/Willow_Dead_1.glb'],
  ['bush', 'assets/extra/nature/Bush_1.glb'],
  ['bush_berries', 'assets/extra/nature/BushBerries_1.glb'],
  ['rock_a', 'assets/extra/nature/Rock_1.glb'],
  ['rock_b', 'assets/extra/nature/Rock_2.glb'],
  ['rock_moss_a', 'assets/extra/nature/Rock_Moss_1.glb'],
  ['rock_moss_b', 'assets/extra/nature/Rock_Moss_3.glb'],
  ['rock_moss_c', 'assets/extra/nature/Rock_Moss_5.glb'],
];
const COLS = 5;

const PAGE = `<!DOCTYPE html><html><head><meta charset="utf-8">
<script type="importmap">{ "imports": { "three": "/vendor/three.module.js", "three/addons/": "/vendor/" } }</script>
</head><body><script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(256, 256, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xdff2ff, 0x4a5a3a, 1.25));
const sun = new THREE.DirectionalLight(0xfff3dc, 2.2);
sun.position.set(6, 12, 8);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbfd8ff, 0.5);
fill.position.set(-8, 5, -6);
scene.add(fill);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
const dir = new THREE.Vector3(1, 0.85, 1.25).normalize();
const camCenter = new THREE.Vector3();

function renderModel(sceneRoot) {
  // fit object into the view: center on bbox, project extent onto camera axes
  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  camera.position.copy(center).addScaledVector(dir, 40);
  camera.up.set(0, 1, 0);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const inv = new THREE.Matrix4().copy(camera.matrixWorldInverse);
  let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(inv);
    minU = Math.min(minU, p.x); maxU = Math.max(maxU, p.x);
    minV = Math.min(minV, p.y); maxV = Math.max(maxV, p.y);
  }
  const w = Math.max(0.001, maxU - minU), h = Math.max(0.001, maxV - minV);
  const m = 0.08 * Math.max(w, h);
  const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
  camera.left = cu - Math.max(w, h) / 2 - m; camera.right = cu + Math.max(w, h) / 2 + m;
  camera.top = cv + Math.max(w, h) / 2 + m; camera.bottom = cv - Math.max(w, h) / 2 - m;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return { dx: (minU + maxU) / 2, dy: (minV + maxV) / 2, span: Math.max(w, h) + 2 * m };
}

window.bakeAll = async (models, cols) => {
  const cells = [];
  for (const [key, file] of models) {
    try {
      const gltf = await loader.loadAsync('/' + file);
      const root = gltf.scene;
      root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      scene.add(root);
      const info = renderModel(root);
      const src = renderer.domElement;
      const tmp = document.createElement('canvas'); tmp.width = src.width; tmp.height = src.height;
      const tc = tmp.getContext('2d'); tc.drawImage(src, 0, 0);
      // trim transparent border
      const data = tc.getImageData(0, 0, tmp.width, tmp.height).data;
      let x0 = tmp.width, y0 = tmp.height, x1 = -1, y1 = -1;
      for (let y = 0; y < tmp.height; y++) for (let x = 0; x < tmp.width; x++) {
        if (data[(y * tmp.width + x) * 4 + 3] > 10) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      if (x1 < 0) { scene.remove(root); cells.push({ key, err: 'empty' }); continue; }
      x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(tmp.width - 1, x1 + 1); y1 = Math.min(tmp.height - 1, y1 + 1);
      cells.push({ key, canvas: tmp, sx: x0, sy: y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1 });
      scene.remove(root);
    } catch (e) { cells.push({ key, err: String(e && e.message || e) }); }
  }
  // pack into atlas (rows of equal height per row)
  const ok = cells.filter((c) => !c.err);
  const rows = [];
  for (let i = 0; i < ok.length; i += cols) rows.push(ok.slice(i, i + cols));
  const pad = 4;
  let maxW = 0; const rowH = rows.map((r) => Math.max(...r.map((c) => c.sh)) + pad * 2);
  const rowW = rows.map((r) => r.reduce((s, c) => s + c.sw + pad * 2, 0));
  maxW = Math.max(...rowW);
  const totalH = rowH.reduce((s, h) => s + h, 0);
  const atlas = document.createElement('canvas'); atlas.width = maxW; atlas.height = totalH;
  const ac = atlas.getContext('2d');
  const frames = {};
  let y = 0;
  for (let ri = 0; ri < rows.length; ri++) {
    let x = 0;
    for (const c of rows[ri]) {
      ac.drawImage(c.canvas, c.sx, c.sy, c.sw, c.sh, x + pad, y + pad, c.sw, c.sh);
      frames[c.key] = [x + pad, y + pad, c.sw, c.sh];
      x += c.sw + pad * 2;
    }
    y += rowH[ri];
  }
  const errors = cells.filter((c) => c.err).map((c) => c.key + ':' + c.err);
  return { url: atlas.toDataURL('image/png'), w: atlas.width, h: atlas.height, frames, errors };
};
window.__ready = true;
</script></body></html>`;

const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.hdr': 'application/octet-stream' };
const server = http.createServer(async (req, res) => {
  try {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u === '/__bake.html') {
      res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return;
    }
    const fp = path.join(ROOT, u);
    const buf = await readFile(fp);
    res.writeHead(200, { 'content-type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
    res.end(buf);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('pageerr', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:${port}/__bake.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
const r = await page.evaluate(([models, cols]) => window.bakeAll(models, cols), [MODELS, COLS]);
await browser.close();
server.close();
if (r.errors && r.errors.length) console.log('SKIP', r.errors.join(' | '));
console.log('atlas', r.w + 'x' + r.h, 'frames', Object.keys(r.frames).length, 'b64', Math.round(r.url.length / 1024) + 'KB');
const ts = `// Auto-generated by scripts/make-nature3d.mjs from CC0 3D models already in public/3d/assets/extra
// (Kenney City Kit Suburban tree, Quaternius stylized nature trees/bushes/rocks, Kenney Mini Forest plant).
// Atlas sprite isometric (transparent background) for 2D canvas games to reuse 3D models. DO NOT repair by hand.
export const NATURE_W = ${r.w};
export const NATURE_H = ${r.h};
export const NATURE_URL = '${r.url}';
export const NATURE_FRAMES: Record<string, [number, number, number, number]> = ${JSON.stringify(r.frames)};
`;
await writeFile(OUT, ts, 'utf8');
console.log('wrote', path.relative(process.cwd(), OUT));
