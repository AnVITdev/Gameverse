// Idle Hero — Idle RPG 2.5D: hero slashes monsters by himself according to DPS, click to slash hands,
// Get gold, buy 4 upgrades, climb endless floors, boss each 10 floors.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, fmt, rand,
} from '../../../engine/core';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import {
  IdleState, UpgradeId, createGame, step, clickHit, buyUpgrade, upgradeCost, upgradeLevel,
  clickDamage, dps, gameScore, drainEvents, stageName, isBossStage, BOSS_EVERY, RAGE_NEED, RAGE_TIME,
} from './logic';

const W = 1280, H = 720;
const GROUND = 566;
const HERO_X = 372;
const MON_X = 862;

const HERO: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'warrior-h5')!;
  return {
    ...base,
    id: 'idle-knight',
    name: 'Rin',
    title: 'Idle Knight',
    weapon: 'greatsword',
    colors: { ...base.colors, outfit: '#3a6ae0', outfit2: '#1c2f7a', accent: '#ffd166', hair: '#f2e6c9', hairHi: '#ffffff' },
  };
})();

const MON_PRESETS: AnimeCharSpec[] = [
  (() => {
    const base = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
    return { ...base, id: 'idle-slime', name: 'Slime', colors: { ...base.colors, outfit: '#3ac96a', outfit2: '#1a7a3a', skin: '#a8ffb4', hair: '#1a5a2a' } };
  })(),
  (() => {
    const base = ANIME_PRESETS.find((p) => p.id === 'moba-tank')!;
    return { ...base, id: 'idle-golem', name: 'Golem', colors: { ...base.colors, outfit: '#8a8fa8', outfit2: '#3a3f58', accent: '#ffb04a', skin: '#b8c0d8' } };
  })(),
  (() => {
    const base = ANIME_PRESETS.find((p) => p.id === 'moba-mage')!;
    return { ...base, id: 'idle-demon', colors: { ...base.colors, outfit: '#7a2ad0', outfit2: '#3a0f6a', accent: '#ff5a3d', hair: '#1a0a2a' } };
  })(),
];

const BOSS_SPEC: AnimeCharSpec = (() => {
  const base = ANIME_PRESETS.find((p) => p.id === 'arcade-boss')!;
  return { ...base, id: 'idle-boss', weapon: 'greatsword', colors: { ...base.colors, outfit: '#7a1030', outfit2: '#3a0a1a', accent: '#ffd166', hair: '#ff3a3a' } };
})();

const PLAY_BTN: Rect = { x: W / 2 - 170, y: 486, w: 340, h: 66 };
const CARD_W = 286, CARD_H = 98, CARD_GAP = 14;
const CARD_Y = H - CARD_H - 18;
const cardRect = (i: number): Rect => ({ x: W / 2 - (4 * CARD_W + 3 * CARD_GAP) / 2 + i * (CARD_W + CARD_GAP), y: CARD_Y, w: CARD_W, h: CARD_H });

let BG: HTMLCanvasElement | null = null;

