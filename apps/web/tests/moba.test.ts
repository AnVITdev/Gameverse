import { describe, it, expect } from 'vitest';
import {
  newMoba, stepMoba, castSkill, buyItem, applyDamage, playerUnit, bases, towers, champs,
  pointAt, buildLanes, emptyInput, ITEMS, WORLD, RED_BASE, BLUE_BASE, CHAMPS, ALL_KINDS,
} from '../src/games/flagship/moba/logic';

describe('moba — bản đồ & khởi tạo', () => {
  it('3 đường nối đúng hai căn cứ', () => {
    const lanes = buildLanes();
    for (const lane of ['top', 'mid', 'bot'] as const) {
      const p = lanes[lane];
      expect(p[0]).toEqual(RED_BASE);
      expect(p[p.length - 1]).toEqual(BLUE_BASE);
      expect(pointAt(p, 0)).toEqual(RED_BASE);
      expect(pointAt(p, 1)).toEqual(BLUE_BASE);
    }
  });

  it('tạo đủ nhà chính, 12 trụ, 4 bãi rừng, 6 tướng', () => {
    const s = newMoba(42);
    expect(s.units.filter((u) => u.kind === 'base')).toHaveLength(2);
    expect(towers(s)).toHaveLength(12);
    expect(s.units.filter((u) => u.kind === 'camp')).toHaveLength(4);
    expect(champs(s)).toHaveLength(6);
    expect(champs(s, 0)).toHaveLength(3);
    expect(champs(s, 1)).toHaveLength(3);
    expect(playerUnit(s).team).toBe(0);
    expect(playerUnit(s).lvl).toBe(1);
  });
});

describe('moba — lính & trụ', () => {
  it('lính tự sinh theo wave', () => {
    const s = newMoba(7);
    stepMoba(s, 0.05, emptyInput());
    for (let i = 0; i < 70; i++) stepMoba(s, 0.05, null);
    expect(s.units.filter((u) => u.kind === 'minion' && u.alive).length).toBeGreaterThanOrEqual(18);
    expect(s.waveN).toBe(1);
  });

  it('trụ bắn lính địch trong tầm', () => {
    const s = newMoba(7);
    const tower = towers(s, 0)[0];
    const victim = s.units.find((u) => u.kind === 'minion' && u.alive);
    expect(victim).toBeUndefined();
    const m = { ...tower, id: 9999, kind: 'minion' as const, team: 1 as const, x: tower.x + 50, y: tower.y, hp: 400, maxHp: 400, r: 11, range: 46, speed: 0, atk: 1, def: 0, wp: 1 };
    s.units.push(m);
    const before = m.hp;
    stepMoba(s, 0.05, null);
    expect(m.hp).toBeLessThan(before);
  });
});

describe('moba — kỹ năng & hồi chiêu', () => {
  it('Kiếm Sĩ Q gây sát thương diện rộng, tốn năng lượng và vào hồi chiêu', () => {
    const s = newMoba(1, 'kiem');
    const p = playerUnit(s);
    const enemy = champs(s, 1)[0];
    enemy.x = p.x + 40;
    enemy.y = p.y;
    const hp0 = enemy.hp;
    const mp0 = p.mp!;
    expect(castSkill(s, p, 0, enemy.x, enemy.y)).toBe(true);
    expect(enemy.hp).toBeLessThan(hp0);
    expect(p.mp!).toBeLessThan(mp0);
    expect(p.skills![0]).toBeGreaterThan(0);
    // đang hồi chiêu thì không dùng lại được
    expect(castSkill(s, p, 0, enemy.x, enemy.y)).toBe(false);
  });

  it('hồi chiêu giảm dần theo thời gian', () => {
    const s = newMoba(1, 'kiem');
    const p = playerUnit(s);
    castSkill(s, p, 2, 0, 0);
    const cd = p.skills![2];
    expect(cd).toBeGreaterThan(0);
    stepMoba(s, 0.05, null);
    for (let i = 0; i < 39; i++) stepMoba(s, 0.05, null);
    expect(p.skills![2]).toBeLessThan(cd);
  });

  it('Sát Thủ (tướng thứ 4): Q lao tới gây sát thương, E hồi máu + tăng tốc, W bắn phi tiêu xuyên', () => {
    expect(ALL_KINDS).toHaveLength(4);
    expect(CHAMPS.satthu.skills).toHaveLength(4);
    expect(Object.keys(CHAMPS).sort()).toEqual([...ALL_KINDS].sort());
    const s = newMoba(13, 'satthu');
    const p = playerUnit(s);
    expect(p.champ).toBe('satthu');
    p.mp = 999;
    const enemy = champs(s, 1)[0];
    enemy.x = p.x + 60;
    enemy.y = p.y;
    const hp0 = enemy.hp;
    // Q: Ám Ảnh
    expect(castSkill(s, p, 0, enemy.x, enemy.y)).toBe(true);
    expect(enemy.hp).toBeLessThan(hp0);
    // E: Ẩn Thân hồi máu + tăng tốc
    p.hp = 100;
    const before = p.hp;
    expect(castSkill(s, p, 2, p.x + 10, p.y)).toBe(true);
    expect(p.hp).toBeGreaterThan(before);
    expect(p.speedT).toBeGreaterThan(0);
    // W: Phi Tiêu tạo đạn xuyên
    const nProj = s.projectiles.length;
    p.skills![1] = 0;
    expect(castSkill(s, p, 1, enemy.x, enemy.y)).toBe(true);
    expect(s.projectiles.length).toBe(nProj + 1);
    expect(s.projectiles[s.projectiles.length - 1].pierce).toBe(true);
    // chọn Sát Thủ thì đồng đội không trùng tướng
    expect(s.units.filter((u) => u.kind === 'champ' && u.team === 0 && u.champ === 'satthu')).toHaveLength(1);
  });

  it('Pháp Sư R tạo thiên thạch gây sát thương vùng', () => {
    const s = newMoba(2, 'phap');
    const p = playerUnit(s);
    p.mp = 999;
    const enemy = champs(s, 1)[0];
    enemy.x = p.x + 200;
    enemy.y = p.y;
    const hp = enemy.hp;
    expect(castSkill(s, p, 3, enemy.x, enemy.y)).toBe(true);
    stepMoba(s, 0.05, null);
    expect(enemy.hp).toBeLessThan(hp);
  });
});

