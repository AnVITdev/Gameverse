// Shared anime character renderer for GameVerse.
// Cel-shaded, multi-layer hair/face/outfit, weapons, poses, HiDPI cache.

import { Ctx, TAU, clamp, lerp } from './core';

export type WeaponType =
  | 'katana' | 'greatsword' | 'spear' | 'rifle' | 'sniper'
  | 'dual_pistol' | 'staff' | 'bow' | 'shield' | 'fist' | 'none';

export type HairStyle = 'bangs' | 'long' | 'twin' | 'pony' | 'bob' | 'spiky' | 'bun' | 'short' | 'hime' | 'swept';
export type OutfitStyle = 'pleated' | 'coat' | 'dress' | 'armor' | 'hoodie' | 'suit' | 'kimono' | 'robe' | 'jacket';
export type AccessoryStyle = 'none' | 'headband' | 'glasses' | 'catears' | 'horns' | 'halo' | 'mask' | 'headphones' | 'scarf' | 'crown' | 'hairpin';

export const HAIR_STYLES: HairStyle[] = ['bangs', 'long', 'twin', 'pony', 'bob', 'spiky', 'bun', 'short', 'hime', 'swept'];
export const OUTFIT_STYLES: OutfitStyle[] = ['pleated', 'coat', 'dress', 'armor', 'hoodie', 'suit', 'kimono', 'robe', 'jacket'];
export const ACCESSORY_STYLES: AccessoryStyle[] = ['none', 'headband', 'glasses', 'catears', 'horns', 'halo', 'mask', 'headphones', 'scarf', 'crown', 'hairpin'];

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
  hairStyle?: HairStyle;
  outfitStyle?: OutfitStyle;
  accessory?: AccessoryStyle;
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

  // 2.5D shadow: tilted in the direction of light, with dark areas close to the feet
  ctx.save();
  ctx.globalAlpha = 0.4;
  const shGrad = ctx.createRadialGradient(55, 93, 2, 55, 93, 38);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.26)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(55, 93, 34, 10, -0.14, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(50, 94, 15, 4, 0, 0, TAU);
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

  const headY = 26 + breathe * 0.6;
  const hairStyle = (spec.hairStyle || 'bangs') as HairStyle;
  const outfitStyle = (spec.outfitStyle || 'pleated') as OutfitStyle;
  const accessory = (spec.accessory || 'none') as AccessoryStyle;

  // --- long hair behind the body ---
  drawHairBackLayer(ctx, col, headY, hairStyle);

  // --- legs ---
  const legY = 58 + breathe * 0.3;
  // left leg
  drawLeg(ctx, col, 40, legY, pose, legSwing, 'left');
  // right leg
  drawLeg(ctx, col, 60, legY, pose, -legSwing, 'right');

  // --- torso ---
  drawTorso(ctx, col, pose, breathe, t, outfitStyle);

  // --- arms ---
  drawArm(ctx, col, 34, 46 + breathe * 0.3, pose, armSwing, weapon, 'left', t);
  drawArm(ctx, col, 66, 46 + breathe * 0.3, pose, -armSwing, weapon, 'right', t);

  // --- head ---
  // neck (darkens towards the inside to create depth)
  const neckG = ctx.createLinearGradient(46, 0, 54, 0);
  neckG.addColorStop(0, shade(col.skin, -0.06));
  neckG.addColorStop(0.5, col.skin);
  neckG.addColorStop(1, shade(col.skin, -0.24));
  ctx.fillStyle = neckG;
  ctx.fillRect(46, 38 + breathe * 0.3, 8, 10);
  // The shadow of the chin falls on the neck
  ctx.fillStyle = 'rgba(60,26,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(50, 40 + breathe * 0.3, 7, 3.2, 0, 0, TAU);
  ctx.fill();
  // head
  const headGrad = ctx.createRadialGradient(44, headY - 4, 4, 50, headY, 18);
  headGrad.addColorStop(0, shade(col.skin, 0.18));
  headGrad.addColorStop(1, col.skin);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(50, headY, 17, 19, 0, 0, TAU);
  ctx.fill();
  // light block on the left, dark on the right (diagonal light)
  const faceVol = ctx.createLinearGradient(33, 0, 67, 0);
  faceVol.addColorStop(0, 'rgba(255,255,255,0.14)');
  faceVol.addColorStop(0.45, 'rgba(255,255,255,0)');
  faceVol.addColorStop(1, 'rgba(70,30,60,0.2)');
  ctx.fillStyle = faceVol;
  ctx.beginPath();
  ctx.ellipse(50, headY, 17, 19, 0, 0, TAU);
  ctx.fill();
  // The shadow of her hair falls on her forehead
  ctx.fillStyle = 'rgba(50,22,44,0.16)';
  ctx.beginPath();
  ctx.ellipse(50, headY - 8, 15, 4.4, 0, 0, TAU);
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
  // cel-shaded head border
  ctx.strokeStyle = 'rgba(26,14,44,0.5)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(50, headY, 17, 19, 0, 0, TAU);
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
  drawHairFrontLayer(ctx, col, headY, hairStyle);

  // hair on the bangs
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) {
    const hx = 38 + i * 7;
    ctx.beginPath();
    ctx.moveTo(hx, headY - 16);
    ctx.lineTo(hx + 1.5, headY - 6);
    ctx.stroke();
  }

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
  drawAccessory(ctx, col, headY, accessory, t);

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

