import { describe, expect, it } from 'vitest';
import {
  ARENA, createRun, step, applyUpgrade, rollChoices, xpForLevel, drainEvents, runScore, UPGRADES,
} from '../src/games/action/roguelike/logic';

describe('roguelike — setup and movement', () => {
  it('starts at the arena center with base stats', () => {
    const s = createRun();
    expect(s.player.x).toBe(ARENA.w / 2);
    expect(s.player.y).toBe(ARENA.h / 2);
    expect(s.player.hp).toBe(100);
    expect(s.player.level).toBe(1);
    expect(s.phase).toBe('play');
    expect(s.enemies.length).toBe(0);
  });

  it('moves the player with input and stops at the arena border', () => {
    const s = createRun();
    const x0 = s.player.x;
    for (let i = 0; i < 20; i++) step(s, 1 / 60, { dx: 1, dy: 0 });
    expect(s.player.x).toBeGreaterThan(x0 + 30);
    for (let i = 0; i < 600; i++) step(s, 1 / 60, { dx: 1, dy: 0 });
    expect(s.player.x).toBeLessThanOrEqual(ARENA.w - 16);
  });

  it('normalizes diagonal input so it is not faster', () => {
    const a = createRun();
    const b = createRun();
    for (let i = 0; i < 30; i++) { step(a, 1 / 60, { dx: 1, dy: 0 }); step(b, 1 / 60, { dx: 1, dy: 1 }); }
    const da = Math.hypot(a.player.x - ARENA.w / 2, a.player.y - ARENA.h / 2);
    const db = Math.hypot(b.player.x - ARENA.w / 2, b.player.y - ARENA.h / 2);
    expect(db).toBeCloseTo(da, 0);
  });
});

describe('roguelike — spawning, combat, gems', () => {
  it('spawns enemies over time', () => {
    const s = createRun();
    for (let i = 0; i < 120; i++) step(s, 1 / 60, { dx: 0, dy: 0 });
    expect(s.enemies.length).toBeGreaterThanOrEqual(1);
  });

  it('auto-fires at an enemy in range and damages it', () => {
    const s = createRun();
    s.spawnT = 999;
    s.enemies.push({ id: 99, x: s.player.x + 120, y: s.player.y, hp: 100, maxHp: 100, speed: 0, dmg: 5, radius: 15, boss: false, hitT: 0, slowT: 0 });
    let hits = 0;
    for (let i = 0; i < 60; i++) { step(s, 1 / 60, { dx: 0, dy: 0 }); hits += drainEvents(s).filter((e) => e === 'hit').length; }
    expect(hits).toBeGreaterThan(0);
    expect(s.enemies[0].hp).toBeLessThan(100);
  });

  it('killing an enemy drops a gem, and picking it up gives XP', () => {
    const s = createRun();
    s.spawnT = 999;
    s.player.magnet = 400;
    s.enemies.push({ id: 99, x: s.player.x + 60, y: s.player.y, hp: 1, maxHp: 1, speed: 0, dmg: 5, radius: 15, boss: false, hitT: 0, slowT: 0 });
    for (let i = 0; i < 60; i++) step(s, 1 / 60, { dx: 0, dy: 0 });
    expect(s.kills).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 60; i++) step(s, 1 / 60, { dx: 0, dy: 0 });
    expect(s.player.xp + (s.phase === 'levelup' ? 1 : 0)).toBeGreaterThan(0);
  });

  it('reaching xpNext opens the level-up screen with 3 choices', () => {
    const s = createRun();
    s.spawnT = 999;
    s.player.xpNext = 2;
    s.player.magnet = 400;
    s.enemies.push({ id: 99, x: s.player.x + 40, y: s.player.y, hp: 1, maxHp: 1, speed: 0, dmg: 5, radius: 15, boss: false, hitT: 0, slowT: 0 });
    for (let i = 0; i < 90 && s.phase === 'play'; i++) step(s, 1 / 60, { dx: 0, dy: 0 });
    expect(s.player.level).toBeGreaterThanOrEqual(2);
    if (s.phase === 'levelup') expect(s.choices.length).toBe(3);
  });
});

