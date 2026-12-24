# STUDIO_LOOP.md

ITERATION: 12

## Score Table (/10)
| Game | 2.5D Depth | Camera | Anime Art | Gameplay/Audio | Notes |
|---|---:|---:|---:|---:|---|
| moba | 9 | 9 | 9 | 8 | Hit-stop, heartbeat, camera zoom added |
| warrior-h5 | 9 | 9 | 9 | 8 | Boss patterns and combo exist |
| gta6 | 9 | 9 | 9 | 9 | Hit-stop, heartbeat, camera depth added |
| slingshot | 6 | 5 | 6 | 7 | New game: physics slingshot |
| pubg | 9 | 9 | 9 | 8 | Camera look-ahead, hit-stop, heartbeat added |
| survival | 9 | 9 | 9 | 8 | Camera look-ahead, hit-stop, heartbeat added |
| battleship | 6 | 5 | 6 | 7 | New game: naval combat vs AI |
| connect4 | 6 | 5 | 7 | 6 | QA pass, anime captains |
| dice | 5 | 4 | 6 | 6 | Complete pipeline |
| blackjack | 5 | 4 | 6 | 6 | Complete pipeline |
| horror | 9 | 9 | 9 | 7 | Battery beep, audio depth added |
| boom | 8 | 8 | 9 | 7 | Heartbeat, explosion audio depth |
| rhythm | 6 | 5 | 6 | 7 | New game: 4-lane rhythm |
| mahjong | 6 | 5 | 6 | 7 | New game: tile matching |
| sokoban | 7 | 6 | 7 | 7 | Anime import added |
| zombie | 6 | 5 | 6 | 7 | New game: wave survival |
| mecung | 6 | 5 | 7 | 7 | Player anime added |
| snake | 8 | 7 | 7 | 7 | Heartbeat, anime mascot |
| tetris | 8 | 7 | 7 | 7 | Heartbeat, anime mascot |
| memory | 7 | 6 | 7 | 6 | Anime mascot added |
| minesweeper | 8 | 7 | 8 | 7 | 2.5D stone tiles, vector bomb/flag, sapper anime |
| 2048 | 8 | 7 | 8 | 7 | 2.5D crystal tiles, number mage anime, camera shake |
| football | 8 | 7 | 8 | 8 | New game: 4v4 anime soccer, 2.5D pitch, camera follows ball |
| roguelike | 8 | 7 | 8 | 8 | New game: endless arena survivor, 7 upgrades, boss, cached arena layer |
| drift | 8 | 8 | 8 | 8 | New game: 3-lap drift circuit, stored track layer, drift combo, skid marks, minimap |
| basketball | 8 | 6 | 8 | 8 | New game: drag-to-shoot 2.5D arena, 3pt/swish/combo, 60s, sub-stepped physics |
| idle | 8 | 6 | 8 | 8 | New game: idle RPG, auto DPS + click, 4 upgrades, boss every 10 stages |
| caro | 8 | 7 | 8 | 7 | 2.5D wood-grain board, 3D stones with cast shadows, kỳ thủ anime |
| brick | 8 | 7 | 8 | 7 | 2.5D neon crystal bricks, extruded paddle, ball trail, hero anime |
| flappy | 7 | 6 | 7 | 7 | 2.5D pipes/caps with side faces, vines, rivets, anime pilot mascot/portrait |
| pikachu | 4 | 4 | 3 | 5 | Flat |
| sudoku | 4 | 4 | 3 | 5 | Flat |
| whack | 4 | 4 | 3 | 5 | Flat |
| pong | 4 | 4 | 3 | 5 | Flat |
| dino | 7 | 6 | 7 | 7 | Foreground parallax silhouettes, anime ranger mascot/portrait |
| chess | 6 | 5 | 4 | 7 | Board only |
| ludo | 5 | 4 | 4 | 6 | Flat |
| oanquan | 5 | 4 | 4 | 6 | Flat |
| thapcanh | 5 | 4 | 4 | 6 | Flat |

