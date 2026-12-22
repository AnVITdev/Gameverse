# STUDIO_STATE — GameVerse

- **Cập nhật:** 2026-12-22 (Giờ 2)
- **Phase:** Giờ 2 — Flagship #2 `moba` PLAYABLE (WIP nâng cấp)
- **Tổng số game:** 20 (19 cũ + `moba` mới)
- **Nguồn dữ liệu game:** `src/registry/games.json` (Hub, Vite, standalone, QA, make-bg đều đọc từ đây)
- **Kiểm định gần nhất:** `tsc` PASS | `vitest` 21 file / 274 test PASS | `build` PASS | `qa` hub + moba + offline PASS

## 5 Flagship

| id | trạng thái | ghi chú |
|---|---|---|
| `freefire` (`survival`) | PLAYABLE (bản cũ) | Chưa nâng cấp theo chuẩn Free Fire |
| `moba` | PLAYABLE | 3 lane, 12 trụ, 2 nhà chính, lính wave 20s, 4 bãi rừng (2 bùa), 3 tướng Q/W/E/R, AI đẩy đường/farm/rút lui, shop 4 món, minimap, K/D/A, kill-feed, pause |
| `warrior-h5` | TODO | |
| `pubg` | TODO | |
| `gta6` | TODO | |

## Bước tiếp theo
1. Nâng cấp `survival` → `freefire` (nhảy dù, loot bậc, giáp/mũ, bo nhiều pha, kỹ năng nhân vật, AI tốt hơn).
2. Xây `warrior-h5` vertical slice + unit test.
