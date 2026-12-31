// Rhythm — press the correct 4-lane rhythm (D F J K or tap) to score points.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU, fmt,
} from '../../../engine/core';
import { newRhythm, step, hitLane, accuracy, RhythmState, LANES, HIT_LINE, GOOD_WINDOW } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { Camera25D } from '../../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const LANE_W = 120;
const LANE_GAP = 40;
const TOTAL_W = LANES * LANE_W + (LANES - 1) * LANE_GAP;
const START_X = (W - TOTAL_W) / 2;
const LANE_COLORS = ['#ff4d8d', '#ffd166', '#3df5ff', '#9d6bff'];
const LANE_FREQ = [262, 330, 392, 523];
const laneX = (i: number) => START_X + i * (LANE_W + LANE_GAP);

interface FloatText { text: string; color: string; x: number; y: number; t: number; }

type Phase = 'menu' | 'play' | 'over';

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('rhythm');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H);

  const g = {
    phase: 'menu' as Phase,
    s: newRhythm() as RhythmState,
    best: store.get<number>('rhythm:best', 0),
    newBest: false,
    shake: 0,
    flash: [0, 0, 0, 0],
    missFlash: 0,
    floats: [] as FloatText[],
    overT: 0,
    keys: ['d', 'f', 'j', 'k'],
  };

  const startBtn: Rect = { x: W / 2 - 160, y: 548, w: 320, h: 62 };
  const againBtn: Rect = { x: W / 2 - 150, y: 512, w: 140, h: 54 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 512, w: 140, h: 54 };

  function start() {
    g.s = newRhythm(45);
    g.shake = 0;
    g.flash = [0, 0, 0, 0];
    g.missFlash = 0;
    g.floats = [];
    g.overT = 0;
    g.newBest = false;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(523, 0.09, 'triangle', 0.14);
    sfx.tone(784, 0.09, 'triangle', 0.12, undefined, 0.1);
  }

  function finish(won: boolean) {
    g.phase = 'over';
    g.overT = 0;
    const s = g.s;
    const sc = won ? s.score + Math.round(s.maxCombo * 10) : Math.floor(s.score * 0.5);
    g.newBest = sc > g.best;
    if (g.newBest) {
      g.best = sc;
      store.set('rhythm:best', sc);
    }
    recordScore('rhythm', sc);
    if (won) [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1));
    else [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12));
  }

  function press(i: number) {
    const s = g.s;
    const r = hitLane(s, i);
    const x = laneX(i) + LANE_W / 2;
    g.flash[i] = 1;
    if (r.result === 'perfect') {
      sfx.tone(LANE_FREQ[i] * 2, 0.07, 'triangle', 0.13);
      cam.shake(0.18);
      parts.burst(x, HIT_LINE, 10, { colors: [LANE_COLORS[i], '#ffffff', '#ffe27a'], speed: 190, size: 4, life: 0.32 });
      g.floats.push({ text: 'PERFECT', color: '#ffe27a', x, y: HIT_LINE - 34, t: 0.5 });
    } else if (r.result === 'good') {
      sfx.tone(LANE_FREQ[i], 0.07, 'triangle', 0.11);
      parts.burst(x, HIT_LINE, 5, { colors: [LANE_COLORS[i], '#ffffff'], speed: 130, size: 3, life: 0.28 });
      g.floats.push({ text: 'GOOD', color: '#7dffb2', x, y: HIT_LINE - 34, t: 0.45 });
    } else {
      sfx.tone(150, 0.07, 'square', 0.07);
      g.shake = Math.max(g.shake, 0.5);
      g.missFlash = 0.25;
    }
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.shake > 0) {
      cam.shake(g.shake * 0.25);
      g.shake = Math.max(0, g.shake - dt * 2.4);
    }
    for (let i = 0; i < LANES; i++) g.flash[i] = Math.max(0, g.flash[i] - dt * 4.5);
    if (g.missFlash > 0) g.missFlash = Math.max(0, g.missFlash - dt);

    if (g.phase === 'play') {
      const s = g.s;
      const prevMiss = s.misses;
      for (let i = 0; i < LANES; i++) {
        if (st.pressed.has(g.keys[i])) press(i);
      }
      step(s, dt);
      if (s.misses > prevMiss) {
        const lane = Math.min(LANES - 1, Math.max(0, lastMissLane(s, prevMiss)));
        g.floats.push({ text: 'MISS', color: '#ff6b8a', x: laneX(lane) + LANE_W / 2, y: HIT_LINE - 34, t: 0.5 });
        g.shake = Math.max(g.shake, 0.35);
      }
      if (s.phase === 'win') finish(true);
      else if (s.phase === 'lose') finish(false);
    } else if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) start();
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'over') {
      g.overT += dt;
      const go = () => {
        if (g.overT < 0.35) return;
        for (const c of st.clicks) {
          if (inRect(againBtn, c.x, c.y)) { start(); return; }
          if (inRect(menuBtn, c.x, c.y)) { g.phase = 'menu'; return; }
        }
        if (st.pressed.has('Enter') || st.pressed.has('r') || st.pressed.has(' ')) start();
        if (st.pressed.has('Escape')) g.phase = 'menu';
      };
      go();
    }
    // Tap/mouse on the lane while playing
    if (g.phase === 'play' && st.clicks.length) {
      for (const c of st.clicks) {
        for (let i = 0; i < LANES; i++) {
          const x0 = laneX(i) - LANE_GAP / 2;
          if (c.x >= x0 && c.x <= x0 + LANE_W + LANE_GAP) {
            press(i);
            break;
          }
        }
      }
    }
    st.clicks.length = 0;

    // braille update
    for (const f of g.floats) f.t -= dt;
    g.floats = g.floats.filter((f) => f.t > 0);

    // ---------- draw ----------
    const s = g.s;
    const beat = 0.5 + 0.5 * Math.sin(t * 6.3);
    ctx.save();
    ctx.translate(cam.shakeX, cam.shakeY);
    ctx.rotate(cam.roll);
    // background + stage
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.4 : 0.62, blur: 1.5 });
    const vg = ctx.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(6,4,20,.55)');
    vg.addColorStop(0.5, 'rgba(8,6,26,.2)');
    vg.addColorStop(1, 'rgba(4,2,14,.72)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    motes(ctx, W, H, t, { colors: ['#ff8ad8', '#7ce8ff', '#ffe27a'], n: 30, seed: 4, rise: 20 });

    // speakers on both sides
    for (const sx of [START_X - 150, START_X + TOTAL_W + 30]) {
      for (let k = 0; k < 2; k++) {
        const cy = 250 + k * 190;
        const r = 58 + beat * 6;
        ctx.save();
        ctx.fillStyle = 'rgba(16,12,40,.85)';
        ctx.strokeStyle = 'rgba(160,140,255,.35)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sx + 60, cy, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(20,16,52,.95)';
        ctx.beginPath(); ctx.arc(sx + 60, cy, r * 0.62, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(140,110,255,${0.35 + beat * 0.35})`;
        ctx.beginPath(); ctx.arc(sx + 60, cy, r * 0.28, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    // lane
    for (let i = 0; i < LANES; i++) {
      const x = laneX(i);
      const col = LANE_COLORS[i];
      const f = g.flash[i];
      ctx.save();
      ctx.fillStyle = `rgba(14,12,38,${0.55 + f * 0.25})`;
      rr(ctx, x, 0, LANE_W, H, 10); ctx.fill();
      ctx.strokeStyle = col + '66';
      ctx.lineWidth = 2;
      rr(ctx, x, 0, LANE_W, H, 10); ctx.stroke();
      // lights up according to the rhythm + when pressed
      const lg = ctx.createLinearGradient(0, H, 0, 120);
      lg.addColorStop(0, col + (f > 0.05 ? 'cc' : '33'));
      lg.addColorStop(1, col + '00');
      ctx.globalAlpha = 0.45 + beat * 0.18 + f * 0.5;
      ctx.fillStyle = lg;
      rr(ctx, x + 4, 0, LANE_W - 8, H, 8); ctx.fill();
      ctx.restore();
      // middle line
      ctx.strokeStyle = 'rgba(255,255,255,.06)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + LANE_W / 2, 0); ctx.lineTo(x + LANE_W / 2, H); ctx.stroke();
    }

    // destination road
    ctx.save();
    ctx.shadowColor = '#ffe27a';
    ctx.shadowBlur = 18 + beat * 10;
    ctx.fillStyle = 'rgba(255,226,122,.9)';
    rr(ctx, START_X - 16, HIT_LINE - 4, TOTAL_W + 32, 8, 4); ctx.fill();
    ctx.restore();
    // press plate below the target line
    for (let i = 0; i < LANES; i++) {
      const x = laneX(i);
      const f = g.flash[i];
      const col = LANE_COLORS[i];
      ctx.save();
      const gr = ctx.createLinearGradient(0, HIT_LINE + 16, 0, H - 14);
      gr.addColorStop(0, f > 0.05 ? '#fff' : col + 'cc');
      gr.addColorStop(1, col + '55');
      ctx.fillStyle = gr;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10 + f * 26;
      rr(ctx, x + 8, HIT_LINE + 16, LANE_W - 16, H - HIT_LINE - 30, 14); ctx.fill();
      ctx.restore();
      ctx.fillStyle = f > 0.4 ? '#1a1030' : 'rgba(255,255,255,.92)';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.keys[i].toUpperCase(), x + LANE_W / 2, HIT_LINE + 16 + (H - HIT_LINE - 30) / 2);
    }

    // notes
    if (g.phase === 'play') {
      const s2 = g.s;
      for (const n of s2.notes) {
        if (n.hit || n.missed) continue;
        const x = laneX(n.lane);
        const col = LANE_COLORS[n.lane];
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 20;
        const ng = ctx.createLinearGradient(0, n.y - 22, 0, n.y + 22);
        ng.addColorStop(0, '#ffffff');
        ng.addColorStop(0.35, col);
        ng.addColorStop(1, col + 'aa');
        ctx.fillStyle = ng;
        rr(ctx, x + 10, n.y - 20, LANE_W - 20, 40, 14); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        rr(ctx, x + 18, n.y - 15, LANE_W - 36, 8, 4); ctx.fill();
        ctx.restore();
      }
    }

    parts.update(dt);
    parts.draw(ctx, true);

    // braille
    for (const f of g.floats) {
      const k = clamp(f.t / 0.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = f.color;
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 14;
      ctx.fillText(f.text, f.x, f.y - (1 - k) * 26);
      ctx.restore();
    }

    ctx.restore();

    // red border when missing the beat
    if (g.missFlash > 0) {
      ctx.save();
      ctx.globalAlpha = g.missFlash * 0.9;
      const eg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.7);
      eg.addColorStop(0, 'rgba(255,60,90,0)');
      eg.addColorStop(1, 'rgba(255,40,80,.6)');
      ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // ---------- HUD ----------
    if (g.phase !== 'menu') {
      glass(ctx, 24, 16, 300, 76, 16, { sheen: t * 0.4 });
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffe27a';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      const shown = g.phase === 'over' ? g.s.score : g.s.score;
      ctx.fillText(`${fmt(shown)}`, 44, 50);
      ctx.fillStyle = '#aeb8e8'; ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Best: ${fmt(g.best)}  ·  45 seconds`, 44, 74);

      // blood
      const hpFrac = clamp(g.s.health / 100, 0, 1);
      glass(ctx, W - 324, 16, 300, 76, 16, { sheen: t * 0.4 });
      ctx.fillStyle = '#cfe0ff'; ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('VIGOR', W - 306, 40);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, W - 306, 50, 264, 16, 8); ctx.fill();
      const hg = ctx.createLinearGradient(W - 306, 0, W - 42, 0);
      hg.addColorStop(0, hpFrac > 0.35 ? '#3de08a' : '#ff4d6d');
      hg.addColorStop(1, hpFrac > 0.35 ? '#9dffb2' : '#ff9a9a');
      ctx.fillStyle = hg;
      rr(ctx, W - 306, 50, Math.max(0, 264 * hpFrac), 16, 8); ctx.fill();
      ctx.fillStyle = '#cfe0ff'; ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Hits: ${g.s.hits}  ·  Misses: ${g.s.misses}`, W - 306, 84);
    }

    // middle combo above
    if (g.phase === 'play' && g.s.combo > 1) {
      const k = clamp(g.flash.reduce((a, b) => Math.max(a, b), 0), 0, 1);
      ctx.save();
      ctx.translate(W / 2, 96);
      ctx.scale(1 + k * 0.14, 1 + k * 0.14);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = '#ff8ad8'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#fff';
      ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${g.s.combo}`, 0, 0);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffb3e6'; ctx.font = `800 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('COMBO', 0, 32);
      ctx.restore();
    }

    // lesson progress
    if (g.phase === 'play') {
      const frac = clamp(g.s.time / g.s.duration, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      rr(ctx, W / 2 - 220, 148, 440, 8, 4); ctx.fill();
      const pg = ctx.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0);
      pg.addColorStop(0, '#ff4d8d'); pg.addColorStop(0.5, '#ffd166'); pg.addColorStop(1, '#3df5ff');
      ctx.fillStyle = pg;
      rr(ctx, W / 2 - 220, 148, Math.max(0, 440 * frac), 8, 4); ctx.fill();
      ctx.fillStyle = 'rgba(220,230,255,.75)';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${Math.max(0, Math.ceil(g.s.duration - g.s.time))}s`, W / 2, 176);
    }

    // ---------- screen ----------
    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,18,.5)';
      ctx.fillRect(0, 0, W, H);
      const pw = 720, ph = 430, x = (W - pw) / 2, y = (H - ph) / 2 - 10;
      glass(ctx, x, y, pw, ph, 28, { top: 'rgba(70,30,110,.9)', fill: 'rgba(14,10,36,.86)', bottom: 'rgba(6,4,18,.94)', border: 'rgba(255,150,220,.5)', glow: 'rgba(255,120,200,.25)', sheen: t, shadow: 40 });
      glowText(ctx, 'RHYTHM BEAT', W / 2, y + 92, { size: 64, color: '#ffe27a', glow: '#ff4d8d', blur: 26 });
      ctx.fillStyle = '#ff9fd6';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('RHYTHM · 4 LANES', W / 2, y + 128);
      ctx.fillStyle = '#d6dcff';
      ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Press D F J K or tap a lane when a note hits the yellow line.', W / 2, y + 176);
      ctx.fillText('PERFECT near the line, GOOD further off. Too many misses and you lose health.', W / 2, y + 204);
      ctx.fillStyle = '#ffe27a';
      ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Your best: ${fmt(g.best)} points`, W / 2, y + 246);
      drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#c2307a', '#ff5aa8'], size: 22 });
    } else if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(4,6,18,.64)';
      ctx.fillRect(0, 0, W, H);
      const pw = 640, ph = 420, x = (W - pw) / 2, y = (H - ph) / 2;
      const win = g.s.phase === 'win';
      glass(ctx, x, y, pw, ph, 26, { top: win ? 'rgba(84,48,24,.94)' : 'rgba(62,30,52,.94)', fill: 'rgba(14,10,24,.92)', bottom: 'rgba(6,4,12,.96)', border: win ? 'rgba(255,210,100,.75)' : 'rgba(255,140,170,.5)', glow: win ? 'rgba(255,200,90,.4)' : 'rgba(255,100,140,.25)', shadow: 36 });
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      glowText(ctx, win ? 'COMPLETE!' : 'OFF BEAT!', W / 2, y + 84, { size: 50, color: win ? '#7dffb2' : '#ff9ab0', glow: win ? '#3de08a' : '#ff4d6d', blur: 24 });
      ctx.fillStyle = '#fff';
      ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${fmt(g.s.score)} points`, W / 2, y + 146);
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Best combo: ${g.s.maxCombo}  ·  Accuracy: ${Math.round(accuracy(g.s) * 100)}%`, W / 2, y + 182);
      ctx.fillText(`Hits ${g.s.hits}  ·  Misses ${g.s.misses}${win ? `  ·  Combo bonus +${Math.round(g.s.maxCombo * 10)}` : ''}`, W / 2, y + 208);
      ctx.fillStyle = g.newBest ? '#ffe27a' : '#9aa6dd';
      ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(g.newBest ? `New best! ${fmt(g.best)} points` : `Best: ${fmt(g.best)} points`, W / 2, y + 244);
      drawButton(ctx, againBtn, 'Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#c2307a', '#ff5aa8'] });
      drawButton(ctx, menuBtn, 'Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#3a4a68', '#56688c'] });
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Enter / R: play again  ·  Esc: menu', W / 2, y + ph - 24);
    }

    vignette(ctx, W, H, 0.3);
    grain(ctx, W, H, t, 0.05);
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}

/** The lane of the note just slipped (to show the word MISS in the right place). */ 
function lastMissLane(s: RhythmState, prevMisses: number): number {
  if (s.misses <= prevMisses) return 0;
  let best = -1, bestLane = 0;
  for (const n of s.notes) {
    if (n.missed && !n.hit && n.y > HIT_LINE) {
      const d = n.y - HIT_LINE;
      if (best < 0 || d < best) { best = d; bestLane = n.lane; }
    }
  }
  return bestLane;
}
