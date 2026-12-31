// Chess — pure rules: board state, move generation, search AI, SAN notation.
// Do not use DOM or canvas to test with Vitest.
import { choice, rand } from '../../../engine/core';
export type PT = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface Piece { t: PT; c: number; }
export interface Move { from: number; to: number; promo?: PT; castle?: 0 | 1; ep?: boolean; }
export interface CState { b: (Piece | null)[]; turn: number; castle: number; ep: number; half: number; full: number; }

export const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
export const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const KING = [...DIAG, ...ORTH];
export const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
export const BACK: PT[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
export const FILES = 'abcdefgh';
export const GLYPH: Record<PT, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
export const VI_NAME: Record<PT, string> = { k: 'Vua', q: 'Queen', r: 'Xe', b: 'Bishop', n: 'Code', p: 'Pawn' };
export const VAL: Record<PT, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

export const PST: Record<PT, number[]> = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
export const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

export const sqName = (i: number) => FILES[i & 7] + (8 - (i >> 3));

export function isHumanTurn(mode: 'ai' | 'pvp' | 'menu', turn: number, humanColor: number): boolean {
  return mode === 'pvp' || turn === humanColor;
}

export function aiToMove(mode: 'ai' | 'pvp' | 'menu', turn: number, humanColor: number): boolean {
  return mode === 'ai' && turn !== humanColor;
}

export function initState(): CState {
  const b: (Piece | null)[] = new Array(64).fill(null);
  for (let x = 0; x < 8; x++) {
    b[x] = { t: BACK[x], c: 1 };
    b[8 + x] = { t: 'p', c: 1 };
    b[48 + x] = { t: 'p', c: 0 };
    b[56 + x] = { t: BACK[x], c: 0 };
  }
  return { b, turn: 0, castle: 15, ep: -1, half: 0, full: 1 };
}

export function attacked(b: (Piece | null)[], sq: number, by: number): boolean {
  const x = sq & 7, y = sq >> 3;
  const pd = by === 0 ? 1 : -1;
  for (const dx of [-1, 1]) {
    const nx = x + dx, ny = y + pd;
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      const p = b[ny * 8 + nx];
      if (p && p.c === by && p.t === 'p') return true;
    }
  }
  for (const [dx, dy] of KNIGHT) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      const p = b[ny * 8 + nx];
      if (p && p.c === by && p.t === 'n') return true;
    }
  }
  for (const [dx, dy] of KING) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      const p = b[ny * 8 + nx];
      if (p && p.c === by && p.t === 'k') return true;
    }
  }
  for (const [dx, dy] of DIAG) {
    let nx = x + dx, ny = y + dy;
    while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      const p = b[ny * 8 + nx];
      if (p) {
        if (p.c === by && (p.t === 'b' || p.t === 'q')) return true;
        break;
      }
      nx += dx; ny += dy;
    }
  }
  for (const [dx, dy] of ORTH) {
    let nx = x + dx, ny = y + dy;
    while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      const p = b[ny * 8 + nx];
      if (p) {
        if (p.c === by && (p.t === 'r' || p.t === 'q')) return true;
        break;
      }
      nx += dx; ny += dy;
    }
  }
  return false;
}

export function kingSq(b: (Piece | null)[], c: number): number {
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p && p.t === 'k' && p.c === c) return i;
  }
  return -1;
}
export const inCheck = (s: CState, c: number) => attacked(s.b, kingSq(s.b, c), 1 - c);

export function applyMove(s: CState, m: Move): CState {
  const b = s.b.slice();
  const p = b[m.from]!;
  const cap = b[m.to];
  let castle = s.castle;
  b[m.from] = null;
  if (m.ep) b[m.to + (p.c === 0 ? 8 : -8)] = null;
  b[m.to] = m.promo ? { t: m.promo, c: p.c } : p;
  if (m.castle !== undefined) {
    const rFrom = m.castle === 1 ? m.from + 3 : m.from - 4;
    const rTo = m.castle === 1 ? m.from + 1 : m.from - 1;
    b[rTo] = b[rFrom];
    b[rFrom] = null;
  }
  const clearMask = (sq: number) => {
    if (sq === 60 || sq === 63) castle &= ~1;
    if (sq === 60 || sq === 56) castle &= ~2;
    if (sq === 4 || sq === 7) castle &= ~4;
    if (sq === 4 || sq === 0) castle &= ~8;
  };
  clearMask(m.from);
  clearMask(m.to);
  const ep = p.t === 'p' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1;
  return { b, turn: 1 - s.turn, castle, ep, half: cap || p.t === 'p' ? 0 : s.half + 1, full: s.turn === 1 ? s.full + 1 : s.full };
}

