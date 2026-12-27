# EVAL-ROUND4 — Thêm mức độ ASIA

Ngày: 2026-12-26. Mục tiêu: thêm mức độ khó "ASIA" (cực khó) cho các game có chọn độ khó.

| Game | Mức thường | Mức ASIA |
|---|---|---|
| Cờ 3×3 (`tictactoe`) | Dễ / Thường / Khó | Máy đi trước (chiếm ô giữa) + chơi hoàn hảo (minimax) |
| Bóng Bàn (`pong`) | Dễ / Thường / Khó | Tốc độ 820, sai số 0 |
| Đấu Xe Tăng (`tank`) | Dễ / Thường / Khó | Tốc độ 320, sai số 0, tầm bắn 950 |
| Sudoku (`sudoku`) | Dễ 40 / Thường 32 / Khó 26 ô | 22 ô cho sẵn, điểm cơ bản 3000, kỷ lục riêng |
| Dò Mìn (`minesweeper`) | 9×9 / 16×16 / 30×16 | 30×20 · 145 mìn, kỷ lục riêng |
| Cờ Vua (`chess`) | depth 1 / 2 / 3 | depth 4, không nhiễu (đo ~0,8–1,1 giây/nước ở khai cuộc) |
| Ô Ăn Quan (`oanquan`) | Dễ / Khó (depth 3) | Minimax depth 4 |
| Trí Nhớ (`memory`) | 6 / 8 / 12 cặp | 14 cặp (thêm 2 biểu tượng), kỷ lục riêng |
| Kết Nối (`pikachu`) | 6×10 / 8×12 / 10×14 | 12×16, 3 lần xáo trộn, 2 gợi ý, kỷ lục riêng |

## Thay đổi
- logic.ts của 9 game: thêm id `asia` vào union type + bảng độ khó.
- index.ts: thêm nút ASIA, sắp lại hàng nút cho đủ 4 mức, nới phím số 1–4, sửa nhãn màu/điểm.
- `memory/index.ts`: dời linh vật để không che nút ASIA.
- Test: cập nhật `tests/pong.test.ts`, `tests/memory.test.ts` cho danh sách 4 mức.
- Xuất lại bản web/tải/dist bằng `npm run build`.

## Kiểm tra
- `npx tsc --noEmit`: sạch.
- `npx vitest run`: 61 tệp / 686 test đạt.
- QA Playwright offline: 8 game (pong, tank, sudoku, minesweeper, chess, oanquan, memory, pikachu) → `QA PASS`, `errors=0`; đã xem ảnh menu thấy nút ASIA hiển thị đúng. `tictactoe` chưa có kịch bản trong `scripts/qa.mjs` (lỗi cũ `SCRIPTS[id] is not iterable`).
- Chưa chơi tay từng mức ASIA trên thiết bị thật.
