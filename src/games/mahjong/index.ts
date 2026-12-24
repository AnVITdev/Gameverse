// Mạt Chược — xếp gạch solitaire: ghép cặp gạch tự do, giải hết bàn cờ.
import {
  Ctx, Stage, Sfx, makeStage, runLoop, addCorner, store, clamp, lerp, TAU, rr, drawButton, inRect, Rect, Particles,
  markPlayed, recordScore, rand, fmt,
} from '../../engine/core';
import { newMahjong, step, removePair, isFree, hasMoves, MahjongState, Tile } from './logic';
import { drawScene, glass, glowText, grain, motes, sceneImg, sheen, vignette } from '../../engine/fx';
import { postFX } from '../../engine/gl';
import { drawAnimeChar, ANIME_PRESETS } from '../../engine/animeChar';
import { Camera25D, drawExtrudedBox } from '../../engine/cam25d';

const W = 1280, H = 720;
import { BG } from './bg';
const BG_IMG = sceneImg(BG);
function tilePos(t: Tile) { return { x: 80 + t.x * 46 + t.z * 6, y: 100 + t.y * 34 - t.z * 8 }; }

export function mount(host: HTMLElement, standalone = false) {
  markPlayed('mahjong');
  const st: Stage = makeStage(host, W, H);
  const ctx = st.ctx;
  const sfx = new Sfx();
  addCorner(sfx, st, standalone);
  const fx = postFX(st, { bloom: 0.5, thr: 0.6, chroma: 0.3, scan: 0.05, grain: 0.04, vig: 0.18, sat: 1.1, con: 1.05 });
  const parts = new Particles();
  const cam = new Camera25D(W, H);

  type Phase = 'menu' | 'play' | 'over';
  const g = { phase: 'menu' as Phase, state: null as MahjongState | null, best: store.get<number>('mahjong:best', 0), shake: 0 };

  const startBtn: Rect = { x: W / 2 - 170, y: 500, w: 340, h: 64 };
  const againBtn: Rect = { x: W / 2 - 170, y: 478, w: 340, h: 60 };

  function tileAt(px: number, py: number): Tile | null {
    if (!g.state) return null;
    // iterate topmost first
    const order = [...g.state.tiles].filter((t) => !t.removed).sort((a, b) => b.z - a.z || b.y - a.y || b.x - a.x);
    for (const t of order) {
      const p = tilePos(t);
      if (px >= p.x && px <= p.x + 44 && py >= p.y - 28 && py <= p.y + 6) return t;
    }
    return null;
  }

  function newGame() {
    g.state = newMahjong();
    g.phase = 'play';
    sfx.unlock();
    sfx.tone(520, 0.09, 'triangle', 0.16);
  }

  const stop = runLoop((dt, t) => {
    cam.update(dt);
    if (g.phase === 'play' && g.state) {
      step(g.state, dt);
      if (g.state.phase === 'win' || g.state.phase === 'lose') {
        g.phase = 'over';
        if (g.state.phase === 'win' && g.state.score > g.best) {
          g.best = g.state.score; store.set('mahjong:best', g.best);
        }
        recordScore('mahjong', g.state.score);
      }
    }
    // clicks
    for (const c of st.clicks) {
      if (g.phase === 'menu') {
        if (inRect(startBtn, c.x, c.y)) newGame();
        continue;
      }
      if (g.phase === 'over') {
        if (inRect(againBtn, c.x, c.y)) newGame();
        continue;
      }
      const tile = tileAt(c.x, c.y);
      if (!tile || !g.state) continue;
      if (!isFree(g.state, tile)) { sfx.tone(200, 0.06, 'square', 0.08); continue; }
      if (g.state.selected === null) {
        g.state.selected = tile.id;
        sfx.tone(440, 0.05, 'triangle', 0.08);
      } else if (g.state.selected === tile.id) {
        g.state.selected = null;
      } else {
        const ok = removePair(g.state, g.state.selected, tile.id);
        if (ok) {
          cam.shake(0.35);
          parts.burst(tilePos(tile).x + 22, tilePos(tile).y - 10, 18, { colors: ['#ffd166', '#fff', '#ff9f43'], speed: 180, size: 4, life: 0.5 });
          sfx.tone(660, 0.08, 'triangle', 0.16);
        } else {
          g.state.selected = tile.id;
          sfx.tone(300, 0.06, 'square', 0.08);
        }
      }
    }

    ctx.save();
    ctx.translate(cam.shakeX, cam.shakeY);
    drawScene(ctx, BG_IMG, W, H, t, { dim: g.phase === 'menu' ? 0.3 : 0.62 });
    motes(ctx, W, H, t, { colors: ['#ffd166', '#ff9f43', '#fff0c0'], n: 40, seed: 9, rise: 14 });
    if (g.phase === 'menu') {
      drawMenu(ctx, t, g.best, startBtn, st);
    } else if (g.state) {
      drawBoard(ctx, t, g.state, parts);
      drawHud(ctx, t, g.state, g.best);
      if (g.phase === 'over') drawOver(ctx, t, g.state, againBtn, st);
    }
    vignette(ctx, W, H, 0.5);
    grain(ctx, W, H, t, 0.5);
    ctx.restore();
    fx.render(t, { bloom: 0.5, chroma: 0.25, heat: 0.2 });
    st.endFrame();
  });

  return () => { stop(); fx.dispose(); st.destroy(); };
}

