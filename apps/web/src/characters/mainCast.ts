// 14 main characters drawn in PNG images (the "main character" set), common to all web games.
// Each character is a strip of 5 frames 384×512: idle, run, attack, jump, hurt.
import { drawSpriteFrame, loadSpriteSheet, type SpriteSheet } from '../engine/spriteSheet';

// Match the event name with characters/active.ts (change characters) so that all pages update at the same time.
const HERO_EVENT = 'gv:hero';

export type MainPose = 'idle' | 'run' | 'attack' | 'jump' | 'hurt';
export interface MainChar {
  id: string;
  name: string;
  title: string;
  element: string;
  weapon: string;
  role: 'main' | 'side';
}

export const MAIN_POSES: MainPose[] = ['idle', 'run', 'attack', 'jump', 'hurt'];
const FRAME_W = 384;
const FRAME_H = 512;
const BASE = (typeof window !== 'undefined' && (window as unknown as { __GV_CHAR_BASE?: string }).__GV_CHAR_BASE) || '/characters/main/';
export const MAIN_KEY = 'gv:main';

export const MAIN_CAST: MainChar[] = [
  { id: 'main-01', name: 'Fire Ninja', title: 'Flame Ninja', element: 'Fire', weapon: 'Kunai', role: 'main' },
  { id: 'main-02', name: 'Ice Swordsman', title: 'Frost Swordsman', element: 'Ice', weapon: 'Ice Katana', role: 'main' },
  { id: 'main-03', name: 'Lightning Lancer', title: 'Thunder Lancer', element: 'Lightning', weapon: 'Golden Spear', role: 'main' },
  { id: 'main-04', name: 'Earth Fist Master', title: 'Rock Fist Master', element: 'Earth', weapon: 'Stone Fist', role: 'main' },
  { id: 'main-05', name: 'Shadow Assassin', title: 'Shadow Assassin', element: 'Wind', weapon: 'Dual Blades', role: 'main' },
  { id: 'main-06', name: 'Void Mage', title: 'Void Witch', element: 'Void', weapon: 'Purple Orb Staff', role: 'main' },
  { id: 'main-07', name: 'Light Archer', title: 'Light Archer', element: 'Light', weapon: 'Golden Bow', role: 'main' },
  { id: 'main-08', name: 'Dark Reaper', title: 'Dark Reaper', element: 'Dark', weapon: 'Scythe', role: 'main' },
  { id: 'main-09', name: 'Holy Healer', title: 'Holy Healer', element: 'Wood', weapon: 'Leaf Staff', role: 'main' },
  { id: 'main-10', name: 'Dragon Fist Fighter', title: 'Dragon Fist Fighter', element: 'Fire / Dragon', weapon: 'Dragon Claw Fist', role: 'main' },
  { id: 'main-11', name: 'Iron Guard', title: 'Steel Shield Guardian', element: 'Steel', weapon: 'Tower Shield and Short Sword', role: 'side' },
  { id: 'main-12', name: 'Water Dancer', title: 'Blue Wave Dancer', element: 'Water', weapon: 'Dual Short Swords', role: 'side' },
  { id: 'main-13', name: 'Wind Shepherd', title: 'Wind Scout', element: 'Wind', weapon: 'Slingshot', role: 'side' },
  { id: 'main-14', name: 'Fire Lantern Keeper', title: 'Night Fire Keeper', element: 'Fire', weapon: 'Fire Lantern Staff', role: 'side' },
];

const BY_ID: Record<string, MainChar> = Object.fromEntries(MAIN_CAST.map((c) => [c.id, c]));

export function getMainChar(id: string): MainChar | undefined {
  return BY_ID[id];
}

/** The currently selected PNG character, or null if the game uses procedural characters. */ 
export function getMainCharId(): string | null {
  try {
    const id = localStorage.getItem(MAIN_KEY);
    if (id && BY_ID[id]) return id;
  } catch {
    /* private mode */
  }
  return null;
}

export function getActiveMainChar(): MainChar | null {
  const id = getMainCharId();
  return id ? (BY_ID[id] ?? null) : null;
}

/** Choose one of 14 PNG characters; Pass null to return to the procedural character. */ 
export function setMainCharId(id: string | null): boolean {
  try {
    if (id && !BY_ID[id]) return false;
    if (id) localStorage.setItem(MAIN_KEY, id);
    else localStorage.removeItem(MAIN_KEY);
    window.dispatchEvent(new CustomEvent(HERO_EVENT, { detail: id ?? '' }));
  } catch {
    /* ignore */
  }
  return true;
}

export function clearMainChar(): void {
  setMainCharId(null);
}

const sheets = new Map<string, SpriteSheet>();
const pending = new Set<string>();

