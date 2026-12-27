// Khủng Long Lướt Gió — logic thuần: nhảy cao thấp, cúi người, vật cản, tốc độ tăng dần.
export const W = 1280;
export const GROUND_Y = 560;
export const DINO_X = 160;
export const BASE_SPEED = 420;
export const MAX_SPEED = 920;
/** gia tốc: mỗi giây cộng thêm px/s */
export const SPEED_RATE = 13.5;
export const GRAVITY = 2400;
export const JUMP_V = 860;
/** nhả phím nhảy sớm thì tốc độ bay lên bị cắt còn chừng này */
export const JUMP_CUT_V = 520;
/** giữ cúi khi đang bay = rơi nhanh gấp bội */
export const FAST_FALL_MUL = 2.6;
/** giây đầu chưa có vật cản */
export const GRACE = 3;
export const DINO_W = 46;
export const DINO_H = 56;
export const DUCK_W = 62;
export const DUCK_H = 32;
export const HIT_INSET = 6;
/** điểm = quãng đường × 0.025 */
export const SCORE_RATE = 0.025;
/** mốc đổi ngày sang đêm */
export const NIGHT_SCORE = 700;

export type ObstacleKind = 'cactus' | 'ptero';
export interface Dino {
  /** toạ độ chân khủng long (khi đứng yên = GROUND_Y) */
  y: number;
  vy: number;
  ducking: boolean;
  onGround: boolean;
}
export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  /** mép trái hình vẽ */
  x: number;
  /** mép trên hình vẽ */
  y: number;
  w: number;
  h: number;
  /** với khủng long bay: độ cao mép dưới so với mặt đất (18 = phải nhảy, 38 = cúi, 150 = bay trên đầu) */
  alt: number;
  /** biến thể hình vẽ: 0 = xương rồng nhỏ, 1 = lớn, 2 = cụm; ptero: 0..2 */
  variant: number;
}
export interface DinoState {
  dino: Dino;
  obs: Obstacle[];
  speed: number;
  dist: number;
  score: number;
  time: number;
  nextId: number;
  /** quãng đường còn lại tới vật cản kế tiếp (px) */
  gap: number;
  alive: boolean;
  /** thời gian kể từ lúc ngã */
  overT: number;
  passed: number;
}
export interface DinoInput {
  /** vừa bấm nhảy trong khung hình này */
  jump: boolean;
  /** đang giữ phím nhảy */
  hold: boolean;
  duck: boolean;
}
export interface DinoEvents {
  jumped: boolean;
  landed: boolean;
  died: boolean;
  /** số vật cản vừa đi qua trong khung hình này */
  passed: number;
  spawned: Obstacle | null;
}
export interface Box { x: number; y: number; w: number; h: number; }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function newRun(): DinoState {
  return {
    dino: { y: GROUND_Y, vy: 0, ducking: false, onGround: true },
    obs: [],
    speed: BASE_SPEED,
    dist: 0,
    score: 0,
    time: 0,
    nextId: 1,
    gap: 0,
    alive: true,
    overT: 0,
    passed: 0,
  };
}

/** tốc độ thế giới tại thời điểm `time` giây. */
export function speedAt(time: number): number {
  return Math.min(MAX_SPEED, BASE_SPEED + Math.max(0, time) * SPEED_RATE);
}

/** vận tốc nhảy ban đầu (tăng nhẹ theo tốc độ chạy để tầm nhảy rộng hơn). */
export function jumpVelocity(speed: number): number {
  return JUMP_V + (speed - BASE_SPEED) * 0.2;
}

/** hộp va chạm thân khủng long, nhỏ hơn hình vẽ cho dễ thở. */
export function dinoBox(s: DinoState): Box {
  const d = s.dino;
  if (d.ducking && d.onGround) {
    return { x: DINO_X + 2, y: d.y - DUCK_H + 4, w: DUCK_W - 10, h: DUCK_H - 6 };
  }
  return { x: DINO_X + HIT_INSET, y: d.y - DINO_H + HIT_INSET, w: DINO_W - HIT_INSET * 2, h: DINO_H - HIT_INSET - 2 };
}

export function obstacleBox(o: Obstacle): Box {
  if (o.kind === 'ptero') return { x: o.x + 9, y: o.y + 9, w: o.w - 18, h: o.h - 16 };
  // xương rồng: chỉ tính phần thân giữa, không tính gai hai bên
  return { x: o.x + 5, y: o.y + 4, w: o.w - 10, h: o.h - 6 };
}

