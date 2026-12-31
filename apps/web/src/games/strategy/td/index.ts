// Tower Defense — Tower Defense 2.5D: monsters follow the path, place 3 types of towers on the stone pedestal, keep alive for 10 waves.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt, rand,
} from '../../../engine/core';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import {
  W, H, LIVES, WAVES, PATH, SPOTS, TOWER_DEFS, TOWER_LIST, TowerType, TDState, Enemy,
  createGame, step, buildTower, upgradeTower, upgradeTowerCost, towerStats, MAX_TOWER_LEVEL, startWave, canStartWave, posAt, towerCost, waveLabel, gameScore, drainEvents,
} from './logic';

const TOP = 86;
const BOT = 606;

const WARDEN: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-archer')!;
  return {
    ...base,
    id: 'td-warden',
    name: 'Elora',
    title: 'Tower Warden',
    weapon: 'bow',
    colors: { ...base.colors, outfit: '#2f7a4a', outfit2: '#17452c', accent: '#ffd166', hair: '#ffcf6a', hairHi: '#fff2c4' },
  };
})();

const PLAY_BTN: Rect = { x: W / 2 - 170, y: 486, w: 340, h: 66 };
const AGAIN_BTN: Rect = { x: W / 2 - 170, y: 470, w: 340, h: 60 };
const MENU_BTN: Rect = { x: W / 2 - 170, y: 542, w: 340, h: 48 };
const WAVE_BTN: Rect = { x: W - 248, y: BOT + 18, w: 226, h: 68 };
const towerBtn = (i: number): Rect => ({ x: 22 + i * 262, y: BOT + 14, w: 250, h: 74 });
const menuBtn: Rect = { x: W - 268, y: 20, w: 112, h: 46 };

let BG: HTMLCanvasElement | null = null;

