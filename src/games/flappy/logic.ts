// Vượt Chướng Ngại (Flappy) — logic thuần: trọng lực, cánh vỗ, ống, va chạm, tính điểm.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_H = 92;
export const BIRD_X = 320;
export const BIRD_R = 20;
export const PIPE_W = 96;
export const GRAVITY = 1500;
export const FLAP_VY = -440;
export const MAX_FALL = 720;

export interface Pipe { x: number; gapY: number; gapH: number; passed: boolean; }
export interface FlappyState {
  y: number;
  vy: number;
  pipes: Pipe[];
  score: number;
  spawnT: number;
  alive: boolean;
  started: boolean;
}

export function speedForScore(score: number): number {
  return 230 + Math.min(score * 7, 160);
}

export function gapForScore(score: number): number {
  return Math.max(154, 210 - score * 2.5);
}

export function newState(): FlappyState {
  return { y: VIEW_H / 2, vy: 0, pipes: [], score: 0, spawnT: 0.4, alive: true, started: false };
}

export function flap(s: FlappyState): void {
  if (!s.alive) return;
  s.vy = FLAP_VY;
  s.started = true;
}

export function spawnPipe(s: FlappyState, rng: () => number = Math.random): Pipe {
  const gapH = gapForScore(s.score);
  const margin = 70;
  const minY = margin + gapH / 2;
  const maxY = VIEW_H - GROUND_H - margin - gapH / 2;
  const gapY = minY + rng() * Math.max(0, maxY - minY);
  const p: Pipe = { x: VIEW_W + PIPE_W, gapY, gapH, passed: false };
  s.pipes.push(p);
  return p;
}

export function circleRectHit(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

/** Advances the world by dt. Returns whether a pipe was passed this step and whether the bird died. */
export function stepFlappy(s: FlappyState, dt: number, rng: () => number = Math.random): { scored: boolean; died: boolean } {
  const out = { scored: false, died: false };
  if (!s.alive) return out;
  s.vy = Math.min(MAX_FALL, s.vy + GRAVITY * dt);
  s.y += s.vy * dt;

  // Ceiling clamps; ground kills.
  if (s.y < BIRD_R) {
    s.y = BIRD_R;
    s.vy = 0;
  }
  if (s.y + BIRD_R >= VIEW_H - GROUND_H) {
    s.y = VIEW_H - GROUND_H - BIRD_R;
    s.alive = false;
    out.died = true;
    return out;
  }

  if (!s.started) return out;

  const speed = speedForScore(s.score);
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    spawnPipe(s, rng);
    s.spawnT = 400 / speed; // one pipe every 400px
  }

  for (const p of s.pipes) {
    p.x -= speed * dt;
    if (!p.passed && p.x + PIPE_W < BIRD_X - BIRD_R) {
      p.passed = true;
      s.score++;
      out.scored = true;
    }
  }
  s.pipes = s.pipes.filter((p) => p.x + PIPE_W > -10);

  // Collision with pipes (bird circle at BIRD_X, s.y).
  for (const p of s.pipes) {
    const topH = p.gapY - p.gapH / 2;
    const botY = p.gapY + p.gapH / 2;
    if (circleRectHit(BIRD_X, s.y, BIRD_R, p.x, 0, PIPE_W, topH) ||
        circleRectHit(BIRD_X, s.y, BIRD_R, p.x, botY, PIPE_W, VIEW_H - GROUND_H - botY)) {
      s.alive = false;
      out.died = true;
      return out;
    }
  }
  return out;
}
