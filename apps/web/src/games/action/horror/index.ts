// Ánh Sáng Cuối Đường — sinh tồn kinh dị góc nhìn từ trên xuống.
// Mê cung ngẫu nhiên, đèn pin có bóng đổ (raycast), quái vật truy đuổi, 3 Ấn, cửa thoát, pin, sức bền, nỗi sợ.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, randInt, rand, choice, backdrop, fmt,
} from '../../../engine/core';
import {
  W, H, TS, COLS, ROWS, WW, WH, Z, VW, VH, ORTH, TILE, genMaze, bfs, bfsPath, angDiff, Sigil, Bat, CHARM_TIME, slowFactor, tickSlow,
  MAX_FLOORS, floorSpeedScale, nextFloorBattery, winScore,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { postFX } from '../../../engine/gl';
import { BG } from './bg';

const BG_IMG = sceneImg(BG);

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('horror');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.55, thr: 0.55, chroma: 0.7, scan: 0.1, grain: 0.07, vig: 0.3, curve: 0.04, sat: 1.0, con: 1.08, tint: [1.0, 0.98, 0.96] });
  const renderFx = (t: number) =>
    fx.render(t, {
      glitch: clamp(g.glitch * 1.3 + g.huntT * 0.5, 0, 1),
      chroma: 0.7 + g.glitch * 2 + g.fear * 0.01,
      curve: 0.04 + g.scareT * 0.06,
      heat: g.fear * 0.004,
      bloom: 0.55 + g.scareT * 0.35,
    });
  const parts = new Particles();

  // light mask + grain + vignette caches
  const lightCv = document.createElement('canvas');
  lightCv.width = W;
  lightCv.height = H;
  const lctx = lightCv.getContext('2d')!;
  const noiseCv = document.createElement('canvas');
  noiseCv.width = 160;
  noiseCv.height = 160;
  {
    const nc = noiseCv.getContext('2d')!;
    const img = nc.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = Math.random() * 70;
    }
    nc.putImageData(img, 0, 0);
  }
  let grainPat: CanvasPattern | null = null;

  type Phase = 'menu' | 'play' | 'pause' | 'scare' | 'win' | 'lose';
  const g = {
    phase: 'menu' as Phase,
    grid: new Uint8Array(COLS * ROWS),
    world: null as HTMLCanvasElement | null,
    floors: [] as [number, number][],
    sigils: [] as Sigil[],
    bats: [] as Bat[],
    charms: [] as Bat[],
    slowT: 0,
    exit: { x: 0, y: 0 },
    player: { x: 0, y: 0, dir: 0, stamina: 100, battery: 100 },
    ent: { x: 0, y: 0, path: [] as [number, number][], pi: 0, repath: 0, alertT: 0, wander: null as [number, number] | null, anim: 0 },
    fear: 0,
    sigilsGot: 0,
    floor: 1,
    time: 0,
    camX: 0,
    camY: 0,
    shake: 0,
    scareT: 0,
    loseReason: '',
    whisper: { dx: 0, dy: 0, t: 0 },
    whisperCd: 0,
    noiseT: 0,
    beatT: 0,
    battBeepT: 0,
    stepT: 0,
    toast: '',
    toastT: 0,
    flash: 0,
    trial: 0,
    epoch: 0,
    transitioning: 0,
    hallucCd: 8,
    hallucT: 0,
    hallucX: 0,
    hallucY: 0,
    glitch: 0,
    huntT: 0,
    prevAlert: 0,
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: g.epoch });

  const startBtn: Rect = { x: W / 2 - 180, y: 560, w: 360, h: 64 };
  const againBtn: Rect = { x: W / 2 - 250, y: 500, w: 240, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 500, w: 240, h: 58 };
  const resumeBtn: Rect = { x: W / 2 - 170, y: 330, w: 340, h: 58 };
  const quitBtn: Rect = { x: W / 2 - 170, y: 404, w: 340, h: 58 };

  function hitsWall(x: number, y: number, r: number) {
    const x0 = Math.floor((x - r) / TS), x1 = Math.floor((x + r) / TS);
    const y0 = Math.floor((y - r) / TS), y1 = Math.floor((y + r) / TS);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
        if (g.grid[ty * COLS + tx] === 1) return true;
      }
    }
    return false;
  }

  function castRay(ox: number, oy: number, ang: number, maxD: number): number {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let mapX = Math.floor(ox / TS), mapY = Math.floor(oy / TS);
    const deltaX = Math.abs(1 / (dx || 1e-9)), deltaY = Math.abs(1 / (dy || 1e-9));
    let stepX: number, stepY: number, sideX: number, sideY: number;
    if (dx < 0) {
      stepX = -1;
      sideX = (ox / TS - mapX) * deltaX;
    } else {
      stepX = 1;
      sideX = (mapX + 1 - ox / TS) * deltaX;
    }
    if (dy < 0) {
      stepY = -1;
      sideY = (oy / TS - mapY) * deltaY;
    } else {
      stepY = 1;
      sideY = (mapY + 1 - oy / TS) * deltaY;
    }
    let dist = 0;
    for (let i = 0; i < 160; i++) {
      if (sideX < sideY) {
        mapX += stepX;
        dist = sideX;
        sideX += deltaX;
      } else {
        mapY += stepY;
        dist = sideY;
        sideY += deltaY;
      }
      const dp = dist * TS;
      if (dp > maxD) return maxD;
      if (mapX < 0 || mapY < 0 || mapX >= COLS || mapY >= ROWS) return dp;
      if (g.grid[mapY * COLS + mapX] === 1) return dp;
    }
    return maxD;
  }

  function rayClear(x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 1) return true;
    return castRay(x0, y0, Math.atan2(y1 - y0, x1 - x0), d) >= d - 2;
  }

  function buildWorld(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = WW;
    cv.height = WH;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#06070d';
    c.fillRect(0, 0, WW, WH);
    let seed = Math.floor(Math.random() * 1e9) >>> 0;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        if (g.grid[ty * COLS + tx] !== 0) continue;
        const x = tx * TS, y = ty * TS;
        const v = 80 + Math.floor(rnd() * 18);
        c.fillStyle = `rgb(${v}, ${v + 6}, ${v + 22})`;
        c.fillRect(x, y, TS, TS);
        if ((tx + ty) % 2 === 0) {
          c.fillStyle = 'rgba(255,255,255,.022)';
          c.fillRect(x, y, TS, TS);
        }
        c.strokeStyle = 'rgba(0,0,0,.32)';
        c.lineWidth = 1;
        c.strokeRect(x + 0.5, y + 0.5, TS - 1, TS - 1);
        if (rnd() < 0.2) {
          c.strokeStyle = 'rgba(0,0,0,.4)';
          c.lineWidth = 1.2;
          c.beginPath();
          let px = x + rnd() * TS, py = y + rnd() * TS;
          c.moveTo(px, py);
          for (let k = 0; k < 3; k++) {
            px += (rnd() - 0.5) * 26;
            py += (rnd() - 0.5) * 26;
            c.lineTo(px, py);
          }
          c.stroke();
        }
        if (rnd() < 0.08) {
          c.fillStyle = 'rgba(110, 22, 22, .3)';
          c.beginPath();
          c.ellipse(x + rnd() * TS, y + rnd() * TS, 6 + rnd() * 12, 4 + rnd() * 7, rnd() * 3, 0, TAU);
          c.fill();
        }
      }
    }
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        if (g.grid[ty * COLS + tx] !== 1) continue;
        const x = tx * TS, y = ty * TS;
        c.fillStyle = '#4b5796';
        c.fillRect(x, y, TS, TS);
        const gr = c.createLinearGradient(x, y, x, y + TS);
        gr.addColorStop(0, 'rgba(170, 190, 255, .3)');
        gr.addColorStop(0.22, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(0,0,0,.5)');
        c.fillStyle = gr;
        c.fillRect(x, y, TS, TS);
        c.fillStyle = 'rgba(255,255,255,.08)';
        c.fillRect(x, y, TS, 3);
        c.strokeStyle = 'rgba(0,0,0,.4)';
        c.lineWidth = 1;
        c.strokeRect(x + 0.5, y + 0.5, TS - 1, TS - 1);
        c.beginPath();
        c.moveTo(x, y + TS / 2);
        c.lineTo(x + TS, y + TS / 2);
        c.stroke();
        if (rnd() < 0.5) {
          const ox = x + TS * (0.3 + rnd() * 0.4);
          c.beginPath();
          c.moveTo(ox, y);
          c.lineTo(ox, y + TS / 2);
          c.moveTo(ox - 9, y + TS / 2);
          c.lineTo(ox - 9, y + TS);
          c.stroke();
        }
      }
    }
    return cv;
  }

  function newGame(nextFloor = false) {
    g.epoch++;
    timers.length = 0;
    if (!nextFloor) g.floor = 1;
    const keptBattery = nextFloor ? nextFloorBattery(g.player.battery) : 100;
    g.grid = genMaze();
    g.floors = [];
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (g.grid[y * COLS + x] === 0) g.floors.push([x, y]);
    // start in the open floor tile closest to the middle of the maze
    let start: [number, number] = g.floors[0];
    let bd0 = Infinity;
    for (const f of g.floors) {
      const dd = Math.hypot(f[0] - COLS / 2, f[1] - ROWS / 2);
      if (dd < bd0) {
        bd0 = dd;
        start = f;
      }
    }
    const dist = bfs(g.grid, start[0], start[1]);
    const dOf = (t: [number, number]) => dist[t[1] * COLS + t[0]];
    const maxD = Math.max(...g.floors.map(dOf));
    // exit = farthest
    let exitT = g.floors[0];
    for (const f of g.floors) if (dOf(f) > dOf(exitT)) exitT = f;
    g.exit = { x: (exitT[0] + 0.5) * TS, y: (exitT[1] + 0.5) * TS };
    // sigils
    const chosen: [number, number][] = [];
    const cands = g.floors.filter((f) => dOf(f) > maxD * 0.3 && dOf(f) < maxD * 0.96);
    for (let k = 0; k < 3; k++) {
      let pick: [number, number] | null = null;
      for (let tries = 0; tries < 200; tries++) {
        const c = choice(cands);
        if (chosen.every((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) > 6) && Math.hypot(c[0] - exitT[0], c[1] - exitT[1]) > 3) {
          pick = c;
          break;
        }
      }
      if (!pick) pick = choice(cands);
      chosen.push(pick);
    }
    g.sigils = chosen.map((c) => ({ tx: c[0], ty: c[1], x: (c[0] + 0.5) * TS, y: (c[1] + 0.5) * TS, taken: false }));
    const takenSet = new Set<string>([`${exitT[0]},${exitT[1]}`, ...chosen.map((c) => `${c[0]},${c[1]}`)]);
    g.bats = [];
    for (let tries = 0; tries < 400 && g.bats.length < 4; tries++) {
      const c = choice(g.floors);
      const key = `${c[0]},${c[1]}`;
      if (takenSet.has(key) || dOf(c) < 8) continue;
      if (g.bats.some((b) => b.tx === c[0] && b.ty === c[1])) continue;
      takenSet.add(key);
      g.bats.push({ tx: c[0], ty: c[1], x: (c[0] + 0.5) * TS, y: (c[1] + 0.5) * TS, taken: false });
    }
    // charms: slow the entity when picked up
    g.charms = [];
    for (let tries = 0; tries < 400 && g.charms.length < 2; tries++) {
      const c = choice(g.floors);
      const key = `${c[0]},${c[1]}`;
      if (takenSet.has(key) || dOf(c) < 6) continue;
      if (g.charms.some((b) => b.tx === c[0] && b.ty === c[1])) continue;
      takenSet.add(key);
      g.charms.push({ tx: c[0], ty: c[1], x: (c[0] + 0.5) * TS, y: (c[1] + 0.5) * TS, taken: false });
    }
    // entity far away
    let spawn = g.floors[0];
    for (const f of g.floors) if (dOf(f) > dOf(spawn) * 0.96 && dOf(f) <= dOf(exitT)) spawn = f;
    g.ent = { x: (spawn[0] + 0.5) * TS, y: (spawn[1] + 0.5) * TS, path: [], pi: 0, repath: 0.4, alertT: 0, wander: null, anim: 0 };
    let face = 0;
    for (const [fx, fy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (g.grid[(start[1] + fy) * COLS + start[0] + fx] === 0) {
        face = Math.atan2(fy, fx);
        break;
      }
    }
    g.player = { x: (start[0] + 0.5) * TS, y: (start[1] + 0.5) * TS, dir: face, stamina: 100, battery: keptBattery };
    g.fear = 0;
    g.sigilsGot = 0;
    g.slowT = 0;
    if (!nextFloor) g.time = 0;
    g.shake = 0;
    g.scareT = 0;
    g.whisper.t = 0;
    g.whisperCd = 0;
    g.noiseT = 0;
    g.beatT = 0;
    g.stepT = 0;
    g.flash = 0;
    g.transitioning = 0;
    g.hallucCd = rand(7, 12);
    g.hallucT = 0;
    g.glitch = 0;
    g.huntT = 0;
    g.prevAlert = 0;
    g.camX = clamp(g.player.x - VW / 2, 0, WW - VW);
    g.camY = clamp(g.player.y - VH / 2, 0, WH - VH);
    g.world = buildWorld();
    if (!nextFloor) toast('Find 3 Seals to open the exit. Don’t let It touch you.', 4.5);
  }

  function toast(s: string, dur = 2.4) {
    g.toast = s;
    g.toastT = dur;
  }

  function startPlay() {
    sfx.unlock();
    sfx.drone(true, 52, 0.085);
    g.phase = 'play';
    g.flash = 0.6;
  }

  function lose(reason: string, scare = true) {
    if (g.phase === 'lose' || g.phase === 'scare' || g.phase === 'win') return;
    g.loseReason = reason;
    g.epoch++;
    timers.length = 0;
    sfx.drone(false);
    if (scare) {
      g.phase = 'scare';
      g.scareT = 1.25;
      g.shake = 26;
      sfx.noise(0.9, 0.6, 380, 0.6);
      sfx.noise(0.7, 0.45, 1800, 0.8, 0.1);
      sfx.tone(900, 0.9, 'sawtooth', 0.25, 55);
      sfx.tone(1400, 0.5, 'square', 0.12, 90, 0.05);
      schedule(1.25, () => {
        g.phase = 'lose';
        sfx.tone(220, 0.5, 'sawtooth', 0.15, 60);
        sfx.tone(110, 0.8, 'sine', 0.2, 45, 0.1);
      });
    } else {
      g.phase = 'lose';
      recordScore('horror', 50 + g.sigilsGot * 100 + (g.floor - 1) * 150);
      sfx.noise(0.6, 0.3, 500, 0.8);
      sfx.tone(200, 0.6, 'sine', 0.2, 70);
    }
  }

  function win() {
    g.phase = 'win';
    recordScore('horror', winScore(g.floor));
    g.epoch++;
    timers.length = 0;
    sfx.drone(false);
    sfx.tone(523, 0.2, 'triangle', 0.2);
    sfx.tone(659, 0.2, 'triangle', 0.2, undefined, 0.16);
    sfx.tone(784, 0.25, 'triangle', 0.2, undefined, 0.32);
    sfx.tone(1046, 0.5, 'triangle', 0.2, undefined, 0.5);
  }

  function doWhisper() {
    if (g.phase !== 'play' || g.whisperCd > 0) return;
    g.whisperCd = 6;
    g.noiseT = 2.6;
    g.fear = clamp(g.fear + 8, 0, 100);
    let target: { x: number; y: number } | null = null;
    if (g.sigilsGot < 3) {
      let bd = Infinity;
      for (const s of g.sigils) {
        if (s.taken) continue;
        const d = Math.hypot(s.x - g.player.x, s.y - g.player.y);
        if (d < bd) {
          bd = d;
          target = s;
        }
      }
    } else target = g.exit;
    if (target) {
      const d = Math.hypot(target.x - g.player.x, target.y - g.player.y);
      g.whisper = { dx: (target.x - g.player.x) / (d || 1), dy: (target.y - g.player.y) / (d || 1), t: 2.4 };
    }
    sfx.noise(0.5, 0.09, 2300, 4);
    sfx.tone(1250, 0.35, 'sine', 0.05, 760);
    toast(g.sigilsGot < 3 ? 'A whisper points toward a Seal…' : 'A whisper points toward the exit…', 2);
  }

  // ---------- update ----------
  function update(dt: number, t: number) {
    const now = performance.now();
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (tm.ep !== g.epoch) {
        timers.splice(i, 1);
        continue;
      }
      tm.t -= dt;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        tm.fn();
      }
    }
    g.shake = Math.max(0, g.shake - dt * 30);
    g.flash = Math.max(0, g.flash - dt * 1.6);
    g.toastT = Math.max(0, g.toastT - dt);
    parts.update(dt);
    if (g.phase === 'scare') {
      g.scareT -= dt;
      return;
    }
    if (g.phase !== 'play') return;

    g.time += dt;
    g.slowT = tickSlow(g.slowT, dt);
    const p = g.player;
    const ent = g.ent;
    const k = st.keys;
    let mx = 0, my = 0;
    if (k.has('a') || k.has('ArrowLeft')) mx -= 1;
    if (k.has('d') || k.has('ArrowRight')) mx += 1;
    if (k.has('w') || k.has('ArrowUp')) my -= 1;
    if (k.has('s') || k.has('ArrowDown')) my += 1;
    const moving = mx !== 0 || my !== 0;
    const wantSprint = (k.has('Shift') || k.has('shift')) && moving && p.stamina > 1;
    const sprinting = wantSprint;
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 24);
    else p.stamina = Math.min(100, p.stamina + dt * (moving ? 10 : 17));
    if (moving) {
      const len = Math.hypot(mx, my);
      const sp = sprinting ? 226 : 142;
      const dx = (mx / len) * sp * dt, dy = (my / len) * sp * dt;
      if (!hitsWall(p.x + dx, p.y, 12)) p.x += dx;
      if (!hitsWall(p.x, p.y + dy, 12)) p.y += dy;
      p.dir += angDiff(Math.atan2(my, mx), p.dir) * Math.min(1, dt * 14);
      g.stepT -= dt;
      if (g.stepT <= 0) {
        g.stepT = sprinting ? 0.23 : 0.36;
        sfx.noise(0.05, sprinting ? 0.11 : 0.06, 420, 0.8);
      }
    }
    // battery
    p.battery = Math.max(0, p.battery - dt * 1.5);
    g.battBeepT = Math.max(0, g.battBeepT - dt);
    if (p.battery > 0 && p.battery < 20 && g.battBeepT <= 0) {
      g.battBeepT = 1.2;
      sfx.tone(1040, 0.06, 'square', 0.08);
      sfx.tone(880, 0.06, 'square', 0.06, undefined, 0.1);
    }
    // camera
    const tx = clamp(p.x - VW / 2, 0, WW - VW), ty = clamp(p.y - VH / 2, 0, WH - VH);
    g.camX += (tx - g.camX) * Math.min(1, dt * 6);
    g.camY += (ty - g.camY) * Math.min(1, dt * 6);

    // flashlight radius
    const flick = 0.93 + 0.05 * Math.sin(t * 13) + 0.03 * Math.sin(t * 29 + 1.3);
    let flashR = (230 + 500 * (p.battery / 100)) * flick;
    if (p.battery <= 0) flashR = 0;
    else if (p.battery < 18) flashR *= 0.8 + 0.2 * Math.sin(t * 34);

    // whisper & cooldowns
    g.whisperCd = Math.max(0, g.whisperCd - dt);
    g.noiseT = Math.max(0, g.noiseT - dt);
    g.huntT = Math.max(0, g.huntT - dt);
    g.glitch = Math.max(0, g.glitch - dt);
    if (g.whisper.t > 0) g.whisper.t -= dt;
    if (st.pressed.has('q')) doWhisper();

    // hallucinations: a pale figure flashes somewhere in the dark, then is gone
    if (g.hallucT > 0) g.hallucT -= dt;
    else {
      g.hallucCd -= dt;
      if (g.hallucCd <= 0) {
        g.hallucCd = rand(9, 17);
        const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
        const cands = g.floors.filter(([fx, fy]) => {
          const sx = (fx + 0.5) * TS - g.camX, sy = (fy + 0.5) * TS - g.camY;
          if (sx < VW * 0.1 || sy < VH * 0.16 || sx > VW * 0.9 || sy > VH * 0.84) return false;
          return Math.hypot(fx - ptx, fy - pty) > 2.2;
        });
        if (cands.length) {
          const [hx, hy] = choice(cands);
          g.hallucX = (hx + 0.5) * TS;
          g.hallucY = (hy + 0.5) * TS;
          g.hallucT = 0.42;
          g.glitch = 0.55;
          g.fear = clamp(g.fear + 7, 0, 100);
          sfx.noise(0.35, 0.22, 2600, 2.5);
          sfx.tone(1900, 0.28, 'sine', 0.07, 880);
          sfx.tone(70, 0.5, 'sine', 0.2, 45);
        }
      }
    }

    // entity
    const dEnt = Math.hypot(ent.x - p.x, ent.y - p.y);
    const los = dEnt < 640 && rayClear(p.x, p.y, ent.x, ent.y);
    const toEnt = Math.atan2(ent.y - p.y, ent.x - p.x);
    const inCone = los && dEnt < flashR && Math.abs(angDiff(toEnt, p.dir)) < 0.6;
    const hear = sprinting ? 520 : moving ? 190 : 85;
    const finalPhase = g.sigilsGot >= 3; // with all three sigils It always knows where you are
    if (finalPhase || (inCone && flashR > 40) || dEnt < hear || (los && dEnt < 230) || g.noiseT > 0) {
      if (g.prevAlert <= 0) {
        // first contact stinger: rising screech + deep growl
        sfx.tone(1400, 0.5, 'sawtooth', 0.14, 420);
        sfx.tone(1260, 0.6, 'square', 0.07, 380, 0.04);
        sfx.noise(0.5, 0.24, 320, 0.6);
        sfx.tone(90, 0.6, 'sawtooth', 0.2, 50);
        g.huntT = 1.3;
        g.shake = Math.max(g.shake, 10);
        if (!finalPhase) toast('IT IS CHASING YOU!', 2.2);
      }
      ent.alertT = Math.max(ent.alertT, finalPhase ? 2.6 : 3.4);
    } else ent.alertT = Math.max(0, ent.alertT - dt);
    g.prevAlert = ent.alertT;

    ent.anim += dt;
    ent.repath -= dt;
    if (ent.repath <= 0 || ent.pi >= ent.path.length) {
      ent.repath = ent.alertT > 0 ? 0.16 : 0.9;
      const ex = Math.floor(ent.x / TS), ey = Math.floor(ent.y / TS);
      let target: [number, number];
      if (ent.alertT > 0) {
        target = [Math.floor(p.x / TS), Math.floor(p.y / TS)];
      } else {
        if (!ent.wander || (Math.abs((ent.wander[0] + 0.5) * TS - ent.x) < TS * 0.6 && Math.abs((ent.wander[1] + 0.5) * TS - ent.y) < TS * 0.6)) {
          ent.wander = choice(g.floors);
        }
        target = ent.wander;
      }
      if (target[0] === ex && target[1] === ey) {
        ent.path = [];
        ent.pi = 0;
      } else {
        const path = bfsPath(g.grid, ex, ey, target[0], target[1]);
        ent.path = path.length > 1 ? path.slice(1) : [];
        ent.pi = 0;
      }
    }
    const esp = (ent.alertT > 0 ? 136 + g.sigilsGot * 12 : 58) * (1 + 0.1 * Math.sin(ent.anim * 5)) * slowFactor(g.slowT) * floorSpeedScale(g.floor);
    if (ent.pi < ent.path.length) {
      const [tx2, ty2] = ent.path[ent.pi];
      const cx = (tx2 + 0.5) * TS, cy = (ty2 + 0.5) * TS;
      const dx = cx - ent.x, dy = cy - ent.y;
      const d = Math.hypot(dx, dy);
      if (d < 4) {
        ent.pi++;
      } else {
        ent.x += (dx / d) * Math.min(d, esp * dt);
        ent.y += (dy / d) * Math.min(d, esp * dt);
      }
    }
    if (dEnt < 30) {
      lose('It found you.', true);
      return;
    }

    // fear
    const near = ent.alertT > 0 ? clamp(1 - dEnt / 540, 0, 1) : 0;
    g.fear = clamp(g.fear + dt * (near * 34 - (near > 0.05 ? 2 : 9)), 0, 100);
    if (g.fear >= 100) {
      lose('Fear consumed you.', false);
      return;
    }
    if (g.fear > 22) {
      g.beatT -= dt;
      if (g.beatT <= 0) {
        g.beatT = lerp(1.05, 0.36, g.fear / 100);
        sfx.tone(64, 0.11, 'sine', 0.34, 42);
        sfx.tone(58, 0.13, 'sine', 0.26, 38, 0.13);
      }
    }

    // pickups
    for (const s of g.sigils) {
      if (s.taken) continue;
      if (Math.hypot(s.x - p.x, s.y - p.y) < 28) {
        s.taken = true;
        g.sigilsGot++;
        g.fear = Math.max(0, g.fear - 12);
        parts.burst(s.x, s.y, 36, { colors: ['#ffd166', '#fff3c4', '#ffb347'], speed: 240, size: 5, life: 0.8 });
        sfx.tone(660, 0.14, 'triangle', 0.2);
        sfx.tone(880, 0.1, 'triangle', 0.18, undefined, 0.1);
        sfx.tone(1320, 0.3, 'triangle', 0.18, undefined, 0.2);
        toast(g.sigilsGot < 3 ? `Seal collected ${g.sigilsGot}/3. It will get angrier!` : 'All 3 Seals! Run to the exit!', 3);
      }
    }
    for (const b of g.bats) {
      if (b.taken) continue;
      if (Math.hypot(b.x - p.x, b.y - p.y) < 26) {
        b.taken = true;
        p.battery = Math.min(100, p.battery + 35);
        parts.burst(b.x, b.y, 18, { colors: ['#7dffb2', '#d7ffe9'], speed: 180, size: 4, life: 0.5 });
        sfx.tone(520, 0.1, 'triangle', 0.16);
        sfx.tone(780, 0.14, 'triangle', 0.16, undefined, 0.08);
        toast('Battery: +35%', 1.6);
      }
    }
    for (const c of g.charms) {
      if (c.taken) continue;
      if (Math.hypot(c.x - p.x, c.y - p.y) < 26) {
        c.taken = true;
        g.slowT = CHARM_TIME;
        parts.burst(c.x, c.y, 22, { colors: ['#c9a6ff', '#efe2ff'], speed: 190, size: 4, life: 0.6 });
        sfx.tone(420, 0.12, 'triangle', 0.16, 620);
        sfx.tone(300, 0.3, 'sine', 0.14, 180, 0.1);
        toast('Ward charm: It slowed down!', 1.8);
      }
    }
    // exit
    if (Math.hypot(g.exit.x - p.x, g.exit.y - p.y) < 38) {
      if (g.sigilsGot >= 3) {
        if (g.floor < MAX_FLOORS) {
          // qua cửa thoát → xuống tầng sâu hơn: mê cung mới, quái nhanh hơn
          g.floor++;
          newGame(true);
          g.flash = 1;
          sfx.tone(523, 0.12, 'triangle', 0.16);
          sfx.tone(659, 0.14, 'triangle', 0.16, undefined, 0.1);
          toast(`Floor ${g.floor}/${MAX_FLOORS} — It got faster! Find 3 new Seals.`, 3.4);
          return;
        }
        win();
        return;
      } else if (st.pressed.has('e')) {
        toast(`The door is sealed. Still missing ${3 - g.sigilsGot} Seals.`, 2.2);
        sfx.tone(160, 0.2, 'square', 0.12, 110);
      }
    }
    if (st.pressed.has('Escape') || st.pressed.has('p')) {
      g.phase = 'pause';
      sfx.drone(false);
      st.pressed.clear();
      return;
    }
    void now;
  }

  // ---------- render ----------
  function drawSigil(x: number, y: number, t: number) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.save();
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 46 + pulse * 10);
    rg.addColorStop(0, 'rgba(255, 214, 110, .55)');
    rg.addColorStop(1, 'rgba(255, 190, 80, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 56, 0, TAU);
    ctx.fill();
    ctx.translate(x, y + Math.sin(t * 2.2) * 3);
    ctx.rotate(Math.sin(t * 1.4) * 0.25);
    ctx.shadowColor = '#ffcf5e';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    const dg = ctx.createLinearGradient(-14, -18, 14, 18);
    dg.addColorStop(0, '#fff6d8');
    dg.addColorStop(0.5, '#ffc94a');
    dg.addColorStop(1, '#d8791f');
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a3d0e';
    ctx.font = `900 15px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 1);
    ctx.restore();
  }

  function drawBattery(x: number, y: number, t: number) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4 + x);
    ctx.save();
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 36);
    rg.addColorStop(0, 'rgba(110, 255, 180, .4)');
    rg.addColorStop(1, 'rgba(110, 255, 180, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, TAU);
    ctx.fill();
    ctx.translate(x, y + Math.sin(t * 3 + x) * 2);
    rr(ctx, -9, -15, 18, 30, 4);
    ctx.fillStyle = '#16261f';
    ctx.fill();
    ctx.strokeStyle = `rgba(140, 255, 190, ${0.7 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    rr(ctx, -4, -19, 8, 5, 2);
    ctx.fillStyle = '#8effc0';
    ctx.fill();
    ctx.fillStyle = '#8effc0';
    ctx.font = `900 16px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', 0, 1);
    ctx.restore();
  }

  function drawCharm(x: number, y: number, t: number) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + x);
    ctx.save();
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 36);
    rg.addColorStop(0, 'rgba(190, 150, 255, .45)');
    rg.addColorStop(1, 'rgba(150, 110, 255, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, TAU);
    ctx.fill();
    ctx.translate(x, y + Math.sin(t * 2.6 + x) * 3);
    ctx.rotate(Math.sin(t * 1.7) * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fillStyle = '#2a1b45';
    ctx.fill();
    ctx.strokeStyle = `rgba(210, 180, 255, ${0.7 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e8d9ff';
    ctx.font = `900 15px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('☯', 0, 1);
    ctx.restore();
  }

  function drawExit(x: number, y: number, t: number) {
    const open = g.sigilsGot >= 3;
    const pulse = 0.5 + 0.5 * Math.sin(t * (open ? 6 : 2.5));
    ctx.save();
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 70 + pulse * 16);
    if (open) {
      rg.addColorStop(0, 'rgba(255, 150, 70, .75)');
      rg.addColorStop(0.5, 'rgba(255, 90, 50, .3)');
      rg.addColorStop(1, 'rgba(255, 90, 50, 0)');
    } else {
      rg.addColorStop(0, 'rgba(160, 60, 60, .35)');
      rg.addColorStop(1, 'rgba(160, 60, 60, 0)');
    }
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 84, 0, TAU);
    ctx.fill();
    rr(ctx, x - 19, y - 26, 38, 52, 6);
    const dg = ctx.createLinearGradient(x, y - 26, x, y + 26);
    if (open) {
      dg.addColorStop(0, '#ffe3a8');
      dg.addColorStop(0.5, '#ff9b45');
      dg.addColorStop(1, '#c2401e');
    } else {
      dg.addColorStop(0, '#5a2c2c');
      dg.addColorStop(1, '#2a1414');
    }
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = open ? '#fff0c8' : '#7a4a4a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = open ? '#5a2410' : '#9a7a7a';
    ctx.font = `900 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(open ? '↑' : '🔒', x, y);
    ctx.restore();
  }

  function drawPlayerAndEntity(t: number) {
    // world space: the caller already applied camera translate + zoom
    const p = g.player;
    const px = p.x, py = p.y;
    // entity
    const e = g.ent;
    const ex = e.x, ey = e.y;
    const wob = Math.sin(t * 7) * 2;
    ctx.save();
    ctx.translate(ex, ey);
    const monsterSpec = ANIME_PRESETS.find((pp) => pp.id === 'arcade-monster')!;
    ctx.save();
    ctx.globalAlpha = 0.9;
    drawAnimeChar(ctx, monsterSpec, 0, 0, 46, { pose: 'idle', facing: 'right', t, cache: false });
    ctx.restore();
    ctx.restore();

    // player
    ctx.save();
    ctx.translate(px, py);
    const playerSpec = ANIME_PRESETS.find((pp) => pp.id === 'gta-civilian')!;
    drawAnimeChar(ctx, playerSpec, 0, 0, 26, { pose: 'idle', facing: 'right', t, cache: false });
    ctx.restore();
    ctx.restore();
  }

  function render(t: number) {
    if (!g.world) return;
    backdrop(ctx, W, H, '#05060d', '#04040a');
    const p = g.player;
    const shakeX = g.shake > 0 ? rand(-g.shake, g.shake) : 0, shakeY = g.shake > 0 ? rand(-g.shake, g.shake) : 0;
    const camX = g.camX + shakeX, camY = g.camY + shakeY;
    const px = (p.x - g.camX) * Z, py = (p.y - g.camY) * Z;
    const dEntR = Math.hypot(g.ent.x - p.x, g.ent.y - p.y);
    const nearR = g.ent.alertT > 0 ? clamp(1 - dEntR / 520, 0, 1) : 0;
    const flick = 0.93 + 0.05 * Math.sin(t * 13) + 0.03 * Math.sin(t * 29 + 1.3);
    let flashR = (230 + 500 * (p.battery / 100)) * flick;
    // the closer It gets, the more the lamp stutters
    flashR *= 1 - 0.4 * nearR * clamp(Math.sin(t * 29 + 2 * Math.sin(t * 7)), 0, 1);
    if (p.battery <= 0) flashR = 0;
    else if (p.battery < 18) flashR *= 0.8 + 0.2 * Math.sin(t * 34);

    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.scale(Z, Z);
    ctx.translate(-g.camX, -g.camY);
    ctx.drawImage(g.world, g.camX, g.camY, VW, VH, g.camX, g.camY, VW, VH);
    drawExit(g.exit.x, g.exit.y, t);
    for (const s of g.sigils) if (!s.taken) drawSigil(s.x, s.y, t);
    for (const b of g.bats) if (!b.taken) drawBattery(b.x, b.y, t);
    for (const c of g.charms) if (!c.taken) drawCharm(c.x, c.y, t);
    drawPlayerAndEntity(t);
    parts.draw(ctx);
    ctx.restore();

    // visibility polygon: cone
    const pts: [number, number][] = [];
    if (flashR > 20) {
      const half = 0.5, N = 110;
      for (let i = 0; i <= N; i++) {
        const a = p.dir - half + (2 * half * i) / N;
        const d = castRay(p.x, p.y, a, flashR);
        pts.push([px + Math.cos(a) * d * Z, py + Math.sin(a) * d * Z]);
      }
    }
    const amb: [number, number][] = [];
    {
      const N = 44, R = 190;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU;
        const d = castRay(p.x, p.y, a, R);
        amb.push([px + Math.cos(a) * d * Z, py + Math.sin(a) * d * Z]);
      }
    }

    // build light mask
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = 'rgba(3, 3, 10, 0.975)';
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    if (pts.length) {
      const gr = lctx.createRadialGradient(px, py, 12 * Z, px, py, flashR * Z);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(0.55, 'rgba(0,0,0,.92)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.moveTo(px, py);
      for (const q of pts) lctx.lineTo(q[0], q[1]);
      lctx.closePath();
      lctx.fill();
    }
    {
      const ga = lctx.createRadialGradient(px, py, 4 * Z, px, py, 190 * Z);
      ga.addColorStop(0, 'rgba(0,0,0,.97)');
      ga.addColorStop(0.6, 'rgba(0,0,0,.62)');
      ga.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = ga;
      lctx.beginPath();
      lctx.moveTo(amb[0][0], amb[0][1]);
      for (const q of amb) lctx.lineTo(q[0], q[1]);
      lctx.closePath();
      lctx.fill();
    }
    // faint lights at objects so player can spot them
    const glow = (x: number, y: number, r: number, a: number) => {
      const gx = (x - g.camX) * Z, gy = (y - g.camY) * Z;
      const rs = r * Z;
      if (gx < -rs || gy < -rs || gx > W + rs || gy > H + rs) return;
      const gr = lctx.createRadialGradient(gx, gy, 2, gx, gy, rs);
      gr.addColorStop(0, `rgba(0,0,0,${a})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.arc(gx, gy, rs, 0, TAU);
      lctx.fill();
    };
    for (const s of g.sigils) if (!s.taken) glow(s.x, s.y, 54, 0.75);
    for (const b of g.bats) if (!b.taken) glow(b.x, b.y, 40, 0.6);
    for (const c of g.charms) if (!c.taken) glow(c.x, c.y, 42, 0.65);
    glow(g.exit.x, g.exit.y, g.sigilsGot >= 3 ? 100 : 56, g.sigilsGot >= 3 ? 0.85 : 0.55);

    ctx.drawImage(lightCv, 0, 0);

    // warm cone tint
    if (pts.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gt = ctx.createRadialGradient(px, py, 20 * Z, px, py, flashR * Z);
      gt.addColorStop(0, 'rgba(255, 224, 160, .22)');
      gt.addColorStop(0.6, 'rgba(255, 210, 130, .1)');
      gt.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = gt;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (const q of pts) ctx.lineTo(q[0], q[1]);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // hallucination figure: pale, silent, gone in a blink
    if (g.hallucT > 0) {
      const hx = (g.hallucX - g.camX) * Z, hy = (g.hallucY - g.camY) * Z;
      const a = clamp(g.hallucT / 0.28, 0, 1) * 0.9;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(1.35, 1.35);
      ctx.globalAlpha = a;
      ctx.translate(-hx, -hy);
      ctx.shadowColor = 'rgba(200, 210, 255, .55)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#06060b';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 8, 17, 36, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx, hy - 26, 13, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(238, 234, 222, .95)';
      ctx.beginPath();
      ctx.arc(hx, hy - 26, 10, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a0505';
      for (const s of [-3.6, 3.6]) {
        ctx.beginPath();
        ctx.ellipse(hx + s, hy - 27, 2.6, 3.6, 0, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(hx, hy - 18, 3, 2 + Math.abs(Math.sin(t * 55)) * 2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // entity eyes glow in darkness
    {
      const d = Math.hypot(g.ent.x - p.x, g.ent.y - p.y);
      if (d < 560) {
        const a = clamp(1 - d / 560, 0, 1) * (g.ent.alertT > 0 ? 0.95 : 0.55);
        const ex = (g.ent.x - g.camX) * Z, ey = (g.ent.y - g.camY) * Z - 16 * Z + Math.sin(t * 7) * 2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of [-5 * Z, 5 * Z]) {
          const rg = ctx.createRadialGradient(ex + s, ey, 0, ex + s, ey, 9 * Z);
          rg.addColorStop(0, `rgba(255, 70, 60, ${a})`);
          rg.addColorStop(1, 'rgba(255, 40, 40, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(ex + s, ey, 9 * Z, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.restore(); // shake

    // post fx: fear tint, near-entity blood vignette, glitch, grain, vignette
    if (nearR > 0.05) {
      const a = clamp(nearR * (0.42 + 0.26 * Math.sin(t * 9)), 0, 1);
      const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, H * 0.75);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(0.65, `rgba(140, 0, 0, ${Math.max(0, a * 0.32)})`);
      rg.addColorStop(1, `rgba(190, 0, 0, ${Math.max(0, a)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }
    if (g.huntT > 0 || g.glitch > 0) {
      const amp = (g.glitch + g.huntT) * 26;
      for (let i = 0; i < 7; i++) {
        const sy = rand(0, H), sh = rand(2, 18), dx = rand(-amp, amp);
        ctx.drawImage(st.canvas, 0, sy, W, sh, dx, sy, W, sh);
      }
      ctx.fillStyle = `rgba(255, 30, 30, ${0.05 + 0.09 * Math.abs(Math.sin(t * 24))})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (g.fear > 20) {
      const a = ((g.fear - 20) / 80) * (0.16 + 0.08 * Math.sin(t * (5 + g.fear / 12)));
      const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.78);
      rg.addColorStop(0, 'rgba(120, 0, 0, 0)');
      rg.addColorStop(1, `rgba(150, 0, 0, ${Math.max(0, a)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }
    if (g.flash > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${clamp(g.flash, 0, 1)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (!grainPat) grainPat = ctx.createPattern(noiseCv, 'repeat');
    if (grainPat) {
      ctx.save();
      ctx.globalAlpha = 0.36;
      ctx.translate(-Math.floor(rand(0, 160)), -Math.floor(rand(0, 160)));
      ctx.fillStyle = grainPat;
      ctx.fillRect(0, 0, W + 160, H + 160);
      ctx.restore();
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.86);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.82)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // HUD
    motes(ctx, W, H, t, { colors: ['#c9d6e0', '#9fb4c8'], n: 16, seed: 67, rise: 6 });
    drawHud(t);
    if (g.phase === 'scare') drawScare(t);
    else if (g.phase === 'pause') drawPause();
    else if (g.phase === 'win' || g.phase === 'lose') drawEnd();
    renderFx(t);
  }

  function bar(x: number, y: number, w: number, h: number, v: number, c1: string, c2: string, label: string) {
    glass(ctx, x, y, w, h + 16, 8, { top: 'rgba(26,32,48,.8)', fill: 'rgba(6,8,18,.74)', bottom: 'rgba(4,5,12,.84)', border: 'rgba(160,190,230,.2)', shadow: 0 });
    ctx.fillStyle = 'rgba(220, 228, 255, .75)';
    ctx.font = `700 11px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x + 8, y + 13);
    rr(ctx, x + 70, y + 5, w - 78, 9, 4.5);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
    if (v > 0.01) {
      rr(ctx, x + 70, y + 5, Math.max(6, (w - 78) * clamp(v, 0, 1)), 9, 4.5);
      const gr = ctx.createLinearGradient(x + 70, y, x + w, y);
      gr.addColorStop(0, c1);
      gr.addColorStop(1, c2);
      ctx.fillStyle = gr;
      ctx.fill();
    }
  }

  function drawHud(t: number) {
    // sigils
    glass(ctx, 18, 16, 120, 40, 12, { top: 'rgba(26,32,48,.8)', fill: 'rgba(6,8,18,.74)', bottom: 'rgba(4,5,12,.84)', border: 'rgba(255,170,110,.24)', shadow: 0 });
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 38, y = 36;
      const got = i < g.sigilsGot;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = got ? '#ffc94a' : 'rgba(255,255,255,.13)';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.strokeStyle = got ? '#fff3c4' : 'rgba(255,255,255,.3)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-8, -8, 16, 16);
      ctx.restore();
    }
    bar(18, 64, 220, 16, g.player.battery / 100, '#7dffb2', '#2ecc8f', 'LIGHT');
    bar(18, 96, 220, 16, g.player.stamina / 100, '#9ecbff', '#4a8fe8', 'STAMINA');
    bar(18, 128, 220, 16, g.fear / 100, '#ff6b6b', '#b3202e', 'FEAR');
    // objective
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const floorTag = `Floor ${g.floor}/${MAX_FLOORS}  ·  `;
    const obj = floorTag + (g.sigilsGot < 3 ? `Find 3 Seals to open the exit  ·  ${g.sigilsGot}/3` : '3 SEALS FOUND — run to the exit!');
    ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    const tw = ctx.measureText(obj).width + 36;
    const done = g.sigilsGot >= 3;
    ctx.save();
    if (done) {
      ctx.shadowColor = 'rgba(255,170,60,.75)';
      ctx.shadowBlur = 18;
    }
    glass(ctx, W / 2 - tw / 2, 16, tw, 36, 12, {
      top: done ? 'rgba(96,50,20,.9)' : 'rgba(26,32,48,.8)',
      fill: done ? 'rgba(48,22,10,.86)' : 'rgba(6,8,18,.74)',
      bottom: done ? 'rgba(24,10,6,.92)' : 'rgba(4,5,12,.84)',
      border: done ? 'rgba(255,190,90,.7)' : 'rgba(160,190,230,.22)',
      shadow: 0,
    });
    ctx.restore();
    ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = done ? '#ffc94a' : '#dfe5ff';
    ctx.fillText(obj, W / 2, 35);

    // whisper cooldown
    const cd = g.whisperCd;
    ctx.font = `600 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = cd > 0 ? 'rgba(160,170,220,.5)' : '#c9d2ff';
    ctx.fillText(cd > 0 ? `Whisper (Q): ${cd.toFixed(1)}s` : 'Whisper (Q): ready', W / 2, H - 26);

    // whisper arrow around player
    if (g.whisper.t > 0) {
      const px = g.player.x - g.camX, py = g.player.y - g.camY;
      const a = Math.atan2(g.whisper.dy, g.whisper.dx);
      const alpha = clamp(g.whisper.t / 1.2, 0, 1) * (0.65 + 0.35 * Math.sin(t * 9));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = '#ffcf5e';
      ctx.shadowBlur = 16;
      for (let k = 0; k < 3; k++) {
        const r = 58 + k * 16 + ((t * 60) % 16);
        ctx.beginPath();
        ctx.moveTo(r + 14, 0);
        ctx.lineTo(r - 6, -11);
        ctx.lineTo(r - 6, 11);
        ctx.closePath();
        ctx.globalAlpha = alpha * (1 - k * 0.28);
        ctx.fill();
      }
      ctx.restore();
    }
    // toast
    if (g.toastT > 0) {
      const a = clamp(g.toastT / 0.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
      const w2 = ctx.measureText(g.toast).width + 44;
      glass(ctx, W / 2 - w2 / 2, H - 92, w2, 44, 14, { top: 'rgba(44,36,34,.9)', fill: 'rgba(8,10,22,.86)', bottom: 'rgba(4,5,12,.92)', border: 'rgba(255, 210, 130, .4)', shadow: 10 });
      ctx.fillStyle = '#ffe9b0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.toast, W / 2, H - 69);
      ctx.restore();
    }
    // touch hint at start
    if (g.time < 7 && g.phase === 'play') {
      ctx.save();
      ctx.globalAlpha = clamp(7 - g.time, 0, 1) * 0.8;
      ctx.fillStyle = 'rgba(220, 228, 255, .85)';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('WASD / arrow keys: move · Shift: sprint · Q: whisper direction · E: open door · Esc: pause', W / 2, H - 50);
      ctx.restore();
    }
  }

  function drawScare(t: number) {
    ctx.save();
    // black/red flash
    ctx.fillStyle = Math.floor(t * 18) % 2 === 0 ? 'rgba(20, 0, 0, .9)' : 'rgba(120, 0, 0, .82)';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2 + rand(-18, 18), H / 2 + rand(-14, 14));
    // face
    const zk = 1 - clamp(g.scareT / 1.25, 0, 1);
    const sc = (0.6 + zk * 0.8) * (1 + Math.sin(t * 30) * 0.035);
    ctx.scale(sc, sc);
    if (g.scareT > 1.17) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillRect(-W, -H, W * 2, H * 2);
    }
    ctx.fillStyle = '#d8d2c4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 150, 200, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(20, 14, 14, .85)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 62, -34, 42, 56 + Math.sin(t * 40 + s) * 6, s * 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ff3b30';
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 30;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 62 + rand(-5, 5), -30 + rand(-5, 5), 10, 0, TAU);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0505';
    ctx.beginPath();
    const mw = 92 + Math.sin(t * 44) * 10;
    ctx.ellipse(0, 104, mw, 52 + Math.sin(t * 33) * 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e9e2d2';
    const rows = 12;
    for (let i = 0; i < rows; i++) {
      const x = -mw + 14 + (i * (mw * 2 - 28)) / (rows - 1);
      ctx.beginPath();
      ctx.moveTo(x - 8, 62);
      ctx.lineTo(x + 8, 62);
      ctx.lineTo(x + 3 + rand(-3, 3), 104 + rand(-8, 8));
      ctx.closePath();
      ctx.fill();
    }
    // claw marks
    ctx.strokeStyle = 'rgba(170, 14, 14, .62)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let c = 0; c < 4; c++) {
      const x0 = -210 + c * 140;
      ctx.beginPath();
      ctx.moveTo(x0, -260);
      ctx.quadraticCurveTo(x0 + 34, 0, x0 - 12, 260);
      ctx.stroke();
    }
    // noise bars
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(255,255,255,${rand(0.05, 0.2)})`;
      ctx.fillRect(-W, rand(-H, H), W * 2, rand(2, 14));
    }
    ctx.restore();
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 5, 12, .72)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 300, 150, 600, 330, 26, { top: 'rgba(34,32,46,.92)', fill: 'rgba(10,10,18,.9)', bottom: 'rgba(4,4,8,.95)', border: 'rgba(255,120,80,.4)', glow: 'rgba(255,90,60,.2)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, 'PAUSED', W / 2, 250, { size: 46, color: '#fff2ec', glow: '#ff5a3c', blur: 26 });
    ctx.fillStyle = '#a9b0d6';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('It is still waiting for you in the dark…', W / 2, 292);
    drawButton(ctx, resumeBtn, '▶  Continue', { hover: inRect(resumeBtn, st.ptr.x, st.ptr.y), size: 20 });
    drawButton(ctx, quitBtn, '🏠  Main menu', { hover: inRect(quitBtn, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 19 });
    ctx.restore();
  }

  function drawEnd() {
    const won = g.phase === 'win';
    ctx.save();
    ctx.fillStyle = won ? 'rgba(8, 8, 14, .78)' : 'rgba(16, 2, 2, .82)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 360, 140, 720, 420, 26, {
      top: won ? 'rgba(70,54,24,.92)' : 'rgba(70,22,22,.92)',
      fill: won ? 'rgba(12,12,18,.9)' : 'rgba(16,6,8,.9)',
      bottom: 'rgba(4,4,8,.95)',
      border: won ? 'rgba(255,210,100,.7)' : 'rgba(255,90,90,.55)',
      glow: won ? 'rgba(255,190,80,.35)' : 'rgba(255,60,60,.3)',
      shadow: 36,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, won ? 'YOU ESCAPED!' : 'YOU LOST', W / 2, 250, { size: 52, color: won ? '#ffd166' : '#ff6b6b', glow: won ? '#ffb020' : '#ff2a2a', blur: 28 });
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(won ? 'The light at the end led you out of the dark.' : g.loseReason, W / 2, 296);
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    const mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
    ctx.fillText(`Time: ${mm}:${String(ss).padStart(2, '0')}  ·  Floor ${g.floor}/${MAX_FLOORS}  ·  Seals: ${g.sigilsGot}/3  ·  Battery: ${Math.round(g.player.battery)}%`, W / 2, 336);
    drawButton(ctx, againBtn, won ? '🔁  Play again' : '🔁  Try again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: won ? ['#7a5a12', '#d8a020'] : ['#7a1d1d', '#d83a3a'], size: 19 });
    drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 19 });
    ctx.restore();
  }

  function drawMenu(t: number) {
    // the AI corridor is painted by the main loop; here we add glass UI and flickering title
    const flick = Math.sin(t * 11) > 0.92 ? 0.35 : 1;
    // letterbox bars for a cinematic frame
    ctx.fillStyle = 'rgba(2,2,6,.78)';
    ctx.fillRect(0, 0, W, 54);
    ctx.fillRect(0, H - 54, W, 54);
    // title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = flick;
    ctx.shadowColor = '#ff5a3c';
    ctx.shadowBlur = 40;
    ctx.fillStyle = '#ffe9dc';
    ctx.font = `900 78px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('LIGHT', W / 2 + 2, 178);
    ctx.fillStyle = '#ff6b4a';
    ctx.fillText('END OF THE ROAD', W / 2, 260);
    ctx.restore();
    // glass strip behind the story text
    glass(ctx, W / 2 - 530, 286, 1060, 196, 22, { top: 'rgba(26,32,48,.6)', fill: 'rgba(6,8,14,.52)', bottom: 'rgba(4,5,10,.68)', border: 'rgba(255,120,80,.24)', shadow: 26 });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d6dcf5';
    ctx.font = `500 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    const lines = [
      'You wake up in a maze with no way out. The flashlight has one bar of battery left.',
      'Something wanders in the dark. It hears your footsteps.',
      'Find 3 Seals to open the exit. Pick up batteries to keep the light. Don’t let It touch you.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 312 + i * 30));
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('WASD / ← ↑ ↓ → to move  ·  Shift to sprint (costs stamina, makes noise)  ·  Q whisper direction  ·  Esc pause', W / 2, 420);
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Turn on sound for the best experience. Headphones recommended. Keyboard required.', W / 2, 452);
    drawButton(ctx, startBtn, '🔦  Step into the dark', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#8a2a14', '#e0502a'], size: 22 });
    // cursor flicker light
    if (st.ptr.x > 0) {
      const rg = ctx.createRadialGradient(st.ptr.x, st.ptr.y, 2, st.ptr.x, st.ptr.y, 90);
      rg.addColorStop(0, 'rgba(255, 210, 150, .1)');
      rg.addColorStop(1, 'rgba(255, 210, 150, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(st.ptr.x - 90, st.ptr.y - 90, 180, 180);
    }
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'menu') {
      // clicks
      for (const c of st.clicks) {
        if (inRect(startBtn, c.x, c.y)) {
          newGame();
          startPlay();
        }
      }
      drawScene(ctx, BG_IMG, W, H, t, { dim: 0.34, drift: 20, zoom: 1.18 });
      // corridor light stutters
      if (Math.sin(t * 13) > 0.9) {
        ctx.fillStyle = 'rgba(2,3,8,.2)';
        ctx.fillRect(0, 0, W, H);
      }
      motes(ctx, W, H, t, { colors: ['#8fa6ba', '#c9d6e0', '#ff8a6a'], n: 40, seed: 61, rise: 9 });
      drawMenu(t);
      vignette(ctx, W, H, 0.8);
      grain(ctx, W, H, t, 0.07);
      renderFx(t);
      st.endFrame();
      return;
    }
    if (g.phase === 'pause') {
      for (const c of st.clicks) {
        if (inRect(resumeBtn, c.x, c.y)) {
          g.phase = 'play';
          sfx.drone(true, 52, 0.085);
          st.pressed.clear();
        } else if (inRect(quitBtn, c.x, c.y)) {
          g.phase = 'menu';
          g.world = null;
        }
      }
      if (st.pressed.has('Escape') || st.pressed.has('p')) {
        g.phase = 'play';
        sfx.drone(true, 52, 0.085);
        st.pressed.clear();
      }
      render(t);
      st.endFrame();
      return;
    }
    if (g.phase === 'win' || g.phase === 'lose') {
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) {
          newGame();
          startPlay();
          break;
        }
        if (inRect(menuBtn, c.x, c.y)) {
          g.phase = 'menu';
          g.world = null;
          break;
        }
      }
      render(t);
      st.endFrame();
      return;
    }
    update(dt, t);
    render(t);
    st.endFrame();
  });
  return () => {
    stop();
    sfx.drone(false);
    fx.dispose();
    st.destroy();
  };
  void store;
  void fmt;
  void Particles;
  void backdrop;
  void TILE;
}
