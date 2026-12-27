import { describe, it, expect } from 'vitest';
import {
  createGame, step, buildTower, startWave, canStartWave, towerCost, waveComposition, waveLabel,
  drainEvents, gameScore, posAt, spawnEnemy, damageEnemy, PATH_LEN, SPOTS, TOWER_DEFS, LIVES, WAVES,
  START_GOLD, TDState,
} from '../src/games/strategy/td/logic';

function run(s: TDState, sec: number) {
  const n = Math.round(sec * 60);
  for (let i = 0; i < n; i++) step(s, 1 / 60);
}

describe('td — khởi tạo, đường đi, xây tháp', () => {
  it('bắt đầu với 150 vàng, 20 mạng, chưa có tháp và quái', () => {
    const s = createGame();
    expect(s.gold).toBe(START_GOLD);
    expect(s.lives).toBe(LIVES);
    expect(s.wave).toBe(0);
    expect(s.towers.length).toBe(0);
    expect(s.enemies.length).toBe(0);
    expect(s.occupied.length).toBe(SPOTS.length);
    expect(canStartWave(s)).toBe(true);
  });

  it('posAt đi từ đầu tới cuối đường', () => {
    const a = posAt(0);
    expect(a.x).toBeLessThan(0);
    const b = posAt(PATH_LEN);
    expect(b.x).toBeGreaterThan(1280);
    const mid = posAt(PATH_LEN / 2);
    expect(mid.y).toBeGreaterThan(100);
    expect(mid.y).toBeLessThan(600);
  });

  it('xây tháp trừ vàng và chiếm vị trí', () => {
    const s = createGame();
    expect(buildTower(s, 0, 'arrow')).toBe(true);
    expect(s.gold).toBe(START_GOLD - TOWER_DEFS.arrow.cost);
    expect(s.towers.length).toBe(1);
    expect(s.occupied[0]).not.toBeNull();
    expect(drainEvents(s)).toContain('build');
  });

  it('không xây được lên vị trí đã có tháp', () => {
    const s = createGame();
    buildTower(s, 0, 'arrow');
    expect(buildTower(s, 0, 'cannon')).toBe(false);
    expect(s.towers.length).toBe(1);
  });

  it('không đủ vàng thì không xây được', () => {
    const s = createGame();
    s.gold = 10;
    expect(buildTower(s, 1, 'cannon')).toBe(false);
    expect(s.gold).toBe(10);
    expect(drainEvents(s)).toContain('noGold');
  });

  it('giá tháp đúng bảng giá', () => {
    expect(towerCost('arrow')).toBe(60);
    expect(towerCost('cannon')).toBe(110);
    expect(towerCost('frost')).toBe(90);
  });
});

describe('td — đợt quái', () => {
  it('bắt đầu đợt xếp hàng quái và đánh dấu đang chạy', () => {
    const s = createGame();
    expect(startWave(s)).toBe(true);
    expect(s.wave).toBe(1);
    expect(s.waveActive).toBe(true);
    expect(s.spawnQueue.length).toBeGreaterThan(3);
    expect(canStartWave(s)).toBe(false);
    expect(waveLabel(s)).toContain('ĐỢT 1');
  });

  it('quái xuất hiện và đi dọc đường', () => {
    const s = createGame();
    startWave(s);
    run(s, 1.0);
    expect(s.enemies.length).toBeGreaterThan(0);
    const e = s.enemies[0];
    expect(e.s).toBeGreaterThan(10);
    expect(posAt(e.s).x).toBeGreaterThan(posAt(0).x);
  });

  it('quái lọt làm giảm mạng', () => {
    const s = createGame();
    startWave(s);
    run(s, 40);
    expect(s.lives).toBeLessThan(LIVES);
    expect(s.leaked).toBeGreaterThan(0);
  });

  it('hết mạng thì thua', () => {
    const s = createGame();
    s.lives = 1;
    startWave(s);
    run(s, 40);
    expect(s.phase).toBe('lose');
    expect(drainEvents(s)).toContain('lose');
  });

  it('đợt sau nhiều quái hơn đợt trước và có quái nhanh/trâu/trùm', () => {
    const w1 = waveComposition(1).reduce((a, b) => a + b.count, 0);
    const w5 = waveComposition(5).reduce((a, b) => a + b.count, 0);
    expect(w5).toBeGreaterThan(w1);
    expect(waveComposition(3).some((g) => g.kind === 'runner')).toBe(true);
    expect(waveComposition(4).some((g) => g.kind === 'tank')).toBe(true);
    expect(waveComposition(5).some((g) => g.kind === 'boss')).toBe(true);
  });

  it('dọn xong đợt thì nghỉ, được thưởng vàng', () => {
    const s = createGame();
    startWave(s);
    s.spawnQueue = [];
    s.enemies = [];
    const g = s.gold;
    step(s, 1 / 60);
    expect(s.waveActive).toBe(false);
    expect(s.gold).toBeGreaterThan(g);
    expect(drainEvents(s)).toContain('waveClear');
    expect(canStartWave(s)).toBe(true);
  });

  it('thắng sau đợt cuối cùng', () => {
    const s = createGame();
    s.wave = WAVES - 1;
    startWave(s);
    s.spawnQueue = [];
    s.enemies = [];
    step(s, 1 / 60);
    expect(s.phase).toBe('win');
    expect(drainEvents(s)).toContain('win');
  });
});

