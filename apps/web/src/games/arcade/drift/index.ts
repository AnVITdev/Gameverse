// Drift Racing — 3-lap racing on a 2.5D circuit, drifting for points, tracking camera, minimap.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt, rand,
} from '../../../engine/core';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import {
  WORLD, TRACK_HALF, LAPS, CENTERLINE, CHECKPOINTS, CP_RADIUS, createRace, step, drainEvents, raceScore, DriftState,
} from './logic';

const W = 1280, H = 720;

const RACER: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'moba-assassin')!;
  return {
    ...base,
    id: 'drift-racer',
    name: 'Kaze',
    title: 'Drift Racer',
    weapon: 'fist',
    colors: { ...base.colors, outfit: '#d92b4b', outfit2: '#5a1024', accent: '#ffd166', hair: '#ffd166', hairHi: '#fff3c4' },
  };
})();

const PLAY_BTN: Rect = { x: W / 2 - 170, y: 486, w: 340, h: 66 };
const AGAIN_BTN: Rect = { x: W / 2 - 170, y: 470, w: 340, h: 60 };
const MENU_BTN: Rect = { x: W / 2 - 170, y: 542, w: 340, h: 48 };

let TRACK_BASE: HTMLCanvasElement | null = null;

/** Static world layer: grass, pond, trees, circuit, curbs, start line. Drawn once. */
function buildTrackBase(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d')!;

  // grass
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  g.addColorStop(0, '#3f8f52');
  g.addColorStop(0.5, '#35854a');
  g.addColorStop(1, '#2b7040');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // mowed stripes
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.045)';
    ctx.fillRect(i * 80, 0, 80, WORLD.h);
  }
  // grass speckle
  for (let i = 0; i < 900; i++) {
    const x = (i * 353) % WORLD.w;
    const y = (i * 197 + (i * i) % 71) % WORLD.h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,.06)' : 'rgba(0,40,10,.1)';
    ctx.fillRect(x, y, 10 + (i % 4) * 4, 1.5);
  }

  // infield pond with 2.5D bank
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(838, 528, 172, 108, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c9b98a';
  ctx.beginPath(); ctx.ellipse(800, 500, 168, 104, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2e7fb8';
  ctx.beginPath(); ctx.ellipse(800, 508, 150, 88, 0, 0, TAU); ctx.fill();
  const water = ctx.createLinearGradient(0, 420, 0, 600);
  water.addColorStop(0, 'rgba(140,220,255,.55)');
  water.addColorStop(1, 'rgba(20,70,140,.2)');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(800, 508, 150, 88, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(230,250,255,.45)';
  ctx.lineWidth = 3;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.ellipse(770 + k * 22, 500 + (k % 2) * 24, 40 - k * 5, 12 - k * 2, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // decorative trees & rocks around the circuit
  const deco: { x: number; y: number; k: 'tree' | 'rock' | 'tire' }[] = [
    { x: 130, y: 140, k: 'tree' }, { x: 210, y: 90, k: 'tree' }, { x: 1480, y: 140, k: 'tree' },
    { x: 1500, y: 860, k: 'tree' }, { x: 120, y: 870, k: 'tree' }, { x: 1590, y: 500, k: 'tree' },
    { x: 60, y: 470, k: 'tree' }, { x: 880, y: 70, k: 'tree' }, { x: 760, y: 930, k: 'tree' },
    { x: 380, y: 70, k: 'rock' }, { x: 1220, y: 930, k: 'rock' }, { x: 1540, y: 640, k: 'rock' },
    { x: 1250, y: 80, k: 'rock' }, { x: 330, y: 940, k: 'rock' },
    { x: 520, y: 500, k: 'tire' }, { x: 1080, y: 500, k: 'tire' },
  ];
  const drawTree = (x: number, y: number) => {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(x + 12, y + 10, 34, 13, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 6, y - 8, 12, 22);
    const leaf = ctx.createRadialGradient(x - 12, y - 34, 6, x, y - 22, 42);
    leaf.addColorStop(0, '#8fe08a');
    leaf.addColorStop(0.55, '#3fa653');
    leaf.addColorStop(1, '#1f6a34');
    ctx.fillStyle = leaf;
    ctx.beginPath(); ctx.arc(x, y - 26, 34, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 22, y - 12, 22, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 22, y - 14, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.arc(x - 12, y - 38, 13, 0, TAU); ctx.fill();
  };
  const drawRock = (x: number, y: number) => {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 8, 26, 10, 0.2, 0, TAU); ctx.fill();
    const rg = ctx.createLinearGradient(x - 20, y - 20, x + 22, y + 8);
    rg.addColorStop(0, '#a9a6c2');
    rg.addColorStop(1, '#4c4868');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x - 22, y + 4); ctx.lineTo(x - 16, y - 16); ctx.lineTo(x - 2, y - 26);
    ctx.lineTo(x + 16, y - 18); ctx.lineTo(x + 24, y + 2); ctx.lineTo(x + 8, y + 10); ctx.lineTo(x - 10, y + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    ctx.beginPath(); ctx.moveTo(x - 16, y - 16); ctx.lineTo(x - 2, y - 26); ctx.lineTo(x + 6, y - 18); ctx.lineTo(x - 8, y - 12); ctx.closePath(); ctx.fill();
  };
  const drawTire = (x: number, y: number, col: string) => {
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 4, 14, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1c1d24';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.arc(x - 4, y - 4, 3.5, 0, TAU); ctx.fill();
  };
  deco.sort((a, b) => a.y - b.y);
  for (const d of deco) {
    if (d.k === 'tree') drawTree(d.x, d.y);
    else if (d.k === 'rock') drawRock(d.x, d.y);
    else drawTire(d.x, d.y, d.x < 800 ? '#d92b4b' : '#2f6bff');
  }

  // circuit path
  const path = new Path2D();
  CENTERLINE.forEach((p, i) => {
    if (i === 0) path.moveTo(p.x, p.y); else path.lineTo(p.x, p.y);
  });
  path.closePath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // dirt shoulder
  ctx.strokeStyle = '#7a6a44';
  ctx.lineWidth = TRACK_HALF * 2 + 36;
  ctx.stroke(path);
  // curbs (red/white alternating)
  ctx.strokeStyle = '#e0403f';
  ctx.lineWidth = TRACK_HALF * 2 + 26;
  ctx.stroke(path);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#f6f2e8';
  ctx.lineWidth = TRACK_HALF * 2 + 26;
  ctx.setLineDash([34, 34]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  // asphalt
  ctx.strokeStyle = '#353a46';
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke(path);
  ctx.strokeStyle = '#3d4350';
  ctx.lineWidth = TRACK_HALF * 2 - 14;
  ctx.stroke(path);
  // asphalt specks
  for (let i = 0; i < 1400; i++) {
    const p = CENTERLINE[(i * 7) % CENTERLINE.length];
    const ox = (((i * 131) % 120) - 60) * 1.1;
    const oy = (((i * 71) % 120) - 60) * 1.1;
    if (Math.hypot(ox, oy) > TRACK_HALF - 6) continue;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.14)';
    ctx.fillRect(p.x + ox, p.y + oy, 3, 3);
  }
  // dashed centerline
  ctx.strokeStyle = 'rgba(255,255,255,.28)';
  ctx.lineWidth = 4;
  ctx.setLineDash([30, 34]);
  ctx.stroke(path);
  ctx.setLineDash([]);

  // start / finish checkered strip at checkpoint 0
  const a = CENTERLINE[0];
  const b = CENTERLINE[1];
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  const cols = 8, rows2 = 3;
  const cw = 12, chh = (TRACK_HALF * 2) / cols;
  for (let r = 0; r < rows2; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f6f2e8' : '#181a20';
      ctx.fillRect(-rows2 * cw / 2 + r * cw, -TRACK_HALF + col * chh, cw, chh);
    }
  }
  ctx.restore();
  return c;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('drift');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.64, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 0.92, x: CENTERLINE[0].x, y: CENTERLINE[0].y, followDamping: 4.5, lookAheadTime: 0.24, lookAheadMax: 150 });

  type Phase = 'menu' | 'play' | 'done';
  const g = {
    phase: 'menu' as Phase,
    race: null as DriftState | null,
    best: store.get<number>('drift:best', 0),
    skid: [] as { x1: number; y1: number; x2: number; y2: number; a: number }[],
    smokeT: 0,
    driftPop: 0,
    banner: '',
    bannerT: 0,
    flash: 0,
    steerVis: 0,
  };

  function startRace() {
    g.race = createRace();
    g.skid = [];
    g.smokeT = 0;
    g.driftPop = 0;
    g.banner = 'ROUND 1 / ' + LAPS;
    g.bannerT = 1.6;
    g.flash = 0.7;
    g.phase = 'play';
    cam.x = CENTERLINE[0].x;
    cam.y = CENTERLINE[0].y;
    cam.zoom = 0.92;
    sfx.unlock();
    sfx.tone(180, 0.3, 'sawtooth', 0.16, 420);
  }

  function finishRace(s: DriftState) {
    g.phase = 'done';
    const score = raceScore(s);
    recordScore('drift', score);
    if (score > g.best) {
      g.best = score;
      store.set('drift:best', g.best);
    }
    sfx.tone(523, 0.14, 'triangle', 0.18);
    sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
    sfx.tone(784, 0.3, 'triangle', 0.18, undefined, 0.24);
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    g.bannerT = Math.max(0, g.bannerT - dt);
    g.flash = Math.max(0, g.flash - dt * 2.4);
    g.driftPop = Math.max(0, g.driftPop - dt * 2);
    parts.update(dt);

    const s = g.race;
    if (g.phase === 'play' && s) {
      let throttle = 0, steer = 0;
      if (st.keys.has('w') || st.keys.has('ArrowUp')) throttle += 1;
      if (st.keys.has('s') || st.keys.has('ArrowDown')) throttle -= 1;
      if (st.keys.has('a') || st.keys.has('ArrowLeft')) steer -= 1;
      if (st.keys.has('d') || st.keys.has('ArrowRight')) steer += 1;
      const hand = st.keys.has(' ') || st.keys.has('Shift');
      const prevX = s.car.x, prevY = s.car.y;
      step(s, dt, { throttle, steer, handbrake: hand });
      g.steerVis += (steer * 0.45 - g.steerVis) * Math.min(1, dt * 10);

      // skid marks + drift smoke while sliding
      const sliding = Math.abs(s.car.lateral) > 55 && s.car.speed > 110;
      if (sliding) {
        g.skid.push({ x1: prevX, y1: prevY, x2: s.car.x, y2: s.car.y, a: 0.5 });
        if (g.skid.length > 420) g.skid.shift();
        g.smokeT -= dt;
        if (g.smokeT <= 0) {
          g.smokeT = 0.035;
          const back = -20;
          parts.burst(
            s.car.x + Math.cos(s.car.angle) * back + rand(-10, 10),
            s.car.y + Math.sin(s.car.angle) * back + rand(-10, 10),
            2,
            { colors: ['#e8ecf5', '#c9d2e0'], speed: 46, size: 10, life: 0.55, drag: 2.4 },
          );
        }
      }

      for (const ev of drainEvents(s)) {
        if (ev === 'drift') {
          g.driftPop = 1;
          sfx.noise(0.05, 0.05, 1400, 1.5);
        } else if (ev === 'banked') {
          sfx.tone(700 + s.driftCombo * 60, 0.12, 'triangle', 0.14, 980);
        } else if (ev === 'turbo') {
          g.flash = Math.max(g.flash, 0.55);
          cam.shake(0.2);
          sfx.tone(880, 0.12, 'triangle', 0.14, 1320);
          sfx.noise(0.16, 0.08, 2400, 1.4);
        } else if (ev === 'driftLost') {
          sfx.tone(180, 0.14, 'sawtooth', 0.12, 90);
        } else if (ev === 'lap') {
          cam.shake(0.35);
          g.flash = 0.8;
          g.banner = s.lap >= LAPS ? 'COMPLETE!' : `ROUND ${s.lap + 1} / ${LAPS}`;
          g.bannerT = 1.6;
          sfx.tone(660, 0.12, 'triangle', 0.16);
          sfx.tone(880, 0.2, 'triangle', 0.16, undefined, 0.1);
        } else if (ev === 'finish') {
          finishRace(s);
        } else if (ev === 'checkpoint') {
          cam.shake(0.05);
        }
      }

      if (s.phase !== 'done') {
        cam.follow(s.car.x, s.car.y, s.car.vx, s.car.vy, dt);
        const speedRatio = clamp(s.car.speed / 470, 0, 1);
        cam.zoomTo(0.92 + speedRatio * 0.1 + (sliding ? 0.05 : 0), dt);
        // keep the view inside the world so no void shows at the borders
        const hv = W / 2 / cam.zoom, hh = H / 2 / cam.zoom;
        cam.x = clamp(cam.x, hv, WORLD.w - hv);
        cam.y = clamp(cam.y, hh, WORLD.h - hh);
      }
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu' && inRect(PLAY_BTN, c.x, c.y)) startRace();
      else if (g.phase === 'done') {
        if (inRect(AGAIN_BTN, c.x, c.y)) startRace();
        else if (inRect(MENU_BTN, c.x, c.y)) g.phase = 'menu';
      }
    }

    // ---------- draw ----------
    drawBackdrop(ctx, t);
    motes(ctx, W, H, t, { colors: ['#ffd166', '#9fe8ff', '#ff8a8a'], n: 30, seed: 12, rise: 10 });

    if (g.phase === 'menu') {
      drawMenu(ctx, t, st.ptr.x, st.ptr.y);
    } else if (s) {
      ctx.save();
      ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
      ctx.rotate(cam.roll);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      if (!TRACK_BASE) TRACK_BASE = buildTrackBase();
      ctx.drawImage(TRACK_BASE, 0, 0);
      drawSkid(ctx, g.skid);
      drawCheckpoint(ctx, s, t);
      drawCar(ctx, s.car, g.steerVis, t);
      parts.draw(ctx);
      ctx.restore();
      drawHud(ctx, t, s, g.best);
      drawMinimap(ctx, t, s);
      if (g.bannerT > 0) drawBanner(ctx, g.banner, g.bannerT);
      if (g.driftPop > 0 && s.drift > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(g.driftPop, 0, 1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        glowText(ctx, `DRIFT +${Math.round(s.drift)}`, W / 2, 170, { size: 44 + g.driftPop * 10, color: '#ffe27a', glow: '#ff8a2a', blur: 22 });
        ctx.fillStyle = '#fff';
        ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Combo x${s.driftCombo}`, W / 2, 210);
        ctx.restore();
      }
      if (g.phase === 'done') drawDone(ctx, t, s, st.ptr.x, st.ptr.y);
    }
    vignette(ctx, W, H, 0.44);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, { bloom: 0.4 + g.flash * 0.25, chroma: 0.2, flash: g.flash * 0.08, glitch: 0 });
    st.endFrame();
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}

function drawBackdrop(ctx: Ctx, t: number) {
  void t;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c1a12');
  bg.addColorStop(1, '#07100b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
}

function drawSkid(ctx: Ctx, skid: { x1: number; y1: number; x2: number; y2: number; a: number }[]) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(16,16,20,.55)';
  ctx.lineWidth = 8;
  for (const k of skid) {
    const dx = k.x2 - k.x1, dy = k.y2 - k.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 11, ny = (dx / len) * 11;
    ctx.globalAlpha = k.a;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(k.x1 + nx * sgn, k.y1 + ny * sgn);
      ctx.lineTo(k.x2 + nx * sgn, k.y2 + ny * sgn);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCheckpoint(ctx: Ctx, s: DriftState, t: number) {
  const cp = CHECKPOINTS[s.cp % CHECKPOINTS.length];
  ctx.save();
  ctx.globalAlpha = 0.4 + 0.25 * Math.sin(t * 4);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(cp.x, cp.y, CP_RADIUS, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(cp.x, cp.y - 22);
  ctx.lineTo(cp.x - 14, cp.y - 44);
  ctx.lineTo(cp.x + 14, cp.y - 44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCar(ctx: Ctx, car: { x: number; y: number; angle: number; speed: number; lateral: number; driftT: number }, steer: number, t: number) {
  const { x, y, angle } = car;
  const L = 64, Wc = 34;
  ctx.save();
  // cast shadow (sun top-left)
  ctx.translate(x + 9, y + 11);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  rr(ctx, -L / 2, -Wc / 2, L, Wc, 11);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // wheels
  ctx.fillStyle = '#14151b';
  for (const [wx, wy, wr] of [[-20, -Wc / 2 - 2, 0], [-20, Wc / 2 + 2, 0], [19, -Wc / 2 - 2, steer], [19, Wc / 2 + 2, steer]] as const) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wr);
    rr(ctx, -10, -5, 20, 10, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    rr(ctx, -6, -4, 6, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#14151b';
    ctx.restore();
  }

  // body 2.5D: dark side skirt then top body
  ctx.fillStyle = '#6e1224';
  rr(ctx, -L / 2 + 1, -Wc / 2 + 4, L - 2, Wc, 11);
  ctx.fill();
  const body = ctx.createLinearGradient(0, -Wc / 2, 0, Wc / 2);
  body.addColorStop(0, '#ff6b7f');
  body.addColorStop(0.35, '#e02a48');
  body.addColorStop(0.75, '#b01632');
  body.addColorStop(1, '#7a0d22');
  ctx.fillStyle = body;
  rr(ctx, -L / 2, -Wc / 2, L, Wc - 5, 11);
  ctx.fill();
  // racing stripe
  ctx.fillStyle = 'rgba(255,220,120,.9)';
  ctx.fillRect(-L / 2 + 6, -3, L - 12, 6);
  // windshield + rear glass
  ctx.fillStyle = '#16243c';
  rr(ctx, 4, -Wc / 2 + 5, 15, Wc - 15, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,.45)';
  rr(ctx, 6, -Wc / 2 + 7, 6, Wc - 19, 3);
  ctx.fill();
  ctx.fillStyle = '#16243c';
  rr(ctx, -20, -Wc / 2 + 6, 11, Wc - 17, 4);
  ctx.fill();
  // roof
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  rr(ctx, -8, -Wc / 2 + 6, 11, Wc - 17, 3);
  ctx.fill();
  // spoiler
  ctx.fillStyle = '#2a2c36';
  rr(ctx, -L / 2 - 3, -Wc / 2 + 3, 7, Wc - 11, 3);
  ctx.fill();
  // headlights
  ctx.fillStyle = 'rgba(255,250,200,.95)';
  rr(ctx, L / 2 - 5, -Wc / 2 + 5, 5, 8, 2);
  ctx.fill();
  rr(ctx, L / 2 - 5, Wc / 2 - 18, 5, 8, 2);
  ctx.fill();
  // tail lights
  ctx.fillStyle = '#ff3b4a';
  rr(ctx, -L / 2 + 1, -Wc / 2 + 6, 4, 7, 2);
  ctx.fill();
  // shine highlight
  const sh = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.5, 'rgba(255,255,255,.22)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh;
  rr(ctx, -L / 2 + 4, -Wc / 2 + 3, L - 8, 6, 3);
  ctx.fill();
  ctx.restore();

  // speed lines behind when fast or drifting
  if (car.speed > 320 || Math.abs(car.lateral) > 55) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const off = Math.sin(t * 20 + i * 1.9) * 10;
      const bx = x - Math.cos(angle) * (L * 0.6 + i * 16);
      const by = y - Math.sin(angle) * (L * 0.6 + i * 16);
      ctx.beginPath();
      ctx.moveTo(bx, by + off);
      ctx.lineTo(bx - Math.cos(angle) * 22, by + off - Math.sin(angle) * 22);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------- UI ----------

function drawMenu(ctx: Ctx, t: number, px: number, py: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,8,.42)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 420, 62, 840, 596, 28, {
    top: 'rgba(120,26,40,.9)', fill: 'rgba(20,10,14,.9)', bottom: 'rgba(8,5,8,.96)',
    border: 'rgba(255,150,120,.5)', glow: 'rgba(255,90,70,.28)', sheen: t, shadow: 46,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, 110, 0, 178);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.5, '#ffe27a');
  tg.addColorStop(1, '#ff8a3d');
  ctx.save();
  ctx.shadowColor = 'rgba(255,150,60,.85)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = tg;
  ctx.font = `900 58px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('🏎️ DRIFT RACING', W / 2, 162);
  ctx.restore();
  ctx.fillStyle = '#ffc9b0';
  ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('DRIFT CIRCUIT · 3 LAPS', W / 2, 200);
  ctx.fillStyle = '#f0d6c9';
  ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('W / ↑ gas · S / ↓ brake · A D / ← → steer · SPACE or SHIFT handbrake to drift', W / 2, 240);
  ctx.fillStyle = '#c9a99e';
  ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Run the lap through the yellow rings in order · Longer drifts raise the combo · Grass slows you down', W / 2, 266);

  // car showcase
  ctx.save();
  ctx.translate(W / 2, 398);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(10, 34, 130, 26, 0, 0, TAU); ctx.fill();
  ctx.scale(1.9, 1.9);
  drawCar(ctx, { x: 0, y: 0, angle: -0.18, speed: 0, lateral: 0, driftT: 0 }, 0.2, t);
  ctx.restore();
  drawAnimeChar(ctx, RACER, W / 2 - 290, 470, 150, { pose: 'idle', facing: 'right', t, cache: false });

  drawButton(ctx, PLAY_BTN, '▶  Start', { hover: inRect(PLAY_BTN, px, py), size: 25, color: ['#c21e3e', '#ff4d6a'] });
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Your best: ${fmt(store.get<number>('drift:best', 0))} points`, W / 2, 610);
  ctx.restore();
}

function drawHud(ctx: Ctx, t: number, s: DriftState, best: number) {
  // lap + time
  glass(ctx, 20, 14, 300, 76, 18, { sheen: t * 0.3 });
  drawAnimePortrait(ctx, RACER, 56, 52, 48, {});
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 20px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`ROUND ${Math.min(LAPS, s.lap + 1)} / ${LAPS}`, 88, 42);
  const mm = Math.floor(s.lapTime / 60), ss = Math.floor(s.lapTime % 60);
  const ms = Math.floor((s.lapTime % 1) * 100);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}.${String(ms).padStart(2, '0')}`, 88, 64);
  ctx.fillStyle = '#b9c4e8';
  ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Total ${s.time.toFixed(1)}s · Best ${fmt(best)}`, 88, 82);

  // drift score panel (kept clear of the top-right corner buttons)
  glass(ctx, W - 440, 14, 300, 76, 18, { sheen: t * 0.3 });
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(Math.round(s.driftBanked + s.drift))}`, W - 158, 46);
  ctx.fillStyle = '#b9c4e8';
  ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(s.drift > 0 ? `DRIFT x${s.driftCombo} · scoring` : 'DRIFT SCORE', W - 158, 68);
  ctx.fillStyle = s.boost > 0 ? '#ffb020' : `rgba(255,209,102,${s.drift > 0 ? 0.9 : 0.35})`;
  ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(s.boost > 0 ? `🔥 TURBO ${s.boost.toFixed(1)}s · ${Math.round(Math.max(0, s.car.speed))} km/h` : `Speed ${Math.round(Math.max(0, s.car.speed))} km/h · drifting charges turbo`, W - 158, 82);

  // speed arc bottom-left
  glass(ctx, 20, H - 96, 200, 80, 18, { sheen: t * 0.3 });
  const ratio = clamp(s.car.speed / 620, 0, 1);
  ctx.save();
  ctx.translate(120, H - 16);
  ctx.strokeStyle = 'rgba(255,255,255,.15)';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI, TAU); ctx.stroke();
  const arc = ctx.createLinearGradient(-62, 0, 62, 0);
  arc.addColorStop(0, '#6fd3ff');
  arc.addColorStop(0.6, '#ffd166');
  arc.addColorStop(1, '#ff4d6a');
  ctx.strokeStyle = arc;
  ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI, Math.PI + Math.PI * ratio); ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(String(Math.round(Math.max(0, s.car.speed))), 120, H - 30);
  ctx.fillStyle = '#b9c4e8';
  ctx.font = `700 11px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('KM/H', 120, H - 16);
}

function drawMinimap(ctx: Ctx, t: number, s: DriftState) {
  // bottom-right rounded panel: circuit shape + car dot + next checkpoint
  const mx = W - 214, my = H - 174, mw = 194, mh = 158;
  glass(ctx, mx, my, mw, mh, 16, { sheen: t * 0.3 });
  const pad = 14;
  const sx = (mw - pad * 2) / WORLD.w;
  const sy = (mh - pad * 2) / WORLD.h;
  const sc = Math.min(sx, sy);
  const ox = mx + pad + ((mw - pad * 2) - WORLD.w * sc) / 2;
  const oy = my + pad + ((mh - pad * 2) - WORLD.h * sc) / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 8 * sc + 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => {
    const px = ox + p.x * sc, py = oy + p.y * sc;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#3d4350';
  ctx.lineWidth = 8 * sc;
  ctx.stroke();
  // checkpoints
  CHECKPOINTS.forEach((p, i) => {
    ctx.fillStyle = i === s.cp % CHECKPOINTS.length ? '#ffd166' : 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.arc(ox + p.x * sc, oy + p.y * sc, i === s.cp % CHECKPOINTS.length ? 4 : 2, 0, TAU);
    ctx.fill();
  });
  // car
  ctx.fillStyle = '#ff4d6a';
  ctx.beginPath();
  ctx.arc(ox + s.car.x * sc, oy + s.car.y * sc, 4.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawBanner(ctx: Ctx, text: string, tt: number) {
  ctx.save();
  ctx.globalAlpha = clamp(tt / 0.35, 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glowText(ctx, text, W / 2, 250, { size: 62, color: '#ffffff', glow: '#ffb020', blur: 26 });
  ctx.restore();
}

function drawDone(ctx: Ctx, t: number, s: DriftState, px: number, py: number) {
  void t;
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,6,.64)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 330, 150, 660, 460, 28, {
    top: 'rgba(84,62,24,.92)', fill: 'rgba(14,12,14,.92)', bottom: 'rgba(6,6,8,.96)',
    border: 'rgba(255,210,100,.7)', glow: 'rgba(255,190,80,.32)', shadow: 40,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  glowText(ctx, '🏁 FINISH!', W / 2, 222, { size: 52, color: '#ffd166', glow: '#ffb020', blur: 26 });
  drawAnimePortrait(ctx, RACER, W / 2 - 250, 300, 86, {});
  drawAnimeChar(ctx, RACER, W / 2 + 250, 344, 118, { pose: 'attack', facing: 'left', t: 0, cache: false });
  ctx.fillStyle = '#fff';
  ctx.font = `900 46px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(raceScore(s))} points`, W / 2, 300);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
  const mm = Math.floor(s.time / 60), ss = (s.time % 60).toFixed(1);
  ctx.fillText(`Total time ${mm}:${ss.padStart(4, '0')}  ·  Best lap ${s.bestLap.toFixed(1)}s`, W / 2, 340);
  ctx.fillStyle = '#c9b99a';
  ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Drift score ${fmt(Math.round(s.driftBanked + s.drift))}`, W / 2, 372);
  drawButton(ctx, AGAIN_BTN, '🔄  Race again', { hover: inRect(AGAIN_BTN, px, py), size: 21, color: ['#c21e3e', '#ff4d6a'] });
  drawButton(ctx, MENU_BTN, '🏠  Main menu', { hover: inRect(MENU_BTN, px, py), size: 17, color: ['#3a4160', '#565f86'] });
  ctx.restore();
}
