// Chess — full rules, AI (minimax + alpha-beta + quiescence), undo, hint, move list.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, easeOutCubic, rand, choice, backdrop, fmt,
} from '../../../engine/core';
import {
  PT, Move, CState, FILES, GLYPH, sqName, initState, kingSq, inCheck, applyMove, genMoves, bestMove, toSan, isHumanTurn, aiToMove,
  positionKey, outcome, TIME_OPTIONS, clockTick, fmtClock,
} from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { BG } from './bg';


// ---------- UI ----------
const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const BX = 64, BY = 48, SQ = 78, BS = SQ * 8;
const PANEL_X = 740, PANEL_W = 476;
const LEVELS = [
  { name: 'Easy', depth: 1, wiggle: 70 },
  { name: 'Normal', depth: 2, wiggle: 12 },
  { name: 'Hard', depth: 3, wiggle: 0 },
  { name: 'ASIA', depth: 4, wiggle: 0 },
];

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('chess');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.35, thr: 0.7, chroma: 0.25, scan: 0.03, grain: 0.04, vig: 0.16, sat: 1.08, con: 1.04, tint: [1.02, 1, 0.97] });
  const parts = new Particles();

  interface Snap { s: CState; move: Move | null; san: string; }
  const game = {
    mode: 'menu' as 'menu' | 'ai' | 'pvp',
    level: store.get<number>('chess:level', 1),
    color: store.get<number>('chess:color', 0),
    snaps: [] as Snap[],
    cur: 0,
    selected: -1,
    targets: [] as Move[],
    legal: [] as Move[],
    over: false,
    result: '',
    resultSub: '',
    keys: [] as string[],
    anim: null as { from: number; to: number; t0: number } | null,
    thinking: false,
    hint: null as { from: number; to: number; until: number } | null,
    promo: null as { from: number; to: number; options: Move[] } | null,
    flash: 0,
    gen: 0,
    lastMoveTo: -1,
    lastMoveFrom: -1,
    timeOpt: store.get<number>('chess:time', 0),
    clock: [0, 0] as [number, number],
  };
  const state = () => game.snaps[game.cur].s;
  // When the player holds the Black piece, he turns the table so that his piece is below
  const flipped = () => game.mode === 'ai' && game.color === 1;
  const sqD = (i: number) => (flipped() ? i ^ 63 : i);
  const cellX = (i: number) => BX + (sqD(i) & 7) * SQ;
  const cellY = (i: number) => BY + (sqD(i) >> 3) * SQ;

  const btnRestart: Rect = { x: PANEL_X, y: 596, w: 226, h: 48 };
  const btnUndo: Rect = { x: PANEL_X, y: 538, w: 226, h: 48 };
  const btnHint: Rect = { x: PANEL_X + 246, y: 538, w: 230, h: 48 };
  const btnMenu: Rect = { x: PANEL_X + 246, y: 596, w: 230, h: 48 };

  // ---------- save & continue unfinished game ----------
  const SAVE_KEY = 'chess:save';
  interface SaveData {
    mode: 'ai' | 'pvp';
    level: number;
    color: number;
    timeOpt: number;
    clock: [number, number];
    cur: number;
    snaps: Snap[];
    over: boolean;
    result: string;
    resultSub: string;
  }
  function saveGame() {
    if (game.mode === 'menu' || game.snaps.length === 0) return;
    const d: SaveData = {
      mode: game.mode, level: game.level, color: game.color, timeOpt: game.timeOpt,
      clock: [game.clock[0], game.clock[1]], cur: game.cur, snaps: game.snaps,
      over: game.over, result: game.result, resultSub: game.resultSub,
    };
    store.set(SAVE_KEY, d);
  }
  function clearSave() {
    store.set(SAVE_KEY, null);
  }
  function hasSave(): SaveData | null {
    const d = store.get<SaveData | null>(SAVE_KEY, null);
    if (!d || (d.mode !== 'ai' && d.mode !== 'pvp')) return null;
    if (!Array.isArray(d.snaps) || d.snaps.length === 0 || typeof d.cur !== 'number') return null;
    const snap = d.snaps[d.cur];
    if (!snap || !snap.s || !Array.isArray(snap.s.b) || snap.s.b.length !== 64) return null;
    return d;
  }
  function resumeGame() {
    const d = hasSave();
    if (!d) return;
    game.mode = d.mode;
    game.level = clamp(Math.round(d.level), 0, LEVELS.length - 1);
    game.color = d.color === 1 ? 1 : 0;
    game.timeOpt = TIME_OPTIONS.some((o) => o.secs === d.timeOpt) ? d.timeOpt : 0;
    game.cur = clamp(d.cur, 0, d.snaps.length - 1);
    game.snaps = d.snaps.slice(0, game.cur + 1);
    game.keys = game.snaps.map((x) => positionKey(x.s));
    game.clock = d.clock && d.clock.length === 2
      ? [Math.max(0, d.clock[0]), Math.max(0, d.clock[1])]
      : game.timeOpt > 0 ? [game.timeOpt, game.timeOpt] : [0, 0];
    game.over = !!d.over;
    game.result = typeof d.result === 'string' ? d.result : '';
    game.resultSub = typeof d.resultSub === 'string' ? d.resultSub : '';
    game.selected = -1;
    game.targets = [];
    game.promo = null;
    game.hint = null;
    game.anim = null;
    game.thinking = false;
    const last = game.snaps[game.cur].move;
    game.lastMoveFrom = last ? last.from : -1;
    game.lastMoveTo = last ? last.to : -1;
    game.legal = genMoves(state());
    game.gen++;
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
    if (!game.over && aiToMove(game.mode, state().turn, game.color)) aiTurn();
  }

  function startGame(mode: 'ai' | 'pvp') {
    game.mode = mode;
    game.clock = game.timeOpt > 0 ? [game.timeOpt, game.timeOpt] : [0, 0];
    game.snaps = [{ s: initState(), move: null, san: '' }];
    game.cur = 0;
    game.selected = -1;
    game.targets = [];
    game.legal = genMoves(state());
    game.over = false;
    game.result = '';
    game.resultSub = '';
    game.keys = [positionKey(state())];
    game.anim = null;
    game.thinking = false;
    game.hint = null;
    game.promo = null;
    game.gen++;
    game.lastMoveFrom = game.lastMoveTo = -1;
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
    // play as black: the AI opens with white
    if (aiToMove(game.mode, state().turn, game.color)) aiTurn();
    saveGame();
  }

  function makeMove(m: Move) {
    const s = state();
    const san = toSan(s, m, applyMove(s, m));
    const ns = applyMove(s, m);
    const cap = s.b[m.to] || m.ep;
    sfx.unlock();
    if (m.castle !== undefined) {
      sfx.tone(300, 0.08, 'triangle', 0.18);
      sfx.tone(420, 0.1, 'triangle', 0.18, undefined, 0.09);
    } else if (cap) {
      sfx.noise(0.09, 0.3, 900, 1.4);
      sfx.tone(180, 0.1, 'square', 0.12, 120);
      const to = m.to;
      parts.burst(BX + (to & 7) * SQ + SQ / 2, BY + (to >> 3) * SQ + SQ / 2, 14, { colors: ['#ffd166', '#ff8f5a', '#fff'], speed: 180, size: 4, life: 0.4 });
    } else {
      sfx.tone(m.promo ? 600 : 320, 0.07, 'triangle', 0.16);
      if (m.promo) sfx.tone(800, 0.12, 'triangle', 0.16, undefined, 0.07);
    }
    game.snaps.push({ s: ns, move: m, san });
    game.keys.push(positionKey(ns));
    game.cur = game.snaps.length - 1;
    game.selected = -1;
    game.targets = [];
    game.hint = null;
    game.lastMoveFrom = m.from;
    game.lastMoveTo = m.to;
    game.anim = { from: m.from, to: m.to, t0: performance.now() };
    game.legal = genMoves(ns);
    if (inCheck(ns, ns.turn)) {
      sfx.tone(700, 0.1, 'sine', 0.2);
      sfx.tone(560, 0.16, 'sine', 0.2, 520, 0.1);
      game.flash = 1;
    }
    const oc = outcome(ns, game.keys);
    if (oc.over) {
      game.over = true;
      const w = oc.winner;
      recordScore('chess', oc.reason === 'checkmate' ? (game.mode === 'pvp' ? 50 : w === game.color ? 400 : 50) : 100);
      if (oc.reason === 'checkmate') {
        if (game.mode === 'pvp') game.result = w === 0 ? 'Checkmate! White wins' : 'Checkmate! Black wins';
        else game.result = w === 0 ? 'Checkmate! White wins 🏆' : 'Checkmate! Black wins 🏆';
        game.resultSub = 'No legal move to escape check.';
      } else if (oc.reason === 'stalemate') {
        game.result = 'Draw — stalemate';
        game.resultSub = 'Not in check but no legal moves (stalemate).';
      } else if (oc.reason === 'fifty') {
        game.result = 'Draw — 50-move rule';
        game.resultSub = '50 consecutive moves with no capture and no pawn move.';
      } else if (oc.reason === 'threefold') {
        game.result = 'Draw — threefold repetition';
        game.resultSub = 'The exact same position (pieces, turn, castling rights) repeats 3 times.';
      } else {
        game.result = 'Draw — insufficient material';
        game.resultSub = 'Only kings or king + 1 minor piece remain — checkmate is impossible.';
      }
      sfx.tone(523, 0.16, 'triangle', 0.2);
      sfx.tone(659, 0.16, 'triangle', 0.2, undefined, 0.14);
      sfx.tone(784, 0.3, 'triangle', 0.2, undefined, 0.28);
      clearSave();
      return;
    }
    if (aiToMove(game.mode, ns.turn, game.color)) aiTurn();
    saveGame();
  }

  function aiTurn() {
    const g = game.gen;
    game.thinking = true;
    setTimeout(() => {
      if (g !== game.gen || game.over || game.cur !== game.snaps.length - 1) {
        game.thinking = false;
        return;
      }
      const lv = LEVELS[game.level];
      const m = bestMove(state(), lv.depth, lv.wiggle);
      game.thinking = false;
      if (g !== game.gen) return;
      if (m) makeMove(m);
    }, 60);
  }

  function trySelect(sq: number) {
    const s = state();
    const p = s.b[sq];
    const humanTurn = game.mode === 'pvp' || (isHumanTurn(game.mode, s.turn, game.color) && !game.thinking);
    const t = game.targets.find((m) => m.to === sq);
    if (t && game.selected >= 0) {
      if (t.promo) {
        const opts = game.targets.filter((m) => m.to === sq && m.promo);
        game.promo = { from: game.selected, to: sq, options: opts };
        sfx.tone(440, 0.06, 'triangle', 0.14);
      } else {
        makeMove(t);
      }
      return;
    }
    if (!humanTurn || game.over) return;
    if (p && p.c === s.turn) {
      if (game.selected === sq) {
        game.selected = -1;
        game.targets = [];
      } else {
        game.selected = sq;
        game.targets = game.legal.filter((m) => m.from === sq);
        sfx.tone(420, 0.04, 'triangle', 0.1);
      }
    } else {
      game.selected = -1;
      game.targets = [];
    }
  }

  function undo() {
    if (game.thinking || game.snaps.length <= 1) return;
    game.gen++;
    const back = game.mode === 'ai' ? 2 : 1;
    for (let k = 0; k < back && game.snaps.length > 1; k++) game.snaps.pop();
    game.keys.length = game.snaps.length;
    game.anim = null;
    game.cur = game.snaps.length - 1;
    const last = game.snaps[game.cur].move;
    game.lastMoveFrom = last ? last.from : -1;
    game.lastMoveTo = last ? last.to : -1;
    game.selected = -1;
    game.targets = [];
    game.promo = null;
    game.hint = null;
    game.over = false;
    game.result = '';
    game.resultSub = '';
    game.legal = genMoves(state());
    saveGame();
    sfx.tone(300, 0.08, 'sine', 0.14, 200);
  }

  function hint() {
    if (game.over || game.thinking) return;
    const s = state();
    if (game.mode === 'ai' && !isHumanTurn(game.mode, s.turn, game.color)) return;
    const m = bestMove(s, 2, 0);
    if (m) {
      game.hint = { from: m.from, to: m.to, until: performance.now() + 3000 };
      sfx.tone(660, 0.12, 'sine', 0.14);
    }
  }

  function drawBoard() {
    const s = state();
    // frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    rr(ctx, BX - 14, BY - 14, BS + 28, BS + 28, 18);
    const fg = ctx.createLinearGradient(BX, BY, BX + BS, BY + BS);
    fg.addColorStop(0, '#6a4a28');
    fg.addColorStop(0.28, '#33200f');
    fg.addColorStop(0.7, '#22150b');
    fg.addColorStop(1, '#4a3018');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();

    const checkSq = inCheck(s, s.turn) ? kingSq(s.b, s.turn) : -1;
    const now = performance.now();
    for (let i = 0; i < 64; i++) {
      const x = cellX(i), y = cellY(i);
      ctx.fillStyle = ((i & 7) + (i >> 3)) % 2 === 0 ? '#f3e2c2' : '#a8704a';
      ctx.fillRect(x, y, SQ, SQ);
      ctx.strokeStyle = 'rgba(60, 35, 15, .14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, SQ - 1, SQ - 1);
      if (i === game.lastMoveFrom || i === game.lastMoveTo) {
        ctx.fillStyle = 'rgba(255, 213, 79, .42)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (i === game.selected) {
        ctx.fillStyle = 'rgba(76, 175, 80, .55)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (game.hint && (i === game.hint.from || i === game.hint.to) && now < game.hint.until) {
        const a = 0.35 + 0.25 * Math.sin(now / 120);
        ctx.fillStyle = `rgba(80, 170, 255, ${a})`;
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (i === checkSq) {
        const rg = ctx.createRadialGradient(x + SQ / 2, y + SQ / 2, 4, x + SQ / 2, y + SQ / 2, SQ * 0.75);
        rg.addColorStop(0, 'rgba(255, 40, 40, .85)');
        rg.addColorStop(1, 'rgba(255, 40, 40, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(x, y, SQ, SQ);
      }
    }
    // glossy light over the squares
    ctx.save();
    rr(ctx, BX, BY, BS, BS, 4);
    ctx.clip();
    const lg = ctx.createLinearGradient(BX, BY, BX + BS, BY + BS);
    lg.addColorStop(0, 'rgba(255,255,255,.18)');
    lg.addColorStop(0.42, 'rgba(255,255,255,0)');
    lg.addColorStop(1, 'rgba(0,0,0,.24)');
    ctx.fillStyle = lg;
    ctx.fillRect(BX, BY, BS, BS);
    ctx.restore();
    // coordinates
    ctx.fillStyle = 'rgba(60, 40, 20, .85)';
    ctx.font = `800 15px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let c = 0; c < 8; c++) ctx.fillText(FILES[flipped() ? 7 - c : c], BX + c * SQ + 6, BY + BS - 21);
    ctx.fillStyle = 'rgba(255, 240, 215, .9)';
    ctx.textAlign = 'right';
    for (let r = 0; r < 8; r++) ctx.fillText(String(flipped() ? r + 1 : 8 - r), BX + BS - 6, BY + r * SQ + 6);

    // targets
    for (const m of game.targets) {
      const x = cellX(m.to) + SQ / 2, y = cellY(m.to) + SQ / 2;
      if (s.b[m.to] || m.ep) {
        ctx.strokeStyle = 'rgba(20, 20, 20, .35)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(x, y, SQ / 2 - 6, 0, TAU);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(20, 20, 20, .28)';
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, TAU);
        ctx.fill();
      }
    }
    // pieces (pieces just moved are drawn separately sliding below)
    let animP = 1;
    if (game.anim) {
      animP = clamp((now - game.anim.t0) / 190, 0, 1);
      if (animP >= 1) game.anim = null;
    }
    for (let i = 0; i < 64; i++) {
      const p = s.b[i];
      if (!p) continue;
      if (game.anim && i === game.anim.to && animP < 1) continue;
      drawPiece(ctx, p.t, p.c, cellX(i) + SQ / 2, cellY(i) + SQ / 2, SQ);
    }
    if (game.anim && animP < 1) {
      const an = game.anim;
      const mp = s.b[an.to];
      if (mp) {
        const e = easeOutCubic(animP);
        const cx = cellX(an.from) + SQ / 2 + (cellX(an.to) - cellX(an.from)) * e;
        const cy = cellY(an.from) + SQ / 2 + (cellY(an.to) - cellY(an.from)) * e - Math.sin(e * Math.PI) * 12;
        drawPiece(ctx, mp.t, mp.c, cx, cy, SQ * (1 + 0.1 * Math.sin(e * Math.PI)));
      }
    }
    // Light ring around the currently selected piece
    if (game.selected >= 0) {
      const sx = cellX(game.selected) + SQ / 2, sy = cellY(game.selected) + SQ / 2;
      ctx.save();
      ctx.strokeStyle = `rgba(140, 255, 170, ${0.55 + 0.3 * Math.sin(now / 150)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, SQ * 0.44, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255, 60, 60, ${game.flash * 0.22})`;
      ctx.fillRect(BX, BY, BS, BS);
    }
    // gold rim + moving sheen
    ctx.save();
    const rim = ctx.createLinearGradient(BX - 14, BY - 14, BX + BS + 14, BY + BS + 14);
    rim.addColorStop(0, '#ffe6a8');
    rim.addColorStop(0.3, '#b8862f');
    rim.addColorStop(0.6, '#ffdf9a');
    rim.addColorStop(1, '#8a5f1e');
    ctx.shadowColor = 'rgba(255, 200, 100, .45)';
    ctx.shadowBlur = 16;
    rr(ctx, BX - 14, BY - 14, BS + 28, BS + 28, 18);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    sheen(ctx, BX, BY, BS, BS, 4, now / 1000, { speed: 0.16, strength: 0.1, rgb: '255,240,210' });
  }

  function drawPiece(c: Ctx, t: PT, color: number, cx: number, cy: number, size: number) {
    c.save();
    c.font = `${Math.round(size * 0.84)}px "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", "Arial Unicode MS", serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(0,0,0,.55)';
    c.shadowBlur = size * 0.1;
    c.shadowOffsetY = size * 0.06;
    c.lineWidth = Math.max(1.6, size * 0.045);
    c.lineJoin = 'round';
    const white = color === 0;
    const g = c.createLinearGradient(0, cy - size * 0.45, 0, cy + size * 0.45);
    if (white) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, '#f5ead4');
      g.addColorStop(1, '#c2a87e');
    } else {
      g.addColorStop(0, '#5e5852');
      g.addColorStop(0.5, '#262220');
      g.addColorStop(1, '#0b0a0a');
    }
    c.strokeStyle = white ? '#4a3520' : '#000';
    c.fillStyle = g;
    c.strokeText(GLYPH[t], cx, cy + size * 0.04);
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.fillText(GLYPH[t], cx, cy + size * 0.04);
    c.restore();
  }

  function drawPanel() {
    const s = state();
    // clocks on both sides above the chessboard
    if (game.timeOpt > 0) {
      const cw = 200, ch = 30, cy = 4;
      const sides: [number, number, string][] = [[0, BX, '♙ White'], [1, BX + BS - cw, '♟ Black']];
      for (const [side, x, label] of sides) {
        const active = !game.over && s.turn === side;
        const left = game.clock[side];
        const low = left <= 30;
        glass(ctx, x, cy, cw, ch, 10, {
          top: 'rgba(52,42,28,.92)', fill: 'rgba(16,13,12,.9)', bottom: 'rgba(8,7,6,.94)',
          border: active ? (low ? 'rgba(255,90,90,.9)' : 'rgba(255,210,130,.85)') : 'rgba(255,210,130,.22)',
          shadow: active ? 12 : 4,
        });
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillStyle = active ? '#ffe9b8' : '#a99d87';
        ctx.fillText(label, x + 14, cy + ch / 2 + 1);
        ctx.textAlign = 'right';
        ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillStyle = low ? `rgba(255,${110 + Math.round(60 * Math.abs(Math.sin(performance.now() / 160)))},110,1)` : active ? '#fff6dc' : '#c8bda6';
        ctx.fillText(fmtClock(left), x + cw - 14, cy + ch / 2 + 1);
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    // title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 26, 0, 62);
    tg.addColorStop(0, '#fff8e6');
    tg.addColorStop(0.55, '#ffe2a0');
    tg.addColorStop(1, '#d99b2b');
    ctx.save();
    ctx.shadowColor = 'rgba(255, 190, 80, .8)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = tg;
    ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('♞ CHESS', PANEL_X, 58);
    ctx.restore();
    ctx.fillStyle = '#e0d2b4';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(game.mode === 'pvp' ? '2 PLAYERS' : 'VS AI', PANEL_X + 2, 80);

    // turn box
    glass(ctx, PANEL_X, 96, PANEL_W, 82, 14, { top: 'rgba(52,42,28,.9)', fill: 'rgba(20,16,14,.86)', bottom: 'rgba(10,8,8,.92)', border: 'rgba(255,210,130,.3)', sheen: performance.now() / 1000 * 0.5 });
    const dotC = s.turn === 0 ? '#fdfaf2' : '#1b1b1f';
    ctx.beginPath();
    ctx.arc(PANEL_X + 30, 123, 12, 0, TAU);
    ctx.fillStyle = dotC;
    ctx.fill();
    ctx.strokeStyle = '#c9b48a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f2f5ff';
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let turnText: string;
    if (game.over) turnText = 'Game over';
    else if (game.mode === 'pvp') turnText = s.turn === 0 ? 'White’s turn' : 'Black’s turn';
    else if (s.turn === game.color) turnText = `Your turn (${game.color === 0 ? 'White' : 'Black'})`;
    else turnText = game.thinking ? 'AI is thinking…' : `CPU (${game.color === 0 ? 'Black' : 'White'})`;
    ctx.fillText(turnText, PANEL_X + 54, 123);
    if (inCheck(s, s.turn) && !game.over) {
      ctx.fillStyle = '#ff7b7b';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText('CHECK!', PANEL_X + PANEL_W - 16, 123);
    }
    // Draw rule counter: repetition + 50 moves
    const curKey = positionKey(s);
    let reps = 0;
    for (const k of game.keys) if (k === curKey) reps++;
    ctx.textAlign = 'left';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = reps >= 2 ? '#ffd166' : '#d6c8ae';
    ctx.fillText(`🔁 Repetition ${Math.min(3, Math.max(1, reps))}/3`, PANEL_X + 20, 158);
    ctx.fillStyle = s.half >= 80 ? '#ffd166' : '#d6c8ae';
    ctx.fillText(`⏳ 50 moves ${Math.min(100, s.half)}/100`, PANEL_X + 190, 158);
    if (flipped()) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8fe6ff';
      ctx.fillText('Board flipped for Black', PANEL_X + PANEL_W - 16, 158);
    }

    // difficulty (only vs AI)
    if (game.mode === 'ai') {
      const cw = 110;
      for (let i = 0; i < LEVELS.length; i++) {
        const r: Rect = { x: PANEL_X + i * (cw + 12), y: 190, w: cw, h: 40 };
        drawButton(ctx, r, LEVELS[i].name, { active: game.level === i, hover: inRect(r, st.ptr.x, st.ptr.y), size: 16 });
      }
    }

    // captured pieces
    const capW: PT[] = [], capB: PT[] = [];
    const initCount: Record<PT, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
    const nowCount: Record<string, Record<PT, number>> = { 0: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, 1: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
    for (const p of s.b) if (p) nowCount[p.c][p.t]++;
    for (const t of ['q', 'r', 'b', 'n', 'p'] as PT[]) {
      for (let k = 0; k < initCount[t] - nowCount[1][t]; k++) capW.push(t);
      for (let k = 0; k < initCount[t] - nowCount[0][t]; k++) capB.push(t);
    }
    const capY = game.mode === 'ai' ? 266 : 232;
    ctx.textAlign = 'left';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#d9c7a3';
    ctx.fillText('Captured pieces', PANEL_X + 2, capY - 14);
    ctx.font = `24px "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif`;
    ctx.textBaseline = 'middle';
    for (let i = 0; i < Math.min(capW.length, 20); i++) {
      ctx.fillStyle = '#1f1b1a';
      ctx.strokeStyle = '#c9b48a';
      ctx.lineWidth = 1.2;
      ctx.strokeText(GLYPH[capW[i]], PANEL_X + 14 + i * 22, capY + 12);
      ctx.fillText(GLYPH[capW[i]], PANEL_X + 14 + i * 22, capY + 12);
    }
    for (let i = 0; i < Math.min(capB.length, 20); i++) {
      ctx.fillStyle = '#fdfaf2';
      ctx.strokeStyle = '#3b2a1a';
      ctx.strokeText(GLYPH[capB[i]], PANEL_X + 240 + i * 22, capY + 12);
      ctx.fillText(GLYPH[capB[i]], PANEL_X + 240 + i * 22, capY + 12);
    }

    // move list
    const listY = capY + 36;
    const listH = 538 - listY - 10;
    glass(ctx, PANEL_X, listY, PANEL_W, listH, 14, { top: 'rgba(44,38,30,.84)', fill: 'rgba(12,11,12,.8)', bottom: 'rgba(6,6,8,.9)', border: 'rgba(255,210,130,.22)' });
    ctx.save();
    rr(ctx, PANEL_X, listY, PANEL_W, listH, 14);
    ctx.clip();
    const rowH = 26;
    const rows = Math.ceil((game.cur) / 2);
    const rowsFit = Math.floor((listH - 14) / rowH);
    const startRow = Math.max(0, rows - rowsFit + 1);
    ctx.font = `600 15px 'JetBrains Mono', ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    for (let r = startRow; r <= rows; r++) {
      const y = listY + 8 + (r - startRow) * rowH + rowH / 2;
      const idxW = r * 2 + 1, idxB = r * 2 + 2;
      ctx.fillStyle = '#5d68a0';
      ctx.textAlign = 'right';
      ctx.fillText(`${r + 1}.`, PANEL_X + 36, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = idxW <= game.cur ? (idxW === game.cur ? '#ffd166' : '#e8ecff') : 'rgba(255,255,255,.15)';
      ctx.fillText(game.snaps[idxW]?.san ?? '', PANEL_X + 50, y);
      ctx.fillStyle = idxB <= game.cur ? (idxB === game.cur ? '#ffd166' : '#aeb8e8') : 'rgba(255,255,255,.15)';
      ctx.fillText(game.snaps[idxB]?.san ?? '', PANEL_X + 250, y);
    }
    ctx.restore();

    // buttons
    drawButton(ctx, btnUndo, '↶  Undo', { hover: inRect(btnUndo, st.ptr.x, st.ptr.y), disabled: game.snaps.length <= 1 || game.thinking, size: 16 });
    drawButton(ctx, btnHint, '💡  Hint', { hover: inRect(btnHint, st.ptr.x, st.ptr.y), disabled: game.over || game.thinking, color: ['#1d7a78', '#22a6a1'], size: 16 });
    drawButton(ctx, btnRestart, '🔄  New game', { hover: inRect(btnRestart, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 16 });
    drawButton(ctx, btnMenu, '🏠  Menu', { hover: inRect(btnMenu, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 16 });
  }

  function drawMenu() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .3)';
    ctx.fillRect(0, 0, W, H);
    const pw = 640, ph = 580, px = (W - pw) / 2, py = (H - ph) / 2;
    glass(ctx, px, py, pw, ph, 26, { top: 'rgba(64,48,30,.86)', fill: 'rgba(16,13,12,.82)', bottom: 'rgba(6,5,6,.93)', border: 'rgba(255,210,130,.5)', glow: 'rgba(255,190,90,.25)', sheen: performance.now() / 1000, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, py + 40, 0, py + 96);
    tg.addColorStop(0, '#fffaf0');
    tg.addColorStop(0.5, '#ffe2a0');
    tg.addColorStop(1, '#d99b2b');
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,80,.85)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = tg;
    ctx.font = `900 52px "Segoe UI Symbol", 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('♞ CHESS', W / 2, py + 92);
    ctx.restore();
    ctx.fillStyle = '#d8c9a8';
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Full international rules: castling, en passant, promotion. AI with 4 levels.', W / 2, py + 128);

    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('AI DIFFICULTY', W / 2, py + 178);
    const cw = 140;
    for (let i = 0; i < LEVELS.length; i++) {
      const r: Rect = { x: W / 2 - (cw * LEVELS.length + 14 * (LEVELS.length - 1)) / 2 + i * (cw + 14), y: py + 194, w: cw, h: 48 };
      drawButton(ctx, r, LEVELS[i].name, { active: game.level === i, hover: inRect(r, st.ptr.x, st.ptr.y), size: 17 });
    }
    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('YOUR SIDE (VS AI)', W / 2, py + 270);
    const colW = 150;
    const colRects: Rect[] = [0, 1].map((i) => ({ x: W / 2 - (colW * 2 + 14) / 2 + i * (colW + 14), y: py + 286, w: colW, h: 44 }));
    drawButton(ctx, colRects[0], '♙  White', { active: game.color === 0, hover: inRect(colRects[0], st.ptr.x, st.ptr.y), size: 16 });
    drawButton(ctx, colRects[1], '♟  Black', { active: game.color === 1, hover: inRect(colRects[1], st.ptr.x, st.ptr.y), size: 16 });
    const b1: Rect = { x: px + 70, y: py + 344, w: pw / 2 - 90, h: 58 };
    const b2: Rect = { x: px + pw / 2 + 20, y: py + 344, w: pw / 2 - 90, h: 58 };
    drawButton(ctx, b1, '⚔  Play vs AI', { hover: inRect(b1, st.ptr.x, st.ptr.y), size: 19 });
    drawButton(ctx, b2, '👥  Two players', { hover: inRect(b2, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 19 });

    ctx.fillStyle = '#7f8bc7';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('⏱ CLOCK PER SIDE', W / 2, py + 430);
    const tw = 170;
    const timeRects: Rect[] = TIME_OPTIONS.map((_, i) => ({ x: W / 2 - (tw * 3 + 24) / 2 + i * (tw + 12), y: py + 440, w: tw, h: 34 }));
    TIME_OPTIONS.forEach((o, i) => {
      drawButton(ctx, timeRects[i], o.secs === 0 ? o.label : `⏱ ${o.label}`, { active: game.timeOpt === o.secs, hover: inRect(timeRects[i], st.ptr.x, st.ptr.y), size: 14 });
    });
    ctx.fillStyle = '#b3bce0';
    ctx.font = `600 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`You play ${game.color === 0 ? 'White' : 'Black'}. Click a piece to select, click a lit square to move.`, W / 2, py + 502);
    ctx.fillText('Shortcuts: Z undo · H hint · N new game · Esc main menu.', W / 2, py + 524);
    const saved = hasSave();
    const resumeBtn: Rect = { x: W / 2 - 180, y: py + 536, w: 360, h: 36 };
    if (saved) {
      drawButton(ctx, resumeBtn, '▶  Resume saved game', { hover: inRect(resumeBtn, st.ptr.x, st.ptr.y), color: ['#1d7a78', '#22a6a1'], size: 15 });
    } else {
      ctx.fillStyle = 'rgba(255,240,210,.5)';
      ctx.fillText('The game saves automatically to continue later · Play well!', W / 2, py + 558);
    }
    ctx.restore();
    if (st.clicks.length) {
      const c = st.clicks[0];
      for (let i = 0; i < LEVELS.length; i++) {
        const r: Rect = { x: W / 2 - (cw * LEVELS.length + 14 * (LEVELS.length - 1)) / 2 + i * (cw + 14), y: py + 194, w: cw, h: 48 };
        if (inRect(r, c.x, c.y)) {
          game.level = i;
          store.set('chess:level', i);
          sfx.unlock();
          sfx.tone(440 + i * 80, 0.06, 'triangle', 0.12);
        }
      }
      for (let i = 0; i < 2; i++) {
        if (inRect(colRects[i], c.x, c.y)) {
          game.color = i;
          store.set('chess:color', i);
          sfx.unlock();
          sfx.tone(i === 0 ? 440 : 360, 0.06, 'triangle', 0.12);
        }
      }
      for (let i = 0; i < TIME_OPTIONS.length; i++) {
        if (inRect(timeRects[i], c.x, c.y)) {
          game.timeOpt = TIME_OPTIONS[i].secs;
          store.set('chess:time', game.timeOpt);
          sfx.unlock();
          sfx.tone(480 + i * 70, 0.06, 'triangle', 0.12);
        }
      }
      if (saved && inRect(resumeBtn, c.x, c.y)) resumeGame();
      else if (inRect(b1, c.x, c.y)) startGame('ai');
      else if (inRect(b2, c.x, c.y)) startGame('pvp');
    }
  }

  function drawPromo() {
    const pr = game.promo;
    if (!pr) return;
    const s = state();
    const x0 = cellX(pr.to);
    const y0 = cellY(pr.to);
    const bw = 68, bh = 68;
    const left = clamp(x0 - 2 * bw, BX, BX + BS - 4 * bw);
    const top = clamp(y0 + SQ + 6, BY, BY + BS - bh);
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .55)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, left - 8, top - 8, 4 * bw + 16, bh + 16, 14, { top: 'rgba(60,46,26,.95)', fill: 'rgba(22,17,12,.94)', bottom: 'rgba(10,8,6,.96)', border: 'rgba(255, 210, 100, .6)', shadow: 20 });
    const order: PT[] = ['q', 'r', 'b', 'n'];
    for (let i = 0; i < 4; i++) {
      const r: Rect = { x: left + i * bw, y: top, w: bw, h: bh };
      const hov = inRect(r, st.ptr.x, st.ptr.y);
      rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 10);
      ctx.fillStyle = hov ? 'rgba(255, 210, 100, .35)' : 'rgba(240, 217, 181, .92)';
      ctx.fill();
      drawPiece(ctx, order[i], s.turn, r.x + r.w / 2, r.y + r.h / 2, 58);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Pick a piece to promote', left + 2 * bw, top + bh + 30);
    ctx.restore();
    for (const c of st.clicks) {
      for (let i = 0; i < 4; i++) {
        const r: Rect = { x: left + i * bw, y: top, w: bw, h: bh };
        if (inRect(r, c.x, c.y)) {
          const m = pr.options.find((o) => o.promo === order[i]);
          const from = pr.from;
          game.promo = null;
          if (m) makeMove({ from, to: m.to, promo: m.promo });
        }
      }
    }
  }

  function drawOver() {
    if (!game.over) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .55)';
    ctx.fillRect(BX, BY, BS, BS);
    const pw = 536, ph = 216, px = BX + (BS - pw) / 2, py = BY + (BS - ph) / 2;
    glass(ctx, px, py, pw, ph, 22, { top: 'rgba(64,48,26,.96)', fill: 'rgba(18,14,12,.94)', bottom: 'rgba(8,6,6,.97)', border: 'rgba(255, 210, 100, .6)', glow: 'rgba(255,190,90,.3)', shadow: 30 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, game.result, px + pw / 2, py + 58, { size: 26, weight: 800, color: '#fff3d6', glow: 'rgba(255,190,90,.9)', blur: 14 });
    ctx.fillStyle = '#d9c9ad';
    ctx.font = `600 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(game.resultSub, px + pw / 2, py + 92);
    const b1: Rect = { x: px + 44, y: py + 124, w: 210, h: 54 };
    const b2: Rect = { x: px + pw - 254, y: py + 124, w: 210, h: 54 };
    drawButton(ctx, b1, '🔄  New game', { hover: inRect(b1, st.ptr.x, st.ptr.y), color: ['#1d7a78', '#22a6a1'] });
    drawButton(ctx, b2, '🏠  Menu', { hover: inRect(b2, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'] });
    ctx.restore();
    for (const c of st.clicks) {
      if (inRect(b1, c.x, c.y) && game.mode !== 'menu') startGame(game.mode);
      if (inRect(b2, c.x, c.y)) {
        game.gen++;
        game.mode = 'menu';
        game.thinking = false;
      }
    }
  }

  const stop = runLoop((dt, t) => {
    // input clicks
    for (const c of st.clicks) {
      if (game.mode !== 'menu' && !game.promo) {
        if (inRect(btnUndo, c.x, c.y)) { undo(); break; }
        if (game.over) continue;
        if (inRect(btnHint, c.x, c.y)) { hint(); break; }
        if (inRect(btnRestart, c.x, c.y)) { startGame(game.mode); break; }
        if (inRect(btnMenu, c.x, c.y)) { game.gen++; game.mode = 'menu'; game.thinking = false; break; }
        if (game.mode === 'ai') {
          let hitLv = false;
          for (let i = 0; i < LEVELS.length; i++) {
            const r: Rect = { x: PANEL_X + i * 122, y: 190, w: 110, h: 40 };
            if (inRect(r, c.x, c.y)) {
              game.level = i;
              store.set('chess:level', i);
              sfx.tone(440 + i * 80, 0.06, 'triangle', 0.12);
              hitLv = true;
              break;
            }
          }
          if (hitLv) break;
        }
        if (c.x >= BX && c.x < BX + BS && c.y >= BY && c.y < BY + BS) {
          const sq = ((c.y - BY) / SQ | 0) * 8 + ((c.x - BX) / SQ | 0);
          trySelect(sq);
          break;
        }
      }
    }
    // keyboard shortcuts
    if (game.mode !== 'menu' && !game.promo) {
      if (st.pressed.has('z') || st.pressed.has('u')) undo();
      if (st.pressed.has('h') && !game.over) hint();
      if (st.pressed.has('n')) startGame(game.mode);
      if (st.pressed.has('Escape')) {
        game.gen++;
        game.mode = 'menu';
        game.thinking = false;
      }
    }
    // Chess clock: only the moving side has time deducted
    if (game.mode !== 'menu' && !game.over && game.timeOpt > 0 && !game.promo) {
      const res = clockTick(game.clock, state().turn, dt);
      game.clock = res.clock;
      if (res.flag >= 0) {
        game.over = true;
        game.gen++;
        game.thinking = false;
        const w = 1 - res.flag;
        if (game.mode === 'pvp') game.result = w === 0 ? 'Time out! White wins' : 'Time out! Black wins';
        else game.result = w === game.color ? 'Time out! You win 🏆' : 'Time out! AI wins';
        game.resultSub = `${res.flag === 0 ? 'White' : 'Black'} ran out of time.`;
        if (game.mode === 'ai' && w === game.color) recordScore('chess', 200);
        clearSave();
        sfx.tone(300, 0.2, 'square', 0.16);
        sfx.tone(220, 0.3, 'square', 0.14, undefined, 0.18);
      }
    }
    game.flash = Math.max(0, game.flash - dt * 2.5);
    parts.update(dt);

    drawScene(ctx, BG_IMG, W, H, t, { dim: game.mode === 'menu' ? 0.28 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ffe2a0', '#ffd166', '#fff3d6'], n: 40, seed: 11, rise: 12 });
    if (game.mode !== 'menu') {
      drawBoard();
      drawPanel();
      parts.draw(ctx);
      drawOver();
      drawPromo();
    } else {
      drawMenu();
    }
    vignette(ctx, W, H, game.mode === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, {
      bloom: 0.35 + game.flash * 0.4,
      chroma: 0.25 + game.flash * 0.6,
      flash: game.flash * 0.1,
    });
    st.endFrame();
  });

  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
}
