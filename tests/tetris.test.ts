import { describe, expect, it } from 'vitest';
import {
  SHAPES, COLS, ROWS, makeBoard, collides, ghostY, fullRows, clearRows, tryRotate, scoreForClear, levelForLines,
  rotateCW, rotateCCW, Piece, Mat, KICKS_I, KICKS_JLSTZ,
} from '../src/games/tetris/logic';

const piece = (type: number, x = 3, y = 0, rot = 0): Piece => ({ type, m: SHAPES[type].map((r) => r.slice()), x, y, rot });

describe('tetris — rotation and SRS kicks', () => {
  it('four clockwise rotations return every piece to its start shape', () => {
    for (let t = 0; t < 7; t++) {
      let m = SHAPES[t];
      for (let i = 0; i < 4; i++) m = rotateCW(m);
      expect(m).toEqual(SHAPES[t]);
      for (let i = 0; i < 4; i++) m = rotateCCW(m);
      expect(m).toEqual(SHAPES[t]);
    }
  });

  it('CW then CCW is the identity', () => {
    for (let t = 0; t < 7; t++) expect(rotateCCW(rotateCW(SHAPES[t]))).toEqual(SHAPES[t]);
  });

  it('O piece never rotates and has 4 cells', () => {
    expect(tryRotate(makeBoard(), piece(3, 4), 1)).toBeNull();
    expect(SHAPES[3].flat().filter(Boolean).length).toBe(4);
  });

  it('every rotation state of every piece is reachable in an empty board', () => {
    for (let t = 0; t < 7; t++) {
      if (t === 3) continue;
      let p = piece(t, 3);
      for (let i = 0; i < 4; i++) {
        const r = tryRotate(makeBoard(), p, 1);
        expect(r).not.toBeNull();
        p = { type: t, m: r!.m, x: r!.x, y: r!.y, rot: r!.rot };
        expect(collides(makeBoard(), p.m, p.x, p.y)).toBe(false);
      }
      expect(p.rot).toBe(0);
      expect(p.m).toEqual(SHAPES[t]);
    }
  });

  it('I piece kicks off the left wall to x=0', () => {
    // state 1 has its blocks in column 2 of the 4x4 box -> x=-2 puts them on column 0
    const p: Piece = { type: 0, m: rotateCW(SHAPES[0]), x: -2, y: 5, rot: 1 };
    expect(collides(makeBoard(), p.m, p.x, p.y)).toBe(false);
    const r = tryRotate(makeBoard(), p, 1)!;
    expect(r).not.toBeNull();
    expect(r.x).toBe(0);
    expect(r.rot).toBe(2);
    expect(r.m).toEqual(rotateCW(rotateCW(SHAPES[0])));
    expect(collides(makeBoard(), r.m, r.x, r.y)).toBe(false);
  });

  it('kick fails when all five kick positions are blocked', () => {
    // surround a T piece with a full board at every candidate spot
    const b: Mat = makeBoard();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) b[y][x] = 1;
    // carve only the T spawn cells
    b[4][4] = b[5][3] = b[5][4] = b[5][5] = -1;
    const p = piece(5, 3, 4);
    expect(collides(b, p.m, p.x, p.y)).toBe(false);
    expect(tryRotate(b, p, 1)).toBeNull();
  });

  it('kick tables are complete for all 8 transitions', () => {
    for (const t of [KICKS_I, KICKS_JLSTZ]) {
      expect(Object.keys(t).sort()).toEqual(['0>1', '0>3', '1>0', '1>2', '2>1', '2>3', '3>0', '3>2']);
      for (const k of Object.values(t)) {
        expect(k.length).toBe(5);
        expect(k[0]).toEqual([0, 0]);
      }
    }
  });
});

describe('tetris — board, gravity and scoring', () => {
  it('collides with walls, floor and settled blocks', () => {
    const b = makeBoard();
    expect(collides(b, SHAPES[3], 0, 0)).toBe(false);
    expect(collides(b, SHAPES[3], -1, 0)).toBe(true);
    expect(collides(b, SHAPES[3], COLS - 1, 0)).toBe(true);
    expect(collides(b, SHAPES[3], 4, ROWS - 1)).toBe(true);
    b[10][4] = 2;
    expect(collides(b, SHAPES[3], 4, 9)).toBe(true);
    expect(collides(b, SHAPES[3], 5, 9)).toBe(false);
  });

  it('ghost lands on the floor or on top of the stack', () => {
    const b = makeBoard();
    expect(ghostY(b, SHAPES[3], 4, 0)).toBe(ROWS - 2);
    b[15][4] = 1;
    expect(ghostY(b, SHAPES[3], 4, 0)).toBe(13);
  });

  it('finds and removes full rows, keeping the rest in order', () => {
    const b = makeBoard();
    b[19] = new Array(COLS).fill(3);
    b[18] = new Array(COLS).fill(3);
    b[17][0] = 5;
    b[17][1] = 6;
    expect(fullRows(b)).toEqual([18, 19]);
    const nb = clearRows(b, [18, 19]);
    expect(nb.length).toBe(ROWS);
    expect(nb[19][0]).toBe(5);
    expect(nb[19][1]).toBe(6);
    expect(nb[19][2]).toBe(-1);
    expect(nb[18].every((c) => c === -1)).toBe(true);
    expect(fullRows(nb)).toEqual([]);
    expect(b[19][0]).toBe(3); // original board untouched
  });

  it('removes non-adjacent rows correctly', () => {
    const b = makeBoard();
    b[19] = new Array(COLS).fill(1);
    b[15] = new Array(COLS).fill(2);
    b[16][5] = 4;
    const nb = clearRows(b, [15, 19]);
    expect(nb[17][5]).toBe(4);
    expect(nb[19].every((c) => c === -1)).toBe(true);
  });

  it('scores single, tetris, combos and levels like the rule card says', () => {
    expect(scoreForClear(1, 1, 1).total).toBe(100);
    expect(scoreForClear(2, 3, 1).total).toBe(900);
    expect(scoreForClear(3, 2, 1).total).toBe(1000);
    expect(scoreForClear(4, 1, 1).total).toBe(800);
    expect(scoreForClear(4, 2, 3).total).toBe(800 * 2 + 50 * 2 * 2);
    expect(scoreForClear(0, 5, 4).total).toBe(0);
    expect(levelForLines(0)).toBe(1);
    expect(levelForLines(9)).toBe(1);
    expect(levelForLines(10)).toBe(2);
    expect(levelForLines(25)).toBe(3);
  });
});
