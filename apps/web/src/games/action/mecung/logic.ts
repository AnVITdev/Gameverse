// Classic Labyrinth — pure logic: score points, 4 ghosts to chase, energy pellets, level up.
export const COLS = 19;
export const ROWS = 21;

// '#' wall, '.' regular dot, 'o' energy capsule, ' ' empty box
export const MAZE: readonly string[] = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.###.#.###.####',
  '####.#.......#.####',
  '####.#.##.##.#.####',
  '#.................#',
  '####.#.##.##.#.####',
  '####.#.......#.####',
  '####.#.#####.#.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o..#.........#..o#',
  '#.###.#.###.#.###.#',
  '#.................#',
  '#.##.##.#.#.##.##.#',
  '#o......#.#......o#',
  '###################',
];

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const ALL_DIRS: Dir[] = ['up', 'left', 'down', 'right'];
export const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export interface Mover { x: number; y: number; dir: Dir; next: Dir; speed: number }
export type GhostName = 'blinky' | 'pinky' | 'inky' | 'clyde';
export type GhostMode = 'chase' | 'scatter' | 'frightened' | 'eaten';
export interface Ghost extends Mover {
  name: GhostName;
  color: string;
  mode: GhostMode;
  home: { x: number; y: number };
  corner: { x: number; y: number };
}
export interface Popup { x: number; y: number; t: number; text: string }
export type Phase = 'play' | 'dead' | 'clear' | 'over';

export interface MecungState {
  grid: string[][];
  pac: Mover;
  ghosts: Ghost[];
  score: number;
  lives: number;
  level: number;
  dotsLeft: number;
  pelletsEaten: number;
  powerT: number;
  modeT: number;
  scatter: boolean;
  combo: number;
  state: Phase;
  deadT: number;
  clearT: number;
  t: number;
  rng: number;
  popups: Popup[];
}

export const PAC_START = { x: 9, y: 17 };
export const POWER_TIME = 7;

const GHOST_DEFS: { name: GhostName; color: string; home: { x: number; y: number }; corner: { x: number; y: number }; dir: Dir }[] = [
  { name: 'blinky', color: '#ff4d5e', home: { x: 8, y: 9 }, corner: { x: COLS - 2, y: 0 }, dir: 'left' },
  { name: 'pinky', color: '#ff8ad8', home: { x: 10, y: 9 }, corner: { x: 0, y: 0 }, dir: 'right' },
  { name: 'inky', color: '#4de2ff', home: { x: 9, y: 8 }, corner: { x: COLS - 2, y: ROWS - 1 }, dir: 'left' },
  { name: 'clyde', color: '#ffb24d', home: { x: 9, y: 10 }, corner: { x: 0, y: ROWS - 1 }, dir: 'right' },
];

export function makeGrid(): string[][] {
  const grid = MAZE.map((row) => row.split(''));
  // The player’s starting square and the haunted house do not have dots
  grid[PAC_START.y][PAC_START.x] = ' ';
  for (const g of GHOST_DEFS) grid[g.home.y][g.home.x] = ' ';
  return grid;
}

export function countDots(grid: string[][]): number {
  let n = 0;
  for (const row of grid) for (const c of row) if (c === '.' || c === 'o') n++;
  return n;
}

export function canWalk(grid: string[][], x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  return grid[y][x] !== '#';
}

export function newMecung(seed = 7): MecungState {
  const grid = makeGrid();
  const s: MecungState = {
    grid,
    pac: { x: PAC_START.x, y: PAC_START.y, dir: 'left', next: 'left', speed: 6.2 },
    ghosts: [],
    score: 0,
    lives: 3,
    level: 1,
    dotsLeft: countDots(grid),
    pelletsEaten: 0,
    powerT: 0,
    modeT: 7,
    scatter: true,
    combo: 0,
    state: 'play',
    deadT: 0,
    clearT: 0,
    t: 0,
    rng: (seed >>> 0) || 1,
    popups: [],
  };
  s.ghosts = GHOST_DEFS.map((d) => ({
    name: d.name,
    color: d.color,
    x: d.home.x,
    y: d.home.y,
    dir: d.dir,
    next: d.dir,
    speed: 5.4,
    mode: 'scatter' as GhostMode,
    home: d.home,
    corner: d.corner,
  }));
  return s;
}

