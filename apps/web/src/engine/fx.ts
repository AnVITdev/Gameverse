// Shared visual effects: AI scene backgrounds, glass panels, vignette, grain, bokeh, light sheen.
import { Ctx, TAU, rr } from './core';

const imgCache = new Map<string, HTMLImageElement>();

export function sceneImg(src: string): HTMLImageElement {
  let im = imgCache.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    imgCache.set(src, im);
  }
  return im;
}

export const imgReady = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;

export function drawCover(ctx: Ctx, im: HTMLImageElement, w: number, h: number, zoom = 1, dx = 0, dy = 0) {
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight) * zoom;
  const sw = im.naturalWidth * s;
  const sh = im.naturalHeight * s;
  ctx.drawImage(im, (w - sw) / 2 + dx, (h - sh) / 2 + dy, sw, sh);
}

// Paints the AI scene behind the game: slow camera drift, dark scrim, soft light bloom.
export function drawScene(
  ctx: Ctx,
  im: HTMLImageElement,
  w: number,
  h: number,
  t: number,
  o: { dim?: number; drift?: number; blur?: number; tint?: string; zoom?: number } = {},
) {
  ctx.save();
  if (o.blur) ctx.filter = `blur(${o.blur}px)`;
  if (imgReady(im)) {
    const z = (o.zoom ?? 1.1) + 0.025 * Math.sin(t * 0.13);
    drawCover(ctx, im, w, h, z, Math.sin(t * 0.06) * (o.drift ?? 12), Math.cos(t * 0.045) * (o.drift ?? 12) * 0.45);
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#101632');
    g.addColorStop(1, '#05060d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  const dim = o.dim ?? 0.45;
  ctx.fillStyle = `rgba(5,7,18,${dim})`;
  ctx.fillRect(0, 0, w, h);
  if (o.tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = o.tint;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

// ---------- cached gradients / tiles ----------
const gradCache = new WeakMap<Ctx, Map<string, CanvasGradient>>();
function cachedGrad(ctx: Ctx, key: string, make: () => CanvasGradient): CanvasGradient {
  let m = gradCache.get(ctx);
  if (!m) {
    m = new Map();
    gradCache.set(ctx, m);
  }
  let g = m.get(key);
  if (!g) {
    g = make();
    m.set(key, g);
  }
  return g;
}

export function vignette(ctx: Ctx, w: number, h: number, strength = 0.55, rgb = '0,0,0') {
  const g = cachedGrad(ctx, `v:${w}x${h}:${strength}:${rgb}`, () => {
    const gr = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    gr.addColorStop(0, `rgba(${rgb},0)`);
    gr.addColorStop(0.65, `rgba(${rgb},${strength * 0.45})`);
    gr.addColorStop(1, `rgba(${rgb},${strength})`);
    return gr;
  });
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function topShade(ctx: Ctx, w: number, h: number, hh = 150, alpha = 0.55) {
  const g = cachedGrad(ctx, `t:${w}:${hh}:${alpha}`, () => {
    const gr = ctx.createLinearGradient(0, 0, 0, hh);
    gr.addColorStop(0, `rgba(3,5,14,${alpha})`);
    gr.addColorStop(1, 'rgba(3,5,14,0)');
    return gr;
  });
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, hh);
  ctx.restore();
  void h;
}

export function bottomShade(ctx: Ctx, w: number, h: number, hh = 110, alpha = 0.6) {
  const g = cachedGrad(ctx, `b:${w}:${h}:${hh}:${alpha}`, () => {
    const gr = ctx.createLinearGradient(0, h - hh, 0, h);
    gr.addColorStop(0, 'rgba(3,5,14,0)');
    gr.addColorStop(1, `rgba(3,5,14,${alpha})`);
    return gr;
  });
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, h - hh, w, hh);
  ctx.restore();
}

let grainTile: HTMLCanvasElement | null = null;
const patCache = new WeakMap<Ctx, CanvasPattern>();
export function grain(ctx: Ctx, w: number, h: number, t: number, alpha = 0.06) {
  if (!grainTile) {
    grainTile = document.createElement('canvas');
    grainTile.width = 128;
    grainTile.height = 128;
    const gx = grainTile.getContext('2d')!;
    const id = gx.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() * 255;
      id.data[i] = v;
      id.data[i + 1] = v;
      id.data[i + 2] = v;
      id.data[i + 3] = 26;
    }
    gx.putImageData(id, 0, 0);
  }
  let pat = patCache.get(ctx);
  if (!pat) {
    pat = ctx.createPattern(grainTile, 'repeat')!;
    patCache.set(ctx, pat);
  }
  const ox = Math.floor(t * 41) % 128;
  const oy = Math.floor(t * 67) % 128;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(-ox, -oy);
  ctx.fillStyle = pat;
  ctx.fillRect(ox, oy, w, h);
  ctx.restore();
}

// Floating glowing dust / fireflies. Deterministic, so no per-frame allocation.
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function motes(
  ctx: Ctx,
  w: number,
  h: number,
  t: number,
  o: { colors?: string[]; n?: number; seed?: number; rise?: number; area?: [number, number, number, number] } = {},
) {
  const colors = o.colors ?? ['#9fd0ff'];
  const n = o.n ?? 34;
  const seed = o.seed ?? 1;
  const rise = o.rise ?? 18;
  const [ax, ay, aw, ah] = o.area ?? [0, 0, w, h];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const bx = ax + hash(i * 3.1 + seed) * aw;
    const sp = 0.5 + hash(i * 7.7 + seed);
    const y0 = hash(i * 5.3 + seed) * (ah + 40);
    const y = ay + (((y0 - t * rise * sp) % (ah + 40)) + (ah + 40)) % (ah + 40) - 20;
    const x = bx + Math.sin(t * (0.4 + sp * 0.5) + i) * 14;
    const r = 1.6 + hash(i * 11.3 + seed) * 3.4;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.7 + sp) + i * 1.7));
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.1 * tw;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.55 * tw;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Moving diagonal light band clipped to a rounded rect.
export function sheen(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, t: number, o: { speed?: number; strength?: number; rgb?: string } = {}) {
  const speed = o.speed ?? 0.32;
  const p = ((t * speed) % 1.5) - 0.25;
  const cx = x + p * w;
  const bw = w * 0.22;
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(cx - bw, y, cx + bw, y + h * 0.6);
  const rgb = o.rgb ?? '255,255,255';
  const a = o.strength ?? 0.14;
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.5, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - 20, y - 20, w + 40, h + 40);
  ctx.restore();
}

