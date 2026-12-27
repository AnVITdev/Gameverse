# EVAL-ROUND5 — Game đối kháng "Võ Đài" bằng ảnh nhân vật 2D

Ngày: 2026-12-26. Mục tiêu: dùng bộ 14 nhân vật 2D (ảnh PNG, 5 dáng) làm một game đối kháng mới, nhiều động tác.

## Game mới: Võ Đài (`vodai`, thể loại action)
- 14 võ sĩ từ `MAIN_CAST` (ảnh PNG 5 dáng: idle/run/attack/jump/hurt), chọn riêng cho Người chơi 1 và đối thủ.
- Thông số riêng từng người: tốc độ, lực, tầm, màu, và 1 tuyệt chiêu riêng:
  - Bắn đạn: Hỏa Cầu, Nham Thạch, Hư Không Cầu, Quang Tiễn, Thủy Ba, Đá Ná, Hỏa Đăng.
  - Lao tới đánh: Băng Trảm, Lôi Đâm, Phong Ảnh, Tử Vong Trảm, Long Quyền.
  - Hồi máu: Hồi Sinh (Thánh Y Sư). Khiên giảm sát thương: Thiết Giáp (Thiết Giáp Vệ).
- Đòn đánh: đấm (nhanh, ít máu), đá (chậm, mạnh, tầm xa hơn), tuyệt chiêu (cần đầy thanh nội lực), đỡ đòn (giảm ~82% sát thương), nhảy, đi bộ.
- Luật: 2 hiệp thắng, mỗi hiệp 60 giây, hết giờ thì bên nhiều máu hơn thắng hiệp.
- Chế độ: 1 người đấu máy (4 mức Dễ / Thường / Khó / ASIA) và 2 người chơi cùng bàn phím.
- Điều khiển:
  - P1: A/D di chuyển, W nhảy, S đỡ, F đấm, G đá, H tuyệt chiêu.
  - P2: ←/→, ↑, ↓, J đấm, K đá, L tuyệt chiêu.
  - Cảm ứng: nút ◀ ▶ ▲ 🛡 (góc trái) và 👊 🦵 ✦ (góc phải); nút hiện khi thiết bị dùng con trỏ cảm ứng.
- Đồ họa: nền sân đấu vẽ hoàn toàn bằng canvas (trời chiều, mặt trời, mái đền, cột đèn lồng, sàn gỗ, hạt sáng, vignette); ảnh nhân vật lớn 336px có bóng đổ, nghiêng người khi ra đòn, khi trúng đòn, ngã khi thua; hào quang khi đầy nội lực; khiên và vòng đỡ đòn; đạn có vệt đuôi; hạt va chạm, số sát thương bay, rung màn hình, khựng ngắn khi đòn nặng, combo counter, HUD thanh máu + nội lực + chân dung + đồng hồ + chấm thắng hiệp, biển báo HIỆP / HẠ GỤC / HẾT GIỜ, màn kết quả có chân dung người thắng.
- Lưu: mức khó, chế độ, kỷ lục điểm và tổng số trận thắng máy (`vodai:*`), cộng điểm qua `recordScore('vodai')`.

## Tệp
- `apps/web/src/games/action/vodai/logic.ts` — luật, thông số 14 nhân vật, đòn đánh, đạn, AI, vòng đấu.
- `apps/web/src/games/action/vodai/index.ts` — giao diện, vẽ nhân vật/đạn/sân đấu, điều khiển bàn phím + cảm ứng, hiệu ứng, âm thanh.
- `apps/web/vodai.html`, `apps/web/src/entries/vodai.ts`.
- `apps/web/src/registry/games.json` — thêm `vodai` (giờ 54 game).
- `apps/web/public/covers/vodai.jpg` — thêm mẫu bìa `vodai` vào `scripts/make-covers.mjs` rồi sinh bằng script.
- `apps/web/scripts/qa.mjs` — thêm kịch bản QA `vodai`.
- `apps/web/tests/vodai.test.ts` — 13 test logic.
- Sửa lỗi ảnh offline: `apps/web/src/characters/mainCast.ts` đọc `window.__GV_CHAR_BASE` nếu có; `scripts/standalone.mjs` chèn `window.__GV_CHAR_BASE='../characters/main/'` để ảnh nhân vật nạp đúng khi mở tệp tải offline (trước đây đường dẫn `/characters/...` trỏ sai ổ đĩa).

