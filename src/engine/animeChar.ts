// Shared anime character renderer for GameVerse.
// Cel-shaded, multi-layer hair/face/outfit, weapons, poses, HiDPI cache.

import { Ctx, TAU, clamp, lerp } from './core';

export type WeaponType =
  | 'katana' | 'greatsword' | 'spear' | 'rifle' | 'sniper'
  | 'dual_pistol' | 'staff' | 'bow' | 'shield' | 'fist' | 'none';

export interface AnimeColors {
  skin?: string; hair?: string; hairHi?: string; hairDark?: string;
  eye?: string; eye2?: string; outfit?: string; outfit2?: string;
  accent?: string; pants?: string; boots?: string; metal?: string;
}

export interface AnimeCharSpec {
  id?: string;
  name?: string;
  title?: string;
  archetype?: string;
  weapon?: WeaponType;
  colors?: AnimeColors;
  palette?: AnimeColors;
  [k: string]: any;
}

export interface AnimeDrawOpts {
  pose?: 'idle' | 'run' | 'attack' | 'dash' | 'hurt' | 'down';
  facing?: 'left' | 'right' | number;
  t?: number;
  vx?: number;
  vy?: number;
  weapon?: WeaponType;
  cache?: boolean;
  scale?: number;
}

const WEAPONS: WeaponType[] = ['katana', 'greatsword', 'spear', 'rifle', 'sniper', 'dual_pistol', 'staff', 'bow', 'shield', 'fist'];

