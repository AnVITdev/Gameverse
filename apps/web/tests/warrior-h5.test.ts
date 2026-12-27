import { describe, expect, it } from 'vitest';
import {
  ARENA_L, ARENA_R, PLAYER_MAXHP, PLAYER_ATK, DASH_SPEED, DASH_CD, RAGE_MAX, RAGE_ON_HIT, RAGE_ON_KILL, COMBO_MULT,
  ULT_RADIUS, ULT_MULT, WAVE_CLEAR_GOLD, WAVES, UPGRADES, ENEMY_DEFS,
  newRun, stepWarrior, startWave, nextWave, createEnemy, buyUpgrade, upgradeCost, snapshotRun, resumeRun, recalc,
  rankName, WarriorState, Enemy, EnemyKind, StepIn, StepEvents,
} from '../src/games/flagship/warrior-h5/logic';

const idle: StepIn = { left: false, right: false, jump: false, atk: false, dash: false, ult: false };
const press = (o: Partial<StepIn>): StepIn => ({ ...idle, ...o });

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

/** sân đấu trống: không có địch, giữ một mục trong hàng đợi ở xa để đợt chưa kết thúc */
function arena(seed = 7): WarriorState {
  const s = newRun(rngFrom(seed));
  s.spawnQ = [{ kind: 'grunt', t: 9999 }];
  s.enemies = [];
  s.waveT = 1;
  return s;
}

/** thêm địch đứng yên (stagger dài) để test từng phần */
function dummy(s: WarriorState, kind: EnemyKind, x: number, over: Partial<Enemy> = {}): Enemy {
  const e = createEnemy(s, { kind, t: 0 }, rngFrom(99));
  Object.assign(e, { x, state: 'stagger', t: 99, atkCd: 99, facing: x < s.player.x ? 1 : -1 }, over);
  s.enemies.push(e);
  return e;
}

function run(s: WarriorState, frames: number, inp: StepIn, rng: () => number, dt = 1 / 60): StepEvents[] {
  const out: StepEvents[] = [];
  for (let i = 0; i < frames; i++) out.push(stepWarrior(s, dt, inp, rng));
  return out;
}

describe('warrior-h5 — setup', () => {
  it('starts wave 1 with full hp, 3 scheduled grunts and rank 1', () => {
    const s = newRun(rngFrom(1));
    expect(s.wave).toBe(1);
    expect(s.phase).toBe('fight');
    expect(s.wavesCleared).toBe(0);
    expect(s.rank).toBe(1);
    expect(s.player.hp).toBe(PLAYER_MAXHP);
    expect(s.player.maxHp).toBe(PLAYER_MAXHP);
    expect(s.player.atk).toBe(PLAYER_ATK);
    expect(s.player.gold).toBe(0);
    expect(s.enemies.length).toBe(0);
    expect(s.spawnQ.length).toBe(3);
    expect(s.spawnQ.every((sp) => sp.kind === 'grunt')).toBe(true);
    expect(s.spawnQ[0].t).toBeLessThanOrEqual(s.spawnQ[1].t);
    expect(s.spawnQ[1].t).toBeLessThanOrEqual(s.spawnQ[2].t);
    expect(WAVES.length).toBe(6);
    expect(WAVES[2].spawns.some((sp) => sp.kind === 'boss')).toBe(true);
    expect(WAVES[5].spawns.some((sp) => sp.kind === 'boss' && (sp.hp ?? 0) > 500)).toBe(true);
    expect(UPGRADES.map((u) => u.id)).toEqual(['atk', 'hp', 'heal']);
    expect(rankName(1)).not.toBe(rankName(6));
  });

  it('spawns queued enemies on schedule at the arena edges', () => {
    const s = newRun(rngFrom(2));
    const rng = rngFrom(2);
    run(s, 12, idle, rng); // 0.2s → chưa tới 0.3s
    expect(s.enemies.length).toBe(0);
    run(s, 12, idle, rng); // 0.4s → 1 địch
    expect(s.enemies.length).toBe(1);
    expect(s.enemies[0].state).toBe('spawn');
    const e = s.enemies[0];
    expect([ARENA_L + 30, ARENA_R - 30]).toContain(e.x);
    expect(e.hp).toBe(ENEMY_DEFS.grunt.hp);
    run(s, 60 * 4, idle, rng);
    expect(s.enemies.length).toBe(3);
  });

  it('steps do nothing outside the fight phase', () => {
    const s = arena();
    s.phase = 'rest';
    const x0 = s.player.x;
    const ev = stepWarrior(s, 0.5, press({ right: true, atk: true }), rngFrom(1));
    expect(ev.attack).toBe(false);
    expect(s.player.x).toBe(x0);
    s.phase = 'over';
    expect(stepWarrior(s, 0.5, idle, rngFrom(1)).attack).toBe(false);
  });
});

