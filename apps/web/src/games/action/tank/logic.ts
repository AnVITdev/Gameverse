// Tank Battle — pure logic: 2 tanks, movement, shooting, wall collision, health, kill points.
export const W = 1280;
export const H = 720;
export const TANK_R = 26;
export const TANK_SPEED = 180;
export const TANK_TURN = 3.2; // rad/s
export const BULLET_SPEED = 420;
export const BULLET_R = 5;
export const BULLET_LIFE = 1.6;
export const FIRE_COOLDOWN = 0.55;
export const TANK_HP = 3;
export const WIN_KILLS = 3;
export const RESPAWN_T = 1.2;

export type AiLevel = 'easy' | 'normal' | 'hard' | 'asia';
export const AI_LEVELS: { id: AiLevel; label: string; speed: number; err: number; fireRange: number }[] = [
  { id: 'easy', label: 'Easy', speed: 130, err: 70, fireRange: 520 },
  { id: 'normal', label: 'Normal', speed: 180, err: 30, fireRange: 600 },
  { id: 'hard', label: 'Hard', speed: 240, err: 8, fireRange: 720 },
  { id: 'asia', label: 'ASIA', speed: 320, err: 0, fireRange: 950 },
];

export interface Vec { x: number; y: number; }

export interface Tank {
  x: number; y: number;
  angle: number;/// barrel direction (rad)
  vx: number; vy: number;
  hp: number;
  cooldown: number;
  kills: number;
  dead: boolean;
  respawnT: number;
  invuln: number;
  rapidT: number;/// How long does it take to shoot quickly?
}

export type PickupKind = 'rapid' | 'shield' | 'heal';
export interface Pickup { x: number; y: number; kind: PickupKind; life: number; t: number; }

export interface Bullet {
  x: number; y: number;
  vx: number; vy: number;
  owner: 0 | 1; // 0 player, 1 enemy
  life: number;
}

export interface Wall { x: number; y: number; w: number; h: number; }

export interface TankState {
  tanks: [Tank, Tank];
  bullets: Bullet[];
  pickups: Pickup[];
  events: string[];
  walls: Wall[];
  time: number;
  over: boolean;
  winner: 0 | 1 | 2; // 0 none, 1 player, 2 enemy
  aiLevel: AiLevel;
}

