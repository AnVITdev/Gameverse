// Đảo Sinh Tồn — 8 đấu thủ trên đảo, bắn tự ngắm vào đối thủ gần nhất, nhặt đồ, chạy vào vòng bo.
import {
  Stage, Sfx, makeStage, runLoop, addCorner, store, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, clamp, TAU,
} from '../../engine/core';
import {
  HALF, FIGHTER_R, WEAPONS, BOTS, ZONE_RADII, ZONE_SHRINK, ZONE_WAIT,
  SurvivalState, Fighter, Pickup, newGame, stepGame, aliveCount, zoneDamage, rankLabel, rankStars,
} from './logic';
import { glass, glowText, vignette } from '../../engine/fx';

const W = 1280, H = 720;

/** băm tất định theo ô để rải đá / bụi cỏ giống nhau mỗi lần */
function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('survival');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const parts = new Particles();

  type Phase = 'menu' | 'play' | 'pause' | 'over';
  const g = {
    phase: 'menu' as Phase,
    s: newGame(),
    cam: { x: 0, y: 0 },
    hurt: 0,
    shake: 0,
    toast: '',
    toastT: 0,
    toastColor: '#7dffb2',
    wins: store.get<number>('survival:wins', 0),
    bestRank: store.get<number>('survival:bestRank', 0),
    newBest: false,
    prevShoot: false,
    overT: 0,
    coarse: typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
  };

  const playBtn: Rect = { x: W / 2 - 165, y: 540, w: 330, h: 64 };
  const againBtn: Rect = { x: W / 2 - 250, y: 514, w: 230, h: 60 };
  const menuBtn: Rect = { x: W / 2 + 20, y: 514, w: 230, h: 60 };

  function toast(text: string, color: string) {
    g.toast = text;
    g.toastT = 2.2;
    g.toastColor = color;
  }

  function start() {
    g.s = newGame();
    g.cam.x = 0;
    g.cam.y = 0;
    g.hurt = 0;
    g.shake = 0;
    g.toast = '';
    g.toastT = 0;
    g.newBest = false;
    g.overT = 0;
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(392, 0.12, 'triangle', 0.14);
    sfx.tone(523, 0.12, 'triangle', 0.14, undefined, 0.1);
    toast('Vòng bo bắt đầu thu nhỏ sau 15 giây!', '#c9a7ff');
  }

  function finish(won: boolean) {
    g.phase = 'over';
    g.overT = 0;
    const s = g.s;
    g.newBest = g.bestRank === 0 || s.rank < g.bestRank;
    if (won) {
      g.wins++;
      store.set('survival:wins', g.wins);
    }
    if (g.newBest) {
      g.bestRank = s.rank;
      store.set('survival:bestRank', s.rank);
    }
    recordScore('survival', (won ? 1000 : Math.max(0, 9 - s.rank) * 100) + s.kills * 40);
    if (won) {
      [523, 659, 784, 1047, 1319].forEach((n, i) => sfx.tone(n, 0.2, 'triangle', 0.18, undefined, i * 0.11));
    } else {
      [392, 311, 233, 155].forEach((n, i) => sfx.tone(n, 0.22, 'triangle', 0.18, undefined, i * 0.12));
      sfx.noise(0.3, 0.22, 200, 0.7);
    }
  }

  const stop = runLoop((dt, t) => {
    // ---------- điều khiển + cập nhật ----------
    if (g.phase === 'play') {
      if (st.pressed.has('p')) {
        g.phase = 'pause';
        sfx.tone(300, 0.06, 'sine', 0.1);
      } else {
        const k = st.keys;
        let mx = 0, my = 0;
        if (k.has('a') || k.has('ArrowLeft')) mx -= 1;
        if (k.has('d') || k.has('ArrowRight')) mx += 1;
        if (k.has('w') || k.has('ArrowUp')) my -= 1;
        if (k.has('s') || k.has('ArrowDown')) my += 1;
        const shoot = k.has(' ') || st.ptr.down;
        const ev = stepGame(g.s, dt, { mx, my, shoot });
        const p = g.s.fighters[0];
        if (ev.playerShot) {
          sfx.tone(700, 0.05, 'square', 0.055, 260);
          const w = WEAPONS[p.weapon];
          parts.burst(p.x + Math.cos(p.angle) * 28, p.y + Math.sin(p.angle) * 28, 3, {
            colors: [w.color, '#fff'], speed: 150, size: 3, life: 0.16, angle: p.angle, spread: 0.5,
          });
        }
        if (ev.playerHit) sfx.tone(1150, 0.05, 'triangle', 0.09, 760);
        if (ev.playerHurt) {
          g.hurt = 0.26;
          g.shake = Math.max(g.shake, 0.16);
          sfx.noise(0.08, 0.16, 500, 0.8);
          sfx.tone(190, 0.09, 'square', 0.1, 120);
          parts.burst(p.x, p.y, 8, { colors: ['#ff6b6b', '#ffb3b3'], speed: 180, size: 3.6, life: 0.35 });
        }
        if (ev.playerKilled) {
          const kf = g.s.feed[0];
          toast(kf ? kf.text : 'Hạ gục!', '#7dffb2');
          sfx.tone(880, 0.08, 'triangle', 0.13, 1320);
          sfx.tone(1320, 0.1, 'triangle', 0.11, undefined, 0.08);
        }
        if (ev.picked === 'med') {
          toast('💚 Nhặt thuốc: hồi 35 máu', '#7dffb2');
          sfx.tone(660, 0.09, 'triangle', 0.13, 990);
        }
        if (ev.picked === 'gun') {
          const w = WEAPONS[p.weapon];
          toast(`🔫 Nâng cấp: ${w.name}`, '#ffe27a');
          sfx.tone(523, 0.09, 'triangle', 0.13, 784);
          sfx.tone(784, 0.11, 'triangle', 0.12, undefined, 0.09);
        }
        if (ev.phaseUp) {
          toast('🟣 Vòng bo thu nhỏ! Chạy vào trong', '#c9a7ff');
          sfx.tone(330, 0.3, 'sine', 0.12, 220);
        }
        if (ev.zoneHit && !ev.playerHurt) {
          g.hurt = Math.max(g.hurt, 0.1);
        }
        if (g.s.over) finish(g.s.won);
      }
    } else if (g.phase === 'pause') {
      if (st.pressed.has('p') || st.pressed.has(' ')) g.phase = 'play';
      if (st.pressed.has('Escape')) g.phase = 'menu';
    } else if (g.phase === 'menu') {
      if (st.pressed.has(' ') || st.pressed.has('Enter')) start();
    } else if (g.phase === 'over') {
      g.overT += dt;
      if (st.pressed.has('r') || st.pressed.has(' ') || st.pressed.has('Enter')) start();
      if (st.pressed.has('Escape')) g.phase = 'menu';
    }
    if (g.phase === 'play' && st.pressed.has('Escape')) g.phase = 'menu';

    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(playBtn, c.x, c.y)) start();
      } else if (g.phase === 'pause') {
        g.phase = 'play';
      } else if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) start();
        else if (inRect(menuBtn, c.x, c.y)) g.phase = 'menu';
      }
    }
    g.prevShoot = st.ptr.down;

    // camera bám người chơi
    const pl = g.s.fighters[0];
    const lerpK = 1 - Math.pow(0.001, dt);
    g.cam.x += (pl.x - g.cam.x) * lerpK;
    g.cam.y += (pl.y - g.cam.y) * lerpK;
    if (g.hurt > 0) g.hurt = Math.max(0, g.hurt - dt);
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.toastT > 0) g.toastT = Math.max(0, g.toastT - dt);
    parts.update(dt);

    // ---------- vẽ ----------
    ctx.save();
    if (g.shake > 0) {
      const kk = g.shake / 0.16;
      ctx.translate((Math.random() - 0.5) * 12 * kk, (Math.random() - 0.5) * 10 * kk);
    }
    drawWorld(t);
    ctx.restore();

    if (g.phase === 'play' || g.phase === 'pause') drawHud(t);
    if (g.phase === 'pause') drawPause(t);
    if (g.phase === 'menu') drawMenu(t);
    if (g.phase === 'over') drawOver(t);
    // viền đỏ khi trúng đòn
    if (g.hurt > 0) {
      const gr = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 720);
      const a = clamp(g.hurt / 0.26, 0, 1) * 0.5;
      gr.addColorStop(0, 'rgba(255,40,60,0)');
      gr.addColorStop(1, `rgba(255,40,60,${a})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    vignette(ctx, W, H, g.phase === 'menu' ? 0.4 : 0.36);
    st.endFrame();
  });

  const sx = (x: number) => x - g.cam.x + W / 2;
  const sy = (y: number) => y - g.cam.y + H / 2;

  function drawWorld(t: number) {
    const s = g.s;
    const cx = g.cam.x, cy = g.cam.y;
    // nền đảo
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0c2a3c');
    bg.addColorStop(0.5, '#103448');
    bg.addColorStop(1, '#081c2c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // lưới nền + hoa văn theo ô
    const cell = 160;
    const x0 = Math.floor((cx - W / 2) / cell) - 1;
    const x1 = Math.floor((cx + W / 2) / cell) + 1;
    const y0 = Math.floor((cy - H / 2) / cell) - 1;
    const y1 = Math.floor((cy + H / 2) / cell) + 1;
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const h = hash2(gx, gy);
        const px = sx(gx * cell), py = sy(gy * cell);
        if ((gx + gy) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,.025)';
          ctx.fillRect(px, py, cell, cell);
        }
        if (h < 0.32) {
          // bụi cây
          const bx = px + 30 + hash2(gx + 7, gy) * 100;
          const by = py + 30 + hash2(gx, gy + 5) * 100;
          ctx.fillStyle = 'rgba(64,150,120,.32)';
          for (const [dx2, dy2, r] of [[0, 0, 16], [14, -6, 13], [-12, 4, 12]]) {
            ctx.beginPath();
            ctx.arc(bx + dx2, by + dy2, r, 0, TAU);
            ctx.fill();
          }
        } else if (h < 0.5) {
          // hòn đá
          const bx = px + 24 + hash2(gx + 3, gy + 9) * 110;
          const by = py + 24 + hash2(gx + 11, gy) * 110;
          ctx.fillStyle = 'rgba(150,175,200,.2)';
          ctx.beginPath();
          ctx.ellipse(bx, by, 18, 11, h * 3, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = 'rgba(140,200,255,.06)';
    ctx.lineWidth = 1.5;
    for (let gx = x0; gx <= x1 + 1; gx++) {
      ctx.beginPath();
      ctx.moveTo(sx(gx * cell), 0);
      ctx.lineTo(sx(gx * cell), H);
      ctx.stroke();
    }
    for (let gy = y0; gy <= y1 + 1; gy++) {
      ctx.beginPath();
      ctx.moveTo(0, sy(gy * cell));
      ctx.lineTo(W, sy(gy * cell));
      ctx.stroke();
    }
    // rìa đảo
    ctx.strokeStyle = 'rgba(120,220,255,.35)';
    ctx.lineWidth = 6;
    ctx.setLineDash([26, 18]);
    ctx.strokeRect(sx(-HALF), sy(-HALF), HALF * 2, HALF * 2);
    ctx.setLineDash([]);

    // vùng ngoài vòng bo
    const z = s.zone;
    const zx = sx(0), zy = sy(0), zr = z.r;
    const outside = clamp(1 - z.r / (HALF * 1.2), 0, 1);
    ctx.fillStyle = `rgba(96,36,170,${0.34 + outside * 0.1})`;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(zx, zy, Math.max(1, zr), 0, TAU, true);
    ctx.fill('evenodd');
    // vùng bo gây sát thương: gạch chéo nhẹ
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(zx, zy, Math.max(1, zr), 0, TAU, true);
    ctx.clip('evenodd');
    ctx.strokeStyle = 'rgba(220,160,255,.1)';
    ctx.lineWidth = 2;
    for (let k = -H; k < W + H; k += 26) {
      const ox = ((t * 18) % 26);
      ctx.beginPath();
      ctx.moveTo(k + ox, 0);
      ctx.lineTo(k + ox - H, H);
      ctx.stroke();
    }
    ctx.restore();

    // vòng bo kế tiếp (nét mờ)
    if (!z.shrinking && !z.done) {
      const nextR = ZONE_RADII[Math.min(ZONE_RADII.length - 1, z.stage + 1)];
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.arc(zx, zy, Math.max(1, nextR), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // viền vòng bo hiện tại
    ctx.save();
    ctx.strokeStyle = z.shrinking ? 'rgba(255,120,220,.95)' : 'rgba(110,220,255,.9)';
    ctx.shadowColor = z.shrinking ? 'rgba(255,90,220,.9)' : 'rgba(80,200,255,.9)';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 5;
    ctx.setLineDash([20, 14]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath();
    ctx.arc(zx, zy, Math.max(1, zr), 0, TAU);
    ctx.stroke();
    ctx.restore();

    // đồ nhặt
    for (const p of s.pickups) drawPickup(p, t);
    // đạn
    ctx.save();
    ctx.lineCap = 'round';
    for (const b of s.bullets) {
      const bx = sx(b.x), by = sy(b.y);
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(bx - b.vx * 0.02, by - b.vy * 0.02);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    ctx.restore();
    // đấu thủ
    for (const f of s.fighters) {
      if (!f.alive) continue;
      drawFighter(f, t);
    }
    parts.draw(ctx, true);
  }

  function drawPickup(p: Pickup, t: number) {
    const x = sx(p.x), y = sy(p.y);
    if (x < -50 || x > W + 50 || y < -50 || y > H + 50) return;
    const bob = Math.sin(t * 4 + p.id) * 4;
    ctx.save();
    ctx.translate(x, y + bob);
    // vòng sáng
    ctx.strokeStyle = p.kind === 'med' ? 'rgba(80,240,150,.65)' : 'rgba(255,200,90,.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(t * 5 + p.id) * 3, 0, TAU);
    ctx.stroke();
    rr(ctx, -18, -18, 36, 36, 10);
    ctx.fillStyle = p.kind === 'med' ? '#1fa85e' : '#b26a1c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (p.kind === 'med') {
      ctx.fillStyle = '#fff';
      rr(ctx, -4, -11, 8, 22, 2);
      ctx.fill();
      rr(ctx, -11, -4, 22, 8, 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fff';
      ctx.font = `700 21px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔫', 0, 1);
    }
    ctx.restore();
  }

  function drawFighter(f: Fighter, t: number) {
    const x = sx(f.x), y = sy(f.y);
    if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
    const isP = f.id === 0;
    const flash = f.hitFlash > 0;
    ctx.save();
    ctx.translate(x, y);
    // bóng
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 22, 9, 0, 0, TAU);
    ctx.fill();
    // vòng chân người chơi
    if (isP) {
      ctx.strokeStyle = 'rgba(61,245,255,.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -t * 20;
      ctx.beginPath();
      ctx.arc(0, 0, FIGHTER_R + 10, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // súng
    ctx.save();
    ctx.rotate(f.angle);
    ctx.fillStyle = '#dbe7ff';
    rr(ctx, 8, -5, 34, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#8fa5cc';
    rr(ctx, 30, -4, 12, 8, 3);
    ctx.fill();
    ctx.restore();
    // thân
    const body = ctx.createRadialGradient(-6, -8, 3, 0, 0, FIGHTER_R + 2);
    body.addColorStop(0, flash ? '#ffffff' : '#ffffffcc');
    body.addColorStop(0.35, flash ? '#ffd0d0' : f.hue);
    body.addColorStop(1, f.hue);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, FIGHTER_R, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = isP ? '#0b3a52' : 'rgba(10,10,20,.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // mắt nhìn theo hướng ngắm
    const ex = Math.cos(f.angle) * 8, ey = Math.sin(f.angle) * 8;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex - 2, ey - 2, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#101018';
    ctx.beginPath();
    ctx.arc(ex + 1, ey - 1, 3, 0, TAU);
    ctx.fill();
    // thanh máu + tên (vẽ không xoay)
    const bw = 52, bh = 7, by = -FIGHTER_R - 18;
    rr(ctx, -bw / 2, by, bw, bh, 3.5);
    ctx.fillStyle = 'rgba(4,8,18,.82)';
    ctx.fill();
    const hpK = clamp(f.hp / f.maxHp, 0, 1);
    ctx.fillStyle = hpK > 0.55 ? '#5fe08a' : hpK > 0.28 ? '#ffd166' : '#ff6b6b';
    rr(ctx, -bw / 2 + 1.5, by + 1.5, Math.max(0, (bw - 3) * hpK), bh - 3, 2);
    ctx.fill();
    ctx.font = `800 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2,6,14,.85)';
    ctx.strokeText(isP ? 'BẠN' : f.name, 0, by - 8);
    ctx.fillStyle = isP ? '#aef7ff' : '#ffe2c9';
    ctx.fillText(isP ? 'BẠN' : f.name, 0, by - 8);
    ctx.restore();
  }

  // ---------- HUD ----------
  function plate(x: number, y: number, w: number, h: number, r = 14) {
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(6,12,26,.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,200,255,.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(t: number) {
    const s = g.s;
    const p = s.fighters[0];
    const alive = aliveCount(s);
    const z = s.zone;
    ctx.save();
    ctx.textBaseline = 'middle';

    // trên trái: số người còn sống
    plate(20, 16, 292, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 21px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`👥 Còn sống  ${alive}/${s.fighters.length}`, 40, 45);

    // trên giữa: vòng bo
    plate(W / 2 - 205, 16, 410, 56);
    const zTxt = z.done ? '🟣 Vòng bo cuối cùng' : z.shrinking ? `🟣 Vòng bo thu nhỏ: ${Math.ceil(z.shrink)}s` : `🟣 Vòng bo thu nhỏ sau ${Math.ceil(z.wait)}s`;
    ctx.textAlign = 'center';
    ctx.fillStyle = z.shrinking ? '#ffb3f0' : '#d9e8ff';
    ctx.font = `800 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(zTxt, W / 2, 38);
    // thanh tiến độ vòng
    const prog = z.done ? 1 : z.shrinking ? 1 - z.shrink / ZONE_SHRINK : 1 - z.wait / ZONE_WAIT;
    rr(ctx, W / 2 - 170, 55, 340, 7, 3.5);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill();
    ctx.fillStyle = z.shrinking ? '#ff7ae0' : '#7fd8ff';
    rr(ctx, W / 2 - 170, 55, Math.max(3, 340 * clamp(prog, 0, 1)), 7, 3.5);
    ctx.fill();

    // trên phải: hạ gục + giờ
    plate(W - 330, 16, 310, 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`💀 Hạ gục ${s.kills}   ⏱ ${fmtTime(s.time)}`, W - 40, 45);

    // dòng sự kiện
    ctx.textAlign = 'right';
    ctx.font = `800 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    s.feed.forEach((line, i) => {
      const a = clamp(line.t / 0.6, 0, 1);
      const y = 96 + i * 30;
      ctx.globalAlpha = a;
      const tw = ctx.measureText(line.text).width;
      rr(ctx, W - 30 - tw - 18, y - 15, tw + 24, 28, 10);
      ctx.fillStyle = 'rgba(6,12,26,.72)';
      ctx.fill();
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, W - 36, y);
    });
    ctx.globalAlpha = 1;

    // toast giữa trên
    if (g.toastT > 0) {
      const a = clamp(g.toastT / 0.4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(g.toast).width;
      plate(W / 2 - tw / 2 - 26, 92, tw + 52, 46, 16);
      ctx.textAlign = 'center';
      ctx.fillStyle = g.toastColor;
      ctx.fillText(g.toast, W / 2, 116);
      ctx.globalAlpha = 1;
    }

    // dưới trái: máu + súng
    plate(20, H - 108, 392, 88);
    const hpK = clamp(p.hp / p.maxHp, 0, 1);
    rr(ctx, 36, H - 80, 240, 26, 13);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
    ctx.fillStyle = hpK > 0.55 ? '#43e08a' : hpK > 0.28 ? '#ffd166' : '#ff5d6c';
    rr(ctx, 36, H - 80, Math.max(10, 240 * hpK), 26, 13);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4,8,18,.85)';
    ctx.font = `900 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    const hpTxt = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp} ❤`;
    ctx.strokeText(hpTxt, 156, H - 67);
    ctx.fillText(hpTxt, 156, H - 67);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🔫 ${WEAPONS[p.weapon].name}`, 36, H - 36);
    if (z.r * z.r < p.x * p.x + p.y * p.y) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffb3f0';
      ctx.font = `800 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(`⚠ Ngoài vòng bo: -${zoneDamage(z.stage).toFixed(1)} máu/giây`, 412, H - 36);
    }

    // gợi ý điều khiển lúc đầu: đặt phía trên bảng máu, không đè lên HUD nào
    if (s.time < 6) {
      const hint = g.coarse
        ? 'D-pad để chạy · nút ⏺ để bắn (tự ngắm mục tiêu gần nhất)'
        : 'WASD / mũi tên di chuyển · Space hoặc giữ chuột để bắn (tự ngắm mục tiêu gần nhất)';
      ctx.font = `700 18px 'Be Vietnam Pro', system-ui, sans-serif`;
      const tw = ctx.measureText(hint).width;
      plate(W / 2 - tw / 2 - 22, H - 166, tw + 44, 44, 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f1ff';
      ctx.fillText(hint, W / 2, H - 143);
    }

    drawMinimap(t);
    ctx.restore();
  }

  function drawMinimap(_t: number) {
    const s = g.s;
    const size = 164, mx = W - size - 24, my = H - size - 24;
    plate(mx, my, size, size, 16);
    const cx = mx + size / 2, cy = my + size / 2;
    const sc = (size / 2 - 10) / HALF;
    ctx.save();
    // đảo
    rr(ctx, cx - HALF * sc, cy - HALF * sc, HALF * 2 * sc, HALF * 2 * sc, 8);
    ctx.fillStyle = 'rgba(40,110,120,.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,200,255,.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // vòng bo
    ctx.strokeStyle = s.zone.shrinking ? '#ff7ae0' : '#6fd8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, s.zone.r * sc), 0, TAU);
    ctx.stroke();
    if (!s.zone.shrinking && !s.zone.done) {
      const nr = ZONE_RADII[Math.min(ZONE_RADII.length - 1, s.zone.stage + 1)];
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, nr * sc), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // chấm đấu thủ
    for (const f of s.fighters) {
      if (!f.alive) continue;
      const fx = cx + f.x * sc, fy = cy + f.y * sc;
      ctx.fillStyle = f.id === 0 ? '#3df5ff' : '#ff6b6b';
      ctx.beginPath();
      ctx.arc(fx, fy, f.id === 0 ? 4 : 3, 0, TAU);
      ctx.fill();
      if (f.id === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawMenu(t: number) {
    ctx.fillStyle = 'rgba(4,8,20,.58)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, 320, 70, 640, 580, 26, {
      top: 'rgba(24,72,96,.92)', fill: 'rgba(8,20,32,.93)', bottom: 'rgba(4,10,18,.97)',
      border: 'rgba(110,220,255,.6)', glow: 'rgba(60,180,255,.3)', sheen: t, shadow: 46,
    });
    glowText(ctx, '🏝️ ĐẢO SINH TỒN', W / 2, 150, { size: 50, color: '#eafcff', glow: '#3dd2ff', blur: 26 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe9ff';
    ctx.font = `600 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('8 đấu thủ · 1 người sống sót — bắn tự động vào mục tiêu gần nhất!', W / 2, 194);

    const cards: [string, string, string, string][] = [
      ['🎯', 'Tự ngắm', 'WASD / mũi tên chạy · Space bắn', '#8fe6ff'],
      ['🧰', 'Nhặt đồ', 'Thuốc hồi 35 máu · súng nâng cấp', '#7dffb2'],
      ['🟣', 'Vòng bo', 'Thu nhỏ dần, đứng ngoài mất máu', '#e2a8ff'],
      ['🤖', '7 đối thủ máy', 'Bắn nhau và bắn cả bạn', '#ffb199'],
    ];
    cards.forEach(([icon, title, sub, col], i) => {
      const x = W / 2 - 280 + (i % 2) * 290;
      const y = 226 + Math.floor(i / 2) * 126;
      rr(ctx, x, y, 270, 112, 18);
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = col;
      ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(icon, x + 18, y + 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(title, x + 64, y + 33);
      ctx.fillStyle = '#c3d6ee';
      ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
      ctx.fillText(sub, x + 18, y + 70);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`🏆 Vô địch: ${g.wins} lần${g.bestRank ? `   ·   Hạng tốt nhất: #${g.bestRank}` : ''}`, W / 2, 510);
    drawButton(ctx, playBtn, '▶  LÊN ĐẢO', { hover: inRect(playBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#27c7d8'], size: 25 });
    ctx.fillStyle = '#9fb6d6';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / Enter để bắt đầu · P tạm dừng · Esc về menu', W / 2, 628);
    ctx.restore();
  }

  function drawPause(t: number) {
    ctx.fillStyle = 'rgba(3,6,16,.64)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 270, H / 2 - 122, 540, 244, 24, {
      top: 'rgba(28,72,100,.92)', fill: 'rgba(8,16,28,.94)', bottom: 'rgba(4,8,16,.97)',
      border: 'rgba(150,220,255,.6)', glow: 'rgba(80,180,255,.3)', sheen: t, shadow: 40,
    });
    glowText(ctx, '⏸ TẠM DỪNG', W / 2, H / 2 - 34, { size: 44, color: '#f2f9ff', glow: '#5fc8ff', blur: 18 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d0e4f5';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Nhấn P hoặc Space để chơi tiếp · Esc về menu', W / 2, H / 2 + 24);
    ctx.fillStyle = '#9fb9d6';
    ctx.font = `600 17px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Đứng ngoài vòng tím sẽ mất máu rất nhanh — hãy bám vòng bo kế tiếp (vòng trắng nét đứt).', W / 2, H / 2 + 62);
    ctx.restore();
  }

  function drawOver(t: number) {
    const s = g.s;
    const won = s.won;
    ctx.fillStyle = 'rgba(4,6,16,.62)';
    ctx.fillRect(0, 0, W, H);
    glass(ctx, W / 2 - 320, 126, 640, 462, 26, {
      top: won ? 'rgba(92,68,18,.93)' : 'rgba(70,28,40,.93)', fill: 'rgba(12,10,24,.94)', bottom: 'rgba(5,4,12,.97)',
      border: won ? 'rgba(255,214,110,.78)' : 'rgba(255,130,150,.6)',
      glow: won ? 'rgba(255,200,90,.42)' : 'rgba(255,90,120,.3)', sheen: t, shadow: 44,
    });
    glowText(ctx, won ? '🏆 VÔ ĐỊCH ĐẢO!' : '💀 BẠN ĐÃ BỊ HẠ', W / 2, 194, {
      size: 48, color: won ? '#ffd166' : '#ffd0d8', glow: won ? '#ff9d2e' : '#ff5a7a', blur: 26,
    });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('★'.repeat(rankStars(s.rank)) + '☆'.repeat(3 - rankStars(s.rank)), W / 2, 244);
    ctx.fillStyle = '#f2f8ff';
    ctx.font = `900 56px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`#${s.rank} / 8`, W / 2, 312);
    ctx.fillStyle = won ? '#ffd166' : '#ffb199';
    ctx.font = `800 22px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(rankLabel(s.rank), W / 2, 350);
    ctx.fillStyle = '#c7d2f0';
    ctx.font = `600 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(`Hạ gục ${s.kills} · Sống ${fmtTime(s.time)} · Súng: ${WEAPONS[s.fighters[0].weapon].name}`, W / 2, 394);
    ctx.fillStyle = g.newBest ? '#7dffb2' : '#a9b6e8';
    ctx.font = `700 19px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText(g.newBest ? `🏅 Hạng tốt nhất mới: #${g.bestRank} · Vô địch ${g.wins} lần` : `🏆 Vô địch ${g.wins} lần · Hạng tốt nhất #${g.bestRank}`, W / 2, 432);
    drawButton(ctx, againBtn, '🔄  Chơi lại', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), color: ['#0f7a8a', '#27c7d8'], size: 21 });
    drawButton(ctx, menuBtn, '🏠  Menu', { hover: inRect(menuBtn, st.ptr.x, st.ptr.y), color: ['#3b3f8f', '#5a63e8'], size: 21 });
    ctx.fillStyle = '#aab2d8';
    ctx.font = `600 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Space / R — chơi lại · Esc về menu', W / 2, 566);
    ctx.restore();
  }

  return () => { stop(); st.destroy(); };
}
