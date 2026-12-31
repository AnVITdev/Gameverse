// Vo Dai — pure logic for a 1v1 fighting game: 14 PNG characters, 4 engine levels, normal attacks and super moves.
import { MAIN_CAST } from '../../../characters/mainCast';

export const ARENA_LEFT = 120;
export const ARENA_RIGHT = 1160;
export const GROUND_Y = 612;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_ENERGY = 100;
/** Maximum internal strength: full 100 is a level 1 special move, full 200 is a level 2 special move. */ 
export const MAX_ENERGY2 = 200;
/** If the opponent has this much health or less, the move becomes the finishing move. */ 
export const FINISHER_HP = 20;
export const FINISHER_DAMAGE = 999;

export type Difficulty = 'easy' | 'normal' | 'hard' | 'asia';
export const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
  { id: 'asia', label: 'ASIA' },
];
export function diffDef(id: Difficulty) {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[1];
}

export type SpecialKind = 'projectile' | 'rush' | 'heal' | 'shield';
export interface SpecialDef {
  kind: SpecialKind;
  name: string;
  damage: number;
  color: string;
  projSpeed?: number;
  projRadius?: number;
  projStyle?: 'orb' | 'arrow' | 'stone' | 'wave' | 'blade';
}
export interface FighterSpec {
  id: string;
  name: string;
  title: string;
  element: string;
  weapon: string;
  color: string;
  accent: string;
  speed: number;
  jump: number;
  power: number;
  reach: number;
  special: SpecialDef;
}

const SPECIAL_BY_ID: Record<string, SpecialDef> = {
  'main-01': { kind: 'projectile', name: 'Fireball', damage: 22, color: '#ff8a3a', projSpeed: 760, projRadius: 26, projStyle: 'orb' },
  'main-02': { kind: 'rush', name: 'Ice Slash', damage: 26, color: '#8fe6ff' },
  'main-03': { kind: 'rush', name: 'Thunder Thrust', damage: 28, color: '#ffe27a' },
  'main-04': { kind: 'projectile', name: 'Lava', damage: 24, color: '#d98a3a', projSpeed: 520, projRadius: 34, projStyle: 'stone' },
  'main-05': { kind: 'rush', name: 'Wind Shadow', damage: 24, color: '#9dffb0' },
  'main-06': { kind: 'projectile', name: 'Void Orb', damage: 25, color: '#c08aff', projSpeed: 560, projRadius: 30, projStyle: 'orb' },
  'main-07': { kind: 'projectile', name: 'Light Arrow', damage: 20, color: '#ffe98a', projSpeed: 940, projRadius: 16, projStyle: 'arrow' },
  'main-08': { kind: 'rush', name: 'Death Slash', damage: 30, color: '#b06aff' },
  'main-09': { kind: 'heal', name: 'Rebirth', damage: 0, color: '#8affc4' },
  'main-10': { kind: 'rush', name: 'Dragon Fist', damage: 30, color: '#ff7a5a' },
  'main-11': { kind: 'shield', name: 'Iron Armor', damage: 0, color: '#9fc4ff' },
  'main-12': { kind: 'projectile', name: 'Water Wave', damage: 22, color: '#5ad8ff', projSpeed: 700, projRadius: 28, projStyle: 'wave' },
  'main-13': { kind: 'projectile', name: 'Sling Stone', damage: 18, color: '#d9c7a8', projSpeed: 880, projRadius: 18, projStyle: 'stone' },
  'main-14': { kind: 'projectile', name: 'Fire Lantern', damage: 23, color: '#ffb04a', projSpeed: 640, projRadius: 28, projStyle: 'orb' },
};

