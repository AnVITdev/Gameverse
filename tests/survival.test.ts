import { describe, expect, it } from 'vitest';
import {
  HALF, FIGHTER_R, PLAYER_HP, BOT_HP, BOTS, WEAPONS, ZONE_RADII, ZONE_WAIT, ZONE_SHRINK, ZONE_DPS0, ZONE_DPS_STEP,
  newGame, aliveCount, nearestEnemy, aimAngle, advanceZone, stepGame, zoneDamage, rankLabel, rankStars, SurvivalState,
} from '../src/games/survival/logic';

const idle = { mx: 0, my: 0, shoot: false };

function rngFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function plain(): SurvivalState {
  const s = newGame(rngFrom(7));
  // tắt vòng bo và làm máy đứng yên để test từng phần
  s.zone.done = true;
  s.zone.r = 99999;
  return s;
}

describe('survival — setup', () => {
  it('starts with the player, 7 bots, full hp and the first zone', () => {
    const s = newGame(rngFrom(1));
    expect(s.fighters.length).toBe(BOTS + 1);
    expect(aliveCount(s)).toBe(8);
    expect(s.fighters[0].bot).toBe(false);
    expect(s.fighters[0].hp).toBe(PLAYER_HP);
    expect(s.fighters[0].x).toBe(0);
    expect(s.fighters.filter((f) => f.bot).every((f) => f.hp === BOT_HP && f.alive)).toBe(true);
    expect(s.zone.r).toBe(ZONE_RADII[0]);
    expect(s.over).toBe(false);
    expect(s.kills).toBe(0);
    expect(WEAPONS.length).toBe(4);
    expect(WEAPONS.every((w) => w.cd > 0 && w.range > 0 && w.dmg > 0)).toBe(true);
  });

  it('aim helpers pick angles and nearest targets', () => {
    expect(aimAngle(0, 0, 10, 0)).toBeCloseTo(0);
    expect(aimAngle(0, 0, 0, 10)).toBeCloseTo(Math.PI / 2);
    const s = plain();
    const p = s.fighters[0];
    p.x = 0; p.y = 0;
    s.fighters[1].x = 300; s.fighters[1].y = 0;
    s.fighters[2].x = 0; s.fighters[2].y = 100;
    for (let i = 3; i < s.fighters.length; i++) s.fighters[i].x = 5000;
    expect(nearestEnemy(s, p, 800)?.id).toBe(2);
    expect(nearestEnemy(s, p, 200)?.id).toBe(2);
    expect(nearestEnemy(s, p, 80)).toBeNull();
  });
});

describe('survival — zone', () => {
  it('waits, then shrinks on schedule and stops at the final radius', () => {
    const s = newGame(rngFrom(2));
    const z = s.zone;
    for (let i = 0; i < ZONE_WAIT * 10 - 1; i++) advanceZone(z, 0.1);
    expect(z.shrinking).toBe(false);
    expect(z.r).toBe(ZONE_RADII[0]);
    advanceZone(z, 0.15);
    expect(z.shrinking).toBe(true);
    advanceZone(z, ZONE_SHRINK / 2);
    expect(z.r).toBeLessThan(ZONE_RADII[0]);
    expect(z.r).toBeGreaterThan(ZONE_RADII[1]);
    advanceZone(z, ZONE_SHRINK);
    expect(z.r).toBe(ZONE_RADII[1]);
    expect(z.stage).toBe(1);
    expect(z.shrinking).toBe(false);
    let ups = 0;
    for (let i = 0; i < 100000 && !z.done; i++) if (advanceZone(z, 0.1)) ups++;
    expect(z.done).toBe(true);
    expect(z.r).toBe(ZONE_RADII[ZONE_RADII.length - 1]);
    expect(ups).toBe(ZONE_RADII.length - 2);
    expect(advanceZone(z, 1)).toBe(false);
  });

  it('zone damage grows each stage and hurts everyone outside', () => {
    expect(zoneDamage(0)).toBe(ZONE_DPS0);
    expect(zoneDamage(1)).toBeCloseTo(ZONE_DPS0 + ZONE_DPS_STEP);
    expect(zoneDamage(4)).toBeGreaterThan(zoneDamage(0));
    const s = plain();
    s.zone.r = 500;
    s.fighters[0].x = 700; s.fighters[0].y = 0; // ngoài vòng
    for (let i = 1; i < s.fighters.length; i++) {
      s.fighters[i].alive = false;
    }
    const ev = stepGame(s, 0.5, idle, rngFrom(3));
    expect(ev.zoneHit).toBe(true);
    expect(s.fighters[0].hp).toBeCloseTo(PLAYER_HP - ZONE_DPS0 * 0.5);
  });

  it('the final zone kills stragglers so a round always ends', () => {
    const s = newGame(rngFrom(4));
    s.zone.stage = 4;
    s.zone.r = 40;
    s.zone.done = true;
    s.fighters[0].x = 0; s.fighters[0].y = 0;
    // đặt tất cả máy ra ngoài vòng, không cho bắn nhau
    for (let i = 1; i < s.fighters.length; i++) {
      s.fighters[i].x = 900 + i * 20;
      s.fighters[i].y = 0;
      s.fighters[i].hp = 5;
    }
    for (let i = 0; i < 200 && !s.over; i++) stepGame(s, 0.1, idle, rngFrom(5));
    expect(s.over).toBe(true);
    expect(s.won).toBe(true);
    expect(s.rank).toBe(1);
    expect(aliveCount(s)).toBe(1);
  });
});

