// Idle Hero — pure logic: self-attack based on DPS, click and slash, gold, upgrades, monsters by floor, boss every 10 floors.

export type UpgradeId = 'sword' | 'aura' | 'boots' | 'crown';

export interface Upgrade {
  id: UpgradeId;
  name: string;
  icon: string;
  desc: string;
  level: number;
  baseCost: number;
  growth: number;
}

export interface Monster {
  name: string;
  icon: string;
  tier: number;/// 0..n-1 (appearance index)
  boss: boolean;
  hp: number;
  maxHp: number;
  gold: number;
}

export interface IdleState {
  stage: number;
  kills: number;
  gold: number;
  totalGold: number;
  clicks: number;
  bossKills: number;
  monster: Monster;
  upgrades: Upgrade[];
  events: string[];
  lastHitDmg: number;
  lastKillGold: number;
  hitFlash: number;
  rage: number;/// number of slashes to charge rage (0..RAGE_NEED)
  rageT: number;/// How long is the rage left?
}

export const RAGE_NEED = 8;
export const RAGE_TIME = 6;

export type Rng = () => number;

export const BOSS_EVERY = 10;
export const CRIT_CHANCE = 0.15;
export const CRIT_MULT = 2.2;

const MONSTERS: { name: string; icon: string }[] = [
  { name: 'Slime Xanh', icon: '🟢' },
  { name: 'Forest Wolf', icon: '🐺' },
  { name: 'Goblin', icon: '👺' },
  { name: 'Stone Golem', icon: '🗿' },
  { name: 'Fire Scorpion', icon: '🦂' },
  { name: 'Baby Dragon', icon: '🐉' },
  { name: 'Night Shade Demon', icon: '👹' },
];
const BOSSES: { name: string; icon: string }[] = [
  { name: 'Vua Slime', icon: '👑' },
  { name: 'Silver Wolf King', icon: '🐲' },
  { name: 'Stone Demon King', icon: '💀' },
  { name: 'Hell Dragon', icon: '🔥' },
];

export function createGame(): IdleState {
  const s: IdleState = {
    stage: 1,
    kills: 0,
    gold: 0,
    totalGold: 0,
    clicks: 0,
    bossKills: 0,
    monster: { name: '', icon: '', tier: 0, boss: false, hp: 1, maxHp: 1, gold: 0 },
    upgrades: [
      { id: 'sword', name: 'Sharp Sword', icon: '⚔️', desc: '+3 damage per manual slash', level: 0, baseCost: 12, growth: 1.32 },
      { id: 'aura', name: 'Aura', icon: '✨', desc: '+4 automatic DPS per second', level: 0, baseCost: 15, growth: 1.34 },
      { id: 'boots', name: 'Wind Boots', icon: '👟', desc: '+8% auto attack speed', level: 0, baseCost: 30, growth: 1.55 },
      { id: 'crown', name: 'Crown', icon: '👑', desc: '+15% gold earned', level: 0, baseCost: 40, growth: 1.6 },
    ],
    events: [],
    lastHitDmg: 0,
    lastKillGold: 0,
    hitFlash: 0,
    rage: 0,
    rageT: 0,
  };
  s.monster = spawnMonster(s.stage);
  return s;
}

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0;
}

export function monsterFor(stage: number): { name: string; icon: string; tier: number; boss: boolean; hp: number; gold: number } {
  const boss = isBossStage(stage);
  if (boss) {
    const b = BOSSES[(Math.floor(stage / BOSS_EVERY) - 1) % BOSSES.length];
    const tier = (Math.floor(stage / BOSS_EVERY) - 1 + BOSSES.length) % BOSSES.length;
    const hp = Math.round(60 * Math.pow(1.34, stage - 1) * 5);
    return { name: b.name, icon: b.icon, tier, boss: true, hp, gold: Math.round(14 * Math.pow(1.3, stage - 1) * 4) };
  }
  const m = MONSTERS[(stage - 1 + MONSTERS.length) % MONSTERS.length];
  const tier = Math.floor((stage - 1) / 2) % MONSTERS.length;
  const hp = Math.round(22 * Math.pow(1.3, stage - 1));
  return { name: m.name, icon: m.icon, tier, boss: false, hp, gold: Math.round(5 * Math.pow(1.24, stage - 1)) };
}

