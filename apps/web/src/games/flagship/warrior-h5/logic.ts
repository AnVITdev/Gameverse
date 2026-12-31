// Ultimate Warrior H5 — pure logic: side-view RPG action, 3-hit combo, i-frame dash,
// Rage + ultimate skills, 6 enemy waves (2 bosses have their own patterns), item drops, upgrades, save progress.

export const ARENA_L = 90;
export const ARENA_R = 1190;
export const GROUND_Y = 560;
export const PLAYER_MAXHP = 120;
export const PLAYER_ATK = 22;
export const PLAYER_SPEED = 300;
export const DASH_SPEED = 950;
export const DASH_TIME = 0.16;
export const DASH_CD = 0.85;
export const DASH_IFRAME = 0.32;
export const JUMP_V = 620;
export const GRAVITY = 1900;
export const ULT_RADIUS = 320;
export const ULT_TIME = 0.5;
export const ULT_MULT = 3.4;
export const RAGE_MAX = 100;
export const RAGE_ON_HIT = 7;
export const RAGE_ON_KILL = 10;
export const COMBO_MULT = [1, 1.2, 1.9];
export const SWING_TIME = [0.2, 0.2, 0.32];
export const SWING_HIT_AT = 0.05;
export const COMBO_WINDOW = 0.42;
export const HITSTOP_HEAVY = 0.08;
export const WAVE_CLEAR_HEAL = 0.15;
export const WAVE_CLEAR_GOLD = 20;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export type EnemyKind = 'grunt' | 'archer' | 'brute' | 'boss';
export type EnemyAction = 'melee' | 'shoot' | 'slam' | 'charge' | 'summon';
export type EnemyState = 'spawn' | 'chase' | 'windup' | 'recover' | 'charge' | 'stagger';
export type DropKind = 'gold' | 'heal' | 'rage';
export type UpgradeId = 'atk' | 'hp' | 'heal';

export interface EnemyDef {
  hp: number;
  dmg: number;
  speed: number;
  reach: number;
  windup: number;
  recover: number;
  name: string;
  gold: number;
}
export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  grunt: { hp: 48, dmg: 10, speed: 135, reach: 84, windup: 0.45, recover: 0.55, name: 'Road Bandit', gold: 12 },
  archer: { hp: 36, dmg: 12, speed: 125, reach: 520, windup: 0.5, recover: 0.5, name: 'Archer', gold: 14 },
  brute: { hp: 120, dmg: 20, speed: 100, reach: 100, windup: 0.7, recover: 0.8, name: 'Bandit Captain', gold: 26 },
  boss: { hp: 420, dmg: 22, speed: 140, reach: 210, windup: 0.7, recover: 0.9, name: 'Bandit Leader', gold: 70 },
};

export interface Spawn { kind: EnemyKind; t: number; hp?: number; dmg?: number; speed?: number; name?: string; }
export interface WaveDef { name: string; spawns: Spawn[]; }
export const WAVES: WaveDef[] = [
  { name: 'Road Bandits', spawns: [{ kind: 'grunt', t: 0.3 }, { kind: 'grunt', t: 1.2 }, { kind: 'grunt', t: 2.1 }] },
  { name: 'Ambush Archers', spawns: [{ kind: 'grunt', t: 0.3 }, { kind: 'archer', t: 1.5 }, { kind: 'grunt', t: 2.6 }, { kind: 'archer', t: 4.0 }] },
  { name: 'Bandit Leader', spawns: [{ kind: 'grunt', t: 0.3 }, { kind: 'grunt', t: 1.8 }, { kind: 'boss', t: 3.2 }] },
  { name: 'Stone Beasts', spawns: [{ kind: 'grunt', t: 0.3 }, { kind: 'grunt', t: 1.1 }, { kind: 'grunt', t: 2.0 }, { kind: 'brute', t: 3.0 }, { kind: 'archer', t: 4.2 }] },
  { name: 'Shadow Guards', spawns: [{ kind: 'archer', t: 0.3 }, { kind: 'brute', t: 1.4 }, { kind: 'grunt', t: 2.4 }, { kind: 'archer', t: 3.6 }, { kind: 'grunt', t: 4.8 }, { kind: 'brute', t: 6.0 }] },
  { name: 'Dark Demon King', spawns: [{ kind: 'grunt', t: 0.3 }, { kind: 'brute', t: 2.0 }, { kind: 'boss', t: 3.6, hp: 760, dmg: 28, speed: 165, name: 'Dark Demon King' }] },
];

