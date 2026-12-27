import { describe, expect, it } from 'vitest';
import {
  LEVELS, buildBricks, breakableCount, levelClear, rollPower, ballSpeedForLevel, bounceOffPaddle, splitBall, stepBalls, clampBallSpeed, Ball, Brick, Paddle, Field,
} from '../src/games/action/brick/logic';

const field: Field = { left: 0, right: 800, top: 60, bottom: 720 };
const paddle: Paddle = { x: 340, y: 650, w: 120, h: 16 };

describe('brick — levels and bricks', () => {
  it('has at least 4 valid rectangular levels with breakable bricks', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(4);
    for (const lv of LEVELS) {
      const w = lv.layout[0].length;
      expect(lv.layout.every((r) => r.length === w)).toBe(true);
      const bricks = buildBricks(lv, 0, 0, 40, 20, 2, 2);
      expect(breakableCount(bricks)).toBeGreaterThan(0);
      expect(bricks.some((b) => b.steel) || lv.layout.some((r) => r.includes('S'))).toBe(lv.layout.some((r) => r.includes('S')));
    }
  });

  it('buildBricks skips empty cells and keeps hp values', () => {
    const bricks = buildBricks({ name: 't', layout: ['.2S'] }, 0, 0, 10, 10, 0, 0);
    expect(bricks.length).toBe(2);
    expect(bricks[0].hp).toBe(2);
    expect(bricks[0].maxHp).toBe(2);
    expect(bricks[1].steel).toBe(true);
    expect(bricks[1].col).toBe(2);
  });

  it('levelClear ignores steel bricks', () => {
    const bricks = buildBricks({ name: 't', layout: ['1S'] }, 0, 0, 10, 10, 0, 0);
    expect(levelClear(bricks)).toBe(false);
    bricks[0].alive = false;
    expect(levelClear(bricks)).toBe(true);
  });

  it('power drops are optional and always a valid type', () => {
    expect(rollPower(() => 0.9)).toBeNull();
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add(String(rollPower(() => 0.1, 1)));
    for (const v of seen) expect(['multi', 'wide', 'slow', 'life']).toContain(v);
    expect(rollPower(() => 0, 1)).toBe('multi');
    expect(rollPower(() => 0.6, 1)).toBe('slow');
  });
});

describe('brick — ball physics', () => {
  it('speed rises with level and is capped', () => {
    expect(ballSpeedForLevel(2)).toBeGreaterThan(ballSpeedForLevel(1));
    expect(ballSpeedForLevel(50)).toBeLessThanOrEqual(540);
  });

  it('bounces off left/right/top walls', () => {
    const b: Ball = { x: 5, y: 100, vx: -300, vy: -100, r: 8 };
    const res = stepBalls([b], paddle, [], field, 0.05);
    expect(b.vx).toBeGreaterThan(0);
    expect(res.lost).toBe(0);

    const top: Ball = { x: 400, y: 62, vx: 10, vy: -300, r: 8 };
    stepBalls([top], paddle, [], field, 0.05);
    expect(top.vy).toBeGreaterThan(0);

    const right: Ball = { x: 798, y: 100, vx: 300, vy: 50, r: 8 };
    stepBalls([right], paddle, [], field, 0.05);
    expect(right.vx).toBeLessThan(0);
  });

  it('loses the ball below the field', () => {
    const b: Ball = { x: 100, y: 715, vx: 0, vy: 200, r: 8 };
    const res = stepBalls([b], paddle, [], field, 0.1);
    expect(res.lost).toBe(1);
    expect(res.lost).toBe(1);
  });

  it('bounces upward off the paddle and steers by hit position', () => {
    const left: Ball = { x: 360, y: 640, vx: 0, vy: 300, r: 8 };
    const res = stepBalls([left], paddle, [], field, 0.05);
    expect(res.paddleHits).toBe(1);
    expect(left.vy).toBeLessThan(0);
    expect(left.vx).toBeLessThan(0);

    const right: Ball = { x: 440, y: 640, vx: 0, vy: 300, r: 8 };
    bounceOffPaddle(right, paddle);
    expect(right.vx).toBeGreaterThan(0);
    expect(right.vy).toBeLessThan(0);
    expect(Math.hypot(right.vx, right.vy)).toBeCloseTo(300, 0);
  });

  it('damages and destroys bricks, reflects the ball', () => {
    const bricks: Brick[] = [
      { x: 350, y: 200, w: 60, h: 20, hp: 1, maxHp: 1, alive: true, steel: false, row: 0, col: 0 },
      { x: 500, y: 200, w: 60, h: 20, hp: 2, maxHp: 2, alive: true, steel: false, row: 0, col: 1 },
      { x: 650, y: 200, w: 60, h: 20, hp: 99, maxHp: 99, alive: true, steel: true, row: 0, col: 2 },
    ];
    const b: Ball = { x: 380, y: 232, vx: 0, vy: -300, r: 8 };
    const res = stepBalls([b], paddle, bricks, field, 0.05);
    expect(bricks[0].alive).toBe(false);
    expect(res.destroyed).toContain(bricks[0]);
    expect(b.vy).toBeGreaterThan(0);

    // Hard brick takes 2 hits, steel never breaks
    const b2: Ball = { x: 530, y: 232, vx: 0, vy: -300, r: 8 };
    stepBalls([b2], paddle, bricks, field, 0.05);
    expect(bricks[1].hp).toBe(1);
    expect(bricks[1].alive).toBe(true);
    const b3: Ball = { x: 530, y: 232, vx: 0, vy: -300, r: 8 };
    stepBalls([b3], paddle, bricks, field, 0.05);
    expect(bricks[1].alive).toBe(false);

    const b4: Ball = { x: 680, y: 232, vx: 0, vy: -300, r: 8 };
    stepBalls([b4], paddle, bricks, field, 0.05);
    expect(bricks[2].alive).toBe(true);
  });

  it('splitBall creates two angled balls with the same speed', () => {
    const b: Ball = { x: 100, y: 100, vx: 0, vy: -400, r: 8 };
    const out = splitBall(b);
    expect(out.length).toBe(2);
    expect(out[0].vx).not.toBe(out[1].vx);
    for (const o of out) expect(Math.hypot(o.vx, o.vy)).toBeCloseTo(400, 0);
  });

  it('clampBallSpeed keeps speed and avoids near-horizontal balls', () => {
    const b: Ball = { x: 0, y: 0, vx: 400, vy: 5, r: 8 };
    clampBallSpeed(b, 400);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(400, 0);
    expect(Math.abs(b.vy)).toBeGreaterThanOrEqual(400 * 0.27);
  });

  it('stuck balls do not move', () => {
    const b: Ball = { x: 100, y: 100, vx: 300, vy: -300, r: 8, stuck: true };
    stepBalls([b], paddle, [], field, 0.1);
    expect(b.x).toBe(100);
    expect(b.y).toBe(100);
  });
});
