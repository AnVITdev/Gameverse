// Mine Detector — pure logic for mines, open tiles, place flags, win.
export type SizeKey = 'small' | 'medium' | 'large' | 'asia';
export interface BoardConfig { rows: number; cols: number; mines: number; label: string; }
export const CONFIGS: Record<SizeKey, BoardConfig> = {
  small: { rows: 9, cols: 9, mines: 10, label: '9×9 · 10 mines' },
  medium: { rows: 16, cols: 16, mines: 40, label: '16×16 · 40 mines' },
  large: { rows: 16, cols: 30, mines: 99, label: '30×16 · 99 mines' },
  asia: { rows: 20, cols: 30, mines: 145, label: '30×20 · 145 mines' },
};
export interface Cell { mine: boolean; adj: number; revealed: boolean; flagged: boolean; }
export type Board = Cell[];

export function makeBoard(rows: number, cols: number): Board {
  const b: Board = [];
  for (let i = 0; i < rows * cols; i++) b.push({ mine: false, adj: 0, revealed: false, flagged: false });
  return b;
}

export function neighbors(idx: number, rows: number, cols: number): number[] {
  const r = Math.floor(idx / cols), c = idx % cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
    }
  }
  return out;
}

export function recomputeAdj(board: Board, rows: number, cols: number) {
  for (let i = 0; i < board.length; i++) {
    let n = 0;
    for (const j of neighbors(i, rows, cols)) if (board[j].mine) n++;
    board[i].adj = n;
  }
}

/** Places `mines` mines outside the safe zone (first clicked cell + neighbors). Mutates board and fills adj. */
export function placeMines(board: Board, rows: number, cols: number, mines: number, safeIdx: number, rng: () => number = Math.random): number {
  for (const c of board) { c.mine = false; c.adj = 0; }
  const safe = new Set<number>([safeIdx, ...neighbors(safeIdx, rows, cols)]);
  const pool: number[] = [];
  for (let i = 0; i < board.length; i++) if (!safe.has(i)) pool.push(i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const n = Math.min(mines, pool.length);
  for (let k = 0; k < n; k++) board[pool[k]].mine = true;
  recomputeAdj(board, rows, cols);
  return n;
}

export function sumAdj(board: Board, rows: number, cols: number, idx: number): number {
  let n = 0;
  for (const j of neighbors(idx, rows, cols)) if (board[j].mine) n++;
  return n;
}

/** Reveals a cell (flood fill on 0-adj cells). Mutates board. Returns the revealed indices and whether a mine was hit. */
export function revealCell(board: Board, rows: number, cols: number, idx: number): { hitMine: boolean; revealed: number[] } {
  const revealed: number[] = [];
  const cell = board[idx];
  if (!cell || cell.revealed || cell.flagged) return { hitMine: false, revealed };
  if (cell.mine) {
    cell.revealed = true;
    revealed.push(idx);
    return { hitMine: true, revealed };
  }
  const stack = [idx];
  while (stack.length) {
    const cur = stack.pop()!;
    const c = board[cur];
    if (c.revealed || c.flagged || c.mine) continue;
    c.revealed = true;
    revealed.push(cur);
    if (c.adj === 0) {
      for (const j of neighbors(cur, rows, cols)) {
        const n = board[j];
        if (!n.revealed && !n.flagged && !n.mine) stack.push(j);
      }
    }
  }
  return { hitMine: false, revealed };
}

export function toggleFlag(board: Board, idx: number): boolean {
  const c = board[idx];
  if (!c || c.revealed) return false;
  c.flagged = !c.flagged;
  return c.flagged;
}

export function flagsCount(board: Board): number {
  let n = 0;
  for (const c of board) if (c.flagged) n++;
  return n;
}

/** Chord: if flags around a revealed number equal its number, reveal all other neighbors. */
export function chordCell(board: Board, rows: number, cols: number, idx: number): number[] {
  const c = board[idx];
  if (!c || !c.revealed || c.adj <= 0) return [];
  const ns = neighbors(idx, rows, cols);
  let flags = 0;
  for (const j of ns) if (board[j].flagged) flags++;
  if (flags !== c.adj) return [];
  const out: number[] = [];
  for (const j of ns) {
    if (!board[j].flagged && !board[j].revealed) out.push(...revealCell(board, rows, cols, j).revealed);
  }
  return out;
}

export function isWin(board: Board): boolean {
  for (const c of board) {
    if (c.mine) {
      if (c.revealed) return false;
    } else if (!c.revealed) return false;
  }
  return true;
}

export function revealAllMines(board: Board) {
  for (const c of board) if (c.mine) c.revealed = true;
}