export const UPGRADES: { id: UpgradeId; name: string; icon: string; desc: string; baseCost: number }[] = [
  { id: 'atk', name: 'Forge Sword', icon: '⚔️', desc: '+6 damage per hit', baseCost: 50 },
  { id: 'hp', name: 'Harden Armor', icon: '🛡️', desc: '+30 max HP and full heal', baseCost: 40 },
  { id: 'heal', name: 'Potion', icon: '🧪', desc: 'Instantly heal 50% of max HP', baseCost: 25 },
];

const RANK_NAMES = ['', 'Rookie', 'Warrior', 'Warrior', 'Hero', 'Legendary', 'Mythic', 'Immortal', 'Celestial Emperor'];
export function rankName(rank: number): string {
  return RANK_NAMES[clamp(Math.round(rank), 1, 8)] ?? 'Rookie';
}

export interface Player {
  x: number;
  /** height off the ground (0 = standing on the ground) */ 
  y: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  rage: number;
  /** current combo step 0..2 */ 
  combo: number;
  comboNext: number;
  atkCd: number;
  /** remaining time of the sword swing */ 
  swingT: number;
  swingT0: number;
  swingDone: boolean;
  swingHit: number[];
  dashT: number;
  dashCd: number;
  iframeT: number;
  hurtT: number;
  ultT: number;
  gold: number;
  up: { atk: number; hp: number };
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  boss: boolean;
  name: string;
  x: number;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  reach: number;
  facing: 1 | -1;
  state: EnemyState;
  t: number;
  atkCd: number;
  hitFlash: number;
  windup: number;
  recover: number;
  gold: number;
  pattern: number;
  action: EnemyAction;
  chargeLeft: number;
  chargeHit: boolean;
  summoned: boolean;
  enraged: boolean;
  dead: boolean;
}

export interface Proj { id: number; x: number; vx: number; dmg: number; t: number; }
export interface Drop { id: number; kind: DropKind; x: number; value: number; t: number; }

export interface WarriorState {
  phase: 'fight' | 'rest' | 'over' | 'win';
  wave: number;
  wavesCleared: number;
  rank: number;
  t: number;
  waveT: number;
  player: Player;
  enemies: Enemy[];
  projectiles: Proj[];
  drops: Drop[];
  spawnQ: Spawn[];
  kills: number;
  hitStop: number;
  shake: number;
  nextId: number;
  /** number of blows swung (for audio beat) */ 
  swings: number;
}

export interface StepIn { left: boolean; right: boolean; jump: boolean; atk: boolean; dash: boolean; ult: boolean; }
export interface StepEvents {
  attack: boolean;
  attackStep: number;
  jumped: boolean;
  hit: boolean;
  heavyHit: boolean;
  killed: boolean;
  hurt: boolean;
  died: boolean;
  dashed: boolean;
  ult: boolean;
  pickup: '' | DropKind;
  gold: number;
  waveCleared: boolean;
  bossSpawn: boolean;
  enemyShot: boolean;
  blocked: boolean;
}

export interface RunSnap {
  wave: number;
  gold: number;
  up: { atk: number; hp: number };
  hp: number;
  kills: number;
  wavesCleared: number;
}

function emptyEvents(): StepEvents {
  return {
    attack: false, attackStep: -1, jumped: false, hit: false, heavyHit: false, killed: false, hurt: false, died: false,
    dashed: false, ult: false, pickup: '', gold: 0, waveCleared: false, bossSpawn: false, enemyShot: false, blocked: false,
  };
}

