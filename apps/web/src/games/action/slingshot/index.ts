// Rock Cannon — shoot rocks with a slingshot, break wooden crates and kill pigs through 5 levels, with instructions + settings + touch.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU, haptic,
} from '../../../engine/core';
import {
  newSlingshot, launch, step, starsFor, alivePigs, LEVEL_COUNT, LEVEL_NAMES, SlingshotState,
} from './logic';
import { glass, glowText, vignette } from '../../../engine/fx';

const W = 1280, H = 720;
const GROUND_Y = 560;

interface Settings { sound: boolean; particles: boolean; shake: boolean; haptic: boolean; }
function loadSettings(): Settings {
  const d = store.get<Partial<Settings>>('slingshot:settings', {});
  return { sound: d.sound !== false, particles: d.particles !== false, shake: d.shake !== false, haptic: d.haptic !== false };
}

interface FloatTxt { x: number; y: number; text: string; t: number; color: string; }
interface Cloud { x: number; y: number; s: number; v: number; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('slingshot');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  const settings = loadSettings();
  const saveSettings = () => store.set('slingshot:settings', settings);
  const buzz = (ms: number) => { if (settings.haptic) haptic(ms); };
  const play = (fn: () => void) => { if (settings.sound) fn(); };

  type Phase = 'menu' | 'help' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newSlingshot(1) as SlingshotState,
    level: 1,
    unlocked: clamp(store.get<number>('slingshot:unlocked', 1), 1, LEVEL_COUNT),
    stars: store.get<Record<number, number>>('slingshot:stars', {}),
    best: store.get<number>('slingshot:best', 0),
    newBest: false,
    pulling: false,
    aimPower: 0,
    aimAngle: -0.55 as number,
    kbAim: 0,
    shake: 0,
    flash: 0,
    msg: '',
    msgT: 0,
    floats: [] as FloatTxt[],
    helpReturn: 'menu' as Phase,
  };
  const clouds: Cloud[] = Array.from({ length: 5 }, (_, i) => ({ x: (i * 317) % W, y: 60 + (i * 53) % 150, s: 0.7 + (i % 3) * 0.3, v: 9 + i * 3 }));

  // ---- buttons ----
  const menuPlay: Rect = { x: W / 2 - 160, y: 424, w: 320, h: 60 };
  const menuHelp: Rect = { x: W / 2 - 120, y: 494, w: 240, h: 44 };
  const levelBtns: Rect[] = Array.from({ length: LEVEL_COUNT }, (_, i) => ({ x: W / 2 - (LEVEL_COUNT * 98) / 2 + i * 98 + 9, y: 326, w: 82, h: 58 }));
  const toggleBtns: { r: Rect; key: keyof Settings; label: string }[] = [
    { r: { x: W / 2 - 330, y: 566, w: 300, h: 46 }, key: 'sound', label: '🔊 Sound' },
    { r: { x: W / 2 + 30, y: 566, w: 300, h: 46 }, key: 'particles', label: '✨ Visual particles' },
    { r: { x: W / 2 - 330, y: 620, w: 300, h: 46 }, key: 'shake', label: '🎬 Screen shake' },
    { r: { x: W / 2 + 30, y: 620, w: 300, h: 46 }, key: 'haptic', label: '📳 Rung tay' },
  ];
  const helpBack: Rect = { x: W / 2 - 130, y: 600, w: 260, h: 52 };
  const overAgain: Rect = { x: W / 2 - 250, y: 566, w: 230, h: 58 };
  const overNext: Rect = { x: W / 2 + 20, y: 566, w: 230, h: 58 };
  const overMenu: Rect = { x: W / 2 - 115, y: 634, w: 230, h: 46 };

  function toast(text: string, t = 1.8) { g.msg = text; g.msgT = t; }
  function addFloat(x: number, y: number, text: string, color: string) {
    g.floats.push({ x, y, text, t: 1.1, color });
    if (g.floats.length > 24) g.floats.shift();
  }

  function start(level: number) {
    g.level = clamp(level, 1, LEVEL_COUNT);
    g.s = newSlingshot(g.level);
    g.pulling = false;
    g.aimPower = 0;
    g.aimAngle = -0.6;
    g.kbAim = 0;
    g.shake = 0;
    g.flash = 0;
    g.newBest = false;
    g.floats = [];
    parts.ps = [];
    toast(`Level ${g.level}: ${LEVEL_NAMES[g.level - 1]} — defeat all pigs!`, 2);
    g.phase = 'play';
    sfx.unlock();
    play(() => sfx.tone(440, 0.09, 'triangle', 0.14));
  }

  function finishWin() {
    g.phase = 'over';
    const s = g.s;
    const stars = starsFor(s);
    const prev = g.stars[g.level] ?? 0;
    if (stars > prev) g.stars[g.level] = stars;
    store.set('slingshot:stars', g.stars);
    if (g.level >= g.unlocked && g.level < LEVEL_COUNT) {
      g.unlocked = g.level + 1;
      store.set('slingshot:unlocked', g.unlocked);
    }
    g.newBest = s.score > g.best;
    if (g.newBest) { g.best = s.score; store.set('slingshot:best', s.score); }
    recordScore('slingshot', s.score);
    g.flash = 0.5;
    for (let i = 0; i < 4; i++) {
      parts.burst(300 + i * 220, 260 + (i % 2) * 90, 18, { colors: ['#ffd166', '#ff8a65', '#7dffb2', '#7de3ff', '#fff'], speed: 320, size: 4, life: 0.9, grav: 260 });
    }
    buzz(30);
    play(() => [523, 659, 784, 1047].forEach((n, i) => sfx.tone(n, 0.18, 'triangle', 0.16, undefined, i * 0.1)));
  }

  function finishLose() {
    g.phase = 'over';
    recordScore('slingshot', Math.floor(g.s.score * 0.5));
    g.shake = 0.3;
    buzz(40);
    play(() => [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.16, undefined, i * 0.12)));
  }

  const stop = runLoop((dt, t) => {
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 1.6);
    if (g.msgT > 0) g.msgT = Math.max(0, g.msgT - dt);
    for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 120) c.x = -120; }
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.t -= dt;
      f.y -= 56 * dt;
      if (f.t <= 0) g.floats.splice(i, 1);
    }
    parts.update(dt);

    // ---------------- input & update ----------------
    if (g.phase === 'menu') {
      for (const c of st.clicks) {
        if (inRect(menuPlay, c.x, c.y) || inRect(levelBtns[g.unlocked - 1], c.x, c.y)) {
          if (!store.get<boolean>('slingshot:seenHelp', false)) {
            g.helpReturn = 'play';
            g.phase = 'help';
            store.set('slingshot:seenHelp', true);
          } else start(g.unlocked);
        } else if (inRect(menuHelp, c.x, c.y)) {
          g.helpReturn = 'menu';
          g.phase = 'help';
        } else {
          for (let i = 0; i < LEVEL_COUNT; i++) {
            if (i + 1 <= g.unlocked && inRect(levelBtns[i], c.x, c.y)) {
              store.set('slingshot:seenHelp', true);
              start(i + 1);
            }
          }
          for (const b of toggleBtns) {
            if (inRect(b.r, c.x, c.y)) {
              settings[b.key] = !settings[b.key];
              saveSettings();
              if (b.key === 'sound' && settings.sound) { sfx.unlock(); sfx.tone(600, 0.07, 'triangle', 0.14); }
              if (b.key === 'haptic' && settings.haptic) haptic(18);
            }
          }
        }
      }
      if (st.pressed.has('Enter') || st.pressed.has(' ')) {
        if (!store.get<boolean>('slingshot:seenHelp', false)) {
          g.helpReturn = 'play';
          g.phase = 'help';
          store.set('slingshot:seenHelp', true);
        } else start(g.unlocked);
      }
    } else if (g.phase === 'help') {
      for (const c of st.clicks) {
        if (inRect(helpBack, c.x, c.y)) {
          if (g.helpReturn === 'play') start(g.unlocked);
          else g.phase = 'menu';
        }
      }
      if (st.pressed.has('Enter') || st.pressed.has(' ') || st.pressed.has('Escape')) {
        if (g.helpReturn === 'play') start(g.unlocked);
        else g.phase = 'menu';
      }
    } else if (g.phase === 'play') {
      const s = g.s;
      const anchor = s.anchor;
      const ptr = st.ptr;

      if (st.pressed.has('Escape') || st.pressed.has('p') || st.pressed.has('P')) {
        g.pulling = false;
        g.phase = 'menu';
      } else {
        // Start dragging when touching/holding the mouse and there are no flying stones
        if (!s.active && s.shots < s.maxShots) {
          if ((st.clicks.length > 0 || ptr.down) && !g.pulling && ptr.down) {
            g.pulling = true;
            g.kbAim = 0;
            play(() => sfx.tone(220, 0.06, 'sawtooth', 0.07));
          }
          const left = st.keys.has('ArrowLeft') || st.keys.has('a') || st.keys.has('A');
          const right = st.keys.has('ArrowRight') || st.keys.has('d') || st.keys.has('D');
          const up = st.keys.has('ArrowUp') || st.keys.has('w') || st.keys.has('W');
          const down = st.keys.has('ArrowDown') || st.keys.has('s') || st.keys.has('S');
          if (left || right || up || down) g.kbAim = 1.4;
          if (left) s.aimAngle = clamp(s.aimAngle - 1.3 * dt, -1.45, -0.05);
          if (right) s.aimAngle = clamp(s.aimAngle + 1.3 * dt, -1.45, -0.05);
          if (up) s.aimPower = clamp((s.aimPower || g.aimPower || 640) + 480 * dt, 220, 900);
          if (down) s.aimPower = clamp((s.aimPower || g.aimPower || 640) - 480 * dt, 220, 900);
          if (g.kbAim > 0) g.kbAim -= dt;

          if (g.pulling && ptr.down) {
            const dx = anchor.x - ptr.x;
            const dy = anchor.y - ptr.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 8) {
              g.aimAngle = Math.atan2(dy, dx);
              g.aimPower = clamp(dist * 6, 180, 900);
              s.aimAngle = g.aimAngle;
              s.aimPower = g.aimPower;
            }
          }
          if (g.pulling && !ptr.down) {
            g.pulling = false;
            if (g.aimPower >= 180) {
              if (launch(s, g.aimAngle, g.aimPower)) {
                play(() => sfx.tone(300, 0.09, 'sawtooth', 0.12, 520));
                buzz(10);
              }
            }
          }
          if (st.pressed.has(' ')) {
            const ang = s.aimAngle || g.aimAngle;
            const pw = s.aimPower || g.aimPower || 640;
            if (launch(s, ang, pw)) {
              g.aimAngle = ang; g.aimPower = pw; g.kbAim = 1.2;
              play(() => sfx.tone(300, 0.09, 'sawtooth', 0.12, 520));
              buzz(10);
            }
          }
        }

        const before = s.phase;
        const ev = step(s, dt);
        if (ev.blockHit) {
          const a = s.active ?? anchor;
          parts.burst(a.x, a.y, 6, { colors: ['#c99a5a', '#8a5a2a', '#e8c98a'], speed: 150, size: 3, life: 0.35, grav: 320 });
          play(() => sfx.tone(170 + Math.random() * 60, 0.05, 'square', 0.08));
          if (g.shake < 0.08) g.shake = 0.08;
        }
        if (ev.blockBreak) {
          const b = s.blocks.find((x) => !x.alive && Math.hypot(x.x + x.w / 2 - (s.active?.x ?? anchor.x), x.y + x.h / 2 - (s.active?.y ?? anchor.y)) < 70);
          if (b) addFloat(b.x + b.w / 2, b.y, '+100', '#ffe27a');
          buzz(8);
        }
        if (ev.pigHit) {
          const p0 = s.pigs.find((p) => p.alive === false && Math.hypot(p.x - (s.active?.x ?? anchor.x), p.y - (s.active?.y ?? anchor.y)) < 90);
          parts.burst(p0?.x ?? anchor.x, p0?.y ?? anchor.y, 10, { colors: ['#8de26a', '#ffe27a', '#fff'], speed: 190, size: 3.5, life: 0.45, grav: 260 });
          play(() => sfx.tone(520, 0.07, 'triangle', 0.1));
        }
        if (ev.pigPop) {
          const p0 = s.pigs.find((p) => !p.alive && Math.hypot(p.x - (s.active?.x ?? anchor.x), p.y - (s.active?.y ?? anchor.y)) < 90);
          if (p0) addFloat(p0.x, p0.y - 26, '+1000', '#7dffb2');
          parts.burst(p0?.x ?? anchor.x, p0?.y ?? anchor.y, 22, { colors: ['#8de26a', '#d4ff9a', '#fff'], speed: 260, size: 4.5, life: 0.6, grav: 320 });
          g.shake = Math.max(g.shake, 0.32);
          buzz(22);
          play(() => { sfx.tone(700, 0.09, 'triangle', 0.15); sfx.tone(980, 0.12, 'triangle', 0.13, undefined, 0.07); });
        }
        if (ev.stoneStop) {
          play(() => sfx.tone(120, 0.08, 'sine', 0.1));
          parts.burst(s.active?.x ?? anchor.x, Math.min(GROUND_Y, s.active?.y ?? GROUND_Y), 6, { colors: ['#b8a070', '#6a8a4a'], speed: 110, size: 2.5, life: 0.3, grav: 300 });
        }
        if (s.phase !== before) {
          if (s.phase === 'win') finishWin();
          else if (s.phase === 'lose') finishLose();
        }
      }
    } else if (g.phase === 'over') {
      const win = g.s.phase === 'win';
      for (const c of st.clicks) {
        if (win && g.s.level < LEVEL_COUNT && inRect(overNext, c.x, c.y)) start(g.level + 1);
        else if (inRect(overAgain, c.x, c.y)) start(g.level);
        else if (inRect(overMenu, c.x, c.y)) g.phase = 'menu';
      }
      if (st.pressed.has('Enter')) {
        if (win && g.s.level < LEVEL_COUNT) start(g.level + 1);
        else start(g.level);
      } else if (st.pressed.has('Escape')) g.phase = 'menu';
    }

    // ---------------- draw ----------------
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * g.shake, (Math.random() - 0.5) * 14 * g.shake);

    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#16325e');
    sky.addColorStop(0.55, '#2f6aa8');
    sky.addColorStop(1, '#7ab4d8');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // sun
    const sunG = ctx.createRadialGradient(1030, 130, 10, 1030, 130, 130);
    sunG.addColorStop(0, 'rgba(255,236,170,.95)');
    sunG.addColorStop(0.35, 'rgba(255,210,120,.45)');
    sunG.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(880, -10, 300, 300);
    // clouds
    for (const c of clouds) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(c.x + i * 30 * c.s, c.y - (i === 1 ? 12 : 0) * c.s, 26 * c.s, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    // far hills
    ctx.fillStyle = '#2e5b46';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y);
    for (let x = -20; x <= W + 20; x += 80) ctx.lineTo(x, GROUND_Y - 90 - Math.sin(x * 0.006) * 46 - Math.sin(x * 0.013) * 22);
    ctx.lineTo(W + 20, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#356b4d';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND_Y);
    for (let x = -20; x <= W + 20; x += 80) ctx.lineTo(x, GROUND_Y - 46 - Math.sin(x * 0.008 + 2) * 28);
    ctx.lineTo(W + 20, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // ground
    const gr = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gr.addColorStop(0, '#4f9a3a');
    gr.addColorStop(0.25, '#3d7a2e');
    gr.addColorStop(1, '#2a5220');
    ctx.fillStyle = gr;
    ctx.fillRect(-20, GROUND_Y, W + 40, H - GROUND_Y + 20);
    ctx.fillStyle = '#6dc24f';
    ctx.fillRect(-20, GROUND_Y, W + 40, 10);
    ctx.strokeStyle = 'rgba(20,50,15,.35)';
    ctx.lineWidth = 2;
    for (let x = 20; x < W; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 14 + ((x / 46) % 3) * 12);
      ctx.lineTo(x + 12, GROUND_Y + 26 + ((x / 46) % 3) * 12);
      ctx.stroke();
    }

    if (g.phase === 'menu') {
      drawMenu(t);
    } else if (g.phase === 'help') {
      drawHelp();
    } else {
      drawWorld(t);
      drawHud();
      if (g.phase === 'over') drawOver(t);
    }

    parts.draw(ctx, true);
    for (const f of g.floats) {
      ctx.save();
      ctx.globalAlpha = clamp(f.t / 0.4, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = '900 26px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.lineWidth = 5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
    if (g.flash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${g.flash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    vignette(ctx, W, H, 0.28);
    st.endFrame();
  });

  function drawPig(x: number, y: number, r: number, hp: number, maxHp: number) {
    ctx.save();
    // body
    const bodyG = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.2, x, y, r * 1.15);
    bodyG.addColorStop(0, '#b6f08a');
    bodyG.addColorStop(1, '#4fae3c');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(25,70,20,.65)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // ears
    ctx.fillStyle = '#6ec44f';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * r * 0.55, y - r * 0.72);
      ctx.lineTo(x + s * r * 0.82, y - r * 1.1);
      ctx.lineTo(x + s * r * 0.22, y - r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // snout
    ctx.fillStyle = '#a5e57f';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.22, r * 0.42, r * 0.31, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(25,70,20,.5)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#2c5a1e';
    ctx.beginPath();
    ctx.arc(x - r * 0.16, y + r * 0.24, r * 0.07, 0, TAU);
    ctx.arc(x + r * 0.16, y + r * 0.24, r * 0.07, 0, TAU);
    ctx.fill();
    // eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - r * 0.32, y - r * 0.22, r * 0.2, 0, TAU);
    ctx.arc(x + r * 0.32, y - r * 0.22, r * 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#16240f';
    ctx.beginPath();
    ctx.arc(x - r * 0.29, y - r * 0.2, r * 0.1, 0, TAU);
    ctx.arc(x + r * 0.35, y - r * 0.2, r * 0.1, 0, TAU);
    ctx.fill();
    // hp bar
    if (hp < maxHp || maxHp > 2) {
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      rr(ctx, x - r, y - r - 14, r * 2, 7, 4);
      ctx.fill();
      ctx.fillStyle = hp / maxHp > 0.4 ? '#ff6b6b' : '#ffd166';
      rr(ctx, x - r, y - r - 14, Math.max(2, r * 2 * (hp / maxHp)), 7, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStone(x: number, y: number, r: number) {
    const sg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r * 1.1);
    sg.addColorStop(0, '#e6e8ef');
    sg.addColorStop(0.55, '#9aa0ad');
    sg.addColorStop(1, '#5b6070');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,35,50,.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.18, -0.6, 0, TAU);
    ctx.fill();
  }

  function drawWorld(t: number) {
    const s = g.s;
    const anchor = s.anchor;

    // slingshot posts (behind)
    ctx.strokeStyle = '#7a4a1e';
    ctx.lineCap = 'round';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(anchor.x - 4, GROUND_Y);
    ctx.lineTo(anchor.x - 4, anchor.y + 6);
    ctx.moveTo(anchor.x - 20, anchor.y + 2);
    ctx.lineTo(anchor.x - 4, anchor.y + 14);
    ctx.lineTo(anchor.x + 16, anchor.y + 2);
    ctx.stroke();
    ctx.strokeStyle = '#b07030';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(anchor.x - 4, GROUND_Y);
    ctx.lineTo(anchor.x - 4, anchor.y + 8);
    ctx.stroke();

    // blocks
    for (const b of s.blocks) {
      if (!b.alive) continue;
      const wood = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      const k = b.hp / b.maxHp;
      wood.addColorStop(0, k > 0.5 ? '#d9a45e' : '#b07a3e');
      wood.addColorStop(1, k > 0.5 ? '#9a6a34' : '#7a4e22');
      ctx.fillStyle = wood;
      rr(ctx, b.x, b.y, b.w, b.h, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,22,8,.65)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,180,.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (b.w >= b.h) {
        ctx.moveTo(b.x + 6, b.y + b.h * 0.35);
        ctx.lineTo(b.x + b.w - 6, b.y + b.h * 0.35);
        ctx.moveTo(b.x + 6, b.y + b.h * 0.68);
        ctx.lineTo(b.x + b.w - 6, b.y + b.h * 0.68);
      } else {
        ctx.moveTo(b.x + b.w * 0.35, b.y + 6);
        ctx.lineTo(b.x + b.w * 0.35, b.y + b.h - 6);
        ctx.moveTo(b.x + b.w * 0.68, b.y + 6);
        ctx.lineTo(b.x + b.w * 0.68, b.y + b.h - 6);
      }
      ctx.stroke();
      if (k < 1) {
        ctx.strokeStyle = 'rgba(30,15,5,.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.2, b.y + 4);
        ctx.lineTo(b.x + b.w * 0.45, b.y + b.h * 0.5);
        ctx.lineTo(b.x + b.w * 0.3, b.y + b.h - 4);
        ctx.stroke();
      }
    }

    // pigs
    for (const p of s.pigs) {
      if (!p.alive) continue;
      const bob = Math.sin(t * 2.2 + p.x * 0.01) * 1.5;
      drawPig(p.x, p.y + bob, p.r, p.hp, p.maxHp);
    }

    // stone trails + stones
    for (const stn of s.stones) {
      if (!stn.alive && stn !== s.active) continue;
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < stn.trail.length; i++) {
        const pt = stn.trail[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      drawStone(stn.x, stn.y, stn.r);
    }

    // loaded stone / pull elastic
    const showingAim = !s.active && s.shots < s.maxShots;
    if (g.pulling && st.ptr.down) {
      const px = st.ptr.x, py = st.ptr.y;
      ctx.strokeStyle = '#c08040';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(anchor.x - 20, anchor.y + 2);
      ctx.lineTo(px, py);
      ctx.lineTo(anchor.x + 16, anchor.y + 2);
      ctx.stroke();
      drawStone(px, py, 14);
    } else if (showingAim) {
      drawStone(anchor.x, anchor.y, 14);
      // keyboard aim indicator
      if (g.kbAim > 0) {
        const ang = s.aimAngle || -0.6;
        const pw = s.aimPower || 640;
        ctx.strokeStyle = 'rgba(255,255,255,.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(anchor.x, anchor.y);
        ctx.lineTo(anchor.x + Math.cos(ang) * (pw * 0.12), anchor.y + Math.sin(ang) * (pw * 0.12));
        ctx.stroke();
      }
    }

    // trajectory preview
    if (showingAim && (g.pulling || g.kbAim > 0)) {
      const ang = g.pulling ? g.aimAngle : (s.aimAngle || -0.6);
      const pw = g.pulling ? g.aimPower : (s.aimPower || 640);
      let px = anchor.x, py = anchor.y;
      let vx = Math.cos(ang) * pw;
      let vy = Math.sin(ang) * pw;
      for (let i = 0; i < 42; i++) {
        vy += 980 * 0.05;
        px += vx * 0.05;
        py += vy * 0.05;
        if (py > GROUND_Y + 20) break;
        ctx.fillStyle = `rgba(255,255,255,${0.65 - i * 0.014})`;
        ctx.beginPath();
        ctx.arc(px, py, 3.4, 0, TAU);
        ctx.fill();
      }
    }

    // pull power arc around anchor
    if (g.pulling && st.ptr.down) {
      const p = clamp(g.aimPower / 900, 0, 1);
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 40, -Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = p > 0.8 ? '#ff7a5c' : p > 0.5 ? '#ffd166' : '#7dffb2';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 40, -Math.PI, -Math.PI + Math.PI * p);
      ctx.stroke();
    }
  }

  function drawStars(x: number, y: number, n: number, size = 15) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < n ? '#ffd166' : 'rgba(255,255,255,.18)';
      ctx.font = `${size}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('★', x + (i - 1) * size * 1.25, y);
    }
  }

  function drawHud() {
    const s = g.s;
    glass(ctx, 16, 16, 330, 84, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe27a';
    ctx.font = '900 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Score: ${s.score}`, 30, 46);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Level ${g.level}: ${LEVEL_NAMES[g.level - 1]} · Pigs: ${alivePigs(s)}`, 30, 70);
    // stones dots
    for (let i = 0; i < s.maxShots; i++) {
      const used = i < s.shots;
      ctx.beginPath();
      ctx.arc(30 + i * 20, 88 - 8, 7, 0, TAU);
      ctx.fillStyle = used ? 'rgba(255,255,255,.16)' : '#c9cedb';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    // best
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`🏆 ${g.best}`, W - 24, 34);

    if (g.msgT > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(g.msgT / 0.4, 0, 1);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4,8,20,.7)';
      rr(ctx, W / 2 - 300, 100, 600, 44, 22);
      ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.font = '800 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(g.msg, W / 2, 129);
      ctx.restore();
    }

    if (s.shots === 0 && !g.pulling) {
      ctx.save();
      ctx.globalAlpha = 0.75 + Math.sin(performance.now() / 300) * 0.2;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = '800 17px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('👆 Drag the stone back then release to fire · or ←/→ angle, ↑/↓ power, Space fire', W / 2, H - 26);
      ctx.restore();
    }
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,20,.62)';
    ctx.fillRect(0, 0, W, H);
    // decorative pig + stone
    drawPig(985, 470 + Math.sin(t * 2) * 4, 28, 2, 2);
    drawStone(250, 470 + Math.sin(t * 2 + 1) * 4, 18);
    glowText(ctx, 'STONE SLING', W / 2, 180, { size: 74, color: '#ffe27a' });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '600 20px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Pull the stone on the sling, aim and release to break wooden crates and defeat all pigs with the stones allowed.', W / 2, 240);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 19px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`🏆 Best: ${g.best}  ·  Total stars: ${Object.values(g.stars).reduce((a, b) => a + b, 0)}/${LEVEL_COUNT * 3}`, W / 2, 276);

    // level chips
    for (let i = 0; i < LEVEL_COUNT; i++) {
      const locked = i + 1 > g.unlocked;
      const r = levelBtns[i];
      const active = i + 1 === g.unlocked && !locked;
      drawButton(ctx, r, locked ? '🔒' : `${i + 1}`, { color: active ? ['#2a8a5c', '#1d6a45'] : ['#26356e', '#3a4fa0'], size: 24, disabled: locked });
      if (!locked) drawStars(r.x + r.w / 2, r.y + r.h + 16, g.stars[i + 1] ?? 0, 11);
    }

    drawButton(ctx, menuPlay, '▶ Play now', { active: true });
    drawButton(ctx, menuHelp, '❓ Help & Settings', {});
    for (const b of toggleBtns) {
      drawButton(ctx, b.r, `${b.label}: ${settings[b.key] ? 'On' : 'Off'}`, { color: settings[b.key] ? ['#1f6e58', '#155244'] : ['#3a2430', '#5a2a3a'], size: 18 });
    }
    ctx.fillStyle = 'rgba(200,215,255,.7)';
    ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Keys: ←/→ angle · ↑/↓ power · Space fire · M mute', W / 2, 696);
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(4,8,20,.74)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, 'HELP', W / 2, 96, { size: 46, color: '#ffe27a' });
    const lines = [
      '1. Hold mouse / finger on the field and drag back from the sling — the dotted line shows the shot direction.',
      '2. Release to fire. The farther you pull, the stronger the shot (power ring around the sling).',
      '3. Keyboard: ←/→ angle · ↑/↓ power · Space fire · Esc back to menu.',
      '4. Break crates (+100 points), defeat pigs (+1000 points). Defeat all pigs before you run out of stones to win.',
      '5. Fewer stones used means more stars ⭐ — win a stage to unlock a harder one.',
      '6. Tough pigs show a health bar above; stones bounce on the ground, so they can hit several times.',
    ];
    ctx.textAlign = 'left';
    ctx.font = '600 18px "Be Vietnam Pro", system-ui, sans-serif';
    lines.forEach((ln, i) => {
      ctx.fillStyle = '#dbe6ff';
      ctx.fillText(ln, 150, 178 + i * 44);
    });
    drawButton(ctx, helpBack, g.helpReturn === 'play' ? '▶ Start playing' : '← Back to menu', { active: true });
  }

  function drawOver(t: number) {
    const win = g.s.phase === 'win';
    ctx.fillStyle = 'rgba(4,8,20,.68)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, win ? 'LEVEL COMPLETE!' : 'OUT OF STONES!', W / 2, 190, { size: 60, color: win ? '#7dffb2' : '#ff9a9a' });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8ecff';
    ctx.font = '800 26px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`Score: ${g.s.score}${g.newBest ? ' 🏆 NEW RECORD!' : ''}`, W / 2, 262);
    if (win) {
      drawStars(W / 2, 316, g.stars[g.level] ?? 0, 30);
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`Use ${g.s.shots}/${g.s.maxShots} stones · Spare stone bonus +${(g.s.maxShots - g.s.shots) * 500}`, W / 2, 372);
      ctx.fillText(`Level ${g.level}: ${LEVEL_NAMES[g.level - 1]}`, W / 2, 404);
    } else {
      ctx.fillStyle = '#cfe4ff';
      ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`Left: ${alivePigs(g.s)} pigs. Try a new angle or pull harder!`, W / 2, 330);
    }
    if (win && g.s.level < LEVEL_COUNT) {
      drawButton(ctx, overAgain, '↻ Play again', {});
      drawButton(ctx, overNext, '▶ Next stage', { active: true });
    } else {
      const r: Rect = { x: W / 2 - 150, y: 566, w: 300, h: 58 };
      drawButton(ctx, r, '↻ Play again', { active: true });
    }
    drawButton(ctx, overMenu, '← Menu', {});
    if (Math.random() < 0.06 && win) parts.burst(200 + Math.random() * 880, 120 + Math.random() * 180, 8, { colors: ['#ffd166', '#ff8a65', '#7dffb2', '#fff'], speed: 200, size: 3, life: 0.7, grav: 150 });
  }

  return () => { stop(); st.destroy(); };
}
