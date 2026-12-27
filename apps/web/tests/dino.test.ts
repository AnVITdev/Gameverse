import { describe, expect, it } from 'vitest';
import {
  GROUND_Y, DINO_X, BASE_SPEED, MAX_SPEED, SPEED_RATE, GRACE, DINO_H, DUCK_H, NIGHT_SCORE, SCORE_RATE,
  newRun, speedAt, jumpVelocity, dinoBox, obstacleBox, overlap, gapAfter, makeObstacle, stepDino, nightAmount, rankFor,
  DinoState, Obstacle,
} from '../src/games/action/dino/logic';

const idle = { jump: false, hold: false, duck: false };
const NO_RNG = () => 0.99;

function run(s: DinoState, seconds: number, inp = idle, rng = NO_RNG, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) stepDino(s, dt, inp, rng);
}

describe('dino — state and speed', () => {
  it('starts on the ground with base speed and zero score', () => {
    const s = newRun();
    expect(s.alive).toBe(true);
    expect(s.dino.onGround).toBe(true);
    expect(s.dino.y).toBe(GROUND_Y);
    expect(s.speed).toBe(BASE_SPEED);
    expect(s.score).toBe(0);
    expect(s.obs.length).toBe(0);
    expect(speedAt(0)).toBe(BASE_SPEED);
    expect(speedAt(10)).toBeCloseTo(BASE_SPEED + 10 * SPEED_RATE);
    expect(speedAt(99999)).toBe(MAX_SPEED);
    expect(jumpVelocity(BASE_SPEED)).toBe(860);
    expect(jumpVelocity(MAX_SPEED)).toBeGreaterThan(jumpVelocity(BASE_SPEED));
  });

  it('score grows with distance at SCORE_RATE and night blends around NIGHT_SCORE', () => {
    const s = newRun();
    run(s, 1);
    expect(s.score).toBe(Math.floor(s.dist * SCORE_RATE));
    expect(s.score).toBeGreaterThanOrEqual(10);
    expect(nightAmount(0)).toBe(0);
    expect(nightAmount(NIGHT_SCORE - 40)).toBe(0);
    expect(nightAmount(NIGHT_SCORE)).toBeCloseTo(0.5);
    expect(nightAmount(NIGHT_SCORE + 40)).toBe(1);
    expect(nightAmount(99999)).toBe(1);
  });
});

