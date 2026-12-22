// Dò Mìn — 3 cỡ bàn, mở đầu an toàn, cờ, mở nhanh (chord), thắng/thua.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore,
} from '../../engine/core';
import {
  CONFIGS, SizeKey, Board, makeBoard, placeMines, revealCell, toggleFlag, flagsCount, chordCell, isWin, revealAllMines,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const NUM_COLORS = ['', '#6fd3ff', '#7dffb2', '#ffd166', '#ff9f6b', '#ff6b8a', '#d48bff', '#f0f4ff', '#b8c4ff'];
const SIZE_KEYS: SizeKey[] = ['small', 'medium', 'large'];

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('minesweeper');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.6, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.08, con: 1.04 });
  const parts = new Particles();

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
  };

  const sizeBtns: Record<SizeKey, Rect> = {
    small: { x: W / 2 - 240, y: 316, w: 220, h: 76 },
    medium: { x: W / 2 + 20, y: 316, w: 220, h: 76 },
    large: { x: W / 2 - 110, y: 408, w: 220, h: 76 },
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
      sfx.tone(523, 0.14, 'triangle', 0.18);
      sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
      sfx.tone(784, 0.26, 'triangle', 0.18, undefined, 0.24);
      parts.burst(W / 2, 300, 40, { colors: ['#6fd3ff', '#7dffb2', '#ffd166', '#fff'], speed: 300, size: 5, life: 0.9 });
    } else {
      g.phase = 'lose';
      revealAllMines(g.board);
      g.shake = 14;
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
    if (out.revealed.length > 0) sfx.tone(out.revealed.length > 4 ? 620 : 480, 0.05, 'triangle', 0.1);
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
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.72 });
    motes(ctx, W, H, t, { colors: ['#6fd3ff', '#ff6b8a', '#ffd166'], n: 30, seed: 12, rise: 10 });

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.35)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 340, 90, 680, 480, 26, { top: 'rgba(40,58,128,.88)', fill: 'rgba(12,17,44,.86)', bottom: 'rgba(6,8,24,.94)', border: 'rgba(110,160,255,.5)', glow: 'rgba(110,170,255,.25)', sheen: t, shadow: 40 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      glowText(ctx, '💣 DÒ MÌN', W / 2, 186, { size: 58, color: '#eaf4ff', glow: '#6fd3ff', blur: 26 });
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Mở hết ô an toàn, cắm cờ vào mìn. Lần mở đầu luôn an toàn!', W / 2, 226);
      ctx.fillStyle = '#9aa6dd';
      ctx.font = `500 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Chuột trái: mở ô · Chuột phải: cắm cờ · Bấm số đã mở khi đủ cờ: mở nhanh · Phím F: bật/tắt chế độ cờ', W / 2, 262);
      for (const k of SIZE_KEYS) {
        const cfg = CONFIGS[k];
        const b = store.get<number>('minesweeper:best:' + k, 0);
        const label = k === 'small' ? '😀 Dễ' : k === 'medium' ? '🙂 Vừa' : '😤 Khó';
        drawButton(ctx, sizeBtns[k], label, { hover: inRect(sizeBtns[k], st.ptr.x, st.ptr.y), size: 22, color: k === 'small' ? ['#1f8a5a', '#26c281'] : k === 'medium' ? ['#2b3a8a', '#4a63e8'] : ['#7a2b4a', '#d84b6b'] });
        ctx.fillStyle = '#aeb8e8';
        ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(cfg.label, sizeBtns[k].x + sizeBtns[k].w / 2, sizeBtns[k].y + sizeBtns[k].h + 20);
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(b > 0 ? `Kỷ lục: ${b.toFixed(1)}s` : 'Chưa có kỷ lục', sizeBtns[k].x + sizeBtns[k].w / 2, sizeBtns[k].y + sizeBtns[k].h + 38);
      }
    } else {
      // HUD
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('💣 DÒ MÌN', 40, 44);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      const remaining = Math.max(0, g.mines - g.flags);
      ctx.fillText(`${CONFIGS[g.key].label}  ·  Còn lại: ${remaining}  ·  ⏱ ${Math.floor(g.time)}s  ·  Kỷ lục: ${g.best > 0 ? g.best.toFixed(1) + 's' : '—'}`, 40, 70);
      drawButton(ctx, flagBtn, g.flagMode ? '🚩 Cờ: BẬT' : '🚩 Cờ: TẮT', { hover: inRect(flagBtn, st.ptr.x, st.ptr.y), size: 15, color: g.flagMode ? ['#9c3a7a', '#d84bd8'] : ['#3a4160', '#565f86'] });
      drawButton(ctx, resetBtn, '🔄 Chơi lại', { hover: inRect(resetBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#2b3a8a', '#4a63e8'] });
      drawButton(ctx, menuBtn, '🏠 Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4160', '#565f86'] });

      // board panel
      const bw = g.cols * g.cell, bh = g.rows * g.cell;
      glass(ctx, g.ox - 12, g.oy - 12, bw + 24, bh + 24, 16, { top: 'rgba(26,36,86,.92)', fill: 'rgba(9,13,34,.94)', bottom: 'rgba(5,7,20,.96)', border: 'rgba(110,150,255,.35)', shadow: 28 });

      const hover = cellAt(st.ptr.x, st.ptr.y);
      for (let i = 0; i < g.board.length; i++) {
        const c = g.board[i];
        const x = g.ox + (i % g.cols) * g.cell;
        const y = g.oy + Math.floor(i / g.cols) * g.cell;
        const pad = g.cell > 26 ? 2 : 1.5;
        const cx = x + g.cell / 2, cy2 = y + g.cell / 2;
        ctx.save();
        if (c.revealed) {
          rr(ctx, x + 1, y + 1, g.cell - 2, g.cell - 2, 4);
          if (c.mine) {
            ctx.fillStyle = g.phase === 'lose' ? '#7a1f2e' : '#2a3660';
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = `${Math.floor(g.cell * 0.62)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💣', cx, cy2 + 1);
          } else {
            ctx.fillStyle = 'rgba(12,20,50,.85)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(100,140,255,.1)';
            ctx.lineWidth = 1;
            ctx.stroke();
            if (c.adj > 0) {
              ctx.fillStyle = NUM_COLORS[c.adj] || '#fff';
              ctx.font = `900 ${Math.floor(g.cell * 0.56)}px 'Be Vietnam Pro', system-ui, sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(c.adj), cx, cy2 + 1);
            }
          }
        } else {
          rr(ctx, x + pad, y + pad, g.cell - pad * 2, g.cell - pad * 2, 5);
          const gg = ctx.createLinearGradient(x, y, x, y + g.cell);
          if (i === hover && g.phase === 'play') {
            gg.addColorStop(0, '#5668c4');
            gg.addColorStop(1, '#2a3a86');
          } else {
            gg.addColorStop(0, '#4254ac');
            gg.addColorStop(1, '#202c66');
          }
          ctx.fillStyle = gg;
          ctx.shadowColor = 'rgba(0,0,0,.45)';
          ctx.shadowBlur = 4;
          ctx.shadowOffsetY = 2;
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.strokeStyle = 'rgba(170,195,255,.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
          if (c.flagged) {
            ctx.font = `${Math.floor(g.cell * 0.58)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🚩', cx, cy2 + 1);
          }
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
        glowText(ctx, win ? (g.newBest ? '🏆 KỶ LỤC MỚI!' : '🎉 CHIẾN THẮNG!') : '💥 TRÚNG MÌN!', W / 2, 280, { size: 46, color: win ? '#ffd166' : '#ff8a94', glow: win ? '#ffb020' : '#ff4050', blur: 24 });
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(win ? `Thời gian: ${g.time.toFixed(1)}s  ·  Kỷ lục: ${g.best.toFixed(1)}s` : `Bạn đã mở nhầm mìn sau ${g.time.toFixed(0)}s`, W / 2, 336);
        ctx.fillStyle = '#9aa6dd';
        ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(win ? 'Xuất sắc! Thử cỡ bàn lớn hơn nhé.' : 'Đừng nản — lần sau cắm cờ kỹ hơn!', W / 2, 368);
        drawButton(ctx, againBtn, '🔄  Chơi lại', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#2b3a8a', '#4a63e8'] });
        drawButton(ctx, changeBtn, '📐  Đổi cỡ bàn', { hover: inRect(changeBtn, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4160', '#565f86'] });
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.5);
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