const COLOR_BY_ELEMENT: Record<string, [string, string]> = {
  'Fire': ['#ff8a3a', '#ffe27a'],
  'Ice': ['#7fd8ff', '#e6f8ff'],
  'Lightning': ['#ffe27a', '#fff6c0'],
  'Earth': ['#c98a4a', '#ffd9a0'],
  'Phong': ['#7dffb2', '#d6ffe6'],
  'Void': ['#b47aff', '#f0d8ff'],
  'Quang': ['#ffe27a', '#fffbe0'],
  'Dark': ['#8a5ad8', '#d0a8ff'],
  'Wood': ['#7dff9a', '#e0ffe6'],
  'Steel': ['#9fc4ff', '#e6f0ff'],
  'Water': ['#4dd0ff', '#d0f4ff'],
  'Fire / Dragon': ['#ff6a4a', '#ffd08a'],
};

/** 14 character parameters: speed, jump, force, range, color and unique moves. */ 
export const FIGHTERS: FighterSpec[] = MAIN_CAST.map((c, i) => {
  const pal = COLOR_BY_ELEMENT[c.element] ?? ['#7fb0ff', '#e0ecff'];
  const heavy = i === 3 || i === 9 || i === 10;
  const fast = i === 4 || i === 6 || i === 12;
  return {
    id: c.id,
    name: c.name,
    title: c.title,
    element: c.element,
    weapon: c.weapon,
    color: pal[0],
    accent: pal[1],
    speed: fast ? 330 : heavy ? 255 : 290,
    jump: fast ? 900 : heavy ? 780 : 840,
    power: heavy ? 1.22 : fast ? 0.94 : 1.04,
    reach: heavy ? 190 : fast ? 170 : 180,
    special: SPECIAL_BY_ID[c.id] ?? { kind: 'projectile', name: 'Strike', damage: 22, color: pal[0], projSpeed: 700, projRadius: 24, projStyle: 'orb' },
  };
});

export function fighterSpec(id: string): FighterSpec {
  return FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0];
}

export type AttackKind = 'punch' | 'kick' | 'special' | 'throw' | 'dash';
export interface AttackDef {
  id: AttackKind;
  dur: number;
  activeStart: number;
  activeEnd: number;
  damage: number;
  reach: number;
  knockback: number;
  energyGain: number;
  cost: number;
  hitstun: number;
  label: string;
}

export const ATTACKS: Record<AttackKind, AttackDef> = {
  punch: { id: 'punch', dur: 0.28, activeStart: 0.06, activeEnd: 0.16, damage: 7, reach: 0, knockback: 130, energyGain: 8, cost: 0, hitstun: 0.22, label: 'Punch' },
  kick: { id: 'kick', dur: 0.46, activeStart: 0.13, activeEnd: 0.27, damage: 13, reach: 40, knockback: 260, energyGain: 13, cost: 0, hitstun: 0.3, label: 'Kick' },
  special: { id: 'special', dur: 0.72, activeStart: 0.18, activeEnd: 0.34, damage: 0, reach: 60, knockback: 420, energyGain: 0, cost: MAX_ENERGY, hitstun: 0.42, label: 'Special' },
  throw: { id: 'throw', dur: 0.62, activeStart: 0.12, activeEnd: 0.28, damage: 16, reach: 20, knockback: 520, energyGain: 16, cost: 0, hitstun: 0.55, label: 'Throw' },
  dash: { id: 'dash', dur: 0.34, activeStart: 0.05, activeEnd: 0.24, damage: 10, reach: 40, knockback: 300, energyGain: 10, cost: 0, hitstun: 0.3, label: 'Lao' },
};
export const DASH_COOLDOWN = 0.75;
export const THROW_LAUNCH = 520;

export type FighterState = 'idle' | 'walk' | 'jump' | 'attack' | 'block' | 'hit' | 'ko';

export interface Fighter {
  idx: 0 | 1;
  spec: FighterSpec;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  hp: number;
  energy: number;
  state: FighterState;
  attack: AttackKind | null;
  /** 0 = normal attack, 1 = level 1 ultimate move, 2 = level 2 ultimate move, 3 = finishing move. */ 
  attackTier: 0 | 1 | 2 | 3;
  attackT: number;
  hitDone: boolean;
  dashCd: number;
  hitstun: number;
  invuln: number;
  cooldown: number;
  shieldT: number;
  wins: number;
  flash: number;
  animT: number;
  // AI Memory
  aiT: number;
  aiMove: -1 | 0 | 1;
  aiBlock: boolean;
  aiWant: AttackKind | null;
}

