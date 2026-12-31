import './style.css';

// Studio exports are optional on a fresh checkout. Vite may return the hub HTML for missing paths.
async function revealStudioLink(selector: string, type: string) {
  const link = document.querySelector<HTMLAnchorElement>(selector);
  if (!link) return;
  try {
    const response = await fetch(type === 'wasm' ? './studio/index.wasm' : link.href, { method: 'HEAD' });
    if (!response.ok || !response.headers.get('content-type')?.includes(type)) return;
    link.hidden = false;
    link.style.removeProperty('display');
  } catch { /* Offline or no Studio build. */ }
}

import { BADGES, store, seedForDate, stats, levelInfo, questsFrom, claimQuest } from '../engine/core';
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

const GENRE_ICON: Record<string, string> = {
  flagship: '👑',
  action: '💥',
  'battle-royale': '🎯',
  moba: '⚔️',
  'open-world': '🌆',
  strategy: '🧠',
  puzzle: '🧩',
  arcade: '🕹️',
  board: '♟️',
  physics: '🎱',
  music: '🎵',
};

const GENRE_BLURB: Record<string, string> = {
  flagship: 'Siêu phẩm đồ họa lớn, thế giới rộng, nhiều hệ thống.',
  action: 'Hành động nhanh, bắn súng, sinh tồn, né đòn.',
  strategy: 'Xây dựng, điều quân, tính trước từng nước.',
  puzzle: 'Suy nghĩ, xếp hình, tìm quy luật.',
  arcade: 'Chơi nhanh, dễ vào, ghi điểm liên tục.',
  board: 'Cờ và bàn, đấu trí từng nước đi.',
  music: 'Bấm theo nhịp, cảm âm và ghi điểm.',
};

// Each game belongs to exactly one main genre (its `dir`), so the top bar and the
// genre sections always show the same groups and counts.
const DIR_GENRES = GENRES.filter((g) => g.id !== 'all' && GAMES.some((x) => x.dir === g.id));
const countInDir = (dir: string) => GAMES.filter((x) => x.dir === dir).length;

function renderChips(box: HTMLElement) {
  const chips = DIR_GENRES.map((g) => {
    const n = countInDir(g.id);
    return `<button class="chip" data-filter="${g.id}" role="tab">${GENRE_ICON[g.id] ?? '🎮'} ${esc(g.label)} <small>${n}</small></button>`;
  }).join('');
  box.innerHTML = `<button class="chip active" data-filter="all" role="tab">Tất cả <small>${GAMES.length}</small></button>` + chips + `<button class="chip fav-chip" data-filter="__fav" role="tab">⭐ Yêu thích</button>`;
}

function renderGenreBar(box: HTMLElement) {
  const all = `<button type="button" class="genre-tab all" data-tab="all">🎮 Tất cả <small>${GAMES.length}</small></button>`;
  const tabs = DIR_GENRES.map(
    (g) => `<button type="button" class="genre-tab" data-tab="${g.id}">${GENRE_ICON[g.id] ?? '🎮'} ${esc(g.label)} <small>${countInDir(g.id)}</small></button>`,
  ).join('');
  box.innerHTML = `<div class="wrap genre-bar-in">${all}${tabs}</div>`;
}

