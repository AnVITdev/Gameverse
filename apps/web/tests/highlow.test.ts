import { describe, it, expect } from 'vitest';
import { newState, guess } from '../src/games/arcade/highlow/logic';
describe('highlow logic', () => {
  it('starts fresh', () => { const s=newState(1); expect(s.round).toBe(0); expect(s.score).toBe(0); expect(s.over).toBe(false); });
  it('plays rounds and ends', () => { const s=newState(2,3); for(let i=0;i<3;i++) guess(s,'higher'); expect(s.over).toBe(true); expect(s.round).toBe(3); });
  it('guess returns win boolean', () => { const s=newState(3,1); const r=guess(s,'higher',()=>0.99); expect(typeof r.win).toBe('boolean'); });
});