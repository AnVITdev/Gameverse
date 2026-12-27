// Shared 2.5D camera + drawing helpers for GameVerse.
// Provides a framerate-independent camera, extruded 2.5D primitives,
// soft shadows, Y-sorting, and light atmosphere layers.

import { Ctx, TAU, clamp, lerp, easeOutCubic } from './core';

export interface Camera25DOptions {
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  zoom?: number;
  targetZoom?: number;
  scaleY?: number;
  tilt?: number;
  yaw?: number;
  centerX?: number;
  centerY?: number;
  followDamping?: number;
  lookAheadTime?: number;
  lookAheadMax?: number;
  traumaDecay?: number;
  zoomDamping?: number;
  maxShakeOffset?: number;
  maxShakeRoll?: number;
  zScale?: number;
}

export interface Point2D extends Array<number> { x: number; y: number }

export class Camera25D {
  width: number;
  height: number;
  x: number;
  y: number;
  zoom: number;
  targetZoom: number;
  scaleY: number;
  yaw: number;
  centerX: number;
  centerY: number;
  followDamping: number;
  lookAheadTime: number;
  lookAheadMax: number;
  traumaDecay: number;
  zoomDamping: number;
  maxShakeOffset: number;
  maxShakeRoll: number;
  zScale: number;

  // runtime state
  trauma: number;
  shakeX: number;
  shakeY: number;
  roll: number;
  targetRoll: number;
  destX: number;
  destY: number;

  // focus / pan animation
  private focus: {
    fromX: number; fromY: number; fromZoom: number;
    toX: number; toY: number; toZoom: number;
    dur: number; t: number; active: boolean;
  } | null = null;

  constructor(width?: number | Camera25DOptions, height?: number, options?: Camera25DOptions) {
    let opts: Camera25DOptions = {};
    let w = 1280;
    let h = 720;
    if (width && typeof width === 'object') {
      opts = width as Camera25DOptions;
      w = opts.width ?? w;
      h = opts.height ?? h;
    } else {
      if (typeof width === 'number') w = width;
      if (typeof height === 'number') h = height;
      opts = options ?? {};
      if (opts.width) w = opts.width;
      if (opts.height) h = opts.height;
    }
    this.width = w;
    this.height = h;
    this.x = opts.x ?? 0;
    this.y = opts.y ?? 0;
    this.zoom = opts.zoom ?? 1;
    this.targetZoom = opts.targetZoom ?? this.zoom;
    this.scaleY = opts.scaleY ?? opts.tilt ?? 0.78;
    this.yaw = opts.yaw ?? 0;
    this.centerX = opts.centerX ?? w / 2;
    this.centerY = opts.centerY ?? h / 2;
    this.followDamping = opts.followDamping ?? 6;
    this.lookAheadTime = opts.lookAheadTime ?? 0.18;
    this.lookAheadMax = opts.lookAheadMax ?? 120;
    this.traumaDecay = opts.traumaDecay ?? 1.2;
    this.zoomDamping = opts.zoomDamping ?? 5;
    this.maxShakeOffset = opts.maxShakeOffset ?? 14;
    this.maxShakeRoll = opts.maxShakeRoll ?? 0.06;
    this.zScale = opts.zScale ?? 0.8;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.roll = 0;
    this.targetRoll = 0;
    this.destX = this.x;
    this.destY = this.y;
  }

