// Remember Colors — repeats a sequence of 4 gradually increasing colors, 4 illuminated buttons + sound, 1–4 keys or touch.
import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore } from '../../../engine/core';
import { newState, nextRound, press, SimonState, Color } from './logic';

const W = 1280, H = 720;

const SETTINGS_KEY = 'simon:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('simon:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('simon');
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
    best: store.get<number>('simon:best', 0),
    newBest: false,
    showing: false,
    showIndex: 0,
    timer: 0,
    pressed: -1,
    pressedT: 0,
    flash: 0,
    seenHelp: store.get<boolean>('simon:seenHelp', false),
    shake: 0,
  };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const btns: Rect[] = [
    { x: 380, y: 196, w: 240, h: 170 },
    { x: 660, y: 196, w: 240, h: 170 },
    { x: 380, y: 396, w: 240, h: 170 },
    { x: 660, y: 396, w: 240, h: 170 },
  ];
  const colors = ['#ff4d6d', '#4de2ff', '#ffe27a', '#7dffb2'];
  const dark = ['#7a1830', '#12566e', '#7a6418', '#15603e'];
  const labels = ['1', '2', '3', '4'];
  const colorNames = ['Red', 'Blue', 'Gold', 'Green'];
  const againBtn: Rect = { x: W / 2 - 240, y: 620, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 620, w: 220, h: 58 };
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
    g.showing = false;
    g.timer = 0;
    if (!g.seenHelp) g.phase = 'help';
    else {
      g.phase = 'play';
      nextRound(g.s);
      g.showing = true;
      g.showIndex = 0;
      g.timer = 0.65;
    }
    sfx.unlock();
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('simon:seenHelp', true);
    g.phase = 'play';
    nextRound(g.s);
    g.showing = true;
    g.showIndex = 0;
    g.timer = 0.65;
  }
  function finish() {
    const s = g.s as SimonState;
    const sc = s.level * 20;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('simon:best', sc); }
    recordScore('simon', sc);
    g.phase = 'over';
    if (settings.sound) sfx.tone(180, 0.3, 'sawtooth', 0.18, 70);
    if (settings.haptic) vibrate(30);
  }
  function hit(i: number) {
    if (g.phase !== 'play') return;
    const s = g.s as SimonState;
    if (s.over || g.showing) return;
    g.pressed = i;
    g.pressedT = 0.18;
    if (settings.sound) sfx.tone([330, 420, 510, 620][i], 0.12, 'triangle', 0.16);
    if (settings.haptic) vibrate(10);
    const res = press(s, i as Color);
    if (res === 'fail') {
      g.flash = 0.35;
      if (settings.motion) g.shake = 0.3;
      if (settings.particles) parts.burst(btns[i].x + btns[i].w / 2, btns[i].y + btns[i].h / 2, 20, { colors: ['#ff4d6d', '#ff9fb0'], speed: 220, life: 0.6, size: 5 });
      finish();
    } else if (res === 'complete') {
      nextRound(s);
      g.showing = true;
      g.showIndex = 0;
      g.timer = 0.65;
      if (settings.particles) parts.burst(W / 2, 360, 18, { colors: ['#ffe27a', '#7dffb2', '#4de2ff'], speed: 240, life: 0.6, size: 4 });
      if (settings.haptic) vibrate(25);
    }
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
    if (e.key >= '1' && e.key <= '4') hit(Number(e.key) - 1);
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
      'The machine lights 4 colors in turn — repeat the exact order.',
      'The longer it goes, the longer the sequence. One mistake and it’s over.',
      '',
      'Controls:',
      '• Keyboard: 1-4 = 4 colors (Red/Blue/Yellow/Green), H = help, Esc = menu.',
      '• Touch/mouse: tap the 4 color pads.',
      '',
      'Score = level × 20.',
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
    g.pressedT = Math.max(0, g.pressedT - dt);
    g.shake = Math.max(0, g.shake - dt);
    if (g.pressedT <= 0) g.pressed = -1;
    if (g.phase === 'play') {
      const s = g.s as SimonState;
      if (g.showing) {
        g.timer -= dt;
        if (g.timer <= 0) {
          if (g.showIndex < s.sequence.length && settings.sound) sfx.tone([330, 420, 510, 620][s.sequence[g.showIndex]], 0.16, 'triangle', 0.14);
          g.showIndex++;
          g.timer = 0.48;
          if (g.showIndex >= s.sequence.length) {
            g.showing = false;
            g.timer = 0.25;
          }
        }
      }
    }
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 12 * g.shake : 0;
    const sy = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * 12 * g.shake : 0;
    ctx.save();
    ctx.translate(sx, sy);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c1024'); bg.addColorStop(1, '#1c1d46');
    ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    const glow = ctx.createRadialGradient(W / 2, 370, 30, W / 2, 380, 520);
    glow.addColorStop(0, g.flash > 0 ? 'rgba(255,80,110,.22)' : 'rgba(90,110,255,.2)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.textAlign = 'center';

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      ctx.font = '900 58px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('COLOR MEMORY', W / 2, 170); ctx.shadowBlur = 0;
      ctx.font = '700 23px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText('The machine lights 4 colors in turn — repeat the exact order. The longer it goes, the longer the sequence.', W / 2, 232);
      ctx.fillStyle = '#9fb4ff'; ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('⌨ Keys 1–4 or 🖱 tap the 4 color pads (Red/Blue/Yellow/Green)', W / 2, 280);
      ctx.fillStyle = '#ffe27a'; ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${g.best} points`, W / 2, 350);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s as SimonState;
      ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Lv ${s.level}`, W / 2, 92);
      ctx.font = '700 20px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#9fb4ff';
      ctx.fillText(g.showing ? '👀 Memorize the order...' : '👆 Repeat the order (keys 1–4)', W / 2, 138);
      const highlight = g.showing && g.showIndex < s.sequence.length && g.timer < 0.36 ? s.sequence[g.showIndex] : -1;
      btns.forEach((b, i) => {
        const lit = highlight === i || g.pressed === i;
        ctx.save();
        ctx.shadowColor = colors[i]; ctx.shadowBlur = lit ? 38 + Math.sin(t * 12) * 8 : 10;
        ctx.shadowOffsetY = lit ? 0 : 8;
        const grd = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
        grd.addColorStop(0, lit ? colors[i] : dark[i]); grd.addColorStop(1, lit ? colors[i] : '#161c3c');
        ctx.globalAlpha = lit ? 1 : 0.92;
        rr(ctx, b.x, b.y, b.w, b.h, 26); ctx.fillStyle = grd; ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = lit ? '#fff' : 'rgba(255,255,255,.25)';
        ctx.lineWidth = lit ? 3 : 1.5; ctx.stroke();
        ctx.fillStyle = lit ? 'rgba(8,10,24,.75)' : 'rgba(255,255,255,.4)';
        ctx.font = '900 42px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(labels[i], b.x + b.w / 2, b.y + b.h / 2 + 2);
        ctx.restore();
      });
      ctx.textBaseline = 'alphabetic';
    } else {
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 22;
      ctx.fillText('RESULT', W / 2, 180); ctx.shadowBlur = 0;
      ctx.font = '800 30px "Be Vietnam Pro", system-ui, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`You reached level ${g.s.level}`, W / 2, 260);
      ctx.fillText(`Score: ${g.s.level * 20}`, W / 2, 312);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#ffd166';
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${g.best}`, W / 2, 364);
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
    btns.forEach((b, i) => { if (inRect(b, x, y)) hit(i); });
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}