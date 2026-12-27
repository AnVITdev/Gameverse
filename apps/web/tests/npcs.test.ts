import { describe, expect, it } from 'vitest';
import {
  NPCS, NPC_COUNT, NPC_GAMES, NPC_BY_GAME, npcsForGame, npcForGame, getNpc, NPC_GAME_LABEL,
} from '../src/characters/npc';
import { HAIR_STYLES, OUTFIT_STYLES, ACCESSORY_STYLES, drawAnimeChar } from '../src/engine/animeChar';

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

describe('1000 nhân vật phụ', () => {
  it('có đúng 1000 người, id và tên đều riêng', () => {
    expect(NPC_COUNT).toBe(1000);
    expect(NPCS).toHaveLength(1000);
    expect(new Set(NPCS.map((n) => n.id)).size).toBe(1000);
    expect(new Set(NPCS.map((n) => n.name)).size).toBe(1000);
  });

  it('chia đều cho 30 game, mỗi game ít nhất 30 người', () => {
    expect(NPC_GAMES).toHaveLength(30);
    expect(Object.keys(NPC_BY_GAME)).toHaveLength(30);
    for (const game of NPC_GAMES) {
      const list = npcsForGame(game);
      expect(list.length).toBeGreaterThanOrEqual(30);
      expect(NPC_GAME_LABEL[game]?.length ?? 0).toBeGreaterThan(1);
      for (const n of list) expect(n.game).toBe(game);
    }
    expect(NPCS.reduce((sum, n) => sum + 1, 0)).toBe(1000);
  });

  it('mỗi hồ sơ có kiểu tóc, trang phục, phụ kiện và màu hợp lệ', () => {
    for (const n of NPCS) {
      expect(HAIR_STYLES).toContain(n.hairStyle);
      expect(OUTFIT_STYLES).toContain(n.outfitStyle);
      expect(ACCESSORY_STYLES).toContain(n.accessory);
      expect(n.level).toBeGreaterThanOrEqual(1);
      for (const value of Object.values(n.colors)) expect(String(value)).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('lấy nhân vật theo game luôn trả về người của game đó', () => {
    const a = npcForGame('moba', 0);
    expect(a.game).toBe('moba');
    expect(npcForGame('moba', 9999).game).toBe('moba');
    expect(getNpc('npc-0001')?.name).toBe(NPCS[0].name);
  });

  it('vẽ thử 60 người ở ba dáng, không lỗi', () => {
    const ctx = stubCtx();
    for (const npc of NPCS.filter((_, i) => i % 17 === 0)) {
      for (const pose of ['idle', 'run', 'attack'] as const) {
        expect(() => drawAnimeChar(ctx, npc, 50, 100, 80, { pose, facing: 'right', t: 0.4, cache: false })).not.toThrow();
      }
    }
  });
});