function buildBg(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  // cavern wall
  const wall = ctx.createLinearGradient(0, 0, 0, GROUND);
  wall.addColorStop(0, '#140f2e');
  wall.addColorStop(0.5, '#231a4e');
  wall.addColorStop(1, '#33235e');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, GROUND + 8);
  // stone bricks on the wall
  for (let r = 0; r < 9; r++) {
    const y = 40 + r * 58;
    for (let b = 0; b < 16; b++) {
      const x = b * 88 - (r % 2) * 44 + ((r * 37) % 23);
      ctx.fillStyle = `rgba(${120 + ((b + r) % 3) * 14},${110 + ((b * 3 + r) % 4) * 10},${200},${0.05 + ((b * 7 + r) % 5) * 0.012})`;
      rr(ctx, x + 3, y + 3, 82, 52, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,6,26,.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // big gothic arches
  for (let i = 0; i < 3; i++) {
    const ax = 210 + i * 430;
    ctx.save();
    ctx.fillStyle = 'rgba(8,5,24,.72)';
    ctx.beginPath();
    ctx.moveTo(ax - 120, 470);
    ctx.lineTo(ax - 120, 250);
    ctx.quadraticCurveTo(ax - 108, 110, ax, 84);
    ctx.quadraticCurveTo(ax + 108, 110, ax + 120, 250);
    ctx.lineTo(ax + 120, 470);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,130,255,.3)';
    ctx.lineWidth = 6;
    ctx.stroke();
    // inner glow
    const g = ctx.createRadialGradient(ax, 330, 10, ax, 330, 170);
    g.addColorStop(0, 'rgba(120,90,255,.24)');
    g.addColorStop(1, 'rgba(120,90,255,0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  // pillars
  for (const px of [40, W - 112]) {
    const pg = ctx.createLinearGradient(px, 0, px + 72, 0);
    pg.addColorStop(0, '#1a1438');
    pg.addColorStop(0.4, '#4a3f86');
    pg.addColorStop(0.65, '#2e265c');
    pg.addColorStop(1, '#120e2c');
    ctx.fillStyle = pg;
    ctx.fillRect(px, 0, 72, GROUND);
    for (const cy of [80, 470]) {
      ctx.fillStyle = '#5a4f9e';
      rr(ctx, px - 10, cy, 92, 30, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      rr(ctx, px - 6, cy + 3, 84, 8, 4); ctx.fill();
    }
    // vines
    ctx.strokeStyle = 'rgba(80,180,120,.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 56, 100);
    for (let k = 0; k < 12; k++) ctx.quadraticCurveTo(px + 56 + (k % 2 ? 16 : -12), 130 + k * 30, px + 56 + (k % 3) * 4, 160 + k * 30);
    ctx.stroke();
  }
  // floor in perspective
  const fl = ctx.createLinearGradient(0, GROUND, 0, H);
  fl.addColorStop(0, '#4c3f86');
  fl.addColorStop(0.35, '#3c316e');
  fl.addColorStop(1, '#211a44');
  ctx.fillStyle = fl;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  // floor tiles in perspective
  const vx = W / 2, vy = 320;
  for (let i = 0; i <= 16; i++) {
    const xb = (i / 16) * W;
    const xt = vx + (xb - vx) * 0.7;
    ctx.strokeStyle = 'rgba(12,8,34,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(xt, GROUND); ctx.lineTo(xb, H); ctx.stroke();
  }
  for (let k = 1; k < 7; k++) {
    const y = GROUND + Math.pow(k / 7, 1.5) * (H - GROUND);
    ctx.strokeStyle = 'rgba(12,8,34,.42)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // floor edge highlight
  ctx.fillStyle = 'rgba(190,170,255,.28)';
  ctx.fillRect(0, GROUND, W, 4);
  // rune circle in the arena center
  ctx.save();
  ctx.translate(W / 2, 652);
  ctx.scale(1, 0.3);
  ctx.strokeStyle = 'rgba(140,120,255,.28)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 360, 0, TAU); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 310, 0, TAU); ctx.stroke();
  ctx.restore();
  return c;
}

interface FloatDmg { x: number; y: number; text: string; color: string; size: number; life: number; max: number; vy: number; }
interface Coin { x: number; y: number; vx: number; vy: number; life: number; gy: number; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('idle');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.44, thr: 0.6, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.1, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1, x: W / 2, y: H / 2 });

  const g = {
    phase: 'menu' as 'menu' | 'play',
    s: null as IdleState | null,
    best: store.get<number>('idle:best', 0),
    floats: [] as FloatDmg[],
    coins: [] as Coin[],
    heroLunge: 0,
    slashT: 0,
    monHitT: 0,
    monDieT: 0,
    monX: MON_X,
    monTierShown: 0,
    banner: '',
    bannerT: 0,
    flash: 0,
    buyFlash: [0, 0, 0, 0],
    clickSpark: 0,
    autoFloatT: 0,
    heroHurt: 0,
  };

  function startGame() {
    g.s = createGame();
    g.floats = [];
    g.coins = [];
    g.heroLunge = 0;
    g.slashT = 0;
    g.monHitT = 0;
    g.monDieT = 0;
    g.monX = MON_X;
    g.banner = stageName(1);
    g.bannerT = 1.4;
    g.flash = 0.6;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.1, 'triangle', 0.14);
    sfx.tone(523, 0.14, 'triangle', 0.14, undefined, 0.09);
  }

  function addFloat(x: number, y: number, text: string, color: string, size = 26) {
    g.floats.push({ x, y, text, color, size, life: 0.95, max: 0.95, vy: -90 - size });
    if (g.floats.length > 16) g.floats.shift();
  }

  function doClick(s: IdleState, x: number, y: number) {
    if (g.monDieT > 0.25) return;
    const onMon = Math.hypot(x - g.monX, y - 400) < 190 || (x > g.monX - 150 && x < g.monX + 150 && y > 250 && y < 590);
    if (!onMon) return;
    const before = s.stage;
    const dmg = clickHit(s);
    g.heroLunge = 1;
    g.slashT = 1;
    g.monHitT = 1;
    g.clickSpark = 1;
    const crit = s.lastHitDmg > clickDamage(s) * 1.5;
    addFloat(g.monX + rand(-40, 40), 330 + rand(-20, 20), `${crit ? '💥 ' : ''}${Math.round(dmg)}`, crit ? '#ffd166' : '#ffffff', crit ? 40 : 26);
    parts.burst(g.monX - 20 + rand(-30, 30), 420 + rand(-40, 40), crit ? 14 : 7, {
      colors: crit ? ['#ffd166', '#ff9a3d', '#fff'] : ['#ffffff', '#b9a8ff'], speed: crit ? 300 : 190, size: 4, life: 0.35,
    });
    sfx.noise(0.04, 0.07, crit ? 2600 : 1800, 2);
    sfx.tone(crit ? 880 : 520, 0.06, 'triangle', crit ? 0.12 : 0.08, crit ? 1300 : 380);
    if (s.stage !== before) onKill(s, before);
  }

  function onKill(s: IdleState, _from: number) {
    const boss = s.events.includes('bosskill');
    g.monDieT = 1;
    g.flash = boss ? 1 : 0.55;
    cam.shake(boss ? 0.6 : 0.25);
    const gold = s.lastKillGold;
    addFloat(g.monX, 290, `+${fmt(gold)} gold`, '#ffd166', boss ? 40 : 28);
    const n = boss ? 26 : 12;
    for (let i = 0; i < n; i++) {
      g.coins.push({ x: g.monX + rand(-40, 40), y: 420 + rand(-30, 30), vx: rand(-160, 160), vy: rand(-420, -220), life: 1.1, gy: 640 + rand(-10, 20) });
    }
    parts.burst(g.monX, 420, boss ? 44 : 22, { colors: ['#ffd166', '#ff9a3d', '#fff', '#b9a8ff'], speed: boss ? 420 : 280, size: 5, life: 0.8, grav: 420 });
    if (boss) {
      sfx.tone(523, 0.14, 'triangle', 0.18);
      sfx.tone(659, 0.14, 'triangle', 0.18, undefined, 0.12);
      sfx.tone(1046, 0.3, 'triangle', 0.18, undefined, 0.24);
      g.banner = 'BOSS DOWN!';
      g.bannerT = 1.4;
      const sc = gameScore(s);
      recordScore('idle', sc);
      if (sc > g.best) { g.best = sc; store.set('idle:best', g.best); }
    } else {
      sfx.tone(660, 0.08, 'triangle', 0.12, 880);
      g.banner = stageName(s.stage);
      g.bannerT = 1.1;
    }
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    g.flash = Math.max(0, g.flash - dt * 2.4);
    g.bannerT = Math.max(0, g.bannerT - dt);
    g.heroLunge = Math.max(0, g.heroLunge - dt * 4.5);
    g.slashT = Math.max(0, g.slashT - dt * 5);
    g.monHitT = Math.max(0, g.monHitT - dt * 6);
    g.heroHurt = Math.max(0, g.heroHurt - dt * 3);
    g.clickSpark = Math.max(0, g.clickSpark - dt * 5);
    for (let i = 0; i < 4; i++) g.buyFlash[i] = Math.max(0, g.buyFlash[i] - dt * 2.4);
    parts.update(dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.max(0, 1 - dt * 1.6);
      if (f.life <= 0) g.floats.splice(i, 1);
    }
    for (let i = g.coins.length - 1; i >= 0; i--) {
      const c = g.coins[i];
      c.life -= dt;
      c.vy += 1300 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y > c.gy) { c.y = c.gy; c.vy *= -0.42; c.vx *= 0.7; }
      if (c.life <= 0) g.coins.splice(i, 1);
    }

    const s = g.s;
    if (g.phase === 'play' && s) {
      // boss appears → notification
      if (isBossStage(s.stage) && s.monster.boss && g.monTierShown !== s.stage) {
        g.monTierShown = s.stage;
        g.banner = '⚠ BOSS INCOMING!';
        g.bannerT = 1.6;
        g.flash = 0.8;
        cam.shake(0.5);
        sfx.tone(140, 0.5, 'sawtooth', 0.18, 70);
      }
      if (g.monDieT > 0) {
        g.monDieT -= dt;
        if (g.monDieT <= 0) {
          g.monDieT = 0;
          g.monX = MON_X;
          g.monTierShown = 0;
        }
      }
      // retreat the monster at birth
      const targetX = MON_X + (g.monDieT > 0 ? 80 : 0);
      g.monX += (targetX - g.monX) * Math.min(1, dt * 8);

      // beat yourself
      const beforeStage = s.stage;
      const hpBefore = s.monster.hp;
      step(s, dt);
      // Collects damage automatically to a floating number every ~0.45s
      g.autoFloatT -= dt;
      if (s.stage !== beforeStage) {
        onKill(s, beforeStage);
      }
      for (const ev of drainEvents(s)) {
        if (ev === 'crit') g.monHitT = Math.max(g.monHitT, 0.5);
        else if (ev === 'rage') {
          cam.shake(0.3);
          g.banner = `🔥 RAGE! x2 damage ${RAGE_TIME}s`;
          g.bannerT = 1.4;
          addFloat(g.monX, 280, '🔥 ENRAGED!', '#ffb020', 34);
          parts.burst(g.monX, 420, 34, { colors: ['#ffb020', '#ff5a3a', '#fff'], speed: 300, size: 5, life: 0.7 });
          sfx.tone(220, 0.16, 'sawtooth', 0.18, 440);
          sfx.tone(660, 0.22, 'triangle', 0.16, 990);
        } else if (ev === 'rageEnd') {
          addFloat(g.monX, 280, 'Rage over', '#b9c4e8', 20);
        }
      }
      if (g.autoFloatT <= 0 && g.monDieT <= 0) {
        const dealt = hpBefore - s.monster.hp;
        if (dealt > 0.5) addFloat(g.monX + rand(-30, 30), 300 + rand(-12, 12), `${Math.round(dealt)}`, '#9fe8ff', 20);
        g.autoFloatT = 0.5;
      }

      // Shortcuts 1-4 buy upgrades
      const keyMap: Record<string, UpgradeId> = { '1': 'sword', '2': 'aura', '3': 'boots', '4': 'crown' };
      const ids: UpgradeId[] = ['sword', 'aura', 'boots', 'crown'];
      for (const k of Object.keys(keyMap)) {
        if (st.pressed.has(k)) tryBuy(s, keyMap[k], ids.indexOf(keyMap[k]));
      }
      if (st.pressed.has(' ')) doClick(s, g.monX, 400);
      if (st.pressed.has('Escape')) g.phase = 'menu';

      // click: buy upgrades or kill monsters
      for (const c of st.clicks) {
        let bought = false;
        for (let i = 0; i < 4; i++) {
          if (inRect(cardRect(i), c.x, c.y)) {
            tryBuy(s, ids[i], i);
            bought = true;
            break;
          }
        }
        if (!bought) doClick(s, c.x, c.y);
      }
    } else if (g.phase === 'menu') {
      for (const c of st.clicks) {
        if (inRect(PLAY_BTN, c.x, c.y)) startGame();
      }
    }

    // ─────────── draw ───────────
    if (!BG) BG = buildBg();
    ctx.save();
    ctx.translate(cam.shakeX + cam.roll * 120, cam.shakeY);
    ctx.drawImage(BG, 0, 0);
    // dynamic layer of air in the cave: embers of fire flying up + thin mist on the floor
    motes(ctx, W, H, t, { colors: ['#ffb066', '#ffe27a', '#9f8fff'], n: 28, seed: 9, rise: 16, area: [0, 90, W, 520] });
    if (g.phase === 'play') {
      const mist = ctx.createLinearGradient(0, 520, 0, 690);
      mist.addColorStop(0, 'rgba(130,110,230,0)');
      mist.addColorStop(1, 'rgba(130,110,230,.22)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 520, W, 190);
      // Light streaks across the floor create depth
      for (let k = 0; k < 3; k++) {
        const sx = ((t * 26 + k * 470) % (W + 420)) - 210;
        const sg = ctx.createRadialGradient(sx, 640, 10, sx, 640, 200);
        sg.addColorStop(0, 'rgba(180,160,255,.10)');
        sg.addColorStop(1, 'rgba(180,160,255,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.ellipse(sx, 640, 200, 46, 0, 0, TAU); ctx.fill();
      }
    }

    // torches on the wall (animated)
    for (const tx of [180, 640, 1100]) {
      const ty = 250;
      const fl = 0.75 + 0.25 * Math.sin(t * 9 + tx);
      ctx.fillStyle = '#3a2a1a';
      rr(ctx, tx - 6, ty, 12, 46, 3); ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(tx, ty - 8, 2, tx, ty - 8, 150 * fl);
      glow.addColorStop(0, 'rgba(255,200,110,.55)');
      glow.addColorStop(0.4, 'rgba(255,140,50,.22)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(tx, ty - 8, 150 * fl, 0, TAU); ctx.fill();
      const sway = Math.sin(t * 11 + tx) * 4;
      // Flame: orange outer layer, yellow middle layer, bright core
      ctx.fillStyle = 'rgba(255,130,50,.92)';
      ctx.beginPath();
      ctx.ellipse(tx + sway * 0.4, ty - 14 * fl, 12, 20 * fl, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx - 9, ty - 18 * fl);
      ctx.quadraticCurveTo(tx + sway, ty - 46 * fl, tx + 9, ty - 18 * fl);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,225,130,.95)';
      ctx.beginPath();
      ctx.ellipse(tx + sway * 0.6, ty - 12 * fl, 6.5, 12 * fl, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,220,.9)';
      ctx.beginPath();
      ctx.ellipse(tx + sway * 0.7, ty - 9 * fl, 3, 6 * fl, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    if (g.phase === 'menu' || !s) {
      drawMenu(ctx, t, st.ptr.x, st.ptr.y);
    } else {
      drawBattle(ctx, t, s);
    }
    parts.draw(ctx);
    ctx.restore();

    if (g.phase === 'play' && s) drawHud(ctx, t, s, st.ptr.x, st.ptr.y);
    if (g.bannerT > 0 && g.phase === 'play') {
      ctx.save();
      ctx.globalAlpha = clamp(g.bannerT / 0.4, 0, 1);
      glowText(ctx, g.banner, W / 2, 140, { size: 44, color: g.banner.includes('BOSS') ? '#ffb3c0' : '#ffe27a', glow: g.banner.includes('BOSS') ? '#ff3a5a' : '#ffb020', blur: 22 });
      ctx.restore();
    }
    vignette(ctx, W, H, 0.44);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, { bloom: 0.44 + g.flash * 0.3, chroma: 0.2, flash: g.flash * 0.09, glitch: 0 });
    st.endFrame();
  });

  function tryBuy(s: IdleState, id: UpgradeId, idx: number) {
    const cost = upgradeCost(s, id);
    if (buyUpgrade(s, id)) {
      g.buyFlash[idx] = 1;
      addFloat(cardRect(idx).x + CARD_W / 2, CARD_Y - 12, '↑ UPGRADE!', '#8affc4', 24);
      parts.burst(cardRect(idx).x + CARD_W / 2, CARD_Y + CARD_H / 2, 12, { colors: ['#8affc4', '#ffd166', '#fff'], speed: 180, size: 4, life: 0.5 });
      sfx.tone(660, 0.08, 'triangle', 0.12);
      sfx.tone(990, 0.12, 'triangle', 0.12, undefined, 0.07);
    } else {
      sfx.tone(180, 0.07, 'square', 0.06);
      addFloat(cardRect(idx).x + CARD_W / 2, CARD_Y - 10, `Missing ${fmt(cost - s.gold)} gold`, '#ff9aa8', 20);
    }
  }

  function drawBattle(ctx: Ctx, t: number, s: IdleState) {
    const m = s.monster;
    const monsterSpec = m.boss ? BOSS_SPEC : MON_PRESETS[(m.tier + (m.boss ? 1 : 0)) % MON_PRESETS.length];
    const monSize = m.boss ? 228 : 168;
    const dieK = g.monDieT > 0 ? clamp(g.monDieT, 0, 1) : 0;
    const monAlpha = dieK > 0 ? clamp(dieK * 1.8, 0, 1) : 1;
    const monScale = dieK > 0 ? 0.9 + (1 - dieK) * 0.35 : 1 + Math.sin(t * 3) * 0.012;
    const hitOff = g.monHitT * 10;
    const lunge = g.heroLunge;
    const hx = HERO_X + lunge * 70;
    const hy = GROUND + 8;

    // monster aura (boss red, normal purple)
    ctx.save();
    const auraCol = m.boss ? 'rgba(255,70,90,' : 'rgba(160,120,255,';
    const ag = ctx.createRadialGradient(g.monX, 430, 10, g.monX, 430, m.boss ? 230 : 170);
    ag.addColorStop(0, auraCol + (0.34 + 0.08 * Math.sin(t * 4)) + ')');
    ag.addColorStop(1, auraCol + '0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = ag;
    ctx.fillRect(g.monX - 260, 180, 520, 500);
    ctx.restore();

    // shadows
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.ellipse(hx + 6, hy + 4, 62, 18, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(g.monX + 8, hy + 8, monSize * 0.4, monSize * 0.12, 0, 0, TAU); ctx.fill();

    // monster
    if (monAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = monAlpha;
      ctx.translate(g.monX + hitOff, hy - (1 - dipFor(monAlpha)) * 40);
      ctx.scale(monScale, monScale);
      ctx.translate(-g.monX, -hy);
      ctx.save();
      ctx.translate(g.monX, hy);
      const faceLeft = true;
      drawAnimeChar(ctx, monsterSpec, 0, 0, monSize, { pose: m.boss ? 'attack' : g.monHitT > 0.4 ? 'hurt' : 'idle', facing: faceLeft ? 'left' : 'right', t: t + 1.3, cache: false });
      ctx.restore();
      // hit flash overlay
      if (g.monHitT > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = g.monHitT * 0.5;
        const fg = ctx.createRadialGradient(g.monX, 440, 10, g.monX, 440, monSize * 0.8);
        fg.addColorStop(0, 'rgba(255,220,190,.9)');
        fg.addColorStop(1, 'rgba(255,120,80,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(g.monX, 440, monSize * 0.8, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // hero
    ctx.save();
    if (g.slashT > 0.05) {
      // slash arc
      ctx.save();
      ctx.translate(hx + 76, 430);
      ctx.rotate(-0.7 + (1 - g.slashT) * 1.3);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,240,190,${g.slashT})`;
      ctx.lineWidth = 14 * g.slashT + 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 96, -1.1, 0.7);
      ctx.stroke();
      ctx.strokeStyle = `rgba(140,200,255,${g.slashT * 0.8})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 112, -1.0, 0.6);
      ctx.stroke();
      ctx.restore();
    }
    drawAnimeChar(ctx, HERO, hx, hy, 176, { pose: lunge > 0.08 ? 'attack' : 'idle', facing: 'right', t: t + lunge * 0.6, cache: false });
    ctx.restore();

    // click spark ring
    if (g.clickSpark > 0.05) {
      ctx.save();
      ctx.globalAlpha = g.clickSpark;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(g.monX - 30, 420, 30 + (1 - g.clickSpark) * 70, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // coins
    for (const c of g.coins) {
      ctx.save();
      ctx.translate(c.x, c.y);
      const sq = Math.abs(Math.cos(t * 10 + c.x * 0.05));
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.ellipse(0, 0, 11 * (0.4 + 0.6 * sq), 11, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.ellipse(-3, -3, 3 * sq, 3, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // monster HP bar + nameplate
    if (dieK <= 0.05) {
      const bw = m.boss ? 380 : 300, bx = g.monX - bw / 2, by = m.boss ? 196 : 224;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = m.boss ? '#ffb3c0' : '#e8e0ff';
      ctx.font = `900 ${m.boss ? 26 : 22}px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.shadowColor = 'rgba(0,0,0,.7)';
      ctx.shadowBlur = 8;
      ctx.fillText(`${m.boss ? '👑 ' : ''}${m.name}`, g.monX, by - 14);
      ctx.shadowBlur = 0;
      glass(ctx, bx, by, bw, 26, 13, { top: 'rgba(20,12,40,.85)', fill: 'rgba(10,6,24,.9)', bottom: 'rgba(6,4,16,.92)', border: m.boss ? 'rgba(255,120,140,.7)' : 'rgba(170,150,255,.5)', shadow: 10 });
      const ratio = clamp(m.hp / m.maxHp, 0, 1);
      const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (m.boss) { hg.addColorStop(0, '#ff3a5a'); hg.addColorStop(1, '#ff9a3d'); }
      else { hg.addColorStop(0, '#6affd6'); hg.addColorStop(0.6, '#ffd166'); hg.addColorStop(1, '#ff7a6b'); }
      ctx.fillStyle = hg;
      rr(ctx, bx + 3, by + 3, Math.max(6, (bw - 6) * ratio), 20, 10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      rr(ctx, bx + 8, by + 5, Math.max(2, (bw - 6) * ratio - 10), 6, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${fmt(Math.ceil(m.hp))} / ${fmt(m.maxHp)}`, g.monX, by + 42);
      ctx.restore();
    }

    // auto-dps small hint ring around hero
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    const hg2 = ctx.createRadialGradient(hx, 480, 20, hx, 480, 130 + pulse * 10);
    hg2.addColorStop(0, 'rgba(120,190,255,.18)');
    hg2.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = hg2;
    ctx.beginPath(); ctx.arc(hx, 480, 140 + pulse * 10, 0, TAU); ctx.fill();
    ctx.restore();

    // clicking hint
    if (s.kills === 0 && s.clicks < 2) {
      ctx.save();
      ctx.textAlign = 'center';
      const yy = 618 + Math.sin(t * 4) * 4;
      ctx.fillStyle = 'rgba(10,8,24,.62)';
      rr(ctx, g.monX - 150, yy - 24, 300, 38, 19); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('👆 Click a monster to slash!', g.monX, yy + 2);
      ctx.restore();
    }

    // floating damage numbers
    for (const f of g.floats) {
      const k = f.life / f.max;
      ctx.save();
      ctx.globalAlpha = clamp(k * 1.7, 0, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${f.size}px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = Math.max(3, f.size * 0.16);
      ctx.strokeStyle = 'rgba(12,6,24,.85)';
      ctx.lineJoin = 'round';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function dipFor(a: number) {
    // Monsters fall when they die: reduced alpha leads to lowering
    return 1 - (1 - a) * 0.6;
  }

  function drawHud(ctx: Ctx, t: number, s: IdleState, px: number, py: number) {
    // top-left: hero + stage
    glass(ctx, 18, 14, 330, 82, 18, { sheen: t * 0.3 });
    drawAnimePortrait(ctx, HERO, 60, 55, 56, {});
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = s.monster.boss ? '#ffb3c0' : '#ffd166';
    ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(stageName(s.stage), 102, 44);
    ctx.fillStyle = '#c9d4f5';
    ctx.font = `600 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Defeated ${s.kills} enemies · ${s.bossKills} bosses · Best ${fmt(g.best)}`, 102, 66);
    ctx.fillStyle = '#9fe8ff';
    ctx.font = `700 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Next floor: ${s.stage + 1}${isBossStage(s.stage + 1) ? ' (BOSS)' : ''}`, 102, 84);

    // top-center: click & dps
    glass(ctx, W / 2 - 190, 14, 380, 56, 16, { sheen: t * 0.3 });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`⚔️ Manual slash ${Math.round(clickDamage(s))}`, W / 2 - 88, 38);
    ctx.fillStyle = '#9fe8ff';
    ctx.fillText(`✨ Auto attack ${dps(s).toFixed(1)}/s`, W / 2 + 92, 38);
    ctx.fillStyle = '#b9c4e8';
    ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    if (s.rageT > 0) {
      ctx.fillStyle = '#ffb020';
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🔥 RAGE x2 DAMAGE · ${s.rageT.toFixed(1)}s`, W / 2, 58);
    } else {
      const rw = 150, rx = W / 2 - rw / 2;
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, rx, 50, rw, 8, 4); ctx.fill();
      ctx.fillStyle = '#ff9f3d';
      rr(ctx, rx, 50, Math.max(4, rw * (s.rage / RAGE_NEED)), 8, 4); ctx.fill();
      ctx.fillStyle = '#c9b9a0';
      ctx.font = `600 11px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Manual slash ${s.rage}/${RAGE_NEED} → Rage x2`, W / 2, 72);
    }

    // top-right: gold
    glass(ctx, W - 420, 14, 280, 82, 18, { sheen: t * 0.3 });
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🪙 ${fmt(s.gold)}`, W - 158, 50);
    ctx.fillStyle = '#c9b99a';
    ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Total earned ${fmt(s.totalGold)} · x${(1 + upgradeLevel(s, 'crown') * 0.15).toFixed(2)} gold`, W - 158, 72);

    // upgrade cards
    const ids: UpgradeId[] = ['sword', 'aura', 'boots', 'crown'];
    for (let i = 0; i < 4; i++) {
      const u = s.upgrades[i];
      const r = cardRect(i);
      const cost = upgradeCost(s, ids[i]);
      const can = s.gold >= cost;
      const hov = inRect(r, px, py);
      const fl = g.buyFlash[i];
      ctx.save();
      glass(ctx, r.x, r.y, r.w, r.h, 16, {
        top: can ? (hov ? 'rgba(84,64,24,.95)' : 'rgba(52,40,20,.92)') : 'rgba(30,28,44,.9)',
        fill: can ? 'rgba(24,16,10,.92)' : 'rgba(14,12,24,.92)',
        bottom: 'rgba(8,6,14,.96)',
        border: can ? (hov ? 'rgba(255,220,120,.85)' : 'rgba(255,190,90,.45)') : 'rgba(120,120,160,.28)',
        glow: fl > 0 ? `rgba(138,255,196,${fl})` : undefined, shadow: hov && can ? 22 : 12,
      });
      ctx.globalAlpha = can ? 1 : 0.62;
      // hotkey badge
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      rr(ctx, r.x + 10, r.y + 10, 24, 24, 7); ctx.fill();
      ctx.fillStyle = '#e8e0ff';
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), r.x + 22, r.y + 23);
      // icon
      ctx.font = `30px system-ui, sans-serif`;
      ctx.fillText(u.icon, r.x + 58, r.y + 30);
      // name + level
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(u.name, r.x + 84, r.y + 30);
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(`Lv ${u.level}`, r.x + r.w - 14, r.y + 30);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#c9d4f5';
      ctx.font = `500 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(u.desc, r.x + 14, r.y + 56);
      // cost
      ctx.fillStyle = can ? '#ffd166' : '#ff9aa8';
      ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🪙 ${fmt(cost)}`, r.x + 14, r.y + 82);
      ctx.textAlign = 'right';
      ctx.fillStyle = can ? '#8affc4' : '#a89aa8';
      ctx.font = `700 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(can ? 'MUA ▲' : 'NOT ENOUGH GOLD', r.x + r.w - 14, r.y + 82);
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.font = `600 12.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / click a monster: manual slash · 1-4: buy upgrade · Esc: menu', 22, CARD_Y - 12);
    ctx.restore();
  }

  function drawMenu(ctx: Ctx, t: number, px: number, py: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,4,18,.46)';
    ctx.fillRect(0, 0, W, H);
    motes(ctx, W, H, t, { colors: ['#ffd166', '#c78aff', '#9fe8ff'], n: 26, seed: 17, rise: 10 });
    glass(ctx, W / 2 - 430, 54, 860, 612, 28, {
      top: 'rgba(66,44,120,.93)', fill: 'rgba(16,12,34,.92)', bottom: 'rgba(6,5,16,.97)',
      border: 'rgba(190,160,255,.55)', glow: 'rgba(140,110,255,.32)', sheen: t, shadow: 46,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(0, 102, 0, 170);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#ffe27a');
    tg.addColorStop(1, '#ff9a3d');
    ctx.save();
    ctx.shadowColor = 'rgba(255,170,60,.8)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = tg;
    ctx.font = `900 58px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('⚔️ IDLE HERO', W / 2, 152);
    ctx.restore();
    ctx.fillStyle = '#d9c8ff';
    ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('IDLE HERO · CLIMB ENDLESS FLOORS · BOSS EVERY 10 FLOORS', W / 2, 190);
    ctx.fillStyle = '#f0e6ff';
    ctx.font = `500 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('The hero attacks monsters automatically by DPS. Click or Space for a stronger manual slash, earn gold for kills.', W / 2, 226);
    ctx.fillText('Spend gold on 4 upgrades (sword, aura, wind boots, crown) — keys 1 2 3 4 or click a card.', W / 2, 252);

    // showcase: hero vs monster
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    rr(ctx, W / 2 - 360, 282, 720, 180, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(180,160,255,.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawAnimeChar(ctx, HERO, W / 2 - 190, 456, 150, { pose: 'attack', facing: 'right', t, cache: false });
    drawAnimeChar(ctx, MON_PRESETS[0], W / 2 + 150, 456, 140, { pose: 'idle', facing: 'left', t: t + 0.8, cache: false });
    drawAnimeChar(ctx, BOSS_SPEC, W / 2 + 300, 448, 100, { pose: 'attack', facing: 'left', t: t + 1.6, cache: false });
    // gold coins deco
    for (let i = 0; i < 7; i++) {
      const cx = W / 2 - 60 + i * 44, cy = 400 + Math.sin(t * 2 + i) * 12 - (i % 3) * 10;
      ctx.fillStyle = i % 2 ? '#ffd166' : '#ffe9a8';
      ctx.beginPath(); ctx.ellipse(cx, cy, 8, 10, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    drawButton(ctx, PLAY_BTN, '▶  Enter the cave', { hover: inRect(PLAY_BTN, px, py), size: 24, color: ['#5a2ac2', '#9a5cff'] });
    ctx.fillStyle = 'rgba(255,255,255,.46)';
    ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Your best: ${fmt(g.best)} points · Progress saved on boss kill`, W / 2, 604);
    ctx.restore();
  }

  return () => { stop(); fx.dispose(); st.destroy(); };
}
