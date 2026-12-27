export interface ReflexState { phase: 'wait' | 'ready' | 'go' | 'result'; startAt: number; reactionMs: number | null; falseStart: boolean; best: number; attempts: number; maxAttempts: number; over: boolean; }
export function newState(maxAttempts = 5): ReflexState { return { phase: 'wait', startAt: 0, reactionMs: null, falseStart: false, best: Infinity, attempts: 0, maxAttempts, over: false }; }
export function startTrial(s: ReflexState, now: number, delayMs: number): void { s.phase = 'ready'; s.startAt = now + delayMs; s.reactionMs = null; s.falseStart = false; }
export function tick(s: ReflexState, now: number): 'go' | null {
  if (s.phase === 'ready' && now >= s.startAt) { s.phase = 'go'; return 'go'; }
  return null;
}
export function react(s: ReflexState, now: number): { ms: number; falseStart: boolean } {
  if (s.phase === 'ready') { s.falseStart = true; s.phase = 'result'; s.attempts++; if (s.attempts >= s.maxAttempts) s.over = true; return { ms: -1, falseStart: true }; }
  if (s.phase === 'go') { const ms = Math.max(0, now - s.startAt); s.reactionMs = ms; s.phase = 'result'; s.attempts++; if (s.best === Infinity || ms < s.best) s.best = ms; if (s.attempts >= s.maxAttempts) s.over = true; return { ms, falseStart: false }; }
  return { ms: -1, falseStart: false };
}