// Field Soccer — 4v4 match on 2.5D field, anime characters, ball camera, goal celebration.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, rand,
} from '../../../engine/core';
import { glass, glowText, grain, motes, vignette } from '../../../engine/fx';
import { postFX } from '../../../engine/gl';
import { drawAnimeChar, drawAnimePortrait, ANIME_PRESETS, AnimeCharSpec } from '../../../engine/animeChar';
import { Camera25D } from '../../../engine/cam25d';
import {
  FIELD, BALL_R, PLAYER_R, createMatch, step, drainEvents, goalMouth, MatchState, FPlayer,
} from './logic';

const W = 1280, H = 720;
const PLAY_BTN: Rect = { x: W / 2 - 170, y: 492, w: 340, h: 66 };
const AGAIN_BTN: Rect = { x: W / 2 - 170, y: 470, w: 340, h: 60 };
const MENU_BTN: Rect = { x: W / 2 - 170, y: 542, w: 340, h: 48 };

const SIDE = (FIELD.h - FIELD.goalH) / 2;

function teamSpec(team: 'home' | 'away', i: number): AnimeCharSpec {
  const base = ANIME_PRESETS.find((p) => p.id === 'gta-civilian')!;
  const hairs = ['#2a1a12', '#3a2a4a', '#4a2a1a', '#1a1a2a'];
  const skins = ['#f2c9a0', '#e8b88a', '#f6d4b0', '#d8a878'];
  return {
    ...base,
    id: `fb-${team}-${i}`,
    name: team === 'home' ? 'Red Team' : 'Blue Team',
    weapon: 'fist',
    colors: {
      ...base.colors,
      outfit: team === 'home' ? '#e23b3b' : '#2f6bff',
      outfit2: team === 'home' ? '#8a1515' : '#14307a',
      accent: team === 'home' ? '#ffd166' : '#6affd6',
      hair: hairs[i % hairs.length],
      skin: skins[i % skins.length],
    },
  };
}
const HOME_SPECS = [0, 1, 2, 3].map((i) => teamSpec('home', i));
const AWAY_SPECS = [0, 1, 2, 3].map((i) => teamSpec('away', i));

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('football');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.36, thr: 0.66, chroma: 0.2, scan: 0.02, grain: 0.04, vig: 0.16, sat: 1.08, con: 1.04 });
  const parts = new Particles();
  const cam = new Camera25D(W, H, { zoom: 1.04, x: FIELD.w / 2, y: FIELD.h / 2, followDamping: 4.5, lookAheadTime: 0.2, lookAheadMax: 46 });

  type Phase = 'menu' | 'play' | 'over';
  const g = {
    phase: 'menu' as Phase,
    match: null as MatchState | null,
    best: store.get<number>('football:best', 0),
    trail: [] as { x: number; y: number }[],
    banner: { text: '', sub: '', t: 0, color: '#ffd166' },
    lastShotT: 0,
    kickoffFlash: 0,
    charge: 0,
  };

  function startMatch() {
    g.match = createMatch();
    g.trail = [];
    g.banner = { text: 'MATCH START!', sub: 'You are Red Team — attack the goal on the right', t: 1.4, color: '#ffffff' };
    g.kickoffFlash = 1;
    g.phase = 'play';
    cam.x = FIELD.w / 2;
    cam.y = FIELD.h / 2;
    cam.zoom = 1.04;
    sfx.unlock();
    sfx.tone(620, 0.18, 'triangle', 0.14);
    sfx.noise(0.35, 0.16, 900, 0.7);
  }

  function endMatch(s: MatchState) {
    g.phase = 'over';
    const score = Math.max(0, s.scoreHome * 100 - s.scoreAway * 10 + 10);
    recordScore('football', score);
    if (score > g.best) {
      g.best = score;
      store.set('football:best', g.best);
    }
    sfx.tone(880, 0.5, 'square', 0.1);
    sfx.noise(0.5, 0.18, 1400, 0.6);
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.banner.t > 0) g.banner.t = Math.max(0, g.banner.t - dt);
    g.kickoffFlash = Math.max(0, g.kickoffFlash - dt * 2.4);
    parts.update(dt);

    const s = g.match;
    if (g.phase === 'play' && s) {
      let dx = 0, dy = 0;
      if (st.keys.has('a') || st.keys.has('ArrowLeft')) dx -= 1;
      if (st.keys.has('d') || st.keys.has('ArrowRight')) dx += 1;
      if (st.keys.has('w') || st.keys.has('ArrowUp')) dy -= 1;
      if (st.keys.has('s') || st.keys.has('ArrowDown')) dy += 1;
      const holdShoot = st.keys.has(' ') || st.keys.has('j');
      const shoot = holdShoot || st.pressed.has(' ') || st.pressed.has('j');
      // Hold Space to accumulate strong kick power (maximum +60%)
      g.charge = holdShoot ? clamp(g.charge + dt * 1.5, 0, 1) : 0;
      step(s, dt, { dx, dy, shoot, power: 1 + g.charge * 0.6 });

      for (const ev of drainEvents(s)) {
        if (ev === 'shot') {
          sfx.tone(220, 0.08, 'sawtooth', 0.16, 70);
          sfx.noise(0.08, 0.14, 2200, 0.8);
          parts.burst(s.ball.x, s.ball.y, 8, { colors: ['#ffffff', '#bfe6ff'], speed: 150, size: 3, life: 0.3 });
          g.charge = 0;
        } else if (ev === 'powerShot') {
          cam.shake(0.28);
          g.banner = { text: 'POWER SHOT!', sub: 'Tricky curve shot', t: 0.8, color: '#ffd166' };
          sfx.tone(160, 0.14, 'sawtooth', 0.2, 60);
          sfx.noise(0.18, 0.2, 1600, 0.8);
          parts.burst(s.ball.x, s.ball.y, 20, { colors: ['#ffd166', '#fff', '#ff9f6b'], speed: 260, size: 4.5, life: 0.5 });
        } else if (ev === 'save') {
          g.banner = { text: 'COMEBACK!', sub: 'Goalkeeper save', t: 0.9, color: '#9fe6ff' };
          sfx.tone(300, 0.1, 'triangle', 0.14, 220);
          parts.burst(s.ball.x, s.ball.y, 14, { colors: ['#9fe6ff', '#fff'], speed: 200, size: 3.5, life: 0.4 });
        } else if (ev.startsWith('goal:')) {
          const home = ev.endsWith('home');
          cam.shake(0.6);
          g.banner = { text: 'GOL!!!', sub: home ? 'Red Team scores!' : 'Blue Team scores!', t: 1.7, color: home ? '#ffd166' : '#7fb8ff' };
          const cols = home ? ['#ff5a5a', '#ffd166', '#fff', '#ff9f6b'] : ['#4a8cff', '#6affd6', '#fff', '#b6a0ff'];
          parts.burst(s.ball.x, s.ball.y, 70, { colors: cols, speed: 460, size: 6, life: 1.2, grav: 260 });
          sfx.tone(523, 0.16, 'triangle', 0.18);
          sfx.tone(659, 0.16, 'triangle', 0.18, undefined, 0.13);
          sfx.tone(784, 0.3, 'triangle', 0.2, undefined, 0.26);
          sfx.noise(1.0, 0.22, 800, 0.5);
        } else if (ev === 'end') {
          endMatch(s);
        }
      }

      if (s.phase !== 'over') {
        const fx0 = clamp(s.ball.x, FIELD.w / 2 - 55, FIELD.w / 2 + 55);
        const fy0 = clamp(s.ball.y, FIELD.h / 2 - 45, FIELD.h / 2 + 45);
        cam.follow(fx0, fy0, s.ball.vx, s.ball.vy, dt);
        cam.zoomTo(s.phase === 'goal' ? 1.14 : 1.04, dt);
      }
      // ball trail
      g.trail.push({ x: s.ball.x, y: s.ball.y });
      if (g.trail.length > 12) g.trail.shift();
    }

    for (const c of st.clicks) {
      if (g.phase === 'menu' && inRect(PLAY_BTN, c.x, c.y)) startMatch();
      else if (g.phase === 'over') {
        if (inRect(AGAIN_BTN, c.x, c.y)) startMatch();
        else if (inRect(MENU_BTN, c.x, c.y)) g.phase = 'menu';
      }
    }
    if (g.phase === 'over' && (st.pressed.has(' '))) startMatch();

    // ---------- draw ----------
    drawStadium(ctx, t);
    motes(ctx, W, H, t, { colors: ['#ffffff', '#ffe9a8', '#9fd6ff'], n: 34, seed: 7, rise: 9 });

    if (g.phase === 'menu') {
      drawMenu(ctx, t, st.ptr.x, st.ptr.y);
    } else if (s) {
      ctx.save();
      ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
      ctx.rotate(cam.roll);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      drawPitch(ctx, t);
      drawTrail(ctx, g.trail);
      drawGame(ctx, t, s);
      parts.draw(ctx);
      ctx.restore();
      drawHud(ctx, t, s);
      if (g.charge > 0.05 && g.phase === 'play') {
        ctx.save();
        const bw = 220, bx = W / 2 - bw / 2, by = H - 46;
        rr(ctx, bx, by, bw, 14, 7); ctx.fillStyle = 'rgba(8,14,26,.82)'; ctx.fill();
        const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gr.addColorStop(0, '#7fb8ff'); gr.addColorStop(0.6, '#ffd166'); gr.addColorStop(1, '#ff5a5a');
        rr(ctx, bx, by, Math.max(14, bw * g.charge), 14, 7); ctx.fillStyle = gr; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillText(g.charge > 0.75 ? 'POWER SHOT!' : 'CHARGING — release Space to shoot', W / 2, by - 12);
        ctx.restore();
      }
      if (g.banner.t > 0 && g.phase === 'play') drawBanner(ctx, g.banner);
      if (g.phase === 'over') drawOver(ctx, t, s, st.ptr.x, st.ptr.y);
      if (g.kickoffFlash > 0) {
        ctx.save();
        ctx.globalAlpha = g.kickoffFlash * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
    vignette(ctx, W, H, 0.45);
    grain(ctx, W, H, t, 0.07);
    fx.render(t, { bloom: 0.36 + g.kickoffFlash * 0.3, chroma: 0.2, flash: clamp(g.banner.t, 0, 1) * 0.05, glitch: 0 });
    st.endFrame();
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}

// ---------- world drawing ----------

function drawStadium(ctx: Ctx, t: number) {
  // screen-space backdrop: night stadium sky + floodlights
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070b1c');
  bg.addColorStop(0.45, '#0d1a2e');
  bg.addColorStop(1, '#08120c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // floodlights
  for (const [fx0, fy0, col] of [[170, 70, 'rgba(190,225,255,'], [1110, 70, 'rgba(190,225,255,'], [640, 10, 'rgba(255,240,200,']] as const) {
    const gr = ctx.createRadialGradient(fx0, fy0, 4, fx0, fy0, 320);
    gr.addColorStop(0, col + (0.35 + 0.04 * Math.sin(t * 1.5 + fx0)) + ')');
    gr.addColorStop(1, col + '0)');
    ctx.fillStyle = gr;
    ctx.fillRect(fx0 - 320, fy0 - 320, 640, 640);
  }
  // crowd speckles in the dark stands
  for (let i = 0; i < 220; i++) {
    const x = ((i * 197) % W);
    const band = i % 3;
    const y = band === 0 ? 120 + ((i * 37) % 50) : H - 120 - ((i * 53) % 56);
    const a = 0.25 + 0.25 * Math.sin(t * 2 + i * 1.7);
    ctx.fillStyle = i % 4 === 0 ? `rgba(255,209,102,${a})` : i % 4 === 1 ? `rgba(127,184,255,${a})` : `rgba(255,255,255,${a * 0.7})`;
    ctx.fillRect(x, y, 4, 4);
  }
}

function drawPitch(ctx: Ctx, t: number) {
  const w = FIELD.w, h = FIELD.h;
  // ground/track around the grass (2.5D apron)
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.6)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  rr(ctx, -70, -64, w + 140, h + 140, 46);
  ctx.fillStyle = '#5a2626';
  ctx.fill();
  ctx.restore();
  const apron = ctx.createLinearGradient(0, -60, 0, h + 70);
  apron.addColorStop(0, '#7a3434');
  apron.addColorStop(1, '#4a1d1d');
  rr(ctx, -70, -64, w + 140, h + 140, 46);
  ctx.fillStyle = apron;
  ctx.fill();
  // running-track lane marks
  ctx.strokeStyle = 'rgba(255,255,255,.14)';
  ctx.lineWidth = 2;
  for (let k = 1; k <= 2; k++) {
    rr(ctx, -70 + k * 18, -64 + k * 16, w + 140 - k * 36, h + 140 - k * 32, 40 - k * 8);
    ctx.stroke();
  }

  // grass base with mowed stripes
  ctx.save();
  rr(ctx, 0, 0, w, h, 10);
  ctx.clip();
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#3ea656');
  base.addColorStop(0.5, '#2f8f47');
  base.addColorStop(1, '#27783c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,.055)';
    ctx.fillRect((i * w) / stripes, 0, w / stripes, h);
  }
  // grass speckle texture
  for (let i = 0; i < 420; i++) {
    const x = (i * 733) % w;
    const y = (i * 389 + ((i * i) % 97) * 3) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,.07)' : 'rgba(0,40,10,.12)';
    ctx.fillRect(x, y, 10 + (i % 5) * 3, 1.5);
  }
  // sun sheen from the top-left
  const sheen = ctx.createRadialGradient(w * 0.28, h * 0.2, 30, w * 0.28, h * 0.2, w * 0.8);
  sheen.addColorStop(0, 'rgba(255,255,220,.16)');
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,.78)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  rr(ctx, 16, 16, w - 32, h - 32, 4);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w / 2, 16); ctx.lineTo(w / 2, h - 16); ctx.stroke();
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 72, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 5, 0, TAU); ctx.fill();
  const gm = goalMouth();
  for (const side of [0, 1]) {
    const sx = side === 0 ? 16 : w - 16;
    const dir = side === 0 ? 1 : -1;
    // penalty box
    ctx.strokeRect(side === 0 ? sx : sx - 150, gm.y0 - 46, 150, gm.y1 - gm.y0 + 92);
    // goal area
    ctx.strokeRect(side === 0 ? sx : sx - 58, gm.y0 + 22, 58, gm.y1 - gm.y0 - 44);
    // penalty spot
    ctx.beginPath(); ctx.arc(sx + dir * 108, h / 2, 3.5, 0, TAU); ctx.fill();
    // penalty arc
    ctx.beginPath();
    ctx.arc(sx + dir * 108, h / 2, 70, side === 0 ? -0.72 : Math.PI - 0.72, side === 0 ? 0.72 : Math.PI + 0.72);
    ctx.stroke();
  }
  // corner arcs
  for (const [cx, cy] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, TAU); ctx.stroke();
  }
  ctx.restore();

  // 2.5D boundary boards with height along the bottom and top edges
  for (const top of [true, false]) {
    const y = top ? 8 : h + 2;
    const wallH = top ? 8 : 12;
    ctx.fillStyle = top ? '#1c4a2e' : '#143a24';
    ctx.fillRect(-70, top ? y - wallH : y, w + 140, wallH + 4);
    ctx.fillStyle = top ? '#4fc57a' : '#3aa864';
    ctx.fillRect(-70, top ? y - wallH - 2 : y - 4, w + 140, 3);
  }
  // ad panels along the bottom board
  const ads = ['GAMEVERSE', 'SOCCER', '2.5D STADIUM', 'GOL!', 'ANIME CUP'];
  for (let i = 0; i < 5; i++) {
    const ax = 30 + i * 192;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,209,102,.22)' : 'rgba(127,184,255,.22)';
    rr(ctx, ax, h + 4, 168, 10, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = `700 9px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ads[i], ax + 84, h + 9);
  }

  // goals with extruded frame + net
  for (const side of [0, 1]) {
    const left = side === 0;
    const x0 = left ? -46 : w;
    const x1 = left ? 0 : w + 46;
    const gy0 = gm.y0, gy1 = gm.y1;
    // net (mesh)
    ctx.save();
    ctx.fillStyle = 'rgba(220,240,255,.14)';
    ctx.fillRect(x0, gy0, x1 - x0, gy1 - gy0);
    ctx.strokeStyle = 'rgba(255,255,255,.42)';
    ctx.lineWidth = 1;
    for (let x = x0; x <= x1; x += 9) { ctx.beginPath(); ctx.moveTo(x, gy0); ctx.lineTo(x, gy1); ctx.stroke(); }
    for (let y = gy0; y <= gy1; y += 9) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    ctx.restore();
    // frame shadow on the pitch
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(left ? 0 : w - 12, gy0, 12, gy1 - gy0 + 12);
    // posts (extruded)
    const postCol = '#f4f8ff', postDark = '#9fb0c8';
    for (const py of [gy0, gy1]) {
      ctx.fillStyle = postDark;
      ctx.fillRect(left ? 0 : w - 6, py - 3, 6, 7);
      ctx.fillStyle = postCol;
      ctx.beginPath(); ctx.arc(left ? 0 : w, py, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc((left ? 0 : w) - 1.5, py - 2, 2, 0, TAU); ctx.fill();
      // shadow cast away from sun (down-right)
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath(); ctx.ellipse((left ? 0 : w) + 14, py + 12, 18, 5, 0.35, 0, TAU); ctx.fill();
    }
  }
  void t;
}

function drawTrail(ctx: Ctx, trail: { x: number; y: number }[]) {
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    const a = (i / trail.length) * 0.28;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3 + (i / trail.length) * 5, 0, TAU);
    ctx.fill();
  }
}

function drawGame(ctx: Ctx, t: number, s: MatchState) {
  // shadows first (sun from top-left -> shadow to bottom-right)
  for (const p of s.players) {
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath();
    ctx.ellipse(p.x + 7, p.y + 9, PLAYER_R + 6, (PLAYER_R + 6) * 0.45, 0, 0, TAU);
    ctx.fill();
  }
  // ball shadow
  const b = s.ball;
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath();
  ctx.ellipse(b.x + 6, b.y + 8, BALL_R + 2, (BALL_R + 2) * 0.5, 0, 0, TAU);
  ctx.fill();
  // kickoff ring
  if (s.phase === 'play') {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 3);
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R + 7, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // ball: glossy anime football with rotating panels
  drawBall(ctx, b.x, b.y, b.x * 0.05 + b.y * 0.04);

  // players sorted by depth (y)
  const order = [...s.players].sort((a, c) => a.y - c.y);
  for (const p of order) {
    const idx = p.id % 4;
    const spec = p.team === 'home' ? HOME_SPECS[idx] : AWAY_SPECS[idx];
    const moving = Math.hypot(p.vx, p.vy) > 40;
    const pose = s.phase === 'goal' && p.team === s.lastScorer ? 'attack' : moving ? 'run' : 'idle';
    const facing = Math.abs(p.vx) > 15 ? (p.vx < 0 ? 'left' : 'right') : Math.cos(p.facing) < 0 ? 'left' : 'right';
    if (p.id === s.controlled && s.phase === 'play') {
      // highlight ring under user player
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 5);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 22, 10, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      // marker arrow
      const ay = p.y - 66 - Math.sin(t * 4) * 3;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.moveTo(p.x, ay + 10); ctx.lineTo(p.x - 8, ay); ctx.lineTo(p.x + 8, ay); ctx.closePath(); ctx.fill();
    }
    drawAnimeChar(ctx, spec, p.x, p.y + 4, 58, { pose, facing, t: t + p.id * 0.37, vx: p.vx, vy: p.vy, cache: true });
    // team ribbon under the player
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = p.team === 'home' ? '#ff5a5a' : '#4a8cff';
    rr(ctx, p.x - 12, p.y + 10, 24, 4, 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBall(ctx: Ctx, x: number, y: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  const gr = ctx.createRadialGradient(-3, -4, 1, 0, 0, BALL_R + 1);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.7, '#e8eef7');
  gr.addColorStop(1, '#9fb0c8');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, TAU); ctx.fill();
  ctx.rotate(rot);
  // dark panels
  ctx.fillStyle = '#25304a';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    const px = Math.cos(a) * 4, py = Math.sin(a) * 4;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // specular
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(x - 3, y - 3.5, 2.2, 0, TAU); ctx.fill();
}

// ---------- UI ----------

type Banner = { text: string; sub: string; t: number; color: string };

function drawBanner(ctx: Ctx, banner: Banner) {
  const k = clamp(banner.t / 1.4, 0, 1);
  const pop = 1 + (1 - Math.min(1, (1.7 - banner.t) * 6)) * 0.4;
  ctx.save();
  ctx.translate(W / 2, 232);
  ctx.scale(pop, pop);
  ctx.globalAlpha = Math.min(1, k * 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = banner.color;
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 76px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(banner.text, 0, 0);
  ctx.restore();
  ctx.fillStyle = banner.color;
  ctx.font = `800 26px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(banner.sub, 0, 66);
  ctx.restore();
}

