// meta.ts — Captain profile (permanently saved on device):
// sailing days, daily journeys, weekly challenges, achievements, collections and Fame levels.
// All pure functions, not dependent on DOM to test with vitest.
import { HS, dateKey, gameScore } from './logic';

export const PROFILE_VERSION = 1;

// ---------- Data type ----------
export interface PendingBonus { gold: number; wood: number; food: number }

export const SYNC_KEYS = ['shipsSunk', 'fishCaught', 'treasures', 'questsDone', 'goldEarned', 'tradeRevenue', 'discovered', 'relics', 'playT'] as const;
export type SyncKey = typeof SYNC_KEYS[number];
export type WeeklyMetric = 'shipsSunk' | 'fishCaught' | 'treasures' | 'discovered' | 'goldEarned' | 'questsDone' | 'relics';

export interface RunSyncState {
  id: number;
  seed: number;
  finished: boolean;
  reported: Record<SyncKey, number>;
}

export interface ProfileStats {
  runs: number; wins: number; deaths: number; bestScore: number;
  shipsSunk: number; fishCaught: number; treasures: number; questsDone: number; relicFind: number;
  goldEarned: number; tradeRevenue: number; playSec: number;
  winsByDiff: Record<string, number>;
}

export interface WeeklyState { key: string; prog: Record<string, number>; claimed: string[] }

export interface HaiProfile {
  v: number;
  xp: number;
  streak: number;
  bestStreak: number;
  shields: number;/// Chain Shield: protects the chain when it misses exactly 1 day (maximum MAX_SHIELDS)
  lastDay: string;
  daysPlayed: string[];
  dailyDone: string;
  totalDaily: number;
  stats: ProfileStats;
  fish: string[];
  relics: string[];
  islands: string[];
  features: string[];
  achievements: Record<string, number>;
  weekly: WeeklyState;
  pending: PendingBonus;
  run: RunSyncState;
  runSeq: number;
  created: string;
}

export function emptyReported(): Record<SyncKey, number> {
  const r = {} as Record<SyncKey, number>;
  for (const k of SYNC_KEYS) r[k] = 0;
  return r;
}

