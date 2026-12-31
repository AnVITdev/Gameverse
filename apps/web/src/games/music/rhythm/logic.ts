export const W = 1280;
export const H = 720;
export const LANES = 4;
export const NOTE_SPEED = 420; // px/s
export const HIT_LINE = H - 120;
export const SPAWN_Y = -40;
export const PERFECT_WINDOW = 45;
export const GOOD_WINDOW = 90;

export interface Note {
  id: number;
  lane: number;
  y: number;
  t: number; // spawn time
  hit: boolean;
  missed: boolean;
}

export interface RhythmState {
  notes: Note[];
  score: number;
  combo: number;
  maxCombo: number;
  health: number;
  time: number;
  duration: number;
  phase: 'play' | 'win' | 'lose';
  nextId: number;
  lastSpawn: number;
  pattern: { t: number; lane: number }[];
  hits: number;
  misses: number;
}

function buildPattern(duration: number): { t: number; lane: number }[] {
  const p: { t: number; lane: number }[] = [];
  let t = 1.5;
  let seed = 99;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  while (t < duration - 2) {
    const lane = Math.floor(rnd() * LANES);
    p.push({ t, lane });
    // occasional double
    if (rnd() < 0.25) {
      const lane2 = (lane + 1 + Math.floor(rnd() * 2)) % LANES;
      p.push({ t: t + 0.05, lane: lane2 });
    }
    t += 0.45 + rnd() * 0.35;
  }
  return p;
}

export function newRhythm(duration = 45): RhythmState {
  return {
    notes: [],
    score: 0,
    combo: 0,
    maxCombo: 0,
    health: 100,
    time: 0,
    duration,
    phase: 'play',
    nextId: 1,
    lastSpawn: 0,
    pattern: buildPattern(duration),
    hits: 0,
    misses: 0,
  };
}

export function spawnDue(s: RhythmState) {
  while (s.lastSpawn < s.pattern.length && s.pattern[s.lastSpawn].t <= s.time) {
    const { lane } = s.pattern[s.lastSpawn];
    s.notes.push({ id: s.nextId++, lane, y: SPAWN_Y, t: s.time, hit: false, missed: false });
    s.lastSpawn++;
  }
}

export function step(s: RhythmState, dt: number) {
  if (s.phase !== 'play') return;
  s.time += dt;
  spawnDue(s);
  for (const n of s.notes) {
    if (n.hit || n.missed) continue;
    n.y += NOTE_SPEED * dt;
    // miss if passed hit line by window
    if (n.y > HIT_LINE + GOOD_WINDOW) {
      n.missed = true;
      s.misses++;
      s.combo = 0;
      s.health = Math.max(0, s.health - 6);
    }
  }
  // cleanup old
  s.notes = s.notes.filter((n) => !(n.hit || n.missed) || n.y < H + 100);
  if (s.health <= 0) s.phase = 'lose';
  if (s.phase === 'play' && s.time >= s.duration && s.notes.every((n) => n.hit || n.missed)) {
    s.phase = 'win';
  }
}

export function hitLane(s: RhythmState, lane: number): { result: 'perfect' | 'good' | 'miss' } {
  if (s.phase !== 'play') return { result: 'miss' };
  // find nearest unhit note in lane near hit line
  let best: Note | null = null;
  let bestDist = Infinity;
  for (const n of s.notes) {
    if (n.hit || n.missed || n.lane !== lane) continue;
    const d = Math.abs(n.y - HIT_LINE);
    if (d < bestDist) { bestDist = d; best = n; }
  }
  if (!best || bestDist > GOOD_WINDOW) {
    // empty hit penalizes slightly
    s.combo = Math.max(0, s.combo - 1);
    return { result: 'miss' };
  }
  best.hit = true;
  s.hits++;
  if (bestDist <= PERFECT_WINDOW) {
    s.score += 100 + s.combo * 5;
    s.combo++;
    if (s.combo > s.maxCombo) s.maxCombo = s.combo;
    return { result: 'perfect' };
  }
  s.score += 50 + s.combo * 2;
  s.combo++;
  if (s.combo > s.maxCombo) s.maxCombo = s.combo;
  return { result: 'good' };
}

export function accuracy(s: RhythmState): number {
  const total = s.hits + s.misses;
  if (total === 0) return 1;
  return s.hits / total;
}
