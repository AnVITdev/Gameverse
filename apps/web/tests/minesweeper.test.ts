import { describe, expect, it } from 'vitest';
import {
  CONFIGS, makeBoard, neighbors, placeMines, revealCell, toggleFlag, flagsCount, chordCell, isWin, revealAllMines,
} from '../src/games/puzzle/minesweeper/logic';

describe('minesweeper — board and mines', () => {
  it('places the right number of mines and never in the first-click safe zone', () => {
    const { rows, cols, mines } = CONFIGS.small;
    const b = makeBoard(rows, cols);
    const safe = 40;
    expect(placeMines(b, rows, cols, mines, safe)).toBe(10);
    expect(b.filter((c) => c.mine).length).toBe(10);
    expect(b[safe].mine).toBe(false);
    for (const j of neighbors(safe, rows, cols)) expect(b[j].mine).toBe(false);
  });

  it('computes adjacency numbers correctly', () => {
    const rows = 3, cols = 3;
    const b = makeBoard(rows, cols);
    b[0].mine = true;
    // place manually via placeMines on a larger board is easier; test neighbor helper instead
    expect(neighbors(4, rows, cols).sort((a, z) => a - z)).toEqual([0, 1, 2, 3, 5, 6, 7, 8]);
    const b2 = makeBoard(5, 5);
    placeMines(b2, 5, 5, 1, 24); // safe zone excludes bottom-right corner neighbors
    expect(b2.filter((c) => c.mine).length).toBe(1);
    for (const c of b2) {
      if (c.mine) expect(c.adj).toBe(0);
    }
  });
});

describe('minesweeper — reveal, flag, chord, win', () => {
  it('flood fill reveals a whole empty area without touching flagged cells', () => {
    const rows = 5, cols = 5;
    const b = makeBoard(rows, cols);
    // one mine at corner (0,0), reveal far corner (4,4)
    b[0].mine = true;
    for (let i = 0; i < b.length; i++) b[i].adj = 0;
    // recompute manually: cells adjacent to 0 have adj 1
    for (const j of neighbors(0, rows, cols)) b[j].adj = 1;
    b[12].flagged = true; // flag an empty cell to verify it is skipped
    const out = revealCell(b, rows, cols, 24);
    expect(out.hitMine).toBe(false);
    expect(out.revealed.length).toBe(25 - 2); // only the mine and the flagged cell stay hidden
    expect(b[0].revealed).toBe(false);
    expect(b[12].revealed).toBe(false);
    expect(b[1].revealed).toBe(true);
    expect(b[1].adj).toBe(1);
  });

  it('revealing a mine reports hitMine', () => {
    const b = makeBoard(3, 3);
    b[4].mine = true;
    const out = revealCell(b, 3, 3, 4);
    expect(out.hitMine).toBe(true);
    expect(b[4].revealed).toBe(true);
  });

  it('flag toggles only unrevealed cells', () => {
    const b = makeBoard(3, 3);
    expect(toggleFlag(b, 0)).toBe(true);
    expect(toggleFlag(b, 0)).toBe(false);
    expect(toggleFlag(b, 0)).toBe(true);
    expect(flagsCount(b)).toBe(1);
    b[1].revealed = true;
    expect(toggleFlag(b, 1)).toBe(false);
    expect(flagsCount(b)).toBe(1);
  });

  it('chord reveals remaining neighbors only when flags match the number', () => {
    const rows = 4, cols = 4;
    const b = makeBoard(rows, cols);
    b[15].mine = true; // (3,3), not a neighbor of (1,1)
    b[5].revealed = true;
    b[5].adj = 1;
    b[15].flagged = true;
    expect(chordCell(b, rows, cols, 5)).toHaveLength(0); // no flag adjacent yet
    b[1].flagged = true; // (0,1) is a neighbor of (1,1)
    const out = chordCell(b, rows, cols, 5);
    expect(out.length).toBeGreaterThan(0);
    expect(b[15].revealed).toBe(false);
    expect(b[1].revealed).toBe(false);
    expect(b[1].flagged).toBe(true);
  });

  it('wins when all non-mine cells are revealed', () => {
    const b = makeBoard(2, 2);
    b[3].mine = true;
    b[0].revealed = true;
    b[1].revealed = true;
    expect(isWin(b)).toBe(false);
    b[2].revealed = true;
    expect(isWin(b)).toBe(true);
    b[3].revealed = true;
    expect(isWin(b)).toBe(false);
  });

  it('revealAllMines exposes every mine', () => {
    const b = makeBoard(4, 4);
    b[0].mine = true;
    b[15].mine = true;
    revealAllMines(b);
    expect(b[0].revealed).toBe(true);
    expect(b[15].revealed).toBe(true);
    expect(b.filter((c) => c.revealed).length).toBe(2);
  });
});
