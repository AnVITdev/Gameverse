// GTA6: Neon City — 2.5D/3D renderer (rotated oblique projection): the ground is an inclined plane,
// The building / car / water tank is a box built high along the z axis, the people & trees are billboards, arranged far→near.
import {
  CITY, CELL, GRID, ROAD_LINES, ROAD_HALF, BUILDINGS, POLICE_POINT, PED_R, COP_R,
  type Building, type BuildingKind, type CityState, driftAmount, carSpeed, onRoad,
} from './logic';
import { rr, clamp, TAU, type Particles, type Ctx } from '../../../engine/core';
import { glow } from '../../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { NATURE_URL, NATURE_FRAMES } from '../../../engine/nature3d';
import { SKY_DAY } from './sky-day';
import { SKY_NIGHT } from './sky-night';

export const W = 1280, H = 720;
/** Vertical axial compression coefficient of the ground (tilted viewing angle ~ 52°). */ 
export const KY = 0.62;
/** Elevation ratio z compared to the ground. */ 
export const KZ = 0.9;

export interface Cam { x: number; y: number; yaw: number; s: number; gy: number; ky?: number }
/** Vertical axis compression coefficient: default KY; Low cameras use smaller values ​​to see at human level. */ 
const kyOf = (cam: Cam): number => cam.ky ?? KY;
export interface FloatTxt { x: number; y: number; text: string; color: string; size: number; t: number; life: number }

const FONT = `'Be Vietnam Pro', system-ui, sans-serif`;
const LIT = ['#ffd98a', '#8be9fd', '#ff7ad9', '#ffe6b0'];
/** Compact drawing mode (menu background): reduce window details to make the device lighter. */ 
let LITE = false;

function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function hexRgb(hex: string): [number, number, number] {
  const s = hex.replace('#', '');
  const v = s.length === 3 ? s.split('').map((ch) => ch + ch).join('') : s;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex: string, f: number): string {
  const [r, g, b] = hexRgb(hex);
  const q = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return `rgb(${q(r)},${q(g)},${q(b)})`;
}

// ---------- projection ----------
export function proj(cam: Cam, x: number, y: number, z = 0): [number, number] {
  const dx = x - cam.x, dy = y - cam.y;
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  const r = -dx * sy + dy * cy;
  const f = dx * cy + dy * sy;
  return [W / 2 + r * cam.s, cam.gy - f * cam.s * kyOf(cam) - z * cam.s * KZ];
}

/** Change screen coordinates → world coordinates on the ground (z = 0). */ 
export function screenToWorld(cam: Cam, sx: number, sy: number): { x: number; y: number } {
  const r = (sx - W / 2) / cam.s;
  const f = (cam.gy - sy) / (cam.s * kyOf(cam));
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  return { x: cam.x + f * c - r * s, y: cam.y + f * s + r * c };
}

function depthOf(cam: Cam, x: number, y: number): number {
  return (x - cam.x) * Math.cos(cam.yaw) + (y - cam.y) * Math.sin(cam.yaw);
}

// ---------- horizon mist color by hour ----------
type RGB = [number, number, number];
function mixRgb(a: RGB, b: RGB, k: number): RGB {
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
}
const HAZE_DAY: RGB = [132, 184, 236];
const HAZE_DUSK: RGB = [222, 120, 110];
const HAZE_NIGHT: RGB = [32, 20, 74];
/** Fog color in the distance according to night level 0..1: day → sunset → night. */ 
function hazeRgb(nf: number): RGB {
  return nf < 0.5 ? mixRgb(HAZE_DAY, HAZE_DUSK, nf * 2) : mixRgb(HAZE_DUSK, HAZE_NIGHT, (nf - 0.5) * 2);
}

// ---------- static decoration data ----------
export interface Tree { x: number; y: number; r: number }
export interface Lamp { x: number; y: number }

export const TREES: Tree[] = (() => {
  const out: Tree[] = [];
  for (const b of BUILDINGS) {
    if (b.kind !== 'park') continue;
    const px = b.x + 112, py = b.y + 112;
    const seed = b.x * 0.013 + b.y * 0.007;
    for (let i = 0; i < 26; i++) {
      const tx = b.x + 28 + hash2(i * 7 + 1 + seed, 3) * (b.w - 56);
      const ty = b.y + 28 + hash2(5, i * 11 + 2 + seed) * (b.h - 56);
      if (Math.abs(tx - (b.x + b.w / 2)) < 34 || Math.abs(ty - (b.y + b.h / 2)) < 34) continue;
      if (((tx - px) / 84) ** 2 + ((ty - py) / 62) ** 2 < 1) continue;
      out.push({ x: tx, y: ty, r: 17 + hash2(tx, ty) * 9 });
    }
  }
  return out;
})();

export const LAMPS: Lamp[] = (() => {
  const out: Lamp[] = [];
  for (let gy = 0; gy < GRID - 1; gy++) {
    for (let gx = 0; gx < GRID - 1; gx++) {
      const ox = gx * CELL + 300, oy = gy * CELL + 300;
      for (const [dx, dy] of [[10, 10], [390, 10], [10, 390], [390, 390]]) out.push({ x: ox + dx, y: oy + dy });
    }
  }
  return out;
})();

/** Traffic light poles at 4 corners of each intersection; phase change red/green light rhythm. */ 
export const SIGNALS: { x: number; y: number; phase: number }[] = (() => {
  const out: { x: number; y: number; phase: number }[] = [];
  for (let i = 0; i < ROAD_LINES.length; i++) {
    for (let j = 0; j < ROAD_LINES.length; j++) {
      const lx = ROAD_LINES[i], ly = ROAD_LINES[j];
      const off = ROAD_HALF + 16;
      out.push({ x: lx + off, y: ly - off, phase: (i + j) % 2 });
      out.push({ x: lx - off, y: ly + off, phase: (i + j + 1) % 2 });
    }
  }
  return out;
})();

interface Bld { b: Building; h: number }
function heightOf(b: Building): number {
  switch (b.kind) {
    case 'tower': return 118 + hash2(b.x, b.y) * 84;
    case 'hotel': return 84 + hash2(b.x + 9, b.y) * 34;
    case 'police': return 78;
    case 'garage': return 46;
    default: return 46 + hash2(b.x + 4, b.y) * 16;
  }
}
const BLD: Bld[] = BUILDINGS.filter((b) => b.kind !== 'park').map((b) => ({ b, h: heightOf(b) }));

function labelOf(k: BuildingKind): string | null {
  return k === 'police' ? 'POLICE' : k === 'garage' ? 'GARAGE' : k === 'hotel' ? 'HOTEL' : k === 'tower' ? 'NEON' : null;
}