describe('survival — shooting', () => {
  it('the player fires at the nearest target only while in range and respecting cooldown', () => {
    const s = plain();
    const p = s.fighters[0];
    for (let i = 1; i < s.fighters.length; i++) s.fighters[i].alive = false;
    const bot = s.fighters[1];
    bot.alive = true; bot.x = 400; bot.y = 0; bot.hp = 1000; bot.thinkT = 99; bot.cool = 99;
    // ra ngoài tầm
    const far = plain();
    for (let i = 1; i < far.fighters.length; i++) far.fighters[i].alive = false;
    far.fighters[1].alive = true; far.fighters[1].x = 5000; far.fighters[1].y = 0;
    const evFar = stepGame(far, 1 / 60, { mx: 0, my: 0, shoot: true }, rngFrom(9));
    expect(evFar.playerShot).toBe(false);
    expect(far.bullets.length).toBe(0);
    // trong tầm
    const ev = stepGame(s, 1 / 60, { mx: 0, my: 0, shoot: true }, rngFrom(9));
    expect(ev.playerShot).toBe(true);
    expect(s.bullets.length).toBe(1);
    expect(s.bullets[0].own).toBe(0);
    expect(s.bullets[0].vx).toBeGreaterThan(1000);
    // chưa hết hồi chiêu thì không bắn thêm
    const ev2 = stepGame(s, 1 / 60, { mx: 0, my: 0, shoot: true }, rngFrom(9));
    expect(ev2.playerShot).toBe(false);
    expect(s.bullets.length).toBe(1);
    // chờ hết hồi chiêu
    for (let i = 0; i < 30; i++) stepGame(s, 1 / 60, idle, rngFrom(9));
    const ev3 = stepGame(s, 1 / 60, { mx: 0, my: 0, shoot: true }, rngFrom(9));
    expect(ev3.playerShot).toBe(true);
    expect(p.cool).toBeGreaterThan(0);
  });

  it('a bullet damages the first enemy it touches, never its owner, and a kill drops loot', () => {
    const s = plain();
    // người chơi đứng xa, không bắn; chỉ còn shooter và victim
    s.fighters[0].x = -1400; s.fighters[0].y = -1400;
    const shooter = s.fighters[1];
    const victim = s.fighters[2];
    for (let i = 3; i < s.fighters.length; i++) s.fighters[i].alive = false;
    shooter.x = 0; shooter.y = 0; shooter.cool = 99; shooter.thinkT = 99;
    victim.x = 200; victim.y = 0; victim.hp = 10; victim.cool = 99; victim.thinkT = 99;
    s.bullets.push({ id: 99, own: shooter.id, x: 150, y: 0, vx: 1200, vy: 0, dmg: 14, life: 1, color: '#fff' });
    // đạn của chủ nhân đi qua chủ nhân không trúng
    s.bullets.push({ id: 100, own: shooter.id, x: 0, y: 0, vx: 0.0001, vy: 0, dmg: 14, life: 0.5, color: '#fff' });
    for (let i = 0; i < 10 && victim.alive; i++) stepGame(s, 1 / 60, idle, rngFrom(11));
    expect(victim.alive).toBe(false);
    expect(shooter.kills).toBe(1);
    expect(s.feed[0].text).toContain('hạ');
    expect(s.pickups.length).toBeGreaterThanOrEqual(0);
    // bắn thêm vài phát để chắc chắn có đồ rơi (52% thuốc, 34% súng)
    let drops = s.pickups.length;
    for (let seed = 1; seed < 30 && drops === 0; seed++) {
      const t = plain();
      t.fighters[0].x = -1400; t.fighters[0].y = -1400;
      for (let i = 3; i < t.fighters.length; i++) t.fighters[i].alive = false;
      t.fighters[1].x = 0; t.fighters[1].cool = 99; t.fighters[2].x = 100; t.fighters[2].hp = 1;
      t.bullets.push({ id: 1, own: 1, x: 80, y: 0, vx: 1200, vy: 0, dmg: 20, life: 1, color: '#fff' });
      for (let i = 0; i < 6 && t.fighters[2].alive; i++) stepGame(t, 1 / 60, idle, rngFrom(seed));
      drops = t.pickups.length;
    }
    expect(drops).toBeGreaterThan(0);
  });

  it('when the player is killed the round ends and the rank equals the survivors plus one', () => {
    const s = plain();
    for (let i = 1; i < s.fighters.length; i++) {
      s.fighters[i].alive = false;
      s.fighters[i].x = 5000;
    }
    const killer = s.fighters[1];
    killer.alive = true; killer.x = 200; killer.y = 0; killer.cool = 99; killer.thinkT = 99;
    s.fighters[0].hp = 5;
    s.bullets.push({ id: 3, own: 1, x: 180, y: 0, vx: -1200, vy: 0, dmg: 20, life: 1, color: '#fff' });
    let died = false;
    for (let i = 0; i < 20 && !died; i++) died = stepGame(s, 1 / 60, idle, rngFrom(12)).died;
    expect(died).toBe(true);
    expect(s.over).toBe(true);
    expect(s.won).toBe(false);
    expect(s.rank).toBe(2);
    const frozen = JSON.stringify(s);
    stepGame(s, 0.1, idle, rngFrom(12));
    expect(JSON.stringify(s)).toBe(frozen);
  });

  it('the player cannot walk past the world edge and moves at player speed', () => {
    const s = plain();
    // giữ một máy ở xa để ván đấu chưa kết thúc
    for (let i = 2; i < s.fighters.length; i++) s.fighters[i].alive = false;
    s.fighters[1].x = 1500; s.fighters[1].y = 1500; s.fighters[1].cool = 99;
    stepGame(s, 1, { mx: 1, my: 0, shoot: false }, rngFrom(3));
    expect(s.fighters[0].x).toBeGreaterThan(200);
    expect(s.fighters[0].x).toBeLessThanOrEqual(250);
    for (let i = 0; i < 20; i++) stepGame(s, 0.5, { mx: 1, my: 0, shoot: false }, rngFrom(3));
    expect(s.fighters[0].x).toBe(HALF);
  });
});

