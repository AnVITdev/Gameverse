// Pure logic MOBA: 3-lane map, towers, main house, soldiers, jungle/buff, 4 generals Q/W/E/R, AI, equipment.
// Does not depend on DOM — can be tested with vitest.
export type Team = 0 | 1;
export type Lane = 'top' | 'mid' | 'bot';
export type ChampKind = 'kiem' | 'phap' | 'xathu' | 'satthu';
export const ALL_KINDS: ChampKind[] = ['kiem', 'phap', 'xathu', 'satthu'];
export type UnitKind = 'champ' | 'minion' | 'tower' | 'base' | 'camp';

export const WORLD = 1600;
export const RED_BASE = { x: 150, y: 1450 };
export const BLUE_BASE = { x: 1450, y: 150 };
export const WAVE_EVERY = 20;
export const MAX_LEVEL = 15;

export interface SkillDef {
  key: string;
  name: string;
  icon: string;
  cd: number;
  mp: number;
  range: number;
  dmg: number;
  desc: string;
}

export interface ChampDef {
  name: string;
  emoji: string;
  color: string;
  role: string;
  hp: number;
  mp: number;
  atk: number;
  def: number;
  range: number;
  speed: number;
  skills: SkillDef[];
}

export const CHAMPS: Record<ChampKind, ChampDef> = {
  kiem: {
    name: 'Swordsman', emoji: '⚔️', color: '#ff7a59', role: 'Melee',
    hp: 640, mp: 220, atk: 58, def: 18, range: 78, speed: 168,
    skills: [
      { key: 'Q', name: 'Whirlwind Slash', icon: '🌀', cd: 4, mp: 30, range: 90, dmg: 34, desc: 'Slashes around you for area damage.' },
      { key: 'W', name: 'Sword Dash', icon: '💨', cd: 6, mp: 35, range: 150, dmg: 18, desc: 'Dashes forward, damaging along the path.' },
      { key: 'E', name: 'Iron Shield', icon: '🛡️', cd: 10, mp: 30, range: 0, dmg: 0, desc: 'Creates a shield that absorbs damage for 3 seconds.' },
      { key: 'R', name: 'Blade Spin', icon: '🌪️', cd: 32, mp: 80, range: 125, dmg: 78, desc: 'A powerful spinning area ultimate.' },
    ],
  },
  phap: {
    name: 'Mage', emoji: '🔮', color: '#9d6bff', role: 'Magic',
    hp: 520, mp: 320, atk: 52, def: 10, range: 300, speed: 158,
    skills: [
      { key: 'Q', name: 'Fireball', icon: '🔥', cd: 3, mp: 35, range: 330, dmg: 42, desc: 'Fires a long-range fireball dealing magic damage.' },
      { key: 'W', name: 'Frost Nova', icon: '❄️', cd: 8, mp: 45, range: 135, dmg: 16, desc: 'Freezes around you and slows enemies.' },
      { key: 'E', name: 'Blink', icon: '✨', cd: 9, mp: 40, range: 175, dmg: 0, desc: 'Instantly teleports in the chosen direction.' },
      { key: 'R', name: 'Meteor', icon: '☄️', cd: 38, mp: 100, range: 290, dmg: 92, desc: 'Calls a meteor down on the target point.' },
    ],
  },
  xathu: {
    name: 'Marksman', emoji: '🏹', color: '#4de2ff', role: 'Volley',
    hp: 540, mp: 240, atk: 60, def: 12, range: 285, speed: 162,
    skills: [
      { key: 'Q', name: 'Piercing Arrow', icon: '🎯', cd: 3.5, mp: 30, range: 360, dmg: 32, desc: 'An arrow that pierces multiple targets.' },
      { key: 'W', name: 'Speed Up', icon: '⚡', cd: 9, mp: 25, range: 0, dmg: 0, desc: '+40% run speed for 3 seconds.' },
      { key: 'E', name: 'Retreat', icon: '👟', cd: 9, mp: 35, range: 140, dmg: 0, desc: 'Quickly steps back to escape.' },
      { key: 'R', name: 'Arrow Rain', icon: '🏹', cd: 36, mp: 90, range: 300, dmg: 68, desc: 'Rains arrows on the target area.' },
    ],
  },
  satthu: {
    name: 'Assassin', emoji: '🗡️', color: '#ffd166', role: 'Assassinate',
    hp: 560, mp: 240, atk: 64, def: 11, range: 88, speed: 180,
    skills: [
      { key: 'Q', name: 'Shadow Step', icon: '🗡️', cd: 3.5, mp: 30, range: 120, dmg: 40, desc: 'Dashes to an enemy and slashes hard around you.' },
      { key: 'W', name: 'Darts', icon: '🎯', cd: 5, mp: 30, range: 320, dmg: 34, desc: 'Fires darts that pierce multiple targets.' },
      { key: 'E', name: 'Stealth', icon: '🌫️', cd: 12, mp: 40, range: 0, dmg: 0, desc: 'Melts into shadow: speed up and heal.' },
      { key: 'R', name: 'Soul Reap', icon: '💀', cd: 34, mp: 90, range: 110, dmg: 95, desc: 'A very strong slash around you that slows enemies.' },
    ],
  },
};

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  cost: number;
  atk: number;
  hp: number;
  def: number;
  speed: number;
  mp: number;
}
export const ITEMS: ItemDef[] = [
  { id: 'kiem', name: 'Iron Sword', icon: '⚔️', cost: 300, atk: 12, hp: 0, def: 0, speed: 0, mp: 0 },
  { id: 'giap', name: 'Steel Armor', icon: '🛡️', cost: 300, atk: 0, hp: 130, def: 10, speed: 0, mp: 0 },
  { id: 'gay', name: 'Magic Staff', icon: '🔮', cost: 340, atk: 14, hp: 0, def: 0, speed: 0, mp: 40 },
  { id: 'giay', name: 'Swift Boots', icon: '👟', cost: 260, atk: 0, hp: 30, def: 3, speed: 26, mp: 0 },
];

