import { describe, it, expect } from 'vitest';
import {
  COLS, ROWS, MAZE, DIRS, ALL_DIRS, newMecung, stepMecung, setDir, canWalk, countDots, pacSpeed, ghostSpeed,
  type MecungState,
} from '../src/games/action/mecung/logic';

const tick = (s: MecungState, sec: number, dt = 1 / 60) => {
  let ev = stepMecung(s, dt);
  for (let t = dt; t < sec; t += dt) {
    const e = stepMecung(s, dt);
    ev = { ...ev, ...e, ate: e.ate ?? ev.ate, ghost: e.ghost ?? ev.ghost, clear: e.clear || ev.clear, over: e.over || ev.over };
  }
  return ev;
};
const parkGhosts = (s: MecungState) => {
  // đặt ma vào ô tường ở góc xa để chúng đứng yên, tránh va chạm ngoài ý muốn
  for (const g of s.ghosts) {
    g.x = COLS - 1;
    g.y = 0;
  }
};

describe('Mê Cung Kinh Điển', () => {
  it('mê cung hợp lệ: 19×21, đối xứng, kín viền, mọi ô đi được đều thông nhau', () => {
    expect(MAZE).toHaveLength(ROWS);
    for (const row of MAZE) {
      expect(row.length).toBe(COLS);
      expect(row[0]).toBe('#');
      expect(row[COLS - 1]).toBe('#');
      expect(row).toBe([...row].reverse().join(''));
    }
    expect(MAZE[0]).toBe('#'.repeat(COLS));
    expect(MAZE[ROWS - 1]).toBe('#'.repeat(COLS));
    // BFS từ ô xuất phát của người chơi
    const seen = new Set<string>();
    const queue: [number, number][] = [[9, 17]];
    let walkable = 0;
    let powers = 0;
    for (const row of MAZE) for (const c of row) if (c !== '#') walkable++;
    for (const row of MAZE) for (const c of row) if (c === 'o') powers++;
    expect(powers).toBe(6);
    while (queue.length) {
      const [x, y] = queue.shift()!;
      const k = `${x},${y}`;
      if (seen.has(k)) continue;
      if (!canWalk(MAZE.map((r) => r.split('')), x, y)) continue;
      seen.add(k);
      for (const d of ALL_DIRS) queue.push([x + DIRS[d][0], y + DIRS[d][1]]);
    }
    expect(seen.size).toBe(walkable);
  });

  it('bắt đầu: 3 mạng, 4 hồn ma, đếm đủ chấm', () => {
    const s = newMecung();
    expect(s.lives).toBe(3);
    expect(s.ghosts).toHaveLength(4);
    expect(s.ghosts.map((g) => g.name)).toEqual(['blinky', 'pinky', 'inky', 'clyde']);
    expect(s.dotsLeft).toBe(countDots(s.grid));
    expect(s.dotsLeft).toBeGreaterThan(120);
    expect(s.grid[17][9]).toBe(' ');
    expect(s.state).toBe('play');
  });

  it('người chơi đi theo phím mũi tên và ăn chấm được điểm', () => {
    const s = newMecung();
    parkGhosts(s);
    setDir(s, 'left');
    tick(s, 0.25);
    expect(s.pac.x).toBeLessThan(9);
    const before = s.dotsLeft;
    const score0 = s.score;
    tick(s, 1.2);
    expect(s.dotsLeft).toBeLessThan(before);
    expect(s.score).toBe(score0 + (before - s.dotsLeft) * 10);
  });

  it('không đi xuyên tường: đâm vào tường thì đứng yên', () => {
    const s = newMecung();
    parkGhosts(s);
    s.pac.x = 1;
    s.pac.y = 1;
    s.pac.dir = 'left';
    s.pac.next = 'up';
    tick(s, 0.8);
    expect(s.pac.x).toBe(1);
    expect(s.pac.y).toBe(1);
  });

  it('viên năng lượng làm ma sợ hãi và ăn ma được điểm chuỗi', () => {
    const s = newMecung();
    parkGhosts(s);
    s.pac.x = 2;
    s.pac.y = 19;
    s.pac.dir = 'left';
    s.pac.next = 'left';
    const ev = tick(s, 0.25);
    expect(ev.ate).toBe('power');
    expect(s.powerT).toBeGreaterThan(5);
    expect(ghostSpeed(s, s.ghosts[0])).toBeLessThan(pacSpeed(s.level));
    // đặt 2 ma ngay trên đường đi khi đang sợ hãi
    const blinky = s.ghosts[0];
    const pinky = s.ghosts[1];
    blinky.mode = 'frightened';
    pinky.mode = 'frightened';
    blinky.x = 1;
    blinky.y = 19;
    pinky.x = 1.5;
    pinky.y = 19;
    s.pac.x = 1.4;
    const score0 = s.score;
    const e1 = stepMecung(s, 1 / 60);
    expect(e1.ghost).toBe('eaten');
    expect(blinky.mode).toBe('eaten');
    // cả hai ma đứng sát nhau đều bị ăn: 200 + 400 điểm chuỗi
    expect(s.score).toBe(score0 + 600);
    expect(s.popups.length).toBeGreaterThan(0);
  });

  it('ma bình thường chạm người chơi thì mất 1 mạng rồi hồi sinh về chỗ cũ', () => {
    const s = newMecung();
    parkGhosts(s);
    const g = s.ghosts[0];
    g.mode = 'chase';
    g.x = s.pac.x;
    g.y = s.pac.y;
    const ev = stepMecung(s, 1 / 60);
    expect(ev.ghost).toBe('died');
    expect(s.lives).toBe(2);
    expect(s.state).toBe('dead');
    tick(s, 1.4 + 1 / 120, 1 / 120);
    expect(s.state).toBe('play');
    expect(s.pac.x).toBeLessThanOrEqual(9);
    expect(s.pac.x).toBeGreaterThan(8.5);
    expect(s.pac.y).toBe(17);
    expect(Math.abs(g.x - g.home.x)).toBeLessThan(0.5);
    expect(Math.abs(g.y - g.home.y)).toBeLessThan(0.5);
  });

  it('ma bị ăn chạy về nhà rồi sống lại', () => {
    const s = newMecung();
    parkGhosts(s);
    const g = s.ghosts[0];
    g.mode = 'eaten';
    g.x = 8;
    g.y = 9; // ngay nhà
    stepMecung(s, 1 / 60);
    expect(g.mode).not.toBe('eaten');
  });

  it('hết chấm thì qua màn mới, ma nhanh hơn', () => {
    const s = newMecung();
    parkGhosts(s);
    for (const row of s.grid) for (let x = 0; x < COLS; x++) if (row[x] === '.' || row[x] === 'o') row[x] = ' ';
    s.grid[17][8] = '.';
    s.dotsLeft = 1;
    s.pac.x = 9;
    s.pac.y = 17;
    setDir(s, 'left');
    const sp0 = pacSpeed(s.level);
    const ev = tick(s, 0.3);
    expect(ev.clear).toBe(true);
    expect(s.state).toBe('clear');
    expect(s.score).toBeGreaterThanOrEqual(10 + 100);
    tick(s, 2.2);
    expect(s.level).toBe(2);
    expect(s.state).toBe('play');
    expect(countDots(s.grid)).toBe(s.dotsLeft);
    expect(pacSpeed(s.level)).toBeGreaterThan(sp0);
    expect(s.score).toBeGreaterThanOrEqual(110);
  });

  it('hết mạng thì thua', () => {
    const s = newMecung();
    s.lives = 0;
    parkGhosts(s);
    const g = s.ghosts[0];
    g.mode = 'chase';
    g.x = s.pac.x;
    g.y = s.pac.y;
    const ev = stepMecung(s, 1 / 60);
    expect(ev.over).toBe(true);
    expect(s.state).toBe('over');
    expect(s.lives).toBe(-1);
  });
});
