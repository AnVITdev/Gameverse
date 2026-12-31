// Duel Dice — pure logic: players play against the machine, whoever is higher wins the game.
export const ROUNDS = 5;
export const SIDES = 6;

export interface DiceRoll { player: number; ai: number; winner: 'player' | 'ai' | 'draw'; }

export interface DiceState {
  round: number;
  playerScore: number;
  aiScore: number;
  draws: number;
  history: DiceRoll[];
  last: DiceRoll | null;
  over: boolean;
  seed: number;
}

export function newState(seed = 1): DiceState {
  return { round: 0, playerScore: 0, aiScore: 0, draws: 0, history: [], last: null, over: false, seed };
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function rollDice(r: () => number): number {
  return 1 + Math.floor(r() * SIDES);
}

export function playRound(s: DiceState, rngFn: () => number = rng(s.seed + s.round)): DiceRoll {
  if (s.over) return s.last ?? { player: 0, ai: 0, winner: 'draw' };
  const p = rollDice(rngFn);
  const a = rollDice(rngFn);
  const winner = p > a ? 'player' : a > p ? 'ai' : 'draw';
  if (winner === 'player') s.playerScore++;
  else if (winner === 'ai') s.aiScore++;
  else s.draws++;
  const r: DiceRoll = { player: p, ai: a, winner };
  s.last = r;
  s.history.push(r);
  s.round++;
  if (s.round >= ROUNDS) s.over = true;
  return r;
}

export function finalWinner(s: DiceState): 'player' | 'ai' | 'draw' {
  if (s.playerScore > s.aiScore) return 'player';
  if (s.aiScore > s.playerScore) return 'ai';
  return 'draw';
}
