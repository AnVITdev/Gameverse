// Brick Breaker — pure logic: bricks, levels, ball physics, items.
export type PowerType = 'multi' | 'wide' | 'slow' | 'life';
export const POWER_INFO: Record<PowerType, { name: string; icon: string; color: string; desc: string }> = {
  multi: { name: 'Split Ball', icon: '⚡', color: '#4dd6ff', desc: 'Splits into 3 balls' },
  wide: { name: 'Long Paddle', icon: '↔', color: '#7dffb2', desc: 'Longer paddle for 12 seconds' },
  slow: { name: 'Slow', icon: '⏳', color: '#ffd166', desc: 'Ball moves slowly for 10 seconds' },
  life: { name: 'Extra life', icon: '❤', color: '#ff6b8a', desc: 'Adds 1 life' },
};

export interface Layout { name: string; layout: string[]; }
// Character: '.' empty, '1'..'3' number of blood bricks, 'S' steel bricks cannot be broken.
export const LEVELS: Layout[] = [
  {
    name: 'Warm-up',
    layout: [
      '1111111111',
      '1111111111',
      '1111111111',
    ],
  },
  {
    name: 'Pyramid',
    layout: [
      '....11....',
      '...1111...',
      '..111111..',
      '.11111111.',
      '1111111111',
    ],
  },
  {
    name: 'Hard Bricks',
    layout: [
      '2222222222',
      '2111111112',
      '2122222212',
      '2111111112',
      '2222222222',
    ],
  },
  {
    name: 'Steel Fortress',
    layout: [
      'SS333333SS',
      'S22222222S',
      'S21111112S',
      'S22222222S',
      'SS333333SS',
    ],
  },
  {
    name: 'Whirlpool',
    layout: [
      '3333333333',
      '2SS2222SS2',
      '21S1111S12',
      '2SS2222SS2',
      '3333333333',
      '2222222222',
    ],
  },
];

export interface Brick {
  x: number; y: number; w: number; h: number;
  hp: number; maxHp: number; alive: boolean; steel: boolean;
  row: number; col: number;
}

export function buildBricks(level: Layout, ox: number, oy: number, w: number, h: number, gapX: number, gapY: number): Brick[] {
  const out: Brick[] = [];
  level.layout.forEach((rowStr, r) => {
    for (let c = 0; c < rowStr.length; c++) {
      const ch = rowStr[c];
      if (ch === '.') continue;
      const steel = ch === 'S';
      const hp = steel ? 99 : Number(ch);
      out.push({
        x: ox + c * (w + gapX),
        y: oy + r * (h + gapY),
        w, h,
        hp, maxHp: hp, alive: true, steel,
        row: r, col: c,
      });
    }
  });
  return out;
}

export function breakableCount(bricks: Brick[]): number {
  let n = 0;
  for (const b of bricks) if (b.alive && !b.steel) n++;
  return n;
}

export function levelClear(bricks: Brick[]): boolean {
  return breakableCount(bricks) === 0;
}

export function bricksLeft(bricks: Brick[]): number {
  return breakableCount(bricks);
}

export function rollPower(rng: () => number = Math.random, chance = 0.24): PowerType | null {
  if (rng() > chance) return null;
  const r = rng();
  return r < 0.3 ? 'multi' : r < 0.55 ? 'wide' : r < 0.8 ? 'slow' : 'life';
}

export interface Ball { x: number; y: number; vx: number; vy: number; r: number; stuck?: boolean; }
export interface Field { left: number; right: number; top: number; bottom: number; }
export interface Paddle { x: number; y: number; w: number; h: number; }

export function ballSpeedForLevel(level: number): number {
  return Math.min(540, 360 + (level - 1) * 26);
}

export function clampBallSpeed(ball: Ball, speed: number) {
  const m = Math.hypot(ball.vx, ball.vy) || 1;
  let vx = (ball.vx / m) * speed;
  let vy = (ball.vy / m) * speed;
  // Never let the ball move almost horizontally.
  const minVy = speed * 0.28;
  if (Math.abs(vy) < minVy) {
    vy = (vy < 0 ? -1 : 1) * minVy;
    vx = (vx < 0 ? -1 : 1) * Math.sqrt(Math.max(0, speed * speed - vy * vy));
  }
  ball.vx = vx;
  ball.vy = vy;
}

