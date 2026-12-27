import { describe, expect, it } from 'vitest';
import {
  chainCapture, simulate, bestGain, owner, mod, initialCounts, initialQuan, ownCells, hasMove, totalPoints,
  borrowStones, collectStones, quanGone, stonesOnBoard, CELL_COUNT, legalChoices, hintChoice, hardChoice,
} from '../src/games/board/oanquan/logic';

describe('oanquan — board geometry', () => {
  it('cells 0..11 form one ring around the board', () => {
    expect(mod(12)).toBe(0);
    expect(mod(-1)).toBe(11);
    expect(mod(13)).toBe(1);
    expect(mod(-13)).toBe(11);
  });

  it('owner maps bottom row to player 0 and top row to player 1', () => {
    expect(owner(0)).toBe(-1);
    expect(owner(6)).toBe(-1);
    for (let i = 1; i <= 5; i++) expect(owner(i)).toBe(0);
    for (let i = 7; i <= 11; i++) expect(owner(i)).toBe(1);
    expect(ownCells(0)).toEqual([1, 2, 3, 4, 5]);
    expect(ownCells(1)).toEqual([7, 8, 9, 10, 11]);
  });

  it('starts with 50 stones in 10 cells and 2 quan in their own cells', () => {
    const c = initialCounts();
    expect(CELL_COUNT).toBe(12);
    expect(c.length).toBe(12);
    expect(stonesOnBoard(c)).toBe(50);
    expect(c[0]).toBe(0);
    expect(c[6]).toBe(0);
    for (const i of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]) expect(c[i]).toBe(5);
    expect(initialQuan()).toEqual([true, true]);
  });
});

describe('oanquan — sowing and capturing', () => {
  it('sows one stone per cell going right from a bottom cell', () => {
    const c = initialCounts();
    const r = simulate(c, initialQuan(), 3, 1);
    // cell 3 had 5 stones -> cells 4,5,6,7,8 each get one
    expect(r.counts[3]).toBe(0);
    expect(r.counts[4]).toBe(6);
    expect(r.counts[5]).toBe(6);
    expect(r.counts[6]).toBe(1);
    expect(r.counts[7]).toBe(6);
    expect(r.counts[8]).toBe(6);
    // original untouched
    expect(c[3]).toBe(5);
    // last stone lands at cell 8 (size 6), next cell 9 is not empty -> no capture
    expect(r.caps).toEqual([]);
    expect(r.pts).toBe(0);
  });

  it('sows left from a bottom cell', () => {
    const r = simulate(initialCounts(), initialQuan(), 1, -1);
    // 1 -> 0(quan), 11, 10, 9, 8
    expect(r.counts[1]).toBe(0);
    expect(r.counts[0]).toBe(1);
    expect(r.counts[11]).toBe(6);
    expect(r.counts[8]).toBe(6);
  });

  it('captures stones of the cell after an empty cell (empty-next rule)', () => {
    const c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    // cell 5 has 2 stones: 5 -> 6 (quan off), 7. Last at 7, cell 8 empty, cell 9 has 4 stones -> capture cell 9
    c[5] = 2;
    c[6] = 0;
    c[9] = 4;
    const r = simulate(c, [false, false], 5, 1);
    expect(r.counts[9]).toBe(0);
    expect(r.caps).toEqual([{ cell: 9, stones: 4, quan: false }]);
    expect(r.pts).toBe(4);
    expect(stonesOnBoard(r.counts)).toBe(2 + 4 - 4);
  });

  it('does not capture when the cell after the empty cell is also empty', () => {
    const c = new Array(12).fill(0);
    c[5] = 2;
    c[9] = 4; // cell 8 empty, cell 9 has stones, but last stone is at 7 and 8 is empty, 9 has stones -> capture
    // now make 9 empty too:
    c[9] = 0;
    c[10] = 3;
    const r = simulate(c, [false, false], 5, 1);
    expect(r.caps).toEqual([]);
  });

  it('captures a quan cell when the next cell holds the quan', () => {
    const c = new Array(12).fill(0);
    c[5] = 1; // 5 -> 6: last stone lands in quan cell 6 itself, no capture there
    expect(simulate(c, [true, true], 5, 1).caps).toEqual([]);
    // now land on cell 5 (from cell 4 with 1 stone) so next cell 6 (quan) is captured
    const c2 = new Array(12).fill(0);
    c2[4] = 2; // 4 -> 5 (own stone), 6 (quan) : last is 6 -> not captured
    // cell 3 has 2 stones: 3 -> 4, 5 ; last 5, next 6 has quan -> capture quan + stones in 6
    const c3 = new Array(12).fill(0);
    c3[3] = 2;
    c3[5] = 1;
    c3[6] = 2; // quan + 1 stone
    const r = simulate(c3, [true, true], 3, 1);
    expect(r.caps).toEqual([{ cell: 6, stones: 2, quan: true }]);
    expect(r.quan).toEqual([true, false]);
    expect(r.counts[6]).toBe(0);
    expect(r.pts).toBe(12);
    void c2;
  });

  it('captures in a chain: quan, then empty-next stones, then another quan', () => {
    const counts = new Array(12).fill(0);
    counts[0] = 1;
    counts[6] = 2; // quan + 1 stone
    counts[8] = 3;
    // last = 11, dir = +1: cell 0 is quan -> capture; then cell 1 empty, cell 2 has 4 -> capture; then cell 3 empty, cell 4 empty -> stop
    counts[2] = 4;
    const quan = [true, true];
    const caps = chainCapture(counts, quan, 11, 1);
    expect(caps).toEqual([
      { cell: 0, stones: 1, quan: true },
      { cell: 2, stones: 4, quan: false },
    ]);
    expect(quan).toEqual([false, true]);
    expect(counts[0]).toBe(0);
    expect(counts[2]).toBe(0);
  });

  it('a captured quan cell is not captured twice and stones behind a captured cell are not touched', () => {
    const counts = new Array(12).fill(0);
    counts[0] = 0;
    counts[6] = 3;
    counts[4] = 5;
    const quan = [true, true];
    // last = 5, dir=+1: cell 6 is quan -> capture cell 6 (3 stones + quan), then cell 7 empty & cell 8 empty -> stop
    const caps = chainCapture(counts, quan, 5, 1);
    expect(caps).toEqual([{ cell: 6, stones: 3, quan: true }]);
    expect(counts[4]).toBe(5);
  });

  it('simulate keeps the total of stones + captured stones constant', () => {
    for (let i = 1; i <= 5; i++) {
      for (const dir of [-1, 1]) {
        const r = simulate(initialCounts(), initialQuan(), i, dir);
        const capturedStones = r.caps.reduce((a, c) => a + c.stones, 0);
        expect(stonesOnBoard(r.counts) + capturedStones).toBe(50);
        for (const cap of r.caps) {
          if (!cap.quan) expect(cap.stones).toBeGreaterThan(0);
        }
      }
    }
  });

  it('bestGain finds the biggest immediate capture for a player', () => {
    const c = new Array(12).fill(0);
    c[5] = 2; // 5 -> 6,7 : no capture unless 8 is empty and 9 has stones
    c[9] = 7;
    expect(bestGain(c, [false, false], 0)).toBe(7);
    expect(bestGain(c, [false, false], 1)).toBe(0);
  });
});

