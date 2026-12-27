import { describe, it, expect } from 'vitest';
import { newMahjong, removePair, isFree, step } from '../src/games/puzzle/mahjong/logic';

describe('mahjong logic', () => {
  it('has 144 tiles', () => {
    const s = newMahjong(1);
    expect(s.tiles.length).toBe(144);
  });

  it('removes matching free pair', () => {
    const s = newMahjong(1);
    const free = s.tiles.filter((t) => !t.removed && isFree(s, t));
    let a = free[0], b: any;
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (free[i].type === free[j].type) { a = free[i]; b = free[j]; break; }
    if (!b) return;
    const before = s.tiles.filter((t) => !t.removed).length;
    expect(removePair(s, a.id, b.id)).toBe(true);
    expect(s.tiles.filter((t) => !t.removed).length).toBe(before - 2);
  });

  it('rejects mismatched types', () => {
    const s = newMahjong(1);
    const a = s.tiles.find((t) => !t.removed && isFree(s, t))!;
    const b = s.tiles.find((t) => !t.removed && t.id !== a.id && t.type !== a.type && isFree(s, t))!;
    expect(removePair(s, a.id, b.id)).toBe(false);
  });

  it('loses when time runs out', () => {
    const s = newMahjong(1);
    s.time = 0.1;
    step(s, 0.2);
    expect(s.phase).toBe('lose');
  });
});