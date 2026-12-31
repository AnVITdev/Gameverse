export type HangmanDifficulty = 'easy' | 'normal' | 'hard';

const WORDS: { w: string; c: string }[] = [
  { w: 'BANANA', c: 'fruit' }, { w: 'ORANGE', c: 'fruit' }, { w: 'APPLE', c: 'fruit' },
  { w: 'GUITAR', c: 'instruments' }, { w: 'PIANO', c: 'instruments' }, { w: 'VIOLIN', c: 'instruments' },
  { w: 'PLANET', c: 'space' }, { w: 'ROCKET', c: 'space' }, { w: 'GALAXY', c: 'space' },
  { w: 'CASTLE', c: 'architecture' }, { w: 'BRIDGE', c: 'architecture' }, { w: 'TEMPLE', c: 'architecture' },
  { w: 'FOREST', c: 'nature' }, { w: 'RIVER', c: 'nature' }, { w: 'MOUNTAIN', c: 'nature' },
  { w: 'DRAGON', c: 'legendary' }, { w: 'WIZARD', c: 'legendary' }, { w: 'KNIGHT', c: 'legendary' },
  { w: 'COMPUTER', c: 'technology' }, { w: 'KEYBOARD', c: 'technology' }, { w: 'MONITOR', c: 'technology' },
  { w: 'FOOTBALL', c: 'sports' }, { w: 'BASKET', c: 'sports' }, { w: 'TENNIS', c: 'sports' },
];

const LIVES: Record<HangmanDifficulty, number> = { easy: 8, normal: 6, hard: 4 };

export interface HangmanState {
  word: string;
  category: string;
  guessed: Set<string>;
  lives: number;
  maxLives: number;
  won: boolean;
  over: boolean;
  difficulty: HangmanDifficulty;
  wrongLetters: string[];
}

export function newState(seed = 1, difficulty: HangmanDifficulty = 'normal'): HangmanState {
  const idx = Math.abs(seed) % WORDS.length;
  const w = WORDS[idx];
  return { word: w.w, category: w.c, guessed: new Set(), lives: LIVES[difficulty], maxLives: LIVES[difficulty], won: false, over: false, difficulty, wrongLetters: [] };
}

export function guessLetter(s: HangmanState, letter: string): boolean {
  if (s.over) return false;
  const L = letter.toUpperCase();
  if (s.guessed.has(L)) return false;
  s.guessed.add(L);
  if (!s.word.includes(L)) {
    s.lives--; s.wrongLetters.push(L);
    if (s.lives <= 0) { s.lives = 0; s.over = true; }
    return false;
  }
  if ([...s.word].every((c) => s.guessed.has(c))) { s.won = true; s.over = true; }
  return true;
}

export function display(s: HangmanState): string {
  return [...s.word].map((c) => (s.guessed.has(c) ? c : '_')).join(' ');
}
