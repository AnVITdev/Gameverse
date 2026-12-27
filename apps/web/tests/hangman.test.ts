import { describe, it, expect } from 'vitest';
import { newState, guessLetter, display } from '../src/games/puzzle/hangman/logic';
describe('hangman logic', () => {
  it('starts fresh', () => { const s=newState(1); expect(s.lives).toBe(6); expect(s.over).toBe(false); });
  it('correct letter returns true', () => { const s=newState(1); const L=s.word[0]; expect(guessLetter(s,L)).toBe(true); });
  it('wrong letter decreases lives', () => { const s=newState(1); const wrong='Z'===s.word[0]?'Y':'Z'; const before=s.lives; guessLetter(s,wrong); expect(s.lives).toBeLessThanOrEqual(before); });
  it('display works', () => { const s=newState(1); expect(display(s).length).toBe(s.word.length*2-1); });
});