  // tilt is an alias of scaleY (foreshortening)
  get tilt(): number { return this.scaleY; }
  set tilt(v: number) { this.scaleY = v; }
  get lookAhead(): number { return this.lookAheadTime; }
  set lookAhead(v: number) { this.lookAheadTime = v; }
  get damping(): number { return this.followDamping; }
  set damping(v: number) { this.followDamping = v; }
  get shakeTrauma(): number { return this.trauma; }
  set shakeTrauma(v: number) { this.trauma = v; }
  get rollAngle(): number { return this.roll; }
  set rollAngle(v: number) { this.roll = v; }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    if (this.centerX === this.width / 2 || this.centerX === 0) this.centerX = w / 2;
    if (this.centerY === this.height / 2 || this.centerY === 0) this.centerY = h / 2;
  }

  /** Frame-rate independent smoothing factor. */
  private smoothAlpha(k: number, dt: number): number {
    const t = Math.max(0, dt);
    return 1 - Math.exp(-k * t);
  }

  private updateEffects(dt: number) {
    // focus / pan animation
    if (this.focus && this.focus.active) {
      const f = this.focus;
      f.t += dt;
      const p = clamp(f.t / f.dur, 0, 1);
      const e = easeOutCubic(p);
      this.x = lerp(f.fromX, f.toX, e);
      this.y = lerp(f.fromY, f.toY, e);
      this.zoom = lerp(f.fromZoom, f.toZoom, e);
      this.targetZoom = this.zoom;
      if (p >= 1) f.active = false;
    } else {
      // zoom lerp toward target
      const a = this.smoothAlpha(this.zoomDamping, dt);
      this.zoom += (this.targetZoom - this.zoom) * a;
    }

    // trauma decay (squared intensity)
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
      const intensity = this.trauma * this.trauma;
      this.shakeX = (Math.random() * 2 - 1) * intensity * this.maxShakeOffset;
      this.shakeY = (Math.random() * 2 - 1) * intensity * this.maxShakeOffset;
      this.roll = (Math.random() * 2 - 1) * intensity * this.maxShakeRoll;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.roll = 0;
    }
  }

  follow(targetX: number, targetY: number, vx = 0, vy = 0, dt?: number) {
    const d = dt === undefined ? 1 / 60 : dt;
    this.updateEffects(d);

    const laX = clamp(vx * this.lookAheadTime, -this.lookAheadMax, this.lookAheadMax);
    const laY = clamp(vy * this.lookAheadTime, -this.lookAheadMax, this.lookAheadMax);
    const wantX = targetX + laX;
    const wantY = targetY + laY;

    if (this.focus && this.focus.active) {
      // do not fight an active scripted move
      this.destX = wantX;
      this.destY = wantY;
      return;
    }

    this.destX = wantX;
    this.destY = wantY;

    const a = this.smoothAlpha(this.followDamping, d);
    this.x += (this.destX - this.x) * a;
    this.y += (this.destY - this.y) * a;
  }

  /** Smooth zoom toward a target value. */
  zoomTo(target: number, dt?: number) {
    this.targetZoom = target;
    if (dt && dt > 0) {
      const a = this.smoothAlpha(this.zoomDamping, dt);
      this.zoom += (this.targetZoom - this.zoom) * a;
    }
  }

  setZoom(v: number) { this.zoom = v; this.targetZoom = v; }

  shake(trauma: number) {
    this.trauma = clamp(this.trauma + Math.max(0, trauma), 0, 1);
    const intensity = this.trauma * this.trauma;
    this.shakeX = (Math.random() * 2 - 1) * intensity * this.maxShakeOffset;
    this.shakeY = (Math.random() * 2 - 1) * intensity * this.maxShakeOffset;
    this.roll = (Math.random() * 2 - 1) * intensity * this.maxShakeRoll;
  }

  pan(x: number, y: number, duration = 0.4) {
    if (duration <= 0) { this.x = x; this.y = y; return; }
    this.focus = {
      fromX: this.x, fromY: this.y, fromZoom: this.zoom,
      toX: x, toY: y, toZoom: this.zoom,
      dur: Math.max(0.001, duration), t: 0, active: true,
    };
  }

  panTo(x: number, y: number, duration = 0.4) { this.pan(x, y, duration); }

  focusAt(x: number, y: number, zoom?: number, duration = 0.6) {
    const z = zoom === undefined ? this.zoom : zoom;
    if (duration <= 0) { this.x = x; this.y = y; this.zoom = z; this.targetZoom = z; return; }
    this.focus = {
      fromX: this.x, fromY: this.y, fromZoom: this.zoom,
      toX: x, toY: y, toZoom: z,
      dur: Math.max(0.001, duration), t: 0, active: true,
    };
  }

  lookAt(x: number, y: number, zoom?: number, duration = 0.6) { this.focusAt(x, y, zoom, duration); }
  moveTo(x: number, y: number, duration = 0.4) { this.pan(x, y, duration); }

  update(dt: number) {
    if (dt > 0) this.updateEffects(dt);
  }
  tick(dt: number) { this.update(dt); }
  reset() {
    this.x = 0; this.y = 0; this.zoom = 1; this.targetZoom = 1; this.trauma = 0;
    this.shakeX = 0; this.shakeY = 0; this.roll = 0; this.focus = null;
  }

  worldToScreen(wx: number, wy: number, wz = 0): Point2D {
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const dx = wx - this.x;
    const dy = wy - this.y;
    // yaw
    const rx = dx * cosY + dy * sinY;
    const ry = -dx * sinY + dy * cosY;

    let sx = this.centerX + rx * this.zoom + this.shakeX;
    let sy = this.centerY + ry * this.zoom * this.scaleY - wz * this.zoom * this.zScale + this.shakeY;

    // roll (shake) around center
    const r = this.roll;
    if (r !== 0) {
      const cx = sx - this.centerX;
      const cy = sy - this.centerY;
      const c = Math.cos(r);
      const s = Math.sin(r);
      sx = this.centerX + cx * c - cy * s;
      sy = this.centerY + cx * s + cy * c;
    }
    const out = [sx, sy] as unknown as Point2D;
    out.x = sx;
    out.y = sy;
    return out;
  }

  screenToWorld(sx: number, sy: number): Point2D {
    // inverse roll
    let rx = sx;
    let ry = sy;
    const r = this.roll;
    if (r !== 0) {
      const cx = sx - this.centerX;
      const cy = sy - this.centerY;
      const c = Math.cos(-r);
      const s = Math.sin(-r);
      rx = this.centerX + cx * c - cy * s;
      ry = this.centerY + cx * s + cy * c;
    }
    const nx = (rx - this.shakeX - this.centerX) / this.zoom;
    const ny = (ry - this.shakeY - this.centerY) / this.zoom;
    const worldX = this.x + (nx * Math.cos(-this.yaw) - (ny / this.scaleY) * Math.sin(-this.yaw));
    const worldY = this.y + (nx * Math.sin(-this.yaw) + (ny / this.scaleY) * Math.cos(-this.yaw));
    const out = [worldX, worldY] as unknown as Point2D;
    out.x = worldX;
    out.y = worldY;
    return out;
  }

  toScreen(wx: number, wy: number, wz = 0) { return this.worldToScreen(wx, wy, wz); }
  toWorld(sx: number, sy: number) { return this.screenToWorld(sx, sy); }
}

