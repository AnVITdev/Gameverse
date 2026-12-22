// Đẩy Thùng — Sokoban 8 màn tự thiết kế, có hoàn tác, đếm bước, xếp hạng sao, lưu tiến độ.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, randInt, choice, backdrop, easeOutCubic, rand,
} from '../../engine/core';
import { LevelDef, LEVELS, starsFor, cellKey, hintMove } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
const AREA = { x: 30, y: 96, w: 950, h: 604 };


interface Snap { px: number; py: number; boxes: { x: number; y: number }[]; steps: number; pushes: number; }
interface Prog { steps: number; stars: number; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('sokoban');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.4, thr: 0.64, chroma: 0.25, scan: 0.02, grain: 0.04, vig: 0.18, heat: 0.22, sat: 1.08, con: 1.04, tint: [1.03, 0.99, 0.94] });
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'win';
  const g = {
    phase: 'menu' as Phase,
    level: 0,
    w: 0,
    h: 0,
    walls: new Set<number>(),
    goals: new Set<number>(),
    boxes: [] as { x: number; y: number }[],
    px: 0,
    py: 0,
    steps: 0,
    pushes: 0,
    undo: [] as Snap[],
    cell: 64,
    ox: 0,
    oy: 0,
    face: 0,
    anim: null as { dx: number; dy: number; t: number; box: { x: number; y: number; fx: number; fy: number } | null } | null,
    winT: 0,
    menuT: 0,
    progress: store.get<Record<string, Prog>>('sokoban:progress', {}),
    hover: -1,
    starsNow: 0,
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  let epoch = 0;
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: epoch });

  const undoBtn: Rect = { x: 1010, y: 108, w: 240, h: 48 };
  const restartBtn: Rect = { x: 1010, y: 166, w: 240, h: 48 };
  const hintBtn: Rect = { x: 1010, y: 282, w: 240, h: 48 };
  const levelsBtn: Rect = { x: 1010, y: 340, w: 240, h: 48 };
  const dpad: Record<string, Rect> = {
    up: { x: 1100, y: 384, w: 70, h: 62 },
    left: { x: 1030, y: 454, w: 70, h: 62 },
    down: { x: 1100, y: 454, w: 70, h: 62 },
    right: { x: 1170, y: 454, w: 70, h: 62 },
  };
  const menuBtn: Rect = { x: W / 2 - 170, y: 600, w: 340, h: 60 };
  const nextBtn: Rect = { x: 390, y: 470, w: 240, h: 56 };
  const retryBtn: Rect = { x: 650, y: 470, w: 240, h: 56 };
  const menuBtn2: Rect = { x: 520, y: 540, w: 240, h: 50 };

  const key = cellKey;

  function loadLevel(n: number) {
    epoch++;
    timers.length = 0;
    g.level = n;
    const lv = LEVELS[n];
    g.phase = 'play';
    g.w = Math.max(...lv.map.map((r) => r.length));
    g.h = lv.map.length;
    g.walls = new Set();
    g.goals = new Set();
    g.boxes = [];
    for (let y = 0; y < g.h; y++) {
      for (let x = 0; x < g.w; x++) {
        const ch = lv.map[y][x] ?? '#';
        if (ch === '#') g.walls.add(key(x, y));
        else if (ch === '.' || ch === '*' || ch === '+') g.goals.add(key(x, y));
        if (ch === '$' || ch === '*') g.boxes.push({ x, y });
        if (ch === '@' || ch === '+') {
          g.px = x;
          g.py = y;
        }
      }
    }
    // cell size & origin
    const cw = Math.floor(AREA.w / g.w), ch = Math.floor(AREA.h / g.h);
    g.cell = Math.min(68, cw, ch);
    g.ox = AREA.x + Math.floor((AREA.w - g.cell * g.w) / 2);
    g.oy = AREA.y + Math.floor((AREA.h - g.cell * g.h) / 2);
    g.steps = 0;
    g.pushes = 0;
    g.undo = [];
    g.anim = null;
    g.face = 0;
    g.winT = 0;
    g.starsNow = 3;
    sfx.unlock();
    sfx.tone(480, 0.08, 'triangle', 0.14);
  }

  const boxAt = (x: number, y: number) => g.boxes.find((b) => b.x === x && b.y === y);

  function move(dx: number, dy: number) {
    if (g.phase !== 'play' || g.anim) {
      if (g.phase !== 'play') return;
    }
    if (g.phase !== 'play') return;
    const nx = g.px + dx, ny = g.py + dy;
    g.face = dy < 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3;
    if (g.walls.has(key(nx, ny))) return;
    const b = boxAt(nx, ny);
    if (b) {
      const bx = nx + dx, by = ny + dy;
      if (g.walls.has(key(bx, by)) || boxAt(bx, by)) {
        sfx.tone(140, 0.06, 'square', 0.08);
        return;
      }
      g.undo.push({ px: g.px, py: g.py, boxes: g.boxes.map((q) => ({ ...q })), steps: g.steps, pushes: g.pushes });
      b.x = bx;
      b.y = by;
      g.pushes++;
      g.anim = { dx, dy, t: 0, box: { x: bx, y: by, fx: nx, fy: ny } };
      // remove box from anim start position reference: anim.box holds new pos & old pos
    } else {
      g.undo.push({ px: g.px, py: g.py, boxes: g.boxes.map((q) => ({ ...q })), steps: g.steps, pushes: g.pushes });
      g.anim = { dx, dy, t: 0, box: null };
    }
    g.px = nx;
    g.py = ny;
    g.steps++;
    if (g.undo.length > 5000) g.undo.shift();
    sfx.noise(0.03, b ? 0.1 : 0.05, b ? 300 : 700, 0.9);
    // check win
    if (g.boxes.every((q) => g.goals.has(key(q.x, q.y)))) {
      const stars = starsFor(g.steps, LEVELS[g.level].par);
      g.starsNow = stars;
      const k = String(g.level);
      const prev = g.progress[k];
      if (!prev || g.steps < prev.steps) {
        g.progress[k] = { steps: g.steps, stars: prev ? Math.max(prev.stars, stars) : stars };
        store.set('sokoban:progress', g.progress);
      }
      g.phase = 'win';
      g.winT = 0;
      recordScore('sokoban', (g.level + 1) * 100 + stars * 150);
      sfx.tone(523, 0.14, 'triangle', 0.2);
      sfx.tone(659, 0.14, 'triangle', 0.2, undefined, 0.12);
      sfx.tone(784, 0.3, 'triangle', 0.2, undefined, 0.24);
      const cx = g.ox + g.w * g.cell / 2, cy = g.oy + g.h * g.cell / 2;
      for (let k2 = 0; k2 < 3; k2++) {
        parts.burst(cx + rand(-160, 160), cy + rand(-100, 100), 30, { colors: ['#ffd166', '#7dffb2', '#8fd0ff', '#fff'], speed: 280, size: 5, life: 0.9 });
      }
    }
  }

  function undo() {
    if (g.phase !== 'play') return;
    const s = g.undo.pop();
    if (!s) {
      sfx.tone(160, 0.05, 'square', 0.06);
      return;
    }
    g.px = s.px;
    g.py = s.py;
    g.boxes = s.boxes;
    g.steps = s.steps;
    g.pushes = s.pushes;
    g.anim = null;
    sfx.tone(320, 0.06, 'triangle', 0.1, 240);
  }

  // ---------- render ----------
  function drawBoard(t: number) {
    const C = g.cell;
    // floor
    ctx.save();
    rr(ctx, g.ox - 14, g.oy - 14, g.w * C + 28, g.h * C + 28, 20);
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    const fgrad = ctx.createLinearGradient(g.ox, g.oy, g.ox + g.w * C, g.oy + g.h * C);
    fgrad.addColorStop(0, '#2b2f58');
    fgrad.addColorStop(0.5, '#181c3a');
    fgrad.addColorStop(1, '#241a34');
    ctx.fillStyle = fgrad;
    ctx.fill();
    ctx.restore();
    for (let y = 0; y < g.h; y++) {
      for (let x = 0; x < g.w; x++) {
        const dx = g.ox + x * C, dy = g.oy + y * C;
        const isWall = g.walls.has(key(x, y));
        const isGoal = g.goals.has(key(x, y));
        if (isWall) {
          rr(ctx, dx + 2, dy + 2, C - 4, C - 4, 8);
          const wg = ctx.createLinearGradient(dx, dy, dx + C, dy + C);
          wg.addColorStop(0, '#a08a68');
          wg.addColorStop(0.45, '#63513a');
          wg.addColorStop(1, '#2e2419');
          ctx.fillStyle = wg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 235, 200, .3)';
          ctx.lineWidth = 2;
          ctx.stroke();
          // bricks
          ctx.strokeStyle = 'rgba(0,0,0,.36)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dx + 4, dy + C / 2);
          ctx.lineTo(dx + C - 4, dy + C / 2);
          ctx.moveTo(dx + C / 2, dy + 4);
          ctx.lineTo(dx + C / 2, dy + C / 2);
          ctx.moveTo(dx + C * 0.3, dy + C / 2);
          ctx.lineTo(dx + C * 0.3, dy + C - 4);
          ctx.moveTo(dx + C * 0.72, dy + C / 2);
          ctx.lineTo(dx + C * 0.72, dy + C - 4);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,240,210,.2)';
          rr(ctx, dx + 5, dy + 5, C - 10, 6, 3);
          ctx.fill();
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#262b54' : '#1f2447';
          rr(ctx, dx + 1, dy + 1, C - 2, C - 2, 6);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 210, 150, .08)';
          ctx.lineWidth = 1;
          ctx.stroke();
          if (isGoal) {
            const covered = !!boxAt(x, y);
            const cx = dx + C / 2, cy = dy + C / 2;
            const pulse = 0.5 + 0.5 * Math.sin(t * 3 + x + y);
            ctx.save();
            ctx.shadowColor = '#ffd166';
            ctx.shadowBlur = 14;
            ctx.strokeStyle = covered ? 'rgba(125, 255, 178, .9)' : `rgba(255, 209, 102, ${0.65 + pulse * 0.35})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(cx, cy, C * 0.27, 0, TAU);
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.fillStyle = covered ? 'rgba(125, 255, 178, .35)' : `rgba(255, 209, 102, ${0.18 + pulse * 0.14})`;
            ctx.beginPath();
            ctx.arc(cx, cy, C * 0.16, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }
    // warm lantern light spilling across the floor
    ctx.save();
    rr(ctx, g.ox - 14, g.oy - 14, g.w * C + 28, g.h * C + 28, 20);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const lx = g.ox + g.w * C * (0.3 + 0.06 * Math.sin(t * 0.4));
    const wl = ctx.createRadialGradient(lx, g.oy - 30, 10, lx, g.oy - 30, g.h * C * 1.1);
    wl.addColorStop(0, 'rgba(255, 180, 90, .22)');
    wl.addColorStop(0.5, 'rgba(255, 160, 80, .07)');
    wl.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = wl;
    ctx.fillRect(g.ox - 14, g.oy - 14, g.w * C + 28, g.h * C + 28);
    ctx.restore();
    // boxes
    for (const b of g.boxes) {
      let bx = b.x, by = b.y;
      const animating = g.anim && g.anim.box && g.anim.box.x === b.x && g.anim.box.y === b.y;
      let pop = 1;
      if (animating && g.anim) {
        const u = easeOutCubic(clamp(g.anim.t / 0.1, 0, 1));
        bx = lerp(g.anim.box!.fx, b.x, u);
        by = lerp(g.anim.box!.fy, b.y, u);
      }
      const dx = g.ox + bx * C, dy = g.oy + by * C;
      const onGoal = g.goals.has(key(b.x, b.y));
      if (onGoal) pop = 1 + 0.06 * Math.sin(t * 5);
      ctx.save();
      ctx.translate(dx + C / 2, dy + C / 2);
      ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      rr(ctx, -C * 0.36, -C * 0.28 + 5, C * 0.72, C * 0.64, 9);
      ctx.fill();
      rr(ctx, -C * 0.38, -C * 0.38, C * 0.76, C * 0.76, 9);
      const bg = ctx.createLinearGradient(-C * 0.38, -C * 0.38, C * 0.38, C * 0.38);
      if (onGoal) {
        bg.addColorStop(0, '#9df2c0');
        bg.addColorStop(0.5, '#35b878');
        bg.addColorStop(1, '#146b45');
      } else {
        bg.addColorStop(0, '#e0a35e');
        bg.addColorStop(0.5, '#b9763a');
        bg.addColorStop(1, '#7a4a22');
      }
      ctx.shadowColor = onGoal ? '#7dffb2' : 'rgba(0,0,0,.4)';
      ctx.shadowBlur = onGoal ? 18 : 8;
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = onGoal ? '#d6ffe6' : 'rgba(255, 225, 180, .5)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // planks
      ctx.strokeStyle = onGoal ? 'rgba(10, 70, 40, .45)' : 'rgba(90, 50, 20, .5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-C * 0.26, -C * 0.26);
      ctx.lineTo(C * 0.26, C * 0.26);
      ctx.moveTo(C * 0.26, -C * 0.26);
      ctx.lineTo(-C * 0.26, C * 0.26);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      ctx.lineWidth = 2;
      rr(ctx, -C * 0.3, -C * 0.3, C * 0.6, C * 0.6, 5);
      ctx.stroke();
      ctx.restore();
    }
    // player
    {
      let px = g.px, py = g.py;
      if (g.anim) {
        const u = easeOutCubic(clamp(g.anim.t / 0.1, 0, 1));
        px = lerp(g.px - g.anim.dx, g.px, u);
        py = lerp(g.py - g.anim.dy, g.py, u);
      }
      const cx = g.ox + (px + 0.5) * C, cy = g.oy + (py + 0.5) * C;
      const bob = Math.sin(t * 3) * 1.5;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.42)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + C * 0.3, C * 0.26, C * 0.1, 0, 0, TAU);
      ctx.fill();
      // body
      rr(ctx, cx - C * 0.22, cy - C * 0.08 + bob, C * 0.44, C * 0.38, C * 0.14);
      const bgr = ctx.createLinearGradient(cx, cy - C * 0.1, cx, cy + C * 0.3);
      bgr.addColorStop(0, '#66b3ff');
      bgr.addColorStop(1, '#2a62c8');
      ctx.fillStyle = bgr;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // head
      ctx.beginPath();
      ctx.arc(cx, cy - C * 0.14 + bob, C * 0.17, 0, TAU);
      ctx.fillStyle = '#f2cfae';
      ctx.fill();
      // helmet
      ctx.beginPath();
      ctx.arc(cx, cy - C * 0.17 + bob, C * 0.18, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#ffcf3d';
      ctx.fill();
      ctx.strokeStyle = '#c98a12';
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, cx + (g.face === 2 ? -C * 0.26 : g.face === 3 ? C * 0.12 : -C * 0.14), cy - C * 0.19 + bob, C * 0.28, C * 0.05, 3);
      ctx.fillStyle = '#ffcf3d';
      ctx.fill();
      // eyes
      const ex = (g.face === 2 ? -3 : g.face === 3 ? 3 : 0);
      ctx.fillStyle = '#1c2030';
      ctx.beginPath();
      ctx.arc(cx - C * 0.06 + ex, cy - C * 0.11 + bob, C * 0.028, 0, TAU);
      ctx.arc(cx + C * 0.06 + ex, cy - C * 0.11 + bob, C * 0.028, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    parts.draw(ctx);
    // golden rim + sheen around the level
    ctx.save();
    const rim = ctx.createLinearGradient(g.ox - 14, g.oy - 14, g.ox + g.w * C + 14, g.oy + g.h * C + 14);
    rim.addColorStop(0, '#ffe6a8');
    rim.addColorStop(0.35, '#b8862f');
    rim.addColorStop(0.65, '#ffdf9a');
    rim.addColorStop(1, '#8a5f1e');
    ctx.shadowColor = 'rgba(255, 200, 110, .45)';
    ctx.shadowBlur = 16;
    rr(ctx, g.ox - 14, g.oy - 14, g.w * C + 28, g.h * C + 28, 20);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    sheen(ctx, g.ox - 14, g.oy - 14, g.w * C + 28, g.h * C + 28, 20, t, { speed: 0.15, strength: 0.06, rgb: '255,230,190' });
  }

  function drawHud(t: number) {
    const lv = LEVELS[g.level];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 20, 0, 48);
    tg.addColorStop(0, '#fffaf0');
    tg.addColorStop(0.55, '#ffe2a0');
    tg.addColorStop(1, '#f0a63a');
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,80,.8)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = tg;
    ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`📦 Màn ${g.level + 1}: ${lv.name}`, 30, 44);
    ctx.restore();
    // stats pills
    const pills: [string, string, string][] = [
      ['Bước', String(g.steps), '#8fd0ff'],
      ['Đẩy', String(g.pushes), '#ffd166'],
      ['Chuẩn', String(lv.par), '#b57bff'],
    ];
    pills.forEach(([l, v, c], i) => {
      const x = 30 + i * 150;
      glass(ctx, x, 56, 138, 34, 10, { top: 'rgba(50,54,104,.86)', fill: 'rgba(14,17,42,.82)', bottom: 'rgba(8,10,28,.9)', border: 'rgba(255,210,150,.22)', shadow: 0 });
      ctx.fillStyle = '#9a96b8';
      ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(l, x + 12, 74);
      ctx.fillStyle = c;
      ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(v, x + 126, 74);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    });
    // live stars
    const nowStars = starsFor(g.steps, lv.par);
    for (let i = 0; i < 3; i++) {
      const x = 500 + i * 36;
      ctx.font = `26px system-ui, sans-serif`;
      ctx.fillStyle = i < nowStars ? '#ffd166' : 'rgba(255,255,255,.14)';
      ctx.fillText('★', x, 82);
    }
    ctx.fillStyle = '#6f7ab5';
    ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('3★ nếu ≤ chuẩn bước', 500, 44);

    // side buttons
    drawButton(ctx, undoBtn, '↶  Hoàn tác (U)', { hover: inRect(undoBtn, st.ptr.x, st.ptr.y), disabled: !g.undo.length || g.phase !== 'play', size: 16 });
    drawButton(ctx, restartBtn, '🔄  Chơi lại (R)', { hover: inRect(restartBtn, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 16 });
    drawButton(ctx, hintBtn, '💡  Gợi ý 1 bước', { hover: inRect(hintBtn, st.ptr.x, st.ptr.y), color: ['#8a6a1f', '#c99a2a'], size: 16, disabled: g.phase !== 'play' });
    drawButton(ctx, levelsBtn, '📋  Chọn màn', { hover: inRect(levelsBtn, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 16 });

    // dpad
    const labels: Record<string, string> = { up: '▲', left: '◀', down: '▼', right: '▶' };
    for (const k of ['up', 'left', 'down', 'right'] as const) {
      const r = dpad[k];
      const hov = inRect(r, st.ptr.x, st.ptr.y);
      glass(ctx, r.x, r.y, r.w, r.h, 14, {
        top: hov ? '#6a86ff' : '#3c4a9c',
        fill: hov ? '#3a56e0' : '#2a3474',
        bottom: hov ? '#2740b8' : '#1c2458',
        border: hov ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.32)',
        borderW: 2,
        glow: hov ? 'rgba(110,150,255,.6)' : undefined,
        shadow: 6,
      });
      ctx.fillStyle = '#fff';
      ctx.font = `900 22px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[k], r.x + r.w / 2, r.y + r.h / 2 + 1);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#6f7ab5';
    ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Phím mũi tên / WASD', 1135, 540);
    ctx.fillText('hoặc bấm nút', 1135, 558);
    ctx.fillStyle = 'rgba(160,170,220,.5)';
    ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Esc: chọn màn', 1135, 590);
    void t;
  }

  function drawMenu(t: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .78)';
    ctx.fillRect(0, 0, W, H);
    const pw = 900, ph = 610, x = (W - pw) / 2, y = (H - ph) / 2;
    glass(ctx, x, y, pw, ph, 28, { top: 'rgba(66,50,30,.88)', fill: 'rgba(16,14,14,.82)', bottom: 'rgba(6,6,8,.93)', border: 'rgba(255, 205, 120, .5)', glow: 'rgba(255,190,90,.26)', sheen: t, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, y + 30, 0, y + 82);
    tg.addColorStop(0, '#fffaf0');
    tg.addColorStop(0.5, '#ffe2a0');
    tg.addColorStop(1, '#e8952c');
    ctx.save();
    ctx.shadowColor = 'rgba(255,180,70,.85)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = tg;
    ctx.font = `900 50px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('📦 ĐẨY THÙNG', W / 2, y + 74);
    ctx.restore();
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`SOKOBAN · ${LEVELS.length} MÀN · ĐẨY HẾT THÙNG VÀO Ô SÁNG`, W / 2, y + 104);
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Điều khiển: phím mũi tên / WASD, U hoặc Z: hoàn tác, R: chơi lại. Bạn chỉ đẩy được, không kéo!', W / 2, y + 138);
    // level grid 4x2
    for (let i = 0; i < LEVELS.length; i++) {
      const col = i % 5, row = Math.floor(i / 5);
      const bw = 160, bh = 120;
      const bx = x + 40 + col * (bw + 12), by = y + 168 + row * (bh + 12);
      const r: Rect = { x: bx, y: by, w: bw, h: bh };
      const hov = inRect(r, st.ptr.x, st.ptr.y);
      glass(ctx, bx, by, bw, bh, 18, {
        top: hov ? 'rgba(84,84,150,.95)' : 'rgba(46,44,78,.9)',
        fill: hov ? 'rgba(40,42,104,.92)' : 'rgba(20,20,50,.88)',
        bottom: 'rgba(8,8,24,.94)',
        border: hov ? '#ffd166' : 'rgba(255,210,150,.28)',
        borderW: hov ? 2.5 : 1.5,
        glow: hov ? 'rgba(255,200,90,.55)' : undefined,
        sheen: hov ? t * 0.8 : undefined,
        shadow: 12,
      });
      // mini icon
      const cx = bx + bw / 2, cy = by + 52;
      ctx.font = `46px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📦', cx, cy);
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Màn ${i + 1}`, cx, by + 102);
      ctx.fillStyle = '#9aa6dd';
      ctx.font = `600 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(LEVELS[i].name, cx, by + 124);
      const pr = g.progress[String(i)];
      if (pr) {
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = k < pr.stars ? '#ffd166' : 'rgba(255,255,255,.14)';
          ctx.font = `20px system-ui, sans-serif`;
          ctx.fillText('★', cx - 24 + k * 24, by + 152);
        }
      } else {
        ctx.fillStyle = '#6f7ab5';
        ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('Chưa hoàn thành', cx, by + 150);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Thùng xanh = đã vào ô đích. Hoàn tác không giới hạn.', W / 2, y + ph - 22);
    ctx.restore();
    void menuBtn;
    void t;
  }

  function drawWin(t: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .72)';
    ctx.fillRect(0, 0, W, H);
    const pw = 640, ph = 470, x = (W - pw) / 2, y = (H - ph) / 2;
    glass(ctx, x, y, pw, ph, 26, { top: 'rgba(84,62,24,.92)', fill: 'rgba(14,14,22,.88)', bottom: 'rgba(6,6,10,.94)', border: 'rgba(255, 210, 100, .7)', glow: 'rgba(255,200,90,.4)', sheen: t, shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, '🎉 HOÀN THÀNH!', W / 2, y + 72, { size: 44, color: '#ffd166', glow: '#ffb020', blur: 24 });
    // stars pop animation
    for (let i = 0; i < 3; i++) {
      const delay = i * 0.18;
      const k = clamp((g.winT - delay) / 0.35, 0, 1);
      const sc = k <= 0 ? 0 : 1 + 0.35 * Math.sin(k * Math.PI);
      const got = i < g.starsNow;
      ctx.save();
      ctx.translate(W / 2 - 90 + i * 90, y + 148);
      ctx.scale(sc, sc);
      ctx.font = `68px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = got ? '#ffd166' : 'rgba(255,255,255,.13)';
      if (got) {
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 24;
      }
      ctx.fillText('★', 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Màn ${g.level + 1}: ${LEVELS[g.level].name}`, W / 2, y + 232);
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#9aa6dd';
    const pr = g.progress[String(g.level)];
    ctx.fillText(`Bước: ${g.steps}  ·  Lượt đẩy: ${g.pushes}  ·  Chuẩn: ${LEVELS[g.level].par} bước`, W / 2, y + 266);
    ctx.fillStyle = g.starsNow === 3 ? '#7dffb2' : '#8a95c9';
    ctx.fillText(g.starsNow === 3 ? 'Tuyệt vời! Bạn đạt chuẩn 3 sao.' : `Kỷ lục của màn: ${pr ? pr.steps : g.steps} bước`, W / 2, y + 296);
    const hasNext = g.level + 1 < LEVELS.length;
    if (hasNext) drawButton(ctx, nextBtn, '➡  Màn tiếp', { hover: inRect(nextBtn, st.ptr.x, st.ptr.y), color: ['#1d7a78', '#22a6a1'], size: 18 });
    drawButton(ctx, retryBtn, '🔄  Chơi lại', { active: !hasNext, hover: inRect(retryBtn, st.ptr.x, st.ptr.y), size: 18 });
    drawButton(ctx, menuBtn2, '📋  Chọn màn', { hover: inRect(menuBtn2, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 17 });
    ctx.restore();
    void t;
  }

  let swipeStart: { x: number; y: number } | null = null;

  const stop = runLoop((dt, t) => {
    // timers
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (tm.ep !== epoch) {
        timers.splice(i, 1);
        continue;
      }
      tm.t -= dt;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        tm.fn();
      }
    }
    if (g.anim) {
      g.anim.t += dt;
      if (g.anim.t > 0.12) g.anim = null;
    }
    if (g.phase === 'win') g.winT += dt;
    parts.update(dt);

    // keyboard
    if (g.phase === 'play') {
      if (st.pressed.has('ArrowUp') || st.pressed.has('w')) move(0, -1);
      else if (st.pressed.has('ArrowDown') || st.pressed.has('s')) move(0, 1);
      else if (st.pressed.has('ArrowLeft') || st.pressed.has('a')) move(-1, 0);
      else if (st.pressed.has('ArrowRight') || st.pressed.has('d')) move(1, 0);
      if (st.pressed.has('u') || st.pressed.has('z')) undo();
      if (st.pressed.has('h')) {
        const hm = hintMove(g.walls, g.goals, g.boxes, g.px, g.py, g.w, g.h);
        if (hm) move(hm[0], hm[1]);
      }
      if (st.pressed.has('r')) loadLevel(g.level);
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'menu') {
      if (st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'win') {
      if (st.pressed.has('Enter') || st.pressed.has(' ')) {
        if (g.level + 1 < LEVELS.length) loadLevel(g.level + 1);
        else g.phase = 'menu';
      }
    }

    // mouse
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        for (let i = 0; i < LEVELS.length; i++) {
          const col = i % 5, row = Math.floor(i / 5);
          const r: Rect = { x: (W - 900) / 2 + 40 + col * 172, y: (H - 610) / 2 + 168 + row * 132, w: 160, h: 120 };
          if (inRect(r, c.x, c.y)) {
            loadLevel(i);
            break;
          }
        }
        continue;
      }
      if (g.phase === 'win') {
        if (g.level + 1 < LEVELS.length && inRect(nextBtn, c.x, c.y)) loadLevel(g.level + 1);
        else if (inRect(retryBtn, c.x, c.y)) loadLevel(g.level);
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
        continue;
      }
      if (inRect(undoBtn, c.x, c.y)) undo();
      else if (inRect(hintBtn, c.x, c.y)) {
        const hm = hintMove(g.walls, g.goals, g.boxes, g.px, g.py, g.w, g.h);
        if (hm) move(hm[0], hm[1]);
        else sfx.tone(160, 0.05, 'square', 0.06);
      }
      else if (inRect(restartBtn, c.x, c.y)) loadLevel(g.level);
      else if (inRect(levelsBtn, c.x, c.y)) g.phase = 'menu';
      else if (inRect(dpad.up, c.x, c.y)) move(0, -1);
      else if (inRect(dpad.down, c.x, c.y)) move(0, 1);
      else if (inRect(dpad.left, c.x, c.y)) move(-1, 0);
      else if (inRect(dpad.right, c.x, c.y)) move(1, 0);
    }
    // swipe on board
    if (g.phase === 'play' && st.ptr.down) {
      if (!swipeStart) swipeStart = { x: st.ptr.x, y: st.ptr.y };
      else {
        const dx = st.ptr.x - swipeStart.x, dy = st.ptr.y - swipeStart.y;
        if (Math.hypot(dx, dy) > 34) {
          if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0);
          else move(0, Math.sign(dy));
          swipeStart = { x: st.ptr.x, y: st.ptr.y };
        }
      }
    } else swipeStart = null;

    ctx.save();
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ffd98a', '#ffe9c0', '#ffb45e'], n: 46, seed: 41, rise: 14 });
    if (g.phase === 'menu') {
      drawMenu(t);
    } else {
      drawHud(t);
      drawBoard(t);
      if (g.phase === 'win') drawWin(t);
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.5);
    grain(ctx, W, H, t, 0.5);
    ctx.restore();
    const win = g.phase === 'win' ? clamp(g.winT * 2, 0, 1) : 0;
    fx.render(t, {
      bloom: 0.4 + win * 0.3,
      chroma: 0.25 + win * 0.4,
      flash: win > 0 ? 0.08 * Math.max(0, 1 - g.winT * 1.5) : 0,
      glitch: g.anim ? 0.05 : 0,
    });
    st.endFrame();
  });
  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void store;
  void schedule;
  void choice;
  void randInt;
  void menuBtn;
  void Particles;
}
