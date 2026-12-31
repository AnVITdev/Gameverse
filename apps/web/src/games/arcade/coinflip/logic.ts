export type Side = 'heads' | 'tails';
export interface CoinState { round: number; maxRounds: number; score: number; streak: number; bestStreak: number; last: { guess: Side; result: Side; win: boolean } | null; over: boolean; seed: number; }
export function newState(seed = 1, maxRounds = 10): CoinState { return { round: 0, maxRounds, score: 0, streak: 0, bestStreak: 0, last: null, over: false, seed }; }
function rng(seed: number): () => number { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; }; }
export function flip(s: CoinState, guess: Side, rngFn: () => number = rng(s.seed + s.round)): { guess: Side; result: Side; win: boolean } {
  if (s.over) return s.last ?? { guess, result: guess, win: true };
  const result: Side = rngFn() < 0.5 ? 'heads' : 'tails';
  const win = result === guess;
  if (win) { s.score += 1 + Math.floor(s.streak/2); s.streak++; if (s.streak > s.bestStreak) s.bestStreak = s.streak; }
  else s.streak = 0;
  const r = { guess, result, win };
  s.last = r;
  s.round++;
  if (s.round >= s.maxRounds) s.over = true;
  return r;
}