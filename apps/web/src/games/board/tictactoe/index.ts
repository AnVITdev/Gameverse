// 3×3 chess — 3-level machine match (Easy / Normal / Hard-perfect), 2.5D wooden board, mouse + arrow keys / numbers 1-9.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, move, aiMove, winLine, TicTacToeState, AiLevel } from './logic';

const W = 1280, H = 720;
const CELL = 150, OX = 490, OY = 160;
const LEVELS: { id: AiLevel; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
  { id: 'asia', label: 'ASIA' },
];

const SETTINGS_KEY = 'tictactoe:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('tictactoe:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('tictactoe');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const settings = loadSettings();
  function saveSettings() { store.set(SETTINGS_KEY, settings); }

  type Phase = 'menu' | 'play' | 'over' | 'help';
  const g = {
    phase: 'menu' as Phase,
    s: newState(),
    level: 'normal' as AiLevel,
    best: store.get<number>('tictactoe:best', 0),
    newBest: false,
    streak: 0,
    score: 0,
    cursor: 4,
    aiTimer: 0,
    pop: [] as number[],
    flash: 0,
    seenHelp: store.get<boolean>('tictactoe:seenHelp', false),
    shake: 0,
  };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const againBtn: Rect = { x: W / 2 - 240, y: 620, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 620, w: 220, h: 58 };
  const lvBtns: Rect[] = LEVELS.map((_, i) => ({ x: W / 2 - 290 + i * 150, y: 340, w: 136, h: 54 }));
  const settingsBtn: Rect = { x: W - 170, y: 18, w: 150, h: 40 };
  const sndBtn: Rect = { x: W / 2 - 260, y: 280, w: 220, h: 48 };
  const motBtn: Rect = { x: W / 2 + 40, y: 280, w: 220, h: 48 };
  const parBtn: Rect = { x: W / 2 - 260, y: 340, w: 220, h: 48 };
  const hapBtn: Rect = { x: W / 2 + 40, y: 340, w: 220, h: 48 };
  const closeBtn: Rect = { x: W / 2 - 90, y: 420, w: 180, h: 48 };

  let settingsOpen = false;

  function start() {
    g.s = newState();
    if (g.level === 'asia') g.s.board[4] = 'O';
    g.newBest = false;
    g.aiTimer = 0;
    g.pop = [];
    g.score = 0;
    g.cursor = 4;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
    if (g.phase === 'play') sfx.tone(460, 0.09, 'triangle', 0.16, 640);
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('tictactoe:seenHelp', true);
    g.phase = 'play';
    if (g.s.board[4] === null && g.level === 'asia') g.s.board[4] = 'O';
    sfx.tone(460, 0.09, 'triangle', 0.16, 640);
  }
  function finish() {
    const s = g.s as TicTacToeState;
    const sc = s.winner === 'X' ? 100 + g.streak * 20 : s.winner === 'draw' ? 30 : 0;
    g.score = sc;
    if (s.winner === 'X') g.streak++; else g.streak = 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('tictactoe:best', sc); }
    recordScore('tictactoe', sc);
    g.phase = 'over';
    if (s.winner === 'X') {
      if (settings.sound) sfx.tone(660, 0.14, 'triangle', 0.22, 990);
      if (settings.particles) parts.burst(W / 2, 330, 42, { colors: ['#ffe27a', '#7dffb2', '#4de2ff'], speed: 300, life: 0.9, grav: 320, size: 6 });
      if (settings.haptic) vibrate(40);
    } else if (s.winner === 'O') {
      if (settings.sound) sfx.tone(220, 0.24, 'sawtooth', 0.16, 120);
      if (settings.haptic) vibrate(20);
    } else {
      if (settings.haptic) vibrate(10);
    }
  }
  function place(idx: number) {
    const s = g.s as TicTacToeState;
    if (g.phase !== 'play' || s.over || s.turn !== 'X' || g.aiTimer > 0) return;
    if (!move(s, idx, 'X')) return;
    g.pop.push(idx);
    if (settings.sound) sfx.tone(520, 0.07, 'square', 0.12);
    if (settings.haptic) vibrate(8);
    const r = Math.floor(idx / 3), c = idx % 3;
    if (settings.particles) parts.burst(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, 6, { colors: ['#ffe27a'], speed: 110, life: 0.35, size: 3 });
    if (s.over) { finish(); return; }
    g.aiTimer = 0.38;
  }
  function ai() {
    const s = g.s as TicTacToeState;
    const idx = aiMove(s, g.level);
    if (idx >= 0 && move(s, idx, 'O')) {
      g.pop.push(idx);
      if (settings.sound) sfx.tone(320, 0.07, 'square', 0.12);
      if (settings.haptic) vibrate(8);
      const r = Math.floor(idx / 3), c = idx % 3;
      if (settings.particles) parts.burst(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, 6, { colors: ['#ff9fb0'], speed: 110, life: 0.35, size: 3 });
      if (s.over) finish();
    }
  }
  const onKey = (e: KeyboardEvent) => {
    if (settingsOpen) { if (e.key === 'Escape') settingsOpen = false; return; }
    if (g.phase === 'help') { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); closeHelp(); } return; }
    const k = e.key;
    if (g.phase === 'menu') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k >= '1' && k <= String(LEVELS.length)) g.level = LEVELS[Number(k) - 1].id;
      else if (k.toLowerCase() === 'h') { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k === 'Escape') g.phase = 'menu';
      return;
    }
    const s = g.s as TicTacToeState;
    if (s.over) return;
    if (k >= '1' && k <= '9') { place(Number(k) - 1); return; }
    let r = Math.floor(g.cursor / 3), c = g.cursor % 3;
    if (k === 'ArrowUp') { e.preventDefault(); r = (r + 2) % 3; }
    else if (k === 'ArrowDown') { e.preventDefault(); r = (r + 1) % 3; }
    else if (k === 'ArrowLeft') { e.preventDefault(); c = (c + 2) % 3; }
    else if (k === 'ArrowRight') { e.preventDefault(); c = (c + 1) % 3; }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); place(g.cursor); return; }
    else if (k.toLowerCase() === 'h') { g.phase = 'help'; return; }
    else if (k === 'Escape') { g.phase = 'menu'; return; }
    else return;
    g.cursor = r * 3 + c;
    if (settings.sound) sfx.tone(380, 0.03, 'triangle', 0.06);
  };
  window.addEventListener('keydown', onKey);

  function drawMark(cell: 'X' | 'O', x: number, y: number, pop: number) {
    ctx.save();
    ctx.translate(x, y);
    const sc = 1 + pop * 0.25;
    ctx.scale(sc, sc);
    if (cell === 'X') {
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(255,200,90,.75)'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke();
    } else {
      ctx.strokeStyle = '#ff8aa8'; ctx.lineWidth = 15;
      ctx.shadowColor = 'rgba(255,100,150,.75)'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'Three in a row wins. You are ✕ (first), the AI is ◯.',
      'ASIA level: the AI goes first and plays perfectly.',
      '',
      'Controls:',
      '• Keyboard: arrows move, Enter/Space play, 1-9 play a cell, H help, Esc menu.',
      '• Touch/mouse: tap a cell to play, tap a level in the menu.',
      '',
      'Score: win = 100 + streak×20, draw = 30.',
      'Settings at top right: sound, screen shake, particles, haptics.',
    ];
    let y = 200;
    for (const ln of lines) { ctx.fillText(ln, W / 2, y); y += 30; }
    drawButton(ctx, closeBtn, 'Start (Enter)', { active: true });
  }

  function drawSettingsPanel() {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = '900 36px "Be Vietnam Pro", system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Settings', W / 2, 220);
    const tog = (r: Rect, on: boolean, label: string) => drawButton(ctx, r, `${label}: ${on ? 'On' : 'Off'}`, { active: on });
    tog(sndBtn, settings.sound, '🔊 Sound');
    tog(motBtn, settings.motion, '📳 Screen shake');
    tog(parBtn, settings.particles, '✨ Particles');
    tog(hapBtn, settings.haptic, '📱 Rung tay');
    drawButton(ctx, closeBtn, 'Close', { active: true });
  }

  const stop = runLoop((dt, t) => {
    g.flash = Math.max(0, g.flash - dt);
    for (let i = 0; i < g.pop.length; i++) g.pop[i] = Math.max(0, g.pop[i] - dt * 5);
    if (g.phase === 'play' && g.aiTimer > 0) {
      g.aiTimer -= dt;
      if (g.aiTimer <= 0 && !g.s.over) ai();
    }
    ctx.save();
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c1024'); bg.addColorStop(1, '#1b2148');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2 + Math.sin(t * 0.5) * 80, 340, 40, W / 2, 360, 520);
    glow.addColorStop(0, 'rgba(255,190,90,.14)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('TIC-TAC-TOE', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('Three in a row wins — you are ✕ (first), the AI is ◯.', W / 2, 240);
      ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText('Choose AI difficulty:', W / 2, 310);
      LEVELS.forEach((lv, i) => drawButton(ctx, lvBtns[i], lv.label, { active: g.level === lv.id, color: ['#2b3a8a', '#4a63e8'], size: 24 }));
      ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 440);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as TicTacToeState;
      ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = s.turn === 'X' ? '#ffe27a' : '#ff8aa8';
      ctx.fillText(s.turn === 'X' ? '● Your turn (✕)' : '○ AI is thinking (◯)...', W / 2, 80);
      ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText(`Difficulty: ${LEVELS.find((l) => l.id === g.level)?.label}  ·  Win streak: ${g.streak}  ·  ⌨ arrows + Enter or 1–9`, W / 2, 112);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      rr(ctx, OX - 24, OY - 6, CELL * 3 + 48, CELL * 3 + 44, 26); ctx.fill();
      ctx.fillStyle = '#1c2557';
      rr(ctx, OX - 24, OY - 22, CELL * 3 + 48, CELL * 3 + 40, 26); ctx.fill();
      const slab = ctx.createLinearGradient(OX, OY - 22, OX, OY + CELL * 3 + 18);
      slab.addColorStop(0, '#3a4a9e'); slab.addColorStop(1, '#182255');
      ctx.fillStyle = slab;
      rr(ctx, OX - 24, OY - 22, CELL * 3 + 48, CELL * 3 + 22, 26); ctx.fill();
      ctx.strokeStyle = 'rgba(160,180,255,.4)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
      const line = winLine(s.board);
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        const x = OX + c * CELL, y = OY + r * CELL;
        ctx.fillStyle = 'rgba(10,14,38,.72)';
        rr(ctx, x + 9, y + 9, CELL - 18, CELL - 18, 16); ctx.fill();
        ctx.strokeStyle = 'rgba(140,160,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
        if (g.cursor === i && !s.over && s.turn === 'X' && s.board[i] === null) {
          ctx.strokeStyle = 'rgba(255,226,122,.85)'; ctx.lineWidth = 3;
          rr(ctx, x + 11, y + 11, CELL - 22, CELL - 22, 14); ctx.stroke();
        }
        if (line && line.includes(i)) {
          ctx.fillStyle = 'rgba(125,255,178,.16)';
          rr(ctx, x + 12, y + 12, CELL - 24, CELL - 24, 14); ctx.fill();
        }
        const cell = s.board[i];
        if (cell) drawMark(cell, x + CELL / 2, y + CELL / 2, g.pop[i] ?? 0);
      }
    } else {
      const s = g.s as TicTacToeState;
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = s.winner === 'X' ? '#7dffb2' : s.winner === 'O' ? '#ff8aa8' : '#ffd166';
      ctx.shadowColor = 'rgba(255,200,90,.5)'; ctx.shadowBlur = 20;
      ctx.fillText(s.winner === 'X' ? '🏆 YOU WIN!' : s.winner === 'O' ? 'CPU WINS!' : 'DRAW!', W / 2, 220); ctx.shadowBlur = 0;
      ctx.font = '800 28px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Score: ${fmt(g.score)}  ·  Win streak: ${g.streak}`, W / 2, 300);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${fmt(g.best)}`, W / 2, 356);
      drawButton(ctx, againBtn, 'Play again', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    drawButton(ctx, settingsBtn, '⚙️', {});
    ctx.restore();
    if (settingsOpen) drawSettingsPanel();
    parts.update(dt); parts.draw(ctx);
  });

  st.canvas.addEventListener('pointerdown', (ev) => {
    const rect = st.canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (W / rect.width);
    const y = (ev.clientY - rect.top) * (H / rect.height);
    if (settingsOpen) {
      if (inRect(sndBtn, x, y)) { settings.sound = !settings.sound; saveSettings(); }
      else if (inRect(motBtn, x, y)) { settings.motion = !settings.motion; saveSettings(); }
      else if (inRect(parBtn, x, y)) { settings.particles = !settings.particles; saveSettings(); }
      else if (inRect(hapBtn, x, y)) { settings.haptic = !settings.haptic; saveSettings(); if (settings.haptic) vibrate(20); }
      else if (inRect(closeBtn, x, y)) settingsOpen = false;
      return;
    }
    if (inRect(settingsBtn, x, y)) { settingsOpen = true; return; }
    if (g.phase === 'help') { if (inRect(closeBtn, x, y)) closeHelp(); return; }
    if (g.phase === 'menu') {
      LEVELS.forEach((lv, i) => { if (inRect(lvBtns[i], x, y)) { g.level = lv.id; sfx.unlock(); if (settings.sound) sfx.tone(480, 0.05, 'triangle', 0.1); } });
      if (inRect(startBtn, x, y)) start();
      else if (inRect(helpBtn, x, y)) { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
      return;
    }
    for (let i = 0; i < 9; i++) {
      const r = Math.floor(i / 3), c = i % 3;
      const bx = OX + c * CELL, by = OY + r * CELL;
      if (x >= bx && x <= bx + CELL && y >= by && y <= by + CELL) { g.cursor = i; place(i); return; }
    }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}