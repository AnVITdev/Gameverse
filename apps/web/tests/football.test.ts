import { describe, expect, it } from 'vitest';
import {
  FIELD, BALL_R, PLAYER_R, createMatch, step, resetPositions, nearestHome, goalMouth, drainEvents, formationFor,
} from '../src/games/arcade/football/logic';

describe('football — match setup', () => {
  it('creates 4v4 players with kickoff at the center', () => {
    const s = createMatch();
    expect(s.players.length).toBe(8);
    expect(s.players.filter((p) => p.team === 'home').length).toBe(4);
    expect(s.players.filter((p) => p.team === 'away').length).toBe(4);
    expect(s.ball).toEqual({ x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0 });
    expect(s.scoreHome).toBe(0);
    expect(s.scoreAway).toBe(0);
    expect(s.phase).toBe('play');
    expect(s.controlled).toBe(nearestHome(s).id);
  });

  it('mirrors the away formation and keeps every player inside the field', () => {
    const home = formationFor('home');
    const away = formationFor('away');
    expect(away[0].x).toBe(FIELD.w - home[0].x);
    for (const f of [...home, ...away]) {
      expect(f.x).toBeGreaterThan(0);
      expect(f.x).toBeLessThan(FIELD.w);
      expect(f.y).toBeGreaterThan(0);
      expect(f.y).toBeLessThan(FIELD.h);
    }
  });
});

describe('football — movement and ball physics', () => {
  it('moves the controlled player with input and keeps it in bounds', () => {
    const s = createMatch();
    const cp = s.players.find((p) => p.id === s.controlled)!;
    const x0 = cp.x;
    for (let i = 0; i < 30; i++) step(s, 1 / 60, { dx: 1, dy: 0, shoot: false });
    expect(cp.x).toBeGreaterThan(x0 + 20);
    for (let i = 0; i < 600; i++) step(s, 1 / 60, { dx: 1, dy: 0, shoot: false });
    expect(cp.x).toBeLessThanOrEqual(FIELD.w - 26);
  });

  it('slows the ball with friction and bounces off the top wall', () => {
    const s = createMatch();
    s.players.forEach((p) => { p.x = 500; p.y = 500; p.vx = 0; p.vy = 0; });
    s.ball = { x: 500, y: 12, vx: 0, vy: -300 };
    step(s, 1 / 60);
    expect(s.ball.vy).toBeGreaterThan(0);
    expect(s.ball.y).toBeGreaterThanOrEqual(BALL_R);
    const v0 = Math.abs(s.ball.vx);
    s.ball.vx = 400;
    step(s, 1 / 60);
    expect(Math.abs(s.ball.vx)).toBeLessThan(400);
    expect(v0).toBeGreaterThanOrEqual(0);
  });

  it('a player touching the ball pushes it away (dribble)', () => {
    const s = createMatch();
    // park everyone far away except the controlled player
    s.players.forEach((p) => { p.x = 500; p.y = 560; p.vx = 0; p.vy = 0; });
    const cp = s.players.find((p) => p.id === s.controlled)!;
    cp.x = 400; cp.y = 300; cp.vx = 200; cp.vy = 0;
    s.ball = { x: 400 + PLAYER_R + BALL_R - 2, y: 300, vx: 0, vy: 0 };
    step(s, 1 / 60);
    expect(s.ball.vx).toBeGreaterThan(100);
    expect(s.ball.x).toBeGreaterThanOrEqual(cp.x + PLAYER_R + BALL_R - 1);
  });
});

