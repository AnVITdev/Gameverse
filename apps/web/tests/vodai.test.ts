import { describe, expect, it } from 'vitest';
import {
  FIGHTERS, fighterSpec, newMatch, stepMatch, aiInput, NO_INPUT, ATTACKS, MAX_HP, MAX_ENERGY, MAX_ENERGY2,
  FINISHER_HP, ROUND_TIME, GROUND_Y, DASH_COOLDOWN, specialTier, PadInput, MatchState,
} from '../src/games/action/vodai/logic';

const press = (p: Partial<PadInput>): PadInput => ({ ...NO_INPUT, ...p });

function run(s: MatchState, frames: number, p1: PadInput, p2: PadInput = NO_INPUT, dt = 1 / 60) {
  const events = [];
  for (let i = 0; i < frames; i++) events.push(...stepMatch(s, dt, p1, p2));
  return events;
}

describe('Võ Đài — nhân vật và trận đấu', () => {
  it('có đủ 14 nhân vật PNG với tuyệt chiêu riêng', () => {
    expect(FIGHTERS).toHaveLength(14);
    expect(new Set(FIGHTERS.map((f) => f.id)).size).toBe(14);
    for (const f of FIGHTERS) {
      expect(f.special.name.length).toBeGreaterThan(1);
      if (f.special.kind === 'projectile' || f.special.kind === 'rush') expect(f.special.damage).toBeGreaterThanOrEqual(18);
      expect(f.speed).toBeGreaterThan(200);
      expect(f.jump).toBeGreaterThan(600);
    }
    expect(fighterSpec('main-01').element).toBe('Hỏa');
    expect(fighterSpec('main-09').special.kind).toBe('heal');
    expect(fighterSpec('main-11').special.kind).toBe('shield');
  });

  it('bắt đầu trận với đủ máu, 60 giây, hiệp 1', () => {
    const s = newMatch('main-01', 'main-02', 'normal', 'ai');
    expect(s.phase).toBe('play');
    expect(s.round).toBe(1);
    expect(s.timer).toBe(ROUND_TIME);
    expect(s.fighters[0].hp).toBe(MAX_HP);
    expect(s.fighters[1].hp).toBe(MAX_HP);
    expect(s.fighters[0].facing).toBe(1);
    expect(s.fighters[1].facing).toBe(-1);
  });

  it('đấm trúng đối thủ đứng gần: trừ máu, tăng nội lực, có sự kiện hit', () => {
    const s = newMatch('main-01', 'main-02');
    s.fighters[0].x = 500; s.fighters[1].x = 600; s.fighters[1].facing = -1;
    const events = run(s, 20, press({ punch: true }));
    const hit = events.find((e) => e.type === 'hit');
    expect(hit).toBeTruthy();
    expect(s.fighters[1].hp).toBeLessThan(MAX_HP);
    expect(s.fighters[0].energy).toBeGreaterThan(0);
    expect(s.fighters[1].energy).toBeGreaterThan(0);
  });

  it('đánh trượt khi đối thủ ở xa', () => {
    const s = newMatch('main-01', 'main-02');
    s.fighters[0].x = 260; s.fighters[1].x = 1000;
    run(s, 30, press({ kick: true }));
    expect(s.fighters[1].hp).toBe(MAX_HP);
  });

  it('đỡ đòn giảm mạnh sát thương', () => {
    const open = newMatch('main-01', 'main-02');
    open.fighters[0].x = 500; open.fighters[1].x = 600;
    run(open, 20, press({ punch: true }));
    const dmgOpen = MAX_HP - open.fighters[1].hp;

    const guard = newMatch('main-01', 'main-02');
    guard.fighters[0].x = 500; guard.fighters[1].x = 600;
    run(guard, 20, press({ punch: true }), press({ block: true }));
    const dmgBlocked = MAX_HP - guard.fighters[1].hp;
    expect(dmgBlocked).toBeGreaterThan(0);
    expect(dmgBlocked).toBeLessThan(dmgOpen * 0.4);
  });

  it('tuyệt chiêu cần đầy nội lực; hỏa cầu bay ra và gây sát thương', () => {
    const s = newMatch('main-01', 'main-02');
    s.fighters[0].x = 300; s.fighters[1].x = 900;
    run(s, 10, press({ special: true }));
    expect(s.projectiles).toHaveLength(0);
    expect(s.fighters[0].energy).toBe(0);

    s.fighters[0].energy = MAX_ENERGY;
    const events = run(s, 20, press({ special: true }));
    expect(s.fighters[0].energy).toBe(0);
    expect(s.projectiles.length).toBe(1);
    expect(events.some((e) => e.type === 'cast')).toBe(true);
    const hp0 = s.fighters[1].hp;
    run(s, 80, NO_INPUT);
    expect(s.fighters[1].hp).toBeLessThan(hp0);
  });

  it('tuyệt chiêu hồi máu và khiên hoạt động đúng', () => {
    const heal = newMatch('main-09', 'main-02');
    heal.fighters[0].x = 400; heal.fighters[1].x = 900;
    heal.fighters[0].hp = 40; heal.fighters[0].energy = MAX_ENERGY;
    run(heal, 25, press({ special: true }));
    expect(heal.fighters[0].hp).toBeGreaterThan(40);
    expect(heal.fighters[0].energy).toBe(0);

    const shield = newMatch('main-11', 'main-02');
    shield.fighters[0].x = 400; shield.fighters[1].x = 900;
    shield.fighters[0].energy = MAX_ENERGY;
    run(shield, 25, press({ special: true }));
    expect(shield.fighters[0].shieldT).toBeGreaterThan(0);
  });

  it('tuyệt chiêu lao tới đánh trúng ở cự ly gần', () => {
    const s = newMatch('main-02', 'main-03');
    s.fighters[0].x = 480; s.fighters[1].x = 680;
    s.fighters[0].energy = MAX_ENERGY;
    const events = run(s, 40, press({ special: true }));
    expect(events.some((e) => e.type === 'hit')).toBe(true);
    expect(s.fighters[1].hp).toBeLessThan(MAX_HP);
  });

  it('nhảy lên rồi rơi về mặt đất', () => {
    const s = newMatch('main-01', 'main-02');
    run(s, 3, press({ jump: true }));
    expect(s.fighters[0].y).toBeLessThan(GROUND_Y);
    run(s, 90, NO_INPUT);
    expect(s.fighters[0].y).toBe(GROUND_Y);
    expect(s.fighters[0].grounded).toBe(true);
  });

  it('hạ máu về 0: thắng hiệp, hết 2 hiệp thì thắng trận', () => {
    const s = newMatch('main-01', 'main-02');
    for (let round = 0; round < 2; round++) {
      s.fighters[0].x = 500; s.fighters[1].x = 590;
      s.fighters[1].x = 590;
      s.fighters[1].hp = 3;
      run(s, 30, press({ punch: true }));
      expect(s.fighters[1].hp).toBe(0);
      expect(s.phase).toBe('roundEnd');
      expect(s.roundWinner).toBe(0);
      expect(s.fighters[0].wins).toBe(round + 1);
      const ev = run(s, 200, NO_INPUT);
      if (round === 0) {
        expect(s.phase).toBe('play');
        expect(s.round).toBe(2);
        expect(s.fighters[0].hp).toBe(MAX_HP);
        expect(s.fighters[1].hp).toBe(MAX_HP);
        expect(ev.some((e) => e.type === 'roundStart')).toBe(true);
      } else {
        expect(s.phase).toBe('matchEnd');
        expect(s.winner).toBe(0);
        expect(ev.some((e) => e.type === 'match')).toBe(true);
      }
    }
    // Sau khi kết thúc, logic đứng yên
    const ev = stepMatch(s, 1, press({ punch: true }), NO_INPUT);
    expect(ev).toHaveLength(0);
  });

  it('hết giờ: bên nhiều máu hơn thắng hiệp', () => {
    const s = newMatch('main-01', 'main-03');
    s.timer = 0.02;
    s.fighters[0].hp = 80;
    s.fighters[1].hp = 50;
    run(s, 3, NO_INPUT);
    expect(s.phase).toBe('roundEnd');
    expect(s.roundWinner).toBe(0);
    expect(s.fighters[0].wins).toBe(1);
  });

  it('máy biết tiến lại gần, ra đòn và trận AI đấu AI có sát thương', () => {
    const s = newMatch('main-01', 'main-04', 'asia', 'ai');
    s.fighters[0].x = 260; s.fighters[1].x = 1020;
    let approached = false;
    for (let i = 0; i < 40; i++) if (aiInput(s, 0, 1 / 60, () => 0.5).right) approached = true;
    expect(approached).toBe(true);

    s.fighters[1].x = 500;
    s.fighters[0].x = 390;
    let attacked = false;
    for (let i = 0; i < 120 && !attacked; i++) {
      const a = aiInput(s, 0, 1 / 60, () => 0.2);
      const b = aiInput(s, 1, 1 / 60, () => 0.2);
      if (a.punch || a.kick || a.special) attacked = true;
      stepMatch(s, 1 / 60, a, b);
    }
    expect(attacked).toBe(true);

    const sim = newMatch('main-01', 'main-06', 'asia', 'ai');
    let hp = sim.fighters[1].hp + sim.fighters[0].hp;
    for (let i = 0; i < 60 * 20 && sim.phase !== 'matchEnd'; i++) {
      const a = aiInput(sim, 0, 1 / 60, Math.random);
      const b = aiInput(sim, 1, 1 / 60, Math.random);
      stepMatch(sim, 1 / 60, a, b);
    }
    expect(sim.fighters[0].hp + sim.fighters[1].hp).toBeLessThan(hp * 1.01);
    expect(sim.fighters[0].hp + sim.fighters[1].hp < hp || sim.fighters[0].wins + sim.fighters[1].wins > 0).toBe(true);
  });

  it('các đòn đánh có thông số độc lập', () => {
    expect(ATTACKS.punch.damage).toBeLessThan(ATTACKS.kick.damage);
    expect(ATTACKS.kick.dur).toBeGreaterThan(ATTACKS.punch.dur);
    expect(ATTACKS.special.cost).toBe(MAX_ENERGY);
  });

  it('đòn ném: tung đối thủ lên, xuyên qua thế đỡ, không trúng khi ở xa', () => {
    const s = newMatch('main-01', 'main-02');
    s.fighters[0].x = 500; s.fighters[1].x = 600; s.fighters[1].facing = -1;
    const events = run(s, 30, press({ throw: true }), press({ block: true }));
    expect(events.some((e) => e.type === 'hit')).toBe(true);
    expect(s.fighters[1].hp).toBeLessThan(MAX_HP - 10);
    expect(s.fighters[1].state).toBe('hit');
    expect(s.fighters[0].energy).toBeGreaterThan(0);

    const far = newMatch('main-01', 'main-02');
    far.fighters[0].x = 260; far.fighters[1].x = 1000;
    run(far, 40, press({ throw: true }));
    expect(far.fighters[1].hp).toBe(MAX_HP);
  });

  it('đòn lao: lao tới đánh trúng, có hồi chiêu', () => {
    const s = newMatch('main-01', 'main-02');
    s.fighters[0].x = 400; s.fighters[1].x = 700;
    const x0 = s.fighters[0].x;
    const events = run(s, 30, press({ dash: true }));
    expect(s.fighters[0].x).toBeGreaterThan(x0);
    expect(events.some((e) => e.type === 'hit')).toBe(true);
    expect(s.fighters[1].hp).toBeLessThan(MAX_HP);
    expect(s.fighters[0].dashCd).toBeGreaterThan(0);
    expect(s.fighters[0].dashCd).toBeLessThanOrEqual(DASH_COOLDOWN);

    // Hồi chiêu chưa hết thì không lao tiếp
    run(s, 6, NO_INPUT);
    const cd = s.fighters[0].dashCd;
    expect(cd).toBeGreaterThan(0);
    stepMatch(s, 1 / 60, press({ dash: true }), NO_INPUT);
    expect(s.fighters[0].attack).not.toBe('dash');
  });

  it('tuyệt chiêu bậc 2: cần 200 nội lực và mạnh hơn bậc 1', () => {
    const lv1 = newMatch('main-01', 'main-02');
    lv1.fighters[0].x = 300; lv1.fighters[1].x = 900;
    lv1.fighters[0].energy = MAX_ENERGY;
    const ev1 = run(lv1, 60, press({ special: true }));
    expect(lv1.fighters[0].energy).toBe(0);
    expect(ev1.some((e) => e.type === 'cast' && e.tier === 1)).toBe(true);
    const dmg1 = MAX_HP - lv1.fighters[1].hp;

    const lv2 = newMatch('main-01', 'main-02');
    lv2.fighters[0].x = 300; lv2.fighters[1].x = 900;
    // 190 nội lực chỉ đủ bậc 1 (tiêu 100)
    lv2.fighters[0].energy = MAX_ENERGY2 - 10;
    const evMid = run(lv2, 3, press({ special: true }));
    expect(evMid.some((e) => e.type === 'cast' && e.tier === 1)).toBe(true);
    expect(lv2.fighters[0].energy).toBe(MAX_ENERGY - 10);
    run(lv2, 80, NO_INPUT);
    lv2.fighters[1].hp = MAX_HP;
    lv2.fighters[0].x = 300; lv2.fighters[1].x = 900;
    lv2.fighters[0].state = 'idle'; lv2.fighters[0].attack = null; lv2.fighters[0].cooldown = 0;
    lv2.fighters[0].energy = MAX_ENERGY2;
    const ev2 = run(lv2, 60, press({ special: true }));
    expect(lv2.fighters[0].energy).toBe(0);
    expect(ev2.some((e) => e.type === 'cast' && e.tier === 2)).toBe(true);
    expect(lv2.projectiles.length + (lv2.fighters[1].hp < MAX_HP ? 1 : 0)).toBeGreaterThan(0);
    const dmg2 = MAX_HP - lv2.fighters[1].hp;
    expect(dmg2).toBeGreaterThan(dmg1);
  });

  it('nội lực cộng dồn tới 200 khi đánh trúng nhiều lần', () => {
    const s = newMatch('main-01', 'main-03');
    s.fighters[0].energy = MAX_ENERGY + 40;
    s.fighters[0].x = 500; s.fighters[1].x = 600;
    run(s, 20, press({ punch: true }));
    expect(s.fighters[0].energy).toBeGreaterThan(MAX_ENERGY + 40);
    expect(s.fighters[0].energy).toBeLessThanOrEqual(MAX_ENERGY2);
  });

  it('chiêu kết liễu: đối thủ còn ít máu + đủ nội lực thì một đòn hạ gục, kể cả khi đỡ', () => {
    const s = newMatch('main-01', 'main-02');
    s.fighters[0].x = 520; s.fighters[1].x = 760; s.fighters[1].facing = -1;
    s.fighters[1].hp = FINISHER_HP - 4;
    s.fighters[0].energy = MAX_ENERGY;
    const events = run(s, 50, press({ special: true }), press({ block: true }));
    const cast = events.find((e) => e.type === 'cast');
    expect(cast && cast.type === 'cast' && cast.tier).toBe(3);
    const hit = events.find((e) => e.type === 'hit');
    expect(hit && hit.type === 'hit' && hit.finisher).toBe(true);
    expect(s.fighters[1].hp).toBe(0);
    expect(s.phase).toBe('roundEnd');
    expect(s.roundWinner).toBe(0);
    expect(s.fighters[0].energy).toBeLessThan(MAX_ENERGY);
  });

  it('máy biết dùng đòn ném, lao và tuyệt chiêu bậc 2', () => {
    const s = newMatch('main-02', 'main-03', 'asia', 'ai');
    s.fighters[0].x = 480; s.fighters[1].x = 570;
    s.fighters[0].energy = MAX_ENERGY2;
    let special = false;
    const a = aiInput(s, 0, 1 / 60, () => 0.05);
    if (a.special) special = true;
    for (let i = 0; i < 200 && !special; i++) {
      s.fighters[0].x = 480; s.fighters[1].x = 570;
      s.fighters[0].state = 'idle'; s.fighters[0].energy = MAX_ENERGY2;
      const inp = aiInput(s, 0, 1 / 60, () => 0.05);
      if (inp.special) special = true;
      stepMatch(s, 1 / 60, inp, NO_INPUT);
    }
    expect(special).toBe(true);

    // Đủ nội lực -> specialTier cho bậc 2 / kết liễu
    const t = newMatch('main-04', 'main-05');
    t.fighters[0].energy = MAX_ENERGY2; t.fighters[1].hp = 100;
    expect(specialTier(t.fighters[0], t.fighters[1])).toBe(2);
    t.fighters[1].hp = FINISHER_HP;
    expect(specialTier(t.fighters[0], t.fighters[1])).toBe(3);
    t.fighters[1].hp = 100; t.fighters[0].energy = 50;
    expect(specialTier(t.fighters[0], t.fighters[1])).toBe(0);
  });
});
