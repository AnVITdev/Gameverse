import { describe, it, expect } from 'vitest';
import { newZombie, step, spawnWave, shoot } from '../src/games/action/zombie/logic';

describe('zombie logic', () => {
  it('starts with 100 hp', () => {
    const s = newZombie(1);
    expect(s.player.hp).toBe(100);
  });

  it('zombie moves toward player', () => {
    const s = newZombie(1);
    spawnWave(s, 1);
    const z = s.zombies[0];
    const d0 = Math.hypot(z.x - s.player.x, z.y - s.player.y);
    step(s, 0.5, 0, 0, s.player.x, s.player.y, false);
    const d1 = Math.hypot(s.zombies[0].x - s.player.x, s.zombies[0].y - s.player.y);
    expect(d1).toBeLessThan(d0);
  });

  it('bullet damages zombie', () => {
    const s = newZombie(1);
    spawnWave(s, 1);
    const z = s.zombies[0];
    z.x = s.player.x + 50; z.y = s.player.y;
    z.hp = 1;
    shoot(s, 1, 0);
    // step bullet
    for (let i = 0; i < 10; i++) step(s, 0.05, 0, 0, s.player.x, s.player.y, false);
    expect(s.zombies.length).toBe(0);
    expect(s.score).toBeGreaterThan(0);
  });

  it('loses when hp reaches 0', () => {
    const s = newZombie(1);
    s.player.hp = 1;
    spawnWave(s, 1);
    const z = s.zombies[0];
    z.x = s.player.x; z.y = s.player.y;
    step(s, 1, 0, 0, s.player.x, s.player.y, false);
    expect(s.phase).toBe('lose');
  });
});