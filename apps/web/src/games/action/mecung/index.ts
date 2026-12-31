// Classic Maze — eat all the dots, avoid 4 ghosts, eat energy pellets to hunt backwards.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect,
  markPlayed, recordScore, drawPauseOverlay, TAU,
} from '../../../engine/core';
import {
  COLS, ROWS, DIRS, newMecung, stepMecung, setDir, pacSpeed, ghostSpeed, POWER_TIME, MAZE,
  type MecungState, type Ghost, type Dir,
} from './logic';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';

const W = 1280, H = 720;
const TILE = 30;
const MX = (W - COLS * TILE) / 2;
const MY = (H - ROWS * TILE) / 2;
const px = (tx: number) => MX + tx * TILE + TILE / 2;
const py = (ty: number) => MY + ty * TILE + TILE / 2;
const DIR_ANG: Record<Dir, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const GHOST_NAMES: Record<string, string> = { blinky: 'Red', pinky: 'Pink', inky: 'Xanh', clyde: 'Cam' };

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('mecung');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newMecung() as MecungState,
    best: store.get<number>('mecung:best', 0),
    newBest: false,
    shake: 0,
    overT: 0,
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 516, w: 340, h: 62 };
  const againBtn: Rect = { x: W / 2 - 170, y: 446, w: 340, h: 58 };
  const menuBtn2: Rect = { x: W / 2 - 170, y: 516, w: 340, h: 46 };

  function start() {
    g.s = newMecung((Date.now() & 0xffff) + 7);
    g.phase = 'play';
    g.newBest = false;
    g.shake = 0;
    g.overT = 0;
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14, 760);
  }

  function finish() {
    g.phase = 'over';
    g.overT = 0;
    g.shake = 12;
    const sc = g.s.score;
    if (sc > g.best) {
      g.best = sc;
      store.set('mecung:best', g.best);
      g.newBest = true;
    }
    recordScore('mecung', sc);
    sfx.noise(0.25, 0.24, 300, 0.8);
    sfx.tone(300, 0.36, 'sawtooth', 0.14, 80);
  }

  const stop = runLoop((dt, t) => {
    // ---------- input ----------
    const dirFromKeys = (): Dir | null => {
      if (st.pressed.has('ArrowUp') || st.pressed.has('w')) return 'up';
      if (st.pressed.has('ArrowDown') || st.pressed.has('s')) return 'down';
      if (st.pressed.has('ArrowLeft') || st.pressed.has('a')) return 'left';
      if (st.pressed.has('ArrowRight') || st.pressed.has('d')) return 'right';
      return null;
    };
    if (g.phase === 'play') {
      if (st.pressed.has('p')) g.phase = 'pause';
      else {
        const d = dirFromKeys();
        if (d) setDir(g.s, d);
        if (st.pressed.has('Escape')) g.phase = 'menu';
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'over') {
      if (g.overT > 0.45 && (st.pressed.has(' ') || st.pressed.has('Enter') || st.pressed.has('r'))) start();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }
    for (const c of st.clicks) {
      if (g.phase === 'menu' && inRect(startBtn, c.x, c.y)) start();
      else if (g.phase === 'over' && g.overT > 0.45) {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn2, c.x, c.y)) g.phase = 'menu';
      }
    }

    // ---------- update ----------
    g.shake = Math.max(0, g.shake - dt * 36);
    if (g.phase === 'play') {
      const ev = stepMecung(g.s, dt);
      if (ev.ate === 'dot') sfx.tone(560, 0.04, 'square', 0.045, 680);
      else if (ev.ate === 'power') sfx.tone(340, 0.22, 'triangle', 0.14, 760);
      if (ev.ghost === 'eaten') sfx.tone(880, 0.12, 'triangle', 0.16, 1400);
      else if (ev.ghost === 'died') {
        g.shake = 10;
        sfx.noise(0.2, 0.22, 320, 0.8);
        sfx.tone(260, 0.3, 'sawtooth', 0.12, 90);
      }
      if (ev.clear) {
        sfx.tone(660, 0.12, 'triangle', 0.14);
        sfx.tone(880, 0.14, 'triangle', 0.14, 990, 0.1);
      }
      if (g.s.state === 'over' && g.phase === 'play') finish();
    } else if (g.phase === 'over') {
      g.overT += dt;
    }

    // ---------- render ----------
    const s = g.s;
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);

    // background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070a1e');
    bg.addColorStop(0.55, '#0b1030');
    bg.addColorStop(1, '#050714');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    const halo = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 620);
    halo.addColorStop(0, 'rgba(60,90,255,.22)');
    halo.addColorStop(0.55, 'rgba(30,40,140,.1)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(110,140,255,.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    drawMaze(s, t);
    if (g.phase !== 'menu') drawSidePanels(s, t);
    motes(ctx, W, H, t, { colors: ['#9fb4ff', '#ffe9a8'], n: 14, seed: 11, rise: 7, area: [340, 10, 600, 700] });

    // ---------- HUD by level ----------
    if (g.phase === 'menu') drawMenu(t);
    else {
      if (s.state === 'dead') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        glowText(ctx, '💔 LOST 1 LIFE!', W / 2, MY + 10 * TILE, { size: 40, color: '#ff8a9b', glow: '#ff3b5c', blur: 20 });
        ctx.restore();
      }
      if (s.state === 'clear') {
        ctx.save();
        ctx.fillStyle = 'rgba(4,8,24,.5)';
        ctx.fillRect(MX - 10, MY - 10, COLS * TILE + 20, ROWS * TILE + 20);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        glowText(ctx, `✨ LEVEL ${s.level} COMPLETE!`, W / 2, MY + 9 * TILE - 20, { size: 40, color: '#ffe27a', glow: '#ffb020', blur: 22 });
        ctx.fillStyle = '#cfe0ff';
        ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(`Bonus ${100 * s.level} points · Prepare stage ${s.level + 1}: ghosts speed up!`, W / 2, MY + 9 * TILE + 26);
        ctx.restore();
      }
      if (g.phase === 'over') drawOver(t);
    }
    if (g.phase === 'pause') drawPauseOverlay(ctx, W, H, 'Press P or Space to continue');
    vignette(ctx, W, H, 0.3);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    st.endFrame();
  });

  function drawMaze(s: MecungState, t: number) {
    // wall
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (MAZE[y][x] !== '#') continue;
        const wx = MX + x * TILE;
        const wy = MY + y * TILE;
        const wg = ctx.createLinearGradient(0, wy, 0, wy + TILE);
        wg.addColorStop(0, '#2c4bd6');
        wg.addColorStop(0.55, '#1d339c');
        wg.addColorStop(1, '#101d64');
        ctx.fillStyle = wg;
        rr(ctx, wx + 1.5, wy + 1.5, TILE - 3, TILE - 3, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(130,165,255,.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        rr(ctx, wx + 5, wy + 4.5, TILE - 10, 4, 2);
        ctx.fill();
      }
    }
    // dot
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const c = s.grid[y][x];
        if (c === '.') {
          ctx.fillStyle = '#ffe9b8';
          ctx.beginPath();
          ctx.arc(px(x), py(y), 3, 0, TAU);
          ctx.fill();
        } else if (c === 'o') {
          const pulse = 1 + Math.sin(t * 6 + x * 0.7) * 0.18;
          const r = 7 * pulse;
          const pg = ctx.createRadialGradient(px(x) - 2, py(y) - 2, 1, px(x), py(y), r + 4);
          pg.addColorStop(0, '#fffbe0');
          pg.addColorStop(0.5, '#ffd166');
          pg.addColorStop(1, 'rgba(255,170,40,0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(px(x), py(y), r + 4, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fff3c4';
          ctx.beginPath();
          ctx.arc(px(x), py(y), r * 0.62, 0, TAU);
          ctx.fill();
        }
      }
    }
    // player
    const pac = s.pac;
    const cx = px(pac.x);
    const cy = py(pac.y);
    const mouth = s.state === 'play' ? Math.abs(Math.sin(t * 11)) * 0.32 : 0.26;
    const ang = DIR_ANG[pac.dir];
    const pr = TILE * 0.46;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const mazeSpec = ANIME_PRESETS.find((pp) => pp.id === 'gta-civilian')!;
    drawAnimeChar(ctx, mazeSpec, 0, 0, TILE * 0.9, { pose: 'idle', facing: 'right', t, cache: false });
    ctx.restore();

    // ghost
    for (const gh of s.ghosts) {
      const dx = px(gh.x) - cx;
      const dy = py(gh.y) - cy;
      if (g.phase !== 'menu' && dx * dx + dy * dy < 0.35 * 0.35) continue;/// dying: hiding in the same place
      drawGhost(gh, t, s);
    }

    // floating point
    for (const p of s.popups) {
      const a = clamp(p.t * 2, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffe27a';
      ctx.shadowColor = 'rgba(0,0,0,.7)';
      ctx.shadowBlur = 6;
      ctx.fillText(p.text, px(p.x), py(p.y) - (1.1 - p.t) * 22);
      ctx.restore();
    }
  }

  function drawGhost(gh: Ghost, t: number, s: MecungState) {
    const gx = px(gh.x);
    const gy = py(gh.y);
    const r = TILE * 0.46;
    const scared = gh.mode === 'frightened';
    const flashing = scared && s.powerT < 2 && Math.floor(t * 8) % 2 === 0;
    const eyesOnly = gh.mode === 'eaten';
    const dir = DIRS[gh.dir];
    ctx.save();
    if (!eyesOnly) {
      const col = scared ? (flashing ? '#f4f7ff' : '#2446ff') : gh.color;
      ctx.shadowColor = scared ? 'rgba(70,110,255,.8)' : 'rgba(0,0,0,.55)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(gx, gy - r * 0.12, r, Math.PI, 0);
      ctx.lineTo(gx + r, gy + r * 0.72);
      // wavy legs
      const waves = 3;
      const ww = (2 * r) / waves;
      const off = Math.sin(t * 9 + gx) * 1.6;
      for (let i = 0; i < waves; i++) {
        const x0 = gx + r - i * ww;
        const xm = x0 - ww / 2;
        const x1 = x0 - ww;
        ctx.quadraticCurveTo(xm, gy + r * 0.72 + (i % 2 === 0 ? 1 : -1) * (r * 0.32) + off, x1, gy + r * 0.72);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      // Shiny light on head
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      ctx.beginPath();
      ctx.ellipse(gx - r * 0.3, gy - r * 0.6, r * 0.4, r * 0.22, -0.5, 0, TAU);
      ctx.fill();
    }
    if (scared) {
      // Scared eyes + serrated mouth
      ctx.fillStyle = flashing ? '#1c2a9a' : '#ffffff';
      for (const ex of [-r * 0.36, r * 0.36]) {
        ctx.beginPath();
        ctx.arc(gx + ex, gy - r * 0.18, r * 0.2, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = flashing ? '#1c2a9a' : '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const mw = r * 0.8;
      const my = gy + r * 0.34;
      ctx.moveTo(gx - mw, my);
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(gx - mw + (mw * 2 * (i + 0.5)) / 4, my + (i % 2 === 0 ? 4 : -4));
      }
      ctx.lineTo(gx + mw, my);
      ctx.stroke();
    } else {
      // eye
      for (const ex of [-r * 0.36, r * 0.36]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(gx + ex, gy - r * 0.18, r * 0.26, r * 0.3, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#1b2bb0';
        ctx.beginPath();
        ctx.arc(gx + ex + dir[0] * r * 0.12, gy - r * 0.18 + dir[1] * r * 0.14, r * 0.14, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSidePanels(s: MecungState, t: number) {
    const font = `'Be Vietnam Pro', system-ui, sans-serif`;
    // left panel
    glass(ctx, 22, 44, 304, 128, 18, { top: 'rgba(26,40,104,.86)', fill: 'rgba(10,16,44,.82)', bottom: 'rgba(6,10,28,.9)', border: 'rgba(130,160,255,.4)', shadow: 18 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#cfe0ff';
    ctx.font = `700 15px ${font}`;
    ctx.fillText('👻 CLASSIC MAZE', 40, 74);
    ctx.fillStyle = '#ffe27a';
    ctx.font = `900 44px ${font}`;
    ctx.fillText(String(s.score), 40, 122);
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `600 13px ${font}`;
    ctx.fillText(`🏆 Best: ${Math.max(g.best, s.score)}`, 40, 150);

    glass(ctx, 22, 186, 304, 100, 18, { top: 'rgba(26,40,104,.86)', fill: 'rgba(10,16,44,.82)', bottom: 'rgba(6,10,28,.9)', border: 'rgba(130,160,255,.4)', shadow: 18 });
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `700 13px ${font}`;
    ctx.fillText('LIVES', 40, 214);
    ctx.font = `22px system-ui, sans-serif`;
    const lives = Math.max(0, s.lives);
    ctx.fillText('💛'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives)), 40, 246);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = `800 20px ${font}`;
    ctx.fillText(`Level ${s.level}`, 308, 246);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `600 12px ${font}`;
    ctx.fillText(`Left: ${s.dotsLeft} dots · Speed ${(pacSpeed(s.level) / 6.2).toFixed(2)}×`, 40, 272);

    glass(ctx, 22, 300, 304, 86, 18, {
      top: s.powerT > 0 ? 'rgba(90,70,20,.9)' : 'rgba(26,40,104,.86)',
      fill: 'rgba(10,16,44,.82)', bottom: 'rgba(6,10,28,.9)',
      border: s.powerT > 0 ? 'rgba(255,210,100,.7)' : 'rgba(130,160,255,.4)', shadow: 18,
    });
    ctx.fillStyle = s.powerT > 0 ? '#ffe27a' : '#9fb4e8';
    ctx.font = `700 13px ${font}`;
    ctx.fillText(s.powerT > 0 ? '⚡ GHOST HUNT!' : 'POWER PELLET', 40, 330);
    const barW = 268;
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    rr(ctx, 40, 342, barW, 12, 6);
    ctx.fill();
    const frac = s.powerT > 0 ? clamp(s.powerT / POWER_TIME, 0, 1) : 0;
    if (frac > 0) {
      const bg2 = ctx.createLinearGradient(40, 0, 40 + barW, 0);
      bg2.addColorStop(0, '#ffd166');
      bg2.addColorStop(1, '#ff8a3d');
      ctx.fillStyle = bg2;
      rr(ctx, 40, 342, Math.max(8, barW * frac), 12, 6);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(160,185,255,.55)';
      ctx.font = `500 12px ${font}`;
      ctx.fillText('Eat a big golden pellet to scare ghosts for 7 seconds', 40, 366);
    }
    if (frac > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = `700 12px ${font}`;
      ctx.fillText(`${s.powerT.toFixed(1)}s · combo +${200 * Math.pow(2, Math.min(3, s.combo))}`, 40, 370);
    }

    // right panel
    glass(ctx, 954, 44, 304, 250, 18, { top: 'rgba(26,40,104,.86)', fill: 'rgba(10,16,44,.82)', bottom: 'rgba(6,10,28,.9)', border: 'rgba(130,160,255,.4)', shadow: 18 });
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `700 13px ${font}`;
    ctx.fillText('GHOSTS', 972, 74);
    s.ghosts.forEach((gh, i) => {
      const y = 102 + i * 42;
      const scared = gh.mode === 'frightened';
      ctx.fillStyle = gh.mode === 'eaten' ? 'rgba(160,180,255,.35)' : scared ? '#4a6bff' : gh.color;
      ctx.beginPath();
      ctx.arc(984, y, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = scared ? '#9fc0ff' : '#e8eeff';
      ctx.font = `700 15px ${font}`;
      ctx.fillText(GHOST_NAMES[gh.name] ?? gh.name, 1004, y + 5);
      ctx.textAlign = 'right';
      ctx.fillStyle = gh.mode === 'eaten' ? '#8ea2d8' : scared ? '#9fc0ff' : gh.mode === 'chase' ? '#ff9aa8' : '#a8c0ff';
      ctx.font = `600 12px ${font}`;
      const modeTxt = gh.mode === 'eaten' ? 'heading home' : scared ? 'frightened' : gh.mode === 'chase' ? 'chasing' : 'patrolling';
      ctx.fillText(modeTxt, 1240, y + 5);
      ctx.fillStyle = `rgba(160,185,255,.5)`;
      ctx.font = `500 11px ${font}`;
      ctx.fillText(`${ghostSpeed(s, gh).toFixed(1)} tiles/s`, 1240, y + 20);
      ctx.textAlign = 'left';
    });

    glass(ctx, 954, 308, 304, 170, 18, { top: 'rgba(26,40,104,.86)', fill: 'rgba(10,16,44,.82)', bottom: 'rgba(6,10,28,.9)', border: 'rgba(130,160,255,.4)', shadow: 18 });
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `700 13px ${font}`;
    ctx.fillText('CONTROLS', 972, 338);
    const keys: [string, string][] = [['⬅⬆⬇➡ / WASD', 'Move'], ['🍒 Small dot', '+10 points'], ['⚡ Golden pellet', '+50, hunt ghosts for 7 seconds'], ['P / Esc', 'Pause / main menu']];
    keys.forEach(([k, v], i) => {
      ctx.fillStyle = '#ffe27a';
      ctx.font = `700 13px ${font}`;
      ctx.fillText(k, 972, 364 + i * 26);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cfe0ff';
      ctx.font = `500 13px ${font}`;
      ctx.fillText(v, 1240, 364 + i * 26);
      ctx.textAlign = 'left';
    });
    void t;
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,24,.58)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 380, 62, 760, 592, 26, {
      top: 'rgba(30,44,118,.92)', fill: 'rgba(10,16,44,.9)', bottom: 'rgba(5,8,24,.96)',
      border: 'rgba(255,220,120,.6)', glow: 'rgba(255,200,90,.22)', sheen: t, shadow: 42,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.save();
    ctx.shadowColor = '#ffb020';
    ctx.shadowBlur = 24;
    const tg = ctx.createLinearGradient(0, 108, 0, 172);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#ffe58a');
    tg.addColorStop(1, '#ffc02e');
    ctx.fillStyle = tg;
    ctx.font = `900 52px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('👻 CLASSIC MAZE', W / 2, 156);
    ctx.restore();
    ctx.fillStyle = '#d6e4ff';
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Eat all the dots in the maze while 4 ghosts chase you!', W / 2, 202);
    ctx.fillStyle = '#a9c0e8';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Arrow keys or WASD. Eat a big golden pellet to scare ghosts and eat them back.', W / 2, 232);
    const tips: [string, string][] = [
      ['🍒', 'Small dot +10 points'],
      ['⚡', 'Big golden pellet +50, ghosts scared for 7 seconds'],
      ['👻', 'Eat scared ghosts: 200 → 400 → 800 → 1600'],
      ['🏆', `3 lives · ${MAZE.join('').split('').filter((c) => c === '.' || c === 'o').length - 5} dots · best saved`],
    ];
    tips.forEach(([ic, txt], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = W / 2 - 270 + col * 330;
      const y = 292 + row * 50;
      ctx.textAlign = 'left';
      ctx.font = `24px system-ui, sans-serif`;
      ctx.fillText(ic, x, y + 6);
      ctx.fillStyle = '#cfe0ff';
      ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(txt, x + 34, y);
    });
    // ghost row illustration
    const demo: Ghost[] = [
      { name: 'blinky', color: '#ff4d5e', x: 0, y: 0, dir: 'right', next: 'right', speed: 0, mode: 'chase', home: { x: 0, y: 0 }, corner: { x: 0, y: 0 } },
      { name: 'pinky', color: '#ff8ad8', x: 0, y: 0, dir: 'down', next: 'down', speed: 0, mode: 'chase', home: { x: 0, y: 0 }, corner: { x: 0, y: 0 } },
      { name: 'inky', color: '#4de2ff', x: 0, y: 0, dir: 'left', next: 'left', speed: 0, mode: 'chase', home: { x: 0, y: 0 }, corner: { x: 0, y: 0 } },
      { name: 'clyde', color: '#ffb24d', x: 0, y: 0, dir: 'up', next: 'up', speed: 0, mode: 'chase', home: { x: 0, y: 0 }, corner: { x: 0, y: 0 } },
    ];
    const demoState = { powerT: 0 } as MecungState;
    const oldPhase = g.phase;
    g.phase = 'menu';
    demo.forEach((gh, i) => {
      const gx = W / 2 - 150 + i * 100;
      const gy = 420;
      ctx.save();
      ctx.translate(gx - px(gh.x), gy - py(gh.y) - 30);
      drawGhost(gh, t + i * 0.3, demoState);
      ctx.restore();
    });
    g.phase = oldPhase;
    drawButton(ctx, startBtn, '▶  Play now', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 23, color: ['#c2691a', '#f59e0b'] });
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(g.best > 0 ? `Your best: ${g.best} points` : 'No record yet — set the first one!', W / 2, 606);
    ctx.fillStyle = 'rgba(200,215,255,.4)';
    ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / Enter to start', W / 2, 632);
  }

  function drawOver(t: number) {
    ctx.fillStyle = 'rgba(4,8,24,.6)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 330, 140, 660, 450, 26, {
      top: g.newBest ? 'rgba(84,62,24,.94)' : 'rgba(20,50,108,.94)', fill: 'rgba(10,18,40,.92)', bottom: 'rgba(6,10,24,.96)',
      border: g.newBest ? 'rgba(255,210,100,.75)' : 'rgba(130,190,255,.55)',
      glow: g.newBest ? 'rgba(255,200,90,.35)' : 'rgba(90,160,255,.25)', shadow: 36,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, g.newBest ? '🏆 NEW RECORD!' : '💀 OUT OF LIVES!', W / 2, 214, { size: 46, color: g.newBest ? '#ffd166' : '#fff', glow: g.newBest ? '#ffb020' : '#6a8cff', blur: 24 });
    ctx.fillStyle = '#fff';
    ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${g.s.score} points`, W / 2, 296);
    ctx.fillStyle = '#b9d0f2';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`To stage ${g.s.level} · eaten ${g.s.pelletsEaten} dots`, W / 2, 334);
    ctx.fillStyle = '#9fb4e8';
    ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? `Old record broken! New best: ${g.best} points` : `Your best: ${g.best} points`, W / 2, 364);
    if (g.overT > 0.45) {
      drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 21, color: ['#c2691a', '#f59e0b'] });
      drawButton(ctx, menuBtn2, '🏠  Main menu', { hover: inRect(menuBtn2, st.ptr.x, st.ptr.y), size: 17, color: ['#3a4a68', '#56688c'] });
    }
    void t;
  }

  return () => {
    stop();
    st.destroy();
  };
}
