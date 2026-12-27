export interface GuessNumberState { target:number; attempts:number; maxAttempts:number; lastGuess:number|null; hint:'higher'|'lower'|'correct'|null; won:boolean; over:boolean; seed:number; }
export function newState(seed=1, maxAttempts=8): GuessNumberState {
  const r=rng(seed); return { target:1+Math.floor(r()*100), attempts:0, maxAttempts, lastGuess:null, hint:null, won:false, over:false, seed };
}
function rng(seed:number):()=>number{ let s=seed>>>0; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/0x100000000; }; }
export function guess(s:GuessNumberState, n:number): 'higher'|'lower'|'correct' {
  if(s.over) return s.hint ?? 'correct';
  s.attempts++; s.lastGuess=n;
  if(n===s.target){ s.hint='correct'; s.won=true; s.over=true; return 'correct'; }
  if(n<s.target){ s.hint='higher'; } else { s.hint='lower'; }
  if(s.attempts>=s.maxAttempts) s.over=true;
  return s.hint;
}