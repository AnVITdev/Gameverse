export type Cell = 'X' | 'O' | null;
export type AiLevel = 'easy' | 'normal' | 'hard' | 'asia';
export interface TicTacToeState { board: Cell[]; turn: 'X' | 'O'; winner: 'X' | 'O' | 'draw' | null; over: boolean; }
export function newState(): TicTacToeState { return { board: Array(9).fill(null), turn: 'X', winner: null, over: false }; }
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
export function checkWinner(board: Cell[]): 'X'|'O'|'draw'|null {
  for (const [a,b,c] of LINES) if (board[a] && board[a]===board[b] && board[a]===board[c]) return board[a] as 'X'|'O';
  if (board.every((c) => c !== null)) return 'draw';
  return null;
}
/** Returns the winning line (3 indices) if there is one. */
export function winLine(board: Cell[]): number[] | null {
  for (const line of LINES) { const [a,b,c] = line; if (board[a] && board[a]===board[b] && board[a]===board[c]) return line; }
  return null;
}
export function move(s: TicTacToeState, idx: number, player: 'X'|'O' = s.turn): boolean {
  if (s.over || idx < 0 || idx > 8 || s.board[idx] !== null) return false;
  if (player !== s.turn) return false;
  s.board[idx] = player;
  const w = checkWinner(s.board);
  if (w) { s.winner = w; s.over = true; }
  else s.turn = s.turn === 'X' ? 'O' : 'X';
  return true;
}
export function bestMove(s: TicTacToeState): number {
  const board = s.board;
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      board[i] = 'O';
      if (checkWinner(board) === 'O') { board[i] = null; return i; }
      board[i] = null;
    }
  }
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      board[i] = 'X';
      if (checkWinner(board) === 'X') { board[i] = null; return i; }
      board[i] = null;
    }
  }
  if (board[4] === null) return 4;
  for (const i of [0,2,6,8]) if (board[i] === null) return i;
  for (let i = 0; i < 9; i++) if (board[i] === null) return i;
  return -1;
}
function minimax(b: Cell[], isMax: boolean, depth: number): number {
  const w = checkWinner(b);
  if (w === 'O') return 10 - depth;
  if (w === 'X') return depth - 10;
  if (w === 'draw') return 0;
  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (b[i] !== null) continue;
    b[i] = isMax ? 'O' : 'X';
    const sc = minimax(b, !isMax, depth + 1);
    b[i] = null;
    best = isMax ? Math.max(best, sc) : Math.min(best, sc);
  }
  return best;
}
/** Perfect play for the AI (never loses). */
export function perfectMove(s: TicTacToeState): number {
  const b = s.board;
  let bestScore = -Infinity;
  let bestIdx = -1;
  for (let i = 0; i < 9; i++) {
    if (b[i] !== null) continue;
    b[i] = 'O';
    const sc = minimax(b, false, 1);
    b[i] = null;
    if (sc > bestScore) { bestScore = sc; bestIdx = i; }
  }
  return bestIdx;
}
export function aiMove(s: TicTacToeState, level: AiLevel, rnd: () => number = Math.random): number {
  if (level === 'hard' || level === 'asia') return perfectMove(s);
  if (level === 'normal') return bestMove(s);
  const free: number[] = [];
  for (let i = 0; i < 9; i++) if (s.board[i] === null) free.push(i);
  return free.length ? free[Math.floor(rnd() * free.length)] : -1;
}
