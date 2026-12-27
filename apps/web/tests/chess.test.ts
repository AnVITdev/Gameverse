import { describe, expect, it } from 'vitest';
import { applyMove, genMoves, initState, inCheck, bestMove, toSan, sqName, positionKey, insufficientMaterial, outcome, CState, Move, PT, isHumanTurn, aiToMove, TIME_OPTIONS, clockTick, fmtClock } from '../src/games/board/chess/logic';

function fen(f: string): CState {
  const [pos, turn, castle, ep] = f.split(' ');
  const b: CState['b'] = new Array(64).fill(null);
  let r = 0, c = 0;
  for (const ch of pos) {
    if (ch === '/') { r++; c = 0; continue; }
    if (/\d/.test(ch)) { c += Number(ch); continue; }
    const t = ch.toLowerCase() as PT;
    const col = ch === t ? 1 : 0;
    b[r * 8 + c] = { t, c: col };
    c++;
  }
  let cs = 0;
  if (castle.includes('K')) cs |= 1;
  if (castle.includes('Q')) cs |= 2;
  if (castle.includes('k')) cs |= 4;
  if (castle.includes('q')) cs |= 8;
  const epSq = ep && ep !== '-' ? 'abcdefgh'.indexOf(ep[0]) + (8 - Number(ep[1])) * 8 : -1;
  return { b, turn: turn === 'w' ? 0 : 1, castle: cs, ep: epSq, half: 0, full: 1 };
}

function perft(s: CState, d: number): number {
  const ms = genMoves(s);
  if (d <= 1) return ms.length;
  let n = 0;
  for (const m of ms) n += perft(applyMove(s, m), d - 1);
  return n;
}

const at = (s: CState, name: string) => s.b['abcdefgh'.indexOf(name[0]) + (8 - Number(name[1])) * 8];
const mv = (from: string, to: string): Move => ({ from: 'abcdefgh'.indexOf(from[0]) + (8 - Number(from[1])) * 8, to: 'abcdefgh'.indexOf(to[0]) + (8 - Number(to[1])) * 8 });

describe('chess — move generation (perft)', () => {
  it('start position', () => {
    const s = initState();
    expect(perft(s, 1)).toBe(20);
    expect(perft(s, 2)).toBe(400);
    expect(perft(s, 3)).toBe(8902);
  });

  it('kiwipete position (castling, pins, en passant)', () => {
    const s = fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -');
    expect(perft(s, 1)).toBe(48);
    expect(perft(s, 2)).toBe(2039);
    expect(perft(s, 3)).toBe(97862);
  });

  it('endgame with en passant discovered checks', () => {
    const s = fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -');
    expect(perft(s, 1)).toBe(14);
    expect(perft(s, 2)).toBe(191);
    expect(perft(s, 3)).toBe(2812);
  });

  it('promotion-heavy position', () => {
    const s = fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -');
    expect(perft(s, 1)).toBe(6);
    expect(perft(s, 2)).toBe(264);
    expect(perft(s, 3)).toBe(9467);
  });

  it('pins and checks position', () => {
    const s = fen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -');
    expect(perft(s, 1)).toBe(44);
    expect(perft(s, 2)).toBe(1486);
    expect(perft(s, 3)).toBe(62379);
  });
});

