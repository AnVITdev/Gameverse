// 3-Point Basketball — throw the ball into the basket with a drag hand, 2.5D court, 60 seconds, combo, swish.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt, rand,
} from '../../../engine/core';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import {
  W, H, BALL_R, RIM, BOARD, THREE_X, DURATION, MAX_DRAG,
  createGame, step, launch, drainEvents, dragVelocity, previewPath, accuracy, BBState,
} from './logic';

const BALLER: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-archer')!;
  return {
    ...base,
    id: 'baller',
    name: 'Sora',
    title: '3-Point Shooter',
    weapon: 'fist',
    colors: { ...base.colors, outfit: '#ff7a1a', outfit2: '#8a3a0f', accent: '#fff3c4', hair: '#2a1a4a', hairHi: '#6a4ac0' },
  };
})();

const PLAY_BTN: Rect = { x: W / 2 - 170, y: 486, w: 340, h: 66 };
const AGAIN_BTN: Rect = { x: W / 2 - 170, y: 470, w: 340, h: 60 };
const MENU_BTN: Rect = { x: W / 2 - 170, y: 542, w: 340, h: 48 };

let ARENA_BG: HTMLCanvasElement | null = null;

function buildArena(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;

  // ── back wall / stands ─────────────────────────────
  const bg = ctx.createLinearGradient(0, 0, 0, 560);
  bg.addColorStop(0, '#0c0d22');
  bg.addColorStop(0.55, '#1b1442');
  bg.addColorStop(1, '#2a1c3d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, 570);

  // spotlights beams
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 260;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(x, 0, x, 520);
    beam.addColorStop(0, 'rgba(255,236,190,.34)');
    beam.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 16, 0); ctx.lineTo(x + 16, 0);
    ctx.lineTo(x + 170, 520); ctx.lineTo(x - 170, 520);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // neon roof truss
  ctx.strokeStyle = 'rgba(120,140,255,.35)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 16; i++) {
    const x = i * 80;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 40, 36); ctx.lineTo(x + 80, 0); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10,10,26,.9)';
  ctx.fillRect(0, 0, W, 14);

  // crowd tiers (3 rows of blurred dots)
  const rowCols = ['#ff6b8a', '#6ab8ff', '#ffd166', '#8affc4', '#c78aff', '#ff9a6b'];
  for (let row = 0; row < 4; row++) {
    const y0 = 150 + row * 58;
    const fade = 0.45 + row * 0.12;
    ctx.fillStyle = `rgba(8,8,22,${0.5 + row * 0.1})`;
    ctx.fillRect(0, y0 + 34, W, 30);
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97 + row * 53) % W);
      const col = rowCols[(i + row * 2) % rowCols.length];
      ctx.globalAlpha = fade * (0.45 + ((i * 37) % 50) / 100);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y0 + ((i * 29) % 22), 6 + (i % 3), 0, TAU); ctx.fill();
      ctx.globalAlpha = fade * 0.6;
      ctx.fillStyle = '#0b0b1c';
      ctx.beginPath(); ctx.arc(x - 9, y0 + 12 + ((i * 13) % 10), 8, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // LED banner ring
  ctx.save();
  const ban = ctx.createLinearGradient(0, 420, W, 420);
  ban.addColorStop(0, '#3a1a6a');
  ban.addColorStop(0.5, '#1a2a7a');
  ban.addColorStop(1, '#6a1a3a');
  ctx.fillStyle = ban;
  ctx.fillRect(0, 430, W, 58);
  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 430, W, 58);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const txt = '★ GAMEVERSE ARENA ★ 3-POINT SHOOTOUT ★ 60 SECONDS ★ DRIFT · ROGUELIKE · BASKETBALL ★ ';
  const tw = ctx.measureText(txt).width;
  for (let x = -((performance.now() / 40) % tw); x < W + tw; x += tw) {
    ctx.fillText(txt, x, 460);
  }

  // wall below banner
  ctx.fillStyle = '#120f26';
  ctx.fillRect(0, 488, W, 80);

  // hoops support pole (behind floor)
  const poleG = ctx.createLinearGradient(0, 200, 0, 620);
  poleG.addColorStop(0, '#5a6186');
  poleG.addColorStop(1, '#23263c');
  ctx.fillStyle = poleG;
  ctx.fillRect(BOARD.x + 34, 250, 26, 370);
  ctx.fillStyle = '#3a3f5c';
  ctx.fillRect(BOARD.x + 26, 250, 12, 370);
  // arm from pole to backboard
  ctx.fillStyle = '#444b6e';
  rr(ctx, BOARD.x - 4, BOARD.top + 60, 48, 16, 6); ctx.fill();
  // base pad
  ctx.fillStyle = '#c21e3e';
  rr(ctx, BOARD.x - 6, 585, 110, 36, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  rr(ctx, BOARD.x - 2, 589, 102, 10, 5); ctx.fill();

  // ── court floor with perspective ───────────────────
  const fl = ctx.createLinearGradient(0, 560, 0, H);
  fl.addColorStop(0, '#b8793a');
  fl.addColorStop(0.45, '#d7974c');
  fl.addColorStop(1, '#a86a32');
  ctx.fillStyle = fl;
  ctx.beginPath();
  ctx.moveTo(0, 566); ctx.lineTo(W, 566); ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  // floor planks in perspective
  const vpx = W / 2, vpy = 200;
  for (let i = 0; i <= 24; i++) {
    const xb = (i / 24) * W;
    const xt = vpx + (xb - vpx) * 0.62;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,240,200,.2)' : 'rgba(90,40,10,.22)';
    ctx.lineWidth = i % 2 === 0 ? 2 : 1.4;
    ctx.beginPath(); ctx.moveTo(xt, 566); ctx.lineTo(xb, H); ctx.stroke();
  }
  // horizontal plank joints
  for (let k = 1; k < 8; k++) {
    const y = 566 + Math.pow(k / 8, 1.7) * (H - 566);
    ctx.strokeStyle = 'rgba(70,30,5,.2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // glossy reflection band
  const gl = ctx.createLinearGradient(0, 566, 0, 660);
  gl.addColorStop(0, 'rgba(255,255,255,.22)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 566, W, 100);
  // court boundary (side lines in perspective)
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(60, 620); ctx.lineTo(1220, 620);
  ctx.moveTo(20, 706); ctx.lineTo(1260, 706);
  ctx.stroke();

  return c;
}

/** Draw the court in real time: 3-point line, basketball posts, backboard, rim. */ 
function drawCourt(ctx: Ctx, t: number, s: BBState, netT: number, rimShake: number) {
  // three-point arc on floor: ellipse arc around hoop base
  const cx = RIM.x - 10, cy = 668;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 330, 46, 0, Math.PI * 0.92, Math.PI * 2.08);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,120,40,.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 310, 38, 0, Math.PI * 0.94, Math.PI * 2.06);
  ctx.stroke();
  ctx.setLineDash([]);
  // 3-point text
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('3 POINTS', 250, 668);
  ctx.restore();

  // backboard with 2.5D thickness
  const bx = BOARD.x, bt = BOARD.top, bb = BOARD.bottom;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(bx + 6, bt + 8, 18, bb - bt);
  // glass board
  const bg = ctx.createLinearGradient(bx, bt, bx + 30, bb);
  bg.addColorStop(0, 'rgba(190,230,255,.42)');
  bg.addColorStop(0.5, 'rgba(140,190,240,.28)');
  bg.addColorStop(1, 'rgba(90,130,200,.38)');
  ctx.fillStyle = bg;
  rr(ctx, bx, bt, 26, bb - bt, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(235,245,255,.85)';
  ctx.lineWidth = 3;
  rr(ctx, bx, bt, 26, bb - bt, 4); ctx.stroke();
  // edge thickness
  ctx.fillStyle = '#d9e6f7';
  ctx.fillRect(bx - 3, bt, 5, bb - bt);
  // shooter's square
  ctx.strokeStyle = '#ff4d3d';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(bx + 4, RIM.y - 78, 16, 60);
  ctx.restore();

  // hoop: support arms + rim ellipse + net
  const rxs = RIM.w / 2, rys = 11;
  const shake = Math.sin(t * 60) * rimShake * 3;
  ctx.save();
  ctx.translate(shake, 0);
  // connector
  ctx.strokeStyle = '#c9d2e8';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(RIM.x + rxs, RIM.y);
  ctx.lineTo(RIM.x + rxs + 6, RIM.y);
  ctx.stroke();
  ctx.fillStyle = '#4a5170';
  rr(ctx, RIM.x + rxs, RIM.y - 10, 12, 20, 4); ctx.fill();

  // net (trapezoid mesh with wave)
  const netBottomY = RIM.y + 62;
  const nbH = RIM.w / 2 - 14;
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 2;
  const waves = 6;
  for (let i = 0; i <= waves; i++) {
    const k = i / waves;
    const topX = RIM.x - rxs + RIM.w * k;
    const botX = RIM.x - nbH + nbH * 2 * k;
    const sw = Math.sin(t * 9 + i * 1.1) * netT * 8 * k;
    ctx.beginPath();
    ctx.moveTo(topX, RIM.y + 6);
    ctx.quadraticCurveTo((topX + botX) / 2 + sw * 0.5, (RIM.y + netBottomY) / 2, botX + sw, netBottomY);
    ctx.stroke();
  }
  for (let j = 1; j <= 4; j++) {
    const k = j / 5;
    const y = RIM.y + 6 + (netBottomY - RIM.y - 6) * k;
    const half = rxs - (rxs - nbH) * k;
    ctx.beginPath();
    ctx.moveTo(RIM.x - half, y);
    const sag = netT * 10 * Math.sin((Math.PI * j) / 2) + netT * 4;
    ctx.quadraticCurveTo(RIM.x, y + 12 + sag, RIM.x + half, y);
    ctx.stroke();
  }

  // rim (2.5D ellipse ring)
  ctx.lineWidth = RIM.r * 2;
  ctx.strokeStyle = '#ff4d2e';
  ctx.beginPath();
  ctx.ellipse(RIM.x, RIM.y, rxs, rys, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,225,190,.85)';
  ctx.beginPath();
  ctx.ellipse(RIM.x, RIM.y - 1.5, rxs, rys, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.restore();

  // three point marker on floor at THREE_X
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(THREE_X, 640); ctx.lineTo(THREE_X - 20, 700);
  ctx.stroke();
  ctx.restore();

  void s;
}

function drawBall(ctx: Ctx, x: number, y: number, r: number, spin: number, t: number, flying: boolean) {
  // floor shadow (2.5D)
  const groundY = 690;
  const h = clamp(1 - (groundY - y) / 520, 0.12, 1);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${0.34 * h})`;
  ctx.beginPath();
  ctx.ellipse(x, groundY + (y - 470) * 0.14, r * (0.55 + 0.7 * h), r * 0.32 * (0.5 + 0.6 * h), 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin * 0.06 + (flying ? 0 : Math.sin(t * 2) * 0.1));
  // body
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r * 1.05);
  g.addColorStop(0, '#ffd08a');
  g.addColorStop(0.4, '#ff8a2a');
  g.addColorStop(0.85, '#c9560c');
  g.addColorStop(1, '#8a3606');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  // seams
  ctx.strokeStyle = 'rgba(60,22,4,.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r, 0, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU); ctx.stroke();
  // highlight
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.42, r * 0.28, r * 0.16, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
}

interface FloatTxt { x: number; y: number; text: string; color: string; life: number; max: number; big: boolean; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('basketball');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.42, thr: 0.62, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();

  const g = {
    phase: 'menu' as 'menu' | 'play' | 'done',
    s: null as BBState | null,
    best: store.get<number>('basketball:best', 0),
    dragging: false,
    dragX: 0, dragY: 0,
    dragT: 0,/// traction holding time
    netT: 0,
    rimShake: 0,
    floats: [] as FloatTxt[],
    trail: [] as { x: number; y: number; a: number }[],
    path: [] as { x: number; y: number }[],
    banner: '',
    bannerT: 0,
    flash: 0,
    windup: 0,
    lastPtrX: 0, lastPtrY: 0,
  };

  function startGame() {
    g.s = createGame();
    g.floats = [];
    g.trail = [];
    g.dragging = false;
    g.banner = 'SHOOT!';
    g.bannerT = 1.3;
    g.flash = 0.6;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.1, 'triangle', 0.14);
    sfx.tone(523, 0.16, 'triangle', 0.14, undefined, 0.09);
  }

  function finishGame(s: BBState) {
    g.phase = 'done';
    g.dragging = false;
    recordScore('basketball', s.score);
    if (s.score > g.best) {
      g.best = s.score;
      store.set('basketball:best', g.best);
    }
    sfx.tone(523, 0.14, 'triangle', 0.18);
    sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
    sfx.tone(784, 0.3, 'triangle', 0.18, undefined, 0.24);
  }

  function addFloat(x: number, y: number, text: string, color: string, big = false) {
    g.floats.push({ x, y, text, color, life: 1.15, max: 1.15, big });
    if (g.floats.length > 8) g.floats.shift();
  }

  function onRelease(s: BBState) {
    if (!g.dragging) return;
    g.dragging = false;
    if (s.phase !== 'play' || s.ball.flying || s.resetT > 0) return;
    const d = dragVelocity(s.ball.x, s.ball.y, g.dragX, g.dragY);
    if (d.power < 0.12) return;
    if (launch(s, d.vx, d.vy)) {
      sfx.tone(260 + d.power * 160, 0.08, 'triangle', 0.12, 420);
      sfx.noise(0.06, 0.05, 1600, 1.6);
      g.trail = [];
    }
  }

  const onUp = () => {
    if (g.phase === 'play' && g.s) onRelease(g.s);
  };
  window.addEventListener('pointerup', onUp);

  const stop = runLoop((dt, t) => {
    g.bannerT = Math.max(0, g.bannerT - dt);
    g.flash = Math.max(0, g.flash - dt * 2.4);
    g.netT = Math.max(0, g.netT - dt * 2.4);
    g.rimShake = Math.max(0, g.rimShake - dt * 3.6);
    g.windup = Math.max(0, g.windup - dt * 3);
    parts.update(dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      g.floats[i].life -= dt;
      g.floats[i].y -= dt * (g.floats[i].big ? 46 : 34);
      if (g.floats[i].life <= 0) g.floats.splice(i, 1);
    }
    const s = g.s;

    if (g.phase === 'play' && s) {
      g.dragT += dt;
      // Start dragging: press near the ball (within a 130px radius around it) and the ball is stationary
      const canHold = !s.ball.flying && s.resetT <= 0 && s.phase === 'play';
      for (const c of st.clicks) {
        if (canHold && Math.hypot(c.x - s.ball.x, c.y - s.ball.y) < 150) {
          g.dragging = true;
          g.dragX = c.x; g.dragY = c.y;
          g.dragT = 0;
        }
      }
      if (st.ptr.down && g.dragging) {
        g.dragX = st.ptr.x; g.dragY = st.ptr.y;
        // limit the handle in MAX_DRAG
        const dx = g.dragX - s.ball.x, dy = g.dragY - s.ball.y;
        const len = Math.hypot(dx, dy);
        if (len > MAX_DRAG) {
          g.dragX = s.ball.x + (dx / len) * MAX_DRAG;
          g.dragY = s.ball.y + (dy / len) * MAX_DRAG;
        }
      }
      if (!st.ptr.down && g.dragging) onRelease(s);
      // keyboard: hold SPACE to gain momentum then release (throw in fixed diagonal direction? cancel) — use mouse/touch only
      g.lastPtrX = st.ptr.x; g.lastPtrY = st.ptr.y;

      const wasFlying = s.ball.flying;
      // divided into small physical steps so that the flight path is stable even when the machine is slow (large dt)
      const nSub = Math.max(1, Math.min(10, Math.ceil(dt / 0.0085)));
      for (let i = 0; i < nSub; i++) step(s, dt / nSub);
      if (g.dragging) {
        const d = dragVelocity(s.ball.x, s.ball.y, g.dragX, g.dragY);
        previewPath(s.ball.x, s.ball.y, d.vx, d.vy, g.path);
      } else g.path.length = 0;

      // balloon trail
      if (s.ball.flying) {
        g.trail.push({ x: s.ball.x, y: s.ball.y, a: 0.5 });
        if (g.trail.length > 14) g.trail.shift();
      } else if (wasFlying) g.trail = [];

      for (const ev of drainEvents(s)) {
        if (ev === 'swish' || ev === 'score') {
          const isSwish = ev === 'swish';
          const col = isSwish ? '#ffe27a' : '#8affc4';
          addFloat(RIM.x - 10, RIM.y - 60, isSwish ? `SWISH! +${s.lastPts}` : `+${s.lastPts}`, col, true);
          g.netT = 1;
          g.rimShake = 0.8;
          g.flash = 0.85;
          parts.burst(RIM.x, RIM.y + 30, isSwish ? 34 : 24, {
            colors: isSwish ? ['#ffe27a', '#ffb020', '#fff', '#6affd6'] : ['#8affc4', '#fff', '#ffd166'],
            speed: 320, size: 5, life: 0.8, grav: 420, spread: Math.PI,
          });
          if (isSwish) {
            sfx.noise(0.18, 0.12, 3200, 2);
            sfx.tone(880, 0.1, 'triangle', 0.16);
            sfx.tone(1320, 0.18, 'triangle', 0.14, undefined, 0.08);
          } else {
            sfx.tone(660, 0.1, 'triangle', 0.14);
            sfx.tone(880, 0.14, 'triangle', 0.12, undefined, 0.07);
          }
        } else if (ev === 'combo') {
          addFloat(RIM.x - 10, RIM.y - 96, `COMBO x${s.combo}!`, '#ff9a6b', false);
          sfx.tone(990, 0.1, 'triangle', 0.1, 1300, 0.1);
        } else if (ev === 'fever') {
          addFloat(W / 2, 190, '🔥 FEVER x2 POINTS!', '#ffb020', true);
          g.flash = 1;
          sfx.tone(660, 0.12, 'triangle', 0.16);
          sfx.tone(990, 0.22, 'triangle', 0.16, undefined, 0.09);
        } else if (ev === 'feverEnd') {
          addFloat(W / 2, 190, 'FEVER over', '#b9c4e8', false);
        } else if (ev === 'rim' || ev === 'board') {
          g.rimShake = Math.max(g.rimShake, 0.6);
          sfx.tone(ev === 'rim' ? 520 : 180, 0.05, 'square', 0.07);
          parts.burst(s.ball.x, s.ball.y, 4, { colors: ['#ffd166', '#fff'], speed: 120, size: 3, life: 0.3 });
        } else if (ev === 'bounce') {
          sfx.tone(120, 0.06, 'sine', 0.1, 70);
        } else if (ev === 'miss') {
          addFloat(s.ball.x, s.ball.y - 40, 'MISS', '#ff8a94', false);
        } else if (ev === 'timeup') {
          finishGame(s);
        }
      }
    }

    // clicks on menu / done buttons
    for (const c of st.clicks) {
      if (g.phase === 'menu' && inRect(PLAY_BTN, c.x, c.y)) startGame();
      else if (g.phase === 'done') {
        if (inRect(AGAIN_BTN, c.x, c.y)) startGame();
        else if (inRect(MENU_BTN, c.x, c.y)) g.phase = 'menu';
      }
    }

    // ───────── draw ─────────
    if (!ARENA_BG) ARENA_BG = buildArena();
    ctx.drawImage(ARENA_BG, 0, 0);
    // banner scroll strip drawn dynamic redraw to be crisp? keep static; add animated bokeh motes
    motes(ctx, W, H, t, { colors: ['#ffd166', '#9fe8ff', '#ff8a8a', '#c78aff'], n: 34, seed: 21, rise: 12 });
    // camera-like subtle light flicker
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fl = ctx.createRadialGradient(RIM.x, RIM.y, 10, RIM.x, RIM.y, 300);
    fl.addColorStop(0, `rgba(255,200,120,${0.16 + 0.05 * Math.sin(t * 2.3)})`);
    fl.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = fl;
    ctx.fillRect(RIM.x - 300, 0, 600, 620);
    ctx.restore();

    if (g.phase === 'menu') {
      drawCourt(ctx, t, null as unknown as BBState, 0, 0);
      drawMenu(ctx, t, st.ptr.x, st.ptr.y);
    } else if (s) {
      // shooter behind ball (at spot)
      const standX = s.spot.x - 4, standY = s.spot.y + 76;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.38)';
      ctx.beginPath(); ctx.ellipse(standX + 6, standY + 6, 52, 16, 0, 0, TAU); ctx.fill();
      const shooting = s.ball.flying || g.dragging;
      drawAnimeChar(ctx, BALLER, standX, standY, 156, {
        pose: shooting ? 'attack' : 'idle', facing: 'right', t: t + 0.2, cache: true,
      });
      ctx.restore();

      drawCourt(ctx, t, s, g.netT, g.rimShake);

      // ball trail
      for (let i = 0; i < g.trail.length; i++) {
        const p = g.trail[i];
        const k = (i + 1) / g.trail.length;
        ctx.fillStyle = `rgba(255,170,70,${0.24 * k})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, BALL_R * (0.35 + 0.55 * k), 0, TAU);
        ctx.fill();
      }

      // aim preview while dragging
      if (g.dragging && !s.ball.flying) {
        const d = dragVelocity(s.ball.x, s.ball.y, g.dragX, g.dragY);
        // dots
        for (let i = 0; i < g.path.length; i += 2) {
          const p = g.path[i];
          const k = 1 - i / g.path.length;
          ctx.fillStyle = `rgba(120,240,220,${0.25 + k * 0.6})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3 + k * 3, 0, TAU);
          ctx.fill();
        }
        // end target ring at ~rim plane if it crosses
        for (let i = 0; i < g.path.length - 1; i++) {
          if (g.path[i].y <= RIM.y && g.path[i + 1].y > RIM.y) {
            const k = (RIM.y - g.path[i].y) / (g.path[i + 1].y - g.path[i].y);
            const cx = g.path[i].x + (g.path[i + 1].x - g.path[i].x) * k;
            const good = Math.abs(cx - RIM.x) < 22;
            ctx.strokeStyle = good ? '#8affc4' : '#ffd166';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(cx, RIM.y, 14 + Math.sin(t * 12) * 2, 0, TAU); ctx.stroke();
            ctx.fillStyle = good ? '#8affc4' : '#ffd166';
            ctx.font = `900 14px 'Be Vietnam Pro', system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(good ? 'IN!' : 'MISS', cx, RIM.y - 24);
            break;
          }
        }
        // drag rubber band
        ctx.strokeStyle = 'rgba(255,255,255,.6)';
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(s.ball.x, s.ball.y);
        ctx.lineTo(g.dragX, g.dragY);
        ctx.stroke();
        ctx.setLineDash([]);
        // power bar
        ctx.save();
        ctx.translate(s.ball.x, s.ball.y);
        const pw = d.power;
        ctx.strokeStyle = 'rgba(255,255,255,.28)';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, 46, Math.PI * 0.72, Math.PI * 2.28); ctx.stroke();
        const pcol = pw > 0.9 ? '#ff4d6a' : pw > 0.6 ? '#ffd166' : '#6affd6';
        ctx.strokeStyle = pcol;
        ctx.beginPath(); ctx.arc(0, 0, 46, Math.PI * 0.72, Math.PI * 0.72 + Math.PI * 1.56 * pw); ctx.stroke();
        ctx.restore();
        // handle knob
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(g.dragX, g.dragY, 7, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(g.dragX, g.dragY, 14, 0, TAU); ctx.stroke();
      }

      // the ball (draw slightly larger while held to show it is the hand ball)
      const holdScale = !s.ball.flying && !g.dragging ? 1 + 0.06 * Math.sin(t * 4) : 1;
      drawBall(ctx, s.ball.x, s.ball.y, BALL_R * holdScale, s.ball.spin + (g.dragging ? g.dragT * 2 : 0), t, s.ball.flying);
      // hand hint when idle (combined with label 2/3 points)
      if (!s.ball.flying && s.resetT <= 0 && !g.dragging && s.phase === 'play') {
        ctx.save();
        ctx.textAlign = 'center';
        const three = s.spot.x < THREE_X;
        ctx.fillStyle = 'rgba(10,8,20,.62)';
        rr(ctx, s.spot.x - 104, s.spot.y - 84 + Math.sin(t * 3) * 3, 208, 28, 14);
        ctx.fill();
        ctx.fillStyle = three ? '#ffd166' : '#9fe8ff';
        ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.fillText(`${three ? '3 POINTS' : '2 POINTS'} · DRAG THE BALL TO SHOOT`, s.spot.x, s.spot.y - 69 + Math.sin(t * 3) * 3);
        ctx.textBaseline = 'alphabetic';
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.beginPath(); ctx.arc(s.ball.x, s.ball.y, BALL_R + 12 + Math.sin(t * 3) * 2, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      parts.draw(ctx);

      // floating texts
      for (const f of g.floats) {
        const k = f.life / f.max;
        ctx.save();
        ctx.globalAlpha = clamp(k * 1.6, 0, 1);
        ctx.textAlign = 'center';
        glowText(ctx, f.text, f.x, f.y, {
          size: f.big ? 46 : 24, color: f.color, glow: f.color, blur: f.big ? 24 : 12,
          stroke: 'rgba(20,8,4,.7)',
        });
        ctx.restore();
      }

      drawHud(ctx, t, s, g.best);
      if (g.bannerT > 0) drawBanner(ctx, g.banner, g.bannerT);
      if (g.phase === 'done') drawDone(ctx, t, s, st.ptr.x, st.ptr.y);
    }

    vignette(ctx, W, H, 0.46);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, { bloom: 0.42 + g.flash * 0.3, chroma: 0.2, flash: g.flash * 0.08, glitch: 0 });
    st.endFrame();
  });

  return () => { window.removeEventListener('pointerup', onUp); stop(); fx.dispose(); st.destroy(); };
}

