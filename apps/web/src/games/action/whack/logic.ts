// Đập Chuột — logic thuần: chuột đồng / chuột vàng thò lên khỏi hang, đập trúng ăn điểm chuỗi.
export const HOLES = 9;
export const DURATION = 45;

export type MoleKind = 'normal' | 'gold' | 'bomb';
export interface Mole {
  hole: number;
  kind: MoleKind;
  /** thời gian còn lại chuột ở trên mặt đất (giây) */
  up: number;
  /** thời gian đã thò lên (giây) — dùng cho hoạt ảnh */
  age: number;
  /** đã bị đập lúc nào (null = chưa) */
  hitAt: number | null;
}
export interface WhackState {
  moles: (Mole | null)[];
  elapsed: number;
  nextSpawn: number;
  score: number;
  combo: number;
  bestCombo: number;
  hits: number;
  golds: number;
  misses: number;
  missedMoles: number;
  bombs: number;
  bombsHit: number;
  feverT: number;
  over: boolean;
}
export interface StepEvent {
  spawned: number[];
  escaped: number[];
}

export function newState(): WhackState {
  return {
    moles: new Array<Mole | null>(HOLES).fill(null),
    elapsed: 0,
    nextSpawn: 0.35,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    golds: 0,
    misses: 0,
    missedMoles: 0,
    bombs: 0,
    bombsHit: 0,
    feverT: 0,
    over: false,
  };
}

/** Độ khó tăng dần theo thời gian: chuột thò nhanh hơn, mọc dày hơn, nhiều chuột vàng hơn. */
export function pacing(elapsed: number): { spawnEvery: number; upTime: number; goldChance: number; bombChance: number } {
  const t = Math.max(0, Math.min(1, elapsed / DURATION));
  return {
    spawnEvery: 0.86 - 0.42 * t,
    upTime: 1.18 - 0.56 * t,
    goldChance: 0.08 + 0.1 * t,
    bombChance: elapsed < 8 ? 0 : 0.08 + 0.1 * t,
  };
}

export function comboMult(combo: number): number {
  return 1 + Math.min(combo, 10) * 0.25;
}

export function pointsFor(kind: MoleKind, comboBefore: number, fever = false): number {
  const base = kind === 'gold' ? 50 : 10;
  const mul = comboMult(comboBefore) * (fever ? 2 : 1);
  return Math.round(base * mul);
}

export function freeHoles(s: WhackState): number[] {
  const out: number[] = [];
  for (let i = 0; i < HOLES; i++) if (s.moles[i] === null) out.push(i);
  return out;
}

/** Tiến thời gian `dt` giây: cập nhật chuột, sinh chuột mới, tính chuột trốn thoát. */
export function stepWhack(s: WhackState, dt: number, rng: () => number = Math.random): StepEvent {
  const ev: StepEvent = { spawned: [], escaped: [] };
  if (s.over) return ev;
  s.elapsed += dt;
  if (s.feverT > 0) s.feverT = Math.max(0, s.feverT - dt);
  if (s.elapsed >= DURATION) {
    s.elapsed = DURATION;
    s.over = true;
  }
  for (let i = 0; i < HOLES; i++) {
    const m = s.moles[i];
    if (!m) continue;
    if (m.hitAt !== null) {
      // chuột bị đập: giữ lại 0.28s cho hoạt ảnh rồi biến mất
      if (s.elapsed - m.hitAt >= 0.28) s.moles[i] = null;
      continue;
    }
    m.age += dt;
    m.up -= dt;
    if (m.up <= 0) {
      s.moles[i] = null;
      s.missedMoles++;
      s.combo = 0;
      ev.escaped.push(i);
    }
  }
  s.nextSpawn -= dt;
  let guard = 0;
  while (s.nextSpawn <= 0 && !s.over && guard < 4) {
    guard++;
    const free = freeHoles(s);
    const p = pacing(s.elapsed);
    if (free.length > 0) {
      const hole = free[Math.floor(rng() * free.length) % free.length];
      const r = rng();
      const kind: MoleKind = r < p.bombChance ? 'bomb' : r < p.bombChance + p.goldChance ? 'gold' : 'normal';
      const up = kind === 'gold' ? p.upTime * 0.72 : kind === 'bomb' ? p.upTime * 0.9 : p.upTime;
      s.moles[hole] = { hole, kind, up, age: 0, hitAt: null };
      ev.spawned.push(hole);
    }
    s.nextSpawn += s.feverT > 0 ? p.spawnEvery * 0.62 : p.spawnEvery;
  }
  if (s.nextSpawn < 0) s.nextSpawn = 0;
  return ev;
}

/** Đập vào hang `hole`. Trúng chuột chưa bị đập: cộng điểm, tăng chuỗi. Trượt: mất chuỗi. */
export function whack(s: WhackState, hole: number): { hit: boolean; kind?: MoleKind; points: number; bomb?: boolean; fever?: boolean } {
  if (s.over || hole < 0 || hole >= HOLES) return { hit: false, points: 0 };
  const m = s.moles[hole];
  if (!m || m.hitAt !== null) {
    s.misses++;
    s.combo = 0;
    return { hit: false, points: 0 };
  }
  if (m.kind === 'bomb') {
    // đập trúng bom: mất chuỗi, trừ điểm, tắt fever
    s.combo = 0;
    s.bombsHit++;
    s.feverT = 0;
    const lost = Math.min(s.score, 20);
    s.score -= lost;
    m.hitAt = s.elapsed;
    return { hit: false, kind: 'bomb', points: -lost, bomb: true };
  }
  const wasFever = s.feverT > 0;
  const pts = pointsFor(m.kind, s.combo, wasFever);
  s.combo++;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.hits++;
  if (m.kind === 'gold') s.golds++;
  s.score += pts;
  m.hitAt = s.elapsed;
  let fever = false;
  if (!wasFever && s.combo > 0 && s.combo % 8 === 0) {
    s.feverT = 6;
    fever = true;
  }
  return fever ? { hit: true, kind: m.kind, points: pts, fever } : { hit: true, kind: m.kind, points: pts };
}

export function timeLeft(s: WhackState): number {
  return Math.max(0, DURATION - s.elapsed);
}

export function accuracy(s: WhackState): number {
  const total = s.hits + s.misses;
  return total === 0 ? 0 : s.hits / total;
}

export function rankFor(score: number): { title: string; stars: number } {
  if (score >= 900) return { title: 'Bậc thầy đập chuột', stars: 3 };
  if (score >= 500) return { title: 'Thợ săn chuột', stars: 2 };
  return { title: 'Tay mới', stars: 1 };
}