// ---------- city background (only ground: water, sidewalks, roads, parks, house foundations) ----------
export function buildGround(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = CITY;
  cv.height = CITY;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#0c1120';
  c.fillRect(0, 0, CITY, CITY);
  // coastal water surface
  const wat = c.createLinearGradient(0, 0, 220, 220);
  wat.addColorStop(0, '#092846');
  wat.addColorStop(1, '#103f68');
  c.fillStyle = wat;
  c.fillRect(0, 0, 198, CITY);
  c.fillRect(0, 0, CITY, 198);
  c.strokeStyle = 'rgba(140,210,255,.15)';
  c.lineWidth = 3;
  for (let k = 0; k < 42; k++) {
    const yy = 26 + k * 48;
    c.beginPath();
    c.moveTo(16 + (k % 3) * 14, yy);
    c.lineTo(112 + (k % 4) * 16, yy);
    c.stroke();
    const xx = 26 + k * 48;
    c.beginPath();
    c.moveTo(xx, 14 + (k % 3) * 12);
    c.lineTo(xx, 108 + (k % 5) * 12);
    c.stroke();
  }
  glow(c, 0, 0, 260, '90,180,255', 0.16);
  c.fillStyle = '#2a3552';
  c.fillRect(190, 0, 12, CITY);
  c.fillRect(0, 190, CITY, 12);
  // east and south coastal harbors
  const EDGE = (GRID - 1) * CELL + 200;
  c.fillStyle = '#243050';
  c.fillRect(EDGE, 0, CITY - EDGE, CITY);
  c.fillRect(0, EDGE, CITY, CITY - EDGE);
  c.strokeStyle = 'rgba(160,200,255,.08)';
  c.lineWidth = 2;
  for (let k2 = EDGE + 20; k2 < CITY; k2 += 40) {
    c.beginPath();
    c.moveTo(k2, 0); c.lineTo(k2, CITY);
    c.moveTo(0, k2); c.lineTo(CITY, k2);
    c.stroke();
  }
  // sidewalks of each street
  for (let gy = 0; gy < GRID - 1; gy++) {
    for (let gx = 0; gx < GRID - 1; gx++) {
      const ox = gx * CELL + 300, oy = gy * CELL + 300;
      const sg = c.createLinearGradient(ox, oy, ox, oy + 400);
      sg.addColorStop(0, '#2c3554');
      sg.addColorStop(1, '#1a2138');
      c.fillStyle = sg;
      rr(c, ox, oy, 400, 400, 10);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.04)';
      c.lineWidth = 2;
      for (let k = 22; k < 400; k += 44) {
        c.beginPath();
        c.moveTo(ox + k, oy + 8);
        c.lineTo(ox + k, oy + 392);
        c.stroke();
      }
      c.strokeStyle = 'rgba(120,160,255,.16)';
      c.lineWidth = 3;
      rr(c, ox, oy, 400, 400, 10);
      c.stroke();
    }
  }
  // asphalt road surface
  const hg = c.createLinearGradient(0, 0, 0, ROAD_HALF * 2);
  hg.addColorStop(0, '#1a2032');
  hg.addColorStop(0.5, '#28304a');
  hg.addColorStop(1, '#1a2032');
  for (const l of ROAD_LINES) {
    c.save();
    c.translate(0, l - ROAD_HALF);
    c.fillStyle = hg;
    c.fillRect(0, 0, CITY, ROAD_HALF * 2);
    c.restore();
    c.save();
    c.translate(l - ROAD_HALF, 0);
    c.rotate(Math.PI / 2);
    c.fillStyle = hg;
    c.fillRect(0, 0, CITY, ROAD_HALF * 2);
    c.restore();
  }
  // curb + double yellow heart line
  for (const l of ROAD_LINES) {
    c.fillStyle = 'rgba(210,225,255,.14)';
    c.fillRect(0, l - ROAD_HALF, CITY, 4);
    c.fillRect(0, l + ROAD_HALF - 4, CITY, 4);
    c.fillRect(l - ROAD_HALF, 0, 4, CITY);
    c.fillRect(l + ROAD_HALF - 4, 0, 4, CITY);
    c.strokeStyle = 'rgba(255,208,90,.55)';
    c.lineWidth = 3;
    c.setLineDash([26, 22]);
    for (const off of [-5, 5]) {
      c.beginPath();
      c.moveTo(0, l + off);
      c.lineTo(CITY, l + off);
      c.stroke();
      c.beginPath();
      c.moveTo(l + off, 0);
      c.lineTo(l + off, CITY);
      c.stroke();
    }
    c.setLineDash([]);
  }
  // Crosswalk markings at intersections
  c.fillStyle = 'rgba(232,240,255,.5)';
  for (const lx of ROAD_LINES) {
    for (const ly of ROAD_LINES) {
      for (let k = -ROAD_HALF + 10; k < ROAD_HALF - 8; k += 14) {
        c.fillRect(lx + k, ly - ROAD_HALF + 8, 7, 16);
        c.fillRect(lx + k, ly + ROAD_HALF - 24, 7, 16);
        c.fillRect(lx - ROAD_HALF + 8, ly + k, 16, 7);
        c.fillRect(lx + ROAD_HALF - 24, ly + k, 16, 7);
      }
    }
  }
  // Road surface details: lane arrows, manhole covers, oil stains
  for (const l of ROAD_LINES) {
    for (let p = 120; p < CITY; p += 250) {
      if (ROAD_LINES.some((v) => Math.abs(v - p) < ROAD_HALF + 26)) continue;
      for (const off of [-25, 25]) {
        c.fillStyle = 'rgba(230,238,255,.3)';
        c.save();
        c.translate(p, l + off);
        c.beginPath(); c.moveTo(15, 0); c.lineTo(-8, -7); c.lineTo(-8, 7); c.closePath(); c.fill();
        c.restore();
        c.save();
        c.translate(l - off, p);
        c.rotate(Math.PI / 2);
        c.beginPath(); c.moveTo(15, 0); c.lineTo(-8, -7); c.lineTo(-8, 7); c.closePath(); c.fill();
        c.restore();
      }
    }
    for (let p = 250; p < CITY; p += 500) {
      c.fillStyle = 'rgba(8,12,24,.62)';
      c.beginPath(); c.arc(p + 36, l - 20, 9, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(130,160,210,.28)'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = 'rgba(6,8,16,.35)';
      c.beginPath(); c.ellipse(p + 70, l + 24, 26, 8, 0.4, 0, TAU); c.fill();
    }
  }
  // police station roundabout
  glow(c, POLICE_POINT.x, POLICE_POINT.y, 130, '60,160,255', 0.3);
  c.strokeStyle = 'rgba(96,180,255,.5)';
  c.lineWidth = 4;
  c.setLineDash([16, 12]);
  c.beginPath();
  c.arc(POLICE_POINT.x, POLICE_POINT.y, 40, 0, TAU);
  c.stroke();
  c.setLineDash([]);

  for (const b of BUILDINGS) {
    if (b.kind === 'park') {
      const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
      g.addColorStop(0, '#14382a');
      g.addColorStop(1, '#0d2a24');
      c.fillStyle = g;
      rr(c, b.x, b.y, b.w, b.h, 16);
      c.fill();
      c.fillStyle = '#3a3f56';
      c.fillRect(b.x + b.w / 2 - 16, b.y, 32, b.h);
      c.fillRect(b.x, b.y + b.h / 2 - 16, b.w, 32);
      c.strokeStyle = 'rgba(255,255,255,.08)';
      c.lineWidth = 2;
      c.strokeRect(b.x + b.w / 2 - 16, b.y + b.h / 2 - 16, 32, 32);
      const px = b.x + 112, py = b.y + 112;
      const wg = c.createRadialGradient(px, py, 6, px, py, 70);
      wg.addColorStop(0, '#3ec7f0');
      wg.addColorStop(0.7, '#1b7fb5');
      wg.addColorStop(1, '#124b73');
      c.fillStyle = wg;
      c.beginPath();
      c.ellipse(px, py, 62, 42, -0.3, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(180,240,255,.45)';
      c.lineWidth = 3;
      c.stroke();
      continue;
    }
    // House foundation: dark stone surface (house body is built in 3D for each frame)
    const hue = b.hue;
    c.fillStyle = 'rgba(0,0,0,.45)';
    rr(c, b.x + 10, b.y + 12, b.w, b.h, 8);
    c.fill();
    const pg = c.createLinearGradient(b.x, b.y, b.x + 30, b.y + b.h);
    pg.addColorStop(0, `hsl(${hue}, 22%, 16%)`);
    pg.addColorStop(1, `hsl(${hue}, 18%, 10%)`);
    c.fillStyle = pg;
    rr(c, b.x, b.y, b.w, b.h, 5);
    c.fill();
  }
  // stone embankment around the island
  c.strokeStyle = '#3b4668';
  c.lineWidth = 16;
  c.strokeRect(8, 8, CITY - 16, CITY - 16);
  c.strokeStyle = 'rgba(160,200,255,.25)';
  c.lineWidth = 3;
  c.strokeRect(16, 16, CITY - 32, CITY - 32);
  return cv;
}

// ---------- 360° human eye view sky background (Poly Haven CC0) ----------
const SKY_IMGS: { day?: HTMLImageElement; night?: HTMLImageElement } = {};
function skyImg(which: 'day' | 'night'): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = SKY_IMGS[which];
  if (!img) {
    img = new Image();
    img.src = which === 'day' ? SKY_DAY : SKY_NIGHT;
    SKY_IMGS[which] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
/** Horizon line on the screen: the upper part is the sky, the lower part is the 2.5D ground. */ 
export function horizonY(cam: Cam): number {
  return Math.max(140, Math.min(cam.gy - 70, cam.gy * 0.58));
}
/** Draw a 360° panorama around the camera direction (rotate horizontally when the camera rotates). */ 
function drawPano(c: Ctx, img: HTMLImageElement, cam: Cam, horizon: number, alpha: number) {
  if (alpha <= 0.01) return;
  const sw = img.naturalWidth, sh = img.naturalHeight;
  const dw = W * 2.6;              /// 360° spans 2.6 screens → ~138° viewport
  const sy = horizon / 270;         /// The height of the building in the photo is just at eye level
  const dh = sh * sy;
  const dy = horizon - (sh / 2) * sy;
  let off = ((cam.yaw / TAU) * dw) % dw;
  if (off < 0) off += dw;
  c.globalAlpha = alpha;
  const dx0 = W / 2 - off;
  for (let k = -1; k <= 1; k++) c.drawImage(img, dx0 + k * dw, dy, dw, dh);
  c.globalAlpha = 1;
}
function drawSky(c: Ctx, cam: Cam, nf: number, hz: RGB, horizon: number) {
  c.save();
  c.beginPath();
  c.rect(0, 0, W, horizon);
  c.clip();
  // Backup sky background (appears even when the image has not finished loading)
  const top: RGB = nf < 0.5 ? mixRgb([70, 130, 208], [64, 44, 96], nf * 2) : mixRgb([64, 44, 96], [8, 10, 32], (nf - 0.5) * 2);
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, `rgb(${top[0]},${top[1]},${top[2]})`);
  g.addColorStop(1, `rgb(${hz[0]},${hz[1]},${hz[2]})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, horizon);
  // Real image: day (street) ↔ night (neon building), smooth transition at sunset
  const nk = clamp((nf - 0.28) / 0.44, 0, 1);
  const day = skyImg('day'), night = skyImg('night');
  if (day) drawPano(c, day, cam, horizon, 1 - nk);
  if (night) drawPano(c, night, cam, horizon, nk);
  // Overlay sunset/night color for images to match in-game lighting
  if (nf > 0.05) {
    const tint = nf < 0.5
      ? `rgba(255,140,90,${(nf * 2) * 0.22})`
      : `rgba(18,10,46,${0.3 + (nf - 0.5) * 0.3})`;
    c.fillStyle = tint;
    c.fillRect(0, 0, W, horizon);
  }
  c.restore();
}

// ---------- draw the ground plane ----------
function groundPlane(c: Ctx, cam: Cam, ground: HTMLCanvasElement, t: number, nf: number, horizon: number) {
  c.save();
  c.beginPath();
  c.rect(0, horizon, W, H - horizon);
  c.clip();
  c.fillStyle = '#0a2140';
  c.fillRect(-120, -120, W + 240, H + 240);
  const pts = [screenToWorld(cam, -20, -20), screenToWorld(cam, W + 20, -20), screenToWorld(cam, W + 20, H + 20), screenToWorld(cam, -20, H + 20)];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  x0 = clamp(Math.floor(x0), 0, CITY - 1); y0 = clamp(Math.floor(y0), 0, CITY - 1);
  x1 = clamp(Math.ceil(x1), 1, CITY); y1 = clamp(Math.ceil(y1), 1, CITY);
  if (x1 <= x0 || y1 <= y0) { c.restore(); return; }
  withGround(c, cam, () => {
    // Water surrounding the island + wave streaks
    const wg = c.createLinearGradient(-900, -900, 2900, 2900);
    wg.addColorStop(0, '#071d38');
    wg.addColorStop(0.5, '#0d3558');
    wg.addColorStop(1, '#082341');
    c.fillStyle = wg;
    c.fillRect(-1600, -1600, 6800, 6800);
    c.strokeStyle = 'rgba(150,215,255,.12)';
    c.lineWidth = 3;
    for (let i = 0; i < (LITE ? 0 : 44); i++) {
      const o = -260 + i * 100;
      c.beginPath();
      c.moveTo(o, -1600); c.lineTo(o, -16);
      c.moveTo(o, CITY + 16); c.lineTo(o, CITY + 1600);
      c.moveTo(-16, o); c.lineTo(-1600, o);
      c.moveTo(CITY + 16, o); c.lineTo(CITY + 1600, o);
      c.stroke();
    }
    // Sparkling waves run across the water
    c.lineWidth = 5;
    for (let i = 0; i < (LITE ? 0 : 31); i++) {
      const o = -330 + i * 128;
      const ph = (t * 0.7 + i * 0.37) % 1;
      const a = 0.05 + 0.22 * Math.abs(Math.sin((t * 1.6 + i * 1.3) * 1.4));
      c.strokeStyle = `rgba(180,230,255,${a})`;
      const s1 = -520 + ph * 360, s2 = CITY + 520 - ph * 360;
      c.beginPath();
      c.moveTo(o, s1); c.lineTo(o, s1 + 70);
      c.moveTo(o, s2); c.lineTo(o, s2 + 70);
      c.moveTo(s1, o); c.lineTo(s1 + 70, o);
      c.moveTo(s2, o); c.lineTo(s2 + 70, o);
      c.stroke();
    }
    c.drawImage(ground, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  });
  c.restore();
  // hourly horizon mist (light blue day → orange sunset → purple night) + sun/moon halo
  const hz = hazeRgb(nf);
  const farH = Math.max(cam.gy * 0.95, 150);
  const band = 80;
  const far = c.createLinearGradient(0, horizon - band, 0, horizon + farH);
  far.addColorStop(0, `rgba(${hz[0]},${hz[1]},${hz[2]},0)`);
  far.addColorStop(band / (band + farH), `rgba(${hz[0]},${hz[1]},${hz[2]},${0.72 - nf * 0.24})`);
  far.addColorStop(0.45, `rgba(${hz[0]},${hz[1]},${hz[2]},${0.28 - nf * 0.12})`);
  far.addColorStop(1, `rgba(${hz[0]},${hz[1]},${hz[2]},0)`);
  c.fillStyle = far;
  c.fillRect(0, Math.max(0, horizon - band), W, Math.min(H, horizon + farH) - Math.max(0, horizon - band));
  let da = 2.2 - cam.yaw;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  if (Math.abs(da) < 1.35) {
    const cx = W / 2 + Math.sin(da) * 860;
    const cy = horizon * 0.34;
    const disc: RGB = nf < 0.5 ? mixRgb([255, 244, 196], [255, 148, 92], nf * 2) : mixRgb([255, 148, 92], [222, 232, 255], (nf - 0.5) * 2);
    const rad = nf < 0.5 ? 40 - nf * 8 : 26;
    const halo = 250 + 70 * (1 - nf);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const hg = c.createRadialGradient(cx, cy, 4, cx, cy, halo);
    hg.addColorStop(0, `rgba(${disc[0]},${disc[1]},${disc[2]},0.42)`);
    hg.addColorStop(0.35, `rgba(${disc[0]},${disc[1]},${disc[2]},0.16)`);
    hg.addColorStop(1, `rgba(${disc[0]},${disc[1]},${disc[2]},0)`);
    c.fillStyle = hg;
    c.beginPath();
    c.arc(cx, cy, halo, 0, TAU);
    c.fill();
    c.restore();
    c.save();
    c.globalAlpha = 0.86;
    c.fillStyle = `rgb(${disc[0]},${disc[1]},${disc[2]})`;
    c.shadowColor = `rgba(${disc[0]},${disc[1]},${disc[2]},.95)`;
    c.shadowBlur = 34;
    c.beginPath();
    c.arc(cx, cy, rad, 0, TAU);
    c.fill();
    c.restore();
  }
}

function withGround(c: Ctx, cam: Cam, fn: () => void) {
  c.save();
  c.translate(W / 2, cam.gy);
  c.rotate(-(cam.yaw + Math.PI / 2));
  c.scale(cam.s, cam.s * kyOf(cam));
  c.translate(-cam.x, -cam.y);
  fn();
  c.restore();
}

// ---------- rotating box block (car, water tank) ----------
const NRM: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function prism(
  c: Ctx, cam: Cam, cx: number, cy: number, ang: number, hl: number, hw: number, z0: number, z1: number,
  top: string, sideA: string, sideB: string, edge?: string,
) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const L: [number, number][] = [
    [cx + hl * ca + hw * sa, cy + hl * sa - hw * ca],
    [cx + hl * ca - hw * sa, cy + hl * sa + hw * ca],
    [cx - hl * ca - hw * sa, cy - hl * sa + hw * ca],
    [cx - hl * ca + hw * sa, cy - hl * sa - hw * ca],
  ];
  for (let i = 0; i < 4; i++) {
    const a = L[i], b = L[(i + 1) % 4];
    const nl = NRM[i];
    const nx = nl[0] * ca - nl[1] * sa, ny = nl[0] * sa + nl[1] * ca;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (nx * (cam.x - mx) + ny * (cam.y - my) <= 0) continue;
    const A0 = proj(cam, a[0], a[1], z0), B0 = proj(cam, b[0], b[1], z0);
    const A1 = proj(cam, a[0], a[1], z1), B1 = proj(cam, b[0], b[1], z1);
    c.beginPath();
    c.moveTo(A0[0], A0[1]); c.lineTo(B0[0], B0[1]); c.lineTo(B1[0], B1[1]); c.lineTo(A1[0], A1[1]);
    c.closePath();
    c.fillStyle = i % 2 === 0 ? sideA : sideB;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  const t = L.map((p) => proj(cam, p[0], p[1], z1));
  c.beginPath();
  c.moveTo(t[0][0], t[0][1]); c.lineTo(t[1][0], t[1][1]); c.lineTo(t[2][0], t[2][1]); c.lineTo(t[3][0], t[3][1]);
  c.closePath();
  c.fillStyle = top;
  c.fill();
  if (edge) c.stroke();
}

/** Rectangle rotates on the ground (shadows, headlights, ruts). */ 
function groundQuad(c: Ctx, cam: Cam, cx: number, cy: number, ang: number, hl: number, hw: number, fill: string) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const pts: [number, number][] = [
    [cx + hl * ca + hw * sa, cy + hl * sa - hw * ca],
    [cx + hl * ca - hw * sa, cy + hl * sa + hw * ca],
    [cx - hl * ca - hw * sa, cy - hl * sa + hw * ca],
    [cx - hl * ca + hw * sa, cy - hl * sa - hw * ca],
  ];
  c.beginPath();
  pts.forEach((p, i) => {
    const q = proj(cam, p[0], p[1], 0);
    if (i === 0) c.moveTo(q[0], q[1]);
    else c.lineTo(q[0], q[1]);
  });
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

// ---------- 3D building ----------
interface Tier { x: number; y: number; w: number; h: number; z0: number; z1: number }

/** Divide the tower into gradually decreasing levels (base → body → top) to create a skyscraper shape. */ 
function tiersOf(b: Building, h: number): Tier[] {
  const base: Tier = { x: b.x, y: b.y, w: b.w, h: b.h, z0: 0, z1: h };
  const mn = Math.min(b.w, b.h);
  if (b.kind !== 'tower' || mn < 150) return [base];
  const inset = mn * 0.15;
  const h1 = h * 0.36, h2 = h * 0.74;
  const t1: Tier = { x: b.x + inset, y: b.y + inset, w: b.w - inset * 2, h: b.h - inset * 2, z0: h1, z1: h2 };
  if (mn > 240 && h2 - h1 > 34) {
    const i2 = inset * 1.9;
    return [
      { ...base, z1: h1 },
      t1,
      { x: b.x + i2, y: b.y + i2, w: b.w - i2 * 2, h: b.h - i2 * 2, z0: h2, z1: h },
    ];
  }
  t1.z1 = h;
  return [{ ...base, z1: h1 }, t1];
}

/** Draw the visible wall faces of a block: gradient, glass/window grid, ground floor shop, neon. */ 
function drawWalls(
  c: Ctx, cam: Cam, tier: Tier, hue: number, nf: number, t: number, kind: BuildingKind,
): { mx: number; my: number } | null {
  const x = tier.x, y = tier.y, x1 = x + tier.w, y1 = y + tier.h;
  const z0 = tier.z0, z1 = tier.z1;
  const k = cam.s * KZ;
  const range = z1 - z0;
  const glassy = kind === 'tower' || kind === 'hotel';
  const neon = `hsl(${hue},95%,64%)`;
  const faces = [
    { ax: x, ay: y, bx: x1, by: y, nx: 0, ny: -1, fi: 0 },
    { ax: x1, ay: y, bx: x1, by: y1, nx: 1, ny: 0, fi: 1 },
    { ax: x1, ay: y1, bx: x, by: y1, nx: 0, ny: 1, fi: 2 },
    { ax: x, ay: y1, bx: x, by: y, nx: -1, ny: 0, fi: 3 },
  ];
  let signFace: { mx: number; my: number } | null = null;
  for (const f of faces) {
    const mx = (f.ax + f.bx) / 2, my = (f.ay + f.by) / 2;
    if (f.nx * (cam.x - mx) + f.ny * (cam.y - my) <= 0) continue;
    const a0 = proj(cam, f.ax, f.ay, z0), b0 = proj(cam, f.bx, f.by, z0);
    const a1 = proj(cam, f.ax, f.ay, z1), b1 = proj(cam, f.bx, f.by, z1);
    // Sunlight (daytime) shines from the southeast: the sunny side is brighter and warmer
    const sun = (f.nx * 0.76 + f.ny * 0.65) * (1 - nf * 0.85);
    const bright = (f.fi === 0 || f.fi === 3 ? 1.22 : 1) * (1 + 0.2 * sun);
    const sat = Math.round(38 - sun * 8);
    const gr = c.createLinearGradient((a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2, (a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2);
    gr.addColorStop(0, `hsl(${hue}, ${sat}%, ${Math.round(36 * bright * (1 - nf * 0.3))}%)`);
    gr.addColorStop(0.5, `hsl(${hue}, ${sat}%, ${Math.round(23 * bright * (1 - nf * 0.28))}%)`);
    gr.addColorStop(1, `hsl(${hue}, ${sat - 4}%, ${Math.round(13 * bright * (1 - nf * 0.22))}%)`);
    c.beginPath();
    c.moveTo(a0[0], a0[1]); c.lineTo(b0[0], b0[1]); c.lineTo(b1[0], b1[1]); c.lineTo(a1[0], a1[1]);
    c.closePath();
    c.fillStyle = gr;
    c.fill();
    if (!signFace) signFace = { mx, my };

    const L = Math.hypot(f.bx - f.ax, f.by - f.ay);
    const px = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
    if (px > 8) {
      const cols = clamp(Math.round(L / (glassy ? (LITE ? 44 : 24) : LITE ? 52 : 38)), 1, glassy ? (LITE ? 5 : 12) : LITE ? 5 : 9);
      const floors = clamp(Math.round(range / (glassy ? (LITE ? 26 : 15) : LITE ? 30 : 20)), 1, LITE ? 5 : 12);
      const dux = (b0[0] - a0[0]) / cols, duy = (b0[1] - a0[1]) / cols;
      const fh = (range / floors) * k;
      const ww = glassy ? 0.74 : 0.56, wh = glassy ? 0.62 : 0.5;
      // dark glass
      c.fillStyle = glassy ? 'rgba(12,26,58,.78)' : 'rgba(10,18,40,.7)';
      c.beginPath();
      for (let i = 0; i < cols; i++) {
        const u0 = i + (1 - ww) / 2, u1 = u0 + ww;
        const xa = a0[0] + dux * u0, ya = a0[1] + duy * u0;
        const xb = a0[0] + dux * u1, yb = a0[1] + duy * u1;
        for (let j = 0; j < floors; j++) {
          const zb = (j + (1 - wh) / 2) * fh, zt = zb + wh * fh;
          c.moveTo(xa, ya - zt); c.lineTo(xb, yb - zt); c.lineTo(xb, yb - zb); c.lineTo(xa, ya - zb);
          c.closePath();
        }
      }
      c.fill();
      // streaks of sky reflection on glass (daytime)
      if (glassy && !LITE) {
        c.fillStyle = `rgba(170,220,255,${0.1 + 0.06 * (1 - nf)})`;
        c.beginPath();
        for (let i = 0; i < cols; i += 2) {
          const u0 = i + (1 - ww) / 2, u1 = u0 + ww;
          const xa = a0[0] + dux * u0, ya = a0[1] + duy * u0;
          const xb = a0[0] + dux * u1, yb = a0[1] + duy * u1;
          const zb = floors * fh * 0.1, zt = floors * fh * 0.9;
          c.moveTo(xa, ya - zt); c.lineTo(xb, yb - zt); c.lineTo(xb, yb - zb); c.lineTo(xa, ya - zb);
          c.closePath();
        }
        c.fill();
      }
      // bright lights: gather 2 color groups (warm / cool) to only fill each side twice
      const p0 = 0.16 + nf * 0.42;
      c.globalAlpha = 0.62 + 0.36 * nf;
      for (let bucket = 0; bucket < 2; bucket++) {
        let any = false;
        c.beginPath();
        for (let i = 0; i < cols; i++) {
          const u0 = i + (1 - ww) / 2, u1 = u0 + ww;
          const xa = a0[0] + dux * u0, ya = a0[1] + duy * u0;
          const xb = a0[0] + dux * u1, yb = a0[1] + duy * u1;
          for (let j = 0; j < floors; j++) {
            const hs = hash2(tier.x + f.fi * 31 + i * 7, tier.y + j * 13 + i);
            if (hs > p0) continue;
            const warm = (Math.floor(hs * 971) % 4) < 2;
            if (warm !== (bucket === 0)) continue;
            const zb = (j + (1 - wh) / 2) * fh, zt = zb + wh * fh;
            c.moveTo(xa, ya - zt); c.lineTo(xb, yb - zt); c.lineTo(xb, yb - zb); c.lineTo(xa, ya - zb);
            c.closePath();
            any = true;
          }
        }
        if (any) {
          c.fillStyle = bucket === 0 ? LIT[0] : LIT[1];
          c.fill();
        }
      }
      c.globalAlpha = 1;
      // stratification lines between rows of windows
      if (floors > 1) {
        c.strokeStyle = 'rgba(4,8,20,.32)';
        c.lineWidth = Math.max(1, 1.4 * cam.s);
        c.beginPath();
        for (let j = 1; j < floors; j++) {
          const yy = j * fh;
          c.moveTo(a0[0], a0[1] - yy);
          c.lineTo(b0[0], b0[1] - yy);
        }
        c.stroke();
      }

      // Ground floor shop: large warm glass strip + neon awning
      if (!LITE && z0 === 0 && range > 34) {
        const hb0 = 2.5 * k, hb1 = Math.min(20, range * 0.26) * k;
        const e = 0.35;
        const ux0 = a0[0] + dux * e, uy0 = a0[1] + duy * e;
        const ux1 = b0[0] - dux * e, uy1 = b0[1] - duy * e;
        const sg = c.createLinearGradient(0, uy0 - hb1, 0, uy0 - hb0);
        sg.addColorStop(0, `hsla(${hue}, 92%, 72%, ${0.62 + 0.25 * nf})`);
        sg.addColorStop(1, `hsla(${(hue + 30) % 360}, 88%, 48%, ${0.5 + 0.25 * nf})`);
        c.fillStyle = sg;
        c.beginPath();
        c.moveTo(ux0, uy0 - hb1); c.lineTo(ux1, uy1 - hb1); c.lineTo(ux1, uy1 - hb0); c.lineTo(ux0, uy0 - hb0);
        c.closePath();
        c.fill();
        // glass dividing column
        c.strokeStyle = 'rgba(8,12,26,.7)';
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 1; i < cols; i++) {
          const u = i / cols;
          c.moveTo(a0[0] + dux * u, a0[1] + duy * u - hb1);
          c.lineTo(a0[0] + dux * u, a0[1] + duy * u - hb0);
        }
        c.stroke();
        // neon awning
        const midY = (uy0 + uy1) / 2 - hb1 - 4 * k;
        c.fillStyle = neon;
        c.globalAlpha = 0.8;
        c.fillRect(Math.min(ux0, ux1), midY, Math.abs(ux1 - ux0), 4 * k);
        c.globalAlpha = 1;
      }
    }
    // upstairs neon strip (hotel/shop)
    if ((kind === 'shop' || kind === 'hotel') && z0 > 0) {
      const r0 = range * 0.78, r1 = range * 0.9;
      c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 2 + tier.x * 0.01);
      c.fillStyle = neon;
      c.beginPath();
      c.moveTo(a0[0], a0[1] - r0 * k); c.lineTo(b0[0], b0[1] - r0 * k);
      c.lineTo(b0[0], b0[1] - r1 * k); c.lineTo(a0[0], a0[1] - r1 * k);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    }
    // dark border + vertical edge neon
    c.strokeStyle = 'rgba(4,6,16,.75)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]);
    c.lineTo(b1[0], b1[1]); c.lineTo(b0[0], b0[1]);
    c.stroke();
    if (glassy) {
      c.save();
      c.strokeStyle = `hsla(${hue},95%,70%,${0.4 + 0.45 * nf})`;
      c.lineWidth = 2;
      c.shadowColor = neon;
      c.shadowBlur = 6 + 10 * nf;
      c.beginPath();
      c.moveTo(a1[0], a1[1]); c.lineTo(b1[0], b1[1]);
      c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]);
      c.stroke();
      c.restore();
    } else {
      c.strokeStyle = `hsla(${hue},95%,68%,${0.4 + 0.45 * nf})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(a1[0], a1[1]); c.lineTo(b1[0], b1[1]);
      c.stroke();
    }
  }
  return signFace;
}

