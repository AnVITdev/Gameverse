import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, clamp, TAU } from '../../../engine/core';
import { newSlingshot, launch, step, SlingshotState, GROUND } from './logic';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import { glass, glowText, vignette } from '../../../engine/fx';

const W = 1280, H = 720;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('slingshot');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H, { followDamping: 6, lookAheadTime: 0.12 });
  const pigSpec = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;

  type Phase = 'menu' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newSlingshot() as SlingshotState,
    best: store.get<number>('slingshot:best', 0),
    newBest: false,
    pulling: false,
    pullStart: { x: 0, y: 0 },
    aimAngle: -0.55,
    aimPower: 0,
    shake: 0,
  };

  const startBtn: Rect = { x: W / 2 - 150, y: 560, w: 300, h: 60 };
  const againBtn: Rect = { x: W / 2 - 140, y: 600, w: 130, h: 52 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 600, w: 130, h: 52 };

  function start() {
    g.s = newSlingshot();
    g.pulling = false;
    g.shake = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(440, 0.1, 'triangle', 0.14);
  }

  function finish(won: boolean) {
    g.phase = 'over';
    const sc = won ? g.s.score + 500 : Math.floor(g.s.score * 0.5);
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('slingshot:best', sc); }
    recordScore('slingshot', sc);
    if (won) [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1));
    else [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12));
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.shake > 0) { cam.shake(g.shake * 0.4); g.shake = Math.max(0, g.shake - dt * 2); }

    if (g.phase === 'play') {
      const s = g.s;
      // input: pull slingshot
      const ptr = st.ptr;
      const anchor = s.anchor;
      if (st.pressed.has(' ') ) {
        // quick shot straight
        launch(s, -0.55, 600);
        sfx.tone(300, 0.08, 'sawtooth', 0.1);
      }
      for (const c of st.clicks) {
        // click on slingshot area starts pull
        if (Math.hypot(c.x - anchor.x, c.y - anchor.y) < 60) {
          g.pulling = true;
          g.pullStart = { x: c.x, y: c.y };
        }
      }
      if (g.pulling && ptr.down) {
        const dx = anchor.x - ptr.x;
        const dy = anchor.y - ptr.y;
        g.aimAngle = Math.atan2(dy, dx);
        g.aimPower = clamp(Math.hypot(dx, dy) * 6, 200, 900);
      }
      if (g.pulling && !ptr.down && (ptr.x !== 0 || ptr.y !== 0)) {
        // release
        launch(s, g.aimAngle, g.aimPower);
        sfx.tone(280, 0.08, 'sawtooth', 0.12);
        g.pulling = false;
      }

      step(s, dt);

      // follow active stone
      if (s.active) {
        cam.follow(s.active.x, s.active.y, s.active.vx, s.active.vy, dt);
        cam.zoomTo(1.05, dt);
      } else {
        cam.follow(anchor.x, anchor.y - 60, 0, 0, dt);
        cam.zoomTo(1.0, dt);
      }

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
    ctx.fillStyle = '#0a1a2c';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2);
    ctx.rotate(cam.roll);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-W / 2 - cam.x, -H / 2 - cam.y);
    const sh = cam.trauma;
    if (sh > 0) ctx.translate((Math.random() - 0.5) * 10 * sh + cam.shakeX, (Math.random() - 0.5) * 10 * sh + cam.shakeY);

    // sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a3a6a');
    sky.addColorStop(1, '#0a1a2c');
    ctx.fillStyle = sky;
    ctx.fillRect(cam.x, cam.y, W, H);

    // ground
    ctx.fillStyle = '#2a4a2a';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#3a6a3a';
    ctx.fillRect(0, GROUND, W, 8);

    // blocks
    for (const b of g.s.blocks) {
      if (!b.alive) continue;
      const hpK = b.hp / b.maxHp;
      ctx.fillStyle = hpK > 0.5 ? '#8a6a3a' : '#5a3a1a';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255,255,255,.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // pigs
    for (const p of g.s.pigs) {
      if (!p.alive) continue;
      drawAnimeChar(ctx, pigSpec, p.x, p.y, p.r * 2.2, { pose: 'idle', facing: 'left', t, cache: false });
      // hp bar
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(p.x - 20, p.y - p.r - 12, 40, 6);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(p.x - 20, p.y - p.r - 12, 40 * (p.hp / p.maxHp), 6);
    }

    // stones
    for (const stn of g.s.stones) {
      if (!stn.alive && stn !== g.s.active) continue;
      ctx.save();
      ctx.fillStyle = '#c0c0c0';
      ctx.beginPath();
      ctx.arc(stn.x, stn.y, stn.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#808080';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      // trail
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < stn.trail.length; i++) {
        const pt = stn.trail[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // slingshot
    const anchor = g.s.anchor;
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(anchor.x - 12, anchor.y);
    ctx.lineTo(anchor.x - 12, GROUND);
    ctx.moveTo(anchor.x + 12, anchor.y);
    ctx.lineTo(anchor.x + 12, GROUND);
    ctx.stroke();
    // elastic
    if (g.pulling) {
      ctx.strokeStyle = '#c08040';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(anchor.x - 12, anchor.y);
      ctx.lineTo(st.ptr.x, st.ptr.y);
      ctx.lineTo(anchor.x + 12, anchor.y);
      ctx.stroke();
      // stone preview
      ctx.fillStyle = '#c0c0c0';
      ctx.beginPath();
      ctx.arc(st.ptr.x, st.ptr.y, 14, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c0c0c0';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 14, 0, TAU);
      ctx.fill();
    }

    // trajectory preview
    if (g.pulling) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let px = anchor.x, py = anchor.y;
      let vx = Math.cos(g.aimAngle) * g.aimPower;
      let vy = Math.sin(g.aimAngle) * g.aimPower;
      ctx.moveTo(px, py);
      for (let i = 0; i < 30; i++) {
        vy += 980 * 0.05;
        px += vx * 0.05;
        py += vy * 0.05;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    parts.update(dt);
    parts.draw(ctx, true);

    ctx.restore();

    // HUD
    glass(ctx, 16, 16, 260, 70, 14);
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 24px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(`Điểm: ${g.s.score}`, 30, 46);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '700 16px system-ui';
    ctx.fillText(`Đá: ${g.s.shots}/${g.s.maxShots}  Lợn: ${g.s.pigs.filter((p) => p.alive).length}`, 30, 72);

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,8,20,.6)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, 'PHÁO ĐÁ', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Kéo đá và thả để bắn hạ các mục tiêu', W / 2, 240);
      ctx.fillText(`Best: ${g.best}`, W / 2, 280);
      drawButton(ctx, startBtn, '▶ Chơi ngay', { active: true });
    } else if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(4,8,20,.6)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, g.s.phase === 'win' ? 'CHIẾN THẮNG!' : 'HẾT ĐÁ!', W / 2, 180, { size: 56, color: g.s.phase === 'win' ? '#7dffb2' : '#ff9a9a' });
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`Điểm: ${g.s.score}`, W / 2, 260);
      drawButton(ctx, againBtn, 'Chơi lại', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    vignette(ctx, W, H, 0.3);
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}