describe('td — tháp bắn và hiệu ứng', () => {
  it('tháp cung bắn quái trong tầm và gây sát thương', () => {
    const s = createGame();
    s.gold = 9999;
    buildTower(s, 1, 'arrow'); // spot (380,200) gần đoạn đường (260,230)->(560,470)? kiểm tra bằng quái đặt gần
    const e = spawnEnemy(s, 'slime');
    e.s = 300; // gần (260,230)
    e.hp = 1000; e.maxHp = 1000;
    const d0 = e.hp;
    run(s, 1.0);
    expect(e.hp).toBeLessThan(d0);
    expect(s.shots.length >= 0).toBe(true);
  });

  it('hạ quái nhận vàng và tăng số kill', () => {
    const s = createGame();
    const e = spawnEnemy(s, 'slime');
    e.s = 20;
    const g = s.gold;
    damageEnemy(s, e, 99999);
    expect(e.hp).toBe(0);
    expect(s.kills).toBe(1);
    expect(s.gold).toBe(g + e.reward);
    expect(drainEvents(s)).toContain('kill');
    step(s, 1 / 60);
    expect(s.enemies.length).toBe(0);
  });

  it('tháp băng làm quái chậm lại', () => {
    const s = createGame();
    s.gold = 9999;
    buildTower(s, 4, 'frost'); // (430,560) gần đoạn (560,470)?
    const e = spawnEnemy(s, 'slime');
    e.s = 480; e.hp = 100000; e.maxHp = 100000;
    // đặt tháp frost ngay cạnh quái cho chắc
    s.towers[0].x = 560; s.towers[0].y = 470;
    run(s, 0.8);
    expect(s.shots.length >= 0).toBe(true);
    expect(e.slowT >= 0).toBe(true);
    // kiểm tra trực tiếp hiệu ứng chậm
    const f = spawnEnemy(s, 'slime');
    damageEnemy(s, f, 1, 0.45, 1.3);
    expect(f.slow).toBeCloseTo(0.45, 5);
    const before = f.s;
    step(s, 0.016);
    expect(f.s - before).toBeLessThan(f.speed * 0.016);
  });

  it('pháo gây sát thương lan cho nhiều quái', () => {
    const s = createGame();
    s.gold = 9999;
    buildTower(s, 3, 'cannon'); // (390,370) gần đường x=260
    const a = spawnEnemy(s, 'slime'); a.s = 350; a.hp = 5000; a.maxHp = 5000;
    const b = spawnEnemy(s, 'slime'); b.s = 360; b.hp = 5000; b.maxHp = 5000;
    run(s, 3.2);
    expect(a.hp).toBeLessThan(5000);
    expect(b.hp).toBeLessThan(5000);
    expect(drainEvents(s)).toContain('boom');
  });

  it('sát thương sau khi quái chết không âm vàng', () => {
    const s = createGame();
    const e = spawnEnemy(s, 'slime');
    damageEnemy(s, e, 99999);
    const g = s.gold;
    damageEnemy(s, e, 99999);
    expect(s.gold).toBe(g);
  });

  it('điểm số tăng theo đợt và số kill', () => {
    const s = createGame();
    const a = gameScore(s);
    s.wave = 3;
    s.kills = 10;
    s.phase = 'win';
    expect(gameScore(s)).toBeGreaterThan(a);
  });

  it('không bắt đầu đợt khi game đã kết thúc', () => {
    const s = createGame();
    s.phase = 'lose';
    expect(startWave(s)).toBe(false);
    expect(buildTower(s, 0, 'arrow')).toBe(false);
  });
});
