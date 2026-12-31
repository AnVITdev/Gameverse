// GTA6: Neon City — Canvas UI, 2.5D/3D third-person perspective: camera rotates with vehicle, 3D blocky buildings,
// vehicle/person/tree with height, minimap + HUD money/wanted stars/missions.
import {
  Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../../engine/core';
import {
  CITY, CELL, GRID, ROAD_LINES, ROAD_HALF, BUILDINGS, MAX_WANTED, MISSION_REWARD,
  PLAYER_HP, DAY_LEN, PED_R, COP_R, CAR_R,
  newCity, stepCity, nightFactor, driftAmount, carSpeed, onRoad,
  CityState, StepIn, StepEvents,
} from './logic';
import { glass, glowText, vignette, glow } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import {
  type Cam, type FloatTxt, proj, screenToWorld, buildGround, drawScene, orbitCam, rainFactor,
} from './render';

// Area name (3×3 areas on 3000m map) — display banner when entering a new area
const DISTRICT_NAMES = [
  'NEON HARBOR', 'OLD TOWN', 'EAST DISTRICT',
  'CENTRAL PARK', 'DOWNTOWN', 'COMMERCIAL DISTRICT',
  'WEST SIDE', 'KHU GARA', 'NEON BEACH',
];
function districtAt(x: number, y: number): number {
  const d = CITY / 3;
  const ix = Math.max(0, Math.min(2, Math.floor(x / d)));
  const iy = Math.max(0, Math.min(2, Math.floor(y / d)));
  return iy * 3 + ix;
}

const W = 1280, H = 720;
const BEST_KEY = 'gta6:best';

const startBtn: Rect = { x: W / 2 - 170, y: 578, w: 340, h: 62 };
const againBtn: Rect = { x: W / 2 - 250, y: 548, w: 230, h: 60 };
const menuBtn: Rect = { x: W / 2 + 20, y: 548, w: 230, h: 60 };

// touch button (draw on canvas)
const BTN_U: Rect = { x: 84, y: 548, w: 68, h: 46 };
const BTN_L: Rect = { x: 34, y: 598, w: 68, h: 46 };
const BTN_R: Rect = { x: 134, y: 598, w: 68, h: 46 };
const BTN_D: Rect = { x: 84, y: 648, w: 68, h: 46 };
const BTN_F: Rect = { x: W - 158, y: H - 168, w: 116, h: 116 };
const BTN_J: Rect = { x: W - 270, y: H - 96, w: 68, h: 68 };
const BTN_HB: Rect = { x: W - 270, y: H - 176, w: 68, h: 68 };
const BTN_CAM: Rect = { x: W - 158, y: 246, w: 68, h: 56 };
const TOUCH_BTNS: { r: Rect; icon: string }[] = [
  { r: BTN_U, icon: '▲' }, { r: BTN_L, icon: '◀' }, { r: BTN_R, icon: '▶' }, { r: BTN_D, icon: '▼' },
  { r: BTN_F, icon: '🚗' }, { r: BTN_J, icon: '🔫' }, { r: BTN_HB, icon: '🅿' }, { r: BTN_CAM, icon: '🎥' },
];

/** Rotation angles: change with C key (or button 🎥 on touch screen). */ 
interface CamMode {
  name: string; icon: string;
  sDrive: number; sFoot: number;
  gyDrive: number; gyFoot: number;
  biasDrive: number; biasFoot: number;
  yawLag: number;
  /** Vertical axis compression coefficient: small = low viewing angle at eye level; 0.62 = old angle. */ 
  ky: number;
}
const CAM_MODES: CamMode[] = [
  { name: 'DOWNTOWN', icon: '🏙️', sDrive: 1.35, sFoot: 1.7, gyDrive: H * 0.70, gyFoot: H * 0.68, biasDrive: 80, biasFoot: 30, yawLag: 4.2, ky: 0.15 },
  { name: 'THIRD PERSON', icon: '🎥', sDrive: 0.92, sFoot: 1.12, gyDrive: H * 0.62, gyFoot: H * 0.58, biasDrive: 130, biasFoot: 56, yawLag: 4.2, ky: 0.62 },
  { name: 'TANK ROOF', icon: '🏎️', sDrive: 1.42, sFoot: 1.46, gyDrive: H * 0.67, gyFoot: H * 0.63, biasDrive: 40, biasFoot: 26, yawLag: 6.5, ky: 0.62 },
  { name: 'CINEMATIC', icon: '🎬', sDrive: 0.76, sFoot: 0.84, gyDrive: H * 0.54, gyFoot: H * 0.52, biasDrive: 200, biasFoot: 86, yawLag: 1.5, ky: 0.62 },
  { name: 'WIDE', icon: '🌆', sDrive: 0.60, sFoot: 0.68, gyDrive: H * 0.56, gyFoot: H * 0.54, biasDrive: 170, biasFoot: 74, yawLag: 2.8, ky: 0.62 },
];

type Phase = 'menu' | 'play' | 'pause' | 'over';

function money(n: number): string {
  return '$' + Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('gta6');
  const st = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  // Exclusive WebGL post-production for GTA6: blooms stronger at night, brighter neon colors
  const gfx = postFX(st, { bloom: 0.4, thr: 0.66, chroma: 0.22, scan: 0.012, grain: 0.035, vig: 0.16, sat: 1.1, con: 1.04 });
  const touch = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  let groundCache: HTMLCanvasElement | null = null;

  const g = {
    phase: 'menu' as Phase,
    s: newCity() as CityState,
    best: store.get<number>(BEST_KEY, 0),
    cam: { x: 340, y: 250, yaw: 0, s: 1.2, gy: H * 0.56, ky: 0.30 } as Cam,
    camMode: 0,
    dist: -1,
    floats: [] as FloatTxt[],
    shake: 0, hitStop: 0, heartT: 0, endT: 0, banner: '', bannerT: 0, sirenT: 0, beepT: 0, menuT: 0,
    newBest: false, score: 0,
  };

  function float(x: number, y: number, text: string, color: string, size = 20) {
    g.floats.push({ x, y, text, color, size, t: 0, life: 1.1 });
  }

  /** The camera is placed in front of the character in the direction of view, with a delay in looking before running quickly. */ 
  function camTarget(): { x: number; y: number; s: number; gy: number; ky: number } {
    const s = g.s;
    const m = CAM_MODES[g.camMode];
    const driving = s.car.occupied && !s.car.dead;
    const px = driving ? s.car.x : s.player.x;
    const py = driving ? s.car.y : s.player.y;
    const bias = driving ? m.biasDrive + carSpeed(s.car) * 0.1 : m.biasFoot;
    return {
      x: clamp(px + Math.cos(g.cam.yaw) * bias, 40, CITY - 40),
      y: clamp(py + Math.sin(g.cam.yaw) * bias, 40, CITY - 40),
      s: driving ? m.sDrive : m.sFoot,
      gy: driving ? m.gyDrive : m.gyFoot,
      ky: m.ky,
    };
  }

  function snapCam() {
    const t = camTarget();
    g.cam.x = t.x; g.cam.y = t.y; g.cam.s = t.s; g.cam.gy = t.gy; g.cam.ky = t.ky;
  }

  function startNew() {
    g.s = newCity();
    g.floats.length = 0;
    g.shake = 0; g.endT = 0; g.newBest = false;
    g.banner = '🌆 NEON CITY — TAKE YOUR FIRST JOB!';
    g.bannerT = 2.4;
    g.cam.yaw = 0;
    g.dist = -1;
    snapCam();
    g.phase = 'play';
    sfx.unlock();
    [392, 523, 659].forEach((n, i) => sfx.tone(n, 0.14, 'sawtooth', 0.1, undefined, i * 0.09));
  }

  function finish() {
    const s = g.s;
    g.endT = 0;
    g.score = s.money + s.missionsDone * 400 + Math.floor(s.t);
    recordScore('gta6', g.score);
    g.newBest = s.money > g.best && s.money > 0;
    if (s.money > g.best) {
      g.best = s.money;
      store.set(BEST_KEY, g.best);
    }
    g.phase = 'over';
    if (s.over === 'busted') [660, 660, 440].forEach((n, i) => sfx.tone(n, 0.22, 'square', 0.12, undefined, i * 0.2));
    else [260, 200, 140, 90].forEach((n, i) => sfx.tone(n, 0.26, 'sawtooth', 0.16, undefined, i * 0.14));
  }

  function handleEvents(ev: StepEvents) {
    const s = g.s;
    const p = s.player;
    if (ev.gunshot) {
      sfx.noise(0.07, 0.22, 1500, 0.8);
      sfx.tone(220, 0.07, 'square', 0.1, 90);
      g.shake = Math.max(g.shake, 0.25);
    }
    if (ev.hitCop) sfx.tone(880, 0.05, 'square', 0.1);
    if (ev.killedCop) {
      g.hitStop = Math.max(g.hitStop, 0.05);
      sfx.tone(520, 0.1, 'triangle', 0.14);
      sfx.tone(260, 0.2, 'triangle', 0.12, undefined, 0.08);
      float(p.x, p.y - 40, 'KNOCKOUT!', '#ffd166', 22);
      parts.burst(p.x + Math.cos(p.ang) * 60, p.y + Math.sin(p.ang) * 60, 14, { colors: ['#7dd3fc', '#fff'], speed: 180, size: 4, life: 0.5 });
    }
    if (ev.pedHit) {
      g.hitStop = Math.max(g.hitStop, 0.08);
      sfx.tone(140, 0.12, 'sawtooth', 0.18, 70);
      sfx.noise(0.12, 0.2, 600, 0.7);
      g.shake = Math.max(g.shake, 0.4);
    }
    if (ev.crash) {
      g.hitStop = Math.max(g.hitStop, 0.12);
      sfx.noise(0.22, 0.3, 500, 0.6);
      sfx.tone(120, 0.15, 'square', 0.14, 60);
      g.shake = Math.max(g.shake, 0.6);
      parts.burst(s.car.x, s.car.y, 10, { colors: ['#ffd166', '#fff', '#ff8a3d'], speed: 160, size: 3.5, life: 0.4 });
    }
    if (ev.explode) {
      g.hitStop = Math.max(g.hitStop, 0.2);
      sfx.noise(0.5, 0.4, 300, 0.5);
      sfx.tone(80, 0.5, 'sawtooth', 0.2, 30);
      g.shake = 1.2;
      parts.burst(s.car.x, s.car.y, 34, { colors: ['#ffae42', '#ff5a1f', '#ffe6a8', '#5a5a5a'], speed: 320, size: 6, life: 0.8 });
      float(s.car.x, s.car.y - 50, '💥 CAR EXPLODED!', '#ff8a3d', 24);
      g.banner = '🚗 CAR WRECKED — NEW CAR IN 6 SECONDS!';
      g.bannerT = 2.2;
    }
    if (ev.enterCar) sfx.tone(320, 0.08, 'triangle', 0.12);
    if (ev.exitCar) sfx.tone(200, 0.08, 'triangle', 0.1);
    if (ev.missionDone) {
      [784, 988, 1319].forEach((n, i) => sfx.tone(n, 0.14, 'triangle', 0.15, undefined, i * 0.08));
      const reward = MISSION_REWARD[Math.min(s.mission.idx - 1, MISSION_REWARD.length - 1)];
      float(p.x, p.y - 52, `+${money(reward)}`, '#7dffb0', 28);
      parts.burst(p.x, p.y, 24, { colors: ['#ffd166', '#7dffb0', '#fff'], speed: 220, size: 4, life: 0.7 });
      g.banner = `📦 DELIVERY COMPLETE — JOB #${s.mission.idx} NEXT!`;
      g.bannerT = 2.2;
    }
    if (ev.missionFail) {
      sfx.tone(220, 0.2, 'square', 0.1, 140);
      g.banner = '⏰ DELIVERY TIME OUT — NEW TARGET MARKED!';
      g.bannerT = 2.2;
    }
    if (ev.wantedUp) {
      sfx.tone(660, 0.14, 'square', 0.1);
      sfx.tone(440, 0.14, 'square', 0.1, undefined, 0.16);
      if (s.wanted >= 3) {
        g.banner = `🚨 WANTED ${'★'.repeat(s.wanted)} — POLICE PURSUIT!`;
        g.bannerT = 1.8;
      }
    }
    if (ev.wantedDown) {
      sfx.tone(520, 0.12, 'triangle', 0.1);
      sfx.tone(392, 0.16, 'triangle', 0.1, undefined, 0.12);
      float(p.x, p.y - 44, '↓ LOST', '#9fd6ff', 18);
    }
    if (ev.hurt) {
      g.hitStop = Math.max(g.hitStop, 0.06);
      sfx.noise(0.08, 0.26, 900, 1);
      sfx.tone(160, 0.1, 'sawtooth', 0.14, 80);
      g.shake = Math.max(g.shake, 0.45);
    }
  }

  // ================= UPDATE =================
  function updatePlay(dt: number, _t: number) {
    const s = g.s;
    if (st.pressed.has('p')) {
      g.phase = 'pause';
      sfx.tone(300, 0.06, 'sine', 0.1);
      return;
    }
    if (st.pressed.has('Escape')) {
      g.phase = 'menu';
      return;
    }
    const k = st.keys;
    // screen input: iy = forward/backward, ix = left/right; Change to world orientation according to camera angle
    let ix = 0, iy = 0;
    if (k.has('a') || k.has('ArrowLeft')) ix -= 1;
    if (k.has('d') || k.has('ArrowRight')) ix += 1;
    if (k.has('w') || k.has('ArrowUp')) iy += 1;
    if (k.has('s') || k.has('ArrowDown')) iy -= 1;
    let enterCar = st.pressed.has('f');
    let fire = k.has('j');
    let handbrake = k.has(' ') || k.has('Shift');
    const ptr = st.ptr;
    // Change the rotation angle: C/V key or touch the 🎥 button
    let camCycle = st.pressed.has('c') || st.pressed.has('v');
    if (touch) for (const cl of st.clicks) if (inRect(BTN_CAM, cl.x, cl.y)) camCycle = true;
    if (camCycle) {
      g.camMode = (g.camMode + 1) % CAM_MODES.length;
      const m = CAM_MODES[g.camMode];
      g.banner = `${m.icon} CAMERA: ${m.name}`;
      g.bannerT = 1.4;
      sfx.tone(560, 0.06, 'triangle', 0.09);
    }
    if (touch && ptr.down) {
      if (inRect(BTN_U, ptr.x, ptr.y)) iy += 1;
      if (inRect(BTN_D, ptr.x, ptr.y)) iy -= 1;
      if (inRect(BTN_L, ptr.x, ptr.y)) ix -= 1;
      if (inRect(BTN_R, ptr.x, ptr.y)) ix += 1;
      if (inRect(BTN_F, ptr.x, ptr.y)) enterCar = true;
      if (inRect(BTN_J, ptr.x, ptr.y)) fire = true;
      if (inRect(BTN_HB, ptr.x, ptr.y)) handbrake = true;
    }
    if (!touch && ptr.down) fire = true;
    const fX = Math.cos(g.cam.yaw), fY = Math.sin(g.cam.yaw);
    const dx = clamp(fX * iy - fY * ix, -1, 1), dy = clamp(fY * iy + fX * ix, -1, 1);
    // aim: project the mouse position to the ground, or the nearest direction to the police (touch)
    let aim = 0;
    if (!touch) {
      const w = screenToWorld(g.cam, ptr.x, ptr.y);
      aim = Math.atan2(w.y - s.player.y, w.x - s.player.x);
    } else {
      let bd = Infinity;
      for (const c of s.cops) {
        const d = Math.hypot(c.x - s.player.x, c.y - s.player.y);
        if (d < bd) { bd = d; aim = Math.atan2(c.y - s.player.y, c.x - s.player.x); }
      }
    }
    const inp: StepIn = { dx: clamp(dx, -1, 1), dy: clamp(dy, -1, 1), aim, fire, enterCar, handbrake };
    let ev: StepEvents | null = null;
    if (g.hitStop <= 0) ev = stepCity(s, inp, dt, Math.random);
    if (ev) handleEvents(ev);
    // siren + mission timer sound
    if (s.wanted > 0) {
      g.sirenT -= dt;
      if (g.sirenT <= 0) {
        g.sirenT = 1.05;
        sfx.tone(s.wanted % 2 === 0 ? 880 : 700, 0.3, 'sawtooth', 0.035, s.wanted % 2 === 0 ? 700 : 880);
      }
    } else g.sirenT = 0;
    if (s.mission.time < 8) {
      g.beepT -= dt;
      if (g.beepT <= 0) { g.beepT = 0.5; sfx.tone(1040, 0.05, 'square', 0.05); }
    } else g.beepT = 0;
    // Camera: rotates according to vehicle direction (or speed direction when drifting), smooth forward/backward
    const c = s.car;
    if (c.occupied && !c.dead) {
      const yawT = carSpeed(c) > 90 ? Math.atan2(c.vy, c.vx) : c.ang;
      let d = yawT - g.cam.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      g.cam.yaw += d * Math.min(1, dt * CAM_MODES[g.camMode].yawLag);
    }
    const ct = camTarget();
    const kk = Math.min(1, dt * 6);
    g.cam.x += (ct.x - g.cam.x) * kk;
    g.cam.y += (ct.y - g.cam.y) * kk;
    g.cam.s += (ct.s - g.cam.s) * kk;
    g.cam.gy += (ct.gy - g.cam.gy) * kk;
    g.cam.ky = (g.cam.ky ?? 0.62) + (ct.ky - (g.cam.ky ?? 0.62)) * kk;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2);
    const _hp = s.player.hp;
    if (_hp > 0 && _hp < 35) {
      g.heartT -= dt;
      if (g.heartT <= 0) { g.heartT = 0.75; sfx.tone(90, 0.08, 'sine', 0.08, 70); }
    } else g.heartT = 0;
    // to a new area → show the area name
    const nd = districtAt(c.occupied ? c.x : s.player.x, c.occupied ? c.y : s.player.y);
    if (nd !== g.dist) {
      g.dist = nd;
      if (g.bannerT < 1.2) {
        g.banner = `📍 ${DISTRICT_NAMES[nd]}`;
        g.bannerT = 1.9;
      }
    }
    if (g.hitStop <= 0 && s.over) finish();
    if (g.hitStop > 0) g.hitStop = Math.max(0, g.hitStop - dt);
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') updatePlay(dt, t);
    else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
      g.menuT += dt;
      if (st.pressed.has(' ') || st.pressed.has('Enter')) startNew();
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) startNew();
    } else {
      g.endT += dt;
      if (st.pressed.has('r') || st.pressed.has(' ') || st.pressed.has('Enter')) startNew();
      if (st.pressed.has('Escape')) g.phase = 'menu';
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) startNew();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    if (g.bannerT > 0) g.bannerT = Math.max(0, g.bannerT - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.t += dt;
      if (f.t >= f.life) g.floats.splice(i, 1);
    }
    parts.update(dt);

    if (!groundCache) groundCache = buildGround();
    const ground = groundCache;

    const nf = g.phase === 'menu' ? 0.85 : nightFactor(g.s.clock);

    if (g.phase === 'menu') {
      // The camera slowly pans around the city center behind the menu
      drawScene(ctx, orbitCam(g.menuT), t, 0.9, g.s, ground, [], parts, true);
      ctx.fillStyle = 'rgba(6,8,24,.52)';
      ctx.fillRect(0, 0, W, H);
    } else if (g.phase === 'play' || g.phase === 'pause') {
      drawWorld(t, nf, ground, rainFactor(g.s.clock));
    } else {
      drawScene(ctx, g.cam, t, nf, g.s, ground, [], parts);
      ctx.fillStyle = 'rgba(6,8,24,.7)';
      ctx.fillRect(0, 0, W, H);
    }

    if (g.phase === 'menu') drawMenu(t);
    else if (g.phase === 'play' || g.phase === 'pause') {
      drawHud(t, nf);
      if (g.phase === 'pause') drawPause();
    } else drawOver(t);

    vignette(ctx, W, H, 0.4, '4,4,18');
    if (g.phase === 'play' || g.phase === 'menu') {
      st.endFrame();
      gfx.render(t, {
        bloom: 0.36 + nf * 0.24,
        chroma: 0.2 + Math.min(0.22, g.shake * 0.14),
        flash: Math.min(0.06, g.shake * 0.03),
      });
    }
  });

  // ================= DRAW THE WORLD (2.5D/3D) =================
  function drawWorld(t: number, nf: number, ground: HTMLCanvasElement, rain = 0) {
    ctx.save();
    const sh = g.shake;
    const ox = sh > 0 ? (Math.random() - 0.5) * 18 * sh : 0;
    const oy = sh > 0 ? (Math.random() - 0.5) * 14 * sh : 0;
    if (ox || oy) ctx.translate(ox, oy);
    drawScene(ctx, g.cam, t, nf, g.s, ground, g.floats, parts, false, rain);
    ctx.restore();
    // Wet road when it rains
    if (rain > 0.05) {
      ctx.fillStyle = `rgba(18,36,78,${0.16 * rain})`;
      ctx.fillRect(0, 0, W, H);
    }
    // sunset/night color coating
    if (nf > 0.05) {
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, `rgba(18,10,46,${0.22 * nf})`);
      gr.addColorStop(1, `rgba(40,12,50,${0.1 * nf})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ================= HUD =================
  function drawHud(t: number, nf: number) {
    const s = g.s;
    const p = s.player;
    const c = s.car;
    ctx.save();

    // ---money card/wanted/blood---
    glass(ctx, 18, 16, 304, 104, 16, { top: 'rgba(60,26,74,.9)', fill: 'rgba(18,10,36,.9)', bottom: 'rgba(8,6,20,.94)', border: 'rgba(255,120,200,.28)' });
    ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#7dffb0';
    ctx.fillText(money(s.money), 34, 54);
    ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(200,220,255,.62)';
    ctx.fillText('CASH', 150, 36);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`BEST ${money(g.best)}`, 150, 54);
    // wanted star
    for (let i = 0; i < MAX_WANTED; i++) {
      const on = i < s.wanted;
      const blink = s.wanted > 0 && Math.sin(t * 9 + i) > 0.3;
      ctx.font = `22px system-ui, sans-serif`;
      ctx.fillStyle = on ? (blink ? '#ffffff' : '#ff4d6d') : 'rgba(150,170,210,.28)';
      if (on) {
        ctx.shadowColor = '#ff4d6d';
        ctx.shadowBlur = 10;
      }
      ctx.fillText(on ? '★' : '☆', 34 + i * 24, 82);
      ctx.shadowBlur = 0;
    }
    // blood bar
    const hk = clamp(p.hp / PLAYER_HP, 0, 1);
    ctx.fillStyle = 'rgba(6,10,22,.8)';
    rr(ctx, 170, 70, 134, 12, 6);
    ctx.fill();
    const hg = ctx.createLinearGradient(170, 0, 304, 0);
    hg.addColorStop(0, '#ff5a5a');
    hg.addColorStop(1, '#ffd166');
    ctx.fillStyle = hk > 0.35 ? hg : '#ff3b4e';
    rr(ctx, 170, 70, 134 * hk, 12, 6);
    ctx.fill();
    ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(`❤ ${Math.ceil(p.hp)}`, 237, 80);

    // --- mission ---
    const m = s.mission;
    glass(ctx, 18, 128, 304, 86, 16, { border: 'rgba(255,208,80,.3)', fill: 'rgba(20,16,8,.88)', bottom: 'rgba(10,8,4,.94)' });
    ctx.textAlign = 'left';
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#ffd166';
    const reward = MISSION_REWARD[Math.min(m.idx, MISSION_REWARD.length - 1)];
    ctx.fillText(`📦 MISSION #${m.idx + 1} · STAGE ${m.stage + 1}/2 · ${money(reward)}`, 34, 152);
    // time bar
    const tk = clamp(m.time / m.timeMax, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    rr(ctx, 34, 162, 272, 8, 4);
    ctx.fill();
    ctx.fillStyle = tk > 0.3 ? '#ffd166' : '#ff4d4d';
    rr(ctx, 34, 162, 272 * tk, 8, 4);
    ctx.fill();
    const dist = Math.hypot(m.x - p.x, m.y - p.y);
    ctx.font = `700 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(220,230,255,.82)';
    const ang = Math.atan2(m.y - p.y, m.x - p.x) - g.cam.yaw;
    const dirIco = Math.abs(ang) < 0.6 ? '⬆' : Math.abs(ang) > 2.5 ? '⬇' : ang > 0 ? '➡' : '⬅';
    ctx.fillText(`${dirIco} left ${Math.round(dist * 0.5)}m · ⏱ ${Math.max(0, m.time).toFixed(1)}s`, 34, 194);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(200,215,245,.6)';
    ctx.fillText(`Delivered ${s.missionsDone}`, 306, 194);

    // --- minimap ---
    const MX = W - 232, MY = 16, MS = 214;
    glass(ctx, MX - 8, MY - 8, MS + 16, MS + 16, 16, { border: 'rgba(255,120,200,.3)' });
    ctx.save();
    ctx.beginPath();
    rr(ctx, MX, MY, MS, MS, 10);
    ctx.clip();
    ctx.fillStyle = '#0d1322';
    ctx.fillRect(MX, MY, MS, MS);
    const k = MS / CITY;
    // street
    ctx.fillStyle = 'rgba(90,110,160,.3)';
    for (let gy = 0; gy < GRID - 1; gy++) for (let gx = 0; gx < GRID - 1; gx++) ctx.fillRect(MX + (gx * CELL + 300) * k, MY + (gy * CELL + 300) * k, 400 * k, 400 * k);
    // park
    ctx.fillStyle = 'rgba(20,160,90,.45)';
    for (const b of BUILDINGS) if (b.kind === 'park') ctx.fillRect(MX + b.x * k, MY + b.y * k, b.w * k, b.h * k);
    // gara
    ctx.fillStyle = 'rgba(255,170,60,.5)';
    for (const b of BUILDINGS) if (b.kind === 'garage') ctx.fillRect(MX + b.x * k, MY + b.y * k, b.w * k, b.h * k);
    // road
    ctx.strokeStyle = 'rgba(180,200,240,.45)';
    ctx.lineWidth = Math.max(2, ROAD_HALF * 2 * k);
    for (const l of ROAD_LINES) {
      ctx.beginPath();
      ctx.moveTo(MX, MY + l * k);
      ctx.lineTo(MX + MS, MY + l * k);
      ctx.moveTo(MX + l * k, MY);
      ctx.lineTo(MX + l * k, MY + MS);
      ctx.stroke();
    }
    // target
    const pulse = 0.6 + 0.4 * Math.sin(t * 5);
    glow(ctx, MX + m.x * k, MY + m.y * k, 12, '255,208,80', 0.7 * pulse);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(MX + m.x * k, MY + m.y * k, 4.5, 0, TAU);
    ctx.fill();
    // police
    for (const cop of s.cops) {
      ctx.fillStyle = Math.floor(t * 6) % 2 === 0 ? '#ff4d5e' : '#4d9bff';
      ctx.beginPath();
      ctx.arc(MX + cop.x * k, MY + cop.y * k, 2.6, 0, TAU);
      ctx.fill();
    }
    // player car + player
    const px = MX + p.x * k, py = MY + p.y * k;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(c.occupied ? c.ang : p.ang);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -4.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // ---speed/vehicle---
    if (c.occupied) {
      const sp = carSpeed(c);
      glass(ctx, 18, 618, 220, 84, 16, { border: 'rgba(255,120,200,.28)' });
      ctx.textAlign = 'left';
      ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#7fe3ff';
      ctx.fillText(`${Math.round(sp * 0.36)}`, 34, 660);
      ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(200,220,255,.65)';
      ctx.fillText('KM/H', 108, 660);
      // car durability bar
      const ck = clamp(c.hp / 100, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 34, 674, 188, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = ck > 0.35 ? '#7dffb0' : '#ff4d4d';
      rr(ctx, 34, 674, 188 * ck, 9, 4.5);
      ctx.fill();
      const dr = driftAmount(c);
      if (dr > 0.3) {
        ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillStyle = `rgba(255,120,200,${0.6 + 0.4 * Math.sin(t * 14)})`;
        ctx.fillText('DRIFT!', 150, 660);
      }
    }

    // --- current camera angle ---
    const cm = CAM_MODES[g.camMode];
    glass(ctx, W - 320, 16, 300, 40, 12, { border: 'rgba(127,227,255,.34)', fill: 'rgba(10,14,30,.82)', shadow: 8 });
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#cfefff';
    ctx.fillText(`${cm.icon} ${cm.name} · C change camera`, W - 170, 37);
    ctx.textBaseline = 'alphabetic';

    // ---key hint---
    const hint = c.occupied
      ? 'W/S gas & brake · A/D steer · SPACE handbrake (drift) · F exit car · C camera · P pause'
      : 'WASD on foot · F enter car · Mouse/J shoot · C camera · P pause';
    glass(ctx, W / 2 - 330, H - 46, 660, 34, 12, { fill: 'rgba(8,10,24,.8)', shadow: 8 });
    ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(210,225,255,.85)';
    ctx.fillText(hint, W / 2, H - 24);

    // --- banner ---
    if (g.bannerT > 0) {
      const a = clamp(g.bannerT / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      glowText(ctx, g.banner, W / 2, 90, { size: 30, color: '#fff3d6', glow: 'rgba(255,120,60,.85)', blur: 18 });
      ctx.restore();
    }

    // ---touch button---
    if (touch) {
      for (const b of TOUCH_BTNS) {
        const lit = st.ptr.down && inRect(b.r, st.ptr.x, st.ptr.y);
        ctx.save();
        ctx.globalAlpha = lit ? 0.92 : 0.45;
        rr(ctx, b.r.x, b.r.y, b.r.w, b.r.h, 14);
        ctx.fillStyle = 'rgba(8,14,30,.72)';
        ctx.fill();
        ctx.strokeStyle = lit ? '#ff6fc0' : 'rgba(170,200,255,.45)';
        ctx.lineWidth = lit ? 3 : 2;
        ctx.stroke();
        ctx.font = `${Math.round(Math.min(b.r.w, b.r.h) * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f2f9ff';
        ctx.fillText(b.icon, b.r.x + b.r.w / 2, b.r.y + b.r.h / 2);
        ctx.restore();
      }
    }
    // The corner border of the screen flashes green-red when wanted
    if (s.wanted > 0) {
      const blink = Math.sin(t * 7) > 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const corners = [
        { x: 0, y: 0, c1: blink ? '60,130,255' : '255,60,70', c2: blink ? '255,60,70' : '60,130,255' },
        { x: W, y: 0, c1: blink ? '255,60,70' : '60,130,255', c2: blink ? '60,130,255' : '255,60,70' },
        { x: 0, y: H, c1: blink ? '255,60,70' : '60,130,255', c2: blink ? '60,130,255' : '255,60,70' },
        { x: W, y: H, c1: blink ? '60,130,255' : '255,60,70', c2: blink ? '255,60,70' : '60,130,255' },
      ];
      for (const cr of corners) {
        const g1 = ctx.createRadialGradient(cr.x, cr.y, 0, cr.x, cr.y, 230);
        g1.addColorStop(0, `rgba(${cr.c1},.22)`);
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        const rx = cr.x === 0 ? 0 : cr.x - 230;
        const ry = cr.y === 0 ? 0 : cr.y - 230;
        ctx.fillRect(rx, ry, 230, 230);
      }
      ctx.restore();
    }
    ctx.restore();
    void nf;
  }

  // ================= MENU / PAUSE / END =================
  function drawMenu(t: number) {
    const s = g.s;
    ctx.save();
    // neon light background
    glow(ctx, W / 2, 250, 460, '255,60,150', 0.22);
    glow(ctx, W / 2, 470, 380, '60,160,255', 0.16);
    ctx.textAlign = 'center';
    // neon title
    const bob = Math.sin(t * 1.6) * 4;
    ctx.save();
    ctx.font = `900 96px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(W / 2 - 240, 150, W / 2 + 240, 300);
    tg.addColorStop(0, '#ffd166');
    tg.addColorStop(0.45, '#ff4d9d');
    tg.addColorStop(1, '#5ad8ff');
    ctx.shadowColor = 'rgba(255,80,170,.9)';
    ctx.shadowBlur = 34;
    ctx.fillStyle = tg;
    ctx.fillText('NEON CITY', W / 2, 236 + bob);
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 0;
    ctx.strokeText('NEON CITY', W / 2, 236 + bob);
    ctx.restore();
    ctx.save();
    ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(90,216,255,.9)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#dff6ff';
    ctx.fillText('2 . 5 D   E D I T I O N', W / 2, 288);
    ctx.restore();
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(215,225,250,.86)';
    ctx.fillText('Open city in 2.5D/3D — drift cars, cause trouble, escape the 5-star wanted level.', W / 2, 332);
    ctx.fillText('Take 2-leg delivery jobs, earn cash, beat your best.', W / 2, 358);
    // feature card
    const feats = ['🚗 Drift driving', '🚨 1–5 star wanted level', '📦 Delivery jobs', '🌆 Neon day / night'];
    feats.forEach((f, i) => {
      const x = W / 2 - 372 + i * 190;
      glass(ctx, x, 392, 176, 44, 12, { border: 'rgba(255,120,200,.28)', shadow: 10 });
      ctx.font = `800 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffe3f3';
      ctx.textAlign = 'center';
      ctx.fillText(f, x + 88, 419);
    });
    glowText(ctx, `🏆 Cash best: ${money(g.best)}`, W / 2, 478, { size: 20, color: '#ffd166', glow: 'rgba(255,180,60,.6)', blur: 10 });
    drawButton(ctx, startBtn, '▶  START PLAYING', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 25, color: ['#c026d3', '#f43f8e'] });
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(190,205,235,.75)';
    ctx.fillText('Space / Enter start · WASD move & drive · F enter/exit car · Mouse shoot · C camera · P pause', W / 2, 678);
    ctx.fillStyle = 'rgba(190,205,235,.5)';
    ctx.fillText('Press F right away to get in the car — it is parked just to your left.', W / 2, 702);
    ctx.restore();
    void s;
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,16,.66)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, '⏸  PAUSED', W / 2, 320, { size: 56, color: '#fff', glow: 'rgba(255,90,170,.8)', blur: 22 });
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(210,225,255,.85)';
    ctx.fillText('P / Space / Esc to continue · Esc while running returns to menu', W / 2, 370);
    ctx.restore();
  }

  function drawOver(t: number) {
    const s = g.s;
    ctx.save();
    const busted = s.over === 'busted';
    glow(ctx, W / 2, 250, 420, busted ? '60,140,255' : '255,60,80', 0.3);
    ctx.textAlign = 'center';
    const sz = 96 + Math.sin(t * 3) * 2;
    glowText(ctx, busted ? 'BUSTED' : 'WASTED', W / 2, 262, { size: sz, color: busted ? '#bfe3ff' : '#ff5a6a', glow: busted ? 'rgba(60,140,255,.95)' : 'rgba(255,50,70,.95)', blur: 34 });
    ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#e8eeff';
    ctx.fillText(busted ? 'The police caught you — lose them before you run out of HP next time!' : 'You fell in the streets of Neon City.', W / 2, 316);
    ctx.font = `900 40px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#7dffb0';
    ctx.fillText(money(s.money), W / 2, 384);
    if (g.newBest) {
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText('✨ NEW CASH RECORD!', W / 2, 418);
    }
    const mm = Math.floor(s.t / 60), ss = Math.floor(s.t % 60);
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#c7d2f0';
    ctx.fillText(`📦 Deliveries ${s.missionsDone} jobs   ·   ⏱ ${mm}:${String(ss).padStart(2, '0')}   ·   ⭐ Score ${g.score}`, W / 2, 456);
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#9fb6d6';
    ctx.fillText(`Cash best ${money(g.best)} · Played ${Math.floor(s.t)} seconds`, W / 2, 486);
    drawButton(ctx, againBtn, '↻  PLAY AGAIN', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 23 });
    drawButton(ctx, menuBtn, '☰  MAIN MENU', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#31407f', '#4a63e8'], size: 23 });
    ctx.font = `600 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#9fb6d6';
    ctx.fillText('R / Space / Enter play again · Esc for menu', W / 2, 636);
    ctx.restore();
  }

  return () => {
    stop();
    gfx.dispose();
    st.destroy();
  };
}

// keep import used when expanding later
void onRoad;
void CAR_R;
void DAY_LEN;
void PED_R;
void COP_R;
void proj;
