// Collection page of 100 anime characters: filter, view details, choose main character.
import { drawGround3D, drawShadow3D } from '../engine/toon3d';
import { drawAnime2D } from '../engine/anime2d';
import { drawAnimeItem, ITEM_KINDS, ITEM_LABEL } from '../engine/animeItem';
import { mountAiSprites } from './aiSprites';
import { mountMainCast } from './mainCast';
import { HEROES, getHero, HERO_COUNT, type Hero } from './roster';
import { getActiveHeroId, setActiveHero } from './active';

const RARITY_COLOR: Record<string, string> = { SSR: '#ffd166', SR: '#b98cff', R: '#5ad6ff' };
const ELEMENT_COLOR: Record<string, string> = {
  'Fire': '#ff7a45', 'Water': '#4aa8ff', 'Wind': '#6affd6', 'Lightning': '#ffd93d', 'Light': '#fff0a8',
  'Dark': '#b06aff', 'Ice': '#8ae8ff', 'Wood': '#7ad68a', 'Earth': '#d6a060', 'Star': '#ff9ad6',
};
const GAME_LABEL: Record<string, string> = {
  moba: 'Arena', pubg: 'PUBG', gta6: 'Neon City', survival: 'Survival Island', warzone: 'Warzone',
  'warrior-h5': 'H5 Warrior', roguelike: 'Roguelike', horror: 'Horror', zombie: 'Zombie', boom: 'Boom',
  drift: 'Drift', football: 'Soccer', basketball: 'Basketball', tetris: 'Tetris', snake: 'Snake',
  minesweeper: 'Minesweeper', sudoku: 'Sudoku', chess: 'Chess', mahjong: 'Mahjong', pikachu: 'Pikachu',
  memory: 'Memory', flappy: 'Flappy', brick: 'Brick', pong: 'Pong', space: 'Space shooter',
  tank: 'Tank', td: 'Tower defense', idle: 'Idle', rhythm: 'Rhythm', dino: 'Dino',
};
const STAT_LABEL: Array<[keyof Hero['stats'], string, string]> = [
  ['attack', 'Attack', '#ff7a6a'],
  ['speed', 'Speed', '#6affd6'],
  ['defense', 'Defense', '#7ab8ff'],
  ['magic', 'Magic', '#c79bff'],
];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));

function paint(canvas: HTMLCanvasElement, hero: Hero, big = false) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = canvas.clientWidth || (big ? 360 : 180);
  const h = canvas.clientHeight || (big ? 420 : 232);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const col = RARITY_COLOR[hero.rarity] ?? '#5ad6ff';
  drawGround3D(ctx, w, h, col);
  const glow = ctx.createRadialGradient(w / 2, h * 0.42, 8, w / 2, h * 0.5, Math.max(w, h) * 0.62);
  glow.addColorStop(0, `${col}33`);
  glow.addColorStop(1, 'rgba(8,10,24,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const size = Math.min(w * 0.88, h * 0.99);
  drawShadow3D(ctx, w / 2, h - 8, size, { strength: 0.55 });
  drawAnime2D(ctx, hero, w / 2, h - 8, size, { pose: 'idle', facing: 'right', t: 0, cache: false });
}

