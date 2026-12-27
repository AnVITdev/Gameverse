import { describe, expect, it } from 'vitest';
import { LEVELS, starsFor, cellKey, hintMove } from '../src/games/puzzle/sokoban/logic';

// Small Sokoban solver (BFS over pushes, player position normalised to its reachable region).
function solvable(map: string[], cap = 120000): { ok: boolean; pushes: number; states: number } {
  const H = map.length;
  const W = Math.max(...map.map((r) => r.length));
  const ch = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : map[y][x] ?? ' ');
  const wall = (x: number, y: number) => ch(x, y) === '#';
  const idx = (x: number, y: number) => y * W + x;
  const xy = (i: number): [number, number] => [i % W, Math.floor(i / W)];

  let start = 0;
  const boxes0: number[] = [];
  const goals = new Set<number>();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = ch(x, y);
      if (c === '.' || c === '*' || c === '+') goals.add(idx(x, y));
      if (c === '$' || c === '*') boxes0.push(idx(x, y));
      if (c === '@' || c === '+') start = idx(x, y);
    }
  }
  const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const corner = (i: number, goalsNow: Set<number>) => {
    if (goalsNow.has(i)) return false;
    const [x, y] = xy(i);
    const v = wall(x, y - 1) || wall(x, y + 1);
    const h = wall(x - 1, y) || wall(x + 1, y);
    return v && h;
  };

  const reach = (p: number, boxes: Set<number>): Set<number> => {
    const seen = new Set<number>([p]);
    const q = [p];
    while (q.length) {
      const cur = q.pop()!;
      const [x, y] = xy(cur);
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (wall(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (boxes.has(ni) || seen.has(ni)) continue;
        seen.add(ni);
        q.push(ni);
      }
    }
    return seen;
  };

  const keyOf = (p: number, boxes: Set<number>) => {
    const r = reach(p, boxes);
    let min = Infinity;
    for (const v of r) if (v < min) min = v;
    return `${min}|${[...boxes].sort((a, b) => a - b).join(',')}`;
  };
  const isWin = (boxes: Set<number>) => [...boxes].every((b) => goals.has(b));

  const boxes = new Set(boxes0);
  if (isWin(boxes)) return { ok: true, pushes: 0, states: 0 };
  const seen = new Set<string>([keyOf(start, boxes)]);
  const queue: { p: number; boxes: Set<number>; pushes: number }[] = [{ p: start, boxes, pushes: 0 }];
  let head = 0;
  let states = 0;
  while (head < queue.length && states < cap) {
    const cur = queue[head++];
    states++;
    const r = reach(cur.p, cur.boxes);
    for (const cell of r) {
      const [x, y] = xy(cell);
      for (const [dx, dy] of DIRS) {
        const bx = x + dx, by = y + dy;
        const px = x + 2 * dx, py = y + 2 * dy;
        if (wall(bx, by) || wall(px, py)) continue;
        const bi = idx(bx, by);
        const pi = idx(px, py);
        if (!cur.boxes.has(bi) || cur.boxes.has(pi)) continue;
        const nb = new Set(cur.boxes);
        nb.delete(bi);
        nb.add(pi);
        if (corner(pi, goals)) continue;
        if (isWin(nb)) return { ok: true, pushes: cur.pushes + 1, states };
        const k = keyOf(bi, nb);
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push({ p: bi, boxes: nb, pushes: cur.pushes + 1 });
      }
    }
  }
  return { ok: false, pushes: -1, states };
}

describe('sokoban levels', () => {
  it('has 20 levels with one player, equal boxes and goals', () => {
    expect(LEVELS.length).toBe(20);
    for (const [i, lv] of LEVELS.entries()) {
      const flat = lv.map.join('');
      expect((flat.match(/@/g) ?? []).length + (flat.match(/\+/g) ?? []).length, `level ${i + 1} player`).toBe(1);
      const boxes = (flat.match(/\$/g) ?? []).length + (flat.match(/\*/g) ?? []).length;
      const goals = (flat.match(/\./g) ?? []).length + (flat.match(/\*/g) ?? []).length + (flat.match(/\+/g) ?? []).length;
      expect(boxes, `level ${i + 1} boxes vs goals`).toBe(goals);
      expect(boxes).toBeGreaterThan(0);
      expect(new Set(lv.map.filter((r) => r.length > 0)).size).toBeGreaterThan(0);
    }
  });

  for (let i = 0; i < LEVELS.length; i++) {
    it(`level ${i + 1} (${LEVELS[i].name}) is solvable`, () => {
      const res = solvable(LEVELS[i].map);
      expect(res.ok, `level ${i + 1} not solvable within ${res.states} states`).toBe(true);
      expect(res.pushes).toBeGreaterThan(0);
      // par is a hint, not a hard rule, but a level should not need absurdly more pushes than par
      expect(res.pushes).toBeLessThanOrEqual(LEVELS[i].par * 3 + 10);
    }, 20000);
  }
});

describe('hintMove', () => {
  it('returns a move for an unsolved level', () => {
    const lv = LEVELS[0];
    const H = lv.map.length;
    const W = Math.max(...lv.map.map((r) => r.length));
    const walls = new Set<number>();
    const goals = new Set<number>();
    const boxes: { x: number; y: number }[] = [];
    let px = 0, py = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = lv.map[y][x] ?? ' ';
        if (ch === '#') walls.add(y * W + x);
        else if (ch === '.' || ch === '*' || ch === '+') goals.add(y * W + x);
        if (ch === '$' || ch === '*') boxes.push({ x, y });
        if (ch === '@' || ch === '+') { px = x; py = y; }
      }
    }
    const m = hintMove(walls, goals, boxes, px, py, W, H, 20000);
    expect(m).not.toBeNull();
  }, 20000);
});
