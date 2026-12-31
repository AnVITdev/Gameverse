export type HangmanDifficulty = 'easy' | 'normal' | 'hard';

const WORDS: { w: string; c: string }[] = [
  { w: 'BANANA', c: 'trái cây' }, { w: 'ORANGE', c: 'trái cây' }, { w: 'APPLE', c: 'trái cây' },
  { w: 'GUITAR', c: 'nhạc cụ' }, { w: 'PIANO', c: 'nhạc cụ' }, { w: 'VIOLIN', c: 'nhạc cụ' },
  { w: 'PLANET', c: 'vũ trụ' }, { w: 'ROCKET', c: 'vũ trụ' }, { w: 'GALAXY', c: 'vũ trụ' },
  { w: 'CASTLE', c: 'kiến trúc' }, { w: 'BRIDGE', c: 'kiến trúc' }, { w: 'TEMPLE', c: 'kiến trúc' },
  { w: 'FOREST', c: 'thiên nhiên' }, { w: 'RIVER', c: 'thiên nhiên' }, { w: 'MOUNTAIN', c: 'thiên nhiên' },
  { w: 'DRAGON', c: 'huyền thoại' }, { w: 'WIZARD', c: 'huyền thoại' }, { w: 'KNIGHT', c: 'huyền thoại' },
  { w: 'COMPUTER', c: 'công nghệ' }, { w: 'KEYBOARD', c: 'công nghệ' }, { w: 'MONITOR', c: 'công nghệ' },
  { w: 'FOOTBALL', c: 'thể thao' }, { w: 'BASKET', c: 'thể thao' }, { w: 'TENNIS', c: 'thể thao' },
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
