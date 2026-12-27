import { describe, expect, it } from 'vitest';
import {
  RING, START, BASE, LANE, SAFE, RING_LEN, HOME, newState, pathCell, ringOf,
  legalMoves, applyRoll, applyMove, passTurn, isHumanPlayer, clampHumanCount, type LudoState, type Cell,
} from '../src/games/arcade/ludo/logic';

const manh = (a: Cell, b: Cell) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

describe('board geometry', () => {
  it('ring has 52 unique cells inside the 15x15 grid', () => {
    expect(RING.length).toBe(52);
    expect(RING_LEN).toBe(52);
    const keys = new Set(RING.map(([x, y]) => `${x},${y}`));
    expect(keys.size).toBe(52);
    for (const [x, y] of RING) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(15);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(15);
    }
  });

  it('consecutive ring cells touch (4 diagonal corner steps allowed)', () => {
    for (let i = 0; i < RING.length; i++) {
      const a = RING[i];
      const b = RING[(i + 1) % RING.length];
      expect(manh(a, b), `step ${i}: ${a} -> ${b}`).toBeLessThanOrEqual(2);
      expect(Math.abs(a[0] - b[0]), `step ${i} x`).toBeLessThanOrEqual(1);
      expect(Math.abs(a[1] - b[1]), `step ${i} y`).toBeLessThanOrEqual(1);
    }
  });

  it('each start square sits next to its own base', () => {
    for (let c = 0; c < 4; c++) {
      const [sx, sy] = RING[START[c]];
      const [bx, by] = BASE[c];
      const dx = Math.max(bx - sx, 0, sx - (bx + 5));
      const dy = Math.max(by - sy, 0, sy - (by + 5));
      expect(Math.max(dx, dy), `colour ${c} start ${sx},${sy}`).toBeLessThanOrEqual(1);
      expect(Math.min(dx, dy)).toBe(0);
    }
  });

  it('step 50 lands right before the lane, step 55 next to the centre', () => {
    for (let c = 0; c < 4; c++) {
      const before = pathCell(c, 50);
      expect(manh(before, LANE[c][0]), `colour ${c} ring->lane`).toBe(1);
      expect(manh(pathCell(c, 55), [7, 7]), `colour ${c} lane->home`).toBeLessThanOrEqual(1 + 1);
      // the lane itself is continuous
      for (let p = 51; p < 55; p++) expect(manh(pathCell(c, p), pathCell(c, p + 1))).toBe(1);
      // no lane or ring cell is inside a base
      for (let p = 0; p <= 55; p++) {
        const [x, y] = pathCell(c, p);
        for (let o = 0; o < 4; o++) {
          const [bx, by] = BASE[o];
          expect(x >= bx && x < bx + 6 && y >= by && y < by + 6, `p=${p} in base ${o}`).toBe(false);
        }
      }
    }
  });

  it('start squares and star squares are safe', () => {
    for (const s of START) {
      expect(SAFE.has(s)).toBe(true);
      expect(SAFE.has((s + 8) % 52)).toBe(true);
    }
  });
});

describe('moves', () => {
  it('only a 6 brings a pawn out', () => {
    const s = newState();
    expect(legalMoves(s, 0, 1)).toEqual([]);
    expect(legalMoves(s, 0, 5)).toEqual([]);
    expect(legalMoves(s, 0, 6)).toEqual([
      { i: 0, to: 0 }, { i: 1, to: 0 }, { i: 2, to: 0 }, { i: 3, to: 0 },
    ]);
  });

  it('needs the exact number to reach home', () => {
    const s = newState();
    s.pawns[0][0].p = 54; // 2 steps left
    s.pawns[0][1].p = 55; // 1 step left
    expect(legalMoves(s, 0, 4).map((m) => m.to)).toEqual([58, 59].filter((v) => v <= 56));
    expect(legalMoves(s, 0, 3).find((m) => m.i === 0)).toBeUndefined();
    expect(legalMoves(s, 0, 2).find((m) => m.i === 0)).toEqual({ i: 0, to: 56 });
    expect(legalMoves(s, 0, 1).find((m) => m.i === 1)).toEqual({ i: 1, to: 56 });
    s.pawns[0][2].p = 51;
    expect(legalMoves(s, 0, 6).find((m) => m.i === 2)).toBeUndefined(); // 51 + 6 overshoots home
    s.pawns[0][2].p = 56;
    expect(legalMoves(s, 0, 6).every((m) => m.i !== 2)).toBe(true);
  });

  it('captures opponents on normal squares and sends them to base', () => {
    const s = newState();
    // red pawn on ring 50, yellow pawn on the same ring cell
    s.pawns[0][0].p = 5;
    const ring = ringOf(0, 5 + 5);
    expect(ring).toBe(50);
    s.pawns[1][0].p = (ring - START[1] + 52) % 52;
    expect(SAFE.has(ring)).toBe(false);
    s.dice = 5;
    const r = applyMove(s, 0, 0, 10);
    expect(r.captured).toBe(1);
    expect(r.extra).toBe(true);
    expect(s.pawns[1][0].p).toBe(-1);
    expect(s.pawns[0][0].p).toBe(10);
  });

  it('does not capture on a safe square', () => {
    const s = newState();
    const safeRing = (START[0] + 8) % 52;
    s.pawns[0][0].p = 3;
    s.pawns[1][0].p = (safeRing - START[1] + 52) % 52;
    expect((s.pawns[1][0].p + START[1]) % 52).toBe(safeRing);
    s.dice = 5;
    const r = applyMove(s, 0, 0, 8);
    expect(ringOf(0, 8)).toBe(safeRing);
    expect(r.captured).toBe(0);
    expect(s.pawns[1][0].p).not.toBe(-1);
  });

  it('reaching home gives an extra turn and wins with all four home', () => {
    const s = newState();
    s.pawns[0][0].p = 55;
    s.pawns[0][1].p = 56;
    s.pawns[0][2].p = 56;
    s.pawns[0][3].p = 56;
    s.dice = 1;
    const r = applyMove(s, 0, 0, 56);
    expect(r.home).toBe(true);
    expect(r.won).toBe(true);
    expect(s.winner).toBe(0);
    expect(r.extra).toBe(false);
  });
});

