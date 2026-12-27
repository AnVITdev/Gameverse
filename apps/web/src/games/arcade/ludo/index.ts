// Cờ Cá Ngựa — view + input. Rules live in ./logic.ts (unit-tested in tests/ludo.test.ts).
import {
  Sfx, makeStage, runLoop, addCorner, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, randInt, rand, backdrop, store,
} from '../../../engine/core';
import {
  RING, START, BASE, LANE, SAFE, N, HOME, ringOf, pathCell, legalMoves, applyRoll, applyMove, passTurn,
  isHumanPlayer, clampHumanCount,
  type LudoState, type Pawn, type MoveOpt,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const CELL = 42, BX = 40, BY = 45;
const PX = 700, PW = 540;

const NAMES = ['Bạn', 'Máy Vàng', 'Máy Xanh Lá', 'Máy Xanh Dương'];
const COLORS = ['#e5484d', '#f5b82e', '#30b55b', '#3b82f6'];
const COLORS_LIGHT = ['#ffd7d8', '#ffeec2', '#cdf3d8', '#cfe0ff'];
const COLORS_DARK = ['#7c1d22', '#7a5608', '#135c2c', '#173e80'];

interface Anim { c: number; i: number; cells: number[]; t: number; dur: number; to: number; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('ludo');
  const st = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.66, chroma: 0.28, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.12, con: 1.04 });
  const parts = new Particles();

  type Phase = 'menu' | 'roll' | 'rolling' | 'choose' | 'anim' | 'wait' | 'over';
  const game: LudoState & {
    phase: Phase;
    face: number;
    rollT: number;
    moves: MoveOpt[];
    anim: Anim | null;
    log: { text: string; color: string }[];
    showRules: boolean;
    epoch: number;
    humans: number;
    diceSpeed: number;
  } = {
    pawns: [[], [], [], []] as Pawn[][],
    turn: 0,
    dice: 0,
    sixStreak: 0,
    winner: -1,
    phase: 'menu',
    face: 1,
    rollT: 0,
    moves: [],
    anim: null,
    log: [],
    showRules: false,
    epoch: 0,
    humans: store.get<number>('ludo:humans', 1),
    diceSpeed: store.get<number>('ludo:diceSpeed', 1),
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: game.epoch });

  const btnRoll: Rect = { x: PX + 8, y: 150, w: PW - 16, h: 66 };
  const btnNew: Rect = { x: PX, y: 648, w: 262, h: 50 };
  const btnRules: Rect = { x: PX + 278, y: 648, w: 262, h: 50 };
  const menuB1: Rect = { x: W / 2 - 170, y: 430, w: 340, h: 64 };
  const playerBtns = [2, 3, 4].map((n, i) => ({ n, r: { x: W / 2 - 150 + i * 100, y: 330, w: 90, h: 40 } as Rect }));
  const speedBtns = [1, 2].map((n, i) => ({ n, r: { x: W / 2 - 100 + i * 110, y: 380, w: 90, h: 40 } as Rect }));

  function addLog(text: string, color = '#aeb8e8') {
    game.log.push({ text, color });
    if (game.log.length > 4) game.log.shift();
  }

  function newGame() {
    game.epoch++;
    timers.length = 0;
    game.pawns = [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => ({ p: -1 })));
    game.turn = 0;
    game.dice = 0;
    game.sixStreak = 0;
    game.face = 1;
    game.moves = [];
    game.anim = null;
    game.winner = -1;
    game.log = [];
    game.showRules = false;
    game.phase = 'roll';
    addLog('Ván mới bắt đầu! Bạn đi trước.', '#ffd166');
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
    sfx.tone(660, 0.12, 'triangle', 0.16, undefined, 0.09);
  }

  function aiPick(c: number, opts: MoveOpt[]): MoveOpt {
    let best = opts[0], bestSc = -Infinity;
    for (const m of opts) {
      let sc = rand(0, 4);
      const pw = game.pawns[c][m.i];
      if (pw.p === -1) sc += 55;
      if (m.to === HOME) sc += 95;
      else if (m.to > 50) sc += 38;
      sc += m.to * 0.25;
      if (m.to <= 50) {
        const ring = ringOf(c, m.to);
        if (!SAFE.has(ring)) {
          let vic = 0;
          for (let o = 0; o < 4; o++) {
            if (o === c) continue;
            for (const ep of game.pawns[o]) if (ep.p >= 0 && ep.p <= 50 && ringOf(o, ep.p) === ring) vic++;
          }
          if (vic) sc += 95 * vic;
          let danger = 0;
          for (let o = 0; o < 4; o++) {
            if (o === c) continue;
            for (const ep of game.pawns[o]) {
              if (ep.p >= 0 && ep.p <= 50) {
                const dist = (ring - ringOf(o, ep.p) + 52) % 52;
                if (dist >= 1 && dist <= 6) danger = 1;
              }
            }
          }
          sc -= danger * 20;
        } else sc += 12;
      }
      if (sc > bestSc) {
        bestSc = sc;
        best = m;
      }
    }
    return best;
  }

  function beginTurn() {
    if (game.winner >= 0) return;
    game.moves = [];
    if (isHumanPlayer(game.turn, game.humans)) {
      game.phase = 'roll';
    } else {
      game.phase = 'wait';
      schedule(0.55 / game.diceSpeed, () => doRoll());
    }
  }

  function doRoll() {
    if (game.winner >= 0 || game.phase !== 'roll' && game.phase !== 'wait') {
      if (game.phase !== 'wait') return;
    }
    game.phase = 'rolling';
    game.rollT = 0.7 / game.diceSpeed;
    game.face = randInt(1, 6);
    sfx.noise(0.12, 0.12, 2400, 1.2);
  }

  function finishRoll() {
    const c = game.turn;
    const res = applyRoll(game, game.face);
    game.phase = 'wait';
    sfx.tone(500 + res.dice * 50, 0.12, 'triangle', 0.18);
    addLog(`${NAMES[c]} tung ra ${res.dice}.`, COLORS[c]);
    if (res.forfeit) {
      addLog('Ba lần 6 liên tiếp — mất lượt!', '#ff8f7a');
      schedule(0.9 / game.diceSpeed, () => nextTurn(true));
      return;
    }
    if (res.moves.length === 0) {
      addLog('Không có nước đi nào — nhường lượt.', '#8a95c9');
      schedule(0.85 / game.diceSpeed, () => nextTurn(true));
      return;
    }
    game.moves = res.moves;
    if (res.moves.length === 1) {
      schedule(0.35, () => startMove(res.moves[0]));
    } else if (c === 0) {
      game.phase = 'choose';
    } else {
      schedule(0.5 / game.diceSpeed, () => startMove(aiPick(c, res.moves)));
    }
  }

  function startMove(m: MoveOpt) {
    const c = game.turn;
    const pw = game.pawns[c][m.i];
    const cells: number[] = [];
    if (pw.p === -1) cells.push(-1, 0);
    else for (let p = pw.p; p <= m.to; p++) cells.push(p);
    game.moves = [];
    game.phase = 'anim';
    game.anim = { c, i: m.i, cells, t: 0, dur: (0.12 * (cells.length - 1) + 0.14) / game.diceSpeed, to: m.to };
    sfx.tone(360, 0.05, 'triangle', 0.1);
  }

  function finishMove(a: Anim) {
    const c = a.c;
    const res = applyMove(game, c, a.i, a.to);
    if (res.captured) {
      const [gx, gy] = pathCell(c, a.to);
      const px = BX + (gx + 0.5) * CELL, py = BY + (gy + 0.5) * CELL;
      parts.burst(px, py, 26, { colors: [COLORS[c], '#fff', '#ffd166'], speed: 240, size: 5, life: 0.6 });
      sfx.noise(0.14, 0.3, 800, 1.4);
      sfx.tone(220, 0.16, 'square', 0.14, 110);
      addLog(`${NAMES[c]} bắt ${res.captured} quân! Được đi tiếp.`, COLORS[c]);
    }
    if (res.home) {
      sfx.tone(700, 0.1, 'triangle', 0.18);
      sfx.tone(900, 0.16, 'triangle', 0.18, undefined, 0.09);
      addLog(`${NAMES[c]} đưa 1 quân về đích!`, COLORS[c]);
    }
    game.anim = null;
    if (res.won) {
      game.phase = 'over';
      game.moves = [];
      recordScore('ludo', game.winner === 0 ? 500 : 50);
      sfx.tone(523, 0.16, 'triangle', 0.2);
      sfx.tone(659, 0.16, 'triangle', 0.2, undefined, 0.14);
      sfx.tone(784, 0.36, 'triangle', 0.2, undefined, 0.28);
      return;
    }
    game.phase = 'wait';
    if (res.extra) {
      addLog(`${NAMES[c]} được tung lại.`, '#8a95c9');
      schedule(0.45 / game.diceSpeed, () => beginTurn());
    } else {
      schedule(0.35 / game.diceSpeed, () => nextTurn(true));
    }
  }

  function nextTurn(advance: boolean) {
    if (advance) passTurn(game);
    game.phase = 'wait';
    game.anim = null;
    game.moves = [];
    schedule(0.1, () => beginTurn());
  }

  // ---------- drawing ----------
  function cellRect(gx: number, gy: number) {
    return { x: BX + gx * CELL, y: BY + gy * CELL, w: CELL, h: CELL };
  }

  function pawnPos(c: number, i: number, p: number): [number, number] {
    if (p < 0) {
      const [bx, by] = BASE[c];
      return [BX + (bx + 1.55 + (i % 2) * 2.55) * CELL, BY + (by + 1.55 + ((i >> 1) * 2.55)) * CELL];
    }
    if (p === HOME) {
      const dx = (i % 2 === 0 ? -1 : 1) * 0.34 * CELL;
      const dy = (i >> 1 === 0 ? -1 : 1) * 0.3 * CELL;
      return [BX + 7.5 * CELL + dx * 0.8, BY + 7.5 * CELL + dy * 0.7];
    }
    const [gx, gy] = pathCell(c, p);
    return [BX + (gx + 0.5) * CELL, BY + (gy + 0.5) * CELL];
  }

  function drawPawn(c: number, x: number, y: number, r: number, highlight: boolean, now: number) {
    ctx.save();
    if (highlight) {
      const a = 0.45 + 0.35 * Math.sin(now / 150);
      ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r + 6 + 2 * Math.sin(now / 150), 0, TAU);
      ctx.stroke();
    }
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, COLORS[c]);
    g.addColorStop(1, COLORS_DARK[c]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,.65)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.32, y - r * 0.38, r * 0.3, r * 0.18, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBoard(now: number) {
    // frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    rr(ctx, BX - 12, BY - 12, N * CELL + 24, N * CELL + 24, 22);
    const fg = ctx.createLinearGradient(BX, BY, BX + N * CELL, BY + N * CELL);
    fg.addColorStop(0, '#4960c0');
    fg.addColorStop(0.3, '#26306a');
    fg.addColorStop(0.7, '#1a2048');
    fg.addColorStop(1, '#3a2a6a');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();
    rr(ctx, BX, BY, N * CELL, N * CELL, 14);
    ctx.fillStyle = 'rgba(240,242,250,.96)';
    ctx.fill();
    ctx.save();
    rr(ctx, BX, BY, N * CELL, N * CELL, 14);
    ctx.clip();

    // bases
    for (let c = 0; c < 4; c++) {
      const [bx, by] = BASE[c];
      rr(ctx, BX + bx * CELL + 4, BY + by * CELL + 4, 6 * CELL - 8, 6 * CELL - 8, 18);
      const bg = ctx.createLinearGradient(BX + bx * CELL, BY + by * CELL, BX + (bx + 6) * CELL, BY + (by + 6) * CELL);
      bg.addColorStop(0, COLORS[c]);
      bg.addColorStop(1, COLORS_DARK[c]);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, BX + (bx + 1) * CELL, BY + (by + 1) * CELL, 4 * CELL, 4 * CELL, 16);
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const [sx, sy] = pawnPos(c, i, -1);
        ctx.beginPath();
        ctx.arc(sx, sy, 15, 0, TAU);
        ctx.fillStyle = COLORS_LIGHT[c];
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.08)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // centre triangles
    const cx = BX + 7.5 * CELL, cy = BY + 7.5 * CELL;
    const half = 1.5 * CELL;
    const tri: [number, number, number, number][] = [
      [cx - half, cy - half, cx + half, cy - half],
      [cx + half, cy - half, cx + half, cy + half],
      [cx + half, cy + half, cx - half, cy + half],
      [cx - half, cy + half, cx - half, cy - half],
    ];
    const triColor = [2, 3, 0, 1];
    for (let k = 0; k < 4; k++) {
      const g = ctx.createLinearGradient(tri[k][0], tri[k][1], tri[k][3], tri[k][2]);
      g.addColorStop(0, COLORS_DARK[triColor[k]]);
      g.addColorStop(1, COLORS[triColor[k]]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tri[k][0], tri[k][1]);
      ctx.lineTo(tri[k][2], tri[k][3]);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // centre star
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rad = k % 2 === 0 ? 17 : 8;
      const an = -Math.PI / 2 + (k * Math.PI) / 5;
      ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fill();
    ctx.restore();

    const paintCell = (gx: number, gy: number, fill: string | CanvasGradient) => {
      const r = cellRect(gx, gy);
      ctx.fillStyle = fill;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      g.addColorStop(0, 'rgba(255,255,255,.22)');
      g.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(0,0,0,.1)');
      ctx.fillStyle = g;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = 'rgba(60, 70, 110, .3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    };
    const star = (gx: number, gy: number, color: string, alpha: number) => {
      const r = cellRect(gx, gy);
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rad = k % 2 === 0 ? 12 : 5.5;
        const an = -Math.PI / 2 + (k * Math.PI) / 5;
        ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad);
      }
      ctx.closePath();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = alpha * 0.6;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    };

    // lanes first, then ring cells on top
    for (let c = 0; c < 4; c++) {
      for (const [gx, gy] of LANE[c]) {
        const r = cellRect(gx, gy);
        const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        g.addColorStop(0, COLORS[c]);
        g.addColorStop(1, COLORS_DARK[c]);
        paintCell(gx, gy, g);
      }
    }
    RING.forEach(([gx, gy], idx) => {
      const isStart = START.indexOf(idx);
      if (isStart >= 0) {
        const r = cellRect(gx, gy);
        const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        g.addColorStop(0, COLORS[isStart]);
        g.addColorStop(1, COLORS_DARK[isStart]);
        paintCell(gx, gy, g);
        // small arrow marker
        star(gx, gy, '#ffffff', 0.95);
      } else if (SAFE.has(idx)) {
        paintCell(gx, gy, '#fbfbfd');
        const owner = [0, 1, 2, 3].find((c) => (START[c] + 8) % 52 === idx) ?? 0;
        star(gx, gy, COLORS[owner], 0.9);
      } else {
        paintCell(gx, gy, '#f6f7fb');
      }
    });

    rr(ctx, BX, BY, N * CELL, N * CELL, 14);
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // pawns: spread own pawns that share a ring cell
    for (let c = 0; c < 4; c++) {
      const groups: Record<string, number[]> = {};
      game.pawns[c].forEach((pw, i) => {
        if (pw.p >= 0 && pw.p <= 50) {
          const k = String(ringOf(c, pw.p));
          (groups[k] ??= []).push(i);
        }
      });
      game.pawns[c].forEach((pw, i) => {
        let [x, y] = pawnPos(c, i, pw.p);
        if (pw.p >= 0 && pw.p <= 50) {
          const g = groups[String(ringOf(c, pw.p))];
          if (g.length > 1) {
            const k = g.indexOf(i);
            x += (k - (g.length - 1) / 2) * 11;
            y += k % 2 === 0 ? -4 : 4;
          }
        }
        const hl = game.phase === 'choose' && c === 0 && game.moves.some((m) => m.i === i);
        const r = pw.p === HOME ? 11 : hl ? 14 + Math.sin(now / 150) * 1.5 : 14;
        drawPawn(c, x, y, r, hl, now);
      });
    }

    // moving pawn on top
    if (game.anim) {
      const a = game.anim;
      const k = clamp(a.t / a.dur, 0, 1);
      const f = k * (a.cells.length - 1);
      const i0 = Math.min(a.cells.length - 2, Math.floor(f));
      const i1 = i0 + 1;
      const u = easeInOut(f - i0);
      const [x0, y0] = pawnPos(a.c, a.i, a.cells[i0]);
      const [x1, y1] = pawnPos(a.c, a.i, a.cells[i1]);
      drawPawn(a.c, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 5, 16, false, now);
    }
    // soft vignette inside the board
    const vg = ctx.createRadialGradient(BX + N * CELL / 2, BY + N * CELL / 2, N * CELL * 0.3, BX + N * CELL / 2, BY + N * CELL / 2, N * CELL * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(10,10,30,.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(BX, BY, N * CELL, N * CELL);
    ctx.restore();
    // gold rim + moving sheen
    ctx.save();
    const rim = ctx.createLinearGradient(BX - 12, BY - 12, BX + N * CELL + 12, BY + N * CELL + 12);
    rim.addColorStop(0, '#ffe6a8');
    rim.addColorStop(0.3, '#b8862f');
    rim.addColorStop(0.6, '#ffdf9a');
    rim.addColorStop(1, '#8a5f1e');
    ctx.shadowColor = 'rgba(255, 205, 120, .45)';
    ctx.shadowBlur = 16;
    rr(ctx, BX - 12, BY - 12, N * CELL + 24, N * CELL + 24, 22);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    sheen(ctx, BX, BY, N * CELL, N * CELL, 14, now / 1000, { speed: 0.16, strength: 0.09, rgb: '255,245,225' });
    parts.draw(ctx);
  }

  function easeInOut(x: number) {
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  function drawDiceFace(x: number, y: number, s: number, v: number) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    rr(ctx, x, y, s, s, s * 0.2);
    const g = ctx.createLinearGradient(x, y, x + s, y + s);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#f2f4fb');
    g.addColorStop(1, '#b9c2e0');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    rr(ctx, x, y, s, s, s * 0.2);
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    rr(ctx, x + s * 0.14, y + s * 0.1, s * 0.72, s * 0.18, s * 0.09);
    ctx.fill();
    const p = s * 0.24;
    const pts: Record<number, [number, number][]> = {
      1: [[0.5, 0.5]],
      2: [[0.27, 0.27], [0.73, 0.73]],
      3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
      4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
      5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
      6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
    };
    const pips = pts[v] ?? pts[1];
    for (const [px, py] of pips) {
      ctx.fillStyle = v === 1 ? '#d92d3a' : '#232a45';
      ctx.beginPath();
      ctx.arc(x + s * px, y + s * py, p * (v === 1 ? 0.75 : 0.55), 0, TAU);
      ctx.fill();
    }
  }

  function drawPanel(now: number) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = `900 32px 'Be Vietnam Pro', system-ui, sans-serif`;
    const tg = ctx.createLinearGradient(0, 26, 0, 60);
    tg.addColorStop(0, '#fff8ec');
    tg.addColorStop(0.5, '#ffe0b0');
    tg.addColorStop(1, '#ff8f6b');
    ctx.save();
    ctx.shadowColor = 'rgba(255,150,100,.8)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = tg;
    ctx.font = `900 32px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🏇 CỜ CÁ NGỰA', PX, 56);
    ctx.restore();
    ctx.fillStyle = '#a9b2e6';
    ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('ĐƯA CẢ 4 QUÂN VỀ ĐÍCH TRƯỚC ĐỐI THỦ', PX + 2, 78);

    glass(ctx, PX, 94, PW, 46, 12, { sheen: now / 1000 * 0.55 });
    ctx.beginPath();
    ctx.arc(PX + 26, 117, 10, 0, TAU);
    ctx.fillStyle = COLORS[game.turn];
    ctx.fill();
    ctx.fillStyle = '#eef1ff';
    ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    const status =
      game.phase === 'rolling' ? 'Đang lắc xúc xắc…'
      : game.phase === 'roll' ? 'Lượt của bạn — hãy tung xúc xắc!'
      : game.phase === 'choose' ? 'Nhấn vào quân sáng để di chuyển'
      : game.phase === 'anim' ? 'Đang di chuyển…'
      : game.turn === 0 ? 'Lượt của bạn' : `Lượt của ${NAMES[game.turn]}`;
    ctx.fillText(status, PX + 48, 118);

    const canRoll = game.phase === 'roll';
    drawButton(ctx, btnRoll, canRoll ? '🎲  Tung xúc xắc  (Space)' : game.phase === 'rolling' ? '🎲  …' : `🎲  Xúc xắc: ${game.dice || '—'}`, {
      hover: inRect(btnRoll, st.ptr.x, st.ptr.y),
      disabled: !canRoll,
      color: game.turn === 0 ? [COLORS[0], COLORS_DARK[0]] : ['#2b3a8a', '#4a63e8'],
      size: 21,
    });
    if (game.phase !== 'rolling' && game.dice && !canRoll) {
      drawDiceFace(btnRoll.x + btnRoll.w - 58, btnRoll.y + 9, 48, game.dice);
    } else if (game.phase === 'rolling') {
      drawDiceFace(btnRoll.x + btnRoll.w - 58, btnRoll.y + 8 + Math.sin(now / 40) * 3, 48, game.face);
    }

    for (let c = 0; c < 4; c++) {
      const r: Rect = { x: PX, y: 234 + c * 62, w: PW, h: 52 };
      const active = game.turn === c && game.phase !== 'over';
      glass(ctx, r.x, r.y, r.w, r.h, 14, {
        top: active ? 'rgba(56,68,138,.94)' : 'rgba(30,38,86,.84)',
        fill: active ? 'rgba(24,30,72,.9)' : 'rgba(12,16,40,.82)',
        bottom: active ? 'rgba(14,18,48,.94)' : 'rgba(8,10,28,.9)',
        border: active ? COLORS[c] : 'rgba(120, 140, 255, .18)',
        borderW: active ? 2.5 : 1.2,
        glow: active ? COLORS[c] : undefined,
        sheen: active ? now / 1000 * 0.6 : undefined,
        shadow: 0,
      });
      ctx.beginPath();
      ctx.arc(r.x + 32, r.y + 26, 16, 0, TAU);
      ctx.fillStyle = COLORS[c];
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(NAMES[c] + (c === 0 ? '  (bạn)' : ''), r.x + 60, r.y + 26);
      const finished = game.pawns[c].filter((p) => p.p === HOME).length;
      const inLane = game.pawns[c].filter((p) => p.p > 50 && p.p < HOME).length;
      const onBoard = game.pawns[c].filter((p) => p.p >= 0 && p.p <= 50).length;
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#aeb8e8';
      ctx.fillText(`🏠 ${finished}/4`, r.x + r.w - 16, r.y + 18);
      ctx.fillStyle = '#6f7ab5';
      ctx.fillText(`Trên bàn ${onBoard} · Chuồng ${inLane}`, r.x + r.w - 16, r.y + 36);
    }

    glass(ctx, PX, 486, PW, 148, 14, { top: 'rgba(26,34,80,.8)', fill: 'rgba(8,12,32,.74)', bottom: 'rgba(5,7,20,.86)', border: 'rgba(120, 140, 255, .2)' });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `500 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    game.log.slice(-4).forEach((l, i) => {
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, PX + 16, 486 + 26 + i * 28);
    });

    drawButton(ctx, btnNew, '🔄  Ván mới', { hover: inRect(btnNew, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 16 });
    drawButton(ctx, btnRules, game.showRules ? '✖  Đóng luật' : '📜  Luật chơi', { hover: inRect(btnRules, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 16 });
    if (game.showRules) drawRules();
  }

  function drawRules() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .78)';
    ctx.fillRect(BX - 12, BY - 12, N * CELL + 24, N * CELL + 24);
    const r: Rect = { x: BX + 28, y: BY + 30, w: N * CELL - 56, h: N * CELL - 84 };
    glass(ctx, r.x, r.y, r.w, r.h, 18, { border: 'rgba(255,210,130,.45)', glow: 'rgba(255,190,90,.2)', shadow: 30 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('📜 Luật chơi', r.x + 26, r.y + 46);
    const lines = [
      '• Mỗi người có 4 quân trong chuồng. Tung xúc xắc để di chuyển.',
      '• Ra quân: chỉ khi tung được 6, bạn mới đưa 1 quân từ chuồng ra ô xuất phát.',
      '• Tung được 6 thì được tung thêm một lần. Ba lần 6 liên tiếp thì mất lượt.',
      '• Không có nước đi hợp lệ thì nhường lượt cho người kế tiếp.',
      '• Đi đúng số nút. Muốn vào đích phải đi vừa đủ, không được dư.',
      '• Rơi vào ô có quân đối thủ (trừ ô an toàn ★ và ô xuất phát của họ)',
      '   thì bạn bắt quân đó về chuồng và được đi tiếp.',
      '• Ô có ngôi sao ★ là ô an toàn: không bắt quân, không bị bắt.',
      '• Về đích thì được đi tiếp. Ai đưa đủ 4 quân về đích trước sẽ thắng.',
      '',
      'Điều khiển: nhấn nút Tung xúc xắc (hoặc Space), rồi nhấn vào quân muốn đi.',
    ];
    ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#dfe5ff';
    lines.forEach((l, i) => ctx.fillText(l, r.x + 26, r.y + 92 + i * 29));
    ctx.restore();
  }

  function drawMenu(now: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .7)';
    ctx.fillRect(0, 0, W, H);
    const pw = 680, ph = 500, px = (W - pw) / 2, py = (H - ph) / 2;
    glass(ctx, px, py, pw, ph, 28, { top: 'rgba(40,56,128,.88)', fill: 'rgba(12,16,46,.82)', bottom: 'rgba(6,8,24,.93)', border: 'rgba(130,190,255,.5)', glow: 'rgba(110,170,255,.28)', sheen: now / 1000, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, py + 46, 0, py + 102);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#ffe6c0');
    tg.addColorStop(1, '#ff9a72');
    ctx.save();
    ctx.shadowColor = 'rgba(255,150,100,.85)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = tg;
    ctx.font = `900 54px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🏇 CỜ CÁ NGỰA', W / 2, py + 96);
    ctx.restore();
    ctx.fillStyle = '#c3cbf2';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Trò chơi tuổi thơ, bản 4 người: bạn (Đỏ) đấu với 3 máy.', W / 2, py + 136);
    for (let c = 0; c < 4; c++) drawPawn(c, W / 2 - 120 + c * 80, py + 206, 22, false, now);
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Tung xúc xắc, ra quân khi được 6, bắt quân đối thủ, về đích đủ 4 quân.', W / 2, py + 278);
    ctx.fillText('Máy biết tính toán: ưu tiên bắt quân, về đích và tránh ô nguy hiểm.', W / 2, py + 304);
    ctx.fillStyle = '#c3cbf2';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`Số người chơi (người thật): ${game.humans}`, W / 2, 318);
    for (const pb of playerBtns) {
      drawButton(ctx, pb.r, String(pb.n), { hover: inRect(pb.r, st.ptr.x, st.ptr.y), color: game.humans === pb.n ? ['#7a3a9c', '#b04bd8'] : ['#2a3158', '#3a4270'], size: 16 });
    }
    ctx.fillText(`Tốc độ hoạt ảnh: ${game.diceSpeed === 1 ? 'Bình thường' : 'Nhanh'}`, W / 2, 368);
    for (const sb of speedBtns) {
      drawButton(ctx, sb.r, sb.n === 1 ? 'Bình thường' : 'Nhanh', { hover: inRect(sb.r, st.ptr.x, st.ptr.y), color: game.diceSpeed === sb.n ? ['#7a3a9c', '#b04bd8'] : ['#2a3158', '#3a4270'], size: 13 });
    }
    drawButton(ctx, menuB1, '🎲  Bắt đầu chơi', { hover: inRect(menuB1, st.ptr.x, st.ptr.y), size: 22 });
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Chúc bạn may mắn!', W / 2, py + ph - 28);
    ctx.restore();
  }

  function drawOver(now: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .74)';
    ctx.fillRect(0, 0, W, H);
    const pw = 600, ph = 400, px = (W - pw) / 2, py = (H - ph) / 2;
    const win = game.winner === 0;
    glass(ctx, px, py, pw, ph, 26, { top: win ? 'rgba(84,62,24,.92)' : 'rgba(40,52,120,.92)', fill: 'rgba(12,16,46,.88)', bottom: 'rgba(6,8,24,.94)', border: win ? 'rgba(255,210,100,.75)' : 'rgba(130,150,255,.45)', glow: win ? 'rgba(255,200,90,.4)' : 'rgba(110,170,255,.2)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, win ? '🏆 BẠN THẮNG!' : `${NAMES[game.winner]} thắng!`, W / 2, py + 86, { size: 44, color: win ? '#ffd166' : '#fff', glow: win ? '#ffb020' : '#6ea8ff', blur: 24 });
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(game.winner === 0 ? 'Cả 4 quân đã về đích. Tuyệt vời!' : 'Đừng buồn, ván sau sẽ khác!', W / 2, py + 124);
    for (let c = 0; c < 4; c++) drawPawn(c, W / 2 - 120 + c * 80, py + 190, 22, false, now);
    const b1: Rect = { x: W / 2 - 180, y: py + ph - 120, w: 360, h: 64 };
    drawButton(ctx, b1, '🔄  Chơi ván mới', { hover: inRect(b1, st.ptr.x, st.ptr.y), size: 20 });
    ctx.restore();
    for (const c of st.clicks) if (inRect(b1, c.x, c.y)) newGame();
  }

  const stop = runLoop((dt, t) => {
    const now = performance.now();
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (tm.ep !== game.epoch) {
        timers.splice(i, 1);
        continue;
      }
      tm.t -= dt;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        tm.fn();
      }
    }
    if (game.phase === 'rolling') {
      game.rollT -= dt;
      if (Math.floor(now / 70) !== Math.floor((now - dt * 1000) / 70)) {
        game.face = randInt(1, 6);
        sfx.tone(300 + rand(0, 300), 0.03, 'square', 0.06);
      }
      if (game.rollT <= 0) finishRoll();
    }
    if (game.phase === 'anim' && game.anim) {
      game.anim.t += dt;
      if (game.anim.t >= game.anim.dur) finishMove(game.anim);
    }
    parts.update(dt);

    for (const c of st.clicks) {
      if (game.phase === 'menu') {
        for (const pb of playerBtns) if (inRect(pb.r, c.x, c.y)) { game.humans = clampHumanCount(pb.n); store.set('ludo:humans', game.humans); }
        for (const sb of speedBtns) if (inRect(sb.r, c.x, c.y)) { game.diceSpeed = sb.n; store.set('ludo:diceSpeed', game.diceSpeed); }
        if (inRect(menuB1, c.x, c.y)) newGame();
        continue;
      }
      if (game.phase === 'over') continue;
      if (inRect(btnNew, c.x, c.y)) {
        newGame();
        break;
      }
      if (inRect(btnRules, c.x, c.y)) {
        game.showRules = !game.showRules;
        sfx.tone(420, 0.05, 'triangle', 0.1);
        break;
      }
      if (game.showRules) continue;
      if (inRect(btnRoll, c.x, c.y) && game.phase === 'roll') {
        doRoll();
        break;
      }
      if (game.phase === 'choose') {
        let picked = -1;
        for (const m of game.moves) {
          const pw = game.pawns[0][m.i];
          const [x, y] = pawnPos(0, m.i, pw.p);
          if (Math.hypot(c.x - x, c.y - y) <= 28) {
            picked = m.i;
            break;
          }
        }
        if (picked >= 0) {
          startMove(game.moves.find((q) => q.i === picked)!);
          break;
        }
      }
    }
    if (st.pressed.has(' ') && game.phase === 'roll') {
      doRoll();
      st.pressed.delete(' ');
    }
    if (st.pressed.has('Escape') && game.phase !== 'menu') game.showRules = false;

    drawScene(ctx, BG_IMG, W, H, t, { dim: game.phase === 'menu' ? 0.22 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ff6b6b', '#ffd166', '#6ee7a0', '#7ab8ff'], n: 46, seed: 21, rise: 14 });
    if (game.phase === 'menu') {
      drawBoard(now);
      ctx.fillStyle = 'rgba(4,6,16,.3)';
      ctx.fillRect(0, 0, W, H);
      drawMenu(now);
    } else {
      drawBoard(now);
      drawPanel(now);
      if (game.phase === 'over') drawOver(now);
    }
    vignette(ctx, W, H, game.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, {
      bloom: game.phase === 'rolling' ? 0.6 : 0.4,
      chroma: game.phase === 'rolling' ? 0.5 : 0.28,
      flash: game.phase === 'over' ? 0.05 : 0,
    });
    st.endFrame();
  });
  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
}
