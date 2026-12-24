import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, clamp, TAU } from '../../engine/core';
import { newRhythm, step, hitLane, RhythmState, LANES, HIT_LINE, SPAWN_Y, NOTE_SPEED } from './logic';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';
import { Camera25D } from '../../engine/cam25d';
import { glass, glowText, vignette } from '../../engine/fx';

const W = 1280, H = 720;
const LANE_W = 120;
const LANE_GAP = 40;
const TOTAL_W = LANES * LANE_W + (LANES - 1) * LANE_GAP;
const START_X = (W - TOTAL_W) / 2;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('rhythm');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H);
  const dancer = ANIME_PRESETS.find((p) => p.id === 'moba-mage')!;

  type Phase = 'menu' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newRhythm() as RhythmState,
    best: store.get<number>('rhythm:best', 0),
    newBest: false,
    shake: 0,
    keys: ['d', 'f', 'j', 'k'],
  };

  const startBtn: Rect = { x: W / 2 - 150, y: 560, w: 300, h: 60 };
  const againBtn: Rect = { x: W / 2 - 140, y: 600, w: 130, h: 52 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 600, w: 130, h: 52 };

  function start() {
    g.s = newRhythm();
    g.shake = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(523, 0.1, 'triangle', 0.14);
  }

  function finish(won: boolean) {
    g.phase = 'over';
    const sc = won ? g.s.score + Math.round(g.s.maxCombo * 10) : Math.floor(g.s.score * 0.5);
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('rhythm:best', sc); }
    recordScore('rhythm', sc);
    if (won) [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1));
    else [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12));
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.shake > 0) { cam.shake(g.shake * 0.3); g.shake = Math.max(0, g.shake - dt * 2); }

    if (g.phase === 'play') {
      const s = g.s;
      // key hits
      for (let i = 0; i < LANES; i++) {
        if (st.pressed.has(g.keys[i])) {
          const r = hitLane(s, i);
          if (r.result === 'perfect') { sfx.tone(880, 0.06, 'triangle', 0.12); parts.burst(START_X + i * (LANE_W + LANE_GAP) + LANE_W / 2, HIT_LINE, 6, { colors: ['#ffe27a', '#fff'], speed: 120, size: 3, life: 0.25 }); }
          else if (r.result === 'good') { sfx.tone(660, 0.06, 'triangle', 0.1); }
          else { sfx.tone(220, 0.06, 'square', 0.08); g.shake = Math.max(g.shake, 0.1); }
        }
      }
      step(s, dt);
      if (s.phase === 'win') finish(true);
      else if (s.phase === 'lose') finish(false);
    } else if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) start();
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'over') {
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }
    st.clicks.length = 0;

    // draw
    ctx.save();
    ctx.fillStyle = '#0a0a1c';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(cam.shakeX, cam.shakeY);
    ctx.rotate(cam.roll);

    // lanes
    for (let i = 0; i < LANES; i++) {
      const x = START_X + i * (LANE_W + LANE_GAP);
      ctx.fillStyle = 'rgba(30,30,60,.6)';
      ctx.fillRect(x, 0, LANE_W, H);
      ctx.strokeStyle = 'rgba(120,120,200,.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 0, LANE_W, H);
      // key label
      ctx.fillStyle = 'rgba(255,226,122,.9)';
      ctx.font = '900 24px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(g.keys[i].toUpperCase(), x + LANE_W / 2, H - 30);
    }
    // hit line
    ctx.strokeStyle = 'rgba(255,226,122,.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(START_X - 20, HIT_LINE);
    ctx.lineTo(START_X + TOTAL_W + 20, HIT_LINE);
    ctx.stroke();

    // notes
    if (g.phase === 'play') {
      for (const n of g.s.notes) {
        if (n.hit || n.missed) continue;
        const x = START_X + n.lane * (LANE_W + LANE_GAP) + LANE_W / 2;
        ctx.save();
        ctx.fillStyle = '#7cc0ff';
        ctx.shadowColor = '#7cc0ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(x, n.y, 22, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    // dancer
    drawAnimeChar(ctx, dancer, 100, H - 80, 120, { pose: 'idle', facing: 'right', t, cache: false });

    parts.update(dt);
    parts.draw(ctx, true);

    ctx.restore();

    // HUD
    glass(ctx, 16, 16, 260, 70, 14);
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 24px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(`Điểm: ${g.phase === 'play' ? g.s.score : g.s.score}`, 30, 46);
    if (g.phase === 'play') {
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '700 16px system-ui';
      ctx.fillText(`Combo: ${g.s.combo}  HP: ${g.s.health}`, 30, 72);
      // progress
      ctx.fillStyle = 'rgba(255,255,255,.15)';
      rr(ctx, 300, 26, 400, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#7cc0ff';
      rr(ctx, 300, 26, 400 * (g.s.time / g.s.duration), 10, 5);
      ctx.fill();
    }

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,8,20,.6)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, 'NHẠC ĐIỆU', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Nhấn D F J K theo nhịp để ghi điểm', W / 2, 240);
      ctx.fillText(`Best: ${g.best}`, W / 2, 280);
      drawButton(ctx, startBtn, '▶ Chơi ngay', { active: true });
    } else if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(4,8,20,.6)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, g.s.phase === 'win' ? 'HOÀN THÀNH!' : 'THẤT BẠI!', W / 2, 180, { size: 56, color: g.s.phase === 'win' ? '#7dffb2' : '#ff9a9a' });
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`Điểm: ${g.s.score}  ·  Max combo: ${g.s.maxCombo}`, W / 2, 260);
      drawButton(ctx, againBtn, 'Chơi lại', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    vignette(ctx, W, H, 0.3);
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}
