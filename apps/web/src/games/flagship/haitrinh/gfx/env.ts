// Dynamic lighting environment for Legendary Cruise.
// Calculate ocean color/light/darkness table based on hour of day + weather,
// Includes color & noise functions common to gfx/* modules.
import { clamp, lerp, TAU } from '../../../../engine/core';
import { Weather } from '../logic';

export type RGB = [number, number, number];

export const TAU2 = TAU;

// ---------- Deterministic noise ----------
export function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function hash2(a: number, b: number): number {
  const x = Math.sin(a * 12.9898 + b * 78.233 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
}

// ---------- Color ----------
export function mixRGB(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
export function cstr(c: RGB, a = 1): string {
  return `rgba(${Math.round(clamp(c[0], 0, 255))},${Math.round(clamp(c[1], 0, 255))},${Math.round(clamp(c[2], 0, 255))},${a})`;
}

// ---------- Inverted color palette (used with the decorative drawing section in index.ts) ----------
export interface IPal { sand: string; top: string; cliff: string; accent: string; glow: string; deep: string; }
export const IPAL: Record<string, IPal> = {
  port: { sand: '#ecd9a8', top: '#4f9e5c', cliff: '#8a7350', accent: '#d6553f', glow: 'rgba(120,230,210,.30)', deep: '#2f6e46' },
  reef: { sand: '#f4e7c2', top: '#3fae86', cliff: '#8a8a64', accent: '#ff9c8a', glow: 'rgba(90,240,220,.42)', deep: '#237a68' },
  jungle: { sand: '#d9cf9c', top: '#2f8a4f', cliff: '#5c5a44', accent: '#ffd166', glow: 'rgba(90,220,160,.26)', deep: '#1f6439' },
  pirate: { sand: '#7c6a66', top: '#4b3a48', cliff: '#2c2430', accent: '#ff5f6d', glow: 'rgba(180,80,120,.30)', deep: '#2a1e2c' },
  volcano: { sand: '#5a4a44', top: '#3a2f33', cliff: '#221b20', accent: '#ff7b3a', glow: 'rgba(255,120,50,.40)', deep: '#1b1418' },
  ice: { sand: '#dcefff', top: '#a9cde8', cliff: '#7ba7c9', accent: '#ffffff', glow: 'rgba(170,220,255,.38)', deep: '#5c8fb8' },
  ruins: { sand: '#d7c59d', top: '#8f9a6a', cliff: '#7a6a50', accent: '#ffe7a3', glow: 'rgba(255,220,140,.28)', deep: '#5f6944' },
  lighthouse: { sand: '#e9d6a8', top: '#5f9c78', cliff: '#776850', accent: '#ffe08a', glow: 'rgba(255,240,180,.32)', deep: '#3a6e56' },
  moon: { sand: '#d9d2f2', top: '#6d62a8', cliff: '#40386e', accent: '#f5e9ff', glow: 'rgba(200,180,255,.42)', deep: '#463b82' },
  desert: { sand: '#eed08a', top: '#d7ac5a', cliff: '#a37c3f', accent: '#4e9c5b', glow: 'rgba(255,220,130,.24)', deep: '#b3863e' },
  mist: { sand: '#8791a0', top: '#4a5568', cliff: '#2c3442', accent: '#9fe8ff', glow: 'rgba(150,200,230,.34)', deep: '#343e50' },
  lair: { sand: '#3d3358', top: '#241b3a', cliff: '#150f24', accent: '#c06bff', glow: 'rgba(150,70,255,.42)', deep: '#1b1230' },
};

// ---------- Lighting environment ----------
export interface Env {
  hour: number; night: boolean; weather: Weather;
  top: RGB; mid: RGB; bot: RGB;
  light: RGB;      /// sunshine/moon color
  overlay: RGB;    /// Multiply color covers the entire screen
  overlayA: number;/// coating strength (0..1)
  dark: number;    /// 0 (day).. 1 (night/storm)
  day: number;     /// 1 - night degree
  golden: number;  /// 0..1 golden hour (sunrise/sunset)
  storm: number; rain: number; fog: number; wind: number;
  sunX: number; sunY: number;/// relative position 0..1 of the light source on the screen
  lampA: number;   /// ship lantern strength (night/rain/mist)
  reduce: boolean;
}

interface Key {
  h: number; top: RGB; mid: RGB; bot: RGB; light: RGB; overlay: RGB; oa: number;
  dark: number; night: number; golden: number;
}
const K = (h: number, top: RGB, mid: RGB, bot: RGB, light: RGB, overlay: RGB, oa: number, dark: number, night: number, golden: number): Key =>
  ({ h, top, mid, bot, light, overlay, oa, dark, night, golden });
const KEYS: Key[] = [
  K(0, [4, 11, 32], [7, 19, 52], [3, 9, 27], [150, 180, 255], [6, 11, 40], 0.62, 0.74, 1, 0),
  K(4.4, [11, 25, 58], [15, 38, 78], [6, 16, 42], [176, 172, 232], [11, 17, 50], 0.5, 0.66, 1, 0.12),
  K(5.6, [74, 84, 122], [102, 90, 116], [26, 36, 72], [255, 168, 114], [255, 164, 122], 0.6, 0.42, 0.35, 0.85),
  K(7.3, [26, 124, 154], [20, 101, 140], [8, 63, 108], [255, 234, 194], [255, 228, 186], 0.8, 0.1, 0, 0.5),
  K(10.5, [14, 136, 168], [10, 110, 152], [5, 72, 120], [255, 248, 230], [255, 250, 240], 0.97, 0.0, 0, 0.04),
  K(15, [14, 134, 166], [10, 108, 150], [5, 70, 118], [255, 246, 224], [255, 248, 234], 0.97, 0.0, 0, 0.04),
  K(17.2, [36, 120, 144], [29, 94, 128], [10, 57, 98], [255, 212, 152], [255, 214, 176], 0.8, 0.1, 0, 0.58),
  K(18.6, [104, 80, 112], [86, 66, 102], [30, 28, 66], [255, 140, 92], [255, 170, 134], 0.56, 0.36, 0.3, 1),
  K(19.8, [20, 27, 68], [18, 29, 72], [8, 14, 44], [190, 182, 246], [11, 15, 48], 0.5, 0.64, 1, 0.1),
  K(24, [4, 11, 32], [7, 19, 52], [3, 9, 27], [150, 180, 255], [6, 11, 40], 0.62, 0.74, 1, 0),
];

export function envOf(s: { hour: number; night: boolean; weather: Weather; windPower?: number }, reduce = false): Env {
  const h = ((s.hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const k = clamp((h - a.h) / Math.max(0.0001, b.h - a.h), 0, 1);
  // Smooth step interpolation for smooth transitions
  const ks = k * k * (3 - 2 * k);
  const env: Env = {
    hour: h, night: s.night, weather: s.weather,
    top: mixRGB(a.top, b.top, ks), mid: mixRGB(a.mid, b.mid, ks), bot: mixRGB(a.bot, b.bot, ks),
    light: mixRGB(a.light, b.light, ks), overlay: mixRGB(a.overlay, b.overlay, ks),
    overlayA: lerp(a.oa, b.oa, ks), dark: lerp(a.dark, b.dark, ks),
    day: clamp(1 - lerp(a.night, b.night, ks), 0, 1), golden: lerp(a.golden, b.golden, ks),
    storm: 0, rain: 0, fog: 0, wind: clamp(s.windPower ?? 0.55, 0, 1.4),
    sunX: 0.5, sunY: 0.2, lampA: 0, reduce,
  };

  // ---- Weather ----
  const w = s.weather;
  if (w === 'storm') {
    env.storm = 1; env.rain = 1; env.wind = Math.max(env.wind, 1);
    const slate: RGB = [52, 66, 88];
    env.top = mixRGB(mixRGB(env.top, slate, 0.55), [20, 28, 44], 0.35);
    env.mid = mixRGB(mixRGB(env.mid, [34, 46, 70], 0.6), [12, 20, 36], 0.3);
    env.bot = mixRGB(env.bot, [10, 16, 34], 0.68);
    env.light = mixRGB(env.light, [190, 205, 230], 0.6);
    env.overlay = mixRGB(env.overlay, [20, 24, 42], 0.65);
    env.overlayA = Math.max(env.overlayA, 0.58);
    env.dark = Math.max(env.dark, 0.5);
    env.golden *= 0.25;
  } else if (w === 'rain') {
    env.rain = 0.75; env.wind = Math.max(env.wind, 0.7);
    env.top = mixRGB(env.top, [52, 86, 112], 0.4);
    env.mid = mixRGB(env.mid, [36, 68, 100], 0.45);
    env.bot = mixRGB(env.bot, [16, 34, 64], 0.45);
    env.overlay = mixRGB(env.overlay, [72, 92, 128], 0.4);
    env.overlayA = Math.max(env.overlayA, 0.42);
    env.dark = Math.max(env.dark, 0.28);
    env.golden *= 0.4;
  } else if (w === 'fog') {
    env.fog = 1; env.wind = Math.min(env.wind, 0.45);
    env.top = mixRGB(env.top, [128, 148, 166], 0.42);
    env.mid = mixRGB(env.mid, [112, 132, 152], 0.45);
    env.bot = mixRGB(env.bot, [84, 104, 126], 0.5);
    env.overlay = mixRGB(env.overlay, [150, 166, 182], 0.55);
    env.overlayA = Math.max(env.overlayA, 0.4);
    env.dark = Math.max(env.dark, 0.2);
    env.golden *= 0.55;
  } else if (w === 'windy') {
    env.wind = Math.max(env.wind, 0.95);
  }

  // ---- Sun/moon position ----
  if (s.night) {
    const mh = h >= 19 ? h - 19 : h + 5; // 0..10
    const mt = clamp(mh / 10, 0, 1);
    env.sunX = 0.14 + 0.72 * mt;
    env.sunY = 0.12 + 0.12 * Math.sin(mt * Math.PI);
  } else {
    const st = clamp((h - 5.6) / 13, 0, 1);
    env.sunX = 0.1 + 0.8 * st;
    env.sunY = 0.1 + 0.16 * Math.sin(st * Math.PI);
  }
  env.lampA = clamp(env.dark * 1.25 + env.fog * 0.25 + env.rain * 0.2, 0, 1);
  return env;
}