export interface Unit {
  id: number;
  kind: UnitKind;
  team: Team;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  range: number;
  speed: number;
  alive: boolean;
  atkCd: number;
  // champion
  champ?: ChampKind;
  lane?: Lane;
  wp?: number;
  lvl?: number;
  exp?: number;
  mp?: number;
  maxMp?: number;
  gold?: number;
  kills?: number;
  deaths?: number;
  skills?: number[];
  shield?: number;
  shieldT?: number;
  speedT?: number;
  slowT?: number;
  buffT?: number;
  respawn?: number;
  items?: number[];
  aiMode?: 'push' | 'fight' | 'retreat';
  faceX?: number;
  faceY?: number;
  // camp
  buff?: boolean;
  respawnAt?: number;
  // base / tower
  isBase?: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  team: Team;
  owner: number;
  dmg: number;
  life: number;
  r: number;
  color: string;
  pierce: boolean;
  hit: number[];
}
export interface AoE {
  x: number;
  y: number;
  r: number;
  team: Team;
  owner: number;
  dmg: number;
  life: number;
  maxLife: number;
  color: string;
  slow: number;
  tick?: number;
}
export type MobaEvent =
  | { type: 'kill'; killer: number; victim: number; victimKind: UnitKind; msg: string }
  | { type: 'tower'; team: Team; msg: string }
  | { type: 'camp'; team: Team; msg: string; buff: boolean }
  | { type: 'skill'; unit: number; slot: number }
  | { type: 'level'; unit: number; lvl: number }
  | { type: 'base'; winner: Team; msg: string }
  | { type: 'spawn'; msg: string };

export interface MobaInput {
  mx: number;
  my: number;
  aimX: number;
  aimY: number;
  cast: number | null;
  moveTo: { x: number; y: number } | null;
}

export interface MobaState {
  time: number;
  waveT: number;
  waveN: number;
  rng: () => number;
  units: Unit[];
  nextId: number;
  projectiles: Projectile[];
  aoes: AoE[];
  events: MobaEvent[];
  lanes: Record<Lane, { x: number; y: number }[]>;
  winner: Team | null;
  playerId: number;
  kills: [number, number];
  laneOf: Record<number, Lane>;
}

export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function buildLanes(): Record<Lane, { x: number; y: number }[]> {
  return {
    top: [{ ...RED_BASE }, { x: 150, y: 170 }, { ...BLUE_BASE }],
    mid: [{ ...RED_BASE }, { ...BLUE_BASE }],
    bot: [{ ...RED_BASE }, { x: 1450, y: 1450 }, { ...BLUE_BASE }],
  };
}

export function pointAt(path: { x: number; y: number }[], f: number): { x: number; y: number } {
  let total = 0;
  const segs: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const L = dist(path[i], path[i + 1]);
    segs.push(L);
    total += L;
  }
  let d = clamp(f, 0, 1) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const t = segs[i] > 0 ? d / segs[i] : 0;
      return { x: path[i].x + (path[i + 1].x - path[i].x) * t, y: path[i].y + (path[i + 1].y - path[i].y) * t };
    }
    d -= segs[i];
  }
  return { ...path[path.length - 1] };
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeChamp(s: MobaState, team: Team, kind: ChampKind, lane: Lane, isPlayer: boolean): Unit {
  const d = CHAMPS[kind];
  const base = team === 0 ? RED_BASE : BLUE_BASE;
  const u: Unit = {
    id: s.nextId++, kind: 'champ', team, x: base.x, y: base.y, r: 18,
    hp: d.hp, maxHp: d.hp, atk: d.atk, def: d.def, range: d.range, speed: d.speed,
    alive: true, atkCd: 0, champ: kind, lane, wp: team === 0 ? 0 : 2,
    lvl: 1, exp: 0, mp: d.mp, maxMp: d.mp, gold: 150, kills: 0, deaths: 0,
    skills: [0, 0, 0, 0], shield: 0, shieldT: 0, speedT: 0, slowT: 0, buffT: 0, respawn: 0,
    items: [], aiMode: 'push',
  };
  if (isPlayer) s.playerId = u.id;
  return u;
}

