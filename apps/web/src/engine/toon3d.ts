// 2.5D rendering layer for anime characters: directional shadows, floor reflections,
// Backlit halos and perspective floors. Common to all games.
import { AnimeCharSpec, AnimeDrawOpts, drawAnimeChar } from './animeChar';
import { Ctx, TAU } from './core';

export interface Shadow3DOpts {
  /** Light direction: left (default) or right. */ 
  light?: 'left' | 'right';
  /** Shadow density, 0..1. */ 
  strength?: number;
  /** Glossy color. */ 
  color?: string;
}

/** Perspective floor: dark background, converging mesh, and halo behind the character. */ 
export function drawGround3D(ctx: Ctx, w: number, h: number, tint = '#5a7cff') {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, 'rgba(10,13,32,0)');
  sky.addColorStop(0.62, `${tint}14`);
  sky.addColorStop(1, 'rgba(4,6,16,0.6)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const horizon = h * 0.72;
  const glow = ctx.createRadialGradient(w / 2, horizon, 6, w / 2, horizon, w * 0.7);
  glow.addColorStop(0, `${tint}30`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = `${tint}22`;
  ctx.lineWidth = 1;
  const rows = 7;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = horizon + (h - horizon) * t * t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * (w * 0.055), horizon);
    ctx.lineTo(w / 2 + i * (w * 0.26), h);
    ctx.stroke();
  }
  ctx.restore();
}

/** Soft shadows fall under the feet, tilting in the direction of the light. */ 
export function drawShadow3D(ctx: Ctx, x: number, feetY: number, size: number, opts: Shadow3DOpts = {}) {
  const dir = opts.light === 'right' ? -1 : 1;
  const rx = size * 0.36;
  const ry = Math.max(3, size * 0.09);
  const cx = x + dir * size * 0.07;
  const cy = feetY + ry * 0.3;
  ctx.save();
  ctx.globalAlpha = opts.strength ?? 0.5;
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
  g.addColorStop(0, opts.color ?? 'rgba(0,0,0,0.75)');
  g.addColorStop(0.5, opts.color ?? 'rgba(0,0,0,0.38)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, dir * 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Anime characters have 2.5D shadows and slight reflections on the floor. */ 
export function drawChar3D(
  ctx: Ctx,
  spec: AnimeCharSpec,
  x: number,
  feetY: number,
  size: number,
  opts: AnimeDrawOpts & Shadow3DOpts = {},
) {
  const strength = opts.strength ?? 0.5;
  drawShadow3D(ctx, x, feetY, size, { light: opts.light, strength, color: opts.color });

  // floor reflection: vertical flip, fade
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.translate(x, feetY);
  ctx.scale(1, -0.34);
  ctx.translate(-x, -feetY);
  ctx.filter = 'blur(1.5px)';
  drawAnimeChar(ctx, spec, x, feetY, size, { ...opts, cache: false });
  ctx.restore();

  // Inverted halo behind the character
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, feetY - size * 0.5, size * 0.05, x, feetY - size * 0.5, size * 0.62);
  halo.addColorStop(0, `${spec.colors?.accent ?? '#7d8cff'}22`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - size, feetY - size * 1.3, size * 2, size * 1.4);
  ctx.restore();

  drawAnimeChar(ctx, spec, x, feetY, size, opts);
}

/** Darken the four corners of the frame, increasing the sense of depth. */ 
export function drawVignette(ctx: Ctx, w: number, h: number, alpha = 0.45) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
