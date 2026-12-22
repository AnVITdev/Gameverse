// Rắn Thần — hằng số, kiểu dữ liệu và hàm thuần cho luật chơi.
export const DIRS4: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };

export type Putype = 'phase' | 'slow' | 'x2' | 'shrink';
export const POW_INFO: Record<Putype, { name: string; color: string; icon: string }> = {
  phase: { name: 'Xuyên thân', color: '#b57bff', icon: '👻' },
  slow: { name: 'Chậm thời gian', color: '#6fc8ff', icon: '⏳' },
  x2: { name: 'Nhân đôi điểm', color: '#ffd166', icon: '×2' },
  shrink: { name: 'Thu ngắn', color: '#7dffb2', icon: '−' },
};

export interface Cell { x: number; y: number; }
export interface Portal { a: Cell; b: Cell; color: string; }
export interface Food { x: number; y: number; kind: 'apple' | 'golden'; ttl: number; }
export interface Pow { x: number; y: number; type: Putype; ttl: number; }
export interface Floater { x: number; y: number; text: string; t: number; color: string; }

export const SNAKE_COLS = 24, SNAKE_ROWS = 15;

/** A direction is allowed unless it repeats the last queued/current direction or reverses it. */
export function canTurn(last: [number, number], dx: number, dy: number): boolean {
  if (last[0] === -dx && last[1] === -dy) return false;
  if (last[0] === dx && last[1] === dy) return false;
  return true;
}

export function portalExit(portals: Portal[], x: number, y: number): Cell | null {
  for (const p of portals) {
    if (p.a.x === x && p.a.y === y) return p.b;
    if (p.b.x === x && p.b.y === y) return p.a;
  }
  return null;
}

/** Score gained by eating a food at the given level, combo and power-up state. */
export function scoreGain(kind: Food['kind'], level: number, combo: number, double: boolean): number {
  const base = (kind === 'golden' ? 50 : 10) + (level - 1) * 2;
  return base * combo * (double ? 2 : 1);
}

export function stepTimeFor(level: number): number {
  return Math.max(0.068, 0.15 - (level - 1) * 0.009);
}

/** Local top scores: adds a positive score, sorts descending and keeps at most `max` entries. */
export function addScore(board: number[], score: number, max = 5): number[] {
  const next = board.filter((v) => Number.isFinite(v) && v > 0);
  if (Number.isFinite(score) && score > 0) next.push(Math.floor(score));
  next.sort((a, b) => b - a);
  return next.slice(0, max);
}

export interface StepInput {
  snake: Cell[];
  grow: number;
  foods: Food[];
  walls: Cell[];
  portals: Portal[];
  phasePower: boolean;
}
export interface StepOutcome {
  dead: boolean;
  /** Where the head ended up (or tried to go, when dead). */
  hunt: Cell;
  /** Raw portal entry cell, when a portal was used. */
  enter: Cell | null;
  teleported: boolean;
  body: Cell[];
  grow: number;
  ate: Food | null;
}

/** One game tick of the snake: portal, bounds, walls, self hit, growth and food pickup. */
export function stepSnake(st: StepInput, dir: [number, number]): StepOutcome {
  const head = st.snake[0];
  const raw = { x: head.x + dir[0], y: head.y + dir[1] };
  let nx = raw.x, ny = raw.y;
  let teleported = false;
  let enter: Cell | null = null;
  const ex = portalExit(st.portals, nx, ny);
  if (ex) {
    enter = raw;
    nx = ex.x;
    ny = ex.y;
    teleported = true;
  }
  const stay = { dead: true, hunt: { x: nx, y: ny }, enter, teleported, body: st.snake, grow: st.grow, ate: null as Food | null };
  if (nx < 0 || ny < 0 || nx >= SNAKE_COLS || ny >= SNAKE_ROWS) return stay;
  if (st.walls.some((w) => w.x === nx && w.y === ny)) return stay;
  const ate = st.foods.find((f) => f.x === nx && f.y === ny) ?? null;
  const growing = st.grow > 0;
  const limit = growing || ate ? st.snake.length : st.snake.length - 1;
  if (!st.phasePower) {
    for (let i = 0; i < limit; i++) {
      if (st.snake[i].x === nx && st.snake[i].y === ny) return stay;
    }
  }
  const body = [{ x: nx, y: ny }, ...st.snake];
  let grow = st.grow;
  if (growing) grow--;
  else if (!ate) body.pop();
  return { dead: false, hunt: { x: nx, y: ny }, enter, teleported, body, grow, ate };
}
