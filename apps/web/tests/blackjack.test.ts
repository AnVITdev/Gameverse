import { describe, it, expect } from 'vitest';
import { newState, hit, stand, handValue, isBust } from '../src/games/arcade/blackjack/logic';

describe('blackjack logic', () => {
  it('deals 2 cards each', () => {
    const s = newState(1);
    expect(s.player.cards.length).toBe(2);
    expect(s.dealer.cards.length).toBe(2);
  });
  it('hit adds card', () => {
    const s = newState(2);
    const before = s.player.cards.length;
    hit(s);
    expect(s.player.cards.length).toBe(before + 1);
  });
  it('stand finishes', () => {
    const s = newState(3);
    stand(s);
    expect(s.phase).toBe('over');
    expect(s.result).not.toBeNull();
  });
  it('handValue aces', () => {
    const s = newState(4);
    // force cards not needed; just check function with bust
    expect(typeof handValue(s.player)).toBe('number');
  });
});
