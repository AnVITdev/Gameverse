// PUBG: Battle Royale — pure logic: 2.5D top-down battle royale.
// Large map divided terrain (grasslands, neighborhoods, armories, trails), ballistics available
// speed/range/recoil/radiation, gun accessories (scopes, silencers, extension clips, grips),
// reload/swap guns, sprint stamina, multi-boost, AI finds cover & hears gunfire.

export const MAP = 2400;
export const MAP_CENTER = 1200;
export const BOT_COUNT = 15;
export const PLAYER_HP = 100;
export const PLAYER_R = 16;
export const BOT_R = 16;
export const BOT_HP = 80;
export const PLAYER_SPEED = 205;
export const SPRINT_MULT = 1.45;
export const CROUCH_MULT = 0.55;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 24;
export const STAMINA_REGEN = 16;
export const STAMINA_MIN_SPRINT = 6;
/** Sau khi kiet suc phai hoi lai den nguong nay moi chay nuoc rut tiep duoc. */
export const STAMINA_RESUME = 25;
export const VISION_BASE = 520;
export const VISION_SCOPE = 720;
export const AMMO_MAX = 300;
export const MEDS_MAX = 5;
export const HEAL_TIME = 1.8;
export const HEAL_AMOUNT = 45;
export const PICKUP_R = 42;
export const VEST_REDUCE = [1, 0.75, 0.55];
export const ZONE_START_R = 1750;
export const ZONE_FINAL_R = 120;

export const ZONE_PHASES = [
  { wait: 26, shrink: 16, r: 1100, dps: 1.5 },
  { wait: 20, shrink: 14, r: 780, dps: 2.5 },
  { wait: 16, shrink: 12, r: 520, dps: 4 },
  { wait: 14, shrink: 10, r: 300, dps: 7 },
  { wait: 12, shrink: 9, r: ZONE_FINAL_R, dps: 10 },
];

export type WeaponId = 'pistol' | 'smg' | 'ar' | 'shotgun' | 'sniper';
export type AttachId = 'scope' | 'silencer' | 'extmag' | 'grip';
export type LootKind = 'weapon' | 'ammo' | 'med' | 'vest' | AttachId;
export type TerrainKind = 'meadow' | 'town' | 'armory' | 'road';
export type ObstacleKind = 'house' | 'crate' | 'rock' | 'tree';
export type BotState = 'roam' | 'loot' | 'hunt' | 'fight' | 'cover' | 'rotate';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  short: string;
  tier: number;
  dmg: number;
  rpm: number;
  auto: boolean;
  magSize: number;
  reload: number;
  speed: number;
  range: number;
  spread: number;
  recoil: number;
  bloomMax: number;
  pellets: number;
  noise: number;
  color: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: { id: 'pistol', name: 'P92 Pistol', short: 'P92', tier: 1, dmg: 20, rpm: 320, auto: false, magSize: 12, reload: 1.2, speed: 1500, range: 520, spread: 0.035, recoil: 0.05, bloomMax: 0.12, pellets: 1, noise: 560, color: '#9fb6d6' },
  smg: { id: 'smg', name: 'UMP45 SMG', short: 'UMP', tier: 2, dmg: 15, rpm: 660, auto: true, magSize: 30, reload: 1.6, speed: 1400, range: 500, spread: 0.055, recoil: 0.026, bloomMax: 0.15, pellets: 1, noise: 640, color: '#7dd3fc' },
  shotgun: { id: 'shotgun', name: 'S686 Shotgun', short: 'S686', tier: 2, dmg: 12, rpm: 140, auto: false, magSize: 2, reload: 2.1, speed: 1200, range: 330, spread: 0.16, recoil: 0.08, bloomMax: 0.22, pellets: 8, noise: 820, color: '#fbbf24' },
  ar: { id: 'ar', name: 'M416 Rifle', short: 'M416', tier: 3, dmg: 23, rpm: 600, auto: true, magSize: 30, reload: 1.9, speed: 1800, range: 780, spread: 0.03, recoil: 0.03, bloomMax: 0.13, pellets: 1, noise: 760, color: '#86efac' },
  sniper: { id: 'sniper', name: 'Kar98k Sniper', short: 'Kar98k', tier: 4, dmg: 78, rpm: 48, auto: false, magSize: 5, reload: 2.6, speed: 2600, range: 1400, spread: 0.006, recoil: 0.1, bloomMax: 0.2, pellets: 1, noise: 980, color: '#f472b6' },
};

export const ATTACH_DEFS: Record<AttachId, { name: string; icon: string; desc: string; color: string }> = {
  scope: { name: '4x Scope', icon: '🔭', desc: 'View range 520 → 720', color: '#a78bfa' },
  silencer: { name: 'Suppressor', icon: '🔇', desc: 'Gunfire radius reduced to 38%', color: '#94a3b8' },
  extmag: { name: 'Extended Mag', icon: '📦', desc: 'Magazine +35%', color: '#fbbf24' },
  grip: { name: 'Recoil Stock', icon: '🎯', desc: '-35% recoil and spread', color: '#4ade80' },
};

export const TERRAIN: { kind: TerrainKind; x: number; y: number; w: number; h: number; name: string }[] = [
  { kind: 'town', x: 220, y: 220, w: 760, h: 760, name: 'Old Town' },
  { kind: 'armory', x: 1440, y: 1400, w: 640, h: 640, name: 'Armory' },
  { kind: 'road', x: 0, y: 1080, w: MAP, h: 120, name: 'Trail' },
  { kind: 'road', x: 1100, y: 0, w: 120, h: MAP, name: 'Trail' },
];

export function terrainAt(x: number, y: number): TerrainKind {
  for (const z of TERRAIN) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z.kind;
  return 'meadow';
}

export interface Obstacle { id: number; kind: ObstacleKind; x: number; y: number; w: number; h: number; }
export interface WeaponInst { id: WeaponId; mag: number; }

