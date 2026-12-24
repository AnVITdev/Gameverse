import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt, clamp, TAU } from '../../engine/core';
import { newState, drop, Connect4State, ROWS, COLS } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';
import { Camera25D } from '../../engine/cam25d';

const W = 1280, H = 720;
const CELL = 80;
const OX = (W - COLS * CELL) / 2;
const OY = 120;
export function mount(host: HTMLElement, standalone = false) {
  markPlayed('connect4');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.3, thr: 0.62, chroma: 0.1, scan: 0.02, grain: 0.04, vig: 0.17, sat: 1.08, con: 1.02 });
  const parts = new Particles();
  const cam = new Camera25D(W, H);
  const spec = ANIME_PRESETS.find((p) => p.id === 'gta-civilian')!;

  type Phase = 'menu' | 'play' | 'over';
  const g = { phase: 'menu' as Phase, s: newState(), best: store.get<number>('connect4:best', 0), newBest: false, hoverCol: -1 };

  const startBtn: Rect = { x: W / 2 - 170, y: 560, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 140, y: 600, w: 130, h: 52 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 600, w: 130, h: 52 };

  function start() { g.s = newState(); g.newBest = false; g.phase = 'play'; sfx.unlock(); sfx.tone(520, 0.09, 'triangle', 0.14); }
  function finish() {
    g.phase = 'over';
    const sc = g.s.winner === 1 ? 100 : g.s.winner === 0 ? 50 : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('connect4:best', sc); }
    recordScore('connect4', sc);
    sfx.tone(g.s.winner === 1 ? 880 : 220, 0.16, 'triangle', 0.2);
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    ctx.save();
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, W, H);
    drawAnimeChar(ctx, spec, 200, 620, 150, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, spec, 1080, 620, 150, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff';
    ctx.font = '900 22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Bạn (Đỏ)', 200, 700);
    ctx.fillText('Máy (Vàng)', 1080, 700);

    // board
    ctx.fillStyle = '#1f3b8f';
    rr(ctx, OX - 12, OY - 12, COLS * CELL + 24, ROWS * CELL + 24, 18);
    ctx.fill();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const v = g.s.board[r][c];
      ctx.fillStyle = v === 1 ? '#ff4d6d' : v === 2 ? '#ffd166' : '#0a1230';
      ctx.beginPath();
      ctx.arc(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, CELL * 0.4, 0, TAU);
      ctx.fill();
    }

    if (g.phase === 'menu') {
      glowText(ctx, 'KẾT NỐI 4', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.font = '600 20px system-ui';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`Best: ${g.best}`, W / 2, 240);
      drawButton(ctx, startBtn, '▶ Chơi ngay', { active: true });
    } else {
      ctx.font = '900 28px system-ui';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(g.s.turn === 1 ? 'Lượt bạn' : 'Lượt máy', W / 2, 80);
      if (g.s.over) {
        glowText(ctx, g.s.winner === 1 ? 'THẮNG!' : g.s.winner === 2 ? 'MÁY THẮNG!' : 'HÒA!', W / 2, 80, { size: 40, color: '#ffe27a' });
        drawButton(ctx, againBtn, 'Chơi lại', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    }
    ctx.restore();

    // clicks
    if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) start();
    } else if (g.phase === 'play') {
      for (const c of st.clicks) {
        const col = Math.floor((c.x - OX) / CELL);
        if (col >= 0 && col < COLS && drop(g.s, col)) {
          sfx.tone(520, 0.07, 'square', 0.1);
          // máy đi ngẫu nhiên nếu còn lượt
          if (!g.s.over && g.s.turn === 2) {
            let tries = 0;
            while (tries < 20) {
              const mc = Math.floor(Math.random() * COLS);
              if (drop(g.s, mc)) { sfx.tone(320, 0.07, 'square', 0.08); break; }
              tries++;
            }
          }
          if (g.s.over) finish();
        }
      }
    } else if (g.phase === 'over') {
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }
    st.clicks.length = 0;
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}