function drawMenu(ctx: Ctx, t: number, px: number, py: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,4,14,.44)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 420, 56, 840, 604, 28, {
    top: 'rgba(120,52,20,.92)', fill: 'rgba(22,12,10,.9)', bottom: 'rgba(8,5,8,.96)',
    border: 'rgba(255,170,90,.55)', glow: 'rgba(255,130,50,.3)', sheen: t, shadow: 46,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, 104, 0, 172);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.5, '#ffd166');
  tg.addColorStop(1, '#ff7a1a');
  ctx.save();
  ctx.shadowColor = 'rgba(255,140,50,.85)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = tg;
  ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('🏀 3-POINT BASKETBALL', W / 2, 156);
  ctx.restore();
  ctx.fillStyle = '#ffd0a8';
  ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('3-POINT SHOOTOUT · 60 SECONDS', W / 2, 196);
  ctx.fillStyle = '#f0d6c9';
  ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Hold mouse / finger on the ball, drag opposite the shot direction, then release to shoot', W / 2, 236);
  ctx.fillStyle = '#c9a99e';
  ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Shots from outside the 3-point line: 3 points · Consecutive clean swishes: SWISH +1 · Consecutive makes raise COMBO', W / 2, 262);
  ctx.fillText('The farther you pull, the stronger the shot · A green ring means the ball will go in', W / 2, 286);

  // showcase
  drawAnimeChar(ctx, BALLER, W / 2 - 250, 470, 168, { pose: 'attack', facing: 'right', t, cache: false });
  drawBall(ctx, W / 2 - 90, 350, 26, t * 2, t, true);
  // mini hoop
  ctx.save();
  ctx.translate(120, 0);
  ctx.strokeStyle = '#e6ecfa';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(W / 2 + 180, 300); ctx.lineTo(W / 2 + 180, 470); ctx.stroke();
  ctx.fillStyle = 'rgba(170,220,255,.35)';
  rr(ctx, W / 2 + 130, 250, 22, 120, 4); ctx.fill();
  ctx.strokeStyle = '#ff4d2e';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(W / 2 + 92, 366, 44, 10, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    ctx.beginPath();
    ctx.moveTo(W / 2 + 48 + 88 * k, 368);
    ctx.lineTo(W / 2 + 62 + 60 * k, 420);
    ctx.stroke();
  }
  ctx.restore();

  drawButton(ctx, PLAY_BTN, '▶  Enter arena', { hover: inRect(PLAY_BTN, px, py), size: 25, color: ['#c2541e', '#ff8a3d'] });
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Your best: ${fmt(store.get<number>('basketball:best', 0))} points`, W / 2, 616);
  ctx.restore();
}

function drawHud(ctx: Ctx, t: number, s: BBState, best: number) {
  // time panel (top-left)
  glass(ctx, 20, 14, 250, 78, 18, { sheen: t * 0.3 });
  drawAnimePortrait(ctx, BALLER, 58, 53, 50, {});
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const low = s.time <= 10;
  ctx.fillStyle = low ? '#ff6b7a' : '#ffd166';
  ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
  const sec = Math.ceil(s.time);
  ctx.fillText(`⏱ 0:${String(sec).padStart(2, '0')}`, 92, 46);
  ctx.fillStyle = '#b9c4e8';
  ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Best ${fmt(best)} points`, 92, 68);
  // time bar
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  rr(ctx, 92, 76, 156, 6, 3); ctx.fill();
  const tp = clamp(s.time / DURATION, 0, 1);
  const grad = ctx.createLinearGradient(92, 0, 248, 0);
  grad.addColorStop(0, low ? '#ff4d6a' : '#ffd166');
  grad.addColorStop(1, '#6affd6');
  ctx.fillStyle = grad;
  rr(ctx, 92, 76, Math.max(4, 156 * tp), 6, 3); ctx.fill();

  // score panel (top-center)
  glass(ctx, W / 2 - 150, 14, 300, 78, 18, { sheen: t * 0.3 });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${s.score}`, W / 2, 48);
  ctx.fillStyle = '#b9c4e8';
  ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`SCORE · MADE ${s.made}/${s.shots} · SWISH ${s.swishes}`, W / 2, 70);

  // combo panel (top-right, clear of corner buttons)
  glass(ctx, W - 440, 14, 290, 78, 18, { sheen: t * 0.3 });
  ctx.textAlign = 'right';
  ctx.fillStyle = s.combo >= 2 ? '#ff9a6b' : '#cfd8f5';
  ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(s.combo >= 2 ? `🔥 COMBO x${s.combo}` : 'COMBO x0', W - 168, 46);
  ctx.fillStyle = s.feverT > 0 ? '#ffb020' : '#b9c4e8';
  ctx.font = `700 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(s.feverT > 0 ? `🔥 FEVER x2 POINTS · ${s.feverT.toFixed(1)}s` : `Longest streak x${s.bestCombo} · 3 makes in a row for FEVER`, W - 168, 68);

}

