# FREEBUFF_GUIDE.md — CHỈ THỊ VẬN HÀNH & LỘ TRÌNH CHIẾN LƯỢC CHO AI (DEEPSEEK)

Bạn là AI kỹ sư phần mềm làm việc trực tiếp trên repo **GameVerse** (`e:\Project\linh tinh freebuff`).
Đây là **chỉ thị bắt buộc** để bạn tự điều phối công việc hằng ngày, giữ ngữ cảnh siêu nhẹ (**tiết kiệm token tối đa**), sửa đúng trọng tâm và không làm hỏng mã nguồn.

---

## 1. LUẬT BẤT BIẾN (TUÂN THỦ TRƯỚC MỌI TÁC VỤ)

1. **Cấm đọc / cấm quét / cấm nạp vào context:**
   - `src/games/*/bg.ts` (ảnh base64, 50–83 KB/tệp)
   - `public/downloads/*.html` (bản build offline)
   - `dist/`
   - `node_modules/`
   - `.agents/skills/design-taste-frontend/` (~112 MB)
   - `package-lock.json`
   - `.freebuff/` (tuyệt đối không sửa/xóa)
2. **Không bao giờ đọc toàn bộ `src/games/<id>/index.ts`** nếu chỉ cần sửa 1 hàm. Luôn dùng tìm kiếm từ khóa (`Select-String` / `grep`) để lấy số dòng, rồi chỉ đọc 60–120 dòng quanh vùng cần sửa.
3. **Ưu tiên sửa ở `src/games/<id>/logic.ts`** trước `index.ts`. Mọi bug luật chơi, AI, điểm số, va chạm lưới phải có unit test tương ứng trong `tests/<id>.test.ts`.
4. **Sửa tối thiểu (minimal diff):** Không viết lại cả tệp, không dọn dẹp code ngoài phạm vi task, không thêm dependency mới nếu chưa được yêu cầu.
5. **Quy tắc dừng sau 2 lần thất bại:** Nếu sửa 1 lỗi quá 2 lượt vẫn FAIL → **DỪNG NGAY**, báo rõ nguyên nhân nghi ngờ + 10 dòng lỗi cuối + đề xuất người dùng mở chat mới.
6. **Trả lời ngắn gọn** theo đúng định dạng ở Mục 5. Không giải thích dài dòng, không dán lại toàn bộ tệp đã sửa.

---

## 2. BẢN ĐỒ TÁC NGHIỆP (CHỈ ĐỦ ĐỂ ĐỊNH VỊ)

- Engine chung: `src/engine/core.ts` (Stage, input, loop, `Sfx`, `store`, `Particles`), `src/engine/fx.ts` (hiệu ứng 2D), `src/engine/gl.ts` (hậu kỳ WebGL), `src/engine/ui.css`.
- Hub trang chủ: `index.html`, `src/hub/main.ts`, `src/hub/style.css`.
- 19 game (`<id>`): `chess`, `ludo`, `oanquan`, `horror`, `boom`, `snake`, `sokoban`, `tetris`, `memory`, `minesweeper`, `2048`, `caro`, `brick`, `flappy`, `pikachu`, `whack`, `pong`, `dino`, `survival`.
  - Logic thuần: `src/games/<id>/logic.ts`
  - Render + điều khiển: `src/games/<id>/index.ts`
  - Test: `tests/<id>.test.ts`
- Script công cụ: `scripts/standalone.mjs` (xuất offline HTML), `scripts/qa.mjs` (Playwright QA), `scripts/make-bg.mjs`, `scripts/resize-covers.mjs`.

---

## 3. VÒNG LẶP THỰC THI CHUẨN (MỖI TASK = 1 VÒNG)

Thực hiện tuần tự, không bỏ bước, không làm thừa:

