// Warzone: Great War — 2.5D/3D renderer (rotated oblique projection like GTA6):
// tilted ground, ruins/barracks/monolithic watchtowers, tanks with turrets,
// billboard soldiers, arranged far→near, battlefield dust flying on the screen.
import {
  WORLD, CAPTURE_R, SOLDIER_R, TANK_R, OBSTACLES, WEAPONS, HQ_HP, TANK_HP,
  type Obstacle, type Soldier, type Tank, type WarState,
} from './logic';
import { rr, clamp, TAU, type Particles, type Ctx } from '../../../engine/core';
import { glow } from '../../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';

export const W = 1280, H = 720;
export const KY = 0.62;
export const KZ = 0.9;

export interface Cam { x: number; y: number; yaw: number; s: number; gy: number }
export interface FloatTxt { x: number; y: number; text: string; color: string; size: number; t: number; life: number }

const FONT = `'Be Vietnam Pro', system-ui, sans-serif`;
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
  return [W / 2 + r * cam.s, cam.gy - f * cam.s * KY - z * cam.s * KZ];
}
export function screenToWorld(cam: Cam, sx: number, sy: number): { x: number; y: number } {
  const r = (sx - W / 2) / cam.s;
  const f = (cam.gy - sy) / (cam.s * KY);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  return { x: cam.x + f * c - r * s, y: cam.y + f * s + r * c };
}
function depthOf(cam: Cam, x: number, y: number): number {
  return (x - cam.x) * Math.cos(cam.yaw) + (y - cam.y) * Math.sin(cam.yaw);
}
function withGround(c: Ctx, cam: Cam, fn: () => void) {
  c.save();
  c.translate(W / 2, cam.gy);
  c.rotate(-(cam.yaw + Math.PI / 2));
  c.scale(cam.s, cam.s * KY);
  c.translate(-cam.x, -cam.y);
  fn();
  c.restore();
}

// ---------- sky color by hour ----------
type RGB = [number, number, number];
function mixRgb(a: RGB, b: RGB, k: number): RGB {
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
}
const SKY_DAY: RGB = [176, 176, 150];
const SKY_DUSK: RGB = [232, 126, 82];
const SKY_NIGHT: RGB = [20, 24, 48];
function skyRgb(nf: number): RGB {
  return nf < 0.5 ? mixRgb(SKY_DAY, SKY_DUSK, nf * 2) : mixRgb(SKY_DUSK, SKY_NIGHT, (nf - 0.5) * 2);
}

// ---------- static ground ----------
export function buildGround(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = WORLD;
  cv.height = WORLD;
  const c = cv.getContext('2d')!;
  const base = c.createLinearGradient(0, 0, WORLD, WORLD);
  base.addColorStop(0, '#5b5340');
  base.addColorStop(0.5, '#4c4636');
  base.addColorStop(1, '#3d392c');
  c.fillStyle = base;
  c.fillRect(0, 0, WORLD, WORLD);
  // random patch of grass/land (deterministic seed)
  const patchCols = ['rgba(94,110,62,A)', 'rgba(120,104,66,A)', 'rgba(70,84,58,A)', 'rgba(96,80,52,A)'];
  for (let i = 0; i < 520; i++) {
    const x = hash2(i * 3 + 1, 7) * WORLD;
    const y = hash2(5, i * 11 + 2) * WORLD;
    const w = 40 + hash2(i, 21) * 150;
    const h = 26 + hash2(31, i) * 90;
    c.fillStyle = patchCols[i % patchCols.length].replace('A', (0.1 + hash2(i * 7, 3) * 0.18).toFixed(2));
    c.beginPath();
    c.ellipse(x, y, w, h, hash2(i, 9) * 3, 0, TAU);
    c.fill();
  }
  // North field: furrow
  c.save();
  c.globalAlpha = 0.5;
  for (let x = 120; x < 760; x += 46) {
    c.fillStyle = x % 92 === 0 ? '#55683f' : '#64784a';
    c.fillRect(x, 90, 30, 420);
  }
  for (let x = 1640; x < 2280; x += 46) {
    c.fillStyle = x % 92 === 0 ? '#5c6e44' : '#6a7c4e';
    c.fillRect(x, 90, 30, 420);
  }
  c.restore();
  // southern river + bridge
  const riv = c.createLinearGradient(0, 2060, 0, 2140);
  riv.addColorStop(0, '#7a6a4a');
  riv.addColorStop(0.18, '#39506b');
  riv.addColorStop(0.7, '#2c425e');
  riv.addColorStop(1, '#6a5c42');
  c.fillStyle = riv;
  c.fillRect(0, 2060, WORLD, 120);
  c.strokeStyle = 'rgba(170,220,255,.25)';
  c.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const y = 2082 + (i % 4) * 24;
    const x = (i * 173) % WORLD;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 70 + (i % 3) * 30, y);
    c.stroke();
  }
  for (const bx of [620, 1200, 1780]) {
    c.fillStyle = '#6e5a3e';
    c.fillRect(bx - 52, 2044, 104, 152);
    c.strokeStyle = '#4c3d28';
    c.lineWidth = 4;
    c.strokeRect(bx - 52, 2044, 104, 152);
    c.beginPath();
    for (let y = 2060; y < 2190; y += 22) { c.moveTo(bx - 52, y); c.lineTo(bx + 52, y); }
    c.stroke();
  }
  // Asphalt road: 1 horizontal axis through 3 points + 3 vertical axes
  const roadFill = (x: number, y: number, w: number, h: number) => {
    c.fillStyle = '#46433b';
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(230,220,180,.5)';
    c.lineWidth = 3;
    c.strokeRect(x + 2, y + 2, w - 4, h - 4);
  };
  roadFill(0, 1148, WORLD, 104);
  for (const vx of [620, 1200, 1780]) roadFill(vx - 38, 0, 76, WORLD);
  c.strokeStyle = 'rgba(255,214,110,.65)';
  c.lineWidth = 4;
  c.setLineDash([30, 26]);
  c.beginPath(); c.moveTo(0, 1200); c.lineTo(WORLD, 1200); c.stroke();
  for (const vx of [620, 1200, 1780]) {
    c.beginPath(); c.moveTo(vx, 0); c.lineTo(vx, WORLD); c.stroke();
  }
  c.setLineDash([]);
  // occupied point square
  for (const p of [{ x: 620, y: 1200 }, { x: 1200, y: 1200 }, { x: 1780, y: 1200 }]) {
    const g = c.createRadialGradient(p.x, p.y, 10, p.x, p.y, 165);
    g.addColorStop(0, '#6a6552');
    g.addColorStop(0.8, '#5a564a');
    g.addColorStop(1, '#4c4636');
    c.fillStyle = g;
    c.beginPath(); c.arc(p.x, p.y, 165, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,240,200,.35)';
    c.lineWidth = 4;
    c.beginPath(); c.arc(p.x, p.y, 150, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(255,240,200,.16)';
    c.beginPath(); c.arc(p.x, p.y, 92, 0, TAU); c.stroke();
  }
  // bomb crater
  for (let i = 0; i < 30; i++) {
    const x = 120 + hash2(i * 13 + 4, 8) * (WORLD - 240);
    const y = 120 + hash2(17, i * 19 + 1) * (WORLD - 240);
    if (Math.hypot(y - 1200) < 130) continue;
    const r = 16 + hash2(i, 44) * 30;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(18,16,12,.85)');
    g.addColorStop(0.7, 'rgba(40,34,24,.55)');
    g.addColorStop(1, 'rgba(60,52,38,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y, r, r * 0.72, hash2(i, 2) * 3, 0, TAU); c.fill();
    c.fillStyle = 'rgba(30,26,20,.5)';
    c.beginPath(); c.ellipse(x, y, r * 0.55, r * 0.4, 0, 0, TAU); c.fill();
  }
  // Barracks pedestal for 2 factions
  glow(c, 165, 1200, 320, '70,150,255', 0.16);
  glow(c, 2235, 1200, 320, '255,90,70', 0.16);
  c.fillStyle = 'rgba(60,90,140,.35)';
  c.fillRect(40, 980, 250, 440);
  c.fillStyle = 'rgba(140,60,50,.35)';
  c.fillRect(2110, 980, 250, 440);
  // solid obstacle foundation
  for (const b of OBSTACLES) {
    if (b.kind === 'sandbag') continue;
    c.fillStyle = 'rgba(0,0,0,.4)';
    rr(c, b.x + 8, b.y + 10, b.w, b.h, 6);
    c.fill();
    const pg = c.createLinearGradient(b.x, b.y, b.x + 24, b.y + b.h);
    pg.addColorStop(0, `hsl(${b.hue}, 14%, 20%)`);
    pg.addColorStop(1, `hsl(${b.hue}, 12%, 13%)`);
    c.fillStyle = pg;
    rr(c, b.x, b.y, b.w, b.h, 5);
    c.fill();
  }
  // border fence
  c.strokeStyle = '#2e2a20';
  c.lineWidth = 22;
  c.strokeRect(11, 11, WORLD - 22, WORLD - 22);
  c.strokeStyle = 'rgba(255,230,170,.22)';
  c.lineWidth = 3;
  c.setLineDash([18, 14]);
  c.strokeRect(24, 24, WORLD - 48, WORLD - 48);
  c.setLineDash([]);
  return cv;
}

// ---------- rotating blocks (tanks, crates) ----------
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
    if (edge) { c.strokeStyle = edge; c.lineWidth = 1; c.stroke(); }
  }
  const t = L.map((p) => proj(cam, p[0], p[1], z1));
  c.beginPath();
  c.moveTo(t[0][0], t[0][1]); c.lineTo(t[1][0], t[1][1]); c.lineTo(t[2][0], t[2][1]); c.lineTo(t[3][0], t[3][1]);
  c.closePath();
  c.fillStyle = top;
  c.fill();
  if (edge) c.stroke();
}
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
    if (i === 0) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]);
  });
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

