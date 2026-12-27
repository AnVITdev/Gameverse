export interface MastermindState { code: number[]; guesses: number[][]; feedback: { bulls: number; cows: number }[]; attempts: number; maxAttempts: number; won: boolean; over: boolean; seed: number; }
export function newState(seed = 1, maxAttempts = 10): MastermindState {
  const r = rng(seed);
  const code = Array.from({ length: 4 }, () => Math.floor(r() * 6));
  return { code, guesses: [], feedback: [], attempts: 0, maxAttempts, won: false, over: false, seed };
}
function rng(seed: number): () => number { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; }; }
export function evaluate(code: number[], guess: number[]): { bulls: number; cows: number } {
  let bulls = 0;
  const codeCounts = Array(6).fill(0);
  const guessCounts = Array(6).fill(0);
  for (let i = 0; i < 4; i++) {
    if (guess[i] === code[i]) bulls++;
    else { codeCounts[code[i]]++; guessCounts[guess[i]]++; }
  }
  let cows = 0;
  for (let d = 0; d < 6; d++) cows += Math.min(codeCounts[d], guessCounts[d]);
  return { bulls, cows };
}
export function guessCode(s: MastermindState, g: number[]): { bulls: number; cows: number } {
  if (s.over) return s.feedback[s.feedback.length - 1] ?? { bulls: 0, cows: 0 };
  const fb = evaluate(s.code, g);
  s.guesses.push([...g]);
  s.feedback.push(fb);
  s.attempts++;
  if (fb.bulls === 4) { s.won = true; s.over = true; }
  else if (s.attempts >= s.maxAttempts) s.over = true;
  return fb;
}