function drawMenu(ctx: Ctx, t: number, best: number, startBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.4)';
  ctx.fillRect(0, 0, W, H);
  const pw = 720, ph = 520, x = (W - pw) / 2, y = (H - ph) / 2;
  glass(ctx, x, y, pw, ph, 28, { top: 'rgba(86,60,24,.88)', fill: 'rgba(20,14,8,.84)', bottom: 'rgba(8,6,4,.94)', border: 'rgba(255,200,100,.5)', glow: 'rgba(255,180,80,.28)', sheen: t, shadow: 40 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(0, y + 48, 0, y + 104);
  tg.addColorStop(0, '#fff8ec'); tg.addColorStop(0.5, '#ffd08a'); tg.addColorStop(1, '#ff8a2a');
  ctx.save(); ctx.shadowColor = 'rgba(255,160,60,.9)'; ctx.shadowBlur = 30;
  ctx.fillStyle = tg; ctx.font = `900 60px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('🀄 MẠT CHƯỢC', W / 2, y + 100); ctx.restore();
  ctx.fillStyle = '#ffb347'; ctx.font = `800 20px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('MAHJONG SOLITAIRE', W / 2, y + 136);
  ctx.fillStyle = '#c9d2ff'; ctx.font = `500 16.5px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText('Ghép cặp gạch tự do để giải hết bàn cờ trước khi hết giờ.', W / 2, y + 186);
  ctx.fillText('Nhận combo khi ghép nhanh liên tiếp. Gạch bị chặn phía trên không chọn được.', W / 2, y + 214);
  drawButton(ctx, startBtn, '▶  Vào bàn', { hover: inRect(startBtn, st.ptr.x, st.ptr.y), color: ['#c2401e', '#ff7a3d'], size: 23 });
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.font = `500 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Kỷ lục của bạn: ${fmt(best)} điểm`, W / 2, y + ph - 28);
  const mascot = ANIME_PRESETS.find((p) => p.id === 'arcade-monster')!;
  drawAnimeChar(ctx, mascot, W / 2 + 260, y + ph - 70, 90, { pose: 'idle', facing: 'left', t, cache: false });
  ctx.restore();
}

function drawBoard(ctx: Ctx, t: number, s: MahjongState, parts: Particles) {
  // sort by z then y then x for Y-sort
  const order = [...s.tiles].filter((x) => !x.removed).sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
  for (const tile of order) {
    const p = tilePos(tile);
    const free = isFree(s, tile);
    const sel = s.selected === tile.id;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(p.x + 22, p.y + 4, 20, 7, 0, 0, TAU); ctx.fill();
    // tile body via extruded box
    const palette = sel ? ['#ffe0a0', '#d9a040', '#a06a1a'] : free ? ['#f0e6d0', '#c9b890', '#8a7a55'] : ['#b0a890', '#8a8070', '#5a5448'];
    drawExtrudedBox(ctx, p.x, p.y, 44, 10, 28, palette);
    // fallback if not available: draw rect
    // symbol
    ctx.fillStyle = sel ? '#7a3a00' : '#2a2010';
    ctx.font = `900 20px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(symbolFor(tile.type), p.x + 22, p.y - 12);
    if (!free) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(p.x, p.y - 28, 44, 34); }
    ctx.restore();
  }
  parts.draw(ctx);
}

