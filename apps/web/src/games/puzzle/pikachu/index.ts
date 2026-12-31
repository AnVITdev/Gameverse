// Connect — connect 2 identical cells by a path of up to 2 folds.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt, easeOutCubic,
} from '../../../engine/core';
import {
  SIZES, SizeId, Board, Pos, EMPTY, makeBoard, findPath, findMove, countLeft, shuffleBoard,
  scoreForLink, starsForTime, cloneBoard,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);

const ICONS = ['🍎', '🍇', '🍌', '🍉', '🍓', '🍒', '🍑', '🍍', '🥝', '🥥', '🍋', '🥕', '🌽', '🍄', '🫐', '🥑'];
const HUES: [string, string][] = [
  ['#ff8a8a', '#c93a4a'], ['#8fe0a8', '#2e8c5a'], ['#ffe27a', '#c9971c'], ['#b39bff', '#5a3fc4'],
  ['#ffb07a', '#c4642a'], ['#8fc8ff', '#2e5fc4'], ['#ff9fc0', '#c43a72'], ['#8fe6dc', '#1f8a8a'],
  ['#ffe98a', '#b39a1c'], ['#c7a6ff', '#6a3fb0'], ['#ffa3a3', '#b83535'], ['#a8e06a', '#4a8a1c'],
  ['#ffd08a', '#bf7a1c'], ['#9fc4ff', '#3a4fc4'], ['#ffc2a8', '#bf5a2a'], ['#d9c7a8', '#8a6a3f'],
];

const SIZE_LIST: { id: SizeId; label: string }[] = [
  { id: 'easy', label: 'EASY · 6×10' },
  { id: 'normal', label: 'NORMAL · 8×12' },
  { id: 'hard', label: 'HARD · 10×14' },
  { id: 'asia', label: 'ASIA · 12×16' },
];