export interface Projectile {
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  r: number;
  damage: number;
  color: string;
  style: 'orb' | 'arrow' | 'stone' | 'wave' | 'blade';
  life: number;
  t: number;
}

export type RoundWinner = -1 | 0 | 1 | 2;

export interface MatchState {
  fighters: [Fighter, Fighter];
  projectiles: Projectile[];
  phase: 'play' | 'roundEnd' | 'matchEnd';
  phaseT: number;
  round: number;
  timer: number;
  roundWinner: RoundWinner;
  winner: RoundWinner;
  difficulty: Difficulty;
  mode: 'ai' | 'pvp';
}

export interface PadInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  punch: boolean;
  kick: boolean;
  special: boolean;
  throw: boolean;
  dash: boolean;
}

export const NO_INPUT: PadInput = {
  left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false, throw: false, dash: false,
};

export type FightEvent =
  | { type: 'hit'; x: number; y: number; dmg: number; blocked: boolean; owner: 0 | 1; heavy: boolean; color: string; target: 0 | 1; finisher: boolean }
  | { type: 'ko'; winner: RoundWinner; x: number; y: number; timer: boolean }
  | { type: 'roundStart'; round: number }
  | { type: 'match'; winner: RoundWinner }
  | { type: 'cast'; owner: 0 | 1; kind: SpecialKind; name: string; color: string; x: number; y: number; tier: 1 | 2 | 3 };

function makeFighter(idx: 0 | 1, id: string, x: number, facing: 1 | -1): Fighter {
  return {
    idx, spec: fighterSpec(id), x, y: GROUND_Y, vx: 0, vy: 0, facing, grounded: true,
    hp: MAX_HP, energy: 0, state: 'idle', attack: null, attackTier: 0, attackT: 0, hitDone: false, dashCd: 0,
    hitstun: 0, invuln: 0, cooldown: 0, shieldT: 0, wins: 0, flash: 0, animT: 0,
    aiT: 0.3, aiMove: 0, aiBlock: false, aiWant: null,
  };
}

export function newMatch(charA: string, charB: string, difficulty: Difficulty = 'normal', mode: 'ai' | 'pvp' = 'ai'): MatchState {
  return {
    fighters: [makeFighter(0, charA, 400, 1), makeFighter(1, charB, 880, -1)],
    projectiles: [],
    phase: 'play',
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    roundWinner: -1,
    winner: -1,
    difficulty,
    mode,
  };
}

function resetRound(s: MatchState) {
  s.projectiles.length = 0;
  s.timer = ROUND_TIME;
  s.roundWinner = -1;
  const [a, b] = s.fighters;
  for (const [f, x, face] of [[a, 400, 1], [b, 880, -1]] as [Fighter, number, 1 | -1][]) {
    f.x = x; f.y = GROUND_Y; f.vx = 0; f.vy = 0; f.facing = face; f.grounded = true;
    f.hp = MAX_HP; f.energy = 0; f.state = 'idle'; f.attack = null; f.attackTier = 0; f.attackT = 0; f.hitDone = false; f.dashCd = 0;
    f.hitstun = 0; f.invuln = 0; f.cooldown = 0; f.shieldT = 0; f.flash = 0;
    f.aiT = 0.3; f.aiMove = 0; f.aiBlock = false; f.aiWant = null;
  }
}

function endRound(s: MatchState, winner: RoundWinner, events: FightEvent[], byTimer = false) {
  if (s.phase !== 'play') return;
  s.phase = 'roundEnd';
  s.phaseT = 2.4;
  s.roundWinner = winner;
  if (winner === 0 || winner === 1) s.fighters[winner].wins++;
  const loser = winner === 0 ? 1 : winner === 1 ? 0 : 0;
  const lf = s.fighters[loser as 0 | 1];
  events.push({ type: 'ko', winner, x: lf.x, y: lf.y - 120, timer: byTimer });
}