describe('warrior-h5 — movement', () => {
  it('moves at player speed, turns to face the direction and stops at the walls', () => {
    const s = arena();
    const p = s.player;
    p.x = 600;
    run(s, 30, press({ right: true }), rngFrom(3)); // 0.5s → 150px
    expect(p.x).toBeCloseTo(750, 0);
    expect(p.facing).toBe(1);
    run(s, 30, press({ left: true }), rngFrom(3));
    expect(p.x).toBeCloseTo(600, 0);
    expect(p.facing).toBe(-1);
    p.x = ARENA_L + 10;
    run(s, 60, press({ left: true }), rngFrom(3));
    expect(p.x).toBe(ARENA_L);
    p.x = ARENA_R - 10;
    run(s, 60, press({ right: true }), rngFrom(3));
    expect(p.x).toBe(ARENA_R);
  });

  it('jumps and lands under gravity', () => {
    const s = arena();
    const p = s.player;
    const ev = stepWarrior(s, 1 / 60, press({ jump: true }), rngFrom(4));
    expect(ev.jumped).toBe(true);
    expect(p.y).toBeGreaterThan(0);
    expect(p.vy).toBeGreaterThan(0);
    let maxY = p.y;
    let landed = false;
    for (let i = 0; i < 120; i++) {
      run(s, 1, idle, rngFrom(4));
      maxY = Math.max(maxY, p.y);
      if (p.y === 0 && p.vy === 0) { landed = true; break; }
    }
    expect(maxY).toBeGreaterThan(60);
    expect(landed).toBe(true);
    // không nhảy được lần nữa khi đang ở trên không
    const s2 = arena();
    s2.player.y = 100;
    s2.player.vy = 200;
    expect(stepWarrior(s2, 1 / 60, press({ jump: true }), rngFrom(4)).jumped).toBe(false);
  });
});

