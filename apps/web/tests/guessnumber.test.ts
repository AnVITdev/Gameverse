import { describe, it, expect } from 'vitest';
import { newState, guess } from '../src/games/puzzle/guessnumber/logic';
describe('guessnumber logic', () => {
  it('starts fresh', () => { const s=newState(1); expect(s.attempts).toBe(0); expect(s.over).toBe(false); });
  it('correct guess wins', () => { const s=newState(2); guess(s,s.target); expect(s.won).toBe(true); expect(s.over).toBe(true); });
  it('wrong guess hints', () => { const s=newState(3); const h=guess(s,1); expect(['higher','lower','correct']).toContain(h); });
});