export function defaultProfile(today: string = dateKey()): HaiProfile {
  return {
    v: PROFILE_VERSION, xp: 0, streak: 0, bestStreak: 0, shields: 0, lastDay: '', daysPlayed: [],
    dailyDone: '', totalDaily: 0,
    stats: {
      runs: 0, wins: 0, deaths: 0, bestScore: 0, shipsSunk: 0, fishCaught: 0, treasures: 0, questsDone: 0,
      relicFind: 0, goldEarned: 0, tradeRevenue: 0, playSec: 0, winsByDiff: {},
    },
    fish: [], relics: [], islands: [], features: [], achievements: {},
    weekly: { key: '', prog: {}, claimed: [] },
    pending: { gold: 0, wood: 0, food: 0 },
    run: { id: 0, seed: 0, finished: false, reported: emptyReported() },
    runSeq: 0, created: today,
  };
}

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const pos = (v: unknown, d = 0): number => Math.max(0, num(v, d));
const strArr = (v: unknown): string[] => (Array.isArray(v) ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string'))) : []);

/** Normalize profile data read from localStorage (prevent corruption/missing fields). */ 
export function normalizeProfile(raw: unknown, today: string = dateKey()): HaiProfile {
  const base = defaultProfile(today);
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Partial<HaiProfile> & Record<string, unknown>;
  const r: HaiProfile = {
    ...base,
    v: PROFILE_VERSION,
    xp: pos(o.xp),
    streak: Math.floor(pos(o.streak)),
    bestStreak: Math.floor(pos(o.bestStreak)),
    shields: Math.min(MAX_SHIELDS, Math.floor(pos(o.shields))),
    lastDay: typeof o.lastDay === 'string' ? o.lastDay : '',
    daysPlayed: strArr(o.daysPlayed).slice(-90),
    dailyDone: typeof o.dailyDone === 'string' ? o.dailyDone : '',
    totalDaily: Math.floor(pos(o.totalDaily)),
    fish: strArr(o.fish), relics: strArr(o.relics), islands: strArr(o.islands), features: strArr(o.features),
    runSeq: Math.floor(pos(o.runSeq)),
    created: typeof o.created === 'string' && o.created ? o.created : today,
  };
  const st = (o.stats && typeof o.stats === 'object' ? o.stats : {}) as Partial<ProfileStats>;
  r.stats = {
    runs: Math.floor(pos(st.runs)), wins: Math.floor(pos(st.wins)), deaths: Math.floor(pos(st.deaths)),
    bestScore: pos(st.bestScore), shipsSunk: Math.floor(pos(st.shipsSunk)), fishCaught: Math.floor(pos(st.fishCaught)),
    treasures: Math.floor(pos(st.treasures)), questsDone: Math.floor(pos(st.questsDone)), relicFind: Math.floor(pos(st.relicFind)),
    goldEarned: Math.floor(pos(st.goldEarned)), tradeRevenue: Math.floor(pos(st.tradeRevenue)), playSec: pos(st.playSec),
    winsByDiff: {},
  };
  if (st.winsByDiff && typeof st.winsByDiff === 'object') {
    for (const k of Object.keys(st.winsByDiff)) r.stats.winsByDiff[k] = Math.floor(pos((st.winsByDiff as Record<string, unknown>)[k]));
  }
  if (o.achievements && typeof o.achievements === 'object') {
    for (const k of Object.keys(o.achievements)) {
      const v = (o.achievements as Record<string, unknown>)[k];
      if (v) r.achievements[k] = num(v, 1) || 1;
    }
  }
  const w = (o.weekly && typeof o.weekly === 'object' ? o.weekly : {}) as Partial<WeeklyState>;
  r.weekly = {
    key: typeof w.key === 'string' ? w.key : '',
    prog: {},
    claimed: strArr(w.claimed),
  };
  if (w.prog && typeof w.prog === 'object') for (const k of Object.keys(w.prog)) r.weekly.prog[k] = pos((w.prog as Record<string, unknown>)[k]);
  const pe = (o.pending && typeof o.pending === 'object' ? o.pending : {}) as Partial<PendingBonus>;
  r.pending = { gold: Math.floor(pos(pe.gold)), wood: Math.floor(pos(pe.wood)), food: Math.floor(pos(pe.food)) };
  const rn = (o.run && typeof o.run === 'object' ? o.run : {}) as Partial<RunSyncState>;
  r.run = { id: num(rn.id), seed: num(rn.seed), finished: !!rn.finished, reported: emptyReported() };
  if (rn.reported && typeof rn.reported === 'object') {
    for (const k of SYNC_KEYS) r.run.reported[k] = Math.max(0, num((rn.reported as Record<string, unknown>)[k]));
  }
  if (r.streak > r.bestStreak) r.bestStreak = r.streak;
  return r;
}

// ---------- Fame level (meta level) ----------
export interface ProfileRank { xp: number; name: string; icon: string; perk: string; bonus: PendingBonus }
export const PROFILE_RANKS: ProfileRank[] = [
  { xp: 0, name: 'Rookie', icon: '⚓', perk: 'No perks yet — set sail to earn Reputation', bonus: { gold: 0, wood: 0, food: 0 } },
  { xp: 150, name: 'Sailor', icon: '🧭', perk: '+20 starting gold per voyage', bonus: { gold: 20, wood: 0, food: 0 } },
  { xp: 400, name: 'Navigator', icon: '🗺️', perk: '+20 gold, +2 starting wood per voyage', bonus: { gold: 20, wood: 2, food: 0 } },
  { xp: 800, name: 'First Mate', icon: '⚔️', perk: '+40 gold, +2 wood, +1 starting food', bonus: { gold: 40, wood: 2, food: 1 } },
  { xp: 1400, name: 'Captain', icon: '👑', perk: '+60 gold, +3 wood, +1 starting food', bonus: { gold: 60, wood: 3, food: 1 } },
  { xp: 2200, name: 'Legend', icon: '🏆', perk: '+90 gold, +4 wood, +2 starting food', bonus: { gold: 90, wood: 4, food: 2 } },
];

export interface RankInfo {
  idx: number; def: ProfileRank; xp: number;
  next: ProfileRank | null; curInRank: number; needInRank: number; pct: number;
}
export function rankOf(p: HaiProfile): RankInfo {
  let idx = 0;
  for (let i = 0; i < PROFILE_RANKS.length; i++) if (p.xp >= PROFILE_RANKS[i].xp) idx = i;
  const def = PROFILE_RANKS[idx];
  const next = PROFILE_RANKS[idx + 1] ?? null;
  const curInRank = p.xp - def.xp;
  const needInRank = next ? next.xp - def.xp : 0;
  const pct = next ? Math.max(0, Math.min(1, curInRank / needInRank)) : 1;
  return { idx, def, xp: p.xp, next, curInRank, needInRank, pct };
}

// ---------- Achievements (long-term goals, cumulative forever) ----------
export type AchTier = 'bronze' | 'silver' | 'gold';
export interface AchievementDef {
  id: string; icon: string; name: string; desc: string; tier: AchTier;
  need: number; xp: number; gold: number;
  cur: (p: HaiProfile) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-run', icon: '🛶', name: 'First Voyage', desc: 'Complete your first voyage', tier: 'bronze', need: 1, xp: 40, gold: 0, cur: (p) => p.stats.runs },
  { id: 'discover-5', icon: '🏝️', name: 'Explorer', desc: 'Explore 5 different islands', tier: 'bronze', need: 5, xp: 60, gold: 0, cur: (p) => p.islands.length },
  { id: 'discover-12', icon: '🗺️', name: 'Complete Map', desc: 'Explore all 12 islands', tier: 'gold', need: 12, xp: 140, gold: 60, cur: (p) => p.islands.length },
  { id: 'relic-1', icon: '🏺', name: 'First Relic', desc: 'Collect 1 legendary relic', tier: 'bronze', need: 1, xp: 50, gold: 0, cur: (p) => p.relics.length },
  { id: 'relic-6', icon: '👑', name: 'Relic Collection', desc: 'Own all 6 relics across voyages', tier: 'gold', need: 6, xp: 160, gold: 80, cur: (p) => p.relics.length },
  { id: 'fish-5', icon: '🎣', name: 'Skilled Angler', desc: 'Catch 5 different fish species', tier: 'bronze', need: 5, xp: 70, gold: 0, cur: (p) => p.fish.length },
  { id: 'fish-12', icon: '🐉', name: 'Fishing Master', desc: 'Catch all 12 fish species in the voyage', tier: 'gold', need: 12, xp: 180, gold: 80, cur: (p) => p.fish.length },
  { id: 'sunk-10', icon: '⚔️', name: 'Apprentice Pirate', desc: 'Sink 10 enemy ships', tier: 'bronze', need: 10, xp: 60, gold: 0, cur: (p) => p.stats.shipsSunk },
  { id: 'sunk-50', icon: '💀', name: 'Ocean Slayer', desc: 'Sink 50 enemy ships', tier: 'silver', need: 50, xp: 140, gold: 60, cur: (p) => p.stats.shipsSunk },
  { id: 'treasure-4', icon: '⛏️', name: 'Treasure Hunter', desc: 'Dig up 4 hidden treasures', tier: 'bronze', need: 4, xp: 70, gold: 0, cur: (p) => p.stats.treasures },
  { id: 'rich-3000', icon: '💰', name: 'Wealthy Merchant', desc: 'Earn 3,000 gold in total', tier: 'silver', need: 3000, xp: 90, gold: 0, cur: (p) => p.stats.goldEarned },
  { id: 'quests-12', icon: '📜', name: 'Achiever', desc: 'Complete 12 quests of any type', tier: 'bronze', need: 12, xp: 80, gold: 0, cur: (p) => p.stats.questsDone },
  { id: 'win-1', icon: '🏆', name: 'First Legend', desc: 'Defeat the Kraken for the first time', tier: 'silver', need: 1, xp: 120, gold: 80, cur: (p) => p.stats.wins },
  { id: 'win-hard', icon: '🔥', name: 'Unbeatable', desc: 'Win on Legend difficulty', tier: 'gold', need: 1, xp: 160, gold: 100, cur: (p) => p.stats.winsByDiff.hard ?? 0 },
  { id: 'daily-1', icon: '📅', name: 'Day One', desc: 'Complete 1 Daily Voyage', tier: 'bronze', need: 1, xp: 40, gold: 0, cur: (p) => p.totalDaily },
  { id: 'daily-5', icon: '🧭', name: 'Voyage Navigator', desc: 'Complete 5 Daily Voyages', tier: 'silver', need: 5, xp: 100, gold: 0, cur: (p) => p.totalDaily },
  { id: 'streak-3', icon: '🔥', name: 'Burning Passion', desc: 'Set sail 3 days in a row', tier: 'bronze', need: 3, xp: 70, gold: 0, cur: (p) => p.bestStreak },
  { id: 'streak-7', icon: '🗓️', name: 'Golden Week', desc: 'Set sail 7 days in a row', tier: 'gold', need: 7, xp: 160, gold: 100, cur: (p) => p.bestStreak },
  { id: 'days-7', icon: '🌊', name: 'Week at Sea', desc: 'Set sail on 7 different days', tier: 'silver', need: 7, xp: 140, gold: 80, cur: (p) => p.daysPlayed.length },
  { id: 'codex-50', icon: '📚', name: 'Scholar', desc: 'Unlock 50 Encyclopedia features', tier: 'silver', need: 50, xp: 80, gold: 0, cur: (p) => p.features.length },
  { id: 'codex-100', icon: '🧠', name: 'Encyclopedia Complete', desc: 'Unlock all 100 features', tier: 'gold', need: 100, xp: 200, gold: 100, cur: (p) => p.features.length },
];
export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;

export function achievementProgress(a: AchievementDef, p: HaiProfile): { cur: number; need: number; done: boolean; pct: number } {
  const raw = a.cur(p);
  const cur = Math.min(a.need, raw);
  return { cur, need: a.need, done: !!p.achievements[a.id], pct: Math.max(0, Math.min(1, raw / a.need)) };
}

/** Scan all achievements: unlock new ones, add Fame + gifts to departure fund. */ 
export function checkAchievements(p: HaiProfile, nowTs: number = Date.now()): AchievementDef[] {
  const out: AchievementDef[] = [];
  for (const a of ACHIEVEMENTS) {
    if (p.achievements[a.id]) continue;
    if (a.cur(p) >= a.need) {
      p.achievements[a.id] = nowTs;
      p.xp += a.xp;
      if (a.gold > 0) p.pending.gold += a.gold;
      out.push(a);
    }
  }
  return out;
}

// ---------- A series of days at sea ----------
export interface StreakReward { day: number; gold: number; wood: number; food: number; xp: number; label: string }
export const STREAK_REWARDS: StreakReward[] = [
  { day: 1, gold: 20, wood: 0, food: 0, xp: 10, label: '+20 🪙' },
  { day: 2, gold: 30, wood: 0, food: 0, xp: 15, label: '+30 🪙' },
  { day: 3, gold: 25, wood: 2, food: 0, xp: 20, label: '+25 🪙 +2 🪵' },
  { day: 4, gold: 40, wood: 0, food: 0, xp: 25, label: '+40 🪙' },
  { day: 5, gold: 35, wood: 3, food: 0, xp: 30, label: '+35 🪙 +3 🪵' },
  { day: 6, gold: 50, wood: 0, food: 1, xp: 40, label: '+50 🪙 +1 🍞' },
  { day: 7, gold: 90, wood: 3, food: 1, xp: 70, label: '+90 🪙 +3 🪵 +1 🍞' },
];

export function prevDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y || 2000, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return dateKey(dt);
}

