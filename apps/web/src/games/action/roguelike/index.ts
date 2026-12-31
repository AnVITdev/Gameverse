// Đấu Trường Bất Tận — đấu trường sinh tồn roguelike: tự động bắn, quái lao vào, ngọc XP, lên cấp chọn nâng cấp.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, rand, fmt,
} from '../../../engine/core';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import {
  ARENA, PLAYER_R, createRun, step, applyUpgrade, runScore, drainEvents, RoguelikeState, UpgradeChoice,
} from './logic';
import { heroOr } from '../../../characters/active';
import { drawMainChar, drawMainPortrait } from '../../../characters/mainCast';
import { drawAnimeItem } from '../../../engine/animeItem';

const W = 1280, H = 720;

const HERO_BASE: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'survival-hero')!;
  return { ...base, weapon: 'katana', colors: { ...base.colors, outfit: '#2f6bff', outfit2: '#14307a', accent: '#ffd166', hair: '#fff2d0' } };
})();
let HERO: AnimeCharSpec = HERO_BASE;
const MONSTER: AnimeCharSpec = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
const BOSS: AnimeCharSpec = ANIME_PRESETS.find((p) => p.id === 'arcade-boss')!;

const PLAY_BTN: Rect = { x: W / 2 - 170, y: 476, w: 340, h: 66 };
const AGAIN_BTN: Rect = { x: W / 2 - 170, y: 470, w: 340, h: 60 };
const MENU_BTN: Rect = { x: W / 2 - 170, y: 542, w: 340, h: 48 };

