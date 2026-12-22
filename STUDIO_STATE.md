# STUDIO_STATE — GameVerse

- **Cập nhật:** 2026-12-22 (Giờ 3)
- **Phase:** Giờ 3 — Flagship #1 `freefire` PLAYABLE · Flagship #2 `moba` PLAYABLE · bắt đầu Flagship #3 `warrior-h5`
- **Tổng số game:** 20 (19 cũ + `moba` mới)
- **Nguồn dữ liệu game:** `src/registry/games.json` (Hub, Vite, standalone, QA, make-bg đều đọc từ đây)
- **Kiểm định gần nhất:** `tsc` PASS | `vitest` 21 file / 287 test PASS | `build` PASS | `qa` hub + survival PASS (0 console error)

## 5 Flagship

| id | trạng thái | ghi chú |
|---|---|---|
| `freefire` (`survival`) | PLAYABLE | 16 đấu thủ, nhảy dù chọn điểm đáp, loot 46+ món (súng 4 bậc, giáp 3 bậc, mũ 3 bậc, thuốc, tường băng), 3 nhân vật (Alok/Kelly/Chrono) có kỹ năng chủ động, 18 nhà che đạn, máy biết nhặt đồ và né bo, bo 5 pha, minimap, kill-feed, 27 test |
| `moba` | PLAYABLE | 3 lane, 12 trụ, 2 nhà chính, lính wave 20s, 4 bãi rừng (2 bùa), 3 tướng Q/W/E/R, AI đẩy đường/farm/rút lui, shop 4 món, minimap, K/D/A, kill-feed, pause, 12 test |
| `warrior-h5` | TODO | Đang làm vertical slice |
| `pubg` | TODO | |
| `gta6` | TODO | |

## Bước tiếp theo
1. Xây `warrior-h5` vertical slice (combo, dash i-frame, nộ khí/ulti, boss pattern, nâng cấp, rớt đồ, lưu tiến trình) + unit test + QA.
2. `pubg` (bản đồ địa hình, đạn đạo/recoil/spread, phụ kiện súng, stamina, AI nghe tiếng súng).
3. `gta6` (thành phố chunk, ngày/đêm neon, giao thông, lái xe drift, Wanted 1–5, nhiệm vụ, minimap).