export interface Player {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  aim: number;
  slots: [WeaponInst | null, WeaponInst | null];
  slot: number;
  ammo: number;
  meds: number;
  vest: number;
  attach: Record<AttachId, boolean>;
  stamina: number;
  sprinting: boolean;
  crouch: boolean;
  fireCd: number;
  firePrev: boolean;
  sinceShot: number;
  bloom: number;
  reloadT: number;
  reloadTotal: number;
  healT: number;
  healTotal: number;
  flashT: number;
  hurtT: number;
  kills: number;
  shots: number;
  hits: number;
}

export interface Bot {
  id: number;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  aim: number;
  weapon: WeaponId | null;
  mag: number;
  ammo: number;
  meds: number;
  state: BotState;
  thinkT: number;
  moveX: number;
  moveY: number;
  moveT: number;
  targetId: number;
  heardX: number;
  heardY: number;
  alertT: number;
  strafeDir: 1 | -1;
  strafeT: number;
  coverX: number;
  coverY: number;
  coverT: number;
  healT: number;
  reloadT: number;
  fireCd: number;
  hitT: number;
  dead: boolean;
}

export interface Loot { id: number; kind: LootKind; x: number; y: number; weapon?: WeaponId; n?: number; taken: boolean; }
export interface Bullet { id: number; x: number; y: number; vx: number; vy: number; dmg: number; owner: number; weapon: WeaponId; dist: number; maxDist: number; }
export interface Ping { x: number; y: number; r: number; t: number; life: number; }

export interface ZoneState {
  zi: number;
  t: number;
  shrinking: boolean;
  cx: number;
  cy: number;
  r: number;
  fx: number;
  fy: number;
  fr: number;
  tx: number;
  ty: number;
  tr: number;
  dps: number;
  done: boolean;
}

export interface FeedEntry { t: number; killer: string; victim: string; weapon: WeaponId | null; byPlayer: boolean; }

export interface PubgState {
  phase: 'play' | 'over' | 'win';
  t: number;
  player: Player;
  bots: Bot[];
  bullets: Bullet[];
  loot: Loot[];
  obstacles: Obstacle[];
  zone: ZoneState;
  pings: Ping[];
  feed: FeedEntry[];
  nextId: number;
  kills: number;
  placement: number;
  aliveAtStart: number;
}

export interface StepIn {
  dx: number;
  dy: number;
  aim: number;
  fire: boolean;
  sprint: boolean;
  crouch: boolean;
  reload: boolean;
  switchW: boolean;
  heal: boolean;
}

export interface StepEvents {
  shot: boolean;
  shotWeapon: WeaponId | null;
  hit: boolean;
  killed: boolean;
  killedName: string;
  hurt: boolean;
  died: boolean;
  won: boolean;
  reloadStart: boolean;
  reloadDone: boolean;
  switched: boolean;
  pickup: '' | LootKind;
  pickupLabel: string;
  zonePhase: boolean;
  healed: boolean;
  healStart: boolean;
  noAmmo: boolean;
  emptyHand: boolean;
  botShot: boolean;
  bulletWall: boolean;
}