export function newMoba(seed = 1234567, playerKind: ChampKind = 'kiem'): MobaState {
  const s: MobaState = {
    time: 0, waveT: 3, waveN: 0, rng: mulberry(seed), units: [], nextId: 1,
    projectiles: [], aoes: [], events: [], lanes: buildLanes(), winner: null,
    playerId: 0, kills: [0, 0], laneOf: {},
  };
  // Bases
  for (const team of [0, 1] as Team[]) {
    const p = team === 0 ? RED_BASE : BLUE_BASE;
    s.units.push({
      id: s.nextId++, kind: 'base', team, x: p.x, y: p.y, r: 62, hp: 1400, maxHp: 1400,
      atk: 38, def: 22, range: 165, speed: 0, alive: true, atkCd: 0, isBase: true,
    });
  }
  // Towers: 2 per lane per team
  for (const lane of ['top', 'mid', 'bot'] as Lane[]) {
    const path = s.lanes[lane];
    for (const f of [0.2, 0.4]) {
      const p = pointAt(path, f);
      s.units.push({
        id: s.nextId++, kind: 'tower', team: 0, x: p.x, y: p.y, r: 30, hp: 720, maxHp: 720,
        atk: 86, def: 24, range: 190, speed: 0, alive: true, atkCd: 0,
      });
    }
    for (const f of [0.6, 0.8]) {
      const p = pointAt(path, f);
      s.units.push({
        id: s.nextId++, kind: 'tower', team: 1, x: p.x, y: p.y, r: 30, hp: 720, maxHp: 720,
        atk: 86, def: 24, range: 190, speed: 0, alive: true, atkCd: 0,
      });
    }
  }
  // Jungle camps (2 buff)
  const camps: [number, number, boolean][] = [
    [520, 880, true], [1080, 720, true], [760, 1140, false], [840, 460, false],
  ];
  for (const [x, y, buff] of camps) {
    s.units.push({
      id: s.nextId++, kind: 'camp', team: 1, x, y, r: 26, hp: buff ? 300 : 220, maxHp: buff ? 300 : 220,
      atk: 34, def: 8, range: 95, speed: 0, alive: true, atkCd: 0, buff, respawnAt: 0,
    });
  }
  // Champions: player + 2 ally AI vs 3 enemy AI
  const player = makeChamp(s, 0, playerKind, 'mid', true);
  s.units.push(player);
  s.laneOf[player.id] = 'mid';
  const allyKinds: ChampKind[] = ALL_KINDS.filter((k) => k !== playerKind);
  for (let i = 0; i < 2; i++) {
    const lane: Lane = i === 0 ? 'top' : 'bot';
    const u = makeChamp(s, 0, allyKinds[i], lane, false);
    s.units.push(u);
    s.laneOf[u.id] = lane;
  }
  const enemyPlan: [ChampKind, Lane][] = [['kiem', 'top'], ['phap', 'mid'], ['satthu', 'bot']];
  for (const [kind, lane] of enemyPlan) {
    const u = makeChamp(s, 1, kind, lane, false);
    s.units.push(u);
    s.laneOf[u.id] = lane;
  }
  for (const u of s.units) {
    if (u.kind === 'champ') u.wp = u.team === 0 ? 1 : s.lanes[u.lane ?? 'mid'].length - 2;
  }
  return s;
}

export const champs = (s: MobaState, team?: Team) =>
  s.units.filter((u) => u.kind === 'champ' && u.alive && (team === undefined || u.team === team));
export const playerUnit = (s: MobaState) => s.units.find((u) => u.id === s.playerId)!;
export const bases = (s: MobaState, team: Team) => s.units.find((u) => u.kind === 'base' && u.team === team)!;
export const towers = (s: MobaState, team?: Team) =>
  s.units.filter((u) => u.kind === 'tower' && u.alive && (team === undefined || u.team === team));

export function emit(s: MobaState, ev: MobaEvent) {
  s.events.push(ev);
  if (s.events.length > 40) s.events.splice(0, s.events.length - 40);
}

function label(u: Unit): string {
  if (u.kind === 'champ' && u.champ) return `${CHAMPS[u.champ].emoji} ${CHAMPS[u.champ].name}${u.id === 0 ? '' : ''}`;
  if (u.kind === 'tower') return '🗼 Tower';
  if (u.kind === 'base') return '🏰 Base';
  if (u.kind === 'camp') return u.buff ? '🐉 Jungle Buff' : '🐗 Jungle Monster';
  return u.team === 0 ? '🛡 Red Minions' : '⚔ Blue minions';
}

function gainExp(s: MobaState, u: Unit, amount: number) {
  if (u.kind !== 'champ' || !u.alive) return;
  u.exp = (u.exp ?? 0) + amount;
  while ((u.lvl ?? 1) < MAX_LEVEL) {
    const need = 100 + ((u.lvl ?? 1) - 1) * 80;
    if ((u.exp ?? 0) < need) break;
    u.exp = (u.exp ?? 0) - need;
    u.lvl = (u.lvl ?? 1) + 1;
    u.maxHp += 46;
    u.hp = Math.min(u.maxHp, u.hp + 46);
    u.atk += 6;
    u.maxMp = (u.maxMp ?? 200) + 16;
    u.mp = Math.min(u.maxMp, (u.mp ?? 0) + 16);
    u.def += 2;
    emit(s, { type: 'level', unit: u.id, lvl: u.lvl });
  }
}

