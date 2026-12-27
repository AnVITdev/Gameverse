import { describe, it, expect } from 'vitest';
import {
  MAP, BOT_COUNT, BOT_HP, PLAYER_SPEED, CROUCH_MULT, SPRINT_MULT, STAMINA_MAX, AMMO_MAX,
  WEAPONS, ZONE_PHASES, PLAYER_R,
  newMatch, stepPubg, terrainAt, blockedObstacles, lineClear, magCapacity, spreadNow, recoilOf,
  noiseRadius, visionRadius, visibleToPlayer, aliveBots,
  PubgState, Bot, StepIn, StepEvents,
} from '../src/games/flagship/pubg/logic';

const IDLE: StepIn = { dx: 0, dy: 0, aim: 0, fire: false, sprint: false, crouch: false, reload: false, switchW: false, heal: false };
const NOEV: StepEvents = {
  shot: false, shotWeapon: null, hit: false, killed: false, killedName: '', hurt: false, died: false, won: false,
  reloadStart: false, reloadDone: false, switched: false, pickup: '', pickupLabel: '', zonePhase: false, healed: false,
  healStart: false, noAmmo: false, emptyHand: false, botShot: false, bulletWall: false,
};
const inp = (o: Partial<StepIn> = {}): StepIn => ({ ...IDLE, ...o });
const fixed = (v = 0.5) => () => v;

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sân trống: không vật cản, không loot, không địch, bo đã đóng băng (không siết, không sát thương). */
function plain(rng: () => number = fixed()): PubgState {
  const s = newMatch(rng);
  s.obstacles = [];
  s.loot = [];
  s.bots = [];
  s.bullets = [];
  s.pings = [];
  s.zone = { zi: 0, t: 0, shrinking: false, cx: 1200, cy: 1200, r: 5000, fx: 1200, fy: 1200, fr: 5000, tx: 1200, ty: 1200, tr: 5000, dps: 0, done: true };
  s.player.x = 1200;
  s.player.y = 1200;
  // lính canh ở góc bản đồ để trận đấu không tự kết thúc sớm
  addBot(s, 2300, 2300, { thinkT: 1e9, moveX: 2300, moveY: 2300 });
  return s;
}

function addBot(s: PubgState, x: number, y: number, o: Partial<Bot> = {}): Bot {
  const b: Bot = {
    id: s.nextId++, name: 'TestBot', x, y, hp: BOT_HP, maxHp: BOT_HP, aim: 0, weapon: null, mag: 0, ammo: 0, meds: 0,
    state: 'roam', thinkT: 99, moveX: x, moveY: y, moveT: 99, targetId: -1, heardX: x, heardY: y, alertT: 0,
    strafeDir: 1, strafeT: 99, coverX: x, coverY: y, coverT: 0, healT: 0, reloadT: 0, fireCd: 0, hitT: 0, dead: false, ...o,
  };
  s.bots.push(b);
  return b;
}

function run(s: PubgState, sec: number, i: StepIn, rng: () => number = fixed(), dt = 1 / 60): { ev: StepEvents; hits: number; killed: number; reloads: number; healed: number } {
  const acc = { ev: { ...NOEV }, hits: 0, killed: 0, reloads: 0, healed: 0 };
  const n = Math.round(sec / dt);
  for (let k = 0; k < n; k++) {
    const ev = stepPubg(s, dt, i, rng);
    for (const key of Object.keys(ev) as (keyof StepEvents)[]) {
      const v = ev[key];
      if (v === true) (acc.ev[key] as boolean) = true;
      else if (typeof v === 'string' && v) (acc.ev[key] as string) = v;
    }
    if (ev.hit) acc.hits++;
    if (ev.killed) acc.killed++;
    if (ev.reloadDone) acc.reloads++;
    if (ev.healed) acc.healed++;
  }
  return acc;
}