function drawRoof(c: Ctx, cam: Cam, tier: Tier, hue: number, nf: number, topTier: boolean) {
  const { x, y, w, h } = tier;
  const x1 = x + w, y1 = y + h;
  const z = tier.z1;
  const neon = `hsl(${hue},95%,64%)`;
  const r0 = proj(cam, x, y, z), r1 = proj(cam, x1, y, z), r2 = proj(cam, x1, y1, z), r3 = proj(cam, x, y1, z);
  c.beginPath();
  c.moveTo(r0[0], r0[1]); c.lineTo(r1[0], r1[1]); c.lineTo(r2[0], r2[1]); c.lineTo(r3[0], r3[1]);
  c.closePath();
  c.fillStyle = `hsl(${hue}, 26%, ${Math.round(36 * (1 - nf * 0.32))}%)`;
  c.fill();
  // concave roof
  const ins = Math.min(12, Math.min(w, h) * 0.16);
  const q0 = proj(cam, x + ins, y + ins, z), q1 = proj(cam, x1 - ins, y + ins, z);
  const q2 = proj(cam, x1 - ins, y1 - ins, z), q3 = proj(cam, x + ins, y1 - ins, z);
  c.beginPath();
  c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.lineTo(q2[0], q2[1]); c.lineTo(q3[0], q3[1]);
  c.closePath();
  c.fillStyle = `hsl(${hue}, 22%, ${Math.round(27 * (1 - nf * 0.32))}%)`;
  c.fill();
  c.strokeStyle = neon;
  c.lineWidth = topTier ? 2.2 : 1.6;
  c.shadowColor = neon;
  c.shadowBlur = (topTier ? 8 : 4) + 12 * nf;
  c.stroke();
  c.shadowBlur = 0;
}

