// Watchtower — pure logic: 12 campaign levels, 5 towers × 3 upgrades, 8 enemy types (3 bosses),
// 2 command skills (Air Strike, Freeze), speed controlled by UI.
export const COLS = 18;
export const ROWS = 11;
export const TILE = 56;

export type Biome = 'grass' | 'desert' | 'snow' | 'volcano';
export type EnemyKind = 'linh' | 'nhanh' | 'giap' | 'hoi' | 'bay' | 'boss1' | 'boss2' | 'boss3';
export type TowerKind = 'may' | 'phao' | 'bang' | 'lua' | 'set';
export type AbilityKind = 'air' | 'freeze';
export type Phase = 'prep' | 'wave' | 'won' | 'lost';

export interface EnemyDef { hp: number; spd: number; bounty: number; leak: number; armor?: number; regen?: number; air?: boolean }
export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  linh: { hp: 62, spd: 1.05, bounty: 8, leak: 1 },
  nhanh: { hp: 46, spd: 1.95, bounty: 9, leak: 1 },
  giap: { hp: 170, spd: 0.78, bounty: 15, leak: 2, armor: 0.38 },
  hoi: { hp: 115, spd: 0.92, bounty: 13, leak: 1, regen: 14 },
  bay: { hp: 82, spd: 1.55, bounty: 12, leak: 1, air: true },
  boss1: { hp: 1150, spd: 0.55, bounty: 130, leak: 5, armor: 0.2 },
  boss2: { hp: 2400, spd: 0.52, bounty: 220, leak: 8, armor: 0.3, regen: 18 },
  boss3: { hp: 4200, spd: 0.6, bounty: 320, leak: 10, armor: 0.25, regen: 12 },
};

export interface TowerLevel { dmg: number; range: number; rate: number; splash?: number; chain?: number; slow?: number; slowF?: number; slowDur?: number; burn?: number; burnDps?: number; burnDur?: number; air: boolean; cost: number }
export interface TowerDef { name: string; emoji: string; desc: string; levels: TowerLevel[] }
export const MAX_TOWER_LEVEL = 3;
export const SELL_RATE = 0.7;

export const TOWERS: Record<TowerKind, TowerDef> = {
  may: {
    name: 'Machine Gun', emoji: '🔫', desc: 'Single-target shots, long range, hits air targets too.',
    levels: [
      { dmg: 9, range: 2.3, rate: 3.6, air: true, cost: 60 },
      { dmg: 16, range: 2.6, rate: 4.4, air: true, cost: 70 },
      { dmg: 26, range: 2.9, rate: 5.2, air: true, cost: 130 },
    ],
  },
  phao: {
    name: 'Artillery', emoji: '💣', desc: 'High damage, splash blast, ground targets only.',
    levels: [
      { dmg: 42, range: 2.7, rate: 0.55, splash: 1.0, air: false, cost: 90 },
      { dmg: 78, range: 3.1, rate: 0.62, splash: 1.2, air: false, cost: 100 },
      { dmg: 135, range: 3.5, rate: 0.72, splash: 1.45, air: false, cost: 180 },
    ],
  },
  bang: {
    name: 'Ice Tower', emoji: '❄️', desc: 'Slows enemies in range, air targets too.',
    levels: [
      { dmg: 8, range: 2.0, rate: 0.9, slow: 0.6, slowDur: 1.4, air: true, cost: 75 },
      { dmg: 14, range: 2.3, rate: 1.0, slow: 0.5, slowDur: 1.5, air: true, cost: 85 },
      { dmg: 24, range: 2.6, rate: 1.1, slow: 0.38, slowDur: 1.6, air: true, cost: 150 },
    ],
  },
  lua: {
    name: 'Fire Tower', emoji: '🔥', desc: 'Burns over time, ground targets only.',
    levels: [
      { dmg: 8, range: 1.8, rate: 4, burn: 5, burnDur: 2, air: false, cost: 85 },
      { dmg: 13, range: 2.0, rate: 4.5, burn: 9, burnDur: 2, air: false, cost: 95 },
      { dmg: 21, range: 2.2, rate: 5, burn: 15, burnDur: 2.2, air: false, cost: 160 },
    ],
  },
  set: {
    name: 'Lightning Tower', emoji: '⚡', desc: 'Chain lightning jumps between enemies in range.',
    levels: [
      { dmg: 30, range: 2.8, rate: 0.95, chain: 3, air: true, cost: 110 },
      { dmg: 52, range: 3.1, rate: 1.05, chain: 4, air: true, cost: 120 },
      { dmg: 85, range: 3.4, rate: 1.15, chain: 5, air: true, cost: 200 },
    ],
  },
};

