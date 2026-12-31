// Onboarding + shared settings for games that don’t have separate instructions/installations.
// Shows once the first time you play (save gv:<id>:onboarded), reopen with the ❓ button in the upper right corner.
// Do not import anything from core to avoid module loops.

interface Help {
  title: string;
  goal: string;
  keys: string[];
  tips: string[];
}

const HELP: Record<string, Help> = {
  '2048': {
    title: '2048 Merge',
    goal: 'Slide the tiles to merge two equal tiles into a double tile. Try to make the 2048 tile.',
    keys: ['Arrow keys / WASD or swipe on screen to slide the board.', 'Z: undo 1 step.', 'Pick a 4×4 or 5×5 board in the menu.'],
    tips: ['Keep the biggest tile in a corner and avoid sliding up and down repeatedly.', 'Each valid merge scores points; a new record earns extra XP.'],
  },
  basketball: {
    title: '3-Point Basketball',
    goal: 'Drag from the ball in the opposite direction and release to shoot within 60 seconds. Shots from outside the 3-point line score 3; a clean shot that misses the rim is a SWISH +1.',
    keys: ['Mouse or finger: press near the ball, drag opposite the shot direction, then release.', 'The predicted shot path shows right on the court.'],
    tips: ['Score in a row to build a COMBO — longer streaks score more.', 'A SWISH keeps the combo streak, so aim for clean shots.'],
  },
  boom: {
    title: 'Boom! Boom!',
    goal: 'Plant bombs to break wooden crates and defeat 3 AI opponents to win.',
    keys: ['WASD / arrow keys: move.', 'Space or Enter: place a bomb.', 'Pick up 5 power-ups that drop from wooden crates.', 'P / Esc: pause.'],
    tips: ['Place a bomb, then step away before it blows; bombs can chain.', 'Collect power-ups that add bombs and blast range to pressure opponents.'],
  },
  brick: {
    title: 'Brick Breaker',
    goal: 'Bounce the ball with the paddle to break all bricks across 5 stages. Tough bricks need several hits; steel bricks cannot be broken.',
    keys: ['Mouse / finger or ← →: move the paddle.', 'Space or click the court: launch the ball.', 'P / Esc: pause.'],
    tips: ['Catch falling items for multi-ball, long paddle, slow-mo or an extra life.', 'Center the paddle when the ball gets fast.'],
  },
  caro: {
    title: 'Gomoku 5-in-a-Row',
    goal: 'Line up 5 stones in a row on a 15×15 board to win.',
    keys: ['Tap or click an empty cell to place a stone.', 'Choose play vs AI or 2 players on one device in the menu.'],
    tips: ['Attack and block: block first when the AI has 4 in a row.', 'Create two 4-in-a-row threats at once to force a win.'],
  },
  chess: {
    title: 'Chess',
    goal: 'Checkmate the enemy king. Play an AI with 3 levels, pick White/Black and a Rapid 10 min or Blitz 3 min clock.',
    keys: ['Click a piece, then click the target square; lit dots are legal moves.', 'Includes hints, undo and a move list.', 'The game saves automatically to continue later.'],
    tips: ['Develop pieces to the center, keep your king safe and castle early.'],
  },
  dino: {
    title: 'Dino Dash',
    goal: 'Jump over cacti and dodge flying lizards as long as you can. Speed rises, and day turns to night at 700 points.',
    keys: ['Space / ↑ / tap: jump (hold to jump higher).', '↓ / hold tap: duck.', 'Press ↓ in mid-air to drop fast.', 'P: pause.'],
    tips: ['Short-hop single cacti and jump earlier for long clusters.'],
  },
  drift: {
    title: 'Drift Racing',
    goal: 'Run 3 laps through the yellow rings in order and drift longer for more points (combo up to ×5).',
    keys: ['W / ↑: ga · S / ↓: phanh.', 'A / D or ← / →: steer.', 'Space / Shift: handbrake to drift.', 'On touch: use the gas, brake, steer and handbrake buttons on screen.'],
    tips: ['Turn in early, ease the gas and pull the handbrake to slide the rear; non-stop drift multiplies the combo.', 'Avoid sliding onto the grass, or you lose speed.'],
  },
  flappy: {
    title: 'Flappy Flight',
    goal: 'Flap through the green pipes. More points mean tighter, faster pipes.',
    keys: ['Space / ↑ / W / tap: flap.', 'P: pause.'],
    tips: ['Flap steadily and keep the bird centered in the gap.'],
  },
  football: {
    title: 'Grass Soccer',
    goal: 'You control the Red Team 4v4 vs AI for 90 seconds. Score more goals than the opponent to win.',
    keys: ['WASD / arrow keys: move the player nearest the ball.', 'Space or J: kick the ball.', 'Touch: use the virtual buttons at bottom left.'],
    tips: ['Bring the player close to the ball, then kick toward a teammate to pass.', 'Shoot from distance whenever there is open space.'],
  },
  gta6: {
    title: 'GTA6: Neon City (2.5D)',
    goal: 'Open Neon City: take 2-leg delivery jobs to earn cash, drift cars and fight back at 1–5 star wanted level.',
    keys: ['WASD / arrow keys: on foot / drive.', 'J: shoot · F: enter / exit car · Space or Shift: handbrake drift.', 'C or V: switch camera.', 'On touch: use the on-screen buttons.'],
    tips: ['Park near the delivery point to get paid fast.', 'Avoid the cops at 1–2 stars before they surround you.'],
  },
  horror: {
    title: 'Light at the End',
    goal: 'Find all 3 Seals on each floor to open the exit, save flashlight battery and don’t let monsters touch you. A random maze with 3 floors.',
    keys: ['WASD / arrow keys: move.', 'Shift: sprint (costs stamina, makes noise).', 'E: open door / interact · Q: whisper the direction of the nearest Seal.', 'Esc: pause.'],
    tips: ['Monsters smell your footsteps — walk slowly when near them.', 'Go down a floor to regain 35% battery.'],
  },
  idle: {
    title: 'Idle Hero',
    goal: 'The hero attacks monsters automatically by DPS; farm gold for upgrades, climb endless floors and beat a boss every 10 floors.',
    keys: ['Click or Space: manual slash for extra damage.', 'Keys 1–4 or click a card: buy an upgrade.', 'Esc: main menu.'],
    tips: ['Buy Sharp Sword first for DPS, then Aura and Crown for gold.'],
  },
  ludo: {
    title: 'Ludo',
    goal: 'You are Red against 3 AI: roll the dice, leave home on a 6, capture enemy pieces and get all 4 horses home first.',
    keys: ['Space or the 🎲 button: roll the dice.', 'Click the piece you want to move (or pick from the move list).'],
    tips: ['A 6 gives an extra roll; keep a piece home to block when an opponent is about to finish.'],
  },
  mahjong: {
    title: 'Mahjong',
    goal: 'Match pairs of identical tiles and clear the board before time runs out.',
    keys: ['Tap or click 2 identical free tiles (not covered by another tile).'],
    tips: ['Clear the top layers first to expose tiles underneath.', 'A free tile has no tile blocking its left or right.'],
  },
  mecung: {
    title: 'Classic Maze',
    goal: 'Eat all the dots in the maze and avoid 4 ghosts. Eat a power pellet to turn ghosts blue and score 200–1600 combos.',
    keys: ['Arrow keys / WASD or touch D-pad: move.', 'P / Esc: pause.'],
    tips: ['Eat a power pellet when ghosts are close for high combo points.', 'Ghosts speed up each level — memorize the loops.'],
  },
  memory: {
    title: 'Memory Match',
    goal: 'Flip cards to find matching pairs. Consecutive matches multiply points; finishing fast earns a bonus.',
    keys: ['Tap or click a card to flip it.', 'Pick Easy 6 pairs, Normal 8 pairs or Hard 12 pairs in the menu.'],
    tips: ['Remember revealed card positions; match in a row to multiply score.'],
  },
  minesweeper: {
    title: 'Minesweeper',
    goal: 'Open all non-mine cells. The number shows mines in the 8 cells around it. The first open is always safe.',
    keys: ['Mouse / tap: open a cell.', 'Right-click or long press / flag button: flag.', 'Quick-open when enough flags are placed.'],
    tips: ['Count carefully before opening new cells; flag certain mines.'],
  },
  moba: {
    title: 'MOBA 3v3',
    goal: 'Push the lanes with 2 AI teammates and destroy enemy towers and base in a 3v3 arena.',
    keys: ['WASD / arrow keys / hold mouse: move.', 'Q W E R or click a button: abilities.', 'B: item shop · P: pause.'],
    tips: ['Retreat when low on HP; buy items in the shop to get stronger faster.'],
  },
  oanquan: {
    title: 'Mandarin Square Game',
    goal: 'Sow stones around the board, chain-capture mandarins and score 10-point captures; the higher score wins.',
    keys: ['Tap or click your cell, then pick a sowing direction.', 'H key: view detailed rules.'],
    tips: ['Pick cells with many stones for chain captures; watch what the AI is about to capture and block it.'],
  },
  pikachu: {
    title: 'Connect Pairs',
    goal: 'Connect two identical tiles with a path of at most 2 turns to clear them. Clear the board before time runs out.',
    keys: ['Tap / click 2 identical tiles in turn.', 'Use the Hint and Shuffle buttons when stuck.'],
    tips: ['Connect fast and in a row to multiply points; finishing early earns a speed bonus.'],
  },
  pong: {
    title: 'Table Tennis',
    goal: 'Get the ball past the AI paddle; first to 7 points wins. Rallies speed up the ball, and edge hits angle it sharply.',
    keys: ['1P: move mouse / touch or W/S, ↑/↓ to control the left paddle.', '2P: W/S for the left paddle, ↑/↓ for the right paddle.', 'Space / 1: play vs AI · 2: 2 players · P: pause.'],
    tips: ['Hit with the paddle edge to change direction unexpectedly.', 'When the ball gets fast, bring the paddle back to center.'],
  },
  pubg: {
    title: 'PUBG: Survival Battlefield',
    goal: 'Survive against 15 AI opponents, dodge the 5-phase zone and be the last one standing.',
    keys: ['WASD: move · Shift: sprint · C: crouch.', 'Mouse: aim · Space / click: shoot · R: reload · Q: switch weapon.', 'E/F: pick up items, heal · H: quick heal · P: pause.'],
    tips: ['Grab weapons, armor and scopes early; gunfire draws nearby AI.', 'Run into the zone before it closes.'],
  },
  rhythm: {
    title: 'Rhythm Beat',
    goal: 'Press the right key when a note hits the yellow line to score. Combos raise points, and Perfect timing earns a bonus.',
    keys: ['D F J K: 4 lanes.', 'Tap / click the matching lane on touch.', 'Enter / R: play again · Esc: menu.'],
    tips: ['Read notes one beat ahead; steady rhythm beats mashing fast.'],
  },
  roguelike: {
    title: 'Endless Arena',
    goal: 'The hero auto-shoots the nearest monster; you run to dodge, pull in XP gems and pick 1 of 3 upgrades on each level up. The longer you live, the higher your score.',
    keys: ['WASD / arrow keys: run.', 'Click or keys 1 / 2 / 3: pick an upgrade.', 'P: pause.'],
    tips: ['Keep distance from the crowd and favor projectile and damage upgrades when monsters swarm.', 'Bosses appear over time — save open space to dodge.'],
  },
  snake: {
    title: 'Neon Snake',
    goal: 'Eat apples to grow longer and score; don’t hit walls or your own tail. Includes ×5 combo, golden apples, portals and level obstacles.',
    keys: ['Arrow keys / WASD or swipe: change direction.', 'P or Esc: pause.'],
    tips: ['Eat quickly in a row to keep the ×5 combo.', 'Colored portals teleport you to the portal of the same color.'],
  },
  sokoban: {
    title: 'Sokoban',
    goal: 'Push every crate onto a target through 20 stages of rising difficulty. Fewer moves earn more stars.',
    keys: ['Arrow keys / WASD, mouse or swipe: move and push crates.', 'Z: unlimited undo · R: restart stage.'],
    tips: ['Never push a crate into a dead corner; plan the push order before moving.'],
  },
  space: {
    title: 'Space Shooter',
    goal: 'Pilot your ship to dodge and shoot down enemy ships. Each wave is larger and faster.',
    keys: ['A/D or ←/→: move · Space: shoot · B: use bomb.', 'On touch: drag sideways to move, tap to shoot.', 'P: pause · Esc: menu.'],
    tips: ['Use a bomb when many enemy ships surround you.'],
  },
  sudoku: {
    title: 'Sudoku',
    goal: 'Fill numbers 1–9 in the 9×9 board so each row, column and 3×3 box has no repeats. Random puzzle each game, 3 levels Easy/Normal/Hard, 3 hints and a Daily Challenge.',
    keys: ['Tap / click a cell, then press 1–9 (or type the number key).', 'Space / Backspace: clear number · P: pause.'],
    tips: ['Use the Hint button (3 left) when stuck.', 'Fill rows/columns with the most numbers first.'],
  },
  survival: {
    title: 'Free Fire: Survival Island',
    goal: 'Parachute onto the island, loot guns/armor and be the last survivor in the 5-phase zone against 15 opponents.',
    keys: ['WASD / mouse: pick landing spot · Space or click the map: jump.', 'WASD: move · mouse: aim · Space / click: shoot · Shift: run.', 'E: character skill · F: ice wall · P: pause.'],
    tips: ['Pick a landing spot with few enemies to loot safely.', 'Grab armor and helmet early; use the ice wall when under fire.'],
  },
  tank: {
    title: 'Tank Battle',
    goal: 'Pilot your tank and destroy 3 enemy tanks. Dodge shells, avoid walls and use firing angles.',
    keys: ['WASD: move · Space: shoot · P: pause · Esc: menu.', 'On touch: use the virtual pad at left and the fire button.'],
    tips: ['Fire from behind a wall, then back out; don’t stand still when shells fly in.'],
  },
  td: {
    title: 'Tower Defense',
    goal: 'Place towers on 12 stone pads to stop monsters on the trail and keep 20 lives through 10 waves (bosses on waves 5 and 10).',
    keys: ['Keys 1–3 or click a card: pick a tower type (Arrow, Fire Cannon, Ice).', 'Tap / click a stone pad to build; select a tower to upgrade or sell.', 'Space: start wave · Esc: main menu.'],
    tips: ['Place Ice towers at corners to hold monsters in Fire Cannon range; upgrade when you have gold.'],
  },
  tetris: {
    title: 'Tetris',
    goal: 'Stack blocks to fill horizontal rows and clear lines. Speed rises through 12 levels; clearing multiple lines and combos scores more.',
    keys: ['← → or A/D: move · ↓ / S: soft drop.', '↑ / X: rotate right · Z / Ctrl: rotate left.', 'Space: hard drop · C / Shift: hold piece · P / Esc: pause.'],
    tips: ['Keep one column open for a Tetris (clear 4 lines) for big points.', 'Use the hold slot to wait for an I piece.'],
  },
  thapcanh: {
    title: 'Watchtower',
    goal: 'Build and upgrade 5 tower types along the monster path to defend the base through 12 campaign stages with 3 bosses.',
    keys: ['Tap / click an empty ground tile to build a tower; select a tower to upgrade or sell.', 'Use 2 commander skills: Airstrike and Freeze.', 'Switch speed ×1/×2/×3 at the screen corner.'],
    tips: ['Ice towers slow monsters so Artillery and Fire towers can pile on damage.'],
  },
  vodai: {
    title: 'Fight Arena',
    goal: '1v1 fighting with 14 2D fighters: wear down your opponent’s HP each round. 4 AI levels including ASIA and a 2-player mode on one keyboard.',
    keys: ['A/D or ←/→: advance/retreat · W or ↑: jump · S or ↓: block.', 'F/J: punch · G/K: kick · H/L: special (needs meter) · R/U: throw · T/I: dash.', 'On touch: virtual buttons appear on screen.', 'Enter: start fight · Keys 1–4: pick difficulty · P: pause.'],
    tips: ['Block then counter fast; save meter for a special when the opponent is low on HP.'],
  },
  'warrior-h5': {
    title: 'Supreme Warrior H5',
    goal: 'Fast action RPG: 3-hit combo, i-frame dash, build meter for specials, clear 6 enemy waves and 2 bosses. Gold drops to upgrade weapons, armor and health potions.',
    keys: ['A/D or ←/→: move · W / ↑: jump · J or Space: basic attack.', 'K or Shift: dash (with i-frames) · Q: special when meter is full.', '1 / 2 / 3: choose upgrade · Space / Enter: next wave · P: pause.'],
    tips: ['Dash through boss attacks to dodge; hitting a boss to 50% HP enrages it.'],
  },
  warzone: {
    title: 'Warzone: Neon Battle',
    goal: 'Command the Blue soldier with 3 AI allies, capture 3 points A-B-C, and destroy Red tanks and HQ to win. You respawn 5 seconds after death.',
    keys: ['WASD / arrow keys: move · Mouse: aim · click or Space: shoot.', 'Q: switch weapon · J: throw grenade · F: enter / exit tank · Shift: sprint.', 'C / V: switch 5 camera views · R: reload · P: pause.'],
    tips: ['Hold points A-B-C so Red tickets drain; get in a tank to break barracks.', 'On touch: use virtual buttons and the 🎥 button to switch view.'],
  },
  whack: {
    title: 'Whack-a-Mole',
    goal: 'Moles pop out of 9 holes — hit faster for more points in 45 seconds. Golden mole = 50 points, consecutive hits multiply points.',
    keys: ['Mouse / tap: hit a mole, or Space to hit the selected hole.'],
    tips: ['A mole that hides or a missed swing breaks your streak.', 'Target golden moles first, but don’t break your streak with misses.'],
  },
  zombie: {
    title: 'Zombie Waves',
    goal: 'Survive 10 zombie waves. Each wave is bigger and faster; more kills mean a higher score.',
    keys: ['WASD / arrow keys: move.', 'Mouse: aim · hold mouse or Space: shoot.', 'Enter / R: play again · Esc: menu.'],
    tips: ['Back away while shooting to keep distance; don’t get surrounded.'],
  },
};

