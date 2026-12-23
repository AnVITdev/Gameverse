// Chiến Binh Tối Thượng H5 — UI canvas: sân đấu đêm, combo 3 đòn, lướt i-frame, nộ khí + tuyệt kỹ,
// boss pattern, nâng cấp giữa đợt, lưu tiến trình, nút cảm ứng.
import {
  Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../engine/core';
import {
  ARENA_L, ARENA_R, GROUND_Y, ULT_RADIUS, ULT_TIME, ULT_MULT, RAGE_MAX, COMBO_MULT, WAVES, UPGRADES,
  WarriorState, Enemy, Player, Drop, RunSnap, UpgradeId,
  newRun, stepWarrior, nextWave, buyUpgrade, upgradeCost, snapshotRun, resumeRun, rankName, StepIn,
} from './logic';
import { glass, glowText, vignette } from '../../engine/fx';

const W = 1280, H = 720;
const SAVE_KEY = 'warrior-h5:save';
const BEST_KEY = 'warrior-h5:best';
const WINS_KEY = 'warrior-h5:wins';

const playBtn: Rect = { x: W / 2 - 170, y: 560, w: 340, h: 60 };
const continueBtn: Rect = { x: W / 2 - 170, y: 488, w: 340, h: 56 };
const nextBtn: Rect = { x: W / 2 - 170, y: 520, w: 340, h: 62 };
const againBtn: Rect = { x: W / 2 - 250, y: 520, w: 230, h: 60 };
const menuBtn: Rect = { x: W / 2 + 20, y: 520, w: 230, h: 60 };
const UP_RECTS: Rect[] = UPGRADES.map((_, i) => ({ x: W / 2 - 282 + i * 190, y: 232, w: 184, h: 214 }));

// nút cảm ứng / chuột
const BTN_L: Rect = { x: 34, y: H - 152, w: 94, h: 94 };
const BTN_R: Rect = { x: 148, y: H - 152, w: 94, h: 94 };
const BTN_ATK: Rect = { x: W - 158, y: H - 170, w: 112, h: 112 };
const BTN_JUMP: Rect = { x: W - 280, y: H - 152, w: 90, h: 90 };
const BTN_DASH: Rect = { x: W - 280, y: H - 256, w: 90, h: 90 };
const BTN_ULT: Rect = { x: W / 2 + 188, y: H - 100, w: 78, h: 78 };

type Phase = 'menu' | 'play' | 'pause' | 'rest' | 'over' | 'win';
interface FloatTxt { x: number; y: number; vy: number; text: string; color: string; size: number; t: number; life: number; }

function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('warrior-h5');
  const st = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  const g = {
    phase: 'menu' as Phase,
    s: newRun(),
    save: store.get<RunSnap | null>(SAVE_KEY, null),
    best: store.get<number>(BEST_KEY, 0),
    wins: store.get<number>(WINS_KEY, 0),
    floats: [] as FloatTxt[],
    newBest: false,
    restT: 0,
    overT: 0,
    waveBannerT: 0,
    waveBanner: '',
  };

  function float(x: number, y: number, text: string, color: string, size = 24) {
    g.floats.push({ x, y, vy: -70, text, color, size, t: 0, life: 0.8 });
  }

  function startNew() {
    g.s = newRun();
    g.save = null;
    store.set(SAVE_KEY, null);
    g.newBest = false;
    g.restT = 0;
    g.overT = 0;
    g.floats.length = 0;
    g.waveBanner = `Đợt 1 · ${WAVES[0].name}`;
    g.waveBannerT = 2.4;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.12, 'triangle', 0.14, undefined, 0.1);
    sfx.tone(659, 0.14, 'triangle', 0.14, undefined, 0.2);
  }

  function startContinue() {
    if (!g.save) return;
    g.s = resumeRun(g.save);
    g.newBest = false;
    g.restT = 0;
    g.overT = 0;
    g.floats.length = 0;
    g.waveBanner = `Đợt ${g.s.wave} · ${WAVES[g.s.wave - 1].name}`;
    g.waveBannerT = 2.4;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(440, 0.12, 'triangle', 0.14);
    sfx.tone(660, 0.14, 'triangle', 0.14, undefined, 0.1);
  }

  function enterRest() {
    const s = g.s;
    g.restT = 0;
    g.save = snapshotRun(s);
    store.set(SAVE_KEY, g.save);
    if (s.wave > g.best) {
      g.best = s.wave;
      store.set(BEST_KEY, g.best);
    }
    recordScore('warrior-h5', s.wave * 150 + s.kills * 20 + s.player.gold);
    g.phase = 'rest';
    sfx.tone(523, 0.14, 'triangle', 0.16);
    sfx.tone(659, 0.14, 'triangle', 0.16, undefined, 0.1);
    sfx.tone(784, 0.2, 'triangle', 0.16, undefined, 0.2);
  }

  function enterOver() {
    const s = g.s;
    g.overT = 0;
    g.newBest = s.wave > g.best;
    if (g.newBest) {
      g.best = s.wave;
      store.set(BEST_KEY, g.best);
    }
    recordScore('warrior-h5', s.wavesCleared * 150 + s.kills * 20);
    g.phase = 'over';
    [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.22, 'triangle', 0.18, undefined, i * 0.12));
    sfx.noise(0.3, 0.22, 200, 0.7);
  }

  function enterWin() {
    const s = g.s;
    g.overT = 0;
    g.newBest = true;
    g.best = Math.max(g.best, WAVES.length);
    store.set(BEST_KEY, g.best);
    g.wins++;
    store.set(WINS_KEY, g.wins);
    g.save = null;
    store.set(SAVE_KEY, null);
    recordScore('warrior-h5', 2000 + s.kills * 20);
    g.phase = 'win';
    [523, 659, 784, 1047, 1319].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.18, undefined, i * 0.11));
  }

  function goNextWave() {
    if (!nextWave(g.s)) return;
    g.waveBanner = `Đợt ${g.s.wave} · ${WAVES[g.s.wave - 1].name}`;
    g.waveBannerT = 2.4;
    g.phase = 'play';
    sfx.tone(440, 0.12, 'triangle', 0.14, 660);
  }

  function tryBuy(id: UpgradeId) {
    const s = g.s;
    if (s.phase !== 'rest') return;
    if (buyUpgrade(s, id)) {
      sfx.tone(660, 0.08, 'triangle', 0.14, 990);
      g.save = snapshotRun({ ...s, phase: 'fight' } as WarriorState);
      g.save.wave = s.wave + 1;
      g.save.hp = s.player.hp;
      g.save.gold = s.player.gold;
      store.set(SAVE_KEY, g.save);
    } else {
      sfx.tone(160, 0.1, 'square', 0.1, 120);
    }
  }

  const stop = runLoop((dt, t) => {
    // ---------- cập nhật ----------
    if (g.phase === 'play') {
      if (st.pressed.has('p')) {
        g.phase = 'pause';
        sfx.tone(300, 0.06, 'sine', 0.1);
      } else {
        const k = st.keys;
        const ptr = st.ptr;
        const held = (r: Rect) => ptr.down && inRect(r, ptr.x, ptr.y);
        let left = k.has('a') || k.has('ArrowLeft') || held(BTN_L);
        let right = k.has('d') || k.has('ArrowRight') || held(BTN_R);
        let atk = st.pressed.has('j') || st.pressed.has(' ');
        let jump = st.pressed.has('w') || st.pressed.has('ArrowUp');
        let dash = st.pressed.has('k') || st.pressed.has('Shift');
        let ult = st.pressed.has('q');
        for (const c of st.clicks) {
          if (inRect(BTN_ATK, c.x, c.y)) atk = true;
          else if (inRect(BTN_JUMP, c.x, c.y)) jump = true;
          else if (inRect(BTN_DASH, c.x, c.y)) dash = true;
          else if (inRect(BTN_ULT, c.x, c.y)) ult = true;
          else if (inRect(BTN_L, c.x, c.y)) left = true;
          else if (inRect(BTN_R, c.x, c.y)) right = true;
        }
        const inp: StepIn = { left, right, jump, atk, dash, ult };
        const s = g.s;
        const p = s.player;
        const ev = stepWarrior(s, dt, inp);
        const py = GROUND_Y - p.y;
        if (ev.attack) {
          sfx.noise(0.06, 0.06, 2400, 1.4);
          sfx.tone(520 + ev.attackStep * 110, 0.06, 'triangle', 0.07, 760);
        }
        if (ev.jumped) sfx.tone(320, 0.1, 'sine', 0.1, 520);
        if (ev.dashed) {
          sfx.noise(0.12, 0.12, 1600, 1.2);
          sfx.tone(880, 0.09, 'sine', 0.1, 440);
          parts.burst(p.x, py - 40, 10, { colors: ['#7fd8ff', '#ffffff'], speed: 180, size: 4, life: 0.3 });
        }
        if (ev.hit) {
          const heavy = ev.heavyHit;
          sfx.noise(heavy ? 0.14 : 0.06, heavy ? 0.2 : 0.12, heavy ? 700 : 1200, 0.9);
          sfx.tone(heavy ? 160 : 260, heavy ? 0.14 : 0.07, 'square', heavy ? 0.16 : 0.1, 90);
          const dmg = ev.ult ? p.atk * ULT_MULT : ev.attackStep >= 0 ? p.atk * COMBO_MULT[ev.attackStep] : 0;
          if (dmg > 0) {
            float(p.x + p.facing * 80, py - 70, `${Math.round(dmg)}`, heavy ? '#ffd166' : '#ffffff', heavy ? 32 : 24);
          }
          parts.burst(p.x + p.facing * 70, py - 46, heavy ? 16 : 8, {
            colors: heavy ? ['#ffd166', '#ff8c42', '#ffffff'] : ['#ffffff', '#9fe8ff'], speed: heavy ? 320 : 200, size: 4, life: 0.35,
          });
        }
        if (ev.ult) {
          sfx.tone(180, 0.5, 'sawtooth', 0.16, 60);
          sfx.tone(720, 0.35, 'triangle', 0.14, 120);
          sfx.noise(0.4, 0.24, 500, 0.7);
          float(p.x, py - 120, 'TUYỆT KỸ!', '#ffd166', 38);
          parts.burst(p.x, py - 40, 34, { colors: ['#ffd166', '#ff8c42', '#ffffff'], speed: 420, size: 5, life: 0.6 });
        }
        if (ev.killed) {
          sfx.tone(760, 0.08, 'triangle', 0.12, 1140);
          sfx.tone(1140, 0.1, 'triangle', 0.1, undefined, 0.07);
        }
        if (ev.hurt) {
          sfx.noise(0.1, 0.18, 420, 0.8);
          sfx.tone(150, 0.12, 'square', 0.12, 90);
          float(p.x, py - 96, '−❤', '#ff6b6b', 26);
          parts.burst(p.x, py - 40, 12, { colors: ['#ff6b6b', '#ffb3b3'], speed: 220, size: 4, life: 0.4 });
        }
        if (ev.blocked && !ev.hurt) float(p.x, py - 110, 'NÉ!', '#9fe8ff', 22);
        if (ev.pickup === 'gold' || ev.gold > 0) {
          sfx.tone(980, 0.06, 'triangle', 0.1, 1320);
          float(p.x, py - 70, `+${ev.gold}`, '#ffd166', 22);
        } else if (ev.pickup === 'heal') {
          sfx.tone(660, 0.1, 'triangle', 0.12, 990);
          float(p.x, py - 90, '+❤', '#7dffb2', 26);
        } else if (ev.pickup === 'rage') {
          sfx.tone(520, 0.1, 'sine', 0.12, 880);
          float(p.x, py - 90, '+NỘ', '#c9a7ff', 24);
        }
        if (ev.bossSpawn) {
          g.waveBanner = '👑 BOSS XUẤT HIỆN!';
          g.waveBannerT = 2.2;
          sfx.tone(110, 0.5, 'sawtooth', 0.16, 70);
          sfx.noise(0.4, 0.2, 200, 0.6);
        }
        if (ev.enemyShot) sfx.tone(480, 0.07, 'triangle', 0.08, 240);
        if (ev.waveCleared) {
          if (s.phase === 'rest') enterRest();
          else if (s.phase === 'win') enterWin();
        } else if (s.phase === 'over') {
          enterOver();
        }
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter')) startNew();
      if (st.pressed.has('c') && g.save) startContinue();
      for (const c of st.clicks) {
        if (inRect(playBtn, c.x, c.y)) startNew();
        else if (g.save && inRect(continueBtn, c.x, c.y)) startContinue();
      }
    } else if (g.phase === 'rest') {
      g.restT += dt;
      if (st.pressed.has('1')) tryBuy('atk');
      if (st.pressed.has('2')) tryBuy('hp');
      if (st.pressed.has('3')) tryBuy('heal');
      if (st.pressed.has(' ') || st.pressed.has('Enter')) goNextWave();
      for (const c of st.clicks) {
        UP_RECTS.forEach((r, i) => {
          if (inRect(r, c.x, c.y) && g.restT > 0.15) tryBuy(UPGRADES[i].id);
        });
        if (inRect(nextBtn, c.x, c.y)) goNextWave();
      }
    } else if (g.phase === 'over' || g.phase === 'win') {
      g.overT += dt;
      if (st.pressed.has('r') || st.pressed.has(' ') || st.pressed.has('Enter')) startNew();
      if (st.pressed.has('Escape')) g.phase = 'menu';
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) startNew();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }
    if (g.phase === 'play' && st.pressed.has('Escape')) g.phase = 'menu';

    if (g.waveBannerT > 0) g.waveBannerT = Math.max(0, g.waveBannerT - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.t += dt;
      f.y += f.vy * dt;
      f.vy *= 1 - Math.min(1, dt * 2.2);
      if (f.t >= f.life) g.floats.splice(i, 1);
    }
    parts.update(dt);

    // ---------- vẽ ----------
    ctx.save();
    if ((g.phase === 'play' || g.phase === 'pause') && g.s.shake > 0) {
      const kk = g.s.shake;
      ctx.translate((Math.random() - 0.5) * 22 * kk, (Math.random() - 0.5) * 16 * kk);
    }
    drawBackdrop(t);
    if (g.phase !== 'menu') drawScene(t);
    ctx.restore();

    if (g.phase === 'play' || g.phase === 'pause') drawHud(t);
    if (g.phase === 'pause') drawPause(t);
    if (g.phase === 'menu') drawMenu(t);
    if (g.phase === 'rest') drawRest(t);
    if (g.phase === 'over' || g.phase === 'win') drawEnd(t);
    if (g.phase === 'play') {
      const hpK = g.s.player.hp / g.s.player.maxHp;
      if (hpK < 0.3) {
        const gr = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 740);
        gr.addColorStop(0, 'rgba(255,40,60,0)');
        gr.addColorStop(1, `rgba(255,40,60,${(0.3 - hpK) * 1.3})`);
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, W, H);
      }
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.42 : 0.34);
    st.endFrame();
  });

  // ================= VẼ NỀN =================
  function drawBackdrop(t: number) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y + 40);
    sky.addColorStop(0, '#080d22');
    sky.addColorStop(0.45, '#1a1238');
    sky.addColorStop(0.85, '#3b1d4a');
    sky.addColorStop(1, '#5a2b4e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // sao
    for (let i = 0; i < 70; i++) {
      const sx = hash2(i, 3) * W;
      const sy = hash2(i, 7) * 380;
      const tw = 0.35 + 0.35 * Math.sin(t * (1 + hash2(i, 11) * 2) + i);
      ctx.fillStyle = `rgba(220,230,255,${tw * 0.8})`;
      ctx.fillRect(sx, sy, 2 + hash2(i, 5) * 1.5, 2 + hash2(i, 5) * 1.5);
    }
    // trăng
    ctx.save();
    const mg = ctx.createRadialGradient(1030, 118, 10, 1030, 118, 150);
    mg.addColorStop(0, 'rgba(255,240,200,.45)');
    mg.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(860, -40, 340, 320);
    ctx.fillStyle = '#fff3d1';
    ctx.beginPath();
    ctx.arc(1030, 118, 54, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(230,210,170,.35)';
    ctx.beginPath(); ctx.arc(1012, 102, 13, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(1050, 132, 9, 0, TAU); ctx.fill();
    ctx.restore();

    // núi xa
    ctx.fillStyle = '#1a153a';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 80) ctx.lineTo(x, GROUND_Y - 150 - Math.sin(x * 0.006 + 1) * 70 - hash2(x, 1) * 50);
    ctx.lineTo(W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#231a48';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 64) ctx.lineTo(x, GROUND_Y - 70 - Math.sin(x * 0.011 + 3) * 46 - hash2(x, 9) * 36);
    ctx.lineTo(W, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // tháp cổ hai bên
    drawPagoda(130, GROUND_Y, 1);
    drawPagoda(1150, GROUND_Y, -1);

    // mặt đất
    const gr = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gr.addColorStop(0, '#241a3e');
    gr.addColorStop(0.25, '#1a1230');
    gr.addColorStop(1, '#0a0818');
    ctx.fillStyle = gr;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.strokeStyle = 'rgba(255,190,120,.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(W, GROUND_Y);
    ctx.stroke();
    // vạch sàn đấu
    ctx.strokeStyle = 'rgba(160,190,255,.08)';
    ctx.lineWidth = 2;
    for (let x = 40; x < W; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x + (x - W / 2) * 0.22, GROUND_Y + 6);
      ctx.lineTo(x + (x - W / 2) * 0.45, H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(160,190,255,.06)';
    for (const y of [GROUND_Y + 44, GROUND_Y + 92, H - 26]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // cột mốc hai đầu sân
    for (const px of [ARENA_L - 26, ARENA_R + 26]) {
      ctx.save();
      ctx.fillStyle = 'rgba(120,200,255,.22)';
      rr(ctx, px - 12, GROUND_Y - 150, 24, 150, 8);
      ctx.fill();
      ctx.shadowColor = 'rgba(120,220,255,.9)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#9fe8ff';
      ctx.beginPath();
      ctx.arc(px, GROUND_Y - 158, 10 + Math.sin(t * 3 + px) * 2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // đèn lồng
    for (const [lx, ly] of [[250, 150], [420, 120], [860, 130], [1010, 200]]) {
      const sway = Math.sin(t * 1.4 + lx) * 4;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,200,140,.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 60);
      ctx.lineTo(lx + sway, ly);
      ctx.stroke();
      const lg = ctx.createRadialGradient(lx + sway, ly, 2, lx + sway, ly, 60);
      lg.addColorStop(0, 'rgba(255,170,90,.5)');
      lg.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lx + sway - 60, ly - 60, 120, 120);
      ctx.fillStyle = '#ffb35c';
      rr(ctx, lx + sway - 11, ly - 14, 22, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#ffd8a8';
      rr(ctx, lx + sway - 8, ly - 18, 16, 6, 3);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPagoda(x: number, baseY: number, dir: number) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(12,10,30,.9)';
    for (let i = 0; i < 4; i++) {
      const w = 96 - i * 18;
      const y = -i * 62;
      rr(ctx, -w / 2, y - 50, w, 50, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 18, y - 46);
      ctx.quadraticCurveTo(0, y - 74, w / 2 + 18, y - 46);
      ctx.lineTo(w / 2 - 6, y - 46);
      ctx.lineTo(-w / 2 + 6, y - 46);
      ctx.closePath();
      ctx.fill();
    }
    // cửa sổ sáng
    ctx.fillStyle = 'rgba(255,190,110,.7)';
    rr(ctx, -8, -30, 16, 22, 3);
    ctx.fill();
    rr(ctx, -6, -86, 12, 16, 3);
    ctx.fill();
    ctx.restore();
  }

  // ================= VẼ NHÂN VẬT =================
  function drawScene(t: number) {
    const s = g.s;
    // vòng sáng tuyệt kỹ + vệt lướt (vẽ dưới nhân vật)
    drawDrops(t);
    drawEnemyTelegraphs(t);
    for (const e of s.enemies) drawEnemy(e, t);
    drawProjectiles(t);
    drawHero(s.player, t);
    parts.draw(ctx, true);
    // chữ nổi
    for (const f of g.floats) {
      const a = clamp(1 - f.t / f.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${f.size}px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(4,6,16,.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function drawHero(p: Player, t: number) {
    const px = p.x, py = GROUND_Y - p.y;
    // bóng
    const sh = clamp(1 - p.y / 280, 0.35, 1);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.42 * sh})`;
    ctx.beginPath();
    ctx.ellipse(px, GROUND_Y + 6, 32 * sh, 9 * sh, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // vệt lướt
    if (p.dashT > 0) {
      ctx.save();
      const gr = ctx.createLinearGradient(px - p.facing * 120, 0, px, 0);
      gr.addColorStop(0, 'rgba(120,220,255,0)');
      gr.addColorStop(1, 'rgba(120,220,255,.5)');
      ctx.fillStyle = gr;
      rr(ctx, p.facing > 0 ? px - 120 : px, py - 88, 120, 84, 30);
      ctx.fill();
      ctx.restore();
      parts.burst(px - p.facing * 20, py - 40, 1, { colors: ['#9fe8ff', '#ffffff'], speed: 60, size: 4, life: 0.25 });
    }
    // hào quang tuyệt kỹ
    if (p.ultT > 0) {
      const k = 1 - p.ultT / ULT_TIME;
      ctx.save();
      ctx.strokeStyle = `rgba(255,214,110,${clamp(1 - k, 0, 1)})`;
      ctx.shadowColor = '#ffb703';
      ctx.shadowBlur = 34;
      ctx.lineWidth = 12 * (1 - k) + 2;
      ctx.beginPath();
      ctx.arc(px, py - 42, 50 + k * ULT_RADIUS, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // lấp lánh khi bất tử (i-frame)
    if (p.iframeT > 0 && p.dashT <= 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(150,230,255,${0.4 + 0.3 * Math.sin(t * 30)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(px, py - 48, 34, 56, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(px, py);
    if (p.hurtT > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 40));
    ctx.scale(p.facing, 1);

    // áo choàng
    const flap = Math.sin(t * 5) * 5;
    ctx.fillStyle = '#122a6b';
    ctx.beginPath();
    ctx.moveTo(-10, -62);
    ctx.quadraticCurveTo(-40 - flap, -40, -34 + flap, -8);
    ctx.lineTo(-8, -22);
    ctx.closePath();
    ctx.fill();

    // chân
    const step = Math.sin(t * 4) * 2;
    ctx.fillStyle = '#1c3f7a';
    rr(ctx, -12, -26, 10, 24 + step, 4);
    ctx.fill();
    rr(ctx, 3, -26, 10, 24 - step, 4);
    ctx.fill();
    ctx.fillStyle = '#0f2247';
    rr(ctx, -14, -6, 13, 7, 3);
    ctx.fill();
    rr(ctx, 2, -6, 13, 7, 3);
    ctx.fill();

    // thân giáp
    const bg = ctx.createLinearGradient(0, -64, 0, -24);
    bg.addColorStop(0, '#4b93f0');
    bg.addColorStop(1, '#1d4ed8');
    rr(ctx, -16, -64, 32, 40, 9);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    rr(ctx, -17, -31, 34, 6, 3);
    ctx.fill();
    // giáp vai
    ctx.fillStyle = '#7fd8ff';
    ctx.beginPath(); ctx.arc(-15, -61, 9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(15, -61, 9, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // đầu + mũ
    ctx.fillStyle = '#ffd9b0';
    ctx.beginPath(); ctx.arc(0, -80, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath();
    ctx.arc(0, -81, 14.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(-10, -86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5d6c';
    ctx.beginPath();
    ctx.ellipse(-8, -96, 10, 5, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath(); ctx.arc(5, -78, 2.4, 0, TAU); ctx.fill();

    // kiếm + tay
    let ang = -0.6;
    let k = 0;
    if (p.swingT > 0) {
      k = clamp(1 - p.swingT / Math.max(0.001, p.swingT0), 0, 1);
      ang = (-2.1 + 3.25 * (1 - Math.pow(1 - k, 2)));
    } else if (p.ultT > 0) {
      ang = -1.4;
    }
    const hx = 14 + Math.cos(ang) * 14;
    const hy = -52 + Math.sin(ang) * 10;
    ctx.strokeStyle = '#ffd9b0';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -56);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    // chuôi + chắn
    ctx.fillStyle = '#7c4a1e';
    rr(ctx, -8, -3, 16, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    rr(ctx, 8, -8, 6, 16, 2);
    ctx.fill();
    // lưỡi kiếm
    const blade = ctx.createLinearGradient(14, 0, 66, 0);
    blade.addColorStop(0, '#dff6ff');
    blade.addColorStop(1, '#8fd0ff');
    ctx.fillStyle = blade;
    ctx.shadowColor = '#8fd0ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(14, -5);
    ctx.lineTo(58, -4);
    ctx.lineTo(70, 0);
    ctx.lineTo(58, 4);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // vệt chém
    if (p.swingT > 0 && k > 0.1 && k < 0.85) {
      const from = -2.1;
      ctx.save();
      ctx.strokeStyle = p.combo === 2 ? 'rgba(255,214,110,.85)' : 'rgba(160,230,255,.8)';
      ctx.shadowColor = p.combo === 2 ? '#ffb703' : '#7fd8ff';
      ctx.shadowBlur = 18;
      ctx.lineWidth = p.combo === 2 ? 12 : 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(10, -50, 68, from, ang, false);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawEnemyTelegraphs(t: number) {
    const s = g.s;
    for (const e of s.enemies) {
      if (e.state !== 'windup' || e.dead) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 22);
      ctx.save();
      if (e.action === 'slam') {
        ctx.fillStyle = `rgba(255,70,90,${0.14 + pulse * 0.12})`;
        ctx.strokeStyle = 'rgba(255,90,110,.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(e.x, GROUND_Y, e.reach, 26, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else if (e.action === 'charge') {
        const x0 = e.x, x1 = clamp(e.x + e.facing * 340, ARENA_L - 40, ARENA_R + 40);
        ctx.fillStyle = `rgba(255,120,60,${0.14 + pulse * 0.12})`;
        rr(ctx, Math.min(x0, x1), GROUND_Y - 46, Math.abs(x1 - x0), 60, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,150,80,.85)';
        ctx.lineWidth = 3;
        ctx.stroke();
        // mũi tên hướng
        ctx.fillStyle = 'rgba(255,170,90,.9)';
        ctx.beginPath();
        ctx.moveTo(x1, GROUND_Y - 16);
        ctx.lineTo(x1 - e.facing * 22, GROUND_Y - 34);
        ctx.lineTo(x1 - e.facing * 22, GROUND_Y + 2);
        ctx.closePath();
        ctx.fill();
      } else if (e.action === 'summon') {
        ctx.strokeStyle = 'rgba(190,130,255,.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(e.x, GROUND_Y - 4, 90 + pulse * 14, 24, 0, 0, TAU);
        ctx.stroke();
      } else if (e.action === 'shoot') {
        ctx.strokeStyle = `rgba(255,210,120,${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(e.x + e.facing * 26, GROUND_Y - 48);
        ctx.lineTo(e.x + e.facing * 520, GROUND_Y - 48);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  function drawEnemy(e: Enemy, t: number) {
    const sc = e.kind === 'boss' ? 2.0 : e.kind === 'brute' ? 1.45 : 1;
    const ey = GROUND_Y;
    const spawnA = e.state === 'spawn' ? clamp(1 - e.t / 0.55, 0.15, 1) : 1;
    ctx.save();
    // bóng
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath();
    ctx.ellipse(e.x, ey + 6, 26 * sc, 8 * sc * 0.7, 0, 0, TAU);
    ctx.fill();
    if (e.state === 'spawn') {
      ctx.strokeStyle = 'rgba(255,120,140,.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(e.x, ey, 40 * sc * spawnA, 12 * sc * spawnA, 0, 0, TAU);
      ctx.stroke();
    }
    // nổi giận của boss
    if (e.boss && e.enraged) {
      ctx.save();
      const rg = ctx.createRadialGradient(e.x, ey - 70 * sc * 0.5, 20, e.x, ey - 70 * sc * 0.5, 130);
      rg.addColorStop(0, 'rgba(255,60,60,.35)');
      rg.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(e.x - 140, ey - 210, 280, 240);
      ctx.restore();
    }
    ctx.translate(e.x, ey);
    ctx.scale(e.facing * sc, sc);
    if (e.state === 'spawn') ctx.globalAlpha = spawnA;
    if (e.state === 'stagger') ctx.rotate(-0.2);
    if (e.kind === 'boss' && e.enraged) ctx.rotate(Math.sin(t * 30) * 0.015);

    const bodyCol = e.kind === 'grunt' ? ['#d84040', '#7f1d1d']
      : e.kind === 'archer' ? ['#2f9e5a', '#14532d']
      : e.kind === 'brute' ? ['#8b5cf6', '#3b0764']
      : ['#7e22ce', '#2e1065'];
    const trim = e.kind === 'boss' ? (e.enraged ? '#ff5d6c' : '#e9d5ff') : '#fde68a';
    // chân
    ctx.fillStyle = bodyCol[1];
    rr(ctx, -13, -24, 10, 24, 3);
    ctx.fill();
    rr(ctx, 3, -24, 10, 24, 3);
    ctx.fill();
    // áo choàng boss
    if (e.boss) {
      ctx.fillStyle = 'rgba(10,4,24,.92)';
      ctx.beginPath();
      ctx.moveTo(-12, -60);
      ctx.quadraticCurveTo(-42, -30, -30 + Math.sin(t * 4) * 4, -4);
      ctx.lineTo(-6, -20);
      ctx.closePath();
      ctx.fill();
    }
    // thân
    const bg = ctx.createLinearGradient(0, -60, 0, -22);
    bg.addColorStop(0, bodyCol[0]);
    bg.addColorStop(1, bodyCol[1]);
    rr(ctx, -17, -60, 34, 38, 9);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // đầu
    if (e.kind === 'archer') {
      // mũ trùm nhọn
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.moveTo(-16, -60);
      ctx.quadraticCurveTo(0, -104, 16, -60);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(5, -74, 4, 0, TAU);
      ctx.fill();
      // cung
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(18, -46, 19, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(27, -62);
      ctx.lineTo(27, -30);
      ctx.stroke();
    } else {
      ctx.fillStyle = e.kind === 'grunt' ? '#9f1239' : e.kind === 'brute' ? '#5b21b6' : '#1e1b4b';
      ctx.beginPath();
      ctx.arc(0, -76, 14, 0, TAU);
      ctx.fill();
      // mắt đỏ
      ctx.fillStyle = e.kind === 'boss' ? '#ff4d5e' : '#fed7aa';
      ctx.beginPath(); ctx.arc(5, -76, e.kind === 'boss' ? 3.6 : 2.6, 0, TAU); ctx.fill();
      if (e.kind === 'grunt') {
        // sừng
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.moveTo(-8, -86); ctx.lineTo(-14, -102); ctx.lineTo(-2, -90); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(8, -86); ctx.lineTo(14, -102); ctx.lineTo(2, -90); ctx.closePath(); ctx.fill();
      }
      if (e.kind === 'brute') {
        ctx.fillStyle = '#fde68a';
        rr(ctx, -16, -92, 32, 7, 3);
        ctx.fill();
      }
      if (e.kind === 'boss') {
        // vương miện
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(-15, -90);
        ctx.lineTo(-17, -108);
        ctx.lineTo(-7, -98);
        ctx.lineTo(0, -112);
        ctx.lineTo(7, -98);
        ctx.lineTo(17, -108);
        ctx.lineTo(15, -90);
        ctx.closePath();
        ctx.fill();
      }
      // vũ khí: chùy / búa / rìu
      ctx.save();
      ctx.translate(14, -46);
      const wa = e.state === 'windup' ? -1.5 : e.state === 'recover' ? 0.5 : -0.35;
      ctx.rotate(wa);
      ctx.fillStyle = '#7c4a1e';
      rr(ctx, 0, -3, e.kind === 'boss' ? 40 : 26, 6, 3);
      ctx.fill();
      ctx.fillStyle = e.kind === 'grunt' ? '#b45309' : e.kind === 'brute' ? '#cbd5e1' : '#e5e7eb';
      const hw = e.kind === 'boss' ? 24 : e.kind === 'brute' ? 20 : 12;
      rr(ctx, e.kind === 'boss' ? 34 : 22, -hw / 2 - 4, e.kind === 'boss' ? 12 : 1 + hw * 0.6, hw + 8, 4);
      ctx.fill();
      if (e.kind === 'boss') {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.moveTo(34, -hw / 2);
        ctx.lineTo(62, -hw / 2 - 8);
        ctx.lineTo(62, hw / 2 + 8);
        ctx.lineTo(34, hw / 2 + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // nhấp nháy khi trúng đòn
    if (e.hitFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,255,${clamp(e.hitFlash * 4, 0, 0.85)})`;
      rr(ctx, -20, -92, 40, 92, 12);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // dấu ! khi gồng đòn
    if (e.state === 'windup') {
      ctx.save();
      const bob = Math.sin(t * 24) * 3;
      const ty = ey - 112 * sc - 18 + bob;
      ctx.font = `900 ${e.boss ? 40 : 30}px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(4,6,16,.9)';
      ctx.strokeText('!', e.x, ty);
      ctx.fillStyle = e.action === 'summon' ? '#c9a7ff' : '#ff6b6b';
      ctx.fillText('!', e.x, ty);
      ctx.restore();
    }
    // thanh máu + tên (bỏ qua boss vì có thanh riêng trên HUD)
    if (!e.boss) {
      const bw = 46 * Math.min(sc, 1.45), by = ey - 100 * sc;
      ctx.save();
      rr(ctx, e.x - bw / 2, by, bw, 7, 3.5);
      ctx.fillStyle = 'rgba(4,8,18,.82)';
      ctx.fill();
      const k = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = k > 0.5 ? '#ff8f7a' : '#ff5d6c';
      rr(ctx, e.x - bw / 2 + 1.5, by + 1.5, Math.max(0, (bw - 3) * k), 4, 2);
      ctx.fill();
      if (e.kind === 'brute') {
        ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(4,6,16,.85)';
        ctx.strokeText(e.name, e.x, by - 8);
        ctx.fillStyle = '#ffd9c9';
        ctx.fillText(e.name, e.x, by - 8);
      }
      ctx.restore();
    }
  }

  function drawProjectiles(_t: number) {
    for (const pr of g.s.projectiles) {
      const y = GROUND_Y - 86;
      ctx.save();
      ctx.strokeStyle = '#fde68a';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pr.x - Math.sign(pr.vx) * 30, y);
      ctx.lineTo(pr.x, y);
      ctx.stroke();
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      ctx.moveTo(pr.x + Math.sign(pr.vx) * 8, y);
      ctx.lineTo(pr.x - Math.sign(pr.vx) * 6, y - 7);
      ctx.lineTo(pr.x - Math.sign(pr.vx) * 6, y + 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawDrops(t: number) {
    for (const d of g.s.drops) {
      const blink = d.t > 15 && Math.floor(d.t * 8) % 2 === 0;
      if (blink) continue;
      const bob = Math.sin(t * 5 + d.id) * 3;
      const x = d.x, y = GROUND_Y - 20 + bob;
      ctx.save();
      const col = d.kind === 'gold' ? '#ffd166' : d.kind === 'heal' ? '#ff6b81' : '#c08bff';
      const gr = ctx.createRadialGradient(x, y, 2, x, y, 30);
      gr.addColorStop(0, d.kind === 'gold' ? 'rgba(255,210,100,.55)' : d.kind === 'heal' ? 'rgba(255,110,130,.5)' : 'rgba(190,140,255,.5)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 30, y - 30, 60, 60);
      if (d.kind === 'gold') {
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.font = `900 12px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', x, y + 1);
      } else if (d.kind === 'heal') {
        rr(ctx, x - 10, y - 12, 20, 24, 5);
        ctx.fillStyle = '#e11d48';
        ctx.fill();
        ctx.strokeStyle = '#ffe4e6';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        rr(ctx, x - 2.5, y - 8, 5, 16, 1.5);
        ctx.fill();
        rr(ctx, x - 8, y - 2.5, 16, 5, 1.5);
        ctx.fill();
      } else {
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#f3e8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 11 + Math.sin(t * 6) * 1.5, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `900 11px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', x, y + 1);
      }
      void col;
      ctx.restore();
    }
  }

  // ================= HUD =================
  function plate(x: number, y: number, w: number, h: number, r = 14) {
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(6,10,24,.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,200,255,.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function btn(r: Rect, icon: string, sub: string, lit: boolean, accent = '#7fd8ff') {
    ctx.save();
    ctx.globalAlpha = lit ? 0.95 : 0.55;
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, TAU);
    ctx.fillStyle = 'rgba(8,14,30,.78)';
    ctx.fill();
    ctx.strokeStyle = lit ? accent : 'rgba(160,200,255,.45)';
    ctx.lineWidth = lit ? 3.5 : 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(r.h * 0.38)}px system-ui, sans-serif`;
    ctx.fillStyle = '#f2f9ff';
    ctx.fillText(icon, r.x + r.w / 2, r.y + r.h / 2 - r.h * 0.08);
    ctx.font = `800 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(200,225,255,.85)';
    ctx.fillText(sub, r.x + r.w / 2, r.y + r.h - 16);
    ctx.restore();
  }

  function drawTouch() {
    const p = g.s.player;
    const ptr = st.ptr;
    const held = (r: Rect) => ptr.down && inRect(r, ptr.x, ptr.y);
    btn(BTN_L, '◀', 'A', held(BTN_L));
    btn(BTN_R, '▶', 'D', held(BTN_R));
    btn(BTN_JUMP, '⤒', 'W', false);
    btn(BTN_DASH, '💨', 'K', p.dashCd > 0 ? false : true);
    btn(BTN_ATK, '⚔', 'J', false, '#ffd166');
    btn(BTN_ULT, '🔥', 'Q', p.rage >= RAGE_MAX, '#ffb703');
  }

  function drawHud(_t: number) {
    const s = g.s;
    const p = s.player;
    ctx.save();
    ctx.textBaseline = 'middle';

    // trên trái: tên + bậc + máu
    plate(20, 16, 392, 82);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`⚔️ Chiến Binh · Bậc ${s.rank} — ${rankName(s.rank)}`, 38, 38);
    const hpK = clamp(p.hp / p.maxHp, 0, 1);
    rr(ctx, 38, 54, 280, 24, 12);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
    ctx.fillStyle = hpK > 0.55 ? '#43e08a' : hpK > 0.28 ? '#ffd166' : '#ff5d6c';
    rr(ctx, 38, 54, Math.max(10, 280 * hpK), 24, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4,8,18,.85)';
    const hpTxt = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp} ❤`;
    ctx.strokeText(hpTxt, 178, 67);
    ctx.fillText(hpTxt, 178, 67);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`⚔ ${p.atk}`, 332, 67);

    // trên giữa: đợt
    plate(W / 2 - 210, 16, 420, 58);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Đợt ${s.wave}/${WAVES.length} · ${WAVES[s.wave - 1].name}`, W / 2, 37);
    const left = s.enemies.length + s.spawnQ.filter((q) => q.t < 9000).length;
    ctx.fillStyle = '#b9cdea';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(s.waveT < 0.5 ? 'Chuẩn bị...' : `Còn ${left} địch`, W / 2, 58);

    // trên phải: vàng + hạ gục + kỷ lục
    plate(W - 310, 16, 290, 58);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🪙 ${p.gold}   💀 ${s.kills}`, W - 38, 36);
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Kỷ lục: đợt ${g.best}`, W - 38, 58);

    // thanh máu boss
    const boss = s.enemies.find((e) => e.boss && !e.dead);
    if (boss) {
      const bw = 560, bx = W / 2 - bw / 2, by = 88;
      plate(bx - 16, by - 28, bw + 32, 62, 16);
      ctx.textAlign = 'center';
      ctx.fillStyle = boss.enraged ? '#ff8f9a' : '#e9d5ff';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`👑 ${boss.name}${boss.enraged ? ' — NỔI GIẬN!' : ''}${boss.state === 'windup' && boss.action ? ` · ${boss.action === 'slam' ? 'ĐẬP ĐẤT' : boss.action === 'charge' ? 'LAO HÚC' : 'GỌI ĐỆ'}` : ''}`, W / 2, by - 6);
      rr(ctx, bx, by + 8, bw, 16, 8);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fill();
      const bk = clamp(boss.hp / boss.maxHp, 0, 1);
      ctx.fillStyle = boss.enraged ? '#ff4d5e' : '#a855f7';
      rr(ctx, bx, by + 8, Math.max(8, bw * bk), 16, 8);
      ctx.fill();
    }

    // thanh nộ khí dưới giữa
    const rx = W / 2 - 180, ry = H - 52;
    plate(rx - 16, ry - 14, 392, 50, 16);
    rr(ctx, rx, ry, 360, 22, 11);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
    const rk = clamp(p.rage / RAGE_MAX, 0, 1);
    const full = p.rage >= RAGE_MAX;
    const rg = ctx.createLinearGradient(rx, 0, rx + 360, 0);
    rg.addColorStop(0, '#7c3aed');
    rg.addColorStop(1, full ? '#ffd166' : '#c084fc');
    ctx.fillStyle = rg;
    rr(ctx, rx, ry, Math.max(8, 360 * rk), 22, 11);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = full ? (Math.sin(_t * 10) > 0 ? '#1a1024' : '#fff7d6') : '#ffffff';
    ctx.font = `900 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(full ? 'NỘ KHÍ ĐẦY — NHẤN Q / 🔥 ĐỂ TUYỆT KỸ' : `NỘ KHÍ ${Math.floor(p.rage)}% — đánh trúng để tích nộ`, W / 2, ry + 12);

    // combo gần nhân vật
    if (p.combo > 0 && (p.swingT > 0 || p.comboNext > 0)) {
      const py = GROUND_Y - p.y - 128;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = `900 ${26 + p.combo * 6}px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(4,6,16,.85)';
      const txt = `×${p.combo + 1} COMBO`;
      ctx.strokeText(txt, p.x, py);
      ctx.fillStyle = p.combo === 2 ? '#ffd166' : '#9fe8ff';
      ctx.fillText(txt, p.x, py);
      ctx.restore();
    }

    // gợi ý đầu trận
    if (s.wave === 1 && s.waveT < 8) {
      const hint = 'A/D chạy · W nhảy · J đánh (3 nhịp combo) · K lướt bất tử · Q tuyệt kỹ khi đầy nộ';
      ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(hint).width;
      plate(W / 2 - tw / 2 - 22, H - 160, tw + 44, 44, 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f1ff';
      ctx.fillText(hint, W / 2, H - 138);
    }

    // băng rôn đợt / boss
    if (g.waveBannerT > 0) {
      const a = clamp(g.waveBannerT / 0.5, 0, 1);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = `900 40px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(4,6,16,.85)';
      ctx.strokeText(g.waveBanner, W / 2, 200);
      ctx.fillStyle = g.waveBanner.startsWith('👑') ? '#ff9d9d' : '#ffe9b8';
      ctx.fillText(g.waveBanner, W / 2, 200);
      ctx.globalAlpha = 1;
    }

    drawTouch();
    ctx.restore();
  }

  // ================= MENU / REST / END =================
  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,6,18,.5)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, 300, 44, 680, 632, 26, {
      top: 'rgba(64,36,96,.92)', fill: 'rgba(12,10,28,.94)', bottom: 'rgba(5,4,14,.97)',
      border: 'rgba(255,190,110,.6)', glow: 'rgba(255,140,70,.28)', sheen: t, shadow: 46,
    });
    glowText(ctx, '⚔️ CHIẾN BINH TỐI THƯỢNG', W / 2, 108, { size: 42, color: '#fff4e0', glow: '#ff9d2e', blur: 26 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9b8';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Action RPG tốc độ cao · 6 đợt · 2 boss · combo — lướt — tuyệt kỹ', W / 2, 148);

    const cards: [string, string, string, string][] = [
      ['⚔️', 'Combo 3 đòn', 'Nhịp 3 nặng gây choáng và rung màn', '#ffd166'],
      ['💨', 'Lướt bất tử', 'K / Shift: i-frame né đòn, hồi 0,85 giây', '#9fe8ff'],
      ['🔥', 'Nộ khí → Tuyệt kỹ', 'Đầy 100 nộ, nhấn Q quét sạch quanh người', '#c9a7ff'],
      ['👑', '2 Boss · 6 đợt', 'Đập đất, lao húc, gọi đệ — nổi giận ở 50% máu', '#ff9d9d'],
    ];
    cards.forEach(([icon, title, sub, col], i) => {
      const x = W / 2 - 282 + (i % 2) * 290;
      const y = 176 + Math.floor(i / 2) * 122;
      rr(ctx, x, y, 274, 108, 18);
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = col;
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(icon, x + 16, y + 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(title, x + 58, y + 31);
      ctx.fillStyle = '#c3d6ee';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      const lines = wrapText(ctx, sub, 244);
      lines.slice(0, 2).forEach((ln, k) => ctx.fillText(ln, x + 16, y + 70 + k * 19));
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Vô địch: ${g.wins} lần   ·   Kỷ lục: đợt ${g.best}`, W / 2, 448);
    if (g.save) {
      ctx.fillStyle = '#9fe8ff';
      ctx.font = `700 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`💾 Tiến trình đã lưu: Đợt ${g.save.wave} · 🪙 ${g.save.gold} · Bậc ${rankName(1 + Math.floor((g.save.wavesCleared + g.save.up.atk + g.save.up.hp) / 4))}`, W / 2, 472);
      drawButton(ctx, continueBtn, '⏯  TIẾP TỤC', { hover: inRect(continueBtn, st.ptr.x, st.ptr.y), color: ['#3b3f8f', '#5a63e8'], size: 22 });
    }
    drawButton(ctx, playBtn, '▶  BẮT ĐẦU', { hover: inRect(playBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 25 });
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 15.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('A/D di chuyển · W nhảy · J đánh · K lướt · Q tuyệt kỹ · P tạm dừng · Esc về menu', W / 2, 644);
    ctx.restore();
  }

  function drawRest(t: number) {
    const s = g.s;
    ctx.fillStyle = 'rgba(4,6,18,.64)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, 306, 84, 668, 574, 26, {
      top: 'rgba(58,40,20,.92)', fill: 'rgba(14,12,24,.94)', bottom: 'rgba(6,5,14,.97)',
      border: 'rgba(255,210,110,.65)', glow: 'rgba(255,180,80,.25)', sheen: t, shadow: 44,
    });
    glowText(ctx, `✅ ĐỢT ${s.wave} HOÀN THÀNH!`, W / 2, 130, { size: 40, color: '#fff4d6', glow: '#ffb703', blur: 22 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe0a8';
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Đợt kế tiếp: ${WAVES[Math.min(WAVES.length - 1, s.wave)].name}  ·  🪙 Vàng: ${s.player.gold}`, W / 2, 170);

    UPGRADES.forEach((u, i) => {
      const r = UP_RECTS[i];
      const cost = upgradeCost(s, u.id);
      const can = s.player.gold >= cost;
      rr(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = can ? 'rgba(255,214,110,.75)' : 'rgba(255,255,255,.14)';
      ctx.lineWidth = can ? 2.5 : 1.5;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `38px system-ui, sans-serif`;
      ctx.fillText(u.icon, r.x + r.w / 2, r.y + 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(u.name, r.x + r.w / 2, r.y + 84);
      ctx.fillStyle = '#c3d6ee';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      wrapText(ctx, u.desc, r.w - 28).slice(0, 2).forEach((ln, k) => ctx.fillText(ln, r.x + r.w / 2, r.y + 112 + k * 19));
      const lvl = u.id === 'atk' ? `Cấp ${s.player.up.atk}` : u.id === 'hp' ? `Cấp ${s.player.up.hp}` : `Đợt ${s.wave}`;
      ctx.fillStyle = '#9fb6d6';
      ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(lvl, r.x + r.w / 2, r.y + 156);
      rr(ctx, r.x + 20, r.y + 172, r.w - 40, 32, 10);
      ctx.fillStyle = can ? 'rgba(245,158,11,.9)' : 'rgba(80,90,110,.6)';
      ctx.fill();
      ctx.fillStyle = can ? '#1a1024' : '#aab6c8';
      ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`🪙 ${cost}`, r.x + r.w / 2, r.y + 189);
    });

    drawButton(ctx, nextBtn, '▶  ĐỢT TIẾP THEO', { hover: inRect(nextBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#27c7d8'], size: 24 });
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Nhấn 1 / 2 / 3 hoặc bấm thẻ để nâng cấp · Space / Enter sang đợt kế', W / 2, 612);
    ctx.restore();
  }

  function drawPause(t: number) {
    ctx.fillStyle = 'rgba(3,6,16,.64)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 270, H / 2 - 110, 540, 220, 24, {
      top: 'rgba(48,40,90,.92)', fill: 'rgba(8,10,22,.94)', bottom: 'rgba(4,6,14,.97)',
      border: 'rgba(255,210,130,.6)', glow: 'rgba(255,170,80,.26)', sheen: t, shadow: 40,
    });
    glowText(ctx, '⏸ TẠM DỪNG', W / 2, H / 2 - 30, { size: 44, color: '#fff4e0', glow: '#ffb703', blur: 18 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8dcf5';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Nhấn P, Space hoặc Esc để chơi tiếp', W / 2, H / 2 + 34);
    ctx.restore();
  }

  function drawEnd(t: number) {
    const s = g.s;
    const win = g.phase === 'win';
    ctx.fillStyle = 'rgba(4,6,16,.62)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 320, 120, 640, 470, 26, {
      top: win ? 'rgba(92,68,18,.93)' : 'rgba(70,28,40,.93)', fill: 'rgba(12,10,24,.94)', bottom: 'rgba(5,4,12,.97)',
      border: win ? 'rgba(255,214,110,.78)' : 'rgba(255,130,150,.6)',
      glow: win ? 'rgba(255,200,90,.42)' : 'rgba(255,90,120,.3)', sheen: t, shadow: 44,
    });
    glowText(ctx, win ? '🏆 CHIẾN THẮNG!' : '💀 BẠN ĐÃ GỤC NGÃ', W / 2, 188, {
      size: 48, color: win ? '#ffd166' : '#ffd0d8', glow: win ? '#ff9d2e' : '#ff5a7a', blur: 26,
    });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? '#ffe9b8' : '#e8d9f5';
    ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(win ? 'Ma Vương Hắc Ám đã bị đánh bại!' : `Gục ngã ở đợt ${s.wave} · ${WAVES[s.wave - 1].name}`, W / 2, 240);
    ctx.fillStyle = '#f2f8ff';
    ctx.font = `900 54px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Đợt ${s.wave} / ${WAVES.length}`, W / 2, 312);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`⚔ Bậc ${s.rank} — ${rankName(s.rank)}`, W / 2, 352);
    ctx.fillStyle = '#c7d2f0';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`💀 Hạ gục ${s.kills} · 🪙 ${s.player.gold} vàng · Tấn công ${s.player.atk} · Máu ${s.player.maxHp}`, W / 2, 394);
    ctx.fillStyle = g.newBest ? '#7dffb2' : '#a9b6e8';
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? `🏅 Kỷ lục mới: đợt ${g.best} · Vô địch ${g.wins} lần` : `🏆 Vô địch ${g.wins} lần · Kỷ lục đợt ${g.best}`, W / 2, 432);
    drawButton(ctx, againBtn, '🔄  Chơi lại', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 21 });
    drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#3b3f8f', '#5a63e8'], size: 21 });
    ctx.fillStyle = '#aab2d8';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / R — chơi lại · Esc về menu', W / 2, 568);
    ctx.restore();
  }

  return () => { stop(); st.destroy(); };
}
