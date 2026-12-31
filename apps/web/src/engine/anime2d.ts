// Renderer of a 2D character with realistic anime proportions (about 5 heads), thin strokes, soft shading.
// No pixels: everything is curves, drawn in high resolution.
import { Ctx, TAU } from './core';
import type { AnimeCharSpec, AnimeColors, AnimeDrawOpts, WeaponType } from './animeChar';

const INK = '#1a1230';

type Col = Required<AnimeColors>;

function shade(hex: string, f: number): string {
  const s = hex.replace('#', '');
  const v = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const n = parseInt(v, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const q = (val: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? val + (255 - val) * f : val * (1 + f))));
  return `rgb(${q(r)},${q(g)},${q(b)})`;
}

function colors(spec: AnimeCharSpec): Col {
  const c = (spec?.colors || spec?.palette || spec || {}) as AnimeColors;
  return {
    skin: c.skin || '#f6d7b8',
    hair: c.hair || '#2a1f3d',
    hairHi: c.hairHi || '#6a5a8a',
    hairDark: c.hairDark || '#1a1228',
    eye: c.eye || '#3a6aff',
    eye2: c.eye2 || '#1c3a8a',
    outfit: c.outfit || '#4a63e8',
    outfit2: c.outfit2 || '#2b3a8a',
    accent: c.accent || '#ffd166',
    pants: c.pants || '#22283e',
    boots: c.boots || '#14182a',
    metal: c.metal || '#c9d6ff',
  };
}

function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Array<[number, string]>) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function ink(ctx: Ctx, w = 0.7, color = INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

/** Limbs (arms/legs) are oblong, have a bright left block and a dark border. */ 
function limb(
  ctx: Ctx,
  ax: number, ay: number, bx: number, by: number,
  w1: number, w2: number, fill: string, dark: string,
) {
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(ax + nx * w1, ay + ny * w1);
  ctx.quadraticCurveTo((ax + bx) / 2 + nx * w2 * 1.05, (ay + by) / 2 + ny * w2 * 1.05, bx + nx * w2, by + ny * w2);
  ctx.lineTo(bx - nx * w2, by - ny * w2);
  ctx.quadraticCurveTo((ax + bx) / 2 - nx * w2 * 1.05, (ay + by) / 2 - ny * w2 * 1.05, ax - nx * w1, ay - ny * w1);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, ax + nx * w1, ay, ax - nx * w1, ay, [[0, dark], [0.5, fill], [1, shade(fill, -0.28)]]);
  ctx.fill();
  ink(ctx);
  // suggests folds
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(ax - nx * w1 * 0.3, ay - ny * w1 * 0.3);
  ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 1, bx - nx * w2 * 0.2, by - ny * w2 * 0.2);
  ctx.stroke();
}

function hand(ctx: Ctx, x: number, y: number, c: Col, r = 1.9) {
  ctx.fillStyle = lin(ctx, x - r, y - r, x + r, y + r, [[0, shade(c.skin, 0.12)], [1, shade(c.skin, -0.2)]]);
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.95, r * 1.15, 0.2, 0, TAU);
  ctx.fill();
  ink(ctx, 0.55);
}

function boot(ctx: Ctx, x: number, y: number, c: Col, dir: number) {
  ctx.beginPath();
  ctx.moveTo(x - 2.2, y - 12);
  ctx.lineTo(x + 2.1, y - 12);
  ctx.lineTo(x + 2.3, y - 2.2);
  ctx.quadraticCurveTo(x + 4.6 * dir + 1.2, y - 0.6, x + 3.6 * dir, y + 1.2);
  ctx.lineTo(x - 2.6, y + 1.2);
  ctx.quadraticCurveTo(x - 3.1, y - 4, x - 2.2, y - 12);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, x - 2.2, y, x + 2.4, y, [[0, shade(c.boots, 0.34)], [0.55, c.boots], [1, shade(c.boots, -0.3)]]);
  ctx.fill();
  ink(ctx, 0.7);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x + 0.6 * dir, y + 0.6, 3.2, 0.9, 0, 0, TAU);
  ctx.fill();
}

