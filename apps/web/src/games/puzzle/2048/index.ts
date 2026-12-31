// Match Number 2048 — 4×4 & 5×5 board, swipe/key, 1-step undo, local record.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect, Particles, TAU,
  markPlayed, recordScore, recordDaily, seededRng, seedForDate,
} from '../../../engine/core';
import { Dir, newBoard, moveBoard, spawnTile, canMove, hasWon, maxTile } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const BOARD_PX = 548;
const MAGE: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-mage')!;
  return {
    ...base,
    id: '2048-mage',
    name: 'Number Mage',
    title: 'Number Merger',
    weapon: 'fist',
    colors: { ...base.colors, outfit: '#e0a52b', outfit2: '#8a5a10', accent: '#fff3c4', hair: '#ffe9a8', hairHi: '#fffbe0' },
  };
})();

const TILE_COLORS: Record<number, [string, string, string]> = {
  2: ['#f3e9da', '#e6d6bd', '#5c534a'],
  4: ['#f4dfb8', '#e9c88f', '#5c534a'],
  8: ['#f8b06a', '#f2913f', '#ffffff'],
  16: ['#f89a5c', '#f27330', '#ffffff'],
  32: ['#f9815f', '#f2573a', '#ffffff'],
  64: ['#f7663b', '#e03f20', '#ffffff'],
  128: ['#f5d372', '#edbc3f', '#ffffff'],
  256: ['#f5ce5c', '#eeb42a', '#ffffff'],
  512: ['#f6c948', '#e9a913', '#ffffff'],
  1024: ['#f6c33a', '#e59f08', '#ffffff'],
  2048: ['#ffd23d', '#f5a600', '#ffffff'],
};
const TILE_MAX: [string, string, string] = ['#8f7bff', '#5b3fd6', '#ffffff'];

