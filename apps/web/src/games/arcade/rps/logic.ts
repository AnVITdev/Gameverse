export type Choice = 'rock' | 'paper' | 'scissors';
export type Result = 'win' | 'lose' | 'draw';

export interface RpsRound { player: Choice; ai: Choice; result: Result; }

export interface RpsState {
  round: number;
  maxRounds: number;
  playerScore: number;
  aiScore: number;
  draws: number;
  history: RpsRound[];
  last: RpsRound | null;
  over: boolean;
  seed: number;
}

export function newState(seed = 1, maxRounds = 5): RpsState {
  return { round: 0, maxRounds, playerScore: 0, aiScore: 0, draws: 0, history: [], last: null, over: false, seed };
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
}

const CHOICES: Choice[] = ['rock', 'paper', 'scissors'];

export function aiChoice(s: RpsState, r: () => number = rng(s.seed + s.round)): Choice {
  return CHOICES[Math.floor(r() * 3)] ?? 'rock';
}

export function beats(a: Choice, b: Choice): Result {
  if (a === b) return 'draw';
  if ((a === 'rock' && b === 'scissors') || (a === 'paper' && b === 'rock') || (a === 'scissors' && b === 'paper')) return 'win';
  return 'lose';
}

export function playRound(s: RpsState, player: Choice, rngFn: () => number = rng(s.seed + s.round)): RpsRound {
  if (s.over) return s.last ?? { player, ai: player, result: 'draw' };
  const ai = aiChoice(s, rngFn);
  const result = beats(player, ai);
  if (result === 'win') s.playerScore++;
  else if (result === 'lose') s.aiScore++;
  else s.draws++;
  const r: RpsRound = { player, ai, result };
  s.last = r;
  s.history.push(r);
  s.round++;
  if (s.round >= s.maxRounds) s.over = true;
  return r;
}

export function finalWinner(s: RpsState): 'player' | 'ai' | 'draw' {
  if (s.playerScore > s.aiScore) return 'player';
  if (s.aiScore > s.playerScore) return 'ai';
  return 'draw';
}