export type Board = number[];
export interface FifteenState { board: Board; moves: number; size: number; solved: boolean; seed: number; }
const SIZE = 4;

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
}

/** Standard solvability rule for a 4x4 sliding puzzle: (inversions + blank row from bottom) must be odd. */
export function isSolvable(board: Board): boolean {
  let inv = 0;
  for (let i = 0; i < board.length; i++) {
    for (let j = i + 1; j < board.length; j++) {
      if (board[i] && board[j] && board[i] > board[j]) inv++;
    }
  }
  const blank = board.indexOf(0);
  if (blank < 0) return false;
  const blankRowFromBottom = SIZE - Math.floor(blank / SIZE);
  return (inv + blankRowFromBottom) % 2 === 1;
}

export function newState(seed = 1): FifteenState {
  const solved = Array.from({ length: SIZE * SIZE }, (_, i) => (i === SIZE * SIZE - 1 ? 0 : i + 1));
  const r = rng(seed);
  let board = [...solved];
  for (let tries = 0; tries < 2000; tries++) {
    board = [...solved];
    for (let i = board.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [board[i], board[j]] = [board[j], board[i]];
    }
    if (isSolvable(board) && !board.every((v, i) => v === solved[i])) break;
  }
  return { board, moves: 0, size: SIZE, solved: false, seed };
}

export function move(s: FifteenState, index: number): boolean {
  if (s.solved) return false;
  if (index < 0 || index >= s.board.length) return false;
  const blank = s.board.indexOf(0);
  const r1 = Math.floor(index / s.size), c1 = index % s.size;
  const r2 = Math.floor(blank / s.size), c2 = blank % s.size;
  const adj = Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  if (!adj) return false;
  [s.board[index], s.board[blank]] = [s.board[blank], s.board[index]];
  s.moves++;
  if (s.board.every((v, i) => v === (i === s.size * s.size - 1 ? 0 : i + 1))) s.solved = true;
  return true;
}
