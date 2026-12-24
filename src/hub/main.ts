import './style.css';
import { BADGES, store, seedForDate } from '../engine/core';
import { GAMES, GENRES, GAME_BY_ID, coverOf, downloadOf, genreLabel, type GameMeta } from '../registry';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

function getRecent(): string[] {
  try {
    const raw = localStorage.getItem('gv:recent');
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string' && x in GAME_BY_ID) : [];
  } catch {
    return [];
  }
}

function readFavs(): string[] {
  try {
    const raw = localStorage.getItem('gv:fav');
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string' && x in GAME_BY_ID) : [];
  } catch {
    return [];
  }
}
function saveFavs(ids: string[]) {
  try {
    localStorage.setItem('gv:fav', JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

type SortKey = 'popular' | 'name' | 'new';

function renderChips(box: HTMLElement) {
  const chips = GENRES.map((g) => {
    const n = g.id === 'all' ? GAMES.length : GAMES.filter((x) => x.genres.includes(g.id)).length;
    return `<button class="chip${g.id === 'all' ? ' active' : ''}" data-filter="${g.id}" role="tab">${esc(g.label)} <small>${n}</small></button>`;
  }).join('');
  box.innerHTML = chips + `<button class="chip fav-chip" data-filter="__fav" role="tab">⭐ Yêu thích</button>`;
}

function cardHtml(g: GameMeta, fav: boolean) {
  const genreChip = genreLabel(g.genres[0] ?? '');
  const badge = g.badge ? `<span class="chip-new">${esc(g.badge)}</span>` : '';
  const meta = g.meta.map((m) => `<span>${esc(m)}</span>`).join('');
  const search = [g.title, g.id, ...g.tags, ...g.genres.map(genreLabel)].join(' ').toLowerCase();
  return `<article class="card reveal in" data-id="${g.id}" data-short="${esc(g.tags.join(' '))}" data-genres="${g.genres.join(' ')}" data-search="${esc(search)}" data-pop="${g.popularity}">
    <a class="cover" href="${g.href}"><img src="${coverOf(g)}" alt="${esc(g.title)}" loading="lazy" onerror="this.style.display='none'"><span class="chip-genre">${esc(genreChip)}</span>${badge}<button type="button" class="fav-btn" data-fav="${g.id}" aria-label="Yêu thích" title="Thêm vào yêu thích">${fav ? '★' : '☆'}</button></a>
    <div class="body">
      <h3>${esc(g.title)}</h3>
      <p class="desc">${esc(g.desc)}</p>
      <div class="meta">${meta}</div>
      <div class="actions">
        <a class="btn play" href="${g.href}">▶ Chơi ngay</a>
        <a class="btn download" href="${downloadOf(g)}" download="${g.file}">⬇ Tải về</a>
      </div>
    </div>
  </article>`;
}

function renderGrid(grid: HTMLElement) {
  const favs = readFavs();
  const list = [...GAMES].sort((a, b) => b.popularity - a.popularity);
  grid.innerHTML = list.map((g) => cardHtml(g, favs.includes(g.id))).join('');
}

function initHeader() {
  const header = document.querySelector<HTMLElement>('.site-header');
  if (!header) return;
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initRecent() {
  const box = document.getElementById('recent');
  const list = document.getElementById('recent-list');
  if (!box || !list) return;
  const recent = getRecent();
  if (!recent.length) return;
  box.hidden = false;
  list.innerHTML = recent
    .map((id) => {
      const g = GAME_BY_ID[id];
      return `<a class="recent-item" href="${g.href}"><span class="r-emoji">${g.emoji}</span><span><strong>${esc(g.title)}</strong><small>Chơi tiếp</small></span><span class="r-play">▶</span></a>`;
    })
    .join('');
}

interface StatsData { totalPlays?: number; high?: Record<string, number>; stars?: number; badges?: string[]; plays?: Record<string, number>; streak?: number; dailyDone?: string; }
function readStats(): StatsData | null {
  try {
    const raw = localStorage.getItem('gv:stats');
    return raw ? (JSON.parse(raw) as StatsData) : null;
  } catch {
    return null;
  }
}

function initStats() {
  const box = document.getElementById('stats');
  if (!box) return;
  try {
    const s = readStats();
    if (!s) return;
    const total = s.totalPlays ?? 0;
    if (!total) return;
    const highs = Object.entries(s.high ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const unlocked = new Set(s.badges ?? []);
    const badges = BADGES.map((b) => `<span class="badge${unlocked.has(b.id) ? '' : ' locked'}" title="${unlocked.has(b.id) ? 'Đã mở khóa' : 'Chưa mở khóa'}">${b.icon} ${b.name}</span>`).join('');
    box.innerHTML =
      `<span>🎮 Đã chơi <b>${total}</b> ván</span>` +
      `<span>⭐ <b>${s.stars ?? 0}</b> sao</span>` +
      `<span>🏅 <b>${unlocked.size}/${BADGES.length}</b> huy hiệu</span>` +
      ((s.streak ?? 0) > 0 ? `<span>🔥 Chuỗi <b>${s.streak}</b> ngày</span>` : '') +
      (highs.length ? `<span>🏆 Điểm cao: ${highs.map(([id, v]) => `${GAME_BY_ID[id]?.title ?? id} <b>${v}</b>`).join(' · ')}</span>` : '') +
      `<span class="badges">${badges}</span>`;
    box.hidden = false;
  } catch {
    /* ignore bad data */
  }
}

function initDaily() {
  const box = document.getElementById('daily');
  if (!box) return;
  const seed = seedForDate();
  const now = new Date();
  const dayTxt = now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const s = readStats();
  const doneToday = s?.dailyDone === todayKey;
  const items = [
    { id: '2048', icon: '🔢', note: 'Bàn 4×4 giống nhau cho mọi người' },
    { id: 'snake', icon: '🐍', note: 'Cùng bản đồ, cùng vị trí mồi' },
    { id: 'sudoku', icon: '🧩', note: 'Cùng một đề 9×9 hôm nay' },
  ];
  const cards = items
    .map((it) => {
      const g = GAME_BY_ID[it.id];
      if (!g) return '';
      const best = store.get<number>(`${it.id}:daily:${seed}`, 0);
      return `<a class="daily-card" href="${g.href}">
        <span class="d-ico">${it.icon}</span>
        <span class="d-txt"><strong>${esc(g.title)}</strong><small>${esc(it.note)}</small></span>
        <span class="d-best">${best > 0 ? `🏆 ${best.toLocaleString('vi-VN')}` : 'Chưa chơi'}</span>
        <span class="d-play">▶ Chơi</span>
      </a>`;
    })
    .join('');
  box.innerHTML =
    `<div class="daily-head"><span class="daily-title">📅 Thử thách hôm nay <small>${esc(dayTxt)}</small></span>` +
    (doneToday
      ? '<span class="daily-done">✅ Đã hoàn thành hôm nay</span>'
      : '<span class="daily-tip">Mở game, bấm “📅 Thử thách hôm nay” để vào bàn chung</span>') +
    `</div><div class="daily-cards">${cards}</div>`;
  box.hidden = false;
}

function initCardBests() {
  const s = readStats();
  const high = s?.high ?? {};
  const plays = s?.plays ?? {};
  for (const card of Array.from(document.querySelectorAll<HTMLElement>('.card[data-id]'))) {
    const id = card.dataset.id ?? '';
    const cover = card.querySelector<HTMLElement>('.cover');
    if (!cover) continue;
    const best = high[id] ?? 0;
    if (best > 0) {
      const chip = document.createElement('span');
      chip.className = 'chip-best';
      chip.textContent = `🏆 ${best.toLocaleString('vi-VN')}`;
      chip.title = 'Điểm cao của bạn';
      cover.appendChild(chip);
    }
    const n = plays[id] ?? 0;
    if (n > 0) {
      const meta = card.querySelector<HTMLElement>('.meta');
      if (meta) {
        const tag = document.createElement('span');
        tag.textContent = `🎮 Đã chơi ${n} ván`;
        meta.appendChild(tag);
      }
    }
  }
}

function initFilters() {
  const chipsBox = document.getElementById('chips');
  const grid = document.getElementById('grid');
  if (!chipsBox || !grid) return;
  renderChips(chipsBox);
  renderGrid(grid);
  const chips = Array.from(chipsBox.querySelectorAll<HTMLButtonElement>('.chip[data-filter]'));
  const cards = Array.from(grid.querySelectorAll<HTMLElement>('.card'));
  const search = document.getElementById('search') as HTMLInputElement | null;
  const sortSel = document.getElementById('sort') as HTMLSelectElement | null;
  const empty = document.getElementById('empty');
  const count = document.getElementById('shown-count');
  const clear = document.getElementById('clear-filter');
  let active = 'all';
  let query = '';
  let sort: SortKey = 'popular';

  const apply = () => {
    let shown = 0;
    const q = query.trim().toLowerCase();
    const favs = readFavs();
    const sorted = sort === 'name'
      ? [...cards].sort((a, b) => (GAME_BY_ID[a.dataset.id ?? '']?.title ?? '').localeCompare(GAME_BY_ID[b.dataset.id ?? '']?.title ?? '', 'vi'))
      : sort === 'new'
        ? [...cards].sort((a, b) => Number(b.dataset.pop ?? 0) - Number(a.dataset.pop ?? 0))
        : [...cards].sort((a, b) => Number(b.dataset.pop ?? 0) - Number(a.dataset.pop ?? 0));
    for (const card of sorted) {
      grid.appendChild(card);
      const id = card.dataset.id ?? '';
      const genres = (card.dataset.genres ?? '').split(' ');
      const text = (card.dataset.search ?? card.textContent ?? '').toLowerCase();
      const okGenre = active === 'all' || (active === '__fav' ? favs.includes(id) : genres.includes(active));
      const okQuery = !q || text.includes(q) || (card.dataset.short ?? '').toLowerCase().includes(q);
      const ok = okGenre && okQuery;
      card.classList.toggle('hidden', !ok);
      if (ok) shown++;
    }
    if (empty) empty.hidden = shown > 0;
    if (count) {
      const total = cards.length;
      count.textContent = shown === total ? `Đang hiển thị tất cả ${total} trò chơi` : `Đang hiển thị ${shown}/${total} trò chơi`;
    }
  };

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      active = chip.dataset.filter ?? 'all';
      for (const c of chips) c.classList.toggle('active', c === chip);
      apply();
    });
  }
  grid.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.fav-btn');
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.fav ?? '';
    const favs = readFavs();
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
    saveFavs(next);
    btn.textContent = next.includes(id) ? '★' : '☆';
    btn.classList.toggle('on', next.includes(id));
    if (active === '__fav') apply();
  });
  sortSel?.addEventListener('change', () => {
    sort = sortSel.value as SortKey;
    apply();
  });
  search?.addEventListener('input', () => {
    query = search.value;
    apply();
  });
  clear?.addEventListener('click', () => {
    active = 'all';
    query = '';
    if (search) search.value = '';
    for (const c of chips) c.classList.toggle('active', c.dataset.filter === 'all');
    apply();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== search) {
      e.preventDefault();
      search?.focus();
    }
  });
  apply();
}

function initCounts() {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-count-games]'))) el.textContent = String(GAMES.length);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-count-genres]'))) el.textContent = String(GENRES.length - 1);
}

function initRandom() {
  const btn = document.getElementById('random-game');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>('.card[data-id]')).filter((c) => !c.classList.contains('hidden'));
    if (!cards.length) return;
    const card = cards[Math.floor(Math.random() * cards.length)];
    const link = card.querySelector<HTMLAnchorElement>('.btn.play');
    if (link) window.location.href = link.href;
  });
}

initHeader();
initCounts();
initRandom();
initRecent();
initStats();
initDaily();
initCardBests();
initFilters();
