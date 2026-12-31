// Tank Battle — the player’s tank fights against the machine, defeating it 3 times to win.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, drawPauseOverlay, fmt, clamp, TAU,
} from '../../../engine/core';
import { newState, stepTank, defaultAI, resetTank, drainEvents, TANK_R, WIN_KILLS, W, H, TankState, Tank, AI_LEVELS, AiLevel, Pickup } from './logic';
const PICKUP_COLOR: Record<string, string> = { rapid: '#ffd166', shield: '#7de3ff', heal: '#7dffb2' };
const PICKUP_ICON: Record<string, string> = { rapid: '⚡', shield: '🛡', heal: '❤' };
import { glass, glowText, grain, vignette } from '../../../engine/fx';

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('tank');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newState() as TankState,
    best: store.get<number>('tank:best', 0),
    newBest: false,
    shake: 0,
    flash: 0,
    aiLevel: 'normal' as AiLevel,
    muzzle: null as { x: number; y: number; t: number; side: 0 | 1 } | null,
    floats: [] as { x: number; y: number; text: string; t: number; color: string }[],
    prevDead: [false, false],
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 56 };
  const againBtn: Rect = { x: W / 2 - 240, y: 512, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 220, h: 58 };
  const aiBtns = AI_LEVELS.map((l, i) => ({ x: W / 2 - 350 + i * 180, y: 380, w: 160, h: 46, id: l.id }));

  const keys = new Set<string>();

  function start() {
    g.s = newState();
    g.s.aiLevel = g.aiLevel;
    g.phase = 'play';
    g.newBest = false;
    g.shake = 0;
    g.flash = 0;
    g.muzzle = null;
    g.floats = [];
    g.prevDead = [false, false];
    parts.ps = [];
    sfx.unlock();
    sfx.tone(440, 0.1, 'square', 0.12);
  }

  function finish() {
    g.phase = 'over';
    const sc = g.s.tanks[g.s.winner === 1 ? 0 : 1].kills * 100 + g.s.tanks[0].kills * 10;
    g.newBest = sc > g.best;
    if (g.newBest) { g.best = sc; store.set('tank:best', sc); }
    recordScore('tank', sc);
    sfx.tone(392, 0.16, 'triangle', 0.2);
    sfx.tone(523, 0.16, 'triangle', 0.2, undefined, 0.14);
  }

  function drawTank(t: Tank, color: string, accent: string, side: 0 | 1) {
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(t.x + 4, t.y + 6, TANK_R + 6, TANK_R * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    // tracks
    ctx.fillStyle = '#1a1f30';
    rr(ctx, -TANK_R - 5, -TANK_R, 10, TANK_R * 2, 4);
    ctx.fill();
    rr(ctx, TANK_R - 5, -TANK_R, 10, TANK_R * 2, 4);
    ctx.fill();
    // body
    const body = ctx.createLinearGradient(-TANK_R, -TANK_R, TANK_R, TANK_R);
    body.addColorStop(0, color);
    body.addColorStop(1, accent);
    rr(ctx, -TANK_R, -TANK_R, TANK_R * 2, TANK_R * 2, 8);
    ctx.fillStyle = body;
    if (t.invuln > 0) ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t.invuln * 14);
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // turret
    ctx.fillStyle = accent;
    rr(ctx, 0, -7, TANK_R + 12, 14, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.stroke();
    // barrel
    ctx.fillStyle = '#d9dde8';
    rr(ctx, TANK_R + 6, -4, 26, 8, 4);
    ctx.fill();
    // hatch
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, TAU);
    ctx.fill();
    ctx.restore();
    // hp bar
    const bw = 56, bh = 6;
    const bx = t.x - bw / 2, by = t.y - TANK_R - 16;
    rr(ctx, bx, by, bw, bh, 3);
    ctx.fillStyle = 'rgba(255,255,255,.15)';
    ctx.fill();
    rr(ctx, bx, by, bw * (t.hp / 3), bh, 3);
    ctx.fillStyle = t.hp > 1 ? '#7dffb2' : '#ff6b6b';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') {
      let move = 0, turn = 0;
      if (keys.has('w') || keys.has('W')) move += 1;
      if (keys.has('s') || keys.has('S')) move -= 1;
      if (keys.has('a') || keys.has('A')) turn -= 1;
      if (keys.has('d') || keys.has('D')) turn += 1;
      const fire = keys.has(' ');
      const prevBullets = g.s.bullets.length;
      stepTank(g.s, dt, { move, turn, fire }, defaultAI);
      for (const ev of drainEvents(g.s)) {
        if (ev === 'hit-e' || ev === 'hit-p') {
          const tk = g.s.tanks[ev === 'hit-e' ? 1 : 0];
          parts.burst(tk.x, tk.y, 10, { colors: ev === 'hit-e' ? ['#ffd166', '#fff', '#ff8a9b'] : ['#ff6b6b', '#fff'], speed: 230, size: 3.5, life: 0.4 });
          sfx.tone(ev === 'hit-e' ? 720 : 230, 0.06, 'square', 0.1);
          g.shake = Math.max(g.shake, ev === 'hit-e' ? 0.12 : 0.2);
          g.floats.push({ x: tk.x, y: tk.y - 30, text: '−1', t: 0.7, color: ev === 'hit-e' ? '#ffd166' : '#ff6b6b' });
        } else if (ev.startsWith('pickup:')) {
          const kind = ev.slice(7);
          const label = kind === 'rapid' ? '⚡ RAPID FIRE!' : kind === 'shield' ? '🛡 SHIELD!' : '❤ HEAL!';
          g.floats.push({ x: g.s.tanks[0].x, y: g.s.tanks[0].y - 44, text: label, t: 1.2, color: PICKUP_COLOR[kind] });
          parts.burst(g.s.tanks[0].x, g.s.tanks[0].y, 18, { colors: [PICKUP_COLOR[kind], '#fff'], speed: 220, size: 3, life: 0.5 });
          sfx.tone(880, 0.09, 'triangle', 0.14);
          sfx.tone(1180, 0.12, 'triangle', 0.12, undefined, 0.07);
        }
      }
      // death detection
      for (let i = 0; i < 2; i++) {
        const tk = g.s.tanks[i];
        if (tk.dead && !g.prevDead[i]) {
          parts.burst(tk.x, tk.y, 40, { colors: i === 0 ? ['#7de3ff', '#fff', '#4de2ff'] : ['#ff6b6b', '#fff', '#ff4d8d'], speed: 260, size: 4, life: 0.7, grav: 200 });
          g.shake = 0.25;
          g.flash = 0.35;
          g.floats.push({ x: tk.x, y: tk.y - 40, text: i === 0 ? 'You were shot down!' : 'Kill!', t: 1.4, color: i === 0 ? '#ff6b6b' : '#7dffb2' });
          if (i === 0) sfx.tone(180, 0.2, 'sawtooth', 0.2);
          else sfx.tone(520, 0.12, 'square', 0.14);
        }
        g.prevDead[i] = tk.dead;
      }
      // muzzle flash detection
      if (g.s.bullets.length > prevBullets) {
        const ownerBullet = g.s.bullets[g.s.bullets.length - 1];
        // determine side by position: player near left
        const side: 0 | 1 = ownerBullet.x < W / 2 ? 0 : 1;
        const tank = side === 0 ? g.s.tanks[0] : g.s.tanks[1];
        g.muzzle = { x: tank.x + Math.cos(tank.angle) * (TANK_R + 12), y: tank.y + Math.sin(tank.angle) * (TANK_R + 12), t: 0.12, side };
        sfx.tone(side === 0 ? 320 : 260, 0.05, 'square', 0.08);
        parts.burst(g.muzzle.x, g.muzzle.y, 6, { colors: ['#ffd166', '#ff9f3a', '#fff'], speed: 180, size: 3, life: 0.3 });
      }
      // detect deaths for explosion
      // (simple: if a tank just died, burst)
      for (const tk of g.s.tanks) {
        // no direct event; check hp 0 and dead
      }
      if (g.s.over) finish();
    }
    if (st.pressed.has('p')) {
      if (g.phase === 'play') g.phase = 'pause';
      else if (g.phase === 'pause') g.phase = 'play';
    }
    if (st.pressed.has('Escape')) g.phase = 'menu';
    if (g.phase === 'menu' && (st.pressed.has(' ') || st.pressed.has('Enter'))) start();
    if (g.phase === 'over' && (st.pressed.has('r') || st.pressed.has(' '))) start();

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) start();
        for (const b of aiBtns) {
          if (inRect(b, c.x, c.y)) { g.aiLevel = b.id as AiLevel; sfx.tone(660, 0.05, 'sine', 0.08); }
        }
        continue;
      }
      if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    // muzzle update
    if (g.muzzle) { g.muzzle.t -= dt; if (g.muzzle.t <= 0) g.muzzle = null; }
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) { g.floats[i].t -= dt; if (g.floats[i].t <= 0) g.floats.splice(i, 1); }
    parts.update(dt);

    // render
    ctx.save();
    if (g.shake > 0) ctx.translate(Math.sin(g.shake * 80) * 4 * (g.shake / 0.2), 0);

    // background arena
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a0f1e');
    bg.addColorStop(1, '#050812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = 'rgba(80,120,255,.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // arena border
    ctx.strokeStyle = 'rgba(120,150,255,.25)';
    ctx.lineWidth = 3;
    rr(ctx, 20, 20, W - 40, H - 40, 12);
    ctx.stroke();

    // walls with depth
    for (const w of g.s.walls) {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      rr(ctx, w.x + 4, w.y + 4, w.w, w.h, 6);
      ctx.fill();
      const wg = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      wg.addColorStop(0, '#5a6aa0');
      wg.addColorStop(0.5, '#3a4a78');
      wg.addColorStop(1, '#222e52');
      ctx.fillStyle = wg;
      rr(ctx, w.x, w.y, w.w, w.h, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,170,255,.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // highlight top edge
      ctx.strokeStyle = 'rgba(255,255,255,.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w.x + 6, w.y + 2);
      ctx.lineTo(w.x + w.w - 6, w.y + 2);
      ctx.stroke();
    }

    // bullets with trail
    for (const b of g.s.bullets) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,220,100,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, TAU);
      const col = b.owner === 0 ? '#7de3ff' : '#ff8a9b';
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // Items dropped from enemy tanks
    for (const pk of g.s.pickups as Pickup[]) {
      const col = PICKUP_COLOR[pk.kind];
      ctx.save();
      ctx.translate(pk.x, pk.y + Math.sin(t * 4 + pk.x) * 4);
      ctx.globalAlpha = pk.life < 2 ? 0.4 + 0.4 * Math.sin(t * 16) : 1;
      ctx.shadowColor = col;
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(8,12,26,.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = col;
      ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(PICKUP_ICON[pk.kind], 0, 1);
      ctx.restore();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }

    // tanks
    if (!g.s.tanks[0].dead) drawTank(g.s.tanks[0], '#2a6bff', '#6a5cff', 0);
    if (!g.s.tanks[1].dead) drawTank(g.s.tanks[1], '#b83232', '#e85a5a', 1);

    // muzzle flash
    if (g.muzzle) {
      ctx.save();
      ctx.globalAlpha = g.muzzle.t / 0.12;
      const mg = ctx.createRadialGradient(g.muzzle.x, g.muzzle.y, 2, g.muzzle.x, g.muzzle.y, 30);
      mg.addColorStop(0, '#fff');
      mg.addColorStop(0.4, '#ffd166');
      mg.addColorStop(1, 'transparent');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(g.muzzle.x, g.muzzle.y, 30, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    parts.draw(ctx);

    // floats
    for (const f of g.floats) {
      ctx.save();
      ctx.globalAlpha = clamp(f.t / 0.4, 0, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.strokeText(f.text, f.x, f.y - (1 - f.t) * 30);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - (1 - f.t) * 30);
      ctx.restore();
    }

    // HUD
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🪖 TANK BATTLE', 40, 46);
    ctx.fillStyle = '#7de3ff';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`You: ${g.s.tanks[0].kills}/${WIN_KILLS}`, 40, 82);
    const buffs: string[] = [];
    if (g.s.tanks[0].rapidT > 0) buffs.push(`⚡ Rapid fire ${g.s.tanks[0].rapidT.toFixed(0)}s`);
    if (g.s.tanks[0].invuln > 1.2) buffs.push(`🛡 Shield ${g.s.tanks[0].invuln.toFixed(0)}s`);
    if (buffs.length) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(buffs.join('  ·  '), 40, 108);
    }
    ctx.fillStyle = '#ff8a9b';
    ctx.textAlign = 'right';
    ctx.fillText(`CPU: ${g.s.tanks[1].kills}/${WIN_KILLS}`, W - 40, 82);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9aa6d8';
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('WASD move · Space shoot · Destroy enemies to drop items ⚡🛡❤ · P pause', W / 2, H - 18);

    // menu
    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.6)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 360, 100, 720, 460, 26, { top: 'rgba(40,50,100,.85)', fill: 'rgba(10,14,34,.9)', bottom: 'rgba(4,6,16,.95)', border: 'rgba(120,150,255,.4)', shadow: 38 });
      ctx.textAlign = 'center';
      glowText(ctx, '🪖 TANK BATTLE', W / 2, 180, { size: 46, color: '#a8dcff', glow: '#4de2ff', blur: 22 });
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `500 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Destroy 3 enemy tanks to win. Destroyed enemies drop items: ⚡ rapid fire · 🛡 shield · ❤ heal.', W / 2, 230);
      ctx.fillStyle = '#9aa6d8';
      ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Choose difficulty:', W / 2, 348);
      for (const b of aiBtns) {
        const active = g.aiLevel === b.id;
        drawButton(ctx, b, AI_LEVELS.find((l) => l.id === b.id)!.label, {
          hover: inRect(b, st.ptr.x, st.ptr.y),
          color: active ? ['#3a8a2a', '#7ad83a'] : ['#2b3a8a', '#4a63e8'],
          size: 17,
        });
      }
      drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#2a4a8a', '#4a63e8'], size: 22 });
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🏆 Best: ${fmt(g.best) || '—'}`, W / 2, 580);
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      ctx.font = `500 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('WASD move · Space shoot · P pause · Esc menu', W / 2, 608);
    }

    // over
    if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(4,6,16,.62)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 300, H / 2 - 180, 600, 360, 26, { top: 'rgba(60,40,100,.85)', fill: 'rgba(12,14,28,.92)', bottom: 'rgba(4,6,12,.96)', border: 'rgba(140,170,255,.5)', shadow: 38 });
      ctx.textAlign = 'center';
      const win = g.s.winner === 1;
      glowText(ctx, win ? '🏆 VICTORY!' : '💀 DEFEAT', W / 2, H / 2 - 90, { size: 42, color: win ? '#7dffb2' : '#ff8a9b', glow: win ? '#3ddc97' : '#ff4d8d', blur: 22 });
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`You ${g.s.tanks[0].kills} · CPU ${g.s.tanks[1].kills}`, W / 2, H / 2 - 30);
      ctx.fillStyle = g.newBest ? '#7dffb2' : '#9aa6d8';
      ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(g.newBest ? `🏆 NEW RECORD! ${fmt(g.best)}` : `🏆 Best: ${fmt(g.best)}`, W / 2, H / 2 + 10);
      drawButton(ctx, againBtn, '🔄  Play again', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#2a4a8a', '#4a63e8'], size: 20 });
      drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#2b3a8a', '#4a63e8'], size: 20 });
    }

    if (g.phase === 'pause') drawPauseOverlay(ctx, W, H, 'Press P or Space to continue · Esc for menu');

    vignette(ctx, W, H, g.phase === 'menu' ? 0.35 : 0.45);
    grain(ctx, W, H, t, 0.07);
    ctx.restore();
    st.endFrame();
  });

  return () => { stop(); st.destroy(); };
}
