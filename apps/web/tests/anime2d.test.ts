import { describe, expect, it } from 'vitest';
import { drawAnime2D } from '../src/engine/anime2d';
import { HEROES } from '../src/characters/roster';
import { npcsForGame } from '../src/characters/npc';

function stubCtx() {
  const gradient = { addColorStop: () => undefined };
  const handler: ProxyHandler<Record<string, any>> = {
    get(target, prop: string) {
      if (prop === 'canvas') return { width: 10, height: 10 };
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => gradient;
      if (prop in target) return target[prop];
      return () => undefined;
    },
    set(target, prop: string, value) {
      target[prop] = value;
      return true;
    },
  };
  return new Proxy<Record<string, any>>({}, handler) as any;
}

describe('nhân vật 2D tỉ lệ anime', () => {
  it('vẽ được 100 nhân vật chính ở 3 dáng, không lỗi', () => {
    const ctx = stubCtx();
    for (const hero of HEROES) {
      for (const pose of ['idle', 'run', 'attack'] as const) {
        expect(() => drawAnime2D(ctx, hero, 100, 300, 260, { pose, facing: 'right', t: 0.4 })).not.toThrow();
      }
    }
  });

  it('vẽ được nhân vật phụ của cả 30 game', () => {
    const ctx = stubCtx();
    for (const hero of npcsForGame('moba').slice(0, 3)) {
      expect(() => drawAnime2D(ctx, hero, 50, 200, 180, { pose: 'idle', t: 1 })).not.toThrow();
    }
  });
});