function normColors(spec: AnimeCharSpec | any): Required<AnimeColors> {
  const c = (spec?.colors || spec?.palette || spec || {}) as AnimeColors;
  const id = spec?.id || spec?.name || 'char';
  // deterministic-ish accent from id
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  const accents = ['#ff6a3d', '#ffd93d', '#6affd6', '#ff5ad6', '#5ad6ff', '#b6ff5a'];
  const accent = c.accent || accents[hash % accents.length];
  return {
    skin: c.skin || '#f2c9a0',
    hair: c.hair || '#2a1f3d',
    hairHi: c.hairHi || '#6a5a8a',
    hairDark: c.hairDark || '#1a1228',
    eye: c.eye || '#2a6aff',
    eye2: c.eye2 || '#1a3a8a',
    outfit: c.outfit || '#4a63e8',
    outfit2: c.outfit2 || '#2b3a8a',
    accent,
    pants: c.pants || '#2a2f4a',
    boots: c.boots || '#1a1a2e',
    metal: c.metal || '#c9d6ff',
  };
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- cache ----
const cache = new Map<string, any>();
const CACHE_MAX = 96;
function cacheGet(key: string): any {
  const v = cache.get(key);
  if (v) {
    // touch
    cache.delete(key);
    cache.set(key, v);
  }
  return v;
}
function cacheSet(key: string, v: any) {
  if (cache.size >= CACHE_MAX) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  cache.set(key, v);
}

function makeCanvas(w: number, h: number): any {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  return null;
}

// ---- drawing primitives ----
function drawEllipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill?: string, stroke?: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

// Main character drawing into a ctx already scaled (unit size = `size` pixels).
function drawChar(ctx: Ctx, spec: AnimeCharSpec, size: number, opts: AnimeDrawOpts) {
  const col = normColors(spec);
  const pose = opts.pose || 'idle';
  const t = opts.t || 0;
  const weapon = opts.weapon || spec.weapon || 'fist';
  const facing = opts.facing ?? 'right';

  const s = size / 100;
  ctx.save();
  ctx.scale(s, s);
  // facing
  if (facing === 'left') {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  } else if (typeof facing === 'number') {
    ctx.translate(50, 50);
    ctx.rotate(facing);
    ctx.translate(-50, -50);
  }

  // animation phases
  const breathe = Math.sin(t * 2.2) * 1.6;
  const runPhase = t * 9;
  const legSwing = pose === 'run' ? Math.sin(runPhase) * 12 : 0;
  const armSwing = pose === 'run' ? -Math.sin(runPhase) * 10 : 0;

  // ground shadow
  ctx.save();
  ctx.globalAlpha = 0.32;
  const shGrad = ctx.createRadialGradient(50, 92, 2, 50, 92, 34);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.5)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(50, 92, 30, 9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // afterimage for dash
  if (pose === 'dash') {
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.translate(-14, 0);
    drawBodySilhouette(ctx, col, breathe, 0, 0);
    ctx.restore();
  }

  // --- legs ---
  const legY = 58 + breathe * 0.3;
  // left leg
  drawLeg(ctx, col, 40, legY, pose, legSwing, 'left');
  // right leg
  drawLeg(ctx, col, 60, legY, pose, -legSwing, 'right');

  // --- torso ---
  drawTorso(ctx, col, pose, breathe, t);

  // --- arms ---
  drawArm(ctx, col, 34, 46 + breathe * 0.3, pose, armSwing, weapon, 'left', t);
  drawArm(ctx, col, 66, 46 + breathe * 0.3, pose, -armSwing, weapon, 'right', t);

  // --- head ---
  const headY = 26 + breathe * 0.6;
  // neck
  ctx.fillStyle = col.skin;
  ctx.fillRect(46, 38 + breathe * 0.3, 8, 10);
  // head
  const headGrad = ctx.createRadialGradient(44, headY - 4, 4, 50, headY, 18);
  headGrad.addColorStop(0, shade(col.skin, 0.18));
  headGrad.addColorStop(1, col.skin);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(50, headY, 17, 19, 0, 0, TAU);
  ctx.fill();
  // chin highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(50, headY + 2, 15, 0.2, 0.6);
  ctx.stroke();

  // jaw line ink
  ctx.strokeStyle = 'rgba(40,20,60,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(36, headY + 6);
  ctx.quadraticCurveTo(50, headY + 16, 64, headY + 6);
  ctx.stroke();

  // --- hair back ---
  ctx.fillStyle = col.hairDark;
  ctx.beginPath();
  ctx.moveTo(30, headY - 4);
  ctx.quadraticCurveTo(32, headY - 26, 50, headY - 24);
  ctx.quadraticCurveTo(68, headY - 26, 70, headY - 4);
  ctx.lineTo(66, headY + 4);
  ctx.quadraticCurveTo(50, headY - 8, 34, headY + 4);
  ctx.closePath();
  ctx.fill();

  // hair sides (side locks)
  ctx.fillStyle = col.hair;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(50 + side * 14, headY - 10);
    ctx.quadraticCurveTo(50 + side * 22, headY + 2, 50 + side * 16, headY + 12);
    ctx.quadraticCurveTo(50 + side * 10, headY + 4, 50 + side * 12, headY - 6);
    ctx.closePath();
    ctx.fill();
  }

  // hair front (bangs)
  ctx.fillStyle = col.hair;
  ctx.beginPath();
  ctx.moveTo(33, headY - 8);
  ctx.lineTo(38, headY - 18);
  ctx.lineTo(44, headY - 6);
  ctx.lineTo(50, headY - 20);
  ctx.lineTo(56, headY - 6);
  ctx.lineTo(62, headY - 18);
  ctx.lineTo(67, headY - 8);
  ctx.quadraticCurveTo(50, headY - 2, 33, headY - 8);
  ctx.closePath();
  ctx.fill();

  // hair sheen
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = col.hairHi;
  ctx.beginPath();
  ctx.moveTo(40, headY - 16);
  ctx.quadraticCurveTo(50, headY - 20, 60, headY - 16);
  ctx.lineTo(58, headY - 12);
  ctx.quadraticCurveTo(50, headY - 15, 42, headY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // --- face ---
  drawFace(ctx, col, headY, pose, t);

  // rim light on head
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(50, headY, 17, Math.PI * 0.9, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();

  // weapon
  drawWeapon(ctx, col, weapon, pose, t);

  // slash arc for attack
  if (pose === 'attack') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(78, 50, 26, -0.6, 0.8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function shade(hex: string, f: number): string {
  // lighten if f>0
  const s = hex.replace('#', '');
  const v = s.length === 3 ? s.split('').map((ch) => ch + ch).join('') : s;
  const n = parseInt(v, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const q = (val: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? val + (255 - val) * f : val * (1 + f))));
  return `rgb(${q(r)},${q(g)},${q(b)})`;
}

function drawBodySilhouette(ctx: Ctx, col: any, breathe: number, dx: number, dy: number) {
  ctx.save();
  ctx.translate(dx, dy);
  // simple silhouette torso+head
  ctx.fillStyle = col.outfit;
  ctx.beginPath();
  ctx.ellipse(50, 50 + breathe * 0.3, 16, 22, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawTorso(ctx: Ctx, col: any, pose: string, breathe: number, t: number) {
  const y = 44 + breathe * 0.3;
  // cloak / back
  ctx.fillStyle = col.outfit2;
  ctx.beginPath();
  ctx.moveTo(30, 40);
  ctx.quadraticCurveTo(26, 70, 34, 82);
  ctx.lineTo(66, 82);
  ctx.quadraticCurveTo(74, 70, 70, 40);
  ctx.closePath();
  ctx.fill();

  // torso main
  const g = ctx.createLinearGradient(34, y - 8, 66, y + 22);
  g.addColorStop(0, shade(col.outfit, 0.18));
  g.addColorStop(0.5, col.outfit);
  g.addColorStop(1, shade(col.outfit, -0.22));
  ctx.fillStyle = g;
  rr(ctx, 34, y - 8, 32, 30, 6);
  ctx.fill();

  // cel shading shadow (right side)
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(58, y - 8);
  ctx.lineTo(66, y - 8);
  ctx.lineTo(66, y + 22);
  ctx.lineTo(58, y + 22);
  ctx.closePath();
  ctx.fill();

  // collar
  ctx.fillStyle = col.accent;
  ctx.beginPath();
  ctx.moveTo(38, y - 8);
  ctx.lineTo(50, y - 2);
  ctx.lineTo(62, y - 8);
  ctx.lineTo(62, y - 12);
  ctx.lineTo(50, y - 6);
  ctx.lineTo(38, y - 12);
  ctx.closePath();
  ctx.fill();

  // shoulder pads
  for (const side of [-1, 1]) {
    ctx.fillStyle = col.metal;
    ctx.beginPath();
    ctx.ellipse(34 + (side > 0 ? 32 : 0), y - 4, 9, 6, side * 0.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // belt
  ctx.fillStyle = col.metal;
  rr(ctx, 36, y + 16, 28, 6, 3);
  ctx.fill();
  ctx.fillStyle = col.accent;
  ctx.fillRect(46, y + 17, 8, 4);

  // pleats / skirt
  ctx.fillStyle = shade(col.outfit2, -0.1);
  ctx.beginPath();
  ctx.moveTo(34, y + 20);
  ctx.lineTo(30, y + 34);
  ctx.lineTo(70, y + 34);
  ctx.lineTo(66, y + 20);
  ctx.closePath();
  ctx.fill();
  // pleat lines
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const xx = 36 + i * 8;
    ctx.beginPath();
    ctx.moveTo(xx, y + 22);
    ctx.lineTo(xx - 2, y + 33);
    ctx.stroke();
  }
}

function drawLeg(ctx: Ctx, col: any, x: number, y: number, pose: string, swing: number, side: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((swing * Math.PI) / 180);
  // thigh
  ctx.fillStyle = col.pants;
  rr(ctx, -5, 0, 10, 18, 4);
  ctx.fill();
  // shin
  ctx.fillStyle = shade(col.pants, -0.15);
  rr(ctx, -4, 18, 8, 16, 3);
  ctx.fill();
  // boot
  ctx.fillStyle = col.boots;
  rr(ctx, -6, 32, 12, 8, 3);
  ctx.fill();
  // boot highlight
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(-4, 33, 4, 2);
  ctx.restore();
}

function drawArm(ctx: Ctx, col: any, x: number, y: number, pose: string, swing: number, weapon: WeaponType, side: string, t: number) {
  const isRight = side === 'right';
  ctx.save();
  ctx.translate(x, y);
  // arm angle
  let ang = (swing * Math.PI) / 180;
  if (pose === 'attack' && isRight) ang = -1.2 + Math.sin(t * 12) * 0.15;
  if (pose === 'hurt') ang = isRight ? 0.6 : -0.6;
  ctx.rotate(ang);
  // upper arm
  ctx.fillStyle = col.outfit;
  rr(ctx, -4, 0, 8, 14, 3);
  ctx.fill();
  // forearm
  ctx.fillStyle = shade(col.outfit, -0.1);
  rr(ctx, -3, 14, 6, 12, 3);
  ctx.fill();
  // hand
  ctx.fillStyle = col.skin;
  ctx.beginPath();
  ctx.arc(0, 28, 4, 0, TAU);
  ctx.fill();

  // weapon attached to right arm
  if (isRight) {
    drawWeaponInHand(ctx, col, weapon, pose, t);
  }
  ctx.restore();

  // shield on left arm
  if (!isRight && weapon === 'shield') {
    ctx.save();
    ctx.translate(x, y + 8);
    ctx.fillStyle = col.metal;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 14, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawWeaponInHand(ctx: Ctx, col: any, weapon: WeaponType, pose: string, t: number) {
  ctx.save();
  ctx.translate(0, 26);
  switch (weapon) {
    case 'katana':
      ctx.fillStyle = col.metal;
      ctx.fillRect(-1, -2, 2, 34);
      ctx.fillStyle = col.accent;
      ctx.fillRect(-3, 30, 6, 4);
      break;
    case 'greatsword':
      ctx.fillStyle = col.metal;
      ctx.fillRect(-3, -6, 6, 46);
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-4, 38, 8, 6);
      break;
    case 'spear':
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(-1, -30, 2, 60);
      ctx.fillStyle = col.metal;
      ctx.beginPath();
      ctx.moveTo(-4, -30); ctx.lineTo(0, -40); ctx.lineTo(4, -30); ctx.closePath();
      ctx.fill();
      break;
    case 'staff':
      ctx.fillStyle = '#6a4a2a';
      ctx.fillRect(-2, -30, 4, 62);
      ctx.fillStyle = col.accent;
      ctx.beginPath(); ctx.arc(0, -32, 6, 0, TAU); ctx.fill();
      break;
    case 'bow':
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(6, 0, 18, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(6, -18); ctx.lineTo(6, 18);
      ctx.stroke();
      break;
    case 'rifle':
    case 'sniper':
      ctx.fillStyle = '#2a2a3a';
      rr(ctx, -2, 0, (weapon === 'sniper' ? 40 : 28), 6, 2);
      ctx.fill();
      ctx.fillStyle = col.metal;
      ctx.fillRect(8, -2, 4, 4);
      break;
    case 'dual_pistol':
      for (const off of [-4, 4]) {
        ctx.save();
        ctx.translate(off, 0);
        ctx.fillStyle = '#2a2a3a';
        rr(ctx, -2, 0, 10, 4, 1);
        ctx.fill();
        ctx.restore();
      }
      break;
    case 'shield':
      // handled on left arm
      break;
    case 'fist':
    default:
      break;
  }
  ctx.restore();
}

function drawWeapon(ctx: Ctx, col: any, weapon: WeaponType, pose: string, t: number) {
  // weapon already drawn in arm; nothing extra
}

function drawFace(ctx: Ctx, col: any, headY: number, pose: string, t: number) {
  const eyeY = headY - 2;
  // eyebrows
  ctx.strokeStyle = col.hairDark;
  ctx.lineWidth = 1.6;
  let browL = -0.1, browR = 0.1;
  if (pose === 'attack') { browL = -0.4; browR = -0.4; }
  if (pose === 'hurt') { browL = 0.4; browR = 0.4; }
  if (pose === 'down') { browL = 0.2; browR = 0.2; }
  // left brow
  ctx.beginPath();
  ctx.moveTo(40, eyeY - 6);
  ctx.lineTo(46, eyeY - 7 + browL * 3);
  ctx.stroke();
  // right brow
  ctx.beginPath();
  ctx.moveTo(54, eyeY - 7 + browR * 3);
  ctx.lineTo(60, eyeY - 6);
  ctx.stroke();

  // eyes
  for (const side of [-1, 1]) {
    const ex = 50 + side * 8;
    const ey = eyeY;
    // sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 5.2, 6.2, 0, 0, TAU);
    ctx.fill();
    // iris
    const irisGrad = ctx.createRadialGradient(ex, ey + 1, 1, ex, ey, 5);
    irisGrad.addColorStop(0, shade(col.eye, 0.3));
    irisGrad.addColorStop(1, col.eye2);
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1, 3.6, 4.6, 0, 0, TAU);
    ctx.fill();
    // pupil
    ctx.fillStyle = '#0a0a1a';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1.5, 1.8, 2.4, 0, 0, TAU);
    ctx.fill();
    // highlights
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(ex - 1.2, ey - 1.2, 1.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(ex + 1.5, ey + 2, 0.7, 0, TAU);
    ctx.fill();
    // eyelid (top)
    ctx.fillStyle = 'rgba(255,220,200,0.0)';
    ctx.strokeStyle = 'rgba(40,20,60,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ex, ey - 1, 5.4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // nose
  ctx.fillStyle = 'rgba(180,100,80,0.35)';
  ctx.beginPath();
  ctx.arc(50, eyeY + 4, 1.2, 0, TAU);
  ctx.fill();

  // mouth
  ctx.strokeStyle = '#c05060';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (pose === 'attack') {
    ctx.arc(50, eyeY + 8, 3, 0, Math.PI);
  } else if (pose === 'hurt') {
    ctx.arc(50, eyeY + 10, 3, Math.PI, TAU);
  } else {
    ctx.moveTo(47, eyeY + 8);
    ctx.quadraticCurveTo(50, eyeY + 9.5, 53, eyeY + 8);
  }
  ctx.stroke();

  // blush
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#ff8aa0';
  ctx.beginPath();
  ctx.ellipse(42, eyeY + 6, 4, 2, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(58, eyeY + 6, 4, 2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---- public draw functions ----
export function drawAnimeChar(ctx: Ctx, spec: AnimeCharSpec, x: number, y: number, size = 96, opts: AnimeDrawOpts = {}) {
  const t = opts.t || 0;
  const pose = opts.pose || 'idle';
  const facing = opts.facing ?? 'right';
  const cacheOn = opts.cache !== false;
  const weapon = opts.weapon || spec?.weapon;
  const specW = weapon ? { ...spec, weapon } : spec;

  if (!cacheOn) {
    ctx.save();
    ctx.translate(x - size / 2, y - size);
    drawChar(ctx, specW, size, { ...opts, pose, facing, t });
    ctx.restore();
    return;
  }

  const frameBucket = Math.floor(t * 8);
  const key = `char:${spec?.id || spec?.name || 'x'}:${pose}:${String(facing)}:${size}:${frameBucket}`;
  let cvs = cacheGet(key);
  if (!cvs) {
    const pad = 8;
    const dim = Math.ceil(size * 2 + pad * 2);
    cvs = makeCanvas(dim, dim);
    if (cvs) {
      const cctx = cvs.getContext('2d');
      if (cctx) {
        cctx.clearRect(0, 0, dim, dim);
        cctx.save();
        cctx.translate(pad, pad);
        drawChar(cctx, specW, size, { ...opts, pose, facing, t: frameBucket / 8 });
        cctx.restore();
      }
    }
    cacheSet(key, cvs);
  }
  if (cvs) {
    const pad = 8;
    const dim = Math.ceil(size * 2 + pad * 2);
    ctx.drawImage(cvs, x - size - pad, y - size - pad, dim, dim);
  }
}

// aliases
export const drawAnimeCharacter = drawAnimeChar;
export const drawCharacter = drawAnimeChar;
export const drawAnimeSprite = drawAnimeChar;

export function drawAnimePortrait(ctx: Ctx, spec: AnimeCharSpec, x: number, y: number, size = 64, opts: AnimeDrawOpts = {}) {
  const col = normColors(spec);
  ctx.save();
  ctx.translate(x, y);
  const s = size / 64;
  ctx.scale(s, s);
  // background circle
  const bg = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  bg.addColorStop(0, shade(col.outfit, 0.2));
  bg.addColorStop(1, shade(col.outfit2, -0.3));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, TAU);
  ctx.fill();
  // head
  ctx.fillStyle = col.skin;
  ctx.beginPath();
  ctx.arc(0, -2, 16, 0, TAU);
  ctx.fill();
  // hair
  ctx.fillStyle = col.hair;
  ctx.beginPath();
  ctx.arc(0, -6, 17, Math.PI, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-17, -6);
  ctx.quadraticCurveTo(0, -22, 17, -6);
  ctx.lineTo(14, -2);
  ctx.quadraticCurveTo(0, -16, -14, -2);
  ctx.closePath();
  ctx.fill();
  // bangs
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-8, -14);
  ctx.lineTo(-4, -4);
  ctx.lineTo(0, -16);
  ctx.lineTo(4, -4);
  ctx.lineTo(8, -14);
  ctx.lineTo(14, -6);
  ctx.quadraticCurveTo(0, 0, -14, -6);
  ctx.fill();
  // eyes
  for (const side of [-1, 1]) {
    const ex = side * 6;
    const ey = -2;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 4, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col.eye2;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1, 2.6, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex - 1, ey - 1, 1, 0, TAU);
    ctx.fill();
  }
  // mouth
  ctx.strokeStyle = '#c05060';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3, 6);
  ctx.quadraticCurveTo(0, 7.5, 3, 6);
  ctx.stroke();
  // rim
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 30, Math.PI * 0.8, Math.PI * 1.4);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ---- presets ----
export const ANIME_PRESETS: AnimeCharSpec[] = [
  { id: 'moba-fighter', name: 'Aria', title: 'Chiến binh MOBA', archetype: 'fighter', weapon: 'greatsword', colors: { outfit: '#4a63e8', outfit2: '#2b3a8a', accent: '#ff6a3d', hair: '#2a1f3d' } },
  { id: 'moba-mage', name: 'Luna', title: 'Pháp sư MOBA', archetype: 'mage', weapon: 'staff', colors: { outfit: '#7a3aff', outfit2: '#3a1a8a', accent: '#6affd6', hair: '#1a0f2d' } },
  { id: 'moba-assassin', name: 'Kaito', title: 'Sát thủ MOBA', archetype: 'assassin', weapon: 'katana', colors: { outfit: '#1a1a2e', outfit2: '#0a0a1a', accent: '#ff3a6a', hair: '#0a0a0a', hairHi: '#3a3a4a' } },
  { id: 'moba-archer', name: 'Maya', title: 'Cung thủ MOBA', archetype: 'archer', weapon: 'bow', colors: { outfit: '#2a6a3a', outfit2: '#1a3a2a', accent: '#ffd93d', hair: '#8a5a2a' } },
  { id: 'moba-tank', name: 'Goro', title: 'Đấu sĩ MOBA', archetype: 'tank', weapon: 'shield', colors: { outfit: '#5a5a6a', outfit2: '#2a2a3a', accent: '#c9d6ff', hair: '#3a2a1a', skin: '#d4a878' } },
  { id: 'warrior-h5', name: 'Ryu', title: 'Chiến binh H5', archetype: 'warrior', weapon: 'greatsword', colors: { outfit: '#8a3a2a', outfit2: '#4a1a1a', accent: '#ffd93d', hair: '#1a0f0a' } },
  { id: 'pubg-soldier', name: 'Echo', title: 'Lính PUBG', archetype: 'soldier', weapon: 'rifle', colors: { outfit: '#4a5a3a', outfit2: '#2a3a1a', accent: '#6affd6', hair: '#2a2a1a' } },
  { id: 'pubg-sniper', name: 'Viper', title: 'Xạ thủ PUBG', archetype: 'sniper', weapon: 'sniper', colors: { outfit: '#3a3a4a', outfit2: '#1a1a2a', accent: '#5ad6ff', hair: '#1a1a1a' } },
  { id: 'gta-civilian', name: 'Nico', title: 'Dân GTA', archetype: 'civilian', weapon: 'fist', colors: { outfit: '#d6a060', outfit2: '#8a6a3a', accent: '#5ad6ff', hair: '#3a2a1a' } },
  { id: 'gta-police', name: 'Rex', title: 'Cảnh sát GTA', archetype: 'police', weapon: 'pistol' as any, colors: { outfit: '#2a3a8a', outfit2: '#1a2a5a', accent: '#c9d6ff', hair: '#1a1a1a' } },
  { id: 'survival-hero', name: 'Zoe', title: 'Anh hùng sinh tồn', archetype: 'hero', weapon: 'dual_pistol', colors: { outfit: '#ff6a3d', outfit2: '#8a2a1a', accent: '#ffd93d', hair: '#ff3a6a' } },
  { id: 'arcade-boss', name: 'Oni', title: 'Boss arcade', archetype: 'boss', weapon: 'spear', colors: { outfit: '#8a1a3a', outfit2: '#3a0a1a', accent: '#ff3a3a', hair: '#ff0033', skin: '#d4a878' } },
  { id: 'arcade-monster', name: 'Slime', title: 'Quái arcade', archetype: 'monster', weapon: 'fist', colors: { outfit: '#3aff6a', outfit2: '#1a8a3a', accent: '#6affd6', hair: '#1a5a2a', skin: '#a8ff9a' } },
];

// fix weapon type for police (use rifle slot but draw pistol-like via fist fallback? use dual_pistol)
ANIME_PRESETS[9].weapon = 'dual_pistol';

export const PRESETS = ANIME_PRESETS;
export const CHARACTERS = ANIME_PRESETS;
export const CHARS = ANIME_PRESETS;
export const animePresets = ANIME_PRESETS;

// helper exports
export function getAnimePreset(id: string): AnimeCharSpec | undefined {
  return ANIME_PRESETS.find((p) => p.id === id);
}

export function listWeapons(): WeaponType[] { return [...WEAPONS]; }

// default export
export default { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS };
