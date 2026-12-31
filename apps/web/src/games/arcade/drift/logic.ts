// Drift Racing — pure logic: circuit track, drifting physics, checkpoints, lap count, drift score.
export const WORLD = { w: 1600, h: 1000 };
export const TRACK_HALF = 78; // half width of the asphalt band
export const CAR_R = 18;
export const LAPS = 3;

export interface Vec { x: number; y: number; }

/** Closed centerline of the circuit (smooth wavy oval). */
export const CENTERLINE: Vec[] = (() => {
  const pts: Vec[] = [];
  const n = 36;
  const cx = 800, cy = 500;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const rx = 600 + Math.sin(a * 3) * 60 + Math.cos(a * 2) * 40;
    const ry = 360 + Math.cos(a * 3) * 45;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
})();

/** Checkpoints placed every 3rd centerline point, in race order. */
export const CHECKPOINTS: Vec[] = CENTERLINE.filter((_, i) => i % 3 === 0);
export const CP_RADIUS = 105;

export interface Car {
  x: number; y: number;
  angle: number; // heading radians
  vx: number; vy: number;
  speed: number; // forward speed (signed)
  lateral: number; // sideways slide speed
  driftT: number;
  onTrack: boolean;
}

export interface DriftState {
  car: Car;
  cp: number; // next checkpoint index
  lap: number; // laps completed
  time: number;
  lapTime: number;
  bestLap: number;
  drift: number; // current drift chain points
  driftCombo: number;
  driftBanked: number;
  offTrackT: number;
  phase: 'play' | 'done';
  events: string[];
  hits: number;
  boost: number;/// turbo seconds remaining (charge by drift)
  turboCount: number;
}

export interface DriftInput {
  throttle: number; // -1 (brake/reverse) .. 1 (accelerate)
  steer: number; // -1 left .. 1 right
  handbrake: boolean;
}

export function distanceToTrack(x: number, y: number): number {
  let best = Infinity;
  const n = CENTERLINE.length;
  for (let i = 0; i < n; i++) {
    const a = CENTERLINE[i];
    const b = CENTERLINE[(i + 1) % n];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t, py = a.y + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) best = d;
  }
  return best;
}

export function onTrackAt(x: number, y: number): boolean {
  return distanceToTrack(x, y) <= TRACK_HALF;
}

export function createRace(): DriftState {
  const start = CENTERLINE[0];
  const next = CENTERLINE[1];
  const angle = Math.atan2(next.y - start.y, next.x - start.x);
  const car: Car = {
    x: start.x, y: start.y,
    angle,
    vx: 0, vy: 0,
    speed: 0, lateral: 0,
    driftT: 0,
    onTrack: true,
  };
  return {
    car,
    cp: 1, // start line is checkpoint 0
    lap: 0,
    time: 0,
    lapTime: 0,
    bestLap: 0,
    drift: 0,
    driftCombo: 0,
    driftBanked: 0,
    offTrackT: 0,
    phase: 'play',
    events: [],
    hits: 0,
    boost: 0,
    turboCount: 0,
  };
}

