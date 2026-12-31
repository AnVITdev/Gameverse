// Free Fire: Survival Island — 16 players, parachute to choose landing point, tiered loot (gun/armor/helmet/ice wall),
// 3 characters have active skills, bullet shields, and 5-phase miniature circle.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../../engine/core';
import {
  HALF, FIGHTER_R, WEAPONS, WEAPON_TIERS, CHARACTERS, ZONE_RADII, ZONE_SHRINK, ZONE_WAIT,
  SurvivalState, Fighter, Pickup, PickupKind, Box, newGame, stepGame, aliveCount, zoneDamage, rankLabel, rankStars,
  beginDrop, landAt,
} from './logic';
import { glass, glowText, vignette } from '../../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { drawAnimeItem, type ItemKind } from '../../../engine/animeItem';
import { npcForGame } from '../../../characters/npc';
import { heroOr } from '../../../characters/active';
import { drawMainChar } from '../../../characters/mainCast';
import { Camera25D } from '../../../engine/cam25d';

const W = 1280, H = 720;

/** Map area to select parachute point */ 
const MAP = { x: W / 2 - 280, y: 78, s: 560 };
const MAP_SC = MAP.s / (HALF * 2);
const CHAR_RECTS: Rect[] = CHARACTERS.map((_, i) => ({ x: W / 2 - 282 + i * 190, y: 200, w: 184, h: 140 }));
const SKILL_BTN: Rect = { x: W / 2 + 36, y: H - 104, w: 80, h: 80 };
const WALL_BTN: Rect = { x: W / 2 + 128, y: H - 104, w: 80, h: 80 };

const PICK_ITEM: Record<PickupKind, ItemKind> = {
  med: 'medkit', gun: 'gun', armor: 'vest', helmet: 'helmet', wall: 'crate',
};

const PICK_STYLE: Record<PickupKind, { bg: string; ring: string; icon: string }> = {
  med: { bg: '#1fa85e', ring: 'rgba(80,240,150,.65)', icon: '✚' },
  gun: { bg: '#3a4c66', ring: 'rgba(255,220,140,.6)', icon: '🔫' },
  armor: { bg: '#2563c9', ring: 'rgba(120,180,255,.65)', icon: '🦺' },
  helmet: { bg: '#6b4bc9', ring: 'rgba(190,160,255,.65)', icon: '🪖' },
  wall: { bg: '#1f7fa8', ring: 'rgba(140,230,255,.65)', icon: '🧊' },
};
const GUN_TIER_COLORS = ['#4a5a72', '#2f7f6a', '#6a45b8', '#b8860b'];

