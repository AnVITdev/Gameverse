import { describe, it, expect } from 'vitest';
import {
  CITY, GRID, ROAD_LINES, ROAD_HALF, PLAYER_SPEED, PLAYER_HP, CAR_HP, COP_HP, MAX_WANTED, WANTED_COOLDOWN,
  MISSION_TIME, MISSION_REWARD, BUILDINGS, POLICE_POINT, DRIFT_GRIP,
  newCity, stepCity, onRoad, hitSolid, resolveCircle, nearestRoadPoint, nightFactor, driftAmount, carSpeed, addWanted,
  CityState, StepIn, Cop,
} from '../src/games/flagship/gta6/logic';

const IDLE: StepIn = { dx: 0, dy: 0, aim: 0, fire: false, enterCar: false, handbrake: false };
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

/** Thành phố trống: không người đi bộ, không xe, không cảnh sát; nhiệm vụ đặt xa, còn nhiều giờ. */
function plain(rng: () => number = constRng()): CityState {
  const s = newCity(rng);
  s.peds = [];
  s.cops = [];
  s.traffic = [];
  s.tracers = [];
  s.player.x = 250;
  s.player.y = 250;
  s.car.x = 250;
  s.car.y = 420;
  s.mission = { idx: 0, stage: 0, x: 1750, y: 1750, time: 100, timeMax: 100 };
  return s;
}

function run(s: CityState, o: Partial<StepIn> = {}, secs = 1, rng: () => number = constRng(), dt = 1 / 60): void {
  const n = Math.round(secs / dt);
  for (let i = 0; i < n; i++) stepCity(s, inp(o), dt, rng);
}

function fakeCop(x: number, y: number, o: Partial<Cop> = {}): Cop {
  return { x, y, vx: 0, vy: 0, ang: 0, hp: COP_HP, shootT: 99, flash: 0, ...o };
}

