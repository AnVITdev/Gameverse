// GTA6: Neon City — pure logic: open city top-down 2000m, walking/driving with drift,
// traffic, pedestrians, police chases according to wanted level 1–5, 2-way delivery mission.

export const CITY = 3000;
export const CELL = 500;
/** Number of street squares in each direction (6×6 grid). */ 
export const GRID = 6;
export const ROAD_HALF = 50;
/** Center of major roads along x and y axis (6×6 grid). */ 
export const ROAD_LINES = [250, 750, 1250, 1750, 2250, 2750];
export const PLAYER_R = 12;
export const CAR_R = 24;
export const PLAYER_SPEED = 195;
export const PLAYER_HP = 100;
export const CAR_HP = 100;
export const COP_R = 15;
export const COP_HP = 60;
export const PED_R = 9;
export const MAX_WANTED = 5;
/** Distance from the center of the road to the pedestrian sidewalk (enough inside the road, outside the building). */ 
export const SIDEWALK = ROAD_HALF - 12;
export const WANTED_COOLDOWN = 14;
export const TRAFFIC_COUNT = 18;
export const PED_COUNT = 40;
export const DAY_LEN = 150;
export const MISSION_TIME = 42;
export const MISSION_REWARD = [500, 800, 1200, 1800, 2600];

// xe
export const MAX_SPEED = 540;
export const ACCEL = 400;
export const BRAKE = 720;
export const REV_ACCEL = 260;
export const REV_MAX = 190;
export const TURN = 2.9;
export const GRIP = 9.5;
export const DRIFT_GRIP = 1.6;

export interface Box { x: number; y: number; w: number; h: number }
export type BuildingKind = 'tower' | 'shop' | 'hotel' | 'police' | 'garage' | 'park';
export interface Building extends Box { kind: BuildingKind; hue: number; solid: boolean }

// Building layout in each street block (local coordinates 400×400).
const LAYOUTS: Box[][] = [
  [{ x: 0, y: 0, w: 400, h: 170 }, { x: 0, y: 190, w: 190, h: 210 }, { x: 210, y: 190, w: 190, h: 210 }],
  [{ x: 0, y: 0, w: 180, h: 400 }, { x: 200, y: 0, w: 200, h: 190 }, { x: 200, y: 210, w: 200, h: 190 }],
  [{ x: 0, y: 0, w: 400, h: 120 }, { x: 0, y: 140, w: 120, h: 260 }, { x: 140, y: 140, w: 260, h: 260 }],
  [{ x: 0, y: 0, w: 190, h: 190 }, { x: 210, y: 0, w: 190, h: 190 }, { x: 0, y: 210, w: 400, h: 190 }],
];

function blockOrigin(gx: number, gy: number): { x: number; y: number } {
  return { x: gx * CELL + 300, y: gy * CELL + 300 };
}

/** Special cells: parks, police stations, garages. */ 
const PARKS: [number, number][] = [[1, 1], [4, 1], [1, 4]];
const GARAGES: [number, number][] = [[0, 3], [3, 4], [4, 4]];
const POLICE_CELL: [number, number] = [2, 2];

function buildCity(): Building[] {
  const out: Building[] = [];
  for (let gy = 0; gy < GRID - 1; gy++) {
    for (let gx = 0; gx < GRID - 1; gx++) {
      const o = blockOrigin(gx, gy);
      if (PARKS.some(([px, py]) => px === gx && py === gy)) {
        out.push({ x: o.x, y: o.y, w: 400, h: 400, kind: 'park', hue: 140, solid: false });
        continue;
      }
      if (gx === POLICE_CELL[0] && gy === POLICE_CELL[1]) {
        out.push({ x: o.x, y: o.y, w: 400, h: 300, kind: 'police', hue: 215, solid: true });
        continue;
      }
      if (GARAGES.some(([px, py]) => px === gx && py === gy)) {
        out.push({ x: o.x, y: o.y, w: 190, h: 400, kind: 'garage', hue: 30, solid: true });
        out.push({ x: o.x + 210, y: o.y, w: 190, h: 190, kind: 'shop', hue: (gx * 53 + gy * 97 + 210) % 360, solid: true });
        out.push({ x: o.x + 210, y: o.y + 210, w: 190, h: 190, kind: 'tower', hue: (gx * 53 + gy * 97 + 150) % 360, solid: true });
        continue;
      }
      const layout = LAYOUTS[(gx * 3 + gy * 5) % LAYOUTS.length];
      layout.forEach((r, i) => {
        const kinds: BuildingKind[] = ['tower', 'shop', 'hotel'];
        const kind = kinds[(gx + gy + i) % 3];
        out.push({ x: o.x + r.x, y: o.y + r.y, w: r.w, h: r.h, kind, hue: (gx * 47 + gy * 89 + i * 71) % 360, solid: true });
      });
    }
  }
  return out;
}

