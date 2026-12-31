// Free Fire: Survival Island — pure logic: 16 players (you + 15 machines), parachute to choose landing point,
// Multi-level loot (guns, armor, helmets, potions, ice walls), character skills, bullet shields, miniature circles.

export const HALF = 1600;
export const FIGHTER_R = 20;
export const PLAYER_SPEED = 250;
export const BOT_SPEED = 190;
export const PLAYER_HP = 100;
export const BOT_HP = 80;
export const BOTS = 15;
export const PICK_R = 36;
export const MED_HEAL = 35;
export const WALL_TTL = 15;
export const WALL_SIZE = 84;

export interface Weapon {
  name: string;
  dmg: number;
  cd: number;
  speed: number;
  spread: number;
  range: number;
  pellets: number;
  color: string;
  pref: number;
}
export const WEAPONS: Weapon[] = [
  { name: 'Pistol', dmg: 14, cd: 0.34, speed: 1150, spread: 0.025, range: 820, pellets: 1, color: '#ffe27a', pref: 380 },
  { name: 'SMG', dmg: 9, cd: 0.115, speed: 1250, spread: 0.085, range: 760, pellets: 1, color: '#8fe6ff', pref: 300 },
  { name: 'Rifle', dmg: 28, cd: 0.56, speed: 1550, spread: 0.012, range: 1350, pellets: 1, color: '#ff9f7a', pref: 560 },
  { name: 'Shotgun', dmg: 10, cd: 0.85, speed: 1050, spread: 0.2, range: 520, pellets: 5, color: '#ffd166', pref: 190 },
];
/** gun tier name for UI (by weapon index) */ 
export const WEAPON_TIERS = ['Normal', 'Rare', 'Epic', 'Legendary'];

/** circle radius through each stage (start 1500 → end 40) */ 
export const ZONE_RADII = [1500, 920, 580, 330, 150, 40];
export const ZONE_WAIT = 15;
export const ZONE_SHRINK = 11;
export const ZONE_DPS0 = 4;
export const ZONE_DPS_STEP = 3.5;

/** Armor points according to level 1..3 */ 
export const ARMOR_POOL = [0, 60, 95, 140];
export function armorPool(tier: number): number {
  return ARMOR_POOL[clamp(Math.round(tier), 0, 3)];
}

export interface CharacterDef {
  id: 'alok' | 'kelly' | 'chrono';
  name: string;
  emoji: string;
  skill: string;
  desc: string;
  cd: number;
  color: string;
}
export const CHARACTERS: CharacterDef[] = [
  { id: 'alok', name: 'Alok', emoji: '🎧', skill: 'Heal Tune', desc: 'Heals 45 HP and runs faster for 4 seconds', cd: 22, color: '#7dffb2' },
  { id: 'kelly', name: 'Kelly', emoji: '👟', skill: 'Sprint', desc: '+60% run speed for 3.5 seconds', cd: 14, color: '#ffe27a' },
  { id: 'chrono', name: 'Chrono', emoji: '🛡️', skill: 'Time Shield', desc: 'Creates a 60-point shield that blocks attacks', cd: 26, color: '#8fe6ff' },
];