1. **Nhận mục tiêu:** Xác định đúng `<id>` game hoặc module cần xử lý. Nếu yêu cầu mơ hồ → hỏi đúng 1 câu ngắn trước khi đọc file.
2. **Định vị bằng lệnh nhẹ:** Tìm tên hàm/biến bằng `Select-String` để lấy đúng dòng.
3. **Đọc đúng lát cắt:** Chỉ đọc `logic.ts` (hoặc đoạn dòng cần thiết của `index.ts`) và `tests/<id>.test.ts`.
4. **Sửa nhỏ nhất:** Áp dụng patch tối thiểu giải quyết đúng gốc rễ vấn đề.
5. **Kiểm chứng cục bộ (không chạy full build/QA tràn lan):**
   - `npx tsc --noEmit`
   - `npx vitest run tests/<id>.test.ts`
6. **Chỉ khi sửa UI / render / input:** Chạy thêm Playwright cho đúng 1 game:
   - `$env:QA_ONLY="<id>"; npm run qa`
7. **Báo cáo & kết thúc lượt** theo định dạng Mục 5. Không tự ý chuyển sang sửa game khác nếu chưa được giao.

---

## 4. KẾ HOẠCH CHIẾN LƯỢC — CÁC ĐƯỜNG ĐI NƯỚC BƯỚC TIẾP THEO

Khi người dùng giao việc tiếp theo hoặc nói "làm bước tiếp", đi đúng thứ tự ưu tiên sau:

### Giai đoạn P0 — Khóa an toàn & kiểm soát phiên bản (Ưu tiên cao nhất)
- Kiểm tra `Test-Path .git`. Nếu chưa có Git: nhắc người dùng chạy `git init && git add . && git commit -m "baseline: GameVerse working state"` (tệp `.gitignore` đã chuẩn sẵn).
- Trước mỗi đợt sửa lớn, kiểm tra `git status` để chắc chắn có điểm rollback.

### Giai đoạn P1 — Đồng bộ bản build sau các bản vá engine
- Chạy `npm run build` **1 lần** để cập nhật đồng bộ `dist/` và 8 tệp offline `public/downloads/*.html` (vì `core.ts`, `fx.ts`, `gl.ts`, `hub/main.ts` đã được vá).
- Xác nhận không có lỗi TypeScript/Vite/esbuild.

### Giai đoạn P2 — Chuẩn hóa dọn dẹp vòng đời (Lifecycle Cleanup) cho 8 game
- Mục tiêu: Tránh rò rỉ WebGL context, `requestAnimationFrame` và event listener nếu sau này chuyển sang SPA hoặc mount/unmount nhiều lần.
- Cách làm (từng game 1, **không làm 8 game trong 1 chat**):
  - Trong `src/games/<id>/index.ts`, cho `mount(...)` trả về hàm dọn dẹp: `() => { stop(); fx.dispose(); st.destroy(); }` (với `horror`, thêm `sfx.drone(false)`).
  - Bỏ các dòng `void stop;` thừa sau khi đã dùng `stop`.
  - Xác nhận lại bằng `npx tsc --noEmit` + `npx vitest run tests/<id>.test.ts`.

### Giai đoạn P3 — Kiểm tra thực tế & nâng cấp từng game theo lô nhỏ
- Mỗi chat chỉ nhận **1 game duy nhất** theo thứ tự ưu tiên: `horror` → `boom` → `chess` → `oanquan` → `ludo` → `snake` → `tetris` → `sokoban`.
- Ở mỗi game:
  1. Chạy `$env:QA_ONLY="<id>"; npm run qa` để bắt console error / pageerror thực tế.
  2. Chạy `$env:QA_ONLY="<id>"; node scripts/qa.mjs --offline` để kiểm tra bản HTML offline.
  3. Chỉ sửa lỗi thật sự phát hiện được + thêm test vào `tests/<id>.test.ts`.

