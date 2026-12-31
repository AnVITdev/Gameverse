// Wind Surfing Dinosaur — pure logic: jump high and low, crouch, obstacles, increasing speed.
export const W = 1280;
export const GROUND_Y = 560;
export const DINO_X = 160;
export const BASE_SPEED = 420;
export const MAX_SPEED = 920;
/** acceleration: per second plus px/s */ 
export const SPEED_RATE = 13.5;
export const GRAVITY = 2400;
export const JUMP_V = 860;
/** If you release the jump key too early, the ascent speed will be cut to this level */ 
export const JUMP_CUT_V = 520;
/** keep crouched while flying = fall much faster */ 
export const FAST_FALL_MUL = 2.6;
/** The first second there are no obstacles */ 
export const GRACE = 3;
export const DINO_W = 46;
export const DINO_H = 56;
export const DUCK_W = 62;
export const DUCK_H = 32;
export const HIT_INSET = 6;
/** points = distance × 0.025 */ 
export const SCORE_RATE = 0.025;
/** The turning point from day to night */ 
export const NIGHT_SCORE = 700;

export type ObstacleKind = 'cactus' | 'ptero';
export interface Dino {
  /** coordinates of dinosaur feet (when standing still = GROUND_Y) */ 
  y: number;
  vy: number;
  ducking: boolean;
  onGround: boolean;
}
export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  /** left edge of the drawing */ 
  x: number;
  /** edge on the drawing */ 
  y: number;
  w: number;
  h: number;
  /** for flying dinosaurs: lower edge height above ground (18 = must jump, 38 = crouch, 150 = fly overhead) */ 
  alt: number;
  /** drawing variation: 0 = small cactus, 1 = large, 2 = cluster; ptero: 0..2 */ 
  variant: number;
}
export interface DinoState {
  dino: Dino;
  obs: Obstacle[];
  speed: number;
  dist: number;
  score: number;
  time: number;
  nextId: number;
  /** remaining distance to next obstacle (px) */ 
  gap: number;
  alive: boolean;
  /** time since fall */ 
  overT: number;
  passed: number;
}
export interface DinoInput {
  /** just clicked jump in this frame */ 
  jump: boolean;
  /** holding the jump key */ 
  hold: boolean;
  duck: boolean;
}
export interface DinoEvents {
  jumped: boolean;
  landed: boolean;
  died: boolean;
  /** number of obstacles that have just passed in this frame */ 
  passed: number;
  spawned: Obstacle | null;
}
export interface Box { x: number; y: number; w: number; h: number; }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function newRun(): DinoState {
  return {
    dino: { y: GROUND_Y, vy: 0, ducking: false, onGround: true },
    obs: [],
    speed: BASE_SPEED,
    dist: 0,
    score: 0,
    time: 0,
    nextId: 1,
    gap: 0,
    alive: true,
    overT: 0,
    passed: 0,
  };
}

/** world speed at time `time` seconds. */ 
export function speedAt(time: number): number {
  return Math.min(MAX_SPEED, BASE_SPEED + Math.max(0, time) * SPEED_RATE);
}

/** Initial jump speed (increases slightly with running speed for wider jump range). */ 
export function jumpVelocity(speed: number): number {
  return JUMP_V + (speed - BASE_SPEED) * 0.2;
}

/** Dinosaur body collision box, smaller than pictured for ease of breathing. */ 
export function dinoBox(s: DinoState): Box {
  const d = s.dino;
  if (d.ducking && d.onGround) {
    return { x: DINO_X + 2, y: d.y - DUCK_H + 4, w: DUCK_W - 10, h: DUCK_H - 6 };
  }
  return { x: DINO_X + HIT_INSET, y: d.y - DINO_H + HIT_INSET, w: DINO_W - HIT_INSET * 2, h: DINO_H - HIT_INSET - 2 };
}

export function obstacleBox(o: Obstacle): Box {
  if (o.kind === 'ptero') return { x: o.x + 9, y: o.y + 9, w: o.w - 18, h: o.h - 16 };
  // Cactus: only the middle body is counted, the spines on both sides are not included
  return { x: o.x + 5, y: o.y + 4, w: o.w - 10, h: o.h - 6 };
}