export function resetPositions(s: MecungState) {
  s.pac.x = PAC_START.x;
  s.pac.y = PAC_START.y;
  s.pac.dir = 'left';
  s.pac.next = 'left';
  for (const g of s.ghosts) {
    const d = GHOST_DEFS.find((x) => x.name === g.name)!;
    g.x = d.home.x;
    g.y = d.home.y;
    g.dir = d.dir;
    g.next = d.dir;
    g.mode = 'scatter';
  }
  s.scatter = true;
  s.modeT = 7;
  s.powerT = 0;
  s.combo = 0;
  s.popups = [];
}

export function setDir(s: MecungState, d: Dir) {
  s.pac.next = d;
  // You can change direction right in the middle of the box
  if (OPP[d] === s.pac.dir) s.pac.dir = d;
}

export const pacTile = (s: MecungState) => ({ x: Math.round(s.pac.x), y: Math.round(s.pac.y) });

export const pacSpeed = (level: number) => 6.2 + Math.min(2.6, (level - 1) * 0.3);

export function ghostSpeed(s: MecungState, g: Ghost): number {
  if (g.mode === 'eaten') return 13;
  const base = 5.4 + Math.min(2.4, (s.level - 1) * 0.28);
  return g.mode === 'frightened' ? base * 0.58 : base;
}

type Choose = (pos: { x: number; y: number }, curDir: Dir) => Dir;

// Move on the grid: go to the center of the next cell, when you reach the center, choose a new direction.
function advance(e: Mover, dist: number, grid: string[][], choose?: Choose) {
  let guard = 0;
  while (dist > 1e-9 && guard++ < 80) {
    const cx = Math.round(e.x);
    const cy = Math.round(e.y);
    if (Math.abs(e.x - cx) < 1e-6 && Math.abs(e.y - cy) < 1e-6) {
      e.x = cx;
      e.y = cy;
      if (choose) e.dir = choose({ x: cx, y: cy }, e.dir);
      else if (e.next !== e.dir && canWalk(grid, cx + DIRS[e.next][0], cy + DIRS[e.next][1])) e.dir = e.next;
      const [dx, dy] = DIRS[e.dir];
      if (!canWalk(grid, cx + dx, cy + dy)) break;
      const step = Math.min(dist, 1);
      e.x = cx + dx * step;
      e.y = cy + dy * step;
      dist -= step;
    } else {
      const [dx, dy] = DIRS[e.dir];
      const tx = dx > 0 ? Math.floor(e.x) + 1 : dx < 0 ? Math.ceil(e.x) - 1 : e.x;
      const ty = dy > 0 ? Math.floor(e.y) + 1 : dy < 0 ? Math.ceil(e.y) - 1 : e.y;
      const need = Math.abs(tx - e.x) + Math.abs(ty - e.y);
      const step = Math.min(dist, need);
      e.x += dx * step;
      e.y += dy * step;
      dist -= step;
      if (step >= need - 1e-9) {
        e.x = tx;
        e.y = ty;
      }
    }
  }
}

function chooseGhostDir(s: MecungState, g: Ghost, pos: { x: number; y: number }, curDir: Dir): Dir {
  if (g.mode === 'eaten' && pos.x === g.home.x && pos.y === g.home.y) return curDir;
  const opts = ALL_DIRS.filter((d) => d !== OPP[curDir] && canWalk(s.grid, pos.x + DIRS[d][0], pos.y + DIRS[d][1]));
  const back = OPP[curDir];
  const list: Dir[] = opts.length ? opts : canWalk(s.grid, pos.x + DIRS[back][0], pos.y + DIRS[back][1]) ? [back] : [curDir];
  if (g.mode === 'frightened') {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
    return list[s.rng % list.length];
  }
  let tx = 0;
  let ty = 0;
  if (g.mode === 'eaten') {
    tx = g.home.x;
    ty = g.home.y;
  } else if (g.mode === 'scatter') {
    tx = g.corner.x;
    ty = g.corner.y;
  } else {
    const p = pacTile(s);
    const pd = DIRS[s.pac.dir];
    if (g.name === 'blinky') {
      tx = p.x;
      ty = p.y;
    } else if (g.name === 'pinky') {
      tx = p.x + pd[0] * 4;
      ty = p.y + pd[1] * 4;
    } else if (g.name === 'inky') {
      const b = s.ghosts[0];
      tx = 2 * (p.x + pd[0] * 2) - Math.round(b.x);
      ty = 2 * (p.y + pd[1] * 2) - Math.round(b.y);
    } else {
      const d = Math.hypot(p.x - pos.x, p.y - pos.y);
      tx = d > 6 ? p.x : g.corner.x;
      ty = d > 6 ? p.y : g.corner.y;
    }
  }
  let best = list[0];
  let bestD = Infinity;
  for (const d of list) {
    const nx = pos.x + DIRS[d][0];
    const ny = pos.y + DIRS[d][1];
    const dd = (nx - tx) * (nx - tx) + (ny - ty) * (ny - ty);
    if (dd < bestD) {
      bestD = dd;
      best = d;
    }
  }
  return best;
}

