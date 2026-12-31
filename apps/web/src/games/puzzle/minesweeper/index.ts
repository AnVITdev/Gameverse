// Mine Detection — 3 board sizes, safe opening, flag, quick opening (chord), win/lose.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect, Particles, TAU,
  markPlayed, recordScore,
} from '../../../engine/core';
import {
  CONFIGS, SizeKey, Board, makeBoard, placeMines, revealCell, toggleFlag, flagsCount, chordCell, isWin, revealAllMines,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const NUM_COLORS = ['', '#6fd3ff', '#7dffb2', '#ffd166', '#ff9f6b', '#ff6b8a', '#d48bff', '#f0f4ff', '#b8c4ff'];
const SIZE_KEYS: SizeKey[] = ['small', 'medium', 'large', 'asia'];
const SIZE_LABELS: Record<SizeKey, string> = { small: '😀 Easy', medium: '🙂 Medium', large: '😤 Hard', asia: '💀 ASIA' };
const SIZE_COLORS: Record<SizeKey, [string, string]> = { small: ['#1f8a5a', '#26c281'], medium: ['#2b3a8a', '#4a63e8'], large: ['#7a2b4a', '#d84b6b'], asia: ['#3a1a6a', '#8a3ae0'] };
const SAPPER: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'gta-police')!;
  return {
    ...base,
    id: 'ms-sapper',
    name: 'Minesweeper',
    title: 'Minesweeper Expert',
    weapon: 'fist',
    colors: { ...base.colors, outfit: '#2b3a8a', outfit2: '#16204e', accent: '#6fd3ff', hair: '#2a3a6a' },
  };
})();

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('minesweeper');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.6, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.08, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1, x: W / 2, y: H / 2 });

  type Phase = 'menu' | 'play' | 'win' | 'lose';
  const g = {
    phase: 'menu' as Phase,
    key: 'medium' as SizeKey,
    rows: 16, cols: 16, mines: 40,
    board: [] as Board,
    placed: false,
    time: 0,
    flags: 0,
    flagMode: false,
    cell: 33,
    ox: 0, oy: 0,
    shake: 0,
    newBest: false,
    best: 0,
    revealSet: new Set<number>(),
    revealT: 0,
  };

  const sizeBtns: Record<SizeKey, Rect> = {
    small: { x: W / 2 - 445, y: 322, w: 205, h: 78 },
    medium: { x: W / 2 - 220, y: 322, w: 205, h: 78 },
    large: { x: W / 2 + 5, y: 322, w: 205, h: 78 },
    asia: { x: W / 2 + 230, y: 322, w: 205, h: 78 },
  };
  const flagBtn: Rect = { x: W - 388, y: 20, w: 154, h: 42 };
  const resetBtn: Rect = { x: W - 224, y: 20, w: 104, h: 42 };
  const menuBtn: Rect = { x: W - 110, y: 20, w: 84, h: 42 };
  const againBtn: Rect = { x: W / 2 - 170, y: 428, w: 340, h: 58 };
  const changeBtn: Rect = { x: W / 2 - 170, y: 498, w: 340, h: 48 };

  function doLayout() {
    const areaW = 1040, areaH = 536;
    g.cell = Math.max(16, Math.floor(Math.min(areaW / g.cols, areaH / g.rows, 62)));
    g.ox = (W - g.cols * g.cell) / 2;
    g.oy = 120 + (areaH - g.rows * g.cell) / 2;
  }

  function cellAt(x: number, y: number): number {
    const cx = Math.floor((x - g.ox) / g.cell);
    const cy = Math.floor((y - g.oy) / g.cell);
    if (cx < 0 || cx >= g.cols || cy < 0 || cy >= g.rows) return -1;
    if (x < g.ox || y < g.oy) return -1;
    return cy * g.cols + cx;
  }

  function startGame(key: SizeKey) {
    const cfg = CONFIGS[key];
    g.key = key;
    g.rows = cfg.rows;
    g.cols = cfg.cols;
    g.mines = cfg.mines;
    g.board = makeBoard(g.rows, g.cols);
    g.placed = false;
    g.time = 0;
    g.flags = 0;
    g.flagMode = false;
    g.shake = 0;
    g.newBest = false;
    g.revealSet = new Set<number>();
    g.revealT = 0;
    g.phase = 'play';
    doLayout();
    sfx.unlock();
    sfx.tone(520, 0.08, 'triangle', 0.14);
  }

  function finish(win: boolean, hitX = 0, hitY = 0) {
    if (win) {
      g.phase = 'win';
      const bk = 'minesweeper:best:' + g.key;
      const prev = store.get<number>(bk, 0);
      if (prev === 0 || g.time < prev) {
        g.best = g.time;
        g.newBest = true;
        store.set(bk, g.best);
      } else g.best = prev;
      recordScore('minesweeper', Math.round(((g.rows * g.cols) + g.mines * 10) / Math.max(1, g.time)));
      cam.shake(0.3);
      sfx.tone(523, 0.14, 'triangle', 0.18);
      sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
      sfx.tone(784, 0.26, 'triangle', 0.18, undefined, 0.24);
      parts.burst(W / 2, 300, 40, { colors: ['#6fd3ff', '#7dffb2', '#ffd166', '#fff'], speed: 300, size: 5, life: 0.9 });
    } else {
      g.phase = 'lose';
      revealAllMines(g.board);
      g.shake = 14;
      cam.shake(0.7);
      sfx.noise(0.3, 0.3, 380, 0.9);
      sfx.tone(220, 0.4, 'sawtooth', 0.16, 60);
      parts.burst(hitX, hitY, 34, { colors: ['#ff6b6b', '#ffb347', '#fff'], speed: 260, size: 5, life: 0.7 });
    }
  }

  function checkEnd() {
    if (g.board.some((c) => c.revealed && c.mine)) {
      const mi = g.board.findIndex((c) => c.revealed && c.mine);
      const cx = g.ox + (mi % g.cols) * g.cell + g.cell / 2;
      const cy2 = g.oy + Math.floor(mi / g.cols) * g.cell + g.cell / 2;
      finish(false, cx, cy2);
      return true;
    }
    if (isWin(g.board)) {
      finish(true);
      return true;
    }
    return false;
  }

  function revealIndex(i: number) {
    if (g.phase !== 'play') return;
    const cell = g.board[i];
    if (!cell || cell.revealed || cell.flagged) return;
    if (!g.placed) {
      placeMines(g.board, g.rows, g.cols, g.mines, i);
      g.placed = true;
    }
    const out = revealCell(g.board, g.rows, g.cols, i);
    if (out.hitMine) {
      const cx = g.ox + (i % g.cols) * g.cell + g.cell / 2;
      const cy2 = g.oy + Math.floor(i / g.cols) * g.cell + g.cell / 2;
      finish(false, cx, cy2);
      return;
    }
    if (out.revealed.length > 0) {
      sfx.tone(out.revealed.length > 4 ? 620 : 480, 0.05, 'triangle', 0.1);
      g.revealSet = new Set(out.revealed);
      g.revealT = 0.3;
    }
    checkEnd();
  }

  function flagIndex(i: number) {
    if (g.phase !== 'play') return;
    const cell = g.board[i];
    if (!cell || cell.revealed) return;
    const has = toggleFlag(g.board, i);
    g.flags = flagsCount(g.board);
    sfx.tone(has ? 760 : 420, 0.05, 'triangle', 0.1);
  }

  function chordIndex(i: number) {
    if (g.phase !== 'play') return;
    const out = chordCell(g.board, g.rows, g.cols, i);
    if (!out.length) return;
    sfx.tone(700, 0.06, 'triangle', 0.1);
    checkEnd();
  }

  const onCtx = (e: MouseEvent) => {
    e.preventDefault();
    if (g.phase !== 'play') return;
    const r = st.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const i = cellAt(x, y);
    if (i >= 0) flagIndex(i);
  };
  st.canvas.addEventListener('contextmenu', onCtx);

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') g.time += dt;
    g.shake = Math.max(0, g.shake - dt * 40);
    g.revealT = Math.max(0, g.revealT - dt);
    cam.update(dt);
    parts.update(dt);

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        for (const k of SIZE_KEYS) if (inRect(sizeBtns[k], c.x, c.y)) startGame(k);
        continue;
      }
      if (g.phase === 'win' || g.phase === 'lose') {
        if (inRect(againBtn, c.x, c.y)) startGame(g.key);
        else if (inRect(changeBtn, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (inRect(flagBtn, c.x, c.y)) {
        g.flagMode = !g.flagMode;
        sfx.tone(g.flagMode ? 560 : 440, 0.04, 'triangle', 0.08);
        continue;
      }
      if (inRect(resetBtn, c.x, c.y)) {
        startGame(g.key);
        continue;
      }
      if (inRect(menuBtn, c.x, c.y)) {
        g.phase = 'menu';
        continue;
      }
      const i = cellAt(c.x, c.y);
      if (i < 0) continue;
      const cell = g.board[i];
      if (!cell) continue;
      if (g.flagMode) {
        if (cell.revealed && cell.adj > 0) chordIndex(i);
        else flagIndex(i);
      } else if (cell.revealed) {
        if (cell.adj > 0) chordIndex(i);
      } else {
        revealIndex(i);
      }
    }
    if (g.phase === 'play' && st.pressed.has('f')) {
      g.flagMode = !g.flagMode;
      sfx.tone(g.flagMode ? 560 : 440, 0.04, 'triangle', 0.08);
    }

    ctx.save();
    // camera roll + shake (Camera25D) plus the short mine-blast wobble
    ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
    ctx.rotate(cam.roll);
    ctx.translate(-W / 2, -H / 2);
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.72 });
    motes(ctx, W, H, t, { colors: ['#6fd3ff', '#ff6b8a', '#ffd166'], n: 30, seed: 12, rise: 10 });

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.35)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 340, 90, 680, 480, 26, { top: 'rgba(40,58,128,.88)', fill: 'rgba(12,17,44,.86)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(110,160,255,.5)', glow: 'rgba(110,170,255,.25)', sheen: t, shadow: 40 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      glowText(ctx, '💣 MINESWEEPER', W / 2, 186, { size: 58, color: '#eaf4ff', glow: '#6fd3ff', blur: 26 });
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Open all safe cells, flag the mines. The first open is always safe!', W / 2, 226);
      ctx.fillStyle = '#9aa6dd';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Left click: open cell  ·  Right click: flag  ·  F key: toggle flag mode', W / 2, 258);
      ctx.fillText('Click an opened number when enough flags surround it: quick-open the rest', W / 2, 282);
      for (const k of SIZE_KEYS) {
        const cfg = CONFIGS[k];
        const b = store.get<number>('minesweeper:best:' + k, 0);
        drawButton(ctx, sizeBtns[k], SIZE_LABELS[k], { hover: inRect(sizeBtns[k], st.ptr.x, st.ptr.y), size: 22, color: SIZE_COLORS[k] });
        ctx.fillStyle = '#aeb8e8';
        ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(cfg.label, sizeBtns[k].x + sizeBtns[k].w / 2, sizeBtns[k].y + sizeBtns[k].h + 20);
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(b > 0 ? `Best: ${b.toFixed(1)}s` : 'No record yet', sizeBtns[k].x + sizeBtns[k].w / 2, sizeBtns[k].y + sizeBtns[k].h + 38);
      }
      drawAnimeChar(ctx, SAPPER, W / 2 + 438, 596, 132, { pose: 'idle', facing: 'left', t, cache: false });
    } else {
      // HUD
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('💣 MINESWEEPER', 40, 44);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      const remaining = Math.max(0, g.mines - g.flags);
      ctx.fillText(`${CONFIGS[g.key].label}  ·  Left: ${remaining}  ·  ⏱ ${Math.floor(g.time)}s  ·  Best: ${g.best > 0 ? g.best.toFixed(1) + 's' : '—'}`, 40, 70);
      drawButton(ctx, flagBtn, g.flagMode ? '🚩 Flags: ON' : '🚩 Flags: OFF', { hover: inRect(flagBtn, st.ptr.x, st.ptr.y), size: 15, color: g.flagMode ? ['#9c3a7a', '#d84bd8'] : ['#3a4160', '#565f86'] });
      drawButton(ctx, resetBtn, '🔄 Play again', { hover: inRect(resetBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#2b3a8a', '#4a63e8'] });
      drawButton(ctx, menuBtn, '🏠 Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4160', '#565f86'] });

      // board panel
      const bw = g.cols * g.cell, bh = g.rows * g.cell;
      glass(ctx, g.ox - 12, g.oy - 12, bw + 24, bh + 24, 16, { top: 'rgba(26,36,86,.92)', fill: 'rgba(9,13,34,.94)', bottom: 'rgba(5,7,20,.96)', border: 'rgba(110,150,255,.35)', shadow: 28 });

      const hover = cellAt(st.ptr.x, st.ptr.y);
      // board slab thickness under the grid (2.5D base)
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      rr(ctx, g.ox - 4, g.oy + 8, bw + 8, bh + 8, 12);
      ctx.fill();
      const slab = ctx.createLinearGradient(0, g.oy + bh, 0, g.oy + bh + 14);
      slab.addColorStop(0, '#3a4a9c');
      slab.addColorStop(1, '#141c44');
      rr(ctx, g.ox - 4, g.oy + bh - 4, bw + 8, 18, 8);
      ctx.fillStyle = slab;
      ctx.fill();
      ctx.restore();

      for (let i = 0; i < g.board.length; i++) {
        const c = g.board[i];
        const x = g.ox + (i % g.cols) * g.cell;
        const y = g.oy + Math.floor(i / g.cols) * g.cell;
        const pop = c.revealed && g.revealSet.has(i) ? clamp(g.revealT / 0.3, 0, 1) : 0;
        ctx.save();
        if (pop > 0) {
          const s = 1.18 - 0.18 * (1 - pop) * (1 - pop);
          ctx.translate(x + g.cell / 2, y + g.cell / 2);
          ctx.scale(s, s);
          ctx.translate(-(x + g.cell / 2), -(y + g.cell / 2));
        }
        if (c.revealed) {
          drawRevealedCell(ctx, x, y, g.cell, c.adj, c.mine, g.phase === 'lose', t, c.adj > 0 ? NUM_COLORS[c.adj] : '');
        } else {
          const lifted = i === hover && g.phase === 'play';
          drawHiddenTile(ctx, x, y, g.cell, lifted, t, c.flagged, g.key === 'large');
        }
        ctx.restore();
      }
      parts.draw(ctx);

      if (g.phase === 'win' || g.phase === 'lose') {
        ctx.fillStyle = 'rgba(4,6,16,.58)';
        ctx.fillRect(0, 0, W, H);
        const win = g.phase === 'win';
        glass(ctx, W / 2 - 320, 190, 640, 380, 26, {
          top: win ? 'rgba(84,62,24,.92)' : 'rgba(86,26,40,.92)',
          fill: 'rgba(14,14,22,.9)', bottom: 'rgba(6,6,10,.95)',
          border: win ? 'rgba(255,210,100,.75)' : 'rgba(255,110,120,.75)',
          glow: win ? 'rgba(255,200,90,.35)' : 'rgba(255,80,90,.3)', shadow: 36,
        });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, win ? (g.newBest ? '🏆 NEW RECORD!' : '🎉 VICTORY!') : '💥 HIT A MINE!', W / 2, 280, { size: 46, color: win ? '#ffd166' : '#ff8a94', glow: win ? '#ffb020' : '#ff4050', blur: 24 });
        drawAnimePortrait(ctx, SAPPER, W / 2 - 248, 300, 84, {});
        if (!win) {
          ctx.fillStyle = '#ff8a94';
          ctx.font = `900 40px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✖', W / 2 - 206, 262);
        }
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(win ? `Time: ${g.time.toFixed(1)}s  ·  Best: ${g.best.toFixed(1)}s` : `You opened a mine after ${g.time.toFixed(0)}s`, W / 2, 336);
        ctx.fillStyle = '#9aa6dd';
        ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(win ? 'Excellent! Try a bigger board.' : 'Don’t give up — flag more carefully next time!', W / 2, 368);
        drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#2b3a8a', '#4a63e8'] });
        drawButton(ctx, changeBtn, '📐  Change board size', { hover: inRect(changeBtn, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4160', '#565f86'] });
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    fx.render(t, { bloom: 0.4, chroma: 0.2, flash: clamp(g.shake / 14, 0, 1) * 0.12, glitch: 0 });
    st.endFrame();
  });

  return () => {
    stop();
    st.canvas.removeEventListener('contextmenu', onCtx);
    fx.dispose();
    st.destroy();
  };
}

// ---------- 2.5D board pieces ----------

/** Raised stone block with a lit top face, dark front face and contact shadow. */
function drawHiddenTile(ctx: Ctx, x: number, y: number, cell: number, hover: boolean, t: number, flagged: boolean, dense: boolean) {
  const pad = dense ? 1.4 : 2;
  const thick = Math.max(3, cell * 0.15);
  const s = cell - pad * 2 - thick;
  const tx = x + pad;
  const lift = hover ? 2 : 0;
  const ty = y + pad - lift + (dense ? 0.5 : 1);
  const rad = Math.max(3, s * 0.16);
  const cx = tx + s / 2;

  // contact shadow on the slab
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  rr(ctx, tx + 1.5, ty + s + thick - 3, s, thick + 4, rad);
  ctx.fill();

  // front face (thickness)
  const front = ctx.createLinearGradient(0, ty + s - 3, 0, ty + s + thick + 2);
  front.addColorStop(0, hover ? '#2c4aa6' : '#243582');
  front.addColorStop(1, hover ? '#122056' : '#0d1640');
  rr(ctx, tx, ty + s - 3, s, thick + 5, rad * 0.8);
  ctx.fillStyle = front;
  ctx.fill();

  // top face
  const top = ctx.createLinearGradient(tx, ty, tx + s, ty + s);
  if (hover) {
    top.addColorStop(0, '#a8bcff');
    top.addColorStop(0.45, '#6d83e6');
    top.addColorStop(1, '#425fc4');
  } else {
    top.addColorStop(0, '#7d93ee');
    top.addColorStop(0.45, '#4c60c0');
    top.addColorStop(1, '#2d3d94');
  }
  rr(ctx, tx, ty, s, s, rad);
  ctx.fillStyle = top;
  ctx.fill();
  // bevel highlight (top-left) and shade (bottom-right)
  ctx.strokeStyle = 'rgba(220,235,255,.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(tx + rad, ty + 1.2);
  ctx.lineTo(tx + s - rad, ty + 1.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,16,50,.45)';
  ctx.beginPath();
  ctx.moveTo(tx + 1.2, ty + rad);
  ctx.lineTo(tx + 1.2, ty + s - rad);
  ctx.stroke();
  // rivet studs in the corners
  if (s >= 18) {
    const r = Math.max(1.2, s * 0.055);
    ctx.fillStyle = 'rgba(190,210,255,.5)';
    for (const [ox, oy] of [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]]) {
      ctx.beginPath();
      ctx.arc(tx + s * ox, ty + s * oy, r, 0, TAU);
      ctx.fill();
    }
  }
  // glossy sheen sweep
  const sh = (Math.sin(t * 1.4 + x * 0.03 + y * 0.05) + 1) / 2;
  ctx.save();
  rr(ctx, tx, ty, s, s, rad);
  ctx.clip();
  const gl = ctx.createLinearGradient(tx + s * (sh - 0.3), ty, tx + s * (sh + 0.3), ty + s);
  gl.addColorStop(0, 'rgba(255,255,255,0)');
  gl.addColorStop(0.5, hover ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.14)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(tx, ty, s, s);
  ctx.restore();

  if (flagged) drawFlag(ctx, cx, ty + s * 0.52, s * 0.44, t);
}

/** Sunken revealed cell: dark inset slab, number or mine. */
function drawRevealedCell(ctx: Ctx, x: number, y: number, cell: number, adj: number, mine: boolean, lost: boolean, t: number, numColor: string) {
  const pad = cell > 26 ? 1 : 0.5;
  const x0 = x + pad, y0 = y + pad, s = cell - pad * 2;
  const cx = x0 + s / 2, cy = y0 + s / 2;
  const rad = Math.max(3, s * 0.14);

  // inset well
  const well = ctx.createLinearGradient(x0, y0, x0 + s, y0 + s);
  if (mine && lost) {
    well.addColorStop(0, '#5a1424');
    well.addColorStop(1, '#2a0a14');
  } else {
    well.addColorStop(0, '#0a1236');
    well.addColorStop(0.55, '#111c4a');
    well.addColorStop(1, '#1c2c6a');
  }
  rr(ctx, x0, y0, s, s, rad);
  ctx.fillStyle = well;
  ctx.fill();
  // inner shadow along top/left and highlight along bottom/right
  ctx.save();
  rr(ctx, x0, y0, s, s, rad);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(x0, y0, s, 2.5);
  ctx.fillRect(x0, y0, 2.5, s);
  ctx.fillStyle = 'rgba(140,170,255,.2)';
  ctx.fillRect(x0, y0 + s - 1.5, s, 1.5);
  ctx.fillRect(x0 + s - 1.5, y0, 1.5, s);
  ctx.restore();
  ctx.strokeStyle = 'rgba(110,150,255,.22)';
  ctx.lineWidth = 1;
  rr(ctx, x0 + 0.5, y0 + 0.5, s - 1, s - 1, rad);
  ctx.stroke();

  if (mine) {
    drawBomb(ctx, cx, cy, s * 0.34, t);
    return;
  }
  if (adj > 0) {
    const fs = Math.floor(s * 0.6);
    ctx.save();
    ctx.font = `900 ${fs}px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = numColor;
    ctx.shadowBlur = 8;
    ctx.fillStyle = numColor || '#fff';
    ctx.fillText(String(adj), cx, cy + 1.5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillText(String(adj), cx - 0.6, cy + 0.8);
    ctx.restore();
  } else if (s >= 16) {
    // soft pebble dimple for empty cells
    ctx.fillStyle = 'rgba(120,150,230,.12)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, s * 0.16, s * 0.1, 0, 0, TAU);
    ctx.fill();
  }
}

/** Glossy vector bomb with fuse and spark. */
function drawBomb(ctx: Ctx, cx: number, cy: number, r: number, t: number) {
  ctx.save();
  // fuse
  ctx.strokeStyle = '#c9a46a';
  ctx.lineWidth = Math.max(1.4, r * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.35, cy - r * 0.75);
  ctx.quadraticCurveTo(cx + r * 0.95, cy - r * 1.15, cx + r * 1.15, cy - r * 0.55);
  ctx.stroke();
  // spark
  const sp = 0.7 + 0.3 * Math.sin(t * 14 + cx);
  const sx = cx + r * 1.15, sy = cy - r * 0.55;
  const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.7 * sp);
  sg.addColorStop(0, 'rgba(255,255,220,.95)');
  sg.addColorStop(0.5, 'rgba(255,190,80,.8)');
  sg.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.7 * sp, 0, TAU);
  ctx.fill();
  // body
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  g.addColorStop(0, '#6a7896');
  g.addColorStop(0.35, '#2a3350');
  g.addColorStop(1, '#070b18');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.12, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,255,.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // cap
  ctx.fillStyle = '#3a4666';
  rr(ctx, cx - r * 0.28, cy - r * 0.82, r * 0.56, r * 0.4, r * 0.14);
  ctx.fill();
  // specular
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.36, cy - r * 0.16, r * 0.24, r * 0.15, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Waving pennant flag on a pole with base shadow. */
function drawFlag(ctx: Ctx, cx: number, cy: number, r: number, t: number) {
  ctx.save();
  // base shadow
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.62, r * 0.45, r * 0.16, 0, 0, TAU);
  ctx.fill();
  // pole
  ctx.strokeStyle = '#e6edff';
  ctx.lineWidth = Math.max(1.6, r * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.36, cy + r * 0.62);
  ctx.lineTo(cx - r * 0.36, cy - r * 0.7);
  ctx.stroke();
  // golden finial
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx - r * 0.36, cy - r * 0.76, r * 0.14, 0, TAU);
  ctx.fill();
  // waving pennant
  const w = Math.sin(t * 6 + cx * 0.1) * r * 0.12;
  const g = ctx.createLinearGradient(cx - r * 0.3, cy - r * 0.6, cx + r * 0.8, cy - r * 0.1);
  g.addColorStop(0, '#ff8a8a');
  g.addColorStop(0.5, '#ff3d5a');
  g.addColorStop(1, '#c21e3d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.3, cy - r * 0.62);
  ctx.quadraticCurveTo(cx + r * 0.25, cy - r * 0.66 + w, cx + r * 0.78, cy - r * 0.36 + w);
  ctx.quadraticCurveTo(cx + r * 0.25, cy - r * 0.08 - w, cx - r * 0.3, cy - r * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.3, cy - r * 0.62);
  ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.6 + w, cx + r * 0.5, cy - r * 0.46 + w);
  ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.44 + w, cx - r * 0.3, cy - r * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