describe('pubg — bản đồ & khởi tạo', () => {
  it('newMatch tạo 1 người chơi + 15 máy, súng lục khởi đầu, bản đồ đủ vật cản & loot', () => {
    const s = newMatch(fixed());
    expect(s.phase).toBe('play');
    expect(s.bots.length).toBe(BOT_COUNT);
    expect(s.aliveAtStart).toBe(16);
    expect(aliveBots(s)).toBe(15);
    expect(s.player.slots[0]).toEqual({ id: 'pistol', mag: WEAPONS.pistol.magSize });
    expect(s.player.slots[1]).toBeNull();
    expect(s.player.ammo).toBe(36);
    expect(s.player.meds).toBe(1);
    expect(s.player.hp).toBe(100);
    expect(s.obstacles.length).toBeGreaterThanOrEqual(40);
    expect(s.loot.length).toBeGreaterThanOrEqual(40);
    expect(s.zone.r).toBe(1750);
    expect(s.zone.cx).toBe(1200);
    expect(s.zone.cy).toBe(1200);
    // không ai spawn trong vật cản
    expect(blockedObstacles(s.obstacles, s.player.x, s.player.y, PLAYER_R)).toBe(false);
    for (const b of s.bots) expect(blockedObstacles(s.obstacles, b.x, b.y, 16)).toBe(false);
  });

  it('terrainAt phân đúng 4 vùng địa hình', () => {
    expect(terrainAt(500, 500)).toBe('town');
    expect(terrainAt(1700, 1700)).toBe('armory');
    expect(terrainAt(600, 1140)).toBe('road');
    expect(terrainAt(1150, 600)).toBe('road');
    expect(terrainAt(80, 80)).toBe('meadow');
    expect(terrainAt(2300, 2300)).toBe('meadow');
  });

  it('thông số súng: bậc, tầm, sát thương, độ giật khác biệt rõ', () => {
    expect(WEAPONS.sniper.range).toBeGreaterThan(WEAPONS.ar.range);
    expect(WEAPONS.sniper.dmg).toBeGreaterThan(WEAPONS.ar.dmg);
    expect(WEAPONS.shotgun.pellets).toBe(8);
    expect(WEAPONS.smg.auto).toBe(true);
    expect(WEAPONS.pistol.auto).toBe(false);
    expect(WEAPONS.smg.rpm).toBeGreaterThan(WEAPONS.ar.rpm - 100);
    expect(WEAPONS.sniper.recoil).toBeGreaterThan(WEAPONS.smg.recoil);
    expect(WEAPONS.sniper.noise).toBeGreaterThan(WEAPONS.pistol.noise);
  });

  it('segRect / lineClear / blockedObstacles: vật cản chặn tầm nhìn và đường đạn', () => {
    const obs = [{ id: 1, kind: 'house' as const, x: 1000, y: 1000, w: 200, h: 200 }];
    expect(lineClear(obs, 900, 1100, 1300, 1100)).toBe(false);
    expect(lineClear(obs, 900, 800, 1300, 800)).toBe(true);
    expect(blockedObstacles(obs, 1100, 1100, 16)).toBe(true);
    expect(blockedObstacles(obs, 900, 1100, 16)).toBe(false);
  });
});

describe('pubg — di chuyển, stamina, tư thế', () => {
  it('đi bộ 1 giây đúng tốc độ, vật cản chặn không cho xuyên tường', () => {
    const s = plain();
    run(s, 1, inp({ dx: 1 }));
    expect(s.player.x).toBeCloseTo(1200 + PLAYER_SPEED, -1);

    const s2 = plain();
    s2.obstacles = [{ id: 1, kind: 'house', x: 1300, y: 1000, w: 200, h: 400 }];
    s2.player.x = 1250;
    run(s2, 1, inp({ dx: 1 }));
    expect(s2.player.x).toBeLessThanOrEqual(1300 - PLAYER_R + 0.5);
    expect(s2.player.x).toBeGreaterThan(1270);
  });

  it('chạy nước rút nhanh hơn và đốt stamina; hết stamina thì tự dừng chạy', () => {
    const walk = plain();
    run(walk, 0.5, inp({ dx: 1 }));
    const walkX = walk.player.x - 1200;

    const s = plain();
    run(s, 0.5, inp({ dx: 1, sprint: true }));
    const sprintX = s.player.x - 1200;
    expect(sprintX).toBeGreaterThan(walkX * 1.3);
    expect(sprintX).toBeCloseTo(PLAYER_SPEED * SPRINT_MULT * 0.5, 0);
    expect(s.player.stamina).toBeLessThan(STAMINA_MAX);
    expect(s.player.sprinting).toBe(true);

    s.player.x = 1200;
    run(s, 5, inp({ dx: 1, sprint: true }));
    expect(s.player.stamina).toBeLessThanOrEqual(25);
    expect(s.player.sprinting).toBe(false);
    expect(s.player.stamina).toBeGreaterThan(0);

    const before = s.player.stamina;
    run(s, 1, inp());
    expect(s.player.stamina).toBeGreaterThan(before + 10);
  });

  it('cúi người đi chậm hơn và giảm độ toả', () => {
    const s = plain();
    run(s, 1, inp({ dx: 1, crouch: true }));
    expect(s.player.x - 1200).toBeCloseTo(PLAYER_SPEED * CROUCH_MULT, 0);
    expect(s.player.crouch).toBe(true);
    const stand = plain();
    const def = WEAPONS.ar;
    expect(spreadNow(s.player, def)).toBeLessThan(spreadNow(stand.player, def));
  });
});

