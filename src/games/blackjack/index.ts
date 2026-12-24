import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt, clamp, TAU } from '../../engine/core';
import { newState, hit, stand, handValue, isBust, BlackjackState } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';
import { Camera25D } from '../../engine/cam25d';

const W = 1280, H = 720;
export function mount(host: HTMLElement, standalone = false) {
  markPlayed('blackjack');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.3, thr: 0.62, chroma: 0.1, scan: 0.02, grain: 0.04, vig: 0.17, sat: 1.08, con: 1.02 });
  const parts = new Particles();
  const cam = new Camera25D(W, H);
  const spec = ANIME_PRESETS.find((p) => p.id === 'gta-civilian')!;

  type Phase = 'menu' | 'play' | 'over';
  const g = { phase: 'menu' as Phase, s: newState(1), best: store.get<number>('blackjack:best', 0), newBest: false, shake: 0 };

  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const hitBtn: Rect = { x: W / 2 - 260, y: 600, w: 160, h: 56 };
  const standBtn: Rect = { x: W / 2 - 40, y: 600, w: 160, h: 56 };
  const againBtn: Rect = { x: W / 2 + 180, y: 600, w: 160, h: 56 };

  function start() {
    g.s = newState(Date.now() & 0x7fffffff);
    g.newBest = false;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function finish() {
    g.phase = 'over';
    const sc = g.s.result === 'win' ? 100 + handValue(g.s.player) : g.s.result === 'push' ? 50 : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('blackjack:best', sc); }
    recordScore('blackjack', sc);
    sfx.tone(g.s.result === 'win' ? 880 : 220, 0.16, 'triangle', 0.2);
  }

  function drawCard(x: number, y: number, c: { suit: string; rank: string }) {
    ctx.save();
    ctx.fillStyle = '#f5f0e6';
    rr(ctx, x, y, 70, 100, 10);
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = c.suit === '♥' || c.suit === '♦' ? '#d33' : '#222';
    ctx.font = '900 24px system-ui';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.rank, x + 8, y + 6);
    ctx.font = '900 34px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.suit, x + 35, y + 55);
    ctx.restore();
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    ctx.save();
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, W, H);
    drawAnimeChar(ctx, spec, 260, 520, 180, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, spec, 1020, 520, 180, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff';
    ctx.font = '900 24px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Bạn', 260, 620);
    ctx.fillText('Nhà cái', 1020, 620);

    if (g.phase === 'menu') {
      glowText(ctx, 'XÌ DÁCH', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.font = '600 20px system-ui';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`Best: ${g.best}`, W / 2, 240);
      drawButton(ctx, startBtn, '▶ Chơi ngay', { active: true });
    } else {
      const s = g.s;
      // player cards
      s.player.cards.forEach((c, i) => drawCard(180 + i * 80, 300, c));
      // dealer cards (hide second if play)
      s.dealer.cards.forEach((c, i) => {
        if (s.phase === 'play' && i === 1) {
          ctx.save();
          ctx.fillStyle = '#444';
          rr(ctx, 880 + i * 80, 300, 70, 100, 10);
          ctx.fill();
          ctx.restore();
        } else drawCard(880 + i * 80, 300, c);
      });
      ctx.font = '900 28px system-ui';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(`Bạn: ${handValue(s.player)}`, W / 2 - 200, 260);
      ctx.fillText(`Nhà cái: ${s.phase === 'play' ? '?' : handValue(s.dealer)}`, W / 2 + 200, 260);
      if (s.phase === 'play') {
        drawButton(ctx, hitBtn, 'Rút', { active: true });
        drawButton(ctx, standBtn, 'Dừng', {});
      }
      if (s.phase === 'over') {
        glowText(ctx, s.result === 'win' ? 'THẮNG!' : s.result === 'lose' ? 'THUA!' : 'HÒA!', W / 2, 120, { size: 52, color: '#ffe27a' });
        drawButton(ctx, againBtn, 'Chơi lại', { active: true });
      }
    }
    ctx.restore();

    if (g.phase === 'play') {
      for (const c of st.clicks) {
        if (inRect(hitBtn, c.x, c.y)) { hit(g.s); sfx.tone(660, 0.07, 'square', 0.1); if (isBust(g.s.player)) finish(); }
        else if (inRect(standBtn, c.x, c.y)) { stand(g.s); finish(); }
      }
    }
    if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) start();
    }
    if (g.phase === 'over') {
      for (const c of st.clicks) if (inRect(againBtn, c.x, c.y)) start();
    }
    st.clicks.length = 0;
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}
