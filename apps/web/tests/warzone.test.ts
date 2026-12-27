import { describe, it, expect } from 'vitest';
import {
  WORLD, WEAPONS, SOLDIER_HP, TANK_HP, HQ_HP, TICKETS_START, CAPTURE_R,
  OBSTACLES, POINTS_DEF,
  newWar, stepWar, playerOf, resolveCircle, hitSolid, hasLineOfSight, nightFactor,
  ticketsLeft, pointsOwned, tankSpeed,
  type WarState, type StepIn,
} from '../src/games/flagship/warzone/logic';

const IDLE: StepIn = { dx: 0, dy: 0, aim: 0, aimDist: 300, fire: false, reload: false, grenade: false, heal: false, enterVehicle: false, sprint: false, switchTo: -1 };
const inp = (o: Partial<StepIn> = {}): StepIn => ({ ...IDLE, ...o });
const constRng = (v = 0.5) => () => v;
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
/** Trận trống: chỉ còn người chơi, không quân AI, điểm đặt xa. */
function plain(rng: () => number = constRng()): WarState {
  const s = newWar(rng);
  s.soldiers = s.soldiers.filter((x) => x.isPlayer);
  s.soldiers[0].id = 0;
  s.tanks[1].alive = false; // tắt xe tăng địch cho nhẹ trận
  s.tanks[1].deployed = false;
  s.tickets.blue = TICKETS_START;
  s.tickets.red = TICKETS_START;
  return s;
}
function run(s: WarState, o: Partial<StepIn> = {}, secs = 1, rng: () => number = constRng(), dt = 1 / 60): void {
  const n = Math.round(secs / dt);
  for (let i = 0; i < n; i++) stepWar(s, inp(o), dt, rng);
}

describe('warzone — bản đồ & va chạm', () => {
  it('khởi tạo: 10 lính, 3 xe tăng (1 chưa xuất trận), 3 điểm trung lập, vé đầy', () => {
    const s = newWar(seeded(1));
    expect(s.soldiers.length).toBe(10);
    expect(s.soldiers.filter((x) => x.team === 'blue').length).toBe(4);
    expect(s.soldiers.filter((x) => x.team === 'red').length).toBe(6);
    expect(s.tanks.length).toBe(3);
    expect(s.tanks[2].deployed).toBe(false);
    expect(s.points.length).toBe(3);
    for (const pt of s.points) expect(pt.owner).toBeNull();
    expect(ticketsLeft(s, 'blue')).toBe(TICKETS_START);
    expect(ticketsLeft(s, 'red')).toBe(TICKETS_START);
    expect(playerOf(s).alive).toBe(true);
  });

  it('điểm xuất quân và vòng chiếm điểm không nằm trong vật cản đặc', () => {
    for (const p of [{ x: 345, y: 1200 }, { x: 2055, y: 1200 }, ...POINTS_DEF]) {
      expect(hitSolid(p.x, p.y, 13)).toBeNull();
    }
    // đường ngang giữa 3 điểm thông thoáng, trừ bao cát chắn cửa điểm (đi vòng được)
    for (let x = 300; x <= 2100; x += 90) {
      const h = hitSolid(x, 1200, 10);
      if (h) expect(h.kind).toBe('sandbag');
    }
  });

  it('có doanh trại 2 phe, tàn tích, tháp canh, bao cát', () => {
    const kinds = new Set(OBSTACLES.map((b) => b.kind));
    for (const k of ['hqblue', 'hqred', 'ruin', 'tower', 'sandbag', 'bunker', 'crate'] as const) expect(kinds.has(k)).toBe(true);
    for (const b of OBSTACLES) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(WORLD);
      expect(b.y + b.h).toBeLessThanOrEqual(WORLD);
    }
  });

  it('resolveCircle đẩy lính ra khỏi tàn tích và kẹp trong bản đồ', () => {
    const b = OBSTACLES.find((x) => x.kind === 'ruin')!;
    const r = resolveCircle(b.x + 4, b.y + b.h / 2, 13);
    expect(r.hit).toBe(true);
    const edge = resolveCircle(-40, WORLD + 40, 13);
    expect(edge.x).toBeGreaterThanOrEqual(13);
    expect(edge.y).toBeLessThanOrEqual(WORLD - 13);
  });

  it('nhà cao che tầm nhìn, bao cát thấp không che', () => {
    const ruin = OBSTACLES.find((x) => x.kind === 'ruin')!;
    const cx = ruin.x + ruin.w / 2, cy = ruin.y + ruin.h / 2;
    expect(hasLineOfSight(cx - 200, cy, cx + 200, cy)).toBe(false);
    expect(hasLineOfSight(250, 250, 1250, 250)).toBe(true);
  });

  it('người chơi bị tàn tích chặn đường', () => {
    const s = plain();
    const p = playerOf(s);
    p.x = 960; p.y = 917; // ngay trái tàn tích thị trấn (1000,860)-(1150,975)
    run(s, { dx: 1 }, 1.2);
    expect(p.x).toBeLessThan(1000 - 13 + 0.5);
    expect(hitSolid(p.x, p.y, 13)).toBeNull();
  });
});