describe('pubg — bắn, đạn đạo, độ giật, phụ kiện', () => {
  it('súng lục bán tự động: giữ cò chỉ bắn 1 phát', () => {
    const s = plain();
    const r = run(s, 1, inp({ fire: true, aim: 0 }));
    expect(r.ev.shot).toBe(true);
    expect(r.ev.shotWeapon).toBe('pistol');
    expect(s.player.shots).toBe(1);
    expect(s.player.slots[0]!.mag).toBe(11);
    expect(s.bullets.length).toBeLessThanOrEqual(1);
  });

  it('tiểu liên tự động: giữ cò bắn liên tiếp theo nhịp rpm', () => {
    const s = plain();
    s.player.slots[0] = { id: 'smg', mag: 30 };
    const r = run(s, 0.5, inp({ fire: true, aim: 0 }));
    expect(s.player.shots).toBeGreaterThanOrEqual(5);
    expect(s.player.shots).toBeLessThanOrEqual(7);
    expect(s.player.slots[0]!.mag).toBe(30 - s.player.shots);
    expect(r.ev.shot).toBe(true);
  });

  it('độ giật: mỗi phát tăng bloom, có trần, tự dịu khi ngừng bắn; báng súng giảm giật', () => {
    const s = plain();
    s.player.slots[0] = { id: 'smg', mag: 30 };
    run(s, 0.1, inp({ fire: true, aim: 0 })); // 1 phát
    const b1 = s.player.bloom;
    expect(b1).toBeGreaterThan(0);
    expect(b1).toBeCloseTo(WEAPONS.smg.recoil, 5);
    run(s, 0.6, inp({ fire: true, aim: 0 }));
    expect(s.player.bloom).toBeLessThanOrEqual(WEAPONS.smg.bloomMax + 1e-9);
    expect(s.player.bloom).toBeGreaterThan(b1);
    run(s, 1, inp());
    expect(s.player.bloom).toBeLessThan(1e-6);

    const plainP = plain().player;
    const gripP = plain().player;
    gripP.attach.grip = true;
    expect(spreadNow(gripP, WEAPONS.ar)).toBeLessThan(spreadNow(plainP, WEAPONS.ar));
    expect(recoilOf(gripP, WEAPONS.ar)).toBeLessThan(recoilOf(plainP, WEAPONS.ar));
  });

  it('đạn có độ toả: hệ số ngẫu nhiên khác nhau cho góc đạn khác nhau', () => {
    const s = plain();
    s.player.slots[0] = { id: 'smg', mag: 30 };
    // rng = 0 → lệch trái tối đa; rng = 1 → lệch phải tối đa
    run(s, 0.02, inp({ fire: true, aim: 0 }), fixed(0));
    const left = Math.atan2(s.bullets[0].vy, s.bullets[0].vx);
    const s2 = plain();
    s2.player.slots[0] = { id: 'smg', mag: 30 };
    run(s2, 0.02, inp({ fire: true, aim: 0 }), fixed(0.999));
    const right = Math.atan2(s2.bullets[0].vy, s2.bullets[0].vx);
    expect(left).toBeLessThan(0);
    expect(right).toBeGreaterThan(0);
    expect(Math.abs(left)).toBeLessThanOrEqual(WEAPONS.smg.spread + 0.001);
  });

  it('đạn bay có tốc độ và tầm xa: trúng địch trong tầm, hết tầm thì biến mất', () => {
    const s = plain();
    const b = addBot(s, 1200 + 200, 1200, { hp: 80 });
    s.player.aim = 0;
    const r = run(s, 0.3, inp({ fire: true }), fixed(0.5));
    expect(r.hits).toBe(1);
    expect(b.hp).toBe(80 - WEAPONS.pistol.dmg);
    expect(s.player.hits).toBe(1);

    const s2 = plain();
    const far = addBot(s2, 1200 + 700, 1200, { hp: 80 });
    s2.player.aim = 0;
    const r2 = run(s2, 1, inp({ fire: true }), fixed(0.5));
    expect(r2.hits).toBe(0);
    expect(far.hp).toBe(80);
    expect(s2.bullets.length).toBe(0);
  });

  it('viên đạn bị tường chặn, không xuyên vật cản', () => {
    const s = plain();
    s.obstacles = [{ id: 1, kind: 'crate', x: 1300, y: 1150, w: 80, h: 100 }];
    const b = addBot(s, 1500, 1200, { hp: 80 });
    s.player.aim = 0;
    const r = run(s, 1, inp({ fire: true }), fixed(0.5));
    expect(r.ev.bulletWall).toBe(true);
    expect(r.hits).toBe(0);
    expect(b.hp).toBe(80);
  });

  it('súng săn bắn 8 viên đạn đạn tỏa, sát thương cộng dồn khi đứng sát', () => {
    const s = plain();
    s.player.slots[0] = { id: 'shotgun', mag: 2 };
    const b = addBot(s, 1200 + 60, 1200, { hp: 80 });
    s.player.aim = 0;
    run(s, 0.2, inp({ fire: true }), fixed(0.5));
    expect(b.hp).toBeLessThan(80 - WEAPONS.shotgun.dmg); // nhiều mảnh trúng
    expect(s.player.slots[0]!.mag).toBe(1);
  });

  it('phụ kiện: băng mở rộng, giảm thanh, ống ngắm, báng súng thay đổi chỉ số', () => {
    const p = plain().player;
    const pistol = WEAPONS.pistol;
    expect(magCapacity(p, pistol)).toBe(12);
    expect(magCapacity(p, WEAPONS.ar)).toBe(30);
    p.attach.extmag = true;
    expect(magCapacity(p, pistol)).toBe(Math.ceil(12 * 1.35));
    expect(magCapacity(p, WEAPONS.ar)).toBe(Math.ceil(30 * 1.35));
    p.attach.silencer = true;
    expect(noiseRadius(p, pistol)).toBeCloseTo(560 * 0.38, 4);
    expect(noiseRadius(p, pistol)).toBeLessThan(pistol.noise);
    expect(visionRadius(p)).toBe(520);
    p.attach.scope = true;
    expect(visionRadius(p)).toBe(720);
  });
});

