// Spaceship Shooter — spaceships, various enemies, power-ups, bosses, combos.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect,
  markPlayed, recordScore, drawPauseOverlay, fmt, clamp, TAU,
} from '../../../engine/core';
import { newState, stepSpace, drainEvents, W, H, PLAYER_Y, PLAYER_R, ENEMY_R, SpaceState, PowerType } from './logic';
import { glass, glowText, grain, vignette } from '../../../engine/fx';

const POWER_COLOR: Record<PowerType, string> = {
  rapid: '#7de3ff', spread: '#ffd166', shield: '#7dffb2', bomb: '#ff8a9b',
};
const POWER_LETTER: Record<PowerType, string> = {
  rapid: 'R', spread: 'S', shield: 'H', bomb: 'B',
};

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('space');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newState() as SpaceState,
    best: store.get<number>('space:best', 0),
    newBest: false,
    stars: Array.from({ length: 120 }, (_, i) => ({ x: (i * 137) % W, y: (i * 71) % H, s: (i % 3) + 1 })),
    bombPressed: false,
    floats: [] as { x: number; y: number; text: string; t: number; color: string }[],
  };

  const startBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 240, y: 512, w: 220, h: 58 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 512, w: 220, h: 58 };

  const keys = new Set<string>();

  function start() {
    g.s = newState();
    g.phase = 'play';
    g.newBest = false;
    g.bombPressed = false;
    sfx.unlock();
    sfx.tone(520, 0.1, 'square', 0.12);
  }

  function finish() {
    g.phase = 'over';
    g.newBest = g.s.score > g.best;
    if (g.newBest) { g.best = g.s.score; store.set('space:best', g.s.score); }
    recordScore('space', g.s.score);
    sfx.tone(392, 0.16, 'triangle', 0.2);
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') {
      const bomb = keys.has('b') || keys.has('B');
      const bombEdge = bomb && !g.bombPressed;
      g.bombPressed = bomb;
      const input = {
        left: keys.has('ArrowLeft') || keys.has('a') || keys.has('A'),
        right: keys.has('ArrowRight') || keys.has('d') || keys.has('D'),
        fire: keys.has(' '),
        bomb: bombEdge,
        dash: st.pressed.has('Shift') || st.pressed.has('x') || st.pressed.has('X'),
      };
      stepSpace(g.s, dt, input);
      for (const ev of drainEvents(g.s)) {
        const px = g.s.playerX, py = PLAYER_Y;
        if (ev === 'kill') {
          g.floats.push({ x: px, y: py - 60, text: 'DOWN!', t: 0.5, color: '#9fffe0' });
          sfx.tone(640, 0.05, 'triangle', 0.07, 900);
        } else if (ev === 'bossdown') {
          g.floats.push({ x: W / 2, y: H / 2 - 40, text: '💥 BOSS DOWN! +200', t: 1.4, color: '#ffd166' });
          sfx.tone(180, 0.3, 'sawtooth', 0.2, 80);
          sfx.tone(520, 0.2, 'triangle', 0.18, undefined, 0.12);
        } else if (ev === 'hurt') {
          g.floats.push({ x: px, y: py - 50, text: 'HIT!', t: 0.9, color: '#ff8a9b' });
          sfx.tone(160, 0.16, 'sawtooth', 0.16, 80);
        } else if (ev === 'dash') {
          g.floats.push({ x: px, y: py - 48, text: 'DODGE!', t: 0.45, color: '#7de3ff' });
          sfx.noise(0.08, 0.06, 1800, 1.4);
        } else if (ev === 'wave') {
          g.floats.push({ x: W / 2, y: 150, text: `WAVE ${g.s.wave + 1}`, t: 1.3, color: '#a8dcff' });
          sfx.tone(440, 0.12, 'triangle', 0.1);
        } else if (ev.startsWith('power:')) {
          const kind = ev.slice(6) as PowerType;
          g.floats.push({ x: px, y: py - 56, text: `+${POWER_LETTER[kind]}`, t: 0.8, color: POWER_COLOR[kind] });
          sfx.tone(880, 0.08, 'triangle', 0.12);
        } else if (ev === 'bomb') {
          g.floats.push({ x: W / 2, y: H / 2, text: '💣 BOM!', t: 0.8, color: '#ff8a9b' });
          sfx.noise(0.25, 0.16, 300, 0.8);
        }
      }
      if (g.s.over) finish();
    } else {
      g.bombPressed = false;
    }
    for (let i = g.floats.length - 1; i >= 0; i--) {
      g.floats[i].t -= dt;
      if (g.floats[i].t <= 0) g.floats.splice(i, 1);
    }
    if (st.pressed.has('p')) {
      if (g.phase === 'play') g.phase = 'pause';
      else if (g.phase === 'pause') g.phase = 'play';
    }
    if (st.pressed.has('Escape')) g.phase = 'menu';
    if (g.phase === 'menu' && (st.pressed.has(' ') || st.pressed.has('Enter'))) start();
    if (g.phase === 'over' && (st.pressed.has('r') || st.pressed.has(' '))) start();

    for (const c of st.clicks) {
      if (g.phase === 'menu') { if (inRect(startBtn, c.x, c.y)) start(); continue; }
      if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    // render
    ctx.save();
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, W, H);
    for (const stt of g.stars) {
      ctx.fillStyle = `rgba(220,230,255,${0.4 + (stt.s * 0.15)})`;
      ctx.fillRect(stt.x, (stt.y + t * 20 * stt.s) % H, stt.s, stt.s);
    }

    // enemy bullets
    for (const b of g.s.eBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, TAU);
      ctx.fillStyle = '#ff6b8a';
      ctx.shadowColor = '#ff4d8d';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // player bullets
    for (const b of g.s.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, TAU);
      ctx.fillStyle = g.s.weapon === 'spread' ? '#ffd166' : g.s.weapon === 'rapid' ? '#7dffb2' : '#7de3ff';
      ctx.shadowColor = '#4de2ff';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // enemies
    for (const e of g.s.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const col = e.kind === 'scout' ? '#ff8a9b' : e.kind === 'tank' ? '#c77dff' : e.kind === 'bomber' ? '#ffb347' : '#ff4d8d';
      ctx.shadowColor = col;
      ctx.shadowBlur = e.kind === 'boss' ? 26 : 14;
      if (e.kind === 'boss') {
        // big hexagon with inner core
        const r = ENEMY_R + 10;
        const g2 = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        g2.addColorStop(0, '#ffe0ea');
        g2.addColorStop(0.5, col);
        g2.addColorStop(1, '#7a1030');
        ctx.fillStyle = g2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + t * 0.6;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (e.kind === 'tank') {
        const g2 = ctx.createLinearGradient(-ENEMY_R, -ENEMY_R, ENEMY_R, ENEMY_R);
        g2.addColorStop(0, '#e0c8ff');
        g2.addColorStop(0.5, col);
        g2.addColorStop(1, '#4a1a7a');
        ctx.fillStyle = g2;
        // rounded square
        rr(ctx, -ENEMY_R, -ENEMY_R, ENEMY_R * 2, ENEMY_R * 2, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, TAU);
        ctx.fill();
      } else if (e.kind === 'bomber') {
        const g2 = ctx.createLinearGradient(0, -ENEMY_R, 0, ENEMY_R);
        g2.addColorStop(0, '#ffe0a0');
        g2.addColorStop(0.5, col);
        g2.addColorStop(1, '#8a4a00');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(0, -ENEMY_R - 4);
        ctx.lineTo(ENEMY_R, 0);
        ctx.lineTo(0, ENEMY_R + 4);
        ctx.lineTo(-ENEMY_R, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // bomb payload
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, TAU);
        ctx.fill();
      } else {
        const g2 = ctx.createLinearGradient(0, -ENEMY_R, 0, ENEMY_R);
        g2.addColorStop(0, '#ffd0d8');
        g2.addColorStop(0.5, col);
        g2.addColorStop(1, '#7a1a2a');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(0, -ENEMY_R);
        ctx.lineTo(ENEMY_R, 0);
        ctx.lineTo(0, ENEMY_R);
        ctx.lineTo(-ENEMY_R, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // hp bar for tank/boss
      if (e.maxHp > 1) {
        const bw = e.kind === 'boss' ? 80 : 36;
        rr(ctx, -bw / 2, -ENEMY_R - 16, bw, 5, 3);
        ctx.fillStyle = 'rgba(255,255,255,.15)';
        ctx.fill();
        rr(ctx, -bw / 2, -ENEMY_R - 16, bw * (e.hp / e.maxHp), 5, 3);
        ctx.fillStyle = '#7dffb2';
        ctx.fill();
      }
      ctx.restore();
    }

    // power-ups
    for (const p of g.s.powerUps) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = POWER_COLOR[p.type];
      ctx.shadowColor = POWER_COLOR[p.type];
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a0f1e';
      ctx.font = `900 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWER_LETTER[p.type], 0, 1);
      ctx.restore();
    }

    // player ship
    if (!g.s.over) {
      ctx.save();
      ctx.translate(g.s.playerX, PLAYER_Y);
      if (g.s.shieldT > 0) {
        ctx.strokeStyle = `rgba(125,255,178,${0.5 + 0.3 * Math.sin(t * 8)})`;
        ctx.lineWidth = 3;
        ctx.shadowColor = '#7dffb2';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER_R + 14, 0, TAU);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      // engine flame
      const flame = 10 + Math.sin(t * 24) * 6;
      const fg = ctx.createLinearGradient(0, PLAYER_R, 0, PLAYER_R + flame);
      fg.addColorStop(0, '#ffd166');
      fg.addColorStop(0.5, '#ff8a3a');
      fg.addColorStop(1, 'transparent');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-6, PLAYER_R - 2);
      ctx.lineTo(6, PLAYER_R - 2);
      ctx.lineTo(0, PLAYER_R + flame);
      ctx.closePath();
      ctx.fill();
      // body
      const bg = ctx.createLinearGradient(0, -PLAYER_R, 0, PLAYER_R);
      bg.addColorStop(0, '#b8e8ff');
      bg.addColorStop(0.5, '#4de2ff');
      bg.addColorStop(1, '#1a6fa8');
      ctx.fillStyle = bg;
      ctx.shadowColor = '#4de2ff';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(0, -PLAYER_R - 4);
      ctx.lineTo(PLAYER_R * 0.9, PLAYER_R * 0.4);
      ctx.lineTo(PLAYER_R * 0.5, PLAYER_R);
      ctx.lineTo(-PLAYER_R * 0.5, PLAYER_R);
      ctx.lineTo(-PLAYER_R * 0.9, PLAYER_R * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      // wings
      ctx.fillStyle = '#2a5f8a';
      ctx.beginPath();
      ctx.moveTo(-PLAYER_R * 0.9, PLAYER_R * 0.4);
      ctx.lineTo(-PLAYER_R * 1.5, PLAYER_R * 0.9);
      ctx.lineTo(-PLAYER_R * 0.6, PLAYER_R * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(PLAYER_R * 0.9, PLAYER_R * 0.4);
      ctx.lineTo(PLAYER_R * 1.5, PLAYER_R * 0.9);
      ctx.lineTo(PLAYER_R * 0.6, PLAYER_R * 0.9);
      ctx.closePath();
      ctx.fill();
      // cockpit
      ctx.fillStyle = '#fff';
      ctx.shadowColor = '#fff';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.ellipse(0, -2, 6, 9, 0, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // braille when there is an event
    for (const f of g.floats) {
      ctx.save();
      ctx.globalAlpha = clamp(f.t / 0.35, 0, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.strokeText(f.text, f.x, f.y - (1 - f.t) * 28);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - (1 - f.t) * 28);
      ctx.restore();
    }

    // flash on hit
    if (g.s.flash > 0) {
      ctx.fillStyle = `rgba(255,80,100,${g.s.flash})`;
      ctx.fillRect(0, 0, W, H);
    }

    // HUD
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🚀 SPACE SHOOTER', 40, 44);
    ctx.fillStyle = '#7de3ff';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Score: ${fmt(g.s.score)}`, 40, 78);
    // weapon indicator
    ctx.fillStyle = g.s.weapon === 'normal' ? '#9aa6d8' : '#ffd166';
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Weapon: ${g.s.weapon.toUpperCase()}${g.s.weaponT > 0 ? ` (${g.s.weaponT.toFixed(0)}s)` : ''}`, 40, 104);
    ctx.fillStyle = g.s.dashCd <= 0 ? '#7de3ff' : '#5a648a';
    ctx.textAlign = 'left';
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.s.dashCd <= 0 ? '⚡ DASH: READY (Shift)' : `⚡ Dash cooldown ${g.s.dashCd.toFixed(1)}s`, 40, 128);
    ctx.fillStyle = '#ff8a9b';
    ctx.textAlign = 'right';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Lives: ${g.s.lives}  ·  Wave ${g.s.wave}  ·  Bom: ${g.s.bombs}`, W - 40, 78);
    if (g.s.combo > 1) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`COMBO x${g.s.combo}`, W - 40, 104);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9aa6d8';
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('A/D or ←/→ move · Space shoot · Shift/X dash to dodge · B bomb · P pause', W / 2, H - 18);

    if (g.phase === 'menu') {
      ctx.fillStyle = 'rgba(4,6,16,.55)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 340, 120, 680, 440, 26, { top: 'rgba(20,30,80,.85)', fill: 'rgba(8,12,30,.9)', bottom: 'rgba(4,6,16,.95)', border: 'rgba(120,160,255,.4)', shadow: 38 });
      ctx.textAlign = 'center';
      glowText(ctx, '🚀 SPACE SHOOTER', W / 2, 200, { size: 42, color: '#a8dcff', glow: '#4de2ff', blur: 22 });
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Many enemy ship types, power-ups, a boss every 5 waves, score combos.', W / 2, 250);
      ctx.fillStyle = '#9aa6d8';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Power-up: R Fire rate · S Spread shot · H Shield · B Bomb', W / 2, 282);
      drawButton(ctx, startBtn, '▶  Start', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#2a4a8a', '#4a63e8'], size: 23 });
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🏆 Best: ${fmt(g.best) || '—'}`, W / 2, 600);
    }

    if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(4,6,16,.62)';
      ctx.fillRect(0, 0, W, H);
      glass(ctx, W / 2 - 300, H / 2 - 180, 600, 360, 26, { top: 'rgba(60,40,100,.85)', fill: 'rgba(12,14,28,.92)', bottom: 'rgba(4,6,12,.96)', border: 'rgba(140,170,255,.5)', shadow: 38 });
      ctx.textAlign = 'center';
      glowText(ctx, '💀 GAME OVER', W / 2, H / 2 - 90, { size: 42, color: '#ff8a9b', glow: '#ff4d8d', blur: 22 });
      ctx.fillStyle = '#c9d2ff';
      ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`Score: ${fmt(g.s.score)}  ·  Wave ${g.s.wave}`, W / 2, H / 2 - 30);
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
