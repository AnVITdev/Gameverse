// First view (captain’s perspective on the bow of the ship).
// Completely replace the old top-down projection: sky, horizon, sea surface, perspective,
// Island/horizon target, enemy ship in horizontal view, bow of player’s ship, weather.
import { Ctx, clamp, lerp, TAU } from '../../../../engine/core';
import { Env, IPAL, cstr, hash1, hash2, mixRGB, RGB } from './env';
import {
  HS, Enemy, Island, FishSpot, Projectile, FloatItem, GoodId,
  ENEMY_DEFS, ISLANDS, ISLAND_BY_ID, ROCKS, FISH_SPOTS, WHIRLPOOLS, GOOD_BY_ID, RELIC_BY_ID, hasRelic,
} from '../logic';
import { ATLAS_URL, FRAMES } from '../sprites';
import { NATURE_URL, NATURE_FRAMES } from '../../../../engine/nature3d';

const W = 1280, H = 720;
const FOCAL = 620;     /// focal length: horizontal FOV ~ 92°
const HORIZON = 322;   /// horizon
const EYE = 80;        /// Eye altitude (world units) above sea surface
const FONT = `'Be Vietnam Pro', system-ui, sans-serif`;

export interface FpPoint { x: number; y: number; k: number; d: number; fwd: number; ok: boolean; }

// Project a point on the sea surface (or `up` units higher) to the screen.
export function fpScreen(s: HS, x: number, y: number, up = 0): FpPoint {
  const dx = x - s.x, dy = y - s.y;
  const cos = Math.cos(s.heading), sin = Math.sin(s.heading);
  const fwd = dx * cos + dy * sin;
  const right = -dx * sin + dy * cos;
  const d = Math.hypot(dx, dy);
  if (fwd < 24) {
    // Behind / under the player’s feet: move to the bottom center of the screen so the braille is still readable.
    return { x: W / 2 + clamp(right * 3.2 + fwd * 0.6, -420, 420), y: H * 0.66, k: 0.4, d, fwd, ok: false };
  }
  const k = FOCAL / fwd;
  return { x: W / 2 + right * k, y: HORIZON + (EYE - up) * k, k, d, fwd, ok: true };
}

