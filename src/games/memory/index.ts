// Trí Nhớ — lật thẻ tìm cặp.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, rand, backdrop, easeOutCubic,
} from '../../engine/core';
import { makeDeck, gridDims, isMatch } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('memory');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.6, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'win';
  const g = {
    phase: 'menu' as Phase,
    deck: [] as number[],
    cols: 4,
    rows: 4,
    flipped: [] as number[],
    matched: new Set<number>(),
    moves: 0,
    pairs: 0,
    totalPairs: 8,
    time: 0,
    best: store.get<number>('memory:best', 0),
    lockT: 0,
    cardW: 120,
    cardH: 120,
    ox: 0,
    oy: 0,
    epoch: 0,
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  let epoch = 0;
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: epoch });

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 170, y: 470, w: 340, h: 60 };

  const ICONS = ['🍎', '🍌', '🍒', '🍇', '🍓', '🍍', '🥝', '🍉'];

  function newGame() {
    epoch++;
    timers.length = 0;
    g.totalPairs = 8;
    g.deck = makeDeck(g.totalPairs);
    const d = gridDims(g.totalPairs);
    g.cols = d.cols;
    g.rows = d.rows;
    g.flipped = [];
    g.matched = new Set();
    g.moves = 0;
    g.pairs = 0;
    g.time = 0;
    g.lockT = 0;
    g.phase = 'play';
    // layout
    const areaW = 900, areaH = 560;
    g.cardW = Math.floor(areaW / g.cols);
    g.cardH = Math.floor(areaH / g.rows);
    g.ox = (W - g.cols * g.cardW) / 2;
    g.oy = 120 + (areaH - g.rows * g.cardH) / 2;
    sfx.unlock();
    sfx.tone(520, 0.08, 'triangle', 0.14);
  }

  function flip(i: number) {
    if (g.phase !== 'play') return;
    if (g.lockT > 0) return;
    if (g.matched.has(i)) return;
    if (g.flipped.includes(i)) return;
    g.flipped.push(i);
    sfx.tone(360, 0.04, 'triangle', 0.08);
    if (g.flipped.length === 2) {
      g.moves++;
      const [a, b] = g.flipped;
      if (isMatch(g.deck[a], g.deck[b])) {
        g.matched.add(a);
        g.matched.add(b);
        g.pairs++;
        g.flipped = [];
        parts.burst(g.ox + (a % g.cols) * g.cardW + g.cardW / 2, g.oy + Math.floor(a / g.cols) * g.cardH + g.cardH / 2, 18, { colors: ['#ffd166', '#7dffb2', '#fff'], speed: 200, size: 4, life: 0.5 });
        sfx.tone(660, 0.1, 'triangle', 0.16);
        if (g.pairs === g.totalPairs) {
          g.phase = 'win';
          if (g.best === 0 || g.moves < g.best) {
            g.best = g.moves;
            store.set('memory:best', g.best);
          }
          recordScore('memory', Math.max(10, g.totalPairs * 60 - g.moves * 10));
          sfx.tone(523, 0.16, 'triangle', 0.2);
          sfx.tone(659, 0.16, 'triangle', 0.2, undefined, 0.14);
          sfx.tone(784, 0.3, 'triangle', 0.2, undefined, 0.28);
        }
      } else {
        g.lockT = 0.8;
      }
    }
  }

  const stop = runLoop((dt, t) => {
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (tm.ep !== epoch) { timers.splice(i, 1); continue; }
      tm.t -= dt;
      if (tm.t <= 0) { timers.splice(i, 1); tm.fn(); }
    }
    if (g.phase === 'play') {
      g.time += dt;
      if (g.lockT > 0) {
        g.lockT -= dt;
        if (g.lockT <= 0) {
          g.lockT = 0;
          g.flipped = [];
        }
      }
    }
    parts.update(dt);

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'win') {
        if (inRect(againBtn, c.x, c.y)) newGame();
        continue;
      }
      // card click
      const gx = Math.floor((c.x - g.ox) / g.cardW);
      const gy = Math.floor((c.y - g.oy) / g.cardH);
      if (gx >= 0 && gx < g.cols && gy >= 0 && gy < g.rows) {
        const i = gy * g.cols + gx;
        flip(i);
      }
    }

    ctx.save();
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.6 });
    motes(ctx, W, H, t, { colors: ['#ff8fa3', '#ffd166', '#7dffb2', '#8fd0ff'], n: 40, seed: 7, rise: 12 });
    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.35)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 300, H / 2 - 200, 600, 400, 24, { top: 'rgba(60,40,80,.85)', fill: 'rgba(16,12,32,.85)', bottom: 'rgba(6,6,16,.92)', border: 'rgba(255,143,163,.5)', glow: 'rgba(255,143,163,.25)', sheen: t, shadow: 40 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const tg = ctx.createLinearGradient(0, H / 2 - 160, 0, H / 2 - 100);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.5, '#ffc0cb');
      tg.addColorStop(1, '#ff8fa3');
      ctx.save();
      ctx.shadowColor = '#ff8fa3';
      ctx.shadowBlur = 24;
      ctx.fillStyle = tg;
      ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🧠 TRÍ NHỚ', W / 2, H / 2 - 110);
      ctx.restore();
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Lật thẻ, tìm các cặp giống nhau. Ít bước nhất thắng!', W / 2, H / 2 - 60);
      drawButton(ctx, startBtn, '▶  Bắt đầu', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#9c3a7a', '#d84bd8'], size: 23 });
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Kỷ lục: ${g.best > 0 ? g.best + ' bước' : '—'}`, W / 2, H / 2 + 160);
    } else {
      // hud
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🧠 TRÍ NHỚ', 54, 56);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Bước: ${g.moves}  ·  Cặp: ${g.pairs}/${g.totalPairs}  ·  Thời gian: ${g.time.toFixed(1)}s  ·  Kỷ lục: ${g.best > 0 ? g.best : '—'}`, 54, 86);
      // grid
      for (let i = 0; i < g.deck.length; i++) {
        const gx = i % g.cols, gy = Math.floor(i / g.cols);
        const x = g.ox + gx * g.cardW;
        const y = g.oy + gy * g.cardH;
        const isMatched = g.matched.has(i);
        const isFlipped = g.flipped.includes(i);
        const show = isMatched || isFlipped;
        ctx.save();
        rr(ctx, x + 6, y + 6, g.cardW - 12, g.cardH - 12, 14);
        const gg = ctx.createLinearGradient(x, y, x + g.cardW, y + g.cardH);
        if (isMatched) {
          gg.addColorStop(0, '#7dffb2');
          gg.addColorStop(1, '#1fa85a');
        } else if (show) {
          gg.addColorStop(0, '#ffe0f0');
          gg.addColorStop(1, '#ff8fa3');
        } else {
          gg.addColorStop(0, '#3a4a9c');
          gg.addColorStop(1, '#1c2458');
        }
        ctx.fillStyle = gg;
        ctx.shadowColor = isMatched ? '#7dffb2' : 'rgba(0,0,0,.4)';
        ctx.shadowBlur = isMatched ? 16 : 6;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (show) {
          ctx.fillStyle = '#1c2030';
          ctx.font = `900 ${Math.floor(g.cardW * 0.45)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ICONS[g.deck[i] % ICONS.length] || '❓', x + g.cardW / 2, y + g.cardH / 2);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,.25)';
          ctx.font = `900 ${Math.floor(g.cardW * 0.4)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', x + g.cardW / 2, y + g.cardH / 2);
        }
        ctx.restore();
      }
      parts.draw(ctx);
      if (g.phase === 'win') {
        ctx.save();
        ctx.fillStyle = 'rgba(4,6,16,.6)';
        ctx.fillRect(0, 0, W, H);
        glass(ctx, W / 2 - 300, H / 2 - 180, 600, 360, 24, { top: 'rgba(84,62,24,.9)', fill: 'rgba(14,14,22,.88)', bottom: 'rgba(6,6,10,.94)', border: 'rgba(255,210,100,.7)', glow: 'rgba(255,200,90,.4)', shadow: 36 });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, '🎉 HOÀN THÀNH!', W / 2, H / 2 - 100, { size: 44, color: '#ffd166', glow: '#ffb020', blur: 24 });
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Bước: ${g.moves}  ·  Thời gian: ${g.time.toFixed(1)}s`, W / 2, H / 2 - 40);
        ctx.fillStyle = '#9aa6dd';
        ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Kỷ lục: ${g.best > 0 ? g.best + ' bước' : '—'}`, W / 2, H / 2 - 10);
        drawButton(ctx, againBtn, '🔄  Chơi lại', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#9c3a7a', '#d84bd8'], size: 20 });
        ctx.restore();
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.5);
    ctx.restore();
    fx.render(t, { bloom: 0.4, chroma: 0.2, flash: 0, glitch: 0 });
    st.endFrame();
  });
  return () => { stop(); fx.dispose(); st.destroy(); };
  void store; void TAU; void rr; void clamp;
}