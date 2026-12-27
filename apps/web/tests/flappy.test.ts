import { describe, expect, it } from 'vitest';
import {
  VIEW_H, GROUND_H, BIRD_X, BIRD_R, PIPE_W, FLAP_VY, newState, flap, spawnPipe, stepFlappy, speedForScore, gapForScore, FlappyState,
} from '../src/games/action/flappy/logic';

describe('flappy — movement and physics', () => {
  it('gravity pulls the bird down after starting', () => {
    const s = newState();
    s.started = true;
    const y0 = s.y;
    stepFlappy(s, 0.1, () => 0.5);
    expect(s.y).toBeGreaterThan(y0);
    expect(s.vy).toBeGreaterThan(0);
  });

  it('flap sets upward velocity', () => {
    const s = newState();
    flap(s);
    expect(s.vy).toBe(FLAP_VY);
    expect(s.started).toBe(true);
    stepFlappy(s, 0.05, () => 0.5);
    expect(s.y).toBeLessThan(VIEW_H / 2);
  });

  it('dies on the ground and cannot flap after death', () => {
    const s = newState();
    s.y = VIEW_H - GROUND_H - BIRD_R - 1;
    s.vy = 300;
    s.started = true;
    const out = stepFlappy(s, 0.1);
    expect(out.died).toBe(true);
    expect(s.alive).toBe(false);
    const y = s.y;
    flap(s);
    expect(s.vy).not.toBe(FLAP_VY);
    expect(s.y).toBe(y);
  });

  it('clamps at the ceiling without dying', () => {
    const s = newState();
    s.y = BIRD_R - 10;
    s.vy = -400;
    s.started = false;
    const out = stepFlappy(s, 0.02);
    expect(out.died).toBe(false);
    expect(s.y).toBe(BIRD_R);
  });

  it('does not move pipes before the game starts', () => {
    const s = newState();
    s.pipes.push({ x: 700, gapY: 300, gapH: 200, passed: false });
    stepFlappy(s, 0.1, () => 0.5);
    expect(s.pipes[0].x).toBe(700);
    expect(s.spawnT).toBe(0.4);
  });
});

describe('flappy — pipes and score', () => {
  it('spawns pipes inside bounds and moves them left', () => {
    const s = newState();
    s.started = true;
    s.spawnT = 0;
    let spawned: ReturnType<typeof spawnPipe> | null = null;
    for (let i = 0; i < 30; i++) {
      const r = () => i / 30;
      const before = s.pipes.length;
      stepFlappy(s, 0.016, r);
      if (s.pipes.length > before) spawned = s.pipes[s.pipes.length - 1];
    }
    expect(spawned).not.toBeNull();
    const p = spawned!;
    expect(p.gapY - p.gapH / 2).toBeGreaterThanOrEqual(0);
    expect(p.gapY + p.gapH / 2).toBeLessThanOrEqual(VIEW_H - GROUND_H);
    expect(p.x).toBeLessThan(1280 + PIPE_W);
  });

  it('scores once when passing a pipe', () => {
    const s = newState();
    s.started = true;
    s.spawnT = 999; // no new pipes
    s.y = VIEW_H / 2;
    s.pipes.push({ x: BIRD_X - BIRD_R - PIPE_W - 2, gapY: 360, gapH: 220, passed: false });
    // Keep the bird alive mid-air: use big gap and small step count
    const out = stepFlappy(s, 0.01, () => 0.5);
    expect(out.scored).toBe(true);
    expect(s.score).toBe(1);
    expect(s.pipes[0].passed).toBe(true);
    // second step must not score again
    stepFlappy(s, 0.001, () => 0.5);
    expect(s.score).toBe(1);
  });

  it('dies when hitting a pipe and does not score', () => {
    const s = newState();
    s.started = true;
    s.spawnT = 999;
    s.y = 100; // above the gap
    s.vy = 0;
    s.pipes.push({ x: BIRD_X, gapY: 480, gapH: 180, passed: false });
    const out = stepFlappy(s, 0.001, () => 0.5);
    expect(out.died).toBe(true);
    expect(s.alive).toBe(false);
    expect(s.score).toBe(0);
  });

  it('speed increases with score and gap shrinks, both with floors', () => {
    expect(speedForScore(1)).toBeGreaterThan(speedForScore(0));
    expect(speedForScore(100)).toBe(390);
    expect(gapForScore(1)).toBeLessThan(gapForScore(0));
    expect(gapForScore(100)).toBe(154);
  });
});
