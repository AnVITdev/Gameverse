// Mahjong — solitaire tiles: match pairs of tiles freely, solve the entire board before time runs out.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt,
} from '../../../engine/core';
import { newMahjong, step, removePair, isFree, hasMoves, findHint, shuffleBoard, MahjongState, Tile } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { Camera25D } from '../../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const TW = 46, TH = 58, DX = 46, DY = 44, DZ_X = 8, DZ_Y = 10;
const X0 = (W - (12 * TW + 4 * DZ_X)) / 2 + 8;
const Y0 = 138;
const hintBtn: Rect = { x: W / 2 - 236, y: 636, w: 222, h: 50 };
const shuffleBtn: Rect = { x: W / 2 + 14, y: 636, w: 222, h: 50 };

function tilePos(t: Tile) {
  return { x: X0 + t.x * DX + t.z * DZ_X, y: Y0 + t.y * DY - t.z * DZ_Y };
}

type Phase = 'menu' | 'play' | 'over';

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('mahjong');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H);

  const g = {
    phase: 'menu' as Phase,
    state: null as MahjongState | null,
    best: store.get<number>('mahjong:best', 0),
    newBest: false,
    shuffled: 3,
    hint: null as [number, number] | null,
    hintT: 0,
    overT: 0,
    shake: 0,
    comboPop: 0,
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 150, y: 492, w: 140, h: 54 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 492, w: 140, h: 54 };

  function tileAt(px: number, py: number): Tile | null {
    if (!g.state) return null;
    const order = [...g.state.tiles].filter((t) => !t.removed).sort((a, b) => b.z - a.z || b.y - a.y || b.x - a.x);
    for (const t of order) {
      const p = tilePos(t);
      if (px >= p.x && px <= p.x + TW && py >= p.y && py <= p.y + TH) {
        // If the tile is covered by the upper layer, clicking on it will still hit the upper tile (the loop was arranged first).
        return t;
      }
    }
    return null;
  }

  function newGame() {
    g.state = newMahjong();
    g.phase = 'play';
    g.shuffled = 3;
    g.hint = null;
    g.hintT = 0;
    g.newBest = false;
    g.overT = 0;
    g.shake = 0;
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16, 660);
  }

  function doHint() {
    const s = g.state;
    if (!s || g.phase !== 'play') return;
    const h = findHint(s);
    if (!h) {
      sfx.tone(180, 0.12, 'square', 0.08);
      return;
    }
    g.hint = h;
    g.hintT = 2.2;
    sfx.tone(740, 0.07, 'triangle', 0.1, 920);
  }

  function doShuffle() {
    const s = g.state;
    if (!s || g.phase !== 'play' || g.shuffled <= 0) return;
    if (shuffleBoard(s)) {
      g.shuffled--;
      g.hint = null;
      s.selected = null;
      cam.shake(0.3);
      sfx.tone(330, 0.14, 'sawtooth', 0.08, 520);
    }
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 5);
    if (g.comboPop > 0) g.comboPop = Math.max(0, g.comboPop - dt * 2.2);
    if (g.hintT > 0) {
      g.hintT -= dt;
      if (g.hintT <= 0) g.hint = null;
    }
    const s = g.state;
    if (g.phase === 'play' && s) {
      step(s, dt);
      if (s.phase === 'win' || s.phase === 'lose') {
        g.phase = 'over';
        g.overT = 0;
        const sc = s.score + (s.phase === 'win' ? Math.ceil(s.time) * 5 : 0);
        if (s.phase === 'win') s.score = sc;
        g.newBest = sc > g.best;
        if (g.newBest) {
          g.best = sc;
          store.set('mahjong:best', g.best);
        }
        recordScore('mahjong', sc);
        if (s.phase === 'win') [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1));
        else [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12));
      }
    }

    // shortcut
    if (g.phase === 'play' && s) {
      if (st.pressed.has('h')) doHint();
      if (st.pressed.has('s')) doShuffle();
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter')) newGame();
    } else if (g.phase === 'over' && g.overT > 0.4) {
      if (st.pressed.has('r') || st.pressed.has('Enter')) newGame();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }

    // mouse/touch
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'over') {
        if (g.overT < 0.4) continue;
        if (inRect(againBtn, c.x, c.y)) newGame();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (!s) continue;
      if (inRect(hintBtn, c.x, c.y)) {
        doHint();
        continue;
      }
      if (inRect(shuffleBtn, c.x, c.y)) {
        doShuffle();
        continue;
      }
      const tile = tileAt(c.x, c.y);
      if (!tile) {
        s.selected = null;
        continue;
      }
      if (!isFree(s, tile)) {
        sfx.tone(200, 0.06, 'square', 0.08);
        cam.shake(0.15);
        continue;
      }
      if (s.selected === null) {
        s.selected = tile.id;
        sfx.tone(440, 0.05, 'triangle', 0.09);
      } else if (s.selected === tile.id) {
        s.selected = null;
        sfx.tone(360, 0.04, 'triangle', 0.07);
      } else {
        const prevTile = s.tiles.find((x) => x.id === s.selected);
        const ok = removePair(s, s.selected, tile.id);
        if (ok) {
          const p0 = tilePos(prevTile ?? tile);
          const p1 = tilePos(tile);
          cam.shake(0.35);
          g.comboPop = 1;
          g.hint = null;
          const cols = ['#ffd166', '#fff', '#ff9f43', '#7dffb2'];
          parts.burst(p0.x + TW / 2, p0.y + TH / 2, 10, { colors: cols, speed: 170, size: 4, life: 0.45 });
          parts.burst(p1.x + TW / 2, p1.y + TH / 2, 14, { colors: cols, speed: 200, size: 4, life: 0.5 });
          sfx.tone(620 + Math.min(6, s.combo) * 45, 0.08, 'triangle', 0.16, 880);
          if (s.combo >= 2) sfx.tone(990, 0.06, 'sine', 0.08, undefined, 0.05);
        } else {
          s.selected = tile.id;
          sfx.tone(300, 0.06, 'square', 0.08);
        }
      }
    }

    // ---------- draw ----------
    HINT_SET = g.hint;
    g_shuffled = g.shuffled;
    ctx.save();
    ctx.translate(cam.shakeX + (g.shake > 0 ? (Math.random() - 0.5) * g.shake * 6 : 0), cam.shakeY);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.4 : 0.5 });
    motes(ctx, W, H, t, { colors: ['#ffd166', '#ff9f43', '#fff0c0'], n: 26, seed: 9, rise: 12 });
    if (g.phase === 'menu') {
      drawMenu(ctx, t, g.best, startBtn, st);
    } else if (g.state) {
      drawBoard(ctx, t, g.state, parts);
      drawHud(ctx, t, g.state, g.best, st);
      if (g.phase === 'over') drawOver(ctx, t, g.state, againBtn, menuBtn, st);
    }
    vignette(ctx, W, H, 0.32);
    grain(ctx, W, H, t, 0.05);
    ctx.restore();
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}