function attackDef(f: Fighter, kind: AttackKind, tier: 0 | 1 | 2 | 3 = 0): AttackDef {
  const base = ATTACKS[kind];
  if (kind === 'special') {
    const sp = f.spec.special;
    if (tier === 3) {
      // Finishing move: rush very fast, very long range, kill in one hit.
      return { ...base, dur: 0.62, activeStart: 0.14, activeEnd: 0.44, reach: Math.max(260, f.spec.reach + 90), damage: FINISHER_DAMAGE, knockback: 620, hitstun: 0.7 };
    }
    const mult = tier === 2 ? 1.7 : 1;
    return {
      ...base,
      dur: tier === 2 ? 0.86 : base.dur,
      reach: base.reach + f.spec.reach - 180,
      damage: sp.damage * mult,
      knockback: (sp.kind === 'rush' ? 520 : 360) * (tier === 2 ? 1.3 : 1),
    };
  }
  if (kind === 'throw') return { ...base, reach: f.spec.reach * 0.35 + base.reach };
  if (kind === 'dash') return { ...base, reach: f.spec.reach * 0.6 + base.reach };
  return { ...base, reach: f.spec.reach + base.reach };
}

/** Choose the ultimate move level according to your opponent’s internal strength and health: finisher > level 2 > level 1. */ 
export function specialTier(f: Fighter, opp: Fighter): 0 | 1 | 2 | 3 {
  if (opp.hp <= FINISHER_HP && f.energy >= MAX_ENERGY) return 3;
  if (f.energy >= MAX_ENERGY2) return 2;
  if (f.energy >= MAX_ENERGY) return 1;
  return 0;
}

function startAttack(f: Fighter, opp: Fighter, kind: AttackKind, events: FightEvent[]) {
  if (f.cooldown > 0 || f.hitstun > 0 || f.state === 'ko') return false;
  let tier: 0 | 1 | 2 | 3 = 0;
  if (kind === 'special') {
    tier = specialTier(f, opp);
    if (tier === 0) return false;
    f.energy = tier === 2 ? f.energy - MAX_ENERGY2 : f.energy - MAX_ENERGY;
    const sp = f.spec.special;
    const name = tier === 3 ? `FINISH · ${sp.name}` : tier === 2 ? `${sp.name} · Tier 2` : sp.name;
    events.push({ type: 'cast', owner: f.idx, kind: sp.kind, name, color: sp.color, x: f.x, y: f.y - 120, tier: tier === 3 ? 3 : tier === 2 ? 2 : 1 });
  }
  if (kind === 'dash') {
    if (f.dashCd > 0) return false;
    f.dashCd = DASH_COOLDOWN;
  }
  const def = attackDef(f, kind, tier);
  f.state = 'attack';
  f.attack = kind;
  f.attackTier = tier;
  f.attackT = def.dur;
  f.hitDone = false;
  f.vx = 0;
  if (f.spec.special.kind !== 'rush' || kind !== 'special') f.cooldown = 0.06;
  return true;
}