function mount(host: HTMLElement) {
  const roleSet = Array.from(new Set(HEROES.map((h) => h.role)));
  const elementSet = Array.from(new Set(HEROES.map((h) => h.element)));
  const state = { q: '', role: 'All', element: 'All' };

  host.innerHTML = `
    <header class="ch-head">
      <a class="ch-logo" href="./index.html"><span>🎮</span>Game<em>Verse</em></a>
      <div class="ch-title">
        <h1>100 CHARACTERS</h1>
        <p>Anime-style main character collection · pick one to play in the games</p>
      </div>
      <a class="ch-back" href="./npcs.html">1000 NPCs →</a>
      <a class="ch-back" href="./index.html#games">← Game Library</a>
    </header>
    <div class="ch-tools">
      <label class="ch-search"><span>🔍</span><input id="ch-search" type="search" placeholder="Search name or title…" autocomplete="off"></label>
      <button id="ch-random" class="ch-btn" type="button">🎲 Random pick</button>
      <span id="ch-count" class="ch-count"></span>
    </div>
    <div class="ch-filter">
      <div id="ch-roles" class="ch-chips" role="group" aria-label="Filter by role"></div>
      <div id="ch-elements" class="ch-chips" role="group" aria-label="Filter by element"></div>
    </div>
    <main id="ch-grid" class="ch-grid"></main>
    <p id="ch-empty" class="ch-empty" hidden>No matching characters. Try another keyword.</p>
    <section class="ch-items">
      <h2>Anime items</h2>
      <p>Shared item set: coins, gems, guns, swords, potions, armor, chests and more.</p>
      <div id="ch-items" class="ch-item-grid"></div>
    </section>
    <div id="ch-sheet" class="ch-sheet" hidden></div>
    <div id="ch-toast" class="ch-toast" hidden></div>`;

  const $ = <T extends HTMLElement>(sel: string) => host.querySelector(sel) as T;
  const grid = $('#ch-grid') as HTMLElement;
  const count = $('#ch-count') as HTMLElement;
  const empty = $('#ch-empty') as HTMLElement;
  const sheet = $('#ch-sheet') as HTMLElement;
  const toast = $('#ch-toast') as HTMLElement;
  const search = $('#ch-search') as HTMLInputElement;

  function buildChips(box: HTMLElement, values: string[], key: 'role' | 'element') {
    box.innerHTML = ['All', ...values]
      .map((v) => `<button type="button" class="ch-chip${v === 'All' ? ' on' : ''}" data-${key}="${esc(v)}">${esc(v)}</button>`)
      .join('');
    for (const chip of Array.from(box.querySelectorAll<HTMLButtonElement>('.ch-chip'))) {
      chip.addEventListener('click', () => {
        state[key] = chip.dataset[key] ?? 'All';
        for (const c of Array.from(box.querySelectorAll('.ch-chip'))) c.classList.toggle('on', c === chip);
        render();
      });
    }
  }

  function shown(): Hero[] {
    const q = state.q.trim().toLowerCase();
    return HEROES.filter((h) => {
      if (state.role !== 'All' && h.role !== state.role) return false;
      if (state.element !== 'All' && h.element !== state.element) return false;
      if (!q) return true;
      return `${h.name} ${h.title} ${h.role} ${h.element}`.toLowerCase().includes(q);
    });
  }

  function render() {
    const list = shown();
    const active = getActiveHeroId();
    grid.innerHTML = list
      .map(
        (h) => `<button type="button" class="ch-card${h.id === active ? ' on' : ''}" data-id="${h.id}" aria-label="${esc(h.name)} - ${esc(h.title)}">
          <span class="ch-rarity" style="--r:${RARITY_COLOR[h.rarity]}">${h.rarity}</span>
          <canvas class="ch-canvas" data-canvas="${h.id}"></canvas>
          <span class="ch-name">${esc(h.name)}</span>
          <span class="ch-sub">${esc(h.title)}</span>
          <span class="ch-tags"><i style="--c:${ELEMENT_COLOR[h.element]}">${esc(h.element)}</i><i>${esc(h.role)}</i></span>
        </button>`,
      )
      .join('');
    for (const canvas of Array.from(grid.querySelectorAll<HTMLCanvasElement>('canvas[data-canvas]'))) {
      const hero = getHero(canvas.dataset.canvas ?? '');
      if (hero) paint(canvas, hero);
    }
    count.textContent = `${list.length}/${HERO_COUNT} characters`;
    empty.hidden = list.length > 0;
  }

  function openSheet(id: string) {
    const h = getHero(id);
    if (!h) return;
    const isActive = h.id === getActiveHeroId();
    sheet.innerHTML = `<div class="ch-sheet-bg" data-close="1"></div>
      <div class="ch-sheet-panel" role="dialog" aria-label="${esc(h.name)}">
        <button class="ch-sheet-close" type="button" data-close="1" aria-label="Close">✕</button>
        <div class="ch-sheet-art"><canvas id="ch-big"></canvas><span class="ch-rarity big" style="--r:${RARITY_COLOR[h.rarity]}">${h.rarity}</span></div>
        <div class="ch-sheet-info">
          <h2>${esc(h.name)}</h2>
          <p class="ch-sheet-title">${esc(h.title)}</p>
          <div class="ch-chips static"><span class="ch-chip on" style="--c:${ELEMENT_COLOR[h.element]}">${esc(h.element)}</span><span class="ch-chip">${esc(h.role)}</span><span class="ch-chip">In ${esc(GAME_LABEL[h.game] ?? h.game)}</span></div>
          <p class="ch-quote">“${esc(h.quote)}”</p>
          <div class="ch-stats">${STAT_LABEL.map(([k, label, color]) => {
            const v = h.stats[k];
            return `<div class="ch-stat"><span>${label}</span><b>${v}</b><i style="--w:${v}%;--c:${color}"></i></div>`;
          }).join('')}</div>
          <button class="ch-pick" type="button" id="ch-pick">${isActive ? '✓ ACTIVE CHARACTER' : 'SELECT THIS CHARACTER'}</button>
        </div>
      </div>`;
    sheet.hidden = false;
    document.body.classList.add('ch-lock');
    const big = sheet.querySelector<HTMLCanvasElement>('#ch-big');
    if (big) paint(big, h, true);
    for (const el of Array.from(sheet.querySelectorAll<HTMLElement>('[data-close]'))) {
      el.addEventListener('click', closeSheet);
    }
    sheet.querySelector<HTMLButtonElement>('#ch-pick')?.addEventListener('click', () => {
      setActiveHero(h.id);
      showToast(`Selected ${h.name}. Enter a game to play as this character.`);
      render();
      openSheet(h.id);
    });
  }

  function closeSheet() {
    sheet.hidden = true;
    document.body.classList.remove('ch-lock');
  }

  let toastTimer = 0;
  function showToast(text: string) {
    toast.textContent = text;
    toast.hidden = false;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('show');
      toast.hidden = true;
    }, 2600);
  }

  const itemGrid = $('#ch-items') as HTMLElement;
  itemGrid.innerHTML = ITEM_KINDS.map(
    (kind) => `<figure class="ch-item"><canvas data-item="${kind}"></canvas><figcaption>${esc(ITEM_LABEL[kind])}</figcaption></figure>`,
  ).join('');
  for (const canvas of Array.from(itemGrid.querySelectorAll<HTMLCanvasElement>('canvas[data-item]'))) {
    const kind = canvas.dataset.item as (typeof ITEM_KINDS)[number];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 72 * dpr;
    canvas.height = 72 * dpr;
    const ictx = canvas.getContext('2d');
    if (!ictx) continue;
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ictx.clearRect(0, 0, 72, 72);
    drawAnimeItem(ictx, kind, 36, 34, 52, { rarity: (ITEM_KINDS.indexOf(kind) % 4) as 0 | 1 | 2 | 3 });
  }

  mountMainCast(host);
  void mountAiSprites(host);

  buildChips($('#ch-roles'), roleSet, 'role');
  buildChips($('#ch-elements'), elementSet, 'element');
  render();

  search.addEventListener('input', () => {
    state.q = search.value;
    render();
  });
  $('#ch-random').addEventListener('click', () => {
    const list = shown();
    const hero = list[Math.floor(Math.random() * list.length)] ?? HEROES[0];
    openSheet(hero.id);
  });
  grid.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.ch-card');
    if (card?.dataset.id) openSheet(card.dataset.id);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) closeSheet();
    if (e.key === '/' && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
    }
  });
  window.addEventListener('resize', () => {
    for (const canvas of Array.from(grid.querySelectorAll<HTMLCanvasElement>('canvas[data-canvas]'))) {
      const hero = getHero(canvas.dataset.canvas ?? '');
      if (hero) paint(canvas, hero);
    }
  });
}

export { mount };