describe('warzone — bộ binh & súng', () => {
  it('đi bộ đúng tốc độ; chạy nhanh (Shift) nhanh hơn và tốn thể lực', () => {
    const a = plain();
    const pa = playerOf(a);
    pa.y = 900; // tránh xe tăng đậu ở (475,1200)
    stepWar(a, inp({ dx: 1 }), 1 / 60, constRng());
    expect(pa.x - 345).toBeGreaterThan(2.5);
    const b = plain();
    const pb = playerOf(b);
    pb.y = 900;
    run(b, { dx: 1, sprint: true }, 1);
    const c = plain();
    const pc = playerOf(c);
    pc.y = 900;
    run(c, { dx: 1 }, 1);
    expect(pb.x - 345).toBeGreaterThan(pc.x - 345 + 30);
    expect(pb.stamina).toBeLessThan(100);
  });

  it('bắn súng trường: trừ đạn trong băng, tạo đạn bay và tiếng súng', () => {
    const s = plain();
    const p = playerOf(s);
    const before = p.mags[0];
    const ev = stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng(0.5));
    expect(p.mags[0]).toBe(before - 1);
    expect(ev.gunshots.length).toBe(1);
    expect(ev.gunshots[0].byPlayer).toBe(true);
    expect(s.bullets.length).toBeGreaterThan(0);
  });

  it('đạn trúng lính địch: trừ máu, hạ gục thì +điểm và trừ vé Đỏ', () => {
    const s = plain(seeded(2));
    const p = playerOf(s);
    p.x = 730; p.y = 1200; // ở phía đông bao cát điểm A, bắn thoáng sang địch
    const enemy = newWar(seeded(2)).soldiers.find((x) => x.team === 'red')!;
    enemy.id = 9; enemy.name = 'Bia Đỏ';
    enemy.x = 860; enemy.y = 1200; enemy.hp = 14; // 1 viên súng trường (17) đủ hạ
    enemy.medkits = 0;
    s.soldiers.push(enemy);
    const ticketsBefore = s.tickets.red;
    let killed = false;
    for (let i = 0; i < 40 && !killed; i++) {
      const ev = stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, seeded(100 + i));
      if (ev.kills.some((k) => k.byPlayer)) killed = true;
    }
    expect(killed).toBe(true);
    expect(enemy.alive).toBe(false);
    expect(s.kills).toBe(1);
    expect(s.score).toBeGreaterThanOrEqual(100);
    expect(s.tickets.red).toBeLessThan(ticketsBefore);
  });

  it('bắn vào tường: đạn dừng, không xuyên qua tàn tích', () => {
    const s = plain();
    const p = playerOf(s);
    p.x = 960; p.y = 917;
    const ev = stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng(0.5));
    expect(ev.gunshots.length).toBe(1);
    run(s, {}, 0.6);
    expect(s.bullets.length).toBe(0);
  });

  it('nạp đạn: băng rỗng tự nạp, đạn dự trữ giảm đúng lượng', () => {
    const s = plain();
    const p = playerOf(s);
    p.mags[0] = 1;
    p.reserves[0] = 40;
    p.fireCd = 0; p.reloadT = 0;
    stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng(0.5));
    expect(p.mags[0]).toBe(0);
    expect(p.reloadT).toBeGreaterThan(0);
    run(s, {}, 1.6);
    expect(p.mags[0]).toBe(WEAPONS[0].mag);
    expect(p.reserves[0]).toBe(40 - (WEAPONS[0].mag - 0));
  });

  it('đổi súng bằng switchTo: ngắm xa có đạn riêng và sát thương lớn', () => {
    const s = plain();
    const p = playerOf(s);
    stepWar(s, inp({ switchTo: 2 }), 1 / 60, constRng());
    expect(p.weaponIdx).toBe(2);
    expect(p.mags[2]).toBe(WEAPONS[2].mag);
    const ev = stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng(0.5));
    expect(ev.gunshots[0]?.weapon).toBe(2);
    expect(s.bullets[s.bullets.length - 1].dmg).toBe(WEAPONS[2].dmg);
  });

  it('hồi máu bằng túi máu (H): +45 máu, tốn 1 túi, có hồi chiêu', () => {
    const s = plain();
    const p = playerOf(s);
    p.hp = 40; p.medkits = 2; p.lastHurtT = 0;
    const ev = stepWar(s, inp({ heal: true }), 1 / 60, constRng());
    expect(ev.healed).toBe(true);
    expect(p.hp).toBe(85);
    expect(p.medkits).toBe(1);
    const ev2 = stepWar(s, inp({ heal: true }), 1 / 60, constRng());
    expect(ev2.healed).toBe(false);
  });

  it('lựu đạn: ném tới điểm ngắm, nổ diện rộng làm thương lính địch gần đó', () => {
    const s = plain(seeded(4));
    const p = playerOf(s);
    p.x = 620; p.y = 1200;
    const enemy = newWar(seeded(4)).soldiers.find((x) => x.team === 'red')!;
    enemy.id = 9; enemy.name = 'Địch';
    enemy.x = 800; enemy.y = 1200;
    s.soldiers.push(enemy);
    const ev = stepWar(s, inp({ grenade: true, aim: 0, aimDist: 180 }), 1 / 60, constRng());
    expect(ev.grenadeThrown).toBe(true);
    expect(p.grenades).toBe(2);
    expect(s.grenades.length).toBe(1);
    // ném trúng gần địch: chạy mô phỏng tới khi nổ
    let boomed = false;
    for (let i = 0; i < 180 && !boomed; i++) {
      const e2 = stepWar(s, inp(), 1 / 60, seeded(50 + i));
      if (e2.explosions.length > 0) boomed = true;
    }
    expect(boomed).toBe(true);
    expect(enemy.hp).toBeLessThan(SOLDIER_HP);
  });

  it('giáp hấp thụ sát thương trước khi trừ máu', () => {
    const s = plain(seeded(8));
    const p = playerOf(s);
    p.x = 620; p.y = 1200;
    p.armor = 50;
    const enemy = newWar(seeded(8)).soldiers.find((x) => x.team === 'red')!;
    enemy.id = 9; enemy.x = 730; enemy.y = 1200; enemy.hp = SOLDIER_HP;
    s.soldiers.push(enemy);
    // đặt đạn của địch bay thẳng vào người chơi
    s.bullets.push({ x: p.x + 40, y: p.y, vx: -900, vy: 0, team: 'red', dmg: 20, kind: 'bullet', life: 1, byPlayer: false, sourceId: 9, sourceTankId: -1, pierce: 0, hitIds: [] });
    run(s, {}, 0.1, constRng(0.5)); // đạn bay 15px/khung: cần vài khung mới chạm người
    expect(p.armor).toBeLessThan(50);
    expect(p.hp).toBeGreaterThan(SOLDIER_HP - 20); // giáp đỡ phần lớn
  });
});

