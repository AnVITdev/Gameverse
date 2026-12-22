// Đảo Sinh Tồn — logic thuần: 8 đấu thủ (bạn + 7 máy), bắn tự ngắm, nhặt đồ, vòng bo thu nhỏ.

export const HALF = 1600;
export const FIGHTER_R = 20;
export const PLAYER_SPEED = 250;
export const BOT_SPEED = 190;
export const PLAYER_HP = 100;
export const BOT_HP = 80;
export const BOTS = 7;
export const PICK_R = 36;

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
  { name: 'Súng ngắn', dmg: 14, cd: 0.34, speed: 1150, spread: 0.025, range: 820, pellets: 1, color: '#ffe27a', pref: 380 },
  { name: 'Tiểu liên', dmg: 9, cd: 0.115, speed: 1250, spread: 0.085, range: 760, pellets: 1, color: '#8fe6ff', pref: 300 },
  { name: 'Súng trường', dmg: 28, cd: 0.56, speed: 1550, spread: 0.012, range: 1350, pellets: 1, color: '#ff9f7a', pref: 560 },
  { name: 'Súng săn', dmg: 10, cd: 0.85, speed: 1050, spread: 0.2, range: 520, pellets: 5, color: '#ffd166', pref: 190 },
];

/** bán kính vòng bo qua từng giai đoạn (bắt đầu 1500 → cuối 40) */
export const ZONE_RADII = [1500, 920, 580, 330, 150, 40];
export const ZONE_WAIT = 15;
export const ZONE_SHRINK = 11;
export const ZONE_DPS0 = 4;
export const ZONE_DPS_STEP = 3.5;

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
  /** máy: thời điểm chọn điểm đến / chọn đích kế tiếp */
  thinkT: number;
  tx: number;
  ty: number;
  strafe: number;
  strafeT: number;
  /** độ chính xác 0..1 (máy bắn trượt có chủ đích) */
  acc: number;
  hue: string;
  speed: number;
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
export interface Pickup {
  id: number;
  kind: 'med' | 'gun';
  x: number;
  y: number;
  t: number;
}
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
  fighters: Fighter[];
  bullets: Bullet[];
  pickups: Pickup[];
  zone: Zone;
  feed: FeedLine[];
  time: number;
  over: boolean;
  won: boolean;
  rank: number;
  kills: number;
  nextId: number;
  /** tổng số đạn đã bắn (cho nhịp âm thanh) */
  shots: number;
  playerHitsTaken: number;
}
export interface StepIn { mx: number; my: number; shoot: boolean; }
export interface StepEvents {
  playerShot: boolean;
  playerHit: boolean;
  playerHurt: boolean;
  playerKilled: boolean;
  picked: '' | 'med' | 'gun';
  phaseUp: boolean;
  zoneHit: boolean;
  died: boolean;
  won: boolean;
}

const BOT_NAMES = ['Sói Xám', 'Báo Đốm', 'Cá Mập', 'Kền Kền', 'Hổ Đất', 'Rắn Độc', 'Gấu Núi'];
const BOT_HUES = ['#ff7a59', '#ff5d8f', '#c77dff', '#ffb703', '#8ac926', '#4cc9f0', '#f72585'];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function zoneDamage(stage: number): number {
  return ZONE_DPS0 + stage * ZONE_DPS_STEP;
}

