// MOBA — GameVerse Flagship #2. Render Canvas2D, HUD, minimap, shop, input, audio procedural.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU, fmt,
} from '../../../engine/core';
import { glass, glowText, vignette, glow } from '../../../engine/fx';
import { Camera25D } from '../../../engine/cam25d';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS } from '../../../engine/animeChar';
import { heroOr } from '../../../characters/active';
import { drawMainChar, drawMainPortrait } from '../../../characters/mainCast';
import {
  MobaState, Unit, Team, ChampKind, CHAMPS, ITEMS, WORLD, RED_BASE, BLUE_BASE,
  newMoba, stepMoba, playerUnit, bases, champs, emptyInput, buyItem,
} from './logic';

const W = 1280, H = 720;

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const TEAM_COL: [string, string] = ['#ff6b5c', '#4da3ff'];
const TEAM_RGB: [string, string] = ['255,107,92', '77,163,255'];
const TEAM_LIGHT: [string, string] = ['#ffc2b8', '#b9dcff'];
const TEAM_DARK: [string, string] = ['#8f2620', '#1b4a8f'];

function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('moba');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam = new Camera25D(W, H, { scaleY: 1, followDamping: 8, lookAheadTime: 0.1 });

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    pick: 'kiem' as ChampKind,
    s: newMoba(1, 'kiem'),
    cam: { x: 0, y: 0 },
    shake: 0,
    hitStop: 0,
    heartT: 0,
    hurt: 0,
    shop: false,
    toast: '',
    toastT: 0,
    toastColor: '#9fd0ff',
    feed: [] as { msg: string; t: number; color: string }[],
    prevCast: [false, false, false, false],
    prevBuy: [false, false, false, false],
    overT: 0,
    time: 0,
    fogT: 0,
  };

  const startBtn: Rect = { x: W / 2 - 150, y: 592, w: 300, h: 64 };
  const againBtn: Rect = { x: W / 2 - 250, y: 540, w: 230, h: 60 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 540, w: 230, h: 60 };
  const pauseResumeBtn: Rect = { x: W / 2 - 260, y: H / 2 + 80, w: 160, h: 52 };
  const pauseReplayBtn: Rect = { x: W / 2 - 80, y: H / 2 + 80, w: 160, h: 52 };
  const pauseChampBtn: Rect = { x: W / 2 + 100, y: H / 2 + 80, w: 160, h: 52 };
  const pickRects: { kind: ChampKind; r: Rect }[] = [
    { kind: 'kiem', r: { x: 124, y: 240, w: 240, h: 306 } },
    { kind: 'phap', r: { x: 388, y: 240, w: 240, h: 306 } },
    { kind: 'xathu', r: { x: 652, y: 240, w: 240, h: 306 } },
    { kind: 'satthu', r: { x: 916, y: 240, w: 240, h: 306 } },
  ];
  const skillRects: Rect[] = [0, 1, 2, 3].map((i) => ({ x: W / 2 - 150 + i * 78, y: H - 88, w: 64, h: 64 }));
  const shopRects: Rect[] = [0, 1, 2, 3].map((i) => ({ x: W / 2 - 260, y: 240 + i * 62, w: 520, h: 52 }));

  function toast(text: string, color: string) {
    g.toast = text;
    g.toastT = 2.4;
    g.toastColor = color;
  }
  function addFeed(msg: string, color: string) {
    if (!msg) return;
    g.feed.unshift({ msg, t: 4.5, color });
    if (g.feed.length > 5) g.feed.length = 5;
  }

  function start() {
    g.s = newMoba(Math.floor(Math.random() * 1e9) + 1, g.pick);
    g.cam.x = 0;
    g.cam.y = 0;
    g.shake = 0;
    g.hurt = 0;
    g.shop = false;
    g.toast = '';
    g.toastT = 0;
    g.feed = [];
    g.overT = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.12, 'triangle', 0.14, undefined, 0.1);
    toast('Minions spawn in 3 seconds — push lanes and destroy the enemy base!', '#9fd0ff');
  }

  function finish() {
    g.phase = 'over';
    g.overT = 0;
    const s = g.s;
    const won = s.winner === 0;
    const p = playerUnit(s);
    recordScore('moba', (won ? 1500 : 400) + (p.kills ?? 0) * 80 + (p.lvl ?? 1) * 30);
    const wins = store.get<number>('moba:wins', 0) + (won ? 1 : 0);
    store.set('moba:wins', wins);
    if (won) [523, 659, 784, 1047, 1319].forEach((n, i) => sfx.tone(n, 0.22, 'triangle', 0.18, undefined, i * 0.11));
    else [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.24, 'triangle', 0.18, undefined, i * 0.12));
  }

  // ---------- screen <-> world ----------
  const toWorld = (sx: number, sy: number) => ({ x: sx + cam.x, y: sy + cam.y });

  function pointerAim(p: Unit): { x: number; y: number } {
    if (st.ptr.x >= 0 && (st.ptr.down || st.ptr.x < W - 220)) {
      const w = toWorld(st.ptr.x, st.ptr.y);
      if (Math.hypot(w.x - p.x, w.y - p.y) > 12) return w;
    }
    // auto aim at nearest enemy
    let best: Unit | null = null;
    let bd = 1e9;
    for (const u of g.s.units) {
      if (!u.alive || u.team === p.team || u.kind === 'camp') continue;
      const d = Math.hypot(u.x - p.x, u.y - p.y);
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    return best ? { x: best.x, y: best.y } : { x: p.x + (p.faceX ?? 1) * 100, y: p.y + (p.faceY ?? 0) * 100 };
  }

  function handleEvents() {
    const s = g.s;
    for (const ev of s.events) {
      if (ev.type === 'kill') {
        if (ev.victimKind === 'champ') {
          addFeed(ev.msg, '#ffd166');
          sfx.tone(520, 0.1, 'square', 0.1, 280);
          sfx.noise(0.18, 0.14, 800, 0.8);
          const v = s.units.find((u) => u.id === ev.victim);
          if (v) parts.burst(v.x, v.y, 26, { colors: ['#ffd166', '#ff6b5c', '#fff'], speed: 240, life: 0.7, size: 5 });
          if (ev.victim === s.playerId) { g.hurt = 1; g.hitStop = Math.max(g.hitStop, 0.08); cam.shake(0.25); }
          if (ev.killer === s.playerId) { toast('Enemy killed! +300 gold', '#ffd166'); cam.shake(0.15); }
        }
      } else if (ev.type === 'tower') {
        addFeed(ev.msg, ev.team === 1 ? '#7dffb2' : '#ff9d8a');
        toast(ev.msg, ev.team === 1 ? '#7dffb2' : '#ff9d8a');
        sfx.tone(180, 0.35, 'sawtooth', 0.16, 70);
        sfx.noise(0.4, 0.2, 240, 0.6);
        g.shake = 1;
        g.hitStop = Math.max(g.hitStop, 0.12);
      } else if (ev.type === 'camp') {
        if (ev.team === 0) addFeed(ev.msg, '#7dffb2');
      } else if (ev.type === 'level') {
        if (ev.unit === s.playerId) {
          toast(`Level up ${ev.lvl}!`, '#ffe27a');
          sfx.tone(660, 0.12, 'triangle', 0.12);
          sfx.tone(880, 0.16, 'triangle', 0.12, undefined, 0.09);
          const p = playerUnit(s);
          parts.burst(p.x, p.y, 18, { colors: ['#ffe27a', '#fff'], speed: 170, life: 0.7, size: 3 });
        }
      } else if (ev.type === 'base') {
        g.hitStop = Math.max(g.hitStop, 0.2);
        addFeed(ev.msg, '#fff');
        finish();
      } else if (ev.type === 'skill') {
        if (ev.unit === s.playerId) {
          const sk = CHAMPS[g.pick].skills[ev.slot];
          sfx.tone(ev.slot === 3 ? 300 : 480, ev.slot === 3 ? 0.3 : 0.1, 'sawtooth', 0.11, ev.slot === 3 ? 90 : 220);
          if (ev.slot === 3) { g.shake = Math.max(g.shake, 0.6); g.hitStop = Math.max(g.hitStop, 0.08); }
        }
      }
    }
  }

  const stop = runLoop((dt, t) => {
    g.time = t;
    // ---------- menu ----------
    if (g.phase === 'menu') {
      for (const c of st.clicks) {
        for (const p of pickRects) if (inRect(p.r, c.x, c.y)) {
          g.pick = p.kind;
          sfx.unlock();
          sfx.tone(520, 0.07, 'triangle', 0.1);
        }
        if (inRect(startBtn, c.x, c.y) || st.pressed.has(' ') || st.pressed.has('Enter')) start();
      }
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'play') {
      const s = g.s;
      const p = playerUnit(s);
      if (st.pressed.has('p')) {
        g.phase = 'pause';
        sfx.tone(300, 0.06, 'sine', 0.1);
      } else {
        // movement keys
        const k = st.keys;
        let mx = 0, my = 0;
        if (k.has('a') || k.has('ArrowLeft')) mx -= 1;
        if (k.has('d') || k.has('ArrowRight')) mx += 1;
        if (k.has('w') || k.has('ArrowUp')) my -= 1;
        if (k.has('s') || k.has('ArrowDown')) my += 1;
        const aim = pointerAim(p);
        let cast: number | null = null;
        const keys4 = ['q', 'w', 'e', 'r'];
        for (let i = 0; i < 4; i++) if (st.pressed.has(keys4[i])) cast = i;
        // click skill buttons
        for (const c of st.clicks) {
          for (let i = 0; i < 4; i++) if (inRect(skillRects[i], c.x, c.y)) cast = i;
          if (inRect({ x: W - 118, y: H - 50, w: 100, h: 36 }, c.x, c.y)) g.shop = !g.shop;
        }
        if (st.pressed.has('b')) g.shop = !g.shop;
        // shop buy via 1-4 or click
        if (g.shop) {
          for (const c of st.clicks) {
            for (let i = 0; i < 4; i++) if (inRect(shopRects[i], c.x, c.y)) {
              if (buyItem(s, p, i)) {
                sfx.tone(740, 0.1, 'triangle', 0.12);
                toast(`Bought ${ITEMS[i].name}`, '#7dffb2');
              } else sfx.tone(180, 0.1, 'square', 0.08);
            }
          }
          for (let i = 0; i < 4; i++) if (st.pressed.has(String(i + 1))) {
            if (buyItem(s, p, i)) {
              sfx.tone(740, 0.1, 'triangle', 0.12);
              toast(`Bought ${ITEMS[i].name}`, '#7dffb2');
            } else sfx.tone(180, 0.1, 'square', 0.08);
          }
        }
        // move to pointer when clicking the world (not UI)
        let moveTo: { x: number; y: number } | null = null;
        if (st.ptr.down && st.ptr.x >= 0 && st.ptr.y > 46 && st.ptr.y < H - 100) {
          const onSkill = skillRects.some((r) => inRect(r, st.ptr.x, st.ptr.y));
          if (!onSkill) moveTo = toWorld(st.ptr.x, st.ptr.y);
        }
        const beforeHp = p.hp;
        let events: any[] = [];
        if (g.hitStop <= 0) {
          events = stepMoba(s, dt, { mx, my, aimX: aim.x, aimY: aim.y, cast, moveTo });
          if (p.hp < beforeHp - 0.5) {
            g.hurt = Math.min(1, g.hurt + (beforeHp - p.hp) / p.maxHp * 4);
          }
          handleEvents();
        }
        for (const ev of events) void ev;
        // camera dynamic
        const tx = clamp(p.x - W / 2, 0, WORLD - W);
        const ty = clamp(p.y - H / 2, 0, WORLD - H);
        cam.follow(tx + W / 2, ty + H / 2, (p as any).vx ?? 0, (p as any).vy ?? 0, dt);
        const enemiesNear = s.units.filter((u) => u.kind === 'champ' && u.team !== p.team && u.alive && Math.hypot(u.x - p.x, u.y - p.y) < 420).length;
        const skillActive = s.aoes.length > 0;
        cam.zoomTo(skillActive || enemiesNear >= 2 ? 1.12 : 1.0, dt);
        if (g.shake > 0) cam.shake(g.shake * 0.5);
        g.shake = Math.max(0, g.shake - dt * 2.2);
        g.hurt = Math.max(0, g.hurt - dt * 1.6);
        if (g.hitStop > 0) g.hitStop = Math.max(0, g.hitStop - dt);
        const _pl = playerUnit(s);
        if (_pl && _pl.hp > 0 && _pl.hp < _pl.maxHp * 0.35) {
          g.heartT -= dt;
          if (g.heartT <= 0) { g.heartT = 0.8; sfx.tone(90, 0.08, 'sine', 0.08, 70); }
        } else g.heartT = 0;
        if (g.toastT > 0) g.toastT -= dt;
        for (const f of g.feed) f.t -= dt;
        g.feed = g.feed.filter((f) => f.t > 0);
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has('Escape')) {
        g.phase = 'play';
        sfx.tone(340, 0.06, 'sine', 0.1);
      }
      for (const c of st.clicks) {
        if (inRect(pauseResumeBtn, c.x, c.y)) { g.phase = 'play'; sfx.tone(340, 0.06, 'sine', 0.1); }
        else if (inRect(pauseReplayBtn, c.x, c.y)) { start(); }
        else if (inRect(pauseChampBtn, c.x, c.y)) { g.phase = 'menu'; g.shop = false; }
      }
    } else if (g.phase === 'over') {
      g.overT += dt;
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) {
          g.phase = 'menu';
          g.shop = false;
        }
      }
    }
    parts.update(dt);

    // ================= DRAW =================
    ctx.clearRect(0, 0, W, H);
    if (g.phase === 'menu') {
      drawMenu(t);
      st.endFrame();
      return;
    }
    const s = g.s;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(cam.roll);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-W / 2 - cam.x, -H / 2 - cam.y);
    const sh = Math.max(g.shake, cam.trauma);
    if (sh > 0) ctx.translate((Math.random() - 0.5) * 10 * sh + cam.shakeX, (Math.random() - 0.5) * 10 * sh + cam.shakeY);
    drawWorld(t);
    ctx.restore();
    drawHud(t);
    if (g.shop && g.phase === 'play') drawShop();
    if (g.phase === 'pause') drawPause();
    if (g.phase === 'over') drawOver();
    if (g.hurt > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255,40,40,${g.hurt * 0.28})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    st.endFrame();
  });

  // ---------- WORLD DRAW ----------
    // ---------- static background (grass + river + dirt road) drawn once on a 1600×1600 sub-canvas ----------
  let groundCache: HTMLCanvasElement | null = null;

  function buildGround(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = WORLD;
    cv.height = WORLD;
    const c = cv.getContext('2d')!;
    // Ground: patch of grass + grass bushes + flowers scattered in rows
    const gr = c.createLinearGradient(0, 0, WORLD, WORLD);
    gr.addColorStop(0, '#14301f');
    gr.addColorStop(0.45, '#10261c');
    gr.addColorStop(1, '#0b1b19');
    c.fillStyle = gr;
    c.fillRect(0, 0, WORLD, WORLD);
    const cell = 120;
    for (let gx = 0; gx < WORLD / cell; gx++) {
      for (let gy = 0; gy < WORLD / cell; gy++) {
        const h = hash2(gx, gy);
        if (h < 0.55) {
          c.fillStyle = `rgba(70,140,90,${0.05 + h * 0.1})`;
          rr(c, gx * cell + h * 44, gy * cell + hash2(gy, gx) * 44, 84, 52, 22);
          c.fill();
        }
        c.fillStyle = `rgba(160,210,140,${0.08 + h * 0.07})`;
        for (let k = 0; k < 4; k++) {
          const px = gx * cell + hash2(gx * 5 + k, gy * 7) * cell;
          const py = gy * cell + hash2(gx * 3, gy * 11 + k) * cell;
          c.fillRect(px, py, 2, 6);
        }
        if (h > 0.93) {
          const px = gx * cell + hash2(gx * 13, gy) * cell;
          const py = gy * cell + hash2(gy * 17, gx) * cell;
          c.fillStyle = h > 0.97 ? 'rgba(255,214,120,.75)' : 'rgba(190,160,255,.7)';
          c.beginPath();
          c.arc(px, py, 2.6, 0, TAU);
          c.fill();
        }
      }
    }
    // Diagonal river: green water + grass bank (animated waves each frame)
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(8,28,36,.9)';
    c.lineWidth = 106;
    c.beginPath();
    c.moveTo(150, 150);
    c.lineTo(1450, 1450);
    c.stroke();
    const riverGrad = c.createLinearGradient(150, 150, 1450, 1450);
    riverGrad.addColorStop(0, 'rgba(26,86,136,.96)');
    riverGrad.addColorStop(0.5, 'rgba(38,134,196,.96)');
    riverGrad.addColorStop(1, 'rgba(22,80,126,.96)');
    c.strokeStyle = riverGrad;
    c.lineWidth = 92;
    c.beginPath();
    c.moveTo(150, 150);
    c.lineTo(1450, 1450);
    c.stroke();
    c.strokeStyle = 'rgba(180,225,150,.22)';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(112, 188);
    c.lineTo(1412, 1488);
    c.stroke();
    c.beginPath();
    c.moveTo(188, 112);
    c.lineTo(1488, 1412);
    c.stroke();
    c.restore();
    // 3 roads: dirt road with rim, roadbed, cake tracks
    const lanes = g.s.lanes;
    for (const lane of ['top', 'mid', 'bot'] as const) {
      const p = lanes[lane];
      const trace = () => {
        c.beginPath();
        c.moveTo(p[0].x, p[0].y);
        for (let i = 1; i < p.length; i++) c.lineTo(p[i].x, p[i].y);
      };
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(18,26,18,.55)';
      c.lineWidth = 112;
      trace();
      c.stroke();
      c.strokeStyle = 'rgba(122,108,74,.72)';
      c.lineWidth = 98;
      trace();
      c.stroke();
      c.strokeStyle = 'rgba(162,144,98,.55)';
      c.lineWidth = 66;
      trace();
      c.stroke();
      c.strokeStyle = 'rgba(88,76,48,.42)';
      c.lineWidth = 5;
      c.setLineDash([18, 26]);
      c.lineDashOffset = -20;
      trace();
      c.stroke();
      trace();
      c.lineDashOffset = 14;
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }
    return cv;
  }

  function drawWorld(t: number) {
    const s = g.s;

    // blit static background from secondary canvas (draws only visible area)
    if (!groundCache) groundCache = buildGround();
    const vx = clamp(Math.floor(g.cam.x), 0, WORLD - W - 2);
    const vy = clamp(Math.floor(g.cam.y), 0, WORLD - H - 2);
    ctx.drawImage(groundCache, vx, vy, W + 2, H + 2, vx, vy, W + 2, H + 2);
    // Ripples run along the river
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.strokeStyle = 'rgba(200,238,255,.35)';
    ctx.lineDashOffset = -t * 46;
    ctx.beginPath();
    ctx.moveTo(172, 128);
    ctx.lineTo(1472, 1428);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,215,255,.22)';
    ctx.lineDashOffset = t * 38;
    ctx.beginPath();
    ctx.moveTo(128, 172);
    ctx.lineTo(1428, 1472);
    ctx.stroke();
    ctx.restore();



    // ---------- two main house rune floors ----------
    for (const team of [0, 1] as Team[]) {
      const b = team === 0 ? RED_BASE : BLUE_BASE;
      glow(ctx, b.x, b.y, 250, TEAM_RGB[team], 0.2);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(16,20,34,.78)';
      ctx.beginPath();
      ctx.arc(0, 0, 150, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(${TEAM_RGB[team]},.55)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 168, 0, TAU);
      ctx.stroke();
      ctx.rotate(t * (team === 0 ? 0.25 : -0.25));
      ctx.strokeStyle = `rgba(${TEAM_RGB[team]},.38)`;
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 122, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(${TEAM_RGB[team]},.22)`;
      ctx.lineWidth = 2;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 96, Math.sin(a) * 96);
        ctx.lineTo(Math.cos(a) * 146, Math.sin(a) * 146);
        ctx.stroke();
      }
      ctx.restore();
    }

    // camps
    for (const u of s.units) {
      if (u.kind !== 'camp') continue;
      if (!u.alive) continue;
      glow(ctx, u.x, u.y, 76, u.buff ? '180,120,255' : '255,170,90', 0.3);
      ctx.save();
      // Monster camp: dirt floor + rotating rune ring
      ctx.fillStyle = 'rgba(24,20,14,.72)';
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r + 13, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = u.buff ? 'rgba(199,155,255,.55)' : 'rgba(255,196,107,.5)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = u.buff ? -t * 26 : t * 26;
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r + 20, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      // shadow + anime monster body
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.ellipse(u.x + 4, u.y + u.r * 0.75, u.r * 0.9, u.r * 0.4, 0, 0, TAU);
      ctx.fill();
      const campSpec = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
      ctx.save();
      if (u.buff) { ctx.shadowColor = '#c79bff'; ctx.shadowBlur = 18; }
      drawAnimeChar(ctx, campSpec, u.x, u.y, u.r * 2.4, { pose: 'idle', facing: 'right', t, cache: false });
      ctx.restore();
      ctx.restore();
      drawHpBar(u.x, u.y - u.r - 22, 52, 6, u.hp / u.maxHp, u.buff ? '#c79bff' : '#ffc46b');
    }

    // towers & bases
    for (const u of s.units) {
      if ((u.kind !== 'tower' && u.kind !== 'base') || !u.alive) continue;
      const col = TEAM_COL[u.team];
      const rgb = TEAM_RGB[u.team];
      const big = u.kind === 'base';
      glow(ctx, u.x, u.y, big ? 150 : 88, rgb, 0.3);
      if (!big) {
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb},.18)`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.range, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.42)';
      ctx.beginPath();
      ctx.ellipse(u.x + 6, u.y + (big ? 26 : 18), big ? 58 : 32, big ? 20 : 12, 0, 0, TAU);
      ctx.fill();
      if (big) {
        // octagonal stone pedestal
        const R = 62;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + Math.PI / 8;
          const px = u.x + Math.cos(a) * R, py = u.y + Math.sin(a) * R * 0.86;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const bg = ctx.createLinearGradient(u.x, u.y - R, u.x, u.y + R);
        bg.addColorStop(0, '#2b3358');
        bg.addColorStop(1, '#141a30');
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = `rgba(${rgb},.45)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + Math.PI / 8;
          ctx.moveTo(u.x + Math.cos(a) * (R - 12), u.y + Math.sin(a) * (R - 12) * 0.86);
          ctx.lineTo(u.x + Math.cos(a) * (R - 22), u.y + Math.sin(a) * (R - 22) * 0.86);
        }
        ctx.stroke();
        // citadel + archway
        ctx.fillStyle = '#3a446e';
        rr(ctx, u.x - 34, u.y - 38, 68, 46, 8);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#0e1326';
        rr(ctx, u.x - 11, u.y - 16, 22, 26, 8);
        ctx.fill();
        for (const sx of [-24, 24]) {
          ctx.fillStyle = '#2a3258';
          rr(ctx, u.x + sx - 8, u.y - 62, 16, 32, 5);
          ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(u.x + sx - 10, u.y - 62);
          ctx.lineTo(u.x + sx, u.y - 78);
          ctx.lineTo(u.x + sx + 10, u.y - 62);
          ctx.closePath();
          ctx.fill();
        }
        // Crystal crystal on top
        const pulse = 0.75 + 0.25 * Math.sin(t * 3 + u.x);
        glow(ctx, u.x, u.y - 54, 56 * pulse, rgb, 0.55);
        const cg2 = ctx.createLinearGradient(u.x, u.y - 100, u.x, u.y - 44);
        cg2.addColorStop(0, '#ffffff');
        cg2.addColorStop(0.45, col);
        cg2.addColorStop(1, '#1a2140');
        ctx.fillStyle = cg2;
        ctx.beginPath();
        ctx.moveTo(u.x, u.y - 104);
        ctx.lineTo(u.x + 16, u.y - 66);
        ctx.lineTo(u.x, u.y - 46);
        ctx.lineTo(u.x - 16, u.y - 66);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.7)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        // Watchtower: stone pedestal + pillar body + crown crystal + crack when weak
        const dmgK = clamp(u.hp / u.maxHp, 0, 1);
        rr(ctx, u.x - 30, u.y - 6, 60, 32, 9);
        const pg = ctx.createLinearGradient(u.x, u.y - 8, u.x, u.y + 28);
        pg.addColorStop(0, '#333d68');
        pg.addColorStop(1, '#151a30');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.stroke();
        const tg = ctx.createLinearGradient(u.x - 16, 0, u.x + 16, 0);
        tg.addColorStop(0, '#3d4776');
        tg.addColorStop(0.5, '#232a4a');
        tg.addColorStop(1, '#141930');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(u.x - 15, u.y);
        ctx.lineTo(u.x - 10, u.y - 46);
        ctx.lineTo(u.x + 10, u.y - 46);
        ctx.lineTo(u.x + 15, u.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(${rgb},.75)`;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (dmgK < 0.6) {
          ctx.strokeStyle = 'rgba(0,0,0,.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(u.x - 6, u.y - 38);
          ctx.lineTo(u.x + 2, u.y - 24);
          ctx.lineTo(u.x - 3, u.y - 10);
          ctx.moveTo(u.x + 7, u.y - 28);
          ctx.lineTo(u.x + 2, u.y - 16);
          ctx.stroke();
        }
        const pulse = 0.7 + 0.3 * Math.sin(t * 3.4 + u.y * 0.05);
        glow(ctx, u.x, u.y - 54, 42 * pulse, rgb, 0.5);
        const cg3 = ctx.createLinearGradient(u.x, u.y - 74, u.x, u.y - 36);
        cg3.addColorStop(0, '#ffffff');
        cg3.addColorStop(0.5, col);
        cg3.addColorStop(1, '#1a2140');
        ctx.fillStyle = cg3;
        ctx.beginPath();
        ctx.moveTo(u.x, u.y - 76);
        ctx.lineTo(u.x + 12, u.y - 52);
        ctx.lineTo(u.x, u.y - 38);
        ctx.lineTo(u.x - 12, u.y - 52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.65)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = `rgba(${rgb},.9)`;
        ctx.beginPath();
        ctx.arc(u.x, u.y - 52, 3.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      drawHpBar(u.x, u.y - (big ? 118 : 90), big ? 110 : 68, big ? 10 : 7, u.hp / u.maxHp, col);
    }

    // aoes
    for (const a of s.aoes) {
      const p = a.tick ? 1 - a.life / a.maxLife : 0;
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.5 * (1 - p);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r * (0.55 + 0.45 * p), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // minions
    for (const u of s.units) {
      if (u.kind !== 'minion' || !u.alive) continue;
      const col = TEAM_COL[u.team];
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(u.x + 2, u.y + u.r * 0.8, u.r * 0.95, u.r * 0.45, 0, 0, TAU);
      ctx.fill();
      const baseMinion = ANIME_PRESETS.find((p) => p.id === 'pubg-soldier')!;
      const minionSpec = { ...baseMinion, id: 'moba-minion-' + u.team, colors: { ...baseMinion.colors, outfit: col, outfit2: TEAM_DARK[u.team], accent: TEAM_LIGHT[u.team] } };
      drawAnimeChar(ctx, minionSpec, u.x, u.y, u.r * 2.2, { pose: 'run', facing: u.team === 0 ? 'right' : 'left', t, cache: false });
      ctx.restore();
      drawHpBar(u.x, u.y - u.r - 11, 30, 4, u.hp / u.maxHp, col);
    }

    // champions
    for (const u of s.units) {
      if (u.kind !== 'champ') continue;
      if (!u.alive) continue;
      const def = CHAMPS[u.champ!];
      const col = TEAM_COL[u.team];
      const isPlayer = u.id === s.playerId;
      glow(ctx, u.x, u.y, 52, u.team === 0 ? '255,120,100' : '90,170,255', isPlayer ? 0.35 : 0.2);
      // team ring
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = isPlayer ? 4 : 3;
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r + 5, 0, TAU);
      ctx.stroke();
      if (u.shield && u.shield > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.r + 11, 0, TAU);
        ctx.stroke();
      }
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.ellipse(u.x + 3, u.y + u.r * 0.82, u.r * 0.95, u.r * 0.42, 0, 0, TAU);
      ctx.fill();
      // anime characters
      const champPresetId = u.champ === 'kiem' ? 'moba-fighter' : u.champ === 'phap' ? 'moba-mage' : u.champ === 'xathu' ? 'moba-archer' : 'moba-assassin';
      const champBase = ANIME_PRESETS.find((p) => p.id === champPresetId)!;
      const champSpec = isPlayer ? heroOr(champBase) : champBase;
      // Color the outfit for the outfit
      const ccols = champSpec.colors!;
      const teamSpec = { ...champSpec, id: champSpec.id + '-' + u.team, colors: { ...ccols, outfit: isPlayer ? ccols.outfit : (u.team === 0 ? '#b84040' : ccols.outfit), outfit2: isPlayer ? ccols.outfit2 : (u.team === 0 ? '#5a1a1a' : ccols.outfit2) } };
      const pose = (u as any).casting ? 'attack' : 'idle';
      const facing = (u.faceX ?? 1) >= 0 ? 'right' : 'left';
      if (!(isPlayer && drawMainChar(ctx, pose, u.x, u.y, u.r * 2.2, facing, t))) {
        drawAnimeChar(ctx, teamSpec, u.x, u.y, u.r * 2.2, { pose, facing, t, cache: false });
      }
      if (u.buffT && u.buffT > 0) {
        ctx.fillStyle = '#c79bff';
        ctx.beginPath();
        ctx.arc(u.x + 16, u.y - 16, 5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // bars
      const bw = isPlayer ? 62 : 46;
      drawHpBar(u.x, u.y - u.r - 16, bw, 6, u.hp / u.maxHp, isPlayer ? '#7dffb2' : col);
      if (isPlayer) {
        drawHpBar(u.x, u.y - u.r - 8, bw, 4, (u.mp ?? 0) / (u.maxMp ?? 1), '#4de2ff');
        glowText(ctx, `${u.lvl}`, u.x - bw / 2 - 10, u.y - u.r - 12, { size: 13, color: '#ffe27a', align: 'center' });
      } else {
        glowText(ctx, def.name, u.x, u.y - u.r - 22, { size: 11, weight: 700, color: '#dfe6ff', blur: 4, glow: 'rgba(0,0,0,.8)' });
      }
      if (isPlayer) {
        // player marker arrow
        const ax = u.x + (u.faceX ?? 1) * (u.r + 12);
        const ay = u.y + (u.faceY ?? 0) * (u.r + 12);
        const ang = Math.atan2(u.faceY ?? 0, u.faceX ?? 1);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-6, -6);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // projectiles
    for (const p of s.projectiles) {
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    parts.draw(ctx);
    void t;
  }

  function drawHpBar(x: number, y: number, w: number, h: number, p: number, color: string) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.65)';
    rr(ctx, x - w / 2 - 1, y - 1, w + 2, h + 2, (h + 2) / 2);
    ctx.fill();
    const pw = Math.max(0, Math.min(1, p)) * w;
    if (pw > 0.5) {
      ctx.fillStyle = color;
      rr(ctx, x - w / 2, y, pw, h, h / 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  function drawHud(_t: number) {
    const s = g.s;
    const p = playerUnit(s);
    // top scoreboard
    glass(ctx, W / 2 - 190, 8, 380, 50, 16, { top: 'rgba(22,30,64,.92)', fill: 'rgba(10,14,34,.92)', bottom: 'rgba(6,8,20,.94)', border: 'rgba(140,170,255,.32)' });
    glowText(ctx, `${s.kills[0]}`, W / 2 - 150, 40, { size: 24, color: '#ff8a7a' });
    glowText(ctx, 'VS', W / 2, 40, { size: 16, color: '#cfd8ff' });
    glowText(ctx, `${s.kills[1]}`, W / 2 + 150, 40, { size: 24, color: '#7cc0ff' });
    glowText(ctx, fmtTime(s.time), W / 2, 68, { size: 18, color: '#fff' });
    // base hp mini bars
    const br = bases(s, 0), bb = bases(s, 1);
    drawHpBar(W / 2 - 110, 20, 70, 6, br.hp / br.maxHp, '#ff8a7a');
    drawHpBar(W / 2 + 110, 20, 70, 6, bb.hp / bb.maxHp, '#7cc0ff');

    // kill feed (left of minimap)
    let fy = 60;
    for (const f of g.feed) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.t);
      ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(f.msg).width;
      ctx.fillStyle = 'rgba(6,10,24,.72)';
      rr(ctx, W - 220 - tw - 40, fy - 13, tw + 24, 22, 8);
      ctx.fill();
      ctx.fillStyle = f.color;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.msg, W - 226, fy);
      ctx.restore();
      fy += 27;
    }

    // minimap
    drawMinimap();

    // player panel (bottom-left)
    if (p) {
      glass(ctx, 24, H - 112, 300, 88, 16, { top: 'rgba(24,34,72,.92)', fill: 'rgba(10,14,34,.92)', bottom: 'rgba(6,8,20,.94)' });
      const def = CHAMPS[p.champ!];
      const portraitSpec = ANIME_PRESETS.find((pp) => pp.id === (p.champ === 'kiem' ? 'moba-fighter' : p.champ === 'phap' ? 'moba-mage' : p.champ === 'xathu' ? 'moba-archer' : 'moba-assassin'))!;
      ctx.save();
      ctx.fillStyle = '#1c2a4a';
      ctx.beginPath();
      ctx.arc(62, H - 68, 26, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      if (!drawMainPortrait(ctx, 62, H - 68, 44)) drawAnimePortrait(ctx, portraitSpec, 62, H - 68, 44, { t: _t });
      glowText(ctx, `${def.name} · Lv.${p.lvl}`, 98, H - 94, { size: 14, color: '#fff', align: 'left' });
      drawHpBar(98 + 100, H - 76, 200, 12, p.hp / p.maxHp, '#7dffb2');
      drawHpBar(98 + 100, H - 57, 200, 8, (p.mp ?? 0) / (p.maxMp ?? 1), '#4de2ff');
      glowText(ctx, `${Math.ceil(p.hp)}/${Math.round(p.maxHp)}`, 190, H - 72, { size: 10, weight: 700, color: '#06121e' });
      glowText(ctx, `${Math.ceil(p.mp ?? 0)}/${Math.round(p.maxMp ?? 0)}`, 190, H - 53, { size: 9, weight: 700, color: '#06121e' });
      glowText(ctx, `🪙 ${Math.floor(p.gold ?? 0)}`, 32, H - 34, { size: 14, color: '#ffe27a', align: 'left' });
      const items = p.items ?? [];
      glowText(ctx, items.length ? items.map((i) => ITEMS[i].icon).join(' ') : '(no items yet)', 118, H - 35, { size: 15, color: '#dfe6ff', align: 'left', weight: 600, blur: 0 });
      if (!p.alive) {
        glowText(ctx, `Respawning in ${Math.ceil(p.respawn ?? 0)}s`, W / 2, H / 2 + 120, { size: 26, color: '#ff9d8a', glow: 'rgba(0,0,0,.8)' });
      }
    }

    // skill bar
    const def = CHAMPS[g.pick];
    for (let i = 0; i < 4; i++) {
      const r = skillRects[i];
      const sk = def.skills[i];
      const cd = p?.skills?.[i] ?? 0;
      const canUse = p && p.alive && cd <= 0 && (p.mp ?? 0) >= sk.mp * (p.buffT && p.buffT > 0 ? 0.6 : 1);
      glass(ctx, r.x, r.y, r.w, r.h, 14, {
        top: canUse ? 'rgba(52,72,150,.95)' : 'rgba(28,34,66,.92)',
        fill: 'rgba(12,16,40,.94)', bottom: 'rgba(6,8,22,.96)',
        border: canUse ? 'rgba(160,200,255,.6)' : 'rgba(110,124,180,.3)',
        glow: i === 3 && canUse ? 'rgba(255,190,90,.55)' : undefined,
      });
      ctx.save();
      ctx.globalAlpha = canUse ? 1 : 0.45;
      ctx.font = '28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sk.icon, r.x + r.w / 2, r.y + r.h / 2 - 4);
      ctx.restore();
      glowText(ctx, sk.key, r.x + 13, r.y + 15, { size: 12, color: '#ffe27a', weight: 800 });
      glowText(ctx, `${sk.mp}`, r.x + r.w - 14, r.y + r.h - 10, { size: 10, color: '#8fe6ff', weight: 700 });
      if (cd > 0) {
        const frac = Math.min(1, cd / sk.cd);
        ctx.save();
        ctx.fillStyle = 'rgba(4,8,20,.72)';
        rr(ctx, r.x, r.y, r.w, r.h, 14);
        ctx.fill();
        ctx.restore();
        glowText(ctx, cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1), r.x + r.w / 2, r.y + r.h / 2, { size: 22, color: '#fff' });
        void frac;
      }
      glowText(ctx, sk.name, r.x + r.w / 2, r.y - 10, { size: 11, weight: 700, color: '#c4cdf5', blur: 4, glow: 'rgba(0,0,0,.9)' });
    }
    // shop button
    const bShop: Rect = { x: W - 118, y: H - 50, w: 100, h: 36 };
    glass(ctx, bShop.x, bShop.y, bShop.w, bShop.h, 12, { top: 'rgba(90,60,20,.92)', fill: 'rgba(40,26,10,.94)', bottom: 'rgba(20,12,4,.96)', border: 'rgba(255,200,110,.5)' });
    glowText(ctx, '🛒 Shop (B)', bShop.x + bShop.w / 2, bShop.y + bShop.h / 2 + 1, { size: 13, color: '#ffe27a', weight: 700 });

    // toast
    if (g.toastT > 0 && g.toast) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, g.toastT);
      glowText(ctx, g.toast, W / 2, 92, { size: 20, color: g.toastColor, glow: 'rgba(0,0,0,.9)', blur: 10 });
      ctx.restore();
    }
    // vignette
    vignette(ctx, W, H, 0.4);
  }

  function drawMinimap() {
    const s = g.s;
    const m = { x: W - 196, y: 56, w: 180, h: 180 };
    const k = m.w / WORLD;
    glass(ctx, m.x - 6, m.y - 6, m.w + 12, m.h + 12, 14, { top: 'rgba(14,22,42,.92)', fill: 'rgba(8,12,26,.94)', bottom: 'rgba(4,6,16,.96)', border: 'rgba(140,170,255,.3)' });
    ctx.save();
    rr(ctx, m.x, m.y, m.w, m.h, 8);
    ctx.clip();
    ctx.fillStyle = '#0c1c18';
    ctx.fillRect(m.x, m.y, m.w, m.h);
    // lanes
    ctx.strokeStyle = 'rgba(190,200,150,.28)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const lane of ['top', 'mid', 'bot'] as const) {
      const p = s.lanes[lane];
      ctx.beginPath();
      ctx.moveTo(m.x + p[0].x * k, m.y + p[0].y * k);
      for (let i = 1; i < p.length; i++) ctx.lineTo(m.x + p[i].x * k, m.y + p[i].y * k);
      ctx.stroke();
    }
    for (const u of s.units) {
      if (u.kind === 'minion') {
        if (!u.alive) continue;
        ctx.fillStyle = TEAM_COL[u.team];
        ctx.fillRect(m.x + u.x * k - 1.5, m.y + u.y * k - 1.5, 3, 3);
      } else if (u.kind === 'camp') {
        if (!u.alive) continue;
        ctx.fillStyle = u.buff ? '#c79bff' : '#ffc46b';
        ctx.fillRect(m.x + u.x * k - 2, m.y + u.y * k - 2, 4, 4);
      } else if (u.kind === 'tower' || u.kind === 'base') {
        if (!u.alive) continue;
        ctx.fillStyle = TEAM_COL[u.team];
        ctx.beginPath();
        ctx.arc(m.x + u.x * k, m.y + u.y * k, u.kind === 'base' ? 5 : 3.5, 0, TAU);
        ctx.fill();
      } else if (u.kind === 'champ' && u.alive) {
        ctx.fillStyle = TEAM_COL[u.team];
        ctx.beginPath();
        ctx.arc(m.x + u.x * k, m.y + u.y * k, u.id === s.playerId ? 5 : 4, 0, TAU);
        ctx.fill();
        if (u.id === s.playerId) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(m.x + u.x * k, m.y + u.y * k, 7, 0, TAU);
          ctx.stroke();
        }
      }
    }
    // camera rect
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(m.x + g.cam.x * k, m.y + g.cam.y * k, W * k, H * k);
    ctx.restore();
  }

  function drawShop() {
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    glass(ctx, W / 2 - 290, 150, 580, 420, 22, { top: 'rgba(34,44,96,.96)', fill: 'rgba(12,16,40,.96)', bottom: 'rgba(6,8,22,.97)', border: 'rgba(255,200,110,.4)' });
    glowText(ctx, '🛒 Item Shop', W / 2, 196, { size: 24, color: '#ffe27a' });
    const p = playerUnit(g.s);
    glowText(ctx, `Gold: ${Math.floor(p.gold ?? 0)}  ·  Bag: ${(p.items ?? []).length}/6  ·  Press 1–4 or click to buy`, W / 2, 220, { size: 13, color: '#c4cdf5', weight: 600 });
    for (let i = 0; i < ITEMS.length; i++) {
      const it = ITEMS[i];
      const r = shopRects[i];
      const can = (p.gold ?? 0) >= it.cost && (p.items ?? []).length < 6;
      glass(ctx, r.x, r.y, r.w, r.h, 12, {
        top: can ? 'rgba(50,74,150,.92)' : 'rgba(30,36,70,.9)', fill: 'rgba(12,18,44,.94)', bottom: 'rgba(6,10,26,.96)',
        border: can ? 'rgba(150,200,255,.5)' : 'rgba(100,112,160,.28)', shadow: 8,
      });
      glowText(ctx, `${i + 1}`, r.x + 22, r.y + r.h / 2 + 1, { size: 14, color: '#ffe27a', weight: 800 });
      glowText(ctx, `${it.icon} ${it.name}`, r.x + 42, r.y + r.h / 2 + 1, { size: 16, color: can ? '#fff' : '#9aa4d2', align: 'left', weight: 800 });
      const stats: string[] = [];
      if (it.atk) stats.push(`+${it.atk} ST`);
      if (it.hp) stats.push(`+${it.hp} HP`);
      if (it.def) stats.push(`+${it.def} Armor`);
      if (it.speed) stats.push(`+${it.speed} Speed`);
      if (it.mp) stats.push(`+${it.mp} Mana`);
      glowText(ctx, stats.join(' · '), r.x + 220, r.y + r.h / 2 + 1, { size: 12, color: '#9fd0ff', align: 'left', weight: 600 });
      glowText(ctx, `🪙 ${it.cost}`, r.x + r.w - 16, r.y + r.h / 2 + 1, { size: 15, color: can ? '#ffe27a' : '#ff8a7a', align: 'right', weight: 800 });
    }
    glowText(ctx, 'Press B to close', W / 2, 542, { size: 13, color: '#96a0d2', weight: 600 });
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    glowText(ctx, '⏸ PAUSED', W / 2, H / 2 - 20, { size: 52, color: '#fff', glow: 'rgba(110,180,255,.75)' });
    glowText(ctx, 'Press P to continue', W / 2, H / 2 + 40, { size: 20, color: '#b9c8ff', weight: 600 });
    drawButton(ctx, pauseResumeBtn, '▶ Continue', { hover: inRect(pauseResumeBtn, st.ptr.x, st.ptr.y), size: 16 });
    drawButton(ctx, pauseReplayBtn, '🔄 Play again', { hover: inRect(pauseReplayBtn, st.ptr.x, st.ptr.y), size: 16, color: ['#2b3a8a', '#4a63e8'] });
    drawButton(ctx, pauseChampBtn, '⚔ Change hero', { hover: inRect(pauseChampBtn, st.ptr.x, st.ptr.y), size: 16, color: ['#8a2b4a', '#e04a6a'] });
  }

  function drawOver() {
    const s = g.s;
    const won = s.winner === 0;
    ctx.save();
    ctx.fillStyle = won ? 'rgba(6,26,20,.78)' : 'rgba(30,8,10,.8)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    glass(ctx, W / 2 - 330, 150, 660, 500, 26, { top: 'rgba(40,50,110,.95)', fill: 'rgba(12,16,40,.96)', bottom: 'rgba(6,8,22,.97)', border: 'rgba(160,190,255,.4)' });
    glowText(ctx, won ? '🏆 VICTORY!' : '💀 DEFEAT', W / 2, 222, { size: 48, color: won ? '#ffe27a' : '#ff8a7a', glow: won ? 'rgba(255,210,100,.7)' : 'rgba(255,90,90,.6)' });
    const p = playerUnit(s);
    const rows: [string, string][] = [
      ['K/D/A (you)', `${p.kills ?? 0} / ${p.deaths ?? 0}`],
      ['Level', `${p.lvl}`],
      ['Gold', `${Math.floor(p.gold ?? 0)}`],
      ['Team kills', `${s.kills[0]} - ${s.kills[1]}`],
      ['Time', fmtTime(s.time)],
    ];
    rows.forEach(([k, v], i) => {
      glowText(ctx, k, W / 2 - 200, 290 + i * 34, { size: 16, color: '#b9c8ff', align: 'left', weight: 600 });
      glowText(ctx, v, W / 2 + 200, 290 + i * 34, { size: 17, color: '#fff', align: 'right', weight: 800 });
    });
    drawButton(ctx, againBtn, '▶ Play again', { size: 20 });
    drawButton(ctx, menuBtn, '☰ Main menu', { size: 20, color: ['#2b3a8a', '#4a63e8'] });
  }

  // ---------- MENU ----------
  function drawMenu(t: number) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0c1230');
    bg.addColorStop(0.55, '#0a1a2e');
    bg.addColorStop(1, '#1a0c2a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 180, 120, 460, '255,107,92', 0.22);
    glow(ctx, W - 180, H - 120, 460, '77,163,255', 0.22);
    // animated lane lines
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = '#cfe0a0';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 640 + i * 14);
      ctx.lineTo(W, 120 + i * 14);
      ctx.stroke();
    }
    ctx.restore();

    glowText(ctx, '⚔️ GAMEVERSE MOBA', W / 2, 112, { size: 54, color: '#fff', glow: 'rgba(120,160,255,.8)' });
    glowText(ctx, '3 lanes · towers · minions · jungle · 4 heroes Q/W/E/R · 3v3', W / 2, 158, { size: 18, color: '#b9c8ff', weight: 600 });
    glowText(ctx, 'Choose your hero', W / 2, 228, { size: 20, color: '#ffe27a', weight: 800 });

    for (const pr of pickRects) {
      const def = CHAMPS[pr.kind];
      const sel = g.pick === pr.kind;
      const r = pr.r;
      glass(ctx, r.x, r.y + (sel ? -8 : 0), r.w, r.h, 20, {
        top: sel ? 'rgba(60,84,170,.96)' : 'rgba(28,38,80,.92)',
        fill: 'rgba(12,16,40,.94)', bottom: 'rgba(6,8,22,.96)',
        border: sel ? 'rgba(255,226,122,.85)' : 'rgba(120,140,210,.3)',
        glow: sel ? 'rgba(255,210,90,.5)' : undefined,
      });
      const cy = r.y + (sel ? -8 : 0);
      glow(ctx, r.x + r.w / 2, cy + 74, 80, pr.kind === 'kiem' ? '255,122,89' : pr.kind === 'phap' ? '157,107,255' : pr.kind === 'xathu' ? '77,226,255' : '255,209,102', 0.35);
      ctx.save();
      ctx.font = '64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.emoji, r.x + r.w / 2, cy + 76);
      ctx.restore();
      glowText(ctx, def.name, r.x + r.w / 2, cy + 142, { size: 22, color: '#fff' });
      glowText(ctx, def.role, r.x + r.w / 2, cy + 166, { size: 13, color: def.color, weight: 700 });
      def.skills.forEach((sk, i) => {
        glowText(ctx, `${sk.icon} ${sk.key} ${sk.name}`, r.x + r.w / 2, cy + 196 + i * 18, { size: 11.5, color: '#c4cdf5', weight: 600, blur: 0 });
      });
      if (sel) glowText(ctx, '✓ SELECTED', r.x + r.w / 2, cy + r.h - 18, { size: 12, color: '#ffe27a', weight: 800 });
    }
    drawButton(ctx, startBtn, '▶ ENTER BATTLE', { size: 24, active: true, hover: true });
    glowText(ctx, 'Move: WASD / arrow keys / hold mouse · Abilities: Q W E R or click a button · Shop: B · Pause: P', W / 2, 686, { size: 13, color: '#96a0d2', weight: 600 });
    void t;
  }

  // ---------- CLEANUP ----------
  void emptyInput;
  void fmt;
  return () => {
    stop();
    st.destroy();
  };
}