function buildBg(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  // grass field
  const g = ctx.createLinearGradient(0, TOP, 0, H);
  g.addColorStop(0, '#3f8a56');
  g.addColorStop(0.5, '#357a4c');
  g.addColorStop(1, '#28623c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // subtle checker patches
  for (let r = 0; r < 9; r++) {
    for (let col = 0; col < 16; col++) {
      if ((r + col) % 2 === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,.03)';
      ctx.fillRect(col * 80, TOP + r * 72, 80, 72);
    }
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,30,10,.1)';
    ctx.fillRect((i * 173) % W, TOP + ((i * 97) % (H - TOP)), 8 + (i % 4) * 3, 1.5);
  }
  // path: dirt shoulder, road, dashed center, stones
  const path = new Path2D();
  PATH.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5a4a2c';
  ctx.lineWidth = 78;
  ctx.stroke(path);
  ctx.strokeStyle = '#8a744c';
  ctx.lineWidth = 66;
  ctx.stroke(path);
  ctx.strokeStyle = '#a08a5c';
  ctx.lineWidth = 54;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,240,200,.22)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 22]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  // road stones
  for (let i = 0; i < 110; i++) {
    const s = ((i * 97) % 100) / 100 * 1900;
    const p = posAt(s);
    const ox = ((i * 53) % 44) - 22, oy = ((i * 31) % 44) - 22;
    ctx.fillStyle = i % 2 ? 'rgba(90,70,40,.35)' : 'rgba(255,240,210,.16)';
    ctx.beginPath();
    ctx.ellipse(p.x + ox, p.y + oy, 6 + (i % 4), 3 + (i % 2), (i % 5) * 0.6, 0, TAU);
    ctx.fill();
  }

  // decorations: trees, rocks, flowers, bushes (avoid path & spots)
  const free = (x: number, y: number) => {
    for (let s = 0; s <= 1900; s += 30) {
      const p = posAt(s);
      if (Math.hypot(p.x - x, p.y - y) < 64) return false;
    }
    for (const sp of SPOTS) if (Math.hypot(sp.x - x, sp.y - y) < 62) return false;
    return y > TOP + 16 && y < H - 10;
  };
  const treeSpots = [[80, 150, 1], [210, 470, 0.9], [470, 250, 1.1], [700, 560, 0.95], [1010, 250, 1.05], [1170, 200, 0.9], [1220, 420, 1], [90, 600, 0.85], [700, 86, 0.8], [1130, 86, 0.9]];
  for (const [x, y, k] of treeSpots) {
    if (!free(x, y)) continue;
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.beginPath(); ctx.ellipse(x + 14, y + 12, 36 * k, 14 * k, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 7 * k, y - 10, 14 * k, 26 * k);
    const leaf = ctx.createRadialGradient(x - 12 * k, y - 38 * k, 4, x, y - 26 * k, 46 * k);
    leaf.addColorStop(0, '#9de896');
    leaf.addColorStop(0.55, '#3fa653');
    leaf.addColorStop(1, '#1c6a34');
    ctx.fillStyle = leaf;
    ctx.beginPath(); ctx.arc(x, y - 30 * k, 36 * k, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 24 * k, y - 14 * k, 24 * k, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 24 * k, y - 16 * k, 24 * k, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    ctx.beginPath(); ctx.arc(x - 12 * k, y - 44 * k, 14 * k, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 40; i++) {
    const x = 40 + ((i * 211) % (W - 80));
    const y = TOP + 30 + ((i * 137) % (H - TOP - 70));
    if (!free(x, y)) continue;
    const col = ['#ffe27a', '#ff9fc0', '#9fe8ff', '#ffffff'][i % 4];
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(x, y + 6, 12, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.6, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.fill();
  }

  // castle gate at road end
  const gx = 1200, gy = 540;
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(gx + 12, gy + 44, 88, 20, 0, 0, TAU); ctx.fill();
  const wall = ctx.createLinearGradient(gx - 70, gy - 90, gx + 70, gy + 50);
  wall.addColorStop(0, '#c9c3d6');
  wall.addColorStop(0.5, '#8f88a8');
  wall.addColorStop(1, '#55506e');
  ctx.fillStyle = wall;
  rr(ctx, gx - 66, gy - 96, 132, 136, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(30,24,50,.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // battlements
  for (let k = 0; k < 5; k++) {
    ctx.fillStyle = k % 2 ? '#a39cbc' : '#c9c3d6';
    rr(ctx, gx - 66 + k * 28, gy - 112, 20, 24, 4); ctx.fill();
  }
  // brick lines
  ctx.strokeStyle = 'rgba(40,32,64,.32)';
  ctx.lineWidth = 2;
  for (let k = 1; k < 5; k++) {
    ctx.beginPath(); ctx.moveTo(gx - 62, gy - 96 + k * 26); ctx.lineTo(gx + 62, gy - 96 + k * 26); ctx.stroke();
  }
  // gate arch
  ctx.fillStyle = '#1a1430';
  ctx.beginPath();
  ctx.moveTo(gx - 26, gy + 40);
  ctx.lineTo(gx - 26, gy - 6);
  ctx.quadraticCurveTo(gx, gy - 42, gx + 26, gy - 6);
  ctx.lineTo(gx + 26, gy + 40);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  // banners
  for (const bx of [gx - 50, gx + 36]) {
    ctx.fillStyle = '#c21e3e';
    ctx.beginPath(); ctx.moveTo(bx, gy - 88); ctx.lineTo(bx + 14, gy - 88); ctx.lineTo(bx + 14, gy - 44); ctx.lineTo(bx + 7, gy - 52); ctx.lineTo(bx, gy - 44); ctx.closePath(); ctx.fill();
  }
  return c;
}

let AMB: { x: number; y: number; h: number; ph: number; c: string }[] | null = null;
function grassTufts() {
  if (AMB) return AMB;
  const out: { x: number; y: number; h: number; ph: number; c: string }[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = TOP + 26; y < H - 12; y += 26) {
    for (let x = 18; x < W - 8; x += 34) {
      const px = x + rnd() * 24, py = y + rnd() * 16;
      let ok = true;
      for (let s = 0; s <= 1900; s += 60) {
        const p = posAt(s);
        if (Math.hypot(p.x - px, p.y - py) < 54) { ok = false; break; }
      }
      if (!ok) continue;
      for (const sp of SPOTS) if (Math.hypot(sp.x - px, sp.y - py) < 46) { ok = false; break; }
      if (!ok) continue;
      out.push({ x: px, y: py, h: 9 + rnd() * 9, ph: rnd() * 6.28, c: rnd() > 0.5 ? 'rgba(150,230,150,.55)' : 'rgba(30,96,52,.6)' });
      if (out.length >= 170) { AMB = out; return out; }
    }
  }
  AMB = out;
  return out;
}

/** The layer of air is dynamic: shadows of clouds drifting, rays of sunlight, grass swaying, butterflies flying. */ 
function drawAmbient(ctx: Ctx, t: number) {
  // A large cloud shadow drifted across the field
  for (let i = 0; i < 3; i++) {
    const cx = ((t * 20 + i * 560) % (W + 760)) - 380;
    const cy = 220 + i * 150;
    const cg = ctx.createRadialGradient(cx, cy, 30, cx, cy, 290);
    cg.addColorStop(0, 'rgba(8,24,14,.15)');
    cg.addColorStop(1, 'rgba(8,24,14,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(cx, cy, 290, 140, 0, 0, TAU); ctx.fill();
  }
  // cross rays of sunlight
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const x = 780 + i * 128 + Math.sin(t * 0.3 + i) * 22;
    const a = 0.05 + 0.025 * Math.sin(t * 0.7 + i * 1.4);
    const sg = ctx.createLinearGradient(x, 0, x - 180, 560);
    sg.addColorStop(0, `rgba(255,246,205,${a * 2})`);
    sg.addColorStop(1, 'rgba(255,246,205,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x - 18, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x - 150, 560); ctx.lineTo(x - 214, 560);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // swaying grass
  ctx.save();
  ctx.lineCap = 'round';
  for (const tf of grassTufts()) {
    const sway = Math.sin(t * 1.8 + tf.ph) * 2.4;
    ctx.strokeStyle = tf.c;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tf.x, tf.y);
    ctx.quadraticCurveTo(tf.x + sway * 0.5, tf.y - tf.h * 0.6, tf.x + sway, tf.y - tf.h);
    ctx.moveTo(tf.x - 4, tf.y);
    ctx.quadraticCurveTo(tf.x - 4 + sway * 0.4, tf.y - tf.h * 0.5, tf.x - 6 + sway, tf.y - tf.h * 0.8);
    ctx.stroke();
  }
  ctx.restore();
  // butterflies fly
  for (let i = 0; i < 7; i++) {
    const ax = 120 + ((i * 193) % 1000), ay = 150 + ((i * 97) % 400);
    const x = ax + Math.sin(t * 0.55 + i * 1.7) * 72 + Math.sin(t * 1.3 + i) * 14;
    const y = ay + Math.cos(t * 0.7 + i * 1.1) * 46 + Math.sin(t * 2.1 + i) * 8;
    const fl = Math.abs(Math.sin(t * 14 + i * 2));
    const col = ['#ffe27a', '#ff9fc0', '#9fe8ff', '#ffffff'][i % 4];
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.beginPath(); ctx.ellipse(4, 22, 6, 2.4, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(-4.5, 0, 5.6, 2 + 5.2 * fl, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.5, 0, 5.6, 2 + 5.2 * fl, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(30,24,40,.85)';
    ctx.beginPath(); ctx.ellipse(0, 0, 1.4, 4, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawEnemy(ctx: Ctx, e: Enemy, pos: { x: number; y: number }, t: number) {
  const bob = Math.sin(t * 6 + e.id) * 3;
  const slowed = e.slowT > 0;
  let r = 17, body = '#3ac96a', body2 = '#156a34', name = 'slime';
  if (e.kind === 'runner') { r = 15; body = '#b06aff'; body2 = '#4a1e8a'; name = 'runner'; }
  else if (e.kind === 'tank') { r = 25; body = '#8f96b0'; body2 = '#343a52'; name = 'tank'; }
  else if (e.kind === 'boss') { r = 34; body = '#ff4d6a'; body2 = '#6a0f22'; name = 'boss'; }
  const x = pos.x, y = pos.y;
  // Speed ​​streak for fast monsters
  if (e.kind === 'runner') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 3; k >= 1; k--) {
      const p = posAt(e.s - k * 15);
      ctx.fillStyle = `rgba(190,120,255,${0.16 - k * 0.035})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - r * 0.25, r * 0.9, r * 0.8, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  // aura for boss
  if (e.kind === 'boss') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 1 + 0.08 * Math.sin(t * 5 + e.id);
    const ag = ctx.createRadialGradient(x, y - r * 0.3, 4, x, y - r * 0.3, r * 2.4 * pulse);
    ag.addColorStop(0, 'rgba(255,90,110,.42)');
    ag.addColorStop(0.5, 'rgba(255,60,90,.16)');
    ag.addColorStop(1, 'rgba(255,60,90,0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 2.4 * pulse, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + r * 0.75, r * 1.02, r * 0.36, 0, 0, TAU); ctx.fill();
  // body 2.5D blob
  ctx.save();
  ctx.translate(x, y - r * 0.25 + bob);
  const sq = 1 + Math.sin(t * 8 + e.id) * (e.kind === 'tank' ? 0.015 : 0.045);
  ctx.scale(1 / sq, sq);
  const bg = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r * 1.1);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.18, body);
  bg.addColorStop(0.85, body2);
  bg.addColorStop(1, '#0a0a14');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.45);
  ctx.quadraticCurveTo(-r * 1.05, -r * 1.05, 0, -r * 1.05);
  ctx.quadraticCurveTo(r * 1.05, -r * 1.05, r, r * 0.45);
  ctx.quadraticCurveTo(r * 0.9, r * 0.8, 0, r * 0.8);
  ctx.quadraticCurveTo(-r * 0.9, r * 0.8, -r, r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,8,20,.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Stone cracks for buffalo monsters
  if (e.kind === 'tank') {
    ctx.save();
    ctx.strokeStyle = 'rgba(20,24,42,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.55); ctx.lineTo(-r * 0.22, -r * 0.3); ctx.lineTo(-r * 0.36, -r * 0.05);
    ctx.moveTo(r * 0.45, r * 0.2); ctx.lineTo(r * 0.2, r * 0.05); ctx.lineTo(r * 0.3, -r * 0.25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(110,200,120,.55)';
    ctx.beginPath(); ctx.ellipse(-r * 0.55, r * 0.42, r * 0.26, r * 0.12, -0.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // fire on the boss’s head
  if (e.kind === 'boss') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = -1; k <= 1; k++) {
      const fh = r * (0.75 + 0.25 * Math.sin(t * 11 + k * 2 + e.id));
      const fx = k * r * 0.36;
      ctx.fillStyle = 'rgba(255,140,50,.8)';
      ctx.beginPath();
      ctx.moveTo(fx - r * 0.2, -r * 1.05);
      ctx.quadraticCurveTo(fx - r * 0.1, -r * 1.05 - fh * 0.6, fx + Math.sin(t * 9 + k) * 4, -r * 1.05 - fh);
      ctx.quadraticCurveTo(fx + r * 0.14, -r * 1.05 - fh * 0.5, fx + r * 0.2, -r * 1.05);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,140,.85)';
      ctx.beginPath();
      ctx.ellipse(fx, -r * 1.2 - fh * 0.25, r * 0.08, fh * 0.3, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  // Flashes white when hit
  if ((e.hitT ?? 0) > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.75, e.hitT * 6);
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.02, r * 1.05, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // eyes
  const ex = r * 0.34, ey = -r * 0.2;
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(sgn * ex, ey, r * 0.24, r * 0.28, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = e.kind === 'boss' ? '#ffd166' : '#141428';
    ctx.beginPath(); ctx.arc(sgn * ex + r * 0.06, ey + 1, r * 0.12, 0, TAU); ctx.fill();
  }
  // mouth / brows
  ctx.strokeStyle = 'rgba(10,10,24,.75)';
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.beginPath();
  if (e.kind === 'boss' || e.kind === 'tank') {
    ctx.moveTo(-r * 0.36, ey - r * 0.34); ctx.lineTo(-r * 0.1, ey - r * 0.46);
    ctx.moveTo(r * 0.36, ey - r * 0.34); ctx.lineTo(r * 0.1, ey - r * 0.46);
  } else {
    ctx.arc(0, r * 0.28, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
  }
  ctx.stroke();
  // boss crown
  if (e.kind === 'boss') {
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#a06a10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.92);
    ctx.lineTo(-r * 0.42, -r * 1.3);
    ctx.lineTo(-r * 0.18, -r * 1.08);
    ctx.lineTo(0, -r * 1.42);
    ctx.lineTo(r * 0.18, -r * 1.08);
    ctx.lineTo(r * 0.42, -r * 1.3);
    ctx.lineTo(r * 0.5, -r * 0.92);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // slow frost tint
  if (slowed) {
    ctx.fillStyle = 'rgba(120,210,255,.42)';
    ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(200,240,255,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.8); ctx.lineTo(-r * 0.5, -r * 0.4); ctx.moveTo(r * 0.45, r * 0.8); ctx.lineTo(r * 0.45, -r * 0.5); ctx.stroke();
  }
  ctx.restore();
  // mini label for tank/boss
  if (e.kind === 'tank' || e.kind === 'boss') {
    ctx.save();
    ctx.strokeStyle = 'rgba(8,10,26,.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 1.25, -0.6, 0.6); ctx.stroke();
    ctx.strokeStyle = name === 'boss' ? '#ff6b7a' : '#c9d6ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 1.25, -0.6, -0.6 + 1.2 * clamp(e.hp / e.maxHp, 0, 1)); ctx.stroke();
    ctx.restore();
  }
}

function drawTower(ctx: Ctx, type: TowerType, x: number, y: number, angle: number, recoil: number, t: number, ghost = false) {
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.62;
  // The magic circle rotates at the base of the tower
  ctx.save();
  ctx.translate(x, y + 14);
  ctx.scale(1, 0.42);
  ctx.rotate(ghost ? 0 : t * 0.6);
  ctx.strokeStyle = ghost ? 'rgba(255,255,255,.35)' : type === 'arrow' ? 'rgba(255,210,100,.55)' : type === 'cannon' ? 'rgba(255,140,80,.5)' : 'rgba(130,220,255,.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(x + 6, y + 20, 34, 13, 0, 0, TAU); ctx.fill();
  // stone base 2.5D: front face + top
  if (type === 'arrow') {
    // wooden watchtower
    ctx.fillStyle = '#5a3a1e';
    rr(ctx, x - 22, y + 6, 44, 16, 5); ctx.fill();
    ctx.fillStyle = '#8a5a30';
    rr(ctx, x - 22, y - 4, 44, 14, 5); ctx.fill();
    ctx.fillStyle = '#b0753f';
    rr(ctx, x - 18, y - 30, 36, 30, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(50,26,8,.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // roof cone
    ctx.fillStyle = '#c21e3e';
    ctx.beginPath();
    ctx.moveTo(x - 24, y - 30); ctx.lineTo(x, y - 52); ctx.lineTo(x + 24, y - 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff6b7a';
    ctx.beginPath(); ctx.moveTo(x - 14, y - 36); ctx.lineTo(x, y - 52); ctx.lineTo(x - 2, y - 36); ctx.closePath(); ctx.fill();
    // bow arm rotating
    ctx.save();
    ctx.translate(x, y - 18);
    ctx.rotate(angle);
    ctx.translate(-recoil * 4, 0);
    ctx.strokeStyle = '#e8d6a8';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(8, 0, 14, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = '#c9d6ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(8 + 14 * Math.cos(-1.1), 14 * Math.sin(-1.1)); ctx.lineTo(8 + 14 * Math.cos(1.1), 14 * Math.sin(1.1)); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(14, 0, 3, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (type === 'cannon') {
    ctx.fillStyle = '#3a4058';
    rr(ctx, x - 28, y + 4, 56, 18, 6); ctx.fill();
    const sg = ctx.createLinearGradient(x - 28, y - 10, x + 28, y + 14);
    sg.addColorStop(0, '#aab2c8');
    sg.addColorStop(0.5, '#6a7290');
    sg.addColorStop(1, '#2e3248');
    ctx.fillStyle = sg;
    rr(ctx, x - 28, y - 10, 56, 20, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(12,14,26,.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // cannon barrel
    ctx.save();
    ctx.translate(x, y - 14);
    ctx.rotate(angle);
    ctx.translate(-recoil * 6, 0);
    const bg = ctx.createLinearGradient(0, -9, 0, 9);
    bg.addColorStop(0, '#6a7290');
    bg.addColorStop(0.5, '#2e3248');
    bg.addColorStop(1, '#14161f');
    ctx.fillStyle = bg;
    rr(ctx, -8, -9, 40, 18, 6); ctx.fill();
    ctx.strokeStyle = '#0c0d14';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(30, 0, 6, 0, TAU); ctx.fill();
    ctx.restore();
    // fuse spark
    const sp = 0.6 + 0.4 * Math.sin(t * 12 + x);
    ctx.fillStyle = `rgba(255,180,60,${sp})`;
    ctx.beginPath(); ctx.arc(x - 20, y - 22, 4, 0, TAU); ctx.fill();
  } else {
    // frost obelisk
    ctx.fillStyle = '#2e4a78';
    rr(ctx, x - 22, y + 4, 44, 18, 7); ctx.fill();
    ctx.fillStyle = '#4a7ab8';
    rr(ctx, x - 22, y - 10, 44, 16, 7); ctx.fill();
    const cg = ctx.createLinearGradient(x - 16, y - 58, x + 16, y);
    cg.addColorStop(0, '#e6f8ff');
    cg.addColorStop(0.4, '#7fd6ff');
    cg.addColorStop(1, '#2a5fc4');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 6); ctx.lineTo(x - 10, y - 40); ctx.lineTo(x, y - 62); ctx.lineTo(x + 10, y - 40); ctx.lineTo(x + 16, y - 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,255,.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // glowing orb
    const orb = ctx.createRadialGradient(x, y - 44, 2, x, y - 44, 20);
    orb.addColorStop(0, 'rgba(230,250,255,.95)');
    orb.addColorStop(0.4, 'rgba(110,210,255,.5)');
    orb.addColorStop(1, 'rgba(60,140,255,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(x, y - 44, 20 + Math.sin(t * 4 + x) * 3, 0, TAU); ctx.fill();
    // Snowflakes flying around the ice tower
    if (!ghost) {
      for (let k = 0; k < 3; k++) {
        const a = t * 1.8 + k * 2.1 + x;
        const sx = x + Math.cos(a) * 30, sy = y - 34 + Math.sin(a) * 12;
        ctx.fillStyle = 'rgba(210,245,255,.85)';
        ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, TAU); ctx.fill();
      }
    }
  }
  // The flash of fire in the barrel when fired
  if (!ghost && recoil > 0.45) {
    const fxp = x + Math.cos(angle) * 30, fyp = y - 16 + Math.sin(angle) * 30;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(fxp, fyp, 1, fxp, fyp, 26 * recoil);
    fg.addColorStop(0, `rgba(255,240,180,${0.9 * recoil})`);
    fg.addColorStop(0.5, `rgba(255,150,60,${0.5 * recoil})`);
    fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(fxp, fyp, 26 * recoil, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

interface FloatTxt { x: number; y: number; text: string; color: string; size: number; life: number; max: number; }
interface Boom { x: number; y: number; t: number; max: number; r: number; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('td');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.42, thr: 0.62, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1, x: W / 2, y: H / 2 });

  const g = {
    phase: 'menu' as 'menu' | 'play' | 'done',
    s: null as TDState | null,
    best: store.get<number>('td:best', 0),
    buildType: 'arrow' as TowerType,
    selSpot: -1,
    floats: [] as FloatTxt[],
    booms: [] as Boom[],
    coins: [] as { sx: number; sy: number; ox: number; oy: number; t: number }[],
    banner: '',
    bannerT: 0,
    flash: 0,
    leakT: 0,
    shootSfxT: 0,
    win: false,
    lost: false,
  };

  function startGame() {
    g.s = createGame();
    g.floats = [];
    g.booms = [];
    g.buildType = 'arrow';
    g.selSpot = -1;
    g.banner = 'PLACE TOWERS, THEN START THE WAVE!';
    g.bannerT = 1.8;
    g.flash = 0.5;
    g.win = false;
    g.lost = false;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.1, 'triangle', 0.14);
    sfx.tone(523, 0.14, 'triangle', 0.14, undefined, 0.09);
  }

  function addFloat(x: number, y: number, text: string, color: string, size = 20) {
    g.floats.push({ x, y, text, color, size, life: 0.95, max: 0.95 });
    if (g.floats.length > 20) g.floats.shift();
  }

  // Upgrade the currently selected tower: +50% damage, +12% range, +15% fire speed per level
  function upgradeAt(spot: number) {
    const s = g.s;
    if (!s) return;
    const tw = s.towers.find((x) => x.spot === spot);
    if (!tw) return;
    if (tw.level >= MAX_TOWER_LEVEL) {
      addFloat(tw.x, tw.y - 50, 'Tower is max level!', '#ffd166', 18);
      sfx.tone(180, 0.07, 'square', 0.06);
      return;
    }
    const cost = upgradeTowerCost(tw);
    if (upgradeTower(s, tw.id)) {
      addFloat(tw.x, tw.y - 52, `⬆ LEVEL ${tw.level}!`, '#8affc4', 24);
      parts.burst(tw.x, tw.y, 22, { colors: ['#ffd166', '#8affc4', '#fff'], speed: 240, size: 4.5, life: 0.55 });
      g.flash = Math.max(g.flash, 0.35);
      sfx.tone(660, 0.08, 'triangle', 0.14, 880);
      sfx.tone(990, 0.14, 'triangle', 0.12, 1320, 0.07);
    } else {
      addFloat(tw.x, tw.y - 50, `Missing ${fmt(cost - s.gold)} gold`, '#ff9aa8', 18);
      sfx.tone(180, 0.07, 'square', 0.06);
    }
  }

  function finish(s: TDState, win: boolean) {
    g.phase = 'done';
    g.win = win;
    g.lost = !win;
    const sc = gameScore(s);
    recordScore('td', sc);
    if (sc > g.best) { g.best = sc; store.set('td:best', g.best); }
    if (win) {
      sfx.tone(523, 0.14, 'triangle', 0.18);
      sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
      sfx.tone(784, 0.3, 'triangle', 0.18, undefined, 0.24);
    } else {
      sfx.tone(220, 0.4, 'sawtooth', 0.16, 80);
    }
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    g.bannerT = Math.max(0, g.bannerT - dt);
    g.flash = Math.max(0, g.flash - dt * 2.2);
    g.leakT = Math.max(0, g.leakT - dt * 1.6);
    g.shootSfxT = Math.max(0, g.shootSfxT - dt);
    parts.update(dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.life -= dt;
      f.y -= dt * 42;
      if (f.life <= 0) g.floats.splice(i, 1);
    }
    for (let i = g.booms.length - 1; i >= 0; i--) {
      g.booms[i].t += dt;
      if (g.booms[i].t >= g.booms[i].max) g.booms.splice(i, 1);
    }
    for (let i = g.coins.length - 1; i >= 0; i--) {
      g.coins[i].t += dt;
      if (g.coins[i].t >= 0.8) g.coins.splice(i, 1);
    }

    const s = g.s;
    if (g.phase === 'play' && s) {
      // keyboard: 1-3 select tower, Space starts wave, Esc to menu
      const idxKeys: Record<string, number> = { '1': 0, '2': 1, '3': 2 };
      for (const k of Object.keys(idxKeys)) {
        if (st.pressed.has(k)) g.buildType = TOWER_LIST[idxKeys[k]];
      }
      if (st.pressed.has(' ') && canStartWave(s)) {
        if (startWave(s)) {
          g.banner = `WAVE ${s.wave} START!`;
          g.bannerT = 1.3;
          sfx.tone(300, 0.2, 'sawtooth', 0.14, 480);
        }
      }
      if (st.pressed.has('u') && g.selSpot >= 0) upgradeAt(g.selSpot);
      if (st.pressed.has('Escape')) g.phase = 'menu';

      // clicks
      for (const c of st.clicks) {
        if (inRect(menuBtn, c.x, c.y)) { g.phase = 'menu'; continue; }
        if (inRect(WAVE_BTN, c.x, c.y)) {
          if (canStartWave(s)) {
            if (startWave(s)) {
              g.banner = `WAVE ${s.wave} START!`;
              g.bannerT = 1.3;
              sfx.tone(300, 0.2, 'sawtooth', 0.14, 480);
            }
          } else if (s.waveActive) {
            addFloat(W / 2, 130, 'Wave in progress!', '#ffd166', 22);
          }
          continue;
        }
        let onTowerBtn = false;
        for (let i = 0; i < 3; i++) {
          if (inRect(towerBtn(i), c.x, c.y)) { g.buildType = TOWER_LIST[i]; onTowerBtn = true; sfx.tone(520, 0.05, 'triangle', 0.08); }
        }
        if (onTowerBtn) continue;
        // spot click
        let hit = -1;
        for (let i = 0; i < SPOTS.length; i++) {
          if (Math.hypot(c.x - SPOTS[i].x, c.y - SPOTS[i].y) < 40) { hit = i; break; }
        }
        if (hit >= 0) {
          if (s.occupied[hit] === null) {
            const def = TOWER_DEFS[g.buildType];
            if (buildTower(s, hit, g.buildType)) {
              addFloat(SPOTS[hit].x, SPOTS[hit].y - 46, `${def.icon} ${def.name}`, '#8affc4', 20);
              parts.burst(SPOTS[hit].x, SPOTS[hit].y, 14, { colors: ['#ffd166', '#8affc4', '#fff'], speed: 200, size: 4, life: 0.5 });
              sfx.tone(660, 0.07, 'triangle', 0.12);
              sfx.noise(0.08, 0.08, 500, 1);
            } else {
              addFloat(SPOTS[hit].x, SPOTS[hit].y - 40, `Missing ${fmt(def.cost - s.gold)} gold`, '#ff9aa8', 18);
              sfx.tone(180, 0.07, 'square', 0.06);
            }
          } else if (g.selSpot === hit) {
            // Click again on the currently selected tower to upgrade
            upgradeAt(hit);
          } else {
            g.selSpot = hit;
            sfx.tone(420, 0.04, 'triangle', 0.06);
          }
        }
      }

      step(s, dt);
      for (const ev of drainEvents(s)) {
        if (ev === 'kill') {
          sfx.tone(680, 0.05, 'triangle', 0.07, 900);
        } else if (ev === 'boom') {
          sfx.noise(0.14, 0.14, 260, 0.8);
          cam.shake(0.22);
        } else if (ev === 'leak') {
          g.leakT = 1;
          cam.shake(0.45);
          sfx.tone(150, 0.25, 'sawtooth', 0.16, 80);
          addFloat(W - 120, 580, `-${s.enemies.length ? '' : ''}Lives!`, '#ff6b7a', 24);
        } else if (ev === 'waveStart') {
          g.banner = `WAVE ${s.wave} START!`;
          g.bannerT = 1.3;
        } else if (ev === 'waveClear') {
          const bonus = 30 + s.wave * 8;
          g.banner = `WAVE CLEARED ${s.wave}!  +${bonus} gold`;
          g.bannerT = 1.5;
          g.flash = 0.5;
          addFloat(W / 2, 160, `+${bonus} 🪙`, '#ffd166', 26);
          sfx.tone(660, 0.1, 'triangle', 0.12);
          sfx.tone(880, 0.16, 'triangle', 0.12, undefined, 0.08);
        } else if (ev === 'streak') {
          addFloat(W / 2, 190, `🔥 STREAK x${s.streak}! +20% gold`, '#ffb020', 22);
          sfx.tone(880, 0.07, 'triangle', 0.1, 1100);
        } else if (ev === 'win') {
          finish(s, true);
        } else if (ev === 'lose') {
          finish(s, false);
        }
      }
      // Monster defeat effect: gold coins shoot out and fly to the HUD corner
      if (s.killFx.length) {
        for (const kf of s.killFx) {
          addFloat(kf.x, kf.y - 30, `+${kf.gold} 🪙`, '#ffd166', kf.boss ? 30 : 20);
          const n = kf.boss ? 12 : 5;
          for (let i = 0; i < n; i++) {
            g.coins.push({ sx: kf.x, sy: kf.y, ox: rand(-56, 56), oy: rand(-80, -24), t: -i * 0.04 });
          }
          parts.burst(kf.x, kf.y, kf.boss ? 26 : 10, { colors: ['#ffd166', '#fff3c4', '#ffb020'], speed: kf.boss ? 320 : 200, size: 5, life: 0.55, grav: 260 });
          if (kf.boss) cam.shake(0.3);
        }
        s.killFx.length = 0;
      }
      // boom visuals from shots (approx: particle bursts where enemies get hit)
      for (const sh of s.shots) {
        if (sh.splash > 0 && g.shootSfxT <= 0 && sh.life > 2) {
          g.booms.push({ x: sh.x, y: sh.y, t: 0, max: 0.28, r: sh.splash });
          parts.burst(sh.x, sh.y, 10, { colors: ['#ffb020', '#ff6a3d', '#fff'], speed: 220, size: 5, life: 0.4 });
          g.shootSfxT = 0.08;
        }
      }
    } else if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(PLAY_BTN, c.x, c.y)) startGame();
    } else if (g.phase === 'done' && s) {
      for (const c of st.clicks) {
        if (inRect(AGAIN_BTN, c.x, c.y)) startGame();
        else if (inRect(MENU_BTN, c.x, c.y)) g.phase = 'menu';
      }
    }

    // ───────── draw ─────────
    if (!BG) BG = buildBg();
    ctx.save();
    ctx.translate(cam.shakeX, cam.shakeY);
    ctx.drawImage(BG, 0, 0);
    drawAmbient(ctx, t);
    motes(ctx, W, H, t, { colors: ['#ffe27a', '#9fe8ff', '#c9ffd8'], n: 24, seed: 33, rise: 8 });

    if (g.phase === 'menu' || !s) {
      drawMenu(ctx, t, st.ptr.x, st.ptr.y);
    } else {
      // build spots
      for (let i = 0; i < SPOTS.length; i++) {
        const p = SPOTS[i];
        const occupied = s.occupied[i] !== null;
        if (!occupied) {
          const hov = Math.hypot(st.ptr.x - p.x, st.ptr.y - p.y) < 42 && g.phase === 'play';
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,.28)';
          ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 14, 32, 12, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = hov ? '#6a7690' : '#4a5468';
          rr(ctx, p.x - 30, p.y - 2, 60, 18, 9); ctx.fill();
          ctx.fillStyle = hov ? '#aab6d0' : '#808ca8';
          rr(ctx, p.x - 30, p.y - 12, 60, 18, 9); ctx.fill();
          ctx.strokeStyle = 'rgba(20,24,40,.6)';
          ctx.lineWidth = 2;
          ctx.stroke();
          // rune
          ctx.strokeStyle = `rgba(255,210,100,${hov ? 0.9 : 0.5 + 0.2 * Math.sin(t * 3 + i)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(p.x, p.y - 3, 9, 0, TAU); ctx.stroke();
          ctx.fillStyle = hov ? '#fff' : 'rgba(255,255,255,.7)';
          ctx.font = `900 15px 'Be Vietnam Pro', system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('+', p.x, p.y - 2);
          ctx.restore();
          if (hov && g.phase === 'play') {
            // range preview + ghost tower
            const def = TOWER_DEFS[g.buildType];
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,.08)';
            ctx.strokeStyle = 'rgba(255,255,255,.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([10, 8]);
            ctx.beginPath(); ctx.arc(p.x, p.y, def.range, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            drawTower(ctx, g.buildType, p.x, p.y, -0.6, 0, t, true);
          }
        } else {
          // occupied ring under tower
          ctx.fillStyle = 'rgba(0,0,0,.2)';
          ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 14, 32, 12, 0, 0, TAU); ctx.fill();
        }
      }

      // towers
      for (const tw of s.towers) {
        if (g.selSpot === tw.spot) {
          const def = towerStats(tw);
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,.08)';
          ctx.strokeStyle = 'rgba(255,220,120,.7)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.arc(tw.x, tw.y, def.range, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        drawTower(ctx, tw.type, tw.x, tw.y, tw.angle, tw.recoil, t);
        // tower level: yellow dot on top
        for (let lv = 0; lv < tw.level; lv++) {
          const px = tw.x - (tw.level - 1) * 8 + lv * 16;
          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = 'rgba(60,30,0,.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, tw.y - 64, 5, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }

      // enemies (sorted by y for 2.5D)
      const ens = s.enemies.slice().sort((a, b) => posAt(a.s).y - posAt(b.s).y);
      for (const e of ens) {
        const p = posAt(e.s);
        drawEnemy(ctx, e, p, t);
        // HP bar above all
        const w = e.kind === 'boss' ? 56 : e.kind === 'tank' ? 44 : 32;
        const by = p.y - (e.kind === 'boss' ? 62 : e.kind === 'tank' ? 48 : 36);
        ctx.fillStyle = 'rgba(8,10,26,.78)';
        rr(ctx, p.x - w / 2, by, w, 7, 3.5); ctx.fill();
        const ratio = clamp(e.hp / e.maxHp, 0, 1);
        ctx.fillStyle = ratio > 0.5 ? '#6affd6' : ratio > 0.25 ? '#ffd166' : '#ff5a6a';
        rr(ctx, p.x - w / 2 + 1, by + 1, Math.max(2, (w - 2) * ratio), 5, 2.5); ctx.fill();
      }

      // shots
      for (const sh of s.shots) {
        if (sh.type === 'cannon') {
          ctx.fillStyle = '#1c1e2a';
          ctx.beginPath(); ctx.arc(sh.x, sh.y, 8, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,180,60,.9)';
          ctx.beginPath(); ctx.arc(sh.x - Math.cos(sh.target ? 0 : 0) * 0 + 4, sh.y - 6, 3.5, 0, TAU); ctx.fill();
        } else if (sh.type === 'frost') {
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(Math.atan2(sh.ty - sh.y, sh.tx - sh.x));
          ctx.fillStyle = '#bff0ff';
          ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, 6); ctx.lineTo(-3, 0); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(Math.atan2(sh.ty - sh.y, sh.tx - sh.x));
          ctx.strokeStyle = '#ffe9a8';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(8, 0); ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, 4); ctx.lineTo(4, -4); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }

      // explosions
      for (const b of g.booms) {
        const k = b.t / b.max;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grd = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * (0.4 + k * 0.8));
        grd.addColorStop(0, `rgba(255,240,190,${(1 - k) * 0.9})`);
        grd.addColorStop(0.5, `rgba(255,150,60,${(1 - k) * 0.5})`);
        grd.addColorStop(1, 'rgba(255,100,40,0)');
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (0.4 + k * 0.8), 0, TAU); ctx.fill();
        ctx.restore();
      }

      parts.draw(ctx);

      // Gold coins fly back to HUD
      for (const c of g.coins) {
        if (c.t < 0) continue;
        const k = clamp(c.t / 0.8, 0, 1);
        const e = k * k * (3 - 2 * k);
        const cx = c.sx + c.ox, cy = c.sy + c.oy;
        const x = (1 - e) * (1 - e) * c.sx + 2 * (1 - e) * e * cx + e * e * 104;
        const y = (1 - e) * (1 - e) * c.sy + 2 * (1 - e) * e * cy + e * e * 44;
        const r = 9 * (1 - e * 0.45);
        ctx.save();
        ctx.globalAlpha = clamp((1 - k) * 3, 0, 1);
        const sq = 0.45 + 0.55 * Math.abs(Math.cos(t * 12 + c.ox));
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.ellipse(x, y, r * sq, r, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.ellipse(x - r * 0.25 * sq, y - r * 0.3, r * 0.28 * sq, r * 0.28, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }

      // floating texts
      for (const f of g.floats) {
        const k = f.life / f.max;
        ctx.save();
        ctx.globalAlpha = clamp(k * 1.6, 0, 1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${f.size}px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(10,10,24,.85)';
        ctx.lineJoin = 'round';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      drawHud(ctx, t, s, st.ptr.x, st.ptr.y);
      if (g.bannerT > 0 && g.phase === 'play') {
        ctx.save();
        ctx.globalAlpha = clamp(g.bannerT / 0.4, 0, 1);
        glowText(ctx, g.banner, W / 2, 138, { size: 40, color: '#ffe27a', glow: '#ffb020', blur: 22 });
        ctx.restore();
      }
      if (g.phase === 'done') drawDone(ctx, t, s, st.ptr.x, st.ptr.y);
    }
    ctx.restore();

    // leak red vignette
    if (g.leakT > 0) {
      ctx.save();
      ctx.globalAlpha = g.leakT * 0.55;
      const lv = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.78);
      lv.addColorStop(0, 'rgba(255,40,60,0)');
      lv.addColorStop(1, 'rgba(255,40,60,.9)');
      ctx.fillStyle = lv;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    vignette(ctx, W, H, 0.4);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, { bloom: 0.42 + g.flash * 0.3, chroma: 0.2 + g.leakT * 0.2, flash: g.flash * 0.08, glitch: 0 });
    st.endFrame();
  });

  function drawHud(ctx: Ctx, t: number, s: TDState, px: number, py: number) {
    // top bar backdrop
    ctx.fillStyle = 'rgba(8,10,24,.86)';
    ctx.fillRect(0, 0, W, TOP - 6);
    ctx.fillStyle = 'rgba(160,180,255,.25)';
    ctx.fillRect(0, TOP - 7, W, 2);

    // lives + gold
    glass(ctx, 16, 14, 250, 58, 16, { top: 'rgba(70,24,34,.9)', fill: 'rgba(24,10,16,.9)', bottom: 'rgba(10,6,10,.95)', border: 'rgba(255,140,150,.45)', shadow: 10 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = s.lives <= 5 ? '#ff6b7a' : '#fff';
    ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`❤ ${s.lives}`, 34, 44);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`🪙 ${fmt(s.gold)}`, 118, 44);

    // wave label + score center
    glass(ctx, W / 2 - 190, 14, 380, 58, 16, { sheen: t * 0.3 });
    drawAnimePortrait(ctx, WARDEN, W / 2 - 160, 44, 46, {});
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `900 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(waveLabel(s), W / 2 - 128, 36);
    ctx.fillStyle = '#b9c4e8';
    ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Defeat ${s.kills} kills · Leaked ${s.leaked} · Score ${fmt(gameScore(s))}`, W / 2 - 128, 58);

    // menu button
    drawButton(ctx, menuBtn, '🏠 Menu', { hover: inRect(menuBtn, px, py), size: 16, color: ['#2a3358', '#4a5a9c'] });

    // bottom bar
    ctx.fillStyle = 'rgba(8,10,24,.9)';
    ctx.fillRect(0, BOT, W, H - BOT);
    ctx.fillStyle = 'rgba(160,180,255,.22)';
    ctx.fillRect(0, BOT, W, 2);
    for (let i = 0; i < 3; i++) {
      const type = TOWER_LIST[i];
      const def = TOWER_DEFS[type];
      const r = towerBtn(i);
      const active = g.buildType === type;
      const afford = s.gold >= def.cost;
      const hov = inRect(r, px, py);
      ctx.save();
      glass(ctx, r.x, r.y, r.w, r.h, 16, {
        top: active ? 'rgba(70,96,40,.95)' : 'rgba(30,36,70,.92)',
        fill: active ? 'rgba(22,32,14,.94)' : 'rgba(12,14,32,.92)',
        bottom: 'rgba(6,8,18,.96)',
        border: active ? 'rgba(180,255,130,.85)' : hov ? 'rgba(200,210,255,.7)' : 'rgba(130,150,230,.35)',
        glow: active ? 'rgba(140,255,120,.3)' : undefined,
        shadow: active ? 20 : 10,
      });
      ctx.globalAlpha = afford ? 1 : 0.55;
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      rr(ctx, r.x + 10, r.y + 10, 24, 24, 7); ctx.fill();
      ctx.fillStyle = '#e8e8ff';
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), r.x + 22, r.y + 22);
      ctx.font = `30px system-ui, sans-serif`;
      ctx.fillText(def.icon, r.x + 56, r.y + 28);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(def.name, r.x + 86, r.y + 30);
      ctx.fillStyle = '#c9d4f5';
      ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      const sub = type === 'arrow' ? `Damage ${def.dmg} · Range ${def.range}` : type === 'cannon' ? `Splash ${def.splash} · Damage ${def.dmg}` : `Slow ${Math.round(def.slow * 100)}% · Damage ${def.dmg}`;
      ctx.fillText(sub, r.x + 14, r.y + 54);
      ctx.fillStyle = afford ? '#ffd166' : '#ff9aa8';
      ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🪙 ${fmt(def.cost)}`, r.x + 14, r.y + 72);
      ctx.textAlign = 'right';
      ctx.fillStyle = active ? '#b9ff8a' : '#8a94c8';
      ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(active ? 'SELECTED' : 'CLICK TO SELECT', r.x + r.w - 14, r.y + 72);
      ctx.restore();
    }
    // wave button
    const ready = canStartWave(s);
    drawButton(ctx, WAVE_BTN, ready ? (s.wave === 0 ? '▶  Start wave 1' : `▶  Wave ${s.wave + 1}`) : s.waveActive ? `⚔  Fighting wave ${s.wave}` : '✓ Xong', {
      hover: inRect(WAVE_BTN, px, py), size: 19, disabled: !ready, color: ['#c2541e', '#ff8a3d'],
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space: start wave', WAVE_BTN.x + WAVE_BTN.w / 2, H - 10);
  }

  function drawMenu(ctx: Ctx, t: number, px: number, py: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,8,.46)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 430, 54, 860, 612, 28, {
      top: 'rgba(38,86,52,.93)', fill: 'rgba(12,20,14,.92)', bottom: 'rgba(6,10,8,.97)',
      border: 'rgba(180,255,150,.5)', glow: 'rgba(120,220,110,.28)', sheen: t, shadow: 46,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 102, 0, 170);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#ffe27a');
    tg.addColorStop(1, '#ff9a3d');
    ctx.save();
    ctx.shadowColor = 'rgba(255,170,60,.8)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = tg;
    ctx.font = `900 58px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🏰 TOWER DEFENSE', W / 2, 152);
    ctx.restore();
    ctx.fillStyle = '#c9ffd8';
    ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`TOWER DEFENSE · ${WAVES} WAVES · ${LIVES} LIVES`, W / 2, 190);
    ctx.fillStyle = '#e8f5ec';
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Monsters follow the trail to the gate. Press 1 2 3 to pick a tower, then click a stone pad to build.', W / 2, 226);
    ctx.fillText('Press Space or the “Start wave“ button to call monsters. Kills give gold, and clearing a wave gives a bonus.', W / 2, 252);

    // showcase
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    rr(ctx, W / 2 - 360, 282, 720, 176, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(180,255,160,.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawAnimeChar(ctx, WARDEN, W / 2 - 220, 452, 148, { pose: 'attack', facing: 'right', t, cache: false });
    drawTower(ctx, 'arrow', W / 2 - 70, 440, -0.5, 0, t);
    drawTower(ctx, 'cannon', W / 2 + 30, 440, -0.7, 0, t);
    drawTower(ctx, 'frost', W / 2 + 128, 444, 0, 0, t);
    drawEnemy(ctx, { id: 1, kind: 'boss', hp: 60, maxHp: 100, speed: 0, s: 0, slowT: 0, slow: 0, reward: 0, leak: 0, hitT: 0 }, { x: W / 2 + 268, y: 420 }, t);
    drawEnemy(ctx, { id: 2, kind: 'slime', hp: 10, maxHp: 20, speed: 0, s: 0, slowT: 0, slow: 0, reward: 0, leak: 0, hitT: 0 }, { x: W / 2 + 200, y: 452 }, t);

    drawButton(ctx, PLAY_BTN, '▶  Start defense', { hover: inRect(PLAY_BTN, px, py), size: 24, color: ['#2a7a3e', '#4fc46a'] });
    ctx.fillStyle = 'rgba(255,255,255,.46)';
    ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Your best: ${fmt(g.best)} points`, W / 2, 606);
    ctx.restore();
  }

  function drawDone(ctx: Ctx, t: number, s: TDState, px: number, py: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,6,.66)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 340, 140, 680, 480, 28, {
      top: g.win ? 'rgba(84,66,20,.93)' : 'rgba(86,24,34,.93)',
      fill: 'rgba(14,12,14,.93)', bottom: 'rgba(6,6,8,.97)',
      border: g.win ? 'rgba(255,214,110,.75)' : 'rgba(255,130,140,.65)',
      glow: g.win ? 'rgba(255,200,90,.36)' : 'rgba(255,80,100,.3)', shadow: 44,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, g.win ? '🏆 VICTORY!' : '💀 DEFEAT!', W / 2, 216, {
      size: 52, color: g.win ? '#ffd166' : '#ffb3b8', glow: g.win ? '#ffb020' : '#ff4d5a', blur: 26,
    });
    drawAnimePortrait(ctx, WARDEN, W / 2 - 264, 300, 86, {});
    drawAnimeChar(ctx, WARDEN, W / 2 + 262, 356, 132, { pose: g.win ? 'attack' : 'hurt', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff';
    ctx.font = `900 46px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${fmt(gameScore(s))} points`, W / 2, 300);
    ctx.fillStyle = '#e8dcc0';
    ctx.font = `700 17.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Reached wave ${s.wave}/${WAVES} · Kills ${s.kills} enemies · Left: ${s.lives} lives lost`, W / 2, 342);
    ctx.fillStyle = '#c9b99a';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Gold left ${fmt(s.gold)} · Best ${fmt(g.best)}`, W / 2, 372);
    drawButton(ctx, AGAIN_BTN, '🔄  Play again', { hover: inRect(AGAIN_BTN, px, py), size: 21, color: ['#2a7a3e', '#4fc46a'] });
    drawButton(ctx, MENU_BTN, '🏠  Main menu', { hover: inRect(MENU_BTN, px, py), size: 17, color: ['#3a4160', '#565f86'] });
    ctx.restore();
  }

  return () => { stop(); fx.dispose(); st.destroy(); };
}

void rand;