/** Advance simulation `dt` seconds. Returns the event that just happened for the UI to play the sound/effect. */ 
export interface StepEvent { ate?: 'dot' | 'power'; ghost?: 'eaten' | 'died'; clear?: boolean; over?: boolean }

export function stepMecung(s: MecungState, dt: number): StepEvent {
  const ev: StepEvent = {};
  s.t += dt;
  for (const p of s.popups) p.t -= dt;
  if (s.popups.length) s.popups = s.popups.filter((p) => p.t > 0);

  if (s.state === 'dead') {
    s.deadT -= dt;
    if (s.deadT <= 0) {
      resetPositions(s);
      s.state = 'play';
    }
    return ev;
  }
  if (s.state === 'clear') {
    s.clearT -= dt;
    if (s.clearT <= 0) {
      s.level++;
      s.grid = makeGrid();
      s.dotsLeft = countDots(s.grid);
      resetPositions(s);
      s.state = 'play';
    }
    return ev;
  }
  if (s.state !== 'play') return ev;

  dt = Math.min(dt, 0.05);
  if (s.powerT > 0) {
    s.powerT -= dt;
    if (s.powerT <= 0) {
      s.powerT = 0;
      for (const g of s.ghosts) if (g.mode === 'frightened') g.mode = s.scatter ? 'scatter' : 'chase';
    }
  }
  if (s.powerT <= 0) {
    s.modeT -= dt;
    if (s.modeT <= 0) {
      s.scatter = !s.scatter;
      s.modeT = s.scatter ? 7 : 16;
      for (const g of s.ghosts) if (g.mode === 'chase' || g.mode === 'scatter') g.mode = s.scatter ? 'scatter' : 'chase';
    }
  }

  const pac = s.pac;
  pac.speed = pacSpeed(s.level);
  advance(pac, pac.speed * dt, s.grid);

  const cx = Math.round(pac.x);
  const cy = Math.round(pac.y);
  if (Math.abs(pac.x - cx) < 0.22 && Math.abs(pac.y - cy) < 0.22) {
    const cell = s.grid[cy]?.[cx];
    if (cell === '.' || cell === 'o') {
      s.grid[cy][cx] = ' ';
      s.dotsLeft--;
      s.pelletsEaten++;
      if (cell === '.') {
        s.score += 10;
        ev.ate = 'dot';
      } else {
        s.score += 50;
        s.powerT = POWER_TIME;
        s.combo = 0;
        for (const g of s.ghosts) if (g.mode !== 'eaten') g.mode = 'frightened';
        ev.ate = 'power';
      }
      if (s.dotsLeft <= 0) {
        s.score += 100 * s.level;
        s.state = 'clear';
        s.clearT = 2;
        ev.clear = true;
        return ev;
      }
    }
  }

  for (const g of s.ghosts) {
    advance(g, ghostSpeed(s, g) * dt, s.grid, (pos, cur) => chooseGhostDir(s, g, pos, cur));
    if (g.mode === 'eaten' && Math.abs(g.x - g.home.x) < 0.3 && Math.abs(g.y - g.home.y) < 0.3) {
      g.x = g.home.x;
      g.y = g.home.y;
      g.mode = s.powerT > 0 ? 'frightened' : s.scatter ? 'scatter' : 'chase';
    }
    if (g.mode === 'eaten') continue;
    const dx = g.x - pac.x;
    const dy = g.y - pac.y;
    if (dx * dx + dy * dy < 0.6 * 0.6) {
      if (g.mode === 'frightened') {
        g.mode = 'eaten';
        s.combo++;
        const gain = 200 * Math.pow(2, Math.min(3, s.combo - 1));
        s.score += gain;
        s.popups.push({ x: g.x, y: g.y, t: 1.1, text: `+${gain}` });
        ev.ghost = 'eaten';
      } else {
        s.lives--;
        s.combo = 0;
        ev.ghost = 'died';
        if (s.lives <= 0) {
          s.state = 'over';
          ev.over = true;
        } else {
          s.state = 'dead';
          s.deadT = 1.4;
        }
        return ev;
      }
    }
  }
  return ev;
}