function hairBack(ctx: Ctx, c: Col, style: string) {
  const long = style === 'long' || style === 'hime';
  ctx.save();
  if (long) {
    ctx.fillStyle = lin(ctx, 34, 0, 66, 60, [[0, c.hair], [1, c.hairDark]]);
    ctx.beginPath();
    ctx.moveTo(41, 6);
    ctx.bezierCurveTo(32, 16, 30, 34, 32, 56);
    ctx.quadraticCurveTo(38, 62, 44, 54);
    ctx.lineTo(56, 54);
    ctx.quadraticCurveTo(62, 62, 68, 56);
    ctx.bezierCurveTo(70, 34, 68, 16, 59, 6);
    ctx.quadraticCurveTo(50, 0, 41, 6);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 0.7);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(38 + i * 2, 18);
      ctx.quadraticCurveTo(35 + i * 2, 36, 37 + i * 2, 52);
      ctx.stroke();
    }
  } else if (style === 'twin') {
    for (const s of [-1, 1]) {
      ctx.fillStyle = lin(ctx, 50 + s * 8, 2, 50 + s * 20, 42, [[0, c.hair], [1, c.hairDark]]);
      ctx.beginPath();
      ctx.moveTo(50 + s * 8, 4);
      ctx.bezierCurveTo(50 + s * 20, 6, 50 + s * 22, 30, 50 + s * 15, 42);
      ctx.quadraticCurveTo(50 + s * 10, 40, 50 + s * 11, 22);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.65);
    }
  } else if (style === 'pony') {
    ctx.fillStyle = lin(ctx, 58, 4, 66, 40, [[0, c.hair], [1, c.hairDark]]);
    ctx.beginPath();
    ctx.moveTo(58, 4);
    ctx.bezierCurveTo(70, 8, 69, 30, 62, 42);
    ctx.quadraticCurveTo(57, 34, 57, 16);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 0.65);
  } else if (style === 'bun') {
    ctx.fillStyle = c.hairDark;
    ctx.beginPath();
    ctx.arc(50, 2.4, 6.2, 0, TAU);
    ctx.fill();
    ink(ctx, 0.65);
  } else if (style === 'bob') {
    ctx.fillStyle = lin(ctx, 38, 4, 62, 26, [[0, c.hair], [1, c.hairDark]]);
    ctx.beginPath();
    ctx.moveTo(41, 6);
    ctx.bezierCurveTo(38, 16, 39, 24, 44, 25);
    ctx.lineTo(56, 25);
    ctx.bezierCurveTo(61, 24, 62, 16, 59, 6);
    ctx.quadraticCurveTo(50, 0, 41, 6);
    ctx.fill();
    ink(ctx, 0.7);
  }
  ctx.restore();
}

function hairFront(ctx: Ctx, c: Col, style: string) {
  // hair cap
  ctx.beginPath();
  ctx.moveTo(41.4, 9.4);
  ctx.bezierCurveTo(40.6, 1.6, 46, -1.4, 50, -1.4);
  ctx.bezierCurveTo(54, -1.4, 59.4, 1.6, 58.6, 9.4);
  ctx.lineTo(57, 8);
  ctx.lineTo(55.6, 9.4);
  ctx.quadraticCurveTo(50, 4.4, 44.4, 9.4);
  ctx.lineTo(43, 8);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, 41, 0, 59, 12, [[0, shade(c.hair, 0.1)], [0.6, c.hair], [1, c.hairDark]]);
  ctx.fill();
  ink(ctx, 0.75);

  // styled hair
  ctx.fillStyle = c.hair;
  const spike = (pts: number[][]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 0.7);
  };
  if (style === 'spiky' || style === 'swept') {
    spike([[42, 2.2], [45.5, -2.6], [47.4, 3.4], [50.2, -3.4], [52.6, 3.2], [55.4, -2.2], [58, 2.6], [55, 9.4], [45, 9.4]]);
  } else if (style === 'hime') {
    spike([[41.8, 2], [58.2, 2], [58, 7.4], [42, 7.4]]);
  } else if (style === 'swept') {
    spike([[41.6, 3], [53, -1.4], [58.4, 7.6], [49, 8.6], [43.4, 7]]);
  } else if (style === 'twin') {
    spike([[41.8, 2.6], [46, -1.6], [48, 5.4], [51, -1.6], [54, 5.4], [57, -1.4], [58.2, 2.8], [56, 9.2], [44, 9.2]]);
  } else {
    spike([[41.8, 2.4], [45.6, 0.6], [44.6, 8.8], [47.8, 2.2], [50, 9.4], [52.4, 2.2], [55.6, 8.8], [54.4, 0.6], [58.2, 2.4], [57.4, 9.4], [42.6, 9.4]]);
  }

  // curl both sides
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(50 + s * 8.4, 4.6);
    ctx.bezierCurveTo(50 + s * 11.2, 9, 50 + s * 10.6, 16, 50 + s * 8.8, 21);
    ctx.quadraticCurveTo(50 + s * 7.4, 15, 50 + s * 7.6, 8);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 50 + s * 7, 4, 50 + s * 11, 20, [[0, c.hair], [1, c.hairDark]]);
    ctx.fill();
    ink(ctx, 0.65);
  }

  // bright fiber
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 0.55;
  for (let i = 0; i < 5; i++) {
    const x = 43.6 + i * 3.2;
    ctx.beginPath();
    ctx.moveTo(x, 1.6);
    ctx.quadraticCurveTo(x + 1.4, 4.6, x + 0.6, 7.4);
    ctx.stroke();
  }
  // anime style shadow streaks
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(44.4, 2.4);
  ctx.quadraticCurveTo(49, 0.4, 55.4, 2.6);
  ctx.stroke();
}

