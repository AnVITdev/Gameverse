// Cờ Ca-rô 5 ô — bàn 15×15, đấu máy (AI đánh chặn + tấn công) hoặc 2 người chơi.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore,
} from '../../engine/core';
import { CARO_SIZE, WIN_LEN, newBoard, place, winningLine, isFull, aiChoose } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const SIZE = CARO_SIZE;
const CELL = 34;
const BX = (W - SIZE * CELL) / 2;
const BY = 122;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('caro');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.38, thr: 0.62, chroma: 0.16, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.08, con: 1.04 });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'win' | 'draw';
  const g = {
    phase: 'menu' as Phase,
    mode: 1 as 1 | 2, // 1 = đấu máy, 2 = 2 người
    board: newBoard(SIZE),
    turn: 1,
    winner: 0,
    winCells: [] as number[],
    lastIdx: -1,
    aiT: 0,
    wins: store.get<number>('caro:wins', 0),
    draws: store.get<number>('caro:draws', 0),
    hover: -1,
    shake: 0,
    flash: 0,
    placeT: 0,
  };

  const mode1Btn: Rect = { x: W / 2 - 300, y: 330, w: 270, h: 88 };
  const mode2Btn: Rect = { x: W / 2 + 30, y: 330, w: 270, h: 88 };
  const newBtn: Rect = { x: W - 300, y: 24, w: 130, h: 42 };
  const menuBtn: Rect = { x: W - 160, y: 24, w: 116, h: 42 };
  const againBtn: Rect = { x: W / 2 - 170, y: 430, w: 340, h: 58 };
  const menuBtn2: Rect = { x: W / 2 - 170, y: 498, w: 340, h: 50 };

  function startGame(mode: 1 | 2) {
    g.mode = mode;
    g.board = newBoard(SIZE);
    g.turn = 1;
    g.winner = 0;
    g.winCells = [];
    g.lastIdx = -1;
    g.aiT = 0;
    g.hover = -1;
    g.shake = 0;
    g.flash = 0;
    g.placeT = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.08, 'triangle', 0.14);
  }

  function stonePos(i: number) {
    return { x: BX + (i % SIZE) * CELL + CELL / 2, y: BY + Math.floor(i / SIZE) * CELL + CELL / 2 };
  }

  function afterMove(i: number, p: number) {
    g.lastIdx = i;
    g.placeT = 1;
    const line = winningLine(g.board, SIZE, i, p);
    const pos = stonePos(i);
    parts.burst(pos.x, pos.y, 12, { colors: p === 1 ? ['#6fd3ff', '#fff'] : ['#ffd166', '#fff'], speed: 140, size: 3.5, life: 0.4 });
    sfx.tone(p === 1 ? 480 : 560, 0.06, 'triangle', 0.14);
    if (line) {
      g.winner = p;
      g.winCells = line;
      g.phase = 'win';
      g.shake = 8;
      g.flash = 1;
      if (g.mode === 1 && p === 1) {
        g.wins++;
        store.set('caro:wins', g.wins);
      }
      if (g.mode === 2) recordScore('caro', 50);
      else if (p === 1) recordScore('caro', 100);
      sfx.tone(523, 0.14, 'triangle', 0.18);
      sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
      sfx.tone(784, 0.26, 'triangle', 0.18, undefined, 0.24);
      return;
    }
    if (isFull(g.board)) {
      g.phase = 'draw';
      g.draws++;
      store.set('caro:draws', g.draws);
      sfx.tone(320, 0.25, 'triangle', 0.14);
      return;
    }
    g.turn = 3 - p;
    if (g.mode === 1 && g.turn === 2) g.aiT = 0.38;
  }

  function humanPlay(i: number) {
    if (g.phase !== 'play') return;
    if (g.mode === 1 && g.turn !== 1) return;
    if (i < 0 || g.board[i] !== 0) return;
    if (!place(g.board, SIZE, i, g.turn)) return;
    afterMove(i, g.turn);
  }

  function aiPlay() {
    if (g.phase !== 'play' || g.turn !== 2) return;
    const i = aiChoose(g.board, SIZE, 2, 1);
    if (i < 0) return;
    place(g.board, SIZE, i, 2);
    afterMove(i, 2);
  }

  const stop = runLoop((dt, t) => {
    g.shake = Math.max(0, g.shake - dt * 30);
    g.flash = Math.max(0, g.flash - dt * 2.4);
    g.placeT = Math.max(0, g.placeT - dt * 5);
    parts.update(dt);

    // hover cell
    g.hover = -1;
    if (g.phase === 'play') {
      const cx = Math.floor((st.ptr.x - BX) / CELL);
      const cy = Math.floor((st.ptr.y - BY) / CELL);
      if (cx >= 0 && cx < SIZE && cy >= 0 && cy < SIZE) g.hover = cy * SIZE + cx;
      if (g.mode === 1 && g.turn === 2 && g.aiT > 0) {
        g.aiT -= dt;
        if (g.aiT <= 0) aiPlay();
      }
      if (st.pressed.has('r')) startGame(g.mode);
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(mode1Btn, c.x, c.y)) startGame(1);
        else if (inRect(mode2Btn, c.x, c.y)) startGame(2);
        continue;
      }
      if (g.phase === 'win' || g.phase === 'draw') {
        if (inRect(againBtn, c.x, c.y)) startGame(g.mode);
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (inRect(newBtn, c.x, c.y)) {
        startGame(g.mode);
        continue;
      }
      if (inRect(menuBtn, c.x, c.y)) {
        g.phase = 'menu';
        continue;
      }
      const cx = Math.floor((c.x - BX) / CELL);
      const cy = Math.floor((c.y - BY) / CELL);
      if (cx >= 0 && cx < SIZE && cy >= 0 && cy < SIZE) humanPlay(cy * SIZE + cx);
    }

    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.72 });
    motes(ctx, W, H, t, { colors: ['#ffd166', '#ffb347', '#6fd3ff'], n: 28, seed: 5, rise: 9 });

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.35)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 360, 88, 720, 480, 26, { top: 'rgba(74,48,22,.9)', fill: 'rgba(22,14,10,.88)', bottom: 'rgba(9,6,5,.95)', border: 'rgba(255,196,110,.5)', glow: 'rgba(255,190,90,.25)', sheen: t, shadow: 40 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const tg = ctx.createLinearGradient(0, 128, 0, 194);
      tg.addColorStop(0, '#fff6dd');
      tg.addColorStop(0.5, '#ffd166');
      tg.addColorStop(1, '#e8912a');
      ctx.save();
      ctx.shadowColor = '#ffb020';
      ctx.shadowBlur = 26;
      ctx.fillStyle = tg;
      ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('⭕ CỜ CA-RÔ 5 Ô', W / 2, 186);
      ctx.restore();
      ctx.fillStyle = '#f3d9ae';
      ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Bàn ${SIZE}×${SIZE} · Ai xếp đủ ${WIN_LEN} quân liên tiếp trước sẽ thắng.`, W / 2, 234);
      ctx.fillStyle = '#c9b08a';
      ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Bạn đi quân X trước. Máy (O) biết chặn nước thắng và tấn công nước mở.', W / 2, 262);
      drawButton(ctx, mode1Btn, '🤖 Đấu với máy', { hover: inRect(mode1Btn, st.ptr.x, st.ptr.y), size: 22, color: ['#1f6f8a', '#27b6d8'] });
      drawButton(ctx, mode2Btn, '👥 2 người chơi', { hover: inRect(mode2Btn, st.ptr.x, st.ptr.y), size: 22, color: ['#9c3a7a', '#d84bd8'] });
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Một mình vs AI', mode1Btn.x + mode1Btn.w / 2, mode1Btn.y + mode1Btn.h + 22);
      ctx.fillText('Chung máy', mode2Btn.x + mode2Btn.w / 2, mode2Btn.y + mode2Btn.h + 22);
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🏆 Đã thắng máy: ${g.wins} ván  ·  🤝 Hòa: ${g.draws} ván`, W / 2, 510);
    } else {
      // HUD
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('⭕ CỜ CA-RÔ', 38, 44);
      ctx.fillStyle = '#aeb8e8';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      const status = g.phase === 'play'
        ? (g.mode === 1
          ? (g.turn === 1 ? 'Lượt của bạn (✕) — chọn ô trống' : 'Máy đang suy nghĩ… (○)')
          : `Lượt của ${g.turn === 1 ? 'X (✕)' : 'O (○)'}`)
        : (g.phase === 'draw' ? 'Ván hòa!' : `Người thắng: ${g.winner === 1 ? 'X (✕)' : 'O (○)'}`);
      ctx.fillText(`${g.mode === 1 ? '1 người · vs máy' : '2 người chơi'}  ·  ${status}  ·  Thắng máy: ${g.wins}`, 38, 70);
      drawButton(ctx, newBtn, '🔄 Chơi lại', { hover: inRect(newBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#9c3a7a', '#d84bd8'] });
      drawButton(ctx, menuBtn, '🏠 Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4160', '#565f86'] });

      // board
      const bs = SIZE * CELL;
      glass(ctx, BX - 22, BY - 18, bs + 44, bs + 36, 18, { top: 'rgba(96,60,26,.94)', fill: 'rgba(46,28,12,.94)', bottom: 'rgba(28,16,7,.96)', border: 'rgba(255,200,120,.4)', shadow: 30 });
      const wood = ctx.createLinearGradient(BX, BY, BX + bs, BY + bs);
      wood.addColorStop(0, '#e2ad61');
      wood.addColorStop(0.5, '#c78c3e');
      wood.addColorStop(1, '#9a6426');
      rr(ctx, BX - 8, BY - 8, bs + 16, bs + 16, 8);
      ctx.fillStyle = wood;
      ctx.fill();
      // grid lines
      ctx.save();
      ctx.strokeStyle = 'rgba(56,30,10,.6)';
      ctx.lineWidth = 1.4;
      for (let k = 0; k < SIZE; k++) {
        const px = BX + k * CELL + CELL / 2;
        ctx.beginPath(); ctx.moveTo(px, BY); ctx.lineTo(px, BY + bs); ctx.stroke();
        const py = BY + k * CELL + CELL / 2;
        ctx.beginPath(); ctx.moveTo(BX, py); ctx.lineTo(BX + bs, py); ctx.stroke();
      }
      ctx.restore();
      // star points
      ctx.fillStyle = 'rgba(60,32,10,.85)';
      for (const [sr, sc] of [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]]) {
        const x = BX + sc * CELL + CELL / 2, y = BY + sr * CELL + CELL / 2;
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      }
      // hover highlight
      if (g.phase === 'play' && g.hover >= 0 && g.board[g.hover] === 0 && !(g.mode === 1 && g.turn === 2)) {
        const { x, y } = stonePos(g.hover);
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = g.turn === 1 ? '#1c2a4a' : '#fff';
        ctx.beginPath(); ctx.arc(x, y, CELL * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // stones
      for (let i = 0; i < g.board.length; i++) {
        const v = g.board[i];
        if (v === 0) continue;
        const { x, y } = stonePos(i);
        const r = CELL * 0.42;
        const isLast = i === g.lastIdx;
        const inWin = g.winCells.includes(i);
        ctx.save();
        if (isLast) {
          ctx.scale(1 + 0.12 * g.placeT, 1 + 0.12 * g.placeT);
          ctx.translate(x * (1 / (1 + 0.12 * g.placeT) - 1), y * (1 / (1 + 0.12 * g.placeT) - 1));
        }
        ctx.shadowColor = 'rgba(0,0,0,.5)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        const gr = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.15, x, y, r);
        if (v === 1) {
          gr.addColorStop(0, '#5f7398');
          gr.addColorStop(0.45, '#1c2a4a');
          gr.addColorStop(1, '#0a1122');
        } else {
          gr.addColorStop(0, '#ffffff');
          gr.addColorStop(0.55, '#f1ead8');
          gr.addColorStop(1, '#c7b58f');
        }
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = inWin ? 3 : 1.5;
        ctx.strokeStyle = inWin ? '#ffd23d' : (v === 1 ? 'rgba(111,211,255,.7)' : 'rgba(210,120,40,.75)');
        ctx.stroke();
        ctx.fillStyle = v === 1 ? '#6fd3ff' : '#c26a1a';
        ctx.font = `900 ${Math.floor(CELL * 0.46)}px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(v === 1 ? '✕' : '○', x, y + 1);
        if (inWin) {
          ctx.shadowColor = '#ffd23d';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = 'rgba(255,220,90,.8)';
          ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      // winning line glow
      if (g.winCells.length >= 2) {
        const a = stonePos(g.winCells[0]);
        const b = stonePos(g.winCells[g.winCells.length - 1]);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,220,90,.8)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#ffcf4d';
        ctx.shadowBlur = 22;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.restore();
      }
      parts.draw(ctx);

      if (g.phase === 'win' || g.phase === 'draw') {
        ctx.fillStyle = 'rgba(4,6,16,.58)';
        ctx.fillRect(0, 0, W, H);
        const title = g.phase === 'draw' ? '🤝 HÒA!' : g.mode === 1 ? (g.winner === 1 ? '🏆 BẠN THẮNG!' : '🤖 MÁY THẮNG!') : `🎉 ${g.winner === 1 ? 'X (✕)' : 'O (○)'} THẮNG!`;
        glass(ctx, W / 2 - 320, 180, 640, 400, 26, {
          top: g.phase === 'win' && (g.mode === 2 || g.winner === 1) ? 'rgba(84,62,24,.92)' : 'rgba(50,26,36,.92)',
          fill: 'rgba(14,12,18,.9)', bottom: 'rgba(6,6,10,.95)',
          border: 'rgba(255,210,100,.65)', glow: 'rgba(255,200,90,.3)', shadow: 36,
        });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        glowText(ctx, title, W / 2, 268, { size: 46, color: g.phase === 'draw' ? '#e8ecff' : '#ffd166', glow: g.phase === 'draw' ? '#6fd3ff' : '#ffb020', blur: 24 });
        ctx.fillStyle = '#c9d2ff';
        ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(g.phase === 'draw' ? 'Bàn cờ đã kín, không ai tạo được 5 quân liên tiếp.' : '5 quân liên tiếp trên một hàng!', W / 2, 318);
        drawButton(ctx, againBtn, '🔄  Chơi lại', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#9c3a7a', '#d84bd8'] });
        drawButton(ctx, menuBtn2, '🏠  Về menu', { hover: inRect(menuBtn2, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4160', '#565f86'] });
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.5);
    ctx.restore();
    fx.render(t, { bloom: 0.38 + g.flash * 0.15, chroma: 0.16 + g.flash * 0.3, flash: g.flash * 0.1, glitch: clamp(g.shake / 8, 0, 1) * 0.2 });
    st.endFrame();
  });

  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
}