describe('pubg — nạp đạn, đổi súng, hồi máu, nhặt đồ', () => {
  it('nạp đạn: R bắt đầu nạp, xong thì đầy băng và trừ đạn dự trữ', () => {
    const s = plain();
    s.player.slots[0]!.mag = 4;
    const first = stepPubg(s, 1 / 60, inp({ reload: true }));
    expect(first.reloadStart).toBe(true);
    expect(s.player.reloadT).toBeCloseTo(1.2, 5);
    const r = run(s, 1.3, inp());
    expect(r.reloads).toBe(1);
    expect(s.player.slots[0]!.mag).toBe(12);
    expect(s.player.ammo).toBe(36 - 8);
  });

  it('hết đạn trong băng thì tự nạp; hết sạch đạn thì báo noAmmo và không nạp', () => {
    const s = plain();
    s.player.slots[0]!.mag = 0;
    const ev = stepPubg(s, 1 / 60, inp({ fire: true }));
    expect(ev.reloadStart).toBe(true);
    expect(s.player.reloadT).toBeGreaterThan(0);

    const s2 = plain();
    s2.player.slots[0]!.mag = 0;
    s2.player.ammo = 0;
    const ev2 = stepPubg(s2, 1 / 60, inp({ fire: true }));
    expect(ev2.noAmmo).toBe(true);
    expect(s2.player.reloadT).toBe(0);
    expect(s2.player.shots).toBe(0);
  });

  it('đổi súng giữa 2 ô: Q chuyển qua lại, bắn bằng súng đang cầm', () => {
    const s = plain();
    s.player.slots[1] = { id: 'ar', mag: 30 };
    const ev = stepPubg(s, 1 / 60, inp({ switchW: true }));
    expect(ev.switched).toBe(true);
    expect(s.player.slot).toBe(1);
    run(s, 0.2, inp({ fire: true }), fixed(0.5));
    expect(s.player.shots).toBeGreaterThan(0);
    expect(s.player.ammo).toBe(36);
  });

  it('băng cứu thương hồi 45 máu sau 1,8 giây; bắn sẽ ngắt hồi máu', () => {
    const s = plain();
    s.player.hp = 40;
    const ev = stepPubg(s, 1 / 60, inp({ heal: true }));
    expect(ev.healStart).toBe(true);
    expect(s.player.healT).toBeCloseTo(1.8, 5);
    const r = run(s, 2, inp());
    expect(r.healed).toBe(1);
    expect(s.player.hp).toBe(85);
    expect(s.player.meds).toBe(0);

    const s2 = plain();
    s2.player.hp = 40;
    stepPubg(s2, 1 / 60, inp({ heal: true }));
    stepPubg(s2, 1 / 60, inp({ fire: true }));
    expect(s2.player.healT).toBe(0);
    run(s2, 2, inp());
    expect(s2.player.hp).toBe(40);
    expect(s2.player.meds).toBe(1);
  });

  it('nhặt loot: đạn, súng, giáp, phụ kiện vào túi người chơi', () => {
    const s = plain();
    const put = (kind: 'ammo' | 'weapon' | 'vest' | 'scope' | 'med', extra: object = {}) => {
      s.loot.push({ id: s.nextId++, kind, x: s.player.x + 8, y: s.player.y, taken: false, ...extra });
    };
    put('ammo', { n: 30 });
    let ev = stepPubg(s, 1 / 60, inp());
    expect(ev.pickup).toBe('ammo');
    expect(s.player.ammo).toBe(66);

    s.player.ammo = AMMO_MAX;
    put('ammo', { n: 30 });
    stepPubg(s, 1 / 60, inp());
    expect(s.player.ammo).toBe(AMMO_MAX);

    put('weapon', { weapon: 'ar' });
    ev = stepPubg(s, 1 / 60, inp());
    expect(ev.pickup).toBe('weapon');
    expect(ev.pickupLabel).toBe(WEAPONS.ar.name);
    expect(s.player.slots[1]).toEqual({ id: 'ar', mag: 30 });
    expect(s.player.slot).toBe(1);

    put('vest');
    ev = stepPubg(s, 1 / 60, inp());
    expect(ev.pickup).toBe('vest');
    expect(s.player.vest).toBe(1);

    put('scope');
    ev = stepPubg(s, 1 / 60, inp());
    expect(ev.pickup).toBe('scope');
    expect(s.player.attach.scope).toBe(true);

    s.player.meds = 0;
    put('med');
    stepPubg(s, 1 / 60, inp());
    expect(s.player.meds).toBe(1);
    expect(s.loot.every((l) => l.taken)).toBe(true);
  });
});

