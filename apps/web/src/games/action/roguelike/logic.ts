// Đấu Trường Bất Tận (roguelike) — logic thuần: tự động bắn, quái đuổi theo, ngọc XP, lên cấp chọn nâng cấp.
export const ARENA = { w: 1400, h: 900 };
export const PLAYER_R = 16;

export type UpgradeId = 'dmg' | 'speed' | 'bolts' | 'magnet' | 'heal' | 'hp' | 'cd' | 'orb' | 'nova';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  icon: string;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'dmg', name: 'Lưỡi Sắc', desc: '+25% sát thương đòn đánh', icon: '⚔️' },
  { id: 'bolts', name: 'Phân Thân', desc: '+1 tia bắn mỗi lượt', icon: '✨' },
  { id: 'cd', name: 'Thần Tốc', desc: '-15% thời gian hồi đòn đánh', icon: '⚡' },
  { id: 'speed', name: 'Phi Nước Đại', desc: '+12% tốc chạy', icon: '👟' },
  { id: 'magnet', name: 'Nam Châm', desc: '+40% bán kính hút ngọc XP', icon: '🧲' },
  { id: 'hp', name: 'Thể Lực', desc: '+25 máu tối đa và hồi đầy', icon: '❤️' },
  { id: 'heal', name: 'Thuốc Bổ', desc: 'Hồi 40% máu ngay lập tức', icon: '🧪' },
  { id: 'orb', name: 'Vệ Tinh', desc: '+1 quả cầu xoay quanh gây sát thương', icon: '🪐' },
  { id: 'nova', name: 'Sóng Xung Kích', desc: 'Định kỳ nổ sóng gây sát thương quanh người', icon: '💫' },
];

export interface RPlayer {
  x: number; y: number;
  hp: number; maxHp: number;
  speed: number;
  dmg: number;
  attackCd: number; // seconds between volleys
  cooldownT: number;
  bolts: number;
  range: number;
  magnet: number;
  level: number;
  xp: number;
  xpNext: number;
  orbs: number;
  novaLevel: number;
  novaCd: number;
}

export interface REnemy {
  id: number;
  x: number; y: number;
  hp: number; maxHp: number;
  speed: number;
  dmg: number;
  radius: number;
  boss: boolean;
  hitT: number;
  slowT: number;
  orbT?: number; // hồi chiêu trúng vệ tinh
}

export interface RGem { id: number; x: number; y: number; value: number; }
export interface RBullet { x: number; y: number; vx: number; vy: number; life: number; dmg: number; r: number; }

export interface UpgradeChoice { id: UpgradeId; name: string; desc: string; icon: string; }

export interface RoguelikeState {
  player: RPlayer;
  enemies: REnemy[];
  gems: RGem[];
  bullets: RBullet[];
  time: number;
  kills: number;
  phase: 'play' | 'levelup' | 'over';
  choices: UpgradeChoice[];
  pendingLevels: number;
  spawnT: number;
  spawnGap: number;
  nextId: number;
  bossT: number;
  bossCount: number;
  events: string[];
  damageTaken: number;
  novaFx: number; // 0..1 hiệu ứng sóng xung kích
}

export function createRun(seed = 1): RoguelikeState {
  void seed;
  return {
    player: {
      x: ARENA.w / 2, y: ARENA.h / 2,
      hp: 100, maxHp: 100,
      speed: 220,
      dmg: 16,
      attackCd: 0.6,
      cooldownT: 0.4,
      bolts: 1,
      range: 300,
      magnet: 90,
      level: 1,
      xp: 0,
      xpNext: 10,
      orbs: 0,
      novaLevel: 0,
      novaCd: 0,
    },
    enemies: [],
    gems: [],
    bullets: [],
    time: 0,
    kills: 0,
    phase: 'play',
    choices: [],
    pendingLevels: 0,
    spawnT: 0.4,
    spawnGap: 1.15,
    nextId: 1,
    bossT: 40,
    bossCount: 0,
    events: [],
    damageTaken: 0,
    novaFx: 0,
  };
}

export function xpForLevel(level: number): number {
  return Math.round(10 + (level - 1) * 6 + Math.pow(level - 1, 1.6) * 2);
}

