// Pure rules for Seahorse Chess (Ludo). No DOM, no canvas. Tested in tests/ludo.test.ts.
export type Cell = [number, number];
export const N = 15;
export const HOME = 56;
export const RING_LEN = 52;

// 52-cell ring, clockwise, starting at [0, 6].
export const RING: Cell[] = [];
{
  const seg = (x0: number, y0: number, dx: number, dy: number, n: number) => {
    for (let i = 0; i < n; i++) RING.push([x0 + dx * i, y0 + dy * i]);
  };
  seg(0, 6, 1, 0, 6); // [0,6] .. [5,6]
  seg(6, 5, 0, -1, 6); // [6,5] .. [6,0]
  RING.push([7, 0]);
  seg(8, 0, 0, 1, 6); // [8,0] .. [8,5]
  seg(9, 6, 1, 0, 6); // [9,6] .. [14,6]
  RING.push([14, 7]);
  seg(14, 8, -1, 0, 6); // [14,8] .. [9,8]
  seg(8, 9, 0, 1, 6); // [8,9] .. [8,14]
  RING.push([7, 14]);
  seg(6, 14, 0, -1, 6); // [6,14] .. [6,9]
  seg(5, 8, -1, 0, 6); // [5,8] .. [0,8]
  RING.push([0, 7]);
}

// Start cell (ring index) of each colour. The 50th step lands on the cell right before that colour's lane.
export const START = [40, 1, 14, 27];

// 6x6 base (grid x, y) of each colour: red (bottom-left), yellow (top-left), green (top-right), blue (bottom-right).
export const BASE: Cell[] = [[0, 9], [0, 0], [9, 0], [9, 9]];

// 5-cell home lane of each colour, from the ring to the centre.
export const LANE: Cell[][] = [
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
];

// Safe squares: every start square plus the star square 8 steps after each start.
export const SAFE = new Set<number>();
for (const s of START) {
  SAFE.add(s % RING_LEN);
  SAFE.add((s + 8) % RING_LEN);
}

export interface Pawn {
  p: number; // -1 base, 0..50 ring, 51..55 lane, 56 home
}
export interface MoveOpt {
  i: number;
  to: number;
}
export interface RollResult {
  dice: number;
  forfeit: boolean; // third six in a row: turn is lost
  moves: MoveOpt[];
}
export interface MoveResult {
  captured: number;
  home: boolean;
  won: boolean;
  extra: boolean;
}
export interface LudoState {
  pawns: Pawn[][];
  turn: number;
  dice: number;
  sixStreak: number;
  winner: number;
}

export function newState(): LudoState {
  return {
    pawns: [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => ({ p: -1 }))),
    turn: 0,
    dice: 0,
    sixStreak: 0,
    winner: -1,
  };
}

export function ringOf(c: number, p: number): number {
  return (START[c] + p) % RING_LEN;
}

export function pathCell(c: number, p: number): Cell {
  if (p < 0) return BASE[c];
  if (p <= 50) return RING[ringOf(c, p)];
  if (p <= 55) return LANE[c][p - 51];
  return [7, 7];
}

export function legalMoves(s: LudoState, c: number, d: number): MoveOpt[] {
  const out: MoveOpt[] = [];
  s.pawns[c].forEach((pw, i) => {
    if (pw.p === HOME) return;
    if (pw.p === -1) {
      if (d === 6) out.push({ i, to: 0 });
    } else {
      const np = pw.p + d;
      if (np <= HOME) out.push({ i, to: np });
    }
  });
  return out;
}

// Apply a dice value: handles the three-six rule.
export function applyRoll(s: LudoState, dice: number): RollResult {
  s.dice = dice;
  if (dice === 6) s.sixStreak++;
  else s.sixStreak = 0;
  if (s.sixStreak >= 3) return { dice, forfeit: true, moves: [] };
  return { dice, forfeit: false, moves: legalMoves(s, s.turn, dice) };
}

// Apply one legal move for the current turn. Mutates pawns. Returns what happened.
export function applyMove(s: LudoState, c: number, i: number, to: number): MoveResult {
  const pw = s.pawns[c][i];
  pw.p = to;
  let captured = 0;
  if (to >= 0 && to <= 50) {
    const ring = ringOf(c, to);
    if (!SAFE.has(ring)) {
      for (let o = 0; o < 4; o++) {
        if (o === c) continue;
        for (const ep of s.pawns[o]) {
          if (ep.p >= 0 && ep.p <= 50 && ringOf(o, ep.p) === ring) {
            ep.p = -1;
            captured++;
          }
        }
      }
    }
  }
  const home = to === HOME;
  const won = s.pawns[c].every((p) => p.p === HOME);
  if (won) s.winner = c;
  const extra = !won && (s.dice === 6 || captured > 0 || home);
  return { captured, home, won, extra };
}

export function passTurn(s: LudoState): void {
  s.turn = (s.turn + 1) % 4;
  s.sixStreak = 0;
  s.dice = 0;
}

// Local multiplayer helpers.
export function isHumanPlayer(turn: number, humanCount: number): boolean {
  if (!Number.isInteger(humanCount) || humanCount < 1 || humanCount > 4) return false;
  return turn >= 0 && turn < humanCount;
}

export function clampHumanCount(n: number): number {
  return Math.max(1, Math.min(4, Math.round(n)));
}