export function newRun(rng: () => number = Math.random): WarriorState {
  const player: Player = {
    x: 420, y: 0, vy: 0, facing: 1, hp: PLAYER_MAXHP, maxHp: PLAYER_MAXHP, atk: PLAYER_ATK, speed: PLAYER_SPEED, rage: 0,
    combo: 0, comboNext: 0, atkCd: 0, swingT: 0, swingT0: 0, swingDone: false, swingHit: [], dashT: 0, dashCd: 0,
    iframeT: 0, hurtT: 0, ultT: 0, gold: 0, up: { atk: 0, hp: 0 },
  };
  const s: WarriorState = {
    phase: 'fight', wave: 1, wavesCleared: 0, rank: 1, t: 0, waveT: 0, player, enemies: [], projectiles: [], drops: [],
    spawnQ: [], kills: 0, hitStop: 0, shake: 0, nextId: 1, swings: 0,
  };
  recalc(s);
  startWave(s, rng);
  return s;
}

/** Recalculate warrior level and player stats according to upgrades + number of rounds passed */ 
export function recalc(s: WarriorState): void {
  const p = s.player;
  s.rank = clamp(1 + Math.floor((s.wavesCleared + p.up.atk + p.up.hp) / 4), 1, 8);
  p.maxHp = PLAYER_MAXHP + p.up.hp * 30;
  p.atk = Math.round((PLAYER_ATK + p.up.atk * 6) * (1 + 0.08 * (s.rank - 1)));
  p.hp = Math.min(p.hp, p.maxHp);
}

export function startWave(s: WarriorState, _rng: () => number = Math.random): void {
  s.phase = 'fight';
  s.waveT = 0;
  s.enemies = [];
  s.projectiles = [];
  s.drops = [];
  s.spawnQ = WAVES[clamp(s.wave, 1, WAVES.length) - 1].spawns.map((sp) => ({ ...sp })).sort((a, b) => a.t - b.t);
}

export function nextWave(s: WarriorState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'rest' || s.wave >= WAVES.length) return false;
  s.wave++;
  startWave(s, rng);
  return true;
}

export function createEnemy(s: WarriorState, sp: Spawn, rng: () => number = Math.random): Enemy {
  const def = ENEMY_DEFS[sp.kind];
  const hpMul = 1 + (s.wave - 1) * 0.07;
  const dmgMul = 1 + (s.wave - 1) * 0.05;
  const hp = Math.round((sp.hp ?? def.hp) * (sp.hp !== undefined ? 1 : hpMul));
  const dmg = Math.round((sp.dmg ?? def.dmg) * (sp.dmg !== undefined ? 1 : dmgMul));
  const p = s.player;
  const leftSide = p.x > (ARENA_L + ARENA_R) / 2;
  const x = leftSide ? ARENA_L + 30 : ARENA_R - 30;
  return {
    id: s.nextId++, kind: sp.kind, boss: sp.kind === 'boss', name: sp.name ?? def.name, x, hp, maxHp: hp, dmg,
    speed: sp.speed ?? def.speed, reach: def.reach, facing: x < p.x ? 1 : -1, state: 'spawn', t: 0.55,
    atkCd: 0.6 + rng() * 0.6, hitFlash: 0, windup: def.windup, recover: def.recover, gold: def.gold, pattern: 0,
    action: 'melee', chargeLeft: 0, chargeHit: false, summoned: false, enraged: false, dead: false,
  };
}

export function upgradeCost(s: WarriorState, id: UpgradeId): number {
  const p = s.player;
  if (id === 'atk') return 50 * (p.up.atk + 1);
  if (id === 'hp') return 40 * (p.up.hp + 1);
  return 25 + s.wave * 3;
}

export function buyUpgrade(s: WarriorState, id: UpgradeId): boolean {
  if (s.phase !== 'rest') return false;
  const cost = upgradeCost(s, id);
  const p = s.player;
  if (p.gold < cost) return false;
  p.gold -= cost;
  if (id === 'atk') p.up.atk++;
  else if (id === 'hp') {
    p.up.hp++;
    recalc(s);
    p.hp = p.maxHp;
    return true;
  } else {
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5));
    return true;
  }
  recalc(s);
  return true;
}

