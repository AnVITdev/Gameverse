// Generates stylized 960x519 JPEG covers for the P6 games into public/covers.
// Usage: node scripts/make-covers.mjs [id ...]
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const W = 960, H = 519;

const NUM_COLORS = { 1: '#6fd3ff', 2: '#7dffb2', 3: '#ffd166', 4: '#ff9f6b', 5: '#ff6b8a' };

function msTile(v) {
  if (v === 'M') return `<div style="width:78px;height:78px;border-radius:14px;background:linear-gradient(145deg,#ff6b6b,#b3202f);display:grid;place-items:center;font-size:40px;box-shadow:0 8px 18px rgba(0,0,0,.45), inset 0 2px 0 rgba(255,255,255,.35);">💣</div>`;
  if (v === 'F') return `<div style="width:78px;height:78px;border-radius:14px;background:linear-gradient(145deg,#3a4a9c,#1c2458);display:grid;place-items:center;font-size:36px;box-shadow:0 8px 18px rgba(0,0,0,.45), inset 0 2px 0 rgba(255,255,255,.25);">🚩</div>`;
  if (v === 0) return `<div style="width:78px;height:78px;border-radius:14px;background:linear-gradient(145deg,#152048,#0d1534);box-shadow:inset 0 2px 8px rgba(0,0,0,.5);"></div>`;
  const col = NUM_COLORS[v] || '#fff';
  return `<div style="width:78px;height:78px;border-radius:14px;background:linear-gradient(145deg,#22316e,#151f4b);display:grid;place-items:center;font-weight:900;font-size:38px;color:${col};text-shadow:0 0 12px ${col};box-shadow:0 8px 18px rgba(0,0,0,.45), inset 0 2px 0 rgba(255,255,255,.12);">${v}</div>`;
}

const msRows = [
  ['F', 1, 0, 1, 'F'],
  [1, 1, 0, 2, 2],
  [0, 0, 1, 'M', 1],
  [0, 0, 1, 1, 1],
  [1, 1, 1, 0, 0],
];