describe('warzone — xe tăng', () => {
  function nearTank(): WarState {
    const s = plain();
    const p = playerOf(s);
    p.x = s.tanks[0].x - 55; p.y = s.tanks[0].y;
    return s;
  }
  it('lên xe tăng bằng F khi đứng gần, xuống xe đặt người chơi bên hông xe', () => {
    const s = nearTank();
    const p = playerOf(s);
    const ev = stepWar(s, inp({ enterVehicle: true }), 1 / 60, constRng());
    expect(ev.enterTank).toBe(true);
    expect(p.tankId).toBe(0);
    expect(s.tanks[0].occupied).toBe(true);
    // lái 1 giây theo hướng đông
    stepWar(s, inp({ dx: 1, aim: 0 }), 1 / 60, constRng());
    expect(tankSpeed(s.tanks[0])).toBeGreaterThan(0);
    expect(p.x).toBe(s.tanks[0].x);
    const ev2 = stepWar(s, inp({ enterVehicle: true }), 1 / 60, constRng());
    expect(ev2.exitTank).toBe(true);
    expect(p.tankId).toBeNull();
    expect(s.tanks[0].occupied).toBe(false);
    expect(Math.hypot(p.x - s.tanks[0].x, p.y - s.tanks[0].y)).toBeGreaterThan(30);
  });

  it('không lên được xe tăng khi đứng xa', () => {
    const s = plain();
    const p = playerOf(s);
    p.x = 345; p.y = 1200;
    stepWar(s, inp({ enterVehicle: true }), 1 / 60, constRng());
    expect(p.tankId).toBeNull();
  });

  it('pháo tăng bắn đạn nổ: phá xe tăng địch được tính điểm lớn', () => {
    const s = plain(seeded(6));
    const p = playerOf(s);
    s.tanks[0].x = 1200; s.tanks[0].y = 600;
    p.x = s.tanks[0].x - 55; p.y = s.tanks[0].y;
    stepWar(s, inp({ enterVehicle: true }), 1 / 60, constRng());
    const ed = s.tanks[1];
    ed.alive = true; ed.deployed = true; ed.hp = 60;
    ed.x = s.tanks[0].x + 200; ed.y = s.tanks[0].y;
    const shot = stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng(0.5));
    expect(shot.tankShots.length).toBe(1);
    let boom = false;
    for (let i = 0; i < 90 && !boom; i++) {
      const e2 = stepWar(s, inp({ aim: 0 }), 1 / 60, seeded(80 + i));
      if (e2.tankKills.some((t) => t.byPlayer)) boom = true;
    }
    expect(boom).toBe(true);
    expect(ed.alive).toBe(false);
    expect(s.tankKillsByPlayer).toBe(1);
    expect(s.score).toBeGreaterThanOrEqual(400);
    expect(s.tickets.red).toBeLessThan(TICKETS_START);
  });

  it('xe tăng của người chơi bị phá: hất người chơi ra, mất máu; xe hồi sinh sau 18 giây', () => {
    const s = nearTank();
    const p = playerOf(s);
    stepWar(s, inp({ enterVehicle: true }), 1 / 60, constRng());
    const hpBefore = p.hp;
    s.tanks[0].hp = 10;
    s.bullets.push({ x: s.tanks[0].x + 40, y: s.tanks[0].y, vx: -700, vy: 0, team: 'red', dmg: 60, kind: 'shell', life: 1, byPlayer: false, sourceId: -1, sourceTankId: 1, pierce: 0, hitIds: [] });
    let ejected = false;
    for (let i = 0; i < 30 && !ejected; i++) {
      const ev = stepWar(s, inp({ aim: Math.PI }), 1 / 60, seeded(30 + i));
      if (ev.tankEject) ejected = true;
    }
    expect(ejected).toBe(true);
    expect(p.tankId).toBeNull();
    expect(p.alive).toBe(true);
    expect(p.hp).toBeLessThan(hpBefore);
    run(s, {}, 18.5);
    expect(s.tanks[0].alive).toBe(true);
    expect(s.tanks[0].hp).toBe(TANK_HP);
  });

  it('AI xe tăng địch tự tiến công và bắn pháo', () => {
    const s = newWar(seeded(12));
    const tk = s.tanks[1];
    const x0 = tk.x;
    let shots = 0;
    for (let i = 0; i < 60 * 6; i++) {
      const ev = stepWar(s, inp(), 1 / 60, seeded(200 + i));
      shots += ev.tankShots.filter((t) => t.team === 'red').length;
    }
    expect(tk.x).toBeLessThan(x0 - 60); // đã tiến về phía tây
    expect(shots).toBeGreaterThan(0);
  });

  it('tăng viện: xe tăng đỏ thứ 2 xuất trận khi trận nóng lên', () => {
    const s = plain();
    s.tanks[1].deployed = false;
    run(s, {}, 1);
    expect(s.tanks[2].deployed).toBe(false);
    s.t = 71;
    const ev = stepWar(s, inp(), 1 / 60, constRng());
    expect(ev.reinforcements).toBe(true);
    expect(s.tanks[2].deployed).toBe(true);
    expect(s.tanks[2].alive).toBe(true);
  });
});

