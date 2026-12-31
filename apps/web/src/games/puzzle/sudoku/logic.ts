// Fill in Sudoku Numbers — pure logic: generate problems with unique solutions, check, hint, calculate points.
export type DiffId = 'easy' | 'medium' | 'hard' | 'asia';

export interface DiffDef { id: DiffId; name: string; icon: string; clues: number; base: number }

export const DIFFS: DiffDef[] = [
  { id: 'easy', name: 'Easy', icon: '🟢', clues: 40, base: 1000 },
  { id: 'medium', name: 'Normal', icon: '🟡', clues: 32, base: 1500 },
  { id: 'hard', name: 'Hard', icon: '🔴', clues: 26, base: 2000 },
  { id: 'asia', name: 'ASIA', icon: '💀', clues: 22, base: 3000 },
];

export const diffDef = (id: DiffId) => DIFFS.find((d) => d.id === id) ?? DIFFS[0];

export function mulberry(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const boxOf = (i: number) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);

/** Count the number of solutions (stop when reaching `limit`). Used to check questions with only 1 solution. */ 
export function countSolutions(grid: number[], limit = 2): number {
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (v) {
      const bit = 1 << (v - 1);
      rows[Math.floor(i / 9)] |= bit;
      cols[i % 9] |= bit;
      boxes[boxOf(i)] |= bit;
    }
  }
  let total = 0;
  const rec = () => {
    if (total >= limit) return;
    let best = -1;
    let bestMask = 0;
    let bestCnt = 10;
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue;
      const m = ~(rows[Math.floor(i / 9)] | cols[i % 9] | boxes[boxOf(i)]) & 0x1ff;
      let cnt = 0;
      let mm = m;
      while (mm) {
        mm &= mm - 1;
        cnt++;
      }
      if (cnt === 0) return;
      if (cnt < bestCnt) {
        bestCnt = cnt;
        best = i;
        bestMask = m;
        if (cnt === 1) break;
      }
    }
    if (best < 0) {
      total++;
      return;
    }
    const r = Math.floor(best / 9);
    const c = best % 9;
    const b = boxOf(best);
    for (let v = 1; v <= 9; v++) {
      const bit = 1 << (v - 1);
      if (!(bestMask & bit)) continue;
      grid[best] = v;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      rec();
      grid[best] = 0;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      if (total >= limit) break;
    }
  };
  rec();
  return total;
}

/** Create a fully valid table (use rng with seed to recreate). */ 
export function makeSolved(seed: number): number[] {
  const rng = mulberry(seed);
  const g = new Array<number>(81).fill(0);
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  const fill = (i: number): boolean => {
    if (i === 81) return true;
    const r = Math.floor(i / 9);
    const c = i % 9;
    const b = boxOf(i);
    const used = rows[r] | cols[c] | boxes[b];
    const cand: number[] = [];
    for (let v = 1; v <= 9; v++) if (!(used & (1 << (v - 1)))) cand.push(v);
    for (let k = cand.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [cand[k], cand[j]] = [cand[j], cand[k]];
    }
    for (const v of cand) {
      const bit = 1 << (v - 1);
      g[i] = v;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      if (fill(i + 1)) return true;
      g[i] = 0;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
    }
    return false;
  };
  fill(0);
  return g;
}

/** Create a problem from the full table: gradually remove cells but still keep the unique solution. */ 
export function makePuzzle(seed: number, clues: number): { solution: number[]; puzzle: number[] } {
  const solution = makeSolved(seed);
  const puzzle = [...solution];
  const rng = mulberry((seed ^ 0x9e3779b9) >>> 0);
  const order = Array.from({ length: 81 }, (_, i) => i);
  for (let k = order.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  let filled = 81;
  for (const i of order) {
    if (filled <= clues) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions([...puzzle], 2) !== 1) puzzle[i] = keep;
    else filled--;
  }
  return { solution, puzzle };
}

