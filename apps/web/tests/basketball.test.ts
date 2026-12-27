import { describe, it, expect } from 'vitest';
import {
  createGame, launch, step, drainEvents, pointsFor, isThree, dragVelocity, previewPath, accuracy,
  RIM, GRAV, THREE_X, DURATION, SPOTS, BBState,
} from '../src/games/arcade/basketball/logic';

const rng0 = () => 0;
// bóng bay qua tâm vành sau t giây
function solveShot(s: BBState, t: number) {
  const x0 = s.ball.x, y0 = s.ball.y;
  const vx = (RIM.x - x0) / t;
  const vy = (RIM.y - y0 - 0.5 * GRAV * t * t) / t;
  return { vx, vy };
}
function fly(s: BBState, sec: number) {
  const n = Math.round(sec * 60);
  for (let i = 0; i < n; i++) step(s, 1 / 60, rng0);
}

describe('basketball — cơ bản', () => {
  it('bắt đầu ở trạng thái chơi, 60 giây, điểm 0, bóng đứng yên', () => {
    const s = createGame(rng0);
    expect(s.phase).toBe('play');
    expect(s.time).toBe(DURATION);
    expect(s.score).toBe(0);
    expect(s.ball.flying).toBe(false);
    expect(s.ball.x).toBe(SPOTS[0].x);
  });

  it('ném bóng làm bóng bay và tăng số lần ném', () => {
    const s = createGame(rng0);
    expect(launch(s, 700, -800)).toBe(true);
    expect(s.ball.flying).toBe(true);
    expect(s.shots).toBe(1);
    expect(drainEvents(s)).toContain('shoot');
  });

  it('không ném được lần hai khi bóng đang bay', () => {
    const s = createGame(rng0);
    launch(s, 700, -800);
    expect(launch(s, 500, -500)).toBe(false);
    expect(s.shots).toBe(1);
  });

  it('trọng lực kéo bóng rơi dần', () => {
    const s = createGame(rng0);
    launch(s, 0, 0);
    step(s, 1 / 60, rng0);
    const vy1 = s.ball.vy;
    step(s, 1 / 60, rng0);
    expect(vy1).toBeGreaterThan(0);
    expect(s.ball.vy).toBeGreaterThan(vy1);
  });
});

describe('basketball — tính điểm', () => {
  it('vị trí xa là 3 điểm, vị trí gần là 2 điểm', () => {
    expect(isThree(SPOTS[0].x)).toBe(true);
    expect(pointsFor(300)).toBe(3);
    expect(pointsFor(THREE_X)).toBe(2);
    expect(pointsFor(800)).toBe(2);
  });

  it('ném vào từ vị trí 3 điểm được 3 điểm + swish', () => {
    const s = createGame(rng0);
    expect(s.ball.x).toBeLessThan(THREE_X);
    const { vx, vy } = solveShot(s, 1.1);
    launch(s, vx, vy);
    fly(s, 1.25);
    expect(s.scored).toBe(true);
    expect(s.made).toBe(1);
    expect(s.score).toBe(4); // 3 điểm + 1 thưởng swish
    expect(s.swishes).toBe(1);
    const ev = drainEvents(s);
    expect(ev).toContain('swish');
    expect(ev).toContain('three');
  });

  it('ném vào từ vị trí 2 điểm được 2 điểm', () => {
    const s = createGame(rng0);
    s.ball.x = 820; s.ball.y = 480; s.spot = { x: 820, y: 480 };
    const { vx, vy } = solveShot(s, 0.85);
    launch(s, vx, vy);
    fly(s, 1.25);
    expect(s.made).toBe(1);
    expect(s.lastPts).toBe(3); // 2 + swish 1
    expect(drainEvents(s)).toContain('two');
  });

  it('chỉ tính điểm một lần cho mỗi cú ném', () => {
    const s = createGame(rng0);
    const { vx, vy } = solveShot(s, 1.1);
    launch(s, vx, vy);
    fly(s, 1.25);
    const sc = s.score;
    fly(s, 0.6);
    expect(s.score).toBe(sc);
    expect(s.made).toBe(1);
  });

  it('ném trượt không được điểm và reset combo', () => {
    const s = createGame(rng0);
    // ném mạnh thẳng lên, rơi xuống sân
    launch(s, 300, -200);
    fly(s, 2.6);
    expect(s.made).toBe(0);
    expect(s.score).toBe(0);
    expect(s.combo).toBe(0);
    expect(drainEvents(s)).toContain('miss');
  });

  it('ném trúng vành không ăn điểm', () => {
    const s = createGame(rng0);
    // nhắm vào vành trái
    const tx = RIM.x - RIM.w / 2 - 4, ty = RIM.y - 12;
    const t = 0.7;
    const vx = (tx - s.ball.x) / t;
    const vy = (ty - s.ball.y - 0.5 * GRAV * t * t) / t;
    launch(s, vx, vy);
    fly(s, 0.8);
    expect(s.touchedRim).toBe(true);
    expect(s.scored).toBe(false);
    expect(s.made).toBe(0);
  });

  it('combo tăng khi ăn liên tiếp và cộng thêm điểm', () => {
    const s = createGame(rng0);
    for (let k = 0; k < 2; k++) {
      if (s.ball.flying || s.resetT > 0) fly(s, 1.25);
      const { vx, vy } = solveShot(s, 1.1);
      launch(s, vx, vy);
      fly(s, 1.25);
    }
    expect(s.made).toBe(2);
    expect(s.combo).toBe(2);
    expect(s.events).toContain('combo');
    expect(s.score).toBeGreaterThan(6);
  });

  it('bóng tự về tay ở vị trí mới sau mỗi lượt ném', () => {
    const s = createGame(rng0);
    launch(s, 300, -200);
    fly(s, 3.5);
    expect(s.ball.flying).toBe(false);
    expect(s.resetT).toBe(0);
  });
});

describe('basketball — thời gian và tay kéo', () => {
  it('hết giờ thì kết thúc, không ném thêm được', () => {
    const s = createGame(rng0);
    fly(s, DURATION + 0.2);
    expect(s.phase).toBe('done');
    expect(drainEvents(s)).toContain('timeup');
    expect(launch(s, 800, -800)).toBe(false);
  });

  it('kéo càng xa thì lực càng lớn, hướng ngược tay kéo', () => {
    const weak = dragVelocity(400, 500, 380, 520);
    const strong = dragVelocity(400, 500, 300, 560);
    expect(strong.power).toBeGreaterThan(weak.power);
    expect(strong.vx).toBeGreaterThan(0); // kéo sang trái thì bóng bay sang phải
    expect(strong.vy).toBeLessThan(0); // kéo xuống thì bóng bay lên
  });

  it('đường dự đoán đi theo parabol', () => {
    const out: { x: number; y: number }[] = [];
    previewPath(300, 480, 700, -900, out);
    expect(out.length).toBeGreaterThan(5);
    expect(out[0].x).toBeGreaterThan(300);
    expect(out[0].y).toBeLessThan(480);
    expect(out[out.length - 1].y).toBeGreaterThan(out[1].y);
  });

  it('accuracy tính đúng tỉ lệ ném vào', () => {
    const s = createGame(rng0);
    expect(accuracy(s)).toBe(0);
    s.shots = 4; s.made = 3;
    expect(accuracy(s)).toBe(0.75);
  });
});