function drawMenu(ctx: Ctx, t: number, px: number, py: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,20,.42)';
  ctx.fillRect(0, 0, W, H);
  glass(ctx, W / 2 - 390, 74, 780, 560, 28, {
    top: 'rgba(20,86,48,.88)', fill: 'rgba(8,20,14,.88)', bottom: 'rgba(4,10,8,.95)',
    border: 'rgba(120,255,170,.45)', glow: 'rgba(80,230,140,.28)', sheen: t, shadow: 44,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, 118, 0, 186);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.5, '#ffe27a');
  tg.addColorStop(1, '#ffb020');
  ctx.save();
  ctx.shadowColor = 'rgba(255,200,60,.85)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = tg;
  ctx.font = `900 64px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('⚽ GRASS SOCCER', W / 2, 172);
  ctx.restore();
  ctx.fillStyle = '#c8ffd8';
  ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('ANIME FOOTBALL 4v4', W / 2, 210);
  ctx.fillStyle = '#b8d6c4';
  ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('WASD / arrow keys to move the player nearest the ball · SPACE or J to kick', W / 2, 252);
  ctx.fillStyle = '#8fb6a0';
  ctx.font = `500 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Hold up/down while kicking to aim the corner · Score more goals than Blue Team in 90 seconds', W / 2, 280);

  // showcase: two anime players face off with the ball
  drawAnimeChar(ctx, HOME_SPECS[3], W / 2 - 150, 452, 150, { pose: 'run', facing: 'right', t, cache: false });
  drawAnimeChar(ctx, AWAY_SPECS[3], W / 2 + 150, 452, 150, { pose: 'run', facing: 'left', t: t + 0.4, cache: false });
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(W / 2, 446, 24, 7, 0, 0, TAU); ctx.fill();
  drawBall(ctx, W / 2, 438, t * 1.2);
  ctx.fillStyle = '#ff8a8a';
  ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('RED TEAM (YOU)', W / 2 - 150, 308);
  ctx.fillStyle = '#8ab8ff';
  ctx.fillText('BLUE TEAM (AI)', W / 2 + 150, 308);

  drawButton(ctx, PLAY_BTN, '▶  Enter arena', { hover: inRect(PLAY_BTN, px, py), size: 25, color: ['#158a4a', '#2fd47a'] });
  ctx.fillStyle = 'rgba(255,255,255,.42)';
  ctx.font = `500 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Your best: ${store.get<number>('football:best', 0)} points`, W / 2, 602);
  ctx.restore();
}

