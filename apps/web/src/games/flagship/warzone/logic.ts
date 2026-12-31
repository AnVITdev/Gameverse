// Warzone: Great War — pure logic: 2400m open battlefield, 2-sided infantry (Blue vs Red),
// 3 capture points A/B/C, tickets, controllable tanks, ballistics/guns,
// grenades, items, AI teammates/enemies/enemy tanks, day-night battlefield dust.

export type Team = 'blue' | 'red';
export const otherTeam = (t: Team): Team => (t === 'blue' ? 'red' : 'blue');

export const WORLD = 2400;
export const PLAYER_R = 13;
export const SOLDIER_R = 13;
export const TANK_R = 32;
export const SOLDIER_HP = 100;
export const TANK_HP = 420;
export const HQ_HP = 700;
export const TICKETS_START = 220;
export const CAPTURE_R = 135;
export const DAY_LEN = 210;
export const RESPAWN_SOLDIER = 5;
export const RESPAWN_TANK = 18;
export const PICKUP_RESPAWN = 14;

export interface WeaponDef {
  id: string; name: string; icon: string;
  dmg: number; rate: number; mag: number; reload: number;
  range: number; speed: number; spread: number; pierce: number; reserveStart: number;
}
export const WEAPONS: WeaponDef[] = [
  { id: 'rifle', name: 'AK-Neon Rifle', icon: '🔫', dmg: 17, rate: 0.15, mag: 30, reload: 1.35, range: 580, speed: 1020, spread: 0.035, pierce: 0, reserveStart: 150 },
  { id: 'smg', name: 'Viper SMG', icon: '💨', dmg: 11, rate: 0.075, mag: 42, reload: 1.2, range: 400, speed: 980, spread: 0.09, pierce: 0, reserveStart: 210 },
  { id: 'sniper', name: 'Longshot Sniper', icon: '🎯', dmg: 88, rate: 1.05, mag: 5, reload: 2.2, range: 900, speed: 1500, spread: 0.002, pierce: 1, reserveStart: 25 },
];
export const SHELL_DMG = 95;
export const SHELL_SPEED = 660;
export const SHELL_RATE = 1.15;
export const GRENADE_DMG = 78;
export const GRENADE_RADIUS = 118;

export interface Obstacle {
  x: number; y: number; w: number; h: number;
  kind: 'ruin' | 'bunker' | 'tower' | 'sandbag' | 'crate' | 'hqblue' | 'hqred';
  solid: boolean; blockSight: boolean; hue: number;
}

function ob(x: number, y: number, w: number, h: number, kind: Obstacle['kind'], hue = 80): Obstacle {
  const blockSight = kind === 'ruin' || kind === 'hqblue' || kind === 'hqred' || kind === 'tower';
  return { x, y, w, h, kind, solid: true, blockSight, hue };
}

export const OBSTACLES: Obstacle[] = [
  // Barracks for 2 factions (high storey, faction flags)
  ob(70, 1010, 190, 380, 'hqblue', 212),
  ob(2140, 1010, 190, 380, 'hqred', 4),
  // Center town around point B (except middle square)
  ob(1000, 860, 150, 115, 'ruin', 36), ob(1250, 860, 150, 115, 'ruin', 210),
  ob(1000, 1425, 150, 115, 'ruin', 150), ob(1250, 1425, 150, 115, 'ruin', 280),
  ob(1120, 700, 160, 90, 'ruin', 90),
  // Northern village
  ob(730, 400, 175, 120, 'ruin', 48), ob(1060, 340, 150, 105, 'ruin', 200), ob(1400, 420, 175, 115, 'ruin', 130),
  ob(900, 610, 110, 80, 'crate', 30),
  // Southern warehouse
  ob(730, 1880, 175, 115, 'ruin', 24), ob(1060, 1945, 150, 100, 'ruin', 180), ob(1400, 1870, 175, 110, 'ruin', 60),
  // Ruins of 2 wings
  ob(410, 620, 135, 100, 'ruin', 300), ob(410, 1780, 135, 100, 'ruin', 160),
  ob(1855, 620, 135, 100, 'ruin', 44), ob(1855, 1780, 135, 100, 'ruin', 260),
  // Shelter around 3 points
  ob(545, 1000, 150, 36, 'bunker', 90), ob(545, 1364, 150, 36, 'bunker', 90),
  ob(1125, 1000, 150, 36, 'bunker', 90), ob(1125, 1364, 150, 36, 'bunker', 90),
  ob(1705, 1000, 150, 36, 'bunker', 90), ob(1705, 1364, 150, 36, 'bunker', 90),
  // Sandbags block the entrance to the point
  ob(500, 1188, 26, 96, 'sandbag', 42), ob(694, 1188, 26, 96, 'sandbag', 42),
  ob(1080, 1188, 26, 96, 'sandbag', 42), ob(1294, 1188, 26, 96, 'sandbag', 42),
  ob(1660, 1188, 26, 96, 'sandbag', 42), ob(1854, 1188, 26, 96, 'sandbag', 42),
  // Watchtowers at 4 corners of the battlefield
  ob(503, 503, 46, 46, 'tower', 100), ob(1851, 503, 46, 46, 'tower', 100),
  ob(503, 1851, 46, 46, 'tower', 100), ob(1851, 1851, 46, 46, 'tower', 100),
  // Wooden crate / broken car park
  ob(880, 1046, 38, 38, 'crate', 32), ob(1482, 1316, 38, 38, 'crate', 32),
  ob(690, 1330, 38, 38, 'crate', 32), ob(1672, 1046, 38, 38, 'crate', 32),
  ob(880, 1516, 38, 38, 'crate', 32), ob(1482, 1046, 38, 38, 'crate', 32),
  ob(330, 760, 38, 38, 'crate', 32), ob(2032, 1602, 38, 38, 'crate', 32),
  ob(2032, 760, 38, 38, 'crate', 32), ob(330, 1602, 38, 38, 'crate', 32),
];
{}export const POINTS_DEF = [
  { id: 'A', x: 620, y: 1200 },
  { id: 'B', x: 1200, y: 1200 },
  { id: 'C', x: 1780, y: 1200 },
];
export const HQ_BLUE_RECT = OBSTACLES[0];
export const HQ_RED_RECT = OBSTACLES[1];
export const BLUE_SPAWN = { x: 345, y: 1200 };
export const RED_SPAWN = { x: 2055, y: 1200 };
export const PLAYER_TANK_SPAWN = { x: 475, y: 1200, ang: 0 };