describe('roguelike — upgrades and end states', () => {
  it('rollChoices returns 3 unique upgrades', () => {
    const s = createRun();
    const c = rollChoices(s, () => 0.1);
    expect(c.length).toBe(3);
    expect(new Set(c.map((x) => x.id)).size).toBe(3);
    for (const u of c) expect(UPGRADES.some((d) => d.id === u.id)).toBe(true);
  });

  it('applies each upgrade effect and returns to play', () => {
    const s = createRun();
    s.phase = 'levelup';
    s.pendingLevels = 1;
    const dmg0 = s.player.dmg;
    expect(applyUpgrade(s, 'dmg', () => 0.2)).toBe(true);
    expect(s.player.dmg).toBeCloseTo(dmg0 * 1.25, 5);
    expect(s.phase).toBe('play');

    s.phase = 'levelup'; s.pendingLevels = 1;
    const b0 = s.player.bolts;
    applyUpgrade(s, 'bolts', () => 0.2);
    expect(s.player.bolts).toBe(b0 + 1);

    s.phase = 'levelup'; s.pendingLevels = 1;
    const cd0 = s.player.attackCd;
    applyUpgrade(s, 'cd', () => 0.2);
    expect(s.player.attackCd).toBeLessThan(cd0);

    s.phase = 'levelup'; s.pendingLevels = 1;
    s.player.hp = 30;
    applyUpgrade(s, 'hp', () => 0.2);
    expect(s.player.maxHp).toBe(125);
    expect(s.player.hp).toBe(125);

    s.phase = 'levelup'; s.pendingLevels = 1;
    s.player.hp = 20;
    applyUpgrade(s, 'heal', () => 0.2);
    expect(s.player.hp).toBeGreaterThan(20);

    s.phase = 'levelup'; s.pendingLevels = 1;
    const sp0 = s.player.speed;
    applyUpgrade(s, 'speed', () => 0.2);
    expect(s.player.speed).toBeGreaterThan(sp0);

    s.phase = 'levelup'; s.pendingLevels = 1;
    const m0 = s.player.magnet;
    applyUpgrade(s, 'magnet', () => 0.2);
    expect(s.player.magnet).toBeGreaterThan(m0);
  });

  it('keeps the level-up screen open while more levels are pending', () => {
    const s = createRun();
    s.phase = 'levelup';
    s.pendingLevels = 2;
    applyUpgrade(s, 'dmg', () => 0.3);
    expect(s.phase).toBe('levelup');
    expect(s.choices.length).toBe(3);
  });

  it('loses the run when the player dies', () => {
    const s = createRun();
    s.spawnT = 999;
    s.player.hp = 5;
    s.enemies.push({ id: 99, x: s.player.x + 8, y: s.player.y, hp: 999, maxHp: 999, speed: 0, dmg: 20, radius: 15, boss: false, hitT: 0, slowT: 0 });
    for (let i = 0; i < 60 && s.phase === 'play'; i++) step(s, 1 / 60, { dx: 0, dy: 0 });
    expect(s.phase).toBe('over');
    expect(drainEvents(s)).toContain('over');
    expect(runScore(s)).toBeGreaterThanOrEqual(0);
  });

  it('spawns a boss on the boss timer', () => {
    const s = createRun();
    s.bossT = 0.05;
    for (let i = 0; i < 6; i++) step(s, 1 / 60, { dx: 0, dy: 0 });
    expect(s.enemies.some((e) => e.boss)).toBe(true);
  });

  it('xp requirement grows with level', () => {
    expect(xpForLevel(1)).toBe(10);
    expect(xpForLevel(2)).toBeGreaterThan(xpForLevel(1));
    expect(xpForLevel(5)).toBeGreaterThan(xpForLevel(4));
  });
});
