// 3 Point Basketball — ball physics, rim, backboard, 2/3 point scoring, combos, 60 second clock.

export const W = 1280;
export const H = 720;
export const GRAV = 1500;
export const BALL_R = 15;
export const RIM = { x: 1000, y: 320, w: 104, r: 5 };
export const BOARD = { x: RIM.x + RIM.w / 2 + 6, top: RIM.y - 150, bottom: RIM.y + 14 };
export const THREE_X = 620;/// Throwing from the left side of this line is 3 points
export const FLOOR_Y = 610;
export const DURATION = 60;
export const MAX_DRAG = 170;
export const POWER = 8.3;

export interface Spot { x: number; y: number; }

/** Challenging throwing position: mix between 3 points (far) and 2 points (near). */ 
export const SPOTS: Spot[] = [
  { x: 200, y: 590 }, { x: 330, y: 575 }, { x: 470, y: 600 }, { x: 560, y: 580 },
  { x: 690, y: 600 }, { x: 770, y: 585 }, { x: 860, y: 605 },
];

export interface Ball {
  x: number; y: number;
  vx: number; vy: number;
  spin: number;
  flying: boolean;
}

export interface BBState {
  phase: 'play' | 'done';
  time: number;
  score: number;
  made: number;
  shots: number;
  combo: number;
  bestCombo: number;
  swishes: number;
  ball: Ball;
  spot: Spot;
  spotIdx: number;
  spotX: number;/// where the ball was thrown (to count 2 or 3 points)
  shotFrom: number;
  touchedRim: boolean;
  scored: boolean;
  resetT: number;
  events: string[];
  lastPts: number;
  flash: number;
  feverT: number;/// How long is explosive mode left? (x2 points)
}

export type Rng = () => number;

export function createGame(_rng: Rng = Math.random): BBState {
  // The first shot is always at the furthest 3 points; The following shots are randomly swapped
  const idx = 0;
  const spot = SPOTS[idx];
  return {
    phase: 'play',
    time: DURATION,
    score: 0,
    made: 0,
    shots: 0,
    combo: 0,
    bestCombo: 0,
    swishes: 0,
    ball: { x: spot.x, y: spot.y, vx: 0, vy: 0, spin: 0, flying: false },
    spot,
    spotIdx: idx,
    spotX: spot.x,
    shotFrom: spot.x,
    touchedRim: false,
    scored: false,
    resetT: 0,
    events: [],
    lastPts: 0,
    flash: 0,
    feverT: 0,
  };
}

export function isThree(x: number): boolean {
  return x < THREE_X;
}

export function pointsFor(x: number): number {
  return isThree(x) ? 3 : 2;
}

/** Throw the ball with initial velocity (px/s). You can only throw when the ball is stationary in your hand. */ 
export function launch(s: BBState, vx: number, vy: number): boolean {
  if (s.phase !== 'play' || s.ball.flying || s.resetT > 0) return false;
  s.shots++;
  s.ball.flying = true;
  s.ball.vx = vx;
  s.ball.vy = vy;
  s.ball.spin = 0;
  s.shotFrom = s.ball.x;
  s.spotX = s.ball.x;
  s.touchedRim = false;
  s.scored = false;
  s.lastPts = 0;
  s.events.push('shoot');
  return true;
}

function nextBall(s: BBState, rng: Rng) {
  // Choose a new position, avoid repeating the position you just threw
  let idx = Math.floor(rng() * SPOTS.length) % SPOTS.length;
  if (idx === s.spotIdx) idx = (idx + 1 + Math.floor(rng() * (SPOTS.length - 1))) % SPOTS.length;
  s.spotIdx = idx;
  s.spot = SPOTS[idx];
  s.ball.x = s.spot.x;
  s.ball.y = s.spot.y;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.flying = false;
  s.touchedRim = false;
  s.scored = false;
  s.resetT = 0;
}

