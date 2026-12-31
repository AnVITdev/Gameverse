// Wind Surfing Dinosaur — one button jumps, crouches to avoid obstacles, gradually increases speed until falling.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../../engine/core';
import {
  W, GROUND_Y, DINO_X, BASE_SPEED, MAX_SPEED, DINO_H, DUCK_H, GRACE, NIGHT_SCORE,
  DinoState, Obstacle, newRun, stepDino, speedAt, jumpVelocity, nightAmount, rankFor,
} from './logic';
import { glass, glowText, vignette } from '../../../engine/fx';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';

const H = 720;

const RANGER: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-archer')!;
  return {
    ...base,
    id: 'dino-ranger',
    name: 'Kira',
    title: 'Dino Tamer Girl',
    weapon: 'none',
    colors: { ...base.colors, outfit: '#2f9e6a', outfit2: '#155a3a', accent: '#ffd166', hair: '#ff7a3d', hairHi: '#ffc48a' },
  };
})();

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

const DAY = {
  skyTop: [46, 84, 170] as RGB, skyMid: [244, 140, 112] as RGB, skyLow: [255, 206, 140] as RGB,
  far: [176, 96, 84] as RGB, mid: [150, 74, 68] as RGB, near: [116, 58, 62] as RGB,
  ground: [168, 96, 62] as RGB, groundTop: [255, 212, 150] as RGB, grain: [120, 66, 46] as RGB,
  dino: [92, 214, 122] as RGB, dinoDark: [34, 128, 78] as RGB, belly: [214, 250, 190] as RGB,
  cactus: [46, 158, 96] as RGB, cactusDark: [22, 102, 66] as RGB,
  ptero: [150, 92, 240] as RGB, pteroDark: [92, 52, 170] as RGB,
  cloud: [255, 236, 214] as RGB, star: [255, 255, 255] as RGB,
};
const NIGHT = {
  skyTop: [5, 8, 28] as RGB, skyMid: [14, 22, 64] as RGB, skyLow: [30, 42, 100] as RGB,
  far: [22, 30, 74] as RGB, mid: [16, 22, 58] as RGB, near: [11, 15, 42] as RGB,
  ground: [16, 22, 52] as RGB, groundTop: [74, 104, 176] as RGB, grain: [32, 44, 86] as RGB,
  dino: [80, 200, 150] as RGB, dinoDark: [24, 96, 82] as RGB, belly: [190, 240, 220] as RGB,
  cactus: [44, 128, 122] as RGB, cactusDark: [18, 74, 82] as RGB,
  ptero: [170, 130, 255] as RGB, pteroDark: [100, 70, 190] as RGB,
  cloud: [150, 170, 230] as RGB, star: [230, 240, 255] as RGB,
};
type Pal = typeof DAY;
function palette(n: number): Pal {
  const out = {} as Record<keyof Pal, RGB>;
  for (const k of Object.keys(DAY) as (keyof Pal)[]) out[k] = mix(DAY[k], NIGHT[k], n);
  return out as Pal;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('dino');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newRun(),
    best: store.get<number>('dino:best', 0),
    newBest: false,
    shake: 0,
    flash: 0,
    night: false,
    dustT: 0,
    prevPtr: false,
    overT: 0,
    coarse: typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
  };

  const playBtn: Rect = { x: W / 2 - 170, y: 504, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 250, y: 486, w: 230, h: 60 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 486, w: 230, h: 60 };
  const jumpBtn: Rect = { x: 34, y: 618, w: 240, h: 78 };
  const duckBtn: Rect = { x: W - 274, y: 618, w: 240, h: 78 };

  function start() {
    g.s = newRun();
    g.newBest = false;
    g.shake = 0;
    g.flash = 0;
    g.night = false;
    g.dustT = 0;
    g.overT = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(440, 0.09, 'triangle', 0.13);
    sfx.tone(660, 0.1, 'triangle', 0.13, undefined, 0.09);
  }

  function die() {
    g.phase = 'over';
    g.overT = 0;
    g.shake = 0.36;
    const sc = g.s.score;
    g.newBest = sc > g.best;
    if (g.newBest) {
      g.best = sc;
      store.set('dino:best', sc);
    }
    recordScore('dino', sc);
    parts.burst(DINO_X + 20, GROUND_Y - 24, 26, { colors: ['#ffd166', '#ff8f5c', '#fff'], speed: 300, size: 5, life: 0.7, grav: 700 });
    sfx.noise(0.3, 0.3, 240, 0.7);
    sfx.tone(392, 0.22, 'triangle', 0.2, 130);
  }

  const stop = runLoop((dt, t) => {
    const ptrJust = st.ptr.down && !g.prevPtr;
    const isCoarse = g.coarse;

    // ---------- control ----------
    if (g.phase === 'play') {
      if (st.pressed.has('p')) {
        g.phase = 'pause';
        sfx.tone(300, 0.06, 'sine', 0.1);
      } else {
        const kUp = st.keys.has(' ') || st.keys.has('ArrowUp') || st.keys.has('w');
        const kDown = st.keys.has('ArrowDown') || st.keys.has('s');
        const edgeKey = st.pressed.has(' ') || st.pressed.has('ArrowUp') || st.pressed.has('w');
        const onJumpBtn = isCoarse && inRect(jumpBtn, st.ptr.x, st.ptr.y);
        const onDuckBtn = isCoarse && inRect(duckBtn, st.ptr.x, st.ptr.y);
        const ptrJump = st.ptr.down && !onDuckBtn && (isCoarse ? onJumpBtn : true);
        const jump = edgeKey || (ptrJust && ptrJump);
        const hold = kUp || ptrJump;
        const duck = kDown || (isCoarse && st.ptr.down && onDuckBtn);
        const ev = stepDino(g.s, dt, { jump, hold, duck });
        if (ev.jumped) {
          sfx.tone(520, 0.11, 'triangle', 0.13, 820);
          parts.burst(DINO_X + 10, GROUND_Y - 4, 8, { colors: ['#ffe0b0', '#ffd166'], speed: 130, size: 4, life: 0.35, angle: Math.PI });
        }
        if (ev.landed) {
          sfx.noise(0.07, 0.1, 260, 0.6);
          g.shake = Math.max(g.shake, 0.06);
          parts.burst(DINO_X + 20, GROUND_Y - 2, 8, { colors: ['#ffe0b0', '#e8b07a'], speed: 120, size: 4, life: 0.3, angle: -Math.PI / 2, spread: 1.2 });
        }
        if (ev.passed > 0) sfx.tone(880, 0.05, 'triangle', 0.07);
        if (ev.died) die();
        // dust running
        if (g.s.alive && g.s.dino.onGround) {
          g.dustT -= dt;
          if (g.dustT <= 0) {
            g.dustT = 0.09;
            parts.burst(DINO_X - 2, GROUND_Y - 2, 1, { colors: ['#ffd9a8', '#f0b27a'], speed: 60, size: 3.5, life: 0.4, angle: Math.PI + 0.25, spread: 0.3 });
          }
        }
        // day/night switch
        const nightNow = nightAmount(g.s.score) >= 0.5;
        if (nightNow !== g.night) {
          g.night = nightNow;
          sfx.tone(nightNow ? 523 : 659, 0.2, 'sine', 0.1, nightNow ? 392 : 784);
        }
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ')) g.phase = 'play';
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'over') {
      g.overT += dt;
      if (st.pressed.has(' ') || st.pressed.has('r') || st.pressed.has('Enter')) start();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }
    if (g.phase === 'play' && st.pressed.has('Escape')) g.phase = 'menu';

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(playBtn, c.x, c.y)) start();
      } else if (g.phase === 'pause') {
        g.phase = 'play';
      } else if (g.phase === 'over') {
        if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
        else if (inRect(againBtn, c.x, c.y) || g.overT > 0.35) start();
      }
    }
    g.prevPtr = st.ptr.down;

    if (g.phase === 'over' && g.overT === 0) g.overT = 0.0001;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt);
    parts.update(dt);

    // ---------- draw ----------
    const s = g.s;
    const night = g.phase === 'menu' ? 0 : nightAmount(s.score);
    const pal = palette(night);
    ctx.save();
    if (g.shake > 0) {
      const k = g.shake / 0.36;
      ctx.translate((Math.random() - 0.5) * 16 * k, (Math.random() - 0.5) * 12 * k);
    }
    drawSky(night, pal, t);
    drawDunes(pal, s);
    drawGround(pal, s, t);

    // obstacle
    for (const o of s.obs) drawObstacle(o, pal, t);
    // dinosaur
    drawDino(s, pal, t);
    parts.draw(ctx, false);
    drawForeground(s, pal);

    ctx.restore();

    drawHud(pal, t, night);
    if (g.phase === 'menu') drawMenu(t);
    if (g.phase === 'pause') drawPause(t);
    if (g.phase === 'over') drawOver(t);
    vignette(ctx, W, H, 0.32);
    st.endFrame();
  });

  // ---------- background scene ----------
  function drawSky(night: number, pal: Pal, t: number) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y + 40);
    sky.addColorStop(0, css(pal.skyTop));
    sky.addColorStop(0.62, css(pal.skyMid));
    sky.addColorStop(1, css(pal.skyLow));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // night star
    if (night > 0.02) {
      let sd = 7;
      for (let i = 0; i < 70; i++) {
        sd = (sd * 1103515245 + 12345) & 0x7fffffff;
        const x = sd % W;
        sd = (sd * 1103515245 + 12345) & 0x7fffffff;
        const y = (sd % 360) - 20;
        sd = (sd * 1103515245 + 12345) & 0x7fffffff;
        const tw = 0.55 + 0.45 * Math.sin(t * 2 + i);
        ctx.fillStyle = css(pal.star, night * tw * 0.9);
        ctx.beginPath();
        ctx.arc(x, y, i % 7 === 0 ? 2.2 : 1.4, 0, TAU);
        ctx.fill();
      }
    }
    // sun/moon
    const cx = 1010, cy = 190 + night * -14;
    ctx.save();
    if (night < 0.5) {
      const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 190);
      glow.addColorStop(0, 'rgba(255,236,170,.85)');
      glow.addColorStop(0.45, 'rgba(255,190,120,.32)');
      glow.addColorStop(1, 'rgba(255,170,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 200, cy - 200, 400, 400);
      ctx.fillStyle = `rgba(255,238,180,${1 - night * 2})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, TAU);
      ctx.fill();
    }
    if (night > 0.02) {
      const a = night * 2 - 1;
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 140);
      glow.addColorStop(0, `rgba(200,220,255,${0.5 * clamp(a, 0, 1)})`);
      glow.addColorStop(1, 'rgba(160,190,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 160, cy - 160, 320, 320);
      ctx.fillStyle = `rgba(232,240,255,${clamp(a, 0, 1)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 50, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(170,186,226,${0.65 * clamp(a, 0, 1)})`;
      for (const [dx, dy, r] of [[-16, -8, 11], [12, 10, 8], [-4, 22, 6], [20, -18, 5]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    // floating clouds
    const cloudA = 0.5 - night * 0.3;
    for (let i = 0; i < 5; i++) {
      const speed = 10 + i * 4;
      const x = ((i * 310 + 120 - t * speed) % (W + 320) + W + 320) % (W + 320) - 160;
      const y = 84 + ((i * 53) % 150);
      const sc = 0.7 + (i % 3) * 0.25;
      ctx.fillStyle = css(pal.cloud, cloudA);
      for (const [dx, dy, r] of [[0, 0, 34], [34, -12, 42], [74, 2, 32], [36, 12, 30]]) {
        ctx.beginPath();
        ctx.arc(x + dx * sc, y + dy * sc, r * sc, 0, TAU);
        ctx.fill();
      }
    }
  }

  function ridge(baseY: number, amp: number, shift: number, seed: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y + 20);
    for (let x = -20; x <= W + 20; x += 20) {
      const u = (x + shift) * 0.004 + seed;
      const y = baseY - amp * (0.55 + 0.3 * Math.sin(u * 1.7) + 0.15 * Math.sin(u * 4.3 + 1.2));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 20, GROUND_Y + 20);
    ctx.closePath();
    ctx.fill();
  }

  function drawDunes(pal: Pal, s: DinoState) {
    const d = s.dist;
    ridge(GROUND_Y - 110, 150, d * 0.06, 1.3, css(pal.far, 0.75));
    ridge(GROUND_Y - 56, 120, d * 0.14, 4.1, css(pal.mid, 0.9));
    ridge(GROUND_Y - 18, 70, d * 0.3, 8.4, css(pal.near));
  }

  function drawGround(pal: Pal, s: DinoState, t: number) {
    ctx.fillStyle = css(pal.ground);
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    const gr = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gr.addColorStop(0, css(pal.ground, 0));
    gr.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = css(pal.groundTop);
    ctx.fillRect(0, GROUND_Y - 3, W, 5);
    // Sand lines follow speed
    const sp = s.speed;
    ctx.fillStyle = css(pal.grain, 0.7);
    for (let k = 0; k < 14; k++) {
      const span = 180;
      const x = ((k * span - ((s.dist * (0.75 + (k % 3) * 0.08)) % span)) + W + span) % (W + span) - 60;
      const y = GROUND_Y + 22 + ((k * 37) % 110);
      const w = 26 + ((k * 13) % 38);
      rr(ctx, x, y, w, 5, 3);
      ctx.fill();
    }
    // Small rocks fly backwards at high speed
    if (sp > 640) {
      ctx.fillStyle = css(pal.grain, 0.35);
      for (let k = 0; k < 6; k++) {
        const x = W - ((t * sp * (1.2 + k * 0.1) + k * 240) % (W + 200));
        const y = GROUND_Y - 10 - k * 14;
        ctx.fillRect(x, y, 46 + k * 10, 2);
      }
    }
  }

  // Foreground scene: grass and large rocks flash quickly in front to create 2.5D depth
  function drawForeground(s: DinoState, pal: Pal) {
    const scroll = s.dist * 1.45;
    const base = GROUND_Y + 66;
    ctx.save();
    ctx.globalAlpha = 0.82;
    for (let k = 0; k < 9; k++) {
      const step = 360;
      const x = W + 120 - (((k * step - scroll * 0.85) % (W + step * 2)) + (W + step * 2)) % (W + step * 2);
      const big = k % 3 === 0;
      const c1 = css(mix(pal.near, [6, 4, 14] as RGB, 0.55));
      const c2 = css(mix(pal.near, [0, 0, 6] as RGB, 0.72));
      if (big) {
        // large rock cluster
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.moveTo(x - 70, H + 10);
        ctx.lineTo(x - 56, base - 20);
        ctx.quadraticCurveTo(x - 30, base - 70, x + 8, base - 58);
        ctx.quadraticCurveTo(x + 48, base - 46, x + 70, base + 2);
        ctx.lineTo(x + 86, H + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.moveTo(x - 50, base - 8);
        ctx.quadraticCurveTo(x - 28, base - 56, x + 6, base - 48);
        ctx.quadraticCurveTo(x + 22, base - 38, x + 30, base - 10);
        ctx.closePath();
        ctx.fill();
      } else {
        // tall grass
        ctx.fillStyle = c2;
        for (let j = 0; j < 6; j++) {
          const bx = x - 40 + j * 16;
          const bh = 46 + ((j * 37 + k * 13) % 34);
          ctx.beginPath();
          ctx.moveTo(bx - 9, H + 10);
          ctx.quadraticCurveTo(bx - 6, base + 10, bx + (j % 2 ? 12 : -12), base + 14 - bh);
          ctx.quadraticCurveTo(bx + 8, base + 6, bx + 12, H + 10);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawObstacle(o: Obstacle, pal: Pal, t: number) {
    ctx.save();
    if (o.kind === 'cactus') {
      const body = css(pal.cactus), dark = css(pal.cactusDark), light = 'rgba(255,255,255,.22)';
      const trunk = (x: number, y: number, w: number, h: number) => {
        rr(ctx, x, y, w, h, w / 2);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = light;
        rr(ctx, x + w * 0.2, y + 8, w * 0.22, h - 18, w * 0.11);
        ctx.fill();
        // gai
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        for (let yy = y + 12; yy < y + h - 8; yy += 12) {
          ctx.beginPath();
          ctx.moveTo(x + w * 0.78, yy);
          ctx.lineTo(x + w * 0.78 + 5, yy - 3);
          ctx.moveTo(x + w * 0.28, yy + 5);
          ctx.lineTo(x + w * 0.28 - 5, yy + 2);
          ctx.stroke();
        }
      };
      if (o.variant === 0) trunk(o.x, o.y, o.w, o.h);
      else if (o.variant === 1) {
        trunk(o.x, o.y, o.w, o.h);
        // two arms
        const armY = o.y + o.h * 0.42;
        rr(ctx, o.x - 12, armY, 14, 10, 5);
        ctx.fillStyle = body;
        ctx.fill();
        rr(ctx, o.x - 12, armY - 18, 10, 24, 5);
        ctx.fill();
        rr(ctx, o.x + o.w - 2, armY + 6, 14, 10, 5);
        ctx.fill();
        rr(ctx, o.x + o.w + 2, armY - 8, 10, 20, 5);
        ctx.fill();
      } else {
        trunk(o.x, o.y + 18, 18, o.h - 18);
        trunk(o.x + 20, o.y, 24, o.h);
        trunk(o.x + 46, o.y + 12, 18, o.h - 12);
      }
    } else {
      // flying lizard
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      const flap = Math.sin(t * 16 + o.id) * 0.9;
      ctx.fillStyle = css(pal.ptero);
      ctx.strokeStyle = css(pal.pteroDark);
      ctx.lineWidth = 2;
      // wing
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 4);
      ctx.lineTo(cx - 34, cy - 26 - flap * 20);
      ctx.lineTo(cx - 12, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 4);
      ctx.lineTo(cx + 14, cy - 34 - flap * 22);
      ctx.lineTo(cx + 22, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // body + head + beak
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy, 20, 10, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx + 22, cy - 6, 10, 8, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 30, cy - 8);
      ctx.lineTo(cx + 46, cy - 2);
      ctx.lineTo(cx + 29, cy - 1);
      ctx.closePath();
      ctx.fillStyle = '#ffb347';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 2);
      ctx.lineTo(cx - 22, cy + 10);
      ctx.lineTo(cx - 4, cy + 8);
      ctx.closePath();
      ctx.fillStyle = css(pal.ptero);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + 25, cy - 9, 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#101018';
      ctx.beginPath();
      ctx.arc(cx + 26, cy - 9, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDino(s: DinoState, pal: Pal, t: number) {
    const d = s.dino;
    const body = css(pal.dino), dark = css(pal.dinoDark), belly = css(pal.belly);
    const dead = g.phase === 'over';
    ctx.save();
    ctx.translate(DINO_X, d.y);
    if (dead) ctx.rotate(-0.12);
    const speedFac = s.speed;
    const phase = t * (10 + speedFac * 0.014);

    // shadow cast on the ground
    const airK = clamp(1 - (GROUND_Y - d.y) / 180, 0.25, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.3 * airK})`;
    ctx.beginPath();
    ctx.ellipse(18, GROUND_Y - d.y + 4, 30 * airK, 7 * airK, 0, 0, TAU);
    ctx.fill();

    if (d.ducking && d.onGround) {
      // Crouching posture: long, low body
      ctx.fillStyle = body;
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3;
      // tail
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(-30, -10);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // close
      rr(ctx, -6, -DUCK_H + 2, 54, DUCK_H - 4, 13);
      ctx.fill();
      ctx.stroke();
      // head
      rr(ctx, 38, -DUCK_H + 2, 28, 20, 8);
      ctx.fill();
      ctx.stroke();
      // muzzle
      rr(ctx, 58, -DUCK_H + 10, 12, 10, 4);
      ctx.fill();
      // belly
      ctx.fillStyle = belly;
      rr(ctx, 2, -12, 40, 7, 3.5);
      ctx.fill();
      // dorsal spine
      ctx.fillStyle = dark;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(2 + i * 10, -DUCK_H + 2);
        ctx.lineTo(7 + i * 10, -DUCK_H - 5);
        ctx.lineTo(12 + i * 10, -DUCK_H + 2);
        ctx.closePath();
        ctx.fill();
      }
      // eye
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(56, -DUCK_H + 8, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#101018';
      ctx.beginPath();
      ctx.arc(57.5, -DUCK_H + 8, 2.6, 0, TAU);
      ctx.fill();
      // running legs
      const sw = d.onGround ? Math.sin(phase) : 0;
      ctx.fillStyle = dark;
      rr(ctx, 4 + sw * 8, -5, 12, 6, 3);
      ctx.fill();
      rr(ctx, 26 - sw * 8, -5, 12, 6, 3);
      ctx.fill();
    } else {
      ctx.fillStyle = body;
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      // tail
      ctx.beginPath();
      ctx.moveTo(4, -34);
      ctx.lineTo(-28, -24 + Math.sin(t * 9) * 2);
      ctx.lineTo(2, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // close
      rr(ctx, 0, -44, 34, 30, 12);
      ctx.fill();
      ctx.stroke();
      // neck + head
      rr(ctx, 22, -DINO_H + 2, 24, 22, 9);
      ctx.fill();
      ctx.stroke();
      // muzzle
      rr(ctx, 38, -DINO_H + 12, 16, 13, 5);
      ctx.fill();
      ctx.stroke();
      // belly
      ctx.fillStyle = belly;
      rr(ctx, 6, -26, 24, 9, 4.5);
      ctx.fill();
      // dorsal spine
      ctx.fillStyle = dark;
      for (let i = 0; i < 4; i++) {
        const px = 4 + i * 8;
        const py = -42 - i * 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 5, py - 8);
        ctx.lineTo(px + 10, py);
        ctx.closePath();
        ctx.fill();
      }
      // small arms
      rr(ctx, 30, -31, 11, 5, 2.5);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // eye
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(40, -DINO_H + 12, 6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#101018';
      ctx.beginPath();
      ctx.arc(42, -DINO_H + 12, 3, 0, TAU);
      ctx.fill();
      // eyebrow
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(34, -DINO_H + 4);
      ctx.lineTo(46, -DINO_H + 7);
      ctx.stroke();
      // foot
      ctx.fillStyle = dark;
      if (d.onGround) {
        const sw = s.alive ? Math.sin(phase) * 10 : 0;
        ctx.save();
        ctx.translate(10, -18);
        ctx.rotate(sw * 0.03);
        rr(ctx, -5, 0, 13, 20, 6);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(22, -18);
        ctx.rotate(-sw * 0.03);
        rr(ctx, -5, 0, 13, 20, 6);
        ctx.fill();
        ctx.restore();
      } else {
        // legs flex when flying
        rr(ctx, 6, -20, 14, 12, 5);
        ctx.fill();
        rr(ctx, 20, -18, 14, 11, 5);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  function plate(x: number, y: number, w: number, h: number) {
    ctx.save();
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(6,10,24,.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,255,.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(_pal: Pal, _t: number, _night: number) {
    const s = g.s;
    const score = String(s.score).padStart(4, '0');
    // top left: record + speed
    plate(22, 16, 300, 96);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Best  ${String(g.best).padStart(4, '0')}`, 40, 42);
    ctx.fillStyle = '#cfe0ff';
    ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Speed', 40, 76);
    // speed bar
    const p = clamp((s.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
    rr(ctx, 112, 68, 190, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill();
    const bar = ctx.createLinearGradient(112, 0, 302, 0);
    bar.addColorStop(0, '#3df5a0');
    bar.addColorStop(0.6, '#ffd166');
    bar.addColorStop(1, '#ff6a3d');
    ctx.fillStyle = bar;
    rr(ctx, 112, 68, Math.max(14, 190 * p), 14, 7);
    ctx.fill();
    // top right: point
    plate(W - 322, 16, 300, 96);
    drawAnimePortrait(ctx, RANGER, W - 282, 64, 60, {});
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fb0e8';
    ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('SCORE', W - 42, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 46px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(score, W - 40, 80);
    ctx.restore();

    if (g.phase === 'play') {
      // Key hint in the bottom middle (only shown at first)
      if (s.score < 30) {
        plate(W / 2 - 330, 16, 440, 46);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(g.coarse ? 'Tap left to jump · hold right to duck' : 'Space / ↑ jump (hold to jump higher) · ↓ duck', W / 2 - 110, 40);
        ctx.restore();
      }
      // touch button
      if (g.coarse) {
        touchBtn(jumpBtn, '▲  JUMP', st.ptr.down && inRect(jumpBtn, st.ptr.x, st.ptr.y), '#0f6fa8', '#2bb8ff');
        touchBtn(duckBtn, '▼  DUCK', st.ptr.down && inRect(duckBtn, st.ptr.x, st.ptr.y), '#a8431f', '#ff8a4c');
      }
    }
    if (g.phase === 'menu' || g.phase === 'over') {
      if (g.coarse) {
        touchBtn(jumpBtn, '▲  JUMP', false, '#0f6fa8', '#2bb8ff');
        touchBtn(duckBtn, '▼  DUCK', false, '#a8431f', '#ff8a4c');
      }
    }
  }

  function touchBtn(r: Rect, label: string, down: boolean, c1: string, c2: string) {
    ctx.save();
    rr(ctx, r.x, r.y, r.w, r.h, 20);
    const gr = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    ctx.globalAlpha = down ? 1 : 0.82;
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = `800 24px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
    ctx.restore();
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,20,.55)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, 320, 92, 640, 548, 26, {
      top: 'rgba(64,44,96,.92)', fill: 'rgba(14,12,36,.92)', bottom: 'rgba(6,6,18,.96)',
      border: 'rgba(255,180,120,.6)', glow: 'rgba(255,150,90,.3)', sheen: t, shadow: 46,
    });
    glowText(ctx, '🦖 DINO DASH', W / 2, 174, { size: 41, color: '#fff3d6', glow: '#ff9d4d', blur: 24 });
    drawAnimeChar(ctx, RANGER, 158, 618, 196, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, RANGER, W - 158, 612, 168, { pose: 'attack', facing: 'left', t: t + 0.5, cache: false });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8dcff';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('One button to jump, one to duck — the longer you run, the faster it gets!', W / 2, 220);

    const cards: [string, string, string, string][] = [
      ['▲', 'Jump', 'Space / ↑ / tap', '#2bb8ff'],
      ['▼', 'Duck', '↓ / hold right', '#ff8a4c'],
      ['🌙', 'Day → night', `Scene changes at ${NIGHT_SCORE} points`, '#b08cff'],
    ];
    cards.forEach(([icon, title, sub, col], i) => {
      const x = W / 2 - 270 + i * 188;
      rr(ctx, x, 262, 172, 124, 18);
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(icon, x + 86, 310);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(title, x + 86, 344);
      ctx.fillStyle = '#c9d4f5';
      ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(sub, x + 86, 370);
    });

    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Your best: ${g.best} points`, W / 2, 444);
    drawButton(ctx, playBtn, '▶  START RUNNING', { hover: inRect(playBtn, st.ptr.x, st.ptr.y), color: ['#c2521f', '#ff9a3d'], size: 24 });
    ctx.fillStyle = '#b9b3e0';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / Enter to start · P pause · Esc for menu', W / 2, 606);
    ctx.restore();
  }

  function drawPause(t: number) {
    ctx.fillStyle = 'rgba(3,6,16,.64)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 270, H / 2 - 128, 540, 256, 24, {
      top: 'rgba(56,46,110,.92)', fill: 'rgba(12,10,34,.94)', bottom: 'rgba(5,5,16,.97)',
      border: 'rgba(190,180,255,.6)', glow: 'rgba(120,110,255,.3)', sheen: t, shadow: 40,
    });
    glowText(ctx, '⏸ PAUSED', W / 2, H / 2 - 40, { size: 44, color: '#f2efff', glow: '#8f8cff', blur: 18 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d6d2f5';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Press P or Space to continue running · Esc for menu', W / 2, H / 2 + 16);
    ctx.fillStyle = '#a9b6e8';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Tip: hold jump longer to jump higher; duck in mid-air to fall faster.', W / 2, H / 2 + 54);
    ctx.restore();
  }

  function drawOver(t: number) {
    const s = g.s;
    const rk = rankFor(s.score);
    ctx.fillStyle = 'rgba(4,6,16,.6)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 320, 128, 640, 452, 26, {
      top: g.newBest ? 'rgba(90,62,20,.92)' : 'rgba(64,34,52,.92)',
      fill: 'rgba(14,10,24,.93)', bottom: 'rgba(6,4,12,.97)',
      border: g.newBest ? 'rgba(255,214,110,.75)' : 'rgba(255,150,150,.55)',
      glow: g.newBest ? 'rgba(255,200,90,.4)' : 'rgba(255,110,110,.28)', sheen: t, shadow: 44,
    });
    drawAnimeChar(ctx, RANGER, W - 140, 610, 160, { pose: g.newBest ? 'attack' : 'hurt', facing: 'left', t, cache: false });
    glowText(ctx, g.newBest ? '🏆 NEW RECORD!' : 'OOF! TRIPPED', W / 2, 196, {
      size: 46, color: g.newBest ? '#ffd166' : '#ffd6d6', glow: g.newBest ? '#ff9d2e' : '#ff6a6a', blur: 24,
    });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('★'.repeat(rk.stars) + '☆'.repeat(3 - rk.stars), W / 2, 252);
    ctx.fillStyle = '#fff3d6';
    ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${s.score} points`, W / 2, 322);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 21px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(rk.title, W / 2, 358);
    ctx.fillStyle = '#c7d2f0';
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Ran ${Math.round(s.dist / 10)} m · ${s.passed} obstacles · Top speed ${Math.round(s.speed)}`, W / 2, 396);
    ctx.fillStyle = g.newBest ? '#7dffb2' : '#a9b6e8';
    ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? `New best: ${g.best} points` : `🏆 Best: ${g.best} points`, W / 2, 432);
    drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#c2521f', '#ff9a3d'], size: 21 });
    drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#3b3f8f', '#5a63e8'], size: 21 });
    ctx.fillStyle = '#b0b6dd';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / R / tap to run again · Esc for menu', W / 2, 566);
    ctx.restore();
  }

  return () => { stop(); st.destroy(); };
}