function cardHtml(g: GameMeta, fav: boolean) {
  const genreChip = genreLabel(g.dir);
  const badge = g.badge ? `<span class="chip-new">${esc(g.badge)}</span>` : '';
  const meta = g.meta.map((m) => `<span>${esc(m)}</span>`).join('');
  const search = [g.title, g.id, ...g.tags, ...g.genres.map(genreLabel)].join(' ').toLowerCase();
  return `<article class="card reveal in" data-id="${g.id}" data-dir="${g.dir}" data-short="${esc(g.tags.join(' '))}" data-genres="${g.genres.join(' ')}" data-search="${esc(search)}" data-pop="${g.popularity}">
    <a class="cover" href="${g.href}"><img src="${coverOf(g)}" alt="${esc(g.title)}" loading="lazy" decoding="async" onerror="this.style.display='none'"><span class="chip-genre">${esc(genreChip)}</span>${badge}<button type="button" class="fav-btn" data-fav="${g.id}" aria-label="Yêu thích" title="Thêm vào yêu thích">${fav ? '★' : '☆'}</button></a>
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
  const groups = DIR_GENRES
    .map((g) => ({ genre: g, list: GAMES.filter((x) => x.dir === g.id).sort((a, b) => b.popularity - a.popularity) }))
    .filter((x) => x.list.length);
  grid.classList.add('genre-list');
  grid.innerHTML = groups
    .map(
      ({ genre, list }) => `<section class="genre-block" id="genre-${genre.id}" data-genre="${genre.id}">
      <div class="genre-head">
        <h3><span class="g-ico">${GENRE_ICON[genre.id] ?? '🎮'}</span>${esc(genre.label)} <small class="g-count">${list.length} trò chơi</small></h3>
        <p>${esc(GENRE_BLURB[genre.id] ?? '')}</p>
      </div>
      <div class="grid">${list.map((g) => cardHtml(g, favs.includes(g.id))).join('')}</div>
    </section>`,
    )
    .join('');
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

interface StatsData { totalPlays?: number; high?: Record<string, number>; stars?: number; badges?: string[]; plays?: Record<string, number>; streak?: number; dailyDone?: string; xp?: number; }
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
      `<span>⬆️ <b>Lv.${levelInfo(s.xp ?? 0).level}</b> ${esc(levelInfo(s.xp ?? 0).title)}</span>` +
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

function initLevel() {
  const box = document.getElementById('level');
  if (!box) return;
  const s = readStats() ?? {};
  if (!(s.totalPlays ?? 0)) { box.hidden = true; return; }
  const xp = s.xp ?? 0;
  const info = levelInfo(xp);
  box.innerHTML =
    `<div class="lv-head"><span class="lv-badge">Lv.${info.level}</span><span class="lv-title">${esc(info.title)}</span><span class="lv-xp">${info.into}/${info.need} XP</span></div>` +
    `<div class="lv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${info.pct}"><i style="width:${info.pct}%"></i></div>` +
    `<div class="lv-sub">Còn ${info.next - xp} XP tới cấp ${info.level + 1} · Mỗi ván +10 XP · Kỷ lục mới +15 XP · Nhiệm vụ thêm XP</div>`;
  box.hidden = false;
}

function initQuests() {
  const box = document.getElementById('quests');
  if (!box) return;
  const render = () => {
    const s = stats.get();
    const qs = questsFrom(s);
    const doneCount = qs.filter((q) => q.done).length;
    const claimable = qs.filter((q) => q.done && !q.claimed).length;
    box.innerHTML =
      `<div class="daily-head"><span class="daily-title">🎯 Nhiệm vụ hôm nay <small>${doneCount}/${qs.length} xong</small></span>` +
      (claimable ? `<span class="daily-done">🎁 ${claimable} phần thưởng chờ nhận</span>` : '<span class="daily-tip">Chơi mỗi ngày để nhận sao và XP</span>') +
      '</div><div class="quest-list">' +
      qs
        .map((q) => {
          const pct = Math.round((q.progress / q.target) * 100);
          const btn = q.claimed
            ? '<span class="q-btn claimed">✓ Đã nhận</span>'
            : q.done
              ? `<button type="button" class="q-btn" data-claim="${q.id}">Nhận 🎁</button>`
              : `<span class="q-btn pending">${q.progress}/${q.target}</span>`;
          return `<div class="quest${q.done ? ' done' : ''}${q.claimed ? ' claimed' : ''}"><span class="q-ico">${q.icon}</span><span class="q-txt"><strong>${esc(q.title)}</strong><small>+${q.xp} XP · +${q.stars} ⭐</small><span class="q-bar"><i style="width:${pct}%"></i></span></span>${btn}</div>`;
        })
        .join('') +
      '</div>';
    box.hidden = false;
  };
  render();
  box.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-claim]');
    if (!btn) return;
    if (claimQuest(btn.dataset.claim ?? '')) {
      render();
      initStats();
      initLevel();
    }
  });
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

function initDownloads() {
  document.addEventListener('click', async (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.btn.download');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href) return;
    e.preventDefault();
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = a.getAttribute('download') || 'game.html';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      window.open(href, '_blank');
    }
  });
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
  const sections = Array.from(grid.querySelectorAll<HTMLElement>('.genre-block'));
  const bar = document.getElementById('genre-bar');
  if (bar) renderGenreBar(bar);
  const tabs = bar ? Array.from(bar.querySelectorAll<HTMLButtonElement>('.genre-tab')) : [];
  const search = document.getElementById('search') as HTMLInputElement | null;
  const sortSel = document.getElementById('sort') as HTMLSelectElement | null;
  const empty = document.getElementById('empty');
  const count = document.getElementById('shown-count');
  const clear = document.getElementById('clear-filter');
  let active = 'all';
  let query = '';
  let sort: SortKey = 'popular';

  const byName = (a: HTMLElement, b: HTMLElement) =>
    (GAME_BY_ID[a.dataset.id ?? '']?.title ?? '').localeCompare(GAME_BY_ID[b.dataset.id ?? '']?.title ?? '', 'vi');
  const byPopular = (a: HTMLElement, b: HTMLElement) => Number(b.dataset.pop ?? 0) - Number(a.dataset.pop ?? 0);

  const apply = () => {
    let shown = 0;
    let total = 0;
    const q = query.trim().toLowerCase();
    const favs = readFavs();
    const compare = sort === 'name' ? byName : byPopular;
    for (const section of sections) {
      const inner = section.querySelector<HTMLElement>('.grid');
      if (!inner) continue;
      const cards = Array.from(inner.querySelectorAll<HTMLElement>('.card'));
      let visible = 0;
      for (const card of cards) {
        const id = card.dataset.id ?? '';
        const dir = card.dataset.dir ?? '';
        const text = (card.dataset.search ?? card.textContent ?? '').toLowerCase();
        const okGenre = active === 'all' || (active === '__fav' ? favs.includes(id) : dir === active);
        const okQuery = !q || text.includes(q) || (card.dataset.short ?? '').toLowerCase().includes(q);
        const ok = okGenre && okQuery;
        card.classList.toggle('hidden', !ok);
        if (ok) visible++;
      }
      for (const card of [...cards].sort(compare)) inner.appendChild(card);
      section.classList.toggle('hidden', visible === 0);
      const label = section.querySelector<HTMLElement>('.g-count');
      if (label) label.textContent = visible === cards.length ? `${cards.length} trò chơi` : `${visible}/${cards.length} trò chơi`;
      shown += visible;
      total += cards.length;
    }
    if (empty) empty.hidden = shown > 0;
    if (count) {
      count.textContent = shown === total ? `Đang hiển thị tất cả ${total} trò chơi` : `Đang hiển thị ${shown}/${total} trò chơi`;
    }
  };

  const setActive = (id: string, scroll: boolean) => {
    active = id;
    for (const c of chips) c.classList.toggle('active', c.dataset.filter === active);
    for (const t of tabs) t.classList.toggle('active', t.dataset.tab === active);
    apply();
    if (scroll) {
      const target = active === 'all' || active === '__fav' ? document.getElementById('games') : document.getElementById(`genre-${active}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  for (const chip of chips) chip.addEventListener('click', () => setActive(chip.dataset.filter ?? 'all', true));
  for (const tab of tabs) tab.addEventListener('click', () => setActive(tab.dataset.tab ?? 'all', true));
  for (const t of tabs) t.classList.toggle('active', t.dataset.tab === 'all');

  // Highlight the tab of the genre section currently in view while scrolling.
  if (tabs.length && 'IntersectionObserver' in window) {
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set((e.target as HTMLElement).dataset.genre ?? '', e.intersectionRatio);
        if (active !== 'all') return;
        let best = '';
        let bestRatio = 0;
        for (const [id, ratio] of visible) if (ratio > bestRatio) { best = id; bestRatio = ratio; }
        if (!best) return;
        for (const t of tabs) t.classList.toggle('active', t.dataset.tab === best);
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: [0, 0.15, 0.35, 0.6] },
    );
    for (const section of sections) io.observe(section);
  }
  grid.addEventListener('click', (e) => {
    // Cards live inside genre sections; keep the favourite handler for the whole list.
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
    query = '';
    if (search) search.value = '';
    setActive('all', false);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== search) {
      e.preventDefault();
      search?.focus();
    }
  });
  for (const c of chips) c.classList.toggle('active', c.dataset.filter === 'all');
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
initLevel();
initQuests();
initDaily();
initCardBests();
initFilters();
initDownloads();
