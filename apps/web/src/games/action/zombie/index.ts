// Zombie Wave — survival shooting zombies in waves, 10 waves to win.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt,
} from '../../../engine/core';
import { newZombie, step, spawnWave, ZombieState, Zombie } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, vignette } from '../../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);
// Logical playground 800x600 -> screen 1280x720 (ratio 1.2)
const SX = 160, SC = 1.2;
const HERO = ANIME_PRESETS.find((p) => p.id === 'warrior-hero') ?? ANIME_PRESETS[0];
const toScreen = (x: number, y: number) => ({ x: SX + x * SC, y: y * SC });
const toWorld = (x: number, y: number) => ({ x: (x - SX) / SC, y: y / SC });

interface FloatText { text: string; x: number; y: number; t: number; color: string; }

type Phase = 'menu' | 'play' | 'over';

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('zombie');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H);

  const g = {
    phase: 'menu' as Phase,
    state: null as ZombieState | null,
    best: store.get<number>('zombie:best', 0),
    newBest: false,
    shake: 0,
    overT: 0,
    muzzle: 0,
    hitFlash: 0,
    aimAngle: 0,
    banner: 0,
    bannerText: '',
    waves: 10,
    floats: [] as FloatText[],
    zombieIds: new Set<number>(),
    hpPrev: 100,
    firePrev: false,
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 150, y: 512, w: 140, h: 54 };
  const menuBtn: Rect = { x: W / 2 + 10, y: 512, w: 140, h: 54 };

  function newGame() {
    const s = newZombie(1);
    spawnWave(s, 4);
    g.state = s;
    g.zombieIds = new Set(s.zombies.map((z) => z.id));
    g.hpPrev = s.player.hp;
    g.phase = 'play';
    g.shake = 0;
    g.overT = 0;
    g.muzzle = 0;
    g.hitFlash = 0;
    g.floats = [];
    g.banner = 1.6;
    g.bannerText = 'WAVE 1';
    g.firePrev = false;
    sfx.unlock();
    sfx.tone(220, 0.18, 'sawtooth', 0.12, 110);
    sfx.tone(440, 0.1, 'triangle', 0.1, 660, 0.12);
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.shake > 0) {
      cam.shake(g.shake * 0.3);
      g.shake = Math.max(0, g.shake - dt * 2.2);
    }
    if (g.muzzle > 0) g.muzzle = Math.max(0, g.muzzle - dt * 9);
    if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt * 3);
    if (g.banner > 0) g.banner = Math.max(0, g.banner - dt);

    const s = g.state;
    if (g.phase === 'play' && s) {
      // move
      let mx = 0, my = 0;
      if (st.keys.has('a') || st.keys.has('ArrowLeft')) mx -= 1;
      if (st.keys.has('d') || st.keys.has('ArrowRight')) mx += 1;
      if (st.keys.has('w') || st.keys.has('ArrowUp')) my -= 1;
      if (st.keys.has('s') || st.keys.has('ArrowDown')) my += 1;
      const len = Math.hypot(mx, my) || 1;
      if (mx || my) { mx /= len; my /= len; }
      // aim: mouse/touch if yes, otherwise direction looking
      const ps = toScreen(s.player.x, s.player.y);
      let aimX = s.player.x + Math.cos(g.aimAngle) * 100;
      let aimY = s.player.y + Math.sin(g.aimAngle) * 100;
      if (st.ptr.x >= 0) {
        const w = toWorld(st.ptr.x, st.ptr.y);
        aimX = w.x; aimY = w.y;
        g.aimAngle = Math.atan2(w.y - s.player.y, w.x - s.player.x);
      }
      const firing = st.keys.has(' ') || st.ptr.down;
      if (firing) {
        g.aimAngle = Math.atan2(aimY - s.player.y, aimX - s.player.x);
      }
      const prevWave = s.wave;
      const prevZ = g.zombieIds;
      step(s, dt, mx, my, aimX, aimY, firing);

      // gunfire + muzzle fire
      if (firing && !g.firePrev) {
        sfx.noise(0.06, 0.14, 900, 0.9);
        sfx.tone(180, 0.05, 'square', 0.1, 80);
        g.muzzle = 1;
        cam.shake(0.12);
        const ms = toScreen(s.player.x + Math.cos(g.aimAngle) * 26, s.player.y + Math.sin(g.aimAngle) * 26);
        parts.burst(ms.x, ms.y, 5, { colors: ['#ffe27a', '#fff', '#ff9f43'], speed: 180, size: 3, life: 0.16 });
      }
      g.firePrev = firing;

      // dead zombie -> blood beads + points
      const alive = new Set(s.zombies.map((z) => z.id));
      for (const z of s.zombies) {
        if (!prevZ.has(z.id)) {
          // Newborn zombie: do nothing
        }
      }
      for (const id of prevZ) {
        if (!alive.has(id)) {
          const zs = lastPos.get(id);
          if (zs) {
            parts.burst(zs.x, zs.y, 16, { colors: ['#8aff6a', '#3ac94a', '#c21e3e', '#fff'], speed: 220, size: 4.5, life: 0.5 });
            const fs = toScreen(zs.wx, zs.wy);
            g.floats.push({ text: '+10', x: fs.x, y: fs.y - 26, t: 0.6, color: '#9dffb2' });
            sfx.tone(140, 0.12, 'sawtooth', 0.1, 70);
          }
        }
      }
      lastPos.clear();
      for (const z of s.zombies) lastPos.set(z.id, { x: toScreen(z.x, z.y).x, y: toScreen(z.x, z.y).y, wx: z.x, wy: z.y });
      g.zombieIds = alive;

      if (s.wave > prevWave && s.phase === 'play') {
        g.banner = 1.5;
        g.bannerText = `WAVE ${s.wave}`;
        sfx.tone(260, 0.16, 'triangle', 0.14, 360);
      }
      if (s.player.hp < g.hpPrev) {
        g.shake = Math.max(g.shake, 0.7);
        g.hitFlash = 1;
        sfx.tone(110, 0.12, 'square', 0.1, 60);
        const fs = toScreen(s.player.x, s.player.y);
        parts.burst(fs.x, fs.y, 8, { colors: ['#ff4d5e', '#ff9f9f'], speed: 160, size: 3.5, life: 0.35 });
        g.hpPrev = s.player.hp;
      }

      if (s.phase === 'lose' || s.phase === 'win') {
        g.phase = 'over';
        g.overT = 0;
        g.newBest = s.score > g.best;
        if (g.newBest) {
          g.best = s.score;
          store.set('zombie:best', g.best);
        }
        recordScore('zombie', s.score);
        if (s.phase === 'win') [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1));
        else [300, 220, 150, 90].forEach((n, i) => sfx.tone(n, 0.22, 'sawtooth', 0.14, undefined, i * 0.12));
      }
    }

    // keyboard shortcut + mouse
    if (g.phase === 'menu') {
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) newGame();
      if (st.pressed.has(' ') || st.pressed.has('Enter')) newGame();
    } else if (g.phase === 'over') {
      g.overT += dt;
      if (g.overT > 0.4) {
        for (const c of st.clicks) {
          if (inRect(againBtn, c.x, c.y)) { newGame(); break; }
          if (inRect(menuBtn, c.x, c.y)) { g.phase = 'menu'; break; }
        }
        if (st.pressed.has('Enter') || st.pressed.has('r') || st.pressed.has(' ')) newGame();
        if (st.pressed.has('Escape')) g.phase = 'menu';
      }
    }
    for (const f of g.floats) f.t -= dt;
    g.floats = g.floats.filter((f) => f.t > 0);

    // ---------- draw ----------
    ctx.save();
    ctx.translate(cam.shakeX, cam.shakeY);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.4 : 0.74, blur: 2.5 });
    motes(ctx, W, H, t, { colors: ['#8aff6a', '#ffd166', '#ff6b6b'], n: 26, seed: 3, rise: 14 });

    if (g.phase === 'menu') {
      drawMenu(ctx, t, g.best, startBtn, st);
    } else if (s) {
      drawArena(ctx, t);
      const zs = s.zombies.map((z) => ({ z, p: toScreen(z.x, z.y) })).sort((a, b) => a.z.y - b.z.y);
      for (const { z, p } of zs) drawZombie(ctx, z, p.x, p.y, t);
      drawPlayer(ctx, s, t, g.aimAngle);
      drawBullets(ctx, s, t);
      parts.update(dt);
      parts.draw(ctx, true);
      drawFloats(ctx, g.floats);
      drawCrosshair(ctx, s, t, st);
      drawHud(ctx, s, t, g.best);
      if (g.banner > 0) drawBanner(ctx, g.bannerText, clamp(g.banner / 0.6, 0, 1));
      if (g.hitFlash > 0) {
        ctx.save();
        ctx.globalAlpha = g.hitFlash * 0.6;
        const eg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.7);
        eg.addColorStop(0, 'rgba(255,40,60,0)');
        eg.addColorStop(1, 'rgba(255,30,50,.75)');
        ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      if (g.phase === 'over') drawOver(ctx, t, s, againBtn, menuBtn, st);
    }
    vignette(ctx, W, H, 0.36);
    grain(ctx, W, H, t, 0.05);
    ctx.restore();
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}