describe('warzone — chiếm điểm, vé lính & hồi sinh', () => {
  it('đứng trong vòng điểm A: tiến độ tăng, đủ lâu thì chiếm được cho phe Xanh', () => {
    const s = plain();
    const p = playerOf(s);
    p.x = 620; p.y = 1200;
    let captured = false;
    for (let i = 0; i < 60 * 8; i++) {
      const ev = stepWar(s, inp(), 1 / 60, seeded(400 + i));
      if (ev.captures.some((c) => c.id === 'A' && c.owner === 'blue')) captured = true;
    }
    expect(captured).toBe(true);
    expect(s.points[0].owner).toBe('blue');
    expect(pointsOwned(s, 'blue')).toBe(1);
    expect(s.capturesByPlayer).toBeGreaterThanOrEqual(1);
    expect(CAPTURE_R).toBeGreaterThan(0);
  });

  it('giữ điểm làm vé địch tụt theo thời gian', () => {
    const s = plain();
    s.points[1].owner = 'blue';
    s.points[1].progress = 100;
    const before = s.tickets.red;
    run(s, {}, 2.2);
    expect(s.tickets.red).toBeLessThan(before - 1);
  });

  it('địch đứng cùng điểm thì tranh chấp: không chiếm được cho đến khi địch đi', () => {
    const s = plain(seeded(15));
    const p = playerOf(s);
    p.x = 620; p.y = 1200;
    const enemy = newWar(seeded(15)).soldiers.find((x) => x.team === 'red')!;
    enemy.id = 9; enemy.x = 650; enemy.y = 1220;
    s.soldiers.push(enemy);
    const prog0 = s.points[0].progress;
    run(s, {}, 2, seeded(500));
    // địch AI sẽ bỏ đi đánh nhau/đi điểm khác, nhưng trong 2s đầu tiến độ không được tăng vọt về xanh
    expect(s.points[0].progress).toBeLessThan(60);
    void prog0;
  });

  it('người chơi chết: đếm hồi sinh, hồi sinh đầy máu ở điểm giữ gần doanh trại', () => {
    const s = plain(seeded(17));
    const p = playerOf(s);
    p.x = 1200; p.y = 1200;
    p.hp = 1;
    const enemy = newWar(seeded(17)).soldiers.find((x) => x.team === 'red')!;
    enemy.id = 9; enemy.name = 'Sát Thủ';
    enemy.x = 1330; enemy.y = 1200;
    s.soldiers.push(enemy);
    let died = false;
    for (let i = 0; i < 60 * 6 && !died; i++) {
      const ev = stepWar(s, inp({ aim: Math.PI }), 1 / 60, seeded(600 + i));
      if (ev.playerDead) died = true;
    }
    expect(died).toBe(true);
    expect(p.alive).toBe(false);
    expect(s.deaths).toBeGreaterThanOrEqual(1);
    let back = false;
    for (let i = 0; i < 60 * 8 && !back; i++) {
      const ev = stepWar(s, inp(), 1 / 60, seeded(700 + i));
      if (ev.playerRespawn) back = true;
    }
    expect(back).toBe(true);
    expect(p.alive).toBe(true);
    expect(p.hp).toBe(p.maxHp);
  });
});

