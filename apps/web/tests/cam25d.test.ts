import { describe, expect, it } from 'vitest';
import {
  Camera25D, createCamera, worldToScreen, screenToWorld,
  drawExtrudedBox, drawCylinder25D, drawCastShadow, sortByGroundY,
  drawSunlightRays, drawFogLayer, drawVignette, createAmbientDust,
} from '../src/engine/cam25d';
import { TAU } from '../src/engine/core';

function fakeCtx() {
  const calls: any[] = [];
  const ctx: any = {
    save() { calls.push(['save']); },
    restore() { calls.push(['restore']); },
    beginPath() { calls.push(['beginPath']); },
    closePath() { calls.push(['closePath']); },
    moveTo(x: number, y: number) { calls.push(['moveTo', x, y]); },
    lineTo(x: number, y: number) { calls.push(['lineTo', x, y]); },
    arc(x: number, y: number, r: number, a: number, b: number) { calls.push(['arc', x, y, r, a, b]); },
    ellipse(x: number, y: number, rx: number, ry: number, rot: number, a: number, b: number) { calls.push(['ellipse', x, y, rx, ry, rot, a, b]); },
    fillRect(x: number, y: number, w: number, h: number) { calls.push(['fillRect', x, y, w, h]); },
    stroke() { calls.push(['stroke']); },
    fill() { calls.push(['fill']); },
    translate(x: number, y: number) { calls.push(['translate', x, y]); },
    rotate(a: number) { calls.push(['rotate', a]); },
    scale(x: number, y: number) { calls.push(['scale', x, y]); },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    fillStyle: '',
    strokeStyle: '',
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    lineWidth: 1,
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    font: '',
  };
  (ctx as any).__calls = calls;
  return ctx;
}

describe('cam25d — camera', () => {
  it('creates camera with defaults', () => {
    const cam = new Camera25D();
    expect(cam.scaleY).toBeGreaterThanOrEqual(0.72);
    expect(cam.scaleY).toBeLessThanOrEqual(0.82);
    expect(cam.zoom).toBe(1);
  });

  it('follow smooths toward target', () => {
    const cam = new Camera25D(800, 600);
    cam.follow(100, 50, 0, 0, 1 / 60);
    expect(cam.x).not.toBe(0);
    // after many frames reaches target
    for (let i = 0; i < 120; i++) cam.follow(100, 50, 0, 0, 1 / 60);
    expect(cam.x).toBeCloseTo(100, 1);
    expect(cam.y).toBeCloseTo(50, 1);
  });

  it('look-ahead shifts target by velocity', () => {
    const camA = new Camera25D(800, 600);
    const camB = new Camera25D(800, 600);
    camA.follow(0, 0, 0, 0, 1 / 60);
    camB.follow(0, 0, 300, 0, 1 / 60);
    // B should end up ahead in x
    for (let i = 0; i < 60; i++) {
      camA.follow(0, 0, 0, 0, 1 / 60);
      camB.follow(0, 0, 300, 0, 1 / 60);
    }
    expect(camB.x).toBeGreaterThan(camA.x);
  });

  it('zoom lerps smoothly', () => {
    const cam = new Camera25D(800, 600);
    cam.targetZoom = 2;
    cam.update(0);
    expect(cam.zoom).toBe(1);
    // set target and lerp over frames
    cam.targetZoom = 2;
    for (let i = 0; i < 60; i++) cam.update(1 / 60);
    expect(cam.zoom).toBeGreaterThan(1.5);
    expect(cam.zoom).toBeLessThanOrEqual(2);
  });

  it('shake decays trauma quadratically', () => {
    const cam = new Camera25D(800, 600);
    cam.shake(1);
    expect(cam.trauma).toBe(1);
    const before = cam.trauma;
    cam.update(0.1);
    expect(cam.trauma).toBeLessThan(before);
    // intensity (shakeX magnitude bound) <= trauma^2 * max
    // run until decayed
    for (let i = 0; i < 100; i++) cam.update(0.1);
    expect(cam.trauma).toBe(0);
  });

  it('focusAt animates position and zoom', () => {
    const cam = new Camera25D(800, 600);
    cam.focusAt(50, 60, 1.5, 0.3);
    for (let i = 0; i < 5; i++) cam.update(0.1);
    expect(cam.x).toBeGreaterThan(0);
    expect(cam.zoom).toBeGreaterThan(1);
  });

  it('pan moves camera', () => {
    const cam = new Camera25D(800, 600);
    cam.pan(40, 30, 0.2);
    for (let i = 0; i < 5; i++) cam.update(0.1);
    expect(cam.x).toBeGreaterThan(0);
  });

  it('worldToScreen / screenToWorld round trip', () => {
    const cam = new Camera25D(800, 600);
    cam.x = 120;
    cam.y = 90;
    cam.zoom = 1.4;
    const p = cam.worldToScreen(200, 150);
    const w = cam.screenToWorld(p.x, p.y);
    expect(w.x).toBeCloseTo(200, 3);
    expect(w.y).toBeCloseTo(150, 3);
  });

  it('scaleY foreshortening in range', () => {
    const cam = new Camera25D(800, 600, { scaleY: 0.75 });
    const a = cam.worldToScreen(0, 0);
    const b = cam.worldToScreen(0, 100);
    // vertical screen delta should be scaled
    const dy = b.y - a.y;
    expect(Math.abs(dy)).toBeCloseTo(100 * cam.zoom * cam.scaleY, 3);
  });

  it('functional helpers work', () => {
    const p = worldToScreen(10, 20);
    expect(typeof p.x).toBe('number');
    const w = screenToWorld(p.x, p.y);
    expect(typeof w.x).toBe('number');
  });
});