function spawnEnemy(s: RoguelikeState, boss: boolean, at?: { x: number; y: number }) {
  const p = s.player;
  let x = 0, y = 0;
  if (at) { x = at.x; y = at.y; }
  else {
    // spawn on a random point on the arena edge
    const side = Math.floor(Math.random() * 4);
    if (side === 0) { x = Math.random() * ARENA.w; y = -20; }
    else if (side === 1) { x = ARENA.w + 20; y = Math.random() * ARENA.h; }
    else if (side === 2) { x = Math.random() * ARENA.w; y = ARENA.h + 20; }
    else { x = -20; y = Math.random() * ARENA.h; }
  }
  const t = s.time;
  const scale = 1 + t / 60;
  const hp = boss ? Math.round(220 * scale) : Math.round(22 * scale);
  s.enemies.push({
    id: s.nextId++,
    x: Math.max(-40, Math.min(ARENA.w + 40, x)),
    y: Math.max(-40, Math.min(ARENA.h + 40, y)),
    hp, maxHp: hp,
    speed: boss ? 62 : 70 + Math.min(60, t * 0.35),
    dmg: boss ? 22 : 9,
    radius: boss ? 34 : 15,
    boss,
    hitT: 0,
    slowT: 0,
  });
  // keep spawn distance fair: never spawn right on top of the player
  const e = s.enemies[s.enemies.length - 1];
  if (Math.hypot(e.x - p.x, e.y - p.y) < 180) {
    e.x = p.x + (e.x >= p.x ? 1 : -1) * 260;
    e.y = p.y + (e.y >= p.y ? 1 : -1) * 200;
  }
}