const INSTALLED = new Set<string>();

function lsGet<T>(k: string, def: T): T {
  try {
    const v = localStorage.getItem('gv:' + k);
    return v == null ? def : (JSON.parse(v) as T);
  } catch {
    return def;
  }
}
function lsSet(k: string, v: unknown) {
  try {
    localStorage.setItem('gv:' + k, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

function injectStyle() {
  if (document.getElementById('gv-pk-style')) return;
  const el = document.createElement('style');
  el.id = 'gv-pk-style';
  el.textContent = `
.gv-pk-mask{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(4,6,18,.72);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);font-family:'Be Vietnam Pro',system-ui,sans-serif;color:#eef1ff}
.gv-pk-mask.on{display:flex}
.gv-pk-panel{position:relative;width:min(620px,94vw);max-height:88vh;overflow:auto;box-sizing:border-box;padding:22px 24px 20px;border-radius:20px;background:linear-gradient(180deg,#141a3a,#0b0f24);border:1px solid rgba(140,165,255,.32);box-shadow:0 30px 90px rgba(0,0,0,.75),0 0 60px rgba(70,100,255,.22);text-align:left}
.gv-pk-panel h2{margin:2px 0 8px;font-size:clamp(20px,3.2vw,26px);font-weight:900;color:#ffe27a;line-height:1.2}
.gv-pk-kicker{font-size:11px;font-weight:800;letter-spacing:.14em;color:#8fa4ff}
.gv-pk-goal{margin:0 0 10px;font-size:14.5px;line-height:1.55;color:#e6ebff}
.gv-pk-best{display:inline-block;margin:0 0 12px;padding:5px 12px;border-radius:999px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.45);color:#ffe27a;font-size:13px;font-weight:700}
.gv-pk-h{margin:12px 0 6px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8fa4ff}
.gv-pk-panel ul{margin:0;padding-left:18px}
.gv-pk-panel li{font-size:13.5px;line-height:1.55;margin:0 0 4px;color:#dfe5ff}
.gv-pk-row{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 12px}
.gv-pk-tog{cursor:pointer;padding:8px 14px;border-radius:12px;border:1px solid rgba(140,165,255,.32);background:rgba(30,40,90,.6);color:#dfe5ff;font:700 13px 'Be Vietnam Pro',system-ui,sans-serif}
.gv-pk-tog.on{background:linear-gradient(180deg,#2c8f5a,#1d6b41);border-color:rgba(130,255,180,.45);color:#eafff2}
.gv-pk-start{cursor:pointer;width:100%;padding:13px 18px;border-radius:14px;border:0;background:linear-gradient(180deg,#ffb347,#ff6a3d);color:#fff;font:800 16px 'Be Vietnam Pro',system-ui,sans-serif;box-shadow:0 10px 26px rgba(255,110,50,.35)}
.gv-pk-start:active{transform:translateY(1px)}
.gv-pk-note{margin-top:10px;font-size:11.5px;color:#9aa6d6;text-align:center}
.gv-pk-x{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:10px;cursor:pointer;border:1px solid rgba(140,165,255,.3);background:rgba(12,16,36,.7);color:#dfe5ff;font-size:15px}
.gv-pk-fab{position:fixed;top:12px;right:12px;z-index:50;width:38px;height:38px;border-radius:12px;cursor:pointer;border:1px solid rgba(140,160,255,.25);background:rgba(12,16,36,.72);color:#dfe5ff;font-size:16px}
@media(max-width:560px){.gv-pk-panel{padding:18px 16px 16px;border-radius:16px}.gv-pk-panel li{font-size:13px}}
`;
  document.head.appendChild(el);
}

export function installPlaykit(id: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const help = HELP[id];
  if (!help || INSTALLED.has(id)) return;
  INSTALLED.add(id);
  injectStyle();

  const stats = lsGet<{ high?: Record<string, number> }>('stats', {});
  const best = Math.max(0, Math.floor(Number(stats.high?.[id] ?? 0) || 0));
  const soundOn = () => !lsGet<boolean>('muted', false);
  const hapticOn = () => lsGet<boolean>('haptic', true) !== false;

  const mask = document.createElement('div');
  mask.className = 'gv-pk-mask';
  mask.innerHTML = `
    <div class="gv-pk-panel" role="dialog" aria-modal="true" aria-label="Help and settings">
      <button type="button" class="gv-pk-x" aria-label="Close">✕</button>
      <div class="gv-pk-kicker">QUICK GUIDE</div>
      <h2></h2>
      <p class="gv-pk-goal"></p>
      ${best > 0 ? `<div class="gv-pk-best">🏆 Your best: ${best.toLocaleString('en-US')}</div>` : ''}
      <div class="gv-pk-h">Controls</div>
      <ul class="gv-pk-keys"></ul>
      <div class="gv-pk-h">Tips</div>
      <ul class="gv-pk-tips"></ul>
      <div class="gv-pk-h">Settings</div>
      <div class="gv-pk-row">
        <button type="button" class="gv-pk-tog gv-pk-snd"></button>
        <button type="button" class="gv-pk-tog gv-pk-hap"></button>
      </div>
      <button type="button" class="gv-pk-start">▶ Start playing</button>
      <div class="gv-pk-note">Reopen help &amp; settings anytime with the ❓ button at top right.</div>
    </div>`;
  mask.querySelector('h2')!.textContent = help.title;
  mask.querySelector('.gv-pk-goal')!.textContent = '🎯 ' + help.goal;
  const keysUl = mask.querySelector('.gv-pk-keys')!;
  for (const k of help.keys) {
    const li = document.createElement('li');
    li.textContent = k;
    keysUl.appendChild(li);
  }
  const tipsUl = mask.querySelector('.gv-pk-tips')!;
  for (const t of help.tips) {
    const li = document.createElement('li');
    li.textContent = t;
    tipsUl.appendChild(li);
  }
  const sndBtn = mask.querySelector<HTMLButtonElement>('.gv-pk-snd')!;
  const hapBtn = mask.querySelector<HTMLButtonElement>('.gv-pk-hap')!;
  const syncTog = () => {
    sndBtn.textContent = `🔊 Sound: ${soundOn() ? 'On' : 'Off'}`;
    sndBtn.classList.toggle('on', soundOn());
    hapBtn.textContent = `📳 Haptics: ${hapticOn() ? 'On' : 'Off'}`;
    hapBtn.classList.toggle('on', hapticOn());
  };
  syncTog();
  sndBtn.addEventListener('click', () => {
    const muted = !lsGet<boolean>('muted', false);
    lsSet('muted', muted);
    try {
      window.dispatchEvent(new CustomEvent('gv-sound', { detail: muted }));
    } catch {
      /* ignore */
    }
    if (!muted) {
      try {
        navigator.vibrate?.(8);
      } catch {
        /* ignore */
      }
    }
    syncTog();
  });
  hapBtn.addEventListener('click', () => {
    const on = !hapticOn();
    lsSet('haptic', on);
    if (on) {
      try {
        navigator.vibrate?.(20);
      } catch {
        /* ignore */
      }
    }
    syncTog();
  });

  let open = false;
  const keyGuard = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.type === 'keydown' && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
      return;
    }
    if (e.type === 'keydown' || e.type === 'keyup' || e.type === 'keypress') {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const ptrGuard = (e: Event) => {
    if (!open) return;
    const t = e.target as Node | null;
    const panel = mask.querySelector('.gv-pk-panel');
    if (t && panel && panel.contains(t)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  window.addEventListener('keydown', keyGuard, true);
  window.addEventListener('keyup', keyGuard, true);
  window.addEventListener('keypress', keyGuard, true);
  window.addEventListener('pointerdown', ptrGuard, true);
  window.addEventListener('pointerup', ptrGuard, true);

  function openPanel() {
    open = true;
    mask.classList.add('on');
    syncTog();
  }
  function close() {
    if (!open) return;
    open = false;
    mask.classList.remove('on');
    lsSet(id + ':onboarded', true);
  }
  mask.querySelector('.gv-pk-start')!.addEventListener('click', close);
  mask.querySelector('.gv-pk-x')!.addEventListener('click', close);
  mask.addEventListener('pointerdown', (e) => {
    if (e.target === mask) close();
  });
  document.body.appendChild(mask);

  setTimeout(() => {
    if (!lsGet<boolean>(id + ':onboarded', false)) openPanel();
    const corner = document.querySelector('.g-corner');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = 'Help & settings';
    btn.setAttribute('aria-label', 'Help and settings');
    btn.textContent = '❓';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPanel();
    });
    if (corner) corner.insertBefore(btn, corner.firstChild);
    else {
      btn.className = 'gv-pk-fab';
      document.body.appendChild(btn);
    }
  }, 150);
}
