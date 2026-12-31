// Brick Laying — brick data, SRS rotation, wall stone table, and gravity.
export const SHAPES: number[][][] = [
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  [[1, 1], [1, 1]],
  [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
];
export const KICKS_JLSTZ: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};
export const KICKS_I: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};
export const GRAV = [0.85, 0.75, 0.65, 0.55, 0.46, 0.37, 0.29, 0.21, 0.15, 0.11, 0.085, 0.07];
export type Mat = number[][];

export function rotateCW(m: Mat): Mat {
  const n = m.length;
  const r: Mat = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) r[x][n - 1 - y] = m[y][x];
  return r;
}
export function rotateCCW(m: Mat): Mat {
  const n = m.length;
  const r: Mat = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) r[n - 1 - x][y] = m[y][x];
  return r;
}

export interface Piece { type: number; m: Mat; x: number; y: number; rot: number; }

export const COLS = 10, ROWS = 20;

export function makeBoard(): Mat {
  return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(-1));
}

/** True when the piece matrix at (px, py) overlaps a wall, the floor or a settled block. */
export function collides(board: Mat, m: Mat, px: number, py: number): boolean {
  for (let y = 0; y < m.length; y++) {
    for (let x = 0; x < m[y].length; x++) {
      if (!m[y][x]) continue;
      const bx = px + x, by = py + y;
      if (bx < 0 || bx >= COLS || by >= ROWS) return true;
      if (by >= 0 && board[by][bx] >= 0) return true;
    }
  }
  return false;
}

/** Lowest y the piece can fall to. */
export function ghostY(board: Mat, m: Mat, x: number, y: number): number {
  while (!collides(board, m, x, y + 1)) y++;
  return y;
}

/** Indices of completely filled rows. */
export function fullRows(board: Mat): number[] {
  const rows: number[] = [];
  for (let y = 0; y < ROWS; y++) if (board[y].every((c) => c >= 0)) rows.push(y);
  return rows;
}

/** Returns a new board with the given rows removed and empty rows added on top. */
export function clearRows(board: Mat, rows: number[]): Mat {
  const drop = new Set(rows);
  const kept = board.filter((_, y) => !drop.has(y)).map((r) => r.slice());
  while (kept.length < ROWS) kept.unshift(new Array<number>(COLS).fill(-1));
  return kept;
}

export interface RotResult { m: Mat; x: number; y: number; rot: number; kick: number; }

/** SRS rotation with wall kicks. Returns null when every kick collides. */
export function tryRotate(board: Mat, p: Piece, dir: number): RotResult | null {
  if (p.type === 3) return null;
  const from = p.rot, to = (p.rot + dir + 4) % 4;
  const nm = dir === 1 ? rotateCW(p.m) : rotateCCW(p.m);
  const table = p.type === 0 ? KICKS_I : KICKS_JLSTZ;
  const kicks = table[`${from}>${to}`] ?? [[0, 0]];
  for (let k = 0; k < kicks.length; k++) {
    const [kx, ky] = kicks[k];
    if (!collides(board, nm, p.x + kx, p.y + ky)) return { m: nm, x: p.x + kx, y: p.y + ky, rot: to, kick: k };
  }
  return null;
}

export interface ClearScore { base: number; comboBonus: number; total: number; }

export type TSpinKind = 'none' | 'mini' | 'full';

export function tSpinCornerCount(board: Mat, p: Piece): number {
  const xs = [p.x, p.x + 2];
  const ys = [p.y, p.y + 2];
  let n = 0;
  for (const cx of xs) for (const cy of ys) {
    if (cx < 0 || cx >= COLS || cy >= ROWS) { n++; continue; }
    if (cy < 0) { n++; continue; }
    if (board[cy][cx] >= 0) n++;
  }
  return n;
}

export function tSpinKind(board: Mat, p: Piece, rotatedLast: boolean): TSpinKind {
  if (!rotatedLast || p.type !== 5) return 'none';
  if (tSpinCornerCount(board, p) < 3) return 'none';
  let front: [number, number][];
  switch (p.rot) {
    case 0: front = [[p.x, p.y + 2], [p.x + 2, p.y + 2]]; break;
    case 1: front = [[p.x, p.y], [p.x, p.y + 2]]; break;
    case 2: front = [[p.x, p.y], [p.x + 2, p.y]]; break;
    case 3: front = [[p.x + 2, p.y], [p.x + 2, p.y + 2]]; break;
    default: front = [];
  }
  const frontFilled = front.filter(([cx, cy]) => {
    if (cx < 0 || cx >= COLS || cy >= ROWS || cy < 0) return true;
    return board[cy][cx] >= 0;
  }).length;
  return frontFilled === 2 ? 'full' : 'mini';
}

export function scoreForClear(count: number, level: number, combo: number, tspin: TSpinKind = 'none', b2b: boolean = false): ClearScore {
  if (count <= 0 && tspin === 'none') return { base: 0, comboBonus: 0, total: 0 };
  let basePer = 0;
  if (tspin === 'full') {
    const t = [0, 800, 1200, 1600];
    basePer = t[count] ?? 0;
  } else if (tspin === 'mini') {
    basePer = count > 0 ? 100 : 0;
    if (count === 2) basePer = 200;
  } else {
    const table = [0, 100, 300, 500, 800];
    basePer = table[count] ?? 0;
  }
  let base = basePer * level;
  const difficult = count === 4 || tspin !== 'none';
  if (b2b && difficult) base = Math.round(base * 1.5);
  const comboBonus = combo > 1 ? 50 * (combo - 1) * level : 0;
  return { base, comboBonus, total: base + comboBonus };
}

export function levelForLines(lines: number): number {
  return 1 + Math.floor(lines / 10);
}

export function gravityForLevel(level: number): number {
  return GRAV[Math.min(GRAV.length - 1, Math.max(0, level - 1))];
}