## Upgraded This Loop
- Upgraded weak games: flappy (2.5D pipes, anime pilot) and dino (foreground depth, anime ranger).
- Added 1 new game with full pipeline: idle (Anh Hùng Nhàn Rỗi).
- QA/build PASS for idle, flappy, dino, hub.

## Next Target
- 2 weak games: pikachu, sudoku (still 4/4/3/5), then whack/pong
- 1 new game: tower defense (Tháp Phòng Thủ)
- Then upgrade ludo AI and chess/oanquan materials.

## Loop 3 Notes
- Added blackjack (Xì Dách) complete pipeline.
- Blackjack QA PASS, tsc/test PASS.
- Next Target: pubg, survival deep camera/AI/audio; next new game: tower-defense.

## Loop 4 Notes
- Upgraded pubg and survival: camera look-ahead, hit-stop, low-HP heartbeat.
- Added battleship (Hải Chiến) complete pipeline: logic, tests, index, entry, html, registry, QA, cover.
- connect4 QA PASS, battleship QA PASS, pubg/survival QA PASS, tsc/build PASS.

## Loop 5 Notes
- Upgraded gta6 and moba: hit-stop, low-HP heartbeat, camera depth.
- Added slingshot (Pháo Đá) complete pipeline.
- QA PASS for gta6, moba, slingshot; tsc/build PASS.

## Loop 6 Notes
- Upgraded horror and boom: battery beep, low-life heartbeat, audio depth.
- Added rhythm (Nhạc Điệu) complete pipeline.
- QA PASS for horror, boom, rhythm; tsc/build PASS.

## Loop 7 Notes
- Upgraded snake and tetris: heartbeat, anime mascot.
- Added mahjong (Mạt Chược) complete pipeline.
- QA PASS for snake, tetris, mahjong; tsc/build PASS.

## Loop 8 Notes
- Upgraded memory and sokoban: anime mascot.
- Added zombie (Sóng Zombie) complete pipeline.
- QA PASS for memory, sokoban, zombie; tsc/build PASS.

## Loop 9 Notes
- Upgraded minesweeper: 2.5D stone tiles (lit top face, front face, contact shadow, rivets, sheen), vector bomb + waving flag, reveal pop animation, sapper anime mascot/portrait, Camera25D shake+roll, menu layout fixed (no text overlap).
- Upgraded 2048: extruded 2.5D crystal tiles with side face, glow/facets for 128+, sheen sweep, number mage anime mascot/portrait, Camera25D shake on merge, bloom tuned for readable tiles.
- Added football (Bóng Đá Sân Cỏ) full pipeline: logic.ts (4v4, AI, shots, goals, clock) + 12 unit tests, index.ts with 2.5D pitch/stadium/goals, anime players, camera follow/zoom/shake, procedural SFX, entry, html, registry, QA script, cover, standalone download.
- Checks: tsc PASS, vitest 38 files / 492 tests PASS, build PASS (public/downloads/bong-da.html), QA PASS for football, minesweeper, 2048, hub (fixed stale hub chip selector kinh-di -> arcade).

## Loop 10 Notes
- Upgraded caro: 2.5D wood-grain goban (front thickness, grain waves, knots, bevel), stones with cast shadows + pop, kỳ thủ anime mascot/portrait, Camera25D shake+roll.
- Upgraded brick: 2.5D neon crystal bricks (side face, glossy top, sheen, cracks, rivets, hp badge), extruded paddle with cast shadow, ball trail, hero anime mascot/portrait, camera shake on hits.
- Added roguelike (Đấu Trường Bất Tận) full pipeline: logic.ts (auto-fire, enemy chase, gems/XP, 7 upgrades, boss timer, score) + 13 unit tests, index.ts (cached 2.5D arena layer, rune circle, braziers, anime hero/monsters/boss, level-up card UI with keys 1/2/3, HUD, SFX), entry, html, registry, QA script, cover, standalone download.
- Perf note: arena is pre-rendered to an offscreen canvas and anime sprites use the sprite cache; headless software GL is still slow for every game (football/gta6 also WARN in perf probe), so QA game-clock advances slower than wall time.
- Checks: tsc PASS, vitest 39 files / 505 tests PASS, build PASS, QA PASS for roguelike, caro, brick, hub.