function applyHit(
  s: MatchState, attacker: Fighter, victim: Fighter, dmg: number, knockback: number, dir: 1 | -1,
  hitstun: number, heavy: boolean, events: FightEvent[], unblockable = false,
) {
  if (s.phase !== 'play' || victim.state === 'ko' || victim.invuln > 0) return;
  const blocked = !unblockable && victim.state === 'block' && victim.facing === (-dir as 1 | -1);
  const finisher = attacker.attackTier === 3;
  let d = dmg * attacker.spec.power;
  let kb = knockback;
  if (blocked) { d *= 0.18; kb *= 0.35; }
  if (victim.shieldT > 0 && !finisher) { d *= 0.5; kb *= 0.55; }
  d = finisher ? Math.max(victim.hp, 0) : Math.max(0.5, Math.round(d * 10) / 10);
  victim.hp = Math.max(0, Math.round((victim.hp - d) * 10) / 10);
  victim.flash = 1;
  victim.invuln = finisher ? 0 : 0.2;
  victim.energy = Math.min(MAX_ENERGY2, victim.energy + d * 0.5);
  if (!blocked) {
    victim.state = 'hit';
    victim.attack = null;
    victim.attackTier = 0;
    victim.hitstun = hitstun;
    victim.vy = heavy ? -260 : 0;
    victim.grounded = false;
  }
  victim.vx = dir * kb;
  events.push({
    type: 'hit', x: victim.x, y: victim.y - 130, dmg: Math.round(d), blocked, owner: attacker.idx,
    heavy: heavy || d >= 18 || finisher, color: blocked ? '#9fd8ff' : '#ffd166', target: victim.idx, finisher,
  });
  if (victim.hp <= 0) {
    victim.state = 'ko';
    victim.attack = null;
    victim.vx = dir * 360;
    victim.vy = -420;
    victim.grounded = false;
    endRound(s, attacker.idx, events);
  }
}

function tryMeleeHit(s: MatchState, f: Fighter, opp: Fighter, def: AttackDef, events: FightEvent[]) {
  if (f.hitDone) return;
  const dx = (opp.x - f.x) * f.facing;
  const reach = def.reach + (f.attack === 'special' && f.attackTier === 3 ? 0 : 62);
  if (dx < -34 || dx > reach) return;
  if (Math.abs(opp.y - f.y) > (f.attack === 'special' && f.attackTier === 3 ? 240 : 185)) return;
  if (opp.state === 'ko' || opp.invuln > 0) return;
  f.hitDone = true;
  const isThrow = def.id === 'throw';
  const heavy = def.id === 'kick' || def.id === 'special' || isThrow || def.id === 'dash';
  applyHit(s, f, opp, def.damage, def.knockback, f.facing, def.hitstun, heavy, events, isThrow);
  // Throwing attack: throws the opponent up high and then falls down (unless it is blocking)
  if (isThrow && opp.state === 'hit') { opp.vy = -THROW_LAUNCH; opp.grounded = false; }
  if (def.energyGain > 0) f.energy = Math.min(MAX_ENERGY2, f.energy + def.energyGain);
}

function spawnProjectile(s: MatchState, f: Fighter, events: FightEvent[], def?: AttackDef) {
  const sp = f.spec.special;
  const lv2 = f.attackTier === 2;
  s.projectiles.push({
    owner: f.idx,
    x: f.x + f.facing * 70,
    y: f.y - 112,
    vx: f.facing * (sp.projSpeed ?? 700) * (lv2 ? 1.25 : 1),
    r: (sp.projRadius ?? 26) * (lv2 ? 1.35 : 1),
    damage: def ? def.damage : sp.damage,
    color: sp.color,
    style: sp.projStyle ?? 'orb',
    life: lv2 ? 2.6 : 2.2,
    t: 0,
  });
  events.push({ type: 'cast', owner: f.idx, kind: 'projectile', name: lv2 ? `${sp.name} · Tier 2` : sp.name, color: sp.color, x: f.x + f.facing * 70, y: f.y - 112, tier: lv2 ? 2 : 1 });
}

