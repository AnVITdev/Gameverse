// O An Quan — Vietnamese folk game: scatter stones, eat mandarins, borrow stones when the troops run out.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, randInt, rand, choice, backdrop, easeOutCubic, fmt,
} from '../../../engine/core';
import {
  NAMES, mod, owner, chainCapture, SimResult, simulate, bestGain, initialCounts, hasMove, borrowStones, collectStones, quanGone, hintChoice, hardChoice,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const QX0 = 155, QW = 120, SX0 = 275, CW = 146, TOP_Y = 130, ROW_H = 170, BOT_Y = 330, QY = 215, QH = 200;
const STEP = 0.085;

function cellRect(i: number): Rect {
  if (i === 0) return { x: QX0, y: QY, w: QW, h: QH };
  if (i === 6) return { x: SX0 + 5 * CW, y: QY, w: QW, h: QH };
  if (i >= 1 && i <= 5) return { x: SX0 + (i - 1) * CW, y: BOT_Y, w: CW, h: ROW_H };
  return { x: SX0 + (11 - i) * CW, y: TOP_Y, w: CW, h: ROW_H };
}
function cellCenter(i: number): [number, number] {
  const r = cellRect(i);
  return [r.x + r.w / 2, r.y + r.h / 2];
}
function stonePos(cellIdx: number, k: number, offY = 0): [number, number] {
  const r = cellRect(cellIdx);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2 + offY;
  const ang = k * 2.39996 + cellIdx * 1.7;
  const rad = 10.6 * Math.sqrt(k) * 1.06;
  return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
}


export function mount(host: HTMLElement, standalone = false) {
  markPlayed('oanquan');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.45, thr: 0.62, chroma: 0.25, scan: 0.02, grain: 0.04, vig: 0.2, heat: 0.25, sat: 1.1, con: 1.04, tint: [1.03, 0.99, 0.94] });
  const parts = new Particles();

  type Phase = 'menu' | 'select' | 'dir' | 'anim' | 'wait' | 'over';
  const g = {
    phase: 'menu' as Phase,
    counts: [] as number[],
    quan: [true, true],
    capStones: [0, 0],
    capQuan: [0, 0],
    turn: 0,
    selected: -1,
    anim: null as { seq: number[]; idx: number; t: number; cell: number; dir: number; player: number } | null,
    flying: null as { t: number; from: [number, number]; to: [number, number] } | null,
    floaters: [] as { x: number; y: number; text: string; t: number; color: string }[],
    logs: [] as string[],
    msg: '',
    msgColor: '#ffd166',
    showRules: false,
    epoch: 0,
    shake: 0,
    level: store.get<number>('oanquan:level', 0),
    streak: store.get<number>('oanquan:streak', 0),
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: g.epoch });

  const btnNew: Rect = { x: 380, y: 604, w: 250, h: 52 };
  const btnRules: Rect = { x: 650, y: 604, w: 250, h: 52 };
  const menuB: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const overB: Rect = { x: W / 2 - 170, y: 486, w: 340, h: 60 };

  const score = (p: number) => g.capStones[p] + g.capQuan[p] * 10;
  const levelBtn = (i: number): Rect => ({ x: W / 2 - 240 + i * 165, y: 480, w: 150, h: 38 });

  function newGame() {
    g.epoch++;
    timers.length = 0;
    g.counts = initialCounts();
    g.quan = [true, true];
    g.capStones = [0, 0];
    g.capQuan = [0, 0];
    g.turn = 0;
    g.selected = -1;
    g.anim = null;
    g.flying = null;
    g.floaters = [];
    g.logs = [];
    g.showRules = false;
    g.shake = 0;
    g.msg = 'Your turn — pick a cell with stones.';
    g.msgColor = '#ffd166';
    g.phase = 'select';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
  }

  function addLog(s: string) {
    g.logs.unshift(s);
    if (g.logs.length > 2) g.logs.pop();
  }

  function endByCollect() {
    const r = collectStones(g.counts, g.capStones);
    g.counts = r.counts;
    g.capStones = r.capStones;
    g.phase = 'over';
    if (score(0) > score(1)) g.streak = g.streak + 1;
    else if (score(1) > score(0)) g.streak = 0;
    store.set('oanquan:streak', g.streak);
    recordScore('oanquan', score(0) > score(1) ? Math.max(10, score(0) * 10) : 10);
    addLog(`No mandarins left! Remaining stones: You +${r.gained[0]}, CPU +${r.gained[1]}.`);
    sfx.tone(523, 0.18, 'triangle', 0.2);
    sfx.tone(659, 0.18, 'triangle', 0.2, undefined, 0.15);
    sfx.tone(784, 0.35, 'triangle', 0.2, undefined, 0.3);
  }

  function startTurn() {
    if (g.phase === 'over') return;
    const p = g.turn;
    // borrow rule: an empty side re-sows up to 5 captured stones; with none left the turn passes or the game ends
    if (!hasMove(g.counts, p)) {
      const b = borrowStones(g.counts, g.capStones, p);
      if (b.taken > 0) {
        g.counts = b.counts;
        g.capStones = b.capStones;
        addLog(`${NAMES[p]} out of stones: borrowed ${b.taken} captured stones to sow again.`);
        g.msg = p === 0 ? `You ran out — borrowed ${b.taken} stones left to sow!` : `AI ran out — borrowed ${b.taken} stones left to sow!`;
        sfx.tone(360, 0.1, 'triangle', 0.14);
      } else if (hasMove(g.counts, 1 - p)) {
        addLog(`${NAMES[p]} has no stones to move — turn passed.`);
        g.turn = 1 - p;
        g.phase = 'wait';
        schedule(0.4, () => startTurn());
        return;
      } else {
        addLog('Neither side has stones left to move. Game over.');
        endByCollect();
        return;
      }
    }
    g.selected = -1;
    if (p === 1) {
      g.phase = 'wait';
      g.msg = 'AI is thinking…';
      g.msgColor = '#ff9a8a';
      schedule(0.75, () => aiMove());
    } else {
      g.phase = 'select';
      g.msg = 'Your turn — pick a cell with stones.';
      g.msgColor = '#ffd166';
    }
  }

  function aiMove() {
    if (g.phase === 'over') return;
    if (g.level >= 1) {
      const depth = g.level >= 2 ? 4 : 3;
      const hard = hardChoice(g.counts, g.quan, g.capStones, g.capQuan, 1, depth);
      if (hard) {
        g.selected = hard.cell;
        g.msg = `CPU (${g.level >= 2 ? 'ASIA' : 'Hard'}) is sowing…`;
        g.msgColor = '#ff9a8a';
        schedule(0.25, () => startSow(hard.cell, hard.dir));
        return;
      }
    }
    let bestCell = -1, bestDir = 1, bestVal = -Infinity;
    for (let i = 7; i <= 11; i++) {
      if (g.counts[i] === 0) continue;
      for (const dir of [-1, 1]) {
        const sim = simulate(g.counts, g.quan, i, dir);
        const ended = !sim.quan[0] && !sim.quan[1];
        let v = sim.pts + rand(0, 0.25);
        if (ended) {
          // leftover stones go to owners
          let mine = 0, theirs = 0;
          for (let k = 0; k < 12; k++) {
            if (owner(k) === 1) mine += sim.counts[k];
            else if (owner(k) === 0) theirs += sim.counts[k];
          }
          v = (sim.pts + mine) - theirs - (g.capStones[0] + g.capQuan[0] * 10 - score(1) - sim.pts + 0) * 0.001;
          v = v * 10 - (g.capStones[0] + g.capQuan[0] * 10);
        } else {
          const opp = bestGain(sim.counts, sim.quan, 0);
          v = sim.pts - opp * 0.85;
        }
        if (v > bestVal) {
          bestVal = v;
          bestCell = i;
          bestDir = dir;
        }
      }
    }
    if (bestCell < 0) {
      g.turn = 0;
      schedule(0.5, () => startTurn());
      return;
    }
    g.selected = bestCell;
    g.msg = 'AI is sowing…';
    g.msgColor = '#ff9a8a';
    schedule(0.25, () => startSow(bestCell, bestDir));
  }

  function startSow(cell: number, dir: number) {
    const n = g.counts[cell];
    if (n <= 0) return;
    const p = g.turn;
    sfx.unlock();
    g.counts[cell] = 0;
    g.selected = -1;
    const seq: number[] = [];
    let pos = cell;
    for (let k = 0; k < n; k++) {
      pos = mod(pos + dir);
      seq.push(pos);
    }
    g.anim = { seq, idx: 0, t: 0, cell, dir, player: p };
    g.flying = null;
    g.phase = 'anim';
    sfx.tone(480, 0.05, 'triangle', 0.12);
  }

  function finishSow(a: { seq: number[]; cell: number; dir: number; player: number }) {
    const p = a.player;
    const last = a.seq[a.seq.length - 1];
    const caps = chainCapture(g.counts, g.quan, last, a.dir);
    let total = 0;
    let gotQuan = 0;
    for (const cap of caps) {
      g.capStones[p] += cap.stones;
      total += cap.stones;
      if (cap.quan) {
        g.capQuan[p]++;
        gotQuan++;
        total += 10;
      }
      const [x, y] = cellCenter(cap.cell);
      g.floaters.push({ x, y, text: `+${cap.stones + (cap.quan ? 10 : 0)}`, t: 0, color: cap.quan ? '#ffd166' : '#fff' });
      parts.burst(x, y, cap.quan ? 40 : 16, { colors: cap.quan ? ['#ffd166', '#ff6b6b', '#fff'] : ['#f5efe2', '#c9c0b0'], speed: 240, size: 5, life: 0.6 });
    }
    if (caps.length) {
      sfx.noise(0.12, 0.25, 1000, 1.3);
      if (gotQuan) {
        sfx.tone(660, 0.14, 'triangle', 0.22);
        sfx.tone(880, 0.22, 'triangle', 0.22, undefined, 0.12);
        g.shake = 10;
      } else {
        sfx.tone(520, 0.1, 'triangle', 0.16);
      }
      g.msg = gotQuan ? `${NAMES[p]} MANDARIN CAPTURE! +${total} points` : `${NAMES[p]} captured ${total} stones!`;
      g.msgColor = gotQuan ? '#ffd166' : '#8fe3a4';
      addLog(`${NAMES[p]} captured ${caps.length} cells, got ${total} points${gotQuan ? ' (official!)' : ''}.`);
    } else {
      g.msg = `${NAMES[p]} sowed ${a.seq.length} stones, no captures.`;
      g.msgColor = '#9aa6dd';
    }
    g.anim = null;
    g.flying = null;

    if (quanGone(g.quan)) {
      endByCollect();
      return;
    }
    g.turn = 1 - p;
    g.phase = 'wait';
    schedule(0.55, () => startTurn());
  }

  // ---------- drawing ----------
  function drawStone(x: number, y: number, r: number) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2.5;
    const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.35, '#f1ebe0');
    gr.addColorStop(0.75, '#b8ad9b');
    gr.addColorStop(1, '#6e6457');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(255,250,240,.35)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.32, y - r * 0.36, r * 0.3, r * 0.17, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function drawQuanStone(x: number, y: number, r: number, now: number) {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(now / 380);
    ctx.shadowColor = `rgba(255, 120, 80, ${0.5 + pulse * 0.4})`;
    ctx.shadowBlur = 22 + pulse * 10;
    const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#fff3c4');
    gr.addColorStop(0.35, '#ffb347');
    gr.addColorStop(0.75, '#e0483c');
    gr.addColorStop(1, '#7c1d22');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffe08a';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.38, r * 0.3, r * 0.17, -0.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7c1d22';
    ctx.font = `900 ${Math.round(r * 0.95)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('☀', x, y + 2);
    ctx.restore();
  }

  function drawBoard(now: number) {
    // wood panel
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.65)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 16;
    rr(ctx, 126, 106, 1028, 420, 28);
    const wg = ctx.createLinearGradient(0, 106, 0, 526);
    wg.addColorStop(0, '#94633a');
    wg.addColorStop(0.45, '#6a4020');
    wg.addColorStop(1, '#3a2010');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.restore();
    // wood grain
    ctx.save();
    rr(ctx, 126, 106, 1028, 420, 28);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 200, 140, .05)';
    ctx.lineWidth = 2;
    for (let y = 112; y < 530; y += 9) {
      ctx.beginPath();
      for (let x = 126; x <= 1154; x += 24) ctx.lineTo(x, y + Math.sin(x / 90 + y) * 2.5);
      ctx.stroke();
    }
    ctx.restore();
    rr(ctx, 126, 106, 1028, 420, 28);
    ctx.strokeStyle = 'rgba(255, 215, 160, .28)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // warm light from the lantern side
    ctx.save();
    rr(ctx, 126, 106, 1028, 420, 28);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(126, 106, 20, 126, 106, 620);
    lg.addColorStop(0, 'rgba(255, 170, 80, .22)');
    lg.addColorStop(0.5, 'rgba(255, 150, 70, .06)');
    lg.addColorStop(1, 'rgba(255, 150, 70, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(126, 106, 1028, 420);
    ctx.restore();
    sheen(ctx, 126, 106, 1028, 420, 28, now / 1000, { speed: 0.14, strength: 0.07, rgb: '255,225,180' });

    // cells
    for (let i = 0; i < 12; i++) {
      const r = cellRect(i);
      rr(ctx, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 16);
      if (i === 0 || i === 6) {
        const qg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
        qg.addColorStop(0, 'rgba(255, 205, 130, .22)');
        qg.addColorStop(1, 'rgba(0, 0, 0, .25)');
        ctx.fillStyle = qg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 210, 130, .55)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // bowl
        ctx.beginPath();
        ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 44, 0, TAU);
        ctx.fillStyle = 'rgba(20, 10, 6, .55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 200, 120, .35)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        const cg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
        cg.addColorStop(0, 'rgba(20, 10, 5, .5)');
        cg.addColorStop(1, 'rgba(60, 32, 16, .25)');
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 220, 180, .14)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (i === g.selected) {
        const a = 0.55 + 0.45 * Math.sin(now / 160);
        rr(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 18);
        ctx.strokeStyle = `rgba(255, 214, 102, ${a})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }

    // stones
    for (let i = 0; i < 12; i++) {
      const n = g.counts[i];
      const r = cellRect(i);
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (i === 0 || i === 6) {
        if (g.quan[i / 6]) {
          drawQuanStone(cx, cy, 27, now);
          for (let k = 1; k < n; k++) {
            const [px, py] = stonePos(i, k - 1, 0);
            drawStone(px + (px < cx ? -20 : 20), py + (py < cy ? -6 : 6), 7.5);
          }
        } else {
          for (let k = 0; k < n; k++) {
            const a = k * 2.4;
            drawStone(cx + Math.cos(a) * (k === 0 ? 0 : 26), cy + Math.sin(a) * (k === 0 ? 0 : 26), 8);
          }
        }
      } else {
        for (let k = 0; k < n; k++) {
          const [px, py] = stonePos(i, k);
          drawStone(px, py, 8.2);
        }
      }
    }

    // flying stone
    if (g.flying) {
      const f = g.flying;
      const u = easeOutCubic(clamp(f.t, 0, 1));
      const x = f.from[0] + (f.to[0] - f.from[0]) * u;
      const y = f.from[1] + (f.to[1] - f.from[1]) * u - Math.sin(u * Math.PI) * 34;
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,.8)';
      ctx.shadowBlur = 14;
      drawStone(x, y, 10);
      ctx.restore();
    }

    // direction arrows
    if (g.phase === 'dir' && g.selected >= 0) {
      const r = cellRect(g.selected);
      const leftDir = g.selected <= 5 ? -1 : 1;
      const y = r.y + r.h / 2;
      for (const s of [-1, 1]) {
        const bx = r.x + r.w / 2 + s * 34;
        const dir = s === -1 ? leftDir : -leftDir;
        const hov = Math.hypot(st.ptr.x - bx, st.ptr.y - y) < 24;
        ctx.beginPath();
        ctx.arc(bx, y, hov ? 24 : 21, 0, TAU);
        ctx.fillStyle = hov ? 'rgba(255, 210, 100, .95)' : 'rgba(20, 14, 40, .88)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 220, 150, .8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = hov ? '#3a2410' : '#ffe9b0';
        ctx.font = `900 20px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s === -1 ? '◀' : '▶', bx, y + 1);
        void dir;
      }
    }

    // floaters
    for (const f of g.floaters) {
      const a = clamp(1 - f.t / 1.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = 8;
      ctx.fillText(f.text, f.x, f.y - 30 - f.t * 46);
      ctx.restore();
    }
    parts.draw(ctx);
  }

  function drawCard(x: number, y: number, w: number, h: number, p: number, active: boolean) {
    const accent = p === 0 ? '#ffd166' : '#ff8a76';
    glass(ctx, x, y, w, h, 16, {
      top: active ? 'rgba(62,54,96,.94)' : 'rgba(30,38,86,.84)',
      fill: active ? 'rgba(24,28,70,.9)' : 'rgba(12,16,40,.82)',
      bottom: active ? 'rgba(14,18,48,.94)' : 'rgba(8,10,28,.9)',
      border: active ? accent : 'rgba(120, 140, 255, .18)',
      borderW: active ? 2.5 : 1.2,
      glow: active ? accent : undefined,
      sheen: active ? performance.now() / 1000 * 0.55 : undefined,
      shadow: 10,
    });
    ctx.beginPath();
    ctx.arc(x + 38, y + h / 2, 22, 0, TAU);
    ctx.fillStyle = p === 0 ? 'rgba(255, 209, 102, .22)' : 'rgba(255, 138, 118, .22)';
    ctx.fill();
    ctx.strokeStyle = p === 0 ? '#ffd166' : '#ff8a76';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `24px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p === 0 ? '🙂' : '🤖', x + 38, y + h / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText((p === 0 ? 'YOU' : 'CPU') + ' · ' + (p === 0 ? 'bottom row' : 'top row'), x + 72, y + 34);
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Captured: ${g.capStones[p]} stones · ${g.capQuan[p]} quan`, x + 72, y + 57);
    // score
    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = p === 0 ? '#ffd166' : '#ff9a8a';
    ctx.font = `900 38px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
    ctx.fillText(String(score(p)), x + w - 64, y + 52);
    ctx.restore();
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('SCORE', x + w - 16, y + 52);
    // progress bar
    const bw = w - 100;
    rr(ctx, x + 72, y + h - 16, bw, 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fill();
    if (active) {
      const t = (performance.now() % 1600) / 1600;
      rr(ctx, x + 72, y + h - 16, bw * t, 6, 3);
      ctx.fillStyle = p === 0 ? 'rgba(255, 209, 102, .55)' : 'rgba(255, 138, 118, .55)';
      ctx.fill();
    }
  }

  function drawHud() {
    drawCard(36, 22, 560, 78, 0, g.turn === 0 && g.phase !== 'over' && g.phase !== 'menu');
    drawCard(620, 22, 560, 78, 1, g.turn === 1 && g.phase !== 'over' && g.phase !== 'menu');
  }

  function drawBottom() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    glowText(ctx, g.msg, W / 2, 558, { size: 20, weight: 700, color: g.msgColor, glow: 'rgba(0,0,0,.9)', blur: 10, baseline: 'middle' });
    ctx.font = `500 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#8a95c9';
    ctx.fillText(g.logs[0] ?? '', W / 2, 582);
    drawButton(ctx, btnNew, '🔄  New game', { hover: inRect(btnNew, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 17 });
    drawButton(ctx, btnRules, g.showRules ? '✖  Close rules' : '📜  Game rules', { hover: inRect(btnRules, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 17 });
    ctx.fillStyle = 'rgba(160, 170, 220, .55)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Tap your cell, then pick ◀ or ▶ to sow stones.  Keys: ← → or A D · R: new game', W / 2, 684);
  }

  function drawRules() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .86)';
    ctx.fillRect(126, 106, 1028, 420);
    const r: Rect = { x: 160, y: 122, w: 960, h: 388 };
    glass(ctx, r.x, r.y, r.w, r.h, 18, { top: 'rgba(56,42,26,.95)', fill: 'rgba(18,14,12,.93)', bottom: 'rgba(8,6,6,.96)', border: 'rgba(255, 210, 130, .5)', glow: 'rgba(255,190,90,.22)', shadow: 30 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('📜 Mandarin Square Rules', r.x + 28, r.y + 44);
    const lines = [
      '• The board has 10 small cells (5 per side, 5 stones each) and 2 mandarin cells at the ends (1 mandarin each, worth 10 points).',
      '• On your turn: pick 1 of your cells with stones, pick direction ◀ or ▶, then sow 1 stone per cell in that direction.',
      '• After sowing: if the next cell (in the sow direction) is empty and the cell after has stones → capture all stones in that cell.',
      '• If the next cell is a mandarin cell with a mandarin → capture the mandarin (stones in the cell + 10 points).',
      '• After a capture, check the cell after the captured cell by the same rule: chain captures are possible.',
      '• If all 5 of your cells are empty on your turn → take 5 captured stones (borrow from the opponent if short) and sow 1 per cell again.',
      '• When both mandarins are captured: collect all remaining stones for the owner of that cell. The higher score wins.',
      '• Total points on the board = 70 (50 stones + 2 mandarins × 10).',
    ];
    ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#dfe5ff';
    lines.forEach((l, i) => ctx.fillText(l, r.x + 28, r.y + 92 + i * 34));
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('The AI looks ahead: it picks high-scoring captures and limits yours.', r.x + 28, r.y + r.h - 18);
    ctx.restore();
  }

  function drawMenu() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .72)';
    ctx.fillRect(0, 0, W, H);
    const pw = 720, ph = 520, px = (W - pw) / 2, py = (H - ph) / 2;
    glass(ctx, px, py, pw, ph, 28, { top: 'rgba(62,46,28,.88)', fill: 'rgba(16,13,12,.82)', bottom: 'rgba(6,5,6,.93)', border: 'rgba(255, 210, 130, .5)', glow: 'rgba(255,190,90,.26)', sheen: performance.now() / 1000, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, py + 44, 0, py + 102);
    tg.addColorStop(0, '#fff8ec');
    tg.addColorStop(0.5, '#ffe0a0');
    tg.addColorStop(1, '#e8912a');
    ctx.save();
    ctx.shadowColor = 'rgba(255,180,70,.85)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = tg;
    ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('MANDARIN SQUARE', W / 2, py + 96);
    ctx.restore();
    ctx.fillStyle = '#d8c9a8';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('A traditional Vietnamese folk game — play vs AI, with chain captures.', W / 2, py + 136);
    // little showcase stones
    for (let k = 0; k < 5; k++) drawStone(W / 2 - 120 + k * 44 + Math.sin(k * 2) * 6, py + 200 + Math.cos(k * 3) * 10, 13);
    drawQuanStone(W / 2 + 130, py + 200, 24, performance.now());
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Pick a cell, pick a direction, sow stones. An empty cell followed by a cell with stones means a capture!', W / 2, py + 268);
    ctx.fillText('A mandarin capture is 10 points. When mandarins run out, collect the stones and count score.', W / 2, py + 296);
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('You go first (bottom row). Press “Rules“ in-game for details.', W / 2, py + 340);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('AI LEVEL', W / 2, py + 366);
    drawButton(ctx, levelBtn(0), '🙂  Easy', { active: g.level === 0, hover: inRect(levelBtn(0), st.ptr.x, st.ptr.y), size: 16 });
    drawButton(ctx, levelBtn(1), '😈  Hard', { active: g.level === 1, hover: inRect(levelBtn(1), st.ptr.x, st.ptr.y), size: 16 });
    drawButton(ctx, levelBtn(2), '💀  ASIA', { active: g.level === 2, hover: inRect(levelBtn(2), st.ptr.x, st.ptr.y), size: 16 });
    drawButton(ctx, menuB, '🪨  Start playing', { hover: inRect(menuB, st.ptr.x, st.ptr.y), size: 22 });
    ctx.fillStyle = 'rgba(255,235,200,.55)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.streak > 0 ? `🔥 Current win streak: ${g.streak}` : 'Good luck capturing mandarins!  (H key: move hint)', W / 2, py + ph - 12);
    ctx.restore();
  }

  function drawOver() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .78)';
    ctx.fillRect(0, 0, W, H);
    const pw = 640, ph = 440, px = (W - pw) / 2, py = (H - ph) / 2;
    const s0 = score(0), s1 = score(1);
    const win = s0 > s1 ? 0 : s1 > s0 ? 1 : -1;
    glass(ctx, px, py, pw, ph, 26, { top: win === 0 ? 'rgba(84,62,24,.92)' : 'rgba(40,52,120,.92)', fill: 'rgba(12,16,46,.88)', bottom: 'rgba(6,8,24,.94)', border: win === 0 ? 'rgba(255,210,100,.75)' : 'rgba(130,150,255,.45)', glow: win === 0 ? 'rgba(255,200,90,.4)' : 'rgba(110,170,255,.2)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, win === 0 ? '🏆 YOU WIN!' : win === 1 ? 'CPU WINS!' : 'DRAW!', W / 2, py + 84, { size: 46, color: win === 0 ? '#ffd166' : '#fff', glow: win === 0 ? '#ffb020' : '#6ea8ff', blur: 24 });
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`You ${s0} points  ·  AI ${s1} points`, W / 2, py + 124);
    ctx.fillText(`You captured ${g.capQuan[0]} quan, ${g.capStones[0]} stones  ·  AI captured ${g.capQuan[1]} quan, ${g.capStones[1]} stones`, W / 2, py + 156);
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(win === 0 ? `Great tactics! Win streak: ${g.streak} 🔥` : win === 1 ? 'Try again and watch for chain captures!' : 'An even match.', W / 2, py + 206);
    drawButton(ctx, overB, '🔄  New game', { hover: inRect(overB, st.ptr.x, st.ptr.y), size: 21 });
    ctx.restore();
  }

  const stop = runLoop((dt, t) => {
    const now = performance.now();
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (tm.ep !== g.epoch) {
        timers.splice(i, 1);
        continue;
      }
      tm.t -= dt;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        tm.fn();
      }
    }
    if (g.phase === 'anim' && g.anim) {
      const a = g.anim;
      a.t += dt;
      const landed = Math.min(a.seq.length, Math.floor(a.t / STEP) + (a.idx === 0 ? 1 : 0));
      while (a.idx < landed && a.idx < a.seq.length) {
        const to = a.seq[a.idx];
        g.counts[to]++;
        const from = a.idx === 0 ? cellCenter(a.cell) : cellCenter(a.seq[a.idx - 1]);
        g.flying = { t: 0, from, to: cellCenter(to) };
        sfx.tone(300 + rand(0, 200), 0.035, 'triangle', 0.08);
        a.idx++;
      }
      if (g.flying) g.flying.t += dt / STEP;
      if (a.t >= a.seq.length * STEP) finishSow(a);
    }
    for (const f of g.floaters) f.t += dt;
    g.floaters = g.floaters.filter((f) => f.t < 1.3);
    g.shake = Math.max(0, g.shake - dt * 30);
    parts.update(dt);

    // input
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        for (let i = 0; i < 3; i++) {
          if (inRect(levelBtn(i), c.x, c.y)) {
            g.level = i;
            store.set('oanquan:level', i);
            sfx.tone(440 + i * 100, 0.06, 'triangle', 0.12);
            break;
          }
        }
        if (inRect(menuB, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'over') {
        if (inRect(overB, c.x, c.y)) newGame();
        continue;
      }
      if (inRect(btnNew, c.x, c.y)) {
        newGame();
        break;
      }
      if (inRect(btnRules, c.x, c.y)) {
        g.showRules = !g.showRules;
        sfx.tone(420, 0.05, 'triangle', 0.1);
        break;
      }
      if (g.showRules || g.phase === 'anim' || g.phase === 'wait') continue;
      if (g.phase === 'select') {
        for (let i = 1; i <= 5; i++) {
          if (g.counts[i] > 0 && inRect(cellRect(i), c.x, c.y)) {
            g.selected = i;
            g.phase = 'dir';
            sfx.tone(440, 0.05, 'triangle', 0.1);
            break;
          }
        }
      } else if (g.phase === 'dir' && g.selected >= 0) {
        const r = cellRect(g.selected);
        const leftDir = g.selected <= 5 ? -1 : 1;
        const y = r.y + r.h / 2;
        if (Math.hypot(c.x - (r.x + r.w / 2 - 34), c.y - y) < 30) startSow(g.selected, leftDir);
        else if (Math.hypot(c.x - (r.x + r.w / 2 + 34), c.y - y) < 30) startSow(g.selected, -leftDir);
        else {
          let hit = false;
          for (let i = 1; i <= 5; i++) {
            if (g.counts[i] > 0 && inRect(cellRect(i), c.x, c.y)) {
              g.selected = i;
              sfx.tone(440, 0.05, 'triangle', 0.1);
              hit = true;
              break;
            }
          }
          if (!hit) g.phase = 'select';
        }
      }
    }
    if (g.phase === 'dir' && g.selected >= 0) {
      const leftDir = g.selected <= 5 ? -1 : 1;
      if (st.pressed.has('ArrowLeft') || st.pressed.has('a')) startSow(g.selected, leftDir);
      else if (st.pressed.has('ArrowRight') || st.pressed.has('d')) startSow(g.selected, -leftDir);
      else if (st.pressed.has('Escape')) g.phase = 'select';
    }
    if (st.pressed.has('r') && g.phase !== 'menu') newGame();
    if (g.phase === 'select' && !g.showRules && st.pressed.has('h')) {
      const h = hintChoice(g.counts, g.quan, 0);
      if (h) {
        g.msg = `Hint: cell ${h.cell} — sow to the ${h.dir === -1 ? 'left' : 'right'} (+${h.pts} points)`;
        g.msgColor = '#8fe3a4';
        sfx.tone(660, 0.1, 'triangle', 0.12);
      }
    }

    // draw
    ctx.save();
    if (g.shake > 0) ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake));
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ffcf7a', '#ff9d4d', '#ffe9c0'], n: 46, seed: 31, rise: 15 });
    if (g.phase === 'menu') {
      drawMenu();
    } else {
      drawHud();
      drawBoard(now);
      drawBottom();
      if (g.showRules) drawRules();
      if (g.phase === 'over') drawOver();
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    const hit = clamp(g.shake / 10, 0, 1);
    fx.render(t, {
      bloom: 0.45 + hit * 0.3,
      chroma: 0.25 + hit * 0.6,
      flash: hit * 0.08,
      glitch: hit * 0.15,
    });
    st.endFrame();
  });
  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void store;
  void fmt;
  void choice;
  void randInt;
}
