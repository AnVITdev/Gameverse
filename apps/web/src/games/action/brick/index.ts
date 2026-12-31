// Break Bricks — multi-level breakouts, hard/steel bricks, split ball items & long bars.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect, Particles, TAU,
  markPlayed, recordScore, fmt, rand,
} from '../../../engine/core';
import {
  LEVELS, POWER_INFO, PowerType, Brick, Ball, Field, buildBricks, breakableCount, levelClear,
  rollPower, ballSpeedForLevel, clampBallSpeed, splitBall, stepBalls,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const FIELD: Field = { left: 110, right: 1170, top: 96, bottom: 704 };
const PADDLE_Y = 662;
const PADDLE_H = 18;
const BASE_W = 150;
const WIDE_W = 240;
const BALL_R = 9;
const BRICK_W = 92, BRICK_H = 26, GAP_X = 9, GAP_Y = 8;
const FIELD_W = FIELD.right - FIELD.left;
const BRICK_OX = FIELD.left + (FIELD_W - (10 * BRICK_W + 9 * GAP_X)) / 2;
const BRICK_OY = 128;
const ROW_COLORS = ['#ff4d8d', '#ffb347', '#3df5ff', '#9d6bff', '#7dffb2', '#ffd166'];
const HERO: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'survival-hero')!;
  return {
    ...base,
    id: 'brick-hero',
    name: 'Brick Breaker',
    title: 'Neon Warrior',
    weapon: 'fist',
    colors: { ...base.colors, outfit: '#1f8aa8', outfit2: '#0d3b4e', accent: '#3df5ff', hair: '#c9f6ff' },
  };
})();