// ---------- blocking block ----------
function heightOf(b: Obstacle): number {
  switch (b.kind) {
    case 'ruin': return 58 + hash2(b.x, b.y) * 40;
    case 'hqblue': case 'hqred': return 78;
    case 'bunker': return 26;
    case 'crate': return b.w > 60 ? 34 : 28;
    case 'sandbag': return 15;
    default: return 40;
  }
}
interface BoxOpts { windows?: boolean; slit?: boolean; planks?: boolean; lightStrip?: string }
function drawBox(
  c: Ctx, cam: Cam, x: number, y: number, w: number, h: number, z0: number, z1: number,
  hue: number, nf: number, o: BoxOpts = {},
) {
  const k = cam.s * KZ;
  const range = z1 - z0;
  const x1 = x + w, y1 = y + h;
  const faces = [
    { ax: x, ay: y, bx: x1, by: y, nx: 0, ny: -1, fi: 0 },
    { ax: x1, ay: y, bx: x1, by: y1, nx: 1, ny: 0, fi: 1 },
    { ax: x1, ay: y1, bx: x, by: y1, nx: 0, ny: 1, fi: 2 },
    { ax: x, ay: y1, bx: x, by: y, nx: -1, ny: 0, fi: 3 },
  ];
  for (const f of faces) {
    const mx = (f.ax + f.bx) / 2, my = (f.ay + f.by) / 2;
    if (f.nx * (cam.x - mx) + f.ny * (cam.y - my) <= 0) continue;
    const a0 = proj(cam, f.ax, f.ay, z0), b0 = proj(cam, f.bx, f.by, z0);
    const a1 = proj(cam, f.ax, f.ay, z1), b1 = proj(cam, f.bx, f.by, z1);
    const sun = (f.nx * 0.76 + f.ny * 0.65) * (1 - nf * 0.85);
    const bright = (f.fi === 0 || f.fi === 3 ? 1.18 : 1) * (1 + 0.16 * sun);
    const gr = c.createLinearGradient((a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2, (a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2);
    gr.addColorStop(0, `hsl(${hue}, ${Math.round(20 - sun * 5)}%, ${Math.round(42 * bright * (1 - nf * 0.4))}%)`);
    gr.addColorStop(0.55, `hsl(${hue}, 16%, ${Math.round(28 * bright * (1 - nf * 0.38))}%)`);
    gr.addColorStop(1, `hsl(${hue}, 14%, ${Math.round(16 * bright * (1 - nf * 0.3))}%)`);
    c.beginPath();
    c.moveTo(a0[0], a0[1]); c.lineTo(b0[0], b0[1]); c.lineTo(b1[0], b1[1]); c.lineTo(a1[0], a1[1]);
    c.closePath();
    c.fillStyle = gr;
    c.fill();
    const L = Math.hypot(f.bx - f.ax, f.by - f.ay);
    const px = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
    if (px > 10 && o.windows) {
      const cols = clamp(Math.round(L / (LITE ? 46 : 26)), 1, LITE ? 5 : 11);
      const floors = clamp(Math.round(range / (LITE ? 26 : 16)), 1, LITE ? 4 : 8);
      const dux = (b0[0] - a0[0]) / cols, duy = (b0[1] - a0[1]) / cols;
      const fh = (range / floors) * k;
      const ww = 0.62, wh = 0.55;
      c.fillStyle = 'rgba(10,14,22,.85)';
      c.beginPath();
      for (let i = 0; i < cols; i++) {
        const u0 = i + (1 - ww) / 2, u1 = u0 + ww;
        const xa = a0[0] + dux * u0, ya = a0[1] + duy * u0;
        const xb = a0[0] + dux * u1, yb = a0[1] + duy * u1;
        for (let j = 0; j < floors; j++) {
          const hs = hash2(x + f.fi * 31 + i * 7, y + j * 13 + i);
          if (hs < 0.18) continue;/// broken window
          const zb = (j + (1 - wh) / 2) * fh, zt = zb + wh * fh;
          c.moveTo(xa, ya - zt); c.lineTo(xb, yb - zt); c.lineTo(xb, yb - zb); c.lineTo(xa, ya - zb);
          c.closePath();
        }
      }
      c.fill();
      if (nf > 0.25 && !LITE) {
        c.fillStyle = 'rgba(255,205,120,.9)';
        c.beginPath();
        for (let i = 0; i < cols; i++) {
          const u0 = i + (1 - ww) / 2, u1 = u0 + ww;
          const xa = a0[0] + dux * u0, ya = a0[1] + duy * u0;
          const xb = a0[0] + dux * u1, yb = a0[1] + duy * u1;
          for (let j = 0; j < floors; j++) {
            if (hash2(x + i * 3, y + j * 7 + f.fi) > 0.12 + nf * 0.18) continue;
            const zb = (j + (1 - wh) / 2) * fh, zt = zb + wh * fh;
            c.moveTo(xa, ya - zt); c.lineTo(xb, yb - zt); c.lineTo(xb, yb - zb); c.lineTo(xa, ya - zb);
            c.closePath();
          }
        }
        c.fill();
      }
    }
    if (o.slit && px > 12) {
      const zy = z0 + range * 0.55;
      const pA = proj(cam, f.ax + (f.bx - f.ax) * 0.12, f.ay + (f.by - f.ay) * 0.12, zy);
      const pB = proj(cam, f.ax + (f.bx - f.ax) * 0.88, f.ay + (f.by - f.ay) * 0.88, zy);
      c.strokeStyle = 'rgba(6,8,10,.9)';
      c.lineWidth = Math.max(2, 5 * cam.s);
      c.beginPath(); c.moveTo(pA[0], pA[1]); c.lineTo(pB[0], pB[1]); c.stroke();
    }
    if (o.planks && px > 10) {
      c.strokeStyle = 'rgba(40,24,10,.55)';
      c.lineWidth = Math.max(1, 2 * cam.s);
      const n = clamp(Math.round(range / 9), 2, 4);
      c.beginPath();
      for (let i = 1; i <= n; i++) {
        const zz = z0 + (range * i) / (n + 1);
        const pA = proj(cam, f.ax, f.ay, zz), pB = proj(cam, f.bx, f.by, zz);
        c.moveTo(pA[0], pA[1]); c.lineTo(pB[0], pB[1]);
      }
      c.stroke();
    }
    if (o.lightStrip) {
      const zy = z0 + range * 0.82;
      const pA = proj(cam, f.ax, f.ay, zy), pB = proj(cam, f.bx, f.by, zy);
      c.save();
      c.fillStyle = o.lightStrip;
      c.shadowColor = o.lightStrip;
      c.shadowBlur = 5 + 9 * nf;
      c.beginPath();
      c.moveTo(pA[0], pA[1]); c.lineTo(pB[0], pB[1]);
      c.lineTo(pB[0], pB[1] + 5 * cam.s); c.lineTo(pA[0], pA[1] + 5 * cam.s);
      c.closePath(); c.fill();
      c.restore();
    }
    c.strokeStyle = 'rgba(8,8,6,.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.lineTo(b1[0], b1[1]); c.lineTo(b0[0], b0[1]);
    c.closePath(); c.stroke();
  }
  // roof
  const r0 = proj(cam, x, y, z1), r1 = proj(cam, x1, y, z1), r2 = proj(cam, x1, y1, z1), r3 = proj(cam, x, y1, z1);
  c.beginPath();
  c.moveTo(r0[0], r0[1]); c.lineTo(r1[0], r1[1]); c.lineTo(r2[0], r2[1]); c.lineTo(r3[0], r3[1]);
  c.closePath();
  c.fillStyle = `hsl(${hue}, 15%, ${Math.round(38 * (1 - nf * 0.35))}%)`;
  c.fill();
  c.strokeStyle = 'rgba(8,8,6,.6)';
  c.lineWidth = 1.6;
  c.stroke();
  // Cracks on the roof of the ruins
  if (o.windows && w > 70) {
    c.strokeStyle = 'rgba(10,10,8,.5)';
    c.lineWidth = 1.4;
    const cxp = x + w / 2, cyp = y + h / 2;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = hash2(x + i, y) * TAU;
      const pA = proj(cam, cxp, cyp, z1 + 0.5);
      const pB = proj(cam, cxp + Math.cos(a) * w * 0.3, cyp + Math.sin(a) * h * 0.3, z1 + 0.5);
      c.moveTo(pA[0], pA[1]); c.lineTo(pB[0], pB[1]);
    }
    c.stroke();
  }
}
function drawObstacle(c: Ctx, cam: Cam, b: Obstacle, nf: number, t: number) {
  const hgt = heightOf(b);
  const x = b.x, y = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
  // shadow on the ground
  if (!LITE && nf < 0.9) {
    const sa = 0.3 * (1 - nf * 0.7);
    const dx = hgt * 0.32, dy = hgt * 0.4;
    const base = [[x, y], [x1, y], [x1, y1], [x, y1]];
    const sh = base.map(([px, py]) => proj(cam, px + dx, py + dy, 0));
    const sA = proj(cam, x + b.w / 2, y + b.h / 2, 0), sB = proj(cam, x + b.w / 2 + dx, y + b.h / 2 + dy, 0);
    const sg = c.createLinearGradient(sA[0], sA[1], sB[0], sB[1]);
    sg.addColorStop(0, `rgba(4,4,2,${sa * 1.1})`);
    sg.addColorStop(1, `rgba(4,4,2,${sa * 0.2})`);
    c.fillStyle = sg;
    c.beginPath();
    sh.forEach((p, i) => (i === 0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1])));
    c.closePath(); c.fill();
  }
  if (b.kind === 'tower') {
    // 4 legs + cross + cabin
    const cabZ0 = 62, cabZ1 = 96;
    const corners: [number, number][] = [[x + 4, y + 4], [x1 - 4, y + 4], [x1 - 4, y1 - 4], [x + 4, y1 - 4]];
    const tops: [number, number][] = [[x - 6, y - 6], [x1 + 6, y - 6], [x1 + 6, y1 + 6], [x - 6, y1 + 6]];
    c.strokeStyle = '#4a4132';
    c.lineWidth = Math.max(2, 4.5 * cam.s);
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const p0 = proj(cam, corners[i][0], corners[i][1], 0);
      const p1 = proj(cam, tops[i][0], tops[i][1], cabZ0);
      c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]);
    }
    c.stroke();
    c.lineWidth = Math.max(1.2, 2 * cam.s);
    c.strokeStyle = 'rgba(74,65,50,.8)';
    c.beginPath();
    for (const zz of [18, 40]) {
      const f0 = zz / cabZ0;
      const mid = corners.map((cn, i) => proj(cam, cn[0] + (tops[i][0] - cn[0]) * f0, cn[1] + (tops[i][1] - cn[1]) * f0, zz));
      c.moveTo(mid[0][0], mid[0][1]);
      for (let i = 1; i < 4; i++) c.lineTo(mid[i][0], mid[i][1]);
      c.closePath();
    }
    c.stroke();
    drawBox(c, cam, x - 9, y - 9, b.w + 18, b.h + 18, cabZ0, cabZ1, 90, nf, { windows: true });
    // tower roof
    prism(c, cam, x + b.w / 2, y + b.h / 2, 0, b.w * 0.62, b.h * 0.62, cabZ1, cabZ1 + 10, '#5a4a34', '#463a28', '#382e20', 'rgba(0,0,0,.5)');
    return;
  }
  if (b.kind === 'sandbag') {
    drawBox(c, cam, x, y, b.w, b.h, 0, hgt, 42, nf, {});
    // Sandbag mound: row of hemispheres along the front edge
    const n = Math.max(2, Math.round(Math.max(b.w, b.h) / 24));
    c.fillStyle = '#8a7a56';
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const wx = x + b.w * f, wy = y + b.h * f;
      const p = proj(cam, wx, wy, hgt * 0.8);
      c.beginPath();
      c.ellipse(p[0], p[1], 13 * cam.s, 7 * cam.s, 0, Math.PI, TAU);
      c.fill();
    }
    return;
  }
  const opts: BoxOpts =
    b.kind === 'ruin' ? { windows: true } :
    b.kind === 'hqblue' ? { windows: true, lightStrip: '#5aa8ff' } :
    b.kind === 'hqred' ? { windows: true, lightStrip: '#ff7a5e' } :
    b.kind === 'bunker' ? { slit: true } :
    b.kind === 'crate' ? { planks: true } : {};
  drawBox(c, cam, x, y, b.w, b.h, 0, hgt, b.hue, nf, opts);
  if (b.kind === 'hqblue' || b.kind === 'hqred') {
    const cx = x + b.w / 2, cy = y + b.h / 2;
    drawFlag(c, cam, cx, cy, hgt, hgt + 62, b.kind === 'hqblue' ? '#3d8bff' : '#ff5a3d', t, 1.5);
    const tp = proj(cam, cx, cy, hgt + 26);
    c.save();
    c.font = `900 ${Math.round(30 * cam.s)}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(6,8,6,.8)';
    const label = b.kind === 'hqblue' ? 'HQ XANH' : 'RED HQ';
    c.strokeText(label, tp[0], tp[1]);
    c.fillStyle = b.kind === 'hqblue' ? '#bfe0ff' : '#ffd2c2';
    c.shadowColor = b.kind === 'hqblue' ? '#3d8bff' : '#ff5a3d';
    c.shadowBlur = 12 + 8 * nf;
    c.fillText(label, tp[0], tp[1]);
    c.restore();
  }
}
function drawFlag(c: Ctx, cam: Cam, x: number, y: number, z0: number, z1: number, color: string, t: number, scaleF = 1) {
  const p0 = proj(cam, x, y, z0), p1 = proj(cam, x, y, z1);
  const s = cam.s * scaleF;
  c.strokeStyle = '#3a332a';
  c.lineWidth = Math.max(1.6, 3.4 * s);
  c.beginPath();
  c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]);
  c.stroke();
  const fl = 30 * s, fh = 17 * s;
  const w1 = Math.sin(t * 6 + x * 0.05) * 4 * s;
  const w2 = Math.sin(t * 6 + x * 0.05 + 1.4) * 6 * s;
  c.beginPath();
  c.moveTo(p1[0], p1[1]);
  c.lineTo(p1[0] + fl, p1[1] + fh * 0.28 + w1);
  c.lineTo(p1[0] + fl * 0.92, p1[1] + fh + w2);
  c.lineTo(p1[0], p1[1] + fh * 0.92);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,.4)';
  c.lineWidth = 1.2;
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath();
  c.arc(p1[0] + fl * 0.34, p1[1] + fh * 0.55 + w1 * 0.5, 3.4 * s, 0, TAU);
  c.fill();
}

// ---------- 3D tank ----------
function drawTank(c: Ctx, cam: Cam, tk: Tank, t: number, nf: number) {
  const blue = tk.team === 'blue';
  const hullTop = blue ? '#4d6f8f' : '#8f5546';
  const hullA = blue ? '#3c5a78' : '#734335';
  const hullB = blue ? '#2c435c' : '#573126';
  const turTop = blue ? '#5d82a6' : '#a16652';
  groundQuad(c, cam, tk.x, tk.y, tk.ang, TANK_R + 5, 19, 'rgba(0,0,0,.5)');
  const ca = Math.cos(tk.ang), sa = Math.sin(tk.ang);
  const pxn = -sa, pyn = ca;
  // chain
  for (const sgn of [-1, 1]) {
    prism(c, cam, tk.x + pxn * 13.5 * sgn, tk.y + pyn * 13.5 * sgn, tk.ang, 31, 5.2, 1, 13, '#22242a', '#171920', '#101218');
  }
  // close
  prism(c, cam, tk.x, tk.y, tk.ang, 31, 15, 8, 23, hullTop, hullA, hullB, 'rgba(0,0,0,.55)');
  // Camouflage streaks on the roof of the body
  c.save();
  c.globalAlpha = 0.5;
  for (let i = 0; i < 4; i++) {
    const ox = (hash2(tk.id * 9 + i, 3) - 0.5) * 34;
    const oy = (hash2(5, tk.id * 7 + i) - 0.5) * 18;
    const wp = proj(cam, tk.x + ox * ca - oy * sa, tk.y + ox * sa + oy * ca, 23.4);
    c.fillStyle = blue ? '#33506b' : '#6b3d2e';
    c.beginPath();
    c.ellipse(wp[0], wp[1], (5 + hash2(i, tk.id) * 6) * cam.s, (3 + hash2(i + 3, tk.id) * 3) * cam.s, tk.ang - cam.yaw, 0, TAU);
    c.fill();
  }
  c.restore();
  // front armor
  prism(c, cam, tk.x + ca * 27, tk.y + sa * 27, tk.ang, 6, 13, 10, 22, shade(hullTop, 0.12), hullA, hullB, 'rgba(0,0,0,.5)');
  // turret + barrel
  const tca = Math.cos(tk.turretAng), tsa = Math.sin(tk.turretAng);
  const tcx = tk.x - ca * 3, tcy = tk.y - sa * 3;
  prism(c, cam, tcx, tcy, tk.turretAng, 15, 11, 23, 34, turTop, shade(turTop, -0.25), shade(turTop, -0.45), 'rgba(0,0,0,.55)');
  prism(c, cam, tcx + tca * 30, tcy + tsa * 30, tk.turretAng, 19, 3.1, 28.5, 32, '#23262e', '#171920', '#101218');
  prism(c, cam, tcx - tca * 4, tcy - tsa * 4, tk.turretAng, 5.5, 4.5, 34, 37, shade(turTop, 0.18), shade(turTop, -0.2), shade(turTop, -0.4));
  // barrel flash
  if (tk.flashT > 0) {
    const tip = proj(cam, tcx + tca * 52, tcy + tsa * 52, 30);
    c.save();
    c.globalCompositeOperation = 'lighter';
    glow(c, tip[0], tip[1], 34 * cam.s, '255,190,90', 0.75);
    c.strokeStyle = '#ffdf9e';
    c.lineWidth = 3 * cam.s;
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = tk.turretAng + (i - 2) * 0.5;
      const e = proj(cam, tcx + tca * 52 + Math.cos(a) * 22, tcy + tsa * 52 + Math.sin(a) * 22, 30);
      c.beginPath(); c.moveTo(tip[0], tip[1]); c.lineTo(e[0], e[1]); c.stroke();
    }
    c.restore();
  }
  // smoke/fire when seriously damaged
  const hpk = tk.hp / tk.maxHp;
  if (hpk < 0.45 && !LITE) {
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.55 + i * 0.29 + tk.id) % 1;
      const sp = proj(cam, tcx + (hash2(i, tk.id + 2) - 0.5) * 22, tcy + (hash2(tk.id, i + 5) - 0.5) * 14, 36 + ph * 58);
      c.fillStyle = `rgba(90,88,92,${(1 - ph) * 0.32})`;
      c.beginPath();
      c.arc(sp[0], sp[1], (6 + ph * 17) * cam.s, 0, TAU);
      c.fill();
      if (hpk < 0.2) {
        const fp = proj(cam, tcx + (hash2(i + 2, tk.id) - 0.5) * 16, tcy, 30 + ph * 22);
        c.save();
        c.globalCompositeOperation = 'lighter';
        glow(c, fp[0], fp[1], (10 + ph * 10) * cam.s, '255,130,40', (1 - ph) * 0.5);
        c.restore();
      }
    }
  }
  // blood bar
  if (tk.hp < tk.maxHp) {
    const top = proj(cam, tk.x, tk.y, 52);
    const bw = 56 * cam.s;
    c.fillStyle = 'rgba(4,6,10,.82)';
    rr(c, top[0] - bw / 2, top[1] - 12, bw, 8, 4);
    c.fill();
    c.fillStyle = blue ? '#6ab8ff' : '#ff8a6a';
    rr(c, top[0] - bw / 2 + 1.5, top[1] - 10.5, (bw - 3) * clamp(hpk, 0, 1), 5, 2.5);
    c.fill();
  }
  void nf;
}

// ---------- billboard soldier ----------
function drawSoldier(c: Ctx, cam: Cam, sol: Soldier, t: number, nf: number) {
  const blue = sol.team === 'blue';
  const base = proj(cam, sol.x, sol.y, 0);
  c.fillStyle = 'rgba(0,0,0,.45)';
  c.beginPath();
  c.ellipse(base[0], base[1], 15 * cam.s, 6 * cam.s, 0, 0, TAU);
  c.fill();
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = blue ? 'rgba(70,160,255,.20)' : 'rgba(255,90,60,.20)';
  c.beginPath();
  c.ellipse(base[0], base[1], 24 * cam.s, 10 * cam.s, 0, 0, TAU);
  c.fill();
  c.restore();
  if (!sol.alive) {
    // lie down
    c.save();
    c.globalAlpha = clamp(sol.respawnT / 2, 0.25, 0.85);
    c.translate(base[0], base[1]);
    c.rotate(-0.5);
    c.fillStyle = blue ? '#2c4d75' : '#6e3226';
    rr(c, -14 * cam.s, -5 * cam.s, 28 * cam.s, 10 * cam.s, 5 * cam.s);
    c.fill();
    c.fillStyle = '#e8b98d';
    c.beginPath(); c.arc(13 * cam.s, 0, 5 * cam.s, 0, TAU); c.fill();
    c.restore();
    return;
  }
  const preset = ANIME_PRESETS.find((p) => p.id === 'pubg-soldier')!;
  const bc = preset.colors!;
  const outfit = sol.flashT > 0 && sol.isPlayer ? '#ffd166' : blue ? '#2f6fe0' : '#c1442e';
  const spec = {
    ...preset,
    id: `wz-${sol.team}-${sol.weaponIdx}-${sol.isPlayer ? 'p' : 'a'}`,
    colors: {
      ...bc,
      outfit,
      outfit2: blue ? '#1d2c52' : '#4a1a12',
      accent: blue ? '#7dd3fc' : '#ffb199',
      hair: '#20160e',
      hairDark: '#120d08',
      pants: blue ? '#24304d' : '#3d2436',
    },
  };
  const size = (sol.isPlayer ? 50 : 47) * cam.s;
  const facing = Math.cos(sol.ang - cam.yaw) >= 0 ? 'right' : 'left';
  const pose = sol.moveSpeed > 35 ? 'run' : 'idle';
  drawAnimeChar(c, spec, base[0], base[1], size, { pose, facing: facing as 'left' | 'right', t: t + sol.seed * 7, cache: false, weapon: sol.weaponIdx === 2 ? 'sniper' : 'rifle' });
  // iron helmet
  const headY = base[1] - size * 0.74;
  c.fillStyle = blue ? '#1e3a5f' : '#5f2418';
  c.beginPath();
  c.ellipse(base[0], headY + 2 * cam.s, size * 0.19, size * 0.13, 0, Math.PI, TAU);
  c.fill();
  c.fillRect(base[0] - size * 0.22, headY, size * 0.44, size * 0.05);
  c.strokeStyle = 'rgba(255,255,255,.25)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(base[0] - size * 0.13, headY - size * 0.07);
  c.lineTo(base[0] + size * 0.05, headY - size * 0.11);
  c.stroke();
  // gun in aiming direction
  const wlen = sol.weaponIdx === 2 ? 40 : sol.weaponIdx === 1 ? 24 : 32;
  const chest = proj(cam, sol.x, sol.y, 21);
  const grip = proj(cam, sol.x + Math.cos(sol.ang) * 11, sol.y + Math.sin(sol.ang) * 11, 21);
  const tip = proj(cam, sol.x + Math.cos(sol.ang) * (16 + wlen), sol.y + Math.sin(sol.ang) * (16 + wlen), 21);
  c.save();
  c.strokeStyle = sol.flashT > 0 ? '#f8fafc' : '#14181f';
  c.lineWidth = Math.max(2.2, 3.8 * cam.s);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(chest[0], chest[1]);
  c.lineTo(grip[0], grip[1]);
  c.lineTo(tip[0], tip[1]);
  c.stroke();
  if (sol.flashT > 0) {
    c.globalCompositeOperation = 'lighter';
    glow(c, tip[0], tip[1], 15 * cam.s, '255,214,120', 0.7);
  }
  c.restore();
  // player mark / enemy health bar
  if (sol.isPlayer) {
    const top = proj(cam, sol.x, sol.y, 58);
    const bob = Math.sin(t * 4.5) * 3 * cam.s;
    c.save();
    c.fillStyle = '#ffd166';
    c.shadowColor = '#ffbe3d';
    c.shadowBlur = 10;
    c.beginPath();
    c.moveTo(top[0], top[1] + 10 * cam.s + bob);
    c.lineTo(top[0] - 8 * cam.s, top[1] + bob);
    c.lineTo(top[0] + 8 * cam.s, top[1] + bob);
    c.closePath();
    c.fill();
    c.restore();
  } else if (!blue && sol.hp < sol.maxHp) {
    const top = proj(cam, sol.x, sol.y, 54);
    const bw = 36 * cam.s;
    c.fillStyle = 'rgba(4,6,10,.8)';
    rr(c, top[0] - bw / 2, top[1] - 8, bw, 6, 3);
    c.fill();
    c.fillStyle = '#ff6a55';
    rr(c, top[0] - bw / 2 + 1, top[1] - 7, (bw - 2) * clamp(sol.hp / sol.maxHp, 0, 1), 4, 2);
    c.fill();
  }
  void nf;
}

// ---------- capture point flag ----------
function drawPointFlag(c: Ctx, cam: Cam, s: WarState, idx: number, t: number, nf: number) {
  const pt = s.points[idx];
  const ownerCol = pt.owner === 'blue' ? '#3d8bff' : pt.owner === 'red' ? '#ff5a3d' : '#9a938a';
  drawFlag(c, cam, pt.x, pt.y, 0, 92, ownerCol, t + idx * 2, 1.15);
  const glowA = pt.owner ? 0.3 + 0.2 * nf : 0.12;
  const base = proj(cam, pt.x, pt.y, 0);
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, base[0], base[1] - 40 * cam.s, 70 * cam.s, pt.owner === 'blue' ? '80,160,255' : pt.owner === 'red' ? '255,110,80' : '220,210,180', glowA);
  c.restore();
  const tp = proj(cam, pt.x, pt.y, 108);
  c.save();
  c.font = `900 ${Math.round(30 * cam.s)}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 5;
  c.strokeStyle = 'rgba(6,8,6,.8)';
  c.strokeText(pt.id, tp[0], tp[1]);
  c.fillStyle = pt.owner === 'blue' ? '#bfe0ff' : pt.owner === 'red' ? '#ffd2c2' : '#f3ead2';
  c.fillText(pt.id, tp[0], tp[1]);
  c.restore();
}