describe('warrior-h5 — combo attack', () => {
  it('chains three swings with rising damage and resets after the combo window', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    const rng = rngFrom(5);
    const e1 = dummy(s, 'brute', p.x + 80, { hp: 1000, maxHp: 1000 });
    let ev = stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    expect(ev.attack).toBe(true);
    expect(ev.attackStep).toBe(0);
    expect(ev.attack).toBe(true);
    expect(s.swings).toBe(1);
    // chờ đòn 1 trúng + kết thúc
    const evs1 = run(s, 16, idle, rng);
    expect(evs1.some((x) => x.hit)).toBe(true);
    expect(e1.hp).toBeCloseTo(1000 - p.atk * COMBO_MULT[0]);
    // đòn 2
    ev = stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    expect(ev.attackStep).toBe(1);
    const evs2 = run(s, 16, idle, rng);
    expect(evs2.some((x) => x.hit)).toBe(true);
    expect(e1.hp).toBeCloseTo(1000 - p.atk * (COMBO_MULT[0] + COMBO_MULT[1]));
    // đòn 3: nặng, có hit-stop + rung màn
    ev = stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    expect(ev.attackStep).toBe(2);
    const evs3 = run(s, 30, idle, rng);
    expect(evs3.some((x) => x.heavyHit)).toBe(true);
    expect(e1.hp).toBeCloseTo(1000 - p.atk * (COMBO_MULT[0] + COMBO_MULT[1] + COMBO_MULT[2]));
    expect(s.hitStop).toBe(0);
    // quá cửa sổ combo thì quay về đòn 1
    run(s, 30, idle, rng);
    ev = stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    expect(ev.attackStep).toBe(0);
  });

  it('a swing hits enemies in front within range once per swing, and never enemies behind', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    p.facing = 1;
    const front = dummy(s, 'brute', p.x + 90, { hp: 500, maxHp: 500 });
    const far = dummy(s, 'brute', p.x + 400, { hp: 500, maxHp: 500 });
    const behind = dummy(s, 'brute', p.x - 60, { hp: 500, maxHp: 500 });
    const rng = rngFrom(6);
    stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    let hits = 0;
    for (let i = 0; i < 20; i++) if (stepWarrior(s, 1 / 60, idle, rng).hit) hits++;
    expect(hits).toBe(1);
    expect(front.hp).toBeLessThan(500);
    expect(far.hp).toBe(500);
    expect(behind.hp).toBe(500);
    // đổi hướng: đánh sang trái trúng con phía sau
    run(s, 40, idle, rng);
    p.facing = -1;
    stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    run(s, 20, idle, rng);
    expect(behind.hp).toBeLessThan(500);
    expect(front.hp).toBeLessThan(500);
  });

  it('rage builds on hit and kill, and a full-rage ultimate hits everything nearby', () => {
    const s = arena();
    const p = s.player;
    p.x = 600;
    const rng = rngFrom(7);
    const near1 = dummy(s, 'grunt', p.x + 80, { hp: 20, maxHp: 20 });
    const near2 = dummy(s, 'grunt', p.x - 140, { hp: 70, maxHp: 300 });
    const far = dummy(s, 'grunt', p.x + ULT_RADIUS + 120, { hp: 300, maxHp: 300 });
    p.rage = 0;
    stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    for (let i = 0; i < 20 && !near1.dead; i++) {
      stepWarrior(s, 1 / 60, idle, rng);
      if (near1.dead) s.drops.length = 0;
    }
    expect(near1.dead).toBe(true);
    expect(p.rage).toBe(RAGE_ON_HIT + RAGE_ON_KILL);
    // chưa đủ nộ thì không dùng được
    let ev = stepWarrior(s, 1 / 60, press({ ult: true }), rng);
    expect(ev.ult).toBe(false);
    p.rage = RAGE_MAX;
    ev = stepWarrior(s, 1 / 60, press({ ult: true }), rng);
    expect(ev.ult).toBe(true);
    expect(p.rage).toBe(0);
    expect(p.iframeT).toBeGreaterThan(0);
    expect(near2.dead).toBe(true);
    expect(far.hp).toBe(300);
    expect(s.shake).toBeGreaterThan(0.4);
    expect(s.hitStop).toBeGreaterThan(0);
    // nộ vẫn không đủ nếu chỉ vừa chớm đầy
    p.rage = RAGE_MAX - 1;
    run(s, 20, idle, rng);
    expect(stepWarrior(s, 1 / 60, press({ ult: true }), rng).ult).toBe(false);
    // nộ tối đa không vượt quá 100
    p.rage = 95;
    dummy(s, 'grunt', p.x + 70, { hp: 10, maxHp: 10 });
    stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    run(s, 20, idle, rng);
    expect(p.rage).toBeLessThanOrEqual(RAGE_MAX);
  });
});