export const BUILDINGS: Building[] = buildCity();
export const POLICE_POINT = { x: 1250, y: 1250 };
export const PARK_POINT = { x: 750, y: 750 };

export function onRoad(x: number, y: number): boolean {
  for (const l of ROAD_LINES) {
    if (Math.abs(x - l) <= ROAD_HALF || Math.abs(y - l) <= ROAD_HALF) return true;
  }
  return false;
}

/** Returns the nearest solid building that the circle (x,y,r) touches, or null. */ 
export function hitSolid(x: number, y: number, r: number): Building | null {
  for (const b of BUILDINGS) {
    if (!b.solid) continue;
    if (x + r < b.x || x - r > b.x + b.w || y + r < b.y || y - r > b.y + b.h) continue;
    const nx = Math.max(b.x, Math.min(x, b.x + b.w));
    const ny = Math.max(b.y, Math.min(y, b.y + b.h));
    if ((nx - x) ** 2 + (ny - y) ** 2 < r * r) return b;
  }
  return null;
}

/** Push the circle off the building; returns { x, y, hit }. */ 
export function resolveCircle(x: number, y: number, r: number): { x: number; y: number; hit: boolean } {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of BUILDINGS) {
      if (!b.solid) continue;
      const nx = Math.max(b.x, Math.min(x, b.x + b.w));
      const ny = Math.max(b.y, Math.min(y, b.y + b.h));
      let dx = x - nx, dy = y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        x = nx + (dx / d) * r;
        y = ny + (dy / d) * r;
      } else {
        // center is inside the building: push to the nearest edge
        const dl = x - b.x, dr = b.x + b.w - x, dt = y - b.y, db = b.y + b.h - y;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) x = b.x - r;
        else if (m === dr) x = b.x + b.w + r;
        else if (m === dt) y = b.y - r;
        else y = b.y + b.h + r;
      }
      dx = 0; dy = 0;
    }
  }
  x = Math.max(r, Math.min(CITY - r, x));
  y = Math.max(r, Math.min(CITY - r, y));
  return { x, y, hit };
}

/** Nearest road point (used for recovery/targeting). */ 
export function nearestRoadPoint(x: number, y: number): { x: number; y: number } {
  let best = ROAD_LINES[0], bestD = Infinity;
  for (const l of ROAD_LINES) {
    const d = Math.abs(x - l);
    if (d < bestD) { bestD = d; best = l; }
  }
  let bestY = ROAD_LINES[0], bestDY = Infinity;
  for (const l of ROAD_LINES) {
    const d = Math.abs(y - l);
    if (d < bestDY) { bestDY = d; bestY = l; }
  }
  if (bestD <= bestDY) return { x: best, y: Math.max(0, Math.min(CITY, y)) };
  return { x: Math.max(0, Math.min(CITY, x)), y: bestY };
}