export function overlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** distance (px) to the next obstacle, calculated by minimum reaction time. */ 
export function gapAfter(speed: number, obstacleW: number, rng: () => number = Math.random): number {
  const t = 0.8 + rng() * 0.62;
  const tighten = 1 - ((speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 0.16;
  return speed * t * tighten + obstacleW * 0.5;
}

/** create a new obstacle on the right edge; `rng` allows reproducibility when testing. */ 
export function makeObstacle(s: DinoState, rng: () => number = Math.random): Obstacle {
  const id = s.nextId++;
  const canPtero = s.time > 6 && s.speed >= 560;
  const roll = rng();
  if (canPtero && roll < 0.3) {
    // 0 = fly low (have to jump), 1 = fly mid range (crouch or jump), 2 = fly high (run under)
    const r = rng();
    const alt = r < 0.42 ? 18 : r < 0.78 ? 38 : 150;
    const h = 36;
    const w = 58;
    return { id, kind: 'ptero', x: W + 40, y: GROUND_Y - alt - h, w, h, alt, variant: alt === 18 ? 0 : alt === 38 ? 1 : 2 };
  }
  const pick = rng();
  if (pick < 0.5) return { id, kind: 'cactus', x: W + 40, y: GROUND_Y - 48, w: 24, h: 48, alt: 0, variant: 0 };
  if (pick < 0.86 || s.speed < 500) return { id, kind: 'cactus', x: W + 40, y: GROUND_Y - 72, w: 36, h: 72, alt: 0, variant: 1 };
  return { id, kind: 'cactus', x: W + 40, y: GROUND_Y - 78, w: 64, h: 78, alt: 0, variant: 2 };
}

function emptyEvents(): DinoEvents {
  return { jumped: false, landed: false, died: false, passed: 0, spawned: null };
}

/** one step simulation; `dt` in seconds. */ 
export function stepDino(s: DinoState, dt: number, inp: DinoInput, rng: () => number = Math.random): DinoEvents {
  const ev = emptyEvents();
  if (!s.alive) {
    s.overT += dt;
    return ev;
  }
  const d = s.dino;
  s.time += dt;
  s.speed = speedAt(s.time);
  s.dist += s.speed * dt;
  s.score = Math.floor(s.dist * SCORE_RATE);

  // ---- jump / crouch ----
  if (inp.jump && d.onGround) {
    d.vy = -jumpVelocity(s.speed);
    d.onGround = false;
    d.ducking = false;
    ev.jumped = true;
  }
  if (!d.onGround) {
    let g = GRAVITY;
    if (!inp.hold && d.vy < -JUMP_CUT_V) d.vy = -JUMP_CUT_V;/// Low jump on early release
    if (inp.duck) g *= FAST_FALL_MUL;/// bow in mid-air = fall quickly
    d.ducking = false;
    d.vy += g * dt;
    d.y += d.vy * dt;
    if (d.y >= GROUND_Y) {
      d.y = GROUND_Y;
      d.vy = 0;
      d.onGround = true;
      ev.landed = true;
    }
  } else {
    d.ducking = inp.duck;
  }

  // ---- moving obstacle ----
  for (const o of s.obs) o.x -= s.speed * dt;
  // Obstacles have passed through dinosaurs
  for (const o of s.obs) {
    if (!o || o.id < 0) continue;
    if (o.x + o.w < DINO_X && o.x + o.w + s.speed * dt >= DINO_X) {
      ev.passed++;
      s.passed++;
    }
  }
  // Remove obstructions from the screen
  for (let i = s.obs.length - 1; i >= 0; i--) {
    if (s.obs[i].x + s.obs[i].w < -30) s.obs.splice(i, 1);
  }

  // ---- blocking creature ----
  if (s.time > GRACE) {
    s.gap -= s.speed * dt;
    // Only spawn when the last obstacle has entered the screen so that the distance is always far enough
    if (s.gap <= 0) {
      const o = makeObstacle(s, rng);
      s.obs.push(o);
      ev.spawned = o;
      s.gap = gapAfter(s.speed, o.w, rng);
    }
  }

  // ---- collide ----
  const db = dinoBox(s);
  for (const o of s.obs) {
    if (overlap(db, obstacleBox(o))) {
      s.alive = false;
      s.overT = 0;
      ev.died = true;
      break;
    }
  }
  return ev;
}

/** 0..1: transition level to night scene around the NIGHT_SCORE mark. */ 
export function nightAmount(score: number): number {
  return clamp((score - (NIGHT_SCORE - 40)) / 80, 0, 1);
}

export interface Rank { stars: number; title: string; }
export function rankFor(score: number): Rank {
  if (score >= 1000) return { stars: 3, title: 'Desert Legend' };
  if (score >= 500) return { stars: 2, title: 'Wind Rider' };
  if (score >= 200) return { stars: 1, title: 'Bold Player' };
  return { stars: 0, title: 'Rookie Runner' };
}

export const OBSTACLE_NAMES: Record<ObstacleKind, string> = { cactus: 'Cactus', ptero: 'Flying Lizard' };