// Frosted glass card with gradient fill, rim light, soft shadow and optional sheen.
export function glass(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  o: { top?: string; fill?: string; bottom?: string; border?: string; glow?: string; borderW?: number; sheen?: number; shadow?: number } = {},
) {
  ctx.save();
  const sh = o.shadow ?? 18;
  if (sh > 0) {
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = sh;
    ctx.shadowOffsetY = Math.round(sh * 0.4);
  }
  rr(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, o.top ?? 'rgba(46,60,124,.88)');
  g.addColorStop(0.35, o.fill ?? 'rgba(15,19,46,.9)');
  g.addColorStop(1, o.bottom ?? 'rgba(7,9,24,.94)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (o.sheen !== undefined) sheen(ctx, x, y, w, h, r, o.sheen);
  // rim light
  ctx.lineWidth = o.borderW ?? 1.5;
  ctx.strokeStyle = o.border ?? 'rgba(140,170,255,.38)';
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.stroke();
  // top gloss line
  const gg = ctx.createLinearGradient(x, y, x + w, y);
  gg.addColorStop(0, 'rgba(255,255,255,0)');
  gg.addColorStop(0.5, 'rgba(255,255,255,.35)');
  gg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = gg;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + r * 0.8, y + 1.5);
  ctx.lineTo(x + w - r * 0.8, y + 1.5);
  ctx.stroke();
  if (o.glow) {
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = o.glow;
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, r);
    ctx.stroke();
  }
  ctx.restore();
}

// Text with soft outer glow.
export function glowText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  o: { size?: number; weight?: number; color?: string; glow?: string; blur?: number; align?: CanvasTextAlign; baseline?: CanvasTextBaseline; font?: string; stroke?: string } = {},
) {
  const size = o.size ?? 32;
  ctx.save();
  ctx.font = `${o.weight ?? 900} ${size}px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = o.baseline ?? 'alphabetic';
  if (o.glow) {
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = o.blur ?? size * 0.5;
  }
  if (o.stroke) {
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.strokeStyle = o.stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = o.color ?? '#fff';
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Horizontal glossy bar (for progress / meters) clipped in a rounded track.
export function meter(ctx: Ctx, x: number, y: number, w: number, h: number, p: number, rgb: string) {
  ctx.save();
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fill();
  const pw = Math.max(0, Math.min(1, p)) * (w - 2);
  if (pw > 0.5) {
    rr(ctx, x + 1, y + 1, pw, h - 2, (h - 2) / 2);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(0.5, `rgba(${rgb},.82)`);
    g.addColorStop(1, `rgba(${rgb},.7)`);
    ctx.fillStyle = g;
    ctx.fill();
    rr(ctx, x + 3, y + 2, Math.max(0, pw - 4), (h - 2) * 0.38, h * 0.2);
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.fill();
  }
  ctx.restore();
}

// Soft radial light blob.
export function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a = 0.4) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.45, `rgba(${rgb},${a * 0.35})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
