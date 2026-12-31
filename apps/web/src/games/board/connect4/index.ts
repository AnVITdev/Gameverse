import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt, clamp, TAU } from '../../../engine/core';
import { newState, drop, Connect4State, ROWS, COLS } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';

const W = 1280, H = 720;
const CELL = 80;
const OX = (W - COLS * CELL) / 2;
const OY = 120;

const SETTINGS_KEY = 'connect4:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('connect4:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('connect4');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.3, thr: 0.62, chroma: 0.1, scan: 0.02, grain: 0.04, vig: 0.17, sat: 1.08, con: 1.02 });
  const parts = new Particles();
  const cam = new Camera25D(W, H);
  const spec = ANIME_PRESETS.find((p) => p.id === 'gta-civilian')!;

  const settings = loadSettings();
  function saveSettings() { store.set(SETTINGS_KEY, settings); }

  type Phase = 'menu' | 'play' | 'over' | 'help';
  const g = { phase: 'menu' as Phase, s: newState(), best: store.get<number>('connect4:best', 0), newBest: false, hoverCol: -1, seenHelp: store.get<boolean>('connect4:seenHelp', false), shake: 0 };

  const startBtn: Rect = { x: W / 2 - 170, y: 560, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 630, w: 180, h: 44 };
  const againBtn: Rect = { x: W / 2 - 140, y: 600, w: 130, h: 52 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 600, w: 130, h: 52 };
  const settingsBtn: Rect = { x: W - 170, y: 18, w: 150, h: 40 };
  const sndBtn: Rect = { x: W / 2 - 260, y: 280, w: 220, h: 48 };
  const motBtn: Rect = { x: W / 2 + 40, y: 280, w: 220, h: 48 };
  const parBtn: Rect = { x: W / 2 - 260, y: 340, w: 220, h: 48 };
  const hapBtn: Rect = { x: W / 2 + 40, y: 340, w: 220, h: 48 };
  const closeBtn: Rect = { x: W / 2 - 90, y: 420, w: 180, h: 48 };

  let settingsOpen = false;

  function start() {
    g.s = newState();
    g.newBest = false;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
    if (g.phase === 'play') sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('connect4:seenHelp', true);
    g.phase = 'play';
    sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function finish() {
    g.phase = 'over';
    const sc = g.s.winner === 1 ? 100 : g.s.winner === 0 ? 50 : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('connect4:best', sc); }
    recordScore('connect4', sc);
    if (settings.sound) sfx.tone(g.s.winner === 1 ? 880 : 220, 0.16, 'triangle', 0.2);
    if (settings.haptic) vibrate(g.s.winner === 1 ? 40 : 15);
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'Drop a piece into a column. 4 same-color pieces in a row (horizontal/vertical/diagonal) win.',
      'You are Red (first), the AI is Yellow.',
      '',
      'Controls:',
      '• Keyboard: ←/→ pick a column, Enter/Space drop, H help, Esc menu.',
      '• Touch/mouse: tap a column to drop.',
      '',
      'Draw if the board fills up.',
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
    cam.update(dt);
    ctx.save();
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, W, H);
    drawAnimeChar(ctx, spec, 200, 620, 150, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, spec, 1080, 620, 150, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff';
    ctx.font = '900 22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('You (Red ●)', 200, 700);
    ctx.fillText('CPU (Yellow ■)', 1080, 700);

    ctx.fillStyle = '#1f3b8f';
    rr(ctx, OX - 12, OY - 12, COLS * CELL + 24, ROWS * CELL + 24, 18);
    ctx.fill();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const v = g.s.board[r][c];
      ctx.fillStyle = v === 1 ? '#ff4d6d' : v === 2 ? '#ffd166' : '#0a1230';
      ctx.beginPath();
      ctx.arc(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, CELL * 0.4, 0, TAU);
      ctx.fill();
      if (v === 1) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('●', OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2); ctx.textBaseline = 'alphabetic'; }
      if (v === 2) { ctx.fillStyle = 'rgba(40,30,0,.5)'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('■', OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2); ctx.textBaseline = 'alphabetic'; }
    }

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      glowText(ctx, 'CONNECT 4', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.font = '600 20px system-ui'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`Best: ${g.best}`, W / 2, 240);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else {
      ctx.font = '900 28px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(g.s.turn === 1 ? 'Your turn (Red)' : 'AI turn (Yellow)', W / 2, 80);
      if (g.s.over) {
        glowText(ctx, g.s.winner === 1 ? 'WINS!' : g.s.winner === 2 ? 'CPU WINS!' : 'DRAW!', W / 2, 80, { size: 40, color: '#ffe27a' });
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    }

    drawButton(ctx, settingsBtn, '⚙️', {});
    ctx.restore();
    if (settingsOpen) drawSettingsPanel();
    parts.update(dt); parts.draw(ctx);
  });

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
    if (g.phase !== 'play' || g.s.over) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); g.hoverCol = Math.max(0, (g.hoverCol < 0 ? 0 : g.hoverCol) - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); g.hoverCol = Math.min(COLS - 1, (g.hoverCol < 0 ? 0 : g.hoverCol) + 1); }
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (g.hoverCol < 0) g.hoverCol = 0;
      if (drop(g.s, g.hoverCol)) {
        if (settings.sound) sfx.tone(520, 0.07, 'square', 0.1);
        if (settings.haptic) vibrate(8);
        if (!g.s.over && g.s.turn === 2) {
          // mover: try the columns one by one to always find a valid move
          const order = Array.from({ length: COLS }, (_, i) => i).sort(() => Math.random() - 0.5);
          let moved = false;
          for (const mc of order) {
            if (drop(g.s, mc)) { if (settings.sound) sfx.tone(320, 0.07, 'square', 0.08); moved = true; break; }
          }
          if (!moved) { /* The board is full, there are no more moves */ }
        }
        if (g.s.over) finish();
      }
    } else if (e.key.toLowerCase() === 'h') { g.phase = 'help'; }
    else if (e.key === 'Escape') g.phase = 'menu';
  };
  window.addEventListener('keydown', onKey);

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
    if (g.phase === 'over') {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
      return;
    }
    if (g.phase !== 'play' || g.s.over) return;
    const col = Math.floor((x - OX) / CELL);
    if (col < 0 || col >= COLS) return;
    g.hoverCol = col;
    if (drop(g.s, col)) {
      if (settings.sound) sfx.tone(520, 0.07, 'square', 0.1);
      if (settings.haptic) vibrate(8);
      if (!g.s.over && g.s.turn === 2) {
        let tries = 0;
        while (tries < 20) {
          const mc = Math.floor(Math.random() * COLS);
          if (drop(g.s, mc)) { if (settings.sound) sfx.tone(320, 0.07, 'square', 0.08); break; }
          tries++;
        }
      }
      if (g.s.over) finish();
    }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); fx.dispose(); st.destroy(); };
}