describe('dino — jump, variable height, duck', () => {
  it('a press jumps and the dino lands again', () => {
    const s = newRun();
    const ev = stepDino(s, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    expect(ev.jumped).toBe(true);
    expect(s.dino.onGround).toBe(false);
    expect(s.dino.vy).toBeLessThan(0);
    let landed = false;
    for (let i = 0; i < 120 && !landed; i++) landed = stepDino(s, 1 / 60, { jump: false, hold: true, duck: false }, NO_RNG).landed;
    expect(landed).toBe(true);
    expect(s.dino.y).toBe(GROUND_Y);
    expect(s.dino.onGround).toBe(true);
  });

  it('a jump can not start while airborne', () => {
    const s = newRun();
    stepDino(s, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    const ev = stepDino(s, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    expect(ev.jumped).toBe(false);
  });

  it('holding the jump goes higher than tapping it', () => {
    const hi = newRun();
    const lo = newRun();
    let apexHi = GROUND_Y;
    let apexLo = GROUND_Y;
    stepDino(hi, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    stepDino(lo, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    for (let i = 0; i < 90; i++) {
      stepDino(hi, 1 / 60, { jump: false, hold: true, duck: false }, NO_RNG);
      stepDino(lo, 1 / 60, { jump: false, hold: false, duck: false }, NO_RNG);
      apexHi = Math.min(apexHi, hi.dino.y);
      apexLo = Math.min(apexLo, lo.dino.y);
    }
    expect(GROUND_Y - apexHi).toBeGreaterThan(GROUND_Y - apexLo);
    expect(GROUND_Y - apexLo).toBeGreaterThan(30);
  });

  it('ducking in the air makes the dino fall faster', () => {
    const normal = newRun();
    const fast = newRun();
    stepDino(normal, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    stepDino(fast, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    let landNormal = -1;
    let landFast = -1;
    for (let i = 0; i < 120; i++) {
      const a = stepDino(normal, 1 / 60, { jump: false, hold: true, duck: false }, NO_RNG);
      const b = stepDino(fast, 1 / 60, { jump: false, hold: true, duck: true }, NO_RNG);
      if (a.landed && landNormal < 0) landNormal = i;
      if (b.landed && landFast < 0) landFast = i;
    }
    expect(landNormal).toBeGreaterThan(0);
    expect(landFast).toBeGreaterThan(0);
    expect(landFast).toBeLessThan(landNormal);
    expect(fast.dino.ducking).toBe(true); // vẫn giữ cúi sau khi chạm đất
    stepDino(fast, 1 / 60, idle, NO_RNG);
    expect(fast.dino.ducking).toBe(false); // nhả cúi thì đứng dậy
  });

  it('ducking only changes the hitbox on the ground and makes it lower', () => {
    const s = newRun();
    const stand = dinoBox(s);
    s.dino.ducking = true;
    const duck = dinoBox(s);
    expect(duck.h).toBeLessThan(stand.h);
    expect(duck.y + duck.h).toBeGreaterThan(stand.y + stand.h - 6);
    expect(duck.y).toBeGreaterThan(stand.y);
    expect(stand.h).toBeLessThanOrEqual(DINO_H);
    expect(duck.h).toBeLessThanOrEqual(DUCK_H);
    // khi đang bay thì cúi không làm đổi hộp va chạm
    s.dino.onGround = false;
    expect(dinoBox(s).h).toBe(stand.h);
  });

  it('a full-speed jump clears a big cactus, a standing dino does not', () => {
    const cactus: Obstacle = { id: 1, kind: 'cactus', x: DINO_X + 5, y: GROUND_Y - 72, w: 36, h: 72, alt: 0, variant: 1 };
    const s = newRun();
    expect(overlap(dinoBox(s), obstacleBox(cactus))).toBe(true);
    const j = newRun();
    stepDino(j, 1 / 60, { jump: true, hold: true, duck: false }, NO_RNG);
    run(j, 0.3, { jump: false, hold: true, duck: false }, NO_RNG);
    expect(j.dino.y).toBeLessThan(GROUND_Y - 72);
  });
});

describe('dino — obstacles, grace and fairness', () => {
  it('nothing spawns during the grace period', () => {
    const s = newRun();
    run(s, GRACE - 0.05, idle, () => 0);
    expect(s.obs.length).toBe(0);
    expect(s.gap).toBe(0);
    run(s, 0.2, idle, () => 0);
    expect(s.obs.length).toBeGreaterThanOrEqual(1);
  });

  it('pterodactyls only appear after 6 seconds and at speed 560 or more', () => {
    const early = newRun();
    early.time = 3;
    for (let i = 0; i < 20; i++) expect(makeObstacle(early, () => 0.01).kind).toBe('cactus');
    const slow = newRun();
    slow.time = 10;
    slow.speed = 500;
    for (let i = 0; i < 20; i++) expect(makeObstacle(slow, () => 0.01).kind).toBe('cactus');
    const ok = newRun();
    ok.time = 10;
    ok.speed = 600;
    expect(makeObstacle(ok, () => 0.01).kind).toBe('ptero');
  });

  it('pterodactyl altitudes: low needs a jump, mid can be ducked, high is harmless on the ground', () => {
    const s = newRun();
    s.time = 10;
    s.speed = 600;
    const ground = newRun();
    const gb = dinoBox(ground);
    // thấp
    const low: Obstacle = { id: 1, kind: 'ptero', x: DINO_X + 5, y: GROUND_Y - 18 - 36, w: 58, h: 36, alt: 18, variant: 0 };
    expect(overlap(gb, obstacleBox(low))).toBe(true);
    const duck = newRun();
    duck.time = 10;
    duck.dino.ducking = true;
    const d2 = newRun();
    d2.dino.ducking = true;
    // cao: chạy dưới an toàn
    const high: Obstacle = { id: 2, kind: 'ptero', x: DINO_X + 5, y: GROUND_Y - 150 - 36, w: 58, h: 36, alt: 150, variant: 2 };
    expect(overlap(gb, obstacleBox(high))).toBe(false);
    // tầm trung: đứng bị đụng, cúi thì thoát (chừa ít nhất 4px)
    const mid: Obstacle = { id: 3, kind: 'ptero', x: DINO_X + 5, y: GROUND_Y - 38 - 36, w: 58, h: 36, alt: 38, variant: 1 };
    expect(overlap(gb, obstacleBox(mid))).toBe(true);
    expect(dinoBox(d2).y - (obstacleBox(mid).y + obstacleBox(mid).h)).toBeGreaterThanOrEqual(4);
    expect(overlap(dinoBox(d2), obstacleBox(mid))).toBe(false);
    // giữ biến không dùng bị cảnh báo
    expect(duck.dino.ducking).toBe(true);
    expect(s.time).toBe(10);
  });

  it('gaps are always at least 0.6 seconds of travel at any speed', () => {
    for (const sp of [BASE_SPEED, 600, MAX_SPEED]) {
      for (const r of [0, 0.2, 0.5, 0.8, 0.999]) {
        const g = gapAfter(sp, 24, () => r);
        expect(g / sp).toBeGreaterThan(0.6);
      }
    }
    // rng nhỏ hơn cho khoảng cách nhỏ hơn; vật cản rộng cho khoảng cách xa hơn
    expect(gapAfter(500, 30, () => 0)).toBeLessThan(gapAfter(500, 30, () => 1));
    expect(gapAfter(500, 60, () => 0.5)).toBeGreaterThan(gapAfter(500, 20, () => 0.5));
  });

  it('a 60 second seeded run keeps obstacle spacing fair and score rising', () => {
    let seed = 12345;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const s = newRun();
    let lastSpawnTime = -1;
    const spawnTimes: number[] = [];
    for (let i = 0; i < 60 * 60; i++) {
      const ev = stepDino(s, 1 / 60, idle, rng);
      // đứng yên thì chắc chắn chết vì vật cản; hồi sinh để đo tiếp
      if (ev.died) {
        s.alive = true;
        s.obs = [];
        s.dino.y = GROUND_Y;
        s.dino.vy = 0;
        s.dino.onGround = true;
      }
      if (ev.spawned) {
        spawnTimes.push(s.time);
        lastSpawnTime = s.time;
        expect(lastSpawnTime).toBeGreaterThanOrEqual(GRACE);
        // vật cản mới luôn nằm ngoài mép phải
        expect(ev.spawned.x).toBeGreaterThan(1280);
      }
      if (spawnTimes.length >= 2) {
        const dtGap = spawnTimes[spawnTimes.length - 1] - spawnTimes[spawnTimes.length - 2];
        expect(dtGap).toBeGreaterThan(0.55);
      }
    }
    expect(spawnTimes.length).toBeGreaterThan(30);
    expect(s.score).toBeGreaterThan(300);
    expect(s.speed).toBeGreaterThan(800);
  });

  it('collision kills the run once and reports it', () => {
    const s = newRun();
    s.obs.push({ id: 9, kind: 'cactus', x: DINO_X + 4, y: GROUND_Y - 48, w: 24, h: 48, alt: 0, variant: 0 });
    const ev = stepDino(s, 1 / 60, idle, NO_RNG);
    expect(ev.died).toBe(true);
    expect(s.alive).toBe(false);
    const after = stepDino(s, 1 / 60, idle, NO_RNG);
    expect(after.died).toBe(false);
    expect(s.overT).toBeGreaterThan(0);
  });

  it('passed obstacles are counted and removed off screen', () => {
    const s = newRun();
    s.time = 1;
    s.obs.push({ id: 5, kind: 'cactus', x: DINO_X - 18, y: GROUND_Y - 48, w: 24, h: 48, alt: 0, variant: 0 });
    s.obs.push({ id: 6, kind: 'cactus', x: -90, y: GROUND_Y - 48, w: 24, h: 48, alt: 0, variant: 0 });
    const ev = stepDino(s, 1 / 60, idle, NO_RNG);
    expect(ev.passed).toBe(1);
    expect(s.passed).toBe(1);
    expect(s.obs.some((o) => o.id === 6)).toBe(false);
  });

  it('rank tiers match score thresholds', () => {
    expect(rankFor(0).stars).toBe(0);
    expect(rankFor(199).stars).toBe(0);
    expect(rankFor(200).stars).toBe(1);
    expect(rankFor(500).stars).toBe(2);
    expect(rankFor(1000).stars).toBe(3);
    expect(rankFor(5000).stars).toBe(3);
    expect(rankFor(1000).title).not.toBe(rankFor(0).title);
  });
});