// ---- aliases ----
export type Cam25D = Camera25D;
export type Cam = Camera25D;
export type Camera = Camera25D;

export function createCamera(...args: any[]) { return new Camera25D(args[0], args[1], args[2]); }
export function createCamera25D(...args: any[]) { return new Camera25D(args[0], args[1], args[2]); }
export function createCam25D(...args: any[]) { return new Camera25D(args[0], args[1], args[2]); }
export function makeCamera(...args: any[]) { return new Camera25D(args[0], args[1], args[2]); }

// default instance for functional-style helpers
const defaultCamera = new Camera25D();

function isCamera(v: any): v is Camera25D {
  return !!v && typeof v === 'object' && typeof v.worldToScreen === 'function';
}

function callCam(method: string, args: any[]) {
  if (args.length > 0 && isCamera(args[0])) {
    const cam = args[0] as Camera25D;
    const rest = args.slice(1);
    return (cam as any)[method](...rest);
  }
  return (defaultCamera as any)[method](...args);
}

export function follow(...args: any[]) { return callCam('follow', args); }
export function shake(...args: any[]) { return callCam('shake', args); }
export function pan(...args: any[]) { return callCam('pan', args); }
export function panTo(...args: any[]) { return callCam('panTo', args); }
export function focusAt(...args: any[]) { return callCam('focusAt', args); }
export function lookAt(...args: any[]) { return callCam('lookAt', args); }
export function updateCamera(...args: any[]) { return callCam('update', args); }
export function zoom(...args: any[]) {
  if (args.length > 0 && isCamera(args[0])) {
    const cam = args[0] as Camera25D;
    const rest = args.slice(1);
    if (typeof rest[0] === 'number') cam.zoomTo(rest[0], rest[1]);
    return cam.zoom;
  }
  if (typeof args[0] === 'number') defaultCamera.zoomTo(args[0], args[1]);
  return defaultCamera.zoom;
}