const lastPos = new Map<number, { x: number; y: number; wx: number; wy: number }>();

function drawArena(ctx: Ctx, t: number) {
  // virtual concrete yard 800x600 -> 960x720
  ctx.save();
  const gr = ctx.createLinearGradient(SX, 0, SX + 800 * SC, 0);
  gr.addColorStop(0, 'rgba(10,22,18,.55)');
  gr.addColorStop(0.5, 'rgba(16,34,28,.38)');
  gr.addColorStop(1, 'rgba(10,22,18,.55)');
  ctx.fillStyle = gr;
  ctx.fillRect(SX, 0, 800 * SC, H);
  ctx.strokeStyle = 'rgba(140,255,170,.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 800; x += 80) {
    ctx.beginPath(); ctx.moveTo(SX + x * SC, 0); ctx.lineTo(SX + x * SC, H); ctx.stroke();
  }
  for (let y = 0; y <= 600; y += 80) {
    ctx.beginPath(); ctx.moveTo(SX, y * SC); ctx.lineTo(SX + 800 * SC, y * SC); ctx.stroke();
  }
  // field boundary line
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(SX + 2, 2, 800 * SC - 4, H - 4);
  // Fog passes by
  for (let i = 0; i < 3; i++) {
    const fx = ((t * (14 + i * 6) + i * 420) % (W + 500)) - 250;
    const fg = ctx.createRadialGradient(fx, 200 + i * 160, 20, fx, 200 + i * 160, 260);
    fg.addColorStop(0, 'rgba(150,255,200,.06)');
    fg.addColorStop(1, 'rgba(150,255,200,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 260, 0, 520, H);
  }
  ctx.restore();
}

