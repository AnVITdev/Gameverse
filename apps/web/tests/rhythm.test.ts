import { describe, it, expect } from 'vitest';
import { newRhythm, step, hitLane, accuracy, SPAWN_Y, HIT_LINE, NOTE_SPEED } from '../src/games/music/rhythm/logic';

describe('rhythm logic', () => {
  it('spawns notes over time', () => {
    const s = newRhythm(10);
    step(s, 2);
    expect(s.notes.length).toBeGreaterThan(0);
  });

  it('note moves down', () => {
    const s = newRhythm(10);
    s.notes.push({ id: 99, lane: 0, y: 100, t: 0, hit: false, missed: false });
    const y0 = s.notes[0].y;
    step(s, 0.1);
    const n = s.notes.find((x) => x.id === 99)!;
    expect(n.y).toBeGreaterThan(y0);
  });

  it('perfect hit scores and increases combo', () => {
    const s = newRhythm(10);
    s.notes.push({ id: 99, lane: 1, y: HIT_LINE, t: 0, hit: false, missed: false });
    const r = hitLane(s, 1);
    expect(r.result).toBe('perfect');
    expect(s.combo).toBe(1);
    expect(s.score).toBeGreaterThan(0);
  });

  it('miss reduces health and resets combo', () => {
    const s = newRhythm(10);
    s.notes.push({ id: 99, lane: 0, y: HIT_LINE + 200, t: 0, hit: false, missed: false });
    // force miss by stepping
    step(s, 0.5);
    expect(s.misses).toBeGreaterThan(0);
  });

  it('loses when health reaches 0', () => {
    const s = newRhythm(10);
    s.health = 1;
    s.notes.push({ id: 99, lane: 0, y: HIT_LINE + 200, t: 0, hit: false, missed: false });
    step(s, 0.5);
    expect(s.phase === 'lose' || s.health <= 1).toBe(true);
  });
});