function updateFighter(s: MatchState, idx: 0 | 1, input: PadInput, dt: number, events: FightEvent[]) {
  const f = s.fighters[idx];
  const opp = s.fighters[1 - idx];
  f.animT += dt;
  if (f.invuln > 0) f.invuln = Math.max(0, f.invuln - dt);
  if (f.cooldown > 0) f.cooldown = Math.max(0, f.cooldown - dt);
  if (f.dashCd > 0) f.dashCd = Math.max(0, f.dashCd - dt);
  if (f.shieldT > 0) f.shieldT = Math.max(0, f.shieldT - dt);
  if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 4);

  // Gravity
  if (!f.grounded || f.vy < 0) {
    f.vy += 2200 * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.grounded = true; }
    else f.grounded = false;
  }

  if (f.state === 'ko') {
    f.vx *= Math.pow(0.02, dt);
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.vx * dt));
    return;
  }

  if (f.hitstun > 0) {
    f.hitstun -= dt;
    f.vx *= Math.pow(0.02, dt);
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.vx * dt));
    if (f.hitstun <= 0) { f.state = f.grounded ? 'idle' : 'jump'; f.hitstun = 0; }
    return;
  }

  // Running attack
  if (f.state === 'attack' && f.attack) {
    const tier = f.attackTier;
    const def = attackDef(f, f.attack, tier);
    const elapsed = def.dur - f.attackT;
    const inActive = elapsed >= def.activeStart && elapsed <= def.activeEnd;
    if (f.attack === 'special' && tier === 3) {
      // Finishing move: rush to penetrate defenses.
      if (inActive) {
        f.vx = f.facing * 1250;
        tryMeleeHit(s, f, opp, def, events);
        if (f.hitDone) f.vx = 0;
      } else f.vx = 0;
    } else if (f.attack === 'special') {
      const sp = f.spec.special;
      const lv2 = tier === 2;
      if (sp.kind === 'projectile') {
        if (elapsed >= def.activeStart && !f.hitDone) { f.hitDone = true; spawnProjectile(s, f, events, def); }
      } else if (sp.kind === 'rush') {
        if (inActive) {
          f.vx = f.facing * (lv2 ? 1350 : 1050);
          tryMeleeHit(s, f, opp, def, events);
          if (f.hitDone) f.vx = 0;
        } else f.vx = 0;
      } else if (sp.kind === 'heal') {
        if (elapsed >= def.activeStart && !f.hitDone) {
          f.hitDone = true;
          f.hp = Math.min(MAX_HP, f.hp + (lv2 ? 45 : 25));
          events.push({ type: 'cast', owner: f.idx, kind: 'heal', name: lv2 ? `${sp.name} · Tier 2` : sp.name, color: sp.color, x: f.x, y: f.y - 120, tier: lv2 ? 2 : 1 });
        }
      } else if (sp.kind === 'shield') {
        if (elapsed >= def.activeStart && !f.hitDone) {
          f.hitDone = true;
          f.shieldT = lv2 ? 9 : 4.5;
          events.push({ type: 'cast', owner: f.idx, kind: 'shield', name: lv2 ? `${sp.name} · Tier 2` : sp.name, color: sp.color, x: f.x, y: f.y - 120, tier: lv2 ? 2 : 1 });
        }
      }
    } else if (f.attack === 'dash') {
      if (inActive) {
        f.vx = f.facing * 820;
        tryMeleeHit(s, f, opp, def, events);
        if (f.hitDone) f.vx *= 0.25;
      } else f.vx = 0;
    } else if (inActive) {
      tryMeleeHit(s, f, opp, def, events);
    }
    f.attackT -= dt;
    if (f.x < ARENA_LEFT && f.vx < 0) f.vx = 0;
    if (f.x > ARENA_RIGHT && f.vx > 0) f.vx = 0;
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.vx * dt));
    if (f.attackT <= 0) {
      const done = f.attack;
      f.state = f.grounded ? 'idle' : 'jump';
      f.attack = null;
      f.attackTier = 0;
      f.vx = 0;
      f.cooldown = done === 'special' ? 0.4 : Math.max(f.cooldown, 0.1);
    }
    return;
  }

  // Parry
  if (input.block && f.grounded) {
    f.state = 'block';
    f.vx *= Math.pow(0.001, dt);
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.vx * dt));
    return;
  }

  // Face your opponent while standing on the ground
  if (f.grounded && Math.abs(opp.x - f.x) > 4) f.facing = opp.x >= f.x ? 1 : -1;

  // Dance
  if (input.jump && f.grounded) {
    f.vy = -f.spec.jump;
    f.grounded = false;
    f.state = 'jump';
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    f.vx = dir * f.spec.speed * 0.95;
  }

  // Walk
  const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (f.grounded) {
    f.vx = move * f.spec.speed;
    f.state = move !== 0 ? 'walk' : 'idle';
  } else if (move !== 0) {
    f.vx += move * f.spec.speed * 0.25 * dt;
    f.vx = Math.max(-f.spec.speed, Math.min(f.spec.speed, f.vx));
  }

  // Strike
  if (input.special && f.grounded) startAttack(f, opp, 'special', events);
  else if (input.throw && f.grounded) startAttack(f, opp, 'throw', events);
  else if (input.dash && f.grounded && f.dashCd <= 0) startAttack(f, opp, 'dash', events);
  else if (input.kick && f.grounded) startAttack(f, opp, 'kick', events);
  else if (input.punch && f.grounded) startAttack(f, opp, 'punch', events);

  f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.vx * dt));
}

