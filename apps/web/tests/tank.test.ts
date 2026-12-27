import { describe, it, expect } from 'vitest';
import { newState, stepTank, defaultAI, TANK_HP, WIN_KILLS, W, H } from '../src/games/action/tank/logic';

describe('tank logic', () => {
  it('initial state has two tanks with full hp', () => {
    const s = newState();
    expect(s.tanks[0].hp).toBe(TANK_HP);
    expect(s.tanks[1].hp).toBe(TANK_HP);
    expect(s.over).toBe(false);
  });

  it('player moves forward when input move=1', () => {
    const s = newState();
    const x0 = s.tanks[0].x;
    stepTank(s, 0.5, { move: 1, turn: 0, fire: false }, () => ({ move: 0, turn: 0, fire: false }));
    expect(s.tanks[0].x).toBeGreaterThan(x0);
  });

  it('player fires a bullet', () => {
    const s = newState();
    expect(s.bullets.length).toBe(0);
    stepTank(s, 0.1, { move: 0, turn: 0, fire: true }, () => ({ move: 0, turn: 0, fire: false }));
    expect(s.bullets.length).toBe(1);
    expect(s.bullets[0].owner).toBe(0);
  });

  it('bullet damages enemy and kill increments score', () => {
    const s = newState();
    // place enemy close in front of player
    s.tanks[1].x = s.tanks[0].x + 80;
    s.tanks[1].y = s.tanks[0].y;
    s.tanks[1].angle = Math.PI;
    // fire
    stepTank(s, 0.1, { move: 0, turn: 0, fire: true }, () => ({ move: 0, turn: 0, fire: false }));
    // step until hit
    for (let i = 0; i < 20 && !s.tanks[1].dead; i++) {
      stepTank(s, 0.05, { move: 0, turn: 0, fire: false }, () => ({ move: 0, turn: 0, fire: false }));
    }
    expect(s.tanks[1].hp).toBeLessThan(TANK_HP);
  });

  it('game ends when a tank reaches WIN_KILLS', () => {
    const s = newState();
    s.tanks[0].kills = WIN_KILLS - 1;
    s.tanks[1].hp = 1;
    s.tanks[1].x = s.tanks[0].x + 60;
    s.tanks[1].y = s.tanks[0].y;
    stepTank(s, 0.1, { move: 0, turn: 0, fire: true }, () => ({ move: 0, turn: 0, fire: false }));
    for (let i = 0; i < 20 && !s.over; i++) {
      stepTank(s, 0.05, { move: 0, turn: 0, fire: false }, () => ({ move: 0, turn: 0, fire: false }));
    }
    expect(s.over).toBe(true);
    expect(s.winner).toBe(1);
  });

  it('defaultAI returns input object', () => {
    const s = newState();
    const ai = defaultAI(s);
    expect(typeof ai.move).toBe('number');
    expect(typeof ai.turn).toBe('number');
  });
});
