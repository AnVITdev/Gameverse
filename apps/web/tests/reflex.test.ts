import { describe, it, expect } from 'vitest';
import { newState, startTrial, tick, react } from '../src/games/arcade/reflex/logic';
describe('reflex logic', () => {
  it('starts fresh', () => { const s=newState(); expect(s.phase).toBe('wait'); expect(s.over).toBe(false); });
  it('startTrial ready', () => { const s=newState(); startTrial(s,0,100); expect(s.phase).toBe('ready'); });
  it('tick becomes go', () => { const s=newState(); startTrial(s,0,100); expect(tick(s,200)).toBe('go'); expect(s.phase).toBe('go'); });
  it('react records reaction', () => { const s=newState(); startTrial(s,0,100); tick(s,200); const r=react(s,250); expect(r.falseStart).toBe(false); expect(r.ms).toBe(150); });
  it('false start', () => { const s=newState(); startTrial(s,0,100); const r=react(s,50); expect(r.falseStart).toBe(true); });
});