# STUDIO_STATE — GameVerse

- **Cập nhật:** 2026-12-23 (Giờ 3)
- **Phase:** Giờ 3 — 3/5 Flagship PLAYABLE (`freefire`, `moba`, `warrior-h5`); tiếp theo `pubg`
- **Tổng số game:** 21 (19 cũ + `moba` + `warrior-h5`)
- **Nguồn dữ liệu game:** `src/registry/games.json` (Hub, Vite, standalone, QA, make-bg đều đọc từ đây)
- **Kiểm định gần nhất:** `tsc` PASS | `vitest` 22 file / 311 test PASS | `build` PASS | `qa` hub + warrior-h5 + offline warrior-h5 PASS (0 console error)

## 5 Flagship

| id | trạng thái | ghi chú |
|---|---|---|
| `freefire` (`survival`) | PLAYABLE | 16 đấu thủ, nhảy dù chọn điểm đáp, loot 46+ món (súng 4 bậc, giáp 3 bậc, mũ 3 bậc, thuốc, tường băng), 3 nhân vật (Alok/Kelly/Chrono) có kỹ năng chủ động, 18 nhà che đạn, máy biết nhặt đồ và né bo, bo 5 pha, minimap, kill-feed, 27 test |
| `moba` | PLAYABLE | 3 lane, 12 trụ, 2 nhà chính, lính wave 20s, 4 bãi rừng (2 bùa), 3 tướng Q/W/E/R, AI đẩy đường/farm/rút lui, shop 4 món, minimap, K/D/A, kill-feed, pause, 12 test |
| `warrior-h5` | PLAYABLE | Action RPG 6 đợt, 2 boss (đập đất → lao húc → gọi đệ, nổi giận 50% máu), combo 3 đòn (đòn 3 choáng + hit-stop + rung màn), lướt i-frame, nộ khí + tuyệt kỹ Q, rớt vàng/máu/nộ, 3 nâng cấp, bậc chiến binh 1–8, lưu/tiếp tục tiến trình, nút cảm ứng, 24 test |
| `pubg` | TODO | |
| `gta6` | TODO | |

## Bước tiếp theo
1. `pubg`: bản đồ vùng địa hình, đạn đạo/recoil/spread, phụ kiện súng, stamina, AI nghe tiếng súng.
2. `gta6`: thành phố chunk, ngày/đêm neon, giao thông, lái xe drift, Wanted 1–5, nhiệm vụ, minimap.
3. Template engine `src/engine/templates/` + lô game casual mới; daily challenge trên Hub.