export function mount(host: HTMLElement, standalone = false) {
  HERO = heroOr(HERO_BASE);
  markPlayed('roguelike');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.46, thr: 0.62, chroma: 0.22, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1.05, x: ARENA.w / 2, y: ARENA.h / 2, followDamping: 5, lookAheadTime: 0.2, lookAheadMax: 70 });

  type Phase = 'menu' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    run: null as RoguelikeState | null,
    best: store.get<number>('roguelike:best', 0),
    flash: 0,
    hurtT: 0,
    shootT: 0,
    cardHover: -1,
    banner: '',
    bannerT: 0,
    epoch: 0,
  };

  function startRun() {
    g.epoch++;
    g.run = createRun(g.epoch);
    g.phase = 'play';
    g.flash = 0;
    g.hurtT = 0;
    g.banner = '';
    g.bannerT = 0;
    cam.x = ARENA.w / 2;
    cam.y = ARENA.h / 2;
    cam.zoom = 1.05;
    sfx.unlock();
    sfx.tone(520, 0.1, 'triangle', 0.14);
  }

  function finishRun(s: RoguelikeState) {
    g.phase = 'over';
    const score = runScore(s);
    recordScore('roguelike', score);
    if (score > g.best) {
      g.best = score;
      store.set('roguelike:best', g.best);
    }
    sfx.tone(240, 0.5, 'sawtooth', 0.14, 70);
  }

  function pickUpgrade(i: number) {
    const s = g.run;
    if (!s || s.phase !== 'levelup') return;
    const choice = s.choices[i];
    if (!choice) return;
    applyUpgrade(s, choice.id);
    drainEvents(s);
    sfx.tone(660, 0.1, 'triangle', 0.16);
    sfx.tone(990, 0.16, 'triangle', 0.14, undefined, 0.08);
    parts.burst(s.player.x, s.player.y - 20, 26, { colors: ['#ffd166', '#6affd6', '#fff'], speed: 260, size: 4, life: 0.6 });
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    g.flash = Math.max(0, g.flash - dt * 3);
    g.hurtT = Math.max(0, g.hurtT - dt * 2);
    g.shootT = Math.max(0, g.shootT - dt * 6);
    g.bannerT = Math.max(0, g.bannerT - dt);
    parts.update(dt);

    const s = g.run;
    if (g.phase === 'play' && s) {
      if (s.phase === 'play') {
        let dx = 0, dy = 0;
        if (st.keys.has('a') || st.keys.has('ArrowLeft')) dx -= 1;
        if (st.keys.has('d') || st.keys.has('ArrowRight')) dx += 1;
        if (st.keys.has('w') || st.keys.has('ArrowUp')) dy -= 1;
        if (st.keys.has('s') || st.keys.has('ArrowDown')) dy += 1;
        step(s, dt, { dx, dy });
        for (const ev of drainEvents(s)) {
          if (ev === 'shoot') {
            g.shootT = 1;
            sfx.tone(760, 0.04, 'triangle', 0.06, 420);
          } else if (ev === 'hit') {
            sfx.noise(0.03, 0.06, 2200, 3);
          } else if (ev === 'kill') {
            sfx.tone(520, 0.06, 'triangle', 0.1, 300);
            parts.burst(s.player.x, s.player.y, 0, {});
          } else if (ev === 'kill:boss') {
            cam.shake(0.5);
            sfx.tone(180, 0.3, 'sawtooth', 0.16, 80);
            parts.burst(s.enemies[0]?.x ?? s.player.x, s.player.y, 40, { colors: ['#ffd166', '#ff6b6b', '#fff'], speed: 320, size: 5, life: 0.8 });
          } else if (ev === 'gem') {
            sfx.tone(880, 0.05, 'sine', 0.08, 1180);
          } else if (ev === 'orb') {
            sfx.tone(640, 0.04, 'sine', 0.05, 820);
          } else if (ev === 'nova') {
            cam.shake(0.3);
            sfx.tone(300, 0.18, 'sawtooth', 0.14, 900);
            parts.burst(s.player.x, s.player.y, 30, { colors: ['#ffd166', '#fff', '#ff9f6b'], speed: 320, size: 4.5, life: 0.6 });
          } else if (ev === 'hurt') {
            g.hurtT = 1;
            cam.shake(0.28);
            sfx.tone(160, 0.12, 'sawtooth', 0.14, 90);
          } else if (ev === 'levelup') {
            g.flash = 1;
            sfx.tone(523, 0.12, 'triangle', 0.16);
            sfx.tone(784, 0.2, 'triangle', 0.16, undefined, 0.1);
            parts.burst(s.player.x, s.player.y, 30, { colors: ['#ffd166', '#fff', '#6affd6'], speed: 240, size: 4, life: 0.7 });
          } else if (ev === 'boss') {
            cam.shake(0.4);
            g.banner = '⚠️ TRÙM XUẤT HIỆN!';
            g.bannerT = 2;
            sfx.tone(120, 0.5, 'sawtooth', 0.18, 60);
          } else if (ev === 'over') {
            finishRun(s);
          }
        }
        cam.follow(clamp(s.player.x, 560, ARENA.w - 560), clamp(s.player.y, 560 - 230, ARENA.h - 560 + 230), 0, 0, dt);
        cam.zoomTo(1.05, dt);
      } else if (s.phase === 'levelup') {
        drainEvents(s);
        if (st.pressed.has('1')) pickUpgrade(0);
        else if (st.pressed.has('2')) pickUpgrade(1);
        else if (st.pressed.has('3')) pickUpgrade(2);
      }
    }

    // hover for level-up cards
    g.cardHover = -1;
    if (g.run && g.run.phase === 'levelup') {
      for (let i = 0; i < 3; i++) if (inRect(cardRect(i), st.ptr.x, st.ptr.y)) g.cardHover = i;
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu' && inRect(PLAY_BTN, c.x, c.y)) startRun();
      else if (g.phase === 'over') {
        if (inRect(AGAIN_BTN, c.x, c.y)) startRun();
        else if (inRect(MENU_BTN, c.x, c.y)) g.phase = 'menu';
      } else if (g.run && g.run.phase === 'levelup') {
        for (let i = 0; i < 3; i++) if (inRect(cardRect(i), c.x, c.y)) pickUpgrade(i);
      }
    }

    // ---------- draw ----------
    drawBackdrop(ctx, t);
    motes(ctx, W, H, t, { colors: ['#ffd166', '#6affd6', '#ff8a8a'], n: 34, seed: 9, rise: 12 });

    if (g.phase === 'menu') {
      drawMenu(ctx, t, st.ptr.x, st.ptr.y);
    } else if (s) {
      ctx.save();
      ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
      ctx.rotate(cam.roll);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      drawArena(ctx, t);
      drawGems(ctx, t, s);
      drawEnemies(ctx, t, s);
      drawPlayer(ctx, t, s, g.shootT);
      drawOrbsNova(ctx, t, s);
      drawBullets(ctx, s);
      parts.draw(ctx);
      ctx.restore();

      if (g.hurtT > 0) {
        ctx.save();
        const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
        vg.addColorStop(0, 'rgba(255,40,60,0)');
        vg.addColorStop(1, `rgba(255,40,60,${(g.hurtT * 0.45).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      drawHud(ctx, t, s);
      if (g.bannerT > 0) drawBanner(ctx, g.banner, g.bannerT);
      if (s.phase === 'levelup') drawLevelUp(ctx, t, s, st.ptr.x, st.ptr.y);
      if (g.phase === 'over') drawOver(ctx, t, s, st.ptr.x, st.ptr.y);
    }

    vignette(ctx, W, H, 0.46);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, { bloom: 0.46 + g.flash * 0.3, chroma: 0.22, flash: g.flash * 0.14 + g.hurtT * 0.1, glitch: 0 });
    st.endFrame();
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}

function cardRect(i: number): Rect {
  const cw = 290, ch = 320, gap = 26;
  const x0 = W / 2 - (cw * 3 + gap * 2) / 2;
  return { x: x0 + i * (cw + gap), y: 230, w: cw, h: ch };
}

function drawBackdrop(ctx: Ctx, t: number) {
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, 60, W / 2, H / 2, W * 0.75);
  bg.addColorStop(0, '#171233');
  bg.addColorStop(0.55, '#0c0a20');
  bg.addColorStop(1, '#050510');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // distant rune ring glow behind the menu
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(t * 0.05);
  ctx.strokeStyle = 'rgba(120,110,255,.08)';
  ctx.lineWidth = 22;
  ctx.beginPath(); ctx.arc(0, 0, 330 + Math.sin(t) * 6, 0, TAU); ctx.stroke();
  ctx.restore();
}

// ---------- world ----------

let ARENA_BASE: HTMLCanvasElement | null = null;

/** Draws the static arena layer once (rim, flagstone floor, moss, cracks, pillars, rocks). */
function buildArenaBase(): HTMLCanvasElement {
  const w = ARENA.w, h = ARENA.h;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;

  // soft floor shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.7)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  rr(ctx, 30, 30, w - 60, h - 60, 40);
  ctx.fillStyle = '#1a1630';
  ctx.fill();
  ctx.restore();

  // 2.5D outer rim (top face + front face)
  rr(ctx, 30, 30, w - 60, h - 60, 40);
  const rim = ctx.createLinearGradient(0, 30, 0, h - 30);
  rim.addColorStop(0, '#4a4272');
  rim.addColorStop(0.5, '#332c55');
  rim.addColorStop(1, '#221c3c');
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,190,255,.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // stone floor
  rr(ctx, 56, 56, w - 112, h - 112, 30);
  ctx.save();
  ctx.clip();
  const fl = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.55);
  fl.addColorStop(0, '#52648a');
  fl.addColorStop(0.55, '#3b4869');
  fl.addColorStop(1, '#262f4a');
  ctx.fillStyle = fl;
  ctx.fillRect(56, 56, w - 112, h - 112);

  // flagstone tiles (running bond) with alternating tints and grout lines
  const tw = 88, th = 66;
  for (let row = 0; row * th < h - 100; row++) {
    const oy = 60 + row * th;
    const off = row % 2 === 0 ? 0 : tw / 2;
    for (let col = -1; col * tw < w - 100; col++) {
      const ox = 60 + col * tw + off;
      const hash = ((row * 31 + col * 17) % 7 + 7) % 7;
      ctx.fillStyle = hash % 2 === 0 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,20,.09)';
      rr(ctx, ox + 3, oy + 3, tw - 6, th - 6, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,230,255,.07)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ox + 10, oy + 4.5);
      ctx.lineTo(ox + tw - 10, oy + 4.5);
      ctx.stroke();
    }
  }
  // moss & cracks
  for (let i = 0; i < 26; i++) {
    const mx = 100 + ((i * 197) % (w - 200));
    const my = 100 + ((i * 131 + (i * i) % 53) % (h - 200));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(80,160,110,.16)' : 'rgba(0,0,10,.14)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 18 + (i % 4) * 6, 8 + (i % 3) * 3, i * 0.7, 0, TAU);
    ctx.fill();
  }
  // inner rune circle base
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = 'rgba(140,130,255,.3)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 152, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(140,130,255,.2)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 128, 0, TAU); ctx.stroke();
  const inner = ctx.createRadialGradient(0, 0, 20, 0, 0, 152);
  inner.addColorStop(0, 'rgba(120,110,255,.18)');
  inner.addColorStop(1, 'rgba(120,110,255,0)');
  ctx.fillStyle = inner;
  ctx.beginPath(); ctx.arc(0, 0, 152, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();

  // static props: pillars and rocks
  const props: { x: number; y: number; kind: 'pillar' | 'rock' }[] = [
    { x: 140, y: 150, kind: 'pillar' }, { x: w - 140, y: 150, kind: 'pillar' },
    { x: 140, y: h - 160, kind: 'pillar' }, { x: w - 140, y: h - 160, kind: 'pillar' },
    { x: 720, y: 130, kind: 'rock' }, { x: 1180, y: 470, kind: 'rock' }, { x: 250, y: 620, kind: 'rock' }, { x: 820, y: 790, kind: 'rock' },
    { x: 1080, y: 240, kind: 'rock' }, { x: 330, y: 330, kind: 'rock' },
  ];
  props.sort((a, b) => a.y - b.y);
  for (const p of props) {
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath();
    ctx.ellipse(p.x + 12, p.y + 10, p.kind === 'pillar' ? 34 : 24, p.kind === 'pillar' ? 13 : 9, 0.2, 0, TAU);
    ctx.fill();
    if (p.kind === 'pillar') drawPillar(ctx, p.x, p.y, 0);
    else drawRock(ctx, p.x, p.y);
  }
  return c;
}

function drawArena(ctx: Ctx, t: number) {
  if (!ARENA_BASE) ARENA_BASE = buildArenaBase();
  ctx.drawImage(ARENA_BASE, 0, 0);
  const w = ARENA.w, h = ARENA.h;

  // rotating rune lines on the floor circle
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(t * 0.12);
  ctx.strokeStyle = 'rgba(180,240,255,.32)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 128, Math.sin(a) * 128);
    ctx.lineTo(Math.cos(a + 2) * 128, Math.sin(a + 2) * 128);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.fillStyle = `rgba(170,160,255,${0.35 + 0.25 * Math.sin(t * 2 + i)})`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 152, Math.sin(a) * 152, 5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // flickering braziers
  drawBrazier(ctx, 420, 110, t);
  drawBrazier(ctx, w - 420, 110, t);
  drawBrazier(ctx, 420, h - 110, t);
  drawBrazier(ctx, w - 420, h - 110, t);
}

function drawPillar(ctx: Ctx, x: number, y: number, t: number) {
  // base
  ctx.fillStyle = '#2b2745';
  ctx.beginPath(); ctx.ellipse(x, y + 6, 30, 13, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a5480';
  ctx.beginPath(); ctx.ellipse(x, y, 30, 13, 0, 0, TAU); ctx.fill();
  // shaft
  const sh = ctx.createLinearGradient(x - 22, 0, x + 22, 0);
  sh.addColorStop(0, '#8d87b8');
  sh.addColorStop(0.45, '#5d5785');
  sh.addColorStop(1, '#322d52');
  ctx.fillStyle = sh;
  rr(ctx, x - 20, y - 120, 40, 122, 6);
  ctx.fill();
  // flutes
  ctx.strokeStyle = 'rgba(20,16,40,.35)';
  ctx.lineWidth = 2;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(x + k * 9, y - 114);
    ctx.lineTo(x + k * 9, y - 4);
    ctx.stroke();
  }
  // capital
  ctx.fillStyle = '#7a74a6';
  rr(ctx, x - 28, y - 132, 56, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#a49ed0';
  rr(ctx, x - 24, y - 138, 48, 8, 4);
  ctx.fill();
  // glowing rune band
  ctx.fillStyle = 'rgba(140,220,255,.62)';
  ctx.fillRect(x - 20, y - 78, 40, 5);
}

function drawBrazier(ctx: Ctx, x: number, y: number, t: number) {
  const f = 0.7 + 0.3 * Math.sin(t * 9 + x);
  const gl = ctx.createRadialGradient(x, y - 40, 4, x, y - 40, 120 * f);
  gl.addColorStop(0, 'rgba(255,200,90,.42)');
  gl.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(x - 120, y - 160, 240, 240);
  // bowl
  ctx.fillStyle = '#2c2a44';
  rr(ctx, x - 16, y - 34, 32, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#54507a';
  ctx.beginPath(); ctx.ellipse(x, y - 34, 20, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a3656';
  rr(ctx, x - 6, y - 14, 12, 16, 3);
  ctx.fill();
  // flame
  const fh = 26 + f * 14;
  const fg = ctx.createLinearGradient(0, y - 34 - fh, 0, y - 30);
  fg.addColorStop(0, '#fff3b0');
  fg.addColorStop(0.5, '#ffb347');
  fg.addColorStop(1, '#ff5a1f');
  ctx.save();
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 20;
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 34);
  ctx.quadraticCurveTo(x - 14, y - 34 - fh * 0.5, x + Math.sin(t * 7 + x) * 5, y - 34 - fh);
  ctx.quadraticCurveTo(x + 14, y - 34 - fh * 0.5, x + 10, y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx: Ctx, x: number, y: number) {
  const g1 = ctx.createLinearGradient(x - 20, y - 26, x + 22, y + 8);
  g1.addColorStop(0, '#7d7a9a');
  g1.addColorStop(1, '#3a3754');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 4);
  ctx.lineTo(x - 16, y - 16);
  ctx.lineTo(x - 2, y - 26);
  ctx.lineTo(x + 16, y - 18);
  ctx.lineTo(x + 24, y + 2);
  ctx.lineTo(x + 8, y + 10);
  ctx.lineTo(x - 10, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 16);
  ctx.lineTo(x - 2, y - 26);
  ctx.lineTo(x + 6, y - 18);
  ctx.lineTo(x - 8, y - 12);
  ctx.closePath();
  ctx.fill();
}

function drawGems(ctx: Ctx, t: number, s: RoguelikeState) {
  for (const gm of s.gems) {
    const bob = Math.sin(t * 4 + gm.id) * 3;
    const big = gm.value >= 10;
    ctx.save();
    ctx.translate(gm.x, gm.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(4, 12 - bob, 9, 4, 0, 0, TAU); ctx.fill();
    drawAnimeItem(ctx, 'gem', 0, 0, big ? 34 : 22, {
      t: t + gm.id,
      rarity: big ? 2 : 1,
      color: big ? '#ffd166' : '#5fe8ff',
      shadow: false,
    });
    ctx.restore();
  }
}

function drawEnemies(ctx: Ctx, t: number, s: RoguelikeState) {
  const order = [...s.enemies].sort((a, b) => a.y - b.y);
  for (const e of order) {
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath();
    ctx.ellipse(e.x + e.radius * 0.35, e.y + e.radius * 0.5, e.radius * 1.15, e.radius * 0.5, 0, 0, TAU);
    ctx.fill();
    if (e.boss) {
      // danger ring
      ctx.strokeStyle = `rgba(255,70,90,${0.5 + 0.3 * Math.sin(t * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.4, e.radius * 1.7, e.radius * 0.8, 0, 0, TAU);
      ctx.stroke();
    }
    const spec = e.boss ? BOSS : MONSTER;
    const size = e.boss ? 118 : 58;
    const dx = s.player.x - e.x, dy = s.player.y - e.y;
    const facing = dx < 0 ? 'left' : 'right';
    drawAnimeChar(ctx, spec, e.x, e.y + size * 0.36, size, { pose: e.boss ? 'attack' : 'run', facing, t: t + e.id * 0.3, cache: true });
    // slow frost overlay
    if (e.slowT > 0) {
      ctx.fillStyle = 'rgba(120,220,255,.3)';
      ctx.beginPath(); ctx.arc(e.x, e.y - size * 0.1, e.radius * 1.1, 0, TAU); ctx.fill();
    }
    // hit flash
    if (e.hitT > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(e.hitT / 0.14) * 0.6})`;
      ctx.beginPath(); ctx.arc(e.x, e.y - size * 0.12, e.radius * 1.05, 0, TAU); ctx.fill();
    }
    // hp bar
    if (e.boss || e.hp < e.maxHp) {
      const bw = e.boss ? 120 : 38;
      const bx = e.x - bw / 2, by = e.y - (e.boss ? size * 0.78 : size * 0.72);
      ctx.fillStyle = 'rgba(6,8,20,.8)';
      rr(ctx, bx - 1, by - 1, bw + 2, 8, 4); ctx.fill();
      ctx.fillStyle = e.boss ? '#ff5a6a' : '#7dffb2';
      rr(ctx, bx, by, Math.max(2, (bw * e.hp) / e.maxHp), 6, 3); ctx.fill();
    }
    ctx.restore();
  }
}

function drawPlayer(ctx: Ctx, t: number, s: RoguelikeState, shootT: number) {
  const p = s.player;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.beginPath(); ctx.ellipse(p.x + 6, p.y + 8, 26, 11, 0, 0, TAU); ctx.fill();
  // attack pulse ring
  if (shootT > 0) {
    ctx.save();
    ctx.globalAlpha = shootT * 0.5;
    ctx.strokeStyle = '#7fd6ff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 26 + (1 - shootT) * 30, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // magnet aura hint
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = '#6affd6';
  ctx.setLineDash([8, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.magnet, 0, TAU); ctx.stroke();
  ctx.restore();

  const moving = true;
  if (!drawMainChar(ctx, moving ? 'run' : 'idle', p.x, p.y + 24, 74, 'right', t)) {
    drawAnimeChar(ctx, HERO, p.x, p.y + 24, 74, { pose: moving ? 'run' : 'idle', facing: 'right', t, cache: true });
  }
  // level badge
  ctx.save();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(p.x, p.y - 54, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a1a06';
  ctx.font = `900 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.level), p.x, p.y - 53);
  ctx.restore();
}

function drawOrbsNova(ctx: Ctx, t: number, s: RoguelikeState) {
  const p = s.player;
  if (p.orbs > 0) {
    ctx.save();
    for (let i = 0; i < p.orbs; i++) {
      const a = s.time * 2.6 + (i * Math.PI * 2) / p.orbs;
      const ox = p.x + Math.cos(a) * 72;
      const oy = p.y + Math.sin(a) * 72;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.shadowColor = '#6affd6';
      ctx.shadowBlur = 16;
      const gr = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.5, '#6affd6');
      gr.addColorStop(1, '#1a6fa8');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + Math.sin(t * 8 + i) * 1.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  if (s.novaFx > 0) {
    const radius = (150 + p.novaLevel * 14) * (1 - s.novaFx * 0.85);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = s.novaFx;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBullets(ctx: Ctx, s: RoguelikeState) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of s.bullets) {
    const a = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(a);
    const g1 = ctx.createLinearGradient(-22, 0, 10, 0);
    g1.addColorStop(0, 'rgba(120,220,255,0)');
    g1.addColorStop(0.6, 'rgba(120,220,255,.7)');
    g1.addColorStop(1, '#ffffff');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(0, -5);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------- UI ----------

function drawBanner(ctx: Ctx, text: string, tt: number) {
  const a = clamp(tt / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glowText(ctx, text, W / 2, 200, { size: 54, color: '#ff8a94', glow: '#ff3050', blur: 26 });
  ctx.restore();
}

function drawMenu(ctx: Ctx, t: number, px: number, py: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,5,16,.45)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 425, 66, 850, 588, 28, {
    top: 'rgba(58,40,110,.9)', fill: 'rgba(16,12,36,.9)', bottom: 'rgba(6,5,16,.96)',
    border: 'rgba(180,150,255,.5)', glow: 'rgba(140,110,255,.3)', sheen: t, shadow: 46,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, 114, 0, 182);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.5, '#ffe27a');
  tg.addColorStop(1, '#ff9f3d');
  ctx.save();
  ctx.shadowColor = 'rgba(255,180,60,.85)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = tg;
  ctx.font = `900 52px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('⚔️ ĐẤU TRƯỜNG BẤT TẬN', W / 2, 168);
  ctx.restore();
  ctx.fillStyle = '#d9c8ff';
  ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('ROGUELIKE ARENA', W / 2, 206);
  ctx.fillStyle = '#b9c4f0';
  ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('WASD / phím mũi tên để chạy · Nhân vật tự động bắn quái gần nhất · Hút ngọc XP để lên cấp', W / 2, 246);
  ctx.fillStyle = '#8f9bd0';
  ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Mỗi lần lên cấp chọn 1 trong 3 nâng cấp (bấm chuột hoặc phím 1 / 2 / 3) · Trụ càng lâu điểm càng cao', W / 2, 274);

  // showcase
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(W / 2, 446, 34, 11, 0, 0, TAU); ctx.fill();
  drawAnimeChar(ctx, HERO, W / 2 - 140, 452, 150, { pose: 'attack', facing: 'right', t, cache: false });
  drawAnimeChar(ctx, MONSTER, W / 2 + 130, 448, 96, { pose: 'run', facing: 'left', t: t + 0.3, cache: false });
  drawAnimeChar(ctx, BOSS, W / 2 + 250, 454, 120, { pose: 'idle', facing: 'left', t: t + 0.6, cache: false });

  drawButton(ctx, PLAY_BTN, '▶  Vào đấu trường', { hover: inRect(PLAY_BTN, px, py), size: 24, color: ['#6a2fc4', '#b06bff'] });
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Kỷ lục của bạn: ${fmt(store.get<number>('roguelike:best', 0))} điểm`, W / 2, 596);
  ctx.restore();
}

function drawHud(ctx: Ctx, t: number, s: RoguelikeState) {
  const p = s.player;
  // hp + portrait
  glass(ctx, 20, 14, 320, 70, 18, { sheen: t * 0.3 });
  if (!drawMainPortrait(ctx, 56, 49, 46)) drawAnimePortrait(ctx, HERO, 56, 49, 46, {});
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Cấp ${p.level}`, 86, 36);
  const bw = 228;
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  rr(ctx, 86, 44, bw, 16, 8); ctx.fill();
  const hpP = clamp(p.hp / p.maxHp, 0, 1);
  const hg = ctx.createLinearGradient(86, 0, 86 + bw, 0);
  hg.addColorStop(0, hpP < 0.3 ? '#ff3d5a' : '#ff6b7a');
  hg.addColorStop(1, hpP < 0.3 ? '#ff8a5a' : '#ffd166');
  ctx.fillStyle = hg;
  rr(ctx, 87, 45, Math.max(4, (bw - 2) * hpP), 14, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `800 11px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(p.hp)} / ${p.maxHp}`, 86 + bw / 2, 56);

  // xp bar (under the hp panel, full width strip)
  glass(ctx, 20, 90, 1240, 18, 9, { shadow: 0 });
  const xpP = clamp(p.xp / p.xpNext, 0, 1);
  const xg = ctx.createLinearGradient(24, 0, 1250, 0);
  xg.addColorStop(0, '#3df5ff');
  xg.addColorStop(1, '#b06bff');
  ctx.fillStyle = xg;
  rr(ctx, 24, 93, Math.max(3, 1232 * xpP), 12, 6); ctx.fill();

  // timer & kills
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
  glass(ctx, W / 2 - 160, 18, 320, 62, 18, { sheen: t * 0.3 });
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, W / 2, 44);
  ctx.fillStyle = '#a9b8e8';
  ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`☠ ${s.kills} quái  ·  ⏱ ${Math.round(s.time * 2 + s.kills * 5 + p.level * 20)} điểm`, W / 2, 66);

  // stats panel
  glass(ctx, W - 300, 14, 280, 70, 18, { sheen: t * 0.3 });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d2ff';
  ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`⚔ Sát thương: ${Math.round(p.dmg)}`, W - 284, 36);
  ctx.fillText(`✨ Tia bắn: ${p.bolts}  ·  ⏱ Hồi: ${p.attackCd.toFixed(2)}s`, W - 284, 56);
  ctx.fillText(`👟 Tốc: ${Math.round(p.speed)}  ·  🧲 ${Math.round(p.magnet)}`, W - 284, 76);
}

function drawLevelUp(ctx: Ctx, t: number, s: RoguelikeState, px: number, py: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,5,18,.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  glowText(ctx, '⬆️ LÊN CẤP!', W / 2, 150, { size: 58, color: '#ffe27a', glow: '#ffb020', blur: 28 });
  ctx.fillStyle = '#c9d2ff';
  ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Chọn 1 nâng cấp (bấm chuột hoặc phím 1 / 2 / 3)', W / 2, 192);
  drawAnimePortrait(ctx, HERO, W / 2 - 150, 142, 46, {});
  for (let i = 0; i < s.choices.length && i < 3; i++) {
    const c: UpgradeChoice = s.choices[i];
    const r = cardRect(i);
    const hov = inRect(r, px, py);
    const lift = hov ? -10 : 0;
    ctx.save();
    ctx.translate(0, lift + Math.sin(t * 3 + i) * 3);
    // card body 2.5D
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    rr(ctx, r.x + 5, r.y + 10, r.w, r.h, 22); ctx.fill();
    const cg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    cg.addColorStop(0, hov ? 'rgba(110,80,190,.98)' : 'rgba(62,46,120,.96)');
    cg.addColorStop(0.5, 'rgba(34,24,74,.96)');
    cg.addColorStop(1, 'rgba(16,12,40,.98)');
    rr(ctx, r.x, r.y, r.w, r.h, 22);
    ctx.fillStyle = cg;
    ctx.shadowColor = hov ? 'rgba(190,140,255,.8)' : 'rgba(120,100,255,.3)';
    ctx.shadowBlur = hov ? 30 : 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hov ? 'rgba(255,220,120,.95)' : 'rgba(180,160,255,.5)';
    ctx.lineWidth = hov ? 3 : 2;
    ctx.stroke();
    // icon medallion
    const cy = r.y + 96;
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.beginPath(); ctx.arc(r.x + r.w / 2, cy, 46, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,120,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x + r.w / 2, cy, 46, 0, TAU); ctx.stroke();
    ctx.font = `52px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(c.icon, r.x + r.w / 2, cy + 4);
    ctx.fillStyle = '#ffe27a';
    ctx.font = `900 25px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(c.name, r.x + r.w / 2, r.y + 180);
    ctx.fillStyle = '#c9d2ff';
    ctx.font = `500 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    wrapText(ctx, c.desc, r.x + r.w / 2, r.y + 212, r.w - 40, 22);
    // key hint
    ctx.fillStyle = hov ? '#ffd166' : 'rgba(255,255,255,.55)';
    ctx.font = `800 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Phím ${i + 1}`, r.x + r.w / 2, r.y + r.h - 22);
    ctx.restore();
  }
  ctx.restore();
}