describe('moba — AI', () => {
  it('AI máu thấp rút về căn cứ', () => {
    const s = newMoba(3);
    const e = champs(s, 1)[0];
    e.x = 400;
    e.y = 900;
    e.hp = e.maxHp * 0.15;
    const d0 = Math.hypot(e.x - BLUE_BASE.x, e.y - BLUE_BASE.y);
    for (let i = 0; i < 40; i++) stepMoba(s, 0.05, null);
    expect(e.aiMode).toBe('retreat');
    const d1 = Math.hypot(e.x - BLUE_BASE.x, e.y - BLUE_BASE.y);
    expect(d1).toBeLessThan(d0);
  });

  it('mô phỏng 25 giây không NaN, mọi toạ độ trong bản đồ', () => {
    const s = newMoba(11);
    stepMoba(s, 0.05, emptyInput());
    for (let i = 0; i < 500; i++) stepMoba(s, 0.05, emptyInput());
    for (const u of s.units) {
      expect(Number.isFinite(u.x)).toBe(true);
      expect(Number.isFinite(u.y)).toBe(true);
      expect(u.x).toBeGreaterThanOrEqual(0);
      expect(u.x).toBeLessThanOrEqual(WORLD);
      expect(u.y).toBeGreaterThanOrEqual(0);
      expect(u.y).toBeLessThanOrEqual(WORLD);
    }
    // AI tướng đã ra khỏi căn cứ
    expect(champs(s, 1).some((c) => Math.hypot(c.x - BLUE_BASE.x, c.y - BLUE_BASE.y) > 120)).toBe(true);
  });
});

describe('moba — trang bị, hạ gục & thắng thua', () => {
  it('mua trang bị trừ vàng và tăng chỉ số', () => {
    const s = newMoba(5);
    const p = playerUnit(s);
    p.gold = 100;
    expect(buyItem(s, p, 0)).toBe(false);
    p.gold = 400;
    const atk = p.atk;
    expect(buyItem(s, p, 0)).toBe(true);
    expect(p.atk).toBe(atk + ITEMS[0].atk);
    expect(p.gold).toBe(100);
    expect(p.items).toHaveLength(1);
    expect(buyItem(s, p, 1)).toBe(false);
  });

  it('hạ tướng địch cộng kill, vàng và cho hồi sinh', () => {
    const s = newMoba(6);
    const p = playerUnit(s);
    const e = champs(s, 1)[0];
    const gold = p.gold!;
    applyDamage(s, e, 99999, p);
    expect(e.alive).toBe(false);
    expect(p.kills).toBe(1);
    expect(s.kills[0]).toBe(1);
    expect(p.gold!).toBeGreaterThan(gold);
    expect(e.respawn).toBeGreaterThan(0);
  });

  it('phá nhà chính địch thì thắng', () => {
    const s = newMoba(8);
    const p = playerUnit(s);
    const base = bases(s, 1);
    applyDamage(s, base, 99999, p);
    expect(s.winner).toBe(0);
  });
});
