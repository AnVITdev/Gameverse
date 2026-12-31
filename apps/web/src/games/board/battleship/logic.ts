// Battleship — pure logic: ship, shoot, AI hunts/attacks.
export const SIZE = 10;
export const SHIPS = [5, 4, 3, 3, 2];

export interface Ship {
  x: number;
  y: number;
  len: number;
  horizontal: boolean;
}

export interface Board {
  grid: number[][];/// 0 countries, >0 ship id
  hits: boolean[][];
  shots: boolean[][];
  ships: Ship[];
}

export interface BattleshipState {
  player: Board;
  enemy: Board;
  turn: 0 | 1;/// 0 players shoot, 1 machine shoots
  over: boolean;
  winner: 0 | 1 | 2;
  playerShots: number;
  enemyShots: number;
  lastHit: { x: number; y: number; by: 0 | 1 } | null;
}

export function emptyBoard(): Board {
  return {
    grid: Array.from({ length: SIZE }, () => Array(SIZE).fill(0)),
    hits: Array.from({ length: SIZE }, () => Array(SIZE).fill(false)),
    shots: Array.from({ length: SIZE }, () => Array(SIZE).fill(false)),
    ships: [],
  };
}

function canPlace(b: Board, ship: Ship): boolean {
  for (let i = 0; i < ship.len; i++) {
    const x = ship.horizontal ? ship.x + i : ship.x;
    const y = ship.horizontal ? ship.y : ship.y + i;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return false;
    if (b.grid[y][x] !== 0) return false;
  }
  return true;
}

function placeOne(b: Board, len: number, rng: () => number): Ship | null {
  for (let tries = 0; tries < 200; tries++) {
    const horizontal = rng() < 0.5;
    const x = Math.floor(rng() * SIZE);
    const y = Math.floor(rng() * SIZE);
    const ship: Ship = { x, y, len, horizontal };
    if (canPlace(b, ship)) {
      for (let i = 0; i < len; i++) {
        const cx = horizontal ? x + i : x;
        const cy = horizontal ? y : y + i;
        b.grid[cy][cx] = b.ships.length + 1;
      }
      b.ships.push(ship);
      return ship;
    }
  }
  return null;
}

export function placeShips(b: Board, rng: () => number = Math.random): boolean {
  b.grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  b.ships = [];
  for (const len of SHIPS) {
    if (!placeOne(b, len, rng)) return false;
  }
  return true;
}

/** Place 1 ship lengthwise/transversely; Returns true if valid. */ 
export function tryPlaceShip(b: Board, x: number, y: number, len: number, horizontal: boolean): boolean {
  const ship: Ship = { x, y, len, horizontal };
  if (!canPlace(b, ship)) return false;
  for (let i = 0; i < len; i++) {
    const cx = horizontal ? x + i : x;
    const cy = horizontal ? y : y + i;
    b.grid[cy][cx] = b.ships.length + 1;
  }
  b.ships.push(ship);
  return true;
}

export function newState(rng: () => number = Math.random): BattleshipState {
  const player = emptyBoard();
  const enemy = emptyBoard();
  placeShips(player, rng);
  placeShips(enemy, rng);
  return { player, enemy, turn: 0, over: false, winner: 0, playerShots: 0, enemyShots: 0, lastHit: null };
}

export function allSunk(b: Board): boolean {
  return b.ships.length > 0 && b.ships.every((ship) => {
    for (let i = 0; i < ship.len; i++) {
      const x = ship.horizontal ? ship.x + i : ship.x;
      const y = ship.horizontal ? ship.y : ship.y + i;
      if (!b.hits[y][x]) return false;
    }
    return true;
  });
}

