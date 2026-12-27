import { describe, expect, it } from 'vitest';
import {
  HOLES, DURATION, newState, pacing, comboMult, pointsFor, freeHoles, stepWhack, whack,
  timeLeft, accuracy, rankFor,
} from '../src/games/action/whack/logic';

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

describe('whack logic', () => {
  it('starts empty with full time', () => {
    const s = newState();
    expect(s.moles.length).toBe(HOLES);
    expect(freeHoles(s).length).toBe(HOLES);
    expect(timeLeft(s)).toBe(DURATION);
    expect(s.over).toBe(false);
  });

  it('spawns a mole in a free hole when the timer reaches zero', () => {
    const s = newState();
    const ev = stepWhack(s, 0.4, lcg(1));
    expect(ev.spawned.length).toBe(1);
    const hole = ev.spawned[0];
    expect(s.moles[hole]).not.toBeNull();
    expect(s.moles[hole]!.kind === 'normal' || s.moles[hole]!.kind === 'gold').toBe(true);
    expect(freeHoles(s).length).toBe(HOLES - 1);
  });

  it('a mole escapes after its up time and resets the combo', () => {
    const s = newState();
    stepWhack(s, 0.4, lcg(2));
    const hole = freeHoles(s).length === HOLES ? -1 : s.moles.findIndex((m) => m !== null);
    expect(hole).toBeGreaterThanOrEqual(0);
    s.combo = 5;
    const ev = stepWhack(s, 2.0, () => 0.99);
    expect(ev.escaped).toContain(hole);
    expect(s.moles[hole]).toBeNull();
    expect(s.combo).toBe(0);
    expect(s.missedMoles).toBeGreaterThanOrEqual(1);
  });

  it('hitting a normal mole adds combo points and removes it after a short delay', () => {
    const s = newState();
    s.moles[4] = { hole: 4, kind: 'normal', up: 1, age: 0, hitAt: null };
    const r = whack(s, 4);
    expect(r).toEqual({ hit: true, kind: 'normal', points: 10 });
    expect(s.score).toBe(10);
    expect(s.combo).toBe(1);
    expect(s.hits).toBe(1);
    // đập lại cùng chuột đó không ăn điểm
    const again = whack(s, 4);
    expect(again.hit).toBe(false);
    expect(s.misses).toBe(1);
    expect(s.combo).toBe(0);
    stepWhack(s, 0.3, () => 0.99);
    expect(s.moles[4]).toBeNull();
    expect(freeHoles(s)).toContain(4);
  });

  it('gold mole is worth more and combo multiplies points', () => {
    const s = newState();
    expect(pointsFor('normal', 0)).toBe(10);
    expect(pointsFor('gold', 0)).toBe(50);
    expect(pointsFor('normal', 4)).toBe(Math.round(10 * comboMult(4)));
    expect(comboMult(100)).toBe(comboMult(10));
    s.moles[0] = { hole: 0, kind: 'gold', up: 1, age: 0, hitAt: null };
    const r = whack(s, 0);
    expect(r.points).toBe(50);
    expect(s.golds).toBe(1);
    s.moles[1] = { hole: 1, kind: 'normal', up: 1, age: 0, hitAt: null };
    const r2 = whack(s, 1);
    expect(r2.points).toBeGreaterThan(10);
    expect(s.bestCombo).toBe(2);
  });

  it('hitting an empty hole counts as a miss and breaks the combo', () => {
    const s = newState();
    s.combo = 3;
    const r = whack(s, 2);
    expect(r).toEqual({ hit: false, points: 0 });
    expect(s.misses).toBe(1);
    expect(s.combo).toBe(0);
    expect(whack(s, -1).hit).toBe(false);
    expect(whack(s, 99).hit).toBe(false);
  });

  it('never spawns two moles in the same hole', () => {
    const s = newState();
    const rng = lcg(9);
    for (let i = 0; i < 400; i++) stepWhack(s, 0.05, rng);
    for (let i = 0; i < HOLES; i++) {
      const m = s.moles[i];
      if (m) expect(m.hole).toBe(i);
    }
  });

  it('pacing speeds up and gold rises over the round', () => {
    const a = pacing(0), b = pacing(DURATION);
    expect(b.spawnEvery).toBeLessThan(a.spawnEvery);
    expect(b.upTime).toBeLessThan(a.upTime);
    expect(b.goldChance).toBeGreaterThanOrEqual(a.goldChance);
    expect(pacing(-5)).toEqual(pacing(0));
    expect(pacing(999)).toEqual(pacing(DURATION));
  });

  it('the round ends at DURATION and then ignores further input', () => {
    const s = newState();
    for (let i = 0; i < 100 && !s.over; i++) stepWhack(s, 0.5, lcg(i + 1));
    expect(s.over).toBe(true);
    expect(timeLeft(s)).toBe(0);
    const before = JSON.stringify(s);
    stepWhack(s, 1, lcg(3));
    whack(s, 0);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('accuracy and rank follow hits', () => {
    const s = newState();
    expect(accuracy(s)).toBe(0);
    s.hits = 3;
    s.misses = 1;
    expect(accuracy(s)).toBeCloseTo(0.75);
    expect(rankFor(0).stars).toBe(1);
    expect(rankFor(600).stars).toBe(2);
    expect(rankFor(1000).stars).toBe(3);
    expect(rankFor(1000).title.length).toBeGreaterThan(0);
  });
});
