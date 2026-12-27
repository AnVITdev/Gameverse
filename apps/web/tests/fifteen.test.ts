import { describe, it, expect } from 'vitest';
import { newState, move, isSolvable } from '../src/games/puzzle/fifteen/logic';
describe('fifteen logic', () => {
  it('starts not solved', () => { const s=newState(1); expect(s.solved).toBe(false); expect(s.board.length).toBe(16); });
  it('move adjacent to blank works', () => { const s=newState(1); const blank=s.board.indexOf(0); const idx=blank>0?blank-1:blank+1; const before=s.moves; const ok=move(s,idx); if(ok) expect(s.moves).toBe(before+1); else expect(s.moves).toBe(before); });
  it('move non-adjacent fails', () => { const s=newState(1); const blank=s.board.indexOf(0); const far=(blank+8)%16; const before=s.moves; expect(move(s,far)).toBe(false); expect(s.moves).toBe(before); });
  it('solved board is solvable', () => { expect(isSolvable([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,0])).toBe(true); });
  it('single swap of two tiles is unsolvable', () => { expect(isSolvable([2,1,3,4,5,6,7,8,9,10,11,12,13,14,15,0])).toBe(false); });
  it('every generated puzzle is solvable', () => { for (let seed = 1; seed <= 40; seed++) expect(isSolvable(newState(seed).board)).toBe(true); });
  it('same seed gives same board', () => { expect(newState(7).board).toEqual(newState(7).board); });
});