export function bounceOffPaddle(ball: Ball, paddle: Paddle): boolean {
  const half = paddle.w / 2;
  const off = Math.max(-1, Math.min(1, (ball.x - (paddle.x + half)) / half));
  const speed = Math.max(200, Math.hypot(ball.vx, ball.vy));
  const angle = (-Math.PI / 2) + off * (Math.PI / 3); // up to 60° each side
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.y = paddle.y - ball.r - 0.5;
  return true;
}

export function splitBall(ball: Ball): Ball[] {
  const speed = Math.hypot(ball.vx, ball.vy) || 400;
  const out: Ball[] = [];
  for (const a of [-0.42, 0.42]) {
    const c = Math.cos(a), s = Math.sin(a);
    out.push({
      x: ball.x, y: ball.y,
      vx: ball.vx * c - ball.vy * s,
      vy: ball.vx * s + ball.vy * c,
      r: ball.r,
    });
  }
  const m = Math.hypot(out[0].vx, out[0].vy) || 1;
  for (const b of out) { b.vx = (b.vx / m) * speed; b.vy = (b.vy / m) * speed; }
  return out;
}

function overlapCircleRect(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

function hitBrick(brick: Brick, dmg = 1): boolean {
  if (!brick.alive) return false;
  if (brick.steel) return true; // hit but never damaged
  brick.hp -= dmg;
  if (brick.hp <= 0) {
    brick.hp = 0;
    brick.alive = false;
  }
  return true;
}

export interface StepResult {
  hits: Brick[];      // bricks damaged (or steel) this step
  destroyed: Brick[]; // bricks destroyed this step
  lost: number;       // balls that fell out
  paddleHits: number;
}

/** Moves all balls one step, handles walls, paddle and bricks. Mutates balls and bricks. */
export function stepBalls(
  balls: Ball[],
  paddle: Paddle,
  bricks: Brick[],
  field: Field,
  dt: number,
): StepResult {
  const res: StepResult = { hits: [], destroyed: [], lost: 0, paddleHits: 0 };
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (b.stuck) continue;
    // X axis
    b.x += b.vx * dt;
    if (b.x - b.r < field.left) { b.x = field.left + b.r; b.vx = Math.abs(b.vx); }
    if (b.x + b.r > field.right) { b.x = field.right - b.r; b.vx = -Math.abs(b.vx); }
    for (const br of bricks) {
      if (!br.alive) continue;
      if (overlapCircleRect(b.x, b.y, b.r, br.x, br.y, br.w, br.h)) {
        if (hitBrick(br)) {
          res.hits.push(br);
          if (!br.alive) res.destroyed.push(br);
        }
        b.vx = -b.vx;
        b.x += Math.sign(b.vx) * 1.5;
        break;
      }
    }
    // Y axis
    b.y += b.vy * dt;
    if (b.y - b.r < field.top) { b.y = field.top + b.r; b.vy = Math.abs(b.vy); }
    for (const br of bricks) {
      if (!br.alive) continue;
      if (overlapCircleRect(b.x, b.y, b.r, br.x, br.y, br.w, br.h)) {
        if (hitBrick(br)) {
          res.hits.push(br);
          if (!br.alive) res.destroyed.push(br);
        }
        b.vy = -b.vy;
        b.y += Math.sign(b.vy) * 1.5;
        break;
      }
    }
    // Paddle
    if (b.vy > 0 && overlapCircleRect(b.x, b.y, b.r, paddle.x, paddle.y, paddle.w, paddle.h)) {
      bounceOffPaddle(b, paddle);
      res.paddleHits++;
    }
    // Bottom
    if (b.y - b.r > field.bottom) {
      balls.splice(i, 1);
      res.lost++;
    }
  }
  return res;
}
