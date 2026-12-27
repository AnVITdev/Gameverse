# EVAL-ROUND2 — vòng đánh giá & nâng cấp đợt 2026-12-26 (tối)

Bộ skill dùng: `game-loop` (vòng chơi → đánh giá → sửa → chạy lại), `game-feel` (rung, hạt, âm thanh, phản hồi),
`game-visuals` (chiều sâu 2.5D, ánh sáng, gradient), `web-game-playtest` (kiểm tra bằng trình duyệt thật).

## Đã sửa / nâng cấp trong vòng này

| Game | Lỗi luật / dang dở tìm thấy | Đã làm | Điểm cũ (2.5D/Cam/Art/Gameplay) | Điểm ước lượng mới |
|---|---|---|---|---:|
| fifteen | `isSolvable` sai công thức → ~50% đề không giải được; không có phím | Sửa công thức chuẩn 4×4 + seed tất định; bàn 2.5D, phím mũi tên, tính giờ + điểm, hạt | 4/4/3/5 | 7/6/7/8 |
| tictactoe | Chỉ chạm, chữ không dấu, máy yếu | 3 mức Dễ/Thường/Khó (minimax), phím mũi tên + 1–9, bàn 2.5D, chuỗi thắng, hạt | 4/4/3/5 | 7/6/7/8 |
| reflex | Hiển thị "Best: X ms" nhưng lưu điểm 1000−ms (sai đơn vị) | Lưu `reflex:bestms` riêng, hiện nhanh nhất/trung bình, đèn 2.5D, phím Space/Enter | 4/4/3/5 | 7/6/7/8 |
| guessnumber | Thiếu bàn phím số → điện thoại không nhập được; listener rò rỉ | Bàn phím số 0–9 / ⌫ / ✓, lịch sử đoán, dọn listener, 2.5D | 4/4/3/5 | 7/6/7/8 |
| hangman | Chỉ gõ phím → điện thoại không chơi được | Bàn phím A–Z trên màn hình, vẽ giá treo theo mạng, phím + chạm | 4/4/3/5 | 7/6/7/8 |
| mastermind | Ghim chỉ là số 0–5, không có phím | Ghim màu 2.5D, 6 màu, phím 1–6 + ←/→ + Enter, bảng phản hồi | 4/4/3/5 | 7/6/7/8 |
| simon | Không có phím, hiệu ứng phẳng | Phím 1–4, 4 nút phát sáng + âm theo màu, hạt, kỷ lục cấp | 4/4/3/5 | 7/6/7/8 |
| coinflip | Nhãn kết quả lẫn tiếng Anh "Tails" | Đồng xu 2.5D xoay lật, nhãn Sấp/Ngửa, phím S/N, hạt khi đúng | 4/4/3/5 | 7/6/7/8 |
| highlow | Không hiện kết quả ván vừa rồi (code chết) | Hiện lá trước/sau, đúng-sai, phím ↑/↓, bài 2.5D | 4/4/3/5 | 7/6/7/8 |
| crossyroad (Studio) | File bị ghi dở: chỉ còn 135 dòng, thiếu `_eagle_limit`, `_ensure_rows` và toàn bộ tick/vẽ | Viết hoàn thiện logic + vẽ 2.5D (xe, tàu, xe máy, sông + khúc gỗ, cây, đại bàng, 4 nhân vật, combo, 3 mạng) | — | 8/7/8/8 |

Kiểm thử: 42 test của 9 game web đạt; toàn bộ 61 tệp test web đạt; `tsc --noEmit` sạch;
34 game Studio chạy headless `--quit-after 90` đều exit 0, crossyroad chạy lại 150 khung không còn `SCRIPT ERROR`.

## Việc khác trong vòng

- Đủ 53/53 ảnh bìa trong `public/covers` (trước thiếu 13: warzone, tank, space, rps, coinflip, highlow, guessnumber, hangman, simon, fifteen, mastermind, tictactoe, reflex).
- Thể loại hub đổi sang tiếng Việt + 1 thanh điều hướng dính trên đầu trang (Tất cả / Nổi bật / Hành động / Arcade / Giải đố / Cờ & Bàn / Chiến thuật / Âm nhạc), bấm để lọc và cuộn tới khu, tự sáng theo khu đang xem.
- Xuất lại 53 tệp tải offline trong `public/downloads` từ mã nguồn mới nhất.
- Xuất lại Studio Web (34 game) vào `public/studio` và bản Windows vào `releases/`.

## Còn dưới 8 điểm (đề xuất vòng kế tiếp)

`chess`, `ludo`, `oanquan`, `thapcanh`, `rhythm`, `mahjong`, `zombie`, `mecung`, `whack`, `pong`
(các game này chơi được, không có lỗi chặn, nhưng độ sâu hình ảnh/âm thanh còn thấp so với mục tiêu 10/10).
Chưa chơi tay từng ván trên thiết bị thật; điểm mới là ước lượng sau thay đổi, chưa phải đo người chơi.