/** Loads a character’s image strip (once). Returns null when not loaded yet. */ 
export function getMainSheet(id: string): SpriteSheet | null {
  const ready = sheets.get(id);
  if (ready) return ready;
  if (pending.has(id) || !BY_ID[id] || typeof Image === 'undefined') return null;
  pending.add(id);
  loadSpriteSheet(`${BASE}${id}.png`, FRAME_W, FRAME_H, MAIN_POSES.length)
    .then((sheet) => sheets.set(id, sheet))
    .catch(() => {
      /* Missing photo: game uses procedural characters */ 
    })
    .finally(() => pending.delete(id));
  return null;
}

/** Preload an image of the currently selected character. */ 
export function preloadMainChar(): void {
  const id = getMainCharId();
  if (id) getMainSheet(id);
}

/**
 * Draw the selected PNG character at feet (x, feetY), height `size` pixel.
 * Returns false when the PNG character is not selected or the image is not loaded yet — then the game draws the old character.
 */
export function drawMainChar(
  ctx: CanvasRenderingContext2D,
  pose: MainPose,
  x: number,
  feetY: number,
  size: number,
  facing: 'left' | 'right' = 'right',
  t = 0,
): boolean {
  const id = getMainCharId();
  if (!id) return false;
  const sheet = getMainSheet(id);
  if (!sheet) return false;
  const frame = Math.max(0, MAIN_POSES.indexOf(pose));
  const bob = pose === 'run' ? Math.sin(t * 14) * size * 0.018 : pose === 'idle' ? Math.sin(t * 3) * size * 0.008 : 0;
  drawSpriteFrame(ctx, sheet, frame, x, feetY + bob, size, facing);
  return true;
}

/** Draw a portrait (cropped off the head) of the selected PNG character, centered at (x, y). */ 
export function drawMainPortrait(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): boolean {
  const id = getMainCharId();
  if (!id) return false;
  const sheet = getMainSheet(id);
  if (!sheet) return false;
  const sw = 172;
  const sh = 150;
  const sx = FRAME_W / 2 - sw / 2;
  const sy = 4;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(sheet.image, sx, sy, sw, sh, x - size / 2, y - size / 2, size, size);
  ctx.restore();
  return true;
}

/** Section "14 main characters (PNG images)": view and choose to be the main character in the game. */ 
export function mountMainCast(host: HTMLElement) {
  const section = document.createElement('section');
  section.className = 'ch-items main-cast';
  section.innerHTML = `
    <h2>14 main characters drawn as PNG images</h2>
    <p>Pick one of the 14 hand-drawn characters. Web games draw your character with this PNG image.</p>
    <div class="ai-grid"></div>`;
  host.appendChild(section);
  const grid = section.querySelector('.ai-grid') as HTMLElement;

  for (const ch of MAIN_CAST) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ai-card main-card';
    card.dataset.main = ch.id;
    card.innerHTML = `
      <canvas class="ai-canvas"></canvas>
      <h3>${ch.name}</h3>
      <p class="ai-states">${ch.title} · ${ch.element} · ${ch.weapon}</p>
      <span class="ai-links"><span class="ai-state">${ch.id === getMainCharId() ? '✓ In use' : 'Select this character'}</span></span>`;
    grid.appendChild(card);
    paintCard(card, ch.id);
    card.addEventListener('click', () => {
      const wasOn = getMainCharId() === ch.id;
      setMainCharId(wasOn ? null : ch.id);
      refresh();
    });
  }

  function refresh() {
    const activeId = getMainCharId();
    for (const card of Array.from(grid.querySelectorAll<HTMLElement>('.main-card'))) {
      const on = card.dataset.main === activeId;
      card.classList.toggle('on', on);
      const label = card.querySelector('.ai-state');
      if (label) label.textContent = on ? '✓ In use' : 'Select this character';
    }
  }

  function paintCard(card: HTMLElement, id: string) {
    const canvas = card.querySelector<HTMLCanvasElement>('.ai-canvas');
    if (!canvas) return;
    const tick = () => {
      const sheet = getMainSheet(id);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 230;
      const h = canvas.clientHeight || 276;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!sheet) return;
      const size = Math.min(h * 0.98, w * 1.1);
      drawSpriteFrame(ctx, sheet, 0, w / 2, h - 6, size, 'right');
    };
    tick();
    const idTimer = window.setInterval(() => {
      if (getMainSheet(id)) {
        tick();
        window.clearInterval(idTimer);
      }
    }, 120);
    window.setTimeout(() => window.clearInterval(idTimer), 8000);
  }

  refresh();
  window.addEventListener(HERO_EVENT, refresh);
}