// ---------- menu / HUD / end ----------
function drawMenu(ctx: Ctx, t: number, best: number, startBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.35)';
  ctx.fillRect(0, 0, W, H);
  const pw = 720, ph = 500, x = (W - pw) / 2, y = (H - ph) / 2;
  glass(ctx, x, y, pw, ph, 28, { top: 'rgba(86,60,24,.9)', fill: 'rgba(20,14,8,.86)', bottom: 'rgba(8,6,4,.94)', border: 'rgba(255,200,100,.5)', glow: 'rgba(255,180,80,.25)', sheen: t, shadow: 40 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, y + 48, 0, y + 104);
  tg.addColorStop(0, '#fff8ec'); tg.addColorStop(0.5, '#ffd08a'); tg.addColorStop(1, '#ff8a2a');
  ctx.save();
  ctx.shadowColor = 'rgba(255,160,60,.9)'; ctx.shadowBlur = 30;
  ctx.fillStyle = tg; ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('MAHJONG', W / 2, y + 100);
  ctx.restore();
  ctx.fillStyle = '#ffb347'; ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('MAHJONG SOLITAIRE', W / 2, y + 136);
  ctx.fillStyle = '#c9d2ff'; ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Match free tile pairs to clear all 144 tiles before time runs out.', W / 2, y + 186);
  ctx.fillText('Match quickly in a row to raise the combo. Tiles covered by upper layers cannot be picked.', W / 2, y + 214);
  ctx.fillStyle = '#ffb347'; ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('H: hint  ·  S: shuffle (3 times)  ·  mouse or tap to pick tiles', W / 2, y + 252);
  drawButton(ctx, startBtn, '▶  Start round', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#c2401e', '#ff7a3d'], size: 23 });
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Your best: ${fmt(best)} points`, W / 2, y + ph - 28);
  ctx.restore();
}

function drawBoard(ctx: Ctx, t: number, s: MahjongState, parts: Particles) {
  // game table
  glass(ctx, X0 - 22, Y0 - 22, 12 * DX + TW + 4 * DZ_X + 44, 8 * DY + TH + 3 * DZ_Y + 44, 22, { top: 'rgba(40,70,58,.72)', fill: 'rgba(10,24,20,.62)', bottom: 'rgba(4,10,10,.78)', border: 'rgba(255,210,130,.3)', shadow: 26 });
  const order = [...s.tiles].filter((x) => !x.removed).sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  for (const tile of order) {
    const p = tilePos(tile);
    const free = isFree(s, tile);
    const sel = s.selected === tile.id;
    const hinted = g_hint(tile);
    // ball
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.beginPath(); ctx.ellipse(p.x + TW / 2 + 4, p.y + TH + 6, TW * 0.48, 7, 0, 0, TAU); ctx.fill();
    // bottom edge (3D block)
    ctx.fillStyle = free ? '#7a6a44' : '#4a4232';
    rr(ctx, p.x, p.y + 8, TW, TH, 7); ctx.fill();
    ctx.fillStyle = free ? '#9a8a5c' : '#5a5242';
    rr(ctx, p.x, p.y + 4, TW, TH, 7); ctx.fill();
    // brick face
    const gr = ctx.createLinearGradient(p.x, p.y, p.x, p.y + TH);
    if (sel) { gr.addColorStop(0, '#fff7d6'); gr.addColorStop(0.55, '#ffe08a'); gr.addColorStop(1, '#e0a840'); }
    else if (free) { gr.addColorStop(0, '#fffdf6'); gr.addColorStop(0.6, '#f0e6cc'); gr.addColorStop(1, '#cfc19c'); }
    else { gr.addColorStop(0, '#a9a28e'); gr.addColorStop(1, '#6f6a5a'); }
    ctx.fillStyle = gr;
    rr(ctx, p.x, p.y, TW, TH, 8); ctx.fill();
    ctx.strokeStyle = sel ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.35)';
    ctx.lineWidth = sel ? 2.5 : 1;
    ctx.stroke();
    if (sel || (hinted && pulse > 0.35)) {
      ctx.save();
      ctx.shadowColor = sel ? '#ffd166' : '#7dffb2';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = sel ? '#ffd166' : '#7dffb2';
      ctx.lineWidth = 3;
      rr(ctx, p.x - 1, p.y - 1, TW + 2, TH + 2, 9); ctx.stroke();
      ctx.restore();
    }
    drawTileFace(ctx, tile.type, p.x + TW / 2, p.y + TH / 2 - 2, free, TW);
  }
  parts.draw(ctx);
}

let HINT_SET: [number, number] | null = null;
function g_hint(tile: Tile) {
  return !!HINT_SET && (HINT_SET[0] === tile.id || HINT_SET[1] === tile.id);
}

const MAN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONOR = ['東', '南', '西', '北', '中', '發', '白', '梅', '蘭'];

/** Draw mahjong pieces according to type 0..35: 0-8 texts, 9-17 cigarettes (bronze), 18-26 books (bamboo), 27-35 letters & capitals. */ 
function drawTileFace(ctx: Ctx, type: number, cx: number, cy: number, free: boolean, size: number) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const a = free ? 1 : 0.55;
  const f = `'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif`;
  // 0..8 — Literature (Chinese numbers + swastika)
  if (type < 9) {
    ctx.globalAlpha = a;
    ctx.fillStyle = '#b0202e';
    ctx.font = `900 ${Math.round(size * 0.46)}px ${f}`;
    ctx.fillText(MAN[type], cx, cy - size * 0.1);
    ctx.fillStyle = '#1f3f9a';
    ctx.font = `800 ${Math.round(size * 0.26)}px ${f}`;
    ctx.fillText('萬', cx, cy + size * 0.3);
    ctx.restore();
    return;
  }
  // 9..17 — Copper (round dots)
  if (type < 18) {
    const n = type - 8;
    ctx.globalAlpha = a;
    const r = n === 1 ? size * 0.24 : size * 0.1;
    const spread = size * 0.24;
    const pal = ['#1f6ae0', '#1f8a4a', '#c21e3e'];
    const spots: [number, number][] = [];
    if (n === 1) spots.push([0, 0]);
    else {
      const cols = n <= 3 ? 1 : n <= 6 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const c = i % cols, rw = Math.floor(i / cols);
        spots.push([(c - (cols - 1) / 2) * spread * 1.25, (rw - (rows - 1) / 2) * spread * 1.15]);
      }
    }
    spots.forEach(([ox, oy], i) => {
      const col = n === 1 ? '#c21e3e' : pal[(i + (n > 4 ? 1 : 0)) % 3];
      const gr = ctx.createRadialGradient(cx + ox - r * 0.3, cy + oy - r * 0.3, r * 0.15, cx + ox, cy + oy, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, '#0c1a3a');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, TAU); ctx.fill();
    });
    ctx.restore();
    return;
  }
  // 18..26 — Books (bamboo sticks)
  if (type < 27) {
    const n = type - 17;
    ctx.globalAlpha = a;
    const cols = n <= 3 ? 1 : n <= 6 ? 2 : n <= 8 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const bw = size * 0.085, bh = size * 0.28;
    const spread = size * 0.2;
    for (let i = 0; i < n; i++) {
      const c = i % cols, rw = Math.floor(i / cols);
      const x = cx + (c - (cols - 1) / 2) * spread * 1.3;
      const y = cy + (rw - (rows - 1) / 2) * spread * 1.1;
      ctx.fillStyle = n % 2 === 1 && i === Math.floor(n / 2) ? '#c21e3e' : '#1f8a4a';
      rr(ctx, x - bw / 2, y - bh / 2, bw, bh, bw / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      rr(ctx, x - bw * 0.25, y - bh * 0.35, bw * 0.5, bh * 0.25, bw * 0.25); ctx.fill();
    }
    ctx.restore();
    return;
  }
  // 27..35 — letters / capitals
  const k = type - 27;
  const col = k === 4 ? '#c21e3e' : k === 5 ? '#1f8a4a' : k === 6 ? '#1f6ae0' : k === 7 ? '#c21e3e' : k === 8 ? '#1f7a8a' : '#1a2540';
  ctx.globalAlpha = a;
  ctx.fillStyle = col;
  ctx.font = `900 ${Math.round(size * 0.52)}px ${f}`;
  ctx.fillText(HONOR[k], cx, cy + 1);
  ctx.restore();
}

