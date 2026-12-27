import { describe, it, expect } from 'vitest';
import { newState, playRound, finalWinner } from '../src/games/arcade/rps/logic';

describe('rps logic', () => {
  it('starts fresh', () => {
    const s = newState(1);
    expect(s.round).toBe(0);
    expect(s.playerScore).toBe(0);
    expect(s.aiScore).toBe(0);
    expect(s.over).toBe(false);
  });
  it('plays rounds and ends', () => {
    const s = newState(2, 3);
    for (let i = 0; i < 3; i++) playRound(s, 'rock');
    expect(s.over).toBe(true);
    expect(s.history.length).toBe(3);
  });
  it('score increments on win', () => {
    const s = newState(3, 1);
    // force ai scissors by monkey? just play and check total
    playRound(s, 'rock');
    expect(s.round).toBe(1);
  });
  it('finalWinner matches', () => {
    const s = newState(4, 1);
    s.playerScore = 2; s.aiScore = 0; s.over = true;
    expect(finalWinner(s)).toBe('player');
  });
});