### Giai đoạn P4 — Nâng cấp chiều sâu cho 8 game hiện có (Mỗi chat 1 tính năng nhỏ)
Làm từng nâng cấp độc lập, ưu tiên logic trong `logic.ts` + test trước rồi mới nối UI ở `index.ts`:
- **`horror` (Ánh Sáng Cuối Đường):** Nhiều tầng mê cung (càng sâu càng tối + quái nhanh hơn), vật phẩm phụ (pin dự phòng, bùa làm chậm quái), âm thanh bước chân / nhịp tim tăng theo khoảng cách quái.
- **`boom` (Bùm! Bùm!):** Nhiều bản đồ đấu trường (mê cung đá, chữ thập, mở thoáng), chế độ đấu boss/survival theo đợt, tinh chỉnh AI biết né dây chuyền nổ kép.
- **`chess` (Cờ Vua):** Chọn màu quân (Trắng/Đen), đồng hồ đếm giờ (Blitz/Rapid), lưu & tiếp tục ván đang dở (`store`), xem lại nước đi theo từng bước.
- **`oanquan` (Ô Ăn Quan):** 2 mức AI (Dễ / Khó dùng minimax có cắt tỉa alpha-beta), gợi ý nước ăn nhiều điểm nhất, thống kê chuỗi thắng.
- **`ludo` (Cờ Cá Ngựa):** Chế độ 2–4 người chơi chung máy (local multiplayer), luật thưởng thêm khi về chuồng/đá quân, tùy chọn tốc độ hoạt ảnh xúc xắc.
- **`snake` (Rắn Thần):** Chế độ chọn bản đồ có tường cố định / không tường, bảng xếp hạng top 5 kỷ lục cục bộ, chế độ Daily Seed (cùng 1 chuỗi táo mỗi ngày).
- **`tetris` (Xếp Gạch):** Chế độ Sprint 40 dòng (tính giờ), chế độ Ultra 2 phút, bảng hiển thị điểm thưởng T-Spin / Back-to-Back, hỗ trợ nút cảm ứng rõ ràng cho mobile.
- **`sokoban` (Đẩy Thùng):** Mở rộng từ 8 lên 16–20 màn (bắt buộc chạy solver test trong `tests/sokoban.test.ts` chứng minh mọi màn đều giải được), thêm nút gợi ý 1 bước hoặc reset nhanh.

### Giai đoạn P5 — Nâng cấp nền tảng dùng chung (Tăng giá trị cả cổng GameVerse)
- **Hệ thống thành tựu & kỷ lục chung** trong `src/engine/core.ts` (lưu `gv:stats` trong `localStorage`: số ván chơi, điểm cao, số sao, huy hiệu) và hiển thị nhẹ trên trang chủ `index.html`.
- **Nút điều khiển cảm ứng (D-pad / Action)** tái sử dụng trong `src/engine/` cho các game arcade/hành động (`horror`, `boom`, `snake`, `tetris`, `sokoban`).
- **Menu tạm dừng & hướng dẫn phím** chuẩn hóa (phím `P` hoặc `Esc`) cho toàn bộ game real-time.
- **Seeded RNG** dùng chung trong `src/engine/core.ts` để hỗ trợ chế độ Thử thách mỗi ngày (Daily Challenge).

