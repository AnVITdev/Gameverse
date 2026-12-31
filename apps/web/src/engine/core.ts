// Shared mini engine: canvas stage, input, loop, audio synth, storage, particles, buttons.
import { installPlaykit } from './playkit';

export type Ctx = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randInt = (a: number, b: number) => Math.floor(a + Math.random() * (b - a + 1));
export const choice = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
export const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN');

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const store = {
  get<T>(k: string, def: T): T {
    try {
      const v = localStorage.getItem('gv:' + k);
      return v == null ? def : (JSON.parse(v) as T);
    } catch {
      return def;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem('gv:' + k, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  },
};

export function markPlayed(id: string) {
  const cur = store.get<string[]>('recent', []).filter((x) => x !== id);
  cur.unshift(id);
  store.set('recent', cur.slice(0, 6));
  recordPlay(id);
  installPlaykit(id);
}

// ---------- Shared stats & achievements (gv:stats) ----------
export interface Badge { id: string; name: string; icon: string; }
export const BADGES: Badge[] = [
  { id: 'first-play', name: 'Start', icon: '🎮' },
  { id: 'ten-plays', name: 'Ten games', icon: '🔟' },
  { id: 'fifty-plays', name: 'Persistent', icon: '🎯' },
  { id: 'explorer', name: 'Explorer', icon: '🧭' },
  { id: 'collector', name: 'Collector', icon: '🗺️' },
  { id: 'scorer', name: 'Expert', icon: '🏆' },
  { id: 'legend', name: 'Legendary', icon: '👑' },
  { id: 'streak', name: 'Day streak', icon: '🔥' },
  { id: 'daily', name: 'Daily challenge', icon: '📅' },
];

let toastBox: HTMLDivElement | null = null;
/** Show a small popup notice (badges, new records). Safe on non-browser environments. */
export function showToast(text: string, icon = '🏅') {
  if (typeof document === 'undefined' || typeof document.body === 'undefined') return;
  if (!toastBox) {
    toastBox = document.createElement('div');
    toastBox.className = 'g-toasts';
    document.body.appendChild(toastBox);
  }
  const el = document.createElement('div');
  el.className = 'g-toast';
  el.textContent = `${icon} ${text}`;
  toastBox.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2400);
  setTimeout(() => el.remove(), 2900);
}
export interface TodayLog { day: string; plays: number; ids: string[]; records: number; }
export interface Stats {
  plays: Record<string, number>;
  totalPlays: number;
  high: Record<string, number>;
  stars: number;
  badges: string[];
  streak: number;
  lastDay: string;
  dailyDone: string;
  xp: number;
  questDay: string;
  questClaimed: string[];
  today: TodayLog;
}
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function todayOf(s: Stats): TodayLog {
  const k = dayKey();
  if (!s.today || s.today.day !== k) return { day: k, plays: 0, ids: [], records: 0 };
  return s.today;
}
export const stats = {
  get(): Stats {
    const s = store.get<Partial<Stats>>('stats', {});
    const t = s.today;
    return {
      plays: s.plays ?? {},
      totalPlays: s.totalPlays ?? 0,
      high: s.high ?? {},
      stars: s.stars ?? 0,
      badges: Array.isArray(s.badges) ? s.badges : [],
      streak: s.streak ?? 0,
      lastDay: s.lastDay ?? '',
      dailyDone: s.dailyDone ?? '',
      xp: s.xp ?? 0,
      questDay: s.questDay ?? '',
      questClaimed: Array.isArray(s.questClaimed) ? s.questClaimed : [],
      today: t && typeof t.day === 'string' && Array.isArray(t.ids) ? t : { day: '', plays: 0, ids: [], records: 0 },
    };
  },
  save(s: Stats) {
    store.set('stats', s);
  },
};

// ---------- Levels & XP (motivation returns) ----------
export const LEVEL_TITLES = ['Rookie', 'Player', 'Score Hunter', 'Expert', 'Master', 'Legendary', 'Arena King', 'Immortal'];
const LEVEL_XP = [0, 100, 260, 480, 760, 1100, 1500, 2000, 2600, 3300];
export interface LevelInfo { level: number; title: string; base: number; next: number; into: number; need: number; pct: number; }
export function levelInfo(xp: number): LevelInfo {
  const x = Math.max(0, Math.floor(xp || 0));
  let level = 1;
  while (level < 10 && x >= LEVEL_XP[level]) level++;
  if (x >= LEVEL_XP[9]) level = 10 + Math.floor((x - LEVEL_XP[9]) / 800);
  const base = level <= 10 ? LEVEL_XP[level - 1] : LEVEL_XP[9] + (level - 10) * 800;
  const next = level < 10 ? LEVEL_XP[level] : LEVEL_XP[9] + (level - 9) * 800;
  const need = next - base;
  const into = x - base;
  return { level, title: LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)], base, next, into, need, pct: Math.max(0, Math.min(100, Math.round((into / need) * 100))) };
}
export interface Quest { id: string; icon: string; title: string; target: number; progress: number; done: boolean; claimed: boolean; stars: number; xp: number; }
/** Daily tasks (calculated from today’s log) — shared between hub and test. */ 
export function questsFrom(s: Stats): Quest[] {
  const k = dayKey();
  const t = s.today && s.today.day === k ? s.today : { day: k, plays: 0, ids: [], records: 0 };
  const claimed = s.questDay === k ? s.questClaimed : [];
  const defs = [
    { id: 'play3', icon: '🎮', title: 'Play 3 games today', target: 3, value: t.plays, stars: 1, xp: 30 },
    { id: 'try2', icon: '🧭', title: 'Try 2 different games', target: 2, value: t.ids.length, stars: 1, xp: 40 },
    { id: 'record1', icon: '🏆', title: 'Set 1 new record', target: 1, value: t.records, stars: 2, xp: 50 },
    { id: 'daily', icon: '📅', title: 'Complete today’s challenge', target: 1, value: s.dailyDone === k ? 1 : 0, stars: 2, xp: 80 },
  ];
  return defs.map((d) => ({
    id: d.id, icon: d.icon, title: d.title, target: d.target,
    progress: Math.min(d.target, Math.max(0, d.value)), done: d.value >= d.target, claimed: claimed.includes(d.id),
    stars: d.stars, xp: d.xp,
  }));
}
function grantXp(s: Stats, amount: number): number {
  const before = levelInfo(s.xp).level;
  s.xp = Math.max(0, Math.floor((s.xp || 0) + amount));
  return levelInfo(s.xp).level - before;
}
/** Receive today’s mission reward (completed and not yet received). */ 
export function claimQuest(id: string): Quest | null {
  const s = stats.get();
  const k = dayKey();
  const q = questsFrom(s).find((x) => x.id === id);
  if (!q || !q.done || q.claimed) return null;
  if (s.questDay !== k) { s.questDay = k; s.questClaimed = []; }
  s.questClaimed.push(id);
  s.stars += q.stars;
  const ups = grantXp(s, q.xp);
  const added = refreshBadges(s);
  stats.save(s);
  showToast(`Claim reward: +${q.xp} XP, +${q.stars} ⭐`, '🎁');
  for (let i = 0; i < ups; i++) showToast(`Level up ${levelInfo(s.xp).level}: ${levelInfo(s.xp).title}!`, '⬆️');
  for (const b of added) showToast(`Badge unlocked: ${b.name}`, b.icon);
  return q;
}
/** Gentle vibration on touch devices (safe when not supported). */ 
export function haptic(ms = 12) {
  if (store.get<boolean>('haptic', true) === false) return;
  try { (navigator as unknown as { vibrate?: (p: number | number[]) => boolean })?.vibrate?.(ms); } catch { /* noop */ }
}
function refreshBadges(s: Stats): Badge[] {
  const added: Badge[] = [];
  const add = (id: string) => {
    if (s.badges.includes(id)) return;
    const b = BADGES.find((x) => x.id === id);
    if (!b) return;
    s.badges.push(id);
    s.stars += 1;
    added.push(b);
  };
  const distinct = Object.keys(s.plays).length;
  const best = Math.max(0, ...Object.values(s.high));
  if (s.totalPlays >= 1) add('first-play');
  if (s.totalPlays >= 10) add('ten-plays');
  if (s.totalPlays >= 50) add('fifty-plays');
  if (distinct >= 6) add('explorer');
  if (distinct >= 12) add('collector');
  if (best >= 100) add('scorer');
  if (best >= 1000) add('legend');
  if (s.streak >= 2) add('streak');
  if (s.dailyDone) add('daily');
  return added;
}
/** Mark today's daily challenge as finished (unlocks the daily badge once). */
export function recordDaily() {
  const s = stats.get();
  const first = s.dailyDone !== dayKey();
  s.dailyDone = dayKey();
  const t = todayOf(s);
  s.today = t;
  const ups = first ? grantXp(s, 20) : 0;
  const added = refreshBadges(s);
  stats.save(s);
  if (first) showToast('Today’s challenge complete! +20 XP', '📅');
  for (let i = 0; i < ups; i++) showToast(`Level up ${levelInfo(s.xp).level}: ${levelInfo(s.xp).title}!`, '⬆️');
  for (const b of added) showToast(`Badge unlocked: ${b.name}`, b.icon);
}
export function recordPlay(id: string) {
  const s = stats.get();
  s.plays[id] = (s.plays[id] ?? 0) + 1;
  s.totalPlays += 1;
  const today = dayKey();
  let newDay = false;
  let streakUp = false;
  if (s.lastDay !== today) {
    const yesterday = dayKey(new Date(Date.now() - 86400000));
    s.streak = s.lastDay === yesterday ? s.streak + 1 : 1;
    s.lastDay = today;
    newDay = true;
  }
  const t = todayOf(s);
  t.plays += 1;
  if (!t.ids.includes(id)) t.ids.push(id);
  s.today = t;
  streakUp = newDay && s.streak >= 2;
  const ups = grantXp(s, 10 + Math.min(10, Math.max(0, (s.streak - 1) * 2)));
  const added = refreshBadges(s);
  stats.save(s);
  if (streakUp) showToast(`Streak ${s.streak} days! Play every day to keep the fire`, '🔥');
  for (let i = 0; i < ups; i++) showToast(`Level up ${levelInfo(s.xp).level}: ${levelInfo(s.xp).title}!`, '⬆️');
  for (const b of added) showToast(`Badge unlocked: ${b.name}`, b.icon);
}
export function recordScore(id: string, score: number) {
  if (!Number.isFinite(score) || score <= 0) return;
  const s = stats.get();
  const prev = s.high[id] ?? 0;
  const isRecord = score > prev;
  if (isRecord) s.high[id] = Math.floor(score);
  let ups = 0;
  if (isRecord) {
    const t = todayOf(s);
    t.records += 1;
    s.today = t;
    ups = grantXp(s, 15);
  }
  const added = refreshBadges(s);
  stats.save(s);
  if (isRecord) showToast(`New best: ${fmt(score)} points (+15 XP)`, '🏆');
  for (let i = 0; i < ups; i++) showToast(`Level up ${levelInfo(s.xp).level}: ${levelInfo(s.xp).title}!`, '⬆️');
  for (const b of added) showToast(`Badge unlocked: ${b.name}`, b.icon);
}

