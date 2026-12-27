import { Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles, markPlayed, recordScore, clamp, TAU } from '../../../engine/core';
import { newState, fire, aiChoose, BattleshipState, SIZE, SHIPS } from './logic';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import { glass, glowText, vignette } from '../../../engine/fx';

const W = 1280, H = 720;
const CELL = 46;
const GAP = 6;
const BOARD_PX = SIZE * (CELL + GAP) - GAP;
const OX1 = 120;
const OY = 150;
const OX2 = OX1 + BOARD_PX + 120;

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('battleship');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H);
  const playerSpec = ANIME_PRESETS.find((p) => p.id === 'pubg-soldier')!;
  const enemySpec = ANIME_PRESETS.find((p) => p.id === 'arcade-boss')!;

  type Phase = 'menu' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newState() as BattleshipState,
    best: store.get<number>('battleship:best', 0),
    newBest: false,
    aiTimer: 0,
    hover: { x: -1, y: -1, board: 1 },
    message: '',
    msgT: 0,
    shake: 0,
  };

  const startBtn: Rect = { x: W / 2 - 150, y: 560, w: 300, h: 60 };
  const againBtn: Rect = { x: W / 2 - 140, y: 600, w: 130, h: 52 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 600, w: 130, h: 52 };

  function toast(text: string) { g.message = text; g.msgT = 2.2; }

  function start() {
    g.s = newState();
    g.newBest = false;
    g.aiTimer = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14);
    toast('Bắn vào bảng phải để hạ tàu địch');
  }

  function finish(won: boolean) {
    g.phase = 'over';
    const sc = won ? 100 : Math.max(0, 50 - g.s.enemyShots);
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('battleship:best', sc); }
    recordScore('battleship', sc);
    if (won) [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1));
    else [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12));
  }

  function cellAt(mx: number, my: number, ox: number, oy: number): { x: number; y: number } | null {
    const x = Math.floor((mx - ox) / (CELL + GAP));
    const y = Math.floor((my - oy) / (CELL + GAP));
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
    const cx = ox + x * (CELL + GAP);
    const cy = oy + y * (CELL + GAP);
    if (mx < cx || my < cy || mx > cx + CELL || my > cy + CELL) return null;
    return { x, y };
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.shake > 0) { cam.shake(g.shake); g.shake = Math.max(0, g.shake - dt * 2); }
    if (g.msgT > 0) g.msgT = Math.max(0, g.msgT - dt);

    // AI turn
    if (g.phase === 'play' && g.s.turn === 1 && !g.s.over) {
      g.aiTimer -= dt;
      if (g.aiTimer <= 0) {
        g.aiTimer = 0.7;
        const c = aiChoose(g.s);
        const res = fire(g.s, 0, c.x, c.y);
        if (res.hit) {
          sfx.tone(res.sunk ? 880 : 660, 0.1, 'square', 0.12);
          parts.burst(OX1 + c.x * (CELL + GAP) + CELL / 2, OY + c.y * (CELL + GAP) + CELL / 2, 8, { colors: ['#ff6b6b', '#ff9a9a'], speed: 120, size: 3, life: 0.3 });
          g.shake = Math.max(g.shake, 0.12);
          toast(res.sunk ? 'Máy đánh chìm tàu bạn!' : 'Máy bắn trúng!');
          if (res.win) finish(false);
        } else {
          sfx.tone(220, 0.08, 'square', 0.08);
          toast('Máy bắn trượt');
          g.aiTimer = 0;
        }
        // extra turn on hit
        if (!res.hit) g.aiTimer = 0;
      }
    }

    // input
    if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) start();
    } else if (g.phase === 'play') {
      for (const c of st.clicks) {
        const cell = cellAt(c.x, c.y, OX2, OY);
        if (cell && g.s.turn === 0 && !g.s.over) {
          const res = fire(g.s, 1, cell.x, cell.y);
          if (res.hit || res.sunk || res.win) {
            // valid shot
            g.s.playerShots++;
            if (res.hit) {
              sfx.tone(res.sunk ? 990 : 760, 0.1, 'triangle', 0.14);
              parts.burst(OX2 + cell.x * (CELL + GAP) + CELL / 2, OY + cell.y * (CELL + GAP) + CELL / 2, 8, { colors: ['#7dffb2', '#ffffff'], speed: 130, size: 3, life: 0.3 });
              g.shake = Math.max(g.shake, 0.1);
              toast(res.sunk ? 'Đánh chìm tàu địch!' : 'Trúng!');
            } else {
              sfx.tone(260, 0.08, 'square', 0.09);
              toast('Trượt!');
            }
            if (res.win) finish(true);
            if (!res.hit && !g.s.over) { g.s.turn = 1; g.aiTimer = 0.6; }
          }
        }
      }
    } else if (g.phase === 'over') {
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }
    st.clicks.length = 0;

    // hover
    const ptr = st.ptr;
    const c1 = cellAt(ptr.x, ptr.y, OX2, OY);
    g.hover = c1 ? { x: c1.x, y: c1.y, board: 1 } : { x: -1, y: -1, board: -1 };

    // draw
    ctx.save();
    ctx.fillStyle = '#0b1628';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(cam.shakeX, cam.shakeY);
    ctx.rotate(cam.roll);

    // boards
    drawBoard(ctx, g.s.player, OX1, OY, true, t);
    drawBoard(ctx, g.s.enemy, OX2, OY, false, t, g.hover);

    // anime captains
    drawAnimeChar(ctx, playerSpec, 90, 640, 110, { pose: 'idle', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, enemySpec, W - 90, 640, 110, { pose: 'idle', facing: 'left', t, cache: false });

    parts.update(dt);
    parts.draw(ctx, true);

    // labels
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '800 20px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Bảng của bạn', OX1 + BOARD_PX / 2, OY - 30);
    ctx.fillText('Bảng địch', OX2 + BOARD_PX / 2, OY - 30);

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,8,20,.6)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, 'HẢI CHIẾN', W / 2, 180, { size: 64, color: '#ffe27a' });
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Đặt 5 tàu, bắn chìm hạm đội địch trước khi bị đánh chìm', W / 2, 240);
      ctx.fillText(`Best: ${g.best}`, W / 2, 280);
      drawButton(ctx, startBtn, '▶ Chơi ngay', { active: true });
    } else if (g.phase === 'play') {
      ctx.font = '900 22px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = g.s.turn === 0 ? '#7dffb2' : '#ff9a9a';
      ctx.fillText(g.s.turn === 0 ? 'Lượt bạn — bắn vào bảng phải' : 'Máy đang bắn...', W / 2, 80);
      if (g.msgT > 0) {
        ctx.globalAlpha = clamp(g.msgT / 0.4, 0, 1);
        ctx.fillStyle = '#ffe27a';
        ctx.font = '800 20px system-ui';
        ctx.fillText(g.message, W / 2, 115);
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = 'rgba(4,8,20,.6)';
      ctx.fillRect(0, 0, W, H);
      glowText(ctx, g.s.winner === 1 ? 'CHIẾN THẮNG!' : 'THẤT BẠI!', W / 2, 180, { size: 56, color: g.s.winner === 1 ? '#7dffb2' : '#ff9a9a' });
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`Bắn ${g.s.playerShots} phát · Máy bắn ${g.s.enemyShots} phát`, W / 2, 260);
      drawButton(ctx, againBtn, 'Chơi lại', { active: true });
      drawButton(ctx, menuBtn, 'Menu', {});
    }

    ctx.restore();
    vignette(ctx, W, H, 0.3);
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}