function drawBuilding(c: Ctx, cam: Cam, e: Bld, nf: number, t: number) {
  const b = e.b, h = e.h;
  const hue = b.hue;
  const neon = `hsl(${hue},95%,64%)`;
  const x = b.x, y = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
  // Shadows cast on the ground (clear during the day, dim at night)
  const sa = 0.26 * (1 - nf * 0.75);
  if (sa > 0.02 && !LITE) {
    const dx = h * 0.3, dy = h * 0.42;
    const base = [[x, y], [x1, y], [x1, y1], [x, y1]];
    const sh = base.map(([px, py]) => proj(cam, px + dx, py + dy, 0));
    // Soft shadows: dark close to the foot of the house, fading toward the distance
    const sA = proj(cam, x + b.w / 2, y + b.h / 2, 0), sB = proj(cam, x + b.w / 2 + dx, y + b.h / 2 + dy, 0);
    const sg = c.createLinearGradient(sA[0], sA[1], sB[0], sB[1]);
    sg.addColorStop(0, `rgba(2,4,12,${sa * 1.15})`);
    sg.addColorStop(1, `rgba(2,4,12,${sa * 0.22})`);
    c.fillStyle = sg;
    c.beginPath();
    sh.forEach((p, i) => (i === 0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1])));
    c.closePath();
    for (let i = 0; i < 4; i++) {
      const a = base[i], b2 = base[(i + 1) % 4];
      const pa = proj(cam, a[0], a[1], 0), pb = proj(cam, b2[0], b2[1], 0);
      const sa2 = proj(cam, a[0] + dx, a[1] + dy, 0), sb2 = proj(cam, b2[0] + dx, b2[1] + dy, 0);
      c.moveTo(pa[0], pa[1]); c.lineTo(pb[0], pb[1]); c.lineTo(sb2[0], sb2[1]); c.lineTo(sa2[0], sa2[1]);
      c.closePath();
    }
    c.fill();
  }
  const tiers = tiersOf(b, h);
  let signFace: { mx: number; my: number } | null = null;
  tiers.forEach((tier, i) => {
    const sf = drawWalls(c, cam, tier, hue, nf, t, b.kind);
    if (!signFace && sf) signFace = sf;
    const topTier = i === tiers.length - 1;
    drawRoof(c, cam, tier, hue, nf, topTier);
    // Water tank/air conditioner on the roof on the top floor
    if (topTier) {
      const nUnit = b.kind === 'tower' ? 2 : b.kind === 'shop' || b.kind === 'garage' ? 1 : 2;
      const z = tier.z1;
      for (let u = 0; u < nUnit; u++) {
        const ux = tier.x + 26 + hash2(b.x + u, b.y) * Math.max(1, tier.w - 74);
        const uy = tier.y + 26 + hash2(b.y + u, b.x) * Math.max(1, tier.h - 74);
        prism(c, cam, ux, uy, 0, 13, 11, z, z + 14, `hsl(${hue}, 18%, 44%)`, `hsl(${hue}, 16%, 26%)`, `hsl(${hue}, 16%, 18%)`, 'rgba(0,0,0,.4)');
      }
    }
  });
  const top = tiers[tiers.length - 1];
  const tcx = top.x + top.w / 2, tcy = top.y + top.h / 2;
  // Antenna + flashing indicator light on the roof of the tower
  if (b.kind === 'tower') {
    const a0 = proj(cam, tcx, tcy, top.z1), a1 = proj(cam, tcx, tcy, top.z1 + 52);
    c.strokeStyle = '#a9b6d6';
    c.lineWidth = Math.max(1.4, 2.2 * cam.s);
    c.beginPath();
    c.moveTo(a0[0], a0[1]);
    c.lineTo(a1[0], a1[1]);
    c.stroke();
    c.beginPath();
    c.moveTo(a1[0] - 7 * cam.s, a1[1] + 12 * cam.s);
    c.lineTo(a1[0], a1[1]);
    c.lineTo(a1[0] + 7 * cam.s, a1[1] + 12 * cam.s);
    c.stroke();
    const on = Math.sin(t * 4 + b.x * 0.03) > 0.1;
    c.save();
    c.fillStyle = on ? '#ff5a6a' : '#6d1f2c';
    if (on) {
      c.shadowColor = '#ff4d5e';
      c.shadowBlur = 12;
    }
    c.beginPath();
    c.arc(a1[0], a1[1], 3.2 * cam.s, 0, TAU);
    c.fill();
    c.restore();
  }
  // Neon sign on roof (hotel/tower)
  if (b.kind === 'hotel' || b.kind === 'tower') {
    const sp = proj(cam, tcx, tcy, top.z1 + 16);
    const txt = b.kind === 'hotel' ? 'HOTEL' : 'NEON';
    const fs = clamp(16 + h * 0.06, 18, 30) * cam.s;
    c.save();
    c.font = `900 ${Math.round(fs)}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(6,10,24,.7)';
    c.strokeText(txt, sp[0], sp[1]);
    c.shadowColor = neon;
    c.shadowBlur = 14 + 8 * nf;
    c.fillStyle = b.kind === 'hotel' ? '#ffd7f2' : '#e9f6ff';
    c.fillText(txt, sp[0], sp[1]);
    c.restore();
  }
  // Signs on the wall (POLICE / GARAGE)
  const label = b.kind === 'police' ? 'POLICE' : b.kind === 'garage' ? 'GARAGE' : null;
  if (label && signFace) {
    const sf = signFace as { mx: number; my: number };
    const sp = proj(cam, sf.mx, sf.my, h * 0.66);
    const fs = clamp(18 + h * 0.085, 20, 38) * cam.s;
    c.save();
    c.font = `900 ${Math.round(fs)}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const col = b.kind === 'police' ? '#c9edff' : '#ffe0a8';
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(6,10,24,.75)';
    c.strokeText(label, sp[0], sp[1]);
    c.shadowColor = b.kind === 'police' ? '#38bdf8' : '#ff9a3d';
    c.shadowBlur = 16;
    c.fillStyle = col;
    c.fillText(label, sp[0], sp[1]);
    c.restore();
  }
}