// ---------- Seeded RNG (for daily challenge) ----------
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedForDate(d: Date = new Date()): number {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

// ---------- Audio ----------
export class Sfx {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = store.get<boolean>('muted', false);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('gv-sound', (e) => this.applyMuted(Boolean((e as CustomEvent).detail)));
    }
  }
  private applyMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
    if (!m) this.unlock();
  }

  private ensure(): AudioContext | null {
    if (!this.ac) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(this.ac.destination);
      const len = Math.floor(this.ac.sampleRate * 1.2);
      this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state === 'suspended') void this.ac.resume();
    return this.ac;
  }
  unlock() {
    this.ensure();
  }
  get context() {
    return this.ac;
  }
  resume() {
    if (this.ac && this.ac.state === 'suspended') void this.ac.resume();
  }
  tone(freq: number, dur = 0.12, type: OscillatorType = 'sine', vol = 0.2, slideTo?: number, delay = 0) {
    const c = this.ensure();
    if (!c || this.muted) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  noise(dur = 0.15, vol = 0.2, freq = 1200, q = 1, delay = 0) {
    const c = this.ensure();
    if (!c || this.muted || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master!);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  private droneNodes: { o: OscillatorNode[]; g: GainNode; lfo: OscillatorNode } | null = null;
  drone(on: boolean, freq = 55, vol = 0.09) {
    const c = this.ensure();
    if (!c) return;
    if (on) {
      if (this.droneNodes) return;
      const g = c.createGain();
      const t = c.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 2);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 260;
      f.Q.value = 3;
      const o1 = c.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = freq;
      const o2 = c.createOscillator();
      o2.type = 'sawtooth';
      o2.frequency.value = freq * 1.012;
      const o3 = c.createOscillator();
      o3.type = 'sine';
      o3.frequency.value = freq * 0.5;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.11;
      const lg = c.createGain();
      lg.gain.value = 130;
      lfo.connect(lg);
      lg.connect(f.frequency);
      o1.connect(f);
      o2.connect(f);
      o3.connect(f);
      f.connect(g);
      g.connect(this.master!);
      o1.start();
      o2.start();
      o3.start();
      lfo.start();
      this.droneNodes = { o: [o1, o2, o3], g, lfo };
    } else if (this.droneNodes && this.ac) {
      const d = this.droneNodes;
      this.droneNodes = null;
      const t = this.ac.currentTime;
      d.g.gain.cancelScheduledValues(t);
      d.g.gain.setValueAtTime(Math.max(0.0001, d.g.gain.value), t);
      d.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      setTimeout(() => {
        for (const o of d.o) {
          try {
            o.stop();
          } catch {
            /* ignore */
          }
        }
        try {
          d.lfo.stop();
        } catch {
          /* ignore */
        }
      }, 900);
    }
  }
  toggle(): boolean {
    this.muted = !this.muted;
    store.set('muted', this.muted);
    if (this.master && this.ac) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
}

// ---------- Stage / input ----------
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const inRect = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export interface Stage {
  canvas: HTMLCanvasElement;
  ctx: Ctx;
  wrap: HTMLElement;
  w: number;
  h: number;
  keys: Set<string>;
  pressed: Set<string>;
  ptr: { x: number; y: number; down: boolean };
  clicks: { x: number; y: number }[];
  endFrame(): void;
  destroy(): void;
}

// Do not enable automatic WebGL post-production layer anymore: the overlay blurs the entire game frame.
// Any game that wants an effect should call postFX() (engine/gl.ts).
export function makeStage(host: HTMLElement, w: number, h: number): Stage {
  const wrap = document.createElement('div');
  wrap.className = 'g-wrap';
  const canvas = document.createElement('canvas');
  canvas.className = 'g-canvas';
  canvas.width = w;
  canvas.height = h;
  wrap.appendChild(canvas);
  host.innerHTML = '';
  host.appendChild(wrap);
  const ctx = canvas.getContext('2d')!;

  const keys = new Set<string>();
  const pressed = new Set<string>();
  const ptr = { x: -1, y: -1, down: false };
  const clicks: { x: number; y: number }[] = [];

  const fit = () => {
    const r = wrap.getBoundingClientRect();
    const s = Math.min(r.width / w, r.height / h);
    canvas.style.width = Math.floor(w * s) + 'px';
    canvas.style.height = Math.floor(h * s) + 'px';
  };
  const ro = new ResizeObserver(fit);
  ro.observe(wrap);
  fit();
  const refit = () => { setTimeout(fit, 60); setTimeout(fit, 300); };
  document.addEventListener('fullscreenchange', refit);
  window.addEventListener('orientationchange', refit);
  window.addEventListener('resize', refit);

  const pos = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  };
  const norm = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const kd = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = norm(e);
    if (!e.repeat) pressed.add(k);
    keys.add(k);
  };
  const ku = (e: KeyboardEvent) => keys.delete(norm(e));
  const blur = () => keys.clear();
  const pd = (e: PointerEvent) => {
    const p = pos(e);
    ptr.x = p.x;
    ptr.y = p.y;
    ptr.down = true;
    clicks.push({ ...p });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  const pm = (e: PointerEvent) => {
    const p = pos(e);
    ptr.x = p.x;
    ptr.y = p.y;
  };
  const pu = () => {
    ptr.down = false;
  };
  const ctxMenu = (e: MouseEvent) => e.preventDefault();
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', pd);
  canvas.addEventListener('pointermove', pm);
  canvas.addEventListener('pointerup', pu);
  canvas.addEventListener('pointercancel', pu);
  canvas.addEventListener('contextmenu', ctxMenu);

  const stage: Stage = {
    canvas,
    ctx,
    wrap,
    w,
    h,
    keys,
    pressed,
    ptr,
    clicks,
    endFrame() {
      pressed.clear();
      clicks.length = 0;
    },
    destroy() {
      ro.disconnect();
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('pointerdown', pd);
      canvas.removeEventListener('pointermove', pm);
      canvas.removeEventListener('pointerup', pu);
      canvas.removeEventListener('pointercancel', pu);
      canvas.removeEventListener('contextmenu', ctxMenu);
    },
  };
  return stage;
}