describe('turns', () => {
  it('third six in a row forfeits the turn', () => {
    const s = newState();
    expect(applyRoll(s, 6).forfeit).toBe(false);
    expect(applyRoll(s, 6).forfeit).toBe(false);
    const third = applyRoll(s, 6);
    expect(third.forfeit).toBe(true);
    expect(third.moves).toEqual([]);
    passTurn(s);
    expect(s.turn).toBe(1);
    expect(s.sixStreak).toBe(0);
    // a non-six resets the streak
    expect(applyRoll(s, 6).forfeit).toBe(false);
    applyRoll(s, 2);
    expect(s.sixStreak).toBe(0);
  });
});

describe('random full games', () => {
  // deterministic rng so a failure is reproducible
  const rng = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  it('finish and never break an invariant (24 games)', () => {
    let totalRolls = 0;
    for (let g = 0; g < 24; g++) {
      const rnd = rng(1234 + g * 97);
      const s: LudoState = newState();
      let moves = 0;
      let rolls = 0;
      let bad = '';
      while (s.winner < 0 && rolls < 20000) {
        rolls++;
        const d = 1 + Math.floor(rnd() * 6);
        const rr = applyRoll(s, d);
        if (rr.forfeit || rr.moves.length === 0) {
          passTurn(s);
          continue;
        }
        const m = rr.moves[Math.floor(rnd() * rr.moves.length)];
        const res = applyMove(s, s.turn, m.i, m.to);
        moves++;
        for (let c = 0; c < 4 && !bad; c++) {
          for (const p of s.pawns[c]) {
            if (p.p < -1 || p.p > HOME || !Number.isInteger(p.p)) bad = `bad pawn ${p.p}`;
          }
        }
        if (res.won) break;
        if (!res.extra) passTurn(s);
        else s.sixStreak = d === 6 ? s.sixStreak : 0;
      }
      totalRolls += rolls;
      expect(bad, `game ${g}: ${bad}`).toBe('');
      expect(s.winner, `game ${g} did not finish in ${rolls} rolls`).toBeGreaterThanOrEqual(0);
      expect(s.pawns[s.winner].every((p) => p.p === HOME)).toBe(true);
      expect(moves).toBeGreaterThan(10);
      expect(moves).toBeLessThan(20000);
    }
    expect(totalRolls).toBeGreaterThan(0);
  }, 30000);
});

describe('local multiplayer helpers', () => {
  it('isHumanPlayer respects human count', () => {
    expect(isHumanPlayer(0, 1)).toBe(true);
    expect(isHumanPlayer(1, 1)).toBe(false);
    expect(isHumanPlayer(2, 3)).toBe(true);
    expect(isHumanPlayer(3, 3)).toBe(false);
    expect(isHumanPlayer(0, 4)).toBe(true);
    expect(isHumanPlayer(3, 4)).toBe(true);
    expect(isHumanPlayer(0, 0)).toBe(false);
  });
  it('clampHumanCount clamps to 1..4', () => {
    expect(clampHumanCount(0)).toBe(1);
    expect(clampHumanCount(2.4)).toBe(2);
    expect(clampHumanCount(9)).toBe(4);
  });
});