export function streakRewardFor(streak: number): StreakReward {
  const i = ((Math.max(1, streak) - 1) % STREAK_REWARDS.length + STREAK_REWARDS.length) % STREAK_REWARDS.length;
  return STREAK_REWARDS[i];
}

/** Chain Shield: maximum 2; Each 7-day streak (7, 14, 21...) gives 1 additional shield if not full. */ 
export const MAX_SHIELDS = 2;
export const SHIELD_MILESTONE = 7;

export interface ComebackGift { days: number; gold: number; wood: number; food: number; xp: number }
export interface DayTouchResult {
  isNew: boolean; streak: number; tierIdx: number; reward: StreakReward | null;
  unlocked: AchievementDef[]; rankUp: boolean; comeback: ComebackGift | null;
  /** Missed exactly 1 day but used 1 Chain Shield to keep the chain instead of resetting it to 1. */ 
  shieldUsed: boolean;
  /** Reach the 7-day chain mark and receive 1 additional Chain Shield. */ 
  shieldEarned: boolean;
}

/** Number of calendar days between two date courses YYYY-MM-DD (b - a). */ 
export function daysBetweenKeys(a: string, b: string): number {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  const da = new Date(pa[0] || 2000, (pa[1] || 1) - 1, pa[2] || 1).getTime();
  const db = new Date(pb[0] || 2000, (pb[1] || 1) - 1, pb[2] || 1).getTime();
  return Math.round((db - da) / 86400000);
}

