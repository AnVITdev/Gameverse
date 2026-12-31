// Warzone: Great War — canvas interface: multi-angle 2.5D/3D battlefield (C key),
// infantry/armored, capture points A/B/C, soldier ticket HUD + minimap + weapons.
import {
  Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../../engine/core';
import {
  WORLD, WEAPONS, TICKETS_START, TANK_HP, HQ_HP, RESPAWN_SOLDIER,
  newWar, stepWar, playerOf, ticketsLeft, pointsOwned, nightFactor,
  type WarState, type WarEvents, type StepIn,
} from './logic';
import { glass, glowText, vignette, glow } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import {
  type Cam, type FloatTxt, proj, screenToWorld, buildGround, drawScene, orbitCam,
} from './render';

const W = 1280, H = 720;
const BEST_KEY = 'warzone:best';

const startBtn: Rect = { x: W / 2 - 170, y: 578, w: 340, h: 62 };
const againBtn: Rect = { x: W / 2 - 250, y: 548, w: 230, h: 60 };
const menuBtn: Rect = { x: W / 2 + 20, y: 548, w: 230, h: 60 };

// touch button (draw on canvas)
const BTN_U: Rect = { x: 84, y: 548, w: 68, h: 46 };
const BTN_L: Rect = { x: 34, y: 598, w: 68, h: 46 };
const BTN_R: Rect = { x: 134, y: 598, w: 68, h: 46 };
const BTN_D: Rect = { x: 84, y: 648, w: 68, h: 46 };
const BTN_FIRE: Rect = { x: W - 158, y: H - 168, w: 116, h: 116 };
const BTN_F: Rect = { x: W - 270, y: H - 96, w: 68, h: 68 };
const BTN_GREN: Rect = { x: W - 270, y: H - 176, w: 68, h: 68 };
const BTN_CAM: Rect = { x: W - 158, y: 246, w: 68, h: 56 };
const BTN_WPN: Rect = { x: W - 158, y: 312, w: 68, h: 56 };
const TOUCH_BTNS: { r: Rect; icon: string }[] = [
  { r: BTN_U, icon: '▲' }, { r: BTN_L, icon: '◀' }, { r: BTN_R, icon: '▶' }, { r: BTN_D, icon: '▼' },
  { r: BTN_FIRE, icon: '🔫' }, { r: BTN_F, icon: '🚜' }, { r: BTN_GREN, icon: '💣' },
  { r: BTN_CAM, icon: '🎥' }, { r: BTN_WPN, icon: '🔀' },
];

/** 5 2.5D/3D rotation angles: change with C (forward) / V (backward) keys or 🎥 button on the touch screen. */ 
interface CamMode {
  name: string; icon: string;
  sFoot: number; sTank: number;
  gyFoot: number; gyTank: number;
  biasFoot: number; biasTank: number;
  yawLag: number; yawMode: 'move' | 'aim' | 'fixed';
}
const CAM_MODES: CamMode[] = [
  { name: 'THIRD PERSON', icon: '🎥', sFoot: 1.05, sTank: 0.95, gyFoot: H * 0.60, gyTank: H * 0.62, biasFoot: 70, biasTank: 140, yawLag: 4.5, yawMode: 'move' },
  { name: 'SOLDIER SHOULDER', icon: '🪖', sFoot: 1.38, sTank: 1.3, gyFoot: H * 0.64, gyTank: H * 0.66, biasFoot: 26, biasTank: 60, yawLag: 6, yawMode: 'aim' },
  { name: 'TANK ROOF CAM', icon: '🚜', sFoot: 1.25, sTank: 1.55, gyFoot: H * 0.66, gyTank: H * 0.68, biasFoot: 20, biasTank: 35, yawLag: 7, yawMode: 'aim' },
  { name: 'CINEMATIC', icon: '🎬', sFoot: 0.78, sTank: 0.72, gyFoot: H * 0.54, gyTank: H * 0.54, biasFoot: 190, biasTank: 230, yawLag: 1.6, yawMode: 'move' },
  { name: 'WIDE', icon: '🌆', sFoot: 0.55, sTank: 0.55, gyFoot: H * 0.55, gyTank: H * 0.55, biasFoot: 150, biasTank: 150, yawLag: 2, yawMode: 'fixed' },
];

type Phase = 'menu' | 'play' | 'pause' | 'over';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('warzone');
  const st = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  // Exclusive WebGL post-production for Warzone: sunset dust, strong fire bloom when exploding
  const gfx = postFX(st, { bloom: 0.5, thr: 0.6, chroma: 0.24, scan: 0.01, grain: 0.05, vig: 0.22, sat: 1.12, con: 1.05 });
  const touch = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  let groundCache: HTMLCanvasElement | null = null;

  const g = {
    phase: 'menu' as Phase,
    s: newWar() as WarState,
    best: store.get<number>(BEST_KEY, 0),
    cam: { x: 900, y: 1200, yaw: 0, s: 1.05, gy: H * 0.6 } as Cam,
    camMode: 0,
    floats: [] as FloatTxt[],
    shake: 0, hitStop: 0, hitmarkT: 0, hurtFlashT: 0, endT: 0, banner: '', bannerT: 0, menuT: 0,
    newBest: false, score: 0, heartT: 0,
    touchTarget: null as { x: number; y: number } | null,
    enteredTankOnce: false,
  };

  function float(x: number, y: number, text: string, color: string, size = 20) {
    g.floats.push({ x, y, text, color, size, t: 0, life: 1.15 });
  }
  function focusPos(): { x: number; y: number; inTank: boolean } {
    const s = g.s;
    const p = playerOf(s);
    if (p.tankId !== null) {
      const tk = s.tanks[p.tankId];
      if (tk) return { x: tk.x, y: tk.y, inTank: true };
    }
    return { x: p.x, y: p.y, inTank: false };
  }
  function camTarget(): { x: number; y: number; s: number; gy: number } {
    const m = CAM_MODES[g.camMode];
    const f = focusPos();
    const bias = (f.inTank ? m.biasTank : m.biasFoot) + Math.hypot(playerOf(g.s).vx, playerOf(g.s).vy) * 0.06;
    return {
      x: clamp(f.x + Math.cos(g.cam.yaw) * bias, 40, WORLD - 40),
      y: clamp(f.y + Math.sin(g.cam.yaw) * bias, 40, WORLD - 40),
      s: f.inTank ? m.sTank : m.sFoot,
      gy: f.inTank ? m.gyTank : m.gyFoot,
    };
  }
  function snapCam() {
    const t = camTarget();
    g.cam.x = t.x; g.cam.y = t.y; g.cam.s = t.s; g.cam.gy = t.gy;
  }
  function startNew() {
    g.s = newWar();
    g.floats.length = 0;
    parts.ps.length = 0;
    g.shake = 0; g.endT = 0; g.newBest = false; g.enteredTankOnce = false;
    g.banner = '🚩 CAPTURE POINTS A · B · C — DESTROY THE RED BARRACKS TO WIN!';
    g.bannerT = 3;
    g.cam.yaw = 0;
    snapCam();
    g.phase = 'play';
    sfx.unlock();
    [392, 523, 659].forEach((n, i) => sfx.tone(n, 0.14, 'sawtooth', 0.1, undefined, i * 0.09));
  }
  function finish() {
    const s = g.s;
    g.endT = 0;
    g.score = s.score + Math.floor(s.t);
    recordScore('warzone', g.score);
    g.newBest = g.score > g.best && g.score > 0;
    if (g.score > g.best) {
      g.best = g.score;
      store.set(BEST_KEY, g.best);
    }
    g.phase = 'over';
    if (s.over === 'victory') [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.14, undefined, i * 0.13));
    else [330, 262, 196, 131].forEach((n, i) => sfx.tone(n, 0.26, 'sawtooth', 0.12, undefined, i * 0.16));
  }

  function handleEvents(ev: WarEvents) {
    const s = g.s;
    const p = playerOf(s);
    const f = focusPos();
    // Gunfire: players always hear clearly, AI only hears when close
    let heardEnemy = false;
    for (const gs of ev.gunshots) {
      if (gs.byPlayer) {
        if (gs.weapon === 2) { sfx.noise(0.28, 0.4, 900, 0.7); sfx.tone(150, 0.25, 'sawtooth', 0.22, 55); g.shake = Math.max(g.shake, 0.55); }
        else if (gs.weapon === 1) { sfx.noise(0.06, 0.2, 1800, 0.9); sfx.tone(300, 0.05, 'square', 0.08, 140); }
        else { sfx.noise(0.08, 0.26, 1400, 0.8); sfx.tone(220, 0.07, 'square', 0.1, 90); g.shake = Math.max(g.shake, 0.22); }
        parts.burst(gs.x, gs.y, 3, { colors: ['#ffd166', '#fff3c4'], speed: 130, size: 2.6, life: 0.22 });
      } else if (!heardEnemy && Math.hypot(gs.x - f.x, gs.y - f.y) < 640) {
        heardEnemy = true;
        sfx.noise(0.06, 0.11, 1200, 0.8);
        sfx.tone(180, 0.06, 'square', 0.05, 90);
      }
    }
    let heardTank = false;
    for (const ts of ev.tankShots) {
      const d = Math.hypot(ts.x - f.x, ts.y - f.y);
      if (d < 950 && !heardTank) {
        heardTank = true;
        sfx.noise(0.42, 0.42, 320, 0.5);
        sfx.tone(75, 0.42, 'sawtooth', 0.26, 32);
      }
      if (d < 560) g.shake = Math.max(g.shake, 0.7);
      parts.burst(ts.x, ts.y, 8, { colors: ['#ffcf7a', '#ff9a3d', '#fff'], speed: 220, size: 4, life: 0.35 });
    }
    for (const ex of ev.explosions) {
      const d = Math.hypot(ex.x - f.x, ex.y - f.y);
      if (d < 1100) {
        sfx.noise(ex.big ? 0.7 : 0.4, ex.big ? 0.45 : 0.3, ex.big ? 240 : 380, 0.5);
        sfx.tone(ex.big ? 65 : 95, 0.45, 'sawtooth', 0.2, 28);
      }
      if (d < 620) g.shake = Math.max(g.shake, ex.big ? 1.1 : 0.65);
      parts.burst(ex.x, ex.y, ex.big ? 42 : 24, { colors: ['#ffae42', '#ff5a1f', '#ffe6a8', '#6b6b72'], speed: ex.big ? 340 : 260, size: 6, life: 0.85 });
      parts.burst(ex.x, ex.y, 10, { colors: ['#8a8a92', '#5a5a62'], speed: 90, size: 9, life: 1.2 });
    }
    if (ev.hits.some((h) => h.byPlayer)) {
      g.hitmarkT = 0.14;
      sfx.tone(1250, 0.04, 'square', 0.07);
    }
    for (const k of ev.kills) {
      parts.burst(k.x, k.y, 16, { colors: k.victimTeam === 'red' ? ['#ff8a6a', '#ffd166'] : ['#7dd3fc', '#fff'], speed: 200, size: 4, life: 0.55 });
      if (k.byPlayer) {
        float(k.x, k.y - 30, `+100 💀 ${k.victimName}`, '#ffd166', 21);
        sfx.tone(700, 0.09, 'triangle', 0.13);
        sfx.tone(1050, 0.12, 'triangle', 0.11, undefined, 0.07);
        g.hitStop = Math.max(g.hitStop, 0.045);
      }
    }
    for (const tk of ev.tankKills) {
      float(tk.x, tk.y - 60, tk.byPlayer ? '+400 🚜 TANK DESTROYED!' : '🚜 TANK DESTROYED!', tk.byPlayer ? '#ffd166' : '#ff9a7a', 24);
      if (tk.team === 'blue') {
        g.banner = '🚜 BLUE TANK DESTROYED — WAIT TO RESPAWN AT BARRACKS!';
        g.bannerT = 2.4;
      } else if (tk.byPlayer) {
        g.banner = '🎉 ENEMY TANK DESTROYED!';
        g.bannerT = 2;
      }
    }
    for (const cap of ev.captures) {
      const pt = s.points.find((q) => q.id === cap.id);
      if (pt) {
        parts.burst(pt.x, pt.y, 26, { colors: cap.owner === 'blue' ? ['#7dd3fc', '#fff', '#ffd166'] : ['#ff8a6a', '#fff'], speed: 230, size: 4.5, life: 0.7 });
        float(pt.x, pt.y - 70, cap.owner === 'blue' ? `SCORE ${cap.id} CAPTURED FOR BLUE!` : `SCORE ${cap.id} FELL TO RED!`, cap.owner === 'blue' ? '#7dd3fc' : '#ff9a7a', 23);
      }
      if (cap.owner === 'blue') {
        [659, 880, 1109].forEach((n, i) => sfx.tone(n, 0.15, 'triangle', 0.13, undefined, i * 0.09));
        g.banner = `🚩 SCORE ${cap.id} CAPTURED — HOLD IT TO DRAIN ENEMY TICKETS!`;
      } else {
        sfx.tone(220, 0.22, 'square', 0.12, 130);
        g.banner = `⚠️ POINT ${cap.id} LOST TO RED FORCES!`;
      }
      g.bannerT = 2.3;
    }
    for (const pk of ev.pickups) {
      const label = pk.kind === 'ammo' ? '🧰 +AMMO +GRENADE' : pk.kind === 'medkit' ? '➕ +MEDKIT' : pk.kind === 'armor' ? '🛡️ +ARMOR' : '🔧 +REPAIR/HEAL';
      float(pk.x, pk.y - 34, label, '#7dffb0', 20);
      sfx.tone(880, 0.09, 'sine', 0.12);
      sfx.tone(1320, 0.12, 'sine', 0.1, undefined, 0.07);
    }
    if (ev.playerHurt) {
      g.shake = Math.max(g.shake, 0.5);
      g.hurtFlashT = 0.35;
      sfx.noise(0.09, 0.24, 800, 1);
      sfx.tone(150, 0.1, 'sawtooth', 0.14, 75);
    }
    if (ev.playerDead) {
      g.shake = 1;
      sfx.tone(240, 0.4, 'sawtooth', 0.18, 60);
      g.banner = `💀 DOWN — RESPAWN IN ${RESPAWN_SOLDIER} SECONDS!`;
      g.bannerT = 2.2;
    }
    if (ev.playerRespawn) {
      sfx.tone(523, 0.12, 'triangle', 0.12);
      sfx.tone(784, 0.16, 'triangle', 0.12, undefined, 0.1);
      g.banner = '✨ RESPAWNED — BACK IN THE FIGHT!';
      g.bannerT = 1.8;
    }
    if (ev.emptyClick) sfx.tone(900, 0.04, 'square', 0.07);
    if (ev.reloadDone) {
      sfx.noise(0.05, 0.14, 2000, 1.2);
      sfx.tone(420, 0.06, 'square', 0.09, undefined, 0.06);
    }
    if (ev.healed) {
      float(p.x, p.y - 40, '+45 ❤️', '#7dffb0', 22);
      parts.burst(p.x, p.y, 12, { colors: ['#7dffb0', '#fff'], speed: 120, size: 3.4, life: 0.5 });
    }
    if (ev.grenadeThrown) sfx.noise(0.12, 0.12, 900, 0.8);
    if (ev.enterTank) {
      sfx.noise(0.14, 0.2, 500, 0.8);
      sfx.tone(160, 0.14, 'square', 0.12, 90);
      if (!g.enteredTankOnce) {
        g.enteredTankOnce = true;
        g.banner = '🚜 DRIVING TANK: WASD MOVE · MOUSE AIM TURRET · FIRE CANNON · F EXIT';
        g.bannerT = 3.2;
      }
    }
    if (ev.exitTank) sfx.noise(0.1, 0.14, 600, 0.8);
    if (ev.tankEject) {
      g.banner = '💥 TANK EXPLODED — YOU WERE THROWN OUT!';
      g.bannerT = 2.2;
    }
    if (ev.reinforcements) {
      g.banner = '⚠️ ENEMY REINFORCEMENT: 2ND RED TANK APPEARED IN THE EAST!';
      g.bannerT = 2.6;
      sfx.tone(440, 0.18, 'square', 0.13);
      sfx.tone(330, 0.24, 'square', 0.13, undefined, 0.2);
    }
  }

  // ================= UPDATE =================
  function updatePlay(dt: number) {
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
    const p = playerOf(s);
    const f0 = focusPos();
    let ix = 0, iy = 0;
    if (k.has('a') || k.has('ArrowLeft')) ix -= 1;
    if (k.has('d') || k.has('ArrowRight')) ix += 1;
    if (k.has('w') || k.has('ArrowUp')) iy += 1;
    if (k.has('s') || k.has('ArrowDown')) iy -= 1;

    let enterVehicle = st.pressed.has('f');
    let grenade = st.pressed.has('g');
    let camDir = 0;
    if (st.pressed.has('c')) camDir = 1;
    if (st.pressed.has('v')) camDir = -1;
    let switchTo = -1;
    if (st.pressed.has('1')) switchTo = 0;
    else if (st.pressed.has('2')) switchTo = 1;
    else if (st.pressed.has('3')) switchTo = 2;
    else if (st.pressed.has('q')) switchTo = p.tankId !== null ? -1 : (p.weaponIdx + 1) % WEAPONS.length;
    const ptr = st.ptr;
    if (touch) {
      let wpnCycle = false;
      for (const cl of st.clicks) {
        if (inRect(BTN_CAM, cl.x, cl.y)) camDir = 1;
        if (inRect(BTN_F, cl.x, cl.y)) enterVehicle = true;
        if (inRect(BTN_GREN, cl.x, cl.y)) grenade = true;
        if (inRect(BTN_WPN, cl.x, cl.y)) wpnCycle = true;
      }
      if (wpnCycle && p.tankId === null) switchTo = (p.weaponIdx + 1) % WEAPONS.length;
      if (ptr.down) {
        if (inRect(BTN_U, ptr.x, ptr.y)) iy += 1;
        if (inRect(BTN_D, ptr.x, ptr.y)) iy -= 1;
        if (inRect(BTN_L, ptr.x, ptr.y)) ix -= 1;
        if (inRect(BTN_R, ptr.x, ptr.y)) ix += 1;
      }
    }
    if (camDir !== 0) {
      const n = CAM_MODES.length;
      g.camMode = ((g.camMode + camDir) % n + n) % n;
      const m = CAM_MODES[g.camMode];
      g.banner = `${m.icon} CAMERA: ${m.name}`;
      g.bannerT = 1.4;
      sfx.tone(560, 0.06, 'triangle', 0.09);
    }

    const fX = Math.cos(g.cam.yaw), fY = Math.sin(g.cam.yaw);
    const wdx = clamp(fX * iy - fY * ix, -1, 1);
    const wdy = clamp(fY * iy + fX * ix, -1, 1);

    // aim and shoot
    let aim = p.ang;
    let aimDist = 300;
    g.touchTarget = null;
    if (!touch) {
      const w = screenToWorld(g.cam, ptr.x, ptr.y);
      aim = Math.atan2(w.y - f0.y, w.x - f0.x);
      aimDist = Math.hypot(w.x - f0.x, w.y - f0.y);
    } else {
      let bd = 560;
      let bx = 0, by = 0, found = false;
      for (const o of s.soldiers) {
        if (o.team === 'blue' || !o.alive || o.tankId !== null) continue;
        const d = Math.hypot(o.x - f0.x, o.y - f0.y);
        if (d < bd) { bd = d; bx = o.x; by = o.y; found = true; }
      }
      for (const o of s.tanks) {
        if (o.team === 'blue' || !o.alive || !o.deployed) continue;
        const d = Math.hypot(o.x - f0.x, o.y - f0.y);
        if (d < bd) { bd = d; bx = o.x; by = o.y; found = true; }
      }
      if (found) {
        aim = Math.atan2(by - f0.y, bx - f0.x);
        aimDist = bd;
        g.touchTarget = { x: bx, y: by };
      } else if (Math.hypot(wdx, wdy) > 0.1) {
        aim = Math.atan2(wdy, wdx);
        aimDist = 280;
      } else aim = g.cam.yaw;
    }

    const fireKey = k.has('j');
    const firePtr = !touch && ptr.down && p.alive;
    const fireTouch = touch && ptr.down && inRect(BTN_FIRE, ptr.x, ptr.y);
    const inp: StepIn = {
      dx: p.alive ? wdx : 0,
      dy: p.alive ? wdy : 0,
      aim, aimDist,
      fire: p.alive && (fireKey || firePtr || fireTouch),
      reload: st.pressed.has('r'),
      grenade: p.alive && grenade,
      heal: st.pressed.has('h'),
      enterVehicle: p.alive && enterVehicle,
      sprint: k.has('Shift') || k.has('shift'),
      switchTo,
    };
    let ev: WarEvents | null = null;
    if (g.hitStop <= 0) ev = stepWar(s, inp, dt, Math.random);
    if (ev) handleEvents(ev);

    // camera: rotate according to the selected angle
    const m = CAM_MODES[g.camMode];
    const f1 = focusPos();
    let yawTarget: number | null = null;
    if (m.yawMode === 'fixed') yawTarget = 0;
    else if (m.yawMode === 'aim') yawTarget = f1.inTank && p.tankId !== null ? s.tanks[p.tankId].turretAng : aim;
    else {
      const moving = Math.hypot(wdx, wdy) > 0.2 && p.alive;
      if (f1.inTank && p.tankId !== null) {
        const tk = s.tanks[p.tankId];
        if (Math.hypot(tk.vx, tk.vy) > 25) yawTarget = tk.ang;
      } else if (moving) yawTarget = Math.atan2(wdy, wdx);
    }
    if (yawTarget !== null) {
      let d = yawTarget - g.cam.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      g.cam.yaw += d * Math.min(1, dt * m.yawLag);
    }
    const ct = camTarget();
    const kk = Math.min(1, dt * 6);
    g.cam.x += (ct.x - g.cam.x) * kk;
    g.cam.y += (ct.y - g.cam.y) * kk;
    g.cam.s += (ct.s - g.cam.s) * kk;
    g.cam.gy += (ct.gy - g.cam.gy) * kk;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);
    if (g.hitmarkT > 0) g.hitmarkT = Math.max(0, g.hitmarkT - dt);
    if (g.hurtFlashT > 0) g.hurtFlashT = Math.max(0, g.hurtFlashT - dt);
    if (p.alive && p.hp > 0 && p.hp < 35 && p.tankId === null) {
      g.heartT -= dt;
      if (g.heartT <= 0) { g.heartT = 0.75; sfx.tone(90, 0.08, 'sine', 0.07, 70); }
    } else g.heartT = 0;
    if (g.hitStop <= 0 && s.over) finish();
    if (g.hitStop > 0) g.hitStop = Math.max(0, g.hitStop - dt);
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') updatePlay(dt);
    else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
      g.menuT += dt;
      // Battles take place behind the menu for animation
      if (!g.s.over) stepWar(g.s, { dx: 0, dy: 0, aim: Math.PI / 2, aimDist: 300, fire: false, reload: false, grenade: false, heal: false, enterVehicle: false, sprint: false, switchTo: -1 }, dt, Math.random);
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
    const nf = g.phase === 'menu' ? 0.55 : nightFactor(g.s.clock);

    if (g.phase === 'menu') {
      drawScene(ctx, orbitCam(g.menuT), t, nf, g.s, ground, [], parts, true);
      ctx.fillStyle = 'rgba(8,7,10,.52)';
      ctx.fillRect(0, 0, W, H);
    } else if (g.phase === 'play' || g.phase === 'pause') {
      drawWorld(t, nf, ground);
    } else {
      drawScene(ctx, g.cam, t, nf, g.s, ground, [], parts);
      ctx.fillStyle = 'rgba(8,7,10,.72)';
      ctx.fillRect(0, 0, W, H);
    }

    if (g.phase === 'menu') drawMenu(t);
    else if (g.phase === 'play' || g.phase === 'pause') {
      drawHud(t, nf);
      if (g.phase === 'pause') drawPause();
    } else drawOver(t);

    vignette(ctx, W, H, 0.42, '10,8,4');
    if (g.phase === 'play' || g.phase === 'menu') {
      st.endFrame();
      gfx.render(t, {
        bloom: 0.45 + nf * 0.2 + Math.min(0.3, g.shake * 0.18),
        chroma: 0.22 + Math.min(0.25, g.shake * 0.16),
        flash: Math.min(0.09, g.shake * 0.045 + g.hurtFlashT * 0.05),
      });
    }
  });

  // ================= DRAWING THE WORLD =================
  function drawWorld(t: number, nf: number, ground: HTMLCanvasElement) {
    ctx.save();
    const sh = g.shake;
    const ox = sh > 0 ? (Math.random() - 0.5) * 20 * sh : 0;
    const oy = sh > 0 ? (Math.random() - 0.5) * 15 * sh : 0;
    if (ox || oy) ctx.translate(ox, oy);
    drawScene(ctx, g.cam, t, nf, g.s, ground, g.floats, parts, false);
    ctx.restore();
    if (nf > 0.05) {
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, `rgba(16,12,40,${0.2 * nf})`);
      gr.addColorStop(1, `rgba(30,14,10,${0.08 * nf})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    if (g.hurtFlashT > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(g.hurtFlashT * 1.4, 0, 0.5);
      const eg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
      eg.addColorStop(0, 'rgba(255,30,30,0)');
      eg.addColorStop(1, 'rgba(255,30,30,.55)');
      ctx.fillStyle = eg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  // ================= HUD =================
  function objectiveTarget(): { label: string; x: number; y: number } {
    const s = g.s;
    const f = focusPos();
    let best: { id: string; x: number; y: number } | null = null;
    let bd = Infinity;
    for (const pt of s.points) {
      if (pt.owner === 'blue') continue;
      const d = Math.hypot(pt.x - f.x, pt.y - f.y);
      if (d < bd) { bd = d; best = pt; }
    }
    if (best) return { label: `🚩 SCORE ${best.id}`, x: best.x, y: best.y };
    return { label: '💥 RED HQ DESTROYED', x: 2235, y: 1200 };
  }
  function drawHud(t: number, nf: number) {
    const s = g.s;
    const p = playerOf(s);
    const f = focusPos();
    ctx.save();

    // --- soldier ticket for 2 factions + score ---
    glass(ctx, 18, 16, 332, 118, 16, { top: 'rgba(40,44,34,.92)', fill: 'rgba(16,18,14,.92)', bottom: 'rgba(8,9,7,.95)', border: 'rgba(255,190,90,.3)' });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`🟦 XANH ${ticketsLeft(s, 'blue')}`, 34, 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff9a7a';
    ctx.fillText(`RED ${ticketsLeft(s, 'red')} 🟥`, 334, 42);
    ctx.textAlign = 'left';
    const barDraw = (frac: number, y: number, colA: string, colB: string) => {
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 34, y, 300, 10, 5);
      ctx.fill();
      const gbar = ctx.createLinearGradient(34, 0, 334, 0);
      gbar.addColorStop(0, colA);
      gbar.addColorStop(1, colB);
      ctx.fillStyle = gbar;
      rr(ctx, 34, y, 300 * clamp(frac, 0, 1), 10, 5);
      ctx.fill();
    };
    barDraw(s.tickets.blue / TICKETS_START, 50, '#2f6fe0', '#7dd3fc');
    barDraw(s.tickets.red / TICKETS_START, 66, '#7a2015', '#ff8a6a');
    ctx.font = `800 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(`⭐ ${s.score} points · 💀 ${s.kills} kills · 🚜 ${s.tankKillsByPlayer} tanks destroyed · ⏱ ${fmtTime(s.t)}`, 34, 98);
    ctx.fillStyle = 'rgba(220,230,255,.62)';
    ctx.fillText(`🏆 Best ${Math.max(g.best, s.score)} · 🚩 Points held ${pointsOwned(s, 'blue')}/3`, 34, 120);

    // --- health/armor/stamina (or tank health) ---
    const barY = 146;
    glass(ctx, 18, barY, 332, 62, 14, { border: 'rgba(255,120,90,.3)', fill: 'rgba(22,12,10,.9)', shadow: 10 });
    if (p.tankId !== null && s.tanks[p.tankId]) {
      const tk = s.tanks[p.tankId];
      const hk = clamp(tk.hp / TANK_HP, 0, 1);
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffc9a8';
      ctx.fillText(`🚜 TANK ${tk.name}`, 34, barY + 22);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 34, barY + 30, 300, 13, 6);
      ctx.fill();
      ctx.fillStyle = hk > 0.35 ? '#ff9a3d' : '#ff4d4d';
      rr(ctx, 34, barY + 30, 300 * hk, 13, 6);
      ctx.fill();
      ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(tk.hp)}`, 184, barY + 40);
      ctx.textAlign = 'left';
    } else {
      const hk = clamp(p.hp / p.maxHp, 0, 1);
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = p.hp < 35 && Math.sin(t * 8) > 0 ? '#ff6b6b' : '#ffb199';
      ctx.fillText(`❤️ ${Math.ceil(p.hp)}${p.armor > 0 ? ` · 🛡️ ${Math.ceil(p.armor)}` : ''}`, 34, barY + 22);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 34, barY + 30, 300, 13, 6);
      ctx.fill();
      const hg = ctx.createLinearGradient(34, 0, 334, 0);
      hg.addColorStop(0, '#ff5a5a');
      hg.addColorStop(1, '#ffd166');
      ctx.fillStyle = hk > 0.35 ? hg : '#ff3b4e';
      rr(ctx, 34, barY + 30, 300 * hk, 13, 6);
      ctx.fill();
      // physical strength to run fast
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      rr(ctx, 34, barY + 50, 300, 6, 3);
      ctx.fill();
      ctx.fillStyle = p.stamina > 25 ? '#7dffb0' : '#ff8a6a';
      rr(ctx, 34, barY + 50, 300 * clamp(p.stamina / 100, 0, 1), 6, 3);
      ctx.fill();
    }

    // --- current goal ---
    const obj = objectiveTarget();
    glass(ctx, 18, 216, 332, 56, 14, { border: 'rgba(255,209,102,.32)', fill: 'rgba(20,16,8,.9)', shadow: 10 });
    const dist = Math.hypot(obj.x - f.x, obj.y - f.y);
    const ang = Math.atan2(obj.y - f.y, obj.x - f.x) - g.cam.yaw;
    const dirIco = Math.abs(ang) < 0.6 ? '⬆' : Math.abs(ang) > 2.5 ? '⬇' : ang > 0 ? '➡' : '⬅';
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${obj.label} · ${Math.round(dist * 0.5)}m`, 34, 240);
    ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(220,230,255,.85)';
    ctx.fillText(`${dirIco} HQ Xanh ${Math.ceil(s.hqHp.blue)} · Red HQ ${Math.ceil(s.hqHp.red)}`, 34, 260);
    // A/B/C labels
    s.points.forEach((pt, i) => {
      const x = 292 + i * 20 - 40;
      ctx.fillStyle = pt.owner === 'blue' ? '#2f6fe0' : pt.owner === 'red' ? '#c1442e' : 'rgba(120,120,110,.7)';
      rr(ctx, x, 226, 18, 18, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `900 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(pt.id, x + 9, 240);
      ctx.textAlign = 'left';
    });

    // --- minimap ---
    const MX = W - 232, MY = 16, MS = 214;
    glass(ctx, MX - 8, MY - 8, MS + 16, MS + 16, 16, { border: 'rgba(255,190,90,.3)' });
    ctx.save();
    ctx.beginPath();
    rr(ctx, MX, MY, MS, MS, 10);
    ctx.clip();
    ctx.fillStyle = '#2e2b21';
    ctx.fillRect(MX, MY, MS, MS);
    const k = MS / WORLD;
    ctx.strokeStyle = 'rgba(200,190,150,.5)';
    ctx.lineWidth = Math.max(2, 76 * k);
    ctx.beginPath(); ctx.moveTo(MX, MY + 1200 * k); ctx.lineTo(MX + MS, MY + 1200 * k); ctx.stroke();
    for (const vx of [620, 1200, 1780]) {
      ctx.beginPath(); ctx.moveTo(MX + vx * k, MY); ctx.lineTo(MX + vx * k, MY + MS); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(61,139,255,.55)';
    ctx.fillRect(MX + 70 * k, MY + 1010 * k, 190 * k, 380 * k);
    ctx.fillStyle = 'rgba(255,90,61,.55)';
    ctx.fillRect(MX + 2140 * k, MY + 1010 * k, 190 * k, 380 * k);
    for (const pt of s.points) {
      const col = pt.owner === 'blue' ? '#5aa8ff' : pt.owner === 'red' ? '#ff7a5e' : '#d8cfae';
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(MX + pt.x * k, MY + pt.y * k, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#101408';
      ctx.font = `900 10px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt.id, MX + pt.x * k, MY + pt.y * k + 0.5);
    }
    ctx.textBaseline = 'alphabetic';
    for (const pk of s.pickups) {
      if (!pk.active) continue;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(MX + pk.x * k, MY + pk.y * k, 2, 0, TAU); ctx.fill();
    }
    for (const tk of s.tanks) {
      if (!tk.alive || !tk.deployed) continue;
      ctx.save();
      ctx.translate(MX + tk.x * k, MY + tk.y * k);
      ctx.rotate(tk.ang);
      ctx.fillStyle = tk.team === 'blue' ? '#9fd0ff' : '#ffb199';
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
    for (const sol of s.soldiers) {
      if (!sol.alive || sol.tankId !== null) continue;
      if (sol.team === 'red') {
        const d = Math.hypot(sol.x - f.x, sol.y - f.y);
        if (d > 680 && sol.hp >= sol.maxHp && sol.flashT <= 0) continue;/// If the enemy hasn’t been detected yet, they hide
      }
      ctx.fillStyle = sol.team === 'blue' ? '#6ab8ff' : '#ff6a55';
      ctx.beginPath(); ctx.arc(MX + sol.x * k, MY + sol.y * k, sol.isPlayer ? 0 : 2.6, 0, TAU); ctx.fill();
    }
    // Player arrow
    if (p.alive) {
      ctx.save();
      ctx.translate(MX + f.x * k, MY + f.y * k);
      ctx.rotate(f.inTank && p.tankId !== null ? s.tanks[p.tankId].ang : p.ang);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(8, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2.5, 0); ctx.lineTo(-5, 5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // --- camera angle ---
    const cm = CAM_MODES[g.camMode];
    glass(ctx, W / 2 - 160, 16, 320, 40, 12, { border: 'rgba(255,190,90,.34)', fill: 'rgba(12,12,10,.85)', shadow: 8 });
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText(`${cm.icon} ${cm.name} · C change camera`, W / 2, 37);
    ctx.textBaseline = 'alphabetic';

    // --- weapons/artillery ---
    drawWeaponPanel(t, p);

    // ---key hint---
    const hint = p.tankId !== null
      ? 'WASD drive tank · Mouse aim turret · FIRE CANNON · F exit · C camera · P pause'
      : 'WASD move · SHIFT sprint · Mouse/J shoot · 1/2/3 weapons · R reload · G grenade · H heal · F enter tank · C camera';
    glass(ctx, W / 2 - 360, H - 46, 720, 34, 12, { fill: 'rgba(8,9,8,.82)', shadow: 8 });
    ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(240,230,200,.88)';
    ctx.fillText(hint, W / 2, H - 24);

    // --- crosshair ---
    if (p.alive && !touch) drawCrosshair(p);
    if (touch && g.touchTarget && p.alive) {
      const sp = proj(g.cam, g.touchTarget.x, g.touchTarget.y, 24);
      ctx.save();
      ctx.strokeStyle = '#ff5a4d';
      ctx.lineWidth = 2.4;
      const r = 13;
      ctx.beginPath();
      ctx.moveTo(sp[0] - r, sp[1]); ctx.lineTo(sp[0] - r + 7, sp[1]);
      ctx.moveTo(sp[0] + r - 7, sp[1]); ctx.lineTo(sp[0] + r, sp[1]);
      ctx.moveTo(sp[0], sp[1] - r); ctx.lineTo(sp[0], sp[1] - r + 7);
      ctx.moveTo(sp[0], sp[1] + r - 7); ctx.lineTo(sp[0], sp[1] + r);
      ctx.stroke();
      ctx.restore();
    }

    // --- death: respawn count ---
    if (!p.alive) {
      ctx.fillStyle = 'rgba(10,4,4,.55)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, '💀 YOU ARE DOWN', W / 2, 300, { size: 60, color: '#ff8a7a', glow: 'rgba(255,60,40,.9)', blur: 24 });
      glowText(ctx, `RESPAWN IN ${Math.max(0, Math.ceil(p.respawnT))} SECONDS`, W / 2, 356, { size: 26, color: '#ffe9c4', glow: 'rgba(255,170,60,.7)', blur: 12 });
      ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(230,220,200,.8)';
      ctx.fillText('Your tank is still parked — get back in after you respawn.', W / 2, 396);
    }

    // --- banner ---
    if (g.bannerT > 0) {
      const a = clamp(g.bannerT / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      glowText(ctx, g.banner, W / 2, 78, { size: 27, color: '#fff3d6', glow: 'rgba(255,140,50,.9)', blur: 16 });
      ctx.restore();
    }

    // ---touch button---
    if (touch) {
      for (const b of TOUCH_BTNS) {
        const lit = st.ptr.down && inRect(b.r, st.ptr.x, st.ptr.y);
        ctx.save();
        ctx.globalAlpha = lit ? 0.92 : 0.45;
        rr(ctx, b.r.x, b.r.y, b.r.w, b.r.h, 14);
        ctx.fillStyle = 'rgba(10,12,10,.72)';
        ctx.fill();
        ctx.strokeStyle = lit ? '#ffb347' : 'rgba(220,200,160,.45)';
        ctx.lineWidth = lit ? 3 : 2;
        ctx.stroke();
        ctx.font = `${Math.round(Math.min(b.r.w, b.r.h) * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f7efdc';
        ctx.fillText(b.icon, b.r.x + b.r.w / 2, b.r.y + b.r.h / 2);
        ctx.restore();
      }
    }
    void nf;
    ctx.restore();
  }

  function drawWeaponPanel(t: number, p: ReturnType<typeof playerOf>) {
    const s = g.s;
    if (p.tankId !== null && s.tanks[p.tankId]) {
      const tk = s.tanks[p.tankId];
      glass(ctx, 18, 556, 300, 100, 16, { border: 'rgba(255,154,61,.35)' });
      ctx.textAlign = 'left';
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffb347';
      ctx.fillText('💣 120MM CANNON', 34, 588);
      const ready = clamp(1 - tk.fireCd / 1.15, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 34, 600, 240, 12, 6);
      ctx.fill();
      ctx.fillStyle = ready >= 1 ? '#7dffb0' : '#ffb347';
      rr(ctx, 34, 600, 240 * ready, 12, 6);
      ctx.fill();
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#fff';
      ctx.fillText(ready >= 1 ? '✅ CANNON READY — FIRE!' : '⏳ Reloading cannon...', 34, 634);
      const sp = Math.hypot(tk.vx, tk.vy);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `900 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${Math.round(sp * 0.36)} km/h`, 302, 588);
      ctx.textAlign = 'left';
      return;
    }
    const w = WEAPONS[p.weaponIdx];
    glass(ctx, 18, 556, 300, 100, 16, { border: 'rgba(255,209,102,.3)' });
    ctx.textAlign = 'left';
    ctx.font = `900 21px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(`${w.icon} ${w.name}`, 34, 586);
    ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = p.mags[p.weaponIdx] === 0 ? '#ff6b6b' : '#fff';
    ctx.fillText(`${p.mags[p.weaponIdx]}`, 34, 624);
    ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(220,230,255,.65)';
    ctx.fillText(`/ ${p.reserves[p.weaponIdx]}`, 86, 624);
    ctx.font = `800 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText(`💣 ×${p.grenades} (G) · ✚ ×${p.medkits} (H)`, 170, 586);
    // 3 gun slots
    WEAPONS.forEach((ww, i) => {
      const x = 34 + i * 52;
      const on = i === p.weaponIdx;
      if (on) {
        ctx.fillStyle = 'rgba(255,209,102,.28)';
        rr(ctx, x - 3, 598, 44, 34, 8);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.font = `15px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = on ? '#ffd166' : 'rgba(220,230,255,.55)';
      ctx.fillText(ww.icon, x + 16, 614);
      ctx.font = `800 10px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${i + 1}`, x + 16, 628);
    });
    ctx.textAlign = 'left';
    if (p.reloadT > 0) {
      const prog = 1 - p.reloadT / w.reload;
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 170, 606, 120, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      rr(ctx, 170, 606, 120 * clamp(prog, 0, 1), 9, 4.5);
      ctx.fill();
      ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText('⏳ RELOADING', 170, 600);
    } else if (p.mags[p.weaponIdx] === 0) {
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = Math.sin(t * 9) > 0 ? '#ff6b6b' : '#ffb199';
      ctx.fillText(p.reserves[p.weaponIdx] > 0 ? 'PRESS R TO RELOAD!' : 'OUT OF AMMO — GRAB 🧰!', 170, 614);
    }
  }

  function drawCrosshair(p: ReturnType<typeof playerOf>) {
    const x = st.ptr.x, y = st.ptr.y;
    const sniper = p.weaponIdx === 2 && p.tankId === null;
    const r = sniper ? 22 : 13;
    ctx.save();
    ctx.strokeStyle = sniper ? '#7dd3fc' : p.tankId !== null ? '#ffb347' : '#ffe680';
    ctx.lineWidth = 2;
    ctx.shadowColor = ctx.strokeStyle as string;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(x - r - 8, y); ctx.lineTo(x - r + 5, y);
    ctx.moveTo(x + r - 5, y); ctx.lineTo(x + r + 8, y);
    ctx.moveTo(x, y - r - 8); ctx.lineTo(x, y - r + 5);
    ctx.moveTo(x, y + r - 5); ctx.lineTo(x, y + r + 8);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    if (sniper) {
      ctx.strokeStyle = 'rgba(125,211,252,.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, r + 14, 0, TAU); ctx.stroke();
    }
    // reload arc around the center
    if (p.reloadT > 0 && p.tankId === null) {
      const w = WEAPONS[p.weaponIdx];
      const prog = 1 - p.reloadT / w.reload;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + prog * TAU);
      ctx.stroke();
    }
    if (p.tankId !== null) {
      const tk = g.s.tanks[p.tankId];
      if (tk && tk.fireCd > 0) {
        const prog = 1 - tk.fireCd / 1.15;
        ctx.strokeStyle = 'rgba(255,179,71,.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + prog * TAU);
        ctx.stroke();
      }
    }
    // bullet mark
    if (g.hitmarkT > 0) {
      ctx.strokeStyle = '#ff5a4d';
      ctx.lineWidth = 3;
      const d = 9, l = 7;
      ctx.beginPath();
      ctx.moveTo(x - d - l, y - d - l); ctx.lineTo(x - d, y - d);
      ctx.moveTo(x + d + l, y - d - l); ctx.lineTo(x + d, y - d);
      ctx.moveTo(x - d - l, y + d + l); ctx.lineTo(x - d, y + d);
      ctx.moveTo(x + d + l, y + d + l); ctx.lineTo(x + d, y + d);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ================= MENU / PAUSE / END =================
  function drawMenu(t: number) {
    ctx.save();
    glow(ctx, W / 2, 240, 480, '255,120,50', 0.2);
    glow(ctx, W / 2, 470, 380, '80,140,255', 0.14);
    ctx.textAlign = 'center';
    const bob = Math.sin(t * 1.6) * 4;
    ctx.save();
    ctx.font = `900 118px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(W / 2 - 260, 150, W / 2 + 260, 300);
    tg.addColorStop(0, '#ffd166');
    tg.addColorStop(0.5, '#ff7a2e');
    tg.addColorStop(1, '#ff3d5e');
    ctx.shadowColor = 'rgba(255,110,40,.9)';
    ctx.shadowBlur = 34;
    ctx.fillStyle = tg;
    ctx.fillText('WARZONE', W / 2, 232 + bob);
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 0;
    ctx.strokeText('WARZONE', W / 2, 232 + bob);
    ctx.restore();
    ctx.save();
    ctx.font = `900 32px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(255,170,60,.9)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText('NEON BATTLE', W / 2, 282);
    ctx.restore();
    ctx.font = `600 17.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(240,232,208,.9)';
    ctx.fillText('Open 2.5D/3D battlefield — infantry, tanks, artillery: capture 3 points A-B-C and destroy the Red barracks.', W / 2, 326);
    ctx.fillText('You are not alone: 3 AI allies and 1 Blue tank are ready to fight with you.', W / 2, 352);
    const feats = ['🚩 Capture points A·B·C', '🚜 Drive a tank', '🎥 5 3D camera angles', '💣 Grenades + cannon'];
    feats.forEach((feat, i) => {
      const x = W / 2 - 372 + i * 190;
      glass(ctx, x, 386, 176, 44, 12, { border: 'rgba(255,190,90,.3)', shadow: 10 });
      ctx.font = `800 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffe9c4';
      ctx.fillText(feat, x + 88, 414);
    });
    glowText(ctx, `🏆 Score best: ${g.best}`, W / 2, 472, { size: 20, color: '#ffd166', glow: 'rgba(255,180,60,.6)', blur: 10 });
    drawButton(ctx, startBtn, '▶  DEPLOY NOW', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 25, color: ['#b45309', '#ea580c'] });
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(230,220,200,.78)';
    ctx.fillText('Space / Enter deploy · WASD move & drive · Mouse shoot · F enter tank · C camera · P pause', W / 2, 678);
    ctx.fillStyle = 'rgba(230,220,200,.5)';
    ctx.fillText('Walk to the Blue tank (right beside you) and press F to board. Stand in the lit circle to capture a point.', W / 2, 702);
    ctx.restore();
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(6,6,8,.66)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, '⏸  PAUSED', W / 2, 320, { size: 56, color: '#fff', glow: 'rgba(255,160,60,.85)', blur: 22 });
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(240,230,210,.88)';
    ctx.fillText('P / Space / Esc to continue · Esc while running returns to menu', W / 2, 370);
    ctx.restore();
  }

  function drawOver(t: number) {
    const s = g.s;
    ctx.save();
    const win = s.over === 'victory';
    glow(ctx, W / 2, 250, 420, win ? '255,170,60' : '255,60,70', 0.3);
    ctx.textAlign = 'center';
    const sz = 92 + Math.sin(t * 3) * 2;
    glowText(ctx, win ? 'VICTORY!' : 'DEFEAT', W / 2, 258, { size: sz, color: win ? '#ffe9a8' : '#ff8a7a', glow: win ? 'rgba(255,170,60,.95)' : 'rgba(255,50,60,.95)', blur: 32 });
    ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#f0e8d8';
    ctx.fillText(s.endReason || (win ? 'Red forces have retreated from the battlefield!' : 'Blue forces are out of tickets.'), W / 2, 312);
    ctx.font = `900 42px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${g.score} points`, W / 2, 378);
    if (g.newBest) {
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#7dffb0';
      ctx.fillText('✨ NEW SCORE RECORD!', W / 2, 412);
    }
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#d8ceb4';
    ctx.fillText(`💀 Kills ${s.kills} soldiers · 💥 Down ${s.deaths} times · 🚜 Destroyed ${s.tankKillsByPlayer} tanks · 🚩 Captured ${s.capturesByPlayer} points · ⏱ ${fmtTime(s.t)}`, W / 2, 452);
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#b8ab8d';
    ctx.fillText(`Tickets left — Blue ${ticketsLeft(s, 'blue')} · Red ${ticketsLeft(s, 'red')} · Best ${g.best} points`, W / 2, 482);
    drawButton(ctx, againBtn, '↻  PLAY AGAIN', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 23 });
    drawButton(ctx, menuBtn, '☰  MAIN MENU', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#31407f', '#4a63e8'], size: 23 });
    ctx.font = `600 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#a89a7d';
    ctx.fillText('R / Space / Enter deploy again · Esc for menu', W / 2, 636);
    ctx.restore();
  }

  return () => {
    stop();
    gfx.dispose();
    st.destroy();
  };
}
