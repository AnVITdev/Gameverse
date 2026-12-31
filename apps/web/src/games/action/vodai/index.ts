// Vo Dai — 1v1 fighting with 2D character images (14 fighters, 5 poses), punches / kicks / blocks / jumps / unique moves.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, drawPauseOverlay, fmt, easeOutCubic,
} from '../../../engine/core';
import { glass, glowText, motes, vignette } from '../../../engine/fx';
import { MAIN_CAST, getMainSheet, type MainPose } from '../../../characters/mainCast';
import { drawSpriteFrame, type SpriteSheet } from '../../../engine/spriteSheet';
import {
  FIGHTERS, DIFFICULTIES, ATTACKS, GROUND_Y, ARENA_LEFT, ARENA_RIGHT, MAX_HP, MAX_ENERGY, MAX_ENERGY2, FINISHER_HP,
  newMatch, stepMatch, aiInput, NO_INPUT, diffDef,
  type MatchState, type PadInput, type Fighter, type FightEvent, type Difficulty, type Projectile,
} from './logic';

const W = 1280, H = 720;
const FRAME_W = 384, FRAME_H = 512;
const POSE_FRAME: Record<MainPose, number> = { idle: 0, run: 1, attack: 2, jump: 3, hurt: 4 };
const FIGHTER_SIZE = 336;

type Phase = 'menu' | 'loading' | 'play' | 'over';

interface FloatText { text: string; x: number; y: number; t: number; color: string; size: number; }

const DIFF_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'asia'];

type ArenaId = 'sunset' | 'temple' | 'beach' | 'snow';

interface ArenaMeta {
  id: ArenaId;
  name: string;
  temp: string;
  tint: string;
  mote: string[];
  ring: string;
  stripe: string;
  buttonColor: [string, string];
}

const ARENAS: ArenaMeta[] = [
  { id: 'sunset', name: 'Sunset Temple', temp: 'Warm', tint: 'rgba(6,8,24,.5)', mote: ['#ffd166', '#ff8a6a', '#8fc8ff'], ring: 'rgba(255,190,110,.22)', stripe: 'rgba(255,210,140,.35)', buttonColor: ['#b8481f', '#ff9a3c'] },
  { id: 'temple', name: 'Night Pagoda', temp: 'Cold', tint: 'rgba(6,10,30,.55)', mote: ['#9fe8ff', '#b06aff', '#c9d2ff'], ring: 'rgba(120,170,255,.22)', stripe: 'rgba(140,180,255,.35)', buttonColor: ['#2b3a8a', '#4a63e8'] },
  { id: 'beach', name: 'Sea Island', temp: 'Hot', tint: 'rgba(8,20,30,.45)', mote: ['#ffe27a', '#4de2ff', '#ff8a6a'], ring: 'rgba(255,200,120,.22)', stripe: 'rgba(255,220,160,.35)', buttonColor: ['#1f7a52', '#2fae74'] },
  { id: 'snow', name: 'Snow Mountain', temp: 'Freezing', tint: 'rgba(8,14,34,.55)', mote: ['#ffffff', '#9fe8ff', '#c9d2ff'], ring: 'rgba(180,220,255,.22)', stripe: 'rgba(200,225,255,.35)', buttonColor: ['#3a1a6a', '#8a3ae0'] },
];