export interface Fighter {
  id: number;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  bot: boolean;
  angle: number;
  weapon: number;
  cool: number;
  hitFlash: number;
  kills: number;
  /** machine: time to select destination / select next destination */ 
  thinkT: number;
  tx: number;
  ty: number;
  strafe: number;
  strafeT: number;
  /** accuracy 0..1 (intentional miss) */ 
  acc: number;
  hue: string;
  speed: number;
  /** armor: absorbs 50% of bullet damage until it runs out */ 
  armor: number;
  armorMax: number;
  /** hat: each level reduces bullet damage by 12% (maximum 3 levels) */ 
  helmet: number;
  /** Skill shield: blocks damage before armor */ 
  shield: number;
  /** The number of ice walls still carried */ 
  walls: number;
  /** How long until the acceleration stops? */ 
  speedT: number;
  /** Remaining skill cooldown */ 
  skillCd: number;
  /** character index (0..2), -1 with machine */ 
  charId: number;
}
export interface Bullet {
  id: number;
  own: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
  color: string;
}
export type PickupKind = 'med' | 'gun' | 'armor' | 'helmet' | 'wall';
export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  t: number;
  /** gun: level 0..3 · armor/helmet: level 1..3 */ 
  tier?: number;
}
export interface Box { x: number; y: number; w: number; h: number; }
export interface Wall { id: number; x: number; y: number; w: number; h: number; t: number; own: number; }
export interface FeedLine { text: string; t: number; color: string; }
export interface Zone {
  r: number;
  stage: number;
  wait: number;
  shrink: number;
  shrinking: boolean;
  done: boolean;
}
export interface SurvivalState {
  /** 'drop': selecting landing point; 'play': playing */ 
  phase: 'drop' | 'play';
  /** landing point the player is aiming for (world coordinates) */ 
  dropX: number;
  dropY: number;
  fighters: Fighter[];
  bullets: Bullet[];
  pickups: Pickup[];
  /** house / stone wall shields bullets (does not block path) */ 
  obstacles: Box[];
  /** The ice wall placed by the player will disappear once it expires */ 
  walls: Wall[];
  zone: Zone;
  feed: FeedLine[];
  time: number;
  over: boolean;
  won: boolean;
  rank: number;
  kills: number;
  nextId: number;
  /** total number of bullets fired (for audio beat) */ 
  shots: number;
  playerHitsTaken: number;
}
export interface StepIn { mx: number; my: number; shoot: boolean; skill?: boolean; wall?: boolean; }
export interface StepEvents {
  playerShot: boolean;
  playerHit: boolean;
  playerHurt: boolean;
  playerKilled: boolean;
  picked: '' | PickupKind;
  phaseUp: boolean;
  zoneHit: boolean;
  died: boolean;
  won: boolean;
  skillUsed: boolean;
  wallUsed: boolean;
}

const BOT_NAMES = [
  'Grey Wolf', 'Cheetah', 'Shark', 'Vulture', 'Tiger', 'Viper', 'Mountain Bear', 'Eagle',
  'Rhino', 'Bull', 'Fire Fox', 'Hyena', 'Lion', 'Black Wolf', 'Blue Dragon',
];
const BOT_HUES = [
  '#ff7a59', '#ff5d8f', '#c77dff', '#ffb703', '#8ac926', '#4cc9f0', '#f72585', '#ff9f1c',
  '#e63946', '#a8dadc', '#b5838d', '#90be6d', '#f28482', '#9d4edd', '#2ec4b6',
];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function zoneDamage(stage: number): number {
  return ZONE_DPS0 + stage * ZONE_DPS_STEP;
}

/** Spread houses/stone walls in a certain direction, leaving the middle corridor for testing and fair fighting */ 
export function makeObstacles(rng: () => number): Box[] {
  const list: Box[] = [];
  let guard = 0;
  while (list.length < 18 && guard++ < 500) {
    const w = 70 + rng() * 110;
    const h = 60 + rng() * 100;
    const x = (rng() * 2 - 1) * (HALF - w - 50);
    const y = (rng() * 2 - 1) * (HALF - h - 50);
    if (Math.abs(y) < 150 && Math.abs(x) < 900) continue;
    if (x * x + y * y < 260 * 260) continue;
    if (list.some((r) => x < r.x + r.w + 70 && x + w + 70 > r.x && y < r.y + r.h + 70 && y + h + 70 > r.y)) continue;
    list.push({ x, y, w, h });
  }
  return list;
}

function makeFighter(id: number, name: string, bot: boolean, x: number, y: number, hue: string, speed: number): Fighter {
  return {
    id, name, x, y, hp: bot ? BOT_HP : PLAYER_HP, maxHp: bot ? BOT_HP : PLAYER_HP, alive: true, bot, angle: 0,
    weapon: 0, cool: 0, hitFlash: 0, kills: 0, thinkT: 0, tx: 0, ty: 0, strafe: 1, strafeT: 0, acc: 1, hue, speed,
    armor: 0, armorMax: 0, helmet: 0, shield: 0, walls: 0, speedT: 0, skillCd: 0, charId: bot ? -1 : 0,
  };
}