describe('pubg — AI nghe tiếng súng, tìm chỗ nấp, giao tranh', () => {
  it('tiếng súng không giảm thanh thu hút máy trong bán kính; có giảm thanh thì không', () => {
    const s = plain();
    const near = addBot(s, 1200 + 500, 1200, { hp: 80 });
    s.player.aim = 0;
    stepPubg(s, 1 / 60, inp({ fire: true }), fixed(0.5));
    expect(near.state).toBe('hunt');
    expect(near.alertT).toBeGreaterThan(6);
    expect(Math.abs(near.heardX - 1200)).toBeLessThanOrEqual(46);
    expect(s.pings.length).toBe(1);
    expect(s.pings[0].r).toBeCloseTo(WEAPONS.pistol.noise, 5);

    const s2 = plain();
    s2.player.attach.silencer = true;
    const far = addBot(s2, 1200 + 500, 1200, { hp: 80 });
    s2.player.aim = 0;
    stepPubg(s2, 1 / 60, inp({ fire: true }), fixed(0.5));
    expect(far.state).toBe('roam');
    expect(s2.pings[0].r).toBeCloseTo(WEAPONS.pistol.noise * 0.38, 5);

    const s3 = plain();
    const outside = addBot(s3, 1200 + 900, 1200, { hp: 80 });
    s3.player.aim = 0;
    stepPubg(s3, 1 / 60, inp({ fire: true }), fixed(0.5));
    expect(outside.state).toBe('roam');
  });

  it('máy trúng đòn, máu thấp thì chạy tìm chỗ nấp và hồi máu', () => {
    const s = plain();
    s.obstacles = [{ id: 1, kind: 'house', x: 1400, y: 900, w: 160, h: 200 }];
    const b = addBot(s, 1200 + 160, 1200, { hp: 26, meds: 1, weapon: 'pistol', mag: 12, ammo: 24, state: 'fight', targetId: 0, thinkT: 0, aim: Math.PI });
    s.player.aim = 0;
    const r = run(s, 0.4, inp({ fire: true }), fixed(0.5));
    expect(r.hits).toBeGreaterThanOrEqual(1);
    expect(b.dead).toBe(false);
    expect(b.state).toBe('cover');
    expect(b.coverT).toBeGreaterThan(0);
    expect(blockedObstacles(s.obstacles, b.coverX, b.coverY, 16)).toBe(false);

    // tới chỗ nấp rồi hồi máu
    b.x = b.coverX;
    b.y = b.coverY;
    const r2 = run(s, 2.2, inp(), fixed(0.5));
    expect(r2.ev.botShot).toBe(false);
    expect(b.hp).toBeGreaterThan(26);
    expect(b.meds).toBe(0);
  });

  it('máy thấy người chơi thì ngắm bắn bằng đạn thật, người chơi mất máu', () => {
    const s = plain();
    const b = addBot(s, 1200 + 250, 1200, { weapon: 'smg', mag: 30, ammo: 60, state: 'fight', targetId: 0, thinkT: 0, aim: Math.PI, strafeT: 99 });
    const r = run(s, 0.25, inp(), fixed(0.5));
    expect(r.ev.botShot).toBe(true);
    expect(b.mag).toBeLessThan(30);
    run(s, 0.6, inp(), fixed(0.5));
    expect(s.player.hp).toBeLessThan(100);
    expect(s.player.hurtT).toBeGreaterThanOrEqual(0);
  });

  it('giáp giảm sát thương đạn địch theo cấp', () => {
    const hit = (vest: number) => {
      const s = plain();
      s.player.vest = vest;
      addBot(s, 1200 + 200, 1200, { weapon: 'pistol', mag: 12, ammo: 24, state: 'fight', targetId: 0, thinkT: 0, aim: Math.PI, strafeT: 99 });
      run(s, 0.4, inp(), fixed(0.5));
      return 100 - s.player.hp;
    };
    const d0 = hit(0), d1 = hit(1), d2 = hit(2);
    expect(d0).toBeGreaterThan(0);
    expect(d1).toBeCloseTo(d0 * 0.75, 4);
    expect(d2).toBeCloseTo(d0 * 0.55, 4);
  });

  it('máy đấu nhau: bắn hạ đối thủ và ghi vào kill-feed, không tính cho người chơi', () => {
    const s = plain();
    const a = addBot(s, 1200, 1200, { name: 'Sói Đêm', weapon: 'pistol', mag: 12, ammo: 24, state: 'fight', aim: 0, thinkT: 0, strafeT: 99 });
    const b = addBot(s, 1300, 1200, { name: 'Bão Lửa', weapon: 'pistol', mag: 12, ammo: 24, state: 'fight', aim: Math.PI, thinkT: 0, strafeT: 99 });
    a.targetId = b.id;
    b.targetId = a.id;
    s.player.x = 400;
    s.player.y = 400;
    run(s, 3, inp(), fixed(0.5));
    const dead = s.bots.filter((x) => x.dead);
    expect(dead.length).toBe(1);
    expect(s.feed.length).toBeGreaterThanOrEqual(1);
    const entry = s.feed[0];
    expect(entry.byPlayer).toBe(false);
    expect(entry.victim).toBe(dead[0].name);
    expect(entry.killer).not.toBe('Bạn');
    expect(s.kills).toBe(0);
  });

  it('người chơi hạ máy: cộng kill, kill-feed, hạ máy cuối thì thắng #1', () => {
    const s = plain();
    s.bots.length = 0;
    const b = addBot(s, 1200 + 150, 1200, { name: 'Hắc Lang', hp: 10 });
    s.player.aim = 0;
    const r = run(s, 0.5, inp({ fire: true }), fixed(0.5));
    expect(r.killed).toBe(1);
    expect(r.ev.killedName).toBe('Hắc Lang');
    expect(b.dead).toBe(true);
    expect(s.kills).toBe(1);
    expect(s.player.kills).toBe(1);
    expect(s.feed[0]).toMatchObject({ killer: 'Bạn', victim: 'Hắc Lang', byPlayer: true });
    expect(s.phase).toBe('win');
    expect(s.placement).toBe(1);
    expect(r.ev.won).toBe(true);
  });

  it('người chơi chết: thua, xếp hạng = số máy còn sống + 1', () => {
    const s = plain();
    s.bots.length = 0;
    addBot(s, 1200 + 200, 1200, { weapon: 'smg', mag: 30, ammo: 60, state: 'fight', targetId: 0, thinkT: 0, aim: Math.PI, strafeT: 99 });
    addBot(s, 200, 200);
    addBot(s, 300, 300);
    s.player.hp = 4;
    const r = run(s, 1, inp(), fixed(0.5));
    expect(s.phase).toBe('over');
    expect(r.ev.died).toBe(true);
    expect(s.placement).toBe(4);
    expect(s.player.hp).toBe(0);
  });

  it('tầm nhìn: chỉ thấy máy trong bán kính, không bị che; ống ngắm mở rộng tầm nhìn', () => {
    const s = plain();
    const near = addBot(s, 1200 + 300, 1200);
    const far = addBot(s, 1200 + 600, 1200);
    expect(visibleToPlayer(s, near)).toBe(true);
    expect(visibleToPlayer(s, far)).toBe(false);
    s.player.attach.scope = true;
    expect(visibleToPlayer(s, far)).toBe(true);
    s.obstacles = [{ id: 1, kind: 'house', x: 1400, y: 1100, w: 80, h: 200 }];
    expect(visibleToPlayer(s, near)).toBe(false);
  });
});

