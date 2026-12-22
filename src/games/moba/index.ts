// MOBA — GameVerse Flagship #2. Render Canvas2D, HUD, minimap, shop, input, audio procedural.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU, fmt,
} from '../../engine/core';
import { glass, glowText, vignette, glow } from '../../engine/fx';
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

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('moba');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    pick: 'kiem' as ChampKind,
    s: newMoba(1, 'kiem'),
    cam: { x: 0, y: 0 },
    shake: 0,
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
  const pickRects: { kind: ChampKind; r: Rect }[] = [
    { kind: 'kiem', r: { x: 250, y: 240, w: 240, h: 306 } },
    { kind: 'phap', r: { x: 520, y: 240, w: 240, h: 306 } },
    { kind: 'xathu', r: { x: 790, y: 240, w: 240, h: 306 } },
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
    toast('Lính xuất phát sau 3 giây — đẩy đường và phá nhà chính!', '#9fd0ff');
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
  const toWorld = (sx: number, sy: number) => ({ x: sx + g.cam.x, y: sy + g.cam.y });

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
          if (ev.victim === s.playerId) g.hurt = 1;
          if (ev.killer === s.playerId) toast('Hạ gục đối thủ! +300 vàng', '#ffd166');
        }
      } else if (ev.type === 'tower') {
        addFeed(ev.msg, ev.team === 1 ? '#7dffb2' : '#ff9d8a');
        toast(ev.msg, ev.team === 1 ? '#7dffb2' : '#ff9d8a');
        sfx.tone(180, 0.35, 'sawtooth', 0.16, 70);
        sfx.noise(0.4, 0.2, 240, 0.6);
        g.shake = 1;
      } else if (ev.type === 'camp') {
        if (ev.team === 0) addFeed(ev.msg, '#7dffb2');
      } else if (ev.type === 'level') {
        if (ev.unit === s.playerId) {
          toast(`Lên cấp ${ev.lvl}!`, '#ffe27a');
          sfx.tone(660, 0.12, 'triangle', 0.12);
          sfx.tone(880, 0.16, 'triangle', 0.12, undefined, 0.09);
          const p = playerUnit(s);
          parts.burst(p.x, p.y, 18, { colors: ['#ffe27a', '#fff'], speed: 170, life: 0.7, size: 3 });
        }
      } else if (ev.type === 'base') {
        addFeed(ev.msg, '#fff');
        finish();
      } else if (ev.type === 'skill') {
        if (ev.unit === s.playerId) {
          const sk = CHAMPS[g.pick].skills[ev.slot];
          sfx.tone(ev.slot === 3 ? 300 : 480, ev.slot === 3 ? 0.3 : 0.1, 'sawtooth', 0.11, ev.slot === 3 ? 90 : 220);
          if (ev.slot === 3) g.shake = Math.max(g.shake, 0.6);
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
                toast(`Đã mua ${ITEMS[i].name}`, '#7dffb2');
              } else sfx.tone(180, 0.1, 'square', 0.08);
            }
          }
          for (let i = 0; i < 4; i++) if (st.pressed.has(String(i + 1))) {
            if (buyItem(s, p, i)) {
              sfx.tone(740, 0.1, 'triangle', 0.12);
              toast(`Đã mua ${ITEMS[i].name}`, '#7dffb2');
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
        const events = stepMoba(s, dt, { mx, my, aimX: aim.x, aimY: aim.y, cast, moveTo });
        if (p.hp < beforeHp - 0.5) {
          g.hurt = Math.min(1, g.hurt + (beforeHp - p.hp) / p.maxHp * 4);
        }
        handleEvents();
        for (const ev of events) void ev;
        // camera
        const tx = clamp(p.x - W / 2, 0, WORLD - W);
        const ty = clamp(p.y - H / 2, 0, WORLD - H);
        g.cam.x += (tx - g.cam.x) * Math.min(1, dt * 6);
        g.cam.y += (ty - g.cam.y) * Math.min(1, dt * 6);
        g.shake = Math.max(0, g.shake - dt * 2.2);
        g.hurt = Math.max(0, g.hurt - dt * 1.6);
        if (g.toastT > 0) g.toastT -= dt;
        for (const f of g.feed) f.t -= dt;
        g.feed = g.feed.filter((f) => f.t > 0);
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has('Escape')) {
        g.phase = 'play';
        sfx.tone(340, 0.06, 'sine', 0.1);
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
    const sh = g.shake > 0 ? 10 * g.shake : 0;
    ctx.translate((Math.random() - 0.5) * sh - g.cam.x, (Math.random() - 0.5) * sh - g.cam.y);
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
  function drawWorld(t: number) {
    const s = g.s;
    // ground
    const gr = ctx.createLinearGradient(0, 0, WORLD, WORLD);
    gr.addColorStop(0, '#13291f');
    gr.addColorStop(0.5, '#10241d');
    gr.addColorStop(1, '#0d1c1a');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, WORLD, WORLD);

    // lanes
    const lanes = s.lanes;
    for (const lane of ['top', 'mid', 'bot'] as const) {
      const p = lanes[lane];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(120,140,90,.16)';
      ctx.lineWidth = 104;
      ctx.beginPath();
      ctx.moveTo(p[0].x, p[0].y);
      for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,210,150,.10)';
      ctx.lineWidth = 60;
      ctx.stroke();
      ctx.restore();
    }
    // river diagonal
    ctx.save();
    ctx.strokeStyle = 'rgba(60,150,220,.14)';
    ctx.lineWidth = 90;
    ctx.beginPath();
    ctx.moveTo(150, 150);
    ctx.lineTo(1450, 1450);
    ctx.stroke();
    ctx.restore();

    // base zones
    for (const team of [0, 1] as Team[]) {
      const b = team === 0 ? RED_BASE : BLUE_BASE;
      glow(ctx, b.x, b.y, 230, TEAM_RGB[team], 0.16);
      ctx.save();
      ctx.strokeStyle = `rgba(${TEAM_RGB[team]},.4)`;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, 170, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // camps
    for (const u of s.units) {
      if (u.kind !== 'camp') continue;
      if (!u.alive) continue;
      glow(ctx, u.x, u.y, 62, u.buff ? '180,120,255' : '255,190,90', 0.25);
      ctx.save();
      ctx.fillStyle = u.buff ? '#5a2c8f' : '#5a3a1c';
      ctx.strokeStyle = u.buff ? '#c79bff' : '#ffc46b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.font = '26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(u.buff ? '🐉' : '🐗', u.x, u.y + 1);
      ctx.restore();
      drawHpBar(u.x, u.y - u.r - 14, 52, 6, u.hp / u.maxHp, u.buff ? '#c79bff' : '#ffc46b');
    }

    // towers & bases
    for (const u of s.units) {
      if ((u.kind !== 'tower' && u.kind !== 'base') || !u.alive) continue;
      const col = TEAM_COL[u.team];
      const rgb = TEAM_RGB[u.team];
      glow(ctx, u.x, u.y, u.kind === 'base' ? 130 : 80, rgb, 0.3);
      // range ring for towers
      if (u.kind === 'tower') {
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb},.16)`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.range, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = '#1b2138';
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      if (u.kind === 'base') {
        rr(ctx, u.x - 48, u.y - 48, 96, 96, 18);
        ctx.fill();
        ctx.stroke();
        ctx.font = '54px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏰', u.x, u.y + 2);
      } else {
        ctx.beginPath();
        ctx.moveTo(u.x, u.y - 40);
        ctx.lineTo(u.x + 26, u.y + 24);
        ctx.lineTo(u.x - 26, u.y + 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(u.x, u.y - 6, 8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      drawHpBar(u.x, u.y - (u.kind === 'base' ? 66 : 52), u.kind === 'base' ? 110 : 68, u.kind === 'base' ? 10 : 7, u.hp / u.maxHp, col);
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
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(0,0,0,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.arc(u.x - 3, u.y - 3, 3.5, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawHpBar(u.x, u.y - u.r - 10, 30, 4, u.hp / u.maxHp, col);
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
      ctx.fillStyle = isPlayer ? '#1c2a4a' : '#141c33';
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r, 0, TAU);
      ctx.fill();
      ctx.font = `${isPlayer ? 26 : 22}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.emoji, u.x, u.y + 1);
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
    glowText(ctx, fmtTime(s.time), W / 2, 40, { size: 20, color: '#fff' });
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
      glass(ctx, 18, H - 104, 300, 88, 16, { top: 'rgba(24,34,72,.92)', fill: 'rgba(10,14,34,.92)', bottom: 'rgba(6,8,20,.94)' });
      const def = CHAMPS[p.champ!];
      ctx.save();
      ctx.fillStyle = '#1c2a4a';
      ctx.beginPath();
      ctx.arc(56, H - 60, 26, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = '28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.emoji, 56, H - 58);
      ctx.restore();
      glowText(ctx, `${def.name} · Lv.${p.lvl}`, 92, H - 86, { size: 14, color: '#fff', align: 'left' });
      drawHpBar(92 + 100, H - 68, 200, 12, p.hp / p.maxHp, '#7dffb2');
      drawHpBar(92 + 100, H - 49, 200, 8, (p.mp ?? 0) / (p.maxMp ?? 1), '#4de2ff');
      glowText(ctx, `${Math.ceil(p.hp)}/${Math.round(p.maxHp)}`, 190, H - 72, { size: 10, weight: 700, color: '#06121e' });
      glowText(ctx, `${Math.ceil(p.mp ?? 0)}/${Math.round(p.maxMp ?? 0)}`, 190, H - 53, { size: 9, weight: 700, color: '#06121e' });
      glowText(ctx, `🪙 ${Math.floor(p.gold ?? 0)}`, 26, H - 26, { size: 14, color: '#ffe27a', align: 'left' });
      const items = p.items ?? [];
      glowText(ctx, items.length ? items.map((i) => ITEMS[i].icon).join(' ') : '(chưa có trang bị)', 112, H - 27, { size: 15, color: '#dfe6ff', align: 'left', weight: 600, blur: 0 });
      if (!p.alive) {
        glowText(ctx, `Hồi sinh sau ${Math.ceil(p.respawn ?? 0)}s`, W / 2, H / 2 + 120, { size: 26, color: '#ff9d8a', glow: 'rgba(0,0,0,.8)' });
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
    glowText(ctx, '🛒 Cửa hàng trang bị', W / 2, 196, { size: 24, color: '#ffe27a' });
    const p = playerUnit(g.s);
    glowText(ctx, `Vàng: ${Math.floor(p.gold ?? 0)}  ·  Túi đồ: ${(p.items ?? []).length}/6  ·  Nhấn 1–4 hoặc bấm để mua`, W / 2, 220, { size: 13, color: '#c4cdf5', weight: 600 });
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
      if (it.def) stats.push(`+${it.def} Giáp`);
      if (it.speed) stats.push(`+${it.speed} Tốc độ`);
      if (it.mp) stats.push(`+${it.mp} Năng lượng`);
      glowText(ctx, stats.join(' · '), r.x + 220, r.y + r.h / 2 + 1, { size: 12, color: '#9fd0ff', align: 'left', weight: 600 });
      glowText(ctx, `🪙 ${it.cost}`, r.x + r.w - 16, r.y + r.h / 2 + 1, { size: 15, color: can ? '#ffe27a' : '#ff8a7a', align: 'right', weight: 800 });
    }
    glowText(ctx, 'Nhấn B để đóng', W / 2, 542, { size: 13, color: '#96a0d2', weight: 600 });
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    glowText(ctx, '⏸ TẠM DỪNG', W / 2, H / 2 - 20, { size: 52, color: '#fff', glow: 'rgba(110,180,255,.75)' });
    glowText(ctx, 'Nhấn P để tiếp tục', W / 2, H / 2 + 40, { size: 20, color: '#b9c8ff', weight: 600 });
  }

  function drawOver() {
    const s = g.s;
    const won = s.winner === 0;
    ctx.save();
    ctx.fillStyle = won ? 'rgba(6,26,20,.78)' : 'rgba(30,8,10,.8)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    glass(ctx, W / 2 - 330, 150, 660, 500, 26, { top: 'rgba(40,50,110,.95)', fill: 'rgba(12,16,40,.96)', bottom: 'rgba(6,8,22,.97)', border: 'rgba(160,190,255,.4)' });
    glowText(ctx, won ? '🏆 CHIẾN THẮNG!' : '💀 THẤT BẠI', W / 2, 222, { size: 48, color: won ? '#ffe27a' : '#ff8a7a', glow: won ? 'rgba(255,210,100,.7)' : 'rgba(255,90,90,.6)' });
    const p = playerUnit(s);
    const rows: [string, string][] = [
      ['K/D/A (bạn)', `${p.kills ?? 0} / ${p.deaths ?? 0}`],
      ['Cấp độ', `${p.lvl}`],
      ['Vàng', `${Math.floor(p.gold ?? 0)}`],
      ['Điểm hạ gục đội', `${s.kills[0]} - ${s.kills[1]}`],
      ['Thời gian', fmtTime(s.time)],
    ];
    rows.forEach(([k, v], i) => {
      glowText(ctx, k, W / 2 - 200, 290 + i * 34, { size: 16, color: '#b9c8ff', align: 'left', weight: 600 });
      glowText(ctx, v, W / 2 + 200, 290 + i * 34, { size: 17, color: '#fff', align: 'right', weight: 800 });
    });
    drawButton(ctx, againBtn, '▶ Chơi lại', { size: 20 });
    drawButton(ctx, menuBtn, '☰ Về menu', { size: 20, color: ['#2b3a8a', '#4a63e8'] });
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
    glowText(ctx, '3 đường · trụ · lính · rừng · 3 tướng Q/W/E/R · 3v3', W / 2, 158, { size: 18, color: '#b9c8ff', weight: 600 });
    glowText(ctx, 'Chọn tướng của bạn', W / 2, 228, { size: 20, color: '#ffe27a', weight: 800 });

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
      glow(ctx, r.x + r.w / 2, cy + 74, 80, pr.kind === 'kiem' ? '255,122,89' : pr.kind === 'phap' ? '157,107,255' : '77,226,255', 0.35);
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
      if (sel) glowText(ctx, '✓ ĐÃ CHỌN', r.x + r.w / 2, cy + r.h - 18, { size: 12, color: '#ffe27a', weight: 800 });
    }
    drawButton(ctx, startBtn, '▶ VÀO TRẬN', { size: 24, active: true, hover: true });
    glowText(ctx, 'Di chuyển: WASD / phím mũi tên / giữ chuột · Kỹ năng: Q W E R hoặc bấm nút · Shop: B · Tạm dừng: P', W / 2, 686, { size: 13, color: '#96a0d2', weight: 600 });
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
