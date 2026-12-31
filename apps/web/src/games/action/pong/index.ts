// Table Tennis — play 1 person against the computer or 2 people on the same machine, touch 7 points to win.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../../engine/core';
import {
  FIELD_W, FIELD_H, BALL_R, PADDLE_W, PADDLE_H, PADDLE_X, WIN_SCORE,
  PongState, newPong, stepPong, aiDir, keyDir, ballSpeed, AI_LEVELS, aiParams, type AiLevel,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';

const W = 1280, H = 720;
const FX0 = (W - FIELD_W) / 2, FY0 = 120;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('pong');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.42, thr: 0.6, chroma: 0.16, scan: 0.02, grain: 0.04, vig: 0.18, sat: 1.12, con: 1.04 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    p: newPong(1),
    twoP: false,
    level: store.get<AiLevel>('pong:level', 'normal'),
    paused: false,
    serveT: 0,
    trail: [] as { x: number; y: number }[],
    flash: 0,
    shake: 0,
    wins: store.get<number>('pong:wins', 0),
    bestRally: store.get<number>('pong:rally', 0),
    newRally: false,
    ptrTarget: null as number | null,
    rallyT: 0,
    call: '',
    callT: 0,
  };

  const oneBtn: Rect = { x: W / 2 - 270, y: 392, w: 250, h: 64 };
  const twoBtn: Rect = { x: W / 2 + 20, y: 392, w: 250, h: 64 };
  const againBtn: Rect = { x: W / 2 - 240, y: 532, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 532, w: 220, h: 58 };
  const levelBtn = (i: number): Rect => ({ x: W / 2 - 315 + i * 160, y: 344, w: 148, h: 38 });

  function start(twoP: boolean) {
    g.twoP = twoP;
    g.p = newPong(Math.random() < 0.5 ? 1 : -1);
    g.paused = false;
    g.trail = [];
    g.flash = 0;
    g.shake = 0;
    g.newRally = false;
    g.ptrTarget = null;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14);
    sfx.tone(660, 0.09, 'triangle', 0.12, undefined, 0.09);
  }

  function finish() {
    g.phase = 'over';
    const p = g.p;
    const won = p.winner === 1 || g.twoP;
    if (p.winner === 1) {
      g.wins++;
      store.set('pong:wins', g.wins);
      recordScore('pong', p.s1 * 100 + p.rallies * 5);
    }
    if (p.rallies > g.bestRally) {
      g.bestRally = p.rallies;
      g.newRally = true;
      store.set('pong:rally', g.bestRally);
    }
    const notes = won ? [523, 659, 784, 1047] : [392, 330, 262];
    notes.forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.18, undefined, i * 0.11));
  }

  const stop = runLoop((dt, t) => {
    // ---------- input & update ----------
    if (g.phase === 'play') {
      if (st.pressed.has('p')) {
        g.phase = 'pause';
        sfx.tone(300, 0.06, 'sine', 0.1);
      }
      const p = g.p;
      // player left: W/S or arrow; 1P mouse drag/touch also controls the left racket
      let d1 = keyDir(st.keys, ['w', 'ArrowUp'], ['s', 'ArrowDown']);
      if (!g.twoP && st.ptr.down && st.ptr.x < W / 2 + 80) {
        g.ptrTarget = clamp(st.ptr.y - FY0 - PADDLE_H / 2, 0, FIELD_H - PADDLE_H);
      }
      if (g.ptrTarget !== null) {
        const diff = g.ptrTarget - p.left.y;
        if (Math.abs(diff) < 4 || d1 !== 0) g.ptrTarget = null;
        else d1 = diff > 0 ? 1 : -1;
      }
      const ap = aiParams(g.level);
      const d2 = g.twoP ? keyDir(st.keys, ['ArrowUp'], ['ArrowDown']) : aiDir(p, 'right', Math.random, ap.err);
      const before = p.serveT;
      const ev = stepPong(p, dt, d1, d2, Math.random, ap.speed);
      if (before > 0 && p.serveT <= 0) sfx.tone(440, 0.07, 'sine', 0.1);
      if (ev.wall) {
        sfx.tone(300, 0.04, 'square', 0.07);
        parts.burst(p.ball.x + FX0, p.ball.y + FY0, 5, { colors: ['#9fd0ff', '#fff'], speed: 140, size: 3, life: 0.3 });
      }
      if (ev.hit) {
        const smash = ev.smash !== 0;
        sfx.tone(smash ? (ev.hit === 1 ? 780 : 880) : ev.hit === 1 ? 520 : 600, 0.06, 'square', smash ? 0.14 : 0.11);
        g.flash = smash ? 0.2 : 0.12;
        if (smash) {
          g.shake = Math.max(g.shake, 0.14);
          g.call = 'SMASH!';
          g.callT = 0.8;
          sfx.noise(0.06, 0.08, 2200, 1.4);
        } else if (ev.rally > 0 && ev.rally % 5 === 0) {
          g.call = `RALLY x${ev.rally}!`;
          g.callT = 0.9;
          sfx.tone(900, 0.08, 'triangle', 0.1, 1200);
        }
        parts.burst(p.ball.x + FX0, p.ball.y + FY0, smash ? 18 : 10, {
          colors: ev.hit === 1 ? ['#3df5ff', '#bff8ff', '#fff'] : ['#ff7a59', '#ffd166', '#fff'],
          speed: smash ? 300 : 200, size: smash ? 4.6 : 3.6, life: 0.4,
        });
      }
      if (ev.scored) {
        g.shake = 0.2;
        g.rallyT = 0;
        sfx.tone(ev.scored === 1 ? 660 : 260, 0.16, 'triangle', 0.16, ev.scored === 1 ? 880 : 180);
        parts.burst(p.ball.x + FX0, clamp(p.ball.y, 0, FIELD_H) + FY0, 18, {
          colors: ev.scored === 1 ? ['#3df5ff', '#fff'] : ['#ff7a59', '#ffd166'],
          speed: 280, size: 4.2, life: 0.5,
        });
      }
      // shadow streak
      if (p.serveT <= 0) {
        g.trail.push({ x: p.ball.x, y: p.ball.y });
        if (g.trail.length > 14) g.trail.shift();
      } else {
        g.trail.length = 0;
      }
      if (p.over) finish();
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ')) g.phase = 'play';
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter') || st.pressed.has('1')) start(false);
      if (st.pressed.has('2')) start(true);
    } else if (g.phase === 'over') {
      if (st.pressed.has('r') || st.pressed.has(' ')) start(g.twoP);
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }
    if (g.phase === 'play' && st.pressed.has('Escape')) g.phase = 'menu';

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(oneBtn, c.x, c.y)) start(false);
        else if (inRect(twoBtn, c.x, c.y)) start(true);
        else {
          for (let i = 0; i < AI_LEVELS.length; i++) {
            if (inRect(levelBtn(i), c.x, c.y)) {
              g.level = AI_LEVELS[i].id;
              store.set('pong:level', g.level);
              sfx.unlock();
              sfx.tone(440 + i * 90, 0.06, 'triangle', 0.1);
            }
          }
        }
      } else if (g.phase === 'pause') {
        g.phase = 'play';
      } else if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) start(g.twoP);
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt);
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.callT > 0) g.callT = Math.max(0, g.callT - dt);
    if (g.phase === 'play' && g.p.serveT <= 0) g.rallyT += dt;
    parts.update(dt);

    // ---------- draw ----------
    ctx.save();
    if (g.shake > 0) {
      const k = g.shake / 0.2;
      ctx.translate((Math.random() - 0.5) * 10 * k, (Math.random() - 0.5) * 8 * k);
    }
    // background: stadium gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070b1c');
    bg.addColorStop(0.55, '#0b1530');
    bg.addColorStop(1, '#05070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    motes(ctx, W, H, t, { colors: ['#3df5ff', '#ff7a59', '#8fb7ff'], n: 30, seed: 7, rise: 10 });

    // yard frame
    glass(ctx, FX0 - 14, FY0 - 14, FIELD_W + 28, FIELD_H + 28, 22, {
      top: 'rgba(28,48,92,.55)', fill: 'rgba(8,14,32,.62)', bottom: 'rgba(4,8,20,.8)',
      border: 'rgba(110,180,255,.4)', glow: 'rgba(60,140,255,.2)', sheen: t, shadow: 30,
    });
    ctx.save();
    rr(ctx, FX0, FY0, FIELD_W, FIELD_H, 12);
    ctx.clip();
    ctx.fillStyle = 'rgba(10,22,48,.35)';
    ctx.fillRect(FX0, FY0, FIELD_W, FIELD_H);
    // midfield line
    ctx.strokeStyle = 'rgba(150,200,255,.3)';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 16]);
    ctx.beginPath();
    ctx.moveTo(FX0 + FIELD_W / 2, FY0 + 16);
    ctx.lineTo(FX0 + FIELD_W / 2, FY0 + FIELD_H - 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(FX0 + FIELD_W / 2, FY0 + FIELD_H / 2, 74, 0, TAU);
    ctx.strokeStyle = 'rgba(150,200,255,.18)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // shadow streak
    for (let i = 0; i < g.trail.length; i++) {
      const q = g.trail[i];
      const a = ((i + 1) / g.trail.length) * 0.34;
      ctx.fillStyle = `rgba(140,235,255,${a})`;
      ctx.beginPath();
      ctx.arc(q.x + FX0, q.y + FY0, BALL_R * (0.35 + 0.6 * (i / g.trail.length)), 0, TAU);
      ctx.fill();
    }
    drawPaddle(PADDLE_X, g.p.left.y, '#3df5ff', '#0a6c9a');
    drawPaddle(FIELD_W - PADDLE_X - PADDLE_W, g.p.right.y, '#ff7a59', '#9a2a1a');
    // ball
    if (g.p.serveT <= 0 || g.phase === 'pause') {
      const bx = g.p.ball.x + FX0, by = g.p.ball.y + FY0;
      ctx.save();
      ctx.shadowColor = '#9fefff';
      ctx.shadowBlur = 26;
      const bg2 = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, BALL_R);
      bg2.addColorStop(0, '#ffffff');
      bg2.addColorStop(0.6, '#d8f6ff');
      bg2.addColorStop(1, '#7fd8ff');
      ctx.fillStyle = bg2;
      ctx.beginPath();
      ctx.arc(bx, by, BALL_R, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else {
      // serve countdown
      const left = Math.max(0, g.p.serveT);
      ctx.save();
      ctx.globalAlpha = clamp(left / 0.45, 0, 1);
      glowText(ctx, 'SERVE', FX0 + FIELD_W / 2, FY0 + FIELD_H / 2 + 12, { size: 30, color: '#bfe9ff', glow: '#3df5ff', blur: 16 });
      ctx.restore();
    }
    ctx.restore();

    // scoreboard above
    drawHud();
    if (g.callT > 0 && g.call && g.phase === 'play') {
      ctx.save();
      ctx.globalAlpha = clamp(g.callT / 0.3, 0, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      glowText(ctx, g.call, W / 2, FY0 + 70 - (0.9 - g.callT) * 20, { size: 40, color: '#ffe9a8', glow: '#ff8a2a', blur: 20 });
      ctx.restore();
    }

    if (g.phase === 'menu') drawMenu(t);
    if (g.phase === 'pause') {
      ctx.fillStyle = 'rgba(3,6,16,.62)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 260, H / 2 - 130, 520, 250, 24, { top: 'rgba(40,66,120,.9)', fill: 'rgba(10,18,38,.92)', bottom: 'rgba(4,8,18,.96)', border: 'rgba(140,200,255,.55)', glow: 'rgba(80,150,255,.25)', sheen: t, shadow: 40 });
      glowText(ctx, '⏸ PAUSED', W / 2, H / 2 - 44, { size: 42, color: '#dff3ff', glow: '#6fb8ff', blur: 18 });
      ctx.fillStyle = '#b9c8ee';
      ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Press P or Space to continue · Esc for menu', W / 2, H / 2 + 8);
      ctx.fillStyle = '#7fc9ff';
      ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('W / S (or ↑ / ↓) · move the mouse to control the left paddle in 1-player mode', W / 2, H / 2 + 44);
    }
    if (g.phase === 'over') drawOver(t);
    if (g.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(g.flash / 0.12) * 0.08})`;
      ctx.fillRect(0, 0, W, H);
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.45);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    fx.render(t, { bloom: 0.42, chroma: 0.16, flash: 0, glitch: 0 });
    st.endFrame();
  });

  function drawPaddle(x: number, y: number, c1: string, c2: string) {
    const px = x + FX0, py = y + FY0;
    ctx.save();
    ctx.shadowColor = c1;
    ctx.shadowBlur = 22;
    const gr = ctx.createLinearGradient(px, py, px + PADDLE_W, py);
    gr.addColorStop(0, c1);
    gr.addColorStop(0.5, '#ffffff');
    gr.addColorStop(1, c2);
    ctx.fillStyle = gr;
    rr(ctx, px, py, PADDLE_W, PADDLE_H, 9);
    ctx.fill();
    ctx.restore();
  }

  function drawHud() {
    const p = g.p;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    glowText(ctx, String(p.s1), W / 2 - 90, 60, { size: 56, weight: 900, color: '#8feaff', glow: '#3df5ff', blur: 20 });
    glowText(ctx, String(p.s2), W / 2 + 90, 60, { size: 56, weight: 900, color: '#ffb199', glow: '#ff7a59', blur: 20 });
    ctx.fillStyle = 'rgba(160,200,255,.45)';
    ctx.font = `800 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(':', W / 2, 58);
    ctx.fillStyle = '#7fa6e0';
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.twoP ? 'PLAYER 1 · W/S' : 'YOU · W/S', W / 2 - 90, 100);
    ctx.fillText(g.twoP ? 'PLAYER 2 · ↑/↓' : 'CPU', W / 2 + 90, 100);
    // left/right indicator
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa9dd';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Wins: ${g.wins}`, 34, 34);
    ctx.fillText(`🔥 Longest rally: ${p.rallies}`, 34, 58);
    ctx.textAlign = 'right';
    ctx.fillText('First to 7 points wins · P pause', W - 34, 34);
    ctx.fillText(`Rally best: ${g.bestRally}`, W - 34, 58);
    // Current ball speed/support chain: bottom right corner of the court
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(140,175,230,.55)';
    ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(
      p.serveT <= 0 ? `Ball speed ${Math.round(ballSpeed(p.ball))} · Rally ${p.rallies}` : `Rally ${p.rallies}`,
      FX0 + FIELD_W - 18,
      FY0 + FIELD_H - 14,
    );
    ctx.restore();
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(3,6,16,.62)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, 330, 96, 620, 540, 26, {
      top: 'rgba(34,58,112,.9)', fill: 'rgba(8,16,36,.9)', bottom: 'rgba(4,8,18,.95)',
      border: 'rgba(130,200,255,.5)', glow: 'rgba(70,150,255,.25)', sheen: t, shadow: 46,
    });
    glowText(ctx, '🏓 TABLE TENNIS', W / 2, 176, { size: 56, color: '#eaf7ff', glow: '#4cc9ff', blur: 26 });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a9c4f5';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('First to 7 points wins · longer rallies speed the ball up', W / 2, 230);
    ctx.fillStyle = '#8fa9dd';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('W / S (or ↑ / ↓) — move mouse in 1-player mode', W / 2, 262);
    ctx.fillText('2-player mode: player 1 uses W/S, player 2 uses ↑/↓', W / 2, 288);
    ctx.fillStyle = '#7fd0ff';
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Beat the AI: ${g.wins} games   ·   🔥 Rally best: ${g.bestRally}`, W / 2, 324);
    AI_LEVELS.forEach((lv, i) => {
      drawButton(ctx, levelBtn(i), `🤖 ${lv.label}`, { active: g.level === lv.id, hover: inRect(levelBtn(i), st.ptr.x, st.ptr.y), size: 15, color: ['#2b3a8a', '#4a63e8'] });
    });
    drawButton(ctx, oneBtn, '🤖 1 player vs AI', { hover: inRect(oneBtn, st.ptr.x, st.ptr.y), color: ['#0f6fa8', '#2bb8ff'], size: 20 });
    drawButton(ctx, twoBtn, '👥 2 players', { hover: inRect(twoBtn, st.ptr.x, st.ptr.y), color: ['#a8431f', '#ff8a4c'], size: 20 });
    ctx.fillStyle = '#6f84b5';
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Shortcuts: Space / 1 — play vs AI · 2 — 2 players', W / 2, 506);
    ctx.fillStyle = '#94a9d6';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Hitting the paddle edge angles the ball; hitting the center sends it straight.', W / 2, 574);
    ctx.fillText('Don’t let the ball leave the court on your side!', W / 2, 600);
  }

  function drawOver(t: number) {
    const p = g.p;
    const win = p.winner === 1;
    ctx.fillStyle = 'rgba(3,6,16,.66)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 320, H / 2 - 210, 640, 430, 26, {
      top: win ? 'rgba(88,64,20,.9)' : 'rgba(70,26,34,.9)', fill: 'rgba(10,12,24,.92)', bottom: 'rgba(5,6,12,.96)',
      border: win ? 'rgba(255,210,100,.7)' : 'rgba(255,130,150,.6)', glow: win ? 'rgba(255,200,90,.4)' : 'rgba(255,90,120,.3)',
      sheen: t, shadow: 40,
    });
    const title = g.twoP
      ? p.winner === 1 ? '🏆 PLAYER 1 WINS!' : '🏆 PLAYER 2 WINS!'
      : win ? '🏆 YOU WIN!' : '😵 CPU WINS!';
    glowText(ctx, title, W / 2, H / 2 - 122, { size: 46, color: win || g.twoP ? '#ffd166' : '#ff9fb0', glow: win || g.twoP ? '#ffb020' : '#ff5a7a', blur: 24 });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f2ff';
    ctx.font = `900 54px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${p.s1} : ${p.s2}`, W / 2, H / 2 - 36);
    ctx.fillStyle = '#a9c4f5';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Longest rally this game: ${p.rallies}`, W / 2, H / 2 + 4);
    ctx.fillStyle = g.newRally ? '#7dffb2' : '#8fa9dd';
    ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newRally ? `🔥 NEW RALLY RECORD: ${g.bestRally}` : `🔥 Rally best: ${g.bestRally}  ·  🏆 Beat the AI: ${g.wins}`, W / 2, H / 2 + 36);
    drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#0f6fa8', '#2bb8ff'], size: 20 });
    drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#2b3a8a', '#4a63e8'], size: 20 });
    ctx.fillStyle = '#6f84b5';
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('R / Space — play again · Esc — main menu', W / 2, H / 2 + 118);
  }

  return () => { stop(); fx.dispose(); st.destroy(); };
}