describe('gta6 — bản đồ & va chạm', () => {
  it('onRoad đúng tâm đường / vỉa hè / trong ô phố', () => {
    for (const l of ROAD_LINES) {
      expect(onRoad(l, 1000)).toBe(true);
      expect(onRoad(1000, l)).toBe(true);
      expect(onRoad(l + ROAD_HALF, 1000)).toBe(true);
      expect(onRoad(l + ROAD_HALF + 20, 1000)).toBe(false);
    }
    expect(onRoad(450, 450)).toBe(false);
    expect(onRoad(CITY, CITY)).toBe(false);
  });

  it('toà nhà đặc không chắn đường lớn; có công viên, sở cảnh sát, gara', () => {
    const kinds = new Set(BUILDINGS.map((b) => b.kind));
    expect(kinds.has('park')).toBe(true);
    expect(kinds.has('police')).toBe(true);
    expect(kinds.has('garage')).toBe(true);
    const park = BUILDINGS.find((b) => b.kind === 'park')!;
    expect(park.solid).toBe(false);
    for (const b of BUILDINGS) {
      if (!b.solid) continue;
      for (const l of ROAD_LINES) {
        const crossesX = l > b.x && l < b.x + b.w;
        const crossesY = l > b.y && l < b.y + b.h;
        expect(crossesX && crossesY).toBe(false);
      }
    }
  });

  it('hitSolid phát hiện toà nhà, bỏ qua đường và công viên', () => {
    const b = BUILDINGS.find((x) => x.solid)!;
    expect(hitSolid(b.x + b.w / 2, b.y + b.h / 2, 10)).not.toBeNull();
    expect(hitSolid(250, 1000, 10)).toBeNull();
    expect(hitSolid(750, 750, 10)).toBeNull(); // công viên
  });

  it('resolveCircle đẩy hình tròn ra ngoài toà nhà và kẹp trong bản đồ', () => {
    const b = BUILDINGS.find((x) => x.solid)!;
    const r = resolveCircle(b.x + 5, b.y + b.h / 2, 12);
    expect(r.hit).toBe(true);
    expect(r.x <= b.x - 12 + 0.01 || r.x >= b.x + b.w + 12 - 0.01).toBe(true);
    const edge = resolveCircle(-50, CITY + 50, 12);
    expect(edge.x).toBeGreaterThanOrEqual(12);
    expect(edge.y).toBeLessThanOrEqual(CITY - 12);
  });

  it('nearestRoadPoint bám đường gần nhất', () => {
    const p = nearestRoadPoint(740, 1000);
    expect(p.x).toBe(750);
    expect(onRoad(p.x, p.y)).toBe(true);
    const q = nearestRoadPoint(1000, 260);
    expect(q.y).toBe(250);
    expect(onRoad(q.x, q.y)).toBe(true);
  });

  it('đi bộ: đúng tốc độ, bị toà nhà chặn', () => {
    const s = plain();
    stepCity(s, inp({ dx: 1 }), 1 / 60, constRng());
    expect(s.player.x).toBeGreaterThan(250 + PLAYER_SPEED / 60 - 2);
    expect(s.player.x).toBeLessThan(250 + PLAYER_SPEED / 60 + 0.5);
    // đi thẳng vào toà nhà ở ô (1,0): x 800..990, y 300..490
    s.player.x = 760; s.player.y = 400;
    run(s, { dx: 1 }, 2);
    expect(s.player.x).toBeLessThan(800 - 12 + 0.5);
    expect(hitSolid(s.player.x, s.player.y, 12)).toBeNull();
  });

  it('vào / ra xe', () => {
    const s = plain();
    stepCity(s, inp({ dx: 0.2 }), 1 / 60, constRng());
    // lại gần xe
    s.player.x = s.car.x + 40; s.player.y = s.car.y;
    const ev = stepCity(s, inp({ enterCar: true }), 1 / 60, constRng());
    expect(ev.enterCar).toBe(true);
    expect(s.player.onFoot).toBe(false);
    expect(s.car.occupied).toBe(true);
    // ra xe
    const ev2 = stepCity(s, inp({ enterCar: true }), 1 / 60, constRng());
    expect(ev2.exitCar).toBe(true);
    expect(s.player.onFoot).toBe(true);
    expect(s.car.occupied).toBe(false);
    const d = Math.hypot(s.player.x - s.car.x, s.player.y - s.car.y);
    expect(d).toBeGreaterThan(30);
  });

  it('không vào được xe khi ở xa', () => {
    const s = plain();
    s.player.x = 250; s.player.y = 250;
    stepCity(s, inp({ enterCar: true }), 1 / 60, constRng());
    expect(s.player.onFoot).toBe(true);
    expect(s.car.occupied).toBe(false);
  });
});

