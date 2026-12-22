import { describe, expect, it } from 'vitest';
import { makeDeck, gridDims, isMatch } from '../src/games/memory/logic';

describe('memory logic', () => {
  it('deck has pairCount*2 cards with each pair twice', () => {
    const deck = makeDeck(8);
    expect(deck.length).toBe(16);
    const counts: Record<number, number> = {};
    for (const v of deck) counts[v] = (counts[v] ?? 0) + 1;
    for (let i = 0; i < 8; i++) expect(counts[i]).toBe(2);
  });

  it('gridDims fits all cards', () => {
    const d = gridDims(8);
    expect(d.cols * d.rows).toBeGreaterThanOrEqual(16);
  });

  it('isMatch compares values', () => {
    expect(isMatch(3, 3)).toBe(true);
    expect(isMatch(3, 4)).toBe(false);
  });
});
