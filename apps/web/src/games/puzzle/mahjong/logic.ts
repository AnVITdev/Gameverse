export type Tile = { id: number; type: number; x: number; y: number; z: number; removed: boolean };
export interface MahjongState {
  tiles: Tile[];
  selected: number | null;
  score: number;
  combo: number;
  comboT: number;
  time: number;
  phase: 'play' | 'win' | 'lose';
  seed: number;
}

const TYPES = 36;

function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function buildLayout(seed: number): Tile[] {
  const rng = seededRng(seed);
  const positions: { x: number; y: number; z: number }[] = [];
  // 4 layers, each smaller
  const layers = [
    { w: 12, h: 8, count: 72 },
    { w: 10, h: 6, count: 36, offX: 1, offY: 1 },
    { w: 8, h: 4, count: 24, offX: 2, offY: 2 },
    { w: 4, h: 3, count: 12, offX: 4, offY: 3 },
  ];
  for (const L of layers) {
    const offX = (L as any).offX || 0;
    const offY = (L as any).offY || 0;
    const z = layers.indexOf(L);
    let added = 0;
    outer: for (let y = 0; y < L.h; y++) {
      for (let x = 0; x < L.w; x++) {
        if (added >= L.count) break outer;
        positions.push({ x: x + offX, y: y + offY, z });
        added++;
      }
    }
  }
  // adjust to 144
  while (positions.length < 144) positions.push({ x: Math.floor(rng()*12), y: Math.floor(rng()*8), z: 0 });
  positions.length = 144;
  // types: each type 4 times
  const types: number[] = [];
  for (let t = 0; t < TYPES; t++) for (let k = 0; k < 4; k++) types.push(t);
  // shuffle types
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }
  return positions.map((p, i) => ({ id: i, type: types[i], x: p.x, y: p.y, z: p.z, removed: false }));
}

export function newMahjong(seed = Math.floor(Math.random() * 1e9)): MahjongState {
  return { tiles: buildLayout(seed), selected: null, score: 0, combo: 0, comboT: 0, time: 300, phase: 'play', seed };
}

export function isFree(s: MahjongState, tile: Tile): boolean {
  if (tile.removed) return false;
  // no tile above at same x,y with higher z
  const above = s.tiles.some((t) => !t.removed && t.z > tile.z && t.x === tile.x && t.y === tile.y);
  if (above) return false;
  // If both sides of the same class are blocked, you cannot get it
  const leftBlocked = s.tiles.some((t) => !t.removed && t.z === tile.z && t.y === tile.y && t.x === tile.x - 1);
  const rightBlocked = s.tiles.some((t) => !t.removed && t.z === tile.z && t.y === tile.y && t.x === tile.x + 1);
  if (leftBlocked && rightBlocked) return false;
  return true;
}

export function removePair(s: MahjongState, aId: number, bId: number): boolean {
  const a = s.tiles.find((t) => t.id === aId);
  const b = s.tiles.find((t) => t.id === bId);
  if (!a || !b || a.removed || b.removed || a.id === b.id) return false;
  if (a.type !== b.type) return false;
  if (!isFree(s, a) || !isFree(s, b)) return false;
  a.removed = true;
  b.removed = true;
  s.combo = s.comboT > 0 ? s.combo + 1 : 1;
  s.comboT = 4;
  s.score += 100 * s.combo;
  s.selected = null;
  const remaining = s.tiles.filter((t) => !t.removed).length;
  if (remaining === 0) s.phase = 'win';
  return true;
}

export function hasMoves(s: MahjongState): boolean {
  const free = s.tiles.filter((t) => !t.removed && isFree(s, t));
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++)
      if (free[i].type === free[j].type) return true;
  return false;
}

export function findHint(s: MahjongState): [number, number] | null {
  const free = s.tiles.filter((t) => !t.removed && isFree(s, t));
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++)
      if (free[i].type === free[j].type) return [free[i].id, free[j].id];
  return null;
}

/** Remix the pieces of the remaining tiles, making sure there are moves left. */ 
export function shuffleBoard(s: MahjongState): boolean {
  if (s.phase !== 'play') return false;
  const live = s.tiles.filter((t) => !t.removed);
  if (live.length < 4) return false;
  const types = live.map((t) => t.type);
  let seed = (s.seed = (s.seed * 1664525 + 1013904223) >>> 0);
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let attempt = 0; attempt < 30; attempt++) {
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    live.forEach((t, i) => (t.type = types[i]));
    if (hasMoves(s)) return true;
  }
  return hasMoves(s);
}

export function step(s: MahjongState, dt: number) {
  if (s.phase !== 'play') return;
  s.time = Math.max(0, s.time - dt);
  s.comboT = Math.max(0, s.comboT - dt);
  if (s.comboT <= 0) s.combo = 0;
  if (s.time <= 0) s.phase = 'lose';
}