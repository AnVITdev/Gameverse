import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, rr, drawButton, inRect, Rect,
  markPlayed, recordScore, drawPauseOverlay, TAU,
} from '../../../engine/core';
import {
  COLS, ROWS, TILE, ENEMIES, TOWERS, TOWER_ORDER, LEVELS, MAX_TOWER_LEVEL,
  pathCells, startLevel as startLevelState, canBuild, placeTower, towerAt, upgradeTower, sellTower,
  upgradeCost, sellValue, callNextWave, useAbility, stepTd, starsFor, levelScore,
  nextWaveSummary,
  type TdState, type Tower, type Enemy, type FxItem,
} from './logic';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';

const W = 1280, H = 720;
const MX = 10, MY = 62;
const GRIDW = COLS * TILE, GRIDH = ROWS * TILE;
const PX = (tx: number) => MX + tx * TILE + TILE / 2;
const PY = (ty: number) => MY + ty * TILE + TILE / 2;

const ENEMY_EMOJI: Record<string, string> = {
  linh: '👾', nhanh: '🏃', giap: '🛡️', hoi: '💚', bay: '🪽', boss1: '👹', boss2: '👿', boss3: '💀',
};
const BIOME_BG: Record<string, [string, string]> = {
  grass: ['#1a3a1f', '#0a1f10'],
  desert: ['#3a2a10', '#1f1506'],
  snow: ['#1a2a3a', '#0a1520'],
  volcano: ['#3a1010', '#1f0606'],
};

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('thapcanh');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);

  type Phase = 'menu' | 'play' | 'pause' | 'won' | 'lost';
  const g = {
    phase: 'menu' as Phase,
    s: null as TdState | null,
    levelIdx: 0,
    best: store.get<number>('thapcanh:best', 0),
    progress: store.get<{ unlocked: number; stars: number[] }>('thapcanh:progress', { unlocked: 1, stars: [] }),
    selectedKind: 'may' as keyof typeof TOWERS,
    selectedTower: null as Tower | null,
    speed: 1,
    shake: 0,
    wonT: 0,
    lostT: 0,
    newBest: false,
  };

  // normalize progress
  if (!g.progress.stars) g.progress.stars = [];
  while (g.progress.stars.length < LEVELS.length) g.progress.stars.push(0);

  // buttons
  const speedBtns: Rect[] = [1, 2, 3].map((n, i) => ({ x: 1024 + i * 58, y: 58, w: 58, h: 32 }));
  const pauseBtn: Rect = { x: 1213, y: 58, w: 59, h: 32 };
  const abilityBtns: Record<string, Rect> = {
    air: { x: 1024, y: 96, w: 122, h: 36 },
    freeze: { x: 1150, y: 96, w: 122, h: 36 },
  };
  const infoY = 138 + 5 * 68 + 4;
  const nextY = infoY + 124;
  const nextWaveBtn: Rect = { x: 1024, y: nextY + 58, w: 248, h: 40 };
  const upgradeBtn: Rect = { x: 1024, y: infoY + 74, w: 120, h: 38 };
  const sellBtn: Rect = { x: 1152, y: infoY + 74, w: 120, h: 38 };
  const towerCards: Rect[] = TOWER_ORDER.map((_, i) => ({ x: 1024, y: 138 + i * 68, w: 248, h: 62 }));
  const menuBtn: Rect = { x: W / 2 - 120, y: H - 90, w: 240, h: 50 };
  const playAgainBtn: Rect = { x: W / 2 - 120, y: H - 90, w: 240, h: 50 };
  const backMenuBtn: Rect = { x: W / 2 - 120, y: H - 30, w: 240, h: 40 };

  // level cards in menu
  const levelCards: Rect[] = LEVELS.map((_, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    return { x: 200 + col * 220, y: 180 + row * 150, w: 200, h: 130 };
  });

  function progressSave() {
    store.set('thapcanh:progress', g.progress);
  }

  function startLevel(idx: number) {
    g.levelIdx = idx;
    g.s = startLevelState(idx);
    g.phase = 'play';
    g.selectedTower = null;
    g.speed = 1;
    g.shake = 0;
    g.wonT = 0;
    g.lostT = 0;
    g.newBest = false;
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.14, 760);
  }

  function finishWin() {
    g.phase = 'won';
    g.wonT = 0;
    const s = g.s!;
    const stars = starsFor(s.lives, s.maxLives);
    const sc = levelScore(s);
    if (sc > g.best) { g.best = sc; store.set('thapcanh:best', g.best); g.newBest = true; }
    recordScore('thapcanh', sc);
    // progress
    if (stars > (g.progress.stars[g.levelIdx] ?? 0)) g.progress.stars[g.levelIdx] = stars;
    if (g.levelIdx + 1 < LEVELS.length && g.progress.unlocked <= g.levelIdx + 1) g.progress.unlocked = g.levelIdx + 2;
    progressSave();
    sfx.tone(660, 0.12, 'triangle', 0.14);
    sfx.tone(880, 0.14, 'triangle', 0.14, 990, 0.1);
  }
  function finishLose() {
    g.phase = 'lost';
    g.lostT = 0;
    g.shake = 14;
    sfx.noise(0.25, 0.24, 300, 0.8);
    sfx.tone(300, 0.36, 'sawtooth', 0.14, 80);
  }

  const stop = runLoop((dt, t) => {
    const s = g.s;
    // input
    if (g.phase === 'menu') {
      for (const c of st.clicks) {
        const i = levelCards.findIndex((r) => inRect(r, c.x, c.y));
        if (i >= 0 && i < g.progress.unlocked) startLevel(i);
      }
      if (st.pressed.has(' ') || st.pressed.has('Enter')) startLevel(0);
    } else if (g.phase === 'play') {
      if (st.pressed.has('p') || st.pressed.has(' ')) g.phase = 'pause';
      else {
        // tower select keys
        const keyMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4 };
        for (const k in keyMap) if (st.pressed.has(k)) g.selectedKind = TOWER_ORDER[keyMap[k]] as any;
        if (st.pressed.has('q')) useAbility(s!, 'air');
        if (st.pressed.has('e')) useAbility(s!, 'freeze');
        if (st.pressed.has('n')) callNextWave(s!);
        if (st.pressed.has('Escape')) g.phase = 'menu';
        // clicks
        for (const c of st.clicks) {
          // speed buttons
          let hit = false;
          speedBtns.forEach((r, i) => { if (inRect(r, c.x, c.y)) { g.speed = i + 1; hit = true; } });
          if (inRect(pauseBtn, c.x, c.y)) { g.phase = 'pause'; hit = true; }
          if (inRect(abilityBtns.air, c.x, c.y)) { useAbility(s!, 'air'); hit = true; }
          if (inRect(abilityBtns.freeze, c.x, c.y)) { useAbility(s!, 'freeze'); hit = true; }
          if (inRect(nextWaveBtn, c.x, c.y)) { callNextWave(s!); hit = true; }
          if (g.selectedTower && inRect(upgradeBtn, c.x, c.y)) {
            const tt = g.selectedTower;
            if (tt.level < MAX_TOWER_LEVEL) {
              const cost = upgradeCost(tt);
              if (s!.gold >= cost) { upgradeTower(s!, tt); sfx.tone(660, 0.08, 'triangle', 0.12, 880); }
            }
            hit = true;
          }
          if (g.selectedTower && inRect(sellBtn, c.x, c.y)) {
            sellTower(s!, g.selectedTower); g.selectedTower = null; sfx.tone(400, 0.1, 'sawtooth', 0.12, 200); hit = true;
          }
          // tower cards
          towerCards.forEach((r, i) => {
            if (inRect(r, c.x, c.y)) { g.selectedKind = TOWER_ORDER[i]; g.selectedTower = null; hit = true; }
          });
          if (!hit) {
            // grid click
            const tx = Math.floor((c.x - MX) / TILE);
            const ty = Math.floor((c.y - MY) / TILE);
            if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) {
              const idx = ty * COLS + tx;
              const tw = towerAt(s!, idx);
              if (tw) { g.selectedTower = tw; }
              else if (g.selectedKind && canBuild(s!, idx)) {
                const ok = placeTower(s!, g.selectedKind, idx);
                if (ok) sfx.tone(440, 0.06, 'square', 0.08, 660);
              } else {
                g.selectedTower = null;
              }
            } else {
              g.selectedTower = null;
            }
          }
        }
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'won') {
      if (g.wonT > 0.5 && (st.pressed.has(' ') || st.pressed.has('Enter') || st.pressed.has('n'))) {
        if (g.levelIdx + 1 < LEVELS.length) startLevel(g.levelIdx + 1); else g.phase = 'menu';
      }
      if (st.pressed.has('Escape')) g.phase = 'menu';
      for (const c of st.clicks) {
        if (inRect(playAgainBtn, c.x, c.y) && g.wonT > 0.5) {
          if (g.levelIdx + 1 < LEVELS.length) startLevel(g.levelIdx + 1); else g.phase = 'menu';
        }
        if (inRect(backMenuBtn, c.x, c.y)) g.phase = 'menu';
      }
    } else if (g.phase === 'lost') {
      if (g.lostT > 0.5 && (st.pressed.has(' ') || st.pressed.has('Enter') || st.pressed.has('r'))) startLevel(g.levelIdx);
      if (st.pressed.has('Escape')) g.phase = 'menu';
      for (const c of st.clicks) {
        if (inRect(playAgainBtn, c.x, c.y) && g.lostT > 0.5) startLevel(g.levelIdx);
        if (inRect(backMenuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    // update
    g.shake = Math.max(0, g.shake - dt * 36);
    if (g.phase === 'play' && s) {
      // process events from previous? step now
      for (let i = 0; i < g.speed; i++) {
        const ev = stepTd(s, dt);
        for (const e of ev) {
          if (e === 'wave') { sfx.tone(440, 0.12, 'triangle', 0.14, 660); }
          else if (e === 'boss') { sfx.tone(220, 0.3, 'sawtooth', 0.16, 110); }
          else if (e === 'spawn') { /* quiet */ }
          else if (e === 'kill') { sfx.tone(700, 0.05, 'square', 0.06, 900); }
          else if (e === 'bosskill') { sfx.tone(500, 0.2, 'triangle', 0.16, 900); sfx.tone(900, 0.15, 'triangle', 0.14, 1200, 0.1); }
          else if (e === 'leak') { sfx.noise(0.12, 0.18, 400, 0.9); g.shake = 6; }
          else if (e === 'lose') { finishLose(); }
          else if (e === 'win') { finishWin(); }
          else if (e === 'cleared') { sfx.tone(660, 0.1, 'triangle', 0.12); sfx.tone(880, 0.12, 'triangle', 0.12, 990, 0.08); }
          else if (e === 'ability') { sfx.tone(300, 0.2, 'sawtooth', 0.14, 900); }
          else if (e === 'build') { /* handled */ }
        }
      }
      if (s.phase === 'lost' && g.phase === 'play') finishLose();
      if (s.phase === 'won' && g.phase === 'play') finishWin();
    } else if (g.phase === 'won') {
      g.wonT += dt;
    } else if (g.phase === 'lost') {
      g.lostT += dt;
    }

    // render
    const ss = g.s;
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);

    // background
    const bg = BIOME_BG[ss ? ss.def.biome : 'grass'];
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    // grid backdrop
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    rr(ctx, MX - 4, MY - 4, GRIDW + 8, GRIDH + 8, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.stroke();

    if (g.phase === 'menu') {
      drawMenu(t);
    } else if (ss) {
      drawGrid(ss, t);
      drawTowers(ss, t);
      drawEnemies(ss, t);
      drawFx(ss, t);
      drawHud(ss, t);
      if (g.phase === 'won') drawWin(ss, t);
      if (g.phase === 'lost') drawLose(ss, t);
      if (g.phase === 'pause') drawPauseOverlay(ctx, W, H, 'Press P or Space to continue');
    }

    vignette(ctx, W, H, 0.35);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    st.endFrame();
  });

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,20,.5)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 460, 40, 920, 120, 24, { top: 'rgba(30,44,118,.92)', fill: 'rgba(10,16,44,.9)', bottom: 'rgba(5,8,24,.96)', border: 'rgba(255,220,120,.6)', glow: 'rgba(255,200,90,.22)', shadow: 42 });
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    glowText(ctx, '🏰 WATCHTOWER', W / 2, 110, { size: 52, color: '#fff', glow: '#ffb020', blur: 24 });
    ctx.fillStyle = '#d6e4ff'; ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Tower defense with 12 stages · 5 towers × 3 upgrades · 8 enemy types · 2 commander skills', W / 2, 148);
    ctx.fillStyle = '#9fb4e8'; ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Best: ${g.best} points · Unlocked ${g.progress.unlocked} / ${LEVELS.length} levels`, W / 2, 172);

    LEVELS.forEach((L, i) => {
      const r = levelCards[i];
      const unlocked = i < g.progress.unlocked;
      const stars = g.progress.stars[i] ?? 0;
      ctx.save();
      if (!unlocked) ctx.globalAlpha = 0.45;
      glass(ctx, r.x, r.y, r.w, r.h, 14, {
        top: unlocked ? 'rgba(30,44,118,.88)' : 'rgba(20,20,40,.7)',
        fill: 'rgba(10,16,44,.85)', bottom: 'rgba(5,8,24,.95)',
        border: unlocked ? 'rgba(130,190,255,.45)' : 'rgba(80,80,120,.4)', shadow: 16,
      });
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = unlocked ? '#fff' : '#888';
      ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${i + 1}. ${L.name}`, r.x + r.w / 2, r.y + 30);
      ctx.fillStyle = '#9fb4e8'; ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${L.waves} waves · 💰${L.gold} · ❤${L.lives}`, r.x + r.w / 2, r.y + 56);
      ctx.font = `18px system-ui, sans-serif`;
      ctx.fillText(unlocked ? (stars > 0 ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆') : '🔒', r.x + r.w / 2, r.y + 92);
      ctx.restore();
    });
    motes(ctx, W, H, t, { colors: ['#9fb4ff', '#ffe9a8'], n: 12, seed: 11, rise: 7 });
  }

  function drawGrid(s: TdState, t: number) {
    const p = s.path;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const idx = y * COLS + x;
        const wx = MX + x * TILE, wy = MY + y * TILE;
        if (p.cells.has(idx)) {
          const gg = ctx.createLinearGradient(wx, wy, wx, wy + TILE);
          gg.addColorStop(0, 'rgba(90,70,40,.85)'); gg.addColorStop(1, 'rgba(50,35,20,.85)');
          ctx.fillStyle = gg; ctx.fillRect(wx, wy, TILE, TILE);
          // path dots
          ctx.fillStyle = 'rgba(255,200,120,.25)';
          ctx.beginPath(); ctx.arc(wx + TILE / 2, wy + TILE / 2, 3, 0, TAU); ctx.fill();
        } else if (s.grid[idx] === 2) {
          ctx.fillStyle = 'rgba(60,40,30,.5)'; ctx.fillRect(wx, wy, TILE, TILE);
        } else if (s.grid[idx] === 3) {
          ctx.fillStyle = 'rgba(40,60,90,.4)'; ctx.fillRect(wx, wy, TILE, TILE);
        } else {
          ctx.fillStyle = 'rgba(30,60,40,.35)'; ctx.fillRect(wx, wy, TILE, TILE);
          // grass tuft
          if ((x + y) % 3 === 0) {
            ctx.fillStyle = 'rgba(120,200,100,.25)';
            ctx.fillRect(wx + 8, wy + TILE - 12, 4, 8);
            ctx.fillRect(wx + 20, wy + TILE - 10, 4, 6);
          }
        }
        ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1;
        ctx.strokeRect(wx, wy, TILE, TILE);
      }
    }
    // entry/exit markers
    const first = p.pts[0], last = p.pts[p.pts.length - 1];
    ctx.font = `24px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🚪', first.x, first.y);
    ctx.fillText('🏰', last.x, last.y);
  }

  function drawTowers(s: TdState, t: number) {
    for (const tw of s.towers) {
      const cx = PX(tw.x), cy = PY(tw.y);
      const def = TOWERS[tw.kind];
      const isSelected = g.selectedTower?.id === tw.id;
      if (isSelected) {
        ctx.strokeStyle = 'rgba(255,220,120,.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(cx, cy, def.levels[tw.level - 1].range * TILE, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      // base
      const baseR = TILE * 0.42;
      const gg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, baseR);
      gg.addColorStop(0, '#5a6fa8'); gg.addColorStop(1, '#1e2a4a');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(cx, cy, baseR, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = `${Math.round(TILE * 0.55)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(def.emoji, cx, cy);
      // level pips
      for (let i = 0; i < tw.level; i++) {
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(cx - 8 + i * 8, cy + baseR + 4, 3, 0, TAU); ctx.fill();
      }
    }
  }

  function drawEnemies(s: TdState, t: number) {
    for (const e of s.enemies) {
      const r = e.kind.startsWith('boss') ? TILE * 0.55 : TILE * 0.4;
      // tint for slow/burn
      if (e.slowT > 0) {
        ctx.shadowColor = 'rgba(100,180,255,.8)'; ctx.shadowBlur = 12;
      } else if (e.burnT > 0) {
        ctx.shadowColor = 'rgba(255,120,40,.8)'; ctx.shadowBlur = 12;
      }
      ctx.font = `${Math.round(r * 2)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ENEMY_EMOJI[e.kind] ?? '👾', e.x, e.y);
      ctx.shadowBlur = 0;
      // hp bar
      const bw = r * 2.2;
      const bx = e.x - bw / 2, by = e.y - r - 8;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(ctx, bx, by, bw, 5, 2); ctx.fill();
      const frac = clamp(e.hp / e.maxHp, 0, 1);
      const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      hg.addColorStop(0, frac > 0.5 ? '#7dffb2' : frac > 0.25 ? '#ffd166' : '#ff6b8a');
      hg.addColorStop(1, frac > 0.5 ? '#3de08a' : frac > 0.25 ? '#ff9f3d' : '#ff3b5c');
      ctx.fillStyle = hg; rr(ctx, bx, by, bw * frac, 5, 2); ctx.fill();
      if (e.air) {
        ctx.fillStyle = 'rgba(150,220,255,.9)'; ctx.font = `10px system-ui, sans-serif`;
        ctx.fillText('✈', e.x + r, e.y - r);
      }
    }
  }

  function drawFx(s: TdState, t: number) {
    for (const f of s.fx) {
      const a = clamp(f.t / f.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      if (f.kind === 'shot') {
        ctx.strokeStyle = f.color ?? '#9fc0ff'; ctx.lineWidth = 2;
        ctx.shadowColor = f.color ?? '#9fc0ff'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2!, f.y2!); ctx.stroke();
      } else if (f.kind === 'boom') {
        const rr2 = (f.r ?? 20) * (1.2 - a * 0.4);
        ctx.strokeStyle = f.color ?? '#ff9f6b'; ctx.lineWidth = 3;
        ctx.shadowColor = f.color ?? '#ff9f6b'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(f.x, f.y, rr2, 0, TAU); ctx.stroke();
        ctx.fillStyle = (f.color ?? '#ff9f6b') + '33';
        ctx.beginPath(); ctx.arc(f.x, f.y, rr2 * 0.6, 0, TAU); ctx.fill();
      } else if (f.kind === 'pulse') {
        const rr2 = (f.r ?? 20) * (0.6 + 0.4 * (1 - a));
        ctx.strokeStyle = f.color ?? '#9fc0ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, rr2, 0, TAU); ctx.stroke();
      } else if (f.kind === 'ring') {
        const rr2 = (f.r ?? 20) * (1.4 - a * 0.6);
        ctx.strokeStyle = f.color ?? '#7dffb2'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, rr2, 0, TAU); ctx.stroke();
      } else if (f.kind === 'chain') {
        ctx.fillStyle = f.color ?? '#ffe27a';
        ctx.shadowColor = f.color ?? '#ffe27a'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(f.x, f.y, 6 * a, 0, TAU); ctx.fill();
      } else if (f.kind === 'text') {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillStyle = f.color ?? '#fff';
        ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 6;
        ctx.fillText(f.text ?? '', f.x, f.y - (1 - a) * 24);
      }
      ctx.restore();
    }
  }

  function drawHud(s: TdState, t: number) {
    // top bar left-ish inside right panel top
    glass(ctx, 1018, 8, 254, 44, 12, { top: 'rgba(20,30,60,.9)', fill: 'rgba(8,12,30,.85)', bottom: 'rgba(4,6,16,.9)', border: 'rgba(130,160,255,.4)', shadow: 12 });
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe27a'; ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`💰 ${s.gold}`, 1030, 30);
    ctx.fillStyle = '#ff8a9b'; ctx.fillText(`❤ ${s.lives}/${s.maxLives}`, 1120, 30);
    ctx.fillStyle = '#cfe0ff'; ctx.fillText(`🌊 ${s.wave}/${s.waveCount}`, 1200, 30);

    // speed buttons
    [1, 2, 3].forEach((n, i) => {
      const r = speedBtns[i];
      drawButton(ctx, r, `${n}×`, { active: g.speed === n, size: 13, color: ['#3a4a68', '#56688c'] });
    });
    drawButton(ctx, pauseBtn, '⏸', { size: 14, color: ['#3a4a68', '#56688c'] });

    // ability buttons
    drawButton(ctx, abilityBtns.air, `✈ Airstrike ${s.abilities.air.cd > 0 ? Math.ceil(s.abilities.air.cd) + 's' : ''}`, {
      disabled: s.abilities.air.cd > 0, size: 11, color: ['#c2691a', '#f59e0b'],
    });
    drawButton(ctx, abilityBtns.freeze, `❄ Freeze ${s.abilities.freeze.cd > 0 ? Math.ceil(s.abilities.freeze.cd) + 's' : ''}`, {
      disabled: s.abilities.freeze.cd > 0, size: 11, color: ['#2b5a8a', '#4a83e8'],
    });

    // tower cards
    TOWER_ORDER.forEach((k, i) => {
      const r = towerCards[i];
      const def = TOWERS[k];
      const sel = g.selectedKind === k && !g.selectedTower;
      const afford = s.gold >= def.levels[0].cost;
      glass(ctx, r.x, r.y, r.w, r.h, 12, {
        top: sel ? 'rgba(60,50,20,.9)' : 'rgba(20,30,60,.85)',
        fill: 'rgba(8,12,30,.8)', bottom: 'rgba(4,6,16,.9)',
        border: sel ? 'rgba(255,220,120,.7)' : 'rgba(130,160,255,.35)', shadow: 8,
      });
      ctx.save();
      if (!afford) ctx.globalAlpha = 0.62;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `20px system-ui, sans-serif`; ctx.fillText(def.emoji, r.x + 10, r.y + 20);
      ctx.fillStyle = '#fff'; ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(def.name, r.x + 42, r.y + 16, 132);
      ctx.textAlign = 'right';
      ctx.fillStyle = afford ? '#ffe27a' : '#ff9a9a'; ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`💰${def.levels[0].cost}`, r.x + r.w - 10, r.y + 16);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fb4e8'; ctx.font = `500 10.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(def.desc, r.x + 42, r.y + 34, 196);
      ctx.fillStyle = '#7f93c8'; ctx.font = `500 10px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`ST ${def.levels[0].dmg} · Range ${def.levels[0].range} · ${def.levels[0].rate}/s`, r.x + 42, r.y + 50, 196);
      ctx.restore();
    });

    // selected tower info
    glass(ctx, 1024, infoY, 248, 118, 12, { top: 'rgba(20,30,60,.85)', fill: 'rgba(8,12,30,.8)', bottom: 'rgba(4,6,16,.9)', border: 'rgba(130,160,255,.35)', shadow: 8 });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (g.selectedTower) {
      const tw = g.selectedTower;
      const def = TOWERS[tw.kind];
      ctx.fillStyle = '#fff'; ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${def.emoji} ${def.name} · Lv ${tw.level}`, 1036, infoY + 22, 226);
      const dl = def.levels[tw.level - 1];
      ctx.fillStyle = '#9fb4e8'; ctx.font = `500 11px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Damage ${dl.dmg} · Range ${dl.range} · ${dl.rate}/s`, 1036, infoY + 42, 226);
      ctx.fillText(`Invested ${tw.invested} · Sold for ${sellValue(tw)}`, 1036, infoY + 60, 226);
      if (tw.level < MAX_TOWER_LEVEL) {
        const uc = upgradeCost(tw);
        drawButton(ctx, upgradeBtn, `⬆ Upgrade ${uc}`, { disabled: s.gold < uc, size: 12, color: ['#c2691a', '#f59e0b'] });
      } else {
        ctx.fillStyle = '#ffe27a'; ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText('Max level', 1036, infoY + 92);
      }
      drawButton(ctx, sellBtn, '🗑 Sell', { size: 12, color: ['#683a3a', '#8c5656'] });
    } else {
      ctx.fillStyle = '#9fb4e8'; ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Click a tower on the map to upgrade / sell.', 1036, infoY + 28, 226);
      ctx.fillText('Or click a tower card above to pick a new type to place.', 1036, infoY + 48, 226);
      ctx.fillStyle = '#7f93c8'; ctx.font = `500 11px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Keys 1–5: quick-select tower type.', 1036, infoY + 72, 226);
    }

    // next wave + summary
    glass(ctx, 1024, nextY, 248, 106, 12, { top: 'rgba(20,30,60,.85)', fill: 'rgba(8,12,30,.8)', bottom: 'rgba(4,6,16,.9)', border: 'rgba(130,160,255,.35)', shadow: 8 });
    ctx.fillStyle = '#9fb4e8'; ctx.font = `500 11px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(nextWaveSummary(s), 1036, nextY + 20, 226);
    ctx.fillStyle = '#cfe0ff'; ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Selected: ${TOWERS[g.selectedKind].emoji} ${TOWERS[g.selectedKind].name}`, 1036, nextY + 42, 226);
    drawButton(ctx, nextWaveBtn, s.phase === 'prep' ? 'Call wave early (N)' : 'In battle…', { disabled: s.phase !== 'prep', size: 13, color: ['#2b5a8a', '#4a83e8'] });

    // bottom hint
    ctx.fillStyle = 'rgba(220,232,255,.55)'; ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Q Airstrike · E Freeze · N call wave · 1–5 pick tower · Space pause · Esc menu', 514, H - 10);
  }

  function drawWin(s: TdState, t: number) {
    ctx.fillStyle = 'rgba(4,20,10,.55)'; ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 260, 150, 520, 320, 24, { top: 'rgba(40,80,40,.92)', fill: 'rgba(10,30,18,.92)', bottom: 'rgba(4,16,10,.96)', border: 'rgba(120,255,170,.6)', glow: 'rgba(90,255,150,.25)', shadow: 40 });
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    glowText(ctx, '🏆 VICTORY!', W / 2, 210, { size: 40, color: '#7dffb2', glow: '#3de08a', blur: 22 });
    const stars = starsFor(s.lives, s.maxLives);
    ctx.font = `32px system-ui, sans-serif`; ctx.fillText('⭐'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 260);
    ctx.fillStyle = '#fff'; ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${levelScore(s)} points`, W / 2, 316);
    ctx.fillStyle = '#b9f2d0'; ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Level ${s.levelIdx + 1} · ${s.def.name} · ❤ ${s.lives}/${s.maxLives}`, W / 2, 348);
    ctx.fillStyle = '#9fb4e8'; ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? '🏆 New best!' : `Best: ${g.best}`, W / 2, 376);
    if (g.wonT > 0.5) {
      drawButton(ctx, playAgainBtn, g.levelIdx + 1 < LEVELS.length ? '▶  Next stage' : '🏠  Main menu', { hover: inRect(playAgainBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#2b7a4a', '#4ae08a'] });
      drawButton(ctx, backMenuBtn, '🏠  Main menu', { hover: inRect(backMenuBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4a68', '#56688c'] });
    }
  }

  function drawLose(s: TdState, t: number) {
    ctx.fillStyle = 'rgba(20,4,4,.6)'; ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 260, 150, 520, 320, 24, { top: 'rgba(80,20,20,.92)', fill: 'rgba(30,8,8,.92)', bottom: 'rgba(16,4,4,.96)', border: 'rgba(255,120,120,.6)', glow: 'rgba(255,80,80,.25)', shadow: 40 });
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    glowText(ctx, '💀 DEFEAT', W / 2, 210, { size: 40, color: '#ff8a9b', glow: '#ff3b5c', blur: 22 });
    ctx.fillStyle = '#fff'; ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${levelScore(s)} points`, W / 2, 270);
    ctx.fillStyle = '#f2b9c0'; ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Level ${s.levelIdx + 1} · ${s.def.name} · Reached wave ${s.wave}/${s.waveCount}`, W / 2, 306);
    if (g.lostT > 0.5) {
      drawButton(ctx, playAgainBtn, '🔄  Play again', { hover: inRect(playAgainBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#c2691a', '#f59e0b'] });
      drawButton(ctx, backMenuBtn, '🏠  Main menu', { hover: inRect(backMenuBtn, st.ptr.x, st.ptr.y), size: 14, color: ['#3a4a68', '#56688c'] });
    }
  }

  return () => { stop(); st.destroy(); };
}
