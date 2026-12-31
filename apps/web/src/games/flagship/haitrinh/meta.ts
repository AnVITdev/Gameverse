// meta.ts — Hồ sơ thuyền trưởng (lưu vĩnh viễn trên thiết bị):
// chuỗi ngày ra khơi, hành trình hằng ngày, thử thách tuần, thành tựu, bộ sưu tập và cấp bậc Danh vọng.
// Toàn bộ hàm thuần, không phụ thuộc DOM để kiểm thử bằng vitest.
import { HS, dateKey, gameScore } from './logic';

export const PROFILE_VERSION = 1;

// ---------- Kiểu dữ liệu ----------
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
  shields: number; // Khiên Chuỗi: bảo vệ chuỗi khi lỡ đúng 1 ngày (tối đa MAX_SHIELDS)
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

/** Chuẩn hoá dữ liệu hồ sơ đọc từ localStorage (chống hỏng / thiếu trường). */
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

// ---------- Cấp bậc Danh vọng (meta level) ----------
export interface ProfileRank { xp: number; name: string; icon: string; perk: string; bonus: PendingBonus }
export const PROFILE_RANKS: ProfileRank[] = [
  { xp: 0, name: 'Tân Binh', icon: '⚓', perk: 'Chưa có đặc quyền — ra khơi tích luỹ Danh vọng', bonus: { gold: 0, wood: 0, food: 0 } },
  { xp: 150, name: 'Thủy Thủ', icon: '🧭', perk: '+20 vàng khởi đầu mỗi chuyến', bonus: { gold: 20, wood: 0, food: 0 } },
  { xp: 400, name: 'Hoa Tiêu', icon: '🗺️', perk: '+20 vàng, +2 gỗ khởi đầu mỗi chuyến', bonus: { gold: 20, wood: 2, food: 0 } },
  { xp: 800, name: 'Thuyền Phó', icon: '⚔️', perk: '+40 vàng, +2 gỗ, +1 lương thực khởi đầu', bonus: { gold: 40, wood: 2, food: 1 } },
  { xp: 1400, name: 'Thuyền Trưởng', icon: '👑', perk: '+60 vàng, +3 gỗ, +1 lương thực khởi đầu', bonus: { gold: 60, wood: 3, food: 1 } },
  { xp: 2200, name: 'Huyền Thoại', icon: '🏆', perk: '+90 vàng, +4 gỗ, +2 lương thực khởi đầu', bonus: { gold: 90, wood: 4, food: 2 } },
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

// ---------- Thành tựu (mục tiêu dài hạn, cộng dồn vĩnh viễn) ----------
export type AchTier = 'bronze' | 'silver' | 'gold';
export interface AchievementDef {
  id: string; icon: string; name: string; desc: string; tier: AchTier;
  need: number; xp: number; gold: number;
  cur: (p: HaiProfile) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-run', icon: '🛶', name: 'Ra khơi lần đầu', desc: 'Hoàn thành chuyến hải trình đầu tiên', tier: 'bronze', need: 1, xp: 40, gold: 0, cur: (p) => p.stats.runs },
  { id: 'discover-5', icon: '🏝️', name: 'Nhà thám hiểm', desc: 'Khám phá 5 hòn đảo khác nhau', tier: 'bronze', need: 5, xp: 60, gold: 0, cur: (p) => p.islands.length },
  { id: 'discover-12', icon: '🗺️', name: 'Hải đồ trọn vẹn', desc: 'Khám phá đủ 12 hòn đảo', tier: 'gold', need: 12, xp: 140, gold: 60, cur: (p) => p.islands.length },
  { id: 'relic-1', icon: '🏺', name: 'Cổ vật đầu tiên', desc: 'Thu thập 1 cổ vật huyền thoại', tier: 'bronze', need: 1, xp: 50, gold: 0, cur: (p) => p.relics.length },
  { id: 'relic-6', icon: '👑', name: 'Bộ sưu tập cổ vật', desc: 'Sở hữu đủ 6 cổ vật qua các chuyến đi', tier: 'gold', need: 6, xp: 160, gold: 80, cur: (p) => p.relics.length },
  { id: 'fish-5', icon: '🎣', name: 'Tay câu cừ khôi', desc: 'Câu được 5 loài cá khác nhau', tier: 'bronze', need: 5, xp: 70, gold: 0, cur: (p) => p.fish.length },
  { id: 'fish-12', icon: '🐉', name: 'Bậc thầy câu cá', desc: 'Câu đủ 12 loài cá trong hải trình', tier: 'gold', need: 12, xp: 180, gold: 80, cur: (p) => p.fish.length },
  { id: 'sunk-10', icon: '⚔️', name: 'Hải tặc tập sự', desc: 'Đánh chìm 10 tàu địch', tier: 'bronze', need: 10, xp: 60, gold: 0, cur: (p) => p.stats.shipsSunk },
  { id: 'sunk-50', icon: '💀', name: 'Sát thủ đại dương', desc: 'Đánh chìm 50 tàu địch', tier: 'silver', need: 50, xp: 140, gold: 60, cur: (p) => p.stats.shipsSunk },
  { id: 'treasure-4', icon: '⛏️', name: 'Thợ săn kho báu', desc: 'Đào 4 kho báu giấu kín', tier: 'bronze', need: 4, xp: 70, gold: 0, cur: (p) => p.stats.treasures },
  { id: 'rich-3000', icon: '💰', name: 'Thương nhân giàu có', desc: 'Kiếm 3.000 vàng cộng dồn', tier: 'silver', need: 3000, xp: 90, gold: 0, cur: (p) => p.stats.goldEarned },
  { id: 'quests-12', icon: '📜', name: 'Người hoàn thành', desc: 'Hoàn thành 12 nhiệm vụ các loại', tier: 'bronze', need: 12, xp: 80, gold: 0, cur: (p) => p.stats.questsDone },
  { id: 'win-1', icon: '🏆', name: 'Huyền thoại đầu tiên', desc: 'Đánh bại Kraken lần đầu tiên', tier: 'silver', need: 1, xp: 120, gold: 80, cur: (p) => p.stats.wins },
  { id: 'win-hard', icon: '🔥', name: 'Bất khả chiến bại', desc: 'Chiến thắng ở độ khó Huyền Thoại', tier: 'gold', need: 1, xp: 160, gold: 100, cur: (p) => p.stats.winsByDiff.hard ?? 0 },
  { id: 'daily-1', icon: '📅', name: 'Ngày đầu tiên', desc: 'Hoàn thành 1 Hành trình hằng ngày', tier: 'bronze', need: 1, xp: 40, gold: 0, cur: (p) => p.totalDaily },
  { id: 'daily-5', icon: '🧭', name: 'Hoa tiêu hành trình', desc: 'Hoàn thành 5 Hành trình hằng ngày', tier: 'silver', need: 5, xp: 100, gold: 0, cur: (p) => p.totalDaily },
  { id: 'streak-3', icon: '🔥', name: 'Lửa nhiệt huyết', desc: 'Ra khơi 3 ngày liên tiếp', tier: 'bronze', need: 3, xp: 70, gold: 0, cur: (p) => p.bestStreak },
  { id: 'streak-7', icon: '🗓️', name: 'Tuần lễ vàng', desc: 'Ra khơi 7 ngày liên tiếp', tier: 'gold', need: 7, xp: 160, gold: 100, cur: (p) => p.bestStreak },
  { id: 'days-7', icon: '🌊', name: 'Tuần lễ trên biển', desc: 'Ra khơi vào 7 ngày khác nhau', tier: 'silver', need: 7, xp: 140, gold: 80, cur: (p) => p.daysPlayed.length },
  { id: 'codex-50', icon: '📚', name: 'Học giả', desc: 'Mở khóa 50 tính năng trong Bách khoa', tier: 'silver', need: 50, xp: 80, gold: 0, cur: (p) => p.features.length },
  { id: 'codex-100', icon: '🧠', name: 'Bách khoa toàn thư', desc: 'Mở khóa đủ 100 tính năng', tier: 'gold', need: 100, xp: 200, gold: 100, cur: (p) => p.features.length },
];
export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;

export function achievementProgress(a: AchievementDef, p: HaiProfile): { cur: number; need: number; done: boolean; pct: number } {
  const raw = a.cur(p);
  const cur = Math.min(a.need, raw);
  return { cur, need: a.need, done: !!p.achievements[a.id], pct: Math.max(0, Math.min(1, raw / a.need)) };
}

/** Quét toàn bộ thành tựu: mở khóa cái mới, cộng Danh vọng + quà vào quỹ khởi hành. */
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

// ---------- Chuỗi ngày ra khơi ----------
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

/** Khiên Chuỗi: tối đa 2 cái; mỗi mốc chuỗi 7 ngày (7, 14, 21…) tặng thêm 1 khiên nếu chưa đầy. */
export const MAX_SHIELDS = 2;
export const SHIELD_MILESTONE = 7;

export interface ComebackGift { days: number; gold: number; wood: number; food: number; xp: number }
export interface DayTouchResult {
  isNew: boolean; streak: number; tierIdx: number; reward: StreakReward | null;
  unlocked: AchievementDef[]; rankUp: boolean; comeback: ComebackGift | null;
  /** Lỡ đúng 1 ngày nhưng đã dùng 1 Khiên Chuỗi để giữ chuỗi thay vì reset về 1. */
  shieldUsed: boolean;
  /** Đạt mốc chuỗi 7 ngày nên được tặng thêm 1 Khiên Chuỗi. */
  shieldEarned: boolean;
}

/** Số ngày theo lịch giữa hai khoá ngày YYYY-MM-DD (b - a). */
export function daysBetweenKeys(a: string, b: string): number {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  const da = new Date(pa[0] || 2000, (pa[1] || 1) - 1, pa[2] || 1).getTime();
  const db = new Date(pb[0] || 2000, (pb[1] || 1) - 1, pb[2] || 1).getTime();
  return Math.round((db - da) / 86400000);
}

/** Ghi nhận ngày chơi: nối dài / đặt lại chuỗi, tặng quà chuỗi vào quỹ khởi hành.
 *  Nếu người chơi nghỉ từ 2 ngày trở lên (vd. quay lại sau 1 tuần), tặng thêm Quà Trở Lại
 *  dựa trên chuỗi/kỷ lục cũ để không bị "phạt" quá nặng khi bỏ lỡ vài ngày. */
export function touchDay(p: HaiProfile, today: string, nowTs: number = Date.now()): DayTouchResult {
  if (p.lastDay === today) {
    return { isNew: false, streak: p.streak, tierIdx: Math.max(0, (p.streak - 1) % 7), reward: null, unlocked: [], rankUp: false, comeback: null, shieldUsed: false, shieldEarned: false };
  }
  const r0 = rankOf(p).idx;
  const prevStreak = p.streak;
  const consecutive = p.lastDay !== '' && p.lastDay === prevDateKey(today);
  const gapDays = p.lastDay !== '' ? daysBetweenKeys(p.lastDay, today) : 0;
  // Khiên Chuỗi: lỡ đúng 1 ngày (không chơi hôm qua, lastDay cách hôm nay 2 ngày) nhưng còn khiên → giữ chuỗi.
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
  // Mốc 7 ngày tặng 1 Khiên Chuỗi (tối đa 2) — phần thưởng dài hạn cho thói quen cả tuần.
  let shieldEarned = false;
  if (p.streak % SHIELD_MILESTONE === 0 && p.shields < MAX_SHIELDS) {
    p.shields++;
    shieldEarned = true;
  }
  let comeback: ComebackGift | null = null;
  if (!consecutive && !shieldUsed && gapDays >= 2) {
    // Quà trở lại: càng gắn bó trước đó (chuỗi/kỷ lục) càng hậu hĩnh, tối đa 80 vàng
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

// ---------- Hành trình hằng ngày ----------
export type GoalMetric = 'discover' | 'fish' | 'sink' | 'treasure' | 'relic' | 'trade' | 'gold' | 'quest';
export interface DailyGoalDef { metric: GoalMetric; need: number; icon: string; short: string; label: string }

function goal(metric: GoalMetric, need: number): DailyGoalDef {
  switch (metric) {
    case 'discover': return { metric, need, icon: '🏝️', short: `Khám phá ${need} đảo`, label: `Khám phá ${need} hòn đảo mới` };
    case 'fish': return { metric, need, icon: '🎣', short: `Câu ${need} cá`, label: `Câu ${need} con cá` };
    case 'sink': return { metric, need, icon: '⚔️', short: `Hạ ${need} tàu`, label: `Đánh chìm ${need} tàu địch` };
    case 'treasure': return { metric, need, icon: '⛏️', short: `Kho báu ×${need}`, label: `Đào ${need} kho báu giấu kín` };
    case 'relic': return { metric, need, icon: '🏺', short: `Cổ vật ×${need}`, label: `Thu thập ${need} cổ vật huyền thoại` };
    case 'trade': return { metric, need, icon: '📦', short: `Lãi buôn ${need}🪙`, label: `Kiếm ${need} vàng lợi nhuận buôn bán` };
    case 'gold': return { metric, need, icon: '🪙', short: `Kiếm ${need}🪙`, label: `Kiếm ${need} vàng trong hành trình` };
    case 'quest': return { metric, need, icon: '📜', short: `Nhiệm vụ ×${need}`, label: `Hoàn thành ${need} nhiệm vụ` };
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
/** 3 mục tiêu của Hành trình ngày — cố định theo ngày, công bằng cho mọi người chơi. */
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

/** Hoàn thành Hành trình ngày (chỉ tính 1 lần/ngày): thưởng Danh vọng + quà khởi hành. */
export function completeDaily(p: HaiProfile, key: string, nowTs: number = Date.now()): DailyCompleteResult {
  if (!key) return { first: false, xp: 0, gold: 0, unlocked: [], rankUp: false };
  if (p.dailyDone === key) return { first: false, xp: 0, gold: 0, unlocked: [], rankUp: false };
  // Chỉ chấp nhận hành trình của ngày mới hơn hoặc bằng ngày đã hoàn tất gần nhất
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

// ---------- Thử thách tuần (nhịp 7 ngày) ----------
export interface WeeklyDef {
  id: string; icon: string; name: string; desc: string; metric: WeeklyMetric;
  need: number; xp: number; gold: number;
}
export const WEEKLY_DEFS: WeeklyDef[] = [
  { id: 'w-sink', icon: '⚔️', name: 'Dẹp loạn vùng biển', desc: 'Đánh chìm 18 tàu địch', metric: 'shipsSunk', need: 18, xp: 150, gold: 80 },
  { id: 'w-fish', icon: '🎣', name: 'Mùa cá bội thu', desc: 'Câu 12 con cá', metric: 'fishCaught', need: 12, xp: 150, gold: 80 },
  { id: 'w-treasure', icon: '⛏️', name: 'Kho báu thất lạc', desc: 'Mở 4 kho báu', metric: 'treasures', need: 4, xp: 150, gold: 70 },
  { id: 'w-discover', icon: '🏝️', name: 'Vòng quanh quần đảo', desc: 'Khám phá 10 hòn đảo', metric: 'discovered', need: 10, xp: 140, gold: 70 },
  { id: 'w-gold', icon: '💰', name: 'Vàng đầy khoang', desc: 'Kiếm 1.500 vàng', metric: 'goldEarned', need: 1500, xp: 160, gold: 90 },
  { id: 'w-quest', icon: '📜', name: 'Tay sai đắc lực', desc: 'Hoàn thành 12 nhiệm vụ', metric: 'questsDone', need: 12, xp: 150, gold: 80 },
  { id: 'w-relic', icon: '🏺', name: 'Săn lùng cổ vật', desc: 'Thu thập 2 cổ vật', metric: 'relics', need: 2, xp: 150, gold: 90 },
];

/** Thứ Hai của tuần chứa ngày `today` (YYYY-MM-DD). */
export function weekKeyOf(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(y || 2000, (m || 1) - 1, d || 1);
  const dow = (dt.getDay() + 6) % 7; // 0 = Thứ Hai
  dt.setDate(dt.getDate() - dow);
  return dateKey(dt);
}

/** 3 thử thách tuần được chọn cố định theo tuần. */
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

// ---------- Đồng bộ tiến trình chuyến đi vào hồ sơ ----------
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

/** Bắt đầu một chuyến mới: đánh dấu mốc đếm để không cộng trùng. */
export function beginRun(p: HaiProfile, s: HS): void {
  const id = s.runId ?? 0;
  p.run = { id, seed: s.seed, finished: false, reported: emptyReported() };
}

const addUnique = (arr: string[], v: string) => { if (v && !arr.includes(v)) arr.push(v); };

/**
 * Đồng bộ trạng thái chuyến đi hiện tại vào hồ sơ (an toàn gọi lặp lại nhiều lần):
 * - cộng dồn chênh lệch chỉ số vào thành tích vĩnh viễn + thử thách tuần
 * - gộp bộ sưu tập (đảo, cổ vật, loài cá, tính năng bách khoa)
 * - mở khóa thành tựu mới và cộng Danh vọng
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
  // Bộ sưu tập: gộp mỗi lần gọi (rẻ, idempotent)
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
    // Thử thách tuần ăn theo chênh lệch tích luỹ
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

/** Kết thúc chuyến đi (thắng hoặc chìm tàu): chốt thống kê, Danh vọng, thành tựu, hành trình ngày. */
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

// ---------- Quà khởi hành (đặc quyền cấp bậc + quà chuỗi/ngày/tuần/thành tựu) ----------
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

/** Cộng đặc quyền cấp bậc + toàn bộ quà đang chờ vào tàu khi bắt đầu chuyến mới. */
export function applyStartBonuses(p: HaiProfile, s: HS): PendingBonus {
  const rank = rankOf(p).def.bonus;
  const total: PendingBonus = { gold: rank.gold + p.pending.gold, wood: rank.wood + p.pending.wood, food: rank.food + p.pending.food };
  addBonus(s, total);
  p.pending = { gold: 0, wood: 0, food: 0 };
  return total;
}

/** Chỉ cộng quà đang chờ (khi "Chơi Tiếp" sau một ngày vắng) — đặc quyền cấp bậc đã cộng lúc mở chuyến. */
export function applyPendingBonus(p: HaiProfile, s: HS): PendingBonus {
  const b = { ...p.pending };
  addBonus(s, b);
  p.pending = { gold: 0, wood: 0, food: 0 };
  return b;
}

// ---------- Gợi ý "gần đạt" (giữ chân: mục tiêu kế tiếp ngay trước mắt) ----------
export interface NearAchievement { def: AchievementDef; cur: number; need: number; pct: number; left: number }
/** Thành tựu chưa mở khóa có tiến độ cao nhất (ưu tiên mục đã bắt đầu). */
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

// ---------- Lộ trình 7 ngày (vòng chuỗi) ----------
export interface RoadmapDay {
  day: number; label: string;
  /** done: đã qua trong vòng này · today: hôm nay (chưa điểm danh) · upcoming: sắp tới */
  state: 'done' | 'today' | 'upcoming';
  shield: boolean;
}
export interface Roadmap7 {
  /** Ngày trong vòng 7 ngày ứng với hôm nay (1..7). */
  cycleDay: number;
  touchedToday: boolean;
  days: RoadmapDay[];
  shields: number;
  maxShields: number;
  /** Số lần điểm danh nữa để chạm mốc 7 ngày (0 nếu vừa chạm hôm nay). */
  toMilestone: number;
}

/** Lộ trình 7 ngày của chuỗi ra khơi: đánh dấu ngày đã qua, hôm nay và mốc tặng Khiên Chuỗi. */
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

// ---------- Việc nên làm tiếp theo (next best action) ----------
export type NextActionTag = 'weekly' | 'daily' | 'achievement' | 'streak' | 'rank' | 'island';
export interface NextAction { tag: NextActionTag; icon: string; title: string; detail: string }

/**
 * Gợi ý một việc cụ thể, ngắn gọn mà người chơi nên làm tiếp — thuần, không sửa hồ sơ.
 * Ưu tiên: nhận thưởng tuần đang chờ → mục tiêu ngày chưa xong → kết thúc thử thách tuần →
 * thành tựu gần mở → nấc chuỗi 7 ngày → cấp bậc kế tiếp → khám phá đảo mới.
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
      title: `Nhận thưởng tuần: ${claimable.def.icon} ${claimable.def.name}`,
      detail: `+${claimable.def.xp} XP, +${claimable.def.gold} 🪙 đang chờ trong Hồ sơ (H)`,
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
      // Chọn mục tiêu đã gần xong nhất để tạo cảm giác sắp hoàn tất
      let pick = open[0];
      for (const r of open) if (r.cur / r.def.need > pick.cur / pick.def.need) pick = r;
      const reward = `Hành trình hôm nay ${doneCount}/3 · thưởng ${dailyRewardXp(p.streak)} XP + ${dailyRewardGold(p.streak)} 🪙`;
      return {
        tag: 'daily', icon: pick.def.icon,
        title: `Làm tiếp: ${pick.def.label}`, detail: `${pick.cur}/${pick.def.need} · ${reward}`,
      };
    }
  }

  const nearWeek = wkItems
    .filter((i) => !i.done)
    .sort((a, b) => (b.cur / b.def.need) - (a.cur / a.def.need))[0];
  if (nearWeek) {
    return {
      tag: 'weekly', icon: nearWeek.def.icon,
      title: `Thử thách tuần: ${nearWeek.def.name}`,
      detail: `${nearWeek.cur}/${nearWeek.def.need} · còn ${daysLeft} ngày · +${nearWeek.def.xp} XP, +${nearWeek.def.gold} 🪙`,
    };
  }

  const nearAch = nearestAchievement(p);
  if (nearAch && nearAch.pct >= 0.45) {
    return {
      tag: 'achievement', icon: '🏆',
      title: `Gần mở khóa: ${nearAch.def.name}`,
      detail: `${nearAch.cur}/${nearAch.need} · còn ${nearAch.left} nữa · +${nearAch.def.xp} XP${nearAch.def.gold ? `, +${nearAch.def.gold} 🪙` : ''}`,
    };
  }

  const rm = roadmap7(p, today);
  if (rm.toMilestone > 0) {
    return {
      tag: 'streak', icon: '🔥',
      title: `Còn ${rm.toMilestone} ngày tới mốc 7 ngày`,
      detail: `Mốc 7 ngày: +90 🪙 +3 🪵 +1 🍞 + ${rm.shields >= rm.maxShields ? 'Khiên Chuỗi (đã đầy)' : '1 Khiên Chuỗi'}`,
    };
  }

  const rk = rankOf(p);
  if (rk.next) {
    return {
      tag: 'rank', icon: rk.next.icon,
      title: `Còn ${rk.next.xp - p.xp} XP lên ${rk.next.name}`,
      detail: `Đặc quyền: ${rk.next.perk}`,
    };
  }

  return {
    tag: 'island', icon: '🏝️',
    title: `Khám phá thêm hòn đảo mới`,
    detail: `Bộ sưu tập: ${p.islands.length}/12 đảo · ${p.relics.length} cổ vật · ${p.achievements ? Object.keys(p.achievements).length : 0} thành tựu`,
  };
}

// ---------- Tóm tắt bộ sưu tập ----------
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