describe('gta6 — lái xe & drift', () => {
  function inCar(): CityState {
    const s = plain();
    s.car.x = 250; s.car.y = 250; s.car.ang = 0;
    s.player.onFoot = false; s.car.occupied = true; s.player.x = 250; s.player.y = 250;
    return s;
  }

  it('nhấn ga thì xe tăng tốc, nhả ga thì chậm dần', () => {
    const s = inCar();
    run(s, { dy: -1 }, 1);
    const fast = carSpeed(s.car);
    expect(fast).toBeGreaterThan(200);
    run(s, {}, 1.5);
    expect(carSpeed(s.car)).toBeLessThan(fast * 0.5);
  });

  it('nhấn phanh lùi thì xe đi lùi', () => {
    const s = inCar();
    run(s, { dy: 1 }, 1.2);
    expect(s.car.vx).toBeLessThan(-40);
    expect(s.player.x).toBeLessThan(250);
  });

  it('xe đứng yên thì đánh lái không xoay', () => {
    const s = inCar();
    run(s, { dx: 1 }, 0.5);
    expect(s.car.ang).toBe(0);
  });

  it('đang chạy thì đánh lái đổi hướng', () => {
    const s = inCar();
    run(s, { dy: -1 }, 0.8);
    run(s, { dy: -1, dx: 1 }, 0.5);
    expect(s.car.ang).toBeGreaterThan(0.3);
  });

  it('phanh tay gây drift: trượt ngang lâu hơn và driftAmount cao hơn', () => {
    const a = inCar();
    run(a, { dy: -1 }, 1.2);
    run(a, { dy: -1, dx: 1, handbrake: true }, 0.35);
    const b = inCar();
    run(b, { dy: -1 }, 1.2);
    run(b, { dy: -1, dx: 1 }, 0.35);
    expect(driftAmount(a.car)).toBeGreaterThan(driftAmount(b.car));
    expect(DRIFT_GRIP).toBeLessThan(9.5);
    // thả phanh tay: bám ngang hồi lại, hết trượt
    expect(driftAmount(a.car)).toBeGreaterThan(0.2);
    run(a, { dy: -1 }, 0.8);
    expect(driftAmount(a.car)).toBeLessThan(0.1);
  });

  it('đâm tường: dừng xe, có sự kiện crash, thân xe mất máu', () => {
    const s = inCar();
    s.car.x = 200; s.car.y = 620; s.car.ang = 0; s.car.vx = 500; s.car.vy = 0; // lao thẳng vào toà nhà ở x=300..490, y=490..700
    let crashed = false;
    for (let i = 0; i < 60; i++) {
      const ev = stepCity(s, inp(), 1 / 60, constRng());
      if (ev.crash) crashed = true;
    }
    expect(crashed).toBe(true);
    expect(s.car.hp).toBeLessThan(CAR_HP);
    expect(carSpeed(s.car)).toBeLessThan(40);
    expect(hitSolid(s.car.x, s.car.y, 20)).toBeNull();
    expect(s.car.x).toBeLessThan(300);
  });

  it('xe nổ: người chơi bị hất ra, mất máu; sau 6 giây xe hồi lại trên đường', () => {
    const s = inCar();
    s.car.x = 200; s.car.y = 620; s.car.ang = 0; s.car.vx = 500; s.car.hp = 1;
    let boom = 0;
    for (let i = 0; i < 60; i++) {
      const ev = stepCity(s, inp(), 1 / 60, constRng());
      if (ev.explode) boom++;
    }
    expect(boom).toBe(1);
    expect(s.car.dead).toBe(true);
    expect(s.player.onFoot).toBe(true);
    expect(s.player.hp).toBeLessThanOrEqual(PLAYER_HP - 20);
    expect(hitSolid(s.player.x, s.player.y, 12)).toBeNull();
    run(s, {}, 6.2);
    expect(s.car.dead).toBe(false);
    expect(s.car.hp).toBe(CAR_HP);
    expect(onRoad(s.car.x, s.car.y)).toBe(true);
  });

  it('xe cán người đi bộ: người ngã, tăng truy nã', () => {
    const s = inCar();
    s.car.x = 250; s.car.y = 250; s.car.ang = 0;
    s.peds = [{ x: 420, y: 250, dir: 0, speed: 0, color: '#fff', downT: 0, vx: 0, vy: 0 }];
    s.wanted = 0;
    let hit = false;
    for (let i = 0; i < 120; i++) {
      const ev = stepCity(s, inp({ dy: -1 }), 1 / 60, constRng());
      if (ev.pedHit) hit = true;
    }
    expect(hit).toBe(true);
    expect(s.wanted).toBe(1);
    expect(s.peds[0].downT).toBeGreaterThan(0);
  });
});

