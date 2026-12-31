// Table Tennis — pure logic: ball bouncing off wall/racket, scoring, ball blocker, serve.
export const FIELD_W = 1000;
export const FIELD_H = 560;
export const BALL_R = 13;
export const PADDLE_W = 18;
export const PADDLE_H = 110;
export const PADDLE_X = 34;
export const PADDLE_SPEED = 620;
export const AI_SPEED = 470;
export const BALL_SPEED0 = 390;
export const BALL_SPEED_MAX = 860;
export const WIN_SCORE = 7;
export const SERVE_DELAY = 1.1;

export type AiLevel = 'easy' | 'normal' | 'hard' | 'asia';
export const AI_LEVELS: { id: AiLevel; label: string; speed: number; err: number }[] = [
  { id: 'easy', label: 'Easy', speed: 330, err: 70 },
  { id: 'normal', label: 'Normal', speed: 470, err: 26 },
  { id: 'hard', label: 'Hard', speed: 620, err: 8 },
  { id: 'asia', label: 'ASIA', speed: 820, err: 0 },
];

export function aiParams(level: AiLevel): { speed: number; err: number } {
  const l = AI_LEVELS.find((x) => x.id === level) ?? AI_LEVELS[1];
  return { speed: l.speed, err: l.err };
}

export interface Ball { x: number; y: number; vx: number; vy: number; }
export interface Paddle { y: number; }
export interface PongState {
  ball: Ball;
  left: Paddle;
  right: Paddle;
  /** left/right player points */ 
  s1: number;
  s2: number;
  /** waiting time before serving (0 = ball in flight) */ 
  serveT: number;
  /** Next serve direction: -1 to the left, 1 to the right */ 
  serveDir: number;
  over: boolean;
  winner: 0 | 1 | 2;
  /** number of times the ball touches the racket in a game */ 
  rallies: number;
  lastScorer: 0 | 1 | 2;
  smashT: number;/// thumping effect
}
export interface StepOut { hit: 0 | 1 | 2; scored: 0 | 1 | 2; wall: boolean; smash: 0 | 1 | 2; rally: number; }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function ballSpeed(b: Ball): number {
  return Math.hypot(b.vx, b.vy);
}

export function newPong(serveDir: 1 | -1 = 1): PongState {
  return {
    ball: { x: FIELD_W / 2, y: FIELD_H / 2, vx: 0, vy: 0 },
    left: { y: FIELD_H / 2 - PADDLE_H / 2 },
    right: { y: FIELD_H / 2 - PADDLE_H / 2 },
    s1: 0,
    s2: 0,
    serveT: SERVE_DELAY,
    serveDir,
    over: false,
    winner: 0,
    rallies: 0,
    lastScorer: 0,
    smashT: 0,
  };
}

/** Place the ball in the middle of the field and serve towards `dir` (-1 left, 1 right). */ 
export function serveBall(s: PongState, dir: 1 | -1, rng: () => number = Math.random): void {
  const ang = (rng() * 2 - 1) * 0.6;/// Maximum deviation ~34 degrees
  s.ball = {
    x: FIELD_W / 2,
    y: FIELD_H / 2,
    vx: Math.cos(ang) * BALL_SPEED0 * dir,
    vy: Math.sin(ang) * BALL_SPEED0,
  };
  s.serveT = 0;
}

/** Move the racket in the `dir` direction (-1 up, 1 down) for `dt` seconds. */ 
export function movePaddle(p: Paddle, dir: number, dt: number, speed = PADDLE_SPEED): void {
  const d = dir === 0 ? 0 : dir > 0 ? 1 : -1;
  p.y = clamp(p.y + d * speed * dt, 0, FIELD_H - PADDLE_H);
}

/** Ball support direction for the machine: follow the ball when it goes towards the racket, towards the middle when the ball goes away. */ 
export function aiDir(s: PongState, side: 'left' | 'right', rng: () => number = Math.random, err = 26): number {
  const b = s.ball;
  const toward = side === 'left' ? b.vx < 0 : b.vx > 0;
  const target = toward ? b.y : FIELD_H / 2;
  const center = (side === 'left' ? s.left.y : s.right.y) + PADDLE_H / 2;
  const wobble = toward ? 0 : (rng() - 0.5) * err;
  const diff = target - center + wobble;
  if (Math.abs(diff) < 8) return 0;
  return diff > 0 ? 1 : -1;
}

