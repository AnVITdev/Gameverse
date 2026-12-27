import { describe, expect, it } from 'vitest';
import { makeDeck, gridDims, isMatch, LEVELS, pairsForLevel, matchPoints, timeBonus } from '../src/games/puzzle/memory/logic';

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

  it('four difficulty levels have 6, 8, 12 and 14 pairs', () => {
    expect(LEVELS.map((l) => l.pairs)).toEqual([6, 8, 12, 14]);
    expect(pairsForLevel('easy')).toBe(6);
    expect(pairsForLevel('normal')).toBe(8);
    expect(pairsForLevel('hard')).toBe(12);
    expect(pairsForLevel('asia')).toBe(14);
    for (const l of LEVELS) {
      const deck = makeDeck(l.pairs);
      expect(deck.length).toBe(l.pairs * 2);
      const d = gridDims(l.pairs);
      expect(d.cols * d.rows).toBeGreaterThanOrEqual(l.pairs * 2);
    }
  });

  it('streak match points grow and cap', () => {
    expect(matchPoints(1)).toBe(100);
    expect(matchPoints(2)).toBe(140);
    expect(matchPoints(6)).toBe(300);
    expect(matchPoints(99)).toBe(300);
    expect(matchPoints(0)).toBe(100);
  });

  it('time bonus fades to zero', () => {
    expect(timeBonus(0)).toBe(300);
    expect(timeBonus(20)).toBe(180);
    expect(timeBonus(100)).toBe(0);
  });
});