function symbolFor(type: number): string {
  const syms = ['🀄',' persevering'.trim(), '東','南','西','北','白','發','中','-season','🌸','🍁','❄','🍂'];
  // fallback simple numbers
  return String((type % 9) + 1);
}

function drawHud(ctx: Ctx, t: number, s: MahjongState, best: number) {
  glass(ctx, 24, 16, 360, 72, 16, { sheen: t * 0.4 });
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166'; ctx.font = `900 22px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`ĐIỂM: ${fmt(s.score)}`, 44, 46);
  ctx.fillStyle = '#aeb8e8'; ctx.font = `600 14px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`Còn: ${s.tiles.filter((x) => !x.removed).length} gạch  ·  Combo ×${s.combo}  ·  Kỷ lục: ${fmt(best)}`, 44, 70);
  // timer
  glass(ctx, W - 220, 16, 196, 72, 16, { sheen: t * 0.4 });
  ctx.fillStyle = '#ff8fa3'; ctx.font = `900 30px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`⏱ ${Math.ceil(s.time)}s`, W - 200, 62);
  if (!hasMoves(s) && s.phase === 'play') {
    ctx.fillStyle = '#ffd166'; ctx.font = `700 16px 'Be Vietnam Pro', system-ui, sans-serif`;
    ctx.fillText('Hết nước đi — ván mới!', W / 2 - 90, H - 20);
  }
}

function drawOver(ctx: Ctx, t: number, s: MahjongState, againBtn: Rect, st: Stage) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,.6)'; ctx.fillRect(0, 0, W, H);
  const pw = 620, ph = 380, x = (W - pw) / 2, y = (H - ph) / 2;
  glass(ctx, x, y, pw, ph, 26, { top: s.phase === 'win' ? 'rgba(84,62,24,.92)' : 'rgba(64,34,44,.92)', fill: 'rgba(16,12,20,.9)', bottom: 'rgba(6,6,10,.95)', border: s.phase === 'win' ? 'rgba(255,210,100,.75)' : 'rgba(255,150,100,.45)', glow: s.phase === 'win' ? 'rgba(255,200,90,.4)' : 'rgba(255,120,60,.2)', shadow: 36 });
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  glowText(ctx, s.phase === 'win' ? '🏆 GIẢI XONG!' : 'HẾT GIỜ!', W / 2, y + 84, { size: 44, color: s.phase === 'win' ? '#ffd166' : '#fff', glow: s.phase === 'win' ? '#ffb020' : '#ff7a3d', blur: 24 });
  ctx.fillStyle = '#9aa6dd'; ctx.font = `500 17px 'Be Vietnam Pro', system-ui, sans-serif`;
  ctx.fillText(`${fmt(s.score)} điểm  ·  Còn ${s.tiles.filter((x) => !x.removed).length} gạch`, W / 2, y + 126);
  drawButton(ctx, againBtn, '🔄  Ván mới', { hover: inRect(againBtn, st.ptr.x, st.ptr.y), size: 20 });
  ctx.restore();
}
