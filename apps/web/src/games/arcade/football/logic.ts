// Grass Soccer — pure logic for 4v4 matches: movement, shooting, ball, AI, goals, time.
export const FIELD = { w: 1000, h: 620, goalH: 190 };
export const PLAYER_R = 16;
export const BALL_R = 9;
export const MATCH_TIME = 90;

export type Team = 'home' | 'away';
export type Role = 'gk' | 'def' | 'st';

export interface FPlayer {
  id: number;
  team: Team;
  role: Role;
  x: number; y: number;
  vx: number; vy: number;
  homeX: number; homeY: number;
  speed: number;
  kickCd: number;
  facing: number; // radians, direction the player looks at
}

export interface Ball { x: number; y: number; vx: number; vy: number; }

export interface MatchInput { dx: number; dy: number; shoot: boolean; power?: number; }

export interface MatchState {
  players: FPlayer[];
  ball: Ball;
  scoreHome: number;
  scoreAway: number;
  time: number;
  duration: number;
  phase: 'play' | 'goal' | 'over';
  goalT: number;
  lastScorer: Team | null;
  controlled: number;
  kickOff: Team;
  events: string[];
  lastPowerShot: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function goalMouth() {
  const y0 = (FIELD.h - FIELD.goalH) / 2;
  return { y0, y1: y0 + FIELD.goalH, cy: FIELD.h / 2 };
}

/** Base formation positions for a team. Home attacks right (goal at x = FIELD.w). */
export function formationFor(team: Team): { x: number; y: number; role: Role }[] {
  const base: { x: number; y: number; role: Role }[] = [
    { x: 70, y: FIELD.h / 2, role: 'gk' },
    { x: 260, y: 180, role: 'def' },
    { x: 270, y: 440, role: 'def' },
    { x: 430, y: FIELD.h / 2, role: 'st' },
  ];
  if (team === 'home') return base;
  return base.map((p) => ({ x: FIELD.w - p.x, y: FIELD.h - p.y, role: p.role }));
}

export function createMatch(duration = MATCH_TIME, kickOff: Team = 'home'): MatchState {
  const s: MatchState = {
    players: [],
    ball: { x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0 },
    scoreHome: 0,
    scoreAway: 0,
    time: duration,
    duration,
    phase: 'play',
    goalT: 0,
    lastScorer: null,
    controlled: 3,
    kickOff,
    events: [],
    lastPowerShot: 0,
  };
  resetPositions(s, kickOff);
  s.phase = 'play';
  s.time = duration;
  return s;
}

/** Puts every player and the ball at kickoff spots. */
export function resetPositions(s: MatchState, kickOff: Team) {
  s.players = [];
  let id = 0;
  for (const team of ['home', 'away'] as Team[]) {
    for (const f of formationFor(team)) {
      s.players.push({
        id: id++,
        team,
        role: f.role,
        x: f.x,
        y: f.y,
        vx: 0,
        vy: 0,
        homeX: f.x,
        homeY: f.y,
        speed: f.role === 'st' ? 236 : f.role === 'def' ? 224 : 206,
        kickCd: 0,
        facing: team === 'home' ? 0 : Math.PI,
      });
    }
  }
  s.ball = { x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0 };
  s.kickOff = kickOff;
  s.controlled = nearestHome(s).id;
}

export function nearestHome(s: MatchState): FPlayer {
  let best = s.players[0];
  let bd = Infinity;
  for (const p of s.players) {
    if (p.team !== 'home') continue;
    const d = dist(p.x, p.y, s.ball.x, s.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function aiMove(s: MatchState, p: FPlayer): { dx: number; dy: number } {
  const b = s.ball;
  const homeSide = p.team === 'home';
  const ownGoalX = homeSide ? 0 : FIELD.w;
  const oppGoalX = homeSide ? FIELD.w : 0;
  const gm = goalMouth();

  if (p.role === 'gk') {
    const lineX = homeSide ? 56 : FIELD.w - 56;
    if (Math.abs(b.x - ownGoalX) < 200 && Math.abs(b.y - FIELD.h / 2) < gm.y1 - gm.y0) {
      return { dx: b.x - p.x, dy: b.y - p.y };
    }
    const ty = clamp(b.y, gm.y0 + 18, gm.y1 - 18);
    return { dx: lineX - p.x, dy: ty - p.y };
  }

  // nearest teammate chases the ball, aiming to get behind it toward the opponent goal
  const mates = s.players.filter((q) => q.team === p.team && q.role !== 'gk');
  let chaser = mates[0];
  for (const q of mates) {
    if (dist(q.x, q.y, b.x, b.y) < dist(chaser.x, chaser.y, b.x, b.y)) chaser = q;
  }
  if (chaser.id === p.id) {
    const gx = oppGoalX - b.x;
    const gy = FIELD.h / 2 - b.y;
    const gl = Math.hypot(gx, gy) || 1;
    const bx = b.x - (gx / gl) * 24;
    const by = b.y - (gy / gl) * 24;
    if (dist(p.x, p.y, bx, by) > 10) return { dx: bx - p.x, dy: by - p.y };
  }

  // support play: shift formation with the ball
  const shiftX = (b.x - FIELD.w / 2) * 0.42;
  const shiftY = (b.y - FIELD.h / 2) * 0.28;
  const tx = clamp(p.homeX + shiftX, 130, FIELD.w - 130);
  const ty = clamp(p.homeY + shiftY, 50, FIELD.h - 50);
  return { dx: tx - p.x, dy: ty - p.y };
}

function doKick(s: MatchState, p: FPlayer, aimY: number, power: number) {
  const b = s.ball;
  const homeSide = p.team === 'home';
  const oppGoalX = homeSide ? FIELD.w : 0;
  const dx = oppGoalX - b.x;
  const dy = aimY - b.y;
  const dl = Math.hypot(dx, dy) || 1;
  b.vx = (dx / dl) * power;
  b.vy = (dy / dl) * power;
  p.kickCd = 0.55;
}

function scoreGoal(s: MatchState, team: Team) {
  if (team === 'home') s.scoreHome++; else s.scoreAway++;
  s.phase = 'goal';
  s.goalT = 1.8;
  s.lastScorer = team;
  s.kickOff = team === 'home' ? 'away' : 'home';
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.events.push('goal:' + team);
}

/** Advances the match by dt seconds. Mutates state. */
export function step(s: MatchState, dt: number, input: MatchInput = { dx: 0, dy: 0, shoot: false }) {
  if (s.phase === 'over') return;
  dt = Math.min(0.05, Math.max(0, dt));
  if (s.phase === 'goal') {
    s.goalT -= dt;
    if (s.goalT <= 0) {
      resetPositions(s, s.kickOff);
      s.phase = 'play';
    }
    return;
  }

  s.time -= dt;
  if (s.time <= 0) {
    s.time = 0;
    s.phase = 'over';
    s.events.push('end');
    return;
  }

  s.controlled = nearestHome(s).id;

  // movement
  for (const p of s.players) {
    let tx = 0, ty = 0;
    if (p.team === 'home' && p.id === s.controlled) {
      tx = input.dx;
      ty = input.dy;
    } else {
      const ai = aiMove(s, p);
      tx = ai.dx;
      ty = ai.dy;
    }
    const len = Math.hypot(tx, ty);
    if (len > 1) { tx /= len; ty /= len; }
    const speed = p.speed * (p.id === s.controlled ? 1.1 : 1);
    const a = 1 - Math.exp(-dt * 12);
    p.vx += (tx * speed - p.vx) * a;
    p.vy += (ty * speed - p.vy) * a;
    p.x = clamp(p.x + p.vx * dt, 26, FIELD.w - 26);
    p.y = clamp(p.y + p.vy * dt, 26, FIELD.h - 26);
    if (Math.hypot(p.vx, p.vy) > 20) p.facing = Math.atan2(p.vy, p.vx);
    p.kickCd = Math.max(0, p.kickCd - dt);
  }

  const b = s.ball;
  const cp = s.players.find((p) => p.id === s.controlled)!;
  const gm = goalMouth();

  // user shot (hold to charge: power 1..1.6)
  if (input.shoot && cp.kickCd <= 0 && dist(cp.x, cp.y, b.x, b.y) <= PLAYER_R + BALL_R + 16) {
    const pw = clamp(input.power ?? 1, 1, 1.6);
    const aimY = clamp(gm.cy + input.dy * 58, gm.y0 + 18, gm.y1 - 18);
    doKick(s, cp, aimY, 580 * pw);
    s.events.push('shot');
    if (pw > 1.25) { s.lastPowerShot = 1; s.events.push('powerShot'); }
  }

  // AI kicks
  for (const p of s.players) {
    if (p.id === s.controlled || p.kickCd > 0) continue;
    if (dist(p.x, p.y, b.x, b.y) > PLAYER_R + BALL_R + 4) continue;
    const homeSide = p.team === 'home';
    // GK clears the ball; field players shoot with some spread
    const spread = p.role === 'gk' ? 80 : 60;
    const aimY = clamp(gm.cy + (Math.random() * 2 - 1) * spread, gm.y0 + 18, gm.y1 - 18);
    const power = p.role === 'gk' ? 430 : 440 + Math.random() * 90;
    // The goalkeeper caught a strong shot => the save
    if (p.role === 'gk' && Math.hypot(b.vx, b.vy) > 260) s.events.push('save');
    if (!homeSide && dist(p.x, p.y, 0, FIELD.h / 2) < 420) doKick(s, p, aimY, power);
    else if (homeSide && dist(p.x, p.y, FIELD.w, FIELD.h / 2) < 420) doKick(s, p, aimY, power);
    else doKick(s, p, aimY, 360);
  }

  // ball physics
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const fr = Math.exp(-1.5 * dt);
  b.vx *= fr;
  b.vy *= fr;
  if (Math.abs(b.vx) < 4) b.vx = 0;
  if (Math.abs(b.vy) < 4) b.vy = 0;

  if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy) * 0.72; }
  if (b.y > FIELD.h - BALL_R) { b.y = FIELD.h - BALL_R; b.vy = -Math.abs(b.vy) * 0.72; }

  // player <-> ball contact (dribble). A player that just kicked does not re-grab the ball.
  for (const p of s.players) {
    if (p.kickCd > 0.45) continue;
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER_R + BALL_R;
    if (d <= 0.001) {
      b.x = p.x + min;
      b.y = p.y;
      b.vx = 110;
      b.vy = 0;
      continue;
    }
    if (d < min) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = p.x + nx * min;
      b.y = p.y + ny * min;
      const pv = p.vx * nx + p.vy * ny;
      const push = Math.max(pv, 0) + 110;
      b.vx = nx * push + p.vx * 0.3;
      b.vy = ny * push + p.vy * 0.3;
    }
  }

  // goals and side walls
  if (b.x < BALL_R) {
    if (b.y > gm.y0 && b.y < gm.y1) { scoreGoal(s, 'away'); return; }
    b.x = BALL_R;
    b.vx = Math.abs(b.vx) * 0.65;
  }
  if (b.x > FIELD.w - BALL_R) {
    if (b.y > gm.y0 && b.y < gm.y1) { scoreGoal(s, 'home'); return; }
    b.x = FIELD.w - BALL_R;
    b.vx = -Math.abs(b.vx) * 0.65;
  }
}

/** Pops queued events (shots, goals, end) for sound/FX. */
export function drainEvents(s: MatchState): string[] {
  const out = s.events.slice();
  s.events.length = 0;
  return out;
}
