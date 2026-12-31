import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, drawPauseOverlay, fmt, clamp, TAU } from '../../../engine/core';
import { newState, playRound, finalWinner, ROUNDS, DiceState } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';

const W = 1280, H = 720;

const SETTINGS_KEY = 'dice:settings';
interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('dice:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}
function vibrate(ms: number) { try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ } }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('dice');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.35, thr: 0.62, chroma: 0.12, scan: 0.02, grain: 0.04, vig: 0.17, sat: 1.12, con: 1.04 });
  const parts = new Particles();
  const animeSpec = ANIME_PRESETS.find((p) => p.id === 'gta-civilian')!;

  const settings = loadSettings();
  function saveSettings() { store.set(SETTINGS_KEY, settings); }

  type Phase = 'menu' | 'play' | 'over' | 'help';
  const g = { phase: 'menu' as Phase, s: newState(), best: store.get<number>('dice:best', 0), newBest: false, shake: 0, seenHelp: store.get<boolean>('dice:seenHelp', false) };
  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 590, w: 180, h: 44 };
  const againBtn: Rect = { x: W / 2 - 240, y: 512, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 220, h: 58 };
  const rollBtn: Rect = { x: W / 2 - 140, y: 560, w: 280, h: 64 };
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
    store.set('dice:seenHelp', true);
    g.phase = 'play';
    sfx.tone(520, 0.09, 'triangle', 0.14);
  }
  function finish() {
    g.phase = 'over';
    const sc = g.s.playerScore * 10 + (finalWinner(g.s) === 'player' ? 50 : 0);
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('dice:best', sc); }
    recordScore('dice', sc);
    if (settings.sound) sfx.tone(392, 0.16, 'triangle', 0.2);
    if (settings.haptic) vibrate(30);
  }
  function roll() {
    if (g.phase !== 'play' || g.s.over) return;
    playRound(g.s);
    if (settings.sound) sfx.tone(660, 0.08, 'square', 0.12);
    if (settings.particles) parts.burst(W / 2, 360, 12, { colors: ['#ffe27a', '#4de2ff'], speed: 200, life: 0.5, size: 4 });
    if (settings.haptic) vibrate(10);
    if (g.s.over) finish();
  }

  function drawDie(x: number, y: number, v: number, size: number) {
    ctx.save();
    ctx.fillStyle = '#f5f0e6';
    rr(ctx, x - size / 2, y - size / 2, size, size, 12);
    ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#222';
    const offs = [-size * 0.25, 0, size * 0.25];
    const pips: Record<number, [number, number][]> = {
      1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]],
      4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
      6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
    };
    for (const [a, b] of pips[v] ?? []) {
      ctx.beginPath();
      ctx.arc(x + offs[a] - size * 0.125, y + offs[b] - size * 0.125, size * 0.09, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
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
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); roll(); }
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
      '5 rounds. Press “Roll dice“ for both sides to roll.',
      'Higher roll wins the round; a tie scores nothing.',
      '',
      'Controls:',
      '• Keyboard: Enter/Space = roll, H = help, Esc = menu.',
      '• Touch/mouse: tap Roll.',
      '',
      'Score = rounds won×10 + (match won? 50 : 0).',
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
    ctx.save();
    const bg = ctx.createLinearGradient(0, 0, H, 0); // placeholder
    const bg2 = ctx.createLinearGradient(0, 0, 0, H); bg2.addColorStop(0, '#0b1020'); bg2.addColorStop(1, '#1a2340'); ctx.fillStyle = bg2; ctx.fillRect(0, 0, W, H);
    drawAnimeChar(ctx, animeSpec, 260, 520, 180, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, animeSpec, 1020, 520, 180, { pose: 'idle', facing: 'left', t, cache: false });
    ctx.fillStyle = '#fff'; ctx.font = '900 28px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('You', 260, 620); ctx.fillText('CPU', 1020, 620);

    if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'menu') {
      glowText(ctx, 'DICE DUEL', W / 2, 180, { size: 56, color: '#ffe27a' });
      ctx.font = '600 20px system-ui'; ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`Best: ${g.best}`, W / 2, 230);
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'play') {
      const s = g.s;
      ctx.font = '900 36px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(`Match ${Math.min(s.round + 1, ROUNDS)}/${ROUNDS}`, W / 2, 120);
      ctx.font = '700 24px system-ui';
      ctx.fillText(`You ${s.playerScore} : ${s.aiScore} CPU`, W / 2, 160);
      if (s.last) {
        drawDie(420, 360, s.last.player, 150);
        drawDie(860, 360, s.last.ai, 150);
        ctx.font = '900 40px system-ui';
        ctx.fillStyle = s.last.winner === 'player' ? '#7dffb2' : s.last.winner === 'ai' ? '#ff9fb0' : '#ffe27a';
        ctx.fillText(s.last.winner === 'player' ? 'You win the round!' : s.last.winner === 'ai' ? 'AI wins the round!' : 'Draw!', W / 2, 260);
      } else {
        ctx.font = '600 22px system-ui'; ctx.fillStyle = '#cfd8ff';
        ctx.fillText('Press “Roll dice“ to start', W / 2, 360);
      }
      if (!s.over) drawButton(ctx, rollBtn, '🎲 Roll dice', { active: true });
      else {
        ctx.font = '900 44px system-ui'; ctx.fillStyle = '#ffe27a';
        ctx.fillText(finalWinner(s) === 'player' ? '🏆 You win!' : finalWinner(s) === 'ai' ? 'AI wins!' : 'Draw!', W / 2, 470);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else if (g.phase === 'over') {
      glowText(ctx, 'GAME OVER', W / 2, 180, { size: 56, color: '#ffe27a' });
      ctx.font = '700 28px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(`You ${g.s.playerScore} : ${g.s.aiScore} CPU`, W / 2, 260);
      ctx.fillText(g.newBest ? 'New best!' : `Best: ${g.best}`, W / 2, 310);
      drawButton(ctx, againBtn, 'Play again', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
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
      if (!g.s.over && inRect(rollBtn, x, y)) roll();
      else if (g.s.over) {
        if (inRect(againBtn, x, y)) start();
        else if (inRect(menuBtn, x, y)) g.phase = 'menu';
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