const covers = {
  minesweeper: `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 28% 18%,#1d2f6b,#070b1c 72%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
    <div style="position:absolute;inset:0;background:repeating-linear-gradient(45deg,rgba(100,150,255,.06) 0 2px,transparent 2px 20px);"></div>
    <div style="position:absolute;left:70px;top:60px;display:grid;grid-template-columns:repeat(5,78px);gap:10px;transform:perspective(900px) rotateY(-14deg) rotateX(8deg);">
      ${msRows.flat().map(msTile).join('')}
    </div>
    <div style="position:absolute;right:70px;top:60px;font-size:210px;line-height:1;filter:drop-shadow(0 0 40px rgba(255,70,90,.85));transform:rotate(12deg);">💣</div>
    <div style="position:absolute;right:120px;bottom:50px;font-size:96px;filter:drop-shadow(0 0 26px rgba(255,80,110,.8));transform:rotate(-10deg);">🚩</div>
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 45%,rgba(3,5,14,.7) 100%);"></div>
  </body>`,

  '2048': (() => {
    const tiles = [
      ['2', '#efe6d8', '#776e65'], ['4', '#f3dcb5', '#776e65'], ['8', '#f6ad63', '#fff'], ['16', '#f5955b', '#fff'],
      ['32', '#f67c5f', '#fff'], ['128', '#f2c14e', '#fff'], ['256', '#f0b02c', '#fff'], ['512', '#ecc22d', '#fff'],
      ['', ''], ['1024', '#edc22e', '#fff'], ['2048', '#f5b800', '#fff'], ['32', '#f67c5f', '#fff'],
    ];
    const grid = tiles.map(([v, bg, fg]) => v
      ? `<div style="width:96px;height:96px;border-radius:18px;background:linear-gradient(145deg,${bg},${bg}cc);display:grid;place-items:center;font-weight:900;font-size:${v.length > 2 ? 28 : 38}px;color:${fg};box-shadow:0 10px 22px rgba(0,0,0,.45), inset 0 3px 0 rgba(255,255,255,.4);">${v}</div>`
      : `<div style="width:96px;height:96px;border-radius:18px;background:rgba(255,255,255,.07);box-shadow:inset 0 2px 10px rgba(0,0,0,.35);"></div>`).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 70% 20%,#3b1e68,#150c2e 70%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(255,190,80,.18),transparent 60%);"></div>
      <div style="position:absolute;left:60px;top:46px;padding:16px;border-radius:28px;background:rgba(255,255,255,.06);display:grid;grid-template-columns:repeat(4,96px);gap:12px;transform:perspective(1000px) rotateY(14deg) rotateX(6deg);box-shadow:0 30px 70px rgba(0,0,0,.55);">${grid}</div>
      <div style="position:absolute;right:60px;top:120px;font-size:150px;font-weight:900;color:#ffd166;text-shadow:0 0 40px rgba(255,190,60,.9),0 8px 0 rgba(160,90,10,.6);transform:rotate(8deg);letter-spacing:-4px;">2048</div>
      <div style="position:absolute;right:110px;top:300px;font-size:72px;filter:drop-shadow(0 0 24px rgba(255,200,90,.8));transform:rotate(-8deg);">✨</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 45%,rgba(6,4,16,.7) 100%);"></div>
    </body>`;
  })(),

  caro: (() => {
    const stones = [[3, 3, 1], [4, 4, 2], [3, 4, 1], [5, 5, 1], [4, 5, 2], [6, 6, 1], [5, 4, 2], [6, 5, 2], [6, 4, 2]];
    const board = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      const st = stones.find(([sr, sc]) => sr === r && sc === c);
      board.push(`<div style="width:52px;height:52px;display:grid;place-items:center;position:relative;">${st ? `<div style="width:40px;height:40px;border-radius:50%;background:${st[2] === 1 ? 'radial-gradient(circle at 34% 30%,#6b6b76,#111 65%)' : 'radial-gradient(circle at 34% 30%,#ffffff,#c9ccd8 70%)'};box-shadow:0 5px 10px rgba(0,0,0,.5);"></div>` : ''}</div>`);
    }
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 25% 20%,#4a2f18,#1c1008 75%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:120px;top:20px;width:468px;height:468px;padding:14px;border-radius:10px;background:linear-gradient(135deg,#e0a557,#b8742f 45%,#8f5620);box-shadow:0 30px 70px rgba(0,0,0,.65), inset 0 2px 0 rgba(255,255,255,.35);transform:perspective(1100px) rotateY(-10deg);">
        <div style="width:100%;height:100%;display:grid;grid-template-columns:repeat(9,52px);background:
          repeating-linear-gradient(to right, rgba(60,30,10,.55) 0 2px, transparent 2px 52px),
          repeating-linear-gradient(to bottom, rgba(60,30,10,.55) 0 2px, transparent 2px 52px);">${board.join('')}</div>
        <div style="position:absolute;left:166px;top:177px;width:300px;height:14px;border-radius:8px;background:linear-gradient(90deg,rgba(255,225,120,0),#ffe07a,rgba(255,225,120,0));box-shadow:0 0 26px #ffcf4d;transform:rotate(45deg);"></div>
      </div>
      <div style="position:absolute;right:80px;top:110px;font-size:120px;filter:drop-shadow(0 0 30px rgba(255,210,100,.6));">⭕</div>
      <div style="position:absolute;right:150px;top:260px;font-size:86px;filter:drop-shadow(0 0 30px rgba(255,210,100,.7));">✖️</div>
      <div style="position:absolute;right:60px;bottom:40px;font-size:70px;filter:drop-shadow(0 8px 16px rgba(0,0,0,.5));">🏆</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 48%,rgba(8,4,2,.72) 100%);"></div>
    </body>`;
  })(),

  brick: (() => {
    const cols = ['#ff4d8d', '#ffb347', '#3df5ff', '#9d6bff', '#7dffb2'];
    let rowsHtml = '';
    for (let r = 0; r < 5; r++) {
      let row = '';
      for (let c = 0; c < 9; c++) {
        const col = cols[(r + c) % cols.length];
        const alive = !(r >= 3 && c >= 2 && c <= 4);
        row += alive
          ? `<div style="height:34px;border-radius:8px;background:linear-gradient(180deg,${col},${col}88);box-shadow:0 0 18px ${col}99, inset 0 2px 0 rgba(255,255,255,.5);"></div>`
          : `<div style="height:34px;border-radius:8px;background:rgba(255,255,255,.05);"></div>`;
      }
      rowsHtml += `<div style="display:grid;grid-template-columns:repeat(9,1fr);gap:10px;margin-bottom:12px;">${row}</div>`;
    }
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 30%,#131a4a,#05060f 75%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:110px;top:50px;width:740px;">${rowsHtml}</div>
      <div style="position:absolute;left:455px;top:285px;width:64px;height:64px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#7de8ff 45%,#1f7dff);box-shadow:0 0 40px #4dd6ff,0 0 90px rgba(77,214,255,.6);"></div>
      <div style="position:absolute;left:300px;top:452px;width:340px;height:26px;border-radius:14px;background:linear-gradient(180deg,#9df3ff,#3a8dff 60%,#1d47b8);box-shadow:0 0 28px rgba(77,214,255,.8), inset 0 3px 0 rgba(255,255,255,.6);"></div>
      <div style="position:absolute;left:420px;top:330px;font-size:40px;filter:drop-shadow(0 0 16px #ffd166);">✦</div>
      <div style="position:absolute;right:120px;top:150px;font-size:60px;filter:drop-shadow(0 0 16px #ffd166);">✦</div>
      <div style="position:absolute;left:150px;top:240px;font-size:34px;filter:drop-shadow(0 0 14px #ff8fa3);">✦</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 48%,rgba(3,4,12,.7) 100%);"></div>
    </body>`;
  })(),

  flappy: `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(180deg,#5ec8ff 0%,#a8e6ff 55%,#d9f5ff 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
    <div style="position:absolute;left:90px;top:60px;width:150px;height:44px;border-radius:40px;background:rgba(255,255,255,.85);box-shadow:40px -20px 0 -6px rgba(255,255,255,.85),-30px 8px 0 -10px rgba(255,255,255,.8);"></div>
    <div style="position:absolute;right:110px;top:120px;width:190px;height:52px;border-radius:50px;background:rgba(255,255,255,.82);box-shadow:-50px -26px 0 -10px rgba(255,255,255,.82),60px 12px 0 -12px rgba(255,255,255,.8);"></div>
    <div style="position:absolute;left:0;bottom:0;width:100%;height:150px;background:linear-gradient(180deg,#6bd65c,#2e9a3a);border-top:10px solid #8ff07a;"></div>
    <div style="position:absolute;left:0;bottom:90px;width:420px;height:140px;border-radius:50% 50% 0 0;background:#3fb24a;"></div>
    <div style="position:absolute;right:0;bottom:90px;width:460px;height:170px;border-radius:50% 50% 0 0;background:#37a341;"></div>
    <div style="position:absolute;left:620px;top:0;width:96px;height:190px;background:linear-gradient(90deg,#2b9a52,#57e07a 45%,#2b9a52);border:4px solid #1e7a3d;border-radius:6px;box-shadow:0 10px 24px rgba(0,0,0,.3);"></div>
    <div style="position:absolute;left:608px;top:176px;width:120px;height:30px;border-radius:8px;background:linear-gradient(90deg,#2b9a52,#6ff08e 45%,#2b9a52);border:4px solid #1e7a3d;"></div>
    <div style="position:absolute;left:620px;bottom:120px;width:96px;height:230px;background:linear-gradient(90deg,#2b9a52,#57e07a 45%,#2b9a52);border:4px solid #1e7a3d;border-radius:6px;"></div>
    <div style="position:absolute;left:608px;bottom:334px;width:120px;height:30px;border-radius:8px;background:linear-gradient(90deg,#2b9a52,#6ff08e 45%,#2b9a52);border:4px solid #1e7a3d;"></div>
    <div style="position:absolute;left:250px;top:210px;width:120px;height:96px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff2a8,#ffd23d 55%,#f0a21c);box-shadow:0 12px 26px rgba(0,0,0,.25), inset -8px -10px 0 rgba(190,110,0,.25);">
      <div style="position:absolute;left:72px;top:20px;width:34px;height:24px;border-radius:50%;background:#ff8a2a;transform:rotate(6deg);"></div>
      <div style="position:absolute;left:82px;top:-12px;width:56px;height:30px;border-radius:14px;background:linear-gradient(90deg,#fff,#cfefff);transform:rotate(-14deg);box-shadow:0 6px 10px rgba(0,0,0,.18);"></div>
      <div style="position:absolute;left:70px;top:24px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:inset -4px -4px 0 rgba(0,0,0,.06);"><div style="position:absolute;left:8px;top:5px;width:10px;height:10px;border-radius:50%;background:#1b1b28;"></div></div>
    </div>
    <div style="position:absolute;left:600px;top:250px;font-size:54px;font-weight:900;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35);">+1</div>
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 55%,rgba(10,40,60,.35) 100%);"></div>
  </body>`,

  pikachu: (() => {
    const icons = ['🍎', '🍇', '🍌', '🍉', '🍓', '🍒', '🍑', '🍍', '🥝', '🥥', '🍋', '🥕'];
    const cols = ['#ff8a8a', '#c79bff', '#ffe27a', '#ff9fc0', '#ff9f8a', '#ff7d9c', '#ffb98a', '#ffe98a', '#9fe6a0', '#d9c7a8', '#f6f28a', '#ffb07a'];
    let grid = '';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        const i = (r * 8 + c) % icons.length;
        const emptySpot = (r === 1 && c === 3) || (r === 1 && c === 4) || (r === 3 && c === 2) || (r === 2 && c === 5);
        const picked = r === 2 && c === 2;
        grid += emptySpot
          ? `<div style="width:74px;height:74px;border-radius:16px;background:rgba(255,255,255,.04);box-shadow:inset 0 2px 10px rgba(0,0,0,.35);"></div>`
          : `<div style="width:74px;height:74px;border-radius:16px;background:linear-gradient(160deg,${cols[i]},${cols[i]}bb);display:grid;place-items:center;font-size:38px;box-shadow:0 8px 16px rgba(0,0,0,.42), inset 0 3px 0 rgba(255,255,255,.35);${picked ? 'outline:4px solid #fff;outline-offset:2px;' : ''}">${icons[i]}</div>`;
      }
    }
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 30% 20%,#1b2a6b,#070a1c 74%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:74px;top:52px;padding:16px;border-radius:26px;background:rgba(8,12,30,.72);border:2px solid rgba(120,150,255,.35);display:grid;grid-template-columns:repeat(8,74px);gap:10px;transform:perspective(1000px) rotateY(12deg) rotateX(4deg);box-shadow:0 30px 70px rgba(0,0,0,.6);">${grid}</div>
      <div style="position:absolute;left:402px;top:296px;width:260px;height:8px;border-radius:6px;background:linear-gradient(90deg,#ffd166,transparent);box-shadow:0 0 20px #ffd166;transform:rotate(-12deg);"></div>
      <div style="position:absolute;right:70px;top:110px;font-size:130px;filter:drop-shadow(0 0 30px rgba(255,210,100,.75));transform:rotate(10deg);">🔗</div>
      <div style="position:absolute;right:120px;top:300px;font-size:70px;filter:drop-shadow(0 0 20px rgba(255,210,100,.6));">✨</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 46%,rgba(4,6,16,.72) 100%);"></div>
    </body>`;
  })(),

  whack: (() => {
    const hole = (face) => `<div style="position:absolute;width:150px;height:64px;border-radius:50%;background:radial-gradient(ellipse at 50% 35%,#05070a,#2a1c10 85%);box-shadow:0 10px 0 rgba(140,200,90,.28), inset 0 6px 14px rgba(0,0,0,.75);"></div>`;
    const mole = (gold, hit) => `<div style="position:absolute;left:50%;bottom:34px;transform:translateX(-50%);width:130px;height:130px;border-radius:50%;background:${gold ? 'radial-gradient(circle at 38% 30%,#fff3a8,#ffd23d 50%,#b87a10)' : 'radial-gradient(circle at 38% 30%,#d6a066,#9a6432 55%,#5c3818)'};box-shadow:0 14px 26px rgba(0,0,0,.5), inset 0 4px 0 rgba(255,255,255,.3);">
      <div style="position:absolute;left:14px;top:-12px;width:46px;height:46px;border-radius:50%;background:${gold ? '#ffcf40' : '#a8703c'};box-shadow:inset 0 0 0 10px #e8a0a8;"></div>
      <div style="position:absolute;right:14px;top:-12px;width:46px;height:46px;border-radius:50%;background:${gold ? '#ffcf40' : '#a8703c'};box-shadow:inset 0 0 0 10px #e8a0a8;"></div>
      <div style="position:absolute;left:32px;top:42px;width:16px;height:16px;border-radius:50%;background:#1c1208;"></div>
      <div style="position:absolute;right:32px;top:42px;width:16px;height:16px;border-radius:50%;background:#1c1208;"></div>
      <div style="position:absolute;left:50%;top:66px;transform:translateX(-50%);width:22px;height:17px;border-radius:50%;background:#ff8fa3;"></div>
      <div style="position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:64px;height:40px;border-radius:50%;background:rgba(255,248,220,.35);"></div>
      ${hit ? '' : ''}
    </div>`;
    const cells = [
      [0, 0, mole(false), ''], [1, 0, '', '<div style="position:absolute;left:50%;bottom:18px;transform:translateX(-50%) rotate(-22deg);font-size:96px;filter:drop-shadow(0 10px 14px rgba(0,0,0,.55));">🔨</div>'], [2, 0, mole(true), ''],
      [0, 1, '', ''], [1, 1, '', ''], [2, 1, mole(false), ''],
      [0, 2, mole(true), ''], [1, 2, '', ''], [2, 2, mole(false), ''],
    ];
    const grid = cells.map(([c, r, m, extra]) => `<div style="position:absolute;left:${70 + c * 270}px;top:${40 + r * 165}px;width:250px;height:150px;">${hole()}${m}${extra}</div>`).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 20%,#1e4026,#07120c 78%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(140,220,100,.05) 0 3px,transparent 3px 34px);"></div>
      <div style="position:absolute;left:50px;top:24px;width:860px;height:482px;border-radius:36px;background:linear-gradient(180deg,rgba(40,72,40,.82),rgba(16,34,20,.9));border:3px solid rgba(170,240,130,.3);box-shadow:0 30px 70px rgba(0,0,0,.55);"></div>
      ${grid}
      <div style="position:absolute;right:40px;top:34px;font-size:64px;font-weight:900;color:#ffe27a;text-shadow:0 0 22px rgba(255,210,80,.85),0 5px 0 rgba(120,80,10,.6);transform:rotate(6deg);">+50</div>
      <div style="position:absolute;left:52px;top:430px;font-size:64px;font-weight:900;color:#7dffb2;text-shadow:0 0 22px rgba(120,255,170,.8),0 5px 0 rgba(10,90,50,.6);transform:rotate(-6deg);">×2.5</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 48%,rgba(3,8,5,.72) 100%);"></div>
    </body>`;
  })(),

  pong: (() => {
    const dash = `<div style="position:absolute;left:50%;top:34px;bottom:34px;width:6px;transform:translateX(-50%);background:repeating-linear-gradient(180deg,rgba(150,205,255,.5) 0 18px,transparent 18px 34px);"></div>`;
    const trail = [0, 1, 2, 3, 4].map((i) => `<div style="position:absolute;left:${560 - i * 34}px;top:${300 - i * 14}px;width:${44 - i * 6}px;height:${44 - i * 6}px;border-radius:50%;background:rgba(150,235,255,${0.3 - i * 0.05});"></div>`).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(180deg,#060a1a 0%,#0c1a3a 55%,#04060f 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,rgba(56,130,255,.22),transparent 62%);"></div>
      <div style="position:absolute;left:44px;right:44px;top:62px;bottom:44px;border-radius:24px;border:3px solid rgba(120,190,255,.42);background:linear-gradient(180deg,rgba(18,36,74,.62),rgba(6,12,28,.72));box-shadow:0 26px 60px rgba(0,0,0,.55), inset 0 0 60px rgba(60,130,255,.14);overflow:hidden;">
        ${dash}
        <div style="position:absolute;left:50%;top:50%;width:130px;height:130px;border-radius:50%;border:3px solid rgba(150,205,255,.2);transform:translate(-50%,-50%);"></div>
        <div style="position:absolute;left:52px;top:270px;width:24px;height:150px;border-radius:12px;background:linear-gradient(180deg,#8ff4ff,#3df5ff 45%,#0d7fae);box-shadow:0 0 34px rgba(61,245,255,.75);"></div>
        <div style="position:absolute;right:52px;top:150px;width:24px;height:150px;border-radius:12px;background:linear-gradient(180deg,#ffd0a8,#ff7a59 45%,#a2321c);box-shadow:0 0 34px rgba(255,122,89,.75);"></div>
        ${trail}
        <div style="position:absolute;left:552px;top:286px;width:52px;height:52px;border-radius:50%;background:radial-gradient(circle at 36% 32%,#fff,#d8f6ff 55%,#7fd8ff);box-shadow:0 0 30px rgba(140,230,255,.9);"></div>
      </div>
      <div style="position:absolute;left:50%;top:8px;transform:translateX(-50%);display:flex;align-items:center;gap:18px;">
        <div style="font-size:44px;font-weight:900;color:#8feaff;text-shadow:0 0 20px rgba(61,245,255,.85);">5</div>
        <div style="font-size:26px;font-weight:800;color:rgba(160,200,255,.55);">:</div>
        <div style="font-size:44px;font-weight:900;color:#ffb199;text-shadow:0 0 20px rgba(255,122,89,.85);">3</div>
      </div>
      <div style="position:absolute;left:118px;top:168px;font-size:68px;font-weight:900;color:#ffe27a;text-shadow:0 0 24px rgba(255,210,80,.85),0 5px 0 rgba(120,70,10,.6);transform:rotate(-8deg);">7</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 50%,rgba(2,4,12,.7) 100%);"></div>
    </body>`;
  })(),

  dino: (() => {
    const ridge = (bottom, color, a) => `<div style="position:absolute;left:-40px;right:-40px;bottom:${bottom}px;height:180px;background:${color};opacity:${a};clip-path:polygon(0 100%,0 62%,9% 38%,17% 60%,26% 26%,35% 58%,45% 34%,54% 64%,63% 30%,73% 58%,82% 40%,91% 62%,100% 44%,100% 100%);"></div>`;
    const stars = Array.from({ length: 26 }, (_, i) => `<div style="position:absolute;left:${(i * 173) % 960}px;top:${(i * 71) % 210}px;width:${i % 5 === 0 ? 4 : 2.5}px;height:${i % 5 === 0 ? 4 : 2.5}px;border-radius:50%;background:rgba(255,255,255,${0.45 + (i % 4) * 0.14});"></div>`).join('');
    const cactus = (x, h, w) => `<div style="position:absolute;left:${x}px;bottom:118px;width:${w}px;height:${h}px;border-radius:${w / 2}px;background:linear-gradient(90deg,#1f8a5c,#3fc27c 45%,#1b6e4c);box-shadow:0 10px 18px rgba(0,0,0,.35);"></div>`;
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(180deg,#1a2a66 0%,#5a3a8a 38%,#e86a5a 68%,#ffc27a 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      ${stars}
      <div style="position:absolute;left:640px;top:120px;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff6c8,#ffd166 55%,#ff9d4d);box-shadow:0 0 90px 30px rgba(255,180,90,.55);"></div>
      ${ridge(130, '#5a3a7a', 0.75)}
      ${ridge(96, '#3d2a62', 0.9)}
      <div style="position:absolute;left:0;right:0;bottom:0;height:130px;background:linear-gradient(180deg,#e8955c,#a65a3a);"></div>
      <div style="position:absolute;left:0;right:0;bottom:124px;height:8px;background:#ffdca6;"></div>
      ${cactus(700, 92, 30)}${cactus(742, 58, 22)}${cactus(824, 74, 26)}
      <div style="position:absolute;left:250px;bottom:130px;width:210px;height:150px;">
        <div style="position:absolute;left:34px;bottom:0;width:112px;height:96px;border-radius:46px 42px 38px 40px;background:linear-gradient(160deg,#7bea9a,#3fc27c 60%,#1f8a5c);box-shadow:inset -8px -10px 0 rgba(10,70,40,.25), 0 14px 26px rgba(0,0,0,.3);"></div>
        <div style="position:absolute;left:128px;bottom:60px;width:84px;height:76px;border-radius:30px 34px 26px 28px;background:linear-gradient(160deg,#7bea9a,#3fc27c 60%,#1f8a5c);"></div>
        <div style="position:absolute;left:118px;bottom:88px;width:22px;height:22px;border-radius:50%;background:#fff;"><div style="position:absolute;left:7px;top:5px;width:11px;height:11px;border-radius:50%;background:#12131f;"></div></div>
        <div style="position:absolute;left:196px;bottom:64px;width:26px;height:16px;border-radius:0 10px 10px 0;background:#3fc27c;"></div>
        <div style="position:absolute;left:4px;bottom:56px;width:58px;height:34px;background:#3fc27c;clip-path:polygon(100% 0,100% 100%,0 78%,22% 40%);"></div>
        <div style="position:absolute;left:58px;bottom:0;width:30px;height:44px;border-radius:12px;background:#2aa568;transform:rotate(14deg);"></div>
        <div style="position:absolute;left:98px;bottom:0;width:30px;height:44px;border-radius:12px;background:#2aa568;transform:rotate(-10deg);"></div>
        <div style="position:absolute;left:52px;bottom:92px;width:20px;height:22px;background:#1f8a5c;clip-path:polygon(50% 0,100% 100%,0 100%);"></div>
        <div style="position:absolute;left:78px;bottom:94px;width:20px;height:24px;background:#1f8a5c;clip-path:polygon(50% 0,100% 100%,0 100%);"></div>
      </div>
      <div style="position:absolute;left:420px;top:64px;font-size:62px;font-weight:900;color:#fff;text-shadow:0 0 22px rgba(255,210,120,.8),0 5px 0 rgba(120,50,20,.55);">+100</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 52%,rgba(10,6,24,.72) 100%);"></div>
    </body>`;
  })(),

  survival: (() => {
    const bot = (x, y, c) => `<div style="position:absolute;left:${x}px;top:${y}px;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff9,${c} 55%,#0006);box-shadow:0 8px 18px rgba(0,0,0,.45);"><div style="position:absolute;left:32px;top:20px;width:38px;height:10px;border-radius:5px;background:#e6eeff;transform:rotate(${(x * 7 + y) % 60 - 30}deg);transform-origin:0 50%;"></div><div style="position:absolute;left:10px;top:-12px;width:34px;height:7px;border-radius:4px;background:#111a2e;"><div style="position:absolute;left:0;top:0;height:7px;width:22px;border-radius:4px;background:#5fe08a;"></div></div></div>`;
    const med = `<div style="position:absolute;left:640px;top:380px;width:54px;height:54px;border-radius:14px;background:#1fa85e;border:3px solid rgba(255,255,255,.8);box-shadow:0 0 26px rgba(80,240,150,.7);"><div style="position:absolute;left:10px;top:23px;width:28px;height:8px;background:#fff;border-radius:2px;"></div><div style="position:absolute;left:20px;top:13px;width:8px;height:28px;background:#fff;border-radius:2px;"></div></div>`;
    const gun = `<div style="position:absolute;left:300px;top:330px;width:54px;height:54px;border-radius:14px;background:#b26a1c;border:3px solid rgba(255,255,255,.8);box-shadow:0 0 26px rgba(255,200,90,.7);display:grid;place-items:center;font-size:28px;">🔫</div>`;
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 45%,#12465c 0%,#0c2a40 55%,#061626 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:30px;border-radius:30px;background:repeating-linear-gradient(0deg,rgba(150,220,255,.07) 0 2px,transparent 2px 80px),repeating-linear-gradient(90deg,rgba(150,220,255,.07) 0 2px,transparent 2px 80px);"></div>
      <div style="position:absolute;left:-140px;top:-120px;right:-140px;bottom:-120px;border-radius:50%;background:radial-gradient(circle,rgba(96,36,170,.12) 0 58%,rgba(110,40,190,.62) 59% 100%);box-shadow:inset 0 0 0 8px rgba(110,220,255,.85), 0 0 60px rgba(80,200,255,.4);"></div>
      <div style="position:absolute;left:280px;top:150px;width:420px;height:420px;border-radius:50%;border:4px dashed rgba(255,255,255,.55);"></div>
      <div style="position:absolute;left:520px;top:310px;width:96px;height:96px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#d9fbff,#3df5ff 55%,#0a6c9a);box-shadow:0 0 40px rgba(61,245,255,.9);"><div style="position:absolute;left:54px;top:40px;width:64px;height:16px;border-radius:8px;background:#e6eeff;"></div><div style="position:absolute;left:14px;top:-16px;width:64px;height:11px;border-radius:6px;background:#0a2030;"><div style="position:absolute;left:0;top:0;width:48px;height:11px;border-radius:6px;background:#43e08a;"></div></div></div>
      ${bot(420, 470, '#ff7a59')}${bot(760, 250, '#c77dff')}${bot(250, 220, '#ffb703')}${bot(820, 500, '#4cc9f0')}${bot(560, 120, '#f72585')}
      ${med}${gun}
      <div style="position:absolute;left:420px;top:600px;width:180px;height:10px;border-radius:5px;background:#ffe27a;box-shadow:0 0 24px #ffe27a, 120px 40px 0 -6px rgba(255,220,150,.6);"></div>
      <div style="position:absolute;left:40px;top:120px;padding:10px 22px;border-radius:16px;background:rgba(6,12,26,.85);border:2px solid rgba(150,200,255,.35);color:#fff;font-weight:900;font-size:40px;">👥 5/8</div>
      <div style="position:absolute;right:40px;top:120px;padding:10px 22px;border-radius:16px;background:rgba(6,12,26,.85);border:2px solid rgba(150,200,255,.35);color:#ffe27a;font-weight:900;font-size:40px;">💀 2</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 52%,rgba(3,8,18,.74) 100%);"></div>
    </body>`;
  })(),
};

const only = process.argv.slice(2);
await mkdir(path.join(root, 'public/covers'), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
for (const [id, html] of Object.entries(covers)) {
  if (only.length && !only.includes(id)) continue;
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"></head>${html}</html>`, { waitUntil: 'load' });
  const buf = await page.screenshot({ type: 'jpeg', quality: 84 });
  await writeFile(path.join(root, 'public/covers', id + '.jpg'), buf);
  console.log(`cover ${id} -> public/covers/${id}.jpg (${(buf.length / 1024).toFixed(0)} KB)`);
}
await browser.close();
