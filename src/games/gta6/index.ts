// GTA6: Neon City — UI canvas: thành phố mở top-down, nền neon vẽ 1 lần vào canvas phụ 2000×2000,
// camera mượt, xe có drift/đèn pha, cảnh sát nhấp nháy còi, minimap, HUD tiền/sao truy nã/nhiệm vụ.
import {
  Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../engine/core';
import {
  CITY, CELL, ROAD_LINES, ROAD_HALF, BUILDINGS, POLICE_POINT, MAX_WANTED, MISSION_REWARD,
  PLAYER_HP, DAY_LEN, PED_R, COP_R, CAR_R,
  newCity, stepCity, nightFactor, driftAmount, carSpeed, onRoad,
  CityState, StepIn, StepEvents,
} from './logic';
import { glass, glowText, vignette, glow } from '../../engine/fx';

const W = 1280, H = 720;
const BEST_KEY = 'gta6:best';

const startBtn: Rect = { x: W / 2 - 170, y: 578, w: 340, h: 62 };
const againBtn: Rect = { x: W / 2 - 250, y: 548, w: 230, h: 60 };
const menuBtn: Rect = { x: W / 2 + 20, y: 548, w: 230, h: 60 };

// nút cảm ứng (vẽ trên canvas)
const BTN_U: Rect = { x: 84, y: 548, w: 68, h: 46 };
const BTN_L: Rect = { x: 34, y: 598, w: 68, h: 46 };
const BTN_R: Rect = { x: 134, y: 598, w: 68, h: 46 };
const BTN_D: Rect = { x: 84, y: 648, w: 68, h: 46 };
const BTN_F: Rect = { x: W - 158, y: H - 168, w: 116, h: 116 };
const BTN_J: Rect = { x: W - 270, y: H - 96, w: 68, h: 68 };
const BTN_HB: Rect = { x: W - 270, y: H - 176, w: 68, h: 68 };
const TOUCH_BTNS: { r: Rect; icon: string }[] = [
  { r: BTN_U, icon: '▲' }, { r: BTN_L, icon: '◀' }, { r: BTN_R, icon: '▶' }, { r: BTN_D, icon: '▼' },
  { r: BTN_F, icon: '🚗' }, { r: BTN_J, icon: '🔫' }, { r: BTN_HB, icon: '🅿' },
];

type Phase = 'menu' | 'play' | 'pause' | 'over';
interface FloatTxt { x: number; y: number; vy: number; text: string; color: string; size: number; t: number; life: number }

function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function money(n: number): string {
  return '$' + Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ---------- nền thành phố (vẽ 1 lần, cache) ----------
function drawPark(c: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }): void {
  const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
  g.addColorStop(0, '#14382a');
  g.addColorStop(1, '#0d2a24');
  c.fillStyle = g;
  rr(c, b.x, b.y, b.w, b.h, 16);
  c.fill();
  // lối đi chữ thập
  c.fillStyle = '#3a3f56';
  c.fillRect(b.x + b.w / 2 - 16, b.y, 32, b.h);
  c.fillRect(b.x, b.y + b.h / 2 - 16, b.w, 32);
  c.strokeStyle = 'rgba(255,255,255,.08)';
  c.lineWidth = 2;
  c.strokeRect(b.x + b.w / 2 - 16, b.y + b.h / 2 - 16, 32, 32);
  // hồ nước
  const px = b.x + 112, py = b.y + 112;
  const hg = c.createRadialGradient(px, py, 6, px, py, 70);
  hg.addColorStop(0, '#3ec7f0');
  hg.addColorStop(0.7, '#1b7fb5');
  hg.addColorStop(1, '#124b73');
  c.fillStyle = hg;
  c.beginPath();
  c.ellipse(px, py, 62, 42, -0.3, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(180,240,255,.45)';
  c.lineWidth = 3;
  c.stroke();
  // cây
  for (let i = 0; i < 26; i++) {
    const tx = b.x + 28 + hash2(i * 7 + 1, 3) * (b.w - 56);
    const ty = b.y + 28 + hash2(5, i * 11 + 2) * (b.h - 56);
    if (Math.abs(tx - (b.x + b.w / 2)) < 34 || Math.abs(ty - (b.y + b.h / 2)) < 34) continue;
    if (((tx - px) / 84) ** 2 + ((ty - py) / 62) ** 2 < 1) continue;
    const r = 17 + hash2(tx, ty) * 9;
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.beginPath();
    c.ellipse(tx + 6, ty + 8, r * 0.95, r * 0.7, 0, 0, TAU);
    c.fill();
    const tg = c.createRadialGradient(tx - r * 0.35, ty - r * 0.4, 2, tx, ty, r);
    tg.addColorStop(0, '#5fe08a');
    tg.addColorStop(0.55, '#238a54');
    tg.addColorStop(1, '#0f4530');
    c.fillStyle = tg;
    c.beginPath();
    c.arc(tx, ty, r, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(160,255,190,.25)';
    c.lineWidth = 2;
    c.stroke();
  }
  // đèn công viên
  for (const [lx, ly] of [[b.x + 22, b.y + 22], [b.x + b.w - 22, b.y + 22], [b.x + 22, b.y + b.h - 22], [b.x + b.w - 22, b.y + b.h - 22]]) {
    c.fillStyle = 'rgba(255,225,150,.9)';
    c.beginPath();
    c.arc(lx, ly, 5, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,220,140,.14)';
    c.beginPath();
    c.arc(lx, ly, 26, 0, TAU);
    c.fill();
  }
}

function buildCity(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = CITY;
  cv.height = CITY;
  const c = cv.getContext('2d')!;
  // nền tối
  c.fillStyle = '#0c1120';
  c.fillRect(0, 0, CITY, CITY);
  // mặt nước ven bờ (dải trái + dải trên) + gợn sóng + kè đá
  const wat = c.createLinearGradient(0, 0, 220, 220);
  wat.addColorStop(0, '#092846');
  wat.addColorStop(1, '#103f68');
  c.fillStyle = wat;
  c.fillRect(0, 0, 198, CITY);
  c.fillRect(0, 0, CITY, 198);
  c.strokeStyle = 'rgba(140,210,255,.15)';
  c.lineWidth = 3;
  for (let k = 0; k < 42; k++) {
    const yy = 26 + k * 48;
    c.beginPath();
    c.moveTo(16 + (k % 3) * 14, yy);
    c.lineTo(112 + (k % 4) * 16, yy);
    c.stroke();
    const xx = 26 + k * 48;
    c.beginPath();
    c.moveTo(xx, 14 + (k % 3) * 12);
    c.lineTo(xx, 108 + (k % 5) * 12);
    c.stroke();
  }
  glow(c, 0, 0, 260, '90,180,255', 0.16);
  c.fillStyle = '#2a3552';
  c.fillRect(190, 0, 12, CITY);
  c.fillRect(0, 190, CITY, 12);
  // vỉa hè từng ô phố
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const ox = gx * CELL + 280, oy = gy * CELL + 280;
      const sg = c.createLinearGradient(ox, oy, ox, oy + 440);
      sg.addColorStop(0, '#2c3554');
      sg.addColorStop(1, '#1a2138');
      c.fillStyle = sg;
      rr(c, ox, oy, 440, 440, 10);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.035)';
      c.lineWidth = 2;
      for (let k = 22; k < 440; k += 44) {
        c.beginPath();
        c.moveTo(ox + k, oy + 8);
        c.lineTo(ox + k, oy + 432);
        c.stroke();
      }
      c.strokeStyle = 'rgba(120,160,255,.16)';
      c.lineWidth = 3;
      rr(c, ox, oy, 440, 440, 10);
      c.stroke();
    }
  }
  // mặt đường nhựa
  const hg = c.createLinearGradient(0, 0, 0, ROAD_HALF * 2);
  hg.addColorStop(0, '#1a2032');
  hg.addColorStop(0.5, '#28304a');
  hg.addColorStop(1, '#1a2032');
  for (const l of ROAD_LINES) {
    c.save();
    c.translate(0, l - ROAD_HALF);
    c.fillStyle = hg;
    c.fillRect(0, 0, CITY, ROAD_HALF * 2);
    c.restore();
    c.save();
    c.translate(l - ROAD_HALF, 0);
    c.rotate(Math.PI / 2);
    c.fillStyle = hg;
    c.fillRect(0, 0, CITY, ROAD_HALF * 2);
    c.restore();
  }
  // lề đường + vạch tim vàng đôi
  for (const l of ROAD_LINES) {
    c.fillStyle = 'rgba(210,225,255,.14)';
    c.fillRect(0, l - ROAD_HALF, CITY, 4);
    c.fillRect(0, l + ROAD_HALF - 4, CITY, 4);
    c.fillRect(l - ROAD_HALF, 0, 4, CITY);
    c.fillRect(l + ROAD_HALF - 4, 0, 4, CITY);
    c.strokeStyle = 'rgba(255,208,90,.55)';
    c.lineWidth = 3;
    c.setLineDash([26, 22]);
    for (const off of [-5, 5]) {
      c.beginPath();
      c.moveTo(0, l + off);
      c.lineTo(CITY, l + off);
      c.stroke();
      c.beginPath();
      c.moveTo(l + off, 0);
      c.lineTo(l + off, CITY);
      c.stroke();
    }
    c.setLineDash([]);
  }
  // vạch qua đường ở giao lộ
  c.fillStyle = 'rgba(232,240,255,.5)';
  for (const lx of ROAD_LINES) {
    for (const ly of ROAD_LINES) {
      for (let k = -ROAD_HALF + 10; k < ROAD_HALF - 8; k += 14) {
        c.fillRect(lx + k, ly - ROAD_HALF + 8, 7, 16);
        c.fillRect(lx + k, ly + ROAD_HALF - 24, 7, 16);
        c.fillRect(lx - ROAD_HALF + 8, ly + k, 16, 7);
        c.fillRect(lx + ROAD_HALF - 24, ly + k, 16, 7);
      }
    }
  }
  // vòng xuyến sở cảnh sát
  glow(c, POLICE_POINT.x, POLICE_POINT.y, 130, '60,160,255', 0.3);
  c.strokeStyle = 'rgba(96,180,255,.5)';
  c.lineWidth = 4;
  c.setLineDash([16, 12]);
  c.beginPath();
  c.arc(POLICE_POINT.x, POLICE_POINT.y, 40, 0, TAU);
  c.stroke();
  c.setLineDash([]);

  // toà nhà
  const LIT = ['#ffd98a', '#8be9fd', '#ff7ad9', '#ffe6b0'];
  for (const b of BUILDINGS) {
    if (b.kind === 'park') {
      drawPark(c, b);
      continue;
    }
    const hue = b.hue;
    const neon = `hsl(${hue}, 95%, 62%)`;
    c.fillStyle = 'rgba(0,0,0,.42)';
    rr(c, b.x + 12, b.y + 14, b.w, b.h, 10);
    c.fill();
    const wg = c.createLinearGradient(b.x, b.y, b.x + 26, b.y + b.h);
    wg.addColorStop(0, `hsl(${hue}, 42%, 30%)`);
    wg.addColorStop(1, `hsl(${hue}, 38%, 20%)`);
    c.fillStyle = wg;
    rr(c, b.x, b.y, b.w, b.h, 8);
    c.fill();
    c.fillStyle = `hsl(${hue}, 34%, 14%)`;
    rr(c, b.x + 14, b.y + 14, b.w - 28, b.h - 28, 6);
    c.fill();
    c.strokeStyle = neon;
    c.lineWidth = 3;
    c.shadowColor = neon;
    c.shadowBlur = 14;
    rr(c, b.x + 14, b.y + 14, b.w - 28, b.h - 28, 6);
    c.stroke();
    c.shadowBlur = 0;
    // cửa sổ sáng dọc tường
    c.globalAlpha = 0.85;
    for (let x = b.x + 24; x < b.x + b.w - 28; x += 26) {
      if (hash2(x, b.y) < 0.5) {
        c.fillStyle = LIT[Math.floor(hash2(x * 3, b.y) * LIT.length)];
        c.fillRect(x, b.y + 4, 12, 6);
        c.fillRect(x, b.y + b.h - 10, 12, 6);
      }
    }
    for (let y = b.y + 24; y < b.y + b.h - 28; y += 26) {
      if (hash2(b.x, y) < 0.5) {
        c.fillStyle = LIT[Math.floor(hash2(b.x, y * 3) * LIT.length)];
        c.fillRect(b.x + 4, y, 6, 12);
        c.fillRect(b.x + b.w - 10, y, 6, 12);
      }
    }
    c.globalAlpha = 1;
    // điều hoà / bồn nước trên mái
    const n = b.kind === 'tower' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const px = b.x + 30 + hash2(b.x + i, b.y) * (b.w - 96);
      const py = b.y + 34 + hash2(b.y + i, b.x) * (b.h - 100);
      c.fillStyle = 'rgba(0,0,0,.35)';
      rr(c, px + 3, py + 3, 26, 20, 4);
      c.fill();
      c.fillStyle = `hsl(${hue}, 22%, 40%)`;
      rr(c, px, py, 26, 20, 4);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.beginPath();
      c.arc(px + 13, py + 10, 5, 0, TAU);
      c.fill();
    }
    // biển hiệu
    const label = b.kind === 'police' ? 'POLICE' : b.kind === 'garage' ? 'GARAGE' : b.kind === 'hotel' ? 'HOTEL' : null;
    if (label) {
      c.save();
      c.font = `900 ${b.kind === 'police' ? 36 : 24}px 'Be Vietnam Pro', system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = b.kind === 'police' ? '#38bdf8' : '#ff9a3d';
      c.shadowBlur = 16;
      c.fillStyle = b.kind === 'police' ? '#c9edff' : '#ffe0a8';
      c.fillText(label, b.x + b.w / 2, b.y + 46);
      c.restore();
    }
  }
  // viền bản đồ
  c.strokeStyle = 'rgba(255,90,140,.5)';
  c.lineWidth = 14;
  c.strokeRect(0, 0, CITY, CITY);
  return cv;
}

// xe ô tô nhìn từ trên xuống
function drawCar(c: CanvasRenderingContext2D, x: number, y: number, ang: number, color: string, o: { player?: boolean; night?: number; dead?: boolean; brake?: boolean; t?: number } = {}): void {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  const L = 48, Wd = 24;
  // bóng đổ
  c.fillStyle = 'rgba(0,0,0,.45)';
  rr(c, -L / 2 + 3, -Wd / 2 + 5, L, Wd, 7);
  c.fill();
  if (o.dead) {
    c.fillStyle = '#1b1d24';
    rr(c, -L / 2, -Wd / 2, L, Wd, 7);
    c.fill();
    c.strokeStyle = 'rgba(255,120,60,.35)';
    c.lineWidth = 2;
    c.stroke();
    c.restore();
    return;
  }
  if (o.player) {
    // đèn gầm neon
    c.save();
    c.globalCompositeOperation = 'lighter';
    const ug = c.createRadialGradient(0, 0, 4, 0, 0, 52);
    ug.addColorStop(0, 'rgba(255,60,150,.35)');
    ug.addColorStop(1, 'rgba(255,60,150,0)');
    c.fillStyle = ug;
    c.fillRect(-56, -56, 112, 112);
    c.restore();
  }
  // thân xe
  const bg = c.createLinearGradient(0, -Wd / 2, 0, Wd / 2);
  bg.addColorStop(0, color);
  bg.addColorStop(0.5, '#ffffff22');
  bg.addColorStop(1, color);
  c.fillStyle = color;
  rr(c, -L / 2, -Wd / 2, L, Wd, 7);
  c.fill();
  c.fillStyle = bg;
  rr(c, -L / 2, -Wd / 2, L, Wd, 7);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,.55)';
  c.lineWidth = 2;
  c.stroke();
  // kính trước / sau + nóc
  c.fillStyle = 'rgba(10,18,36,.85)';
  rr(c, L / 2 - 15, -Wd / 2 + 3, 9, Wd - 6, 3);
  c.fill();
  rr(c, -L / 2 + 6, -Wd / 2 + 4, 7, Wd - 8, 3);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.14)';
  rr(c, -L / 2 + 16, -Wd / 2 + 4, L - 34, Wd - 8, 4);
  c.fill();
  if (o.player) {
    // sọc đua
    c.fillStyle = 'rgba(255,255,255,.85)';
    c.fillRect(-L / 2 + 6, -2, L - 22, 4);
  }
  // đèn pha
  c.fillStyle = '#fff6c8';
  c.fillRect(L / 2 - 3, -Wd / 2 + 3, 3, 5);
  c.fillRect(L / 2 - 3, Wd / 2 - 8, 3, 5);
  // đèn hậu
  c.fillStyle = o.brake ? '#ff2b3a' : '#a11a26';
  c.fillRect(-L / 2, -Wd / 2 + 3, 3, 5);
  c.fillRect(-L / 2, Wd / 2 - 8, 3, 5);
  // chùm đèn pha ban đêm
  const nf = o.night ?? 0;
  if (nf > 0.2 && (o.player || o.player === undefined)) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const beam = c.createLinearGradient(L / 2, 0, L / 2 + 150, 0);
    beam.addColorStop(0, `rgba(255,240,190,${0.3 * nf})`);
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(L / 2, -Wd / 2 + 4);
    c.lineTo(L / 2 + 150, -42);
    c.lineTo(L / 2 + 150, 42);
    c.lineTo(L / 2, Wd / 2 - 4);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();
  void o.t;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('gta6');
  const st = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const touch = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  let cityCache: HTMLCanvasElement | null = null;

  const g = {
    phase: 'menu' as Phase,
    s: newCity() as CityState,
    best: store.get<number>(BEST_KEY, 0),
    camX: 0, camY: 0,
    floats: [] as FloatTxt[],
    shake: 0, endT: 0, banner: '', bannerT: 0, sirenT: 0, beepT: 0, menuT: 0,
    newBest: false, score: 0,
  };

  function float(x: number, y: number, text: string, color: string, size = 20) {
    g.floats.push({ x, y, vy: -58, text, color, size, t: 0, life: 1.1 });
  }

  function camTarget(): { x: number; y: number } {
    const s = g.s;
    const cx = s.car.occupied ? s.car.x + s.car.vx * 0.25 : s.player.x;
    const cy = s.car.occupied ? s.car.y + s.car.vy * 0.25 : s.player.y;
    return { x: clamp(cx - W / 2, 0, CITY - W), y: clamp(cy - H / 2, 0, CITY - H) };
  }

  function startNew() {
    g.s = newCity();
    g.floats.length = 0;
    g.shake = 0; g.endT = 0; g.newBest = false;
    g.banner = '🌆 NEON CITY — NHẬN NHIỆM VỤ ĐẦU TIÊN!';
    g.bannerT = 2.4;
    const t = camTarget();
    g.camX = t.x; g.camY = t.y;
    g.phase = 'play';
    sfx.unlock();
    [392, 523, 659].forEach((n, i) => sfx.tone(n, 0.14, 'sawtooth', 0.1, undefined, i * 0.09));
  }

  function finish() {
    const s = g.s;
    g.endT = 0;
    g.score = s.money + s.missionsDone * 400 + Math.floor(s.t);
    recordScore('gta6', g.score);
    g.newBest = s.money > g.best && s.money > 0;
    if (s.money > g.best) {
      g.best = s.money;
      store.set(BEST_KEY, g.best);
    }
    g.phase = 'over';
    if (s.over === 'busted') [660, 660, 440].forEach((n, i) => sfx.tone(n, 0.22, 'square', 0.12, undefined, i * 0.2));
    else [260, 200, 140, 90].forEach((n, i) => sfx.tone(n, 0.26, 'sawtooth', 0.16, undefined, i * 0.14));
  }

  function handleEvents(ev: StepEvents) {
    const s = g.s;
    const p = s.player;
    if (ev.gunshot) {
      sfx.noise(0.07, 0.22, 1500, 0.8);
      sfx.tone(220, 0.07, 'square', 0.1, 90);
      g.shake = Math.max(g.shake, 0.25);
    }
    if (ev.hitCop) sfx.tone(880, 0.05, 'square', 0.1);
    if (ev.killedCop) {
      sfx.tone(520, 0.1, 'triangle', 0.14);
      sfx.tone(260, 0.2, 'triangle', 0.12, undefined, 0.08);
      float(p.x, p.y - 40, 'HẠ GỤC!', '#ffd166', 22);
      parts.burst(p.x + Math.cos(p.ang) * 60, p.y + Math.sin(p.ang) * 60, 14, { colors: ['#7dd3fc', '#fff'], speed: 180, size: 4, life: 0.5 });
    }
    if (ev.pedHit) {
      sfx.tone(140, 0.12, 'sawtooth', 0.18, 70);
      sfx.noise(0.12, 0.2, 600, 0.7);
      g.shake = Math.max(g.shake, 0.4);
    }
    if (ev.crash) {
      sfx.noise(0.22, 0.3, 500, 0.6);
      sfx.tone(120, 0.15, 'square', 0.14, 60);
      g.shake = Math.max(g.shake, 0.6);
      parts.burst(s.car.x, s.car.y, 10, { colors: ['#ffd166', '#fff', '#ff8a3d'], speed: 160, size: 3.5, life: 0.4 });
    }
    if (ev.explode) {
      sfx.noise(0.5, 0.4, 300, 0.5);
      sfx.tone(80, 0.5, 'sawtooth', 0.2, 30);
      g.shake = 1.2;
      parts.burst(s.car.x, s.car.y, 34, { colors: ['#ffae42', '#ff5a1f', '#ffe6a8', '#5a5a5a'], speed: 320, size: 6, life: 0.8 });
      float(s.car.x, s.car.y - 50, '💥 XE NỔ!', '#ff8a3d', 24);
      g.banner = '🚗 XE NỔ — 6 GIÂY NỮA XE MỚI XUẤT HIỆN!';
      g.bannerT = 2.2;
    }
    if (ev.enterCar) sfx.tone(320, 0.08, 'triangle', 0.12);
    if (ev.exitCar) sfx.tone(200, 0.08, 'triangle', 0.1);
    if (ev.missionDone) {
      [784, 988, 1319].forEach((n, i) => sfx.tone(n, 0.14, 'triangle', 0.15, undefined, i * 0.08));
      const reward = MISSION_REWARD[Math.min(s.mission.idx - 1, MISSION_REWARD.length - 1)];
      float(p.x, p.y - 52, `+${money(reward)}`, '#7dffb0', 28);
      parts.burst(p.x, p.y, 24, { colors: ['#ffd166', '#7dffb0', '#fff'], speed: 220, size: 4, life: 0.7 });
      g.banner = `📦 GIAO HÀNG THÀNH CÔNG — NHIỆM VỤ #${s.mission.idx} TIẾP THEO!`;
      g.bannerT = 2.2;
    }
    if (ev.missionFail) {
      sfx.tone(220, 0.2, 'square', 0.1, 140);
      g.banner = '⏰ HẾT GIỜ GIAO HÀNG — MỤC TIÊU MỚI ĐÃ ĐƯỢC ĐÁNH DẤU!';
      g.bannerT = 2.2;
    }
    if (ev.wantedUp) {
      sfx.tone(660, 0.14, 'square', 0.1);
      sfx.tone(440, 0.14, 'square', 0.1, undefined, 0.16);
      if (s.wanted >= 3) {
        g.banner = `🚨 TRUY NÃ ${'★'.repeat(s.wanted)} — CẢNH SÁT TRUY ĐUỔI!`;
        g.bannerT = 1.8;
      }
    }
    if (ev.wantedDown) {
      sfx.tone(520, 0.12, 'triangle', 0.1);
      sfx.tone(392, 0.16, 'triangle', 0.1, undefined, 0.12);
      float(p.x, p.y - 44, '↓ MẤT DẤU', '#9fd6ff', 18);
    }
    if (ev.hurt) {
      sfx.noise(0.08, 0.26, 900, 1);
      sfx.tone(160, 0.1, 'sawtooth', 0.14, 80);
      g.shake = Math.max(g.shake, 0.45);
    }
  }

  // ================= CẬP NHẬT =================
  function updatePlay(dt: number, _t: number) {
    const s = g.s;
    if (st.pressed.has('p')) {
      g.phase = 'pause';
      sfx.tone(300, 0.06, 'sine', 0.1);
      return;
    }
    if (st.pressed.has('Escape')) {
      g.phase = 'menu';
      return;
    }
    const k = st.keys;
    let dx = 0, dy = 0;
    if (k.has('a') || k.has('ArrowLeft')) dx -= 1;
    if (k.has('d') || k.has('ArrowRight')) dx += 1;
    if (k.has('w') || k.has('ArrowUp')) dy -= 1;
    if (k.has('s') || k.has('ArrowDown')) dy += 1;
    let enterCar = st.pressed.has('f');
    let fire = k.has('j');
    let handbrake = k.has(' ') || k.has('Shift');
    const ptr = st.ptr;
    if (touch && ptr.down) {
      if (inRect(BTN_U, ptr.x, ptr.y)) dy -= 1;
      if (inRect(BTN_D, ptr.x, ptr.y)) dy += 1;
      if (inRect(BTN_L, ptr.x, ptr.y)) dx -= 1;
      if (inRect(BTN_R, ptr.x, ptr.y)) dx += 1;
      if (inRect(BTN_F, ptr.x, ptr.y)) enterCar = true;
      if (inRect(BTN_J, ptr.x, ptr.y)) fire = true;
      if (inRect(BTN_HB, ptr.x, ptr.y)) handbrake = true;
    }
    if (!touch && ptr.down) fire = true;
    // ngắm: theo con trỏ (chuột) hoặc hướng gần nhất tới cảnh sát (cảm ứng)
    let aim = 0;
    if (!touch) aim = Math.atan2(ptr.y - (s.player.y - g.camY), ptr.x - (s.player.x - g.camX));
    else {
      let bd = Infinity;
      for (const c of s.cops) {
        const d = Math.hypot(c.x - s.player.x, c.y - s.player.y);
        if (d < bd) { bd = d; aim = Math.atan2(c.y - s.player.y, c.x - s.player.x); }
      }
    }
    const inp: StepIn = { dx: clamp(dx, -1, 1), dy: clamp(dy, -1, 1), aim, fire, enterCar, handbrake };
    const ev = stepCity(s, inp, dt, Math.random);
    handleEvents(ev);
    // còi hú + tiếng đếm giờ nhiệm vụ
    if (s.wanted > 0) {
      g.sirenT -= dt;
      if (g.sirenT <= 0) {
        g.sirenT = 1.05;
        sfx.tone(s.wanted % 2 === 0 ? 880 : 700, 0.3, 'sawtooth', 0.035, s.wanted % 2 === 0 ? 700 : 880);
      }
    } else g.sirenT = 0;
    if (s.mission.time < 8) {
      g.beepT -= dt;
      if (g.beepT <= 0) { g.beepT = 0.5; sfx.tone(1040, 0.05, 'square', 0.05); }
    } else g.beepT = 0;
    // camera mượt
    const ct = camTarget();
    const kk = Math.min(1, dt * 6);
    g.camX += (ct.x - g.camX) * kk;
    g.camY += (ct.y - g.camY) * kk;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2);
    if (s.over) finish();
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') updatePlay(dt, t);
    else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
      g.menuT += dt;
      if (st.pressed.has(' ') || st.pressed.has('Enter')) startNew();
      for (const c of st.clicks) if (inRect(startBtn, c.x, c.y)) startNew();
    } else {
      g.endT += dt;
      if (st.pressed.has('r') || st.pressed.has(' ') || st.pressed.has('Enter')) startNew();
      if (st.pressed.has('Escape')) g.phase = 'menu';
      for (const c of st.clicks) {
        if (inRect(againBtn, c.x, c.y)) startNew();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }

    if (g.bannerT > 0) g.bannerT = Math.max(0, g.bannerT - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.t += dt;
      f.y += f.vy * dt;
      f.vy *= 1 - Math.min(1, dt * 2);
      if (f.t >= f.life) g.floats.splice(i, 1);
    }
    parts.update(dt);

    if (!cityCache) cityCache = buildCity();
    const city = cityCache;

    // nền + thời tiết màu theo giờ trong ngày
    const nf = g.phase === 'menu' ? 0.85 : nightFactor(g.s.clock);

    if (g.phase === 'menu') {
      // camera trôi chậm qua thành phố phía sau menu
      const mx = 420 + Math.sin(g.menuT * 0.11) * 260;
      const my = 500 + Math.cos(g.menuT * 0.09) * 240;
      ctx.drawImage(city, mx, my, W, H, 0, 0, W, H);
      ctx.fillStyle = 'rgba(6,8,24,.66)';
      ctx.fillRect(0, 0, W, H);
    } else if (g.phase === 'play' || g.phase === 'pause') {
      drawWorld(t, nf, city);
    } else {
      ctx.drawImage(city, g.camX, g.camY, W, H, 0, 0, W, H);
      ctx.fillStyle = 'rgba(6,8,24,.72)';
      ctx.fillRect(0, 0, W, H);
    }

    if (g.phase === 'menu') drawMenu(t);
    else if (g.phase === 'play' || g.phase === 'pause') {
      drawHud(t, nf);
      if (g.phase === 'pause') drawPause();
    } else drawOver(t);

    vignette(ctx, W, H, 0.4, '4,4,18');
    if (g.phase === 'play' || g.phase === 'menu') st.endFrame();
  });

  // ================= VẼ THẾ GIỚI =================
  function drawWorld(t: number, nf: number, city: HTMLCanvasElement) {
    const s = g.s;
    ctx.save();
    // rung màn
    const sh = g.shake;
    const ox = sh > 0 ? (Math.random() - 0.5) * 16 * sh : 0;
    const oy = sh > 0 ? (Math.random() - 0.5) * 16 * sh : 0;
    ctx.translate(ox, oy);
    // nền tĩnh blit vùng nhìn thấy
    const vx = clamp(Math.floor(g.camX), 0, CITY - W - 1);
    const vy = clamp(Math.floor(g.camY), 0, CITY - H - 1);
    ctx.fillStyle = '#0c1120';
    ctx.fillRect(0, 0, W + 20, H + 20);
    ctx.drawImage(city, vx, vy, W + 2, H + 2, vx - g.camX, vy - g.camY, W + 2, H + 2);
    ctx.translate(-g.camX, -g.camY);

    // đèn neon & hắt sáng ban đêm quanh người chơi + cảnh sát
    const cx = g.camX, cy = g.camY;
    const vis = (x: number, y: number, m = 90) => x > cx - m && x < cx + W + m && y > cy - m && y < cy + H + m;

    // mục tiêu nhiệm vụ (cột sáng + vòng xoay)
    const m = s.mission;
    if (vis(m.x, m.y, 160)) {
      const pulse = 0.7 + 0.3 * Math.sin(t * 4);
      glow(ctx, m.x, m.y, 120 * pulse, '255,208,80', 0.45);
      ctx.save();
      ctx.strokeStyle = `rgba(255,208,80,${0.85 * pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 34 + 8 * Math.sin(t * 3), 0, TAU);
      ctx.stroke();
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = 'rgba(255,235,160,.9)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, 50, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      const col = ctx.createLinearGradient(m.x, m.y - 150, m.x, m.y);
      col.addColorStop(0, 'rgba(255,208,80,0)');
      col.addColorStop(1, `rgba(255,208,80,${0.28 * pulse})`);
      ctx.fillStyle = col;
      ctx.fillRect(m.x - 22, m.y - 150, 44, 150);
      ctx.save();
      ctx.font = '34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.mission.stage === 0 ? '📦' : '🏁', m.x, m.y - 64);
      ctx.restore();
    }

    // giao thông
    for (const tr of s.traffic) {
      if (!vis(tr.x, tr.y, 70)) continue;
      drawCar(ctx, tr.x, tr.y, tr.axis === 0 ? (tr.dir === 1 ? 0 : Math.PI) : tr.dir === 1 ? Math.PI / 2 : -Math.PI / 2, tr.color, { night: nf, t });
    }

    // người đi bộ
    for (const p of s.peds) {
      if (!vis(p.x, p.y)) continue;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 6, p.downT > 0 ? 14 : PED_R, p.downT > 0 ? 6 : 5, 0, 0, TAU);
      ctx.fill();
      if (p.downT > 0) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.vx * 0.01 + p.downT * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = clamp(p.downT, 0, 1);
        rr(ctx, -11, -5, 22, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#ffd9b0';
        ctx.beginPath();
        ctx.arc(9, 0, 5, 0, TAU);
        ctx.fill();
      } else {
        const bg = ctx.createRadialGradient(p.x - 3, p.y - 3, 1, p.x, p.y, PED_R + 1);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.4, p.color);
        bg.addColorStop(1, '#00000066');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PED_R, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffd9b0';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // cảnh sát
    for (const cop of s.cops) {
      if (!vis(cop.x, cop.y)) continue;
      const flashOn = Math.floor(t * 6) % 2 === 0;
      glow(ctx, cop.x, cop.y, 46, flashOn ? '255,60,70' : '60,130,255', 0.42);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.42)';
      ctx.beginPath();
      ctx.ellipse(cop.x + 2, cop.y + 9, COP_R, 7, 0, 0, TAU);
      ctx.fill();
      const cg = ctx.createRadialGradient(cop.x - 4, cop.y - 5, 2, cop.x, cop.y, COP_R + 1);
      cg.addColorStop(0, '#bfe3ff');
      cg.addColorStop(0.5, '#2f6fe0');
      cg.addColorStop(1, '#122a66');
      ctx.fillStyle = cop.flash > 0 ? '#ffffff' : cg;
      ctx.beginPath();
      ctx.arc(cop.x, cop.y, COP_R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = flashOn ? '#ff5a6a' : '#7db4ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      // mũ cảnh sát
      ctx.fillStyle = '#0e1b40';
      rr(ctx, cop.x - 8, cop.y - 8, 16, 7, 3);
      ctx.fill();
      // khẩu súng hướng về người chơi
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cop.x + Math.cos(cop.ang) * 8, cop.y + Math.sin(cop.ang) * 8);
      ctx.lineTo(cop.x + Math.cos(cop.ang) * 20, cop.y + Math.sin(cop.ang) * 20);
      ctx.stroke();
      ctx.restore();
      // thanh máu
      const k = clamp(cop.hp / 60, 0, 1);
      ctx.fillStyle = 'rgba(4,8,18,.8)';
      rr(ctx, cop.x - 18, cop.y - COP_R - 14, 36, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#60a5fa';
      rr(ctx, cop.x - 18, cop.y - COP_R - 14, 36 * k, 5, 2.5);
      ctx.fill();
    }

    // xe của người chơi
    const c = s.car;
    const braking = c.occupied && Math.sign(-s.player.ang) === 0 && false;
    drawCar(ctx, c.x, c.y, c.ang, c.color, { player: true, night: nf, dead: c.dead, brake: braking, t });
    if (c.dead) {
      // khói
      for (let i = 0; i < 4; i++) {
        const a = t * 1.3 + i * 1.6;
        const rr2 = 12 + ((t * 30 + i * 14) % 40);
        ctx.fillStyle = `rgba(120,120,140,${0.3 * (1 - ((t * 30 + i * 14) % 40) / 40)})`;
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(a) * 10, c.y - rr2, 8 + i * 2, 0, TAU);
        ctx.fill();
      }
    } else if (c.occupied) {
      const dr = driftAmount(c);
      // vệt bánh khi drift
      if (dr > 0.25) {
        ctx.save();
        ctx.globalAlpha = 0.35 * dr;
        ctx.fillStyle = '#0a0a0e';
        for (const sgn of [-1, 1]) {
          const px = c.x - Math.cos(c.ang) * 20 - Math.sin(c.ang) * 10 * sgn;
          const py = c.y - Math.sin(c.ang) * 20 + Math.cos(c.ang) * 10 * sgn;
          rr(ctx, px - 3, py - 3, 6, 6, 3);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // người chơi (khi đi bộ)
    const p = s.player;
    if (p.onFoot) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 8, 13, 7, 0, 0, TAU);
      ctx.fill();
      glow(ctx, p.x, p.y, 40, '255,60,150', 0.22);
      // thân
      const pg = ctx.createRadialGradient(p.x - 4, p.y - 4, 2, p.x, p.y, 14);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.35, '#ffd166');
      pg.addColorStop(1, '#a3560b');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = p.hurtT > 0 ? '#ff5a5a' : '#2a1a08';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // đầu
      ctx.fillStyle = '#ffe0bd';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, TAU);
      ctx.fill();
      // súng
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.ang) * 8, p.y + Math.sin(p.ang) * 8);
      ctx.lineTo(p.x + Math.cos(p.ang) * 22, p.y + Math.sin(p.ang) * 22);
      ctx.stroke();
      ctx.restore();
    }

    // vệt đạn
    for (const tr of s.tracers) {
      const a = 1 - tr.t / tr.life;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = tr.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.restore();
    }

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
    ctx.restore();

    // phủ màu hoàng hôn / đêm (nhẹ) + sương đèn neon
    if (nf > 0.05) {
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, `rgba(18,10,46,${0.24 * nf})`);
      gr.addColorStop(1, `rgba(40,12,50,${0.12 * nf})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    // nếu xe đang chạy nhanh: vệt gió ở rìa
    if (c.occupied && carSpeed(c) > 380) {
      const sp = (carSpeed(c) - 380) / 160;
      ctx.save();
      ctx.globalAlpha = clamp(sp, 0, 1) * 0.35;
      ctx.strokeStyle = '#cfe6ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const yy = ((i * 83 + t * 900) % H);
        const xx = (i * 197 + t * 2400) % (W + 200) - 100;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx + 46, yy);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ================= HUD =================
  function drawHud(t: number, nf: number) {
    const s = g.s;
    const p = s.player;
    const c = s.car;
    ctx.save();

    // --- thẻ tiền / truy nã / máu ---
    glass(ctx, 18, 16, 304, 104, 16, { top: 'rgba(60,26,74,.9)', fill: 'rgba(18,10,36,.9)', bottom: 'rgba(8,6,20,.94)', border: 'rgba(255,120,200,.28)' });
    ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#7dffb0';
    ctx.fillText(money(s.money), 34, 54);
    ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(200,220,255,.62)';
    ctx.fillText('TIỀN MẶT', 150, 36);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`KỶ LỤC ${money(g.best)}`, 150, 54);
    // sao truy nã
    for (let i = 0; i < MAX_WANTED; i++) {
      const on = i < s.wanted;
      const blink = s.wanted > 0 && Math.sin(t * 9 + i) > 0.3;
      ctx.font = `22px system-ui, sans-serif`;
      ctx.fillStyle = on ? (blink ? '#ffffff' : '#ff4d6d') : 'rgba(150,170,210,.28)';
      if (on) {
        ctx.shadowColor = '#ff4d6d';
        ctx.shadowBlur = 10;
      }
      ctx.fillText(on ? '★' : '☆', 34 + i * 24, 82);
      ctx.shadowBlur = 0;
    }
    // thanh máu
    const hk = clamp(p.hp / PLAYER_HP, 0, 1);
    ctx.fillStyle = 'rgba(6,10,22,.8)';
    rr(ctx, 170, 70, 134, 12, 6);
    ctx.fill();
    const hg = ctx.createLinearGradient(170, 0, 304, 0);
    hg.addColorStop(0, '#ff5a5a');
    hg.addColorStop(1, '#ffd166');
    ctx.fillStyle = hk > 0.35 ? hg : '#ff3b4e';
    rr(ctx, 170, 70, 134 * hk, 12, 6);
    ctx.fill();
    ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(`❤ ${Math.ceil(p.hp)}`, 237, 80);

    // --- nhiệm vụ ---
    const m = s.mission;
    glass(ctx, 18, 128, 304, 86, 16, { border: 'rgba(255,208,80,.3)', fill: 'rgba(20,16,8,.88)', bottom: 'rgba(10,8,4,.94)' });
    ctx.textAlign = 'left';
    ctx.font = `800 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#ffd166';
    const reward = MISSION_REWARD[Math.min(m.idx, MISSION_REWARD.length - 1)];
    ctx.fillText(`📦 NHIỆM VỤ #${m.idx + 1} · CHẶNG ${m.stage + 1}/2 · ${money(reward)}`, 34, 152);
    // thanh thời gian
    const tk = clamp(m.time / m.timeMax, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    rr(ctx, 34, 162, 272, 8, 4);
    ctx.fill();
    ctx.fillStyle = tk > 0.3 ? '#ffd166' : '#ff4d4d';
    rr(ctx, 34, 162, 272 * tk, 8, 4);
    ctx.fill();
    const dist = Math.hypot(m.x - p.x, m.y - p.y);
    ctx.font = `700 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(220,230,255,.82)';
    const ang = Math.atan2(m.y - p.y, m.x - p.x);
    const dirIco = Math.abs(ang) < 0.6 ? '➡' : Math.abs(ang) > 2.5 ? '⬅' : ang > 0 ? '⬇' : '⬆';
    ctx.fillText(`${dirIco} còn ${Math.round(dist * 0.5)}m · ⏱ ${Math.max(0, m.time).toFixed(1)}s`, 34, 194);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(200,215,245,.6)';
    ctx.fillText(`Đã giao ${s.missionsDone}`, 306, 194);

    // --- minimap ---
    const MX = W - 232, MY = 16, MS = 214;
    glass(ctx, MX - 8, MY - 8, MS + 16, MS + 16, 16, { border: 'rgba(255,120,200,.3)' });
    ctx.save();
    ctx.beginPath();
    rr(ctx, MX, MY, MS, MS, 10);
    ctx.clip();
    ctx.fillStyle = '#0d1322';
    ctx.fillRect(MX, MY, MS, MS);
    const k = MS / CITY;
    // ô phố
    ctx.fillStyle = 'rgba(90,110,160,.3)';
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) ctx.fillRect(MX + (gx * CELL + 300) * k, MY + (gy * CELL + 300) * k, 400 * k, 400 * k);
    ctx.fillStyle = 'rgba(20,160,90,.45)';
    ctx.fillRect(MX + 800 * k, MY + 800 * k, 400 * k, 400 * k);
    // đường
    ctx.strokeStyle = 'rgba(180,200,240,.45)';
    ctx.lineWidth = Math.max(2, ROAD_HALF * 2 * k);
    for (const l of ROAD_LINES) {
      ctx.beginPath();
      ctx.moveTo(MX, MY + l * k);
      ctx.lineTo(MX + MS, MY + l * k);
      ctx.moveTo(MX + l * k, MY);
      ctx.lineTo(MX + l * k, MY + MS);
      ctx.stroke();
    }
    // mục tiêu
    const pulse = 0.6 + 0.4 * Math.sin(t * 5);
    glow(ctx, MX + m.x * k, MY + m.y * k, 12, '255,208,80', 0.7 * pulse);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(MX + m.x * k, MY + m.y * k, 4.5, 0, TAU);
    ctx.fill();
    // cảnh sát
    for (const cop of s.cops) {
      ctx.fillStyle = Math.floor(t * 6) % 2 === 0 ? '#ff4d5e' : '#4d9bff';
      ctx.beginPath();
      ctx.arc(MX + cop.x * k, MY + cop.y * k, 2.6, 0, TAU);
      ctx.fill();
    }
    // xe người chơi + người chơi
    const px = MX + p.x * k, py = MY + p.y * k;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(c.occupied ? c.ang : p.ang);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -4.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // --- tốc độ / xe ---
    if (c.occupied) {
      const sp = carSpeed(c);
      glass(ctx, 18, 618, 220, 84, 16, { border: 'rgba(255,120,200,.28)' });
      ctx.textAlign = 'left';
      ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#7fe3ff';
      ctx.fillText(`${Math.round(sp * 0.36)}`, 34, 660);
      ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(200,220,255,.65)';
      ctx.fillText('KM/H', 108, 660);
      // thanh bền xe
      const ck = clamp(c.hp / 100, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, 34, 674, 188, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = ck > 0.35 ? '#7dffb0' : '#ff4d4d';
      rr(ctx, 34, 674, 188 * ck, 9, 4.5);
      ctx.fill();
      const dr = driftAmount(c);
      if (dr > 0.3) {
        ctx.font = `900 16px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.fillStyle = `rgba(255,120,200,${0.6 + 0.4 * Math.sin(t * 14)})`;
        ctx.fillText('DRIFT!', 150, 660);
      }
    }

    // --- gợi ý phím ---
    const hint = c.occupied
      ? 'W/S ga & phanh · A/D lái · SPACE phanh tay (drift) · F xuống xe · P tạm dừng'
      : 'WASD đi bộ · F lên xe · Chuột/J bắn · P tạm dừng';
    glass(ctx, W / 2 - 330, H - 46, 660, 34, 12, { fill: 'rgba(8,10,24,.8)', shadow: 8 });
    ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(210,225,255,.85)';
    ctx.fillText(hint, W / 2, H - 24);

    // --- banner ---
    if (g.bannerT > 0) {
      const a = clamp(g.bannerT / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      glowText(ctx, g.banner, W / 2, 62, { size: 30, color: '#fff3d6', glow: 'rgba(255,120,60,.85)', blur: 18 });
      ctx.restore();
    }

    // --- nút cảm ứng ---
    if (touch) {
      for (const b of TOUCH_BTNS) {
        const lit = st.ptr.down && inRect(b.r, st.ptr.x, st.ptr.y);
        ctx.save();
        ctx.globalAlpha = lit ? 0.92 : 0.45;
        rr(ctx, b.r.x, b.r.y, b.r.w, b.r.h, 14);
        ctx.fillStyle = 'rgba(8,14,30,.72)';
        ctx.fill();
        ctx.strokeStyle = lit ? '#ff6fc0' : 'rgba(170,200,255,.45)';
        ctx.lineWidth = lit ? 3 : 2;
        ctx.stroke();
        ctx.font = `${Math.round(Math.min(b.r.w, b.r.h) * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f2f9ff';
        ctx.fillText(b.icon, b.r.x + b.r.w / 2, b.r.y + b.r.h / 2);
        ctx.restore();
      }
    }
    ctx.restore();
    void nf;
  }

  // ================= MENU / PAUSE / KẾT THÚC =================
  function drawMenu(t: number) {
    const s = g.s;
    ctx.save();
    // ánh neon nền
    glow(ctx, W / 2, 250, 460, '255,60,150', 0.22);
    glow(ctx, W / 2, 470, 380, '60,160,255', 0.16);
    ctx.textAlign = 'center';
    // tiêu đề neon
    const bob = Math.sin(t * 1.6) * 4;
    ctx.save();
    ctx.font = `900 132px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(W / 2 - 240, 150, W / 2 + 240, 300);
    tg.addColorStop(0, '#ffd166');
    tg.addColorStop(0.45, '#ff4d9d');
    tg.addColorStop(1, '#5ad8ff');
    ctx.shadowColor = 'rgba(255,80,170,.9)';
    ctx.shadowBlur = 34;
    ctx.fillStyle = tg;
    ctx.fillText('GTA6', W / 2, 236 + bob);
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 0;
    ctx.strokeText('GTA6', W / 2, 236 + bob);
    ctx.restore();
    ctx.save();
    ctx.font = `900 34px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(90,216,255,.9)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#dff6ff';
    ctx.fillText('N E O N   C I T Y', W / 2, 288);
    ctx.restore();
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(215,225,250,.86)';
    ctx.fillText('Thành phố mở góc nhìn từ trên xuống — lái xe drift, gây chú ý, bỏ chạy khỏi 5 sao truy nã.', W / 2, 332);
    ctx.fillText('Nhận nhiệm vụ giao hàng 2 chặng, kiếm tiền, nâng kỷ lục của bạn.', W / 2, 358);
    // thẻ tính năng
    const feats = ['🚗 Lái xe drift', '🚨 Truy nã 1–5 sao', '📦 Nhiệm vụ giao hàng', '🌆 Ngày / đêm neon'];
    feats.forEach((f, i) => {
      const x = W / 2 - 372 + i * 190;
      glass(ctx, x, 392, 176, 44, 12, { border: 'rgba(255,120,200,.28)', shadow: 10 });
      ctx.font = `800 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffe3f3';
      ctx.textAlign = 'center';
      ctx.fillText(f, x + 88, 419);
    });
    glowText(ctx, `🏆 Kỷ lục tiền mặt: ${money(g.best)}`, W / 2, 478, { size: 20, color: '#ffd166', glow: 'rgba(255,180,60,.6)', blur: 10 });
    drawButton(ctx, startBtn, '▶  BẮT ĐẦU CHƠI', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), size: 25, color: ['#c026d3', '#f43f8e'] });
    ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(190,205,235,.75)';
    ctx.fillText('Space / Enter để bắt đầu · WASD đi & lái · F lên/xuống xe · Chuột bắn · P tạm dừng', W / 2, 678);
    ctx.fillStyle = 'rgba(190,205,235,.5)';
    ctx.fillText('Nhấn F ngay khi vào game để lên xe — xe đậu sát bên trái bạn.', W / 2, 702);
    ctx.restore();
    void s;
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,16,.66)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, '⏸  TẠM DỪNG', W / 2, 320, { size: 56, color: '#fff', glow: 'rgba(255,90,170,.8)', blur: 22 });
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(210,225,255,.85)';
    ctx.fillText('P / Space / Esc để chơi tiếp · Esc khi đang chạy sẽ về menu', W / 2, 370);
    ctx.restore();
  }

  function drawOver(t: number) {
    const s = g.s;
    ctx.save();
    const busted = s.over === 'busted';
    glow(ctx, W / 2, 250, 420, busted ? '60,140,255' : '255,60,80', 0.3);
    ctx.textAlign = 'center';
    const sz = 96 + Math.sin(t * 3) * 2;
    glowText(ctx, busted ? 'BUSTED' : 'WASTED', W / 2, 262, { size: sz, color: busted ? '#bfe3ff' : '#ff5a6a', glow: busted ? 'rgba(60,140,255,.95)' : 'rgba(255,50,70,.95)', blur: 34 });
    ctx.font = `700 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#e8eeff';
    ctx.fillText(busted ? 'Bạn bị cảnh sát bắt — lần sau nhớ cắt đuôi trước khi hết máu!' : 'Bạn đã gục ngã giữa phố Neon City.', W / 2, 316);
    ctx.font = `900 40px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#7dffb0';
    ctx.fillText(money(s.money), W / 2, 384);
    if (g.newBest) {
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText('✨ KỶ LỤC TIỀN MẶT MỚI!', W / 2, 418);
    }
    const mm = Math.floor(s.t / 60), ss = Math.floor(s.t % 60);
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#c7d2f0';
    ctx.fillText(`📦 Giao hàng ${s.missionsDone} nhiệm vụ   ·   ⏱ ${mm}:${String(ss).padStart(2, '0')}   ·   ⭐ Điểm ${g.score}`, W / 2, 456);
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#9fb6d6';
    ctx.fillText(`Kỷ lục tiền mặt ${money(g.best)} · Đã chơi ${Math.floor(s.t)} giây`, W / 2, 486);
    drawButton(ctx, againBtn, '↻  CHƠI LẠI', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 23 });
    drawButton(ctx, menuBtn, '☰  VỀ MENU', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#31407f', '#4a63e8'], size: 23 });
    ctx.font = `600 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillStyle = '#9fb6d6';
    ctx.fillText('R / Space / Enter chơi lại · Esc về menu', W / 2, 636);
    ctx.restore();
  }

  return () => {
    stop();
    st.destroy();
  };
}

// giữ import được dùng khi mở rộng sau này
void onRoad;
void CAR_R;
void DAY_LEN;
