// Reflection — press when the green light is on; 5 turns, calculate average and fastest speed (ms).
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt } from '../../../engine/core';
import { newState, startTrial, tick, react, ReflexState, delayRange, type ReflexDifficulty } from './logic';

const W = 1280, H = 720;
const PAD: Rect = { x: W / 2 - 220, y: 230, w: 440, h: 230 };

const SETTINGS_KEY = 'reflex:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('reflex:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('reflex');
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
    s: newState(5, (store.get<string>('reflex:difficulty', 'normal') as ReflexDifficulty)),
    difficulty: (store.get<string>('reflex:difficulty', 'normal') as ReflexDifficulty),
    bestMs: store.get<number>('reflex:bestms', 0),
    best: store.get<number>('reflex:best', 0),
    newBest: false,
    nextTrial: true,
    resultTimer: 0,
    totalMs: 0,
    hitMs: 0,
    avgMs: 0,
    score: 0,
    flash: 0,
    shake: 0,
    seenHelp: store.get<boolean>('reflex:seenHelp', false),
  };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const diffBtns: Record<ReflexDifficulty, Rect> = {
    easy: { x: W / 2 - 260, y: 420, w: 160, h: 44 },
    normal: { x: W / 2 - 80, y: 420, w: 160, h: 44 },
    hard: { x: W / 2 + 100, y: 420, w: 160, h: 44 },
  };
  const reactBtn: Rect = { x: W / 2 - 200, y: 500, w: 400, h: 78 };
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
    g.s = newState(5, g.difficulty);
    g.newBest = false;
    g.nextTrial = true;
    g.resultTimer = 0;
    g.totalMs = 0;
    g.hitMs = 0;
    g.avgMs = 0;
    g.score = 0;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('reflex:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    const s = g.s as ReflexState;
    const avg = g.hitMs > 0 ? g.totalMs / g.hitMs : 0;
    const bestMs = s.best === Infinity ? 0 : Math.round(s.best);
    const sc = bestMs > 0 ? Math.max(0, Math.round(1200 - bestMs)) : 0;
    g.score = sc;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('reflex:best', sc); }
    if (bestMs > 0 && (g.bestMs === 0 || bestMs < g.bestMs)) { g.bestMs = bestMs; store.set('reflex:bestms', bestMs); }
    recordScore('reflex', sc);
    g.avgMs = Math.round(avg);
    g.phase = 'over';
    if (settings.sound) sfx.tone(660, 0.14, 'triangle', 0.22, 900);
    if (settings.haptic) vibrate(40);
  }
  function clickPad() {
    if (g.phase !== 'play') return;
    const s = g.s as ReflexState;
    if (s.over || s.phase === 'result' || s.phase === 'wait') return;
    const r = react(s, performance.now());
    if (r.falseStart) {
      if (settings.sound) sfx.tone(160, 0.2, 'sawtooth', 0.16, 90);
      if (settings.motion) g.shake = 0.35;
      g.flash = 0.3;
      if (settings.haptic) vibrate(25);
    } else {
      g.totalMs += r.ms;
      g.hitMs++;
      if (settings.sound) sfx.tone(660 + Math.max(0, 400 - r.ms) * 0.5, 0.08, 'triangle', 0.16);
      if (settings.particles) parts.burst(W / 2, 345, 14, { colors: ['#7dffb2', '#4de2ff', '#ffe27a'], speed: 220, life: 0.5, size: 4 });
      if (settings.haptic) vibrate(15);
    }
    if (s.over) { finish(); return; }
    g.resultTimer = 0.85;
  }

  const onKey = (e: KeyboardEvent) => {
    if (settingsOpen) { if (e.key === 'Escape') settingsOpen = false; return; }
    if (g.phase === 'help') { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); closeHelp(); } return; }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (e.repeat) return;
    if (g.phase === 'menu') start();
    else if (g.phase === 'over') start();
    else clickPad();
  };
  window.addEventListener('keydown', onKey);

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'Wait on RED. Tap fast when the light turns GREEN!',
      '5 rounds. Tapping early (red light) loses the round.',
      '',
      'Controls:',
      '• Keyboard: Space/Enter = tap, H = help (via menu), Esc = menu.',
      '• Touch/mouse: tap the light area or the Tap button.',
      '',
      'Score = 1200 − fastest reaction time (ms).',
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
    if (g.phase === 'play') {
      const s = g.s as ReflexState;
      if (g.nextTrial && !s.over && s.phase !== 'result') {
        const [lo, hi] = delayRange(g.s.difficulty);
        startTrial(s, performance.now(), lo + Math.random() * (hi - lo));
        g.nextTrial = false;
      }
      const was = s.phase;
      tick(s, performance.now());
      if (was === 'ready' && s.phase === 'go' && settings.sound) sfx.tone(520, 0.07, 'square', 0.1);
      if (s.phase === 'result' && !s.over) {
        g.resultTimer -= dt;
        if (g.resultTimer <= 0) g.nextTrial = true;
      }
    }
    ctx.save();
    if (settings.motion && g.shake > 0) ctx.translate((Math.random() - 0.5) * 18 * g.shake, (Math.random() - 0.5) * 18 * g.shake);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1020'); bg.addColorStop(1, '#1a2340');
    ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    const glow = ctx.createRadialGradient(PAD.x + PAD.w / 2, PAD.y + PAD.h / 2, 40, PAD.x + PAD.w / 2, PAD.y + PAD.h / 2, 620);
    glow.addColorStop(0, 'rgba(80,120,255,.18)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('REFLEX', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('Wait on RED. Tap fast when the light turns GREEN!', W / 2, 242);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('5 rounds · tapping early (red light) loses the round · tap or Space/Enter', W / 2, 292);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(g.bestMs > 0 ? `🏆 Fastest: ${g.bestMs} ms  ·  Best: ${fmt(g.best)} points` : 'No record yet', W / 2, 360);
      ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText('Difficulty:', W / 2, 406);
      for (const d of ['easy', 'normal', 'hard'] as ReflexDifficulty[]) {
        const label = d === 'easy' ? 'Easy' : d === 'normal' ? 'Normal' : 'Hard';
        drawButton(ctx, diffBtns[d], label, { active: g.difficulty === d });
      }
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as ReflexState;
      ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Turn ${Math.min(s.attempts + 1, s.maxAttempts)}/${s.maxAttempts}`, W / 2, 92);
      ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#7dffb2';
      ctx.fillText(`Streak: ${s.streak} (best ${s.maxStreak})`, W / 2, 160);
      ctx.font = '700 20px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText(s.phase === 'go' ? '⚡ TAP NOW!' : s.phase === 'ready' ? '⏳ Wait for green...' : s.phase === 'result' ? (s.falseStart ? '❌ Too early!' : `✅ ${Math.round(s.reactionMs ?? 0)} ms`) : 'Get ready...', W / 2, 130);
      const on = s.phase === 'go';
      const ready = s.phase === 'ready';
      const base = on ? ['#7dffb2', '#1e9e63'] : ready ? ['#ff6b6b', '#9a1f2e'] : ['#3a4a8c', '#1d2752'];
      ctx.save();
      ctx.shadowColor = on ? 'rgba(125,255,178,.75)' : ready ? 'rgba(255,90,90,.6)' : 'rgba(0,0,0,.4)';
      ctx.shadowBlur = on ? 44 + Math.sin(t * 14) * 12 : 18;
      const padG = ctx.createLinearGradient(PAD.x, PAD.y, PAD.x, PAD.y + PAD.h);
      padG.addColorStop(0, base[0]); padG.addColorStop(1, base[1]);
      rr(ctx, PAD.x, PAD.y, PAD.w, PAD.h, 34); ctx.fillStyle = padG; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      rr(ctx, PAD.x + 14, PAD.y + 12, PAD.w - 28, 46, 22); ctx.fill();
      ctx.font = '900 64px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8;
      ctx.fillText(s.phase === 'result' ? (s.falseStart ? '❌' : `${Math.round(s.reactionMs ?? 0)} ms`) : on ? 'TAP!' : ready ? 'WAIT...' : '...', PAD.x + PAD.w / 2, PAD.y + PAD.h / 2 + 6);
      ctx.restore();
      if (s.phase !== 'result') drawButton(ctx, reactBtn, '👆 Tap / Space', { color: ['#2b3a8a', '#4a63e8'], size: 26 });
    } else {
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText('RESULT', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Fastest: ${g.s.best === Infinity ? '--' : Math.round(g.s.best)} ms  ·  Average: ${g.avgMs} ms`, W / 2, 260);
      ctx.fillText(`Best streak: ${g.s.maxStreak}  ·  Early taps: ${g.s.falseStarts}`, W / 2, 300);
      ctx.fillText(`Score: ${fmt(g.score)}`, W / 2, 340);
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
      for (const d of ['easy', 'normal', 'hard'] as ReflexDifficulty[]) {
        if (inRect(diffBtns[d], x, y)) { g.difficulty = d; store.set('reflex:difficulty', d); }
      }
      if (inRect(startBtn, x, y)) start();
      else if (inRect(helpBtn, x, y)) { g.phase = 'help'; }
      return;
    }
    if (g.phase === 'over') { if (inRect(againBtn, x, y)) start(); else if (inRect(menuBtn, x, y)) g.phase = 'menu'; return; }
    if (inRect(PAD, x, y) || inRect(reactBtn, x, y)) clickPad();
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}