function updateProjectiles(s: MatchState, dt: number, events: FightEvent[]) {
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const p = s.projectiles[i];
    p.t += dt;
    p.life -= dt;
    p.x += p.vx * dt;
    if (p.life <= 0 || p.x < ARENA_LEFT - 60 || p.x > ARENA_RIGHT + 60) { s.projectiles.splice(i, 1); continue; }
    const target = s.fighters[1 - p.owner];
    const dx = Math.abs(p.x - target.x);
    const dy = Math.abs(p.y - (target.y - 106));
    if (dx < p.r + 46 && dy < 155 && target.state !== 'ko' && target.invuln <= 0) {
      const dir: 1 | -1 = p.vx >= 0 ? 1 : -1;
      applyHit(s, s.fighters[p.owner], target, p.damage, 330, dir, 0.38, true, events);
      s.projectiles.splice(i, 1);
    }
  }
}

function separate(s: MatchState) {
  const [a, b] = s.fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  const minD = 78;
  const d = b.x - a.x;
  const ad = Math.abs(d);
  if (ad >= minD) return;
  const push = (minD - ad) / 2;
  const dir = d >= 0 ? 1 : -1;
  a.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, a.x - dir * push));
  b.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, b.x + dir * push));
  // Pushing close to the edge will push the remaining people
  if (ad > 0) {
    const nd = Math.abs(b.x - a.x);
    if (nd < minD) {
      if (dir > 0) b.x = Math.min(ARENA_RIGHT, a.x + minD);
      else a.x = Math.max(ARENA_LEFT, b.x - minD);
    }
  }
}

export function stepMatch(s: MatchState, dt: number, p1: PadInput, p2: PadInput): FightEvent[] {
  const events: FightEvent[] = [];
  if (s.phase === 'matchEnd') return events;

  if (s.phase === 'roundEnd') {
    // Still lets the character fall/slide naturally
    for (const idx of [0, 1] as const) {
      const f = s.fighters[idx];
      if (!f.grounded || f.vy < 0) {
        f.vy += 2200 * dt;
        f.y += f.vy * dt;
        if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.grounded = true; }
      }
      f.vx *= Math.pow(0.02, dt);
      f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.vx * dt));
      if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 4);
    }
    s.phaseT -= dt;
    if (s.phaseT <= 0) {
      const w = s.roundWinner;
      if ((w === 0 || w === 1) && s.fighters[w].wins >= ROUNDS_TO_WIN) {
        s.phase = 'matchEnd';
        s.winner = w;
        events.push({ type: 'match', winner: w });
      } else {
        s.round++;
        resetRound(s);
        s.phase = 'play';
        events.push({ type: 'roundStart', round: s.round });
      }
    }
    return events;
  }

  // phase === 'play'
  s.timer = Math.max(0, s.timer - dt);
  updateFighter(s, 0, p1, dt, events);
  updateFighter(s, 1, p2, dt, events);
  if (s.phase !== 'play') return events;
  separate(s);
  updateProjectiles(s, dt, events);
  if (s.phase !== 'play') return events;

  if (s.timer <= 0) {
    const [a, b] = s.fighters;
    const w: RoundWinner = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : 2;
    endRound(s, w, events, true);
  }
  return events;
}