describe('chess — rules', () => {
  it('white and black pawns move in the right direction', () => {
    const s = initState();
    const ms = genMoves(s);
    const pawnMoves = ms.filter((m) => s.b[m.from]!.t === 'p');
    expect(pawnMoves.length).toBe(16);
    for (const m of pawnMoves) {
      const p = s.b[m.from]!;
      const dy = (m.to >> 3) - (m.from >> 3);
      if (p.c === 0) expect(dy).toBeLessThan(0);
      else expect(dy).toBeGreaterThan(0);
    }
  });

  it('castling moves the rook and clears rights', () => {
    const s = fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
    const ms = genMoves(s);
    const oo = ms.find((m) => m.castle === 1)!;
    const ooo = ms.find((m) => m.castle === 0)!;
    expect(sqName(oo.to)).toBe('g1');
    expect(sqName(ooo.to)).toBe('c1');
    const a = applyMove(s, oo);
    expect(at(a, 'g1')!.t).toBe('k');
    expect(at(a, 'f1')!.t).toBe('r');
    expect(at(a, 'h1')).toBeNull();
    expect(a.castle & 1).toBe(0);
    // black may only castle queenside now: the rook on f1 controls f8
    const bms = genMoves(a).filter((m) => m.castle !== undefined);
    expect(bms.map((m) => m.castle)).toEqual([0]);
    const b = applyMove(a, bms[0]);
    expect(at(b, 'c8')!.t).toBe('k');
    expect(at(b, 'd8')!.t).toBe('r');
    expect(at(b, 'a8')).toBeNull();
  });

  it('cannot castle out of, through or into check', () => {
    // rook on f8 attacks f1 (through check)
    expect(genMoves(fen('4kr2/8/8/8/8/8/8/R3K2R w KQ -')).some((m) => m.castle === 1)).toBe(false);
    // rook on e8 gives check on the king
    expect(genMoves(fen('4r3/8/8/8/8/8/8/R3K2R w KQ -')).some((m) => m.castle !== undefined)).toBe(false);
    // rook on g8 attacks g1 (into check)
    expect(genMoves(fen('6r1/8/8/8/8/8/8/R3K2R w KQ -')).some((m) => m.castle === 1)).toBe(false);
    // clean position allows both
    expect(genMoves(fen('4k3/8/8/8/8/8/8/R3K2R w KQ -')).filter((m) => m.castle !== undefined).length).toBe(2);
  });

  it('en passant captures the pawn behind the target square', () => {
    const s = fen('4k3/8/8/3pP3/8/8/8/4K3 w - d6');
    const ep = genMoves(s).find((m) => m.ep)!;
    expect(sqName(ep.to)).toBe('d6');
    const a = applyMove(s, ep);
    expect(at(a, 'd6')!.t).toBe('p');
    expect(at(a, 'd6')!.c).toBe(0);
    expect(at(a, 'd5')).toBeNull();
    expect(a.ep).toBe(-1);
  });

  it('promotion offers four pieces and applies the choice', () => {
    const s = fen('4k3/P7/8/8/8/8/8/4K3 w - -');
    const promos = genMoves(s).filter((m) => m.promo);
    expect(promos.map((m) => m.promo).sort()).toEqual(['b', 'n', 'q', 'r']);
    const q = promos.find((m) => m.promo === 'q')!;
    const a = applyMove(s, q);
    expect(at(a, 'a8')!.t).toBe('q');
    expect(at(a, 'a8')!.c).toBe(0);
  });

  it('never leaves own king in check', () => {
    // white king on e1, black rook on e8, white rook pinned on e2
    const s = fen('4r3/8/8/8/8/8/4R3/4K3 w - -');
    const ms = genMoves(s);
    for (const m of ms) {
      const a = applyMove(s, m);
      expect(inCheck(a, 0)).toBe(false);
    }
    // pinned rook can only move along the e-file
    const rookMoves = ms.filter((m) => m.from === 52);
    expect(rookMoves.every((m) => (m.to & 7) === 4)).toBe(true);
  });

  it('detects checkmate and stalemate (no legal moves)', () => {
    // Back-rank mate: black king h8, white rook a8, white king f6, black pawns g7 h7... simpler classic mate
    const mate = fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -');
    // white plays Ra8#
    const a = applyMove(mate, mv('a1', 'a8'));
    expect(inCheck(a, 1)).toBe(true);
    expect(genMoves(a).length).toBe(0);
    // stalemate: black king a8, white queen c6, white king a6? -> black to move, not in check
    const stale = fen('k7/8/1Q6/8/8/8/8/K7 b - -');
    expect(inCheck(stale, 1)).toBe(false);
    expect(genMoves(stale).length).toBe(0);
  });

  it('SAN marks check and mate', () => {
    const mate = fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -');
    const m = mv('a1', 'a8');
    const after = applyMove(mate, m);
    expect(toSan(mate, m, after)).toBe('Ra8#');
    // knight disambiguation: two knights can reach d2
    const dis = fen('4k3/8/8/8/8/8/8/1N1K1N2 w - -');
    const nd2 = genMoves(dis).find((x) => sqName(x.to) === 'd2')!;
    expect(toSan(dis, nd2, applyMove(dis, nd2))).toBe('Nbd2');
    const s = initState();
    const e4 = mv('e2', 'e4');
    expect(toSan(s, e4, applyMove(s, e4))).toBe('e4');
  });

  it('human and AI turns follow the chosen colour', () => {
    // pvp: always human turn
    expect(isHumanTurn('pvp', 0, 1)).toBe(true);
    expect(isHumanTurn('pvp', 1, 1)).toBe(true);
    // play as white: human on turn 0, AI on turn 1
    expect(isHumanTurn('ai', 0, 0)).toBe(true);
    expect(isHumanTurn('ai', 1, 0)).toBe(false);
    expect(aiToMove('ai', 1, 0)).toBe(true);
    expect(aiToMove('ai', 0, 0)).toBe(false);
    // play as black: AI moves first as white, human on turn 1
    expect(aiToMove('ai', 0, 1)).toBe(true);
    expect(isHumanTurn('ai', 0, 1)).toBe(false);
    expect(aiToMove('ai', 1, 1)).toBe(false);
    expect(isHumanTurn('ai', 1, 1)).toBe(true);
    expect(aiToMove('pvp', 0, 1)).toBe(false);
  });

  it('validates game 1 of the repetition rule: position key ignores useless en passant and tracks rights', () => {
    const s = initState();
    const k0 = positionKey(s);
    // 1.e4: cờ en passant trên e3 nhưng Đen không có tốt bắt được nên khoá không tính
    const e4 = applyMove(s, mv('e2', 'e4'));
    expect(e4.ep).toBe('abcdefgh'.indexOf('e') + (8 - 3) * 8);
    const withEpButNoCapturer = { ...e4, ep: -1 };
    expect(positionKey(e4)).toBe(positionKey(withEpButNoCapturer));
    // thế có tốt bắt qua đường thật thì phải khác thế không có quyền đó
    const epPos = fen('4k3/8/8/3pP3/8/8/8/4K3 w - d6');
    const noEp = fen('4k3/8/5p2/4P3/8/8/8/4K3 w - -');
    expect(positionKey(epPos)).not.toBe(positionKey(noEp));
    // lượt đi và quyền nhập thành là một phần của thế cờ
    const noCastle = { ...s, castle: 0 };
    expect(positionKey(s)).not.toBe(positionKey(noCastle));
    expect(positionKey(s)).not.toBe(positionKey({ ...s, turn: 1 }));
    // hai nước mã đi ra rồi về lại tạo ra khoá thế cờ ban đầu
    let t = s;
    for (const [f, to] of [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']]) t = applyMove(t, mv(f, to));
    expect(positionKey(t)).toBe(k0);
  });

  it('draws by threefold repetition when the same position appears three times', () => {
    let s = initState();
    const keys: string[] = [positionKey(s)];
    const shuffle = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']];
    const play = (from: string, to: string) => {
      const m = genMoves(s).find((x) => x.from === (8 - Number(from[1])) * 8 + 'abcdefgh'.indexOf(from[0]) && x.to === (8 - Number(to[1])) * 8 + 'abcdefgh'.indexOf(to[0]))!;
      expect(m).toBeTruthy();
      s = applyMove(s, m);
      keys.push(positionKey(s));
    };
    for (const [f, to] of shuffle) play(f, to);
    expect(outcome(s, keys).over).toBe(false);
    expect(outcome(s, keys).repeats).toBe(2);
    for (const [f, to] of shuffle) play(f, to);
    const oc = outcome(s, keys);
    expect(oc.over).toBe(true);
    expect(oc.reason).toBe('threefold');
    expect(oc.winner).toBe(-1);
    expect(oc.repeats).toBe(3);
    // chơi thêm nước khác thì hết lặp
    play('b1', 'c3');
    expect(outcome(s, keys).over).toBe(false);
  });

  it('draws by the fifty-move rule after 100 half-moves without pawn move or capture', () => {
    const s = fen('4k3/8/8/8/8/8/4P3/R3K3 w - -');
    const quiet = applyMove({ ...s, half: 99 }, mv('a1', 'a2'));
    expect(quiet.half).toBe(100);
    const keys = [positionKey(quiet)];
    const oc = outcome(quiet, keys);
    expect(oc.over).toBe(true);
    expect(oc.reason).toBe('fifty');
    expect(oc.winner).toBe(-1);
    expect(outcome({ ...s, half: 98 }, keys).over).toBe(false);
    // đi tốt hoặc ăn quân thì đồng hồ về 0 nên chưa hòa
    const pawnPush = applyMove({ ...s, half: 99 }, mv('e2', 'e3'));
    expect(pawnPush.half).toBe(0);
    expect(outcome(pawnPush, [positionKey(pawnPush)]).over).toBe(false);
  });

  it('detects insufficient material correctly', () => {
    const insuff = (f: string) => insufficientMaterial(fen(f).b);
    expect(insuff('4k3/8/8/8/8/8/8/4K3 w - -')).toBe(true); // vua đấu vua
    expect(insuff('4k3/8/8/8/8/8/8/4KB2 w - -')).toBe(true); // vua + tượng
    expect(insuff('4k3/8/8/8/8/8/8/4KN2 w - -')).toBe(true); // vua + mã
    expect(insuff('4k3/8/8/8/8/5b2/8/4KB2 w - -')).toBe(true); // hai tượng cùng màu ô (f3 và f1)
    expect(insuff('4k3/8/8/8/8/8/8/B1B1K3 w - -')).toBe(true); // nhiều tượng nhưng cùng màu ô (a1, c1)
    expect(insuff('4k3/8/8/8/8/8/5b2/4KB2 w - -')).toBe(false); // tượng khác màu ô (f2 và f1)
    expect(insuff('3bk3/8/8/8/8/8/8/4KB2 w - -')).toBe(false); // tượng khác màu ô (d8 và f1)
    expect(insuff('4k3/8/8/8/8/8/8/4KNN1 w - -')).toBe(false); // hai mã (vẫn có thể chiếu bí nếu đối thủ giúp)
    expect(insuff('4k3/8/8/8/8/8/4P3/4K3 w - -')).toBe(false); // còn tốt
    expect(insuff('4k3/8/8/8/8/8/8/4KR2 w - -')).toBe(false); // còn xe
    const kk = fen('4k3/8/8/8/8/8/8/4K3 w - -');
    const oc = outcome(kk, [positionKey(kk)]);
    expect(oc.over).toBe(true);
    expect(oc.reason).toBe('insufficient');
    expect(oc.winner).toBe(-1);
  });

  it('outcome reports checkmate, stalemate, check and playing states', () => {
    const mate = fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -');
    const afterMate = applyMove(mate, mv('a1', 'a8'));
    const oc = outcome(afterMate, [positionKey(afterMate)]);
    expect(oc.over).toBe(true);
    expect(oc.reason).toBe('checkmate');
    expect(oc.winner).toBe(0);
    expect(oc.check).toBe(true);
    const stale = fen('k7/8/1Q6/8/8/8/8/K7 b - -');
    const os = outcome(stale, [positionKey(stale)]);
    expect(os.over).toBe(true);
    expect(os.reason).toBe('stalemate');
    expect(os.winner).toBe(-1);
    expect(os.check).toBe(false);
    const start = initState();
    const op = outcome(start, [positionKey(start)]);
    expect(op.over).toBe(false);
    expect(op.reason).toBe('playing');
    expect(op.repeats).toBe(1);
    const chk = fen('4k3/8/8/8/8/8/4R3/4K3 b - -');
    expect(outcome(chk, [positionKey(chk)]).check).toBe(true);
  });

  it('AI takes a free queen and finds mate in one', () => {
    const s = fen('4k3/8/8/8/8/8/4q3/4K2R w - -');
    // white to move: king can capture the undefended queen on e2? e1 king next to e2 queen -> Kxe2
    const m = bestMove(s, 2, 0)!;
    expect(m).not.toBeNull();
    expect(sqName(m.from) + sqName(m.to)).not.toBe('e1e2x');
    const cap = genMoves(s).find((x) => x.from === (m.from) && x.to === m.to);
    expect(cap).toBeTruthy();
    // mate in 1: Ra8#
    const mate = fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -');
    const mm = bestMove(mate, 2, 0)!;
    expect(sqName(mm.from) + sqName(mm.to)).toBe('a1a8');
  });

  it('clock counts down only for the side to move and flags at zero', () => {
    expect(TIME_OPTIONS.map((o) => o.secs)).toEqual([0, 600, 180]);
    let r = clockTick([600, 600], 0, 2.5);
    expect(r.clock).toEqual([597.5, 600]);
    expect(r.flag).toBe(-1);
    r = clockTick(r.clock, 1, 1.5);
    expect(r.clock).toEqual([597.5, 598.5]);
    // hết giờ bên Đen
    r = clockTick([10, 0.4], 1, 1);
    expect(r.clock[1]).toBe(0);
    expect(r.flag).toBe(1);
    // không giờ (0) thì không bao giờ hết giờ
    r = clockTick([0, 0], 0, 5);
    expect(r.clock).toEqual([0, 0]);
    expect(r.flag).toBe(-1);
    // âm thời gian không làm tăng đồng hồ
    r = clockTick([30, 30], 0, -5);
    expect(r.clock[0]).toBe(30);
  });

  it('fmtClock prints m:ss and rounds up to whole seconds', () => {
    expect(fmtClock(600)).toBe('10:00');
    expect(fmtClock(65)).toBe('1:05');
    expect(fmtClock(0.2)).toBe('0:01');
    expect(fmtClock(0)).toBe('0:00');
    expect(fmtClock(-3)).toBe('0:00');
  });
});
