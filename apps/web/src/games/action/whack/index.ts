// Smash the Mouse — the mouse pops out of the hole, hitting it wins chain points for 45 seconds.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, drawPauseOverlay, fmt, clamp, TAU,
} from '../../../engine/core';
import {
  HOLES, newState, WhackState, stepWhack, whack, timeLeft, DURATION, accuracy, rankFor, Mole,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const CELL_W = 180, CELL_H = 160;
const OX = (W - 3 * CELL_W) / 2, OY = 172;
const HOLE_RX = 66, HOLE_RY = 30;

interface FloatText { x: number; y: number; text: string; t: number; color: string; }

function holeCenter(i: number) {
  return { x: OX + ((i % 3) + 0.5) * CELL_W, y: OY + (Math.floor(i / 3) + 0.5) * CELL_H };
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('whack');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.62, chroma: 0.18, scan: 0.02, grain: 0.04, vig: 0.17, sat: 1.12, con: 1.04 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newState(),
    floats: [] as FloatText[],
    hammer: null as { x: number; y: number; t: number } | null,
    shake: 0,
    flashGold: 0,
    best: store.get<number>('whack:best', 0),
    newBest: false,
    bestCombo: store.get<number>('whack:combo', 0),
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 240, y: 512, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 220, h: 58 };

  function start() {
    g.s = newState();
    g.floats = [];
    g.hammer = null;
    g.shake = 0;
    g.flashGold = 0;
    g.newBest = false;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14);
  }

  function finish() {
    g.phase = 'over';
    const sc = g.s.score;
    g.newBest = sc > g.best;
    if (g.newBest) {
      g.best = sc;
      store.set('whack:best', sc);
    }
    if (g.s.bestCombo > g.bestCombo) {
      g.bestCombo = g.s.bestCombo;
      store.set('whack:combo', g.bestCombo);
    }
    recordScore('whack', sc);
    sfx.tone(392, 0.16, 'triangle', 0.2);
    sfx.tone(523, 0.16, 'triangle', 0.2, undefined, 0.14);
    sfx.tone(659, 0.28, 'triangle', 0.2, undefined, 0.28);
  }

  function hitHole(hole: number, px: number, py: number) {
    const r = whack(g.s, hole);
    g.hammer = { x: px, y: py, t: 0.16 };
    if (r.bomb) {
      g.shake = 0.28;
      g.floats.push({ x: px, y: py - 30, text: '💥 BOM! −20', t: 0.9, color: '#ff7a59' });
      parts.burst(px, py, 28, { colors: ['#ff7a59', '#ffd166', '#555', '#fff'], speed: 320, size: 5, life: 0.6 });
      sfx.tone(110, 0.22, 'sawtooth', 0.18, 50);
      sfx.noise(0.2, 0.16, 400, 0.8);
      return;
    }
    if (r.hit) {
      if (r.fever) {
        g.flashGold = 0.35;
        g.floats.push({ x: W / 2, y: 150, text: '🔥 FEVER x2 POINTS!', t: 1.2, color: '#ffb020' });
        sfx.tone(660, 0.12, 'triangle', 0.16);
        sfx.tone(990, 0.2, 'triangle', 0.16, undefined, 0.09);
      }
      g.floats.push({ x: px, y: py - 30, text: `+${r.points}`, t: 0.8, color: r.kind === 'gold' ? '#ffe27a' : '#7dffb2' });
      parts.burst(px, py, r.kind === 'gold' ? 26 : 16, {
        colors: r.kind === 'gold' ? ['#ffe27a', '#ffb020', '#fff'] : ['#ffd166', '#c98a4b', '#fff'],
        speed: 240, size: 4.5, life: 0.5,
      });
      sfx.tone(r.kind === 'gold' ? 980 : 620 + Math.min(g.s.combo, 8) * 35, 0.07, 'square', 0.12);
      if (r.kind === 'gold') {
        g.flashGold = 0.25;
        sfx.tone(1320, 0.12, 'triangle', 0.14, undefined, 0.06);
      }
    } else {
      g.shake = 0.16;
      g.floats.push({ x: px, y: py - 20, text: 'miss', t: 0.55, color: '#ff9fb0' });
      sfx.tone(160, 0.07, 'square', 0.06);
    }
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') {
      const ev = stepWhack(g.s, dt);
      for (const h of ev.spawned) {
        const m = g.s.moles[h];
        if (m && m.kind === 'gold') sfx.tone(880, 0.05, 'sine', 0.06);
      }
      if (g.s.over) finish();
    }
    if (g.hammer) {
      g.hammer.t -= dt;
      if (g.hammer.t <= 0) g.hammer = null;
    }
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.flashGold > 0) g.flashGold = Math.max(0, g.flashGold - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      g.floats[i].t -= dt;
      if (g.floats[i].t <= 0) g.floats.splice(i, 1);
    }
    parts.update(dt);

    if (g.phase === 'play' && st.pressed.has('p')) g.phase = 'pause';
    else if (g.phase === 'pause' && (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape'))) g.phase = 'play';
    else if (st.pressed.has('Escape')) g.phase = 'menu';
    if (g.phase === 'menu' && (st.pressed.has(' ') || st.pressed.has('Enter'))) start();
    if (g.phase === 'over' && (st.pressed.has('r') || st.pressed.has(' '))) start();

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) start();
        continue;
      }
      if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      let found = -1;
      for (let i = 0; i < HOLES; i++) {
        const h = holeCenter(i);
        const dx = c.x - h.x, dy = c.y - (h.y + 6);
        if (dx * dx + dy * dy <= 64 * 64) { found = i; break; }
      }
      if (found >= 0) hitHole(found, c.x, c.y);
    }

    ctx.save();
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.56 });
    motes(ctx, W, H, t, { colors: ['#ffe27a', '#9fe6a0', '#ffd166'], n: 32, seed: 5, rise: 9 });
    if (g.flashGold > 0) {
      ctx.fillStyle = `rgba(255,220,100,${(g.flashGold / 0.25) * 0.12})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.3)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, 300, 92, 680, 556, 26, { top: 'rgba(46,64,40,.9)', fill: 'rgba(12,20,16,.88)', bottom: 'rgba(5,10,8,.94)', border: 'rgba(180,255,140,.45)', glow: 'rgba(140,230,90,.22)', sheen: t, shadow: 44 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const tg = ctx.createLinearGradient(0, 132, 0, 194);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.5, '#dcffb0');
      tg.addColorStop(1, '#9be85a');
      ctx.save();
      ctx.shadowColor = '#9be85a';
      ctx.shadowBlur = 26;
      ctx.fillStyle = tg;
      ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🔨 WHACK-A-MOLE', W / 2, 186);
      ctx.restore();
      ctx.fillStyle = '#d6e8c9';
      ctx.font = `500 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Moles pop out of holes — hit faster for more points.', W / 2, 234);
      ctx.fillStyle = '#93b08a';
      ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('45 seconds · golden mole 50 points · avoid bombs 💣 · 8-hit streak triggers FEVER x2 points.', W / 2, 264);
      // 3 small rules
      const cards: [string, string, string][] = [
        ['🐭', 'Normal mole', '10 points × streak'],
        ['✨', 'Golden mole', '50 points, pops faster'],
        ['💣', 'Bomb', 'Streak 8 → FEVER x2 points'],
      ];
      for (let i = 0; i < 3; i++) {
        const x = 348 + i * 200;
        rr(ctx, x, 300, 184, 118, 16);
        ctx.fillStyle = 'rgba(255,255,255,.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(180,255,140,.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = `30px system-ui, sans-serif`;
        ctx.fillText(cards[i][0], x + 92, 342);
        ctx.fillStyle = '#e8f6dd';
        ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(cards[i][1], x + 92, 372);
        ctx.fillStyle = '#9ab38f';
        ctx.font = `500 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(cards[i][2], x + 92, 394);
      }
      drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#3a8a2a', '#7ad83a'], size: 23 });
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🏆 Best: ${fmt(g.best) || '—'}   ·   🔥 Best streak: x${g.bestCombo || 0}`, W / 2, 608);
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Use mouse / tap to hit · Space to start · Esc for menu', W / 2, 636);
    } else {
      // ---------- HUD ----------
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('🔨 WHACK-A-MOLE', 54, 50);
      const left = timeLeft(g.s);
      const frac = clamp(left / DURATION, 0, 1);
      const bx = 54, by = 68, bw = 360, bh = 12;
      rr(ctx, bx, by, bw, bh, 6);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fill();
      rr(ctx, bx, by, Math.max(bh, bw * frac), bh, 6);
      const barCol = frac > 0.5 ? '#7ad83a' : frac > 0.2 ? '#ffd166' : '#ff6b6b';
      ctx.fillStyle = barCol;
      ctx.shadowColor = barCol;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#cfe0c4';
      ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${left.toFixed(1)}s`, bx + bw + 14, by + 12);
      // midpoint
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(fmt(g.s.score), W / 2, 58);
      ctx.fillStyle = '#9ab38f';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('SCORE', W / 2, 82);
      // right chain
      ctx.textAlign = 'right';
      const mult = 1 + Math.min(g.s.combo, 10) * 0.25;
      ctx.fillStyle = g.s.combo >= 2 ? '#ffd166' : '#9ab38f';
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🔥 Streak x${g.s.combo}  (×${mult.toFixed(2).replace(/0$/, '')})`, W - 112, 60);
      if (g.s.feverT > 0) {
        ctx.fillStyle = '#ffb020';
        ctx.font = `900 18px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`FEVER x2  ${g.s.feverT.toFixed(1)}s`, W - 112, 86);
      } else {
        ctx.fillStyle = '#9ab38f';
        ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`🏆 Best: ${fmt(g.best) || '—'}`, W - 112, 86);
      }

      // ---------- mouse cave table ----------
      const shakeX = g.shake > 0 ? Math.sin(g.shake * 100) * 4 * (g.shake / 0.16) : 0;
      ctx.save();
      ctx.translate(shakeX, 0);
      rr(ctx, OX - 26, OY - 8, 3 * CELL_W + 52, 3 * CELL_H + 24, 28);
      const bg = ctx.createLinearGradient(0, OY, 0, OY + 3 * CELL_H);
      bg.addColorStop(0, 'rgba(34,58,34,.82)');
      bg.addColorStop(1, 'rgba(18,34,22,.9)');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,230,120,.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < HOLES; i++) {
        const h = holeCenter(i);
        const hx = h.x, hy = h.y + 26;
        // grass shadows around the cave
        ctx.beginPath();
        ctx.ellipse(hx, hy + 6, HOLE_RX + 16, HOLE_RY + 10, 0, 0, TAU);
        ctx.fillStyle = 'rgba(120,180,90,.22)';
        ctx.fill();
        // hang
        ctx.beginPath();
        ctx.ellipse(hx, hy, HOLE_RX, HOLE_RY, 0, 0, TAU);
        const hg = ctx.createRadialGradient(hx, hy + 6, 4, hx, hy, HOLE_RX);
        hg.addColorStop(0, '#05070a');
        hg.addColorStop(1, '#241a10');
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.55)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(hx, hy + 3, HOLE_RX, HOLE_RY, 0, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = 'rgba(200,150,90,.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        const m: Mole | null = g.s.moles[i];
        if (m) {
          const hit = m.hitAt !== null;
          const hitAge = hit ? g.s.elapsed - (m.hitAt as number) : 0;
          const rise = hit ? 0 : clamp(m.age / 0.11, 0, 1);
          const drop = hit ? clamp(hitAge / 0.28, 0, 1) : 0;
          const sunk = clamp((m.up < 0.16 && !hit ? 1 - m.up / 0.16 : 0), 0, 1);
          const vis = rise * (1 - drop) * (1 - sunk);
          if (vis > 0.02) {
            const my = hy - vis * 44;
            ctx.save();
            // Mouse body (covers only the bottom part of the cave edge, the top part sticks out completely)
            ctx.beginPath();
            ctx.rect(hx - 90, hy - 170, 180, 170 + HOLE_RY - 6);
            ctx.clip();
            const gold = m.kind === 'gold';
            const bomb = m.kind === 'bomb';
            const body = ctx.createLinearGradient(0, my - 50, 0, my + 40);
            if (bomb) {
              body.addColorStop(0, '#8a94a8');
              body.addColorStop(0.45, '#2c3345');
              body.addColorStop(1, '#0c0f18');
            } else if (gold) {
              body.addColorStop(0, '#fff3a8');
              body.addColorStop(0.5, '#ffd23d');
              body.addColorStop(1, '#b87a10');
            } else {
              body.addColorStop(0, '#d6a066');
              body.addColorStop(0.6, '#9a6432');
              body.addColorStop(1, '#5c3818');
            }
            const squash = hit ? 1 - 0.3 * Math.sin(Math.min(1, hitAge / 0.28) * Math.PI) : 1;
            // ears (bombs don’t have ears)
            if (!bomb) for (const sgn of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(hx + sgn * 34, my - 34, 17, 0, TAU);
              ctx.fillStyle = gold ? '#ffcf40' : '#a8703c';
              ctx.fill();
              ctx.beginPath();
              ctx.arc(hx + sgn * 34, my - 34, 9, 0, TAU);
              ctx.fillStyle = gold ? '#ff9fb0' : '#e8a0a8';
              ctx.fill();
            }
            // head + body
            ctx.beginPath();
            ctx.ellipse(hx, my, 44, 44 * squash, 0, 0, TAU);
            ctx.fillStyle = body;
            ctx.shadowColor = bomb ? 'rgba(255,90,40,.9)' : gold ? 'rgba(255,200,60,.85)' : 'rgba(0,0,0,.5)';
            ctx.shadowBlur = bomb ? 22 : gold ? 26 : 10;
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            if (bomb && !hit) {
              // detonator + spark
              const sp = 0.5 + 0.5 * Math.sin(t * 18 + i);
              ctx.strokeStyle = '#c9a35a';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(hx, my - 42);
              ctx.quadraticCurveTo(hx + 14, my - 60, hx + 18, my - 66);
              ctx.stroke();
              ctx.fillStyle = `rgba(255,${150 + sp * 80},60,${0.7 + 0.3 * sp})`;
              ctx.beginPath();
              ctx.arc(hx + 18, my - 66, 6 + sp * 3, 0, TAU);
              ctx.fill();
            }
            // bright belly
            ctx.beginPath();
            ctx.ellipse(hx, my + 16, 26, 20, 0, 0, TAU);
            ctx.fillStyle = gold ? 'rgba(255,250,210,.55)' : 'rgba(245,215,170,.55)';
            ctx.fill();
            // eyes + nose
            if (hit) {
              ctx.strokeStyle = '#2a1608';
              ctx.lineWidth = 4;
              ctx.lineCap = 'round';
              for (const sgn of [-1, 1]) {
                const ex = hx + sgn * 16, ey = my - 8;
                ctx.beginPath();
                ctx.moveTo(ex - 6, ey - 6); ctx.lineTo(ex + 6, ey + 6);
                ctx.moveTo(ex + 6, ey - 6); ctx.lineTo(ex - 6, ey + 6);
                ctx.stroke();
              }
            } else {
              for (const sgn of [-1, 1]) {
                ctx.beginPath();
                ctx.arc(hx + sgn * 16, my - 8, 6, 0, TAU);
                ctx.fillStyle = '#1c1208';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(hx + sgn * 16 - 2, my - 10, 2, 0, TAU);
                ctx.fillStyle = '#fff';
                ctx.fill();
              }
            }
            ctx.beginPath();
            ctx.ellipse(hx, my + 6, 7, 5.5, 0, 0, TAU);
            ctx.fillStyle = '#ff8fa3';
            ctx.fill();
            // ria
            ctx.strokeStyle = 'rgba(255,255,255,.5)';
            ctx.lineWidth = 1.5;
            for (const sgn of [-1, 1]) {
              for (let k = 0; k < 2; k++) {
                ctx.beginPath();
                ctx.moveTo(hx + sgn * 10, my + 4 + k * 6);
                ctx.lineTo(hx + sgn * 42, my - 2 + k * 12);
                ctx.stroke();
              }
            }
            if (gold && !hit) {
              const sp = 0.5 + 0.5 * Math.sin(t * 9 + i);
              ctx.fillStyle = `rgba(255,255,220,${0.5 + 0.5 * sp})`;
              for (const [dx, dy] of [[-40, -46], [44, -30], [28, -52]]) {
                ctx.beginPath();
                ctx.arc(hx + dx, my + dy, 2.5 + sp * 1.5, 0, TAU);
                ctx.fill();
              }
            }
            ctx.restore();
          }
        }
      }
      // hammer in the striking position
      if (g.hammer) {
        const k = 1 - g.hammer.t / 0.16;
        ctx.save();
        ctx.translate(g.hammer.x, g.hammer.y);
        ctx.rotate(-0.5 + k * 1.1);
        ctx.globalAlpha = 1 - k * 0.5;
        ctx.fillStyle = '#b07a3c';
        rr(ctx, -6, -6, 12, 46, 5);
        ctx.fill();
        ctx.fillStyle = '#d9dde8';
        rr(ctx, -28, -30, 56, 28, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // braille
      for (const f of g.floats) {
        ctx.save();
        ctx.globalAlpha = clamp(f.t / 0.35, 0, 1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.6)';
        ctx.strokeText(f.text, f.x, f.y - (0.8 - f.t) * 34);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y - (0.8 - f.t) * 34);
        ctx.restore();
      }
      parts.draw(ctx);
    }

    // ----------finish coating----------
    if (g.phase === 'over') {
      const rank = rankFor(g.s.score);
      const acc = Math.round(accuracy(g.s) * 100);
      ctx.save();
      ctx.fillStyle = 'rgba(4,6,16,.62)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 330, H / 2 - 210, 660, 420, 26, { top: 'rgba(84,62,24,.9)', fill: 'rgba(14,14,22,.9)', bottom: 'rgba(6,6,10,.95)', border: 'rgba(255,210,100,.7)', glow: 'rgba(255,200,90,.4)', shadow: 38 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      glowText(ctx, '⏱ TIME UP!', W / 2, H / 2 - 130, { size: 46, color: '#ffd166', glow: '#ffb020', blur: 24 });
      ctx.font = `800 30px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('⭐'.repeat(rank.stars) + '☆'.repeat(3 - rank.stars), W / 2, H / 2 - 78);
      ctx.fillStyle = '#fff';
      ctx.font = `900 38px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${fmt(g.s.score)} points`, W / 2, H / 2 - 26);
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(rank.title, W / 2, H / 2 + 4);
      ctx.fillStyle = '#93a0d8';
      ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Hits ${g.s.hits} (gold ${g.s.golds})  ·  Best streak x${g.s.bestCombo}  ·  Accuracy ${acc}%`, W / 2, H / 2 + 36);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#93a0d8';
      ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(g.newBest ? `🏆 NEW RECORD!  ${fmt(g.s.score)}` : `🏆 Best: ${fmt(g.best)}`, W / 2, H / 2 + 66);
      drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#3a8a2a', '#7ad83a'], size: 20 });
      drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#2b3a8a', '#4a63e8'], size: 20 });
      ctx.restore();
    }

    if (g.phase === 'pause') drawPauseOverlay(ctx, W, H, 'Press P or Space to continue · Esc for menu');
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    fx.render(t, { bloom: 0.4, chroma: 0.18, flash: 0, glitch: 0 });
    st.endFrame();
  });
  return () => { stop(); fx.dispose(); st.destroy(); };
}
