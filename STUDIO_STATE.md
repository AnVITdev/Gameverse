# STUDIO_STATE — GameVerse

- **Cập nhật:** 2026-12-22 (Giờ 1)
- **Phase:** Giờ 1 — Nền móng Công ty & Kiến trúc Y8 (WIP)
- **Tổng số game:** 19 (baseline xanh)
- **Nguồn dữ liệu game:** `src/registry/games.json` (Hub, Vite, standalone, QA, make-bg đều đọc từ đây)
- **Kiểm định baseline:** `tsc` PASS | `vitest` 20 file / 262 test PASS | `build` PASS | `qa` hub + 19 offline PASS

## 5 Flagship

| id | trạng thái | ghi chú |
|---|---|---|
| `freefire` (`survival`) | PLAYABLE (bản cũ) | Chưa nâng cấp theo chuẩn Free Fire |
| `moba` | TODO | |
| `warrior-h5` | TODO | |
| `pubg` | TODO | |
| `gta6` | TODO | |

## Bước tiếp theo
1. Nâng cấp `survival` → `freefire` (nhảy dù, loot bậc, giáp/mũ, bo nhiều pha, kỹ năng nhân vật, AI tốt hơn).
2. Xây `moba` vertical slice + unit test.
