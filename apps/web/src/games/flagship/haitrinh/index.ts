// Hải Trình Huyền Thoại — flagship phiêu lưu biển cả 2.5D (canvas thuần + WebAudio).
// Giao diện, renderer thế giới mở, HUD, hải đồ, bách khoa 100 tính năng, cảng, cài đặt, lưu tự động.
// Đồ hoạ sprite: bộ tài nguyên MIỄN PHÍ CC0 của Kenney (kenney.nl) — Pirate Pack, Fish Pack,
// Foliage Pack, Tower Defense (Top-Down), Particle Pack; atlas nhúng trong sprites.ts (chạy cả offline).
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect,
  Particles, markPlayed, recordScore, fmt,
} from '../../../engine/core';
import { glass, glowText, vignette, grain } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import {
  HS, Input, GameEvent, Weather, Diff, Island, Enemy, GoodId, UpgradeKey, Bounty, FishSpot, IslandKind,
  createGame, update, interact, fishAction, fireAt, fireAuto, useBarrage, useWhirl, useRepair,
  sellGood, buyGood, sellAllGoods, buyProvision, repairAtPort, upgradeShip, hireCrew, payBounty, claimBounty,
  getRumor, marketRows, goodPrice, upgradeCost, serializeState, deserializeState, drainEvents, dateKey,
  gameScore, legendRank, shipMaxHp, cargoCapOf, cargoUsed, cannonDmgOf, reloadTimeOf, titleOf, xpNeed,
  hasRelic, isNight, portNear, fishSpotNear, nearestEnemy, mainProgress, questText, dist,
  ISLANDS, ISLAND_BY_ID, GOODS, GOOD_BY_ID, RELICS, RELIC_BY_ID, CHESTS, FISH_SPOTS, FISH_BY_ID,
  WEATHER_LABEL, DIFF_LABEL, UPGRADES, ENEMY_DEFS, WHIRLPOOLS, CURRENTS, ROCKS, WORLD,
  FEATURES, GROUPS, FeatureGroup, SAVE_VERSION, CHEST_COUNT,
} from './logic';
import { ATLAS_URL, FRAMES } from './sprites';

const W = 1280, H = 720;
const FONT = `'Be Vietnam Pro', system-ui, sans-serif`;

// ---------- Bố cục nút ----------
const R = {
  play: { x: 470, y: 420, w: 340, h: 62 } as Rect,
  fresh: { x: 470, y: 492, w: 164, h: 42 } as Rect,
  daily: { x: 646, y: 492, w: 164, h: 42 } as Rect,
  codexMenu: { x: 470, y: 542, w: 164, h: 42 } as Rect,
  settingsMenu: { x: 646, y: 542, w: 164, h: 42 } as Rect,
  diffChip: (i: number): Rect => ({ x: 470 + i * 116, y: 372, w: 108, h: 34 }),
  hudMap: { x: 962, y: 14, w: 38, h: 38 } as Rect,
  hudCodex: { x: 1004, y: 14, w: 38, h: 38 } as Rect,
  hudPause: { x: 1046, y: 14, w: 38, h: 38 } as Rect,
  minimap: { x: W - 176, y: 62, w: 162, h: 162 } as Rect,
  panelClose: { x: 1092, y: 100, w: 56, h: 36 } as Rect,
  codexClose: { x: 1136, y: 72, w: 62, h: 32 } as Rect,
  codexTab: (i: number): Rect => ({ x: 88 + i * 160, y: 112, w: 152, h: 36 }),
  mapClose: { x: 1084, y: 76, w: 56, h: 32 } as Rect,
  portTab: (i: number): Rect => ({ x: 140 + i * 168, y: 104, w: 160, h: 38 }),
  rowBuy: (i: number): Rect => ({ x: 742, y: 168 + i * 48, w: 84, h: 34 }),
  rowSell: (i: number): Rect => ({ x: 834, y: 168 + i * 48, w: 84, h: 34 }),
  rowSellAll: (i: number): Rect => ({ x: 926, y: 168 + i * 48, w: 96, h: 34 }),
  upgBtn: (i: number): Rect => ({ x: 150 + i * 208, y: 288, w: 180, h: 38 }),
  repair: { x: 150, y: 470, w: 200, h: 42 } as Rect,
  hire: { x: 362, y: 470, w: 200, h: 42 } as Rect,
  fine: { x: 574, y: 470, w: 200, h: 42 } as Rect,
  buyFood: { x: 150, y: 522, w: 200, h: 38 } as Rect,
  buyWood: { x: 362, y: 522, w: 200, h: 38 } as Rect,
  rumorBtn: { x: 160, y: 420, w: 240, h: 44 } as Rect,
  tavernHire: { x: 420, y: 420, w: 220, h: 44 } as Rect,
  bountyClaim: (i: number): Rect => ({ x: 928, y: 186 + i * 92, w: 168, h: 40 }),
  pauseResume: { x: 490, y: 378, w: 300, h: 54 } as Rect,
  pauseCodex: { x: 490, y: 444, w: 300, h: 44 } as Rect,
  pauseMenu: { x: 490, y: 500, w: 300, h: 44 } as Rect,
  pauseSettings: { x: 490, y: 556, w: 300, h: 44 } as Rect,
  setRow: (i: number): Rect => ({ x: 420, y: 236 + i * 54, w: 440, h: 42 }),
  setClose: { x: 540, y: 500, w: 200, h: 44 } as Rect,
  doneAgain: { x: 470, y: 566, w: 340, h: 52 } as Rect,
  doneMenu: { x: 470, y: 628, w: 340, h: 44 } as Rect,
};
// Nút chạm (chỉ hiện khi pointer: coarse)
const T = {
  left: { x: 24, y: 598, w: 78, h: 84 } as Rect,
  right: { x: 110, y: 598, w: 78, h: 84 } as Rect,
  q: { x: 956, y: 538, w: 58, h: 46 } as Rect,
  t: { x: 1018, y: 538, w: 58, h: 46 } as Rect,
  r: { x: 1080, y: 538, w: 58, h: 46 } as Rect,
  anchor: { x: 1142, y: 538, w: 58, h: 46 } as Rect,
  boost: { x: 1204, y: 538, w: 54, h: 46 } as Rect,
  fire: { x: 1006, y: 602, w: 88, h: 80 } as Rect,
  sail: { x: 1100, y: 602, w: 86, h: 80 } as Rect,
  interact: { x: 1192, y: 602, w: 66, h: 80 } as Rect,
};

interface Settings { sound: boolean; shake: boolean; reduce: boolean; post: boolean; }
const DEFAULT_SETTINGS: Settings = { sound: true, shake: true, reduce: false, post: true };

// ---------- Bảng màu đảo ----------
interface IPal { sand: string; top: string; cliff: string; accent: string; glow: string; }
const IPAL: Record<IslandKind, IPal> = {
  port: { sand: '#ecd9a8', top: '#4f9e5c', cliff: '#8a7350', accent: '#d6553f', glow: 'rgba(120,230,210,.30)' },
  reef: { sand: '#f4e7c2', top: '#3fae86', cliff: '#8a8a64', accent: '#ff9c8a', glow: 'rgba(90,240,220,.42)' },
  jungle: { sand: '#d9cf9c', top: '#2f8a4f', cliff: '#5c5a44', accent: '#ffd166', glow: 'rgba(90,220,160,.26)' },
  pirate: { sand: '#7c6a66', top: '#4b3a48', cliff: '#2c2430', accent: '#ff5f6d', glow: 'rgba(180,80,120,.30)' },
  volcano: { sand: '#5a4a44', top: '#3a2f33', cliff: '#221b20', accent: '#ff7b3a', glow: 'rgba(255,120,50,.40)' },
  ice: { sand: '#dcefff', top: '#a9cde8', cliff: '#7ba7c9', accent: '#ffffff', glow: 'rgba(170,220,255,.38)' },
  ruins: { sand: '#d7c59d', top: '#8f9a6a', cliff: '#7a6a50', accent: '#ffe7a3', glow: 'rgba(255,220,140,.28)' },
  lighthouse: { sand: '#e9d6a8', top: '#5f9c78', cliff: '#776850', accent: '#ffe08a', glow: 'rgba(255,240,180,.32)' },
  moon: { sand: '#d9d2f2', top: '#6d62a8', cliff: '#40386e', accent: '#f5e9ff', glow: 'rgba(200,180,255,.42)' },
  desert: { sand: '#eed08a', top: '#d7ac5a', cliff: '#a37c3f', accent: '#4e9c5b', glow: 'rgba(255,220,130,.24)' },
  mist: { sand: '#8791a0', top: '#4a5568', cliff: '#2c3442', accent: '#9fe8ff', glow: 'rgba(150,200,230,.34)' },
  lair: { sand: '#3d3358', top: '#241b3a', cliff: '#150f24', accent: '#c06bff', glow: 'rgba(150,70,255,.42)' },
};
function hashN(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function skyMix(a: number[], b: number[], t: number): string {
  const c = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// ---------- Kho sprite CC0 (atlas Kenney: tàu, cây cối, cá, hiệu ứng) ----------
let atlasImg: HTMLImageElement | null = null;
let atlasOk = false;
const tintCache = new Map<string, HTMLCanvasElement>();
function loadAtlas() {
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
// Vẽ 1 sprite từ atlas. (x,y) là điểm neo theo ax/ay (0..1), h là chiều cao vẽ (world px).
function spr(ctx: Ctx, name: string, x: number, y: number, h: number, o: {
  w?: number; ax?: number; ay?: number; alpha?: number; flip?: boolean; rot?: number; add?: boolean; tint?: string;
} = {}): boolean {
  if (!atlasOk || !atlasImg) return false;
  const f = FRAMES[name]; if (!f) return false;
  const w = o.w ?? h * (f[2] / f[3]);
  const left = -(o.ax ?? 0.5) * w, top = -(o.ay ?? 0.5) * h;
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.add) ctx.globalCompositeOperation = 'lighter';
  if (o.flip) ctx.scale(-1, 1);
  if (o.tint) {
    const t = tinted(name, o.tint);
    if (t) ctx.drawImage(t, 0, 0, f[2], f[3], left, top, w, h);
  } else {
    ctx.drawImage(atlasImg, f[0], f[1], f[2], f[3], left, top, w, h);
  }
  ctx.restore();
  return true;
}

// ---- Bảng ánh xạ sprite cho tàu / cá / trang trí đảo ----
const SHIP_SPR: Record<string, string> = {
  player: 'ship_player', merchant: 'ship_merchant', pirate: 'ship_pirate', frigate: 'ship_frigate',
  ghost: 'ship_ghost', hunter: 'ship_hunter', captain: 'ship_captain',
};
const FISH_FRAME: Record<string, string> = {
  camu: 'fish_orange', cahong: 'fish_red', cathu: 'fish_green', cangu: 'fish_blue', cakiem: 'fish_grey_long_a',
  camapnho: 'fish_grey', caden: 'fish_grey', cabang: 'fish_blue', cala: 'fish_red', cavang: 'fish_orange',
  carong: 'fish_green', cama: 'fish_pink',
};
const SPOT_FISH: Record<string, string> = {
  port: 'fish_red', reef: 'fish_orange', jungle: 'fish_green', mist: 'fish_pink', ice: 'fish_blue',
  volcano: 'fish_red', moon: 'fish_orange', lair: 'fish_green', lighthouse: 'fish_blue',
};
const SPOT_SCHOOL: Record<string, string[]> = {
  port: ['fish_orange', 'fish_red', 'fish_blue'], reef: ['fish_orange', 'fish_pink', 'fish_blue', 'fish_brown'],
  jungle: ['fish_green', 'fish_orange', 'fish_pink'], mist: ['fish_grey', 'fish_pink', 'fish_grey_long_b'],
  ice: ['fish_blue', 'fish_grey', 'fish_grey_long_b'], volcano: ['fish_red', 'fish_orange', 'fish_brown'],
  moon: ['fish_orange', 'fish_blue', 'fish_pink'], lair: ['fish_green', 'fish_grey_long_a', 'fish_pink'],
  lighthouse: ['fish_blue', 'fish_green', 'fish_orange'],
};

// Cá bơi (sprite Kenney hướng sang phải): w = bề rộng khung vẽ, tự lật theo hướng bơi và vẫy nhẹ.
function drawSwimFish(ctx: Ctx, frame: string, x: number, y: number, w: number, ang: number, t: number, ph: number): boolean {
  if (!atlasOk || !FRAMES[frame]) return false;
  const f = FRAMES[frame];
  const a = ang + Math.sin(t * 2.7 + ph) * 0.14;
  const left = Math.cos(a) < 0;
  const bw = w * (0.93 + 0.07 * Math.sin(t * 9 + ph * 2.3));
  const h = bw * (f[3] / f[2]);
  return spr(ctx, frame, x, y, h, { w: bw, rot: left ? a - Math.PI : a, flip: left });
}

// Cây/bụi/đá trang trí đảo từ atlas foliage (có bóng đổ + lắc lá theo gió).
function decoSprite(ctx: Ctx, name: string, x: number, y: number, h: number, t: number, seed: number, tree: boolean, flip: boolean): boolean {
  if (!atlasOk || !FRAMES[name]) return false;
  const f = FRAMES[name];
  ctx.save();
  ctx.translate(x, y);
  if (tree) {
    const footW = h * (f[2] / f[3]);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(footW * 0.16, 0, Math.max(7, footW * 0.62), Math.max(3, h * 0.07), 0, 0, TAU); ctx.fill();
    const sw = Math.sin(t * 1.25 + seed * 1.31) * 0.038 + Math.sin(t * 2.05 + seed * 0.77) * 0.015 + Math.sin(t * 0.6 + seed) * 0.012;
    ctx.rotate(sw);
    const ok = spr(ctx, name, 0, 0, h, { ax: 0.5, ay: 1, flip });
    ctx.restore();
    return ok;
  }
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.ellipse(1, 1, h * 0.42, h * 0.15, 0, 0, TAU); ctx.fill();
  const ok = spr(ctx, name, 0, 0, h, { ax: 0.5, ay: 0.78, flip });
  ctx.restore();
  return ok;
}
function pick<T>(arr: T[], k: number): T { return arr[Math.floor(clamp(k, 0, 0.9999) * arr.length)]; }

// Hạt hiệu ứng dùng sprite (khói, lửa, tia lửa, xoáy nước) — toạ độ thế giới.
interface SprFx {
  x: number; y: number; vx: number; vy: number; fr: string;
  s0: number; s1: number; rot: number; vr: number;
  life: number; max: number; a: number; add: boolean; tint?: string; drag: number;
}
function spawnFx(list: SprFx[], x: number, y: number, fr: string, o: {
  n?: number; speed?: number; dir?: number; spread?: number; s0?: number; s1?: number; life?: number;
  a?: number; add?: boolean; tint?: string; vr?: number; drag?: number; vx?: number; vy?: number; jitter?: number;
} = {}) {
  if (!atlasOk) return;
  const n = o.n ?? 1;
  for (let i = 0; i < n; i++) {
    const ang = (o.dir ?? 0) + (Math.random() - 0.5) * 2 * (o.spread ?? Math.PI);
    const sp = (o.speed ?? 0) * (0.4 + Math.random() * 0.6);
    const life = (o.life ?? 0.5) * (0.75 + Math.random() * 0.5);
    list.push({
      x: x + (Math.random() - 0.5) * (o.jitter ?? 0), y: y + (Math.random() - 0.5) * (o.jitter ?? 0),
      vx: (o.vx ?? 0) + Math.cos(ang) * sp, vy: (o.vy ?? 0) + Math.sin(ang) * sp,
      fr, s0: o.s0 ?? 30, s1: o.s1 ?? (o.s0 ?? 30) * 1.7,
      rot: Math.random() * TAU, vr: (o.vr ?? 0) * (Math.random() - 0.5) * 2,
      life, max: life, a: o.a ?? 0.8, add: !!o.add, tint: o.tint, drag: o.drag ?? 2.2,
    });
  }
  if (list.length > 260) list.splice(0, list.length - 260);
}
function updateFx(list: SprFx[], dt: number) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d;
  }
}
function drawFxList(ctx: Ctx, list: SprFx[]) {
  if (!atlasOk || !atlasImg) return;
  for (const p of list) {
    const f = FRAMES[p.fr]; if (!f) continue;
    const k = clamp(p.life / p.max, 0, 1);
    const size = lerp(p.s1, p.s0, k);
    if (size <= 0.5) continue;
    const w = size * (f[2] / f[3]);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.rot) ctx.rotate(p.rot);
    ctx.globalAlpha *= p.a * Math.min(1, k * 1.7);
    if (p.add) ctx.globalCompositeOperation = 'lighter';
    if (p.tint) {
      const t = tinted(p.fr, p.tint);
      if (t) ctx.drawImage(t, 0, 0, f[2], f[3], -w / 2, -size / 2, w, size);
    } else {
      ctx.drawImage(atlasImg, f[0], f[1], f[2], f[3], -w / 2, -size / 2, w, size);
    }
    ctx.restore();
  }
}

// ---------- Vẽ đại dương ----------
function drawOcean(ctx: Ctx, s: HS, t: number, camX: number, camY: number, zoom: number, reduce: boolean) {
  const dark = s.night ? 1 : s.weather === 'storm' ? 0.8 : s.weather === 'fog' ? 0.5 : s.weather === 'rain' ? 0.45 : s.weather === 'windy' ? 0.15 : 0;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, skyMix([24, 128, 150], [6, 12, 36], dark));
  g.addColorStop(0.55, skyMix([18, 104, 132], [8, 18, 48], dark));
  g.addColorStop(1, skyMix([10, 72, 104], [4, 8, 26], dark));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  const vx0 = camX - W / 2 / zoom - 60, vx1 = camX + W / 2 / zoom + 60;
  const vy0 = camY - H / 2 / zoom - 60, vy1 = camY + H / 2 / zoom + 60;
  const wx0 = Math.max(0, vx0), wx1 = Math.min(WORLD, vx1), wy0 = Math.max(0, vy0), wy1 = Math.min(WORLD, vy1);

  // Sóng lớn chậm
  ctx.lineWidth = 2;
  const layers = reduce ? 1 : 3;
  for (let l = 0; l < layers; l++) {
    const bandH = 64 + l * 26;
    const alpha = 0.06 + l * 0.025;
    ctx.strokeStyle = s.night ? `rgba(140,190,255,${alpha})` : `rgba(255,255,255,${alpha})`;
    const yStart = Math.floor(wy0 / bandH) * bandH;
    for (let y = yStart; y < wy1 + bandH; y += bandH) {
      for (let x = Math.floor(wx0 / 150) * 150; x < wx1; x += 150) {
        const ph = t * (0.5 + l * 0.22) + x * 0.012 + y * 0.02;
        const yy = y + Math.sin(ph) * (7 + l * 3);
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.quadraticCurveTo(x + 30, yy - 8 - l * 2, x + 62, yy);
        ctx.quadraticCurveTo(x + 86, yy + 6, x + 118, yy + 1);
        ctx.stroke();
      }
    }
  }
  // Vạch sáng lấp lánh (ban ngày) / sao phản chiếu (ban đêm)
  const nGlint = reduce ? 26 : 70;
  for (let i = 0; i < nGlint; i++) {
    const h1 = hashN(i * 3.1), h2 = hashN(i * 7.7 + 2);
    const gx = wx0 + ((h1 * (wx1 - wx0) + t * (s.night ? 3 : 8)) % Math.max(1, wx1 - wx0));
    const gy = wy0 + h2 * (wy1 - wy0);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
    ctx.fillStyle = s.night ? `rgba(200,225,255,${0.22 * tw})` : `rgba(255,255,255,${0.20 * tw})`;
    ctx.fillRect(gx, gy, 10 + h1 * 14, 1.6);
  }
  // Hải lưu
  if (!reduce) {
    for (const c of CURRENTS) {
      if (c.x + c.rx < vx0 || c.x - c.rx > vx1 || c.y + c.ry < vy0 || c.y - c.ry > vy1) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(Math.atan2(c.vy, c.vx));
      ctx.strokeStyle = 'rgba(150,235,255,.16)';
      ctx.lineWidth = 3;
      ctx.setLineDash([26, 34]);
      ctx.lineDashOffset = -t * 70;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.ellipse(0, k * 54, c.rx * 0.86, 46, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.fillStyle = 'rgba(5,25,40,.25)';
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('≈ hải lưu ≈', c.x, c.y + c.ry + 22);
      ctx.restore();
    }
  }
  // Xoáy nước
  for (const w of WHIRLPOOLS) {
    if (w.x + w.r < vx0 || w.x - w.r > vx1 || w.y + w.r < vy0 || w.y - w.r > vy1) continue;
    drawWhirlpool(ctx, w.x, w.y, w.r, t, s.night);
  }
  ctx.restore();
}

function drawWhirlpool(ctx: Ctx, x: number, y: number, r: number, t: number, night = false) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
  g.addColorStop(0, night ? 'rgba(8,12,40,.92)' : 'rgba(6,30,52,.8)');
  g.addColorStop(0.6, night ? 'rgba(30,50,110,.4)' : 'rgba(20,90,130,.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const rr0 = r * (0.16 + i * 0.17);
    const a0 = t * (1.7 - i * 0.2) + i * 1.2;
    ctx.strokeStyle = `rgba(150,225,255,${0.5 - i * 0.07})`;
    ctx.beginPath();
    ctx.arc(0, 0, rr0, a0, a0 + 1.9 + i * 0.25);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.09, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------- Vẽ đảo ----------
function drawIsland(ctx: Ctx, isl: Island, idx: number, t: number, night: boolean, discovered: boolean, relicTaken: boolean) {
  const pal = IPAL[isl.kind];
  const rx = isl.r * 1.16, ry = isl.r * 0.84;
  ctx.save();
  ctx.translate(isl.x, isl.y);
  // Vùng nước nông
  const sh = ctx.createRadialGradient(0, 0, rx * 0.75, 0, 0, rx * 1.5);
  sh.addColorStop(0, pal.glow);
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.scale(1, ry / rx);
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Viền sóng vỗ bờ
  if (!night) {
    ctx.strokeStyle = 'rgba(255,255,255,.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 7 + Math.sin(t * 1.6 + idx) * 3, ry + 6 + Math.cos(t * 1.4 + idx) * 2, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 20 + Math.sin(t * 1.1 + idx + 1) * 4, ry + 15 + Math.cos(t * 1.2 + idx) * 3, 0, 0, TAU);
    ctx.stroke();
  }
  // Bóng đổ + vách đá + mặt đảo (2.5D)
  ctx.fillStyle = 'rgba(0,10,20,.35)';
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.18, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.cliff;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();
  // vách đá highlight
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 3, ry - 3, 0, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
  // bãi cát
  ctx.fillStyle = pal.sand;
  ctx.beginPath();
  ctx.ellipse(0, -ry * 0.07, rx * 0.9, ry * 0.86, 0, 0, TAU);
  ctx.fill();
  // đồng cỏ / mặt trên
  ctx.fillStyle = pal.top;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.03, -ry * 0.13, rx * 0.74, ry * 0.66, 0, 0, TAU);
  ctx.fill();
  // Đường mòn / mảng màu
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.12, -ry * 0.22, rx * 0.46, ry * 0.34, 0.3, 0, TAU);
  ctx.fill();

  // Trang trí theo loại đảo
  const decoN = 7;
  for (let i = 0; i < decoN; i++) {
    const a = hashN(idx * 13 + i * 3.7) * TAU;
    const d = 0.25 + hashN(idx * 7 + i * 9.1) * 0.5;
    const dx = Math.cos(a) * rx * 0.66 * d / 0.75, dy = Math.sin(a) * ry * 0.6 * d / 0.75 - ry * 0.12;
    drawDeco(ctx, isl.kind, dx, dy, idx * 10 + i, pal, t);
  }

  // Công trình đặc biệt
  if (isl.port) drawPort(ctx, isl, pal, t, night);
  if (isl.relic && !relicTaken) drawRelicMark(ctx, isl, t, night);
  if (isl.id === 'haidang') drawLighthouse(ctx, t, night);
  if (isl.id === 'hoason') {
    const fl = 0.6 + Math.sin(t * 3.1) * 0.2;
    ctx.fillStyle = `rgba(255,130,50,${fl})`;
    ctx.beginPath(); ctx.ellipse(0, -ry * 0.2, 26, 14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(0, -ry * 0.2, 11, 6, 0, 0, TAU); ctx.fill();
  }
  if (isl.id === 'longvuong') {
    ctx.fillStyle = `rgba(190,90,255,${0.3 + 0.2 * Math.sin(t * 2)})`;
    ctx.beginPath(); ctx.ellipse(0, -ry * 0.16, 30, 18, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0a0616';
    ctx.beginPath(); ctx.ellipse(0, -ry * 0.16, 18, 11, 0, 0, TAU); ctx.fill();
  }
  if (isl.kind === 'mist' || isl.kind === 'lair') {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.25 + i * 2.1;
      ctx.fillStyle = isl.kind === 'lair' ? 'rgba(140,70,220,.10)' : 'rgba(210,225,240,.13)';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * rx * 0.5, Math.sin(a) * ry * 0.4, rx * 0.6, ry * 0.45, 0, 0, TAU);
      ctx.fill();
    }
  }
  // Tên đảo
  ctx.textAlign = 'center';
  ctx.font = `700 ${isl.r > 180 ? 16 : 14}px ${FONT}`;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(4,10,20,.75)';
  ctx.fillStyle = discovered ? '#fff7e0' : 'rgba(255,255,255,.55)';
  const label = discovered ? isl.name : 'Đảo chưa khám phá';
  ctx.strokeText(label, 0, ry + 30);
  ctx.fillText(label, 0, ry + 30);
  if (isl.port) {
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = 'rgba(180,240,255,.85)';
    ctx.fillText('⚓ Cảng giao thương', 0, ry + 47);
  }
  ctx.restore();
}

