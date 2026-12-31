// Coin Toss — predict Tails/Fails through 10 games, 2.5D coin rotates, winning streak multiplies points.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, flip, CoinState, Side } from './logic';

const W = 1280, H = 720;
const SETTINGS_KEY = 'coinflip:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('coinflip:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('coinflip');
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
    best: store.get<number>('coinflip:best', 0),
    newBest: false,
    anim: 0,
    showFace: 'heads' as Side,
    flash: 0,
    shake: 0,
    seenHelp: store.get<boolean>('coinflip:seenHelp', false),
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const headsBtn: Rect = { x: 360, y: 480, w: 250, h: 76 };
  const tailsBtn: Rect = { x: 670, y: 480, w: 250, h: 76 };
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
    g.anim = 0;
    g.shake = 0;
    if (!g.seenHelp) { g.phase = 'help'; }
    else { g.phase = 'play'; }
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('coinflip:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    const s = g.s as CoinState;
    const sc = s.score * 10 + s.bestStreak * 5;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('coinflip:best', sc); }
    recordScore('coinflip', sc);
    g.phase = 'over';
  }
  function pick(side: Side) {
    if (g.phase !== 'play') return;
    const s = g.s as CoinState;
    if (s.over || g.anim > 0.2) return;
    const res = flip(s, side);
    g.showFace = res.result;
    g.anim = 1;
    g.flash = res.win ? 0.4 : 0.25;
    if (settings.sound) sfx.tone(res.win ? 620 : 240, 0.1, res.win ? 'triangle' : 'sawtooth', 0.16);
    if (settings.particles) parts.burst(W / 2, 310, res.win ? 22 : 12, { colors: res.win ? ['#ffe27a', '#7dffb2', '#4de2ff'] : ['#ff9fb0', '#cfd8ff'], speed: 260, life: 0.7, size: 5 });
    if (settings.motion) g.shake = res.win ? 8 : 4;
    if (settings.haptic) vibrate(res.win ? 40 : 15);
    if (s.over) setTimeout(() => { if (g.phase === 'play') finish(); }, 700);
  }

  const onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (settingsOpen) { if (k === 'escape') settingsOpen = false; return; }
    if (g.phase === 'help') { if (k === 'enter' || k === ' ' || k === 'escape') { e.preventDefault(); closeHelp(); } return; }
    if (g.phase === 'menu') {
      if (k === 'enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k === 'h') { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') {
      if (k === 'enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k === 'escape') { e.preventDefault(); g.phase = 'menu'; }
      return;
    }
    if (g.phase === 'play') {
      const s = g.s as CoinState;
      if (s.over) {
        if (k === 'enter' || k === ' ') { e.preventDefault(); start(); }
        else if (k === 'escape') { e.preventDefault(); g.phase = 'menu'; }
        return;
      }
      if (k === 'h' || k === 's' || k === 'arrowleft' || k === '1') pick('heads');
      else if (k === 't' || k === 'n' || k === 'arrowright' || k === '2') pick('tails');
      else if (k === 'h') { g.phase = 'help'; }
      else if (k === 'escape') g.phase = 'menu';
    }
  };
  window.addEventListener('keydown', onKey);

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff';
    ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      '10 rounds. Pick Heads (👑) or Tails before the coin stops.',
      'Correct guess → +1 point and a longer win streak.',
      '',
      'Controls:',
      '• Keyboard: H/S/←/1 = Heads, T/N/→/2 = Tails, H = help, Esc = menu.',
      '• Touch/mouse: tap Heads/Tails.',
      '',
      'Longest win streak is recorded as best.',
      'Settings at top right: sound, screen shake, particles, haptics.',
    ];
    let y = 200;
    for (const ln of lines) { ctx.fillText(ln, W / 2, y); y += 30; }
    drawButton(ctx, closeBtn, 'Start (Enter)', { active: true });
  }

  function drawSettingsPanel() {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = '900 36px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Settings', W / 2, 220);
    const tog = (r: Rect, on: boolean, label: string) => drawButton(ctx, r, `${label}: ${on ? 'On' : 'Off'}`, { active: on });
    tog(sndBtn, settings.sound, '🔊 Sound');
    tog(motBtn, settings.motion, '📳 Screen shake');
    tog(parBtn, settings.particles, '✨ Particles');
    tog(hapBtn, settings.haptic, '📱 Rung tay');
    drawButton(ctx, closeBtn, 'Close', { active: true });
  }

  const stop = runLoop((dt, t) => {
    g.anim = Math.max(0, g.anim - dt * 2.2);
    g.flash = Math.max(0, g.flash - dt);
    g.shake = Math.max(0, g.shake - dt * 20);
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    const sy = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    ctx.save();
    ctx.translate(sx, sy);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f1024'); bg.addColorStop(1, '#23214a');
    ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
    const glow = ctx.createRadialGradient(W / 2, 310, 30, W / 2, 310, 480);
    glow.addColorStop(0, g.flash > 0 ? 'rgba(255,210,100,.22)' : 'rgba(255,190,80,.14)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.textAlign = 'center';

    if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#ffe27a'; ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('TUNG XU', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText('10 rounds · a correct guess scores points and extends your win streak.', W / 2, 242);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('Heads = 👑 king face  ·  Tails = number side  ·  keys S/N or tap a button', W / 2, 292);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${fmt(g.best)} points`, W / 2, 360);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'play') {
      const s = g.s as CoinState;
      ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(`Match ${Math.min(s.round + 1, s.maxRounds)}/${s.maxRounds}`, W / 2, 78);
      ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#9fb4ff';
      ctx.fillText(`Score ${s.score}  ·  🔥 Streak ${s.streak}  ·  Longest ${s.bestStreak}`, W / 2, 116);
      const rx = 120 + Math.abs(Math.cos(t * (g.anim > 0 ? 26 : 1.4))) * 60 * (g.anim > 0 ? (1 - g.anim) + 0.15 : 1);
      const cy = 300;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.ellipse(W / 2, cy + 124, rx * 0.85, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(W / 2, cy);
      const coinG = ctx.createLinearGradient(-rx, -120, rx, 120);
      coinG.addColorStop(0, '#ffe89a'); coinG.addColorStop(0.5, '#f2b83a'); coinG.addColorStop(1, '#a86a12');
      ctx.fillStyle = '#7a4a0c';
      ctx.beginPath(); ctx.ellipse(0, 8, rx, 116, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = coinG;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, 116, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.beginPath(); ctx.ellipse(-rx * 0.3, -44, rx * 0.5, 30, -0.4, 0, Math.PI * 2); ctx.fill();
      if (rx > 50) {
        ctx.fillStyle = '#6b3f08';
        ctx.font = '900 74px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(g.showFace === 'heads' ? '👑' : '1', 0, 4);
        ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();
      if (s.last) {
        ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = s.last.win ? '#7dffb2' : '#ff9fb0';
        ctx.fillText(`${s.last.result === 'heads' ? '👑 Heads' : 'Tails'} — ${s.last.win ? '✅ Correct! +1' : '❌ Wrong!'}`, W / 2, 452);
      } else {
        ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#cfd8ff';
        ctx.fillText('Pick Heads or Tails:', W / 2, 452);
      }
      if (!s.over) {
        drawButton(ctx, headsBtn, '👑 Heads (S)', { active: true });
        drawButton(ctx, tailsBtn, 'Tails (N)', {});
      } else {
        ctx.font = '900 40px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('Game over!', W / 2, 420);
        ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(`Correct ${s.score}/${s.maxRounds} · Longest streak ${s.bestStreak}`, W / 2, 462);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else {
      const s = g.s as CoinState;
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#ffe27a'; ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText('RESULT', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(`Correct ${s.score}/${s.maxRounds}  ·  Longest streak ${s.bestStreak}`, W / 2, 260);
      ctx.fillText(`Score: ${fmt(s.score * 10 + s.bestStreak * 5)}`, W / 2, 312);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${fmt(g.best)}`, W / 2, 364);
      drawButton(ctx, againBtn, 'Play again', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    drawButton(ctx, settingsBtn, '⚙️', {});
    ctx.restore();
    if (settingsOpen) drawSettingsPanel();
    parts.update(dt);
    parts.draw(ctx);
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
    const s = g.s as CoinState;
    if (s.over) {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
      return;
    }
    if (inRect(headsBtn, x, y)) pick('heads');
    else if (inRect(tailsBtn, x, y)) pick('tails');
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}