function emptyEvents(): StepEvents {
  return {
    shot: false, shotWeapon: null, hit: false, killed: false, killedName: '', hurt: false, died: false, won: false,
    reloadStart: false, reloadDone: false, switched: false, pickup: '', pickupLabel: '', zonePhase: false,
    healed: false, healStart: false, noAmmo: false, emptyHand: false, botShot: false, bulletWall: false,
  };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const BOT_NAMES = [
  'Night Wolf', 'Firestorm', 'Thunder God', 'Viper', 'Black Wolf', 'Phoenix', 'Shadow', 'Assassin',
  'Bullet Rain', 'Swordsman', 'Sabertooth', 'Lion', 'Falcon', 'Lightning', 'Nightmare',
];

export const SPAWNS: { x: number; y: number }[] = [
  { x: 1180, y: 1180 }, { x: 600, y: 420 }, { x: 500, y: 700 }, { x: 840, y: 540 }, { x: 320, y: 880 },
  { x: 1600, y: 1600 }, { x: 1900, y: 1720 }, { x: 1720, y: 1960 }, { x: 2040, y: 1520 }, { x: 1500, y: 1820 },
  { x: 420, y: 1700 }, { x: 700, y: 1960 }, { x: 1900, y: 520 }, { x: 1520, y: 360 }, { x: 2120, y: 900 }, { x: 300, y: 1320 },
];

// ---------- geometry ----------
export function blockedObstacles(obstacles: Obstacle[], x: number, y: number, r: number): boolean {
  for (const o of obstacles) {
    const nx = clamp(x, o.x, o.x + o.w);
    const ny = clamp(y, o.y, o.y + o.h);
    const dx = x - nx, dy = y - ny;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

/** Liang–Barsky: does the line intersect the rectangle? */ 
export function segRect(x1: number, y1: number, x2: number, y2: number, r: { x: number; y: number; w: number; h: number }): boolean {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

export function segDist(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp(((cx - x1) * dx + (cy - y1) * dy) / l2, 0, 1) : 0;
  return Math.hypot(cx - (x1 + dx * t), cy - (y1 + dy * t));
}

/** Is the line of sight clear (not obstructed by obstacles). */ 
export function lineClear(obstacles: Obstacle[], x1: number, y1: number, x2: number, y2: number): boolean {
  for (const o of obstacles) if (segRect(x1, y1, x2, y2, o)) return false;
  return true;
}

function moveEnt(s: PubgState, e: { x: number; y: number }, dx: number, dy: number, r: number): void {
  const nx = clamp(e.x + dx, r, MAP - r);
  const ny = clamp(e.y + dy, r, MAP - r);
  if (!blockedObstacles(s.obstacles, nx, e.y, r)) e.x = nx;
  if (!blockedObstacles(s.obstacles, e.x, ny, r)) e.y = ny;
}

// ---------- gun accessories & stats ----------
export function currentWeapon(p: Player): WeaponInst | null {
  return p.slots[p.slot];
}

export function magCapacity(p: Player, def: WeaponDef): number {
  return p.attach.extmag ? Math.ceil(def.magSize * 1.35) : def.magSize;
}

export function spreadNow(p: Player, def: WeaponDef): number {
  let s = def.spread + p.bloom;
  if (p.attach.grip) s *= 0.65;
  if (p.crouch) s *= 0.72;
  if (p.sprinting) s *= 1.25;
  return s;
}

export function recoilOf(p: Player, def: WeaponDef): number {
  return def.recoil * (p.attach.grip ? 0.65 : 1) * (p.crouch ? 0.85 : 1);
}

export function noiseRadius(p: Player, def: WeaponDef): number {
  return def.noise * (p.attach.silencer ? 0.38 : 1);
}

export function visionRadius(p: Player): number {
  return p.attach.scope ? VISION_SCOPE : VISION_BASE;
}

export function visibleToPlayer(s: PubgState, b: Bot): boolean {
  if (b.dead) return false;
  const p = s.player;
  const d = Math.hypot(b.x - p.x, b.y - p.y);
  if (d > visionRadius(p)) return false;
  return lineClear(s.obstacles, p.x, p.y, b.x, b.y);
}

export function aliveBots(s: PubgState): number {
  let n = 0;
  for (const b of s.bots) if (!b.dead) n++;
  return n;
}

// ---------- map generation ----------
export function generateObstacles(): Obstacle[] {
  const out: Obstacle[] = [];
  let id = 1;
  const add = (kind: ObstacleKind, x: number, y: number, w: number, h: number) => out.push({ id: id++, kind, x, y, w, h });
  // Neighborhood: 4x4 house grid leaving 2 squares for squares
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      if ((i === 1 && j === 1) || (i === 2 && j === 2)) continue;
      add('house', 300 + i * 170, 300 + j * 170, 110, 100);
    }
  }
  // Arsenal: 3x3 military wooden crates
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) add('crate', 1520 + i * 180, 1480 + j * 180, 64, 44);
  // Grassland: stones & trees spread evenly (discard if they fall in another area)
  for (let i = 0; i < 36; i++) {
    const x = 100 + hash(i * 2.3 + 1) * (MAP - 200);
    const y = 100 + hash(i * 3.7 + 9) * (MAP - 200);
    if (terrainAt(x, y) !== 'meadow') continue;
    if (i % 3 === 0) add('rock', x - 27, y - 21, 54, 42);
    else add('tree', x - 17, y - 17, 34, 34);
  }
  return out;
}

function randFree(obstacles: Obstacle[], x0: number, y0: number, x1: number, y1: number, r: number, rng: () => number): { x: number; y: number } {
  for (let k = 0; k < 30; k++) {
    const x = x0 + rng() * (x1 - x0), y = y0 + rng() * (y1 - y0);
    if (!blockedObstacles(obstacles, x, y, r)) return { x, y };
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

export function generateLoot(obstacles: Obstacle[], rng: () => number): Loot[] {
  const out: Loot[] = [];
  let id = 1;
  const spot = (x0: number, y0: number, x1: number, y1: number) => randFree(obstacles, x0, y0, x1, y1, 24, rng);
  const add = (kind: LootKind, x0: number, y0: number, x1: number, y1: number, weapon?: WeaponId, n?: number) => {
    const pt = spot(x0, y0, x1, y1);
    out.push({ id: id++, kind, x: Math.round(pt.x), y: Math.round(pt.y), weapon, n, taken: false });
  };
  // armory (1460..2060): genuine items
  add('weapon', 1480, 1420, 2040, 1500, 'ar');
  add('weapon', 1480, 1440, 1520, 2020, 'sniper');
  add('weapon', 1980, 1460, 2040, 2020, 'sniper');
  add('weapon', 1460, 1960, 2040, 2040, 'ar');
  add('weapon', 1620, 1420, 1940, 1460, 'smg');
  add('weapon', 1460, 1760, 1500, 1940, 'shotgun');
  add('ammo', 1480, 1440, 2040, 2020, undefined, 60);
  add('ammo', 1480, 1440, 2040, 2020, undefined, 60);
  add('ammo', 1480, 1440, 2040, 2020, undefined, 45);
  add('ammo', 1480, 1440, 2040, 2020, undefined, 45);
  add('med', 1480, 1440, 2040, 2020);
  add('med', 1480, 1440, 2040, 2020);
  add('vest', 1480, 1440, 2040, 2020);
  add('vest', 1480, 1440, 2040, 2020);
  add('scope', 1480, 1440, 2040, 2020);
  add('silencer', 1480, 1440, 2040, 2020);
  add('extmag', 1480, 1440, 2040, 2020);
  add('grip', 1480, 1440, 2040, 2020);
  // neighborhood (240..960)
  add('weapon', 240, 240, 960, 960, 'smg');
  add('weapon', 240, 240, 960, 960, 'smg');
  add('weapon', 240, 240, 960, 960, 'smg');
  add('weapon', 240, 240, 960, 960, 'pistol');
  add('weapon', 240, 240, 960, 960, 'pistol');
  add('weapon', 240, 240, 960, 960, 'shotgun');
  add('weapon', 240, 240, 960, 960, 'shotgun');
  add('weapon', 240, 240, 960, 960, 'ar');
  add('ammo', 240, 240, 960, 960, undefined, 30);
  add('ammo', 240, 240, 960, 960, undefined, 30);
  add('ammo', 240, 240, 960, 960, undefined, 30);
  add('ammo', 240, 240, 960, 960, undefined, 24);
  add('ammo', 240, 240, 960, 960, undefined, 24);
  add('med', 240, 240, 960, 960);
  add('med', 240, 240, 960, 960);
  add('med', 240, 240, 960, 960);
  add('vest', 240, 240, 960, 960);
  add('extmag', 240, 240, 960, 960);
  add('grip', 240, 240, 960, 960);
  // grasslands: odd items
  add('weapon', 100, 100, MAP - 100, MAP - 100, 'pistol');
  add('weapon', 100, 100, MAP - 100, MAP - 100, 'pistol');
  add('weapon', 100, 100, MAP - 100, MAP - 100, 'smg');
  add('weapon', 100, 100, MAP - 100, MAP - 100, 'shotgun');
  add('ammo', 100, 100, MAP - 100, MAP - 100, undefined, 24);
  add('ammo', 100, 100, MAP - 100, MAP - 100, undefined, 24);
  add('ammo', 100, 100, MAP - 100, MAP - 100, undefined, 24);
  add('med', 100, 100, MAP - 100, MAP - 100);
  add('med', 100, 100, MAP - 100, MAP - 100);
  add('med', 100, 100, MAP - 100, MAP - 100);
  add('scope', 100, 100, MAP - 100, MAP - 100);
  add('silencer', 100, 100, MAP - 100, MAP - 100);
  return out;
}

function freeSpot(obstacles: Obstacle[], x: number, y: number, r: number, rng: () => number): { x: number; y: number } {
  let px = x, py = y;
  for (let k = 0; k < 24 && blockedObstacles(obstacles, px, py, r); k++) {
    const a = rng() * Math.PI * 2;
    const d = 40 + k * 14;
    px = clamp(x + Math.cos(a) * d, r + 2, MAP - r - 2);
    py = clamp(y + Math.sin(a) * d, r + 2, MAP - r - 2);
  }
  return { x: px, y: py };
}

// ---------- create battle ----------
export function newMatch(rng: () => number = Math.random): PubgState {
  const obstacles = generateObstacles();
  const loot = generateLoot(obstacles, rng);
  const p0 = freeSpot(obstacles, SPAWNS[0].x, SPAWNS[0].y, PLAYER_R + 2, rng);
  const player: Player = {
    x: p0.x, y: p0.y, hp: PLAYER_HP, maxHp: PLAYER_HP, aim: 0,
    slots: [{ id: 'pistol', mag: WEAPONS.pistol.magSize }, null], slot: 0,
    ammo: 36, meds: 1, vest: 0,
    attach: { scope: false, silencer: false, extmag: false, grip: false },
    stamina: STAMINA_MAX, sprinting: false, crouch: false,
    fireCd: 0, firePrev: false, sinceShot: 9, bloom: 0, reloadT: 0, reloadTotal: 0, healT: 0, healTotal: 0,
    flashT: 0, hurtT: 0, kills: 0, shots: 0, hits: 0,
  };
  const bots: Bot[] = [];
  for (let i = 0; i < BOT_COUNT; i++) {
    const sp = SPAWNS[i + 1] ?? { x: 200 + i * 130, y: 2000 };
    const pt = freeSpot(obstacles, sp.x, sp.y, BOT_R + 2, rng);
    const roll = rng();
    let weapon: WeaponId | null = roll < 0.45 ? 'pistol' : roll < 0.75 ? 'smg' : roll < 0.9 ? 'shotgun' : null;
    const def = weapon ? WEAPONS[weapon] : null;
    bots.push({
      id: i + 1, name: BOT_NAMES[i % BOT_NAMES.length], x: pt.x, y: pt.y, hp: BOT_HP, maxHp: BOT_HP, aim: rng() * Math.PI * 2,
      weapon, mag: def ? def.magSize : 0, ammo: def ? 24 : 0, meds: rng() < 0.4 ? 1 : 0,
      state: weapon ? 'roam' : 'loot', thinkT: rng() * 0.3, moveX: pt.x, moveY: pt.y, moveT: 0,
      targetId: -1, heardX: pt.x, heardY: pt.y, alertT: 0, strafeDir: rng() < 0.5 ? 1 : -1, strafeT: 0,
      coverX: pt.x, coverY: pt.y, coverT: 0, healT: 0, reloadT: 0, fireCd: rng() * 0.5, hitT: 0, dead: false,
    });
  }
  const zone: ZoneState = {
    zi: 0, t: 0, shrinking: false, cx: MAP_CENTER, cy: MAP_CENTER, r: ZONE_START_R,
    fx: MAP_CENTER, fy: MAP_CENTER, fr: ZONE_START_R, tx: MAP_CENTER, ty: MAP_CENTER, tr: ZONE_START_R,
    dps: ZONE_PHASES[0].dps, done: false,
  };
  return {
    phase: 'play', t: 0, player, bots, bullets: [], loot, obstacles, zone, pings: [], feed: [],
    nextId: 1, kills: 0, placement: 0, aliveAtStart: BOT_COUNT + 1,
  };
}

// ---------- gunfire & AI listening ----------
export function emitNoise(s: PubgState, x: number, y: number, radius: number, sourceId: number, rng: () => number = Math.random): void {
  s.pings.push({ x, y, r: radius, t: 0, life: 0.9 });
  if (s.pings.length > 40) s.pings.splice(0, s.pings.length - 40);
  for (const b of s.bots) {
    if (b.dead || b.id === sourceId) continue;
    if (b.state === 'fight' || b.state === 'cover') continue;
    if (Math.hypot(b.x - x, b.y - y) > radius) continue;
    b.heardX = clamp(x + (rng() - 0.5) * 90, 20, MAP - 20);
    b.heardY = clamp(y + (rng() - 0.5) * 90, 20, MAP - 20);
    b.alertT = 7;
    if (b.state !== 'rotate') b.state = 'hunt';
  }
}

function findCover(s: PubgState, bx: number, by: number, tx: number, ty: number): { x: number; y: number } | null {
  let best: Obstacle | null = null;
  let bd = 320;
  for (const o of s.obstacles) {
    if (o.kind === 'tree') continue;
    const d = Math.hypot(o.x + o.w / 2 - bx, o.y + o.h / 2 - by);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  if (!best) return null;
  const cx = best.x + best.w / 2, cy = best.y + best.h / 2;
  const ang = Math.atan2(cy - ty, cx - tx);
  const rad = Math.hypot(best.w, best.h) / 2 + 28;
  for (const off of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const x = clamp(cx + Math.cos(ang + off) * rad, 20, MAP - 20);
    const y = clamp(cy + Math.sin(ang + off) * rad, 20, MAP - 20);
    if (!blockedObstacles(s.obstacles, x, y, BOT_R)) return { x, y };
  }
  return null;
}

function tryCover(s: PubgState, b: Bot, tx: number, ty: number): boolean {
  const c = findCover(s, b.x, b.y, tx, ty);
  if (!c) return false;
  b.coverX = c.x;
  b.coverY = c.y;
  b.coverT = 2.8;
  b.healT = 0;
  b.state = 'cover';
  return true;
}

function killBot(s: PubgState, bot: Bot, killerId: number | null, weapon: WeaponId | null, ev: StepEvents): void {
  if (bot.dead) return;
  bot.dead = true;
  bot.hp = 0;
  if (bot.targetId === bot.id) bot.targetId = -1;
  const killer = killerId === null ? 'Zone' : killerId === 0 ? 'You' : s.bots.find((o) => o.id === killerId)?.name ?? '???';
  s.feed.push({ t: s.t, killer, victim: bot.name, weapon, byPlayer: killerId === 0 });
  if (s.feed.length > 6) s.feed.shift();
  if (killerId === 0) {
    s.player.kills++;
    s.kills++;
    ev.killed = true;
    ev.killedName = bot.name;
  }
}

function hurtPlayer(s: PubgState, dmg: number, ev: StepEvents): void {
  const p = s.player;
  if (p.hp <= 0) return;
  p.hp -= dmg * VEST_REDUCE[clamp(p.vest, 0, 2)];
  p.hurtT = 0.3;
  p.healT = 0;
  ev.hurt = true;
}

function startReload(s: PubgState, ev: StepEvents): void {
  const p = s.player;
  const w = p.slots[p.slot];
  if (!w || p.reloadT > 0) return;
  const def = WEAPONS[w.id];
  if (p.ammo <= 0) {
    ev.noAmmo = true;
    return;
  }
  if (w.mag >= magCapacity(p, def)) return;
  p.reloadT = def.reload;
  p.reloadTotal = def.reload;
  p.healT = 0;
  ev.reloadStart = true;
}

function playerFire(s: PubgState, gw: WeaponInst, def: WeaponDef, rng: () => number, ev: StepEvents): void {
  const p = s.player;
  gw.mag--;
  const spread = spreadNow(p, def);
  for (let i = 0; i < def.pellets; i++) {
    const a = p.aim + (rng() * 2 - 1) * spread;
    s.bullets.push({
      id: s.nextId++, x: p.x, y: p.y, vx: Math.cos(a) * def.speed, vy: Math.sin(a) * def.speed,
      dmg: def.dmg, owner: 0, weapon: gw.id, dist: 0, maxDist: def.range,
    });
  }
  p.bloom = Math.min(def.bloomMax, p.bloom + recoilOf(p, def));
  p.fireCd = 60 / def.rpm;
  p.sinceShot = 0;
  p.flashT = 0.07;
  p.healT = 0;
  p.shots++;
  emitNoise(s, p.x, p.y, noiseRadius(p, def), 0, rng);
  ev.shot = true;
  ev.shotWeapon = gw.id;
}

function botFire(s: PubgState, b: Bot, def: WeaponDef, weapon: WeaponId, rng: () => number, ev: StepEvents): void {
  b.mag--;
  const spread = def.spread * 2.2 + 0.05;
  const a = b.aim + (rng() * 2 - 1) * spread;
  s.bullets.push({
    id: s.nextId++, x: b.x, y: b.y, vx: Math.cos(a) * def.speed, vy: Math.sin(a) * def.speed,
    dmg: def.dmg * 0.7, owner: b.id, weapon, dist: 0, maxDist: def.range,
  });
  b.fireCd = (60 / def.rpm) * (def.auto ? 1.2 : 1.7);
  emitNoise(s, b.x, b.y, def.noise * 0.8, b.id, rng);
  ev.botShot = true;
}

function applyPickup(s: PubgState, l: Loot, ev: StepEvents): void {
  const p = s.player;
  if (l.taken) return;
  l.taken = true;
  ev.pickup = l.kind;
  switch (l.kind) {
    case 'weapon': {
      const wid = l.weapon ?? 'pistol';
      const def = WEAPONS[wid];
      const inst: WeaponInst = { id: wid, mag: magCapacity(p, def) };
      if (!p.slots[0]) {
        p.slots[0] = inst;
        p.slot = 0;
      } else if (!p.slots[1]) {
        p.slots[1] = inst;
        p.slot = 1;
      } else {
        p.slots[p.slot] = inst;
      }
      p.reloadT = 0;
      ev.pickupLabel = def.name;
      break;
    }
    case 'ammo':
      p.ammo = Math.min(AMMO_MAX, p.ammo + (l.n ?? 24));
      ev.pickupLabel = `Ammo ×${l.n ?? 24}`;
      break;
    case 'med':
      p.meds = Math.min(MEDS_MAX, p.meds + 1);
      ev.pickupLabel = 'Medkit';
      break;
    case 'vest':
      p.vest = Math.min(2, p.vest + 1);
      ev.pickupLabel = p.vest === 1 ? 'Bulletproof Vest Lv 1' : 'Bulletproof Vest Lv 2';
      break;
    default:
      p.attach[l.kind] = true;
      ev.pickupLabel = ATTACH_DEFS[l.kind].name;
      break;
  }
}

// ---------- ammo update ----------
function stepBullets(s: PubgState, dt: number, rng: () => number, ev: StepEvents): void {
  const p = s.player;
  for (let i = s.bullets.length - 1; i >= 0; i--) {
    const b = s.bullets[i];
    const dx = b.vx * dt, dy = b.vy * dt;
    const nx = b.x + dx, ny = b.y + dy;
    let dead = false;
    for (const o of s.obstacles) {
      if (segRect(b.x, b.y, nx, ny, o)) {
        dead = true;
        ev.bulletWall = true;
        break;
      }
    }
    if (!dead && b.owner !== 0 && p.hp > 0) {
      if (segDist(b.x, b.y, nx, ny, p.x, p.y) <= PLAYER_R + 2) {
        hurtPlayer(s, b.dmg, ev);
        dead = true;
      }
    }
    if (!dead) {
      for (const bot of s.bots) {
        if (bot.dead || bot.id === b.owner) continue;
        if (segDist(b.x, b.y, nx, ny, bot.x, bot.y) > BOT_R + 2) continue;
        bot.hp -= b.dmg;
        bot.hitT = 0.18;
        if (b.owner === 0) {
          ev.hit = true;
          p.hits++;
        }
        if (bot.hp <= 0) {
          killBot(s, bot, b.owner === 0 ? 0 : b.owner, b.weapon, ev);
        } else {
          const ax = b.owner === 0 ? p.x : s.bots.find((o) => o.id === b.owner)?.x ?? bot.x;
          const ay = b.owner === 0 ? p.y : s.bots.find((o) => o.id === b.owner)?.y ?? bot.y;
          bot.targetId = b.owner === 0 ? 0 : b.owner;
          bot.heardX = ax;
          bot.heardY = ay;
          bot.alertT = 8;
          if (bot.state !== 'fight' && bot.state !== 'cover' && bot.state !== 'rotate') bot.state = bot.weapon ? 'fight' : 'loot';
          if (bot.hp < bot.maxHp * 0.45 && bot.meds > 0 && bot.state !== 'cover') tryCover(s, bot, ax, ay);
        }
        dead = true;
        break;
      }
    }
    if (dead) {
      s.bullets.splice(i, 1);
      continue;
    }
    b.x = nx;
    b.y = ny;
    b.dist += Math.hypot(dx, dy);
    if (b.dist >= b.maxDist || b.x < 0 || b.y < 0 || b.x > MAP || b.y > MAP) s.bullets.splice(i, 1);
  }
  void rng;
}

// ---------- Enemy AI ----------
function pickZonePoint(s: PubgState, rng: () => number): { x: number; y: number } {
  const z = s.zone;
  // Like points in the terrain, but must be within the current board
  for (let k = 0; k < 6; k++) {
    const t = TERRAIN[Math.floor(rng() * TERRAIN.length)];
    const x = clamp(t.x + 40 + rng() * Math.max(40, t.w - 80), 60, MAP - 60);
    const y = clamp(t.y + 40 + rng() * Math.max(40, t.h - 80), 60, MAP - 60);
    if (Math.hypot(x - z.cx, y - z.cy) < Math.max(80, z.r - 110)) return { x, y };
  }
  const a = rng() * Math.PI * 2;
  const d = Math.sqrt(rng()) * Math.max(40, z.r * 0.65);
  return { x: clamp(z.cx + Math.cos(a) * d, 60, MAP - 60), y: clamp(z.cy + Math.sin(a) * d, 60, MAP - 60) };
}

function botTarget(s: PubgState, b: Bot): { x: number; y: number } | null {
  if (b.targetId === 0) return s.player.hp > 0 ? { x: s.player.x, y: s.player.y } : null;
  if (b.targetId > 0) {
    const o = s.bots.find((x) => x.id === b.targetId);
    return o && !o.dead ? { x: o.x, y: o.y } : null;
  }
  return null;
}

function nearestLoot(s: PubgState, b: Bot, maxD: number, onlyWeapon: boolean): Loot | null {
  let best: Loot | null = null;
  let bd = maxD;
  for (const l of s.loot) {
    if (l.taken) continue;
    if (onlyWeapon && l.kind !== 'weapon') continue;
    if (l.kind === 'weapon' && b.weapon) {
      const cur = b.weapon ? WEAPONS[b.weapon].tier : 0;
      if ((l.weapon ? WEAPONS[l.weapon].tier : 1) <= cur) continue;
    }
    if (l.kind !== 'weapon' && l.kind !== 'ammo' && l.kind !== 'med') continue;
    const d = Math.hypot(l.x - b.x, l.y - b.y);
    if (d < bd) {
      bd = d;
      best = l;
    }
  }
  return best;
}

function botThink(s: PubgState, b: Bot, rng: () => number): void {
  const p = s.player;
  const z = s.zone;
  // Priority for survival: outside the bo, run to the center of the bo
  if (Math.hypot(b.x - z.cx, b.y - z.cy) > z.r - 80) {
    b.state = 'rotate';
    b.healT = 0;
    return;
  }
  if (b.state === 'rotate') {
    b.state = b.weapon ? 'roam' : 'loot';
    b.moveT = 0;
  }
  if (b.state === 'cover' && b.coverT > 0) return;
  if (b.state === 'cover') b.state = b.weapon ? 'fight' : 'loot';

  // vision: find the nearest enemy within sight and not obscured
  let bx = 0, by = 0, bid = -1, bd = 560;
  if (p.hp > 0) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    const vis = p.crouch ? 380 : 560;
    if (d < vis && lineClear(s.obstacles, b.x, b.y, p.x, p.y)) {
      bx = p.x; by = p.y; bid = 0; bd = d;
    }
  }
  for (const o of s.bots) {
    if (o.dead || o.id === b.id) continue;
    const d = Math.hypot(o.x - b.x, o.y - b.y);
    if (d < bd && lineClear(s.obstacles, b.x, b.y, o.x, o.y)) {
      bx = o.x; by = o.y; bid = o.id; bd = d;
    }
  }
  if (bid >= 0) {
    b.targetId = bid;
    b.heardX = bx;
    b.heardY = by;
    b.alertT = 5;
    if (b.weapon) {
      if (b.hp < b.maxHp * 0.4 && b.meds > 0 && rng() < 0.55) {
        if (tryCover(s, b, bx, by)) return;
      }
      b.state = 'fight';
    } else {
      b.state = 'loot';
    }
  } else if (b.state === 'fight') {
    b.state = b.alertT > 0 ? 'hunt' : b.weapon ? 'roam' : 'loot';
    b.targetId = -1;
  } else if (b.state === 'hunt' && b.alertT <= 0) {
    b.targetId = -1;
    b.state = b.weapon ? 'roam' : 'loot';
  }

  if (b.state === 'roam' || b.state === 'loot') {
    b.moveT -= 0.26;
    const arrived = Math.hypot(b.x - b.moveX, b.y - b.moveY) < 46;
    if (arrived || b.moveT <= 0) {
      const target = b.state === 'loot' ? nearestLoot(s, b, 900, !b.weapon) : null;
      if (target) {
        b.moveX = target.x;
        b.moveY = target.y;
      } else {
        const pt = pickZonePoint(s, rng);
        b.moveX = pt.x;
        b.moveY = pt.y;
        if (b.state === 'loot' && b.weapon) b.state = 'roam';
      }
      b.moveT = 7;
    }
  }
}

function moveBotToward(s: PubgState, b: Bot, tx: number, ty: number, speed: number, dt: number, stopDist = 0): void {
  const dx = tx - b.x, dy = ty - b.y;
  const d = Math.hypot(dx, dy);
  if (d <= stopDist || d < 0.001) return;
  const step = Math.min(speed * dt, d - stopDist);
  const ux = dx / d, uy = dy / d;
  const px = b.x, py = b.y;
  moveEnt(s, b, ux * step, uy * step, BOT_R);
  if (Math.hypot(b.x - px, b.y - py) < 0.4) {
    // slide along obstacles
    moveEnt(s, b, -uy * step * b.strafeDir, ux * step * b.strafeDir, BOT_R);
  }
}

function stepBots(s: PubgState, dt: number, rng: () => number, ev: StepEvents): void {
  const p = s.player;
  const z = s.zone;
  for (const b of s.bots) {
    if (b.dead) continue;
    if (b.hitT > 0) b.hitT -= dt;
    if (b.fireCd > 0) b.fireCd -= dt;
    if (b.alertT > 0) b.alertT -= dt;
    if (b.strafeT > 0) b.strafeT -= dt;
    if (b.reloadT > 0) {
      b.reloadT -= dt;
      if (b.reloadT <= 0 && b.weapon) {
        const def = WEAPONS[b.weapon];
        const need = Math.min(def.magSize - b.mag, b.ammo);
        b.mag += need;
        b.ammo -= need;
      }
    }
    b.thinkT -= dt;
    if (b.thinkT <= 0) {
      b.thinkT = 0.24 + rng() * 0.1;
      botThink(s, b, rng);
    }

    // Pick up nearby items
    for (const l of s.loot) {
      if (l.taken) continue;
      if (Math.hypot(l.x - b.x, l.y - b.y) > 44) continue;
      if (l.kind === 'weapon') {
        const tier = l.weapon ? WEAPONS[l.weapon].tier : 1;
        if (!b.weapon || tier > WEAPONS[b.weapon].tier) {
          b.weapon = l.weapon ?? 'pistol';
          const def = WEAPONS[b.weapon];
          b.mag = def.magSize;
          b.ammo = Math.max(b.ammo, 24);
          l.taken = true;
          b.reloadT = 0;
        }
      } else if (l.kind === 'ammo') {
        b.ammo = Math.min(120, b.ammo + (l.n ?? 24));
        l.taken = true;
      } else if (l.kind === 'med') {
        if (b.meds < 2) {
          b.meds++;
          l.taken = true;
        }
      }
    }

    switch (b.state) {
      case 'rotate': {
        moveBotToward(s, b, z.cx, z.cy, 238, dt, 0);
        break;
      }
      case 'hunt': {
        moveBotToward(s, b, b.heardX, b.heardY, 205, dt, 40);
        break;
      }
      case 'loot':
      case 'roam': {
        moveBotToward(s, b, b.moveX, b.moveY, 170, dt, 10);
        break;
      }
      case 'cover': {
        b.coverT -= dt;
        moveBotToward(s, b, b.coverX, b.coverY, 220, dt, 6);
        if (b.healT > 0) {
          b.healT -= dt;
          if (b.healT <= 0 && b.hp < b.maxHp && b.meds > 0) {
            b.hp = Math.min(b.maxHp, b.hp + 35);
            b.meds--;
          }
        } else if (b.meds > 0 && b.hp < b.maxHp * 0.7 && Math.hypot(b.x - b.coverX, b.y - b.coverY) < 26) {
          b.healT = 1.4;
        }
        if (b.coverT <= 0) {
          b.healT = 0;
          b.state = b.weapon ? 'fight' : 'loot';
          b.alertT = 5;
          b.moveT = 0;
        }
        break;
      }
      case 'fight': {
        const tgt = botTarget(s, b);
        if (!tgt || !b.weapon) {
          b.state = b.weapon ? 'roam' : 'loot';
          b.targetId = -1;
          break;
        }
        const def = WEAPONS[b.weapon];
        const dx = tgt.x - b.x, dy = tgt.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        // Rotate your sights gradually towards the target
        const want = Math.atan2(dy, dx);
        let da = want - b.aim;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        b.aim += clamp(da, -6 * dt, 6 * dt);
        // Keep an ideal distance + dodge sideways
        const pref = Math.min(def.range * 0.7, 430);
        const ux = dx / d, uy = dy / d;
        const side = b.strafeDir;
        if (b.strafeT <= 0) {
          b.strafeT = 0.9 + rng() * 1.1;
          if (rng() < 0.55) b.strafeDir = b.strafeDir === 1 ? -1 : 1;
        }
        let mx = 0, my = 0;
        if (d > pref) {
          mx += ux;
          my += uy;
        } else if (d < pref * 0.45) {
          mx -= ux;
          my -= uy;
        }
        mx += -uy * side * 0.8;
        my += ux * side * 0.8;
        const ml = Math.hypot(mx, my) || 1;
        moveEnt(s, b, (mx / ml) * 138 * dt, (my / ml) * 138 * dt, BOT_R);
        // shoot
        if (b.reloadT <= 0) {
          if (b.mag <= 0) {
            if (b.ammo > 0) b.reloadT = def.reload;
          } else if (b.fireCd <= 0 && d <= def.range * 0.95 && Math.abs(da) < 0.22) {
            botFire(s, b, def, b.weapon, rng, ev);
          }
        }
        break;
      }
    }
    // The ball overlaps the board
    if (Math.hypot(b.x - z.cx, b.y - z.cy) > z.r) {
      b.hp -= z.dps * dt;
      if (b.hp <= 0) killBot(s, b, null, null, ev);
    }
  }
  void p;
}

// ---------- bo ----------
function stepZone(s: PubgState, dt: number, rng: () => number, ev: StepEvents): void {
  const z = s.zone;
  z.t += dt;
  if (!z.done) {
    const ph = ZONE_PHASES[z.zi];
    if (!z.shrinking) {
      if (z.t >= ph.wait) {
        z.shrinking = true;
        z.t = 0;
        z.fx = z.cx;
        z.fy = z.cy;
        z.fr = z.r;
        z.tr = ph.r;
        const slack = Math.max(0, z.r - ph.r) * 0.82;
        const ang = rng() * Math.PI * 2;
        const dd = Math.sqrt(rng()) * slack;
        z.tx = clamp(z.cx + Math.cos(ang) * dd, ph.r, MAP - ph.r);
        z.ty = clamp(z.cy + Math.sin(ang) * dd, ph.r, MAP - ph.r);
        ev.zonePhase = true;
      }
    } else {
      const k = clamp(z.t / ph.shrink, 0, 1);
      z.cx = z.fx + (z.tx - z.fx) * k;
      z.cy = z.fy + (z.ty - z.fy) * k;
      z.r = z.fr + (z.tr - z.fr) * k;
      if (k >= 1) {
        z.cx = z.tx;
        z.cy = z.ty;
        z.r = z.tr;
        z.shrinking = false;
        z.t = 0;
        if (z.zi < ZONE_PHASES.length - 1) z.zi++;
        else z.done = true;
      }
    }
    z.dps = ZONE_PHASES[z.zi].dps;
  }
  const p = s.player;
  if (p.hp > 0 && Math.hypot(p.x - z.cx, p.y - z.cy) > z.r) {
    p.hp -= z.dps * dt;
    p.hurtT = Math.max(p.hurtT, 0.12);
  }
}

// ---------- main simulation step ----------
export function stepPubg(s: PubgState, dt: number, inp: StepIn, rng: () => number = Math.random): StepEvents {
  const ev = emptyEvents();
  if (s.phase !== 'play') return ev;
  s.t += dt;
  const p = s.player;

  if (p.fireCd > 0) p.fireCd -= dt;
  if (p.flashT > 0) p.flashT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  p.sinceShot += dt;
  if (p.sinceShot > 0.16 && p.bloom > 0) p.bloom = Math.max(0, p.bloom - 2.4 * dt);

  // ---------- movement + stamina ----------
  let mx = inp.dx, my = inp.dy;
  const ml = Math.hypot(mx, my);
  if (ml > 1) {
    mx /= ml;
    my /= ml;
  }
  const moving = ml > 0.05;
  p.crouch = !!inp.crouch;
  const wantSprint = !!inp.sprint && moving && !p.crouch && p.healT <= 0;
  p.sprinting = wantSprint && (p.sprinting ? p.stamina > 0 : p.stamina >= STAMINA_RESUME);
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
  let speed = PLAYER_SPEED * (p.sprinting ? SPRINT_MULT : 1) * (p.crouch ? CROUCH_MULT : 1);
  if (p.healT > 0) speed *= 0.55;
  if (moving) moveEnt(s, p, mx * speed * dt, my * speed * dt, PLAYER_R);
  if (Number.isFinite(inp.aim)) p.aim = inp.aim;

  // ---------- heal ----------
  if (inp.heal && p.meds > 0 && p.healT <= 0 && p.hp > 0 && p.hp < p.maxHp) {
    p.healT = HEAL_TIME;
    p.healTotal = HEAL_TIME;
    p.reloadT = 0;
    ev.healStart = true;
  }
  if (p.healT > 0) {
    if (inp.fire) {
      p.healT = 0;
    } else if (!ev.healStart) {
      p.healT -= dt;
      if (p.healT <= 0) {
        p.healT = 0;
        p.hp = Math.min(p.maxHp, p.hp + HEAL_AMOUNT);
        p.meds = Math.max(0, p.meds - 1);
        ev.healed = true;
      }
    }
  }

  // ---------- reload / change guns ----------
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadT <= 0) {
      p.reloadT = 0;
      const w = p.slots[p.slot];
      if (w) {
        const def = WEAPONS[w.id];
        const need = Math.min(magCapacity(p, def) - w.mag, p.ammo);
        w.mag += need;
        p.ammo -= need;
        ev.reloadDone = true;
      }
    }
  }
  if (inp.switchW && p.reloadT <= 0) {
    p.slot = p.slot === 0 ? 1 : 0;
    p.healT = 0;
    ev.switched = true;
  }
  if (inp.reload && p.reloadT <= 0) startReload(s, ev);

  // ---------- shoot ----------
  const holding = inp.fire;
  if (holding && p.healT <= 0 && p.reloadT <= 0) {
    const gw = p.slots[p.slot];
    if (!gw) {
      if (!p.firePrev) ev.emptyHand = true;
    } else {
      const def = WEAPONS[gw.id];
      const canPull = def.auto || !p.firePrev;
      if (canPull && p.fireCd <= 0) {
        if (gw.mag <= 0) {
          if (p.ammo > 0) startReload(s, ev);
          else if (!p.firePrev) ev.noAmmo = true;
        } else {
          playerFire(s, gw, def, rng, ev);
        }
      }
    }
  }
  p.firePrev = holding;

  // ---------- bullets / enemies / bullets ----------
  stepBullets(s, dt, rng, ev);
  stepBots(s, dt, rng, ev);
  stepZone(s, dt, rng, ev);

  // ---------- pick up items ----------
  for (const l of s.loot) {
    if (l.taken) continue;
    if (Math.hypot(l.x - p.x, l.y - p.y) > PICKUP_R) continue;
    applyPickup(s, l, ev);
    if (ev.pickup === 'weapon' || ev.pickup === 'ammo' || ev.pickup === 'med' || ev.pickup === 'vest') break;
  }

  // ---------- ping meter on minimap ----------
  for (let i = s.pings.length - 1; i >= 0; i--) {
    const pg = s.pings[i];
    pg.t += dt;
    if (pg.t >= pg.life) s.pings.splice(i, 1);
  }

  // ---------- end ----------
  const alive = aliveBots(s);
  if (p.hp <= 0 && s.phase === 'play') {
    p.hp = 0;
    s.phase = 'over';
    s.placement = alive + 1;
    ev.died = true;
  } else if (alive === 0 && s.phase === 'play') {
    s.phase = 'win';
    s.placement = 1;
    ev.won = true;
  }
  return ev;
}