describe('warrior-h5 — dash i-frames', () => {
  it('dashes forward with invulnerability frames, blocks damage, then goes on cooldown', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    p.facing = 1;
    const rng = rngFrom(8);
    const e = dummy(s, 'grunt', p.x + 70, { state: 'windup', action: 'melee', t: 0.02 });
    let ev = stepWarrior(s, 1 / 60, press({ dash: true }), rng);
    expect(ev.dashed).toBe(true);
    expect(p.iframeT).toBeGreaterThan(0.25);
    expect(p.dashCd).toBeCloseTo(DASH_CD, 1);
    const x0 = p.x;
    ev = stepWarrior(s, 1 / 60, press({ dash: false }), rng);
    expect(p.x - x0).toBeCloseTo(DASH_SPEED / 60, 0);
    // đòn của địch rơi vào lúc i-frame → bị né, không mất máu
    run(s, 6, idle, rng);
    expect(e.state).toBe('recover');
    expect(p.hp).toBe(PLAYER_MAXHP);
    // hết i-frame thì đòn sau trúng bình thường
    p.x = e.x - 60;
    p.iframeT = 0;
    p.dashT = 0;
    e.state = 'windup'; e.action = 'melee'; e.t = 0.01; e.atkCd = 0;
    ev = stepWarrior(s, 1 / 60, idle, rng);
    expect(ev.hurt).toBe(true);
    expect(p.hp).toBeLessThan(PLAYER_MAXHP);
  });

  it('cannot dash twice in a row before the cooldown ends', () => {
    const s = arena();
    const p = s.player;
    const rng = rngFrom(9);
    expect(stepWarrior(s, 1 / 60, press({ dash: true }), rng).dashed).toBe(true);
    // trong lúc lướt, bấm lại không kích hoạt
    const evs = run(s, 8, press({ dash: true }), rng);
    expect(evs.some((e) => e.dashed)).toBe(false);
    // chờ hồi xong
    run(s, Math.ceil(DASH_CD * 60) + 2, idle, rng);
    expect(stepWarrior(s, 1 / 60, press({ dash: true }), rng).dashed).toBe(true);
  });

  it('dashing in a direction turns the player that way', () => {
    const s = arena();
    const p = s.player;
    p.facing = 1;
    stepWarrior(s, 1 / 60, press({ dash: true, left: true }), rngFrom(10));
    expect(p.facing).toBe(-1);
  });
});