// ---------- xe 3D ----------
function drawCar3D(
  c: Ctx, cam: Cam, x: number, y: number, ang: number, color: string,
  o: { player?: boolean; night?: number; dead?: boolean; brake?: boolean; t?: number; style?: 'sedan' | 'van' | 'taxi' } = {},
) {
  const nf = o.night ?? 0;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const van = o.style === 'van';
  const hl = van ? 30 : 24;
  const bodyTop = van ? 17 : 13;
  // shadow
  groundQuad(c, cam, x, y, ang, hl + 3, 15, 'rgba(0,0,0,.45)');
  // Neon halo under the player’s car
  if (o.player) {
    const gp = proj(cam, x, y, 0);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const ug = c.createRadialGradient(gp[0], gp[1], 4, gp[0], gp[1], 90 * cam.s);
    ug.addColorStop(0, 'rgba(255,60,150,.34)');
    ug.addColorStop(1, 'rgba(255,60,150,0)');
    c.fillStyle = ug;
    c.beginPath();
    c.ellipse(gp[0], gp[1], 100 * cam.s, 56 * cam.s, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  // headlight beam at night
  if (nf > 0.15 && !o.dead) {
    const fx = x + ca * hl, fy = y + sa * hl;
    const pA = proj(cam, fx - sa * 11, fy + ca * 11, 0), pB = proj(cam, fx + sa * 11, fy - ca * 11, 0);
    const farx = fx + ca * 150, fary = fy + sa * 150;
    const pC = proj(cam, farx + sa * 62, fary - ca * 62, 0), pD = proj(cam, farx - sa * 62, fary + ca * 62, 0);
    const mid = proj(cam, (pA[0] + pB[0]) / 2 / 1, 0, 0);
    void mid;
    const m0 = proj(cam, fx, fy, 0), m1 = proj(cam, farx, fary, 0);
    const bg = c.createLinearGradient(m0[0], m0[1], m1[0], m1[1]);
    bg.addColorStop(0, `rgba(255,240,190,${0.34 * nf})`);
    bg.addColorStop(1, 'rgba(255,240,190,0)');
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = bg;
    c.beginPath();
    c.moveTo(pA[0], pA[1]); c.lineTo(pD[0], pD[1]); c.lineTo(pC[0], pC[1]); c.lineTo(pB[0], pB[1]);
    c.closePath();
    c.fill();
    c.restore();
  }
  if (o.dead) {
    prism(c, cam, x, y, ang, 24, 12, 3, 12, '#2a2c34', '#1b1d24', '#12141a', 'rgba(255,120,60,.35)');
    return;
  }
  // wheel
  for (const [lx, ly] of [[hl * 0.62, -12], [hl * 0.62, 12], [-hl * 0.62, -12], [-hl * 0.62, 12]]) {
    prism(c, cam, x + lx * ca - ly * sa, y + lx * sa + ly * ca, ang, 6, 3.6, 0, 8, '#0c0e16', '#080a12', '#05060c');
  }
  // car body
  prism(c, cam, x, y, ang, hl, 12, 3, bodyTop, shade(color, 0.22), shade(color, -0.28), shade(color, -0.46), 'rgba(0,0,0,.55)');
  // bright bonnet + racing stripes (player car) / taxi stripes
  if (o.player) {
    const fx = x + ca * 16, fy = y + sa * 16;
    const s0 = proj(cam, fx - sa * 3, fy + ca * 3, bodyTop + 0.4), s1 = proj(cam, fx + sa * 3, fy - ca * 3, bodyTop + 0.4);
    const bx = x + ca * 2, by = y + sa * 2;
    const s2 = proj(cam, bx + sa * 3, by - ca * 3, bodyTop + 0.4), s3 = proj(cam, bx - sa * 3, by + ca * 3, bodyTop + 0.4);
    c.fillStyle = 'rgba(255,255,255,.85)';
    c.beginPath();
    c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]); c.lineTo(s2[0], s2[1]); c.lineTo(s3[0], s3[1]);
    c.closePath();
    c.fill();
  } else if (o.style === 'taxi') {
    const fx = x + ca * (hl - 4), fy = y + sa * (hl - 4);
    const s0 = proj(cam, fx - sa * 11, fy + ca * 11, bodyTop + 0.4), s1 = proj(cam, fx + sa * 11, fy - ca * 11, bodyTop + 0.4);
    const s2 = proj(cam, fx - ca * 9 - sa * 11, fy - sa * 9 + ca * 11, bodyTop + 0.4), s3 = proj(cam, fx - ca * 9 + sa * 11, fy - sa * 9 - ca * 11, bodyTop + 0.4);
    c.fillStyle = '#111827';
    c.beginPath();
    c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]); c.lineTo(s2[0], s2[1]); c.lineTo(s3[0], s3[1]);
    c.closePath();
    c.fill();
  }
  // cabin + glass
  const cabOff = van ? 7 : 3, cabL = van ? 17 : 12;
  const roofZ = van ? 27 : 22;
  prism(c, cam, x - ca * cabOff, y - sa * cabOff, ang, cabL, van ? 10.4 : 9.6, bodyTop, roofZ, '#1c2a4e', '#22375f', '#142445', 'rgba(0,0,0,.5)');
  // The shiny roof reflects the sky
  prism(c, cam, x - ca * cabOff, y - sa * cabOff, ang, cabL - 3.5, van ? 7.4 : 6.8, roofZ, roofZ + 1.1, 'rgba(190,224,255,.3)', 'rgba(150,190,255,.16)', 'rgba(130,170,255,.12)');
  // rear spoiler (player car)
  if (o.player) {
    prism(c, cam, x - ca * (hl - 3), y - sa * (hl - 3), ang, 3.6, 13, bodyTop + 1, bodyTop + 8, shade(color, 0.3), shade(color, -0.35), shade(color, -0.5), 'rgba(0,0,0,.6)');
  }
  if (o.style === 'taxi') {
    // TAXI sign on the roof
    prism(c, cam, x - ca * 3, y - sa * 3, ang, 5, 3.4, 22, 27, '#fff3b0', '#facc15', '#eab308');
  }
  // windshield halo
  const c0 = proj(cam, x - ca * cabOff + ca * (cabL - 4), y - sa * cabOff + sa * (cabL - 4), bodyTop + 4.5);
  c.fillStyle = 'rgba(160,215,255,.35)';
  c.beginPath();
  c.ellipse(c0[0], c0[1], 10 * cam.s, 4 * cam.s, 0, 0, TAU);
  c.fill();
  // headlights/taillights
  const flip = proj(cam, x + ca * hl, y + sa * hl, 10.5), blp = proj(cam, x - ca * hl, y - sa * hl, 10.5);
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, flip[0], flip[1], (15 + 14 * nf) * cam.s, '255,236,170', 0.3 + 0.28 * nf);
  if (o.brake || nf > 0.35) glow(c, blp[0], blp[1], (11 + 9 * nf) * cam.s, '255,60,80', o.brake ? 0.6 : 0.28 + 0.2 * nf);
  c.restore();
  c.save();
  c.fillStyle = '#fff6c8';
  c.shadowColor = '#ffe9a0';
  c.shadowBlur = 6 + 8 * nf;
  c.beginPath();
  c.arc(flip[0], flip[1], 3.2 * cam.s, 0, TAU);
  c.fill();
  c.shadowBlur = o.brake ? 14 : nf > 0.35 ? 8 : 0;
  c.shadowColor = '#ff2b3a';
  c.fillStyle = o.brake ? '#ff2b3a' : '#a11a26';
  c.beginPath();
  c.arc(blp[0], blp[1], 3 * cam.s, 0, TAU);
  c.fill();
  c.restore();
}