function drawHud(ctx: Ctx, t: number, s: MahjongState, best: number, st: Stage) {
  glass(ctx, 24, 16, 392, 78, 16, { sheen: t * 0.4 });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`SCORE: ${fmt(s.score)}`, 44, 48);
  ctx.fillStyle = '#aeb8e8';
  ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Left: ${s.tiles.filter((x) => !x.removed).length} tiles  ·  Best: ${fmt(best)}`, 44, 74);

  // combo
  if (s.combo > 1) {
    const k = clamp(s.comboT / 4, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.55 + k * 0.45;
    glass(ctx, W / 2 - 100, 16, 200, 48, 14, { top: 'rgba(120,70,20,.9)', fill: 'rgba(60,30,8,.85)', bottom: 'rgba(30,14,4,.92)', border: 'rgba(255,210,100,.7)', glow: 'rgba(255,180,80,.35)' });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`COMBO ×${s.combo}`, W / 2, 41);
    ctx.restore();
  }

  // clock
  const danger = s.time <= 30;
  glass(ctx, W - 220, 16, 196, 78, 16, { sheen: t * 0.4, border: danger ? 'rgba(255,120,120,.8)' : undefined });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = danger && Math.floor(t * 3) % 2 === 0 ? '#ff5a6a' : '#ff9fb0';
  ctx.font = `900 32px 'Be Vietnam Pro', system-ui, sans-serif`;
  const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
  ctx.fillText(`${mm}:${ss < 10 ? '0' : ''}${ss}`, W - 122, 54);
  ctx.fillStyle = '#aeb8e8'; ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('TIME', W - 122, 76);

  // hint/shuffle button
  const noMove = !hasMoves(s);
  drawButton(ctx, hintBtn, '💡 Hint (H)', { hover: inRect(hintBtn, st.ptr.x, st.ptr.y), size: 17, color: ['#c2691a', '#f59e0b'] });
  drawButton(ctx, shuffleBtn, `🔀 Shuffle (${g_shuffled})`, { hover: inRect(shuffleBtn, st.ptr.x, st.ptr.y), disabled: g_shuffled <= 0, size: 17, color: ['#3a4a68', '#56688c'] });
  if (noMove) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = Math.floor(t * 3) % 2 === 0 ? '#ffd166' : '#ff8a9b';
    ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('No moves left — press Shuffle (S) to reshuffle!', W / 2, 622);
  }
  void st;
}

let g_shuffled = 0;

function drawOver(ctx: Ctx, t: number, s: MahjongState, againBtn: Rect, menuBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.62)';
  ctx.fillRect(0, 0, W, H);
  const pw = 620, ph = 360, x = (W - pw) / 2, y = (H - ph) / 2;
  const win = s.phase === 'win';
  glass(ctx, x, y, pw, ph, 26, { top: win ? 'rgba(84,62,24,.94)' : 'rgba(64,34,44,.94)', fill: 'rgba(16,12,20,.92)', bottom: 'rgba(6,6,10,.96)', border: win ? 'rgba(255,210,100,.75)' : 'rgba(255,150,100,.45)', glow: win ? 'rgba(255,200,90,.4)' : 'rgba(255,120,60,.2)', shadow: 36 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  glowText(ctx, win ? 'SOLVED!' : 'TIME UP!', W / 2, y + 78, { size: 46, color: win ? '#ffd166' : '#fff', glow: win ? '#ffb020' : '#ff7a3d', blur: 24 });
  ctx.fillStyle = '#fff';
  ctx.font = `900 42px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(s.score)} points`, W / 2, y + 140);
  ctx.fillStyle = '#9aa6dd';
  ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Left: ${s.tiles.filter((x2) => !x2.removed).length} tiles`, W / 2, y + 176);
  if (win) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Time bonus: +${Math.ceil(s.time) * 5} points`, W / 2, y + 208);
  }
  drawButton(ctx, againBtn, 'New game', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#c2401e', '#ff7a3d'] });
  drawButton(ctx, menuBtn, 'Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#3a4a68', '#56688c'] });
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Enter / R: new game  ·  Esc: menu', W / 2, y + ph - 24);
  ctx.restore();
}