function face(ctx: Ctx, c: Col, pose: string, blink: number) {
  const ex = 46.1, ex2 = 53.9, ey = 14.2;
  // tai
  for (const s of [-1, 1]) {
    ctx.fillStyle = shade(c.skin, -0.06);
    ctx.beginPath();
    ctx.ellipse(50 + s * 8.9, ey + 1.2, 1.5, 2.4, 0, 0, TAU);
    ctx.fill();
    ink(ctx, 0.5);
  }

  // eyebrow
  ctx.strokeStyle = c.hairDark;
  ctx.lineWidth = 0.85;
  const tilt = pose === 'attack' ? -0.6 : pose === 'hurt' ? 0.7 : 0.15;
  for (const s of [-1, 1]) {
    const bx = 50 + s * 3.9;
    ctx.beginPath();
    ctx.moveTo(bx - s * 2.3, ey - 4.6 + (s > 0 ? tilt : -tilt) * 0.6);
    ctx.quadraticCurveTo(bx, ey - 5.4, bx + s * 2.2, ey - 4.8);
    ctx.stroke();
  }

  for (const cx of [ex, ex2]) {
    const dir = cx < 50 ? -1 : 1;
    ctx.save();
    // white irises
    ctx.beginPath();
    ctx.moveTo(cx - 3.2, ey);
    ctx.quadraticCurveTo(cx - 1.5, ey - 3.7, cx + 1.3, ey - 3.5);
    ctx.quadraticCurveTo(cx + 3.3, ey - 3.1, cx + 3.2, ey - 0.4);
    ctx.quadraticCurveTo(cx + 2.7, ey + 3.1, cx - 0.4, ey + 3.3);
    ctx.quadraticCurveTo(cx - 2.9, ey + 2.9, cx - 3.2, ey);
    ctx.closePath();
    ctx.fillStyle = '#fdfdfd';
    ctx.fill();
    // iris
    const ig = ctx.createLinearGradient(cx, ey - 2.6, cx, ey + 2.8);
    ig.addColorStop(0, shade(c.eye2, -0.25));
    ig.addColorStop(0.45, c.eye);
    ig.addColorStop(1, shade(c.eye, 0.35));
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.ellipse(cx + dir * 0.25, ey + 0.2, 2.4, 3.1, 0, 0, TAU);
    ctx.fill();
    // pupils
    ctx.fillStyle = '#120c22';
    ctx.beginPath();
    ctx.ellipse(cx + dir * 0.25, ey + 0.35, 1.05, 1.7, 0, 0, TAU);
    ctx.fill();
    // bright spot
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.ellipse(cx - 0.9, ey - 1.5, 0.75, 0.95, -0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(cx + 1.1, ey + 1.6, 0.42, 0, TAU);
    ctx.fill();
    // dark upper eyelid
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(cx - 3.2, ey - 0.2);
    ctx.quadraticCurveTo(cx - 1.3, ey - 3.8, cx + 1.5, ey - 3.6);
    ctx.quadraticCurveTo(cx + 3.4, ey - 3.3, cx + 3.4, ey - 0.6);
    ctx.stroke();
    // eyelashes
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 2.7, ey - 2.6);
    ctx.lineTo(cx + dir * 4.2, ey - 3.8);
    ctx.stroke();
    // thin lower eyelid
    ctx.strokeStyle = 'rgba(30,16,44,0.45)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(cx - 2.2, ey + 2.5);
    ctx.quadraticCurveTo(cx, ey + 3.2, cx + 2.2, ey + 2.4);
    ctx.stroke();
    // eyelids close when blinking
    if (blink > 0) {
      ctx.fillStyle = shade(c.skin, 0.02);
      ctx.beginPath();
      ctx.ellipse(cx, ey + 0.2, 3.4, 3.6 * blink, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 2.6, ey + 0.4);
      ctx.quadraticCurveTo(cx, ey + 1.8, cx + 2.6, ey + 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // nose
  ctx.strokeStyle = shade(c.skin, -0.35);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(50.9, ey + 3.4);
  ctx.quadraticCurveTo(51.7, ey + 4.6, 50.7, ey + 4.9);
  ctx.stroke();
  // mouth
  ctx.strokeStyle = '#8a4a5a';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  if (pose === 'attack' || pose === 'run') {
    ctx.moveTo(48.4, ey + 6.4);
    ctx.quadraticCurveTo(50, ey + 7.6, 51.6, ey + 6.4);
  } else if (pose === 'hurt') {
    ctx.moveTo(48.6, ey + 6.8);
    ctx.quadraticCurveTo(50, ey + 5.8, 51.4, ey + 6.8);
  } else {
    ctx.moveTo(48.8, ey + 6.4);
    ctx.quadraticCurveTo(50, ey + 7.1, 51.2, ey + 6.4);
  }
  ctx.stroke();
  // pink cheeks
  ctx.fillStyle = 'rgba(255,140,150,0.22)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(50 + s * 6.4, ey + 4.2, 1.7, 1, 0, 0, TAU);
    ctx.fill();
  }
}

function accessory(ctx: Ctx, c: Col, style: string, t: number) {
  switch (style) {
    case 'headband':
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(41.4, 5.4);
      ctx.quadraticCurveTo(50, 2.8, 58.6, 5.4);
      ctx.lineTo(58.4, 7.6);
      ctx.quadraticCurveTo(50, 5.2, 41.6, 7.6);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.6);
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(58, 6.4);
      ctx.quadraticCurveTo(64, 8, 62.4, 13 + Math.sin(t * 3) * 0.6);
      ctx.stroke();
      break;
    case 'glasses':
      ctx.strokeStyle = '#26304a';
      ctx.lineWidth = 0.7;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(50 + s * 3.9, 13, 3.4, 2.8, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(47.6, 12.6);
      ctx.lineTo(52.4, 12.6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(170,225,255,0.2)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(50 + s * 3.9, 12.6, 3.2, 2.5, 0, 0, TAU);
        ctx.fill();
      }
      break;
    case 'catears':
      for (const s of [-1, 1]) {
        ctx.fillStyle = c.hair;
        ctx.beginPath();
        ctx.moveTo(50 + s * 4.4, 2.2);
        ctx.lineTo(50 + s * 6.4, -4.6);
        ctx.lineTo(50 + s * 8.2, 2.6);
        ctx.closePath();
        ctx.fill();
        ink(ctx, 0.6);
        ctx.fillStyle = '#ff9ab8';
        ctx.beginPath();
        ctx.moveTo(50 + s * 5.4, 1.6);
        ctx.lineTo(50 + s * 6.4, -2.6);
        ctx.lineTo(50 + s * 7.2, 2);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'horns':
      for (const s of [-1, 1]) {
        ctx.fillStyle = c.accent;
        ctx.beginPath();
        ctx.moveTo(50 + s * 5.4, 2.4);
        ctx.quadraticCurveTo(50 + s * 10.4, -1.6, 50 + s * 8.6, -7);
        ctx.quadraticCurveTo(50 + s * 7, -1.4, 50 + s * 3.6, 1.6);
        ctx.closePath();
        ctx.fill();
        ink(ctx, 0.55);
      }
      break;
    case 'halo':
      ctx.strokeStyle = 'rgba(255,228,130,0.95)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(50, -3.6, 6.6, 1.8, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,170,0.3)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    case 'mask':
      ctx.fillStyle = 'rgba(22,24,40,0.94)';
      ctx.beginPath();
      ctx.moveTo(43, 15.4);
      ctx.quadraticCurveTo(50, 21.4, 57, 15.4);
      ctx.lineTo(56, 19.4);
      ctx.quadraticCurveTo(50, 23, 44, 19.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(44.6, 17);
      ctx.lineTo(55.4, 17);
      ctx.stroke();
      break;
    case 'headphones':
      ctx.strokeStyle = c.metal;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(50, 6.4, 9.2, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.fillStyle = shade(c.outfit, 0.2);
        ctx.beginPath();
        ctx.ellipse(50 + s * 9, 10.6, 1.9, 2.9, 0, 0, TAU);
        ctx.fill();
        ink(ctx, 0.55);
        ctx.fillStyle = c.accent;
        ctx.beginPath();
        ctx.ellipse(50 + s * 9, 10.6, 0.8, 1.5, 0, 0, TAU);
        ctx.fill();
      }
      break;
    case 'scarf':
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(44, 22);
      ctx.quadraticCurveTo(50, 25, 56, 22);
      ctx.lineTo(56.6, 25.6);
      ctx.quadraticCurveTo(50, 28, 43.4, 25.6);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.55);
      ctx.beginPath();
      ctx.moveTo(53, 26.6);
      ctx.lineTo(57.6, 33);
      ctx.lineTo(54.4, 34);
      ctx.lineTo(50.6, 27.4);
      ctx.closePath();
      ctx.fill();
      break;
    case 'crown':
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.moveTo(43.6, 1.2);
      ctx.lineTo(45.4, -2.8);
      ctx.lineTo(47.4, 0.4);
      ctx.lineTo(50, -3.4);
      ctx.lineTo(52.6, 0.4);
      ctx.lineTo(54.6, -2.8);
      ctx.lineTo(56.4, 1.2);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.55);
      break;
    case 'hairpin':
      ctx.fillStyle = c.accent;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.ellipse(56.6 + Math.cos(a) * 1.9, 5.4 + Math.sin(a) * 1.9, 1.9, 0.8, a, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath();
      ctx.arc(56.6, 5.4, 0.8, 0, TAU);
      ctx.fill();
      break;
    default:
      break;
  }
}

function torso(ctx: Ctx, c: Col, style: string, lean: number) {
  ctx.save();
  ctx.translate(50, 46);
  ctx.rotate(lean);
  ctx.translate(-50, -46);

  // hips/pants
  ctx.fillStyle = lin(ctx, 40, 44, 60, 56, [[0, shade(c.pants, 0.2)], [1, shade(c.pants, -0.2)]]);
  ctx.beginPath();
  ctx.moveTo(41, 43);
  ctx.quadraticCurveTo(50, 47, 59, 43);
  ctx.lineTo(60.4, 52);
  ctx.quadraticCurveTo(50, 56, 39.6, 52);
  ctx.closePath();
  ctx.fill();
  ink(ctx);

  // upper body
  const g = lin(ctx, 37, 26, 63, 48, [[0, shade(c.outfit, 0.16)], [0.55, c.outfit], [1, shade(c.outfit, -0.26)]]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(36.2, 27.6);
  ctx.quadraticCurveTo(43.4, 24.6, 50, 24.6);
  ctx.quadraticCurveTo(56.6, 24.6, 63.8, 27.6);
  ctx.quadraticCurveTo(65.4, 36, 61.4, 44.8);
  ctx.quadraticCurveTo(50, 47.4, 38.6, 44.8);
  ctx.quadraticCurveTo(34.6, 36, 36.2, 27.6);
  ctx.closePath();
  ctx.fill();
  ink(ctx);

  // shirt shoulder
  for (const s of [-1, 1]) {
    ctx.fillStyle = lin(ctx, 50 + s * 12, 26, 50 + s * 18, 33, [[0, shade(c.outfit, 0.18)], [1, shade(c.outfit, -0.2)]]);
    ctx.beginPath();
    ctx.ellipse(50 + s * 12.8, 29, 4.2, 3.2, s * 0.25, 0, TAU);
    ctx.fill();
    ink(ctx, 0.5);
  }

  // ball on the right
  ctx.fillStyle = 'rgba(20,10,40,0.16)';
  ctx.beginPath();
  ctx.moveTo(55, 26);
  ctx.quadraticCurveTo(62, 29, 62.4, 34);
  ctx.quadraticCurveTo(63, 40, 60.4, 44.4);
  ctx.quadraticCurveTo(56, 39, 56, 30);
  ctx.closePath();
  ctx.fill();

  // collar
  ctx.fillStyle = shade(c.outfit, 0.2);
  ctx.beginPath();
  ctx.moveTo(44, 26);
  ctx.lineTo(50, 31);
  ctx.lineTo(56, 26);
  ctx.lineTo(56, 24.4);
  ctx.lineTo(50, 29);
  ctx.lineTo(44, 24.4);
  ctx.closePath();
  ctx.fill();
  ink(ctx, 0.55);

  // Fabric folds + pull line
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 0.5;
  for (const sx of [43, 47, 53, 57]) {
    ctx.beginPath();
    ctx.moveTo(sx, 33);
    ctx.quadraticCurveTo(sx + 1, 39, sx, 44);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(40.6, 30);
  ctx.quadraticCurveTo(39.8, 37, 41, 44);
  ctx.stroke();

  // belt
  ctx.fillStyle = c.metal;
  ctx.beginPath();
  ctx.moveTo(39.8, 43.6);
  ctx.quadraticCurveTo(50, 46, 60.2, 43.6);
  ctx.lineTo(60.6, 46.4);
  ctx.quadraticCurveTo(50, 49, 39.4, 46.4);
  ctx.closePath();
  ctx.fill();
  ink(ctx, 0.55);
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.rect(47.8, 44.4, 4.4, 2.4);
  ctx.fill();
  ink(ctx, 0.4);

  // bottom outfit
  if (style === 'dress' || style === 'pleated') {
    const long = style === 'dress';
    ctx.fillStyle = lin(ctx, 34, 46, 66, 68, [[0, shade(c.outfit2, 0.25)], [1, shade(c.outfit2, -0.2)]]);
    ctx.beginPath();
    ctx.moveTo(41, 46);
    ctx.quadraticCurveTo(50, 49, 59, 46);
    ctx.lineTo(66, long ? 70 : 62);
    ctx.quadraticCurveTo(50, 74, 34, long ? 70 : 62);
    ctx.closePath();
    ctx.fill();
    ink(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 4; i++) {
      const xx = 40 + i * 6;
      ctx.beginPath();
      ctx.moveTo(xx, 50);
      ctx.lineTo(xx - 1.5, long ? 69 : 61);
      ctx.stroke();
    }
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.rect(35.6, long ? 66 : 58, 28.8, 1.6);
    ctx.fill();
  } else if (style === 'coat') {
    // Long skirt on both sides
    for (const s of [-1, 1]) {
      ctx.fillStyle = lin(ctx, 40, 44, 50 + s * 20, 72, [[0, shade(c.outfit2, 0.1)], [1, shade(c.outfit2, -0.25)]]);
      ctx.beginPath();
      ctx.moveTo(50 + s * 4, 44);
      ctx.lineTo(50 + s * 12, 72);
      ctx.quadraticCurveTo(50 + s * 6, 74, 50 + s * 2, 68);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.6);
    }
  } else if (style === 'robe' || style === 'kimono') {
    ctx.fillStyle = lin(ctx, 38, 46, 62, 70, [[0, c.outfit2], [1, shade(c.outfit2, -0.3)]]);
    ctx.beginPath();
    ctx.moveTo(41, 44);
    ctx.lineTo(58, 44);
    ctx.quadraticCurveTo(63, 60, 60, 72);
    ctx.quadraticCurveTo(50, 76, 40, 72);
    ctx.quadraticCurveTo(37, 60, 41, 44);
    ctx.fill();
    ink(ctx);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(45, 45);
    ctx.quadraticCurveTo(50, 56, 56, 62);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.rect(38, 47.4, 24, 2.6);
    ctx.fill();
  } else if (style === 'armor') {
    // chest armor
    ctx.fillStyle = lin(ctx, 38, 28, 62, 44, [[0, shade(c.metal, 0.3)], [0.6, c.metal], [1, shade(c.metal, -0.4)]]);
    ctx.beginPath();
    ctx.moveTo(39, 29);
    ctx.quadraticCurveTo(50, 27, 61, 29);
    ctx.quadraticCurveTo(62, 38, 58, 43);
    ctx.quadraticCurveTo(50, 45.6, 42, 43);
    ctx.quadraticCurveTo(38, 38, 39, 29);
    ctx.fill();
    ink(ctx);
    ctx.strokeStyle = shade(c.metal, -0.45);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(50, 28);
    ctx.lineTo(50, 44);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(50, 36, 1.6, 0, TAU);
    ctx.fill();
    ink(ctx, 0.4);
  } else if (style === 'hoodie') {
    // hood behind the neck
    ctx.fillStyle = shade(c.outfit, -0.22);
    ctx.beginPath();
    ctx.moveTo(42, 25.6);
    ctx.quadraticCurveTo(50, 32, 58, 25.6);
    ctx.quadraticCurveTo(56, 22.4, 50, 22);
    ctx.quadraticCurveTo(44, 22.4, 42, 25.6);
    ctx.fill();
    ink(ctx, 0.55);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 0.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50 + s * 1.8, 28);
      ctx.lineTo(50 + s * 2.4, 34);
      ctx.stroke();
    }
  } else if (style === 'suit') {
    // lapel + tie
    ctx.fillStyle = shade(c.outfit, -0.3);
    ctx.beginPath();
    ctx.moveTo(44, 26);
    ctx.lineTo(50, 33);
    ctx.lineTo(56, 26);
    ctx.lineTo(56, 30);
    ctx.lineTo(50, 36);
    ctx.lineTo(44, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(49, 30);
    ctx.lineTo(51, 30);
    ctx.lineTo(51.6, 40);
    ctx.lineTo(50, 42);
    ctx.lineTo(48.4, 40);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 0.4);
  }
  ctx.restore();
}

function leg(ctx: Ctx, c: Col, hx: number, hy: number, hipA: number, kneeA: number, pose: string) {
  const thighLen = 20, calfLen = 19;
  const kx = hx + Math.sin(hipA) * thighLen;
  const ky = hy + Math.cos(hipA) * thighLen;
  const ax = kx + Math.sin(kneeA) * calfLen;
  const ay = ky + Math.cos(kneeA) * calfLen;
  limb(ctx, hx, hy, kx, ky, 5.2, 4.1, c.pants, shade(c.pants, 0.1));
  limb(ctx, kx, ky, ax, ay, 3.9, 2.7, c.pants, c.pants);
  boot(ctx, ax, ay, c, Math.sign(ax - hx) || 1);
  if (pose === 'run') {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(hx - 1.4, hy + 3);
    ctx.quadraticCurveTo(kx - 2, ky, kx - 1, ky + 4);
    ctx.stroke();
  }
  return [ax, ay] as const;
}

function arm(ctx: Ctx, c: Col, sx: number, sy: number, a1: number, a2: number, back = false) {
  const upper = 15, fore = 14;
  const ex = sx + Math.sin(a1) * upper;
  const ey = sy + Math.cos(a1) * upper;
  const wx = ex + Math.sin(a2) * fore;
  const wy = ey + Math.cos(a2) * fore;
  limb(ctx, sx, sy, ex, ey, 4.2, 3.3, back ? shade(c.outfit, -0.2) : c.outfit, c.outfit);
  limb(ctx, ex, ey, wx, wy, 3.2, 2.4, back ? shade(c.outfit, -0.24) : c.outfit, shade(c.outfit, -0.1));
  hand(ctx, wx, wy, c, 2);
  return [wx, wy, a2] as const;
}

function weapon(ctx: Ctx, c: Col, kind: WeaponType, x: number, y: number, ang: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-ang);
  switch (kind) {
    case 'katana': {
      const g = lin(ctx, -1, 0, 1, 0, [[0, '#ffffff'], [0.5, '#dfe9ff'], [1, '#8ea3c4']]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-1.2, 0);
      ctx.quadraticCurveTo(-2.1, -18, -0.6, -34);
      ctx.lineTo(1.5, -32);
      ctx.quadraticCurveTo(1.5, -16, 1.2, 0);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.5);
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.ellipse(0, 0.6, 3.4, 0.9, 0, 0, TAU);
      ctx.fill();
      ink(ctx, 0.4);
      ctx.fillStyle = '#3a2a4a';
      ctx.beginPath();
      ctx.rect(-1.1, 1.4, 2.2, 6.4);
      ctx.fill();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 0.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-1.1, 2.6 + i * 1.7);
        ctx.lineTo(1.1, 3.2 + i * 1.7);
        ctx.stroke();
      }
      break;
    }
    case 'greatsword': {
      const g = lin(ctx, -2.4, 0, 2.4, 0, [[0, '#ffffff'], [0.5, '#dbe6fa'], [1, '#8d9fbd']]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-2.4, 0);
      ctx.lineTo(-2.8, -26);
      ctx.lineTo(0, -32);
      ctx.lineTo(2.8, -26);
      ctx.lineTo(2.4, 0);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.55);
      ctx.fillStyle = c.accent;
      ctx.fillRect(-4.4, 0.4, 8.8, 1.6);
      ctx.fillStyle = '#4a3424';
      ctx.fillRect(-1.2, 2, 2.4, 7);
      break;
    }
    case 'spear': {
      ctx.fillStyle = '#6a4c32';
      ctx.fillRect(-0.8, -34, 1.6, 52);
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(2.4, -31);
      ctx.lineTo(-2.4, -31);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.4);
      ctx.fillStyle = c.accent;
      ctx.fillRect(-1.6, -31.6, 3.2, 1.2);
      break;
    }
    case 'staff': {
      ctx.fillStyle = '#6a4c32';
      ctx.fillRect(-0.9, -34, 1.8, 46);
      const og = ctx.createRadialGradient(-0.6, -36, 0.4, 0, -35, 4.8);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.5, c.accent);
      og.addColorStop(1, shade(c.accent, -0.3));
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(0, -35, 4.4, 0, TAU);
      ctx.fill();
      ink(ctx, 0.5);
      break;
    }
    case 'bow': {
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(4, 0, 12, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(7.6, -11.4);
      ctx.lineTo(7.6, 11.4);
      ctx.stroke();
      break;
    }
    case 'rifle':
    case 'sniper': {
      const long = kind === 'sniper';
      ctx.fillStyle = '#2b3145';
      ctx.beginPath();
      ctx.roundRect(-2, -1.4, long ? 26 : 19, 3.2, 1);
      ctx.fill();
      ink(ctx, 0.4);
      ctx.fillStyle = c.metal;
      ctx.fillRect(2, -3.2, 6, 1.6);
      ctx.fillStyle = '#1e2333';
      ctx.beginPath();
      ctx.rect(0, 1.2, 3.4, 4);
      ctx.fill();
      break;
    }
    case 'dual_pistol': {
      for (const dy of [-2.6, 2.6]) {
        ctx.fillStyle = '#2b3145';
        ctx.beginPath();
        ctx.roundRect(-1, dy - 1.2, 9, 2.6, 1);
        ctx.fill();
        ctx.fillStyle = c.metal;
        ctx.fillRect(1, dy + 1.2, 2.2, 3);
      }
      break;
    }
    case 'shield': {
      ctx.fillStyle = lin(ctx, -8, 0, 8, 0, [[0, shade(c.metal, 0.3)], [0.6, c.metal], [1, shade(c.metal, -0.4)]]);
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(9, -8);
      ctx.lineTo(8, 6);
      ctx.lineTo(0, 14);
      ctx.lineTo(-8, 6);
      ctx.lineTo(-9, -8);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 0.6);
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(5, -5);
      ctx.lineTo(4, 4);
      ctx.lineTo(0, 9);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-5, -5);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