export interface TankInput {
  move: number; // -1 back, 0 stop, 1 forward
  turn: number; // -1 left, 0, 1 right
  fire: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function makeTank(x: number, y: number, angle: number): Tank {
  return { x, y, angle, vx: 0, vy: 0, hp: TANK_HP, cooldown: 0, kills: 0, dead: false, respawnT: 0, invuln: 0, rapidT: 0 };
}

function defaultWalls(): Wall[] {
  return [
    { x: 300, y: 200, w: 40, h: 320 },
    { x: 940, y: 200, w: 40, h: 320 },
    { x: 520, y: 320, w: 240, h: 40 },
    { x: 520, y: 360, w: 240, h: 40 },
  ];
}

export function newState(seed = 0): TankState {
  const walls = defaultWalls();
  const t0 = makeTank(200, H / 2, 0);
  const t1 = makeTank(W - 200, H / 2, Math.PI);
  return { tanks: [t0, t1], bullets: [], pickups: [], events: [], walls, time: 0, over: false, winner: 0, aiLevel: 'normal' };
}

export function resetTank(t: Tank, x: number, y: number, angle: number) {
  t.x = x; t.y = y; t.angle = angle; t.vx = 0; t.vy = 0;
  t.hp = TANK_HP; t.cooldown = 0; t.dead = false; t.respawnT = 0; t.invuln = 1.0; t.rapidT = 0;
}

export function dist(a: Vec, b: Vec): number {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function circleRectHit(cx: number, cy: number, r: number, w: Wall): boolean {
  const nx = clamp(cx, w.x, w.x + w.w);
  const ny = clamp(cy, w.y, w.y + w.h);
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

function inBounds(t: Tank): void {
  t.x = clamp(t.x, TANK_R + 20, W - TANK_R - 20);
  t.y = clamp(t.y, TANK_R + 20, H - TANK_R - 20);
}

function separateFromWalls(t: Tank, walls: Wall[]): void {
  for (const w of walls) {
    if (!circleRectHit(t.x, t.y, TANK_R, w)) continue;
    // push out along smallest overlap
    const left = (t.x + TANK_R) - w.x;
    const right = (w.x + w.w) - (t.x - TANK_R);
    const top = (t.y + TANK_R) - w.y;
    const bottom = (w.y + w.h) - (t.y - TANK_R);
    const min = Math.min(left, right, top, bottom);
    if (min === left) t.x = w.x - TANK_R - 0.5;
    else if (min === right) t.x = w.x + w.w + TANK_R + 0.5;
    else if (min === top) t.y = w.y - TANK_R - 0.5;
    else t.y = w.y + w.h + TANK_R + 0.5;
  }
}

export function stepTank(s: TankState, dt: number, input: TankInput, aiInput: (s: TankState) => TankInput): void {
  if (s.over) return;
  s.time += dt;
  const [p, e] = s.tanks;

  // respawn
  for (const t of s.tanks) {
    if (t.dead) {
      t.respawnT -= dt;
      if (t.respawnT <= 0) {
        const isP = t === p;
        resetTank(t, isP ? 200 : W - 200, H / 2, isP ? 0 : Math.PI);
      }
      continue;
    }
    if (t.invuln > 0) t.invuln = Math.max(0, t.invuln - dt);
    if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
    if (t.rapidT > 0) t.rapidT = Math.max(0, t.rapidT - dt);
  }

  // pickups drift and expire
  for (const pk of s.pickups) { pk.life -= dt; pk.t += dt; }
  s.pickups = s.pickups.filter((pk) => pk.life > 0);

  // player input
  if (!p.dead) {
    p.angle += input.turn * TANK_TURN * dt;
    const fx = Math.cos(p.angle), fy = Math.sin(p.angle);
    const targetVx = fx * input.move * TANK_SPEED;
    const targetVy = fy * input.move * TANK_SPEED;
    p.vx += (targetVx - p.vx) * Math.min(1, dt * 8);
    p.vy += (targetVy - p.vy) * Math.min(1, dt * 8);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    inBounds(p);
    separateFromWalls(p, s.walls);
    if (input.fire && p.cooldown <= 0) {
      p.cooldown = p.rapidT > 0 ? FIRE_COOLDOWN * 0.45 : FIRE_COOLDOWN;
      const bx = p.x + Math.cos(p.angle) * (TANK_R + 6);
      const by = p.y + Math.sin(p.angle) * (TANK_R + 6);
      s.bullets.push({ x: bx, y: by, vx: Math.cos(p.angle) * BULLET_SPEED, vy: Math.sin(p.angle) * BULLET_SPEED, owner: 0, life: BULLET_LIFE });
    }
  }

  // enemy AI
  if (!e.dead) {
    const ai = aiInput(s);
    e.angle += ai.turn * TANK_TURN * dt;
    const fx = Math.cos(e.angle), fy = Math.sin(e.angle);
    const targetVx = fx * ai.move * TANK_SPEED;
    const targetVy = fy * ai.move * TANK_SPEED;
    e.vx += (targetVx - e.vx) * Math.min(1, dt * 8);
    e.vy += (targetVy - e.vy) * Math.min(1, dt * 8);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    inBounds(e);
    separateFromWalls(e, s.walls);
    if (ai.fire && e.cooldown <= 0) {
      e.cooldown = FIRE_COOLDOWN;
      const bx = e.x + Math.cos(e.angle) * (TANK_R + 6);
      const by = e.y + Math.sin(e.angle) * (TANK_R + 6);
      s.bullets.push({ x: bx, y: by, vx: Math.cos(e.angle) * BULLET_SPEED, vy: Math.sin(e.angle) * BULLET_SPEED, owner: 1, life: BULLET_LIFE });
    }
  }

  // bullets
  for (const b of s.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  // remove out of bounds / expired / wall hits
  const aliveBullets: Bullet[] = [];
  for (const b of s.bullets) {
    if (b.life <= 0) continue;
    if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) continue;
    let hitWall = false;
    for (const w of s.walls) {
      if (circleRectHit(b.x, b.y, BULLET_R, w)) { hitWall = true; break; }
    }
    if (hitWall) continue;
    aliveBullets.push(b);
  }
  s.bullets = aliveBullets;

  // bullet vs tank
  for (const b of [...s.bullets]) {
    for (let i = 0; i < 2; i++) {
      const t = s.tanks[i];
      if (t.dead) continue;
      if (b.owner === i) continue; // no self? allow friendly? no
      if (t.invuln > 0) continue;
      if (dist(b, t) < TANK_R + BULLET_R) {
        t.hp -= 1;
        // remove bullet
        s.bullets = s.bullets.filter((x) => x !== b);
        s.events.push(i === 0 ? 'hit-p' : 'hit-e');
        if (t.hp <= 0) {
          t.dead = true;
          t.respawnT = RESPAWN_T;
          const killer = b.owner;
          s.tanks[killer].kills += 1;
          s.events.push(i === 0 ? 'kill-p' : 'kill-e');
          // If you defeat an enemy, you will drop items: health if the player is weak, the rest is rapid fire/shield
          if (i === 1) {
            const kind: PickupKind = s.tanks[0].hp < TANK_HP ? 'heal' : (s.tanks[0].rapidT > 0 ? 'shield' : (Math.random() < 0.5 ? 'rapid' : 'shield'));
            s.pickups.push({ x: t.x, y: t.y, kind, life: 10, t: 0 });
          }
          if (s.tanks[killer].kills >= WIN_KILLS) {
            s.over = true;
            s.winner = killer === 0 ? 1 : 2;
            return;
          }
        }
        break;
      }
    }
  }

  // the player picks up the item
  if (!p.dead) {
    for (const pk of [...s.pickups]) {
      if (dist(pk, p) > TANK_R + 16) continue;
      s.pickups = s.pickups.filter((x) => x !== pk);
      if (pk.kind === 'rapid') p.rapidT = 8;
      else if (pk.kind === 'shield') p.invuln = Math.max(p.invuln, 4);
      else p.hp = Math.min(TANK_HP, p.hp + 1);
      s.events.push('pickup:' + pk.kind);
    }
  }
}

export function drainEvents(s: TankState): string[] {
  const out = s.events.slice();
  s.events.length = 0;
  return out;
}

export function defaultAI(s: TankState): TankInput {
  const [p, e] = s.tanks;
  if (e.dead) return { move: 0, turn: 0, fire: false };
  const lvl = AI_LEVELS.find((x) => x.id === s.aiLevel) ?? AI_LEVELS[1];
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const targetAngle = Math.atan2(dy, dx);
  let diff = targetAngle - e.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const err = (Math.random() - 0.5) * (lvl.err / 1000);
  diff += err;
  const turn = Math.abs(diff) < 0.06 ? 0 : (diff > 0 ? 1 : -1);
  const d = Math.hypot(dx, dy);
  const move = d > 280 ? 1 : (d < 160 ? -1 : 0);
  const aligned = Math.abs(diff) < 0.22;
  const fire = aligned && d < lvl.fireRange && e.cooldown <= 0;
  // speed scaling handled in index by AI_LEVELS; logic uses fixed TANK_SPEED
  return { move, turn, fire };
}
