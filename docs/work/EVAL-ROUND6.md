# EVAL-ROUND6 — Thêm động tác cho Võ Đài: ném, lao, tuyệt chiêu bậc 2, kết liễu

Ngày: 2026-12-26. Mục tiêu: thêm đòn ném, đòn lao, chiêu kết liễu và tuyệt chiêu bậc 2 cho nhân vật trong Võ Đài (`vodai`) để trận đấu có nhiều động tác hơn, giữ nguyên lối chơi hiện tại (đấm, đá, đỡ, nhảy, tuyệt chiêu, 2 hiệp thắng, 4 mức máy, 2 người chơi).

## Thay đổi luật (`logic.ts`)
- **Đòn ném** (`throw`): chỉ trúng khi đứng sát đối thủ; sát thương 16, tung đối thủ lên cao rồi rơi xuống, xuyên qua thế đỡ (đỡ không giảm sát thương), cộng nhiều nội lực.
- **Đòn lao** (`dash`): lao nhanh về phía trước ~0.34 giây, đánh trúng trên đường lao; sát thương 10, có hồi chiêu riêng 0.75 giây.
- **Tuyệt chiêu bậc 2**: nội lực tối đa tăng từ 100 lên 200. Đầy 100 dùng bậc 1 (tiêu 100, như cũ). Đầy 200 dùng bậc 2 (tiêu 200): sát thương ×1.7, đạn to và nhanh hơn, đòn lao xa hơn, hồi máu 45 thay vì 25, khiên 9 giây thay vì 4.5 giây.
- **Chiêu kết liễu**: khi đối thủ còn ≤ 20 máu và bản thân đủ 100 nội lực, tuyệt chiêu trở thành chiêu kết liễu: lao tới cực nhanh, tầm xa, xuyên phòng thủ và khiên, một đòn hạ gục. Đòn đấm/đá/tuyệt chiêu thường vẫn như cũ.
- Máy (AI) biết dùng đòn ném khi đối thủ đỡ, dùng đòn lao khi vừa tầm, ưu tiên chiêu kết liễu khi đủ điều kiện; mức càng cao càng dùng nhiều.
- Sự kiện `hit` có thêm cờ `finisher`; sự kiện `cast` có thêm `tier` (1/2/3).

## Điều khiển mới
- P1 (chế độ 1 người): thêm `R` ném, `T` lao (cùng `U`, `I`); P1 (2 người): `R` ném, `T` lao.
- P2: `U` ném, `I` lao.
- Cảm ứng: thêm nút 🤼 (ném) và 💨 (lao) cạnh cụm nút đánh ở góc phải.

## Giao diện (`index.ts`)
- Thanh nội lực chia 2 bậc, có vạch mốc 100 và 200; nhãn đổi theo trạng thái: "SẴN SÀNG TUYỆT CHIÊU!", "TUYỆT CHIÊU BẬC 2!", "KẾT LIỄU SẴN SÀNG!".
- Hào quang nhân vật đổi màu khi đủ bậc 2; khiên và vòng sáng giữ nguyên.
- Đòn ném: nhân vật chồm tới, nhấc người, nghiêng mạnh. Đòn lao: dáng chạy lao người kèm vệt bóng. Tuyệt chiêu bậc 2 / kết liễu có vầng sáng quanh người; kết liễu có biển "KẾT LIỄU!", chớp sáng, rung mạnh và khựng lâu hơn.
- Bảng chọn nhân vật và dòng hướng dẫn dưới menu ghi phím mới.

## Kiểm tra
- `apps/web/tests/vodai.test.ts`: thêm 5 test (ném, lao + hồi chiêu, bậc 2, cộng nội lực tới 200, kết liễu + AI/specialTier).
- `apps/web/scripts/qa.mjs`: kịch bản `vodai` thêm bước bấm `t` (lao) và `r` (ném), chụp thêm `vodai-dash`, `vodai-throw`.
- `npx tsc --noEmit`: sạch. `npx vitest run tests/vodai.test.ts`: 19/19 đạt. `npm run build`: thành công. QA Playwright offline `vodai`: `QA PASS`, `errors=0`, `gl=off`.
- Đã xem ảnh `vodai-dash`, `vodai-throw`: thanh nội lực 2 bậc, nhân vật và hiệu ứng hiển thị. Chưa xem ảnh chiêu bậc 2 / kết liễu và chưa chơi tay trên thiết bị thật; bậc 2 và kết liễu mới được kiểm bằng test logic.

