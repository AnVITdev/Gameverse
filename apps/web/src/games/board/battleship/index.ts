// Naval War — place 5 ships, sink the enemy fleet; There are 3 levels of AI, guidance, settings, induction.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU, haptic,
} from '../../../engine/core';
import {
  newState, fire, aiChoose, emptyBoard, tryPlaceShip, BattleshipState, Board, Ship, SIZE, SHIPS, type AiLevel,
} from './logic';
import { glass, glowText, vignette } from '../../../engine/fx';

const W = 1280, H = 720;
const CELL = 44;
const GAP = 6;
const BOARD_PX = SIZE * (CELL + GAP) - GAP;
const OX1 = 140;
const OY = 166;
const OX2 = OX1 + BOARD_PX + 110;

interface Settings { sound: boolean; particles: boolean; shake: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('battleship:settings', {});
  return { sound: d.sound !== false, particles: d.particles !== false, shake: d.shake !== false, haptic: d.haptic !== false };
}

interface FloatTxt { x: number; y: number; text: string; t: number; color: string; }

function allHit(b: Board, ship: Ship): boolean {
  for (let i = 0; i < ship.len; i++) {
    const x = ship.horizontal ? ship.x + i : ship.x;
    const y = ship.horizontal ? ship.y : ship.y + i;
    if (!b.hits[y][x]) return false;
  }
  return true;
}
function shipsLeft(b: Board): number {
  return b.ships.filter((s) => !allHit(b, s)).length;
}
function aliveShipCells(b: Board): number {
  let n = 0;
  for (const s of b.ships) {
    if (allHit(b, s)) continue;
    for (let i = 0; i < s.len; i++) {
      const x = s.horizontal ? s.x + i : s.x;
      const y = s.horizontal ? s.y + i : s.y;
      if (!b.hits[y][x]) n++;
    }
  }
  return n;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('battleship');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  const settings = loadSettings();
  const saveSettings = () => store.set('battleship:settings', settings);
  const buzz = (ms: number) => { if (settings.haptic) haptic(ms); };
  const play = (fn: () => void) => { if (settings.sound) fn(); };

  type Phase = 'menu' | 'help' | 'place' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newState() as BattleshipState,
    best: store.get<number>('battleship:best', 0),
    newBest: false,
    aiLevel: (store.get<AiLevel>('battleship:ai', 'normal') as AiLevel),
    aiTimer: 0,
    hover: { x: -1, y: -1, board: -1 },
    msg: '',
    msgT: 0,
    shake: 0,
    flash: 0,
    shipIdx: 0,
    horiz: true,
    floats: [] as FloatTxt[],
    helpReturn: 'menu' as Phase,
    score: 0,
    lastShot: null as { x: number; y: number; own: boolean; hit: boolean } | null,
  };

  // ---- buttons ----
  const menuPlay: Rect = { x: W / 2 - 160, y: 428, w: 320, h: 58 };
  const menuHelp: Rect = { x: W / 2 - 130, y: 494, w: 260, h: 42 };
  const aiBtns: { r: Rect; id: AiLevel; label: string }[] = [
    { r: { x: W / 2 - 300, y: 326, w: 190, h: 50 }, id: 'easy', label: '🙂 Easy' },
    { r: { x: W / 2 - 95, y: 326, w: 190, h: 50 }, id: 'normal', label: '⚔️ Normal' },
    { r: { x: W / 2 + 110, y: 326, w: 190, h: 50 }, id: 'hard', label: '🔥 Hard' },
  ];
  const toggleBtns: { r: Rect; key: keyof Settings; label: string }[] = [
    { r: { x: W / 2 - 330, y: 562, w: 300, h: 42 }, key: 'sound', label: '🔊 Sound' },
    { r: { x: W / 2 + 30, y: 562, w: 300, h: 42 }, key: 'particles', label: '✨ Visual particles' },
    { r: { x: W / 2 - 330, y: 612, w: 300, h: 42 }, key: 'shake', label: '🎬 Screen shake' },
    { r: { x: W / 2 + 30, y: 612, w: 300, h: 42 }, key: 'haptic', label: '📳 Rung tay' },
  ];
  const helpBack: Rect = { x: W / 2 - 130, y: 604, w: 260, h: 50 };
  const placeRotate: Rect = { x: W / 2 - 310, y: 664, w: 190, h: 44 };
  const placeRandom: Rect = { x: W / 2 - 95, y: 664, w: 190, h: 44 };
  const placeStart: Rect = { x: W / 2 + 120, y: 664, w: 190, h: 44 };
  const overAgain: Rect = { x: W / 2 - 250, y: 556, w: 230, h: 56 };
  const overPlace: Rect = { x: W / 2 + 20, y: 556, w: 230, h: 56 };
  const overMenu: Rect = { x: W / 2 - 115, y: 624, w: 230, h: 46 };

  function toast(text: string, t = 1.8) { g.msg = text; g.msgT = t; }
  function addFloat(x: number, y: number, text: string, color: string) {
    g.floats.push({ x, y, text, t: 1.1, color });
    if (g.floats.length > 20) g.floats.shift();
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
  const centerOf = (ox: number, x: number, y: number) => ({ x: ox + x * (CELL + GAP) + CELL / 2, y: OY + y * (CELL + GAP) + CELL / 2 });

  function newGameStateForPlacement(): BattleshipState {
    const s = newState();
    s.player = emptyBoard();
    s.enemy = emptyBoard();
    // place enemy ships now using placeShips via logic by re-running newState enemy? use random placement helper:
    s.enemy = newState().enemy;
    return s;
  }

  function startPlace() {
    g.s = newGameStateForPlacement();
    g.shipIdx = 0;
    g.horiz = true;
    g.aiTimer = 0;
    g.msgT = 0;
    g.newBest = false;
    g.floats = [];
    g.lastShot = null;
    g.shake = 0;
    g.flash = 0;
    parts.ps = [];
    toast(`Place ship of length ${SHIPS[0]} cells on the left board`, 2.2);
    g.phase = 'place';
    sfx.unlock();
    play(() => sfx.tone(460, 0.09, 'triangle', 0.13));
  }

  function beginPlay() {
    g.phase = 'play';
    g.s.turn = 0;
    g.aiTimer = 0;
    toast('Your turn — fire at the right board!', 2);
    play(() => sfx.tone(620, 0.1, 'triangle', 0.14));
  }

  function finish(won: boolean) {
    g.phase = 'over';
    const sc = won
      ? Math.max(100, 300 + aliveShipCells(g.s.player) * 10 - g.s.playerShots * 3)
      : Math.max(0, 80 - g.s.enemyShots * 2);
    g.score = sc;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('battleship:best', sc); }
    recordScore('battleship', sc);
    if (won) {
      for (let i = 0; i < 3; i++) parts.burst(300 + i * 300, 240 + (i % 2) * 100, 16, { colors: ['#ffd166', '#7dffb2', '#7de3ff', '#fff'], speed: 300, size: 4, life: 0.9, grav: 220 });
      buzz(30);
      play(() => [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1)));
    } else {
      g.shake = 0.25;
      buzz(40);
      play(() => [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12)));
    }
  }

  function shootPlayer(cell: { x: number; y: number }) {
    const s = g.s;
    if (s.enemy.shots[cell.y][cell.x]) { toast('That cell was already fired at!', 1.1); play(() => sfx.tone(200, 0.05, 'square', 0.07)); return; }
    const res = fire(s, 1, cell.x, cell.y);
    g.lastShot = { x: cell.x, y: cell.y, own: false, hit: res.hit };
    const c = centerOf(OX2, cell.x, cell.y);
    if (res.hit) {
      parts.burst(c.x, c.y, res.sunk ? 22 : 10, { colors: ['#ff8a3d', '#ffd166', '#ff6b6b', '#fff'], speed: res.sunk ? 220 : 140, size: 4, life: 0.5, grav: 120 });
      g.shake = Math.max(g.shake, res.sunk ? 0.4 : 0.18);
      g.flash = res.sunk ? 0.35 : 0.12;
      buzz(res.sunk ? 26 : 12);
      play(() => { sfx.noise(0.16, 0.16, 500, 1); sfx.tone(res.sunk ? 990 : 760, 0.11, 'triangle', 0.14); });
      if (res.sunk) { addFloat(c.x, c.y - 18, 'SUNK! +' , '#ffe27a'); toast('Enemy ship sunk!', 1.6); }
      else toast('Hit!', 1.1);
    } else {
      parts.burst(c.x, c.y, 7, { colors: ['#7de3ff', '#cfefff'], speed: 110, size: 3, life: 0.4, grav: 180 });
      play(() => sfx.tone(260, 0.08, 'sine', 0.09));
      toast('Miss!', 1.1);
    }
    if (res.win) finish(true);
  }

  function shootAI() {
    const s = g.s;
    const c = aiChoose(s, g.aiLevel);
    const res = fire(s, 0, c.x, c.y);
    g.lastShot = { x: c.x, y: c.y, own: true, hit: res.hit };
    const p = centerOf(OX1, c.x, c.y);
    if (res.hit) {
      parts.burst(p.x, p.y, res.sunk ? 20 : 9, { colors: ['#ff8a3d', '#ffd166', '#ff6b6b', '#fff'], speed: res.sunk ? 200 : 130, size: 4, life: 0.5, grav: 120 });
      g.shake = Math.max(g.shake, res.sunk ? 0.36 : 0.16);
      buzz(res.sunk ? 22 : 10);
      play(() => { sfx.noise(0.14, 0.14, 420, 1); sfx.tone(res.sunk ? 880 : 660, 0.1, 'square', 0.12); });
      toast(res.sunk ? 'The AI sank your ship!' : 'The AI hit!', 1.4);
      if (res.win) finish(false);
    } else {
      parts.burst(p.x, p.y, 6, { colors: ['#7de3ff', '#cfefff'], speed: 100, size: 3, life: 0.35, grav: 180 });
      play(() => sfx.tone(220, 0.07, 'square', 0.07));
      toast('The AI missed', 1.2);
    }
  }

  const stop = runLoop((dt, t) => {
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 1.8);
    if (g.msgT > 0) g.msgT = Math.max(0, g.msgT - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.t -= dt; f.y -= 50 * dt;
      if (f.t <= 0) g.floats.splice(i, 1);
    }
    parts.update(dt);

    // ---------------- input ----------------
    if (g.phase === 'menu') {
      for (const c of st.clicks) {
        if (inRect(menuPlay, c.x, c.y)) {
          if (!store.get<boolean>('battleship:seenHelp', false)) {
            g.helpReturn = 'place';
            g.phase = 'help';
            store.set('battleship:seenHelp', true);
          } else startPlace();
        } else if (inRect(menuHelp, c.x, c.y)) {
          g.helpReturn = 'menu';
          g.phase = 'help';
        } else {
          for (const b of aiBtns) {
            if (inRect(b.r, c.x, c.y)) {
              g.aiLevel = b.id;
              store.set('battleship:ai', b.id);
              play(() => sfx.tone(520, 0.07, 'triangle', 0.12));
            }
          }
          for (const b of toggleBtns) {
            if (inRect(b.r, c.x, c.y)) {
              settings[b.key] = !settings[b.key];
              saveSettings();
              if (b.key === 'sound' && settings.sound) { sfx.unlock(); sfx.tone(600, 0.07, 'triangle', 0.13); }
              if (b.key === 'haptic' && settings.haptic) haptic(16);
            }
          }
        }
      }
      if (st.pressed.has('Enter')) {
        if (!store.get<boolean>('battleship:seenHelp', false)) {
          g.helpReturn = 'place';
          g.phase = 'help';
          store.set('battleship:seenHelp', true);
        } else startPlace();
      }
    } else if (g.phase === 'help') {
      for (const c of st.clicks) {
        if (inRect(helpBack, c.x, c.y)) {
          if (g.helpReturn === 'place') startPlace(); else g.phase = 'menu';
        }
      }
      if (st.pressed.has('Enter') || st.pressed.has('Escape')) {
        if (g.helpReturn === 'place') startPlace(); else g.phase = 'menu';
      }
    } else if (g.phase === 'place') {
      const s = g.s;
      const curLen = SHIPS[Math.min(g.shipIdx, SHIPS.length - 1)];
      if (st.pressed.has('r') || st.pressed.has('R')) {
        g.horiz = !g.horiz;
        play(() => sfx.tone(420, 0.06, 'triangle', 0.1));
      }
      if (st.pressed.has('Escape')) { g.phase = 'menu'; }
      for (const c of st.clicks) {
        if (inRect(placeRotate, c.x, c.y)) {
          g.horiz = !g.horiz;
          play(() => sfx.tone(420, 0.06, 'triangle', 0.1));
        } else if (inRect(placeRandom, c.x, c.y)) {
          // Place the remaining ships randomly
          let guard = 0;
          while (g.shipIdx < SHIPS.length && guard++ < 400) {
            const len = SHIPS[g.shipIdx];
            const rx = Math.floor(Math.random() * SIZE);
            const ry = Math.floor(Math.random() * SIZE);
            if (tryPlaceShip(s.player, rx, ry, len, Math.random() < 0.5)) g.shipIdx++;
          }
          if (g.shipIdx >= SHIPS.length) { buzz(12); beginPlay(); }
        } else if (inRect(placeStart, c.x, c.y) && g.shipIdx >= SHIPS.length) {
          beginPlay();
        } else {
          const cell = cellAt(c.x, c.y, OX1, OY);
          if (cell && g.shipIdx < SHIPS.length) {
            if (tryPlaceShip(s.player, cell.x, cell.y, curLen, g.horiz)) {
              g.shipIdx++;
              buzz(10);
              play(() => sfx.tone(520 + g.shipIdx * 40, 0.08, 'triangle', 0.12));
              if (g.shipIdx >= SHIPS.length) beginPlay();
              else toast(`Place ship of length ${SHIPS[g.shipIdx]} cells · R to rotate`, 1.6);
            } else {
              play(() => sfx.tone(160, 0.1, 'square', 0.1));
              toast('Doesn’t fit here!', 1.2);
            }
          }
        }
      }
    } else if (g.phase === 'play') {
      const s = g.s;
      if (st.pressed.has('Escape')) { g.phase = 'menu'; }
      // AI turn
      if (s.turn === 1 && !s.over) {
        g.aiTimer -= dt;
        if (g.aiTimer <= 0) {
          g.aiTimer = g.aiLevel === 'hard' ? 0.65 : 0.8;
          shootAI();
        }
      } else if (s.turn === 0 && !s.over) {
        for (const c of st.clicks) {
          const cell = cellAt(c.x, c.y, OX2, OY);
          if (cell) shootPlayer(cell);
        }
      }
    } else if (g.phase === 'over') {
      for (const c of st.clicks) {
        if (inRect(overAgain, c.x, c.y)) startPlace();
        else if (inRect(overPlace, c.x, c.y)) startPlace();
        else if (inRect(overMenu, c.x, c.y)) g.phase = 'menu';
      }
      if (st.pressed.has('Enter')) startPlace();
      else if (st.pressed.has('Escape')) g.phase = 'menu';
    }

    // hover on boards
    const ptr = st.ptr;
    if (g.phase === 'place') {
      const c1 = cellAt(ptr.x, ptr.y, OX1, OY);
      g.hover = c1 ? { x: c1.x, y: c1.y, board: 0 } : { x: -1, y: -1, board: -1 };
    } else if (g.phase === 'play' && g.s.turn === 0) {
      const c2 = cellAt(ptr.x, ptr.y, OX2, OY);
      g.hover = c2 ? { x: c2.x, y: c2.y, board: 1 } : { x: -1, y: -1, board: -1 };
    } else g.hover = { x: -1, y: -1, board: -1 };

    // ---------------- draw ----------------
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * g.shake, (Math.random() - 0.5) * 14 * g.shake);

    // sea background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071a33');
    bg.addColorStop(0.5, '#0b2b4f');
    bg.addColorStop(1, '#071a33');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // waves
    ctx.strokeStyle = 'rgba(120,190,255,.10)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 6; row++) {
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 40) {
        const y = 70 + row * 120 + Math.sin(x * 0.012 + t * 0.9 + row) * 8;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    if (g.phase === 'menu') {
      drawMenu(t);
    } else if (g.phase === 'help') {
      drawHelp();
    } else {
      drawBoard(ctx, g.s.player, OX1, OY, true, t, g.phase === 'place' ? g.hover : undefined, g.phase === 'place' ? { len: SHIPS[Math.min(g.shipIdx, SHIPS.length - 1)], horiz: g.horiz } : undefined);
      drawBoard(ctx, g.s.enemy, OX2, OY, g.phase === 'play' || g.phase === 'over', t, g.phase === 'play' ? g.hover : undefined);
      // labels + coords
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '800 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(g.phase === 'place' ? 'Your board — tap to place ships' : 'Your board', OX1 + BOARD_PX / 2, OY - 26);
      ctx.fillText(g.phase === 'place' ? 'Enemy board (hidden)' : 'Enemy board — tap to fire', OX2 + BOARD_PX / 2, OY - 26);
      ctx.font = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(190,210,255,.65)';
      for (let i = 0; i < SIZE; i++) {
        ctx.fillText(String.fromCharCode(65 + i), OX1 + i * (CELL + GAP) + CELL / 2, OY - 10);
        ctx.fillText(String.fromCharCode(65 + i), OX2 + i * (CELL + GAP) + CELL / 2, OY - 10);
        ctx.fillText(String(i + 1), OX1 - 16, OY + i * (CELL + GAP) + CELL / 2 + 4);
        ctx.fillText(String(i + 1), OX2 - 16, OY + i * (CELL + GAP) + CELL / 2 + 4);
      }
      const last = g.lastShot;
      if (last) {
        const cx = (last.own ? OX1 : OX2) + last.x * (CELL + GAP) + CELL / 2;
        const cy = OY + last.y * (CELL + GAP) + CELL / 2;
        ctx.strokeStyle = last.hit ? 'rgba(255,120,80,.95)' : 'rgba(125,227,255,.9)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, CELL * 0.62 + Math.sin(t * 6) * 2, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // top HUD
      if (g.phase === 'play' || g.phase === 'over') {
        const turnTxt = g.s.turn === 0 ? '🎯 Your turn — fire at the right board' : '🤖 The AI is firing...';
        glass(ctx, W / 2 - 230, 22, 460, 50, 16);
        ctx.textAlign = 'center';
        ctx.font = '900 21px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = g.s.turn === 0 ? '#7dffb2' : '#ff9a9a';
        ctx.fillText(g.phase === 'over' ? (g.s.winner === 1 ? '🏆 YOU WIN!' : '💥 YOU LOSE!') : turnTxt, W / 2, 55);
        ctx.fillStyle = '#cfe4ff';
        ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`🏆 ${g.best}`, W - 150, 40);
        ctx.fillText(`🚢 Enemy left ${shipsLeft(g.s.enemy)} · You have ${shipsLeft(g.s.player)}`, W - 150, 62);
        ctx.textAlign = 'left';
        ctx.fillText(`AI: ${g.aiLevel === 'easy' ? 'Easy' : g.aiLevel === 'hard' ? 'Hard' : 'Normal'}`, 24, 40);
        ctx.fillText(`Shots: ${g.s.playerShots} · Taken: ${g.s.enemyShots}`, 24, 62);
      }

      if (g.phase === 'place') drawPlaceHud();
      if (g.phase === 'play' || g.phase === 'place') {
        // message toast
        if (g.msgT > 0) {
          ctx.save();
          ctx.globalAlpha = clamp(g.msgT / 0.4, 0, 1);
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(4,8,20,.78)';
          rr(ctx, W / 2 - 250, 94, 500, 40, 20);
          ctx.fill();
          ctx.fillStyle = '#ffe27a';
          ctx.font = '800 18px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(g.msg, W / 2, 121);
          ctx.restore();
        }
      }
      if (g.phase === 'over') drawOver(t);
    }

    parts.draw(ctx, true);
    for (const f of g.floats) {
      ctx.save();
      ctx.globalAlpha = clamp(f.t / 0.4, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = '900 24px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.lineWidth = 5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
    if (g.flash > 0) {
      ctx.fillStyle = `rgba(255,220,180,${g.flash * 0.5})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    vignette(ctx, W, H, 0.3);
    st.endFrame();
  });

  function drawBoard(
    c: CanvasRenderingContext2D, b: Board, ox: number, oy: number, showShips: boolean, t: number,
    hover?: { x: number; y: number; board: number },
    preview?: { len: number; horiz: boolean },
  ) {
    // frame
    c.fillStyle = 'rgba(8,24,48,.92)';
    rr(c, ox - 10, oy - 10, BOARD_PX + 20, BOARD_PX + 20, 14);
    c.fill();
    c.strokeStyle = 'rgba(125,200,255,.3)';
    c.lineWidth = 2;
    c.stroke();

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const cx = ox + x * (CELL + GAP);
        const cy = oy + y * (CELL + GAP);
        const isShip = b.grid[y][x] > 0;
        const shot = b.shots[y][x];
        const hit = b.hits[y][x];
        const sunkHere = hit && isShip && b.ships[b.grid[y][x] - 1] && allHit(b, b.ships[b.grid[y][x] - 1]);
        // water cell
        const wave = Math.sin(t * 1.4 + x * 0.6 + y * 0.9) * 0.03;
        c.fillStyle = `rgba(${26 + wave * 120},${70 + wave * 160},${120 + wave * 200},.62)`;
        rr(c, cx, cy, CELL, CELL, 8);
        c.fill();
        c.strokeStyle = 'rgba(120,190,255,.22)';
        c.lineWidth = 1.2;
        c.stroke();
        // ship
        if (showShips && isShip) {
          const id = b.grid[y][x];
          const hue = 190 + ((id * 47) % 60);
          c.fillStyle = sunkHere ? 'rgba(90,90,110,.75)' : `hsla(${hue},70%,62%,.78)`;
          rr(c, cx + 4, cy + 4, CELL - 8, CELL - 8, 7);
          c.fill();
          c.strokeStyle = sunkHere ? 'rgba(255,120,120,.5)' : 'rgba(220,245,255,.55)';
          c.lineWidth = 1.5;
          c.stroke();
          if (!sunkHere) {
            c.fillStyle = 'rgba(255,255,255,.35)';
            rr(c, cx + 8, cy + 8, CELL - 16, 5, 3);
            c.fill();
          }
        }
        if (shot) {
          if (hit) {
            const g2 = c.createRadialGradient(cx + CELL / 2, cy + CELL / 2, 2, cx + CELL / 2, cy + CELL / 2, CELL * 0.55);
            g2.addColorStop(0, '#fff3b0');
            g2.addColorStop(0.45, '#ff8a3d');
            g2.addColorStop(1, 'rgba(255,60,60,0)');
            c.fillStyle = g2;
            rr(c, cx, cy, CELL, CELL, 8);
            c.fill();
            c.fillStyle = '#fff';
            c.beginPath();
            c.arc(cx + CELL / 2, cy + CELL / 2, 6, 0, TAU);
            c.fill();
            if (sunkHere) {
              c.strokeStyle = 'rgba(255,90,90,.9)';
              c.lineWidth = 3;
              c.beginPath();
              c.moveTo(cx + 10, cy + 10); c.lineTo(cx + CELL - 10, cy + CELL - 10);
              c.moveTo(cx + CELL - 10, cy + 10); c.lineTo(cx + 10, cy + CELL - 10);
              c.stroke();
            }
          } else {
            c.fillStyle = 'rgba(190,235,255,.85)';
            c.beginPath();
            c.arc(cx + CELL / 2, cy + CELL / 2, 5, 0, TAU);
            c.fill();
            c.strokeStyle = 'rgba(190,235,255,.4)';
            c.lineWidth = 1.5;
            c.beginPath();
            c.arc(cx + CELL / 2, cy + CELL / 2, 11, 0, TAU);
            c.stroke();
          }
        }
      }
    }
    // hover highlight
    if (hover && hover.x >= 0 && hover.y >= 0) {
      const outline = (cells: { x: number; y: number }[], ok: boolean) => {
        for (const cell of cells) {
          if (cell.x < 0 || cell.y < 0 || cell.x >= SIZE || cell.y >= SIZE) continue;
          const hx = ox + cell.x * (CELL + GAP);
          const hy = oy + cell.y * (CELL + GAP);
          c.fillStyle = ok ? 'rgba(125,255,178,.28)' : 'rgba(255,110,110,.3)';
          rr(c, hx, hy, CELL, CELL, 8);
          c.fill();
          c.strokeStyle = ok ? 'rgba(125,255,178,.95)' : 'rgba(255,110,110,.95)';
          c.lineWidth = 2.5;
          c.stroke();
        }
      };
      if (hover.board === 1) {
        const hx = ox + hover.x * (CELL + GAP);
        const hy = oy + hover.y * (CELL + GAP);
        if (!b.shots[hover.y][hover.x]) {
          c.strokeStyle = 'rgba(255,224,130,.95)';
          c.lineWidth = 3;
          rr(c, hx, hy, CELL, CELL, 8);
          c.stroke();
        }
      } else if (hover.board === 0) {
        const cells: { x: number; y: number }[] = [];
        const len = preview?.len ?? 1;
        for (let i = 0; i < len; i++) cells.push({ x: hover.x + (preview?.horiz ?? true ? i : 0), y: hover.y + (preview?.horiz ?? true ? 0 : i) });
        const ok = cells.every((cell) => cell.x >= 0 && cell.y >= 0 && cell.x < SIZE && cell.y < SIZE && b.grid[cell.y][cell.x] === 0);
        outline(cells, ok);
      }
    }
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,20,.62)';
    ctx.fillRect(0, 0, W, H);
    // mini ships demo
    for (let i = 0; i < 4; i++) {
      const y = 470 + Math.sin(t * 1.6 + i) * 5;
      ctx.fillStyle = `hsla(${190 + i * 30},70%,62%,.7)`;
      rr(ctx, 150 + i * 240, y, 90 + i * 12, 20, 9);
      ctx.fill();
    }
    glowText(ctx, 'BATTLESHIP', W / 2, 150, { size: 72, color: '#ffe27a' });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '600 20px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Place your 5 ships, then fire at the right board to sink the AI fleet first.', W / 2, 212);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 19px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`🏆 Best: ${g.best}`, W / 2, 252);
    ctx.fillStyle = '#b9c8ff';
    ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('AI level:', W / 2, 304);
    for (const b of aiBtns) drawButton(ctx, b.r, b.label + (g.aiLevel === b.id ? ' ✓' : ''), { active: g.aiLevel === b.id, size: 19 });
    drawButton(ctx, menuPlay, '▶ Play now', { active: true });
    drawButton(ctx, menuHelp, '❓ Help & Settings', {});
    for (const b of toggleBtns) {
      drawButton(ctx, b.r, `${b.label}: ${settings[b.key] ? 'On' : 'Off'}`, { color: settings[b.key] ? ['#1f6e58', '#155244'] : ['#3a2430', '#5a2a3a'], size: 17 });
    }
    ctx.fillStyle = 'rgba(200,215,255,.7)';
    ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('A hit gives another shot · R rotates ships while placing · Esc for menu · M mute', W / 2, 700);
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(4,8,20,.76)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, 'HELP', W / 2, 92, { size: 46, color: '#ffe27a' });
    const lines = [
      '1. Placement: tap the left board to place 5 ships (lengths 5, 4, 3, 3, 2). Press R or Rotate to switch vertical/horizontal.',
      '2. Tap “Random” to auto-place the remaining ships; tap “Start” when all 5 ships are placed.',
      '3. Firing: tap a cell on the right board. Blue dot = miss, red cell = hit, X = sunk ship.',
      '4. A hit gives another shot; a miss passes the turn. The AI also shoots again after a hit.',
      '5. Win by sinking all 5 enemy ships. Pick Easy / Normal / Hard in the menu to change AI smartness.',
      '6. Keys: R rotate ship · Enter start / play again · Esc main menu · M mute.',
    ];
    ctx.textAlign = 'left';
    ctx.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif';
    lines.forEach((ln, i) => {
      ctx.fillStyle = '#dbe6ff';
      ctx.fillText(ln, 96, 170 + i * 46);
    });
    drawButton(ctx, helpBack, g.helpReturn === 'place' ? '▶ Start placing ships' : '← Back to menu', { active: true });
  }

  function drawPlaceHud() {
    const idx = Math.min(g.shipIdx, SHIPS.length - 1);
    glass(ctx, 24, 22, 330, 74, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 20px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Place ship ${Math.min(g.shipIdx + 1, SHIPS.length)}/${SHIPS.length}: length ${SHIPS[idx]} cells`, 40, 52);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Shape: ${g.horiz ? 'Horizontal ➡' : 'Vertical ⬇'} · left ${SHIPS.length - g.shipIdx} ships`, 40, 78);
    // ship status row top-right
    ctx.textAlign = 'right';
    ctx.font = '800 16px "Be Vietnam Pro", system-ui, sans-serif';
    let x = W - 120;
    for (let i = 0; i < SHIPS.length; i++) {
      const placed = i < g.shipIdx;
      const cur = i === g.shipIdx;
      ctx.fillStyle = placed ? '#7dffb2' : cur ? '#ffe27a' : 'rgba(200,215,255,.4)';
      ctx.fillText(`${SHIPS[i]}${placed ? '✓' : cur ? '◀' : ''}`, x, 46);
      x -= 58;
    }
    ctx.fillStyle = 'rgba(200,215,255,.65)';
    ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('R: rotate · tap a cell to place', W - 120, 72);

    drawButton(ctx, placeRotate, '⟳ Xoay (R)', { size: 17 });
    drawButton(ctx, placeRandom, '🎲 Random', { size: 17 });
    drawButton(ctx, placeStart, g.shipIdx >= SHIPS.length ? '⚔ Start' : `Left: ${SHIPS.length - g.shipIdx} ships`, { active: g.shipIdx >= SHIPS.length, size: 17, disabled: g.shipIdx < SHIPS.length });
  }

  function drawOver(t: number) {
    const win = g.s.winner === 1;
    ctx.fillStyle = 'rgba(4,8,20,.7)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, win ? 'VICTORY!' : 'DEFEAT!', W / 2, 190, { size: 62, color: win ? '#7dffb2' : '#ff9a9a' });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8ecff';
    ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Score: ${g.score}${g.newBest ? ' 🏆 NEW RECORD!' : ''}`, W / 2, 264);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`You fired ${g.s.playerShots} shots · AI fired ${g.s.enemyShots} shots · AI ${g.aiLevel === 'easy' ? 'Easy' : g.aiLevel === 'hard' ? 'Hard' : 'Normal'}`, W / 2, 312);
    ctx.fillText(win ? `Left: ${shipsLeft(g.s.player)} ships still afloat — try Hard or play faster!` : 'Try a different ship layout or lower the difficulty to win!', W / 2, 346);
    const finalTxt = win ? '🏆 Enemy fleet destroyed!' : '💥 Your fleet has sunk...';
    ctx.fillStyle = win ? '#ffe27a' : '#ffb3b3';
    ctx.font = '800 21px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(finalTxt, W / 2, 404);
    drawButton(ctx, overAgain, '↻ Play again', {});
    drawButton(ctx, overPlace, '⛵ Place ships again', { active: true });
    drawButton(ctx, overMenu, '← Menu', {});
    if (win && Math.random() < 0.06) parts.burst(200 + Math.random() * 880, 120 + Math.random() * 180, 8, { colors: ['#ffd166', '#7dffb2', '#7de3ff', '#fff'], speed: 200, size: 3, life: 0.7, grav: 150 });
  }

  return () => { stop(); st.destroy(); };
}
