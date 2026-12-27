import { describe, it, expect } from 'vitest';
import { newState, nextRound, press } from '../src/games/arcade/simon/logic';
describe('simon logic', () => {
  it('starts fresh', () => { const s=newState(1); expect(s.level).toBe(0); expect(s.over).toBe(false); });
  it('nextRound adds sequence', () => { const s=newState(1); nextRound(s); expect(s.sequence.length).toBe(1); expect(s.level).toBe(1); });
  it('correct press complete', () => { const s=newState(1); nextRound(s,()=>0); const c=s.sequence[0]; expect(press(s,c)).toBe('complete'); });
  it('wrong press fail', () => { const s=newState(1); nextRound(s,()=>0); const c=s.sequence[0]; const wrong=((c+1)%4) as 0|1|2|3; expect(press(s,wrong)).toBe('fail'); expect(s.over).toBe(true); });
});