describe('gta6 — truy nã & cảnh sát', () => {
  it('addWanted kẹp trong 0..MAX_WANTED', () => {
    const s = plain();
    addWanted(s, 3);
    expect(s.wanted).toBe(3);
    addWanted(s, 99);
    expect(s.wanted).toBe(MAX_WANTED);
    addWanted(s, -99);
    expect(s.wanted).toBe(0);
  });

  it('mỗi sao truy nã gọi 3 cảnh sát, xuất hiện cách xa người chơi', () => {
    const s = plain(seeded(7));
    s.wanted = 2;
    stepCity(s, inp(), 1 / 60, seeded(7));
    expect(s.cops.length).toBe(6);
    for (const c of s.cops) {
      expect(Math.hypot(c.x - s.player.x, c.y - s.player.y)).toBeGreaterThan(440);
    }
    s.wanted = 0;
    stepCity(s, inp(), 1 / 60, seeded(7));
    expect(s.cops.length).toBe(0);
  });

  it('cảnh sát đuổi theo người chơi', () => {
    const s = plain();
    s.wanted = 1;
    s.cops = [fakeCop(250 + 320, 250)];
    run(s, {}, 1.5);
    const c = s.cops[0];
    const d = Math.hypot(c.x - s.player.x, c.y - s.player.y);
    expect(d).toBeLessThan(320 - 100);
    expect(d).toBeGreaterThan(90); // giữ khoảng cách, không dẫm lên người chơi
  });

  it('cảnh sát bắn: trúng thì người chơi mất máu, trượt thì không', () => {
    const hit = plain(constRng(0));
    hit.wanted = 1;
    hit.cops = [fakeCop(250 + 120, 250, { shootT: 0 })];
    hit.seenT = 0;
    const ev = stepCity(hit, inp(), 1 / 60, constRng(0));
    expect(ev.copShot).toBe(true);
    expect(ev.hurt).toBe(true);
    expect(hit.player.hp).toBeLessThan(PLAYER_HP);

    const miss = plain(constRng(0.99));
    miss.wanted = 1;
    miss.cops = [fakeCop(250 + 120, 250, { shootT: 0 })];
    const ev2 = stepCity(miss, inp(), 1 / 60, constRng(0.99));
    expect(ev2.copShot).toBe(true);
    expect(ev2.hurt).toBe(false);
    expect(miss.player.hp).toBe(PLAYER_HP);
  });

  it('người chơi hết máu khi đang bị truy nã → bị bắt (busted)', () => {
    const s = plain(constRng(0));
    s.wanted = 1;
    s.player.hp = 4;
    s.cops = [fakeCop(250 + 120, 250, { shootT: 0 })];
    const ev = stepCity(s, inp(), 1 / 60, constRng(0));
    expect(ev.hurt).toBe(true);
    expect(s.player.hp).toBe(0);
    expect(s.over).toBe('busted');
    // sau khi kết thúc, mô phỏng đứng yên
    const t0 = s.t;
    const ev2 = stepCity(s, inp({ dx: 1 }), 1 / 60, constRng(0));
    expect(s.t).toBe(t0);
    expect(ev2.hurt).toBe(false);
  });

  it('bắn trúng cảnh sát: trừ máu, hạ gục thì cảnh sát biến mất và tăng truy nã', () => {
    const s = plain();
    s.wanted = 2;
    s.cops = [fakeCop(250 + 120, 250, { hp: 25 })];
    s.player.fireCd = 0;
    const ev = stepCity(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng());
    expect(ev.gunshot).toBe(true);
    expect(ev.hitCop).toBe(true);
    expect(ev.killedCop).toBe(true);
    expect(s.cops.some((c) => c.hp === 25)).toBe(false); // cảnh sát trúng đạn đã bị hạ
    expect(s.wanted).toBe(3);
    expect(s.cops.length).toBe(9); // 3 sao → gọi thêm 9 cảnh sát
    expect(s.tracers.length).toBeGreaterThan(0);
  });

  it('bắn trượt không trúng ai: vẫn có tiếng súng, không hạ được cảnh sát', () => {
    const s = plain();
    s.wanted = 0;
    s.cops = [fakeCop(250, 100)]; // cùng đường, lệch 90° so với hướng bắn
    const ev = stepCity(s, inp({ fire: true, aim: 0 }), 1 / 60, constRng());
    expect(ev.gunshot).toBe(true);
    expect(ev.hitCop).toBe(false);
    expect(s.cops.some((c) => c.hp === COP_HP && Math.abs(c.x - 250) < 12 && c.y > 60 && c.y < 120)).toBe(true);
    expect(s.wanted).toBe(1); // bắn súng nơi công cộng
  });

  it('mất dấu cảnh sát đủ lâu thì giảm truy nã', () => {
    const s = plain(constRng(0.5));
    s.wanted = 2;
    s.seenT = WANTED_COOLDOWN - 0.01;
    s.cops = [fakeCop(10, CITY - 10)]; // ở góc xa
    const ev = stepCity(s, inp(), 0.05, constRng(0.5));
    expect(s.wanted).toBe(1);
    expect(ev.wantedDown).toBe(true);
  });

  it('cảnh sát ở gần thì không giảm truy nã', () => {
    const s = plain();
    s.wanted = 2;
    s.seenT = WANTED_COOLDOWN - 0.01;
    s.cops = [fakeCop(250 + 200, 250)];
    stepCity(s, inp(), 0.05, constRng());
    expect(s.wanted).toBe(2);
    expect(s.seenT).toBe(0);
  });

  it('trong xe trúng đạn: xe mất máu, người chơi mất ít máu hơn', () => {
    const s = plain(constRng(0));
    s.wanted = 1;
    s.player.onFoot = false; s.car.occupied = true;
    s.car.x = 250; s.car.y = 250; s.player.x = 250; s.player.y = 250;
    s.cops = [fakeCop(250 + 150, 250, { shootT: 0 })];
    stepCity(s, inp(), 1 / 60, constRng(0));
    expect(s.car.hp).toBeLessThan(CAR_HP);
    expect(s.player.hp).toBeGreaterThan(PLAYER_HP - 6);
    expect(s.player.hp).toBeLessThan(PLAYER_HP);
  });
});

