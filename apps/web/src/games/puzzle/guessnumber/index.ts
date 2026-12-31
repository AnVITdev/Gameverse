// Guess the Number — find numbers 1–100 in 8 turns, on-screen numeric keypad for touch + real keys.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, guess, GuessNumberState } from './logic';

const W = 1280, H = 720;

const SETTINGS_KEY = 'guessnumber:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('guessnumber:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('guessnumber');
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
    best: store.get<number>('guessnumber:best', 0),
    newBest: false,
    input: '',
    history: [] as { n: number; hint: 'higher' | 'lower' | 'correct' }[],
    flash: 0,
    shake: 0,
    seenHelp: store.get<boolean>('guessnumber:seenHelp', false),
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
  // keypad 3x4
  const KEY_W = 108, KEY_H = 70, KEY_GAP = 12;
  const padX = W / 2 - (3 * KEY_W + 2 * KEY_GAP) / 2;
  const padY = 360;
  const keys: { label: string; rect: Rect; act: string }[] = [];
  const layout = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];
  layout.forEach((label, i) => {
    const r = Math.floor(i / 3), c = i % 3;
    keys.push({ label, rect: { x: padX + c * (KEY_W + KEY_GAP), y: padY + r * (KEY_H + KEY_GAP), w: KEY_W, h: KEY_H }, act: label });
  });

  let settingsOpen = false;

  function start() {
    g.s = newState((Date.now() & 0x7fffffff) + 1);
    g.input = '';
    g.history = [];
    g.newBest = false;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('guessnumber:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    const s = g.s as GuessNumberState;
    const sc = s.won ? Math.max(10, (s.maxAttempts - s.attempts + 1) * 20) : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('guessnumber:best', sc); }
    recordScore('guessnumber', sc);
    g.phase = 'over';
    if (s.won) {
      if (settings.sound) sfx.tone(660, 0.14, 'triangle', 0.22, 990);
      if (settings.particles) parts.burst(W / 2, 300, 40, { colors: ['#ffe27a', '#7dffb2', '#4de2ff'], speed: 300, life: 0.9, grav: 300, size: 6 });
      if (settings.haptic) vibrate(50);
    } else {
      if (settings.sound) sfx.tone(200, 0.22, 'sawtooth', 0.16, 110);
      if (settings.haptic) vibrate(20);
    }
  }
  function submit() {
    if (g.phase !== 'play') return;
    const s = g.s as GuessNumberState;
    if (s.over) return;
    const n = parseInt(g.input, 10);
    if (!g.input || Number.isNaN(n) || n < 1 || n > 100) { g.shake = 0.25; if (settings.sound) sfx.tone(180, 0.1, 'square', 0.1); if (settings.haptic) vibrate(10); return; }
    const h = guess(s, n);
    g.history.push({ n, hint: h });
    g.input = '';
    if (h === 'correct') { if (settings.sound) sfx.tone(700, 0.12, 'triangle', 0.2, 1000); finish(); return; }
    g.flash = 0.3;
    if (settings.sound) sfx.tone(h === 'higher' ? 420 : 320, 0.07, 'square', 0.12);
    if (settings.haptic) vibrate(10);
    if (s.over) finish();
  }
  function press(label: string) {
    if (g.phase !== 'play') return;
    const s = g.s as GuessNumberState;
    if (s.over) return;
    if (label === '⌫') { g.input = g.input.slice(0, -1); if (settings.sound) sfx.tone(300, 0.04, 'square', 0.08); if (settings.haptic) vibrate(5); return; }
    if (label === '✓') { submit(); return; }
    if (g.input.length < 3) { g.input += label; if (settings.sound) sfx.tone(480 + Number(label) * 20, 0.05, 'triangle', 0.1); if (settings.haptic) vibrate(5); }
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
    if (e.key >= '0' && e.key <= '9') press(e.key);
    else if (e.key === 'Backspace') { e.preventDefault(); press('⌫'); }
    else if (e.key === 'Enter') { e.preventDefault(); press('✓'); }
    else if (e.key.toLowerCase() === 'h') { g.phase = 'help'; }
    else if (e.key === 'Escape') g.phase = 'menu';
  };
  window.addEventListener('keydown', onKey);

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'The computer picks a secret number from 1 to 100. You have 8 tries to guess it.',
      'Each guess gives a Higher ↑ or Lower ↓ hint.',
      '',
      'Controls:',
      '• Keyboard: type 0-9, Backspace deletes, Enter submits, H help, Esc menu.',
      '• Touch/mouse: tap the on-screen number pad.',
      '',
      'Tip: use binary search to guess faster.',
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
    g.shake = Math.max(0, g.shake - dt);
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 16 * g.shake : 0;
    ctx.save();
    ctx.translate(sx, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c1230'); bg.addColorStop(1, '#1b2450');
    ctx.fillStyle = bg; ctx.fillRect(-20, 0, W + 40, H);
    const glow = ctx.createRadialGradient(W / 2, 240, 30, W / 2, 300, 520);
    glow.addColorStop(0, g.flash > 0 ? 'rgba(255,210,100,.2)' : 'rgba(80,130,255,.2)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('GUESS THE NUMBER', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('The computer picks a secret number from 1 to 100. You have 8 tries to guess it.', W / 2, 242);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('Each guess gives a Higher ↑ or Lower ↓ hint · number pad or keyboard', W / 2, 292);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 360);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as GuessNumberState;
      ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Turn ${Math.min(s.attempts + 1, s.maxAttempts)}/${s.maxAttempts}`, W / 2, 68);
      ctx.fillStyle = 'rgba(10,14,38,.78)';
      rr(ctx, W / 2 - 130, 96, 260, 92, 22); ctx.fill();
      ctx.strokeStyle = g.flash > 0 ? 'rgba(255,226,122,.9)' : 'rgba(140,160,255,.5)';
      ctx.lineWidth = 3; ctx.stroke();
      ctx.font = '900 54px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = g.input ? '#ffe27a' : '#5667a8';
      ctx.textBaseline = 'middle'; ctx.fillText(g.input || '?', W / 2, 144); ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = '700 19px "Be Vietnam Pro", system-ui, sans-serif';
      const shown = g.history.slice(-8);
      shown.forEach((h, i) => {
        ctx.fillStyle = h.hint === 'higher' ? '#7fd6ff' : h.hint === 'lower' ? '#ff9fb0' : '#7dffb2';
        ctx.fillText(`${h.n}  ${h.hint === 'higher' ? '↑ Higher' : h.hint === 'lower' ? '↓ Lower' : '✓ Correct'}`, 850, 122 + i * 34);
      });
      if (s.hint) {
        ctx.textAlign = 'center';
        ctx.font = '900 24px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = s.hint === 'higher' ? '#7fd6ff' : s.hint === 'lower' ? '#ff9fb0' : '#7dffb2';
        ctx.fillText(s.hint === 'higher' ? 'Hint: secret number is HIGHER ↑' : s.hint === 'lower' ? 'Hint: secret number is LOWER ↓' : 'Correct!', W / 2, 236);
      }
      if (!s.over) {
        for (const k of keys) {
          const isAct = k.act === '✓';
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,.35)';
          rr(ctx, k.rect.x + 3, k.rect.y + 6, k.rect.w, k.rect.h, 14); ctx.fill();
          ctx.fillStyle = isAct ? '#2a7a55' : k.act === '⌫' ? '#5a2c3c' : '#2b3978';
          rr(ctx, k.rect.x, k.rect.y, k.rect.w, k.rect.h, 14); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(k.label, k.rect.x + k.rect.w / 2, k.rect.y + k.rect.h / 2 + 2);
          ctx.restore();
        }
        ctx.textBaseline = 'alphabetic';
      } else {
        ctx.font = '900 40px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
        ctx.fillText('Out of tries!', W / 2, 420);
        ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
        ctx.fillText(`The secret number is ${s.target}`, W / 2, 466);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else {
      const s = g.s as GuessNumberState;
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText(s.won ? '🏆 CORRECT!' : 'OUT OF TRIES', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(s.won ? `Guessed in ${s.target} sau ${s.attempts} tries` : `The secret number is ${s.target}`, W / 2, 260);
      ctx.fillText(s.won ? `Score: ${fmt(Math.max(10, (s.maxAttempts - s.attempts + 1) * 20))}` : 'Score: 0', W / 2, 312);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${fmt(g.best)}`, W / 2, 364);
      drawButton(ctx, againBtn, 'Play again', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    drawButton(ctx, settingsBtn, '⚙️', {});
    ctx.restore();
    if (settingsOpen) drawSettingsPanel();
    parts.update(dt); parts.draw(ctx);
  });

  // ensure help overlay drawn even if phase help not in menu/play/over? We call drawHelp in branch above? Need add branch.
  // Actually phase 'help' not handled in if-chain; add handling by treating help overlay separately:
  // We'll patch: in render, if g.phase==='help' draw help overlay on top.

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
    if (g.phase === 'menu') { if (inRect(startBtn, x, y)) start(); else if (inRect(helpBtn, x, y)) { g.phase = 'help'; } return; }
    if (g.phase === 'over') { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; return; }
    const s = g.s as GuessNumberState;
    if (s.over) { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; return; }
    for (const k of keys) if (inRect(k.rect, x, y)) { press(k.act); return; }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}