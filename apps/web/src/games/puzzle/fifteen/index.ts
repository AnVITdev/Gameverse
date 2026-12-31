// Puzzle 15 — 4x4 sliding puzzle, 2.5D wooden table, arrow keys + touch, timer and score.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, move, FifteenState } from './logic';

const W = 1280, H = 720;
const SIZE = 4, CELL = 116, GAP = 10, BOARD = SIZE * CELL + (SIZE - 1) * GAP;
const OX = (W - BOARD) / 2, OY = 150;

const SETTINGS_KEY = 'fifteen:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('fifteen:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('fifteen');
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
    s: newState(1),
    best: store.get<number>('fifteen:best', 0),
    newBest: false,
    elapsed: 0,
    score: 0,
    pop: 0,
    popIdx: -1,
    flash: 0,
    seenHelp: store.get<boolean>('fifteen:seenHelp', false),
    shake: 0,
  };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const againBtn: Rect = { x: W / 2 - 240, y: 512, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 220, h: 58 };
  const settingsBtn: Rect = { x: W - 170, y: 18, w: 150, h: 40 };
  const sndBtn: Rect = { x: W / 2 - 260, y: 280, w: 220, h: 48 };
  const motBtn: Rect = { x: W / 2 + 40, y: 280, w: 220, h: 48 };
  const parBtn: Rect = { x: W / 2 - 260, y: 340, w: 220, h: 48 };
  const hapBtn: Rect = { x: W / 2 + 40, y: 340, w: 220, h: 48 };
  const closeBtn: Rect = { x: W / 2 - 90, y: 420, w: 180, h: 48 };

  let settingsOpen = false;

  function start() {
    g.s = newState((Date.now() & 0x7fffffff) + 1);
    g.newBest = false;
    g.elapsed = 0;
    g.score = 0;
    g.pop = 0;
    g.popIdx = -1;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
    if (g.phase === 'play') sfx.tone(420, 0.09, 'triangle', 0.16, 620);
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('fifteen:seenHelp', true);
    g.phase = 'play';
    sfx.tone(420, 0.09, 'triangle', 0.16, 620);
  }
  function finish() {
    const timeBonus = Math.max(0, 600 - Math.floor(g.elapsed) * 2);
    g.score = Math.max(0, 1400 - g.s.moves * 6 + timeBonus);
    g.newBest = g.score > g.best;
    if (g.newBest) { g.best = g.score; store.set('fifteen:best', g.score); }
    recordScore('fifteen', g.score);
    g.phase = 'over';
    if (settings.sound) sfx.tone(660, 0.14, 'triangle', 0.22, 990);
    if (settings.particles) parts.burst(W / 2, 330, 46, { colors: ['#ffe27a', '#4de2ff', '#7dffb2', '#ff8ad8'], speed: 320, life: 0.9, grav: 360, size: 6 });
    if (settings.haptic) vibrate(50);
  }
  function tryMove(i: number) {
    if (g.s.solved) return;
    if (move(g.s, i)) {
      g.popIdx = i;
      g.pop = 1;
      g.flash = 0.25;
      if (settings.sound) sfx.tone(480 + (g.s.board[i] ?? 0) * 14, 0.055, 'triangle', 0.1);
      const r = Math.floor(i / SIZE), c = i % SIZE;
      if (settings.particles) parts.burst(OX + c * (CELL + GAP) + CELL / 2, OY + r * (CELL + GAP) + CELL / 2, 4, { colors: ['#9fb4ff'], speed: 70, life: 0.3, size: 2 });
      if (settings.haptic) vibrate(6);
      if (g.s.solved) finish();
    } else {
      if (settings.haptic) vibrate(4);
    }
  }
  function moveDir(dr: number, dc: number) {
    const blank = g.s.board.indexOf(0);
    const br = Math.floor(blank / SIZE) + dr, bc = (blank % SIZE) + dc;
    if (br < 0 || br >= SIZE || bc < 0 || bc >= SIZE) return;
    tryMove(br * SIZE + bc);
  }
  const onKey = (e: KeyboardEvent) => {
    if (settingsOpen) { if (e.key === 'Escape') settingsOpen = false; return; }
    if (g.phase === 'help') { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); closeHelp(); } return; }
    if (g.phase === 'menu') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); }
      else if (e.key.toLowerCase() === 'h') { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); }
      else if (e.key === 'Escape') { e.preventDefault(); g.phase = 'menu'; }
      return;
    }
    if (g.phase !== 'play') return;
    if (e.key === 'ArrowUp') { e.preventDefault(); moveDir(1, 0); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); moveDir(-1, 0); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); moveDir(0, 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); moveDir(0, -1); }
    else if (e.key.toLowerCase() === 'h') { g.phase = 'help'; }
    else if (e.key === 'Escape') g.phase = 'menu';
  };
  window.addEventListener('keydown', onKey);

  function drawTile(v: number, x: number, y: number, idx: number) {
    const isPop = g.popIdx === idx && g.pop > 0;
    const lift = isPop ? 6 * g.pop : 0;
    const t = v / 15;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    rr(ctx, x + 5, y + 10, CELL, CELL, 16); ctx.fill();
    ctx.fillStyle = '#1f2f72';
    rr(ctx, x, y + 6 - lift, CELL, CELL, 16); ctx.fill();
    const grd = ctx.createLinearGradient(x, y - lift, x, y + CELL - lift);
    grd.addColorStop(0, `hsl(${222 - t * 34}, 78%, ${64 - t * 6}%)`);
    grd.addColorStop(1, `hsl(${238 - t * 20}, 74%, ${42 - t * 4}%)`);
    ctx.fillStyle = grd;
    rr(ctx, x, y - lift, CELL, CELL - 6, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    rr(ctx, x + 10, y + 8 - lift, CELL - 20, 26, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 42px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6;
    ctx.fillText(String(v), x + CELL / 2, y + CELL / 2 - 4 - lift);
    ctx.restore();
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'Arrange tiles 1 → 15 in order, with the blank at the end.',
      'Only slide a tile next to the blank.',
      '',
      'Controls:',
      '• Keyboard: ↑↓←→ slide tile, H = help, Esc = menu.',
      '• Touch/mouse: tap a tile next to the blank.',
      '',
      'Score = 1400 − moves×6 + time bonus.',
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
    if (g.phase === 'play' && !g.s.solved) g.elapsed += dt;
    g.pop = Math.max(0, g.pop - dt * 5);
    g.flash = Math.max(0, g.flash - dt);
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 10 * g.shake : 0;
    g.shake = Math.max(0, g.shake - dt * 4);
    ctx.save();
    ctx.translate(sx, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1020'); bg.addColorStop(1, '#1a2340');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2 + Math.sin(t * 0.4) * 120, 320, 40, W / 2, 360, 520);
    glow.addColorStop(0, g.s.solved ? 'rgba(125,255,178,.20)' : 'rgba(90,110,255,.22)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('15 PUZZLE', W / 2, 190); ctx.shadowBlur = 0;
      ctx.font = '700 24px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('Arrange tiles 1 → 15 in order, with the blank at the end.', W / 2, 245);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 20px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('🖱 Tap a tile next to the blank  ·  ⌨ Arrow keys to slide  ·  Fewer moves and faster time score higher', W / 2, 290);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 360);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as FifteenState;
      ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Moves: ${s.moves}`, W / 2 - 190, 92);
      ctx.fillText(`⏱ ${Math.floor(g.elapsed)}s`, W / 2 + 190, 92);
      ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText('Put the tiles in order 1 → 15', W / 2, 124);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      rr(ctx, OX - 18, OY - 6, BOARD + 36, BOARD + 44, 26); ctx.fill();
      ctx.fillStyle = '#1a2350';
      rr(ctx, OX - 18, OY - 18, BOARD + 36, BOARD + 36, 26); ctx.fill();
      const slab = ctx.createLinearGradient(OX, OY - 18, OX, OY + BOARD + 18);
      slab.addColorStop(0, '#33408c'); slab.addColorStop(1, '#151d48');
      ctx.fillStyle = slab;
      rr(ctx, OX - 18, OY - 18, BOARD + 36, BOARD + 20, 26); ctx.fill();
      ctx.strokeStyle = g.flash > 0 ? 'rgba(255,226,122,.8)' : 'rgba(140,160,255,.35)';
      ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const x = OX + c * (CELL + GAP), y = OY + r * (CELL + GAP);
          const v = s.board[r * SIZE + c];
          if (v === 0) {
            ctx.fillStyle = 'rgba(6,10,30,.6)';
            rr(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 16); ctx.fill();
            continue;
          }
          drawTile(v, x, y, r * SIZE + c);
        }
      }
    } else {
      ctx.font = '900 54px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText('COMPLETE!', W / 2, 190); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Score: ${fmt(g.score)}  ·  ${g.s.moves} moves  ·  ${Math.floor(g.elapsed)}s`, W / 2, 262);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${fmt(g.best)}`, W / 2, 320);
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
      if (inRect(startBtn, x, y)) start();
      else if (inRect(helpBtn, x, y)) { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; return; }
    for (let i = 0; i < SIZE * SIZE; i++) {
      const r = Math.floor(i / SIZE), c = i % SIZE;
      const bx = OX + c * (CELL + GAP), by = OY + r * (CELL + GAP);
      if (x >= bx && x <= bx + CELL && y >= by && y <= by + CELL) { tryMove(i); return; }
    }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}