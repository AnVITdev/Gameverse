// Builds public/3d/catalog.json for the 360° 3D museum from the CC0 models in public/3d/assets.
// Sources: Kenney city/car/roads kits (CC0), Quaternius + Kenney Cube Pets animals (CC0),
// Broadside + KayKit + Vuena + Agchow characters (CC0), Poly Haven HDRIs (CC0).
import { readdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('public/3d');
const assetDir = path.join(root, 'assets');
const rel = (p) => path.relative(root, p).split(path.sep).join('/');

const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };
const glbs = async (dir) => (await readdir(dir)).filter((f) => f.endsWith('.glb')).sort();

const kit = (name) => path.join(assetDir, 'extra/kits-cc0', name, 'Models/GLB format');
const nice = (f) => f.replace(/\.glb$/, '').replace(/[-_]/g, ' ');

const categories = [];

// ---- Buildings
{
  const items = [];
  for (const [kitName, prefix] of [['kenney_city-kit-commercial', 'building'], ['kenney_city-kit-suburban', 'building'], ['kenney_city-kit-industrial', 'building']]) {
    const dir = kit(kitName);
    for (const f of await glbs(dir)) {
      if (!f.startsWith(prefix)) continue;
      const label = kitName.includes('commercial') ? 'Commerce' : kitName.includes('suburban') ? 'Housing' : 'Industrial';
      items.push({ name: nice(f), file: rel(path.join(dir, f)), group: label, license: 'Kenney CC0' });
    }
  }
  for (const f of await glbs(kit('kenney_city-kit-industrial'))) {
    if (f.startsWith('shipping') || f.startsWith('water') || f.startsWith('chimney') || f.startsWith('smokestack'))
      items.push({ name: nice(f), file: rel(path.join(kit('kenney_city-kit-industrial'), f)), group: 'Industrial', license: 'Kenney CC0' });
  }
  const shBuildDir = path.join(assetDir, 'extra/shooter/buildings');
  if (await exists(shBuildDir)) for (const f of await glbs(shBuildDir)) items.push({ name: nice(f), file: rel(path.join(shBuildDir, f)), group: 'Shooter (Kenney)', license: 'CC0' });
  categories.push({ id: 'buildings', label: 'Building', icon: '🏢', items });
}

// ---- Vehicles
{
  const dir = kit('kenney_car-kit');
  const skip = /^(box|cone|debris|bush|tile|wheel|texture)/;
  const items = (await glbs(dir)).filter((f) => !skip.test(f)).map((f) => ({
    name: nice(f), file: rel(path.join(dir, f)), group: 'Vehicle', license: 'Kenney CC0',
  }));
  const shVehDir = path.join(assetDir, 'extra/shooter/vehicles');
  if (await exists(shVehDir)) for (const f of await glbs(shVehDir)) items.push({ name: nice(f), file: rel(path.join(shVehDir, f)), group: 'Shooter (Kenney)', license: 'CC0' });
  categories.push({ id: 'vehicles', label: 'Vehicle', icon: '🚗', items });
}

// ---- Animals
{
  const items = [];
  const aDir = path.join(assetDir, 'extra/animals');
  for (const f of await glbs(aDir)) items.push({ name: nice(f), file: rel(path.join(aDir, f)), group: 'Quaternius (with animation)', license: 'CC0' });
  const pDir = path.join(assetDir, 'extra/cube-pets');
  for (const f of await glbs(pDir)) items.push({ name: nice(f).replace('animal ', ''), file: rel(path.join(pDir, f)), group: 'Kenney Cube Pets', license: 'CC0' });
  categories.push({ id: 'animals', label: 'Animal', icon: '🦊', items });
}

// ---- People
{
  const items = [];
  for (const [dir, group] of [['models/broadside/cute', 'Broadside Anime'], ['models/broadside/soldier', 'Broadside Warrior'], ['models/kaykit', 'KayKit (with animation)'], ['models/blocky', 'Blocky (with animation)'], ['models/robot', 'Robot (with animation)']]) {
    const p = path.join(assetDir, dir);
    if (!(await exists(p))) continue;
    for (const f of await glbs(p)) items.push({ name: nice(f), file: rel(path.join(p, f)), group, license: 'CC0' });
  }
  const shCharDir = path.join(assetDir, 'extra/shooter/characters');
  if (await exists(shCharDir)) for (const f of await glbs(shCharDir)) items.push({ name: nice(f), file: rel(path.join(shCharDir, f)), group: 'Shooter (character)', license: 'CC0' });
  categories.push({ id: 'people', label: 'Human', icon: '🧑', items });
}

// ---- Streets / props
{
  const items = [];
  for (const f of await glbs(kit('kenney_city-kit-roads'))) {
    if (/^tile-/.test(f)) continue;
    items.push({ name: nice(f), file: rel(path.join(kit('kenney_city-kit-roads'), f)), group: 'Street', license: 'Kenney CC0' });
  }
  categories.push({ id: 'streets', label: 'Street', icon: '🛣️', items });
}

// ---- Sky 360°
{
  const sDir = path.join(assetDir, 'extra/sky');
  const items = (await readdir(sDir)).filter((f) => f.endsWith('.hdr')).map((f) => ({
    name: nice(f), file: rel(path.join(sDir, f)), group: '360° Sky Photo (HDRI)', license: 'Poly Haven CC0',
  }));
  categories.push({ id: 'sky', label: '360° sky', icon: '🌤️', items });
}

// ---- Shooter extra categories
const shooterCats = [
  { id: 'shooter-nature', folder: 'nature', label: 'The landscape expands', icon: '🌲', group: 'Shooter (nature)' },
  { id: 'shooter-props', folder: 'props', label: 'Items', icon: '📦', group: 'Shooter (item)' },
  { id: 'shooter-scifi', folder: 'sci-fi', label: 'Science fiction', icon: '🛸', group: 'Shooter (sci-fi)' },
  { id: 'shooter-weapons', folder: 'weapons', label: 'Weapons', icon: '🔫', group: 'Shooter (weapon)' },
  { id: 'shooter-prototype', folder: 'prototype', label: 'Prototype', icon: '🧊', group: 'Shooter (prototype)' },
  { id: 'shooter-enemies', folder: 'enemies', label: 'Enemy', icon: '👾', group: 'Shooter (enemy)' },
];
for (const sc of shooterCats) {
  const dir = path.join(assetDir, 'extra/shooter', sc.folder);
  if (!(await exists(dir))) continue;
  const items = (await glbs(dir)).map((f) => ({ name: nice(f), file: rel(path.join(dir, f)), group: sc.group, license: 'CC0' }));
  if (items.length) categories.push({ id: sc.id, label: sc.label, icon: sc.icon, items });
}

const catalog = {
  note: 'All models are CC0 1.0 — free to use. Sources: Kenney, Quaternius, Broadside 2037, KayKit, Vuena, Agchow, Poly Haven.',
  categories,
};
await writeFile(path.join(root, 'catalog.json'), JSON.stringify(catalog, null, 1));
console.log(categories.map((c) => `${c.id}: ${c.items.length}`).join(' | '));
