// Spaceship Shooter — pure logic: spaceships, many enemy types, power-ups, bosses, combos.
export const W = 1280;
export const H = 720;
export const PLAYER_Y = H - 90;
export const PLAYER_SPEED = 380;
export const PLAYER_COOLDOWN = 0.22;
export const PLAYER_COOLDOWN_RAPID = 0.12;
export const BULLET_SPEED = 560;
export const BULLET_R = 4;
export const ENEMY_R = 22;
export const PLAYER_R = 24;
export const LIVES = 3;
const TAU = Math.PI * 2;

export type EnemyKind = 'scout' | 'tank' | 'bomber' | 'boss';
export type PowerType = 'rapid' | 'spread' | 'shield' | 'bomb';

export interface Enemy {
  x: number; y: number; vx: number; vy: number;
  hp: number; maxHp: number; kind: EnemyKind;
  shootT: number;
  wobble: number;
}

export interface PowerUp { x: number; y: number; vy: number; type: PowerType; t: number; }

export interface EBullet { x: number; y: number; vx: number; vy: number; }

export interface SpaceState {
  playerX: number;
  cooldown: number;
  weapon: 'normal' | 'rapid' | 'spread';
  weaponT: number;
  shieldT: number;
  bombs: number;
  bullets: { x: number; y: number; vx: number }[];
  enemies: Enemy[];
  eBullets: EBullet[];
  powerUps: PowerUp[];
  lives: number;
  score: number;
  combo: number;
  comboT: number;
  wave: number;
  spawnT: number;
  toSpawn: number;
  waveT: number;
  bossActive: boolean;
  over: boolean;
  flash: number;
  dashT: number;/// surfing
  dashCd: number;/// surfing
  dashDir: number;
  dashInvuln: number;/// Short invulnerability while gliding
  events: string[];
}

export function newState(): SpaceState {
  return {
    playerX: W / 2, cooldown: 0, weapon: 'normal', weaponT: 0, shieldT: 0, bombs: 1,
    bullets: [], enemies: [], eBullets: [], powerUps: [],
    lives: LIVES, score: 0, combo: 0, comboT: 0,
    wave: 1, spawnT: 0.7, toSpawn: 8, waveT: 0, bossActive: false, over: false, flash: 0,
    dashT: 0, dashCd: 0, dashDir: 1, dashInvuln: 0, events: [],
  };
}

export function drainEvents(s: SpaceState): string[] {
  const out = s.events.slice();
  s.events.length = 0;
  return out;
}

export function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }

const enemyDef = (kind: EnemyKind, wave: number) => {
  const baseHp = kind === 'scout' ? 1 : kind === 'tank' ? 3 : kind === 'bomber' ? 2 : 12 + wave * 2;
  const speed = (kind === 'scout' ? 90 : kind === 'tank' ? 30 : kind === 'bomber' ? 50 : 25) + wave * 6;
  return { hp: baseHp, speed };
};

export function spawnEnemy(s: SpaceState, rng: () => number = Math.random) {
  const wave = s.wave;
  let kind: EnemyKind = 'scout';
  const r = rng();
  if (wave >= 3 && r < 0.18) kind = 'tank';
  else if (wave >= 2 && r < 0.38) kind = 'bomber';
  if (wave % 5 === 0 && s.toSpawn === 1 && !s.bossActive) { kind = 'boss'; s.bossActive = true; }
  const def = enemyDef(kind, wave);
  const x = 60 + rng() * (W - 120);
  const vy = kind === 'boss' ? 18 : def.speed;
  s.enemies.push({ x, y: -ENEMY_R * 2, vx: (rng() - 0.5) * (kind === 'scout' ? 80 : 40), vy, hp: def.hp, maxHp: def.hp, kind, shootT: 1 + rng() * 2, wobble: rng() * TAU });
}

