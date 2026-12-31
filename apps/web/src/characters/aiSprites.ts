// "2D Character" section: read the manifest sprite and run a test frame.
import { animateFrames } from '../engine/spriteSheet';

interface AiChar {
  id: string;
  canvas: [number, number];
  states: string[];
  files: Record<string, string>;
  sheet: string;
}

const STATE_LABEL: Record<string, string> = { idle: 'Idle', run: 'Run', attack: 'Attack', jump: 'Jump', hurt: 'Hurt' };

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
    <h2>2D Characters</h2>
    <p>Original cel-shaded art, background removed to transparent PNG and cropped to 512×512 frames. The frames loop for preview.</p>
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
