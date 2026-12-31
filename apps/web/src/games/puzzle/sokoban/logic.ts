// Push the Barrel — 8 levels data and how to calculate stars.
export interface LevelDef { name: string; par: number; map: string[]; }
export const LEVELS: LevelDef[] = [
  {
    name: 'Warm-up', par: 12,
    map: ['##########', '#        #', '#  ..    #', '#  $$    #', '#   @    #', '#        #', '##########'],
  },
  {
    name: 'Three Crates', par: 16,
    map: ['#########', '#       #', '#  ...  #', '#  $$$  #', '#   @   #', '#       #', '#########'],
  },
  {
    name: 'Around the Pillar', par: 26,
    map: ['##########', '#  .     #', '#        #', '#  $  #  #', '#   @    #', '#  $  .  #', '#        #', '##########'],
  },
  {
    name: 'Four Corners', par: 56,
    map: ['##########', '#   ##   #', '# $ .. $ #', '#   ##   #', '#   @    #', '#   ##   #', '# $ .. $ #', '#   ##   #', '##########'],
  },
  {
    name: 'Two Rooms', par: 64,
    map: ['##########', '#   #    #', '# . # $  #', '#   #    #', '## ###   #', '#     @  #', '#  $  .  #', '##########'],
  },
  {
    name: 'Wall Hugger', par: 46,
    map: ['##########', '#        #', '#  #  .  #', '#  $  #  #', '#  $  .  #', '#   @    #', '#        #', '##########'],
  },
  {
    name: 'Warehouse', par: 72,
    map: ['##########', '#    #   #', '# $$ # . #', '# $  # . #', '#  @   . #', '#    #   #', '##########'],
  },
  {
    name: 'Final Challenge', par: 110,
    map: ['##########', '#  .     #', '#  #  #  #', '#  $  $  #', '#   ..   #', '#  $  #  #', '#  #  #  #', '#   @    #', '##########'],
  },
  { name: 'Corridor', par: 30, map: ['########', '#      #', '# . $  #', '#      #', '#   @  #', '########'] },
  { name: 'Two Small Crates', par: 34, map: ['########', '#      #', '# ..   #', '# $$   #', '#  @   #', '########'] },
  { name: 'Wall Corner', par: 24, map: ['######', '#    #', '# .  #', '# $  #', '# @  #', '######'] },
  { name: 'Three Targets', par: 40, map: ['#########', '#       #', '# ...   #', '# $$$   #', '#  @    #', '#########'] },
  { name: 'Double Room', par: 52, map: ['##########', '#   #    #', '# . # $  #', '#   #    #', '## ###   #', '#   @ $  #', '#  .     #', '##########'] },
  { name: 'Barricade', par: 44, map: ['##########', '#        #', '#  ## .  #', '#  $  #  #', '#  $  .  #', '#   @    #', '#        #', '##########'] },
  { name: 'Small Warehouse', par: 38, map: ['########', '#      #', '# . $  #', '#      #', '#  @   #', '########'] },
  { name: 'Four Cells', par: 60, map: ['##########', '#        #', '#  ....  #', '#  $$$$  #', '#   @    #', '#        #', '##########'] },
  { name: 'Narrow Gate', par: 46, map: ['##########', '#   #    #', '# . # $  #', '#   #    #', '## ###   #', '#  @  $  #', '#  .     #', '##########'] },
  { name: 'Challenge 2', par: 70, map: ['##########', '#  .     #', '#  #  #  #', '#  $  $  #', '#   ..   #', '#  $  #  #', '#  #  #  #', '#   @    #', '##########'] },
  { name: 'Two Rooms 2', par: 58, map: ['##########', '#   #    #', '# . # $  #', '#   #    #', '## ###   #', '#     @  #', '#  $  .  #', '##########'] },
  { name: 'Warehouse 2', par: 74, map: ['##########', '#    #   #', '# $$ # . #', '# $  # . #', '#  @   . #', '#    #   #', '##########'] },
];

/** 3 stars at or under par, 2 stars up to 145% of par, otherwise 1 star. */
export function starsFor(steps: number, par: number): number {
  return steps <= par ? 3 : steps <= Math.ceil(par * 1.45) ? 2 : 1;
}

/** Key of a Sokoban map cell (maps are at most 64 columns wide). */
export function cellKey(x: number, y: number): number {
  return y * 64 + x;
}

// Hint: BFS from current state to a solved state; returns the first player move (dx,dy) or null.
export function hintMove(
  walls: Set<number>,
  goals: Set<number>,
  boxes: { x: number; y: number }[],
  px: number,
  py: number,
  w: number,
  h: number,
  cap = 60000,
): [number, number] | null {
  const idx = (x: number, y: number) => y * w + x;
  const isWall = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || walls.has(idx(x, y));
  const boxKey = (bs: Set<number>) => [...bs].sort((a, b) => a - b).join(',');
  const isWin = (bs: Set<number>) => [...bs].every((b) => goals.has(b));
  const isCorner = (i: number, bs: Set<number>) => {
    if (goals.has(i)) return false;
    const x = i % w, y = Math.floor(i / w);
    const v = isWall(x, y - 1) || isWall(x, y + 1);
    const hh = isWall(x - 1, y) || isWall(x + 1, y);
    return v && hh;
  };

  const startBoxes = new Set(boxes.map((b) => idx(b.x, b.y)));
  if (isWin(startBoxes)) return null;
  const startPlayer = idx(px, py);
  const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const visited = new Set<string>([`${startPlayer}|${boxKey(startBoxes)}`]);
  const queue: { p: number; boxes: Set<number>; first: [number, number] | null }[] = [
    { p: startPlayer, boxes: startBoxes, first: null },
  ];
  let head = 0;
  let states = 0;
  while (head < queue.length && states < cap) {
    const cur = queue[head++];
    states++;
    const cx = cur.p % w, cy = Math.floor(cur.p / w);
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (isWall(nx, ny)) continue;
      const ni = idx(nx, ny);
      let nb = cur.boxes;
      let np = ni;
      let first = cur.first ?? [dx, dy];
      if (cur.boxes.has(ni)) {
        const bx = nx + dx, by = ny + dy;
        if (isWall(bx, by)) continue;
        const bi = idx(bx, by);
        if (cur.boxes.has(bi)) continue;
        if (isCorner(bi, cur.boxes)) continue;
        nb = new Set(cur.boxes);
        nb.delete(ni);
        nb.add(bi);
        np = ni;
        if (isWin(nb)) return first;
      }
      const k = `${np}|${boxKey(nb)}`;
      if (visited.has(k)) continue;
      visited.add(k);
      queue.push({ p: np, boxes: nb, first });
    }
  }
  return null;
}