function tileColors(v: number): [string, string, string] {
  return TILE_COLORS[v] ?? TILE_MAX;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('2048');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.2, thr: 0.84, chroma: 0.16, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.08, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1, x: W / 2, y: H / 2 });

  type Phase = 'menu' | 'play' | 'win' | 'over';
  const g = {
    phase: 'menu' as Phase,
    size: 4,
    daily: false,
    dailyRecorded: false,
    rng: Math.random as () => number,
    target: 2048,
    board: [] as number[],
    score: 0,
    best: 0,
    undo: null as { board: number[]; score: number } | null,
    wonShown: false,
    shake: 0,
    pulse: 0,
    swipe: null as { x: number; y: number } | null,
    epoch: 0,
  };

  const btn4: Rect = { x: W / 2 - 300, y: 330, w: 270, h: 92 };
  const btn5: Rect = { x: W / 2 + 30, y: 330, w: 270, h: 92 };
  const btnDaily: Rect = { x: W / 2 - 300, y: 452, w: 600, h: 54 };
  const undoBtn: Rect = { x: W - 420, y: 24, w: 130, h: 42 };
  const newBtn: Rect = { x: W - 280, y: 24, w: 130, h: 42 };
  const menuBtn: Rect = { x: W - 140, y: 24, w: 96, h: 42 };
  const againBtn: Rect = { x: W / 2 - 170, y: 448, w: 340, h: 58 };
  const continueBtn: Rect = { x: W / 2 - 170, y: 448, w: 340, h: 54 };
  const stopBtn: Rect = { x: W / 2 - 170, y: 514, w: 340, h: 50 };
  const menuBtn2: Rect = { x: W / 2 - 170, y: 514, w: 340, h: 50 };

  const bestKey = () => (g.daily ? '2048:daily:' + seedForDate() : '2048:best' + g.size);

  function updateBest() {
    if (g.score > g.best) {
      g.best = g.score;
      store.set(bestKey(), g.best);
    }
  }

  function startGame(size: number, daily = false) {
    g.epoch++;
    g.size = size;
    g.daily = daily;
    g.dailyRecorded = false;
    g.rng = daily ? seededRng(seedForDate()) : Math.random;
    g.target = 2048;
    g.board = newBoard(size, g.rng);
    g.score = 0;
    g.best = store.get<number>(bestKey(), 0);
    g.undo = null;
    g.wonShown = false;
    g.shake = 0;
    g.pulse = 0;
    g.swipe = null;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.08, 'triangle', 0.14);
  }

  function doMove(dir: Dir) {
    if (g.phase !== 'play') return;
    const res = moveBoard(g.board, g.size, dir);
    if (!res.moved) {
      g.shake = Math.min(6, g.shake + 3);
      cam.shake(0.14);
      sfx.tone(160, 0.04, 'sine', 0.06);
      return;
    }
    g.undo = { board: g.board.slice(), score: g.score };
    g.board = res.board;
    g.score += res.gained;
    spawnTile(g.board, g.rng);
    if (res.gained > 0) {
      g.pulse = 1;
      const tier = clamp(Math.log2(Math.max(2, res.gained)) / 11, 0, 1);
      cam.shake(0.1 + tier * 0.28);
      sfx.tone(480 + tier * 420, 0.09, 'triangle', 0.16);
      parts.burst(W / 2, 410, 16, { colors: ['#ffd166', '#fff', '#ff9f6b'], speed: 180 + tier * 140, size: 4.5, life: 0.5 });
    } else {
      sfx.tone(320, 0.04, 'sine', 0.08);
    }
    updateBest();
    if (!g.wonShown && hasWon(g.board, g.target)) {
      g.wonShown = true;
      g.phase = 'win';
      cam.shake(0.45);
      if (g.daily && !g.dailyRecorded) { g.dailyRecorded = true; recordDaily(); }
      sfx.tone(523, 0.14, 'triangle', 0.18);
      sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
      sfx.tone(784, 0.26, 'triangle', 0.18, undefined, 0.24);
      return;
    }
    if (!canMove(g.board, g.size)) {
      g.phase = 'over';
      recordScore('2048', g.score);
      if (g.daily && !g.dailyRecorded) { g.dailyRecorded = true; recordDaily(); }
      sfx.noise(0.25, 0.24, 420, 0.8);
      sfx.tone(240, 0.35, 'sawtooth', 0.14, 80);
    }
  }

  function undoMove() {
    if (g.phase !== 'play' || !g.undo) return;
    g.board = g.undo.board;
    g.score = g.undo.score;
    g.undo = null;
    sfx.tone(380, 0.08, 'triangle', 0.12, 520);
  }

  const stop = runLoop((dt, t) => {
    g.shake = Math.max(0, g.shake - dt * 30);
    g.pulse = Math.max(0, g.pulse - dt * 2.2);
    cam.update(dt);
    parts.update(dt);

    // keyboard
    if (g.phase === 'play') {
      if (st.pressed.has('ArrowLeft') || st.pressed.has('a')) doMove('left');
      if (st.pressed.has('ArrowRight') || st.pressed.has('d')) doMove('right');
      if (st.pressed.has('ArrowUp') || st.pressed.has('w')) doMove('up');
      if (st.pressed.has('ArrowDown') || st.pressed.has('s')) doMove('down');
      if (st.pressed.has('u') || st.pressed.has('z')) undoMove();
      if (st.pressed.has('r')) startGame(g.size, g.daily);
    }
    // swipe
    if (g.phase === 'play' && st.ptr.down) {
      if (!g.swipe) g.swipe = { x: st.ptr.x, y: st.ptr.y };
      else {
        const dx = st.ptr.x - g.swipe.x, dy = st.ptr.y - g.swipe.y;
        if (Math.hypot(dx, dy) > 34) {
          if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 'right' : 'left');
          else doMove(dy > 0 ? 'down' : 'up');
          g.swipe = { x: st.ptr.x, y: st.ptr.y };
        }
      }
    } else g.swipe = null;

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(btn4, c.x, c.y)) startGame(4);
        else if (inRect(btn5, c.x, c.y)) startGame(5);
        else if (inRect(btnDaily, c.x, c.y)) startGame(4, true);
        continue;
      }
      if (g.phase === 'win') {
        if (inRect(continueBtn, c.x, c.y)) g.phase = 'play';
        else if (inRect(stopBtn, c.x, c.y)) startGame(g.size, g.daily);
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) startGame(g.size, g.daily);
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (inRect(undoBtn, c.x, c.y)) undoMove();
      else if (inRect(newBtn, c.x, c.y)) startGame(g.size, g.daily);
      else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
    }

    ctx.save();
    ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
    ctx.rotate(cam.roll);
    ctx.translate(-W / 2, -H / 2);
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.68 });
    motes(ctx, W, H, t, { colors: ['#ffd166', '#ff9f6b', '#d48bff'], n: 36, seed: 21, rise: 12 });

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.35)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 360, 90, 720, 480, 26, { top: 'rgba(84,54,26,.88)', fill: 'rgba(24,14,16,.88)', bottom: 'rgba(10,6,10,.95)', border: 'rgba(255,196,90,.55)', glow: 'rgba(255,190,80,.28)', sheen: t, shadow: 40 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const tg = ctx.createLinearGradient(0, 130, 0, 196);
      tg.addColorStop(0, '#fffbe8');
      tg.addColorStop(0.5, '#ffd166');
      tg.addColorStop(1, '#f59e0b');
      ctx.save();
      ctx.shadowColor = '#ffb020';
      ctx.shadowBlur = 28;
      ctx.fillStyle = tg;
      ctx.font = `900 64px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🔢 2048 MERGE', W / 2, 190);
      ctx.restore();
      ctx.fillStyle = '#f1d9b0';
      ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Use arrow keys / WASD or swipe to slide the tiles.', W / 2, 236);
      ctx.fillStyle = '#c9b08a';
      ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Two equal tiles merge into a double tile. Reach 2048 to win — you can undo 1 step!', W / 2, 264);
      drawButton(ctx, btn4, '4 × 4', { hover: inRect(btn4, st.ptr.x, st.ptr.y), size: 26, color: ['#c2691a', '#f59e0b'], text: '#fff' });
      drawButton(ctx, btn5, '5 × 5', { hover: inRect(btn5, st.ptr.x, st.ptr.y), size: 26, color: ['#6d3fc4', '#a26bff'], text: '#fff' });
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Classic', btn4.x + btn4.w / 2, btn4.y + btn4.h + 22);
      ctx.fillText('More challenging', btn5.x + btn5.w / 2, btn5.y + btn5.h + 22);
      drawButton(ctx, btnDaily, '📅  Daily challenge', { hover: inRect(btnDaily, st.ptr.x, st.ptr.y), size: 20, color: ['#187a8a', '#2fb7c9'] });
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`The same board for everyone today  ·  Today’s best: ${store.get<number>('2048:daily:' + seedForDate(), 0)}`, W / 2, 524);
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`4×4 best: ${store.get<number>('2048:best4', 0)}  ·  5×5 best: ${store.get<number>('2048:best5', 0)}`, W / 2, 548);
      drawAnimeChar(ctx, MAGE, W / 2 + 432, 590, 128, { pose: 'idle', facing: 'left', t, cache: false });
    } else {
      // HUD
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🔢 2048 MERGE', 40, 44);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Board ${g.size}×${g.size}${g.daily ? '  ·  📅 Daily Challenge' : ''}  ·  Biggest tile: ${maxTile(g.board)}`, 40, 70);
      ctx.fillText(`Goal: ${g.target}`, 40, 92);
      // score chips
      glass(ctx, W / 2 - 150, 18, 140, 52, 12, { top: 'rgba(60,44,22,.9)', fill: 'rgba(20,14,10,.88)', bottom: 'rgba(10,7,6,.94)', border: 'rgba(255,200,100,.35)', shadow: 0 });
      glass(ctx, W / 2 + 10, 18, 140, 52, 12, { top: 'rgba(60,44,22,.9)', fill: 'rgba(20,14,10,.88)', bottom: 'rgba(10,7,6,.94)', border: 'rgba(255,200,100,.35)', shadow: 0 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#b9a488';
      ctx.font = `700 11px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('SCORE', W / 2 - 80, 36);
      ctx.fillText('BEST', W / 2 + 80, 36);
      ctx.fillStyle = '#ffd166';
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(String(g.score), W / 2 - 80, 60);
      ctx.fillStyle = '#fff';
      ctx.fillText(String(g.best), W / 2 + 80, 60);
      drawButton(ctx, undoBtn, '↩ Undo', { hover: inRect(undoBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4160', '#565f86'], disabled: !g.undo || g.phase !== 'play' });
      drawButton(ctx, newBtn, '🔄 New game', { hover: inRect(newBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#c2691a', '#f59e0b'] });
      drawButton(ctx, menuBtn, '🏠 Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4160', '#565f86'] });

      // board
      const gap = g.size === 4 ? 14 : 12;
      const cell = (BOARD_PX - gap * (g.size - 1)) / g.size;
      const ox = (W - BOARD_PX) / 2;
      const oy = 138;
      glass(ctx, ox - 14, oy - 14, BOARD_PX + 28, BOARD_PX + 28, 22, { top: 'rgba(70,50,30,.9)', fill: 'rgba(24,16,12,.92)', bottom: 'rgba(10,7,6,.96)', border: 'rgba(255,200,110,.3)', shadow: 30 });
      for (let i = 0; i < g.board.length; i++) {
        const r = Math.floor(i / g.size), c = i % g.size;
        const x = ox + c * (cell + gap);
        const y = oy + r * (cell + gap);
        // recessed socket for each cell
        const v = g.board[i];
        rr(ctx, x, y + 2, cell, cell - 3, 12);
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.fill();
        rr(ctx, x, y, cell, cell - 3, 12);
        const well = ctx.createLinearGradient(0, y, 0, y + cell);
        well.addColorStop(0, 'rgba(255,255,255,.08)');
        well.addColorStop(1, 'rgba(255,255,255,.02)');
        ctx.fillStyle = well;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,150,.14)';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (v === 0) continue;
        const [c1, c2, fg] = tileColors(v);
        ctx.save();
        if (g.pulse > 0) {
          const s = 1 + 0.03 * g.pulse;
          ctx.translate(x + cell / 2, y + cell / 2);
          ctx.scale(s, s);
          ctx.translate(-(x + cell / 2), -(y + cell / 2));
        }
        drawCrystalTile(ctx, x, y, cell, v, c1, c2, fg, t);
        ctx.restore();
      }
      parts.draw(ctx);

      if (g.phase === 'win') {
        ctx.fillStyle = 'rgba(4,6,16,.6)';
        ctx.fillRect(0, 0, W, H);
        glass(ctx, W / 2 - 320, 170, 640, 420, 26, { top: 'rgba(84,62,24,.92)', fill: 'rgba(18,14,12,.9)', bottom: 'rgba(8,6,8,.95)', border: 'rgba(255,210,100,.75)', glow: 'rgba(255,200,90,.35)', shadow: 36 });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, '🏆 2048 REACHED!', W / 2, 262, { size: 46, color: '#ffd166', glow: '#ffb020', blur: 24 });
        drawAnimePortrait(ctx, MAGE, W / 2 - 214, 300, 82, {});
        ctx.fillStyle = '#f1d9b0';
        ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Score: ${g.score}  ·  Biggest tile: ${maxTile(g.board)}`, W / 2, 320);
        ctx.fillStyle = '#c9b08a';
        ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('You can keep playing to chase even bigger tiles!', W / 2, 354);
        drawButton(ctx, continueBtn, '▶  Keep playing', { hover: inRect(continueBtn, st.ptr.x, st.ptr.y), size: 20, color: ['#c2691a', '#f59e0b'] });
        drawButton(ctx, stopBtn, '🔄  Play again', { hover: inRect(stopBtn, st.ptr.x, st.ptr.y), size: 19, color: ['#3a4160', '#565f86'] });
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('Press the button or Esc to play again', W / 2, 580);
      } else if (g.phase === 'over') {
        ctx.fillStyle = 'rgba(4,6,16,.6)';
        ctx.fillRect(0, 0, W, H);
        glass(ctx, W / 2 - 320, 170, 640, 420, 26, { top: 'rgba(60,30,40,.92)', fill: 'rgba(18,12,16,.9)', bottom: 'rgba(8,6,10,.95)', border: 'rgba(255,120,130,.6)', glow: 'rgba(255,90,110,.25)', shadow: 36 });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, '💥 NO MOVES LEFT!', W / 2, 262, { size: 46, color: '#fff', glow: '#ff5a6a', blur: 22 });
        drawAnimePortrait(ctx, MAGE, W / 2 - 214, 300, 82, {});
        ctx.fillStyle = '#f1d9b0';
        ctx.font = `700 22px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`${g.score} points  ·  Biggest tile: ${maxTile(g.board)}`, W / 2, 322);
        ctx.fillStyle = '#c9b08a';
        ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Your best: ${g.best} points`, W / 2, 356);
        drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#c2691a', '#f59e0b'] });
        drawButton(ctx, menuBtn2, '🏠  Main menu', { hover: inRect(menuBtn2, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4160', '#565f86'] });
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    fx.render(t, { bloom: 0.2 + g.pulse * 0.08, chroma: 0.16, flash: clamp(g.shake / 6, 0, 1) * 0.08, glitch: 0 });
    st.endFrame();
  });

  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
}