describe('survival — loot and bots', () => {
  it('medical kits heal up to max hp and guns upgrade the weapon', () => {
    const s = plain();
    // giữ một máy ở xa để ván đấu chưa kết thúc
    for (let i = 2; i < s.fighters.length; i++) s.fighters[i].alive = false;
    s.fighters[1].x = 1500; s.fighters[1].y = 1500; s.fighters[1].cool = 99; s.fighters[1].thinkT = 99;
    const p = s.fighters[0];
    p.hp = 40;
    s.pickups.push({ id: 50, kind: 'med', x: p.x + 10, y: p.y, t: 0 });
    const ev = stepGame(s, 1 / 60, idle, rngFrom(1));
    expect(ev.picked).toBe('med');
    expect(p.hp).toBe(75);
    expect(s.pickups.some((x) => x.id === 50)).toBe(false);
    s.pickups.push({ id: 51, kind: 'med', x: p.x, y: p.y, t: 0 });
    stepGame(s, 1 / 60, idle, rngFrom(1));
    expect(p.hp).toBe(PLAYER_HP);
    s.pickups.push({ id: 52, kind: 'med', x: p.x, y: p.y, t: 0 });
    stepGame(s, 1 / 60, idle, rngFrom(1));
    expect(p.hp).toBe(PLAYER_HP);
    s.pickups.push({ id: 53, kind: 'gun', x: p.x, y: p.y, t: 0 });
    const ev2 = stepGame(s, 1 / 60, idle, rngFrom(1));
    expect(ev2.picked).toBe('gun');
    expect(p.weapon).toBe(1);
    p.weapon = WEAPONS.length - 1;
    s.pickups.push({ id: 54, kind: 'gun', x: p.x, y: p.y, t: 0 });
    stepGame(s, 1 / 60, idle, rngFrom(1));
    expect(p.weapon).toBe(WEAPONS.length - 1);
  });

  it('bots outside the zone run toward the centre', () => {
    const s = plain();
    s.fighters[0].alive = false;
    for (let i = 2; i < s.fighters.length; i++) s.fighters[i].alive = false;
    s.zone.r = 300;
    s.zone.done = true;
    const b = s.fighters[1];
    b.x = 800; b.y = 0; b.thinkT = 99; b.cool = 99;
    const d0 = Math.hypot(b.x, b.y);
    for (let i = 0; i < 30; i++) stepGame(s, 1 / 60, idle, rngFrom(3));
    expect(Math.hypot(b.x, b.y)).toBeLessThan(d0);
    expect(b.x).toBeLessThan(800);
  });

  it('a shotgun fires several pellets and the player hit event fires when a bullet lands', () => {
    const s = plain();
    const p = s.fighters[0];
    p.weapon = 3; // súng săn
    for (let i = 2; i < s.fighters.length; i++) s.fighters[i].alive = false;
    const bot = s.fighters[1];
    bot.x = 120; bot.y = 0; bot.hp = 100; bot.cool = 99; bot.thinkT = 99;
    const rng = rngFrom(21);
    let hit = false;
    stepGame(s, 1 / 60, { mx: 0, my: 0, shoot: true }, rng);
    expect(s.bullets.length).toBe(5);
    for (let i = 0; i < 20 && !hit; i++) hit = stepGame(s, 1 / 60, idle, rng).playerHit;
    expect(hit).toBe(true);
    expect(bot.hp).toBeLessThan(100);
  });

  it('a full seeded round always ends and keeps state sane', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const rng = rngFrom(seed * 97);
      const s = newGame(rng);
      let steps = 0;
      while (!s.over && steps < 60 * 400) {
        // người chơi đi lang thang và bắn liên tục
        const mx = Math.cos(steps * 0.01 + seed);
        const my = Math.sin(steps * 0.013 + seed);
        stepGame(s, 1 / 30, { mx, my, shoot: true }, rng);
        steps++;
      }
      expect(s.over).toBe(true);
      expect(s.rank).toBeGreaterThanOrEqual(1);
      expect(s.rank).toBeLessThanOrEqual(8);
      expect(s.fighters.every((f) => f.hp <= f.maxHp && f.x >= -HALF && f.x <= HALF && f.y >= -HALF && f.y <= HALF)).toBe(true);
      expect(s.bullets.every((b) => Number.isFinite(b.x) && Number.isFinite(b.y))).toBe(true);
      expect(s.zone.r).toBeGreaterThanOrEqual(ZONE_RADII[ZONE_RADII.length - 1]);
      if (s.won) {
        expect(s.rank).toBe(1);
        expect(aliveCount(s)).toBe(1);
      }
    }
  });

  it('rank helper returns stars and labels', () => {
    expect(rankStars(1)).toBe(3);
    expect(rankStars(3)).toBe(2);
    expect(rankStars(5)).toBe(1);
    expect(rankStars(8)).toBe(0);
    expect(rankLabel(1)).not.toBe(rankLabel(8));
  });
});
