// The Light at the End of the Road — world constant, maze generation and path finding (pure, no DOM).
import { TAU, choice, randInt } from '../../../engine/core';
export const W = 1280, H = 720;
export const TS = 64, COLS = 25, ROWS = 17;
export const WW = COLS * TS, WH = ROWS * TS;
// camera zoom: the view shows VW x VH world pixels, so corridors fill the screen
export const Z = 1.7, VW = W / Z, VH = H / Z;
export const ORTH: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const TILE = (x: number, y: number) => (y + 0.5) * TS;

export function genMaze() {
  const grid = new Uint8Array(COLS * ROWS).fill(1);
  const cw = (COLS - 1) / 2, ch = (ROWS - 1) / 2;
  const visited = new Uint8Array(cw * ch);
  const stack: [number, number][] = [[0, 0]];
  visited[0] = 1;
  grid[1 * COLS + 1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nbs: [number, number, number, number][] = [];
    for (const [dx, dy] of ORTH) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && nx < cw && ny >= 0 && ny < ch && !visited[ny * cw + nx]) nbs.push([nx, ny, dx, dy]);
    }
    if (!nbs.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = choice(nbs);
    visited[ny * cw + nx] = 1;
    grid[(cy * 2 + 1 + dy) * COLS + (cx * 2 + 1 + dx)] = 0;
    grid[(ny * 2 + 1) * COLS + (nx * 2 + 1)] = 0;
    stack.push([nx, ny]);
  }
  // rooms
  for (let r = 0; r < 3; r++) {
    const rx = 2 * randInt(0, cw - 3) + 1, ry = 2 * randInt(0, ch - 3) + 1;
    const rw = randInt(3, 4), rh = randInt(2, 3);
    for (let y = ry; y <= ry + rh; y++) for (let x = rx; x <= rx + rw; x++) grid[y * COLS + x] = 0;
  }
  // braid: open some walls to create loops
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (grid[y * COLS + x] !== 1) continue;
      const lr = grid[y * COLS + x - 1] === 0 && grid[y * COLS + x + 1] === 0;
      const ud = grid[(y - 1) * COLS + x] === 0 && grid[(y + 1) * COLS + x] === 0;
      if ((lr || ud) && Math.random() < 0.16) grid[y * COLS + x] = 0;
    }
  }
  return grid;
}

export function bfs(grid: Uint8Array, sx: number, sy: number) {
  const dist = new Int32Array(COLS * ROWS).fill(-1);
  const q: number[] = [sy * COLS + sx];
  dist[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const cur = q[h];
    const x = cur % COLS, y = (cur / COLS) | 0;
    for (const [dx, dy] of ORTH) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (grid[ni] === 0 && dist[ni] < 0) {
        dist[ni] = dist[cur] + 1;
        q.push(ni);
      }
    }
  }
  return dist;
}

export function bfsPath(grid: Uint8Array, sx: number, sy: number, tx: number, ty: number): [number, number][] {
  if (sx === tx && sy === ty) return [[tx, ty]];
  const prev = new Int32Array(COLS * ROWS).fill(-2);
  const q: number[] = [sy * COLS + sx];
  prev[q[0]] = -1;
  const goal = ty * COLS + tx;
  let found = false;
  for (let h = 0; h < q.length && !found; h++) {
    const cur = q[h];
    const x = cur % COLS, y = (cur / COLS) | 0;
    for (const [dx, dy] of ORTH) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (grid[ni] === 0 && prev[ni] === -2) {
        prev[ni] = cur;
        if (ni === goal) {
          found = true;
          break;
        }
        q.push(ni);
      }
    }
  }
  if (!found) return [];
  const path: [number, number][] = [];
  let cur = goal;
  while (cur !== -1) {
    path.push([cur % COLS, (cur / COLS) | 0]);
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

export function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

export interface Sigil { tx: number; ty: number; x: number; y: number; taken: boolean; }
export interface Bat { tx: number; ty: number; x: number; y: number; taken: boolean; }
// charm: slows the entity for a short time
export const CHARM_TIME = 7;
export const CHARM_FACTOR = 0.45;
export function slowFactor(slowT: number) {
  return slowT > 0 ? CHARM_FACTOR : 1;
}
export function tickSlow(slowT: number, dt: number) {
  return Math.max(0, slowT - dt);
}

// ---------- multi-level maze ----------
/** Number of floors in a round of play: If you complete the last floor, you win. */ 
export const MAX_FLOORS = 3;

/** Monsters are faster on deeper levels: level 1 = ×1, level 2 = ×1.15, level 3 = ×1.3. */ 
export function floorSpeedScale(floor: number): number {
  return 1 + Math.max(0, Math.min(MAX_FLOORS - 1, floor - 1)) * 0.15;
}

/** Light battery carried to the next floor: recovers an additional 35%, maximum 100%. */ 
export function nextFloorBattery(battery: number): number {
  return Math.min(100, Math.max(0, battery) + 35);
}

/** Bonus points for escaping the maze: the deeper the floor, the more points. */ 
export function winScore(floor: number): number {
  return 1000 + Math.max(0, floor - 1) * 500;
}
