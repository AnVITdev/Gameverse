// Sóng Zombie — sinh tồn bắn zombie theo wave.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, rand,
} from '../../engine/core';
import { newZombie, step, spawnWave, shoot, ZombieState } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';
import { Camera25D } from '../../engine/cam25d';
import { BG } from './bg';

const W = 1280, H = 720;
const BG_IMG = sceneImg(BG);

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('zombie');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.5, thr: 0.6, chroma: 0.3, scan: 0.05, grain: 0.04, vig: 0.18, sat: 1.1, con: 1.05 });
  const parts = new Particles();
  const cam = new Camera25D(W, H);

  type Phase = 'menu' | 'play' | 'over';
  const g = { phase: 'menu' as Phase, state: null as ZombieState | null, best: store.get<number>('zombie:best', 0), keys: new Set<string>() };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 170, y: 478, w: 340, h: 60 };

  function newGame() {
    g.state = newZombie();
    spawnWave(g.state, 5);
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.phase === 'play' && g.state) {
      const s = g.state;
      let mx = 0, my = 0;
      if (st.keys.has('a') || st.keys.has('ArrowLeft')) mx -= 1;
      if (st.keys.has('d') || st.keys.has('ArrowRight')) mx += 1;
      if (st.keys.has('w') || st.keys.has('ArrowUp')) my -= 1;
      if (st.keys.has('s') || st.keys.has('ArrowDown')) my += 1;
      const len = Math.hypot(mx, my) || 1;
      if (mx || my) { mx /= len; my /= len; }
      const firing = st.pressed.has(' ') || st.keys.has(' ') || st.ptr.down;
      step(s, dt, mx, my, st.ptr.x, st.ptr.y, firing);
      if (s.phase === 'lose' || s.phase === 'win') {
        g.phase = 'over';
        if (s.score > g.best) { g.best = s.score; store.set('zombie:best', g.best); }
        recordScore('zombie', s.score);
      }
    }
    // clicks
    for (const c of st.clicks) {
      if (g.phase === 'menu') { if (inRect(startBtn, c.x, c.y)) newGame(); continue; }
      if (g.phase === 'over') { if (inRect(againBtn, c.x, c.y)) newGame(); continue; }
    }

    ctx.save();
    ctx.translate(cam.shakeX, cam.shakeY);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ff4d4d', '#8fe3ff', '#ffd166'], n: 40, seed: 3, rise: 16 });
    if (g.phase === 'menu') {
      drawMenu(ctx, t, g.best, startBtn, st);
    } else if (g.state) {
      drawGame(ctx, t, g.state, parts);
      drawHud(ctx, t, g.state, g.best);
      if (g.phase === 'over') drawOver(ctx, t, g.state, againBtn, st);
    }
    vignette(ctx, W, H, 0.5);
    grain(ctx, W, H, t, 0.5);
    ctx.restore();
    fx.render(t, { bloom: 0.5, chroma: 0.3, heat: 0.3 });
    st.endFrame();
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}

function drawMenu(ctx: Ctx, t: number, best: number, startBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.4)'; ctx.fillRect(0, 0, W, H);
  const pw = 720, ph = 520, x = (W - pw) / 2, y = (H - ph) / 2;
  glass(ctx, x, y, pw, ph, 28, { top: 'rgba(80,24,24,.88)', fill: 'rgba(20,8,8,.84)', bottom: 'rgba(8,4,4,.94)', border: 'rgba(255,100,100,.5)', glow: 'rgba(255,80,80,.28)', sheen: t, shadow: 40 });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, y + 48, 0, y + 104);
  tg.addColorStop(0, '#fff8ec'); tg.addColorStop(0.5, '#ff8a8a'); tg.addColorStop(1, '#ff2a2a');
  ctx.save(); ctx.shadowColor = 'rgba(255,60,60,.9)'; ctx.shadowBlur = 30;
  ctx.fillStyle = tg; ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('🧟 SÓNG ZOMBIE', W / 2, y + 100); ctx.restore();
  ctx.fillStyle = '#ff8a8a'; ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('ZOMBIE WAVE SURVIVAL', W / 2, y + 136);
  ctx.fillStyle = '#c9d2ff'; ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Sống sót qua 10 wave zombie. WASD di chuyển, chuột/space bắn.', W / 2, y + 186);
  drawButton(ctx, startBtn, '▶  Vào trận', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#c21e1e', '#ff3d3d'], size: 23 });
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Kỷ lục của bạn: ${best} điểm`, W / 2, y + ph - 28);
  const mascot = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
  drawAnimeChar(ctx, mascot, W / 2 + 260, y + ph - 70, 90, { pose: 'idle', facing: 'left', t, cache: false });
  ctx.restore();
}

function drawGame(ctx: Ctx, t: number, s: ZombieState, parts: Particles) {
  // zombies
  for (const z of s.zombies) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(z.x, z.y + 4, 14, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a7a3a'; ctx.beginPath(); ctx.arc(z.x, z.y, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a5a2a'; ctx.beginPath(); ctx.arc(z.x - 4, z.y - 4, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // bullets
  ctx.save(); ctx.fillStyle = '#ffd166';
  for (const b of s.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, TAU); ctx.fill(); }
  ctx.restore();
  // player
  const p = s.player;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 16, 6, 0, 0, TAU); ctx.fill();
  const spec = ANIME_PRESETS.find((pp) => pp.id === 'arcade-monster')!;
  drawAnimeChar(ctx, spec, p.x, p.y, 34, { pose: 'idle', facing: 'right', t, cache: false });
  ctx.restore();
  parts.draw(ctx);
}

function drawHud(ctx: Ctx, t: number, s: ZombieState, best: number) {
  glass(ctx, 24, 16, 360, 72, 16, { sheen: t * 0.4 });
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ff8a8a'; ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`HP: ${Math.ceil(s.player.hp)}  ·  Wave ${s.wave}/10`, 44, 46);
  ctx.fillStyle = '#aeb8e8'; ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Điểm: ${s.score}  ·  Zombie: ${s.zombies.length}  ·  Kỷ lục: ${best}`, 44, 70);
}

function drawOver(ctx: Ctx, t: number, s: ZombieState, againBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.6)'; ctx.fillRect(0, 0, W, H);
  const pw = 620, ph = 380, x = (W - pw) / 2, y = (H - ph) / 2;
  glass(ctx, x, y, pw, ph, 26, { top: s.phase === 'win' ? 'rgba(84,62,24,.92)' : 'rgba(64,34,44,.92)', fill: 'rgba(16,12,20,.9)', bottom: 'rgba(6,6,10,.95)', border: s.phase === 'win' ? 'rgba(255,210,100,.75)' : 'rgba(255,150,100,.45)', glow: s.phase === 'win' ? 'rgba(255,200,90,.4)' : 'rgba(255,120,60,.2)', shadow: 36 });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  glowText(ctx, s.phase === 'win' ? '🏆 SỐNG SÓT!' : '🧟 BỊ NUỐT!', W / 2, y + 84, { size: 44, color: s.phase === 'win' ? '#ffd166' : '#fff', glow: s.phase === 'win' ? '#ffb020' : '#ff7a3d', blur: 24 });
  ctx.fillStyle = '#9aa6dd'; ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${s.score} điểm  ·  Wave ${s.wave}`, W / 2, y + 126);
  drawButton(ctx, againBtn, '🔄  Chơi lại', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 20 });
  ctx.restore();
}
