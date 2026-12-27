import { describe, expect, it } from 'vitest';
import { seededRng, seedForDate, BADGES } from '../src/engine/core';

describe('engine — seeded RNG', () => {
  it('returns the same sequence for the same seed', () => {
    const a = seededRng(12345), b = seededRng(12345);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
    const c = seededRng(12346);
    expect(a()).not.toBe(c());
  });

  it('stays inside [0, 1) and spreads values', () => {
    const r = seededRng(7);
    let sum = 0;
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 1000).toBeGreaterThan(0.4);
    expect(sum / 1000).toBeLessThan(0.6);
  });

  it('seedForDate is stable per day and different across days', () => {
    const d1 = new Date(2026, 11, 22);
    const d2 = new Date(2026, 11, 22);
    const d3 = new Date(2026, 11, 23);
    expect(seedForDate(d1)).toBe(seedForDate(d2));
    expect(seedForDate(d1)).not.toBe(seedForDate(d3));
    expect(Number.isInteger(seedForDate(d1))).toBe(true);
  });

  it('declares unique badge ids', () => {
    const ids = BADGES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(4);
  });
});
