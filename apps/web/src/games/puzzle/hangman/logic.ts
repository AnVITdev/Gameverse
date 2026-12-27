const WORDS = ['BANANA','ORANGE','GUITAR','PLANET','ROCKET','CASTLE','FOREST','BRIDGE'];
export interface HangmanState { word:string; guessed:Set<string>; lives:number; maxLives:number; won:boolean; over:boolean; }
export function newState(seed=1): HangmanState {
  const idx = seed % WORDS.length;
  return { word: WORDS[idx], guessed: new Set(), lives: 6, maxLives: 6, won: false, over: false };
}
export function guessLetter(s: HangmanState, letter: string): boolean {
  if (s.over) return false;
  const L = letter.toUpperCase();
  if (s.guessed.has(L)) return false;
  s.guessed.add(L);
  if (!s.word.includes(L)) { s.lives--; if (s.lives <= 0) { s.lives = 0; s.over = true; } return false; }
  // check win
  if ([...s.word].every((c) => s.guessed.has(c))) { s.won = true; s.over = true; }
  return true;
}
export function display(s: HangmanState): string { return [...s.word].map((c) => (s.guessed.has(c) ? c : '_')).join(' '); }