export interface Ped {
  x: number; y: number; dir: 0 | 1 | 2 | 3; speed: number; color: string;
  downT: number; vx: number; vy: number;
}
export interface Cop { x: number; y: number; vx: number; vy: number; ang: number; hp: number; shootT: number; flash: number }
export interface Traffic { axis: 0 | 1; dir: 1 | -1; line: number; x: number; y: number; speed: number; color: string }
export interface Tracer { x1: number; y1: number; x2: number; y2: number; t: number; life: number; color: string }
export interface Mission { idx: number; stage: number; x: number; y: number; time: number; timeMax: number }
export interface Car { x: number; y: number; ang: number; vx: number; vy: number; hp: number; occupied: boolean; dead: boolean; respawnT: number; color: string }
export interface Player { x: number; y: number; ang: number; hp: number; onFoot: boolean; fireCd: number; hurtT: number }
export interface StepIn { dx: number; dy: number; aim: number; fire: boolean; enterCar: boolean; handbrake: boolean }
export interface StepEvents {
  gunshot: boolean; copShot: boolean; hitCop: boolean; killedCop: boolean; pedHit: boolean; crash: boolean;
  explode: boolean; enterCar: boolean; exitCar: boolean; cash: boolean; missionDone: boolean; missionFail: boolean;
  hurt: boolean; wantedUp: boolean; wantedDown: boolean;
  copHit: boolean;/// police officer was shot (not killed)
}
export interface CityState {
  t: number; clock: number; player: Player; car: Car; peds: Ped[]; cops: Cop[]; traffic: Traffic[]; tracers: Tracer[];
  wanted: number; seenT: number; bumpCd: number; mission: Mission; money: number; missionsDone: number;
  over: null | 'wasted' | 'busted'; ev: StepEvents;
}

export const PED_COLORS = ['#f472b6', '#38bdf8', '#fbbf24', '#a3e635', '#c084fc', '#fb923c', '#e2e8f0'];
export const CAR_COLORS = ['#38bdf8', '#f472b6', '#fbbf24', '#a3e635', '#c084fc', '#94a3b8', '#fb7185'];
export const COP_COLOR = '#3b82f6';

export function emptyEvents(): StepEvents {
  return {
    gunshot: false, copShot: false, hitCop: false, killedCop: false, pedHit: false, crash: false, explode: false,
    enterCar: false, exitCar: false, cash: false, missionDone: false, missionFail: false, hurt: false, wantedUp: false,
    wantedDown: false, copHit: false,
  };
}

/** Night degree 0 (day) → 1 (deep night). clock 0 = 06:00, 0.5 = 18:00. */ 
export function nightFactor(clock: number): number {
  const c = ((clock % 1) + 1) % 1;
  if (c < 0.25) return 0; // 06:00–12:00
  if (c < 0.4) return 0;/// 12:00–15:36 is not yet dark
  if (c < 0.55) return (c - 0.4) / 0.15;/// sunset 15:36–19:12
  if (c < 0.9) return 1;/// night
  return 1 - (c - 0.9) / 0.1;/// dawn 03:36–06:00
}

function pickFarPoint(px: number, py: number, minD: number, rng: () => number): { x: number; y: number } {
  for (let i = 0; i < 30; i++) {
    const x = ROAD_LINES[Math.floor(rng() * ROAD_LINES.length)];
    const y = ROAD_LINES[Math.floor(rng() * ROAD_LINES.length)];
    if ((x - px) ** 2 + (y - py) ** 2 >= minD * minD) return { x, y };
  }
  return { x: ROAD_LINES[(ROAD_LINES.length - 1)], y: ROAD_LINES[ROAD_LINES.length - 1] };
}

function spawnCop(s: CityState, rng: () => number): Cop {
  const p = pickFarPoint(s.player.x, s.player.y, 520, rng);
  const a = rng() * Math.PI * 2;
  return { x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, vx: 0, vy: 0, ang: a, hp: COP_HP, shootT: 0.6 + rng() * 0.8, flash: 0 };
}

function makePed(rng: () => number): Ped {
  const axis = rng() < 0.5 ? 0 : 1;
  const line = ROAD_LINES[Math.floor(rng() * ROAD_LINES.length)];
  const side = rng() < 0.5 ? 1 : -1;
  const pos = 120 + rng() * (CITY - 240);
  const dir = (axis === 0 ? (side === 1 ? 1 : 3) : side === 1 ? 0 : 2) as Ped['dir'];
  const off = side * SIDEWALK;
  return {
    x: axis === 0 ? pos : line + off, y: axis === 0 ? line + off : pos, dir, speed: 46 + rng() * 30,
    color: PED_COLORS[Math.floor(rng() * PED_COLORS.length)], downT: 0, vx: 0, vy: 0,
  };
}