// ---------- billboard person/police ----------
interface PersonOpts {
  color: string; skin?: string; h?: number; w?: number; cap?: string; alpha?: number;
  gun?: number; aim?: number; highlight?: string; walk?: boolean; t?: number; phase?: number;
}
function drawPerson(c: Ctx, cam: Cam, x: number, y: number, o: PersonOpts) {
  const hgt = o.h ?? 34;
  const base = proj(cam, x, y, 0);
  // ball
  c.save();
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  c.fillStyle = 'rgba(0,0,0,.45)';
  c.beginPath();
  c.ellipse(base[0], base[1], (o.w ?? 15) * cam.s * 0.85, (o.w ?? 15) * cam.s * 0.36, 0, 0, TAU);
  c.fill();
  const isCop = !!o.cap;
  const presetId = isCop ? 'gta-police' : 'gta-civilian';
  const baseSpec = ANIME_PRESETS.find((pp) => pp.id === presetId)!;
  const bc = baseSpec.colors!;
  const outfit = o.color || bc.outfit || '#888';
  const spec = {
    ...baseSpec,
    id: baseSpec.id + (o.color || ''),
    colors: {
      ...bc,
      outfit,
      outfit2: shade(outfit, -0.4),
      accent: o.highlight || bc.accent,
      skin: o.skin || bc.skin,
    },
  };
  const size = hgt * cam.s * 1.35;
  const aim = o.aim;
  const facing = aim !== undefined ? (Math.cos(aim - cam.yaw) >= 0 ? 'right' : 'left') : (o.walk ? 'right' : 'right');
  const pose = o.walk ? 'run' : 'idle';
  drawAnimeChar(c, spec, base[0], base[1], size, { pose, facing, t: o.t ?? 0, cache: false });
  // aim-oriented gun
  if (o.gun !== undefined && aim !== undefined) {
    const chest = proj(cam, x, y, hgt * 0.52);
    const grip = proj(cam, x + Math.cos(aim) * 10, y + Math.sin(aim) * 10, hgt * 0.55);
    const tip = proj(cam, x + Math.cos(aim) * 34, y + Math.sin(aim) * 34, hgt * 0.55);
    c.save();
    c.strokeStyle = o.gun > 0.5 ? '#ffffff' : '#cbd5e1';
    c.lineWidth = Math.max(2, 3.4 * cam.s);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(chest[0], chest[1]);
    c.lineTo(grip[0], grip[1]);
    c.lineTo(tip[0], tip[1]);
    c.stroke();
    c.restore();
  }
  c.restore();
}

// ---------- tree & lamp ----------
// 3D tree model available (Kenney/Quaternius CC0) rendered as sprite — used for tree canopies in parks.
let treeImg: HTMLImageElement | null = null;
let treeOk = false;
if (typeof Image !== 'undefined') {
  const im = new Image();
  im.onload = () => { treeOk = true; };
  im.src = NATURE_URL;
  treeImg = im;
  if (im.complete && im.naturalWidth > 0) treeOk = true;
}
function drawTree(c: Ctx, cam: Cam, tr: Tree, nf: number) {
  const base = proj(cam, tr.x, tr.y, 0);
  const top = proj(cam, tr.x, tr.y, 30);
  const s = cam.s;
  const r = tr.r * s * 1.1;
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.beginPath();
  c.ellipse(base[0], base[1], r * 0.8, r * 0.32, 0, 0, TAU);
  c.fill();
  if (treeOk && treeImg) {
    const f = NATURE_FRAMES[(Math.round(tr.x * 7 + tr.y * 13) & 1) ? 'tree_large' : 'tree_small'];
    if (f) {
      const hgt = Math.max(18, (top[1] - base[1]) * -1 * 2.15);
      const wid = hgt * (f[2] / f[3]);
      c.drawImage(treeImg, f[0], f[1], f[2], f[3], base[0] - wid / 2, base[1] - hgt, wid, hgt);
      return;
    }
  }
  c.strokeStyle = '#3a2a1e';
  c.lineWidth = Math.max(2, 5 * s);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(base[0], base[1]);
  c.lineTo(top[0], top[1] + r * 0.35);
  c.stroke();
  const cg = c.createRadialGradient(top[0] - r * 0.35, top[1] - r * 0.4, 2, top[0], top[1], r * 1.25);
  cg.addColorStop(0, `hsl(140, 70%, ${Math.round(62 - nf * 30)}%)`);
  cg.addColorStop(0.55, `hsl(148, 62%, ${Math.round(36 - nf * 18)}%)`);
  cg.addColorStop(1, `hsl(152, 58%, ${Math.round(17 - nf * 8)}%)`);
  c.fillStyle = cg;
  for (const [ox, oy, rr2] of [[0, 0, 1], [-r * 0.55, r * 0.3, 0.74], [r * 0.5, r * 0.26, 0.78]] as const) {
    c.beginPath();
    c.arc(top[0] + ox, top[1] + oy, r * rr2, 0, TAU);
    c.fill();
  }
  c.strokeStyle = `rgba(160,255,190,${0.22 * (1 - nf * 0.5)})`;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(top[0], top[1], r, 0, TAU);
  c.stroke();
}

function drawLamp(c: Ctx, cam: Cam, l: Lamp, nf: number) {
  const base = proj(cam, l.x, l.y, 0);
  const top = proj(cam, l.x, l.y, 42);
  const s = cam.s;
  c.strokeStyle = '#2a3350';
  c.lineWidth = Math.max(1.6, 3.2 * s);
  c.beginPath();
  c.moveTo(base[0], base[1]);
  c.lineTo(top[0], top[1]);
  c.stroke();
  c.fillStyle = nf > 0.3 ? '#ffe9b0' : '#9fb0d0';
  c.beginPath();
  c.arc(top[0], top[1], 3.4 * s, 0, TAU);
  c.fill();
  if (nf > 0.2) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    glow(c, top[0], top[1], 34 * s, '255,214,140', 0.34 * nf);
    c.restore();
  }
}