export function applyDamage(s: MobaState, target: Unit, raw: number, attacker: Unit | null, color?: string) {
  if (!target.alive || s.winner !== null) return;
  let dmg = raw * (100 / (100 + Math.max(0, target.def)));
  if (target.shield && target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
    if (target.shield <= 0) target.shieldT = 0;
  }
  target.hp -= dmg;
  if (target.hp > 0) return;
  target.hp = 0;
  target.alive = false;
  const killer = attacker && attacker.kind === 'champ' ? attacker : null;
  if (target.kind === 'champ') {
    target.deaths = (target.deaths ?? 0) + 1;
    target.respawn = 6 + (target.lvl ?? 1) * 2;
    target.shield = 0;
    s.kills[target.team === 0 ? 1 : 0] += 1;
    if (killer && killer.team !== target.team) {
      killer.kills = (killer.kills ?? 0) + 1;
      killer.gold = (killer.gold ?? 0) + 300;
      gainExp(s, killer, 180);
    }
    emit(s, {
      type: 'kill', killer: killer ? killer.id : 0, victim: target.id, victimKind: 'champ',
      msg: `${label(target)}${killer ? ' was killed by ' + label(killer) : ' has fallen'}`,
    });
    void color;
  } else if (target.kind === 'minion') {
    if (killer) {
      killer.gold = (killer.gold ?? 0) + 24;
      gainExp(s, killer, 55);
      gainExp(s, killer, 0);
    }
    // nearby enemy champs share a little exp
    for (const c of champs(s, killer ? killer.team : target.team === 0 ? 1 : 0)) {
      if (c.id !== killer?.id && dist(c, target) < 420) gainExp(s, c, 18);
    }
    emit(s, { type: 'kill', killer: killer ? killer.id : 0, victim: target.id, victimKind: 'minion', msg: '' });
  } else if (target.kind === 'tower') {
    if (killer) {
      killer.gold = (killer.gold ?? 0) + 180;
      gainExp(s, killer, 120);
    }
    emit(s, { type: 'tower', team: target.team, msg: `🗼 Tower ${target.team === 0 ? 'Red' : 'Blue'} destroyed!` });
  } else if (target.kind === 'camp') {
    if (killer) {
      killer.gold = (killer.gold ?? 0) + (target.buff ? 90 : 55);
      gainExp(s, killer, target.buff ? 95 : 60);
      if (target.buff) killer.buffT = 12;
    }
    target.respawnAt = s.time + (target.buff ? 35 : 25);
    emit(s, { type: 'camp', team: killer ? killer.team : 0, buff: !!target.buff, msg: target.buff ? '🐉 Jungle buff slain — buff gained!' : '🐗 Jungle monster slain' });
  } else if (target.kind === 'base') {
    s.winner = target.team === 0 ? 1 : 0;
    emit(s, { type: 'base', winner: s.winner, msg: `🏆 Base ${target.team === 0 ? 'Red' : 'Blue'} destroyed! ${s.winner === 0 ? 'Red Team' : 'Blue Team'} wins!` });
  }
}

function dirTo(from: { x: number; y: number }, tx: number, ty: number): { x: number; y: number; len: number } {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, len };
}

function dash(s: MobaState, u: Unit, dx: number, dy: number, d: number) {
  u.x = clamp(u.x + dx * d, 30, WORLD - 30);
  u.y = clamp(u.y + dy * d, 30, WORLD - 30);
  void s;
}

/** Cast skill slot 0..3 of champion u toward world point (tx, ty). Returns true if cast. */
export function castSkill(s: MobaState, u: Unit, slot: number, tx: number, ty: number): boolean {
  if (!u.alive || u.kind !== 'champ' || !u.champ || s.winner !== null) return false;
  const def = CHAMPS[u.champ];
  const sk = def.skills[slot];
  if (!sk) return false;
  if ((u.skills?.[slot] ?? 0) > 0) return false;
  const lvl = u.lvl ?? 1;
  const mpCost = u.buffT && u.buffT > 0 ? sk.mp * 0.6 : sk.mp;
  if ((u.mp ?? 0) < mpCost) return false;
  u.mp = (u.mp ?? 0) - mpCost;
  u.skills![slot] = sk.cd;
  const dir = dirTo(u, tx, ty);
  const baseDmg = sk.dmg + lvl * (slot === 3 ? 14 : 7);
  const hits = (r: number, dmg: number, at: { x: number; y: number }, slow = 0) => {
    for (const e of s.units) {
      if (!e.alive || e.team === u.team) continue;
      if (dist(e, at) <= r + e.r) {
        applyDamage(s, e, dmg, u);
        if (slow > 0 && e.kind === 'champ') e.slowT = slow;
      }
    }
  };
  if (u.champ === 'kiem') {
    if (slot === 0) hits(90, baseDmg, u);
    else if (slot === 1) {
      const from = { x: u.x, y: u.y };
      dash(s, u, dir.x, dir.y, 140);
      for (const e of s.units) {
        if (!e.alive || e.team === u.team) continue;
        // distance to the dash segment
        const t = clamp(((e.x - from.x) * dir.x + (e.y - from.y) * dir.y) / 140, 0, 1);
        const px = from.x + dir.x * t * 140;
        const py = from.y + dir.y * t * 140;
        if (Math.hypot(e.x - px, e.y - py) <= 55 + e.r) applyDamage(s, e, baseDmg, u);
      }
    } else if (slot === 2) {
      u.shield = 45 + lvl * 12;
      u.shieldT = 3;
    } else hits(125, baseDmg, u);
  } else if (u.champ === 'phap') {
    if (slot === 0) {
      s.projectiles.push({ x: u.x, y: u.y, vx: dir.x * 430, vy: dir.y * 430, team: u.team, owner: u.id, dmg: baseDmg, life: 0.78, r: 11, color: '#ff9d4d', pierce: false, hit: [] });
    } else if (slot === 1) hits(135, baseDmg, u, 2.5);
    else if (slot === 2) dash(s, u, dir.x, dir.y, 170);
    else {
      const r = Math.min(260, dir.len);
      const at = { x: clamp(u.x + dir.x * r, 30, WORLD - 30), y: clamp(u.y + dir.y * r, 30, WORLD - 30) };
      s.aoes.push({ x: at.x, y: at.y, r: 140, team: u.team, owner: u.id, dmg: baseDmg, life: 0.55, maxLife: 0.55, color: '#b14bff', slow: 0 });
    }
  } else if (u.champ === 'xathu') {
    if (slot === 0) {
      s.projectiles.push({ x: u.x, y: u.y, vx: dir.x * 640, vy: dir.y * 640, team: u.team, owner: u.id, dmg: baseDmg, life: 0.58, r: 8, color: '#4de2ff', pierce: true, hit: [] });
    } else if (slot === 1) u.speedT = 3;
    else if (slot === 2) dash(s, u, -dir.x, -dir.y, 135);
    else {
      const r = Math.min(280, dir.len);
      const at = { x: clamp(u.x + dir.x * r, 30, WORLD - 30), y: clamp(u.y + dir.y * r, 30, WORLD - 30) };
      s.aoes.push({ x: at.x, y: at.y, r: 130, team: u.team, owner: u.id, dmg: baseDmg, life: 0.55, maxLife: 0.55, color: '#3df5ff', slow: 0 });
    }
  } else {
    // Assassin: Shadow (rush + slash), Dart (pierce), Stealth (speed up + heal), Soul Slayer (wide area + slow)
    if (slot === 0) {
      dash(s, u, dir.x, dir.y, 105);
      hits(80, baseDmg, u);
    } else if (slot === 1) {
      s.projectiles.push({ x: u.x, y: u.y, vx: dir.x * 620, vy: dir.y * 620, team: u.team, owner: u.id, dmg: baseDmg, life: 0.52, r: 7, color: '#ffd166', pierce: true, hit: [] });
    } else if (slot === 2) {
      u.speedT = 3.6;
      u.hp = Math.min(u.maxHp, u.hp + 50 + lvl * 12);
    } else hits(120, baseDmg, u, 1.6);
  }
  emit(s, { type: 'skill', unit: u.id, slot });
  return true;
}