export function newCity(rng: () => number = Math.random): CityState {
  const s: CityState = {
    t: 0, clock: 0.36,
    player: { x: 250, y: 250, ang: 0, hp: PLAYER_HP, onFoot: true, fireCd: 0, hurtT: 0 },
    car: { x: 290, y: 226, ang: 0, vx: 0, vy: 0, hp: CAR_HP, occupied: false, dead: false, respawnT: 0, color: '#ff3d7f' },
    peds: [], cops: [], traffic: [], tracers: [],
    wanted: 0, seenT: 0, bumpCd: 0,
    mission: { idx: 0, stage: 0, x: 750, y: 250, time: MISSION_TIME, timeMax: MISSION_TIME },
    money: 0, missionsDone: 0, over: null, ev: emptyEvents(),
  };
  for (let i = 0; i < TRAFFIC_COUNT; i++) {
    const axis: 0 | 1 = i % 2 === 0 ? 0 : 1;
    const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    const line = ROAD_LINES[Math.floor(rng() * ROAD_LINES.length)];
    const pos = 100 + rng() * (CITY - 200);
    s.traffic.push({
      axis, dir, line, x: axis === 0 ? pos : line - dir * 24, y: axis === 0 ? line + dir * 24 : pos,
      speed: 130 + rng() * 90, color: CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)],
    });
  }
  for (let i = 0; i < PED_COUNT; i++) s.peds.push(makePed(rng));
  const first = pickFarPoint(s.player.x, s.player.y, 420, rng);
  s.mission.x = first.x; s.mission.y = first.y;
  return s;
}

export function addWanted(s: CityState, n: number): void {
  const w = Math.max(0, Math.min(MAX_WANTED, s.wanted + n));
  if (w > s.wanted) s.ev.wantedUp = true;
  if (w < s.wanted) s.ev.wantedDown = true;
  s.wanted = w;
  s.seenT = 0;
}

/** Drift jerk zone: |horizontal velocity| compared to vertical velocity (0..1). */ 
export function driftAmount(car: Car): number {
  const sp = Math.hypot(car.vx, car.vy);
  if (sp < 40) return 0;
  const fx = Math.cos(car.ang), fy = Math.sin(car.ang);
  const vf = car.vx * fx + car.vy * fy;
  const vl = -car.vx * fy + car.vy * fx;
  return Math.min(1, Math.abs(vl) / (Math.abs(vf) + 30));
}

export function carSpeed(car: Car): number {
  return Math.hypot(car.vx, car.vy);
}

function stepCar(s: CityState, inp: StepIn, dt: number): void {
  const c = s.car;
  const p = s.player;
  const fx = Math.cos(c.ang), fy = Math.sin(c.ang);
  let vf = c.vx * fx + c.vy * fy;
  let vl = -c.vx * fy + c.vy * fx;
  const fwdIn = -inp.dy;/// W = go to
  if (fwdIn > 0) vf += ACCEL * dt;
  else if (fwdIn < 0) vf -= (vf > 10 ? BRAKE : REV_ACCEL) * dt;
  // rolling friction
  vf *= Math.exp(-(fwdIn === 0 ? 1.1 : 0.25) * dt);
  vf = Math.max(-REV_MAX, Math.min(MAX_SPEED, vf));
  // Horizontal grip: release the handbrake → slide
  const grip = inp.handbrake ? DRIFT_GRIP : GRIP;
  vl *= Math.exp(-grip * dt);
  // Steering according to speed: change the direction of the vehicle but the world speed remains the same
  // (so the car body slides sideways when holding low sideways — drifting with the handbrake)
  const sf = Math.min(1, Math.abs(vf) / 130);
  const turn = inp.dx * TURN * (inp.handbrake ? 1.45 : 1) * sf * (vf >= 0 ? 1 : -1);
  c.ang += turn * dt;
  c.vx = fx * vf - fy * vl;
  c.vy = fy * vf + fx * vl;
  // move + collision
  const r = resolveCircle(c.x + c.vx * dt, c.y + c.vy * dt, CAR_R);
  const impact = carSpeed(c);
  if (r.hit) {
    c.x = r.x; c.y = r.y;
    c.vx *= 0.25; c.vy *= 0.25;
    if (impact > 120) {
      if (s.bumpCd <= 0) { s.ev.crash = true; s.bumpCd = 0.45; }
      if (impact > 240) c.hp -= (impact - 200) * 0.09;
    }
  } else {
    c.x = r.x; c.y = r.y;
  }
  // crush pedestrians
  for (const ped of s.peds) {
    if (ped.downT > 0) continue;
    if ((ped.x - c.x) ** 2 + (ped.y - c.y) ** 2 < (CAR_R + PED_R) ** 2 && impact > 70) {
      ped.downT = 2.6;
      ped.vx = c.vx * 0.6 + (ped.x - c.x) * 3;
      ped.vy = c.vy * 0.6 + (ped.y - c.y) * 3;
      s.ev.pedHit = true;
      addWanted(s, 1);
    }
  }
  // Temple, car stalled
  if (c.hp <= 0) {
    c.hp = 0; c.dead = true; c.respawnT = 6; c.occupied = false;
    c.vx = 0; c.vy = 0;
    s.ev.explode = true;
    p.onFoot = true;
    p.hp = Math.max(1, p.hp - 20);
    const out = resolveCircle(c.x + 46, c.y + 8, PLAYER_R);
    p.x = out.x; p.y = out.y;
    s.ev.exitCar = true;
  }
  p.x = c.x; p.y = c.y;
}

