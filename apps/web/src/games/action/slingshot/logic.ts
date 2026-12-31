// Rock Cannon — pure logic: shoot rocks with a slingshot, break wooden crates and kill pigs across 5 levels.
export const W = 1280;
export const H = 720;
export const GROUND = 560;
export const GRAVITY = 980;
export const MAX_SHOTS = 5;
export const LEVEL_COUNT = 5;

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
  level: number;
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
  hits: number;
}

export const LEVEL_NAMES = ['Grass Hill', 'Wood Tower', 'Mushroom Village', 'Fortress', 'Pig Castle'];

interface Layout {
  blocks: { x: number; y: number; w: number; h: number; hp: number }[];
  pigs: { x: number; y: number; hp: number; r?: number }[];
  shots: number;
}

const G = GROUND;
const LAYOUTS: Layout[] = [
  {
    shots: 5,
    blocks: [
      { x: 900, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 940, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 920, y: G - 160, w: 60, h: 40, hp: 2 },
      { x: 1040, y: G - 60, w: 40, h: 60, hp: 2 },
      { x: 1080, y: G - 60, w: 40, h: 60, hp: 2 },
      { x: 1060, y: G - 120, w: 60, h: 40, hp: 2 },
    ],
    pigs: [
      { x: 920, y: G - 200, hp: 2 },
      { x: 1060, y: G - 160, hp: 2 },
      { x: 1180, y: G - 40, hp: 2 },
    ],
  },
  {
    shots: 6,
    blocks: [
      { x: 880, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 920, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 900, y: G - 160, w: 60, h: 40, hp: 2 },
      { x: 1040, y: G - 60, w: 40, h: 60, hp: 2 },
      { x: 1080, y: G - 60, w: 40, h: 60, hp: 2 },
      { x: 1060, y: G - 120, w: 60, h: 40, hp: 2 },
      { x: 1160, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 1200, y: G - 80, w: 40, h: 80, hp: 3 },
    ],
    pigs: [
      { x: 900, y: G - 200, hp: 2 },
      { x: 1060, y: G - 160, hp: 2 },
      { x: 1180, y: G - 40, hp: 2 },
      { x: 1000, y: G - 24, hp: 2 },
    ],
  },
  {
    shots: 6,
    blocks: [
      { x: 860, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 920, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 850, y: G - 120, w: 130, h: 40, hp: 3 },
      { x: 1040, y: G - 60, w: 40, h: 60, hp: 2 },
      { x: 1100, y: G - 60, w: 40, h: 60, hp: 2 },
      { x: 1030, y: G - 100, w: 120, h: 40, hp: 2 },
      { x: 1220, y: G - 60, w: 36, h: 60, hp: 2 },
    ],
    pigs: [
      { x: 915, y: G - 144, hp: 3, r: 26 },
      { x: 1090, y: G - 124, hp: 2 },
      { x: 840, y: G - 24, hp: 2 },
      { x: 990, y: G - 24, hp: 2 },
      { x: 1210, y: G - 24, hp: 2 },
    ],
  },
  {
    shots: 6,
    blocks: [
      { x: 870, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 930, y: G - 80, w: 40, h: 80, hp: 3 },
      { x: 860, y: G - 120, w: 120, h: 40, hp: 3 },
      { x: 890, y: G - 200, w: 40, h: 80, hp: 3 },
      { x: 860, y: G - 240, w: 100, h: 40, hp: 2 },
      { x: 1060, y: G - 80, w: 40, h: 80, hp: 4 },
      { x: 1120, y: G - 80, w: 40, h: 80, hp: 4 },
      { x: 1050, y: G - 120, w: 130, h: 40, hp: 3 },
      { x: 1200, y: G - 60, w: 40, h: 60, hp: 2 },
    ],
    pigs: [
      { x: 910, y: G - 284, hp: 3, r: 26 },
      { x: 1110, y: G - 144, hp: 3 },
      { x: 1230, y: G - 84, hp: 2 },
      { x: 1010, y: G - 24, hp: 2 },
      { x: 820, y: G - 24, hp: 2 },
    ],
  },
  {
    shots: 7,
    blocks: [
      { x: 850, y: G - 80, w: 40, h: 80, hp: 4 },
      { x: 910, y: G - 80, w: 40, h: 80, hp: 4 },
      { x: 840, y: G - 120, w: 120, h: 40, hp: 3 },
      { x: 1020, y: G - 80, w: 40, h: 80, hp: 4 },
      { x: 1080, y: G - 80, w: 40, h: 80, hp: 4 },
      { x: 1010, y: G - 120, w: 120, h: 40, hp: 3 },
      { x: 880, y: G - 200, w: 40, h: 80, hp: 3 },
      { x: 1040, y: G - 200, w: 40, h: 80, hp: 3 },
      { x: 870, y: G - 240, w: 220, h: 40, hp: 4 },
      { x: 1180, y: G - 60, w: 40, h: 60, hp: 3 },
      { x: 1230, y: G - 60, w: 40, h: 60, hp: 3 },
      { x: 1170, y: G - 100, w: 110, h: 40, hp: 3 },
    ],
    pigs: [
      { x: 985, y: G - 284, hp: 5, r: 30 },
      { x: 900, y: G - 144, hp: 3 },
      { x: 1080, y: G - 144, hp: 3 },
      { x: 1225, y: G - 124, hp: 3 },
      { x: 1010, y: G - 24, hp: 2 },
      { x: 790, y: G - 24, hp: 2 },
    ],
  },
];

