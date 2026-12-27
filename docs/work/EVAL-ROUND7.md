# EVAL-ROUND7 — Hải Trình Huyền Thoại (haitrinh)

## Mục tiêu
Tạo game web flagship mới "Hải Trình Huyền Thoại" (`haitrinh`, `dir: "flagship"`): phiêu lưu biển cả 2.5D top-down trên canvas, đồ họa nâng cao, chơi được bằng bàn phím + chuột + cảm ứng, có 100 tính năng thật kèm Bách Khoa.

## Nội dung đã làm
- Lõi luật chơi `apps/web/src/games/flagship/haitrinh/logic.ts`: thế giới 6000×6000, 12 đảo theo biome, 8 mặt hàng thương mại cung/cầu, 4 hướng nâng cấp tàu (5 cấp), thủy thủ, lương thực/gỗ, tiệm rượu tin đồn, bảng treo thưởng, câu cá 12 loài, 6 cổ vật mở kỹ năng (Bão Đạn, Xoáy Nước, sửa tàu...), hải tặc/tàu ma/thợ săn/tàu buôn/cá mập/xúc tu/Thuyền Trưởng Bóng Đêm, 5 kiểu thời tiết + ngày đêm, chu kỳ nhiệm vụ, Kraken 2 pha, hàng ngày, lưu/tải bản lưu, 100 tính năng trong `FEATURES`.
- Giao diện + renderer `apps/web/src/games/flagship/haitrinh/index.ts`: vẽ biển nhiều lớp, đảo, tàu, sóng/lửa/khói/mưa/sét, minimap, HUD, menu, hải đồ đặt mốc, cảng 4 tab (Chợ/Xưởng/Quán/Thưởng), Bách Khoa 7 nhóm, tạm dừng, cài đặt (âm thanh, rung màn hình, giảm hiệu ứng, hậu kỳ), màn kết thúc thắng/thua, bộ nút chạm tự vẽ trên canvas (bỏ D-pad DOM của engine để tránh chồng nút).
- Điều khiển: W/S/↑↓ hoặc ▲▼ ga, A/D/←→ lái, Shift căng buồm, X thả neo, Space bắn tự ngắm, click biển bắn theo hướng, Q Bão Đạn, T Xoáy Nước, R sửa tàu, E tương tác, B hải đồ, C bách khoa, P/Esc tạm dừng.
- Trang game + đăng ký: `apps/web/haitrinh.html`, `apps/web/src/entries/haitrinh.ts`, thêm vào `apps/web/src/registry/games.json`.
- Ảnh bìa: thêm mẫu `haitrinh` trong `apps/web/scripts/make-covers.mjs` → `apps/web/public/covers/haitrinh.jpg`.
- Bản offline: `apps/web/scripts/standalone.mjs` nhận tham số lọc id → `apps/web/public/downloads/hai-trinh-huyen-thoai.html`.
- QA: thêm kịch bản `haitrinh` (desktop) và touch vào `apps/web/scripts/qa.mjs`.

## Kiểm thử
- `npx tsc --noEmit` (trong `apps/web`): sạch lỗi.
- `npx vitest run tests/haitrinh.test.ts`: 1 tệp, 29/29 test pass.
- QA Playwright với vite dev: `QA_ONLY=haitrinh node scripts/qa.mjs` → ok, 0 lỗi console/pageerror, gl=on.
- QA cảm ứng: `--touch` → ok, `coarse=true`, 0 lỗi.
- QA offline: `--offline` và `--offline --touch` trên bản tải rời → ok.
- Đã xem ảnh chụp menu, play, chợ, xưởng, quán, thưởng, bách khoa, hải đồ, tạm dừng, cài đặt, cảm ứng và màn thắng (nạp bản lưu thử phase `win`): sửa chồng chữ tiêu đề thẻ nâng cấp, tràn chữ ở quán rượu, thẻ treo thưởng lệch phải, nhãn tab bách khoa cuối bị cắt, dòng thống kê màn thắng bị chồng.