/** Attack selector: the higher the level, the more likely it is to block, perform special moves and counter attacks. */ 
export function aiInput(s: MatchState, idx: 0 | 1, dt: number, rnd: () => number = Math.random): PadInput {
  const out: PadInput = { ...NO_INPUT };
  if (s.phase !== 'play') return out;
  const f = s.fighters[idx];
  const opp = s.fighters[1 - idx];
  if (f.state === 'ko' || f.state === 'hit') return out;
  const skillMap: Record<Difficulty, number> = { easy: 0.3, normal: 0.58, hard: 0.82, asia: 1 };
  const skill = skillMap[s.difficulty];
  const dx = opp.x - f.x;
  const dist = Math.abs(dx);
  const dir: 1 | -1 = dx >= 0 ? 1 : -1;

  // Avoid/block incoming attacks
  const incoming = s.projectiles.find((p) => p.owner !== idx && Math.sign(p.vx) === dir && Math.abs(p.x - f.x) < 360);
  const oppThreat = opp.state === 'attack' && dist < 250;

  f.aiT -= dt;
  if (f.aiT <= 0) {
    f.aiT = 0.16 + rnd() * (0.26 - 0.14 * skill);
    f.aiMove = 0;
    f.aiBlock = false;
    f.aiWant = null;
    const inRange = dist < f.spec.reach + 74;
    const canFinish = opp.hp <= FINISHER_HP && f.energy >= MAX_ENERGY;
    if (f.state === 'attack') {
      // taking the blow, not changing his mind
    } else if (canFinish && dist < 440 && rnd() < 0.35 + 0.65 * skill) {
      f.aiWant = 'special';
    } else if (oppThreat && rnd() < 0.2 + 0.55 * skill) {
      f.aiBlock = true;
    } else if (incoming && rnd() < 0.25 + 0.45 * skill) {
      f.aiBlock = true;
    } else if (f.energy >= MAX_ENERGY && rnd() < 0.3 + 0.55 * skill && (inRange || dist < 520)) {
      f.aiWant = 'special';
    } else if (inRange) {
      const r = rnd();
      // The opponent who is blocking can use a throw (pass defense) or charge.
      if (opp.state === 'block' && rnd() < (f.attack === null && f.energy < MAX_ENERGY ? 0.25 + 0.55 * skill : 0)) f.aiWant = 'throw';
      else if (r < 0.36) f.aiWant = 'punch';
      else if (r < 0.68) f.aiWant = 'kick';
      else if (r < 0.74 + 0.1 * skill && f.dashCd <= 0) f.aiWant = 'dash';
      else if (r < 0.82 + 0.1 * skill) f.aiWant = 'throw';
      else f.aiMove = (-dir) as -1 | 1;
    } else {
      f.aiMove = dir;
      if (dist > 150 && dist < 380 && f.dashCd <= 0 && rnd() < 0.16 + 0.3 * skill) f.aiWant = 'dash';
      else if (dist < f.spec.reach + 150 && rnd() < 0.22 + 0.25 * skill) f.aiWant = 'kick';
      if (dist > 260 && dist < 420 && rnd() < 0.12 + 0.22 * skill) f.aiWant = 'punch';
      if (rnd() < 0.04 + 0.06 * skill) out.jump = true;
    }
  }

  if (f.aiBlock) out.block = true;
  if (f.aiMove !== 0) { if (f.aiMove < 0) out.left = true; else out.right = true; }
  if (f.aiWant && f.state !== 'attack' && f.hitstun <= 0) {
    if (f.aiWant === 'special') {
      if (specialTier(f, opp) > 0) out.special = true; else out.punch = true;
    } else out[f.aiWant] = true;
    f.aiWant = null;
  }
  // If you have enough internal strength, occasionally use a special move/finishing move
  if (f.state !== 'attack' && f.aiWant === null && !oppThreat && rnd() < 0.008 * skill) {
    if (specialTier(f, opp) > 0) out.special = true;
  }
  return out;
}