## QA cảm ứng (điện thoại ngang 844×390, `--touch`)
- `scripts/qa.mjs` thêm cờ `--touch`: trình duyệt giả lập điện thoại ngang có cảm ứng (`hasTouch`, `isMobile`, `pointer: coarse`), dùng CDP `Input.dispatchTouchEvent` cho bước `tap` (chạm) và `thold` (giữ ngón tay); có bộ kịch bản `TOUCH_SCRIPTS.vodai` chụp menu, vào trận, đấm, đá, chiêu, ném, lao, nhảy, đỡ.
- Kết quả lần đầu: phát hiện **nút bị chồng** — (1) `addCorner` của engine tự gắn d-pad DOM `.g-pad` (◀ ▲ ▼ ▶ ⏺) ở góc dưới trái, chồng lên cụm nút cảm ứng của Võ Đài; (2) nút ĐÁ và CHIÊU chồng nhau ~4px, LAO sát ĐẤM ~2px.
- Sửa trong `vodai/index.ts`:
  - Gọi `st.wrap.querySelector('.g-pad')?.remove()` ngay sau `addCorner` để bỏ d-pad dùng chung (Võ Đài tự vẽ đủ nút di chuyển/nhảy/đỡ/đánh). Không sửa tệp dùng chung của engine.
  - Vẽ lại cụm nút cảm ứng: góc trái ◀ ĐỠ ▶ (76×76) + ▲ nhảy phía trên; góc phải ĐẤM (96×88), ĐÁ (100×92), CHIÊU (104×104), NÉM (92×80), LAO (96×80), cách nhau ≥ 12px trong khung 1280×720; nút to hơn, có chữ nhãn (ĐẤM, ĐÁ, CHIÊU, NÉM, LAO, ĐỠ) và sáng lên khi đang được nhấn (`g.pad`).
- Chạy lại `QA_OUT=%TEMP%/gv-qa-touch2 QA_ONLY=vodai node scripts/qa.mjs --offline --touch`: `QA PASS`, `coarse=true`, `errors=0`. Đã xem ảnh `vodai-touch-play`, `vodai-touch-throw`, `vodai-touch-block`: hai cụm nút tách bạch, không chồng, nút nhấn sáng đúng, nút chấm/đá/chiêu/ném/lao/đỡ và nút ▲ ở góc đều bấm được bằng chạm.
- Vẫn chưa thử trên điện thoại thật; emoji 🛡 trong trình duyệt headless hiện thành ô trống, chữ «ĐỠ» vẫn đọc được.

## Sân đấu mới (2026-12-27)

- Thêm 4 sân đấu cho Võ Đài, chọn được trong menu: `sunset` (Đền Hoàng Hôn — Ấm, giữ nền cũ), `temple` (Chùa Đêm — Lạnh), `beach` (Đảo Biển — Nóng), `snow` (Núi Tuyết — Rất lạnh). Lưu lựa chọn vào `gv:vodai:arena`.
- Mỗi sân có nền canvas riêng và nhiệt độ màu khác nhau: màu phủ menu (`tint`), màu hạt (`mote`), màu vòng sáng giữa sàn (`ring`) và màu đường giữa sàn (`stripe`). Nút chọn sân 2×2 ở cột giữa menu, nhãn `SÂN ĐẤU · {nhiệt độ}`.
- `drawArenaBg` chọn hàm vẽ theo `g.arena`; `drawSunsetBg` giữ nguyên nền cũ, thêm `drawTempleBg`, `drawBeachBg`, `drawSnowBg`. Menu và màn đấu dùng màu theo sân. Màn loading và biển báo hiệp 1 ghi tên sân.
- Kiểm tra: `npx tsc --noEmit` sạch; `npx vitest run tests/vodai.test.ts` 19/19 đạt; `npm run build` thành công; QA offline `vodai` `QA PASS` (errors=0); QA `--touch` `QA PASS` (coarse=true, errors=0); kiểm thêm bằng Playwright: 3 sân còn lại vẽ không lỗi console.