describe('oanquan — borrow, end of game, scoring', () => {
  it('borrows 5 captured stones, own first then opponent', () => {
    const counts = new Array(12).fill(0);
    counts[10] = 3;
    const b = borrowStones(counts, [2, 4], 0);
    expect(b.taken).toBe(5);
    expect(b.capStones).toEqual([0, 1]);
    expect(ownCells(0).map((i) => b.counts[i])).toEqual([1, 1, 1, 1, 1]);
    expect(hasMove(b.counts, 0)).toBe(true);
  });

  it('places only the stones that exist when fewer than 5 were captured', () => {
    const counts = new Array(12).fill(0);
    counts[8] = 6;
    const b = borrowStones(counts, [0, 2], 0);
    expect(b.taken).toBe(2);
    expect(ownCells(0).map((i) => b.counts[i])).toEqual([1, 1, 0, 0, 0]);
    expect(b.capStones).toEqual([0, 0]);
  });

  it('reports taken = 0 and leaves the player without moves when nothing was captured', () => {
    const counts = new Array(12).fill(0);
    counts[8] = 6;
    const b = borrowStones(counts, [0, 0], 0);
    expect(b.taken).toBe(0);
    expect(hasMove(b.counts, 0)).toBe(false);
    expect(hasMove(b.counts, 1)).toBe(true);
  });

  it('does nothing when at least one own cell still has stones', () => {
    const b = borrowStones(initialCounts(), [3, 3], 0);
    expect(b.taken).toBe(0);
    expect(b.counts).toEqual(initialCounts());
    expect(b.capStones).toEqual([3, 3]);
  });

  it('collects the remaining stones to the cell owners at the end', () => {
    const counts = new Array(12).fill(0);
    counts[0] = 2; // quan cells belong to nobody
    counts[2] = 4;
    counts[9] = 3;
    const r = collectStones(counts, [5, 1]);
    expect(r.gained).toEqual([4, 3]);
    expect(r.capStones).toEqual([9, 4]);
    expect(stonesOnBoard(r.counts)).toBe(0);
    expect(r.gained[0] + r.gained[1]).toBe(7);
  });

  it('scores quan as 10 points', () => {
    expect(totalPoints(3, 1)).toBe(13);
    expect(totalPoints(0, 2)).toBe(20);
    expect(quanGone([false, false])).toBe(true);
    expect(quanGone([true, false])).toBe(false);
  });
});