/** Record play date: extend/reset chain, give chain gift to departure fund.
 * If the player takes a break of 2 days or more (e.g. returns after 1 week), receive an additional Return Gift
 * rely on old streaks/records so you don’t get too "penalized" for missing a few days. */ 
export function touchDay(p: HaiProfile, today: string, nowTs: number = Date.now()): DayTouchResult {
  if (p.lastDay === today) {
    return { isNew: false, streak: p.streak, tierIdx: Math.max(0, (p.streak - 1) % 7), reward: null, unlocked: [], rankUp: false, comeback: null, shieldUsed: false, shieldEarned: false };
  }
  const r0 = rankOf(p).idx;
  const prevStreak = p.streak;
  const consecutive = p.lastDay !== '' && p.lastDay === prevDateKey(today);
  const gapDays = p.lastDay !== '' ? daysBetweenKeys(p.lastDay, today) : 0;
  // Chain Shield: missed exactly 1 day (didn’t play yesterday, lastDay was 2 days ago today) but still has the shield → keeps the chain.
  let shieldUsed = false;
  if (!consecutive && gapDays === 2 && p.shields > 0 && p.streak > 0) {
    p.shields--;
    shieldUsed = true;
    p.streak = prevStreak + 1;
  } else {
    p.streak = consecutive ? prevStreak + 1 : 1;
  }
  p.lastDay = today;
  if (p.streak > p.bestStreak) p.bestStreak = p.streak;
  if (!p.daysPlayed.includes(today)) {
    p.daysPlayed.push(today);
    p.daysPlayed.sort();
    if (p.daysPlayed.length > 90) p.daysPlayed = p.daysPlayed.slice(-90);
  }
  const reward = streakRewardFor(p.streak);
  p.pending.gold += reward.gold;
  p.pending.wood += reward.wood;
  p.pending.food += reward.food;
  p.xp += reward.xp;
  // The 7-day mark grants 1 Chain Shield (maximum 2) — a long-term reward for a whole week’s habit.
  let shieldEarned = false;
  if (p.streak % SHIELD_MILESTONE === 0 && p.shields < MAX_SHIELDS) {
    p.shields++;
    shieldEarned = true;
  }
  let comeback: ComebackGift | null = null;
  if (!consecutive && !shieldUsed && gapDays >= 2) {
    // Return gift: the more previous (chain/record) you have, the more generous it is, up to 80 gold
    const gold = 25 + Math.min(55, Math.max(prevStreak, Math.floor(p.bestStreak / 2)) * 5);
    const wood = 1;
    const food = gapDays >= 7 ? 2 : 1;
    const xp = 20;
    p.pending.gold += gold;
    p.pending.wood += wood;
    p.pending.food += food;
    p.xp += xp;
    comeback = { days: gapDays, gold, wood, food, xp };
  }
  const unlocked = checkAchievements(p, nowTs);
  return {
    isNew: true, streak: p.streak, tierIdx: (p.streak - 1) % 7, reward, unlocked,
    rankUp: rankOf(p).idx > r0, comeback, shieldUsed, shieldEarned,
  };
}

// ---------- Daily itinerary ----------
export type GoalMetric = 'discover' | 'fish' | 'sink' | 'treasure' | 'relic' | 'trade' | 'gold' | 'quest';
export interface DailyGoalDef { metric: GoalMetric; need: number; icon: string; short: string; label: string }

function goal(metric: GoalMetric, need: number): DailyGoalDef {
  switch (metric) {
    case 'discover': return { metric, need, icon: '🏝️', short: `Explore ${need} islands`, label: `Explore ${need} new islands` };
    case 'fish': return { metric, need, icon: '🎣', short: `Catch ${need} fish`, label: `Catch ${need} fish` };
    case 'sink': return { metric, need, icon: '⚔️', short: `Defeat ${need} ships`, label: `Sink ${need} enemy ships` };
    case 'treasure': return { metric, need, icon: '⛏️', short: `Treasure ×${need}`, label: `Dig ${need} hidden treasures` };
    case 'relic': return { metric, need, icon: '🏺', short: `Relics ×${need}`, label: `Collect ${need} legendary relics` };
    case 'trade': return { metric, need, icon: '📦', short: `Trade profit ${need}🪙`, label: `Earn ${need} gold in trade profit` };
    case 'gold': return { metric, need, icon: '🪙', short: `Earn ${need}🪙`, label: `Earn ${need} gold this voyage` };
    case 'quest': return { metric, need, icon: '📜', short: `Quests ×${need}`, label: `Completed ${need} quests` };
  }
}

const DAILY_TEMPLATES: [DailyGoalDef, DailyGoalDef, DailyGoalDef][] = [
  [goal('discover', 2), goal('sink', 2), goal('fish', 2)],
  [goal('discover', 2), goal('treasure', 1), goal('gold', 220)],
  [goal('sink', 3), goal('fish', 2), goal('trade', 120)],
  [goal('discover', 3), goal('quest', 1), goal('sink', 2)],
  [goal('fish', 3), goal('treasure', 1), goal('gold', 250)],
  [goal('sink', 2), goal('trade', 140), goal('quest', 1)],
  [goal('discover', 2), goal('fish', 2), goal('quest', 1)],
  [goal('relic', 1), goal('sink', 2), goal('trade', 120)],
  [goal('discover', 3), goal('sink', 2), goal('gold', 260)],
  [goal('relic', 1), goal('fish', 2), goal('gold', 220)],
];

