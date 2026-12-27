import { describe, expect, it } from 'vitest';
import { slideLine, moveBoard, spawnTile, newBoard, canMove, hasWon, maxTile } from '../src/games/puzzle/2048/logic';
import { seededRng, seedForDate } from '../src/engine/core';

describe('2048 — slide and merge', () => {
  it('slides tiles left and merges equal pairs once', () => {
    expect(slideLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], gained: 8, moved: true });
    expect(slideLine([2, 2, 4, 0])).toEqual({ line: [4, 4, 0, 0], gained: 4, moved: true });
    expect(slideLine([4, 2, 2, 4])).toEqual({ line: [4, 4, 4, 0], gained: 4, moved: true });
    expect(slideLine([2, 0, 0, 0])).toEqual({ line: [2, 0, 0, 0], gained: 0, moved: false });
    expect(slideLine([0, 0, 0, 0])).toEqual({ line: [0, 0, 0, 0], gained: 0, moved: false });
  });

  it('does not chain merges in one move', () => {
    expect(slideLine([4, 4, 8, 0])).toEqual({ line: [8, 8, 0, 0], gained: 8, moved: true });
    expect(slideLine([2, 2, 2, 0])).toEqual({ line: [4, 2, 0, 0], gained: 4, moved: true });
  });

  it('does not mutate the input board', () => {
    const b = [2, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const r = moveBoard(b, 4, 'left');
    expect(b[0]).toBe(2);
    expect(r.board[0]).toBe(4);
    expect(r.gained).toBe(4);
  });

  it('moves in all four directions on a 4x4 grid', () => {
    // column 0: 2,2,0,0
    const base = [
      2, 0, 0, 0,
      2, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 4,
    ];
    expect(moveBoard(base, 4, 'up').board[0]).toBe(4);
    const down = moveBoard(base, 4, 'down').board;
    expect(down[12]).toBe(4);
    expect(down[15]).toBe(4);
    const right = moveBoard([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4, 'right').board;
    expect(right[3]).toBe(4);
  });

  it('supports a 5x5 grid', () => {
    const b = new Array<number>(25).fill(0);
    b[1] = 2; b[2] = 2;
    const r = moveBoard(b, 5, 'left');
    expect(r.board[0]).toBe(4);
    expect(r.gained).toBe(4);
    expect(r.moved).toBe(true);
  });
});

describe('2048 — spawn, moves, win', () => {
  it('spawns only on empty cells and adds a 2 or 4', () => {
    const b = new Array<number>(16).fill(0);
    b.fill(2);
    b[7] = 0;
    expect(spawnTile(b, () => 0.5)).toBe(true);
    expect(b.filter((v) => v === 0).length).toBe(0);
    expect([2, 4]).toContain(b[7]);
    expect(spawnTile(b, () => 0.5)).toBe(false);
  });

  it('newBoard has exactly two tiles', () => {
    const b = newBoard(4);
    expect(b.length).toBe(16);
    expect(b.filter((v) => v !== 0).length).toBe(2);
  });

  it('detects when no move is possible', () => {
    const full = [
      2, 4, 2, 4,
      4, 2, 4, 2,
      2, 4, 2, 4,
      4, 2, 4, 2,
    ];
    expect(canMove(full, 4)).toBe(false);
    full[15] = 4;
    expect(canMove(full, 4)).toBe(true);
  });

  it('detects win tile and max tile', () => {
    const b = [2048, 2, 0, 0];
    expect(hasWon(b)).toBe(true);
    expect(hasWon([1024, 2], 2048)).toBe(false);
    expect(hasWon([4096, 0], 4096)).toBe(true);
    expect(maxTile([2, 512, 16])).toBe(512);
  });
});

describe('2048 — daily challenge', () => {
  it('makes the same board for everyone on the same day', () => {
    const d = new Date(2026, 11, 22);
    const a = newBoard(4, seededRng(seedForDate(d)));
    const b = newBoard(4, seededRng(seedForDate(d)));
    expect(a).toEqual(b);
    expect(a.filter((v) => v !== 0).length).toBe(2);
  });

  it('gives a different board on another day', () => {
    const a = newBoard(4, seededRng(seedForDate(new Date(2026, 11, 22))));
    const b = newBoard(4, seededRng(seedForDate(new Date(2026, 11, 23))));
    expect(a).not.toEqual(b);
  });
});