export function runLoop(fn: (dt: number, t: number) => void): () => void {
  let last = performance.now();
  let raf = 0;
  let alive = true;
  const tick = (now: number) => {
    if (!alive) return;
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    fn(dt, now / 1000);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    alive = false;
    cancelAnimationFrame(raf);
  };
}

/** On-screen D-pad + Action button for touch devices. Writes into st.keys / st.pressed like the keyboard. */
export function addTouchPad(st: Stage) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  if (!coarse) return null;
  const pad = document.createElement('div');
  pad.className = 'g-pad';
  const make = (key: string, label: string, cls: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'g-pad-btn ' + cls;
    b.textContent = label;
    b.setAttribute('aria-label', key === ' ' ? 'Action' : key);
    const down = (e: Event) => {
      e.preventDefault();
      st.keys.add(key);
      st.pressed.add(key);
    };
    const up = (e: Event) => {
      e.preventDefault();
      st.keys.delete(key);
    };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    return b;
  };
  pad.appendChild(make('ArrowUp', '▲', 'up'));
  pad.appendChild(make('ArrowLeft', '◀', 'left'));
  pad.appendChild(make('ArrowDown', '▼', 'down'));
  pad.appendChild(make('ArrowRight', '▶', 'right'));
  pad.appendChild(make(' ', '⏺', 'act'));
  st.wrap.appendChild(pad);
  return pad;
}