/** Advances the race by dt seconds. */
export function step(s: DriftState, dt: number, input: DriftInput) {
  dt = Math.min(0.05, Math.max(0, dt));
  if (s.phase !== 'play') return;
  s.time += dt;
  s.lapTime += dt;
  const c = s.car;

  c.onTrack = onTrackAt(c.x, c.y);
  if (!c.onTrack) s.offTrackT += dt; else s.offTrackT = 0;

  const fx = Math.cos(c.angle), fy = Math.sin(c.angle);
  const sx = -fy, sy = fx;
  // forward / lateral components of current velocity
  let fwd = c.vx * fx + c.vy * fy;
  let lat = c.vx * sx + c.vy * sy;

  const throttle = Math.max(-1, Math.min(1, input.throttle));
  const steer = Math.max(-1, Math.min(1, input.steer));
  if (s.boost > 0) s.boost = Math.max(0, s.boost - dt);
  const boosting = s.boost > 0 && c.onTrack;
  const maxSpeed = c.onTrack ? (boosting ? 620 : 470) : 220;
  const accel = c.onTrack ? (boosting ? 940 : 640) : 280;

  // engine / brake
  if (throttle > 0) fwd += accel * throttle * dt;
  else if (throttle < 0) fwd += accel * 0.9 * throttle * dt;
  // drag
  fwd *= Math.exp(-(c.onTrack ? 0.55 : 1.8) * dt);
  if (fwd > maxSpeed) fwd = maxSpeed;
  if (fwd < -150) fwd = -150;

  // write the engine/drag result back to world velocity using the OLD heading
  c.vx = fx * fwd + sx * lat;
  c.vy = fy * fwd + sy * lat;

  // steering turns the car body; velocity keeps its old direction, which creates slip
  const spdFactor = Math.min(1, Math.abs(fwd) / 140);
  const turnRate = input.handbrake ? 3.4 : 2.5;
  c.angle += steer * turnRate * spdFactor * dt * (fwd < 0 ? -1 : 1);

  // decompose world velocity in the NEW heading frame
  const nfx = Math.cos(c.angle), nfy = Math.sin(c.angle);
  const nsx = -nfy, nsy = nfx;
  let newFwd = c.vx * nfx + c.vy * nfy;
  let newLat = c.vx * nsx + c.vy * nsy;

  // lateral grip: handbrake or grass lets the tail slide
  const grip = input.handbrake ? 1.9 : c.onTrack ? 7.5 : 4.0;
  newLat *= Math.exp(-grip * dt);

  // rebuild velocity along the new heading
  c.vx = nfx * newFwd + nsx * newLat;
  c.vy = nfy * newFwd + nsy * newLat;
  c.speed = newFwd;
  c.lateral = newLat;
  fwd = newFwd;
  lat = newLat;

  // move
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  // world bounds (soft walls)
  const m = CAR_R + 4;
  if (c.x < m) { c.x = m; c.vx = Math.abs(c.vx) * 0.4; }
  if (c.x > WORLD.w - m) { c.x = WORLD.w - m; c.vx = -Math.abs(c.vx) * 0.4; }
  if (c.y < m) { c.y = m; c.vy = Math.abs(c.vy) * 0.4; }
  if (c.y > WORLD.h - m) { c.y = WORLD.h - m; c.vy = -Math.abs(c.vy) * 0.4; }

  // drift detection & scoring
  const sliding = (Math.abs(lat) > 55 || (input.handbrake && Math.abs(steer) > 0.2)) && fwd > 110;
  if (sliding) {
    c.driftT += dt;
    s.driftCombo = Math.min(8, 1 + Math.floor(c.driftT / 1.0));
    const slide = Math.abs(lat) + (input.handbrake ? 45 : 0);
    s.drift += slide * dt * 0.42 * (input.handbrake ? 1.35 : 1) * s.driftCombo;
    if (s.events[s.events.length - 1] !== 'drift') s.events.push('drift');
  } else {
    if (c.driftT > 0.35 && s.drift >= 10) {
      s.driftBanked += s.drift;
      s.events.push('banked');
      // After drifting, charge the turbo to launch quickly
      if (c.onTrack) {
        s.boost = Math.min(2.2, s.boost + Math.min(1.2, s.drift / 220));
        s.turboCount++;
        s.events.push('turbo');
      }
    } else if (s.drift > 0 && !c.onTrack) {
      // Out of the grass, I lost the drift chain I was holding
      s.events.push('driftLost');
    }
    c.driftT = 0;
    s.drift = 0;
    s.driftCombo = 0;
  }

  // checkpoints & laps
  const target = CHECKPOINTS[s.cp % CHECKPOINTS.length];
  if (Math.hypot(c.x - target.x, c.y - target.y) < CP_RADIUS) {
    s.cp++;
    s.events.push('checkpoint');
    if (s.cp % CHECKPOINTS.length === 0) {
      s.lap++;
      if (s.bestLap === 0 || s.lapTime < s.bestLap) s.bestLap = s.lapTime;
      s.lapTime = 0;
      s.events.push('lap');
      if (s.lap >= LAPS) {
        s.phase = 'done';
        s.events.push('finish');
      }
    }
  }
}

export function drainEvents(s: DriftState): string[] {
  const out = s.events.slice();
  s.events.length = 0;
  return out;
}

/** Final score: drift points + time bonus - off-track penalty. */
export function raceScore(s: DriftState): number {
  const total = Math.round(s.driftBanked + s.drift);
  const timeBonus = Math.max(0, Math.round((150 - s.time) * 6));
  const penalty = Math.round(s.offTrackT * 12);
  return Math.max(0, total + timeBonus - penalty);
}