interface Drop { x: number; y: number; type: PowerType; t: number; }
interface Floater { x: number; y: number; text: string; color: string; t: number; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('brick');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.5, thr: 0.62, chroma: 0.3, scan: 0.03, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1, x: W / 2, y: H / 2 });

  type Phase = 'menu' | 'play' | 'pause' | 'over' | 'win';
  const g = {
    phase: 'menu' as Phase,
    levelIdx: 0,
    bricks: [] as Brick[],
    balls: [] as Ball[],
    drops: [] as Drop[],
    floats: [] as Floater[],
    paddle: { x: (FIELD.left + FIELD.right) / 2 - BASE_W / 2, y: PADDLE_Y, w: BASE_W, h: PADDLE_H },
    lives: 3,
    score: 0,
    best: store.get<number>('brick:best', 0),
    speed: 360,
    wideT: 0,
    slowT: 0,
    waiting: true,
    shake: 0,
    flash: 0,
    epoch: 0,
    trail: [] as { x: number; y: number }[],
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 62 };
  const pauseBtn: Rect = { x: W - 154, y: 24, w: 116, h: 42 };
  const resumeBtn: Rect = { x: W / 2 - 170, y: 350, w: 340, h: 58 };
  const quitBtn: Rect = { x: W / 2 - 170, y: 424, w: 340, h: 50 };
  const againBtn: Rect = { x: W / 2 - 170, y: 448, w: 340, h: 56 };
  const menuBtn2: Rect = { x: W / 2 - 170, y: 516, w: 340, h: 48 };

  function resetBall() {
    const b: Ball = {
      x: g.paddle.x + g.paddle.w / 2,
      y: g.paddle.y - BALL_R - 2,
      vx: 0, vy: 0, r: BALL_R, stuck: true,
    };
    g.balls = [b];
    g.waiting = true;
  }

  function startLevel() {
    g.epoch++;
    const lv = LEVELS[g.levelIdx];
    g.bricks = buildBricks(lv, BRICK_OX, BRICK_OY, BRICK_W, BRICK_H, GAP_X, GAP_Y);
    g.drops = [];
    g.floats = [];
    g.wideT = 0;
    g.slowT = 0;
    g.paddle.w = BASE_W;
    g.paddle.x = (FIELD.left + FIELD.right) / 2 - BASE_W / 2;
    g.speed = ballSpeedForLevel(g.levelIdx + 1);
    g.shake = 0;
    g.flash = 0;
    resetBall();
    g.phase = 'play';
  }

  function startGame() {
    g.levelIdx = 0;
    g.lives = 3;
    g.score = 0;
    g.best = store.get<number>('brick:best', 0);
    sfx.unlock();
    startLevel();
    sfx.tone(520, 0.08, 'triangle', 0.14);
  }

  function launch() {
    if (g.phase !== 'play' || !g.waiting) return;
    const b = g.balls[0];
    if (!b) return;
    b.stuck = false;
    const vx = g.speed * 0.4 * (Math.random() < 0.5 ? -1 : 1);
    b.vx = vx;
    b.vy = -Math.sqrt(Math.max(1, g.speed * g.speed - vx * vx));
    g.waiting = false;
    sfx.tone(620, 0.07, 'triangle', 0.14, 880);
  }

  function float(x: number, y: number, text: string, color: string) {
    g.floats.push({ x, y, text, color, t: 0 });
  }

  function applyPower(type: PowerType) {
    const info = POWER_INFO[type];
    const px = g.paddle.x + g.paddle.w / 2;
    if (type === 'multi') {
      const src = g.balls.find((b) => !b.stuck) ?? g.balls[0];
      if (src) {
        if (src.stuck) launch();
        const extra = splitBall({ ...src, stuck: false });
        g.balls.push(...extra);
        g.waiting = false;
      }
      float(px, g.paddle.y - 46, `${info.icon} ${info.name}!`, info.color);
    } else if (type === 'wide') {
      const c = g.paddle.x + g.paddle.w / 2;
      g.wideT = 12;
      g.paddle.w = WIDE_W;
      g.paddle.x = clamp(c - g.paddle.w / 2, FIELD.left, FIELD.right - g.paddle.w);
      float(px, g.paddle.y - 46, `${info.icon} ${info.name}!`, info.color);
    } else if (type === 'slow') {
      g.slowT = 10;
      float(px, g.paddle.y - 46, `${info.icon} ${info.name}!`, info.color);
    } else {
      g.lives = Math.min(5, g.lives + 1);
      float(px, g.paddle.y - 46, `${info.icon} ${info.name}!`, info.color);
    }
    parts.burst(px, g.paddle.y - 10, 20, { colors: [info.color, '#fff'], speed: 180, size: 4, life: 0.5 });
    sfx.tone(740, 0.09, 'triangle', 0.16, 980);
    cam.shake(0.16);
  }

  function brickColor(b: Brick): [string, string] {
    if (b.steel) return ['#9aa3bd', '#4a536e'];
    if (b.maxHp >= 3) return ['#c79bff', '#6b3fc4'];
    if (b.maxHp === 2) return ['#ffc66b', '#c97716'];
    const c = ROW_COLORS[b.row % ROW_COLORS.length];
    return [c, c];
  }

  function die() {
    g.lives--;
    cam.shake(0.55);
    sfx.noise(0.25, 0.26, 320, 0.8);
    if (g.lives <= 0) {
      g.phase = 'over';
      if (g.score > g.best) {
        g.best = g.score;
        store.set('brick:best', g.best);
      }
      recordScore('brick', g.score);
      sfx.tone(240, 0.4, 'sawtooth', 0.14, 70);
    } else {
      g.wideT = 0;
      g.paddle.w = BASE_W;
      resetBall();
      sfx.tone(300, 0.2, 'triangle', 0.12, 180);
    }
  }

  function update(dt: number) {
    g.shake = Math.max(0, g.shake - dt * 40);
    g.flash = Math.max(0, g.flash - dt * 3);
    cam.update(dt);
    parts.update(dt);
    for (const f of g.floats) f.t += dt;
    g.floats = g.floats.filter((f) => f.t < 1.1);
    if (g.phase !== 'play') return;

    // paddle input
    const speedMove = 940;
    if (st.keys.has('ArrowLeft') || st.keys.has('a')) g.paddle.x -= speedMove * dt;
    if (st.keys.has('ArrowRight') || st.keys.has('d')) g.paddle.x += speedMove * dt;
    if (st.ptr.y > 300 && st.ptr.x >= FIELD.left - 80 && st.ptr.x <= FIELD.right + 80) {
      g.paddle.x = st.ptr.x - g.paddle.w / 2;
    }
    g.paddle.x = clamp(g.paddle.x, FIELD.left, FIELD.right - g.paddle.w);

    // timers
    if (g.wideT > 0) {
      g.wideT -= dt;
      if (g.wideT <= 0) {
        const c = g.paddle.x + g.paddle.w / 2;
        g.paddle.w = BASE_W;
        g.paddle.x = clamp(c - g.paddle.w / 2, FIELD.left, FIELD.right - g.paddle.w);
      }
    }
    if (g.slowT > 0) g.slowT -= dt;

    if (g.waiting) {
      const b = g.balls[0];
      if (b) {
        b.x = g.paddle.x + g.paddle.w / 2;
        b.y = g.paddle.y - BALL_R - 2;
      }
      return;
    }

    // ball trail samples
    if (g.balls.length) {
      g.trail.push({ x: g.balls[0].x, y: g.balls[0].y });
      if (g.trail.length > 16) g.trail.shift();
    }

    // balls
    const res = stepBalls(g.balls, g.paddle, g.bricks, FIELD, dt);
    for (const b of g.balls) clampBallSpeed(b, g.speed * (g.slowT > 0 ? 0.68 : 1));
    if (res.paddleHits > 0) {
      sfx.tone(360, 0.05, 'triangle', 0.12, 440);
      g.flash = Math.max(g.flash, 0.25);
      cam.shake(0.07);
    }
    for (const br of res.hits) {
      if (br.steel) {
        sfx.noise(0.05, 0.1, 2400, 4);
        parts.burst(br.x + br.w / 2, br.y + br.h / 2, 4, { colors: ['#c9d2ea'], speed: 90, size: 2.5, life: 0.25 });
      }
    }
    for (const br of res.destroyed) {
      const cx = br.x + br.w / 2, cy = br.y + br.h / 2;
      const gain = br.maxHp * 10;
      g.score += gain;
      g.flash = Math.max(g.flash, 0.5);
      g.shake = Math.max(g.shake, 4);
      cam.shake(0.1 + (br.maxHp >= 3 ? 0.14 : 0));
      const col = brickColor(br)[0];
      parts.burst(cx, cy, 16, { colors: [col, '#fff', '#ffd166'], speed: 200, size: 4, life: 0.5, grav: 260 });
      if (g.score > g.best) {
        g.best = g.score;
        store.set('brick:best', g.best);
      }
      if (g.drops.length < 4) {
        const pw = rollPower(Math.random, 0.22);
        if (pw) g.drops.push({ x: cx, y: cy, type: pw, t: 0 });
      }
      sfx.tone(420 + Math.max(0, 4 - br.row) * 60 + br.maxHp * 40, 0.05, 'triangle', 0.14, 620);
    }

    // drops
    for (let i = g.drops.length - 1; i >= 0; i--) {
      const d = g.drops[i];
      d.y += 190 * dt;
      d.t += dt;
      const hit = d.y + 14 >= g.paddle.y && d.y - 14 <= g.paddle.y + g.paddle.h && d.x >= g.paddle.x - 12 && d.x <= g.paddle.x + g.paddle.w + 12;
      if (hit) {
        g.drops.splice(i, 1);
        applyPower(d.type);
      } else if (d.y > FIELD.bottom + 20) {
        g.drops.splice(i, 1);
      }
    }

    // lost ball
    if (res.lost > 0 && g.balls.length === 0) die();
    if (g.phase !== 'play') return;

    // level clear
    if (levelClear(g.bricks)) {
      if (g.levelIdx >= LEVELS.length - 1) {
        g.phase = 'win';
        if (g.score > g.best) {
          g.best = g.score;
          store.set('brick:best', g.best);
        }
        recordScore('brick', g.score);
        sfx.tone(523, 0.14, 'triangle', 0.18);
        sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
        sfx.tone(784, 0.26, 'triangle', 0.18, undefined, 0.24);
      } else {
        g.levelIdx++;
        float(W / 2, 360, `Level ${g.levelIdx + 1}: ${LEVELS[g.levelIdx].name}!`, '#ffd166');
        sfx.tone(660, 0.1, 'triangle', 0.16);
        sfx.tone(880, 0.18, 'triangle', 0.16, undefined, 0.09);
        startLevel();
      }
    }
  }

  const stop = runLoop((dt, t) => {
    // input
    if (g.phase === 'play') {
      if (st.pressed.has('p') || st.pressed.has('Escape')) {
        g.phase = 'pause';
        st.pressed.clear();
      }
      if (st.pressed.has(' ') || st.pressed.has('ArrowUp') || st.pressed.has('w')) launch();
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has('Escape') || st.pressed.has(' ')) {
        g.phase = 'play';
        st.pressed.clear();
      }
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) startGame();
        continue;
      }
      if (g.phase === 'play') {
        if (inRect(pauseBtn, c.x, c.y)) {
          g.phase = 'pause';
          continue;
        }
        if (g.waiting && c.y > 120) launch();
        continue;
      }
      if (g.phase === 'pause') {
        if (inRect(resumeBtn, c.x, c.y)) g.phase = 'play';
        else if (inRect(quitBtn, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (g.phase === 'over' || g.phase === 'win') {
        if (inRect(againBtn, c.x, c.y)) startGame();
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
      }
    }

    update(dt);

    ctx.save();
    ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
    ctx.rotate(cam.roll);
    ctx.translate(-W / 2, -H / 2);
    if (g.shake > 0) ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake));
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.34 : 0.66 });
    motes(ctx, W, H, t, { colors: ['#3df5ff', '#ff4d8d', '#ffd166'], n: 36, seed: 4, rise: 14 });

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.3)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 370, 64, 740, 592, 26, { top: 'rgba(24,38,96,.9)', fill: 'rgba(10,14,38,.88)', bottom: 'rgba(5,7,20,.95)', border: 'rgba(90,200,255,.55)', glow: 'rgba(61,245,255,.25)', sheen: t, shadow: 42 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const tg = ctx.createLinearGradient(0, 108, 0, 174);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.5, '#9df3ff');
      tg.addColorStop(1, '#3df5ff');
      ctx.save();
      ctx.shadowColor = '#3df5ff';
      ctx.shadowBlur = 28;
      ctx.fillStyle = tg;
      ctx.font = `900 62px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🧱 BRICK BREAKER', W / 2, 164);
      ctx.restore();
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${LEVELS.length} stages · tough bricks need several hits · steel bricks are indestructible · multi-ball & long paddle`, W / 2, 208);
      ctx.fillStyle = '#9aa6dd';
      ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Move the paddle with mouse / finger or ← → keys · Space or click to launch the ball · P / Esc to pause', W / 2, 238);
      const keys: PowerType[] = ['multi', 'wide', 'slow', 'life'];
      keys.forEach((k, i) => {
        const info = POWER_INFO[k];
        const y = 292 + i * 38;
        ctx.fillStyle = info.color;
        ctx.font = `900 18px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(`${info.icon}  ${info.name}`, W / 2 - 12, y);
        ctx.fillStyle = '#aeb8e8';
        ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(info.desc, W / 2 + 14, y);
      });
      drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 22, color: ['#0f7a8a', '#16b6c9'] });
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`Your best: ${fmt(g.best)} points`, W / 2, 612);
      drawAnimeChar(ctx, HERO, W / 2 + 454, 630, 140, { pose: 'idle', facing: 'left', t, cache: false });
    } else {
      // HUD
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🧱 BRICK BREAKER', 38, 44);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Level ${g.levelIdx + 1}/${LEVELS.length}: ${LEVELS[g.levelIdx].name}  ·  Bricks left: ${breakableCount(g.bricks)}`, 38, 70);
      // score & lives chips
      glass(ctx, 350, 16, 150, 56, 12, { top: 'rgba(30,46,104,.9)', fill: 'rgba(10,16,42,.88)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(110,160,255,.3)', shadow: 0 });
      glass(ctx, 512, 16, 150, 56, 12, { top: 'rgba(30,46,104,.9)', fill: 'rgba(10,16,42,.88)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(110,160,255,.3)', shadow: 0 });
      ctx.textAlign = 'center';
      ctx.fillStyle = '#93a0e0';
      ctx.font = `700 11px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('SCORE', 425, 34);
      ctx.fillText('BEST', 587, 34);
      ctx.fillStyle = '#3df5ff';
      ctx.font = `900 23px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(fmt(g.score), 425, 60);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(fmt(g.best), 587, 60);
      // lives
      glass(ctx, 674, 16, 130, 56, 12, { top: 'rgba(30,46,104,.9)', fill: 'rgba(10,16,42,.88)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(110,160,255,.3)', shadow: 0 });
      ctx.fillStyle = '#93a0e0';
      ctx.font = `700 11px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('LIVES', 739, 34);
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ff8fa3';
      ctx.fillText('❤'.repeat(Math.max(0, g.lives)), 739, 60);
      drawButton(ctx, pauseBtn, '⏸ Paused', { hover: inRect(pauseBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4160', '#565f86'] });

      // field
      glass(ctx, FIELD.left - 10, FIELD.top - 8, FIELD_W + 20, FIELD.bottom - FIELD.top + 18, 16, { top: 'rgba(18,26,66,.94)', fill: 'rgba(8,12,32,.95)', bottom: 'rgba(4,6,18,.97)', border: 'rgba(90,150,255,.35)', shadow: 28 });
      // bricks (2.5D neon crystals)
      for (const br of g.bricks) {
        if (!br.alive) continue;
        const [c1, c2] = brickColor(br);
        drawNeonBrick(ctx, br.x, br.y, br.w, br.h, c1, c2, br, t);
      }
      // drops
      for (const d of g.drops) {
        const info = POWER_INFO[d.type];
        const bob = Math.sin(d.t * 8) * 2;
        ctx.save();
        ctx.shadowColor = info.color;
        ctx.shadowBlur = 16;
        rr(ctx, d.x - 26, d.y - 13 + bob, 52, 26, 13);
        ctx.fillStyle = 'rgba(10,14,34,.92)';
        ctx.fill();
        ctx.strokeStyle = info.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = info.color;
        ctx.font = `800 14px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${info.icon} ${info.name}`, d.x, d.y + 1 + bob);
        ctx.restore();
      }
      // paddle
      ctx.save();
      const pw = g.paddle.w;
      const pg = ctx.createLinearGradient(0, g.paddle.y, 0, g.paddle.y + g.paddle.h);
      if (g.wideT > 0) {
        pg.addColorStop(0, '#b6ffd4');
        pg.addColorStop(0.5, '#3fe08f');
        pg.addColorStop(1, '#178a55');
      } else {
        pg.addColorStop(0, '#c4f6ff');
        pg.addColorStop(0.5, '#3da8ff');
        pg.addColorStop(1, '#1c4fc0');
      }
      // extruded front thickness
      ctx.fillStyle = g.wideT > 0 ? '#0f5a36' : '#12336e';
      rr(ctx, g.paddle.x + 2, g.paddle.y + 7, pw - 4, g.paddle.h - 2, 9);
      ctx.fill();
      ctx.shadowColor = g.wideT > 0 ? '#3fe08f' : '#4dd6ff';
      ctx.shadowBlur = 20;
      rr(ctx, g.paddle.x, g.paddle.y, pw, g.paddle.h, 9);
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      rr(ctx, g.paddle.x + 6, g.paddle.y + 3, pw - 12, 5, 3);
      ctx.fill();
      ctx.restore();
      // ball trail
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < g.trail.length; i++) {
        const tp = g.trail[i];
        const a = (i / g.trail.length) * 0.35;
        ctx.fillStyle = g.slowT > 0 ? `rgba(255,220,120,${a.toFixed(3)})` : `rgba(110,225,255,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 2 + (i / g.trail.length) * 7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // paddle cast shadow on the floor
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      rr(ctx, g.paddle.x + 6, g.paddle.y + g.paddle.h + 5, pw - 6, 8, 5);
      ctx.fill();
      // balls
      for (const b of g.balls) {
        ctx.save();
        ctx.shadowColor = g.slowT > 0 ? '#ffd166' : '#6fe6ff';
        ctx.shadowBlur = 22;
        const bg = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, b.r + 2);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.45, g.slowT > 0 ? '#ffe08a' : '#8fe9ff');
        bg.addColorStop(1, g.slowT > 0 ? '#e0a020' : '#1f7dff');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // floats
      for (const f of g.floats) {
        const a = clamp(1 - f.t / 1.1, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,.8)';
        ctx.shadowBlur = 8;
        ctx.fillText(f.text, f.x, f.y - f.t * 46);
        ctx.restore();
      }
      parts.draw(ctx);
      if (g.waiting && g.phase === 'play') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(200,220,255,.75)';
        ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('Press Space or click the court to launch the ball', W / 2, g.paddle.y - 56 + Math.sin(t * 4) * 3);
      }

      if (g.phase === 'pause') {
        ctx.fillStyle = 'rgba(4,6,16,.62)';
        ctx.fillRect(0, 0, W, H);
        glass(ctx, W / 2 - 300, 180, 600, 330, 26, { top: 'rgba(34,48,110,.9)', fill: 'rgba(12,16,44,.88)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(120,160,255,.45)', glow: 'rgba(61,245,255,.2)', shadow: 36 });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, 'PAUSED', W / 2, 286, { size: 46, color: '#eafcff', glow: '#3df5ff', blur: 24 });
        ctx.fillStyle = '#9aa6dd';
        ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('Take a break, then keep breaking!', W / 2, 324);
        drawButton(ctx, resumeBtn, '▶  Continue', { hover: inRect(resumeBtn, st.ptr.x, st.ptr.y), size: 20 });
        drawButton(ctx, quitBtn, '🏠  Main menu', { hover: inRect(quitBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#3a4160', '#565f86'] });
      } else if (g.phase === 'over' || g.phase === 'win') {
        ctx.fillStyle = 'rgba(4,6,16,.58)';
        ctx.fillRect(0, 0, W, H);
        const win = g.phase === 'win';
        glass(ctx, W / 2 - 310, 180, 620, 400, 26, {
          top: win ? 'rgba(84,62,24,.92)' : 'rgba(70,26,40,.92)',
          fill: 'rgba(14,12,20,.9)', bottom: 'rgba(6,6,10,.95)',
          border: win ? 'rgba(255,210,100,.75)' : 'rgba(255,120,140,.65)',
          glow: win ? 'rgba(255,200,90,.35)' : 'rgba(255,90,110,.25)', shadow: 36,
        });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, win ? '🏆 ALL STAGES CLEARED!' : '💥 OUT OF LIVES!', W / 2, 268, { size: 44, color: win ? '#ffd166' : '#fff', glow: win ? '#ffb020' : '#ff5a6a', blur: 24 });
        drawAnimePortrait(ctx, HERO, W / 2 - 256, 300, 88, {});
        drawAnimeChar(ctx, HERO, W / 2 + 256, 350, 120, { pose: win ? 'attack' : 'hurt', facing: 'left', t, cache: false });
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `700 24px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`${fmt(g.score)} points`, W / 2, 326);
        ctx.fillStyle = '#9aa6dd';
        ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(win ? `You cleared ${LEVELS.length} stages  ·  Best: ${fmt(g.best)}` : `To stage ${g.levelIdx + 1}/${LEVELS.length}  ·  Best: ${fmt(g.best)}`, W / 2, 360);
        drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#0f7a8a', '#16b6c9'] });
        drawButton(ctx, menuBtn2, '🏠  Main menu', { hover: inRect(menuBtn2, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4160', '#565f86'] });
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    fx.render(t, { bloom: 0.5 + g.flash * 0.15, chroma: 0.3 + g.flash * 0.3, flash: g.flash * 0.12, glitch: clamp(g.shake / 8, 0, 1) * 0.25 });
    st.endFrame();
  });

  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void startBtn;
}


/** 2.5D neon crystal brick: contact shadow, dark side face, glossy top, inner light, cracks, rivets. */
function drawNeonBrick(ctx: Ctx, x: number, y: number, w: number, h: number, c1: string, c2: string, br: Brick, t: number) {
  const th = 6;
  const rad = 7;
  // contact shadow
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  rr(ctx, x + 3, y + h - 2, w - 2, 6, 5);
  ctx.fill();

  // side face (extrusion)
  const side = ctx.createLinearGradient(0, y + h - th, 0, y + h + 2);
  side.addColorStop(0, c2);
  side.addColorStop(1, 'rgba(6,8,22,.9)');
  rr(ctx, x, y + h - th - 3, w, th + 5, rad * 0.8);
  ctx.fillStyle = side;
  ctx.fill();

  // top face
  const topH = h - th;
  rr(ctx, x, y, w, topH, rad);
  const gg = ctx.createLinearGradient(x, y, x, y + topH);
  gg.addColorStop(0, c1);
  gg.addColorStop(0.55, c2);
  gg.addColorStop(1, c2);
  ctx.save();
  ctx.shadowColor = br.steel ? 'rgba(160,180,230,.5)' : c1;
  ctx.shadowBlur = br.steel ? 6 : 14;
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.restore();

  // glossy top band + sheen sweep
  ctx.save();
  rr(ctx, x, y, w, topH, rad);
  ctx.clip();
  const hi = ctx.createLinearGradient(0, y, 0, y + topH * 0.55);
  hi.addColorStop(0, 'rgba(255,255,255,.42)');
  hi.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hi;
  ctx.fillRect(x, y, w, topH * 0.55);
  const k = ((Math.sin(t * 1.6 + x * 0.02 + y * 0.05) + 1) / 2) * 1.4 - 0.2;
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath();
  ctx.moveTo(x + w * k, y);
  ctx.lineTo(x + w * (k + 0.14), y);
  ctx.lineTo(x + w * (k - 0.1), y + topH);
  ctx.lineTo(x + w * (k - 0.24), y + topH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // bevel border
  ctx.strokeStyle = br.steel ? 'rgba(220,230,255,.6)' : 'rgba(255,255,255,.45)';
  ctx.lineWidth = 1.5;
  rr(ctx, x + 0.75, y + 0.75, w - 1.5, topH - 1.5, rad);
  ctx.stroke();

  if (br.steel) {
    // metal plate rivets
    ctx.fillStyle = 'rgba(20,26,44,.75)';
    for (const [dx, dy] of [[9, 7], [w - 9, 7], [9, topH - 7], [w - 9, topH - 7]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.2, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (const [dx, dy] of [[8.4, 6.4], [w - 9.6, 6.4]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 0.9, 0, TAU); ctx.fill();
    }
  } else if (br.hp < br.maxHp) {
    // cracks
    ctx.strokeStyle = 'rgba(10,8,20,.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.3, y + 3);
    ctx.lineTo(x + w * 0.42, y + topH * 0.55);
    ctx.lineTo(x + w * 0.34, y + topH - 3);
    ctx.moveTo(x + w * 0.65, y + 2);
    ctx.lineTo(x + w * 0.58, y + topH * 0.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.3 + 1.2, y + 3.5);
    ctx.lineTo(x + w * 0.42 + 1.2, y + topH * 0.55);
    ctx.stroke();
  }
  if (!br.steel && br.maxHp > 1) {
    // hp pip badge
    ctx.fillStyle = 'rgba(16,12,28,.78)';
    ctx.beginPath();
    ctx.arc(x + w - 13, y + topH / 2, 9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `900 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(br.hp), x + w - 13, y + topH / 2 + 0.5);
  }
}
