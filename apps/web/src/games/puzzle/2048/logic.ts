// Match Numbers 2048 — pure logic for number tables, sliding, combining, creating new cells.
export type Dir = 'left' | 'right' | 'up' | 'down';
export interface SlideResult { line: number[]; gained: number; moved: boolean; }
export interface MoveResult { board: number[]; gained: number; moved: boolean; }

export function slideLine(line: number[]): SlideResult {
  const vals = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < vals.length; i++) {
    if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
      const v = vals[i] * 2;
      out.push(v);
      gained += v;
      i++;
    } else {
      out.push(vals[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  let moved = out.length !== line.length;
  if (!moved) {
    for (let i = 0; i < line.length; i++) if (out[i] !== line[i]) { moved = true; break; }
  }
  return { line: out, gained, moved };
}

function getLine(board: number[], size: number, dir: Dir, i: number): number[] {
  const line: number[] = [];
  for (let j = 0; j < size; j++) {
    if (dir === 'left') line.push(board[i * size + j]);
    else if (dir === 'right') line.push(board[i * size + (size - 1 - j)]);
    else if (dir === 'up') line.push(board[j * size + i]);
    else line.push(board[(size - 1 - j) * size + i]);
  }
  return line;
}

function setLine(board: number[], size: number, dir: Dir, i: number, line: number[]) {
  for (let j = 0; j < size; j++) {
    if (dir === 'left') board[i * size + j] = line[j];
    else if (dir === 'right') board[i * size + (size - 1 - j)] = line[j];
    else if (dir === 'up') board[j * size + i] = line[j];
    else board[(size - 1 - j) * size + i] = line[j];
  }
}

export function moveBoard(board: number[], size: number, dir: Dir): MoveResult {
  const next = board.slice();
  let gained = 0;
  let moved = false;
  for (let i = 0; i < size; i++) {
    const res = slideLine(getLine(board, size, dir, i));
    if (res.moved) moved = true;
    gained += res.gained;
    setLine(next, size, dir, i, res.line);
  }
  return { board: next, gained, moved };
}

/** Adds a 2 (90%) or 4 (10%) to a random empty cell. Mutates board. */
export function spawnTile(board: number[], rng: () => number = Math.random): boolean {
  const empty: number[] = [];
  for (let i = 0; i < board.length; i++) if (board[i] === 0) empty.push(i);
  if (!empty.length) return false;
  const idx = empty[Math.floor(rng() * empty.length)];
  board[idx] = rng() < 0.9 ? 2 : 4;
  return true;
}

export function newBoard(size: number, rng: () => number = Math.random): number[] {
  const board = new Array<number>(size * size).fill(0);
  spawnTile(board, rng);
  spawnTile(board, rng);
  return board;
}

export function canMove(board: number[], size: number): boolean {
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) return true;
    const r = Math.floor(i / size), c = i % size;
    if (c + 1 < size && board[i] === board[i + 1]) return true;
    if (r + 1 < size && board[i] === board[i + size]) return true;
  }
  return false;
}

export function hasWon(board: number[], target = 2048): boolean {
  return board.some((v) => v >= target);
}

export function maxTile(board: number[]): number {
  let m = 0;
  for (const v of board) if (v > m) m = v;
  return m;
}
