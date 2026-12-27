export const W = 1280;
export const H = 720;
export const GROUND = 560;
export const GRAVITY = 980;
export const MAX_SHOTS = 5;

export interface Vec { x: number; y: number; }

export interface Stone {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  alive: boolean;
  trail: { x: number; y: number }[];
}

export interface Block {
  x: number; y: number; w: number; h: number;
  hp: number; maxHp: number;
  alive: boolean;
}

export interface Pig {
  x: number; y: number; r: number;
  hp: number; maxHp: number;
  alive: boolean;
}

export interface SlingshotState {
  stones: Stone[];
  blocks: Block[];
  pigs: Pig[];
  score: number;
  shots: number;
  maxShots: number;
  phase: 'play' | 'win' | 'lose';
  active: Stone | null;
  anchor: { x: number; y: number };
  aimAngle: number;
  aimPower: number;
  pulling: boolean;
  nextId: number;
}

function makeBlocks(): Block[] {
  return [
    { x: 900, y: GROUND - 80, w: 40, h: 80, hp: 3, maxHp: 3, alive: true },
    { x: 940, y: GROUND - 80, w: 40, h: 80, hp: 3, maxHp: 3, alive: true },
    { x: 920, y: GROUND - 160, w: 60, h: 40, hp: 2, maxHp: 2, alive: true },
    { x: 1040, y: GROUND - 60, w: 40, h: 60, hp: 2, maxHp: 2, alive: true },
    { x: 1080, y: GROUND - 60, w: 40, h: 60, hp: 2, maxHp: 2, alive: true },
    { x: 1060, y: GROUND - 120, w: 60, h: 40, hp: 2, maxHp: 2, alive: true },
  ];
}

function makePigs(): Pig[] {
  return [
    { x: 920, y: GROUND - 200, r: 24, hp: 2, maxHp: 2, alive: true },
    { x: 1060, y: GROUND - 160, r: 24, hp: 2, maxHp: 2, alive: true },
    { x: 1180, y: GROUND - 40, r: 24, hp: 2, maxHp: 2, alive: true },
  ];
}

export function newSlingshot(_seed = 1): SlingshotState {
  return {
    stones: [],
    blocks: makeBlocks(),
    pigs: makePigs(),
    score: 0,
    shots: 0,
    maxShots: MAX_SHOTS,
    phase: 'play',
    active: null,
    anchor: { x: 180, y: GROUND - 20 },
    aimAngle: -0.55,
    aimPower: 0,
    pulling: false,
    nextId: 1,
  };
}

export function alivePigs(s: SlingshotState): number {
  return s.pigs.filter((p) => p.alive).length;
}

export function launch(s: SlingshotState, angle: number, power: number): boolean {
  if (s.phase !== 'play') return false;
  if (s.active) return false;
  if (s.shots >= s.maxShots) return false;
  const sp = Math.max(200, Math.min(900, power));
  const st: Stone = {
    id: s.nextId++,
    x: s.anchor.x,
    y: s.anchor.y,
    vx: Math.cos(angle) * sp,
    vy: Math.sin(angle) * sp,
    r: 14,
    alive: true,
    trail: [],
  };
  s.stones.push(st);
  s.active = st;
  s.shots += 1;
  s.aimAngle = angle;
  s.aimPower = sp;
  return true;
}

function circleRectOverlap(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
  const qx = Math.max(rx, Math.min(cx, rx + rw));
  const qy = Math.max(ry, Math.min(cy, ry + rh));
  return Math.hypot(cx - qx, cy - qy) < r;
}

function resolveStone(s: SlingshotState, st: Stone, dt: number) {
  // gravity
  st.vy += GRAVITY * dt;
  st.x += st.vx * dt;
  st.y += st.vy * dt;
  st.trail.push({ x: st.x, y: st.y });
  if (st.trail.length > 18) st.trail.shift();

  // ground
  if (st.y + st.r >= GROUND) {
    st.y = GROUND - st.r;
    st.vy = -st.vy * 0.35;
    st.vx *= 0.7;
    if (Math.abs(st.vx) < 25 && Math.abs(st.vy) < 25) {
      st.alive = false;
      s.active = null;
    }
  }

  // blocks
  for (const b of s.blocks) {
    if (!b.alive) continue;
    if (circleRectOverlap(st.x, st.y, st.r, b.x, b.y, b.w, b.h)) {
      b.hp -= 1;
      if (b.hp <= 0) {
        b.alive = false;
        s.score += 100;
      }
      // bounce
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const dx = st.x - cx;
      const dy = st.y - cy;
      if (Math.abs(dx) / (b.w / 2 + st.r) > Math.abs(dy) / (b.h / 2 + st.r)) {
        st.vx = -st.vx * 0.5;
      } else {
        st.vy = -st.vy * 0.5;
      }
      st.vx *= 0.8;
      st.vy *= 0.8;
    }
  }

  // pigs
  for (const p of s.pigs) {
    if (!p.alive) continue;
    if (Math.hypot(st.x - p.x, st.y - p.y) < st.r + p.r) {
      p.hp -= 1;
      if (p.hp <= 0) {
        p.alive = false;
        s.score += 1000;
      }
      st.vx *= 0.6;
      st.vy *= 0.6;
    }
  }

  // out of bounds
  if (st.x < -100 || st.x > W + 100 || st.y > H + 100) {
    st.alive = false;
    s.active = null;
  }
}

export function step(s: SlingshotState, dt: number) {
  if (s.phase !== 'play') return;
  if (s.active && s.active.alive) {
    resolveStone(s, s.active, dt);
  }
  // win/lose
  if (alivePigs(s) === 0) {
    s.phase = 'win';
    s.score += (s.maxShots - s.shots) * 500;
  } else if (s.shots >= s.maxShots && !s.active) {
    s.phase = 'lose';
  }
}

export function resetAim(s: SlingshotState) {
  s.pulling = false;
  s.aimPower = 0;
}
