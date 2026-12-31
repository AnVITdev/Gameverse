// Anime-style item painting set (cel-shading, borders, lighting) common to all games.
import { Ctx, TAU } from './core';

export type ItemKind =
  | 'coin' | 'gem' | 'medkit' | 'ammo' | 'vest' | 'helmet' | 'gun' | 'sword'
  | 'potion' | 'heart' | 'star' | 'key' | 'bomb' | 'shield' | 'chest' | 'crate'
  | 'food' | 'scroll' | 'orb' | 'trophy';

export const ITEM_KINDS: ItemKind[] = [
  'coin', 'gem', 'medkit', 'ammo', 'vest', 'helmet', 'gun', 'sword', 'potion', 'heart',
  'star', 'key', 'bomb', 'shield', 'chest', 'crate', 'food', 'scroll', 'orb', 'trophy',
];

export const ITEM_LABEL: Record<ItemKind, string> = {
  coin: 'Gold Coin', gem: 'Gem', medkit: 'Medkit', ammo: 'Bullet', vest: 'Armor',
  helmet: 'Helmet', gun: 'Gun', sword: 'Sword', potion: 'Potion', heart: 'Health',
  star: 'Sao', key: 'Key', bomb: 'Bom', shield: 'Shield', chest: 'Chest', crate: 'Wooden Crate',
  food: 'Rice Ball', scroll: 'Scroll', orb: 'Magic Orb', trophy: 'Trophy',
};

const OUT = 'rgba(16,12,30,0.9)';
const RARITY = ['#9fb3c8', '#5fe8ff', '#ffd166', '#ff7ad9'];

function shade(hex: string, f: number): string {
  const s = hex.replace('#', '');
  const v = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const n = parseInt(v, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const q = (val: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? val + (255 - val) * f : val * (1 + f))));
  return `rgb(${q(r)},${q(g)},${q(b)})`;
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ink(ctx: Ctx, w = 1.6) {
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w;
  ctx.stroke();
}

/** Anime-style glossy streaks of light. */ 
function gloss(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.75) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function sparkle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.2, y - r * 0.2, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.2, y + r * 0.2, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.2, y + r * 0.2, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.2, y - r * 0.2, x, y - r);
  ctx.fill();
  ctx.restore();
}

export interface ItemDrawOpts {
  t?: number;
  /** 0 = common, 1 = rare, 2 = epic, 3 = legendary. */ 
  rarity?: number;
  /** Main color for some items (guns, swords, gems). */ 
  color?: string;
  shadow?: boolean;
  glow?: boolean;
  label?: boolean;
}

