# STUDIO_BACKLOG — GameVerse (P0 → P3)

## P0 — Kiến trúc & Nền móng
- [x] Khởi tạo STUDIO_STATE / BACKLOG / LOG / BLOCKERS
- [x] Audit `tsc` + `vitest` baseline (262 test PASS)
- [x] Game Registry tập trung `src/registry/games.json` + `src/registry/index.ts`
- [x] Hub data-driven: tìm kiếm, lọc thể loại, sắp xếp, yêu thích (`gv:fav`), vừa chơi, thống kê
- [x] Vite build / standalone / QA / make-bg đọc từ Registry
- [ ] Template engine `src/engine/templates/` cho dây chuyền game mới
- [ ] Daily challenge chung trên Hub

## P1 — 5 Flagship
- [x] `freefire` (nâng cấp `survival`): 16 đấu thủ, nhảy dù, loot bậc, giáp/mũ, tường băng, bo 5 pha, 3 nhân vật có kỹ năng, AI nhặt đồ, nhà che đạn, minimap, kill-feed + 27 test (PLAYABLE)
- [x] `moba`: 3 lane, trụ, nhà chính, lính, rừng/bùa, 3 tướng Q/W/E/R, AI, trang bị, minimap + 12 test (PLAYABLE)
- [ ] `moba` P2: thêm tướng thứ 4, cơ chế hồi sinh trụ phụ, thông báo rung màn khi bị đánh
- [x] `warrior-h5`: combo 3 đòn, dash i-frame, nộ khí/ulti, 6 đợt + 2 boss pattern, nâng cấp, rớt đồ, bậc chiến binh, lưu tiến trình + 24 test (PLAYABLE)
- [x] `pubg`: bản đồ 4 vùng địa hình, đạn đạo/tốc độ/tầm/độ giật/độ toả, 4 phụ kiện súng, nạp/đổi súng, stamina chạy nước rút, bo 5 pha, AI nghe tiếng súng/tìm chỗ nấp/hồi máu, minimap ping, kill-feed + 32 test (PLAYABLE)
- [x] `gta6` (Neon City): thành phố mở 2000m 16 ô phố, sông ven bờ, ngày/đêm neon 150s, giao thông 10 xe + 22 người đi bộ, đi bộ/lên xuống xe, lái xe drift + đèn pha, truy nã 1–5 sao (15 cảnh sát, còi hú, mất dấu 14s giảm sao), xe nổ & hồi sau 6s, nhiệm vụ giao hàng 2 chặng có thưởng, minimap, kỷ lục tiền mặt + 34 test (PLAYABLE)

## P2 — Dây chuyền Casual (mục tiêu +6–12 game)
- [ ] Tower defense
- [ ] Roguelike mini
- [ ] Drifting
- [ ] Zombie wave
- [ ] Rhythm
- [ ] Slingshot
- [ ] Blackjack / Cards
- [ ] Connect-4
- [ ] Battleship
- [ ] Mahjong

## P3 — Nâng cấp 19 game cũ & QA
- [x] Nâng cấp đồ họa toàn cục: auto post-FX (bloom/chromatic/vignette) cho mọi game, nền aurora + khung glow cho trang game, hero hub có quầng sáng + tia lướt
- [x] Nâng cảnh MOBA: cỏ mảng, sông có sóng, đường đất, rune nhà chính, tháp pha lê, bãi quái, bóng đổ lính/tướng
- [x] Tối ưu: cache nền tĩnh PUBG/MOBA vào canvas phụ + `scripts/perf.mjs` đo chi phí mỗi khung hình
- [ ] Rà soát Playwright QA toàn bộ game online
- [ ] Thêm touch controls cho game thiếu
- [ ] Tối ưu FPS các game nhiều hạt (boom, horror)