export function pointInObstacle(x: number, y: number, pad = 0): Obstacle | null {
  for (const b of OBSTACLES) {
    if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) return b;
  }
  return null;
}
export function hitSolid(x: number, y: number, r: number): Obstacle | null {
  for (const b of OBSTACLES) {
    if (x + r < b.x || x - r > b.x + b.w || y + r < b.y || y - r > b.y + b.h) continue;
    const nx = Math.max(b.x, Math.min(x, b.x + b.w));
    const ny = Math.max(b.y, Math.min(y, b.y + b.h));
    if ((nx - x) ** 2 + (ny - y) ** 2 < r * r) return b;
  }
  return null;
}
/** Push the circle away from the solid obstruction; return {x,y,hit}. */ 
export function resolveCircle(x: number, y: number, r: number): { x: number; y: number; hit: boolean } {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of OBSTACLES) {
      const nx = Math.max(b.x, Math.min(x, b.x + b.w));
      const ny = Math.max(b.y, Math.min(y, b.y + b.h));
      let dx = x - nx, dy = y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        x = nx + (dx / d) * r;
        y = ny + (dy / d) * r;
      } else {
        const dl = x - b.x, dr = b.x + b.w - x, dt = y - b.y, db = b.y + b.h - y;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) x = b.x - r;
        else if (m === dr) x = b.x + b.w + r;
        else if (m === dt) y = b.y - r;
        else y = b.y + b.h + r;
      }
      dx = 0; dy = 0;
    }
  }
  x = Math.max(r, Math.min(WORLD - r, x));
  y = Math.max(r, Math.min(WORLD - r, y));
  return { x, y, hit };
}
/** Is the line x1,y1→x2,y2 covered by houses/high spots (AI aiming). */ 
export function hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(d / 22));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const b = pointInObstacle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 0);
    if (b && b.blockSight) return false;
  }
  return true;
}
/** Night degree 0 (dusty day) → 1 (night). clock 0 = 06:00 sunset, 0.5 = 18:00 sunset. */ 
export function nightFactor(clock: number): number {
  const c = ((clock % 1) + 1) % 1;
  if (c < 0.42) return 0;
  if (c < 0.55) return (c - 0.42) / 0.13;
  if (c < 0.88) return 1;
  return 1 - (c - 0.88) / 0.12;
}

// ---------- entity ----------
export interface Soldier {
  id: number; name: string; team: Team; isPlayer: boolean;
  x: number; y: number; vx: number; vy: number; ang: number;
  hp: number; maxHp: number; armor: number; alive: boolean; respawnT: number; lastHurtT: number;
  weaponIdx: number; mags: number[]; reserves: number[]; reloadT: number;
  fireCd: number; flashT: number; grenades: number; grenadeCd: number;
  medkits: number; healCd: number; stamina: number;
  tankId: number | null; moveSpeed: number; seed: number;
}
export interface Tank {
  id: number; name: string; team: Team;
  x: number; y: number; ang: number; turretAng: number;
  vx: number; vy: number; hp: number; maxHp: number;
  alive: boolean; deployed: boolean; respawnT: number;
  fireCd: number; flashT: number; occupied: boolean;
  trail: { x: number; y: number; ang: number; a: number }[]; trailT: number;
}
export interface Bullet {
  x: number; y: number; vx: number; vy: number;
  team: Team; dmg: number; kind: 'bullet' | 'shell';
  life: number; byPlayer: boolean; sourceId: number; sourceTankId: number;
  pierce: number; hitIds: number[];
}
export interface Grenade { x: number; y: number; z: number; vx: number; vy: number; vz: number; team: Team; timer: number; byPlayer: boolean; sourceId: number }
export interface CapturePoint { id: string; x: number; y: number; owner: Team | null; progress: number; blueN: number; redN: number }
export type PickupKind = 'ammo' | 'medkit' | 'armor' | 'repair';
export interface Pickup { id: number; x: number; y: number; kind: PickupKind; active: boolean; respawnT: number }

export interface WarEvents {
  gunshots: { x: number; y: number; team: Team; weapon: number; byPlayer: boolean }[];
  tankShots: { x: number; y: number; team: Team }[];
  explosions: { x: number; y: number; big: boolean }[];
  hits: { x: number; y: number; byPlayer: boolean }[];
  kills: { x: number; y: number; byPlayer: boolean; victimTeam: Team; victimName: string; killerName: string }[];
  tankKills: { x: number; y: number; byPlayer: boolean; team: Team }[];
  captures: { id: string; owner: Team }[];
  pickups: { kind: PickupKind; x: number; y: number }[];
  playerHurt: boolean; playerDead: boolean; playerRespawn: boolean;
  emptyClick: boolean; reloadDone: boolean; healed: boolean; grenadeThrown: boolean;
  enterTank: boolean; exitTank: boolean; tankEject: boolean; reinforcements: boolean;
}
export function emptyEvents(): WarEvents {
  return {
    gunshots: [], tankShots: [], explosions: [], hits: [], kills: [], tankKills: [], captures: [], pickups: [],
    playerHurt: false, playerDead: false, playerRespawn: false,
    emptyClick: false, reloadDone: false, healed: false, grenadeThrown: false,
    enterTank: false, exitTank: false, tankEject: false, reinforcements: false,
  };
}

export interface WarState {
  t: number; clock: number;
  soldiers: Soldier[]; tanks: Tank[]; bullets: Bullet[]; grenades: Grenade[];
  points: CapturePoint[]; pickups: Pickup[];
  hqHp: Record<Team, number>;
  tickets: Record<Team, number>;
  score: number; kills: number; deaths: number; capturesByPlayer: number; tankKillsByPlayer: number;
  over: null | 'victory' | 'defeat'; endReason: string;
  ev: WarEvents; ticketAcc: number; reinforced: boolean;
}

export interface StepIn {
  dx: number; dy: number; aim: number; aimDist: number;
  fire: boolean; reload: boolean; grenade: boolean; heal: boolean;
  enterVehicle: boolean; sprint: boolean; switchTo: number;/// -1 kept the same, 0..2 changed guns
}
export const IDLE_IN: StepIn = { dx: 0, dy: 0, aim: 0, aimDist: 300, fire: false, reload: false, grenade: false, heal: false, enterVehicle: false, sprint: false, switchTo: -1 };

const BLUE_NAMES = ['You', 'Alpha', 'Bravo', 'Charlie'];
const RED_NAMES = ['Viper', 'Viper', 'Red Storm', 'Grey Wolf', 'Hawkeye', 'Reaper'];
const TANK_NAMES: Record<Team, string[]> = { blue: ['Blue Armor-1'], red: ['Red Armor-1', 'Red Armor-2'] };