function drawBanner(ctx: Ctx, text: string, tt: number) {
  ctx.save();
  ctx.globalAlpha = clamp(tt / 0.35, 0, 1);
  glowText(ctx, text, W / 2, 250, { size: 68, color: '#ffffff', glow: '#ff9a3d', blur: 28 });
  ctx.restore();
}

function drawDone(ctx: Ctx, t: number, s: BBState, px: number, py: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.66)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 330, 146, 660, 470, 28, {
    top: 'rgba(90,54,20,.92)', fill: 'rgba(16,10,8,.92)', bottom: 'rgba(6,4,4,.96)',
    border: 'rgba(255,200,110,.7)', glow: 'rgba(255,170,70,.32)', shadow: 40,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  glowText(ctx, '🏀 TIME UP!', W / 2, 218, { size: 52, color: '#ffd166', glow: '#ff9a3d', blur: 26 });
  drawAnimePortrait(ctx, BALLER, W / 2 - 248, 300, 86, {});
  drawAnimeChar(ctx, BALLER, W / 2 + 248, 350, 126, { pose: 'attack', facing: 'left', t: t + 0.4, cache: false });
  ctx.fillStyle = '#fff';
  ctx.font = `900 48px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${s.score} points`, W / 2, 292);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = `700 17.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Made ${s.made}/${s.shots} shots · Accuracy ${Math.round(accuracy(s) * 100)}% · Swish ${s.swishes}`, W / 2, 334);
  ctx.fillStyle = '#c9b99a';
  ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Longest make streak: x${s.bestCombo}`, W / 2, 364);
  drawButton(ctx, AGAIN_BTN, '🔄  Play again', { hover: inRect(AGAIN_BTN, px, py), size: 21, color: ['#c2541e', '#ff8a3d'] });
  drawButton(ctx, MENU_BTN, '🏠  Main menu', { hover: inRect(MENU_BTN, px, py), size: 17, color: ['#3a4160', '#565f86'] });
  ctx.restore();
}