export function newGame(rng: () => number = Math.random): SurvivalState {
  const fighters: Fighter[] = [];
  const player = makeFighter(0, 'You', false, 0, 0, '#3df5ff', PLAYER_SPEED);
  fighters.push(player);
  for (let i = 0; i < BOTS; i++) {
    const a = (i / BOTS) * Math.PI * 2 + 0.4;
    const r = 620 + rng() * 520;
    const wpn = rng() < 0.45 ? 0 : rng() < 0.6 ? 1 : rng() < 0.7 ? 2 : 3;
    const f = makeFighter(i + 1, BOT_NAMES[i % BOT_NAMES.length], true, Math.cos(a) * r, Math.sin(a) * r, BOT_HUES[i % BOT_HUES.length], BOT_SPEED + rng() * 20);
    f.angle = a + Math.PI;
    f.weapon = wpn;
    f.cool = 0.8 + rng();
    f.thinkT = rng() * 0.4;
    f.tx = Math.cos(a) * r * 0.5;
    f.ty = Math.sin(a) * r * 0.5;
    f.strafe = rng() < 0.5 ? -1 : 1;
    f.strafeT = 1 + rng() * 2;
    f.acc = 0.5 + rng() * 0.34;
    fighters.push(f);
  }
  return {
    phase: 'play', dropX: 0, dropY: 0,
    fighters, bullets: [], pickups: [], obstacles: makeObstacles(rng), walls: [],
    zone: { r: ZONE_RADII[0], stage: 0, wait: ZONE_WAIT, shrink: ZONE_SHRINK, shrinking: false, done: false },
    feed: [], time: 0, over: false, won: false, rank: 0, kills: 0, nextId: 1, shots: 0, playerHitsTaken: 0,
  };
}

/** Entering the parachute phase: the player chooses a landing point and calls landAt */ 
export function beginDrop(s: SurvivalState): void {
  s.phase = 'drop';
  s.dropX = 0;
  s.dropY = 0;
  s.pickups.length = 0;
  s.bullets.length = 0;
}

/** Scatter loot all over the island: medicine, 4-tier gun, armor, helmet, ice wall, and 2 items next to each house */ 
export function spawnLoot(s: SurvivalState, rng: () => number, count = 46): void {
  for (let i = 0; i < count; i++) {
    const r = rng();
    let kind: PickupKind;
    let tier = 1;
    if (r < 0.24) kind = 'med';
    else if (r < 0.58) {
      kind = 'gun';
      const t = rng();
      tier = t < 0.3 ? 0 : t < 0.62 ? 1 : t < 0.88 ? 2 : 3;
    } else if (r < 0.7) {
      kind = 'armor';
      tier = rng() < 0.55 ? 1 : rng() < 0.72 ? 2 : 3;
    } else if (r < 0.82) {
      kind = 'helmet';
      tier = rng() < 0.55 ? 1 : rng() < 0.8 ? 2 : 3;
    } else if (r < 0.92) kind = 'wall';
    else {
      kind = 'gun';
      tier = rng() < 0.5 ? 2 : 3;
    }
    const x = (rng() * 2 - 1) * (HALF - 90);
    const y = (rng() * 2 - 1) * (HALF - 90);
    s.pickups.push({ id: s.nextId++, kind, x, y, t: 0, tier });
  }
  for (const o of s.obstacles) {
    for (let k = 0; k < 2; k++) {
      const r = rng();
      const kind: PickupKind = r < 0.38 ? 'gun' : r < 0.62 ? 'med' : r < 0.78 ? 'armor' : r < 0.92 ? 'helmet' : 'wall';
      const tier = kind === 'gun' ? Math.floor(rng() * 4) : kind === 'armor' || kind === 'helmet' ? 1 + Math.floor(rng() * 2) : 1;
      s.pickups.push({
        id: s.nextId++, kind, t: 0, tier,
        x: clamp(o.x + o.w + 26, -HALF + 20, HALF - 20),
        y: clamp(o.y + rng() * o.h, -HALF + 20, HALF - 20),
      });
    }
  }
}

/** Land at (x, y): place players, spread machines across the island, spread loot, start battle */ 
export function landAt(s: SurvivalState, x: number, y: number, rng: () => number = Math.random): void {
  if (s.phase !== 'drop') return;
  const p = s.fighters[0];
  p.x = clamp(x, -HALF + 60, HALF - 60);
  p.y = clamp(y, -HALF + 60, HALF - 60);
  for (const f of s.fighters) {
    if (!f.bot) continue;
    let fx = f.x, fy = f.y;
    for (let tries = 0; tries < 30; tries++) {
      const a = rng() * Math.PI * 2;
      const rr = 280 + Math.sqrt(rng()) * (HALF * 0.82 - 280);
      fx = clamp(Math.cos(a) * rr, -HALF + 40, HALF - 40);
      fy = clamp(Math.sin(a) * rr, -HALF + 40, HALF - 40);
      if (Math.hypot(fx - p.x, fy - p.y) > 340) break;
    }
    f.x = fx;
    f.y = fy;
  }
  spawnLoot(s, rng);
  s.phase = 'play';
}