## Loop 11 Notes
- Added drift (Đua Xe Drift) full pipeline: logic.ts (wavy oval centerline, checkpoints, drift slip/grip physics, lap + 60fps-independent step, drift combo x5, banked score, raceScore) + 14 unit tests; index.ts with pre-rendered world layer (grass stripes, pond, trees/rocks, red/white curbs, checkered start line), 2.5D car (wheels, glass, stripes, spoiler, headlights, shadow), drift smoke particles, twin skid marks, Camera25D follow/look-ahead/zoom/shake clamped to world bounds, HUD (lap/time, drift score, speed arc), minimap panel, menu with anime driver Kaze, finish overlay, SFX; entry, drift.html, registry, QA script, cover, standalone download dua-xe-drift.html.
- Added basketball (Bóng Rổ 3 Điểm) full pipeline: logic.ts (gravity, rim circle + backboard collision, swish detection via rim-plane crossing, 2/3 points by spot, combo bonus, 60s timer, drag slingshot velocity, trajectory preview, reset to next spot) + 16 unit tests; index.ts with cached arena layer (crowd tiers, LED banner, spotlight beams, perspective wood floor, hoop pole/base), dynamic backboard/net/rim with net wave + rim shake, anime shooter Sora, ball with spin/shadow/trail, aim preview dots + make/miss ring, power arc, floating SWISH/COMBO texts, sub-stepped physics for low-fps machines, menu/finish overlays, SFX; entry, basketball.html, registry, QA script (added generic `drag` step to qa.mjs), cover, standalone download bong-ro-3-diem.html.
- Fixed drift visuals from QA review: curbs were fully cream because round line caps bulged the dashed white stroke (use butt cap for dashes), camera showed void at world edges (clamp camera to world), drift HUD panel overlapped corner buttons / text misaligned.
- Fixed basketball visuals from QA review: shooter/ball were floating above the court (moved spots onto the floor), combined the "3 ĐIỂM · KÉO BÓNG ĐỂ NÉM" label, rim gap/ball radius tuned so a centered 3-point arc is a clean swish, physics sub-stepping so headless low-fps keeps the same arc.
- Checks: tsc PASS, vitest 41 files / 535 tests PASS, build PASS (38 games, new downloads generated), QA PASS for drift, basketball, hub with 0 console errors. Headless game clock still runs slower than wall time, so QA basketball drag shots show the flight but the miss/reset cycle was verified by unit tests, not by a made basket in the browser.

## Loop 12 Notes
- Upgraded flappy (Vượt Chướng Ngại): pipes and caps now have 2.5D side faces, lit top face, rivets and climbing vines; added anime pilot "Bé Phi" on the menu (both sides), in the HUD chip portrait and on the result panel; menu title resized to fit the panel.
- Upgraded dino (Khủng Long Lướt Gió): added a fast foreground parallax layer (dark grass tufts and rock clusters) in front of the ground, and anime ranger "Kira" on the menu, HUD portrait and result panel.
- Added idle (Anh Hùng Nhàn Rỗi) full pipeline: logic.ts (auto DPS ticks with 0.25s crit rolls, manual click/crit, gold + crown multiplier, boss stage every 10 with higher hp/gold, 4 upgrades with growing cost, monster scaling, score) + 16 unit tests; index.ts with cached cavern layer (brick wall, gothic arches, pillars with vines, perspective floor, rune circle), animated torches, anime hero "Rin" vs monster presets/boss, slash arc, monster lunge/hit-flash/die fade, coin physics, damage floats, monster HP bar, 4 upgrade cards with hotkeys 1-4, HUD, menu, SFX; entry, idle.html, registry, QA script, cover, standalone download anh-hung-nhan-roi.html.
- QA fixes: torch flames were too narrow (looked like cones) and are now layered teardrop flames; flappy menu title overflow fixed.
- Checks: tsc PASS, vitest 42 files / 551 tests PASS, build PASS (39 games, new download generated), QA PASS for idle, flappy, dino, hub with 0 console errors; screenshots reviewed.
