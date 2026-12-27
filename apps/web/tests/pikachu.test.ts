import { describe, expect, it } from 'vitest';
import {
  EMPTY, makeBoard, cloneBoard, findPath, canLink, clearPair, findMove, countLeft, isCleared,
  shuffleBoard, scoreForLink, starsForTime, SIZES,
} from '../src/games/puzzle/pikachu/logic';

const E = EMPTY;

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

describe('pikachu logic', () => {
  it('makeBoard fills every cell with pairs and respects kinds', () => {
    const b = makeBoard(6, 10, 15);
    expect(b.length).toBe(6);
    expect(b[0].length).toBe(10);
    const counts: Record<number, number> = {};
    for (const row of b) for (const v of row) counts[v] = (counts[v] ?? 0) + 1;
    expect(Object.keys(counts).length).toBe(15);
    for (const k of Object.keys(counts)) expect(counts[Number(k)] % 2).toBe(0);
    for (const row of b) for (const v of row) expect(v).toBeGreaterThanOrEqual(0);
  });

  it('makeBoard works when pairs are not a multiple of kinds', () => {
    const b = makeBoard(4, 5, 16); // 10 cặp, 16 loại
    const counts: Record<number, number> = {};
    for (const row of b) for (const v of row) counts[v] = (counts[v] ?? 0) + 1;
    expect(Object.keys(counts).length).toBe(10);
    for (const k of Object.keys(counts)) expect(counts[Number(k)]).toBe(2);
  });

  it('makeBoard rejects odd cell count', () => {
    expect(() => makeBoard(3, 3, 4)).toThrow();
  });

  it('connects two tiles on the same row with 0 turns', () => {
    const b = [
      [1, E, E, 1],
      [E, E, E, E],
      [2, E, E, 2],
    ];
    expect(canLink(b, { r: 0, c: 0 }, { r: 0, c: 3 })).toBe(true);
    expect(canLink(b, { r: 0, c: 0 }, { r: 2, c: 0 })).toBe(false); // khác giá trị
    expect(findPath(b, { r: 0, c: 0 }, { r: 0, c: 3 })?.length).toBe(2);
  });

  it('routes around a blocking tile with 2 turns', () => {
    const b = [
      [1, 3, E, 1],
      [E, E, E, E],
    ];
    expect(canLink(b, { r: 0, c: 0 }, { r: 0, c: 3 })).toBe(true);
    expect(findPath(b, { r: 0, c: 0 }, { r: 0, c: 3 })?.length).toBe(4);
  });

  it('connects with 1 turn when a corner is free', () => {
    const b = [
      [5, E, E],
      [3, E, 5],
    ];
    const p = findPath(b, { r: 0, c: 0 }, { r: 1, c: 2 });
    expect(p).not.toBeNull();
    expect(p?.length).toBe(3);
    expect(p?.[1]).toEqual({ r: 0, c: 2 });
  });

  it('connects around the outside edge with 2 turns', () => {
    const b = [
      [7, 9, 7],
      [9, 9, 9],
    ];
    const p = findPath(b, { r: 0, c: 0 }, { r: 0, c: 2 });
    expect(p).not.toBeNull();
    expect(p?.[0]).toEqual({ r: 0, c: 0 });
    expect(p?.[p.length - 1]).toEqual({ r: 0, c: 2 });
    expect(p?.some((q) => q.r === -1)).toBe(true);
  });

  it('2 tiles locked inside a wall cannot connect', () => {
    const walled = [
      [2, 2, 2, 2, 2],
      [2, 6, 2, 6, 2],
      [2, 2, 2, 2, 2],
    ];
    expect(canLink(walled, { r: 1, c: 1 }, { r: 1, c: 3 })).toBe(false);
    expect(findPath(walled, { r: 1, c: 1 }, { r: 1, c: 3 })).toBeNull();
  });

  it('a 2-turn path exists through an open border corridor', () => {
    const b = [
      [2, 2, 2, 2, 2],
      [2, 6, 2, 6, 2],
      [2, 2, 3, 3, 2],
    ];
    // cặp 3 ở hàng cuối nối trực tiếp; cặp 6 bị tường kín nên không nối được
    expect(canLink(b, { r: 2, c: 2 }, { r: 2, c: 3 })).toBe(true);
    expect(canLink(b, { r: 1, c: 1 }, { r: 1, c: 3 })).toBe(false);
  });

  it('requires equal non-empty values on distinct cells', () => {
    const b = [
      [1, 2, E],
      [E, E, E],
    ];
    expect(canLink(b, { r: 0, c: 0 }, { r: 0, c: 1 })).toBe(false);
    expect(canLink(b, { r: 0, c: 0 }, { r: 0, c: 0 })).toBe(false);
    expect(canLink(b, { r: 0, c: 2 }, { r: 1, c: 1 })).toBe(false);
    expect(canLink(b, { r: 0, c: 0 }, { r: 5, c: 5 })).toBe(false);
  });

  it('clearPair removes a valid pair once', () => {
    const b = [
      [3, E, 3],
      [E, E, E],
    ];
    expect(clearPair(b, { r: 0, c: 0 }, { r: 0, c: 2 })).toBe(true);
    expect(b[0][0]).toBe(EMPTY);
    expect(b[0][2]).toBe(EMPTY);
    expect(clearPair(b, { r: 0, c: 0 }, { r: 0, c: 2 })).toBe(false);
    expect(isCleared(b)).toBe(true);
    expect(countLeft(b)).toBe(0);
  });

  it('findMove returns null on a dead board and a valid pair otherwise', () => {
    const dead = [
      [1, 2],
      [3, 4],
    ];
    expect(findMove(dead)).toBeNull();
    const b = [
      [2, 2, 2, 2, 2],
      [2, 6, 2, 6, 2],
      [2, 2, 3, 3, 2],
    ];
    const mv = findMove(b);
    expect(mv).not.toBeNull();
    if (mv) expect(clearPair(b, mv[0], mv[1])).toBe(true);
  });

  it('a fresh board always has a move and is never cleared', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = makeBoard(8, 12, 16, lcg(seed * 7919));
      expect(findMove(b)).not.toBeNull();
      expect(isCleared(b)).toBe(false);
      expect(countLeft(b)).toBe(96);
    }
  });

  it('shuffleBoard keeps values and empty spots and leaves a playable board', () => {
    const b = makeBoard(6, 10, 15, lcg(7));
    const mv = findMove(b)!;
    expect(clearPair(b, mv[0], mv[1])).toBe(true);
    const before = cloneBoard(b);
    const ok = shuffleBoard(b, lcg(42));
    expect(ok).toBe(true);
    expect(countLeft(b)).toBe(countLeft(before));
    for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) {
      expect(b[r][c] === EMPTY).toBe(before[r][c] === EMPTY);
    }
    const a1 = before.flat().filter((v) => v !== EMPTY).sort((x, y) => x - y);
    const a2 = b.flat().filter((v) => v !== EMPTY).sort((x, y) => x - y);
    expect(a2).toEqual(a1);
    expect(findMove(b)).not.toBeNull();
  });

  it('shuffleBoard restores the board when it cannot create a move', () => {
    const b = [
      [1, EMPTY, 2],
      [EMPTY, EMPTY, EMPTY],
    ];
    expect(findMove(b)).toBeNull();
    expect(shuffleBoard(b, () => 0.5, 5)).toBe(false);
    expect(b[0][0]).toBe(1);
    expect(b[0][2]).toBe(2);
  });

  it('scores and stars grow with combos and speed; sizes are valid', () => {
    expect(scoreForLink(1)).toBe(100);
    expect(scoreForLink(3)).toBe(140);
    expect(starsForTime(10, 8, 12)).toBe(3);
    expect(starsForTime(60, 8, 12)).toBe(2);
    expect(starsForTime(200, 8, 12)).toBe(1);
    for (const s of Object.values(SIZES)) expect((s.rows * s.cols) % 2).toBe(0);
  });
});
