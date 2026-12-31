// Memory — logic for the game of flipping cards to find pairs.
export interface Card { id: number; pair: number; }

export function makeDeck(pairCount = 8, rng: () => number = Math.random): number[] {
  const deck: number[] = [];
  for (let i = 0; i < pairCount; i++) {
    deck.push(i);
    deck.push(i);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
  }
  return deck;
}

export function gridDims(pairCount: number): { cols: number; rows: number } {
  if (pairCount <= 6) return { cols: 3, rows: Math.ceil((pairCount * 2) / 3) };
  if (pairCount <= 8) return { cols: 4, rows: 4 };
  return { cols: 6, rows: Math.ceil((pairCount * 2) / 6) };
}

export function isMatch(a: number, b: number): boolean {
  return a === b;
}

export function scoreForMatch(moves: number, pairs: number): number {
  return Math.max(10, 100 - moves) * pairs;
}

export type LevelId = 'easy' | 'normal' | 'hard' | 'asia';
export const LEVELS: { id: LevelId; pairs: number; label: string }[] = [
  { id: 'easy', pairs: 6, label: 'Easy · 6 pairs' },
  { id: 'normal', pairs: 8, label: 'Normal · 8 pairs' },
  { id: 'hard', pairs: 12, label: 'Hard · 12 pairs' },
  { id: 'asia', pairs: 14, label: 'ASIA · 14 pairs' },
];

export function pairsForLevel(id: LevelId): number {
  return LEVELS.find((l) => l.id === id)?.pairs ?? 8;
}

/** Points for one matched pair, growing with the current streak of correct matches. */
export function matchPoints(streak: number): number {
  return 100 + Math.max(0, Math.min(streak - 1, 5)) * 40;
}

/** Final bonus for finishing quickly: up to 300 points that fade with elapsed seconds. */
export function timeBonus(seconds: number): number {
  return Math.max(0, Math.round(300 - Math.max(0, seconds) * 6));
}