export function overlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** khoảng cách (px) tới vật cản kế tiếp, tính theo thời gian phản ứng tối thiểu. */
export function gapAfter(speed: number, obstacleW: number, rng: () => number = Math.random): number {
  const t = 0.8 + rng() * 0.62;
  const tighten = 1 - ((speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 0.16;
  return speed * t * tighten + obstacleW * 0.5;
}

/** tạo vật cản mới ở mép phải; `rng` cho phép tái lập khi test. */
export function makeObstacle(s: DinoState, rng: () => number = Math.random): Obstacle {
  const id = s.nextId++;
  const canPtero = s.time > 6 && s.speed >= 560;
  const roll = rng();
  if (canPtero && roll < 0.3) {
    // 0 = bay thấp (phải nhảy), 1 = bay tầm trung (cúi hoặc nhảy), 2 = bay cao (chạy dưới)
    const r = rng();
    const alt = r < 0.42 ? 18 : r < 0.78 ? 38 : 150;
    const h = 36;
    const w = 58;
    return { id, kind: 'ptero', x: W + 40, y: GROUND_Y - alt - h, w, h, alt, variant: alt === 18 ? 0 : alt === 38 ? 1 : 2 };
  }
  const pick = rng();
  if (pick < 0.5) return { id, kind: 'cactus', x: W + 40, y: GROUND_Y - 48, w: 24, h: 48, alt: 0, variant: 0 };
  if (pick < 0.86 || s.speed < 500) return { id, kind: 'cactus', x: W + 40, y: GROUND_Y - 72, w: 36, h: 72, alt: 0, variant: 1 };
  return { id, kind: 'cactus', x: W + 40, y: GROUND_Y - 78, w: 64, h: 78, alt: 0, variant: 2 };
}

function emptyEvents(): DinoEvents {
  return { jumped: false, landed: false, died: false, passed: 0, spawned: null };
}

/** một bước mô phỏng; `dt` tính bằng giây. */
export function stepDino(s: DinoState, dt: number, inp: DinoInput, rng: () => number = Math.random): DinoEvents {
  const ev = emptyEvents();
  if (!s.alive) {
    s.overT += dt;
    return ev;
  }
  const d = s.dino;
  s.time += dt;
  s.speed = speedAt(s.time);
  s.dist += s.speed * dt;
  s.score = Math.floor(s.dist * SCORE_RATE);

  // ---- nhảy / cúi ----
  if (inp.jump && d.onGround) {
    d.vy = -jumpVelocity(s.speed);
    d.onGround = false;
    d.ducking = false;
    ev.jumped = true;
  }
  if (!d.onGround) {
    let g = GRAVITY;
    if (!inp.hold && d.vy < -JUMP_CUT_V) d.vy = -JUMP_CUT_V; // nhảy thấp khi nhả sớm
    if (inp.duck) g *= FAST_FALL_MUL; // cúi giữa không trung = rơi nhanh
    d.ducking = false;
    d.vy += g * dt;
    d.y += d.vy * dt;
    if (d.y >= GROUND_Y) {
      d.y = GROUND_Y;
      d.vy = 0;
      d.onGround = true;
      ev.landed = true;
    }
  } else {
    d.ducking = inp.duck;
  }

  // ---- vật cản di chuyển ----
  for (const o of s.obs) o.x -= s.speed * dt;
  // vật cản đã đi qua khủng long
  for (const o of s.obs) {
    if (!o || o.id < 0) continue;
    if (o.x + o.w < DINO_X && o.x + o.w + s.speed * dt >= DINO_X) {
      ev.passed++;
      s.passed++;
    }
  }
  // dọn vật cản ra khỏi màn hình
  for (let i = s.obs.length - 1; i >= 0; i--) {
    if (s.obs[i].x + s.obs[i].w < -30) s.obs.splice(i, 1);
  }

  // ---- sinh vật cản ----
  if (s.time > GRACE) {
    s.gap -= s.speed * dt;
    // chỉ sinh khi vật cản cuối đã vào trong màn hình để khoảng cách luôn đủ xa
    if (s.gap <= 0) {
      const o = makeObstacle(s, rng);
      s.obs.push(o);
      ev.spawned = o;
      s.gap = gapAfter(s.speed, o.w, rng);
    }
  }

  // ---- va chạm ----
  const db = dinoBox(s);
  for (const o of s.obs) {
    if (overlap(db, obstacleBox(o))) {
      s.alive = false;
      s.overT = 0;
      ev.died = true;
      break;
    }
  }
  return ev;
}

/** 0..1: mức chuyển sang cảnh đêm quanh mốc NIGHT_SCORE. */
export function nightAmount(score: number): number {
  return clamp((score - (NIGHT_SCORE - 40)) / 80, 0, 1);
}

export interface Rank { stars: number; title: string; }
export function rankFor(score: number): Rank {
  if (score >= 1000) return { stars: 3, title: 'Huyền thoại sa mạc' };
  if (score >= 500) return { stars: 2, title: 'Cao thủ lướt gió' };
  if (score >= 200) return { stars: 1, title: 'Tay chơi can đảm' };
  return { stars: 0, title: 'Tân binh tập chạy' };
}

export const OBSTACLE_NAMES: Record<ObstacleKind, string> = { cactus: 'Xương rồng', ptero: 'Thằn lằn bay' };
