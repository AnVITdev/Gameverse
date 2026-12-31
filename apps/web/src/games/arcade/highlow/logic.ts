export interface HighLowState { round:number; maxRounds:number; score:number; streak:number; current:number; next:number|null; over:boolean; seed:number; }
export function newState(seed=1, maxRounds=10): HighLowState { const r=rng(seed); return { round:0, maxRounds, score:0, streak:0, current:1+Math.floor(r()*13), next:null, over:false, seed }; }
function rng(seed:number):()=>number{ let s=seed>>>0; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/0x100000000; }; }
export function guess(s:HighLowState, choice:'higher'|'lower', rngFn:()=>number=rng(s.seed+s.round+1)): {current:number; next:number; win:boolean} {
  if(s.over) return {current:s.current,next:s.current,win:false};
  const next=1+Math.floor(rngFn()*13);
  const win = (choice==='higher' && next>s.current) || (choice==='lower' && next<s.current) || next===s.current;
  if(win){ s.score += 1 + Math.floor(s.streak/2); s.streak++; } else { s.streak=0; }
  s.next=next; s.current=next; s.round++; if(s.round>=s.maxRounds) s.over=true;
  return {current:s.current,next,win};
}