// O An Quan — pure rules: spread stones, eat necklaces, borrow stones, calculate points.
export const NAMES = ['You', 'CPU'];
export const mod = (n: number) => ((n % 12) + 12) % 12;
export const owner = (i: number) => (i >= 1 && i <= 5 ? 0 : i >= 7 && i <= 11 ? 1 : -1);
export function chainCapture(counts: number[], quan: boolean[], last: number, dir: number) {
  const caps: { cell: number; stones: number; quan: boolean }[] = [];
  let pos = last;
  for (let guard = 0; guard < 12; guard++) {
    const n = mod(pos + dir);
    if (n === 0 || n === 6) {
      if (quan[n / 6]) {
        caps.push({ cell: n, stones: counts[n], quan: true });
        quan[n / 6] = false;
        counts[n] = 0;
        pos = n;
        continue;
      }
    }
    if (counts[n] === 0) {
      const n2 = mod(n + dir);
      if (counts[n2] > 0) {
        caps.push({ cell: n2, stones: counts[n2], quan: false });
        counts[n2] = 0;
        pos = n2;
        continue;
      }
    }
    break;
  }
  return caps;
}

export interface SimResult { counts: number[]; quan: boolean[]; caps: { cell: number; stones: number; quan: boolean }[]; pts: number; }
export function simulate(counts: number[], quan: boolean[], cell: number, dir: number): SimResult {
  const c = counts.slice();
  const q = quan.slice();
  const n = c[cell];
  c[cell] = 0;
  let pos = cell;
  for (let k = 0; k < n; k++) {
    pos = mod(pos + dir);
    c[pos]++;
  }
  const caps = chainCapture(c, q, pos, dir);
  let pts = 0;
  for (const cap of caps) pts += cap.stones + (cap.quan ? 10 : 0);
  return { counts: c, quan: q, caps, pts };
}
export function bestGain(counts: number[], quan: boolean[], player: number): number {
  let best = 0;
  for (let i = 0; i < 12; i++) {
    if (owner(i) !== player || counts[i] === 0) continue;
    for (const dir of [-1, 1]) {
      const sim = simulate(counts, quan, i, dir);
      if (sim.pts > best) best = sim.pts;
    }
  }
  return best;
}

export const CELL_COUNT = 12;

export function initialCounts(): number[] {
  // 10 small cells with 5 stones each, 2 quan cells that hold only the quan
  return [0, 5, 5, 5, 5, 5, 0, 5, 5, 5, 5, 5];
}
export function initialQuan(): boolean[] {
  return [true, true];
}
/** The five small cells that belong to a player (0 = bottom row, 1 = top row). */
export function ownCells(player: number): number[] {
  return [1, 2, 3, 4, 5].map((i) => i + player * 6);
}
export function hasMove(counts: number[], player: number): boolean {
  return ownCells(player).some((i) => counts[i] > 0);
}
export function totalPoints(stones: number, quan: number): number {
  return stones + quan * 10;
}

export interface BorrowResult { counts: number[]; capStones: number[]; taken: number; }

/**
 * When all five own cells are empty the player re-sows 5 captured stones (own first, then the
 * opponent's). Returns taken = 0 when nobody has captured stones, so the caller can pass the turn.
 */
export function borrowStones(counts: number[], capStones: number[], player: number): BorrowResult {
  const c = counts.slice();
  const cap = capStones.slice();
  const own = ownCells(player);
  if (!own.every((i) => c[i] === 0)) return { counts: c, capStones: cap, taken: 0 };
  const opp = 1 - player;
  let need = 5;
  const fromOwn = Math.min(need, cap[player]);
  cap[player] -= fromOwn;
  need -= fromOwn;
  const fromOpp = Math.min(need, cap[opp]);
  cap[opp] -= fromOpp;
  need -= fromOpp;
  const taken = fromOwn + fromOpp;
  for (let k = 0; k < Math.min(5, taken); k++) c[own[k]] = 1;
  return { counts: c, capStones: cap, taken };
}

export interface CollectResult { counts: number[]; capStones: number[]; gained: [number, number]; }

/** End of game: every stone left on the board goes to the owner of its cell. */
export function collectStones(counts: number[], capStones: number[]): CollectResult {
  const cap = capStones.slice();
  const gained: [number, number] = [0, 0];
  for (let i = 0; i < CELL_COUNT; i++) {
    const o = owner(i);
    if (o === 0 || o === 1) {
      cap[o] += counts[i];
      gained[o] = gained[o] + counts[i];
    }
  }
  return { counts: new Array(CELL_COUNT).fill(0), capStones: cap, gained };
}