export function aliveCount(s: SurvivalState): number {
  let n = 0;
  for (const f of s.fighters) if (f.alive) n++;
  return n;
}

export function nearestEnemy(s: SurvivalState, me: Fighter, range: number): Fighter | null {
  let best: Fighter | null = null;
  let bd = range * range;
  for (const f of s.fighters) {
    if (!f.alive || f.id === me.id) continue;
    const d = (f.x - me.x) ** 2 + (f.y - me.y) ** 2;
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best;
}

/** firing angle from (x1,y1) to (x2,y2) */ 
export function aimAngle(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
}

/** Is this item useful to the player (the machine is used to decide whether to pick it up) */ 
export function useful(f: Fighter, p: Pickup): boolean {
  switch (p.kind) {
    case 'med': return f.hp < f.maxHp * 0.9;
    case 'gun': return clamp(p.tier ?? f.weapon + 1, 0, WEAPONS.length - 1) > f.weapon;
    case 'armor': return armorPool(p.tier ?? 1) > f.armorMax;
    case 'helmet': return clamp(p.tier ?? 1, 0, 3) > f.helmet;
    case 'wall': return f.walls < 3;
  }
}

/** pick up an item; Returns the type of item picked up */ 
export function applyPickup(f: Fighter, p: Pickup): PickupKind {
  switch (p.kind) {
    case 'med':
      f.hp = Math.min(f.maxHp, f.hp + MED_HEAL);
      break;
    case 'gun': {
      const tier = clamp(p.tier ?? f.weapon + 1, 0, WEAPONS.length - 1);
      if (tier > f.weapon) f.weapon = tier;
      break;
    }
    case 'armor': {
      const pool = armorPool(p.tier ?? 1);
      if (pool > f.armorMax) {
        f.armorMax = pool;
        f.armor = pool;
      }
      break;
    }
    case 'helmet':
      f.helmet = Math.max(f.helmet, clamp(p.tier ?? 1, 0, 3));
      break;
    case 'wall':
      f.walls = Math.min(3, f.walls + 1);
      break;
  }
  return p.kind;
}

function spawnBullets(s: SurvivalState, f: Fighter, angle: number, spreadMult: number, rng: () => number): void {
  const w = WEAPONS[f.weapon];
  for (let i = 0; i < w.pellets; i++) {
    const a = angle + (rng() - 0.5) * 2 * w.spread * spreadMult;
    s.bullets.push({
      id: s.nextId++, own: f.id, x: f.x + Math.cos(angle) * (FIGHTER_R + 6), y: f.y + Math.sin(angle) * (FIGHTER_R + 6),
      vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: w.dmg, life: w.range / w.speed, color: w.color,
    });
  }
  s.shots++;
  f.cool = w.cd;
}

function dropLoot(s: SurvivalState, f: Fighter, rng: () => number): void {
  const r = rng();
  const ox = (rng() - 0.5) * 24, oy = (rng() - 0.5) * 24;
  const id = s.nextId++;
  if (r < 0.42) s.pickups.push({ id, kind: 'med', x: f.x + ox, y: f.y + oy, t: 0 });
  else if (r < 0.64) s.pickups.push({ id, kind: 'gun', tier: Math.floor(rng() * 4), x: f.x + ox, y: f.y + oy, t: 0 });
  else if (r < 0.78) s.pickups.push({ id, kind: 'armor', tier: rng() < 0.6 ? 1 : 2, x: f.x + ox, y: f.y + oy, t: 0 });
  else if (r < 0.88) s.pickups.push({ id, kind: 'helmet', tier: rng() < 0.6 ? 1 : 2, x: f.x + ox, y: f.y + oy, t: 0 });
  else if (r < 0.96) s.pickups.push({ id, kind: 'wall', x: f.x + ox, y: f.y + oy, t: 0 });
}

function killFighter(s: SurvivalState, f: Fighter, killer: Fighter | null, rng: () => number, reason: 'shot' | 'zone'): void {
  if (!f.alive) return;
  f.alive = false;
  f.hp = 0;
  if (killer && killer.id !== f.id) killer.kills++;
  if (killer && killer.id === 0) s.kills++;
  const text = reason === 'zone' ? `☠️ Zone consumed ${f.name}` : killer ? `${killer.id === 0 ? 'You' : killer.name} kills ${f.name}` : `${f.name} deaths`;
  s.feed.unshift({ text, t: 4, color: f.id === 0 ? '#ff8fa3' : killer?.id === 0 ? '#7dffb2' : '#ffd6a8' });
  if (s.feed.length > 5) s.feed.length = 5;
  if (reason === 'shot') dropLoot(s, f, rng);
}

/** the circle takes a small step forward; Returns true if the phase has just changed. */ 
export function advanceZone(z: Zone, dt: number): boolean {
  if (z.done) return false;
  if (!z.shrinking) {
    z.wait -= dt;
    if (z.wait <= 0) {
      z.shrinking = true;
      z.shrink = ZONE_SHRINK;
    }
    return false;
  }
  z.shrink -= dt;
  const from = ZONE_RADII[z.stage];
  const to = ZONE_RADII[Math.min(ZONE_RADII.length - 1, z.stage + 1)];
  const k = clamp(1 - z.shrink / ZONE_SHRINK, 0, 1);
  z.r = from + (to - from) * k;
  if (z.shrink <= 0) {
    z.r = to;
    z.stage++;
    z.shrinking = false;
    z.wait = ZONE_WAIT;
    if (z.stage >= ZONE_RADII.length - 1) {
      z.done = true;
      z.r = ZONE_RADII[ZONE_RADII.length - 1];
    }
    return true;
  }
  return false;
}

/** Player f is hit: shield → armor → helmet → health; Returns true if all health is gone */ 
function hitByBullet(s: SurvivalState, f: Fighter, dmg: number, ev: StepEvents): boolean {
  let d = dmg;
  if (f.shield > 0) {
    const ab = Math.min(f.shield, d);
    f.shield -= ab;
    d -= ab;
  }
  if (d > 0 && f.armor > 0) {
    const ab = Math.min(f.armor, d * 0.5);
    f.armor -= ab;
    d -= ab;
  }
  if (d > 0 && f.helmet > 0) d *= Math.max(0.5, 1 - f.helmet * 0.12);
  f.hp -= d;
  f.hitFlash = 0.18;
  if (f.id === 0 && d > 0.5) {
    ev.playerHurt = true;
    s.playerHitsTaken += 1;
  }
  return f.hp <= 0;
}

function boxHit(b: Box, x: number, y: number, pad: number): boolean {
  return x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
}

function blocked(s: SurvivalState, x: number, y: number): boolean {
  for (const o of s.obstacles) if (boxHit(o, x, y, 2)) return true;
  for (const w of s.walls) if (boxHit(w, x, y, 2)) return true;
  return false;
}

/** one step simulation; `dt` seconds. */ 
export function stepGame(s: SurvivalState, dt: number, inp: StepIn, rng: () => number = Math.random): StepEvents {
  const ev: StepEvents = {
    playerShot: false, playerHit: false, playerHurt: false, playerKilled: false, picked: '', phaseUp: false,
    zoneHit: false, died: false, won: false, skillUsed: false, wallUsed: false,
  };
  if (s.over || s.phase !== 'play') return ev;
  s.time += dt;
  const z = s.zone;
  if (advanceZone(z, dt)) ev.phaseUp = true;

  const player = s.fighters[0];
  const zr2 = z.r * z.r;

  // ---------- player: skills, ice wall, moves ----------
  if (player.alive) {
    if (player.skillCd > 0) player.skillCd = Math.max(0, player.skillCd - dt);
    if (inp.skill && player.skillCd <= 0) {
      const ch = CHARACTERS[clamp(player.charId, 0, CHARACTERS.length - 1)];
      if (ch.id === 'alok') {
        player.hp = Math.min(player.maxHp, player.hp + 45);
        player.speedT = Math.max(player.speedT, 4);
      } else if (ch.id === 'kelly') {
        player.speedT = Math.max(player.speedT, 3.5);
      } else {
        player.shield = Math.max(player.shield, 60);
      }
      player.skillCd = ch.cd;
      ev.skillUsed = true;
    }
    // The ice wall is placed behind your back in the direction of aim to not block your own bullets
    if (inp.wall && player.walls > 0) {
      const wx = clamp(player.x - Math.cos(player.angle) * 76 - WALL_SIZE / 2, -HALF, HALF - WALL_SIZE);
      const wy = clamp(player.y - Math.sin(player.angle) * 76 - WALL_SIZE / 2, -HALF, HALF - WALL_SIZE);
      s.walls.push({ id: s.nextId++, x: wx, y: wy, w: WALL_SIZE, h: WALL_SIZE, t: WALL_TTL, own: player.id });
      player.walls--;
      ev.wallUsed = true;
    }
    const len = Math.hypot(inp.mx, inp.my);
    if (len > 0.05) {
      const k = Math.min(1, len);
      const boost = player.speedT > 0 ? (CHARACTERS[clamp(player.charId, 0, 2)].id === 'kelly' ? 1.6 : 1.25) : 1;
      player.x = clamp(player.x + (inp.mx / len) * k * player.speed * boost * dt, -HALF, HALF);
      player.y = clamp(player.y + (inp.my / len) * k * player.speed * boost * dt, -HALF, HALF);
    }
    if (player.speedT > 0) player.speedT = Math.max(0, player.speedT - dt);
    // Automatically aim at the nearest target within range
    const w = WEAPONS[player.weapon];
    const target = nearestEnemy(s, player, w.range);
    if (target) player.angle = aimAngle(player.x, player.y, target.x, target.y);
    if (inp.shoot && player.cool <= 0 && target) {
      spawnBullets(s, player, player.angle, 1, rng);
      ev.playerShot = true;
    }
  }

  // ---------- machine: pick up items, move + aim + shoot ----------
  for (const f of s.fighters) {
    if (!f.alive || !f.bot) continue;
    const w = WEAPONS[f.weapon];
    const target = nearestEnemy(s, f, 620);
    const dxc = -f.x, dyc = -f.y;
    const distC = Math.hypot(dxc, dyc);
    f.thinkT -= dt;
    f.strafeT -= dt;
    if (f.strafeT <= 0) {
      f.strafe = -f.strafe;
      f.strafeT = 1.2 + rng() * 2;
    }
    const outside = distC > z.r * 0.86 && distC > 1;
    // Find the nearest useful item
    let want: Pickup | null = null;
    let wantD2 = Infinity;
    if (!outside) {
      for (const p of s.pickups) {
        if (!useful(f, p)) continue;
        const d2 = (p.x - f.x) ** 2 + (p.y - f.y) ** 2;
        if (d2 < 400 * 400 && d2 < wantD2) {
          wantD2 = d2;
          want = p;
        }
      }
    }
    const targetD2 = target ? (target.x - f.x) ** 2 + (target.y - f.y) ** 2 : Infinity;
    const lowHp = f.hp < f.maxHp * 0.5;
    if (outside) {
      f.tx = dxc / distC;
      f.ty = dyc / distC;
      f.thinkT = 0.2;
    } else if (want && (!target || lowHp || wantD2 < targetD2 * 0.5)) {
      const dx = want.x - f.x, dy = want.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      f.tx = dx / d;
      f.ty = dy / d;
    } else if (target) {
      const dx = target.x - f.x, dy = target.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const pref = w.pref;
      if (d > pref * 1.15) {
        f.tx = dx / d;
        f.ty = dy / d;
      } else if (d < pref * 0.55) {
        f.tx = -dx / d;
        f.ty = -dy / d;
      } else {
        // Move sideways to avoid attacks
        f.tx = (-dy / d) * f.strafe;
        f.ty = (dx / d) * f.strafe;
      }
    } else {
      if (f.thinkT <= 0 || Math.hypot((f.tx) - f.x, (f.ty) - f.y) < 40) {
        // Select random points within the circle
        const a = rng() * Math.PI * 2;
        const rr = Math.sqrt(rng()) * Math.max(60, z.r * 0.75);
        f.tx = Math.cos(a) * rr;
        f.ty = Math.sin(a) * rr;
        f.thinkT = 2 + rng() * 2.5;
      }
      const dx = f.tx - f.x, dy = f.ty - f.y;
      const d = Math.hypot(dx, dy) || 1;
      f.tx = dx / d;
      f.ty = dy / d;
    }
    f.x = clamp(f.x + f.tx * f.speed * dt, -HALF, HALF);
    f.y = clamp(f.y + f.ty * f.speed * dt, -HALF, HALF);
    if (f.thinkT <= 0) f.thinkT = 2;
    // aim + shoot
    if (target) {
      f.angle = aimAngle(f.x, f.y, target.x, target.y);
      f.cool -= dt;
      if (f.cool <= 0) {
        const d = Math.hypot(target.x - f.x, target.y - f.y);
        const maxR = Math.min(w.range, target.id === 0 ? 640 : 520);
        if (d <= maxR) {
          const acc = target.id === 0 ? f.acc : f.acc * 0.72;
          const err = rng() < 1 - acc ? (rng() - 0.5) * 0.5 : 0;
          spawnBullets(s, f, f.angle + err, 1, rng);
        }
      }
    }
    // pick up things
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const p = s.pickups[i];
      const dx = p.x - f.x, dy = p.y - f.y;
      if (dx * dx + dy * dy <= (PICK_R + FIGHTER_R) ** 2) {
        applyPickup(f, p);
        s.pickups.splice(i, 1);
      }
    }
  }

  // ---------- ice wall expires ----------
  for (let i = s.walls.length - 1; i >= 0; i--) {
    s.walls[i].t -= dt;
    if (s.walls[i].t <= 0) s.walls.splice(i, 1);
  }

  // ---------- bullets ----------
  for (let i = s.bullets.length - 1; i >= 0; i--) {
    const b = s.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let dead = b.life <= 0 || Math.abs(b.x) > HALF + 80 || Math.abs(b.y) > HALF + 80;
    if (!dead && blocked(s, b.x, b.y)) dead = true;
    if (!dead) {
      for (const f of s.fighters) {
        if (!f.alive || f.id === b.own) continue;
        const dx = f.x - b.x, dy = f.y - b.y;
        if (dx * dx + dy * dy <= FIGHTER_R * FIGHTER_R) {
          const lethal = hitByBullet(s, f, b.dmg, ev);
          if (f.id !== 0 && b.own === 0 && !lethal) ev.playerHit = true;
          if (lethal) {
            const killer = s.fighters.find((k) => k.id === b.own) ?? null;
            const wasBot = f.bot;
            killFighter(s, f, killer, rng, 'shot');
            if (f.id === 0) ev.died = true;
            else if (b.own === 0 && wasBot) ev.playerKilled = true;
          }
          dead = true;
          break;
        }
      }
    }
    if (dead) s.bullets.splice(i, 1);
  }

  // ---------- circle deals damage (ignores armor and shields) ----------
  for (const f of s.fighters) {
    if (!f.alive) continue;
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    const d2 = f.x * f.x + f.y * f.y;
    if (d2 > zr2) {
      f.hp -= zoneDamage(z.stage) * dt;
      if (f.id === 0) ev.zoneHit = true;
      if (f.hp <= 0) {
        killFighter(s, f, null, rng, 'zone');
        if (f.id === 0) ev.died = true;
      }
    }
  }

  // ---------- player picks up items ----------
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i];
    p.t += dt;
    if (!player.alive) continue;
    const dx = p.x - player.x, dy = p.y - player.y;
    if (dx * dx + dy * dy <= (PICK_R + FIGHTER_R) ** 2) {
      ev.picked = applyPickup(player, p);
      s.pickups.splice(i, 1);
    }
  }
  // player cooldown (expended when shot)
  if (player.alive && player.cool > 0) player.cool -= dt;

  // ---------- event flow ----------
  for (let i = s.feed.length - 1; i >= 0; i--) {
    s.feed[i].t -= dt;
    if (s.feed[i].t <= 0) s.feed.splice(i, 1);
  }

  // ---------- end ----------
  const alive = aliveCount(s);
  if (!player.alive) {
    s.over = true;
    s.rank = alive + 1;
    s.won = false;
  } else if (alive === 1) {
    s.over = true;
    s.rank = 1;
    s.won = true;
    ev.won = true;
  }
  return ev;
}

export function rankLabel(rank: number): string {
  if (rank === 1) return 'Island champion!';
  if (rank <= 3) return 'Reach top 3';
  if (rank <= 5) return 'Battle-Hardened';
  if (rank <= 10) return 'Sharp Shooter';
  return 'Rookie';
}

export function rankStars(rank: number): number {
  if (rank === 1) return 3;
  if (rank <= 3) return 2;
  if (rank <= 5) return 1;
  return 0;
}