// ---------- panorama ----------
function groundPlane(c: Ctx, cam: Cam, ground: HTMLCanvasElement, t: number, nf: number) {
  const hz = skyRgb(nf);
  const grad = c.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `rgb(${hz[0]},${hz[1]},${hz[2]})`);
  grad.addColorStop(0.45, `rgb(${Math.round(hz[0] * 0.82)},${Math.round(hz[1] * 0.82)},${Math.round(hz[2] * 0.85)})`);
  grad.addColorStop(1, '#3a362b');
  c.fillStyle = grad;
  c.fillRect(-40, -40, W + 80, H + 80);
  // sun/dust moon
  let da = 2.1 - cam.yaw;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  if (Math.abs(da) < 1.3) {
    const cx = W / 2 + Math.sin(da) * 820;
    const cy = Math.max(cam.gy * 0.24, 90);
    const disc: RGB = nf < 0.5 ? mixRgb([255, 238, 190], [255, 150, 90], nf * 2) : mixRgb([255, 150, 90], [216, 228, 255], (nf - 0.5) * 2);
    const rad = nf < 0.5 ? 36 : 24;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const hg = c.createRadialGradient(cx, cy, 4, cx, cy, 240);
    hg.addColorStop(0, `rgba(${disc[0]},${disc[1]},${disc[2]},0.4)`);
    hg.addColorStop(1, `rgba(${disc[0]},${disc[1]},${disc[2]},0)`);
    c.fillStyle = hg;
    c.beginPath(); c.arc(cx, cy, 240, 0, TAU); c.fill();
    c.restore();
    c.save();
    c.globalAlpha = 0.9;
    c.fillStyle = `rgb(${disc[0]},${disc[1]},${disc[2]})`;
    c.shadowColor = `rgba(${disc[0]},${disc[1]},${disc[2]},.95)`;
    c.shadowBlur = 30;
    c.beginPath(); c.arc(cx, cy, rad, 0, TAU); c.fill();
    c.restore();
  }
  const pts = [screenToWorld(cam, -20, -20), screenToWorld(cam, W + 20, -20), screenToWorld(cam, W + 20, H + 20), screenToWorld(cam, -20, H + 20)];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  x0 = clamp(Math.floor(x0), 0, WORLD - 1); y0 = clamp(Math.floor(y0), 0, WORLD - 1);
  x1 = clamp(Math.ceil(x1), 1, WORLD); y1 = clamp(Math.ceil(y1), 1, WORLD);
  if (x1 <= x0 || y1 <= y0) return;
  withGround(c, cam, () => {
    c.fillStyle = '#453f31';
    c.fillRect(-1600, -1600, WORLD + 3200, WORLD + 3200);
    c.drawImage(ground, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  });
  // horizon mist
  const farH = Math.max(cam.gy * 0.95, 150);
  const far = c.createLinearGradient(0, 0, 0, farH);
  far.addColorStop(0, `rgba(${hz[0]},${hz[1]},${hz[2]},${0.8 - nf * 0.15})`);
  far.addColorStop(0.45, `rgba(${hz[0]},${hz[1]},${hz[2]},${0.3 - nf * 0.1})`);
  far.addColorStop(1, `rgba(${hz[0]},${hz[1]},${hz[2]},0)`);
  c.fillStyle = far;
  c.fillRect(0, 0, W, farH);
  void t;
}

