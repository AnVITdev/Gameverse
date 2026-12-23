# STUDIO_STATE — GameVerse

- **Cập nhật:** 2026-12-23 (Giờ 3)
- **Phase:** Giờ 3 — 4/5 Flagship PLAYABLE (`freefire`, `moba`, `warrior-h5`, `pubg`); tiếp theo `gta6`
- **Tổng số game:** 22 (19 cũ + `moba` + `warrior-h5` + `pubg`)
- **Nguồn dữ liệu game:** `src/registry/games.json` (Hub, Vite, standalone, QA, make-bg đều đọc từ đây)
- **Kiểm định gần nhất:** `tsc` PASS | `vitest` 23 file / 343 test PASS | `build` PASS | `qa` hub + pubg + offline pubg PASS (0 console error)

## 5 Flagship

| id | trạng thái | ghi chú |
|---|---|---|
| `freefire` (`survival`) | PLAYABLE | 16 đấu thủ, nhảy dù chọn điểm đáp, loot 46+ món (súng 4 bậc, giáp 3 bậc, mũ 3 bậc, thuốc, tường băng), 3 nhân vật (Alok/Kelly/Chrono) có kỹ năng chủ động, 18 nhà che đạn, máy biết nhặt đồ và né bo, bo 5 pha, minimap, kill-feed, 27 test |
| `moba` | PLAYABLE | 3 lane, 12 trụ, 2 nhà chính, lính wave 20s, 4 bãi rừng (2 bùa), 3 tướng Q/W/E/R, AI đẩy đường/farm/rút lui, shop 4 món, minimap, K/D/A, kill-feed, pause, 12 test |
| `warrior-h5` | PLAYABLE | Action RPG 6 đợt, 2 boss (đập đất → lao húc → gọi đệ, nổi giận 50% máu), combo 3 đòn (đòn 3 choáng + hit-stop + rung màn), lướt i-frame, nộ khí + tuyệt kỹ Q, rớt vàng/máu/nộ, 3 nâng cấp, bậc chiến binh 1–8, lưu/tiếp tục tiến trình, nút cảm ứng, 24 test |
| `pubg` | PLAYABLE | Battle royale top-down, bản đồ 2400m 4 vùng (Khu Phố Cổ, Kho Vũ Khí, đường mòn, đồng cỏ), 47 vật cản (nhà/thùng/đá/cây), 5 súng đạn đạo (tốc độ/tầm/độ giật/độ toả, súng săn 8 mảnh), 4 phụ kiện (ống ngắm, giảm thanh, băng mở rộng, báng súng), loot 47 món, nạp/đổi súng, stamina chạy nước rút, cúi, băng cứu thương, bo 5 pha, 15 AI nghe tiếng súng → hunt/cover/heal/rotate/fight, minimap ping + kill-feed, nút cảm ứng, 32 test |
| `gta6` | TODO | |

## Bước tiếp theo
1. `gta6`: thành phố chunk, ngày/đêm neon, giao thông, lái xe drift, Wanted 1–5, nhiệm vụ, minimap.
2. Template engine `src/engine/templates/` + lô game casual mới; daily challenge trên Hub.
3. P2/P3: tướng thứ 4 cho `moba`, joystick cảm ứng cho `freefire`, rà QA toàn bộ game.