export const TOWER_ORDER: TowerKind[] = ['may', 'phao', 'bang', 'lua', 'set'];

export const ABILITY_CD: Record<AbilityKind, number> = { air: 30, freeze: 40 };

export function mulberry(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Level definitions ----------
export interface Waypoint { x: number; y: number }
export interface LevelDef {
  name: string;
  biome: Biome;
  waves: number;
  gold: number;
  lives: number;
  waypoints: number[][];
  seed: number;
}

const WPS = (pts: number[][]): number[][] => pts;

export const LEVELS: LevelDef[] = [
  { name: 'Village Gate', biome: 'grass', waves: 8, gold: 150, lives: 20, seed: 101,
    waypoints: WPS([[ -1, 5],[2,5],[2,2],[6,2],[6,8],[10,8],[10,4],[14,4],[14,9],[18,9]]) },
  { name: 'Forest Path', biome: 'grass', waves: 8, gold: 160, lives: 20, seed: 202,
    waypoints: WPS([[ -1,3],[3,3],[3,9],[7,9],[7,1],[12,1],[12,7],[18,7]]) },
  { name: 'Whirlpool', biome: 'grass', waves: 9, gold: 175, lives: 19, seed: 303,
    waypoints: WPS([[ -1,5],[4,5],[4,1],[9,1],[9,9],[13,9],[13,4],[18,4]]) },
  { name: 'Oasis', biome: 'desert', waves: 9, gold: 190, lives: 19, seed: 404,
    waypoints: WPS([[ -1,2],[5,2],[5,8],[9,8],[9,3],[14,3],[14,9],[18,9]]) },
  { name: 'Mountain Pass', biome: 'desert', waves: 10, gold: 205, lives: 18, seed: 505,
    waypoints: WPS([[ -1,9],[4,9],[4,2],[8,2],[8,7],[13,7],[13,1],[18,1]]) },
  { name: 'Red Desert', biome: 'desert', waves: 10, gold: 220, lives: 18, seed: 606,
    waypoints: WPS([[ -1,6],[3,6],[3,1],[7,1],[7,10],[11,10],[11,4],[15,4],[15,8],[18,8]]) },
  { name: 'Snow Forest', biome: 'snow', waves: 11, gold: 240, lives: 17, seed: 707,
    waypoints: WPS([[ -1,4],[4,4],[4,10],[8,10],[8,2],[13,2],[13,8],[18,8]]) },
  { name: 'Ice Lake', biome: 'snow', waves: 11, gold: 255, lives: 17, seed: 808,
    waypoints: WPS([[ -1,7],[3,7],[3,2],[6,2],[6,9],[10,9],[10,3],[14,3],[14,8],[18,8]]) },
  { name: 'Windy Peak', biome: 'snow', waves: 12, gold: 275, lives: 16, seed: 909,
    waypoints: WPS([[ -1,1],[5,1],[5,9],[9,9],[9,2],[13,2],[13,10],[18,10]]) },
  { name: 'Volcano Mouth', biome: 'volcano', waves: 12, gold: 295, lives: 16, seed: 1010,
    waypoints: WPS([[ -1,5],[4,5],[4,2],[8,2],[8,8],[12,8],[12,3],[16,3],[16,9],[18,9]]) },
  { name: 'Lava Flow', biome: 'volcano', waves: 13, gold: 310, lives: 15, seed: 1111,
    waypoints: WPS([[ -1,8],[4,8],[4,2],[7,2],[7,9],[11,9],[11,3],[15,3],[15,7],[18,7]]) },
  { name: 'Final Citadel', biome: 'volcano', waves: 14, gold: 320, lives: 15, seed: 1212,
    waypoints: WPS([[ -1,5],[3,5],[3,9],[7,9],[7,1],[11,1],[11,9],[15,9],[15,4],[18,4]]) },
];

// ---------- Path helpers ----------
export interface PathInfo { cells: Set<number>; pts: Waypoint[]; blocked: Set<number> }
export function pathCells(def: LevelDef): PathInfo {
  const pts = def.waypoints.map(([x, y]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }));
  const cells = new Set<number>();
  // mark tiles along segments
  const steps = 6;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(len / TILE) * steps);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = Math.round((a.x + dx * t) / TILE - 0.5);
      const y = Math.round((a.y + dy * t) / TILE - 0.5);
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS) cells.add(y * COLS + x);
    }
  }
  // endpoints
  for (const p of def.waypoints) {
    if (p[0] >= 0 && p[0] < COLS && p[1] >= 0 && p[1] < ROWS) cells.add(p[1] * COLS + p[0]);
  }
  const blocked = new Set<number>();
  // 5 decorative blocked cells near path
  const rng = mulberry(def.seed ^ 0xabcd);
  let tries = 0;
  while (blocked.size < 5 && tries++ < 200) {
    const idx = Math.floor(rng() * (COLS * ROWS));
    if (!cells.has(idx) && !blocked.has(idx)) blocked.add(idx);
  }
  return { cells, pts, blocked };
}