describe('warrior-h5 — enemies', () => {
  it('a grunt chases, winds up, then hurts the player when in reach', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    const rng = rngFrom(11);
    const e = dummy(s, 'grunt', 900, { state: 'chase', t: 0, atkCd: 0 });
    const x0 = e.x;
    run(s, 20, idle, rng);
    expect(e.x).toBeLessThan(x0);
    expect(e.facing).toBe(-1);
    // cho tới khi đánh trúng
    let hurt = false;
    let windupSeen = false;
    for (let i = 0; i < 60 * 6 && !hurt; i++) {
      const ev = stepWarrior(s, 1 / 60, idle, rng);
      if (e.state === 'windup') windupSeen = true;
      if (ev.hurt) hurt = true;
    }
    expect(windupSeen).toBe(true);
    expect(hurt).toBe(true);
    expect(p.hp).toBe(PLAYER_MAXHP - ENEMY_DEFS.grunt.dmg);
  });

  it('jumping above a melee strike avoids the damage', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    const rng = rngFrom(12);
    const e = dummy(s, 'grunt', p.x + 60, { state: 'windup', action: 'melee', t: 0.01, atkCd: 0 });
    p.y = 80;
    p.vy = 0;
    const ev = stepWarrior(s, 1 / 60, idle, rng);
    expect(ev.blocked).toBe(true);
    expect(ev.hurt).toBe(false);
    expect(p.hp).toBe(PLAYER_MAXHP);
    expect(e.state).toBe('recover');
    // chạm đất mà đòn vẫn còn thì ăn đòn
    const s2 = arena();
    s2.player.x = 500;
    dummy(s2, 'grunt', 560, { state: 'windup', action: 'melee', t: 0.01, atkCd: 0 });
    const ev2 = stepWarrior(s2, 1 / 60, idle, rngFrom(12));
    expect(ev2.hurt).toBe(true);
  });

  it('a heavy third hit staggers an enemy and interrupts its wind-up', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    const rng = rngFrom(13);
    const e = dummy(s, 'brute', p.x + 80, { state: 'windup', action: 'melee', t: 5, hp: 500, maxHp: 500 });
    p.combo = 1;
    p.comboNext = 0.3;
    stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    expect(p.combo).toBe(2);
    run(s, 20, idle, rng);
    expect(e.state).toBe('stagger');
    expect(e.hp).toBeLessThan(500);
  });

  it('an archer keeps its distance, shoots an arrow, and the arrow hurts the player', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    const rng = rngFrom(14);
    const a = dummy(s, 'archer', 800, { state: 'chase', t: 0, atkCd: 0 });
    let shot = false;
    for (let i = 0; i < 90 && !shot; i++) shot = stepWarrior(s, 1 / 60, idle, rng).enemyShot;
    expect(shot).toBe(true);
    expect(s.projectiles.length).toBe(1);
    let hurt = false;
    for (let i = 0; i < 120 && !hurt; i++) hurt = stepWarrior(s, 1 / 60, idle, rng).hurt;
    expect(hurt).toBe(true);
    expect(p.hp).toBe(PLAYER_MAXHP - ENEMY_DEFS.archer.dmg);
    // ở quá gần thì cung thủ lùi ra xa
    const s2 = arena();
    s2.player.x = 500;
    const a2 = dummy(s2, 'archer', 560, { state: 'chase', t: 0, atkCd: 99 });
    run(s2, 120, idle, rngFrom(15));
    expect(a2.x).toBeGreaterThan(560);
    expect(Math.abs(a2.x - s2.player.x)).toBeGreaterThan(200);
  });

  it('the boss runs a slam → charge → summon pattern and enrages at half hp', () => {
    const s = arena();
    s.wave = 3;
    startWave(s, rngFrom(16));
    const rng = rngFrom(16);
    // chỉ giữ boss trong hàng đợi và cho nó xuất hiện ngay
    s.spawnQ = s.spawnQ.filter((sp) => sp.kind === 'boss');
    s.spawnQ[0].t = 0;
    const p = s.player;
    p.x = 500;
    let ev = stepWarrior(s, 1 / 60, idle, rng);
    expect(ev.bossSpawn).toBe(true);
    expect(s.enemies.length).toBe(1);
    const boss = s.enemies[0];
    expect(boss.boss).toBe(true);
    expect(boss.name).toBe('Thủ Lĩnh Cướp');
    expect(boss.maxHp).toBe(Math.round(ENEMY_DEFS.boss.hp * (1 + 2 * 0.07)));
    // chuyển sang chase ngay
    boss.state = 'chase';
    boss.t = 0;
    boss.atkCd = 0;
    boss.x = p.x + 160;
    // pattern 0: đập đất
    ev = stepWarrior(s, 1 / 60, idle, rng);
    expect(boss.state).toBe('windup');
    expect(boss.action).toBe('slam');
    expect(boss.pattern).toBe(1);
    let hurt = false;
    for (let i = 0; i < 90 && !hurt; i++) hurt = stepWarrior(s, 1 / 60, idle, rng).hurt;
    expect(hurt).toBe(true);
    expect(boss.state).toBe('recover');
    // pattern 1: lao húc
    boss.x = p.x + 260;
    boss.state = 'chase';
    boss.t = 0;
    boss.atkCd = 0;
    stepWarrior(s, 1 / 60, idle, rng);
    expect(boss.action).toBe('charge');
    let charging = false;
    let chargeHurt = false;
    for (let i = 0; i < 120 && !chargeHurt; i++) {
      const e = stepWarrior(s, 1 / 60, idle, rng);
      if (boss.state === 'charge') charging = true;
      if (e.hurt) chargeHurt = true;
    }
    expect(charging).toBe(true);
    expect(chargeHurt).toBe(true);
    expect(boss.pattern).toBe(2);
    // pattern 2: gọi đệ
    p.hp = p.maxHp;
    boss.x = p.x + 300;
    boss.state = 'chase';
    boss.t = 0;
    boss.atkCd = 0;
    stepWarrior(s, 1 / 60, idle, rng);
    expect(boss.action).toBe('summon');
    const before = s.enemies.length;
    for (let i = 0; i < 60 && s.enemies.length === before; i++) stepWarrior(s, 1 / 60, idle, rng);
    expect(s.enemies.length).toBe(before + 2);
    expect(boss.summoned).toBe(true);
    expect(s.enemies.filter((e) => e.kind === 'grunt').length).toBe(2);
    // dưới 50% máu thì nổi giận, nhanh hơn
    boss.state = 'stagger';
    boss.t = 99;
    boss.atkCd = 99;
    s.enemies.forEach((e) => { if (e !== boss) e.hp = 0; });
    s.enemies = s.enemies.filter((e) => e === boss);
    const sp0 = boss.speed;
    boss.hp = Math.floor(boss.maxHp * 0.52);
    p.x = boss.x - 80;
    p.facing = 1;
    p.rage = RAGE_MAX;
    const evUlt = stepWarrior(s, 1 / 60, press({ ult: true }), rng);
    expect(evUlt.ult).toBe(true);
    expect(boss.hp).toBeLessThanOrEqual(boss.maxHp * 0.5);
    expect(boss.enraged).toBe(true);
    expect(boss.speed).toBeGreaterThan(sp0);
  });

  it('the final boss replaces the first boss with a stronger Ma Vương', () => {
    const s = arena();
    s.wave = WAVES.length;
    startWave(s, rngFrom(17));
    s.spawnQ = s.spawnQ.filter((sp) => sp.kind === 'boss');
    s.spawnQ[0].t = 0;
    run(s, 4, idle, rngFrom(17));
    const boss = s.enemies[0];
    expect(boss.name).toBe('Ma Vương Hắc Ám');
    expect(boss.maxHp).toBe(760);
  });
});

