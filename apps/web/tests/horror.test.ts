import { describe, expect, it } from 'vitest';
import { TAU } from '../src/engine/core';
import { COLS, ROWS, genMaze, bfs, bfsPath, angDiff, TS, WW, WH, Z, W, H, CHARM_TIME, CHARM_FACTOR, slowFactor, tickSlow, MAX_FLOORS, floorSpeedScale, nextFloorBattery, winScore } from '../src/games/action/horror/logic';

const at = (grid: Uint8Array, x: number, y: number) => grid[y * COLS + x];

describe('horror — maze generation', () => {
  it('keeps the logical sizes consistent', () => {
    expect(TS).toBe(64);
    expect(WW).toBe(COLS * TS);
    expect(WH).toBe(ROWS * TS);
    expect(W).toBe(1280);
    expect(H).toBe(720);
    expect(Z).toBeGreaterThan(1);
  });

  it('seals the whole border of the maze with walls', () => {
    for (let run = 0; run < 10; run++) {
      const g = genMaze();
      expect(g.length).toBe(COLS * ROWS);
      for (let x = 0; x < COLS; x++) {
        expect(at(g, x, 0)).toBe(1);
        expect(at(g, x, ROWS - 1)).toBe(1);
      }
      for (let y = 0; y < ROWS; y++) {
        expect(at(g, 0, y)).toBe(1);
        expect(at(g, COLS - 1, y)).toBe(1);
      }
    }
  });

  it('every open cell is reachable from (1,1) — the maze is one connected piece', () => {
    for (let run = 0; run < 25; run++) {
      const g = genMaze();
      const dist = bfs(g, 1, 1);
      let open = 0;
      for (let i = 0; i < g.length; i++) {
        if (g[i] === 0) {
          open++;
          expect(dist[i]).toBeGreaterThanOrEqual(0);
        } else {
          expect(dist[i]).toBe(-1);
        }
      }
      // 12x8 cell grid with walls between cells
      expect(open).toBeGreaterThan((COLS * ROWS) / 3);
    }
  });

  it('carves at least one open room (2x2 open block) into the maze', () => {
    let roomy = 0;
    for (let run = 0; run < 10; run++) {
      const g = genMaze();
      let hasRoom = false;
      for (let y = 1; y < ROWS - 2 && !hasRoom; y++) {
        for (let x = 1; x < COLS - 2 && !hasRoom; x++) {
          const sum = at(g, x, y) + at(g, x + 1, y) + at(g, x, y + 1) + at(g, x + 1, y + 1);
          if (sum === 0) hasRoom = true;
        }
      }
      if (hasRoom) roomy++;
    }
    expect(roomy).toBeGreaterThanOrEqual(8);
  });

});

describe('horror — pathfinding', () => {
  it('bfs gives 0 at the start, -1 on walls and real distances on open cells', () => {
    const g = genMaze();
    const d = bfs(g, 1, 1);
    expect(d[1 * COLS + 1]).toBe(0);
    for (let i = 0; i < g.length; i++) if (g[i] === 1) expect(d[i]).toBe(-1);
    // dist 1 neighbours of the start are open and adjacent
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const v = d[y * COLS + x];
        if (v <= 0) continue;
        const ok = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && d[ny * COLS + nx] === v - 1;
        });
        expect(ok).toBe(true);
      }
    }
  });

  it('bfsPath returns a contiguous walk of open cells with the right length', () => {
    const g = genMaze();
    const d = bfs(g, 1, 1);
    let target = -1;
    for (let i = 0; i < g.length; i++) if (d[i] > 20 && (target < 0 || d[i] > d[target])) target = i;
    expect(target).toBeGreaterThanOrEqual(0);
    const tx = target % COLS, ty = Math.floor(target / COLS);
    const path = bfsPath(g, 1, 1, tx, ty);
    expect(path.length).toBe(d[target] + 1);
    expect(path[0]).toEqual([1, 1]);
    expect(path[path.length - 1]).toEqual([tx, ty]);
    for (let i = 0; i < path.length; i++) {
      const [x, y] = path[i];
      expect(at(g, x, y)).toBe(0);
      if (i > 0) expect(Math.abs(x - path[i - 1][0]) + Math.abs(y - path[i - 1][1])).toBe(1);
    }
  });

  it('bfsPath returns the cell itself for a zero-length walk and [] for a wall target', () => {
    const g = genMaze();
    expect(bfsPath(g, 1, 1, 1, 1)).toEqual([[1, 1]]);
    expect(bfsPath(g, 1, 1, 0, 0)).toEqual([]); // border wall
  });

  it('slowFactor halves speed only while the charm timer runs, and tickSlow counts down to 0', () => {
    expect(slowFactor(0)).toBe(1);
    expect(slowFactor(CHARM_TIME)).toBe(CHARM_FACTOR);
    expect(CHARM_FACTOR).toBeLessThan(1);
    expect(tickSlow(CHARM_TIME, 1)).toBeCloseTo(CHARM_TIME - 1);
    expect(tickSlow(0.2, 0.5)).toBe(0);
    expect(tickSlow(0, 1)).toBe(0);
    let t = CHARM_TIME;
    while (t > 0) t = tickSlow(t, 0.25);
    expect(slowFactor(t)).toBe(1);
  });

  it('multi-floor rules: speed grows per floor, battery carries over, score grows', () => {
    expect(MAX_FLOORS).toBeGreaterThanOrEqual(3);
    expect(floorSpeedScale(1)).toBe(1);
    expect(floorSpeedScale(2)).toBeCloseTo(1.15);
    expect(floorSpeedScale(3)).toBeCloseTo(1.3);
    expect(floorSpeedScale(99)).toBeCloseTo(floorSpeedScale(MAX_FLOORS));
    expect(floorSpeedScale(0)).toBe(1);
    expect(nextFloorBattery(0)).toBe(35);
    expect(nextFloorBattery(80)).toBe(100);
    expect(nextFloorBattery(100)).toBe(100);
    expect(winScore(1)).toBe(1000);
    expect(winScore(MAX_FLOORS)).toBe(1000 + (MAX_FLOORS - 1) * 500);
  });

  it('angDiff wraps angles into [-PI, PI]', () => {
    expect(angDiff(0.1, 0.4)).toBeCloseTo(-0.3);
    expect(angDiff(TAU + 0.2, 0)).toBeCloseTo(0.2);
    expect(angDiff(-0.1, TAU - 0.3)).toBeCloseTo(0.2);
    for (let i = 0; i < 50; i++) {
      const a = (i / 50) * TAU * 4 - TAU * 2, b = (i * 7.3) % TAU;
      const d = angDiff(a, b);
      expect(d).toBeGreaterThanOrEqual(-Math.PI - 1e-9);
      expect(d).toBeLessThanOrEqual(Math.PI + 1e-9);
      expect(Math.abs(Math.sin(d) - Math.sin(a - b))).toBeLessThan(1e-9);
      expect(Math.abs(Math.cos(d) - Math.cos(a - b))).toBeLessThan(1e-9);
    }
  });
});