// ---------- State ----------
export interface Tower { id: number; kind: TowerKind; level: number; x: number; y: number; cd: number; invested: number }
export interface Enemy { id: number; kind: EnemyKind; x: number; y: number; hp: number; maxHp: number; baseSpd: number; spd: number; bounty: number; leak: number; armor: number; regen: number; air: boolean; slowT: number; slowF: number; burnT: number; burnDps: number; wi: number; dead: boolean }
export interface FxItem { kind: 'shot' | 'boom' | 'pulse' | 'chain' | 'text' | 'ring'; x: number; y: number; t: number; max: number; color?: string; text?: string; r?: number; x2?: number; y2?: number }
export interface AbilityState { cd: number }
export interface TdState {
  levelIdx: number;
  def: LevelDef;
  path: PathInfo;
  grid: number[]; // 0 free,1 path,2 blocked,3 tower
  towers: Tower[];
  enemies: Enemy[];
  gold: number;
  lives: number;
  maxLives: number;
  wave: number;
  waveCount: number;
  waves: EnemyKind[][];
  phase: Phase;
  prepT: number;
  queue: EnemyKind[];
  spawnT: number;
  abilities: Record<AbilityKind, AbilityState>;
  nextId: number;
  t: number;
  events: string[];
  fx: FxItem[];
  score: number;
}

export function hpScale(levelIdx: number, wave: number): number { return (1 + 0.17 * levelIdx) * (1 + 0.065 * (wave - 1)); }
export function bountyScale(levelIdx: number): number { return 1 + 0.035 * levelIdx; }

export function startLevel(idx: number): TdState {
  const def = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, idx))];
  const path = pathCells(def);
  const grid = new Array<number>(COLS * ROWS).fill(0);
  for (const c of path.cells) grid[c] = 1;
  for (const b of path.blocked) grid[b] = 2;
  // waves
  const rng = mulberry(def.seed ^ 0x5eed);
  const enemyPool: EnemyKind[] = ['linh', 'nhanh', 'giap', 'hoi', 'bay'];
  const bossKind: EnemyKind = idx < 4 ? 'boss1' : idx < 8 ? 'boss2' : 'boss3';
  const waves: EnemyKind[][] = [];
  const midWave = Math.floor(def.waves / 2);
  for (let w = 1; w <= def.waves; w++) {
    const arr: EnemyKind[] = [];
    const n = 6 + Math.floor(w * 1.2) + (w % 3 === 0 ? 2 : 0);
    for (let i = 0; i < n; i++) arr.push(enemyPool[Math.floor(rng() * enemyPool.length)]);
    if (idx >= 3 && w === midWave) arr.push(bossKind);
    if (w === def.waves) {
      const bc = idx >= 9 ? 2 : 1;
      for (let b = 0; b < bc; b++) arr.push(bossKind);
    }
    waves.push(arr);
  }
  const s: TdState = {
    levelIdx: idx,
    def,
    path,
    grid,
    towers: [],
    enemies: [],
    gold: def.gold,
    lives: def.lives,
    maxLives: def.lives,
    wave: 0,
    waveCount: def.waves,
    waves,
    phase: 'prep',
    prepT: idx === 0 ? 12 : 9,
    queue: [],
    spawnT: 0,
    abilities: { air: { cd: 0 }, freeze: { cd: 0 } },
    nextId: 1,
    t: 0,
    events: [],
    fx: [],
    score: 0,
  };
  return s;
}