export function worldToScreen(...args: any[]): Point2D {
  if (args.length >= 1 && isCamera(args[0])) {
    const cam = args[0] as Camera25D;
    return cam.worldToScreen(args[1], args[2], args[3] ?? 0);
  }
  // allow (x, y, z?) using default camera
  if (typeof args[0] === 'number') {
    return defaultCamera.worldToScreen(args[0], args[1], args[2] ?? 0);
  }
  return defaultCamera.worldToScreen(0, 0, 0);
}

export function screenToWorld(...args: any[]): Point2D {
  if (args.length >= 1 && isCamera(args[0])) {
    const cam = args[0] as Camera25D;
    return cam.screenToWorld(args[1], args[2]);
  }
  if (typeof args[0] === 'number') {
    return defaultCamera.screenToWorld(args[0], args[1]);
  }
  return defaultCamera.screenToWorld(0, 0);
}

// ---- palette helpers ----
interface Palette {
  top?: string; front?: string; side?: string; edge?: string; shadow?: string;
  [k: string]: any;
}

function normalizePalette(palette: any): Palette {
  if (Array.isArray(palette)) {
    return {
      top: palette[0] ?? '#88aaff',
      front: palette[1] ?? '#4466cc',
      side: palette[2] ?? '#3355aa',
      edge: palette[3] ?? 'rgba(255,255,255,0.35)',
      shadow: palette[4] ?? 'rgba(0,0,0,0.28)',
    };
  }
  if (palette && typeof palette === 'object') {
    return {
      top: palette.top ?? palette[0] ?? '#88aaff',
      front: palette.front ?? palette[1] ?? '#4466cc',
      side: palette.side ?? palette[2] ?? '#3355aa',
      edge: palette.edge ?? palette.highlight ?? 'rgba(255,255,255,0.35)',
      shadow: palette.shadow ?? 'rgba(0,0,0,0.28)',
    };
  }
  if (typeof palette === 'string') {
    return { top: palette, front: palette, side: palette, edge: 'rgba(255,255,255,0.35)', shadow: 'rgba(0,0,0,0.28)' };
  }
  return { top: '#88aaff', front: '#4466cc', side: '#3355aa', edge: 'rgba(255,255,255,0.35)', shadow: 'rgba(0,0,0,0.28)' };
}

export function drawExtrudedBox(ctx: Ctx, x: number, y: number, w: number, d: number, h: number, palette?: any) {
  const P = normalizePalette(palette);
  ctx.save();
  // contact shadow
  ctx.fillStyle = P.shadow ?? 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 4, Math.max(4, w * 0.55), Math.max(2, (d || w) * 0.22), 0, 0, TAU);
  ctx.fill();

  const ox = (d ?? w) * 0.5;
  const oy = -(d ?? w) * 0.28;

  // side face
  ctx.fillStyle = P.side ?? '#3355aa';
  ctx.beginPath();
  ctx.moveTo(x + w, y - h);
  ctx.lineTo(x + w + ox, y - h + oy);
  ctx.lineTo(x + w + ox, y + oy);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();

  // front face
  ctx.fillStyle = P.front ?? '#4466cc';
  ctx.fillRect(x, y - h, w, h);

  // top face
  ctx.fillStyle = P.top ?? '#88aaff';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y - h);
  ctx.lineTo(x + w + ox, y - h + oy);
  ctx.lineTo(x + ox, y - h + oy);
  ctx.closePath();
  ctx.fill();

  // highlight edge on top front
  ctx.strokeStyle = P.edge ?? 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + ox * 0.1, y - h + oy * 0.1);
  ctx.lineTo(x + w + ox * 0.9, y - h + oy * 0.9);
  ctx.stroke();

  // side highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x + w, y - h);
  ctx.lineTo(x + w + ox, y - h + oy);
  ctx.stroke();

  ctx.restore();
}

