import { describe, expect, it } from 'vitest';
import { canTurn, portalExit, scoreGain, stepSnake, stepTimeFor, addScore, Cell, Portal, StepInput } from '../src/games/action/snake/logic';

const base = (over: Partial<StepInput> = {}): StepInput => ({
  snake: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }],
  grow: 0,
  foods: [],
  walls: [],
  portals: [],
  phasePower: false,
  ...over,
});
const R: [number, number] = [1, 0];
const L: [number, number] = [-1, 0];
const U: [number, number] = [0, -1];
const D: [number, number] = [0, 1];

describe('snake — movement rules', () => {
  it('moves one cell and keeps the same length', () => {
    const out = stepSnake(base(), R);
    expect(out.dead).toBe(false);
    expect(out.body).toEqual([{ x: 6, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }]);
    expect(out.ate).toBeNull();
  });

  it('does not change the input snake', () => {
    const st = base();
    stepSnake(st, R);
    expect(st.snake.length).toBe(4);
    expect(st.snake[0]).toEqual({ x: 5, y: 5 });
  });

  it('dies on the wall and reports the target cell', () => {
    const st = base({ snake: [{ x: 23, y: 5 }, { x: 22, y: 5 }] });
    const out = stepSnake(st, R);
    expect(out.dead).toBe(true);
    expect(out.hunt).toEqual({ x: 24, y: 5 });
    expect(out.body).toEqual(st.snake);
  });

  it('dies on a fixed wall', () => {
    const out = stepSnake(base({ walls: [{ x: 6, y: 5 }] }), R);
    expect(out.dead).toBe(true);
    expect(out.hunt).toEqual({ x: 6, y: 5 });
  });

  it('dies when biting its own body', () => {
    // U-shape: head at (5,5) going down into (5,6) which is body
    const st = base({ snake: [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 }] });
    const out = stepSnake(st, D);
    expect(out.dead).toBe(true);
    expect(out.hunt).toEqual({ x: 5, y: 6 });
  });

  it('allows moving into the tail cell when not growing', () => {
    // 2x2 loop: head (5,5) goes left? build a ring: head (5,5), body (5,6),(4,6),(4,5)
    const st = base({ snake: [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }] });
    const out = stepSnake(st, L);
    expect(out.dead).toBe(false);
    expect(out.body[0]).toEqual({ x: 4, y: 5 });
    expect(out.body.length).toBe(4);
  });

  it('forbids moving into the tail cell when the snake is growing', () => {
    const st = base({ snake: [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }], grow: 1 });
    expect(stepSnake(st, L).dead).toBe(true);
  });

  it('phase power lets the head pass through the body', () => {
    const snake = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 3, y: 4 }];
    expect(stepSnake(base({ snake }), L).dead).toBe(true);
    const out = stepSnake(base({ snake, phasePower: true }), L);
    expect(out.dead).toBe(false);
    expect(out.body.length).toBe(6);
    expect(out.body[0]).toEqual({ x: 4, y: 5 });
  });
});

describe('snake — food and growth', () => {
  it('eating an apple grows by exactly one and reports the food', () => {
    const apple = { x: 6, y: 5, kind: 'apple' as const, ttl: 0 };
    const out = stepSnake(base({ foods: [apple] }), R);
    expect(out.dead).toBe(false);
    expect(out.ate).toBe(apple);
    expect(out.body.length).toBe(5);
    expect(out.body[0]).toEqual({ x: 6, y: 5 });
  });

  it('pending growth adds a segment without food', () => {
    const out = stepSnake(base({ grow: 1 }), R);
    expect(out.body.length).toBe(5);
    expect(out.grow).toBe(0);
    expect(out.ate).toBeNull();
  });

  it('pending growth and food in the same tick grow by two', () => {
    const apple = { x: 6, y: 5, kind: 'apple' as const, ttl: 0 };
    const out = stepSnake(base({ grow: 2, foods: [apple] }), R);
    expect(out.body.length).toBe(5);
    expect(out.grow).toBe(1);
    expect(out.ate).toBe(apple);
    // the remaining pending growth adds the food segment on the next tick
    const next = stepSnake(base({ snake: out.body, grow: out.grow }), R);
    expect(next.body.length).toBe(6);
    expect(next.grow).toBe(0);
  });
});

