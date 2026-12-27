import { describe, expect, it } from 'vitest';
import { HEROES, HERO_COUNT, getHero, HAIR_STYLES, OUTFIT_STYLES, ACCESSORY_STYLES } from '../src/characters/roster';
import { heroOr, getActiveHeroId } from '../src/characters/active';
import { drawAnimeChar, listWeapons } from '../src/engine/animeChar';

const HEX = /^#[0-9a-f]{6}$/i;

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

describe('roster 100 nhân vật anime', () => {
  it('có đúng 100 nhân vật với id và tên riêng', () => {
    expect(HERO_COUNT).toBe(100);
    expect(HEROES).toHaveLength(100);
    expect(new Set(HEROES.map((h) => h.id)).size).toBe(100);
    expect(new Set(HEROES.map((h) => h.name)).size).toBe(100);
  });

  it('mỗi hồ sơ đủ trường và màu hợp lệ', () => {
    const weapons = listWeapons();
    for (const h of HEROES) {
      expect(h.id).toMatch(/^hero-\d{3}$/);
      expect(h.title.length).toBeGreaterThan(3);
      expect(['SSR', 'SR', 'R']).toContain(h.rarity);
      expect(HAIR_STYLES).toContain(h.hairStyle);
      expect(OUTFIT_STYLES).toContain(h.outfitStyle);
      expect(ACCESSORY_STYLES).toContain(h.accessory);
      expect(weapons).toContain(h.weapon);
      expect(h.quote.length).toBeGreaterThan(4);
      for (const value of Object.values(h.colors)) expect(String(value)).toMatch(HEX);
      for (const value of Object.values(h.stats)) {
        expect(value).toBeGreaterThanOrEqual(40);
        expect(value).toBeLessThanOrEqual(100);
      }
    }
  });

  it('dùng đủ kiểu tóc, trang phục và phụ kiện, không trùng một kiểu', () => {
    const count = (key: 'hairStyle' | 'outfitStyle' | 'accessory') => {
      const map = new Map<string, number>();
      for (const h of HEROES) map.set(h[key] as string, (map.get(h[key] as string) ?? 0) + 1);
      return map;
    };
    const hairs = count('hairStyle');
    const outfits = count('outfitStyle');
    const accessories = count('accessory');
    for (const style of HAIR_STYLES) expect(hairs.get(style) ?? 0).toBeGreaterThanOrEqual(5);
    for (const style of OUTFIT_STYLES) expect(outfits.get(style) ?? 0).toBeGreaterThanOrEqual(2);
    for (const style of ACCESSORY_STYLES) expect(accessories.get(style) ?? 0).toBeGreaterThanOrEqual(4);
  });

  it('có đủ 10 vai trò và 10 hệ', () => {
    const roles = new Set(HEROES.map((h) => h.role));
    const elements = new Set(HEROES.map((h) => h.element));
    expect(roles.size).toBe(10);
    expect(elements.size).toBe(10);
  });

  it('getHero trả đúng hồ sơ', () => {
    expect(getHero('hero-001')?.name).toBe(HEROES[0].name);
    expect(getHero('khong-co')).toBeUndefined();
  });
});

describe('nhân vật đang chọn', () => {
  it('mặc định là nhân vật đầu tiên khi chưa lưu', () => {
    expect(getActiveHeroId()).toBe(HEROES[0].id);
  });

  it('heroOr thay hồ sơ nhưng giữ trường của preset cũ', () => {
    const spec = heroOr({ id: 'preset-cu', name: 'Preset cũ', weapon: 'rifle', colors: { metal: '#c9d6ff' } });
    expect(spec.id).toBe(HEROES[0].id);
    expect(spec.weapon).toBe(HEROES[0].weapon);
    expect(spec.colors?.metal).toBe('#c9d6ff');
  });
});

describe('vẽ nhân vật', () => {
  it('vẽ được cả 100 nhân vật ở ba dáng, không lỗi', () => {
    const ctx = stubCtx();
    for (const hero of HEROES) {
      for (const pose of ['idle', 'run', 'attack'] as const) {
        expect(() => drawAnimeChar(ctx, hero, 100, 200, 160, { pose, facing: 'right', t: 0.3, cache: false })).not.toThrow();
      }
    }
  });
});