function drawDeco(ctx: Ctx, kind: IslandKind, x: number, y: number, seed: number, pal: IPal, t: number) {
  const h = hashN(seed * 1.7);
  const h2 = hashN(seed * 3.3 + 0.7);
  const flip = h2 > 0.5;
  ctx.save();
  ctx.translate(x, y);
  // Bản sprite CC0 (Kenney Foliage / Tower Defense) — cây lắc theo gió, đá/bụi có bóng đổ
  if (atlasOk) {
    let done = false;
    const treeH = 54 + h2 * 28;
    const rockH = 26 + h2 * 14;
    const tiny = 24 + h2 * 10;
    const greens = ['fol_006', 'fol_007', 'fol_008', 'fol_009', 'fol_010', 'fol_011', 'fol_036', 'fol_037', 'fol_038', 'fol_039', 'fol_040', 'fol_041', 'fol_042'];
    const rocks = ['td_rock_a', 'td_rock_b', 'td_rock_c'];
    const snowRocks = ['fol_053', 'fol_054', 'fol_055', 'fol_056', 'fol_057', 'fol_058', 'fol_059', 'fol_060', 'fol_061'];
    const dead = ['fol_022', 'fol_023', 'fol_024', 'fol_025', 'fol_026', 'fol_033', 'fol_034', 'fol_035'];
    const snowTrees = ['fol_027', 'fol_028', 'fol_029', 'fol_030', 'fol_031', 'fol_032'];
    const flowers = ['fol_001', 'fol_003', 'fol_062'];
    const grasses = ['fol_018', 'fol_019', 'fol_020', 'fol_021'];
    if (kind === 'ice') {
      done = h < 0.7
        ? decoSprite(ctx, pick(snowTrees, h2), 0, 0, treeH, t, seed, true, flip)
        : decoSprite(ctx, pick(snowRocks, h2), 0, 0, rockH * 1.5, t, seed, false, flip);
    } else if (kind === 'volcano') {
      done = h < 0.55
        ? decoSprite(ctx, pick(dead, h2), 0, 0, treeH * 1.05, t, seed, true, flip)
        : decoSprite(ctx, pick(rocks, h2), 0, 0, rockH * 1.35, t, seed, false, flip);
    } else if (kind === 'desert') {
      done = h < 0.5
        ? decoSprite(ctx, pick(['fol_049', 'fol_050', 'fol_051', 'fol_052'], h2), 0, 0, tiny, t, seed, true, flip)
        : decoSprite(ctx, pick(rocks, h2), 0, 0, rockH * 1.3, t, seed, false, flip);
    } else if (kind === 'ruins' || kind === 'lighthouse') {
      if (h < 0.36) done = decoSprite(ctx, pick([...grasses, ...flowers], h2), 0, 0, tiny, t, seed, true, flip);
      else if (h < 0.72) done = decoSprite(ctx, pick(greens, h2), 0, 0, treeH, t, seed, true, flip);
      else done = decoSprite(ctx, pick(rocks, h2), 0, 0, rockH * 1.3, t, seed, false, flip);
    } else if (kind === 'moon') {
      if (h < 0.55) done = decoSprite(ctx, pick(['fol_030', 'fol_031', 'fol_032'], h2), 0, 0, treeH, t, seed, true, flip);
      else if (h < 0.8) done = decoSprite(ctx, pick(flowers, h2), 0, 0, tiny, t, seed, true, flip);
      else done = decoSprite(ctx, pick(rocks, h2), 0, 0, rockH * 1.25, t, seed, false, flip);
    } else if (kind === 'reef') {
      if (h < 0.26) done = decoSprite(ctx, pick(grasses, h2), 0, 0, tiny, t, seed, true, flip);
      else if (h < 0.5) done = decoSprite(ctx, pick(flowers, h2), 0, 0, tiny * 1.08, t, seed, true, flip);
      else if (h < 0.82) done = decoSprite(ctx, pick(['fol_039', 'fol_040', 'fol_038', 'fol_042', 'fol_007', 'fol_009'], h2), 0, 0, treeH * 0.82, t, seed, true, flip);
      else done = decoSprite(ctx, pick(rocks, h2), 0, 0, rockH * 1.2, t, seed, false, flip);
    } else if (kind === 'pirate') {
      done = h < 0.55
        ? decoSprite(ctx, pick(['fol_033', 'fol_034', 'fol_035', 'fol_043', 'fol_044', 'fol_045', 'fol_046', 'fol_047', 'fol_048'], h2), 0, 0, treeH, t, seed, true, flip)
        : decoSprite(ctx, pick(rocks, h2), 0, 0, rockH * 1.35, t, seed, false, flip);
    } else if (kind === 'mist') {
      done = h < 0.62
        ? decoSprite(ctx, pick(dead, h2), 0, 0, treeH * 1.12, t, seed, true, flip)
        : decoSprite(ctx, pick(['fol_038', 'fol_041', 'fol_018', 'fol_049'], h2), 0, 0, treeH * 0.9, t, seed, true, flip);
    } else if (kind === 'jungle') {
      done = h < 0.14
        ? decoSprite(ctx, pick(grasses, h2), 0, 0, tiny, t, seed, true, flip)
        : decoSprite(ctx, pick(['fol_004', 'fol_005', ...greens.slice(0, 6), 'fol_011'], h2), 0, 0, treeH * 1.06, t, seed, true, flip);
    } else if (kind === 'port') {
      done = h < 0.25
        ? decoSprite(ctx, pick([...flowers, ...grasses], h2), 0, 0, tiny, t, seed, true, flip)
        : decoSprite(ctx, pick(greens, h2), 0, 0, treeH, t, seed, true, flip);
    } else {
      done = decoSprite(ctx, pick(greens, h2), 0, 0, treeH, t, seed, true, flip);
    }
    if (done) { ctx.restore(); return; }
  }
  const tree = (c1: string, c2: string, s = 1) => {
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(3, 6, 10 * s, 5 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(-2 * s, -2 * s, 4 * s, 10 * s);
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.ellipse(0, -8 * s, 13 * s, 9 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.ellipse(-3 * s, -10 * s, 8 * s, 6 * s, 0, 0, TAU); ctx.fill();
  };
  if (kind === 'ice') {
    ctx.fillStyle = '#f2fbff';
    ctx.beginPath(); ctx.moveTo(-11, 8); ctx.lineTo(0, -20 - h * 12); ctx.lineTo(13, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5d9f2';
    ctx.beginPath(); ctx.moveTo(0, -20 - h * 12); ctx.lineTo(13, 8); ctx.lineTo(3, 8); ctx.closePath(); ctx.fill();
  } else if (kind === 'volcano') {
    ctx.fillStyle = '#33272c';
    ctx.beginPath(); ctx.moveTo(-13, 9); ctx.lineTo(-3, -12); ctx.lineTo(4, -12); ctx.lineTo(14, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff8b42'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-2, 8); ctx.stroke();
  } else if (kind === 'desert') {
    if (h < 0.6) {
      ctx.fillStyle = '#3d8a52'; ctx.fillRect(-3, -10, 6, 18);
      ctx.fillRect(-10, -4, 8, 4); ctx.fillRect(2, -7, 8, 4);
    } else {
      ctx.fillStyle = '#c79c58';
      ctx.beginPath(); ctx.ellipse(0, 2, 12, 6, 0, 0, TAU); ctx.fill();
    }
  } else if (kind === 'ruins' || kind === 'lighthouse') {
    ctx.fillStyle = '#d9cdb0'; ctx.fillRect(-4, -14 - h * 6, 8, 22 + h * 6);
    ctx.fillStyle = '#a89a7c'; ctx.fillRect(2, -14 - h * 6, 3, 22 + h * 6);
  } else if (kind === 'moon') {
    ctx.fillStyle = 'rgba(240,232,255,.8)';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(7, 6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
  } else if (kind === 'reef') {
    ctx.fillStyle = h < 0.5 ? '#ff9c8a' : '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, 5 + h * 3, 0, TAU); ctx.fill();
  } else if (kind === 'pirate') {
    ctx.fillStyle = '#1a1520'; ctx.fillRect(-2, -16, 4, 22);
    ctx.fillStyle = '#ff5f6d'; ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(14, -11); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
  } else {
    tree(kind === 'jungle' ? '#3fa85f' : '#4f9e66', kind === 'jungle' ? '#1f6e3c' : '#2c6b46', 0.8 + h * 0.5);
  }
  ctx.restore();
}

function drawPort(ctx: Ctx, isl: Island, pal: IPal, t: number, night: boolean) {
  const rx = isl.r * 1.16, ry = isl.r * 0.84;
  ctx.save();
  ctx.translate(rx * 0.42, ry * 0.15);
  // cầu tàu
  ctx.fillStyle = '#7a5533';
  ctx.beginPath();
  ctx.ellipse(0, 16, 24, 8, 0.15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#996c44';
  ctx.fillRect(-22, 8, 44, 5);
  // nhà
  for (let i = 0; i < 3; i++) {
    const bx = -18 + i * 17, by = -8 - (i % 2) * 4;
    ctx.fillStyle = '#efe2c4'; ctx.fillRect(bx, by, 14, 12);
    ctx.fillStyle = i === 1 ? '#d6553f' : '#b6452f';
    ctx.beginPath(); ctx.moveTo(bx - 2, by); ctx.lineTo(bx + 7, by - 8); ctx.lineTo(bx + 16, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = night ? '#ffd97a' : 'rgba(60,40,20,.45)';
    ctx.fillRect(bx + 4, by + 4, 4, 4);
  }
  // đèn cảng
  ctx.fillStyle = night ? '#ffe6a3' : '#c9b48a';
  ctx.beginPath(); ctx.arc(24, 2, 3, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawRelicMark(ctx: Ctx, isl: Island, t: number, night: boolean) {
  const def = RELIC_BY_ID[isl.relic!];
  const ry = isl.r * 0.84;
  ctx.save();
  ctx.translate(0, -ry * 0.22);
  const pulse = 0.6 + 0.4 * Math.sin(t * 2.6);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  g.addColorStop(0, `rgba(255,225,130,${0.55 * pulse})`);
  g.addColorStop(1, 'rgba(255,225,130,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,230,150,${0.7 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(t * 2) * 4, 0, TAU); ctx.stroke();
  ctx.font = '26px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.icon, 0, 1);
  ctx.restore();
}

function drawLighthouse(ctx: Ctx, t: number, night: boolean) {
  ctx.save();
  ctx.translate(-islLighthouseOffset(), 0);
  // tháp hải đăng
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath(); ctx.moveTo(-9, 6); ctx.lineTo(-5, -46); ctx.lineTo(5, -46); ctx.lineTo(9, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d6553f';
  ctx.fillRect(-8, -24, 16, 8);
  ctx.fillRect(-6, -40, 12, 6);
  ctx.fillStyle = '#26324a';
  ctx.fillRect(-8, -52, 16, 7);
  ctx.fillStyle = night ? '#fff2b0' : '#ffe08a';
  ctx.beginPath(); ctx.arc(0, -48, 5, 0, TAU); ctx.fill();
  ctx.restore();
}
function islLighthouseOffset(): number { return 0; }

// ---------- Vẽ tàu ----------
function drawShip(ctx: Ctx, x: number, y: number, heading: number, o: {
  t: number; night: boolean; kind: 'player' | Enemy['kind']; speed: number; hpPct: number; anchored?: boolean;
  sailLv?: number; cannonLv?: number; hullLv?: number; wind?: number; prog?: number; anchorT?: number;
}) {
  const col = o.kind === 'player' ? '#a9773f' : o.kind === 'merchant' ? '#b58a56' : o.kind === 'ghost' ? '#7be0d6'
    : o.kind === 'hunter' ? '#8a6a4a' : o.kind === 'captain' ? '#4a3568' : o.kind === 'shark' ? '#5f8fb8' : '#8a4a3f';
  const sailCol = o.kind === 'player' ? '#f7eed6' : o.kind === 'merchant' ? '#f3e2b8' : o.kind === 'ghost' ? '#c9fbff'
    : o.kind === 'captain' ? '#c9a4ff' : o.kind === 'hunter' ? '#3a3f52' : '#d9c3a0';
  const trim = o.kind === 'player' ? '#ffd166' : o.kind === 'captain' ? '#ffd166' : o.kind === 'ghost' ? '#e6ffff' : '#e3d4b4';
  const scale = o.kind === 'shark' ? 1.0 : o.kind === 'captain' ? 1.5 : o.kind === 'merchant' ? 1.18 : o.kind === 'hunter' || o.kind === 'frigate' ? 1.22 : 1.06;
  ctx.save();
  ctx.translate(x, y);
  if (o.kind === 'shark') {
    ctx.rotate(o.t * 0.0 + heading);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.ellipse(-22, 0, 20, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4d7ea6';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e9cc0';
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14202c';
    ctx.beginPath(); ctx.arc(16, -2, 1.6, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  const sprName = SHIP_SPR[o.kind];
  const spriteLen = o.kind === 'captain' ? 126 : o.kind === 'frigate' ? 98 : o.kind === 'merchant' ? 92 : o.kind === 'hunter' ? 94 : 85;
  if (atlasOk && sprName && FRAMES[sprName]) {
    ctx.rotate(heading);
    // vòng sóng thả neo
    if (o.anchored) {
      ctx.strokeStyle = `rgba(255,255,255,${0.38 + 0.12 * Math.sin(o.t * 2.4)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 36 * scale, 24 * scale, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.ellipse(0, 0, 46 * scale, 31 * scale, 0, 0, TAU); ctx.stroke();
    }
    // vệt sóng sau đuôi
    if (o.speed > 30) {
      const wk = clamp(Math.abs(o.speed) / 240, 0, 1.4);
      ctx.strokeStyle = `rgba(255,255,255,${0.34 * Math.min(1, wk)})`;
      ctx.lineWidth = 2.2;
      const back = o.speed > 0 ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const d = spriteLen * (0.3 + i * 0.1) * (1 + 0.3 * wk);
        const w = (9 + i * 5 + wk * 4) * scale;
        ctx.beginPath();
        ctx.moveTo(back * d, -w);
        ctx.quadraticCurveTo(back * (d + 18 * scale), 0, back * d, w);
        ctx.stroke();
      }
    }
    // đèn lồng / hào quang ban đêm
    if (o.night) {
      const lg = ctx.createRadialGradient(spriteLen * 0.3, 0, 2, spriteLen * 0.3, 0, 78 * scale);
      lg.addColorStop(0, 'rgba(255,214,120,.46)');
      lg.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(spriteLen * 0.3, 0, 78 * scale, 0, TAU); ctx.fill();
    }
    // sóng vỗ mũi tàu
    if (o.speed > 20) {
      const a = Math.sin(o.t * 6) * 2;
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(spriteLen * 0.34, -8 * scale + a);
      ctx.quadraticCurveTo(spriteLen * 0.44, a, spriteLen * 0.54, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(spriteLen * 0.34, 8 * scale - a);
      ctx.quadraticCurveTo(spriteLen * 0.44, -a, spriteLen * 0.54, 0);
      ctx.stroke();
    }
    // thân tàu sprite (Kenney Pirate Pack): nhún sóng + lắc dọc + tàu ma mờ ảo
    ctx.save();
    ctx.rotate(Math.PI / 2 + Math.sin(o.t * 1.55 + x * 0.013 + y * 0.007) * 0.032);
    const bob = Math.sin(o.t * 2.2 + y * 0.011 + x * 0.005) * 1.6 * scale;
    ctx.fillStyle = 'rgba(0,10,25,.3)';
    ctx.beginPath(); ctx.ellipse(2.5 * scale, 4 * scale, spriteLen * 0.19, spriteLen * 0.28, 0, 0, TAU); ctx.fill();
    if (o.kind === 'ghost') ctx.globalAlpha *= 0.72 + 0.18 * Math.sin(o.t * 3);
    spr(ctx, sprName, 0, bob, spriteLen, { ax: 0.5, ay: 0.5 });
    ctx.restore();
    // dấu hiệu tàu ma
    if (o.kind === 'ghost') {
      const ga = 0.32 + 0.24 * Math.sin(o.t * 4);
      ctx.fillStyle = `rgba(190,255,255,${ga})`;
      ctx.beginPath(); ctx.arc(spriteLen * 0.08, 0, 9 * scale, 0, TAU); ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.rotate(heading);
  const alpha = o.kind === 'ghost' ? 0.68 + 0.18 * Math.sin(o.t * 3) : 1;
  ctx.globalAlpha = alpha;

  // Bóng nước
  ctx.fillStyle = 'rgba(0,10,25,.34)';
  ctx.beginPath(); ctx.ellipse(-2, 8, 36 * scale, 15 * scale, 0.08, 0, TAU); ctx.fill();
  // Vệt sóng đuôi
  if (o.speed > 30) {
    const wk = clamp(Math.abs(o.speed) / 240, 0, 1.4);
    ctx.strokeStyle = `rgba(255,255,255,${0.32 * Math.min(1, wk)})`;
    ctx.lineWidth = 2;
    const back = o.speed > 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      const d = (26 + i * 12) * scale * (1 + 0.3 * wk);
      const w = (11 + i * 5 + wk * 4) * scale;
      ctx.beginPath();
      ctx.moveTo(back * d, -w);
      ctx.quadraticCurveTo(back * (d + 16), 0, back * d, w);
      ctx.stroke();
    }
  }
  // Mũi vươn (bowsprit)
  ctx.strokeStyle = '#6f4c2a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(24 * scale, 0); ctx.lineTo(40 * scale, 0); ctx.stroke();
  // Thân tàu
  const hg = ctx.createLinearGradient(0, -12 * scale, 0, 12 * scale);
  hg.addColorStop(0, col);
  hg.addColorStop(0.5, o.kind === 'ghost' ? '#4db8c9' : '#6e4726');
  hg.addColorStop(1, o.kind === 'ghost' ? '#2d7f95' : '#3a2413');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(30 * scale, 0);
  ctx.quadraticCurveTo(18 * scale, -11 * scale, 2 * scale, -10 * scale);
  ctx.lineTo(-22 * scale, -9 * scale);
  ctx.quadraticCurveTo(-29 * scale, 0, -22 * scale, 9 * scale);
  ctx.lineTo(2 * scale, 10 * scale);
  ctx.quadraticCurveTo(18 * scale, 11 * scale, 30 * scale, 0);
  ctx.closePath();
  ctx.fill();
  // Viền mui + ván gỗ
  ctx.strokeStyle = o.kind === 'ghost' ? 'rgba(210,255,255,.7)' : trim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.22)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-18 * scale, i * 4.2 * scale);
    ctx.lineTo(18 * scale, i * 4.2 * scale);
    ctx.stroke();
  }
  // Đuôi tàu (stern castle)
  ctx.fillStyle = o.kind === 'captain' ? '#2b1d42' : '#4e321b';
  rr(ctx, -26 * scale, -8 * scale, 10 * scale, 16 * scale, 3);
  ctx.fill();
  ctx.strokeStyle = trim; ctx.lineWidth = 1.2; ctx.stroke();
  // Nòng pháo
  const guns = o.kind === 'player' ? Math.min(5, 2 + Math.floor((o.cannonLv ?? 0) / 2)) : o.kind === 'captain' ? 4 : 2;
  ctx.fillStyle = '#1b1b22';
  for (let i = 0; i < guns; i++) {
    const gx = (-10 + i * (18 / Math.max(1, guns - 1))) * scale;
    ctx.fillRect(gx - 1.5, -11.5 * scale, 3, 4);
    ctx.fillRect(gx - 1.5, 7.5 * scale, 3, 4);
  }
  // Đèn lồng / hào quang ban đêm
  if (o.night) {
    const lg = ctx.createRadialGradient(24 * scale, 0, 1, 24 * scale, 0, 70);
    lg.addColorStop(0, 'rgba(255,214,120,.5)');
    lg.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(24 * scale, 0, 70, 0, TAU); ctx.fill();
  }
  // Cột buồm & buồm
  const mastX = o.kind === 'merchant' ? [-10, 8] : [-10, 4, 16];
  const billow = 0.5 + 0.5 * Math.sin(o.t * 2.4);
  const sails = o.kind === 'player' ? (1 + Math.min(2, Math.floor((o.sailLv ?? 0) / 2))) : mastX.length;
  for (let i = 0; i < sails; i++) {
    const mx = (mastX[i] ?? 0) * scale;
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(mx, -9 * scale); ctx.lineTo(mx, 9 * scale); ctx.stroke();
    const sw = (i === 0 ? 13 : 11) * scale;
    const bulge = (o.speed > 60 ? 4 : 1.5) * (0.6 + 0.4 * billow);
    ctx.save();
    ctx.translate(mx, 0);
    ctx.fillStyle = sailCol;
    ctx.strokeStyle = o.kind === 'ghost' ? 'rgba(220,255,255,.9)' : 'rgba(60,40,20,.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (o.speed < -10) {
      ctx.moveTo(0, -sw);
      ctx.quadraticCurveTo(-bulge * 2.2, 0, 0, sw);
      ctx.quadraticCurveTo(-sw * 0.55, 0, 0, -sw);
    } else {
      ctx.moveTo(0, -sw);
      ctx.quadraticCurveTo(bulge * 2.2 + sw * 0.35, 0, 0, sw);
      ctx.quadraticCurveTo(sw * 0.65, 0, 0, -sw);
    }
    ctx.fill();
    ctx.stroke();
    // sọc buồm
    ctx.strokeStyle = o.kind === 'player' ? (o.sailLv && o.sailLv >= 3 ? 'rgba(255,200,80,.65)' : 'rgba(200,80,60,.4)') : 'rgba(0,0,0,.14)';
    ctx.beginPath(); ctx.moveTo(0, -sw * 0.45); ctx.lineTo(0, sw * 0.45); ctx.stroke();
    ctx.restore();
  }
  // Cờ hiệu
  const flagW = (o.kind === 'player' ? 14 : 11) * scale;
  const fw = Math.sin(o.t * 7) * 2.5;
  ctx.fillStyle = o.kind === 'ghost' ? '#bff6ff' : o.kind === 'captain' ? '#c06bff' : o.kind === 'merchant' ? '#3f7fd6' : o.kind === 'hunter' ? '#ffb347' : '#e2473f';
  ctx.beginPath();
  ctx.moveTo(-22 * scale, -12 * scale);
  ctx.lineTo(-22 * scale - flagW, -9 * scale + fw);
  ctx.lineTo(-22 * scale, -5 * scale);
  ctx.closePath();
  ctx.fill();
  // Biểu tượng tàu ma / thuyền trưởng
  if (o.kind === 'ghost') {
    ctx.fillStyle = 'rgba(180,255,255,.5)';
    ctx.beginPath(); ctx.arc(4 * scale, 0, 6 * scale, 0, TAU); ctx.fill();
  }
  if (o.kind === 'captain') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-6, -14); ctx.lineTo(-3, -22); ctx.lineTo(0, -16); ctx.lineTo(3, -22); ctx.lineTo(6, -14); ctx.closePath(); ctx.fill();
  }
  // Nước cuộn quanh mạn khi thả neo
  if (o.anchored) {
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 34 * scale, 18 * scale, 0, 0, TAU); ctx.stroke();
  }
  // Sóng vỗ thân tàu
  if (o.speed > 20) {
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 2;
    const a = Math.sin(o.t * 6) * 2;
    ctx.beginPath();
    ctx.moveTo(26 * scale, -5 + a);
    ctx.quadraticCurveTo(37 * scale, a, 44 * scale, 0);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Vẽ sinh vật biển / xúc tu / Kraken ----------
function drawTentacle(ctx: Ctx, e: Enemy, t: number) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const wob = Math.sin(t * 3 + e.id) * 0.3;
  for (let k = 0; k < 2; k++) {
    const a = wob + k * 2.2 + e.id * 0.4;
    ctx.save();
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, 0, 44, 0);
    g.addColorStop(0, '#3a1f66');
    g.addColorStop(1, '#9a5cff');
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(22, -12, 40, 0);
    ctx.quadraticCurveTo(52, 10, 62, 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#b07cff';
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a0d30';
  ctx.beginPath(); ctx.arc(-2, -2, 2.4, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawKraken(ctx: Ctx, x: number, y: number, hpPct: number, t: number, phase: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.6) * 0.06);
  const R0 = 118;
  // vùng nước xoáy
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = `rgba(160,100,255,${0.28 - i * 0.05})`;
    ctx.lineWidth = 4;
    const rr0 = R0 * (1.15 + i * 0.22);
    ctx.beginPath(); ctx.arc(0, 0, rr0, t * 0.5 + i, t * 0.5 + i + 2.4); ctx.stroke();
  }
  // 8 xúc tu lớn vẫy
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.sin(t * 0.9 + i) * 0.18;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = i % 2 ? '#6b3bc4' : '#8a52e8';
    ctx.lineCap = 'round';
    ctx.lineWidth = 16 - i % 3 * 2;
    ctx.beginPath();
    ctx.moveTo(R0 * 0.55, 0);
    ctx.bezierCurveTo(R0 * 1.0, -28 + Math.sin(t * 2 + i) * 20, R0 * 1.35, 34, R0 * 1.7, -8 + Math.cos(t * 1.7 + i) * 22);
    ctx.stroke();
    // giác hút
    ctx.fillStyle = 'rgba(230,200,255,.55)';
    for (let k = 0; k < 3; k++) {
      const d = R0 * (0.9 + k * 0.25);
      ctx.beginPath(); ctx.arc(d, -6 + k * 9 - Math.sin(t * 2 + i) * 2, 2.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  // Đầu Kraken
  const hg = ctx.createRadialGradient(-20, -26, 10, 0, 0, R0 * 0.78);
  hg.addColorStop(0, phase === 2 ? '#c86bff' : '#9a5cff');
  hg.addColorStop(0.6, '#5a2ea6');
  hg.addColorStop(1, '#241041');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, -4, R0 * 0.66, R0 * 0.78, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(220,180,255,.45)'; ctx.lineWidth = 3; ctx.stroke();
  // Mắt
  for (const sx of [-1, 1]) {
    const ex = sx * R0 * 0.27, ey = -R0 * 0.08;
    const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 22);
    eg.addColorStop(0, phase === 2 ? '#ff5f4a' : '#ffe27a');
    eg.addColorStop(0.5, phase === 2 ? '#c0261a' : '#ff9f1c');
    eg.addColorStop(1, 'rgba(20,5,40,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(ex, ey, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14061f';
    ctx.beginPath(); ctx.ellipse(ex, ey, 5, 13 * (0.9 + 0.1 * Math.sin(t * 3)), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(ex - 3, ey - 5, 2.2, 0, TAU); ctx.fill();
  }
  // Mỏ
  ctx.fillStyle = '#e9d8ff';
  ctx.beginPath(); ctx.moveTo(-14, R0 * 0.3); ctx.quadraticCurveTo(0, R0 * 0.5 + Math.sin(t * 3) * 3, 14, R0 * 0.3);
  ctx.quadraticCurveTo(0, R0 * 0.36, -14, R0 * 0.3); ctx.fill();
  // Thanh máu pha
  if (phase === 2) {
    ctx.strokeStyle = `rgba(255,90,70,${0.5 + 0.3 * Math.sin(t * 8)})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, R0 * 1.05, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Vẽ hiệu ứng chiến đấu ----------
function drawProjectiles(ctx: Ctx, s: HS, t: number) {
  for (const p of s.projectiles) {
    if (p.from === 'player') {
      // vệt lửa
      const ang = Math.atan2(p.vy, p.vx);
      const tg = ctx.createLinearGradient(p.x, p.y, p.x - Math.cos(ang) * 30, p.y - Math.sin(ang) * 30);
      tg.addColorStop(0, 'rgba(255,210,110,.9)');
      tg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - Math.cos(ang) * 30, p.y - Math.sin(ang) * 30); ctx.stroke();
      ctx.fillStyle = '#fff1b8';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,140,40,.5)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 9 + Math.sin(t * 30 + p.life * 20) * 2, 0, TAU); ctx.fill();
    } else {
      const ink = p.kind === 'ink';
      ctx.fillStyle = ink ? 'rgba(150,90,255,.35)' : 'rgba(255,90,70,.3)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = ink ? '#c58cff' : '#ff8f6b';
      ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a0c3a';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, TAU); ctx.fill();
    }
  }
  // Vòng xoáy kỹ năng
  if (s.maelstrom) {
    const m = s.maelstrom, pct = 1 - m.t / m.max;
    ctx.save();
    ctx.translate(m.x, m.y);
    for (let i = 0; i < 6; i++) {
      const a0 = m.t * 4.2 + i * 1.05;
      ctx.strokeStyle = `rgba(140,235,255,${0.55 * pct})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 40 + i * 22, a0, a0 + 1.9);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 165);
    g.addColorStop(0, 'rgba(8,20,50,.9)');
    g.addColorStop(1, 'rgba(40,120,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 165, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ---------- Trạng thái giao diện ----------
type Panel = 'none' | 'port' | 'codex' | 'map' | 'pause' | 'settings';
interface FloatTxt { x: number; y: number; text: string; color: string; size: number; life: number; max: number; world: boolean; }
interface Boom { x: number; y: number; t: number; max: number; r: number; color: string; }
interface Banner { text: string; sub: string; t: number; max: number; color: string; }
export interface UIState {
  phase: 'menu' | 'play' | 'done';
  panel: Panel; prev: 'menu' | 'pause' | 'none';
  s: HS | null; menuS: HS;
  best: number; wins: number; diff: Diff; lastDaily: boolean;
  tab: 'market' | 'shipyard' | 'tavern' | 'bounty'; portId: string;
  codexGroup: FeatureGroup; hasSave: boolean; rumor: string;
  floats: FloatTxt[]; booms: Boom[]; banner: Banner | null;
  flash: number; lightning: number; shake: number;
  camX: number; camY: number; camZoom: number;
  touch: boolean; settings: Settings; time: number; saveT: number; savedT: number;
  waypoint: { x: number; y: number } | null; menuT: number;
  setPrev: Panel; codexFrom: 'menu' | 'pause' | 'none';
  touchHint: number; anchoredNow: boolean; codexCache: Record<string, number>;
  fx: SprFx[];
}
const SAVE_KEY = 'haitrinh:save';
const SET_KEY = 'haitrinh:settings';
const BEST_KEY = 'haitrinh:best';
const WINS_KEY = 'haitrinh:wins';
const DIFF_KEY = 'haitrinh:diff';
const MAP = { x: 374, y: 118, s: 528 };
const PORT_TABS = ['market', 'shipyard', 'tavern', 'bounty'] as const;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('haitrinh');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  loadAtlas();
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.46, thr: 0.6, chroma: 0.24, scan: 0.02, grain: 0.04, vig: 0.18, sat: 1.12, con: 1.04 });
  const parts = new Particles();
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  // Dùng bộ nút chạm tự vẽ trên canvas thay cho D-pad mặc định của engine để không chồng nút.
  if (coarse) st.wrap.querySelector('.g-pad')?.remove();
  const settings: Settings = { ...DEFAULT_SETTINGS, ...store.get<Partial<Settings>>(SET_KEY, {}) };
  settings.sound = !sfx.muted;

  function loadSave(): HS | null {
    const raw = store.get<string>(SAVE_KEY, '');
    return raw ? deserializeState(raw) : null;
  }
  function saveNow() {
    const s = g.s;
    if (!s || g.phase !== 'play' || s.phase !== 'playing') return;
    try {
      store.set(SAVE_KEY, serializeState(s));
      g.hasSave = true;
      g.codexCache = s.codex;
      g.savedT = g.time;
    } catch { /* bỏ qua */ }
  }
  function credits(): number { return 470; }
  const g: UIState = {
    phase: 'menu', panel: 'none', prev: 'menu', s: null, menuS: createGame({ seed: 202604, diff: 'normal' }),
    best: store.get<number>(BEST_KEY, 0), wins: store.get<number>(WINS_KEY, 0),
    diff: store.get<Diff>(DIFF_KEY, 'normal'), lastDaily: false,
    tab: 'market', portId: 'binhminh', codexGroup: 'world', hasSave: false, rumor: '',
    floats: [], booms: [], banner: null, flash: 0, lightning: 0, shake: 0,
    camX: 950, camY: 950, camZoom: 1, touch: coarse, settings, time: 0, saveT: 5, savedT: -99,
    waypoint: null, menuT: 0, setPrev: 'none', codexFrom: 'menu', touchHint: 0, anchoredNow: false, codexCache: {},
    fx: [],
  };
  g.menuS.hour = 9; g.menuS.night = false; g.menuS.weather = 'clear'; g.menuS.weatherT = 999;
  const initSave = loadSave();
  if (initSave) { g.hasSave = true; g.codexCache = initSave.codex; }
  sfx.muted = !settings.sound;

  const addShake = (v: number) => { if (settings.shake && !settings.reduce) g.shake = Math.min(1, g.shake + v); };
  const boom = (x: number, y: number, r: number, color = '#ffd166') => { g.booms.push({ x, y, r, t: 0, max: 0.6, color }); };
  const addFloat = (x: number, y: number, text: string, color: string, size = 17, world = true) => {
    g.floats.push({ x, y, text, color, size, life: 1.25, max: 1.25, world });
    if (g.floats.length > 26) g.floats.shift();
  };
  const addBanner = (text: string, sub = '', dur = 2, color = '#ffe8a3') => {
    g.banner = { text, sub, t: dur, max: dur, color };
  };
  const wfx = (x: number, y: number, fr: string, o: Parameters<typeof spawnFx>[4] = {}) => spawnFx(g.fx, x, y, fr, o);
  function applySettings() {
    store.set(SET_KEY, g.settings);
    sfx.muted = !g.settings.sound;
  }
  function applyDiff(d: Diff) {
    g.diff = d;
    store.set(DIFF_KEY, d);
  }

  function ambientFx(dt: number) {
    const s = g.s; if (!s || s.phase !== 'playing' || g.settings.reduce) return;
    const cosH = Math.cos(s.heading), sinH = Math.sin(s.heading);
    if (Math.abs(s.speed) > 120 && Math.random() < dt * 16) {
      const back = s.speed >= 0 ? -30 : 34;
      wfx(s.x + cosH * back + (Math.random() - 0.5) * 14, s.y + sinH * back + (Math.random() - 0.5) * 14, 'fx_smoke_01', {
        n: 1, speed: 14, s0: 12, s1: 30, life: 0.55, a: 0.32, tint: '#e6f6ff', vr: 1.5, drag: 1.2,
      });
    }
    if (s.boostT > 0 && Math.random() < dt * 26) {
      wfx(s.x - cosH * 34, s.y - sinH * 34, 'fx_twirl_02', { n: 1, speed: 30, dir: s.heading + Math.PI, spread: 0.5, s0: 22, s1: 48, life: 0.42, a: 0.8, add: true, tint: '#9fe8ff', vr: 8 });
    }
    if (s.maelstrom && Math.random() < dt * 30) {
      const m = s.maelstrom, a = Math.random() * TAU, rr0 = 60 + Math.random() * 90;
      wfx(m.x + Math.cos(a) * rr0, m.y + Math.sin(a) * rr0, 'fx_twirl_01', { n: 1, speed: 20, dir: a + Math.PI / 2, spread: 0.6, s0: 30, s1: 66, life: 0.5, a: 0.75, add: true, tint: '#9fe8ff', vr: 10 });
    }
    if (s.kraken && s.kraken.hp > 0 && Math.random() < dt * 7) {
      const lair = ISLAND_BY_ID.longvuong, a = Math.random() * TAU, rr0 = 40 + Math.random() * 150;
      wfx(lair.x + Math.cos(a) * rr0, lair.y + Math.sin(a) * rr0, 'fx_smoke_01', { n: 1, speed: 12, vx: -10, vy: -26, s0: 26, s1: 66, life: 1.6, a: 0.34, tint: '#a070e0', vr: 0.9, drag: 0.6 });
    }
  }

  function startNew(daily: boolean) {
    const s = createGame({ diff: g.diff, daily, dailyKey: daily ? dateKey() : undefined });
    g.s = s; g.lastDaily = daily; g.phase = 'play'; g.panel = 'none'; g.prev = 'none';
    g.waypoint = null; g.rumor = ''; g.floats = []; g.booms = []; g.banner = null; g.fx = [];
    g.codexCache = {}; g.anchoredNow = false;
    g.camX = s.x; g.camY = s.y; g.camZoom = g.touch ? 0.82 : 1;
    g.saveT = 4; g.touchHint = 7;
    drainEvents(s);
    addBanner(daily ? `🌅 Hành trình ${dateKey()}` : '⛵ Ra khơi!', daily ? 'Hải trình hàng ngày — hạt giống riêng' : `${DIFF_LABEL[g.diff]} · ${titleOf(s)}`, 2.4, '#ffe08a');
    saveNow();
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.18, 'triangle', 0.14, undefined, 0.1);
    sfx.drone(true, 55, 0.04);
  }
  function continueGame() {
    const s = loadSave();
    if (!s) { startNew(g.lastDaily); return; }
    g.s = s; g.phase = 'play'; g.panel = 'none'; g.prev = 'none';
    g.waypoint = null; g.rumor = ''; g.floats = []; g.booms = []; g.banner = null; g.fx = [];
    g.codexCache = s.codex; g.anchoredNow = false;
    g.camX = s.x; g.camY = s.y; g.camZoom = g.touch ? 0.82 : 1;
    g.saveT = 5; g.touchHint = 5;
    drainEvents(s);
    addBanner('⛵ Chào mừng trở lại!', `${titleOf(s)} · ${fmt(s.gold)} vàng · ${s.relics.length}/6 cổ vật`, 2.2, '#b8f2ff');
    sfx.unlock();
    sfx.tone(440, 0.12, 'triangle', 0.14);
    sfx.drone(true, 55, 0.04);
  }
  function finishGame() {
    const s = g.s;
    if (!s) return;
    g.phase = 'done'; g.panel = 'none';
    const sc = gameScore(s);
    recordScore('haitrinh', sc);
    if (sc > g.best) { g.best = sc; store.set(BEST_KEY, g.best); }
    if (s.phase === 'win') { g.wins++; store.set(WINS_KEY, g.wins); }
    store.set(SAVE_KEY, '');
    g.hasSave = false;
    g.codexCache = s.codex;
    sfx.drone(false);
    if (s.phase === 'win') {
      [523, 659, 784, 1047, 1319].forEach((f, i) => sfx.tone(f, 0.24, 'triangle', 0.17, undefined, i * 0.12));
      g.flash = 0.8;
    } else {
      sfx.tone(180, 0.5, 'sawtooth', 0.18, 60);
      sfx.noise(0.5, 0.2, 120, 0.6);
    }
  }

  function processEvents(evs: GameEvent[]) {
    const s = g.s;
    if (!s) return;
    for (const ev of evs) {
      const v = ev.value ?? 0;
      switch (ev.t) {
        case 'fire': {
          sfx.noise(0.18, 0.13, 160, 0.7); sfx.tone(88, 0.18, 'sawtooth', 0.13, 46);
          addShake(0.16);
          const bx = s.x + Math.cos(s.heading) * 30, by = s.y + Math.sin(s.heading) * 30;
          parts.burst(bx, by, 8, { colors: ['#ffd166', '#ff8b3a', '#fff'], speed: 180, size: 4, life: 0.4 });
          wfx(bx, by, 'fx_muzzle_01', { n: 1, dir: s.heading, spread: 0.5, speed: 30, s0: 34, s1: 58, life: 0.16, a: 0.95, add: true, tint: '#ffd27a' });
          wfx(bx, by, 'fx_smoke_02', { n: 3, dir: s.heading, spread: 0.7, speed: 105, s0: 16, s1: 44, life: 0.55, a: 0.42, tint: '#dbe8ff', vr: 1.4 });
          break;
        }
        case 'ram':
          sfx.noise(0.25, 0.2, 140, 0.6); sfx.tone(70, 0.28, 'sawtooth', 0.18, 38); addShake(0.5);
          boom(s.x + Math.cos(s.heading) * 26, s.y + Math.sin(s.heading) * 26, 40, '#ffb066');
          wfx(s.x + Math.cos(s.heading) * 26, s.y + Math.sin(s.heading) * 26, 'fx_spark_02', { n: 4, speed: 190, s0: 20, s1: 46, life: 0.34, a: 0.9, add: true, tint: '#ffc27a', vr: 3 });
          wfx(s.x + Math.cos(s.heading) * 26, s.y + Math.sin(s.heading) * 26, 'fx_smoke_03', { n: 3, speed: 70, s0: 20, s1: 52, life: 0.5, a: 0.45, tint: '#cbd8ea' });
          break;
        case 'sunk':
          sfx.noise(0.34, 0.22, 150, 0.5); sfx.tone(65, 0.36, 'sawtooth', 0.17, 32);
          addShake(0.42); addFloat(s.x, s.y - 34, `☠️ ${ev.name ?? 'Tàu địch'} +${v} 🪙`, '#ffd166', 18);
          for (let i = 0; i < 14; i++) addFloat(s.x + (Math.random() - 0.5) * 60, s.y - 20 + Math.random() * 20, '🪙', '#ffe08a', 13 + Math.random() * 4);
          wfx(s.x, s.y, 'fx_fire_01', { n: 2, speed: 34, s0: 56, s1: 108, life: 0.42, a: 0.92, add: true, tint: '#ffb04a', vr: 2 });
          wfx(s.x, s.y, 'fx_smoke_04', { n: 6, speed: 95, s0: 26, s1: 78, life: 0.95, a: 0.42, tint: '#c9d4e6', vr: 1.2, drag: 1.6 });
          wfx(s.x, s.y, 'fx_spark_01', { n: 3, speed: 220, s0: 18, s1: 42, life: 0.4, a: 0.95, add: true, tint: '#ffe08a', vr: 4 });
          wfx(s.x, s.y, 'fx_circle_01', { n: 1, speed: 0, s0: 24, s1: 120, life: 0.55, a: 0.5, add: true, tint: '#ffffff' });
          break;
        case 'loot':
          if (ev.kind === 'gold') { addFloat(s.x, s.y - 30, `+${v} 🪙`, '#ffe08a', 16); wfx(s.x, s.y, 'fx_flare_01', { n: 2, speed: 60, s0: 14, s1: 30, life: 0.45, a: 0.9, add: true, tint: '#ffe08a' }); }
          else if (ev.kind === 'wood') addFloat(s.x, s.y - 30, `+${ev.amount ?? 1} 🪵`, '#d7b98a', 16);
          else if (ev.kind === 'food') addFloat(s.x, s.y - 30, `+${ev.amount ?? 1} 🍞`, '#ffd9a0', 16);
          else if (ev.kind === 'cargo') addFloat(s.x, s.y - 30, `+${ev.amount ?? 1} ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].icon} ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].name}`, '#a8f0c8', 16);
          else addFloat(s.x, s.y - 30, `+${v} 🪙`, '#ffe08a', 17);
          sfx.tone(760, 0.07, 'triangle', 0.09, 980);
          break;
        case 'relic':
          addBanner(`✨ ${ev.icon ?? '🏺'} ${ev.name ?? 'Cổ vật'}!`, `Cổ vật ${s.relics.length}/6 — ${RELIC_BY_ID[s.relics[s.relics.length - 1]]?.desc ?? ''}`, 2.6, '#ffe08a');
          g.flash = 0.7; sfx.tone(523, 0.12, 'triangle', 0.15); sfx.tone(784, 0.16, 'triangle', 0.15, undefined, 0.1); sfx.tone(1047, 0.3, 'triangle', 0.15, undefined, 0.22);
          parts.burst(s.x, s.y, 26, { colors: ['#ffe08a', '#fff', '#9fe8ff'], speed: 240, size: 5, life: 0.8 });
          wfx(s.x, s.y, 'fx_magic_02', { n: 1, speed: 0, s0: 46, s1: 130, life: 0.9, a: 0.85, add: true, tint: '#ffe08a', vr: 1.5 });
          wfx(s.x, s.y, 'fx_star_01', { n: 7, speed: 150, s0: 18, s1: 42, life: 0.7, a: 0.95, add: true, tint: '#ffe9a8', vr: 2 });
          break;
        case 'relicLocked':
          addFloat(s.x, s.y - 32, '🌕 Ngọc Long Vương chỉ hiện ban đêm (19:00–05:00)!', '#d9c8ff', 16);
          sfx.tone(200, 0.14, 'square', 0.08);
          break;
        case 'discover':
          addBanner(`🏝️ Khám phá ${ev.name ?? ''}`, `${s.counters.discovered}/${ISLANDS.length} hòn đảo — +25 XP`, 2, '#b8f2ff');
          sfx.tone(620, 0.09, 'triangle', 0.11); sfx.tone(830, 0.14, 'triangle', 0.1, undefined, 0.08);
          break;
        case 'chest':
          addFloat(s.x, s.y - 30, `🪙 +${v} · ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].icon} ×${ev.amount ?? 1}`, '#ffe08a', 18);
          sfx.tone(660, 0.08, 'triangle', 0.12); sfx.tone(990, 0.16, 'triangle', 0.11, undefined, 0.08);
          addShake(0.22);
          wfx(s.x, s.y, 'fx_star_02', { n: 5, speed: 120, s0: 16, s1: 38, life: 0.55, a: 0.95, add: true, tint: '#ffe08a', vr: 2 });
          break;
        case 'fishStart':
          if (s.fishing) wfx(s.fishing.spotX, s.fishing.spotY, 'fx_circle_01', { n: 1, speed: 0, s0: 18, s1: 54, life: 0.6, a: 0.7, add: true, tint: '#dff4ff' });
          sfx.tone(300, 0.12, 'sine', 0.08, 420); addFloat(s.x, s.y - 30, '🎣 Thả cần...', '#b8f2ff', 16); break;
        case 'fishBite':
          if (s.fishing) {
            wfx(s.fishing.spotX, s.fishing.spotY, 'fx_circle_02', { n: 1, speed: 0, s0: 20, s1: 64, life: 0.45, a: 0.9, add: true, tint: '#ffe9a8' });
            wfx(s.fishing.spotX, s.fishing.spotY, 'fx_smoke_02', { n: 2, speed: 50, s0: 16, s1: 34, life: 0.5, a: 0.5, tint: '#dff4ff' });
          }
          sfx.tone(920, 0.09, 'square', 0.1); addFloat(s.x, s.y - 30, '❗ Cá cắn!', '#ffd166', 18); break;
        case 'fishCatch': {
          const f = s.fishing;
          if (f) {
            wfx(f.spotX, f.spotY, 'fx_circle_01', { n: 1, speed: 0, s0: 26, s1: 96, life: 0.55, a: 0.8, add: true, tint: '#ffffff' });
            wfx(f.spotX, f.spotY, 'fx_smoke_03', { n: 4, speed: 110, s0: 16, s1: 42, life: 0.6, a: 0.6, tint: '#dff4ff' });
            wfx(f.spotX, f.spotY, 'fx_star_03', { n: 4, speed: 120, s0: 16, s1: 34, life: 0.6, a: 0.9, add: true, tint: '#ffe9a8' });
          }
          addFloat(s.x, s.y - 32, `${ev.icon ?? '🐟'} ${ev.name ?? 'Cá'} ${ev.text ?? ''} · +${v} 🪙`, '#a8f0c8', 18);
          sfx.tone(700, 0.08, 'triangle', 0.11); sfx.tone(940, 0.14, 'triangle', 0.11, undefined, 0.08);
          break;
        }
        case 'fishMiss':
          if (s.fishing) wfx(s.fishing.spotX, s.fishing.spotY, 'fx_circle_01', { n: 1, speed: 0, s0: 16, s1: 44, life: 0.5, a: 0.5, add: true, tint: '#cfe9ff' });
          addFloat(s.x, s.y - 30, 'Cá thoát mất rồi...', '#ff9aa8', 16); sfx.tone(210, 0.16, 'triangle', 0.1, 140); break;
        case 'skill':
          addFloat(s.x, s.y - 36, `✨ ${ev.name ?? 'Kỹ năng'}!`, '#c8b8ff', 18); addShake(0.2);
          wfx(s.x, s.y, 'fx_twirl_02', { n: 4, speed: 120, s0: 26, s1: 64, life: 0.55, a: 0.9, add: true, tint: ev.name === 'Bão Đạn' ? '#ffd27a' : '#9fe8ff', vr: 6 });
          sfx.tone(520, 0.1, 'sawtooth', 0.1, 880); break;
        case 'levelup':
          addBanner(`⬆️ Cấp ${ev.level ?? s.level} — ${titleOf(s)}`, `Máu tối đa ${shipMaxHp(s)} · sát thương ${cannonDmgOf(s).toFixed(1)}`, 2.4, '#a8f0c8');
          g.flash = 0.6; addShake(0.25);
          sfx.tone(523, 0.12, 'triangle', 0.13); sfx.tone(659, 0.12, 'triangle', 0.13, undefined, 0.09); sfx.tone(880, 0.24, 'triangle', 0.13, undefined, 0.18);
          parts.burst(s.x, s.y, 20, { colors: ['#a8f0c8', '#ffe08a', '#fff'], speed: 210, size: 4, life: 0.7 });
          wfx(s.x, s.y, 'fx_magic_01', { n: 1, speed: 0, s0: 50, s1: 120, life: 0.8, a: 0.85, add: true, tint: '#a8f0c8', vr: 2 });
          wfx(s.x, s.y, 'fx_star_02', { n: 6, speed: 140, s0: 16, s1: 40, life: 0.65, a: 0.95, add: true, tint: '#ffe08a', vr: 2 });
          break;
        case 'quest':
          addBanner(`📜 ${ev.text ?? 'Hoàn thành nhiệm vụ'}`, v > 0 ? `Thưởng +${v} vàng` : 'Tiến trình huyền thoại', 2.6, '#ffe08a');
          sfx.tone(660, 0.1, 'triangle', 0.12); sfx.tone(880, 0.18, 'triangle', 0.12, undefined, 0.09);
          wfx(s.x, s.y, 'fx_star_04', { n: 4, speed: 110, s0: 16, s1: 36, life: 0.6, a: 0.9, add: true, tint: '#ffe08a' });
          break;
        case 'port': {
          g.panel = 'port'; g.prev = 'none'; g.portId = ev.id ?? 'binhminh'; g.tab = 'market'; g.rumor = '';
          g.s!.speed *= 0.1;
          sfx.unlock(); sfx.tone(440, 0.09, 'triangle', 0.1); sfx.tone(660, 0.12, 'triangle', 0.1, undefined, 0.07);
          saveNow();
          break;
        }
        case 'board':
          addBanner(`🪜 Đổ bộ thành công!`, `Chiếm ${ev.name ?? 'tàu địch'} + thưởng`, 1.8, '#ffd166'); addShake(0.3);
          wfx(s.x, s.y, 'fx_star_02', { n: 5, speed: 140, s0: 16, s1: 40, life: 0.55, a: 0.9, add: true, tint: '#ffd166' });
          break;
        case 'boardFail':
          addFloat(s.x, s.y - 32, 'Tàu địch còn >30% máu mới đổ bộ được!', '#ff9aa8', 15); sfx.tone(170, 0.1, 'square', 0.08); break;
        case 'noGold':
          addFloat(s.x, s.y - 32, 'Thiếu vàng!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'noStock':
          addFloat(s.x, s.y - 32, 'Cảng hết hàng rồi!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'cargoFull':
          addFloat(s.x, s.y - 32, 'Khoang hàng đã đầy!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'noMaterial':
          addFloat(s.x, s.y - 32, 'Thiếu gỗ hoặc vàng!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'crewFull':
          addFloat(s.x, s.y - 32, 'Thủy thủ đoàn đã đủ 6 người!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'buy':
          sfx.tone(600, 0.06, 'triangle', 0.09); addFloat(s.x, s.y - 30, `Mua ${ev.amount ?? 1} ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].icon} −${v} 🪙`, '#ffd9a0', 15, false); break;
        case 'sell':
          sfx.tone(760, 0.07, 'triangle', 0.1); break;
        case 'upgrade':
          sfx.tone(520, 0.1, 'triangle', 0.12); sfx.tone(780, 0.16, 'triangle', 0.12, undefined, 0.08); break;
        case 'repair':
          sfx.tone(620, 0.09, 'sine', 0.11); sfx.tone(820, 0.13, 'sine', 0.1, undefined, 0.07); break;
        case 'crew':
          sfx.tone(480, 0.1, 'triangle', 0.1); break;
        case 'provision':
          sfx.tone(560, 0.07, 'triangle', 0.09); break;
        case 'bountyClear':
          sfx.tone(440, 0.1, 'triangle', 0.11); sfx.tone(660, 0.16, 'triangle', 0.11, undefined, 0.08); break;
        case 'boost':
          sfx.noise(0.22, 0.12, 500, 0.6);
          wfx(s.x - Math.cos(s.heading) * 28, s.y - Math.sin(s.heading) * 28, 'fx_twirl_01', { n: 2, speed: 60, s0: 26, s1: 54, life: 0.5, a: 0.85, add: true, tint: '#9fe8ff', vr: 8 });
          break;
        case 'hit':
          sfx.noise(0.12, 0.12, 220, 0.7); addShake(0.2);
          wfx(s.x, s.y, 'fx_spark_03', { n: 3, speed: 170, s0: 16, s1: 38, life: 0.32, a: 0.9, add: true, tint: '#ffb07a', vr: 4 });
          wfx(s.x, s.y, 'fx_smoke_01', { n: 2, speed: 50, s0: 16, s1: 36, life: 0.45, a: 0.45, tint: '#cdd6e4' });
          break;
        case 'weather':
          addFloat(W / 2, 96, `${weatherIcon(s.weather)} ${ev.text ?? WEATHER_LABEL[s.weather]}`, '#cfe9ff', 16, false);
          sfx.noise(0.3, 0.08, 380, 0.4);
          break;
        case 'night':
          sfx.tone(330, 0.3, 'sine', 0.07, 220); break;
        case 'dawn': {
          const wages = v;
          addBanner('🌅 Bình minh', `Trả lương thủy thủ −${wages} 🪙 · lương thực ${Math.max(0, s.food)}`, 2, '#ffe3a8');
          sfx.tone(392, 0.14, 'sine', 0.1); sfx.tone(523, 0.24, 'sine', 0.1, undefined, 0.12);
          break;
        }
        case 'noWage':
          addFloat(s.x, s.y - 32, 'Thiếu vàng trả lương — tinh thần giảm!', '#ff9aa8', 15); break;
        case 'lightning':
          g.lightning = 0.55; addShake(0.28);
          sfx.noise(0.4, 0.16, 90, 0.5);
          if (ev.x !== undefined && ev.y !== undefined) {
            boom(ev.x, ev.y, 70, '#dff3ff');
            wfx(ev.x, ev.y, 'fx_spark_01', { n: 3, speed: 120, s0: 40, s1: 90, life: 0.35, a: 0.95, add: true, tint: '#dff3ff', vr: 4 });
            wfx(ev.x, ev.y, 'fx_light_02', { n: 1, speed: 0, s0: 60, s1: 130, life: 0.4, a: 0.8, add: true, tint: '#cfe9ff' });
          }
          break;
        case 'hunter':
          addBanner('🏹 Thợ săn tiền thưởng truy nã bạn!', `Truy nã ${s.bountyStars}★ — trả vàng ở cảng để xóa`, 2.2, '#ffb3b8');
          sfx.tone(150, 0.3, 'sawtooth', 0.12, 100); break;
        case 'wanted':
          addFloat(s.x, s.y - 34, `⭐ Truy nã ${v} sao`, '#ffb347', 17); break;
        case 'merchantFlee':
          addFloat(s.x, s.y - 30, '💰 Tàu buôn bỏ chạy!', '#ffe08a', 16);
          wfx(s.x, s.y, 'fx_smoke_03', { n: 3, speed: 80, s0: 18, s1: 44, life: 0.55, a: 0.45, tint: '#e8e2d2' });
          break;
        case 'boss': {
          addBanner(`☠️ ${ev.name ?? 'Trùm'} xuất hiện!`, ev.name === 'Kraken' ? 'Đánh vào lõi — né mực độc và xúc tu' : 'Hạ gục Thuyền Trưởng Bóng Đêm để nhận thưởng lớn', 2.8, '#ff9aa8');
          addShake(0.55); g.flash = 0.35;
          sfx.tone(70, 0.6, 'sawtooth', 0.16, 42); sfx.noise(0.5, 0.14, 100, 0.6);
          const lair = ISLAND_BY_ID.longvuong;
          const bx = ev.name === 'Kraken' ? lair.x : s.x, by = ev.name === 'Kraken' ? lair.y : s.y;
          wfx(bx, by, 'fx_twirl_03', { n: 4, speed: 130, s0: 44, s1: 120, life: 0.9, a: 0.85, add: true, tint: '#c58cff', vr: 6 });
          wfx(bx, by, 'fx_smoke_04', { n: 4, speed: 70, s0: 40, s1: 110, life: 1.1, a: 0.4, tint: '#7a5aa8', vr: 1.5 });
          break;
        }
        case 'bossDown':
          addBanner(`☠️ Hạ gục ${ev.name ?? 'trùm'}!`, `Thưởng +${v} 🪙`, 2.4, '#ffd166');
          g.flash = 0.6; addShake(0.6); sfx.tone(98, 0.4, 'sawtooth', 0.16, 50);
          for (let i = 0; i < 20; i++) addFloat(s.x + (Math.random() - 0.5) * 80, s.y - 20 + Math.random() * 30, '🪙', '#ffe08a', 14 + Math.random() * 5);
          wfx(s.x, s.y, 'fx_magic_02', { n: 1, speed: 0, s0: 50, s1: 150, life: 1, a: 0.85, add: true, tint: '#ffe08a', vr: 2 });
          wfx(s.x, s.y, 'fx_star_01', { n: 8, speed: 190, s0: 20, s1: 52, life: 0.8, a: 0.95, add: true, tint: '#ffe08a', vr: 3 });
          break;
        case 'krakenRage': {
          addBanner('🐙 Kraken cuồng nộ!', 'Pha 2: xúc tu nhanh hơn, mực độc dày đặc', 2.2, '#ff9aa8');
          addShake(0.7); g.flash = 0.4; sfx.tone(58, 0.7, 'sawtooth', 0.18, 30);
          const lair = ISLAND_BY_ID.longvuong;
          wfx(lair.x, lair.y, 'fx_fire_01', { n: 3, speed: 60, s0: 70, s1: 150, life: 0.6, a: 0.85, add: true, tint: '#ff6a8a', vr: 2 });
          wfx(lair.x, lair.y, 'fx_circle_01', { n: 1, speed: 0, s0: 80, s1: 260, life: 0.7, a: 0.6, add: true, tint: '#ff9ab8' });
          break;
        }
        case 'krakenDead': {
          g.flash = 1; addShake(0.9); sfx.noise(0.8, 0.24, 80, 0.5); sfx.tone(73, 0.9, 'sawtooth', 0.2, 36);
          const lair = ISLAND_BY_ID.longvuong;
          wfx(lair.x, lair.y, 'fx_fire_01', { n: 5, speed: 150, s0: 70, s1: 160, life: 0.7, a: 0.95, add: true, tint: '#ffb04a', vr: 3 });
          wfx(lair.x, lair.y, 'fx_smoke_04', { n: 8, speed: 140, s0: 40, s1: 130, life: 1.3, a: 0.5, tint: '#9a8ac8', vr: 2, drag: 1.4 });
          wfx(lair.x, lair.y, 'fx_magic_01', { n: 2, speed: 50, s0: 80, s1: 200, life: 1.1, a: 0.9, add: true, tint: '#c58cff', vr: 3 });
          break;
        }
        case 'hint':
          addFloat(W / 2, 100, ev.text ?? '', '#d9c8ff', 16, false); break;
        case 'dead':
          break;
        default:
          break;
      }
    }
  }

  const tabs = ['market', 'shipyard', 'tavern', 'bounty'] as const;
  const upgKeys: UpgradeKey[] = ['hull', 'sail', 'cannon', 'cargo'];
  const setKeys: (keyof Settings)[] = ['sound', 'shake', 'reduce', 'post'];

  function closeCodex() {
    if (g.codexFrom === 'menu') g.panel = 'none';
    else if (g.codexFrom === 'pause') g.panel = 'pause';
    else { g.panel = 'none'; saveNow(); }
  }
  function openCodex(from: 'menu' | 'pause' | 'none') {
    g.codexFrom = from; g.panel = 'codex'; g.codexGroup = 'world';
    sfx.tone(480, 0.06, 'triangle', 0.09);
  }
  function handleCodex() {
    if (st.pressed.has('Escape') || st.pressed.has('c')) { closeCodex(); return; }
    for (const c of st.clicks) {
      if (inRect(R.codexClose, c.x, c.y)) { closeCodex(); return; }
      if (g.codexFrom === 'menu' && inRect(R.panelClose, c.x, c.y)) { closeCodex(); return; }
      for (let i = 0; i < GROUPS.length; i++) {
        if (inRect(R.codexTab(i), c.x, c.y)) {
          g.codexGroup = GROUPS[i].id;
          sfx.tone(520, 0.05, 'triangle', 0.07);
          return;
        }
      }
    }
  }
  function handleSettings() {
    if (st.pressed.has('Escape')) { g.panel = g.setPrev; return; }
    for (const c of st.clicks) {
      if (inRect(R.setClose, c.x, c.y)) { g.panel = g.setPrev; sfx.tone(420, 0.06, 'triangle', 0.08); return; }
      for (let i = 0; i < setKeys.length; i++) {
        if (inRect(R.setRow(i), c.x, c.y)) {
          const k = setKeys[i];
          g.settings[k] = !g.settings[k];
          applySettings();
          sfx.tone(g.settings[k] ? 620 : 300, 0.07, 'triangle', 0.09);
          return;
        }
      }
    }
  }
  function handleMap() {
    if (st.pressed.has('Escape') || st.pressed.has('b') || st.pressed.has('Escape')) { g.panel = 'none'; saveNow(); return; }
    for (const c of st.clicks) {
      if (inRect(R.mapClose, c.x, c.y)) { g.panel = 'none'; saveNow(); return; }
      const s = g.s;
      if (s && c.x >= MAP.x && c.x <= MAP.x + MAP.s && c.y >= MAP.y && c.y <= MAP.y + MAP.s) {
        g.waypoint = {
          x: clamp((c.x - MAP.x) / MAP.s, 0, 1) * WORLD,
          y: clamp((c.y - MAP.y) / MAP.s, 0, 1) * WORLD,
        };
        sfx.tone(640, 0.07, 'triangle', 0.1);
        addFloat(c.x, c.y - 14, '📍 Điểm mốc', '#ffe08a', 14, false);
      }
    }
  }
  function handlePort() {
    const s = g.s;
    if (!s) return;
    if (st.pressed.has('Escape') || st.pressed.has('e')) { g.panel = 'none'; saveNow(); sfx.tone(380, 0.06, 'triangle', 0.08); return; }
    const pid = g.portId;
    for (const c of st.clicks) {
      if (inRect(R.panelClose, c.x, c.y)) { g.panel = 'none'; saveNow(); sfx.tone(380, 0.06, 'triangle', 0.08); return; }
      for (let i = 0; i < tabs.length; i++) {
        if (inRect(R.portTab(i), c.x, c.y)) { g.tab = tabs[i]; g.rumor = ''; sfx.tone(470, 0.05, 'triangle', 0.08); }
      }
      if (g.tab === 'market') {
        for (let i = 0; i < GOODS.length; i++) {
          const gd = GOODS[i];
          if (inRect(R.rowBuy(i), c.x, c.y)) buyGood(s, pid, gd.id, 1);
          else if (inRect(R.rowSell(i), c.x, c.y)) sellGood(s, pid, gd.id, 1);
          else if (inRect(R.rowSellAll(i), c.x, c.y)) {
            const q = s.cargo[gd.id];
            if (q > 0) sellGood(s, pid, gd.id, q);
          }
        }
      } else if (g.tab === 'shipyard') {
        for (let i = 0; i < upgKeys.length; i++) if (inRect(R.upgBtn(i), c.x, c.y)) upgradeShip(s, upgKeys[i]);
        if (inRect(R.repair, c.x, c.y)) repairAtPort(s);
        else if (inRect(R.hire, c.x, c.y)) hireCrew(s);
        else if (inRect(R.fine, c.x, c.y)) payBounty(s);
        else if (inRect(R.buyFood, c.x, c.y)) buyProvision(s, 'food', 1);
        else if (inRect(R.buyWood, c.x, c.y)) buyProvision(s, 'wood', 1);
      } else if (g.tab === 'tavern') {
        if (inRect(R.rumorBtn, c.x, c.y)) {
          g.rumor = getRumor(s);
          if (!s.codex['quest-rumors']) { s.codex['quest-rumors'] = 1; s.events.push({ t: 'feature', id: 'quest-rumors' }); }
          sfx.tone(520, 0.08, 'triangle', 0.09);
        } else if (inRect(R.tavernHire, c.x, c.y)) hireCrew(s);
      } else if (g.tab === 'bounty') {
        for (let i = 0; i < 3; i++) if (inRect(R.bountyClaim(i), c.x, c.y)) claimBounty(s, i);
      }
    }
    processEvents(drainEvents(s));
  }
  function handleMenu() {
    for (const c of st.clicks) {
      if (g.panel === 'codex') return;
      for (let i = 0; i < 3; i++) {
        if (inRect(R.diffChip(i), c.x, c.y)) {
          applyDiff((['easy', 'normal', 'hard'] as Diff[])[i]);
          sfx.unlock(); sfx.tone(520 + i * 80, 0.07, 'triangle', 0.09);
        }
      }
      if (inRect(R.play, c.x, c.y)) { if (g.hasSave) continueGame(); else startNew(false); return; }
      if (inRect(R.fresh, c.x, c.y)) { startNew(false); return; }
      if (inRect(R.daily, c.x, c.y)) { startNew(true); return; }
      if (inRect(R.codexMenu, c.x, c.y)) { sfx.unlock(); openCodex('menu'); return; }
      if (inRect(R.settingsMenu, c.x, c.y)) { g.setPrev = 'none'; g.panel = 'settings'; sfx.unlock(); sfx.tone(460, 0.06, 'triangle', 0.08); return; }
    }
  }
  function handlePause() {
    if (st.pressed.has('Escape') || st.pressed.has('p')) { g.panel = 'none'; sfx.tone(420, 0.06, 'triangle', 0.08); return; }
    if (st.pressed.has('c')) { openCodex('pause'); return; }
    for (const c of st.clicks) {
      if (inRect(R.pauseResume, c.x, c.y)) { g.panel = 'none'; sfx.tone(520, 0.06, 'triangle', 0.09); return; }
      if (inRect(R.pauseCodex, c.x, c.y)) { openCodex('pause'); return; }
      if (inRect(R.pauseSettings, c.x, c.y)) { g.setPrev = 'pause'; g.panel = 'settings'; sfx.tone(460, 0.06, 'triangle', 0.08); return; }
      if (inRect(R.pauseMenu, c.x, c.y)) {
        saveNow();
        g.phase = 'menu'; g.panel = 'none'; g.s = null;
        g.hasSave = !!loadSave();
        sfx.drone(false); sfx.tone(320, 0.12, 'triangle', 0.1);
        return;
      }
    }
  }
  function handleDone() {
    for (const c of st.clicks) {
      if (inRect(R.doneAgain, c.x, c.y)) { startNew(g.lastDaily); return; }
      if (inRect(R.doneMenu, c.x, c.y)) { g.phase = 'menu'; g.panel = 'none'; g.s = null; g.hasSave = !!loadSave(); sfx.tone(360, 0.1, 'triangle', 0.09); return; }
    }
  }

  const stop = runLoop((dt, t) => {
    g.time += dt;
    g.menuT += dt;
    g.flash = Math.max(0, g.flash - dt * 2.2);
    g.lightning = Math.max(0, g.lightning - dt * 2.4);
    g.shake = Math.max(0, g.shake - dt * 3);
    g.touchHint = Math.max(0, g.touchHint - dt);
    if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
    parts.update(dt);
    updateFx(g.fx, dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i]; f.life -= dt;
      if (f.world) f.y -= dt * 26;
      if (f.life <= 0) g.floats.splice(i, 1);
    }
    for (let i = g.booms.length - 1; i >= 0; i--) {
      g.booms[i].t += dt;
      if (g.booms[i].t >= g.booms[i].max) g.booms.splice(i, 1);
    }
    const px = st.ptr.x, py = st.ptr.y;
    const clicked = (r: Rect) => st.clicks.some((c) => inRect(r, c.x, c.y));
    const key = (k: string) => st.pressed.has(k);

    if (g.phase === 'menu') {
      g.menuS.hour = 9 + Math.sin(g.menuT * 0.03) * 0.9;
      g.menuS.night = false;
      if (g.panel === 'codex') handleCodex();
      else if (g.panel === 'settings') handleSettings();
      else handleMenu();
    } else if (g.phase === 'play' && g.s) {
      const s = g.s;
      if (g.panel === 'none') {
        let throttle = 0, turn = 0;
        if (s.phase === 'playing') {
          if (st.keys.has('w') || st.keys.has('ArrowUp')) throttle += 1;
          if (st.keys.has('s') || st.keys.has('ArrowDown')) throttle -= 1;
          if (st.keys.has('a') || st.keys.has('ArrowLeft')) turn -= 1;
          if (st.keys.has('d') || st.keys.has('ArrowRight')) turn += 1;
          let boost = st.keys.has('Shift'), anchor = st.keys.has('x');
          g.anchoredNow = anchor;
          if (g.touch && st.ptr.down) {
            const p = st.ptr;
            if (inRect(T.left, p.x, p.y)) turn -= 1;
            if (inRect(T.right, p.x, p.y)) turn += 1;
            if (inRect(T.sail, p.x, p.y)) throttle = 1;
            if (inRect(T.boost, p.x, p.y)) boost = true;
            if (inRect(T.anchor, p.x, p.y)) anchor = true;
            if (inRect(T.fire, p.x, p.y)) fireAuto(s);
          }
          if (key('e')) interact(s);
          if (key(' ')) fireAuto(s);
          if (key('q')) useBarrage(s);
          if (key('t')) useWhirl(s);
          if (key('r')) useRepair(s);
          if (key('b')) { g.panel = 'map'; drainEvents(s); }
          else if (key('c')) openCodex('none');
          else if (key('p') || key('Escape')) { g.panel = 'pause'; drainEvents(s); }
          const sx = g.shake > 0 && settings.shake && !settings.reduce ? (Math.random() - 0.5) * 18 * g.shake : 0;
          const sy = g.shake > 0 && settings.shake && !settings.reduce ? (Math.random() - 0.5) * 18 * g.shake : 0;
          for (const c of st.clicks) {
            if (g.panel !== 'none') break;
            if (g.touch) {
              if (inRect(T.fire, c.x, c.y)) { fireAuto(s); continue; }
              if (inRect(T.interact, c.x, c.y)) { interact(s); continue; }
              if (inRect(T.q, c.x, c.y)) { useBarrage(s); continue; }
              if (inRect(T.t, c.x, c.y)) { useWhirl(s); continue; }
              if (inRect(T.r, c.x, c.y)) { useRepair(s); continue; }
              if (inRect(T.anchor, c.x, c.y) || inRect(T.boost, c.x, c.y) || inRect(T.sail, c.x, c.y) || inRect(T.left, c.x, c.y) || inRect(T.right, c.x, c.y)) continue;
            }
            if (inRect(R.hudMap, c.x, c.y)) { g.panel = 'map'; continue; }
            if (inRect(R.hudCodex, c.x, c.y)) { openCodex('none'); continue; }
            if (inRect(R.hudPause, c.x, c.y)) { g.panel = 'pause'; continue; }
            if (inRect(R.minimap, c.x, c.y)) { g.panel = 'map'; continue; }
            if (inRect(R.pauseResume, c.x, c.y)) continue;
            const wx = (c.x - W / 2 - sx) / g.camZoom + g.camX;
            const wy = (c.y - H / 2 - sy) / g.camZoom + g.camY;
            fireAt(s, Math.atan2(wy - s.y, wx - s.x));
          }
          if (g.panel === 'none') {
            update(s, dt, { throttle, turn, anchor, boost });
            processEvents(drainEvents(s));
            ambientFx(dt);
            if ((s.phase as string) === 'win' || (s.phase as string) === 'dead') {
              finishGame();
            } else {
              const k = Math.min(1, dt * 4.5);
              g.camX = lerp(g.camX, s.x, k);
              g.camY = lerp(g.camY, s.y, k);
              g.camZoom = lerp(g.camZoom, g.touch ? 0.82 : 1, Math.min(1, dt * 3));
              g.saveT -= dt;
              if (g.saveT <= 0) { g.saveT = 5; saveNow(); }
            }
          }
        } else {
          finishGame();
        }
      } else if (g.panel === 'port') handlePort();
      else if (g.panel === 'codex') handleCodex();
      else if (g.panel === 'map') handleMap();
      else if (g.panel === 'pause') handlePause();
      else if (g.panel === 'settings') handleSettings();
    } else if (g.phase === 'done' && g.s) {
      if (g.panel === 'settings') handleSettings();
      else handleDone();
    }

    drawAll(ctx, g, st, t, parts, px, py);
    if (g.settings.post && g.phase !== 'menu') {
      fx.render(t, {
        bloom: g.settings.reduce ? 0.16 : 0.46,
        chroma: g.settings.reduce ? 0 : 0.22,
        grain: g.settings.reduce ? 0.02 : 0.04,
        vig: 0.18,
      });
    }
    st.endFrame();
  });

  return () => {
    saveNow();
    stop();
    sfx.drone(false);
    fx.dispose();
    st.destroy();
  };
}

// ---------- Vẽ thế giới ----------
function weatherIcon(w: Weather): string {
  return w === 'clear' ? '☀️' : w === 'windy' ? '💨' : w === 'rain' ? '🌧️' : w === 'fog' ? '🌫️' : '⛈️';
}
function drawRock(ctx: Ctx, r: { x: number; y: number; r: number; kind: string }, t: number) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.ellipse(0, 4, r.r + 8 + Math.sin(t * 2 + r.x) * 2, r.r * 0.72 + 4, 0, 0, TAU); ctx.fill();
  if (atlasOk) {
    const bob = Math.sin(t * 1.5 + r.x * 0.02) * 1.5;
    if (r.kind === 'iceberg') {
      if (spr(ctx, 'background_rock_a', 0, -r.r * 0.18 + bob, r.r * 2.35, { ay: 0.72 })) { ctx.restore(); return; }
    } else if (r.kind === 'lava') {
      const pul = 0.55 + 0.35 * Math.sin(t * 3.4 + r.y);
      const lg = ctx.createRadialGradient(0, -r.r * 0.2, 2, 0, -r.r * 0.2, r.r * 1.5);
      lg.addColorStop(0, `rgba(255,140,60,${0.55 * pul})`);
      lg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(0, -r.r * 0.2, r.r * 1.5, 0, TAU); ctx.fill();
      if (spr(ctx, 'rock_a', 0, -r.r * 0.12 + bob * 0.5, r.r * 2.2, { ay: 0.72, tint: '#3b2a33' })) {
        ctx.fillStyle = `rgba(255,150,60,${0.6 + 0.3 * Math.sin(t * 4 + r.y)})`;
        ctx.beginPath(); ctx.ellipse(0, -r.r * 0.15, r.r * 0.42, r.r * 0.2, -0.1, 0, TAU); ctx.fill();
        ctx.restore(); return;
      }
    } else if (spr(ctx, 'rock_a', 0, -r.r * 0.12 + bob * 0.5, r.r * 2.2, { ay: 0.72 })) { ctx.restore(); return; }
  }
  if (r.kind === 'iceberg') {
    ctx.fillStyle = '#dff1ff';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU, d = r.r * (0.7 + hashN(i + r.x) * 0.4);
      const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.75 - 6;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9cc9e8';
    ctx.beginPath(); ctx.moveTo(0, -r.r * 0.6); ctx.lineTo(r.r * 0.6, r.r * 0.3); ctx.lineTo(0, r.r * 0.2); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = r.kind === 'lava' ? '#2d2228' : '#6a6f7c';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU, d = r.r * (0.72 + hashN(i * 2.3 + r.x) * 0.36);
      const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.8 - 5;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = r.kind === 'lava' ? 'rgba(255,130,60,.8)' : 'rgba(255,255,255,.2)';
    ctx.lineWidth = 2; ctx.stroke();
    if (r.kind === 'lava') {
      ctx.fillStyle = `rgba(255,140,60,${0.55 + 0.3 * Math.sin(t * 4 + r.y)})`;
      ctx.beginPath(); ctx.arc(0, -6, r.r * 0.3, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawChestX(ctx: Ctx, c: { x: number; y: number }, t: number) {
  ctx.save();
  ctx.translate(c.x, c.y);
  const pulse = 0.7 + 0.3 * Math.sin(t * 3 + c.x);
  ctx.strokeStyle = `rgba(255,215,110,${0.35 * pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.lineDashOffset = -t * 14;
  ctx.beginPath(); ctx.arc(0, 0, 30 + pulse * 4, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 14;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  const d = 11;
  ctx.beginPath(); ctx.moveTo(-d, -d); ctx.lineTo(d, d); ctx.moveTo(d, -d); ctx.lineTo(-d, d); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = '15px serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🗺️', 0, -24);
  ctx.restore();
}

function drawFishSpot(ctx: Ctx, sp: FishSpot, t: number, night: boolean, active: boolean) {
  ctx.save();
  ctx.translate(sp.x, sp.y);
  const mainFish = SPOT_FISH[sp.biome] ?? 'fish_blue';
  const school = SPOT_SCHOOL[sp.biome] ?? ['fish_blue', 'fish_orange', 'fish_pink'];
  // Đàn cá nhỏ bơi lượn quanh điểm câu
  if (atlasOk) {
    for (let k = 0; k < 3; k++) {
      const dir = k === 1 ? -1 : 1;
      const w0 = 0.75 + k * 0.22;
      const a = t * w0 * dir + k * 2.15 + sp.x * 0.011;
      const rx = 34 + k * 10, ry = 19 + k * 5;
      const fx = Math.cos(a) * rx + Math.sin(t * 0.8 + k) * 4;
      const fy = Math.sin(a) * ry + Math.sin(t * 1.9 + k * 1.7) * 2.5;
      const ang = Math.atan2(Math.cos(a) * ry * dir, -Math.sin(a) * rx * dir);
      drawSwimFish(ctx, school[k % school.length], fx, fy, 20 + k * 3, ang, t, k + sp.x * 0.01);
    }
    if (!active) {
      for (let i = 0; i < 2; i++) {
        const p = (t * 0.22 + i * 0.5 + (sp.x % 7) * 0.13) % 1;
        spr(ctx, 'bubble_a', Math.sin(t * 2 + i * 3 + sp.x) * 9 + (i ? 8 : -7), 10 - p * 30, 11 + p * 4, { alpha: (1 - p) * 0.55 });
      }
    }
  }
  const ph = (t * 0.5) % 1;
  for (let i = 0; i < 3; i++) {
    const q = (ph + i / 3) % 1;
    ctx.strokeStyle = `rgba(${night ? '150,220,255' : '235,250,255'},${(1 - q) * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 + q * 36, 9 + q * 22, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(8,30,48,.5)';
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, TAU); ctx.fill();
  const bob = Math.sin(t * 1.8 + sp.x) * 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (active) {
    ctx.font = '20px serif';
    ctx.fillText('🎣', 0, bob);
  } else if (!spr(ctx, mainFish, Math.sin(t * 1.1 + sp.x) * 5, bob * 0.8, 24, { rot: Math.sin(t * 1.4 + sp.x) * 0.12 })) {
    ctx.font = '15px serif';
    ctx.fillText('🐟', 0, bob);
  }
  // Cá nhảy khỏi mặt nước theo chu kỳ + bọt nước
  if (atlasOk && !active) {
    const jp = 4.4 + (sp.x % 5) * 0.17;
    const jt = (t + (sp.y % 3) * 0.9) % jp;
    const jd = 0.8;
    if (jt < jd) {
      const k = jt / jd;
      const side = (sp.x + sp.y) % 2 > 1 ? 1 : -1;
      const sx = 42 * side, ex = -16 * side;
      const x = lerp(sx, ex, k);
      const y = -Math.sin(k * Math.PI) * 36 - 2;
      const ang = Math.atan2(-Math.cos(k * Math.PI) * 36 * Math.PI, ex - sx);
      if (k < 0.3) {
        ctx.strokeStyle = `rgba(235,250,255,${0.5 * (1 - k / 0.3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(sx, 2, 6 + k * 70, 4 + k * 28, 0, 0, TAU); ctx.stroke();
      }
      drawSwimFish(ctx, mainFish, x, y, 26, ang, t + 3, sp.x * 0.02);
      if (k > 0.72) {
        const q2 = (k - 0.72) / 0.28;
        ctx.strokeStyle = `rgba(235,250,255,${0.55 * (1 - q2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(ex, 2, 5 + q2 * 42, 3 + q2 * 16, 0, 0, TAU); ctx.stroke();
      }
    }
  }
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = active ? '#ffe08a' : 'rgba(210,240,255,.75)';
  ctx.fillText(sp.name, 0, 26);
  ctx.restore();
}

function drawFloatingItem(ctx: Ctx, f: { x: number; y: number; kind: string; good?: GoodId; phase: number }, t: number) {
  ctx.save();
  ctx.translate(f.x, f.y + Math.sin(t * 2.2 + f.phase) * 3);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath(); ctx.ellipse(0, 6, 16, 6, 0, 0, TAU); ctx.fill();
  ctx.font = '19px serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ic = f.kind === 'wood' ? '🪵' : f.kind === 'gold' ? '🪙' : f.kind === 'food' ? '🍞' : GOOD_BY_ID[f.good ?? 'vai'].icon;
  ctx.fillText(ic, 0, -2);
  ctx.restore();
}

function drawEnemy(ctx: Ctx, e: Enemy, s: HS, t: number) {
  if (e.kind === 'tentacle') { drawTentacle(ctx, e, t); return; }
  const def = ENEMY_DEFS[e.kind];
  drawShip(ctx, e.x, e.y, e.heading, {
    t, night: s.night, kind: e.kind, speed: e.kind === 'merchant' && !e.provoked ? e.speed * 0.45 : e.provoked ? e.speed : e.speed * 0.35,
    hpPct: e.hp / e.maxHp,
  });
  if (e.provoked && (e.kind === 'captain' || e.kind === 'hunter' || e.kind === 'frigate' || e.kind === 'ghost')) {
    ctx.save();
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 6);
    ctx.beginPath(); ctx.arc(e.x, e.y - e.r - 28, 3.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
function drawEnemyBar(ctx: Ctx, e: Enemy, s: HS) {
  if (!e.provoked && e.kind !== 'captain') return;
  if (e.kind === 'shark' || e.kind === 'tentacle') return;
  const w = e.kind === 'captain' ? 68 : 46, h = 6;
  const x = e.x - w / 2, y = e.y - e.r * 1.5 - 24;
  const pct = clamp(e.hp / e.maxHp, 0, 1);
  ctx.save();
  rr(ctx, x, y, w, h, 3); ctx.fillStyle = 'rgba(6,10,20,.75)'; ctx.fill();
  if (pct > 0) { rr(ctx, x + 1, y + 1, (w - 2) * pct, h - 2, 2); ctx.fillStyle = pct > 0.5 ? '#7be08a' : pct > 0.25 ? '#ffd166' : '#ff6b7a'; ctx.fill(); }
  if (dist(s.x, s.y, e.x, e.y) < 560 || e.kind === 'captain') {
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,8,18,.8)';
    ctx.strokeText(ENEMY_DEFS[e.kind].name, e.x, y - 5);
    ctx.fillStyle = e.kind === 'merchant' ? '#ffe08a' : '#ffdada';
    ctx.fillText(ENEMY_DEFS[e.kind].name, e.x, y - 5);
  }
  if (ENEMY_DEFS[e.kind].hostile && e.hp <= e.maxHp * 0.3) {
    ctx.font = `700 10px ${FONT}`;
    ctx.fillStyle = '#a8f0c8';
    ctx.fillText('E: Đổ bộ!', e.x, y - 19);
  }
  ctx.restore();
}

function drawFishingLine(ctx: Ctx, s: HS, t: number) {
  const f = s.fishing; if (!f) return;
  const bx = f.spotX, by = f.spotY + Math.sin(t * 3) * 3;
  const bowX = s.x + Math.cos(s.heading) * 30, bowY = s.y + Math.sin(s.heading) * 30;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(bowX, bowY);
  ctx.quadraticCurveTo((bowX + bx) / 2, Math.min(bowY, by) - 24, bx, by);
  ctx.stroke();
  const bob = Math.sin(t * 3);
  ctx.fillStyle = '#e2473f'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by + 0.5, 2.6, 0, TAU); ctx.fill();
  // vòng gợn quanh phao
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(bx, by, 14 + bob * 3, 8 + bob * 2, 0, 0, TAU); ctx.stroke();
  if (f.phase === 'hook') {
    const ka = 0.5 + 0.5 * Math.sin(t * 14);
    ctx.fillStyle = `rgba(255,220,120,${0.55 * ka})`;
    ctx.beginPath(); ctx.arc(bx, by, 24, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBoom(ctx: Ctx, b: Boom) {
  const p = clamp(b.t / b.max, 0, 1);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, b.r * (0.5 + p));
  g.addColorStop(0, `rgba(255,240,190,${(1 - p) * 0.9})`);
  g.addColorStop(0.4, `rgba(255,160,70,${(1 - p) * 0.55})`);
  g.addColorStop(1, 'rgba(255,80,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, b.r * (0.5 + p), 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,225,170,${(1 - p) * 0.8})`;
  ctx.lineWidth = 3 * (1 - p) + 1;
  ctx.beginPath(); ctx.arc(0, 0, b.r * (0.3 + p * 1.1), 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawWaypoint(ctx: Ctx, s: HS, wp: { x: number; y: number }, t: number) {
  ctx.save();
  ctx.translate(wp.x, wp.y);
  const p = (t * 0.6) % 1;
  ctx.strokeStyle = `rgba(255,224,138,${1 - p})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, 16 + p * 34, 10 + p * 20, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
  ctx.font = '18px serif'; ctx.textAlign = 'center';
  ctx.fillText('📍', 0, -14 - Math.sin(t * 3) * 3);
  // vạch chỉ hướng từ tàu
  const a = Math.atan2(wp.y - s.y, wp.x - s.x), d = dist(s.x, s.y, wp.x, wp.y);
  if (d > 160) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a);
    ctx.strokeStyle = 'rgba(255,224,138,.5)';
    ctx.setLineDash([10, 14]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(Math.min(d - 30, 420), 0); ctx.stroke();
    ctx.setLineDash([]);
    const bob = Math.sin(t * 5) * 4;
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.moveTo(78 + bob, 0); ctx.lineTo(66 + bob, -6); ctx.lineTo(66 + bob, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawWorld(ctx: Ctx, g: UIState, s: HS, t: number, parts: Particles) {
  const zoom = g.camZoom, camX = g.camX, camY = g.camY;
  const shakeOn = g.shake > 0 && g.settings.shake && !g.settings.reduce;
  const shx = shakeOn ? (Math.random() - 0.5) * 18 * g.shake : 0;
  const shy = shakeOn ? (Math.random() - 0.5) * 18 * g.shake : 0;
  drawOcean(ctx, s, t, camX, camY, zoom, g.settings.reduce);
  const vx0 = camX - W / 2 / zoom - 120, vx1 = camX + W / 2 / zoom + 120;
  const vy0 = camY - H / 2 / zoom - 120, vy1 = camY + H / 2 / zoom + 120;
  const vis = (x: number, y: number, r: number) => x + r > vx0 && x - r < vx1 && y + r > vy0 && y - r < vy1;

  ctx.save();
  ctx.translate(W / 2 + shx, H / 2 + shy);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  for (const r of ROCKS) if (vis(r.x, r.y, r.r + 20)) drawRock(ctx, r, t);
  for (const c of s.chests) if (!c.opened && vis(c.x, c.y, 50)) drawChestX(ctx, c, t);
  for (const sp of FISH_SPOTS) if (vis(sp.x, sp.y, 80)) drawFishSpot(ctx, sp, t, s.night, s.fishing?.spotX === sp.x && s.fishing?.spotY === sp.y);
  ISLANDS.forEach((isl, i) => {
    if (vis(isl.x, isl.y, isl.r * 1.7)) drawIsland(ctx, isl, i, t, s.night, !!s.discovered[isl.id], isl.relic ? hasRelic(s, isl.relic) : false);
  });
  if (g.waypoint && vis(g.waypoint.x, g.waypoint.y, 60)) drawWaypoint(ctx, s, g.waypoint, t);
  for (const f of s.floats) if (f.active && vis(f.x, f.y, 30)) drawFloatingItem(ctx, f, t);

  const ents: { y: number; draw: () => void }[] = [];
  for (const e of s.enemies) if (vis(e.x, e.y, 80)) ents.push({ y: e.y, draw: () => drawEnemy(ctx, e, s, t) });
  const lair = ISLAND_BY_ID.longvuong;
  if (s.kraken && vis(lair.x, lair.y, 380)) {
    const k = s.kraken;
    ents.push({ y: lair.y - 30, draw: () => drawKraken(ctx, lair.x, lair.y, k.hp / k.maxHp, t, k.phase) });
  }
  ents.push({
    y: s.y,
    draw: () => drawShip(ctx, s.x, s.y, s.heading, {
      t, night: s.night, kind: 'player', speed: s.speed, hpPct: s.hp / shipMaxHp(s),
      sailLv: s.upgrades.sail, cannonLv: s.upgrades.cannon, hullLv: s.upgrades.hull, anchored: g.anchoredNow,
    }),
  });
  ents.sort((a, b) => a.y - b.y);
  for (const en of ents) en.draw();

  if (s.fishing) drawFishingLine(ctx, s, t);
  for (const e of s.enemies) if (vis(e.x, e.y, 100)) drawEnemyBar(ctx, e, s);
  drawProjectiles(ctx, s, t);
  for (const b of g.booms) drawBoom(ctx, b);
  parts.draw(ctx, true);
  drawFxList(ctx, g.fx);
  ctx.restore();
}

function screenOf(g: UIState, x: number, y: number): { x: number; y: number } {
  return { x: (x - g.camX) * g.camZoom + W / 2, y: (y - g.camY) * g.camZoom + H / 2 };
}

function drawWeather(ctx: Ctx, g: UIState, s: HS, t: number) {
  const dk = s.night ? 1 : s.hour > 18 ? clamp(s.hour - 18, 0, 1) : s.hour >= 5 && s.hour < 6 ? 1 - (s.hour - 5) : 0;
  if (dk > 0.02) {
    ctx.save();
    const ng = ctx.createLinearGradient(0, 0, 0, H);
    ng.addColorStop(0, `rgba(5,9,34,${0.62 * dk})`);
    ng.addColorStop(1, `rgba(3,8,24,${0.48 * dk})`);
    ctx.fillStyle = ng;
    ctx.fillRect(0, 0, W, H);
    // Quầng đèn lồng tàu
    const p = screenOf(g, s.x, s.y);
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 250 * g.camZoom);
    lg.addColorStop(0, `rgba(255,196,96,${0.34 * dk})`);
    lg.addColorStop(0.4, `rgba(255,160,70,${0.12 * dk})`);
    lg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(p.x, p.y, 250 * g.camZoom, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (s.weather === 'rain' || s.weather === 'storm') {
    const n = g.settings.reduce ? 36 : 110;
    ctx.save();
    ctx.strokeStyle = s.weather === 'storm' ? 'rgba(190,220,255,.32)' : 'rgba(200,225,255,.28)';
    ctx.lineWidth = 1.4;
    const ang = Math.cos(s.windDir) * 0.45 + 0.2;
    for (let i = 0; i < n; i++) {
      const h1 = hashN(i * 3.3), h2 = hashN(i * 9.1 + 4);
      const ry = ((h2 * H + t * 780 + i * 37) % (H + 80)) - 40;
      const rx = ((h1 * W + t * 240 * ang) % (W + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 10 + ang * 14, ry + 26);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (s.weather === 'storm') {
    ctx.fillStyle = 'rgba(8,12,28,.26)';
    ctx.fillRect(0, 0, W, H);
  } else if (s.weather === 'fog') {
    ctx.save();
    ctx.fillStyle = 'rgba(186,204,220,.2)';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const fx = ((t * (12 + i * 6) + i * 380) % (W + 480)) - 240;
      const fg = ctx.createRadialGradient(fx, 140 + i * 130, 40, fx, 140 + i * 130, 420);
      fg.addColorStop(0, 'rgba(210,225,238,.24)');
      fg.addColorStop(1, 'rgba(210,225,238,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  } else if (s.weather === 'windy') {
    const n = g.settings.reduce ? 10 : 26;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < n; i++) {
      const h1 = hashN(i * 4.7), h2 = hashN(i * 8.3 + 1);
      const wx = ((h1 * W + t * (160 + h1 * 120)) % (W + 200)) - 100;
      const wy = 80 + h2 * (H - 160);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 40, wy - 8, wx + 90, wy);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (g.lightning > 0.02) {
    ctx.fillStyle = `rgba(210,230,255,${g.lightning * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- HUD, bản đồ nhỏ, câu cá, nút chạm ----------
function drawHud(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const maxHp = shipMaxHp(s);
  const hpP = clamp(s.hp / maxHp, 0, 1);
  const xpP = clamp(s.xp / xpNeed(s.level), 0, 1);
  glass(ctx, 12, 10, 504, 68, 16, { shadow: 12 });
  // Huy hiệu cấp
  ctx.save();
  ctx.translate(46, 44);
  ctx.fillStyle = 'rgba(8,14,34,.85)';
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#7fe3ff'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + TAU * xpP); ctx.stroke();
  ctx.fillStyle = '#ffe08a';
  ctx.font = `900 20px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(s.level), 0, 1);
  ctx.restore();
  // Tên & danh hiệu
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 14.5px ${FONT}`;
  ctx.fillStyle = '#ffe8a3';
  ctx.fillText(`Thuyền trưởng · ${titleOf(s)}`, 78, 27);
  ctx.textAlign = 'right';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`Lv.${s.level}`, 294, 27);
  ctx.textAlign = 'left';
  // Thanh máu
  rr(ctx, 78, 40, 216, 14, 7); ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.fill();
  if (hpP > 0) {
    const hg = ctx.createLinearGradient(78, 0, 294, 0);
    hg.addColorStop(0, hpP < 0.3 ? '#ff5f6d' : '#ff8a5c'); hg.addColorStop(1, hpP < 0.3 ? '#ff9a6b' : '#ffe08a');
    rr(ctx, 79, 41, 214 * hpP, 12, 6); ctx.fillStyle = hg; ctx.fill();
  }
  ctx.font = `700 10.5px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.ceil(s.hp)} / ${maxHp}`, 186, 48);
  // XP
  rr(ctx, 78, 59, 216, 5, 2.5); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  if (xpP > 0) { rr(ctx, 79, 60, 214 * xpP, 3, 1.5); ctx.fillStyle = '#7fe3ff'; ctx.fill(); }
  // Tài nguyên
  ctx.textAlign = 'left';
  ctx.font = `700 13.5px ${FONT}`;
  ctx.fillStyle = '#ffe08a'; ctx.fillText(`🪙 ${fmt(s.gold)}`, 306, 26);
  ctx.fillStyle = '#d7b98a'; ctx.fillText(`🪵 ${s.wood}`, 306, 49);
  ctx.fillStyle = '#ffd9a0'; ctx.fillText(`🍞 ${s.food}`, 364, 49);
  ctx.fillStyle = '#a8f0c8'; ctx.fillText(`📦 ${cargoUsed(s)}/${cargoCapOf(s)}`, 406, 26);
  ctx.fillStyle = '#cfe0ff'; ctx.fillText(`👥 ${s.crew}/6`, 406, 49);
  ctx.fillStyle = '#ffb3c8'; ctx.fillText(`💪 ${s.morale}`, 460, 49);
  ctx.restore();

  // Cổ vật
  for (let i = 0; i < RELICS.length; i++) {
    const rl = RELICS[i], own = hasRelic(s, rl.id);
    const x = 14 + i * 33, y = 85;
    ctx.save();
    rr(ctx, x, y, 29, 29, 8);
    ctx.fillStyle = own ? 'rgba(80,64,20,.8)' : 'rgba(10,16,36,.55)';
    ctx.fill();
    ctx.strokeStyle = own ? 'rgba(255,214,110,.85)' : 'rgba(140,160,220,.2)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = own ? '17px serif' : '13px serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = own ? 1 : 0.35;
    ctx.fillText(own ? rl.icon : '·', x + 14.5, y + 15.5);
    ctx.restore();
  }

  // Đồng hồ + thời tiết + gió
  glass(ctx, 530, 10, 330, 42, 14, { shadow: 10 });
  const hh = Math.floor(s.hour), mm = Math.floor((s.hour % 1) * 60);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = s.night ? '#b8c8ff' : '#fff2c4';
  ctx.fillText(`${s.night ? '🌙' : '🌅'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, 546, 32);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(`${weatherIcon(s.weather)} ${WEATHER_LABEL[s.weather]}`, 636, 32);
  // Mũi tên gió
  ctx.save();
  ctx.translate(780, 31);
  ctx.rotate(s.windDir);
  ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(4, -5); ctx.moveTo(10, 0); ctx.lineTo(4, 5); ctx.stroke();
  ctx.restore();
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#bfe6ff';
  ctx.fillText(`${Math.round(s.windPower * 100)}%`, 798, 32);
  ctx.restore();
  if (s.bountyStars > 0) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = '#ffb347';
    ctx.shadowColor = '#ff6b3d'; ctx.shadowBlur = 10;
    ctx.fillText(`${'⭐'.repeat(s.bountyStars)} Truy nã ${s.bountyStars} sao`, 695, 66);
    ctx.restore();
  }
  // Thanh máu trùm
  const lair = ISLAND_BY_ID.longvuong;
  if (s.kraken) {
    const k = s.kraken, pct = clamp(k.hp / k.maxHp, 0, 1);
    const bx = 438, by = 86, bw = 500, bh = 20;
    ctx.save();
    rr(ctx, bx, by, bw, bh, 10); ctx.fillStyle = 'rgba(8,6,24,.82)'; ctx.fill();
    if (pct > 0) {
      const kg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      kg.addColorStop(0, k.phase === 2 ? '#ff5f6d' : '#b06bff'); kg.addColorStop(1, k.phase === 2 ? '#ffb347' : '#7fe3ff');
      rr(ctx, bx + 2, by + 2, (bw - 4) * pct, bh - 4, 8); ctx.fillStyle = kg; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(210,180,255,.65)'; ctx.lineWidth = 1.5; rr(ctx, bx, by, bw, bh, 10); ctx.stroke();
    ctx.font = `900 12.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(`🐙 KRAKEN${k.phase === 2 ? ' · CUỒNG NỘ' : ''}  ${Math.ceil(k.hp)}/${k.maxHp}`, bx + bw / 2, by + bh / 2 + 1);
    ctx.restore();
  } else {
    const cap = s.enemies.find((e) => e.kind === 'captain' && e.provoked);
    if (cap) {
      const pct = clamp(cap.hp / cap.maxHp, 0, 1);
      const bx = 438, by = 86, bw = 500, bh = 20;
      ctx.save();
      rr(ctx, bx, by, bw, bh, 10); ctx.fillStyle = 'rgba(14,6,16,.82)'; ctx.fill();
      if (pct > 0) {
        const kg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        kg.addColorStop(0, '#8b3dff'); kg.addColorStop(1, '#ffb347');
        rr(ctx, bx + 2, by + 2, (bw - 4) * pct, bh - 4, 8); ctx.fillStyle = kg; ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,200,140,.6)'; ctx.lineWidth = 1.5; rr(ctx, bx, by, bw, bh, 10); ctx.stroke();
      ctx.font = `900 12.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(`☠️ THUYỀN TRƯỞNG BÓNG ĐÊM  ${Math.ceil(cap.hp)}/${cap.maxHp}`, bx + bw / 2, by + bh / 2 + 1);
      ctx.restore();
    }
  }
  // Nút HUD
  const hb = (r: Rect, ic: string, hover: boolean) => {
    glass(ctx, r.x, r.y, r.w, r.h, 11, { top: hover ? 'rgba(80,110,220,.8)' : 'rgba(24,34,78,.8)', fill: hover ? 'rgba(40,60,160,.8)' : 'rgba(12,18,44,.74)', bottom: 'rgba(6,10,26,.86)', shadow: 8 });
    ctx.save(); ctx.font = '18px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ic, r.x + r.w / 2, r.y + r.h / 2 + 1); ctx.restore();
  };
  hb(R.hudMap, '🗺️', inRect(R.hudMap, px, py));
  hb(R.hudCodex, '📚', inRect(R.hudCodex, px, py));
  hb(R.hudPause, '⏸️', inRect(R.hudPause, px, py));
  drawMinimap(ctx, g, s, t, px, py);
  drawQuestTracker(ctx, g, s);
}

function drawMinimap(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const r = R.minimap;
  const hov = inRect(r, px, py);
  glass(ctx, r.x, r.y, r.w, r.h, 14, { top: hov ? 'rgba(50,76,160,.85)' : 'rgba(18,30,64,.82)', shadow: 12 });
  const pad = 9, mw = r.w - pad * 2, sc = mw / WORLD;
  const mx = r.x + pad, my = r.y + pad;
  ctx.save();
  ctx.beginPath(); rr(ctx, mx, my, mw, mw, 8); ctx.clip();
  const bg = ctx.createLinearGradient(0, my, 0, my + mw);
  bg.addColorStop(0, 'rgba(10,44,70,.9)'); bg.addColorStop(1, 'rgba(6,20,42,.92)');
  ctx.fillStyle = bg; ctx.fillRect(mx, my, mw, mw);
  // Ô đã khám phá
  const cs = mw / 25;
  for (let gy = 0; gy < 25; gy++) for (let gx = 0; gx < 25; gx++) {
    if (s.explored[gy * 25 + gx]) { ctx.fillStyle = 'rgba(110,210,220,.16)'; ctx.fillRect(mx + gx * cs, my + gy * cs, cs + 0.5, cs + 0.5); }
  }
  // Đảo
  for (const isl of ISLANDS) {
    const ix = mx + isl.x * sc, iy = my + isl.y * sc;
    const known = s.discovered[isl.id] || s.mapRevealed;
    ctx.fillStyle = known ? IPAL[isl.kind].top : 'rgba(150,160,180,.28)';
    ctx.beginPath(); ctx.arc(ix, iy, known ? Math.max(2.6, isl.r * sc * 1.2) : 2, 0, TAU); ctx.fill();
    if (known && isl.port) { ctx.strokeStyle = 'rgba(160,235,255,.6)'; ctx.lineWidth = 1; ctx.stroke(); }
  }
  // Điểm câu
  for (const sp of FISH_SPOTS) {
    ctx.fillStyle = 'rgba(140,230,255,.55)';
    ctx.fillRect(mx + sp.x * sc - 1, my + sp.y * sc - 1, 2, 2);
  }
  const compass = hasRelic(s, 'compass') || s.mapRevealed;
  if (compass) {
    for (const c of s.chests) {
      if (c.opened) continue;
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6;
      const cx = mx + c.x * sc, cy = my + c.y * sc;
      ctx.beginPath(); ctx.moveTo(cx - 3, cy - 3); ctx.lineTo(cx + 3, cy + 3); ctx.moveTo(cx + 3, cy - 3); ctx.lineTo(cx - 3, cy + 3); ctx.stroke();
    }
  }
  // Tàu địch
  for (const e of s.enemies) {
    const ex = mx + e.x * sc, ey = my + e.y * sc;
    if (ex < mx - 2 || ex > mx + mw + 2 || ey < my - 2 || ey > my + mw + 2) continue;
    ctx.fillStyle = e.kind === 'merchant' ? '#ffe08a' : e.kind === 'tentacle' ? '#c58cff' : '#ff6b6b';
    ctx.beginPath(); ctx.arc(ex, ey, 2, 0, TAU); ctx.fill();
  }
  if (s.kraken) {
    const lx = mx + ISLAND_BY_ID.longvuong.x * sc, ly = my + ISLAND_BY_ID.longvuong.y * sc;
    ctx.strokeStyle = `rgba(200,120,255,${0.6 + 0.4 * Math.sin(t * 4)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lx, ly, 7, 0, TAU); ctx.stroke();
  }
  if (g.waypoint) {
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(mx + g.waypoint.x * sc, my + g.waypoint.y * sc, 2.6, 0, TAU); ctx.fill();
  }
  // Tàu người chơi
  const pxm = mx + s.x * sc, pym = my + s.y * sc;
  ctx.save();
  ctx.translate(pxm, pym); ctx.rotate(s.heading);
  ctx.fillStyle = '#fff';
  ctx.shadowColor = '#7fe3ff'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -3.6); ctx.lineTo(-2, 0); ctx.lineTo(-4, 3.6); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Vòng tầm nhìn
  ctx.strokeStyle = 'rgba(127,227,255,.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(pxm, pym, (430 * sc), 0, TAU); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.font = `700 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,12,28,.72)';
  rr(ctx, r.x + 18, r.y + r.h - 26, r.w - 36, 18, 9); ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(`Hải đồ · B  (${fmt(s.x)}, ${fmt(s.y)})`, r.x + r.w / 2, r.y + r.h - 17);
  ctx.restore();
}

function drawQuestTracker(ctx: Ctx, g: UIState, s: HS) {
  const x = 12, y = g.touch ? 124 : 612, w = g.touch ? 392 : 436, h = 94;
  glass(ctx, x, y, w, h, 14, { shadow: 10, top: 'rgba(40,52,104,.72)', fill: 'rgba(10,16,40,.66)', bottom: 'rgba(5,8,22,.78)' });
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const txt = questText(s);
  const parts = txt.split(' — ');
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = '#ffe08a';
  ctx.fillText((parts[0] ?? txt).slice(0, 58), x + 14, y + 19);
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = '#dbe6ff';
  ctx.fillText((parts[1] ?? '').slice(0, 62), x + 14, y + 36);
  const mp = mainProgress(s);
  rr(ctx, x + 14, y + 46, w - 28, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  if (mp.cur > 0 && mp.need > 0) { rr(ctx, x + 15, y + 47, (w - 30) * clamp(mp.cur / mp.need, 0, 1), 4, 2); ctx.fillStyle = '#ffd166'; ctx.fill(); }
  // Nhiệm vụ phụ
  const sq = s.sideQuests.map((q) => `${q.done ? '✅' : '▫️'} ${q.name}`).join('   ');
  ctx.font = `600 11.5px ${FONT}`;
  ctx.fillStyle = '#bfe6d0';
  ctx.fillText(sq.slice(0, 64), x + 14, y + 66);
  // Treo thưởng đầu tiên chưa xong
  const b = s.bounties.find((bb) => bb.prog < bb.need) ?? s.bounties[0];
  if (b) {
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`📋 ${b.label} (${Math.min(b.prog, b.need)}/${b.need}) · +${b.gold}🪙`, x + 14, y + 82);
  }
  ctx.restore();
}

function drawPrompt(ctx: Ctx, g: UIState, s: HS) {
  if (s.fishing || s.phase !== 'playing') return;
  let text = '';
  let hot = false;
  for (const e of s.enemies) {
    if (!ENEMY_DEFS[e.kind].hostile) continue;
    if (dist(s.x, s.y, e.x, e.y) < 100) {
      if (e.hp <= e.maxHp * 0.3) { text = `🪜 E: Đổ bộ ${ENEMY_DEFS[e.kind].name}!`; hot = true; }
      else text = '⚔️ Đánh tới <30% máu để đổ bộ tàu địch';
      break;
    }
  }
  if (!text) {
    for (const isl of ISLANDS) {
      if (!isl.relic || hasRelic(s, isl.relic)) continue;
      if (dist(s.x, s.y, isl.x, isl.y) > isl.r + 105) continue;
      const rl = RELIC_BY_ID[isl.relic];
      if (isl.relic === 'pearl' && !isNight(s.hour)) { text = '🌙 Cổ vật chỉ hiện ban đêm (19:00–05:00)'; }
      else { text = `E: Thu thập ${rl.icon} ${rl.name}`; hot = true; }
      break;
    }
  }
  if (!text) {
    for (const c of s.chests) {
      if (c.opened || dist(s.x, s.y, c.x, c.y) > 72) continue;
      text = '⛏️ E: Đào kho báu'; hot = true; break;
    }
  }
  if (!text) {
    for (const isl of ISLANDS) {
      if (!isl.port || dist(s.x, s.y, isl.x, isl.y) > isl.r + 115) continue;
      text = `⚓ E: Cập cảng ${isl.name}`; hot = true; break;
    }
  }
  if (!text) {
    const sp = fishSpotNear(s, 95);
    if (sp) { text = `🎣 E: Câu cá tại ${sp.name}`; hot = true; }
  }
  if (!text) return;
  const y = g.touch ? 484 : 562;
  ctx.save();
  ctx.font = `700 14px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = tw + 44;
  glass(ctx, W / 2 - bw / 2, y - 18, bw, 36, 18, {
    top: hot ? 'rgba(70,98,200,.86)' : 'rgba(30,40,90,.8)', fill: hot ? 'rgba(30,46,130,.82)' : 'rgba(12,18,44,.74)',
    bottom: 'rgba(6,10,26,.86)', shadow: 12, border: hot ? 'rgba(180,214,255,.7)' : 'rgba(140,170,255,.32)',
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = hot ? '#fff8dc' : '#c8d6f5';
  ctx.fillText(text, W / 2, y + 1);
  ctx.restore();
}

function drawFishUI(ctx: Ctx, g: UIState, s: HS, t: number) {
  const f = s.fishing;
  if (!f) return;
  const w = 452, h = 96, x = W / 2 - w / 2, y = g.touch ? 420 : 598;
  glass(ctx, x, y, w, h, 16, { top: 'rgba(34,62,120,.88)', fill: 'rgba(12,22,52,.86)', bottom: 'rgba(6,10,26,.92)', border: 'rgba(140,220,255,.5)', shadow: 14 });
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fd = FISH_BY_ID[f.fishId];
  ctx.font = `800 16px ${FONT}`;
  if (f.phase === 'wait') {
    ctx.fillStyle = '#d5ecff';
    const dots = '.'.repeat(1 + (Math.floor(t * 3) % 3));
    ctx.fillText(`🎣 ${fd.icon} Chờ cá cắn${dots}`, W / 2, y + 34);
    ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(200,220,255,.8)';
    ctx.fillText('Thả cần tại điểm câu — kiên nhẫn nhé thuyền trưởng', W / 2, y + 62);
  } else if (f.phase === 'hook') {
    const p = 0.6 + 0.4 * Math.sin(t * 14);
    ctx.fillStyle = `rgb(255,${Math.round(150 + 80 * p)},${Math.round(70 + 40 * p)})`;
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText(`❗ CÁ CẮN!  ${fd.icon}`, W / 2, y + 30);
    ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#ffe8a8';
    ctx.fillText(g.touch ? 'Nhấn nút E để giật cần ngay!' : 'Nhấn E để giật cần ngay!', W / 2, y + 60);
    rr(ctx, x + 30, y + 78, w - 60, 6, 3); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
    rr(ctx, x + 30, y + 78, (w - 60) * clamp(1 - f.t / 1.5, 0, 1), 6, 3); ctx.fillStyle = '#ff9f5a'; ctx.fill();
  } else {
    ctx.fillStyle = '#e8f6ff';
    ctx.fillText(`${fd.icon} Giật cần! Canh kim trong vùng xanh rồi nhấn E`, W / 2, y + 22);
    const bx = x + 34, bw = w - 68, by = y + 44, bh = 18;
    rr(ctx, bx, by, bw, bh, 9); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
    const zx = bx + clamp(f.zm - 0.2, 0, 1) * bw, zw = Math.min(0.4, 1) * bw;
    rr(ctx, zx, by + 1, zw, bh - 2, 8); ctx.fillStyle = 'rgba(110,235,150,.8)'; ctx.fill();
    const mxp = bx + clamp(f.zc, 0, 1) * bw;
    const inZone = Math.abs(f.zc - f.zm) <= 0.2;
    ctx.fillStyle = inZone ? '#fff' : '#ffd166';
    ctx.shadowColor = inZone ? '#7bffa8' : '#ffb347'; ctx.shadowBlur = 12;
    rr(ctx, mxp - 3.5, by - 5, 7, bh + 10, 3.5); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(220,235,255,.85)';
    ctx.fillText(g.touch ? 'Nhấn nút E khi kim nằm trên vạch xanh' : 'Nhấn E khi kim nằm trên vạch xanh', W / 2, y + 79);
  }
  ctx.restore();
}

function drawTouchUI(ctx: Ctx, g: UIState, s: HS, t: number, st: Stage) {
  const p = st.ptr;
  const btn = (r: Rect, icon: string, label: string, o: { active?: boolean; sub?: string; cd?: number; lock?: boolean; color?: string } = {}) => {
    const active = !!o.active;
    ctx.save();
    ctx.globalAlpha = o.lock ? 0.42 : 1;
    glass(ctx, r.x, r.y, r.w, r.h, 14, {
      top: active ? 'rgba(88,124,232,.85)' : 'rgba(26,38,84,.78)',
      fill: active ? 'rgba(44,66,160,.82)' : 'rgba(12,18,44,.68)',
      bottom: 'rgba(5,9,24,.86)', shadow: 8,
      border: active ? 'rgba(190,220,255,.85)' : 'rgba(150,180,255,.36)',
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${r.h > 60 ? 23 : 18}px serif`;
    ctx.fillStyle = '#fff';
    ctx.fillText(o.lock ? '🔒' : (o.cd ?? 0) > 0 ? '⏳' : icon, r.x + r.w / 2, r.y + r.h * (label ? 0.38 : 0.5));
    if (label) {
      ctx.font = `700 10.5px ${FONT}`;
      ctx.fillStyle = 'rgba(228,238,255,.88)';
      ctx.fillText(label, r.x + r.w / 2, r.y + r.h - 13);
    }
    if ((o.cd ?? 0) > 0) {
      ctx.font = `900 15px ${FONT}`; ctx.fillStyle = '#ffe08a';
      ctx.fillText(String(Math.ceil(o.cd ?? 0)), r.x + r.w / 2, r.y + r.h * 0.38);
    }
    if (o.sub) {
      ctx.font = `700 9px ${FONT}`; ctx.fillStyle = 'rgba(190,215,255,.7)';
      ctx.fillText(o.sub, r.x + r.w - 10, r.y + 9);
    }
    ctx.restore();
  };
  const hid = (r: Rect) => inRect(r, p.x, p.y);
  const dn = (r: Rect) => p.down && hid(r);
  btn(T.left, '◀', 'Lái', { active: dn(T.left) });
  btn(T.right, '▶', 'Lái', { active: dn(T.right) });
  btn(T.q, '🌠', '', { active: dn(T.q), sub: 'Q', cd: s.qCd, lock: !hasRelic(s, 'stormdrum') });
  btn(T.t, '🌪️', '', { active: dn(T.t), sub: 'T', cd: s.tCd, lock: !hasRelic(s, 'trident') });
  btn(T.r, '🩹', '', { active: dn(T.r), sub: 'R', cd: s.rCd });
  btn(T.anchor, '⚓', '', { active: dn(T.anchor), sub: 'X' });
  btn(T.boost, '💨', '', { active: dn(T.boost), sub: '↑' });
  btn(T.fire, '💥', 'Bắn', { active: dn(T.fire) });
  btn(T.sail, '⛵', 'Ga', { active: dn(T.sail) });
  btn(T.interact, 'E', 'Tác', { active: hid(T.interact) && p.down });
  if (g.touchHint > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(g.touchHint, 0, 1);
    ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const hint = 'Giữ ◀ ▶ để lái · Giữ ⛵ để ra khơi · 💥 bắn · E tương tác';
    const tw = ctx.measureText(hint).width;
    rr(ctx, W / 2 - tw / 2 - 18, 74, tw + 36, 32, 16);
    ctx.fillStyle = 'rgba(6,14,36,.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,130,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fff2c4';
    ctx.fillText(hint, W / 2, 90);
    ctx.restore();
  }
}

function drawBanner(ctx: Ctx, g: UIState, t: number) {
  const b = g.banner;
  if (!b) return;
  const a = clamp(Math.min(b.t / 0.28, (b.max - b.t) / 0.22), 0, 1);
  const y = g.touch ? 214 : 168;
  ctx.save();
  ctx.globalAlpha = a;
  const rise = (1 - clamp(b.t / b.max, 0, 1)) * 6;
  ctx.font = `900 30px ${FONT}`;
  const tw = ctx.measureText(b.text).width + 84;
  glass(ctx, W / 2 - tw / 2, y - 40 + rise, tw, b.sub ? 70 : 54, 18, {
    top: 'rgba(34,44,96,.62)', fill: 'rgba(10,16,40,.55)', bottom: 'rgba(4,8,22,.68)',
    border: 'rgba(255,214,110,.36)', shadow: 16,
  });
  glowText(ctx, b.text, W / 2, y - 2 + rise, { size: 28, color: b.color, glow: 'rgba(255,170,60,.65)', blur: 18, stroke: 'rgba(8,12,26,.7)' });
  if (b.sub) {
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(6,10,22,.8)';
    ctx.strokeText(b.sub, W / 2, y + 20 + rise);
    ctx.fillStyle = '#eef3ff';
    ctx.fillText(b.sub, W / 2, y + 20 + rise);
  }
  ctx.restore();
}

function drawFloats(ctx: Ctx, g: UIState, t: number) {
  for (const f of g.floats) {
    const a = clamp((f.life / f.max) * 1.8, 0, 1);
    let sx: number, sy: number;
    if (f.world) { const p = screenOf(g, f.x, f.y); sx = p.x; sy = p.y; }
    else { sx = f.x; sy = f.y - (f.max - f.life) * 16; }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `800 ${f.size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,8,20,.85)';
    ctx.lineJoin = 'round';
    ctx.strokeText(f.text, sx, sy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
    ctx.restore();
  }
}

// ---------- Thành phần giao diện dùng chung ----------
function dim(ctx: Ctx, a = 0.62) {
  ctx.save(); ctx.fillStyle = `rgba(3,7,18,${a})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}
function pbtn(ctx: Ctx, r: Rect, label: string, o: { enabled?: boolean; hover?: boolean; color?: string; size?: number; icon?: string } = {}) {
  const en = o.enabled !== false;
  ctx.save();
  if (!en) ctx.globalAlpha = 0.42;
  const base = o.color ?? 'rgba(48,86,196,.96)';
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  if (o.hover) { g.addColorStop(0, 'rgba(112,158,255,.99)'); g.addColorStop(1, 'rgba(40,78,200,.98)'); }
  else { g.addColorStop(0, base); g.addColorStop(1, 'rgba(14,26,72,.96)'); }
  rr(ctx, r.x, r.y, r.w, r.h, Math.min(12, r.h / 2));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = o.hover ? 'rgba(225,240,255,.92)' : 'rgba(156,188,255,.42)';
  ctx.lineWidth = o.hover ? 1.8 : 1.3; ctx.stroke();
  ctx.save();
  rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h * 0.42, Math.min(10, r.h / 2 - 2));
  const sg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h * 0.45);
  sg.addColorStop(0, 'rgba(255,255,255,.22)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg; ctx.fill();
  ctx.restore();
  const text = o.icon ? `${o.icon} ${label}` : label;
  let fs = o.size ?? Math.min(14, r.h * 0.42);
  ctx.font = `800 ${fs}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  if (tw > r.w - 10) { fs = Math.max(8.5, fs * (r.w - 10) / tw); ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,10,26,.6)';
  ctx.strokeText(text, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.fillStyle = en ? '#fff' : 'rgba(228,236,255,.72)';
  ctx.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.restore();
}
function wrapLines(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function portPanelBg(ctx: Ctx, isl: Island, g: UIState, s: HS, px: number, py: number) {
  const tabs = PORT_TABS;
  dim(ctx, 0.6);
  const P = { x: 96, y: 74, w: 1088, h: 570 };
  glass(ctx, P.x, P.y, P.w, P.h, 22, {
    top: 'rgba(48,66,138,.95)', fill: 'rgba(13,20,48,.95)', bottom: 'rgba(6,10,28,.97)',
    border: 'rgba(156,194,255,.42)', shadow: 28, sheen: 0.1,
  });
  const tabIcons = ['🛒', '🛠️', '🍺', '📋'];
  const tabLabels = ['Chợ', 'Xưởng', 'Quán', 'Thưởng'];
  for (let i = 0; i < tabs.length; i++) {
    const r = R.portTab(i), on = g.tab === tabs[i];
    pbtn(ctx, r, `${tabIcons[i]} ${tabLabels[i]}`, {
      color: on ? 'rgba(206,124,44,.96)' : 'rgba(36,52,118,.92)',
      hover: inRect(r, px, py),
      size: 13.5,
    });
  }
  for (let i = 0; i < tabs.length; i++) {
    const r = R.portTab(i), on = g.tab === tabs[i];
    if (on) {
      ctx.save(); ctx.fillStyle = '#ffd166';
      rr(ctx, r.x + 20, r.y + r.h - 2, r.w - 40, 3, 2); ctx.fill(); ctx.restore();
    }
  }
  pbtn(ctx, R.panelClose, '✕', { hover: inRect(R.panelClose, px, py), color: 'rgba(140,46,58,.95)' });
  ctx.save();
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText(`⚓ ${isl.name}`, 1078, 114);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = '#a9dcff';
  ctx.fillText(`🪙 ${fmt(s.gold)} · 🪵 ${s.wood} · 📦 ${cargoUsed(s)}/${cargoCapOf(s)} · 🍞 ${s.food} · 👥 ${s.crew}/6 · 💪 ${s.morale}`, 1078, 134);
  ctx.restore();
}
function tagBadge(ctx: Ctx, x: number, y: number, text: string, color: string, bg: string) {
  ctx.save();
  ctx.font = `800 10.5px ${FONT}`;
  const w = Math.max(38, ctx.measureText(text).width + 16);
  rr(ctx, x, y, w, 20, 10); ctx.fillStyle = bg; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(text, x + w / 2, y + 10.5);
  ctx.restore();
}
function hoverline(ctx: Ctx, r: Rect, on: boolean) {
  if (!on) return;
  ctx.save(); rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fillStyle = 'rgba(110,160,255,.12)'; ctx.fill(); ctx.restore();
}

function drawPortPanel(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const isl = ISLAND_BY_ID[g.portId] ?? ISLAND_BY_ID.binhminh;
  portPanelBg(ctx, isl, g, s, px, py);
  ctx.save();
  ctx.textBaseline = 'middle';

  if (g.tab === 'market') {
    const rows = marketRows(s, isl.id);
    ctx.textAlign = 'left'; ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = 'rgba(180,208,255,.75)';
    ctx.fillText('MẶT HÀNG', 156, 158 - 7);
    ctx.fillText('PHÂN LOẠI', 398, 151);
    ctx.fillText('TRONG KHO', 500, 151);
    ctx.fillText('ĐANG CHỞ', 612, 151);
    ctx.textAlign = 'center';
    ctx.fillText('MUA', 784, 151);
    ctx.fillText('BÁN', 876, 151);
    ctx.fillText('BÁN NHANH', 974, 151);
    const cap = cargoCapOf(s), used = cargoUsed(s);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], y = 168 + i * 48;
      const canBuy = row.stock > 0 && s.gold >= row.buy && used < cap;
      const canSell = row.owned > 0;
      hoverline(ctx, { x: 136, y: y - 4, w: 906, h: 42 }, inRect({ x: 136, y: y - 4, w: 906, h: 42 }, px, py));
      ctx.save(); rr(ctx, 136, y - 4, 906, 42, 9); ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(10,16,40,.35)'; ctx.fill(); ctx.restore();
      ctx.textAlign = 'left'; ctx.font = '19px serif'; ctx.fillStyle = '#fff';
      ctx.fillText(row.icon, 154, y + 17);
      ctx.font = `700 13.5px ${FONT}`; ctx.fillStyle = '#f2f6ff';
      ctx.fillText(row.name, 184, y + 17);
      if (row.tag === 'cheap') tagBadge(ctx, 398, y + 7, 'RẺ', '#9df5b8', 'rgba(28,110,66,.6)');
      else if (row.tag === 'demand') tagBadge(ctx, 398, y + 7, 'CẦN', '#ffd9a0', 'rgba(140,82,26,.6)');
      else { ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,190,230,.4)'; ctx.fillText('—', 398, y + 17); }
      ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = row.stock > 0 ? '#cfe2ff' : '#ff9aa8';
      ctx.fillText(`${row.stock}`, 500, y + 17);
      ctx.fillStyle = row.owned > 0 ? '#a8f0c8' : 'rgba(170,195,230,.45)';
      ctx.fillText(`${row.owned}`, 612, y + 17);
      const br = R.rowBuy(i), sr = R.rowSell(i), ar = R.rowSellAll(i);
      pbtn(ctx, br, `${row.buy}`, { enabled: canBuy, hover: canBuy && inRect(br, px, py), color: 'rgba(38,120,86,.95)', size: 12.5 });
      pbtn(ctx, sr, `${row.sell}`, { enabled: canSell, hover: canSell && inRect(sr, px, py), color: 'rgba(150,96,30,.95)', size: 12.5 });
      pbtn(ctx, ar, 'Bán hết', { enabled: canSell, hover: canSell && inRect(ar, px, py), color: 'rgba(120,64,164,.95)', size: 11.5 });
    }
    ctx.textAlign = 'left'; ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = '#ffd166'; ctx.fillText('💡 Bí kíp:', 150, 602);
    ctx.fillStyle = 'rgba(205,222,255,.82)';
    ctx.fillText('Mua hàng đang "RẺ" ở đảo này rồi chở tới nơi "CẦN" để bán chênh lệch. Kho hàng mỗi cảng tái tạo theo ngày và thời tiết.', 216, 602);
  } else if (g.tab === 'shipyard') {
    ctx.textAlign = 'left'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#d7e6ff';
    ctx.fillText(`🛡️ ${Math.ceil(s.hp)}/${shipMaxHp(s)} máu   ·   💥 ${cannonDmgOf(s).toFixed(1)} sát thương   ·   ⏱️ ${reloadTimeOf(s).toFixed(2)}s nạp   ·   📦 ${cargoCapOf(s)} sức chứa   ·   👤 ${s.crew}/6 thủy thủ`, 150, 168);
    const keys: UpgradeKey[] = ['hull', 'sail', 'cannon', 'cargo'];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], def = UPGRADES[k], lv = s.upgrades[k], bx = 150 + i * 208, cx = bx - 8, cy = 196;
      const cost = upgradeCost(s, k), can = !!cost && s.gold >= cost.gold && s.wood >= cost.wood;
      glass(ctx, cx, cy, 196, 148, 14, { top: 'rgba(46,62,128,.8)', fill: 'rgba(14,22,52,.82)', bottom: 'rgba(7,11,30,.9)', shadow: 10 });
      ctx.font = '19px serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
      ctx.fillText(def.icon, cx + 10, cy + 28);
      ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#ffe8a3'; ctx.fillText(def.name, cx + 36, cy + 28, 94);
      ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#9fe8ff'; ctx.textAlign = 'right';
      ctx.fillText(lv >= 5 ? 'TỐI ĐA' : `Cấp ${lv}/5`, cx + 186, cy + 28);
      // pips
      for (let p = 0; p < 5; p++) {
        rr(ctx, cx + 12 + p * 22, cy + 40, 17, 4, 2);
        ctx.fillStyle = p < lv ? '#ffd166' : 'rgba(255,255,255,.14)'; ctx.fill();
      }
      ctx.textAlign = 'left'; ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(210,225,255,.82)';
      const lines = wrapLines(ctx, def.desc, 172).slice(0, 2);
      lines.forEach((ln, li) => ctx.fillText(ln, cx + 12, cy + 58 + li * 14));
      const label = lv >= 5 ? 'Đã tối đa' : cost ? `${cost.gold} 🪙 · ${cost.wood} 🪵` : '—';
      pbtn(ctx, R.upgBtn(i), label, { enabled: can, hover: can && inRect(R.upgBtn(i), px, py), color: 'rgba(44,108,196,.95)', size: 12.5 });
    }
    // Hàng nút tiện ích
    const re = inRect(R.repair, px, py), he = inRect(R.hire, px, py), fe = inRect(R.fine, px, py);
    pbtn(ctx, R.repair, '🔧 Sửa chữa tàu', { enabled: s.hp < shipMaxHp(s), hover: re && s.hp < shipMaxHp(s), color: 'rgba(38,124,96,.95)' });
    pbtn(ctx, R.hire, '🧑‍✈️ Thuê thủy thủ', { enabled: s.crew < 6, hover: he && s.crew < 6, color: 'rgba(46,92,174,.95)' });
    pbtn(ctx, R.fine, `⚖️ Nộp phạt (${s.bountyStars}⭐)`, { enabled: s.bountyStars > 0, hover: fe && s.bountyStars > 0, color: 'rgba(150,72,48,.95)' });
    const ff = inRect(R.buyFood, px, py), fw = inRect(R.buyWood, px, py);
    pbtn(ctx, R.buyFood, '🍞 Mua lương thực', { hover: ff, color: 'rgba(144,104,40,.95)', size: 12.5 });
    pbtn(ctx, R.buyWood, '🪵 Mua gỗ sửa tàu', { hover: fw, color: 'rgba(104,82,54,.95)', size: 12.5 });
    // Bảng thông tin bên phải
    glass(ctx, 804, 366, 340, 226, 16, { top: 'rgba(40,54,112,.7)', fill: 'rgba(12,18,44,.72)', bottom: 'rgba(7,11,28,.82)', shadow: 8 });
    ctx.textAlign = 'left'; ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
    ctx.fillText('📋 Tình trạng tàu', 822, 392);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#cfe2ff';
    const info = [
      `🪙 Vàng: ${fmt(s.gold)}   🪵 Gỗ: ${s.wood}`,
      `🍞 Lương thực: ${s.food}   💪 Tinh thần: ${s.morale}`,
      `👥 Thủy thủ: ${s.crew}/6 — mỗi người +2.5% tốc nạp pháo`,
      `⭐ Truy nã: ${s.bountyStars} sao${s.bountyStars > 0 ? ' — nộp phạt để xóa' : ''}`,
      '🛠️ Nâng cấp tối đa 5 cấp cho mỗi hạng mục.',
      '🔧 Sửa tàu, thuê người và mua tiếp tế ngay tại xưởng.',
    ];
    info.forEach((ln, i) => { ctx.fillStyle = i === 3 && s.bountyStars > 0 ? '#ffb3a8' : i === 5 ? 'rgba(170,220,255,.82)' : '#cfe2ff'; ctx.fillText(ln.slice(0, 52), 822, 422 + i * 26); });
  } else if (g.tab === 'tavern') {
    glass(ctx, 140, 164, 1004, 212, 16, { top: 'rgba(62,48,96,.72)', fill: 'rgba(20,16,44,.78)', bottom: 'rgba(9,7,24,.86)', shadow: 10 });
    ctx.textAlign = 'left'; ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText('🍺 Quán Rượu Bến Cảng', 164, 194);
    ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(200,214,255,.78)';
    ctx.fillText('Khói thuốc, tiếng cười và những câu chuyện không ai kiểm chứng. Nghe ngóng tin đồn để tìm kho báu, cổ vật, thời tiết xấu hoặc tàu buôn.', 164, 218);
    if (g.rumor) {
      ctx.font = `italic 700 17px ${FONT}`; ctx.fillStyle = '#fff2c8';
      const lines = wrapLines(ctx, `“${g.rumor}”`, 920).slice(0, 4);
      lines.forEach((ln, i) => ctx.fillText(ln, 176, 256 + i * 26));
      ctx.font = '28px serif'; ctx.fillStyle = 'rgba(255,224,138,.35)';
      ctx.fillText('❝', 148, 248);
    } else {
      ctx.font = `600 15px ${FONT}`; ctx.fillStyle = 'rgba(180,198,240,.55)';
      ctx.fillText('Chưa có tin đồn nào. Nhấn "Nghe tin đồn" để hỏi thăm các lão thủy thủ.', 176, 274);
      ctx.font = '40px serif'; ctx.fillText('🍻', 900, 300);
    }
    pbtn(ctx, R.rumorBtn, '🎲 Nghe tin đồn', { hover: inRect(R.rumorBtn, px, py), color: 'rgba(132,78,188,.95)' });
    pbtn(ctx, R.tavernHire, '🧑‍✈️ Chiêu mộ thủy thủ', { enabled: s.crew < 6, hover: inRect(R.tavernHire, px, py) && s.crew < 6, color: 'rgba(46,92,174,.95)' });
    ctx.font = `600 13px ${FONT}`; ctx.fillStyle = '#cfe2ff';
    ctx.fillText(`👥 Thủy thủ đoàn: ${s.crew}/6   ·   💪 Tinh thần: ${s.morale}   ·   🪙 ${fmt(s.gold)} vàng`, 668, 434);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(190,208,248,.72)';
    wrapLines(ctx, 'Mỗi thủy thủ tăng tốc nạp pháo và giúp vận hành tàu. Lương trả lúc bình minh. Nghe tin đồn có thể mở khóa mục Bách Khoa mới.', 468)
      .slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 668, 458 + i * 20));
  } else {
    // Bounty board
    ctx.textAlign = 'left'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#d7e6ff';
    ctx.fillText('📋 Hoàn thành treo thưởng để nhận vàng và kinh nghiệm. Nhấn "Nhận thưởng" khi đã đủ tiến độ.', 150, 158);
    for (let i = 0; i < s.bounties.length; i++) {
      const b = s.bounties[i], y = 172 + i * 92, done = b.prog >= b.need;
      glass(ctx, 136, y, 984, 80, 14, { top: done ? 'rgba(50,104,86,.8)' : 'rgba(42,56,116,.74)', fill: done ? 'rgba(16,42,36,.78)' : 'rgba(12,18,44,.78)', bottom: 'rgba(7,10,26,.86)', shadow: 8 });
      ctx.font = '24px serif'; ctx.fillStyle = done ? '#a8f0c8' : '#ffe08a';
      ctx.fillText(done ? '✅' : '🎯', 158, y + 38);
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = done ? '#c8ffdc' : '#fff';
      ctx.fillText(b.label, 194, y + 26);
      ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(196,214,255,.8)';
      ctx.fillText(`Tiến độ ${Math.min(b.prog, b.need)}/${b.need}   ·   Thưởng +${b.gold} 🪙  +${b.xp} ✨`, 194, y + 50);
      const pct = clamp(b.prog / b.need, 0, 1), bx = 600, bw = 240;
      rr(ctx, bx, y + 38, bw, 10, 5); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
      if (pct > 0) { rr(ctx, bx + 1, y + 39, (bw - 2) * pct, 8, 4); ctx.fillStyle = done ? '#7be08a' : '#ffd166'; ctx.fill(); }
      const cr = R.bountyClaim(i), can = done;
      pbtn(ctx, cr, done ? 'Nhận thưởng' : 'Chưa xong', { enabled: can, hover: can && inRect(cr, px, py), color: 'rgba(38,132,88,.95)', size: 12.5 });
    }
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(190,208,248,.72)';
    ctx.fillText('Mẹo: Treo thưởng được làm mới sau khi nhận. Mỗi ngày bạn có thể nhận nhiều phần thưởng.', 150, 462);
  }
  ctx.restore();
}

function drawCodex(ctx: Ctx, g: UIState, px: number, py: number) {
  dim(ctx, 0.68);
  glass(ctx, 70, 64, 1140, 604, 22, { top: 'rgba(46,60,128,.96)', fill: 'rgba(12,18,44,.96)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.42)', shadow: 28, sheen: 0.1 });
  const codex = g.s?.codex ?? g.codexCache;
  const unlocked = Object.keys(codex).length;
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📚 Bách Khoa Hải Trình', 88, 92);
  ctx.textAlign = 'right'; ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText(`Đã mở khóa ${unlocked}/${FEATURES.length} tính năng`, 1120, 94);
  for (let i = 0; i < GROUPS.length; i++) {
    const gr = GROUPS[i], r = R.codexTab(i), on = g.codexGroup === gr.id;
    pbtn(ctx, r, `${gr.icon} ${gr.label}`, { color: on ? 'rgba(198,120,42,.96)' : 'rgba(34,50,114,.92)', hover: inRect(r, px, py), size: 12.5 });
    if (on) { ctx.save(); ctx.fillStyle = '#ffd166'; rr(ctx, r.x + 18, r.y + r.h - 2, r.w - 36, 3, 2); ctx.fill(); ctx.restore(); }
  }
  pbtn(ctx, R.codexClose, '✕', { hover: inRect(R.codexClose, px, py), color: 'rgba(140,46,58,.95)' });
  const feats = FEATURES.filter((f) => f.group === g.codexGroup);
  const x0 = 86, y0 = 164, totalW = 1108, gap = 14, colW = (totalW - gap) / 2;
  const rowsN = Math.ceil(feats.length / 2);
  const rowH = Math.max(30, Math.min(50, Math.floor(492 / Math.max(1, rowsN))));
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i], col = i % 2, row = Math.floor(i / 2);
    const x = x0 + col * (colW + gap), y = y0 + row * rowH, h = rowH - 5;
    const has = !!codex[f.id];
    const hov = inRect({ x, y, w: colW, h }, px, py);
    ctx.save();
    rr(ctx, x, y, colW, h, 9);
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    if (has) { bg.addColorStop(0, hov ? 'rgba(78,108,200,.65)' : 'rgba(48,68,140,.55)'); bg.addColorStop(1, hov ? 'rgba(34,52,120,.65)' : 'rgba(22,34,82,.55)'); }
    else { bg.addColorStop(0, 'rgba(26,32,58,.5)'); bg.addColorStop(1, 'rgba(12,16,34,.5)'); }
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = has ? (hov ? 'rgba(210,228,255,.65)' : 'rgba(150,188,255,.32)') : 'rgba(120,140,200,.16)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.globalAlpha = has ? 1 : 0.58;
    ctx.font = `${h >= 40 ? 17 : 14}px serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(has ? f.icon : '🔒', x + 10, y + h / 2);
    if (h >= 40) {
      ctx.font = `800 13px ${FONT}`; ctx.fillStyle = has ? '#fff4d6' : 'rgba(190,200,225,.8)';
      ctx.fillText(has ? f.name : 'Chưa mở khóa', x + 38, y + 14);
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = has ? 'rgba(204,222,255,.86)' : 'rgba(150,164,200,.7)';
      ctx.fillText((has ? f.desc : 'Tiếp tục hành trình để khám phá tính năng này.').slice(0, 72), x + 38, y + 31);
    } else {
      ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = has ? '#fff4d6' : 'rgba(190,200,225,.8)';
      ctx.fillText(has ? f.name : 'Chưa mở khóa', x + 34, y + h / 2 + 1);
    }
    if (has) {
      ctx.textAlign = 'right'; ctx.font = `800 11px ${FONT}`; ctx.fillStyle = '#8ef0b0';
      ctx.fillText('✓', x + colW - 10, y + (h >= 40 ? 14 : h / 2 + 1));
    }
    ctx.restore();
  }
  ctx.restore();
}

// ---------- Hải đồ lớn, tạm dừng, cài đặt ----------
function drawMapOverlay(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  dim(ctx, 0.7);
  glass(ctx, 140, 60, 1000, 600, 22, { top: 'rgba(40,58,124,.96)', fill: 'rgba(11,18,44,.96)', bottom: 'rgba(5,9,24,.98)', border: 'rgba(156,194,255,.42)', shadow: 28, sheen: 0.1 });
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 19px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('🗺️ Hải Đồ Huyền Thoại', 164, 94);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#a9dcff';
  ctx.fillText(`Khám phá ${s.counters.discovered}/${ISLANDS.length} đảo · ${s.relics.length}/${RELICS.length} cổ vật`, 164, 118);
  pbtn(ctx, R.mapClose, '✕', { hover: inRect(R.mapClose, px, py), color: 'rgba(140,46,58,.95)' });
  const { x: mx, y: my, s: ms } = MAP, sc = ms / WORLD;
  // Khung bản đồ
  ctx.save();
  rr(ctx, mx - 8, my - 8, ms + 16, ms + 16, 14); ctx.fillStyle = 'rgba(6,12,30,.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,255,.34)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
  ctx.save();
  rr(ctx, mx, my, ms, ms, 8); ctx.clip();
  const bg = ctx.createLinearGradient(mx, my, mx + ms, my + ms);
  bg.addColorStop(0, '#0c3554'); bg.addColorStop(0.5, '#0a2948'); bg.addColorStop(1, '#071d38');
  ctx.fillStyle = bg; ctx.fillRect(mx, my, ms, ms);
  // Ô đã khám phá
  const cs = ms / 25;
  for (let gy = 0; gy < 25; gy++) for (let gx = 0; gx < 25; gx++) {
    if (s.explored[gy * 25 + gx]) { ctx.fillStyle = 'rgba(120,214,226,.11)'; ctx.fillRect(mx + gx * cs, my + gy * cs, cs + 0.6, cs + 0.6); }
  }
  // Lưới
  ctx.strokeStyle = 'rgba(160,210,255,.07)'; ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const d = (ms / 8) * i;
    ctx.beginPath(); ctx.moveTo(mx + d, my); ctx.lineTo(mx + d, my + ms); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my + d); ctx.lineTo(mx + ms, my + d); ctx.stroke();
  }
  // Hải lưu mờ
  for (const c of CURRENTS) {
    ctx.save(); ctx.translate(mx + c.x * sc, my + c.y * sc); ctx.rotate(Math.atan2(c.vy, c.vx));
    ctx.strokeStyle = 'rgba(140,230,255,.13)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.ellipse(0, 0, c.rx * sc, c.ry * sc * 0.5, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }
  // Xoáy nước
  for (const w of WHIRLPOOLS) {
    const wx = mx + w.x * sc, wy = my + w.y * sc, wr = Math.max(7, w.r * sc);
    ctx.save(); ctx.translate(wx, wy);
    const wg = ctx.createRadialGradient(0, 0, 1, 0, 0, wr);
    wg.addColorStop(0, 'rgba(8,20,50,.9)'); wg.addColorStop(1, 'rgba(60,140,200,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(0, 0, wr, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(150,225,255,.45)'; ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(0, 0, wr * (0.45 + k * 0.32), t * 0.8 + k * 2, t * 0.8 + k * 2 + 2.2); ctx.stroke(); }
    ctx.restore();
  }
  // Đảo
  for (const isl of ISLANDS) {
    const ix = mx + isl.x * sc, iy = my + isl.y * sc;
    const known = !!s.discovered[isl.id] || s.mapRevealed;
    if (!known) {
      ctx.fillStyle = 'rgba(140,160,200,.22)';
      ctx.beginPath(); ctx.ellipse(ix, iy, 5, 4, 0, 0, TAU); ctx.fill();
      continue;
    }
    const pal = IPAL[isl.kind];
    ctx.save();
    ctx.shadowColor = pal.glow; ctx.shadowBlur = 12;
    ctx.fillStyle = pal.cliff;
    ctx.beginPath(); ctx.ellipse(ix, iy + 1, Math.max(7, isl.r * 1.16 * sc), Math.max(5, isl.r * 0.9 * sc), 0, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.sand;
    ctx.beginPath(); ctx.ellipse(ix, iy, Math.max(5.5, isl.r * 1.0 * sc), Math.max(4, isl.r * 0.76 * sc), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.top;
    ctx.beginPath(); ctx.ellipse(ix - 1, iy - 1, Math.max(3.6, isl.r * 0.72 * sc), Math.max(2.6, isl.r * 0.52 * sc), 0, 0, TAU); ctx.fill();
    ctx.restore();
    // Cổ vật chưa thu
    if (isl.relic && !hasRelic(s, isl.relic) && (s.mapRevealed || isl.relic !== 'pearl' || s.discovered[isl.id])) {
      ctx.save();
      ctx.fillStyle = '#ffe08a'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(ix + 13, iy - 11, 3.2, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // Nhãn
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 9.5px ${FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,10,24,.85)';
    const nm = isl.name.replace('Đảo ', '').replace('Hoang Mạc ', '');
    ctx.strokeText(nm, ix, iy + Math.max(11, isl.r * 0.9 * sc) + 9);
    ctx.fillStyle = isl.port ? '#ffe08a' : '#e8f3ff';
    ctx.fillText(nm, ix, iy + Math.max(11, isl.r * 0.9 * sc) + 9);
    if (isl.port) { ctx.font = '10px serif'; ctx.fillText('⚓', ix - Math.max(5.5, isl.r * 1.0 * sc) - 6, iy - 2); }
    ctx.restore();
  }
  // Điểm câu
  for (const sp of FISH_SPOTS) {
    ctx.fillStyle = 'rgba(140,232,255,.72)';
    ctx.beginPath(); ctx.arc(mx + sp.x * sc, my + sp.y * sc, 2.2, 0, TAU); ctx.fill();
  }
  // Kho báu khi có La Bàn
  const compass = hasRelic(s, 'compass') || s.mapRevealed;
  if (compass) {
    for (const c of s.chests) {
      if (c.opened) continue;
      const cx = mx + c.x * sc, cy = my + c.y * sc;
      ctx.save(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(cx - 4, cy - 4); ctx.lineTo(cx + 4, cy + 4); ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx - 4, cy + 4); ctx.stroke(); ctx.restore();
    }
  }
  // Tàu địch trong vùng đã khám phá
  for (const e of s.enemies) {
    if (e.kind === 'tentacle') continue;
    const gx = Math.floor(e.x / 240), gy = Math.floor(e.y / 240);
    const seen = (gx >= 0 && gx < 25 && gy >= 0 && gy < 25 && s.explored[gy * 25 + gx]) || s.mapRevealed || e.provoked || e.kind === 'captain';
    if (!seen) continue;
    const ex = mx + e.x * sc, ey = my + e.y * sc;
    ctx.fillStyle = e.kind === 'merchant' ? '#ffe08a' : e.kind === 'captain' ? '#c06bff' : '#ff6b6b';
    ctx.beginPath(); ctx.arc(ex, ey, e.kind === 'captain' ? 5 : 2.6, 0, TAU); ctx.fill();
    if (e.kind === 'captain') { ctx.strokeStyle = 'rgba(255,160,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ex, ey, 9, 0, TAU); ctx.stroke(); }
  }
  if (s.kraken || s.discovered.longvuong) {
    const lx = mx + ISLAND_BY_ID.longvuong.x * sc, ly = my + ISLAND_BY_ID.longvuong.y * sc;
    ctx.save(); ctx.strokeStyle = `rgba(200,120,255,${0.55 + 0.35 * Math.sin(t * 4)})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(lx, ly, 16 + Math.sin(t * 3) * 2, 0, TAU); ctx.stroke(); ctx.restore();
  }
  // Đường tới điểm mốc
  const plx = mx + s.x * sc, ply = my + s.y * sc;
  if (g.waypoint) {
    const wx = mx + g.waypoint.x * sc, wy = my + g.waypoint.y * sc;
    ctx.save(); ctx.strokeStyle = 'rgba(255,224,138,.7)'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.moveTo(plx, ply); ctx.lineTo(wx, wy); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffe08a'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(wx, wy, 5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0; ctx.font = '16px serif'; ctx.textAlign = 'center'; ctx.fillText('📍', wx, wy - 14);
    ctx.restore();
  }
  // Tàu người chơi
  ctx.save();
  ctx.translate(plx, ply);
  ctx.strokeStyle = 'rgba(127,227,255,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(t * 2) * 2, 0, TAU); ctx.stroke();
  ctx.rotate(s.heading);
  ctx.fillStyle = '#fff'; ctx.shadowColor = '#7fe3ff'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  // Viền bản đồ
  ctx.save(); rr(ctx, mx, my, ms, ms, 8); ctx.strokeStyle = 'rgba(174,206,255,.6)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();

  // Cột trái: điểm mốc
  ctx.textAlign = 'left'; ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📍 Điểm Mốc', 164, 166);
  ctx.font = `700 13px ${FONT}`; ctx.fillStyle = g.waypoint ? '#bff6ff' : 'rgba(190,208,245,.6)';
  ctx.fillText(g.waypoint ? `(${fmt(g.waypoint.x)}, ${fmt(g.waypoint.y)})` : 'Chưa đặt', 164, 190);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(188,208,248,.76)';
  ['Nhấn vào hải đồ để đặt điểm mốc.', 'Tàu sẽ có mũi tên chỉ hướng tới mốc.'].forEach((ln, i) => ctx.fillText(ln, 164, 214 + i * 18));
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('🧭 Chú Giải', 164, 276);
  const legend: [string, string][] = [
    ['⛵', 'Tàu của bạn'],
    ['⚓', 'Cảng giao thương'],
    ['✨', 'Cổ vật chưa thu thập'],
    ['💰', 'Kho báu (cần La Bàn)'],
    ['🎣', 'Điểm câu cá'],
    ['☠️', 'Tàu địch / Thuyền trưởng'],
    ['🌀', 'Xoáy nước nguy hiểm'],
  ];
  legend.forEach(([ic, lb], i) => {
    ctx.font = '14px serif'; ctx.fillStyle = '#fff'; ctx.fillText(ic, 164, 304 + i * 26);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(214,228,255,.86)'; ctx.fillText(lb, 190, 304 + i * 26);
  });
  ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,196,240,.65)';
  ['La Bàn Hải Tặc đánh dấu kho báu.', 'Đèn Hồn Ma mở toàn bộ hải đồ.', 'Vùng tối là nơi chưa khám phá.'].forEach((ln, i) => ctx.fillText(ln, 164, 506 + i * 18));

  // Cột phải: hành trình
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📜 Hành Trình Chính', 922, 166);
  const qt = questText(s).split(' — ');
  ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = '#fff';
  wrapLines(ctx, qt[0] ?? '', 196).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 922, 192 + i * 18));
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(200,218,255,.8)';
  wrapLines(ctx, qt[1] ?? '', 196).slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 922, 234 + i * 17));
  const mp = mainProgress(s), mpct = mp.need > 0 ? clamp(mp.cur / mp.need, 0, 1) : 0;
  rr(ctx, 922, 286, 196, 10, 5); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
  if (mpct > 0) { rr(ctx, 923, 287, 194 * mpct, 8, 4); ctx.fillStyle = '#ffd166'; ctx.fill(); }
  ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#ffe08a'; ctx.fillText(`${Math.min(mp.cur, mp.need)}/${mp.need}`, 1118, 310 - 9);

  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📊 Thống Kê', 922, 352);
  const stats: [string, string][] = [
    ['🏝️ Đảo đã khám phá', `${s.counters.discovered}/${ISLANDS.length}`],
    ['🏺 Cổ vật sở hữu', `${s.relics.length}/${RELICS.length}`],
    ['🎣 Loài cá đã câu', `${Object.keys(s.fish).length}/12`],
    ['⚔️ Tàu địch đã hạ', `${s.counters.shipsSunk}`],
    ['🎁 Kho báu đã mở', `${s.counters.treasures}/${CHEST_COUNT}`],
    ['🪙 Vàng đã kiếm', fmt(s.counters.goldEarned)],
  ];
  stats.forEach(([a, b], i) => {
    const yy = 378 + i * 25;
    ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(204,220,252,.84)'; ctx.fillText(a, 922, yy);
    ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(b, 1118, yy); ctx.textAlign = 'left';
  });
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText('Nhấn B hoặc Esc để đóng hải đồ', 922, 560);
  ctx.fillStyle = 'rgba(190,210,250,.7)';
  ctx.fillText('Thời tiết hiện tại: ' + WEATHER_LABEL[s.weather], 922, 582);
  ctx.restore();
}

function drawPauseOverlay(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  dim(ctx, 0.66);
  glass(ctx, 380, 172, 520, 480, 22, { top: 'rgba(46,60,128,.96)', fill: 'rgba(12,18,44,.96)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.42)', shadow: 28, sheen: 0.1 });
  glowText(ctx, '⏸️ TẠM DỪNG', W / 2, 238, { size: 34, color: '#ffe8a3', glow: 'rgba(255,170,70,.45)', blur: 18 });
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 14px ${FONT}`; ctx.fillStyle = '#d6e6ff';
  ctx.fillText(`${titleOf(s)} · Cấp ${s.level} · ${fmt(s.gold)} 🪙 · ${s.relics.length}/6 cổ vật`, W / 2, 274);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(188,208,248,.8)';
  ctx.fillText(`Đảo ${s.counters.discovered}/${ISLANDS.length} · Tàu hạ ${s.counters.shipsSunk} · Cá ${s.counters.fishCaught} · Kho báu ${s.counters.treasures}/${CHEST_COUNT}`, W / 2, 300);
  ctx.fillStyle = 'rgba(160,190,240,.6)';
  ctx.fillText('Tiến trình đã được lưu tự động', W / 2, 328);
  ctx.restore();
  pbtn(ctx, R.pauseResume, '▶️ Tiếp Tục  (P / Esc)', { hover: inRect(R.pauseResume, px, py), color: 'rgba(38,128,88,.96)', size: 17 });
  pbtn(ctx, R.pauseCodex, '📚 Bách Khoa  (C)', { hover: inRect(R.pauseCodex, px, py), color: 'rgba(44,86,170,.95)' });
  pbtn(ctx, R.pauseMenu, '🏠 Về Menu Chính', { hover: inRect(R.pauseMenu, px, py), color: 'rgba(120,56,86,.95)' });
  pbtn(ctx, R.pauseSettings, '⚙️ Cài Đặt', { hover: inRect(R.pauseSettings, px, py), color: 'rgba(72,66,128,.95)' });
}

function drawSettings(ctx: Ctx, g: UIState, px: number, py: number) {
  dim(ctx, 0.7);
  glass(ctx, 380, 150, 520, 424, 22, { top: 'rgba(46,60,128,.97)', fill: 'rgba(12,18,44,.97)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.42)', shadow: 28, sheen: 0.1 });
  glowText(ctx, '⚙️ CÀI ĐẶT', W / 2, 192, { size: 26, color: '#ffe8a3', glow: 'rgba(255,170,70,.4)', blur: 14 });
  const keys: (keyof Settings)[] = ['sound', 'shake', 'reduce', 'post'];
  const labels = ['🔊 Âm thanh', '📳 Rung màn hình', '🌿 Giảm hiệu ứng', '✨ Hậu kỳ ánh sáng'];
  const descs = ['Hiệu ứng âm thanh & nhạc nền', 'Rung màn hình khi nổ, va chạm mạnh', 'Ít hạt, mưa thưa và giảm hiệu ứng', 'Bloom, sắc sai và hạt phim điện ảnh'];
  ctx.save();
  ctx.textBaseline = 'middle';
  for (let i = 0; i < keys.length; i++) {
    const r = R.setRow(i), k = keys[i], on = g.settings[k], hov = inRect(r, px, py);
    ctx.save();
    rr(ctx, r.x, r.y, r.w, r.h, 11);
    ctx.fillStyle = hov ? 'rgba(82,112,206,.38)' : 'rgba(22,32,74,.6)'; ctx.fill();
    ctx.strokeStyle = on ? 'rgba(140,220,190,.34)' : 'rgba(140,166,230,.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'left'; ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#f2f6ff';
    ctx.fillText(labels[i], r.x + 16, r.y + 15);
    ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(186,206,245,.7)';
    ctx.fillText(descs[i], r.x + 16, r.y + 31);
    // Nút gạt
    const sw = 50, sh = 26, sx = r.x + r.w - sw - 12, sy = r.y + (r.h - sh) / 2;
    rr(ctx, sx, sy, sw, sh, sh / 2);
    ctx.fillStyle = on ? 'rgba(58,180,128,.95)' : 'rgba(48,56,88,.95)'; ctx.fill();
    ctx.strokeStyle = on ? 'rgba(170,255,220,.7)' : 'rgba(140,160,210,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    const kx = on ? sx + sw - sh / 2 : sx + sh / 2;
    ctx.beginPath(); ctx.arc(kx, sy + sh / 2, sh / 2 - 3.5, 0, TAU); ctx.fillStyle = on ? '#fff' : '#aeb8d8'; ctx.fill();
    ctx.font = `800 10.5px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = on ? '#9df5c0' : 'rgba(180,194,228,.6)';
    ctx.fillText(on ? 'BẬT' : 'TẮT', sx - 8, r.y + r.h / 2 + 1);
  }
  ctx.restore();
  pbtn(ctx, R.setClose, '✓ Xong', { hover: inRect(R.setClose, px, py), color: 'rgba(38,128,88,.96)', size: 15 });
}

// ---------- Menu, màn kết thúc, điều phối vẽ ----------
function drawMenu(ctx: Ctx, g: UIState, t: number, px: number, py: number) {
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(4,10,28,.62)'); vg.addColorStop(0.42, 'rgba(4,10,26,.16)'); vg.addColorStop(1, 'rgba(2,7,18,.84)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createRadialGradient(W / 2, 200, 20, W / 2, 200, 480);
  sg.addColorStop(0, `rgba(255,188,86,${0.21 + 0.05 * Math.sin(t * 0.8)})`);
  sg.addColorStop(1, 'rgba(255,188,86,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // Cánh hải âu trang trí
  ctx.save();
  ctx.strokeStyle = 'rgba(235,246,255,.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const bx = 140 + i * 64 + Math.sin(t * 0.5 + i) * 14, by = 96 + (i % 2) * 30 + Math.cos(t * 0.7 + i * 2) * 6;
    const w = 10 + (i % 2) * 4, fl = Math.sin(t * 4 + i * 1.7) * 4;
    ctx.beginPath(); ctx.moveTo(bx - w, by - 3 + fl); ctx.quadraticCurveTo(bx - w / 2, by - 8, bx, by); ctx.quadraticCurveTo(bx + w / 2, by - 8, bx + w, by - 3 + fl); ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#bdeaff';
  ctx.fillText('⚓ GAMEVERSE FLAGSHIP  ·  PHIÊU LƯU BIỂN CẢ 2.5D', W / 2, 128);
  ctx.restore();
  glowText(ctx, 'HẢI TRÌNH', W / 2, 212, { size: 94, color: '#fff4d0', glow: 'rgba(255,170,60,.72)', blur: 36, stroke: 'rgba(8,18,44,.92)' });
  glowText(ctx, 'HUYỀN THOẠI', W / 2, 282, { size: 48, color: '#ffe08a', glow: 'rgba(120,220,255,.5)', blur: 22, stroke: 'rgba(8,18,44,.92)' });
  // Đường trang trí
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,130,.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(W / 2 - 250, 316); ctx.lineTo(W / 2 - 26, 316); ctx.moveTo(W / 2 + 26, 316); ctx.lineTo(W / 2 + 250, 316); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(W / 2, 316, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 13px ${FONT}`; ctx.fillStyle = 'rgba(220,236,255,.86)';
  ctx.fillText('12 hòn đảo  ·  6 cổ vật  ·  12 loài cá  ·  8 mặt hàng  ·  100 tính năng', W / 2, 340);
  // Chọn độ khó
  ctx.textAlign = 'right'; ctx.font = `700 12px ${FONT}`; ctx.fillStyle = 'rgba(190,214,255,.8)';
  ctx.fillText('Độ khó', 454, 390);
  ctx.restore();
  const diffs: Diff[] = ['easy', 'normal', 'hard'];
  const dcol = ['rgba(36,112,86,.95)', 'rgba(168,102,34,.95)', 'rgba(150,46,56,.95)'];
  for (let i = 0; i < 3; i++) {
    const r = R.diffChip(i), on = g.diff === diffs[i];
    pbtn(ctx, r, DIFF_LABEL[diffs[i]], { hover: inRect(r, px, py), color: on ? dcol[i] : 'rgba(28,40,86,.88)', size: 12 });
    if (on) { ctx.save(); ctx.strokeStyle = 'rgba(255,240,190,.92)'; ctx.lineWidth = 2; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke(); ctx.restore(); }
  }
  pbtn(ctx, R.play, g.hasSave ? '⛵ Chơi Tiếp' : '⛵ Bắt Đầu Hành Trình', {
    hover: inRect(R.play, px, py), color: g.hasSave ? 'rgba(36,128,96,.97)' : 'rgba(206,118,32,.97)', size: 21,
  });
  if (g.hasSave) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 11px ${FONT}`; ctx.fillStyle = '#b8f2ff';
    const badge = '💾 Có bản lưu tự động';
    const bw = ctx.measureText(badge).width + 22;
    rr(ctx, W / 2 - bw / 2, R.play.y - 19, bw, 20, 10); ctx.fillStyle = 'rgba(8,22,48,.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(140,220,255,.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillText(badge, W / 2, R.play.y - 9);
    ctx.restore();
  }
  pbtn(ctx, R.fresh, '🌊 Chơi Mới', { hover: inRect(R.fresh, px, py), color: 'rgba(40,86,164,.94)', size: 13.5 });
  pbtn(ctx, R.daily, '🌅 Hàng Ngày', { hover: inRect(R.daily, px, py), color: 'rgba(120,76,164,.94)', size: 13.5 });
  pbtn(ctx, R.codexMenu, '📚 Bách Khoa', { hover: inRect(R.codexMenu, px, py), color: 'rgba(64,82,138,.94)', size: 13.5 });
  pbtn(ctx, R.settingsMenu, '⚙️ Cài Đặt', { hover: inRect(R.settingsMenu, px, py), color: 'rgba(64,82,138,.94)', size: 13.5 });
  // Huy hiệu tiến độ bách khoa
  const unlocked = Object.keys(g.codexCache).length;
  ctx.save();
  rr(ctx, R.codexMenu.x + R.codexMenu.w - 40, R.codexMenu.y - 8, 44, 18, 9); ctx.fillStyle = 'rgba(8,20,44,.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,.6)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 10px ${FONT}`; ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${unlocked}/${FEATURES.length}`, R.codexMenu.x + R.codexMenu.w - 18, R.codexMenu.y + 2);
  ctx.restore();

  // Kỷ lục + hướng dẫn
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 13.5px ${FONT}`; ctx.fillStyle = '#ffe3a8';
  ctx.fillText(`🏆 Kỷ lục ${fmt(g.best)} điểm  ·  ${g.wins} lần chạm Huyền Thoại`, W / 2, 612);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(222,236,255,.86)';
  ctx.fillText(g.touch ? 'Chạm để chọn  ·  Nút ảo lái tàu, bắn pháo, câu cá và tương tác' : 'WASD / Mũi tên lái tàu  ·  Shift căng buồm  ·  Space bắn  ·  E tương tác  ·  B hải đồ  ·  C bách khoa  ·  P tạm dừng', W / 2, 640);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(160,200,240,.72)';
  ctx.fillText('Chơi bằng chuột, bàn phím hoặc cảm ứng — tiến trình tự động lưu trên thiết bị', W / 2, 662);
  ctx.textAlign = 'left'; ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,196,235,.62)';
  ctx.fillText('HẢI TRÌNH HUYỀN THOẠI · v4 · 2.5D canvas', 18, 704);
  ctx.textAlign = 'right';
  ctx.fillText('GameVerse Studio', W - 18, 704);
  ctx.restore();
}

function drawDone(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const win = s.phase === 'win';
  dim(ctx, 0.74);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(W / 2, 330, 30, W / 2, 330, 480);
  glow.addColorStop(0, win ? 'rgba(255,190,80,.20)' : 'rgba(140,80,255,.14)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // Tia sáng cho chiến thắng
  if (win) {
    ctx.save();
    ctx.translate(W / 2, 330);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const a = t * 0.16 + (i / 10) * TAU;
      ctx.rotate(0);
      ctx.fillStyle = `rgba(255,214,130,${0.045 + 0.025 * Math.sin(t * 2 + i)})`;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 620, Math.sin(a) * 620); ctx.lineTo(Math.cos(a + 0.1) * 620, Math.sin(a + 0.1) * 620); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  glass(ctx, 300, 64, 680, 616, 24, {
    top: win ? 'rgba(74,64,140,.96)' : 'rgba(92,42,58,.96)', fill: 'rgba(14,18,46,.96)', bottom: 'rgba(6,9,24,.98)',
    border: win ? 'rgba(255,214,130,.55)' : 'rgba(255,150,160,.4)', shadow: 32, sheen: 0.12,
  });
  glowText(ctx, win ? '🏆 HUYỀN THOẠI BIỂN CẢ' : '☠️ HÀNH TRÌNH KHÉP LẠI', W / 2, 122, {
    size: win ? 32 : 31, color: win ? '#fff3cf' : '#ffd6d6', glow: win ? 'rgba(255,170,60,.65)' : 'rgba(255,90,90,.45)', blur: 22, stroke: 'rgba(6,10,24,.85)',
  });
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 13px ${FONT}`; ctx.fillStyle = win ? '#ffe8b8' : '#ffd0d6';
  ctx.fillText(win ? 'Kraken đã bị đánh bại! Tên ngươi sẽ được hát mãi trên mọi đại dương.' : 'Con tàu chìm giữa biển khơi... nhưng huyền thoại thì không bao giờ kết thúc.', W / 2, 154);
  // Huy hiệu hạng
  const rank = legendRank(s), rankLabels: Record<string, string> = { S: 'Huyền Thoại Biển Cả', A: 'Lão Luyện', B: 'Dày Dạn', C: 'Tân Thủ' };
  const rcol: Record<string, [string, string]> = { S: ['#ffe08a', '#d9822b'], A: ['#c8f0ff', '#4a8fe0'], B: ['#d8f0c8', '#4a9a66'], C: ['#e0e4f0', '#6a7799'] };
  const rc = rcol[rank] ?? rcol.B;
  ctx.save();
  const rg = ctx.createRadialGradient(424, 222, 8, 424, 236, 58);
  rg.addColorStop(0, rc[0]); rg.addColorStop(1, rc[1]);
  ctx.shadowColor = rc[0]; ctx.shadowBlur = 24;
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(424, 234, 52, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(424, 234, 52, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#10162e'; ctx.font = `900 54px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(rank, 424, 232);
  ctx.font = `800 9.5px ${FONT}`; ctx.fillStyle = 'rgba(16,22,46,.7)';
  ctx.fillText('HẠNG', 424, 196);
  ctx.restore();
  // Điểm số
  ctx.textAlign = 'left';
  ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText('ĐIỂM HUYỀN THOẠI', 502, 198);
  ctx.font = `900 44px ${FONT}`; ctx.fillStyle = '#fff4d0';
  ctx.shadowColor = 'rgba(255,190,80,.6)'; ctx.shadowBlur = 16;
  ctx.fillText(fmt(gameScore(s)), 500, 238);
  ctx.shadowBlur = 0;
  ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${rank} · ${rankLabels[rank] ?? ''}`, 502, 272);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(190,212,248,.72)';
  ctx.fillText(`Độ khó: ${DIFF_LABEL[s.diff]}${s.daily ? ` · Hành trình ${s.dailyKey}` : ''}`, 502, 292);
  // Đường chia
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(346, 306); ctx.lineTo(934, 306); ctx.stroke();
  // Bảng thống kê 2 cột
  const leftRows: [string, string][] = [
    ['⛵ Cấp độ', `${s.level} · ${titleOf(s)}`],
    ['🏝️ Đảo đã khám phá', `${s.counters.discovered}/${ISLANDS.length}`],
    ['🏺 Cổ vật sở hữu', `${s.relics.length}/${RELICS.length}`],
    ['⚔️ Tàu địch đã hạ', `${s.counters.shipsSunk}`],
    ['🎣 Loài cá đã câu', `${Object.keys(s.fish).length}/12`],
  ];
  const rightRows: [string, string][] = [
    ['🎁 Kho báu đã mở', `${s.counters.treasures}/${CHEST_COUNT}`],
    ['🪙 Vàng kiếm được', fmt(s.counters.goldEarned)],
    ['📦 Doanh thu buôn bán', fmt(s.counters.tradeRevenue)],
    ['🌟 Kỷ lục cá nhân', fmt(g.best)],
    ['📜 Nhiệm vụ hoàn thành', `${s.counters.questsDone}`],
  ];
  const col = (rows: [string, string][], x: number, w: number) => {
    rows.forEach(([a, b], i) => {
      const yy = 330 + i * 36;
      ctx.save();
      rr(ctx, x, yy - 14, w, 28, 8); ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.055)'; ctx.fill();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(208,224,255,.88)';
      ctx.fillText(a, x + 12, yy + 1);
      ctx.textAlign = 'right'; ctx.font = `800 12.5px ${FONT}`; ctx.fillStyle = '#fff4d6';
      ctx.fillText(b, x + w - 12, yy + 1);
      ctx.restore();
    });
  };
  col(leftRows, 344, 292);
  col(rightRows, 644, 292);
  ctx.textAlign = 'center'; ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(190,214,250,.78)';
  ctx.fillText(win ? '🌊 Biển cả đã yên bình. Hãy tiếp tục khám phá những bí mật còn sót lại!' : '🌊 Hãy ra khơi lần nữa — biển cả luôn chờ đón những huyền thoại mới.', W / 2, 548);
  ctx.restore();
  pbtn(ctx, R.doneAgain, '🔄 Chơi Lại', { hover: inRect(R.doneAgain, px, py), color: 'rgba(38,128,88,.97)', size: 16 });
  pbtn(ctx, R.doneMenu, '🏠 Về Menu', { hover: inRect(R.doneMenu, px, py), color: 'rgba(60,80,150,.95)', size: 14 });
}

function drawAll(ctx: Ctx, g: UIState, st: Stage, t: number, parts: Particles, px: number, py: number) {
  ctx.clearRect(0, 0, W, H);
  if (g.phase === 'menu') {
    g.camX = 950; g.camY = 950; g.camZoom = 1.06;
    g.anchoredNow = false;
    drawWorld(ctx, g, g.menuS, t, parts);
    drawMenu(ctx, g, t, px, py);
    if (g.panel === 'codex') drawCodex(ctx, g, px, py);
    else if (g.panel === 'settings') drawSettings(ctx, g, px, py);
  } else if (g.s) {
    const s = g.s;
    if (g.phase === 'done') {
      drawWorld(ctx, g, s, t, parts);
      drawWeather(ctx, g, s, t);
      drawDone(ctx, g, s, t, px, py);
      if (g.panel === 'settings') drawSettings(ctx, g, px, py);
    } else {
      drawWorld(ctx, g, s, t, parts);
      drawWeather(ctx, g, s, t);
      drawHud(ctx, g, s, t, px, py);
      if (g.touch) drawTouchUI(ctx, g, s, t, st);
      drawPrompt(ctx, g, s);
      drawFishUI(ctx, g, s, t);
      drawBanner(ctx, g, t);
      drawFloats(ctx, g, t);
      if (g.panel === 'port') drawPortPanel(ctx, g, s, t, px, py);
      else if (g.panel === 'codex') drawCodex(ctx, g, px, py);
      else if (g.panel === 'map') drawMapOverlay(ctx, g, s, t, px, py);
      else if (g.panel === 'pause') drawPauseOverlay(ctx, g, s, t, px, py);
      else if (g.panel === 'settings') drawSettings(ctx, g, px, py);
    }
  }
  if (g.flash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,242,205,${Math.min(0.45, g.flash * 0.32)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}