function makeSoldier(id: number, name: string, team: Team, x: number, y: number, isPlayer = false): Soldier {
  return {
    id, name, team, isPlayer, x, y, vx: 0, vy: 0, ang: team === 'blue' ? 0 : Math.PI,
    hp: SOLDIER_HP, maxHp: SOLDIER_HP, armor: 0, alive: true, respawnT: 0, lastHurtT: 99,
    weaponIdx: 0,
    mags: WEAPONS.map((w) => w.mag),
    reserves: WEAPONS.map((w) => w.reserveStart),
    reloadT: 0, fireCd: 0, flashT: 0, grenades: 3, grenadeCd: 0,
    medkits: 2, healCd: 0, stamina: 100,
    tankId: null, moveSpeed: 0, seed: id * 1.37 + 0.7,
  };
}
function makeTank(id: number, name: string, team: Team, x: number, y: number, ang: number, deployed = true): Tank {
  return {
    id, name, team, x, y, ang, turretAng: ang, vx: 0, vy: 0,
    hp: TANK_HP, maxHp: TANK_HP, alive: true, deployed, respawnT: 0,
    fireCd: 1, flashT: 0, occupied: false, trail: [], trailT: 0,
  };
}

export function newWar(rng: () => number = Math.random): WarState {
  void rng;
  const soldiers: Soldier[] = [
    makeSoldier(0, BLUE_NAMES[0], 'blue', BLUE_SPAWN.x, BLUE_SPAWN.y, true),
    makeSoldier(1, BLUE_NAMES[1], 'blue', 330, 1065),
    makeSoldier(2, BLUE_NAMES[2], 'blue', 330, 1335),
    makeSoldier(3, BLUE_NAMES[3], 'blue', 435, 1115),
    makeSoldier(4, RED_NAMES[0], 'red', 1405, 1145),
    makeSoldier(5, RED_NAMES[1], 'red', 1405, 1260),
    makeSoldier(6, RED_NAMES[2], 'red', 1735, 1065),
    makeSoldier(7, RED_NAMES[3], 'red', 1825, 1335),
    makeSoldier(8, RED_NAMES[4], 'red', 2025, 1090),
    makeSoldier(9, RED_NAMES[5], 'red', 2025, 1310),
  ];
  const tanks: Tank[] = [
    makeTank(0, TANK_NAMES.blue[0], 'blue', PLAYER_TANK_SPAWN.x, PLAYER_TANK_SPAWN.y, 0, true),
    makeTank(1, TANK_NAMES.red[0], 'red', 1965, 1200, Math.PI, true),
    makeTank(2, TANK_NAMES.red[1], 'red', 2060, 880, Math.PI, false),
  ];
  tanks[0].fireCd = 0;/// Once you get in the car, you can immediately shoot artillery
  const pickups: Pickup[] = [
    { id: 0, x: 620, y: 1085, kind: 'ammo', active: true, respawnT: 0 },
    { id: 1, x: 1200, y: 1085, kind: 'medkit', active: true, respawnT: 0 },
    { id: 2, x: 1780, y: 1085, kind: 'armor', active: true, respawnT: 0 },
    { id: 3, x: 620, y: 1315, kind: 'repair', active: true, respawnT: 0 },
    { id: 4, x: 1200, y: 1315, kind: 'ammo', active: true, respawnT: 0 },
    { id: 5, x: 1780, y: 1315, kind: 'medkit', active: true, respawnT: 0 },
  ];
  return {
    t: 0, clock: 0.08,
    soldiers, tanks, bullets: [], grenades: [],
    points: POINTS_DEF.map((p) => ({ id: p.id, x: p.x, y: p.y, owner: null, progress: 0, blueN: 0, redN: 0 })),
    pickups,
    hqHp: { blue: HQ_HP, red: HQ_HP },
    tickets: { blue: TICKETS_START, red: TICKETS_START },
    score: 0, kills: 0, deaths: 0, capturesByPlayer: 0, tankKillsByPlayer: 0,
    over: null, endReason: '', ev: emptyEvents(), ticketAcc: 0, reinforced: false,
  };
}

export const playerOf = (s: WarState): Soldier => s.soldiers[0];
export function tankSpeed(tk: Tank): number { return Math.hypot(tk.vx, tk.vy); }
export function ticketsLeft(s: WarState, team: Team): number { return Math.max(0, Math.ceil(s.tickets[team])); }
export function pointsOwned(s: WarState, team: Team): number { return s.points.filter((p) => p.owner === team).length; }

// ---------- damage ----------
function damageSoldier(s: WarState, target: Soldier, dmg: number, byPlayer: boolean, killerName: string): boolean {
  if (!target.alive) return false;
  let left = dmg;
  if (target.armor > 0) {
    const absorbed = Math.min(target.armor, left * 0.6);
    target.armor -= absorbed;
    left -= absorbed;
  }
  target.hp -= left;
  target.lastHurtT = 0;
  if (target.isPlayer) s.ev.playerHurt = true;
  if (target.hp > 0) return false;
  target.hp = 0;
  target.alive = false;
  target.respawnT = RESPAWN_SOLDIER;
  if (target.tankId !== null) { target.tankId = null; }
  s.tickets[target.team] = Math.max(0, s.tickets[target.team] - 2);
  s.ev.kills.push({ x: target.x, y: target.y, byPlayer, victimTeam: target.team, victimName: target.name, killerName });
  if (target.isPlayer) { s.deaths += 1; s.ev.playerDead = true; }
  if (byPlayer) { s.kills += 1; s.score += 100; }
  return true;
}
function damageTank(s: WarState, tk: Tank, dmg: number, byPlayer: boolean): boolean {
  if (!tk.alive || !tk.deployed) return false;
  tk.hp -= dmg;
  if (tk.hp > 0) return false;
  tk.hp = 0;
  tk.alive = false;
  tk.respawnT = RESPAWN_TANK;
  s.tickets[tk.team] = Math.max(0, s.tickets[tk.team] - 8);
  s.ev.tankKills.push({ x: tk.x, y: tk.y, byPlayer, team: tk.team });
  s.ev.explosions.push({ x: tk.x, y: tk.y, big: true });
  if (tk.occupied) {
    const p = playerOf(s);
    tk.occupied = false;
    if (p.tankId === tk.id) {
      p.tankId = null;
      const out = resolveCircle(tk.x + 52, tk.y + 30, PLAYER_R);
      p.x = out.x; p.y = out.y; p.vx = 0; p.vy = 0;
      if (p.alive) { p.hp -= 18; p.lastHurtT = 0; s.ev.playerHurt = true; if (p.hp <= 0) { p.hp = 0; p.alive = false; p.respawnT = RESPAWN_SOLDIER; s.deaths += 1; s.ev.playerDead = true; } }
      s.ev.tankEject = true;
    }
  }
  if (byPlayer) { s.tankKillsByPlayer += 1; s.score += 400; }
  return true;
}
function damageHQ(s: WarState, team: Team, dmg: number) {
  if (s.hqHp[team] <= 0) return;
  s.hqHp[team] = Math.max(0, s.hqHp[team] - dmg);
  if (s.hqHp[team] <= 0 && !s.over) {
    s.over = team === 'red' ? 'victory' : 'defeat';
    s.endReason = team === 'red' ? 'RED BARRACKS DESTROYED!' : 'BLUE BARRACKS HAS FALLEN!';
    s.ev.explosions.push({ x: team === 'blue' ? 165 : 2235, y: 1200, big: true });
  }
}
function explodeAt(s: WarState, x: number, y: number, radius: number, maxDmg: number, sourceTeam: Team, byPlayer: boolean) {
  s.ev.explosions.push({ x, y, big: radius > 100 });
  const enemy = otherTeam(sourceTeam);
  for (const sol of s.soldiers) {
    if (!sol.alive || sol.team !== enemy || sol.tankId !== null) continue;
    const d = Math.hypot(sol.x - x, sol.y - y);
    if (d <= radius) {
      const f = 1 - (d / radius) * 0.7;
      if (damageSoldier(s, sol, maxDmg * f, byPlayer, byPlayer ? 'You' : 'Enemy')) { /* killed */ }
      s.ev.hits.push({ x: sol.x, y: sol.y, byPlayer });
    }
  }
  for (const tk of s.tanks) {
    if (!tk.alive || !tk.deployed || tk.team !== enemy) continue;
    const d = Math.hypot(tk.x - x, tk.y - y);
    if (d <= radius + TANK_R) {
      const f = Math.max(0.25, 1 - (d / (radius + TANK_R)) * 0.6);
      damageTank(s, tk, maxDmg * 0.85 * f, byPlayer);
      if (byPlayer) s.ev.hits.push({ x: tk.x, y: tk.y, byPlayer: true });
    }
  }
  // Is HQ in the blast ring?
  const rects: [Team, Obstacle][] = [['blue', HQ_BLUE_RECT], ['red', HQ_RED_RECT]];
  for (const [team, r] of rects) {
    if (team === sourceTeam) continue;
    const nx = Math.max(r.x, Math.min(x, r.x + r.w));
    const ny = Math.max(r.y, Math.min(y, r.y + r.h));
    const d = Math.hypot(nx - x, ny - y);
    if (d <= radius) damageHQ(s, team, maxDmg * (1 - (d / radius) * 0.5));
  }
}

