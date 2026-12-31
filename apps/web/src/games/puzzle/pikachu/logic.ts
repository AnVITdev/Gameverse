// Connect (Pikachu) — pure logic: chessboard, find connection ≤ 2 folds, hint, shuffle.
export const EMPTY = -1;
export type Board = number[][];
export interface Pos { r: number; c: number; }

export const SIZES = {
  easy: { rows: 6, cols: 10, kinds: 15, shuffles: 5, hints: 5 },
  normal: { rows: 8, cols: 12, kinds: 16, shuffles: 5, hints: 3 },
  hard: { rows: 10, cols: 14, kinds: 16, shuffles: 4, hints: 3 },
  asia: { rows: 12, cols: 16, kinds: 16, shuffles: 3, hints: 2 },
} as const;
export type SizeId = keyof typeof SIZES;

export function makeBoard(rows: number, cols: number, kinds: number, rng: () => number = Math.random): Board {
  const cells = rows * cols;
  if (cells % 2 !== 0) throw new Error('rows * cols must be even');
  if (kinds < 1) throw new Error('kinds must be >= 1');
  const pairs = cells / 2;
  const vals: number[] = [];
  for (let i = 0; i < pairs; i++) {
    const k = i % kinds;
    vals.push(k, k);
  }
  for (let i = vals.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = vals[i]; vals[i] = vals[j]; vals[j] = t;
  }
  const board: Board = [];
  for (let r = 0; r < rows; r++) board.push(vals.slice(r * cols, (r + 1) * cols));
  return board;
}

export function cloneBoard(b: Board): Board {
  return b.map((row) => row.slice());
}

export function inBounds(b: Board, r: number, c: number): boolean {
  return r >= 0 && r < b.length && c >= 0 && c < b[0].length;
}

/** Empty cells to go through: outside the table (circle) can always go; in the table must be EMPTY. */ 
export function isFree(b: Board, r: number, c: number): boolean {
  if (!inBounds(b, r, c)) return true;
  return b[r][c] === EMPTY;
}

function clearLine(b: Board, a: Pos, c: Pos): boolean {
  if (a.r === c.r) {
    const s = Math.min(a.c, c.c), e = Math.max(a.c, c.c);
    for (let x = s + 1; x < e; x++) if (!isFree(b, a.r, x)) return false;
    return true;
  }
  if (a.c === c.c) {
    const s = Math.min(a.r, c.r), e = Math.max(a.r, c.r);
    for (let y = s + 1; y < e; y++) if (!isFree(b, y, a.c)) return false;
    return true;
  }
  return false;
}

/** Line connecting 2 cells (with the same value) with a maximum of 2 folds. Returns the fold points [a, ..., b], or null. */ 
export function findPath(b: Board, a: Pos, c: Pos): Pos[] | null {
  if (a.r === c.r && a.c === c.c) return null;
  const rows = b.length, cols = b[0].length;
  // 0 folds
  if (a.r === c.r || a.c === c.c) {
    if (clearLine(b, a, c)) return [a, c];
  }
  // 1 fold: 2 candidate corners
  const corners: Pos[] = [{ r: a.r, c: c.c }, { r: c.r, c: a.c }];
  for (const m of corners) {
    if (!isFree(b, m.r, m.c)) continue;
    if (clearLine(b, a, m) && clearLine(b, m, c)) return [a, m, c];
  }
  // 2 folds: go straight from a to 1 empty square m (including outside the table), then from m to c equals 1 fold
  const tryPivot = (m: Pos): Pos[] | null => {
    if (m.r === a.r && m.c === a.c) return null;
    if (!isFree(b, m.r, m.c)) return null;
    if (!clearLine(b, a, m)) return null;
    const c1: Pos = { r: m.r, c: c.c };
    if (isFree(b, c1.r, c1.c) && clearLine(b, c1, c)) return [a, m, c1, c];
    const c2: Pos = { r: c.r, c: m.c };
    if (isFree(b, c2.r, c2.c) && clearLine(b, c2, c)) return [a, m, c2, c];
    return null;
  };
  // scan by row a.r (inside table + 2 outside columns), then by column a.c (inside table + 2 outside rows)
  for (let x = -1; x <= cols; x++) {
    if (x === a.c) continue;
    const p = tryPivot({ r: a.r, c: x });
    if (p) return p;
  }
  for (let y = -1; y <= rows; y++) {
    if (y === a.r) continue;
    const p = tryPivot({ r: y, c: a.c });
    if (p) return p;
  }
  return null;
}

/** Can 2 cells be connected? (must be different cells, same value, still on the table and have a path). */ 
export function canLink(b: Board, a: Pos, c: Pos): boolean {
  if (!inBounds(b, a.r, a.c) || !inBounds(b, c.r, c.c)) return false;
  if (a.r === c.r && a.c === c.c) return false;
  const va = b[a.r][a.c], vc = b[c.r][c.c];
  if (va === EMPTY || vc === EMPTY || va !== vc) return false;
  return findPath(b, a, c) !== null;
}

/** Delete 2 cells if they can be connected. Returns true if deleted. */ 
export function clearPair(b: Board, a: Pos, c: Pos): boolean {
  if (!canLink(b, a, c)) return false;
  b[a.r][a.c] = EMPTY;
  b[c.r][c.c] = EMPTY;
  return true;
}

/** Find a pair that is still connected (used for hints and deadlock testing). */ 
export function findMove(b: Board): [Pos, Pos] | null {
  const rows = b.length, cols = b[0].length;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = b[r][c];
      if (v === EMPTY) continue;
      for (let r2 = r; r2 < rows; r2++) {
        for (let c2 = r2 === r ? c + 1 : 0; c2 < cols; c2++) {
          if (b[r2][c2] !== v) continue;
          if (findPath(b, { r, c }, { r: r2, c: c2 })) return [{ r, c }, { r: r2, c: c2 }];
        }
      }
    }
  }
  return null;
}

export function countLeft(b: Board): number {
  let n = 0;
  for (const row of b) for (const v of row) if (v !== EMPTY) n++;
  return n;
}

export function isCleared(b: Board): boolean {
  return countLeft(b) === 0;
}

function shuffleValues<T>(arr: T[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
}

/** Shuffle the remaining tiles in place, trying `attempts` as many times as possible to make sure there is a move. */ 
export function shuffleBoard(b: Board, rng: () => number = Math.random, attempts = 30): boolean {
  const spots: Pos[] = [];
  const vals: number[] = [];
  for (let r = 0; r < b.length; r++) {
    for (let c = 0; c < b[0].length; c++) {
      if (b[r][c] !== EMPTY) {
        spots.push({ r, c });
        vals.push(b[r][c]);
      }
    }
  }
  if (spots.length === 0) return false;
  const before = vals.slice();
  for (let k = 0; k < attempts; k++) {
    shuffleValues(vals, rng);
    for (let i = 0; i < spots.length; i++) b[spots[i].r][spots[i].c] = vals[i];
    if (findMove(b)) return true;
  }
  // Can’t find a way to shuffle with a move: return to the old state
  for (let i = 0; i < spots.length; i++) b[spots[i].r][spots[i].c] = before[i];
  return false;
}

/** Points for 1 connection: 100 basic points + fast chain bonus. */ 
export function scoreForLink(combo: number): number {
  return 100 + Math.max(0, combo - 1) * 20;
}

export function starsForTime(timeSec: number, rows: number, cols: number): number {
  const cells = rows * cols;
  if (timeSec <= cells * 0.45) return 3;
  if (timeSec <= cells * 0.8) return 2;
  return 1;
}
