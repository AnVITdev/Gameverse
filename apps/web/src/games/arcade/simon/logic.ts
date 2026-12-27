export type Color = 0|1|2|3;
export interface SimonState { sequence: Color[]; input: Color[]; level: number; playing: boolean; failed: boolean; over: boolean; seed: number; }
export function newState(seed=1): SimonState { return { sequence: [], input: [], level: 0, playing: false, failed: false, over: false, seed }; }
function rng(seed:number):()=>number{ let s=seed>>>0; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/0x100000000; }; }
export function nextRound(s: SimonState, rngFn:()=>number=rng(s.seed+s.level)): Color {
  const c = Math.floor(rngFn()*4) as Color;
  s.sequence.push(c);
  s.input = [];
  s.level = s.sequence.length;
  s.playing = true;
  s.failed = false;
  return c;
}
export function press(s: SimonState, c: Color): 'ok'|'complete'|'fail' {
  if (s.over || !s.playing) return 'fail';
  s.input.push(c);
  const idx = s.input.length - 1;
  if (s.input[idx] !== s.sequence[idx]) { s.failed = true; s.playing = false; s.over = true; return 'fail'; }
  if (s.input.length === s.sequence.length) { s.playing = false; return 'complete'; }
  return 'ok';
}