describe('gta6 — nhiệm vụ & thời gian', () => {
  it('tới điểm hẹn lần 1 → sang chặng 2; tới lần 2 → nhận tiền, nhiệm vụ mới', () => {
    const s = plain(seeded(3));
    const rng = seeded(3);
    s.player.x = s.mission.x; s.player.y = s.mission.y;
    let ev = stepCity(s, inp(), 1 / 60, rng);
    expect(s.mission.stage).toBe(1);
    expect(ev.missionDone).toBe(false);
    expect(Math.hypot(s.mission.x - 1750, s.mission.y - 1750)).toBeGreaterThan(100);
    s.player.x = s.mission.x; s.player.y = s.mission.y;
    ev = stepCity(s, inp(), 1 / 60, rng);
    expect(ev.missionDone).toBe(true);
    expect(ev.cash).toBe(true);
    expect(s.money).toBe(MISSION_REWARD[0]);
    expect(s.missionsDone).toBe(1);
    expect(s.mission.idx).toBe(1);
    expect(s.mission.stage).toBe(0);
    expect(s.mission.time).toBe(s.mission.timeMax);
  });

  it('hết giờ nhiệm vụ → thất bại, đặt lại mục tiêu, không mất tiền', () => {
    const s = plain(seeded(5));
    s.money = 300;
    s.mission.time = 0.01;
    const ev = stepCity(s, inp(), 0.05, seeded(5));
    expect(ev.missionFail).toBe(true);
    expect(s.mission.stage).toBe(0);
    expect(s.mission.time).toBe(s.mission.timeMax);
    expect(s.money).toBe(300);
    expect(Math.hypot(s.mission.x - s.player.x, s.mission.y - s.player.y)).toBeGreaterThan(300);
  });

  it('nhiệm vụ đầu tiên đủ giờ và đặt xa người chơi', () => {
    const s = newCity(seeded(11));
    expect(s.mission.time).toBe(MISSION_TIME);
    expect(Math.hypot(s.mission.x - s.player.x, s.mission.y - s.player.y)).toBeGreaterThan(300);
  });

  it('nightFactor: ngày 0, đêm 1, chuyển mượt', () => {
    expect(nightFactor(0.1)).toBe(0);
    expect(nightFactor(0.3)).toBe(0);
    expect(nightFactor(0.475)).toBeCloseTo(0.5, 5);
    expect(nightFactor(0.55)).toBe(1);
    expect(nightFactor(0.75)).toBe(1);
    expect(nightFactor(0.95)).toBeCloseTo(0.5, 5);
    expect(nightFactor(1.0)).toBe(0);
  });

  it('đồng hồ tăng và quay vòng theo DAY_LEN', () => {
    const s = plain();
    const c0 = s.clock;
    run(s, {}, 1);
    expect(s.clock).toBeGreaterThan(c0);
    expect(s.clock).toBeLessThan(1);
  });

  it('giao thông chạy đúng làn, quấn vòng ở mép bản đồ', () => {
    const s = plain();
    s.traffic = [{ axis: 0, dir: 1, line: 750, x: 100, y: 0, speed: 200, color: '#fff' }];
    run(s, {}, 1);
    expect(s.traffic[0].x).toBeCloseTo(300, 0);
    expect(s.traffic[0].y).toBe(750 + 24);
    s.traffic[0].x = CITY + 85;
    stepCity(s, inp(), 1 / 60, constRng());
    expect(s.traffic[0].x).toBeLessThan(0);
    expect(s.traffic[0].x).toBeGreaterThan(-90);
  });

  it('người đi bộ đi trên vỉa hè, không chui vào toà nhà', () => {
    const s = plain(seeded(21));
    s.peds = newCity(seeded(21)).peds.slice(0, 8);
    for (let i = 0; i < 240; i++) stepCity(s, inp(), 1 / 60, seeded(21 + i));
    for (const p of s.peds) {
      if (p.downT > 0) continue;
      expect(hitSolid(p.x, p.y, 2)).toBeNull();
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(CITY);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(CITY);
    }
  });

  it('sở cảnh sát nằm trên đường, gần trung tâm', () => {
    expect(onRoad(POLICE_POINT.x, POLICE_POINT.y)).toBe(true);
    const police = BUILDINGS.find((b) => b.kind === 'police')!;
    expect(Math.hypot(police.x + police.w / 2 - POLICE_POINT.x, police.y + police.h / 2 - POLICE_POINT.y)).toBeLessThan(340);
  });

  it('thành phố mở rộng 6×6 ô phố (3000m) với nhiều công viên và gara', () => {
    expect(GRID).toBe(6);
    expect(CITY).toBe(3000);
    expect(ROAD_LINES.length).toBe(6);
    for (const l of ROAD_LINES) expect(onRoad(l, 1500)).toBe(true);
    expect(onRoad(1500 + ROAD_HALF + 20, 1500)).toBe(false);
    const parks = BUILDINGS.filter((b) => b.kind === 'park');
    const garages = BUILDINGS.filter((b) => b.kind === 'garage');
    expect(parks.length).toBeGreaterThanOrEqual(3);
    expect(garages.length).toBeGreaterThanOrEqual(3);
    // không toà nhà đặc nào chắn đường, kể cả ở nửa bản đồ mới
    for (const b of BUILDINGS) {
      if (!b.solid) continue;
      expect(b.x + b.w).toBeLessThanOrEqual(CITY);
      expect(b.y + b.h).toBeLessThanOrEqual(CITY);
      for (const l of ROAD_LINES) {
        expect(l > b.x && l < b.x + b.w && l > b.y && l < b.y + b.h).toBe(false);
      }
    }
  });
});
