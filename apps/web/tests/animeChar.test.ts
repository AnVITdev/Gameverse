import { describe, expect, it } from 'vitest';
import {
  drawAnimeChar, drawAnimeCharacter, drawAnimePortrait, drawAnimeSprite,
  ANIME_PRESETS, PRESETS, getAnimePreset, listWeapons,
} from '../src/engine/animeChar';

function fakeCtx() {
  const ctx: any = {
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, ellipse() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, fill() {}, stroke() {}, fillRect() {},
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    drawImage() {},
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    shadowColor: '', shadowBlur: 0,
  };
  return ctx;
}

describe('animeChar', () => {
  it('has at least 12 presets', () => {
    expect(ANIME_PRESETS.length).toBeGreaterThanOrEqual(12);
    expect(PRESETS.length).toBe(ANIME_PRESETS.length);
  });

  it('presets are distinct', () => {
    const ids = ANIME_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('listWeapons has 10', () => {
    expect(listWeapons().length).toBe(10);
  });

  it('getAnimePreset works', () => {
    expect(getAnimePreset(ANIME_PRESETS[0].id)?.name).toBe(ANIME_PRESETS[0].name);
  });

  it('drawAnimeChar does not throw (cached, node no canvas)', () => {
    const ctx = fakeCtx();
    expect(() => drawAnimeChar(ctx, ANIME_PRESETS[0], 100, 200, 96, { pose: 'idle', t: 1 })).not.toThrow();
  });

  it('drawAnimeChar cache false draws directly', () => {
    const ctx = fakeCtx();
    expect(() => drawAnimeChar(ctx, ANIME_PRESETS[1], 100, 200, 80, { pose: 'run', t: 0.5, cache: false })).not.toThrow();
  });

  it('drawAnimePortrait does not throw', () => {
    const ctx = fakeCtx();
    expect(() => drawAnimePortrait(ctx, ANIME_PRESETS[2], 50, 50, 64)).not.toThrow();
  });

  it('poses supported', () => {
    const ctx = fakeCtx();
    for (const pose of ['idle', 'run', 'attack', 'dash', 'hurt', 'down'] as const) {
      expect(() => drawAnimeChar(ctx, ANIME_PRESETS[3], 100, 200, 64, { pose, t: 0.3, cache: false })).not.toThrow();
    }
  });

  it('facing left/right/number', () => {
    const ctx = fakeCtx();
    expect(() => drawAnimeChar(ctx, ANIME_PRESETS[4], 100, 200, 64, { facing: 'left', cache: false })).not.toThrow();
    expect(() => drawAnimeChar(ctx, ANIME_PRESETS[4], 100, 200, 64, { facing: 'right', cache: false })).not.toThrow();
    expect(() => drawAnimeChar(ctx, ANIME_PRESETS[4], 100, 200, 64, { facing: 0.5, cache: false })).not.toThrow();
  });

  it('weapons draw', () => {
    const ctx = fakeCtx();
    for (const w of ['katana', 'greatsword', 'spear', 'rifle', 'sniper', 'dual_pistol', 'staff', 'bow', 'shield', 'fist'] as const) {
      const spec = { ...ANIME_PRESETS[5], weapon: w };
      expect(() => drawAnimeChar(ctx, spec, 100, 200, 64, { cache: false })).not.toThrow();
    }
  });

  it('aliases exist', () => {
    expect(drawAnimeCharacter).toBe(drawAnimeChar);
    expect(drawAnimeSprite).toBe(drawAnimeChar);
  });
});