export function towerLevelDef(t: Tower): TowerLevel { return TOWERS[t.kind].levels[t.level - 1]; }
export function upgradeCost(t: Tower): number { if (t.level >= MAX_TOWER_LEVEL) return 0; return TOWERS[t.kind].levels[t.level].cost; }
export function sellValue(t: Tower): number { return Math.floor(t.invested * SELL_RATE); }

export function canBuild(s: TdState, idx: number): boolean {
  if (idx < 0 || idx >= s.grid.length) return false;
  return s.grid[idx] === 0;
}
export function towerAt(s: TdState, idx: number): Tower | undefined { return s.towers.find((t) => t.x + t.y * COLS === idx); }

export function placeTower(s: TdState, kind: TowerKind, idx: number): boolean {
  if (!canBuild(s, idx)) return false;
  const def = TOWERS[kind].levels[0];
  if (s.gold < def.cost) return false;
  s.gold -= def.cost;
  const t: Tower = { id: s.nextId++, kind, level: 1, x: idx % COLS, y: Math.floor(idx / COLS), cd: 0, invested: def.cost };
  s.towers.push(t);
  s.grid[idx] = 3;
  s.events.push('build', kind);
  s.fx.push({ kind: 'ring', x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2, t: 0.4, max: 0.4, color: '#7dffb2', r: TILE * 0.6 });
  return true;
}
export function upgradeTower(s: TdState, tower: Tower): boolean {
  if (tower.level >= MAX_TOWER_LEVEL) return false;
  const c = upgradeCost(tower);
  if (s.gold < c) return false;
  s.gold -= c;
  tower.level++;
  tower.invested += c;
  s.events.push('upgrade', tower.kind);
  return true;
}
export function sellTower(s: TdState, tower: Tower): boolean {
  const v = sellValue(tower);
  s.gold += v;
  s.towers = s.towers.filter((t) => t.id !== tower.id);
  s.grid[tower.y * COLS + tower.x] = 0;
  s.events.push('sell');
  return true;
}

export function clearBonus(wave: number): number { return 25 + 4 * wave; }

export function useAbility(s: TdState, kind: AbilityKind): boolean {
  if (s.abilities[kind].cd > 0) return false;
  if (kind === 'air') {
    s.abilities.air.cd = ABILITY_CD.air;
    const dmg = 170 + 22 * s.levelIdx;
    for (const e of s.enemies) {
      const taken = dmg * (1 - e.armor * 0.5);
      e.hp -= taken;
      s.fx.push({ kind: 'ring', x: e.x, y: e.y, t: 0.35, max: 0.35, color: '#ff9f6b', r: 18 });
    }
  } else {
    s.abilities.freeze.cd = ABILITY_CD.freeze;
    for (const e of s.enemies) { e.slowT = Math.max(e.slowT, 3.2); e.slowF = 0.1; }
  }
  s.events.push('ability', kind);
  return true;
}

export function callNextWave(s: TdState): boolean {
  if (s.phase !== 'prep') return false;
  const bonus = Math.floor(s.prepT * 1.5);
  s.gold += bonus;
  s.prepT = 0;
  s.events.push('skip');
  return true;
}

export function starsFor(lives: number, maxLives: number): number {
  const r = lives / Math.max(1, maxLives);
  if (r >= 0.8) return 3;
  if (r >= 0.4) return 2;
  return 1;
}
export function levelScore(s: TdState): number {
  return Math.floor(s.score + s.gold * 0.5 + s.lives * 10);
}
export function nextWaveSummary(s: TdState): string {
  const remaining = s.waveCount - s.wave;
  return `Left: ${remaining} waves · ${s.enemies.length} enemies on the path`;
}