// ---------- Effect particle sprite repository (Kenney CC0 atlas) ----------
let atlasImg: HTMLImageElement | null = null;
let atlasOk = false;
const tintCache = new Map<string, HTMLCanvasElement>();
function ensureAtlas() {
  if (atlasImg || typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => { atlasOk = true; };
  img.src = ATLAS_URL;
  atlasImg = img;
  if (img.complete && img.naturalWidth > 0) atlasOk = true;
}
function tinted(frame: string, color: string): HTMLCanvasElement | null {
  if (!atlasOk || !atlasImg || typeof document === 'undefined') return null;
  const f = FRAMES[frame]; if (!f) return null;
  const key = `${frame}|${color}`;
  let c = tintCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = f[2]; c.height = f[3];
    const cc = c.getContext('2d'); if (!cc) return null;
    cc.drawImage(atlasImg, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
    cc.globalCompositeOperation = 'source-in';
    cc.fillStyle = color; cc.fillRect(0, 0, f[2], f[3]);
    tintCache.set(key, c);
  }
  return c;
}

// ---------- Realistic nature atlas (Poly Haven CC0: trees, ferns, bushes, rocks, cliffs) ----------
let natImg: HTMLImageElement | null = null;
let natOk = false;
function ensureNature() {
  if (natImg || typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => { natOk = true; };
  img.src = NATURE_URL;
  natImg = img;
  if (img.complete && img.naturalWidth > 0) natOk = true;
}
// Draw a realistic nature sprite, originating at (x, y) on the screen, h px high, blurred by `fog` (0..1).
function natFP(ctx: Ctx, name: string, h: number, x: number, y: number, flip: boolean, fog: number, sway = 0, alpha = 1): boolean {
  if (!natOk || !natImg) return false;
  const f = NATURE_FRAMES[name]; if (!f) return false;
  const w = h * (f[2] / f[3]);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alpha * clamp(1 - fog * 0.86, 0.12, 1);
  if (sway) ctx.rotate(sway);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(natImg, f[0], f[1], f[2], f[3], -w / 2, -h, w, h);
  ctx.restore();
  return true;
}

// ---------- Input data type ----------
export interface FpFx {
  x: number; y: number; fr: string; s0: number; s1: number; rot: number;
  life: number; max: number; a: number; add: boolean; tint?: string;
}
export interface FpPart { x: number; y: number; size: number; color: string; life: number; max: number; }
export interface FpBoom { x: number; y: number; t: number; max: number; r: number; color?: string; }

// Small explosive streak when the shell hits the target / runs out of range (only for drawing purposes, does not change the rules of the game)
interface Splash { x: number; y: number; born: number; r: number; }
let splashes: Splash[] = [];
let prevShots: { p: Projectile; x: number; y: number }[] = [];
let lastShotT = -1;
function trackSplashes(s: HS, t: number) {
  if (t < lastShotT) { splashes = []; prevShots = []; }
  lastShotT = t;
  const cur = new Set(s.projectiles);
  const lair = ISLAND_BY_ID.longvuong;
  for (const it of prevShots) {
    if (cur.has(it.p)) continue;
    // Near enemy ship / Kraken → loud explosion; The rest were missed into the sea → small bubbles
    let hit = false;
    for (const e of s.enemies) if (Math.hypot(e.x - it.x, e.y - it.y) < e.r + 46) { hit = true; break; }
    if (!hit && s.kraken && Math.hypot(lair.x - it.x, lair.y - it.y) < 120) hit = true;
    splashes.push({ x: it.x, y: it.y, born: t, r: hit ? 46 : 26 });
  }
  prevShots = s.projectiles.map((p) => ({ p, x: p.x, y: p.y }));
  if (splashes.length > 24) splashes.splice(0, splashes.length - 24);
  splashes = splashes.filter((sp) => t - sp.born < 0.42);
}
export interface FpOpts {
  reduce: boolean; lightning: number; windDir: number; shakeX: number; shakeY: number;
  showLabels: boolean; anchored: boolean; touch: boolean;
  fx: FpFx[]; parts: FpPart[]; booms: FpBoom[];
}

// ---------- Color & mist ----------
function hexRGB(h: string): RGB {
  const s = h.replace('#', '');
  const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hazeOf(env: Env): RGB { return mixRGB(mixRGB(env.mid, env.top, 0.45), env.light, 0.2); }
function fogAmt(env: Env, d: number): number {
  return clamp((d - 380) / 3000, 0, 1) * (0.6 + env.fog * 0.4 + env.rain * 0.1 + env.storm * 0.2);
}
function hz(c: RGB, fog: number, haze: RGB): RGB { return mixRGB(c, haze, clamp(fog, 0, 0.94)); }

// ---------- Sky ----------
function skyColors(env: Env): { zen: RGB; mid: RGB; hor: RGB } {
  const zen = mixRGB(env.top, [20, 52, 128], 0.42);
  const mid = mixRGB(zen, env.top, 0.6);
  const hor = hazeOf(env);
  return { zen, mid, hor };
}
function sunPos(env: Env): { x: number; y: number; rel: number } {
  const rel = (env.sunX - 0.5) * 1.7;
  const el = env.night
    ? lerp(0.1, 0.42, clamp((env.sunY - 0.12) / 0.12, 0, 1))
    : lerp(0.08, 0.42, clamp((env.sunY - 0.1) / 0.16, 0, 1));
  return { x: W / 2 + Math.tan(rel) * FOCAL, y: HORIZON - Math.tan(el) * FOCAL * 0.86, rel };
}

// Cumulonimbus clouds have many segments: dark bottom, bright top towards the sun, soft melting at the edge.
function drawCloudFP(ctx: Ctx, cx: number, cy: number, sc: number, env: Env, seed: number, alpha: number, reduce: boolean) {
  const night = env.night, stormy = env.storm > 0.5, rainy = env.rain > 0.4;
  const shadeBase: RGB = night ? [34, 46, 86] : stormy ? [56, 66, 92] : rainy ? [148, 166, 190] : [166, 184, 212];
  const litBase: RGB = night ? [102, 122, 174] : stormy ? [128, 140, 166] : [255, 252, 244];
  const shade = mixRGB(shadeBase, env.light, night ? 0.1 : 0.14 + env.golden * 0.3);
  const lit = mixRGB(litBase, env.light, night ? 0.2 : 0.32 + env.golden * 0.4);
  const sun = sunPos(env);
  const dir = sun.x < cx ? 1 : -1;
  const n = reduce ? 4 : 6;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) {
    const u = n <= 1 ? 0 : i / (n - 1) - 0.5;
    const r = sc * (0.38 + 0.28 * Math.sin((i + 1) * 1.9 + seed)) * (1 - Math.abs(u) * 0.52);
    const px = u * sc * 2.3 + (hash1(seed + i * 3.1) - 0.5) * sc * 0.22;
    const py = -r * 0.42 - (1 - Math.abs(u) * 1.4) * sc * 0.26 * hash1(seed + i * 1.3 + 2);
    const g = ctx.createRadialGradient(px + dir * r * 0.3, py - r * 0.42, r * 0.1, px, py, r * 1.08);
    g.addColorStop(0, cstr(lit, 0.95));
    g.addColorStop(0.5, cstr(mixRGB(lit, shade, 0.5), 0.92));
    g.addColorStop(0.86, cstr(shade, 0.82));
    g.addColorStop(1, cstr(shade, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, r * 1.08, 0, TAU); ctx.fill();
  }
  // The bottom of the cloud is flat, gradually darkening downwards
  const base = ctx.createLinearGradient(0, -sc * 0.16, 0, sc * 0.22);
  base.addColorStop(0, cstr(shade, 0.5));
  base.addColorStop(1, cstr(shade, 0));
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.ellipse(0, sc * 0.06, sc * 1.36, sc * 0.18, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSky(ctx: Ctx, env: Env, s: HS, t: number, reduce: boolean) {
  const { zen, mid, hor } = skyColors(env);
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 8);
  g.addColorStop(0, cstr(mixRGB(zen, [8, 20, 62], env.night ? 0.35 : 0.14)));
  g.addColorStop(0.38, cstr(zen));
  g.addColorStop(0.7, cstr(mid));
  g.addColorStop(0.9, cstr(mixRGB(mid, hor, 0.74)));
  g.addColorStop(1, cstr(hor));
  ctx.fillStyle = g;
  ctx.fillRect(-24, -24, W + 48, HORIZON + 34);

  const sa = env.night ? (1 - env.rain * 0.8) * (1 - env.fog * 0.9) * (1 - env.storm * 0.7) : 0;

  // Milky Way + night star (fixed in world direction, drifting when turning the ship’s bow)
  if (env.night && sa > 0.05) {
    if (!reduce) {
      ctx.save();
      ctx.translate(W / 2 - Math.sin(s.heading) * 170, 138);
      ctx.rotate(-0.42 + Math.sin(s.heading * 0.5) * 0.04);
      const bg = ctx.createLinearGradient(0, -96, 0, 96);
      bg.addColorStop(0, 'rgba(120,150,230,0)');
      bg.addColorStop(0.44, `rgba(148,176,246,${0.11 * sa})`);
      bg.addColorStop(0.55, `rgba(200,210,255,${0.16 * sa})`);
      bg.addColorStop(1, 'rgba(120,150,230,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, 0, 660, 94, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 110; i++) {
        const mx = (hash1(i * 3.7 + 1.1) - 0.5) * 1160;
        const my = (hash1(i * 7.9 + 2.3) - 0.5) * 160 * (1 - Math.abs(mx) / 720);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + hash1(i) * 1.1) + i));
        ctx.fillStyle = `rgba(216,228,255,${sa * tw * 0.55})`;
        ctx.beginPath(); ctx.arc(mx, my, 0.5 + hash1(i * 5.1) * 1.1, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    const n = reduce ? 36 : 96;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const az = hash1(i * 3.17 + 1.3) * TAU;
      let rel = az - s.heading;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(rel) > 0.95) continue;
      const el = 0.08 + hash1(i * 7.7 + 2.1) * 0.95;
      const sx = W / 2 + Math.tan(rel) * FOCAL;
      const sy = HORIZON - Math.tan(Math.min(1.0, el)) * FOCAL * 0.85;
      if (sy < -4) continue;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.6 + hash1(i) * 1.2) + i * 1.9));
      const sz = 0.6 + hash1(i * 5.3 + 7) * 1.5;
      const al = sa * tw * (0.5 + 0.5 * hash1(i * 2.1));
      ctx.fillStyle = `rgba(226,236,255,${al})`;
      ctx.beginPath(); ctx.arc(sx, sy, sz, 0, TAU); ctx.fill();
      // Bright stars have small halos
      if (!reduce && sz > 1.75) {
        ctx.strokeStyle = `rgba(214,230,255,${al * 0.55})`; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(sx - sz * 3, sy); ctx.lineTo(sx + sz * 3, sy); ctx.moveTo(sx, sy - sz * 3); ctx.lineTo(sx, sy + sz * 3); ctx.stroke();
      }
    }
    ctx.restore();
    // Meteors occasionally flash by
    if (!reduce && sa > 0.25) {
      const per = 11, ph = t / per, idx = Math.floor(ph), u = ph - idx;
      if (u < 0.085 && hash1(idx * 5.13 + 2.7) > 0.3) {
        const k = u / 0.085;
        const x0 = W * (0.15 + hash1(idx * 2.1 + 9) * 0.7), y0 = 26 + hash1(idx * 3.9) * 150;
        const len = 190 * (1 - Math.abs(k * 2 - 1));
        const al = Math.sin(k * Math.PI) * 0.85 * sa;
        const sg = ctx.createLinearGradient(x0, y0, x0 - len * 0.82, y0 + len * 0.38);
        sg.addColorStop(0, `rgba(255,255,255,${al})`);
        sg.addColorStop(1, 'rgba(170,205,255,0)');
        ctx.strokeStyle = sg; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - len * 0.82, y0 + len * 0.38); ctx.stroke();
      }
    }
  }

  // Sun/moon
  const sun = sunPos(env);
  if (sun.x > -160 && sun.x < W + 160) {
    const vis = 1 - env.storm * 0.7 - env.fog * 0.4 - env.rain * 0.35;
    if (vis > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r = env.night ? 23 : 26;
      const glow = ctx.createRadialGradient(sun.x, sun.y, r * 0.4, sun.x, sun.y, r * (env.night ? 8 : 9));
      glow.addColorStop(0, cstr(env.light, 0.4 * vis));
      glow.addColorStop(0.25, cstr(env.light, 0.17 * vis));
      glow.addColorStop(0.6, cstr(env.light, 0.05 * vis));
      glow.addColorStop(1, cstr(env.light, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(sun.x - r * 11, sun.y - r * 11, r * 22, r * 22);
      if (!env.night && env.golden > 0.25 && !reduce) {
        // golden hour halo
        const ring = ctx.createRadialGradient(sun.x, sun.y, r * 1.1, sun.x, sun.y, r * 3.6);
        ring.addColorStop(0, cstr(mixRGB(env.light, [255, 255, 255], 0.4), 0.28 * vis * env.golden));
        ring.addColorStop(1, cstr(env.light, 0));
        ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(sun.x, sun.y, r * 3.6, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = cstr(env.night ? [232, 236, 255] : mixRGB(env.light, [255, 255, 255], 0.55), 0.94 * vis);
      ctx.beginPath(); ctx.arc(sun.x, sun.y, r, 0, TAU); ctx.fill();
      if (env.night) {
        // A few faint dents on the bright part of the moon then carved out the darkness into a crescent moon
        ctx.fillStyle = 'rgba(150,160,196,.4)';
        for (const c of [[-0.3, -0.34, 0.2], [-0.12, 0.24, 0.15], [-0.46, 0.12, 0.11]]) {
          ctx.beginPath(); ctx.arc(sun.x + c[0] * r, sun.y + c[1] * r, c[2] * r, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = cstr(mixRGB(skyColors(env).zen, [4, 9, 26], 0.3), 0.92);
        ctx.beginPath(); ctx.arc(sun.x + r * 0.42, sun.y - r * 0.24, r * 0.86, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  // Thin clouds far from the horizon (background drifting slowly)
  const nFar = reduce ? 3 : 7;
  for (let i = 0; i < nFar; i++) {
    const sp = 3 + i * 0.9 + env.wind * 5;
    const cx = ((hash1(i * 5.7 + 2) * (W + 700) + t * sp) % (W + 700)) - 350;
    const cy = 92 + hash1(i * 3.3 + 8) * 140 + Math.sin(t * 0.1 + i) * 5;
    const rx = 180 + hash1(i * 6.1) * 200, ry = rx * (0.08 + hash1(i * 2.7) * 0.05);
    const col: RGB = env.night ? [76, 96, 150] : env.storm > 0.5 ? [70, 80, 104] : [250, 246, 238];
    const cc = mixRGB(col, env.light, env.night ? 0.15 : 0.28 + env.golden * 0.38);
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
    cg.addColorStop(0, cstr(cc, (0.2 + env.day * 0.13) * (1 - env.storm * 0.35)));
    cg.addColorStop(0.55, cstr(cc, 0.09));
    cg.addColorStop(1, cstr(cc, 0));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // Close cumulus clouds: many segments with dark bottom/light top
  const nCl = reduce ? 3 : 6;
  for (let i = 0; i < nCl; i++) {
    const sp = 7 + i * 2.2 + env.wind * 12;
    const cx = ((hash1(i * 3.7 + 1) * (W + 800) + t * sp) % (W + 800)) - 400;
    const cy = 56 + hash1(i * 8.1 + 3) * 156 + Math.sin(t * 0.12 + i) * 6;
    const sc = 44 + hash1(i * 5.3) * 54;
    drawCloudFP(ctx, cx, cy, sc, env, i * 4.3 + 1.7, 0.9 - env.fog * 0.35, reduce);
  }

  // Horizon fog
  const hg = ctx.createLinearGradient(0, HORIZON - 46, 0, HORIZON + 10);
  hg.addColorStop(0, cstr(hor, 0));
  hg.addColorStop(0.72, cstr(hor, 0.5 + env.fog * 0.3 + env.rain * 0.1));
  hg.addColorStop(1, cstr(hor, 0.9));
  ctx.fillStyle = hg;
  ctx.fillRect(-24, HORIZON - 46, W + 48, 58);
}

// ---------- Sea surface perspective ----------
function drawSea(ctx: Ctx, env: Env, t: number, reduce: boolean) {
  const { hor } = skyColors(env);
  const topC = mixRGB(env.mid, hor, 0.58);
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, cstr(topC));
  g.addColorStop(0.1, cstr(mixRGB(env.mid, hor, 0.22)));
  g.addColorStop(0.4, cstr(env.mid));
  g.addColorStop(0.72, cstr(mixRGB(env.mid, env.bot, 0.6)));
  g.addColorStop(1, cstr(env.bot));
  ctx.fillStyle = g;
  ctx.fillRect(-24, HORIZON, W + 48, H - HORIZON + 24);

  const waveA = (1 - env.storm * 0.3) * (1 - env.fog * 0.5);
  const sun = sunPos(env);
  const weatherA = (1 - env.storm * 0.6) * (1 - env.fog * 0.45) * (1 - env.rain * 0.25);

  // Sun/moon reflections on water (soft base)
  if (weatherA > 0.1 && sun.x > -300 && sun.x < W + 300) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const refl: RGB = env.night ? [150, 180, 255] : env.light;
    const colG = ctx.createLinearGradient(0, HORIZON, 0, H);
    colG.addColorStop(0, cstr(refl, (env.night ? 0.12 : 0.16 + env.golden * 0.12) * weatherA));
    colG.addColorStop(0.5, cstr(refl, 0.05 * weatherA));
    colG.addColorStop(1, cstr(refl, 0));
    ctx.fillStyle = colG;
    ctx.beginPath();
    ctx.moveTo(sun.x - 26, HORIZON);
    ctx.lineTo(sun.x + 26, HORIZON);
    ctx.lineTo(sun.x + 330, H);
    ctx.lineTo(sun.x - 330, H);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // The water is deep / bright with depth
  const nBand = reduce ? 5 : 12;
  for (let i = 0; i < nBand; i++) {
    const u = Math.pow((i + 0.6) / nBand, 1.6);
    const y = HORIZON + 14 + u * (H - HORIZON - 10);
    const bw = 150 + u * 560;
    const bx = W / 2 + Math.sin(i * 2.3 + t * 0.12) * (30 + u * 80) + (hash1(i * 3.7) - 0.5) * 240;
    const a = (0.05 + u * 0.1) * waveA;
    ctx.fillStyle = i % 2 === 0 ? `rgba(2,14,34,${a})` : cstr(mixRGB(env.mid, [255, 255, 255], 0.3), a * 0.65);
    ctx.beginPath(); ctx.ellipse(bx, y, bw, Math.max(2, 10 + u * 36), 0, 0, TAU); ctx.fill();
  }

  // Rows of waves according to depth (far is small, near is large): dark valley + bright peak
  const rows = reduce ? 8 : 15;
  const crestC: RGB = env.night ? [176, 206, 255] : [255, 255, 255];
  const troughC: RGB = mixRGB(env.bot, [2, 8, 24], 0.42);
  for (let r = 0; r < rows; r++) {
    const d = 150 * Math.pow(1.27, r);
    const y0 = HORIZON + (EYE * FOCAL) / d;
    if (y0 > H + 30) continue;
    const k = FOCAL / d;
    const amp = clamp(k * 4.2, 0.8, 16);
    const lw = clamp(k * 1.8, 0.5, 4.2);
    const near = clamp(1 - r / rows, 0, 1);
    const speed = 0.5 + env.wind * 0.5;
    const spread = 120 + d * 0.62;
    const cols = clamp(5 + Math.round(d / 150), 6, 22);
    ctx.save();
    ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      // b=0: valley shadow (dark), b=1/2: bright wave peak
      const dark = b === 0;
      ctx.strokeStyle = dark
        ? cstr(troughC, (0.1 + near * 0.16) * waveA)
        : cstr(crestC, (0.05 + near * 0.13) * (1 - (b - 1) * 0.4) * waveA);
      ctx.lineWidth = dark ? lw * 1.5 : lw * (1 - (b - 1) * 0.3);
      ctx.beginPath();
      for (let c = 0; c < cols; c++) {
        const rr = hash2(r * 3.1 + b * 7, c * 2.7 + 1.3);
        if ((c + r + b) % (dark ? 2 : 3) === 0) continue;
        const wx = Math.sin(t * speed * 0.6 + c * 1.9 + r * 1.1 + b) * spread * 0.14 + (rr - 0.5) * spread;
        const x = W / 2 + wx * 1.15;
        const yy = y0 + Math.sin(t * speed * 1.4 + c * 1.3 + r + b * 0.7) * amp + (dark ? amp * 1.5 : 0);
        const len = spread * (0.1 + rr * 0.14);
        ctx.moveTo(x - len, yy);
        ctx.quadraticCurveTo(x, yy - amp * (dark ? 0.7 : 1.2), x + len, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sparkling sun/moon reflections
  if (weatherA > 0.1 && sun.x > -260 && sun.x < W + 260) {
    const n = reduce ? 24 : 92;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const baseA = (env.night ? 0.17 : 0.22 + env.golden * 0.16 + env.day * 0.05) * weatherA;
    for (let i = 0; i < n; i++) {
      const a = hash1(i * 4.3 + 1), b = hash1(i * 9.7 + 3);
      const u = Math.pow(b, 1.5);
      const y = HORIZON + 3 + u * (H - HORIZON);
      const halfW = 22 + u * 330;
      const x = sun.x + (a - 0.5) * 2 * halfW + Math.sin(t * 0.7 + i * 1.7) * (5 + u * 28);
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * (1.1 + a * 1.5) + i * 2.3));
      const al = baseA * tw * (1 - u * 0.5);
      if (al < 0.012) continue;
      ctx.fillStyle = cstr(env.night ? [214, 228, 255] : env.light, Math.min(0.45, al));
      ctx.beginPath();
      ctx.ellipse(x, y, 6 + u * 38, 1.1 + u * 2.4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sparkling spots on the water surface & white foam when the wind is strong
  if (!reduce && weatherA > 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const nS = 30;
    for (let i = 0; i < nS; i++) {
      const a = hash2(i * 2.7 + 1, 4.1), b = hash1(i * 6.9 + 2);
      const u = Math.pow(b, 1.7);
      const cyc = Math.abs(Math.sin(t * (0.7 + a * 0.9) + i * 1.9));
      if (cyc < 0.55) continue;
      const x = a * W + Math.sin(t * 0.3 + i) * 20, y = HORIZON + 18 + u * (H - HORIZON - 30);
      const al = (cyc - 0.55) * (env.night ? 0.5 : 0.75) * waveA;
      ctx.fillStyle = cstr(env.night ? [190, 214, 255] : [255, 255, 255], al);
      ctx.beginPath(); ctx.ellipse(x, y, 3 + u * 14, 0.8 + u * 1.4, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  if (env.wind > 0.75 && !reduce) {
    const nCap = Math.round(14 + env.wind * 14);
    ctx.save();
    for (let i = 0; i < nCap; i++) {
      const cyc = (t * (0.35 + hash1(i * 2.3 + 5) * 0.35) + hash1(i * 4.7 + 1.2)) % 1;
      if (cyc > 0.45) continue;
      const u = hash1(i * 7.1 + 3);
      const x = hash2(i * 3.3 + 2, 1.1) * W, y = HORIZON + 22 + u * (H - HORIZON - 60);
      const w = (10 + u * 42) * Math.sin((cyc / 0.45) * Math.PI);
      ctx.strokeStyle = cstr(crestC, 0.26 * (1 - cyc / 0.45) * waveA);
      ctx.lineWidth = 1.4 + u * 2;
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 3 - u * 5, x + w, y); ctx.stroke();
    }
    ctx.restore();
  }
  // Soft horizon
  const hl = ctx.createLinearGradient(0, HORIZON - 2, 0, HORIZON + 4);
  hl.addColorStop(0, cstr(hor, 0));
  hl.addColorStop(0.5, cstr(mixRGB(hor, env.light, 0.35), 0.55 * weatherA + 0.15));
  hl.addColorStop(1, cstr(hor, 0));
  ctx.fillStyle = hl; ctx.fillRect(-24, HORIZON - 2, W + 48, 6);
}

// ---------- Island seen horizontally on the horizon ----------
function ridge(u: number, seed: number, kind: string): number {
  const dome = Math.pow(Math.max(0, 1 - u * u), 0.55);
  const b = 0.74 + 0.16 * Math.sin(u * 4.2 + seed * 1.7) + 0.09 * Math.sin(u * 9.3 - seed * 0.9) + 0.05 * Math.sin(u * 17 + seed);
  if (kind === 'volcano') return dome * (0.62 + 0.5 * Math.exp(-u * u * 9)) * b;
  if (kind === 'lair') return dome * (0.7 + 0.32 * Math.exp(-u * u * 6)) * b;
  return dome * b;
}

// Real nature on the island (Poly Haven CC0 atlas): mountains/cliffs after hills, real trees according to biome,
// ferns, bushes, grass, rocks. Returns false if the atlas is not ready to use backup drawings.
function drawIslandFloraFP(ctx: Ctx, isl: Island, idx: number, t: number, sx: number, sy: number, halfW: number, peakH: number, fog: number, seed: number, reduce: boolean): boolean {
  if (!natOk || peakH < 8 || halfW < 12) return false;
  const kind = isl.kind;
  // 1) Mountain/cliff behind the hill (draw trees first so they cover the base of the mountain)
  // Only old forests/ruins with rocky outcrops protruding from the hills (small, compact, not covering the hills);
  // Other biomes keep hills + trees/rocks separate so as not to destroy the color scheme.
  const peaks: Record<string, string[]> = { jungle: ['ph_mount', 'ph_cliff_a'], ruins: ['ph_mount'] };
  const pk = peaks[kind];
  if (pk && peakH > 22) {
    const n = reduce || kind === 'ruins' ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const u = (i === 0 ? -0.16 : 0.24) + (hash1(seed + i * 3.7) - 0.5) * 0.08;
      const uu = clamp(u, -0.9, 0.9);
      const baseY = sy - peakH * ridge(uu, seed, kind) * 0.86 + 2;
      const h = peakH * (0.3 + hash1(seed + i * 5.1) * 0.12);
      natFP(ctx, pk[i % pk.length], h, sx + u * halfW * 0.94, baseY, i === 1, fog, 0, 0.94);
    }
  }
  // 2) Trees, bushes, ferns, grass, rocks — gather and draw from the top of the hill (far) to the bottom of the hill (near)
  const ops: { y: number; draw: () => void }[] = [];
  const bare = kind === 'desert';
  const deadKind = kind === 'ice' || kind === 'volcano' || kind === 'lair' || kind === 'pirate' || kind === 'moon';
  const green = ['ph_tree_a', 'ph_tree_b', 'ph_tree_c', 'ph_tree_d'];
  const dead = ['common_dead', 'birch_dead', 'willow_dead'];
  const nTree = reduce ? 5 : kind === 'jungle' ? 16 : bare ? 5 : deadKind ? 6 : 11;
  for (let i = 0; i < nTree; i++) {
    const u = -0.74 + (i / Math.max(1, nTree - 1)) * 1.48 + (hash1(seed + i * 2.3) - 0.5) * 0.08;
    const uh = clamp(u, -0.95, 0.95);
    const r0 = Math.max(0, ridge(uh, seed, kind));
    const tx = sx + uh * halfW * 0.9;
    const ty = sy - peakH * r0 * (0.68 + hash1(seed + i * 4.7) * 0.16) + 1;
    let nm: string, sz: number;
    if (bare) {
      nm = 'ph_quiver';
      sz = clamp(peakH * (0.25 + hash1(seed + i * 1.3) * 0.1), 5, 140);
    } else if (deadKind) {
      if (kind === 'ice' && i % 2 === 0) continue;
      nm = dead[Math.floor(hash1(seed + i * 6.1) * dead.length) % dead.length];
      sz = clamp(peakH * (0.18 + hash1(seed + i * 1.9) * 0.08), 5, 140);
    } else {
      nm = green[Math.floor(hash1(seed + i * 7.3) * green.length) % green.length];
      if (kind === 'jungle' && i % 5 === 4) nm = 'ph_tree_d';
      sz = clamp(peakH * (kind === 'jungle' ? 0.29 : 0.25) * (0.82 + hash1(seed + i * 3.3) * 0.42), 5, 180);
    }
    const flip = hash1(seed + i * 9.1) > 0.5;
    const sw = Math.sin(t * 0.85 + seed + i * 1.7) * 0.016;
    // shadows cast by tree canopy on the hill (skewed towards the leeward side)
    const shW = sz * (bare ? 0.46 : 0.52);
    const shX = tx + shW * 0.34 * (hash1(seed * 1.7 + 0.3) > 0.5 ? 1 : -1);
    ops.push({
      y: ty - 0.8, draw: () => {
        ctx.save();
        ctx.fillStyle = `rgba(2,16,10,${(kind === 'ice' || kind === 'moon' ? 0.12 : 0.24) * (1 - fog * 0.7)})`;
        ctx.beginPath(); ctx.ellipse(shX, ty, shW, Math.max(1.2, sz * 0.11), 0, 0, TAU); ctx.fill();
        ctx.restore();
      },
    });
    ops.push({ y: ty, draw: () => { natFP(ctx, nm, sz, tx, ty, flip, fog, sw); } });
  }
  if (!bare && kind !== 'moon') {
    const coarse = kind === 'ice' || kind === 'volcano' || kind === 'lair' || kind === 'pirate';
    const nUnder = reduce ? 4 : coarse ? 7 : 12;
    const under = coarse ? ['ph_shrub_a', 'ph_shrub_b', 'ph_boulder'] : ['ph_fern_a', 'ph_fern_b', 'ph_shrub_a', 'ph_shrub_b', 'ph_fern_a'];
    for (let i = 0; i < nUnder; i++) {
      const uh = (hash1(seed + i * 8.7 + 4) * 2 - 1) * 0.74;
      const ux = sx + uh * halfW * 0.88;
      const uy = sy - peakH * (0.06 + hash1(seed + i * 5.9) * 0.26);
      const nm = under[Math.floor(hash1(seed + i * 4.3 + 1) * under.length) % under.length];
      const sz = clamp(peakH * (nm === 'ph_boulder' ? 0.12 : 0.14) * (0.85 + hash1(seed + i * 2.9) * 0.4), 3.5, 40);
      const flip = hash1(seed + i * 3.7) > 0.5;
      ops.push({ y: uy, draw: () => { natFP(ctx, nm, sz, ux, uy, flip, fog); } });
    }
    const gr = ['ph_grass_a', 'ph_grass_b', 'ph_grass_c'];
    const nG = reduce ? 4 : 19;
    for (let i = 0; i < nG; i++) {
      const uh = (hash1(seed + i * 11.3 + 2) * 2 - 1) * 0.84;
      const gx = sx + uh * halfW * 0.9;
      const gy = sy - peakH * (0.015 + hash1(seed + i * 3.9) * 0.16);
      const gh = clamp(peakH * (0.06 + hash1(seed + i * 2.1) * 0.06), 2.4, 20);
      const nm = gr[i % 3], flip = hash1(seed + i * 5.3 + 6) > 0.5;
      ops.push({ y: gy, draw: () => { natFP(ctx, nm, gh, gx, gy, flip, fog); } });
    }
    // Tiny wildflowers color the lawn (without destroying the biome tone)
    if (!reduce && (kind === 'port' || kind === 'reef' || kind === 'jungle' || kind === 'lighthouse')) {
      const fcols = kind === 'reef' ? ['#ffd0c4', '#ffe9a8', '#ff9c8a'] : ['#ffe08a', '#ffd0e0', '#fff4d0', '#ff9c8a'];
      for (let i = 0; i < 14; i++) {
        const uh = (hash1(seed + i * 13.7 + 5) * 2 - 1) * 0.8;
        const fx = sx + uh * halfW * 0.86;
        // Follow the actual hillside (ridge) so that the flowers grow on the grass, not floating on the sand
        const hr0 = Math.max(0, ridge(uh, seed, kind));
        const fy = sy - peakH * Math.max(0.045, hr0 * (0.12 + hash1(seed + i * 3.1 + 12) * 0.2));
        const fr = clamp(peakH * 0.015, 0.9, 2.3);
        ctx.save();
        ctx.globalAlpha = 0.72 * (1 - fog * 0.7);
        // slender flower stalks
        ctx.strokeStyle = 'rgba(24,62,26,.65)'; ctx.lineWidth = Math.max(0.8, fr * 0.5);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + (hash1(seed + i * 2.1) - 0.5) * fr, fy + fr * 2.1); ctx.stroke();
        ctx.fillStyle = fcols[i % fcols.length];
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // desert/moon: dry dust, logs, real rocks
    const nB = reduce ? 2 : 4;
    for (let i = 0; i < nB; i++) {
      const uh = (hash1(seed + i * 6.3 + 3) * 2 - 1) * 0.78;
      const bx = sx + uh * halfW * 0.86;
      const by = sy - peakH * (0.03 + hash1(seed + i * 4.9 + 2) * 0.18);
      const nm = i % 3 === 0 ? (kind === 'moon' ? 'ph_moonrock' : 'ph_boulder') : kind === 'moon' ? 'ph_moonrock' : i % 2 ? 'ph_shrub_b' : 'ph_trunk';
      const sz = clamp(peakH * (nm === 'ph_shrub_b' ? 0.12 : nm === 'ph_trunk' ? 0.09 : 0.14), 3.5, 32);
      const flip = hash1(seed + i * 3.1 + 8) > 0.5;
      ops.push({ y: by, draw: () => { natFP(ctx, nm, sz, bx, by, flip, fog); } });
    }
  }
  ops.sort((a, b) => a.y - b.y);
  for (const o of ops) o.draw();
  return true;
}

function drawIslandFP(ctx: Ctx, s: HS, isl: Island, idx: number, t: number, env: Env, p: FpPoint, showLabel: boolean, reduce: boolean) {
  const pal = IPAL[isl.kind] ?? IPAL.port;
  const halfW = isl.r * 1.18 * p.k;
  if (halfW < 2 || halfW > 4600) return;
  if (p.x + halfW < -80 || p.x - halfW > W + 80) return;
  const seed = idx * 7.13 + 1.7;
  const kind = isl.kind;
  const peakH = isl.r * (kind === 'volcano' ? 0.85 : kind === 'lair' ? 0.7 : 0.62) * p.k;
  const fog = fogAmt(env, p.d);
  const haze = hazeOf(env);
  const sx = p.x, sy = Math.min(p.y, H + 40);

  // 1) Multi-layered shallow water halo, reflective island shadow + ring of crashing foam
  ctx.save();
  ctx.globalAlpha = clamp(1 - fog * 0.7, 0, 1);
  ctx.fillStyle = pal.glow;
  ctx.beginPath(); ctx.ellipse(sx, sy, halfW * 1.18, Math.max(2, halfW * 0.17), 0, 0, TAU); ctx.fill();
  ctx.globalAlpha *= 0.5;
  ctx.beginPath(); ctx.ellipse(sx, sy, halfW * 1.34, Math.max(2.4, halfW * 0.22), 0, 0, TAU); ctx.fill();
  // island reflection on the water surface
  ctx.globalAlpha = clamp(0.26 - fog * 0.18, 0.04, 0.26);
  ctx.fillStyle = cstr(hz(hexRGB(pal.deep), fog, haze));
  ctx.beginPath(); ctx.ellipse(sx, sy + Math.max(2, peakH * 0.06), halfW * 0.86, Math.max(2, peakH * 0.13), 0, 0, TAU); ctx.fill();
  ctx.restore();
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + idx);
  const foamC = hz([255, 255, 255], fog, haze);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = cstr(foamC, 0.42 - pulse * 0.14);
  ctx.lineWidth = clamp(halfW * 0.018, 1, 5);
  ctx.beginPath(); ctx.ellipse(sx, sy, halfW * (1.04 + pulse * 0.03), Math.max(1.5, halfW * 0.1), 0, 0, TAU); ctx.stroke();
  if (halfW > 40 && !reduce) {
    const pulse2 = 0.5 + 0.5 * Math.sin(t * 1.4 + idx + 2.1);
    ctx.strokeStyle = cstr(foamC, 0.24);
    ctx.lineWidth = clamp(halfW * 0.012, 1, 3);
    ctx.beginPath(); ctx.ellipse(sx, sy, halfW * (0.9 - pulse2 * 0.03), Math.max(1.2, halfW * 0.075), 0, 0, TAU); ctx.stroke();
    // The foam and waves crackled along the shore in front
    const nF = 10;
    for (let i = 0; i < nF; i++) {
      const u = ((i + 0.5) / nF) * 2 - 1;
      const fx = sx + u * halfW * 0.9;
      const fy = sy + Math.sqrt(Math.max(0, 1 - u * u)) * Math.max(1.5, halfW * 0.095) + Math.sin(t * 1.8 + i * 1.7 + idx) * 1.2;
      const fl = 0.5 + 0.5 * Math.sin(t * 2.1 + i * 2.3 + idx);
      ctx.strokeStyle = cstr(foamC, 0.3 + fl * 0.35);
      ctx.lineWidth = clamp(halfW * 0.014, 1.2, 3.6);
      ctx.beginPath(); ctx.moveTo(fx - halfW * 0.045, fy); ctx.quadraticCurveTo(fx, fy + 2 + fl * 2, fx + halfW * 0.045, fy); ctx.stroke();
    }
  }
  ctx.restore();

  // 2) Silhouette hill (multi-layered, textured and illuminated by sunlight)
  const N = reduce ? 16 : 26;
  const pts: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = -1 + (i / N) * 2;
    pts.push(sx + u * halfW * 0.94, sy - peakH * Math.max(0, ridge(u, seed, kind)));
  }
  const topC = hz(mixRGB(hexRGB(pal.top), [255, 255, 225], 0.16), fog, haze);
  const deepC = hz(hexRGB(pal.deep), fog, haze);
  const cliffC = hz(hexRGB(pal.cliff), fog, haze);
  const sandC = hz(hexRGB(pal.sand), fog, haze);
  const sunlight = (env.night ? [150, 180, 255] : env.light) as RGB;
  const sunSide = sunPos(env).x >= sx ? 1 : -1;
  const hillPath = () => {
    ctx.beginPath();
    ctx.moveTo(sx - halfW * 0.96, sy);
    for (let i = 0; i <= N; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
    ctx.lineTo(sx + halfW * 0.96, sy);
    ctx.closePath();
  };

  // 2a) The hills in the distance (creating depth, fading in color with the mist)
  if (peakH > 10 && !reduce) {
    const backC = mixRGB(hz(mixRGB(hexRGB(pal.deep), hexRGB(pal.top), 0.35), fog, haze), haze, 0.28);
    const N2 = 20;
    ctx.beginPath();
    ctx.moveTo(sx - halfW * 0.86, sy);
    for (let i = 0; i <= N2; i++) {
      const u = -0.86 + (i / N2) * 1.72;
      const h = peakH * Math.max(0, ridge(u * 1.06 + 0.2, seed + 3.3, kind)) * 1.12;
      ctx.lineTo(sx + u * halfW, sy - h + peakH * 0.16);
    }
    ctx.lineTo(sx + halfW * 0.86, sy);
    ctx.closePath();
    ctx.fillStyle = cstr(backC, 0.92); ctx.fill();
  }

  // 2b) Main hill silhouette
  hillPath();
  const hg = ctx.createLinearGradient(0, sy - peakH, 0, sy);
  hg.addColorStop(0, cstr(topC));
  hg.addColorStop(0.55, cstr(mixRGB(topC, deepC, 0.55)));
  hg.addColorStop(1, cstr(deepC));
  ctx.fillStyle = hg; ctx.fill();

  // 2c) Sunlighting + vegetation pattern + ridge (clip in hill)
  ctx.save();
  hillPath(); ctx.clip();
  const lg = ctx.createLinearGradient(sunSide > 0 ? sx - halfW : sx + halfW, 0, sunSide > 0 ? sx + halfW * 0.1 : sx - halfW * 0.1, 0);
  lg.addColorStop(0, cstr(sunlight, 0));
  lg.addColorStop(1, cstr(sunlight, (env.night ? 0.06 : 0.13 + env.golden * 0.08) * (1 - fog * 0.6)));
  ctx.fillStyle = lg; ctx.fillRect(sx - halfW, sy - peakH - 4, halfW * 2, peakH + 8);
  const shg = ctx.createLinearGradient(sunSide > 0 ? sx + halfW * 0.1 : sx - halfW * 0.1, 0, sunSide > 0 ? sx + halfW : sx - halfW, 0);
  const shA = clamp(0.26 - fog * 0.16, 0.06, 0.26);
  shg.addColorStop(0, 'rgba(0,10,20,0)');
  shg.addColorStop(1, cstr(mixRGB(deepC, [0, 8, 18], 0.5), shA));
  ctx.fillStyle = shg; ctx.fillRect(sx - halfW, sy - peakH - 4, halfW * 2, peakH + 8);
  if (peakH > 12) {
    const nB = reduce ? 8 : (kind === 'ice' || kind === 'moon' ? 12 : 46);
    for (let i = 0; i < nB; i++) {
      const u = (hash1(seed + i * 2.7 + 11) * 2 - 1) * 0.88;
      const hh = Math.max(0, ridge(u, seed, kind));
      const v = 0.14 + hash1(seed + i * 5.3 + 3) * 0.7;
      const bx = sx + u * halfW * 0.9;
      const by = sy - peakH * hh * v;
      const br = clamp(peakH * (0.022 + hash1(seed + i * 3.9) * 0.03), 2, 22);
      const lit = hash1(seed + i * 7.1 + 5) > 0.45;
      // patches of vegetation spreading horizontally along the hillside (avoid the feeling of evenly rounded dots)
      ctx.fillStyle = lit
        ? cstr(mixRGB(topC, sunlight, env.night ? 0.1 : 0.2 + env.golden * 0.1), 0.17)
        : cstr(mixRGB(deepC, [0, 12, 20], 0.28), 0.16);
      ctx.beginPath();
      ctx.ellipse(bx, by, br * (2.1 + hash1(seed + i * 4.7 + 2) * 1.4), br * (0.55 + hash1(seed + i * 6.3) * 0.3), (hash1(seed + i * 8.1) - 0.5) * 0.22, 0, TAU);
      ctx.fill();
    }
    if (!reduce && (kind === 'volcano' || kind === 'lair' || kind === 'jungle' || kind === 'ruins')) {
      ctx.strokeStyle = cstr(mixRGB(deepC, [0, 10, 16], 0.4), 0.26);
      ctx.lineWidth = clamp(peakH * 0.02, 1, 3);
      for (let i = 0; i < 7; i++) {
        const u = (i - 3) / 3.6 + (hash1(seed + i * 4.1) - 0.5) * 0.16;
        const ux = sx + u * halfW * 0.6, uy = sy - peakH * Math.max(0, ridge(u, seed, kind)) * 0.86;
        ctx.beginPath(); ctx.moveTo(ux, uy);
        ctx.quadraticCurveTo(ux + u * halfW * 0.16, (uy + sy) / 2, ux + u * halfW * 0.24, sy - peakH * 0.08);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Bright outline on the hill ridge
  ctx.strokeStyle = cstr(hz(mixRGB(hexRGB(pal.top), [255, 255, 215], 0.5), fog, haze), 0.34);
  ctx.lineWidth = clamp(peakH * 0.035, 1, 3);
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { if (i === 0) ctx.moveTo(pts[i * 2], pts[i * 2 + 1]); else ctx.lineTo(pts[i * 2], pts[i * 2 + 1]); }
  ctx.stroke();

  // 3) Ripple cliffs + wet/dry gradient sand/ice, sand veins
  ctx.beginPath();
  const NC = 18;
  for (let i = 0; i <= NC; i++) {
    const u = -1 + (i / NC) * 2;
    const cx0 = sx + u * halfW * 0.97;
    const topY = sy - Math.sqrt(Math.max(0, 1 - u * u)) * peakH * 0.13 - Math.max(1.5, peakH * 0.035) * (0.7 + 0.5 * Math.sin(u * 9 + seed));
    if (i === 0) ctx.moveTo(cx0, topY); else ctx.lineTo(cx0, topY);
  }
  for (let i = NC; i >= 0; i--) {
    const u = -1 + (i / NC) * 2;
    ctx.lineTo(sx + u * halfW * 0.97, sy + 4 + Math.sqrt(Math.max(0, 1 - u * u)) * Math.max(2, peakH * 0.045));
  }
  ctx.closePath();
  const cg2 = ctx.createLinearGradient(0, sy - peakH * 0.16, 0, sy + peakH * 0.05);
  cg2.addColorStop(0, cstr(cliffC));
  cg2.addColorStop(0.55, cstr(mixRGB(cliffC, [20, 18, 20], 0.32)));
  cg2.addColorStop(1, cstr(mixRGB(cliffC, [10, 12, 16], 0.52)));
  ctx.fillStyle = cg2; ctx.fill();
  if (halfW > 50) {
    ctx.save();
    ctx.strokeStyle = cstr(mixRGB(cliffC, [0, 0, 0], 0.42), 0.45);
    ctx.lineWidth = clamp(halfW * 0.006, 1, 2.6);
    const nSt = reduce ? 6 : 16;
    for (let i = 0; i < nSt; i++) {
      const u = (hash1(seed + i * 3.3 + 21) * 2 - 1) * 0.88;
      const x0 = sx + u * halfW * 0.93;
      const arc = Math.sqrt(Math.max(0, 1 - u * u));
      const y1 = sy - arc * peakH * 0.11;
      const y2 = sy + arc * Math.max(1.5, peakH * 0.04);
      if (y2 - y1 < 1.5) continue;
      ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0 + (hash1(seed + i * 5.1) - 0.5) * 1.5, y2); ctx.stroke();
    }
    ctx.restore();
  }
  const sandRx = halfW * 0.93, sandRy = Math.max(1.4, peakH * 0.09 + 2);
  const sg = ctx.createLinearGradient(0, sy - sandRy, 0, sy + sandRy);
  sg.addColorStop(0, cstr(mixRGB(sandC, [255, 255, 240], env.night ? 0.08 : 0.2)));
  sg.addColorStop(0.55, cstr(sandC));
  sg.addColorStop(1, cstr(mixRGB(sandC, deepC, 0.34)));
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.ellipse(sx, sy + 1, sandRx, sandRy, 0, 0, TAU); ctx.fill();
  if (halfW > 46) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, sandRx, sandRy, 0, 0, TAU); ctx.clip();
    ctx.strokeStyle = cstr(mixRGB(deepC, [10, 26, 36], 0.4), 0.34);
    ctx.lineWidth = clamp(sandRy * 0.16, 1, 3);
    ctx.beginPath(); ctx.ellipse(sx, sy + 1 + sandRy * 0.72, sandRx * 0.99, sandRy * 0.6, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
    if (!reduce) {
      ctx.strokeStyle = cstr(mixRGB(sandC, [255, 250, 232], 0.45), 0.3);
      ctx.lineWidth = 1;
      const nT = 9;
      for (let i = 0; i < nT; i++) {
        const u = -0.78 + (i / (nT - 1)) * 1.56 + (hash1(seed + i * 2.1) - 0.5) * 0.05;
        const xs = sx + u * sandRx;
        const ys = sy + 1 - sandRy * 0.25 + hash1(seed + i * 4.7) * sandRy * 0.6;
        const lw = sandRx * (0.03 + hash1(seed + i * 3.1) * 0.05);
        ctx.beginPath(); ctx.moveTo(xs - lw, ys); ctx.quadraticCurveTo(xs, ys - 1.6, xs + lw, ys); ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const u = (hash1(seed + i * 6.3 + 9) * 2 - 1) * 0.82;
        const ys = sy + 1 + (hash1(seed + i * 2.9 + 4) * 0.5 + 0.3) * sandRy * (u * u < 0.8 ? 1 : 0.3);
        ctx.fillStyle = cstr(mixRGB(sandC, deepC, 0.3), 0.28);
        ctx.beginPath(); ctx.ellipse(sx + u * sandRx * 0.9, ys, sandRx * 0.03, Math.max(0.6, sandRy * 0.08), 0, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  // 4) Real nature (Poly Haven CC0) on the island; If the atlas has not finished loading, draw a backup tree silhouette
  const realFlora = drawIslandFloraFP(ctx, isl, idx, t, sx, sy, halfW, peakH, fog, seed, reduce);
  if (!realFlora && kind !== 'desert' && peakH > 10) {
    const nb = kind === 'jungle' ? 13 : kind === 'volcano' || kind === 'lair' ? 5 : 9;
    for (let i = 0; i < nb; i++) {
      const u = -0.76 + (i / Math.max(1, nb - 1)) * 1.52 + (hash1(seed + i * 2.3) - 0.5) * 0.07;
      const uh = Math.max(-0.98, Math.min(0.98, u));
      const ry0 = Math.max(0, ridge(uh, seed, kind));
      const px = sx + uh * halfW * 0.94, py0 = sy - peakH * ry0;
      const sz = clamp(peakH * (0.07 + hash1(i * 3.1 + seed) * 0.05), 1.2, 13);
      const treeC = kind === 'ice'
        ? hz([238, 249, 255], fog, haze)
        : hz(mixRGB(hexRGB(pal.top), kind === 'volcano' || kind === 'lair' ? [30, 20, 30] : [10, 46, 24], 0.55 + hash1(i * 4.7 + seed) * 0.2), fog, haze);
      ctx.fillStyle = cstr(treeC);
      if (kind === 'ice') {
        ctx.beginPath(); ctx.moveTo(px - sz * 0.6, py0 + 1); ctx.lineTo(px, py0 - sz * 1.5); ctx.lineTo(px + sz * 0.6, py0 + 1); ctx.closePath(); ctx.fill();
      } else {
        // The 3-zone canopy is layered to make it softer
        ctx.fillRect(px - sz * 0.14, py0 - sz * 0.9, sz * 0.28, sz * 0.9);
        ctx.beginPath(); ctx.arc(px - sz * 0.55, py0 - sz * 0.95, sz * 0.72, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(px + sz * 0.5, py0 - sz * 0.9, sz * 0.66, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(px, py0 - sz * 1.45, sz * 0.86, 0, TAU); ctx.fill();
      }
    }
  }

  // 5) Specialties of each biome
  const topAt = (u: number) => sy - peakH * Math.max(0, ridge(u, seed, kind));
  if (kind === 'volcano') {
    const pul = 0.6 + 0.4 * Math.sin(t * 2.1 + idx);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(sx, topAt(0), 1, sx, topAt(0), Math.max(14, peakH * 0.55));
    cg.addColorStop(0, `rgba(255,150,60,${0.6 * pul})`);
    cg.addColorStop(1, 'rgba(255,70,20,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(sx, topAt(0), Math.max(14, peakH * 0.55), 0, TAU); ctx.fill();
    ctx.restore();
    // streaks of flowing lava
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const x0 = sx + i * halfW * 0.08, y0 = topAt(0) + 2, y1 = sy - peakH * 0.18;
      ctx.strokeStyle = `rgba(255,120,44,${0.55 + 0.25 * pul})`;
      ctx.lineWidth = clamp(peakH * 0.05, 1.5, 5);
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + i * halfW * 0.06 + Math.sin(t * 1.2 + i) * 3, (y0 + y1) / 2, x0 + i * halfW * 0.1, y1);
      ctx.stroke();
    }
    // smoke
    for (let i = 0; i < 3; i++) {
      const ph = ((t * 0.18 + i / 3) % 1);
      const r = Math.max(10, peakH * (0.12 + ph * 0.3));
      ctx.fillStyle = `rgba(180,176,190,${0.28 * (1 - ph) * (1 - fog * 0.5)})`;
      ctx.beginPath(); ctx.arc(sx + Math.sin(ph * 4 + i) * 12 + ph * 30, topAt(0) - ph * peakH * 0.9, r, 0, TAU); ctx.fill();
    }
  } else if (kind === 'moon') {
    const pul = 0.6 + 0.4 * Math.sin(t * 1.8);
    for (let i = -2; i <= 2; i++) {
      const px = sx + i * halfW * 0.1, py0 = topAt(i * 0.12);
      const hh = Math.max(6, peakH * (0.3 - Math.abs(i) * 0.06));
      ctx.fillStyle = cstr(hz([214, 198, 255], fog, haze));
      ctx.beginPath(); ctx.moveTo(px, py0 - hh); ctx.lineTo(px + hh * 0.28, py0 + 2); ctx.lineTo(px - hh * 0.28, py0 + 2); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(sx, topAt(0) - peakH * 0.2, 1, sx, topAt(0) - peakH * 0.2, peakH * 0.6);
    cg.addColorStop(0, `rgba(190,160,255,${0.4 * pul})`); cg.addColorStop(1, 'rgba(160,120,255,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(sx, topAt(0) - peakH * 0.2, peakH * 0.6, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (kind === 'lair') {
    const pul = 0.55 + 0.45 * Math.sin(t * 1.6);
    for (let i = -3; i <= 3; i++) {
      const px = sx + i * halfW * 0.085, py0 = topAt(i * 0.1);
      const hh = Math.max(6, peakH * (0.34 - Math.abs(i) * 0.05));
      ctx.fillStyle = cstr(hz([46, 30, 74], fog, haze));
      ctx.beginPath(); ctx.moveTo(px, py0 - hh); ctx.lineTo(px + hh * 0.34, py0 + 2); ctx.lineTo(px - hh * 0.34, py0 + 2); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(sx, topAt(0) - peakH * 0.12, 1, sx, topAt(0) - peakH * 0.12, peakH * 0.7);
    cg.addColorStop(0, `rgba(170,90,255,${0.42 * pul})`); cg.addColorStop(1, 'rgba(120,40,220,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(sx, topAt(0) - peakH * 0.12, peakH * 0.7, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (kind === 'ruins') {
    for (let i = -2; i <= 2; i++) {
      const px = sx + i * halfW * 0.09, py0 = topAt(i * 0.14) + 2;
      const hh = Math.max(6, peakH * (0.24 - Math.abs(i) * 0.03));
      const cw = Math.max(2.5, halfW * 0.026);
      ctx.fillStyle = cstr(hz([216, 204, 176], fog, haze)); ctx.fillRect(px - cw, py0 - hh, cw * 2, hh);
      ctx.fillStyle = cstr(hz([162, 148, 118], fog, haze)); ctx.fillRect(px + cw * 0.4, py0 - hh, cw * 0.9, hh);
    }
  } else if (kind === 'ice') {
    for (let i = -2; i <= 2; i++) {
      const px = sx + i * halfW * 0.11, py0 = topAt(i * 0.12) + 1;
      const hh = Math.max(8, peakH * (0.34 - Math.abs(i) * 0.07));
      ctx.fillStyle = cstr(hz([246, 252, 255], fog, haze));
      ctx.beginPath(); ctx.moveTo(px, py0 - hh); ctx.lineTo(px + hh * 0.3, py0 + 2); ctx.lineTo(px - hh * 0.3, py0 + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = cstr(hz([176, 214, 240], fog, haze));
      ctx.beginPath(); ctx.moveTo(px, py0 - hh); ctx.lineTo(px + hh * 0.3, py0 + 2); ctx.lineTo(px + hh * 0.05, py0 + 2); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'pirate') {
    // black flagpole
    const fx = sx - halfW * 0.06, fy = topAt(-0.06);
    const fh = Math.max(14, peakH * 0.42);
    ctx.fillStyle = cstr(hz([74, 54, 40], fog, haze)); ctx.fillRect(fx - 1.2, fy - fh, 2.4, fh);
    const fl = Math.sin(t * 3) * 2;
    ctx.fillStyle = cstr(hz([26, 22, 30], fog, haze));
    ctx.beginPath(); ctx.moveTo(fx + 1.2, fy - fh); ctx.lineTo(fx + 1.2 + fh * 0.42, fy - fh + fh * 0.14 + fl * 0.4); ctx.lineTo(fx + 1.2, fy - fh + fh * 0.32); ctx.closePath(); ctx.fill();
  } else if (kind === 'desert' && !realFlora) {
    // small palm tree (backup when there is no real nature atlas)
    for (let i = -1; i <= 1; i++) {
      const px = sx + i * halfW * 0.18, py0 = topAt(i * 0.2) + 1;
      const hh = Math.max(8, peakH * 0.28);
      ctx.strokeStyle = cstr(hz([122, 92, 52], fog, haze)); ctx.lineWidth = Math.max(1.4, hh * 0.09);
      ctx.beginPath(); ctx.moveTo(px, py0); ctx.lineTo(px + i * 3, py0 - hh); ctx.stroke();
      ctx.fillStyle = cstr(hz([64, 122, 62], fog, haze));
      for (let q = -2; q <= 2; q++) {
        ctx.beginPath(); ctx.ellipse(px + q * hh * 0.2, py0 - hh - 1 + Math.abs(q) * 1.4, hh * 0.24, hh * 0.08, q * 0.32, 0, TAU); ctx.fill();
      }
    }
  }
  // Lighthouse (Cape Lighthouse)
  if (isl.id === 'haidang') {
    const lx = sx + halfW * 0.26, ly = topAt(0.26) + 2;
    const th = Math.max(22, peakH * 0.8), tw = clamp(th * 0.2, 3.5, 20);
    for (let i = 0; i < 5; i++) {
      const y0 = ly - th * ((i + 1) / 5), hh = th / 5;
      const w0 = tw * (1.15 - (i / 5) * 0.42);
      ctx.fillStyle = cstr(hz(i % 2 === 0 ? [236, 232, 222] : [198, 70, 60], fog, haze));
      ctx.fillRect(lx - w0, y0, w0 * 2, hh + 0.6);
    }
    const lampY = ly - th - 3;
    ctx.fillStyle = cstr(hz([255, 236, 170], fog, haze), env.lampA > 0.15 ? 1 : 0.85);
    ctx.beginPath(); ctx.arc(lx, lampY, Math.max(2, tw * 0.36), 0, TAU); ctx.fill();
    if (env.lampA > 0.15) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = Math.sin(t * 0.55 + idx) * 1.1;
      ctx.translate(lx, lampY); ctx.rotate(beam);
      const lg = ctx.createLinearGradient(0, 0, 1, 0);
      for (const dir of [-1, 1]) {
        const bl = Math.max(140, halfW * 1.4);
        const bg = ctx.createLinearGradient(0, 0, dir * bl, 0);
        bg.addColorStop(0, `rgba(255,236,170,${0.34 * env.lampA})`);
        bg.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dir * bl, -bl * 0.1); ctx.lineTo(dir * bl, bl * 0.1); ctx.closePath(); ctx.fill();
      }
      void lg;
      ctx.restore();
      const glow = ctx.createRadialGradient(lx, lampY, 1, lx, lampY, Math.max(18, tw * 5));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow.addColorStop(0, `rgba(255,240,190,${0.5 * env.lampA})`); glow.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, lampY, Math.max(18, tw * 5), 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  // Trading port: wharf with pillars & planks, tile-roof warehouse with night-lit windows, flags, cargo boxes
  if (isl.port) {
    const px0 = sx + halfW * 0.26, py0 = sy + 1;
    const dockH = Math.max(2.5, halfW * 0.035);
    const dockW = Math.max(16, halfW * 0.3);
    const dg = ctx.createLinearGradient(0, py0 - dockH, 0, py0 + 1);
    dg.addColorStop(0, cstr(hz([132, 94, 58], fog, haze)));
    dg.addColorStop(1, cstr(hz([72, 48, 28], fog, haze)));
    ctx.fillStyle = dg;
    ctx.fillRect(px0, py0 - dockH, dockW, dockH);
    if (halfW > 60) {
      ctx.strokeStyle = cstr(hz([54, 34, 18], fog, haze), 0.55);
      ctx.lineWidth = 1;
      const nPl = Math.max(3, Math.round(dockW / 9));
      for (let i = 1; i < nPl; i++) {
        const xx = px0 + (i / nPl) * dockW;
        ctx.beginPath(); ctx.moveTo(xx, py0 - dockH); ctx.lineTo(xx, py0); ctx.stroke();
      }
      const nPost = Math.max(2, Math.round(dockW / 34));
      for (let i = 0; i <= nPost; i++) {
        const xx = px0 + (i / nPost) * (dockW - 3);
        ctx.fillStyle = cstr(hz([86, 58, 34], fog, haze));
        ctx.fillRect(xx, py0 - dockH - Math.max(2, dockH * 0.8), Math.max(1.5, dockH * 0.45), dockH * 0.9);
      }
    }
    for (let i = 0; i < 3; i++) {
      const hw = Math.max(6, halfW * (0.09 - i * 0.015)), hh = Math.max(5, peakH * (0.24 - i * 0.04));
      const hx = px0 + i * hw * 1.85, hy = py0 - dockH - hh;
      const wallBase: RGB = i === 0 ? [226, 208, 172] : i === 1 ? [200, 160, 126] : [172, 182, 202];
      const wg = ctx.createLinearGradient(hx, 0, hx + hw, 0);
      wg.addColorStop(0, cstr(hz(mixRGB(wallBase, sunlight, 0.16), fog, haze)));
      wg.addColorStop(0.62, cstr(hz(wallBase, fog, haze)));
      wg.addColorStop(1, cstr(hz(mixRGB(wallBase, [26, 28, 44], 0.42), fog, haze)));
      ctx.fillStyle = wg;
      ctx.fillRect(hx, hy, hw, hh + 1);
      const roofBase: RGB = i === 1 ? [132, 78, 62] : [160, 82, 56];
      const rg = ctx.createLinearGradient(hx, hy - hh * 0.6, hx, hy);
      rg.addColorStop(0, cstr(hz(mixRGB(roofBase, sunlight, 0.22), fog, haze)));
      rg.addColorStop(1, cstr(hz(mixRGB(roofBase, [20, 12, 16], 0.35), fog, haze)));
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(hx - hw * 0.16, hy + 1); ctx.lineTo(hx + hw * 0.5, hy - hh * 0.58); ctx.lineTo(hx + hw * 1.16, hy + 1); ctx.closePath(); ctx.fill();
      if (i === 0 || i === 2) {
        const chx = hx + hw * (i === 0 ? 0.72 : 0.26);
        ctx.fillStyle = cstr(hz([118, 96, 86], fog, haze));
        ctx.fillRect(chx, hy - hh * 0.56, Math.max(1.6, hw * 0.14), hh * 0.26);
      }
      const winW = Math.max(1.6, hw * 0.24), winH = Math.max(1.8, hh * 0.28);
      const wx = hx + hw * 0.22, wy = hy + hh * 0.32;
      ctx.fillStyle = env.lampA > 0.2
        ? `rgba(255, ${Math.round(206 + 24 * env.lampA)}, 120, ${0.62 + 0.34 * env.lampA})`
        : cstr(hz([38, 56, 84], fog, haze), 0.8);
      ctx.fillRect(wx, wy, winW, winH);
      ctx.fillRect(hx + hw * 0.58, wy, winW, winH);
      if (env.lampA > 0.3 && halfW > 60) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gx = wx + winW, gy0 = wy + winH * 0.5, gr0 = Math.max(8, hw * 0.9);
        const gl = ctx.createRadialGradient(gx, gy0, 1, gx, gy0, gr0);
        gl.addColorStop(0, `rgba(255,208,120,${0.34 * env.lampA})`);
        gl.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(gx, gy0, gr0, 0, TAU); ctx.fill();
        const ry0 = py0 + 1, rw = Math.max(2, hw * 0.2), rh = Math.max(4, hh * 0.42);
        const rl = ctx.createLinearGradient(0, ry0, 0, ry0 + rh * 1.8);
        rl.addColorStop(0, `rgba(255,200,110,${0.34 * env.lampA})`);
        rl.addColorStop(1, 'rgba(255,170,70,0)');
        ctx.fillStyle = rl;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath(); ctx.ellipse(gx + k * rw * 1.5 + Math.sin(t * 1.6 + k) * 1.4, ry0 + rh * 0.8, rw * 0.7, rh * 0.8, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
    if (halfW > 70) {
      ctx.fillStyle = cstr(hz([120, 82, 48], fog, haze));
      ctx.fillRect(px0 + dockW * 0.48, py0 - dockH - Math.max(2.5, dockH * 0.9), Math.max(3, dockH * 0.8), Math.max(2.5, dockH * 0.9));
      ctx.fillStyle = cstr(hz([150, 106, 62], fog, haze));
      ctx.fillRect(px0 + dockW * 0.6, py0 - dockH - Math.max(2, dockH * 0.65), Math.max(2.4, dockH * 0.6), Math.max(2, dockH * 0.65));
    }
    const mx = px0 + Math.max(14, halfW * 0.36), my = py0 - dockH;
    const mh = Math.max(12, peakH * 0.34);
    ctx.strokeStyle = cstr(hz([86, 62, 42], fog, haze)); ctx.lineWidth = Math.max(1.4, mh * 0.07);
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - mh); ctx.stroke();
    const fl = Math.sin(t * 3.2 + idx) * 2;
    const fg2 = ctx.createLinearGradient(mx, my - mh, mx + mh * 0.4, my - mh + mh * 0.2);
    fg2.addColorStop(0, cstr(hz([232, 108, 84], fog, haze)));
    fg2.addColorStop(1, cstr(hz([176, 58, 54], fog, haze)));
    ctx.fillStyle = fg2;
    ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(mx + mh * 0.38, my - mh + mh * 0.12 + fl * 0.3); ctx.lineTo(mx, my - mh + mh * 0.27); ctx.closePath(); ctx.fill();
    if (env.lampA > 0.2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const lg2 = ctx.createRadialGradient(mx, my - mh, 1, mx, my - mh, Math.max(16, mh * 1.3));
      lg2.addColorStop(0, `rgba(255,214,128,${0.5 * env.lampA})`);
      lg2.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = lg2; ctx.beginPath(); ctx.arc(mx, my - mh, Math.max(16, mh * 1.3), 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffe6a8'; ctx.beginPath(); ctx.arc(mx, my - mh, Math.max(1.8, mh * 0.08), 0, TAU); ctx.fill();
    }
  }

  // 6) Unretrieved Artifact: glowing symbol floating on top
  if (isl.relic && !hasRelic(s, isl.relic)) {
    const rl = RELIC_BY_ID[isl.relic];
    const locked = isl.relic === 'pearl' && !s.night;
    if (rl && !locked) {
      const bob = Math.sin(t * 2.2 + idx) * 5;
      const iy = topAt(0) - Math.max(18, peakH * 0.22) - bob;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(sx, iy, 1, sx, iy, Math.max(16, peakH * 0.3));
      gg.addColorStop(0, 'rgba(255,224,130,.5)'); gg.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(sx, iy, Math.max(16, peakH * 0.3), 0, TAU); ctx.fill();
      ctx.restore();
      ctx.font = `${Math.round(clamp(peakH * 0.24, 12, 26))}px serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(rl.icon, sx, iy);
    }
  }

  // 7) Island name
  if (showLabel && p.d < 4200) {
    const la = clamp(1.2 - p.d / 3600, 0.25, 1);
    // Round font size to integer: Chromium rasterizes the glyph every time the font string changes (odd size changes continuously when the train is moving → FPS drops)
    const fs = Math.round(clamp(11 + p.k * 12, 12, 21));
    const discovered = !!s.discovered[isl.id];
    const ly = topAt(0) - Math.max(20, peakH * 0.2) - (isl.relic && !hasRelic(s, isl.relic) ? 22 : 4);
    ctx.save();
    ctx.globalAlpha = la;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${fs}px ${FONT}`;
    ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,10,20,.78)';
    const label = discovered ? isl.name : 'Uncharted island';
    ctx.strokeText(label, sx, ly);
    ctx.fillStyle = discovered ? '#fff7e0' : 'rgba(255,255,255,.55)';
    ctx.fillText(label, sx, ly);
    if (isl.port) {
      ctx.font = `600 ${Math.max(10, fs - 4)}px ${FONT}`;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,10,20,.7)';
      ctx.strokeText('⚓ Trade Port', sx, ly + fs + 2);
      ctx.fillStyle = 'rgba(180,240,255,.9)';
      ctx.fillText('⚓ Trade Port', sx, ly + fs + 2);
    }
    ctx.restore();
  }
}

// ---------- Reef / drift ice / lava rock ----------
function drawRockFP(ctx: Ctx, r: { x: number; y: number; r: number; kind: string }, t: number, env: Env, p: FpPoint) {
  const sz = r.r * p.k * 1.5;
  if (sz < 1.2 || sz > 2000) return;
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const bob = Math.sin(t * 1.4 + r.x * 0.02) * sz * 0.04;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // Foam foot kick
  ctx.strokeStyle = cstr(hz([255, 255, 255], fog, haze), 0.36);
  ctx.lineWidth = clamp(sz * 0.05, 1, 3.5);
  ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.95, Math.max(1.5, sz * 0.2), 0, 0, TAU); ctx.stroke();
  // True reef (Poly Haven boulder CC0) for normal waters; Drift ice/lava holds its own
  if (r.kind !== 'iceberg' && r.kind !== 'lava' && natFP(ctx, 'ph_boulder', sz * 1.9, 0, sz * 0.06, Math.floor(r.x) % 2 === 0, fog)) {
    ctx.restore(); return;
  }
  if (r.kind === 'iceberg') {
    ctx.fillStyle = cstr(hz([232, 246, 255], fog, haze));
    ctx.beginPath();
    ctx.moveTo(-sz * 0.75, 0); ctx.lineTo(-sz * 0.34, -sz * 0.62); ctx.lineTo(sz * 0.04, -sz * 0.95);
    ctx.lineTo(sz * 0.4, -sz * 0.48); ctx.lineTo(sz * 0.78, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cstr(hz([158, 204, 236], fog, haze));
    ctx.beginPath(); ctx.moveTo(sz * 0.04, -sz * 0.95); ctx.lineTo(sz * 0.4, -sz * 0.48); ctx.lineTo(sz * 0.78, 0); ctx.lineTo(sz * 0.04, 0); ctx.closePath(); ctx.fill();
  } else {
    const base = r.kind === 'lava' ? [58, 42, 50] : [104, 110, 124];
    ctx.fillStyle = cstr(hz(base as RGB, fog, haze));
    ctx.beginPath();
    ctx.moveTo(-sz * 0.8, 0); ctx.lineTo(-sz * 0.5, -sz * 0.55); ctx.lineTo(-sz * 0.05, -sz * 0.8);
    ctx.lineTo(sz * 0.45, -sz * 0.5); ctx.lineTo(sz * 0.82, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cstr(hz([150, 156, 172], fog, haze), 0.45);
    ctx.beginPath(); ctx.moveTo(-sz * 0.5, -sz * 0.55); ctx.lineTo(-sz * 0.05, -sz * 0.8); ctx.lineTo(0, -sz * 0.3); ctx.closePath(); ctx.fill();
    if (r.kind === 'lava') {
      const pul = 0.55 + 0.35 * Math.sin(t * 3.4 + r.y);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(0, -sz * 0.3, 1, 0, -sz * 0.3, sz * 1.1);
      lg.addColorStop(0, `rgba(255,140,60,${0.55 * pul})`); lg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, -sz * 0.3, sz * 1.1, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ---------- Ship viewed sideways ----------
function drawShipFP(ctx: Ctx, x: number, y: number, t: number, env: Env, p: FpPoint, kind: string, color: string, opts: { ghost?: boolean; heading?: number; rel?: number } = {}) {
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const L = (kind === 'captain' ? 132 : kind === 'frigate' || kind === 'hunter' ? 108 : kind === 'merchant' ? 104 : 90) * p.k;
  if (L < 3 || L > 1600) return;
  const bob = Math.sin(t * 1.7 + x * 0.021) * L * 0.034;
  const heel = Math.sin(t * 1.15 + x * 0.013) * 0.03 + clamp(opts.rel ?? 0, -1, 1) * 0.05;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(heel);
  // ball + bubbles under body
  ctx.fillStyle = 'rgba(2,14,28,.34)';
  ctx.beginPath(); ctx.ellipse(0, -L * 0.01, L * 0.62, Math.max(1.5, L * 0.09), 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = cstr(hz([255, 255, 255], fog, haze), 0.34);
  ctx.lineWidth = clamp(L * 0.022, 1, 3);
  ctx.beginPath(); ctx.ellipse(L * 0.05, -L * 0.01, L * (0.66 + Math.sin(t * 2.2 + x) * 0.03), Math.max(1.2, L * 0.09), 0, 0, TAU); ctx.stroke();

  if (opts.ghost) ctx.globalAlpha *= 0.72;
  const sailC = opts.ghost ? hz([146, 226, 222], fog, haze) : hz(kind === 'pirate' || kind === 'frigate' ? [206, 196, 178] : kind === 'captain' ? [120, 104, 150] : [240, 230, 204], fog, haze);
  const hullC = hz(opts.ghost ? [42, 82, 88] : [72, 46, 28], fog, haze);
  const hullD = hz(opts.ghost ? [24, 52, 60] : [40, 25, 15], fog, haze);
  const mastC = hz([70, 50, 34], fog, haze);

  // Hull
  const hy = -L * 0.2;
  const hg = ctx.createLinearGradient(0, hy, 0, 0);
  hg.addColorStop(0, cstr(hullC)); hg.addColorStop(1, cstr(hullD));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-L * 0.52, 0);
  ctx.quadraticCurveTo(-L * 0.56, hy * 0.55, -L * 0.4, hy);
  ctx.lineTo(L * 0.34, hy);
  ctx.quadraticCurveTo(L * 0.56, hy * 0.72, L * 0.58, 0);
  ctx.closePath(); ctx.fill();
  // Identification color band + high stern
  ctx.fillStyle = cstr(hz(hexRGB(color), fog, haze), 0.85);
  ctx.fillRect(-L * 0.5, hy + L * 0.02, L * 0.88, Math.max(1.2, L * 0.03));
  ctx.fillStyle = cstr(hullC);
  ctx.fillRect(-L * 0.5, hy - L * 0.14, L * 0.22, L * 0.15);
  ctx.fillStyle = cstr(hullD, 0.5);
  ctx.fillRect(-L * 0.5, hy - L * 0.02, L * 0.22, Math.max(1, L * 0.02));

  // Mast + sail
  const masts: { x: number; h: number; w: number }[] = kind === 'captain'
    ? [{ x: -0.2, h: 0.92, w: 0.3 }, { x: 0.08, h: 1.04, w: 0.34 }, { x: 0.32, h: 0.78, w: 0.24 }]
    : [{ x: -0.14, h: 0.9, w: 0.32 }, { x: 0.16, h: 0.78, w: 0.26 }];
  for (let mi = 0; mi < masts.length; mi++) {
    const m = masts[mi];
    const mx = m.x * L, top = -L * m.h, base = hy + L * 0.02;
    ctx.strokeStyle = cstr(mastC);
    ctx.lineWidth = Math.max(1.4, L * (m.h > 0.85 ? 0.035 : 0.028));
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx, base); ctx.lineTo(mx, top); ctx.stroke();
    // The sail swells with the wind
    const sw = L * m.w, sh = L * (m.h - 0.34) * 0.62;
    const bill = Math.sin(t * 1.8 + mi + x * 0.01) * sw * 0.05;
    const sailTop = top + L * 0.09;
    const sg = ctx.createLinearGradient(mx, sailTop, mx, sailTop + sh);
    sg.addColorStop(0, cstr(mixRGB(sailC, [255, 255, 255], 0.25)));
    sg.addColorStop(1, cstr(mixRGB(sailC, [30, 20, 10], 0.22)));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(mx - sw * 0.1, sailTop);
    ctx.quadraticCurveTo(mx + sw * 0.62 + bill, sailTop + sh * 0.35, mx + sw * 0.5 + bill, sailTop + sh);
    ctx.lineTo(mx - sw * 0.5, sailTop + sh);
    ctx.quadraticCurveTo(mx - sw * 0.56, sailTop + sh * 0.45, mx - sw * 0.1, sailTop);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = cstr(mixRGB(sailC, [20, 14, 8], 0.45), 0.5);
    ctx.lineWidth = Math.max(0.8, L * 0.012);
    ctx.stroke();
    // flag on top of the pole
    if (mi === masts.length - 1 || mi === 1) {
      const fl = Math.sin(t * 3.4 + mi) * sw * 0.06;
      ctx.fillStyle = cstr(hz(hexRGB(color), fog, haze));
      ctx.beginPath();
      ctx.moveTo(mx, top); ctx.lineTo(mx + L * 0.13, top + L * 0.03 + fl); ctx.lineTo(mx, top + L * 0.075);
      ctx.closePath(); ctx.fill();
    }
  }
  // lantern at night
  if (env.lampA > 0.15 && !opts.ghost) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const lx = L * 0.3, ly = hy - L * 0.06;
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(14, L * 0.5));
    lg.addColorStop(0, `rgba(255,206,120,${0.4 * env.lampA})`); lg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, Math.max(14, L * 0.5), 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (opts.ghost) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gg = ctx.createRadialGradient(p.x, p.y + bob - L * 0.3, 1, p.x, p.y + bob - L * 0.3, L * 0.8);
    gg.addColorStop(0, 'rgba(120,230,220,.18)'); gg.addColorStop(1, 'rgba(120,230,220,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y + bob - L * 0.3, L * 0.8, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawSharkFP(ctx: Ctx, t: number, env: Env, p: FpPoint, x: number) {
  const sz = 22 * p.k * 2.4;
  if (sz < 3) return;
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const bob = Math.sin(t * 2.4 + x * 0.03) * sz * 0.05;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.fillStyle = cstr(hz([88, 128, 164], fog, haze));
  ctx.beginPath(); ctx.moveTo(0, -sz * 0.9); ctx.quadraticCurveTo(sz * 0.16, -sz * 0.2, sz * 0.32, 0); ctx.lineTo(-sz * 0.32, 0); ctx.quadraticCurveTo(-sz * 0.1, -sz * 0.2, 0, -sz * 0.9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cstr(hz([255, 255, 255], fog, haze), 0.5); ctx.lineWidth = clamp(sz * 0.08, 1, 3);
  ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.9, Math.max(1, sz * 0.16), 0, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sz * 1.1, -sz * 0.3); ctx.moveTo(0, 0); ctx.lineTo(-sz * 1.1, -sz * 0.3); ctx.stroke();
  ctx.restore();
}

function drawTentacleFP(ctx: Ctx, t: number, env: Env, p: FpPoint, x: number) {
  const H0 = 66 * p.k * 2.2;
  if (H0 < 4) return;
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const bob = Math.sin(t * 2 + x * 0.02) * 4;
  const sw = Math.sin(t * 2.3 + x * 0.05) * 0.3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  for (let k = -1; k <= 1; k++) {
    const a = k * 0.38 + sw;
    ctx.strokeStyle = cstr(hz([102, 62, 172], fog, haze));
    ctx.lineWidth = Math.max(2, H0 * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(k * H0 * 0.16, 0);
    ctx.quadraticCurveTo(k * H0 * 0.4 + Math.sin(a) * H0 * 0.3, -H0 * 0.55, k * H0 * 0.5 + Math.sin(a * 1.4) * H0 * 0.5, -H0 * 0.95);
    ctx.stroke();
  }
  ctx.strokeStyle = cstr(hz([255, 255, 255], fog, haze), 0.34);
  ctx.lineWidth = clamp(H0 * 0.05, 1, 2.5);
  ctx.beginPath(); ctx.ellipse(0, 0, H0 * 0.6, Math.max(1, H0 * 0.14), 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawKrakenFP(ctx: Ctx, t: number, env: Env, p: FpPoint, hpPct: number, phase: number) {
  const sz = 150 * p.k;
  if (sz < 4 || sz > 2600) return;
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const bob = Math.sin(t * 1.2) * sz * 0.03;
  const glow = phase === 2 ? 1 : 0.65;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // body arch
  const body = hz([64, 36, 108], fog, haze);
  const bodyD = hz([30, 16, 56], fog, haze);
  const bg = ctx.createLinearGradient(0, -sz * 0.9, 0, 0);
  bg.addColorStop(0, cstr(body)); bg.addColorStop(1, cstr(bodyD));
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, -sz * 0.1, sz * 0.78, sz * 0.78, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = bg; ctx.fillRect(-sz * 0.78, -sz * 0.12, sz * 1.56, sz * 0.12);
  // glowing eyes
  for (const dx of [-0.3, 0.3]) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const ex = dx * sz, ey = -sz * 0.34;
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, Math.max(8, sz * 0.22));
    eg.addColorStop(0, `rgba(255,214,120,${0.9 * glow})`); eg.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, Math.max(8, sz * 0.22), 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = `rgba(255,236,170,${0.9})`;
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(1.5, sz * 0.045), 0, TAU); ctx.fill();
  }
  // tentacles
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = -1 + i * 0.33;
    const sw = Math.sin(t * (1.6 + (i % 2) * 0.6) + i * 1.3) * sz * 0.18;
    const reach = sz * (0.8 + (i % 3) * 0.22);
    ctx.strokeStyle = cstr(i % 2 ? body : bodyD);
    ctx.lineWidth = Math.max(2.5, sz * 0.13);
    ctx.beginPath();
    ctx.moveTo(a * sz * 0.5, -sz * 0.1);
    ctx.quadraticCurveTo(a * reach * 0.9 + sw, -sz * 0.55, a * reach * 1.15 + sw * 1.4, -sz * (0.95 + (i % 2) * 0.2));
    ctx.stroke();
  }
  // foot wave foam
  ctx.strokeStyle = cstr(hz([230, 220, 255], fog, haze), 0.4);
  ctx.lineWidth = clamp(sz * 0.03, 1, 3.5);
  ctx.beginPath(); ctx.ellipse(0, 0, sz * 1.25, Math.max(2, sz * 0.18), 0, 0, TAU); ctx.stroke();
  ctx.restore();
  // blood bar
  const bw = clamp(sz * 1.1, 60, 160), bh = 7;
  const bx = p.x - bw / 2, by = p.y - sz * 1.35 - 14;
  ctx.save();
  rrS(ctx, bx, by, bw, bh, 3.5); ctx.fillStyle = 'rgba(6,10,20,.78)'; ctx.fill();
  if (hpPct > 0) { rrS(ctx, bx + 1, by + 1, (bw - 2) * hpPct, bh - 2, 3); ctx.fillStyle = hpPct > 0.5 ? '#c58cff' : hpPct > 0.25 ? '#ffd166' : '#ff6b7a'; ctx.fill(); }
  ctx.font = `800 12px ${FONT}`; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,8,18,.82)';
  ctx.strokeText('🐙 Kraken', p.x, by - 5);
  ctx.fillStyle = '#f0dcff'; ctx.fillText('🐙 Kraken', p.x, by - 5);
  ctx.restore();
}
function rrS(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr0 = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr0, y);
  ctx.lineTo(x + w - rr0, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr0);
  ctx.lineTo(x + w, y + h - rr0); ctx.quadraticCurveTo(x + w, y + h, x + w - rr0, y + h);
  ctx.lineTo(x + rr0, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr0);
  ctx.lineTo(x, y + rr0); ctx.quadraticCurveTo(x, y, x + rr0, y);
  ctx.closePath();
}

// ---------- Fishing spot, treasure, floating items, whirlpool ----------
function drawSpotFP(ctx: Ctx, sp: FishSpot, t: number, env: Env, p: FpPoint, active: boolean, showLabel: boolean) {
  const sz = 34 * p.k;
  if (sz < 1.5) return;
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const sy = p.y;
  const bob = Math.sin(t * 2.2 + sp.x * 0.02) * sz * 0.08;
  // water ripple
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.5 + i * 0.5 + sp.x * 0.01) % 1;
    ctx.strokeStyle = cstr(hz([220, 248, 255], fog, haze), (0.45 - ph * 0.35) * (active ? 1.3 : 1));
    ctx.lineWidth = clamp(sz * 0.07, 1, 2.5);
    ctx.beginPath(); ctx.ellipse(p.x, sy, sz * (0.6 + ph * 0.9), Math.max(1, sz * (0.16 + ph * 0.2)), 0, 0, TAU); ctx.stroke();
  }
  // float
  const bx = p.x, by = sy - sz * 0.16 + bob;
  ctx.fillStyle = cstr(hz([226, 70, 62], fog, haze));
  ctx.beginPath(); ctx.arc(bx, by, Math.max(1.6, sz * 0.16), 0, TAU); ctx.fill();
  ctx.fillStyle = cstr(hz([255, 255, 255], fog, haze));
  ctx.beginPath(); ctx.arc(bx, by + Math.max(0.8, sz * 0.05), Math.max(1, sz * 0.08), 0, TAU); ctx.fill();
  // jumping fish
  if (sz > 6) {
    const jump = Math.abs(Math.sin(t * 1.3 + sp.y * 0.01));
    const jx = p.x + Math.sin(t * 0.8 + sp.x) * sz * 0.5, jy = sy - Math.max(1, sz * 0.28) - jump * sz * 0.35;
    ctx.fillStyle = cstr(hz([240, 244, 250], fog, haze), 0.6);
    ctx.beginPath(); ctx.ellipse(jx, jy, Math.max(1.2, sz * 0.12), Math.max(0.6, sz * 0.05), -0.6, 0, TAU); ctx.fill();
  }
  if (showLabel && p.d < 1400 && sz > 4) {
    const la = clamp(1.3 - p.d / 1300, 0.2, 1);
    ctx.globalAlpha = la;
    ctx.font = `700 ${Math.round(clamp(10 + p.k * 6, 11, 17))}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(4,10,20,.75)';
    const label = `🎣 ${sp.name}`;
    ctx.strokeText(label, p.x, by - Math.max(10, sz * 0.34) - 4);
    ctx.fillStyle = active ? '#ffe8a3' : 'rgba(214,244,255,.92)';
    ctx.fillText(label, p.x, by - Math.max(10, sz * 0.34) - 4);
  }
  ctx.restore();
}

function drawChestFP(ctx: Ctx, c: { x: number; y: number }, t: number, env: Env, p: FpPoint) {
  const sz = 26 * p.k;
  if (sz < 1.5) return;
  const pulse = 0.7 + 0.3 * Math.sin(t * 3 + c.x);
  ctx.save();
  ctx.strokeStyle = `rgba(255,215,110,${0.4 * pulse})`;
  ctx.lineWidth = clamp(sz * 0.07, 1, 2.5);
  ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 10;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, sz * (0.75 + pulse * 0.1), Math.max(1.2, sz * (0.2 + pulse * 0.03)), 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  const bob = Math.sin(t * 2.4 + c.x) * Math.max(1, sz * 0.08);
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 12;
  ctx.font = `${Math.round(clamp(sz * 0.9, 12, 26))}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🗺️', p.x, p.y - Math.max(8, sz * 0.5) - bob);
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawFloatFP(ctx: Ctx, f: FloatItem, t: number, env: Env, p: FpPoint) {
  const sz = 26 * p.k;
  if (sz < 1.2) return;
  const fog = fogAmt(env, p.d), haze = hazeOf(env);
  const bob = Math.sin(t * 2 + f.phase) * Math.max(0.8, sz * 0.08);
  ctx.save();
  ctx.strokeStyle = cstr(hz([255, 255, 255], fog, haze), 0.4);
  ctx.lineWidth = clamp(sz * 0.07, 1, 2.2);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, sz * 0.62, Math.max(1, sz * 0.16), 0, 0, TAU); ctx.stroke();
  ctx.font = `${Math.round(clamp(sz * 0.85, 10, 22))}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ic = f.kind === 'wood' ? '🪵' : f.kind === 'gold' ? '🪙' : f.kind === 'food' ? '🍞' : GOOD_BY_ID[f.good as GoodId]?.icon ?? '📦';
  ctx.fillText(ic, p.x, p.y - Math.max(4, sz * 0.22) - bob);
  ctx.restore();
}

function drawWhirlFP(ctx: Ctx, wh: { x: number; y: number; r: number }, t: number, env: Env, p: FpPoint) {
  const sz = wh.r * p.k;
  if (sz < 2 || sz > 2400) return;
  const fog = fogAmt(env, p.d);
  ctx.save();
  ctx.translate(p.x, p.y);
  const rx = sz, ry = Math.max(1.5, sz * 0.26);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
  g.addColorStop(0, env.night ? 'rgba(2,4,18,.85)' : 'rgba(4,22,44,.7)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.save(); ctx.scale(1, ry / rx); ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const rr0 = rx * (0.2 + i * 0.18);
    const a0 = t * (1.8 - i * 0.2) + i * 1.2;
    ctx.strokeStyle = env.night ? `rgba(130,170,255,${(0.4 - i * 0.06) * (1 - fog * 0.5)})` : `rgba(150,228,250,${(0.48 - i * 0.07) * (1 - fog * 0.5)})`;
    ctx.lineWidth = clamp(sz * 0.035, 1, 3.5);
    ctx.beginPath(); ctx.ellipse(0, 0, rr0, rr0 * 0.26, 0, a0, a0 + 1.9); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Player’s bow (first frame) ----------
function drawOwnBow(ctx: Ctx, s: HS, t: number, env: Env, anchored: boolean) {
  const cx = W / 2;
  const bob = Math.sin(t * 1.5) * 5 + Math.sin(t * 0.7) * 3;
  const speedK = clamp(Math.abs(s.speed) / 260, 0, 1);
  ctx.save();
  ctx.translate(0, bob);
  // Water foam & bow waves when sailing
  if (!anchored && speedK > 0.03) {
    const fa = 0.28 + speedK * 0.44;
    ctx.save();
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const ph = (t * (1.05 + speedK * 0.9) + k / 3 + (side > 0 ? 0.5 : 0)) % 1;
        ctx.strokeStyle = `rgba(240,250,255,${fa * (0.5 - ph * 0.32)})`;
        ctx.lineWidth = 3.4 - ph * 1.6;
        ctx.beginPath();
        ctx.ellipse(cx + side * (150 + ph * 190), H - 160 + ph * 34, 150 - ph * 66, 15 + ph * 9, 0, 0, TAU);
        ctx.stroke();
      }
    }
    // Tiny water bubbles splashed on both sides
    if (!env.reduce) {
      const n = Math.round(10 + speedK * 16);
      for (let i = 0; i < n; i++) {
        const ph = (t * (0.7 + hash1(i * 3.1) * 0.5) + hash1(i * 5.3 + 1)) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const dx = side * (110 + ph * (260 + hash1(i * 2.1) * 90));
        const dy = H - 150 + ph * (40 + hash1(i * 7.7) * 46) - Math.sin(ph * Math.PI) * (18 + speedK * 26);
        const al = (1 - ph) * fa * 0.8;
        if (al < 0.02) continue;
        ctx.fillStyle = `rgba(246,252,255,${al})`;
        ctx.beginPath(); ctx.arc(cx + dx, dy, 1.4 + (1 - ph) * 2.8, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
  // Bow deck
  const tipY = H - 190;
  const bow = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - 470 + inset * 2.2, H + 20);
    ctx.quadraticCurveTo(cx - 320 + inset, H - 26, cx - 214 + inset * 0.8, H - 84 + inset * 0.6);
    ctx.quadraticCurveTo(cx - 92 + inset * 0.4, H - 152 + inset * 0.3, cx, tipY + inset * 0.5);
    ctx.quadraticCurveTo(cx + 92 - inset * 0.4, H - 152 + inset * 0.3, cx + 214 - inset * 0.8, H - 84 + inset * 0.6);
    ctx.quadraticCurveTo(cx + 320 - inset, H - 26, cx + 470 - inset * 2.2, H + 20);
    ctx.closePath();
  };
  // Wooden body (outer edge)
  const hg = ctx.createLinearGradient(0, tipY, 0, H);
  hg.addColorStop(0, '#8a5e36'); hg.addColorStop(0.4, '#5c3c22'); hg.addColorStop(1, '#24150c');
  bow(0);
  ctx.fillStyle = hg; ctx.fill();
  // deck surface
  const dg = ctx.createLinearGradient(0, tipY + 12, 0, H);
  dg.addColorStop(0, '#96693d'); dg.addColorStop(0.5, '#6e4927'); dg.addColorStop(1, '#3e2714');
  bow(22);
  ctx.fillStyle = dg; ctx.fill();
  // wooden planks running along the bow + plank seam + wooden nails (cut inside the deck)
  ctx.save();
  bow(22); ctx.clip();
  for (let i = 0; i < 6; i++) {
    const k = i / 5;
    const spread = 1 - k * 0.84;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,222,170,.13)' : 'rgba(22,12,6,.3)';
    ctx.lineWidth = i % 2 === 0 ? 4.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx - 420 * spread, H - 18 * k + 14);
    ctx.quadraticCurveTo(cx, tipY + 22 + k * 190, cx + 420 * spread, H - 18 * k + 14);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(22,12,6,.34)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const off = 58 + i * 58;
    ctx.beginPath();
    ctx.moveTo(cx - 380 + i * 34, H - off + 26);
    ctx.quadraticCurveTo(cx, H - off - 44 + i * 10, cx + 380 - i * 34, H - off + 26);
    ctx.stroke();
  }
  if (!env.reduce) {
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      const yy = tipY + 42 + k * 250;
      const half = 26 + k * 320;
      ctx.fillStyle = 'rgba(28,16,8,.5)';
      ctx.beginPath(); ctx.arc(cx - half, yy + k * 8, 2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + half, yy + k * 8, 2, 0, TAU); ctx.fill();
    }
  }
  const edgeSh = ctx.createLinearGradient(cx - 340, 0, cx + 340, 0);
  edgeSh.addColorStop(0, 'rgba(10,6,2,.4)'); edgeSh.addColorStop(0.3, 'rgba(10,6,2,0)');
  edgeSh.addColorStop(0.7, 'rgba(10,6,2,0)'); edgeSh.addColorStop(1, 'rgba(10,6,2,.45)');
  ctx.fillStyle = edgeSh; ctx.fillRect(cx - 500, tipY, 1000, H);
  ctx.restore();
  // Ship’s side (rail): light wood + light-catching top edge + inner edge shadow
  bow(0);
  ctx.strokeStyle = '#c08c54'; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke();
  bow(5);
  ctx.strokeStyle = 'rgba(255,236,196,.42)'; ctx.lineWidth = 2; ctx.stroke();
  bow(22);
  ctx.strokeStyle = 'rgba(16,9,4,.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  if (!env.reduce) {
    // tendons divide compartments into vessels
    for (let i = 0; i < 8; i++) {
      const k = (i % 4) / 3;
      const side = i < 4 ? -1 : 1;
      const u = 0.24 + k * 0.68;
      const px = cx + side * (470 - u * 470);
      const py = H + 18 - Math.pow(u, 1.35) * (H + 18 - tipY);
      ctx.strokeStyle = 'rgba(30,18,10,.42)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + side * 8, py - 6); ctx.lineTo(px - side * 6, py + 6); ctx.stroke();
    }
  }
  // bowsprit + furling sail
  const bsTipY = tipY - 124;
  const bg = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
  bg.addColorStop(0, '#c2915a'); bg.addColorStop(0.45, '#93683a'); bg.addColorStop(1, '#52331a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx - 12, tipY + 8); ctx.lineTo(cx - 5, bsTipY); ctx.lineTo(cx + 5, bsTipY); ctx.lineTo(cx + 12, tipY + 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,232,190,.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx - 5, tipY); ctx.lineTo(cx - 2.5, bsTipY + 6); ctx.stroke();
  const rollY = tipY - 58;
  ctx.save();
  ctx.fillStyle = '#efe4cc';
  ctx.beginPath(); ctx.ellipse(cx, rollY, 54, 13, -0.04, 0, TAU); ctx.fill();
  const rg2 = ctx.createLinearGradient(0, rollY - 14, 0, rollY + 14);
  rg2.addColorStop(0, 'rgba(255,255,255,.5)'); rg2.addColorStop(0.55, 'rgba(160,140,110,.12)'); rg2.addColorStop(1, 'rgba(70,56,40,.42)');
  ctx.fillStyle = rg2; ctx.beginPath(); ctx.ellipse(cx, rollY, 54, 13, -0.04, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(110,88,60,.5)'; ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.ellipse(cx + i * 19, rollY - 1, 5, 12.4, -0.04, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = '#6f5232'; ctx.lineWidth = 3;
  for (const rx of [-22, 22]) {
    ctx.beginPath(); ctx.moveTo(cx + rx, rollY - 14); ctx.lineTo(cx + rx, rollY + 14); ctx.stroke();
  }
  ctx.restore();
  // shrouds + sail lines
  ctx.strokeStyle = 'rgba(232,214,176,.5)'; ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx + side * 4.5, bsTipY + 8); ctx.quadraticCurveTo(cx + side * 96, H - 192, cx + side * 178, H - 92); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + side * 8, tipY - 24); ctx.quadraticCurveTo(cx + side * 112, H - 140, cx + side * 240, H - 62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + side * 26, tipY - 40); ctx.quadraticCurveTo(cx + side * 130, H - 150, cx + side * 262, H - 82); ctx.stroke();
  }
  if (!env.reduce) {
    ctx.strokeStyle = 'rgba(214,190,140,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(cx - 30, tipY + 14 + i * 5, 16, 5, 0, 0, TAU); ctx.stroke();
    }
  }
  // copper cap on the nose
  const brass = ctx.createRadialGradient(cx - 3, tipY + 1, 1, cx, tipY + 4, 10);
  brass.addColorStop(0, '#fff0b8'); brass.addColorStop(0.55, '#d9b25a'); brass.addColorStop(1, '#8a6424');
  ctx.fillStyle = brass;
  ctx.beginPath(); ctx.arc(cx, tipY + 4, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.arc(cx - 3, tipY + 1, 3, 0, TAU); ctx.fill();
  // Night lanterns on both sides of the nose (with frame + shimmering halo)
  if (env.lampA > 0.15) {
    const flick = 0.85 + 0.15 * Math.sin(t * 9.3) * Math.sin(t * 3.1);
    for (const side of [-1, 1]) {
      const lx = cx + side * 168, ly = H - 108;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 110);
      lg.addColorStop(0, `rgba(255,204,112,${0.46 * env.lampA * flick})`);
      lg.addColorStop(0.35, `rgba(255,170,80,${0.16 * env.lampA * flick})`);
      lg.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 110, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#2a1a0e'; ctx.fillRect(lx - 7, ly - 10, 14, 3);
      ctx.fillStyle = `rgba(255,226,150,${0.92})`;
      ctx.beginPath(); ctx.arc(lx, ly, 5.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(40,24,12,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, ly - 30); ctx.lineTo(lx, ly - 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx - 7, ly + 5); ctx.lineTo(lx, ly + 12); ctx.lineTo(lx + 7, ly + 5); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- Fishing line ----------
function drawFishingFP(ctx: Ctx, s: HS, t: number, env: Env) {
  const f = s.fishing; if (!f) return;
  const p = fpScreen(s, f.spotX, f.spotY, 0);
  const rodX = W / 2 + 96, rodY = H - 178;
  const tx = p.x, ty = p.y;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rodX, rodY);
  ctx.quadraticCurveTo((rodX + tx) / 2, Math.min(rodY, ty) - 120, tx, ty);
  ctx.stroke();
  const bob = Math.sin(t * 3) * 2;
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(tx, ty + bob * 0.3, 14, 4.5, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#e2473f'; ctx.beginPath(); ctx.arc(tx, ty - 4 + bob, 4.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx, ty - 4 + bob, 2.1, 0, TAU); ctx.fill();
  if (f.phase === 'hook') {
    const ka = 0.5 + 0.5 * Math.sin(t * 14);
    ctx.fillStyle = `rgba(255,220,120,${0.55 * ka})`;
    ctx.beginPath(); ctx.arc(tx, ty - 4, 22, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ---------- Weather & atmosphere ----------
let boltPrev = 0, boltId = 1, boltSeed = 0;
function drawBolt(ctx: Ctx, seed: number, k: number, t: number) {
  const x0 = W * (0.14 + hash1(seed * 3.3) * 0.72);
  const yEnd = H * (0.34 + hash1(seed * 5.7) * 0.22);
  const pts: number[] = [x0, -12];
  const segs = 9;
  let px = x0;
  for (let i = 1; i <= segs; i++) {
    const yy = -12 + (yEnd + 12) * (i / segs);
    px += (hash1(seed * 7.1 + i * 2.9) - 0.5) * 58;
    px = clamp(px, x0 - 130, x0 + 130);
    pts.push(px, yy);
  }
  const bi = 4 + Math.floor(hash1(seed * 2.2) * 2);
  const bx = pts[bi * 2], by = pts[bi * 2 + 1];
  const br: number[] = [bx, by];
  let rx = bx, ry = by;
  const dir = hash1(seed * 4.4) > 0.5 ? 1 : -1;
  for (let i = 1; i <= 4; i++) {
    rx += dir * (16 + hash1(seed + i * 1.7) * 26);
    ry += 20 + hash1(seed * 3 + i) * 24;
    br.push(rx, ry);
  }
  const stroke = (arr: number[], lw: number, style: string) => {
    ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(arr[0], arr[1]);
    for (let i = 2; i < arr.length; i += 2) ctx.lineTo(arr[i], arr[i + 1]);
    ctx.stroke();
  };
  const fl = 0.72 + 0.28 * Math.sin(t * 62 + seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x0, yEnd * 0.7, 10, x0, yEnd * 0.7, 300);
  halo.addColorStop(0, `rgba(170,205,255,${0.28 * k * fl})`);
  halo.addColorStop(1, 'rgba(150,190,255,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
  for (const arr of [pts, br]) {
    stroke(arr, 13, `rgba(120,160,255,${0.16 * k * fl})`);
    stroke(arr, 6.5, `rgba(170,205,255,${0.4 * k * fl})`);
    stroke(arr, 2.8, `rgba(232,244,255,${0.92 * k * fl})`);
    stroke(arr, 1.2, `rgba(255,255,255,${k * fl})`);
  }
  const foot = ctx.createRadialGradient(rx, yEnd + 40, 4, rx, yEnd + 40, 180);
  foot.addColorStop(0, `rgba(180,210,255,${0.3 * k * fl})`);
  foot.addColorStop(1, 'rgba(160,200,255,0)');
  ctx.fillStyle = foot;
  ctx.beginPath(); ctx.ellipse(rx, yEnd + 40, 180, 46, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawWeather(ctx: Ctx, env: Env, t: number, reduce: boolean, lightning: number, windDir: number) {
  // 1) Apply color according to time/weather
  if (env.overlayA > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = cstr(env.overlay, env.overlayA);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  const weatherA = (1 - env.storm * 0.65) * (1 - env.fog * 0.55) * (1 - env.rain * 0.35);
  // 2) Sun/moon halo + golden hour rays (plus glow)
  const sun = sunPos(env);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glowA = (0.06 + env.golden * 0.2 + env.day * 0.03) * weatherA;
  if (glowA > 0.006) {
    const g = ctx.createRadialGradient(sun.x, sun.y, 16, sun.x, sun.y, 520);
    g.addColorStop(0, cstr(env.light, glowA * 1.6));
    g.addColorStop(0.4, cstr(env.light, glowA * 0.5));
    g.addColorStop(1, cstr(env.light, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (env.golden > 0.2 && weatherA > 0.35 && !reduce) {
    for (let i = 0; i < 6; i++) {
      const a = 0.3 + i * (Math.PI / 6) + Math.sin(t * 0.12 + i * 1.7) * 0.1;
      const half = 0.03 + 0.02 * hash1(i * 2.3 + 1);
      const al = 0.05 * env.golden * weatherA * (0.55 + 0.45 * Math.sin(t * 0.45 + i * 2.1));
      if (al < 0.006) continue;
      ctx.fillStyle = cstr(env.light, al);
      ctx.beginPath(); ctx.moveTo(sun.x, sun.y);
      ctx.lineTo(sun.x + Math.cos(a - half) * 900, sun.y + Math.sin(a - half) * 900);
      ctx.lineTo(sun.x + Math.cos(a + half) * 900, sun.y + Math.sin(a + half) * 900);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  // 3) Rain
  if (env.rain > 0.05) {
    const ang = Math.cos(windDir) * 0.55 + 0.18;
    const sl = Math.sin(ang), cl = Math.cos(ang);
    const layers: { n: number; len: number; lw: number; a: number; sp: number }[] = reduce
      ? [{ n: 34, len: 18, lw: 1.2, a: 0.24, sp: 620 }]
      : [{ n: 72, len: 15, lw: 1, a: 0.2, sp: 600 }, { n: 30, len: 30, lw: 1.8, a: 0.3, sp: 840 }];
    ctx.save();
    ctx.lineCap = 'round';
    for (const Lr of layers) {
      ctx.strokeStyle = env.storm > 0.5 ? `rgba(196,222,255,${Lr.a})` : `rgba(206,230,255,${Lr.a})`;
      ctx.lineWidth = Lr.lw;
      ctx.beginPath();
      for (let i = 0; i < Lr.n; i++) {
        const h1 = hash1(i * 3.3 + Lr.n), h2 = hash1(i * 9.1 + 4);
        const ry = ((h2 * (H + 100) + t * Lr.sp + i * 41) % (H + 100)) - 50;
        const rx = ((h1 * (W + 180) + t * Lr.sp * 0.42 * ang + 60) % (W + 180)) - 90;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + cl * Lr.len * 0.42 + sl * Lr.len, ry + Lr.len);
      }
      ctx.stroke();
    }
    // Rainwater ripples just above the sea
    const nS = reduce ? 10 : 26;
    for (let i = 0; i < nS; i++) {
      const cyc = (t * (1.3 + hash1(i * 2.1) * 0.7) + hash1(i * 5.3) * 9) % 1;
      const px = hash1(i * 5.1 + 2) * W, py = HORIZON + 30 + hash1(i * 2.3 + 7) * (H - HORIZON - 40);
      const rx = 3 + cyc * 15;
      ctx.strokeStyle = `rgba(214,236,255,${(1 - cyc) * 0.4})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(px, py, rx, rx * 0.4, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    if (env.storm > 0.5) {
      const top = ctx.createLinearGradient(0, 0, 0, 180);
      top.addColorStop(0, 'rgba(6,10,26,.34)'); top.addColorStop(1, 'rgba(6,10,26,0)');
      ctx.fillStyle = top; ctx.fillRect(0, 0, W, 180);
      const bot = ctx.createLinearGradient(0, H - 150, 0, H);
      bot.addColorStop(0, 'rgba(6,10,26,0)'); bot.addColorStop(1, 'rgba(6,10,26,.32)');
      ctx.fillStyle = bot; ctx.fillRect(0, H - 150, W, 150);
    }
  }

  // 4) Fog
  if (env.fog > 0.05) {
    const fa = env.fog;
    ctx.save();
    const veil = ctx.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, `rgba(198,214,228,${0.14 * fa})`);
    veil.addColorStop(0.45, `rgba(196,212,228,${(0.3 + 0.2 * fa) * fa})`);
    veil.addColorStop(1, `rgba(180,200,218,${0.16 * fa})`);
    ctx.fillStyle = veil; ctx.fillRect(0, 0, W, H);
    const n = reduce ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const sp = 10 + i * 4;
      const fx = ((t * sp + i * 320 + hash1(i * 3.1) * 300) % (W + 560)) - 280;
      const fy = HORIZON - 20 + (i % 3) * 120 + Math.sin(t * 0.18 + i * 1.4) * 24;
      const fr = 260 + hash1(i * 7.7) * 150;
      const fg = ctx.createRadialGradient(fx, fy, fr * 0.1, fx, fy, fr);
      fg.addColorStop(0, `rgba(222,234,244,${(0.2 + 0.06 * Math.sin(t * 0.3 + i)) * fa})`);
      fg.addColorStop(0.6, `rgba(214,228,240,${0.09 * fa})`);
      fg.addColorStop(1, 'rgba(210,225,238,0)');
      ctx.fillStyle = fg;
      ctx.save();
      ctx.translate(fx, fy); ctx.scale(1, 0.5); ctx.translate(-fx, -fy);
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 5) The wind glides
  if (env.weather === 'windy') {
    const n = reduce ? 9 : 24;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const h1 = hash1(i * 4.7 + 1), h2 = hash1(i * 8.3 + 2);
      const wx = ((h1 * (W + 260) + t * (190 + h1 * 150 + env.wind * 60)) % (W + 260)) - 130;
      const wy = 70 + h2 * (H - 140) + Math.sin(t * 1.4 + i) * 10;
      const len = 70 + h1 * 70;
      ctx.strokeStyle = `rgba(255,255,255,${0.1 + h1 * 0.1})`;
      ctx.lineWidth = 1.2 + h1;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + len * 0.45, wy - 10 - h2 * 8, wx + len, wy + Math.sin(t * 2 + i) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6) Lightning storm
  if (env.storm > 0.5 && lightning > 0.02) {
    if (boltPrev <= 0.12 && lightning > 0.12) {
      boltId++;
      boltSeed = boltId * 13.37 + hash2(boltId, 7.7) * 91;
    }
    const k = clamp(lightning / 0.55, 0, 1);
    drawBolt(ctx, boltSeed || 13.37, k, t);
    ctx.fillStyle = `rgba(204,226,255,${k * k * 0.34})`;
    ctx.fillRect(0, 0, W, H);
  }
  boltPrev = lightning;

  // 7) Seagulls by day / fireflies by night (keep in the sky)
  if (env.day > 0.3 && env.rain < 0.2 && env.storm < 0.2) {
    const n = env.fog > 0.5 ? 2 : (reduce ? 3 : 5);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const sp = 20 + i * 9 + env.wind * 16;
      const bx = ((t * sp + i * 290 + hash1(i * 5.1) * 200) % (W + 200)) - 100;
      const by = 60 + i * 42 + Math.sin(t * 0.55 + i * 2.1) * 20;
      const w = 9 + (i % 3) * 2.5;
      const fl = Math.sin(t * 5.4 + i * 1.7) * 4.5;
      const tilt = Math.sin(t * 0.5 + i) * 0.12;
      ctx.save();
      ctx.translate(bx, by); ctx.rotate(tilt);
      ctx.strokeStyle = `rgba(248,252,255,${0.52 + (i % 2) * 0.16})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-w * 1.6, -2 + fl);
      ctx.quadraticCurveTo(-w * 0.7, -7, 0, 0);
      ctx.quadraticCurveTo(w * 0.7, -7, w * 1.6, -2 + fl);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  if (env.night && !reduce) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const bx = hash1(i * 3.1 + 2) * W + Math.sin(t * 0.35 + i * 1.3) * 46;
      const by = HORIZON + 40 + hash1(i * 7.7 + 5) * (H - HORIZON - 160) + Math.cos(t * 0.42 + i * 2.1) * 20;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.9 + hash1(i) * 0.8) + i * 1.9));
      const glow = (env.storm > 0.5 || env.rain > 0.5 ? 0.5 : 1) * tw;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, 9);
      g.addColorStop(0, `rgba(220,255,170,${0.5 * glow})`);
      g.addColorStop(1, 'rgba(190,255,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,255,225,${0.8 * glow})`;
      ctx.beginPath(); ctx.arc(bx, by, 1.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // 8) Light cinematic color correction: golden hour yellow / cool night blue + soft vignette
  if (!reduce) {
    if (env.golden > 0.15 && weatherA > 0.3) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      const wg = ctx.createLinearGradient(0, 0, W, H);
      wg.addColorStop(0, cstr(env.light, 0.26 * env.golden * weatherA));
      wg.addColorStop(1, cstr(mixRGB(env.light, [255, 150, 90], 0.4), 0.14 * env.golden * weatherA));
      ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else if (env.dark > 0.6) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = `rgba(30,52,120,${0.2 * (env.dark - 0.6) / 0.4})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    const vg = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.34, W / 2, H * 0.5, H * 0.94);
    vg.addColorStop(0, 'rgba(2,6,16,0)');
    vg.addColorStop(0.72, 'rgba(2,6,16,0.12)');
    vg.addColorStop(1, 'rgba(2,6,16,0.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  // 9) Lightweight cinematic upper/lower frame
  const top = ctx.createLinearGradient(0, 0, 0, 96);
  top.addColorStop(0, 'rgba(3,8,22,.3)'); top.addColorStop(1, 'rgba(3,8,22,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, W, 96);
  const bot = ctx.createLinearGradient(0, H - 110, 0, H);
  bot.addColorStop(0, 'rgba(3,8,22,0)'); bot.addColorStop(1, 'rgba(3,8,22,.32)');
  ctx.fillStyle = bot; ctx.fillRect(0, H - 110, W, 110);
}

// ---------- Main entry point ----------
export function drawFirstPerson(ctx: Ctx, s: HS, t: number, env: Env, o: FpOpts): void {
  const reduce = o.reduce;
  ensureAtlas();
  trackSplashes(s, t);
  ensureNature();

  ctx.save();
  ctx.translate(o.shakeX, o.shakeY);
  // 1) Sky + sea
  drawSky(ctx, env, s, t, reduce);
  drawSea(ctx, env, t, reduce);

  // 2) Objects: group by distance and draw far → near
  type Item = { d: number; draw: () => void };
  const items: Item[] = [];

  ISLANDS.forEach((isl, i) => {
    const p = fpScreen(s, isl.x, isl.y, 0);
    if (p.ok && p.d < 5600) items.push({ d: p.d, draw: () => drawIslandFP(ctx, s, isl, i, t, env, p, o.showLabels, reduce) });
  });
  for (const r of ROCKS) {
    const p = fpScreen(s, r.x, r.y, 0);
    if (p.ok && p.d < 3600 && p.x > -140 && p.x < W + 140) items.push({ d: p.d, draw: () => drawRockFP(ctx, r, t, env, p) });
  }
  for (const wh of WHIRLPOOLS) {
    const p = fpScreen(s, wh.x, wh.y, 0);
    if (p.ok && p.d < 3400 && p.x > -200 && p.x < W + 200) items.push({ d: p.d, draw: () => drawWhirlFP(ctx, wh, t, env, p) });
  }
  for (const sp of FISH_SPOTS) {
    const p = fpScreen(s, sp.x, sp.y, 0);
    if (p.ok && p.d < 1500 && p.x > -160 && p.x < W + 160) {
      const active = s.fishing?.spotX === sp.x && s.fishing?.spotY === sp.y;
      items.push({ d: p.d, draw: () => drawSpotFP(ctx, sp, t, env, p, active, o.showLabels) });
    }
  }
  for (const c of s.chests) {
    if (c.opened) continue;
    const p = fpScreen(s, c.x, c.y, 0);
    if (p.ok && p.d < 1200 && p.x > -80 && p.x < W + 80) items.push({ d: p.d, draw: () => drawChestFP(ctx, c, t, env, p) });
  }
  for (const f of s.floats) {
    if (!f.active) continue;
    const p = fpScreen(s, f.x, f.y, 0);
    if (p.ok && p.d < 900 && p.x > -80 && p.x < W + 80) items.push({ d: p.d, draw: () => drawFloatFP(ctx, f, t, env, p) });
  }
  // Enemy ships / merchant ships / sharks / tentacles
  for (const e of s.enemies) {
    const p = fpScreen(s, e.x, e.y, 0);
    if (!p.ok || p.d > 3200 || p.x < -300 || p.x > W + 300) continue;
    const dx = e.x - s.x, dy = e.y - s.y;
    const rel = Math.atan2(dy, dx) - s.heading;
    if (e.kind === 'shark') {
      items.push({ d: p.d, draw: () => drawSharkFP(ctx, t, env, p, e.x) });
    } else if (e.kind === 'tentacle') {
      items.push({ d: p.d, draw: () => drawTentacleFP(ctx, t, env, p, e.x) });
    } else {
      const def = ENEMY_DEFS[e.kind];
      const relN = Math.atan2(Math.sin(rel), Math.cos(rel));
      items.push({
        d: p.d,
        draw: () => {
          drawShipFP(ctx, e.x, e.y, t, env, p, e.kind, def.color, { ghost: e.kind === 'ghost', rel: relN });
          // taunted mark (faction-colored dot, placed on health bar)
          if (e.provoked && (e.kind === 'captain' || e.kind === 'hunter' || e.kind === 'frigate' || e.kind === 'ghost')) {
            const L = (e.kind === 'captain' ? 132 : e.kind === 'hunter' || e.kind === 'frigate' ? 108 : 90) * p.k;
            ctx.save();
            ctx.fillStyle = def.color;
            ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6);
            ctx.beginPath(); ctx.arc(p.x, p.y - L * 1.08 - 46, Math.max(2.5, L * 0.045), 0, TAU); ctx.fill();
            ctx.restore();
          }
          // health bar + name (replaces old drawEnemyBar)
          drawEnemyBarFP(ctx, e, s, p, o.touch);
        },
      });
    }
  }
  // Kraken
  const lair = ISLAND_BY_ID.longvuong;
  if (s.kraken) {
    const p = fpScreen(s, lair.x, lair.y, 0);
    if (p.ok && p.d < 4200) items.push({ d: p.d - 1, draw: () => drawKrakenFP(ctx, t, env, p, s.kraken!.hp / s.kraken!.maxHp, s.kraken!.phase) });
  }
  // Particle effects from the engine
  for (const q of o.parts) {
    const p = fpScreen(s, q.x, q.y, 10);
    if (!p.ok || p.d > 1800 || p.x < -40 || p.x > W + 40) continue;
    const a = clamp(q.life / q.max, 0, 1);
    items.push({
      d: p.d,
      draw: () => {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = q.color;
        ctx.beginPath(); ctx.arc(p.x, p.y - (1 - a) * 20, Math.max(1, q.size * clamp(p.k, 0.5, 3)), 0, TAU); ctx.fill();
        ctx.restore();
      },
    });
  }
  // Sprite particles (smoke, fire, light rays)
  for (const pfx of o.fx) {
    const p = fpScreen(s, pfx.x, pfx.y, 14);
    if (!p.ok || p.d > 2400 || p.x < -80 || p.x > W + 80) continue;
    items.push({
      d: p.d,
      draw: () => {
        const f = FRAMES[pfx.fr]; if (!f) return;
        const k = clamp(pfx.life / pfx.max, 0, 1);
        const size = lerp(pfx.s1, pfx.s0, k) * clamp(p.k, 0.4, 3.4);
        if (size <= 0.6) return;
        const w = size * (f[2] / f[3]);
        ctx.save();
        ctx.translate(p.x, p.y);
        if (pfx.rot) ctx.rotate(pfx.rot);
        ctx.globalAlpha *= pfx.a * Math.min(1, k * 1.7);
        if (pfx.add) ctx.globalCompositeOperation = 'lighter';
        if (pfx.tint) {
          const tc = tinted(pfx.fr, pfx.tint);
          if (tc) ctx.drawImage(tc, 0, 0, f[2], f[3], -w / 2, -size / 2, w, size);
        } else if (atlasOk && atlasImg) {
          ctx.drawImage(atlasImg, f[0], f[1], f[2], f[3], -w / 2, -size / 2, w, size);
        }
        ctx.restore();
      },
    });
  }
  // Artillery shells
  for (const pr of s.projectiles) {
    const p = fpScreen(s, pr.x, pr.y, 26);
    if (!p.ok || p.d > 1800 || p.x < -60 || p.x > W + 60) continue;
    items.push({
      d: p.d,
      draw: () => {
        const r = clamp(pr.r * p.k * 1.4, 1.4, 12);
        ctx.save();
        ctx.fillStyle = pr.kind === 'ink' ? 'rgba(150,90,220,.9)' : 'rgba(28,22,18,.92)';
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
        if (pr.from === 'player') {
          ctx.strokeStyle = 'rgba(255,220,160,.35)'; ctx.lineWidth = Math.max(1, r * 0.5);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + r * 4); ctx.stroke();
        }
        ctx.restore();
      },
    });
  }
  // Artillery shell hits target/end of range: flash explosion + water splash
  for (const sp of splashes) {
    const pin = fpScreen(s, sp.x, sp.y, 14);
    if (!pin.ok || pin.d > 2400) continue;
    items.push({
      d: pin.d - 3,
      draw: () => {
        const pr = clamp((t - sp.born) / 0.42, 0, 1);
        const rad = Math.max(5, sp.r * pin.k * (0.45 + pr));
        ctx.save();
        ctx.translate(pin.x, pin.y);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rad);
        g.addColorStop(0, `rgba(255,244,206,${(1 - pr) * 0.95})`);
        g.addColorStop(0.4, `rgba(255,168,80,${(1 - pr) * 0.6})`);
        g.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(pin.x, pin.y);
        ctx.strokeStyle = `rgba(226,244,255,${(1 - pr) * 0.75})`;
        ctx.lineWidth = clamp(rad * 0.08, 1, 3.5);
        ctx.beginPath(); ctx.ellipse(0, 4, rad * (0.7 + pr * 0.9), Math.max(1.5, rad * (0.2 + pr * 0.24)), 0, 0, TAU); ctx.stroke();
        // spark
        for (let i = 0; i < 4; i++) {
          const a = -Math.PI * 0.5 + (i - 1.5) * 0.5;
          const len = rad * (0.7 + pr * 0.9);
          ctx.strokeStyle = `rgba(255,214,140,${(1 - pr) * 0.85})`;
          ctx.lineWidth = clamp(rad * 0.06, 1, 3);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * len * 0.3, Math.sin(a) * len * 0.3 - rad * 0.2);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len - rad * 0.2);
          ctx.stroke();
        }
        ctx.restore();
      },
    });
  }
  // Large explosion (ship crash, lightning, ship sinking)
  for (const b of o.booms) {
    const p = fpScreen(s, b.x, b.y, 20);
    if (!p.ok || p.d > 3000) continue;
    items.push({
      d: p.d - 2,
      draw: () => {
        const pr = clamp(b.t / b.max, 0, 1);
        const rad = Math.max(6, b.r * p.k * (0.5 + pr));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rad);
        g.addColorStop(0, `rgba(255,240,190,${(1 - pr) * 0.9})`);
        g.addColorStop(0.4, `rgba(255,160,70,${(1 - pr) * 0.55})`);
        g.addColorStop(1, 'rgba(255,80,30,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,225,170,${(1 - pr) * 0.8})`;
        ctx.lineWidth = 3 * (1 - pr) + 1;
        ctx.beginPath(); ctx.arc(0, 0, rad * (0.6 + pr * 0.5), 0, TAU); ctx.stroke();
        ctx.restore();
      },
    });
  }

  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.draw();

  // 3) Player’s bow + fishing line (foreground)
  drawOwnBow(ctx, s, t, env, o.anchored);
  drawFishingFP(ctx, s, t, env);

  // 4) Weather, lighting, framing
  drawWeather(ctx, env, t, reduce, o.lightning, o.windDir);
  ctx.restore();
}

// Health bar + enemy ship name placed above the shown ship
function drawEnemyBarFP(ctx: Ctx, e: Enemy, s: HS, p: FpPoint, touch: boolean) {
  if (!e.provoked && e.kind !== 'captain') return;
  if (e.kind === 'shark' || e.kind === 'tentacle') return;
  const L = (e.kind === 'captain' ? 132 : e.kind === 'frigate' || e.kind === 'hunter' ? 108 : e.kind === 'merchant' ? 104 : 90) * p.k;
  const bw = clamp(L * 0.9, 48, 156), bh = 7;
  const bx = p.x - bw / 2, by = p.y - L * 1.08 - 40;/// The health bar is above the name
  const pct = clamp(e.hp / e.maxHp, 0, 1);
  ctx.save();
  rrS(ctx, bx - 1, by - 1, bw + 2, bh + 2, 4); ctx.fillStyle = 'rgba(4,8,18,.85)'; ctx.fill();
  if (pct > 0) {
    rrS(ctx, bx + 1, by + 1, Math.max(2, (bw - 2) * pct), bh - 2, 3);
    ctx.fillStyle = pct > 0.5 ? '#7be08a' : pct > 0.25 ? '#ffd166' : '#ff6b7a';
    ctx.fill();
  }
  if (p.d < 900 || e.kind === 'captain') {
    const fs = Math.round(clamp(10 + p.k * 3, 11, 17));
    ctx.font = `700 ${fs}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,8,18,.82)'; ctx.lineJoin = 'round';
    const nameY = by + bh + fs - 1;
    ctx.strokeText(ENEMY_DEFS[e.kind].name, p.x, nameY);
    ctx.fillStyle = e.kind === 'merchant' ? '#ffe08a' : '#ffdada';
    ctx.fillText(ENEMY_DEFS[e.kind].name, p.x, nameY);
    if (ENEMY_DEFS[e.kind].hostile && e.hp <= e.maxHp * 0.3) {
      // Only display the landing label when the enemy ship is within range (according to the interaction rule: < 100)
      const near = Math.hypot(e.x - s.x, e.y - s.y) < 100;
      ctx.font = `700 ${Math.max(10, fs - 2)}px ${FONT}`;
      ctx.fillStyle = near ? '#a8f0c8' : '#ffe0a0';
      const label = near ? (touch ? '👆 Use: Land!' : 'E: Land!') : 'Get closer to land';
      ctx.strokeText(label, p.x, by - 7);
      ctx.fillText(label, p.x, by - 7);
    }
  }
  ctx.restore();
}
