export interface Player { x: number; y: number; hp: number; speed: number }
export interface Zombie { id: number; x: number; y: number; hp: number; speed: number }
export interface Bullet { id: number; x: number; y: number; vx: number; vy: number; life: number }
export interface ZombieState {
  player: Player;
  zombies: Zombie[];
  bullets: Bullet[];
  wave: number;
  score: number;
  phase: 'play' | 'lose' | 'win';
  spawnT: number;
  fireCd: number;
  zombieId: number;
  bulletId: number;
}

const W = 800, H = 600;

export function newZombie(seed = 1): ZombieState {
  return {
    player: { x: W / 2, y: H / 2, hp: 100, speed: 220 },
    zombies: [],
    bullets: [],
    wave: 1,
    score: 0,
    phase: 'play',
    spawnT: 1,
    fireCd: 0,
    zombieId: 0,
    bulletId: 0,
  };
}

export function spawnWave(s: ZombieState, n: number) {
  for (let i = 0; i < n; i++) {
    const side = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    if (side === 0) { x = Math.random() * W; y = -20; }
    else if (side === 1) { x = W + 20; y = Math.random() * H; }
    else if (side === 2) { x = Math.random() * W; y = H + 20; }
    else { x = -20; y = Math.random() * H; }
    s.zombies.push({ id: s.zombieId++, x, y, hp: 2 + Math.floor(s.wave / 2), speed: 60 + s.wave * 8 });
  }
}

export function shoot(s: ZombieState, dx: number, dy: number) {
  if (s.fireCd > 0) return;
  const len = Math.hypot(dx, dy) || 1;
  s.bullets.push({ id: s.bulletId++, x: s.player.x, y: s.player.y, vx: (dx / len) * 420, vy: (dy / len) * 420, life: 1.2 });
  s.fireCd = 0.18;
}

export function step(s: ZombieState, dt: number, moveX: number, moveY: number, aimX: number, aimY: number, firing: boolean) {
  if (s.phase !== 'play') return;
  // player move
  const pl = s.player;
  pl.x = Math.max(16, Math.min(W - 16, pl.x + moveX * pl.speed * dt));
  pl.y = Math.max(16, Math.min(H - 16, pl.y + moveY * pl.speed * dt));
  s.fireCd = Math.max(0, s.fireCd - dt);
  if (firing) shoot(s, aimX - pl.x, aimY - pl.y);

  // zombies move toward player
  for (const z of s.zombies) {
    const dx = pl.x - z.x, dy = pl.y - z.y;
    const d = Math.hypot(dx, dy) || 1;
    z.x += (dx / d) * z.speed * dt;
    z.y += (dy / d) * z.speed * dt;
  }

  // bullets
  for (const b of s.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  s.bullets = s.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

  // bullet-zombie collisions
  for (const b of s.bullets) {
    if (b.life <= 0) continue;
    for (const z of s.zombies) {
      if (z.hp <= 0) continue;
      if (Math.hypot(b.x - z.x, b.y - z.y) < 14) {
        z.hp -= 1;
        b.life = 0;
        if (z.hp <= 0) { s.score += 10; }
      }
    }
  }
  s.zombies = s.zombies.filter((z) => z.hp > 0);

  // zombie-player collisions
  for (const z of s.zombies) {
    if (Math.hypot(z.x - pl.x, z.y - pl.y) < 18) {
      pl.hp -= 20 * dt;
    }
  }
  if (pl.hp <= 0) { pl.hp = 0; s.phase = 'lose'; }

  // spawn timer
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    spawnWave(s, 3 + s.wave);
    s.wave++;
    s.spawnT = Math.max(2, 6 - s.wave * 0.3);
    if (s.wave > 10) s.phase = 'win';
  }
}