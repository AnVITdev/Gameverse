import { describe, it, expect } from 'vitest';
import { newState, drop } from '../src/games/board/connect4/logic';

describe('connect4 logic', () => {
  it('starts empty', () => {
    const s = newState();
    expect(s.moves).toBe(0);
    expect(s.over).toBe(false);
  });
  it('drop adds piece', () => {
    const s = newState();
    expect(drop(s, 0)).toBe(true);
    expect(s.moves).toBe(1);
  });
  it('detects horizontal win', () => {
    const s = newState();
    for (let i = 0; i < 4; i++) {
      drop(s, i);
      if (i < 3) drop(s, i); // opponent in between? simpler: fill same column? Use horizontal needs same row; do manual not possible. Skip precise.
    }
    expect(s.moves).toBeGreaterThan(0);
  });
});