describe('warrior-h5 — waves, loot, upgrades, save', () => {
  it('clearing a wave heals, pays gold, opens the rest phase and nextWave starts the next one', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    p.hp = 60;
    s.spawnQ = [];
    const rng = rngFrom(18);
    dummy(s, 'grunt', p.x + 70, { hp: 1, maxHp: 1, state: 'stagger', t: 99, atkCd: 99 });
    stepWarrior(s, 1 / 60, press({ atk: true }), rng);
    // đòn trúng ở khoảng 0.05s; sau khi địch chết thì hết đợt
    let cleared = false;
    for (let i = 0; i < 30 && !cleared; i++) cleared = stepWarrior(s, 1 / 60, idle, rng).waveCleared;
    expect(cleared).toBe(true);
    expect(s.phase).toBe('rest');
    expect(s.wavesCleared).toBe(1);
    expect(s.kills).toBe(1);
    expect(s.enemies.length).toBe(0);
    expect(p.gold).toBeGreaterThanOrEqual(WAVE_CLEAR_GOLD);
    expect(p.hp).toBeGreaterThan(60);
    expect(p.hp).toBeLessThanOrEqual(p.maxHp);
    // đồ rơi vẫn còn để nhặt ở đợt sau: dọn sạch khi vào đợt mới
    expect(nextWave(s, rng)).toBe(true);
    expect(s.wave).toBe(2);
    expect(s.phase).toBe('fight');
    expect(s.spawnQ.length).toBe(WAVES[1].spawns.length);
    expect(s.drops.length).toBe(0);
    expect(s.enemies.length).toBe(0);
  });

  it('clearing the last wave wins the run and stops the simulation', () => {
    const s = arena();
    s.wave = WAVES.length;
    s.wavesCleared = WAVES.length - 1;
    s.spawnQ = [];
    const ev = stepWarrior(s, 1 / 60, idle, rngFrom(19));
    expect(ev.waveCleared).toBe(true);
    expect(s.phase).toBe('win');
    expect(s.wavesCleared).toBe(WAVES.length);
    expect(stepWarrior(s, 1 / 60, press({ right: true }), rngFrom(19)).waveCleared).toBe(false);
    expect(nextWave(s)).toBe(false);
  });

  it('dying ends the run with the over phase', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    p.hp = 5;
    dummy(s, 'grunt', 560, { state: 'windup', action: 'melee', t: 0.01, atkCd: 0 });
    const ev = stepWarrior(s, 1 / 60, idle, rngFrom(20));
    expect(ev.hurt).toBe(true);
    expect(ev.died).toBe(true);
    expect(p.hp).toBe(0);
    expect(s.phase).toBe('over');
  });

  it('kills drop gold, healing and rage orbs that the player collects', () => {
    const s = arena();
    const p = s.player;
    p.x = 500;
    const rng = rngFrom(21);
    const e = dummy(s, 'grunt', p.x + 240, { hp: 1, maxHp: 1 });
    // chạy tới sát rồi chém cho tới khi chết
    let killed = false;
    for (let i = 0; i < 150 && !killed; i++) {
      if (e.x - p.x > 85) stepWarrior(s, 1 / 60, press({ right: true }), rng);
      else killed = stepWarrior(s, 1 / 60, press({ atk: true }), rng).killed;
    }
    expect(killed).toBe(true);
    expect(e.dead).toBe(true);
    expect(s.drops.some((d) => d.kind === 'gold' && d.value === ENEMY_DEFS.grunt.gold)).toBe(true);
    // đi quanh để nhặt hết đồ
    const gold0 = p.gold;
    for (let i = 0; i < 200 && s.drops.length > 0; i++) {
      const d = s.drops[0];
      stepWarrior(s, 1 / 60, press({ left: d.x < p.x - 20, right: d.x > p.x + 20 }), rng);
    }
    expect(p.gold).toBeGreaterThan(gold0);
    // hồi máu và nộ từ đồ
    p.hp = 40;
    p.rage = 0;
    s.drops.push({ id: 7001, kind: 'heal', x: p.x, value: 30, t: 0 });
    expect(stepWarrior(s, 1 / 60, idle, rng).pickup).toBe('heal');
    expect(p.hp).toBeGreaterThanOrEqual(70);
    s.drops.push({ id: 7002, kind: 'rage', x: p.x, value: 25, t: 0 });
    expect(stepWarrior(s, 1 / 60, idle, rng).pickup).toBe('rage');
    expect(p.rage).toBeGreaterThanOrEqual(25);
    // đồ quá hạn tự biến mất
    s.drops.push({ id: 7003, kind: 'gold', x: 1500, value: 5, t: 0 });
    for (let i = 0; i < 60 * 20 && s.drops.length > 0; i++) stepWarrior(s, 0.2, idle, rng);
    expect(s.drops.length).toBe(0);
  });

  it('upgrades cost gold, scale in price, and raise the fighter tier', () => {
    const s = arena();
    const p = s.player;
    // không mua được khi chưa qua đợt
    expect(buyUpgrade(s, 'atk')).toBe(false);
    s.phase = 'rest';
    p.gold = 180;
    expect(upgradeCost(s, 'atk')).toBe(50);
    expect(buyUpgrade(s, 'atk')).toBe(true);
    expect(p.up.atk).toBe(1);
    expect(p.gold).toBe(130);
    expect(p.atk).toBe(PLAYER_ATK + 6);
    expect(upgradeCost(s, 'atk')).toBe(100);
    expect(buyUpgrade(s, 'atk')).toBe(true);
    expect(p.up.atk).toBe(2);
    expect(p.gold).toBe(30);
    // thiếu tiền
    expect(upgradeCost(s, 'atk')).toBe(150);
    expect(buyUpgrade(s, 'atk')).toBe(false);
    expect(p.gold).toBe(30);
    // nâng giáp: +30 máu, hồi đầy
    p.gold = 100;
    p.hp = 20;
    expect(buyUpgrade(s, 'hp')).toBe(true);
    expect(p.up.hp).toBe(1);
    expect(p.maxHp).toBe(PLAYER_MAXHP + 30);
    expect(p.hp).toBe(p.maxHp);
    expect(upgradeCost(s, 'hp')).toBe(80);
    // bình máu hồi 50% và không tăng cấp
    p.gold = 200;
    p.hp = 30;
    const healCost = upgradeCost(s, 'heal');
    expect(buyUpgrade(s, 'heal')).toBe(true);
    expect(p.gold).toBe(200 - healCost);
    expect(p.hp).toBe(30 + Math.round(p.maxHp * 0.5));
    expect(p.up.hp).toBe(1);
    // bậc chiến binh tăng theo nâng cấp và số đợt đã qua: (1 + 2 + 1) / 4 = 1 → bậc 2
    s.wavesCleared = 1;
    recalc(s);
    expect(s.rank).toBe(2);
    expect(rankName(s.rank).length).toBeGreaterThan(0);
  });

  it('snapshot and resume keep progress across sessions', () => {
    const s = arena();
    s.phase = 'rest';
    s.wave = 2;
    s.wavesCleared = 2;
    s.kills = 9;
    s.player.gold = 123;
    s.player.up = { atk: 1, hp: 1 };
    recalc(s);
    s.player.hp = 77;
    const snap = snapshotRun(s);
    expect(snap.wave).toBe(3);
    const clone = JSON.parse(JSON.stringify(snap));
    const r = resumeRun(clone, rngFrom(22));
    expect(r.wave).toBe(3);
    expect(r.phase).toBe('fight');
    expect(r.player.gold).toBe(123);
    expect(r.player.up).toEqual({ atk: 1, hp: 1 });
    expect(r.kills).toBe(9);
    expect(r.wavesCleared).toBe(2);
    expect(r.player.maxHp).toBe(PLAYER_MAXHP + 30);
    expect(r.player.hp).toBe(77);
    expect(r.spawnQ.length).toBe(WAVES[2].spawns.length);
    expect(r.rank).toBe(s.rank);
    // dữ liệu rác được kẹp lại an toàn
    const bad = resumeRun({ wave: 999, gold: -5, up: { atk: -3, hp: 2 }, hp: 9999, kills: -1, wavesCleared: -1 }, rngFrom(23));
    expect(bad.wave).toBe(WAVES.length);
    expect(bad.player.gold).toBe(0);
    expect(bad.player.up.atk).toBe(0);
    expect(bad.player.hp).toBeLessThanOrEqual(bad.player.maxHp);
  });

  it('a full auto-played run always terminates with sane state', () => {
    for (const seed of [1, 2, 3]) {
      let rng = rngFrom(seed * 131);
      const s = newRun(rng);
      let steps = 0;
      while (s.phase !== 'win' && s.phase !== 'over' && steps < 60 * 300) {
        const p = s.player;
        if (s.phase === 'rest') {
          buyUpgrade(s, 'atk');
          buyUpgrade(s, 'hp');
          buyUpgrade(s, 'heal');
          nextWave(s, rng);
          steps += 10;
          continue;
        }
        // chính sách đơn giản: đánh địch gần nhất, đỡ đòn bằng lướt
        let target: Enemy | null = null;
        for (const e of s.enemies) {
          if (!target || Math.abs(e.x - p.x) < Math.abs(target.x - p.x)) target = e;
        }
        const dx = target ? target.x - p.x : 0;
        const nearWindup = s.enemies.some((e) => e.state === 'windup' && Math.abs(e.x - p.x) < (e.boss ? 230 : 120))
          || s.projectiles.some((pr) => Math.abs(pr.x - p.x) < 70);
        const inp: StepIn = {
          left: dx < -70, right: dx > 70, jump: false,
          atk: !!target && Math.abs(dx) < 100,
          dash: nearWindup && p.dashCd <= 0,
          ult: p.rage >= RAGE_MAX,
        };
        stepWarrior(s, 1 / 30, inp, rng);
        steps++;
      }
      expect(steps).toBeLessThan(60 * 300);
      expect(['win', 'over']).toContain(s.phase);
      expect(Number.isFinite(s.player.x) && Number.isFinite(s.player.hp)).toBe(true);
      expect(s.player.x).toBeGreaterThanOrEqual(ARENA_L);
      expect(s.player.x).toBeLessThanOrEqual(ARENA_R);
      expect(s.player.hp).toBeLessThanOrEqual(s.player.maxHp);
      expect(s.player.rage).toBeGreaterThanOrEqual(0);
      expect(s.player.rage).toBeLessThanOrEqual(RAGE_MAX);
      for (const e of s.enemies) {
        expect(Number.isFinite(e.x) && Number.isFinite(e.hp)).toBe(true);
        expect(e.x).toBeGreaterThanOrEqual(ARENA_L - 1);
        expect(e.x).toBeLessThanOrEqual(ARENA_R + 1);
      }
      if (s.phase === 'win') expect(s.wavesCleared).toBe(WAVES.length);
    }
  });
});