function hashNum(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DailySet { key: string; goals: DailyGoalDef[] }
/** 3 goals of the Daily Journey — fixed by day, fair for all players. */ 
export function dailyGoals(key: string): DailySet {
  const tpl = DAILY_TEMPLATES[hashNum(key + '#daily') % DAILY_TEMPLATES.length];
  return { key, goals: tpl.map((g) => ({ ...g })) };
}

export function goalCur(s: HS, metric: GoalMetric): number {
  switch (metric) {
    case 'discover': return s.counters.discovered;
    case 'fish': return s.counters.fishCaught;
    case 'sink': return s.counters.shipsSunk;
    case 'treasure': return s.counters.treasures;
    case 'relic': return s.relics.length;
    case 'trade': return Math.max(0, s.counters.tradeRevenue - s.counters.tradeSpent);
    case 'gold': return s.counters.goldEarned;
    case 'quest': return s.counters.questsDone;
  }
}

export interface DailyGoalView { def: DailyGoalDef; cur: number; done: boolean }
export interface DailyView { key: string; items: DailyGoalView[]; doneCount: number; allDone: boolean; xp: number; gold: number }

export function dailyProgress(s: HS, key: string, streak = 0): DailyView {
  const items = dailyGoals(key).goals.map((def) => {
    const cur = Math.min(def.need, Math.max(0, goalCur(s, def.metric)));
    return { def, cur, done: cur >= def.need };
  });
  const doneCount = items.filter((i) => i.done).length;
  return {
    key, items, doneCount, allDone: doneCount >= items.length,
    xp: dailyRewardXp(streak), gold: dailyRewardGold(streak),
  };
}

export function dailyAllDone(s: HS, key: string): boolean {
  return dailyGoals(key).goals.every((g) => goalCur(s, g.metric) >= g.need);
}

export function dailyRewardXp(streak: number): number { return 70 + Math.min(60, Math.max(0, streak) * 8); }
export function dailyRewardGold(streak: number): number { return 40 + Math.min(50, Math.max(0, streak) * 5); }

export interface DailyCompleteResult { first: boolean; xp: number; gold: number; unlocked: AchievementDef[]; rankUp: boolean }

/** Complete the Daily Journey (only counted once/day): Fame reward + departure gift. */ 
export function completeDaily(p: HaiProfile, key: string, nowTs: number = Date.now()): DailyCompleteResult {
  if (!key) return { first: false, xp: 0, gold: 0, unlocked: [], rankUp: false };
  if (p.dailyDone === key) return { first: false, xp: 0, gold: 0, unlocked: [], rankUp: false };
  // Only itineraries with dates newer than or equal to the most recent completed date are accepted
  if (p.dailyDone && key < p.dailyDone) return { first: false, xp: 0, gold: 0, unlocked: [], rankUp: false };
  const r0 = rankOf(p).idx;
  p.dailyDone = key;
  p.totalDaily++;
  const xp = dailyRewardXp(p.streak);
  const gold = dailyRewardGold(p.streak);
  p.xp += xp;
  p.pending.gold += gold;
  const unlocked = checkAchievements(p, nowTs);
  return { first: true, xp, gold, unlocked, rankUp: rankOf(p).idx > r0 };
}

// ---------- Weekly challenge (7 day rhythm) ----------
export interface WeeklyDef {
  id: string; icon: string; name: string; desc: string; metric: WeeklyMetric;
  need: number; xp: number; gold: number;
}
export const WEEKLY_DEFS: WeeklyDef[] = [
  { id: 'w-sink', icon: '⚔️', name: 'Clear the Seas', desc: 'Sink 18 enemy ships', metric: 'shipsSunk', need: 18, xp: 150, gold: 80 },
  { id: 'w-fish', icon: '🎣', name: 'Bountiful Catch', desc: 'Catch 12 fish', metric: 'fishCaught', need: 12, xp: 150, gold: 80 },
  { id: 'w-treasure', icon: '⛏️', name: 'Lost Treasure', desc: 'Open 4 treasures', metric: 'treasures', need: 4, xp: 150, gold: 70 },
  { id: 'w-discover', icon: '🏝️', name: 'Around the Archipelago', desc: 'Explore 10 islands', metric: 'discovered', need: 10, xp: 140, gold: 70 },
  { id: 'w-gold', icon: '💰', name: 'Hold Full of Gold', desc: 'Earn 1,500 gold', metric: 'goldEarned', need: 1500, xp: 160, gold: 90 },
  { id: 'w-quest', icon: '📜', name: 'Right-Hand Crew', desc: 'Complete 12 quests', metric: 'questsDone', need: 12, xp: 150, gold: 80 },
  { id: 'w-relic', icon: '🏺', name: 'Relic Hunt', desc: 'Collect 2 relics', metric: 'relics', need: 2, xp: 150, gold: 90 },
];

/** Monday of the week containing the date `today` (YYYY-MM-DD). */ 
export function weekKeyOf(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(y || 2000, (m || 1) - 1, d || 1);
  const dow = (dt.getDay() + 6) % 7;/// 0 = Monday
  dt.setDate(dt.getDate() - dow);
  return dateKey(dt);
}

/** 3 weekly challenges are selected weekly. */ 
export function weeklySet(weekKey: string): WeeklyDef[] {
  const pool = WEEKLY_DEFS.slice();
  const out: WeeklyDef[] = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const idx = hashNum(`${weekKey}#week#${i}`) % pool.length;
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export function ensureWeekly(p: HaiProfile, today: string): void {
  const key = weekKeyOf(today);
  if (p.weekly.key !== key) p.weekly = { key, prog: {}, claimed: [] };
}

export interface WeeklyItem { def: WeeklyDef; cur: number; done: boolean; claimed: boolean }
export interface WeeklyView { key: string; daysLeft: number; items: WeeklyItem[]; claimable: number }

export function weeklyView(p: HaiProfile, today: string): WeeklyView {
  ensureWeekly(p, today);
  const key = p.weekly.key;
  const items = weeklySet(key).map((def) => {
    const cur = Math.min(def.need, Math.max(0, p.weekly.prog[def.id] ?? 0));
    return { def, cur, done: cur >= def.need, claimed: p.weekly.claimed.includes(def.id) };
  });
  const [y, m, d] = today.split('-').map(Number);
  const dow = (new Date(y || 2000, (m || 1) - 1, d || 1).getDay() + 6) % 7;
  return { key, daysLeft: 7 - dow, items, claimable: items.filter((i) => i.done && !i.claimed).length };
}

export interface WeeklyClaimResult { def: WeeklyDef; xp: number; gold: number; unlocked: AchievementDef[]; rankUp: boolean }

export function claimWeekly(p: HaiProfile, idx: number, today: string, nowTs: number = Date.now()): WeeklyClaimResult | null {
  weeklyView(p, today);
  const def = weeklySet(p.weekly.key)[idx];
  if (!def) return null;
  const cur = p.weekly.prog[def.id] ?? 0;
  if (cur < def.need || p.weekly.claimed.includes(def.id)) return null;
  const r0 = rankOf(p).idx;
  p.weekly.claimed.push(def.id);
  p.xp += def.xp;
  p.pending.gold += def.gold;
  const unlocked = checkAchievements(p, nowTs);
  return { def, xp: def.xp, gold: def.gold, unlocked, rankUp: rankOf(p).idx > r0 };
}

// ---------- Sync trip progress to profile ----------
export interface SyncDelta {
  shipsSunk: number; fishCaught: number; treasures: number; questsDone: number;
  goldEarned: number; tradeRevenue: number; discovered: number; relics: number; playT: number;
}
export interface SyncResult { unlocked: AchievementDef[]; delta: SyncDelta; rankUp: boolean }

function zeroDelta(): SyncDelta {
  return { shipsSunk: 0, fishCaught: 0, treasures: 0, questsDone: 0, goldEarned: 0, tradeRevenue: 0, discovered: 0, relics: 0, playT: 0 };
}

function curSync(s: HS): Record<SyncKey, number> {
  return {
    shipsSunk: s.counters.shipsSunk, fishCaught: s.counters.fishCaught, treasures: s.counters.treasures,
    questsDone: s.counters.questsDone, goldEarned: s.counters.goldEarned, tradeRevenue: s.counters.tradeRevenue,
    discovered: s.counters.discovered, relics: s.relics.length, playT: s.t,
  };
}

/** Start a new trip: mark the count to avoid overlapping. */ 
export function beginRun(p: HaiProfile, s: HS): void {
  const id = s.runId ?? 0;
  p.run = { id, seed: s.seed, finished: false, reported: emptyReported() };
}

const addUnique = (arr: string[], v: string) => { if (v && !arr.includes(v)) arr.push(v); };

/**
 * Sync current trip status to profile (safe to repeat calls multiple times):
 * - Adds stat difference to permanent achievements + weekly challenges
 * - combined collections (islands, artifacts, fish species, encyclopedic features)
 * - Unlock new achievements and earn Fame
 */
export function syncRun(p: HaiProfile, s: HS, today: string, nowTs: number = Date.now()): SyncResult {
  ensureWeekly(p, today);
  const id = s.runId ?? 0;
  if (!p.run || p.run.id !== id || p.run.seed !== s.seed) {
    p.run = { id, seed: s.seed, finished: false, reported: emptyReported() };
  }
  const cur = curSync(s);
  const delta = zeroDelta();
  let changed = false;
  for (const k of SYNC_KEYS) {
    const prev = p.run.reported[k] ?? 0;
    const d = Math.max(0, cur[k] - prev);
    if (d > 0) {
      delta[k] = d;
      p.run.reported[k] = Math.max(prev, cur[k]);
      changed = true;
    }
  }
  // Collection: pool per call (cheap, idempotent)
  for (const k of Object.keys(s.discovered)) if (s.discovered[k]) addUnique(p.islands, k);
  for (const r of s.relics) addUnique(p.relics, r);
  for (const f of Object.keys(s.fish)) if ((s.fish[f]?.count ?? 0) > 0) addUnique(p.fish, f);
  for (const c of Object.keys(s.codex)) if (s.codex[c]) addUnique(p.features, c);

  if (changed) {
    p.stats.shipsSunk += delta.shipsSunk;
    p.stats.fishCaught += delta.fishCaught;
    p.stats.treasures += delta.treasures;
    p.stats.questsDone += delta.questsDone;
    p.stats.relicFind += delta.relics;
    p.stats.goldEarned += delta.goldEarned;
    p.stats.tradeRevenue += delta.tradeRevenue;
    p.stats.playSec += delta.playT;
    // Weekly challenge to eat according to the accumulated difference
    const wset = weeklySet(p.weekly.key);
    for (const def of wset) {
      if (p.weekly.claimed.includes(def.id)) continue;
      const inc = def.metric === 'shipsSunk' ? delta.shipsSunk
        : def.metric === 'fishCaught' ? delta.fishCaught
        : def.metric === 'treasures' ? delta.treasures
        : def.metric === 'discovered' ? delta.discovered
        : def.metric === 'goldEarned' ? delta.goldEarned
        : def.metric === 'questsDone' ? delta.questsDone
        : delta.relics;
      if (inc > 0) p.weekly.prog[def.id] = (p.weekly.prog[def.id] ?? 0) + inc;
    }
    const sc = gameScore(s);
    if (sc > p.stats.bestScore) p.stats.bestScore = sc;
  }
  const r0 = rankOf(p).idx;
  const unlocked = checkAchievements(p, nowTs);
  return { unlocked, delta, rankUp: rankOf(p).idx > r0 };
}

export interface FinishResult {
  unlocked: AchievementDef[]; xpGain: number; daily: DailyCompleteResult | null;
  rankBefore: number; rankAfter: number; score: number;
}

/** End of trip (win or sink ship): final statistics, Fame, achievements, daily itinerary. */ 
export function finishRun(p: HaiProfile, s: HS, today: string, nowTs: number = Date.now()): FinishResult {
  const xp0 = p.xp;
  const r0 = rankOf(p).idx;
  const sc = gameScore(s);
  const unlocked: AchievementDef[] = [];
  const pushAch = (list: AchievementDef[]) => { for (const a of list) if (!unlocked.includes(a)) unlocked.push(a); };

  const synced = syncRun(p, s, today, nowTs);
  pushAch(synced.unlocked);

  if (!p.run.finished) {
    p.run.finished = true;
    p.stats.runs++;
    if (s.phase === 'win') {
      p.stats.wins++;
      const d = s.diff ?? 'normal';
      p.stats.winsByDiff[d] = (p.stats.winsByDiff[d] ?? 0) + 1;
    } else {
      p.stats.deaths++;
    }
    if (sc > p.stats.bestScore) p.stats.bestScore = sc;
    p.xp += Math.max(15, Math.round(sc / 22)) + (s.phase === 'win' ? 40 : 0);
    pushAch(checkAchievements(p, nowTs));
  }

  let daily: DailyCompleteResult | null = null;
  if (s.daily && s.dailyKey && dailyAllDone(s, s.dailyKey)) {
    const dr = completeDaily(p, s.dailyKey, nowTs);
    if (dr.first) { daily = dr; pushAch(dr.unlocked); }
  }
  return { unlocked, xpGain: p.xp - xp0, daily, rankBefore: r0, rankAfter: rankOf(p).idx, score: sc };
}

// ---------- Departure gift (rank privilege + series/day/week/achievement gift) ----------
export function startBonusOf(p: HaiProfile): { rank: PendingBonus; pending: PendingBonus; total: PendingBonus } {
  const rank = rankOf(p).def.bonus;
  const pending = { ...p.pending };
  return {
    rank, pending,
    total: { gold: rank.gold + pending.gold, wood: rank.wood + pending.wood, food: rank.food + pending.food },
  };
}

function addBonus(s: HS, b: PendingBonus): void {
  s.gold += b.gold;
  s.wood += b.wood;
  s.food = Math.min(99, s.food + b.food);
}

/** Plus rank privileges + all gifts waiting to enter the ship when starting a new trip. */ 
export function applyStartBonuses(p: HaiProfile, s: HS): PendingBonus {
  const rank = rankOf(p).def.bonus;
  const total: PendingBonus = { gold: rank.gold + p.pending.gold, wood: rank.wood + p.pending.wood, food: rank.food + p.pending.food };
  addBonus(s, total);
  p.pending = { gold: 0, wood: 0, food: 0 };
  return total;
}

/** Only add pending gifts (when "Continue" after a day of absence) - level privileges added at the time of opening the trip. */ 
export function applyPendingBonus(p: HaiProfile, s: HS): PendingBonus {
  const b = { ...p.pending };
  addBonus(s, b);
  p.pending = { gold: 0, wood: 0, food: 0 };
  return b;
}

// ---------- "Almost there" hint (retention: next goal right in front of you) ----------
export interface NearAchievement { def: AchievementDef; cur: number; need: number; pct: number; left: number }
/** Unlocked achievements have the highest progress (started items are preferred). */ 
export function nearestAchievement(p: HaiProfile): NearAchievement | null {
  let best: NearAchievement | null = null;
  for (const a of ACHIEVEMENTS) {
    if (p.achievements[a.id]) continue;
    const pr = achievementProgress(a, p);
    if (pr.cur <= 0) continue;
    if (!best || pr.pct > best.pct) {
      best = { def: a, cur: pr.cur, need: pr.need, pct: pr.pct, left: Math.max(0, pr.need - pr.cur) };
    }
  }
  return best;
}

// ---------- 7-day itinerary (series) ----------
export interface RoadmapDay {
  day: number; label: string;
  /** done: passed in this round · today: today (no attendance yet) · upcoming: coming soon */ 
  state: 'done' | 'today' | 'upcoming';
  shield: boolean;
}
export interface Roadmap7 {
  /** Date within 7 days corresponds to today (1..7). */ 
  cycleDay: number;
  touchedToday: boolean;
  days: RoadmapDay[];
  shields: number;
  maxShields: number;
  /** Number of more attendance times to reach the 7-day mark (0 if just reached today). */ 
  toMilestone: number;
}

/** The 7-day itinerary of the sailing chain: marking the past day, today and the milestone of giving away the Chain Shield. */ 
export function roadmap7(p: HaiProfile, today: string): Roadmap7 {
  const touched = p.lastDay === today;
  const alive = touched || (p.lastDay !== '' && p.lastDay === prevDateKey(today));
  const cycleDay = touched
    ? ((Math.max(1, p.streak) - 1) % 7) + 1
    : alive ? (Math.max(0, p.streak) % 7) + 1 : 1;
  const days: RoadmapDay[] = STREAK_REWARDS.map((r) => {
    const state: RoadmapDay['state'] = touched
      ? (r.day <= cycleDay ? 'done' : 'upcoming')
      : (r.day < cycleDay ? 'done' : r.day === cycleDay ? 'today' : 'upcoming');
    return { day: r.day, label: r.label, state, shield: r.day === SHIELD_MILESTONE };
  });
  return {
    cycleDay, touchedToday: touched, days,
    shields: Math.min(MAX_SHIELDS, Math.max(0, p.shields)),
    maxShields: MAX_SHIELDS,
    toMilestone: touched ? 7 - cycleDay : 8 - cycleDay,
  };
}

// ---------- Next best action ----------
export type NextActionTag = 'weekly' | 'daily' | 'achievement' | 'streak' | 'rank' | 'island';
export interface NextAction { tag: NextActionTag; icon: string; title: string; detail: string }

/**
 * Suggest one specific, brief thing the player should do next — pure, no record editing.
 * Priority: receive pending weekly reward → unfinished daily goal → finish weekly challenge →
 * Achievements are about to open → 7-day streak → next level → discover new islands.
 */
export function nextBestAction(p: HaiProfile, s: HS | null, today: string): NextAction {
  const wkKey = weekKeyOf(today);
  const sameWeek = p.weekly.key === wkKey;
  const wkItems = weeklySet(wkKey).map((def) => {
    const cur = Math.min(def.need, Math.max(0, sameWeek ? (p.weekly.prog[def.id] ?? 0) : 0));
    return { def, cur, done: cur >= def.need, claimed: sameWeek && p.weekly.claimed.includes(def.id) };
  });
  const [ty, tm, td] = today.split('-').map(Number);
  const dow = (new Date(ty || 2000, (tm || 1) - 1, td || 1).getDay() + 6) % 7;
  const daysLeft = 7 - dow;

  const claimable = wkItems.find((i) => i.done && !i.claimed);
  if (claimable) {
    return {
      tag: 'weekly', icon: '🎁',
      title: `Claim weekly reward: ${claimable.def.icon} ${claimable.def.name}`,
      detail: `+${claimable.def.xp} XP, +${claimable.def.gold} 🪙 waiting in Profile (H)`,
    };
  }

  if (p.dailyDone !== today) {
    const goals = dailyGoals(today).goals;
    const rows = goals.map((def) => {
      const cur = Math.min(def.need, Math.max(0, s ? goalCur(s, def.metric) : 0));
      return { def, cur, done: cur >= def.need };
    });
    const doneCount = rows.filter((r) => r.done).length;
    const open = rows.filter((r) => !r.done);
    if (open.length) {
      // Choose the goal that is closest to completion to create a feeling of completion
      let pick = open[0];
      for (const r of open) if (r.cur / r.def.need > pick.cur / pick.def.need) pick = r;
      const reward = `Today’s voyage ${doneCount}/3 · reward ${dailyRewardXp(p.streak)} XP + ${dailyRewardGold(p.streak)} 🪙`;
      return {
        tag: 'daily', icon: pick.def.icon,
        title: `Next: ${pick.def.label}`, detail: `${pick.cur}/${pick.def.need} · ${reward}`,
      };
    }
  }

  const nearWeek = wkItems
    .filter((i) => !i.done)
    .sort((a, b) => (b.cur / b.def.need) - (a.cur / a.def.need))[0];
  if (nearWeek) {
    return {
      tag: 'weekly', icon: nearWeek.def.icon,
      title: `Weekly challenge: ${nearWeek.def.name}`,
      detail: `${nearWeek.cur}/${nearWeek.def.need} · left ${daysLeft} days · +${nearWeek.def.xp} XP, +${nearWeek.def.gold} 🪙`,
    };
  }

  const nearAch = nearestAchievement(p);
  if (nearAch && nearAch.pct >= 0.45) {
    return {
      tag: 'achievement', icon: '🏆',
      title: `Almost unlocked: ${nearAch.def.name}`,
      detail: `${nearAch.cur}/${nearAch.need} · left ${nearAch.left} more · +${nearAch.def.xp} XP${nearAch.def.gold ? `, +${nearAch.def.gold} 🪙` : ''}`,
    };
  }

  const rm = roadmap7(p, today);
  if (rm.toMilestone > 0) {
    return {
      tag: 'streak', icon: '🔥',
      title: `Left: ${rm.toMilestone} days to the 7-day milestone`,
      detail: `7-day milestone: +90 🪙 +3 🪵 +1 🍞 + ${rm.shields >= rm.maxShields ? 'Streak Shield (full)' : '1 Streak Shield'}`,
    };
  }

  const rk = rankOf(p);
  if (rk.next) {
    return {
      tag: 'rank', icon: rk.next.icon,
      title: `Left: ${rk.next.xp - p.xp} XP to ${rk.next.name}`,
      detail: `Perk: ${rk.next.perk}`,
    };
  }

  return {
    tag: 'island', icon: '🏝️',
    title: `Explore more new islands`,
    detail: `Collection: ${p.islands.length}/12 islands · ${p.relics.length} relics · ${p.achievements ? Object.keys(p.achievements).length : 0} achievements`,
  };
}

// ---------- Collection summary ----------
export interface CollectionSummary {
  islands: number; relics: number; fish: number; features: number;
  achievements: number; achTotal: number;
}
export function collectionSummary(p: HaiProfile): CollectionSummary {
  return {
    islands: p.islands.length, relics: p.relics.length, fish: p.fish.length, features: p.features.length,
    achievements: Object.keys(p.achievements).length, achTotal: ACHIEVEMENT_COUNT,
  };
}
