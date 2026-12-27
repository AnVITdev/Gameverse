import { describe, it, expect } from 'vitest';
import {
  FEATURES, GROUPS, createGame, update, interact, fireAt, fireAuto, useBarrage, useWhirl, useRepair,
  buyGood, sellGood, sellAllGoods, buyProvision, upgradeShip, hireCrew, payBounty, upgradeCost,
  goodPrice, marketRows, fishAction, collectRelic, repairAtPort, claimBounty, refreshQuests, hurtPlayer, addXp, xpNeed,
  serializeState, deserializeState, drainEvents, gameScore, legendRank, isNight, hasRelic,
  shipMaxHp, cargoCapOf, cargoUsed, cannonDmgOf, reloadTimeOf, titleOf, mainProgress, questText,
  pickFish, eligibleFish, FISH_SPOTS, RELICS, ISLANDS, CHESTS, GOODS, RELIC_BY_ID, FISH_TOTAL,
  WHIRLPOOLS, dailySeedFor, dateKey, ENEMY_DEFS, spawnEnemy, damageEnemy, ISLAND_BY_ID,
  HS, InteractResult,
} from '../src/games/flagship/haitrinh/logic';

const STEP = 1 / 60;
function run(s: HS, sec: number, input: { throttle?: number; turn?: number; anchor?: boolean; boost?: boolean } = {}) {
  const n = Math.round(sec * 60);
  const inp = { throttle: input.throttle ?? 0, turn: input.turn ?? 0, anchor: input.anchor, boost: input.boost };
  for (let i = 0; i < n; i++) update(s, STEP, inp);
}
function goPort(s: HS, id = 'binhminh') {
  const isl = ISLAND_BY_ID[id];
  s.x = isl.x + isl.r + 40; s.y = isl.y;
}
function goIsland(s: HS, id: string) {
  const isl = ISLAND_BY_ID[id];
  s.x = isl.x + isl.r + 30; s.y = isl.y;
}

