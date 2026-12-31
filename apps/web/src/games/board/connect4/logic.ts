// Connection 4 — pure logic: drop pieces into the column, 4 pieces in a row win.
export const ROWS = 6;
export const COLS = 7;

export type Cell = 0 | 1 | 2;
export interface Connect4State {
  board: Cell[][];
  turn: 1 | 2;
  winner: 0 | 1 | 2;
  moves: number;
  over: boolean;
}

export function newState(): Connect4State {
  return { board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)), turn: 1, winner: 0, moves: 0, over: false };
}

export function drop(state: Connect4State, col: number): boolean {
  if (state.over || col < 0 || col >= COLS) return false;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (state.board[r][col] === 0) {
      state.board[r][col] = state.turn;
      state.moves++;
      const w = checkWin(state.board, r, col, state.turn);
      if (w) { state.winner = state.turn; state.over = true; }
      else if (state.moves === ROWS * COLS) { state.winner = 0; state.over = true; }
      else state.turn = state.turn === 1 ? 2 : 1;
      return true;
    }
  }
  return false;
}

function checkWin(b: Cell[][], r: number, c: number, p: Cell): boolean {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (let i = 1; i < 4; i++) {
      const nr = r + dr * i, nc = c + dc * i;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || b[nr][nc] !== p) break;
      count++;
    }
    for (let i = 1; i < 4; i++) {
      const nr = r - dr * i, nc = c - dc * i;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || b[nr][nc] !== p) break;
      count++;
    }
    if (count >= 4) return true;
  }
  return false;
}