function clampLevel(level: number): number {
  return Math.max(1, Math.min(LEVEL_COUNT, Math.floor(level) || 1));
}

function makeBlocks(level: number): Block[] {
  const lv = LAYOUTS[clampLevel(level) - 1];
  return lv.blocks.map((b) => ({ ...b, maxHp: b.hp, alive: true }));
}

function makePigs(level: number): Pig[] {
  const lv = LAYOUTS[clampLevel(level) - 1];
  return lv.pigs.map((p) => ({ x: p.x, y: p.y, r: p.r ?? 24, hp: p.hp, maxHp: p.hp, alive: true }));
}

export function newSlingshot(level = 1): SlingshotState {
  const lv = clampLevel(level);
  return {
    level: lv,
    stones: [],
    blocks: makeBlocks(lv),
    pigs: makePigs(lv),
    score: 0,
    shots: 0,
    maxShots: LAYOUTS[lv - 1].shots,
    phase: 'play',
    active: null,
    anchor: { x: 180, y: GROUND - 20 },
    aimAngle: -0.55,
    aimPower: 640,
    pulling: false,
    nextId: 1,
    hits: 0,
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

export interface StepEvents {
  blockHit: boolean;
  blockBreak: boolean;
  pigHit: boolean;
  pigPop: boolean;
  stoneStop: boolean;
}

export function resetEvents(): StepEvents {
  return { blockHit: false, blockBreak: false, pigHit: false, pigPop: false, stoneStop: false };
}

function resolveStone(s: SlingshotState, st: Stone, dt: number, ev?: StepEvents) {
  // gravity
  st.vy += GRAVITY * dt;
  st.x += st.vx * dt;
  st.y += st.vy * dt;
  st.trail.push({ x: st.x, y: st.y });
  if (st.trail.length > 22) st.trail.shift();

  // ground
  if (st.y + st.r >= GROUND) {
    st.y = GROUND - st.r;
    st.vy = -st.vy * 0.35;
    st.vx *= 0.7;
    if (Math.abs(st.vx) < 25 && Math.abs(st.vy) < 25) {
      st.alive = false;
      s.active = null;
      if (ev) ev.stoneStop = true;
    }
  }

  // blocks
  for (const b of s.blocks) {
    if (!b.alive) continue;
    if (circleRectOverlap(st.x, st.y, st.r, b.x, b.y, b.w, b.h)) {
      b.hp -= 1;
      s.hits += 1;
      if (ev) ev.blockHit = true;
      if (b.hp <= 0) {
        b.alive = false;
        s.score += 100;
        if (ev) ev.blockBreak = true;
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
      s.hits += 1;
      if (ev) ev.pigHit = true;
      if (p.hp <= 0) {
        p.alive = false;
        s.score += 1000;
        if (ev) ev.pigPop = true;
      }
      st.vx *= 0.6;
      st.vy *= 0.6;
    }
  }

  // out of bounds
  if (st.x < -100 || st.x > W + 100 || st.y > H + 100) {
    st.alive = false;
    s.active = null;
    if (ev) ev.stoneStop = true;
  }
}

export function step(s: SlingshotState, dt: number): StepEvents {
  const ev = resetEvents();
  if (s.phase !== 'play') return ev;
  if (s.active && s.active.alive) {
    resolveStone(s, s.active, dt, ev);
  }
  // win/lose
  if (alivePigs(s) === 0) {
    s.phase = 'win';
    s.score += (s.maxShots - s.shots) * 500;
  } else if (s.shots >= s.maxShots && !s.active) {
    s.phase = 'lose';
  }
  return ev;
}

export function resetAim(s: SlingshotState) {
  s.pulling = false;
  s.aimPower = 0;
}

/** Number of stars to win the stage: 3 stars when saving stones, 2 stars when 1 stone remains, 1 star when just enough. */ 
export function starsFor(s: SlingshotState): number {
  if (s.phase !== 'win') return 0;
  const left = s.maxShots - s.shots;
  if (left >= Math.max(2, Math.ceil(s.maxShots * 0.5))) return 3;
  if (left >= 1) return 2;
  return 1;
}
