// Rắn Thần — rắn săn mồi neon: combo, cổng dịch chuyển, chướng ngại vật, sức mạnh.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, recordDaily, seededRng, seedForDate, randInt, rand, choice, backdrop, fmt,
} from '../../../engine/core';
import {
  DIRS4, POW_INFO, Putype, Cell, Portal, Food, Pow, Floater, canTurn, scoreGain, stepSnake, stepTimeFor, addScore,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const CELL = 40, COLS = 24, ROWS = 15, BX = 160, BY = 96;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('snake');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.6, thr: 0.6, chroma: 0.4, scan: 0.06, grain: 0.04, vig: 0.18, sat: 1.12, con: 1.05 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    daily: false,
    dailyRecorded: false,
    snake: [] as Cell[],
    dir: [1, 0] as [number, number],
    queue: [] as [number, number][],
    tick: 0,
    stepTime: 0.15,
    foods: [] as Food[],
    pows: [] as Pow[],
    walls: [] as Cell[],
    portals: [] as Portal[],
    score: 0,
    apples: 0,
    level: 1,
    best: store.get<number>('snake:best', 0),
    top: store.get<number[]>('snake:top', []),
    combo: 0,
    comboT: 0,
    powers: { phase: 0, slow: 0, x2: 0 },
    goldenT: 14,
    powT: 9,
    floats: [] as Floater[],
    shake: 0,
    deathT: 0,
    grow: 0,
    epoch: 0,
    swipe: null as { x: number; y: number } | null,
    pulses: [] as { x: number; y: number; r: number; color: string; t: number }[],
    heartT: 0,
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: g.epoch });

  const startBtn: Rect = { x: W / 2 - 170, y: 486, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 170, y: 468, w: 340, h: 60 };
  const pauseBtn: Rect = { x: W / 2 - 170, y: 350, w: 340, h: 58 };
  const quitBtn: Rect = { x: W / 2 - 170, y: 424, w: 340, h: 58 };

  let rng: () => number = Math.random;
  const rndInt = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const rnd = (a = 1, b?: number) => (b === undefined ? rng() * a : a + rng() * (b - a));
  const dailyBestKey = () => 'snake:daily:' + seedForDate();

  const cx = (c: Cell) => BX + c.x * CELL + CELL / 2;
  const cy = (c: Cell) => BY + c.y * CELL + CELL / 2;

  function occupied(x: number, y: number): boolean {
    if (g.snake.some((s) => s.x === x && s.y === y)) return true;
    if (g.walls.some((s) => s.x === x && s.y === y)) return true;
    if (g.foods.some((s) => s.x === x && s.y === y)) return true;
    if (g.pows.some((s) => s.x === x && s.y === y)) return true;
    if (g.portals.some((p) => (p.a.x === x && p.a.y === y) || (p.b.x === x && p.b.y === y))) return true;
    return false;
  }
  function freeCell(minHeadDist = 4): Cell | null {
    const head = g.snake[0];
    for (let i = 0; i < 400; i++) {
      const x = rndInt(0, COLS - 1), y = rndInt(0, ROWS - 1);
      if (occupied(x, y)) continue;
      if (head && Math.abs(x - head.x) + Math.abs(y - head.y) < minHeadDist) continue;
      return { x, y };
    }
    return null;
  }
  function float(x: number, y: number, text: string, color: string) {
    g.floats.push({ x, y, text, t: 0, color });
  }

  function addApple() {
    const c = freeCell(3);
    if (c) g.foods.push({ x: c.x, y: c.y, kind: 'apple', ttl: 0 });
  }

  function newGame(daily = false) {
    g.epoch++;
    timers.length = 0;
    g.daily = daily;
    g.dailyRecorded = false;
    rng = daily ? seededRng(seedForDate()) : Math.random;
    g.best = store.get<number>(daily ? dailyBestKey() : 'snake:best', 0);
    g.top = store.get<number[]>('snake:top', []);
    g.snake = [{ x: 9, y: 7 }, { x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }];
    g.dir = [1, 0];
    g.queue = [];
    g.tick = 0;
    g.stepTime = 0.15;
    g.foods = [];
    g.pows = [];
    g.walls = [];
    g.floats = [];
    g.pulses = [];
    g.score = 0;
    g.apples = 0;
    g.level = 1;
    g.combo = 0;
    g.comboT = 0;
    g.powers = { phase: 0, slow: 0, x2: 0 };
    g.goldenT = 12;
    g.powT = 8;
    g.shake = 0;
    g.deathT = 0;
    g.grow = 0;
    // portals: 2 pairs
    g.portals = [];
    const pcols = ['#ff9f43', '#4dd6ff'];
    for (let k = 0; k < 2; k++) {
      const a = freeCell(5), b = freeCell(5);
      if (a && b) g.portals.push({ a, b, color: pcols[k] });
    }
    // initial walls
    for (let k = 0; k < 4; k++) {
      const c = freeCell(6);
      if (c) g.walls.push(c);
    }
    addApple();
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
  }

  function turn(dx: number, dy: number) {
    const last = g.queue.length ? g.queue[g.queue.length - 1] : g.dir;
    if (canTurn(last, dx, dy) && g.queue.length < 2) g.queue.push([dx, dy]);
  }

  function growWalls(n: number) {
    for (let k = 0; k < n && g.walls.length < 20; k++) {
      const c = freeCell(6);
      if (c) g.walls.push(c);
    }
  }

  function step() {
    if (g.queue.length) g.dir = g.queue.shift()!;
    const out = stepSnake(
      { snake: g.snake, grow: g.grow, foods: g.foods, walls: g.walls, portals: g.portals, phasePower: g.powers.phase > 0 },
      g.dir,
    );
    if (out.enter) {
      g.pulses.push({ x: cx(out.enter), y: cy(out.enter), r: 10, color: '#fff', t: 0 });
      sfx.tone(500, 0.12, 'sine', 0.14, 1100);
    }
    if (out.dead) return die(out.hunt.x, out.hunt.y);
    g.snake = out.body;
    g.grow = out.grow;
    const nx = out.hunt.x, ny = out.hunt.y;
    if (out.teleported) g.pulses.push({ x: cx({ x: nx, y: ny }), y: cy({ x: nx, y: ny }), r: 10, color: '#fff', t: 0 });
    // eat food
    if (out.ate) {
      const f = out.ate;
      g.foods.splice(g.foods.indexOf(f), 1);
      g.combo = g.comboT > 0 ? Math.min(5, g.combo + 1) : 1;
      g.comboT = 2.8;
      const gain = scoreGain(f.kind, g.level, g.combo, g.powers.x2 > 0);
      g.score += gain;
      const col = f.kind === 'golden' ? '#ffd166' : '#ff5a6a';
      float(cx({ x: nx, y: ny }), cy({ x: nx, y: ny }) - 10, `+${gain}`, col);
      parts.burst(cx({ x: nx, y: ny }), cy({ x: nx, y: ny }), f.kind === 'golden' ? 30 : 16, { colors: [col, '#fff', '#ffd166'], speed: 200, size: 4.5, life: 0.5 });
      if (g.combo > 1) float(cx({ x: nx, y: ny }), cy({ x: nx, y: ny }) - 40, `Combo ×${g.combo}!`, '#8fe3ff');
      sfx.tone(f.kind === 'golden' ? 880 : 620 + g.combo * 60, 0.09, 'triangle', 0.18);
      if (f.kind === 'apple') {
        g.apples++;
        const nl = 1 + Math.floor(g.apples / 4);
        if (nl > g.level) {
          g.level = nl;
          g.stepTime = stepTimeFor(g.level);
          growWalls(2);
          float(BX + (COLS * CELL) / 2, BY + 40, `Lv ${g.level}!`, '#ffd166');
          sfx.tone(660, 0.1, 'triangle', 0.16);
          sfx.tone(880, 0.16, 'triangle', 0.16, undefined, 0.08);
        }
        // combo growth
        if (g.combo >= 3) g.grow += 1;
        addApple();
      } else {
        g.goldenT = rnd(16, 24);
      }
    }
    // eat powerup
    const pi = g.pows.findIndex((p) => p.x === nx && p.y === ny);
    if (pi >= 0) {
      const p = g.pows[pi];
      g.pows.splice(pi, 1);
      const info = POW_INFO[p.type];
      float(cx({ x: nx, y: ny }), cy({ x: nx, y: ny }) - 16, info.name + '!', info.color);
      parts.burst(cx({ x: nx, y: ny }), cy({ x: nx, y: ny }), 26, { colors: [info.color, '#fff'], speed: 220, size: 5, life: 0.6 });
      sfx.tone(700, 0.1, 'triangle', 0.16);
      sfx.tone(1050, 0.18, 'triangle', 0.16, undefined, 0.08);
      if (p.type === 'shrink') {
        const cut = Math.min(4, g.snake.length - 2);
        g.snake.length -= cut;
        g.score += 30;
      } else {
        g.powers[p.type] = p.type === 'x2' ? 9 : 7;
      }
      g.powT = rnd(10, 16);
    }
  }

  function die(hx: number, hy: number) {
    g.phase = 'over';
    g.deathT = 0;
    g.shake = 16;
    if (g.score > g.best) {
      g.best = g.score;
      store.set(g.daily ? dailyBestKey() : 'snake:best', g.best);
    }
    if (!g.daily) {
      g.top = addScore(g.top, g.score);
      store.set('snake:top', g.top);
    }
    recordScore('snake', g.score);
    if (g.daily && !g.dailyRecorded) {
      g.dailyRecorded = true;
      recordDaily();
    }
    const tx = clamp(hx, 0, COLS - 1), ty = clamp(hy, 0, ROWS - 1);
    const px = BX + (tx + 0.5) * CELL, py = BY + (ty + 0.5) * CELL;
    parts.burst(px, py, 46, { colors: ['#3df5ff', '#a24bff', '#ff5a8a', '#fff'], speed: 320, size: 5.5, life: 0.9 });
    sfx.noise(0.3, 0.3, 500, 0.9);
    sfx.tone(360, 0.4, 'sawtooth', 0.18, 70);
  }

  function update(dt: number, t: number) {
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (tm.ep !== g.epoch) {
        timers.splice(i, 1);
        continue;
      }
      tm.t -= dt;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        tm.fn();
      }
    }
    g.shake = Math.max(0, g.shake - dt * 40);
    g.heartT = Math.max(0, g.heartT - dt);
    if (g.phase === 'play' && g.combo >= 4 && g.heartT <= 0) { g.heartT = 0.8; sfx.tone(110, 0.08, 'sine', 0.1, 90); }
    parts.update(dt);
    for (const f of g.floats) f.t += dt;
    g.floats = g.floats.filter((f) => f.t < 1.2);
    for (const p of g.pulses) p.t += dt;
    g.pulses = g.pulses.filter((p) => p.t < 0.6);
    if (g.phase === 'over') {
      g.deathT += dt;
      return;
    }
    if (g.phase !== 'play') return;
    // timers
    for (const k of ['phase', 'slow', 'x2'] as const) g.powers[k] = Math.max(0, g.powers[k] - dt);
    g.comboT = Math.max(0, g.comboT - dt);
    if (g.comboT <= 0) g.combo = 0;
    // golden & powerup spawning
    g.goldenT -= dt;
    if (g.goldenT <= 0) {
      g.goldenT = 20;
      if (!g.foods.some((f) => f.kind === 'golden')) {
        const c = freeCell(4);
        if (c) {
          g.foods.push({ x: c.x, y: c.y, kind: 'golden', ttl: 9 });
          float(cx(c), cy(c) - 12, 'Gold!', '#ffd166');
        }
      }
    }
    for (const f of g.foods) if (f.kind === 'golden') f.ttl -= dt;
    g.foods = g.foods.filter((f) => f.kind !== 'golden' || f.ttl > 0);
    g.powT -= dt;
    if (g.powT <= 0) {
      g.powT = rnd(11, 16);
      if (g.pows.length < 2) {
        const c = freeCell(4);
        if (c) {
          const r = rng();
          const type: Putype = r < 0.3 ? 'phase' : r < 0.55 ? 'slow' : r < 0.8 ? 'x2' : 'shrink';
          g.pows.push({ x: c.x, y: c.y, type, ttl: 10 });
        }
      }
    }
    for (const p of g.pows) p.ttl -= dt;
    g.pows = g.pows.filter((p) => p.ttl > 0);
    // movement ticks
    g.tick += dt;
    const stepDur = g.stepTime * (g.powers.slow > 0 ? 1.65 : 1);
    while (g.tick >= stepDur && g.phase === 'play') {
      g.tick -= stepDur;
      step();
      if (g.phase !== 'play') break;
    }
    void t;
  }

  // ---------- render ----------
  function drawBoard(t: number) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 16;
    rr(ctx, BX - 12, BY - 12, COLS * CELL + 24, ROWS * CELL + 24, 22);
    const bg = ctx.createLinearGradient(BX, BY, BX + COLS * CELL, BY + ROWS * CELL);
    bg.addColorStop(0, 'rgba(15,21,60,.94)');
    bg.addColorStop(0.5, 'rgba(9,13,38,.94)');
    bg.addColorStop(1, 'rgba(22,13,50,.94)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();
    // checker cells for depth
    ctx.save();
    rr(ctx, BX, BY, COLS * CELL, ROWS * CELL, 14);
    ctx.clip();
    ctx.fillStyle = 'rgba(150, 180, 255, .035)';
    for (let yy = 0; yy < ROWS; yy++) {
      for (let xx = (yy % 2); xx < COLS; xx += 2) ctx.fillRect(BX + xx * CELL, BY + yy * CELL, CELL, CELL);
    }
    ctx.restore();
    // grid
    ctx.save();
    rr(ctx, BX, BY, COLS * CELL, ROWS * CELL, 14);
    ctx.clip();
    ctx.strokeStyle = 'rgba(110, 140, 255, .07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(BX + x * CELL + 0.5, BY);
      ctx.lineTo(BX + x * CELL + 0.5, BY + ROWS * CELL);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(BX, BY + y * CELL + 0.5);
      ctx.lineTo(BX + COLS * CELL, BY + y * CELL + 0.5);
      ctx.stroke();
    }
    // ambient glow orbs
    const og = ctx.createRadialGradient(BX + 200, BY + 120, 20, BX + 200, BY + 120, 380);
    og.addColorStop(0, 'rgba(60, 140, 255, .1)');
    og.addColorStop(1, 'rgba(60, 140, 255, 0)');
    ctx.fillStyle = og;
    ctx.fillRect(BX, BY, COLS * CELL, ROWS * CELL);
    const og2 = ctx.createRadialGradient(BX + COLS * CELL - 160, BY + ROWS * CELL - 100, 20, BX + COLS * CELL - 160, BY + ROWS * CELL - 100, 380);
    og2.addColorStop(0, 'rgba(190, 70, 255, .12)');
    og2.addColorStop(1, 'rgba(190, 70, 255, 0)');
    ctx.fillStyle = og2;
    ctx.fillRect(BX, BY, COLS * CELL, ROWS * CELL);

    // portals
    for (const p of g.portals) {
      for (const c of [p.a, p.b]) {
        const x = cx(c), y = cy(c);
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(0, 0, 14 - k * 4, t * (2 + k) + k, t * (2 + k) + k + 2.2);
          ctx.stroke();
        }
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 5);
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    // pulses
    for (const p of g.pulses) {
      const k = p.t / 0.6;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + k * 46, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // walls
    for (const w of g.walls) {
      const x = BX + w.x * CELL, y = BY + w.y * CELL;
      rr(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 8);
      const wg = ctx.createLinearGradient(x, y, x + CELL, y + CELL);
      wg.addColorStop(0, '#4a5580');
      wg.addColorStop(0.5, '#2a3158');
      wg.addColorStop(1, '#161b38');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(160, 190, 255, .28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 14);
      ctx.lineTo(x + 18, y + 22);
      ctx.lineTo(x + 14, y + 30);
      ctx.stroke();
    }
    // foods
    for (const f of g.foods) {
      const x = cx(f), y = cy(f);
      if (f.kind === 'apple') {
        const pulse = 1 + 0.08 * Math.sin(t * 6 + f.x);
        ctx.save();
        ctx.shadowColor = '#ff4d5e';
        ctx.shadowBlur = 18;
        const ag = ctx.createRadialGradient(x - 5, y - 6, 1, x, y + 1, 15 * pulse);
        ag.addColorStop(0, '#ffd0d5');
        ag.addColorStop(0.3, '#ff5a6a');
        ag.addColorStop(1, '#a3122a');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(x, y + 1, 13 * pulse, 0, TAU);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#5ad46a';
        ctx.beginPath();
        ctx.ellipse(x + 5, y - 13, 6, 3, -0.6, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#7a4a2a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 11);
        ctx.lineTo(x + 1, y - 16);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        ctx.beginPath();
        ctx.ellipse(x - 5, y - 4, 3.5, 2.2, -0.6, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else {
        const pulse = 1 + 0.12 * Math.sin(t * 9);
        const blink = f.ttl < 3 && Math.floor(t * 8) % 2 === 0 ? 0.4 : 1;
        ctx.save();
        ctx.globalAlpha = blink;
        ctx.translate(x, y);
        ctx.scale(pulse, pulse);
        ctx.rotate(t * 1.5);
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rad = k % 2 === 0 ? 16 : 7;
          const an = -Math.PI / 2 + (k * Math.PI) / 5;
          ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad);
        }
        ctx.closePath();
        const gg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
        gg.addColorStop(0, '#fffbe0');
        gg.addColorStop(0.5, '#ffd166');
        gg.addColorStop(1, '#e08a1e');
        ctx.fillStyle = gg;
        ctx.fill();
        ctx.restore();
      }
    }
    // powerups
    for (const p of g.pows) {
      const x = cx(p), y = cy(p) + Math.sin(t * 4 + p.x) * 3;
      const info = POW_INFO[p.type];
      const blink = p.ttl < 3 && Math.floor(t * 8) % 2 === 0 ? 0.4 : 1;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.shadowColor = info.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, TAU);
      ctx.fillStyle = 'rgba(10, 14, 34, .9)';
      ctx.fill();
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = info.color;
      ctx.font = `800 ${p.type === 'x2' ? 15 : 18}px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.icon, x, y + 1);
      ctx.restore();
    }
    // snake
    const n = g.snake.length;
    const phaseA = g.powers.phase > 0;
    ctx.save();
    if (phaseA) ctx.globalAlpha = 0.62;
    for (let i = n - 1; i >= 0; i--) {
      const s = g.snake[i];
      const x = BX + s.x * CELL, y = BY + s.y * CELL;
      const k = n === 1 ? 0 : i / (n - 1);
      // gradient cyan → violet → pink
      let col: string;
      if (k < 0.5) {
        const u = k * 2;
        col = `rgb(${Math.round(lerp(61, 162, u))}, ${Math.round(lerp(245, 75, u))}, ${Math.round(lerp(255, 255, u))})`;
      } else {
        const u = (k - 0.5) * 2;
        col = `rgb(${Math.round(lerp(162, 255, u))}, ${Math.round(lerp(75, 90, u))}, ${Math.round(lerp(255, 138, u))})`;
      }
      const pad = i === 0 ? 3 : 4.5;
      ctx.shadowColor = col;
      ctx.shadowBlur = i < 6 ? 14 : 6;
      rr(ctx, x + pad, y + pad, CELL - pad * 2, CELL - pad * 2, i === 0 ? 12 : 10);
      ctx.fillStyle = col;
      ctx.fill();
      if (i === 0) {
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        rr(ctx, x + 8, y + 8, CELL - 16, 9, 5);
        ctx.fill();
        // eyes
        const dx = g.dir[0], dy = g.dir[1];
        const ex = x + CELL / 2 + dx * 5, ey = y + CELL / 2 + dy * 5;
        const px2 = -dy * 6, py2 = dx * 6;
        for (const sgn of [-1, 1]) {
          const x2 = ex + px2 * sgn, y2 = ey + py2 * sgn;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(x2, y2, 4.6, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#0a0a14';
          ctx.beginPath();
          ctx.arc(x2 + dx * 1.8, y2 + dy * 1.8, 2.4, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    // floaters
    for (const f of g.floats) {
      const a = clamp(1 - f.t / 1.2, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = 8;
      ctx.fillText(f.text, f.x, f.y - f.t * 44);
      ctx.restore();
    }
    parts.draw(ctx);
    ctx.restore();
    ctx.save();
    const rim = ctx.createLinearGradient(BX - 12, BY - 12, BX + COLS * CELL + 12, BY + ROWS * CELL + 12);
    rim.addColorStop(0, 'rgba(61,245,255,.9)');
    rim.addColorStop(0.5, 'rgba(150,130,255,.5)');
    rim.addColorStop(1, 'rgba(255,90,180,.85)');
    ctx.shadowColor = 'rgba(61,245,255,.45)';
    ctx.shadowBlur = 18;
    rr(ctx, BX - 12, BY - 12, COLS * CELL + 24, ROWS * CELL + 24, 22);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    sheen(ctx, BX - 12, BY - 12, COLS * CELL + 24, ROWS * CELL + 24, 22, t, { speed: 0.17, strength: 0.07, rgb: '120,220,255' });
  }

  function drawHud(t: number) {
    // top bar
    const items: [string, string, string][] = [
      ['SCORE', fmt(g.score), '#3df5ff'],
      ['BEST', fmt(g.best), '#ffd166'],
      ['LENGTH', String(g.snake.length), '#b57bff'],
      ['LEVEL', String(g.level), '#ff8fa3'],
    ];
    const bw = 224, gap = 16, x0 = BX;
    items.forEach(([label, val, col], i) => {
      const x = x0 + i * (bw + gap);
      glass(ctx, x, 16, bw, 64, 14, { top: 'rgba(40,54,116,.9)', fill: 'rgba(12,17,44,.86)', bottom: 'rgba(7,9,26,.92)', border: 'rgba(120,150,255,.32)', sheen: t * 0.5 + i * 0.37 });
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.fillStyle = col;
      rr(ctx, x + 1, 26, 4, 44, 2);
      ctx.fill();
      ctx.restore();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#93a0e0';
      ctx.font = `700 11.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(label, x + 18, 36);
      ctx.save();
      ctx.fillStyle = col;
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.fillText(val, x + 18, 66);
      ctx.restore();
    });
    // combo
    if (g.combo > 1 && g.phase === 'play') {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#8fe3ff';
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`COMBO ×${g.combo}`, x0 + 3 * (bw + gap) + 150, 60);
    }
    // powerups active
    let px2 = x0;
    const py2 = 88;
    for (const k of ['phase', 'slow', 'x2'] as const) {
      if (g.powers[k] <= 0) continue;
      const info = POW_INFO[k];
      const w2 = 150;
      glass(ctx, px2, py2, w2, 26, 9, { top: 'rgba(34,44,96,.9)', fill: 'rgba(12,16,40,.9)', bottom: 'rgba(8,10,28,.94)', border: info.color, borderW: 1.5, shadow: 0 });
      rr(ctx, px2 + 4, py2 + 18, (w2 - 8) * clamp(g.powers[k] / (k === 'x2' ? 9 : 7), 0, 1), 4, 2);
      ctx.fillStyle = info.color;
      ctx.fill();
      ctx.fillStyle = info.color;
      ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${info.icon} ${info.name}`, px2 + 10, py2 + 10);
      px2 += w2 + 10;
    }
    // bottom hint
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(160, 170, 220, .55)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${g.daily ? '📅 Daily Challenge  ·  ' : ''}Arrow keys / WASD or swipe to change direction · P or Esc: pause · Colored portals teleport you to the portal of the same color`, W / 2, 706);
    void t;
  }

  function drawMenu(t: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .34)';
    ctx.fillRect(0, 0, W, H);
    const pw = 700, ph = 500, x = (W - pw) / 2, y = (H - ph) / 2;
    glass(ctx, x, y, pw, ph, 28, { top: 'rgba(34,48,110,.86)', fill: 'rgba(12,16,44,.8)', bottom: 'rgba(6,8,24,.92)', border: 'rgba(80,230,255,.5)', glow: 'rgba(61,245,255,.28)', sheen: t, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, y + 50, 0, y + 104);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#9df3ff');
    tg.addColorStop(1, '#3df5ff');
    ctx.save();
    ctx.shadowColor = '#3df5ff';
    ctx.shadowBlur = 30;
    ctx.fillStyle = tg;
    ctx.font = `900 62px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🐍 NEON SNAKE', W / 2, y + 100);
    ctx.restore();
    ctx.fillStyle = '#8fe3ff';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('NEON SNAKE', W / 2, y + 132);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Eat apples, grow longer, speed up. Don’t bite your tail or hit walls!', W / 2, y + 186);
    ctx.fillText('Eat in a row within 2.8 seconds to raise the ×5 combo. Golden apples worth 50 points appear sometimes.', W / 2, y + 214);
    const rows: [string, string, string][] = [
      ['👻', 'Phase', 'Pass through your own body for 7 seconds'],
      ['⏳', 'Slow time', 'Snake slows down for 7 seconds, easier to handle'],
      ['×2', 'Double points', 'All points doubled for 9 seconds'],
      ['−', 'Shrink', 'Shortens by 4 segments and adds 30 points'],
    ];
    rows.forEach(([ic, name, desc], i) => {
      const yy = y + 258 + i * 34;
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(ic + '  ' + name, W / 2 - 20, yy);
      ctx.fillStyle = '#9aa6dd';
      ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(desc, W / 2 + 10, yy);
    });
    // decorative snake
    for (let k = 0; k < 8; k++) {
      const sx = W / 2 - 140 + k * 36, sy = y + 376 + Math.sin(t * 3 + k * 0.7) * 6;
      const col = `hsl(${185 + k * 14}, 95%, 62%)`;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      rr(ctx, sx, sy, 28, 28, 9);
      ctx.fillStyle = col;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    const playR: Rect = { x: W / 2 - 170, y: y + ph - 176, w: 340, h: 54 };
    const dailyR: Rect = { x: W / 2 - 170, y: y + ph - 114, w: 340, h: 54 };
    drawButton(ctx, playR, '▶  Play now', { hover: inRect(playR, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#16b6c9'], size: 22 });
    drawButton(ctx, dailyR, '📅  Daily challenge', { hover: inRect(dailyR, st.ptr.x, st.ptr.y), color: ['#7a4a12', '#e09a2b'], size: 20 });
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Your best: ${fmt(g.best)} points  ·  📅 Today: ${fmt(store.get<number>(dailyBestKey(), 0)) || '—'}  ·  Top 5: ${g.top.length ? g.top.map((v) => fmt(v)).join(' · ') : '—'}`, W / 2, y + ph - 24);
    const mascot = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
    drawAnimeChar(ctx, mascot, W / 2 + 250, y + ph - 70, 90, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.restore();
    void startBtn;
    void t;
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .62)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 300, 180, 600, 330, 26, { top: 'rgba(34,48,110,.9)', fill: 'rgba(12,16,44,.88)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(120,160,255,.45)', glow: 'rgba(61,245,255,.2)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, 'PAUSED', W / 2, 290, { size: 46, color: '#eafcff', glow: '#3df5ff', blur: 24 });
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Take a break, then slither on!', W / 2, 328);
    drawButton(ctx, pauseBtn, '▶  Continue', { hover: inRect(pauseBtn, st.ptr.x, st.ptr.y), size: 20 });
    drawButton(ctx, quitBtn, '🏠  Main menu', { hover: inRect(quitBtn, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 19 });
    ctx.restore();
  }

  function drawOver() {
    if (g.deathT < 0.45) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .5)';
    ctx.fillRect(0, 0, W, H);
    const pw = 620, ph = 380, x = (W - pw) / 2, y = (H - ph) / 2;
    const newBest = g.score >= g.best && g.score > 0;
    glass(ctx, x, y, pw, ph, 26, { top: newBest ? 'rgba(80,60,24,.9)' : 'rgba(34,48,110,.9)', fill: 'rgba(12,16,44,.88)', bottom: 'rgba(6,8,24,.94)', border: newBest ? 'rgba(255,210,100,.75)' : 'rgba(130,150,255,.45)', glow: newBest ? 'rgba(255,200,90,.35)' : 'rgba(61,245,255,.18)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, newBest ? '🏆 NEW RECORD!' : 'SNAKE DOWN!', W / 2, y + 78, { size: 44, color: newBest ? '#ffd166' : '#fff', glow: newBest ? '#ffb020' : '#3df5ff', blur: 22 });
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `700 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${fmt(g.score)} points`, W / 2, y + 124);
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Length: ${g.snake.length} segments  ·  Lv ${g.level}  ·  Eaten ${g.apples} apples  ·  Best: ${fmt(g.best)}`, W / 2, y + 162);
    if (g.daily) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('📅 Daily challenge', W / 2, y + 192);
    }
    drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#16b6c9'], size: 21 });
    ctx.restore();
  }

  const bgG = ctx.createRadialGradient(W / 2, 360, 80, W / 2, 360, 700);
  bgG.addColorStop(0, 'rgba(70, 160, 255, .13)');
  bgG.addColorStop(1, 'rgba(70, 160, 255, 0)');

  const stop = runLoop((dt, t) => {
    // input
    if (st.ptr.down) {
      if (!g.swipe) g.swipe = { x: st.ptr.x, y: st.ptr.y };
      else {
        const dx = st.ptr.x - g.swipe.x, dy = st.ptr.y - g.swipe.y;
        if (Math.hypot(dx, dy) > 26) {
          if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0);
          else turn(0, Math.sign(dy));
          g.swipe = { x: st.ptr.x, y: st.ptr.y };
        }
      }
    } else g.swipe = null;
    if (g.phase === 'play') {
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd']) {
        if (st.pressed.has(k)) {
          const [dx, dy] = DIRS4[k];
          turn(dx, dy);
        }
      }
      if (st.pressed.has('p') || st.pressed.has('Escape')) {
        g.phase = 'pause';
        st.pressed.clear();
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has('Escape') || st.pressed.has(' ')) {
        g.phase = 'play';
        st.pressed.clear();
      }
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        const rPlay: Rect = { x: W / 2 - 170, y: (H - 500) / 2 + 500 - 176, w: 340, h: 54 };
        const rDaily: Rect = { x: W / 2 - 170, y: (H - 500) / 2 + 500 - 114, w: 340, h: 54 };
        if (inRect(rPlay, c.x, c.y)) newGame(false);
        else if (inRect(rDaily, c.x, c.y)) newGame(true);
      } else if (g.phase === 'pause') {
        if (inRect(pauseBtn, c.x, c.y)) {
          g.phase = 'play';
          st.pressed.clear();
        } else if (inRect(quitBtn, c.x, c.y)) g.phase = 'menu';
      } else if (g.phase === 'over' && g.deathT >= 0.45) {
        if (inRect(againBtn, c.x, c.y)) newGame(g.daily);
      }
    }

    if (g.phase !== 'menu') update(dt, t);

    ctx.save();
    if (g.shake > 0) ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake));
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.68 });
    motes(ctx, W, H, t, { colors: ['#3df5ff', '#b57bff', '#8fe3ff'], n: 44, seed: 3, rise: 16 });
    if (g.phase === 'menu') {
      // idle preview board
      drawMenu(t);
    } else {
      drawHud(t);
      drawBoard(t);
      if (g.phase === 'pause') drawPause();
      else if (g.phase === 'over') drawOver();
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.55);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    const hit = clamp(g.shake / 16, 0, 1);
    fx.render(t, {
      bloom: 0.6 + (g.combo > 1 ? 0.12 : 0) + (g.powers.phase > 0 ? 0.15 : 0) + hit * 0.25,
      chroma: 0.4 + g.combo * 0.08 + (g.powers.phase > 0 ? 0.4 : 0) + hit * 0.8,
      glitch: hit * 0.35,
      flash: hit * 0.12,
    });
    st.endFrame();
  });
  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void store;
  void schedule;
  void choice;
}