describe('warzone — AI bộ binh', () => {
  it('lính địch tự tiến về điểm mục tiêu và bắn trả khi thấy địch', () => {
    const s = newWar(seeded(21));
    const red = s.soldiers.find((x) => x.id === 8)!; // lính gác HQ Đỏ, điểm gần nhất là C
    const dist0 = Math.hypot(red.x - 1780, red.y - 1200);
    let shots = 0;
    for (let i = 0; i < 60 * 5; i++) {
      const ev = stepWar(s, inp(), 1 / 60, seeded(800 + i));
      shots += ev.gunshots.filter((g2) => g2.team === 'red').length;
    }
    const dist1 = Math.hypot(red.x - 1780, red.y - 1200);
    expect(red.x).toBeLessThan(2025 - 40);
    expect(shots).toBeGreaterThan(0);
  });

  it('đồng đội AI tiến ra trận cùng người chơi', () => {
    const s = newWar(seeded(23));
    const ally = s.soldiers[1];
    const x0 = ally.x;
    run(s, {}, 2, seeded(900));
    expect(ally.x).toBeGreaterThan(x0 + 80);
  });
});

describe('warzone — vật phẩm, kết thúc trận & thời gian', () => {
  it('nhặt hộp đạn: đạn dự trữ tăng, lựu đạn tăng; hộp biến mất rồi hồi lại', () => {
    const s = plain();
    const p = playerOf(s);
    const pk = s.pickups.find((x) => x.kind === 'ammo')!;
    p.x = pk.x; p.y = pk.y;
    p.reserves = [10, 10, 2];
    p.grenades = 1;
    const ev = stepWar(s, inp(), 1 / 60, constRng());
    expect(ev.pickups.some((x) => x.kind === 'ammo')).toBe(true);
    expect(p.reserves[0]).toBeGreaterThan(10);
    expect(p.grenades).toBeGreaterThan(1);
    expect(pk.active).toBe(false);
    p.x = 400; p.y = 900; // rời khỏi hộp đạn để nó hồi lại mà không bị nhặt ngay
    run(s, {}, 15);
    expect(pk.active).toBe(true);
  });

  it('thắng khi phá doanh trại Đỏ bằng pháo; thua khi HQ Xanh bị phá', () => {
    const s = plain(seeded(31));
    const p = playerOf(s);
    p.x = s.tanks[0].x - 55; p.y = s.tanks[0].y;
    stepWar(s, inp({ enterVehicle: true }), 1 / 60, constRng());
    s.hqHp.red = 40;
    // đặt xe tăng sát HQ đỏ, bắn pháo vào
    const tk = s.tanks[0];
    tk.x = 2050; tk.y = 1200;
    let won = false;
    for (let i = 0; i < 60 * 6 && !won; i++) {
      stepWar(s, inp({ fire: true, aim: 0 }), 1 / 60, seeded(1000 + i));
      if (s.over === 'victory') won = true;
    }
    expect(won).toBe(true);
    expect(s.hqHp.red).toBe(0);
    expect(HQ_HP).toBeGreaterThan(0);

    const s2 = plain();
    s2.hqHp.blue = 5;
    s2.bullets.push({ x: 300, y: 1200, vx: -700, vy: 0, team: 'red', dmg: 95, kind: 'shell', life: 1, byPlayer: false, sourceId: -1, sourceTankId: 1, pierce: 0, hitIds: [] });
    for (let i = 0; i < 30 && !s2.over; i++) stepWar(s2, inp(), 1 / 60, seeded(1100 + i));
    expect(s2.over).toBe('defeat');
  });

  it('hết vé Đỏ thì thắng; sau khi kết thúc mô phỏng đứng yên', () => {
    const s = plain();
    s.tickets.red = 0.05;
    s.points[2].owner = 'blue';
    s.points[2].progress = 100;
    run(s, {}, 2);
    expect(s.over).toBe('victory');
    const t0 = s.t;
    stepWar(s, inp({ dx: 1 }), 1 / 60, constRng());
    expect(s.t).toBe(t0);
  });

  it('nightFactor: ngày 0, hoàng hôn chuyển tiếp, đêm 1', () => {
    expect(nightFactor(0.1)).toBe(0);
    expect(nightFactor(0.3)).toBe(0);
    expect(nightFactor(0.485)).toBeCloseTo(0.5, 5);
    expect(nightFactor(0.7)).toBe(1);
    expect(nightFactor(0.94)).toBeCloseTo(0.5, 5);
    expect(nightFactor(1.0)).toBe(0);
  });

  it('đồng hồ trận tăng theo thời gian', () => {
    const s = plain();
    const c0 = s.clock;
    run(s, {}, 1);
    expect(s.clock).toBeGreaterThan(c0);
  });
});