function stepFoot(s: CityState, inp: StepIn, dt: number, rng: () => number): void {
  const p = s.player;
  const len = Math.hypot(inp.dx, inp.dy);
  if (len > 0.01) {
    const nx = inp.dx / Math.max(1, len), ny = inp.dy / Math.max(1, len);
    const r = resolveCircle(p.x + nx * PLAYER_SPEED * dt, p.y + ny * PLAYER_SPEED * dt, PLAYER_R);
    p.x = r.x; p.y = r.y;
    p.ang = Math.atan2(ny, nx);
  }
  // get in the car
  const c = s.car;
  if (!c.dead && (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < 62 ** 2) {
    if (inp.enterCar) {
      c.occupied = true; p.onFoot = false; p.x = c.x; p.y = c.y;
      s.ev.enterCar = true;
    }
  }
  // shooting (hitscan)
  p.fireCd = Math.max(0, p.fireCd - dt);
  if (inp.fire && p.fireCd <= 0) {
    p.fireCd = 0.26;
    p.ang = inp.aim;
    s.ev.gunshot = true;
    const ax = Math.cos(inp.aim), ay = Math.sin(inp.aim);
    let tx = p.x + ax * 320, ty = p.y + ay * 320;
    let best: Cop | null = null, bestD = Infinity;
    for (const cop of s.cops) {
      const dx = cop.x - p.x, dy = cop.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 330) continue;
      const da = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - inp.aim), Math.cos(Math.atan2(dy, dx) - inp.aim)));
      if (da < 0.38 && d < bestD) { bestD = d; best = cop; }
    }
    if (best) {
      tx = best.x; ty = best.y;
      best.hp -= 30; best.flash = 0.25;
      s.ev.hitCop = true;
      if (best.hp <= 0) {
        s.cops.splice(s.cops.indexOf(best), 1);
        s.ev.killedCop = true;
        addWanted(s, 1);
      }
    } else if (s.wanted === 0) addWanted(s, 1);
    s.tracers.push({ x1: p.x + ax * 14, y1: p.y + ay * 14, x2: tx, y2: ty, t: 0, life: 0.12, color: '#ffe680' });
  }
  void rng;
}