function drawZombie(ctx: Ctx, z: Zombie, x: number, y: number, t: number) {
  const boss = z.hp > 4;
  const r = boss ? 24 : 17;
  const wob = Math.sin(t * 6 + z.id * 1.7) * 2;
  ctx.save();
  // ball
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.95, r * 0.95, r * 0.36, 0, 0, TAU); ctx.fill();
  // close
  const bg = ctx.createLinearGradient(x, y - r, x, y + r);
  bg.addColorStop(0, boss ? '#a8e86a' : '#7fd06a');
  bg.addColorStop(0.55, boss ? '#3f8a2a' : '#2f7a3a');
  bg.addColorStop(1, '#163a1e');
  ctx.fillStyle = bg;
  rr(ctx, x - r * 0.8, y - r * 0.15 + wob, r * 1.6, r * 1.15, r * 0.4); ctx.fill();
  // hand reaching out
  ctx.strokeStyle = boss ? '#7fc04a' : '#5aa84a';
  ctx.lineWidth = r * 0.42;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.5, y + r * 0.15);
  ctx.lineTo(x - r * 1.15, y + r * 0.05 + wob);
  ctx.moveTo(x + r * 0.5, y + r * 0.15);
  ctx.lineTo(x + r * 1.15, y + r * 0.05 - wob);
  ctx.stroke();
  // head
  const hg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.9, 2, x, y - r * 0.55, r * 0.9);
  hg.addColorStop(0, '#c9ff9a');
  hg.addColorStop(0.5, boss ? '#6fc04a' : '#5fb85a');
  hg.addColorStop(1, '#1f5a2a');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(x, y - r * 0.55, r * 0.78, 0, TAU); ctx.fill();
  // red eyes
  ctx.fillStyle = '#ff3b3b';
  ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.6, r * 0.16, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.28, y - r * 0.6, r * 0.16, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  // mouth
  ctx.fillStyle = '#1a0c0c';
  rr(ctx, x - r * 0.3, y - r * 0.32, r * 0.6, r * 0.16, r * 0.08); ctx.fill();
  // blood bar
  if (z.hp > 1 || boss) {
    const bw = r * 2.1, bx = x - bw / 2, by = y - r * 1.75;
    const frac = clamp(z.hp / (boss ? 8 : 4), 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.65)';
    rr(ctx, bx, by, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#8aff6a' : frac > 0.25 ? '#ffd166' : '#ff5a6a';
    rr(ctx, bx, by, bw * frac, 5, 2.5); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx: Ctx, s: ZombieState, t: number, aim: number) {
  const p = toScreen(s.player.x, s.player.y);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 26, 26, 9, 0, 0, TAU); ctx.fill();
  // Flashlight streaks in the direction of sight
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Number.isFinite(aim) ? aim : 0);
  const cone = ctx.createLinearGradient(0, 0, 260, 0);
  cone.addColorStop(0, 'rgba(255,245,200,.22)');
  cone.addColorStop(1, 'rgba(255,245,200,0)');
  ctx.fillStyle = cone;
  ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(260, -90); ctx.lineTo(260, 90); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  drawAnimeChar(ctx, HERO, p.x, p.y - 2, 62, { pose: 'idle', facing: 'right', t, cache: false });
  ctx.restore();
}

