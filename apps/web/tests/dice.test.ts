import { describe, it, expect } from 'vitest';
import { newState, playRound, finalWinner, ROUNDS, SIDES } from '../src/games/arcade/dice/logic';

describe('dice logic', () => {
  it('starts fresh', () => {
    const s = newState(1);
    expect(s.round).toBe(0);
    expect(s.playerScore).toBe(0);
    expect(s.aiScore).toBe(0);
    expect(s.over).toBe(false);
  });
  it('plays rounds and ends after ROUNDS', () => {
    const s = newState(2);
    for (let i = 0; i < ROUNDS; i++) playRound(s);
    expect(s.over).toBe(true);
    expect(s.history.length).toBe(ROUNDS);
  });
  it('die values within range', () => {
    const s = newState(3);
    const r = playRound(s, () => 0.5);
    expect(r.player).toBeGreaterThanOrEqual(1);
    expect(r.player).toBeLessThanOrEqual(SIDES);
    expect(r.ai).toBeGreaterThanOrEqual(1);
    expect(r.ai).toBeLessThanOrEqual(SIDES);
  });
  it('finalWinner matches scores', () => {
    const s = newState(4);
    s.playerScore = 3; s.aiScore = 1; s.over = true;
    expect(finalWinner(s)).toBe('player');
  });
});