describe('pubg — vòng bo', () => {
  it('bo chuyển pha: hết giờ chờ thì bắt đầu siết, tâm mới nằm trong vòng an toàn', () => {
    const s = newMatch(seeded(7));
    s.bots = [addBot(s, 2300, 2300, { thinkT: 1e9, moveX: 2300, moveY: 2300 }) as Bot];
    s.player.x = 1200;
    s.player.y = 1200;
    s.zone.t = ZONE_PHASES[0].wait - 0.02;
    let ev = stepPubg(s, 0.1, inp(), seeded(11));
    expect(ev.zonePhase).toBe(true);
    expect(s.zone.shrinking).toBe(true);
    expect(s.zone.tr).toBe(ZONE_PHASES[0].r);
    const d = Math.hypot(s.zone.tx - 1200, s.zone.ty - 1200);
    expect(d).toBeLessThanOrEqual(ZONE_START_DIFF());
    expect(s.zone.tx).toBeGreaterThanOrEqual(ZONE_PHASES[0].r);
    expect(s.zone.tx).toBeLessThanOrEqual(MAP - ZONE_PHASES[0].r);

    run(s, ZONE_PHASES[0].shrink + 0.2, inp());
    expect(s.zone.r).toBe(ZONE_PHASES[0].r);
    expect(s.zone.zi).toBe(1);
    expect(s.zone.shrinking).toBe(false);
    ev = stepPubg(s, 0.1, inp());
    expect(ev.zonePhase).toBe(false);
  });

  it('bo gây sát thương cho người chơi và máy ở ngoài vòng an toàn; máy ngoài bo chạy vào tâm', () => {
    const s = plain();
    s.zone = { zi: 2, t: 0, shrinking: false, cx: 1200, cy: 1200, r: 300, fx: 1200, fy: 1200, fr: 300, tx: 1200, ty: 1200, tr: 300, dps: 8, done: true };
    s.player.x = 2300; // ngoài bo 900px, cách xa máy thử nghiệm
    s.player.y = 1200;
    const b = addBot(s, 1650, 1200, { weapon: 'pistol', mag: 12, ammo: 24, state: 'roam', thinkT: 0, moveX: 1900, moveY: 1200 });
    run(s, 0.3, inp());
    expect(s.player.hp).toBeCloseTo(100 - 8 * 0.3, 4);
    expect(b.hp).toBeCloseTo(BOT_HP - 8 * 0.3, 4);
    expect(b.state).toBe('rotate');
    const d0 = Math.hypot(b.x - 1200, b.y - 1200);
    run(s, 1.5, inp());
    const d1 = Math.hypot(b.x - 1200, b.y - 1200);
    expect(d1).toBeLessThan(d0 - 200);
  });

  it('vùng an toàn: bên trong thì không mất máu', () => {
    const s = plain();
    s.zone = { zi: 2, t: 0, shrinking: false, cx: 1200, cy: 1200, r: 300, fx: 1200, fy: 1200, fr: 300, tx: 1200, ty: 1200, tr: 300, dps: 8, done: true };
    s.player.x = 1380;
    s.player.y = 1200;
    run(s, 1, inp());
    expect(s.player.hp).toBe(100);
  });
});

