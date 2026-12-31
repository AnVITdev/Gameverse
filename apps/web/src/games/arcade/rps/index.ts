import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore } from '../../../engine/core';
import { newState, playRound, finalWinner, RpsState, Choice, type AiLevel } from './logic';

const W = 1280, H = 720;
const SETTINGS_KEY = 'rps:settings';

interface Settings { sound: boolean; motion: boolean; particles: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('rps:settings', {});
  return { sound: d.sound !== false, motion: d.motion !== false, particles: d.particles !== false, haptic: d.haptic !== false };
}

function vibrate(ms: number) {
  try { (navigator as any)?.vibrate?.(ms); } catch { /* noop */ }
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('rps');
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
    s: newState(Date.now() & 0x7fffffff, 5, (store.get<string>('rps:difficulty', 'normal') as AiLevel)),
    difficulty: (store.get<string>('rps:difficulty', 'normal') as AiLevel),
    best: store.get<number>('rps:best', 0),
    newBest: false,
    shake: 0,
    pulse: 0,
    showHelp: store.get<boolean>('rps:seenHelp', false) === false,
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const helpBtn: Rect = { x: W / 2 - 90, y: 575, w: 180, h: 44 };
  const rockBtn: Rect = { x: 250, y: 420, w: 230, h: 76 };
  const paperBtn: Rect = { x: 525, y: 420, w: 230, h: 76 };
  const scissorsBtn: Rect = { x: 800, y: 420, w: 230, h: 76 };
  const againBtn: Rect = { x: W / 2 - 250, y: 512, w: 230, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 230, h: 58 };
  const settingsBtn: Rect = { x: W - 170, y: 18, w: 150, h: 40 };
  const diffBtn: Rect = { x: W / 2 - 110, y: 300, w: 220, h: 44 };

  // settings panel rects
  const sndBtn: Rect = { x: W / 2 - 260, y: 280, w: 220, h: 48 };
  const motBtn: Rect = { x: W / 2 + 40, y: 280, w: 220, h: 48 };
  const parBtn: Rect = { x: W / 2 - 260, y: 340, w: 220, h: 48 };
  const hapBtn: Rect = { x: W / 2 + 40, y: 340, w: 220, h: 48 };
  const closeBtn: Rect = { x: W / 2 - 90, y: 420, w: 180, h: 48 };

  let settingsOpen = false;

  function start() {
    g.s = newState(Date.now() & 0x7fffffff, 5, g.difficulty);
    g.newBest = false;
    g.shake = 0;
    g.pulse = 0;
    g.phase = 'play';
    if (g.showHelp) { g.phase = 'help'; }
    sfx.unlock();
  }
  function closeHelp() {
    g.showHelp = false;
    store.set('rps:seenHelp', true);
    g.phase = 'play';
  }
  function finish() {
    g.phase = 'over';
    const sc = g.s.playerScore * 20 + (finalWinner(g.s) === 'player' ? 100 : 0);
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('rps:best', sc); }
    recordScore('rps', sc);
  }

  function doChoice(choice: Choice) {
    if (g.phase !== 'play') return;
    const s = g.s as RpsState;
    if (s.over) return;
    const r = playRound(s, choice);
    if (settings.sound) sfx.tone(r.result === 'win' ? 660 : r.result === 'lose' ? 220 : 440, 0.1, r.result === 'win' ? 'triangle' : r.result === 'lose' ? 'sawtooth' : 'sine', 0.16);
    if (settings.particles) {
      const cx = W / 2, cy = 260;
      const cols = r.result === 'win' ? ['#7dffb2', '#ffe27a', '#4de2ff'] : r.result === 'lose' ? ['#ff9fb0', '#ff6b6b'] : ['#cfd8ff', '#9fb4ff'];
      parts.burst(cx, cy, r.result === 'win' ? 26 : 14, { colors: cols, speed: r.result === 'win' ? 280 : 180, life: 0.7, size: 5 });
    }
    if (settings.motion) {
      g.shake = r.result === 'win' ? 10 : r.result === 'lose' ? 6 : 3;
      g.pulse = 1;
    }
    if (settings.haptic) vibrate(r.result === 'win' ? 40 : r.result === 'lose' ? 20 : 10);
    if (s.over) setTimeout(() => { if (g.phase === 'play') finish(); }, 700);
  }

  const label: Record<Choice, string> = { rock: '✊ Rock', paper: '✋ Bao', scissors: '✌️ Scissors' };
  const iconOnly: Record<Choice, string> = { rock: '✊', paper: '✋', scissors: '✌️' };

  const onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (settingsOpen) {
      if (k === 'escape') { settingsOpen = false; }
      return;
    }
    if (g.phase === 'help') {
      if (k === 'enter' || k === ' ' || k === 'escape') { e.preventDefault(); closeHelp(); }
      return;
    }
    if (g.phase === 'menu') {
      if (k === 'enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k === 'h') { e.preventDefault(); g.phase = 'help'; g.showHelp = true; }
      return;
    }
    if (g.phase === 'over') {
      if (k === 'enter' || k === ' ') { e.preventDefault(); start(); }
      else if (k === 'escape') { e.preventDefault(); g.phase = 'menu'; }
      return;
    }
    if (g.phase === 'play') {
      const s = g.s as RpsState;
      if (s.over) {
        if (k === 'enter' || k === ' ') { e.preventDefault(); start(); }
        else if (k === 'escape') { e.preventDefault(); g.phase = 'menu'; }
        return;
      }
      if (k === '1' || k === 'r') doChoice('rock');
      else if (k === '2' || k === 'p') doChoice('paper');
      else if (k === '3' || k === 's') doChoice('scissors');
      else if (k === 'h') { g.phase = 'help'; g.showHelp = true; }
      else if (k === 'escape') g.phase = 'menu';
    }
  };
  window.addEventListener('keydown', onKey);

  function drawSettingsPanel() {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = '900 36px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Settings', W / 2, 220);
    ctx.font = '600 18px system-ui';
    ctx.fillStyle = '#cfd8ff';
    ctx.fillText('Accessibility options — saved automatically', W / 2, 250);
    const tog = (r: Rect, on: boolean, label: string) => {
      drawButton(ctx, r, `${label}: ${on ? 'On' : 'Off'}`, { active: on });
    };
    tog(sndBtn, settings.sound, '🔊 Sound');
    tog(motBtn, settings.motion, '📳 Screen shake');
    tog(parBtn, settings.particles, '✨ Particles');
    tog(hapBtn, settings.haptic, '📱 Rung tay');
    drawButton(ctx, closeBtn, 'Close', { active: true });
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 44px system-ui';
    ctx.fillText('How to play', W / 2, 140);
    ctx.fillStyle = '#fff';
    ctx.font = '600 22px system-ui';
    const lines = [
      'Rock Paper Scissors, 5 rounds. Rock beats Scissors, Paper beats Rock, Scissors beats Paper.',
      'Ties score nothing. The higher score wins.',
      '',
      'Controls:',
      '• Keyboard: 1/R = Rock, 2/P = Paper, 3/S = Scissors, H = help, Esc = menu.',
      '• Touch/mouse: tap the Rock/Paper/Scissors button.',
      '',
      'Tip: watch the AI’s history to predict its pattern.',
      'Settings (top right): sound, screen shake, particles, haptics.',
    ];
    let y = 200;
    for (const ln of lines) { ctx.fillText(ln, W / 2, y); y += 30; }
    drawButton(ctx, closeBtn, 'Start (Enter)', { active: true });
  }

  const stop = runLoop((dt) => {
    g.shake = Math.max(0, g.shake - dt * 20);
    g.pulse = Math.max(0, g.pulse - dt * 3);
    const sx = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    const sy = settings.motion && g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    ctx.save();
    ctx.translate(sx, sy);
    const bg2 = ctx.createLinearGradient(0, 0, 0, H);
    bg2.addColorStop(0, '#0b1020'); bg2.addColorStop(1, '#1a2340');
    ctx.fillStyle = bg2;
    ctx.fillRect(-10, -10, W + 20, H + 20);

    ctx.textAlign = 'center';
    if (g.phase === 'menu') {
      ctx.font = '900 56px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 24;
      ctx.fillText('ROCK PAPER SCISSORS', W / 2, 170);
      ctx.shadowBlur = 0;
      ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText(`5 rounds · Rock beats Scissors · Paper beats Rock · Scissors beats Paper`, W / 2, 230);
      ctx.font = '600 18px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#9fb4ff';
      ctx.fillText('Keys 1/2/3 or R/P/S · tap a button · H help', W / 2, 270);
      ctx.fillStyle = '#ffe27a';
      ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`🏆 Best: ${g.best} points`, W / 2, 340);
      const diffLabel = g.difficulty === 'easy' ? 'Easy' : g.difficulty === 'hard' ? 'Hard' : 'Normal';
      drawButton(ctx, diffBtn, `Difficulty: ${diffLabel}`, { active: true });
      drawButton(ctx, startBtn, '▶ Play now', { active: true });
      drawButton(ctx, helpBtn, '❓ Help', {});
    } else if (g.phase === 'help') {
      drawHelp();
    } else if (g.phase === 'play') {
      const s = g.s as RpsState;
      ctx.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(`Match ${Math.min(s.round + 1, s.maxRounds)}/${s.maxRounds}`, W / 2, 90);
      ctx.font = '700 24px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#9fb4ff';
      ctx.fillText(`You ${s.playerScore}  :  ${s.aiScore} CPU   ·   Draws ${s.draws}`, W / 2, 130);
      ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#7dffb2';
      ctx.fillText(`Difficulty: ${s.aiLevel}  ·  Win streak: ${s.streak} (best ${s.maxStreak})`, W / 2, 160);
      if (s.last) {
        const sc = s.last.result === 'win' ? '#7dffb2' : s.last.result === 'lose' ? '#ff9fb0' : '#ffe27a';
        ctx.font = '900 40px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = sc;
        ctx.fillText(`${label[s.last.player]}  vs  ${label[s.last.ai]}`, W / 2, 250);
        ctx.font = '800 28px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillText(s.last.result === 'win' ? '✅ You win this round!' : s.last.result === 'lose' ? '❌ AI wins this round!' : '🤝 Draw!', W / 2, 300);
      } else {
        ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#cfd8ff';
        ctx.fillText('Pick Rock / Paper / Scissors', W / 2, 260);
      }
      if (!s.over) {
        const sc = 1 + g.pulse * 0.06;
        ctx.save();
        ctx.translate(rockBtn.x + rockBtn.w / 2, rockBtn.y + rockBtn.h / 2);
        ctx.scale(sc, sc);
        ctx.translate(-(rockBtn.x + rockBtn.w / 2), -(rockBtn.y + rockBtn.h / 2));
        drawButton(ctx, rockBtn, '✊ Rock  (1)', { active: true });
        ctx.restore();
        drawButton(ctx, paperBtn, '✋ Bao  (2)', { active: true });
        drawButton(ctx, scissorsBtn, '✌️ Scissors  (3)', { active: true });
      } else {
        ctx.font = '900 46px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(finalWinner(s) === 'player' ? '🏆 You win!' : finalWinner(s) === 'ai' ? 'AI wins!' : 'Overall draw!', W / 2, 360);
        drawButton(ctx, againBtn, 'Play again', { active: true });
        drawButton(ctx, menuBtn, 'Menu', {});
      }
    } else {
      ctx.font = '900 52px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#ffe27a';
      ctx.fillText('GAME OVER', W / 2, 180);
      ctx.font = '700 30px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(`You ${g.s.playerScore} : ${g.s.aiScore} CPU`, W / 2, 260);
      ctx.fillText(`Best win streak: ${g.s.maxStreak}`, W / 2, 295);
      ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${g.best}`, W / 2, 330);
      drawButton(ctx, againBtn, 'Play again', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    // settings button
    drawButton(ctx, settingsBtn, '⚙️', {});

    ctx.restore();
    if (settingsOpen) drawSettingsPanel();
    if (g.phase === 'help') { /* already drawn */ }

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
      else if (inRect(closeBtn, x, y)) { settingsOpen = false; }
      return;
    }
    if (inRect(settingsBtn, x, y)) { settingsOpen = true; return; }
    if (g.phase === 'help') {
      if (inRect(closeBtn, x, y)) closeHelp();
      return;
    }
    if (g.phase === 'menu') {
      if (inRect(diffBtn, x, y)) {
        const order: AiLevel[] = ['easy', 'normal', 'hard'];
        const i = order.indexOf(g.difficulty);
        g.difficulty = order[(i + 1) % order.length];
        store.set('rps:difficulty', g.difficulty);
      }
      else if (inRect(startBtn, x, y)) start();
      else if (inRect(helpBtn, x, y)) { g.phase = 'help'; g.showHelp = true; }
      return;
    }
    if (g.phase === 'play') {
      const s = g.s as RpsState;
      if (s.over) {
        if (inRect(againBtn, x, y)) start();
        else if (inRect(menuBtn, x, y)) g.phase = 'menu';
        return;
      }
      if (inRect(rockBtn, x, y)) doChoice('rock');
      else if (inRect(paperBtn, x, y)) doChoice('paper');
      else if (inRect(scissorsBtn, x, y)) doChoice('scissors');
      return;
    }
    if (g.phase === 'over') {
      if (inRect(againBtn, x, y)) start();
      else if (inRect(menuBtn, x, y)) g.phase = 'menu';
    }
  });

  return () => { window.removeEventListener('keydown', onKey); stop(); st.destroy(); };
}