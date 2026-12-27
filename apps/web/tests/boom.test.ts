import { describe, expect, it } from 'vitest';
import {
  COLS, ROWS, SPAWNS, ARENAS, makeTiles, blast, bombHits, bombDanger, pickPowerup, tileIndex, inBoard, BombLike,
} from '../src/games/action/boom/logic';

const empty = () => new Uint8Array(COLS * ROWS) as Uint8Array;
const put = (t: Uint8Array, x: number, y: number, v: number) => { t[tileIndex(x, y)] = v; };
const key = (c: [number, number]) => `${c[0]},${c[1]}`;

describe('boom — arena', () => {
  it('builds a bordered arena with pillars and cleared spawns', () => {
    // rng = 0 -> every free cell becomes a crate
    const t = makeTiles(() => 0);
    for (let x = 0; x < COLS; x++) {
      expect(t[tileIndex(x, 0)]).toBe(1);
      expect(t[tileIndex(x, ROWS - 1)]).toBe(1);
    }
    for (let y = 0; y < ROWS; y++) {
      expect(t[tileIndex(0, y)]).toBe(1);
      expect(t[tileIndex(COLS - 1, y)]).toBe(1);
    }
    for (let y = 2; y < ROWS; y += 2) for (let x = 2; x < COLS; x += 2) expect(t[tileIndex(x, y)]).toBe(1);
    for (const [sx, sy] of SPAWNS) {
      expect(t[tileIndex(sx, sy)]).toBe(0);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (inBoard(sx + dx, sy + dy)) expect(t[tileIndex(sx + dx, sy + dy)]).not.toBe(2);
      }
    }
  });

  it('rng = 1 leaves no crates at all', () => {
    const t = makeTiles(() => 0.99);
    expect(Array.from(t).every((v) => v === 0 || v === 1)).toBe(true);
  });

  it('crates only appear on free cells', () => {
    const t = makeTiles(() => 0.1);
    let crates = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const v = t[tileIndex(x, y)];
        if (v === 2) {
          crates++;
          expect(x % 2 === 0 && y % 2 === 0).toBe(false);
          expect(x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1).toBe(false);
        }
      }
    }
    expect(crates).toBeGreaterThan(10);
  });

  it('every arena has a sealed border, open spawns and one connected open area (no crates)', () => {
    for (const arena of ARENAS) {
      const t = makeTiles(() => 0.99, arena);
      for (let x = 0; x < COLS; x++) {
        expect(t[tileIndex(x, 0)]).toBe(1);
        expect(t[tileIndex(x, ROWS - 1)]).toBe(1);
      }
      for (let y = 0; y < ROWS; y++) {
        expect(t[tileIndex(0, y)]).toBe(1);
        expect(t[tileIndex(COLS - 1, y)]).toBe(1);
      }
      for (const [sx, sy] of SPAWNS) expect(t[tileIndex(sx, sy)]).toBe(0);
      // BFS from the first spawn: every open cell must be reachable
      const seen = new Uint8Array(COLS * ROWS);
      const q: number[] = [tileIndex(SPAWNS[0][0], SPAWNS[0][1])];
      seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) {
        const cur = q[h];
        const x = cur % COLS, y = (cur / COLS) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (!inBoard(nx, ny)) continue;
          const ni = tileIndex(nx, ny);
          if (!seen[ni] && t[ni] === 0) { seen[ni] = 1; q.push(ni); }
        }
      }
      for (let i = 0; i < t.length; i++) if (t[i] === 0) expect(seen[i]).toBe(1);
    }
  });

  it('open arena has no interior pillars, cross arena has its cross walls', () => {
    const open = makeTiles(() => 0.99, 'open');
    expect(open[tileIndex(2, 2)]).toBe(0);
    expect(open[tileIndex(6, 6)]).toBe(0);
    const cross = makeTiles(() => 0.99, 'cross');
    expect(cross[tileIndex(6, 3)]).toBe(1);
    expect(cross[tileIndex(6, 7)]).toBe(1);
    expect(cross[tileIndex(3, 5)]).toBe(1);
    expect(cross[tileIndex(9, 5)]).toBe(1);
    expect(cross[tileIndex(3, 3)]).toBe(0);
  });
});