export function spawnMonster(stage: number): Monster {
  const m = monsterFor(stage);
  return { name: m.name, icon: m.icon, tier: m.tier, boss: m.boss, hp: m.hp, maxHp: m.hp, gold: m.gold };
}

export function upgradeLevel(s: IdleState, id: UpgradeId): number {
  return s.upgrades.find((u) => u.id === id)?.level ?? 0;
}

export function upgradeCost(s: IdleState, id: UpgradeId): number {
  const u = s.upgrades.find((x) => x.id === id)!;
  return Math.round(u.baseCost * Math.pow(u.growth, u.level));
}

export function buyUpgrade(s: IdleState, id: UpgradeId): boolean {
  const u = s.upgrades.find((x) => x.id === id);
  if (!u) return false;
  const cost = upgradeCost(s, id);
  if (s.gold < cost) return false;
  s.gold -= cost;
  u.level++;
  s.events.push('upgrade');
  return true;
}

export function clickDamage(s: IdleState): number {
  return 5 + upgradeLevel(s, 'sword') * 3 + Math.floor(s.stage * 0.6);
}

export function baseDps(s: IdleState): number {
  return 2 + upgradeLevel(s, 'aura') * 4 + s.stage * 0.5;
}

export function dps(s: IdleState): number {
  return baseDps(s) * (1 + upgradeLevel(s, 'boots') * 0.08);
}

export function goldMult(s: IdleState): number {
  return 1 + upgradeLevel(s, 'crown') * 0.15;
}

function roll(s: IdleState, dmg: number, rng: Rng, manual: boolean): number {
  const crit = rng() < CRIT_CHANCE;
  const out = crit ? dmg * CRIT_MULT : dmg;
  s.lastHitDmg = out;
  s.monster.hp = Math.max(0, s.monster.hp - out);
  s.hitFlash = 1;
  s.events.push(crit ? (manual ? 'clickcrit' : 'crit') : manual ? 'click' : 'hit');
  return out;
}

/** Slash hand (click on monster). Returns damage dealt. */ 
export function clickHit(s: IdleState, rng: Rng = Math.random): number {
  if (s.monster.hp <= 0) return 0;
  s.clicks++;
  // Charge Rage bar: enough RAGE_NEED to slash your hand to become furious
  if (s.rageT <= 0) {
    s.rage++;
    if (s.rage >= RAGE_NEED) {
      s.rage = 0;
      s.rageT = RAGE_TIME;
      s.events.push('rage');
    }
  }
  const dmg = roll(s, clickDamage(s) * (s.rageT > 0 ? 2 : 1), rng, true);
  checkKill(s);
  return dmg;
}

/** Automatic progression: monster health decreases with DPS, can critically strike every 0.25s. */ 
export function step(s: IdleState, dt: number, rng: Rng = Math.random): void {
  s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
  if (s.rageT > 0) {
    s.rageT = Math.max(0, s.rageT - dt);
    if (s.rageT === 0) s.events.push('rageEnd');
  }
  if (dt <= 0) return;
  let remain = dt;
  let guard = 0;
  while (remain > 0 && guard++ < 20) {
    const slice = Math.min(remain, 0.25);
    remain -= slice;
    if (s.monster.hp > 0) roll(s, dps(s) * slice * (s.rageT > 0 ? 2 : 1), rng, false);
    checkKill(s);
  }
}

function checkKill(s: IdleState) {
  if (s.monster.hp > 0) return;
  const m = s.monster;
  const gold = Math.round(m.gold * goldMult(s) * (s.rageT > 0 ? 1.5 : 1));
  s.gold += gold;
  s.totalGold += gold;
  s.lastKillGold = gold;
  s.kills++;
  if (m.boss) s.bossKills++;
  s.events.push(m.boss ? 'bosskill' : 'kill');
  s.stage++;
  s.monster = spawnMonster(s.stage);
  if (s.monster.boss) s.events.push('boss');
}

export function drainEvents(s: IdleState): string[] {
  const e = s.events;
  s.events = [];
  return e;
}

export function gameScore(s: IdleState): number {
  return s.totalGold + s.bossKills * 100 + s.stage * 5;
}

export function stageName(stage: number): string {
  return stage % BOSS_EVERY === 0 ? `FLOOR ${stage} · BOSS` : `FLOOR ${stage}`;
}