const LINKER: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-mage')!;
  return {
    ...base,
    id: 'link-mage',
    name: 'Connect',
    title: 'Connect Mage',
    weapon: 'staff',
    colors: { ...base.colors, outfit: '#3a6ae0', outfit2: '#1c2f7a', accent: '#ffd166', hair: '#ffe27a', hairHi: '#fff6c9' },
  };
})();

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('pikachu');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.38, thr: 0.62, chroma: 0.18, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'win' | 'lose';
  const BX = 40, BY = 104, BW = 900, BH = 596;
  const g = {
    phase: 'menu' as Phase,
    size: 'normal' as SizeId,
    board: [] as Board,
    rows: 0,
    cols: 0,
    cs: 56,
    ox: 0,
    oy: 0,
    sel: null as Pos | null,
    hint: null as [Pos, Pos] | null,
    hintT: 0,
    pathFx: null as { pts: Pos[]; t: number } | null,
    score: 0,
    combo: 0,
    lastLinkAt: -99,
    pairs: 0,
    totalPairs: 0,
    time: 0,
    hints: 0,
    shuffles: 0,
    msg: '',
    msgT: 0,
    best: 0,
    lastGain: 0,
    gainT: 0,
    shake: 0,
    newBest: false,
    stars: 0,
    winScore: 0,
    winBonus: 0,
  };

  const menuBtn: Rect = { x: 54, y: 28, w: 150, h: 44 };
  const sideBtn = (i: number): Rect => ({ x: 972, y: 392 + i * 64, w: 248, h: 54 });
  const againBtn: Rect = { x: W / 2 - 240, y: 488, w: 220, h: 58 };
  const changeBtn: Rect = { x: W / 2 + 20, y: 488, w: 220, h: 58 };
  const sizeRect = (i: number): Rect => ({ x: 210 + i * 220, y: 336, w: 200, h: 70 });

  const bestKey = (s: SizeId) => `pikachu:best:${s}`;

  function layout() {
    const s = SIZES[g.size];
    g.rows = s.rows;
    g.cols = s.cols;
    g.cs = Math.floor(Math.min(BW / (g.cols + 2), BH / (g.rows + 2)));
    g.ox = BX + Math.floor((BW - g.cols * g.cs) / 2);
    g.oy = BY + Math.floor((BH - g.rows * g.cs) / 2);
  }

  function start(size: SizeId) {
    g.size = size;
    const s = SIZES[size];
    g.board = makeBoard(s.rows, s.cols, s.kinds);
    layout();
    g.totalPairs = (s.rows * s.cols) / 2;
    g.pairs = 0;
    g.score = 0;
    g.combo = 0;
    g.lastLinkAt = -99;
    g.time = 0;
    g.hints = s.hints;
    g.shuffles = s.shuffles;
    g.sel = null;
    g.hint = null;
    g.hintT = 0;
    g.pathFx = null;
    g.msg = '';
    g.msgT = 0;
    g.gainT = 0;
    g.shake = 0;
    g.newBest = false;
    g.best = store.get<number>(bestKey(size), 0);
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(540, 0.08, 'triangle', 0.14);
  }

  function centerOf(p: Pos) {
    return { x: g.ox + (p.c + 0.5) * g.cs, y: g.oy + (p.r + 0.5) * g.cs };
  }

  function autoShuffle() {
    const ok = shuffleBoard(g.board);
    g.sel = null;
    g.hint = null;
    if (ok) {
      g.msg = 'No moves left — auto-shuffling!';
      g.msgT = 2.2;
      sfx.tone(300, 0.12, 'sine', 0.12, 520);
    } else {
      g.phase = 'lose';
      sfx.tone(220, 0.3, 'sawtooth', 0.14, 90);
    }
  }

  function pick(p: Pos) {
    if (g.phase !== 'play') return;
    if (p.r < 0 || p.r >= g.rows || p.c < 0 || p.c >= g.cols) return;
    if (g.board[p.r][p.c] === EMPTY) return;
    g.hint = null;
    g.hintT = 0;
    if (!g.sel) {
      g.sel = p;
      sfx.tone(420, 0.05, 'triangle', 0.1);
      return;
    }
    if (g.sel.r === p.r && g.sel.c === p.c) {
      g.sel = null;
      return;
    }
    const a = g.sel;
    if (g.board[a.r][a.c] === g.board[p.r][p.c]) {
      const path = findPath(g.board, a, p);
      if (path) {
        g.board[a.r][a.c] = EMPTY;
        g.board[p.r][p.c] = EMPTY;
        g.combo = g.time - g.lastLinkAt <= 3 ? g.combo + 1 : 1;
        g.lastLinkAt = g.time;
        g.lastGain = scoreForLink(g.combo);
        g.gainT = 0.9;
        g.score += g.lastGain;
        g.pairs++;
        g.sel = null;
        g.pathFx = { pts: path, t: 0.36 };
        const ca = centerOf(a), cb = centerOf(p);
        parts.burst(ca.x, ca.y, 14, { colors: ['#ffd166', '#7dffb2', '#fff'], speed: 180, size: 4, life: 0.45 });
        parts.burst(cb.x, cb.y, 14, { colors: ['#ffd166', '#7dffb2', '#fff'], speed: 180, size: 4, life: 0.45 });
        sfx.tone(600 + Math.min(g.combo, 8) * 40, 0.08, 'triangle', 0.14);
        if (countLeft(g.board) === 0) {
          const bonus = Math.max(0, 2400 - Math.floor(g.time) * 15);
          g.winBonus = bonus;
          g.winScore = g.score + bonus;
          g.stars = starsForTime(g.time, g.rows, g.cols);
          const prev = store.get<number>(bestKey(g.size), 0);
          g.newBest = g.winScore > prev;
          if (g.newBest) {
            g.best = g.winScore;
            store.set(bestKey(g.size), g.best);
          }
          recordScore('pikachu', g.winScore);
          g.phase = 'win';
          sfx.tone(523, 0.15, 'triangle', 0.2);
          sfx.tone(659, 0.15, 'triangle', 0.2, undefined, 0.13);
          sfx.tone(784, 0.3, 'triangle', 0.2, undefined, 0.26);
        } else if (!findMove(g.board)) {
          autoShuffle();
        }
        return;
      }
    }
    // Unable to connect: select new cell again + vibrate slightly
    g.sel = p;
    g.shake = 0.18;
    sfx.tone(180, 0.08, 'square', 0.07);
  }

  function useHint() {
    if (g.phase !== 'play' || g.hints <= 0) return;
    const mv = findMove(g.board);
    if (!mv) return;
    g.hints--;
    g.hint = mv;
    g.hintT = 2.6;
    sfx.tone(720, 0.08, 'sine', 0.12);
  }

  function useShuffle() {
    if (g.phase !== 'play' || g.shuffles <= 0) return;
    if (!shuffleBoard(g.board)) {
      g.msg = 'Cannot shuffle any more!';
      g.msgT = 1.6;
      return;
    }
    g.shuffles--;
    g.sel = null;
    g.hint = null;
    g.hintT = 0;
    g.msg = 'Shuffled!';
    g.msgT = 1.4;
    sfx.tone(300, 0.12, 'sine', 0.12, 560);
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') {
      g.time += dt;
      if (g.hintT > 0) {
        g.hintT -= dt;
        if (g.hintT <= 0) g.hint = null;
      }
    }
    if (g.msgT > 0) g.msgT -= dt;
    if (g.gainT > 0) g.gainT -= dt;
    if (g.shake > 0) g.shake -= dt;
    if (g.pathFx) {
      g.pathFx.t -= dt;
      if (g.pathFx.t <= 0) g.pathFx = null;
    }
    parts.update(dt);

    // shortcut
    if (g.phase === 'play') {
      if (st.pressed.has('h')) useHint();
      if (st.pressed.has('s')) useShuffle();
      if (st.pressed.has('r')) start(g.size);
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'win' || g.phase === 'lose') {
      if (st.pressed.has('r') || st.pressed.has(' ')) start(g.size);
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'menu') {
      if (st.pressed.has('1')) start('easy');
      if (st.pressed.has('2')) start('normal');
      if (st.pressed.has('3')) start('hard');
      if (st.pressed.has('4')) start('asia');
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        for (let i = 0; i < SIZE_LIST.length; i++) {
          if (inRect(sizeRect(i), c.x, c.y)) start(SIZE_LIST[i].id);
        }
        continue;
      }
      if (g.phase === 'win' || g.phase === 'lose') {
        if (inRect(againBtn, c.x, c.y)) start(g.size);
        else if (inRect(changeBtn, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      // play
      if (inRect(sideBtn(0), c.x, c.y)) { useHint(); continue; }
      if (inRect(sideBtn(1), c.x, c.y)) { useShuffle(); continue; }
      if (inRect(sideBtn(2), c.x, c.y)) { start(g.size); continue; }
      if (inRect(sideBtn(3), c.x, c.y)) { g.phase = 'menu'; continue; }
      const gx = Math.floor((c.x - g.ox) / g.cs);
      const gy = Math.floor((c.y - g.oy) / g.cs);
      if (gx >= 0 && gx < g.cols && gy >= 0 && gy < g.rows) pick({ r: gy, c: gx });
    }

    ctx.save();
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ffd166', '#8fd0ff', '#ff8fa3', '#7dffb2'], n: 36, seed: 11, rise: 10 });

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.3)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, 300, 92, 680, 536, 26, { top: 'rgba(40,48,96,.88)', fill: 'rgba(12,16,36,.88)', bottom: 'rgba(5,7,18,.94)', border: 'rgba(255,209,102,.5)', glow: 'rgba(255,190,80,.22)', sheen: t, shadow: 44 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const tg = ctx.createLinearGradient(0, 130, 0, 192);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.5, '#ffe9a8');
      tg.addColorStop(1, '#ffb84d');
      ctx.save();
      ctx.shadowColor = '#ffb84d';
      ctx.shadowBlur = 26;
      ctx.fillStyle = tg;
      ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🔗 LINK UP', W / 2, 184);
      ctx.restore();
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `500 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Pick 2 identical tiles with a connecting path of at most 2 turns.', W / 2, 232);
      ctx.fillStyle = '#93a0d8';
      ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Clear all tiles to win. Connect fast in a row to multiply streak points.', W / 2, 262);
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Choose difficulty', W / 2, 312);
      for (let i = 0; i < SIZE_LIST.length; i++) {
        const r = sizeRect(i);
        const col: [string, string] = i === 0 ? ['#1f8a5a', '#38c47a'] : i === 1 ? ['#2b3a8a', '#4a63e8'] : i === 2 ? ['#8a2b4a', '#e84a7a'] : ['#3a1a6a', '#8a3ae0'];
        drawButton(ctx, r, SIZE_LIST[i].label, { hover: inRect(r, st.ptr.x, st.ptr.y), color: col, size: 20 });
      }
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Keys: H hint · S shuffle · R play again · Esc main menu', W / 2, 450);
      const sName = (id: SizeId) => id === 'easy' ? 'Easy' : id === 'normal' ? 'Normal' : id === 'hard' ? 'Hard' : 'ASIA';
      const bests = SIZE_LIST.map((s) => `${sName(s.id)}: ${fmt(store.get<number>(bestKey(s.id), 0)) || '—'}`).join('   ·   ');
      ctx.fillStyle = '#ffd166';
      ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🏆 Best — ${bests}`, W / 2, 492);
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Keys 1 / 2 / 3 / 4 to start quickly', W / 2, 588);
      drawAnimeChar(ctx, LINKER, 150, 606, 196, { pose: 'idle', facing: 'right', t, cache: false });
      drawAnimeChar(ctx, LINKER, W - 150, 600, 170, { pose: 'attack', facing: 'left', t: t + 0.4, cache: false });
    } else {
      // ---------- HUD ----------
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      drawButton(ctx, menuBtn, '← Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#2a3358', '#4a5a9c'], size: 17 });
      ctx.fillStyle = '#fff';
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🔗 LINK UP', 226, 52);
      drawAnimePortrait(ctx, LINKER, 1072, 50, 48, {});
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      const sizeName = g.size === 'easy' ? 'Easy' : g.size === 'normal' ? 'Normal' : g.size === 'hard' ? 'Hard' : 'ASIA';
      ctx.fillText(`${sizeName} · ${g.rows}×${g.cols}`, 226, 76);

      // ---------- chessboard ----------
      const shakeX = g.shake > 0 ? Math.sin(g.shake * 90) * 3 * (g.shake / 0.18) : 0;
      ctx.save();
      ctx.translate(shakeX, 0);
      rr(ctx, g.ox - 14, g.oy - 14, g.cols * g.cs + 28, g.rows * g.cs + 28, 20);
      ctx.fillStyle = 'rgba(7,10,26,.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,150,255,.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // background grid
      ctx.strokeStyle = 'rgba(255,255,255,.05)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= g.cols; c++) {
        ctx.beginPath();
        ctx.moveTo(g.ox + c * g.cs + 0.5, g.oy);
        ctx.lineTo(g.ox + c * g.cs + 0.5, g.oy + g.rows * g.cs);
        ctx.stroke();
      }
      for (let r = 0; r <= g.rows; r++) {
        ctx.beginPath();
        ctx.moveTo(g.ox, g.oy + r * g.cs + 0.5);
        ctx.lineTo(g.ox + g.cols * g.cs, g.oy + r * g.cs + 0.5);
        ctx.stroke();
      }
      // cells
      const pad = Math.max(3, Math.round(g.cs * 0.07));
      for (let r = 0; r < g.rows; r++) {
        for (let c = 0; c < g.cols; c++) {
          const v = g.board[r][c];
          if (v === EMPTY) continue;
          const x = g.ox + c * g.cs + pad;
          const y = g.oy + r * g.cs + pad;
          const s = g.cs - pad * 2;
          const hue = HUES[v % HUES.length];
          const isSel = !!g.sel && g.sel.r === r && g.sel.c === c;
          const isHint = !!g.hint && g.hintT > 0 && ((g.hint[0].r === r && g.hint[0].c === c) || (g.hint[1].r === r && g.hint[1].c === c));
          const rad = Math.max(8, g.cs * 0.2);
          const depth = Math.max(5, Math.round(g.cs * 0.13));
          const lift = isSel ? -Math.max(3, Math.round(g.cs * 0.08)) : 0;
          const ty = y + lift;
          ctx.save();
          // shadow falls at the base of the block
          ctx.fillStyle = 'rgba(0,0,0,.42)';
          rr(ctx, x + 3, ty + depth + 4, s, s, rad);
          ctx.fill();
          // 2.5D block front
          const faceG = ctx.createLinearGradient(0, ty + s - 10, 0, ty + s + depth);
          faceG.addColorStop(0, hue[1]);
          faceG.addColorStop(1, '#0c0f24');
          ctx.fillStyle = faceG;
          rr(ctx, x, ty + depth, s, s, rad);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,.35)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // block top surface
          rr(ctx, x, ty, s, s, rad);
          const gg = ctx.createLinearGradient(x, ty, x, ty + s);
          gg.addColorStop(0, hue[0]);
          gg.addColorStop(1, hue[1]);
          ctx.fillStyle = gg;
          ctx.shadowColor = isSel ? '#ffffff' : isHint ? '#ffd166' : 'rgba(0,0,0,.4)';
          ctx.shadowBlur = isSel ? 18 : isHint ? 16 : 6;
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.lineWidth = isSel ? 3 : 1.5;
          ctx.strokeStyle = isSel ? '#ffffff' : isHint ? '#ffd166' : 'rgba(255,255,255,.35)';
          ctx.stroke();
          // bright edge above
          ctx.strokeStyle = 'rgba(255,255,255,.5)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x + rad * 0.7, ty + 1.6);
          ctx.lineTo(x + s - rad * 0.7, ty + 1.6);
          ctx.stroke();
          // shine above
          rr(ctx, x + s * 0.12, ty + s * 0.07, s * 0.76, s * 0.26, s * 0.12);
          ctx.fillStyle = 'rgba(255,255,255,.2)';
          ctx.fill();
          ctx.font = `${Math.floor(s * 0.56)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ICONS[v % ICONS.length], x + s / 2, ty + s / 2 + s * 0.03);
          if (isHint) {
            ctx.strokeStyle = 'rgba(255,209,102,' + (0.55 + 0.45 * Math.sin(t * 10)) + ')';
            ctx.lineWidth = 3;
            rr(ctx, x - 3, y - 3, s + 6, s + 6, Math.max(10, g.cs * 0.22));
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      // newly joined seam
      if (g.pathFx) {
        const a = Math.max(0, Math.min(1, g.pathFx.t / 0.36));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = Math.max(5, g.cs * 0.14);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        g.pathFx.pts.forEach((p, i) => {
          const q = centerOf(p);
          if (i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        });
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // floating notification
      if (g.msgT > 0 && g.msg) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, g.msgT / 0.4);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
        const tw = ctx.measureText(g.msg).width + 44;
        rr(ctx, W / 2 - tw / 2, 606, tw, 44, 22);
        ctx.fillStyle = 'rgba(8,12,30,.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,209,102,.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffe9a8';
        ctx.fillText(g.msg, W / 2, 629);
        ctx.restore();
      }

      // ---------- right panel ----------
      glass(ctx, 952, 104, 288, 560, 22, { top: 'rgba(30,38,80,.82)', fill: 'rgba(10,14,32,.82)', bottom: 'rgba(5,7,18,.92)', border: 'rgba(120,150,255,.32)', glow: 'rgba(90,120,255,.14)', shadow: 26 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 40px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(fmt(g.score), 1096, 162);
      ctx.fillStyle = '#93a0d8';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('SCORE', 1096, 184);
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Left: ${countLeft(g.board)} tiles · ${g.pairs}/${g.totalPairs} pairs`, 1096, 222);
      ctx.fillStyle = g.combo >= 2 ? '#ffd166' : '#93a0d8';
      ctx.fillText(`⏱ ${g.time.toFixed(1)}s   ·   🔥 streak x${Math.max(1, g.combo)}`, 1096, 250);
      ctx.fillStyle = '#93a0d8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🏆 Best: ${fmt(g.best) || '—'}`, 1096, 278);
      if (g.gainT > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, g.gainT / 0.3);
        ctx.fillStyle = '#7dffb2';
        ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`+${g.lastGain}`, 1096, 304 - (0.9 - g.gainT) * 14);
        ctx.restore();
      }
      drawButton(ctx, sideBtn(0), `💡 Hint (H): ${g.hints}`, { hover: inRect(sideBtn(0), st.ptr.x, st.ptr.y), color: ['#2b6a8a', '#3aa0d8'], size: 18, disabled: g.hints <= 0 });
      drawButton(ctx, sideBtn(1), `🔀 Shuffle (S): ${g.shuffles}`, { hover: inRect(sideBtn(1), st.ptr.x, st.ptr.y), color: ['#6a4a9c', '#9a6be8'], size: 18, disabled: g.shuffles <= 0 });
      drawButton(ctx, sideBtn(2), '🔄 Play again (R)', { hover: inRect(sideBtn(2), st.ptr.x, st.ptr.y), color: ['#2b3a8a', '#4a63e8'], size: 18 });
      drawButton(ctx, sideBtn(3), '🏠 Change difficulty', { hover: inRect(sideBtn(3), st.ptr.x, st.ptr.y), color: ['#3a4468', '#5a6a9c'], size: 18 });
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.font = `500 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Pick 2 identical tiles to connect.', 1096, 648);
    }

    parts.draw(ctx);

    // ---------- win/loss overlay ----------
    if (g.phase === 'win' || g.phase === 'lose') {
      const win = g.phase === 'win';
      ctx.save();
      ctx.fillStyle = 'rgba(4,6,16,.62)';
      ctx.fillRect(0, 0, W, H);
      drawAnimePortrait(ctx, LINKER, W / 2 - 292, H / 2 - 168, 62, {});
      glass(ctx, W / 2 - 330, H / 2 - 200, 660, 400, 26, win
        ? { top: 'rgba(84,62,24,.9)', fill: 'rgba(14,14,22,.9)', bottom: 'rgba(6,6,10,.95)', border: 'rgba(255,210,100,.7)', glow: 'rgba(255,200,90,.4)', shadow: 38 }
        : { top: 'rgba(74,26,36,.9)', fill: 'rgba(16,10,14,.9)', bottom: 'rgba(8,4,8,.95)', border: 'rgba(255,120,130,.6)', glow: 'rgba(255,90,110,.3)', shadow: 38 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      if (win) {
        glowText(ctx, '🎉 COMPLETE!', W / 2, H / 2 - 110, { size: 46, color: '#ffd166', glow: '#ffb020', blur: 24 });
        const stars = '⭐'.repeat(g.stars) + '☆'.repeat(3 - g.stars);
        ctx.font = `800 30px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillStyle = '#ffe9a8';
        ctx.fillText(stars, W / 2, H / 2 - 56);
        ctx.fillStyle = '#fff';
        ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`${fmt(g.winScore)} points`, W / 2, H / 2 - 6);
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Connect score: ${fmt(g.score)}  ·  Speed bonus: +${fmt(g.winBonus)}`, W / 2, H / 2 + 28);
        ctx.fillStyle = g.newBest ? '#7dffb2' : '#93a0d8';
        ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(g.newBest ? `🏆 NEW RECORD!  ${fmt(g.winScore)}` : `🏆 Best: ${fmt(g.best)}`, W / 2, H / 2 + 58);
        ctx.fillStyle = '#93a0d8';
        ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Time: ${g.time.toFixed(1)}s`, W / 2, H / 2 + 82);
      } else {
        glowText(ctx, '😵 DEAD END!', W / 2, H / 2 - 96, { size: 46, color: '#ff8fa3', glow: '#ff4d6d', blur: 22 });
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('No connectable pairs left. Try again!', W / 2, H / 2 - 40);
        ctx.fillStyle = '#ffd166';
        ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Score: ${fmt(g.score)}  ·  Left: ${countLeft(g.board)} cells`, W / 2, H / 2 - 8);
      }
      drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#9c3a7a', '#d84bd8'], size: 20 });
      drawButton(ctx, changeBtn, '🏠  Change difficulty', { hover: inRect(changeBtn, st.ptr.x, st.ptr.y), color: ['#2b3a8a', '#4a63e8'], size: 20 });
      ctx.restore();
    }

    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    fx.render(t, { bloom: 0.38, chroma: 0.18, flash: g.phase === 'win' ? Math.max(0, 1 - (g.time % 1)) * 0 : 0, glitch: 0 });
    st.endFrame();
  });
  return () => { stop(); fx.dispose(); st.destroy(); };
  void easeOutCubic; void cloneBoard;
}