export function genMoves(s: CState): Move[] {
  const b = s.b, us = s.turn, them = 1 - us;
  const out: Move[] = [];
  const add = (from: number, to: number, extra: Partial<Move> = {}) => {
    out.push({ from, to, ...extra });
  };
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || p.c !== us) continue;
    const x = i & 7, y = i >> 3;
    if (p.t === 'p') {
      const dir = us === 0 ? -1 : 1;
      const startY = us === 0 ? 6 : 1;
      const promoY = us === 0 ? 0 : 7;
      const ny = y + dir;
      if (ny >= 0 && ny < 8) {
        if (!b[ny * 8 + x]) {
          if (ny === promoY) for (const q of ['q', 'r', 'b', 'n'] as PT[]) add(i, ny * 8 + x, { promo: q });
          else {
            add(i, ny * 8 + x);
            if (y === startY && !b[(y + 2 * dir) * 8 + x]) add(i, (y + 2 * dir) * 8 + x);
          }
        }
        for (const dx of [-1, 1]) {
          const nx = x + dx;
          if (nx < 0 || nx > 7) continue;
          const to = ny * 8 + nx;
          const tp = b[to];
          if (tp && tp.c === them) {
            if (ny === promoY) for (const q of ['q', 'r', 'b', 'n'] as PT[]) add(i, to, { promo: q });
            else add(i, to);
          } else if (to === s.ep && !tp) add(i, to, { ep: true });
        }
      }
    } else if (p.t === 'n' || p.t === 'k') {
      const offs = p.t === 'n' ? KNIGHT : KING;
      for (const [dx, dy] of offs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx > 7 || ny < 0 || ny > 7) continue;
        const to = ny * 8 + nx;
        const tp = b[to];
        if (!tp || tp.c === them) add(i, to);
      }
    } else {
      const dirs = p.t === 'b' ? DIAG : p.t === 'r' ? ORTH : KING;
      for (const [dx, dy] of dirs) {
        let nx = x + dx, ny = y + dy;
        while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
          const to = ny * 8 + nx;
          const tp = b[to];
          if (!tp) add(i, to);
          else {
            if (tp.c === them) add(i, to);
            break;
          }
          nx += dx; ny += dy;
        }
      }
    }
  }
  const ksq = us === 0 ? 60 : 4;
  const kp = b[ksq];
  if (kp && kp.t === 'k' && kp.c === us && !attacked(b, ksq, them)) {
    const ksRight = us === 0 ? 1 : 4;
    const qsRight = us === 0 ? 2 : 8;
    const rk = b[ksq + 3], rq = b[ksq - 4];
    if ((s.castle & ksRight) && !b[ksq + 1] && !b[ksq + 2] && rk && rk.t === 'r' && rk.c === us && !attacked(b, ksq + 1, them) && !attacked(b, ksq + 2, them)) add(ksq, ksq + 2, { castle: 1 });
    if ((s.castle & qsRight) && !b[ksq - 1] && !b[ksq - 2] && !b[ksq - 3] && rq && rq.t === 'r' && rq.c === us && !attacked(b, ksq - 1, them) && !attacked(b, ksq - 2, them)) add(ksq, ksq - 2, { castle: 0 });
  }
  const legal: Move[] = [];
  for (const m of out) {
    const ns = applyMove(s, m);
    const k = kingSq(ns.b, us);
    if (k >= 0 && !attacked(ns.b, k, them)) legal.push(m);
  }
  return legal;
}

