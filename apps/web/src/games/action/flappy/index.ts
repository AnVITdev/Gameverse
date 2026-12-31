// Overcoming the Obstacle — bird flapping its wings to fly through the tube, increasing speed, local record.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, drawPauseOverlay,
} from '../../../engine/core';
import {
  VIEW_W, VIEW_H, GROUND_H, BIRD_X, BIRD_R, PIPE_W, FlappyState, newState, flap, stepFlappy,
} from './logic';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';

const W = VIEW_W, H = VIEW_H;
const GROUND_Y = H - GROUND_H;

const PILOT: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'survival-hero')!;
  return {
    ...base,
    id: 'flappy-pilot',
    name: 'Little Phi',
    title: 'Flapper Pilot',
    weapon: 'none',
    colors: { ...base.colors, outfit: '#ffc22e', outfit2: '#a86a0a', accent: '#5ac8ff', hair: '#ff8a3d', hairHi: '#ffd08a' },
  };
})();

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('flappy');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.32, thr: 0.68, chroma: 0.14, scan: 0.015, grain: 0.035, vig: 0.14, sat: 1.1, con: 1.03 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    fs: newState() as FlappyState,
    best: store.get<number>('flappy:best', 0),
    newBest: false,
    deathT: 0,
    shake: 0,
    wingT: 0,
    scroll: 0,
    epoch: 0,
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 62 };
  const againBtn: Rect = { x: W / 2 - 170, y: 458, w: 340, h: 58 };
  const menuBtn2: Rect = { x: W / 2 - 170, y: 526, w: 340, h: 48 };

  const clouds = Array.from({ length: 8 }, (_, i) => ({
    x: (i * 197) % (W + 200),
    y: 54 + ((i * 73) % 190),
    s: 0.65 + ((i * 13) % 7) * 0.09,
    v: 8 + ((i * 29) % 5) * 5,
  }));

  function start() {
    g.epoch++;
    g.fs = newState();
    g.fs.y = H / 2;
    g.fs.started = false;
    g.phase = 'play';
    g.deathT = 0;
    g.shake = 0;
    g.wingT = 0;
    g.newBest = false;
    sfx.unlock();
    sfx.tone(540, 0.08, 'triangle', 0.14);
  }

  function doFlap() {
    if (g.phase !== 'play') return;
    g.fs.started = true;
    flap(g.fs);
    g.wingT = 1;
    sfx.tone(600, 0.06, 'triangle', 0.14, 820);
  }

  function die() {
    g.phase = 'over';
    g.deathT = 0;
    g.shake = 14;
    const sc = g.fs.score;
    if (sc > g.best) {
      g.best = sc;
      store.set('flappy:best', g.best);
      g.newBest = true;
    }
    recordScore('flappy', sc);
    parts.burst(BIRD_X, g.fs.y, 30, { colors: ['#ffd23d', '#ff8a2a', '#fff'], speed: 260, size: 5, life: 0.7, grav: 400 });
    sfx.noise(0.25, 0.26, 320, 0.8);
    sfx.tone(300, 0.32, 'sawtooth', 0.14, 80);
  }

  const stop = runLoop((dt, t) => {
    // input
    if (g.phase === 'play') {
      if (st.pressed.has('p')) g.phase = 'pause';
      else {
        if (st.pressed.has(' ') || st.pressed.has('ArrowUp') || st.pressed.has('w')) doFlap();
        if (st.pressed.has('Escape')) g.phase = 'menu';
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('ArrowUp') || st.pressed.has('w')) start();
    } else if (g.phase === 'over') {
      if (g.deathT >= 0.45 && (st.pressed.has(' ') || st.pressed.has('ArrowUp') || st.pressed.has('w') || st.pressed.has('r'))) start();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) start();
        continue;
      }
      if (g.phase === 'play') {
        doFlap();
        continue;
      }
      if (g.phase === 'over' && g.deathT >= 0.45) {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
      }
    }

    // update
    g.shake = Math.max(0, g.shake - dt * 40);
    g.wingT = Math.max(0, g.wingT - dt * 4);
    parts.update(dt);
    if (g.phase === 'play') {
      g.wingT = Math.max(0, g.wingT - dt * 2);
      if (!g.fs.started) {
        g.fs.y = H / 2 + Math.sin(t * 3.2) * 10;
        g.fs.vy = 0;
        g.scroll += 70 * dt;
      } else {
        g.scroll += (230 + Math.min(g.fs.score * 7, 160)) * dt;
        const res = stepFlappy(g.fs, dt, Math.random);
        if (res.scored) {
          sfx.tone(760 + Math.min(200, g.fs.score * 12), 0.09, 'triangle', 0.16);
          parts.burst(BIRD_X + 30, g.fs.y, 10, { colors: ['#ffd23d', '#fff'], speed: 120, size: 3.5, life: 0.4 });
        }
        if (res.died) die();
      }
    } else if (g.phase === 'over') {
      g.deathT += dt;
      g.scroll += 40 * dt;
    } else if (g.phase === 'menu') {
      g.scroll += 70 * dt;
      // idle demo pipes in menu? no, keep bird floating
      g.fs.y = H / 2 + Math.sin(t * 3.2) * 10;
    }

    // ---------- render ----------
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);

    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#3f9cff');
    sky.addColorStop(0.5, '#84d2ff');
    sky.addColorStop(1, '#d8f4ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // sun
    const sun = ctx.createRadialGradient(1000, 128, 10, 1000, 128, 220);
    sun.addColorStop(0, 'rgba(255,250,200,.95)');
    sun.addColorStop(0.22, 'rgba(255,232,140,.65)');
    sun.addColorStop(0.55, 'rgba(255,220,120,.18)');
    sun.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(760, -90, 480, 440);

    // clouds
    for (const c of clouds) {
      const x = ((c.x - g.scroll * 0.12 - t * c.v) % (W + 240) + (W + 240)) % (W + 240) - 120;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#ffffff';
      const s = c.s;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 64 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 46 * s, c.y + 8 * s, 40 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 48 * s, c.y + 10 * s, 44 * s, 19 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 8 * s, c.y - 16 * s, 38 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // far hills (two layers)
    const drawHills = (base: number, amp: number, freq: number, offset: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 2);
      for (let x = 0; x <= W; x += 20) {
        const y = base + Math.sin((x + offset) * freq) * amp + Math.sin((x + offset) * freq * 2.3) * amp * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, GROUND_Y + 2);
      ctx.closePath();
      ctx.fill();
    };
    drawHills(GROUND_Y - 120, 34, 0.0042, g.scroll * 0.12, '#7fc07a');
    drawHills(GROUND_Y - 60, 26, 0.0065, g.scroll * 0.24, '#57ab5e');

    // pipes
    if (g.phase !== 'menu') {
      for (const p of g.fs.pipes) {
        const topH = p.gapY - p.gapH / 2;
        const botY = p.gapY + p.gapH / 2;
        const drawPipe = (x: number, y: number, w: number, h: number) => {
          // 2.5D: dark right side + shadow behind
          ctx.save();
          ctx.fillStyle = 'rgba(8,40,18,.55)';
          ctx.beginPath();
          ctx.moveTo(x + w - 4, y + 8);
          ctx.lineTo(x + w + 14, y + 16);
          ctx.lineTo(x + w + 14, y + h + 10);
          ctx.lineTo(x + w - 4, y + h - 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          const pg = ctx.createLinearGradient(x, 0, x + w, 0);
          pg.addColorStop(0, '#1f7a3c');
          pg.addColorStop(0.22, '#4fd06f');
          pg.addColorStop(0.5, '#8af59d');
          pg.addColorStop(0.78, '#3cb95c');
          pg.addColorStop(1, '#17602e');
          ctx.fillStyle = pg;
          rr(ctx, x, y, w, h, 6);
          ctx.fill();
          ctx.strokeStyle = 'rgba(12,60,26,.8)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.25)';
          rr(ctx, x + w * 0.16, y + 8, w * 0.12, Math.max(0, h - 16), 5);
          ctx.fill();
          // rivets along the pipe body
          for (let k = 0; k < Math.floor(h / 46); k++) {
            const ry = y + 26 + k * 46;
            ctx.fillStyle = 'rgba(10,50,24,.55)';
            ctx.beginPath(); ctx.arc(x + w * 0.84, ry, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.35)';
            ctx.beginPath(); ctx.arc(x + w * 0.84 - 1.2, ry - 1.2, 1.6, 0, Math.PI * 2); ctx.fill();
          }
          // vine leaves
          ctx.strokeStyle = 'rgba(24,110,50,.7)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 10);
          for (let k = 0; k < 5 && y + 30 + k * 26 < y + h - 6; k++) ctx.quadraticCurveTo(x + 6 + (k % 2 ? -10 : 16), y + 24 + k * 26, x + 8, y + 38 + k * 26);
          ctx.stroke();
        };
        const capH = 30;
        const drawCap = (x: number, y: number, w: number) => {
          const pg = ctx.createLinearGradient(x, 0, x + w, 0);
          pg.addColorStop(0, '#1f7a3c');
          pg.addColorStop(0.22, '#4fd06f');
          pg.addColorStop(0.5, '#8af59d');
          pg.addColorStop(0.78, '#3cb95c');
          pg.addColorStop(1, '#17602e');
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,.28)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 4;
          rr(ctx, x, y, w, capH, 8);
          ctx.fillStyle = pg;
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(12,60,26,.85)';
          ctx.lineWidth = 2.5;
          rr(ctx, x, y, w, capH, 8);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.3)';
          rr(ctx, x + 12, y + 5, 10, capH - 10, 5);
          ctx.fill();
          // 2.5D top surface of the lid
          const tg = ctx.createLinearGradient(0, y, 0, y + 8);
          tg.addColorStop(0, 'rgba(210,255,220,.85)');
          tg.addColorStop(1, 'rgba(120,230,150,.25)');
          ctx.fillStyle = tg;
          rr(ctx, x + 5, y + 2, w - 10, 7, 3.5);
          ctx.fill();
          // right side of the lid
          ctx.fillStyle = 'rgba(8,48,20,.5)';
          ctx.beginPath();
          ctx.moveTo(x + w - 4, y + 6);
          ctx.lineTo(x + w + 12, y + 12);
          ctx.lineTo(x + w + 12, y + capH + 4);
          ctx.lineTo(x + w - 4, y + capH - 3);
          ctx.closePath();
          ctx.fill();
        };
        if (topH > 0) {
          drawPipe(p.x, 0, PIPE_W, topH);
          drawCap(p.x - 10, topH - capH, PIPE_W + 20);
        }
        if (botY < GROUND_Y) {
          drawPipe(p.x, botY, PIPE_W, GROUND_Y - botY);
          drawCap(p.x - 10, botY, PIPE_W + 20);
        }
      }
    }

    // ground
    ctx.fillStyle = '#dfb05c';
    ctx.fillRect(0, GROUND_Y, W, GROUND_H);
    const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    dirt.addColorStop(0, '#d9a552');
    dirt.addColorStop(1, '#9a6a2c');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, GROUND_Y + 16, W, GROUND_H - 16);
    ctx.fillStyle = '#5fd45a';
    ctx.fillRect(0, GROUND_Y, W, 16);
    ctx.fillStyle = '#3aa845';
    ctx.fillRect(0, GROUND_Y + 12, W, 5);
    // scrolling stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, GROUND_Y + 20, W, GROUND_H - 20);
    ctx.clip();
    ctx.fillStyle = 'rgba(120,80,30,.22)';
    const stripeW = 46;
    const off = g.scroll % stripeW;
    for (let x = -stripeW; x < W + stripeW; x += stripeW) {
      ctx.beginPath();
      ctx.moveTo(x - off, GROUND_Y + 26);
      ctx.lineTo(x - off + 20, GROUND_Y + 26);
      ctx.lineTo(x - off + 42, H);
      ctx.lineTo(x - off + 22, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // grass tufts
    ctx.fillStyle = '#4bc24f';
    for (let x = -(g.scroll * 1.0) % 64; x < W + 64; x += 64) {
      ctx.beginPath();
      ctx.ellipse(x + 20, GROUND_Y + 2, 20, 9, 0, Math.PI, 0);
      ctx.fill();
    }

    // bird
    const by = g.fs.y;
    const started = g.fs.started && g.phase !== 'menu';
    const rot = started && g.phase !== 'over' ? clamp(g.fs.vy / 850, -0.45, 0.95) : (g.phase === 'over' ? Math.min(1.25, 0.2 + g.deathT * 2.4) : Math.sin(t * 3.2) * 0.08);
    ctx.save();
    ctx.translate(BIRD_X, by);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    // body
    const bodyG = ctx.createRadialGradient(-8, -10, 4, 0, 0, BIRD_R + 8);
    bodyG.addColorStop(0, '#fff3a6');
    bodyG.addColorStop(0.5, '#ffd23d');
    bodyG.addColorStop(1, '#e8981a');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(0, 0, BIRD_R + 8, BIRD_R + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.ellipse(-2, 9, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // wing
    const wAng = g.wingT > 0.05 ? -0.9 + (1 - g.wingT) * 0.9 : Math.sin(t * 16) * 0.45 - 0.15;
    ctx.save();
    ctx.translate(-10, 0);
    ctx.rotate(wAng);
    const wingG = ctx.createLinearGradient(0, -10, 0, 12);
    wingG.addColorStop(0, '#fffbe0');
    wingG.addColorStop(1, '#f0b12b');
    ctx.fillStyle = wingG;
    ctx.beginPath();
    ctx.ellipse(-6, 2, 16, 9, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,100,10,.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    // eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(11, -8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1b28';
    ctx.beginPath();
    ctx.arc(14, -8, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(15.4, -9.4, 1.3, 0, Math.PI * 2);
    ctx.fill();
    // beak
    ctx.fillStyle = '#ff8a2a';
    ctx.beginPath();
    ctx.moveTo(BIRD_R + 2, -3);
    ctx.quadraticCurveTo(BIRD_R + 20, 0, BIRD_R + 1, 8);
    ctx.quadraticCurveTo(BIRD_R + 3, 2, BIRD_R + 2, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d96a12';
    ctx.beginPath();
    ctx.moveTo(BIRD_R + 3, 3);
    ctx.quadraticCurveTo(BIRD_R + 14, 3.5, BIRD_R + 1, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    parts.draw(ctx);

    // HUD / overlays
    if (g.phase === 'menu') {
      // idle preview pipes decoration
      drawMenu(t);
    } else {
      // score
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `900 78px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(20,40,70,.55)';
      ctx.lineJoin = 'round';
      ctx.strokeText(String(g.fs.score), W / 2, 132);
      ctx.shadowColor = 'rgba(0,0,0,.35)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fff';
      ctx.fillText(String(g.fs.score), W / 2, 132);
      ctx.restore();
      // top-left chip
      glass(ctx, 24, 20, 340, 62, 16, { top: 'rgba(10,40,70,.78)', fill: 'rgba(8,26,52,.74)', bottom: 'rgba(6,18,40,.84)', border: 'rgba(255,255,255,.3)', shadow: 0 });
      drawAnimePortrait(ctx, PILOT, 62, 51, 46, {});
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🐤 FLAPPY FLIGHT', 96, 46);
      ctx.fillStyle = '#cfe8ff';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Best: ${g.best}  ·  Speed rises`, 96, 66);

      if (g.phase === 'play' && !g.fs.started) {
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10,40,70,.85)';
        ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('Press Space / tap to flap!', W / 2, 210 + Math.sin(t * 4) * 4);
      }
      if (g.phase === 'over' && g.deathT >= 0.45) {
        ctx.fillStyle = 'rgba(4,16,32,.48)';
        ctx.fillRect(0, 0, W, H);
        glass(ctx, W / 2 - 320, 150, 640, 460, 26, {
          top: g.newBest ? 'rgba(84,62,24,.92)' : 'rgba(20,60,108,.92)',
          fill: 'rgba(10,22,40,.88)', bottom: 'rgba(6,12,24,.95)',
          border: g.newBest ? 'rgba(255,210,100,.75)' : 'rgba(130,200,255,.55)',
          glow: g.newBest ? 'rgba(255,200,90,.35)' : 'rgba(90,180,255,.25)', shadow: 36,
        });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, g.newBest ? '🏆 NEW RECORD!' : '💥 CRASH!', W / 2, 228, { size: 46, color: g.newBest ? '#ffd166' : '#fff', glow: g.newBest ? '#ffb020' : '#5ac8ff', blur: 24 });
        const medal = g.fs.score >= 30 ? '🥇' : g.fs.score >= 15 ? '🥈' : g.fs.score >= 5 ? '🥉' : '🐣';
        drawAnimePortrait(ctx, PILOT, W / 2 - 268, 206, 70, {});
        drawAnimeChar(ctx, PILOT, W / 2 + 286, 560, 118, { pose: g.newBest ? 'attack' : 'hurt', facing: 'left', t, cache: false });
        ctx.font = `84px system-ui, sans-serif`;
        ctx.fillText(medal, W / 2, 322);
        ctx.fillStyle = '#fff';
        ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`${g.fs.score} points`, W / 2, 384);
        ctx.fillStyle = '#b9d6f2';
        ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(g.newBest ? `Old record broken! New best: ${g.best}` : `Your best: ${g.best} points`, W / 2, 418);
        drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#c2691a', '#f59e0b'] });
        drawButton(ctx, menuBtn2, '🏠  Main menu', { hover: inRect(menuBtn2, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4a68', '#56688c'] });
      }
    }
    if (g.phase === 'pause') drawPauseOverlay(ctx, W, H, 'Press P or Space to continue');
    vignette(ctx, W, H, 0.22);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    const hit = clamp(g.shake / 14, 0, 1);
    fx.render(t, { bloom: 0.32, chroma: 0.14 + hit * 0.5, flash: hit * 0.14, glitch: hit * 0.18 });
    st.endFrame();
  });

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,18,36,.34)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 370, 64, 740, 580, 26, { top: 'rgba(20,64,116,.9)', fill: 'rgba(10,28,54,.86)', bottom: 'rgba(5,14,30,.94)', border: 'rgba(255,220,120,.6)', glow: 'rgba(255,210,90,.25)', sheen: t, shadow: 42 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 108, 0, 176);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#ffe58a');
    tg.addColorStop(1, '#ffc02e');
    ctx.save();
    ctx.shadowColor = '#ffb020';
    ctx.shadowBlur = 26;
    ctx.fillStyle = tg;
    ctx.font = `900 52px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🐤 FLAPPY FLIGHT', W / 2, 164);
    ctx.restore();
    ctx.fillStyle = '#d6ecff';
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Flap through the green pipes. More points, more speed!', W / 2, 212);
    ctx.fillStyle = '#a9c8e8';
    ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Press Space / ↑ / W or click, tap to flap. Don’t touch the pipes or the ground!', W / 2, 244);
    // how-to icons row
    const tips: [string, string][] = [['👆', 'Tap / Space to flap'], ['🟩', 'Fly through the gap between 2 pipes'], ['⚡', 'Speed rises with score'], ['🏆', 'Best score saved on this device']];
    tips.forEach(([ic, txt], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = W / 2 - 250 + col * 340;
      const y = 310 + row * 52;
      ctx.font = `26px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ic, x, y + 6);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfe6ff';
      ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(txt, x + 26, y);
    });
    drawAnimeChar(ctx, PILOT, 122, 610, 178, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, PILOT, W - 118, 606, 150, { pose: 'idle', facing: 'left', t: t + 0.5, cache: false });
    drawButton(ctx, startBtn, '▶  Play now', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 23, color: ['#c2691a', '#f59e0b'] });
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(g.best > 0 ? `Your best: ${g.best} points` : 'No record yet — set the first one!', W / 2, 606);
    motes(ctx, W, H, t, { colors: ['#fff6c9', '#ffe58a'], n: 16, seed: 8, rise: 8, area: [180, 60, 920, 520] });
  }

  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void rr;
}