export function newGame(rng: () => number = Math.random): SurvivalState {
  const fighters: Fighter[] = [];
  const player: Fighter = {
    id: 0, name: 'Bạn', x: 0, y: 0, hp: PLAYER_HP, maxHp: PLAYER_HP, alive: true, bot: false, angle: 0,
    weapon: 0, cool: 0, hitFlash: 0, kills: 0, thinkT: 0, tx: 0, ty: 0, strafe: 1, strafeT: 0, acc: 1, hue: '#3df5ff', speed: PLAYER_SPEED,
  };
  fighters.push(player);
  for (let i = 0; i < BOTS; i++) {
    const a = (i / BOTS) * Math.PI * 2 + 0.4;
    const r = 620 + rng() * 520;
    const wpn = rng() < 0.45 ? 0 : rng() < 0.6 ? 1 : rng() < 0.7 ? 2 : 3;
    fighters.push({
      id: i + 1, name: BOT_NAMES[i % BOT_NAMES.length], x: Math.cos(a) * r, y: Math.sin(a) * r,
      hp: BOT_HP, maxHp: BOT_HP, alive: true, bot: true, angle: a + Math.PI, weapon: wpn, cool: 0.8 + rng(),
      hitFlash: 0, kills: 0, thinkT: rng() * 0.4, tx: Math.cos(a) * r * 0.5, ty: Math.sin(a) * r * 0.5,
      strafe: rng() < 0.5 ? -1 : 1, strafeT: 1 + rng() * 2, acc: 0.5 + rng() * 0.34, hue: BOT_HUES[i % BOT_HUES.length],
      speed: BOT_SPEED + rng() * 20,
    });
  }
  return {
    fighters, bullets: [], pickups: [],
    zone: { r: ZONE_RADII[0], stage: 0, wait: ZONE_WAIT, shrink: ZONE_SHRINK, shrinking: false, done: false },
    feed: [], time: 0, over: false, won: false, rank: 0, kills: 0, nextId: 1, shots: 0, playerHitsTaken: 0,
  };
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

/** góc bắn từ (x1,y1) tới (x2,y2) */
export function aimAngle(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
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
  if (r < 0.52) s.pickups.push({ id: s.nextId++, kind: 'med', x: f.x + (rng() - 0.5) * 24, y: f.y + (rng() - 0.5) * 24, t: 0 });
  else if (r < 0.86) s.pickups.push({ id: s.nextId++, kind: 'gun', x: f.x + (rng() - 0.5) * 24, y: f.y + (rng() - 0.5) * 24, t: 0 });
}

function killFighter(s: SurvivalState, f: Fighter, killer: Fighter | null, rng: () => number, reason: 'shot' | 'zone'): void {
  if (!f.alive) return;
  f.alive = false;
  f.hp = 0;
  if (killer && killer.id !== f.id) killer.kills++;
  if (killer && killer.id === 0) s.kills++;
  const text = reason === 'zone' ? `☠️ Vòng bo nuốt ${f.name}` : killer ? `${killer.id === 0 ? 'Bạn' : killer.name} hạ ${f.name}` : `${f.name} gục ngã`;
  s.feed.unshift({ text, t: 4, color: f.id === 0 ? '#ff8fa3' : killer?.id === 0 ? '#7dffb2' : '#ffd6a8' });
  if (s.feed.length > 5) s.feed.length = 5;
  if (reason === 'shot') dropLoot(s, f, rng);
}

/** vòng bo tiến thêm một bước nhỏ; trả về true nếu vừa chuyển giai đoạn. */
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

/** một bước mô phỏng; `dt` giây. */
export function stepGame(s: SurvivalState, dt: number, inp: StepIn, rng: () => number = Math.random): StepEvents {
  const ev: StepEvents = { playerShot: false, playerHit: false, playerHurt: false, playerKilled: false, picked: '', phaseUp: false, zoneHit: false, died: false, won: false };
  if (s.over) return ev;
  s.time += dt;
  const z = s.zone;
  if (advanceZone(z, dt)) ev.phaseUp = true;

  const player = s.fighters[0];
  const zr2 = z.r * z.r;

  // ---------- người chơi di chuyển ----------
  if (player.alive) {
    const len = Math.hypot(inp.mx, inp.my);
    if (len > 0.05) {
      const k = Math.min(1, len);
      player.x = clamp(player.x + (inp.mx / len) * k * player.speed * dt, -HALF, HALF);
      player.y = clamp(player.y + (inp.my / len) * k * player.speed * dt, -HALF, HALF);
    }
    // tự ngắm mục tiêu gần nhất trong tầm
    const w = WEAPONS[player.weapon];
    const target = nearestEnemy(s, player, w.range);
    if (target) player.angle = aimAngle(player.x, player.y, target.x, target.y);
    if (inp.shoot && player.cool <= 0 && target) {
      spawnBullets(s, player, player.angle, 1, rng);
      ev.playerShot = true;
    }
  }

  // ---------- máy: di chuyển + ngắm + bắn ----------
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
    // ngoài vòng bo thì chạy về giữa
    if (distC > z.r * 0.86 && distC > 1) {
      f.tx = dxc / distC;
      f.ty = dyc / distC;
      f.thinkT = 0.2;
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
        // đi ngang né đòn
        f.tx = (-dy / d) * f.strafe;
        f.ty = (dx / d) * f.strafe;
      }
      f.angle = aimAngle(f.x, f.y, target.x, target.y);
    } else {
      if (f.thinkT <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 40) {
        // chọn điểm ngẫu nhiên trong vòng bo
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
    // bắn
    f.cool -= dt;
    if (target && f.cool <= 0) {
      const d = Math.hypot(target.x - f.x, target.y - f.y);
      const maxR = Math.min(w.range, target.id === 0 ? 640 : 520);
      if (d <= maxR) {
        const acc = target.id === 0 ? f.acc : f.acc * 0.72;
        const err = rng() < 1 - acc ? (rng() - 0.5) * 0.5 : 0;
        spawnBullets(s, f, f.angle + err, 1, rng);
      }
    }
  }

  // ---------- đạn ----------
  for (let i = s.bullets.length - 1; i >= 0; i--) {
    const b = s.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let dead = b.life <= 0 || Math.abs(b.x) > HALF + 80 || Math.abs(b.y) > HALF + 80;
    if (!dead) {
      for (const f of s.fighters) {
        if (!f.alive || f.id === b.own) continue;
        const dx = f.x - b.x, dy = f.y - b.y;
        if (dx * dx + dy * dy <= FIGHTER_R * FIGHTER_R) {
          f.hp -= b.dmg;
          f.hitFlash = 0.18;
          if (f.id === 0) {
            ev.playerHurt = true;
            s.playerHitsTaken += 1;
          } else if (b.own === 0) {
            ev.playerHit = true;
          }
          if (f.hp <= 0) {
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

  // ---------- vòng bo gây sát thương ----------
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

  // ---------- nhặt đồ ----------
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i];
    p.t += dt;
    if (!player.alive) continue;
    const dx = p.x - player.x, dy = p.y - player.y;
    if (dx * dx + dy * dy <= (PICK_R + FIGHTER_R) ** 2) {
      if (p.kind === 'med') {
        player.hp = Math.min(player.maxHp, player.hp + 35);
        ev.picked = 'med';
      } else {
        player.weapon = Math.min(WEAPONS.length - 1, player.weapon + 1);
        ev.picked = 'gun';
      }
      s.pickups.splice(i, 1);
    }
  }
  // hồi cooldown người chơi (đã tiêu khi bắn)
  if (player.alive && player.cool > 0) player.cool -= dt;

  // ---------- dòng sự kiện ----------
  for (let i = s.feed.length - 1; i >= 0; i--) {
    s.feed[i].t -= dt;
    if (s.feed[i].t <= 0) s.feed.splice(i, 1);
  }

  // ---------- kết thúc ----------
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
  if (rank === 1) return 'Vô địch đảo!';
  if (rank <= 3) return 'Trụ lại tới top 3';
  if (rank <= 5) return 'Chiến binh dày dạn';
  return 'Tân binh tập sự';
}

export function rankStars(rank: number): number {
  if (rank === 1) return 3;
  if (rank <= 3) return 2;
  if (rank <= 5) return 1;
  return 0;
}
