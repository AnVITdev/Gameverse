// Tower Defense — pure logic: paths, waves of monsters, 3 types of towers, ammo, gold, lives, win/lose.

export const W = 1280;
export const H = 720;
export const LIVES = 20;
export const WAVES = 10;
export const START_GOLD = 150;

export interface Vec { x: number; y: number; }

/** Monster path (polygon, from left to right gate). */ 
export const PATH: Vec[] = [
  { x: -40, y: 230 }, { x: 260, y: 230 }, { x: 260, y: 470 }, { x: 560, y: 470 },
  { x: 560, y: 180 }, { x: 900, y: 180 }, { x: 900, y: 540 }, { x: 1320, y: 540 },
];
/** Time it takes the monster to go all the way (in px). */ 
export const PATH_LEN: number = (() => {
  let d = 0;
  for (let i = 1; i < PATH.length; i++) d += Math.hypot(PATH[i].x - PATH[i - 1].x, PATH[i].y - PATH[i - 1].y);
  return d;
})();

export function posAt(s: number): Vec {
  let rem = Math.max(0, Math.min(PATH_LEN, s));
  for (let i = 1; i < PATH.length; i++) {
    const a = PATH[i - 1], b = PATH[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (rem <= seg) {
      const k = seg > 0 ? rem / seg : 0;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    rem -= seg;
  }
  return { ...PATH[PATH.length - 1] };
}

/** 12 tower positions (x, y). */ 
export const SPOTS: Vec[] = [
  { x: 150, y: 130 }, { x: 380, y: 200 }, { x: 120, y: 380 }, { x: 390, y: 370 },
  { x: 430, y: 560 }, { x: 660, y: 340 }, { x: 650, y: 560 }, { x: 780, y: 300 },
  { x: 780, y: 580 }, { x: 1010, y: 120 }, { x: 1060, y: 360 }, { x: 1120, y: 300 },
];

export type TowerType = 'arrow' | 'cannon' | 'frost';
export interface TowerDef { type: TowerType; name: string; icon: string; cost: number; dmg: number; range: number; rate: number; splash: number; slow: number; slowT: number; }

export const TOWER_DEFS: Record<TowerType, TowerDef> = {
  arrow: { type: 'arrow', name: 'Arrow Tower', icon: '🏹', cost: 60, dmg: 15, range: 180, rate: 1.15, splash: 0, slow: 0, slowT: 0 },
  cannon: { type: 'cannon', name: 'Fire Cannon', icon: '💥', cost: 110, dmg: 48, range: 155, rate: 0.45, splash: 72, slow: 0, slowT: 0 },
  frost: { type: 'frost', name: 'Ice Tower', icon: '❄️', cost: 90, dmg: 9, range: 165, rate: 0.95, splash: 0, slow: 0.45, slowT: 1.3 },
};
export const TOWER_LIST: TowerType[] = ['arrow', 'cannon', 'frost'];

export type EnemyKind = 'slime' | 'runner' | 'tank' | 'boss';

export interface Enemy {
  id: number; kind: EnemyKind; hp: number; maxHp: number; speed: number; s: number;
  slowT: number; slow: number; reward: number; leak: number;/// Number of lives will be deducted if missed
  hitT: number;/// remaining duration of the lightning on-hit effect
}

export interface Tower {
  id: number; type: TowerType; spot: number; x: number; y: number; cd: number; angle: number; recoil: number; kills: number; level: number;
}

export const MAX_TOWER_LEVEL = 3;

/** Tower stats by level: each level +50% damage, +12% range, +15% fire speed. */ 
export function towerStats(t: Tower): TowerDef {
  const d = TOWER_DEFS[t.type];
  const k = Math.max(0, t.level - 1);
  return { ...d, dmg: d.dmg * (1 + 0.5 * k), range: d.range * (1 + 0.12 * k), rate: d.rate * (1 + 0.15 * k), splash: d.splash * (1 + 0.08 * k) };
}

export function upgradeTowerCost(t: Tower): number {
  if (t.level >= MAX_TOWER_LEVEL) return 0;
  return Math.round(TOWER_DEFS[t.type].cost * 0.8 * t.level);
}

export function upgradeTower(s: TDState, towerId: number): boolean {
  if (s.phase !== 'play') return false;
  const t = s.towers.find((x) => x.id === towerId);
  if (!t || t.level >= MAX_TOWER_LEVEL) return false;
  const cost = upgradeTowerCost(t);
  if (s.gold < cost) { s.events.push('noGold'); return false; }
  s.gold -= cost;
  t.level++;
  s.events.push('upgrade');
  s.buildFlash = 1;
  return true;
}

export interface Shot {
  x: number; y: number; tx: number; ty: number; target: number; spd: number; dmg: number;
  type: TowerType; splash: number; slow: number; slowT: number; life: number;
}

export interface SpawnItem { kind: EnemyKind; t: number; }

export interface TDState {
  phase: 'play' | 'win' | 'lose';
  gold: number;
  lives: number;
  wave: number;/// current batch (0 = not yet started)
  waveActive: boolean;
  spawnQueue: SpawnItem[];
  spawnT: number;
  enemies: Enemy[];
  towers: Tower[];
  occupied: (number | null)[]; // spot index -> tower id
  shots: Shot[];
  kills: number;
  leaked: number;
  nextId: number;
  time: number;
  events: string[];
  leakFlash: number;
  buildFlash: number;
  /** Location of recently dead monster to draw gold coin effect (UI automatically clears after reading) */ 
  killFx: { x: number; y: number; gold: number; boss: boolean }[];
  streak: number;/// consecutive series of drops
  streakT: number;/// chain watch
}

export function waveComposition(wave: number): { kind: EnemyKind; count: number; gap: number }[] {
  const out: { kind: EnemyKind; count: number; gap: number }[] = [];
  out.push({ kind: 'slime', count: 5 + wave * 2, gap: 0.72 });
  if (wave >= 3) out.push({ kind: 'runner', count: Math.floor(wave / 2) + 1, gap: 0.42 });
  if (wave >= 4) out.push({ kind: 'tank', count: Math.floor((wave - 2) / 2), gap: 1.1 });
  if (wave % 5 === 0) out.push({ kind: 'boss', count: Math.floor(wave / 5), gap: 2.2 });
  return out;
}

export function enemyStats(kind: EnemyKind, wave: number): { hp: number; speed: number; reward: number; leak: number } {
  const scale = Math.pow(1.22, wave - 1);
  switch (kind) {
    case 'runner': return { hp: Math.round(22 * scale), speed: 150, reward: Math.round(7 * scale), leak: 1 };
    case 'tank': return { hp: Math.round(95 * scale), speed: 52, reward: Math.round(16 * scale), leak: 1 };
    case 'boss': return { hp: Math.round(380 * scale), speed: 40, reward: Math.round(70 * scale), leak: 3 };
    default: return { hp: Math.round(42 * scale), speed: 78, reward: Math.round(5 * scale), leak: 1 };
  }
}

export function createGame(): TDState {
  return {
    phase: 'play', gold: START_GOLD, lives: LIVES, wave: 0, waveActive: false,
    spawnQueue: [], spawnT: 0, enemies: [], towers: [], occupied: SPOTS.map(() => null), shots: [],
    kills: 0, leaked: 0, nextId: 1, time: 0, events: [], leakFlash: 0, buildFlash: 0, killFx: [], streak: 0, streakT: 0,
  };
}

export function towerCost(type: TowerType): number {
  return TOWER_DEFS[type].cost;
}

export function buildTower(s: TDState, spot: number, type: TowerType): boolean {
  if (s.phase !== 'play') return false;
  if (spot < 0 || spot >= SPOTS.length) return false;
  if (s.occupied[spot] !== null) return false;
  const def = TOWER_DEFS[type];
  if (s.gold < def.cost) { s.events.push('noGold'); return false; }
  s.gold -= def.cost;
  const id = s.nextId++;
  const p = SPOTS[spot];
  s.towers.push({ id, type, spot, x: p.x, y: p.y, cd: 0, angle: 0, recoil: 0, kills: 0, level: 1 });
  s.occupied[spot] = id;
  s.events.push('build');
  s.buildFlash = 1;
  return true;
}

export function canStartWave(s: TDState): boolean {
  return s.phase === 'play' && !s.waveActive && s.wave < WAVES;
}

export function startWave(s: TDState): boolean {
  if (!canStartWave(s)) return false;
  s.wave++;
  s.waveActive = true;
  s.spawnT = 0;
  const comp = waveComposition(s.wave);
  let t = 0;
  for (const g of comp) {
    for (let i = 0; i < g.count; i++) {
      s.spawnQueue.push({ kind: g.kind, t });
      t += g.gap;
    }
    t += 0.6;
  }
  s.events.push('waveStart');
  return true;
}

export function spawnEnemy(s: TDState, kind: EnemyKind): Enemy {
  const st = enemyStats(kind, s.wave);
  const e: Enemy = { id: s.nextId++, kind, hp: st.hp, maxHp: st.hp, speed: st.speed, s: 0, slowT: 0, slow: 0, reward: st.reward, leak: st.leak, hitT: 0 };
  s.enemies.push(e);
  return e;
}

export function damageEnemy(s: TDState, e: Enemy, dmg: number, slow = 0, slowT = 0, towerId = 0) {
  if (e.hp <= 0) return;
  e.hp -= dmg;
  e.hitT = Math.min(0.14, e.hitT + 0.14);
  if (slow > 0) { e.slowT = Math.max(e.slowT, slowT); e.slow = Math.max(e.slow, slow); }
  if (e.hp <= 0) {
    e.hp = 0;
    // Chain of consecutive kills in 1.6 seconds: 4 or more will award 20% more gold
    s.streak = s.streakT > 0 ? s.streak + 1 : 1;
    s.streakT = 1.6;
    if (s.streak >= 4) { s.gold += Math.round(e.reward * 0.2); s.events.push('streak'); }
    s.gold += e.reward;
    s.kills++;
    const p = posAt(e.s);
    s.killFx.push({ x: p.x, y: p.y, gold: e.reward, boss: e.kind === 'boss' });
    if (s.killFx.length > 24) s.killFx.shift();
    s.events.push('kill');
    if (towerId) {
      const t = s.towers.find((x) => x.id === towerId);
      if (t) t.kills++;
    }
  }
}

function fire(s: TDState, t: Tower, target: Enemy) {
  const def = towerStats(t);
  const tp = posAt(target.s);
  t.angle = Math.atan2(tp.y - t.y, tp.x - t.x);
  t.cd = 1 / def.rate;
  t.recoil = 1;
  s.shots.push({
    x: t.x + Math.cos(t.angle) * 26, y: t.y + Math.sin(t.angle) * 26,
    tx: tp.x, ty: tp.y, target: target.id, spd: t.type === 'cannon' ? 430 : 760,
    dmg: def.dmg, type: t.type, splash: def.splash, slow: def.slow, slowT: def.slowT, life: 2.4,
  });
  s.events.push('shoot');
}

export function step(s: TDState, dt: number) {
  s.leakFlash = Math.max(0, s.leakFlash - dt * 3);
  s.buildFlash = Math.max(0, s.buildFlash - dt * 3);
  if (s.streakT > 0) { s.streakT = Math.max(0, s.streakT - dt); if (s.streakT === 0) s.streak = 0; }
  if (s.phase !== 'play') return;
  s.time += dt;

  // spawn monsters in queue
  if (s.waveActive) {
    s.spawnT += dt;
    while (s.spawnQueue.length > 0 && s.spawnQueue[0].t <= s.spawnT) {
      const it = s.spawnQueue.shift()!;
      spawnEnemy(s, it.kind);
    }
  }

  // Fuck move
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    e.hitT = Math.max(0, e.hitT - dt);
    if (e.slowT > 0) {
      e.slowT = Math.max(0, e.slowT - dt);
      if (e.slowT === 0) e.slow = 0;
    }
    const mul = 1 - (e.slow ?? 0);
    e.s += e.speed * mul * dt;
    if (e.s >= PATH_LEN) {
      e.s = PATH_LEN;
      e.hp = 0;
      s.lives = Math.max(0, s.lives - e.leak);
      s.leaked += e.leak;
      s.leakFlash = 1;
      s.events.push('leak');
      if (s.lives <= 0) {
        s.phase = 'lose';
        s.events.push('lose');
      }
    }
  }

  // aiming and shooting tower
  for (const t of s.towers) {
    t.cd = Math.max(0, t.cd - dt);
    t.recoil = Math.max(0, t.recoil - dt * 4);
    if (t.cd > 0) continue;
    const def = towerStats(t);
    let best: Enemy | null = null;
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      const p = posAt(e.s);
      if (Math.hypot(p.x - t.x, p.y - t.y) <= def.range) {
        if (!best || e.s > best.s) best = e;
      }
    }
    if (best) fire(s, t, best);
  }

  // flying bullets
  for (const sh of s.shots) {
    sh.life -= dt;
    const target = sh.target ? s.enemies.find((e) => e.id === sh.target && e.hp > 0) : undefined;
    if (target) {
      const p = posAt(target.s);
      sh.tx = p.x; sh.ty = p.y;
    }
    const dx = sh.tx - sh.x, dy = sh.ty - sh.y;
    const d = Math.hypot(dx, dy);
    const mv = sh.spd * dt;
    if (d <= mv || d < 4 || sh.life <= 0) {
      sh.life = 0;
      // hit the target
      if (sh.splash > 0) {
        for (const e of s.enemies) {
          if (e.hp <= 0) continue;
          const p = posAt(e.s);
          if (Math.hypot(p.x - sh.tx, p.y - sh.ty) <= sh.splash) damageEnemy(s, e, sh.dmg, sh.slow, sh.slowT);
          // The tower that hits the main target is counted
        }
        s.events.push('boom');
      } else {
        if (target) damageEnemy(s, target, sh.dmg, sh.slow, sh.slowT);
        else if (sh.type === 'frost') {
          for (const e of s.enemies) {
            if (e.hp > 0 && Math.hypot(posAt(e.s).x - sh.tx, posAt(e.s).y - sh.ty) <= 40) damageEnemy(s, e, sh.dmg, sh.slow, sh.slowT);
          }
        }
      }
    } else {
      sh.x += (dx / d) * mv;
      sh.y += (dy / d) * mv;
    }
  }

  // clear dead monsters, expired ammo
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  s.shots = s.shots.filter((sh) => sh.life > 0);

  // check out the entire batch
  if (s.waveActive && s.spawnQueue.length === 0 && s.enemies.length === 0) {
    s.waveActive = false;
    const bonus = 30 + s.wave * 8;
    s.gold += bonus;
    s.events.push('waveClear');
    if (s.wave >= WAVES) {
      s.phase = 'win';
      s.events.push('win');
    }
  }
}

export function drainEvents(s: TDState): string[] {
  const e = s.events;
  s.events = [];
  return e;
}

export function gameScore(s: TDState): number {
  return s.kills * 10 + s.wave * 60 + s.gold + s.lives * 15 + (s.phase === 'win' ? 400 : 0);
}

export function waveLabel(s: TDState): string {
  return s.waveActive ? `WAVE ${s.wave} / ${WAVES}` : s.wave === 0 ? 'READY' : s.wave >= WAVES ? 'COMPLETE' : `WAVE ${s.wave} / ${WAVES} · REST`;
}
