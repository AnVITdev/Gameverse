import './style.css';

const GAME_IDS: Record<string, { title: string; emoji: string; file: string; href: string }> = {
  chess: { title: 'Cờ Vua', emoji: '♞', file: 'co-vua.html', href: './chess.html' },
  ludo: { title: 'Cờ Cá Ngựa', emoji: '🏇', file: 'co-ca-ngua.html', href: './ludo.html' },
  oanquan: { title: 'Ô Ăn Quan', emoji: '🪨', file: 'o-an-quan.html', href: './oanquan.html' },
  horror: { title: 'Ánh Sáng Cuối Đường', emoji: '🔦', file: 'anh-sang-cuoi-duong.html', href: './horror.html' },
  boom: { title: 'Bùm! Bùm!', emoji: '💣', file: 'bum-bum.html', href: './boom.html' },
  snake: { title: 'Rắn Thần', emoji: '🐍', file: 'ran-than.html', href: './snake.html' },
  sokoban: { title: 'Đẩy Thùng', emoji: '📦', file: 'day-thung.html', href: './sokoban.html' },
  tetris: { title: 'Xếp Gạch', emoji: '🧱', file: 'xep-gach.html', href: './tetris.html' },
  memory: { title: 'Trí Nhớ', emoji: '🧠', file: 'tri-nho.html', href: './memory.html' },
};

function getRecent(): string[] {
  try {
    const raw = localStorage.getItem('gv:recent');
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string' && x in GAME_IDS) : [];
  } catch {
    return [];
  }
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
      const g = GAME_IDS[id];
      return `<a class="recent-item" href="${g.href}"><span class="r-emoji">${g.emoji}</span><span><strong>${g.title}</strong><small>Chơi tiếp</small></span><span class="r-play">▶</span></a>`;
    })
    .join('');
}

function initStats() {
  const box = document.getElementById('stats');
  if (!box) return;
  try {
    const raw = localStorage.getItem('gv:stats');
    if (!raw) return;
    const s = JSON.parse(raw) as { totalPlays?: number; high?: Record<string, number>; stars?: number; badges?: string[] };
    const total = s.totalPlays ?? 0;
    if (!total) return;
    const highs = Object.entries(s.high ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const BADGE_INFO: Record<string, string> = { 'first-play': '🎮 Bắt đầu', 'ten-plays': '🔟 Mười ván', explorer: '🧭 Nhà thám hiểm', scorer: '🏆 Cao thủ' };
    const badges = (s.badges ?? []).map((id) => `<span class="badge">${BADGE_INFO[id] ?? id}</span>`).join('');
    box.innerHTML =
      `<span>🎮 Đã chơi <b>${total}</b> ván</span>` +
      `<span>⭐ <b>${s.stars ?? 0}</b> sao</span>` +
      (highs.length ? `<span>🏆 Điểm cao: ${highs.map(([id, v]) => `${GAME_IDS[id]?.title ?? id} <b>${v}</b>`).join(' · ')}</span>` : '') +
      (badges ? `<span class="badges">${badges}</span>` : '');
    box.hidden = false;
  } catch {
    /* ignore bad data */
  }
}

function initFilters() {
  const chips = Array.from(document.querySelectorAll<HTMLButtonElement>('.chip[data-filter]'));
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.card'));
  const search = document.getElementById('search') as HTMLInputElement | null;
  const empty = document.getElementById('empty');
  const count = document.getElementById('shown-count');
  const clear = document.getElementById('clear-filter');
  let active = 'all';
  let query = '';

  const apply = () => {
    let shown = 0;
    const q = query.trim().toLowerCase();
    for (const card of cards) {
      const genres = (card.dataset.genres ?? '').split(' ');
      const text = (card.dataset.search ?? card.textContent ?? '').toLowerCase();
      const okGenre = active === 'all' || genres.includes(active);
      const okQuery = !q || text.includes(q) || (card.dataset.short ?? '').toLowerCase().includes(q);
      const ok = okGenre && okQuery;
      card.classList.toggle('hidden', !ok);
      if (ok) {
        shown++;
        (card as HTMLElement).style.animation = 'none';
        void (card as HTMLElement).offsetWidth;
        (card as HTMLElement).style.animation = '';
      }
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

function initReveal() {
  const items = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
  if (!('IntersectionObserver' in window)) {
    for (const el of items) el.classList.add('in');
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      }
    },
    { threshold: 0.12 },
  );
  for (const el of items) io.observe(el);
}

initHeader();
initRecent();
initStats();
initFilters();
initReveal();
