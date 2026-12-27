import { describe, expect, it } from 'vitest';
import { drawAnimeItem, ITEM_KINDS, ITEM_LABEL } from '../src/engine/animeItem';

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

describe('vật phẩm anime', () => {
  it('có đủ 20 món, món nào cũng có tên tiếng Việt', () => {
    expect(ITEM_KINDS).toHaveLength(20);
    for (const kind of ITEM_KINDS) expect(ITEM_LABEL[kind]?.length ?? 0).toBeGreaterThan(1);
  });

  it('vẽ được mọi món ở 4 bậc hiếm, không lỗi', () => {
    const ctx = stubCtx();
    for (const kind of ITEM_KINDS) {
      for (const rarity of [0, 1, 2, 3]) {
        expect(() => drawAnimeItem(ctx, kind, 40, 40, 48, { t: 1.2, rarity })).not.toThrow();
      }
    }
  });
});