describe('boom — explosions', () => {
  it('power 1 makes a plus shape in an open area', () => {
    const t = empty();
    const r = blast(t, 5, 5, 1);
    expect(r.cells.map(key).sort()).toEqual([[5, 5], [4, 5], [6, 5], [5, 4], [5, 6]].map(key).sort());
    expect(r.crates).toEqual([]);
    expect(r.tiles).toEqual(t); // input untouched, result equal
  });

  it('power 3 reaches exactly 3 cells in each direction', () => {
    const r = blast(empty(), 5, 5, 3);
    expect(r.cells.length).toBe(1 + 4 * 3);
    expect(r.cells.map(key)).toContain('5,2');
    expect(r.cells.map(key)).toContain('5,8');
    expect(r.cells.map(key)).toContain('2,5');
    expect(r.cells.map(key)).toContain('8,5');
    expect(r.cells.map(key)).not.toContain('5,1');
  });

  it('a wall stops the flame and is not burned', () => {
    const t = empty();
    put(t, 6, 5, 1);
    const r = blast(t, 5, 5, 5);
    const ks = r.cells.map(key);
    expect(ks).not.toContain('6,5'); // the wall itself is not burned
    expect(ks).not.toContain('7,5');
    expect(ks).toContain('4,5');
    expect(ks).toContain('3,5');
  });

  it('a crate is destroyed, stops the flame and reports itself once', () => {
    const t = empty();
    put(t, 6, 5, 2);
    put(t, 7, 5, 2);
    const r = blast(t, 5, 5, 5);
    const ks = r.cells.map(key);
    expect(r.crates).toEqual([[6, 5]]);
    expect(ks).toContain('6,5');
    expect(ks).not.toContain('7,5');
    expect(r.tiles[tileIndex(6, 5)]).toBe(0);
    expect(r.tiles[tileIndex(7, 5)]).toBe(2);
    expect(t[tileIndex(6, 5)]).toBe(2); // original untouched
  });

  it('pillars and the border stop the flame', () => {
    const t = makeTiles(() => 0.99); // arena with border and pillars, no crates
    put(t, 3, 1, 1); // extra pillar in the top corridor
    const ks = blast(t, 1, 1, 9).cells.map(key);
    expect(ks).toContain('1,1');
    expect(ks).toContain('2,1');
    expect(ks).not.toContain('3,1'); // pillar
    expect(ks).not.toContain('4,1');
    expect(ks).toContain('1,9');
    expect(ks).not.toContain('0,1'); // border wall
    expect(ks).not.toContain('1,0'); // border wall
    expect(ks).not.toContain('1,10'); // border wall
  });

});

describe('boom — danger map', () => {
  const t = empty();
  const bomb = (tx: number, ty: number, blast: number): BombLike => ({ tx, ty, blast });

  it('hits its own cell and the four rays up to its power', () => {
    expect(bombHits(t, 5, 5, 2, 5, 5)).toBe(true);
    expect(bombHits(t, 5, 5, 2, 5, 7)).toBe(true);
    expect(bombHits(t, 5, 5, 2, 3, 5)).toBe(true);
    expect(bombHits(t, 5, 5, 2, 5, 8)).toBe(false);
    expect(bombHits(t, 5, 5, 2, 6, 6)).toBe(false); // diagonal
  });

  it('is blocked by walls and crates between the bomb and the target', () => {
    const b = empty();
    put(b, 5, 6, 1); // wall just below the bomb
    expect(bombHits(b, 5, 5, 3, 5, 6)).toBe(true);
    expect(bombHits(b, 5, 5, 3, 5, 7)).toBe(false);
    const c = empty();
    put(c, 6, 5, 2); // crate to the right
    expect(bombHits(c, 5, 5, 3, 7, 5)).toBe(false);
    expect(bombHits(c, 5, 5, 3, 4, 5)).toBe(true);
  });

  it('danger considers all live bombs and an optional extra bomb', () => {
    const bombs = [bomb(5, 5, 2), { ...bomb(9, 9, 3), dead: true }];
    expect(bombDanger(t, bombs, 5, 7)).toBe(true);
    expect(bombDanger(t, bombs, 9, 9)).toBe(false); // dead bomb ignored
    expect(bombDanger(t, bombs, 9, 11, null)).toBe(false);
    expect(bombDanger(t, bombs, 9, 11, bomb(9, 9, 3))).toBe(true);
  });
});

describe('boom — power-ups', () => {
  it('rolls every power-up type at the right chance breakpoints', () => {
    expect(pickPowerup(() => 0)).toBe('bomb');
    expect(pickPowerup(() => 0.269)).toBe('bomb');
    expect(pickPowerup(() => 0.27)).toBe('fire');
    expect(pickPowerup(() => 0.549)).toBe('fire');
    expect(pickPowerup(() => 0.55)).toBe('speed');
    expect(pickPowerup(() => 0.729)).toBe('speed');
    expect(pickPowerup(() => 0.73)).toBe('shield');
    expect(pickPowerup(() => 0.859)).toBe('shield');
    expect(pickPowerup(() => 0.86)).toBe('life');
    expect(pickPowerup(() => 0.999)).toBe('life');
  });

  it('blast over a seeded arena never leaves a destroyed crate on the board', () => {
    let s = 7;
    const rng = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const tiles = makeTiles(rng);
    for (let i = 0; i < 40; i++) {
      const tx = 1 + Math.floor(rng() * (COLS - 2));
      const ty = 1 + Math.floor(rng() * (ROWS - 2));
      if (tiles[tileIndex(tx, ty)] !== 0) continue;
      const r = blast(tiles, tx, ty, 3);
      for (const [x, y] of r.crates) expect(r.tiles[tileIndex(x, y)]).toBe(0);
      // every reached cell is inside the board
      for (const [x, y] of r.cells) expect(inBoard(x, y)).toBe(true);
      expect(r.cells.length).toBeGreaterThanOrEqual(1);
      expect(r.cells.length).toBeLessThanOrEqual(1 + 4 * 3);
    }
  });
});