export function buyItem(s: MobaState, u: Unit, idx: number): boolean {
  if (!u.alive || u.kind !== 'champ' || s.winner !== null) return false;
  const it = ITEMS[idx];
  if (!it) return false;
  const items = u.items ?? [];
  if (items.length >= 6 || (u.gold ?? 0) < it.cost) return false;
  u.gold = (u.gold ?? 0) - it.cost;
  items.push(idx);
  u.items = items;
  u.atk += it.atk;
  u.def += it.def;
  u.maxHp += it.hp;
  u.hp = Math.min(u.maxHp, u.hp + it.hp);
  u.maxMp = (u.maxMp ?? 0) + it.mp;
  u.mp = Math.min(u.maxMp, (u.mp ?? 0) + it.mp);
  u.speed += it.speed;
  return true;
}

function nearestEnemy(s: MobaState, u: Unit, maxDist: number, prefer?: UnitKind[]): Unit | null {
  let best: Unit | null = null;
  let bd = maxDist;
  for (const e of s.units) {
    if (!e.alive || e.team === u.team) continue;
    if (e.kind === 'base' || e.kind === 'camp') {
      if (prefer && !prefer.includes(e.kind)) continue;
    }
    const d = dist(u, e) - e.r;
    const w = prefer && prefer.includes(e.kind) ? d - 60 : d;
    if (w < bd) {
      bd = w;
      best = e;
    }
  }
  return best;
}

function basicAttack(s: MobaState, u: Unit, target: Unit) {
  if (u.kind === 'champ') {
    if (u.range <= 100) {
      applyDamage(s, target, u.atk, u);
    } else {
      const d = dirTo(u, target.x, target.y);
      const speed = u.champ === 'xathu' ? 700 : 560;
      const life = Math.min(1.2, u.range / speed);
      s.projectiles.push({ x: u.x, y: u.y, vx: d.x * speed, vy: d.y * speed, team: u.team, owner: u.id, dmg: u.atk, life, r: u.champ === 'phap' ? 9 : 6, color: CHAMPS[u.champ!].color, pierce: false, hit: [] });
    }
  } else {
    applyDamage(s, target, u.atk, u);
  }
}

function towerOrMinionAttack(s: MobaState, u: Unit, target: Unit, projectile: boolean) {
  if (projectile) {
    const d = dirTo(u, target.x, target.y);
    const speed = u.kind === 'tower' ? 620 : 520;
    s.projectiles.push({ x: u.x, y: u.y, vx: d.x * speed, vy: d.y * speed, team: u.team, owner: u.id, dmg: u.atk, life: Math.min(1.4, u.range / speed + 0.15), r: u.kind === 'tower' ? 8 : 5, color: u.team === 0 ? '#ff8a6b' : '#6bb6ff', pierce: false, hit: [] });
  } else applyDamage(s, target, u.atk, u);
}

function respawnChamp(u: Unit) {
  const base = u.team === 0 ? RED_BASE : BLUE_BASE;
  u.x = base.x;
  u.y = base.y;
  u.alive = true;
  u.hp = u.maxHp;
  u.mp = u.maxMp ?? 200;
  u.shield = 0;
  u.shieldT = 0;
  u.slowT = 0;
  u.aiMode = 'push';
  u.wp = u.team === 0 ? 1 : 1;
}

