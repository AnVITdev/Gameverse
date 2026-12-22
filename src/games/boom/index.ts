// Bùm! Bùm! — đặt bom, phá thùng, nhặt sức mạnh, đấu 3 máy (mỗi người 3 mạng).
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, randInt, rand, choice, backdrop, easeOutCubic,
} from '../../engine/core';
import {
  W, H, COLS, ROWS, TILE, MX, MY, PX, PW, BOMB_TIME, FLAME_TIME, DIRS, NAMES, COLORS, COLORS_D, SPAWNS,
  Putype, PUTYPES, Ent, Bomb, Flame, Pow, makeTiles, blast, bombDanger, pickPowerup, CRATE_POWER_CHANCE,
  ArenaId, ARENAS, ARENA_NAMES,
} from './logic';
import { drawScene, glass, glow, glowText, grain, motes, sceneImg, sheen, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { BG } from './bg';

const BG_IMG = sceneImg(BG);

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('boom');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.6, thr: 0.6, chroma: 0.4, scan: 0.04, grain: 0.04, vig: 0.18, heat: 0.35, sat: 1.12, con: 1.06 });
  const parts = new Particles();
  const best = store.get<number>('boom:wins', 0);

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    tiles: new Uint8Array(COLS * ROWS) as Uint8Array<ArrayBufferLike>,
    ents: [] as Ent[],
    bombs: [] as Bomb[],
    flames: [] as Flame[],
    pows: [] as Pow[],
    shake: 0,
    overT: 0,
    winner: -1,
    arena: 'classic' as ArenaId,
    wins: best,
    msg: '',
    msgT: 0,
    showRules: false,
    epoch: 0,
    time: 0,
  };
  const timers: { t: number; fn: () => void; ep: number }[] = [];
  const schedule = (sec: number, fn: () => void) => timers.push({ t: sec, fn, ep: g.epoch });

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 170, y: 478, w: 340, h: 60 };
  const btnNew: Rect = { x: PX, y: 648, w: 262, h: 50 };
  const btnRules: Rect = { x: PX + 278, y: 648, w: 262, h: 50 };

  const idx = (x: number, y: number) => y * COLS + x;
  const inB = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

  function toast(s: string, dur = 2) {
    g.msg = s;
    g.msgT = dur;
  }

  function newGame() {
    g.epoch++;
    timers.length = 0;
    g.arena = ARENAS[randInt(0, ARENAS.length - 1)];
    g.tiles = makeTiles(Math.random, g.arena);
    g.ents = SPAWNS.map(([sx, sy], id) => ({
      id, cx: sx, cy: sy, nx: sx, ny: sy, t: 0, dir: 0, want: 0, speed: 132, bombs: 1, blast: 1,
      alive: true, lives: 3, shield: false, invuln: 2, think: 0, respawn: 0,
    }));
    g.bombs = [];
    g.flames = [];
    g.pows = [];
    g.shake = 0;
    g.overT = 0;
    g.winner = -1;
    g.time = 0;
    g.showRules = false;
    g.phase = 'play';
    toast(`Bản đồ: ${ARENA_NAMES[g.arena]}. Đặt bom phá thùng, nhặt sức mạnh và hạ 3 máy!`, 3.2);
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
    sfx.tone(660, 0.12, 'triangle', 0.16, undefined, 0.09);
  }

  const px = (e: Ent) => (e.cx + (e.nx - e.cx) * e.t + 0.5) * TILE + MX;
  const py = (e: Ent) => (e.cy + (e.ny - e.cy) * e.t + 0.5) * TILE + MY;
  const txOf = (e: Ent) => (e.t < 0.5 ? e.cx : e.nx);
  const tyOf = (e: Ent) => (e.t < 0.5 ? e.cy : e.ny);
  const tileX = (tx: number) => (tx + 0.5) * TILE + MX;
  const tileY = (ty: number) => (ty + 0.5) * TILE + MY;

  function activeBombs(id: number) {
    let n = 0;
    for (const b of g.bombs) if (!b.dead && b.owner === id) n++;
    return n;
  }
  function blocked(tx: number, ty: number) {
    if (!inB(tx, ty)) return true;
    if (g.tiles[idx(tx, ty)] !== 0) return true;
    for (const b of g.bombs) if (!b.dead && b.tx === tx && b.ty === ty) return true;
    return false;
  }
  function dangerAt(x: number, y: number, extra: { tx: number; ty: number; blast: number } | null): boolean {
    return bombDanger(g.tiles, g.bombs, x, y, extra);
  }

  function bfsNext(sx: number, sy: number, passable: (x: number, y: number) => boolean, goal: (x: number, y: number) => boolean, maxDepth = 60): number {
    if (goal(sx, sy)) return 0;
    const prev = new Int16Array(COLS * ROWS).fill(-2);
    const dist = new Int16Array(COLS * ROWS).fill(-1);
    const startI = idx(sx, sy);
    const q: number[] = [startI];
    prev[startI] = -1;
    dist[startI] = 0;
    let found = -1;
    for (let h = 0; h < q.length && found < 0; h++) {
      const cur = q[h];
      if (dist[cur] >= maxDepth) continue;
      const x = cur % COLS, y = (cur / COLS) | 0;
      for (let di = 1; di <= 4; di++) {
        const nx = x + DIRS[di][0], ny = y + DIRS[di][1];
        if (!inB(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (prev[ni] !== -2) continue;
        if (!passable(nx, ny)) continue;
        prev[ni] = cur;
        dist[ni] = dist[cur] + 1;
        if (goal(nx, ny)) {
          found = ni;
          break;
        }
        q.push(ni);
      }
    }
    if (found < 0) return 0;
    let cur = found;
    while (prev[cur] !== startI) cur = prev[cur];
    const dx = (cur % COLS) - sx, dy = ((cur / COLS) | 0) - sy;
    for (let di = 1; di <= 4; di++) if (DIRS[di][0] === dx && DIRS[di][1] === dy) return di;
    return 0;
  }

  function placeBomb(e: Ent) {
    const bx = txOf(e), by = tyOf(e);
    if (e.t <= 0) {
      // use current tile
    }
    for (const b of g.bombs) if (!b.dead && b.tx === bx && b.ty === by) return;
    if (activeBombs(e.id) >= e.bombs) return;
    g.bombs.push({ tx: bx, ty: by, timer: BOMB_TIME, blast: e.blast, owner: e.id, dead: false });
    sfx.tone(240, 0.08, 'square', 0.1, 400);
    if (e.id === 0) toast('Đặt bom!', 0.6);
  }

  function updateEnts(dt: number) {
    const keys = st.keys;
    // respawn timers
    for (const e of g.ents) {
      if (!e.alive && e.lives > 0) {
        e.respawn -= dt;
        if (e.respawn <= 0) {
          const [sx, sy] = SPAWNS[e.id];
          if (!blocked(sx, sy)) {
            e.cx = e.nx = sx;
            e.cy = e.ny = sy;
            e.t = 0;
            e.alive = true;
            e.shield = false;
            e.invuln = 2.6;
            e.want = 0;
            parts.burst(tileX(sx), tileY(sy), 20, { colors: [COLORS[e.id], '#fff'], speed: 180, size: 4, life: 0.5 });
            if (e.id === 0) toast('Bạn đã hồi sinh!', 1.5);
          }
        }
      }
    }
    for (const e of g.ents) {
      if (!e.alive) continue;
      e.invuln = Math.max(0, e.invuln - dt);
      let want = 0;
      if (e.id === 0) {
        if (keys.has('ArrowUp') || keys.has('w')) want = 1;
        else if (keys.has('ArrowDown') || keys.has('s')) want = 2;
        else if (keys.has('ArrowLeft') || keys.has('a')) want = 3;
        else if (keys.has('ArrowRight') || keys.has('d')) want = 4;
        if (st.pressed.has(' ') || st.pressed.has('Enter')) placeBomb(e);
      } else {
        e.think -= dt;
        if (e.think <= 0 || (e.t === 0 && e.want && blocked(e.cx + DIRS[e.want][0], e.cy + DIRS[e.want][1]))) {
          e.think = 0.1 + rand(0, 0.08);
          want = botThink(e);
          e.want = want;
        } else want = e.want;
      }
      moveEnt(e, want, dt);
    }
  }

  function moveEnt(e: Ent, want: number, dt: number) {
    if (e.t > 0 && want) {
      const mdx = Math.sign(e.nx - e.cx), mdy = Math.sign(e.ny - e.cy);
      if (DIRS[want][0] === -mdx && DIRS[want][1] === -mdy) {
        const ocx = e.cx, ocy = e.cy;
        e.cx = e.nx;
        e.cy = e.ny;
        e.nx = ocx;
        e.ny = ocy;
        e.t = 1 - e.t;
        e.dir = want;
      }
    } else if (e.t === 0 && want) {
      const tx = e.cx + DIRS[want][0], ty = e.cy + DIRS[want][1];
      if (!blocked(tx, ty)) {
        e.nx = tx;
        e.ny = ty;
        e.t = 0.0001;
        e.dir = want;
      } else e.dir = want;
    }
    if (e.t > 0) {
      e.t += (e.speed * dt) / TILE;
      if (e.t >= 1) {
        e.cx = e.nx;
        e.cy = e.ny;
        e.t = 0;
        // pick up powerup
        const p = g.pows.find((q) => q.tx === e.cx && q.ty === e.cy);
        if (p) {
          g.pows = g.pows.filter((q) => q !== p);
          applyPow(e, p.type);
        }
      }
    }
  }

  function applyPow(e: Ent, type: Putype) {
    if (type === 'bomb') e.bombs = Math.min(6, e.bombs + 1);
    else if (type === 'fire') e.blast = Math.min(7, e.blast + 1);
    else if (type === 'speed') e.speed = Math.min(250, e.speed + 24);
    else if (type === 'shield') e.shield = true;
    else if (type === 'life') e.lives = Math.min(5, e.lives + 1);
    const cx = tileX(e.cx), cy = tileY(e.cy);
    const cols: Record<Putype, string[]> = {
      bomb: ['#c69bff', '#7b3ff2', '#fff'], fire: ['#ffd166', '#ff6b3d', '#fff'], speed: ['#fff07a', '#ffe14a', '#fff'],
      shield: ['#9ad8ff', '#3b9ff2', '#fff'], life: ['#ff9ab0', '#ff4d7d', '#fff'],
    };
    parts.burst(cx, cy, 16, { colors: cols[type], speed: 160, size: 4, life: 0.45 });
    if (e.id === 0) {
      const label: Record<Putype, string> = { bomb: 'Thêm bom!', fire: 'Tầm lửa +1!', speed: 'Nhanh hơn!', shield: 'Khiên chống nổ!', life: 'Thêm 1 mạng!' };
      toast('Sức mạnh: ' + label[type], 1.5);
      sfx.tone(660, 0.08, 'triangle', 0.16);
      sfx.tone(990, 0.14, 'triangle', 0.16, undefined, 0.07);
    }
  }

  function botThink(e: Ent): number {
    const bx = e.cx, by = e.cy;
    const passable = (x: number, y: number) => !blocked(x, y);
    const safe = (x: number, y: number) => !blocked(x, y) && !dangerAt(x, y, null);
    // 1) in danger -> flee to nearest safe tile
    if (dangerAt(bx, by, null)) {
      const step = bfsNext(bx, by, safe, () => true);
      if (step) return step;
    }
    // 2) attack decision
    if (activeBombs(e.id) < e.bombs) {
      let useful = false;
      for (let di = 1; di <= 4; di++) {
        const x = bx + DIRS[di][0], y = by + DIRS[di][1];
        if (!inB(x, y)) continue;
        if (g.tiles[idx(x, y)] === 2) useful = true;
        for (const o of g.ents) {
          if (o.id === e.id || !o.alive) continue;
          if ((txOf(o) === x && tyOf(o) === y) || (o.cx === x && o.cy === y)) useful = true;
        }
      }
      if (useful && canPlaceSafely(e)) {
        placeBomb(e);
        const step = bfsNext(bx, by, safe, () => true);
        if (step) return step;
      }
    }
    // 3) hunt powerups
    if (g.pows.length) {
      const step = bfsNext(bx, by, safe, (x, y) => g.pows.some((p) => p.tx === x && p.ty === y));
      if (step) return step;
    }
    // 4) approach nearest enemy
    const enemies = g.ents.filter((o) => o.id !== e.id && o.alive && o.lives > 0);
    if (enemies.length && Math.random() < 0.85) {
      let bestE = enemies[0], bd = Infinity;
      for (const o of enemies) {
        const d = Math.abs(txOf(o) - bx) + Math.abs(tyOf(o) - by);
        if (d < bd) {
          bd = d;
          bestE = o;
        }
      }
      const gx = txOf(bestE), gy = tyOf(bestE);
      const step = bfsNext(bx, by, safe, (x, y) => Math.abs(x - gx) + Math.abs(y - gy) <= 1);
      if (step) return step;
    }
    // 5) random safe walk
    const opts: number[] = [];
    for (let di = 1; di <= 4; di++) if (safe(bx + DIRS[di][0], by + DIRS[di][1])) opts.push(di);
    return opts.length ? choice(opts) : 0;
  }

  function canPlaceSafely(e: Ent): boolean {
    const bx = txOf(e), by = tyOf(e);
    const extra = { tx: bx, ty: by, blast: e.blast };
    const maxSteps = Math.max(1, Math.floor((BOMB_TIME * 0.82 * e.speed) / TILE));
    const step = bfsNext(bx, by, (x, y) => !blocked(x, y) || (x === bx && y === by), (x, y) => !dangerAt(x, y, extra), maxSteps);
    return step !== 0;
  }

  /** Lose a life, or spend the shield. Invulnerable entities ignore it. */
  function damageEnt(e: Ent) {
    if (!e.alive || e.invuln > 0) return;
    if (e.shield) {
      e.shield = false;
      e.invuln = 2.2;
      parts.burst(px(e), py(e), 24, { colors: ['#9ad8ff', '#fff'], speed: 220, size: 4, life: 0.5 });
      sfx.tone(880, 0.14, 'triangle', 0.18, 420);
      if (e.id === 0) toast('Khiên đã đỡ một vụ nổ!', 1.6);
    } else {
      e.alive = false;
      e.lives--;
      e.respawn = 1.7;
      e.bombs = Math.max(1, e.bombs - 1);
      e.blast = Math.max(1, e.blast - 1);
      parts.burst(px(e), py(e), 30, { colors: [COLORS[e.id], '#fff', '#ffd166'], speed: 260, size: 5, life: 0.7 });
      if (e.id === 0) {
        sfx.tone(300, 0.3, 'sawtooth', 0.2, 80);
        toast(e.lives > 0 ? `Bạn trúng bom! Còn ${e.lives} mạng.` : 'Bạn đã hết mạng!', 2.2);
      }
    }

  }

  function explode(b: Bomb) {
    if (b.dead) return;
    b.dead = true;
    const res = blast(g.tiles, b.tx, b.ty, b.blast);
    g.tiles = res.tiles;
    const cells = res.cells;
    for (const [x, y] of res.crates) {
      const cx = tileX(x), cy = tileY(y);
      parts.burst(cx, cy, 18, { colors: ['#c98a4b', '#8a5a2b', '#f0c088', '#5a3a1c'], speed: 210, size: 5, life: 0.65, grav: 320 });
      if (Math.random() < CRATE_POWER_CHANCE) g.pows.push({ tx: x, ty: y, type: pickPowerup(Math.random) });
    }
    for (const [x, y] of cells) {
      // chain other bombs
      for (const o of g.bombs) {
        if (!o.dead && o.tx === x && o.ty === y) o.timer = Math.min(o.timer, 0.04);
      }
      // remove powerups
      g.pows = g.pows.filter((p) => !(p.tx === x && p.ty === y));
      // flames
      g.flames.push({ tx: x, ty: y, t: FLAME_TIME, max: FLAME_TIME });
      const cx = tileX(x), cy = tileY(y);
      parts.burst(cx, cy, 10, { colors: ['#ffd166', '#ff8c42', '#fff'], speed: 200, size: 5, life: 0.4 });
    }
    // kill every entity standing in the blast
    for (const e of g.ents) {
      const ex = txOf(e), ey = tyOf(e);
      if (cells.some(([x, y]) => x === ex && y === ey)) damageEnt(e);
    }
    // sfx by distance
    const near = g.ents[0] ? Math.hypot(tileX(b.tx) - px(g.ents[0]), tileY(b.ty) - py(g.ents[0])) : 9999;
    const vol = clamp(1 - near / 900, 0.08, 1);
    sfx.noise(0.4, 0.42 * vol, 260, 0.5);
    sfx.tone(120, 0.32, 'sine', 0.34 * vol, 38);
    g.shake = Math.max(g.shake, 10 * vol);
  }

  function checkEnd() {
    const remaining = g.ents.filter((e) => e.alive || e.lives > 0);
    if (remaining.length <= 1) {
      g.winner = remaining.length === 1 ? remaining[0].id : -1;
      g.phase = 'over';
      g.overT = 0;
      if (g.winner === 0) {
        g.wins++;
        store.set('boom:wins', g.wins);
        recordScore('boom', 500);
      }
      sfx.tone(523, 0.18, 'triangle', 0.2);
      sfx.tone(659, 0.18, 'triangle', 0.2, undefined, 0.15);
      sfx.tone(784, 0.35, 'triangle', 0.2, undefined, 0.3);
    }
  }

  function update(dt: number) {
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
    g.shake = Math.max(0, g.shake - dt * 30);
    g.msgT = Math.max(0, g.msgT - dt);
    parts.update(dt);
    if (g.phase === 'over') {
      g.overT += dt;
      g.flames = g.flames.filter((f) => (f.t -= dt) > 0);
      for (const b of g.bombs) if (!b.dead) b.timer -= dt;
      return;
    }
    if (g.phase !== 'play') return;
    g.time += dt;
    updateEnts(dt);
    // bombs
    for (const b of g.bombs) {
      if (b.dead) continue;
      b.timer -= dt;
      if (b.timer <= 0) explode(b);
    }
    g.bombs = g.bombs.filter((b) => !b.dead);
    for (const f of g.flames) f.t -= dt;
    g.flames = g.flames.filter((f) => f.t > 0);
    // a flame still burning hurts anyone who walks into it
    for (const e of g.ents) {
      if (!e.alive || e.invuln > 0) continue;
      const ex = txOf(e), ey = tyOf(e);
      if (g.flames.some((f) => f.tx === ex && f.ty === ey)) damageEnt(e);
    }
    checkEnd();
    void now;
  }

  // ---------- render ----------
  function drawMap(t: number) {
    // frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    rr(ctx, MX - 10, MY - 10, COLS * TILE + 20, ROWS * TILE + 20, 20);
    const fg = ctx.createLinearGradient(MX, MY, MX + COLS * TILE, MY + ROWS * TILE);
    fg.addColorStop(0, '#5a3a7a');
    fg.addColorStop(0.3, '#2e2456');
    fg.addColorStop(0.7, '#1c1838');
    fg.addColorStop(1, '#4a2620');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();
    // floor + tiles
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const dx = MX + x * TILE, dy = MY + y * TILE;
        const tv = g.tiles[idx(x, y)];
        // floor
        ctx.fillStyle = (x + y) % 2 === 0 ? '#2a2148' : '#241c3e';
        ctx.fillRect(dx, dy, TILE, TILE);
        ctx.strokeStyle = 'rgba(255, 170, 120, .06)';
        ctx.lineWidth = 1;
        ctx.strokeRect(dx + 0.5, dy + 0.5, TILE - 1, TILE - 1);
        if (tv === 1) {
          rr(ctx, dx + 2, dy + 2, TILE - 4, TILE - 4, 8);
          const wg = ctx.createLinearGradient(dx, dy, dx + TILE, dy + TILE);
          wg.addColorStop(0, '#8e7cc0');
          wg.addColorStop(0.45, '#4a3d7c');
          wg.addColorStop(1, '#221b44');
          ctx.fillStyle = wg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 195, 140, .3)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,230,200,.22)';
          rr(ctx, dx + 7, dy + 7, TILE - 14, 8, 4);
          ctx.fill();
        } else if (tv === 2) {
          rr(ctx, dx + 3, dy + 3, TILE - 6, TILE - 6, 8);
          const wg = ctx.createLinearGradient(dx, dy, dx, dy + TILE);
          wg.addColorStop(0, '#e0a060');
          wg.addColorStop(0.5, '#b0703c');
          wg.addColorStop(1, '#6e4020');
          ctx.fillStyle = wg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 225, 180, .4)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(70, 40, 18, .55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(dx + 8, dy + TILE / 2);
          ctx.lineTo(dx + TILE - 8, dy + TILE / 2);
          ctx.moveTo(dx + TILE / 2, dy + 8);
          ctx.lineTo(dx + TILE / 2, dy + TILE - 8);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.14)';
          rr(ctx, dx + 8, dy + 8, TILE - 16, 6, 3);
          ctx.fill();
        }
      }
    }
    // powerups
    for (const p of g.pows) {
      const cx = tileX(p.tx), cy = tileY(p.ty) + Math.sin(t * 4 + p.tx) * 3;
      const col: Record<Putype, [string, string, string]> = {
        bomb: ['#e0c8ff', '#7b3ff2', '💣'], fire: ['#ffe0b3', '#ff6b3d', '🔥'], speed: ['#fff6b3', '#f2c81e', '⚡'],
        shield: ['#cfeaff', '#3b9ff2', '🛡'], life: ['#ffd0dc', '#ff4d7d', '❤'],
      };
      const [c1, c2, ic] = col[p.type];
      ctx.save();
      ctx.shadowColor = c2;
      ctx.shadowBlur = 16;
      rr(ctx, cx - 17, cy - 17, 34, 34, 10);
      const pg = ctx.createLinearGradient(cx, cy - 17, cx, cy + 17);
      pg.addColorStop(0, c1);
      pg.addColorStop(1, c2);
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `18px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ic, cx, cy + 1);
      ctx.restore();
    }
    // bombs
    for (const b of g.bombs) {
      if (b.dead) continue;
      const cx = tileX(b.tx), cy = tileY(b.ty);
      const urgency = clamp(1 - b.timer / BOMB_TIME, 0, 1);
      const pulse = 1 + Math.sin(t * (8 + urgency * 22)) * (0.06 + urgency * 0.08);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 15, 16, 6, 0, 0, TAU);
      ctx.fill();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      const bg = ctx.createRadialGradient(-6, -8, 2, 0, 0, 19);
      bg.addColorStop(0, urgency > 0.6 && Math.floor(t * 18) % 2 === 0 ? '#ff8a7a' : '#5a648a');
      bg.addColorStop(0.45, '#1c2033');
      bg.addColorStop(1, '#05060c');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.ellipse(-6, -7, 5, 3, -0.6, 0, TAU);
      ctx.fill();
      // fuse
      ctx.strokeStyle = '#c9a26b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(5, -14);
      ctx.quadraticCurveTo(12, -22, 10, -27);
      ctx.stroke();
      const sp = 2 + Math.sin(t * 40) * 1.5;
      ctx.fillStyle = '#ffe14a';
      ctx.shadowColor = '#ffb347';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(10, -28, sp, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // entities
    for (const e of g.ents) {
      if (!e.alive) continue;
      const cx = px(e), cy = py(e);
      const bob = e.t > 0 ? Math.abs(Math.sin(e.t * Math.PI * 4)) * 3 : Math.sin(t * 3 + e.id) * 1.2;
      ctx.save();
      if (e.invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 15, 15, 6, 0, 0, TAU);
      ctx.fill();
      // body
      const by2 = cy - bob;
      const bg = ctx.createRadialGradient(cx - 6, by2 - 8, 2, cx, by2, 19);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.22, COLORS[e.id]);
      bg.addColorStop(1, COLORS_D[e.id]);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(cx, by2, 15, 17, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // visor
      const vx = DIRS[e.dir][0] * 4, vy = DIRS[e.dir][1] * 3 - 2;
      rr(ctx, cx - 10 + vx, by2 - 9 + vy, 20, 10, 5);
      ctx.fillStyle = '#101528';
      ctx.fill();
      ctx.fillStyle = '#eaf3ff';
      ctx.beginPath();
      ctx.arc(cx - 4 + vx + DIRS[e.dir][0] * 2, by2 - 4 + vy + DIRS[e.dir][1] * 1.5, 2.3, 0, TAU);
      ctx.arc(cx + 4 + vx + DIRS[e.dir][0] * 2, by2 - 4 + vy + DIRS[e.dir][1] * 1.5, 2.3, 0, TAU);
      ctx.fill();
      // shield ring
      if (e.shield) {
        ctx.strokeStyle = `rgba(140, 215, 255, ${0.6 + 0.3 * Math.sin(t * 6)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, by2, 22, 0, TAU);
        ctx.stroke();
      }
      // human marker
      if (e.id === 0) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(cx, by2 - 32 + Math.sin(t * 5) * 2);
        ctx.lineTo(cx - 7, by2 - 22 + Math.sin(t * 5) * 2);
        ctx.lineTo(cx + 7, by2 - 22 + Math.sin(t * 5) * 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // flames
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of g.flames) {
      const k = f.t / f.max;
      const grow = easeOutCubic(clamp((1 - k) * 3.5, 0, 1));
      const fade = clamp(k * 2.2, 0, 1);
      const cx = tileX(f.tx), cy = tileY(f.ty);
      const r = TILE * 0.52 * (0.55 + 0.45 * grow) * (0.85 + 0.15 * Math.sin(t * 40 + f.tx * 3 + f.ty));
      const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      rg.addColorStop(0, `rgba(255, 255, 230, ${0.95 * fade})`);
      rg.addColorStop(0.35, `rgba(255, 200, 80, ${0.85 * fade})`);
      rg.addColorStop(0.7, `rgba(255, 100, 40, ${0.6 * fade})`);
      rg.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // heat haze glow over the arena + rim + sheen
    ctx.save();
    rr(ctx, MX, MY, COLS * TILE, ROWS * TILE, 12);
    ctx.clip();
    glow(ctx, MX + COLS * TILE * (0.2 + 0.05 * Math.sin(t * 0.3)), MY + ROWS * TILE * 0.85, 420, '255,110,50', 0.16);
    glow(ctx, MX + COLS * TILE * 0.85, MY + ROWS * TILE * 0.2, 360, '150,90,255', 0.13);
    ctx.restore();
    ctx.save();
    const rim = ctx.createLinearGradient(MX - 10, MY - 10, MX + COLS * TILE + 10, MY + ROWS * TILE + 10);
    rim.addColorStop(0, '#ffb36b');
    rim.addColorStop(0.35, '#c2401e');
    rim.addColorStop(0.65, '#ff8a4a');
    rim.addColorStop(1, '#8a2a5a');
    ctx.shadowColor = 'rgba(255, 120, 60, .5)';
    ctx.shadowBlur = 18;
    rr(ctx, MX - 10, MY - 10, COLS * TILE + 20, ROWS * TILE + 20, 20);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    sheen(ctx, MX, MY, COLS * TILE, ROWS * TILE, 12, t, { speed: 0.16, strength: 0.07, rgb: '255,200,150' });
    parts.draw(ctx);
  }

  function drawPanel(t: number) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 24, 0, 60);
    tg.addColorStop(0, '#fff8ec');
    tg.addColorStop(0.5, '#ffd9a0');
    tg.addColorStop(1, '#ff5a3a');
    ctx.save();
    ctx.shadowColor = 'rgba(255,120,60,.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = tg;
    ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('💣 BÙM! BÙM!', PX, 56);
    ctx.restore();
    ctx.fillStyle = '#a9b2e6';
    ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('BOMBER ARENA 4 NGƯỜI · 3 MẠNG MỖI NGƯỜI', PX + 2, 78);

    // message box
    glass(ctx, PX, 94, PW, 46, 12, { top: 'rgba(70,40,50,.9)', fill: 'rgba(24,16,30,.86)', bottom: 'rgba(10,8,18,.92)', border: 'rgba(255,170,110,.32)', sheen: t * 0.5 });
    ctx.fillStyle = g.msgT > 0 ? '#ffe9a8' : '#dfe5ff';
    ctx.font = `700 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(g.msgT > 0 ? g.msg : 'Sống sót tới cuối cùng để thắng!', PX + 16, 118);

    // player cards
    for (let i = 0; i < 4; i++) {
      const e = g.ents[i];
      const r: Rect = { x: PX, y: 154 + i * 84, w: PW, h: 72 };
      const out = !e.alive && e.lives <= 0;
      glass(ctx, r.x, r.y, r.w, r.h, 14, {
        top: out ? 'rgba(24,22,34,.6)' : i === 0 ? 'rgba(66,46,64,.94)' : 'rgba(40,32,70,.88)',
        fill: out ? 'rgba(10,10,18,.6)' : i === 0 ? 'rgba(28,20,40,.9)' : 'rgba(16,14,38,.84)',
        bottom: out ? 'rgba(6,6,12,.7)' : 'rgba(8,8,24,.92)',
        border: out ? 'rgba(120,140,255,.12)' : COLORS[i],
        borderW: i === 0 ? 2 : 1.2,
        glow: out || i !== 0 ? undefined : COLORS[i],
        sheen: out ? undefined : t * 0.5 + i * 0.3,
        shadow: 6,
      });
      ctx.save();
      if (out) ctx.globalAlpha = 0.4;
      // avatar
      const ag = ctx.createRadialGradient(r.x + 30, r.y + 28, 2, r.x + 38, r.y + 36, 22);
      ag.addColorStop(0, '#fff');
      ag.addColorStop(0.25, COLORS[i]);
      ag.addColorStop(1, COLORS_D[i]);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(r.x + 38, r.y + 36, 20, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(NAMES[i], r.x + 72, r.y + 28);
      // hearts
      ctx.font = `16px system-ui, sans-serif`;
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = k < Math.max(0, e.lives) ? '#ff5a6e' : 'rgba(255,255,255,.12)';
        ctx.fillText('♥', r.x + 72 + k * 20, r.y + 54);
      }
      // stats
      ctx.textAlign = 'right';
      ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#aeb8e8';
      ctx.fillText(out ? 'Đã bị loại' : `💣 ${e.bombs}   🔥 ${e.blast}   ⚡ ${Math.round((e.speed - 132) / 24) + 1}`, r.x + r.w - 16, r.y + 28);
      ctx.fillStyle = '#6f7ab5';
      ctx.fillText(e.shield ? '🛡 Đang có khiên' : e.invuln > 0 && e.alive ? '✨ Bất tử tạm thời' : '', r.x + r.w - 16, r.y + 54);
      ctx.restore();
    }

    // legend
    glass(ctx, PX, 496, PW, 140, 14, { top: 'rgba(50,32,44,.84)', fill: 'rgba(10,10,26,.76)', bottom: 'rgba(6,6,18,.9)', border: 'rgba(255,170,110,.2)' });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a95c9';
    ctx.font = `700 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('SỨC MẠNH ẨN TRONG THÙNG GỖ', PX + 16, 518);
    const leg: [string, string, string][] = [
      ['💣', 'Thêm bom', '#c69bff'],
      ['🔥', 'Tầm lửa +1', '#ff8a5c'],
      ['⚡', 'Đi nhanh hơn', '#ffe14a'],
      ['🛡', 'Đỡ 1 vụ nổ', '#8fd0ff'],
      ['❤', 'Thêm 1 mạng', '#ff7d9c'],
    ];
    leg.forEach(([ic, name, col], i) => {
      const x = PX + 22 + i * 102;
      ctx.font = `20px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ic, x + 18, 556);
      ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = col;
      ctx.fillText(name, x + 18, 584);
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Điều khiển: WASD / phím mũi tên để đi · Space hoặc Enter để đặt bom.', PX + 16, 618);

    drawButton(ctx, btnNew, '🔄  Ván mới', { hover: inRect(btnNew, st.ptr.x, st.ptr.y), color: ['#7a3a9c', '#b04bd8'], size: 16 });
    drawButton(ctx, btnRules, g.showRules ? '✖  Đóng luật' : '📜  Luật chơi', { hover: inRect(btnRules, st.ptr.x, st.ptr.y), color: ['#3a4160', '#565f86'], size: 16 });
    if (g.showRules) drawRules(t);
  }

  function drawRules(t: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .82)';
    ctx.fillRect(MX - 10, MY - 10, COLS * TILE + 20, ROWS * TILE + 20);
    const r: Rect = { x: MX + 26, y: MY + 24, w: COLS * TILE - 32, h: ROWS * TILE - 48 };
    glass(ctx, r.x, r.y, r.w, r.h, 18, { border: 'rgba(255,170,110,.45)', glow: 'rgba(255,120,60,.2)', shadow: 30 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 25px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('📜 Luật Bùm! Bùm!', r.x + 24, r.y + 44);
    const lines = [
      '• Bạn và 3 máy cùng đấu trong đấu trường. Mỗi người có 3 mạng.',
      '• Đặt bom (Space) để phá thùng gỗ và hạ đối thủ. Bom nổ sau 2,5 giây theo hình chữ thập.',
      '• Bom nổ dây chuyền nếu trúng bom khác. Lửa không xuyên qua tường đá và thùng gỗ.',
      '• Đá thùng có thể rơi sức mạnh: thêm bom, tầm lửa, tốc độ, khiên, thêm mạng.',
      '• Khiên đỡ được 1 vụ nổ. Bị trúng bom khi không có khiên: mất 1 mạng, hồi sinh sau 1,7 giây.',
      '• Tường đá ở viền và các cột chẵn không phá được. Hãy dùng chúng làm chỗ nấp.',
      '• Người cuối cùng còn mạng sẽ thắng. Máy biết né bom, phá thùng, nhặt đồ và săn bạn.',
    ];
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#dfe5ff';
    lines.forEach((l, i) => ctx.fillText(l, r.x + 24, r.y + 90 + i * 34));
    ctx.fillStyle = '#8a95c9';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Chơi vui nhé!', r.x + 24, r.y + r.h - 26);
    ctx.restore();
    void t;
  }

  function drawMenu(t: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .74)';
    ctx.fillRect(0, 0, W, H);
    const pw = 720, ph = 520, x = (W - pw) / 2, y = (H - ph) / 2;
    glass(ctx, x, y, pw, ph, 28, { top: 'rgba(86,44,40,.88)', fill: 'rgba(20,12,20,.84)', bottom: 'rgba(8,6,10,.94)', border: 'rgba(255, 170, 90, .5)', glow: 'rgba(255,120,50,.28)', sheen: t, shadow: 40 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const sh = Math.sin(t * 3) * 3;
    const tg = ctx.createLinearGradient(0, y + 48, 0, y + 104);
    tg.addColorStop(0, '#fff8ec');
    tg.addColorStop(0.5, '#ffd08a');
    tg.addColorStop(1, '#ff4a2a');
    ctx.save();
    ctx.shadowColor = 'rgba(255,110,50,.9)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = tg;
    ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('💣 BÙM! BÙM!', W / 2, y + 100 + sh);
    ctx.restore();
    ctx.fillStyle = '#ffb347';
    ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('BOMBER ARENA', W / 2, y + 136);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Bạn và 3 máy: đặt bom, phá thùng gỗ, nhặt sức mạnh, hạ đối thủ.', W / 2, y + 186);
    ctx.fillText('Mỗi người 3 mạng. Ai trụ lại cuối cùng sẽ thắng.', W / 2, y + 214);
    ctx.fillStyle = '#8a95c9';
    ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('WASD / phím mũi tên: di chuyển   ·   Space / Enter: đặt bom', W / 2, y + 262);
    ctx.fillText(`Số lần bạn vô địch: ${g.wins}`, W / 2, y + 296);
    drawButton(ctx, startBtn, '💥  Vào trận', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#c2401e', '#ff7a3d'], size: 23 });
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Chúc bạn nổ tung đối thủ!', W / 2, y + ph - 28);
    ctx.restore();
  }

  function drawOver() {
    if (g.overT < 0.7) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .74)';
    ctx.fillRect(0, 0, W, H);
    const pw = 620, ph = 380, x = (W - pw) / 2, y = (H - ph) / 2;
    const win = g.winner === 0;
    glass(ctx, x, y, pw, ph, 26, { top: win ? 'rgba(84,62,24,.92)' : 'rgba(64,34,44,.92)', fill: 'rgba(16,12,20,.9)', bottom: 'rgba(6,6,10,.95)', border: win ? 'rgba(255,210,100,.75)' : 'rgba(255,150,100,.45)', glow: win ? 'rgba(255,200,90,.4)' : 'rgba(255,120,60,.2)', shadow: 36 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, win ? '🏆 BẠN VÔ ĐỊCH!' : g.winner > 0 ? `${NAMES[g.winner]} thắng!` : 'Hòa!', W / 2, y + 84, { size: 44, color: win ? '#ffd166' : '#fff', glow: win ? '#ffb020' : '#ff7a3d', blur: 24 });
    ctx.fillStyle = '#9aa6dd';
    ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.winner === 0 ? `Tổng số lần vô địch của bạn: ${g.wins}` : 'Thử lại và trả thù nào!', W / 2, y + 126);
    drawButton(ctx, againBtn, '🔄  Chơi ván mới', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 20 });
    ctx.restore();
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 16, .66)';
    ctx.fillRect(0, 0, W, H);
    const pw = 520, ph = 230, x = (W - pw) / 2, y = (H - ph) / 2;
    glass(ctx, x, y, pw, ph, 24, { top: 'rgba(56,40,30,.92)', fill: 'rgba(16,12,14,.9)', bottom: 'rgba(6,6,8,.95)', border: 'rgba(255,190,110,.55)', glow: 'rgba(255,150,80,.22)', shadow: 30 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    glowText(ctx, '⏸ TẠM DỪNG', W / 2, y + 80, { size: 34, color: '#ffe9b8', glow: '#ff9b45', blur: 16 });
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Nhấn P hoặc Esc để chơi tiếp', W / 2, y + 126);
    ctx.fillText('WASD / mũi tên: di chuyển  ·  Space: đặt bom', W / 2, y + 160);
    ctx.restore();
  }

  const stop = runLoop((dt, t) => {
    // pause toggle (P / Esc) for the real-time match
    if ((st.pressed.has('p') || st.pressed.has('Escape')) && !g.showRules) {
      if (g.phase === 'play') g.phase = 'pause';
      else if (g.phase === 'pause') g.phase = 'play';
    }
    // clicks
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'over') {
        if (g.overT >= 0.7 && inRect(againBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'pause') continue;
      if (inRect(btnNew, c.x, c.y)) {
        newGame();
        break;
      }
      if (inRect(btnRules, c.x, c.y)) {
        g.showRules = !g.showRules;
        sfx.tone(420, 0.05, 'triangle', 0.1);
        break;
      }
    }
    if (g.phase === 'play') update(dt);
    else if (g.phase === 'over') update(dt);

    ctx.save();
    if (g.shake > 0) ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake));
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ffb347', '#ff7a3d', '#ffe14a'], n: 52, seed: 51, rise: 26 });
    if (g.phase === 'menu') {
      drawMenu(t);
    } else {
      drawMap(t);
      drawPanel(t);
      drawOver();
      if (g.phase === 'pause') drawPause();
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.55);
    grain(ctx, W, H, t, 0.5);
    ctx.restore();
    const fire = Math.min(1, g.flames.length / 14);
    const hit = clamp(g.shake / 10, 0, 1);
    fx.render(t, {
      bloom: 0.6 + fire * 0.4 + hit * 0.15,
      chroma: 0.4 + hit * 0.8,
      heat: 0.35 + fire * 0.8,
      flash: hit * 0.14,
      glitch: hit > 0.6 ? 0.12 : 0,
    });
    st.endFrame();
  });
  return () => {
    stop();
    fx.dispose();
    st.destroy();
  };
  void store;
  void lerp;
  void randInt;
}