export function drawCylinder25D(ctx: Ctx, x: number, y: number, radius = 20, height = 40, palette?: any, opts?: any) {
  // flexible argument handling
  let r = radius;
  let h = height;
  let pal = palette;
  if (palette && typeof palette === 'object' && !Array.isArray(palette) && ('top' in palette || 'front' in palette || 'side' in palette)) {
    // ok
  } else if (typeof height === 'object' && height !== null) {
    pal = height;
    h = 40;
    r = radius;
  }
  if (typeof radius === 'object' && radius !== null) {
    pal = radius;
    r = 20;
    h = typeof height === 'number' ? height : 40;
  }
  const P = normalizePalette(pal);
  const rx = opts?.rx ?? r;
  const ry = opts?.ry ?? r * 0.42;
  ctx.save();
  // contact shadow
  ctx.fillStyle = P.shadow ?? 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, rx * 1.05, ry * 0.9, 0, 0, TAU);
  ctx.fill();

  // body
  ctx.fillStyle = P.side ?? '#3355aa';
  ctx.fillRect(x - rx, y - h, rx * 2, h);

  // left highlight / right shade
  const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(x - rx, y - h, rx * 2, h);

  // top ellipse
  ctx.fillStyle = P.top ?? '#88aaff';
  ctx.beginPath();
  ctx.ellipse(x, y - h, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = P.edge ?? 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // bottom rim
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.stroke();

  ctx.restore();
}

export function drawCastShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, sunDir: any, height = 0) {
  let sx = 0;
  let sy = 1;
  if (typeof sunDir === 'number') {
    sx = Math.cos(sunDir);
    sy = Math.sin(sunDir);
  } else if (Array.isArray(sunDir)) {
    sx = sunDir[0] ?? 0;
    sy = sunDir[1] ?? 1;
  } else if (sunDir && typeof sunDir === 'object') {
    sx = (sunDir as any).x ?? (sunDir as any).dx ?? 0;
    sy = (sunDir as any).y ?? (sunDir as any).dy ?? 1;
  }
  const len = Math.max(0, height) * 0.9;
  const ox = sx * len;
  const oy = sy * len;

  ctx.save();
  ctx.translate(x + ox, y + oy);
  const scale = rx > 0 ? ry / rx : 0.45;
  ctx.scale(1, scale);
  const r = Math.max(1, rx);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, 'rgba(0,0,0,0.32)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.14)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function sortByGroundY<T>(items: T[]): T[] {
  return (items as any[]).sort((a: any, b: any) => {
    const ga = a?.groundY ?? a?.ground ?? a?.baseY ?? a?.y ?? 0;
    const gb = b?.groundY ?? b?.ground ?? b?.baseY ?? b?.y ?? 0;
    return ga - gb;
  }) as T[];
}

// ---- atmosphere ----
export interface SunlightRaysOptions {
  count?: number;
  color?: string;
  angle?: number;
  length?: number;
}

