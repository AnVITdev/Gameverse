import { describe, it, expect } from 'vitest';
import { newState, flip } from '../src/games/arcade/coinflip/logic';

describe('coinflip logic', () => {
  it('starts fresh', () => { const s=newState(1); expect(s.round).toBe(0); expect(s.score).toBe(0); expect(s.over).toBe(false); });
  it('plays rounds and ends', () => { const s=newState(2,3); for(let i=0;i<3;i++) flip(s,'heads'); expect(s.over).toBe(true); expect(s.round).toBe(3); });
  it('flip returns result', () => { const s=newState(3,1); const r=flip(s,'heads',()=>0.1); expect(r.result).toBe('heads'); expect(r.win).toBe(true); });
});