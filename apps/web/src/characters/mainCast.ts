// 14 nhân vật chính vẽ bằng ảnh PNG (bộ "nhân vật chính"), dùng chung cho mọi game web.
// Mỗi nhân vật là một dải 5 khung 384×512: idle, run, attack, jump, hurt.
import { drawSpriteFrame, loadSpriteSheet, type SpriteSheet } from '../engine/spriteSheet';

// Trùng tên sự kiện với characters/active.ts (đổi nhân vật) để mọi trang cùng cập nhật.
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
  { id: 'main-01', name: 'Hỏa Nhẫn', title: 'Hỏa Diệm Nhẫn Giả', element: 'Hỏa', weapon: 'Kunai', role: 'main' },
  { id: 'main-02', name: 'Băng Kiếm Sĩ', title: 'Băng Sương Kiếm Sĩ', element: 'Băng', weapon: 'Katana băng', role: 'main' },
  { id: 'main-03', name: 'Lôi Thương Sĩ', title: 'Lôi Đình Thương Sĩ', element: 'Lôi', weapon: 'Thương vàng', role: 'main' },
  { id: 'main-04', name: 'Thổ Quyền Sư', title: 'Thổ Nham Quyền Sư', element: 'Thổ', weapon: 'Quyền thạch', role: 'main' },
  { id: 'main-05', name: 'Phong Ảnh Thích Khách', title: 'Phong Ảnh Thích Khách', element: 'Phong', weapon: 'Song đao', role: 'main' },
  { id: 'main-06', name: 'Hư Không Pháp Sư', title: 'Hư Không Ma Nữ', element: 'Hư không', weapon: 'Trượng cầu tím', role: 'main' },
  { id: 'main-07', name: 'Quang Minh Cung Thủ', title: 'Quang Minh Cung Thủ', element: 'Quang', weapon: 'Cung vàng', role: 'main' },
  { id: 'main-08', name: 'Hắc Ám Tử Thần', title: 'Hắc Ám Tử Thần', element: 'Hắc ám', weapon: 'Lưỡi hái', role: 'main' },
  { id: 'main-09', name: 'Thánh Y Sư', title: 'Thánh Y Sư', element: 'Mộc', weapon: 'Trượng lá', role: 'main' },
  { id: 'main-10', name: 'Long Quyền Võ Sĩ', title: 'Long Quyền Võ Sĩ', element: 'Hỏa / Long', weapon: 'Long trảo quyền', role: 'main' },
  { id: 'main-11', name: 'Thiết Giáp Vệ', title: 'Hộ Vệ Khiên Thép', element: 'Thép', weapon: 'Khiên tháp và kiếm ngắn', role: 'side' },
  { id: 'main-12', name: 'Thủy Vũ Nữ', title: 'Vũ Nữ Sóng Xanh', element: 'Thủy', weapon: 'Song kiếm ngắn', role: 'side' },
  { id: 'main-13', name: 'Mục Đồng Phong', title: 'Trinh Sát Gió', element: 'Phong', weapon: 'Ná cao su', role: 'side' },
  { id: 'main-14', name: 'Hỏa Đăng Sứ', title: 'Người Giữ Lửa Đêm', element: 'Hỏa', weapon: 'Trượng đèn lồng lửa', role: 'side' },
];

const BY_ID: Record<string, MainChar> = Object.fromEntries(MAIN_CAST.map((c) => [c.id, c]));

export function getMainChar(id: string): MainChar | undefined {
  return BY_ID[id];
}

/** Nhân vật PNG đang chọn, hoặc null nếu game dùng nhân vật thủ tục. */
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

/** Chọn một trong 14 nhân vật PNG; truyền null để quay lại nhân vật thủ tục. */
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

/** Nạp dải ảnh của một nhân vật (một lần). Trả về null khi chưa nạp xong. */
export function getMainSheet(id: string): SpriteSheet | null {
  const ready = sheets.get(id);
  if (ready) return ready;
  if (pending.has(id) || !BY_ID[id] || typeof Image === 'undefined') return null;
  pending.add(id);
  loadSpriteSheet(`${BASE}${id}.png`, FRAME_W, FRAME_H, MAIN_POSES.length)
    .then((sheet) => sheets.set(id, sheet))
    .catch(() => {
      /* thiếu ảnh: game dùng nhân vật thủ tục */
    })
    .finally(() => pending.delete(id));
  return null;
}

/** Nạp sẵn ảnh của nhân vật đang chọn. */
export function preloadMainChar(): void {
  const id = getMainCharId();
  if (id) getMainSheet(id);
}

/**
 * Vẽ nhân vật PNG đang chọn tại chân (x, feetY), cao `size` pixel.
 * Trả về false khi chưa chọn nhân vật PNG hoặc ảnh chưa nạp xong — khi đó game vẽ nhân vật cũ.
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

/** Vẽ ảnh chân dung (cắt phần đầu) của nhân vật PNG đang chọn, tâm tại (x, y). */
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

/** Mục "14 nhân vật chính (ảnh PNG)": xem và chọn làm nhân vật chính trong game. */
export function mountMainCast(host: HTMLElement) {
  const section = document.createElement('section');
  section.className = 'ch-items main-cast';
  section.innerHTML = `
    <h2>14 nhân vật chính vẽ bằng ảnh PNG</h2>
    <p>Chọn một người trong bộ 14 nhân vật vẽ tay. Game web vẽ nhân vật của bạn bằng ảnh PNG này.</p>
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
      <span class="ai-links"><span class="ai-state">${ch.id === getMainCharId() ? '✓ Đang dùng' : 'Chọn nhân vật này'}</span></span>`;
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
      if (label) label.textContent = on ? '✓ Đang dùng' : 'Chọn nhân vật này';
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
