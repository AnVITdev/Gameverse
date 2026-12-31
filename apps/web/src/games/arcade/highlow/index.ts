// High Or Low — 10 rounds of guessing whether the next card is higher or lower than the current card, 2.5D card, displaying the results of each game.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, guess, HighLowState } from './logic';

const W = 1280, H = 720;
const CARD_W = 170, CARD_H = 240;

const SETTINGS_KEY = 'highlow:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('highlow:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

function rankLabel(n: number): string {
  if (n === 1) return 'A';
  if (n === 11) return 'J';
  if (n === 12) return 'Q';
  if (n === 13) return 'K';
  return String(n);
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('highlow');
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
    best: store.get<number>('highlow:best', 0),
    newBest: false,
    last: null as { prev: number; next: number; win: boolean } | null,
    anim: 0,
    flash: 0,
    shake: 0,
    seenHelp: store.get<boolean>('highlow:seenHelp', false),
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const hiBtn: Rect = { x: 380, y: 540, w: 240, h: 76 };
  const loBtn: Rect = { x: 660, y: 540, w: 240, h: 76 };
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
    g.last = null;
    g.anim = 0;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('highlow:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    const s = g.s as HighLowState;
    const sc = s.score * 10 + s.streak * 5;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('highlow:best', sc); }
    recordScore('highlow', sc);
    g.phase = 'over';
  }
  function pick(choice: 'higher' | 'lower') {
    if (g.phase !== 'play') return;
    const s = g.s as HighLowState;
    if (s.over || g.anim > 0.25) return;
    const prev = s.current;
    const res = guess(s, choice);
    g.last = { prev, next: res.next, win: res.win };
    g.anim = 1;
    g.flash = res.win ? 0.4 : 0.25;
    if (settings.sound) sfx.tone(res.win ? 620 : 220, 0.1, res.win ? 'triangle' : 'sawtooth', 0.16);
    if (settings.particles) parts.burst(W / 2, 360, res.win ? 18 : 10, { colors: res.win ? ['#7dffb2', '#ffe27a', '#4de2ff'] : ['#ff9fb0', '#cfd8ff'], speed: 240, life: 0.6, size: 5 });
    if (settings.motion) g.shake = res.win ? 0 : 0.3;
    if (settings.haptic) vibrate(res.win ? 30 : 15);
    if (s.over) setTimeout(() => { if (g.phase === 'play') finish(); }, 700);
  }

  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    if (settingsOpen) { if (k === 'Escape') settingsOpen = false; return; }
    if (g.phase === 'help') { if (k === 'Enter' || k === ' ' || k === 'Escape') { e.preventDefault(); closeHelp(); } return; }
    if (g.phase === 'menu') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k.toLowerCase() === 'h') { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k === 'Escape') { e.preventDefault(); g.phase = 'menu'; }
      return;
    }
    if (g.phase === 'play') {
      const s = g.s as HighLowState;
      if (s.over) {
        if (k === 'Enter' || k === ' ') { e.preventDefault(); start(); }
        else if (k === 'Escape') { e.preventDefault(); g.phase = 'menu'; }
        return;
      }
      if (k === 'ArrowUp' || k === 'ArrowRight' || k.toLowerCase() === 'h') { e.preventDefault(); pick('higher'); }
      else if (k === 'ArrowDown' || k === 'ArrowLeft' || k.toLowerCase() === 'l') { e.preventDefault(); pick('lower'); }
      else if (k.toLowerCase() === '?' ) { g.phase = 'help'; }
      else if (k === 'Escape') g.phase = 'menu';
    }
  };
  window.addEventListener('keydown', onKey);

  function drawCard(value: number, x: number, y: number, rot: number, glow: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    rr(ctx, -CARD_W / 2 + 8, -CARD_H / 2 + 12, CARD_W, CARD_H, 18);
    ctx.fill();
    ctx.fillStyle = '#c9cfe8';
    rr(ctx, -CARD_W / 2, -CARD_H / 2 + 8, CARD_W, CARD_H, 18);
    ctx.fill();
    const grd = ctx.createLinearGradient(0, -CARD_H / 2, 0, CARD_H / 2);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#dfe4f6');
    ctx.fillStyle = grd;
    rr(ctx, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    ctx.fill();
    ctx.strokeStyle = glow; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#1c2557';
    ctx.font = '900 96px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rankLabel(value), 0, 6);
    ctx.font = '800 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillStyle = '#5a67a8';
    ctx.fillText('♠ ♥ ♦ ♣', 0, CARD_H / 2 - 34);
    ctx.restore();
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      '10 rounds. Guess whether the next card is Higher ⬆ or Lower ⬇ than the current card.',
      'A tie counts as a win.',
      '',
      'Controls:',
      '• Keyboard: ↑/→/H = Higher, ↓/←/L = Lower, ? = help, Esc = menu.',
      '• Touch/mouse: tap Higher/Lower.',
      '',
      'Longest win streak is recorded as best.',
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
    g.anim = Math.max(0, g.anim - dt * 2.4);
    g.flash = Math.max(0, g.flash - dt);
    g.shake = Math.max(0, g.shake - dt);
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 16 * g.shake : 0;
    const sy = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 12 * g.shake : 0;
    ctx.save();
    ctx.translate(sx, sy);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c1230'); bg.addColorStop(1, '#1c1d46');
    ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    const glow = ctx.createRadialGradient(W / 2, 340, 30, W / 2, 340, 480);
    glow.addColorStop(0, 'rgba(120,90,255,.22)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.textAlign = 'center';

    if (g.phase === 'menu') {
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#ffe27a'; ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('HIGHER OR LOWER', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText('10 rounds · guess whether the next card is Higher ⬆ or Lower ⬇ than the current card.', W / 2, 242);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('Ties count as wins · keys ↑/↓ or tap a button', W / 2, 292);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 360);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'play') {
      const s = g.s as HighLowState;
      ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Match ${Math.min(s.round + 1, s.maxRounds)}/${s.maxRounds}`, W / 2, 78);
      ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText(`Score ${s.score}  ·  🔥 Streak ${s.streak}`, W / 2, 116);
      const prevVal = g.last && g.anim > 0.25 ? g.last.prev : s.current;
      drawCard(prevVal, W / 2 - 150, 340, -0.05, 'rgba(140,160,255,.5)');
      if (g.last && g.anim > 0) {
        const a = 1 - g.anim;
        drawCard(g.last.next, W / 2 + 150, 340, 0.05 + (1 - a) * 0.2, g.last.win ? 'rgba(125,255,178,.9)' : 'rgba(255,100,140,.9)');
      } else {
        ctx.fillStyle = 'rgba(10,14,38,.7)';
        rr(ctx, W / 2 + 150 - CARD_W / 2, 340 - CARD_H / 2, CARD_W, CARD_H, 18); ctx.fill();
        ctx.strokeStyle = 'rgba(140,160,255,.45)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#7f8bc7'; ctx.font = '900 64px "Be Vietnam Pro", system-ui, sans-serif'; ctx.textBaseline = 'middle';
        ctx.fillText('?', W / 2 + 150, 344); ctx.textBaseline = 'alphabetic';
      }
      if (g.last) {
        ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = g.last.win ? '#7dffb2' : '#ff9fb0';
        const rel = g.last.next > g.last.prev ? 'higher ⬆' : g.last.next < g.last.prev ? 'lower ⬇' : 'tie =';
        ctx.fillText(`${g.last.win ? '✅ Correct!' : '❌ Wrong!'}  Next card ${rel}`, W / 2, 500);
      } else {
        ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
        ctx.fillText('Will the next card be higher or lower?', W / 2, 500);
      }
      if (!s.over) {
        drawButton(ctx, hiBtn, '⬆ Higher (↑)', { active: true });
        drawButton(ctx, loBtn, '⬇ Lower (↓)', {});
      } else {
        ctx.font = '900 36px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
        ctx.fillText('Game over!', W / 2, 420);
        ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
        ctx.fillText(`Correct ${s.score}/${s.maxRounds} · Longest streak ${s.streak}`, W / 2, 462);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else {
      const s = g.s as HighLowState;
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText('RESULT', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Correct ${s.score}/${s.maxRounds}`, W / 2, 260);
      ctx.fillText(`Score: ${fmt(s.score * 10 + s.streak * 5)}`, W / 2, 312);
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
    if (g.phase === 'over') {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
      return;
    }
    const s = g.s as HighLowState;
    if (s.over) {
      if (g.anim <= 0.25) { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; }
      return;
    }
    if (inRect(hiBtn, x, y)) pick('higher');
    else if (inRect(loBtn, x, y)) pick('lower');
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}