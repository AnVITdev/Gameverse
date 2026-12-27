import { describe, expect, it } from 'vitest';
import {
  CENTERLINE, CHECKPOINTS, CP_RADIUS, LAPS, createRace, step, onTrackAt, distanceToTrack, drainEvents, raceScore, TRACK_HALF,
} from '../src/games/arcade/drift/logic';

function run(s: ReturnType<typeof createRace>, seconds: number, input = { throttle: 1, steer: 0, handbrake: false }) {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) step(s, 1 / 60, input);
}

describe('drift — track', () => {
  it('centerline points sit on the track and far points are off track', () => {
    for (const p of CENTERLINE) {
      expect(distanceToTrack(p.x, p.y)).toBeLessThanOrEqual(1);
      expect(onTrackAt(p.x, p.y)).toBe(true);
    }
    expect(onTrackAt(800, 500)).toBe(false); // infield
    expect(onTrackAt(20, 20)).toBe(false);
  });

  it('checkpoints form a loop around the track', () => {
    expect(CHECKPOINTS.length).toBeGreaterThanOrEqual(6);
    for (const p of CHECKPOINTS) expect(distanceToTrack(p.x, p.y)).toBeLessThanOrEqual(1);
    expect(CP_RADIUS).toBeGreaterThan(TRACK_HALF / 2);
  });

  it('the car starts on track at checkpoint 0 heading to checkpoint 1', () => {
    const s = createRace();
    expect(onTrackAt(s.car.x, s.car.y)).toBe(true);
    expect(s.cp).toBe(1);
    expect(s.lap).toBe(0);
    expect(s.phase).toBe('play');
  });
});

describe('drift — car physics', () => {
  it('throttle accelerates the car forward along its heading', () => {
    const s = createRace();
    const x0 = s.car.x, y0 = s.car.y;
    run(s, 1, { throttle: 1, steer: 0, handbrake: false });
    expect(s.car.speed).toBeGreaterThan(100);
    expect(Math.hypot(s.car.x - x0, s.car.y - y0)).toBeGreaterThan(40);
  });

  it('steering changes the heading when moving', () => {
    const s = createRace();
    const a0 = s.car.angle;
    run(s, 0.8, { throttle: 1, steer: 1, handbrake: false });
    expect(s.car.angle).not.toBeCloseTo(a0, 3);
  });

  it('braking slows the car down', () => {
    const s = createRace();
    run(s, 1.2, { throttle: 1, steer: 0, handbrake: false });
    const fast = s.car.speed;
    run(s, 1.5, { throttle: -1, steer: 0, handbrake: false });
    expect(s.car.speed).toBeLessThan(fast);
  });

  it('handbrake while turning produces a slide (drift) and drift points', () => {
    const s = createRace();
    run(s, 1.0, { throttle: 1, steer: 0, handbrake: false });
    run(s, 1.2, { throttle: 1, steer: 1, handbrake: true });
    expect(Math.abs(s.car.lateral)).toBeGreaterThan(20);
    expect(s.driftBanked + s.drift).toBeGreaterThan(20);
    expect(s.events).toContain('drift');
  });

  it('banks drift points when the slide ends', () => {
    const s = createRace();
    run(s, 1.0, { throttle: 1, steer: 0, handbrake: false });
    run(s, 0.9, { throttle: 1, steer: 1, handbrake: true });
    run(s, 1.5, { throttle: 0.4, steer: 0, handbrake: false });
    expect(s.driftBanked).toBeGreaterThan(0);
  });

  it('leaving the asphalt costs speed', () => {
    const s = createRace();
    run(s, 2.0, { throttle: 1, steer: 0, handbrake: false });
    // teleport the car to the infield (off track) with the same velocity
    s.car.x = 800; s.car.y = 500;
    step(s, 1 / 60, { throttle: 1, steer: 0, handbrake: false });
    expect(s.car.onTrack).toBe(false);
    expect(s.car.speed).toBeLessThan(250);
  });

  it('stays inside the world bounds', () => {
    const s = createRace();
    s.car.x = 3; s.car.y = 3; s.car.vx = -900; s.car.vy = -900;
    step(s, 1 / 60, { throttle: 1, steer: 0, handbrake: false });
    expect(s.car.x).toBeGreaterThanOrEqual(0);
    expect(s.car.y).toBeGreaterThanOrEqual(0);
  });
});

describe('drift — laps and scoring', () => {
  it('passing checkpoints in order completes a lap, and the race ends after LAPS', () => {
    const s = createRace();
    // teleport through every checkpoint in order
    for (let lap = 0; lap < LAPS; lap++) {
      for (let k = 0; k < CHECKPOINTS.length; k++) {
        const cp = CHECKPOINTS[s.cp % CHECKPOINTS.length];
        s.car.x = cp.x; s.car.y = cp.y;
        step(s, 1 / 60, { throttle: 0, steer: 0, handbrake: false });
      }
    }
    expect(s.lap).toBe(LAPS);
    expect(s.phase).toBe('done');
    expect(s.bestLap).toBeGreaterThan(0);
    expect(drainEvents(s)).toContain('finish');
  });

  it('checkpoint order is enforced (skipping does not advance)', () => {
    const s = createRace();
    const far = CHECKPOINTS[4];
    s.car.x = far.x; s.car.y = far.y;
    step(s, 1 / 60, { throttle: 0, steer: 0, handbrake: false });
    expect(s.cp).toBe(1);
  });

  it('raceScore rewards drift points and penalises off-track time', () => {
    const a = createRace();
    a.driftBanked = 500; a.time = 60;
    const b = createRace();
    b.driftBanked = 500; b.time = 60; b.offTrackT = 10;
    expect(raceScore(a)).toBeGreaterThan(500);
    expect(raceScore(b)).toBeLessThan(raceScore(a));
  });

  it('no further movement after the race is done', () => {
    const s = createRace();
    s.phase = 'done';
    const x = s.car.x;
    step(s, 1 / 60, { throttle: 1, steer: 1, handbrake: true });
    expect(s.car.x).toBe(x);
  });
});
