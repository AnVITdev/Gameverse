import { describe, it, expect } from 'vitest';
import {
  DIFFS, countSolutions, makeSolved, makePuzzle, conflicts, isSolved, newSudoku, setCell, hint, isWrong,
  remainingDigits, scoreFor, HINTS_PER_GAME,
} from '../src/games/puzzle/sudoku/logic';

const valid = (g: number[]) => {
  expect(g).toHaveLength(81);
  expect(g.every((v) => v >= 1 && v <= 9)).toBe(true);
  for (let r = 0; r < 9; r++) expect(new Set(g.slice(r * 9, r * 9 + 9)).size).toBe(9);
  for (let c = 0; c < 9; c++) expect(new Set(Array.from({ length: 9 }, (_, r) => g[r * 9 + c])).size).toBe(9);
  for (let b = 0; b < 9; b++) {
    const s = new Set<number>();
    for (let k = 0; k < 9; k++) s.add(g[Math.floor(b / 3) * 27 + (k < 3 ? k : k % 3) + Math.floor(k / 3) * 9 + (b % 3) * 3]);
    expect(s.size).toBe(9);
  }
  expect(conflicts(g).every((x) => !x)).toBe(true);
};

describe('Điền Số Sudoku', () => {
  it('bàn đầy đủ hợp lệ theo hạt giống và tái lập được', () => {
    const a = makeSolved(12345);
    const b = makeSolved(12345);
    valid(a);
    expect(a).toEqual(b);
    expect(makeSolved(54321)).not.toEqual(a);
    expect(valid(makeSolved(7) as number[]) ?? true).toBe(true);
  });

  it('đếm lời giải: bàn trống có ít nhất 2, bàn đầy có đúng 1', () => {
    expect(countSolutions(new Array(81).fill(0), 2)).toBe(2);
    const solved = makeSolved(99);
    expect(countSolutions([...solved], 2)).toBe(1);
  });

  it('đề có lời giải duy nhất trùng bàn gốc và đủ số ô gợi ý', () => {
    for (const d of DIFFS) {
      const { solution, puzzle } = makePuzzle(20241223, d.clues);
      valid(solution);
      const givens = puzzle.filter((v) => v !== 0).length;
      expect(givens).toBeGreaterThanOrEqual(d.clues);
      expect(givens).toBeLessThanOrEqual(81);
      puzzle.forEach((v, i) => {
        if (v !== 0) expect(v).toBe(solution[i]);
      });
      expect(countSolutions([...puzzle], 2)).toBe(1);
      expect(isSolved(solution, solution)).toBe(true);
      expect(isSolved(puzzle)).toBe(false);
    }
  });

  it('phát hiện trùng số trong hàng / cột / khối', () => {
    const g = new Array(81).fill(0);
    expect(conflicts(g).every((c) => !c)).toBe(true);
    g[0] = 5;
    g[4] = 5; // cùng hàng, cùng khối
    const c1 = conflicts(g);
    expect(c1[0]).toBe(true);
    expect(c1[4]).toBe(true);
    const g2 = new Array(81).fill(0);
    g2[0] = 7;
    g2[72] = 7; // cùng cột
    const c2 = conflicts(g2);
    expect(c2[0] && c2[72]).toBe(true);
  });

  it('điền đúng thì không lỗi, điền sai tăng lỗi và ô sai bị đánh dấu', () => {
    const s = newSudoku('easy', 555);
    const empty = s.grid.findIndex((v) => v === 0);
    expect(empty).toBeGreaterThanOrEqual(0);
    const right = s.solution[empty];
    const wrong = (right % 9) + 1;
    expect(setCell(s, empty, wrong)).toBe(true);
    expect(s.mistakes).toBe(1);
    expect(isWrong(s, empty)).toBe(true);
    expect(setCell(s, empty, 0)).toBe(true);
    expect(isWrong(s, empty)).toBe(false);
    expect(setCell(s, empty, right)).toBe(true);
    expect(isWrong(s, empty)).toBe(false);
    expect(s.mistakes).toBe(1);
    // ô cố định của đề không sửa được
    const giv = s.given.findIndex((v) => v);
    expect(setCell(s, giv, 0)).toBe(false);
    expect(setCell(s, giv, ((s.grid[giv] % 9) + 1))).toBe(false);
  });

  it('gợi ý điền đúng ô và giảm lượt, hết lượt thì thôi', () => {
    const s = newSudoku('easy', 777);
    const idx = s.grid.findIndex((v) => v === 0);
    const target = hint(s, idx);
    expect(target).toBe(idx);
    expect(s.grid[idx]).toBe(s.solution[idx]);
    expect(s.hintsLeft).toBe(HINTS_PER_GAME - 1);
    for (let k = 0; k < HINTS_PER_GAME; k++) hint(s);
    expect(s.hintsLeft).toBe(0);
    const before = s.grid.filter((v) => v === 0).length;
    expect(hint(s)).toBe(-1);
    expect(s.grid.filter((v) => v === 0).length).toBe(before);
  });

  it('điền kín đúng hết thì thắng, tính điểm theo thời gian và lỗi', () => {
    const s = newSudoku('easy', 888);
    const empty = s.grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
    expect(empty.length).toBeGreaterThan(30);
    for (const i of empty.slice(0, -1)) setCell(s, i, s.solution[i]);
    expect(s.solved).toBe(false);
    s.t = 120;
    setCell(s, empty[empty.length - 1], s.solution[empty[empty.length - 1]]);
    expect(s.solved).toBe(true);
    expect(s.score).toBe(scoreFor(s));
    expect(s.score).toBe(Math.max(100, 1000 - 240));
    // sau khi thắng không sửa được nữa
    expect(setCell(s, empty[0], 0)).toBe(false);
  });

  it('đếm số còn thiếu của mỗi chữ số', () => {
    const s = newSudoku('medium', 321);
    const rem = remainingDigits(s);
    for (let v = 1; v <= 9; v++) {
      const placed = s.grid.filter((x, i) => x === v && s.solution[i] === v).length;
      expect(rem[v]).toBe(9 - placed);
    }
    // điền đúng 1 ô thì số còn lại giảm 1
    const idx = s.grid.findIndex((v) => v === 0);
    const d = s.solution[idx];
    const before = rem[d];
    hint(s, idx);
    expect(remainingDigits(s)[d]).toBe(before - 1);
  });
});
