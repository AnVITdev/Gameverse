import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, fmt, clamp, TAU } from '../../../engine/core';
import { newState, hit, stand, handValue, isBust, BlackjackState } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';

const W = 1280, H = 720;

const SETTINGS_KEY = 'blackjack:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('blackjack:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('blackjack');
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
  const g = { phase: 'menu' as Phase, s: newState(1), best: store.get<number>('blackjack:best', 0), newBest: false, shake: 0, seenHelp: store.get<boolean>('blackjack:seenHelp', false) };

  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const hitBtn: Rect = { x: W / 2 - 260, y: 600, w: 160, h: 56 };
  const standBtn: Rect = { x: W / 2 - 40, y: 600, w: 160, h: 56 };
  const againBtn: Rect = { x: W / 2 + 180, y: 600, w: 160, h: 56 };
  const menuBtn: Rect = { x: W / 2 - 90, y: 670, w: 180, h: 44 };
  const settingsBtn: Rect = { x: W - 170, y: 18, w: 150, h: 40 };
  const sndBtn: Rect = { x: W / 2 - 260, y: 280, w: 220, h: 48 };
  const motBtn: Rect = { x: W / 2 + 40, y: 280, w: 220, h: 48 };
  const parBtn: Rect = { x: W / 2 - 260, y: 340, w: 220, h: 48 };
  const hapBtn: Rect = { x: W / 2 + 40, y: 340, w: 220, h: 48 };
  const closeBtn: Rect = { x: W / 2 - 90, y: 420, w: 180, h: 48 };

  let settingsOpen = false;

  function start() {
    g.s = newState(Date.now() & 0x7fffffff);
    g.newBest = false;
    g.shake = 0;
    if (!g.seenHelp) g.phase = 'help';
    else g.phase = 'play';
    sfx.unlock();
    if (g.phase === 'play') sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function closeHelp() {
    g.seenHelp = true;
    store.set('blackjack:seenHelp', true);
    g.phase = 'play';
    sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function finish() {
    g.phase = 'over';
    const sc = g.s.result === 'win' ? 100 + handValue(g.s.player) : g.s.result === 'push' ? 50 : 0;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('blackjack:best', sc); }
    recordScore('blackjack', sc);
    if (settings.sound) sfx.tone(g.s.result === 'win' ? 880 : 220, 0.16, 'triangle', 0.2);
    if (settings.haptic) vibrate(g.s.result === 'win' ? 40 : 15);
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
    if (g.phase !== 'play' || g.s.phase !== 'play') return;
    if (e.key.toLowerCase() === 'h') { hit(g.s); if (settings.sound) sfx.tone(660, 0.07, 'square', 0.1); if (settings.haptic) vibrate(8); if (isBust(g.s.player)) finish(); }
    else if (e.key.toLowerCase() === 's') { stand(g.s); finish(); if (settings.sound) sfx.tone(320, 0.1, 'triangle', 0.12); }
    else if (e.key === 'Escape') g.phase = 'menu';
  };
  window.addEventListener('keydown', onKey);

  function drawCard(x: number, y: number, c: { suit: string; rank: string }) {
    ctx.save();
    ctx.fillStyle = '#f5f0e6';
    rr(ctx, x, y, 70, 100, 10);
    ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.stroke();
    const red = c.suit === '♥' || c.suit === '♦';
    ctx.fillStyle = red ? '#d33' : '#222';
    ctx.font = '900 24px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(c.rank, x + 8, y + 6);
    ctx.font = '900 34px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(c.suit, x + 35, y + 55);
    ctx.restore();
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 44px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = [
      'Blackjack: draw cards to get as close to 21 as possible without going over.',
      'The dealer draws to 17. A = 1 or 11, J/Q/K = 10.',
      '',
      'Controls:',
      '• Keyboard: H = hit, S = stand, Esc = menu.',
      '• Touch/mouse: tap Hit/Stand.',
      '',
      'Win +100 + hand value; push +50.',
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
    ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H);
    drawAnimeChar(ctx, spec, 260, 520, 180, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, spec, 1020, 520, 180, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff'; ctx.font = '900 24px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('You', 260, 620); ctx.fillText('Dealer', 1020, 620);

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      glowText(ctx, 'BLACKJACK', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.font = '600 20px system-ui'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`Best: ${g.best}`, W / 2, 240);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else {
      const s = g.s;
      s.player.cards.forEach((c, i) => drawCard(180 + i * 80, 300, c));
      s.dealer.cards.forEach((c, i) => {
        if (s.phase === 'play' && i === 1) {
          ctx.save(); ctx.fillStyle = '#444';
          rr(ctx, 880 + i * 80, 300, 70, 100, 10); ctx.fill(); ctx.restore();
        } else drawCard(880 + i * 80, 300, c);
      });
      ctx.font = '900 28px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(`You: ${handValue(s.player)}`, W / 2 - 200, 260);
      ctx.fillText(`Dealer: ${s.phase === 'play' ? '?' : handValue(s.dealer)}`, W / 2 + 200, 260);
      if (s.phase === 'play') {
        drawButton(ctx, hitBtn, 'Hit (H)', { active: true });
        drawButton(ctx, standBtn, 'Stand (S)', {});
      }
      if (s.phase === 'over') {
        glowText(ctx, s.result === 'win' ? 'WINS!' : s.result === 'lose' ? 'THUA!' : 'DRAW!', W / 2, 120, { size: 52, color: '#ffe27a' });
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    }

    drawButton(ctx, settingsBtn, '⚙️', {});
    ctx.restore();
    if (settingsOpen) drawSettingsPanel();
    parts.update(dt); parts.draw(ctx);
  });

  st.canvas.addEventListener('click', (ev) => {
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
    if (g.phase === 'play') {
      if (g.s.phase === 'play') {
        if (inRect(hitBtn, x, y)) { hit(g.s); if (settings.sound) sfx.tone(660, 0.07, 'square', 0.1); if (settings.haptic) vibrate(8); if (isBust(g.s.player)) finish(); }
        else if (inRect(standBtn, x, y)) { stand(g.s); finish(); if (settings.sound) sfx.tone(320, 0.1, 'triangle', 0.12); }
      }
      return;
    }
    if (g.phase === 'over') {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
    }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); fx.dispose(); st.destroy(); };
}