function updateChamp(s: MobaState, u: Unit, dt: number, input: MobaInput | null) {
  const base = u.team === 0 ? RED_BASE : BLUE_BASE;
  const isPlayer = input !== null && u.id === s.playerId;
  // timers
  for (let i = 0; i < 4; i++) if ((u.skills?.[i] ?? 0) > 0) u.skills![i] = Math.max(0, u.skills![i] - dt);
  if (u.shieldT && u.shieldT > 0) {
    u.shieldT -= dt;
    if (u.shieldT <= 0) u.shield = 0;
  }
  if (u.speedT && u.speedT > 0) u.speedT = Math.max(0, u.speedT - dt);
  if (u.slowT && u.slowT > 0) u.slowT = Math.max(0, u.slowT - dt);
  if (u.buffT && u.buffT > 0) u.buffT = Math.max(0, u.buffT - dt);
  u.gold = (u.gold ?? 0) + dt * 3;
  const regen = u.buffT && u.buffT > 0 ? 2 : 1;
  u.mp = Math.min(u.maxMp ?? 200, (u.mp ?? 0) + dt * (5 * regen));
  // heal at own base
  if (dist(u, base) < 170) {
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.06 * dt);
    u.mp = Math.min(u.maxMp ?? 200, (u.mp ?? 0) + 22 * dt);
  }

  const atkSpeed = u.speed * (u.speedT && u.speedT > 0 ? 1.4 : 1) * (u.slowT && u.slowT > 0 ? 0.55 : 1);
  let vx = 0;
  let vy = 0;
  let target: Unit | null = null;

  if (isPlayer) {
    vx = input!.mx;
    vy = input!.my;
    if (input!.moveTo) {
      const d = dirTo(u, input!.moveTo.x, input!.moveTo.y);
      if (d.len > 14) {
        vx = d.x;
        vy = d.y;
      }
    }
    const l = Math.hypot(vx, vy);
    if (l > 1) {
      vx /= l;
      vy /= l;
    }
    if (input!.cast !== null) {
      castSkill(s, u, input!.cast, input!.aimX, input!.aimY);
    }
    target = nearestEnemy(s, u, u.range + 6, ['champ', 'minion', 'tower', 'camp', 'base']);
  } else {
    // ----- Friendly/Enemy AI -----
    const lowHp = u.hp < u.maxHp * 0.32;
    const safeHp = u.hp > u.maxHp * 0.82;
    if (u.aiMode === 'retreat' && safeHp) u.aiMode = 'push';
    if (lowHp) u.aiMode = 'retreat';
    if (u.aiMode === 'retreat') {
      const d = dirTo(u, base.x, base.y);
      const atBase = dist(u, base) < 150;
      if (!atBase) {
        vx = d.x;
        vy = d.y;
      }
      // use escape skill when chased
      const chase = nearestEnemy(s, u, 230, ['champ']);
      if (chase) {
        const away = dirTo(chase, u.x, u.y);
        if (u.champ === 'kiem' && (u.skills?.[1] ?? 0) <= 0 && (u.mp ?? 0) >= 35) castSkill(s, u, 1, u.x + away.x * 100, u.y + away.y * 100);
        else if (u.champ === 'phap' && (u.skills?.[2] ?? 0) <= 0 && (u.mp ?? 0) >= 40) castSkill(s, u, 2, u.x + away.x * 100, u.y + away.y * 100);
        else if (u.champ === 'xathu') {
          if ((u.skills?.[2] ?? 0) <= 0 && (u.mp ?? 0) >= 35) castSkill(s, u, 2, u.x + away.x * 100, u.y + away.y * 100);
          else if ((u.skills?.[1] ?? 0) <= 0 && (u.mp ?? 0) >= 25) castSkill(s, u, 1, u.x + away.x * 100, u.y + away.y * 100);
        } else if (u.champ === 'satthu') {
          if ((u.skills?.[2] ?? 0) <= 0 && (u.mp ?? 0) >= 40) castSkill(s, u, 2, u.x + away.x * 100, u.y + away.y * 100);
        }
      }
    } else {
      const lane = u.lane ?? 'mid';
      const path = s.lanes[lane];
      const dirIdx = u.team === 0 ? 1 : -1;
      // pick target: enemy champ in 300 first, else enemy in range+80
      const enemyChamp = nearestEnemy(s, u, 320, ['champ']);
      const near = nearestEnemy(s, u, u.range + 90, ['champ', 'minion', 'tower', 'camp', 'base']);
      target = near;
      if (enemyChamp && (enemyChamp.hp < enemyChamp.maxHp * 0.6 || (u.team === enemyChamp.team ? false : true)) && dist(u, base) < 900) {
        // fight enemy champion if close or advantageous
        if (dist(u, enemyChamp) < 320) target = target && target.kind !== 'champ' && target.kind !== 'tower' ? enemyChamp : target ?? enemyChamp;
      }
      if (target && target.kind === 'camp' && !enemyChamp) target = near;
      // skill usage
      const castIf = (slot: number, maxRange: number, minMp = 0) => {
        const sk = CHAMPS[u.champ!].skills[slot];
        if ((u.skills?.[slot] ?? 0) <= 0 && (u.mp ?? 0) >= sk.mp + minMp && target && dist(u, target) <= maxRange) {
          const aim = target;
          return castSkill(s, u, slot, aim.x, aim.y);
        }
        return false;
      };
      if (target && target.team !== u.team) {
        const isChamp = target.kind === 'champ';
        if (isChamp) {
          if ((u.skills?.[3] ?? 0) <= 0) castIf(3, CHAMPS[u.champ!].skills[3].range, 10);
          if ((u.skills?.[0] ?? 0) <= 0) castIf(0, CHAMPS[u.champ!].skills[0].range + 20);
          if (u.champ === 'kiem' && (u.skills?.[1] ?? 0) <= 0 && dist(u, target) > 100 && dist(u, target) < 220) castIf(1, 220);
          if (u.champ === 'phap' || u.champ === 'xathu') {
            if ((u.champ === 'phap' ? 1 : 0) === 1 && (u.skills?.[1] ?? 0) <= 0 && dist(u, target) < 150) castIf(1, 150);
          }
        } else if (target.kind === 'tower' || target.kind === 'base') {
          // poke tower with long range skills only if no minions in front
          const skR = CHAMPS[u.champ!].skills[3];
          if ((u.skills?.[3] ?? 0) <= 0 && dist(u, target) < skR.range - 20) castIf(3, skR.range);
          const sk0 = CHAMPS[u.champ!].skills[0];
          if (u.range > 150 && (u.skills?.[0] ?? 0) <= 0 && dist(u, target) < sk0.range - 20) castIf(0, sk0.range);
        }
        const wantRange = u.range * 0.85;
        if (dist(u, target) > wantRange) {
          const d = dirTo(u, target.x, target.y);
          vx = d.x;
          vy = d.y;
        }
      } else {
        // push lane along waypoints
        let wp = u.wp ?? (u.team === 0 ? 1 : path.length - 2);
        const dToWp = path[clamp(wp, 0, path.length - 1)];
        if (dist(u, dToWp) < 30) {
          wp = clamp(wp + dirIdx, 0, path.length - 1);
          u.wp = wp;
        }
        const to = path[clamp(wp, 0, path.length - 1)];
        const d = dirTo(u, to.x, to.y);
        // safety: don't walk into enemy tower alone
        const enemyTower = s.units.find((e) => e.kind === 'tower' && e.alive && e.team !== u.team && dist(e, to) < 200 && dist(e, u) > 170);
        if (enemyTower && !s.units.some((m) => m.kind === 'minion' && m.alive && m.team === u.team && dist(m, enemyTower) < 160)) {
          vx = 0;
          vy = 0;
          // kill camp if idle
          const camp = s.units.find((e) => e.kind === 'camp' && e.alive && dist(e, u) < 300);
          if (camp && !nearestEnemy(s, u, 190, ['champ', 'minion'])) {
            const dc = dirTo(u, camp.x, camp.y);
            if (dist(u, camp) > u.range * 0.8) {
              vx = dc.x;
              vy = dc.y;
            } else target = camp;
          }
        } else if (d.len > 6) {
          vx = d.x;
          vy = d.y;
        }
        // also attack nearby enemy minions/camps while moving
        const side = nearestEnemy(s, u, u.range * 0.92, ['minion', 'camp']);
        if (side && !target) target = side;
      }
    }
    // collision avoid with allies not needed; keep simple
  }

  // movement
  if (vx !== 0 || vy !== 0) {
    u.x = clamp(u.x + vx * atkSpeed * dt, 26, WORLD - 26);
    u.y = clamp(u.y + vy * atkSpeed * dt, 26, WORLD - 26);
  }
  // keep player inside lanes-ish? free movement in world.

  // basic attack
  if (u.atkCd > 0) u.atkCd -= dt;
  if (target && target.alive && target.team !== u.team && u.atkCd <= 0 && dist(u, target) - target.r <= u.range) {
    u.atkCd = u.champ === 'satthu' ? 0.8 : u.champ === 'xathu' ? 0.85 : u.champ === 'kiem' ? 0.95 : 1.05;
    basicAttack(s, u, target);
  }
  // facing for rendering
  if (vx !== 0 || vy !== 0) u.faceX = vx;
  if (vx !== 0 || vy !== 0) u.faceY = vy;
  void isPlayer;
}