export interface Anime2DOpts extends AnimeDrawOpts {
  blink?: number;
}

/** Draw a 2D character with anime scale, feet placed at feetY, horizontal center at x. */ 
export function drawAnime2D(ctx: Ctx, spec: AnimeCharSpec, x: number, feetY: number, size: number, opts: Anime2DOpts = {}) {
  const c = colors(spec);
  const pose = opts.pose || 'idle';
  const t = opts.t || 0;
  const s = size / 100;
  const faceLeft = opts.facing === 'left';

  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(s, s);
  if (faceLeft) ctx.scale(-1, 1);
  ctx.translate(-50, -100);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const breathe = Math.sin(t * 2) * 0.7;
  const lean = pose === 'run' ? 0.12 : pose === 'attack' ? 0.1 : pose === 'hurt' ? -0.12 : pose === 'dash' ? 0.24 : 0;
  const phase = pose === 'run' ? t * 9 : 0;

  if (pose === 'down') {
    ctx.translate(50, 96);
    ctx.rotate(-1.35);
    ctx.translate(-50, -92);
  }

  // foot ball
  ctx.save();
  ctx.globalAlpha = 0.34;
  const sg = ctx.createRadialGradient(50, 98, 2, 50, 98, 26);
  sg.addColorStop(0, 'rgba(0,0,0,0.55)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(52, 98, 24, 4.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  const style = (spec.hairStyle || 'bangs') as string;
  const outfit = (spec.outfitStyle || 'jacket') as string;
  const acc = (spec.accessory || 'none') as string;

  hairBack(ctx, c, style);

  // foot
  const hipY = 50 + breathe * 0.2 - lean * 8;
  const hipA_L = pose === 'run' ? Math.sin(phase) * 0.55 : pose === 'attack' ? 0.32 : 0.06;
  const hipA_R = pose === 'run' ? -Math.sin(phase) * 0.55 : pose === 'attack' ? -0.28 : -0.06;
  const kneeL = hipA_L - (pose === 'run' ? Math.max(0, Math.sin(phase)) * 0.5 : 0.03);
  const kneeR = hipA_R + (pose === 'run' ? Math.max(0, -Math.sin(phase)) * 0.5 : 0.03);
  leg(ctx, c, 46, hipY, hipA_L, kneeL, pose);
  leg(ctx, c, 54, hipY, hipA_R, kneeR, pose);

  // tay sau
  const shoulderY = 29 + breathe * 0.2;
  const backArmA = pose === 'run' ? Math.sin(phase) * 0.7 : pose === 'attack' ? 0.6 : 0.12;
  arm(ctx, c, 38, shoulderY, backArmA, backArmA + 0.35, true);

  torso(ctx, c, outfit, lean);

  // neck
  ctx.fillStyle = lin(ctx, 46, 20, 54, 27, [[0, shade(c.skin, 0.05)], [1, shade(c.skin, -0.25)]]);
  ctx.beginPath();
  ctx.moveTo(46.6, 20);
  ctx.lineTo(53.4, 20);
  ctx.lineTo(53, 27.4);
  ctx.quadraticCurveTo(50, 28.4, 47, 27.4);
  ctx.closePath();
  ctx.fill();
  ink(ctx, 0.55);
  ctx.fillStyle = 'rgba(60,26,42,0.22)';
  ctx.beginPath();
  ctx.ellipse(50, 21.4, 4.2, 1.4, 0, 0, TAU);
  ctx.fill();

  // head
  const headShift = lean * 3;
  ctx.save();
  ctx.translate(headShift, 0);
  ctx.beginPath();
  ctx.moveTo(50, 0.8);
  ctx.bezierCurveTo(57.6, 0.8, 59.2, 7.4, 58.8, 11.6);
  ctx.bezierCurveTo(58.4, 17, 54.6, 21.4, 50, 23.6);
  ctx.bezierCurveTo(45.4, 21.4, 41.6, 17, 41.2, 11.6);
  ctx.bezierCurveTo(40.8, 7.4, 42.4, 0.8, 50, 0.8);
  ctx.closePath();
  const fg = ctx.createRadialGradient(45, 6, 3, 50, 13, 14);
  fg.addColorStop(0, shade(c.skin, 0.16));
  fg.addColorStop(0.7, c.skin);
  fg.addColorStop(1, shade(c.skin, -0.2));
  ctx.fillStyle = fg;
  ctx.fill();
  ink(ctx, 0.75);

  // shadow on the right side of the face
  ctx.fillStyle = 'rgba(80,40,60,0.16)';
  ctx.beginPath();
  ctx.moveTo(55, 4);
  ctx.quadraticCurveTo(59.4, 8, 58.8, 12.4);
  ctx.quadraticCurveTo(58, 18, 52, 22.4);
  ctx.quadraticCurveTo(56.4, 16, 55, 4);
  ctx.closePath();
  ctx.fill();

  face(ctx, c, pose, opts.blink ?? 0);
  hairFront(ctx, c, style);
  accessory(ctx, c, acc, t);
  ctx.restore();

  // front hand (arm-holding hand)
  const frontA = pose === 'run' ? -Math.sin(phase) * 0.75 - 0.2 : pose === 'attack' ? -1.15 : 0.16;
  const frontB = pose === 'attack' ? -0.55 : frontA + 0.4;
  const [wx, wy, wa] = arm(ctx, c, 62, shoulderY, frontA, frontB, false);
  if (spec.weapon && spec.weapon !== 'none') weapon(ctx, c, spec.weapon, wx, wy, wa);

  // rim light
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(41, 26);
  ctx.quadraticCurveTo(38, 34, 39.4, 44);
  ctx.moveTo(42.2, 22.4);
  ctx.quadraticCurveTo(41, 10, 43.4, 3);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export const drawAnimeCharacter2D = drawAnime2D;