describe('football — shooting and goals', () => {
  it('the user shot sends the ball toward the opponent goal', () => {
    const s = createMatch();
    const cp = s.players.find((p) => p.id === s.controlled)!;
    cp.x = 600; cp.y = FIELD.h / 2;
    s.ball = { x: 612, y: FIELD.h / 2, vx: 0, vy: 0 };
    s.players.forEach((p) => { if (p.id !== cp.id) { p.x = 300; p.y = 560; p.vx = 0; p.vy = 0; } });
    step(s, 1 / 60, { dx: 0, dy: 0, shoot: true });
    expect(s.ball.vx).toBeGreaterThan(400);
    expect(s.events).toContain('shot');
    expect(cp.kickCd).toBeGreaterThan(0);
  });

  it('a ball crossing the right goal mouth scores for home, then play resets', () => {
    const s = createMatch();
    s.players.forEach((p) => { p.x = 200; p.y = 100; p.vx = 0; p.vy = 0; });
    s.ball = { x: FIELD.w - 12, y: FIELD.h / 2, vx: 300, vy: 0 };
    step(s, 1 / 60);
    expect(s.scoreHome).toBe(1);
    expect(s.phase).toBe('goal');
    expect(s.lastScorer).toBe('home');
    expect(drainEvents(s)).toContain('goal:home');
    for (let i = 0; i < 130 && s.phase === 'goal'; i++) step(s, 1 / 60);
    expect(s.phase).toBe('play');
    expect(Math.abs(s.ball.x - FIELD.w / 2)).toBeLessThan(80);
  });

  it('a ball crossing the left goal mouth scores for away', () => {
    const s = createMatch();
    s.players.forEach((p) => { p.x = 800; p.y = 100; p.vx = 0; p.vy = 0; });
    s.ball = { x: 12, y: FIELD.h / 2, vx: -300, vy: 0 };
    step(s, 1 / 60);
    expect(s.scoreAway).toBe(1);
    expect(s.lastScorer).toBe('away');
  });

  it('a ball hitting the end wall outside the mouth bounces back', () => {
    const s = createMatch();
    const gm = goalMouth();
    s.players.forEach((p) => { p.x = 200; p.y = 100; p.vx = 0; p.vy = 0; });
    s.ball = { x: FIELD.w - BALL_R - 1, y: gm.y1 + 20, vx: 300, vy: 0 };
    step(s, 1 / 60);
    expect(s.scoreHome).toBe(0);
    expect(s.ball.vx).toBeLessThan(0);
    expect(s.phase).toBe('play');
  });
});

describe('football — AI and clock', () => {
  it('the nearest AI teammate chases the ball', () => {
    const s = createMatch();
    const def = s.players.find((p) => p.team === 'away' && p.role === 'def')!;
    // ball sits in the home half: the away defender is the nearest away player and must run for it
    s.ball = { x: 300, y: FIELD.h / 2, vx: 0, vy: 0 };
    def.x = 740; def.y = FIELD.h / 2; def.vx = 0; def.vy = 0;
    for (const p of s.players) {
      if (p.id === def.id) continue;
      p.x = p.team === 'home' ? 100 : 800;
      p.y = p.role === 'def' ? 560 : 500;
      p.vx = 0; p.vy = 0;
    }
    const d0 = Math.hypot(def.x - s.ball.x, def.y - s.ball.y);
    for (let i = 0; i < 20; i++) step(s, 1 / 60, { dx: 0, dy: 0, shoot: false });
    const d1 = Math.hypot(def.x - s.ball.x, def.y - s.ball.y);
    expect(d1).toBeLessThan(d0 - 5);
  });

  it('the match ends when the clock reaches zero', () => {
    const s = createMatch(0.2);
    for (let i = 0; i < 30; i++) step(s, 1 / 60, { dx: 0, dy: 0, shoot: false });
    expect(s.phase).toBe('over');
    expect(s.time).toBe(0);
    expect(drainEvents(s)).toContain('end');
  });

  it('resetPositions restores kickoff spots and clears velocities', () => {
    const s = createMatch();
    s.players[0].x = 333; s.players[0].vx = 100;
    s.ball = { x: 10, y: 10, vx: 500, vy: 500 };
    resetPositions(s, 'away');
    expect(s.players[0].x).toBe(70);
    expect(s.players[0].vx).toBe(0);
    expect(s.ball).toEqual({ x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0 });
    expect(s.kickOff).toBe('away');
  });
});