export function fire(state: BattleshipState, target: 0 | 1, x: number, y: number): { hit: boolean; sunk: boolean; win: boolean } {
  if (state.over || x < 0 || y < 0 || x >= SIZE || y >= SIZE) return { hit: false, sunk: false, win: false };
  const board = target === 0 ? state.player : state.enemy;
  if (board.shots[y][x]) return { hit: false, sunk: false, win: false };
  board.shots[y][x] = true;
  const isShip = board.grid[y][x] > 0;
  let sunk = false;
  if (isShip) {
    board.hits[y][x] = true;
    // find ship
    const shipId = board.grid[y][x];
    const ship = board.ships[shipId - 1];
    if (ship && allCellsHit(board, ship)) sunk = true;
  }
  if (target === 0) state.enemyShots++; else state.playerShots++;
  state.lastHit = { x, y, by: target === 0 ? 1 : 0 };
  const win = allSunk(board);
  if (win) {
    state.over = true;
    state.winner = target === 0 ? 2 : 1;
  }
  // switch turn if miss? Classic: hit grants extra turn. We'll grant extra turn on hit.
  if (!isShip) state.turn = state.turn === 0 ? 1 : 0;
  return { hit: isShip, sunk, win };
}

function allCellsHit(b: Board, ship: Ship): boolean {
  for (let i = 0; i < ship.len; i++) {
    const x = ship.horizontal ? ship.x + i : ship.x;
    const y = ship.horizontal ? ship.y : ship.y + i;
    if (!b.hits[y][x]) return false;
  }
  return true;
}

export function unsunkHitCells(b: Board): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (b.shots[y][x] && b.grid[y][x] > 0 && !isCellSunk(b, x, y)) out.push({ x, y });
  }
  return out;
}

function isCellSunk(b: Board, x: number, y: number): boolean {
  const id = b.grid[y][x];
  if (id <= 0) return false;
  const ship = b.ships[id - 1];
  return !!ship && allCellsHit(b, ship);
}

export type AiLevel = 'easy' | 'normal' | 'hard';

export function aiChoose(state: BattleshipState, level: AiLevel = 'normal'): { x: number; y: number } {
  const b = state.player; // AI shoots player board
  const hits = unsunkHitCells(b);
  const targets: { x: number; y: number }[] = [];
  for (const h of hits) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = h.x + dx, ny = h.y + dy;
      if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && !b.shots[ny][nx]) targets.push({ x: nx, y: ny });
    }
  }
  const dedupe = (arr: { x: number; y: number }[]) => {
    const seen = new Set<string>();
    return arr.filter((t) => {
      const k = t.x + ',' + t.y;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  const uniq = dedupe(targets);
  // Easy: sometimes shoot blindly instead of chasing
  if (uniq.length > 0 && !(level === 'easy' && Math.random() < 0.45)) {
    if (level === 'hard') {
      // Difficult: if there are 2 consecutive hit boxes, continue shooting in the same direction
      for (const h of hits) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ax = h.x + dx, ay = h.y + dy;
          const bx = h.x + 2 * dx, by = h.y + 2 * dy;
          if (ax >= 0 && ay >= 0 && ax < SIZE && ay < SIZE && b.shots[ay][ax] && b.grid[ay][ax] > 0 && !isCellSunk(b, ax, ay)) {
            if (bx >= 0 && by >= 0 && bx < SIZE && by < SIZE && !b.shots[by][bx]) return { x: bx, y: by };
          }
        }
      }
    }
    return uniq[Math.floor(Math.random() * uniq.length)];
  }
  // hunt
  const candidates: { x: number; y: number }[] = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (b.shots[y][x]) continue;
    if ((level === 'normal' || level === 'hard') && (x + y) % 2 === 1) continue;
    candidates.push({ x, y });
  }
  if (candidates.length === 0) {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (!b.shots[y][x]) candidates.push({ x, y });
  }
  if (candidates.length === 0) return { x: 0, y: 0 };
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function shipAt(b: Board, x: number, y: number): Ship | null {
  const id = b.grid[y]?.[x] ?? 0;
  if (id <= 0) return null;
  return b.ships[id - 1] ?? null;
}