function drawSignal(c: Ctx, cam: Cam, sg: { x: number; y: number; phase: number }, t: number) {
  const base = proj(cam, sg.x, sg.y, 0);
  const top = proj(cam, sg.x, sg.y, 46);
  const s = cam.s;
  c.strokeStyle = '#33415f';
  c.lineWidth = Math.max(1.6, 3.4 * s);
  c.beginPath();
  c.moveTo(base[0], base[1]);
  c.lineTo(top[0], top[1]);
  c.stroke();
  // light box
  const hw = 6 * s, hh = 15 * s;
  c.fillStyle = '#0b1020';
  rr(c, top[0] - hw, top[1] - hh * 1.7, hw * 2, hh * 1.7, 3 * s);
  c.fill();
  c.strokeStyle = 'rgba(160,200,255,.4)';
  c.lineWidth = 1.2;
  c.stroke();
  const green = (Math.floor(t * 0.22) + sg.phase) % 2 === 0;
  const lamps: [string, boolean][] = [['#ff4d5e', !green], ['#fbbf24', false], ['#4ade80', green]];
  for (let i = 0; i < 3; i++) {
    const [col, on] = lamps[i];
    const ly = top[1] - hh * 1.42 + i * hh * 0.47;
    c.save();
    c.fillStyle = on ? col : 'rgba(120,140,170,.25)';
    if (on) {
      c.shadowColor = col;
      c.shadowBlur = 10;
    }
    c.beginPath();
    c.arc(top[0], ly, 2.3 * s, 0, TAU);
    c.fill();
    c.restore();
  }
}