export function isSolved(grid: number[], solution?: number[]): boolean {
  for (let i = 0; i < 81; i++) {
    if (grid[i] === 0) return false;
    if (solution && grid[i] !== solution[i]) return false;
  }
  return conflicts(grid).every((c) => !c);
}

/** Which cell has the same number as another cell in the same row/column/3×3 block? */ 
export function conflicts(grid: number[]): boolean[] {
  const bad = new Array<boolean>(81).fill(false);
  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (!v) continue;
    const r = Math.floor(i / 9);
    const c = i % 9;
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let k = 0; k < 9; k++) {
      const rowCell = r * 9 + k;
      const colCell = k * 9 + c;
      const boxCell = (br + Math.floor(k / 3)) * 9 + (bc + (k % 3));
      for (const j of [rowCell, colCell, boxCell]) {
        if (j !== i && grid[j] === v) {
          bad[i] = true;
          bad[j] = true;
        }
      }
    }
  }
  return bad;
}

export interface SudokuState {
  diff: DiffId;
  solution: number[];
  grid: number[];
  given: boolean[];
  cursor: number;
  mistakes: number;
  hintsLeft: number;
  t: number;
  solved: boolean;
  score: number;
}

export const HINTS_PER_GAME = 3;

export function newSudoku(diff: DiffId, seed = 20241223): SudokuState {
  const d = diffDef(diff);
  const { solution, puzzle } = makePuzzle(seed, d.clues);
  const given = puzzle.map((v) => v !== 0);
  return {
    diff,
    solution,
    grid: puzzle,
    given,
    cursor: Math.max(0, puzzle.findIndex((v) => v === 0)),
    mistakes: 0,
    hintsLeft: HINTS_PER_GAME,
    t: 0,
    solved: false,
    score: 0,
  };
}

export function scoreFor(s: SudokuState): number {
  const base = diffDef(s.diff).base;
  const raw = base - Math.floor(s.t) * 2 - s.mistakes * 60 - (HINTS_PER_GAME - s.hintsLeft) * 80;
  return Math.max(100, raw);
}

function finishIfDone(s: SudokuState) {
  if (s.solved) return;
  for (let i = 0; i < 81; i++) if (s.grid[i] !== s.solution[i]) return;
  s.solved = true;
  s.score = scoreFor(s);
}

/** Enter a number in the box (0 = delete). Returns false if the cell is fixed or the game is finished. */ 
export function setCell(s: SudokuState, idx: number, v: number): boolean {
  if (s.solved || idx < 0 || idx > 80 || s.given[idx]) return false;
  if (v < 0 || v > 9) return false;
  const prev = s.grid[idx];
  if (prev === v) return true;
  s.grid[idx] = v;
  if (v !== 0 && v !== s.solution[idx]) s.mistakes++;
  finishIfDone(s);
  return true;
}

export const isWrong = (s: SudokuState, idx: number) => s.grid[idx] !== 0 && s.grid[idx] !== s.solution[idx];

/** Hint: fill in the currently selected cell correctly (if that cell is blank/wrong), otherwise the first cell is blank/wrong. */ 
export function hint(s: SudokuState, idx = -1): number {
  if (s.solved || s.hintsLeft <= 0) return -1;
  let target = idx >= 0 && !s.given[idx] && s.grid[idx] !== s.solution[idx] ? idx : -1;
  if (target < 0) {
    for (let i = 0; i < 81; i++) {
      if (!s.given[i] && s.grid[i] !== s.solution[i]) {
        target = i;
        break;
      }
    }
  }
  if (target < 0) return -1;
  s.grid[target] = s.solution[target];
  s.hintsLeft--;
  finishIfDone(s);
  return target;
}

/** Number of times each digit still needs to be filled in (how many out of 9 have been filled in correctly). */ 
export function remainingDigits(s: SudokuState): number[] {
  const placed = new Array(10).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = s.grid[i];
    if (v && v === s.solution[i]) placed[v]++;
  }
  const out = new Array<number>(10).fill(0);
  for (let v = 1; v <= 9; v++) out[v] = Math.max(0, 9 - placed[v]);
  return out;
}
