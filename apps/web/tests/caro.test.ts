import { describe, expect, it } from 'vitest';
import {
  CARO_SIZE, newBoard, place, winningLine, isFull, candidates, evaluateMove, aiChoose, CaroBoard,
} from '../src/games/board/caro/logic';

const at = (size: number, r: number, c: number) => r * size + c;

describe('caro — win detection', () => {
  it('detects 5 in a row horizontally, vertically and diagonally', () => {
    const size = 15;
    const b = newBoard(size);
    for (let c = 3; c < 8; c++) place(b, size, at(size, 7, c), 1);
    expect(winningLine(b, size, at(size, 7, 5), 1)).toHaveLength(5);
    expect(winningLine(b, size, at(size, 7, 5), 2)).toBeNull();

    const v = newBoard(size);
    for (let r = 2; r < 7; r++) place(v, size, at(size, r, 4), 2);
    expect(winningLine(v, size, at(size, 5, 4), 2)).toHaveLength(5);

    const d = newBoard(size);
    for (let k = 0; k < 5; k++) place(d, size, at(size, 1 + k, 1 + k), 1);
    expect(winningLine(d, size, at(size, 3, 3), 1)).toHaveLength(5);

    const ad = newBoard(size);
    for (let k = 0; k < 5; k++) place(ad, size, at(size, 4 + k, 10 - k), 2);
    expect(winningLine(ad, size, at(size, 6, 8), 2)).toHaveLength(5);
  });

  it('does not win with only 4 in a row and returns a run longer than 5', () => {
    const size = 15;
    const b = newBoard(size);
    for (let c = 0; c < 4; c++) place(b, size, at(size, 0, c), 1);
    expect(winningLine(b, size, at(size, 0, 2), 1)).toBeNull();
    place(b, size, at(size, 0, 4), 1);
    place(b, size, at(size, 0, 5), 1);
    expect(winningLine(b, size, at(size, 0, 2), 1)).toHaveLength(6);
  });

  it('rejects occupied cells and detects a full board', () => {
    const b = newBoard(3);
    expect(place(b, 3, 0, 1)).toBe(true);
    expect(place(b, 3, 0, 2)).toBe(false);
    expect(isFull(b)).toBe(false);
    for (let i = 1; i < 9; i++) place(b, 3, i, 1);
    expect(isFull(b)).toBe(true);
  });
});

describe('caro — AI', () => {
  it('starts at the center on an empty board', () => {
    const b = newBoard();
    const cands = candidates(b, CARO_SIZE);
    expect(cands).toEqual([at(CARO_SIZE, 7, 7)]);
    expect(aiChoose(b, CARO_SIZE, 2, 1)).toBe(at(CARO_SIZE, 7, 7));
  });

  it('takes an immediate winning move', () => {
    const size = 15;
    const b: CaroBoard = newBoard(size);
    for (let c = 0; c < 4; c++) place(b, size, at(size, 7, 4 + c), 2);
    // Opponent also has an open four; AI must finish its own five.
    for (let c = 0; c < 4; c++) place(b, size, at(size, 9, 4 + c), 1);
    const move = aiChoose(b, size, 2, 1, () => 0.5);
    expect([at(size, 7, 3), at(size, 7, 8)]).toContain(move);
  });

  it('blocks an open four of the opponent when it cannot win', () => {
    const size = 15;
    const b = newBoard(size);
    for (let c = 0; c < 4; c++) place(b, size, at(size, 5, 5 + c), 1);
    const move = aiChoose(b, size, 2, 1, () => 0.5);
    expect([at(size, 5, 4), at(size, 5, 9)]).toContain(move);
  });

  it('blocks a closed four at the only open end', () => {
    const size = 15;
    const b = newBoard(size);
    place(b, size, at(size, 5, 4), 2); // block left end
    for (let c = 0; c < 4; c++) place(b, size, at(size, 5, 5 + c), 1);
    const move = aiChoose(b, size, 2, 1, () => 0.5);
    expect(move).toBe(at(size, 5, 9));
  });

  it('extends its own three instead of a random spot', () => {
    const size = 15;
    const b = newBoard(size);
    for (let c = 0; c < 3; c++) place(b, size, at(size, 7, 6 + c), 2);
    place(b, size, at(size, 7, 9), 1); // one end blocked, extend other side or build
    const move = aiChoose(b, size, 2, 1, () => 0.5);
    expect(b[move]).toBe(0);
    expect([at(size, 7, 5), at(size, 7, 8), at(size, 7, 10)]).toContain(move);
  });

  it('evaluateMove scores a win above an open three', () => {
    const size = 15;
    const b = newBoard(size);
    for (let c = 0; c < 4; c++) place(b, size, at(size, 3, 2 + c), 1);
    for (let c = 0; c < 3; c++) place(b, size, at(size, 10, 2 + c), 2);
    const win = evaluateMove(b, size, at(size, 3, 6), 1);
    const three = evaluateMove(b, size, at(size, 10, 5), 2);
    expect(win).toBeGreaterThan(three);
    expect(win).toBeGreaterThanOrEqual(1_000_000);
    // Board must be restored after evaluation
    expect(b[at(size, 3, 6)]).toBe(0);
  });
});