function wrapText(ctx: Ctx, text: string, cx: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = w;
      yy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawOver(ctx: Ctx, t: number, s: RoguelikeState, px: number, py: number) {
  void t;
  ctx.save();
  ctx.fillStyle = 'rgba(5,5,16,.66)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 330, 150, 660, 460, 28, {
    top: 'rgba(84,28,44,.92)', fill: 'rgba(16,10,18,.92)', bottom: 'rgba(6,5,10,.96)',
    border: 'rgba(255,120,140,.65)', glow: 'rgba(255,80,110,.28)', shadow: 40,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  glowText(ctx, '💀 NGÃ XUỐNG!', W / 2, 226, { size: 52, color: '#ffe27a', glow: '#ff4060', blur: 26 });
  const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
  ctx.fillStyle = '#fff';
  ctx.font = `900 44px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(runScore(s))} điểm`, W / 2, 300);
  ctx.fillStyle = '#c9d2ff';
  ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Sống sót ${mm}:${String(ss).padStart(2, '0')}  ·  Hạ ${s.kills} quái  ·  Cấp ${s.player.level}`, W / 2, 342);
  ctx.fillStyle = '#9aa6dd';
  ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Kỷ lục của bạn: ${fmt(store.get<number>('roguelike:best', 0))} điểm`, W / 2, 372);
  drawAnimePortrait(ctx, HERO, W / 2 - 220, 310, 78, {});
  drawAnimeChar(ctx, BOSS, W / 2 + 220, 352, 104, { pose: 'idle', facing: 'left', t: 0, cache: false });
  drawButton(ctx, AGAIN_BTN, '🔄  Chạy lại', { hover: inRect(AGAIN_BTN, px, py), size: 21, color: ['#6a2fc4', '#b06bff'] });
  drawButton(ctx, MENU_BTN, '🏠  Về menu', { hover: inRect(MENU_BTN, px, py), size: 17, color: ['#3a4160', '#565f86'] });
  ctx.restore();
}