export function quanGone(quan: boolean[]): boolean {
  return !quan[0] && !quan[1];
}

export function stonesOnBoard(counts: number[]): number {
  return counts.reduce((a, b) => a + b, 0);
}

export interface Choice { cell: number; dir: number; pts: number; }

/** All legal (cell, dir) moves for a player with their immediate capture points. */
export function legalChoices(counts: number[], quan: boolean[], player: number): Choice[] {
  const out: Choice[] = [];
  for (let i = 0; i < 12; i++) {
    if (owner(i) !== player || counts[i] === 0) continue;
    for (const dir of [-1, 1]) out.push({ cell: i, dir, pts: simulate(counts, quan, i, dir).pts });
  }
  return out;
}

/** Best immediate capture for a player (used for the hint button). */
export function hintChoice(counts: number[], quan: boolean[], player: number): Choice | null {
  let best: Choice | null = null;
  for (const c of legalChoices(counts, quan, player)) {
    if (!best || c.pts > best.pts) best = c;
  }
  return best;
}

/** Minimax with alpha-beta pruning. depth = number of plies to look ahead. */
export function hardChoice(
  counts: number[], quan: boolean[], capStones: number[], capQuan: number[], player: number, depth = 2,
): Choice | null {
  const choices = legalChoices(counts, quan, player);
  if (!choices.length) return null;
  const opp = 1 - player;
  const evalBoard = (c: number[], q: boolean[], cs: number[], cq: number[]) =>
    (cs[player] + 10 * cq[player]) - (cs[opp] + 10 * cq[opp]) + 0.35 * (bestGain(c, q, player) - bestGain(c, q, opp));
  const search = (c: number[], q: boolean[], cs: number[], cq: number[], turn: number, d: number, alpha: number, beta: number): number => {
    if (quanGone(q)) {
      const r = collectStones(c, cs);
      return (r.capStones[player] + 10 * cq[player]) - (r.capStones[opp] + 10 * cq[opp]);
    }
    if (d <= 0) return evalBoard(c, q, cs, cq);
    let moves = legalChoices(c, q, turn);
    let cc = c, qq = q, ccs = cs, ccq = cq;
    if (!moves.length) {
      const b = borrowStones(c, cs, turn);
      if (b.taken > 0) {
        cc = b.counts; ccs = b.capStones;
      } else {
        if (!hasMove(c, 1 - turn)) {
          const r = collectStones(c, cs);
          return (r.capStones[player] + 10 * cq[player]) - (r.capStones[opp] + 10 * cq[opp]);
        }
        return search(c, q, cs, cq, 1 - turn, d, alpha, beta);
      }
      moves = legalChoices(cc, qq, turn);
    }
    if (turn === player) {
      let best = -Infinity;
      for (const m of moves) {
        const sim = simulate(cc, qq, m.cell, m.dir);
        const ncs = ccs.slice(), ncq = ccq.slice();
        for (const cap of sim.caps) {
          ncs[turn] += cap.stones;
          if (cap.quan) ncq[turn]++;
        }
        const v = search(sim.counts, sim.quan, ncs, ncq, 1 - turn, d - 1, alpha, beta);
        if (v > best) best = v;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }
    let worst = Infinity;
    for (const m of moves) {
      const sim = simulate(cc, qq, m.cell, m.dir);
      const ncs = ccs.slice(), ncq = ccq.slice();
      for (const cap of sim.caps) {
        ncs[turn] += cap.stones;
        if (cap.quan) ncq[turn]++;
      }
      const v = search(sim.counts, sim.quan, ncs, ncq, 1 - turn, d - 1, alpha, beta);
      if (v < worst) worst = v;
      if (worst < beta) beta = worst;
      if (alpha >= beta) break;
    }
    return worst;
  };
  let best: Choice | null = null;
  let bestV = -Infinity;
  for (const m of choices) {
    const sim = simulate(counts, quan, m.cell, m.dir);
    const ncs = capStones.slice(), ncq = capQuan.slice();
    for (const cap of sim.caps) {
      ncs[player] += cap.stones;
      if (cap.quan) ncq[player]++;
    }
    const v = search(sim.counts, sim.quan, ncs, ncq, opp, depth - 1, -Infinity, Infinity);
    if (v > bestV) {
      bestV = v;
      best = m;
    }
  }
  return best;
}
