import { describe, it, expect } from 'vitest';
import {
  createGame, step, clickHit, buyUpgrade, upgradeCost, upgradeLevel, clickDamage, dps, baseDps, goldMult,
  monsterFor, spawnMonster, isBossStage, drainEvents, gameScore, BOSS_EVERY, CRIT_MULT, IdleState,
} from '../src/games/arcade/idle/logic';

const noCrit = () => 0.9; // rng cao -> không chí mạng
const alwaysCrit = () => 0.0;

describe('idle — khởi tạo và quái', () => {
  it('bắt đầu tầng 1, vàng 0, quái có máu, 4 nâng cấp', () => {
    const s = createGame();
    expect(s.stage).toBe(1);
    expect(s.gold).toBe(0);
    expect(s.totalGold).toBe(0);
    expect(s.monster.hp).toBeGreaterThan(0);
    expect(s.monster.hp).toBe(s.monster.maxHp);
    expect(s.monster.boss).toBe(false);
    expect(s.upgrades.length).toBe(4);
    expect([s.upgrades[0].id, s.upgrades[1].id, s.upgrades[2].id, s.upgrades[3].id]).toEqual(['sword', 'aura', 'boots', 'crown']);
  });

  it('máu quái tăng theo tầng', () => {
    expect(monsterFor(2).hp).toBeGreaterThan(monsterFor(1).hp);
    expect(monsterFor(5).hp).toBeGreaterThan(monsterFor(4).hp);
  });

  it('mỗi tầng 10 là trùm, máu và vàng nhiều hơn', () => {
    expect(isBossStage(BOSS_EVERY)).toBe(true);
    expect(isBossStage(BOSS_EVERY - 1)).toBe(false);
    const boss = monsterFor(BOSS_EVERY);
    expect(boss.boss).toBe(true);
    expect(boss.hp).toBeGreaterThan(monsterFor(BOSS_EVERY - 1).hp * 2);
    expect(boss.gold).toBeGreaterThan(monsterFor(BOSS_EVERY - 1).gold * 2);
    expect(spawnMonster(BOSS_EVERY).boss).toBe(true);
  });
});

describe('idle — tự đánh và chém tay', () => {
  it('step giảm máu quái theo DPS', () => {
    const s = createGame();
    const before = s.monster.hp;
    step(s, 1, noCrit);
    expect(before - s.monster.hp).toBeCloseTo(dps(s), 4);
  });

  it('chém tay gây sát thương và tăng số lần click', () => {
    const s = createGame();
    const before = s.monster.hp;
    const dmg = clickHit(s, noCrit);
    expect(dmg).toBe(clickDamage(s));
    expect(before - s.monster.hp).toBeCloseTo(dmg, 5);
    expect(s.clicks).toBe(1);
  });

  it('chí mạng nhân sát thương theo CRIT_MULT', () => {
    const s = createGame();
    const dmg = clickHit(s, alwaysCrit);
    expect(dmg).toBeCloseTo(clickDamage(s) * CRIT_MULT, 5);
    expect(drainEvents(s)).toContain('clickcrit');
  });

  it('click khi quái còn máu 0 không gây thêm', () => {
    const s = createGame();
    s.monster.hp = 1;
    clickHit(s, noCrit);
    expect(s.monster.hp).toBeGreaterThan(0);
    expect(s.stage).toBe(2);
  });

  it('hạ quái nhận vàng, tăng tầng và sinh quái mới đầy máu', () => {
    const s = createGame();
    const gold = s.monster.gold;
    s.monster.hp = 1;
    clickHit(s, noCrit);
    expect(s.stage).toBe(2);
    expect(s.kills).toBe(1);
    expect(s.gold).toBe(gold);
    expect(s.totalGold).toBe(gold);
    expect(s.monster.hp).toBe(s.monster.maxHp);
    const ev = drainEvents(s);
    expect(ev).toContain('kill');
  });

  it('step đủ lâu thì tự hạ quái, không bị kẹt', () => {
    const s = createGame();
    for (let i = 0; i < 120; i++) step(s, 0.5, noCrit);
    expect(s.kills).toBeGreaterThan(0);
    expect(s.stage).toBe(s.kills + 1);
  });

  it('step với dt lớn không làm máu âm và vẫn tự đánh tiếp', () => {
    const s = createGame();
    for (let i = 0; i < 20; i++) step(s, 100, noCrit);
    expect(s.monster.hp).toBeGreaterThan(0);
    expect(s.monster.hp).toBeLessThanOrEqual(s.monster.maxHp);
    expect(s.stage).toBeGreaterThan(1);
  });
});

describe('idle — nâng cấp', () => {
  it('không đủ vàng thì không mua được', () => {
    const s = createGame();
    expect(buyUpgrade(s, 'sword')).toBe(false);
    expect(upgradeLevel(s, 'sword')).toBe(0);
  });

  it('mua được thì trừ vàng, tăng cấp và tăng giá', () => {
    const s = createGame();
    s.gold = 1000;
    const c0 = upgradeCost(s, 'sword');
    expect(buyUpgrade(s, 'sword')).toBe(true);
    expect(upgradeLevel(s, 'sword')).toBe(1);
    expect(s.gold).toBe(1000 - c0);
    expect(upgradeCost(s, 'sword')).toBeGreaterThan(c0);
    expect(drainEvents(s)).toContain('upgrade');
  });

  it('kiếm sắc tăng sát thương click', () => {
    const s = createGame();
    const d0 = clickDamage(s);
    s.gold = 99999;
    buyUpgrade(s, 'sword');
    expect(clickDamage(s)).toBeGreaterThan(d0);
  });

  it('hào quang tăng DPS; giày gió nhân DPS; vương miện nhân vàng', () => {
    const s = createGame();
    s.gold = 99999;
    const d0 = baseDps(s), a0 = dps(s), g0 = goldMult(s);
    buyUpgrade(s, 'aura');
    expect(baseDps(s)).toBeGreaterThan(d0);
    buyUpgrade(s, 'boots');
    expect(dps(s)).toBeGreaterThan(baseDps(s));
    expect(dps(s)).toBeGreaterThan(a0);
    buyUpgrade(s, 'crown');
    expect(goldMult(s)).toBeGreaterThan(g0);
    expect(goldMult(s)).toBeCloseTo(1.15, 5);
  });

  it('vương miện làm vàng nhận khi hạ quái nhiều hơn', () => {
    const a = createGame();
    const b = createGame();
    b.gold = 99999;
    buyUpgrade(b, 'crown');
    b.gold = 0;
    a.monster.hp = 1; b.monster.hp = 1;
    clickHit(a, noCrit); clickHit(b, noCrit);
    expect(b.totalGold).toBeGreaterThan(a.totalGold);
  });

  it('điểm số tăng khi hạ quái và mua nâng cấp không làm giảm điểm', () => {
    const s = createGame();
    const before = gameScore(s);
    s.monster.hp = 1;
    clickHit(s, noCrit);
    expect(gameScore(s)).toBeGreaterThan(before);
    s.gold = 999999;
    const sc = gameScore(s);
    buyUpgrade(s, 'aura');
    expect(gameScore(s)).toBeGreaterThanOrEqual(sc);
  });
});