describe('pubg — mô phỏng dài', () => {
  it('chạy 60 giây liên tục không lỗi, tọa độ hữu hạn, máu hợp lệ', () => {
    const rng = seeded(123);
    const s = newMatch(rng);
    const dt = 1 / 60;
    for (let i = 0; i < 3600 && s.phase === 'play'; i++) {
      const z = s.zone;
      const dx = z.cx - s.player.x, dy = z.cy - s.player.y;
      const d = Math.hypot(dx, dy) || 1;
      const ev = stepPubg(s, dt, {
        dx: d > 60 ? dx / d : 0, dy: d > 60 ? dy / d : 0, aim: s.player.aim + 0.3 * Math.sin(i * 0.05),
        fire: i % 40 < 12, sprint: d > 200, crouch: false, reload: i % 600 === 0, switchW: i % 900 === 0, heal: i % 700 === 0,
      }, rng);
      expect(typeof ev.shot).toBe('boolean');
    }
    const finite = (v: number) => Number.isFinite(v);
    expect(['play', 'over', 'win']).toContain(s.phase);
    expect(s.player.hp).toBeGreaterThanOrEqual(0);
    expect(s.player.hp).toBeLessThanOrEqual(100);
    expect(finite(s.player.x) && finite(s.player.y)).toBe(true);
    expect(s.player.x).toBeGreaterThanOrEqual(0);
    expect(s.player.x).toBeLessThanOrEqual(MAP);
    expect(s.bullets.length).toBeLessThan(300);
    for (const b of s.bots) {
      expect(finite(b.x) && finite(b.y)).toBe(true);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(MAP);
      expect(b.hp).toBeLessThanOrEqual(BOT_HP + 1);
    }
  });
});

function ZONE_START_DIFF(): number {
  // vòng mới phải nằm trọn trong vòng hiện tại: tâm lệch tối đa (R0 - R1) * 0.82
  return (1750 - ZONE_PHASES[0].r) * 0.82 + 1e-6;
}

