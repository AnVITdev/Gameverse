// Sudoku Number Filling — 3 levels, hints, keyboard + mouse, timer and record saving.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect,
  markPlayed, recordScore, recordDaily, seedForDate, drawPauseOverlay, TAU,
} from '../../../engine/core';
import {
  DIFFS, diffDef, newSudoku, setCell, hint, isWrong, remainingDigits, HINTS_PER_GAME,
  type SudokuState, type DiffId,
} from './logic';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';

const W = 1280, H = 720;
const TILE = 60;
const GX = 66, GY = 104;
const SLAB = 16;/// Table front thickness 2.5D

const SAGE: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-mage')!;
  return {
    ...base,
    id: 'sudoku-sage',
    name: 'Mina',
    title: 'Number Sage',
    weapon: 'staff',
    colors: { ...base.colors, outfit: '#2a4fc4', outfit2: '#13246a', accent: '#4de2ff', hair: '#9fe8ff', hairHi: '#e6f8ff' },
  };
})();
const PANEL_X = 632, PANEL_W = 624;

const fmtTime = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('sudoku');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);

  type Phase = 'menu' | 'play' | 'pause' | 'win';
  const g = {
    phase: 'menu' as Phase,
    s: newSudoku('easy', 20241223) as SudokuState,
    winT: 0,
    daily: false,
    newBest: false,
    flash: '' as string,
    flashT: 0,
  };

  // numeric keypad button
  const numRect = (v: number): Rect => {
    const i = v - 1;
    return { x: PANEL_X + (i % 3) * 204, y: 112 + Math.floor(i / 3) * 74, w: 196, h: 66 };
  };
  const eraseBtn: Rect = { x: PANEL_X, y: 342, w: 306, h: 56 };
  const hintBtn: Rect = { x: PANEL_X + 314, y: 342, w: 310, h: 56 };
  const pauseBtn: Rect = { x: PANEL_X, y: 410, w: 306, h: 46 };
  const menuBtn: Rect = { x: PANEL_X + 314, y: 410, w: 310, h: 46 };
  const diffRect = (i: number): Rect => ({ x: W / 2 - 459 + i * 230, y: 392, w: 210, h: 96 });
  const newBtn: Rect = { x: W / 2 - 190, y: 448, w: 380, h: 56 };
  const backBtn: Rect = { x: W / 2 - 190, y: 516, w: 380, h: 44 };
  const dailyBtn: Rect = { x: W / 2 - 200, y: 500, w: 400, h: 54 };
  const dailyKey = () => `sudoku:daily:${seedForDate()}`;

  const bestKey = (d: DiffId) => `sudoku:best:${d}`;
  const timeKey = (d: DiffId) => `sudoku:time:${d}`;

  function startDiff(diff: DiffId, daily = false) {
    g.s = newSudoku(diff, daily ? seedForDate() : ((Date.now() & 0xffffff) ^ 0x5bd1e995) >>> 0);
    g.phase = 'play';
    g.winT = 0;
    g.daily = daily;
    g.newBest = false;
    g.flash = '';
    g.flashT = 0;
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14, 760);
  }

  function onWin() {
    g.phase = 'win';
    g.winT = 0;
    const s = g.s;
    const key = g.daily ? dailyKey() : bestKey(s.diff);
    const prev = store.get<number>(key, 0);
    if (s.score > prev) {
      store.set(key, s.score);
      g.newBest = true;
    }
    if (!g.daily) {
      const prevT = store.get<number>(timeKey(s.diff), 0);
      if (prevT === 0 || s.t < prevT) store.set(timeKey(s.diff), Math.round(s.t));
    } else recordDaily();
    recordScore('sudoku', s.score);
    sfx.tone(660, 0.12, 'triangle', 0.15);
    sfx.tone(880, 0.14, 'triangle', 0.15, 990, 0.11);
    sfx.tone(1100, 0.2, 'triangle', 0.15, 1320, 0.22);
  }

  function place(v: number) {
    const s = g.s;
    if (s.solved) return;
    const idx = s.cursor;
    if (s.given[idx]) {
      g.flash = 'This cell is a fixed puzzle number';
      g.flashT = 1.4;
      return;
    }
    if (v === s.grid[idx]) return;
    const ok = setCell(s, idx, v);
    if (!ok) return;
    if (v === 0) sfx.tone(320, 0.05, 'square', 0.06);
    else if (v === s.solution[idx]) sfx.tone(620, 0.06, 'triangle', 0.12, 760);
    else sfx.tone(220, 0.12, 'sawtooth', 0.1, 150);
    if (s.solved) onWin();
  }

  function doHint() {
    const s = g.s;
    if (s.hintsLeft <= 0) {
      g.flash = 'No hints left';
      g.flashT = 1.4;
      return;
    }
    const at = hint(s, s.cursor);
    if (at < 0) return;
    s.cursor = at;
    sfx.tone(880, 0.1, 'triangle', 0.14, 1180);
    if (s.solved) onWin();
  }

  function moveCursor(dr: number, dc: number) {
    const cur = g.s.cursor;
    const r = clamp(Math.floor(cur / 9) + dr, 0, 8);
    const c = clamp((cur % 9) + dc, 0, 8);
    g.s.cursor = r * 9 + c;
  }

  const stop = runLoop((dt, t) => {
    // ---------- input ----------
    const s = g.s;
    const cellAt = (x: number, y: number): number => {
      const c = Math.floor((x - GX) / TILE);
      const r = Math.floor((y - GY) / TILE);
      if (c < 0 || r < 0 || c > 8 || r > 8) return -1;
      return r * 9 + c;
    };
    if (st.pressed.has('p') && g.phase === 'play') g.phase = 'pause';
    else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'play') {
      if (st.pressed.has('Escape')) g.phase = 'menu';
      if (st.pressed.has('ArrowUp')) moveCursor(-1, 0);
      if (st.pressed.has('ArrowDown')) moveCursor(1, 0);
      if (st.pressed.has('ArrowLeft')) moveCursor(0, -1);
      if (st.pressed.has('ArrowRight')) moveCursor(0, 1);
      for (let v = 1; v <= 9; v++) if (st.pressed.has(String(v))) place(v);
      if (st.pressed.has('Backspace') || st.pressed.has('Delete') || st.pressed.has('0') || st.pressed.has('x')) place(0);
      if (st.pressed.has('h')) doHint();
    } else if (g.phase === 'menu') {
      for (let i = 0; i < DIFFS.length; i++) if (st.pressed.has(String(i + 1))) startDiff(DIFFS[i].id);
      if (st.pressed.has('d') || st.pressed.has(' ')) startDiff('medium', true);
    } else if (g.phase === 'win') {
      if (g.winT > 0.6 && (st.pressed.has('Enter') || st.pressed.has(' ') || st.pressed.has('r'))) startDiff(s.diff);
      if (g.winT > 0.6 && st.pressed.has('Escape')) g.phase = 'menu';
    }
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        for (let i = 0; i < DIFFS.length; i++) if (inRect(diffRect(i), c.x, c.y)) startDiff(DIFFS[i].id);
        if (inRect(dailyBtn, c.x, c.y)) startDiff('medium', true);
      } else if (g.phase === 'play') {
        const cell = cellAt(c.x, c.y);
        if (cell >= 0) {
          s.cursor = cell;
          continue;
        }
        for (let v = 1; v <= 9; v++) {
          if (inRect(numRect(v), c.x, c.y)) {
            place(v);
            break;
          }
        }
        if (inRect(eraseBtn, c.x, c.y)) place(0);
        else if (inRect(hintBtn, c.x, c.y)) doHint();
        else if (inRect(pauseBtn, c.x, c.y)) g.phase = 'pause';
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      } else if (g.phase === 'win' && g.winT > 0.6) {
        if (inRect(newBtn, c.x, c.y)) startDiff(s.diff);
        else if (inRect(backBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    // ---------- update ----------
    g.flashT = Math.max(0, g.flashT - dt);
    if (g.phase === 'play') s.t += dt;
    if (g.phase === 'win') g.winT += dt;

    // ---------- render ----------
    ctx.save();
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#080b22');
    bg.addColorStop(0.55, '#0b1032');
    bg.addColorStop(1, '#050714');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const halo = ctx.createRadialGradient(360, 360, 60, 360, 360, 640);
    halo.addColorStop(0, 'rgba(70,100,255,.2)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    drawGrid(t);
    if (g.phase !== 'menu') drawRightPanel(t);
    motes(ctx, W, H, t, { colors: ['#9fb4ff', '#ffe9a8'], n: 12, seed: 5, rise: 6, area: [0, 0, W, H] });

    if (g.phase === 'menu') drawMenu(t);
    else if (g.phase === 'win') drawWin(t);
    if (g.phase === 'pause') drawPauseOverlay(ctx, W, H, 'Press P or Space to continue');
    if (g.flashT > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(g.flashT * 2, 0, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffb9c4';
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = 8;
      ctx.fillText(g.flash, GX + 270, GY - 26);
      ctx.restore();
    }
    vignette(ctx, W, H, 0.28);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    st.endFrame();
  });

  function drawGrid(t: number) {
    const s = g.s;
    const cellAtXY = (idx: number) => ({ x: GX + (idx % 9) * TILE, y: GY + Math.floor(idx / 9) * TILE });
    // 2.5D table background: shadow, thick front, top
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    rr(ctx, GX - 4, GY + SLAB + 8, TILE * 9 + 24, TILE * 9 + 16, 16);
    ctx.fill();
    ctx.restore();
    const front = ctx.createLinearGradient(0, GY + TILE * 9, 0, GY + TILE * 9 + SLAB + 8);
    front.addColorStop(0, '#1b2a6e');
    front.addColorStop(1, '#070a1e');
    ctx.fillStyle = front;
    rr(ctx, GX - 8, GY - 8 + SLAB, TILE * 9 + 16, TILE * 9 + 16, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const board = ctx.createLinearGradient(0, GY, 0, GY + TILE * 9);
    board.addColorStop(0, 'rgba(22,34,88,.96)');
    board.addColorStop(1, 'rgba(10,16,46,.97)');
    ctx.fillStyle = board;
    rr(ctx, GX - 8, GY - 8, TILE * 9 + 16, TILE * 9 + 16, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,180,255,.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // top bright edge + 4 corner rivets
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(GX + 10, GY - 6.5);
    ctx.lineTo(GX + TILE * 9 - 4, GY - 6.5);
    ctx.stroke();
    for (const [rx, ry] of [[GX - 1, GY - 1], [GX + TILE * 9 - 11, GY - 1], [GX - 1, GY + TILE * 9 - 11], [GX + TILE * 9 - 11, GY + TILE * 9 - 11]]) {
      ctx.fillStyle = 'rgba(160,190,255,.55)';
      ctx.beginPath(); ctx.arc(rx, ry, 3.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 1.3, 0, TAU); ctx.fill();
    }
    // highlight the row/column/block of the currently selected cell
    const cur = s.cursor;
    const cr = Math.floor(cur / 9), cc = cur % 9;
    const cb = Math.floor(cr / 3) * 3, cbc = Math.floor(cc / 3) * 3;
    const curVal = s.grid[cur];
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9), c = i % 9;
      const { x, y } = cellAtXY(i);
      const inUnit = r === cr || c === cc || (r >= cb && r < cb + 3 && c >= cbc && c < cbc + 3);
      if (inUnit) {
        ctx.fillStyle = 'rgba(77,226,255,.07)';
        ctx.fillRect(x, y, TILE, TILE);
      }
      if (curVal && s.grid[i] === curVal) {
        ctx.fillStyle = 'rgba(255,220,100,.13)';
        ctx.fillRect(x, y, TILE, TILE);
      }
      if (isWrong(s, i)) {
        ctx.fillStyle = 'rgba(255,80,100,.2)';
        ctx.fillRect(x, y, TILE, TILE);
      }
    }
    // number
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 81; i++) {
      const v = s.grid[i];
      if (!v) continue;
      const { x, y } = cellAtXY(i);
      const cx = x + TILE / 2, cy = y + TILE / 2 + 2;
      if (isWrong(s, i)) {
        ctx.fillStyle = '#ff6b7a';
        ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
      } else if (s.given[i]) {
        ctx.fillStyle = '#dfe8ff';
        ctx.font = `800 34px 'Be Vietnam Pro', system-ui, sans-serif`;
      } else {
        ctx.fillStyle = '#ffe27a';
        ctx.font = `700 34px 'Be Vietnam Pro', system-ui, sans-serif`;
      }
      ctx.fillText(String(v), cx, cy);
    }
    // thin + bold lines
    for (let i = 0; i <= 9; i++) {
      const thick = i % 3 === 0;
      ctx.strokeStyle = thick ? 'rgba(180,200,255,.85)' : 'rgba(140,160,255,.22)';
      ctx.lineWidth = thick ? 2.6 : 1;
      ctx.beginPath();
      ctx.moveTo(GX + i * TILE, GY);
      ctx.lineTo(GX + i * TILE, GY + 9 * TILE);
      ctx.moveTo(GX, GY + i * TILE);
      ctx.lineTo(GX + 9 * TILE, GY + i * TILE);
      ctx.stroke();
    }
    // border of the currently selected cell
    if (g.phase !== 'menu') {
      const curPos = cellAtXY(cur);
      ctx.save();
      ctx.shadowColor = '#4de2ff';
      ctx.shadowBlur = 14 + Math.sin(t * 5) * 4;
      ctx.strokeStyle = '#4de2ff';
      ctx.lineWidth = 3;
      rr(ctx, curPos.x + 2, curPos.y + 2, TILE - 4, TILE - 4, 7);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawRightPanel(t: number) {
    const s = g.s;
    const font = `'Be Vietnam Pro', system-ui, sans-serif`;
    // head card
    glass(ctx, PANEL_X, 22, PANEL_W, 74, 16, { top: 'rgba(30,44,118,.9)', fill: 'rgba(10,16,44,.84)', bottom: 'rgba(6,10,28,.92)', border: 'rgba(130,160,255,.4)', shadow: 16 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = `900 20px ${font}`;
    ctx.fillText('🧩 SUDOKU', PANEL_X + 18, 52);
    drawAnimePortrait(ctx, SAGE, 36, 44, 58, {});
    const d = diffDef(s.diff);
    ctx.fillStyle = '#ffe27a';
    ctx.font = `700 14px ${font}`;
    ctx.fillText(g.daily ? '📅 Daily challenge' : `${d.icon} ${d.name}`, PANEL_X + 18, 78);
    ctx.fillStyle = '#cfe0ff';
    ctx.font = `800 17px ${font}`;
    ctx.fillText(`⏱ ${fmtTime(s.t)}`, PANEL_X + 190, 66);
    ctx.fillStyle = s.mistakes > 0 ? '#ff8a9b' : '#cfe0ff';
    ctx.fillText(`❌ ${s.mistakes}`, PANEL_X + 320, 66);
    ctx.fillStyle = s.hintsLeft > 0 ? '#ffe27a' : '#7f8bb8';
    ctx.fillText(`💡 ${s.hintsLeft}/${HINTS_PER_GAME}`, PANEL_X + 420, 66);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `600 13px ${font}`;
    ctx.fillText(`🏆 Best: ${store.get<number>(bestKey(s.diff), 0)}`, PANEL_X + PANEL_W - 16, 66);
    ctx.textAlign = 'left';

    // numeric keypad
    const rem = remainingDigits(s);
    for (let v = 1; v <= 9; v++) {
      const r = numRect(v);
      const done = rem[v] <= 0;
      drawButton(ctx, r, String(v), {
        hover: !done && inRect(r, st.ptr.x, st.ptr.y),
        size: 30,
        color: done ? ['#2a3350', '#343e5e'] : ['#2444c8', '#4a6bff'],
      });
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = done ? 'rgba(160,175,220,.45)' : '#b9c8ff';
      ctx.font = `700 12px ${font}`;
      ctx.fillText(done ? '✓' : `left: ${rem[v]}`, r.x + r.w - 10, r.y + r.h - 13);
      ctx.textAlign = 'left';
    }
    drawButton(ctx, eraseBtn, '⌫  Delete', { hover: inRect(eraseBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#3a4a68', '#56688c'] });
    drawButton(ctx, hintBtn, `💡  Hint (${s.hintsLeft})  [H]`, {
      hover: s.hintsLeft > 0 && inRect(hintBtn, st.ptr.x, st.ptr.y),
      size: 18,
      color: s.hintsLeft > 0 ? ['#a85a12', '#e09a2b'] : ['#3a3f56', '#4a5068'],
      disabled: s.hintsLeft <= 0,
    });
    drawButton(ctx, pauseBtn, '⏸  Pause (P)', { hover: inRect(pauseBtn, st.ptr.x, st.ptr.y), size: 15, color: ['#26356e', '#3c50a0'] });
    drawButton(ctx, menuBtn, '🏠  Main menu (Esc)', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 15, color: ['#26356e', '#3c50a0'] });

    // instruction card
    glass(ctx, PANEL_X, 468, PANEL_W, 182, 16, { top: 'rgba(22,32,86,.86)', fill: 'rgba(10,16,44,.8)', bottom: 'rgba(6,10,28,.9)', border: 'rgba(130,160,255,.34)', shadow: 14 });
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `700 13px ${font}`;
    ctx.fillText('HOW TO PLAY', PANEL_X + 18, 496);
    const tips: [string, string][] = [
      ['🖱️', 'Click a cell then a number, or use arrow keys + keys 1–9.'],
      ['🧠', 'Each row, column and 3×3 box must have 1–9 with no repeats.'],
      ['❌', 'Wrong entries count as mistakes (minus points). Red numbers are wrong — clear and refill.'],
      ['💡', '3 hints per game. Finish fast with few mistakes for a higher score.'],
    ];
    tips.forEach(([ic, txt], i) => {
      const y = 526 + i * 30;
      ctx.font = `15px system-ui, sans-serif`;
      ctx.fillText(ic, PANEL_X + 18, y);
      ctx.fillStyle = '#cfe0ff';
      ctx.font = `500 13.5px ${font}`;
      ctx.fillText(txt, PANEL_X + 44, y);
    });
    void t;
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,24,.6)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 380, 62, 760, 592, 26, {
      top: 'rgba(30,44,118,.92)', fill: 'rgba(10,16,44,.9)', bottom: 'rgba(5,8,24,.96)',
      border: 'rgba(130,190,255,.6)', glow: 'rgba(90,150,255,.24)', sheen: t, shadow: 42,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 104, 0, 170);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#a8dcff');
    tg.addColorStop(1, '#4d9cff');
    ctx.save();
    ctx.shadowColor = '#3d8bff';
    ctx.shadowBlur = 24;
    ctx.fillStyle = tg;
    ctx.font = `900 54px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🧩 SUDOKU', W / 2, 156);
    drawAnimeChar(ctx, SAGE, 134, 620, 196, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, SAGE, W - 134, 614, 170, { pose: 'attack', facing: 'left', t: t + 0.4, cache: false });
    ctx.restore();
    ctx.fillStyle = '#d6e4ff';
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Fill 1–9 into the 9×9 board: no repeats in any row, column or 3×3 box.', W / 2, 204);
    ctx.fillStyle = '#a9c0e8';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Each game generates a random puzzle with exactly one solution.', W / 2, 236);
    const tips: [string, string][] = [
      ['🖱️', 'Pick a cell then enter a number with the number pad'],
      ['💡', '3 hints per game'],
      ['❌', 'Mistakes cost points'],
      ['🏆', 'Separate best per level'],
    ];
    tips.forEach(([ic, txt], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = W / 2 - 270 + col * 330;
      ctx.textAlign = 'left';
      ctx.font = `23px system-ui, sans-serif`;
      ctx.fillText(ic, x, 300 + row * 48 + 6);
      ctx.fillStyle = '#cfe0ff';
      ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(txt, x + 32, 300 + row * 48);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('CHOOSE LEVEL', W / 2, 376);
    DIFFS.forEach((d, i) => {
      const r = diffRect(i);
      const hover = inRect(r, st.ptr.x, st.ptr.y);
      const cols: [string, string] = d.id === 'easy' ? ['#1f7a52', '#2fae74'] : d.id === 'medium' ? ['#9a6a10', '#d99a1e'] : d.id === 'hard' ? ['#9a2438', '#e0455e'] : ['#2a1440', '#6a2ab0'];
      ctx.save();
      if (hover) {
        ctx.shadowColor = 'rgba(120,180,255,.6)';
        ctx.shadowBlur = 22;
      }
      const gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      gr.addColorStop(0, hover ? cols[1] : cols[0]);
      gr.addColorStop(1, cols[0]);
      ctx.fillStyle = gr;
      rr(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = hover ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.28)';
      ctx.lineWidth = 2;
      rr(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${d.icon} ${d.name}`, r.x + r.w / 2, r.y + 38);
      ctx.fillStyle = 'rgba(255,255,255,.82)';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${d.clues} given cells`, r.x + r.w / 2, r.y + 60);
      const best = store.get<number>(bestKey(d.id), 0);
      const bt = store.get<number>(timeKey(d.id), 0);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(best > 0 ? `🏆 ${best} · ⏱ ${fmtTime(bt)}` : 'No record yet', r.x + r.w / 2, r.y + 80);
    });
    ctx.fillStyle = 'rgba(200,215,255,.5)';
    ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(200,215,255,.55)';
    ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
          ctx.fillText('Press 1 / 2 / 3 / 4 to pick a level quickly', W / 2, 578);
    const dailyBest = store.get<number>(dailyKey(), 0);
    drawButton(ctx, dailyBtn, '📅  Daily challenge', { hover: inRect(dailyBtn, st.ptr.x, st.ptr.y), size: 19, color: ['#7a4a12', '#e09a2b'] });
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(dailyBest > 0 ? `Same puzzle for everyone today · Today’s score: ${dailyBest}` : 'The same puzzle for everyone today · Press Space to enter', W / 2, 628);
  }

  function drawWin(t: number) {
    const s = g.s;
    ctx.fillStyle = 'rgba(4,8,24,.62)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 310, 132, 620, 460, 26, {
      top: g.newBest ? 'rgba(84,62,24,.94)' : 'rgba(20,50,108,.94)', fill: 'rgba(10,18,40,.92)', bottom: 'rgba(6,10,24,.96)',
      border: g.newBest ? 'rgba(255,210,100,.75)' : 'rgba(130,190,255,.55)',
      glow: g.newBest ? 'rgba(255,200,90,.35)' : 'rgba(90,160,255,.25)', shadow: 36,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, g.newBest ? '🏆 NEW RECORD!' : '🎉 COMPLETE!', W / 2, 204, { size: 44, color: g.newBest ? '#ffd166' : '#fff', glow: g.newBest ? '#ffb020' : '#3d8bff', blur: 24 });
    ctx.fillStyle = '#fff';
    ctx.font = `900 52px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${s.score} points`, W / 2, 280);
    ctx.fillStyle = '#b9d0f2';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    const d = diffDef(s.diff);
    ctx.fillText(`${g.daily ? '📅 Daily Challenge' : `${d.icon} Level ${d.name}`} · ⏱ ${fmtTime(s.t)} · ❌ ${s.mistakes} mistakes · 💡 ${HINTS_PER_GAME - s.hintsLeft} hints`, W / 2, 322);
    const prev = store.get<number>(g.daily ? dailyKey() : bestKey(s.diff), 9e9);
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? 'You just set a new record!' : g.daily ? `Daily challenge score: ${prev >= 9e9 ? 0 : prev}` : `Level best ${d.name}: ${prev >= 9e9 ? 0 : prev} points`, W / 2, 356);
    if (g.winT > 0.6) {
      drawButton(ctx, newBtn, '🔄  New game', { hover: inRect(newBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#1c4fc2', '#3d8bff'] });
      drawButton(ctx, backBtn, '🏠  Main menu', { hover: inRect(backBtn, st.ptr.x, st.ptr.y), size: 16, color: ['#3a4a68', '#56688c'] });
    }
    // Small confetti fireworks
    const rng = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
    for (let i = 0; i < 26; i++) {
      const age = (t * 0.6 + rng(i)) % 1;
      const x = W / 2 + (rng(i + 10) - 0.5) * 560;
      const y = 130 + age * 420;
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.8;
      ctx.fillStyle = ['#ffd166', '#4de2ff', '#ff8ad8', '#7dffb2'][i % 4];
      ctx.fillRect(x, y, 7, 3);
      ctx.restore();
    }
    void TAU;
  }

  return () => {
    stop();
    st.destroy();
  };
}
