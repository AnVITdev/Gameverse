import { describe, it, expect } from 'vitest';
import { newState, fire, allSunk, aiChoose, SIZE, SHIPS } from '../src/games/board/battleship/logic';

function rngFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('battleship logic', () => {
  it('creates boards with all ships placed', () => {
    const s = newState(rngFrom(7));
    expect(s.player.ships.length).toBe(SHIPS.length);
    expect(s.enemy.ships.length).toBe(SHIPS.length);
    const cells = (b: any) => b.grid.flat().filter((v: number) => v > 0).length;
    expect(cells(s.player)).toBe(SHIPS.reduce((a, b) => a + b, 0));
  });

  it('fire hits and misses, switches turn on miss', () => {
    const s = newState(rngFrom(7));
    let sx = -1, sy = -1;
    outer: for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (s.enemy.grid[y][x] > 0) { sx = x; sy = y; break outer; }
    const r = fire(s, 1, sx, sy);
    expect(r.hit).toBe(true);
    expect(s.turn).toBe(0);
    let wx = -1, wy = -1;
    outer2: for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (s.enemy.grid[y][x] === 0 && !s.enemy.shots[y][x]) { wx = x; wy = y; break outer2; }
    const r2 = fire(s, 1, wx, wy);
    expect(r2.hit).toBe(false);
    expect(s.turn).toBe(1);
  });

  it('sinking all ships wins', () => {
    const s = newState(rngFrom(7));
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (s.enemy.grid[y][x] > 0) fire(s, 1, x, y);
    }
    expect(s.over).toBe(true);
    expect(s.winner).toBe(1);
  });

  it('aiChoose returns unshot cell', () => {
    const s = newState(rngFrom(7));
    const c = aiChoose(s);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.y).toBeGreaterThanOrEqual(0);
    expect(s.player.shots[c.y][c.x]).toBe(false);
  });
});