## Giới hạn
- Chưa chạy `npm run build` toàn bộ (theo quy ước không build cả dự án chỉ để thử một game); `haitrinh.html` tự vào input build qua `games.json`.
- Chưa chạy trên điện thoại thật hay Windows native; mới kiểm tra bằng Chromium giả lập cảm ứng.
- Màn thua (phase `dead`) dùng chung `drawDone` với màn thắng nhưng chưa chụp riêng.

## Bổ sung 2026-12-27 — Tài nguyên đồ họa miễn phí + chuyển động
- Nguồn: 5 bộ tài nguyên **CC0 1.0 của Kenney (kenney.nl)** — Pirate Pack (tàu top-down), Fish Pack (cá/bong bóng/đá), Foliage Pack (cây, bụi, hoa, đá tuyết), Tower Defense Top-Down (đá/bụi), Particle Pack (khói, lửa, tia lửa, xoáy nước). Không cần mạng, không thêm thư viện.
- Tệp mới `apps/web/src/games/flagship/haitrinh/sprites.ts`: atlas PNG 1024×1313 (125 khung, ~410 KB) nhúng dạng data URL + bảng toạ độ `FRAMES`, đầu tệp ghi rõ nguồn/giấy phép CC0.
- `apps/web/src/games/flagship/haitrinh/index.ts`:
  - Nạp atlas bất đồng bộ một lần; mọi chỗ vẽ sprite đều tự lùi về hình vẽ thủ tục nếu atlas chưa sẵn sàng (không ảnh hưởng luật chơi).
  - Cây cối/bụi/hoa/đá trang trí 12 đảo theo biome (tuyết, núi lửa, hoang mạc, phế tích, trăng, san hô, hải tặc, sương mù, rừng rậm, cảng): cây có bóng đổ, nghiêng/lắc theo gió (2 tần số + pha riêng), lật ngẫu nhiên; đá trôi có nhún sóng, đá dung nham có quầng phát sáng theo nhịp; băng trôi dùng sprite đá băng.
  - Tàu (người chơi, tàu buôn, cướp, chiến thuyền, tàu ma, thợ săn, Thuyền Trưởng Bóng Đêm) vẽ bằng sprite Kenney kèm nhún sóng, lắc dọc, sóng đuôi, sóng mũi, vòng neo, hào quang ban đêm, tàu ma mờ ảo; cá mập vẫn vẽ thủ tục.
  - Điểm câu cá: 3 cá sprite bơi lượn quanh (hướng/lật theo vận tốc, vẫy thân), cá nhảy khỏi mặt nước theo chu kỳ kèm gợn sóng, bong bóng nổi, biểu tượng điểm câu thay bằng sprite cá theo biome.
  - Hiệu ứng hạt sprite mới (`g.fx`, `spawnFx`/`updateFx`/`drawFxList`): nòng pháo, khói, tia lửa, lửa, sao, vòng sáng, xoáy nước cho bắn/va chạm/chìm tàu/rương báu/cổ vật/cá cắn–cá thoát/kỹ năng/lên cấp/nhiệm vụ/đổ bộ/sét/trùm/Kraken; khói tím quanh Kraken; bọt nước/khói đuôi khi chạy nhanh.
- `apps/web/public/downloads/hai-trinh-huyen-thoai.html` được build lại (742 KB) để bản tải offline có đủ atlas.
- Kiểm thử lại: `npx tsc --noEmit` sạch; `npx vitest run tests/haitrinh.test.ts` 29/29; QA `haitrinh` desktop, `--touch`, `--offline`, `--offline --touch` đều PASS, `errors=0`, `gl=on`; chụp thêm 12 đảo theo biome bằng bản lưu thử (0 lỗi console) để soát sprite cây/đá/tàu/cá.
