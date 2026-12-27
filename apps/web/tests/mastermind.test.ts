import { describe, it, expect } from 'vitest';
import { newState, guessCode, evaluate } from '../src/games/puzzle/mastermind/logic';
describe('mastermind logic', () => {
  it('starts fresh', () => { const s=newState(1); expect(s.attempts).toBe(0); expect(s.code.length).toBe(4); expect(s.over).toBe(false); });
  it('correct guess wins', () => { const s=newState(2); guessCode(s,[...s.code]); expect(s.won).toBe(true); expect(s.over).toBe(true); });
  it('evaluate bulls', () => { const fb=evaluate([1,2,3,4],[1,2,3,4]); expect(fb.bulls).toBe(4); expect(fb.cows).toBe(0); });
  it('max attempts ends', () => { const s=newState(3,1); guessCode(s,[0,0,0,0]); expect(s.over).toBe(true); });
});