/** Draw an anime item, centered on (x, y), about `size` tall. */ 
export function drawAnimeItem(ctx: Ctx, kind: ItemKind, x: number, y: number, size: number, opts: ItemDrawOpts = {}) {
  const s = size / 64;
  const t = opts.t ?? 0;
  const rarity = Math.max(0, Math.min(3, opts.rarity ?? 0));
  const tint = RARITY[rarity];
  const bob = Math.sin(t * 3 + x * 0.03) * 1.6;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (opts.glow ?? true) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, `${tint}2e`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
  }
  if (opts.shadow ?? true) {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(2, 27, 16, 5, 0, 0, TAU);
    ctx.fill();
  }

  const c = opts.color;
  switch (kind) {
    case 'coin': {
      const gold = c ?? '#ffcf4a';
      const g = ctx.createLinearGradient(-16, -16, 16, 16);
      g.addColorStop(0, shade(gold, 0.45));
      g.addColorStop(0.5, gold);
      g.addColorStop(1, shade(gold, -0.32));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, TAU);
      ctx.fill();
      ink(ctx, 1.8);
      ctx.strokeStyle = shade(gold, -0.45);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = shade(gold, -0.3);
      rr(ctx, -3, -8, 6, 16, 2);
      ctx.fill();
      gloss(ctx, -6, -7, 4.5, 2.6, 0.85);
      sparkle(ctx, 12, -12, 3.2);
      break;
    }
    case 'gem': {
      const base = c ?? tint;
      ctx.save();
      ctx.rotate(Math.sin(t * 1.4) * 0.06);
      const g = ctx.createLinearGradient(-14, -18, 14, 18);
      g.addColorStop(0, shade(base, 0.55));
      g.addColorStop(0.45, base);
      g.addColorStop(1, shade(base, -0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -19); ctx.lineTo(15, -5); ctx.lineTo(9, 17); ctx.lineTo(-9, 17); ctx.lineTo(-15, -5);
      ctx.closePath();
      ctx.fill();
      ink(ctx, 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, -19); ctx.lineTo(15, -5); ctx.lineTo(3, -2); ctx.lineTo(-6, -7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(3, -2); ctx.lineTo(9, 17);
      ctx.moveTo(-6, -7); ctx.lineTo(-9, 17);
      ctx.stroke();
      ctx.restore();
      sparkle(ctx, 13, -13, 3.5);
      break;
    }
    case 'medkit': {
      ctx.fillStyle = '#f4f7ff';
      rr(ctx, -18, -13, 36, 28, 5);
      ctx.fill(); ink(ctx);
      ctx.fillStyle = '#d7e1f5';
      rr(ctx, -18, 6, 36, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#e5453f';
      rr(ctx, -3, -9, 6, 20, 2); ctx.fill();
      rr(ctx, -12, 0, 24, 6, 2); ctx.fill();
      ctx.fillStyle = '#9aa6bd';
      rr(ctx, -6, -17, 12, 5, 2); ctx.fill(); ink(ctx, 1.2);
      gloss(ctx, -13, -9, 3, 5, 0.6);
      break;
    }
    case 'ammo': {
      for (let i = -1; i <= 1; i++) {
        const bx = i * 9;
        const g = ctx.createLinearGradient(bx - 4, 0, bx + 4, 0);
        g.addColorStop(0, '#ffe6a0');
        g.addColorStop(0.55, '#e0a733');
        g.addColorStop(1, '#8a5a12');
        ctx.fillStyle = g;
        rr(ctx, bx - 4, -10, 8, 22, 3);
        ctx.fill(); ink(ctx, 1.3);
        ctx.fillStyle = '#f0c070';
        ctx.beginPath();
        ctx.moveTo(bx - 4, -10);
        ctx.quadraticCurveTo(bx, -22, bx + 4, -10);
        ctx.closePath();
        ctx.fill(); ink(ctx, 1.3);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(bx - 2, -6, 1.6, 13);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      rr(ctx, -16, 10, 32, 4, 2); ctx.fill();
      break;
    }
    case 'vest': {
      const base = c ?? '#3f7bd9';
      const g = ctx.createLinearGradient(-16, 0, 16, 0);
      g.addColorStop(0, shade(base, 0.3));
      g.addColorStop(0.6, base);
      g.addColorStop(1, shade(base, -0.35));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-13, -16); ctx.lineTo(-3, -20); ctx.lineTo(3, -20); ctx.lineTo(13, -16);
      ctx.lineTo(16, -4); ctx.lineTo(11, 16); ctx.lineTo(0, 20); ctx.lineTo(-11, 16); ctx.lineTo(-16, -4);
      ctx.closePath();
      ctx.fill(); ink(ctx);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      rr(ctx, -7, -12, 14, 8, 3); ctx.fill();
      ctx.strokeStyle = shade(base, -0.5);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(11, 4); ctx.stroke();
      break;
    }
    case 'helmet': {
      const base = c ?? '#4f7fd6';
      const g = ctx.createLinearGradient(-16, -14, 16, 12);
      g.addColorStop(0, shade(base, 0.4));
      g.addColorStop(0.55, base);
      g.addColorStop(1, shade(base, -0.4));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 2, 17, Math.PI, TAU);
      ctx.lineTo(17, 10);
      ctx.quadraticCurveTo(0, 16, -17, 10);
      ctx.closePath();
      ctx.fill(); ink(ctx);
      ctx.fillStyle = 'rgba(150,230,255,0.6)';
      rr(ctx, -11, -2, 22, 7, 3); ctx.fill();
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(-6, -8, 4, 2.4, -0.6, 0, TAU);
      ctx.fill();
      break;
    }
    case 'gun': {
      const metal = c ?? '#9fb3c9';
      ctx.save();
      ctx.rotate(-0.12);
      const g = ctx.createLinearGradient(0, -12, 0, 14);
      g.addColorStop(0, shade(metal, 0.55));
      g.addColorStop(0.45, metal);
      g.addColorStop(1, shade(metal, -0.5));
      // gun body
      ctx.fillStyle = g;
      rr(ctx, -20, -7, 34, 11, 2.5);
      ctx.fill(); ink(ctx, 1.4);
      // barrel + silencer
      ctx.fillStyle = shade(metal, -0.15);
      rr(ctx, 12, -5, 14, 6, 2);
      ctx.fill(); ink(ctx, 1.2);
      // stock
      ctx.fillStyle = shade(metal, -0.3);
      ctx.beginPath();
      ctx.moveTo(-20, -7); ctx.lineTo(-28, -2); ctx.lineTo(-28, 8); ctx.lineTo(-20, 4);
      ctx.closePath(); ctx.fill(); ink(ctx, 1.2);
      // cross handle
      ctx.fillStyle = '#33384a';
      ctx.beginPath();
      ctx.moveTo(-8, 3); ctx.lineTo(-2, 3); ctx.lineTo(-5, 16); ctx.lineTo(-11, 16);
      ctx.closePath(); ctx.fill(); ink(ctx, 1.1);
      // magazine
      ctx.fillStyle = '#2b2f3d';
      rr(ctx, 1, 3, 7, 11, 2); ctx.fill(); ink(ctx, 1);
      // viewfinder
      ctx.fillStyle = shade(metal, -0.25);
      rr(ctx, -6, -13, 14, 5, 2); ctx.fill(); ink(ctx, 1);
      ctx.fillStyle = '#7fdcff';
      ctx.beginPath(); ctx.arc(8, -10.5, 2, 0, TAU); ctx.fill();
      // metallic luster
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-16, -5.6, 22, 1.6);
      ctx.restore();
      break;
    }
    case 'sword': {
      ctx.save();
      ctx.rotate(-0.5);
      const steel = '#e6f0ff';
      const g = ctx.createLinearGradient(-4, 0, 6, 0);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, steel);
      g.addColorStop(1, '#8fa6c9');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-4, 1); ctx.lineTo(3, -32); ctx.lineTo(7, -3); ctx.closePath();
      ctx.fill(); ink(ctx, 1.3);
      ctx.fillStyle = c ?? '#ffd166';
      rr(ctx, -9, 2, 18, 4, 2); ctx.fill(); ink(ctx, 1.1);
      ctx.fillStyle = '#5b3a22';
      rr(ctx, -3, 6, 6, 13, 2); ctx.fill(); ink(ctx, 1.1);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(-3, 8 + i * 4); ctx.lineTo(3, 7 + i * 4); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-1.6, -22, 1.2, 16);
      ctx.restore();
      break;
    }
    case 'potion': {
      ctx.fillStyle = 'rgba(200,232,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(-5, -18); ctx.lineTo(5, -18); ctx.lineTo(6, -8);
      ctx.quadraticCurveTo(16, 0, 14, 12);
      ctx.quadraticCurveTo(0, 24, -14, 12);
      ctx.quadraticCurveTo(-16, 0, -6, -8);
      ctx.closePath();
      ctx.fill();
      const liq = ctx.createLinearGradient(-12, 2, 12, 18);
      liq.addColorStop(0, c ?? '#ff8ad6');
      liq.addColorStop(1, shade(c ?? '#ff8ad6', -0.4));
      ctx.fillStyle = liq;
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.quadraticCurveTo(0, 0, 12, 4);
      ctx.quadraticCurveTo(14, 18, 0, 21);
      ctx.quadraticCurveTo(-14, 18, -12, 4);
      ctx.fill();
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5, -18); ctx.lineTo(5, -18); ctx.lineTo(6, -8);
      ctx.quadraticCurveTo(16, 0, 14, 12);
      ctx.quadraticCurveTo(0, 24, -14, 12);
      ctx.quadraticCurveTo(-16, 0, -6, -8);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#c99a63';
      rr(ctx, -6, -24, 12, 7, 2); ctx.fill(); ink(ctx, 1.1);
      gloss(ctx, -6, 8, 3, 5, 0.5);
      break;
    }
    case 'heart': {
      const g = ctx.createLinearGradient(-16, -14, 14, 18);
      g.addColorStop(0, '#ff9ab0');
      g.addColorStop(0.5, c ?? '#ff4d6d');
      g.addColorStop(1, '#a8183f');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.bezierCurveTo(-24, 2, -16, -18, 0, -8);
      ctx.bezierCurveTo(16, -18, 24, 2, 0, 18);
      ctx.fill(); ink(ctx, 1.5);
      gloss(ctx, -9, -6, 4, 2.6, 0.8);
      break;
    }
    case 'star': {
      ctx.save();
      ctx.rotate(Math.sin(t * 2) * 0.12);
      const g = ctx.createLinearGradient(0, -20, 0, 18);
      g.addColorStop(0, '#fff3a8');
      g.addColorStop(0.6, c ?? '#ffd447');
      g.addColorStop(1, '#c98a10');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 20 : 8.6;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill(); ink(ctx, 1.6);
      gloss(ctx, -4, -6, 4, 2.4, 0.8);
      ctx.restore();
      break;
    }
    case 'key': {
      const g = ctx.createLinearGradient(-14, -16, 14, 18);
      g.addColorStop(0, '#ffe9a8');
      g.addColorStop(0.5, c ?? '#e8b53c');
      g.addColorStop(1, '#8a6118');
      ctx.strokeStyle = g as any;
      ctx.fillStyle = g;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -12, 8, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = OUT; ctx.lineWidth = 7.4;
      ctx.beginPath(); ctx.arc(0, -12, 8, 0, TAU); ctx.stroke();
      ctx.strokeStyle = g as any; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -12, 8, 0, TAU); ctx.stroke();
      ctx.fillStyle = g;
      rr(ctx, -2.6, -6, 5.2, 24, 2); ctx.fill(); ink(ctx, 1.2);
      rr(ctx, 2, 10, 8, 4, 1.5); ctx.fill(); ink(ctx, 1);
      rr(ctx, 2, 16, 6, 4, 1.5); ctx.fill(); ink(ctx, 1);
      gloss(ctx, -6, -15, 3, 1.8, 0.8);
      break;
    }
    case 'bomb': {
      const g = ctx.createRadialGradient(-6, -8, 3, 0, 0, 20);
      g.addColorStop(0, '#6c7690');
      g.addColorStop(0.6, '#2e3444');
      g.addColorStop(1, '#12151f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 2, 17, 0, TAU); ctx.fill(); ink(ctx);
      ctx.strokeStyle = '#b98a4a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(6, -12); ctx.quadraticCurveTo(16, -22, 10, -26); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(10, -27, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,150,60,0.7)';
      ctx.beginPath(); ctx.arc(10, -27, 6, 0, TAU); ctx.fill();
      gloss(ctx, -7, -4, 4, 2.6, 0.5);
      break;
    }
    case 'shield': {
      const base = c ?? '#5b8de0';
      const g = ctx.createLinearGradient(-16, -18, 16, 18);
      g.addColorStop(0, shade(base, 0.45));
      g.addColorStop(0.5, base);
      g.addColorStop(1, shade(base, -0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(16, -13); ctx.lineTo(14, 6); ctx.lineTo(0, 21); ctx.lineTo(-14, 6); ctx.lineTo(-16, -13);
      ctx.closePath();
      ctx.fill(); ink(ctx);
      ctx.strokeStyle = '#e8f0ff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -15); ctx.lineTo(11, -10); ctx.lineTo(9, 6); ctx.lineTo(0, 16); ctx.lineTo(-9, 6); ctx.lineTo(-11, -10);
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
      break;
    }
    case 'chest': {
      ctx.fillStyle = '#6b4423';
      rr(ctx, -19, -4, 38, 23, 4); ctx.fill(); ink(ctx);
      const lid = ctx.createLinearGradient(0, -20, 0, -2);
      lid.addColorStop(0, '#a06a35');
      lid.addColorStop(1, '#7a4f26');
      ctx.fillStyle = lid;
      ctx.beginPath();
      ctx.moveTo(-19, -4);
      ctx.quadraticCurveTo(-19, -20, 0, -20);
      ctx.quadraticCurveTo(19, -20, 19, -4);
      ctx.closePath();
      ctx.fill(); ink(ctx);
      ctx.fillStyle = '#e0b451';
      ctx.fillRect(-19, -6, 38, 4);
      ctx.fillRect(-15, -20, 4, 39);
      ctx.fillRect(11, -20, 4, 39);
      ctx.fillStyle = '#ffd166';
      rr(ctx, -5, -8, 10, 12, 2); ctx.fill(); ink(ctx, 1.1);
      ctx.fillStyle = '#5a3a12';
      ctx.beginPath(); ctx.arc(0, -2, 1.8, 0, TAU); ctx.fill();
      gloss(ctx, -12, -15, 4, 2, 0.35);
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#a97844';
      rr(ctx, -18, -14, 36, 34, 3); ctx.fill(); ink(ctx);
      const g = ctx.createLinearGradient(0, -14, 0, 20);
      g.addColorStop(0, 'rgba(255,255,255,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = g;
      rr(ctx, -18, -14, 36, 34, 3); ctx.fill();
      ctx.strokeStyle = '#70492a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, -4); ctx.lineTo(18, -4);
      ctx.moveTo(-18, 10); ctx.lineTo(18, 10);
      ctx.moveTo(-7, -14); ctx.lineTo(-7, 20);
      ctx.moveTo(7, -14); ctx.lineTo(7, 20);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-17, -13); ctx.lineTo(17, -13); ctx.stroke();
      break;
    }
    case 'food': {
      ctx.fillStyle = '#f6f7fb';
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.quadraticCurveTo(22, -4, 18, 12);
      ctx.quadraticCurveTo(18, 20, 0, 20);
      ctx.quadraticCurveTo(-18, 20, -18, 12);
      ctx.quadraticCurveTo(-22, -4, 0, -21);
      ctx.fill(); ink(ctx);
      ctx.fillStyle = 'rgba(220,228,244,0.7)';
      ctx.beginPath();
      ctx.ellipse(6, 8, 9, 5, -0.15, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1e2a24';
      rr(ctx, -8, 4, 16, 14, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.ellipse(-5, -8, 3.6, 2.2, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.beginPath(); ctx.ellipse(5, 10, 6, 3, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'scroll': {
      ctx.fillStyle = '#f2e2bc';
      rr(ctx, -16, -14, 32, 28, 3); ctx.fill(); ink(ctx);
      ctx.fillStyle = '#d9c191';
      rr(ctx, -16, -16, 32, 5, 2.5); ctx.fill(); ink(ctx, 1.2);
      rr(ctx, -16, 11, 32, 5, 2.5); ctx.fill(); ink(ctx, 1.2);
      ctx.strokeStyle = 'rgba(90,60,30,0.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-9, -7 + i * 5); ctx.lineTo(9, -7 + i * 5); ctx.stroke();
      }
      ctx.fillStyle = '#c9345a';
      ctx.fillRect(-2, -17, 4, 34);
      break;
    }
    case 'orb': {
      const base = c ?? '#8a6bff';
      const g = ctx.createRadialGradient(-7, -8, 2, 0, 0, 19);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, shade(base, 0.5));
      g.addColorStop(0.75, base);
      g.addColorStop(1, shade(base, -0.5));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill(); ink(ctx, 1.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const a = t * 1.6 + i * 2.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 5, a, 0, Math.PI * 1.6);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'trophy': {
      const g = ctx.createLinearGradient(-14, -18, 14, 18);
      g.addColorStop(0, '#fff0ae');
      g.addColorStop(0.45, '#f3c13d');
      g.addColorStop(1, '#9a6a12');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-13, -18);
      ctx.lineTo(13, -18);
      ctx.quadraticCurveTo(13, 2, 0, 8);
      ctx.quadraticCurveTo(-13, 2, -13, -18);
      ctx.fill(); ink(ctx);
      ctx.strokeStyle = g as any;
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 14, -8, 6, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5);
        ctx.stroke();
      }
      ctx.strokeStyle = OUT; ctx.lineWidth = 1;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 14, -8, 6, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5);
        ctx.stroke();
      }
      ctx.fillStyle = g;
      rr(ctx, -3, 7, 6, 9, 1); ctx.fill(); ink(ctx, 1);
      rr(ctx, -10, 16, 20, 5, 2); ctx.fill(); ink(ctx, 1);
      gloss(ctx, -6, -12, 3.4, 2, 0.85);
      break;
    }
  }
  ctx.restore();
}