/** Deterministic hashing by cells to spread the same rocks/grass each time */ 
function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('survival');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam25 = new Camera25D(W, H);

  type Phase = 'menu' | 'drop' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newGame(),
    charId: clamp(store.get<number>('survival:char', 0), 0, CHARACTERS.length - 1),
    cam: { x: 0, y: 0 },
    hurt: 0,
    shake: 0,
    hitStop: 0,
    heartT: 0,
    toast: '',
    toastT: 0,
    toastColor: '#7dffb2',
    wins: store.get<number>('survival:wins', 0),
    bestRank: store.get<number>('survival:bestRank', 0),
    newBest: false,
    wantSkill: false,
    wantWall: false,
    dropT: 0,
    overT: 0,
    coarse: typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
  };

  const playBtn: Rect = { x: W / 2 - 165, y: 540, w: 330, h: 64 };
  const againBtn: Rect = { x: W / 2 - 250, y: 514, w: 230, h: 60 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 514, w: 230, h: 60 };

  function toast(text: string, color: string) {
    g.toast = text;
    g.toastT = 2.2;
    g.toastColor = color;
  }

  function start() {
    g.s = newGame();
    g.s.fighters[0].charId = g.charId;
    beginDrop(g.s);
    g.cam.x = g.s.dropX;
    g.cam.y = g.s.dropY;
    g.hurt = 0;
    g.shake = 0;
    g.toast = '';
    g.toastT = 0;
    g.wantSkill = false;
    g.wantWall = false;
    g.dropT = 0;
    g.newBest = false;
    g.overT = 0;
    g.phase = 'drop';
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.12, 'triangle', 0.14, undefined, 0.1);
  }

  function land() {
    const s = g.s;
    landAt(s, s.dropX, s.dropY);
    const p = s.fighters[0];
    g.cam.x = p.x;
    g.cam.y = p.y;
    g.phase = 'play';
    sfx.noise(0.22, 0.16, 420, 0.6);
    sfx.tone(392, 0.1, 'triangle', 0.14, 523);
    toast('🪂 Landed! Grab loot and run into the zone', '#7dffb2');
  }

  function finish(won: boolean) {
    g.phase = 'over';
    g.overT = 0;
    const s = g.s;
    g.newBest = g.bestRank === 0 || s.rank < g.bestRank;
    if (won) {
      g.wins++;
      store.set('survival:wins', g.wins);
    }
    if (g.newBest) {
      g.bestRank = s.rank;
      store.set('survival:bestRank', s.rank);
    }
    recordScore('survival', (won ? 1000 : Math.max(0, 17 - s.rank) * 100) + s.kills * 40);
    if (won) {
      [523, 659, 784, 1047, 1319].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.18, undefined, i * 0.11));
    } else {
      [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.22, 'triangle', 0.18, undefined, i * 0.12));
      sfx.noise(0.3, 0.22, 200, 0.7);
    }
  }

  const inMap = (x: number, y: number) => x >= MAP.x && x <= MAP.x + MAP.s && y >= MAP.y && y <= MAP.y + MAP.s;
  const mapX = (wx: number) => MAP.x + (wx + HALF) * MAP_SC;
  const mapY = (wy: number) => MAP.y + (wy + HALF) * MAP_SC;
  const clampDrop = (v: number) => clamp(v, -HALF + 60, HALF - 60);

  function updateDrop(dt: number) {
    const s = g.s;
    g.dropT += dt;
    if (inMap(st.ptr.x, st.ptr.y)) {
      s.dropX = clampDrop((st.ptr.x - MAP.x) / MAP_SC - HALF);
      s.dropY = clampDrop((st.ptr.y - MAP.y) / MAP_SC - HALF);
    }
    const k = st.keys;
    let dx = 0, dy = 0;
    if (k.has('a') || k.has('ArrowLeft')) dx -= 1;
    if (k.has('d') || k.has('ArrowRight')) dx += 1;
    if (k.has('w') || k.has('ArrowUp')) dy -= 1;
    if (k.has('s') || k.has('ArrowDown')) dy += 1;
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      s.dropX = clampDrop(s.dropX + (dx / l) * 900 * dt);
      s.dropY = clampDrop(s.dropY + (dy / l) * 900 * dt);
    }
  }

  const stop = runLoop((dt, t) => {
    // ---------- controls + updates ----------
    if (g.phase === 'play') {
      if (st.pressed.has('p')) {
        g.phase = 'pause';
        sfx.tone(300, 0.06, 'sine', 0.1);
      } else if (g.hitStop <= 0) {
        const k = st.keys;
        let mx = 0, my = 0;
        if (k.has('a') || k.has('ArrowLeft')) mx -= 1;
        if (k.has('d') || k.has('ArrowRight')) mx += 1;
        if (k.has('w') || k.has('ArrowUp')) my -= 1;
        if (k.has('s') || k.has('ArrowDown')) my += 1;
        const shoot = k.has(' ') || st.ptr.down;
        const skill = st.pressed.has('e') || g.wantSkill;
        const wall = st.pressed.has('f') || g.wantWall;
        g.wantSkill = false;
        g.wantWall = false;
        const ev = stepGame(g.s, dt, { mx, my, shoot, skill, wall });
        const p = g.s.fighters[0];
        if (ev.playerShot) {
          sfx.tone(700, 0.05, 'square', 0.055, 260);
          const w = WEAPONS[p.weapon];
          parts.burst(p.x + Math.cos(p.angle) * 28, p.y + Math.sin(p.angle) * 28, 3, {
            colors: [w.color, '#fff'], speed: 150, size: 3, life: 0.16, angle: p.angle, spread: 0.5,
          });
        }
        if (ev.playerHit) sfx.tone(1150, 0.05, 'triangle', 0.09, 760);
        if (ev.playerHurt) {
          g.hitStop = Math.max(g.hitStop, 0.06);
          g.hurt = 0.26;
          g.shake = Math.max(g.shake, 0.16);
          sfx.noise(0.08, 0.16, 500, 0.8);
          sfx.tone(190, 0.09, 'square', 0.1, 120);
          parts.burst(p.x, p.y, 8, { colors: ['#ff6b6b', '#ffb3b3'], speed: 180, size: 3.6, life: 0.35 });
        }
        if (ev.playerKilled) {
          g.hitStop = Math.max(g.hitStop, 0.1);
          const kf = g.s.feed[0];
          toast(kf ? kf.text : 'Kill!', '#7dffb2');
          sfx.tone(880, 0.08, 'triangle', 0.13, 1320);
          sfx.tone(1320, 0.1, 'triangle', 0.11, undefined, 0.08);
        }
        if (ev.picked === 'med') {
          toast('💚 Medkit: heals 35 HP', '#7dffb2');
          sfx.tone(660, 0.09, 'triangle', 0.13, 990);
        } else if (ev.picked === 'gun') {
          const w = WEAPONS[p.weapon];
          toast(`🔫 ${w.name} · tier ${WEAPON_TIERS[p.weapon]}`, '#ffe27a');
          sfx.tone(523, 0.09, 'triangle', 0.13, 784);
          sfx.tone(784, 0.11, 'triangle', 0.12, undefined, 0.09);
        } else if (ev.picked === 'armor') {
          toast('🦺 Armor: absorbs 50% bullet damage', '#8fd3ff');
          sfx.tone(494, 0.09, 'triangle', 0.13, 740);
        } else if (ev.picked === 'helmet') {
          toast('🪖 Helmet: reduces bullet damage', '#b9a6ff');
          sfx.tone(560, 0.09, 'triangle', 0.13, 840);
        } else if (ev.picked === 'wall') {
          toast('🧊 Ice Wall: press F to place behind you', '#8fe6ff');
          sfx.tone(620, 0.08, 'sine', 0.13, 930);
        }
        if (ev.skillUsed) {
          const ch = CHARACTERS[clamp(p.charId, 0, CHARACTERS.length - 1)];
          toast(`✨ ${ch.skill}!`, ch.color);
          sfx.tone(ch.id === 'chrono' ? 330 : 440, 0.2, 'triangle', 0.15, ch.id === 'chrono' ? 660 : 880);
          parts.burst(p.x, p.y, 14, { colors: [ch.color, '#ffffff'], speed: 220, size: 4, life: 0.5 });
        }
        if (ev.wallUsed) {
          sfx.tone(520, 0.12, 'sine', 0.14, 360);
          parts.burst(p.x - Math.cos(p.angle) * 76, p.y - Math.sin(p.angle) * 76, 10, { colors: ['#bfefff', '#ffffff'], speed: 160, size: 3.4, life: 0.4 });
        }
        if (ev.phaseUp) {
          toast('🟣 The zone is shrinking! Run inside', '#c9a7ff');
          sfx.tone(330, 0.3, 'sine', 0.12, 220);
        }
        if (ev.zoneHit && !ev.playerHurt) {
          g.hurt = Math.max(g.hurt, 0.1);
        }
        if (g.s.over) finish(g.s.won);
      }
    } else if (g.phase === 'drop') {
      updateDrop(dt);
      if (st.pressed.has(' ') || st.pressed.has('Enter')) land();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ')) g.phase = 'play';
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'over') {
      g.overT += dt;
      if (st.pressed.has('r') || st.pressed.has(' ') || st.pressed.has('Enter')) start();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }
    if (g.phase === 'play' && st.pressed.has('Escape')) g.phase = 'menu';

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        CHAR_RECTS.forEach((r, i) => {
          if (inRect(r, c.x, c.y)) {
            g.charId = i;
            store.set('survival:char', i);
            sfx.tone(440 + i * 90, 0.08, 'triangle', 0.12);
          }
        });
        if (inRect(playBtn, c.x, c.y)) start();
      } else if (g.phase === 'drop') {
        if (inMap(c.x, c.y)) {
          g.s.dropX = clampDrop((c.x - MAP.x) / MAP_SC - HALF);
          g.s.dropY = clampDrop((c.y - MAP.y) / MAP_SC - HALF);
          land();
        }
      } else if (g.phase === 'play') {
        if (inRect(SKILL_BTN, c.x, c.y)) g.wantSkill = true;
        else if (inRect(WALL_BTN, c.x, c.y)) g.wantWall = true;
      } else if (g.phase === 'pause') {
        g.phase = 'play';
      } else if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    // Camera follows the player
    const pl = g.s.fighters[0];
    const lerpK = 1 - Math.pow(0.001, dt);
    g.cam.x += (pl.x + Math.cos(pl.angle) * 70 - g.cam.x) * lerpK;
    g.cam.y += (pl.y + Math.sin(pl.angle) * 70 - g.cam.y) * lerpK;
    cam25.x = g.cam.x; cam25.y = g.cam.y;
    cam25.update(dt);
    if (g.shake > 0) cam25.shake(g.shake);
    if (g.hurt > 0) g.hurt = Math.max(0, g.hurt - dt);
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.toastT > 0) g.toastT = Math.max(0, g.toastT - dt);
    if (g.hitStop > 0) g.hitStop = Math.max(0, g.hitStop - dt);
    const _p = g.s.fighters[0];
    if (_p && _p.hp > 0 && _p.hp < 35) {
      g.heartT -= dt;
      if (g.heartT <= 0) { g.heartT = 0.8; sfx.tone(90, 0.08, 'sine', 0.08, 70); }
    } else g.heartT = 0;
    parts.update(dt);

    // ---------- draw ----------
    if (g.phase === 'play' || g.phase === 'pause' || g.phase === 'over') {
      ctx.save();
      ctx.rotate(cam25.roll);
      ctx.translate(cam25.shakeX, cam25.shakeY);
      if (g.shake > 0) {
        const kk = g.shake / 0.16;
        ctx.translate((Math.random() - 0.5) * 12 * kk, (Math.random() - 0.5) * 10 * kk);
      }
      drawWorld(t);
      ctx.restore();
    } else {
      ctx.fillStyle = '#081c2c';
      ctx.fillRect(0, 0, W, H);
    }

    if (g.phase === 'play' || g.phase === 'pause') drawHud(t);
    if (g.phase === 'pause') drawPause(t);
    if (g.phase === 'menu') drawMenu(t);
    if (g.phase === 'drop') drawDrop(t);
    if (g.phase === 'over') drawOver(t);
    // red border when hit
    if (g.hurt > 0) {
      const gr = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 720);
      const a = clamp(g.hurt / 0.26, 0, 1) * 0.5;
      gr.addColorStop(0, 'rgba(255,40,60,0)');
      gr.addColorStop(1, `rgba(255,40,60,${a})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.36);
    st.endFrame();
  });

  const sx = (x: number) => x - g.cam.x + W / 2;
  const sy = (y: number) => y - g.cam.y + H / 2;

  function drawHouse(o: Box, ox: number, oy: number, sc: number) {
    const x = ox + (o.x + HALF) * sc, y = oy + (o.y + HALF) * sc;
    const w = o.w * sc, h = o.h * sc;
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    rr(ctx, x + 5, y + 8, w, h, 10);
    ctx.fill();
    const gr = ctx.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, '#2c4466');
    gr.addColorStop(1, '#1a2c46');
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,200,255,.4)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,210,255,.14)';
    ctx.lineWidth = 2;
    for (let k = 18; k < w; k += 22) {
      ctx.beginPath();
      ctx.moveTo(x + k, y + 6);
      ctx.lineTo(x + k, y + h - 6);
      ctx.stroke();
    }
    rr(ctx, x + 8, y + 8, Math.max(4, w - 16), 9, 4.5);
    ctx.fillStyle = 'rgba(180,225,255,.18)';
    ctx.fill();
  }

  function drawWorld(t: number) {
    const s = g.s;
    const cx = g.cam.x, cy = g.cam.y;
    // island background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0c2a3c');
    bg.addColorStop(0.5, '#103448');
    bg.addColorStop(1, '#081c2c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // background grid + cell pattern
    const cell = 160;
    const x0 = Math.floor((cx - W / 2) / cell) - 1;
    const x1 = Math.floor((cx + W / 2) / cell) + 1;
    const y0 = Math.floor((cy - H / 2) / cell) - 1;
    const y1 = Math.floor((cy + H / 2) / cell) + 1;
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const h = hash2(gx, gy);
        const px = sx(gx * cell), py = sy(gy * cell);
        if ((gx + gy) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,.025)';
          ctx.fillRect(px, py, cell, cell);
        }
        if (h < 0.32) {
          // bush
          const bx = px + 30 + hash2(gx + 7, gy) * 100;
          const by = py + 30 + hash2(gx, gy + 5) * 100;
          ctx.fillStyle = 'rgba(64,150,120,.32)';
          for (const [dx2, dy2, r] of [[0, 0, 16], [14, -6, 13], [-12, 4, 12]]) {
            ctx.beginPath();
            ctx.arc(bx + dx2, by + dy2, r, 0, TAU);
            ctx.fill();
          }
        } else if (h < 0.5) {
          // stone
          const bx = px + 24 + hash2(gx + 3, gy + 9) * 110;
          const by = py + 24 + hash2(gx + 11, gy) * 110;
          ctx.fillStyle = 'rgba(150,175,200,.2)';
          ctx.beginPath();
          ctx.ellipse(bx, by, 18, 11, h * 3, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = 'rgba(140,200,255,.06)';
    ctx.lineWidth = 1.5;
    for (let gx = x0; gx <= x1 + 1; gx++) {
      ctx.beginPath();
      ctx.moveTo(sx(gx * cell), 0);
      ctx.lineTo(sx(gx * cell), H);
      ctx.stroke();
    }
    for (let gy = y0; gy <= y1 + 1; gy++) {
      ctx.beginPath();
      ctx.moveTo(0, sy(gy * cell));
      ctx.lineTo(W, sy(gy * cell));
      ctx.stroke();
    }
    // edge of the island
    ctx.strokeStyle = 'rgba(120,220,255,.35)';
    ctx.lineWidth = 6;
    ctx.setLineDash([26, 18]);
    ctx.strokeRect(sx(-HALF), sy(-HALF), HALF * 2, HALF * 2);
    ctx.setLineDash([]);

    // bulletproof house / stone wall — 2.5D block: front wall + door + ice roof, draw far → near
    const obs = s.obstacles.filter((o) => {
      const hx = sx(o.x), hy = sy(o.y);
      return !(hx > W + 160 || hx + o.w + 24 < -160 || hy > H + 160 || hy + o.h < -160);
    });
    obs.sort((a, b) => a.y - b.y);
    for (const o of obs) {
      const x = sx(o.x), y = sy(o.y), w = o.w, h = o.h;
      const Hw = Math.round(26 + Math.min(10, w * 0.05));
      ctx.save();
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.32)';
      rr(ctx, x + 7, y + 9, w, h, 10);
      ctx.fill();
      // front wall
      const wg = ctx.createLinearGradient(0, y + h - Hw, 0, y + h);
      wg.addColorStop(0, '#3a5c88');
      wg.addColorStop(1, '#16273e');
      ctx.fillStyle = wg;
      ctx.fillRect(x, y + h - Hw, w, Hw);
      ctx.strokeStyle = 'rgba(150,200,255,.5)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(x, y + h - Hw, w, Hw);
      // door + bright window
      ctx.fillStyle = '#0f1c30';
      rr(ctx, x + w * 0.42, y + h - Hw * 0.78, w * 0.16, Hw * 0.78, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,224,150,.85)';
      rr(ctx, x + w * 0.14, y + h - Hw * 0.74, w * 0.16, Hw * 0.34, 2);
      ctx.fill();
      rr(ctx, x + w * 0.7, y + h - Hw * 0.74, w * 0.16, Hw * 0.34, 2);
      ctx.fill();
      // Ice roof: wide lower edge (porch), short upper edge
      const eaveY = y + h + 5 - Hw, ridgeY = y + h * 0.3 - Hw - 10;
      const rg = ctx.createLinearGradient(x, ridgeY, x, eaveY);
      rg.addColorStop(0, '#9cc8ee');
      rg.addColorStop(0.55, '#5b86b4');
      rg.addColorStop(1, '#2f4d72');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(x - 6, eaveY);
      ctx.lineTo(x + w + 6, eaveY);
      ctx.lineTo(x + w - 8, ridgeY);
      ctx.lineTo(x + 8, ridgeY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,225,255,.65)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // roof groove + bright roof
      ctx.strokeStyle = 'rgba(220,240,255,.25)';
      ctx.lineWidth = 1.6;
      for (let k = 1; k < 3; k++) {
        const yy = ridgeY + ((eaveY - ridgeY) * k) / 3;
        const inset = 6 * (1 - k / 3) + 2;
        ctx.beginPath();
        ctx.moveTo(x - 4 + inset, yy);
        ctx.lineTo(x + w + 4 - inset, yy);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(235,250,255,.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 8, ridgeY);
      ctx.lineTo(x + w - 8, ridgeY);
      ctx.stroke();
      ctx.restore();
    }

    // area outside the circle
    const z = s.zone;
    const zx = sx(0), zy = sy(0), zr = z.r;
    const outside = clamp(1 - z.r / (HALF * 1.2), 0, 1);
    ctx.fillStyle = `rgba(96,36,170,${0.34 + outside * 0.1})`;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(zx, zy, Math.max(1, zr), 0, TAU, true);
    ctx.fill('evenodd');
    // Damage-causing area: lightly crossed
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(zx, zy, Math.max(1, zr), 0, TAU, true);
    ctx.clip('evenodd');
    ctx.strokeStyle = 'rgba(220,160,255,.1)';
    ctx.lineWidth = 2;
    for (let k = -H; k < W + H; k += 26) {
      const ox = ((t * 18) % 26);
      ctx.beginPath();
      ctx.moveTo(k + ox, 0);
      ctx.lineTo(k + ox - H, H);
      ctx.stroke();
    }
    ctx.restore();

    // next circle (blurred)
    if (!z.shrinking && !z.done) {
      const nextR = ZONE_RADII[Math.min(ZONE_RADII.length - 1, z.stage + 1)];
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.arc(zx, zy, Math.max(1, nextR), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // current ring border
    ctx.save();
    ctx.strokeStyle = z.shrinking ? 'rgba(255,120,220,.95)' : 'rgba(110,220,255,.9)';
    ctx.shadowColor = z.shrinking ? 'rgba(255,90,220,.9)' : 'rgba(80,200,255,.9)';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 5;
    ctx.setLineDash([20, 14]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath();
    ctx.arc(zx, zy, Math.max(1, zr), 0, TAU);
    ctx.stroke();
    ctx.restore();

    // pick up
    for (const p of s.pickups) drawPickup(p, t);
    // ice wall
    for (const w of s.walls) {
      const x = sx(w.x), y = sy(w.y);
      const a = w.t < 3 ? 0.55 + 0.35 * Math.sin(t * 12) : 0.95;
      ctx.save();
      ctx.globalAlpha = a;
      rr(ctx, x, y, w.w, w.h, 10);
      ctx.fillStyle = 'rgba(140,225,255,.42)';
      ctx.fill();
      ctx.strokeStyle = '#bfefff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.beginPath();
      ctx.moveTo(x + w.w * 0.5, y + 12);
      ctx.lineTo(x + w.w - 12, y + w.h * 0.5);
      ctx.lineTo(x + w.w * 0.5, y + w.h - 12);
      ctx.lineTo(x + 12, y + w.h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // bullet
    ctx.save();
    ctx.lineCap = 'round';
    for (const b of s.bullets) {
      const bx = sx(b.x), by = sy(b.y);
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(bx - b.vx * 0.02, by - b.vy * 0.02);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    ctx.restore();
    // competitor
    for (const f of s.fighters) {
      if (!f.alive) continue;
      drawFighter(f, t);
    }
    parts.draw(ctx, true);
  }

  function drawPickup(p: Pickup, t: number) {
    const x = sx(p.x), y = sy(p.y);
    if (x < -60 || x > W + 60 || y < -60 || y > H + 60) return;
    const bob = Math.sin(t * 4 + p.id) * 4;
    const style = PICK_STYLE[p.kind];
    const tier = clamp(p.tier ?? 1, 0, 3);
    ctx.save();
    ctx.translate(x, y + bob);
    // light ring
    ctx.strokeStyle = style.ring;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(t * 5 + p.id) * 3, 0, TAU);
    ctx.stroke();
    drawAnimeItem(ctx, PICK_ITEM[p.kind], 0, 0, 42, {
      t,
      rarity: tier,
      color: p.kind === 'gun' ? GUN_TIER_COLORS[tier] : undefined,
      shadow: false,
    });
    // rank items (armor / helmet / gun)
    if (p.kind === 'armor' || p.kind === 'helmet' || (p.kind === 'gun' && tier > 0)) {
      for (let k = 0; k < tier; k++) {
        ctx.fillStyle = p.kind === 'gun' ? '#ffe27a' : '#ffffff';
        ctx.beginPath();
        ctx.arc(-((tier - 1) * 4) + k * 8, -28, 2.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFighter(f: Fighter, t: number) {
    const x = sx(f.x), y = sy(f.y);
    if (x < -90 || x > W + 90 || y < -90 || y > H + 90) return;
    const isP = f.id === 0;
    const flash = f.hitFlash > 0;
    ctx.save();
    ctx.translate(x, y);
    // ball
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 22, 9, 0, 0, TAU);
    ctx.fill();
    // player anklet
    if (isP) {
      ctx.strokeStyle = 'rgba(61,245,255,.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -t * 20;
      ctx.beginPath();
      ctx.arc(0, 0, FIGHTER_R + 10, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // skill shield
    if (f.shield > 0) {
      ctx.strokeStyle = 'rgba(130,235,255,.9)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, FIGHTER_R + 6, 0, TAU);
      ctx.stroke();
    }
    // gun
    ctx.save();
    ctx.rotate(f.angle);
    ctx.fillStyle = '#dbe7ff';
    rr(ctx, 8, -5, 34, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#8fa5cc';
    rr(ctx, 30, -4, 12, 8, 3);
    ctx.fill();
    ctx.restore();
    // anime characters
    const presetBase = ANIME_PRESETS.find((pp) => pp.id === 'survival-hero')!;
    const specBase = f.id === 0 ? heroOr(presetBase) : npcForGame('survival', f.id);
    const charColors = isP ? { outfit: f.hue, outfit2: '#1a3a2e', accent: '#6affd6', hair: '#ff3a6a' } : { outfit: f.hue, outfit2: '#2a1a1a', accent: '#fca5a5', hair: '#1a1a1a' };
    const spec = { ...specBase, id: 'survival-fighter-' + f.id, colors: { ...specBase.colors!, ...charColors } };
    const facing = Math.cos(f.angle) >= 0 ? 'right' : 'left';
    if (!(isP && drawMainChar(ctx, 'idle', 0, 0, FIGHTER_R * 2.6, facing, t))) {
      drawAnimeChar(ctx, spec, 0, 0, FIGHTER_R * 2.6, { pose: 'idle', facing, t, cache: false });
    }
    // Helmet: light purple brim
    if (f.helmet > 0) {
      ctx.strokeStyle = 'rgba(200,170,255,.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, FIGHTER_R - 4, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    // health bar + armor + name (drawn without rotation)
    const bw = 52, bh = 7, by = -FIGHTER_R - 18;
    rr(ctx, -bw / 2, by, bw, bh, 3.5);
    ctx.fillStyle = 'rgba(4,8,18,.82)';
    ctx.fill();
    const hpK = clamp(f.hp / f.maxHp, 0, 1);
    ctx.fillStyle = hpK > 0.55 ? '#5fe08a' : hpK > 0.28 ? '#ffd166' : '#ff6b6b';
    rr(ctx, -bw / 2 + 1.5, by + 1.5, Math.max(0, (bw - 3) * hpK), bh - 3, 2);
    ctx.fill();
    if (f.armorMax > 0 && f.armor > 0) {
      rr(ctx, -bw / 2, by + bh + 2, bw, 4, 2);
      ctx.fillStyle = 'rgba(4,8,18,.82)';
      ctx.fill();
      ctx.fillStyle = '#59b7ff';
      rr(ctx, -bw / 2 + 1, by + bh + 3, Math.max(0, (bw - 2) * clamp(f.armor / f.armorMax, 0, 1)), 2, 1);
      ctx.fill();
    }
    if (f.shield > 0) {
      rr(ctx, -bw / 2, by + bh + 8, bw, 4, 2);
      ctx.fillStyle = 'rgba(4,8,18,.82)';
      ctx.fill();
      ctx.fillStyle = '#9fe8ff';
      rr(ctx, -bw / 2 + 1, by + bh + 9, Math.max(0, (bw - 2) * clamp(f.shield / 60, 0, 1)), 2, 1);
      ctx.fill();
    }
    ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2,6,14,.85)';
    ctx.strokeText(isP ? 'YOU' : f.name, 0, by - 8);
    ctx.fillStyle = isP ? '#aef7ff' : '#ffe2c9';
    ctx.fillText(isP ? 'YOU' : f.name, 0, by - 8);
    ctx.restore();
  }

  // ---------- HUD ----------
  function plate(x: number, y: number, w: number, h: number, r = 14) {
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(6,12,26,.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,200,255,.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawActionBtns() {
    const p = g.s.fighters[0];
    const ch = CHARACTERS[clamp(p.charId, 0, CHARACTERS.length - 1)];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // character skills
    const r = SKILL_BTN;
    rr(ctx, r.x, r.y, r.w, r.h, 20);
    ctx.fillStyle = 'rgba(6,12,26,.94)';
    ctx.fill();
    ctx.strokeStyle = p.skillCd > 0 ? 'rgba(150,200,255,.25)' : ch.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.globalAlpha = p.skillCd > 0 ? 0.45 : 1;
    ctx.font = `34px system-ui, sans-serif`;
    ctx.fillText(ch.emoji, r.x + r.w / 2, r.y + r.h / 2 - 8);
    ctx.globalAlpha = 1;
    ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillText('E', r.x + r.w / 2, r.y + r.h - 13);
    if (p.skillCd > 0) {
      const k = clamp(p.skillCd / ch.cd, 0, 1);
      rr(ctx, r.x, r.y, r.w, r.h * k, 20);
      ctx.fillStyle = 'rgba(4,8,18,.7)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${Math.ceil(p.skillCd)}`, r.x + r.w / 2, r.y + r.h / 2 - 4);
    }
    // ice wall
    const w = WALL_BTN;
    rr(ctx, w.x, w.y, w.w, w.h, 20);
    ctx.fillStyle = 'rgba(6,12,26,.94)';
    ctx.fill();
    ctx.strokeStyle = p.walls > 0 ? 'rgba(140,230,255,.85)' : 'rgba(150,200,255,.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.globalAlpha = p.walls > 0 ? 1 : 0.4;
    ctx.font = `30px system-ui, sans-serif`;
    ctx.fillText('🧊', w.x + w.w / 2, w.y + w.h / 2 - 8);
    ctx.globalAlpha = 1;
    ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillText('F', w.x + w.w / 2, w.y + w.h - 13);
    ctx.textAlign = 'right';
    ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = p.walls > 0 ? '#ffe27a' : '#7c8aa3';
    ctx.fillText(`×${p.walls}`, w.x + w.w - 10, w.y + 18);
    ctx.restore();
  }

  function drawHud(t: number) {
    const s = g.s;
    const p = s.fighters[0];
    const alive = aliveCount(s);
    const z = s.zone;
    ctx.save();
    ctx.textBaseline = 'middle';

    // top left: number of people alive
    plate(20, 16, 292, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 21px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`👥 Alive  ${alive}/${s.fighters.length}`, 40, 45);

    // top middle: circle
    plate(W / 2 - 205, 16, 410, 56);
    const zTxt = z.done ? '🟣 Final zone' : z.shrinking ? `🟣 Zone shrinking: ${Math.ceil(z.shrink)}s` : `🟣 Zone shrinks in ${Math.ceil(z.wait)}s`;
    ctx.textAlign = 'center';
    ctx.fillStyle = z.shrinking ? '#ffb3f0' : '#d9e8ff';
    ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(zTxt, W / 2, 38);
    // round progress bar
    const prog = z.done ? 1 : z.shrinking ? 1 - z.shrink / ZONE_SHRINK : 1 - z.wait / ZONE_WAIT;
    rr(ctx, W / 2 - 170, 55, 340, 7, 3.5);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill();
    ctx.fillStyle = z.shrinking ? '#ff7ae0' : '#7fd8ff';
    rr(ctx, W / 2 - 170, 55, Math.max(3, 340 * clamp(prog, 0, 1)), 7, 3.5);
    ctx.fill();

    // upper right: kill + now
    plate(W - 330, 16, 310, 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`💀 Kills ${s.kills}   ⏱ ${fmtTime(s.time)}`, W - 40, 45);

    // event stream
    ctx.textAlign = 'right';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    s.feed.forEach((line, i) => {
      const a = clamp(line.t / 0.6, 0, 1);
      const y = 96 + i * 30;
      ctx.globalAlpha = a;
      const tw = ctx.measureText(line.text).width;
      rr(ctx, W - 30 - tw - 18, y - 15, tw + 24, 28, 10);
      ctx.fillStyle = 'rgba(6,12,26,.72)';
      ctx.fill();
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, W - 36, y);
    });
    ctx.globalAlpha = 1;

    // middle toast on top
    if (g.toastT > 0) {
      const a = clamp(g.toastT / 0.4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(g.toast).width;
      plate(W / 2 - tw / 2 - 26, 92, tw + 52, 46, 16);
      ctx.textAlign = 'center';
      ctx.fillStyle = g.toastColor;
      ctx.fillText(g.toast, W / 2, 116);
      ctx.globalAlpha = 1;
    }

    // bottom left: health + armor + gun
    plate(20, H - 116, 400, 96);
    const hpK = clamp(p.hp / p.maxHp, 0, 1);
    rr(ctx, 36, H - 94, 250, 24, 12);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
    ctx.fillStyle = hpK > 0.55 ? '#43e08a' : hpK > 0.28 ? '#ffd166' : '#ff5d6c';
    rr(ctx, 36, H - 94, Math.max(10, 250 * hpK), 24, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4,8,18,.85)';
    ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    const hpTxt = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp} ❤`;
    ctx.strokeText(hpTxt, 161, H - 81);
    ctx.fillText(hpTxt, 161, H - 81);
    // armor bar
    rr(ctx, 36, H - 66, 250, 8, 4);
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.fill();
    if (p.armorMax > 0 && p.armor > 0) {
      ctx.fillStyle = '#59b7ff';
      rr(ctx, 36, H - 66, Math.max(6, 250 * clamp(p.armor / p.armorMax, 0, 1)), 8, 4);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fd3ff';
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🦺 ${Math.ceil(p.armor)}${p.helmet > 0 ? `  🪖 tier ${p.helmet}` : ''}${p.shield > 0 ? `  🛡 ${Math.ceil(p.shield)}` : ''}`, 36, H - 46);
    ctx.fillStyle = '#ffe27a';
    ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🔫 ${WEAPONS[p.weapon].name}`, 36, H - 30);
    if (z.r * z.r < p.x * p.x + p.y * p.y) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffb3f0';
      ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`⚠ Outside the zone: -${zoneDamage(z.stage).toFixed(1)} HP/s`, 412, H - 30);
    }

    drawActionBtns();

    // Initial control suggestion: place above health panel, do not overlap any HUD
    if (s.time < 7) {
      const hint = g.coarse
        ? 'E skill · F ice wall · tap to shoot (auto-aims nearest target)'
        : 'WASD run · Space/mouse shoot · E skill · F ice wall (auto-aims nearest target)';
      ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(hint).width;
      plate(W / 2 - tw / 2 - 22, H - 176, tw + 44, 44, 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f1ff';
      ctx.fillText(hint, W / 2, H - 153);
    }

    drawMinimap(t);
    ctx.restore();
  }

  function drawMinimap(_t: number) {
    const s = g.s;
    const size = 164, mx = W - size - 24, my = H - size - 24;
    plate(mx, my, size, size, 16);
    const cx = mx + size / 2, cy = my + size / 2;
    const sc = (size / 2 - 10) / HALF;
    ctx.save();
    // island
    rr(ctx, cx - HALF * sc, cy - HALF * sc, HALF * 2 * sc, HALF * 2 * sc, 8);
    ctx.fillStyle = 'rgba(40,110,120,.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,200,255,.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // home
    ctx.fillStyle = 'rgba(170,215,255,.32)';
    for (const o of s.obstacles) {
      ctx.fillRect(cx + o.x * sc, cy + o.y * sc, Math.max(2, o.w * sc), Math.max(2, o.h * sc));
    }
    // circle
    ctx.strokeStyle = s.zone.shrinking ? '#ff7ae0' : '#6fd8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, s.zone.r * sc), 0, TAU);
    ctx.stroke();
    if (!s.zone.shrinking && !s.zone.done) {
      const nr = ZONE_RADII[Math.min(ZONE_RADII.length - 1, s.zone.stage + 1)];
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, nr * sc), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // score the player
    for (const f of s.fighters) {
      if (!f.alive) continue;
      const fx = cx + f.x * sc, fy = cy + f.y * sc;
      ctx.fillStyle = f.id === 0 ? '#3df5ff' : '#ff6b6b';
      ctx.beginPath();
      ctx.arc(fx, fy, f.id === 0 ? 4 : 2.5, 0, TAU);
      ctx.fill();
      if (f.id === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,20,.58)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, 300, 62, 680, 596, 26, {
      top: 'rgba(24,72,96,.92)', fill: 'rgba(8,20,32,.93)', bottom: 'rgba(4,10,18,.97)',
      border: 'rgba(110,220,255,.6)', glow: 'rgba(60,180,255,.3)', sheen: t, shadow: 46,
    });
    glowText(ctx, '🔥 FREE FIRE: SURVIVAL ISLAND', W / 2, 126, { size: 42, color: '#eafcff', glow: '#3dd2ff', blur: 26 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe9ff';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('16 players · parachute to pick landing spot · tiered loot · character skills', W / 2, 166);

    // 3 character cards
    CHARACTERS.forEach((ch, i) => {
      const r = CHAR_RECTS[i];
      const on = i === g.charId;
      rr(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.fillStyle = on ? 'rgba(60,150,190,.3)' : 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = on ? ch.color : 'rgba(255,255,255,.16)';
      ctx.lineWidth = on ? 3 : 1.5;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = ch.color;
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(ch.emoji, r.x + 14, r.y + 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(ch.name, r.x + 56, r.y + 32);
      ctx.fillStyle = ch.color;
      ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(ch.skill, r.x + 14, r.y + 64);
      ctx.fillStyle = '#c3d6ee';
      ctx.font = `600 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      const lines = wrapText(ctx, ch.desc, r.w - 28);
      lines.slice(0, 2).forEach((ln, k) => ctx.fillText(ln, r.x + 14, r.y + 88 + k * 19));
      ctx.fillStyle = '#8fa9c9';
      ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Cooldown ${ch.cd}s`, r.x + 14, r.y + r.h - 12);
    });

    // information box
    rr(ctx, W / 2 - 282, 354, 564, 74, 16);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `700 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('WASD run · Space/mouse shoot · E skill · F place ice wall', W / 2, 378);
    ctx.fillStyle = '#b9cdea';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Pick your drop spot · bulletproof buildings · 5-phase shrinking zone', W / 2, 406);

    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Champion: ${g.wins} times${g.bestRank ? `   ·   Best rank: #${g.bestRank}/16` : ''}`, W / 2, 466);
    drawButton(ctx, playBtn, '▶  DROP ONTO THE ISLAND', { hover: inRect(playBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#27c7d8'], size: 25 });
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / Enter to start · P pause · Esc for menu', W / 2, 632);
    ctx.restore();
  }

  function drawDrop(t: number) {
    const s = g.s;
    ctx.fillStyle = 'rgba(4,8,20,.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eafcff';
    ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🪂 CHOOSE LANDING SPOT', W / 2, 36);

    // map frame
    rr(ctx, MAP.x - 12, MAP.y - 12, MAP.s + 24, MAP.s + 24, 20);
    ctx.fillStyle = 'rgba(6,14,28,.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,200,255,.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // sea ​​+ island
    const gr = ctx.createLinearGradient(MAP.x, MAP.y, MAP.x + MAP.s, MAP.y + MAP.s);
    gr.addColorStop(0, '#0c2a3c');
    gr.addColorStop(1, '#08202e');
    rr(ctx, MAP.x, MAP.y, MAP.s, MAP.s, 12);
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.save();
    rr(ctx, MAP.x, MAP.y, MAP.s, MAP.s, 12);
    ctx.clip();
    // net
    ctx.strokeStyle = 'rgba(140,200,255,.08)';
    ctx.lineWidth = 1;
    for (let k = 0; k <= 8; k++) {
      const px = MAP.x + (MAP.s / 8) * k;
      ctx.beginPath(); ctx.moveTo(px, MAP.y); ctx.lineTo(px, MAP.y + MAP.s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(MAP.x, px); ctx.lineTo(MAP.x + MAP.s, px); ctx.stroke();
    }
    // edge of the island
    rr(ctx, MAP.x, MAP.y, MAP.s, MAP.s, 12);
    ctx.strokeStyle = 'rgba(120,220,255,.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // first circle
    ctx.strokeStyle = 'rgba(110,220,255,.8)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(MAP.x + MAP.s / 2, MAP.y + MAP.s / 2, ZONE_RADII[0] * MAP_SC, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // home
    for (const o of s.obstacles) drawHouse(o, MAP.x, MAP.y, MAP_SC);
    // response point
    const dx = mapX(s.dropX), dy = mapY(s.dropY);
    const pulse = 18 + Math.sin(t * 6) * 5;
    ctx.strokeStyle = 'rgba(125,255,178,.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dx, dy, pulse, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125,255,178,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dx - 34, dy); ctx.lineTo(dx + 34, dy);
    ctx.moveTo(dx, dy - 34); ctx.lineTo(dx, dy + 34);
    ctx.stroke();
    ctx.font = `30px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🪂', dx, dy - 2);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#d9e8ff';
    ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Move mouse or WASD to pick a spot · Space or click the map to jump', W / 2, 676);
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`${CHARACTERS[g.charId].name} · ${CHARACTERS[g.charId].skill} — 15 opponents wait on the island`, W / 2, 702);
    ctx.restore();
  }

  function drawPause(t: number) {
    ctx.fillStyle = 'rgba(3,6,16,.64)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 270, H / 2 - 122, 540, 244, 24, {
      top: 'rgba(28,72,100,.92)', fill: 'rgba(8,16,28,.94)', bottom: 'rgba(4,8,16,.97)',
      border: 'rgba(150,220,255,.6)', glow: 'rgba(80,180,255,.3)', sheen: t, shadow: 40,
    });
    glowText(ctx, '⏸ PAUSED', W / 2, H / 2 - 34, { size: 44, color: '#f2f9ff', glow: '#5fc8ff', blur: 18 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d0e4f5';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Press P or Space to continue · Esc for menu', W / 2, H / 2 + 24);
    ctx.fillStyle = '#9fb9d6';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Standing outside the purple zone drains HP fast — follow the next ring (dashed white circle).', W / 2, H / 2 + 62);
    ctx.restore();
  }

  function drawOver(t: number) {
    const s = g.s;
    const won = s.won;
    ctx.fillStyle = 'rgba(4,6,16,.62)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 320, 126, 640, 462, 26, {
      top: won ? 'rgba(92,68,18,.93)' : 'rgba(70,28,40,.93)', fill: 'rgba(12,10,24,.94)', bottom: 'rgba(5,4,12,.97)',
      border: won ? 'rgba(255,214,110,.78)' : 'rgba(255,130,150,.6)',
      glow: won ? 'rgba(255,200,90,.42)' : 'rgba(255,90,120,.3)', sheen: t, shadow: 44,
    });
    glowText(ctx, won ? '🏆 ISLAND CHAMPION!' : '💀 YOU WERE KILLED', W / 2, 194, {
      size: 48, color: won ? '#ffd166' : '#ffd0d8', glow: won ? '#ff9d2e' : '#ff5a7a', blur: 26,
    });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('★'.repeat(rankStars(s.rank)) + '☆'.repeat(3 - rankStars(s.rank)), W / 2, 244);
    ctx.fillStyle = '#f2f8ff';
    ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`#${s.rank} / ${s.fighters.length}`, W / 2, 312);
    ctx.fillStyle = won ? '#ffd166' : '#ffb199';
    ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(rankLabel(s.rank), W / 2, 350);
    ctx.fillStyle = '#c7d2f0';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Kills ${s.kills} · Alive ${fmtTime(s.time)} · Gun: ${WEAPONS[s.fighters[0].weapon].name}`, W / 2, 394);
    ctx.fillStyle = g.newBest ? '#7dffb2' : '#a9b6e8';
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? `🏅 New best rank: #${g.bestRank} · Champion ${g.wins} times` : `🏆 Champion ${g.wins} games · Best rank #${g.bestRank}`, W / 2, 432);
    drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#27c7d8'], size: 21 });
    drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#3b3f8f', '#5a63e8'], size: 21 });
    ctx.fillStyle = '#aab2d8';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / R — play again · Esc for menu', W / 2, 566);
    ctx.restore();
  }

  return () => { stop(); st.destroy(); };
}