describe('cam25d — helpers', () => {
  it('drawExtrudedBox does not throw', () => {
    const ctx = fakeCtx();
    expect(() => drawExtrudedBox(ctx as any, 10, 20, 30, 12, 18, ['#fff', '#ccc', '#999'])).not.toThrow();
  });

  it('drawCylinder25D does not throw', () => {
    const ctx = fakeCtx();
    expect(() => drawCylinder25D(ctx as any, 10, 20, 8, 24, { top: '#fff', side: '#ccc' })).not.toThrow();
  });

  it('drawCastShadow does not throw (number/object/array sunDir)', () => {
    const ctx = fakeCtx();
    expect(() => drawCastShadow(ctx as any, 10, 20, 12, 6, 0.7, 30)).not.toThrow();
    expect(() => drawCastShadow(ctx as any, 10, 20, 12, 6, { x: 1, y: 0.5 }, 30)).not.toThrow();
    expect(() => drawCastShadow(ctx as any, 10, 20, 12, 6, [1, 0.5], 30)).not.toThrow();
  });

  it('sortByGroundY sorts by groundY', () => {
    const items = [{ groundY: 5 }, { groundY: 1 }, { groundY: 9 }];
    const sorted = sortByGroundY(items);
    expect(sorted.map((i: any) => i.groundY)).toEqual([1, 5, 9]);
  });

  it('sortByGroundY falls back to y', () => {
    const items = [{ y: 5 }, { y: 1 }];
    sortByGroundY(items);
    expect(items.map((i: any) => i.y)).toEqual([1, 5]);
  });

  it('atmosphere helpers do not throw', () => {
    const ctx = fakeCtx();
    expect(() => drawSunlightRays(ctx as any, 800, 600, 1)).not.toThrow();
    expect(() => drawFogLayer(ctx as any, 800, 600, 1)).not.toThrow();
    expect(() => drawVignette(ctx as any, 800, 600, 0.4)).not.toThrow();
  });

  it('createAmbientDust update/draw', () => {
    const dust = createAmbientDust(10, { width: 100, height: 100 });
    expect(dust.length).toBe(10);
    const ctx = fakeCtx();
    dust.update(1 / 60);
    expect(() => dust.draw(ctx as any)).not.toThrow();
  });

  it('createCamera factory', () => {
    const cam = createCamera(640, 480);
    expect(cam.width).toBe(640);
  });
});

describe('cam25d — tsc sanity (tilt alias)', () => {
  it('tilt alias works', () => {
    const cam = new Camera25D(100, 100);
    cam.tilt = 0.7;
    expect(cam.scaleY).toBe(0.7);
    expect(cam.tilt).toBe(0.7);
  });
});