// ---------- player ----------
function startReload(s: WarState, sol: Soldier) {
  const w = WEAPONS[sol.weaponIdx];
  if (sol.reloadT > 0 || sol.mags[sol.weaponIdx] >= w.mag || sol.reserves[sol.weaponIdx] <= 0) return;
  sol.reloadT = w.reload;
  void s;
}
function finishReloadIf(s: WarState, sol: Soldier) {
  if (sol.reloadT > 0) return;/// only completed when the counter has reached 0
  const w = WEAPONS[sol.weaponIdx];
  const need = w.mag - sol.mags[sol.weaponIdx];
  const take = Math.min(need, sol.reserves[sol.weaponIdx]);
  sol.mags[sol.weaponIdx] += take;
  sol.reserves[sol.weaponIdx] -= take;
  sol.reloadT = 0;
  if (sol.isPlayer) s.ev.reloadDone = true;
}
function spawnBullet(s: WarState, x: number, y: number, ang: number, speed: number, dmg: number, team: Team, kind: Bullet['kind'], byPlayer: boolean, sourceId: number, sourceTankId: number, life: number, pierce = 0) {
  s.bullets.push({
    x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    team, dmg, kind, life, byPlayer, sourceId, sourceTankId, pierce, hitIds: [],
  });
}
function angleWrap(a: number): number { return Math.atan2(Math.sin(a), Math.cos(a)); }
function turnToward(cur: number, target: number, maxStep: number): number {
  const d = angleWrap(target - cur);
  return cur + Math.max(-maxStep, Math.min(maxStep, d));
}

function stepPlayerTank(s: WarState, p: Soldier, tk: Tank, inp: StepIn, dt: number) {
  const mag = Math.hypot(inp.dx, inp.dy);
  if (mag > 0.15) {
    const want = Math.atan2(inp.dy, inp.dx);
    tk.ang = turnToward(tk.ang, want, 2.3 * dt);
    const align = Math.max(0, Math.cos(angleWrap(want - tk.ang)));
    const sp = 178 * Math.min(1, mag) * (0.35 + 0.65 * align);
    tk.vx = Math.cos(tk.ang) * sp;
    tk.vy = Math.sin(tk.ang) * sp;
  } else {
    tk.vx *= Math.exp(-6 * dt);
    tk.vy *= Math.exp(-6 * dt);
  }
  const mv = resolveCircle(tk.x + tk.vx * dt, tk.y + tk.vy * dt, TANK_R);
  tk.x = mv.x; tk.y = mv.y;
  tk.turretAng = turnToward(tk.turretAng, inp.aim, 9 * dt);
  tk.fireCd = Math.max(0, tk.fireCd - dt);
  tk.flashT = Math.max(0, tk.flashT - dt);
  if (inp.fire && tk.fireCd <= 0) {
    tk.fireCd = SHELL_RATE;
    tk.flashT = 0.12;
    const mx = tk.x + Math.cos(tk.turretAng) * 48;
    const my = tk.y + Math.sin(tk.turretAng) * 48;
    spawnBullet(s, mx, my, tk.turretAng, SHELL_SPEED, SHELL_DMG, tk.team, 'shell', true, p.id, tk.id, 2.6);
    s.ev.tankShots.push({ x: mx, y: my, team: tk.team });
  }
  p.x = tk.x; p.y = tk.y;
  p.vx = tk.vx; p.vy = tk.vy;
  p.ang = inp.aim;
  p.moveSpeed = tankSpeed(tk);
  // get off the bus
  if (inp.enterVehicle) {
    const side = tk.ang + Math.PI / 2;
    const out = resolveCircle(tk.x + Math.cos(side) * 50, tk.y + Math.sin(side) * 50, PLAYER_R);
    p.x = out.x; p.y = out.y; p.vx = 0; p.vy = 0;
    p.tankId = null;
    tk.occupied = false;
    s.ev.exitTank = true;
  }
}