function updateMinion(s: MobaState, u: Unit, dt: number) {
  const lane = u.lane ?? 'mid';
  const path = s.lanes[lane];
  const dirIdx = u.team === 0 ? 1 : -1;
  let wp = u.wp ?? (u.team === 0 ? 1 : path.length - 2);
  if (u.atkCd > 0) u.atkCd -= dt;
  let target: Unit | null = null;
  let bd = 150;
  for (const e of s.units) {
    if (!e.alive || e.team === u.team || e.kind === 'camp') continue;
    const d = dist(u, e) - e.r;
    const w = e.kind === 'champ' ? d + 40 : d;
    if (w < bd) {
      bd = w;
      target = e;
    }
  }
  if (target) {
    if (dist(u, target) - target.r > u.range * 0.8) {
      const d = dirTo(u, target.x, target.y);
      u.x = clamp(u.x + d.x * u.speed * dt, 26, WORLD - 26);
      u.y = clamp(u.y + d.y * u.speed * dt, 26, WORLD - 26);
    } else if (u.atkCd <= 0) {
      u.atkCd = 1.1;
      basicAttack(s, u, target);
    }
  } else {
    let goal = path[clamp(wp, 0, path.length - 1)];
    if (dist(u, goal) < 26) {
      wp = clamp(wp + dirIdx, 0, path.length - 1);
      u.wp = wp;
      goal = path[wp];
    }
    const d = dirTo(u, goal.x, goal.y);
    if (d.len > 4) {
      u.x = clamp(u.x + d.x * u.speed * dt, 26, WORLD - 26);
      u.y = clamp(u.y + d.y * u.speed * dt, 26, WORLD - 26);
    }
  }
}

function updateStructure(s: MobaState, u: Unit, dt: number) {
  if (u.atkCd > 0) u.atkCd -= dt;
  if (u.kind !== 'tower' && u.kind !== 'base') return;
  // towers focus minions first
  let best: Unit | null = null;
  let bd = u.range;
  for (const e of s.units) {
    if (!e.alive || e.team === u.team || e.kind === 'camp' || e.kind === 'base') continue;
    const d = dist(u, e) - e.r;
    const w = e.kind === 'minion' ? d : d + 120;
    if (w < bd) {
      bd = w;
      best = e;
    }
  }
  if (best && u.atkCd <= 0) {
    u.atkCd = u.kind === 'base' ? 1.2 : 0.95;
    towerOrMinionAttack(s, u, best, true);
  }
}

function updateCamp(s: MobaState, u: Unit, dt: number) {
  if (!u.alive) {
    if (s.time >= (u.respawnAt ?? 0)) {
      u.alive = true;
      u.hp = u.maxHp;
    }
    return;
  }
  if (u.atkCd > 0) u.atkCd -= dt;
  const target = champs(s, u.team === 0 ? 1 : 0).find((c) => dist(c, u) <= u.range + c.r);
  if (target && u.atkCd <= 0) {
    u.atkCd = 1.3;
    applyDamage(s, target, u.atk, null);
  }
  void dt;
}