/** One step simulation. `p1dir`/`p2dir`: -1 up, 1 down, 0 stationary. */ 
export function stepPong(s: PongState, dt: number, p1dir: number, p2dir: number, rng: () => number = Math.random, aiSpeed: number = AI_SPEED): StepOut {
  const out: StepOut = { hit: 0, scored: 0, wall: false, smash: 0, rally: 0 };
  if (s.over) return out;
  if (s.smashT > 0) s.smashT = Math.max(0, s.smashT - dt);
  movePaddle(s.left, p1dir, dt);
  movePaddle(s.right, p2dir, dt, aiSpeed);
  if (s.serveT > 0) {
    s.serveT -= dt;
    if (s.serveT <= 0) serveBall(s, s.serveDir === -1 ? -1 : 1, rng);
    return out;
  }
  const b = s.ball;
  const prevX = b.x;
  const prevY = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // bounce wall top/bottom
  if (b.y < BALL_R) {
    b.y = BALL_R;
    b.vy = Math.abs(b.vy);
    out.wall = true;
  } else if (b.y > FIELD_H - BALL_R) {
    b.y = FIELD_H - BALL_R;
    b.vy = -Math.abs(b.vy);
    out.wall = true;
  }
  // racket: interpolate the position of intersection with the racket surface so that the ball does not penetrate when the dt is large
  let smashSide: 0 | 1 | 2 = 0;
  const tryPaddle = (p: Paddle, side: -1 | 1, moving: boolean): boolean => {
    const px = side === -1 ? PADDLE_X : FIELD_W - PADDLE_X - PADDLE_W;
    const face = side === -1 ? px + PADDLE_W + BALL_R : px - BALL_R;
    const wasBefore = side === -1 ? prevX >= face : prevX <= face;
    const nowPast = side === -1 ? b.x <= face : b.x >= face;
    if (!wasBefore || !nowPast) return false;
    const t = Math.abs(prevX - face) / Math.max(1e-6, Math.abs(prevX - b.x));/// 0..1: when the ball reaches the racket face
    const yAt = prevY + (b.y - prevY) * t;
    if (yAt < p.y - BALL_R * 0.6 || yAt > p.y + PADDLE_H + BALL_R * 0.6) return false;
    const off = clamp((yAt - (p.y + PADDLE_H / 2)) / (PADDLE_H / 2), -1, 1);
    // smash: the racket is moving when it touches the ball => the ball is faster
    const smash = moving;
    const baseSp = Math.min(BALL_SPEED_MAX, Math.max(BALL_SPEED0, ballSpeed(b)) * 1.06);
    const sp = smash ? Math.min(BALL_SPEED_MAX * 1.12, baseSp * 1.16) : baseSp;
    const ang = off * 0.9;/// maximum ~52 degrees
    b.vx = Math.cos(ang) * sp * (side === -1 ? 1 : -1);
    b.vy = Math.sin(ang) * sp;
    b.x = side === -1 ? face + 0.5 : face - 0.5;
    b.y = clamp(yAt, BALL_R, FIELD_H - BALL_R);
    if (smash) { s.smashT = 0.6; smashSide = side === -1 ? 1 : 2; }
    return true;
  };
  if (tryPaddle(s.left, -1, p1dir !== 0)) {
    out.hit = 1;
    s.rallies++;
    out.rally = s.rallies;
  } else if (tryPaddle(s.right, 1, p2dir !== 0)) {
    out.hit = 2;
    s.rallies++;
    out.rally = s.rallies;
  }
  out.smash = smashSide;
  // Score points when the ball goes out of court
  if (b.x < -BALL_R * 2) {
    s.s2++;
    out.scored = 2;
    s.lastScorer = 2;
    s.ball = { x: FIELD_W / 2, y: FIELD_H / 2, vx: 0, vy: 0 };
    s.serveT = SERVE_DELAY;
    s.serveDir = 1;
  } else if (b.x > FIELD_W + BALL_R * 2) {
    s.s1++;
    out.scored = 1;
    s.lastScorer = 1;
    s.ball = { x: FIELD_W / 2, y: FIELD_H / 2, vx: 0, vy: 0 };
    s.serveT = SERVE_DELAY;
    s.serveDir = -1;
  }
  if (s.s1 >= WIN_SCORE || s.s2 >= WIN_SCORE) {
    s.over = true;
    s.winner = s.s1 >= WIN_SCORE ? 1 : 2;
  }
  return out;
}

/** Keyboard status: -1 up, 1 down, 0 stationary. */ 
export function keyDir(keys: Iterable<string>, up: string[], down: string[]): number {
  const set = keys instanceof Set ? keys : new Set(keys);
  let d = 0;
  for (const k of up) if (set.has(k)) d -= 1;
  for (const k of down) if (set.has(k)) d += 1;
  return clamp(d, -1, 1);
}
