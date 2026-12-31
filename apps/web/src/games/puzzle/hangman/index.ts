// Guess the Word — hang around waiting for the word, on-screen A–Z keyboard for touch + real keys.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, guessLetter, display, HangmanState } from './logic';

const W = 1280, H = 720;
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const SETTINGS_KEY = 'hangman:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('hangman:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('hangman');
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
    best: store.get<number>('hangman:best', 0),
    newBest: false,
    flash: 0,
    shake: 0,
    wrong: '',
    seenHelp: store.get<boolean>('hangman:seenHelp', false),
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
  const KW = 62, KH = 48, KG = 8, COLS = 13;
  const kx0 = (W - (COLS * KW + (COLS - 1) * KG)) / 2;
  const ky0 = 470;
  const keyRects: { letter: string; rect: Rect }[] = ALPHA.map((letter, i) => {
    const r = Math.floor(i / COLS), c = i % COLS;
    return { letter, rect: { x: kx0 + c * (KW + KG), y: ky0 + r * (KH + KG), w: KW, h: KH } };
  });

  let settingsOpen = false;

  function start() {
    g.s = newState(Math.floor(Math.random() * 8));
    g.newBest = false;
    g.wrong = '';
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('hangman:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    const s = g.s as HangmanState;
    const sc = s.won ? (s.lives + 1) * 20 + 50 : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('hangman:best', sc); }
    recordScore('hangman', sc);
    g.phase = 'over';
    if (s.won) {
      if (settings.sound) sfx.tone(660, 0.14, 'triangle', 0.22, 990);
      if (settings.particles) parts.burst(W / 2, 300, 36, { colors: ['#ffe27a', '#7dffb2', '#4de2ff'], speed: 290, life: 0.8, grav: 320, size: 6 });
      if (settings.haptic) vibrate(50);
    } else {
      if (settings.sound) sfx.tone(190, 0.24, 'sawtooth', 0.16, 100);
      if (settings.haptic) vibrate(20);
    }
  }
  function pick(letter: string) {
    if (g.phase !== 'play') return;
    const s = g.s as HangmanState;
    if (s.over || s.guessed.has(letter)) return;
    const ok = guessLetter(s, letter);
    if (ok) {
      if (settings.sound) sfx.tone(520, 0.08, 'triangle', 0.14, 680);
      if (settings.particles) parts.burst(W / 2, 210, 8, { colors: ['#7dffb2', '#4de2ff'], speed: 140, life: 0.45, size: 4 });
      if (settings.haptic) vibrate(8);
    } else {
      if (settings.sound) sfx.tone(180, 0.12, 'sawtooth', 0.14, 120);
      if (settings.motion) g.shake = 0.32;
      g.wrong += letter;
      if (settings.haptic) vibrate(15);
    }
    g.flash = 0.25;
    if (s.over) finish();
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
    if (/^[a-zA-Z]$/.test(e.key)) pick(e.key.toUpperCase());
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
      'Guess the 6-letter English word. Each wrong guess costs 1 life (6 lives).',
      'Guess the whole word before you run out of lives to win.',
      '',
      'Controls:',
      '• Keyboard: type letters A-Z, H = help, Esc = menu.',
      '• Touch/mouse: tap letters on the keyboard.',
      '',
      'Correct letters show in the word; wrong ones go to the wrong list.',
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
    bg.addColorStop(0, '#0d1228'); bg.addColorStop(1, '#1e2048');
    ctx.fillStyle = bg; ctx.fillRect(-20, 0, W + 40, H);
    const glow = ctx.createRadialGradient(W / 2, 280, 30, W / 2, 340, 520);
    glow.addColorStop(0, g.flash > 0 ? 'rgba(255,210,100,.16)' : 'rgba(90,110,255,.2)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('HANGMAN', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('Guess the 6-letter English word. Each wrong guess costs 1 life (6 lives).', W / 2, 242);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('Tap letters on the keyboard or type · guess the word before you run out of lives', W / 2, 292);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 360);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as HangmanState;
      const dead = s.maxLives - s.lives;
      const gx = 190, gy = 150;
      ctx.strokeStyle = '#c9a35a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gx, gy + 240); ctx.lineTo(gx + 150, gy + 240); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + 60, gy + 240); ctx.lineTo(gx + 60, gy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + 60, gy); ctx.lineTo(gx + 150, gy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + 150, gy); ctx.lineTo(gx + 150, gy + 34); ctx.stroke();
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 7;
      if (dead >= 1) { ctx.beginPath(); ctx.arc(gx + 150, gy + 64, 30, 0, Math.PI * 2); ctx.stroke(); }
      if (dead >= 2) { ctx.beginPath(); ctx.moveTo(gx + 150, gy + 94); ctx.lineTo(gx + 150, gy + 162); ctx.stroke(); }
      if (dead >= 3) { ctx.beginPath(); ctx.moveTo(gx + 150, gy + 112); ctx.lineTo(gx + 116, gy + 142); ctx.stroke(); }
      if (dead >= 4) { ctx.beginPath(); ctx.moveTo(gx + 150, gy + 112); ctx.lineTo(gx + 184, gy + 142); ctx.stroke(); }
      if (dead >= 5) { ctx.beginPath(); ctx.moveTo(gx + 150, gy + 162); ctx.lineTo(gx + 120, gy + 204); ctx.stroke(); }
      if (dead >= 6) { ctx.beginPath(); ctx.moveTo(gx + 150, gy + 162); ctx.lineTo(gx + 180, gy + 204); ctx.stroke(); }

      ctx.font = '900 26px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#ff9fb0';
      ctx.fillText('❤'.repeat(s.lives) + '♡'.repeat(s.maxLives - s.lives), W / 2 + 120, 110);
      const chars = s.word.split('');
      const spacing = 62;
      const wx0 = W / 2 + 120 - ((chars.length - 1) * spacing) / 2;
      chars.forEach((c, i) => {
        const known = s.guessed.has(c);
        ctx.font = '900 48px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = known ? '#7dffb2' : '#3a4788';
        ctx.fillText(known ? c : '_', wx0 + i * spacing, 230);
        ctx.fillStyle = 'rgba(160,180,255,.5)';
        ctx.fillRect(wx0 + i * spacing - 22, 252, 44, 4);
      });
      ctx.font = '700 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#9fb4ff';
      ctx.fillText(g.wrong ? `Sai: ${g.wrong.split('').join(' ')}` : 'Pick a letter', W / 2 + 120, 300);
      for (const kr of keyRects) {
        const used = s.guessed.has(kr.letter);
        const good = used && s.word.includes(kr.letter);
        ctx.fillStyle = !used ? '#2b3978' : good ? '#1e8a5c' : '#5a2536';
        rr(ctx, kr.rect.x, kr.rect.y, kr.rect.w, kr.rect.h, 11);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = used ? 'rgba(255,255,255,.55)' : '#fff';
        ctx.font = '900 24px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(kr.letter, kr.rect.x + kr.rect.w / 2, kr.rect.y + kr.rect.h / 2 + 1);
      }
      ctx.textBaseline = 'alphabetic';
      if (s.over) {
        ctx.font = '900 40px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = s.won ? '#7dffb2' : '#ff9fb0';
        ctx.fillText(s.won ? '🏆 CORRECT!' : `The word is: ${s.word}`, W / 2, 390);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else {
      const s = g.s as HangmanState;
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = g.s.won ? '#7dffb2' : '#ff9fb0';
      ctx.shadowColor = 'rgba(255,200,90,.5)'; ctx.shadowBlur = 20;
      ctx.fillText(g.s.won ? '🏆 YOU WIN!' : 'OUT OF LIVES', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Word: ${s.word}`, W / 2, 260);
      ctx.fillText(`Score: ${fmt(s.won ? (s.lives + 1) * 20 + 50 : 0)}`, W / 2, 312);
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
    const s = g.s as HangmanState;
    if (s.over) { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; return; }
    for (const kr of keyRects) if (inRect(kr.rect, x, y)) { pick(kr.letter); return; }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}