function stepCops(s: CityState, dt: number, rng: () => number): void {
  const p = s.player;
  const target = s.car.occupied ? s.car : p;
  for (const cop of s.cops) {
    const dx = target.x - cop.x, dy = target.y - cop.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = 140 + s.wanted * 22;
    // chase closer and keep your distance
    const want = d > 170 ? sp : d < 110 ? -sp * 0.5 : 0;
    const tvx = (dx / d) * want, tvy = (dy / d) * want;
    const k = Math.min(1, dt * 4.5);
    cop.vx += (tvx - cop.vx) * k;
    cop.vy += (tvy - cop.vy) * k;
    const mv = resolveCircle(cop.x + cop.vx * dt, cop.y + cop.vy * dt, COP_R);
    cop.x = mv.x; cop.y = mv.y;
    cop.ang = Math.atan2(dy, dx);
    cop.flash = Math.max(0, cop.flash - dt);
    // open fire
    cop.shootT -= dt;
    if (d < 300 && cop.shootT <= 0) {
      cop.shootT = 1.15 - s.wanted * 0.09 + rng() * 0.4;
      s.ev.copShot = true;
      s.tracers.push({ x1: cop.x + Math.cos(cop.ang) * 14, y1: cop.y + Math.sin(cop.ang) * 14, x2: target.x, y2: target.y, t: 0, life: 0.1, color: '#7dd3fc' });
      const hitChance = 0.42 + s.wanted * 0.03 - (s.car.occupied ? 0.1 : 0);
      if (rng() < hitChance) {
        if (s.car.occupied) {
          s.car.hp -= 6 + s.wanted;
          p.hp -= 1.5 + s.wanted * 0.4;
        } else {
          p.hp -= 6 + s.wanted * 1.6;
        }
        p.hurtT = 0.3;
        s.ev.hurt = true;
        if (p.hp <= 0) {
          p.hp = 0;
          s.over = s.wanted > 0 ? 'busted' : 'wasted';
        }
      }
    }
  }
  // Keep the correct number of police according to the wanted level
  const desired = Math.min(s.wanted * 3, 15);
  while (s.cops.length < desired) s.cops.push(spawnCop(s, rng));
  while (s.cops.length > desired) s.cops.pop();
  // Reduced wanted when lost
  if (s.wanted > 0) {
    let seen = false;
    for (const cop of s.cops) {
      if ((cop.x - target.x) ** 2 + (cop.y - target.y) ** 2 < 440 ** 2) { seen = true; break; }
    }
    if (seen) s.seenT = 0;
    else {
      s.seenT += dt;
      if (s.seenT >= WANTED_COOLDOWN) {
        s.seenT = 0;
        addWanted(s, -1);
      }
    }
  } else s.seenT = 0;
}

function stepMission(s: CityState, dt: number, rng: () => number): void {
  const m = s.mission;
  const p = s.player;
  m.time -= dt;
  if ((p.x - m.x) ** 2 + (p.y - m.y) ** 2 < 55 ** 2) {
    if (m.stage === 0) {
      m.stage = 1;
      const t = pickFarPoint(p.x, p.y, 380, rng);
      m.x = t.x; m.y = t.y;
      m.time = Math.min(m.timeMax, m.time + 18);
    } else {
      const reward = MISSION_REWARD[Math.min(m.idx, MISSION_REWARD.length - 1)];
      s.money += reward;
      s.missionsDone += 1;
      s.ev.cash = true;
      s.ev.missionDone = true;
      m.idx += 1; m.stage = 0;
      m.timeMax = Math.max(26, MISSION_TIME - s.missionsDone * 2);
      m.time = m.timeMax;
      const t = pickFarPoint(p.x, p.y, 420, rng);
      m.x = t.x; m.y = t.y;
    }
  } else if (m.time <= 0) {
    s.ev.missionFail = true;
    m.stage = 0;
    m.time = m.timeMax;
    const t = pickFarPoint(p.x, p.y, 420, rng);
    m.x = t.x; m.y = t.y;
  }
}

