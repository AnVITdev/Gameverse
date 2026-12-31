// Boom! Boom! — board constants, data types and pure functions for maps, explosions, danger zones.
export const W = 1280, H = 720;
export const COLS = 13, ROWS = 11, TILE = 48, MX = 44, MY = 100;
export const PX = 704, PW = 540;
export const BOMB_TIME = 2.5, FLAME_TIME = 0.5;
export const DIRS: [number, number][] = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
export const NAMES = ['You', 'Purple Bot', 'Orange Bot', 'Blue Bot'];
export const COLORS = ['#ff5a5f', '#a56bff', '#ff9f43', '#2ec4b6'];
export const COLORS_D = ['#8f1d22', '#4d2a8f', '#9a5410', '#11635b'];
export const SPAWNS: [number, number][] = [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]];
export type Putype = 'bomb' | 'fire' | 'speed' | 'shield' | 'life';
export const PUTYPES: Putype[] = ['bomb', 'fire', 'speed', 'shield', 'life'];

export interface Ent {
  id: number;
  cx: number;
  cy: number;
  nx: number;
  ny: number;
  t: number;
  dir: number;
  want: number;
  speed: number;
  bombs: number;
  blast: number;
  alive: boolean;
  lives: number;
  shield: boolean;
  invuln: number;
  think: number;
  respawn: number;
}
export interface Bomb { tx: number; ty: number; timer: number; blast: number; owner: number; dead: boolean; }
export interface Flame { tx: number; ty: number; t: number; max: number; }
export interface Pow { tx: number; ty: number; type: Putype; }

export const tileIndex = (x: number, y: number) => y * COLS + x;
export const inBoard = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export type ArenaId = 'classic' | 'cross' | 'open' | 'maze';
export const ARENAS: ArenaId[] = ['classic', 'cross', 'open', 'maze'];
export const ARENA_NAMES: Record<ArenaId, string> = {
  classic: 'Classic',
  cross: 'Cross',
  open: 'Open',
  maze: 'Stone Maze',
};

/** Fresh arena: solid border, pillars (per arena), random crates, spawn corners and neighbours cleared. */
export function makeTiles(rng: () => number = Math.random, arena: ArenaId = 'classic'): Uint8Array {
  const tiles = new Uint8Array(COLS * ROWS);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      let wall = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      if (arena !== 'open' && x % 2 === 0 && y % 2 === 0) wall = true;
      if (arena === 'cross' && ((x === 6 && y >= 2 && y <= 8) || (y === 5 && x >= 2 && x <= 10))) wall = true;
      if (arena === 'maze' && x % 2 === 0 && y % 2 === 1 && y % 4 === 1 && x >= 2 && x <= 10) wall = true;
      if (wall) tiles[tileIndex(x, y)] = 1;
      else tiles[tileIndex(x, y)] = rng() < 0.74 ? 2 : 0;
    }
  }
  for (const [sx, sy] of SPAWNS) {
    tiles[tileIndex(sx, sy)] = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = sx + dx, y = sy + dy;
      if (inBoard(x, y) && tiles[tileIndex(x, y)] === 2) tiles[tileIndex(x, y)] = 0;
    }
  }
  return tiles;
}

export interface BlastResult {
  tiles: Uint8Array;
  cells: [number, number][];
  crates: [number, number][];
}

/**
 * Cross-shaped explosion. Walls stop the flame, a crate is destroyed and stops the flame.
 * Returns the new tiles (input is not changed), all cells reached and the crates destroyed.
 */
export function blast(tiles: Uint8Array, tx: number, ty: number, power: number): BlastResult {
  const t = tiles.slice();
  const cells: [number, number][] = [[tx, ty]];
  const crates: [number, number][] = [];
  for (let di = 1; di <= 4; di++) {
    const dx = DIRS[di][0], dy = DIRS[di][1];
    for (let k = 1; k <= power; k++) {
      const x = tx + dx * k, y = ty + dy * k;
      if (!inBoard(x, y)) break;
      const tv = t[tileIndex(x, y)];
      if (tv === 1) break;
      if (tv === 2) {
        t[tileIndex(x, y)] = 0;
        cells.push([x, y]);
        crates.push([x, y]);
        break;
      }
      cells.push([x, y]);
    }
  }
  return { tiles: t, cells, crates };
}

/** True when a bomb at (bx, by) with the given power would hit (x, y) on the current tiles. */
export function bombHits(tiles: Uint8Array, bx: number, by: number, power: number, x: number, y: number): boolean {
  if (bx === x && by === y) return true;
  if (bx === x) {
    const step = Math.sign(y - by);
    for (let k = 1; k <= power; k++) {
      const yy = by + step * k;
      if (yy === y) return true;
      if (tiles[tileIndex(bx, yy)] !== 0) return false;
    }
  }
  if (by === y) {
    const step = Math.sign(x - bx);
    for (let k = 1; k <= power; k++) {
      const xx = bx + step * k;
      if (xx === x) return true;
      if (tiles[tileIndex(xx, by)] !== 0) return false;
    }
  }
  return false;
}

export interface BombLike { tx: number; ty: number; blast: number; dead?: boolean; }

export function bombDanger(tiles: Uint8Array, bombs: BombLike[], x: number, y: number, extra?: BombLike | null): boolean {
  for (const b of bombs) {
    if (b.dead) continue;
    if (bombHits(tiles, b.tx, b.ty, b.blast, x, y)) return true;
  }
  if (extra && bombHits(tiles, extra.tx, extra.ty, extra.blast, x, y)) return true;
  return false;
}

export const CRATE_POWER_CHANCE = 0.36;

export function pickPowerup(rng: () => number = Math.random): Putype {
  const r = rng();
  return r < 0.27 ? 'bomb' : r < 0.55 ? 'fire' : r < 0.73 ? 'speed' : r < 0.86 ? 'shield' : 'life';
}