## Kiểm tra
- `npx tsc --noEmit`: sạch.
- `npx vitest run`: 62 tệp / 699 test đạt (gồm 13 test mới của Võ Đài).
- `npm run build`: thành công, sinh lại `public/downloads` (có `vo-dai.html`), `dist` và hub (có `vodai`).
- QA Playwright offline `vodai`: `QA PASS`, `errors=0`, `gl=off`; đã xem ảnh menu, lúc đánh nhau, dính đòn và nhảy — bố cục, thanh máu, ảnh nhân vật hiển thị đúng.
- Chưa chơi tay trên điện thoại thật; nút cảm ứng mới chỉ được vẽ theo nhánh `pointer: coarse`, chưa chụp thử trong trình duyệt giả lập cảm ứng.
- Chưa thử kịch bản đánh tới hết trận (màn kết quả) trong trình duyệt thật; luật thắng/thua đã có test logic.

## Chấm điểm theo bộ tiêu chí 10/10 (game-loop, game-feel, game-visuals, playtest)

Điểm hiện tại (ước lượng theo bằng chứng QA/tsc/test, chưa chơi tay trên thiết bị thật):
- game-loop: 8/10
- game-feel: 7/10
- game-visuals: 8/10
- playtest: 7/10
- Tổng: 7.5/10

### Điểm còn thiếu để đạt 10/10

**game-loop**
- Chưa có hướng dẫn/onboarding cho người mới (phím, nút cảm ứng, luật thắng 2 hiệp) ngay trong trận đầu.
- Chưa có chế độ luyện tập (dummy bất động) để thử đòn ném/lao/chiêu kết liễu.
- Chưa có dữ liệu cân bằng nhân vật (tốc độ/lực/tầm) được kiểm bằng test tự động hoặc bảng số liệu.
- Chưa có cơ chế lội ngược (comeback): khi thua xa máu, thiếu buff/phản công để giữ trận đấu hấp dẫn.
- Chưa có nhiều biến thể sân đấu/luật (chỉ mới thêm ở EVAL-ROUND6, chưa tích hợp vào test).

**game-feel**
- Chưa có tùy chọn trợ năng: giảm rung màn hình, giảm chớp sáng, tắt hạt.
- Chưa có input buffering qua lúc khựng (hit-stop) và lúc animation đang chạy.
- Chưa xác nhận hit-stop tính theo thời gian thực (real time) khi time scale thay đổi; chưa test hai đòn trúng cách nhau 30ms.
- Chưa có âm thanh riêng cho từng đòn (ném, lao, bậc 2, kết liễu) ngoài tiếng chung.
- Chưa có squash/stretch rõ ràng cho nhân vật khi nhảy/đáp/đòn nặng (chỉ nghiêng/scale nhẹ).
- Chưa có rung tay (haptic) cho bản cảm ứng.

**game-visuals**
- Chưa có bảng màu an toàn cho người mù màu (máu/đội/hiệu ứng).
- Chưa có hiệu ứng va chạm khác nhau theo loại đòn (đấm/đá/ném/lao/chiêu) để đọc nhanh.
- Chưa kiểm readability số sát thương và combo trên nền sân mới (chùa đêm, tuyết).
- Chưa kiểm hiệu năng trên máy yếu (particle + vignette + shake cùng lúc).
- Chưa có hiệu ứng thời tiết/ánh sáng thay đổi theo hiệp hoặc theo máu.

**playtest**
- Chưa chơi tay trên điện thoại thật; QA cảm ứng chỉ giả lập Chromium headless.
- Chưa kiểm thời gian phản hồi đầu vào (input latency) và độ mượt 60fps trên thiết bị thật.
- Chưa kiểm soak test (chơi nhiều trận liên tiếp) để phát hiện rò rỉ bộ nhớ/ảnh.
- Chưa kiểm màn kết quả và luồng chơi lại trên trình duyệt thật (chỉ test logic).
- Chưa kiểm khả năng tiếp cận bàn phím (tab focus, phím tắt) và chế độ một tay.