const PICKUP_STYLE: Record<string, { emoji: string; col: string; rgb: string }> = {
  ammo: { emoji: '🧰', col: '#ffd166', rgb: '255,209,102' },
  medkit: { emoji: '➕', col: '#7dffb0', rgb: '125,255,176' },
  armor: { emoji: '🛡️', col: '#7dd3fc', rgb: '125,211,252' },
  repair: { emoji: '🔧', col: '#ffb199', rgb: '255,177,153' },
};

export function drawScene(
  c: Ctx, cam: Cam, t: number, nf: number, s: WarState, ground: HTMLCanvasElement,
  floats: FloatTxt[], parts: Particles, lite = false,
) {
  LITE = lite;
  groundPlane(c, cam, ground, t, nf);

  // dynamic ground layer: chain trail, capture ring, item halo
  withGround(c, cam, () => {
    for (const tk of s.tanks) {
      for (const tr of tk.trail) {
        c.save();
        c.globalAlpha = tr.a * 0.32;
        c.translate(tr.x, tr.y);
        c.rotate(tr.ang);
        c.fillStyle = '#241f16';
        c.fillRect(-9, -17, 18, 34);
        c.restore();
      }
    }
    for (const pt of s.points) {
      const col = pt.owner === 'blue' ? '90,170,255' : pt.owner === 'red' ? '255,110,80' : '240,230,200';
      const pulse = 0.75 + 0.25 * Math.sin(t * 3 + pt.x * 0.01);
      c.save();
      c.globalAlpha = 0.1 + 0.05 * nf;
      c.fillStyle = `rgba(${col},1)`;
      c.beginPath(); c.arc(pt.x, pt.y, CAPTURE_R, 0, TAU); c.fill();
      c.globalAlpha = 0.85 * pulse;
      c.strokeStyle = `rgba(${col},1)`;
      c.lineWidth = 4;
      c.setLineDash([26, 16]);
      c.lineDashOffset = -t * 40;
      c.beginPath(); c.arc(pt.x, pt.y, CAPTURE_R, 0, TAU); c.stroke();
      c.setLineDash([]);
      // Progress arc: green from above according to progress, red vice versa
      if (pt.progress !== 0) {
        c.lineWidth = 9;
        c.strokeStyle = pt.progress > 0 ? 'rgba(110,190,255,.95)' : 'rgba(255,120,90,.95)';
        c.beginPath();
        c.arc(pt.x, pt.y, CAPTURE_R - 12, -Math.PI / 2, -Math.PI / 2 + (Math.abs(pt.progress) / 100) * TAU * (pt.progress > 0 ? 1 : -1));
        c.stroke();
      }
      c.globalAlpha = 0.5;
      c.strokeStyle = 'rgba(255,250,230,.8)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(pt.x, pt.y, 30, 0, TAU); c.stroke();
      c.restore();
    }
    for (const pk of s.pickups) {
      if (!pk.active) continue;
      const st = PICKUP_STYLE[pk.kind];
      const pr = 30 + 6 * Math.sin(t * 4 + pk.id * 2);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(pk.x, pk.y, 2, pk.x, pk.y, pr + 14);
      g.addColorStop(0, `rgba(${st.rgb},0.4)`);
      g.addColorStop(1, `rgba(${st.rgb},0)`);
      c.fillStyle = g;
      c.beginPath(); c.arc(pk.x, pk.y, pr + 14, 0, TAU); c.fill();
      c.restore();
    }
  });

  // collect far actor → near
  const items: { k: number; f: () => void }[] = [];
  const fwdMax = cam.gy / (cam.s * KY) + 340 / cam.s;
  const fwdMin = -(H - cam.gy) / (cam.s * KY) - 160;
  const add = (x: number, y: number, bias: number, f: () => void) => {
    const fw = depthOf(cam, x, y);
    const r = -(x - cam.x) * Math.sin(cam.yaw) + (y - cam.y) * Math.cos(cam.yaw);
    if (fw < fwdMin - bias || fw > fwdMax + bias || Math.abs(r) > W / 2 / cam.s + bias + 120) return;
    items.push({ k: fw - bias, f });
  };
  for (const b of OBSTACLES) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const rad = Math.max(b.w, b.h) * 0.62 + (b.kind === 'tower' ? 60 : 0);
    const fw = depthOf(cam, cx, cy);
    if (fw < fwdMin - rad || fw > fwdMax + rad) continue;
    const r = -(cx - cam.x) * Math.sin(cam.yaw) + (cy - cam.y) * Math.cos(cam.yaw);
    if (Math.abs(r) > W / 2 / cam.s + rad + 120) continue;
    const near = fw - rad;
    const fade = near < 30 ? clamp(0.55 + (near + 60) / 180, 0.55, 1) : 1;
    items.push({
      k: fw - rad,
      f: () => {
        c.globalAlpha = fade;
        drawObstacle(c, cam, b, nf, t);
        c.globalAlpha = 1;
        // The barracks were seriously damaged: smoke
        if ((b.kind === 'hqblue' || b.kind === 'hqred') && !LITE) {
          const hp = b.kind === 'hqblue' ? s.hqHp.blue : s.hqHp.red;
          if (hp < HQ_HP * 0.5) {
            for (let i = 0; i < 3; i++) {
              const ph = (t * 0.4 + i * 0.33) % 1;
              const sp = proj(cam, cx + (hash2(i, cx) - 0.5) * 90, cy + (hash2(cy, i) - 0.5) * 120, 80 + ph * 90);
              c.fillStyle = `rgba(80,78,84,${(1 - ph) * 0.3})`;
              c.beginPath(); c.arc(sp[0], sp[1], (10 + ph * 26) * cam.s, 0, TAU); c.fill();
            }
          }
        }
      },
    });
  }
  s.points.forEach((pt, i) => add(pt.x, pt.y, 12, () => drawPointFlag(c, cam, s, i, t, nf)));
  for (const pk of s.pickups) {
    if (!pk.active) continue;
    add(pk.x, pk.y, 8, () => {
      const st = PICKUP_STYLE[pk.kind];
      const bob = Math.sin(t * 3.4 + pk.id * 1.7) * 4 * cam.s;
      const p = proj(cam, pk.x, pk.y, 30);
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, p[0], p[1] + bob, 30 * cam.s, st.rgb, 0.5);
      c.restore();
      c.save();
      c.fillStyle = 'rgba(8,12,20,.85)';
      c.beginPath(); c.arc(p[0], p[1] + bob, 15 * cam.s, 0, TAU); c.fill();
      c.strokeStyle = st.col;
      c.lineWidth = 2;
      c.stroke();
      c.font = `${Math.round(17 * cam.s)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(st.emoji, p[0], p[1] + bob + 1);
      c.restore();
    });
  }
  for (const tk of s.tanks) {
    if (!tk.alive || !tk.deployed) continue;
    add(tk.x, tk.y, TANK_R + 6, () => drawTank(c, cam, tk, t, nf));
  }
  for (const sol of s.soldiers) {
    if (sol.tankId !== null && sol.alive) continue;
    add(sol.x, sol.y, 14, () => drawSoldier(c, cam, sol, t, nf));
  }
  items.sort((a, b) => b.k - a.k);
  for (const it of items) {
    c.save();
    it.f();
    c.restore();
  }

  // aerial grenade + shadow
  for (const g of s.grenades) {
    const gp = proj(cam, g.x, g.y, g.z);
    const sh = proj(cam, g.x, g.y, 0);
    c.fillStyle = 'rgba(0,0,0,.4)';
    c.beginPath(); c.ellipse(sh[0], sh[1], 7 * cam.s, 3 * cam.s, 0, 0, TAU); c.fill();
    c.fillStyle = '#3d4a2e';
    c.beginPath(); c.arc(gp[0], gp[1], 5 * cam.s, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(180,220,140,.7)';
    c.lineWidth = 1.4;
    c.stroke();
  }

  // bullet
  for (const b of s.bullets) {
    const p1 = proj(cam, b.x, b.y, 16);
    const tx = b.x - b.vx * 0.022, ty = b.y - b.vy * 0.022;
    const p0 = proj(cam, tx, ty, 16);
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (b.kind === 'shell') {
      glow(c, p1[0], p1[1], 17 * cam.s, b.byPlayer ? '255,205,110' : '255,140,90', 0.85);
      c.strokeStyle = 'rgba(255,220,150,.9)';
      c.lineWidth = 3.4;
    } else {
      c.strokeStyle = b.byPlayer ? '#ffe680' : b.team === 'blue' ? '#a8dcff' : '#ffb08a';
      c.lineWidth = 2.4;
      c.shadowColor = c.strokeStyle as string;
      c.shadowBlur = 7;
    }
    c.beginPath();
    c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]);
    c.stroke();
    c.restore();
  }

  // particles (explosions, sparks, smoke...)
  for (const q of parts.ps) {
    const sp = proj(cam, q.x, q.y, 14 + (q.max - q.life) * 46);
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
    const sp = proj(cam, f.x, f.y, 56 + f.t * 44);
    c.save();
    c.globalAlpha = a;
    c.font = `900 ${f.size}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(5,6,4,.85)';
    c.strokeText(f.text, sp[0], sp[1]);
    c.fillStyle = f.color;
    c.fillText(f.text, sp[0], sp[1]);
    c.restore();
  }

  // Battlefield dust flies across the screen
  if (!LITE) {
    c.save();
    c.strokeStyle = 'rgba(214,196,150,0.13)';
    c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 0; i < 42; i++) {
      const h1 = hash2(i * 7 + 1, 11), h2 = hash2(i * 13 + 5, 3);
      const sp = 120 + h2 * 260;
      const xx = (((h1 * (W + 160) - t * sp) % (W + 160)) + W + 160) % (W + 160) - 80;
      const yy = h2 * H + Math.sin(t * 1.4 + i * 1.7) * 14;
      c.moveTo(xx, yy);
      c.lineTo(xx + 16 + h1 * 26, yy + 3);
    }
    c.stroke();
    c.restore();
  }
  void SOLDIER_R;
  void WEAPONS;
  void TANK_HP;
}

/** The camera pans slowly around square B for the menu background. */ 
export function orbitCam(t: number): Cam {
  const a = t * 0.07;
  return { x: 1200 + Math.cos(a) * 330, y: 1200 + Math.sin(a) * 330, yaw: a + Math.PI, s: 1.02, gy: H * 0.56 };
}