export function evalPos(s: CState): number {
  let sc = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const idx = p.c === 0 ? i : i ^ 56;
    let v = VAL[p.t];
    if (p.t === 'k') v += s.full > 14 ? PST.k[idx] : KING_END[idx];
    else v += PST[p.t][idx];
    sc += p.c === 0 ? v : -v;
  }
  return sc;
}
export const evalState = (s: CState, side: number) => (side === 0 ? evalPos(s) : -evalPos(s));

export function orderMoves(s: CState, ms: Move[]) {
  const score = (m: Move) => {
    const cap = s.b[m.to];
    let v = 0;
    if (cap) v += 100 + VAL[cap.t] - VAL[s.b[m.from]!.t] / 10;
    if (m.promo) v += 800;
    if (m.castle !== undefined) v += 30;
    return v;
  };
  ms.sort((a, b) => score(b) - score(a));
}

export function quiesce(s: CState, alpha: number, beta: number, side: number, qd: number): number {
  const stand = evalState(s, side);
  if (qd <= 0) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  const caps = genMoves(s).filter((m) => s.b[m.to] || m.promo);
  orderMoves(s, caps);
  for (const m of caps) {
    const v = -quiesce(applyMove(s, m), -beta, -alpha, 1 - side, qd - 1);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

export function search(s: CState, depth: number, alpha: number, beta: number, side: number, ply: number): number {
  const moves = genMoves(s);
  if (moves.length === 0) return inCheck(s, side) ? -90000 + ply : 0;
  if (depth <= 0) return quiesce(s, alpha, beta, side, 2);
  orderMoves(s, moves);
  let best = -Infinity;
  for (const m of moves) {
    const v = -search(applyMove(s, m), depth - 1, -beta, -alpha, 1 - side, ply + 1);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

export function bestMove(s: CState, depth: number, wiggle: number): Move | null {
  const moves = genMoves(s);
  if (!moves.length) return null;
  orderMoves(s, moves);
  let bestList: Move[] = [];
  let bestV = -Infinity;
  for (const m of moves) {
    const v = -search(applyMove(s, m), depth - 1, -Infinity, Infinity, 1 - s.turn, 1) + (wiggle > 0 ? rand(-wiggle, wiggle) : 0);
    if (v > bestV) {
      bestV = v;
      bestList = [m];
    } else if (v === bestV) bestList.push(m);
  }
  return choice(bestList);
}

// ---------- draw rules: repetition, 50 moves, lack of troops ----------
const KEY_CH: Record<PT, string> = { p: 'p', n: 'n', b: 'b', r: 'r', q: 'q', k: 'k' };

/** Is there any valid pass for the passing side? */ 
function hasLegalEp(s: CState): boolean {
  if (s.ep < 0) return false;
  const ex = s.ep & 7, ey = s.ep >> 3;
  const fromRow = ey + (s.turn === 0 ? 1 : -1);
  if (fromRow < 0 || fromRow > 7) return false;
  for (const dx of [-1, 1]) {
    const fx = ex + dx;
    if (fx < 0 || fx > 7) continue;
    const from = fromRow * 8 + fx;
    const p = s.b[from];
    if (!p || p.t !== 'p' || p.c !== s.turn) continue;
    const ns = applyMove(s, { from, to: s.ep, ep: true });
    const k = kingSq(ns.b, s.turn);
    if (k >= 0 && !attacked(ns.b, k, 1 - s.turn)) return true;
  }
  return false;
}

/** Lock position to compare position: table + turn + right to castling + right to capture the pass (only if captured for real). */ 
export function positionKey(s: CState): string {
  let out = '';
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) out += '.';
    else out += p.c === 0 ? KEY_CH[p.t].toUpperCase() : KEY_CH[p.t];
  }
  const ep = hasLegalEp(s) ? sqName(s.ep) : '-';
  return `${out} ${s.turn === 0 ? 'w' : 'b'} ${s.castle} ${ep}`;
}

/** There is a tie due to not enough checkmate pieces: there is only the king, the king + 1 light piece, or there are only bishops of the same color. */ 
export function insufficientMaterial(b: (Piece | null)[]): boolean {
  let minors = 0;
  let knights = 0;
  const bishopSq: number[] = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || p.t === 'k') continue;
    if (p.t === 'p' || p.t === 'r' || p.t === 'q') return false;
    minors++;
    if (p.t === 'n') knights++;
    else bishopSq.push(((i & 7) + (i >> 3)) & 1);
  }
  if (minors <= 1) return true;
  if (knights === 0 && bishopSq.every((c) => c === bishopSq[0])) return true;
  return false;
}

