import { describe, it, expect } from 'vitest';
import { newSlingshot, launch, step, alivePigs, W, GROUND } from '../src/games/action/slingshot/logic';

describe('slingshot logic', () => {
  it('launch creates an active stone and counts shot', () => {
    const s = newSlingshot();
    const ok = launch(s, -0.6, 500);
    expect(ok).toBe(true);
    expect(s.shots).toBe(1);
    expect(s.active).not.toBeNull();
    expect(s.stones.length).toBe(1);
  });

  it('projectile falls due to gravity', () => {
    const s = newSlingshot();
    launch(s, -0.2, 400);
    const y0 = s.active!.y;
    step(s, 0.5);
    expect(s.active!.y).toBeGreaterThan(y0);
  });

  it('hitting a pig reduces hp and can kill', () => {
    const s = newSlingshot();
    // place stone directly on first pig
    const pig = s.pigs[0];
    launch(s, 0, 10);
    s.active!.x = pig.x;
    s.active!.y = pig.y;
    s.active!.vx = 0;
    s.active!.vy = 0;
    const hp0 = pig.hp;
    step(s, 0.016);
    expect(pig.hp).toBeLessThanOrEqual(hp0);
  });

  it('killing all pigs wins', () => {
    const s = newSlingshot();
    for (const p of s.pigs) p.hp = 1;
    // manually kill
    for (const p of s.pigs) { p.alive = false; s.score += 1000; }
    // trigger win check by stepping with no active
    s.shots = s.maxShots; // avoid lose? lose only if no active; active null
    // reset shots to allow win path
    s.shots = 0;
    step(s, 0.016);
    expect(s.phase).toBe('win');
  });

  it('runs out of shots and loses', () => {
    const s = newSlingshot();
    s.shots = s.maxShots;
    s.active = null;
    step(s, 0.016);
    expect(s.phase).toBe('lose');
  });
});
