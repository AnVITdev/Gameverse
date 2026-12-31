// Guess the Code — Mastermind 4 positions × 6 colors in 10 turns, 2.5D color pin, keys 1–6 + arrow or tap.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, guessCode, MastermindState } from './logic';

const W = 1280, H = 720;
const COLORS = ['#ff4d6d', '#ffb347', '#ffe27a', '#4ddc97', '#4de2ff', '#b06aff'];
const NAMES = ['Red', 'Cam', 'Gold', 'Green', 'Lam', 'Purple'];

const SETTINGS_KEY = 'mastermind:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('mastermind:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('mastermind');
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
    best: store.get<number>('mastermind:best', 0),
    newBest: false,
    guess: [0, 1, 2, 3] as number[],
    sel: 0,
    flash: 0,
    shake: 0,
    seenHelp: store.get<boolean>('mastermind:seenHelp', false),
  };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const slotRects: Rect[] = [0, 1, 2, 3].map((i) => ({ x: W / 2 - 250 + i * 130, y: 350, w: 102, h: 102 }));
  const swatchRects: Rect[] = COLORS.map((_, i) => ({ x: W / 2 - 252 + i * 86, y: 520, w: 66, h: 66 }));
  const submitBtn: Rect = { x: W / 2 - 130, y: 610, w: 260, h: 62 };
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
    g.guess = [0, 1, 2, 3];
    g.sel = 0;
    g.newBest = false;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('mastermind:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    const s = g.s as MastermindState;
    const sc = s.won ? (s.maxAttempts - s.attempts + 1) * 30 : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('mastermind:best', sc); }
    recordScore('mastermind', sc);
    g.phase = 'over';
    if (s.won) {
      if (settings.sound) sfx.tone(660, 0.14, 'triangle', 0.22, 990);
      if (settings.particles) parts.burst(W / 2, 300, 40, { colors: ['#ffe27a', '#7dffb2', '#4de2ff'], speed: 300, life: 0.9, grav: 300, size: 6 });
      if (settings.haptic) vibrate(50);
    } else {
      if (settings.sound) sfx.tone(190, 0.24, 'sawtooth', 0.16, 100);
      if (settings.haptic) vibrate(20);
    }
  }
  function submit() {
    if (g.phase !== 'play') return;
    const s = g.s as MastermindState;
    if (s.over) return;
    const fb = guessCode(s, g.guess);
    if (fb.bulls === 0 && fb.cows === 0) { if (settings.motion) g.shake = 0.22; }
    g.flash = 0.3;
    if (settings.sound) sfx.tone(fb.bulls > 0 ? 600 : 320, 0.08, 'triangle', 0.14);
    if (settings.haptic) vibrate(fb.bulls > 0 ? 12 : 6);
    if (s.over) finish();
  }
  function setColor(i: number) {
    if (g.phase !== 'play') return;
    const s = g.s as MastermindState;
    if (s.over) return;
    g.guess[g.sel] = i;
    if (settings.sound) sfx.tone(420 + i * 40, 0.05, 'triangle', 0.1);
    if (settings.haptic) vibrate(5);
    g.sel = (g.sel + 1) % 4;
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
    if (e.key >= '1' && e.key <= '6') setColor(Number(e.key) - 1);
    else if (e.key === 'ArrowLeft') { e.preventDefault(); g.sel = (g.sel + 3) % 4; if (settings.sound) sfx.tone(380, 0.04, 'triangle', 0.08); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); g.sel = (g.sel + 1) % 4; if (settings.sound) sfx.tone(380, 0.04, 'triangle', 0.08); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); submit(); }
    else if (e.key.toLowerCase() === 'h') { g.phase = 'help'; }
    else if (e.key === 'Escape') g.phase = 'menu';
  };
  window.addEventListener('keydown', onKey);

  function drawPeg(cx: number, cy: number, r: number, color: string, highlight = false) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.arc(cx + 3, cy + 6, r, 0, Math.PI * 2); ctx.fill();
    if (highlight) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 18; }
    const grd = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.28, color);
    grd.addColorStop(1, '#121633');
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = grd;
    ctx.globalAlpha = 0.72;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = highlight ? '#fff' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = highlight ? 3 : 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'Find the secret 4-color code in 10 tries.',
      'Each guess gets feedback: ● black = right color & right spot; ○ white = right color, wrong spot.',
      '',
      'Controls:',
      '• Keyboard: 1-6 = 6 colors, ←/→ pick slot, Enter = guess, H = help, Esc = menu.',
      '• Touch/mouse: tap a slot to select, tap a color to fill, tap Guess.',
      '',
      'Colors: 1 Red, 2 Orange, 3 Yellow, 4 Green, 5 Blue, 6 Purple.',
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
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 14 * g.shake : 0;
    ctx.save();
    ctx.translate(sx, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c1024'); bg.addColorStop(1, '#1b2148');
    ctx.fillStyle = bg; ctx.fillRect(-20, 0, W + 40, H);
    const glow = ctx.createRadialGradient(W / 2, 340, 30, W / 2, 360, 520);
    glow.addColorStop(0, g.flash > 0 ? 'rgba(255,210,100,.16)' : 'rgba(120,80,255,.2)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('MASTERMIND', W / 2, 170); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('Find the secret 4-color code in 10 tries. Each guess reports exact matches (black) and color matches (white).', W / 2, 232);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('Pick a color below to fill each slot · ⌨ keys 1–6, ←/→ pick slot, Enter guess', W / 2, 282);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 350);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as MastermindState;
      ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Turn ${Math.min(s.attempts + 1, s.maxAttempts)}/${s.maxAttempts}`, W / 2, 72);
      ctx.textAlign = 'left';
      ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif';
      const rows = s.feedback.slice(-10);
      rows.forEach((fb, i) => {
        const y = 118 + i * 34;
        const gs = s.guesses[i];
        ctx.fillStyle = 'rgba(255,255,255,.06)';
        rr(ctx, 90, y - 22, 300, 30, 8); ctx.fill();
        gs.forEach((c, j) => {
          ctx.fillStyle = COLORS[c];
          ctx.beginPath(); ctx.arc(112 + j * 30, y - 7, 10, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#7dffb2';
        ctx.fillText(`●${fb.bulls}`, 250, y);
        ctx.fillStyle = '#e8ecff';
        ctx.fillText(`○${fb.cows}`, 305, y);
      });
      slotRects.forEach((r, i) => {
        ctx.fillStyle = 'rgba(10,14,38,.78)';
        rr(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
        ctx.strokeStyle = g.sel === i ? '#ffe27a' : 'rgba(140,160,255,.45)';
        ctx.lineWidth = g.sel === i ? 4 : 2; ctx.stroke();
        drawPeg(r.x + r.w / 2, r.y + r.h / 2, 32, COLORS[g.guess[i]]);
      });
      swatchRects.forEach((r, i) => {
        drawPeg(r.x + r.w / 2, r.y + r.h / 2, 29, COLORS[i]);
        ctx.fillStyle = '#9fb4ff';
        ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${i + 1}`, r.x + r.w / 2, r.y + r.h + 16);
      });
      if (!s.over) drawButton(ctx, submitBtn, '✓ Guess (Enter)', { active: true });
      else {
        ctx.font = '900 38px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = s.won ? '#7dffb2' : '#ff9fb0';
        ctx.fillText(s.won ? '🏆 CODE CRACKED!' : 'OUT OF TRIES!', W / 2, 300);
        ctx.font = '800 24px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(`Code: ${s.code.map((c) => NAMES[c]).join(' · ')}`, W / 2, 344);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else {
      const s = g.s as MastermindState;
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText(s.won ? '🏆 YOU WIN!' : 'THUA!', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 28px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Code: ${s.code.map((c) => NAMES[c]).join(' · ')}`, W / 2, 256);
      ctx.fillText(s.won ? `Score: ${fmt((s.maxAttempts - s.attempts + 1) * 30)}` : 'Score: 0', W / 2, 308);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${fmt(g.best)}`, W / 2, 360);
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
    const s = g.s as MastermindState;
    if (s.over) { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; return; }
    slotRects.forEach((r, i) => { if (inRect(r, x, y)) { g.sel = i; if (settings.sound) sfx.tone(380, 0.04, 'triangle', 0.08); } });
    swatchRects.forEach((r, i) => { if (inRect(r, x, y)) setColor(i); });
    if (inRect(submitBtn, x, y)) submit();
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}