export function snapshotRun(s: WarriorState): RunSnap {
  return {
    wave: Math.min(WAVES.length, s.phase === 'rest' ? s.wave + 1 : s.wave),
    gold: s.player.gold,
    up: { ...s.player.up },
    hp: s.player.hp,
    kills: s.kills,
    wavesCleared: s.wavesCleared,
  };
}

export function resumeRun(snap: RunSnap, rng: () => number = Math.random): WarriorState {
  const s = newRun(rng);
  s.wave = clamp(Math.round(snap.wave), 1, WAVES.length);
  const p = s.player;
  p.up = { atk: Math.max(0, Math.round(snap.up?.atk ?? 0)), hp: Math.max(0, Math.round(snap.up?.hp ?? 0)) };
  p.gold = Math.max(0, Math.round(snap.gold ?? 0));
  s.kills = Math.max(0, Math.round(snap.kills ?? 0));
  s.wavesCleared = Math.max(0, Math.round(snap.wavesCleared ?? 0));
  recalc(s);
  p.hp = clamp(snap.hp ?? p.maxHp, 1, p.maxHp);
  startWave(s, rng);
  return s;
}

function dropLoot(s: WarriorState, e: Enemy, rng: () => number): void {
  const p = s.player;
  const add = (kind: DropKind, x: number, value: number) => {
    s.drops.push({ id: s.nextId++, kind, x: clamp(x + (rng() - 0.5) * 60, ARENA_L, ARENA_R), value, t: 0 });
  };
  add('gold', e.x, e.gold);
  if (e.boss) {
    add('heal', e.x - 50, Math.round(p.maxHp * 0.35));
    add('rage', e.x + 50, 30);
  } else {
    const r = rng();
    if (p.hp < p.maxHp * 0.65 ? r < 0.3 : r < 0.12) add('heal', e.x, Math.round(p.maxHp * 0.22));
    else if (r > 0.85) add('rage', e.x, 20);
  }
}

function hitEnemy(s: WarriorState, e: Enemy, dmg: number, kb: number, rng: () => number, ev: StepEvents, heavy: boolean): void {
  const p = s.player;
  e.hp -= dmg;
  e.hitFlash = 0.16;
  const dir = e.x >= p.x ? 1 : -1;
  e.x = clamp(e.x + dir * kb, ARENA_L, ARENA_R);
  p.rage = Math.min(RAGE_MAX, p.rage + RAGE_ON_HIT);
  if (e.boss && !e.enraged && e.hp <= e.maxHp * 0.5 && e.hp > 0) {
    e.enraged = true;
    e.speed *= 1.25;
  }
  if (e.state === 'windup' || e.state === 'chase') {
    if (heavy || !e.boss) {
      e.state = 'stagger';
      e.t = heavy ? 0.4 : 0.18;
    }
  } else if (e.state === 'charge' && heavy) {
    e.state = 'stagger';
    e.t = 0.35;
  }
  if (e.hp <= 0) {
    e.hp = 0;
    e.dead = true;
    ev.killed = true;
    s.kills++;
    p.rage = Math.min(RAGE_MAX, p.rage + RAGE_ON_KILL);
    dropLoot(s, e, rng);
  }
}

function tryHurtPlayer(s: WarriorState, dmg: number, fromX: number, ev: StepEvents, heavy: boolean): boolean {
  const p = s.player;
  if (p.iframeT > 0 || p.y > 30) {
    ev.blocked = true;
    return false;
  }
  p.hp -= dmg;
  p.hurtT = 0.3;
  s.shake = Math.max(s.shake, heavy ? 0.35 : 0.2);
  ev.hurt = true;
  const dir = p.x >= fromX ? 1 : -1;
  p.x = clamp(p.x + dir * 26, ARENA_L, ARENA_R);
  if (p.hp <= 0) {
    p.hp = 0;
    s.phase = 'over';
    ev.died = true;
  }
  return true;
}