export function drawSunlightRays(ctx: Ctx, w: number, h: number, t = 0, opts: SunlightRaysOptions = {}) {
  const count = opts.count ?? 6;
  const color = opts.color ?? '255,230,160';
  const angle = opts.angle ?? -0.6;
  const length = opts.length ?? Math.max(w, h) * 1.2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const phase = (i / count) * w + Math.sin(t * 0.3 + i) * 40;
    const x = phase;
    const grad = ctx.createLinearGradient(x, 0, x + Math.cos(angle) * length, Math.sin(angle) * length);
    grad.addColorStop(0, `rgba(${color},0.18)`);
    grad.addColorStop(0.5, `rgba(${color},0.06)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(angle);
    ctx.fillStyle = grad;
    ctx.fillRect(-12, 0, 24, length);
    ctx.restore();
  }
  ctx.restore();
}

export interface FogLayerOptions {
  color?: string;
  density?: number;
  speed?: number;
}

export function drawFogLayer(ctx: Ctx, w: number, h: number, t = 0, opts: FogLayerOptions = {}) {
  const color = opts.color ?? '200,220,255';
  const density = opts.density ?? 0.18;
  const speed = opts.speed ?? 0.02;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, `rgba(${color},${density * 0.6})`);
  g.addColorStop(0.5, `rgba(${color},${density * 0.25})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // moving wisps
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const yy = (Math.sin(t * speed * 6 + i * 1.7) * 0.5 + 0.5) * h * 0.6;
    const grad = ctx.createRadialGradient(w * (0.2 + i * 0.15), yy, 0, w * (0.2 + i * 0.15), yy, w * 0.25);
    grad.addColorStop(0, `rgba(${color},${density * 0.25})`);
    grad.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

export function drawVignette(ctx: Ctx, w: number, h: number, strength = 0.5, rgb = '0,0,0') {
  ctx.save();
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.7, `rgba(${rgb},${strength * 0.4})`);
  g.addColorStop(1, `rgba(${rgb},${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ---- ambient dust ----
export interface DustParticle {
  x: number; y: number; z: number;
  vx: number; vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export class AmbientDust extends Array<DustParticle> {
  width: number;
  height: number;
  colors: string[];
  speed: number;
  parallax: number;

  constructor(count: any = 40, opts: any = {}) {
    super();
    if (count && typeof count === 'object' && !Array.isArray(count)) {
      opts = count;
      count = opts.count ?? 40;
    }
    if (typeof count !== 'number') count = 40;
    this.width = opts.width ?? 1280;
    this.height = opts.height ?? 720;
    this.colors = opts.colors ?? ['#ffffff', '#ffe9a8', '#9fd0ff'];
    this.speed = opts.speed ?? 12;
    this.parallax = opts.parallax ?? 0.4;
    for (let i = 0; i < count; i++) {
      this.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        z: Math.random(),
        vx: (Math.random() - 0.5) * this.speed,
        vy: -Math.random() * this.speed * 0.6,
        size: 0.6 + Math.random() * 2.2,
        alpha: 0.15 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
    }
    (this as any).particles = this;
  }

  update(dt: number, cam?: Camera25D) {
    const px = cam ? cam.x * this.parallax * 0.001 : 0;
    const py = cam ? cam.y * this.parallax * 0.001 : 0;
    for (let i = 0; i < this.length; i++) {
      const p = this[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.phase += dt * 1.2;
      if (p.x < -10) p.x = this.width + 10;
      if (p.x > this.width + 10) p.x = -10;
      if (p.y < -10) p.y = this.height + 10;
      if (p.y > this.height + 10) p.y = -10;
      p.x -= px * 0.01;
      p.y -= py * 0.01;
    }
  }

  draw(ctx: Ctx, cam?: Camera25D) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.length; i++) {
      const p = this[i];
      const tw = 0.5 + 0.5 * Math.sin(p.phase);
      const col = this.colors[i % this.colors.length];
      ctx.globalAlpha = p.alpha * tw;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.7 + 0.3 * tw), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function createAmbientDust(count: any = 40, opts?: any): AmbientDust {
  if (count && typeof count === 'object' && !Array.isArray(count)) {
    return new AmbientDust(count.count ?? 40, count);
  }
  return new AmbientDust(count, opts);
}

// default export
export default Camera25D;
