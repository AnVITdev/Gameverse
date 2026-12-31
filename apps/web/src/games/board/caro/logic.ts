// 5-space Tic Tac Toe — pure logic for 15×15 board, win check and interception + attack AI.
export const CARO_SIZE = 15;
export const WIN_LEN = 5;
export type CaroBoard = number[];/// 0 = empty, 1 = X, 2 = O

export function newBoard(size: number = CARO_SIZE): CaroBoard {
  return new Array<number>(size * size).fill(0);
}

export function place(board: CaroBoard, size: number, idx: number, p: number): boolean {
  if (idx < 0 || idx >= board.length || board[idx] !== 0) return false;
  void size;
  board[idx] = p;
  return true;
}

const DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

/** Returns all cells of the winning run through (idx) for player p, or null. */
export function winningLine(board: CaroBoard, size: number, idx: number, p: number, need: number = WIN_LEN): number[] | null {
  if (board[idx] !== p) return null;
  const r0 = Math.floor(idx / size), c0 = idx % size;
  for (const [dr, dc] of DIRS) {
    const cells: number[] = [idx];
    let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === p) {
      cells.push(r * size + c);
      r += dr; c += dc;
    }
    r = r0 - dr; c = c0 - dc;
    while (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === p) {
      cells.unshift(r * size + c);
      r -= dr; c -= dc;
    }
    if (cells.length >= need) return cells;
  }
  return null;
}

export function isFull(board: CaroBoard): boolean {
  for (const v of board) if (v === 0) return false;
  return true;
}

/** Empty cells near any existing stone (radius 2). Center when the board is empty. */
export function candidates(board: CaroBoard, size: number, radius = 2): number[] {
  let any = false;
  for (const v of board) if (v !== 0) { any = true; break; }
  if (!any) {
    const c = Math.floor(size / 2);
    return [c * size + c];
  }
  const mark = new Uint8Array(board.length);
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) continue;
    const r0 = Math.floor(i / size), c0 = i % size;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const j = r * size + c;
        if (board[j] === 0) mark[j] = 1;
      }
    }
  }
  const out: number[] = [];
  for (let i = 0; i < board.length; i++) if (mark[i]) out.push(i);
  return out;
}

const WIN_SCORE = 1_000_000;

function runScore(total: number, openEnds: number): number {
  if (total >= 5) return WIN_SCORE;
  if (total === 4) return openEnds === 2 ? 100_000 : openEnds === 1 ? 12_000 : 0;
  if (total === 3) return openEnds === 2 ? 9_000 : openEnds === 1 ? 700 : 0;
  if (total === 2) return openEnds === 2 ? 450 : openEnds === 1 ? 60 : 0;
  return openEnds === 2 ? 25 : openEnds === 1 ? 4 : 0;
}

/** Pattern value that player p gets by playing at idx (board is temporarily modified then restored). */
export function evaluateMove(board: CaroBoard, size: number, idx: number, p: number): number {
  if (board[idx] !== 0) return 0;
  const r0 = Math.floor(idx / size), c0 = idx % size;
  board[idx] = p;
  let best = 0;
  for (const [dr, dc] of DIRS) {
    let l = 0, r = 0;
    let rr = r0 + dr, cc = c0 + dc;
    while (rr >= 0 && rr < size && cc >= 0 && cc < size && board[rr * size + cc] === p) { l++; rr += dr; cc += dc; }
    const openL = rr >= 0 && rr < size && cc >= 0 && cc < size && board[rr * size + cc] === 0;
    rr = r0 - dr; cc = c0 - dc;
    while (rr >= 0 && rr < size && cc >= 0 && cc < size && board[rr * size + cc] === p) { r++; rr -= dr; cc -= dc; }
    const openR = rr >= 0 && rr < size && cc >= 0 && cc < size && board[rr * size + cc] === 0;
    const total = 1 + l + r;
    const openEnds = (openL ? 1 : 0) + (openR ? 1 : 0);
    const sc = runScore(total, openEnds);
    if (sc > best) best = sc;
  }
  board[idx] = 0;
  return best;
}

/** Chooses a move for `me` against `opp`: take a win, block a loss, otherwise attack + defend. */
export function aiChoose(board: CaroBoard, size: number, me: number, opp: number, rng: () => number = Math.random): number {
  const cands = candidates(board, size);
  if (!cands.length) return -1;
  let winIdx = -1, blockIdx = -1, bestIdx = cands[0], bestScore = -1;
  const center = Math.floor(size / 2);
  for (const idx of cands) {
    const atk = evaluateMove(board, size, idx, me);
    if (atk >= WIN_SCORE && winIdx < 0) winIdx = idx;
    const def = evaluateMove(board, size, idx, opp);
    if (def >= WIN_SCORE && blockIdx < 0) blockIdx = idx;
    const r = Math.floor(idx / size), c = idx % size;
    const bias = (size - Math.abs(r - center) - Math.abs(c - center)) * 0.6;
    const score = atk + def * 0.92 + bias + rng() * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  if (winIdx >= 0) return winIdx;
  if (blockIdx >= 0) return blockIdx;
  return bestIdx;
}
