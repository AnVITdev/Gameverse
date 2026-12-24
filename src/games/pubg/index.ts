// PUBG: Chiến Trường Sinh Tồn — UI canvas: bản đồ 2400m 4 vùng địa hình, camera theo người chơi,
// đạn đạo/độ giật, phụ kiện, stamina, bo 5 pha, minimap có ping tiếng súng, kill-feed, nút cảm ứng.
import {
  Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../engine/core';
import {
  MAP, WEAPONS, ATTACH_DEFS, TERRAIN, ZONE_PHASES, PICKUP_R,
  PubgState, Bot, WeaponId, LootKind, StepIn,
  newMatch, stepPubg, visibleToPlayer, aliveBots, currentWeapon, magCapacity,
} from './logic';
import { glass, glowText, vignette } from '../../engine/fx';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';
import { Camera25D } from '../../engine/cam25d';

const W = 1280, H = 720;
const BEST_KEY = 'pubg:best';
const WINS_KEY = 'pubg:wins';

const startBtn: Rect = { x: W / 2 - 170, y: 578, w: 340, h: 62 };
const againBtn: Rect = { x: W / 2 - 250, y: 528, w: 230, h: 60 };
const menuBtn: Rect = { x: W / 2 + 20, y: 528, w: 230, h: 60 };

// nút cảm ứng vẽ trên canvas
const BTN_U: Rect = { x: 84, y: 548, w: 68, h: 46 };
const BTN_L: Rect = { x: 34, y: 598, w: 68, h: 46 };
const BTN_R: Rect = { x: 134, y: 598, w: 68, h: 46 };
const BTN_D: Rect = { x: 84, y: 648, w: 68, h: 46 };
const BTN_FIRE: Rect = { x: W - 158, y: H - 168, w: 116, h: 116 };
const BTN_RELOAD: Rect = { x: W - 270, y: H - 96, w: 68, h: 68 };
const BTN_SWAP: Rect = { x: W - 270, y: H - 176, w: 68, h: 68 };
const BTN_HEAL: Rect = { x: W - 200, y: H - 248, w: 62, h: 62 };
const BTN_SPRINT: Rect = { x: W - 274, y: H - 250, w: 62, h: 62 };
const HUD_BTNS: Rect[] = [BTN_U, BTN_L, BTN_R, BTN_D, BTN_FIRE, BTN_RELOAD, BTN_SWAP, BTN_HEAL, BTN_SPRINT];

type Phase = 'menu' | 'play' | 'pause' | 'over' | 'win';
interface FloatTxt { x: number; y: number; vy: number; text: string; color: string; size: number; t: number; life: number; }

const LOOT_LABEL: Record<LootKind, string> = {
  weapon: 'Súng', ammo: 'Đạn', med: 'Băng cứu thương', vest: 'Giáp chống đạn',
  scope: ATTACH_DEFS.scope.name, silencer: ATTACH_DEFS.silencer.name, extmag: ATTACH_DEFS.extmag.name, grip: ATTACH_DEFS.grip.name,
};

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
  markPlayed('pubg');
  const st = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();
  const cam25 = new Camera25D(W, H);
  const touch = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  const g = {
    phase: 'menu' as Phase,
    s: newMatch() as PubgState,
    best: store.get<number>(BEST_KEY, 0),
    wins: store.get<number>(WINS_KEY, 0),
    camX: 560,
    camY: 840,
    floats: [] as FloatTxt[],
    shake: 0,
    banner: '',
    bannerT: 0,
    hitMarkT: 0,
    hitStop: 0,
    heartT: 0,
    endT: 0,
    newBest: false,
    sprintToggle: false,
    lastFeed: null as { t: number; killer: string; victim: string } | null,
    zoneBeepT: 0,
  };

  function float(x: number, y: number, text: string, color: string, size = 20) {
    g.floats.push({ x, y, vy: -60, text, color, size, t: 0, life: 1.0 });
  }

  function startNew() {
    g.s = newMatch();
    g.floats.length = 0;
    g.lastFeed = null;
    g.shake = 0;
    g.endT = 0;
    g.newBest = false;
    g.banner = '🪂 TRẬN ĐẤU BẮT ĐẦU — HẠ TOÀN BỘ 15 ĐỐI THỦ!';
    g.bannerT = 2.6;
    g.sprintToggle = false;
    g.camX = clamp(g.s.player.x - W / 2, 0, MAP - W);
    g.camY = clamp(g.s.player.y - H / 2, 0, MAP - H);
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.12, 'triangle', 0.14, undefined, 0.1);
    sfx.tone(659, 0.16, 'triangle', 0.14, undefined, 0.2);
  }

  function finish() {
    const s = g.s;
    const win = s.phase === 'win';
    g.endT = 0;
    if (win) {
      g.wins++;
      store.set(WINS_KEY, g.wins);
      g.newBest = g.best !== 1;
      g.best = 1;
    } else {
      g.newBest = g.best === 0 || s.placement < g.best;
      if (g.newBest) g.best = s.placement;
    }
    store.set(BEST_KEY, g.best);
    recordScore('pubg', s.player.kills * 150 + Math.max(0, s.aliveAtStart - s.placement) * 50 + (win ? 1200 : 0) + Math.round(s.t));
    g.phase = win ? 'win' : 'over';
    if (win) [523, 659, 784, 1047, 1319].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.18, undefined, i * 0.11));
    else {
      [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.22, 'triangle', 0.18, undefined, i * 0.12));
      sfx.noise(0.3, 0.22, 200, 0.7);
    }
  }

  function playShot(id: WeaponId) {
    if (id === 'pistol') {
      sfx.noise(0.08, 0.22, 1400, 0.8);
      sfx.tone(230, 0.08, 'square', 0.1, 90);
    } else if (id === 'smg') {
      sfx.noise(0.05, 0.16, 1800, 1);
      sfx.tone(260, 0.05, 'square', 0.07, 120);
    } else if (id === 'ar') {
      sfx.noise(0.07, 0.2, 1200, 0.9);
      sfx.tone(180, 0.08, 'square', 0.1, 80);
    } else if (id === 'shotgun') {
      sfx.noise(0.16, 0.3, 600, 0.6);
      sfx.tone(110, 0.16, 'square', 0.14, 55);
    } else {
      sfx.noise(0.22, 0.32, 800, 0.5);
      sfx.tone(90, 0.22, 'sawtooth', 0.14, 45);
    }
  }

  function nearestVisible(s: PubgState): Bot | null {
    let best: Bot | null = null;
    let bd = 760;
    for (const b of s.bots) {
      if (!visibleToPlayer(s, b)) continue;
      const d = Math.hypot(b.x - s.player.x, b.y - s.player.y);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  // ================= CẬP NHẬT =================
  function updatePlay(dt: number, _t: number) {
    const s = g.s;
    const p = s.player;
    if (g.hitStop > 0) {
      g.hitStop = Math.max(0, g.hitStop - dt);
      cam25.update(dt);
      return;
    }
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
    const ptr = st.ptr;
    const held = (r: Rect) => ptr.down && inRect(r, ptr.x, ptr.y);
    let dx = 0, dy = 0;
    if (k.has('a') || k.has('ArrowLeft') || held(BTN_L)) dx -= 1;
    if (k.has('d') || k.has('ArrowRight') || held(BTN_R)) dx += 1;
    if (k.has('w') || k.has('ArrowUp') || held(BTN_U)) dy -= 1;
    if (k.has('s') || k.has('ArrowDown') || held(BTN_D)) dy += 1;
    let reload = st.pressed.has('r');
    let switchW = st.pressed.has('q');
    let heal = st.pressed.has('h');
    for (const c of st.clicks) {
      if (inRect(BTN_RELOAD, c.x, c.y)) reload = true;
      else if (inRect(BTN_SWAP, c.x, c.y)) switchW = true;
      else if (inRect(BTN_HEAL, c.x, c.y)) heal = true;
      else if (inRect(BTN_SPRINT, c.x, c.y)) g.sprintToggle = !g.sprintToggle;
    }
    const pointerOnBtn = HUD_BTNS.some((r) => inRect(r, ptr.x, ptr.y));
    const mouseFire = ptr.down && !pointerOnBtn;
    const fire = k.has(' ') || mouseFire || held(BTN_FIRE);
    const sprint = k.has('Shift') || g.sprintToggle;
    const crouch = k.has('c') || k.has('Control') || k.has('x');

    // ngắm: chuột trên desktop; cảm ứng hoặc chưa có chuột thì tự ngắm địch gần nhất
    let aim = p.aim;
    const nb = nearestVisible(s);
    if (touch || ptr.x < 0 || pointerOnBtn) {
      if (nb) aim = Math.atan2(nb.y - p.y, nb.x - p.x);
    } else {
      aim = Math.atan2(ptr.y + g.camY - p.y, ptr.x + g.camX - p.x);
    }
    const inp: StepIn = { dx, dy, aim, fire, sprint, crouch, reload, switchW, heal };
    const ev = stepPubg(s, dt, inp);
    const look = p.sprinting ? 110 : 70;
    const wantX = clamp(p.x + Math.cos(p.aim) * look - W / 2, 0, MAP - W);
    const wantY = clamp(p.y + Math.sin(p.aim) * look - H / 2, 0, MAP - H);
    g.camX += (wantX - g.camX) * (1 - Math.pow(0.001, dt));
    g.camY += (wantY - g.camY) * (1 - Math.pow(0.001, dt));
    cam25.x = g.camX; cam25.y = g.camY;
    cam25.update(dt);
    if (g.shake > 0) cam25.shake(g.shake);

    if (ev.shot && ev.shotWeapon) {
      playShot(ev.shotWeapon);
      const def = WEAPONS[ev.shotWeapon];
      const mx = p.x + Math.cos(p.aim) * 30, my = p.y + Math.sin(p.aim) * 30;
      parts.burst(mx, my, 5, { colors: [def.color, '#ffe9a8', '#ffffff'], speed: 180, size: 3.5, life: 0.16, angle: p.aim, spread: 0.5 });
      g.shake = Math.max(g.shake, ev.shotWeapon === 'sniper' || ev.shotWeapon === 'shotgun' ? 0.28 : 0.1);
    }
    if (ev.hit) {
      g.hitMarkT = 0.16;
      sfx.tone(1300, 0.045, 'triangle', 0.12, 1700);
    }
    if (ev.killed) {
      g.hitStop = Math.max(g.hitStop, 0.1);
      float(p.x, p.y - 44, `HẠ ${ev.killedName}!`, '#ffd166', 22);
      sfx.tone(660, 0.08, 'triangle', 0.14);
      sfx.tone(990, 0.12, 'triangle', 0.14, undefined, 0.07);
      g.shake = Math.max(g.shake, 0.18);
    }
    if (ev.hurt) {
      g.hitStop = Math.max(g.hitStop, 0.06);
      g.shake = Math.max(g.shake, 0.42);
      sfx.noise(0.12, 0.2, 380, 0.8);
      sfx.tone(130, 0.12, 'square', 0.12, 80);
      parts.burst(p.x, p.y, 9, { colors: ['#ff6b6b', '#ffb3b3'], speed: 200, size: 3.5, life: 0.35 });
    }
    if (ev.botShot && s.bullets.length > 0) {
      const lb = s.bullets[s.bullets.length - 1];
      const d = Math.hypot(lb.x - p.x, lb.y - p.y);
      if (d < 760) sfx.noise(0.05, 0.07, 1100, 1.2);
    }
    if (ev.reloadStart) sfx.tone(320, 0.05, 'square', 0.09);
    if (ev.reloadDone) {
      sfx.tone(520, 0.06, 'square', 0.1, 720);
      float(p.x, p.y - 40, 'ĐÃ NẠP ĐẠN', '#cfe3ff', 15);
    }
    if (ev.switched) sfx.tone(400, 0.05, 'square', 0.08, 300);
    if (ev.pickup) {
      float(p.x, p.y - 42, `+ ${ev.pickupLabel}`, '#9fe8ff', 17);
      sfx.tone(880, 0.07, 'triangle', 0.12, 1320);
    }
    if (ev.healStart) sfx.tone(560, 0.12, 'sine', 0.1, 760);
    if (ev.healed) {
      float(p.x, p.y - 44, `+${45} ❤`, '#7dffb2', 20);
      sfx.tone(523, 0.1, 'sine', 0.12);
      sfx.tone(784, 0.14, 'sine', 0.12, undefined, 0.09);
    }
    if (ev.zonePhase) {
      g.banner = '⚠ BO BẮT ĐẦU CO!';
      g.bannerT = 2.4;
      [220, 180, 220, 180].forEach((n, i) => sfx.tone(n, 0.14, 'sawtooth', 0.07, n * 0.9, i * 0.15));
    }
    if (ev.noAmmo) float(p.x, p.y - 46, 'HẾT ĐẠN!', '#ff8f8f', 17);
    if (ev.emptyHand) float(p.x, p.y - 46, 'TAY KHÔNG — TÌM SÚNG!', '#ffd166', 17);

    const last = s.feed[s.feed.length - 1];
    if (last && last !== g.lastFeed) {
      g.lastFeed = last;
      if (!last.byPlayer) sfx.tone(300, 0.06, 'triangle', 0.05, 240);
    }

    // cảnh báo ngoài bo
    const z = s.zone;
    if (p.hp > 0 && Math.hypot(p.x - z.cx, p.y - z.cy) > z.r) {
      g.zoneBeepT -= dt;
      if (g.zoneBeepT <= 0) {
        g.zoneBeepT = 0.9;
        sfx.tone(300, 0.09, 'square', 0.07, 260);
      }
    }

    if (p.hp > 0 && p.hp < 35) {
      g.heartT -= dt;
      if (g.heartT <= 0) { g.heartT = 0.75; sfx.tone(90, 0.08, 'sine', 0.08, 70); }
    } else g.heartT = 0;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 1.8);
    if (s.phase === 'win' || s.phase === 'over') finish();
  }

  const stop = runLoop((dt, t) => {
    if (g.phase === 'play') updatePlay(dt, t);
    else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ') || st.pressed.has('Escape')) g.phase = 'play';
    } else if (g.phase === 'menu') {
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
    if (g.hitMarkT > 0) g.hitMarkT = Math.max(0, g.hitMarkT - dt);
    for (let i = g.floats.length - 1; i >= 0; i--) {
      const f = g.floats[i];
      f.t += dt;
      f.y += f.vy * dt;
      f.vy *= 1 - Math.min(1, dt * 2);
      if (f.t >= f.life) g.floats.splice(i, 1);
    }
    parts.update(dt);

    if (g.phase === 'menu' || g.phase === 'over' || g.phase === 'win') {
      // nền bản đồ mờ phía sau
      ctx.save();
      ctx.translate(-g.camX, -g.camY);
      drawTerrain(g.camX, g.camY);
      drawObstacles(g.camX, g.camY);
      ctx.restore();
      ctx.fillStyle = 'rgba(4,8,18,.68)';
      ctx.fillRect(0, 0, W, H);
    } else {
      drawWorld(t);
      drawHud(t);
      if (g.phase === 'pause') drawPause(t);
    }
    if (g.phase === 'menu') drawMenu(t);
    if (g.phase === 'over' || g.phase === 'win') drawEnd(t);
    vignette(ctx, W, H, g.phase === 'play' ? 0.34 : 0.44);
    st.endFrame();
  });

  // ================= VẼ THẾ GIỚI =================
  // ---------- nền địa hình vẽ 1 lần vào canvas phụ 2400×2400 rồi blit theo khung nhìn ----------
  let terrainCache: HTMLCanvasElement | null = null;

  function buildTerrain(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = MAP;
    cv.height = MAP;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#2b573a';
    c.fillRect(0, 0, MAP, MAP);
    // mảng cỏ sáng tối theo ô lưới (ổn định theo tọa độ)
    const cell = 150;
    for (let gx = 0; gx < MAP / cell; gx++) {
      for (let gy = 0; gy < MAP / cell; gy++) {
        const h = hash2(gx * 3 + 1, gy * 5 + 2);
        if (h < 0.55) {
          c.fillStyle = `rgba(86,150,92,${0.08 + h * 0.14})`;
          rr(c, gx * cell + h * 70, gy * cell + hash2(gx, gy) * 70, 96, 58, 22);
          c.fill();
        }
        // bụi cỏ nhỏ
        c.fillStyle = `rgba(140,200,140,${0.10 + h * 0.10})`;
        for (let k = 0; k < 5; k++) {
          const px = gx * cell + hash2(gx * 7 + k, gy * 3) * cell;
          const py = gy * cell + hash2(gx * 2, gy * 9 + k) * cell;
          c.fillRect(px, py, 2, 6);
        }
      }
    }
    // đường mòn + vùng địa hình
    for (const z of TERRAIN) {
      if (z.kind === 'town') {
        c.fillStyle = '#5d564b';
        rr(c, z.x, z.y, z.w, z.h, 18);
        c.fill();
        c.strokeStyle = 'rgba(255,235,200,.16)';
        c.lineWidth = 3;
        c.stroke();
        // gạch lát sân
        c.fillStyle = 'rgba(30,26,20,.18)';
        for (let gx = 0; gx < z.w; gx += 60) for (let gy = 0; gy < z.h; gy += 60) if (hash2(gx + z.x, gy + z.y) < 0.35) c.fillRect(z.x + gx + 4, z.y + gy + 6, 50, 46);
      } else if (z.kind === 'armory') {
        c.fillStyle = '#4e545c';
        rr(c, z.x, z.y, z.w, z.h, 14);
        c.fill();
        c.strokeStyle = 'rgba(250,204,21,.35)';
        c.lineWidth = 4;
        c.setLineDash([22, 16]);
        c.stroke();
        c.setLineDash([]);
        // vạch kẻ sân
        c.fillStyle = 'rgba(250,204,21,.12)';
        for (let k = 1; k < 6; k++) c.fillRect(z.x + (z.w * k) / 6 - 2, z.y + 14, 4, z.h - 28);
      } else {
        c.fillStyle = '#4a4a52';
        c.fillRect(z.x, z.y, z.w, z.h);
        c.fillStyle = 'rgba(255,255,255,.06)';
        if (z.w > z.h) {
          c.fillRect(z.x, z.y + 10, z.w, 8);
          c.fillRect(z.x, z.y + z.h - 18, z.w, 8);
          // vạch giữa đường
          c.fillStyle = 'rgba(255,224,130,.42)';
          for (let x = 0; x < z.w; x += 90) c.fillRect(z.x + x, z.y + z.h / 2 - 3, 40, 6);
        } else {
          c.fillRect(z.x + 10, z.y, 8, z.h);
          c.fillRect(z.x + z.w - 18, z.y, 8, z.h);
          c.fillStyle = 'rgba(255,224,130,.42)';
          for (let y = 0; y < z.h; y += 90) c.fillRect(z.x + z.w / 2 - 3, z.y + y, 6, 40);
        }
      }
    }
    // ranh giới bản đồ
    c.strokeStyle = 'rgba(255,120,80,.55)';
    c.lineWidth = 14;
    c.strokeRect(0, 0, MAP, MAP);
    return cv;
  }

  function drawTerrain(cx: number, cy: number) {
    if (!terrainCache) terrainCache = buildTerrain();
    ctx.drawImage(terrainCache, cx, cy, W, H, cx, cy, W, H);
  }

  // Vật cản 2.5D: nhà có tường + mái dốc, thùng gỗ khối hộp, gò đá, cây có thân + tán (dựng cao lên theo trục dọc)
  function drawObstacles(cx: number, cy: number) {
    const x0 = cx - 160, y0 = cy - 260, x1 = cx + W + 160, y1 = cy + H + 90;
    const list = g.s.obstacles.filter((o) => !(o.x > x1 || o.x + o.w < x0 || o.y > y1 || o.y + o.h < y0));
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      const x = o.x, y = o.y, w = o.w, h = o.h;
      if (o.kind === 'house') {
        const Hw = Math.round(46 + (o.id % 3) * 6);
        // bóng đổ
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        rr(ctx, x + 12, y + 12, w, h, 8);
        ctx.fill();
        // tường trước
        const wg = ctx.createLinearGradient(0, y + h - Hw, 0, y + h);
        wg.addColorStop(0, '#8f7f6e');
        wg.addColorStop(1, '#4a3d36');
        ctx.fillStyle = wg;
        ctx.fillRect(x, y + h - Hw, w, Hw);
        ctx.strokeStyle = 'rgba(24,16,12,.7)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y + h - Hw, w, Hw);
        // cửa + cửa sổ sáng
        ctx.fillStyle = '#3a281c';
        rr(ctx, x + w * 0.42, y + h - Hw * 0.74, w * 0.16, Hw * 0.74, 3);
        ctx.fill();
        ctx.fillStyle = '#ffd98a';
        rr(ctx, x + w * 0.14, y + h - Hw * 0.72, w * 0.16, Hw * 0.32, 2);
        ctx.fill();
        rr(ctx, x + w * 0.7, y + h - Hw * 0.72, w * 0.16, Hw * 0.32, 2);
        ctx.fill();
        // mái dốc: mép dưới (hiên) rộng, nóc trên ngắn
        const eaveY = y + h + 8 - Hw, ridgeY = y + h * 0.32 - Hw - 18;
        const rg = ctx.createLinearGradient(x, ridgeY, x, eaveY);
        rg.addColorStop(0, '#d6744f');
        rg.addColorStop(1, '#7c3626');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(x - 9, eaveY);
        ctx.lineTo(x + w + 9, eaveY);
        ctx.lineTo(x + w - 10, ridgeY);
        ctx.lineTo(x + 12, ridgeY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,14,8,.75)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // rãnh ngói + nóc sáng
        ctx.strokeStyle = 'rgba(255,190,150,.22)';
        ctx.lineWidth = 1.6;
        for (let k = 1; k < 4; k++) {
          const yy = ridgeY + ((eaveY - ridgeY) * k) / 4;
          const ins = 10 * (1 - k / 4) + 2;
          ctx.beginPath();
          ctx.moveTo(x - 9 + ins, yy);
          ctx.lineTo(x + w + 9 - ins, yy);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,225,200,.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 12, ridgeY);
        ctx.lineTo(x + w - 10, ridgeY);
        ctx.stroke();
      } else if (o.kind === 'crate') {
        const Hc = 34;
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        rr(ctx, x + 8, y + 9, w, h, 6);
        ctx.fill();
        // mặt trước
        const fg = ctx.createLinearGradient(0, y + h - Hc, 0, y + h);
        fg.addColorStop(0, '#7f8f4f');
        fg.addColorStop(1, '#3f4a26');
        ctx.fillStyle = fg;
        ctx.fillRect(x, y + h - Hc, w, Hc);
        ctx.strokeStyle = 'rgba(20,24,10,.65)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y + h - Hc, w, Hc);
        ctx.beginPath();
        ctx.moveTo(x + 3, y + h - Hc + 3);
        ctx.lineTo(x + w - 3, y + h - 3);
        ctx.moveTo(x + w - 3, y + h - Hc + 3);
        ctx.lineTo(x + 3, y + h - 3);
        ctx.stroke();
        // mặt trên
        const tg = ctx.createLinearGradient(x, y - Hc, x + w, y + h - Hc);
        tg.addColorStop(0, '#8a9b57');
        tg.addColorStop(1, '#56612f');
        ctx.fillStyle = tg;
        rr(ctx, x, y - Hc, w, h, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,24,10,.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x + w / 2 - 10, y - Hc + h / 2 - 4, 20, 8);
      } else if (o.kind === 'rock') {
        const cxr = x + w / 2, cyr = y + h / 2;
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath();
        ctx.ellipse(cxr + 6, cyr + 8, w / 2, h / 2, 0, 0, TAU);
        ctx.fill();
        // mặt bên tối
        ctx.fillStyle = '#3f4652';
        ctx.beginPath();
        ctx.ellipse(cxr, cyr, w / 2, h / 2, 0, 0, TAU);
        ctx.fill();
        ctx.fillRect(cxr - w / 2 + 4, cyr - 12, w - 8, 12);
        // đỉnh đá
        const kg = ctx.createLinearGradient(cxr - w / 2, cyr - 30, cxr + w / 2, cyr);
        kg.addColorStop(0, '#98a1ad');
        kg.addColorStop(1, '#545c69');
        ctx.fillStyle = kg;
        ctx.beginPath();
        ctx.ellipse(cxr, cyr - 14, w / 2 - 3, h / 2 - 2, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,24,32,.55)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.2)';
        ctx.beginPath();
        ctx.ellipse(cxr - w * 0.14, cyr - 20, w * 0.16, h * 0.1, -0.5, 0, TAU);
        ctx.fill();
      } else {
        // cây: bóng + thân + tán nhiều lớp
        const cxr = x + w / 2, cyr = y + h / 2;
        const tr = w * 0.72, lift = 26;
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath();
        ctx.ellipse(cxr + 10, cyr + 10, tr * 0.85, tr * 0.5, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#5a3a1e';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cxr, cyr + 4);
        ctx.lineTo(cxr, cyr - lift);
        ctx.stroke();
        const tg = ctx.createRadialGradient(cxr - tr * 0.35, cyr - lift - tr * 0.4, 3, cxr, cyr - lift, tr * 1.15);
        tg.addColorStop(0, '#57b86f');
        tg.addColorStop(0.6, '#2f8a4c');
        tg.addColorStop(1, '#19522f');
        ctx.fillStyle = tg;
        for (const [ox2, oy2, kk] of [[0, 0, 1], [-tr * 0.55, tr * 0.22, 0.72], [tr * 0.5, tr * 0.2, 0.76], [0, -tr * 0.42, 0.66]] as const) {
          ctx.beginPath();
          ctx.arc(cxr + ox2, cyr - lift + oy2, tr * kk, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(8,30,16,.6)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cxr, cyr - lift, tr, 0, TAU);
        ctx.stroke();
      }
    }
  }

  function drawZone(cx: number, cy: number) {
    const z = g.s.zone;
    ctx.save();
    // phủ xanh vùng ngoài bo (evenodd)
    ctx.beginPath();
    ctx.rect(cx - 20, cy - 20, W + 40, H + 40);
    ctx.arc(z.cx, z.cy, Math.max(1, z.r), 0, TAU);
    ctx.fillStyle = 'rgba(70,120,255,.25)';
    ctx.fill('evenodd');
    // vòng bo hiện tại
    ctx.strokeStyle = 'rgba(150,200,255,.9)';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#6aa8ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(z.cx, z.cy, Math.max(1, z.r), 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // vòng bo kế tiếp (nét đứt)
    if (!z.done) {
      ctx.setLineDash([16, 14]);
      ctx.strokeStyle = z.shrinking ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.62)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(z.tx, z.ty, Math.max(1, z.tr), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawLoot(cx: number, cy: number, t: number) {
    const p = g.s.player;
    for (const l of g.s.loot) {
      if (l.taken) continue;
      const d = Math.hypot(l.x - p.x, l.y - p.y);
      if (d > 900) continue;
      if (l.x < cx - 40 || l.x > cx + W + 40 || l.y < cy - 60 || l.y > cy + H + 60) continue;
      const bob = Math.sin(t * 3 + l.id * 1.7) * 2.5;
      const x = l.x, y = l.y + bob;
      const col = l.kind === 'weapon' ? (l.weapon ? WEAPONS[l.weapon].color : '#e2e8f0')
        : l.kind === 'ammo' ? '#fbbf24'
        : l.kind === 'med' ? '#f87171'
        : l.kind === 'vest' ? '#60a5fa'
        : ATTACH_DEFS[l.kind].color;
      ctx.save();
      // quầng sáng
      const gr = ctx.createRadialGradient(x, y, 2, x, y, 26);
      gr.addColorStop(0, 'rgba(255,255,255,.20)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 26, y - 26, 52, 52);
      // nền ô đồ
      rr(ctx, x - 11, y - 11, 22, 22, 6);
      ctx.fillStyle = 'rgba(8,12,22,.86)';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // ký hiệu
      if (l.kind === 'weapon') {
        ctx.fillStyle = col;
        rr(ctx, x - 7, y - 2.5, 12, 4, 1.5);
        ctx.fill();
        rr(ctx, x + 1, y - 1, 6, 2.5, 1);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        rr(ctx, x - 5, y + 1.5, 3, 4, 1);
        ctx.fill();
      } else if (l.kind === 'ammo') {
        ctx.fillStyle = col;
        for (let k = -1; k <= 1; k++) {
          rr(ctx, x + k * 5 - 1.6, y - 5, 3.2, 10, 1.4);
          ctx.fill();
        }
      } else if (l.kind === 'med') {
        ctx.fillStyle = '#ffffff';
        rr(ctx, x - 3, y - 8, 6, 16, 1.5);
        ctx.fill();
        rr(ctx, x - 8, y - 3, 16, 6, 1.5);
        ctx.fill();
      } else if (l.kind === 'vest') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x - 6, y - 6);
        ctx.lineTo(x, y - 8);
        ctx.lineTo(x + 6, y - 6);
        ctx.lineTo(x + 6, y + 2);
        ctx.lineTo(x, y + 8);
        ctx.lineTo(x - 6, y + 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = col;
        rr(ctx, -5, -5, 10, 10, 2);
        ctx.fill();
        ctx.restore();
      }
      // nhãn khi lại gần
      if (d < 130) {
        ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = l.kind === 'weapon' && l.weapon ? WEAPONS[l.weapon].name : LOOT_LABEL[l.kind];
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(4,8,18,.85)';
        ctx.strokeText(label, x, y - 22);
        ctx.fillStyle = '#f2f8ff';
        ctx.fillText(label, x, y - 22);
      }
      ctx.restore();
    }
  }

  function drawBots(cx: number, cy: number, t = 0) {
    const s = g.s;
    for (const b of s.bots) {
      if (b.dead) continue;
      if (!visibleToPlayer(s, b)) continue;
      if (b.x < cx - 60 || b.x > cx + W + 60 || b.y < cy - 80 || b.y > cy + H + 80) continue;
      ctx.save();
      // bóng
      ctx.fillStyle = 'rgba(0,0,0,.38)';
      ctx.beginPath();
      ctx.ellipse(b.x + 3, b.y + 7, 17, 8, 0, 0, TAU);
      ctx.fill();
      // vòng cảnh báo khi trúng đạn
      if (b.hitT > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${clamp(b.hitT * 5, 0, 0.9)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 24, 0, TAU);
        ctx.stroke();
      }
      // nhân vật anime
      const botWeapon = b.weapon === 'sniper' ? 'sniper' : b.weapon === 'pistol' ? 'dual_pistol' : 'rifle';
      const botSpecBase = ANIME_PRESETS.find((pp) => pp.id === 'pubg-soldier')!;
      const botSpec = { ...botSpecBase, id: 'pubg-bot', colors: { ...botSpecBase.colors!, outfit: b.hitT > 0 ? '#ff9a9a' : '#b91c1c', outfit2: '#5a1a1a', accent: '#fca5a5', hair: '#1a0a0a' }, weapon: botWeapon as any };
      const botFacing = Math.cos(b.aim) >= 0 ? 'right' : 'left';
      drawAnimeChar(ctx, botSpec, b.x, b.y, 40, { pose: 'idle', facing: botFacing, t: t, cache: false });
      // tên + thanh máu
      const bw = 44, bx = b.x - bw / 2, by = b.y - 34;
      rr(ctx, bx, by, bw, 5, 2.5);
      ctx.fillStyle = 'rgba(4,8,18,.82)';
      ctx.fill();
      const k = clamp(b.hp / b.maxHp, 0, 1);
      ctx.fillStyle = k > 0.5 ? '#ff8f7a' : '#ff4d5e';
      rr(ctx, bx + 1, by + 1, Math.max(0, (bw - 2) * k), 3, 1.5);
      ctx.fill();
      ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(4,8,18,.85)';
      ctx.strokeText(b.name, b.x, by - 9);
      ctx.fillStyle = '#ffe1e1';
      ctx.fillText(b.name, b.x, by - 9);
      ctx.restore();
    }
  }

  function drawPlayerAndBullets(t: number) {
    const s = g.s;
    const p = s.player;
    if (p.hp > 0) {
      // bóng
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 7, 17, 8, 0, 0, TAU);
      ctx.fill();
      // quầng sáng nhẹ
      const gl = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 54);
      gl.addColorStop(0, 'rgba(120,200,255,.16)');
      gl.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(p.x - 54, p.y - 54, 108, 108);
      const sc = p.crouch ? 0.84 : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(sc, sc);
      // nhân vật anime
      const w = currentWeapon(p);
      const wd = w ? WEAPONS[w.id] : null;
      const animeWeapon = wd ? (wd.id === 'sniper' ? 'sniper' : wd.id === 'pistol' ? 'dual_pistol' : 'rifle') : 'fist';
      const playerSpecBase = ANIME_PRESETS.find((pp) => pp.id === 'pubg-soldier')!;
      const playerSpec = { ...playerSpecBase, id: 'pubg-player', weapon: animeWeapon as any, colors: { ...playerSpecBase.colors!, outfit: p.hurtT > 0 ? '#ff8a8a' : '#2563eb', outfit2: '#1e3a8a', accent: '#93c5fd', hair: '#1a1a2e' } };
      const playerFacing = Math.cos(p.aim) >= 0 ? 'right' : 'left';
      // draw at origin (already translated)
      ctx.save();
      ctx.scale(1 / sc, 1 / sc);
      drawAnimeChar(ctx, playerSpec, 0, 0, 42 * sc, { pose: 'idle', facing: playerFacing, t, cache: false });
      ctx.restore();
      // giáp vành
      if (p.vest > 0) {
        ctx.strokeStyle = p.vest === 2 ? '#fbbf24' : '#93c5fd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 12 * sc, 0, TAU);
        ctx.stroke();
      }
      // chớp lửa đầu nòng
      if (p.flashT > 0) {
        const a = clamp(p.flashT / 0.07, 0, 1);
        const len = wd ? (wd.id === 'pistol' ? 18 : wd.id === 'smg' ? 23 : wd.id === 'sniper' ? 34 : wd.id === 'shotgun' ? 27 : 28) : 6;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,220,120,${a})`;
        ctx.beginPath();
        ctx.moveTo(Math.cos(p.aim) * (8 + len + 16) * sc, Math.sin(p.aim) * (8 + len + 16) * sc);
        ctx.lineTo(Math.cos(p.aim) * (8 + len) * sc, Math.sin(p.aim) * (8 + len) * sc - 7 * sc);
        ctx.lineTo(Math.cos(p.aim) * (8 + len + 5) * sc, Math.sin(p.aim) * (8 + len + 5) * sc);
        ctx.lineTo(Math.cos(p.aim) * (8 + len) * sc, Math.sin(p.aim) * (8 + len) * sc + 7 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(Math.cos(p.aim) * (8 + len + 2) * sc, Math.sin(p.aim) * (8 + len + 2) * sc, 9 * a * sc, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      // vòng vàng nhặt đồ gần
      for (const l of s.loot) {
        if (l.taken) continue;
        const d = Math.hypot(l.x - p.x, l.y - p.y);
        if (d <= PICKUP_R + 8 && d > 4) {
          ctx.strokeStyle = 'rgba(255,224,130,.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(l.x, l.y);
          ctx.stroke();
        }
      }
      // tiến độ nạp đạn / hồi máu trên đầu
      if (p.reloadT > 0) {
        const k = 1 - p.reloadT / Math.max(0.01, p.reloadTotal);
        rr(ctx, p.x - 26, p.y - 42, 52, 7, 3.5);
        ctx.fillStyle = 'rgba(4,8,18,.82)';
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        rr(ctx, p.x - 25, p.y - 41, Math.max(2, 50 * k), 5, 2.5);
        ctx.fill();
      } else if (p.healT > 0) {
        const k = 1 - p.healT / Math.max(0.01, p.healTotal);
        rr(ctx, p.x - 26, p.y - 42, 52, 7, 3.5);
        ctx.fillStyle = 'rgba(4,8,18,.82)';
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        rr(ctx, p.x - 25, p.y - 41, Math.max(2, 50 * k), 5, 2.5);
        ctx.fill();
      }
      if (p.sprinting) {
        parts.burst(p.x - Math.cos(p.aim) * 10 + (t % 0.2 < 0.03 ? 6 : 0), p.y + 8, 1, { colors: ['rgba(220,230,255,.5)'], speed: 30, size: 3, life: 0.25 });
      }
    }

    // đạn: vệt sáng
    for (const b of s.bullets) {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const ux = b.vx / sp, uy = b.vy / sp;
      const tail = Math.min(22, b.dist);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = b.owner === 0 ? 'rgba(255,236,170,.95)' : 'rgba(255,150,140,.95)';
      ctx.shadowColor = b.owner === 0 ? '#ffd166' : '#ff6b6b';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - ux * tail, b.y - uy * tail);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWorld(t: number) {
    const s = g.s;
    const z = s.zone;
    // rung màn
    let ox = 0, oy = 0;
    if (g.shake > 0) {
      ox = (Math.random() - 0.5) * 20 * g.shake;
      oy = (Math.random() - 0.5) * 14 * g.shake;
    }
    ctx.save();
    ctx.rotate(cam25.roll);
    ctx.translate(cam25.shakeX, cam25.shakeY);
    ctx.translate(ox, oy);
    ctx.save();
    ctx.translate(-g.camX, -g.camY);
    drawTerrain(g.camX, g.camY);
    drawLoot(g.camX, g.camY, t);
    drawZone(g.camX, g.camY);
    // sóng âm tiếng súng lan trên mặt đất
    for (const pg of s.pings) {
      const k = pg.t / pg.life;
      if (k > 0.7) continue;
      const a = (1 - k) * 0.22;
      ctx.strokeStyle = `rgba(255,225,150,${a})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pg.x, pg.y, Math.min(pg.r, 150 + pg.r * k * 0.4), 0, TAU);
      ctx.stroke();
    }
    drawObstacles(g.camX, g.camY);
    drawBots(g.camX, g.camY, t);
    drawPlayerAndBullets(t);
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
    // nếu người chơi chết vẽ xác mờ
    if (s.player.hp <= 0) {
      ctx.fillStyle = 'rgba(80,90,120,.6)';
      ctx.beginPath();
      ctx.ellipse(s.player.x, s.player.y, 22, 12, 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    void z;
    ctx.restore();
  }

  // ================= HUD =================
  function plate(x: number, y: number, w: number, h: number, r = 14) {
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(6,10,24,.90)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,200,255,.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function roundBtn(r: Rect, icon: string, sub: string, lit: boolean, accent = '#7fd8ff', alpha = 0.55) {
    ctx.save();
    ctx.globalAlpha = lit ? 0.95 : alpha;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(r.w, r.h) / 2, 0, TAU);
    ctx.fillStyle = 'rgba(8,14,30,.72)';
    ctx.fill();
    ctx.strokeStyle = lit ? accent : 'rgba(160,200,255,.45)';
    ctx.lineWidth = lit ? 3.5 : 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(Math.min(r.w, r.h) * 0.4)}px system-ui, sans-serif`;
    ctx.fillStyle = '#f2f9ff';
    ctx.fillText(icon, cx, cy - (r.h > 50 ? 5 : 0));
    if (sub && r.h > 50) {
      ctx.font = `800 12px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(200,225,255,.85)';
      ctx.fillText(sub, cx, r.y + r.h - 16);
    }
    ctx.restore();
  }

  function drawDirPad(r: Rect, icon: string) {
    const ptr = st.ptr;
    const lit = ptr.down && inRect(r, ptr.x, ptr.y);
    ctx.save();
    ctx.globalAlpha = lit ? 0.95 : 0.5;
    rr(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fillStyle = 'rgba(8,14,30,.72)';
    ctx.fill();
    ctx.strokeStyle = lit ? '#7fd8ff' : 'rgba(160,200,255,.45)';
    ctx.lineWidth = lit ? 3 : 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `20px system-ui, sans-serif`;
    ctx.fillStyle = '#f2f9ff';
    ctx.fillText(icon, r.x + r.w / 2, r.y + r.h / 2);
    ctx.restore();
  }

  function drawHud(_t: number) {
    const s = g.s;
    const p = s.player;
    const z = s.zone;
    ctx.save();
    ctx.textBaseline = 'middle';

    // ---- góc trên trái: máu, giáp, vật phẩm, stamina ----
    plate(16, 14, 350, 96);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🪖 Bạn · ${p.crouch ? 'Đang cúi' : p.sprinting ? 'Đang chạy' : 'Sẵn sàng'}`, 32, 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bfe0ff';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🦺 Cấp ${p.vest}  ·  🧰 ${p.meds}  ·  🎯 ${p.kills}`, 350, 34);
    // thanh máu
    const hpK = clamp(p.hp / p.maxHp, 0, 1);
    rr(ctx, 32, 50, 288, 24, 12);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
    ctx.fillStyle = hpK > 0.55 ? '#43e08a' : hpK > 0.28 ? '#ffd166' : '#ff5d6c';
    rr(ctx, 32, 50, Math.max(8, 288 * hpK), 24, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4,8,18,.85)';
    const hpTxt = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp} ❤`;
    ctx.strokeText(hpTxt, 176, 63);
    ctx.fillText(hpTxt, 176, 63);
    // thanh stamina
    rr(ctx, 32, 82, 288, 10, 5);
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.fill();
    ctx.fillStyle = p.stamina >= 25 ? '#7dd3fc' : '#ff8f6b';
    rr(ctx, 32, 82, Math.max(3, 288 * clamp(p.stamina / 100, 0, 1)), 10, 5);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `700 12px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('STAMINA', 328, 88);

    // ---- trên giữa: số người còn sống + trạng thái bo ----
    plate(W / 2 - 178, 14, 356, 62);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    const alive = aliveBots(s) + (p.hp > 0 ? 1 : 0);
    ctx.fillText(`CÒN ${alive} / ${s.aliveAtStart}  ·  💀 ${s.kills}`, W / 2, 36);
    let ztxt = '';
    let zcol = '#b9cdea';
    if (z.done) {
      ztxt = 'BO CUỐI — VÒNG AN TOÀN NHỎ NHẤT';
      zcol = '#ffb4b4';
    } else if (z.shrinking) {
      ztxt = `⚠ BO ĐANG CO · ${z.dps} HP/giây ngoài vòng`;
      zcol = '#ff9d9d';
    } else {
      ztxt = `Pha ${z.zi + 1}/${ZONE_PHASES.length} · Bo co sau ${Math.max(0, Math.ceil(ZONE_PHASES[z.zi].wait - z.t))}s`;
      zcol = '#ffe0a8';
    }
    ctx.fillStyle = zcol;
    ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(ztxt, W / 2, 59);

    // ---- minimap ----
    drawMinimap();

    // ---- kill-feed dưới minimap ----
    const fx = W - 20;
    let fy = 252;
    ctx.textAlign = 'right';
    for (let i = s.feed.length - 1; i >= 0; i--) {
      const f = s.feed[i];
      const age = s.t - f.t;
      const a = clamp(1 - (age - 5) / 1.5, 0, 1);
      if (a <= 0) continue;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      const wname = f.weapon ? WEAPONS[f.weapon].short : '☠';
      const txt = `${f.killer}  [${wname}]  ${f.victim}`;
      const tw = ctx.measureText(txt).width;
      rr(ctx, fx - tw - 16, fy - 13, tw + 26, 26, 9);
      ctx.fillStyle = 'rgba(6,10,24,.78)';
      ctx.fill();
      ctx.fillStyle = f.byPlayer ? '#ffd166' : f.killer === 'Bạn' ? '#ffd166' : '#e6edff';
      ctx.fillText(txt, fx - 6, fy + 1);
      ctx.restore();
      fy += 30;
    }

    // ---- dưới giữa: súng hiện tại ----
    const wx = W / 2 - 210, wy = H - 82;
    plate(wx, wy, 420, 66, 16);
    const w = currentWeapon(p);
    // ô 1 / 2
    for (let i = 0; i < 2; i++) {
      const slot = p.slots[i];
      const on = p.slot === i;
      rr(ctx, wx + 12 + i * 84, wy + 14, 78, 38, 10);
      ctx.fillStyle = on ? 'rgba(255,209,102,.2)' : 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = on ? '#ffd166' : 'rgba(255,255,255,.16)';
      ctx.lineWidth = on ? 2.2 : 1.2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = slot ? (slot.id ? WEAPONS[slot.id].color : '#fff') : 'rgba(200,215,240,.35)';
      ctx.font = `800 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(slot ? WEAPONS[slot.id].short : '—', wx + 51 + i * 84, wy + 34);
    }
    if (w) {
      const def = WEAPONS[w.id];
      const cap = magCapacity(p, def);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8f1ff';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(def.name, wx + 192, wy + 26);
      ctx.fillStyle = '#9fb6d6';
      ctx.font = `700 13px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(p.attach.silencer ? '🔇 Giảm thanh' : `${def.auto ? 'Tự động' : 'Bán tự động'} · ${def.range}m`, wx + 192, wy + 47);
      ctx.textAlign = 'right';
      const low = w.mag <= cap * 0.25;
      ctx.fillStyle = low ? '#ff8f8f' : '#ffffff';
      ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`${w.mag}`, wx + 372, wy + 33);
      ctx.fillStyle = '#9fb6d6';
      ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`/ ${p.ammo}`, wx + 404, wy + 36);
      if (p.reloadT > 0) {
        const k = 1 - p.reloadT / Math.max(0.01, p.reloadTotal);
        rr(ctx, wx + 192, wy + 57, 214, 5, 2.5);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        rr(ctx, wx + 192, wy + 57, Math.max(2, 214 * k), 5, 2.5);
        ctx.fill();
      }
    } else {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffb4b4';
      ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('Tay không — tìm súng trong nhà / kho!', wx + 192, wy + 34);
    }

    // ---- nút cảm ứng ----
    drawDirPad(BTN_U, '▲');
    drawDirPad(BTN_L, '◀');
    drawDirPad(BTN_R, '▶');
    drawDirPad(BTN_D, '▼');
    roundBtn(BTN_FIRE, '🔥', 'BẮN', p.fireCd > 0, '#ffd166', 0.7);
    roundBtn(BTN_RELOAD, '↻', '', p.reloadT > 0, '#fbbf24', 0.6);
    roundBtn(BTN_SWAP, '⇄', '', false, '#7dd3fc', 0.6);
    roundBtn(BTN_HEAL, '✚', '', p.healT > 0, '#4ade80', 0.6);
    roundBtn(BTN_SPRINT, '💨', '', g.sprintToggle, '#7dd3fc', 0.55);

    // ---- gợi ý đầu trận ----
    if (s.t < 9 && s.phase === 'play') {
      ctx.globalAlpha = clamp(9 - s.t, 0, 1);
      const hint = 'WASD đi · Chuột ngắm, Space/Chuột bắn · Shift chạy nước rút · C cúi · R nạp · Q đổi súng · H hồi máu';
      ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(hint).width;
      plate(W / 2 - tw / 2 - 20, H - 134, tw + 40, 38, 12);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f1ff';
      ctx.fillText(hint, W / 2, H - 114);
      ctx.globalAlpha = 1;
    }

    // ---- băng rôn ----
    if (g.bannerT > 0) {
      const a = clamp(g.bannerT / 0.5, 0, 1);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = `900 38px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(4,6,16,.85)';
      ctx.strokeText(g.banner, W / 2, 190);
      ctx.fillStyle = g.banner.startsWith('⚠') ? '#ff9d9d' : '#ffe9b8';
      ctx.fillText(g.banner, W / 2, 190);
      ctx.globalAlpha = 1;
    }

    // ---- cảnh báo ngoài bo ----
    if (p.hp > 0 && Math.hypot(p.x - z.cx, p.y - z.cy) > z.r) {
      const pulse = 0.55 + 0.45 * Math.sin(_t * 10);
      ctx.globalAlpha = pulse;
      plate(W / 2 - 190, 100, 380, 46, 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff9d9d';
      ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`⚠ NGOÀI BO! CHẠY VÀO VÒNG AN TOÀN (−${z.dps} HP/s)`, W / 2, 123);
      ctx.globalAlpha = 1;
    }

    // ---- tâm ngắm & dấu trúng đạn ----
    if (p.hp > 0) {
      const px = touch || st.ptr.x < 0 ? W / 2 : st.ptr.x;
      const py = touch || st.ptr.x < 0 ? H / 2 : st.ptr.y;
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, TAU);
      ctx.moveTo(px - 15, py); ctx.lineTo(px - 6, py);
      ctx.moveTo(px + 6, py); ctx.lineTo(px + 15, py);
      ctx.moveTo(px, py - 15); ctx.lineTo(px, py - 6);
      ctx.moveTo(px, py + 6); ctx.lineTo(px, py + 15);
      ctx.stroke();
      if (g.hitMarkT > 0) {
        ctx.strokeStyle = `rgba(255,90,90,${clamp(g.hitMarkT / 0.16, 0, 1)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px - 12, py - 12); ctx.lineTo(px - 5, py - 5);
        ctx.moveTo(px + 12, py - 12); ctx.lineTo(px + 5, py - 5);
        ctx.moveTo(px - 12, py + 12); ctx.lineTo(px - 5, py + 5);
        ctx.moveTo(px + 12, py + 12); ctx.lineTo(px + 5, py + 5);
        ctx.stroke();
      }
    }

    // viền đỏ khi máu thấp / trúng đạn
    const hpK2 = p.hp / p.maxHp;
    if (s.phase === 'play' && (hpK2 < 0.32 || p.hurtT > 0)) {
      const a = Math.max(hpK2 < 0.32 ? (0.32 - hpK2) * 1.4 : 0, p.hurtT * 0.9);
      const gr = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 740);
      gr.addColorStop(0, 'rgba(255,40,60,0)');
      gr.addColorStop(1, `rgba(255,40,60,${clamp(a, 0, 0.5)})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function drawMinimap() {
    const s = g.s;
    const p = s.player;
    const z = s.zone;
    const size = 196, mx = W - size - 18, my = 16, k = size / MAP;
    plate(mx - 8, my - 8, size + 16, size + 16, 16);
    ctx.save();
    rr(ctx, mx, my, size, size, 10);
    ctx.clip();
    ctx.fillStyle = '#1c3a28';
    ctx.fillRect(mx, my, size, size);
    for (const tz of TERRAIN) {
      ctx.fillStyle = tz.kind === 'town' ? 'rgba(150,132,108,.8)' : tz.kind === 'armory' ? 'rgba(128,138,152,.8)' : 'rgba(108,108,118,.6)';
      ctx.fillRect(mx + tz.x * k, my + tz.y * k, Math.max(2, tz.w * k), Math.max(2, tz.h * k));
    }
    ctx.fillStyle = 'rgba(14,20,14,.55)';
    for (const o of s.obstacles) ctx.fillRect(mx + o.x * k, my + o.y * k, Math.max(1.4, o.w * k), Math.max(1.4, o.h * k));
    // vòng kế tiếp
    if (!z.done) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(mx + z.tx * k, my + z.ty * k, Math.max(1, z.tr * k), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // vùng ngoài bo + viền bo
    ctx.beginPath();
    ctx.rect(mx, my, size, size);
    ctx.arc(mx + z.cx * k, my + z.cy * k, Math.max(1, z.r * k), 0, TAU);
    ctx.fillStyle = 'rgba(60,110,255,.32)';
    ctx.fill('evenodd');
    ctx.strokeStyle = '#9cc8ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx + z.cx * k, my + z.cy * k, Math.max(1, z.r * k), 0, TAU);
    ctx.stroke();
    // ping tiếng súng: chỉ vẽ 10 ping mới nhất, vòng tròn bán kính theo tiếng súng
    for (let i = Math.max(0, s.pings.length - 10); i < s.pings.length; i++) {
      const pg = s.pings[i];
      const a = 1 - pg.t / pg.life;
      ctx.strokeStyle = `rgba(255,220,140,${a * 0.55})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(mx + pg.x * k, my + pg.y * k, 2 + Math.min(900, pg.r) * k * (0.2 + 0.55 * (pg.t / pg.life)), 0, TAU);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,220,140,${a})`;
      ctx.beginPath();
      ctx.arc(mx + pg.x * k, my + pg.y * k, 2.2, 0, TAU);
      ctx.fill();
    }
    // máy nhìn thấy
    for (const b of s.bots) {
      if (!visibleToPlayer(s, b)) continue;
      ctx.fillStyle = '#ff5566';
      ctx.beginPath();
      ctx.arc(mx + b.x * k, my + b.y * k, 2.6, 0, TAU);
      ctx.fill();
    }
    // người chơi
    ctx.save();
    ctx.translate(mx + p.x * k, my + p.y * k);
    ctx.rotate(p.aim);
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#0b1a3a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, 3.6);
    ctx.lineTo(-4, -3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(150,200,255,.4)';
    ctx.lineWidth = 1.5;
    rr(ctx, mx, my, size, size, 10);
    ctx.stroke();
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

  // ================= MENU / KẾT THÚC =================
  function drawMenu(t: number) {
    glass(ctx, 290, 30, 700, 660, 26, {
      top: 'rgba(60,50,30,.93)', fill: 'rgba(12,11,22,.94)', bottom: 'rgba(5,5,12,.97)',
      border: 'rgba(255,200,110,.6)', glow: 'rgba(255,150,60,.26)', sheen: t, shadow: 46,
    });
    glowText(ctx, '🎯 PUBG: CHIẾN TRƯỜNG SINH TỒN', W / 2, 92, { size: 33, color: '#fff4e0', glow: '#ff9d2e', blur: 24 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9b8';
    ctx.font = `600 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Battle royale 16 người · Bản đồ 2400m · 5 súng · 4 phụ kiện · Bo 5 pha', W / 2, 130);

    const cards: [string, string, string, string][] = [
      ['🗺️', 'Bản đồ 4 vùng', 'Khu Phố Cổ, Kho Vũ Khí, đường mòn và đồng cỏ rộng lớn', '#86efac'],
      ['🔫', 'Đạn đạo thật', 'Tốc độ, tầm xa, độ giật và độ toả riêng từng súng; súng săn 8 mảnh', '#ffd166'],
      ['🔭', '4 phụ kiện', 'Ống ngắm, giảm thanh, băng mở rộng, báng chống giật', '#c9a7ff'],
      ['🎧', 'AI nghe tiếng súng', 'Máy lần theo tiếng bắn, tìm chỗ nấp, hồi máu và chạy bo', '#ff9d9d'],
    ];
    cards.forEach(([icon, title, sub, col], i) => {
      const x = W / 2 - 304 + (i % 2) * 314;
      const y = 158 + Math.floor(i / 2) * 124;
      rr(ctx, x, y, 294, 110, 18);
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = col;
      ctx.font = `900 28px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(icon, x + 16, y + 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(title, x + 58, y + 33);
      ctx.fillStyle = '#c3d6ee';
      ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
      wrapText(ctx, sub, 262).slice(0, 2).forEach((ln, k) => ctx.fillText(ln, x + 16, y + 72 + k * 19));
    });

    // chú giải vùng địa hình + súng
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `700 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('🟫 Khu Phố Cổ  ·  ⬜ Kho Vũ Khí  ·  ⬛ Đường Mòn  ·  🟩 Đồng Cỏ', W / 2, 420);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Vô địch: ${g.wins} lần  ·  Hạng tốt nhất: ${g.best > 0 ? '#' + g.best + ' / 16' : '—'}`, W / 2, 456);
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 15px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('P92 → UMP45 → S686 → M416 → Kar98k', W / 2, 488);

    drawButton(ctx, startBtn, '▶  BẮT ĐẦU TRẬN', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 25 });
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 13.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('WASD đi · Chuột ngắm · Space/Chuột bắn · Shift chạy · C cúi · R nạp · Q đổi súng · H hồi máu', W / 2, 664);
    ctx.restore();
  }

  function drawEnd(t: number) {
    const s = g.s;
    const win = g.phase === 'win';
    const p = s.player;
    glass(ctx, W / 2 - 330, 110, 660, 494, 26, {
      top: win ? 'rgba(92,68,18,.93)' : 'rgba(70,28,40,.93)', fill: 'rgba(12,10,24,.94)', bottom: 'rgba(5,4,12,.97)',
      border: win ? 'rgba(255,214,110,.78)' : 'rgba(255,130,150,.6)',
      glow: win ? 'rgba(255,200,90,.42)' : 'rgba(255,90,120,.3)', sheen: t, shadow: 44,
    });
    glowText(ctx, win ? '🏆 CHIẾN THẮNG!  #1 / 16' : '💀 BẠN ĐÃ GỤC NGÃ', W / 2, 178, {
      size: win ? 46 : 44, color: win ? '#ffd166' : '#ffd0d8', glow: win ? '#ff9d2e' : '#ff5a7a', blur: 26,
    });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? '#ffe9b8' : '#e8d9f5';
    ctx.font = `800 21px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(win ? 'Bạn là người sống sót cuối cùng trên đảo!' : `Hạng #${s.placement} / ${s.aliveAtStart} — còn ${aliveBots(s)} đối thủ`, W / 2, 228);
    ctx.fillStyle = '#f2f8ff';
    ctx.font = `900 58px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`#${s.placement}`, W / 2, 300);
    if (g.newBest) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText('✨ THÀNH TÍCH TỐT NHẤT CỦA BẠN!', W / 2, 336);
    }
    const acc = p.shots > 0 ? Math.round((p.hits / p.shots) * 100) : 0;
    const mm = Math.floor(s.t / 60), ss = Math.floor(s.t % 60);
    ctx.fillStyle = '#c7d2f0';
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`💀 Hạ gục ${s.kills}   ·   🎯 Chính xác ${acc}%   ·   ⏱ ${mm}:${String(ss).padStart(2, '0')}`, W / 2, 380);
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Bắn ${p.shots} phát · Trúng ${p.hits} · Giáp cấp ${p.vest} · Vô địch ${g.wins} lần`, W / 2, 414);
    drawButton(ctx, againBtn, '↻  CHƠI LẠI', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#b45309', '#f59e0b'], size: 23 });
    drawButton(ctx, menuBtn, '☰  VỀ MENU', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#31407f', '#4a63e8'], size: 23 });
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 14.5px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('R / Space / Enter chơi lại · Esc về menu', W / 2, 620);
    ctx.restore();
  }

  return () => {
    stop();
    st.destroy();
  };
}