describe('haitrinh – bách khoa 100 tính năng', () => {
  it('có đúng 100 tính năng, id duy nhất, đủ trường và nhóm hợp lệ', () => {
    expect(FEATURES.length).toBe(100);
    const ids = new Set(FEATURES.map((f) => f.id));
    expect(ids.size).toBe(100);
    const groupIds = new Set(GROUPS.map((g) => g.id));
    for (const f of FEATURES) {
      expect(f.id).toMatch(/^[a-z0-9-]+$/);
      expect(f.name.length).toBeGreaterThan(2);
      expect(f.desc.length).toBeGreaterThan(5);
      expect(f.icon.length).toBeGreaterThan(0);
      expect(groupIds.has(f.group)).toBe(true);
    }
    // Cân bằng nhóm: mỗi nhóm ít nhất 8 mục
    for (const g of GROUPS) {
      expect(FEATURES.filter((f) => f.group === g.id).length).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('haitrinh – khởi tạo & thế giới', () => {
  it('trạng thái đầu đầy đủ, 12 đảo, 8 mặt hàng, 6 cổ vật, 8 rương, 10 điểm câu', () => {
    const s = createGame({ seed: 12345 });
    expect(s.phase).toBe('playing');
    expect(s.hp).toBe(120);
    expect(shipMaxHp(s)).toBe(120);
    expect(s.level).toBe(1);
    expect(s.crew).toBe(2);
    expect(ISLANDS.length).toBe(12);
    expect(GOODS.length).toBe(8);
    expect(RELICS.length).toBe(6);
    expect(CHESTS.length).toBe(8);
    expect(FISH_SPOTS.length).toBe(10);
    expect(FISH_TOTAL).toBe(12);
    expect(s.chests.length).toBe(8);
    expect(s.bounties.length).toBe(3);
    expect(s.sideQuests.length).toBe(3);
    expect(Object.keys(s.codex).length).toBeGreaterThan(0);
    expect(s.floats.length).toBe(16);
  });

  it('hạt giống tái lập cùng kết quả', () => {
    const a = createGame({ seed: 777 }), b = createGame({ seed: 777 });
    expect(serializeState(a)).toBe(serializeState(b));
    expect(a.x).toBe(b.x);
  });

  it('mùa hằng ngày dùng hạt giống theo ngày', () => {
    const key = '2026-12-27';
    expect(dateKey(new Date(2026, 11, 27))).toBe(key);
    expect(dailySeedFor(key)).toBe(dailySeedFor(key));
    const s = createGame({ daily: true, dailyKey: key });
    expect(s.seed).toBe(dailySeedFor(key));
    expect(s.daily).toBe(true);
  });

  it('tàu chạy được bằng ga, căng buồm và thả neo phanh', () => {
    const s = createGame({ seed: 5 });
    s.heading = 0;
    const x0 = s.x, y0 = s.y;
    run(s, 2, { throttle: 1 });
    expect(Math.hypot(s.x - x0, s.y - y0)).toBeGreaterThan(120);
    expect(s.speed).toBeGreaterThan(100);
    // thả neo
    run(s, 1.5, { throttle: 1, anchor: true });
    expect(Math.abs(s.speed)).toBeLessThan(60);
    // căng buồm: boostT > 0 sau khi nhấn
    update(s, STEP, { throttle: 1, boost: true, turn: 0 });
    expect(s.boostT).toBeGreaterThan(1);
    expect(s.codex['ctrl-boost']).toBe(1);
  });

  it('đổi ngày đêm và trả lương lúc bình minh', () => {
    const s = createGame({ seed: 9 });
    expect(isNight(23)).toBe(true);
    expect(isNight(12)).toBe(false);
    s.hour = 18.95; const g0 = s.gold, f0 = s.food;
    run(s, 3);
    expect(isNight(s.hour)).toBe(true);
    s.hour = 4.95;
    run(s, 3);
    expect(isNight(s.hour)).toBe(false);
    expect(s.gold).toBeLessThan(g0);
    expect(s.food).toBeLessThan(f0);
    expect(s.codex['port-wages']).toBe(1);
  });
});

describe('haitrinh – thương mại & nâng cấp', () => {
  it('giá động, mua bán trừ kho và cộng kho, giới hạn khoang hàng', () => {
    const s = createGame({ seed: 42 });
    const rows = marketRows(s, 'binhminh');
    expect(rows.length).toBe(8);
    const cheap = rows.find((r) => r.tag === 'cheap')!;
    expect(cheap).toBeTruthy();
    const p = goodPrice(s, 'binhminh', cheap.id);
    const g0 = s.gold, st0 = s.stock['binhminh'][cheap.id];
    expect(buyGood(s, 'binhminh', cheap.id, 2)).toBe(true);
    expect(s.gold).toBe(g0 - p.buy * 2);
    expect(s.cargo[cheap.id]).toBe(2);
    expect(s.stock['binhminh'][cheap.id]).toBe(st0 - 2);
    // bán lại
    const rev = p.sell * 2;
    expect(sellGood(s, 'binhminh', cheap.id, 2)).toBe(true);
    expect(s.cargo[cheap.id]).toBe(0);
    expect(s.gold).toBe(g0 - p.buy * 2 + rev);
    expect(s.counters.tradeSpent).toBe(p.buy * 2);
  });

  it('không mua khi thiếu vàng hoặc đầy khoang', () => {
    const s = createGame({ seed: 43 });
    expect(buyGood(s, 'binhminh', 'covat', 99)).toBe(false);
    s.gold = 99999; s.stock['binhminh'].covat = 50;
    expect(buyGood(s, 'binhminh', 'covat', cargoCapOf(s) + 1)).toBe(false);
    expect(buyGood(s, 'binhminh', 'covat', 5)).toBe(true);
    expect(cargoUsed(s)).toBe(5);
    const total = sellAllGoods(s, 'binhminh');
    expect(total).toBeGreaterThan(0);
    expect(cargoUsed(s)).toBe(0);
  });

  it('mua lương thực/gỗ, sửa tàu và nâng cấp 4 loại tàu', () => {
    const s = createGame({ seed: 44 });
    s.gold = 5000;
    expect(buyProvision(s, 'food', 3)).toBe(true);
    expect(buyProvision(s, 'wood', 4)).toBe(true);
    s.hp = 50; s.wood = 30; s.gold = 1000;
    const hp0 = s.hp;
    s.x = 1800; s.y = 1800;
    expect(interact(s)).toBe('none'); // chưa ở cảng
    goPort(s);
    expect(interact(s)).toBe('port');
    // repair dùng hàm gián tiếp qua port không có, gọi trực tiếp
    expect(repairAtPort(s)).toBe(true);
    expect(s.hp).toBeGreaterThan(hp0);
    for (const key of ['hull', 'sail', 'cannon', 'cargo'] as const) {
      expect(upgradeCost(s, key)).toBeTruthy();
      expect(upgradeShip(s, key)).toBe(true);
    }
    expect(shipMaxHp(s)).toBeGreaterThan(120);
    expect(cargoCapOf(s)).toBeGreaterThan(30);
    expect(cannonDmgOf(s)).toBeGreaterThan(12);
    expect(reloadTimeOf(s)).toBeLessThan(1.15);
  });

  it('tuyển thủy thủ tối đa 6 và nộp phạt xóa truy nã', () => {
    const s = createGame({ seed: 45 });
    s.gold = 5000;
    for (let i = 0; i < 6; i++) hireCrew(s);
    expect(s.crew).toBe(6);
    expect(hireCrew(s)).toBe(false);
    s.bountyStars = 3;
    expect(payBounty(s)).toBe(true);
    expect(s.bountyStars).toBe(0);
    expect(s.gold).toBeLessThan(5000);
  });

  it('cảng mở khóa tính năng và bảng treo thưởng nhận khi đủ tiến độ', () => {
    const s = createGame({ seed: 46 });
    goPort(s);
    expect(interact(s)).toBe('port');
    expect(s.codex['port-dock']).toBe(1);
    const b = s.bounties[0];
    b.prog = b.need;
    const g0 = s.gold;
    expect(claimBounty(s, 0)).toBe(true);
    expect(s.gold).toBeGreaterThan(g0);
    expect(s.bounties[0].id).not.toBe(b.id);
  });
});

describe('haitrinh – khám phá, cổ vật, kho báu, câu cá', () => {
  it('khám phá đảo đầu tiên nhận XP và đánh dấu hải đồ', () => {
    const s = createGame({ seed: 50 });
    goIsland(s, 'sanho');
    run(s, 0.5);
    expect(s.discovered.sanho).toBe(true);
    expect(s.counters.discovered).toBeGreaterThanOrEqual(1);
    expect(s.xp).toBeGreaterThan(0);
    expect(s.explored.some(Boolean)).toBe(true);
  });

  it('thu thập cổ vật, Ngọc Long Vương chỉ hiện ban đêm', () => {
    const s = createGame({ seed: 51 });
    goIsland(s, 'trangvang');
    s.hour = 12;
    run(s, 0.1);
    expect(interact(s)).toBe('relicLocked');
    s.hour = 23; run(s, 0.1);
    expect(interact(s)).toBe('relic');
    expect(hasRelic(s, 'pearl')).toBe(true);
    expect(s.codex['relic-pearl']).toBe(1);
    expect(s.codex['night-moon']).toBe(1);
    // Đèn Hồn Ma mở toàn bộ hải đồ
    goIsland(s, 'haidang');
    expect(interact(s)).toBe('relic');
    expect(s.mapRevealed).toBe(true);
    expect(s.explored.every(Boolean)).toBe(true);
    expect(s.codex['relic-lantern']).toBe(1);
    // không thu lại được cổ vật đã có
    expect(interact(s)).not.toBe('relic');
  });

  it('đào kho báu nhận vàng và hàng, mở khóa tính năng', () => {
    const s = createGame({ seed: 52 });
    const c = s.chests[0];
    s.x = c.x; s.y = c.y;
    const g0 = s.gold;
    expect(interact(s)).toBe('chest');
    expect(s.chests[0].opened).toBe(true);
    expect(s.gold).toBeGreaterThan(g0);
    expect(s.cargo[c.good]).toBeGreaterThanOrEqual(c.qty);
    expect(s.counters.treasures).toBe(1);
    expect(s.codex['dig-treasure']).toBe(1);
    expect(interact(s)).not.toBe('chest');
  });

  it('câu cá hai nhịp: chờ cắn → giật cần → canh vạch xanh bắt cá', () => {
    const s = createGame({ seed: 53 });
    s.x = FISH_SPOTS[0].x; s.y = FISH_SPOTS[0].y;
    expect(interact(s)).toBe('fishStart');
    expect(s.fishing).not.toBeNull();
    for (let i = 0; i < 600 && s.fishing?.phase === 'wait'; i++) update(s, STEP, { throttle: 0, turn: 0 });
    expect(s.fishing?.phase).toBe('hook');
    expect(fishAction(s)).toBe('fishHook');
    expect(s.fishing?.phase).toBe('reel');
    // chỉnh kim vào đúng vạch xanh để chắc chắn bắt được
    s.fishing!.zc = s.fishing!.zm;
    const caught0 = s.counters.fishCaught;
    expect(fishAction(s)).toBe('fishCatch');
    expect(s.counters.fishCaught).toBe(caught0 + 1);
    expect(Object.keys(s.fish).length).toBe(1);
    expect(s.fishing).toBeNull();
    const rec = Object.values(s.fish)[0];
    expect(rec.best).toBeGreaterThan(0);
  });

  it('câu trượt: bấm lệch vạch xanh thì cá thoát', () => {
    const s = createGame({ seed: 54 });
    s.x = FISH_SPOTS[1].x; s.y = FISH_SPOTS[1].y;
    expect(interact(s)).toBe('fishStart');
    for (let i = 0; i < 600 && s.fishing?.phase === 'wait'; i++) update(s, STEP, { throttle: 0, turn: 0 });
    expect(s.fishing?.phase).toBe('hook');
    expect(fishAction(s)).toBe('fishHook');
    s.fishing!.zc = 1; s.fishing!.zm = 0.2;
    expect(fishAction(s)).toBe('fishMiss');
    expect(s.fishing).toBeNull();
  });

  it('loài cá theo điều kiện vùng và ban đêm', () => {
    const s = createGame({ seed: 55 });
    const iceSpot = FISH_SPOTS.find((f) => f.biome === 'ice')!;
    const list = eligibleFish(s, iceSpot);
    expect(list.length).toBeGreaterThan(0);
    expect(list.some((f) => f.id === 'cabang')).toBe(true);
    expect(list.some((f) => f.id === 'cala')).toBe(false);
    s.hour = 23;
    const allNight = eligibleFish(s, iceSpot);
    expect(allNight.some((f) => f.id === 'caden')).toBe(true);
    for (let i = 0; i < 20; i++) {
      const f = pickFish(s, iceSpot);
      expect(f).toBeTruthy();
    }
  });
});

describe('haitrinh – chiến đấu, trùm & kết thúc', () => {
  it('bắn pháo, tự ngắm, hạ tàu địch nhận vàng và XP', () => {
    const s = createGame({ seed: 60 });
    const e = spawnEnemy(s, 'pirate', s.x + 160, s.y);
    const g0 = s.gold, k0 = s.counters.shipsSunk;
    expect(fireAuto(s)).toBe(true);
    expect(s.reload).toBeGreaterThan(0);
    // bắn liên tục tới khi hạ tàu
    for (let i = 0; i < 1200 && s.enemies.includes(e); i++) {
      update(s, STEP, { throttle: 0, turn: 0 });
      fireAuto(s);
    }
    expect(s.enemies.includes(e)).toBe(false);
    expect(s.counters.shipsSunk).toBe(k0 + 1);
    expect(s.gold).toBeGreaterThan(g0);
    expect(s.codex['combat-broadside']).toBe(1);
  });

  it('kỹ năng Bão Đạn, Xoáy Nước và Sửa chữa cần cổ vật / nguyên liệu', () => {
    const s = createGame({ seed: 61 });
    expect(useBarrage(s)).toBe(false);
    expect(useWhirl(s)).toBe(false);
    s.relics.push('stormdrum', 'trident');
    expect(useBarrage(s)).toBe(true);
    expect(s.projectiles.length).toBe(12);
    expect(s.qCd).toBeGreaterThan(0);
    expect(useWhirl(s)).toBe(true);
    expect(s.maelstrom).not.toBeNull();
    s.hp = 40; s.wood = 10; s.gold = 100;
    expect(useRepair(s)).toBe(true);
    expect(s.hp).toBeGreaterThan(40);
    expect(useRepair(s)).toBe(false);
  });

  it('đạn địch gây sát thương, giáp giảm đòn, hết máu thì thua', () => {
    const s = createGame({ seed: 62 });
    s.hp = 15;
    s.projectiles.push({ x: s.x, y: s.y, vx: 0, vy: 0, dmg: 20, life: 1, from: 'enemy', kind: 'ball', r: 5 });
    update(s, STEP, { throttle: 0, turn: 0 });
    expect(s.hp).toBeLessThan(15);
    s.hp = 6;
    hurtPlayer(s, 50, 'shot');
    expect(s.phase).toBe('dead');
  });

  it('bắt sống tàu địch yếu máu bằng E', () => {
    const s = createGame({ seed: 63 });
    const e = spawnEnemy(s, 'frigate', s.x + 50, s.y);
    e.hp = e.maxHp * 0.2;
    const sunk0 = s.counters.shipsSunk;
    expect(interact(s)).toBe('board');
    expect(s.codex['combat-boarding']).toBe(1);
    expect(s.counters.shipsSunk).toBe(sunk0 + 1);
    const e2 = spawnEnemy(s, 'pirate', s.x + 40, s.y);
    expect(interact(s)).toBe('boardFail');
    expect(s.enemies.includes(e2)).toBe(true);
  });

  it('Kraken chỉ xuất hiện khi đủ 4 cổ vật, đánh bại thì thắng', () => {
    const s = createGame({ seed: 64 });
    const lair = ISLAND_BY_ID.longvuong;
    goIsland(s, 'longvuong');
    s.relics = ['compass', 'stormdrum'];
    run(s, 0.3);
    expect(s.kraken).toBeNull();
    s.relics = ['compass', 'stormdrum', 'sunstone', 'trident'];
    run(s, 0.3);
    expect(s.kraken).not.toBeNull();
    expect(s.codex['combat-kraken']).toBe(1);
    s.kraken!.tentT = 0;
    run(s, 0.1);
    expect(s.enemies.some((e) => e.kind === 'tentacle')).toBe(true);
    // bắn một viên vào lõi
    s.kraken!.hp = 10;
    s.projectiles.push({ x: lair.x, y: lair.y, vx: 0, vy: 0, dmg: 50, life: 1, from: 'player', kind: 'ball', r: 5 });
    update(s, STEP, { throttle: 0, turn: 0 });
    expect(s.krakenDefeated).toBe(true);
    expect(s.phase).toBe('win');
    expect(s.codex['ending-legend']).toBe(1);
    expect(legendRank(s)).toMatch(/^[SABC]$/);
    expect(gameScore(s)).toBeGreaterThan(0);
  });

  it('trùm Thuyền Trưởng Bóng Đêm xuất hiện gần Hang Hắc Thạch', () => {
    const s = createGame({ seed: 65 });
    goIsland(s, 'hacthach');
    run(s, 0.3);
    const cap = s.enemies.find((e) => e.kind === 'captain');
    expect(cap).toBeTruthy();
    expect(s.captainSpawned).toBe(true);
    cap!.hp = 5;
    damageEnemy(s, cap!, 99);
    expect(s.captainDead).toBe(true);
    expect(s.codex['boss-pirate']).toBe(1);
  });
});

describe('haitrinh – tiến trình, nhiệm vụ, lưu và tính năng', () => {
  it('nhiệm vụ chính 5 chương tự hoàn thành khi đủ điều kiện', () => {
    const s = createGame({ seed: 70 });
    expect(s.mainIdx).toBe(0);
    // chương 1: khám phá 3 đảo
    s.counters.discovered = 3; run(s, 0.05);
    expect(s.mainIdx).toBeGreaterThanOrEqual(1);
    // chương 2: 2 cổ vật
    collectRelic(s, 'compass'); collectRelic(s, 'stormdrum');
    run(s, 0.05);
    expect(s.counters.questsDone).toBeGreaterThanOrEqual(2);
    expect(questText(s)).toContain('Ch.');
    refreshQuests(s);
    expect(mainProgress(s).need).toBeGreaterThan(0);
  });

  it('nhiệm vụ phụ Thương Lộ, Săn Cá, Dẹp Cướp tự động xong', () => {
    const s = createGame({ seed: 71 });
    s.counters.tradeRevenue = 500; s.counters.tradeSpent = 100;
    s.counters.fishCaught = 5; s.counters.pirateKills = 6;
    refreshQuests(s);
    expect(s.sideQuests.every((q) => q.done)).toBe(true);
    expect(s.codex['quest-side']).toBe(1);
  });

  it('lưu và nạp lại giữ nguyên trạng thái, chặn dữ liệu hỏng', () => {
    const s = createGame({ seed: 72 });
    s.gold = 4321;
    s.relics.push('sunstone'); s.hp = 77;
    const txt = serializeState(s);
    const loaded = deserializeState(txt)!;
    expect(loaded).not.toBeNull();
    expect(loaded.gold).toBe(4321);
    expect(loaded.relics).toContain('sunstone');
    expect(loaded.hp).toBe(77);
    expect(loaded.seed).toBe(s.seed);
    expect(deserializeState('{}')).toBeNull();
    expect(deserializeState('not json')).toBeNull();
  });

  it('kinh nghiệm lên cấp, danh hiệu và điểm xếp hạng', () => {
    const s = createGame({ seed: 73 });
    const need = xpNeed(1);
    addXp(s, need + 5);
    expect(s.level).toBe(2);
    expect(s.xp).toBe(5);
    expect(s.codex['prog-levelup']).toBe(1);
    expect(titleOf(s)).toBe('Thủy Thủ');
    s.level = 7;
    expect(titleOf(s)).toBe('Huyền Thoại Biển Cả');
    s.gold = 5000;
    expect(['S', 'A', 'B', 'C']).toContain(legendRank(s));
  });

  it('mọi tính năng trong bách khoa đều có thể mở khóa (id tồn tại trong logic)', () => {
    const s = createGame({ seed: 74 });
    // Mô phỏng mở khóa tất cả các id hợp lệ
    const ids = new Set(FEATURES.map((f) => f.id));
    for (const k of Object.keys(s.codex)) expect(ids.has(k)).toBe(true);
    // Nhóm id thực tế được logic dùng phải nằm trong FEATURES
    const srcIds = ['ui-hud', 'ui-minimap', 'ui-codex', 'ui-bossbar', 'ui-toasts', 'qa-save', 'access-settings', 'audio-sfx', 'audio-ambient'];
    for (const id of srcIds) expect(ids.has(id)).toBe(true);
  });

  it('sự kiện được xả sạch bởi drainEvents và không phình vô hạn', () => {
    const s = createGame({ seed: 75 });
    drainEvents(s);
    for (let i = 0; i < 500; i++) update(s, STEP, { throttle: 1, turn: 0.3 });
    expect(s.events.length).toBeLessThanOrEqual(48);
    const ev = drainEvents(s);
    expect(Array.isArray(ev)).toBe(true);
    expect(s.events.length).toBe(0);
  });
});