function stepPlayer(s: WarState, inp: StepIn, dt: number, rng: () => number) {
  const p = playerOf(s);
  if (!p.alive) return;
  p.fireCd = Math.max(0, p.fireCd - dt);
  p.flashT = Math.max(0, p.flashT - dt);
  p.grenadeCd = Math.max(0, p.grenadeCd - dt);
  p.healCd = Math.max(0, p.healCd - dt);
  if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) finishReloadIf(s, p); }

  // driving a tank
  if (p.tankId !== null) {
    const tk = s.tanks[p.tankId];
    if (tk && tk.alive) { stepPlayerTank(s, p, tk, inp, dt); return; }
    p.tankId = null;
  }
  // change guns
  if (inp.switchTo >= 0 && inp.switchTo < WEAPONS.length && inp.switchTo !== p.weaponIdx) {
    p.weaponIdx = inp.switchTo;
    p.reloadT = 0;
  }
  // heal
  if (inp.heal && p.medkits > 0 && p.healCd <= 0 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 45);
    p.medkits -= 1;
    p.healCd = 3;
    s.ev.healed = true;
  }
  // get on the tank
  if (inp.enterVehicle) {
    for (const tk of s.tanks) {
      if (tk.team === 'blue' && tk.alive && tk.deployed && !tk.occupied && Math.hypot(tk.x - p.x, tk.y - p.y) < 78) {
        p.tankId = tk.id;
        tk.occupied = true;
        p.x = tk.x; p.y = tk.y;
        s.ev.enterTank = true;
        return;
      }
    }
  }
  // move
  const mag = Math.hypot(inp.dx, inp.dy);
  const sprinting = inp.sprint && p.stamina > 4 && mag > 0.1;
  const speedBase = sprinting ? 272 : 198;
  if (mag > 0.01) {
    const nx = inp.dx / Math.max(1, mag), ny = inp.dy / Math.max(1, mag);
    const sp = speedBase * Math.min(1, mag);
    const r = resolveCircle(p.x + nx * sp * dt, p.y + ny * sp * dt, PLAYER_R);
    p.x = r.x; p.y = r.y;
    p.vx = nx * sp; p.vy = ny * sp;
    p.moveSpeed = sp;
  } else {
    p.vx = 0; p.vy = 0; p.moveSpeed = 0;
  }
  if (sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 15 * dt);
  p.ang = inp.aim;
  // reload
  if (inp.reload) startReload(s, p);
  // shoot
  const w = WEAPONS[p.weaponIdx];
  if (inp.fire && p.reloadT <= 0 && p.fireCd <= 0) {
    if (p.mags[p.weaponIdx] <= 0) {
      if (p.reserves[p.weaponIdx] > 0) { s.ev.emptyClick = true; startReload(s, p); p.fireCd = 0.25; }
      else { s.ev.emptyClick = true; p.fireCd = 0.3; }
    } else {
      p.mags[p.weaponIdx] -= 1;
      p.fireCd = w.rate;
      p.flashT = 0.07;
      const spreadMul = p.moveSpeed > 120 ? 1.7 : 1;
      const a = inp.aim + (rng() * 2 - 1) * w.spread * spreadMul;
      const mx = p.x + Math.cos(inp.aim) * 20;
      const my = p.y + Math.sin(inp.aim) * 20;
      spawnBullet(s, mx, my, a, w.speed, w.dmg, p.team, 'bullet', true, p.id, -1, w.range / w.speed, w.pierce);
      s.ev.gunshots.push({ x: mx, y: my, team: p.team, weapon: p.weaponIdx, byPlayer: true });
      if (p.mags[p.weaponIdx] === 0 && p.reserves[p.weaponIdx] > 0) startReload(s, p);
    }
  }
  // grenade
  if (inp.grenade && p.grenades > 0 && p.grenadeCd <= 0) {
    p.grenades -= 1;
    p.grenadeCd = 0.7;
    const dist = Math.max(130, Math.min(520, inp.aimDist || 300));
    const flightT = 0.85;
    s.grenades.push({
      x: p.x + Math.cos(inp.aim) * 16, y: p.y + Math.sin(inp.aim) * 16, z: 26,
      vx: (Math.cos(inp.aim) * dist) / flightT, vy: (Math.sin(inp.aim) * dist) / flightT,
      vz: 0.5 * 620 * flightT, team: p.team, timer: flightT + 0.35, byPlayer: true, sourceId: p.id,
    });
    s.ev.grenadeThrown = true;
  }
}
// ---------- AI soldier ----------
function aiObjective(s: WarState, sol: Soldier): { x: number; y: number } {
  let best: CapturePoint | null = null;
  let bestD = Infinity;
  for (const pt of s.points) {
    if (pt.owner === sol.team) continue;
    const d = Math.hypot(pt.x - sol.x, pt.y - sol.y);
    if (d < bestD) { bestD = d; best = pt; }
  }
  if (best) {
    const a = sol.seed * 2.1 + sol.id * 0.9;
    return { x: best.x + Math.cos(a) * 55, y: best.y + Math.sin(a) * 55 };
  }
  const hq = otherTeam(sol.team) === 'blue' ? HQ_BLUE_RECT : HQ_RED_RECT;
  return { x: sol.team === 'blue' ? hq.x - 90 : hq.x + hq.w + 90, y: 1200 };
}
function nearestEnemySoldier(s: WarState, sol: Soldier, maxD: number): Soldier | null {
  let best: Soldier | null = null;
  let bestD = maxD;
  for (const o of s.soldiers) {
    if (o.team === sol.team || !o.alive || o.tankId !== null) continue;
    const d = Math.hypot(o.x - sol.x, o.y - sol.y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}
function stepAISoldier(s: WarState, sol: Soldier, dt: number, rng: () => number) {
  if (!sol.alive || sol.isPlayer) return;
  sol.fireCd = Math.max(0, sol.fireCd - dt);
  sol.flashT = Math.max(0, sol.flashT - dt);
  if (sol.reloadT > 0) { sol.reloadT -= dt; if (sol.reloadT <= 0) finishReloadIf(s, sol); }
  const w = WEAPONS[0];
  const enemy = nearestEnemySoldier(s, sol, 640);
  const seeEnemy = enemy && hasLineOfSight(sol.x, sol.y, enemy.x, enemy.y);
  let mx = 0, my = 0;
  let wantSpeed = 0;
  if (seeEnemy && enemy) {
    const d = Math.hypot(enemy.x - sol.x, enemy.y - sol.y);
    const aimErr = 0.09 + d / 5200;
    sol.ang = Math.atan2(enemy.y - sol.y, enemy.x - sol.x) + (rng() * 2 - 1) * aimErr * 0.35;
    // Keep a good shooting distance + walk sideways to avoid bullets
    if (d > 300) { mx = (enemy.x - sol.x) / d; my = (enemy.y - sol.y) / d; wantSpeed = 150; }
    else if (d < 165) { mx = -(enemy.x - sol.x) / d; my = -(enemy.y - sol.y) / d; wantSpeed = 120; }
    else {
      const strafe = Math.sin(s.t * 1.3 + sol.seed * 5) > 0 ? 1 : -1;
      mx = (-(enemy.y - sol.y) / d) * strafe * 0.6;
      my = ((enemy.x - sol.x) / d) * strafe * 0.6;
      wantSpeed = 85;
    }
    if (sol.hp < 28) {/// low health: retreat to mother ship
      const home = sol.team === 'blue' ? BLUE_SPAWN : RED_SPAWN;
      const dx = home.x - sol.x, dy = home.y - sol.y;
      const dd = Math.hypot(dx, dy) || 1;
      mx = dx / dd; my = dy / dd; wantSpeed = 185;
      if (sol.medkits > 0 && sol.healCd <= 0) { sol.hp = Math.min(sol.maxHp, sol.hp + 40); sol.medkits -= 1; sol.healCd = 4; }
    }
    // shoot
    if (sol.fireCd <= 0 && sol.reloadT <= 0 && d < w.range) {
      if (sol.mags[0] <= 0) { startReload(s, sol); }
      else {
        sol.mags[0] -= 1;
        sol.fireCd = 0.23 + rng() * 0.08;
        sol.flashT = 0.07;
        const a = sol.ang + (rng() * 2 - 1) * aimErr;
        const bx = sol.x + Math.cos(sol.ang) * 20;
        const by = sol.y + Math.sin(sol.ang) * 20;
        spawnBullet(s, bx, by, a, w.speed, 13, sol.team, 'bullet', false, sol.id, -1, w.range / w.speed);
        s.ev.gunshots.push({ x: bx, y: by, team: sol.team, weapon: 0, byPlayer: false });
        if (sol.mags[0] === 0) startReload(s, sol);
      }
    }
  } else {
    const obj = aiObjective(s, sol);
    const dx = obj.x - sol.x, dy = obj.y - sol.y;
    const d = Math.hypot(dx, dy);
    if (d > 26) { mx = dx / d; my = dy / d; wantSpeed = sol.team === 'red' ? 168 : 158; }
    sol.ang = d > 10 ? Math.atan2(dy, dx) : sol.ang;
  }
  if (wantSpeed > 0) {
    const nx = sol.x + mx * wantSpeed * dt;
    const ny = sol.y + my * wantSpeed * dt;
    const r = resolveCircle(nx, ny, SOLDIER_R);
    if (r.hit) {
      // stuck in an obstacle (sandbags/ruins): try moving to both sides, choose the side that can be bypassed and is closer to the target
      const obj2 = aiObjective(s, sol);
      let bx = r.x, by = r.y, bestScore = Infinity;
      for (const sgn of [1, -1]) {
        const cxp = sol.x + (-my * sgn) * wantSpeed * dt * 1.8 + mx * wantSpeed * dt * 0.4;
        const cyp = sol.y + (mx * sgn) * wantSpeed * dt * 1.8 + my * wantSpeed * dt * 0.4;
        const cand = resolveCircle(cxp, cyp, SOLDIER_R);
        const score = Math.hypot(cand.x - obj2.x, cand.y - obj2.y) + (cand.hit ? 500 : 0);
        if (score < bestScore) { bestScore = score; bx = cand.x; by = cand.y; }
      }
      sol.x = bx; sol.y = by;
    } else { sol.x = r.x; sol.y = r.y; }
    sol.vx = mx * wantSpeed;
    sol.vy = my * wantSpeed;
    sol.moveSpeed = wantSpeed;
    if (!seeEnemy) sol.ang = Math.atan2(my, mx);
  } else {
    sol.moveSpeed = 0;
    sol.vx *= Math.exp(-8 * dt);
    sol.vy *= Math.exp(-8 * dt);
  }
  // suction-scent: pick up the blood bag yourself if you stand on it? (holds items for players)
}

// ---------- tank ----------
function tankTarget(s: WarState, tk: Tank): { x: number; y: number; kind: 'soldier' | 'tank' | 'hq' } {
  let bestSol: Soldier | null = null;
  let bestD = 980;
  for (const o of s.soldiers) {
    if (o.team === tk.team || !o.alive || o.tankId !== null) continue;
    const d = Math.hypot(o.x - tk.x, o.y - tk.y);
    if (d < bestD) { bestD = d; bestSol = o; }
  }
  if (bestSol) return { x: bestSol.x, y: bestSol.y, kind: 'soldier' };
  let bestTank: Tank | null = null;
  bestD = 1200;
  for (const o of s.tanks) {
    if (o.team === tk.team || !o.alive || !o.deployed) continue;
    const d = Math.hypot(o.x - tk.x, o.y - tk.y);
    if (d < bestD) { bestD = d; bestTank = o; }
  }
  if (bestTank) return { x: bestTank.x, y: bestTank.y, kind: 'tank' };
  const rect = otherTeam(tk.team) === 'blue' ? HQ_BLUE_RECT : HQ_RED_RECT;
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, kind: 'hq' };
}
function stepAITank(s: WarState, tk: Tank, dt: number, rng: () => number) {
  if (!tk.alive || !tk.deployed || tk.occupied) return;
  tk.fireCd = Math.max(0, tk.fireCd - dt);
  tk.flashT = Math.max(0, tk.flashT - dt);
  const tgt = tankTarget(s, tk);
  const d = Math.hypot(tgt.x - tk.x, tgt.y - tk.y);
  const los = hasLineOfSight(tk.x, tk.y, tgt.x, tgt.y);
  tk.turretAng = turnToward(tk.turretAng, Math.atan2(tgt.y - tk.y, tgt.x - tk.x), 2.1 * dt);
  let speed = 0;
  if (d > 540 || !los) {
    const want = Math.atan2(tgt.y - tk.y, tgt.x - tk.x);
    tk.ang = turnToward(tk.ang, want, 1.5 * dt);
    speed = 138;
  } else if (d < 300) {
    const want = Math.atan2(tgt.y - tk.y, tgt.x - tk.x) + Math.PI;
    tk.ang = turnToward(tk.ang, want, 1.1 * dt);
    speed = 70;
  }
  tk.vx = Math.cos(tk.ang) * speed;
  tk.vy = Math.sin(tk.ang) * speed;
  const mv = resolveCircle(tk.x + tk.vx * dt, tk.y + tk.vy * dt, TANK_R);
  if (mv.hit && speed > 0) {
    // stuck in an obstacle (sandbags/ruins): try moving to the sides to get around
    let moved = false;
    for (const off of [0.85, -0.85, 1.7, -1.7]) {
      const a2 = tk.ang + off;
      const tr = resolveCircle(tk.x + Math.cos(a2) * speed * dt * 1.6, tk.y + Math.sin(a2) * speed * dt * 1.6, TANK_R);
      if (!tr.hit) { tk.x = tr.x; tk.y = tr.y; moved = true; break; }
    }
    if (!moved) { tk.x = mv.x; tk.y = mv.y; }
  } else {
    tk.x = mv.x; tk.y = mv.y;
  }
  if (los && d < 760 && tk.fireCd <= 0) {
    tk.fireCd = 2.3 + rng() * 0.5;
    tk.flashT = 0.12;
    const a = tk.turretAng + (rng() * 2 - 1) * 0.035;
    const mx = tk.x + Math.cos(tk.turretAng) * 48;
    const my = tk.y + Math.sin(tk.turretAng) * 48;
    spawnBullet(s, mx, my, a, SHELL_SPEED, SHELL_DMG, tk.team, 'shell', false, -1, tk.id, 2.6);
    s.ev.tankShots.push({ x: mx, y: my, team: tk.team });
  }
}
function stepTankTrail(s: WarState, dt: number) {
  for (const tk of s.tanks) {
    if (!tk.alive || !tk.deployed) continue;
    tk.trailT -= dt;
    if (tankSpeed(tk) > 45 && tk.trailT <= 0) {
      tk.trailT = 0.16;
      tk.trail.push({ x: tk.x - Math.cos(tk.ang) * 18, y: tk.y - Math.sin(tk.ang) * 18, ang: tk.ang, a: 1 });
      if (tk.trail.length > 90) tk.trail.splice(0, tk.trail.length - 90);
    }
    for (const t of tk.trail) t.a = Math.max(0, t.a - dt * 0.05);
    tk.trail = tk.trail.filter((t) => t.a > 0.03);
  }
  void s;
}

// ---------- ammo/grenade ----------
function stepBullets(s: WarState, dt: number) {
  const dead: Bullet[] = [];
  for (const b of s.bullets) {
    b.life -= dt;
    if (b.life <= 0) { dead.push(b); continue; }
    const dist = Math.hypot(b.vx, b.vy) * dt;
    const steps = Math.max(1, Math.ceil(dist / 15));
    let killed = false;
    for (let i = 0; i < steps && !killed; i++) {
      b.x += (b.vx * dt) / steps;
      b.y += (b.vy * dt) / steps;
      if (b.x < 4 || b.x > WORLD - 4 || b.y < 4 || b.y > WORLD - 4) { killed = true; break; }
      const wall = pointInObstacle(b.x, b.y, 1);
      if (wall) {
        if (wall.kind === 'hqblue') damageHQ(s, 'blue', b.dmg * (b.kind === 'shell' ? 1 : 0.3));
        else if (wall.kind === 'hqred') damageHQ(s, 'red', b.dmg * (b.kind === 'shell' ? 1 : 0.3));
        if (b.kind === 'shell') explodeAt(s, b.x, b.y, 96, SHELL_DMG, b.team, b.byPlayer);
        else s.ev.hits.push({ x: b.x, y: b.y, byPlayer: b.byPlayer });
        killed = true;
        break;
      }
      // tank
      let hitTank = false;
      for (const tk of s.tanks) {
        if (!tk.alive || !tk.deployed || tk.team === b.team) continue;
        if (Math.hypot(tk.x - b.x, tk.y - b.y) < TANK_R + 5) {
          if (b.kind === 'shell') explodeAt(s, b.x, b.y, 96, SHELL_DMG, b.team, b.byPlayer);
          else {
            damageTank(s, tk, b.dmg * 0.55, b.byPlayer);
            s.ev.hits.push({ x: b.x, y: b.y, byPlayer: b.byPlayer });
            if (b.byPlayer) s.score += 5;
          }
          hitTank = true;
          break;
        }
      }
      if (hitTank) { killed = true; break; }
      // enemy soldiers
      let hitSol: Soldier | null = null;
      for (const sol of s.soldiers) {
        if (!sol.alive || sol.team === b.team || sol.tankId !== null) continue;
        if (b.hitIds.includes(sol.id)) continue;
        if (Math.hypot(sol.x - b.x, sol.y - b.y) < SOLDIER_R + 3) { hitSol = sol; break; }
      }
      if (hitSol) {
        const killer = b.byPlayer ? 'You' : (s.soldiers[b.sourceId]?.name ?? (b.sourceTankId >= 0 ? s.tanks[b.sourceTankId]?.name ?? 'Enemy' : 'Enemy'));
        damageSoldier(s, hitSol, b.dmg, b.byPlayer, killer);
        s.ev.hits.push({ x: b.x, y: b.y, byPlayer: b.byPlayer });
        if (b.byPlayer) s.score += 6;
        if (b.pierce > 0) { b.pierce -= 1; b.hitIds.push(hitSol.id); }
        else { killed = true; }
        break;
      }
    }
    if (killed) dead.push(b);
  }
  s.bullets = s.bullets.filter((b) => !dead.includes(b));
}
function stepGrenades(s: WarState, dt: number) {
  const keep: Grenade[] = [];
  for (const g of s.grenades) {
    g.timer -= dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.z += g.vz * dt;
    g.vz -= 620 * dt;
    if (g.z <= 0) { g.z = 0; g.vz *= -0.35; g.vx *= 0.7; g.vy *= 0.7; }
    const wall = pointInObstacle(g.x, g.y, 2);
    if (wall && g.z < 30) { g.vx *= -0.4; g.vy *= -0.4; g.x += g.vx * dt; g.y += g.vy * dt; }
    if (g.timer <= 0) explodeAt(s, g.x, g.y, GRENADE_RADIUS, GRENADE_DMG, g.team, g.byPlayer);
    else keep.push(g);
  }
  s.grenades = keep;
}

// ---------- capture points/tickets/respawn ----------
function stepCaptures(s: WarState, dt: number) {
  const p = playerOf(s);
  for (const pt of s.points) {
    let blue = 0, red = 0;
    for (const sol of s.soldiers) {
      if (!sol.alive) continue;
      const x = sol.tankId !== null ? s.tanks[sol.tankId].x : sol.x;
      const y = sol.tankId !== null ? s.tanks[sol.tankId].y : sol.y;
      if (Math.hypot(x - pt.x, y - pt.y) <= CAPTURE_R) {
        if (sol.team === 'blue') blue += 1; else red += 1;
      }
    }
    pt.blueN = blue; pt.redN = red;
    const prevOwner = pt.owner;
    if (blue > 0 && red === 0) pt.progress = Math.min(100, pt.progress + dt * (22 + blue * 5));
    else if (red > 0 && blue === 0) pt.progress = Math.max(-100, pt.progress - dt * (22 + red * 5));
    else if (blue > 0 && red > 0) pt.progress += (0 - pt.progress) * Math.min(1, dt * 0.5);
    else pt.progress += (0 - pt.progress) * Math.min(1, dt * 0.06);/// no one keeps: slow drift to neutral
    if (pt.progress >= 100) pt.owner = 'blue';
    else if (pt.progress <= -100) pt.owner = 'red';
    if (pt.owner !== prevOwner && pt.owner !== null) {
      s.ev.captures.push({ id: pt.id, owner: pt.owner });
      if (pt.owner === 'blue' && p.alive) {
        s.capturesByPlayer += 1;
        s.score += 250;
        s.ev.hits.push({ x: pt.x, y: pt.y - 30, byPlayer: true });
      }
    }
  }
}
function stepTickets(s: WarState, dt: number) {
  s.ticketAcc += dt;
  if (s.ticketAcc < 1) return;
  s.ticketAcc -= 1;
  const bluePts = pointsOwned(s, 'blue');
  const redPts = pointsOwned(s, 'red');
  s.tickets.red = Math.max(0, s.tickets.red - bluePts * 1.15);
  s.tickets.blue = Math.max(0, s.tickets.blue - redPts * 1.15);
}
function spawnPosFor(s: WarState, team: Team): { x: number; y: number } {
  // revive at the point your side holds closest to the barracks; If not, then in front of the HQ gate
  let best: CapturePoint | null = null;
  let bestD = Infinity;
  for (const pt of s.points) {
    if (pt.owner !== team) continue;
    const d = team === 'blue' ? pt.x : WORLD - pt.x;
    if (d < bestD) { bestD = d; best = pt; }
  }
  if (best) return { x: best.x + 40, y: best.y + 30 };
  return team === 'blue' ? { ...BLUE_SPAWN } : { ...RED_SPAWN };
}
function stepRespawns(s: WarState, dt: number) {
  for (const sol of s.soldiers) {
    sol.lastHurtT += dt;
    if (sol.alive) {
      if (sol.lastHurtT > 5 && sol.hp < sol.maxHp && sol.tankId === null) sol.hp = Math.min(sol.maxHp, sol.hp + 6 * dt);
      continue;
    }
    sol.respawnT -= dt;
    if (sol.respawnT <= 0) {
      const sp = spawnPosFor(s, sol.team);
      const r = resolveCircle(sp.x, sp.y, PLAYER_R);
      sol.x = r.x; sol.y = r.y;
      sol.hp = sol.maxHp;
      sol.armor = 0;
      sol.alive = true;
      sol.reloadT = 0;
      sol.mags = WEAPONS.map((w) => w.mag);
      sol.grenades = Math.max(sol.grenades, 2);
      if (sol.isPlayer) s.ev.playerRespawn = true;
    }
  }
  for (const tk of s.tanks) {
    if (tk.alive || !tk.deployed) continue;
    tk.respawnT -= dt;
    if (tk.respawnT <= 0) {
      const home = tk.team === 'blue' ? { ...PLAYER_TANK_SPAWN } : { x: 1965, y: 1200, ang: Math.PI };
      const r = resolveCircle(home.x, home.y, TANK_R);
      tk.x = r.x; tk.y = r.y;
      tk.ang = home.ang;
      tk.turretAng = home.ang;
      tk.vx = 0; tk.vy = 0;
      tk.hp = tk.maxHp;
      tk.alive = true;
    }
  }
}
function stepPickups(s: WarState, dt: number) {
  for (const pk of s.pickups) {
    if (!pk.active) {
      pk.respawnT -= dt;
      if (pk.respawnT <= 0) pk.active = true;
      continue;
    }
    const p = playerOf(s);
    if (!p.alive || p.tankId !== null) continue;
    if (Math.hypot(p.x - pk.x, p.y - pk.y) > 34) continue;
    let used = true;
    if (pk.kind === 'ammo') {
      p.reserves = p.reserves.map((r, i) => r + [90, 120, 12][i]);
      p.grenades = Math.min(5, p.grenades + 2);
    } else if (pk.kind === 'medkit') {
      if (p.medkits >= 3 && p.hp > 60) used = false;
      else p.medkits = Math.min(3, p.medkits + 1);
    } else if (pk.kind === 'armor') {
      if (p.armor >= 50) used = false;
      else p.armor = 50;
    } else if (pk.kind === 'repair') {
      const tk = s.tanks[0];
      if (tk.alive && tk.hp < tk.maxHp) { tk.hp = Math.min(tk.maxHp, tk.hp + 140); }
      else if (p.hp >= p.maxHp) used = false;
      else p.hp = Math.min(p.maxHp, p.hp + 30);
    }
    if (used) {
      pk.active = false;
      pk.respawnT = PICKUP_RESPAWN;
      s.ev.pickups.push({ kind: pk.kind, x: pk.x, y: pk.y });
    }
  }
}
function separateSoldiers(s: WarState) {
  const list = s.soldiers.filter((x) => x.alive && x.tankId === null);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = SOLDIER_R * 2 + 4;
      if (d > 0.01 && d < min) {
        const push = ((min - d) / 2) * (dx / d);
        const pushy = ((min - d) / 2) * (dy / d);
        const ra = resolveCircle(a.x - push, a.y - pushy, SOLDIER_R);
        const rb = resolveCircle(b.x + push, b.y + pushy, SOLDIER_R);
        a.x = ra.x; a.y = ra.y;
        b.x = rb.x; b.y = rb.y;
      }
    }
  }
  // push soldiers off the tank body
  for (const sol of list) {
    for (const tk of s.tanks) {
      if (!tk.alive || !tk.deployed) continue;
      const d = Math.hypot(sol.x - tk.x, sol.y - tk.y);
      const min = TANK_R + SOLDIER_R + 2;
      if (d > 0.01 && d < min) {
        const r = resolveCircle(tk.x + ((sol.x - tk.x) / d) * min, tk.y + ((sol.y - tk.y) / d) * min, SOLDIER_R);
        sol.x = r.x; sol.y = r.y;
      }
    }
  }
}