function arenaDef(id: string): ArenaMeta {
  return ARENAS.find((a) => a.id === id) || ARENAS[0];
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('vodai');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  // Vo Dai draws its own cluster of touch buttons on the canvas; remove the engine’s shared DOM d-pad to avoid overlapping buttons.
  st.wrap.querySelector('.g-pad')?.remove();
  const parts = new Particles();
  const coarse = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  const g = {
    phase: 'menu' as Phase,
    pickA: 'main-01',
    pickB: 'main-05',
    difficulty: store.get<Difficulty>('vodai:diff', 'normal'),
    mode: store.get<'ai' | 'pvp'>('vodai:mode', 'ai'),
    arena: arenaDef(store.get<string>('vodai:arena', 'sunset')).id as ArenaId,
    match: null as MatchState | null,
    paused: false,
    best: store.get<number>('vodai:best', 0),
    wins: store.get<number>('vodai:wins', 0),
    newBest: false,
    score: 0,
    overT: 0,
    shake: 0,
    hitstop: 0,
    flash: 0,
    banner: { text: '', sub: '', t: 0, max: 0, color: '#ffe27a' },
    floats: [] as FloatText[],
    combo: [0, 0] as [number, number],
    comboT: [0, 0] as [number, number],
    loadT: 0,
    prevP1: { ...NO_INPUT } as PadInput,
    prevP2: { ...NO_INPUT } as PadInput,
    pad: { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false, throw: false, dash: false } as PadInput,
  };

  // ---------- Menu layout ----------
  const panelL: Rect = { x: 54, y: 126, w: 456, h: 430 };
  const panelR: Rect = { x: 770, y: 126, w: 456, h: 430 };
  const cardRect = (side: 0 | 1, i: number): Rect => {
    const c = i % 7, r = Math.floor(i / 7);
    const sx = side === 0 ? 68 : 784;
    return { x: sx + c * 62, y: 192 + r * 86, w: 56, h: 76 };
  };
  const modeAiBtn: Rect = { x: 56, y: 570, w: 310, h: 46 };
  const modePvpBtn: Rect = { x: 378, y: 570, w: 310, h: 46 };
  const diffBtn = (i: number): Rect => ({ x: 146 + i * 130, y: 630, w: 120, h: 44 });
  const arenaBtn = (i: number): Rect => ({ x: 516 + (i % 2) * 126, y: 466 + Math.floor(i / 2) * 46, w: 120, h: 38 });
  const startBtn: Rect = { x: 908, y: 574, w: 318, h: 72 };
  const againBtn: Rect = { x: W / 2 - 250, y: 512, w: 230, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 230, h: 58 };

  // ---------- In-game touch button ----------
  // Touch button cluster: 2 lower corners, ≥ 16px apart so they don’t overlap and are easy to press with your thumb.
  const touchBtn = {
    left: { x: 16, y: 624, w: 76, h: 76 },
    right: { x: 184, y: 624, w: 76, h: 76 },
    jump: { x: 100, y: 540, w: 76, h: 72 },
    block: { x: 100, y: 624, w: 76, h: 76 },
    punch: { x: 944, y: 622, w: 96, h: 88 },
    kick: { x: 1052, y: 596, w: 100, h: 92 },
    special: { x: 1164, y: 552, w: 104, h: 104 },
    throw: { x: 1058, y: 484, w: 92, h: 80 },
    dash: { x: 946, y: 516, w: 96, h: 80 },
  } as const;

  function sheetOf(id: string): SpriteSheet | null {
    return getMainSheet(id);
  }

  // The stadium background is painted entirely on canvas: afternoon sky, sun, temple roof, columns and wooden floor.
  function drawSunsetBg(t: number, dim = 0) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#120a26');
    sky.addColorStop(0.32, '#4a2048');
    sky.addColorStop(0.55, '#a8452e');
    sky.addColorStop(0.72, '#e89a4a');
    sky.addColorStop(1, '#1a0c12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun
    const sx = W / 2, sy = 330 + Math.sin(t * 0.2) * 3;
    ctx.save();
    ctx.shadowColor = 'rgba(255,150,60,.8)';
    ctx.shadowBlur = 90;
    const sun = ctx.createRadialGradient(sx - 30, sy - 30, 10, sx, sy, 176);
    sun.addColorStop(0, '#fff6cf');
    sun.addColorStop(0.45, '#ffc25a');
    sun.addColorStop(1, '#e0562e');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 170, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Cloud strip
    for (let i = 0; i < 5; i++) {
      const cy = 250 + i * 34;
      const off = ((t * (6 + i * 2) + i * 260) % (W + 400)) - 200;
      ctx.fillStyle = `rgba(255,190,120,${0.08 - i * 0.01})`;
      ctx.beginPath();
      ctx.ellipse(off, cy, 240, 14, 0, 0, TAU);
      ctx.fill();
    }
    // The temple roof is far away
    ctx.fillStyle = 'rgba(24,12,26,.85)';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 360, 420);
    ctx.quadraticCurveTo(W / 2 - 220, 360, W / 2 - 150, 340);
    ctx.lineTo(W / 2 + 150, 340);
    ctx.quadraticCurveTo(W / 2 + 220, 360, W / 2 + 360, 420);
    ctx.lineTo(W / 2 + 300, 420);
    ctx.lineTo(W / 2 + 250, 402);
    ctx.lineTo(W / 2 - 250, 402);
    ctx.lineTo(W / 2 - 300, 420);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(W / 2 - 230, 404, 22, 80);
    ctx.fillRect(W / 2 + 208, 404, 22, 80);
    // Tie on both sides
    for (const px of [64, W - 112]) {
      const pg = ctx.createLinearGradient(px, 0, px + 48, 0);
      pg.addColorStop(0, '#1a0c14');
      pg.addColorStop(0.5, '#5a2434');
      pg.addColorStop(1, '#1a0c14');
      ctx.fillStyle = pg;
      ctx.fillRect(px, 150, 48, 370);
      ctx.fillStyle = '#2a1420';
      ctx.fillRect(px - 10, 140, 68, 22);
      ctx.fillRect(px - 8, 500, 64, 22);
      // Lantern
      const lx = px + 24;
      const glow = ctx.createRadialGradient(lx, 236, 4, lx, 236, 120);
      glow.addColorStop(0, `rgba(255,180,80,${0.55 + 0.15 * Math.sin(t * 8 + px)})`);
      glow.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 120, 116, 240, 240);
      ctx.fillStyle = '#ffb347';
      rr(ctx, lx - 13, 216, 26, 40, 10);
      ctx.fill();
      ctx.strokeStyle = '#7a2a10';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // Horizontal beam
    ctx.fillStyle = '#1c0d16';
    ctx.fillRect(0, 150, W, 26);
    // Steps
    ctx.fillStyle = '#241218';
    ctx.fillRect(0, 500, W, 30);
    // Arena
    const fl = ctx.createLinearGradient(0, 520, 0, H);
    fl.addColorStop(0, '#7a4a2a');
    fl.addColorStop(0.25, '#54301c');
    fl.addColorStop(1, '#160c0c');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 520, W, H - 520);
    // Wood grain
    ctx.strokeStyle = 'rgba(20,10,8,.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = 534 + i * 22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y + Math.sin(i * 1.7) * 4);
      ctx.stroke();
    }
    // Sunlight streaks on the floor
    const sheen = ctx.createRadialGradient(W / 2, 560, 30, W / 2, 560, 560);
    sheen.addColorStop(0, 'rgba(255,200,120,.28)');
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 520, W, 200);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 820);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4,3,10,.72)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    if (dim > 0) {
      ctx.fillStyle = `rgba(5,7,18,${dim})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Night Pagoda — cold, purple blue, moon and green lanterns.
  function drawTempleBg(t: number, dim = 0) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#05081a');
    sky.addColorStop(0.4, '#121a3a');
    sky.addColorStop(0.7, '#1a2450');
    sky.addColorStop(1, '#0a0e20');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sao
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) {
      const x = (i * 137 + 43) % W;
      const y = (i * 97 + 17) % 360;
      const a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 1.3 + i));
      ctx.globalAlpha = a * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, (i % 3) + 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon
    const mx = W * 0.78, my = 150;
    ctx.save();
    ctx.shadowColor = 'rgba(180,210,255,.8)';
    ctx.shadowBlur = 60;
    const moon = ctx.createRadialGradient(mx - 10, my - 10, 8, mx, my, 62);
    moon.addColorStop(0, '#f0f6ff');
    moon.addColorStop(0.7, '#b8cfff');
    moon.addColorStop(1, 'rgba(120,160,220,0)');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(mx, my, 62, 0, TAU);
    ctx.fill();
    ctx.restore();
    // The temple roof is far away
    ctx.fillStyle = 'rgba(8,12,30,.9)';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 420, 430);
    ctx.quadraticCurveTo(W / 2 - 260, 350, W / 2 - 160, 330);
    ctx.lineTo(W / 2 + 160, 330);
    ctx.quadraticCurveTo(W / 2 + 260, 350, W / 2 + 420, 430);
    ctx.lineTo(W / 2 + 360, 430);
    ctx.lineTo(W / 2 + 280, 405);
    ctx.lineTo(W / 2 - 280, 405);
    ctx.lineTo(W / 2 - 360, 430);
    ctx.closePath();
    ctx.fill();
    // Tie on both sides
    for (const px of [56, W - 104]) {
      const pg = ctx.createLinearGradient(px, 0, px + 48, 0);
      pg.addColorStop(0, '#0e1228');
      pg.addColorStop(0.5, '#3a4470');
      pg.addColorStop(1, '#0e1228');
      ctx.fillStyle = pg;
      ctx.fillRect(px, 140, 48, 380);
      ctx.fillStyle = '#1a2040';
      ctx.fillRect(px - 10, 132, 68, 18);
      ctx.fillRect(px - 8, 500, 64, 20);
      // Green lantern
      const lx = px + 24;
      const glow = ctx.createRadialGradient(lx, 220, 4, lx, 220, 110);
      glow.addColorStop(0, `rgba(140,190,255,${0.45 + 0.12 * Math.sin(t * 7 + px)})`);
      glow.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 110, 110, 220, 220);
      ctx.fillStyle = '#9fd8ff';
      rr(ctx, lx - 13, 200, 26, 40, 10);
      ctx.fill();
      ctx.strokeStyle = '#2a4a8a';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#0e1228';
    ctx.fillRect(0, 150, W, 22);
    ctx.fillStyle = '#141a34';
    ctx.fillRect(0, 500, W, 30);
    // Stone floor
    const fl = ctx.createLinearGradient(0, 520, 0, H);
    fl.addColorStop(0, '#2a3050');
    fl.addColorStop(0.3, '#1a2040');
    fl.addColorStop(1, '#080c1c');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 520, W, H - 520);
    ctx.strokeStyle = 'rgba(80,100,160,.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const y = 530 + i * 18;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Moon streaks on the floor
    const sheen = ctx.createRadialGradient(W * 0.78, 560, 30, W * 0.78, 560, 500);
    sheen.addColorStop(0, 'rgba(180,210,255,.18)');
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 520, W, 200);
    // Light mist
    ctx.fillStyle = 'rgba(180,200,255,.05)';
    for (let i = 0; i < 4; i++) {
      const cy = 470 + i * 20;
      const off = ((t * 8 + i * 200) % (W + 300)) - 150;
      ctx.beginPath();
      ctx.ellipse(off, cy, 260, 12, 0, 0, TAU);
      ctx.fill();
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 820);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2,4,14,.78)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    if (dim > 0) { ctx.fillStyle = `rgba(5,7,18,${dim})`; ctx.fillRect(0, 0, W, H); }
  }

  // Sea Island — hot, orange sky, sea and palm trees.
  function drawBeachBg(t: number, dim = 0) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a6fa8');
    sky.addColorStop(0.35, '#5bb7e8');
    sky.addColorStop(0.6, '#ffb36b');
    sky.addColorStop(0.78, '#ff7a4a');
    sky.addColorStop(1, '#3a1a0c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun
    const sx = W * 0.28, sy = 260;
    ctx.save();
    ctx.shadowColor = 'rgba(255,200,80,.9)';
    ctx.shadowBlur = 100;
    const sun = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
    sun.addColorStop(0, '#fff6cf');
    sun.addColorStop(0.5, '#ffc25a');
    sun.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 150, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Far sea (horizontal strip)
    ctx.fillStyle = 'rgba(20,90,140,.55)';
    ctx.fillRect(0, 360, W, 160);
    // Wave
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 370 + i * 22;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const yy = y + Math.sin((x + t * 40 + i * 60) / 60) * 4;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // Brush on the left
    ctx.fillStyle = '#1a3a22';
    ctx.fillRect(60, 300, 14, 230);
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(67, 290);
      ctx.rotate(-1.4 + i * 0.4 + Math.sin(t * 0.6 + i) * 0.05);
      ctx.beginPath();
      ctx.ellipse(60, 0, 70, 14, 0, 0, TAU);
      ctx.fillStyle = '#2a6a3a';
      ctx.fill();
      ctx.restore();
    }
    // Palm on the right
    ctx.fillStyle = '#1a3a22';
    ctx.fillRect(W - 74, 280, 14, 250);
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(W - 67, 270);
      ctx.rotate(1.4 - i * 0.4 + Math.sin(t * 0.7 + i) * 0.05);
      ctx.beginPath();
      ctx.ellipse(-60, 0, 70, 14, 0, 0, TAU);
      ctx.fillStyle = '#2a6a3a';
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#141a14';
    ctx.fillRect(0, 500, W, 30);
    // Sand floor
    const fl = ctx.createLinearGradient(0, 520, 0, H);
    fl.addColorStop(0, '#e8c880');
    fl.addColorStop(0.25, '#c9a060');
    fl.addColorStop(1, '#6a4820');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 520, W, H - 520);
    ctx.strokeStyle = 'rgba(120,90,40,.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const y = 532 + i * 20;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y + Math.sin(i * 1.7) * 3);
      ctx.stroke();
    }
    const sheen = ctx.createRadialGradient(W / 2, 540, 40, W / 2, 540, 520);
    sheen.addColorStop(0, 'rgba(255,230,150,.22)');
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 520, W, 200);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 820);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(10,6,4,.62)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    if (dim > 0) { ctx.fillStyle = `rgba(5,7,18,${dim})`; ctx.fillRect(0, 0, W, H); }
  }

  // Snow Mountain — very cold, blue-white, snowing.
  function drawSnowBg(t: number, dim = 0) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#b8d8f0');
    sky.addColorStop(0.4, '#dceaf5');
    sky.addColorStop(0.7, '#eaf2fa');
    sky.addColorStop(1, '#c8d8ea');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Far away mountains
    ctx.fillStyle = '#9ab8d8';
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(200, 260);
    ctx.lineTo(420, 340);
    ctx.lineTo(640, 220);
    ctx.lineTo(860, 320);
    ctx.lineTo(1080, 250);
    ctx.lineTo(W, 380);
    ctx.lineTo(W, 440);
    ctx.lineTo(0, 440);
    ctx.closePath();
    ctx.fill();
    // Snow on top
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(150, 300);
    ctx.lineTo(200, 260);
    ctx.lineTo(250, 300);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(590, 260);
    ctx.lineTo(640, 220);
    ctx.lineTo(690, 260);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(1030, 290);
    ctx.lineTo(1080, 250);
    ctx.lineTo(1130, 290);
    ctx.closePath();
    ctx.fill();
    // Pine trees on both sides
    for (const base of [80, W - 120]) {
      for (let k = 0; k < 3; k++) {
        const cx = base + (k - 1) * 18;
        const cy = 470 - k * 8;
        ctx.fillStyle = '#1e3a2a';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 60);
        ctx.lineTo(cx - 26, cy);
        ctx.lineTo(cx + 26, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2a5a3a';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 40);
        ctx.lineTo(cx - 20, cy + 20);
        ctx.lineTo(cx + 20, cy + 20);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = '#1a2030';
    ctx.fillRect(0, 500, W, 30);
    // Ice/snow floor
    const fl = ctx.createLinearGradient(0, 520, 0, H);
    fl.addColorStop(0, '#eaf2fa');
    fl.addColorStop(0.25, '#c8d8ea');
    fl.addColorStop(1, '#7a90b0');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 520, W, H - 520);
    // Twinkle
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 131 + 29) % W;
      const y = 525 + (i * 47) % (H - 525 - 8);
      ctx.beginPath();
      ctx.arc(x, y, (i % 2) + 0.6, 0, TAU);
      ctx.fill();
    }
    // Snow
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 73 + t * 30) % W;
      const y = ((i * 137 + t * 60 * (0.5 + (i % 3) * 0.2)) % (H + 40)) - 20;
      ctx.beginPath();
      ctx.arc(x, y, (i % 3) + 0.8, 0, TAU);
      ctx.fill();
    }
    const sheen = ctx.createRadialGradient(W / 2, 540, 40, W / 2, 540, 520);
    sheen.addColorStop(0, 'rgba(200,225,255,.28)');
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 520, W, 200);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 820);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(6,10,24,.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    if (dim > 0) { ctx.fillStyle = `rgba(5,7,18,${dim})`; ctx.fillRect(0, 0, W, H); }
  }

  // Dispatcher selects the background according to the currently selected field.
  function drawArenaBg(t: number, dim = 0) {
    const id = g.arena;
    if (id === 'temple') drawTempleBg(t, dim);
    else if (id === 'beach') drawBeachBg(t, dim);
    else if (id === 'snow') drawSnowBg(t, dim);
    else drawSunsetBg(t, dim);
  }

  function startMatch() {
    if (g.mode === 'pvp' && g.pickA === g.pickB) {
      // Duplicate characters are allowed but reported lightly
    }
    const m = newMatch(g.pickA, g.pickB, g.difficulty, g.mode);
    g.match = m;
    g.paused = false;
    g.floats = [];
    g.combo = [0, 0];
    g.comboT = [0, 0];
    g.shake = 0;
    g.hitstop = 0;
    g.flash = 0;
    g.score = 0;
    g.newBest = false;
    g.overT = 0;
    g.loadT = 0;
    g.banner = { text: 'ROUND 1', sub: `${arenaDef(g.arena).name} · First to 2 rounds`, t: 0, max: 1.5, color: '#ffe27a' };
    store.set('vodai:diff', g.difficulty);
    store.set('vodai:mode', g.mode);
    sfx.unlock();
    sfx.tone(440, 0.09, 'triangle', 0.14, 660);
    const a = sheetOf(g.pickA), b = sheetOf(g.pickB);
    if (a && b) g.phase = 'play';
    else { g.phase = 'loading'; sfx.tone(330, 0.08, 'sine', 0.08); }
  }

  function toMenu() {
    g.phase = 'menu';
    g.match = null;
    g.paused = false;
  }

  function banner(text: string, sub = '', color = '#ffe27a', dur = 1.6) {
    g.banner = { text, sub, t: 0, max: dur, color };
  }

  function addFloat(text: string, x: number, y: number, color: string, size = 30) {
    g.floats.push({ text, x, y, t: 0.9, color, size });
  }

  // ---------- Event handling from logic ----------
  function onEvents(events: FightEvent[]) {
    const m = g.match;
    if (!m) return;
    for (const ev of events) {
      if (ev.type === 'hit') {
        const heavy = ev.heavy;
        sfx.noise(heavy ? 0.1 : 0.05, heavy ? 0.2 : 0.12, ev.blocked ? 1600 : 700, 0.9);
        sfx.tone(ev.blocked ? 240 : heavy ? 110 : 170, heavy ? 0.12 : 0.07, ev.blocked ? 'triangle' : 'square', 0.14, 70);
        parts.burst(ev.x, ev.y, heavy ? 20 : 9, {
          colors: ev.blocked ? ['#9fd8ff', '#ffffff'] : [ev.color, '#fff', '#ff9f43'],
          speed: heavy ? 360 : 220, size: heavy ? 5 : 3.5, life: 0.42, grav: 420,
        });
        if (ev.blocked) addFloat('BLOCK', ev.x, ev.y - 10, '#9fd8ff', 24);
        else addFloat(`-${ev.dmg}`, ev.x + (Math.random() - 0.5) * 30, ev.y - 10, ev.heavy ? '#ffd166' : '#ffffff', heavy ? 36 : 28);
        g.shake = Math.max(g.shake, heavy ? 0.55 : 0.22);
        g.hitstop = Math.max(g.hitstop, heavy ? 0.075 : 0.03);
        if (heavy) g.flash = Math.max(g.flash, 0.22);
        if (ev.finisher) {
          banner('FINISH!', 'One-hit knockout', '#ff5a6a', 1.8);
          g.shake = 1.1;
          g.hitstop = Math.max(g.hitstop, 0.22);
          g.flash = 0.85;
          sfx.tone(880, 0.3, 'sawtooth', 0.2, 140);
          parts.burst(ev.x, ev.y, 46, { colors: ['#ff5a6a', '#ffe27a', '#ffffff'], speed: 520, size: 6, life: 0.9, grav: 260 });
        }
        if (!ev.blocked) {
          const at = (m.fighters[ev.owner].idx) as 0 | 1;
          g.combo[at] = g.comboT[at] > 0 ? g.combo[at] + 1 : 1;
          g.comboT[at] = 1.1;
        }
      } else if (ev.type === 'cast') {
        const isHeal = ev.kind === 'heal';
        if (ev.tier === 3) {
          banner('FINISH!', ev.name.replace('FINISH · ', ''), '#ff5a6a', 1.3);
          g.flash = Math.max(g.flash, 0.5);
          sfx.tone(740, 0.22, 'sawtooth', 0.18, 220);
          parts.burst(ev.x, ev.y, 30, { colors: ['#ff5a6a', '#ffe27a', '#ffffff'], speed: 360, size: 5, life: 0.7 });
        } else {
          sfx.tone(isHeal ? 520 : ev.kind === 'shield' ? 280 : ev.tier === 2 ? 760 : 620, 0.16, 'triangle', 0.16, isHeal ? 880 : ev.kind === 'shield' ? 180 : 980);
          parts.burst(ev.x, ev.y, ev.tier === 2 ? 28 : 16, { colors: [ev.color, '#ffffff'], speed: ev.tier === 2 ? 360 : 240, size: 4, life: 0.5 });
          if (ev.tier === 2) { g.flash = Math.max(g.flash, 0.28); g.shake = Math.max(g.shake, 0.35); }
        }
        addFloat(ev.name.toUpperCase(), ev.x, ev.y - 40, ev.tier === 3 ? '#ff5a6a' : ev.color, ev.tier === 2 ? 26 : 24);
      } else if (ev.type === 'ko') {
        const winnerName = ev.winner === 0 || ev.winner === 1 ? m.fighters[ev.winner].spec.name : '';
        if (ev.timer) banner('TIME UP!', ev.winner === 2 ? 'Draw — replay round' : `${winnerName} round wins`, '#9fd8ff', 2.2);
        else banner('KNOCKOUT!', ev.winner === 2 ? '' : `${winnerName} round wins`, '#ffd166', 2.2);
        g.shake = 0.85;
        g.hitstop = 0.14;
        parts.burst(ev.x, ev.y, 36, { colors: ['#ffe27a', '#ff9f43', '#ffffff'], speed: 420, size: 5, life: 0.8, grav: 380 });
        sfx.tone(196, 0.24, 'sawtooth', 0.18, 98);
        sfx.noise(0.16, 0.24, 500, 0.8);
      } else if (ev.type === 'roundStart') {
        g.combo = [0, 0];
        g.comboT = [0, 0];
        banner(`ROUND ${ev.round}`, 'First to 2 round wins', '#ffe27a', 1.5);
        sfx.tone(520, 0.08, 'triangle', 0.12, 700);
      } else if (ev.type === 'match') {
        const win = ev.winner;
        g.phase = 'over';
        g.overT = 0;
        const p1Won = win === 0;
        if (g.mode === 'ai') {
          if (p1Won) {
            g.wins++;
            store.set('vodai:wins', g.wins);
            const sc = 500 + m.fighters[0].hp * 6;
            g.score = sc;
            g.newBest = sc > g.best;
            if (g.newBest) { g.best = sc; store.set('vodai:best', sc); }
            recordScore('vodai', sc);
            sfx.tone(523, 0.14, 'triangle', 0.2, 784);
            sfx.tone(784, 0.2, 'triangle', 0.2, 1046, 0.12);
            parts.burst(W / 2, 330, 60, { colors: ['#ffe27a', '#7dffb2', '#4de2ff'], speed: 420, life: 1.1, grav: 300, size: 6 });
          } else {
            sfx.tone(220, 0.3, 'sawtooth', 0.16, 110);
          }
        } else {
          sfx.tone(523, 0.14, 'triangle', 0.2, 784);
          parts.burst(W / 2, 330, 50, { colors: ['#ffe27a', '#ff8a8a', '#4de2ff'], speed: 380, life: 1, grav: 300, size: 5 });
        }
      }
    }
  }

  // ---------- Control ----------
  const held = (keys: string[]) => keys.some((k) => st.keys.has(k));
  const tapped = (keys: string[]) => keys.some((k) => st.pressed.has(k));

  function touchDown(r: Rect): boolean {
    return coarse && st.ptr.down && inRect(r, st.ptr.x, st.ptr.y);
  }
  function touchTap(r: Rect): boolean {
    if (!coarse) return false;
    return st.clicks.some((c) => inRect(r, c.x, c.y));
  }

  function readInputs(): [PadInput, PadInput] {
    const p1: PadInput = { ...NO_INPUT };
    const p2: PadInput = { ...NO_INPUT };
    const ai = g.mode === 'ai';
    if (ai) {
      p1.left = held(['a', 'ArrowLeft']) || touchDown(touchBtn.left);
      p1.right = held(['d', 'ArrowRight']) || touchDown(touchBtn.right);
      p1.jump = tapped(['w', 'ArrowUp']) || touchTap(touchBtn.jump);
      p1.block = held(['s', 'ArrowDown']) || touchDown(touchBtn.block);
      p1.punch = tapped(['f', 'j']) || touchTap(touchBtn.punch);
      p1.kick = tapped(['g', 'k']) || touchTap(touchBtn.kick);
      p1.special = tapped(['h', 'l']) || touchTap(touchBtn.special);
      p1.throw = tapped(['r', 'u']) || touchTap(touchBtn.throw);
      p1.dash = tapped(['t', 'i']) || touchTap(touchBtn.dash);
    } else {
      p1.left = held(['a']) || touchDown(touchBtn.left);
      p1.right = held(['d']) || touchDown(touchBtn.right);
      p1.jump = tapped(['w']) || touchTap(touchBtn.jump);
      p1.block = held(['s']) || touchDown(touchBtn.block);
      p1.punch = tapped(['f']) || touchTap(touchBtn.punch);
      p1.kick = tapped(['g']) || touchTap(touchBtn.kick);
      p1.special = tapped(['h']) || touchTap(touchBtn.special);
      p1.throw = tapped(['r']) || touchTap(touchBtn.throw);
      p1.dash = tapped(['t']) || touchTap(touchBtn.dash);
      p2.left = held(['ArrowLeft']);
      p2.right = held(['ArrowRight']);
      p2.jump = tapped(['ArrowUp']);
      p2.block = held(['ArrowDown']);
      p2.punch = tapped(['j']);
      p2.kick = tapped(['k']);
      p2.special = tapped(['l']);
      p2.throw = tapped(['u']);
      p2.dash = tapped(['i']);
    }
    return [p1, p2];
  }

  // ---------- Character Drawing ----------
  function drawFighter(f: Fighter, sheet: SpriteSheet | null, t: number) {
    const groundShadow = clamp(1 - (GROUND_Y - f.y) / 320, 0.25, 1);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.4 * groundShadow})`;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 8, 70 * groundShadow, 15 * groundShadow, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Internal aura / tier 2 / shield
    if (f.energy >= MAX_ENERGY && f.state !== 'ko') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + f.idx);
      const lv2 = f.energy >= MAX_ENERGY2;
      const gr = ctx.createRadialGradient(f.x, f.y - 130, 20, f.x, f.y - 130, lv2 ? 240 : 190);
      gr.addColorStop(0, lv2 ? `rgba(140,220,255,${0.24 + pulse * 0.14})` : `rgba(255,220,120,${0.16 + pulse * 0.12})`);
      gr.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(f.x - 250, f.y - 380, 500, 460);
      if (lv2) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,230,150,${0.35 + pulse * 0.3})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y - 6, 96 + pulse * 10, 20, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (f.shieldT > 0) {
      const a = 0.35 + 0.2 * Math.sin(t * 10);
      ctx.save();
      ctx.strokeStyle = `rgba(159,196,255,${a + 0.25})`;
      ctx.fillStyle = `rgba(120,170,255,${a * 0.28})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 140, 96, 150, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    let pose: MainPose = 'idle';
    let tilt = 0;
    let dx = 0, dy = 0;
    let scX = 1, scY = 1;
    if (f.state === 'ko') {
      pose = 'hurt';
      const kp = easeOutCubic(clamp(1 - (GROUND_Y - f.y) / 60, 0, 1));
      tilt = -f.facing * 1.35 * kp;
    } else if (f.state === 'hit') {
      pose = 'hurt';
      tilt = -f.facing * 0.13;
      dx = -f.facing * 6;
    } else if (f.state === 'attack' && f.attack) {
      const def = ATTACKS[f.attack];
      const el = clamp(1 - f.attackT / def.dur, 0, 1);
      const swing = Math.sin(Math.PI * clamp(el / 0.75, 0, 1));
      if (f.attack === 'punch') { pose = 'attack'; dx = f.facing * 26 * swing; tilt = f.facing * 0.07 * swing; scX = 1 + 0.04 * swing; }
      else if (f.attack === 'kick') { pose = 'attack'; dx = f.facing * 38 * swing; dy = -10 * swing; tilt = f.facing * 0.12 * swing; }
      else if (f.attack === 'throw') {
        // Throw: lean forward, lift up and then throw hard.
        pose = 'attack';
        dx = f.facing * (30 * swing + 8);
        dy = -18 * Math.sin(Math.PI * clamp(el / 0.55, 0, 1));
        tilt = f.facing * 0.2 * swing;
        scX = 1 + 0.06 * swing;
      } else if (f.attack === 'dash') {
        pose = 'run';
        tilt = f.facing * 0.24;
        dx = f.facing * 14;
        // The ball rushed forward
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = f.spec.color;
        for (let k = 1; k <= 3; k++) {
          const bx = f.x - f.facing * k * 42;
          ctx.beginPath();
          ctx.ellipse(bx, f.y - 150, 40 - k * 8, 110 - k * 16, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      } else {
        pose = 'attack';
        const lv2 = f.attackTier === 2;
        const fin = f.attackTier === 3;
        dx = f.facing * (fin ? 46 : lv2 ? 30 : 22) * swing;
        scY = 1 + (lv2 || fin ? 0.09 : 0.04) * swing;
        scX = 1 + (lv2 || fin ? 0.08 : 0.03) * swing;
        tilt = f.facing * (fin ? 0.2 : 0.05) * swing;
        if (lv2 || fin) {
          // A halo of light surrounds the body when using a level 2/finishing move
          ctx.save();
          ctx.globalAlpha = 0.55 * swing;
          const bg = ctx.createRadialGradient(f.x, f.y - 150, 20, f.x, f.y - 150, 170);
          bg.addColorStop(0, fin ? 'rgba(255,90,90,.9)' : 'rgba(255,230,150,.85)');
          bg.addColorStop(1, 'rgba(255,200,90,0)');
          ctx.fillStyle = bg;
          ctx.fillRect(f.x - 190, f.y - 340, 380, 380);
          ctx.restore();
        }
      }
    } else if (!f.grounded || f.state === 'jump') {
      pose = 'jump';
      tilt = f.facing * 0.06;
    } else if (f.state === 'block') {
      pose = 'idle';
      scY = 0.97;
      tilt = f.facing * 0.03;
    } else if (Math.abs(f.vx) > 45) {
      pose = 'run';
    }
    const bob = pose === 'run' ? Math.sin(t * 16 + f.idx) * 4 : pose === 'idle' ? Math.sin(t * 3 + f.idx * 1.7) * 3 : 0;

    ctx.save();
    ctx.translate(f.x + dx, f.y + bob + dy);
    ctx.rotate(tilt);
    ctx.scale(scX, scY);
    if (sheet) {
      drawSpriteFrame(ctx, sheet, POSE_FRAME[pose], 0, 0, FIGHTER_SIZE, f.facing === 1 ? 'right' : 'left');
      if (f.flash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(f.flash * 0.55, 0, 0.7);
        drawSpriteFrame(ctx, sheet, POSE_FRAME[pose], 0, 0, FIGHTER_SIZE, f.facing === 1 ? 'right' : 'left');
        ctx.restore();
      }
    } else {
      // Backup when images are not loaded
      ctx.fillStyle = f.spec.color;
      rr(ctx, -50, -FIGHTER_SIZE, 100, FIGHTER_SIZE, 30);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 26px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.spec.name.slice(0, 1), 0, -FIGHTER_SIZE / 2);
    }
    ctx.restore();

    // When blocking: light ring in front
    if (f.state === 'block') {
      ctx.save();
      ctx.strokeStyle = 'rgba(140,210,255,.85)';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#6fc4ff';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(f.x + f.facing * 44, f.y - 150, 86, f.facing === 1 ? -1.05 : Math.PI - 1.05, f.facing === 1 ? 1.05 : Math.PI + 1.05);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawProjectile(p: Projectile) {
    ctx.save();
    const dir = p.vx >= 0 ? 1 : -1;
    // tail streak
    for (let i = 1; i <= 4; i++) {
      ctx.globalAlpha = 0.22 - i * 0.04;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - dir * i * 20, p.y, Math.max(4, p.r - i * 4), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = p.color;
    if (p.style === 'arrow') {
      ctx.translate(p.x, p.y);
      ctx.beginPath();
      ctx.moveTo(dir * 28, 0);
      ctx.lineTo(-dir * 16, -9);
      ctx.lineTo(-dir * 8, 0);
      ctx.lineTo(-dir * 16, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(dir * 12, 0, 3, 0, TAU);
      ctx.fill();
    } else if (p.style === 'stone') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.t * 9 * dir);
      ctx.beginPath();
      const r = p.r;
      ctx.moveTo(r, 0); ctx.lineTo(r * 0.3, r * 0.9); ctx.lineTo(-r * 0.8, r * 0.6); ctx.lineTo(-r, -r * 0.2); ctx.lineTo(-r * 0.2, -r * 0.9); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.arc(r * 0.2, -r * 0.1, r * 0.3, 0, TAU); ctx.fill();
    } else if (p.style === 'wave') {
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 0.9 - k * 0.25;
        ctx.beginPath();
        ctx.arc(-k * 12, 0, p.r - k * 4, -1.1, 1.1);
        ctx.strokeStyle = k === 0 ? '#ffffff' : p.color;
        ctx.lineWidth = 8 - k * 2;
        ctx.stroke();
      }
    } else {
      const gr = ctx.createRadialGradient(p.x - dir * 6, p.y - 6, 2, p.x, p.y, p.r);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.45, p.color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPortraitCircle(sheet: SpriteSheet | null, x: number, y: number, r: number, color: string) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = 'rgba(10,14,34,.9)';
    ctx.fill();
    ctx.clip();
    if (sheet) ctx.drawImage(sheet.image, FRAME_W / 2 - 86, 4, 172, 150, x - r, y - r, r * 2, r * 2);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawCard(sheet: SpriteSheet | null, r: Rect, specId: string, selected: boolean, hover: boolean, color: string) {
    const spec = FIGHTERS.find((f) => f.id === specId)!;
    ctx.save();
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    const gr = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    gr.addColorStop(0, selected ? '#3a4a9e' : hover ? '#2a356e' : '#161d42');
    gr.addColorStop(1, selected ? '#1a2458' : '#0c1230');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.clip();
    if (sheet) {
      drawSpriteFrame(ctx, sheet, POSE_FRAME.idle, r.x + r.w / 2, r.y + r.h - 2, r.h - 8, (MAIN_CAST.findIndex((c) => c.id === specId) & 1) ? 'left' : 'right');
    } else {
      ctx.fillStyle = spec.color;
      ctx.font = '900 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(spec.name.slice(0, 1), r.x + r.w / 2, r.y + r.h / 2);
    }
    ctx.restore();
    ctx.save();
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.strokeStyle = selected ? color : hover ? 'rgba(255,255,255,.65)' : 'rgba(160,180,255,.28)';
    if (selected) { ctx.shadowColor = color; ctx.shadowBlur = 12; }
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Drawing menu ----------
  function drawPanel(side: 0 | 1, pick: string) {
    const p = side === 0 ? panelL : panelR;
    const spec = FIGHTERS.find((f) => f.id === pick)!;
    glass(ctx, p.x, p.y, p.w, p.h, 22, { top: 'rgba(40,54,120,.78)', fill: 'rgba(10,14,36,.82)', bottom: 'rgba(5,7,20,.9)', border: side === 0 ? 'rgba(120,180,255,.5)' : 'rgba(255,150,120,.5)', glow: side === 0 ? 'rgba(90,150,255,.22)' : 'rgba(255,120,90,.2)', sheen: 0, shadow: 30 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = side === 0 ? '#8fc8ff' : '#ff9f8a';
    ctx.font = '800 17px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(side === 0 ? '🤖 PLAYER 1' : g.mode === 'ai' ? '😈 OPPONENT (AI)' : '🔥 PLAYER 2', p.x + p.w / 2, p.y + 30);
    for (let i = 0; i < FIGHTERS.length; i++) {
      const f = FIGHTERS[i];
      const r = cardRect(side, i);
      const hover = inRect(r, st.ptr.x, st.ptr.y);
      drawCard(sheetOf(f.id), r, f.id, pick === f.id, hover, f.color);
    }
    // Information about the character being selected
    const iy = 378;
    ctx.fillStyle = spec.color;
    ctx.font = '900 23px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(spec.name, p.x + p.w / 2, iy);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = '600 13.5px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`${spec.title} · ${spec.element} · ${spec.weapon}`, p.x + p.w / 2, iy + 24);
    ctx.fillStyle = spec.accent;
    ctx.font = '800 14.5px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`✦ Special: ${spec.special.name}`, p.x + p.w / 2, iy + 52);
    ctx.fillStyle = '#93a0d8';
    ctx.font = '600 12.5px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Speed ${Math.round(spec.speed / 3)} · Power ${spec.power.toFixed(2)} · Range ${spec.reach}`, p.x + p.w / 2, iy + 76);
    ctx.fillStyle = 'rgba(200,215,255,.5)';
    ctx.font = '500 12px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(side === 0 ? 'F punch · G kick · H special · R throw · T dash · S block' : g.mode === 'ai' ? 'AI picks based on difficulty' : 'J K L · U throw · I dash · ↓ block · ↑ jump', p.x + p.w / 2, iy + 100);
  }

  function drawMenu(t: number) {
    // Gradually load 14 character images for the selection grid
    for (const f of FIGHTERS) sheetOf(f.id);
    const meta = arenaDef(g.arena);
    ctx.save();
    drawArenaBg(t);
    ctx.fillStyle = meta.tint;
    ctx.fillRect(0, 0, W, H);
    motes(ctx, W, H, t, { colors: meta.mote, n: 34, seed: 12, rise: 14 });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, '⚔ FIGHT ARENA', W / 2, 68, { size: 54, weight: 900, color: '#ffffff', glow: '#ffb347', blur: 26, align: 'center' });
    ctx.fillStyle = '#ffe0c0';
    ctx.font = '600 15.5px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('14 2D fighters · punch, kick, throw, dash, tier-2 special, finisher · win 2 rounds', W / 2, 100);

    drawPanel(0, g.pickA);
    drawPanel(1, g.pickB);

    // Between two tables
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 64px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('VS', W / 2, 320);
    ctx.restore();
    ctx.fillStyle = '#c9d2ff';
    ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(g.mode === 'ai' ? `CPU: ${diffDef(g.difficulty).label}` : '2 PLAYERS', W / 2, 352);
    ctx.fillStyle = '#8f9bd4';
    ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Click a portrait', W / 2, 376);
    ctx.fillText('to pick a fighter', W / 2, 394);
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`🏆 Best: ${fmt(g.best)} · Total AI wins: ${g.wins}`, W / 2, 440);

    // Stadium (select background + color temperature)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9d2ff';
    ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('CHOOSE ARENA', W / 2, 458);
    ARENAS.forEach((a, i) => {
      const r = arenaBtn(i);
      const active = g.arena === a.id;
      drawButton(ctx, r, a.name, { active, hover: inRect(r, st.ptr.x, st.ptr.y), size: 11, color: a.buttonColor });
    });

    // Regime
    drawButton(ctx, modeAiBtn, '🤖 Play vs AI', { active: g.mode === 'ai', hover: inRect(modeAiBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#1f5a9c', '#2f9ae8'] });
    drawButton(ctx, modePvpBtn, '👥 2 players', { active: g.mode === 'pvp', hover: inRect(modePvpBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#8a2b4a', '#e84a7a'] });

    // Difficult level
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d2ff';
    ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('CPU DIFFICULTY', 56, 612);
    DIFFICULTIES.forEach((d, i) => {
      const active = g.difficulty === d.id;
      const cols: [string, string] = d.id === 'easy' ? ['#1f7a52', '#2fae74'] : d.id === 'normal' ? ['#2b3a8a', '#4a63e8'] : d.id === 'hard' ? ['#8a2b4a', '#e04a6a'] : ['#3a1a6a', '#8a3ae0'];
      drawButton(ctx, diffBtn(i), d.id === 'asia' ? '💀 ASIA' : d.label, { active, hover: inRect(diffBtn(i), st.ptr.x, st.ptr.y), size: 15, color: cols });
    });

    // Begin
    drawButton(ctx, startBtn, '⚔  FIGHT', { active: true, hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 27, color: ['#b8481f', '#ff9a3c'] });
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(220,230,255,.55)';
    ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Enter: start fight · Keys 1–4: pick difficulty', 1067, 668);
    ctx.fillText(coarse ? 'Touch: attack/throw/dash/special buttons at right, movement at left' : 'P1: A/D · W · S · F G H · R throw · T dash   —   P2: ←/→ · ↑ · ↓ · J K L · U throw · I dash', W / 2, 700);
    ctx.restore();
  }

  // ---------- Drawing HUD in battle ----------
  function drawHud(s: MatchState, t: number) {
    const [a, b] = s.fighters;
    // health bar + internal strength
    const drawBar = (f: Fighter, align: 'left' | 'right') => {
      const opp = s.fighters[1 - f.idx];
      const x = align === 'left' ? 118 : W - 118 - 452;
      const y = 36, w = 452, h = 26;
      ctx.save();
      rr(ctx, x - 3, y - 3, w + 6, h + 6, 12);
      ctx.fillStyle = 'rgba(4,7,20,.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,200,255,.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const pct = clamp(f.hp / MAX_HP, 0, 1);
      const fw = w * pct;
      const fx = align === 'left' ? x : x + w - fw;
      const gr = ctx.createLinearGradient(x, y, x, y + h);
      const c1 = pct > 0.5 ? '#3ae07a' : pct > 0.25 ? '#ffd166' : '#ff5a6a';
      const c2 = pct > 0.5 ? '#1f8a4a' : pct > 0.25 ? '#c98a1c' : '#a81f34';
      gr.addColorStop(0, c1);
      gr.addColorStop(1, c2);
      ctx.fillStyle = gr;
      rr(ctx, fx, y, fw, h, 10);
      ctx.fill();
      // division line
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      for (let k = 1; k < 4; k++) ctx.fillRect(x + (w * k) / 4 - 1, y, 2, h);
      // internal force (2 levels: 100 = level 1, 200 = level 2)
      const ey = y + h + 5, eh = 11;
      rr(ctx, x, ey, w, eh, 6);
      ctx.fillStyle = 'rgba(4,7,20,.8)';
      ctx.fill();
      const ep = clamp(f.energy / MAX_ENERGY2, 0, 1);
      const ew = w * ep;
      const ex = align === 'left' ? x : x + w - ew;
      const lv1 = f.energy >= MAX_ENERGY;
      const lv2 = f.energy >= MAX_ENERGY2;
      const fin = lv1 && opp.hp <= FINISHER_HP;
      const pulse = 0.65 + 0.35 * Math.sin(t * 9);
      const egr = ctx.createLinearGradient(x, ey, x + w, ey);
      if (fin) {
        egr.addColorStop(0, `rgba(255,90,90,${pulse})`);
        egr.addColorStop(1, `rgba(255,210,120,${pulse})`);
      } else if (lv2) {
        egr.addColorStop(0, `rgba(120,230,255,${pulse})`);
        egr.addColorStop(0.5, `rgba(200,150,255,${pulse})`);
        egr.addColorStop(1, `rgba(255,225,120,${pulse})`);
      } else {
        egr.addColorStop(0, lv1 ? `rgba(255,220,110,${pulse})` : '#5a8aff');
        egr.addColorStop(1, lv1 ? `rgba(255,160,60,${pulse})` : '#b06aff');
      }
      ctx.fillStyle = egr;
      rr(ctx, ex, ey, Math.max(0, ew), eh, 6);
      ctx.fill();
      // level 1 / level 2 markers
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(x + w / 2 - 1, ey, 2, eh);
      ctx.fillRect(x + w - 2, ey, 2, eh);
      if (lv1) {
        ctx.fillStyle = fin ? '#ff8a8a' : lv2 ? '#9fe8ff' : '#ffe27a';
        ctx.font = '800 11px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = align === 'left' ? 'left' : 'right';
        const label = fin ? '☠ FINISHER READY!' : lv2 ? '✦✦ TIER-2 SPECIAL!' : '✦ SPECIAL READY!';
        ctx.fillText(label, align === 'left' ? x + 4 : x + w - 4, ey + eh + 14);
      }
      // 2 dots win the round
      for (let k = 0; k < 2; k++) {
        const cx = align === 'left' ? x + 12 + k * 22 : x + w - 12 - k * 22;
        const cy = ey + eh + 26;
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, TAU);
        ctx.fillStyle = f.wins > k ? '#ffd166' : 'rgba(255,255,255,.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    };
    drawBar(a, 'left');
    drawBar(b, 'right');
    drawPortraitCircle(sheetOf(a.spec.id), 68, 62, 38, a.spec.color);
    drawPortraitCircle(sheetOf(b.spec.id), W - 68, 62, 38, b.spec.color);

    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(a.spec.name, 120, 28);
    ctx.textAlign = 'right';
    ctx.fillText(b.spec.name, W - 120, 28);
    ctx.textAlign = 'left';
    ctx.fillStyle = a.spec.color;
    ctx.font = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`✦ ${a.spec.special.name}`, 120, 132);
    ctx.textAlign = 'right';
    ctx.fillStyle = b.spec.color;
    ctx.fillText(`✦ ${b.spec.special.name}`, W - 120, 132);

    // Middle clock
    const cx = W / 2, cy = 64;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, TAU);
    ctx.fillStyle = 'rgba(6,10,28,.9)';
    ctx.fill();
    ctx.strokeStyle = s.timer <= 10 ? '#ff6a6a' : '#ffd166';
    ctx.lineWidth = 4;
    ctx.shadowColor = s.timer <= 10 ? '#ff4d5a' : '#ffb347';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.fillStyle = s.timer <= 10 ? '#ff8a8a' : '#ffffff';
    ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(String(Math.ceil(s.timer)), cx, cy + 11);
    ctx.fillStyle = '#9fb4e8';
    ctx.font = '700 11px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`ROUND ${s.round}`, cx, cy + 56);

    // Combo
    for (const idx of [0, 1] as const) {
      if (g.combo[idx] >= 2 && g.comboT[idx] > 0) {
        const f = s.fighters[idx];
        ctx.textAlign = idx === 0 ? 'left' : 'right';
        ctx.fillStyle = '#ffd166';
        ctx.font = '900 26px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.shadowColor = '#ff9a3c';
        ctx.shadowBlur = 12;
        ctx.fillText(`COMBO ×${g.combo[idx]}`, idx === 0 ? 120 : W - 120, 176);
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }

  function drawTouchButtons() {
    if (!coarse) return;
    const b = (r: Rect, label: string, cap = '', active = false) => {
      ctx.save();
      rr(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.fillStyle = active ? 'rgba(60,90,180,.72)' : 'rgba(10,16,40,.6)';
      ctx.fill();
      ctx.strokeStyle = active ? 'rgba(255,220,140,.85)' : 'rgba(180,200,255,.5)';
      ctx.lineWidth = active ? 3 : 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${cap ? 26 : 30}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 - (cap ? 8 : 0) + 1);
      if (cap) {
        ctx.font = '800 11px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(220,230,255,.85)';
        ctx.fillText(cap, r.x + r.w / 2, r.y + r.h - 13);
      }
      ctx.restore();
    };
    b(touchBtn.left, '◀', '', g.pad.left);
    b(touchBtn.right, '▶', '', g.pad.right);
    b(touchBtn.jump, '▲', '', g.pad.jump);
    b(touchBtn.block, '🛡', 'BLOCK', g.pad.block);
    b(touchBtn.punch, '👊', 'PUNCH', g.pad.punch);
    b(touchBtn.kick, '🦵', 'KICK', g.pad.kick);
    b(touchBtn.special, '✦', 'SPECIAL', g.pad.special);
    b(touchBtn.throw, '🤼', 'THROW', g.pad.throw);
    b(touchBtn.dash, '💨', 'LAO', g.pad.dash);
  }

  function drawPlay(t: number) {
    const s = g.match;
    if (!s) return;
    const meta = arenaDef(g.arena);
    ctx.save();
    drawArenaBg(t);
    // Ring of light in the middle of the floor
    const ring = ctx.createRadialGradient(W / 2, GROUND_Y + 20, 40, W / 2, GROUND_Y + 20, 620);
    ring.addColorStop(0, meta.ring);
    ring.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ring;
    ctx.fillRect(0, GROUND_Y - 100, W, H - GROUND_Y + 100);
    ctx.strokeStyle = meta.stripe;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ARENA_LEFT - 30, GROUND_Y + 10);
    ctx.lineTo(ARENA_RIGHT + 30, GROUND_Y + 10);
    ctx.stroke();
    motes(ctx, W, H, t, { colors: meta.mote, n: 26, seed: 4, area: [0, 120, W, 480], rise: 18 });
    vignette(ctx, W, H, 0.32);
    ctx.restore();

    // Screen shake
    ctx.save();
    if (g.shake > 0) {
      const amp = g.shake * 16;
      ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
    }
    const sa = sheetOf(s.fighters[0].spec.id);
    const sb = sheetOf(s.fighters[1].spec.id);
    const drawOrder: [Fighter, SpriteSheet | null][] = s.fighters[0].y <= s.fighters[1].y
      ? [[s.fighters[1], sb], [s.fighters[0], sa]]
      : [[s.fighters[0], sa], [s.fighters[1], sb]];
    for (const p of s.projectiles) drawProjectile(p);
    for (const [f, sh] of drawOrder) drawFighter(f, sh, t);
    parts.draw(ctx);
    // The damage count goes up
    for (const fl of g.floats) {
      const k = 1 - fl.t / 0.9;
      ctx.save();
      ctx.globalAlpha = clamp(fl.t / 0.35, 0, 1);
      ctx.textAlign = 'center';
      ctx.font = `900 ${fl.size}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.strokeText(fl.text, fl.x, fl.y - k * 50);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y - k * 50);
      ctx.restore();
    }
    ctx.restore();

    // Flashes when the blow is heavy
    if (g.flash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${g.flash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }

    drawHud(s, t);

    // Round sign / K.O.
    if (g.banner.t < g.banner.max) {
      const k = g.banner.t / g.banner.max;
      const pop = easeOutCubic(clamp(g.banner.t / 0.22, 0, 1));
      const alpha = clamp((1 - k) / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.translate(W / 2, 310);
      ctx.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
      ctx.font = '900 86px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.strokeText(g.banner.text, 0, 0);
      ctx.shadowColor = g.banner.color;
      ctx.shadowBlur = 30;
      ctx.fillStyle = g.banner.color;
      ctx.fillText(g.banner.text, 0, 0);
      ctx.shadowBlur = 0;
      if (g.banner.sub) {
        ctx.font = '800 24px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(0,0,0,.6)';
        ctx.lineWidth = 5;
        ctx.strokeText(g.banner.sub, 0, 48);
        ctx.fillText(g.banner.sub, 0, 48);
      }
      ctx.restore();
    }

    drawTouchButtons();

    if (g.paused) drawPauseOverlay(ctx, W, H);
    ctx.textAlign = 'center';
  }

  function drawOver(t: number) {
    const s = g.match;
    if (!s) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,.66)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 350, 150, 700, 500, 28, {
      top: 'rgba(70,52,24,.94)', fill: 'rgba(16,14,30,.93)', bottom: 'rgba(6,6,16,.96)',
      border: 'rgba(255,210,110,.7)', glow: 'rgba(255,190,90,.3)', sheen: t, shadow: 40,
    });
    const win = s.winner;
    const winF = win === 0 || win === 1 ? s.fighters[win] : s.fighters[0];
    const title = g.mode === 'ai'
      ? (win === 0 ? '🏆 VICTORY!' : '💀 DEFEAT!')
      : `🏆 PLAYER ${win === 0 ? 1 : 2} WINS!`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, title, W / 2, 232, { size: 52, weight: 900, color: '#ffffff', glow: win === 0 || g.mode === 'pvp' ? '#ffb347' : '#ff5a6a', blur: 26, align: 'center' });
    // portrait of the winner
    const sh = sheetOf(winF.spec.id);
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 356, 66, 0, TAU);
    ctx.fillStyle = 'rgba(10,14,34,.9)';
    ctx.fill();
    ctx.clip();
    if (sh) ctx.drawImage(sh.image, FRAME_W / 2 - 86, 4, 172, 150, W / 2 - 66, 290, 132, 132);
    ctx.restore();
    ctx.strokeStyle = winF.spec.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2, 356, 66, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = winF.spec.color;
    ctx.font = '900 26px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(winF.spec.name, W / 2, 456);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = '600 15px "Be Vietnam Pro", system-ui, sans-serif';
    const sub = g.mode === 'ai'
      ? (win === 0 ? `You defeated the AI at level ${diffDef(s.difficulty).label} · ${s.fighters[0].wins}–${s.fighters[1].wins}` : `AI level ${diffDef(s.difficulty).label} wins · ${s.fighters[0].wins}–${s.fighters[1].wins}`)
      : `Round score: ${s.fighters[0].wins}–${s.fighters[1].wins}`;
    ctx.fillText(sub, W / 2, 484);
    if (g.mode === 'ai' && win === 0) {
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(g.newBest ? `🏆 New best: ${fmt(g.score)} points!` : `Score: ${fmt(g.score)} · Best: ${fmt(g.best)}`, W / 2, 506);
    }
    drawButton(ctx, againBtn, '🔄  Rematch', { active: true, hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#b8481f', '#ff9a3c'] });
    drawButton(ctx, menuBtn, '🏠  Change fighter', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#2b3a8a', '#4a63e8'] });
    ctx.fillStyle = 'rgba(220,230,255,.55)';
    ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Enter / R: rematch · Esc: main menu', W / 2, 610);
    ctx.restore();
  }

  function drawLoading(t: number) {
    ctx.save();
    drawArenaBg(t, 0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 38px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Calling fighters to the ring…', W / 2, 340);
    ctx.fillStyle = '#9fb4e8';
    ctx.font = '600 16px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`${FIGHTERS.find((f) => f.id === g.pickA)?.name}  vs  ${FIGHTERS.find((f) => f.id === g.pickB)?.name}`, W / 2, 378);
    ctx.fillStyle = '#9fe8ff';
    ctx.font = '600 15px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Arena: ${arenaDef(g.arena).name} (${arenaDef(g.arena).temp})`, W / 2, 402);
    const k = (Math.sin(t * 4) + 1) / 2;
    ctx.fillStyle = 'rgba(255,255,255,.15)';
    ctx.fillRect(W / 2 - 150, 416, 300, 8);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(W / 2 - 150, 416, 300 * k, 8);
    ctx.restore();
  }

  // ---------- Main loop ----------
  const stop = runLoop((dt, t) => {
    // Reduced effects
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.6);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 2.8);
    if (g.banner.t < 10) g.banner.t += dt;
    for (let i = g.floats.length - 1; i >= 0; i--) {
      g.floats[i].t -= dt;
      if (g.floats[i].t <= 0) g.floats.splice(i, 1);
    }
    for (const idx of [0, 1] as const) {
      if (g.comboT[idx] > 0) {
        g.comboT[idx] -= dt;
        if (g.comboT[idx] <= 0) g.combo[idx] = 0;
      }
    }
    parts.update(dt);

    if (g.phase === 'menu') {
      for (const c of st.clicks) {
        let hitCard = false;
        for (let i = 0; i < FIGHTERS.length; i++) {
          if (inRect(cardRect(0, i), c.x, c.y)) { g.pickA = FIGHTERS[i].id; hitCard = true; sfx.unlock(); sfx.tone(480 + i * 12, 0.05, 'triangle', 0.1); }
          else if (inRect(cardRect(1, i), c.x, c.y)) { g.pickB = FIGHTERS[i].id; hitCard = true; sfx.unlock(); sfx.tone(400 + i * 12, 0.05, 'triangle', 0.1); }
        }
        if (hitCard) continue;
        if (inRect(modeAiBtn, c.x, c.y)) { g.mode = 'ai'; store.set('vodai:mode', 'ai'); sfx.tone(520, 0.05, 'triangle', 0.1); }
        else if (inRect(modePvpBtn, c.x, c.y)) { g.mode = 'pvp'; store.set('vodai:mode', 'pvp'); sfx.tone(440, 0.05, 'triangle', 0.1); }
        else if (inRect(diffBtn(0), c.x, c.y)) { g.difficulty = 'easy'; sfx.tone(440, 0.05, 'triangle', 0.1); }
        else if (inRect(diffBtn(1), c.x, c.y)) { g.difficulty = 'normal'; sfx.tone(500, 0.05, 'triangle', 0.1); }
        else if (inRect(diffBtn(2), c.x, c.y)) { g.difficulty = 'hard'; sfx.tone(560, 0.05, 'triangle', 0.1); }
        else if (inRect(diffBtn(3), c.x, c.y)) { g.difficulty = 'asia'; sfx.tone(660, 0.05, 'triangle', 0.1); }
        else if (ARENAS.some((_, i) => inRect(arenaBtn(i), c.x, c.y))) {
          const i = ARENAS.findIndex((_, k) => inRect(arenaBtn(k), c.x, c.y));
          if (i >= 0) { g.arena = ARENAS[i].id; store.set('vodai:arena', g.arena); sfx.tone(520, 0.05, 'triangle', 0.1); }
        }
        else if (inRect(startBtn, c.x, c.y)) startMatch();
      }
      for (let i = 0; i < DIFFICULTIES.length; i++) if (st.pressed.has(String(i + 1))) g.difficulty = DIFFICULTIES[i].id;
      if (st.pressed.has('Enter') || st.pressed.has(' ')) { st.pressed.clear(); startMatch(); }
      drawMenu(t);
    } else if (g.phase === 'loading') {
      g.loadT += dt;
      const a = sheetOf(g.pickA), b = sheetOf(g.pickB);
      if ((a && b) || g.loadT > 8) {
        g.phase = 'play';
        banner('ROUND 1', 'First to 2 round wins', '#ffe27a', 1.5);
      }
      if (st.pressed.has('Escape')) toMenu();
      drawLoading(t);
    } else if (g.phase === 'play') {
      const s = g.match!;
      if (st.pressed.has('Escape')) { toMenu(); }
      else if (st.pressed.has('p')) {
        g.paused = !g.paused;
        sfx.tone(g.paused ? 300 : 440, 0.05, 'triangle', 0.1);
      }
      if (!g.paused) {
        if (g.hitstop > 0) {
          g.hitstop -= dt;
        } else {
          const [p1, p2] = readInputs();
          g.pad = p1;
          const p2in = g.mode === 'ai' ? aiInput(s, 1, dt, Math.random) : p2;
          const events = stepMatch(s, dt, p1, p2in);
          onEvents(events);
        }
      }
      drawPlay(t);
    } else if (g.phase === 'over') {
      g.overT += dt;
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) startMatch();
        else if (inRect(menuBtn, c.x, c.y)) toMenu();
      }
      if (g.overT > 0.5) {
        if (st.pressed.has('Enter') || st.pressed.has('r')) { st.pressed.clear(); startMatch(); }
        else if (st.pressed.has('Escape')) toMenu();
      }
      drawPlay(t);
      drawOver(t);
    }
  });

  // Clean up when you leave the page
  const origDestroy = st.destroy.bind(st);
  st.destroy = () => { stop(); origDestroy(); };
}