function spawnWave(s: MobaState) {
  s.waveN++;
  for (const lane of ['top', 'mid', 'bot'] as Lane[]) {
    const path = s.lanes[lane];
    for (const team of [0, 1] as Team[]) {
      const dirIdx = team === 0 ? 1 : -1;
      const path2 = team === 0 ? path : [...path].reverse();
      const startIdx = 0;
      for (let i = 0; i < 3; i++) {
        const p0 = path2[Math.min(1, path2.length - 1)];
        const u: Unit = {
          id: s.nextId++, kind: 'minion', team, lane,
          x: p0.x + (i - 1) * 22 * (team === 0 ? 0 : 1), y: p0.y + (i - 1) * 16, r: 11,
          hp: 190 + s.waveN * 8, maxHp: 190 + s.waveN * 8, atk: 26 + s.waveN * 1.5, def: 4, range: 46, speed: 74,
          alive: true, atkCd: i * 0.15, wp: startIdx,
        };
        // spread minions in a small file behind their base
        if (team === 0) {
          u.x = RED_BASE.x + (i - 1) * 20;
          u.y = RED_BASE.y - 34 - i * 8;
          u.wp = lane === 'mid' ? 0 : 0;
          u.x = RED_BASE.x + (lane === 'top' ? (i - 1) * 26 : lane === 'bot' ? 0 : (i - 1) * 12);
          u.y = RED_BASE.y + (lane === 'bot' ? (i - 1) * 26 : lane === 'top' ? 0 : (i - 1) * 12) - 40;
        } else {
          u.x = BLUE_BASE.x + (lane === 'top' ? 0 : lane === 'bot' ? (i - 1) * 26 : (i - 1) * 12);
          u.y = BLUE_BASE.y + (lane === 'top' ? (i - 1) * 26 : lane === 'bot' ? 0 : (i - 1) * 12) + 40;
          u.wp = path2.length - 1;
        }
        // set wp index in original path coords
        u.wp = team === 0 ? Math.min(1, path.length - 1) : Math.max(path.length - 2, 0);
        void dirIdx;
        s.units.push(u);
      }
    }
  }
  emit(s, { type: 'spawn', msg: `⚔ Minion wave #${s.waveN} spawned!` });
}

function updateProjectiles(s: MobaState, dt: number) {
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const p = s.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    let dead = p.life <= 0 || p.x < 0 || p.y < 0 || p.x > WORLD || p.y > WORLD;
    if (!dead) {
      for (const e of s.units) {
        if (!e.alive || e.team === p.team) continue;
        if (p.hit.includes(e.id)) continue;
        if (dist(p, e) > e.r + p.r) continue;
        const owner = s.units.find((u) => u.id === p.owner) ?? null;
        applyDamage(s, e, p.dmg, owner);
        p.hit.push(e.id);
        if (!p.pierce) {
          dead = true;
          break;
        }
      }
    }
    if (dead) s.projectiles.splice(i, 1);
  }
}

function updateAoes(s: MobaState, dt: number) {
  for (let i = s.aoes.length - 1; i >= 0; i--) {
    const a = s.aoes[i];
    if (a.tick === undefined) {
      a.tick = 1;
      const owner = s.units.find((u) => u.id === a.owner) ?? null;
      for (const e of s.units) {
        if (!e.alive || e.team === a.team) continue;
        if (dist(a, e) <= a.r + e.r) {
          applyDamage(s, e, a.dmg, owner);
          if (a.slow > 0 && e.kind === 'champ') e.slowT = a.slow;
        }
      }
    }
    a.life -= dt;
    if (a.life <= 0) s.aoes.splice(i, 1);
  }
}

/** Main simulation step. input = null for AI-only simulation (tests). */
export function stepMoba(s: MobaState, dt: number, input: MobaInput | null): MobaEvent[] {
  s.events = [];
  if (s.winner !== null) return s.events;
  dt = Math.min(dt, 0.05);
  s.time += dt;
  // waves
  s.waveT -= dt;
  if (s.waveT <= 0) {
    s.waveT = WAVE_EVERY;
    spawnWave(s);
  }
  // respawn dead champions
  for (const u of s.units) {
    if (u.kind === 'champ' && !u.alive) {
      u.respawn = (u.respawn ?? 0) - dt;
      if ((u.respawn ?? 0) <= 0) respawnChamp(u);
    }
  }
  // update units
  for (const u of s.units) {
    if (u.kind === 'champ') {
      if (u.alive) updateChamp(s, u, dt, u.id === s.playerId ? input : null);
    } else if (u.kind === 'minion') {
      if (u.alive) updateMinion(s, u, dt);
    } else if (u.kind === 'tower' || u.kind === 'base') {
      if (u.alive) updateStructure(s, u, dt);
    } else if (u.kind === 'camp') updateCamp(s, u, dt);
  }
  // remove dead minions
  s.units = s.units.filter((u) => !(u.kind === 'minion' && !u.alive));
  updateProjectiles(s, dt);
  updateAoes(s, dt);
  return s.events;
}

export const emptyInput = (): MobaInput => ({ mx: 0, my: 0, aimX: 0, aimY: 0, cast: null, moveTo: null });

export function teamScore(s: MobaState, team: Team) {
  const cs = champs(s, team);
  return {
    kills: cs.reduce((a, c) => a + (c.kills ?? 0), 0),
    deaths: cs.reduce((a, c) => a + (c.deaths ?? 0), 0),
    gold: cs.reduce((a, c) => a + Math.floor(c.gold ?? 0), 0),
  };
}
