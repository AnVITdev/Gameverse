# EVAL-ROUND3 — vòng 2026-12-26 (khuya): sửa mờ hình + thay ảnh nền sai + nâng 4 game yếu

## 1. Lỗi "đồ họa chung làm mờ cả game"
- `apps/web/src/engine/core.ts`: bỏ hẳn lớp hậu kỳ WebGL tự động (`AUTO_FX`) mà `makeStage` từng bật cho mọi game chưa tự gọi `postFX`. Lớp phủ bloom/chroma/scan này làm cả khung hình bị mờ, nhiều game không nhìn rõ. Game nào muốn hiệu ứng thì vẫn tự gọi `postFX()` như cũ.
- `engine/fx.ts` không đổi; các game gọi `grain(ctx, W, H, t, 0.3–1)` (alpha quá lớn, nhiễu dày) đã hạ về `0.07` ở 30 tệp game.

## 2. Ảnh bìa / ảnh nền dùng chung bị sai
- 9 game (`battleship, blackjack, connect4, dice, mahjong, rhythm, slingshot, whack, zombie`) đang dùng chung đúng một ảnh bìa đập chuột; `memory` dùng ảnh của `snake`. Vì `bg.ts` sinh từ ảnh bìa nên nền trong game cũng sai theo.
- Đã thêm mẫu bìa riêng vào `scripts/make-covers.mjs` cho 10 game trên rồi sinh lại `public/covers/*.jpg` và `src/games/**/bg.ts` bằng script (không sửa tay).

## 3. Nâng cấp game
| Game | Đã làm | Điểm ước lượng trước → sau |
|---|---|---|
| mahjong | Viết lại màn chơi: 144 quân 3D đúng mặt quân (văn/đồng/sách/chữ), bàn căn giữa, HUD không đè lên quân, combo, đồng hồ báo đỏ khi gần hết, nút Gợi ý (H) và Xáo trộn (S, 3 lần) có logic `findHint`/`shuffleBoard`, màn kết quả + phím Enter/R/Esc | 5 → 8 |
| rhythm | Viết lại giao diện: sân khấu neon 4 làn, phím D F J K và chạm làn, sáng làn theo nhịp, hạt + chữ PERFECT/GOOD/MISS, thanh sinh lực, tiến độ bài, combo, màn kết quả có độ chính xác | 4 → 8 |
| zombie | Viết lại phần vẽ/điều khiển: sân 800×600 phóng 1.2× vào màn, zombie có thân/tay/mắt đỏ/thanh máu, nhân vật anime, đèn pin theo hướng ngắm, tia đạn, lửa đầu nòng, hạt máu + điểm bay, tâm ngắm, băng "ĐỢT n", thanh HP, viền đỏ khi bị cắn | 5 → 8 |
| thapcanh | Sửa bố cục bảng phải bị tràn/cắt: nút tốc độ + tạm dừng gọn 1 hàng, thẻ tháp cắt chữ theo bề rộng, khung thông tin + gọi đợt nằm trong màn, dòng hướng dẫn chuyển xuống dưới bản đồ | 6 → 7.5 |

## 4. Kiểm tra
- `npx tsc --noEmit`: sạch.
- `npm test`: 61 tệp / 686 test đạt.
- `npm run build`: sinh lại 53 tệp tải offline trong `public/downloads` + `dist/`.
- QA Playwright (`scripts/qa.mjs --offline`) cho 11 game vừa sửa: tất cả `errors=0`, `QA PASS`; đã xem ảnh chụp `rhythm-play`, `mahjong-play`, `zombie-play`, `thapcanh-play`, `oanquan-play`, `chess-pvp`, `ludo-play`, `pong-play`… để chỉnh bố cục.
- Chưa chơi tay trên thiết bị thật; điểm mới là ước lượng sau thay đổi.

## 5. Còn lại cho vòng sau (chưa đạt 10/10 toàn bộ)
- Các game web còn dưới 8 theo ước lượng: `pong` (7.5), `whack` (7.5), `oanquan` (8), `chess` (8), `ludo` (8), `mecung` (8), `thapcanh` (7.5).
- 20 game Studio mới (W1) mới chỉ kiểm headless; chưa có bản đánh giá lại theo 4 tiêu chí sau vòng này.
- Chưa có subagent viết mã trong phiên (chỉ có `researcher-web`), nên mỗi vòng chỉ sửa được số lượng game giới hạn.