function drawTorso(ctx: Ctx, col: any, pose: string, breathe: number, t: number, outfitStyle: OutfitStyle = 'pleated') {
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

  // shadow under the chest, creating depth
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(50, y + 14, 13, 4.5, 0, 0, TAU);
  ctx.fill();
  // light streak on the left side of the shirt
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(37, y - 4);
  ctx.quadraticCurveTo(35.5, y + 8, 37, y + 18);
  ctx.stroke();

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

  // Fabric folds + zipper
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 0.9;
  for (const fx of [40, 50, 60]) {
    ctx.beginPath();
    ctx.moveTo(fx, y + 2);
    ctx.quadraticCurveTo(fx + 1.5, y + 10, fx, y + 17);
    ctx.stroke();
  }
  ctx.strokeStyle = col.accent;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(50, y - 4);
  ctx.lineTo(50, y + 14);
  ctx.stroke();

  // belt
  ctx.fillStyle = col.metal;
  rr(ctx, 36, y + 16, 28, 6, 3);
  ctx.fill();
  ctx.fillStyle = col.accent;
  ctx.fillRect(46, y + 17, 8, 4);

  drawOutfitLower(ctx, col, y, outfitStyle);
  drawOutfitTop(ctx, col, y, outfitStyle);
}

// ---------------------------------------------------------------- styles