function drawHud(ctx: Ctx, t: number, s: MatchState) {
  // scoreboard
  const bw = 460, bx = (W - bw) / 2, by = 14;
  glass(ctx, bx, by, bw, 68, 18, {
    top: 'rgba(20,40,60,.92)', fill: 'rgba(8,14,26,.9)', bottom: 'rgba(4,8,16,.96)',
    border: 'rgba(160,220,255,.35)', shadow: 18, sheen: t * 0.3,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(String(s.scoreHome), bx + 96, by + 36);
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.font = `900 26px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('-', bx + bw / 2, by + 34);
  ctx.fillStyle = '#7fb8ff';
  ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(String(s.scoreAway), bx + bw - 96, by + 36);
  ctx.fillStyle = '#ff8a8a';
  ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('RED TEAM', bx + 96, by + 58);
  ctx.fillStyle = '#8ab8ff';
  ctx.fillText('BLUE TEAM', bx + bw - 96, by + 58);
  const mm = Math.floor(s.time / 60);
  const ss = Math.floor(s.time % 60);
  ctx.fillStyle = s.time < 15 ? '#ff8a8a' : '#ffffff';
  ctx.font = `900 24px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, bx + bw / 2, by + 36);

  // left HUD: portrait + hint
  glass(ctx, 22, 16, 232, 62, 16, { sheen: t * 0.3 });
  drawAnimePortrait(ctx, HOME_SPECS[3], 56, 47, 40, {});
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('YOU · Red Team', 84, 38);
  ctx.fillStyle = '#a9b8d8';
  ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('WASD move · hold SPACE for a strong shot', 84, 58);

  // right HUD: rival portrait
  glass(ctx, W - 254, 16, 232, 62, 16, { sheen: t * 0.3 });
  drawAnimePortrait(ctx, AWAY_SPECS[3], W - 220, 47, 40, {});
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fb8ff';
  ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Blue Team', W - 190, 38);
  ctx.fillStyle = '#a9b8d8';
  ctx.font = `600 12px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('AI controlled', W - 190, 58);
}

function drawOver(ctx: Ctx, t: number, s: MatchState, px: number, py: number) {
  void t;
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,20,.62)';
  ctx.fillRect(0, 0, W, H);
  const win = s.scoreHome > s.scoreAway;
  const draw = s.scoreHome === s.scoreAway;
  glass(ctx, W / 2 - 330, 150, 660, 460, 28, {
    top: win ? 'rgba(84,62,24,.92)' : draw ? 'rgba(40,52,86,.92)' : 'rgba(84,28,36,.92)',
    fill: 'rgba(12,14,22,.92)', bottom: 'rgba(6,6,10,.96)',
    border: win ? 'rgba(255,210,100,.75)' : draw ? 'rgba(160,190,255,.6)' : 'rgba(255,120,130,.65)',
    glow: win ? 'rgba(255,200,90,.36)' : 'rgba(255,90,110,.22)', shadow: 40,
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  glowText(ctx, win ? '🏆 VICTORY!' : draw ? '🤝 DRAW!' : '💔 YOU LOSE!', W / 2, 232, {
    size: 50, color: win ? '#ffd166' : draw ? '#dfe8ff' : '#ff9aa4', glow: win ? '#ffb020' : draw ? '#7fb8ff' : '#ff4050', blur: 26,
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 54px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${s.scoreHome} - ${s.scoreAway}`, W / 2, 318);
  ctx.fillStyle = '#c9d2ff';
  ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(win ? 'Great shot! Red Team wins the match.' : draw ? 'An even match.' : 'Blue Team was faster this time — get revenge!', W / 2, 356);
  drawButton(ctx, AGAIN_BTN, '🔄  Play again', { hover: inRect(AGAIN_BTN, px, py), size: 21, color: ['#158a4a', '#2fd47a'] });
  drawButton(ctx, MENU_BTN, '🏠  Main menu', { hover: inRect(MENU_BTN, px, py), size: 17, color: ['#3a4160', '#565f86'] });
  ctx.restore();
}