/** Draw a standard pause notice over the game canvas. */
export function drawPauseOverlay(ctx: Ctx, w: number, h: number, hint = 'Press P to continue · Esc for menu') {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,20,.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(110,180,255,.75)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.round(h * 0.085)}px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('⏸ PAUSED', w / 2, h / 2 - h * 0.03);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#b9c8ff';
  ctx.font = `600 ${Math.round(h * 0.03)}px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(hint, w / 2, h / 2 + h * 0.06);
  ctx.restore();
}

export function addCorner(sfx: Sfx, st: Stage, standalone: boolean) {
  const bar = document.createElement('div');
  bar.className = 'g-corner';
  const mute = document.createElement('button');
  mute.title = 'Sound on / off (M key)';
  mute.textContent = sfx.muted ? '🔇' : '🔊';
  const toggleMute = () => {
    sfx.unlock();
    sfx.toggle();
    mute.textContent = sfx.muted ? '🔇' : '🔊';
  };
  mute.onclick = toggleMute;
  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === 'm' && !e.repeat) toggleMute();
  };
  window.addEventListener('keydown', onKey);
  bar.appendChild(mute);
  const fs = document.createElement('button');
  fs.title = 'Fullscreen';
  fs.textContent = '⛶';
  fs.onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else {
      const r = st.wrap.requestFullscreen?.();
      if (r && typeof r.catch === 'function') r.catch(() => { try { void document.documentElement.requestFullscreen(); } catch {} });
      try { (screen as any).orientation?.lock?.('landscape').catch?.(() => {}); } catch {}
    }
  };
  bar.appendChild(fs);
  st.wrap.appendChild(bar);
  addTouchPad(st);
}

export function drawButton(
  ctx: Ctx,
  r: Rect,
  label: string,
  o: { active?: boolean; color?: [string, string]; text?: string; size?: number; disabled?: boolean; hover?: boolean } = {},
) {
  const [c1, c2] = o.active ? ['#ffb347', '#ff6a3d'] : (o.color ?? ['#2b3a8a', '#4a63e8']);
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.save();
  if (o.disabled) ctx.globalAlpha = 0.4;
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  rr(ctx, r.x, r.y, r.w, r.h, Math.min(14, r.h / 2));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = o.hover ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.28)';
  ctx.stroke();
  ctx.fillStyle = o.text ?? '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${o.size ?? Math.round(r.h * 0.4)}px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.restore();
}

// ---------- Particles ----------
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
  drag: number;
}
export class Particles {
  ps: Particle[] = [];
  burst(
    x: number,
    y: number,
    n: number,
    o: { colors?: string[]; speed?: number; size?: number; life?: number; grav?: number; angle?: number; spread?: number; drag?: number } = {},
  ) {
    const colors = o.colors ?? ['#fff'];
    const spread = o.spread ?? Math.PI;
    for (let i = 0; i < n; i++) {
      const a = (o.angle ?? 0) + rand(-spread, spread);
      const sp = rand(0.15, 1) * (o.speed ?? 200);
      const life = rand(0.5, 1) * (o.life ?? 0.6);
      this.ps.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        max: life,
        size: rand(0.4, 1) * (o.size ?? 4),
        color: choice(colors),
        grav: o.grav ?? 0,
        drag: o.drag ?? 2,
      });
    }
  }
  update(dt: number) {
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.ps.splice(i, 1);
        continue;
      }
      p.vy += p.grav * dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  draw(ctx: Ctx, additive = true) {
    ctx.save();
    if (additive) ctx.globalCompositeOperation = 'lighter';
    for (const p of this.ps) {
      const t = p.life / p.max;
      ctx.globalAlpha = Math.max(0, Math.min(1, t));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.1, p.size * (0.4 + 0.6 * t)), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function backdrop(ctx: Ctx, w: number, h: number, c1 = '#0b0f24', c2 = '#05060d') {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