export type EndReason = 'playing' | 'checkmate' | 'stalemate' | 'fifty' | 'threefold' | 'insufficient';
export interface Outcome {
  over: boolean;
  reason: EndReason;
  /** 0 = White wins, 1 = Black wins, -1 = draw / not over */ 
  winner: 0 | 1 | -1;
  check: boolean;
  /** number of times the current position has appeared (including this time) */ 
  repeats: number;
}

/**
 * Game status according to FIDE rules.
 * `keys` is a list of chess position keys after each move, the last element must be the current position.
 */
export function outcome(s: CState, keys: string[]): Outcome {
  const check = inCheck(s, s.turn);
  const cur = positionKey(s);
  let repeats = 0;
  for (const k of keys) if (k === cur) repeats++;
  if (repeats >= 3) return { over: true, reason: 'threefold', winner: -1, check, repeats };
  if (s.half >= 100) return { over: true, reason: 'fifty', winner: -1, check, repeats };
  if (insufficientMaterial(s.b)) return { over: true, reason: 'insufficient', winner: -1, check, repeats };
  if (genMoves(s).length === 0) {
    if (check) return { over: true, reason: 'checkmate', winner: s.turn === 1 ? 0 : 1, check, repeats };
    return { over: true, reason: 'stalemate', winner: -1, check, repeats };
  }
  return { over: false, reason: 'playing', winner: -1, check, repeats };
}

// ---------- chess clock ----------
export interface TimeOption { label: string; secs: number; }
export const TIME_OPTIONS: TimeOption[] = [
  { label: 'No clock', secs: 0 },
  { label: 'Rapid 10p', secs: 600 },
  { label: 'Blitz 3p', secs: 180 },
];
export type Clock = [number, number];

/** Subtract the time of the traveling party. `flag` = timer has just expired, or -1 if time has not expired. */ 
export function clockTick(clock: Clock, turn: number, dt: number): { clock: Clock; flag: number } {
  if (clock[0] <= 0 || clock[1] <= 0) return { clock, flag: -1 };
  const next: Clock = [clock[0], clock[1]];
  const side = turn === 1 ? 1 : 0;
  next[side] = Math.max(0, next[side] - Math.max(0, dt));
  return { clock: next, flag: next[side] <= 0 ? side : -1 };
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function toSan(s: CState, m: Move, after: CState): string {
  const p = s.b[m.from]!;
  if (m.castle !== undefined) return m.castle === 1 ? 'O-O' : 'O-O-O';
  const cap = !!s.b[m.to] || !!m.ep;
  let str = '';
  if (p.t !== 'p') {
    // disambiguate only when another piece of the same kind can reach the same square
    const rivals = genMoves(s).filter((o) => o.to === m.to && o.from !== m.from && s.b[o.from]!.t === p.t);
    let dis = '';
    if (rivals.length) {
      const sameFile = rivals.some((o) => (o.from & 7) === (m.from & 7));
      const sameRank = rivals.some((o) => (o.from >> 3) === (m.from >> 3));
      if (!sameFile) dis = sqName(m.from)[0];
      else if (!sameRank) dis = sqName(m.from)[1];
      else dis = sqName(m.from);
    }
    str += p.t.toUpperCase() + dis + (cap ? 'x' : '') + sqName(m.to);
  } else {
    str += (cap ? sqName(m.from)[0] + 'x' : '') + sqName(m.to);
    if (m.promo) str += '=' + m.promo.toUpperCase();
  }
  if (inCheck(after, after.turn)) str += genMoves(after).length === 0 ? '#' : '+';
  return str;
}
