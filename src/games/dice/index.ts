import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, drawPauseOverlay, fmt, clamp, TAU } from '../../engine/core';
import { newState, playRound, finalWinner, ROUNDS, DiceState } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';

const W = 1280, H = 720;
export function mount(host: HTMLElement, standalone = false) {
  markPlayed('dice');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.35, thr: 0.62, chroma: 0.12, scan: 0.02, grain: 0.04, vig: 0.17, sat: 1.12, con: 1.04 });
  const parts = new Particles();
  const animeSpec = ANIME_PRESETS.find((p) => p.id === 'gta-civilian')!;

  type Phase = 'menu' | 'play' | 'over';
  const g = { phase: 'menu' as Phase, s: newState(), best: store.get<number>('dice:best', 0), newBest: false, shake: 0 };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 240, y: 512, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 220, h: 58 };
  const rollBtn: Rect = { x: W / 2 - 140, y: 560, w: 280, h: 64 };

  function start() {
    g.s = newState(Date.now() & 0x7fffffff);
    g.newBest = false;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function finish() {
    g.phase = 'over';
    const sc = g.s.playerScore * 10 + (finalWinner(g.s) === 'player' ? 50 : 0);
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('dice:best', sc); }
    recordScore('dice', sc);
    sfx.tone(392, 0.16, 'triangle', 0.2);
  }

  function drawDie(x: number, y: number, v: number, size: number) {
    ctx.save();
    ctx.fillStyle = '#f5f0e6';
    rr(ctx, x - size / 2, y - size / 2, size, size, 12);
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#222';
    const offs = [-size * 0.25, 0, size * 0.25];
    const pips: Record<number, [number, number][]> = {
      1: [[1, 1]],
      2: [[0, 0], [2, 2]],
      3: [[0, 0], [1, 1], [2, 2]],
      4: [[0, 0], [0, 2], [2, 0], [2, 2]],
      5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
      6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
    };
    for (const [a, b] of pips[v] ?? []) {
      ctx.beginPath();
      ctx.arc(x + offs[a] - size * 0.125, y + offs[b] - size * 0.125, size * 0.09, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  const stop = runLoop((dt, t) => {
    ctx.save();
    const bg=ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#0b1020'); bg.addColorStop(1,'#1a2340'); ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
    // portraits
    drawAnimeChar(ctx, animeSpec, 260, 520, 180, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, animeSpec, 1020, 520, 180, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff';
    ctx.font = '900 28px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Bạn', 260, 620);
    ctx.fillText('Máy', 1020, 620);

    if (g.phase === 'menu') {
      glowText(ctx, 'XÚC XẮC ĐỐI QUYẾT', W / 2, 180, { size: 56, color: '#ffe27a' });
      ctx.font = '600 20px system-ui';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`Best: ${g.best}`, W / 2, 230);
      drawButton(ctx, startBtn, '▶ Chơi ngay', { active: true });
    } else if (g.phase === 'play') {
      const s = g.s;
      ctx.font = '900 36px system-ui';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(`Ván ${Math.min(s.round + 1, ROUNDS)}/${ROUNDS}`, W / 2, 120);
      ctx.font = '700 24px system-ui';
      ctx.fillText(`Bạn ${s.playerScore} : ${s.aiScore} Máy`, W / 2, 160);
      if (s.last) {
        drawDie(420, 360, s.last.player, 150);
        drawDie(860, 360, s.last.ai, 150);
        ctx.font = '900 40px system-ui';
        ctx.fillStyle = s.last.winner === 'player' ? '#7dffb2' : s.last.winner === 'ai' ? '#ff9fb0' : '#ffe27a';
        ctx.fillText(s.last.winner === 'player' ? 'Bạn thắng ván!' : s.last.winner === 'ai' ? 'Máy thắng ván!' : 'Hòa!', W / 2, 260);
      } else {
        ctx.font = '600 22px system-ui';
        ctx.fillStyle = '#cfd8ff';
        ctx.fillText('Bấm "Lắc xúc xắc" để bắt đầu', W / 2, 360);
      }
      if (!s.over) drawButton(ctx, rollBtn, '🎲 Lắc xúc xắc', { active: true });
      else {
        ctx.font = '900 44px system-ui';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(finalWinner(s) === 'player' ? '🏆 Bạn thắng!' : finalWinner(s) === 'ai' ? 'Máy thắng!' : 'Hòa!', W / 2, 470);
        drawButton(ctx, againBtn, 'Chơi lại', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else if (g.phase === 'over') {
      glowText(ctx, 'KẾT THÚC', W / 2, 180, { size: 56, color: '#ffe27a' });
      ctx.font = '700 28px system-ui';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(`Bạn ${g.s.playerScore} : ${g.s.aiScore} Máy`, W / 2, 260);
      ctx.fillText(g.newBest ? 'Best mới!' : `Best: ${g.best}`, W / 2, 310);
      drawButton(ctx, againBtn, 'Chơi lại', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }
    ctx.restore();
    // input handled below via pointer? We'll use simple click via stage? Need event listeners.
  });

  // Click handling
  st.canvas.addEventListener('click', (ev) => {
    const rect = st.canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (W / rect.width);
    const y = (ev.clientY - rect.top) * (H / rect.height);
    if (g.phase === 'menu') {
      if (inRect(startBtn, x, y)) start();
    } else if (g.phase === 'play') {
      if (!g.s.over && inRect(rollBtn, x, y)) {
        playRound(g.s);
        sfx.tone(660, 0.08, 'square', 0.12);
        if (g.s.over) finish();
      } else if (g.s.over) {
        if (inRect(againBtn, x, y)) start();
        else if (inRect(menuBtn, x, y)) g.phase = 'menu';
      }
    } else if (g.phase === 'over') {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
    }
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}