/** One step simulation. dt in seconds. */ 
export function stepWar(s: WarState, inp: StepIn, dt: number, rng: () => number = Math.random): WarEvents {
  const ev = emptyEvents();
  s.ev = ev;
  if (s.over) return ev;
  const d = Math.max(0, Math.min(0.05, dt));
  s.t += d;
  s.clock = (s.clock + d / DAY_LEN) % 1;
  const p = playerOf(s);
  stepPlayer(s, inp, d, rng);
  for (const sol of s.soldiers) if (!sol.isPlayer) stepAISoldier(s, sol, d, rng);
  for (const tk of s.tanks) {
    if (tk.team === 'blue') continue;/// Green tanks can only be driven (or parked) by the player.
    stepAITank(s, tk, d, rng);
  }
  stepTankTrail(s, d);
  separateSoldiers(s);
  stepBullets(s, d);
  stepGrenades(s, d);
  stepCaptures(s, d);
  stepTickets(s, d);
  stepRespawns(s, d);
  stepPickups(s, d);
  // The second enemy tank gun appears as the battle heats up
  if (!s.reinforced && (s.t > 70 || s.tickets.red < 150)) {
    s.reinforced = true;
    const tk2 = s.tanks[2];
    tk2.deployed = true;
    tk2.alive = true;
    tk2.hp = tk2.maxHp;
    const r = resolveCircle(tk2.x, tk2.y, TANK_R);
    tk2.x = r.x; tk2.y = r.y;
    ev.reinforcements = true;
  }
  if (!s.over) {
    if (s.tickets.blue <= 0) { s.over = 'defeat'; s.endReason = 'BLUE IS OUT OF TICKETS!'; }
    else if (s.tickets.red <= 0) { s.over = 'victory'; s.endReason = 'RED HAS RETREATED FROM THE BATTLEFIELD!'; }
  }
  void p;
  return ev;
}