function spawnAdds(s: WarriorState, e: Enemy, rng: () => number): void {
  for (let k = 0; k < 2; k++) {
    const add = createEnemy(s, { kind: 'grunt', t: 0 }, rng);
    add.x = clamp(e.x + (k === 0 ? -90 : 90), ARENA_L, ARENA_R);
    add.facing = add.x < e.x ? 1 : -1;
    s.enemies.push(add);
  }
}

/** one step simulation; `dt` seconds. */ 
export function stepWarrior(s: WarriorState, dt: number, inp: StepIn, rng: () => number = Math.random): StepEvents {
  const ev = emptyEvents();
  if (s.phase !== 'fight') return ev;
  // hit-stop: short freeze when the heavy blow hits the target
  if (s.hitStop > 0) {
    s.hitStop = Math.max(0, s.hitStop - dt);
    return ev;
  }
  s.t += dt;
  s.waveT += dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt);
  const p = s.player;

  // ---------- spawn enemies in queue ----------
  while (s.spawnQ.length && s.spawnQ[0].t <= s.waveT) {
    const sp = s.spawnQ.shift()!;
    const e = createEnemy(s, sp, rng);
    s.enemies.push(e);
    if (e.boss) ev.bossSpawn = true;
  }

  // ---------- player ----------
  if (p.atkCd > 0) p.atkCd -= dt;
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.iframeT > 0) p.iframeT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.ultT > 0) p.ultT -= dt;

  // dance
  if (inp.jump && p.y === 0 && p.dashT <= 0 && p.ultT <= 0) {
    p.vy = JUMP_V;
    p.y = 0.01;
    ev.jumped = true;
  }
  if (p.y > 0 || p.vy > 0) {
    p.y += p.vy * dt;
    p.vy -= GRAVITY * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
    }
  }

  // surf with i-frame
  if (inp.dash && p.dashCd <= 0 && p.dashT <= 0 && p.ultT <= 0) {
    let dir = 0;
    if (inp.left) dir -= 1;
    if (inp.right) dir += 1;
    if (dir !== 0) p.facing = dir as 1 | -1;
    p.dashT = DASH_TIME;
    p.dashCd = DASH_CD;
    p.iframeT = Math.max(p.iframeT, DASH_IFRAME);
    p.swingT = 0;
    p.comboNext = 0;
    ev.dashed = true;
  }

  // move
  if (p.dashT > 0) {
    p.x = clamp(p.x + p.facing * DASH_SPEED * dt, ARENA_L, ARENA_R);
    p.dashT -= dt;
  } else if (p.ultT <= 0) {
    let dir = 0;
    if (inp.left) dir -= 1;
    if (inp.right) dir += 1;
    if (dir !== 0) {
      p.facing = dir as 1 | -1;
      p.x = clamp(p.x + dir * p.speed * dt, ARENA_L, ARENA_R);
    }
  }

  // Great skill when full of rage
  if (inp.ult && p.rage >= RAGE_MAX && p.ultT <= 0 && p.dashT <= 0) {
    p.ultT = ULT_TIME;
    p.iframeT = Math.max(p.iframeT, 0.65);
    p.swingT = 0;
    p.comboNext = 0;
    p.combo = 0;
    ev.ult = true;
    ev.heavyHit = true;
    s.shake = Math.max(s.shake, 0.55);
    s.hitStop = 0.09;
    for (const e of s.enemies) {
      if (e.dead || Math.abs(e.x - p.x) > ULT_RADIUS) continue;
      hitEnemy(s, e, p.atk * ULT_MULT, 110, rng, ev, true);
      ev.hit = true;
    }
    // The ultimate skill does not generate rage from its own attack
    p.rage = 0;
  }

  // Start swinging + 3-beat combo
  if (inp.atk && p.atkCd <= 0 && p.dashT <= 0 && p.ultT <= 0) {
    if (p.comboNext > 0 && p.combo < 2) p.combo++;
    else p.combo = 0;
    p.swingT = SWING_TIME[p.combo];
    p.swingT0 = p.swingT;
    p.swingDone = false;
    p.swingHit.length = 0;
    p.atkCd = SWING_TIME[p.combo] + 0.04;
    p.comboNext = 0;
    s.swings++;
    ev.attack = true;
    ev.attackStep = p.combo;
  }
  if (p.swingT > 0) {
    p.swingT -= dt;
    if (!p.swingDone && p.swingT0 - p.swingT >= SWING_HIT_AT) {
      p.swingDone = true;
      const heavy = p.combo === 2;
      const range = 96 + p.combo * 14;
      let any = false;
      for (const e of s.enemies) {
        if (e.dead || p.swingHit.includes(e.id)) continue;
        const dx = e.x - p.x;
        if (dx * p.facing < -12 || Math.abs(dx) > range) continue;
        p.swingHit.push(e.id);
        hitEnemy(s, e, p.atk * COMBO_MULT[p.combo], heavy ? 60 : 22, rng, ev, heavy);
        any = true;
      }
      if (any) {
        ev.hit = true;
        if (heavy) {
          ev.heavyHit = true;
          s.hitStop = HITSTOP_HEAVY;
          s.shake = Math.max(s.shake, 0.22);
        } else {
          s.shake = Math.max(s.shake, 0.08);
        }
      }
    }
    if (p.swingT <= 0) {
      p.swingT = 0;
      p.comboNext = COMBO_WINDOW;
    }
  } else if (p.comboNext > 0) {
    p.comboNext -= dt;
    if (p.comboNext <= 0) {
      p.comboNext = 0;
      p.combo = 0;
    }
  }

  // ---------- enemy ----------
  for (const e of s.enemies) {
    if (e.dead) continue;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.atkCd > 0) e.atkCd -= dt;
    const dx = p.x - e.x;
    const adx = Math.abs(dx);
    if (e.state === 'chase' || e.state === 'spawn') {
      if (adx > 4) e.facing = dx > 0 ? 1 : -1;
    }
    e.t -= dt;
    switch (e.state) {
      case 'spawn':
        if (e.t <= 0) e.state = 'chase';
        break;
      case 'stagger':
        if (e.t <= 0) e.state = 'chase';
        break;
      case 'chase': {
        if (e.kind === 'archer') {
          if (adx < 260) e.x = clamp(e.x - e.facing * e.speed * dt, ARENA_L, ARENA_R);
          else if (adx > 440) e.x = clamp(e.x + e.facing * e.speed * dt, ARENA_L, ARENA_R);
          if (e.atkCd <= 0 && adx < 560) {
            e.action = 'shoot';
            e.state = 'windup';
            e.t = e.windup;
          }
        } else if (e.boss) {
          if (e.atkCd <= 0) {
            let act: EnemyAction = 'slam';
            if (e.pattern % 3 === 1) act = 'charge';
            else if (e.pattern % 3 === 2 && !e.summoned) act = 'summon';
            e.action = act;
            if (act === 'slam') {
              if (adx > 170) e.x = clamp(e.x + e.facing * e.speed * dt, ARENA_L, ARENA_R);
              else {
                e.state = 'windup';
                e.t = e.enraged ? 0.52 : e.windup;
                e.pattern++;
              }
            } else if (act === 'charge') {
              if (adx > 220) e.x = clamp(e.x + e.facing * e.speed * dt, ARENA_L, ARENA_R);
              else {
                e.state = 'windup';
                e.t = e.enraged ? 0.45 : 0.6;
                e.pattern++;
                e.chargeHit = false;
                e.chargeLeft = 700;
              }
            } else {
              e.state = 'windup';
              e.t = 0.6;
              e.pattern++;
              e.summoned = true;
            }
          } else if (adx > e.reach * 0.8) {
            e.x = clamp(e.x + e.facing * e.speed * dt, ARENA_L, ARENA_R);
          }
        } else {
          if (adx > e.reach * 0.75) e.x = clamp(e.x + e.facing * e.speed * dt, ARENA_L, ARENA_R);
          if (e.atkCd <= 0 && adx <= e.reach) {
            e.action = 'melee';
            e.state = 'windup';
            e.t = e.windup;
          }
        }
        break;
      }
      case 'windup':
        if (e.t <= 0) {
          if (e.action === 'slam') {
            if (Math.abs(p.x - e.x) <= e.reach && p.y <= 40) tryHurtPlayer(s, e.dmg, e.x, ev, true);
            else ev.blocked = true;
            e.state = 'recover';
            e.t = e.recover;
            e.atkCd = 1.1;
          } else if (e.action === 'charge') {
            e.state = 'charge';
            e.chargeLeft = 700;
            e.chargeHit = false;
          } else if (e.action === 'summon') {
            spawnAdds(s, e, rng);
            e.state = 'recover';
            e.t = 0.7;
            e.atkCd = 1.2;
          } else if (e.action === 'shoot') {
            s.projectiles.push({ id: s.nextId++, x: e.x + e.facing * 30, vx: e.facing * 520, dmg: e.dmg, t: 0 });
            ev.enemyShot = true;
            e.state = 'recover';
            e.t = e.recover;
            e.atkCd = 1.8;
          } else {
            if (Math.abs(p.x - e.x) <= e.reach + 10) tryHurtPlayer(s, e.dmg, e.x, ev, e.kind === 'brute');
            e.state = 'recover';
            e.t = e.recover;
            e.atkCd = e.kind === 'brute' ? 1.2 : 0.9;
          }
        }
        break;
      case 'charge': {
        const dist = 520 * dt;
        e.x = clamp(e.x + e.facing * dist, ARENA_L, ARENA_R);
        e.chargeLeft -= dist;
        if (!e.chargeHit && Math.abs(p.x - e.x) <= 64) {
          e.chargeHit = true;
          tryHurtPlayer(s, e.dmg * 1.2, e.x, ev, true);
        }
        if (e.chargeLeft <= 0 || e.x <= ARENA_L || e.x >= ARENA_R) {
          e.state = 'recover';
          e.t = e.recover;
          e.atkCd = 1.0;
        }
        break;
      }
      case 'recover':
        if (e.t <= 0) e.state = 'chase';
        break;
    }
  }

  // ---------- enemy bullets ----------
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const pr = s.projectiles[i];
    pr.x += pr.vx * dt;
    pr.t += dt;
    let dead = pr.x < ARENA_L - 60 || pr.x > ARENA_R + 60 || pr.t > 3;
    if (!dead && Math.abs(pr.x - p.x) <= 26) {
      if (p.iframeT > 0 || p.y > 30) ev.blocked = true;
      else {
        tryHurtPlayer(s, pr.dmg, pr.x, ev, false);
        dead = true;
      }
    }
    if (dead) s.projectiles.splice(i, 1);
  }

  // ---------- dropped items ----------
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i];
    d.t += dt;
    if (Math.abs(d.x - p.x) <= 70 && p.y < 60) {
      if (d.kind === 'gold') {
        p.gold += d.value;
        ev.gold += d.value;
      } else if (d.kind === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + d.value);
      } else {
        p.rage = Math.min(RAGE_MAX, p.rage + d.value);
      }
      ev.pickup = d.kind;
      s.drops.splice(i, 1);
    } else if (d.t > 18) {
      s.drops.splice(i, 1);
    }
  }

  // clear dead enemy
  if (s.enemies.some((e) => e.dead)) s.enemies = s.enemies.filter((e) => !e.dead);

  // ---------- end of batch ----------
  if (s.phase === 'fight' && s.spawnQ.length === 0 && s.enemies.length === 0 && s.waveT > 0.5) {
    ev.waveCleared = true;
    s.wavesCleared++;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * WAVE_CLEAR_HEAL));
    p.gold += WAVE_CLEAR_GOLD;
    ev.gold += WAVE_CLEAR_GOLD;
    recalc(s);
    s.phase = s.wave >= WAVES.length ? 'win' : 'rest';
  }
  return ev;
}