function drawBoard(ctx: CanvasRenderingContext2D, b: any, ox: number, oy: number, showShips: boolean, t: number, hover?: { x: number; y: number; board: number }) {
  // background
  ctx.fillStyle = 'rgba(8,20,40,.9)';
  rr(ctx, ox - 8, oy - 8, SIZE * (46 + 6) - 6 + 16, SIZE * (46 + 6) - 6 + 16, 12);
  ctx.fill();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const cx = ox + x * (46 + 6);
    const cy = oy + y * (46 + 6);
    const isShip = b.grid[y][x] > 0;
    const shot = b.shots[y][x];
    const hit = b.hits[y][x];
    // cell
    ctx.fillStyle = shot ? (hit ? 'rgba(255,100,100,.35)' : 'rgba(120,180,255,.18)') : 'rgba(30,60,100,.6)';
    rr(ctx, cx, cy, 46, 46, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,180,255,.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // ship
    if (showShips && isShip && !shot) {
      ctx.fillStyle = 'rgba(120,200,255,.55)';
      rr(ctx, cx + 6, cy + 6, 34, 34, 6);
      ctx.fill();
    }
    if (shot) {
      if (hit) {
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(cx + 23, cy + 23, 12, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(220,230,255,.7)';
        ctx.beginPath();
        ctx.arc(cx + 23, cy + 23, 5, 0, TAU);
        ctx.fill();
      }
    }
  }
  if (hover && hover.board === 1) {
    const hx = ox + hover.x * (46 + 6);
    const hy = oy + hover.y * (46 + 6);
    ctx.strokeStyle = 'rgba(255,224,130,.9)';
    ctx.lineWidth = 2.5;
    rr(ctx, hx, hy, 46, 46, 8);
    ctx.stroke();
  }
}