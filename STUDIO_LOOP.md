# STUDIO_LOOP.md

ITERATION: 10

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
| caro | 8 | 7 | 8 | 7 | 2.5D wood-grain board, 3D stones with cast shadows, kỳ thủ anime |
| brick | 8 | 7 | 8 | 7 | 2.5D neon crystal bricks, extruded paddle, ball trail, hero anime |
| flappy | 4 | 4 | 3 | 5 | Flat |
| pikachu | 4 | 4 | 3 | 5 | Flat |
| sudoku | 4 | 4 | 3 | 5 | Flat |
| whack | 4 | 4 | 3 | 5 | Flat |
| pong | 4 | 4 | 3 | 5 | Flat |
| dino | 4 | 4 | 3 | 5 | Flat |
| chess | 6 | 5 | 4 | 7 | Board only |
| ludo | 5 | 4 | 4 | 6 | Flat |
| oanquan | 5 | 4 | 4 | 6 | Flat |
| thapcanh | 5 | 4 | 4 | 6 | Flat |

## Upgraded This Loop
- memory and sokoban visual depth upgrade.
- zombie complete pipeline added.
- QA/build PASS for memory, sokoban, zombie.

## Next Target
- 2 weak games: flappy, dino (still 4/4/3/5)
- 1 new game: drift racing (Đua Xe Drift) or idle RPG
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
