import { describe, it, expect } from 'vitest';
import { newState, move, checkWinner, perfectMove, aiMove, winLine } from '../src/games/board/tictactoe/logic';
describe('tictactoe logic', () => {
  it('starts empty', () => { const s=newState(); expect(s.board.every(c=>c===null)).toBe(true); expect(s.over).toBe(false); });
  it('move places piece', () => { const s=newState(); expect(move(s,0,'X')).toBe(true); expect(s.board[0]).toBe('X'); });
  it('detects win', () => { const b=['X','X','X',null,null,null,null,null,null] as any; expect(checkWinner(b)).toBe('X'); });
  it('invalid move fails', () => { const s=newState(); move(s,0,'X'); expect(move(s,0,'O')).toBe(false); });
  it('perfect AI takes immediate win', () => { const s=newState(); s.board=['O','O',null,'X','X',null,null,null,null]; s.turn='O'; expect(perfectMove(s)).toBe(2); });
  it('perfect AI blocks opponent win', () => { const s=newState(); s.board=['X','X',null,'O',null,null,null,null,null]; s.turn='O'; expect(perfectMove(s)).toBe(2); });
  it('hard AI takes the center as first reply', () => { const s=newState(); s.board=['X',null,null,null,null,null,null,null,null]; s.turn='O'; expect(perfectMove(s)).toBe(4); });
  it('aiMove easy only picks an empty cell', () => { const s=newState(); s.board=['X',null,null,null,'O',null,null,null,null]; s.turn='O'; const i=aiMove(s,'easy',()=>0.99); expect(s.board[i]).toBe(null); });
  it('winLine returns the winning triple', () => { expect(winLine(['O',null,null,'O',null,null,'O',null,null])).toEqual([0,3,6]); });
});
