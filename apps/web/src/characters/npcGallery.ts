// Trang duyệt 1000 nhân vật phụ: lọc theo game, tìm tên, tải dần từng đợt.
import { drawGround3D, drawShadow3D } from '../engine/toon3d';
import { drawAnime2D } from '../engine/anime2d';
import { NPCS, NPC_COUNT, NPC_GAMES, NPC_GAME_LABEL, type Npc } from './npc';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
const RARITY_COLOR: Record<string, string> = { SSR: '#ffd166', SR: '#b98cff', R: '#5ad6ff' };
const PAGE = 48;

function paint(canvas: HTMLCanvasElement, npc: Npc, big = false) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = big ? 320 : canvas.clientWidth || 160;
  const h = big ? 400 : canvas.clientHeight || 200;
  if (big) {
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.aspectRatio = 'auto';
  }
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  drawGround3D(ctx, w, h, RARITY_COLOR[npc.rarity] ?? '#5ad6ff');
  const size = Math.min(w * 0.88, h * 0.99);
  drawShadow3D(ctx, w / 2, h - 8, size, { strength: 0.42 });
  drawAnime2D(ctx, npc, w / 2, h - 8, size, { pose: 'idle', facing: 'right', t: 0, cache: false });
}

export function mountNpcGallery(host: HTMLElement) {
  const state = { q: '', game: 'Tất cả', limit: PAGE };

  host.innerHTML = `
    <header class="ch-head">
      <a class="ch-logo" href="./index.html"><span>🎮</span>Game<em>Verse</em></a>
      <div class="ch-title">
        <h1>1000 NHÂN VẬT PHỤ</h1>
        <p>Chia cho 30 game · mỗi người một kiểu tóc, trang phục và màu riêng</p>
      </div>
      <a class="ch-back" href="./characters.html">← 100 nhân vật chính</a>
      <a class="ch-back" href="./index.html#games">← Kho game</a>
    </header>
    <div class="ch-tools">
      <label class="ch-search"><span>🔍</span><input id="npc-search" type="search" placeholder="Tìm tên hoặc vai trò…" autocomplete="off"></label>
      <span id="npc-count" class="ch-count"></span>
    </div>
    <div class="ch-filter"><div id="npc-games" class="ch-chips" role="group" aria-label="Lọc theo game"></div></div>
    <main id="npc-grid" class="ch-grid"></main>
    <p id="npc-empty" class="ch-empty" hidden>Không có nhân vật phù hợp.</p>
    <div class="npc-more-wrap"><button id="npc-more" class="ch-btn" type="button">Xem thêm</button></div>
    <div id="npc-sheet" class="ch-sheet" hidden></div>`;

  const $ = <T extends HTMLElement>(sel: string) => host.querySelector(sel) as T;
  const grid = $('#npc-grid') as HTMLElement;
  const count = $('#npc-count') as HTMLElement;
  const empty = $('#npc-empty') as HTMLElement;
  const more = $('#npc-more') as HTMLButtonElement;
  const sheet = $('#npc-sheet') as HTMLElement;
  const search = $('#npc-search') as HTMLInputElement;

  function filtered(): Npc[] {
    const q = state.q.trim().toLowerCase();
    return NPCS.filter((n) => {
      if (state.game !== 'Tất cả' && n.game !== state.game) return false;
      if (!q) return true;
      return `${n.name} ${n.role} ${n.element} ${n.title}`.toLowerCase().includes(q);
    });
  }

  function render() {
    const list = filtered();
    const slice = list.slice(0, state.limit);
    grid.innerHTML = slice
      .map(
        (n) => `<button type="button" class="ch-card" data-npc="${n.id}" aria-label="${esc(n.name)} - ${esc(n.title)}">
          <span class="ch-rarity" style="--r:${RARITY_COLOR[n.rarity]}">${n.rarity}</span>
          <canvas class="ch-canvas" data-canvas="${n.id}"></canvas>
          <span class="ch-name">${esc(n.name)}</span>
          <span class="ch-sub">${esc(n.role)} · ${esc(n.element)} · Lv.${n.level}</span>
          <span class="ch-tags"><i>${esc(NPC_GAME_LABEL[n.game] ?? n.game)}</i></span>
        </button>`,
      )
      .join('');
    for (const canvas of Array.from(grid.querySelectorAll<HTMLCanvasElement>('canvas[data-canvas]'))) {
      const npc = NPCS.find((n) => n.id === canvas.dataset.canvas);
      if (npc) paint(canvas, npc);
    }
    count.textContent = `${list.length}/${NPC_COUNT} nhân vật phụ`;
    empty.hidden = slice.length > 0;
    more.hidden = slice.length >= list.length;
  }

  function openSheet(npc: Npc) {
    sheet.innerHTML = `<div class="ch-sheet-bg" data-close="1"></div>
      <div class="ch-sheet-panel" role="dialog" aria-label="${esc(npc.name)}">
        <button class="ch-sheet-close" type="button" data-close="1" aria-label="Đóng">✕</button>
        <div class="ch-sheet-art"><canvas id="npc-big"></canvas><span class="ch-rarity big" style="--r:${RARITY_COLOR[npc.rarity]}">${npc.rarity}</span></div>
        <div class="ch-sheet-info">
          <h2>${esc(npc.name)}</h2>
          <p class="ch-sheet-title">${esc(npc.role)} · ${esc(npc.element)} · Lv.${npc.level}</p>
          <div class="ch-chips static"><span class="ch-chip on">${esc(NPC_GAME_LABEL[npc.game] ?? npc.game)}</span><span class="ch-chip">${esc(npc.weapon)}</span><span class="ch-chip">${esc(npc.accessory)}</span></div>
          <p class="ch-quote">“${esc(npc.quote)}”</p>
          <div class="ch-stats">
            <div class="ch-stat"><span>Tấn công</span><b>${npc.stats.attack}</b><i style="--w:${npc.stats.attack}%;--c:#ff7a6a"></i></div>
            <div class="ch-stat"><span>Tốc độ</span><b>${npc.stats.speed}</b><i style="--w:${npc.stats.speed}%;--c:#6affd6"></i></div>
            <div class="ch-stat"><span>Phòng thủ</span><b>${npc.stats.defense}</b><i style="--w:${npc.stats.defense}%;--c:#7ab8ff"></i></div>
            <div class="ch-stat"><span>Phép thuật</span><b>${npc.stats.magic}</b><i style="--w:${npc.stats.magic}%;--c:#c79bff"></i></div>
          </div>
          <p class="ch-item-note">Mã: ${esc(npc.id)} · có sẵn trong ${esc(NPC_GAME_LABEL[npc.game] ?? npc.game)}</p>
        </div>
      </div>`;
    sheet.hidden = false;
    document.body.classList.add('ch-lock');
    const big = sheet.querySelector<HTMLCanvasElement>('#npc-big');
    if (big) paint(big, npc, true);
    for (const el of Array.from(sheet.querySelectorAll<HTMLElement>('[data-close]'))) {
      el.addEventListener('click', () => {
        sheet.hidden = true;
        document.body.classList.remove('ch-lock');
      });
    }
  }

  const chips = $('#npc-games') as HTMLElement;
  chips.innerHTML = ['Tất cả', ...NPC_GAMES]
    .map((g) => `<button type="button" class="ch-chip${g === 'Tất cả' ? ' on' : ''}" data-game="${g}">${g === 'Tất cả' ? 'Tất cả' : esc(NPC_GAME_LABEL[g] ?? g)}</button>`)
    .join('');
  for (const chip of Array.from(chips.querySelectorAll<HTMLButtonElement>('.ch-chip'))) {
    chip.addEventListener('click', () => {
      state.game = chip.dataset.game ?? 'Tất cả';
      state.limit = PAGE;
      for (const c of Array.from(chips.querySelectorAll('.ch-chip'))) c.classList.toggle('on', c === chip);
      render();
    });
  }

  search.addEventListener('input', () => {
    state.q = search.value;
    state.limit = PAGE;
    render();
  });
  more.addEventListener('click', () => {
    state.limit += PAGE;
    render();
  });
  grid.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.ch-card');
    const npc = card ? NPCS.find((n) => n.id === card.dataset.npc) : undefined;
    if (npc) openSheet(npc);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) {
      sheet.hidden = true;
      document.body.classList.remove('ch-lock');
    }
  });

  render();
}
