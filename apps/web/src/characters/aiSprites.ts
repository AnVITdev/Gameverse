// Mục "Nhân vật 2D vẽ bằng ảnh AI": đọc manifest sprite và cho chạy thử khung hình.
import { animateFrames } from '../engine/spriteSheet';

interface AiChar {
  id: string;
  canvas: [number, number];
  states: string[];
  files: Record<string, string>;
  sheet: string;
}

const STATE_LABEL: Record<string, string> = { idle: 'Đứng yên', run: 'Chạy', attack: 'Đánh', jump: 'Nhảy', hurt: 'Bị thương' };

export async function mountAiSprites(host: HTMLElement) {
  let data: { style?: string; characters: AiChar[] };
  try {
    const res = await fetch('/characters/ai/manifest.json');
    if (!res.ok) return;
    data = await res.json();
  } catch {
    return;
  }
  if (!data.characters?.length) return;
  const base = '/characters/ai/';

  const section = document.createElement('section');
  section.className = 'ch-items ai-sprites';
  section.innerHTML = `
    <h2>Nhân vật 2D vẽ bằng ảnh AI</h2>
    <p>Ảnh gốc vẽ theo phong cách cel-shaded, đã tách nền thành PNG trong suốt và cắt khung 512×512. Khung hình chạy vòng để xem trước.</p>
    <div class="ai-grid"></div>`;
  host.appendChild(section);
  const grid = section.querySelector('.ai-grid') as HTMLElement;

  for (const ch of data.characters) {
    const card = document.createElement('article');
    card.className = 'ai-card';
    const urls = ch.states.map((s) => `${base}${ch.files[s]}`);
    card.innerHTML = `
      <canvas class="ai-canvas"></canvas>
      <h3>${ch.id.replace('hero-', '').replace(/-/g, ' ')}</h3>
      <p class="ai-states">${ch.states.map((s) => STATE_LABEL[s] ?? s).join(' · ')}</p>
      <div class="ai-links">
        <a href="${base}${ch.sheet}" target="_blank" rel="noopener">Sprite sheet</a>
        ${ch.states.map((s) => `<a href="${base}${ch.files[s]}" target="_blank" rel="noopener">${STATE_LABEL[s] ?? s}</a>`).join('')}
      </div>`;
    grid.appendChild(card);
    const canvas = card.querySelector<HTMLCanvasElement>('.ai-canvas');
    if (canvas) animateFrames(canvas, urls, { fps: 3 });
  }
}