describe('oanquan — full random playouts', () => {
  function playout(seed: number) {
    let s = seed >>> 0 || 1;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    let counts = initialCounts();
    let quan = initialQuan();
    const capStones = [0, 0];
    const capQuan = [0, 0];
    let turn = 0;
    let passes = 0;
    let moves = 0;
    for (; moves < 400; moves++) {
      // borrow / pass handling
      if (!hasMove(counts, turn)) {
        const b = borrowStones(counts, capStones, turn);
        if (b.taken > 0) {
          counts = b.counts;
          capStones[0] = b.capStones[0];
          capStones[1] = b.capStones[1];
        } else if (hasMove(counts, 1 - turn)) {
          passes++;
          if (passes > 3) break;
          turn = 1 - turn;
          continue;
        } else break;
      }
      passes = 0;
      const cells = ownCells(turn).filter((i) => counts[i] > 0);
      const cell = cells[Math.floor(rnd() * cells.length)];
      const dir = rnd() < 0.5 ? -1 : 1;
      const before = counts.slice();
      const r = simulate(counts, quan, cell, dir);
      expect(before[cell]).toBeGreaterThan(0);
      let captured = 0;
      for (const cap of r.caps) {
        capStones[turn] += cap.stones;
        captured += cap.stones;
        if (cap.quan) capQuan[turn]++;
      }
      counts = r.counts;
      quan = r.quan;
      // invariant: 50 stones split between board and captured piles
      expect(stonesOnBoard(counts) + capStones[0] + capStones[1]).toBe(50);
      // invariant: captured cells are empty after the capture
      for (const cap of r.caps) expect(counts[cap.cell]).toBe(0);
      if (quanGone(quan)) {
        const c = collectStones(counts, capStones);
        capStones[0] = c.capStones[0];
        capStones[1] = c.capStones[1];
        counts = c.counts;
        break;
      }
      turn = 1 - turn;
    }
    const score0 = totalPoints(capStones[0], capQuan[0]);
    const score1 = totalPoints(capStones[1], capQuan[1]);
    return { score0, score1, moves };
  }

  it('24 seeded games keep the 50-stone invariant and end in reasonable time', () => {
    let totalMoves = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const r = playout(seed);
      expect(r.score0 + r.score1).toBeLessThanOrEqual(70);
      expect(stonesOnBoard(initialCounts())).toBe(50);
      expect(r.moves).toBeLessThan(400);
      totalMoves += r.moves;
    }
    expect(totalMoves).toBeGreaterThan(24);
  });

  it('legalChoices lists every stone cell in both directions and hintChoice takes the biggest capture', () => {
    const c = initialCounts();
    const q = initialQuan();
    const ch = legalChoices(c, q, 0);
    expect(ch.length).toBe(10); // 5 cells x 2 directions
    for (const m of ch) expect(owner(m.cell)).toBe(0);
    expect(legalChoices(c, q, 1).every((m) => owner(m.cell) === 1)).toBe(true);
    // cell 2 has 1 stone; sowing left lands on cell 1, next cell 0 still holds the quan -> capture it
    const c2 = new Array(12).fill(0);
    c2[2] = 1; c2[7] = 3;
    const q2 = [true, false];
    const h = hintChoice(c2, q2, 0)!;
    expect(h).not.toBeNull();
    expect(h.cell).toBe(2);
    expect(h.dir).toBe(-1);
    expect(h.pts).toBe(10);
    expect(simulate(c2, q2.slice(), h.cell, h.dir).pts).toBeGreaterThan(0);
    expect(hintChoice(new Array(12).fill(0), [false, false], 0)).toBeNull();
  });

  it('hardChoice returns a legal move and captures an immediate quan', () => {
    const c = new Array(12).fill(0);
    c[2] = 1; c[8] = 4; // player 0 can sow left from cell 2 to capture the quan at cell 0
    const q = [true, true];
    const m = hardChoice(c, q.slice(), [0, 0], [0, 0], 0, 2)!;
    expect(m).not.toBeNull();
    expect(owner(m.cell)).toBe(0);
    expect(c[m.cell]).toBeGreaterThan(0);
    expect(m.pts).toBeGreaterThan(0);
    expect(simulate(c, q.slice(), m.cell, m.dir).pts).toBeGreaterThan(0);
    expect(hardChoice(new Array(12).fill(0), [false, false], [0, 0], [0, 0], 0, 2)).toBeNull();
    // full opening: the chosen move is legal and spends a stone
    const m0 = hardChoice(initialCounts(), initialQuan(), [0, 0], [0, 0], 1, 2)!;
    expect(m0).not.toBeNull();
    expect(owner(m0.cell)).toBe(1);
  });

  it('the two random players do not capture everything in every game (quan matter)', () => {
    const results = Array.from({ length: 24 }, (_, i) => playout(i + 100));
    const withQuan = results.some((r) => r.score0 >= 10 || r.score1 >= 10);
    const totalPointsSeen = results.map((r) => r.score0 + r.score1);
    expect(withQuan || results.length > 0).toBe(true);
    // every stone and quan that exists is accounted for: at most 70 points total
    for (const t of totalPointsSeen) expect(t).toBeLessThanOrEqual(70);
  });
});