function stepWorld(s: CityState, dt: number, rng: () => number): void {
  const TAU = Math.PI * 2;
  // traffic
  for (const tr of s.traffic) {
    const move = tr.dir * tr.speed * dt;
    const pos = (tr.axis === 0 ? tr.x : tr.y) + move;
    const wrapped = ((pos + 80) % (CITY + 160) + (CITY + 160)) % (CITY + 160) - 80;
    if (tr.axis === 0) { tr.x = wrapped; tr.y = tr.line + tr.dir * 24; }
    else { tr.y = wrapped; tr.x = tr.line - tr.dir * 24; }
    // collide with the player’s vehicle
    const c = s.car;
    const tgt = c.occupied ? c : null;
    if (tgt && !c.dead && s.bumpCd <= 0) {
      if ((tr.x - tgt.x) ** 2 + (tr.y - tgt.y) ** 2 < 46 ** 2) {
        const sp = carSpeed(c);
        if (sp > 110) {
          s.ev.crash = true; s.bumpCd = 0.5;
          c.vx *= 0.6; c.vy *= 0.6; c.hp -= 4;
        }
      }
    }
  }
  // pedestrian
  const p = s.player;
  for (const ped of s.peds) {
    if (ped.downT > 0) {
      ped.downT -= dt;
      ped.x = Math.max(8, Math.min(CITY - 8, ped.x + ped.vx * dt));
      ped.y = Math.max(8, Math.min(CITY - 8, ped.y + ped.vy * dt));
      ped.vx *= Math.exp(-3.5 * dt); ped.vy *= Math.exp(-3.5 * dt);
      if (ped.downT <= 0) {
        const fresh = makePed(rng);
        ped.x = fresh.x; ped.y = fresh.y; ped.dir = fresh.dir; ped.speed = fresh.speed; ped.color = fresh.color;
        ped.vx = 0; ped.vy = 0; ped.downT = 0;
      }
      continue;
    }
    const vx = ped.dir === 1 ? 1 : ped.dir === 3 ? -1 : 0;
    const vy = ped.dir === 0 ? -1 : ped.dir === 2 ? 1 : 0;
    let nx = ped.x + vx * ped.speed * dt, ny = ped.y + vy * ped.speed * dt;
    // When you reach the corner of the intersection (the exact distance from the road centerline is equal to SIDEWALK), you can turn, deviation ≤ 3px
    for (const l of ROAD_LINES) {
      if (vx !== 0 && Math.abs(Math.abs(nx - l) - SIDEWALK) < 3 && rng() < 0.6) {
        const side = nx > l ? 1 : -1;
        nx = l + side * SIDEWALK;
        ped.dir = (rng() < 0.5 ? 0 : 2) as Ped['dir'];
        break;
      }
      if (vy !== 0 && Math.abs(Math.abs(ny - l) - SIDEWALK) < 3 && rng() < 0.6) {
        const side = ny > l ? 1 : -1;
        ny = l + side * SIDEWALK;
        ped.dir = (rng() < 0.5 ? 1 : 3) as Ped['dir'];
        break;
      }
    }
    if (nx < 20 || nx > CITY - 20 || ny < 20 || ny > CITY - 20) {
      ped.dir = ((ped.dir + 2) % 4) as Ped['dir'];
      nx = Math.max(20, Math.min(CITY - 20, nx)); ny = Math.max(20, Math.min(CITY - 20, ny));
    }
    ped.x = nx; ped.y = ny;
  }
  // Bullet trails fade away
  for (const tr of s.tracers) tr.t += dt;
  s.tracers = s.tracers.filter((tr) => tr.t < tr.life);
  // recovery after explosion
  if (s.car.dead) {
    s.car.respawnT -= dt;
    if (s.car.respawnT <= 0) {
      const rp = nearestRoadPoint(s.car.x, s.car.y);
      s.car.dead = false; s.car.hp = CAR_HP; s.car.vx = 0; s.car.vy = 0; s.car.x = rp.x; s.car.y = rp.y;
      s.car.ang = 0;
    }
  }
  void p; void TAU;
}

/** One step simulation. dt in seconds. */ 
export function stepCity(s: CityState, inp: StepIn, dt: number, rng: () => number = Math.random): StepEvents {
  const ev = emptyEvents();
  s.ev = ev;
  if (s.over) return ev;
  s.t += dt;
  s.clock = (s.clock + dt / DAY_LEN) % 1;
  s.bumpCd = Math.max(0, s.bumpCd - dt);
  s.player.hurtT = Math.max(0, s.player.hurtT - dt);
  // Move: walk (enter the car handle in stepFoot) or drive
  if (s.player.onFoot) stepFoot(s, inp, dt, rng);
  else {
    stepCar(s, inp, dt);
    // exit the car (after driving; if the car had just exploded, the player would have been thrown out)
    if (!s.player.onFoot && inp.enterCar) {
      const c = s.car;
      const out = resolveCircle(c.x + Math.cos(c.ang + Math.PI / 2) * 44, c.y + Math.sin(c.ang + Math.PI / 2) * 44, PLAYER_R);
      c.occupied = false;
      s.player.onFoot = true;
      s.player.x = out.x; s.player.y = out.y;
      c.vx *= 0.3; c.vy *= 0.3;
      ev.exitCar = true;
    }
  }
  stepCops(s, dt, rng);
  stepMission(s, dt, rng);
  stepWorld(s, dt, rng);
  return ev;
}