export function rollChoices(s: RoguelikeState, rng: () => number = Math.random): UpgradeChoice[] {
  const pool = UPGRADES.filter((u) => {
    if (u.id === 'heal' && s.player.hp >= s.player.maxHp * 0.85) return false;
    return true;
  });
  const out: UpgradeChoice[] = [];
  const copy = pool.slice();
  while (out.length < 3 && copy.length) {
    const i = Math.floor(rng() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

/** Applies the chosen upgrade and resumes the run (or opens the next level-up). */
export function applyUpgrade(s: RoguelikeState, id: UpgradeId, rng: () => number = Math.random): boolean {
  if (s.phase !== 'levelup') return false;
  const p = s.player;
  if (id === 'dmg') p.dmg *= 1.25;
  else if (id === 'bolts') p.bolts = Math.min(9, p.bolts + 1);
  else if (id === 'cd') p.attackCd = Math.max(0.14, p.attackCd * 0.85);
  else if (id === 'speed') p.speed *= 1.12;
  else if (id === 'magnet') p.magnet *= 1.4;
  else if (id === 'hp') { p.maxHp += 25; p.hp = p.maxHp; }
  else if (id === 'heal') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
  else if (id === 'orb') p.orbs = Math.min(6, p.orbs + 1);
  else if (id === 'nova') { p.novaLevel = Math.min(5, p.novaLevel + 1); if (p.novaCd <= 0) p.novaCd = 2.5; }
  else return false;
  s.pendingLevels = Math.max(0, s.pendingLevels - 1);
  if (s.pendingLevels > 0) {
    s.choices = rollChoices(s, rng);
  } else {
    s.phase = 'play';
    s.choices = [];
  }
  s.events.push('upgrade:' + id);
  return true;
}

function nearestEnemy(s: RoguelikeState, x: number, y: number, range: number): REnemy | null {
  let best: REnemy | null = null;
  let bd = range;
  for (const e of s.enemies) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function fire(s: RoguelikeState) {
  const p = s.player;
  const target = nearestEnemy(s, p.x, p.y, p.range);
  if (!target) return;
  const base = Math.atan2(target.y - p.y, target.x - p.x);
  for (let i = 0; i < p.bolts; i++) {
    const spread = p.bolts === 1 ? 0 : (i - (p.bolts - 1) / 2) * 0.16;
    const a = base + spread;
    s.bullets.push({
      x: p.x, y: p.y,
      vx: Math.cos(a) * 640,
      vy: Math.sin(a) * 640,
      life: p.range / 640 + 0.15,
      dmg: p.dmg,
      r: 6,
    });
  }
  s.events.push('shoot');
}

function gainXp(s: RoguelikeState, value: number) {
  const p = s.player;
  p.xp += value;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    p.xpNext = xpForLevel(p.level);
    s.pendingLevels++;
  }
  if (s.pendingLevels > 0 && s.phase === 'play') {
    s.phase = 'levelup';
    s.choices = rollChoices(s);
    s.events.push('levelup');
  }
}

/** Advances the run by dt seconds. Mutates state. */
export function step(s: RoguelikeState, dt: number, input: { dx: number; dy: number } = { dx: 0, dy: 0 }) {
  dt = Math.min(0.05, Math.max(0, dt));
  if (s.phase !== 'play') return;
  s.time += dt;
  const p = s.player;

  // ---- player movement ----
  let dx = input.dx, dy = input.dy;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  p.x = Math.max(PLAYER_R, Math.min(ARENA.w - PLAYER_R, p.x + dx * p.speed * dt));
  p.y = Math.max(PLAYER_R, Math.min(ARENA.h - PLAYER_R, p.y + dy * p.speed * dt));

  // ---- spawning ----
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    spawnEnemy(s, false);
    s.spawnGap = Math.max(0.32, 1.15 - s.time * 0.008);
    s.spawnT = s.spawnGap;
  }
  s.bossT -= dt;
  if (s.bossT <= 0) {
    spawnEnemy(s, true);
    s.bossCount++;
    s.bossT = 42;
    s.events.push('boss');
  }

  // ---- auto attack ----
  p.cooldownT -= dt;
  if (p.cooldownT <= 0) {
    if (nearestEnemy(s, p.x, p.y, p.range)) {
      fire(s);
      p.cooldownT = p.attackCd;
    } else {
      p.cooldownT = 0;
    }
  }

  // ---- bullets ----
  for (const b of s.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  for (let i = s.bullets.length - 1; i >= 0; i--) {
    const b = s.bullets[i];
    if (b.life <= 0 || b.x < -30 || b.x > ARENA.w + 30 || b.y < -30 || b.y > ARENA.h + 30) {
      s.bullets.splice(i, 1);
      continue;
    }
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) <= e.radius + b.r) {
        e.hp -= b.dmg;
        e.hitT = 0.14;
        b.life = -1;
        s.events.push('hit');
        break;
      }
    }
    if (b.life < 0) s.bullets.splice(i, 1);
  }

  // ---- enemies chase and hit the player ----
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    e.hitT = Math.max(0, e.hitT - dt);
    if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - dt);
    const ex = p.x - e.x, ey = p.y - e.y;
    const d = Math.hypot(ex, ey) || 1;
    e.x += (ex / d) * e.speed * dt;
    e.y += (ey / d) * e.speed * dt;
    if (d < e.radius + PLAYER_R) {
      e.x = p.x - (ex / d) * (e.radius + PLAYER_R);
      e.y = p.y - (ey / d) * (e.radius + PLAYER_R);
      // contact damage over time (ticks every ~0.4s per enemy via cooldown on speed hack)
      if (e.hitT <= 0) {
        e.hitT = 0.45;
        p.hp -= e.dmg;
        s.damageTaken += e.dmg;
        s.events.push('hurt');
      }
    }
  }

  // ---- deaths -> gems ----
  for (const e of s.enemies) {
    if (e.hp > 0) continue;
    s.kills++;
    const value = e.boss ? 25 : 2 + Math.floor(s.time / 30);
    const drops = e.boss ? 6 : 1;
    for (let k = 0; k < drops; k++) {
      s.gems.push({
        id: s.nextId++,
        x: e.x + (Math.random() - 0.5) * (e.boss ? 50 : 10),
        y: e.y + (Math.random() - 0.5) * (e.boss ? 50 : 10),
        value: k === 0 ? value : Math.ceil(value / 3),
      });
    }
    s.events.push(e.boss ? 'kill:boss' : 'kill');
  }
  s.enemies = s.enemies.filter((e) => e.hp > 0);

  // ---- gems magnet & pickup ----
  for (let i = s.gems.length - 1; i >= 0; i--) {
    const g = s.gems[i];
    const gx = p.x - g.x, gy = p.y - g.y;
    const gd = Math.hypot(gx, gy) || 1;
    if (gd < p.magnet) {
      const pull = Math.min(gd, (520 * (1 - gd / (p.magnet * 1.4))) * dt);
      g.x += (gx / gd) * pull;
      g.y += (gy / gd) * pull;
    }
    if (gd < 26) {
      s.gems.splice(i, 1);
      gainXp(s, g.value);
      s.events.push('gem');
    }
  }

  // ---- vệ tinh xoay quanh người ----
  if (s.novaFx > 0) s.novaFx = Math.max(0, s.novaFx - dt * 1.8);
  if (p.orbs > 0) {
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      const cdt = Math.max(0, (e.orbT ?? 0) - dt);
      e.orbT = cdt;
      if (cdt > 0) continue;
      for (let i = 0; i < p.orbs; i++) {
        const a = s.time * 2.6 + (i * Math.PI * 2) / p.orbs;
        const ox = p.x + Math.cos(a) * 72;
        const oy = p.y + Math.sin(a) * 72;
        if (Math.hypot(e.x - ox, e.y - oy) <= e.radius + 12) {
          e.hp -= p.dmg * 0.7;
          e.hitT = 0.14;
          e.orbT = 0.35;
          s.events.push('orb');
          break;
        }
      }
    }
  }

  // ---- sóng xung kích định kỳ ----
  if (p.novaLevel > 0) {
    p.novaCd -= dt;
    if (p.novaCd <= 0) {
      p.novaCd = 5.5;
      s.novaFx = 1;
      const radius = 150 + p.novaLevel * 14;
      const dmg = p.dmg * 1.4 * p.novaLevel;
      for (const e of s.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.radius) {
          e.hp -= dmg;
          e.hitT = 0.14;
        }
      }
      s.events.push('nova');
    }
  }

  // ---- defeat ----
  if (p.hp <= 0) {
    p.hp = 0;
    s.phase = 'over';
    s.events.push('over');
  }
}

export function drainEvents(s: RoguelikeState): string[] {
  const out = s.events.slice();
  s.events.length = 0;
  return out;
}

/** Simple score formula for the leaderboard. */
export function runScore(s: RoguelikeState): number {
  return Math.round(s.time * 2 + s.kills * 5 + s.player.level * 20);
}
