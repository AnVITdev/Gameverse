export type ReflexDifficulty = 'easy' | 'normal' | 'hard';

export interface ReflexState {
  phase: 'wait' | 'ready' | 'go' | 'result';
  startAt: number;
  reactionMs: number | null;
  falseStart: boolean;
  best: number;
  attempts: number;
  maxAttempts: number;
  over: boolean;
  difficulty: ReflexDifficulty;
  streak: number;
  maxStreak: number;
  history: number[];
  falseStarts: number;
}

const DELAY: Record<ReflexDifficulty, [number, number]> = {
  easy: [1600, 3200],
  normal: [1100, 3000],
  hard: [700, 2000],
};

export function delayRange(d: ReflexDifficulty): [number, number] {
  return DELAY[d];
}

export function newState(maxAttempts = 5, difficulty: ReflexDifficulty = 'normal'): ReflexState {
  return {
    phase: 'wait', startAt: 0, reactionMs: null, falseStart: false,
    best: Infinity, attempts: 0, maxAttempts, over: false,
    difficulty, streak: 0, maxStreak: 0, history: [], falseStarts: 0,
  };
}

export function startTrial(s: ReflexState, now: number, delayMs: number): void {
  s.phase = 'ready';
  s.startAt = now + delayMs;
  s.reactionMs = null;
  s.falseStart = false;
}

export function tick(s: ReflexState, now: number): 'go' | null {
  if (s.phase === 'ready' && now >= s.startAt) { s.phase = 'go'; return 'go'; }
  return null;
}

export function react(s: ReflexState, now: number): { ms: number; falseStart: boolean } {
  if (s.phase === 'ready') {
    s.falseStart = true; s.phase = 'result'; s.attempts++; s.falseStarts++;
    s.streak = 0;
    if (s.attempts >= s.maxAttempts) s.over = true;
    return { ms: -1, falseStart: true };
  }
  if (s.phase === 'go') {
    const ms = Math.max(0, now - s.startAt);
    s.reactionMs = ms; s.phase = 'result'; s.attempts++;
    s.history.push(ms);
    if (s.best === Infinity || ms < s.best) s.best = ms;
    s.streak++; if (s.streak > s.maxStreak) s.maxStreak = s.streak;
    if (s.attempts >= s.maxAttempts) s.over = true;
    return { ms, falseStart: false };
  }
  return { ms: -1, falseStart: false };
}