/** Extruded 2.5D crystal tile: dark side face, glossy top, glow for high values. */
function drawCrystalTile(ctx: Ctx, x: number, y: number, cell: number, v: number, c1: string, c2: string, fg: string, t: number) {
  const th = Math.max(6, cell * 0.1);
  const topH = cell - th - 2;
  const rad = Math.max(8, cell * 0.16);
  const cx = x + cell / 2;
  const cy = y + topH / 2;
  const hot = v >= 128;

  // aura for big tiles
  if (hot) {
    const pulse = 0.28 + 0.1 * Math.sin(t * 3 + v);
    const gl = ctx.createRadialGradient(cx, cy, 4, cx, cy, cell * 0.95);
    gl.addColorStop(0, `rgba(255,205,90,${pulse})`);
    gl.addColorStop(1, 'rgba(255,205,90,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(x - cell * 0.4, y - cell * 0.4, cell * 1.8, cell * 1.8);
  }

  // contact shadow
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  rr(ctx, x + 3, y + topH - 4, cell - 4, th + 8, rad);
  ctx.fill();

  // side face (extrusion)
  const side = ctx.createLinearGradient(0, y + topH - 4, 0, y + cell);
  side.addColorStop(0, c2);
  side.addColorStop(1, 'rgba(20,10,6,.95)');
  rr(ctx, x, y + topH - 4, cell, th + 5, rad * 0.85);
  ctx.fillStyle = side;
  ctx.fill();

  // top face
  rr(ctx, x, y, cell, topH, rad);
  const gg = ctx.createLinearGradient(x, y, x + cell, y + topH);
  gg.addColorStop(0, c1);
  gg.addColorStop(0.45, c2);
  gg.addColorStop(1, c2);
  ctx.fillStyle = gg;
  ctx.fill();

  // glossy top band + inner bevel
  ctx.save();
  rr(ctx, x, y, cell, topH, rad);
  ctx.clip();
  const hi = ctx.createLinearGradient(0, y, 0, y + topH * 0.5);
  hi.addColorStop(0, 'rgba(255,255,255,.24)');
  hi.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hi;
  ctx.fillRect(x, y, cell, topH * 0.5);
  // diagonal sheen sweep
  const k = ((Math.sin(t * 1.2 + x * 0.02 + y * 0.03) + 1) / 2) * 1.6 - 0.3;
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath();
  ctx.moveTo(x + cell * k, y);
  ctx.lineTo(x + cell * (k + 0.16), y);
  ctx.lineTo(x + cell * (k - 0.14), y + topH);
  ctx.lineTo(x + cell * (k - 0.3), y + topH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 1.4;
  rr(ctx, x + 0.7, y + 0.7, cell - 1.4, topH - 1.4, rad);
  ctx.stroke();

  // gem facet marks on big tiles
  if (hot) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (const [dx, dy, r] of [[0.18, 0.2, 0.06], [0.82, 0.26, 0.045], [0.74, 0.78, 0.035]] as const) {
      ctx.beginPath();
      ctx.arc(x + cell * dx, y + topH * dy, cell * r, 0, TAU);
      ctx.fill();
    }
  }

  // value
  const digits = String(v).length;
  const fs = digits <= 2 ? topH * 0.5 : digits === 3 ? topH * 0.4 : digits === 4 ? topH * 0.31 : topH * 0.26;
  ctx.font = `900 ${Math.floor(fs)}px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillText(String(v), cx, cy + 3.5);
  ctx.fillStyle = fg;
  ctx.fillText(String(v), cx, cy + 1.5);
}