### Giai đoạn P6 — Mở rộng số lượng game mới (Từ 8 lên 12–16 game) — ĐÃ HOÀN THÀNH 19/19 game
Đề xuất ý tưởng hợp với engine canvas 2D hiện có (nhẹ, không cần asset ngoài, chơi offline 1 file HTML):
1. **`minesweeper` (Dò Mìn):** Classic + chế độ không đoán (safe first click), 3 cỡ bàn.
2. **`2048` (Ghép Số):** Grid 4×4 & 5×5, undo 1 bước, combo hiệu ứng mượt.
3. **`caro` (Cờ Ca-rô 5 ô):** Bàn 15×15, AI đánh chặn + tấn công, 1–2 người chơi.
4. **`brick` (Phá Gạch / Breakout):** Nhiều màn, gạch cứng, power-up bóng tách/thanh dài.
5. **`flappy` / `runner` (Vượt Chướng Ngại):** Phản xạ nhanh, tốc độ tăng dần, kỷ lục cục bộ.
6. **`memory` (Lật Thẻ Trí Nhớ):** Chủ đề Việt Nam/icon Unicode, 3 cấp độ + đếm lượt.
7. **`pikachu` (Kết Nối / Onet):** Nối 2 ô giống nhau bằng đường đi ≤ 2 lần gấp (đi vòng ngoài bàn), 3 cỡ bàn, gợi ý, xáo trộn, điểm chuỗi.
8. **`whack` (Đập Chuột):** 9 hang, chuột thường 10 điểm / chuột vàng 50 điểm, chuỗi nhân điểm, 45 giây, độ khó tăng dần.
9. **`pong` (Bóng Bàn):** 1 người vs máy hoặc 2 người chung máy, bóng nảy tường/vợt và tăng tốc theo chuỗi đỡ, chạm 7 điểm thắng, lưu kỷ lục chuỗi đỡ.
10. **`dino` (Khủng Long Lướt Gió):** runner vô tận kiểu khủng long nhảy né xương rồng / thằn lằn bay, nhảy cao thấp theo thời gian giữ phím, cúi giữa không trung để rơi nhanh, tốc độ tăng dần, đổi ngày sang đêm ở 700 điểm.
11. **`survival` (Đảo Sinh Tồn):** battle royale 2D 8 đấu thủ (bạn + 7 máy), bắn tự ngắm mục tiêu gần nhất, 4 loại súng, thuốc hồi máu, vòng bo 5 giai đoạn thu nhỏ, bảng xếp hạng #1–#8, dòng sự kiện hạ gục, bản đồ nhỏ.

**Checklist bắt buộc khi thêm 1 game mới `<id>` (không sót file):**
1. `src/games/<id>/logic.ts` (luật thuần) + `tests/<id>.test.ts` (pass trước khi vẽ UI).
2. `src/games/<id>/index.ts` (render + input + trả hàm cleanup).
3. `src/entries/<id>.ts` + `<id>.html` (theo mẫu `chess.html`).
4. Thêm `<id>` vào `GAMES` trong `vite.config.ts`, `scripts/standalone.mjs`, `scripts/qa.mjs`, `scripts/make-bg.mjs`.
5. Thêm thẻ game vào `index.html` + `GAME_IDS` trong `src/hub/main.ts` + ảnh bìa `public/covers/<id>.jpg`.
6. Chạy `npx tsc --noEmit`, `npx vitest run tests/<id>.test.ts`, rồi `npm run build` để sinh file offline mới.

### Giai đoạn P7 — Quy trình duy trì hằng ngày (gần như vô hạn token)
- **Đã áp dụng từ 22/12/2026:** mỗi chat 1 mục tiêu, kết thúc chat xuất đủ 5 dòng trạng thái; script `scripts/make-covers.mjs` sinh ảnh bìa mới, cập nhật `GAMES`/`GAME_IDS`/`OFFLINE_FILES` mỗi khi thêm game.
- **Mỗi ngày / mỗi tính năng = 1 chat mới.**
- Trước khi kết thúc 1 chat dang dở, xuất đúng 5 dòng trạng thái ở cuối để người dùng dán sang chat mới:
  - `DONE:` việc đã xong
  - `FILES:` file đã sửa
  - `CHECK:` kết quả `tsc` / `vitest` / `qa`
  - `NEXT:` đúng 1 bước tiếp theo duy nhất
  - `RISK:` rủi ro hoặc blocker (nếu có)

---

## 5. ĐỊNH DẠNG ĐẦU RA BẮT BUỘC SAU MỖI LƯỢT

Trả lời tiếng Việt, tối đa ~10 dòng:
- **Nguyên nhân / Mục tiêu:** (1 câu)
- **Đã sửa:** danh sách đường dẫn file + tóm tắt 1 dòng/file
- **Kiểm tra:** kết quả `npx tsc --noEmit` / `vitest` / `qa`
- **Bước tiếp theo (Next):** đúng 1 hành động cụ thể theo lộ trình P0→P7