function drawHairBackLayer(ctx: Ctx, col: any, headY: number, style: HairStyle) {
  ctx.save();
  if (style === 'long' || style === 'hime') {
    ctx.fillStyle = col.hairDark;
    ctx.beginPath();
    ctx.moveTo(31, headY - 6);
    ctx.quadraticCurveTo(20, headY + 22, 24, headY + (style === 'hime' ? 52 : 46));
    ctx.quadraticCurveTo(32, headY + 58, 40, headY + 42);
    ctx.lineTo(60, headY + 42);
    ctx.quadraticCurveTo(68, headY + 58, 76, headY + (style === 'hime' ? 52 : 46));
    ctx.quadraticCurveTo(80, headY + 22, 69, headY - 6);
    ctx.quadraticCurveTo(50, headY - 28, 31, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.hair;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50 + side * 15, headY - 4);
      ctx.quadraticCurveTo(50 + side * 25, headY + 30, 50 + side * 22, headY + 44);
      ctx.quadraticCurveTo(50 + side * 13, headY + 36, 50 + side * 12, headY + 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'twin') {
    for (const side of [-1, 1]) {
      ctx.fillStyle = col.hairDark;
      ctx.beginPath();
      ctx.moveTo(50 + side * 15, headY - 4);
      ctx.quadraticCurveTo(50 + side * 34, headY + 6, 50 + side * 30, headY + 34);
      ctx.quadraticCurveTo(50 + side * 26, headY + 48, 50 + side * 20, headY + 40);
      ctx.quadraticCurveTo(50 + side * 24, headY + 20, 50 + side * 19, headY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col.hair;
      ctx.beginPath();
      ctx.ellipse(50 + side * 26, headY + 2, 5, 4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.arc(50 + side * 26, headY + 2, 2.2, 0, TAU);
      ctx.fill();
    }
  } else if (style === 'pony') {
    ctx.fillStyle = col.hairDark;
    ctx.beginPath();
    ctx.moveTo(63, headY - 8);
    ctx.quadraticCurveTo(84, headY + 2, 80, headY + 30);
    ctx.quadraticCurveTo(74, headY + 48, 68, headY + 38);
    ctx.quadraticCurveTo(74, headY + 16, 64, headY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.accent;
    ctx.beginPath();
    ctx.arc(65, headY - 5, 3.4, 0, TAU);
    ctx.fill();
  } else if (style === 'bob') {
    ctx.fillStyle = col.hairDark;
    ctx.beginPath();
    ctx.moveTo(30, headY - 6);
    ctx.quadraticCurveTo(24, headY + 16, 34, headY + 18);
    ctx.lineTo(66, headY + 18);
    ctx.quadraticCurveTo(76, headY + 16, 70, headY - 6);
    ctx.quadraticCurveTo(50, headY - 28, 30, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'spiky') {
    ctx.fillStyle = col.hairDark;
    ctx.beginPath();
    ctx.moveTo(31, headY - 6);
    for (let i = 0; i < 5; i++) {
      const bx = 32 + i * 9;
      ctx.lineTo(bx + 4, headY - 30 - (i % 2) * 5);
      ctx.lineTo(bx + 9, headY - 14);
    }
    ctx.lineTo(69, headY - 6);
    ctx.quadraticCurveTo(50, headY - 2, 31, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'bun') {
    ctx.fillStyle = col.hairDark;
    ctx.beginPath();
    ctx.arc(50, headY - 22, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col.hair;
    ctx.beginPath();
    ctx.arc(50, headY - 23, 7.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col.accent;
    ctx.fillRect(42, headY - 20, 16, 2.5);
  }
  ctx.restore();
}

function drawHairFrontLayer(ctx: Ctx, col: any, headY: number, style: HairStyle) {
  if (style === 'bangs' || style === 'long' || style === 'pony' || style === 'bob' || style === 'bun' || style === 'short') {
    return;
  }
  ctx.save();
  ctx.fillStyle = col.hair;
  if (style === 'hime') {
    // bangs across the forehead
    ctx.beginPath();
    ctx.moveTo(33, headY - 8);
    ctx.lineTo(35, headY - 4);
    ctx.lineTo(65, headY - 4);
    ctx.lineTo(67, headY - 8);
    ctx.quadraticCurveTo(50, headY - 22, 33, headY - 8);
    ctx.closePath();
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50 + side * 16, headY - 6);
      ctx.lineTo(50 + side * 17, headY + 14);
      ctx.lineTo(50 + side * 12, headY + 12);
      ctx.lineTo(50 + side * 12, headY - 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'spiky') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const bx = 33 + i * 5.6;
      ctx.lineTo(bx, headY - 10 - (i % 2) * 8);
      ctx.lineTo(bx + 3, headY - 4);
    }
    ctx.lineTo(67, headY - 8);
    ctx.quadraticCurveTo(50, headY - 18, 33, headY - 8);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'swept') {
    ctx.beginPath();
    ctx.moveTo(33, headY - 8);
    ctx.quadraticCurveTo(40, headY - 24, 54, headY - 20);
    ctx.quadraticCurveTo(64, headY - 16, 67, headY - 8);
    ctx.quadraticCurveTo(52, headY - 6, 44, headY - 2);
    ctx.quadraticCurveTo(38, headY - 2, 33, headY - 8);
    ctx.closePath();
    ctx.fill();
  }
  if (style === 'twin') {
    ctx.beginPath();
    ctx.moveTo(33, headY - 8);
    ctx.lineTo(40, headY - 20);
    ctx.lineTo(46, headY - 6);
    ctx.lineTo(50, headY - 20);
    ctx.lineTo(56, headY - 6);
    ctx.lineTo(62, headY - 18);
    ctx.lineTo(67, headY - 8);
    ctx.quadraticCurveTo(50, headY - 2, 33, headY - 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawOutfitLower(ctx: Ctx, col: any, y: number, style: OutfitStyle) {
  ctx.save();
  if (style === 'dress') {
    ctx.fillStyle = shade(col.outfit2, -0.08);
    ctx.beginPath();
    ctx.moveTo(35, y + 18);
    ctx.lineTo(24, y + 38);
    ctx.lineTo(76, y + 38);
    ctx.lineTo(65, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.accent;
    ctx.fillRect(24, y + 36, 52, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const xx = 36 + i * 14;
      ctx.beginPath();
      ctx.moveTo(xx, y + 20);
      ctx.lineTo(xx - 4 - i, y + 35);
      ctx.stroke();
    }
  } else if (style === 'coat' || style === 'robe' || style === 'jacket') {
    const len = style === 'robe' ? 48 : style === 'coat' ? 44 : 34;
    ctx.fillStyle = shade(col.outfit2, -0.12);
    ctx.beginPath();
    ctx.moveTo(34, y + 18);
    ctx.lineTo(28 - (style === 'robe' ? 4 : 0), y + len);
    ctx.lineTo(46, y + len - 4);
    ctx.lineTo(50, y + 26);
    ctx.lineTo(54, y + len - 4);
    ctx.lineTo(72 + (style === 'robe' ? 4 : 0), y + len);
    ctx.lineTo(66, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(50, y + 18);
    ctx.lineTo(50, y + 30);
    ctx.stroke();
    if (style === 'robe') {
      ctx.fillStyle = col.accent;
      ctx.fillRect(30, y + len - 8, 40, 3);
    }
  } else if (style === 'armor') {
    ctx.fillStyle = shade(col.metal, -0.18);
    ctx.beginPath();
    ctx.moveTo(35, y + 18);
    ctx.lineTo(30, y + 34);
    ctx.lineTo(50, y + 42);
    ctx.lineTo(70, y + 34);
    ctx.lineTo(65, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(50, y + 20);
    ctx.lineTo(50, y + 40);
    ctx.stroke();
  } else if (style === 'hoodie') {
    ctx.fillStyle = shade(col.outfit2, -0.05);
    ctx.beginPath();
    ctx.moveTo(33, y + 18);
    ctx.lineTo(31, y + 32);
    ctx.lineTo(69, y + 32);
    ctx.lineTo(67, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50 + side * 6, y - 2);
      ctx.lineTo(50 + side * 7, y + 10);
      ctx.stroke();
    }
  } else if (style === 'suit') {
    ctx.fillStyle = shade(col.outfit2, -0.12);
    ctx.beginPath();
    ctx.moveTo(35, y + 18);
    ctx.lineTo(33, y + 32);
    ctx.lineTo(67, y + 32);
    ctx.lineTo(65, y + 18);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'kimono') {
    ctx.fillStyle = shade(col.outfit2, -0.05);
    ctx.beginPath();
    ctx.moveTo(34, y + 18);
    ctx.lineTo(31, y + 40);
    ctx.lineTo(69, y + 40);
    ctx.lineTo(66, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.accent;
    ctx.fillRect(34, y + 14, 32, 6);
    ctx.fillRect(30, y + 34, 40, 3);
  } else {
    // default pleated skirt
    ctx.fillStyle = shade(col.outfit2, -0.1);
    ctx.beginPath();
    ctx.moveTo(34, y + 20);
    ctx.lineTo(30, y + 34);
    ctx.lineTo(70, y + 34);
    ctx.lineTo(66, y + 20);
    ctx.closePath();
    ctx.fill();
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
  ctx.restore();
}

function drawOutfitTop(ctx: Ctx, col: any, y: number, style: OutfitStyle) {
  if (style === 'pleated' || style === 'dress' || style === 'armor') return;
  ctx.save();
  if (style === 'suit' || style === 'coat' || style === 'jacket') {
    // lapel and tie
    ctx.fillStyle = shade(col.outfit, 0.28);
    ctx.beginPath();
    ctx.moveTo(40, y - 8);
    ctx.lineTo(50, y + 4);
    ctx.lineTo(46, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(60, y - 8);
    ctx.lineTo(50, y + 4);
    ctx.lineTo(54, y - 8);
    ctx.closePath();
    ctx.fill();
    if (style === 'suit') {
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.moveTo(48, y - 5);
      ctx.lineTo(52, y - 5);
      ctx.lineTo(53.5, y + 12);
      ctx.lineTo(50, y + 16);
      ctx.lineTo(46.5, y + 12);
      ctx.closePath();
      ctx.fill();
    }
    if (style === 'jacket') {
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(50, y + 4);
      ctx.lineTo(50, y + 20);
      ctx.stroke();
    }
  } else if (style === 'hoodie') {
    // hood behind the neck
    ctx.fillStyle = shade(col.outfit2, -0.1);
    ctx.beginPath();
    ctx.ellipse(50, y - 10, 17, 8, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    rr(ctx, 40, y + 10, 20, 9, 4);
    ctx.fill();
  } else if (style === 'kimono') {
    ctx.strokeStyle = shade(col.outfit, 0.35);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(40, y - 8);
    ctx.lineTo(56, y + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(60, y - 8);
    ctx.lineTo(44, y + 8);
    ctx.stroke();
  } else if (style === 'robe') {
    ctx.fillStyle = shade(col.outfit, 0.2);
    ctx.beginPath();
    ctx.moveTo(38, y - 8);
    ctx.lineTo(50, y + 6);
    ctx.lineTo(62, y - 8);
    ctx.lineTo(62, y - 3);
    ctx.lineTo(50, y + 10);
    ctx.lineTo(38, y - 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawAccessory(ctx: Ctx, col: any, headY: number, style: AccessoryStyle, t: number) {
  if (style === 'none') return;
  ctx.save();
  if (style === 'headband') {
    ctx.fillStyle = col.accent;
    rr(ctx, 32, headY - 14, 36, 5, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(66, headY - 12);
    ctx.lineTo(78, headY - 6 + Math.sin(t * 4) * 2);
    ctx.lineTo(68, headY - 8);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'glasses') {
    ctx.strokeStyle = '#20263a';
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      rr(ctx, 50 + side * 8 - 5.5, headY - 8, 11, 8, 3);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(45, headY - 4);
    ctx.lineTo(55, headY - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(160,220,255,0.22)';
    for (const side of [-1, 1]) {
      rr(ctx, 50 + side * 8 - 5, headY - 7.5, 10, 7, 2.5);
      ctx.fill();
    }
  } else if (style === 'catears') {
    ctx.fillStyle = col.hair;
    for (const side of [-1, 1]) {
      const bx = 50 + side * 11;
      ctx.beginPath();
      ctx.moveTo(bx - 6, headY - 16);
      ctx.lineTo(bx + side * 3, headY - 31);
      ctx.lineTo(bx + 6, headY - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff9ab8';
      ctx.beginPath();
      ctx.moveTo(bx - 3, headY - 18);
      ctx.lineTo(bx + side * 2, headY - 27);
      ctx.lineTo(bx + 3, headY - 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col.hair;
    }
  } else if (style === 'horns') {
    ctx.fillStyle = col.accent;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50 + side * 10, headY - 16);
      ctx.quadraticCurveTo(50 + side * 22, headY - 24, 50 + side * 18, headY - 34);
      ctx.quadraticCurveTo(50 + side * 14, headY - 22, 50 + side * 6, headY - 17);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'halo') {
    ctx.strokeStyle = 'rgba(255,230,140,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(50, headY - 30, 16, 5, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,200,0.35)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(50, headY - 30, 16, 5, 0, 0, TAU);
    ctx.stroke();
  } else if (style === 'mask') {
    ctx.fillStyle = 'rgba(20,22,38,0.92)';
    ctx.beginPath();
    ctx.moveTo(38, headY + 3);
    ctx.quadraticCurveTo(50, headY + 16, 62, headY + 3);
    ctx.lineTo(60, headY + 12);
    ctx.quadraticCurveTo(50, headY + 20, 40, headY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(42, headY + 6);
    ctx.lineTo(58, headY + 6);
    ctx.stroke();
  } else if (style === 'headphones') {
    ctx.strokeStyle = col.metal;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(50, headY - 4, 22, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = shade(col.outfit, 0.25);
      rr(ctx, 50 + side * 22 - 5, headY - 6, 10, 14, 4);
      ctx.fill();
      ctx.fillStyle = col.accent;
      rr(ctx, 50 + side * 22 - 2, headY - 2, 4, 6, 2);
      ctx.fill();
    }
  } else if (style === 'scarf') {
    ctx.fillStyle = col.accent;
    rr(ctx, 38, headY + 12, 24, 8, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(58, headY + 16);
    ctx.lineTo(66, headY + 30);
    ctx.lineTo(60, headY + 32);
    ctx.lineTo(53, headY + 18);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'crown') {
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.moveTo(37, headY - 18);
    ctx.lineTo(41, headY - 27);
    ctx.lineTo(46, headY - 20);
    ctx.lineTo(50, headY - 30);
    ctx.lineTo(54, headY - 20);
    ctx.lineTo(59, headY - 27);
    ctx.lineTo(63, headY - 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.accent;
    ctx.beginPath();
    ctx.arc(50, headY - 21, 2.2, 0, TAU);
    ctx.fill();
  } else if (style === 'hairpin') {
    ctx.fillStyle = col.accent;
    const px = 61;
    const py = headY - 12;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(a) * 4, py + Math.sin(a) * 4, 4, 1.6, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawLeg(ctx: Ctx, col: any, x: number, y: number, pose: string, swing: number, side: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((swing * Math.PI) / 180);
  // thigh: cylindrical tube with left light and right dark block
  const thighG = ctx.createLinearGradient(-5, 0, 5, 0);
  thighG.addColorStop(0, shade(col.pants, 0.22));
  thighG.addColorStop(0.5, col.pants);
  thighG.addColorStop(1, shade(col.pants, -0.32));
  ctx.fillStyle = thighG;
  rr(ctx, -5, 0, 10, 18, 4);
  ctx.fill();
  // shin
  const shinG = ctx.createLinearGradient(-4, 0, 4, 0);
  shinG.addColorStop(0, shade(col.pants, 0.06));
  shinG.addColorStop(1, shade(col.pants, -0.38));
  ctx.fillStyle = shinG;
  rr(ctx, -4, 18, 8, 16, 3);
  ctx.fill();
  // boot
  const bootG = ctx.createLinearGradient(-6, 0, 6, 0);
  bootG.addColorStop(0, shade(col.boots, 0.3));
  bootG.addColorStop(0.5, col.boots);
  bootG.addColorStop(1, shade(col.boots, -0.2));
  ctx.fillStyle = bootG;
  rr(ctx, -6, 32, 12, 8, 3);
  ctx.fill();
  // dark border around the shin
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 0.8;
  rr(ctx, -4, 18, 8, 16, 3);
  ctx.stroke();
  // boot highlight
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(-4, 33, 4, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-6, 38, 12, 2);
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
  // upper arm: cylindrical block
  const armG = ctx.createLinearGradient(-4, 0, 4, 0);
  armG.addColorStop(0, shade(col.outfit, 0.26));
  armG.addColorStop(0.55, col.outfit);
  armG.addColorStop(1, shade(col.outfit, -0.3));
  ctx.fillStyle = armG;
  rr(ctx, -4, 0, 8, 14, 3);
  ctx.fill();
  // forearm
  const foreG = ctx.createLinearGradient(-3, 0, 3, 0);
  foreG.addColorStop(0, shade(col.outfit, 0.1));
  foreG.addColorStop(1, shade(col.outfit, -0.34));
  ctx.fillStyle = foreG;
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

  // eyes: large iris, eyelashes and two anime-style highlights
  for (const side of [-1, 1]) {
    const ex = 50 + side * 8;
    const ey = eyeY;
    // sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 5.3, 6.2, 0, 0, TAU);
    ctx.fill();
    // iris
    const irisGrad = ctx.createRadialGradient(ex, ey + 1, 1, ex, ey, 5.4);
    irisGrad.addColorStop(0, shade(col.eye, 0.42));
    irisGrad.addColorStop(0.55, col.eye);
    irisGrad.addColorStop(1, col.eye2);
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 0.6, 4.5, 5.4, 0, 0, TAU);
    ctx.fill();
    // light ring at the bottom of the eye
    ctx.strokeStyle = shade(col.eye, 0.5);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1.6, 3, 3.8, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    // pupil
    ctx.fillStyle = '#090912';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1.2, 2.2, 3, 0, 0, TAU);
    ctx.fill();
    // highlights
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(ex - 1.4, ey - 1.4, 1.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(ex + 1.6, ey + 2.2, 0.8, 0, TAU);
    ctx.fill();
    // Upper eyelid: only draw the upper arc, gradually darkening towards the corner of the eye
    ctx.strokeStyle = 'rgba(34,16,52,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ex, ey - 0.4, 5.4, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
    // short eyelash ends at the outer corner
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ex + side * 4.4, ey - 3.6);
    ctx.lineTo(ex + side * 6.4, ey - 5.2);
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
    ctx.drawImage(cvs, x - size / 2 - pad, y - size - pad, dim, dim);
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
  { id: 'moba-fighter', name: 'Aria', title: 'MOBA Warrior', archetype: 'fighter', weapon: 'greatsword', colors: { outfit: '#4a63e8', outfit2: '#2b3a8a', accent: '#ff6a3d', hair: '#2a1f3d' } },
  { id: 'moba-mage', name: 'Luna', title: 'MOBA Mage', archetype: 'mage', weapon: 'staff', colors: { outfit: '#7a3aff', outfit2: '#3a1a8a', accent: '#6affd6', hair: '#1a0f2d' } },
  { id: 'moba-assassin', name: 'Kaito', title: 'MOBA Assassin', archetype: 'assassin', weapon: 'katana', colors: { outfit: '#1a1a2e', outfit2: '#0a0a1a', accent: '#ff3a6a', hair: '#0a0a0a', hairHi: '#3a3a4a' } },
  { id: 'moba-archer', name: 'Maya', title: 'MOBA Archer', archetype: 'archer', weapon: 'bow', colors: { outfit: '#2a6a3a', outfit2: '#1a3a2a', accent: '#ffd93d', hair: '#8a5a2a' } },
  { id: 'moba-tank', name: 'Goro', title: 'MOBA Fighter', archetype: 'tank', weapon: 'shield', colors: { outfit: '#5a5a6a', outfit2: '#2a2a3a', accent: '#c9d6ff', hair: '#3a2a1a', skin: '#d4a878' } },
  { id: 'warrior-h5', name: 'Ryu', title: 'H5 Warrior', archetype: 'warrior', weapon: 'greatsword', colors: { outfit: '#8a3a2a', outfit2: '#4a1a1a', accent: '#ffd93d', hair: '#1a0f0a' } },
  { id: 'pubg-soldier', name: 'Echo', title: 'PUBG Soldier', archetype: 'soldier', weapon: 'rifle', colors: { outfit: '#4a5a3a', outfit2: '#2a3a1a', accent: '#6affd6', hair: '#2a2a1a' } },
  { id: 'pubg-sniper', name: 'Viper', title: 'PUBG Marksman', archetype: 'sniper', weapon: 'sniper', colors: { outfit: '#3a3a4a', outfit2: '#1a1a2a', accent: '#5ad6ff', hair: '#1a1a1a' } },
  { id: 'gta-civilian', name: 'Nico', title: 'City Citizen', archetype: 'civilian', weapon: 'fist', colors: { outfit: '#d6a060', outfit2: '#8a6a3a', accent: '#5ad6ff', hair: '#3a2a1a' } },
  { id: 'gta-police', name: 'Rex', title: 'City Cop', archetype: 'police', weapon: 'pistol' as any, colors: { outfit: '#2a3a8a', outfit2: '#1a2a5a', accent: '#c9d6ff', hair: '#1a1a1a' } },
  { id: 'survival-hero', name: 'Zoe', title: 'Survival Hero', archetype: 'hero', weapon: 'dual_pistol', colors: { outfit: '#ff6a3d', outfit2: '#8a2a1a', accent: '#ffd93d', hair: '#ff3a6a' } },
  { id: 'arcade-boss', name: 'Oni', title: 'Boss arcade', archetype: 'boss', weapon: 'spear', colors: { outfit: '#8a1a3a', outfit2: '#3a0a1a', accent: '#ff3a3a', hair: '#ff0033', skin: '#d4a878' } },
  { id: 'arcade-monster', name: 'Slime', title: 'Arcade Monster', archetype: 'monster', weapon: 'fist', colors: { outfit: '#3aff6a', outfit2: '#1a8a3a', accent: '#6affd6', hair: '#1a5a2a', skin: '#a8ff9a' } },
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