// ---------- panorama ----------
export function drawScene(
  c: Ctx, cam: Cam, t: number, nf: number, s: CityState, ground: HTMLCanvasElement,
  floats: FloatTxt[], parts: Particles, lite = false, rain = 0,
) {
  LITE = lite;
  const horizon = horizonY(cam);
  drawSky(c, cam, nf, hazeRgb(nf), horizon);
  groundPlane(c, cam, ground, t, nf, horizon);
  const k = cam.s * KZ;

  // drift tracks + target circle (drawn on the ground)
  const car = s.car;
  const dr = car.occupied && !car.dead ? driftAmount(car) : 0;
  withGround(c, cam, () => {
    if (dr > 0.25) {
      const ca = Math.cos(car.ang), sa = Math.sin(car.ang);
      c.save();
      c.globalAlpha = 0.34 * dr;
      c.fillStyle = '#07070c';
      for (const sgn of [-1, 1]) {
        const px = car.x - ca * 20 + sa * 10 * sgn;
        const py = car.y - sa * 20 - ca * 10 * sgn;
        c.save();
        c.translate(px, py);
        c.rotate(car.ang);
        rr(c, -6, -3.5, 12, 7, 3);
        c.fill();
        c.restore();
      }
      c.restore();
    }
    // The puddle reflects the sky + the ring of rain splashes on the road
    if (rain > 0.06 && !LITE) {
      c.save();
      for (let i = 0; i < 26; i++) {
        const h1 = hash2(i * 5 + 1, 17), h2 = hash2(i * 9 + 3, 29);
        const lineIdx = i % ROAD_LINES.length;
        const along = ((((i % 2 === 0 ? cam.x : cam.y) + (h1 - 0.5) * 1100) % CITY) + CITY) % CITY;
        const px = i % 2 === 0 ? along : ROAD_LINES[lineIdx] + (h2 - 0.5) * 64;
        const py = i % 2 === 0 ? ROAD_LINES[lineIdx] + (h2 - 0.5) * 64 : along;
        if (!onRoad(px, py) || Math.hypot(px - cam.x, py - cam.y) > 950) continue;
        const pr = 26 + h1 * 34;
        const pg = c.createRadialGradient(px, py, 2, px, py, pr);
        pg.addColorStop(0, `rgba(170,214,255,${0.3 * rain})`);
        pg.addColorStop(0.55, `rgba(255,120,200,${0.1 * rain})`);
        pg.addColorStop(1, 'rgba(170,214,255,0)');
        c.fillStyle = pg;
        c.beginPath();
        c.ellipse(px, py, pr, pr * 0.5, 0, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 34; i++) {
        const h1 = hash2(i * 11 + 7, 5), h2 = hash2(i * 3 + 2, 41);
        const ph = (t * 2.2 + h1 * 5) % 1;
        const px = cam.x + (h2 - 0.5) * 900 + Math.cos(i * 1.7) * 120;
        const py = cam.y + (h1 - 0.5) * 900 + Math.sin(i * 2.3) * 120;
        const rad = 4 + ph * 14;
        c.strokeStyle = `rgba(190,225,255,${(1 - ph) * 0.36 * rain})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(px, py, rad, rad * 0.55, 0, 0, TAU);
        c.stroke();
      }
      c.restore();
    }
    // Street light halos on the ground (at night)
    if (nf > 0.25 && !LITE) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const l of LAMPS) {
        const dx = l.x - cam.x, dy = l.y - cam.y;
        if (dx * dx + dy * dy > 1100 * 1100) continue;
        const lg = c.createRadialGradient(l.x, l.y, 4, l.x, l.y, 76);
        lg.addColorStop(0, `rgba(255,214,140,${0.34 * nf})`);
        lg.addColorStop(1, 'rgba(255,214,140,0)');
        c.fillStyle = lg;
        c.beginPath();
        c.arc(l.x, l.y, 76, 0, TAU);
        c.fill();
      }
      c.restore();
    }
    const m = s.mission;
    const pulse = 0.7 + 0.3 * Math.sin(t * 4);
    glow(c, m.x, m.y, 70 * pulse, '255,208,80', 0.4);
    c.strokeStyle = `rgba(255,208,80,${0.9 * pulse})`;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(m.x, m.y, 32 + 7 * Math.sin(t * 3), 0, TAU);
    c.stroke();
    c.save();
    c.translate(m.x, m.y);
    c.rotate(t * 0.9);
    c.strokeStyle = 'rgba(255,235,160,.9)';
    c.lineWidth = 4;
    c.setLineDash([12, 10]);
    c.beginPath();
    c.arc(0, 0, 50, 0, TAU);
    c.stroke();
    c.restore();
  });

  // The building’s neon shines onto the street (strong at night or in the rain).
  const refl = Math.max(nf * 0.9, rain * 0.8);
  if (refl > 0.1 && !LITE) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const e of BLD) {
      const b = e.b;
      const cx2 = b.x + b.w / 2, cy2 = b.y + b.h / 2;
      if (Math.hypot(cx2 - cam.x, cy2 - cam.y) > 1450) continue;
      const hue = b.hue;
      const sides: [number, number, number, number, number, number][] = [
        [b.x, b.y, b.x + b.w, b.y, 0, -1],
        [b.x + b.w, b.y, b.x + b.w, b.y + b.h, 1, 0],
        [b.x + b.w, b.y + b.h, b.x, b.y + b.h, 0, 1],
        [b.x, b.y + b.h, b.x, b.y, -1, 0],
      ];
      for (const [ax, ay, bx2, by2, nx, ny] of sides) {
        const mx = (ax + bx2) / 2, my = (ay + by2) / 2;
        if (nx * (cam.x - mx) + ny * (cam.y - my) <= 0) continue;
        const d = 36;
        const p0 = proj(cam, ax, ay, 0), p1 = proj(cam, bx2, by2, 0);
        const p2 = proj(cam, bx2 + nx * d, by2 + ny * d, 0), p3 = proj(cam, ax + nx * d, ay + ny * d, 0);
        const rg = c.createLinearGradient((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2);
        rg.addColorStop(0, `hsla(${hue}, 95%, 62%, ${0.26 * refl})`);
        rg.addColorStop(1, `hsla(${hue}, 95%, 62%, 0)`);
        c.fillStyle = rg;
        c.beginPath();
        c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.lineTo(p3[0], p3[1]);
        c.closePath();
        c.fill();
      }
    }
    c.restore();
  }

  // billboard
  {
    const m = s.mission;
    const fw = depthOf(cam, m.x, m.y);
    const b0 = proj(cam, m.x, m.y, 0);
    if (fw > -200 && fw < 1600 && b0[0] > -120 && b0[0] < W + 120) {
      const pulse = 0.7 + 0.3 * Math.sin(t * 4);
      const tp = proj(cam, m.x, m.y, 190);
      const hw = 26 * cam.s, tw = 10 * cam.s;
      const bg = c.createLinearGradient(0, tp[1], 0, b0[1]);
      bg.addColorStop(0, 'rgba(255,208,80,0)');
      bg.addColorStop(1, `rgba(255,208,80,${0.34 * pulse})`);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(b0[0] - hw, b0[1]); c.lineTo(b0[0] - tw, tp[1]);
      c.lineTo(b0[0] + tw, tp[1]); c.lineTo(b0[0] + hw, b0[1]);
      c.closePath();
      c.fill();
      c.restore();
      c.font = `${Math.round(40 * cam.s)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(s.mission.stage === 0 ? '📦' : '🏁', b0[0], tp[1] - 10);
    }
  }

  // Collect actors and arrange far → near
  const items: { k: number; f: () => void }[] = [];
  // Limit the actual visible area on the screen (including house height) to reduce drawing
  const fwdMax = cam.gy / (cam.s * kyOf(cam)) + 280 / cam.s;
  const fwdMin = -(H - cam.gy) / (cam.s * kyOf(cam)) - 140;
  const add = (x: number, y: number, bias: number, f: () => void) => {
    const fw = depthOf(cam, x, y);
    const r = -(x - cam.x) * Math.sin(cam.yaw) + (y - cam.y) * Math.cos(cam.yaw);
    if (fw < fwdMin - bias || fw > fwdMax + bias || Math.abs(r) > W / 2 / cam.s + bias + 90) return;
    items.push({ k: fw - bias, f });
  };

  // building
  for (const e of BLD) {
    const b = e.b;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const rad = Math.max(b.w, b.h) * 0.62;
    const fw = depthOf(cam, cx, cy);
    if (fw < fwdMin - rad || fw > fwdMax + rad) continue;
    const r = -(cx - cam.x) * Math.sin(cam.yaw) + (cy - cam.y) * Math.cos(cam.yaw);
    if (Math.abs(r) > W / 2 / cam.s + rad + 90) continue;
    // The house is close to the camera (obscuring the view) → blurred
    const near = depthOf(cam, cx, cy) - rad;
    const fade = near < 30 ? clamp(0.5 + (near + 60) / 180, 0.5, 1) : 1;
    items.push({
      k: fw - rad,
      f: () => {
        c.globalAlpha = fade;
        drawBuilding(c, cam, e, nf, t);
        c.globalAlpha = 1;
      },
    });
  }
  for (const tr of TREES) add(tr.x, tr.y, 10, () => drawTree(c, cam, tr, nf));
  for (const l of LAMPS) add(l.x, l.y, 2, () => drawLamp(c, cam, l, nf));
  for (const sg of SIGNALS) add(sg.x, sg.y, 4, () => drawSignal(c, cam, sg, t));

  // traffic (sedan/yellow taxi/grey van)
  for (const tr of s.traffic) {
    const ang = tr.axis === 0 ? (tr.dir === 1 ? 0 : Math.PI) : tr.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    const style = tr.color === '#fbbf24' ? 'taxi' : tr.color === '#94a3b8' ? 'van' : 'sedan';
    add(tr.x, tr.y, style === 'van' ? 30 : 24, () => drawCar3D(c, cam, tr.x, tr.y, ang, tr.color, { night: nf, t, style }));
  }

  // pedestrian
  for (const p of s.peds) {
    add(p.x, p.y, 12, () => {
      if (p.downT > 0) {
        const base = proj(cam, p.x, p.y, 4);
        c.save();
        c.globalAlpha = clamp(p.downT, 0, 1);
        c.fillStyle = 'rgba(0,0,0,.4)';
        c.beginPath();
        c.ellipse(base[0], base[1] + 4 * cam.s, 15 * cam.s, 6 * cam.s, 0, 0, TAU);
        c.fill();
        c.translate(base[0], base[1]);
        c.rotate(0.5);
        c.fillStyle = p.color;
        rr(c, -12 * cam.s, -5 * cam.s, 24 * cam.s, 10 * cam.s, 5 * cam.s);
        c.fill();
        c.fillStyle = '#ffd9b0';
        c.beginPath();
        c.arc(10 * cam.s, 0, 5 * cam.s, 0, TAU);
        c.fill();
        c.restore();
      } else {
        drawPerson(c, cam, p.x, p.y, { color: p.color, h: 32, w: 14, walk: true, t, phase: p.x * 0.07 + p.y * 0.03 });
      }
    });
  }

  // police
  for (const cop of s.cops) {
    add(cop.x, cop.y, 14, () => {
      const flashOn = Math.floor(t * 6) % 2 === 0;
      const base = proj(cam, cop.x, cop.y, 0);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = flashOn ? `rgba(255,60,70,${0.24 + 0.16 * nf})` : `rgba(60,130,255,${0.24 + 0.16 * nf})`;
      c.beginPath();
      c.ellipse(base[0], base[1], 46 * cam.s, 22 * cam.s, 0, 0, TAU);
      c.fill();
      glow(c, base[0], base[1], 50 * cam.s, flashOn ? '255,60,70' : '60,130,255', 0.36);
      c.restore();
      drawPerson(c, cam, cop.x, cop.y, {
        color: cop.flash > 0 ? '#ffffff' : '#2f6fe0', cap: '#0e1b40', h: 35, w: 16,
        highlight: '#7db4ff', gun: 1, aim: cop.ang,
      });
      // blood bar
      const top = proj(cam, cop.x, cop.y, 48);
      const kk = clamp(cop.hp / 60, 0, 1);
      const bw = 38 * cam.s;
      c.fillStyle = 'rgba(4,8,18,.8)';
      rr(c, top[0] - bw / 2, top[1] - 8, bw, 5.5, 2.5);
      c.fill();
      c.fillStyle = '#60a5fa';
      rr(c, top[0] - bw / 2, top[1] - 8, bw * kk, 5.5, 2.5);
      c.fill();
    });
  }

  // player car
  add(car.x, car.y, 28, () => {
    drawCar3D(c, cam, car.x, car.y, car.ang, car.color, { player: true, night: nf, dead: car.dead, brake: carSpeed(car) < 5 && car.occupied, t });
    if (car.dead) {
      for (let i = 0; i < 5; i++) {
        const a = t * 1.3 + i * 1.6;
        const rr2 = 20 + ((t * 30 + i * 14) % 50);
        const sp = proj(cam, car.x + Math.cos(a) * 10, car.y + Math.sin(a) * 10, rr2);
        c.fillStyle = `rgba(120,120,140,${0.34 * (1 - ((t * 30 + i * 14) % 50) / 50)})`;
        c.beginPath();
        c.arc(sp[0], sp[1], (8 + i * 2.4) * cam.s, 0, TAU);
        c.fill();
      }
    }
  });

  // player while walking
  const p = s.player;
  if (p.onFoot) {
    add(p.x, p.y, 14, () => {
      const base = proj(cam, p.x, p.y, 0);
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, base[0], base[1] - 14 * cam.s, 44 * cam.s, p.hurtT > 0 ? '255,70,70' : '255,60,150', 0.26);
      c.restore();
      drawPerson(c, cam, p.x, p.y, {
        color: p.hurtT > 0 ? '#ff6b6b' : '#ffd166', skin: '#ffe0bd', h: 35, w: 15,
        highlight: '#fff3c4', gun: 1, aim: p.ang,
      });
    });
  }

  items.sort((a, b) => b.k - a.k);
  for (const it of items) {
    c.save();
    it.f();
    c.restore();
  }

  // bullet streaks
  for (const tr of s.tracers) {
    const a = 1 - tr.t / tr.life;
    const p1 = proj(cam, tr.x1, tr.y1, 14), p2 = proj(cam, tr.x2, tr.y2, 14);
    c.save();
    c.globalAlpha = clamp(a, 0, 1);
    c.strokeStyle = tr.color;
    c.lineWidth = 2.6;
    c.shadowColor = tr.color;
    c.shadowBlur = 9;
    c.beginPath();
    c.moveTo(p1[0], p1[1]);
    c.lineTo(p2[0], p2[1]);
    c.stroke();
    c.restore();
  }

  // seed
  for (const q of parts.ps) {
    const sp = proj(cam, q.x, q.y, 10 + (q.max - q.life) * 40);
    c.save();
    c.globalAlpha = clamp(q.life / q.max, 0, 1);
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = q.color;
    c.beginPath();
    c.arc(sp[0], sp[1], Math.max(1.2, q.size * cam.s), 0, TAU);
    c.fill();
    c.restore();
  }

  // braille
  for (const f of floats) {
    const a = clamp(1 - f.t / f.life, 0, 1);
    const sp = proj(cam, f.x, f.y, 52 + f.t * 46);
    c.save();
    c.globalAlpha = a;
    c.font = `900 ${f.size}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(4,6,16,.85)';
    c.strokeText(f.text, sp[0], sp[1]);
    c.fillStyle = f.color;
    c.fillText(f.text, sp[0], sp[1]);
    c.restore();
  }

  // wind streaks when running fast
  if (car.occupied && carSpeed(car) > 380 && !car.dead) {
    const sp = clamp((carSpeed(car) - 380) / 160, 0, 1);
    c.save();
    c.globalAlpha = sp * 0.3;
    c.strokeStyle = '#cfe6ff';
    c.lineWidth = 2;
    const cx = W / 2, cy = cam.gy - 40;
    for (let i = 0; i < 12; i++) {
      const ph = (t * (1.6 + (i % 3) * 0.5) + i * 0.37) % 1;
      const ang = (i / 12) * TAU;
      const r0 = 120 + ph * 560, r1 = r0 + 60 + sp * 80;
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * r0 * 1.25, cy + Math.sin(ang) * r0 * 0.62);
      c.lineTo(cx + Math.cos(ang) * r1 * 1.25, cy + Math.sin(ang) * r1 * 0.62);
      c.stroke();
    }
    c.restore();
  }

  // rain: oblique streaks of rain + light lightning
  if (rain > 0.05) {
    c.save();
    c.strokeStyle = `rgba(190,220,255,${0.3 * rain})`;
    c.lineWidth = 1.6;
    c.beginPath();
    const n = Math.round(130 * rain);
    for (let i = 0; i < n; i++) {
      const h1 = hash2(i * 7 + 1, 11), h2 = hash2(i * 13 + 5, 3);
      const sp = 900 + h2 * 500;
      const yy = ((h1 * H + t * sp) % (H + 80)) - 40;
      const xx = (((h2 * W - t * 170 + i * 37) % (W + 80)) + (W + 80)) % (W + 80) - 40;
      c.moveTo(xx, yy);
      c.lineTo(xx + 5, yy + 22);
    }
    c.stroke();
    if (Math.sin(t * 11.3) * Math.sin(t * 3.7 + 1.3) > 0.93) {
      c.fillStyle = `rgba(210,230,255,${0.2 * rain})`;
      c.fillRect(-40, -40, W + 80, H + 80);
    }
    c.restore();
  }
  void k;
}

/** Rain intensity (0..1) according to the clock during the day: showers late at night and noon. */ 
export function rainFactor(clock: number): number {
  const c = ((clock % 1) + 1) % 1;
  const a = Math.max(0, 1 - Math.abs(c - 0.8) / 0.09);
  const b = Math.max(0, 1 - Math.abs(c - 0.17) / 0.06);
  return Math.min(1, Math.max(a, b));
}

/** The camera rotates slowly around the city center for the menu background. */ 
export function orbitCam(t: number): Cam {
  const a = t * 0.07;
  const c = CITY / 2;
  // The camera is low to human level: see the street, trees and horizon instead of looking from above.
  return { x: c + Math.cos(a) * 300, y: c + Math.sin(a) * 300, yaw: a + Math.PI, s: 1.25, gy: H * 0.58, ky: 0.16 };
}