function drawBullets(ctx: Ctx, s: ZombieState, t: number) {
  ctx.save();
  for (const b of s.bullets) {
    const p = toScreen(b.x, b.y);
    const ang = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    const gr = ctx.createLinearGradient(-26, 0, 8, 0);
    gr.addColorStop(0, 'rgba(255,220,120,0)');
    gr.addColorStop(0.6, 'rgba(255,220,120,.75)');
    gr.addColorStop(1, '#ffffff');
    ctx.fillStyle = gr;
    rr(ctx, -26, -2.5, 34, 5, 2.5); ctx.fill();
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(6, 0, 3.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  void t;
  ctx.restore();
}

function drawFloats(ctx: Ctx, floats: FloatText[]) {
  for (const f of floats) {
    const k = clamp(f.t / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = f.color;
    ctx.font = `900 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 6;
    ctx.fillText(f.text, f.x, f.y - (1 - k) * 24);
    ctx.restore();
  }
}

function drawCrosshair(ctx: Ctx, s: ZombieState, t: number, st: Stage) {
  if (st.ptr.x < 0) return;
  const x = st.ptr.x, y = st.ptr.y;
  const pulse = 1 + Math.sin(t * 8) * 0.08;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,90,90,.9)';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = '#ff4d4d'; ctx.shadowBlur = 8;
  const r = 16 * pulse;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r - 9, y); ctx.lineTo(x - r + 5, y);
  ctx.moveTo(x + r - 5, y); ctx.lineTo(x + r + 9, y);
  ctx.moveTo(x, y - r - 9); ctx.lineTo(x, y - r + 5);
  ctx.moveTo(x, y + r - 5); ctx.lineTo(x, y + r + 9);
  ctx.stroke();
  ctx.restore();
  void s;
}

function drawHud(ctx: Ctx, s: ZombieState, t: number, best: number) {
  glass(ctx, 24, 16, 380, 78, 16, { sheen: t * 0.4 });
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffcf6b';
  ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(s.score)} points`, 44, 48);
  ctx.fillStyle = '#ff8a8a';
  ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  const hpFrac = clamp(s.player.hp / 100, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  rr(ctx, 44, 58, 190, 14, 7); ctx.fill();
  ctx.fillStyle = hpFrac > 0.5 ? '#5fe08a' : hpFrac > 0.25 ? '#ffd166' : '#ff4d6d';
  rr(ctx, 44, 58, Math.max(0, 190 * hpFrac), 14, 7); ctx.fill();
  ctx.fillStyle = '#cfe0ff'; ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${Math.ceil(s.player.hp)} HP`, 244, 70);

  glass(ctx, W - 304, 16, 280, 78, 16, { sheen: t * 0.4 });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ff8a8a'; ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`WAVE ${Math.min(s.wave, 10)} / 10`, W - 164, 48);
  ctx.fillStyle = '#aeb8e8'; ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Zombie: ${s.zombies.length}  ·  Best: ${fmt(best)}`, W - 164, 72);

  // screen foot guide
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(220,235,255,.5)';
  ctx.font = `600 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('WASD / arrow keys: move  ·  Mouse / Space: shoot  ·  Hold mouse to fire continuously', W / 2, H - 14);
}

function drawBanner(ctx: Ctx, text: string, a: number) {
  if (!text) return;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 54px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 24;
  ctx.fillStyle = `rgba(255,220,180,${0.3 + a * 0.7})`;
  ctx.fillText(text, W / 2, 120);
  ctx.restore();
}

function drawMenu(ctx: Ctx, t: number, best: number, startBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.4)';
  ctx.fillRect(0, 0, W, H);
  const pw = 720, ph = 500, x = (W - pw) / 2, y = (H - ph) / 2;
  glass(ctx, x, y, pw, ph, 28, { top: 'rgba(80,24,24,.9)', fill: 'rgba(20,8,8,.86)', bottom: 'rgba(8,4,4,.94)', border: 'rgba(255,100,100,.5)', glow: 'rgba(255,80,80,.25)', sheen: t, shadow: 40 });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, y + 48, 0, y + 104);
  tg.addColorStop(0, '#fff8ec'); tg.addColorStop(0.5, '#ff9a8a'); tg.addColorStop(1, '#ff2a2a');
  ctx.save();
  ctx.shadowColor = 'rgba(255,60,60,.9)'; ctx.shadowBlur = 30;
  ctx.fillStyle = tg; ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('ZOMBIE WAVES', W / 2, y + 100);
  ctx.restore();
  ctx.fillStyle = '#ff8a8a'; ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('ZOMBIE WAVE SURVIVAL', W / 2, y + 136);
  ctx.fillStyle = '#c9d2ff'; ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Survive 10 zombie waves. WASD or arrow keys to move.', W / 2, y + 184);
  ctx.fillText('Aim with the mouse, hold mouse or Space to shoot. Each wave is bigger and faster.', W / 2, y + 212);
  drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#c21e1e', '#ff3d3d'], size: 23 });
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Your best: ${fmt(best)} points`, W / 2, y + ph - 28);
  ctx.restore();
}

function drawOver(ctx: Ctx, t: number, s: ZombieState, againBtn: Rect, menuBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.62)';
  ctx.fillRect(0, 0, W, H);
  const pw = 620, ph = 380, x = (W - pw) / 2, y = (H - ph) / 2;
  const win = s.phase === 'win';
  glass(ctx, x, y, pw, ph, 26, { top: win ? 'rgba(84,62,24,.94)' : 'rgba(64,34,44,.94)', fill: 'rgba(16,12,20,.92)', bottom: 'rgba(6,6,10,.96)', border: win ? 'rgba(255,210,100,.75)' : 'rgba(255,150,100,.45)', glow: win ? 'rgba(255,200,90,.4)' : 'rgba(255,120,60,.2)', shadow: 36 });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  glowText(ctx, win ? 'SURVIVED!' : 'SWALLOWED!', W / 2, y + 84, { size: 48, color: win ? '#ffd166' : '#ff9a9a', glow: win ? '#ffb020' : '#ff3b5c', blur: 24 });
  ctx.fillStyle = '#fff'; ctx.font = `900 42px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(s.score)} points`, W / 2, y + 144);
  ctx.fillStyle = '#9aa6dd'; ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Reached wave ${Math.min(s.wave, 10)}`, W / 2, y + 180);
  drawButton(ctx, againBtn, 'Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#c21e1e', '#ff3d3d'] });
  drawButton(ctx, menuBtn, 'Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), size: 18, color: ['#3a4a68', '#56688c'] });
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Enter / R: play again  ·  Esc: menu', W / 2, y + ph - 24);
  ctx.restore();
  void t;
}
