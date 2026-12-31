// Hải Trình Huyền Thoại — flagship phiêu lưu biển cả góc nhìn thứ nhất (canvas thuần + WebAudio).
// Giao diện, renderer thế giới mở, HUD, hải đồ, bách khoa 100 tính năng, cảng, cài đặt, lưu tự động.
// Đồ hoạ sprite: bộ tài nguyên MIỄN PHÍ CC0 của Kenney (kenney.nl) — Pirate Pack, Fish Pack,
// Foliage Pack, Tower Defense (Top-Down), Particle Pack; atlas nhúng trong sprites.ts (chạy cả offline).
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect,
  Particles, markPlayed, recordScore, fmt, showToast,
} from '../../../engine/core';
import { glass, glowText, vignette, grain } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import {
  HS, Input, GameEvent, Weather, Diff, Island, Enemy, GoodId, UpgradeKey, Bounty, FishSpot, IslandKind,
  createGame, update, interact, fishAction, fireAt, fireAuto, useBarrage, useWhirl, useRepair,
  sellGood, buyGood, sellAllGoods, buyProvision, repairAtPort, upgradeShip, hireCrew, payBounty, claimBounty,
  getRumor, marketRows, goodPrice, upgradeCost, serializeState, deserializeState, drainEvents, dateKey,
  gameScore, legendRank, shipMaxHp, cargoCapOf, cargoUsed, cannonDmgOf, reloadTimeOf, titleOf, xpNeed,
  hasRelic, isNight, portNear, fishSpotNear, nearestEnemy, mainProgress, questText, dist,
  ISLANDS, ISLAND_BY_ID, GOODS, GOOD_BY_ID, RELICS, RELIC_BY_ID, CHESTS, FISH_SPOTS, FISH, FISH_BY_ID,
  WEATHER_LABEL, DIFF_LABEL, UPGRADES, ENEMY_DEFS, WHIRLPOOLS, CURRENTS, ROCKS, WORLD,
  FEATURES, GROUPS, FeatureGroup, SAVE_VERSION, CHEST_COUNT,
} from './logic';
import { envOf, IPAL } from './gfx/env';
import { drawFirstPerson, fpScreen } from './gfx/fp';
import {
  HaiProfile, AchievementDef, PendingBonus, FinishResult, NearAchievement, SyncResult,
  defaultProfile, normalizeProfile, rankOf, touchDay, streakRewardFor, prevDateKey, STREAK_REWARDS,
  dailyGoals, dailyProgress, dailyAllDone, completeDaily, dailyRewardXp, dailyRewardGold,
  ensureWeekly, weeklyView, weeklySet, claimWeekly,
  syncRun, beginRun, finishRun, applyStartBonuses, applyPendingBonus, startBonusOf,
  checkAchievements, achievementProgress, nearestAchievement, ACHIEVEMENTS, ACHIEVEMENT_COUNT,
  collectionSummary, PROFILE_RANKS,
  roadmap7, nextBestAction, NextAction, MAX_SHIELDS,
} from './meta';

const W = 1280, H = 720;
const FONT = `'Be Vietnam Pro', system-ui, sans-serif`;

// ---------- Bố cục nút ----------
const R = {
  play: { x: 470, y: 420, w: 340, h: 62 } as Rect,
  fresh: { x: 470, y: 492, w: 164, h: 42 } as Rect,
  daily: { x: 646, y: 492, w: 164, h: 42 } as Rect,
  codexMenu: { x: 470, y: 542, w: 164, h: 42 } as Rect,
  settingsMenu: { x: 646, y: 542, w: 164, h: 42 } as Rect,
  diffChip: (i: number): Rect => ({ x: 470 + i * 116, y: 372, w: 108, h: 34 }),
  hudMap: { x: 962, y: 14, w: 38, h: 38 } as Rect,
  hudCodex: { x: 1004, y: 14, w: 38, h: 38 } as Rect,
  hudPause: { x: 1046, y: 14, w: 38, h: 38 } as Rect,
  minimap: { x: W - 176, y: 62, w: 162, h: 162 } as Rect,
  panelClose: { x: 1092, y: 100, w: 56, h: 36 } as Rect,
  codexClose: { x: 1136, y: 72, w: 62, h: 32 } as Rect,
  codexTab: (i: number): Rect => ({ x: 88 + i * 160, y: 112, w: 152, h: 36 }),
  mapClose: { x: 1084, y: 76, w: 56, h: 32 } as Rect,
  portTab: (i: number): Rect => ({ x: 140 + i * 168, y: 104, w: 160, h: 38 }),
  rowBuy: (i: number): Rect => ({ x: 742, y: 168 + i * 48, w: 84, h: 34 }),
  rowSell: (i: number): Rect => ({ x: 834, y: 168 + i * 48, w: 84, h: 34 }),
  rowSellAll: (i: number): Rect => ({ x: 926, y: 168 + i * 48, w: 96, h: 34 }),
  upgBtn: (i: number): Rect => ({ x: 150 + i * 208, y: 288, w: 180, h: 38 }),
  repair: { x: 150, y: 470, w: 200, h: 42 } as Rect,
  hire: { x: 362, y: 470, w: 200, h: 42 } as Rect,
  fine: { x: 574, y: 470, w: 200, h: 42 } as Rect,
  buyFood: { x: 150, y: 522, w: 200, h: 38 } as Rect,
  buyWood: { x: 362, y: 522, w: 200, h: 38 } as Rect,
  rumorBtn: { x: 160, y: 420, w: 240, h: 44 } as Rect,
  tavernHire: { x: 420, y: 420, w: 220, h: 44 } as Rect,
  bountyClaim: (i: number): Rect => ({ x: 928, y: 186 + i * 92, w: 168, h: 40 }),
  pauseResume: { x: 490, y: 378, w: 300, h: 54 } as Rect,
  pauseCodex: { x: 490, y: 444, w: 300, h: 44 } as Rect,
  pauseMenu: { x: 490, y: 500, w: 300, h: 44 } as Rect,
  pauseSettings: { x: 490, y: 556, w: 300, h: 44 } as Rect,
  setRow: (i: number): Rect => ({ x: 420, y: 236 + i * 54, w: 440, h: 42 }),
  setClose: { x: 540, y: 500, w: 200, h: 44 } as Rect,
  doneAgain: { x: 470, y: 566, w: 340, h: 52 } as Rect,
  doneMenu: { x: 470, y: 628, w: 340, h: 44 } as Rect,
  // Hồ sơ thuyền trưởng / giữ chân người chơi
  profileMenu: { x: 854, y: 14, w: 342, h: 56 } as Rect,
  profileLeft: { x: 18, y: 14, w: 404, h: 56 } as Rect,
  profileCenter: { x: 440, y: 14, w: 396, h: 56 } as Rect,
  // Thẻ thuyền trưởng (chuỗi 7 ngày + Khiên + việc nên làm + tân thủ): nằm dưới hàng nút HUD,
  // hạ đủ thấp để không bị dải chúc mừng / banner giữa màn hình đè lên lúc thăng cấp hay vào game
  hudProfile: { x: 864, y: 206, w: 232, h: 164 } as Rect,
  pauseCaptain: { x: 490, y: 610, w: 300, h: 34 } as Rect,
  doneProfile: { x: 822, y: 566, w: 138, h: 52 } as Rect,
  capClose: { x: 1074, y: 82, w: 58, h: 34 } as Rect,
  capTab: (i: number): Rect => ({ x: 136 + i * 170, y: 124, w: 160, h: 36 }),
  capClaim: (i: number): Rect => ({ x: 1004, y: 434 + i * 54, w: 128, h: 36 }),
};
// Nút chạm (chỉ hiện khi pointer: coarse)
const T = {
  left: { x: 24, y: 598, w: 78, h: 84 } as Rect,
  right: { x: 110, y: 598, w: 78, h: 84 } as Rect,
  q: { x: 896, y: 528, w: 68, h: 58 } as Rect,
  t: { x: 968, y: 528, w: 68, h: 58 } as Rect,
  r: { x: 1040, y: 528, w: 68, h: 58 } as Rect,
  anchor: { x: 1112, y: 528, w: 68, h: 58 } as Rect,
  boost: { x: 1184, y: 528, w: 68, h: 58 } as Rect,
  fire: { x: 1000, y: 600, w: 94, h: 84 } as Rect,
  sail: { x: 1100, y: 600, w: 88, h: 84 } as Rect,
  interact: { x: 1194, y: 600, w: 70, h: 84 } as Rect,
};

interface Settings { sound: boolean; shake: boolean; reduce: boolean; post: boolean; }
const DEFAULT_SETTINGS: Settings = { sound: true, shake: true, reduce: false, post: true };