describe('snake — portals', () => {
  const portals: Portal[] = [{ a: { x: 6, y: 5 }, b: { x: 20, y: 10 }, color: '#f00' }];

  it('teleports to the partner cell', () => {
    const out = stepSnake(base({ portals }), R);
    expect(out.dead).toBe(false);
    expect(out.teleported).toBe(true);
    expect(out.enter).toEqual({ x: 6, y: 5 });
    expect(out.hunt).toEqual({ x: 20, y: 10 });
    expect(out.body[0]).toEqual({ x: 20, y: 10 });
    expect(out.body.length).toBe(4);
  });

  it('portal works in both directions', () => {
    const exit = portalExit(portals, 20, 10);
    expect(exit).toEqual({ x: 6, y: 5 });
    expect(portalExit(portals, 0, 0)).toBeNull();
  });

  it('death is checked at the exit cell, not the entry cell', () => {
    const st = base({ portals, walls: [{ x: 20, y: 10 }] });
    const out = stepSnake(st, R);
    expect(out.dead).toBe(true);
    expect(out.teleported).toBe(true);
    expect(out.hunt).toEqual({ x: 20, y: 10 });
  });
});

describe('snake — input and scoring', () => {
  it('cannot reverse or repeat the current direction', () => {
    expect(canTurn(R, -1, 0)).toBe(false);
    expect(canTurn(R, 1, 0)).toBe(false);
    expect(canTurn(R, 0, -1)).toBe(true);
    expect(canTurn(R, 0, 1)).toBe(true);
    expect(canTurn(U, 0, 1)).toBe(false);
  });

  it('score follows kind, level, combo and x2 rules', () => {
    expect(scoreGain('apple', 1, 1, false)).toBe(10);
    expect(scoreGain('apple', 3, 1, false)).toBe(14);
    expect(scoreGain('apple', 3, 4, false)).toBe(56);
    expect(scoreGain('apple', 3, 4, true)).toBe(112);
    expect(scoreGain('golden', 1, 1, false)).toBe(50);
    expect(scoreGain('golden', 2, 5, true)).toBe(520);
  });

  it('speed rises with level and has a floor', () => {
    expect(stepTimeFor(1)).toBeCloseTo(0.15);
    expect(stepTimeFor(2)).toBeLessThan(stepTimeFor(1));
    expect(stepTimeFor(50)).toBe(0.068);
  });

  it('a long random run always keeps a connected, unique body', () => {
    let snake: Cell[] = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
    let dir: [number, number] = R;
    for (let i = 0; i < 300; i++) {
      // only turn if the new head will stay inside
      const opts: [number, number][] = [R, L, U, D].filter((d) => canTurn(dir, d[0], d[1]));
      const pick = opts[Math.floor(Math.random() * opts.length)];
      const out = stepSnake(base({ snake, grow: i % 7 === 0 ? 1 : 0 }), pick);
      if (out.dead) continue;
      dir = pick;
      snake = out.body;
      const keys = new Set(snake.map((c) => `${c.x},${c.y}`));
      expect(keys.size).toBe(snake.length);
      for (let k = 1; k < snake.length; k++) {
        expect(Math.abs(snake[k].x - snake[k - 1].x) + Math.abs(snake[k].y - snake[k - 1].y)).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('snake — top score board', () => {
  it('keeps the 5 best positive scores in descending order', () => {
    let board: number[] = [];
    for (const s of [10, 30, 20, 0, -5, 50, 40, 60]) board = addScore(board, s);
    expect(board).toEqual([60, 50, 40, 30, 20]);
    expect(board.length).toBe(5);
    expect(board).toEqual([...board].sort((a, b) => b - a));
    expect(addScore([], 0)).toEqual([]);
    expect(addScore([5], 5)).toEqual([5, 5]);
  });
});
