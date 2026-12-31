// Brick Stacking — Modern Tetris: SRS rotation with wall stone, 7-bag, brick hold, shading, next 5 bricks, combo.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, choice, shuffle, backdrop, fmt, rand,
} from '../../../engine/core';
import {
  SHAPES, GRAV, Mat, Piece, collides, ghostY as dropTo, fullRows, clearRows, tryRotate as srsRotate, scoreForClear, levelForLines, tSpinKind,
} from './logic';
import { drawScene, glass, glow, glowText, grain, motes, sceneImg, sheen, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const COLS = 10, ROWS = 20, CELL = 30, BX = 470, BY = 60;
const COLORS = ['#22d3ee', '#3b82f6', '#f59e0b', '#facc15', '#22c55e', '#a855f7', '#ef4444'];
const COLORS_D = ['#0e7490', '#1e40af', '#b45309', '#a16207', '#15803d', '#6b21a8', '#991b1b'];

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('tetris');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.5, thr: 0.6, chroma: 0.3, scan: 0.05, grain: 0.04, vig: 0.18, sat: 1.1, con: 1.05 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    board: [] as number[][],
    piece: null as Piece | null,
    bag: [] as number[],
    queue: [] as number[],
    hold: null as number | null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    best: store.get<number>('tetris:best', 0),
    mode: store.get<string>('tetris:mode', 'marathon') as 'marathon' | 'sprint' | 'ultra',
    timeLeft: 120,
    sprintTime: 0,
    sprintBest: store.get<number>('tetris:sprintBest', 0),
    b2b: false,
    lastRotated: false,
    win: false,
    fallT: 0,
    lockT: 0,
    lockResets: 0,
    grounded: false,
    dasDir: 0,
    dasT: 0,
    repeatT: 0,
    softHeld: false,
    clearing: null as { rows: number[]; t: number } | null,
    spawnT: 0,
    shake: 0,
    overT: 0,
    epoch: 0,
    floaters: [] as { x: number; y: number; text: string; t: number; color: string }[],
    softPts: 0,
    heartT: 0,
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const modeBtns: { id: 'marathon' | 'sprint' | 'ultra'; r: Rect; label: string }[] = [
    { id: 'marathon', r: { x: W / 2 - 260, y: 380, w: 160, h: 46 }, label: 'Marathon' },
    { id: 'sprint', r: { x: W / 2 - 80, y: 380, w: 160, h: 46 }, label: 'Sprint 40' },
    { id: 'ultra', r: { x: W / 2 + 100, y: 380, w: 160, h: 46 }, label: 'Ultra 2 minutes' },
  ];
  const againBtn: Rect = { x: W / 2 - 170, y: 478, w: 340, h: 60 };
  const pauseBtn: Rect = { x: 54, y: 648, w: 176, h: 48 };
  const newBtn: Rect = { x: 244, y: 648, w: 176, h: 48 };
  const resumeBtn: Rect = { x: W / 2 - 170, y: 340, w: 340, h: 58 };
  const quitBtn: Rect = { x: W / 2 - 170, y: 412, w: 340, h: 58 };

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(-1));
  }
  function refillBag() {
    if (g.bag.length === 0) g.bag = shuffle([0, 1, 2, 3, 4, 5, 6]);
  }
  function nextType(): number {
    refillBag();
    const t = g.bag.pop()!;
    return t;
  }
  function fillQueue() {
    while (g.queue.length < 5) g.queue.push(nextType());
  }
  function spawn(type?: number) {
    fillQueue();
    const t = type ?? g.queue.shift()!;
    fillQueue();
    const m = SHAPES[t].map((r) => r.slice());
    const p: Piece = { type: t, m, x: t === 3 ? 4 : 3, y: t === 0 ? -1 : 0, rot: 0 };
    g.piece = p;
    g.lastRotated = false;
    g.fallT = 0;
    g.lockT = 0;
    g.lockResets = 0;
    g.grounded = false;
    if (collide(p.m, p.x, p.y)) {
      finishGame();
    }
  }
  function collide(m: Mat, px: number, py: number): boolean {
    return collides(g.board, m, px, py);
  }
  function newGame() {
    g.epoch++;
    g.board = emptyBoard();
    g.bag = [];
    g.queue = [];
    g.hold = null;
    g.canHold = true;
    g.score = 0;
    g.lines = 0;
    g.level = 1;
    g.combo = 0;
    g.clearing = null;
    g.shake = 0;
    g.overT = 0;
    g.floaters = [];
    g.softPts = 0;
    g.b2b = false;
    g.lastRotated = false;
    g.win = false;
    g.timeLeft = 120;
    g.sprintTime = 0;
    g.phase = 'play';
    g.piece = null;
    spawn();
    sfx.unlock();
    sfx.tone(520, 0.08, 'triangle', 0.14);
  }

  function finishGame() {
    g.phase = 'over';
    g.overT = 0;
    g.win = g.mode === 'sprint' ? g.lines >= 40 : (g.mode === 'ultra' ? g.score > 0 : false);
    if (g.score > g.best) {
      g.best = g.score;
      store.set('tetris:best', g.best);
    }
    if (g.mode === 'sprint' && g.lines >= 40 && (g.sprintBest === 0 || g.sprintTime < g.sprintBest)) {
      g.sprintBest = g.sprintTime;
      store.set('tetris:sprintBest', g.sprintBest);
    }
    recordScore('tetris', g.score);
    sfx.tone(300, 0.4, 'sawtooth', 0.16, 70);
    sfx.noise(0.4, 0.2, 400, 0.8);
  }

  function tryMove(dx: number, dy: number): boolean {
    const p = g.piece;
    if (!p) return false;
    if (collide(p.m, p.x + dx, p.y + dy)) return false;
    p.x += dx;
    p.y += dy;
    g.lastRotated = false;
    if (g.grounded && g.lockResets < 15) {
      g.lockT = 0;
      g.lockResets++;
    }
    return true;
  }
  function tryRotate(dir: number) {
    const p = g.piece;
    if (!p) return;
    if (p.type === 3) return;
    const r = srsRotate(g.board, p, dir);
    if (r) {
      p.m = r.m;
      p.x = r.x;
      p.y = r.y;
      p.rot = r.rot;
      if (g.grounded && g.lockResets < 15) {
        g.lockT = 0;
        g.lockResets++;
      }
      g.lastRotated = true;
      sfx.tone(380, 0.04, 'triangle', 0.08);
    }
  }
  function ghostY(): number {
    const p = g.piece;
    if (!p) return 0;
    return dropTo(g.board, p.m, p.x, p.y);
  }
  function hardDrop() {
    const p = g.piece;
    if (!p) return;
    const gy = ghostY();
    const dist = gy - p.y;
    g.score += dist * 2;
    g.lastRotated = false;
    p.y = gy;
    g.lockT = 100;
    sfx.tone(200, 0.06, 'square', 0.08, 120);
    if (dist > 0) parts.burst(BX + (p.x + p.m.length / 2) * CELL, BY + (p.y + p.m.length) * CELL, 8, { colors: ['#ffffff', COLORS[p.type]], speed: 120, size: 3, life: 0.3 });
  }
  function doHold() {
    if (!g.canHold || !g.piece) return;
    const cur = g.piece.type;
    const h = g.hold;
    g.hold = cur;
    g.canHold = false;
    g.piece = null;
    spawn(h === null ? undefined : h);
    sfx.tone(460, 0.06, 'triangle', 0.1);
  }

  function lockPiece() {
    const p = g.piece;
    if (!p) return;
    let topOut = false;
    for (let y = 0; y < p.m.length; y++) {
      for (let x = 0; x < p.m[y].length; x++) {
        if (!p.m[y][x]) continue;
        const bx = p.x + x, by = p.y + y;
        if (by < 0) {
          topOut = true;
          continue;
        }
        g.board[by][bx] = p.type;
      }
    }
    const tspin = tSpinKind(g.board, p, g.lastRotated);
    g.piece = null;
    g.canHold = true; // a new piece may be held again
    const rows = fullRows(g.board);
    if (rows.length) {
      g.clearing = { rows, t: 0.3 };
      g.grounded = false;
      for (const ry of rows) {
        for (let x = 0; x < COLS; x++) {
          parts.burst(BX + (x + 0.5) * CELL, BY + (ry + 0.5) * CELL, 3, { colors: [COLORS[g.board[ry][x]], '#fff'], speed: 180, size: 4, life: 0.55, spread: 0.5, angle: -Math.PI / 2 });
        }
      }
      const n = rows.length;
      if (n === 4) {
        g.shake = 12;
        sfx.tone(660, 0.12, 'triangle', 0.2);
        sfx.tone(880, 0.12, 'triangle', 0.2, undefined, 0.1);
        sfx.tone(1320, 0.25, 'triangle', 0.2, undefined, 0.2);
        sfx.noise(0.3, 0.24, 900, 0.8);
        float(BX + 150, BY + 200, 'TETRIS!', '#ffd166');
      } else {
        g.shake = 5;
        sfx.tone(520 + n * 80, 0.1, 'triangle', 0.16);
        sfx.noise(0.14, 0.16, 1100, 0.9);
      }
      // scoring
      g.combo++;
      const b2bBonus = g.b2b;
      const sc = scoreForClear(n, g.level, g.combo, tspin, b2bBonus);
      const base = sc.base;
      const cb = sc.comboBonus;
      g.score += sc.total;
      g.lines += n;
      if (g.mode === 'sprint' && g.lines >= 40) {
        // mark win; game over after clear animation
        g.win = true;
      }
      const difficult = n === 4 || tspin !== 'none';
      if (tspin !== 'none') float(BX + 150, BY + 160, tspin === 'full' ? 'T-SPIN!' : 'T-SPIN MINI', '#ff8fa3');
      if (difficult && b2bBonus && n > 0) float(BX + 150, BY + 120, 'B2B!', '#ffd166');
      g.b2b = difficult;
      const nl = levelForLines(g.lines);
      if (nl > g.level) {
        g.level = nl;
        float(BX + 150, BY + 280, `Lv ${nl}!`, '#8fd0ff');
        sfx.tone(700, 0.12, 'triangle', 0.16);
      }
      float(BX + 150, BY + 240, `+${base + cb}`, n === 4 ? '#ffd166' : '#fff');
    } else {
      g.combo = 0;
      if (topOut) {
        finishGame();
      } else {
        g.spawnT = 0.06;
      }
    }
    g.grounded = false;
  }
  function float(x: number, y: number, text: string, color: string) {
    g.floaters.push({ x, y, text, t: 0, color });
  }

  function finishClear() {
    const c = g.clearing!;
    c.rows.sort((a, b) => a - b);
    g.board = clearRows(g.board, c.rows);
    g.clearing = null;
    if (g.win) { finishGame(); return; }
    g.spawnT = 0.05;
  }

  function update(dt: number, t: number) {
    g.shake = Math.max(0, g.shake - dt * 40);
    g.heartT = Math.max(0, g.heartT - dt);
    if (g.phase === 'play') {
      let high = false;
      for (let x = 0; x < COLS; x++) if (g.board[0][x] >= 0 || g.board[1][x] >= 0) high = true;
      if (high && g.heartT <= 0) { g.heartT = 0.9; sfx.tone(90, 0.08, 'sine', 0.1, 70); }
    }
    parts.update(dt);
    for (const f of g.floaters) f.t += dt;
    g.floaters = g.floaters.filter((f) => f.t < 1.2);
    if (g.phase === 'over') {
      g.overT += dt;
      return;
    }
    if (g.phase !== 'play') return;
    if (g.mode === 'sprint') g.sprintTime += dt;
    if (g.mode === 'ultra') {
      g.timeLeft -= dt;
      if (g.timeLeft <= 0) { g.timeLeft = 0; finishGame(); return; }
    }
    if (g.clearing) {
      g.clearing.t -= dt;
      if (g.clearing.t <= 0) finishClear();
      return;
    }
    if (!g.piece) {
      g.spawnT -= dt;
      if (g.spawnT <= 0 && g.phase === 'play') spawn();
      return;
    }
    const p = g.piece;
    // horizontal DAS
    const left = st.keys.has('ArrowLeft') || st.keys.has('a');
    const right = st.keys.has('ArrowRight') || st.keys.has('d');
    const dir = left && !right ? -1 : right && !left ? 1 : 0;
    if (dir !== 0) {
      if (g.dasDir !== dir) {
        g.dasDir = dir;
        g.dasT = 0;
        g.repeatT = 0;
        if (tryMove(dir, 0)) sfx.tone(300, 0.03, 'triangle', 0.07);
      } else {
        g.dasT += dt;
        if (g.dasT > 0.16) {
          g.repeatT += dt;
          while (g.repeatT > 0.042) {
            g.repeatT -= 0.042;
            if (!tryMove(dir, 0)) break;
            sfx.tone(300, 0.025, 'triangle', 0.05);
          }
        }
      }
    } else {
      g.dasDir = 0;
      g.dasT = 0;
    }
    if (st.pressed.has('ArrowUp') || st.pressed.has('x')) tryRotate(1);
    if (st.pressed.has('z') || st.pressed.has('Control')) tryRotate(-1);
    if (st.pressed.has(' ')) hardDrop();
    if (st.pressed.has('c') || st.pressed.has('Shift')) doHold();
    if (st.pressed.has('p') || st.pressed.has('Escape')) {
      g.phase = 'pause';
      st.pressed.clear();
      return;
    }
    if (!g.piece) return;
    // gravity
    g.softHeld = st.keys.has('ArrowDown') || st.keys.has('s');
    const base = GRAV[Math.min(GRAV.length - 1, g.level - 1)];
    const interval = g.softHeld ? Math.min(0.045, base) : base;
    const grounded = collide(g.piece.m, g.piece.x, g.piece.y + 1);
    if (grounded) {
      if (!g.grounded) {
        g.grounded = true;
        g.lockT = 0;
      }
      g.lockT += dt;
      if (g.lockT >= 0.5) lockPiece();
    } else {
      g.grounded = false;
      g.lockT = 0;
      g.fallT += dt;
      while (g.fallT >= interval) {
        g.fallT -= interval;
        if (tryMove(0, 1)) {
          if (g.softHeld) g.score += 1;
        } else break;
      }
    }
    void t;
  }

  // ---------- render ----------
  function drawBlock(x: number, y: number, size: number, colorIdx: number, alpha = 1, ghost = false) {
    ctx.save();
    ctx.globalAlpha = alpha;
    rr(ctx, x + 1, y + 1, size - 2, size - 2, size * 0.2);
    if (ghost) {
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fill();
      ctx.strokeStyle = COLORS[colorIdx] + 'aa';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }
    const gr = ctx.createLinearGradient(x, y, x + size, y + size);
    gr.addColorStop(0, COLORS[colorIdx]);
    gr.addColorStop(1, COLORS_D[colorIdx]);
    ctx.fillStyle = gr;
    ctx.shadowColor = COLORS[colorIdx];
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // gloss layers: top highlight, corner sparkle, bottom inner shade
    const gl = ctx.createLinearGradient(x, y, x, y + size);
    gl.addColorStop(0, 'rgba(255,255,255,.42)');
    gl.addColorStop(0.45, 'rgba(255,255,255,.06)');
    gl.addColorStop(1, 'rgba(0,0,0,.28)');
    rr(ctx, x + 2.5, y + 2.5, size - 5, size - 5, size * 0.16);
    ctx.fillStyle = gl;
    ctx.fill();
    const hl = ctx.createRadialGradient(x + size * 0.3, y + size * 0.26, 1, x + size * 0.3, y + size * 0.26, size * 0.45);
    hl.addColorStop(0, 'rgba(255,255,255,.6)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl;
    rr(ctx, x + 2, y + 2, size - 4, size - 4, size * 0.16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.32)';
    rr(ctx, x + size * 0.18, y + size * 0.12, size * 0.64, size * 0.14, size * 0.07);
    ctx.fill();
    ctx.restore();
  }

  function drawMini(m: Mat, colorIdx: number, cx: number, cy: number, cell: number) {
    let minX = 9, maxX = -1, minY = 9, maxY = -1;
    for (let y = 0; y < m.length; y++)
      for (let x = 0; x < m[y].length; x++)
        if (m[y][x]) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
    const w = (maxX - minX + 1) * cell, h = (maxY - minY + 1) * cell;
    const ox = cx - w / 2 - minX * cell, oy = cy - h / 2 - minY * cell;
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) if (m[y][x]) drawBlock(ox + x * cell, oy + y * cell, cell, colorIdx);
  }

  function drawBoard(t: number) {
    // frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.65)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 16;
    rr(ctx, BX - 12, BY - 12, COLS * CELL + 24, ROWS * CELL + 24, 18);
    const fg = ctx.createLinearGradient(BX, BY, BX, BY + ROWS * CELL);
    fg.addColorStop(0, '#3a4a9a');
    fg.addColorStop(0.12, '#222a58');
    fg.addColorStop(1, '#0d1128');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();
    // well
    rr(ctx, BX, BY, COLS * CELL, ROWS * CELL, 8);
    const wg = ctx.createLinearGradient(BX, BY, BX, BY + ROWS * CELL);
    wg.addColorStop(0, 'rgba(8,11,28,.9)');
    wg.addColorStop(0.5, 'rgba(12,17,46,.84)');
    wg.addColorStop(1, 'rgba(16,12,44,.9)');
    ctx.fillStyle = wg;
    ctx.fill();
    // ambient light inside the well, tinted by the active piece
    if (g.piece) glow(ctx, BX + (g.piece.x + 1) * CELL, BY + (g.piece.y + 1) * CELL, 190, g.piece.type === 0 ? '34,211,238' : '120,90,255', 0.16);
    ctx.save();
    rr(ctx, BX, BY, COLS * CELL, ROWS * CELL, 8);
    ctx.clip();
    // grid
    ctx.strokeStyle = 'rgba(120, 150, 255, .07)';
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
    // settled blocks
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (g.board[y][x] >= 0) drawBlock(BX + x * CELL, BY + y * CELL, CELL, g.board[y][x]);
      }
    }
    // ghost + active
    const p = g.piece;
    if (p) {
      const gy = ghostY();
      if (gy !== p.y) {
        for (let y = 0; y < p.m.length; y++)
          for (let x = 0; x < p.m[y].length; x++)
            if (p.m[y][x] && gy + y >= 0) drawBlock(BX + (p.x + x) * CELL, BY + (gy + y) * CELL, CELL, p.type, 0.75, true);
      }
      for (let y = 0; y < p.m.length; y++)
        for (let x = 0; x < p.m[y].length; x++)
          if (p.m[y][x] && p.y + y >= 0) drawBlock(BX + (p.x + x) * CELL, BY + (p.y + y) * CELL, CELL, p.type);
    }
    // clearing flash
    if (g.clearing) {
      const k = clamp(g.clearing.t / 0.3, 0, 1);
      for (const ry of g.clearing.rows) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * k})`;
        ctx.fillRect(BX, BY + ry * CELL, COLS * CELL, CELL);
      }
    }
    parts.draw(ctx);
    // floaters
    for (const f of g.floaters) {
      const a = clamp(1 - f.t / 1.2, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = 8;
      ctx.fillText(f.text, f.x, f.y - f.t * 30);
      ctx.restore();
    }
    ctx.restore();
    ctx.save();
    const rim = ctx.createLinearGradient(BX - 12, BY - 12, BX + COLS * CELL + 12, BY + ROWS * CELL + 12);
    rim.addColorStop(0, 'rgba(61,245,255,.9)');
    rim.addColorStop(0.5, 'rgba(150,130,255,.5)');
    rim.addColorStop(1, 'rgba(255,90,180,.85)');
    ctx.shadowColor = 'rgba(120,140,255,.5)';
    ctx.shadowBlur = 18;
    rr(ctx, BX - 12, BY - 12, COLS * CELL + 24, ROWS * CELL + 24, 18);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    sheen(ctx, BX - 12, BY - 12, COLS * CELL + 24, ROWS * CELL + 24, 18, t, { speed: 0.16, strength: 0.06, rgb: '150,200,255' });
  }

  function drawPanels(t: number) {
    // left
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 30, 0, 66);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.55, '#b9f2ff');
    tg.addColorStop(1, '#4fe3ff');
    ctx.save();
    ctx.shadowColor = '#3df5ff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = tg;
    ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🧱 BLOCK STACK', 54, 62);
    ctx.restore();
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('TETRIS · 10×20 · 7-BAG · SRS', 56, 84);
    // stats
    glass(ctx, 54, 104, 366, 218, 18, { sheen: t * 0.42 });
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('SCORE', 74, 132);
    ctx.save();
    ctx.fillStyle = '#3df5ff';
    ctx.font = `900 46px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.shadowColor = '#3df5ff';
    ctx.shadowBlur = 16;
    ctx.fillText(fmt(g.score), 74, 178);
    ctx.restore();
    const stats: [string, string, string][] = [
      ['BEST', fmt(g.best), '#ffd166'],
      ['LEVEL', String(g.level), '#ff8fa3'],
      ['LINES', String(g.lines), '#b57bff'],
      ['COMBO', g.combo > 1 ? `×${g.combo}` : '—', '#7dffb2'],
    ];
    ctx.fillStyle = '#8a95c9';
    ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Mode: ${g.mode === 'marathon' ? 'Marathon' : g.mode === 'sprint' ? 'Sprint 40' : 'Ultra 2p'}`, 74, 300);
    if (g.mode === 'ultra') {
      ctx.fillStyle = '#ff8fa3';
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`⏱ ${Math.ceil(g.timeLeft)}s`, 74, 330);
    } else if (g.mode === 'sprint') {
      ctx.fillStyle = '#7dffb2';
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🎯 ${g.lines}/40`, 74, 330);
      ctx.fillStyle = '#8a95c9';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`⏱ ${g.sprintTime.toFixed(1)}s`, 200, 330);
    }
    stats.forEach(([l, v, c], i) => {
      const x = 74 + (i % 2) * 172, y = 210 + Math.floor(i / 2) * 54;
      ctx.fillStyle = '#7f8bc7';
      ctx.font = `700 11.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(l, x, y);
      ctx.fillStyle = c;
      ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(v, x, y + 26);
    });
    // hold
    glass(ctx, 54, 338, 366, 138, 18, { sheen: t * 0.42 + 0.5 });
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('HOLD  (C / Shift)', 74, 364);
    if (g.hold !== null) {
      drawMini(SHAPES[g.hold], g.hold, 237, 420, 24);
      if (!g.canHold) {
        ctx.fillStyle = 'rgba(8, 10, 26, .55)';
        rr(ctx, 70, 376, 334, 90, 12);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Empty — press C to hold', 237, 420);
      ctx.textAlign = 'left';
    }
    // controls
    glass(ctx, 54, 492, 366, 142, 18);
    const keys: [string, string][] = [
      ['← →', 'Move'],
      ['↓', 'Soft drop (+1 point/cell)'],
      ['↑ / X', 'Rotate right'],
      ['Z', 'Rotate left'],
      ['Space', 'Hard drop (+2 points/cell)'],
    ];
    keys.forEach(([k, d], i) => {
      const y = 522 + i * 22;
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 13.5px 'JetBrains Mono', ui-monospace, monospace`;
      ctx.fillText(k, 74, y);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(d, 150, y);
    });
    drawButton(ctx, pauseBtn, '⏸ Paused', { hover: inRect(pauseBtn, st.ptr.x, st.ptr.y), disabled: g.phase !== 'play', size: 15 });
    drawButton(ctx, newBtn, '🔄 New game', { hover: inRect(newBtn, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 15 });

    // right: next
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('NEXT', 840, 88);
    glass(ctx, 830, 100, 170, 470, 18, { sheen: t * 0.42 + 0.25 });
    for (let i = 0; i < g.queue.length; i++) {
      const ty = g.queue[i];
      const cy = 146 + i * 88;
      if (i === 0) {
        glass(ctx, 844, cy - 38, 142, 78, 12, { top: 'rgba(70,90,200,.5)', fill: 'rgba(70,90,200,.22)', bottom: 'rgba(50,70,180,.2)', border: 'rgba(140,180,255,.5)', shadow: 0 });
      }
      drawMini(SHAPES[ty], ty, 915, cy, i === 0 ? 22 : 17);
    }
    // scoring card
    glass(ctx, 1014, 100, 236, 250, 18, { sheen: t * 0.42 + 0.7 });
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('SCORING', 1032, 128);
    const sc: [string, string][] = [
      ['1 line', '100 × level'],
      ['2 lines', '300 × level'],
      ['3 lines', '500 × level'],
      ['4 lines', '800 × level'],
      ['Combo', '50 × (combo−1) × level'],
    ];
    sc.forEach(([a, b], i) => {
      const y = 160 + i * 36;
      ctx.fillStyle = '#dfe5ff';
      ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(a, 1032, y);
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(b, 1032, y + 17);
    });
    // speed meter
    glass(ctx, 1014, 364, 236, 206, 18);
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('DROP SPEED', 1032, 392);
    for (let i = 0; i < 12; i++) {
      const hh = 14 + i * 9;
      const on = i < g.level;
      if (on) {
        ctx.save();
        ctx.shadowColor = `hsl(${190 - i * 12}, 90%, 60%)`;
        ctx.shadowBlur = 8;
      }
      rr(ctx, 1034 + i * 17, 540 - hh, 11, hh, 4);
      ctx.fillStyle = on ? `hsl(${190 - i * 12}, 92%, 62%)` : 'rgba(255,255,255,.08)';
      ctx.fill();
      if (on) ctx.restore();
    }
    ctx.fillStyle = '#8a95c9';
    ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Lv ${g.level}: drops every ${GRAV[Math.min(11, g.level - 1)].toFixed(2)}s`, 1032, 560);
  }

  function drawMenu(t: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .32)';
    ctx.fillRect(0, 0, W, H);
    const pw = 720, ph = 520, x = (W - pw) / 2, y = (H - ph) / 2;
    glass(ctx, x, y, pw, ph, 28, { top: 'rgba(34,48,110,.86)', fill: 'rgba(12,16,44,.8)', bottom: 'rgba(6,8,24,.92)', border: 'rgba(80,230,255,.5)', glow: 'rgba(61,245,255,.28)', sheen: t, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, y + 48, 0, y + 104);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#9df3ff');
    tg.addColorStop(1, '#3df5ff');
    ctx.save();
    ctx.shadowColor = '#3df5ff';
    ctx.shadowBlur = 30;
    ctx.fillStyle = tg;
    ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🧱 BLOCK STACK', W / 2, y + 98);
    ctx.restore();
    ctx.fillStyle = '#8fe3ff';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('MODERN TETRIS', W / 2, y + 130);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('SRS rotation with wall kicks, fair 7-bag, hold piece, ghost piece, 5 next pieces.', W / 2, y + 180);
    ctx.fillText('Clear more lines for more points. Clear in a row to multiply the combo.', W / 2, y + 208);
    // decorative blocks
    for (let i = 0; i < 10; i++) {
      const bx = W / 2 - 150 + i * 31;
      const h = 30 + Math.round(Math.sin(i * 1.3 + t * 2) * 14 + 20);
      for (let j = 0; j < Math.floor(h / 22); j++) drawBlock(bx, y + 330 - j * 22, 28, (i + j) % 7);
    }
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Mode:', W / 2, 368);
    for (const mb of modeBtns) {
      const sel = g.mode === mb.id;
      drawButton(ctx, mb.r, mb.label, { hover: inRect(mb.r, st.ptr.x, st.ptr.y), color: sel ? ['#7a3a9c', '#b04bd8'] : ['#2a3158', '#3a4270'], size: 14 });
    }
    drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#16b6c9'], size: 23 });
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Your best: ${fmt(g.best)} points`, W / 2, y + ph - 24);
    const mascot = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
    drawAnimeChar(ctx, mascot, W / 2 + 260, y + ph - 70, 90, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.restore();
    void startBtn;
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .58)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 300, 176, 600, 330, 26, { top: 'rgba(34,48,110,.9)', fill: 'rgba(12,16,44,.88)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(120,160,255,.45)', glow: 'rgba(61,245,255,.2)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, 'PAUSED', W / 2, 280, { size: 46, color: '#eafcff', glow: '#3df5ff', blur: 24 });
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Take a short break!', W / 2, 318);
    drawButton(ctx, resumeBtn, '▶  Continue', { hover: inRect(resumeBtn, st.ptr.x, st.ptr.y), size: 20 });
    drawButton(ctx, quitBtn, '🏠  Main menu', { hover: inRect(quitBtn, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 19 });
    ctx.restore();
  }

  function drawOver() {
    if (g.overT < 0.4) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .5)';
    ctx.fillRect(0, 0, W, H);
    const pw = 620, ph = 380, x = (W - pw) / 2, y = (H - ph) / 2;
    const nb = g.score >= g.best && g.score > 0;
    glass(ctx, x, y, pw, ph, 26, { top: nb ? 'rgba(80,60,24,.9)' : 'rgba(34,48,110,.9)', fill: 'rgba(12,16,44,.88)', bottom: 'rgba(6,8,24,.94)', border: nb ? 'rgba(255,210,100,.75)' : 'rgba(130,150,255,.45)', glow: nb ? 'rgba(255,200,90,.35)' : 'rgba(61,245,255,.18)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, nb ? '🏆 NEW RECORD!' : 'NO ROOM LEFT!', W / 2, y + 78, { size: 44, color: nb ? '#ffd166' : '#fff', glow: nb ? '#ffb020' : '#3df5ff', blur: 22 });
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `700 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${fmt(g.score)} points`, W / 2, y + 124);
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Lv ${g.level}  ·  ${g.lines} lines  ·  Best: ${fmt(g.best)}`, W / 2, y + 162);
    if (g.mode === 'sprint') {
      ctx.fillStyle = '#7dffb2';
      ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(g.win ? `Completed in ${g.sprintTime.toFixed(1)}s  ·  Best: ${g.sprintBest > 0 ? g.sprintBest.toFixed(1) + 's' : '—'}` : '40 lines not completed yet', W / 2, y + 192);
    }
    drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#16b6c9'], size: 21 });
    ctx.restore();
  }

  const bgG = ctx.createRadialGradient(W / 2, 360, 80, W / 2, 360, 700);
  bgG.addColorStop(0, 'rgba(90, 140, 255, .12)');
  bgG.addColorStop(1, 'rgba(90, 140, 255, 0)');

  const stop = runLoop((dt, t) => {
    // clicks
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        for (const mb of modeBtns) {
          if (inRect(mb.r, c.x, c.y)) { g.mode = mb.id; store.set('tetris:mode', mb.id); }
        }
        if (inRect(startBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'over') {
        if (g.overT >= 0.4 && inRect(againBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'pause') {
        if (inRect(resumeBtn, c.x, c.y)) {
          g.phase = 'play';
          st.pressed.clear();
        } else if (inRect(quitBtn, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (inRect(pauseBtn, c.x, c.y)) {
        g.phase = 'pause';
        break;
      }
      if (inRect(newBtn, c.x, c.y)) {
        newGame();
        break;
      }
    }
    if (g.phase === 'pause' && (st.pressed.has('p') || st.pressed.has('Escape'))) {
      g.phase = 'play';
      st.pressed.clear();
    }

    update(dt, t);

    ctx.save();
    if (g.shake > 0) ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake));
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.66 });
    motes(ctx, W, H, t, { colors: ['#3df5ff', '#b57bff', '#ff8fa3', '#ffd166'], n: 46, seed: 7, rise: 15 });
    if (g.phase === 'menu') {
      drawMenu(t);
    } else {
      drawPanels(t);
      drawBoard(t);
      if (g.phase === 'pause') drawPause();
      else if (g.phase === 'over') drawOver();
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.55);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    const ck = g.clearing ? clamp(g.clearing.t / 0.3, 0, 1) : 0;
    const hit = clamp(g.shake / 12, 0, 1);
    fx.render(t, {
      bloom: 0.5 + hit * 0.25 + ck * 0.15,
      chroma: 0.3 + hit * 0.8,
      glitch: ck * 0.22,
      flash: ck * 0.14,
    });
    st.endFrame();
  });
  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void store;
  void lerp;
  void choice;
  void TAU;
}