export function stepSpace(s: SpaceState, dt: number, input: { left: boolean; right: boolean; fire: boolean; bomb: boolean; dash?: boolean }, rng: () => number = Math.random) {
  if (s.over) return;
  // timers
  if (s.weaponT > 0) { s.weaponT -= dt; if (s.weaponT <= 0) s.weapon = 'normal'; }
  if (s.shieldT > 0) s.shieldT = Math.max(0, s.shieldT - dt);
  if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
  if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
  if (s.dashCd > 0) s.dashCd = Math.max(0, s.dashCd - dt);
  if (s.dashInvuln > 0) s.dashInvuln = Math.max(0, s.dashInvuln - dt);

  // dash
  if (input.dash && s.dashCd <= 0 && s.dashT <= 0) {
    s.dashDir = input.left ? -1 : input.right ? 1 : s.dashDir;
    s.dashT = 0.18;
    s.dashCd = 2.2;
    s.dashInvuln = 0.4;
    s.events.push('dash');
  }

  // player move
  let vx = 0;
  let spd = PLAYER_SPEED;
  if (s.dashT > 0) {
    s.dashT -= dt;
    vx = s.dashDir * PLAYER_SPEED * 3.4;
  } else {
    if (input.left) vx -= PLAYER_SPEED;
    if (input.right) vx += PLAYER_SPEED;
  }
  spd = 1;
  s.playerX = clamp(s.playerX + vx * spd * dt, PLAYER_R + 20, W - PLAYER_R - 20);

  // fire
  if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
  const cd = s.weapon === 'rapid' ? PLAYER_COOLDOWN_RAPID : PLAYER_COOLDOWN;
  if (input.fire && s.cooldown <= 0) {
    s.cooldown = cd;
    if (s.weapon === 'spread') {
      for (const a of [-0.25, 0, 0.25]) {
        s.bullets.push({ x: s.playerX, y: PLAYER_Y - 20, vx: Math.sin(a) * 180 });
      }
    } else {
      s.bullets.push({ x: s.playerX, y: PLAYER_Y - 20, vx: 0 });
    }
    // bullet vy handled in update with speed
  }

  // bomb
  if (input.bomb && s.bombs > 0) {
    s.bombs--;
    s.events.push('bomb');
    // destroy all enemy bullets and damage enemies
    s.eBullets = [];
    for (const e of s.enemies) { e.hp -= 3; }
    s.enemies = s.enemies.filter((e) => e.hp > 0);
    if (s.bossActive && !s.enemies.some((e) => e.kind === 'boss')) s.bossActive = false;
    s.flash = 0.4;
  }

  // bullets update
  for (const b of s.bullets) { b.x += b.vx * dt; b.y -= BULLET_SPEED * dt; }
  s.bullets = s.bullets.filter((b) => b.y > -10);

  // enemy bullets
  for (const b of s.eBullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  s.eBullets = s.eBullets.filter((b) => b.y < H + 20 && b.x > -20 && b.x < W + 20);

  // spawn
  if (s.toSpawn > 0 && !s.bossActive) {
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      spawnEnemy(s, rng);
      s.toSpawn--;
      s.spawnT = Math.max(0.25, 0.8 - s.wave * 0.04);
    }
  }

  // update enemies
  for (const e of s.enemies) {
    e.wobble += dt * 2;
    e.x += (e.vx + Math.sin(e.wobble) * (e.kind === 'scout' ? 40 : 15)) * dt;
    e.y += e.vy * dt;
    if (e.x < ENEMY_R) { e.x = ENEMY_R; e.vx = Math.abs(e.vx); }
    if (e.x > W - ENEMY_R) { e.x = W - ENEMY_R; e.vx = -Math.abs(e.vx); }
    // shooting
    e.shootT -= dt;
    if (e.shootT <= 0) {
      e.shootT = e.kind === 'boss' ? 0.9 : e.kind === 'bomber' ? 1.6 : 3.0;
      const speed = e.kind === 'boss' ? 260 : 200;
      const dx = s.playerX - e.x;
      const dy = PLAYER_Y - e.y;
      const len = Math.hypot(dx, dy) || 1;
      if (e.kind === 'boss' || e.kind === 'bomber') s.events.push('enemyfire');
      s.eBullets.push({ x: e.x, y: e.y, vx: (dx / len) * speed, vy: (dy / len) * speed });
      if (e.kind === 'bomber') {
        s.eBullets.push({ x: e.x, y: e.y, vx: (dx / len) * speed + 60, vy: (dy / len) * speed });
        s.eBullets.push({ x: e.x, y: e.y, vx: (dx / len) * speed - 60, vy: (dy / len) * speed });
      }
    }
  }

  // bullets vs enemies
  for (const b of [...s.bullets]) {
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      const dx = b.x - e.x, dy = b.y - e.y;
      const r = ENEMY_R + (e.kind === 'boss' ? 10 : 0);
      if (dx * dx + dy * dy < (BULLET_R + r) * (BULLET_R + r)) {
        e.hp -= 1;
        s.bullets = s.bullets.filter((x) => x !== b);
        if (e.hp <= 0) {
          const base = e.kind === 'scout' ? 10 : e.kind === 'tank' ? 30 : e.kind === 'bomber' ? 25 : 200;
          s.combo = Math.min(s.combo + 1, 99);
          s.comboT = 2.2;
          s.score += base * s.wave * (1 + Math.floor(s.combo / 5) * 0.5);
          // power-up drop
          if (rng() < (e.kind === 'boss' ? 1 : 0.18)) {
            const types: PowerType[] = ['rapid', 'spread', 'shield', 'bomb'];
            s.powerUps.push({ x: e.x, y: e.y, vy: 60, type: types[Math.floor(rng() * types.length)], t: 0 });
          }
          s.events.push(e.kind === 'boss' ? 'bossdown' : 'kill');
          if (e.kind === 'boss') s.bossActive = false;
        }
        break;
      }
    }
  }
  s.enemies = s.enemies.filter((e) => e.hp > 0);

  // enemy bullets vs player
  if (s.shieldT <= 0 && s.dashInvuln <= 0) {
    for (const b of [...s.eBullets]) {
      const dx = b.x - s.playerX, dy = b.y - PLAYER_Y;
      if (dx * dx + dy * dy < (PLAYER_R + 4) * (PLAYER_R + 4)) {
        s.eBullets = s.eBullets.filter((x) => x !== b);
        s.lives -= 1;
        s.combo = 0;
        s.flash = 0.4;
        s.events.push('hurt');
        if (s.lives <= 0) { s.lives = 0; s.over = true; }
      }
    }
  } else if (s.shieldT > 0) {
    // shield destroys enemy bullets on contact
    s.eBullets = s.eBullets.filter((b) => {
      const dx = b.x - s.playerX, dy = b.y - PLAYER_Y;
      return !(dx * dx + dy * dy < (PLAYER_R + 14) * (PLAYER_R + 14));
    });
  }

  // enemy collision with player
  if (s.shieldT <= 0 && s.dashInvuln <= 0) {
    for (const e of [...s.enemies]) {
      const dx = e.x - s.playerX, dy = e.y - PLAYER_Y;
      if (dx * dx + dy * dy < (ENEMY_R + PLAYER_R) * (ENEMY_R + PLAYER_R)) {
        s.enemies = s.enemies.filter((x) => x !== e);
        s.lives -= 1;
        s.combo = 0;
        s.events.push('hurt');
        if (s.lives <= 0) { s.lives = 0; s.over = true; }
      }
    }
  }

  // enemy reaches bottom
  for (const e of [...s.enemies]) {
    if (e.y > H + ENEMY_R) {
      s.enemies = s.enemies.filter((x) => x !== e);
      s.lives -= 1;
      s.combo = 0;
      s.events.push('hurt');
      if (e.kind === 'boss') s.bossActive = false;
      if (s.lives <= 0) { s.lives = 0; s.over = true; }
    }
  }

  // power-ups
  for (const p of s.powerUps) { p.y += p.vy * dt; p.t += dt; }
  s.powerUps = s.powerUps.filter((p) => p.y < H + 20);
  for (const p of [...s.powerUps]) {
    const dx = p.x - s.playerX, dy = p.y - PLAYER_Y;
    if (dx * dx + dy * dy < (PLAYER_R + 14) * (PLAYER_R + 14)) {
      s.powerUps = s.powerUps.filter((x) => x !== p);
      if (p.type === 'rapid') { s.weapon = 'rapid'; s.weaponT = 8; }
      else if (p.type === 'spread') { s.weapon = 'spread'; s.weaponT = 8; }
      else if (p.type === 'shield') { s.shieldT = 6; }
      else if (p.type === 'bomb') { s.bombs += 1; }
      s.score += 25;
      s.events.push('power:' + p.type);
    }
  }

  // wave progression
  if (s.toSpawn <= 0 && s.enemies.length === 0 && !s.over) {
    s.waveT += dt;
    if (s.waveT > 1.6) {
      s.events.push('wave');
      s.wave += 1;
      s.toSpawn = 8 + (s.wave - 1) * 2;
      s.spawnT = 0.7;
      s.waveT = 0;
      s.bossActive = false;
    }
  } else {
    s.waveT = 0;
  }
}