// ---------- stepping ----------
function spawnEnemy(s: TdState, kind: EnemyKind): Enemy {
  const d = ENEMIES[kind];
  const e: Enemy = {
    id: s.nextId++,
    kind,
    x: s.path.pts[0].x,
    y: s.path.pts[0].y,
    hp: d.hp * hpScale(s.levelIdx, s.wave || 1),
    maxHp: d.hp * hpScale(s.levelIdx, s.wave || 1),
    baseSpd: d.spd,
    spd: d.spd,
    bounty: Math.round(d.bounty * bountyScale(s.levelIdx)),
    leak: d.leak,
    armor: d.armor ?? 0,
    regen: d.regen ?? 0,
    air: !!d.air,
    slowT: 0,
    slowF: 1,
    burnT: 0,
    burnDps: 0,
    wi: 1,
    dead: false,
  };
  return e;
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function stepTd(s: TdState, dt: number): string[] {
  s.events = [];
  s.t += dt;
  dt = Math.min(dt, 0.05);
  // cooldowns
  for (const k of ['air', 'freeze'] as AbilityKind[]) if (s.abilities[k].cd > 0) s.abilities[k].cd = Math.max(0, s.abilities[k].cd - dt);
  // fx ttl
  for (const f of s.fx) f.t -= dt;
  s.fx = s.fx.filter((f) => f.t > 0);

  if (s.phase === 'won' || s.phase === 'lost') return s.events;

  // prep countdown
  if (s.phase === 'prep') {
    s.prepT -= dt;
    if (s.prepT <= 0) {
      s.prepT = 0;
      // begin wave
      s.wave++;
      s.queue = [...s.waves[s.wave - 1]];
      s.spawnT = 0;
      s.phase = 'wave';
      s.events.push('wave');
      if (s.waves[s.wave - 1].some((k) => k.startsWith('boss'))) s.events.push('boss');
    }
  }

  // spawn
  if (s.phase === 'wave' && s.queue.length > 0) {
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      const kind = s.queue.shift()!;
      s.enemies.push(spawnEnemy(s, kind));
      s.spawnT = 0.55;
      s.events.push('spawn');
    }
  }

  // move enemies
  for (const e of s.enemies) {
    if (e.dead) continue;
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) { e.slowT = 0; e.slowF = 1; } }
    if (e.burnT > 0) { e.hp -= e.burnDps * dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = 0; e.burnDps = 0; } }
    if (e.regen > 0 && e.burnT <= 0) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
    // speed
    let speed = e.baseSpd * TILE * (e.slowT > 0 ? e.slowF : 1);
    // move
    let remain = speed * dt;
    let guard = 0;
    while (remain > 1e-6 && guard++ < 20 && e.wi < s.path.pts.length) {
      const target = s.path.pts[e.wi];
      const d = dist({ x: e.x, y: e.y }, target);
      if (d <= remain) {
        e.x = target.x; e.y = target.y;
        remain -= d;
        e.wi++;
      } else {
        const ratio = remain / d;
        e.x += (target.x - e.x) * ratio;
        e.y += (target.y - e.y) * ratio;
        remain = 0;
      }
    }
    if (e.wi >= s.path.pts.length) {
      // leak
      e.dead = true;
      s.lives -= e.leak;
      s.events.push('leak');
      s.fx.push({ kind: 'text', x: e.x, y: e.y, t: 0.9, max: 0.9, text: `-${e.leak} ❤`, color: '#ff6b8a' });
      if (s.lives <= 0) {
        s.lives = 0;
        s.phase = 'lost';
        s.events.push('lose');
      }
    }
  }
  // remove dead/leaked
  s.enemies = s.enemies.filter((e) => !e.dead && e.hp > 0 || (e.hp <= 0 && !e.dead));
  // handle kills from hp<=0
  for (const e of [...s.enemies]) {
    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      s.gold += e.bounty;
      s.score += e.bounty * 2;
      s.events.push('kill');
      if (e.kind.startsWith('boss')) s.events.push('bosskill');
      s.fx.push({ kind: 'boom', x: e.x, y: e.y, t: 0.45, max: 0.45, color: e.kind.startsWith('boss') ? '#ff9f6b' : '#ffd166', r: 16 });
      s.fx.push({ kind: 'text', x: e.x, y: e.y - 10, t: 0.9, max: 0.9, text: `+${e.bounty}`, color: '#ffe27a' });
    }
  }
  s.enemies = s.enemies.filter((e) => !e.dead);

  // tower attacks
  for (const tw of s.towers) {
    tw.cd -= dt;
    if (tw.cd > 0) continue;
    const def = towerLevelDef(tw);
    const cx = (tw.x + 0.5) * TILE;
    const cy = (tw.y + 0.5) * TILE;
    const rangePx = def.range * TILE;
    // find candidates
    const inRange = s.enemies.filter((e) => {
      if (!def.air && e.air) return false;
      return dist({ x: cx, y: cy }, { x: e.x, y: e.y }) <= rangePx;
    });
    if (inRange.length === 0) continue;
    tw.cd = 1 / def.rate;
    if (tw.kind === 'may') {
      // nearest
      let target = inRange[0]; let bestD = Infinity;
      for (const e of inRange) { const d = dist({ x: cx, y: cy }, { x: e.x, y: e.y }); if (d < bestD) { bestD = d; target = e; } }
      target.hp -= def.dmg * (1 - target.armor);
      s.fx.push({ kind: 'shot', x: cx, y: cy, t: 0.12, max: 0.12, x2: target.x, y2: target.y, color: '#9fc0ff' });
      s.events.push('may');
    } else if (tw.kind === 'phao') {
      // strongest / nearest? nearest to exit? pick highest hp
      let target = inRange[0]; let bestHp = -1;
      for (const e of inRange) if (e.hp > bestHp) { bestHp = e.hp; target = e; }
      const splash = (def.splash ?? 1) * TILE;
      for (const e of s.enemies) {
        if (e.air) continue;
        if (dist({ x: target.x, y: target.y }, { x: e.x, y: e.y }) <= splash) {
          e.hp -= def.dmg * (1 - e.armor);
        }
      }
      s.fx.push({ kind: 'boom', x: target.x, y: target.y, t: 0.4, max: 0.4, color: '#ff9f6b', r: splash });
      s.events.push('phao');
    } else if (tw.kind === 'bang') {
      for (const e of inRange) {
        e.hp -= def.dmg * (1 - e.armor);
        e.slowT = Math.max(e.slowT, def.slowDur ?? 1.4);
        e.slowF = Math.min(e.slowF, def.slow ?? 0.6);
      }
      s.fx.push({ kind: 'pulse', x: cx, y: cy, t: 0.3, max: 0.3, color: '#9fc0ff', r: rangePx });
      s.events.push('bang');
    } else if (tw.kind === 'lua') {
      for (const e of inRange) {
        if (e.air) continue;
        e.hp -= def.dmg * (1 - e.armor);
        e.burnT = Math.max(e.burnT, def.burnDur ?? 2);
        e.burnDps = Math.max(e.burnDps, def.burn ?? 5);
      }
      s.fx.push({ kind: 'pulse', x: cx, y: cy, t: 0.3, max: 0.3, color: '#ff7a3d', r: rangePx });
      s.events.push('lua');
    } else if (tw.kind === 'set') {
      // chain
      const chainCount = def.chain ?? 3;
      const hit = new Set<number>();
      let cur: Enemy | null = inRange.reduce((a, b) => (dist({ x: cx, y: cy }, { x: a.x, y: a.y }) < dist({ x: cx, y: cy }, { x: b.x, y: b.y }) ? a : b), inRange[0]);
      for (let i = 0; i < chainCount && cur; i++) {
        cur.hp -= def.dmg * Math.pow(0.85, i) * (1 - cur.armor);
        hit.add(cur.id);
        s.fx.push({ kind: 'chain', x: cur.x, y: cur.y, t: 0.25, max: 0.25, color: '#ffe27a' });
        // next nearest not hit within 2.2*TILE
        const candidates = s.enemies.filter((e) => !hit.has(e.id) && dist({ x: cur!.x, y: cur!.y }, { x: e.x, y: e.y }) <= 2.2 * TILE && (def.air || !e.air));
        if (candidates.length === 0) break;
        candidates.sort((a, b) => dist({ x: cur!.x, y: cur!.y }, { x: a.x, y: a.y }) - dist({ x: cur!.x, y: cur!.y }, { x: b.x, y: b.y }));
        cur = candidates[0];
      }
      s.events.push('set');
    }
  }

  // wave clear check
  if (s.phase === 'wave' && s.queue.length === 0 && s.enemies.length === 0) {
    s.gold += clearBonus(s.wave);
    s.score += clearBonus(s.wave) * 3;
    s.fx.push({ kind: 'text', x: COLS * TILE / 2, y: ROWS * TILE / 2, t: 1.2, max: 1.2, text: `+${clearBonus(s.wave)} gold`, color: '#ffe27a' });
    if (s.wave >= s.waveCount) {
      s.phase = 'won';
      s.events.push('win');
    } else {
      s.phase = 'prep';
      s.prepT = 6;
      s.events.push('cleared');
    }
  }

  return s.events;
}