export function step(s: BBState, dt: number, rng: Rng = Math.random) {
  s.flash = Math.max(0, s.flash - dt * 2.2);
  if (s.phase === 'done') return;
  s.time = Math.max(0, s.time - dt);
  if (s.feverT > 0) {
    s.feverT = Math.max(0, s.feverT - dt);
    if (s.feverT === 0) s.events.push('feverEnd');
  }

  const b = s.ball;
  if (s.resetT > 0) {
    s.resetT -= dt;
    if (s.resetT <= 0) nextBall(s, rng);
  } else if (b.flying) {
    const prevY = b.y;
    const prevX = b.x;
    b.vy += GRAV * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += (b.vx * 0.004 + b.spin * 0) * dt * 60;

    // left/right rim: circular collision
    const rimL = { x: RIM.x - RIM.w / 2, y: RIM.y };
    const rimR = { x: RIM.x + RIM.w / 2, y: RIM.y };
    for (const rp of [rimL, rimR]) {
      const dx = b.x - rp.x, dy = b.y - rp.y;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + RIM.r;
      if (d < min && d > 0.001) {
        const nx = dx / d, ny = dy / d;
        b.x = rp.x + nx * min;
        b.y = rp.y + ny * min;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.62 * vn * nx;
          b.vy -= 1.62 * vn * ny;
          b.vx *= 0.82; b.vy *= 0.82;
        }
        s.touchedRim = true;
        s.events.push('rim');
      }
    }

    // Backboard: left side vertical
    if (b.x + BALL_R > BOARD.x && prevX + BALL_R <= BOARD.x + 8 && b.y > BOARD.top && b.y < BOARD.bottom) {
      b.x = BOARD.x - BALL_R;
      if (b.vx > 0) b.vx = -b.vx * 0.62;
      s.touchedRim = true;
      s.events.push('board');
    }

    // scoring: the ball goes down through the rim plane
    if (!s.scored && prevY <= RIM.y && b.y > RIM.y && b.vy > 0) {
      const t = (RIM.y - prevY) / Math.max(0.0001, b.y - prevY);
      const cx = prevX + (b.x - prevX) * t;
      const inner = RIM.w / 2 - BALL_R * 0.35;
      if (Math.abs(cx - RIM.x) < inner) {
        s.scored = true;
        const swish = !s.touchedRim;
        const base = pointsFor(s.shotFrom);
        s.combo = s.combo + 1;
        if (s.combo > s.bestCombo) s.bestCombo = s.combo;
        const comboBonus = Math.max(0, s.combo - 1) * 1;
        const fever = s.feverT > 0;
        s.lastPts = (base + comboBonus + (swish ? 1 : 0)) * (fever ? 2 : 1);
        s.score += s.lastPts;
        s.made++;
        if (swish) s.swishes++;
        s.flash = 1;
        s.events.push(swish ? 'swish' : 'score');
        s.events.push(base === 3 ? 'three' : 'two');
        if (s.combo >= 2) s.events.push('combo');
        // chain of 3 consecutive hits => explosion (FEVER) 10 seconds, x2 points
        if (s.combo === 3 && s.feverT <= 0) { s.feverT = 10; s.events.push('fever'); }
      }
    }

    // The ball touches the floor / goes out / stands still -> end of the throw
    if (b.y + BALL_R >= FLOOR_Y) {
      b.y = FLOOR_Y - BALL_R;
      if (Math.abs(b.vy) > 120) {
        b.vy = -b.vy * 0.5;
        b.vx *= 0.7;
        s.events.push('bounce');
      } else {
        b.flying = false;
        endShot(s);
      }
    }
    if (b.x - BALL_R > W + 40 || b.x + BALL_R < -40) {
      b.flying = false;
      endShot(s);
    }
  }

  if (s.time <= 0) {
    s.phase = 'done';
    s.events.push('timeup');
  }
}

function endShot(s: BBState) {
  if (!s.scored) {
    s.combo = 0;
    if (s.feverT > 0) s.events.push('feverEnd');
    s.feverT = 0;
    s.events.push('miss');
  }
  s.resetT = s.scored ? 0.45 : 0.25;
}

export function drainEvents(s: BBState): string[] {
  const e = s.events;
  s.events = [];
  return e;
}

/** Slingshot: pull in the opposite direction you want to throw. */ 
export function dragVelocity(bx: number, by: number, px: number, py: number): { vx: number; vy: number; power: number } {
  let dx = bx - px, dy = by - py;
  const len = Math.hypot(dx, dy);
  const power = Math.min(1, len / MAX_DRAG);
  if (len < 1) return { vx: 0, vy: 0, power: 0 };
  dx /= len; dy /= len;
  return { vx: dx * MAX_DRAG * POWER * power, vy: dy * MAX_DRAG * POWER * power, power };
}

/** Simulated flight path to draw predictions (does not change state). */ 
export function previewPath(bx: number, by: number, vx: number, vy: number, out: { x: number; y: number }[], steps = 28, dt = 0.055) {
  let x = bx, y = by, cvx = vx, cvy = vy;
  out.length = 0;
  for (let i = 0; i < steps; i++) {
    cvy += GRAV * dt;
    x += cvx * dt;
    y += cvy * dt;
    out.push({ x, y });
    if (y > FLOOR_Y) break;
  }
}

export function gameScore(s: BBState): number {
  return s.score;
}

export function accuracy(s: BBState): number {
  return s.shots > 0 ? s.made / s.shots : 0;
}