function hashN(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function skyMix(a: number[], b: number[], t: number): string {
  const c = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Hạt hiệu ứng dùng sprite (khói, lửa, tia lửa, xoáy nước) — toạ độ thế giới.
interface SprFx {
  x: number; y: number; vx: number; vy: number; fr: string;
  s0: number; s1: number; rot: number; vr: number;
  life: number; max: number; a: number; add: boolean; tint?: string; drag: number;
}
function spawnFx(list: SprFx[], x: number, y: number, fr: string, o: {
  n?: number; speed?: number; dir?: number; spread?: number; s0?: number; s1?: number; life?: number;
  a?: number; add?: boolean; tint?: string; vr?: number; drag?: number; vx?: number; vy?: number; jitter?: number;
} = {}) {

  const n = o.n ?? 1;
  for (let i = 0; i < n; i++) {
    const ang = (o.dir ?? 0) + (Math.random() - 0.5) * 2 * (o.spread ?? Math.PI);
    const sp = (o.speed ?? 0) * (0.4 + Math.random() * 0.6);
    const life = (o.life ?? 0.5) * (0.75 + Math.random() * 0.5);
    list.push({
      x: x + (Math.random() - 0.5) * (o.jitter ?? 0), y: y + (Math.random() - 0.5) * (o.jitter ?? 0),
      vx: (o.vx ?? 0) + Math.cos(ang) * sp, vy: (o.vy ?? 0) + Math.sin(ang) * sp,
      fr, s0: o.s0 ?? 30, s1: o.s1 ?? (o.s0 ?? 30) * 1.7,
      rot: Math.random() * TAU, vr: (o.vr ?? 0) * (Math.random() - 0.5) * 2,
      life, max: life, a: o.a ?? 0.8, add: !!o.add, tint: o.tint, drag: o.drag ?? 2.2,
    });
  }
  if (list.length > 260) list.splice(0, list.length - 260);
}
function updateFx(list: SprFx[], dt: number) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d;
  }
}
// ---------- Trạng thái giao diện ----------
type Panel = 'none' | 'port' | 'codex' | 'map' | 'pause' | 'settings' | 'captain';
type CapFrom = 'menu' | 'pause' | 'play' | 'done';
type CapTab = 'overview' | 'ach' | 'collection';
interface FloatTxt { x: number; y: number; text: string; color: string; size: number; life: number; max: number; world: boolean; }
interface Boom { x: number; y: number; t: number; max: number; r: number; color: string; }
interface Banner { text: string; sub: string; t: number; max: number; color: string; }
export interface UIState {
  phase: 'menu' | 'play' | 'done';
  panel: Panel; prev: 'menu' | 'pause' | 'none';
  s: HS | null; menuS: HS;
  best: number; wins: number; diff: Diff; lastDaily: boolean;
  tab: 'market' | 'shipyard' | 'tavern' | 'bounty'; portId: string;
  codexGroup: FeatureGroup; hasSave: boolean; rumor: string;
  floats: FloatTxt[]; booms: Boom[]; banner: Banner | null;
  flash: number; lightning: number; shake: number;
  camX: number; camY: number; camZoom: number;
  touch: boolean; settings: Settings; time: number; saveT: number; savedT: number;
  waypoint: { x: number; y: number } | null; menuT: number;
  setPrev: Panel; codexFrom: 'menu' | 'pause' | 'none';
  touchHint: number; tutT: number; anchoredNow: boolean; codexCache: Record<string, number>;
  fx: SprFx[];
  // Hồ sơ thuyền trưởng bền vững (giữ chân dài hạn)
  profile: HaiProfile; today: string; capFrom: CapFrom; capTab: CapTab;
  doneMeta: FinishResult | null; doneNear: NearAchievement | null; lastBonus: PendingBonus | null;
  lastDailyDone: boolean; metaSyncT: number;
  celebrateT: number; celebrateText: string; celebrateSub: string; celebrateIcon: string;
}
const SAVE_KEY = 'haitrinh:save';
const PROFILE_KEY = 'haitrinh:profile';
const SET_KEY = 'haitrinh:settings';
const BEST_KEY = 'haitrinh:best';
const WINS_KEY = 'haitrinh:wins';
const DIFF_KEY = 'haitrinh:diff';
const MAP = { x: 374, y: 118, s: 528 };
const PORT_TABS = ['market', 'shipyard', 'tavern', 'bounty'] as const;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('haitrinh');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;

  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.46, thr: 0.6, chroma: 0.24, scan: 0.02, grain: 0.04, vig: 0.18, sat: 1.12, con: 1.04 });
  const parts = new Particles();
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  // Dùng bộ nút chạm tự vẽ trên canvas thay cho D-pad mặc định của engine để không chồng nút.
  if (coarse) st.wrap.querySelector('.g-pad')?.remove();
  if (coarse) {
    // Gợi ý xoay ngang khi cầm điện thoại dọc để chữ và nút to, dễ chạm hơn.
    const rot = document.createElement('div');
    rot.className = 'g-rotate';
    rot.textContent = '📱 Xoay ngang để chơi to và rõ hơn';
    st.wrap.appendChild(rot);
  }
  const settings: Settings = { ...DEFAULT_SETTINGS, ...store.get<Partial<Settings>>(SET_KEY, {}) };
  settings.sound = !sfx.muted;

  function loadSave(): HS | null {
    const raw = store.get<string>(SAVE_KEY, '');
    return raw ? deserializeState(raw) : null;
  }
  function saveNow() {
    const s = g.s;
    if (!s || g.phase !== 'play' || s.phase !== 'playing') return;
    try {
      store.set(SAVE_KEY, serializeState(s));
      g.hasSave = true;
      g.codexCache = s.codex;
      g.savedT = g.time;
    } catch { /* bỏ qua */ }
    syncProfile(s, true);
  }
  function credits(): number { return 470; }
  const g: UIState = {
    phase: 'menu', panel: 'none', prev: 'menu', s: null, menuS: createGame({ seed: 202604, diff: 'normal' }),
    best: store.get<number>(BEST_KEY, 0), wins: store.get<number>(WINS_KEY, 0),
    diff: store.get<Diff>(DIFF_KEY, 'normal'), lastDaily: false,
    tab: 'market', portId: 'binhminh', codexGroup: 'world', hasSave: false, rumor: '',
    floats: [], booms: [], banner: null, flash: 0, lightning: 0, shake: 0,
    camX: 950, camY: 950, camZoom: 1, touch: coarse, settings, time: 0, saveT: 5, savedT: -99,
    waypoint: null, menuT: 0, setPrev: 'none', codexFrom: 'menu', touchHint: 0, tutT: 0, anchoredNow: false, codexCache: {},
    fx: [],
    profile: normalizeProfile(store.get(PROFILE_KEY, null), dateKey()), today: dateKey(), capFrom: 'menu', capTab: 'overview',
    doneMeta: null, doneNear: null, lastBonus: null, lastDailyDone: false, metaSyncT: 2.2,
    celebrateT: 0, celebrateText: '', celebrateSub: '', celebrateIcon: '🏆',
  };
  g.menuS.hour = 9; g.menuS.night = false; g.menuS.weather = 'clear'; g.menuS.weatherT = 999;
  // Móc trạng thái cho QA tự động (giống các game 3D khác)
  (window as unknown as { __hai?: unknown }).__hai = { g, st };
  const initSave = loadSave();
  if (initSave) { g.hasSave = true; g.codexCache = initSave.codex; }
  sfx.muted = !settings.sound;

  // ---------- Hồ sơ thuyền trưởng: lưu bền vững, thông báo mở khóa ----------
  function saveProfile() { store.set(PROFILE_KEY, g.profile); }
  /** Dải chúc mừng nổi bật khi thăng cấp / mở thành tựu / xong hành trình ngày / nhận thưởng tuần. */
  function celebrate(text: string, sub: string, icon: string) {
    if (g.phase === 'done') return; // màn kết thúc đã có dải tiến bộ + toast riêng
    g.celebrateT = 2.8; g.celebrateText = text; g.celebrateSub = sub; g.celebrateIcon = icon;
    g.flash = Math.max(g.flash, 0.4);
    sfx.unlock();
    [659, 880, 1175].forEach((f, i) => sfx.tone(f, 0.16, 'triangle', 0.12, undefined, i * 0.07));
  }
  function notifyMeta(unlocked: AchievementDef[], rankBefore: number) {
    for (const a of unlocked.slice(0, 2)) showToast(`${a.name} — +${a.xp} XP${a.gold ? `, +${a.gold} 🪙` : ''}`, a.icon);
    const rk = rankOf(g.profile);
    if (rk.idx > rankBefore) {
      // Thăng cấp đã có dải chúc mừng lớn — không xếp thêm toast DOM để khỏi rối
      celebrate('THĂNG CẤP DANH VỌNG!', `${rk.def.icon} ${rk.def.name} — ${rk.def.perk}`, '⬆️');
    } else if (unlocked.length) {
      const a = unlocked[0];
      celebrate('MỞ KHÓA THÀNH TỰU!', `${a.icon} ${a.name} — +${a.xp} XP${a.gold ? `, +${a.gold} 🪙` : ''}`, '🏆');
      if (unlocked.length > 1) g.celebrateSub += `  (+${unlocked.length - 1} thành tựu khác)`;
    }
  }
  /** Ghi nhận ngày mới: nối chuỗi, tặng quà chuỗi, cuộn tuần mới. */
  function checkDay(announce: boolean) {
    const today = dateKey();
    const r0 = rankOf(g.profile).idx;
    ensureWeekly(g.profile, today);
    const res = touchDay(g.profile, today, Date.now());
    g.today = today;
    if (res.isNew) {
      const streakParts = [`+${res.reward?.gold ?? 0} 🪙`];
      if (res.reward?.wood) streakParts.push(`+${res.reward.wood} 🪵`);
      if (res.reward?.food) streakParts.push(`+${res.reward.food} 🍞`);
      if (res.isNew && res.comeback) {
        const cb = res.comeback;
        const parts = [`+${cb.gold + (res.reward?.gold ?? 0)} 🪙`, `+${cb.wood + (res.reward?.wood ?? 0)} 🪵`, `+${cb.food + (res.reward?.food ?? 0)} 🍞`, `+${cb.xp + (res.reward?.xp ?? 0)} XP`];
        if (announce) {
          showToast(`Chào mừng trở lại sau ${cb.days} ngày! Quà trở lại + ngày mới: ${parts.join(' ')}`, '🎁');
          celebrate('CHÀO MỪNG TRỞ LẠI, THUYỀN TRƯỞNG!', `Quà trở lại sau ${cb.days} ngày: ${parts.join(' ')} · Chuỗi mới bắt đầu từ hôm nay`, '🎁');
        }
      } else if (announce) {
        if (res.shieldUsed) {
          if (res.reward) showToast(`🛡️ Khiên Chuỗi giữ chuỗi ${res.streak} ngày! ${streakParts.join(' ')} vào quỹ khởi hành`, '🛡️');
          celebrate('KHIÊN CHUỖI ĐÃ GIỮ CHUỖI!', `Bạn lỡ 1 ngày nhưng Khiên Chuỗi đã bảo vệ chuỗi ${res.streak} ngày · còn ${g.profile.shields} 🛡️`, '🛡️');
        } else if (res.reward) {
          showToast(`Chuỗi ${res.streak} ngày! ${streakParts.join(' ')} vào quỹ khởi hành`, '🔥');
        }
        if (res.shieldEarned) {
          showToast(`🛡️ Mốc ${res.streak} ngày: nhận 1 Khiên Chuỗi (${g.profile.shields}/${MAX_SHIELDS}) — lỡ 1 ngày sẽ không mất chuỗi`, '🛡️');
          if (g.celebrateT <= 0.2) celebrate(`MỐC ${res.streak} NGÀY!`, `Nhận 1 Khiên Chuỗi (${g.profile.shields}/${MAX_SHIELDS}) · Quà chuỗi đã vào quỹ khởi hành`, '🛡️');
        }
      }
      notifyMeta(res.unlocked, r0);
    } else {
      const un = checkAchievements(g.profile, Date.now());
      if (un.length) { saveProfile(); }
    }
    saveProfile();
  }
  /** Đồng bộ tiến trình chuyến đi hiện tại vào hồ sơ (an toàn gọi lặp lại). */
  function syncProfile(s: HS, notify = true): SyncResult {
    const today = dateKey();
    if (g.today !== today) checkDay(notify);
    ensureWeekly(g.profile, today);
    const r0 = rankOf(g.profile).idx;
    const doneBefore = new Set(weeklyView(g.profile, today).items.filter((i) => i.done).map((i) => i.def.id));
    const res = syncRun(g.profile, s, today, Date.now());
    let unlocked = res.unlocked;
    if (s.daily && s.dailyKey && dailyAllDone(s, s.dailyKey)) {
      const dr = completeDaily(g.profile, s.dailyKey, Date.now());
      if (dr.first) {
        unlocked = unlocked.concat(dr.unlocked);
        if (notify) {
          showToast(`Hành trình ngày hoàn tất! +${dr.xp} XP, +${dr.gold} 🪙 vào quỹ khởi hành`, '🌅');
          if (g.celebrateT <= 0.2) celebrate('HÀNH TRÌNH NGÀY HOÀN TẤT!', `+${dr.xp} XP · +${dr.gold} 🪙 đã vào quỹ khởi hành`, '🌅');
        }
      }
    }
    if (notify) {
      for (const it of weeklyView(g.profile, today).items) {
        if (it.done && !it.claimed && !doneBefore.has(it.def.id)) {
          showToast(`Xong thử thách tuần: ${it.def.icon} ${it.def.name} — mở Hồ sơ (H) để nhận +${it.def.xp} XP, +${it.def.gold} 🪙`, '🎯');
        }
      }
      notifyMeta(unlocked, r0);
    }
    saveProfile();
    return { ...res, unlocked, rankUp: res.rankUp || rankOf(g.profile).idx > r0 };
  }
  checkDay(true);

  const addShake = (v: number) => { if (settings.shake && !settings.reduce) g.shake = Math.min(1, g.shake + v); };
  const boom = (x: number, y: number, r: number, color = '#ffd166') => { g.booms.push({ x, y, r, t: 0, max: 0.6, color }); };
  const addFloat = (x: number, y: number, text: string, color: string, size = 17, world = true) => {
    g.floats.push({ x, y, text, color, size, life: 1.25, max: 1.25, world });
    if (g.floats.length > 26) g.floats.shift();
  };
  const addBanner = (text: string, sub = '', dur = 2, color = '#ffe8a3') => {
    g.banner = { text, sub, t: dur, max: dur, color };
  };
  const wfx = (x: number, y: number, fr: string, o: Parameters<typeof spawnFx>[4] = {}) => spawnFx(g.fx, x, y, fr, o);
  function applySettings() {
    store.set(SET_KEY, g.settings);
    sfx.muted = !g.settings.sound;
  }
  function applyDiff(d: Diff) {
    g.diff = d;
    store.set(DIFF_KEY, d);
  }

  function ambientFx(dt: number) {
    const s = g.s; if (!s || s.phase !== 'playing' || g.settings.reduce) return;
    const cosH = Math.cos(s.heading), sinH = Math.sin(s.heading);
    if (Math.abs(s.speed) > 120 && Math.random() < dt * 16) {
      const back = s.speed >= 0 ? -30 : 34;
      wfx(s.x + cosH * back + (Math.random() - 0.5) * 14, s.y + sinH * back + (Math.random() - 0.5) * 14, 'fx_smoke_01', {
        n: 1, speed: 14, s0: 12, s1: 30, life: 0.55, a: 0.32, tint: '#e6f6ff', vr: 1.5, drag: 1.2,
      });
    }
    if (s.boostT > 0 && Math.random() < dt * 26) {
      wfx(s.x - cosH * 34, s.y - sinH * 34, 'fx_twirl_02', { n: 1, speed: 30, dir: s.heading + Math.PI, spread: 0.5, s0: 22, s1: 48, life: 0.42, a: 0.8, add: true, tint: '#9fe8ff', vr: 8 });
    }
    if (s.maelstrom && Math.random() < dt * 30) {
      const m = s.maelstrom, a = Math.random() * TAU, rr0 = 60 + Math.random() * 90;
      wfx(m.x + Math.cos(a) * rr0, m.y + Math.sin(a) * rr0, 'fx_twirl_01', { n: 1, speed: 20, dir: a + Math.PI / 2, spread: 0.6, s0: 30, s1: 66, life: 0.5, a: 0.75, add: true, tint: '#9fe8ff', vr: 10 });
    }
    if (s.kraken && s.kraken.hp > 0 && Math.random() < dt * 7) {
      const lair = ISLAND_BY_ID.longvuong, a = Math.random() * TAU, rr0 = 40 + Math.random() * 150;
      wfx(lair.x + Math.cos(a) * rr0, lair.y + Math.sin(a) * rr0, 'fx_smoke_01', { n: 1, speed: 12, vx: -10, vy: -26, s0: 26, s1: 66, life: 1.6, a: 0.34, tint: '#a070e0', vr: 0.9, drag: 0.6 });
    }
  }

  function startNew(daily: boolean) {
    const today = dateKey();
    if (g.today !== today) checkDay(true);
    else checkDay(false);
    ensureWeekly(g.profile, today);
    g.profile.runSeq = (g.profile.runSeq || 0) + 1;
    const s = createGame({ diff: g.diff, daily, dailyKey: daily ? today : undefined, runId: g.profile.runSeq });
    beginRun(g.profile, s);
    const bonus = applyStartBonuses(g.profile, s);
    g.lastBonus = bonus;
    g.lastDailyDone = false;
    g.doneMeta = null; g.doneNear = null;
    g.s = s; g.lastDaily = daily; g.phase = 'play'; g.panel = 'none'; g.prev = 'none';
    g.waypoint = null; g.rumor = ''; g.floats = []; g.booms = []; g.banner = null; g.fx = [];
    g.codexCache = {}; g.anchoredNow = false; g.metaSyncT = 2.2;
    g.camX = s.x; g.camY = s.y; g.camZoom = g.touch ? 0.82 : 1;
    g.saveT = 4; g.touchHint = 7; g.tutT = 130;
    drainEvents(s);
    syncProfile(s, false);
    const gift: string[] = [];
    if (bonus.gold) gift.push(`+${bonus.gold} 🪙`);
    if (bonus.wood) gift.push(`+${bonus.wood} 🪵`);
    if (bonus.food) gift.push(`+${bonus.food} 🍞`);
    const sub = daily
      ? `Hành trình ${today} · 3 mục tiêu · thưởng ${dailyRewardXp(g.profile.streak)} XP + ${dailyRewardGold(g.profile.streak)} 🪙`
      : `${DIFF_LABEL[g.diff]} · ${titleOf(s)}${gift.length ? ` · 🎁 ${gift.join(' ')}` : ''}`;
    addBanner(daily ? `🌅 Hành trình ${today}` : '⛵ Ra khơi!', sub, 2.6, '#ffe08a');
    saveNow();
    saveProfile();
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.18, 'triangle', 0.14, undefined, 0.1);
    sfx.drone(true, 55, 0.04);
  }
  function continueGame() {
    const s = loadSave();
    if (!s) { startNew(g.lastDaily); return; }
    const today = dateKey();
    if (g.today !== today) checkDay(true);
    ensureWeekly(g.profile, today);
    const pend = applyPendingBonus(g.profile, s);
    if (!g.profile.run || g.profile.run.id !== (s.runId ?? 0) || g.profile.run.seed !== s.seed) beginRun(g.profile, s);
    g.lastDaily = !!s.daily;
    g.lastDailyDone = !!(s.daily && s.dailyKey && g.profile.dailyDone === s.dailyKey);
    g.doneMeta = null; g.doneNear = null; g.lastBonus = null;
    g.s = s; g.phase = 'play'; g.panel = 'none'; g.prev = 'none';
    g.waypoint = null; g.rumor = ''; g.floats = []; g.booms = []; g.banner = null; g.fx = [];
    g.codexCache = s.codex; g.anchoredNow = false; g.metaSyncT = 2.2;
    g.camX = s.x; g.camY = s.y; g.camZoom = g.touch ? 0.82 : 1;
    g.saveT = 5; g.touchHint = 5; g.tutT = 130;
    drainEvents(s);
    const giftParts: string[] = [];
    if (pend.gold) giftParts.push(`+${pend.gold} 🪙`);
    if (pend.wood) giftParts.push(`+${pend.wood} 🪵`);
    if (pend.food) giftParts.push(`+${pend.food} 🍞`);
    if (giftParts.length) showToast(`Quà quay lại: ${giftParts.join(' ')}`, '🎁');
    syncProfile(s, false);
    addBanner('⛵ Chào mừng trở lại!', `${titleOf(s)} · ${fmt(s.gold)} vàng · ${s.relics.length}/6 cổ vật`, 2.2, '#b8f2ff');
    saveNow();
    saveProfile();
    sfx.unlock();
    sfx.tone(440, 0.12, 'triangle', 0.14);
    sfx.drone(true, 55, 0.04);
  }
  function finishGame() {
    const s = g.s;
    if (!s) return;
    g.phase = 'done'; g.panel = 'none';
    if (g.today !== dateKey()) checkDay(false);
    const sc = gameScore(s);
    recordScore('haitrinh', sc);
    if (sc > g.best) { g.best = sc; store.set(BEST_KEY, g.best); }
    if (s.phase === 'win') { g.wins++; store.set(WINS_KEY, g.wins); }
    store.set(SAVE_KEY, '');
    g.hasSave = false;
    g.codexCache = s.codex;
    // Chốt hồ sơ thuyền trưởng: Danh vọng, thành tựu, hành trình ngày
    const res = finishRun(g.profile, s, dateKey(), Date.now());
    g.doneMeta = res;
    g.doneNear = nearestAchievement(g.profile);
    g.lastDailyDone = !!(s.daily && s.dailyKey && g.profile.dailyDone === s.dailyKey);
    saveProfile();
    notifyMeta(res.unlocked, res.rankBefore);
    if (res.daily) showToast(`Hành trình ngày hoàn tất! +${res.daily.xp} XP, +${res.daily.gold} 🪙`, '🌅');
    sfx.drone(false);
    if (s.phase === 'win') {
      [523, 659, 784, 1047, 1319].forEach((f, i) => sfx.tone(f, 0.24, 'triangle', 0.17, undefined, i * 0.12));
      g.flash = 0.8;
    } else {
      sfx.tone(180, 0.5, 'sawtooth', 0.18, 60);
      sfx.noise(0.5, 0.2, 120, 0.6);
    }
  }

  function processEvents(evs: GameEvent[]) {
    const s = g.s;
    if (!s) return;
    for (const ev of evs) {
      const v = ev.value ?? 0;
      switch (ev.t) {
        case 'fire': {
          sfx.noise(0.18, 0.13, 160, 0.7); sfx.tone(88, 0.18, 'sawtooth', 0.13, 46);
          addShake(0.16);
          const bx = s.x + Math.cos(s.heading) * 30, by = s.y + Math.sin(s.heading) * 30;
          parts.burst(bx, by, 8, { colors: ['#ffd166', '#ff8b3a', '#fff'], speed: 180, size: 4, life: 0.4 });
          wfx(bx, by, 'fx_muzzle_01', { n: 1, dir: s.heading, spread: 0.5, speed: 30, s0: 34, s1: 58, life: 0.16, a: 0.95, add: true, tint: '#ffd27a' });
          wfx(bx, by, 'fx_smoke_02', { n: 3, dir: s.heading, spread: 0.7, speed: 105, s0: 16, s1: 44, life: 0.55, a: 0.42, tint: '#dbe8ff', vr: 1.4 });
          break;
        }
        case 'ram':
          sfx.noise(0.25, 0.2, 140, 0.6); sfx.tone(70, 0.28, 'sawtooth', 0.18, 38); addShake(0.5);
          boom(s.x + Math.cos(s.heading) * 26, s.y + Math.sin(s.heading) * 26, 40, '#ffb066');
          wfx(s.x + Math.cos(s.heading) * 26, s.y + Math.sin(s.heading) * 26, 'fx_spark_02', { n: 4, speed: 190, s0: 20, s1: 46, life: 0.34, a: 0.9, add: true, tint: '#ffc27a', vr: 3 });
          wfx(s.x + Math.cos(s.heading) * 26, s.y + Math.sin(s.heading) * 26, 'fx_smoke_03', { n: 3, speed: 70, s0: 20, s1: 52, life: 0.5, a: 0.45, tint: '#cbd8ea' });
          break;
        case 'sunk': {
          sfx.noise(0.34, 0.22, 150, 0.5); sfx.tone(65, 0.36, 'sawtooth', 0.17, 32);
          addShake(0.42); addFloat(s.x, s.y - 34, `☠️ ${ev.name ?? 'Tàu địch'} +${v} 🪙`, '#ffd166', 18);
          for (let i = 0; i < 14; i++) addFloat(s.x + (Math.random() - 0.5) * 60, s.y - 20 + Math.random() * 20, '🪙', '#ffe08a', 13 + Math.random() * 4);
          // Nổ ngay tại chỗ tàu địch vừa chìm (góc nhìn thứ nhất thấy rõ ở xa)
          const ex = ev.x ?? s.x, ey = ev.y ?? s.y;
          boom(ex, ey, 78, '#ffb04a');
          wfx(ex, ey, 'fx_fire_01', { n: 4, speed: 34, s0: 56, s1: 108, life: 0.5, a: 0.92, add: true, tint: '#ffb04a', vr: 2 });
          wfx(ex, ey, 'fx_smoke_04', { n: 8, speed: 95, s0: 26, s1: 78, life: 1.0, a: 0.42, tint: '#c9d4e6', vr: 1.2, drag: 1.6 });
          wfx(ex, ey, 'fx_spark_01', { n: 4, speed: 220, s0: 18, s1: 42, life: 0.4, a: 0.95, add: true, tint: '#ffe08a', vr: 4 });
          wfx(ex, ey, 'fx_circle_01', { n: 1, speed: 0, s0: 24, s1: 120, life: 0.55, a: 0.5, add: true, tint: '#ffffff' });
          break;
        }
        case 'loot':
          if (ev.kind === 'gold') { addFloat(s.x, s.y - 30, `+${v} 🪙`, '#ffe08a', 16); wfx(s.x, s.y, 'fx_flare_01', { n: 2, speed: 60, s0: 14, s1: 30, life: 0.45, a: 0.9, add: true, tint: '#ffe08a' }); }
          else if (ev.kind === 'wood') addFloat(s.x, s.y - 30, `+${ev.amount ?? 1} 🪵`, '#d7b98a', 16);
          else if (ev.kind === 'food') addFloat(s.x, s.y - 30, `+${ev.amount ?? 1} 🍞`, '#ffd9a0', 16);
          else if (ev.kind === 'cargo') addFloat(s.x, s.y - 30, `+${ev.amount ?? 1} ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].icon} ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].name}`, '#a8f0c8', 16);
          else addFloat(s.x, s.y - 30, `+${v} 🪙`, '#ffe08a', 17);
          sfx.tone(760, 0.07, 'triangle', 0.09, 980);
          break;
        case 'relic':
          addBanner(`✨ ${ev.icon ?? '🏺'} ${ev.name ?? 'Cổ vật'}!`, `Cổ vật ${s.relics.length}/6 — ${RELIC_BY_ID[s.relics[s.relics.length - 1]]?.desc ?? ''}`, 2.6, '#ffe08a');
          g.flash = 0.7; sfx.tone(523, 0.12, 'triangle', 0.15); sfx.tone(784, 0.16, 'triangle', 0.15, undefined, 0.1); sfx.tone(1047, 0.3, 'triangle', 0.15, undefined, 0.22);
          parts.burst(s.x, s.y, 26, { colors: ['#ffe08a', '#fff', '#9fe8ff'], speed: 240, size: 5, life: 0.8 });
          wfx(s.x, s.y, 'fx_magic_02', { n: 1, speed: 0, s0: 46, s1: 130, life: 0.9, a: 0.85, add: true, tint: '#ffe08a', vr: 1.5 });
          wfx(s.x, s.y, 'fx_star_01', { n: 7, speed: 150, s0: 18, s1: 42, life: 0.7, a: 0.95, add: true, tint: '#ffe9a8', vr: 2 });
          break;
        case 'relicLocked':
          addFloat(s.x, s.y - 32, '🌕 Ngọc Long Vương chỉ hiện ban đêm (19:00–05:00)!', '#d9c8ff', 16);
          sfx.tone(200, 0.14, 'square', 0.08);
          break;
        case 'discover':
          addBanner(`🏝️ Khám phá ${ev.name ?? ''}`, `${s.counters.discovered}/${ISLANDS.length} hòn đảo — +25 XP`, 2, '#b8f2ff');
          sfx.tone(620, 0.09, 'triangle', 0.11); sfx.tone(830, 0.14, 'triangle', 0.1, undefined, 0.08);
          break;
        case 'chest':
          addFloat(s.x, s.y - 30, `🪙 +${v} · ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].icon} ×${ev.amount ?? 1}`, '#ffe08a', 18);
          sfx.tone(660, 0.08, 'triangle', 0.12); sfx.tone(990, 0.16, 'triangle', 0.11, undefined, 0.08);
          addShake(0.22);
          wfx(s.x, s.y, 'fx_star_02', { n: 5, speed: 120, s0: 16, s1: 38, life: 0.55, a: 0.95, add: true, tint: '#ffe08a', vr: 2 });
          break;
        case 'fishStart':
          if (s.fishing) wfx(s.fishing.spotX, s.fishing.spotY, 'fx_circle_01', { n: 1, speed: 0, s0: 18, s1: 54, life: 0.6, a: 0.7, add: true, tint: '#dff4ff' });
          sfx.tone(300, 0.12, 'sine', 0.08, 420); addFloat(s.x, s.y - 30, '🎣 Thả cần...', '#b8f2ff', 16); break;
        case 'fishBite':
          if (s.fishing) {
            wfx(s.fishing.spotX, s.fishing.spotY, 'fx_circle_02', { n: 1, speed: 0, s0: 20, s1: 64, life: 0.45, a: 0.9, add: true, tint: '#ffe9a8' });
            wfx(s.fishing.spotX, s.fishing.spotY, 'fx_smoke_02', { n: 2, speed: 50, s0: 16, s1: 34, life: 0.5, a: 0.5, tint: '#dff4ff' });
          }
          sfx.tone(920, 0.09, 'square', 0.1); addFloat(s.x, s.y - 30, '❗ Cá cắn!', '#ffd166', 18); break;
        case 'fishCatch': {
          const f = s.fishing;
          if (f) {
            wfx(f.spotX, f.spotY, 'fx_circle_01', { n: 1, speed: 0, s0: 26, s1: 96, life: 0.55, a: 0.8, add: true, tint: '#ffffff' });
            wfx(f.spotX, f.spotY, 'fx_smoke_03', { n: 4, speed: 110, s0: 16, s1: 42, life: 0.6, a: 0.6, tint: '#dff4ff' });
            wfx(f.spotX, f.spotY, 'fx_star_03', { n: 4, speed: 120, s0: 16, s1: 34, life: 0.6, a: 0.9, add: true, tint: '#ffe9a8' });
          }
          addFloat(s.x, s.y - 32, `${ev.icon ?? '🐟'} ${ev.name ?? 'Cá'} ${ev.text ?? ''} · +${v} 🪙`, '#a8f0c8', 18);
          sfx.tone(700, 0.08, 'triangle', 0.11); sfx.tone(940, 0.14, 'triangle', 0.11, undefined, 0.08);
          break;
        }
        case 'fishMiss':
          if (s.fishing) wfx(s.fishing.spotX, s.fishing.spotY, 'fx_circle_01', { n: 1, speed: 0, s0: 16, s1: 44, life: 0.5, a: 0.5, add: true, tint: '#cfe9ff' });
          addFloat(s.x, s.y - 30, 'Cá thoát mất rồi...', '#ff9aa8', 16); sfx.tone(210, 0.16, 'triangle', 0.1, 140); break;
        case 'skill':
          addFloat(s.x, s.y - 36, `✨ ${ev.name ?? 'Kỹ năng'}!`, '#c8b8ff', 18); addShake(0.2);
          wfx(s.x, s.y, 'fx_twirl_02', { n: 4, speed: 120, s0: 26, s1: 64, life: 0.55, a: 0.9, add: true, tint: ev.name === 'Bão Đạn' ? '#ffd27a' : '#9fe8ff', vr: 6 });
          sfx.tone(520, 0.1, 'sawtooth', 0.1, 880); break;
        case 'levelup':
          addBanner(`⬆️ Cấp ${ev.level ?? s.level} — ${titleOf(s)}`, `Máu tối đa ${shipMaxHp(s)} · sát thương ${cannonDmgOf(s).toFixed(1)}`, 2.4, '#a8f0c8');
          g.flash = 0.6; addShake(0.25);
          sfx.tone(523, 0.12, 'triangle', 0.13); sfx.tone(659, 0.12, 'triangle', 0.13, undefined, 0.09); sfx.tone(880, 0.24, 'triangle', 0.13, undefined, 0.18);
          parts.burst(s.x, s.y, 20, { colors: ['#a8f0c8', '#ffe08a', '#fff'], speed: 210, size: 4, life: 0.7 });
          wfx(s.x, s.y, 'fx_magic_01', { n: 1, speed: 0, s0: 50, s1: 120, life: 0.8, a: 0.85, add: true, tint: '#a8f0c8', vr: 2 });
          wfx(s.x, s.y, 'fx_star_02', { n: 6, speed: 140, s0: 16, s1: 40, life: 0.65, a: 0.95, add: true, tint: '#ffe08a', vr: 2 });
          break;
        case 'quest':
          addBanner(`📜 ${ev.text ?? 'Hoàn thành nhiệm vụ'}`, v > 0 ? `Thưởng +${v} vàng` : 'Tiến trình huyền thoại', 2.6, '#ffe08a');
          sfx.tone(660, 0.1, 'triangle', 0.12); sfx.tone(880, 0.18, 'triangle', 0.12, undefined, 0.09);
          wfx(s.x, s.y, 'fx_star_04', { n: 4, speed: 110, s0: 16, s1: 36, life: 0.6, a: 0.9, add: true, tint: '#ffe08a' });
          break;
        case 'port': {
          g.panel = 'port'; g.prev = 'none'; g.portId = ev.id ?? 'binhminh'; g.tab = 'market'; g.rumor = '';
          g.s!.speed *= 0.1;
          sfx.unlock(); sfx.tone(440, 0.09, 'triangle', 0.1); sfx.tone(660, 0.12, 'triangle', 0.1, undefined, 0.07);
          saveNow();
          break;
        }
        case 'board':
          addBanner(`🪜 Đổ bộ thành công!`, `Chiếm ${ev.name ?? 'tàu địch'} + thưởng`, 1.8, '#ffd166'); addShake(0.3);
          wfx(s.x, s.y, 'fx_star_02', { n: 5, speed: 140, s0: 16, s1: 40, life: 0.55, a: 0.9, add: true, tint: '#ffd166' });
          break;
        case 'boardFail':
          addFloat(s.x, s.y - 32, 'Tàu địch còn >30% máu mới đổ bộ được!', '#ff9aa8', 15); sfx.tone(170, 0.1, 'square', 0.08); break;
        case 'noGold':
          addFloat(s.x, s.y - 32, 'Thiếu vàng!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'noStock':
          addFloat(s.x, s.y - 32, 'Cảng hết hàng rồi!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'cargoFull':
          addFloat(s.x, s.y - 32, 'Khoang hàng đã đầy!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'noMaterial':
          addFloat(s.x, s.y - 32, 'Thiếu gỗ hoặc vàng!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'crewFull':
          addFloat(s.x, s.y - 32, 'Thủy thủ đoàn đã đủ 6 người!', '#ff9aa8', 16); sfx.tone(160, 0.1, 'square', 0.08); break;
        case 'buy':
          sfx.tone(600, 0.06, 'triangle', 0.09); addFloat(s.x, s.y - 30, `Mua ${ev.amount ?? 1} ${GOOD_BY_ID[(ev.good ?? 'vai') as GoodId].icon} −${v} 🪙`, '#ffd9a0', 15, false); break;
        case 'sell':
          sfx.tone(760, 0.07, 'triangle', 0.1); break;
        case 'upgrade':
          sfx.tone(520, 0.1, 'triangle', 0.12); sfx.tone(780, 0.16, 'triangle', 0.12, undefined, 0.08); break;
        case 'repair':
          sfx.tone(620, 0.09, 'sine', 0.11); sfx.tone(820, 0.13, 'sine', 0.1, undefined, 0.07); break;
        case 'crew':
          sfx.tone(480, 0.1, 'triangle', 0.1); break;
        case 'provision':
          sfx.tone(560, 0.07, 'triangle', 0.09); break;
        case 'bountyClear':
          sfx.tone(440, 0.1, 'triangle', 0.11); sfx.tone(660, 0.16, 'triangle', 0.11, undefined, 0.08); break;
        case 'boost':
          sfx.noise(0.22, 0.12, 500, 0.6);
          wfx(s.x - Math.cos(s.heading) * 28, s.y - Math.sin(s.heading) * 28, 'fx_twirl_01', { n: 2, speed: 60, s0: 26, s1: 54, life: 0.5, a: 0.85, add: true, tint: '#9fe8ff', vr: 8 });
          break;
        case 'hit': {
          sfx.noise(0.12, 0.12, 220, 0.7); addShake(ev.kind === 'rock' ? 0.34 : 0.2);
          g.flash = Math.max(g.flash, ev.kind === 'rock' ? 0.22 : 0.14);
          wfx(s.x, s.y, 'fx_spark_03', { n: 3, speed: 170, s0: 16, s1: 38, life: 0.32, a: 0.9, add: true, tint: '#ffb07a', vr: 4 });
          wfx(s.x, s.y, 'fx_smoke_01', { n: 2, speed: 50, s0: 16, s1: 36, life: 0.45, a: 0.45, tint: '#cdd6e4' });
          if (ev.kind === 'rock') {
            sfx.tone(64, 0.26, 'sawtooth', 0.14, 34);
            addFloat(s.x, s.y - 36, `💥 Đá ngầm −${v} HP`, '#ffb370', 17);
          } else if (ev.kind === 'heat') {
            addFloat(s.x, s.y - 36, `🔥 Sức nóng −${v} HP`, '#ff9a6b', 15);
          } else if (ev.kind === 'lightning') {
            addFloat(s.x, s.y - 36, `⚡ Sét đánh −${v} HP`, '#fff2a8', 16);
          } else {
            addFloat(s.x, s.y - 36, `−${v} HP`, '#ff8f9c', 16);
          }
          break;
        }
        case 'weather':
          addFloat(W / 2, 96, `${weatherIcon(s.weather)} ${ev.text ?? WEATHER_LABEL[s.weather]}`, '#cfe9ff', 16, false);
          sfx.noise(0.3, 0.08, 380, 0.4);
          break;
        case 'night':
          sfx.tone(330, 0.3, 'sine', 0.07, 220); break;
        case 'dawn': {
          const wages = v;
          addBanner('🌅 Bình minh', `Trả lương thủy thủ −${wages} 🪙 · lương thực ${Math.max(0, s.food)}`, 2, '#ffe3a8');
          sfx.tone(392, 0.14, 'sine', 0.1); sfx.tone(523, 0.24, 'sine', 0.1, undefined, 0.12);
          break;
        }
        case 'noWage':
          addFloat(s.x, s.y - 32, 'Thiếu vàng trả lương — tinh thần giảm!', '#ff9aa8', 15); break;
        case 'lightning':
          g.lightning = 0.55; addShake(0.28);
          sfx.noise(0.4, 0.16, 90, 0.5);
          if (ev.x !== undefined && ev.y !== undefined) {
            boom(ev.x, ev.y, 70, '#dff3ff');
            wfx(ev.x, ev.y, 'fx_spark_01', { n: 3, speed: 120, s0: 40, s1: 90, life: 0.35, a: 0.95, add: true, tint: '#dff3ff', vr: 4 });
            wfx(ev.x, ev.y, 'fx_light_02', { n: 1, speed: 0, s0: 60, s1: 130, life: 0.4, a: 0.8, add: true, tint: '#cfe9ff' });
          }
          break;
        case 'hunter':
          addBanner('🏹 Thợ săn tiền thưởng truy nã bạn!', `Truy nã ${s.bountyStars}★ — trả vàng ở cảng để xóa`, 2.2, '#ffb3b8');
          sfx.tone(150, 0.3, 'sawtooth', 0.12, 100); break;
        case 'wanted':
          addFloat(s.x, s.y - 34, `⭐ Truy nã ${v} sao`, '#ffb347', 17); break;
        case 'merchantFlee':
          addFloat(s.x, s.y - 30, '💰 Tàu buôn bỏ chạy!', '#ffe08a', 16);
          wfx(s.x, s.y, 'fx_smoke_03', { n: 3, speed: 80, s0: 18, s1: 44, life: 0.55, a: 0.45, tint: '#e8e2d2' });
          break;
        case 'boss': {
          addBanner(`☠️ ${ev.name ?? 'Trùm'} xuất hiện!`, ev.name === 'Kraken' ? 'Đánh vào lõi — né mực độc và xúc tu' : 'Hạ gục Thuyền Trưởng Bóng Đêm để nhận thưởng lớn', 2.8, '#ff9aa8');
          addShake(0.55); g.flash = 0.35;
          sfx.tone(70, 0.6, 'sawtooth', 0.16, 42); sfx.noise(0.5, 0.14, 100, 0.6);
          const lair = ISLAND_BY_ID.longvuong;
          const bx = ev.name === 'Kraken' ? lair.x : s.x, by = ev.name === 'Kraken' ? lair.y : s.y;
          wfx(bx, by, 'fx_twirl_03', { n: 4, speed: 130, s0: 44, s1: 120, life: 0.9, a: 0.85, add: true, tint: '#c58cff', vr: 6 });
          wfx(bx, by, 'fx_smoke_04', { n: 4, speed: 70, s0: 40, s1: 110, life: 1.1, a: 0.4, tint: '#7a5aa8', vr: 1.5 });
          break;
        }
        case 'bossDown':
          addBanner(`☠️ Hạ gục ${ev.name ?? 'trùm'}!`, `Thưởng +${v} 🪙`, 2.4, '#ffd166');
          g.flash = 0.6; addShake(0.6); sfx.tone(98, 0.4, 'sawtooth', 0.16, 50);
          for (let i = 0; i < 20; i++) addFloat(s.x + (Math.random() - 0.5) * 80, s.y - 20 + Math.random() * 30, '🪙', '#ffe08a', 14 + Math.random() * 5);
          {
            const ex = ev.x ?? s.x, ey = ev.y ?? s.y;
            boom(ex, ey, 96, '#ffe08a');
            wfx(ex, ey, 'fx_magic_02', { n: 1, speed: 0, s0: 50, s1: 150, life: 1, a: 0.85, add: true, tint: '#ffe08a', vr: 2 });
            wfx(ex, ey, 'fx_star_01', { n: 8, speed: 190, s0: 20, s1: 52, life: 0.8, a: 0.95, add: true, tint: '#ffe08a', vr: 3 });
          }
          break;
        case 'krakenRage': {
          addBanner('🐙 Kraken cuồng nộ!', 'Pha 2: xúc tu nhanh hơn, mực độc dày đặc', 2.2, '#ff9aa8');
          addShake(0.7); g.flash = 0.4; sfx.tone(58, 0.7, 'sawtooth', 0.18, 30);
          const lair = ISLAND_BY_ID.longvuong;
          wfx(lair.x, lair.y, 'fx_fire_01', { n: 3, speed: 60, s0: 70, s1: 150, life: 0.6, a: 0.85, add: true, tint: '#ff6a8a', vr: 2 });
          wfx(lair.x, lair.y, 'fx_circle_01', { n: 1, speed: 0, s0: 80, s1: 260, life: 0.7, a: 0.6, add: true, tint: '#ff9ab8' });
          break;
        }
        case 'krakenDead': {
          g.flash = 1; addShake(0.9); sfx.noise(0.8, 0.24, 80, 0.5); sfx.tone(73, 0.9, 'sawtooth', 0.2, 36);
          const lair = ISLAND_BY_ID.longvuong;
          wfx(lair.x, lair.y, 'fx_fire_01', { n: 5, speed: 150, s0: 70, s1: 160, life: 0.7, a: 0.95, add: true, tint: '#ffb04a', vr: 3 });
          wfx(lair.x, lair.y, 'fx_smoke_04', { n: 8, speed: 140, s0: 40, s1: 130, life: 1.3, a: 0.5, tint: '#9a8ac8', vr: 2, drag: 1.4 });
          wfx(lair.x, lair.y, 'fx_magic_01', { n: 2, speed: 50, s0: 80, s1: 200, life: 1.1, a: 0.9, add: true, tint: '#c58cff', vr: 3 });
          break;
        }
        case 'hint':
          addFloat(W / 2, 100, ev.text ?? '', '#d9c8ff', 16, false); break;
        case 'dead':
          break;
        default:
          break;
      }
    }
  }

  const tabs = ['market', 'shipyard', 'tavern', 'bounty'] as const;
  const upgKeys: UpgradeKey[] = ['hull', 'sail', 'cannon', 'cargo'];
  const setKeys: (keyof Settings)[] = ['sound', 'shake', 'reduce', 'post'];

  function closeCodex() {
    if (g.codexFrom === 'menu') g.panel = 'none';
    else if (g.codexFrom === 'pause') g.panel = 'pause';
    else { g.panel = 'none'; saveNow(); }
  }
  function openCodex(from: 'menu' | 'pause' | 'none') {
    g.codexFrom = from; g.panel = 'codex'; g.codexGroup = 'world';
    sfx.tone(480, 0.06, 'triangle', 0.09);
  }
  function handleCodex() {
    if (st.pressed.has('Escape') || st.pressed.has('c')) { closeCodex(); return; }
    for (const c of st.clicks) {
      if (inRect(R.codexClose, c.x, c.y)) { closeCodex(); return; }
      if (g.codexFrom === 'menu' && inRect(R.panelClose, c.x, c.y)) { closeCodex(); return; }
      for (let i = 0; i < GROUPS.length; i++) {
        if (inRect(R.codexTab(i), c.x, c.y)) {
          g.codexGroup = GROUPS[i].id;
          sfx.tone(520, 0.05, 'triangle', 0.07);
          return;
        }
      }
    }
  }
  function handleSettings() {
    if (st.pressed.has('Escape')) { g.panel = g.setPrev; return; }
    for (const c of st.clicks) {
      if (inRect(R.setClose, c.x, c.y)) { g.panel = g.setPrev; sfx.tone(420, 0.06, 'triangle', 0.08); return; }
      for (let i = 0; i < setKeys.length; i++) {
        if (inRect(R.setRow(i), c.x, c.y)) {
          const k = setKeys[i];
          g.settings[k] = !g.settings[k];
          applySettings();
          sfx.tone(g.settings[k] ? 620 : 300, 0.07, 'triangle', 0.09);
          return;
        }
      }
    }
  }
  function handleMap() {
    if (st.pressed.has('Escape') || st.pressed.has('b') || st.pressed.has('Escape')) { g.panel = 'none'; saveNow(); return; }
    for (const c of st.clicks) {
      if (inRect(R.mapClose, c.x, c.y)) { g.panel = 'none'; saveNow(); return; }
      const s = g.s;
      if (s && c.x >= MAP.x && c.x <= MAP.x + MAP.s && c.y >= MAP.y && c.y <= MAP.y + MAP.s) {
        g.waypoint = {
          x: clamp((c.x - MAP.x) / MAP.s, 0, 1) * WORLD,
          y: clamp((c.y - MAP.y) / MAP.s, 0, 1) * WORLD,
        };
        sfx.tone(640, 0.07, 'triangle', 0.1);
        addFloat(c.x, c.y - 14, '📍 Điểm mốc', '#ffe08a', 14, false);
      }
    }
  }
  function handlePort() {
    const s = g.s;
    if (!s) return;
    if (st.pressed.has('Escape') || st.pressed.has('e')) { g.panel = 'none'; saveNow(); sfx.tone(380, 0.06, 'triangle', 0.08); return; }
    const pid = g.portId;
    for (const c of st.clicks) {
      if (inRect(R.panelClose, c.x, c.y)) { g.panel = 'none'; saveNow(); sfx.tone(380, 0.06, 'triangle', 0.08); return; }
      for (let i = 0; i < tabs.length; i++) {
        if (inRect(R.portTab(i), c.x, c.y)) { g.tab = tabs[i]; g.rumor = ''; sfx.tone(470, 0.05, 'triangle', 0.08); }
      }
      if (g.tab === 'market') {
        for (let i = 0; i < GOODS.length; i++) {
          const gd = GOODS[i];
          if (inRect(R.rowBuy(i), c.x, c.y)) buyGood(s, pid, gd.id, 1);
          else if (inRect(R.rowSell(i), c.x, c.y)) sellGood(s, pid, gd.id, 1);
          else if (inRect(R.rowSellAll(i), c.x, c.y)) {
            const q = s.cargo[gd.id];
            if (q > 0) sellGood(s, pid, gd.id, q);
          }
        }
      } else if (g.tab === 'shipyard') {
        for (let i = 0; i < upgKeys.length; i++) if (inRect(R.upgBtn(i), c.x, c.y)) upgradeShip(s, upgKeys[i]);
        if (inRect(R.repair, c.x, c.y)) repairAtPort(s);
        else if (inRect(R.hire, c.x, c.y)) hireCrew(s);
        else if (inRect(R.fine, c.x, c.y)) payBounty(s);
        else if (inRect(R.buyFood, c.x, c.y)) buyProvision(s, 'food', 1);
        else if (inRect(R.buyWood, c.x, c.y)) buyProvision(s, 'wood', 1);
      } else if (g.tab === 'tavern') {
        if (inRect(R.rumorBtn, c.x, c.y)) {
          g.rumor = getRumor(s);
          if (!s.codex['quest-rumors']) { s.codex['quest-rumors'] = 1; s.events.push({ t: 'feature', id: 'quest-rumors' }); }
          sfx.tone(520, 0.08, 'triangle', 0.09);
        } else if (inRect(R.tavernHire, c.x, c.y)) hireCrew(s);
      } else if (g.tab === 'bounty') {
        for (let i = 0; i < 3; i++) if (inRect(R.bountyClaim(i), c.x, c.y)) claimBounty(s, i);
      }
    }
    processEvents(drainEvents(s));
  }
  function openCaptain(from: CapFrom, tab: CapTab = 'overview') {
    g.capFrom = from; g.capTab = tab; g.panel = 'captain';
    sfx.unlock(); sfx.tone(500, 0.06, 'triangle', 0.09);
  }
  function closeCaptain() {
    g.panel = g.capFrom === 'pause' ? 'pause' : 'none';
    if (g.capFrom === 'play') saveNow();
    sfx.tone(400, 0.06, 'triangle', 0.08);
  }
  function handleCaptain() {
    if (st.pressed.has('Escape') || st.pressed.has('h')) { closeCaptain(); return; }
    const tabs: CapTab[] = ['overview', 'ach', 'collection'];
    for (const c of st.clicks) {
      if (inRect(R.capClose, c.x, c.y)) { closeCaptain(); return; }
      for (let i = 0; i < tabs.length; i++) {
        if (inRect(R.capTab(i), c.x, c.y)) {
          g.capTab = tabs[i];
          sfx.tone(520, 0.05, 'triangle', 0.07);
          return;
        }
      }
      if (g.capTab === 'overview') {
        const today = dateKey();
        for (let i = 0; i < 3; i++) {
          if (inRect(R.capClaim(i), c.x, c.y)) {
            const r0 = rankOf(g.profile).idx;
            const res = claimWeekly(g.profile, i, today, Date.now());
            if (res) {
              saveProfile();
              showToast(`Nhận thưởng tuần: ${res.def.name} — +${res.xp} XP, +${res.gold} 🪙`, res.def.icon);
              celebrate('HOÀN TẤT THỬ THÁCH TUẦN!', `${res.def.icon} ${res.def.name} — +${res.xp} XP, +${res.gold} 🪙`, '🎯');
              notifyMeta(res.unlocked, r0);
              sfx.unlock();
              sfx.tone(660, 0.08, 'triangle', 0.1); sfx.tone(880, 0.14, 'triangle', 0.1, undefined, 0.08);
            } else {
              sfx.tone(220, 0.08, 'triangle', 0.07);
            }
            return;
          }
        }
      }
    }
  }
  function handleMenu() {
    for (const c of st.clicks) {
      if (g.panel === 'codex') return;
      if (inRect(R.profileMenu, c.x, c.y) || inRect(R.profileLeft, c.x, c.y) || inRect(R.profileCenter, c.x, c.y)) { openCaptain('menu', 'overview'); return; }
      for (let i = 0; i < 3; i++) {
        if (inRect(R.diffChip(i), c.x, c.y)) {
          applyDiff((['easy', 'normal', 'hard'] as Diff[])[i]);
          sfx.unlock(); sfx.tone(520 + i * 80, 0.07, 'triangle', 0.09);
        }
      }
      if (inRect(R.play, c.x, c.y)) { if (g.hasSave) continueGame(); else startNew(false); return; }
      if (inRect(R.fresh, c.x, c.y)) { startNew(false); return; }
      if (inRect(R.daily, c.x, c.y)) { startNew(true); return; }
      if (inRect(R.codexMenu, c.x, c.y)) { sfx.unlock(); openCodex('menu'); return; }
      if (inRect(R.settingsMenu, c.x, c.y)) { g.setPrev = 'none'; g.panel = 'settings'; sfx.unlock(); sfx.tone(460, 0.06, 'triangle', 0.08); return; }
    }
  }
  function handlePause() {
    if (st.pressed.has('Escape') || st.pressed.has('p')) { g.panel = 'none'; sfx.tone(420, 0.06, 'triangle', 0.08); return; }
    if (st.pressed.has('c')) { openCodex('pause'); return; }
    if (st.pressed.has('h')) { openCaptain('pause', 'overview'); return; }
    for (const c of st.clicks) {
      if (inRect(R.pauseResume, c.x, c.y)) { g.panel = 'none'; sfx.tone(520, 0.06, 'triangle', 0.09); return; }
      if (inRect(R.pauseCodex, c.x, c.y)) { openCodex('pause'); return; }
      if (inRect(R.pauseCaptain, c.x, c.y)) { openCaptain('pause', 'overview'); return; }
      if (inRect(R.pauseSettings, c.x, c.y)) { g.setPrev = 'pause'; g.panel = 'settings'; sfx.tone(460, 0.06, 'triangle', 0.08); return; }
      if (inRect(R.pauseMenu, c.x, c.y)) {
        saveNow();
        g.phase = 'menu'; g.panel = 'none'; g.s = null;
        g.hasSave = !!loadSave();
        sfx.drone(false); sfx.tone(320, 0.12, 'triangle', 0.1);
        return;
      }
    }
  }
  function handleDone() {
    if (st.pressed.has('h')) { openCaptain('done', 'overview'); return; }
    for (const c of st.clicks) {
      if (inRect(R.doneProfile, c.x, c.y)) { openCaptain('done', 'overview'); return; }
      if (inRect(R.doneAgain, c.x, c.y)) { startNew(g.lastDaily); return; }
      if (inRect(R.doneMenu, c.x, c.y)) { g.phase = 'menu'; g.panel = 'none'; g.s = null; g.hasSave = !!loadSave(); sfx.tone(360, 0.1, 'triangle', 0.09); return; }
    }
  }

  const stop = runLoop((dt, t) => {
    g.time += dt;
    g.menuT += dt;
    g.flash = Math.max(0, g.flash - dt * 2.2);
    g.celebrateT = Math.max(0, g.celebrateT - dt);
    g.lightning = Math.max(0, g.lightning - dt * 2.4);
    g.shake = Math.max(0, g.shake - dt * 3);
    g.touchHint = Math.max(0, g.touchHint - dt);
    g.tutT = Math.max(0, g.tutT - dt);
    // tạm dừng đồng hồ banner khi dải chúc mừng đang chiếm giữa màn hình (hai dải không chồng nhau)
    if (g.banner && g.celebrateT <= 0.01) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
    parts.update(dt);
    updateFx(g.fx, dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i]; f.life -= dt;
      if (f.world) f.y -= dt * 26;
      if (f.life <= 0) g.floats.splice(i, 1);
    }
    for (let i = g.booms.length - 1; i >= 0; i--) {
      g.booms[i].t += dt;
      if (g.booms[i].t >= g.booms[i].max) g.booms.splice(i, 1);
    }
    const px = st.ptr.x, py = st.ptr.y;
    const clicked = (r: Rect) => st.clicks.some((c) => inRect(r, c.x, c.y));
    const key = (k: string) => st.pressed.has(k);

    if (g.phase === 'menu') {
      g.menuS.hour = 9 + Math.sin(g.menuT * 0.03) * 0.9;
      g.menuS.night = false;
      if (g.panel === 'codex') handleCodex();
      else if (g.panel === 'settings') handleSettings();
      else if (g.panel === 'captain') handleCaptain();
      else handleMenu();
    } else if (g.phase === 'play' && g.s) {
      const s = g.s;
      if (g.panel === 'none') {
        let throttle = 0, turn = 0;
        if (s.phase === 'playing') {
          if (st.keys.has('w') || st.keys.has('ArrowUp')) throttle += 1;
          if (st.keys.has('s') || st.keys.has('ArrowDown')) throttle -= 1;
          if (st.keys.has('a') || st.keys.has('ArrowLeft')) turn -= 1;
          if (st.keys.has('d') || st.keys.has('ArrowRight')) turn += 1;
          let boost = st.keys.has('Shift'), anchor = st.keys.has('x');
          g.anchoredNow = anchor;
          if (g.touch && st.ptr.down) {
            const p = st.ptr;
            if (inRect(T.left, p.x, p.y)) turn -= 1;
            if (inRect(T.right, p.x, p.y)) turn += 1;
            if (inRect(T.sail, p.x, p.y)) throttle = 1;
            if (inRect(T.boost, p.x, p.y)) boost = true;
            if (inRect(T.anchor, p.x, p.y)) anchor = true;
            if (inRect(T.fire, p.x, p.y)) fireAuto(s);
          }
          if (key('e')) interact(s);
          if (key(' ')) fireAuto(s);
          if (key('q')) useBarrage(s);
          if (key('t')) useWhirl(s);
          if (key('r')) useRepair(s);
          if (key('b')) { g.panel = 'map'; drainEvents(s); }
          else if (key('c')) openCodex('none');
          else if (key('h')) { g.capFrom = 'play'; g.capTab = 'overview'; g.panel = 'captain'; drainEvents(s); sfx.unlock(); sfx.tone(500, 0.06, 'triangle', 0.09); }
          else if (key('p') || key('Escape')) { g.panel = 'pause'; drainEvents(s); }
          const sx = g.shake > 0 && settings.shake && !settings.reduce ? (Math.random() - 0.5) * 18 * g.shake : 0;
          const sy = g.shake > 0 && settings.shake && !settings.reduce ? (Math.random() - 0.5) * 18 * g.shake : 0;
          for (const c of st.clicks) {
            if (g.panel !== 'none') break;
            if (g.touch) {
              if (inRect(T.fire, c.x, c.y)) { fireAuto(s); continue; }
              if (inRect(T.interact, c.x, c.y)) { interact(s); continue; }
              if (promptRect && inRect(promptRect, c.x, c.y)) { interact(s); continue; }
              if (inRect(T.q, c.x, c.y)) { useBarrage(s); continue; }
              if (inRect(T.t, c.x, c.y)) { useWhirl(s); continue; }
              if (inRect(T.r, c.x, c.y)) { useRepair(s); continue; }
              if (inRect(T.anchor, c.x, c.y) || inRect(T.boost, c.x, c.y) || inRect(T.sail, c.x, c.y) || inRect(T.left, c.x, c.y) || inRect(T.right, c.x, c.y)) continue;
            }
            if (inRect(R.hudMap, c.x, c.y)) { g.panel = 'map'; continue; }
            if (inRect(R.hudCodex, c.x, c.y)) { openCodex('none'); continue; }
            if (inRect(R.hudPause, c.x, c.y)) { g.panel = 'pause'; continue; }
            if (inRect(R.hudProfile, c.x, c.y)) { openCaptain('play', 'overview'); continue; }
            if (inRect(R.minimap, c.x, c.y)) { g.panel = 'map'; continue; }
            const ang = s.heading + Math.atan2(c.x - W / 2 - sx, 620);
            fireAt(s, ang);
          }
          if (g.panel === 'none') {
            update(s, dt, { throttle, turn, anchor, boost });
            processEvents(drainEvents(s));
            ambientFx(dt);
            g.metaSyncT -= dt;
            if (g.metaSyncT <= 0) { g.metaSyncT = 2.2; syncProfile(s, true); }
            if ((s.phase as string) === 'win' || (s.phase as string) === 'dead') {
              finishGame();
            } else {
              // Camera nhìn trước theo hướng tàu chạy (look-ahead) để thấy sớm đảo/đá/địch
              const look = 0.16 + Math.min(1, Math.abs(s.speed) / 250) * 0.16;
              const tx = s.x + Math.cos(s.heading) * s.speed * look;
              const ty = s.y + Math.sin(s.heading) * s.speed * look;
              const k = Math.min(1, dt * 4.5);
              g.camX = lerp(g.camX, tx, k);
              g.camY = lerp(g.camY, ty, k);
              g.camZoom = lerp(g.camZoom, g.touch ? 0.82 : 1, Math.min(1, dt * 3));
              g.saveT -= dt;
              if (g.saveT <= 0) { g.saveT = 5; saveNow(); }
            }
          }
        } else {
          finishGame();
        }
      } else if (g.panel === 'port') handlePort();
      else if (g.panel === 'codex') handleCodex();
      else if (g.panel === 'map') handleMap();
      else if (g.panel === 'pause') handlePause();
      else if (g.panel === 'settings') handleSettings();
      else if (g.panel === 'captain') handleCaptain();
    } else if (g.phase === 'done' && g.s) {
      if (g.panel === 'settings') handleSettings();
      else if (g.panel === 'captain') handleCaptain();
      else handleDone();
    }

    drawAll(ctx, g, st, t, parts, px, py);
    if (g.settings.post) {
      const menuPhase = g.phase === 'menu';
      fx.render(t, {
        bloom: menuPhase ? (g.settings.reduce ? 0.12 : 0.34) : (g.settings.reduce ? 0.16 : 0.46),
        chroma: g.settings.reduce ? 0 : 0.22,
        grain: g.settings.reduce ? 0.02 : 0.04,
        vig: menuPhase ? 0.24 : 0.18,
      });
    }
    st.endFrame();
  });

  return () => {
    saveNow();
    stop();
    sfx.drone(false);
    fx.dispose();
    st.destroy();
  };
}

// ---------- Vẽ thế giới ----------
function weatherIcon(w: Weather): string {
  return w === 'clear' ? '☀️' : w === 'windy' ? '💨' : w === 'rain' ? '🌧️' : w === 'fog' ? '🌫️' : '⛈️';
}
// Chiếu một điểm thế giới lên màn hình (góc nhìn thứ nhất)
function screenOf(g: UIState, x: number, y: number): { x: number; y: number } {
  const s = g.s ?? g.menuS;
  const p = fpScreen(s, x, y, 40);
  return { x: p.x, y: p.y };
}

function drawWorld(ctx: Ctx, g: UIState, s: HS, t: number, parts: Particles) {
  const shakeOn = g.shake > 0 && g.settings.shake && !g.settings.reduce;
  const shx = shakeOn ? (Math.random() - 0.5) * 18 * g.shake : 0;
  const shy = shakeOn ? (Math.random() - 0.5) * 18 * g.shake : 0;
  const env = envOf(s, g.settings.reduce);
  drawFirstPerson(ctx, s, t, env, {
    reduce: g.settings.reduce, lightning: g.lightning, windDir: s.windDir,
    shakeX: shx, shakeY: shy,     showLabels: g.phase !== 'menu', anchored: g.anchoredNow, touch: g.touch,
    fx: g.fx, parts: parts.ps, booms: g.booms,
  });
}

// Tàu nhỏ nhìn ngang cho khung xem trước ở xưởng đóng tàu
function drawMiniShip(ctx: Ctx, x: number, y: number, t: number) {
  const L = 150;
  const bob = Math.sin(t * 1.6) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(4,14,30,.4)';
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.62, 8, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.66, 9, 0, 0, TAU); ctx.stroke();
  const hg = ctx.createLinearGradient(0, -30, 0, 0);
  hg.addColorStop(0, '#7a5230'); hg.addColorStop(1, '#3a2414');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-L * 0.52, 0); ctx.quadraticCurveTo(-L * 0.56, -22, -L * 0.4, -30);
  ctx.lineTo(L * 0.34, -30); ctx.quadraticCurveTo(L * 0.56, -20, L * 0.58, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8463c'; ctx.fillRect(-L * 0.5, -27, L * 0.88, 4);
  ctx.fillStyle = '#5a3a20'; ctx.fillRect(-L * 0.5, -50, L * 0.22, 22);
  for (const m of [{ x: -0.14, h: 0.92, w: 0.32 }, { x: 0.16, h: 0.8, w: 0.26 }]) {
    const mx = m.x * L, top = -L * m.h;
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx, -28); ctx.lineTo(mx, top); ctx.stroke();
    const sw = L * m.w, sh = L * (m.h - 0.34) * 0.62, bill = Math.sin(t * 1.8 + mx) * 3;
    ctx.fillStyle = '#f2e6c8';
    ctx.beginPath();
    ctx.moveTo(mx - sw * 0.1, top + 8);
    ctx.quadraticCurveTo(mx + sw * 0.62 + bill, top + 8 + sh * 0.35, mx + sw * 0.5 + bill, top + 8 + sh);
    ctx.lineTo(mx - sw * 0.5, top + 8 + sh);
    ctx.quadraticCurveTo(mx - sw * 0.56, top + 8 + sh * 0.45, mx - sw * 0.1, top + 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,40,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();
}

// ---------- HUD, bản đồ nhỏ, câu cá, nút chạm ----------
// Biểu tượng Khiên Chuỗi vẽ bằng vector (không phụ thuộc font emoji): đầy = xanh sáng, trống = chìm.
function drawShieldGlyph(ctx: Ctx, cx: number, cy: number, s: number, owned: boolean) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s * 0.84, cy - s * 0.6);
  ctx.lineTo(cx + s * 0.84, cy + s * 0.1);
  ctx.quadraticCurveTo(cx + s * 0.84, cy + s * 0.72, cx, cy + s);
  ctx.quadraticCurveTo(cx - s * 0.84, cy + s * 0.72, cx - s * 0.84, cy + s * 0.1);
  ctx.lineTo(cx - s * 0.84, cy - s * 0.6);
  ctx.closePath();
  if (owned) {
    const g = ctx.createLinearGradient(cx, cy - s, cx, cy + s);
    g.addColorStop(0, '#f4fcff'); g.addColorStop(1, '#86bfff');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(226,244,255,.95)'; ctx.lineWidth = 1; ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(92,118,188,.28)'; ctx.fill();
    ctx.strokeStyle = 'rgba(128,154,220,.42)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}

// Thẻ thuyền trưởng ở góc phải HUD (bấm để mở Hồ sơ): chuỗi ngày + Khiên Chuỗi + lộ trình 7 ngày
// + việc nên làm tiếp theo; khi còn bước Tân thủ thì phần dưới thay bằng danh sách bước thực tế.
function drawHudProfileCard(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const r = R.hudProfile, hov = inRect(r, px, py);
  glass(ctx, r.x, r.y, r.w, r.h, 14, {
    top: hov ? 'rgba(54,78,168,.9)' : 'rgba(24,36,82,.8)', fill: hov ? 'rgba(22,36,100,.8)' : 'rgba(9,15,38,.76)',
    bottom: 'rgba(5,9,24,.9)', border: hov ? 'rgba(180,220,255,.6)' : 'rgba(140,176,250,.26)', shadow: 12,
  });
  const p = g.profile, today = dateKey(), rk = rankOf(p), rm = roadmap7(p, today), wk = weeklyView(p, today);
  const x0 = r.x + 12, x1 = r.x + r.w - 12, iw = x1 - x0;
  ctx.save();
  ctx.textBaseline = 'middle';
  // --- Hàng 1: chuỗi + Khiên Chuỗi + hạng ---
  ctx.textAlign = 'left';
  ctx.font = `800 12.5px ${FONT}`; ctx.fillStyle = '#ffd98a';
  const stTxt = `🔥 ${p.streak} ngày`;
  ctx.fillText(stTxt, x0, r.y + 17);
  const sw = ctx.measureText(stTxt).width;
  for (let i = 0; i < rm.maxShields; i++) {
    const sx = x0 + sw + 7 + i * 17;
    rr(ctx, sx, r.y + 8, 14, 17, 5);
    const owned = i < rm.shields;
    ctx.fillStyle = owned ? 'rgba(52,104,190,.85)' : 'rgba(22,34,76,.72)'; ctx.fill();
    ctx.strokeStyle = owned ? 'rgba(150,206,255,.8)' : 'rgba(118,146,214,.32)'; ctx.lineWidth = 1; ctx.stroke();
    drawShieldGlyph(ctx, sx + 7, r.y + 16.5, 4.3, owned);
  }
  ctx.textAlign = 'right';
  ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#bfe0ff';
  ctx.fillText(`${rk.def.icon} ${rk.def.name}`, x1, r.y + 17, Math.max(40, iw - sw - 46));

  // --- Hàng 2: lộ trình 7 ngày trong vòng chuỗi ---
  const gap = 3, segW = (iw - gap * 6) / 7, segY = r.y + 30, segH = 8;
  for (let i = 0; i < rm.days.length; i++) {
    const d = rm.days[i], sx = x0 + i * (segW + gap);
    const done = d.state === 'done', cur = d.state === 'today' || (d.state === 'done' && d.day === rm.cycleDay && rm.touchedToday);
    rr(ctx, sx, segY, segW, segH, 4);
    if (done) {
      const sg = ctx.createLinearGradient(sx, 0, sx + segW, 0);
      sg.addColorStop(0, '#ffd166'); sg.addColorStop(1, d.shield ? '#9fe8ff' : '#ffb347');
      ctx.fillStyle = sg; ctx.fill();
      ctx.strokeStyle = cur ? 'rgba(255,246,214,.95)' : 'rgba(255,224,150,.5)'; ctx.lineWidth = cur ? 1.6 : 1; ctx.stroke();
    } else if (cur) {
      const pu = 0.5 + 0.5 * Math.sin(t * 3.2);
      ctx.fillStyle = `rgba(110,190,255,${0.34 + pu * 0.22})`; ctx.fill();
      ctx.strokeStyle = 'rgba(180,228,255,.85)'; ctx.lineWidth = 1.4; ctx.stroke();
    } else {
      ctx.fillStyle = d.shield ? 'rgba(88,112,186,.36)' : 'rgba(96,118,186,.24)'; ctx.fill();
      ctx.strokeStyle = d.shield ? 'rgba(160,200,255,.42)' : 'rgba(130,154,220,.2)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // --- Hàng 3: việc nên làm tiếp theo ---
  const na: NextAction = nextBestAction(p, s, today);
  const ny = r.y + 43, nh = 50;
  rr(ctx, x0, ny, iw, nh, 10);
  const ng = ctx.createLinearGradient(x0, ny, x0, ny + nh);
  ng.addColorStop(0, 'rgba(46,66,140,.72)'); ng.addColorStop(1, 'rgba(22,32,80,.78)');
  ctx.fillStyle = ng; ctx.fill();
  ctx.strokeStyle = na.tag === 'weekly' ? 'rgba(156,240,196,.62)' : 'rgba(255,214,120,.4)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.font = '18px serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(na.icon, x0 + 9, ny + nh / 2 + 1);
  const tx = x0 + 32, tw = iw - 38;
  ctx.font = `800 11px ${FONT}`; ctx.fillStyle = '#fff2cf';
  ctx.fillText(na.title, tx, ny + 11, tw);
  ctx.font = `600 9.5px ${FONT}`; ctx.fillStyle = 'rgba(204,220,255,.86)';
  const dl = wrapLines(ctx, na.detail, tw).slice(0, 2);
  if (dl.length <= 1) ctx.fillText(dl[0] ?? '', tx, ny + 29, tw);
  else { ctx.fillText(dl[0], tx, ny + 25, tw); ctx.fillText(dl[1], tx, ny + 37, tw); }

  // --- Hàng 4: Tân thủ (nếu còn bước) hoặc tổng quan tuần / hôm nay ---
  const c = s.codex;
  const steps: [boolean, string][] = [
    [!!c['ctrl-sail'], g.touch ? '◀ ▶ ⛵: ra khơi & lái tàu' : 'W/A/D: giương buồm & lái'],
    [!!c['combat-broadside'], g.touch ? '💥: bắn pháo vào địch' : 'Space/chuột: bắn pháo'],
    [!!c['ctrl-boost'], g.touch ? '💨: tăng tốc (2 giây)' : 'Shift: tăng tốc (2 giây)'],
    [!!(c['port-dock'] || c['dig-treasure'] || c['fish-minigame']), g.touch ? '👆: cập bến · câu · đào' : 'E: cập bến · câu cá · đào kho'],
  ];
  const tutDone = steps.filter((q) => q[0]).length;
  const showTut = g.tutT > 0 && tutDone < steps.length;
  const by = r.y + 99;
  ctx.textAlign = 'left';
  if (showTut) {
    const a = clamp(Math.min(g.tutT / 0.8, (130 - g.tutT) / 0.5), 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * a;
    ctx.font = `800 10.5px ${FONT}`; ctx.fillStyle = '#ffe3a0';
    ctx.fillText(`🧭 Tân thủ · ${tutDone}/${steps.length}`, x0, by + 6);
    ctx.textAlign = 'right'; ctx.font = `600 9.5px ${FONT}`; ctx.fillStyle = 'rgba(190,214,255,.7)';
    ctx.fillText(g.touch ? '🗺️ 📚 ⏸️' : 'B · C · P', x1, by + 6);
    ctx.textAlign = 'left';
    // chỉ hiện các bước chưa xong (tối đa 4 dòng) để không rối
    const open = steps.filter((q) => !q[0]).slice(0, 4);
    for (let i = 0; i < open.length; i++) {
      const yy = by + 20 + i * 11.0;
      ctx.font = `800 10px ${FONT}`; ctx.fillStyle = 'rgba(150,176,228,.8)';
      ctx.fillText('○', x0 + 1, yy);
      ctx.font = `600 10px ${FONT}`; ctx.fillStyle = '#eaf1ff';
      ctx.fillText(open[i][1], x0 + 13, yy, iw - 14);
    }
    ctx.restore();
  } else {
    ctx.font = `800 10.5px ${FONT}`; ctx.fillStyle = '#ffe08a';
    const wDone = wk.items.filter((i) => i.done).length;
    ctx.fillText('🎯 Thử thách tuần', x0, by + 6);
    ctx.textAlign = 'right'; ctx.font = `700 10px ${FONT}`;
    ctx.fillStyle = wk.claimable > 0 ? '#9df5c0' : 'rgba(190,214,250,.84)';
    ctx.fillText(wk.claimable > 0 ? `${wDone}/3 · 🎁 chờ nhận!` : `${wDone}/3 · còn ${wk.daysLeft} ngày`, x1, by + 6);
    ctx.textAlign = 'left';
    const nw = wk.items.filter((i) => !i.done).sort((a, b) => (b.cur / b.def.need) - (a.cur / a.def.need))[0];
    const wItem = nw ?? wk.items.find((i) => i.done && !i.claimed) ?? wk.items[0];
    if (wItem) {
      ctx.font = '13px serif'; ctx.fillText(wItem.def.icon, x0, by + 21);
      ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = wItem.claimed ? 'rgba(180,220,200,.75)' : '#f2f6ff';
      ctx.fillText(wItem.def.name, x0 + 18, by + 21, iw - 62);
      ctx.textAlign = 'right'; ctx.font = `800 10px ${FONT}`; ctx.fillStyle = wItem.done ? '#9df5c0' : '#ffe08a';
      ctx.fillText(`${wItem.cur}/${wItem.def.need}`, x1, by + 21);
      ctx.textAlign = 'left';
      rr(ctx, x0, by + 29, iw, 5, 2.5); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      if (wItem.cur > 0) { rr(ctx, x0 + 1, by + 30, Math.max(3, (iw - 2) * clamp(wItem.cur / wItem.def.need, 0, 1)), 3, 1.5); ctx.fillStyle = wItem.claimed ? '#8ef0b0' : '#ffd166'; ctx.fill(); }
    }
    const dDone = p.dailyDone === today;
    const liveDaily = !!(s.daily && s.dailyKey === today && !dDone);
    const dv = liveDaily ? dailyProgress(s, today, p.streak) : null;
    ctx.font = `700 10px ${FONT}`; ctx.fillStyle = dDone ? '#9df5c0' : '#dbe6ff';
    ctx.fillText(dDone ? '🌅 Hôm nay hoàn tất ✓ — hẹn ngày mai!' : liveDaily ? `🌅 Hành trình ${dv!.doneCount}/3 mục tiêu` : `🌅 Hàng Ngày: thưởng +${dailyRewardXp(p.streak)} XP, +${dailyRewardGold(p.streak)} 🪙`, x0, by + 45, iw);
    if (liveDaily) {
      rr(ctx, x0, by + 51, iw, 4, 2); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      if (dv!.doneCount > 0) { rr(ctx, x0 + 1, by + 52, Math.max(3, (iw - 2) * clamp(dv!.doneCount / 3, 0, 1)), 2, 1); ctx.fillStyle = '#ffd166'; ctx.fill(); }
    }
  }
  ctx.restore();
}

function drawHud(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const maxHp = shipMaxHp(s);
  const hpP = clamp(s.hp / maxHp, 0, 1);
  const xpP = clamp(s.xp / xpNeed(s.level), 0, 1);
  glass(ctx, 12, 10, 504, 68, 16, { shadow: 12 });
  // Huy hiệu cấp
  ctx.save();
  ctx.translate(46, 44);
  ctx.fillStyle = 'rgba(8,14,34,.85)';
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#7fe3ff'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + TAU * xpP); ctx.stroke();
  ctx.fillStyle = '#ffe08a';
  ctx.font = `900 20px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(s.level), 0, 1);
  ctx.restore();
  // Tên & danh hiệu
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  let titleFs = 14.5;
  const titleTxt = `Thuyền trưởng · ${titleOf(s)}`;
  ctx.font = `800 ${titleFs}px ${FONT}`;
  while (ctx.measureText(titleTxt).width > 182 && titleFs > 10) { titleFs -= 0.5; ctx.font = `800 ${titleFs}px ${FONT}`; }
  ctx.fillStyle = '#ffe8a3';
  ctx.fillText(titleTxt, 78, 27);
  ctx.textAlign = 'right';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`Lv.${s.level}`, 294, 27);
  ctx.textAlign = 'left';
  // Thanh máu
  rr(ctx, 78, 40, 216, 14, 7); ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.fill();
  if (hpP > 0) {
    const hg = ctx.createLinearGradient(78, 0, 294, 0);
    hg.addColorStop(0, hpP < 0.3 ? '#ff5f6d' : '#ff8a5c'); hg.addColorStop(1, hpP < 0.3 ? '#ff9a6b' : '#ffe08a');
    rr(ctx, 79, 41, 214 * hpP, 12, 6); ctx.fillStyle = hg; ctx.fill();
  }
  ctx.font = `700 10.5px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.ceil(s.hp)} / ${maxHp}`, 186, 48);
  // XP
  rr(ctx, 78, 59, 216, 5, 2.5); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  if (xpP > 0) { rr(ctx, 79, 60, 214 * xpP, 3, 1.5); ctx.fillStyle = '#7fe3ff'; ctx.fill(); }
  // Tài nguyên (cỡ lớn, tương phản rõ hơn)
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = '#ffe08a'; ctx.fillText(`🪙 ${fmt(s.gold)}`, 302, 25);
  ctx.fillStyle = '#a8f0c8'; ctx.fillText(`📦 ${cargoUsed(s)}/${cargoCapOf(s)}`, 392, 25);
  ctx.fillStyle = '#e3c69a'; ctx.fillText(`🪵 ${s.wood}`, 302, 49);
  ctx.fillStyle = '#ffd9a0'; ctx.fillText(`🍞 ${s.food}`, 356, 49);
  ctx.fillStyle = '#cfe0ff'; ctx.fillText(`👥 ${s.crew}/6`, 398, 49);
  ctx.fillStyle = '#ffb3c8'; ctx.fillText(`💪 ${s.morale}`, 452, 49);
  ctx.restore();

  // Cổ vật: chưa có thì 1 pill gọn thay vì 6 ô khoá trông như nút hỏng
  const ownedRelics = RELICS.filter((rl) => hasRelic(s, rl.id)).length;
  if (ownedRelics === 0) {
    glass(ctx, 14, 85, 114, 27, 12, { fill: 'rgba(10,16,36,.55)', bottom: 'rgba(6,10,26,.62)', shadow: 6 });
    ctx.save(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = 'rgba(214,224,250,.84)';
    ctx.fillText('🔒 Cổ vật 0/6', 26, 99);
    ctx.restore();
  } else {
    for (let i = 0; i < RELICS.length; i++) {
      const rl = RELICS[i], own = hasRelic(s, rl.id);
      const x = 14 + i * 33, y = 85;
      ctx.save();
      rr(ctx, x, y, 29, 29, 8);
      ctx.fillStyle = own ? 'rgba(80,64,20,.8)' : 'rgba(10,16,36,.55)';
      ctx.fill();
      ctx.strokeStyle = own ? 'rgba(255,214,110,.85)' : 'rgba(140,160,220,.2)';
      ctx.lineWidth = 1.2; ctx.stroke();
      ctx.font = own ? '17px serif' : '10px serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = own ? 1 : 0.42;
      ctx.fillText(own ? rl.icon : '🔒', x + 14.5, y + 15.5);
      ctx.restore();
    }
  }

  // Đồng hồ + thời tiết + gió
  glass(ctx, 530, 10, 330, 42, 14, { shadow: 10 });
  const hh = Math.floor(s.hour), mm = Math.floor((s.hour % 1) * 60);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = s.night ? '#b8c8ff' : '#fff2c4';
  ctx.fillText(`${s.night ? '🌙' : '🌅'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, 546, 32);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(`${weatherIcon(s.weather)} ${WEATHER_LABEL[s.weather]}`, 636, 32);
  // Mũi tên gió
  ctx.save();
  ctx.translate(780, 31);
  ctx.rotate(s.windDir);
  ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(4, -5); ctx.moveTo(10, 0); ctx.lineTo(4, 5); ctx.stroke();
  ctx.restore();
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#bfe6ff';
  ctx.fillText(`${Math.round(s.windPower * 100)}%`, 798, 32);
  ctx.restore();
  if (s.bountyStars > 0) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = '#ffb347';
    ctx.shadowColor = '#ff6b3d'; ctx.shadowBlur = 10;
    ctx.fillText(`${'⭐'.repeat(s.bountyStars)} Truy nã ${s.bountyStars} sao`, 695, 66);
    ctx.restore();
  }
  // Thanh máu trùm
  const lair = ISLAND_BY_ID.longvuong;
  if (s.kraken) {
    const k = s.kraken, pct = clamp(k.hp / k.maxHp, 0, 1);
    const bx = 438, by = 86, bw = 500, bh = 20;
    ctx.save();
    rr(ctx, bx, by, bw, bh, 10); ctx.fillStyle = 'rgba(8,6,24,.82)'; ctx.fill();
    if (pct > 0) {
      const kg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      kg.addColorStop(0, k.phase === 2 ? '#ff5f6d' : '#b06bff'); kg.addColorStop(1, k.phase === 2 ? '#ffb347' : '#7fe3ff');
      rr(ctx, bx + 2, by + 2, (bw - 4) * pct, bh - 4, 8); ctx.fillStyle = kg; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(210,180,255,.65)'; ctx.lineWidth = 1.5; rr(ctx, bx, by, bw, bh, 10); ctx.stroke();
    ctx.font = `900 12.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(`🐙 KRAKEN${k.phase === 2 ? ' · CUỒNG NỘ' : ''}  ${Math.ceil(k.hp)}/${k.maxHp}`, bx + bw / 2, by + bh / 2 + 1);
    ctx.restore();
  } else {
    const cap = s.enemies.find((e) => e.kind === 'captain' && e.provoked);
    if (cap) {
      const pct = clamp(cap.hp / cap.maxHp, 0, 1);
      const bx = 438, by = 86, bw = 500, bh = 20;
      ctx.save();
      rr(ctx, bx, by, bw, bh, 10); ctx.fillStyle = 'rgba(14,6,16,.82)'; ctx.fill();
      if (pct > 0) {
        const kg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        kg.addColorStop(0, '#8b3dff'); kg.addColorStop(1, '#ffb347');
        rr(ctx, bx + 2, by + 2, (bw - 4) * pct, bh - 4, 8); ctx.fillStyle = kg; ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,200,140,.6)'; ctx.lineWidth = 1.5; rr(ctx, bx, by, bw, bh, 10); ctx.stroke();
      ctx.font = `900 12.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(`☠️ THUYỀN TRƯỞNG BÓNG ĐÊM  ${Math.ceil(cap.hp)}/${cap.maxHp}`, bx + bw / 2, by + bh / 2 + 1);
      ctx.restore();
    }
  }
  // Nút HUD
  const hb = (r: Rect, ic: string, hover: boolean) => {
    glass(ctx, r.x, r.y, r.w, r.h, 11, { top: hover ? 'rgba(80,110,220,.8)' : 'rgba(24,34,78,.8)', fill: hover ? 'rgba(40,60,160,.8)' : 'rgba(12,18,44,.74)', bottom: 'rgba(6,10,26,.86)', shadow: 8 });
    ctx.save(); ctx.font = '18px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ic, r.x + r.w / 2, r.y + r.h / 2 + 1); ctx.restore();
  };
  hb(R.hudMap, '🗺️', inRect(R.hudMap, px, py));
  hb(R.hudCodex, '📚', inRect(R.hudCodex, px, py));
  hb(R.hudPause, '⏸️', inRect(R.hudPause, px, py));
  // Thẻ thuyền trưởng gọn: chuỗi + Khiên Chuỗi + lộ trình 7 ngày + việc nên làm tiếp theo (+ Tân thủ)
  drawHudProfileCard(ctx, g, s, t, px, py);
  drawMinimap(ctx, g, s, t, px, py);
  drawQuestTracker(ctx, g, s);
}

function drawMinimap(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const r = R.minimap;
  const hov = inRect(r, px, py);
  glass(ctx, r.x, r.y, r.w, r.h, 14, {
    top: hov ? 'rgba(54,84,170,.9)' : 'rgba(20,34,72,.86)', fill: 'rgba(8,18,42,.82)', bottom: 'rgba(4,10,26,.9)',
    border: hov ? 'rgba(170,220,255,.6)' : 'rgba(140,190,255,.28)', shadow: 14,
  });
  const pad = 9, mw = r.w - pad * 2, sc = mw / WORLD;
  const mx = r.x + pad, my = r.y + pad;
  ctx.save();
  ctx.beginPath(); rr(ctx, mx, my, mw, mw, 9); ctx.clip();
  // Nền hải đồ: xanh đêm + vòng sáng tâm
  const bg = ctx.createLinearGradient(mx, my, mx, my + mw);
  bg.addColorStop(0, 'rgba(12,46,82,.95)'); bg.addColorStop(0.6, 'rgba(7,26,58,.96)'); bg.addColorStop(1, 'rgba(4,14,36,.98)');
  ctx.fillStyle = bg; ctx.fillRect(mx, my, mw, mw);
  const ccx = mx + mw * 0.52, ccy = my + mw * 0.48;
  const rad = ctx.createRadialGradient(ccx, ccy, 4, ccx, ccy, mw * 0.62);
  rad.addColorStop(0, 'rgba(90,170,220,.16)'); rad.addColorStop(1, 'rgba(90,170,220,0)');
  ctx.fillStyle = rad; ctx.fillRect(mx, my, mw, mw);
  // Đường gió (rhumb lines) mờ + lưới kinh vĩ tuyến
  ctx.strokeStyle = 'rgba(150,205,255,.07)'; ctx.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(ccx - Math.cos(an) * mw, ccy - Math.sin(an) * mw);
    ctx.lineTo(ccx + Math.cos(an) * mw, ccy + Math.sin(an) * mw);
    ctx.stroke();
  }
  const cs = mw / 25;
  ctx.strokeStyle = 'rgba(150,205,255,.1)';
  for (let q = 1; q < 5; q++) {
    const gx = mx + (mw * q) / 5, gy = my + (mw * q) / 5;
    ctx.beginPath(); ctx.moveTo(gx, my); ctx.lineTo(gx, my + mw); ctx.moveTo(mx, gy); ctx.lineTo(mx + mw, gy); ctx.stroke();
  }
  // Ô đã khám phá
  for (let gy = 0; gy < 25; gy++) for (let gx = 0; gx < 25; gx++) {
    if (!s.explored[gy * 25 + gx]) continue;
    const al = 0.12 + 0.05 * Math.sin(t * 0.6 + gx * 0.5 + gy * 0.4);
    ctx.fillStyle = `rgba(120,214,232,${al})`;
    ctx.fillRect(mx + gx * cs, my + gy * cs, cs + 0.6, cs + 0.6);
  }
  // Điểm câu (chấm nước nhỏ)
  for (const sp of FISH_SPOTS) {
    ctx.fillStyle = 'rgba(150,236,255,.5)';
    ctx.beginPath(); ctx.arc(mx + sp.x * sc, my + sp.y * sc, 1.4, 0, TAU); ctx.fill();
  }
  // Đảo: đốm đất liền + viền sáng
  for (const isl of ISLANDS) {
    const ix = mx + isl.x * sc, iy = my + isl.y * sc;
    const known = s.discovered[isl.id] || s.mapRevealed;
    const rad0 = Math.max(3.2, isl.r * sc * 1.22);
    if (!known) {
      ctx.strokeStyle = 'rgba(170,185,210,.34)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(ix, iy, 2.4, 0, TAU); ctx.stroke();
      continue;
    }
    const col = IPAL[isl.kind];
    const glow = ctx.createRadialGradient(ix, iy, 0.5, ix, iy, rad0 * 2.2);
    glow.addColorStop(0, col.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ix, iy, rad0 * 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = col.top;
    ctx.beginPath(); ctx.ellipse(ix, iy, rad0 * 1.15, rad0, 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = col.sand;
    ctx.beginPath(); ctx.ellipse(ix - rad0 * 0.25, iy - rad0 * 0.25, rad0 * 0.62, rad0 * 0.5, 0.3, 0, TAU); ctx.fill();
    if (isl.port) {
      ctx.strokeStyle = 'rgba(160,238,255,.85)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(ix, iy, rad0 + 2.4, 0, TAU); ctx.stroke();
    }
    if (isl.relic && !hasRelic(s, isl.relic)) {
      ctx.fillStyle = `rgba(255,224,130,${0.55 + 0.4 * Math.sin(t * 2.4 + isl.x)})`;
      ctx.beginPath(); ctx.arc(ix, iy, 1.5, 0, TAU); ctx.fill();
    }
  }
  const compass = hasRelic(s, 'compass') || s.mapRevealed;
  if (compass) {
    for (const c of s.chests) {
      if (c.opened) continue;
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8;
      const cx = mx + c.x * sc, cy = my + c.y * sc;
      ctx.beginPath(); ctx.moveTo(cx - 3.2, cy - 3.2); ctx.lineTo(cx + 3.2, cy + 3.2); ctx.moveTo(cx + 3.2, cy - 3.2); ctx.lineTo(cx - 3.2, cy + 3.2); ctx.stroke();
    }
  }
  // Tàu địch
  for (const e of s.enemies) {
    const ex = mx + e.x * sc, ey = my + e.y * sc;
    if (ex < mx - 2 || ex > mx + mw + 2 || ey < my - 2 || ey > my + mw + 2) continue;
    const col = e.kind === 'merchant' ? '#ffe08a' : e.kind === 'tentacle' ? '#c58cff' : '#ff6b6b';
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(6,12,26,.8)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  if (s.kraken) {
    const lx = mx + ISLAND_BY_ID.longvuong.x * sc, ly = my + ISLAND_BY_ID.longvuong.y * sc;
    ctx.strokeStyle = `rgba(200,120,255,${0.6 + 0.4 * Math.sin(t * 4)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lx, ly, 7, 0, TAU); ctx.stroke();
  }
  if (g.waypoint) {
    const wx = mx + g.waypoint.x * sc, wy = my + g.waypoint.y * sc;
    const pr = (t * 0.8) % 1;
    ctx.strokeStyle = `rgba(255,224,138,${1 - pr})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(wx, wy, 3 + pr * 7, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffe08a';
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.2, -2.2, 4.4, 4.4); ctx.restore();
  }
  // Tàu người chơi + vòng tầm nhìn
  const pxm = mx + s.x * sc, pym = my + s.y * sc;
  ctx.strokeStyle = 'rgba(127,227,255,.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(pxm, pym, 430 * sc, 0, TAU); ctx.stroke();
  const vg = ctx.createRadialGradient(pxm, pym, 1, pxm, pym, 20);
  vg.addColorStop(0, 'rgba(127,227,255,.34)'); vg.addColorStop(1, 'rgba(127,227,255,0)');
  ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(pxm, pym, 20, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(pxm, pym); ctx.rotate(s.heading);
  ctx.fillStyle = '#fff';
  ctx.shadowColor = '#7fe3ff'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4.5, -4.2); ctx.lineTo(-2.2, 0); ctx.lineTo(-4.5, 4.2); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Hoa gió nhỏ ở góc trên phải
  const rx0 = mx + mw - 17, ry0 = my + 18;
  ctx.save();
  ctx.strokeStyle = 'rgba(196,228,255,.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(rx0, ry0, 10, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,224,138,.9)';
  ctx.beginPath(); ctx.moveTo(rx0, ry0 - 9); ctx.lineTo(rx0 + 2.6, ry0); ctx.lineTo(rx0 - 2.6, ry0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(200,230,255,.6)';
  ctx.beginPath(); ctx.moveTo(rx0, ry0 + 9); ctx.lineTo(rx0 + 2.2, ry0); ctx.lineTo(rx0 - 2.2, ry0); ctx.closePath(); ctx.fill();
  ctx.font = `800 8px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(214,236,255,.8)'; ctx.fillText('B', rx0, ry0 - 15);
  ctx.restore();
  // Viền trong
  ctx.strokeStyle = 'rgba(150,200,255,.22)'; ctx.lineWidth = 1;
  rr(ctx, mx + 0.5, my + 0.5, mw - 1, mw - 1, 8); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.font = `700 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,12,28,.78)';
  rr(ctx, r.x + 18, r.y + r.h - 26, r.w - 36, 18, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,255,.24)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#d6ecff';
  ctx.fillText(`${g.touch ? 'Hải đồ' : 'Hải đồ · B'}  (${fmt(s.x)}, ${fmt(s.y)})`, r.x + r.w / 2, r.y + r.h - 17);
  ctx.restore();
}

function drawQuestTracker(ctx: Ctx, g: UIState, s: HS) {
  const x = 12, y = g.touch ? 124 : 612, w = g.touch ? 392 : 436, h = 94;
  glass(ctx, x, y, w, h, 14, { shadow: 10, top: 'rgba(40,52,104,.72)', fill: 'rgba(10,16,40,.66)', bottom: 'rgba(5,8,22,.78)' });
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const txt = questText(s);
  const parts = txt.split(' — ');
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = '#ffe08a';
  ctx.fillText((parts[0] ?? txt).slice(0, 58), x + 14, y + 19);
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = '#dbe6ff';
  ctx.fillText((parts[1] ?? '').slice(0, 62), x + 14, y + 36);
  const mp = mainProgress(s);
  rr(ctx, x + 14, y + 46, w - 28, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  if (mp.cur > 0 && mp.need > 0) { rr(ctx, x + 15, y + 47, (w - 30) * clamp(mp.cur / mp.need, 0, 1), 4, 2); ctx.fillStyle = '#ffd166'; ctx.fill(); }
  // Nhiệm vụ phụ
  const sq = s.sideQuests.map((q) => `${q.done ? '✅' : '▫️'} ${q.name}`).join('   ');
  ctx.font = `600 11.5px ${FONT}`;
  ctx.fillStyle = '#bfe6d0';
  ctx.fillText(sq.slice(0, 64), x + 14, y + 66);
  // Treo thưởng đầu tiên chưa xong
  const b = s.bounties.find((bb) => bb.prog < bb.need) ?? s.bounties[0];
  if (b) {
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`📋 ${b.label} (${Math.min(b.prog, b.need)}/${b.need}) · +${b.gold}🪙`, x + 14, y + 82);
  }
  ctx.restore();
}

let promptRect: Rect | null = null;
function drawPrompt(ctx: Ctx, g: UIState, s: HS) {
  promptRect = null;
  if (s.fishing || s.phase !== 'playing') return;
  let text = '';
  let hot = false;
  const kb = g.touch ? 'Dùng' : 'E';
  for (const e of s.enemies) {
    if (!ENEMY_DEFS[e.kind].hostile) continue;
    if (dist(s.x, s.y, e.x, e.y) < 100) {
      if (e.hp <= e.maxHp * 0.3) { text = `🪜 ${kb}: Đổ bộ ${ENEMY_DEFS[e.kind].name}!`; hot = true; }
      else text = '⚔️ Đánh tới <30% máu để đổ bộ tàu địch';
      break;
    }
  }
  if (!text) {
    for (const isl of ISLANDS) {
      if (!isl.relic || hasRelic(s, isl.relic)) continue;
      if (dist(s.x, s.y, isl.x, isl.y) > isl.r + 105) continue;
      const rl = RELIC_BY_ID[isl.relic];
      if (isl.relic === 'pearl' && !isNight(s.hour)) { text = '🌙 Cổ vật chỉ hiện ban đêm (19:00–05:00)'; }
      else { text = `${kb}: Thu thập ${rl.icon} ${rl.name}`; hot = true; }
      break;
    }
  }
  if (!text) {
    for (const c of s.chests) {
      if (c.opened || dist(s.x, s.y, c.x, c.y) > 72) continue;
      text = `⛏️ ${kb}: Đào kho báu`; hot = true; break;
    }
  }
  if (!text) {
    for (const isl of ISLANDS) {
      if (!isl.port || dist(s.x, s.y, isl.x, isl.y) > isl.r + 115) continue;
      text = `⚓ ${kb}: Cập bến ${isl.name}`; hot = true; break;
    }
  }
  if (!text) {
    const sp = fishSpotNear(s, 95);
    if (sp) { text = `🎣 ${kb}: Câu cá tại ${sp.name}`; hot = true; }
  }
  if (!text) return;
  const y = g.touch ? 484 : 598;
  ctx.save();
  ctx.font = `700 14px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = tw + 44;
  if (g.touch) promptRect = { x: W / 2 - bw / 2, y: y - 18, w: bw, h: 36 };
  glass(ctx, W / 2 - bw / 2, y - 18, bw, 36, 18, {
    top: hot ? 'rgba(70,98,200,.86)' : 'rgba(30,40,90,.8)', fill: hot ? 'rgba(30,46,130,.82)' : 'rgba(12,18,44,.74)',
    bottom: 'rgba(6,10,26,.86)', shadow: 12, border: hot ? 'rgba(180,214,255,.7)' : 'rgba(140,170,255,.32)',
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = hot ? '#fff8dc' : '#c8d6f5';
  ctx.fillText(text, W / 2, y + 1);
  ctx.restore();
}

function drawFishUI(ctx: Ctx, g: UIState, s: HS, t: number) {
  const f = s.fishing;
  if (!f) return;
  const w = 452, h = 96, x = W / 2 - w / 2, y = g.touch ? 420 : 598;
  glass(ctx, x, y, w, h, 16, { top: 'rgba(34,62,120,.88)', fill: 'rgba(12,22,52,.86)', bottom: 'rgba(6,10,26,.92)', border: 'rgba(140,220,255,.5)', shadow: 14 });
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fd = FISH_BY_ID[f.fishId];
  ctx.font = `800 16px ${FONT}`;
  if (f.phase === 'wait') {
    ctx.fillStyle = '#d5ecff';
    const dots = '.'.repeat(1 + (Math.floor(t * 3) % 3));
    ctx.fillText(`🎣 ${fd.icon} Chờ cá cắn${dots}`, W / 2, y + 34);
    ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(200,220,255,.8)';
    ctx.fillText('Thả cần tại điểm câu — kiên nhẫn nhé thuyền trưởng', W / 2, y + 62);
  } else if (f.phase === 'hook') {
    const p = 0.6 + 0.4 * Math.sin(t * 14);
    ctx.fillStyle = `rgb(255,${Math.round(150 + 80 * p)},${Math.round(70 + 40 * p)})`;
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText(`❗ CÁ CẮN!  ${fd.icon}`, W / 2, y + 30);
    ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#ffe8a8';
    ctx.fillText(g.touch ? 'Chạm nút Dùng (👆) để giật cần ngay!' : 'Nhấn E để giật cần ngay!', W / 2, y + 60);
    rr(ctx, x + 30, y + 78, w - 60, 6, 3); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
    rr(ctx, x + 30, y + 78, (w - 60) * clamp(1 - f.t / 1.5, 0, 1), 6, 3); ctx.fillStyle = '#ff9f5a'; ctx.fill();
  } else {
    ctx.fillStyle = '#e8f6ff';
    ctx.fillText(`${fd.icon} Giật cần! Canh kim trong vùng xanh rồi ${g.touch ? 'chạm nút Dùng (👆)' : 'nhấn E'}`, W / 2, y + 22);
    const bx = x + 34, bw = w - 68, by = y + 44, bh = 18;
    rr(ctx, bx, by, bw, bh, 9); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
    const zx = bx + clamp(f.zm - 0.2, 0, 1) * bw, zw = Math.min(0.4, 1) * bw;
    rr(ctx, zx, by + 1, zw, bh - 2, 8); ctx.fillStyle = 'rgba(110,235,150,.8)'; ctx.fill();
    const mxp = bx + clamp(f.zc, 0, 1) * bw;
    const inZone = Math.abs(f.zc - f.zm) <= 0.2;
    ctx.fillStyle = inZone ? '#fff' : '#ffd166';
    ctx.shadowColor = inZone ? '#7bffa8' : '#ffb347'; ctx.shadowBlur = 12;
    rr(ctx, mxp - 3.5, by - 5, 7, bh + 10, 3.5); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(220,235,255,.85)';
    ctx.fillText(g.touch ? 'Chạm nút Dùng (👆) khi kim nằm trên vạch xanh' : 'Nhấn E khi kim nằm trên vạch xanh', W / 2, y + 79);
  }
  ctx.restore();
}

function drawTouchUI(ctx: Ctx, g: UIState, s: HS, t: number, st: Stage) {
  const p = st.ptr;
  const btn = (r: Rect, icon: string, label: string, o: { active?: boolean; sub?: string; cd?: number; lock?: boolean; color?: string } = {}) => {
    const active = !!o.active;
    ctx.save();
    ctx.globalAlpha = o.lock ? 0.42 : 1;
    glass(ctx, r.x, r.y, r.w, r.h, 14, {
      top: active ? 'rgba(88,124,232,.85)' : 'rgba(26,38,84,.78)',
      fill: active ? 'rgba(44,66,160,.82)' : 'rgba(12,18,44,.68)',
      bottom: 'rgba(5,9,24,.86)', shadow: 8,
      border: active ? 'rgba(190,220,255,.85)' : 'rgba(150,180,255,.36)',
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${r.h > 60 ? 23 : 18}px serif`;
    ctx.fillStyle = '#fff';
    ctx.fillText(o.lock ? '🔒' : (o.cd ?? 0) > 0 ? '⏳' : icon, r.x + r.w / 2, r.y + r.h * (label ? 0.38 : 0.5));
    if (label) {
      ctx.font = `800 ${r.h > 60 ? 12.5 : 11}px ${FONT}`;
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(4,8,20,.75)'; ctx.lineJoin = 'round';
      const ly = r.y + r.h - 13;
      ctx.strokeText(label, r.x + r.w / 2, ly);
      ctx.fillStyle = 'rgba(240,246,255,.96)';
      ctx.fillText(label, r.x + r.w / 2, ly);
    }
    if ((o.cd ?? 0) > 0) {
      ctx.font = `900 15px ${FONT}`; ctx.fillStyle = '#ffe08a';
      ctx.fillText(String(Math.ceil(o.cd ?? 0)), r.x + r.w / 2, r.y + r.h * 0.38);
    }
    if (o.sub) {
      ctx.font = `700 9px ${FONT}`; ctx.fillStyle = 'rgba(190,215,255,.7)';
      ctx.fillText(o.sub, r.x + r.w - 10, r.y + 9);
    }
    ctx.restore();
  };
  const hid = (r: Rect) => inRect(r, p.x, p.y);
  const dn = (r: Rect) => p.down && hid(r);
  btn(T.left, '◀', 'Lái trái', { active: dn(T.left) });
  btn(T.right, '▶', 'Lái phải', { active: dn(T.right) });
  btn(T.q, '🌠', 'Bão', { active: dn(T.q), cd: s.qCd, lock: !hasRelic(s, 'stormdrum') });
  btn(T.t, '🌪️', 'Xoáy', { active: dn(T.t), cd: s.tCd, lock: !hasRelic(s, 'trident') });
  btn(T.r, '🩹', 'Vá', { active: dn(T.r), cd: s.rCd });
  btn(T.anchor, '⚓', 'Neo', { active: dn(T.anchor) });
  btn(T.boost, '💨', 'Tăng', { active: dn(T.boost) });
  btn(T.fire, '💥', 'Bắn', { active: dn(T.fire) });
  btn(T.sail, '⛵', 'Buồm', { active: dn(T.sail) });
  btn(T.interact, '👆', 'Dùng', { active: hid(T.interact) && p.down });
  if (g.touchHint > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(g.touchHint, 0, 1);
    ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const hint = 'Giữ ◀ ▶ để lái · Giữ ⛵ để ra khơi · 💥 bắn · Dùng tương tác';
    const tw = ctx.measureText(hint).width;
    rr(ctx, W / 2 - tw / 2 - 18, 74, tw + 36, 32, 16);
    ctx.fillStyle = 'rgba(6,14,36,.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,130,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fff2c4';
    ctx.fillText(hint, W / 2, 90);
    ctx.restore();
  }
}

function drawBanner(ctx: Ctx, g: UIState, t: number) {
  const b = g.banner;
  if (!b || g.celebrateT > 0.01) return;
  const a = clamp(Math.min(b.t / 0.28, (b.max - b.t) / 0.22), 0, 1);
  const y = g.touch ? 156 : 168;
  ctx.save();
  ctx.globalAlpha = a;
  const rise = (1 - clamp(b.t / b.max, 0, 1)) * 6;
  ctx.font = `900 30px ${FONT}`;
  const tw = ctx.measureText(b.text).width + 84;
  glass(ctx, W / 2 - tw / 2, y - 40 + rise, tw, b.sub ? 70 : 54, 18, {
    top: 'rgba(34,44,96,.62)', fill: 'rgba(10,16,40,.55)', bottom: 'rgba(4,8,22,.68)',
    border: 'rgba(255,214,110,.36)', shadow: 16,
  });
  glowText(ctx, b.text, W / 2, y - 2 + rise, { size: 28, color: b.color, glow: 'rgba(255,170,60,.65)', blur: 18, stroke: 'rgba(8,12,26,.7)' });
  if (b.sub) {
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(6,10,22,.8)';
    ctx.strokeText(b.sub, W / 2, y + 20 + rise);
    ctx.fillStyle = '#eef3ff';
    ctx.fillText(b.sub, W / 2, y + 20 + rise);
  }
  ctx.restore();
}

function drawFloats(ctx: Ctx, g: UIState, t: number) {
  for (const f of g.floats) {
    const a = clamp((f.life / f.max) * 1.8, 0, 1);
    let sx: number, sy: number;
    if (f.world) { const p = screenOf(g, f.x, f.y); sx = p.x; sy = p.y; }
    else { sx = f.x; sy = f.y - (f.max - f.life) * 16; }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `800 ${f.size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,8,20,.85)';
    ctx.lineJoin = 'round';
    ctx.strokeText(f.text, sx, sy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
    ctx.restore();
  }
}

// ---------- Thành phần giao diện dùng chung ----------
function dim(ctx: Ctx, a = 0.62) {
  ctx.save(); ctx.fillStyle = `rgba(3,7,18,${a})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}
function pbtn(ctx: Ctx, r: Rect, label: string, o: { enabled?: boolean; hover?: boolean; color?: string; size?: number; icon?: string } = {}) {
  const en = o.enabled !== false;
  ctx.save();
  if (!en) ctx.globalAlpha = 0.42;
  const base = o.color ?? 'rgba(48,86,196,.96)';
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  if (o.hover) { g.addColorStop(0, 'rgba(112,158,255,.99)'); g.addColorStop(1, 'rgba(40,78,200,.98)'); }
  else { g.addColorStop(0, base); g.addColorStop(1, 'rgba(14,26,72,.96)'); }
  rr(ctx, r.x, r.y, r.w, r.h, Math.min(12, r.h / 2));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = o.hover ? 'rgba(225,240,255,.92)' : 'rgba(156,188,255,.42)';
  ctx.lineWidth = o.hover ? 1.8 : 1.3; ctx.stroke();
  ctx.save();
  rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h * 0.42, Math.min(10, r.h / 2 - 2));
  const sg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h * 0.45);
  sg.addColorStop(0, 'rgba(255,255,255,.22)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg; ctx.fill();
  ctx.restore();
  const text = o.icon ? `${o.icon} ${label}` : label;
  let fs = o.size ?? Math.min(14, r.h * 0.42);
  ctx.font = `800 ${fs}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  if (tw > r.w - 10) { fs = Math.max(8.5, fs * (r.w - 10) / tw); ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,10,26,.6)';
  ctx.strokeText(text, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.fillStyle = en ? '#fff' : 'rgba(228,236,255,.72)';
  ctx.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.restore();
}
function wrapLines(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function portPanelBg(ctx: Ctx, isl: Island, g: UIState, s: HS, px: number, py: number) {
  const tabs = PORT_TABS;
  dim(ctx, 0.6);
  const P = { x: 96, y: 74, w: 1088, h: 570 };
  glass(ctx, P.x, P.y, P.w, P.h, 22, {
    top: 'rgba(48,66,138,.95)', fill: 'rgba(13,20,48,.95)', bottom: 'rgba(6,10,28,.97)',
    border: 'rgba(156,194,255,.42)', shadow: 28, sheen: 0.1,
  });
  const tabIcons = ['🛒', '🛠️', '🍺', '📋'];
  const tabLabels = ['Chợ', 'Xưởng', 'Quán', 'Thưởng'];
  for (let i = 0; i < tabs.length; i++) {
    const r = R.portTab(i), on = g.tab === tabs[i];
    pbtn(ctx, r, `${tabIcons[i]} ${tabLabels[i]}`, {
      color: on ? 'rgba(206,124,44,.96)' : 'rgba(36,52,118,.92)',
      hover: inRect(r, px, py),
      size: 13.5,
    });
  }
  for (let i = 0; i < tabs.length; i++) {
    const r = R.portTab(i), on = g.tab === tabs[i];
    if (on) {
      ctx.save(); ctx.fillStyle = '#ffd166';
      rr(ctx, r.x + 20, r.y + r.h - 2, r.w - 40, 3, 2); ctx.fill(); ctx.restore();
    }
  }
  pbtn(ctx, R.panelClose, '✕', { hover: inRect(R.panelClose, px, py), color: 'rgba(140,46,58,.95)' });
  ctx.save();
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText(`⚓ ${isl.name}`, 1078, 114);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = '#a9dcff';
  ctx.fillText(`🪙 ${fmt(s.gold)} · 🪵 ${s.wood} · 📦 ${cargoUsed(s)}/${cargoCapOf(s)} · 🍞 ${s.food} · 👥 ${s.crew}/6 · 💪 ${s.morale}`, 1078, 134);
  ctx.restore();
}
function tagBadge(ctx: Ctx, x: number, y: number, text: string, color: string, bg: string) {
  ctx.save();
  ctx.font = `800 10.5px ${FONT}`;
  const w = Math.max(38, ctx.measureText(text).width + 16);
  rr(ctx, x, y, w, 20, 10); ctx.fillStyle = bg; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(text, x + w / 2, y + 10.5);
  ctx.restore();
}
function hoverline(ctx: Ctx, r: Rect, on: boolean) {
  if (!on) return;
  ctx.save(); rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fillStyle = 'rgba(110,160,255,.12)'; ctx.fill(); ctx.restore();
}

function drawPortPanel(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const isl = ISLAND_BY_ID[g.portId] ?? ISLAND_BY_ID.binhminh;
  portPanelBg(ctx, isl, g, s, px, py);
  ctx.save();
  ctx.textBaseline = 'middle';

  if (g.tab === 'market') {
    const rows = marketRows(s, isl.id);
    ctx.textAlign = 'left'; ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = 'rgba(180,208,255,.75)';
    ctx.fillText('MẶT HÀNG', 156, 158 - 7);
    ctx.fillText('PHÂN LOẠI', 398, 151);
    ctx.fillText('TRONG KHO', 500, 151);
    ctx.fillText('ĐANG CHỞ', 612, 151);
    ctx.textAlign = 'center';
    ctx.fillText('MUA', 784, 151);
    ctx.fillText('BÁN', 876, 151);
    ctx.fillText('BÁN NHANH', 974, 151);
    const cap = cargoCapOf(s), used = cargoUsed(s);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], y = 168 + i * 48;
      const canBuy = row.stock > 0 && s.gold >= row.buy && used < cap;
      const canSell = row.owned > 0;
      hoverline(ctx, { x: 136, y: y - 4, w: 906, h: 42 }, inRect({ x: 136, y: y - 4, w: 906, h: 42 }, px, py));
      ctx.save(); rr(ctx, 136, y - 4, 906, 42, 9); ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(10,16,40,.35)'; ctx.fill(); ctx.restore();
      ctx.textAlign = 'left'; ctx.font = '19px serif'; ctx.fillStyle = '#fff';
      ctx.fillText(row.icon, 154, y + 17);
      ctx.font = `700 13.5px ${FONT}`; ctx.fillStyle = '#f2f6ff';
      ctx.fillText(row.name, 184, y + 17);
      if (row.tag === 'cheap') tagBadge(ctx, 398, y + 7, 'RẺ', '#9df5b8', 'rgba(28,110,66,.6)');
      else if (row.tag === 'demand') tagBadge(ctx, 398, y + 7, 'CẦN', '#ffd9a0', 'rgba(140,82,26,.6)');
      else { ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,190,230,.4)'; ctx.fillText('—', 398, y + 17); }
      ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = row.stock > 0 ? '#cfe2ff' : '#ff9aa8';
      ctx.fillText(`${row.stock}`, 500, y + 17);
      ctx.fillStyle = row.owned > 0 ? '#a8f0c8' : 'rgba(170,195,230,.45)';
      ctx.fillText(`${row.owned}`, 612, y + 17);
      const br = R.rowBuy(i), sr = R.rowSell(i), ar = R.rowSellAll(i);
      pbtn(ctx, br, `${row.buy}`, { enabled: canBuy, hover: canBuy && inRect(br, px, py), color: 'rgba(38,120,86,.95)', size: 12.5 });
      pbtn(ctx, sr, `${row.sell}`, { enabled: canSell, hover: canSell && inRect(sr, px, py), color: 'rgba(150,96,30,.95)', size: 12.5 });
      pbtn(ctx, ar, 'Bán hết', { enabled: canSell, hover: canSell && inRect(ar, px, py), color: 'rgba(120,64,164,.95)', size: 11.5 });
    }
    ctx.textAlign = 'left'; ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = '#ffd166'; ctx.fillText('💡 Bí kíp:', 150, 602);
    ctx.fillStyle = 'rgba(205,222,255,.82)';
    ctx.fillText('Mua hàng đang "RẺ" ở đảo này rồi chở tới nơi "CẦN" để bán chênh lệch. Kho hàng mỗi cảng tái tạo theo ngày và thời tiết.', 216, 602);
  } else if (g.tab === 'shipyard') {
    ctx.textAlign = 'left'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#d7e6ff';
    ctx.fillText(`🛡️ ${Math.ceil(s.hp)}/${shipMaxHp(s)} máu   ·   💥 ${cannonDmgOf(s).toFixed(1)} sát thương   ·   ⏱️ ${reloadTimeOf(s).toFixed(2)}s nạp   ·   📦 ${cargoCapOf(s)} sức chứa   ·   👤 ${s.crew}/6 thủy thủ`, 150, 168);
    const keys: UpgradeKey[] = ['hull', 'sail', 'cannon', 'cargo'];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], def = UPGRADES[k], lv = s.upgrades[k], bx = 150 + i * 208, cx = bx - 8, cy = 196;
      const cost = upgradeCost(s, k), can = !!cost && s.gold >= cost.gold && s.wood >= cost.wood;
      glass(ctx, cx, cy, 196, 148, 14, { top: 'rgba(46,62,128,.8)', fill: 'rgba(14,22,52,.82)', bottom: 'rgba(7,11,30,.9)', shadow: 10 });
      ctx.font = '19px serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
      ctx.fillText(def.icon, cx + 10, cy + 28);
      ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#ffe8a3'; ctx.fillText(def.name, cx + 36, cy + 28, 94);
      ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#9fe8ff'; ctx.textAlign = 'right';
      ctx.fillText(lv >= 5 ? 'TỐI ĐA' : `Cấp ${lv}/5`, cx + 186, cy + 28);
      // pips
      for (let p = 0; p < 5; p++) {
        rr(ctx, cx + 12 + p * 22, cy + 40, 17, 4, 2);
        ctx.fillStyle = p < lv ? '#ffd166' : 'rgba(255,255,255,.14)'; ctx.fill();
      }
      ctx.textAlign = 'left'; ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(210,225,255,.82)';
      const lines = wrapLines(ctx, def.desc, 172).slice(0, 2);
      lines.forEach((ln, li) => ctx.fillText(ln, cx + 12, cy + 58 + li * 14));
      const label = lv >= 5 ? 'Đã tối đa' : cost ? `${cost.gold} 🪙 · ${cost.wood} 🪵` : '—';
      pbtn(ctx, R.upgBtn(i), label, { enabled: can, hover: can && inRect(R.upgBtn(i), px, py), color: 'rgba(44,108,196,.95)', size: 12.5 });
    }
    // Khung xem trước tàu + cấp nâng cấp (lấp khoảng trống giữa thẻ nâng cấp và hàng nút)
    glass(ctx, 150, 354, 638, 104, 14, { top: 'rgba(38,58,122,.72)', fill: 'rgba(10,18,44,.72)', bottom: 'rgba(6,10,26,.84)', shadow: 8 });
    ctx.save();
    ctx.beginPath(); rr(ctx, 150, 354, 638, 104, 14); ctx.clip();
    const pv = ctx.createRadialGradient(236, 406, 8, 236, 406, 118);
    pv.addColorStop(0, 'rgba(86,170,236,.34)'); pv.addColorStop(1, 'rgba(10,20,50,0)');
    ctx.fillStyle = pv; ctx.fillRect(150, 354, 282, 104);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(170,226,255,${0.22 - i * 0.05})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(236, 408, 44 + i * 17 + Math.sin(t * 1.5 + i) * 2.5, 17 + i * 7, 0, 0, TAU); ctx.stroke();
    }
    drawMiniShip(ctx, 236, 406, t);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.font = `800 13.5px ${FONT}`; ctx.fillStyle = '#ffe8a3';
    ctx.fillText('⛵ Tàu của bạn', 324, 375);
    ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(180,214,255,.75)';
    ctx.fillText('Nâng cấp để tàu mạnh hơn mỗi hải trình', 440, 376);
    const sum: [string, UpgradeKey][] = [['🛡️ Thân tàu', 'hull'], ['⛵ Cánh buồm', 'sail'], ['💥 Pháo thuyền', 'cannon'], ['📦 Khoang hàng', 'cargo']];
    for (let i = 0; i < sum.length; i++) {
      const [nm, k] = sum[i], colI = i % 2, rowI = (i / 2) | 0, x0 = 324 + colI * 226, y0 = 402 + rowI * 26, lv = s.upgrades[k];
      ctx.textAlign = 'left'; ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = '#e4eeff';
      ctx.fillText(nm, x0, y0);
      for (let p = 0; p < 5; p++) {
        rr(ctx, x0 + 110 + p * 17, y0 - 3, 13, 5, 2.5);
        ctx.fillStyle = p < lv ? '#ffd166' : 'rgba(255,255,255,.15)'; ctx.fill();
      }
      ctx.textAlign = 'left'; ctx.font = `800 10.5px ${FONT}`; ctx.fillStyle = '#9fe8ff';
      ctx.fillText(`${lv}/5`, x0 + 200, y0);
    }
    // Hàng nút tiện ích
    const re = inRect(R.repair, px, py), he = inRect(R.hire, px, py), fe = inRect(R.fine, px, py);
    pbtn(ctx, R.repair, '🔧 Sửa chữa tàu', { enabled: s.hp < shipMaxHp(s), hover: re && s.hp < shipMaxHp(s), color: 'rgba(38,124,96,.95)' });
    pbtn(ctx, R.hire, '🧑‍✈️ Thuê thủy thủ', { enabled: s.crew < 6, hover: he && s.crew < 6, color: 'rgba(46,92,174,.95)' });
    pbtn(ctx, R.fine, `⚖️ Nộp phạt (${s.bountyStars}⭐)`, { enabled: s.bountyStars > 0, hover: fe && s.bountyStars > 0, color: 'rgba(150,72,48,.95)' });
    const ff = inRect(R.buyFood, px, py), fw = inRect(R.buyWood, px, py);
    pbtn(ctx, R.buyFood, '🍞 Mua lương thực', { hover: ff, color: 'rgba(144,104,40,.95)', size: 12.5 });
    pbtn(ctx, R.buyWood, '🪵 Mua gỗ sửa tàu', { hover: fw, color: 'rgba(104,82,54,.95)', size: 12.5 });
    // Bảng thông tin bên phải
    glass(ctx, 804, 366, 340, 226, 16, { top: 'rgba(40,54,112,.7)', fill: 'rgba(12,18,44,.72)', bottom: 'rgba(7,11,28,.82)', shadow: 8 });
    ctx.textAlign = 'left'; ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
    ctx.fillText('📋 Tình trạng tàu', 822, 392);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#cfe2ff';
    const info = [
      `🪙 Vàng: ${fmt(s.gold)}   🪵 Gỗ: ${s.wood}`,
      `🍞 Lương thực: ${s.food}   💪 Tinh thần: ${s.morale}`,
      `👥 Thủy thủ: ${s.crew}/6 — mỗi người +2.5% tốc nạp pháo`,
      `⭐ Truy nã: ${s.bountyStars} sao${s.bountyStars > 0 ? ' — nộp phạt để xóa' : ''}`,
      '🛠️ Nâng cấp tối đa 5 cấp cho mỗi hạng mục.',
      '🔧 Sửa tàu, thuê người và mua tiếp tế ngay tại xưởng.',
    ];
    info.forEach((ln, i) => { ctx.fillStyle = i === 3 && s.bountyStars > 0 ? '#ffb3a8' : i === 5 ? 'rgba(170,220,255,.82)' : '#cfe2ff'; ctx.fillText(ln.slice(0, 52), 822, 422 + i * 26); });
  } else if (g.tab === 'tavern') {
    glass(ctx, 140, 164, 1004, 212, 16, { top: 'rgba(62,48,96,.72)', fill: 'rgba(20,16,44,.78)', bottom: 'rgba(9,7,24,.86)', shadow: 10 });
    ctx.textAlign = 'left'; ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText('🍺 Quán Rượu Bến Cảng', 164, 194);
    ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(200,214,255,.78)';
    ctx.fillText('Khói thuốc, tiếng cười và những câu chuyện không ai kiểm chứng. Nghe ngóng tin đồn để tìm kho báu, cổ vật, thời tiết xấu hoặc tàu buôn.', 164, 218);
    if (g.rumor) {
      ctx.font = `italic 700 17px ${FONT}`; ctx.fillStyle = '#fff2c8';
      const lines = wrapLines(ctx, `“${g.rumor}”`, 920).slice(0, 4);
      lines.forEach((ln, i) => ctx.fillText(ln, 176, 256 + i * 26));
      ctx.font = '28px serif'; ctx.fillStyle = 'rgba(255,224,138,.35)';
      ctx.fillText('❝', 148, 248);
    } else {
      ctx.font = `600 15px ${FONT}`; ctx.fillStyle = 'rgba(180,198,240,.55)';
      ctx.fillText('Chưa có tin đồn nào. Nhấn "Nghe tin đồn" để hỏi thăm các lão thủy thủ.', 176, 274);
      ctx.font = '40px serif'; ctx.fillText('🍻', 900, 300);
    }
    pbtn(ctx, R.rumorBtn, '🎲 Nghe tin đồn', { hover: inRect(R.rumorBtn, px, py), color: 'rgba(132,78,188,.95)' });
    pbtn(ctx, R.tavernHire, '🧑‍✈️ Chiêu mộ thủy thủ', { enabled: s.crew < 6, hover: inRect(R.tavernHire, px, py) && s.crew < 6, color: 'rgba(46,92,174,.95)' });
    ctx.font = `600 13px ${FONT}`; ctx.fillStyle = '#cfe2ff';
    ctx.fillText(`👥 Thủy thủ đoàn: ${s.crew}/6   ·   💪 Tinh thần: ${s.morale}   ·   🪙 ${fmt(s.gold)} vàng`, 668, 434);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(190,208,248,.72)';
    wrapLines(ctx, 'Mỗi thủy thủ tăng tốc nạp pháo và giúp vận hành tàu. Lương trả lúc bình minh. Nghe tin đồn có thể mở khóa mục Bách Khoa mới.', 468)
      .slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 668, 458 + i * 20));
    // 3 thẻ thông tin lấp khoảng trống phía dưới quán
    const mrows = marketRows(s, isl.id);
    const cheapN = mrows.filter((r) => r.tag === 'cheap').map((r) => r.name).join(', ') || 'Chưa có';
    const needN = mrows.filter((r) => r.tag === 'demand').map((r) => r.name).join(', ') || 'Chưa có';
    const tcards: { x: number; title: string; lines: string[]; col: string }[] = [
      { x: 140, title: '🌦️ Thời tiết hôm nay', lines: [`${WEATHER_LABEL[s.weather]} · Sức gió ${Math.round(s.windPower * 100)}%`, 'Thời tiết đổi theo ngày, ảnh hưởng tầm nhìn và tốc độ tàu.'], col: '#9fe8ff' },
      { x: 481, title: '🛒 Chợ hôm nay', lines: [`RẺ: ${cheapN}`, `CẦN: ${needN}`, 'Mua nơi rẻ, chở tới nơi cần để lời nhất.'], col: '#ffd9a0' },
      { x: 822, title: '🧑‍✈️ Thủy thủ đoàn', lines: [`${s.crew}/6 thủy thủ · Tinh thần ${s.morale}`, 'Mỗi thủy thủ +2.5% tốc nạp pháo. Lương trả lúc bình minh.', 'Nghe tin đồn để mở khóa thêm mục Bách Khoa.'], col: '#a8f0c8' },
    ];
    for (const c of tcards) {
      glass(ctx, c.x, 484, 322, 140, 14, { top: 'rgba(40,54,112,.66)', fill: 'rgba(12,18,44,.68)', bottom: 'rgba(7,11,28,.8)', shadow: 8 });
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `800 13.5px ${FONT}`; ctx.fillStyle = '#ffe8a3';
      ctx.fillText(c.title, c.x + 18, 508);
      ctx.font = `600 11.5px ${FONT}`;
      let yy = 534;
      for (const raw of c.lines) {
        for (const ln of wrapLines(ctx, raw, 286).slice(0, 2)) {
          if (yy > 610) break;
          ctx.fillStyle = ln.startsWith('RẺ') ? '#9df5b8' : ln.startsWith('CẦN') ? '#ffd9a0' : c.col;
          ctx.fillText(ln, c.x + 18, yy);
          yy += 18;
        }
      }
    }
  } else {
    // Bounty board
    ctx.textAlign = 'left'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#d7e6ff';
    ctx.fillText('📋 Hoàn thành treo thưởng để nhận vàng và kinh nghiệm. Nhấn "Nhận thưởng" khi đã đủ tiến độ.', 150, 158);
    for (let i = 0; i < s.bounties.length; i++) {
      const b = s.bounties[i], y = 172 + i * 92, done = b.prog >= b.need;
      glass(ctx, 136, y, 984, 80, 14, { top: done ? 'rgba(50,104,86,.8)' : 'rgba(42,56,116,.74)', fill: done ? 'rgba(16,42,36,.78)' : 'rgba(12,18,44,.78)', bottom: 'rgba(7,10,26,.86)', shadow: 8 });
      ctx.font = '24px serif'; ctx.fillStyle = done ? '#a8f0c8' : '#ffe08a';
      ctx.fillText(done ? '✅' : '🎯', 158, y + 38);
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = done ? '#c8ffdc' : '#fff';
      ctx.fillText(b.label, 194, y + 26);
      ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(196,214,255,.8)';
      ctx.fillText(`Tiến độ ${Math.min(b.prog, b.need)}/${b.need}   ·   Thưởng +${b.gold} 🪙  +${b.xp} ✨`, 194, y + 50);
      const pct = clamp(b.prog / b.need, 0, 1), bx = 600, bw = 240;
      rr(ctx, bx, y + 38, bw, 10, 5); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
      if (pct > 0) { rr(ctx, bx + 1, y + 39, (bw - 2) * pct, 8, 4); ctx.fillStyle = done ? '#7be08a' : '#ffd166'; ctx.fill(); }
      const cr = R.bountyClaim(i), can = done;
      pbtn(ctx, cr, done ? 'Nhận thưởng' : 'Chưa xong', { enabled: can, hover: can && inRect(cr, px, py), color: 'rgba(38,132,88,.95)', size: 12.5 });
    }
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(190,208,248,.72)';
    ctx.fillText('Mẹo: Treo thưởng được làm mới sau khi nhận. Mỗi ngày bạn có thể nhận nhiều phần thưởng.', 150, 462);
    // 2 thẻ tổng kết lấp khoảng trống phía dưới bảng treo thưởng
    const bgLeft = 136, bgRight = 634, bgW = 486, bgY = 486, bgH = 138;
    glass(ctx, bgLeft, bgY, bgW, bgH, 14, { top: 'rgba(40,54,112,.66)', fill: 'rgba(12,18,44,.68)', bottom: 'rgba(7,11,28,.8)', shadow: 8 });
    glass(ctx, bgRight, bgY, bgW, bgH, 14, { top: 'rgba(40,54,112,.66)', fill: 'rgba(12,18,44,.68)', bottom: 'rgba(7,11,28,.8)', shadow: 8 });
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `800 13.5px ${FONT}`; ctx.fillStyle = '#ffe8a3';
    ctx.fillText('🎯 Mẹo hoàn thành nhanh', bgLeft + 20, bgY + 26);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#cfe2ff';
    wrapLines(ctx, 'Khám phá đảo mới, hạ tàu hải tặc, câu cá và mở kho báu đều được tính vào tiến độ treo thưởng. Hãy nhận thưởng ngay khi thanh tiến độ đầy để mở treo thưởng mới.', bgW - 40)
      .slice(0, 4).forEach((ln, i) => ctx.fillText(ln, bgLeft + 20, bgY + 54 + i * 19));
    const openB = s.bounties.filter((b) => b.prog < b.need).length;
    const sumGold = s.bounties.reduce((a, b) => a + b.gold, 0), sumXp = s.bounties.reduce((a, b) => a + b.xp, 0);
    ctx.font = `800 13.5px ${FONT}`; ctx.fillStyle = '#ffe8a3';
    ctx.fillText('🏆 Phần thưởng đang chờ', bgRight + 20, bgY + 26);
    ctx.font = `800 22px ${FONT}`; ctx.fillStyle = '#fff4d0';
    ctx.fillText(`+${fmt(sumGold)} 🪙   +${sumXp} ✨`, bgRight + 20, bgY + 62);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(200,218,255,.82)';
    ctx.fillText(`${s.bounties.length} treo thưởng · còn ${openB} chưa xong · làm mới khi nhận`, bgRight + 20, bgY + 94);
    ctx.fillStyle = 'rgba(170,220,255,.8)';
    ctx.fillText('Cộng ngay vào vàng và kinh nghiệm khi bấm Nhận thưởng.', bgRight + 20, bgY + 116);
  }
  ctx.restore();
}

function drawCodex(ctx: Ctx, g: UIState, px: number, py: number) {
  dim(ctx, 0.68);
  glass(ctx, 70, 64, 1140, 604, 22, { top: 'rgba(46,60,128,.96)', fill: 'rgba(12,18,44,.96)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.42)', shadow: 28, sheen: 0.1 });
  const codex = g.s?.codex ?? g.codexCache;
  const unlocked = Object.keys(codex).length;
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📚 Bách Khoa Hải Trình', 88, 92);
  ctx.textAlign = 'right'; ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText(`Đã mở khóa ${unlocked}/${FEATURES.length} tính năng`, 1120, 94);
  for (let i = 0; i < GROUPS.length; i++) {
    const gr = GROUPS[i], r = R.codexTab(i), on = g.codexGroup === gr.id;
    pbtn(ctx, r, `${gr.icon} ${gr.label}`, { color: on ? 'rgba(198,120,42,.96)' : 'rgba(34,50,114,.92)', hover: inRect(r, px, py), size: 12.5 });
    if (on) { ctx.save(); ctx.fillStyle = '#ffd166'; rr(ctx, r.x + 18, r.y + r.h - 2, r.w - 36, 3, 2); ctx.fill(); ctx.restore(); }
  }
  pbtn(ctx, R.codexClose, '✕', { hover: inRect(R.codexClose, px, py), color: 'rgba(140,46,58,.95)' });
  const feats = FEATURES.filter((f) => f.group === g.codexGroup);
  const x0 = 86, y0 = 164, totalW = 1108, gap = 14, colW = (totalW - gap) / 2;
  const rowsN = Math.ceil(feats.length / 2);
  const rowH = Math.max(30, Math.min(50, Math.floor(492 / Math.max(1, rowsN))));
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i], col = i % 2, row = Math.floor(i / 2);
    const x = x0 + col * (colW + gap), y = y0 + row * rowH, h = rowH - 5;
    const has = !!codex[f.id];
    const hov = inRect({ x, y, w: colW, h }, px, py);
    ctx.save();
    rr(ctx, x, y, colW, h, 9);
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    if (has) { bg.addColorStop(0, hov ? 'rgba(78,108,200,.65)' : 'rgba(48,68,140,.55)'); bg.addColorStop(1, hov ? 'rgba(34,52,120,.65)' : 'rgba(22,34,82,.55)'); }
    else { bg.addColorStop(0, 'rgba(26,32,58,.5)'); bg.addColorStop(1, 'rgba(12,16,34,.5)'); }
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = has ? (hov ? 'rgba(210,228,255,.65)' : 'rgba(150,188,255,.32)') : 'rgba(120,140,200,.16)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.globalAlpha = has ? 1 : 0.58;
    ctx.font = `${h >= 40 ? 17 : 14}px serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(has ? f.icon : '🔒', x + 10, y + h / 2);
    if (h >= 40) {
      ctx.font = `800 13px ${FONT}`; ctx.fillStyle = has ? '#fff4d6' : 'rgba(190,200,225,.8)';
      ctx.fillText(has ? f.name : 'Chưa mở khóa', x + 38, y + 14);
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = has ? 'rgba(204,222,255,.86)' : 'rgba(150,164,200,.7)';
      ctx.fillText((has ? f.desc : 'Tiếp tục hành trình để khám phá tính năng này.').slice(0, 72), x + 38, y + 31);
    } else {
      ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = has ? '#fff4d6' : 'rgba(190,200,225,.8)';
      ctx.fillText(has ? f.name : 'Chưa mở khóa', x + 34, y + h / 2 + 1);
    }
    if (has) {
      ctx.textAlign = 'right'; ctx.font = `800 11px ${FONT}`; ctx.fillStyle = '#8ef0b0';
      ctx.fillText('✓', x + colW - 10, y + (h >= 40 ? 14 : h / 2 + 1));
    }
    ctx.restore();
  }
  ctx.restore();
}

// ---------- Hải đồ lớn, tạm dừng, cài đặt ----------
function drawMapOverlay(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  dim(ctx, 0.7);
  glass(ctx, 140, 60, 1000, 600, 22, { top: 'rgba(40,58,124,.96)', fill: 'rgba(11,18,44,.96)', bottom: 'rgba(5,9,24,.98)', border: 'rgba(156,194,255,.42)', shadow: 28, sheen: 0.1 });
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 19px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('🗺️ Hải Đồ Huyền Thoại', 164, 94);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#a9dcff';
  ctx.fillText(`Khám phá ${s.counters.discovered}/${ISLANDS.length} đảo · ${s.relics.length}/${RELICS.length} cổ vật`, 164, 118);
  pbtn(ctx, R.mapClose, '✕', { hover: inRect(R.mapClose, px, py), color: 'rgba(140,46,58,.95)' });
  const { x: mx, y: my, s: ms } = MAP, sc = ms / WORLD;
  // Khung bản đồ
  ctx.save();
  rr(ctx, mx - 8, my - 8, ms + 16, ms + 16, 14); ctx.fillStyle = 'rgba(6,12,30,.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,255,.34)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
  ctx.save();
  rr(ctx, mx, my, ms, ms, 8); ctx.clip();
  const bg = ctx.createLinearGradient(mx, my, mx + ms, my + ms);
  bg.addColorStop(0, '#0c3554'); bg.addColorStop(0.5, '#0a2948'); bg.addColorStop(1, '#071d38');
  ctx.fillStyle = bg; ctx.fillRect(mx, my, ms, ms);
  // Ô đã khám phá
  const cs = ms / 25;
  for (let gy = 0; gy < 25; gy++) for (let gx = 0; gx < 25; gx++) {
    if (s.explored[gy * 25 + gx]) { ctx.fillStyle = 'rgba(120,214,226,.11)'; ctx.fillRect(mx + gx * cs, my + gy * cs, cs + 0.6, cs + 0.6); }
  }
  // Lưới
  ctx.strokeStyle = 'rgba(160,210,255,.07)'; ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const d = (ms / 8) * i;
    ctx.beginPath(); ctx.moveTo(mx + d, my); ctx.lineTo(mx + d, my + ms); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my + d); ctx.lineTo(mx + ms, my + d); ctx.stroke();
  }
  // Hải lưu mờ
  for (const c of CURRENTS) {
    ctx.save(); ctx.translate(mx + c.x * sc, my + c.y * sc); ctx.rotate(Math.atan2(c.vy, c.vx));
    ctx.strokeStyle = 'rgba(140,230,255,.13)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.ellipse(0, 0, c.rx * sc, c.ry * sc * 0.5, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }
  // Xoáy nước
  for (const w of WHIRLPOOLS) {
    const wx = mx + w.x * sc, wy = my + w.y * sc, wr = Math.max(7, w.r * sc);
    ctx.save(); ctx.translate(wx, wy);
    const wg = ctx.createRadialGradient(0, 0, 1, 0, 0, wr);
    wg.addColorStop(0, 'rgba(8,20,50,.9)'); wg.addColorStop(1, 'rgba(60,140,200,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(0, 0, wr, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(150,225,255,.45)'; ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(0, 0, wr * (0.45 + k * 0.32), t * 0.8 + k * 2, t * 0.8 + k * 2 + 2.2); ctx.stroke(); }
    ctx.restore();
  }
  // Đảo
  for (const isl of ISLANDS) {
    const ix = mx + isl.x * sc, iy = my + isl.y * sc;
    const known = !!s.discovered[isl.id] || s.mapRevealed;
    if (!known) {
      ctx.fillStyle = 'rgba(140,160,200,.22)';
      ctx.beginPath(); ctx.ellipse(ix, iy, 5, 4, 0, 0, TAU); ctx.fill();
      continue;
    }
    const pal = IPAL[isl.kind];
    ctx.save();
    ctx.shadowColor = pal.glow; ctx.shadowBlur = 12;
    ctx.fillStyle = pal.cliff;
    ctx.beginPath(); ctx.ellipse(ix, iy + 1, Math.max(7, isl.r * 1.16 * sc), Math.max(5, isl.r * 0.9 * sc), 0, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.sand;
    ctx.beginPath(); ctx.ellipse(ix, iy, Math.max(5.5, isl.r * 1.0 * sc), Math.max(4, isl.r * 0.76 * sc), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.top;
    ctx.beginPath(); ctx.ellipse(ix - 1, iy - 1, Math.max(3.6, isl.r * 0.72 * sc), Math.max(2.6, isl.r * 0.52 * sc), 0, 0, TAU); ctx.fill();
    ctx.restore();
    // Cổ vật chưa thu
    if (isl.relic && !hasRelic(s, isl.relic) && (s.mapRevealed || isl.relic !== 'pearl' || s.discovered[isl.id])) {
      ctx.save();
      ctx.fillStyle = '#ffe08a'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(ix + 13, iy - 11, 3.2, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // Nhãn
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 9.5px ${FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,10,24,.85)';
    const nm = isl.name.replace('Đảo ', '').replace('Hoang Mạc ', '');
    ctx.strokeText(nm, ix, iy + Math.max(11, isl.r * 0.9 * sc) + 9);
    ctx.fillStyle = isl.port ? '#ffe08a' : '#e8f3ff';
    ctx.fillText(nm, ix, iy + Math.max(11, isl.r * 0.9 * sc) + 9);
    if (isl.port) { ctx.font = '10px serif'; ctx.fillText('⚓', ix - Math.max(5.5, isl.r * 1.0 * sc) - 6, iy - 2); }
    ctx.restore();
  }
  // Điểm câu
  for (const sp of FISH_SPOTS) {
    ctx.fillStyle = 'rgba(140,232,255,.72)';
    ctx.beginPath(); ctx.arc(mx + sp.x * sc, my + sp.y * sc, 2.2, 0, TAU); ctx.fill();
  }
  // Kho báu khi có La Bàn
  const compass = hasRelic(s, 'compass') || s.mapRevealed;
  if (compass) {
    for (const c of s.chests) {
      if (c.opened) continue;
      const cx = mx + c.x * sc, cy = my + c.y * sc;
      ctx.save(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(cx - 4, cy - 4); ctx.lineTo(cx + 4, cy + 4); ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx - 4, cy + 4); ctx.stroke(); ctx.restore();
    }
  }
  // Tàu địch trong vùng đã khám phá
  for (const e of s.enemies) {
    if (e.kind === 'tentacle') continue;
    const gx = Math.floor(e.x / 240), gy = Math.floor(e.y / 240);
    const seen = (gx >= 0 && gx < 25 && gy >= 0 && gy < 25 && s.explored[gy * 25 + gx]) || s.mapRevealed || e.provoked || e.kind === 'captain';
    if (!seen) continue;
    const ex = mx + e.x * sc, ey = my + e.y * sc;
    ctx.fillStyle = e.kind === 'merchant' ? '#ffe08a' : e.kind === 'captain' ? '#c06bff' : '#ff6b6b';
    ctx.beginPath(); ctx.arc(ex, ey, e.kind === 'captain' ? 5 : 2.6, 0, TAU); ctx.fill();
    if (e.kind === 'captain') { ctx.strokeStyle = 'rgba(255,160,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ex, ey, 9, 0, TAU); ctx.stroke(); }
  }
  if (s.kraken || s.discovered.longvuong) {
    const lx = mx + ISLAND_BY_ID.longvuong.x * sc, ly = my + ISLAND_BY_ID.longvuong.y * sc;
    ctx.save(); ctx.strokeStyle = `rgba(200,120,255,${0.55 + 0.35 * Math.sin(t * 4)})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(lx, ly, 16 + Math.sin(t * 3) * 2, 0, TAU); ctx.stroke(); ctx.restore();
  }
  // Đường tới điểm mốc
  const plx = mx + s.x * sc, ply = my + s.y * sc;
  if (g.waypoint) {
    const wx = mx + g.waypoint.x * sc, wy = my + g.waypoint.y * sc;
    ctx.save(); ctx.strokeStyle = 'rgba(255,224,138,.7)'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.moveTo(plx, ply); ctx.lineTo(wx, wy); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffe08a'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(wx, wy, 5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0; ctx.font = '16px serif'; ctx.textAlign = 'center'; ctx.fillText('📍', wx, wy - 14);
    ctx.restore();
  }
  // Tàu người chơi
  ctx.save();
  ctx.translate(plx, ply);
  ctx.strokeStyle = 'rgba(127,227,255,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(t * 2) * 2, 0, TAU); ctx.stroke();
  ctx.rotate(s.heading);
  ctx.fillStyle = '#fff'; ctx.shadowColor = '#7fe3ff'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  // Viền bản đồ
  ctx.save(); rr(ctx, mx, my, ms, ms, 8); ctx.strokeStyle = 'rgba(174,206,255,.6)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();

  // Cột trái: điểm mốc
  ctx.textAlign = 'left'; ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📍 Điểm Mốc', 164, 166);
  ctx.font = `700 13px ${FONT}`; ctx.fillStyle = g.waypoint ? '#bff6ff' : 'rgba(190,208,245,.6)';
  ctx.fillText(g.waypoint ? `(${fmt(g.waypoint.x)}, ${fmt(g.waypoint.y)})` : 'Chưa đặt', 164, 190);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(188,208,248,.76)';
  wrapLines(ctx, 'Nhấn vào hải đồ để đặt điểm mốc. Tàu sẽ có mũi tên chỉ hướng tới mốc.', 228)
    .slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 164, 214 + i * 17));
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('🧭 Chú Giải', 164, 276);
  const legend: [string, string][] = [
    ['⛵', 'Tàu của bạn'],
    ['⚓', 'Cảng giao thương'],
    ['✨', 'Cổ vật chưa thu thập'],
    ['💰', 'Kho báu (cần La Bàn)'],
    ['🎣', 'Điểm câu cá'],
    ['☠️', 'Tàu địch / Thuyền trưởng'],
    ['🌀', 'Xoáy nước nguy hiểm'],
  ];
  legend.forEach(([ic, lb], i) => {
    ctx.font = '14px serif'; ctx.fillStyle = '#fff'; ctx.fillText(ic, 164, 304 + i * 26);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(214,228,255,.86)'; ctx.fillText(lb, 190, 304 + i * 26);
  });
  ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,196,240,.65)';
  ['La Bàn Hải Tặc đánh dấu kho báu.', 'Đèn Hồn Ma mở toàn bộ hải đồ.', 'Vùng tối là nơi chưa khám phá.'].forEach((ln, i) => ctx.fillText(ln, 164, 506 + i * 18));

  // Cột phải: hành trình
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📜 Hành Trình Chính', 922, 166);
  const qt = questText(s).split(' — ');
  ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = '#fff';
  wrapLines(ctx, qt[0] ?? '', 196).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 922, 192 + i * 18));
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(200,218,255,.8)';
  wrapLines(ctx, qt[1] ?? '', 196).slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 922, 234 + i * 17));
  const mp = mainProgress(s), mpct = mp.need > 0 ? clamp(mp.cur / mp.need, 0, 1) : 0;
  rr(ctx, 922, 286, 196, 10, 5); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
  if (mpct > 0) { rr(ctx, 923, 287, 194 * mpct, 8, 4); ctx.fillStyle = '#ffd166'; ctx.fill(); }
  ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#ffe08a'; ctx.fillText(`${Math.min(mp.cur, mp.need)}/${mp.need}`, 1118, 310 - 9);

  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('📊 Thống Kê', 922, 352);
  const stats: [string, string][] = [
    ['🏝️ Đảo đã khám phá', `${s.counters.discovered}/${ISLANDS.length}`],
    ['🏺 Cổ vật sở hữu', `${s.relics.length}/${RELICS.length}`],
    ['🎣 Loài cá đã câu', `${Object.keys(s.fish).length}/12`],
    ['⚔️ Tàu địch đã hạ', `${s.counters.shipsSunk}`],
    ['🎁 Kho báu đã mở', `${s.counters.treasures}/${CHEST_COUNT}`],
    ['🪙 Vàng đã kiếm', fmt(s.counters.goldEarned)],
  ];
  stats.forEach(([a, b], i) => {
    const yy = 378 + i * 25;
    ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(204,220,252,.84)'; ctx.fillText(a, 922, yy);
    ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(b, 1118, yy); ctx.textAlign = 'left';
  });
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText(g.touch ? 'Chạm nút ✕ để đóng hải đồ' : 'Nhấn B hoặc Esc để đóng hải đồ', 922, 560);
  ctx.fillStyle = 'rgba(190,210,250,.7)';
  ctx.fillText('Thời tiết hiện tại: ' + WEATHER_LABEL[s.weather], 922, 582);
  ctx.restore();
}

// ---------- Hồ sơ thuyền trưởng (giữ chân dài hạn): tổng quan, thành tựu, bộ sưu tập ----------
function drawCaptain(ctx: Ctx, g: UIState, px: number, py: number) {
  const p = g.profile, today = dateKey(), rk = rankOf(p);
  const wk = weeklyView(p, today), cs = collectionSummary(p);
  dim(ctx, 0.72);
  glass(ctx, 110, 64, 1060, 604, 22, { top: 'rgba(48,60,130,.97)', fill: 'rgba(12,18,44,.97)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.44)', shadow: 30, sheen: 0.1 });
  // Tiêu đề + tóm tắt hạng
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 19px ${FONT}`; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('🏅 HỒ SƠ THUYỀN TRƯỞNG', 136, 96);
  ctx.textAlign = 'right'; ctx.font = `700 12px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText(`${rk.def.icon} ${rk.def.name} · ${fmt(p.xp)} XP Danh vọng`, 1058, 96);
  ctx.restore();
  pbtn(ctx, R.capClose, '✕', { hover: inRect(R.capClose, px, py), color: 'rgba(140,46,58,.95)' });
  // Thẻ tab
  const tabs: CapTab[] = ['overview', 'ach', 'collection'];
  const tabLabels = ['🌟 Tổng quan', `🏆 Thành tựu ${cs.achievements}/${ACHIEVEMENT_COUNT}`, `🗺️ Bộ sưu tập`];
  for (let i = 0; i < tabs.length; i++) {
    const r = R.capTab(i), on = g.capTab === tabs[i];
    pbtn(ctx, r, tabLabels[i], { hover: inRect(r, px, py), color: on ? 'rgba(198,120,42,.96)' : 'rgba(34,50,114,.92)', size: 12.5 });
    if (on) { ctx.save(); ctx.fillStyle = '#ffd166'; rr(ctx, r.x + 18, r.y + r.h - 2, r.w - 36, 3, 2); ctx.fill(); ctx.restore(); }
  }
  const card = (x: number, y: number, w: number, h: number, o: { fill?: string; border?: string } = {}) => {
    ctx.save();
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = o.fill ?? 'rgba(18,28,66,.62)'; ctx.fill();
    ctx.strokeStyle = o.border ?? 'rgba(140,170,240,.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  };

  if (g.capTab === 'overview') {
    // ----- Cột trái: cấp bậc, chuỗi ngày, quà khởi hành -----
    // 1) Thẻ cấp bậc Danh vọng
    card(136, 170, 480, 126);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.beginPath(); ctx.arc(178, 212, 24, 0, TAU);
    const bg = ctx.createLinearGradient(154, 188, 202, 236);
    bg.addColorStop(0, '#ffe9a8'); bg.addColorStop(1, '#c97a22');
    ctx.shadowColor = 'rgba(255,190,80,.5)'; ctx.shadowBlur = 14;
    ctx.fillStyle = bg; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '22px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rk.def.icon, 178, 213);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#fff1c9';
    ctx.fillText(`${rk.def.name} · Cấp ${rk.idx + 1}/${PROFILE_RANKS.length}`, 214, 190);
    ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(196,218,252,.86)';
    ctx.fillText(`Đặc quyền: ${rk.def.perk}`, 214, 208);
    const bx = 214, bw = 384;
    rr(ctx, bx, 222, bw, 8, 4); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
    if (rk.pct > 0) {
      const xg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      xg.addColorStop(0, '#7fe3ff'); xg.addColorStop(1, '#ffe08a');
      rr(ctx, bx + 1, 223, Math.max(5, (bw - 2) * rk.pct), 6, 3); ctx.fillStyle = xg; ctx.fill();
    }
    ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText(rk.next ? `${fmt(p.xp)} / ${fmt(rk.next.xp)} XP → ${rk.next.icon} ${rk.next.name}` : `${fmt(p.xp)} XP · Cấp bậc tối đa`, bx, 242);
    ctx.font = `600 10px ${FONT}`; ctx.fillStyle = 'rgba(170,194,236,.7)';
    ctx.fillText('Danh vọng cộng dồn từ chuyến đi, thành tựu, chuỗi ngày và thử thách tuần.', 152, 272, 448);
    ctx.restore();

    // 2) Thẻ chuỗi ngày 7 ngày (theo lộ trình roadmap7) + Khiên Chuỗi + 7 ngày qua
    card(136, 308, 480, 196);
    const rm = roadmap7(p, today);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText('🔥 Chuỗi ngày ra khơi', 152, 330);
    // Khiên Chuỗi: 2 ô nhỏ cạnh tiêu đề (đầy = xanh, trống = chìm)
    for (let i = 0; i < rm.maxShields; i++) {
      const sx = 312 + i * 20;
      rr(ctx, sx, 321, 17, 18, 5);
      const owned = i < rm.shields;
      ctx.fillStyle = owned ? 'rgba(52,104,190,.88)' : 'rgba(22,34,76,.75)'; ctx.fill();
      ctx.strokeStyle = owned ? 'rgba(150,206,255,.85)' : 'rgba(118,146,214,.32)'; ctx.lineWidth = 1; ctx.stroke();
      drawShieldGlyph(ctx, sx + 8.5, 330, 4.7, owned);
    }
    ctx.textAlign = 'right'; ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = '#ffd98a';
    ctx.fillText(`Kỷ lục ${p.bestStreak} · Tổng ${p.daysPlayed.length} ngày`, 600, 330);
    const nextUpIdx = rm.touchedToday ? (rm.cycleDay < 7 ? rm.cycleDay : -1) : rm.cycleDay - 1;
    for (let i = 0; i < STREAK_REWARDS.length; i++) {
      const rw = STREAK_REWARDS[i];
      const reached = rm.days[i].state === 'done';
      const isTodayMark = reached && rm.touchedToday && rm.cycleDay === i + 1;
      const nextUp = !reached && i === nextUpIdx;
      const cx = 152 + i * 64, cy = 346, cw = 60, chh = 98;
      ctx.save();
      rr(ctx, cx, cy, cw, chh, 10);
      if (reached) {
        const cg = ctx.createLinearGradient(cx, cy, cx, cy + chh);
        cg.addColorStop(0, 'rgba(126,94,28,.88)'); cg.addColorStop(1, 'rgba(58,40,14,.86)');
        ctx.fillStyle = cg; ctx.fill();
        ctx.strokeStyle = isTodayMark ? 'rgba(255,236,170,.95)' : 'rgba(255,214,110,.6)';
        ctx.lineWidth = isTodayMark ? 2 : 1.2; ctx.stroke();
      } else if (nextUp) {
        const ng = ctx.createLinearGradient(cx, cy, cx, cy + chh);
        ng.addColorStop(0, 'rgba(54,92,170,.86)'); ng.addColorStop(1, 'rgba(24,38,86,.86)');
        ctx.fillStyle = ng; ctx.fill();
        ctx.strokeStyle = 'rgba(150,220,255,.72)'; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(14,22,52,.7)'; ctx.fill();
        ctx.strokeStyle = 'rgba(120,146,214,.22)'; ctx.lineWidth = 1.1; ctx.stroke();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 10px ${FONT}`; ctx.fillStyle = reached ? '#ffe08a' : nextUp ? '#bfe6ff' : 'rgba(180,196,230,.62)';
      ctx.fillText(rw.day === 7 ? '🛡 Ngày 7' : `Ngày ${rw.day}`, cx + cw / 2, cy + 13, cw - 4);
      ctx.font = `800 12px ${FONT}`; ctx.fillStyle = reached ? '#fff4d0' : nextUp ? '#e8f4ff' : 'rgba(184,200,232,.72)';
      ctx.fillText(`🪙${rw.gold}`, cx + cw / 2, cy + 32);
      const extra: string[] = [];
      if (rw.wood) extra.push(`🪵${rw.wood}`);
      if (rw.food) extra.push(`🍞${rw.food}`);
      ctx.font = `700 10px ${FONT}`; ctx.fillStyle = reached ? '#d8f0c8' : 'rgba(176,196,232,.68)';
      ctx.fillText(extra.length ? extra.join(' ') : `+${rw.xp}XP`, cx + cw / 2, cy + 49, cw - 6);
      ctx.font = `800 9.5px ${FONT}`;
      ctx.fillStyle = reached ? '#9df5c0' : nextUp ? '#ffe08a' : 'rgba(150,170,210,.55)';
      ctx.fillText(reached ? (isTodayMark ? '✓ hôm nay' : '✓ đã nhận') : nextUp ? '⭐ kế tiếp' : '🔒 khoá', cx + cw / 2, cy + 82, cw - 4);
      ctx.restore();
    }
    // Vòng 7 ngày gần nhất: dấu ✓ ngày đã ra khơi (giữ nhịp thói quen, không bỏ chuỗi)
    {
      const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      const tp = today.split('-').map(Number);
      const baseD = new Date(tp[0] || 2000, (tp[1] || 1) - 1, tp[2] || 1);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = 'rgba(196,218,252,.86)';
      ctx.fillText('7 ngày qua', 152, 462);
      for (let i = 0; i < 7; i++) {
        const dt = new Date(baseD.getFullYear(), baseD.getMonth(), baseD.getDate() - (6 - i));
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        const played = p.daysPlayed.includes(key), isToday = key === today;
        const cx = 268 + i * 48, cy = 462;
        ctx.beginPath(); ctx.arc(cx, cy, 10, 0, TAU);
        ctx.fillStyle = played ? (isToday ? '#ffd166' : 'rgba(82,150,98,.94)') : 'rgba(14,22,52,.72)';
        ctx.fill();
        ctx.strokeStyle = isToday ? '#fff3c4' : played ? 'rgba(160,236,180,.62)' : 'rgba(120,146,214,.26)';
        ctx.lineWidth = isToday ? 2 : 1; ctx.stroke();
        ctx.textAlign = 'center'; ctx.font = `800 8.5px ${FONT}`;
        ctx.fillStyle = played ? '#16240f' : 'rgba(176,194,232,.62)';
        ctx.fillText(wd[dt.getDay()], cx, cy + 0.5);
        ctx.textAlign = 'left';
      }
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `600 10px ${FONT}`; ctx.fillStyle = 'rgba(190,212,248,.84)';
    ctx.fillText(`Mỗi ngày mở game để nối chuỗi (${p.streak} ngày). Khiên Chuỗi (${rm.shields}/${rm.maxShields}) tự giữ chuỗi khi lỡ 1 ngày; mốc 7 ngày tặng +1 khiên.`, 152, 477, 448);
    ctx.fillStyle = 'rgba(170,194,236,.68)';
    ctx.fillText('Quà chuỗi tự cộng vào quỹ khởi hành chuyến tới; nghỉ lâu có Quà Trở Lại.', 152, 492, 448);
    ctx.restore();

    // 3) Thẻ việc nên làm tiếp theo + quà khởi hành gọn + thống kê
    card(136, 516, 480, 128);
    const sb = startBonusOf(p);
    const na = nextBestAction(p, g.s && g.phase !== 'done' ? g.s : null, today);
    ctx.save();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#9fe8ff';
    ctx.fillText('✨ Việc nên làm tiếp theo', 152, 534);
    rr(ctx, 152, 544, 448, 44, 10);
    const ng = ctx.createLinearGradient(152, 544, 152, 588);
    ng.addColorStop(0, 'rgba(46,66,140,.72)'); ng.addColorStop(1, 'rgba(22,32,80,.78)');
    ctx.fillStyle = ng; ctx.fill();
    ctx.strokeStyle = na.tag === 'weekly' ? 'rgba(156,240,196,.62)' : 'rgba(255,214,120,.42)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.font = '19px serif'; ctx.textAlign = 'center'; ctx.fillText(na.icon, 174, 567);
    ctx.textAlign = 'left';
    ctx.font = `800 12px ${FONT}`; ctx.fillStyle = '#fff2cf';
    ctx.fillText(na.title, 194, 557, 396);
    ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(204,220,255,.88)';
    ctx.fillText(na.detail, 194, 574, 396);
    const pendBits: string[] = [];
    if (sb.pending.gold) pendBits.push(`+${sb.pending.gold} 🪙`);
    if (sb.pending.wood) pendBits.push(`+${sb.pending.wood} 🪵`);
    if (sb.pending.food) pendBits.push(`+${sb.pending.food} 🍞`);
    ctx.font = `700 11px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText(`🎁 Quà khởi hành chuyến tới: +${sb.total.gold} 🪙 · +${sb.total.wood} 🪵 · +${sb.total.food} 🍞  (${rk.def.name})`, 152, 603, 448);
    ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = '#bfe6d0';
    ctx.fillText(pendBits.length ? `Đang chờ nhận: ${pendBits.join(' ')} — cộng tự động khi bắt đầu chuyến mới.` : 'Đang chờ nhận: chưa có — hoàn thành hành trình ngày / thử thách tuần để thêm quà.', 152, 618, 448);
    ctx.font = `600 10px ${FONT}`; ctx.fillStyle = 'rgba(170,194,236,.74)';
    ctx.fillText(`⚓ ${p.stats.runs} chuyến · 🏆 ${p.stats.wins} thắng · ⚔️ ${p.stats.shipsSunk} tàu hạ · ⏱️ ${Math.max(1, Math.round(p.stats.playSec / 60))} phút ra khơi`, 152, 633, 448);
    ctx.restore();

    // ----- Cột phải: hành trình hôm nay + thử thách tuần -----
    // 4) Hành trình hằng ngày
    card(636, 170, 510, 210);
    const dDone = p.dailyDone === today;
    const live = g.s && g.s.daily && g.s.dailyKey === today && g.phase !== 'done' ? g.s : null;
    const dv = live ? dailyProgress(live, today, p.streak) : null;
    const dGoals = dailyGoals(today).goals;
    ctx.save();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText(`🌅 Hành trình hôm nay · ${today}`, 652, 192);
    ctx.textAlign = 'right'; ctx.font = `800 12px ${FONT}`; ctx.fillStyle = dDone ? '#9df5c0' : '#bfe6ff';
    ctx.fillText(dDone ? '✓ Hoàn tất' : dv ? `${dv.doneCount}/3 mục tiêu` : '0/3 mục tiêu', 1130, 192);
    ctx.textAlign = 'left'; ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(178,202,244,.78)';
    ctx.fillText(dDone ? `Hẹn gặp lại ngày mai — chuỗi ${p.streak} ngày đang chờ bạn!` : 'Chơi chế độ 🌅 Hàng Ngày hôm nay để tích luỹ 3 mục tiêu (chỉ tính trong lượt chơi đó).', 652, 212, 478);
    for (let i = 0; i < dGoals.length; i++) {
      const gd = dGoals[i], y = 228 + i * 46;
      const cur = dDone ? gd.need : dv ? dv.items[i].cur : 0;
      const done = cur >= gd.need;
      ctx.save();
      rr(ctx, 652, y, 478, 42, 10);
      ctx.fillStyle = done ? 'rgba(44,92,74,.55)' : 'rgba(26,38,84,.6)'; ctx.fill();
      ctx.strokeStyle = done ? 'rgba(130,230,180,.5)' : 'rgba(140,170,240,.2)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.font = '16px serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(gd.icon, 666, y + 21);
      ctx.font = `700 12px ${FONT}`; ctx.fillStyle = done ? '#d8ffe8' : '#eef3ff';
      ctx.fillText(gd.label, 690, y + 12, 330);
      const bx2 = 690, bw2 = 360;
      rr(ctx, bx2, y + 26, bw2, 7, 3.5); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      if (cur > 0) { rr(ctx, bx2 + 1, y + 27, Math.max(4, (bw2 - 2) * clamp(cur / gd.need, 0, 1)), 5, 2.5); ctx.fillStyle = done ? '#8ef0b0' : '#ffd166'; ctx.fill(); }
      ctx.textAlign = 'right'; ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = done ? '#9df5c0' : '#ffe08a';
      ctx.fillText(done ? `✓ ${gd.need}/${gd.need}` : `${cur}/${gd.need}`, 1118, y + 21);
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText(`Thưởng hoàn tất (1 lần/ngày): +${dailyRewardXp(p.streak)} XP · +${dailyRewardGold(p.streak)} 🪙 vào quỹ khởi hành`, 652, 368, 478);
    ctx.restore();

    // 5) Thử thách tuần
    card(636, 392, 510, 252);
    ctx.save();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe08a';
    ctx.fillText('🎯 Thử thách tuần', 652, 414);
    ctx.textAlign = 'right'; ctx.font = `700 11px ${FONT}`; ctx.fillStyle = '#9fe8ff';
    ctx.fillText(`Còn ${wk.daysLeft} ngày · làm mới Thứ Hai`, 1130, 414);
    for (let i = 0; i < wk.items.length; i++) {
      const it = wk.items[i], y = 428 + i * 54;
      const canClaim = it.done && !it.claimed;
      ctx.save();
      rr(ctx, 652, y, 478, 48, 10);
      ctx.fillStyle = it.claimed ? 'rgba(34,58,60,.55)' : it.done ? 'rgba(64,72,28,.62)' : 'rgba(26,38,84,.6)'; ctx.fill();
      ctx.strokeStyle = canClaim ? 'rgba(255,214,110,.85)' : it.claimed ? 'rgba(130,220,190,.35)' : 'rgba(140,170,240,.2)';
      ctx.lineWidth = canClaim ? 1.8 : 1.1; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = '17px serif';
      ctx.fillText(it.def.icon, 666, y + 24);
      ctx.font = `800 12.5px ${FONT}`; ctx.fillStyle = it.claimed ? 'rgba(200,236,220,.85)' : '#f2f6ff';
      ctx.fillText(it.def.name, 692, y + 13, 220);
      ctx.textAlign = 'right'; ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = it.done ? '#9df5c0' : '#ffe08a';
      ctx.fillText(`${it.cur}/${it.def.need}`, 994, y + 13);
      ctx.textAlign = 'left';
      const bx3 = 692, bw3 = 302;
      rr(ctx, bx3, y + 23, bw3, 7, 3.5); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      if (it.cur > 0) { rr(ctx, bx3 + 1, y + 24, Math.max(4, (bw3 - 2) * clamp(it.cur / it.def.need, 0, 1)), 5, 2.5); ctx.fillStyle = it.claimed ? '#8ef0b0' : '#ffd166'; ctx.fill(); }
      ctx.font = `600 9.5px ${FONT}`; ctx.fillStyle = 'rgba(206,220,250,.8)';
      ctx.fillText(`${it.def.desc} · +${it.def.xp} XP, +${it.def.gold} 🪙`, 692, y + 39, 300);
      ctx.restore();
      const br = R.capClaim(i);
      if (it.claimed) pbtn(ctx, br, '✓ Đã nhận', { enabled: false, color: 'rgba(44,96,74,.9)', size: 11.5 });
      else if (canClaim) pbtn(ctx, br, '🎁 Nhận thưởng', { hover: inRect(br, px, py), color: 'rgba(198,120,42,.96)', size: 11.5 });
      else pbtn(ctx, br, 'Đang làm', { enabled: false, color: 'rgba(52,64,110,.9)', size: 11.5 });
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(190,212,248,.8)';
    ctx.fillText('Tiến độ cộng dồn qua mọi chuyến đi trong tuần. Nhận thưởng để cộng XP + quà vào quỹ khởi hành.', 652, 604, 478);
    ctx.fillStyle = 'rgba(170,194,236,.66)';
    ctx.fillText('Mỗi tuần có 3 thử thách mới — hoàn tất để giữ nhịp guồng quay hằng ngày.', 652, 624, 478);
    ctx.restore();
  } else if (g.capTab === 'ach') {
    // ----- Thành tựu: lưới 3 cột × 7 hàng -----
    const x0 = 136, y0 = 172, gapX = 12, gapY = 4, colW = 328, itemH = 60;
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const a = ACHIEVEMENTS[i], col = i % 3, row = Math.floor(i / 3);
      const x = x0 + col * (colW + gapX), y = y0 + row * (itemH + gapY);
      const pr = achievementProgress(a, p);
      const tierCol = a.tier === 'gold' ? '#ffd166' : a.tier === 'silver' ? '#cfd8e8' : '#d98b4a';
      ctx.save();
      rr(ctx, x, y, colW, itemH, 10);
      if (pr.done) {
        const cg = ctx.createLinearGradient(x, y, x, y + itemH);
        cg.addColorStop(0, 'rgba(88,70,24,.72)'); cg.addColorStop(1, 'rgba(34,30,18,.78)');
        ctx.fillStyle = cg; ctx.fill();
        ctx.strokeStyle = tierCol; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(20,30,68,.66)'; ctx.fill();
        ctx.strokeStyle = 'rgba(130,156,220,.2)'; ctx.lineWidth = 1.1; ctx.stroke();
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = pr.done ? 1 : 0.86;
      ctx.font = '19px serif'; ctx.fillText(pr.done ? a.icon : '🔒', x + 12, y + 20);
      ctx.globalAlpha = 1;
      ctx.font = `800 12px ${FONT}`; ctx.fillStyle = pr.done ? '#fff4d6' : '#e6eeff';
      ctx.fillText(a.name, x + 42, y + 15, colW - 42 - 70);
      ctx.textAlign = 'right'; ctx.font = `800 10.5px ${FONT}`; ctx.fillStyle = pr.done ? '#9df5c0' : 'rgba(200,214,246,.72)';
      ctx.fillText(`${pr.done ? '✓ ' : ''}${pr.cur}/${pr.need} · +${a.xp} XP`, x + colW - 10, y + 15);
      ctx.textAlign = 'left'; ctx.font = `600 10px ${FONT}`; ctx.fillStyle = pr.done ? 'rgba(236,226,196,.86)' : 'rgba(174,196,236,.76)';
      ctx.fillText(a.desc, x + 42, y + 31, colW - 52);
      const bx = x + 42, bw = colW - 42 - 66;
      rr(ctx, bx, y + 43, bw, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      if (pr.pct > 0) {
        rr(ctx, bx + 1, y + 44, Math.max(3, (bw - 2) * clamp(pr.pct, 0, 1)), 4, 2);
        ctx.fillStyle = pr.done ? '#8ef0b0' : tierCol; ctx.fill();
      }
      ctx.textAlign = 'right'; ctx.font = `600 9.5px ${FONT}`; ctx.fillStyle = 'rgba(190,206,242,.66)';
      ctx.fillText(a.tier === 'gold' ? '🥇 Vàng' : a.tier === 'silver' ? '🥈 Bạc' : '🥉 Đồng', x + colW - 10, y + 46);
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(176,200,240,.74)';
    ctx.fillText(`Đã mở khóa ${cs.achievements}/${ACHIEVEMENT_COUNT} thành tựu — mỗi thành tựu cộng Danh vọng XP vĩnh viễn và có thể tặng vàng vào quỹ khởi hành.`, W / 2, 632, 960);
    ctx.restore();
  } else {
    // ----- Bộ sưu tập: 4 thẻ (đảo, cổ vật, cá, bách khoa) -----
    const cardTitle = (title: string, x: number, y: number) => {
      ctx.save();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#ffe08a';
      ctx.fillText(title, x, y);
      ctx.restore();
    };
    // 1) Đảo
    card(136, 172, 495, 224);
    cardTitle(`🏝️ Đảo đã khám phá  ${cs.islands}/${ISLANDS.length}`, 154, 196);
    for (let i = 0; i < ISLANDS.length; i++) {
      const isl = ISLANDS[i], col = i % 4, row = Math.floor(i / 4);
      const x = 150 + col * 117, y = 212 + row * 58;
      const found = p.islands.includes(isl.id);
      ctx.save();
      rr(ctx, x, y, 110, 50, 9);
      ctx.fillStyle = found ? 'rgba(60,84,54,.62)' : 'rgba(20,28,60,.62)'; ctx.fill();
      ctx.strokeStyle = found ? 'rgba(160,230,170,.42)' : 'rgba(120,144,210,.2)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '13px serif'; ctx.fillStyle = found ? '#fff' : 'rgba(180,194,228,.5)';
      ctx.fillText(found ? '🏝️' : '🔒', x + 55, y + 15);
      ctx.font = `${found ? 800 : 600} 9.5px ${FONT}`; ctx.fillStyle = found ? '#eafbe6' : 'rgba(176,192,228,.58)';
      ctx.fillText(found ? isl.name : 'Chưa ghé', x + 55, y + 34, 102);
      ctx.restore();
    }
    // 2) Cổ vật
    card(651, 172, 495, 224);
    cardTitle(`🏺 Cổ vật huyền thoại  ${cs.relics}/${RELICS.length}`, 669, 196);
    for (let i = 0; i < RELICS.length; i++) {
      const rl = RELICS[i], col = i % 2, row = Math.floor(i / 2);
      const x = 665 + col * 236, y = 212 + row * 58;
      const found = p.relics.includes(rl.id);
      ctx.save();
      rr(ctx, x, y, 228, 50, 9);
      ctx.fillStyle = found ? 'rgba(86,68,26,.66)' : 'rgba(20,28,60,.62)'; ctx.fill();
      ctx.strokeStyle = found ? 'rgba(255,214,110,.5)' : 'rgba(120,144,210,.2)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = '17px serif'; ctx.fillText(found ? rl.icon : '🔒', x + 10, y + 25);
      ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = found ? '#fff4d6' : 'rgba(196,208,236,.72)';
      ctx.fillText(found ? rl.name : 'Cổ vật bí ẩn', x + 36, y + 17, 184);
      ctx.font = `600 9.5px ${FONT}`; ctx.fillStyle = found ? 'rgba(226,214,180,.82)' : 'rgba(160,178,216,.6)';
      ctx.fillText(found ? rl.desc : `Ẩn giấu tại ${ISLAND_BY_ID[rl.island]?.name ?? 'một hòn đảo'}`, x + 36, y + 34, 184);
      ctx.restore();
    }
    // 3) Cá
    card(136, 408, 495, 236);
    cardTitle(`🐟 Loài cá đã câu  ${cs.fish}/${FISH.length}`, 154, 432);
    for (let i = 0; i < FISH.length; i++) {
      const fi = FISH[i], col = i % 4, row = Math.floor(i / 4);
      const x = 150 + col * 117, y = 448 + row * 58;
      const found = p.fish.includes(fi.id);
      ctx.save();
      rr(ctx, x, y, 110, 50, 9);
      ctx.fillStyle = found ? 'rgba(28,72,88,.66)' : 'rgba(20,28,60,.62)'; ctx.fill();
      ctx.strokeStyle = found ? 'rgba(140,220,250,.42)' : 'rgba(120,144,210,.2)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '14px serif'; ctx.fillStyle = found ? '#fff' : 'rgba(180,194,228,.5)';
      ctx.fillText(found ? fi.icon : '🔒', x + 55, y + 15);
      ctx.font = `${found ? 800 : 600} 9.5px ${FONT}`; ctx.fillStyle = found ? '#e6f8ff' : 'rgba(176,192,228,.58)';
      ctx.fillText(found ? fi.name : 'Chưa câu', x + 55, y + 34, 102);
      ctx.restore();
    }
    // 4) Bách khoa
    card(651, 408, 495, 236);
    cardTitle(`📚 Bách khoa hải trình  ${cs.features}/${FEATURES.length}`, 669, 432);
    const fx0 = 669, fw = 460;
    rr(ctx, fx0, 446, fw, 9, 4.5); ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.fill();
    if (cs.features > 0) {
      const cg = ctx.createLinearGradient(fx0, 0, fx0 + fw, 0);
      cg.addColorStop(0, '#7fe3ff'); cg.addColorStop(1, '#ffe08a');
      rr(ctx, fx0 + 1, 447, Math.max(4, (fw - 2) * clamp(cs.features / FEATURES.length, 0, 1)), 7, 3.5); ctx.fillStyle = cg; ctx.fill();
    }
    for (let i = 0; i < GROUPS.length; i++) {
      const gr = GROUPS[i], feats = FEATURES.filter((f) => f.group === gr.id);
      const got = feats.filter((f) => p.features.includes(f.id)).length;
      const y = 482 + i * 22;
      ctx.save();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = '#dfe9ff';
      ctx.fillText(`${gr.icon} ${gr.label}`, fx0, y, 228);
      const bx = fx0 + 236, bw = 168;
      rr(ctx, bx, y - 3, bw, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      if (got > 0) { rr(ctx, bx + 1, y - 2, Math.max(3, (bw - 2) * clamp(got / Math.max(1, feats.length), 0, 1)), 4, 2); ctx.fillStyle = got >= feats.length ? '#8ef0b0' : '#7fb8ff'; ctx.fill(); }
      ctx.textAlign = 'right'; ctx.font = `800 10.5px ${FONT}`; ctx.fillStyle = got >= feats.length ? '#9df5c0' : '#ffe08a';
      ctx.fillText(`${got}/${feats.length}`, fx0 + fw, y);
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `600 10px ${FONT}`; ctx.fillStyle = 'rgba(176,200,240,.68)';
    ctx.fillText('Bộ sưu tập gộp qua mọi chuyến đi trên thiết bị này — không mất khi chìm tàu.', fx0, 630, fw);
    ctx.restore();
  }
}

function drawPauseOverlay(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  dim(ctx, 0.66);
  glass(ctx, 380, 172, 520, 480, 22, { top: 'rgba(46,60,128,.96)', fill: 'rgba(12,18,44,.96)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.42)', shadow: 28, sheen: 0.1 });
  glowText(ctx, '⏸️ TẠM DỪNG', W / 2, 238, { size: 34, color: '#ffe8a3', glow: 'rgba(255,170,70,.45)', blur: 18 });
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 14px ${FONT}`; ctx.fillStyle = '#d6e6ff';
  ctx.fillText(`${titleOf(s)} · Cấp ${s.level} · ${fmt(s.gold)} 🪙 · ${s.relics.length}/6 cổ vật`, W / 2, 274);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(188,208,248,.8)';
  ctx.fillText(`Đảo ${s.counters.discovered}/${ISLANDS.length} · Tàu hạ ${s.counters.shipsSunk} · Cá ${s.counters.fishCaught} · Kho báu ${s.counters.treasures}/${CHEST_COUNT}`, W / 2, 300);
  ctx.fillStyle = 'rgba(160,190,240,.6)';
  ctx.fillText('Tiến trình đã được lưu tự động', W / 2, 328);
  ctx.restore();
  pbtn(ctx, R.pauseResume, g.touch ? '▶️ Tiếp Tục' : '▶️ Tiếp Tục  (P / Esc)', { hover: inRect(R.pauseResume, px, py), color: 'rgba(38,128,88,.96)', size: 17 });
  pbtn(ctx, R.pauseCodex, g.touch ? '📚 Bách Khoa' : '📚 Bách Khoa  (C)', { hover: inRect(R.pauseCodex, px, py), color: 'rgba(44,86,170,.95)' });
  pbtn(ctx, R.pauseMenu, '🏠 Về Menu Chính', { hover: inRect(R.pauseMenu, px, py), color: 'rgba(120,56,86,.95)' });
  pbtn(ctx, R.pauseSettings, '⚙️ Cài Đặt', { hover: inRect(R.pauseSettings, px, py), color: 'rgba(72,66,128,.95)' });
  pbtn(ctx, R.pauseCaptain, g.touch ? `🏅 Hồ Sơ Thuyền Trưởng  ·  🔥 ${g.profile.streak} ngày` : `🏅 Hồ Sơ Thuyền Trưởng  ·  🔥 ${g.profile.streak} ngày  (H)`, { hover: inRect(R.pauseCaptain, px, py), color: 'rgba(132,92,36,.95)', size: 12 });
}

function drawSettings(ctx: Ctx, g: UIState, px: number, py: number) {
  dim(ctx, 0.7);
  glass(ctx, 380, 150, 520, 424, 22, { top: 'rgba(46,60,128,.97)', fill: 'rgba(12,18,44,.97)', bottom: 'rgba(6,10,26,.98)', border: 'rgba(156,190,255,.42)', shadow: 28, sheen: 0.1 });
  glowText(ctx, '⚙️ CÀI ĐẶT', W / 2, 192, { size: 26, color: '#ffe8a3', glow: 'rgba(255,170,70,.4)', blur: 14 });
  const keys: (keyof Settings)[] = ['sound', 'shake', 'reduce', 'post'];
  const labels = ['🔊 Âm thanh', '📳 Rung màn hình', '🌿 Giảm hiệu ứng', '✨ Hậu kỳ ánh sáng'];
  const descs = ['Hiệu ứng âm thanh & nhạc nền', 'Rung màn hình khi nổ, va chạm mạnh', 'Ít hạt, mưa thưa và giảm hiệu ứng', 'Bloom, sắc sai và hạt phim điện ảnh'];
  ctx.save();
  ctx.textBaseline = 'middle';
  for (let i = 0; i < keys.length; i++) {
    const r = R.setRow(i), k = keys[i], on = g.settings[k], hov = inRect(r, px, py);
    ctx.save();
    rr(ctx, r.x, r.y, r.w, r.h, 11);
    ctx.fillStyle = hov ? 'rgba(82,112,206,.38)' : 'rgba(22,32,74,.6)'; ctx.fill();
    ctx.strokeStyle = on ? 'rgba(140,220,190,.34)' : 'rgba(140,166,230,.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'left'; ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#f2f6ff';
    ctx.fillText(labels[i], r.x + 16, r.y + 15);
    ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(186,206,245,.7)';
    ctx.fillText(descs[i], r.x + 16, r.y + 31);
    // Nút gạt
    const sw = 50, sh = 26, sx = r.x + r.w - sw - 12, sy = r.y + (r.h - sh) / 2;
    rr(ctx, sx, sy, sw, sh, sh / 2);
    ctx.fillStyle = on ? 'rgba(58,180,128,.95)' : 'rgba(48,56,88,.95)'; ctx.fill();
    ctx.strokeStyle = on ? 'rgba(170,255,220,.7)' : 'rgba(140,160,210,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    const kx = on ? sx + sw - sh / 2 : sx + sh / 2;
    ctx.beginPath(); ctx.arc(kx, sy + sh / 2, sh / 2 - 3.5, 0, TAU); ctx.fillStyle = on ? '#fff' : '#aeb8d8'; ctx.fill();
    ctx.font = `800 10.5px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = on ? '#9df5c0' : 'rgba(180,194,228,.6)';
    ctx.fillText(on ? 'BẬT' : 'TẮT', sx - 8, r.y + r.h / 2 + 1);
  }
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,196,240,.66)';
  ctx.fillText('Cài đặt được lưu tự động trên thiết bị này', W / 2, 470);
  ctx.restore();
  pbtn(ctx, R.setClose, '✓ Xong', { hover: inRect(R.setClose, px, py), color: 'rgba(38,128,88,.96)', size: 15 });
}

// ---------- Menu, màn kết thúc, điều phối vẽ ----------
// Dải hồ sơ thuyền trưởng trên menu: cấp bậc Danh vọng, chuỗi ngày, hành trình ngày, lối vào hồ sơ.
function drawMenuProfile(ctx: Ctx, g: UIState, px: number, py: number) {
  const p = g.profile, today = dateKey(), rk = rankOf(p), cs = collectionSummary(p), wk = weeklyView(p, today);
  const dDone = p.dailyDone === today;
  // Trái: cấp bậc + XP + đặc quyền kế tiếp
  const l = R.profileLeft, lh = inRect(l, px, py);
  glass(ctx, l.x, l.y, l.w, l.h, 14, {
    top: lh ? 'rgba(72,102,196,.86)' : 'rgba(30,42,90,.8)', fill: lh ? 'rgba(28,44,120,.8)' : 'rgba(10,16,40,.74)',
    bottom: 'rgba(6,10,26,.88)', border: lh ? 'rgba(180,220,255,.55)' : undefined, shadow: 10,
  });
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.beginPath(); ctx.arc(l.x + 28, l.y + 28, 16, 0, TAU);
  const bg = ctx.createLinearGradient(l.x + 12, l.y + 12, l.x + 44, l.y + 44);
  bg.addColorStop(0, '#ffe9a8'); bg.addColorStop(1, '#d98b2b');
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.font = '16px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(rk.def.icon, l.x + 28, l.y + 29);
  ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#fff1c9';
  ctx.fillText(`${rk.def.name} · Danh vọng ${fmt(p.xp)} XP`, l.x + 52, l.y + 17);
  ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(190,214,250,.84)';
  ctx.fillText(rk.next ? `Còn ${rk.next.xp - p.xp} XP → ${rk.next.icon} ${rk.next.name}` : 'Cấp bậc tối đa — huyền thoại biển cả!', l.x + 52, l.y + 32);
  const bx = l.x + 52, bw = l.w - 66;
  rr(ctx, bx, l.y + 42, bw, 7, 3.5); ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.fill();
  if (rk.pct > 0) {
    const xg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    xg.addColorStop(0, '#7fe3ff'); xg.addColorStop(1, '#ffe08a');
    rr(ctx, bx + 1, l.y + 43, Math.max(4, (bw - 2) * rk.pct), 5, 2.5); ctx.fillStyle = xg; ctx.fill();
  }
  ctx.restore();
  // Giữa: chuỗi + Khiên Chuỗi + lộ trình 7 ngày + hành trình hôm nay + việc nên làm tiếp theo
  const c = R.profileCenter, ch = inRect(c, px, py);
  const rm = roadmap7(p, today);
  const liveNow = g.s && g.phase !== 'done' ? g.s : null;
  const liveDailyToday = !!(liveNow && liveNow.daily && liveNow.dailyKey === today && !dDone);
  const dvMenu = liveDailyToday ? dailyProgress(liveNow!, today, p.streak) : null;
  const na = nextBestAction(p, liveNow, today);
  glass(ctx, c.x, c.y, c.w, c.h, 14, {
    top: ch ? 'rgba(72,102,196,.86)' : 'rgba(30,42,90,.8)', fill: ch ? 'rgba(28,44,120,.8)' : 'rgba(10,16,40,.74)',
    bottom: 'rgba(6,10,26,.88)', border: ch ? 'rgba(180,220,255,.55)' : undefined, shadow: 10,
  });
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  // Hàng 1: chuỗi + khiên | thử thách tuần
  ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#ffd98a';
  const streakTxt = `🔥 Chuỗi ${p.streak} ngày`;
  ctx.fillText(streakTxt, c.x + 14, c.y + 16);
  const sw = ctx.measureText(streakTxt).width;
  for (let i = 0; i < rm.maxShields; i++) {
    const sx = c.x + 14 + sw + 7 + i * 16;
    rr(ctx, sx, c.y + 8, 13, 15, 4);
    const owned = i < rm.shields;
    ctx.fillStyle = owned ? 'rgba(52,104,190,.85)' : 'rgba(22,34,76,.72)'; ctx.fill();
    ctx.strokeStyle = owned ? 'rgba(150,206,255,.8)' : 'rgba(118,146,214,.32)'; ctx.lineWidth = 1; ctx.stroke();
    drawShieldGlyph(ctx, sx + 6.5, c.y + 15.5, 3.9, owned);
  }
  const wDone = wk.items.filter((i) => i.done).length;
  ctx.textAlign = 'right';
  ctx.font = `700 11px ${FONT}`; ctx.fillStyle = wk.claimable > 0 ? '#9df5c0' : 'rgba(190,214,250,.82)';
  ctx.fillText(wk.claimable > 0 ? `🎯 Tuần ${wDone}/3 · ${wk.claimable} thưởng chờ nhận!` : `🎯 Tuần ${wDone}/3 · còn ${wk.daysLeft} ngày`, c.x + c.w - 14, c.y + 16);
  // Hàng 2: lộ trình 7 ngày | hành trình hôm nay
  const segX = c.x + 14, segW = 22, segGap = 4;
  for (let i = 0; i < rm.days.length; i++) {
    const d = rm.days[i], sx = segX + i * (segW + segGap);
    const done = d.state === 'done', cur = d.state === 'today' || (done && d.day === rm.cycleDay && rm.touchedToday);
    rr(ctx, sx, c.y + 29, segW, 7, 3.5);
    if (done) { ctx.fillStyle = cur ? '#fff0c2' : '#ffd166'; ctx.fill(); }
    else if (cur) { ctx.fillStyle = 'rgba(110,190,255,.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(180,228,255,.85)'; ctx.lineWidth = 1; ctx.stroke(); }
    else { ctx.fillStyle = d.shield ? 'rgba(110,140,214,.42)' : 'rgba(96,118,186,.24)'; ctx.fill(); }
    if (d.shield) { ctx.fillStyle = d.state === 'upcoming' ? 'rgba(170,204,255,.7)' : '#eaf6ff'; ctx.beginPath(); ctx.arc(sx + segW - 3, c.y + 29, 2, 0, TAU); ctx.fill(); }
  }
  ctx.textAlign = 'right'; ctx.font = `700 10.5px ${FONT}`;
  ctx.fillStyle = dDone ? '#9df5c0' : '#dbe6ff';
  const hrsLeft = Math.max(1, 24 - new Date().getHours());
  ctx.fillText(dDone ? '🌅 Hôm nay ✓ · hẹn ngày mai' : liveDailyToday ? `🌅 Hành trình ${dvMenu!.doneCount}/3 · ⏳ ~${hrsLeft}h` : `🌅 Hàng Ngày +${dailyRewardXp(p.streak)} XP, +${dailyRewardGold(p.streak)} 🪙 · ⏳ ~${hrsLeft}h`, c.x + c.w - 14, c.y + 32);
  // Hàng 3: việc nên làm tiếp theo
  ctx.textAlign = 'left';
  ctx.font = '12px serif'; ctx.fillStyle = '#ffe6a8';
  ctx.fillText('✨', c.x + 13, c.y + 47);
  ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = na.tag === 'weekly' ? '#a9f6cb' : '#ffe9bd';
  ctx.fillText(`${na.icon} ${na.title}`, c.x + 30, c.y + 47, c.w - 44);
  ctx.restore();
  // Phải: nút mở Hồ sơ thuyền trưởng + tóm tắt bộ sưu tập
  const r = R.profileMenu, rh = inRect(r, px, py);
  pbtn(ctx, r, '', { hover: rh, color: 'rgba(98,74,150,.95)', size: 13.5 });
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#f4f0ff';
  ctx.fillText('🏅 Hồ Sơ Thuyền Trưởng', r.x + 16, r.y + 19);
  ctx.textAlign = 'right';
  ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${cs.achievements}/${ACHIEVEMENT_COUNT} 🏆`, r.x + r.w - 16, r.y + 19);
  ctx.textAlign = 'left';
  ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(206,220,255,.82)';
  ctx.fillText(`🗺️ ${cs.islands}/${ISLANDS.length} đảo · 🏺 ${cs.relics}/${RELICS.length} cổ vật · 🐟 ${cs.fish}/${FISH.length} cá`, r.x + 16, r.y + 38);
  if (wk.claimable > 0 || !dDone) {
    ctx.beginPath(); ctx.arc(r.x + r.w - 11, r.y + 34, 4, 0, TAU);
    ctx.fillStyle = wk.claimable > 0 ? '#9df5c0' : '#ffd166'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();
}

function drawMenu(ctx: Ctx, g: UIState, t: number, px: number, py: number) {
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(4,10,28,.62)'); vg.addColorStop(0.42, 'rgba(4,10,26,.16)'); vg.addColorStop(1, 'rgba(2,7,18,.84)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createRadialGradient(W / 2, 200, 20, W / 2, 200, 480);
  sg.addColorStop(0, `rgba(255,188,86,${0.21 + 0.05 * Math.sin(t * 0.8)})`);
  sg.addColorStop(1, 'rgba(255,188,86,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // Scrim tối trung tâm: đảo nền không cắt ngang chữ thống kê / nút / chip độ khó
  const cs = ctx.createRadialGradient(W / 2, 440, 80, W / 2, 440, 430);
  cs.addColorStop(0, 'rgba(4,10,26,.5)'); cs.addColorStop(0.6, 'rgba(4,10,26,.34)'); cs.addColorStop(1, 'rgba(4,10,26,0)');
  ctx.fillStyle = cs; ctx.fillRect(0, 0, W, H);
  // Dải tối đáy cho kỷ lục + hướng dẫn
  const fb = ctx.createLinearGradient(0, 584, 0, 678);
  fb.addColorStop(0, 'rgba(3,8,20,0)'); fb.addColorStop(0.32, 'rgba(3,8,20,.74)'); fb.addColorStop(1, 'rgba(3,8,20,.88)');
  ctx.fillStyle = fb; ctx.fillRect(0, 584, W, 94);
  // Cánh hải âu trang trí
  ctx.save();
  ctx.strokeStyle = 'rgba(235,246,255,.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const bx = 140 + i * 64 + Math.sin(t * 0.5 + i) * 14, by = 96 + (i % 2) * 30 + Math.cos(t * 0.7 + i * 2) * 6;
    const w = 10 + (i % 2) * 4, fl = Math.sin(t * 4 + i * 1.7) * 4;
    ctx.beginPath(); ctx.moveTo(bx - w, by - 3 + fl); ctx.quadraticCurveTo(bx - w / 2, by - 8, bx, by); ctx.quadraticCurveTo(bx + w / 2, by - 8, bx + w, by - 3 + fl); ctx.stroke();
  }
  ctx.restore();

  // Nhãn trên cùng: viên kính nhỏ để không chạm tiêu đề
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 12.5px ${FONT}`;
  const tag = '⚓ GAMEVERSE FLAGSHIP  ·  PHIÊU LƯU BIỂN CẢ · GÓC NHÌN THỨ NHẤT';
  const tagW = ctx.measureText(tag).width + 34;
  rr(ctx, W / 2 - tagW / 2, 82, tagW, 28, 14);
  ctx.fillStyle = 'rgba(6,16,40,.62)'; ctx.fill();
  ctx.strokeStyle = 'rgba(150,214,255,.34)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = '#c8eeff';
  ctx.fillText(tag, W / 2, 97);
  ctx.restore();
  glowText(ctx, 'HẢI TRÌNH', W / 2, 216, { size: 90, color: '#fff4d0', glow: 'rgba(255,170,60,.72)', blur: 34, stroke: 'rgba(8,18,44,.94)' });
  glowText(ctx, 'HUYỀN THOẠI', W / 2, 280, { size: 44, color: '#ffe08a', glow: 'rgba(120,220,255,.5)', blur: 20, stroke: 'rgba(8,18,44,.94)' });
  // Đường trang trí
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,130,.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(W / 2 - 250, 307); ctx.lineTo(W / 2 - 26, 307); ctx.moveTo(W / 2 + 26, 307); ctx.lineTo(W / 2 + 250, 307); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(W / 2, 307, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 13px ${FONT}`;
  const statTxt = '12 hòn đảo  ·  6 cổ vật  ·  12 loài cá  ·  8 mặt hàng  ·  100 tính năng';
  const stW = ctx.measureText(statTxt).width + 36;
  rr(ctx, W / 2 - stW / 2, 317, stW, 26, 13);
  ctx.fillStyle = 'rgba(6,14,36,.66)'; ctx.fill();
  ctx.strokeStyle = 'rgba(150,214,255,.26)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(228,240,255,.94)';
  ctx.fillText(statTxt, W / 2, 331);
  // Chọn độ khó: nhãn nằm gọn phía trên hàng chip
  ctx.textAlign = 'left'; ctx.font = `800 11px ${FONT}`; ctx.fillStyle = 'rgba(190,218,255,.86)';
  ctx.fillText('ĐỘ KHÓ', R.diffChip(0).x + 4, 355);
  ctx.restore();
  const diffs: Diff[] = ['easy', 'normal', 'hard'];
  const dcol = ['rgba(36,112,86,.95)', 'rgba(168,102,34,.95)', 'rgba(150,46,56,.95)'];
  for (let i = 0; i < 3; i++) {
    const r = R.diffChip(i), on = g.diff === diffs[i];
    pbtn(ctx, r, DIFF_LABEL[diffs[i]], { hover: inRect(r, px, py), color: on ? dcol[i] : 'rgba(28,40,86,.88)', size: 12 });
    if (on) { ctx.save(); ctx.strokeStyle = 'rgba(255,240,190,.92)'; ctx.lineWidth = 2; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke(); ctx.restore(); }
  }
  pbtn(ctx, R.play, g.hasSave ? '⛵ Chơi Tiếp' : '⛵ Bắt Đầu Hành Trình', {
    hover: inRect(R.play, px, py), color: g.hasSave ? 'rgba(36,128,96,.97)' : 'rgba(206,118,32,.97)', size: 21,
  });
  if (g.hasSave) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 11px ${FONT}`; ctx.fillStyle = '#b8f2ff';
    const badge = '💾 Có bản lưu tự động';
    const bw = ctx.measureText(badge).width + 22;
    rr(ctx, W / 2 - bw / 2, R.play.y - 19, bw, 20, 10); ctx.fillStyle = 'rgba(8,22,48,.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(140,220,255,.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillText(badge, W / 2, R.play.y - 9);
    ctx.restore();
  }
  pbtn(ctx, R.fresh, '🌊 Chơi Mới', { hover: inRect(R.fresh, px, py), color: 'rgba(40,86,164,.94)', size: 13.5 });
  pbtn(ctx, R.daily, '🌅 Hàng Ngày', { hover: inRect(R.daily, px, py), color: 'rgba(120,76,164,.94)', size: 13.5 });
  // Nút Bách Khoa: chữ căn trái + huy hiệu tiến độ nằm gọn bên trong nút
  const cbtn = R.codexMenu;
  pbtn(ctx, cbtn, '', { hover: inRect(cbtn, px, py), color: 'rgba(64,82,138,.94)', size: 13.5 });
  const unlocked = Object.keys(g.codexCache).length;
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#f0f5ff';
  ctx.fillText('📚 Bách Khoa', cbtn.x + 13, cbtn.y + cbtn.h / 2 + 1);
  rr(ctx, cbtn.x + cbtn.w - 52, cbtn.y + 11, 42, 20, 10); ctx.fillStyle = 'rgba(8,20,44,.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,.6)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `800 9.5px ${FONT}`; ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${unlocked}/${FEATURES.length}`, cbtn.x + cbtn.w - 31, cbtn.y + 22);
  ctx.restore();
  pbtn(ctx, R.settingsMenu, '⚙️ Cài Đặt', { hover: inRect(R.settingsMenu, px, py), color: 'rgba(64,82,138,.94)', size: 13.5 });

  // Kỷ lục + hướng dẫn
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 13.5px ${FONT}`; ctx.fillStyle = '#ffe3a8';
  ctx.fillText(`🏆 Kỷ lục ${fmt(g.best)} điểm  ·  ${g.wins} lần chạm Huyền Thoại`, W / 2, 612);
  ctx.font = `600 12px ${FONT}`; ctx.fillStyle = 'rgba(222,236,255,.86)';
  ctx.fillText(g.touch ? 'Chạm để chọn  ·  Nút ảo lái tàu, bắn pháo, câu cá và tương tác' : 'WASD / Mũi tên lái tàu  ·  Shift căng buồm  ·  Space bắn  ·  E tương tác  ·  B hải đồ  ·  C bách khoa  ·  P tạm dừng', W / 2, 640);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(160,200,240,.72)';
  ctx.fillText('Chơi bằng chuột, bàn phím hoặc cảm ứng — tiến trình tự động lưu trên thiết bị', W / 2, 662);
  ctx.textAlign = 'left'; ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(170,196,235,.62)';
  ctx.fillText('HẢI TRÌNH HUYỀN THOẠI · v5 · góc nhìn thứ nhất', 18, 704);
  ctx.textAlign = 'right';
  ctx.fillText('GameVerse Studio', W - 18, 704);
  ctx.restore();
  drawMenuProfile(ctx, g, px, py);
}

function drawDone(ctx: Ctx, g: UIState, s: HS, t: number, px: number, py: number) {
  const win = s.phase === 'win';
  dim(ctx, 0.74);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(W / 2, 330, 30, W / 2, 330, 480);
  glow.addColorStop(0, win ? 'rgba(255,190,80,.20)' : 'rgba(140,80,255,.14)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // Tia sáng cho chiến thắng
  if (win) {
    ctx.save();
    ctx.translate(W / 2, 330);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const a = t * 0.16 + (i / 10) * TAU;
      ctx.rotate(0);
      ctx.fillStyle = `rgba(255,214,130,${0.045 + 0.025 * Math.sin(t * 2 + i)})`;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 620, Math.sin(a) * 620); ctx.lineTo(Math.cos(a + 0.1) * 620, Math.sin(a + 0.1) * 620); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  glass(ctx, 300, 64, 680, 616, 24, {
    top: win ? 'rgba(74,64,140,.96)' : 'rgba(92,42,58,.96)', fill: 'rgba(14,18,46,.96)', bottom: 'rgba(6,9,24,.98)',
    border: win ? 'rgba(255,214,130,.55)' : 'rgba(255,150,160,.4)', shadow: 32, sheen: 0.12,
  });
  glowText(ctx, win ? '🏆 HUYỀN THOẠI BIỂN CẢ' : '☠️ HÀNH TRÌNH KHÉP LẠI', W / 2, 122, {
    size: win ? 32 : 31, color: win ? '#fff3cf' : '#ffd6d6', glow: win ? 'rgba(255,170,60,.65)' : 'rgba(255,90,90,.45)', blur: 22, stroke: 'rgba(6,10,24,.85)',
  });
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 13px ${FONT}`; ctx.fillStyle = win ? '#ffe8b8' : '#ffd0d6';
  ctx.fillText(win ? 'Kraken đã bị đánh bại! Tên ngươi sẽ được hát mãi trên mọi đại dương.' : 'Con tàu chìm giữa biển khơi... nhưng huyền thoại thì không bao giờ kết thúc.', W / 2, 154);
  // Huy hiệu hạng
  const rank = legendRank(s), rankLabels: Record<string, string> = { S: 'Huyền Thoại Biển Cả', A: 'Lão Luyện', B: 'Dày Dạn', C: 'Tân Thủ' };
  const rcol: Record<string, [string, string]> = { S: ['#ffe08a', '#d9822b'], A: ['#c8f0ff', '#4a8fe0'], B: ['#d8f0c8', '#4a9a66'], C: ['#e0e4f0', '#6a7799'] };
  const rc = rcol[rank] ?? rcol.B;
  ctx.save();
  const rg = ctx.createRadialGradient(424, 222, 8, 424, 236, 58);
  rg.addColorStop(0, rc[0]); rg.addColorStop(1, rc[1]);
  ctx.shadowColor = rc[0]; ctx.shadowBlur = 24;
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(424, 234, 52, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(424, 234, 52, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#10162e'; ctx.font = `900 54px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(rank, 424, 232);
  ctx.font = `800 9.5px ${FONT}`; ctx.fillStyle = 'rgba(16,22,46,.7)';
  ctx.fillText('HẠNG', 424, 196);
  ctx.restore();
  // Điểm số
  ctx.textAlign = 'left';
  ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#9fe8ff';
  ctx.fillText('ĐIỂM HUYỀN THOẠI', 502, 198);
  ctx.font = `900 44px ${FONT}`; ctx.fillStyle = '#fff4d0';
  ctx.shadowColor = 'rgba(255,190,80,.6)'; ctx.shadowBlur = 16;
  ctx.fillText(fmt(gameScore(s)), 500, 238);
  ctx.shadowBlur = 0;
  ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${rank} · ${rankLabels[rank] ?? ''}`, 502, 272);
  ctx.font = `600 11.5px ${FONT}`; ctx.fillStyle = 'rgba(190,212,248,.72)';
  ctx.fillText(`Độ khó: ${DIFF_LABEL[s.diff]}${s.daily ? ` · Hành trình ${s.dailyKey}` : ''}`, 502, 292);
  // Đường chia
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(346, 306); ctx.lineTo(934, 306); ctx.stroke();
  // Bảng thống kê 2 cột
  const leftRows: [string, string][] = [
    ['⛵ Cấp độ', `${s.level} · ${titleOf(s)}`],
    ['🏝️ Đảo đã khám phá', `${s.counters.discovered}/${ISLANDS.length}`],
    ['🏺 Cổ vật sở hữu', `${s.relics.length}/${RELICS.length}`],
    ['⚔️ Tàu địch đã hạ', `${s.counters.shipsSunk}`],
    ['🎣 Loài cá đã câu', `${Object.keys(s.fish).length}/12`],
  ];
  const rightRows: [string, string][] = [
    ['🎁 Kho báu đã mở', `${s.counters.treasures}/${CHEST_COUNT}`],
    ['🪙 Vàng kiếm được', fmt(s.counters.goldEarned)],
    ['📦 Doanh thu buôn bán', fmt(s.counters.tradeRevenue)],
    ['🌟 Kỷ lục cá nhân', fmt(g.best)],
    ['📜 Nhiệm vụ hoàn thành', `${s.counters.questsDone}`],
  ];
  const col = (rows: [string, string][], x: number, w: number) => {
    rows.forEach(([a, b], i) => {
      const yy = 326 + i * 32;
      ctx.save();
      rr(ctx, x, yy - 14, w, 28, 8); ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.055)'; ctx.fill();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = `600 12.5px ${FONT}`; ctx.fillStyle = 'rgba(208,224,255,.88)';
      ctx.fillText(a, x + 12, yy + 1);
      ctx.textAlign = 'right'; ctx.font = `800 12.5px ${FONT}`; ctx.fillStyle = '#fff4d6';
      ctx.fillText(b, x + w - 12, yy + 1);
      ctx.restore();
    });
  };
  col(leftRows, 344, 292);
  col(rightRows, 644, 292);
  // Dải cổ vật đã thu thập giữa bảng thống kê và lời kết
  for (let i = 0; i < RELICS.length; i++) {
    const rl = RELICS[i], own = hasRelic(s, rl.id), cx = W / 2 + (i - (RELICS.length - 1) / 2) * 40, cy = 487;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, TAU);
    ctx.fillStyle = own ? 'rgba(96,74,22,.85)' : 'rgba(12,18,40,.7)'; ctx.fill();
    ctx.strokeStyle = own ? 'rgba(255,214,110,.9)' : 'rgba(140,160,220,.28)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = own ? 1 : 0.4;
    ctx.font = own ? '15px serif' : '10px serif';
    ctx.fillText(own ? rl.icon : '🔒', cx, cy + 1);
    ctx.restore();
  }
  // Dải tiến bộ thuyền trưởng: Danh vọng, chuỗi ngày, gợi ý "gần đạt", thưởng chuyến tới
  const prof = g.profile, rk = rankOf(prof), dm = g.doneMeta;
  glass(ctx, 344, 504, 592, 54, 12, { top: 'rgba(52,64,130,.86)', fill: 'rgba(12,18,44,.82)', bottom: 'rgba(6,10,26,.9)', border: 'rgba(160,190,255,.28)', shadow: 8 });
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const gl = 360, gy = 519, bw = 560;
  ctx.font = `800 12px ${FONT}`; ctx.fillStyle = '#ffe08a';
  const rkTxt = `${rk.def.icon} ${rk.def.name}`;
  ctx.fillText(rkTxt, gl, gy);
  const rkW = ctx.measureText(rkTxt).width;
  if (dm && dm.xpGain > 0) {
    ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#8ef0b0';
    ctx.fillText(`+${dm.xpGain} XP`, gl + rkW + 10, gy);
  }
  ctx.textAlign = 'right'; ctx.font = `700 11.5px ${FONT}`; ctx.fillStyle = '#ffd98a';
  ctx.fillText(`🔥 ${prof.streak} ngày`, gl + bw, gy);
  rr(ctx, gl, gy + 9, bw, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
  if (rk.pct > 0) {
    const xg = ctx.createLinearGradient(gl, 0, gl + bw, 0); xg.addColorStop(0, '#7fe3ff'); xg.addColorStop(1, '#ffe08a');
    rr(ctx, gl + 1, gy + 10, Math.max(4, (bw - 2) * rk.pct), 4, 2); ctx.fillStyle = xg; ctx.fill();
  }
  ctx.textAlign = 'left'; ctx.font = `600 10.5px ${FONT}`; ctx.fillStyle = 'rgba(200,220,252,.88)';
  const nearTxt = g.doneNear ? `🎯 Gần đạt: ${g.doneNear.def.icon} ${g.doneNear.def.name} (${g.doneNear.cur}/${g.doneNear.need})` : '🏆 Đã mở hết thành tựu — đỉnh cao huyền thoại!';
  ctx.fillText(nearTxt.slice(0, 58), gl, gy + 27);
  ctx.textAlign = 'right'; ctx.fillStyle = '#9fe8ff';
  const dailyTxt = g.lastDailyDone ? '🌅 Hành trình ngày ✓' : (dm && dm.unlocked.length ? `🏆 +${dm.unlocked.length} thành tựu mới` : `🎁 Chuyến tới +${startBonusOf(prof).total.gold} 🪙`);
  ctx.fillText(dailyTxt, gl + bw, gy + 27);
  ctx.restore();
  ctx.restore();
  pbtn(ctx, R.doneAgain, '🔄 Chơi Lại', { hover: inRect(R.doneAgain, px, py), color: 'rgba(38,128,88,.97)', size: 16 });
  pbtn(ctx, R.doneProfile, '🏅 Hồ sơ', { hover: inRect(R.doneProfile, px, py), color: 'rgba(98,74,150,.95)', size: 13 });
  pbtn(ctx, R.doneMenu, '🏠 Về Menu', { hover: inRect(R.doneMenu, px, py), color: 'rgba(60,80,150,.95)', size: 14 });
}

// Dải chúc mừng khi thăng cấp / thành tựu / xong hành trình ngày / nhận thưởng tuần
function drawCelebrate(ctx: Ctx, g: UIState) {
  const DUR = 2.8, el = DUR - g.celebrateT;
  const inP = clamp(el / 0.35, 0, 1), outP = clamp(g.celebrateT / 0.45, 0, 1);
  const a = Math.min(inP, outP);
  const ease = 1 - Math.pow(1 - inP, 3);
  const baseY = g.panel === 'captain' ? 584 : 86;
  const w = 610, h = 76, x = (W - w) / 2, y = baseY - (1 - ease) * 38;
  const cy = y + h / 2;
  ctx.save();
  ctx.globalAlpha = a;
  const gg = ctx.createRadialGradient(W / 2, cy, 12, W / 2, cy, 420);
  gg.addColorStop(0, 'rgba(255,214,110,.3)'); gg.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = gg; ctx.fillRect(W / 2 - 440, y - 70, 880, h + 140);
  glass(ctx, x, y, w, h, 20, {
    top: 'rgba(168,116,38,.97)', fill: 'rgba(60,40,14,.96)', bottom: 'rgba(26,17,8,.98)',
    border: 'rgba(255,228,156,.92)', shadow: 26, sheen: 0.22,
  });
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 44, cy, 25, 0, TAU);
  const ig = ctx.createLinearGradient(x + 19, cy - 25, x + 69, cy + 25);
  ig.addColorStop(0, '#fff0b8'); ig.addColorStop(1, '#d98b2b');
  ctx.fillStyle = ig; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = '25px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(g.celebrateIcon, x + 44, cy + 1);
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 21px ${FONT}`; ctx.fillStyle = '#fff5d6';
  ctx.shadowColor = 'rgba(255,190,80,.75)'; ctx.shadowBlur = 12;
  ctx.fillText(g.celebrateText, W / 2 + 22, y + 27, w - 130);
  ctx.shadowBlur = 0;
  ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = 'rgba(255,238,206,.92)';
  ctx.fillText(g.celebrateSub, W / 2 + 22, y + 52, w - 130);
  // Tia sáng lấp lánh quanh dải
  const n = g.settings.reduce ? 6 : 16;
  for (let i = 0; i < n; i++) {
    const ph = el * 2.4 + i * 1.7;
    const sx = W / 2 + Math.cos(i * 2.399) * (w / 2 + 26 + Math.sin(ph) * 22);
    const sy = cy + Math.sin(i * 1.31) * (h / 2 + 24) + Math.cos(ph) * 12;
    const sa = (0.35 + 0.65 * Math.abs(Math.sin(ph))) * a;
    const sz = 3 + (i % 4) * 1.5 + Math.sin(ph) * 1.4;
    ctx.save();
    ctx.globalAlpha = sa;
    ctx.fillStyle = i % 3 === 0 ? '#fff6cf' : i % 3 === 1 ? '#ffd166' : '#9fe8ff';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sz); ctx.lineTo(sx + sz * 0.42, sy); ctx.lineTo(sx, sy + sz); ctx.lineTo(sx - sz * 0.42, sy); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - sz, sy); ctx.lineTo(sx, sy + sz * 0.42); ctx.lineTo(sx + sz, sy); ctx.lineTo(sx, sy - sz * 0.42); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawAll(ctx: Ctx, g: UIState, st: Stage, t: number, parts: Particles, px: number, py: number) {
  ctx.clearRect(0, 0, W, H);
  if (g.phase === 'menu') {
    g.menuS.x = 950; g.menuS.y = 1500; g.menuS.heading = -Math.PI / 2 + 0.42; g.menuS.speed = 0;
    g.anchoredNow = false;
    drawWorld(ctx, g, g.menuS, t, parts);
    drawMenu(ctx, g, t, px, py);
    if (g.panel === 'codex') drawCodex(ctx, g, px, py);
    else if (g.panel === 'settings') drawSettings(ctx, g, px, py);
    else if (g.panel === 'captain') drawCaptain(ctx, g, px, py);
  } else if (g.s) {
    const s = g.s;
    if (g.phase === 'done') {
      drawWorld(ctx, g, s, t, parts);
      drawDone(ctx, g, s, t, px, py);
      if (g.panel === 'settings') drawSettings(ctx, g, px, py);
      else if (g.panel === 'captain') drawCaptain(ctx, g, px, py);
    } else {
      drawWorld(ctx, g, s, t, parts);
      drawHud(ctx, g, s, t, px, py);
      if (g.touch) drawTouchUI(ctx, g, s, t, st);
      drawPrompt(ctx, g, s);
      drawFishUI(ctx, g, s, t);
      drawBanner(ctx, g, t);
      drawFloats(ctx, g, t);
      if (g.panel === 'port') drawPortPanel(ctx, g, s, t, px, py);
      else if (g.panel === 'codex') drawCodex(ctx, g, px, py);
      else if (g.panel === 'map') drawMapOverlay(ctx, g, s, t, px, py);
      else if (g.panel === 'pause') drawPauseOverlay(ctx, g, s, t, px, py);
      else if (g.panel === 'settings') drawSettings(ctx, g, px, py);
      else if (g.panel === 'captain') drawCaptain(ctx, g, px, py);
    }
  }
  if (g.flash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,242,205,${Math.min(0.45, g.flash * 0.32)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (g.celebrateT > 0.01) drawCelebrate(ctx, g);
}





