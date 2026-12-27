import { describe, expect, it } from 'vitest';
import {
  FIELD_W, FIELD_H, BALL_R, PADDLE_H, PADDLE_X, PADDLE_W, BALL_SPEED0, BALL_SPEED_MAX, AI_SPEED,
  WIN_SCORE, SERVE_DELAY, newPong, movePaddle, aiDir, stepPong, ballSpeed, keyDir, PongState,
  AI_LEVELS, aiParams,
} from '../src/games/action/pong/logic';

function fresh(): PongState {
  const s = newPong(1);
  s.serveT = 0;
  return s;
}

describe('pong logic', () => {
  it('starts at the centre with no score and a serve delay', () => {
    const s = newPong(1);
    expect(s.ball.x).toBe(FIELD_W / 2);
    expect(s.ball.y).toBe(FIELD_H / 2);
    expect(s.s1).toBe(0);
    expect(s.s2).toBe(0);
    expect(s.serveT).toBe(SERVE_DELAY);
    expect(s.over).toBe(false);
    expect(s.rallies).toBe(0);
  });

  it('serves automatically after the delay toward the serve side', () => {
    const s = newPong(1);
    s.serveT = 0.01;
    stepPong(s, 0.02, 0, 0, () => 0.5);
    expect(s.serveT).toBe(0);
    expect(s.ball.vx).toBeCloseTo(BALL_SPEED0);
    const left = newPong(-1);
    left.serveT = 0.01;
    stepPong(left, 0.02, 0, 0, () => 0.5);
    expect(left.ball.vx).toBeLessThan(0);
  });

  it('moves paddles with a direction and clamps to the field', () => {
    const s = fresh();
    const p = s.left;
    const y0 = p.y;
    movePaddle(p, 1, 0.1);
    expect(p.y).toBeCloseTo(y0 + 62);
    movePaddle(p, -1, 10);
    expect(p.y).toBe(0);
    movePaddle(p, 1, 10);
    expect(p.y).toBe(FIELD_H - PADDLE_H);
    movePaddle(p, 0, 1);
    const r = s.right;
    r.y = 200;
    movePaddle(r, 1, 0.1, AI_SPEED);
    expect(r.y).toBeCloseTo(200 + AI_SPEED * 0.1);
  });

  it('bounces off the top and bottom walls', () => {
    const s = fresh();
    s.ball = { x: 500, y: BALL_R + 2, vx: 100, vy: -300 };
    const out = stepPong(s, 0.05, 0, 0);
    expect(out.wall).toBe(true);
    expect(s.ball.vy).toBeGreaterThan(0);
    expect(s.ball.y).toBeGreaterThanOrEqual(BALL_R);
    const s2 = fresh();
    s2.ball = { x: 500, y: FIELD_H - BALL_R - 2, vx: 100, vy: 300 };
    const out2 = stepPong(s2, 0.05, 0, 0);
    expect(out2.wall).toBe(true);
    expect(s2.ball.vy).toBeLessThan(0);
    expect(s2.ball.y).toBeLessThanOrEqual(FIELD_H - BALL_R);
  });

  it('a paddle hit reflects the ball and speeds it up', () => {
    const s = fresh();
    s.left.y = FIELD_H / 2 - PADDLE_H / 2;
    s.ball = { x: PADDLE_X + PADDLE_W + BALL_R + 2, y: FIELD_H / 2, vx: -BALL_SPEED0, vy: 0 };
    const before = ballSpeed(s.ball);
    const out = stepPong(s, 0.02, 0, 0);
    expect(out.hit).toBe(1);
    expect(s.ball.vx).toBeGreaterThan(0);
    expect(ballSpeed(s.ball)).toBeGreaterThan(before);
    expect(s.rallies).toBe(1);
    // hitting the paddle edge sends the ball at an angle
    const s2 = fresh();
    s2.left.y = FIELD_H / 2 - PADDLE_H / 2;
    s2.ball = { x: PADDLE_X + PADDLE_W + BALL_R + 2, y: s2.left.y + PADDLE_H - 6, vx: -BALL_SPEED0, vy: 0 };
    const o2 = stepPong(s2, 0.02, 0, 0);
    expect(o2.hit).toBe(1);
    expect(s2.ball.vy).toBeGreaterThan(0);
  });

  it('a fast ball never tunnels through the paddle', () => {
    const s = fresh();
    s.left.y = FIELD_H / 2 - PADDLE_H / 2;
    s.ball = { x: PADDLE_X + PADDLE_W + BALL_R + 4, y: FIELD_H / 2, vx: -BALL_SPEED_MAX, vy: 0 };
    const out = stepPong(s, 0.05, 0, 0); // 43 px in one step, more than the 4 px gap
    expect(out.hit).toBe(1);
    expect(out.scored).toBe(0);
    expect(s.ball.vx).toBeGreaterThan(0);
  });

  it('a ball that misses the paddle scores for the other side and re-serves', () => {
    const s = fresh();
    s.left.y = 0;
    s.ball = { x: 10, y: FIELD_H - 30, vx: -500, vy: 0 };
    const out = stepPong(s, 0.1, 0, 0);
    expect(out.scored).toBe(2);
    expect(s.s2).toBe(1);
    expect(s.s1).toBe(0);
    expect(s.ball.x).toBe(FIELD_W / 2);
    expect(s.ball.y).toBe(FIELD_H / 2);
    expect(s.serveT).toBe(SERVE_DELAY);
    expect(s.serveDir).toBe(1);
    s.serveT = 0;
    s.right.y = 0;
    s.ball = { x: FIELD_W - 10, y: FIELD_H - 30, vx: 500, vy: 0 };
    const o2 = stepPong(s, 0.1, 0, 0);
    expect(o2.scored).toBe(1);
    expect(s.s1).toBe(1);
    expect(s.serveDir).toBe(-1);
  });

  it('the match ends when a side reaches WIN_SCORE', () => {
    const s = fresh();
    s.s1 = WIN_SCORE - 1;
    s.right.y = 0;
    s.ball = { x: FIELD_W - 10, y: FIELD_H - 30, vx: 500, vy: 0 };
    stepPong(s, 0.1, 0, 0);
    expect(s.s1).toBe(WIN_SCORE);
    expect(s.over).toBe(true);
    expect(s.winner).toBe(1);
    const before = JSON.stringify(s);
    stepPong(s, 0.1, 1, 1);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('AI follows the ball toward its paddle and rests near centre otherwise', () => {
    const s = fresh();
    s.right.y = 200;
    s.ball = { x: 800, y: 60, vx: 400, vy: 0 };
    expect(aiDir(s, 'right', () => 0.5)).toBe(-1); // ball above paddle centre
    s.ball = { x: 800, y: 520, vx: 400, vy: 0 };
    expect(aiDir(s, 'right', () => 0.5)).toBe(1);
    s.ball = { x: 800, y: 60, vx: -400, vy: 0 }; // moving away: drift to centre
    expect(aiDir(s, 'right', () => 0.5)).toBe(1); // centre (280) is below paddle centre (255)
  });

  it('keyDir reads opposite keys and cancels them out', () => {
    expect(keyDir(['w'], ['w'], ['s'])).toBe(-1);
    expect(keyDir(['s'], ['w'], ['s'])).toBe(1);
    expect(keyDir(['w', 's'], ['w'], ['s'])).toBe(0);
    expect(keyDir(new Set(['ArrowUp']), ['w', 'ArrowUp'], ['s', 'ArrowDown'])).toBe(-1);
    expect(keyDir([], ['w'], ['s'])).toBe(0);
  });

  it('AI difficulty levels get faster and more accurate', () => {
    expect(AI_LEVELS.map((l) => l.id)).toEqual(['easy', 'normal', 'hard', 'asia']);
    expect(aiParams('easy').speed).toBeLessThan(aiParams('normal').speed);
    expect(aiParams('normal').speed).toBeLessThan(aiParams('hard').speed);
    expect(aiParams('hard').speed).toBeLessThan(aiParams('asia').speed);
    expect(aiParams('hard').err).toBeLessThan(aiParams('easy').err);
    expect(aiParams('asia')).toEqual({ speed: 820, err: 0 });
    expect(aiParams('normal')).toEqual({ speed: AI_SPEED, err: 26 });
  });

  it('stepPong uses the given AI paddle speed', () => {
    const slow = fresh();
    const fast = fresh();
    slow.right.y = 100;
    fast.right.y = 100;
    slow.ball = { x: 500, y: 300, vx: 100, vy: 0 };
    fast.ball = { x: 500, y: 300, vx: 100, vy: 0 };
    stepPong(slow, 0.1, 0, 1, () => 0.5, 200);
    stepPong(fast, 0.1, 0, 1, () => 0.5, 600);
    expect(slow.right.y).toBeCloseTo(120);
    expect(fast.right.y).toBeCloseTo(160);
  });
});
