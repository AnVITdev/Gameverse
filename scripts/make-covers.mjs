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

  mecung: (() => {
    const rows = [
      '###################', '#........#........#', '#o##.###.#.###.##o#', '#.................#',
      '#.##.#.#####.#.##.#', '#....#...#...#....#', '####.###.#.###.####', '####.#.......#.####',
      '#.................#', '#o..#.........#..o#', '####.#.#####.#.####',
    ];
    const cell = 30, ox = 54, oy = 96;
    const parts = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => {
      const l = ox + x * cell, t = oy + y * cell;
      if (c === '#') parts.push(`<div style="position:absolute;left:${l}px;top:${t}px;width:${cell - 3}px;height:${cell - 3}px;border-radius:6px;background:linear-gradient(180deg,#2c4bd6,#101d64);border:1px solid rgba(140,170,255,.55);"></div>`);
      else if (c === '.') parts.push(`<div style="position:absolute;left:${l + 12}px;top:${t + 12}px;width:6px;height:6px;border-radius:50%;background:#ffe9b8;"></div>`);
      else if (c === 'o') parts.push(`<div style="position:absolute;left:${l + 7}px;top:${t + 7}px;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fffbe0,#ffd166 55%,#ff9a1f);box-shadow:0 0 18px #ffd166;"></div>`);
    }));
    const ghost = (x, y, c, flip) => `<div style="position:absolute;left:${x}px;top:${y}px;width:84px;height:92px;border-radius:42px 42px 16px 16px;background:radial-gradient(circle at 34% 26%,#ffffff55,${c} 46%,${c});box-shadow:0 0 38px ${c}aa,0 10px 22px rgba(0,0,0,.5);"><div style="position:absolute;left:18px;top:28px;width:20px;height:24px;border-radius:50%;background:#fff;"><div style="position:absolute;left:${flip ? 3 : 8}px;top:7px;width:10px;height:12px;border-radius:50%;background:#1b2bb0;"></div></div><div style="position:absolute;left:46px;top:28px;width:20px;height:24px;border-radius:50%;background:#fff;"><div style="position:absolute;left:${flip ? 3 : 8}px;top:7px;width:10px;height:12px;border-radius:50%;background:#1b2bb0;"></div></div></div>`;
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 45%,#16205c 0%,#0a0f2c 55%,#04060f 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(120,150,255,.06) 0 1px,transparent 1px 40px),repeating-linear-gradient(90deg,rgba(120,150,255,.06) 0 1px,transparent 1px 40px);"></div>
      <div style="position:absolute;left:30px;top:70px;width:618px;height:358px;border-radius:22px;background:rgba(8,12,34,.72);border:1px solid rgba(130,160,255,.28);box-shadow:0 24px 60px rgba(0,0,0,.55);"></div>
      ${parts.join('')}
      <div style="position:absolute;left:${ox + 9 * cell + 1}px;top:${oy + 6 * cell + 1}px;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fff8b0,#ffe02e 55%,#e8a800);box-shadow:0 0 20px #ffd23d;clip-path:polygon(100% 50%,50% 50%,72% 8%,100% 0,100% 100%,72% 92%,50% 50%);"></div>
      ${ghost(700, 120, '#ff4d5e', true)}${ghost(806, 168, '#ff8ad8', false)}${ghost(676, 268, '#4de2ff', true)}${ghost(798, 300, '#ffb24d', false)}
      <div style="position:absolute;left:54px;top:26px;font-weight:900;font-size:44px;letter-spacing:2px;color:#ffe27a;text-shadow:0 0 22px rgba(255,180,50,.8),0 4px 0 rgba(90,50,10,.6);">👻 MÊ CUNG KINH ĐIỂN</div>
      <div style="position:absolute;right:44px;top:52px;font-weight:900;font-size:28px;color:#fff;opacity:.9;">+200</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 52%,rgba(3,5,14,.72) 100%);"></div>
    </body>`;
  })(),

  sudoku: (() => {
    const sol = [
      [5, 3, 4, 6, 7, 8, 9, 1, 2], [6, 7, 2, 1, 9, 5, 3, 4, 8], [1, 9, 8, 3, 4, 2, 5, 6, 7],
      [8, 5, 9, 7, 6, 1, 4, 2, 3], [4, 2, 6, 8, 5, 3, 7, 9, 1], [7, 1, 3, 9, 2, 4, 8, 5, 6],
      [9, 6, 1, 5, 3, 7, 2, 8, 4], [2, 8, 7, 4, 1, 9, 6, 3, 5], [3, 4, 5, 2, 8, 6, 1, 7, 9],
    ];
    const given = [
      '530070000', '600195000', '098000060', '800060003', '400803001', '700020006', '060000280',
      '000419005', '000080079',
    ];
    const cell = 42, ox = 46, oy = 66;
    let html = '';
    const blue = [1, 2, 5];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const l = ox + c * cell, tp = oy + r * cell;
        const box = (Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 0;
        const isGiven = given[r][c] !== '0';
        const v = sol[r][c];
        html += `<div style="position:absolute;left:${l}px;top:${tp}px;width:${cell - 2}px;height:${cell - 2}px;border-radius:6px;background:${box ? 'rgba(28,42,112,.92)' : 'rgba(14,22,64,.92)'};display:grid;place-items:center;font-weight:${isGiven ? 800 : 700};font-size:24px;color:${isGiven ? '#dfe8ff' : '#ffe27a'};box-shadow:inset 0 0 0 1px rgba(140,170,255,${(r % 3 === 0 || c % 3 === 0) ? '.38' : '.12'});">${(r === 4 && c === 4) ? '' : v}</div>`;
      }
    }
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 40% 45%,#16205c 0%,#0a0f2c 55%,#04060f 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(120,150,255,.06) 0 1px,transparent 1px 40px),repeating-linear-gradient(90deg,rgba(120,150,255,.06) 0 1px,transparent 1px 40px);"></div>
      <div style="position:absolute;left:28px;top:46px;width:412px;height:412px;border-radius:20px;background:rgba(8,12,34,.7);border:1px solid rgba(130,160,255,.3);box-shadow:0 24px 60px rgba(0,0,0,.55);"></div>
      ${html}
      <div style="position:absolute;left:${ox + 4 * cell + 2}px;top:${oy + 4 * cell + 2}px;width:${cell - 6}px;height:${cell - 6}px;border-radius:8px;border:3px solid #4de2ff;box-shadow:0 0 18px #4de2ff;"></div>
      <div style="position:absolute;left:490px;top:44px;font-weight:900;font-size:46px;letter-spacing:1px;color:#a8dcff;text-shadow:0 0 24px rgba(80,160,255,.85),0 4px 0 rgba(20,40,110,.7);">🧩 SUDOKU</div>
      <div style="position:absolute;left:494px;top:116px;display:grid;grid-template-columns:repeat(3,104px);gap:10px;">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => `<div style="width:104px;height:62px;border-radius:14px;background:linear-gradient(145deg,#4a6bff,#2444c8);display:grid;place-items:center;font-weight:900;font-size:30px;color:#fff;box-shadow:0 8px 18px rgba(0,0,0,.45), inset 0 2px 0 rgba(255,255,255,.28);">${v}</div>`).join('')}
      </div>
      <div style="position:absolute;left:494px;top:356px;display:flex;gap:10px;">
        <div style="width:160px;height:46px;border-radius:12px;background:linear-gradient(145deg,#56688c,#3a4a68);display:grid;place-items:center;font-weight:800;font-size:16px;color:#fff;">⌫ Xóa</div>
        <div style="width:166px;height:46px;border-radius:12px;background:linear-gradient(145deg,#e09a2b,#a85a12);display:grid;place-items:center;font-weight:800;font-size:16px;color:#fff;">💡 Gợi ý</div>
      </div>
      <div style="position:absolute;left:494px;top:424px;font-size:22px;color:#ffe27a;">🏆 1000 · ⏱ 05:12</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 54%,rgba(3,5,14,.72) 100%);"></div>
    </body>`;
  })(),

  thapcanh: (() => {
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 40%,#2a1a0a,#0a0604 80%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;inset:0;background:repeating-linear-gradient(45deg,rgba(255,180,80,.05) 0 2px,transparent 2px 26px);"></div>
      <div style="position:absolute;left:80px;top:60px;width:700px;height:400px;border-radius:24px;background:linear-gradient(135deg,rgba(60,40,20,.7),rgba(20,12,6,.85));border:2px solid rgba(255,180,80,.3);box-shadow:0 30px 70px rgba(0,0,0,.6);overflow:hidden;">
        <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,200,100,.06) 0 2px,transparent 2px 56px),repeating-linear-gradient(90deg,rgba(255,200,100,.06) 0 2px,transparent 2px 56px);"></div>
        <div style="position:absolute;left:40px;top:40px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#ffd166 55%,#b87a10);box-shadow:0 0 24px #ffd166;"></div>
        <div style="position:absolute;left:208px;top:152px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#ff9f6b 55%,#b84a10);box-shadow:0 0 24px #ff9f6b;"></div>
        <div style="position:absolute;left:376px;top:264px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#9fc0ff 55%,#2a4a8a);box-shadow:0 0 24px #9fc0ff;"></div>
        <div style="position:absolute;left:544px;top:96px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#ff7a3d 55%,#a83a10);box-shadow:0 0 24px #ff7a3d;"></div>
        <div style="position:absolute;left:152px;top:300px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#ffe27a 55%,#a87a10);box-shadow:0 0 24px #ffe27a;"></div>
        <div style="position:absolute;left:280px;top:40px;font-size:64px;filter:drop-shadow(0 0 24px #ff6b8a);">👹</div>
        <div style="position:absolute;left:448px;top:152px;font-size:64px;filter:drop-shadow(0 0 24px #ff3b5c);">💀</div>
        <div style="position:absolute;left:616px;top:264px;font-size:64px;filter:drop-shadow(0 0 24px #ff8a9b);">👿</div>
      </div>
      <div style="position:absolute;right:60px;top:90px;font-size:150px;font-weight:900;color:#ffe27a;text-shadow:0 0 40px rgba(255,180,50,.9),0 6px 0 rgba(120,70,10,.6);transform:rotate(6deg);letter-spacing:-2px;">🏰</div>
      <div style="position:absolute;right:90px;top:270px;font-size:44px;font-weight:800;color:#ff9f6b;text-shadow:0 0 22px rgba(255,120,80,.8);transform:rotate(-8deg);">Tháp Canh</div>
      <div style="position:absolute;right:90px;top:330px;font-size:22px;color:#cfe0ff;opacity:.85;">12 màn · 5 tháp × 3 cấp</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 48%,rgba(4,3,2,.72) 100%);"></div>
    </body>`;
  })(),

  football: (() => {
    const stripes = Array.from({ length: 10 }, (_, i) => `<div style="position:absolute;left:${i * 96}px;top:0;width:96px;height:100%;background:${i % 2 === 0 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)'};"></div>`).join('');
    const dots = Array.from({ length: 60 }, (_, i) => `<div style="position:absolute;left:${(i * 157) % 960}px;top:${i % 2 === 0 ? 10 + ((i * 37) % 56) : H - 22 - ((i * 53) % 50)}px;width:5px;height:5px;border-radius:50%;background:${i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#7fb8ff' : '#fff'};opacity:.75;"></div>`).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 30%,#123a24,#050d14 78%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      ${dots}
      <div style="position:absolute;left:40px;top:70px;width:880px;height:380px;border-radius:26px;background:linear-gradient(180deg,#46b45f,#2a8343 55%,#216b36);box-shadow:0 30px 70px rgba(0,0,0,.65), inset 0 0 0 4px rgba(255,255,255,.5);overflow:hidden;transform:perspective(900px) rotateX(18deg);">
        ${stripes}
        <div style="position:absolute;left:50%;top:0;width:4px;height:100%;background:rgba(255,255,255,.75);transform:translateX(-50%);"></div>
        <div style="position:absolute;left:50%;top:50%;width:150px;height:150px;border-radius:50%;border:4px solid rgba(255,255,255,.75);transform:translate(-50%,-50%);"></div>
        <div style="position:absolute;left:-4px;top:50%;width:130px;height:220px;border:4px solid rgba(255,255,255,.8);transform:translateY(-50%);border-left:none;"></div>
        <div style="position:absolute;right:-4px;top:50%;width:130px;height:220px;border:4px solid rgba(255,255,255,.8);transform:translateY(-50%);border-right:none;"></div>
        <div style="position:absolute;left:50%;top:50%;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#dfe8f5 60%,#8a9ab2);transform:translate(-50%,-50%);box-shadow:0 8px 14px rgba(0,0,0,.5);"></div>
        <div style="position:absolute;left:120px;top:110px;width:0;height:0;"><div style="position:absolute;width:54px;height:84px;border-radius:50% 50% 42% 42%;background:linear-gradient(160deg,#ff7272,#b82020);box-shadow:inset -8px -10px 0 rgba(0,0,0,.22), 0 8px 12px rgba(0,0,0,.4);"></div><div style="position:absolute;left:14px;top:-36px;width:30px;height:32px;border-radius:50%;background:#ffd9b8;box-shadow:inset -6px -4px 0 rgba(0,0,0,.15);"></div><div style="position:absolute;left:10px;top:-44px;width:38px;height:24px;border-radius:24px 24px 8px 8px;background:#2a1a12;"></div></div>
        <div style="position:absolute;left:700px;top:190px;width:0;height:0;"><div style="position:absolute;width:54px;height:84px;border-radius:50% 50% 42% 42%;background:linear-gradient(160deg,#6aa4ff,#1a40a8);box-shadow:inset -8px -10px 0 rgba(0,0,0,.22), 0 8px 12px rgba(0,0,0,.4);"></div><div style="position:absolute;left:14px;top:-36px;width:30px;height:32px;border-radius:50%;background:#f0c8a0;box-shadow:inset -6px -4px 0 rgba(0,0,0,.15);"></div><div style="position:absolute;left:10px;top:-44px;width:38px;height:24px;border-radius:24px 24px 8px 8px;background:#1a1a2a;"></div></div>
      </div>
      <div style="position:absolute;left:60px;top:34px;font-size:58px;font-weight:900;color:#fff;text-shadow:0 0 30px rgba(80,230,140,.85),0 5px 0 rgba(10,60,30,.9);letter-spacing:1px;">⚽ BÓNG ĐÁ SÂN CỎ</div>
      <div style="position:absolute;right:70px;top:52px;font-size:40px;font-weight:900;color:#ffd166;text-shadow:0 0 22px rgba(255,190,60,.9);">4v4 ANIME</div>
      <div style="position:absolute;right:74px;top:106px;font-size:20px;color:#c8ffd8;opacity:.9;">Ghi bàn · 90 giây · Camera bám bóng</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 52%,rgba(3,8,6,.72) 100%);"></div>
    </body>`;
  })(),
  roguelike: (() => {
    const gems = Array.from({ length: 22 }, (_, i) => {
      const a = i * 2.39996;
      const r = 70 + i * 16;
      const x = 480 + Math.cos(a) * r * 1.25;
      const y = 270 + Math.sin(a) * r * 0.72;
      return `<div style="position:absolute;left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:12px;height:12px;background:${i % 5 === 0 ? '#ffd166' : '#5fe8ff'};transform:rotate(45deg);box-shadow:0 0 14px ${i % 5 === 0 ? '#ffd166' : '#5fe8ff'};border-radius:2px;"></div>`;
    }).join('');
    const monsters = Array.from({ length: 7 }, (_, i) => {
      const a = i * 0.9 + 0.4;
      const x = 560 + Math.cos(a) * (150 + (i % 3) * 40);
      const y = 320 + Math.sin(a) * (120 + (i % 2) * 30);
      return `<div style="position:absolute;left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:44px;height:44px;border-radius:50% 50% 44% 44%;background:radial-gradient(circle at 35% 30%,#8affb0,#1f7a44);box-shadow:inset -6px -8px 0 rgba(0,0,0,.25),0 10px 16px rgba(0,0,0,.45);"><div style="position:absolute;left:9px;top:14px;width:8px;height:10px;border-radius:50%;background:#fff;"></div><div style="position:absolute;left:26px;top:14px;width:8px;height:10px;border-radius:50%;background:#fff;"></div></div>`;
    }).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 50% 46%,#241b52,#0b0820 62%,#04040c 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:480px;top:260px;width:0;height:0;">
        ${gems}
        <div style="position:absolute;left:-190px;top:10px;width:80px;height:80px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#bfe8ff,#2f6bff 60%,#14307a);box-shadow:inset -10px -12px 0 rgba(0,0,0,.25), 0 16px 24px rgba(0,0,0,.55);"></div>
        <div style="position:absolute;left:-196px;top:-28px;width:92px;height:44px;border-radius:46px 46px 10px 10px;background:linear-gradient(160deg,#fffbe6,#ffe9a8);box-shadow:inset -8px -6px 0 rgba(0,0,0,.12);"></div>
        <div style="position:absolute;left:-214px;top:26px;width:14px;height:70px;background:linear-gradient(90deg,#fff,#9fd6ff);transform:rotate(-52deg);border-radius:7px;box-shadow:0 0 22px #9fd6ff;"></div>
        ${monsters}
        <div style="position:absolute;left:100px;top:-90px;width:150px;height:150px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8a9a,#8a1a3a 60%,#3a0a1a);box-shadow:0 0 40px rgba(255,60,90,.7), inset -12px -16px 0 rgba(0,0,0,.3);"></div>
        <div style="position:absolute;left:138px;top:-136px;width:74px;height:52px;border-radius:37px 37px 8px 8px;background:linear-gradient(160deg,#ff5470,#8a0f28);"></div>
      </div>
      <div style="position:absolute;left:44px;top:34px;font-size:52px;font-weight:900;color:#ffe27a;text-shadow:0 0 30px rgba(255,170,50,.9),0 5px 0 rgba(110,50,10,.8);letter-spacing:1px;">⚔️ ĐẤU TRƯỜNG BẤT TẬN</div>
      <div style="position:absolute;left:50px;top:103px;font-size:22px;font-weight:800;color:#b9a8ff;letter-spacing:3px;">ROGUELIKE ARENA</div>
      <div style="position:absolute;right:50px;top:60px;font-size:30px;font-weight:900;color:#6affd6;text-shadow:0 0 20px rgba(80,240,200,.85);">LÊN CẤP · CHỌN 1/3</div>
      <div style="position:absolute;right:54px;top:110px;font-size:19px;color:#d9c8ff;opacity:.9;">⚔ Sát thương · ✨ Phân thân · 🧲 Nam châm</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 50%,rgba(4,3,12,.74) 100%);"></div>
    </body>`;
  })(),
  drift: (() => {
    const cars = Array.from({ length: 6 }, (_, i) => {
      const x = 220 + i * 110 + (i % 2) * 30;
      const y = 300 + Math.sin(i * 1.3) * 46;
      const rot = -22 + i * 9;
      return `<div style="position:absolute;left:${x}px;top:${y}px;width:86px;height:44px;border-radius:14px;background:linear-gradient(180deg,#ff7b8f,#d21e3e 45%,#7a0d22);transform:rotate(${rot}deg);box-shadow:0 12px 16px rgba(0,0,0,.55), inset 0 4px 0 rgba(255,255,255,.28);"><div style="position:absolute;left:22px;top:8px;width:24px;height:20px;border-radius:5px;background:#16243c;"></div><div style="position:absolute;left:60px;top:10px;width:8px;height:6px;border-radius:2px;background:#fff8c4;box-shadow:0 18px 0 #fff8c4;"></div></div>`;
    }).join('');
    const smoke = Array.from({ length: 12 }, (_, i) => `<div style="position:absolute;left:${900 + i * 10}px;top:${250 + i * 12}px;width:${26 + i * 4}px;height:${22 + i * 3}px;border-radius:50%;background:rgba(232,236,245,${0.5 - i * 0.03});filter:blur(2px);"></div>`).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(160deg,#143d20 0%,#2c7a40 48%,#0c2414 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:-120px;top:150px;width:1400px;height:210px;border-radius:120px;background:linear-gradient(180deg,#4b5160,#333844 60%,#282c36);transform:rotate(-8deg);box-shadow:0 0 0 12px #e04a4a, 0 0 0 20px #f6f2e8, 0 30px 50px rgba(0,0,0,.45);"></div>
      <div style="position:absolute;left:-120px;top:236px;width:1400px;height:6px;background:repeating-linear-gradient(90deg,#fff 0 26px,transparent 26px 56px);opacity:.55;transform:rotate(-8deg);"></div>
      <div style="position:absolute;left:60px;top:330px;width:120px;height:34px;border-radius:6px;background:repeating-conic-gradient(#111 0 25%,#f6f2e8 0 50%) 0 0/22px 22px;transform:rotate(-8deg);box-shadow:0 8px 12px rgba(0,0,0,.5);"></div>
      ${smoke}
      ${cars}
      <div style="position:absolute;right:70px;top:70px;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#7fe0c0,#1f7a52 55%,#0c3a24);border:5px solid #c9b98a;box-shadow:0 24px 34px rgba(0,0,0,.55);"></div>
      <div style="position:absolute;left:0;top:0;width:100%;height:100%;background:linear-gradient(90deg,rgba(4,10,8,.82) 0%,rgba(4,10,8,.25) 46%,transparent 70%);"></div>
      <div style="position:absolute;left:44px;top:34px;font-size:54px;font-weight:900;color:#ffe27a;text-shadow:0 0 30px rgba(255,150,60,.9),0 5px 0 rgba(110,30,10,.8);">🏎️ ĐUA XE DRIFT</div>
      <div style="position:absolute;left:50px;top:106px;font-size:21px;font-weight:800;color:#ffc9b0;letter-spacing:3px;">DRIFT CIRCUIT · 3 VÒNG</div>
      <div style="position:absolute;right:50px;top:300px;font-size:30px;font-weight:900;color:#ffd166;text-shadow:0 0 20px rgba(255,190,60,.9);">DRIFT COMBO x5</div>
      <div style="position:absolute;right:54px;top:348px;font-size:19px;color:#fff;opacity:.9;text-shadow:0 2px 6px #000;">Camera bám xe · Vệt lốp · Minimap</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 50%,rgba(4,8,6,.68) 100%);"></div>
    </body>`;
  })(),
  basketball: (() => {
    const ball = (x, y, size, rot) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffd08a,#ff8a2a 42%,#c9560c 85%,#8a3606);transform:rotate(${rot}deg);box-shadow:inset -8px -10px 0 rgba(70,20,0,.28),0 10px 18px rgba(0,0,0,.5);"><div style="position:absolute;left:50%;top:0;width:3px;height:100%;background:rgba(70,24,4,.7);"></div><div style="position:absolute;top:50%;left:0;height:3px;width:100%;background:rgba(70,24,4,.7);"></div></div>`;
    const crowd = Array.from({ length: 46 }, (_, i) => {
      const x = 20 + ((i * 97) % 920);
      const y = 120 + ((i * 53) % 120);
      const col = ['#ff6b8a', '#6ab8ff', '#ffd166', '#8affc4', '#c78aff'][i % 5];
      return `<div style="position:absolute;left:${x}px;top:${y}px;width:14px;height:14px;border-radius:50%;background:${col};opacity:.65;box-shadow:0 0 12px ${col};"></div>`;
    }).join('');
    const dots = Array.from({ length: 12 }, (_, i) => `<div style="position:absolute;left:${200 + i * 44}px;top:${360 - i * i * 2.2 - i * 8}px;width:${10 - i * 0.5}px;height:${10 - i * 0.5}px;border-radius:50%;background:${i > 9 ? '#8affc4' : '#6af0dc'};opacity:${0.85 - i * 0.06};"></div>`).join('');
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(180deg,#140f30 0%,#2a1a4a 46%,#4a2a3a 62%,#2a1408 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:0;top:0;width:100%;height:340px;background:linear-gradient(120deg,rgba(255,220,150,.16),transparent 40%,rgba(160,120,255,.14));"></div>
      <div style="position:absolute;left:0;top:0;width:100%;height:64px;background:repeating-linear-gradient(90deg,transparent 0 24px,rgba(255,255,255,.06) 24px 26px,transparent 26px 48px,rgba(255,255,255,.04) 48px 50px);"></div>
      ${crowd}
      <div style="position:absolute;left:0;top:392px;width:100%;height:44px;background:linear-gradient(90deg,#3a1a6a,#1a2a7a,#6a1a3a);border-top:2px solid rgba(255,255,255,.25);border-bottom:2px solid rgba(255,255,255,.25);color:#fff;font-weight:900;font-size:22px;letter-spacing:3px;display:flex;align-items:center;justify-content:center;">★ GAMEVERSE ARENA ★ 3-POINT SHOOTOUT ★</div>
      <div style="position:absolute;left:0;top:468px;width:100%;height:120px;background:repeating-linear-gradient(90deg,rgba(255,240,200,.12) 0 60px,rgba(90,40,10,.14) 60px 120px),linear-gradient(180deg,#d7974c,#a86a32);box-shadow:inset 0 8px 20px rgba(0,0,0,.35);"></div>
      <div style="position:absolute;left:0;top:464px;width:100%;height:10px;background:linear-gradient(180deg,rgba(255,255,255,.35),transparent);"></div>
      <div style="position:absolute;left:700px;top:474px;width:520px;height:64px;border:5px solid rgba(255,255,255,.85);border-radius:50%;"></div>
      <div style="position:absolute;right:30px;top:120px;width:34px;height:330px;background:linear-gradient(90deg,#5a6186,#23263c);"></div>
      <div style="position:absolute;right:22px;top:70px;width:24px;height:170px;background:linear-gradient(180deg,rgba(190,230,255,.55),rgba(120,170,230,.4));border:3px solid rgba(240,248,255,.9);border-radius:4px;box-shadow:-6px 10px 16px rgba(0,0,0,.45);"></div>
      <div style="position:absolute;right:16px;top:64px;width:12px;height:130px;background:#ff4d3d;opacity:.0;"></div>
      <div style="position:absolute;right:-24px;top:176px;width:120px;height:26px;border:9px solid #ff4d2e;border-radius:50%;box-shadow:0 0 18px rgba(255,90,40,.7);"></div>
      <div style="position:absolute;right:-8px;top:200px;width:88px;height:70px;background:repeating-linear-gradient(75deg,transparent 0 9px,rgba(255,255,255,.6) 9px 11px),repeating-linear-gradient(105deg,transparent 0 9px,rgba(255,255,255,.6) 9px 11px);clip-path:polygon(0 0,100% 0,82% 100%,18% 100%);"></div>
      ${ball(930, 330, 74, -20)}
      ${ball(150, 420, 96, 14)}
      ${dots}
      <div style="position:absolute;left:44px;top:34px;font-size:56px;font-weight:900;color:#ffe27a;text-shadow:0 0 30px rgba(255,150,50,.9),0 5px 0 rgba(110,40,10,.8);">🏀 BÓNG RỔ 3 ĐIỂM</div>
      <div style="position:absolute;left:50px;top:108px;font-size:22px;font-weight:800;color:#ffd0a8;letter-spacing:3px;">3-POINT SHOOTOUT · 60 GIÂY</div>
      <div style="position:absolute;right:150px;top:96px;font-size:30px;font-weight:900;color:#8affc4;text-shadow:0 0 20px rgba(90,240,190,.9);">SWISH! +3</div>
      <div style="position:absolute;right:150px;top:142px;font-size:18px;color:#fff;opacity:.9;text-shadow:0 2px 6px #000;">Kéo để ném · Combo · Vào liên tiếp</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 50%,rgba(6,4,12,.68) 100%);"></div>
    </body>`;
  })(),
  idle: (() => {
    const bricks = Array.from({ length: 26 }, (_, i) => {
      const x = (i * 53) % 960;
      const y = 40 + ((i * 37) % 240);
      return `<div style="position:absolute;left:${x}px;top:${y}px;width:78px;height:44px;border-radius:6px;background:rgba(150,130,240,${(0.05 + (i % 4) * 0.02).toFixed(2)});border:1px solid rgba(10,6,26,.35);"></div>`;
    }).join('');
    const coin = (x, y, s = 18) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3c4,#ffd166 55%,#c8901a);border:3px solid #b8860b;box-shadow:0 0 14px rgba(255,200,80,.8);"></div>`;
    const slab = `<div style="position:absolute;left:42px;top:388px;width:68px;height:120px;border-radius:14px;background:linear-gradient(180deg,#fff3c4,#ffd166 55%,#c8901a);box-shadow:0 0 34px rgba(255,200,80,.75),inset -8px -14px 0 rgba(120,70,10,.3);"></div><div style="position:absolute;left:42px;top:436px;width:68px;height:8px;background:rgba(120,70,10,.5);"></div><div style="position:absolute;left:72px;top:392px;width:8px;height:112px;background:rgba(120,70,10,.5);"></div>`;
    const slime = `<div style="position:absolute;left:610px;top:300px;width:200px;height:180px;border-radius:50% 50% 42% 42%;background:radial-gradient(circle at 35% 28%,#b8ffc8,#3ac96a 55%,#156a34);box-shadow:inset -18px -22px 0 rgba(0,40,16,.3),0 26px 30px rgba(0,0,0,.55);"><div style="position:absolute;left:48px;top:62px;width:34px;height:40px;border-radius:50%;background:#fff;"></div><div style="position:absolute;left:118px;top:62px;width:34px;height:40px;border-radius:50%;background:#fff;"><div style="position:absolute;left:10px;top:12px;width:16px;height:18px;border-radius:50%;background:#12261a;"></div></div><div style="position:absolute;left:76px;top:118px;width:48px;height:14px;border-radius:8px;background:rgba(10,50,24,.6);"></div></div>`;
    const boss = `<div style="position:absolute;right:70px;top:230px;width:150px;height:150px;border-radius:50% 50% 44% 44%;background:radial-gradient(circle at 35% 28%,#ff9aa8,#c21e3e 55%,#4a0a1a);box-shadow:inset -14px -18px 0 rgba(30,0,8,.35),0 20px 26px rgba(0,0,0,.55),0 0 40px rgba(255,60,90,.6);"></div><div style="position:absolute;right:118px;top:196px;width:54px;height:44px;background:linear-gradient(180deg,#ffe9a8,#e0a520);clip-path:polygon(0 100%,10% 35%,30% 70%,50% 0,70% 70%,90% 35%,100% 100%);"></div>`;
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(180deg,#140f2e 0%,#231a4e 52%,#3c316e 62%,#211a44 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      ${bricks}
      ${slab}
      <div style="position:absolute;left:0;top:296px;width:${W}px;height:90px;background:linear-gradient(180deg,rgba(76,63,134,.9),rgba(60,49,110,.9));box-shadow:0 4px 0 rgba(190,170,255,.3);"></div>
      <div style="position:absolute;left:0;top:108px;width:${W}px;height:190px;background:radial-gradient(circle at 20% 40%,rgba(255,180,90,.22),transparent 36%),radial-gradient(circle at 80% 30%,rgba(140,110,255,.25),transparent 40%);"></div>
      ${slime}
      ${boss}
      ${coin(520, 350)}${coin(560, 400)}${coin(700, 380)}${coin(470, 410)}${coin(880, 360)}${coin(930, 400)}
      <div style="position:absolute;left:44px;top:30px;font-size:52px;font-weight:900;color:#ffe27a;text-shadow:0 0 30px rgba(180,120,255,.95),0 5px 0 rgba(50,20,110,.9);">⚔️ ANH HÙNG NHÀN RỖI</div>
      <div style="position:absolute;left:50px;top:100px;font-size:21px;font-weight:800;color:#d9c8ff;letter-spacing:3px;">IDLE HERO · LEO TẦNG VÔ TẬN</div>
      <div style="position:absolute;left:50px;top:182px;width:360px;height:56px;border-radius:14px;background:rgba(10,8,24,.72);border:1.5px solid rgba(170,150,255,.45);color:#fff;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:space-between;padding:0 18px;box-sizing:border-box;"><span>⚔️ Chém tay 14</span><span style="color:#9fe8ff;">✨ 12.5/s</span></div>
      <div style="position:absolute;left:50px;top:250px;width:360px;height:40px;border-radius:12px;background:rgba(10,8,24,.72);border:1.5px solid rgba(255,200,90,.45);color:#ffd166;font-weight:800;font-size:19px;display:flex;align-items:center;justify-content:center;">🪙 1.280 vàng · TẦNG 12</div>
      <div style="position:absolute;left:50px;top:442px;width:300px;height:44px;border-radius:12px;background:rgba(10,8,24,.7);border:1.5px solid rgba(138,255,196,.45);color:#8affc4;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;">⚔️ Kiếm Sắc Lv 3 · 🪙 28</div>
      <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,transparent 50%,rgba(6,4,18,.72) 100%);"></div>
    </body>`;
  })(),
  td: (() => {
    const trees = Array.from({ length: 7 }, (_, i) => {
      const x = 40 + ((i * 173) % 880);
      const y = 140 + ((i * 97) % 240);
      return `<div style="position:absolute;left:${x}px;top:${y}px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#9de896,#3fa653 55%,#1c6a34);box-shadow:0 10px 14px rgba(0,0,0,.5);"></div>`;
    }).join('');
    const tower = (x, y, kind) => {
      if (kind === 'arrow') return `<div style="position:absolute;left:${x}px;top:${y}px;width:58px;height:70px;"><div style="position:absolute;left:6px;top:26px;width:46px;height:42px;border-radius:8px;background:linear-gradient(180deg,#b0753f,#6b4423);box-shadow:0 10px 14px rgba(0,0,0,.5);"></div><div style="position:absolute;left:0;top:0;width:58px;height:34px;background:#c21e3e;clip-path:polygon(50% 0,100% 100%,0 100%);"></div></div>`;
      if (kind === 'cannon') return `<div style="position:absolute;left:${x}px;top:${y}px;width:64px;height:64px;"><div style="position:absolute;left:4px;top:30px;width:56px;height:26px;border-radius:8px;background:linear-gradient(180deg,#aab2c8,#3a4058);box-shadow:0 10px 14px rgba(0,0,0,.5);"></div><div style="position:absolute;left:20px;top:6px;width:46px;height:20px;border-radius:8px;background:linear-gradient(180deg,#6a7290,#14161f);transform:rotate(-30deg);transform-origin:12px 10px;"></div><div style="position:absolute;left:52px;top:2px;width:12px;height:12px;border-radius:50%;background:#ffb020;box-shadow:0 0 12px #ffb020;"></div></div>`;
      return `<div style="position:absolute;left:${x}px;top:${y}px;width:54px;height:76px;"><div style="position:absolute;left:4px;top:40px;width:46px;height:30px;border-radius:8px;background:linear-gradient(180deg,#7fd6ff,#2a5fc4);box-shadow:0 10px 14px rgba(0,0,0,.5);"></div><div style="position:absolute;left:14px;top:0;width:26px;height:52px;background:linear-gradient(180deg,#e6f8ff,#2a5fc4);clip-path:polygon(50% 0,100% 72%,50% 100%,0 72%);box-shadow:0 0 18px rgba(140,220,255,.9);"></div></div>`;
    };
    const enemy = (x, y, s, c1, c2, crown) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50% 50% 44% 44%;background:radial-gradient(circle at 35% 28%,#fff,${c1} 24%,${c2} 82%,#0a0a14);box-shadow:0 12px 16px rgba(0,0,0,.55);"><div style="position:absolute;left:${s * 0.22}px;top:${s * 0.3}px;width:${s * 0.2}px;height:${s * 0.24}px;border-radius:50%;background:#fff;"></div><div style="position:absolute;left:${s * 0.56}px;top:${s * 0.3}px;width:${s * 0.2}px;height:${s * 0.24}px;border-radius:50%;background:#fff;"><div style="position:absolute;left:30%;top:30%;width:40%;height:42%;border-radius:50%;background:#141428;"></div></div>${crown ? `<div style="position:absolute;left:${s * 0.24}px;top:${-s * 0.24}px;width:${s * 0.52}px;height:${s * 0.28}px;background:linear-gradient(180deg,#ffe9a8,#e0a520);clip-path:polygon(0 100%,12% 30%,32% 70%,50% 0,68% 70%,88% 30%,100% 100%);"></div>` : ''}</div>`;
    return `<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(180deg,#3f8a56 0%,#357a4c 55%,#28623c 100%);font-family:'Segoe UI',system-ui,sans-serif;position:relative;">
      <div style="position:absolute;left:0;top:0;width:100%;height:100%;background:repeating-linear-gradient(90deg,rgba(255,255,255,.03) 0 80px,transparent 80px 160px);"></div>
      <div style="position:absolute;left:-60px;top:300px;width:1100px;height:74px;background:linear-gradient(180deg,#a08a5c 0 40%,#8a744c 40% 80%,#5a4a2c);transform:rotate(-8deg);box-shadow:0 16px 24px rgba(0,0,0,.35);border-radius:8px;"></div>
      ${trees}
      ${tower(120, 250, 'arrow')}
      ${tower(300, 430, 'cannon')}
      ${tower(520, 250, 'frost')}
      ${enemy(720, 330, 64, '#3ac96a', '#156a34', false)}
      ${enemy(810, 356, 50, '#b06aff', '#4a1e8a', false)}
      ${enemy(890, 300, 96, '#ff4d6a', '#6a0f22', true)}
      <div style="position:absolute;right:0;top:250px;width:96px;height:240px;background:linear-gradient(180deg,#c9c3d6,#55506e);border-radius:10px 0 0 10px;box-shadow:-10px 10px 20px rgba(0,0,0,.5);"><div style="position:absolute;left:22px;top:110px;width:52px;height:120px;border-radius:26px 26px 0 0;background:#1a1430;border:3px solid #ffd166;"></div></div>
      <div style="position:absolute;left:44px;top:30px;font-size:52px;font-weight:900;color:#ffe27a;text-shadow:0 0 30px rgba(255,150,50,.9),0 5px 0 rgba(60,40,10,.8);">🏰 THÁP PHÒNG THỦ</div>
      <div style="position:absolute;left:50px;top:100px;font-size:21px;font-weight:800;color:#c9ffd8;letter-spacing:3px;">TOWER DEFENSE · 10 ĐỢT · 20 MẠNG</div>
      <div style="position:absolute;right:50px;top:120px;width:200px;height:52px;border-radius:14px;background:rgba(10,14,26,.78);border:1.5px solid rgba(140,255,120,.5);color:#8affc4;font-weight:900;font-size:21px;display:flex;align-items:center;justify-content:center;">❤ 20 · 🪙 150</div>
      <div style="position:absolute;left:0;top:0;width:100%;height:100%;background:radial-gradient(circle at 50% 46%,transparent 52%,rgba(6,10,6,.72) 100%);"></div>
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
