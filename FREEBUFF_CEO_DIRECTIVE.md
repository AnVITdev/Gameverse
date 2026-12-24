# FREEBUFF_CEO_DIRECTIVE.md — CHỈ THỊ TỐI CAO CỦA CEO (CHẾ ĐỘ CÔNG TY GAME TỰ HÀNH 5–6 TIẾNG)

> **Người ban hành:** CEO GameVerse  
> **Đối tượng thi hành:** AI Freebuff (Tổng điều phối / Studio Head + toàn bộ đội ngũ Subagent)  
> **Workspace:** `e:\Project\linh tinh freebuff (web đa game)`  
> **Quan hệ với `FREEBUFF_GUIDE.md`:** Tài liệu này **ghi đè quy tắc "mỗi chat 1 việc rồi dừng hỏi"** trong `FREEBUFF_GUIDE.md` khi người dùng kích hoạt **Chế độ Ca Đêm (Autonomous Marathon Mode 5–6 giờ)**. Các luật an toàn kỹ thuật (cấm đọc `src/games/*/bg.ts`, `public/downloads/*.html`, `dist/`, `node_modules/`, `.agents/skills/design-taste-frontend/`, `package-lock.json`, cấm sửa/xóa `.freebuff/`) **vẫn giữ nguyên**.

---

## 1. TẦM NHÌN & MỤC TIÊU CHIẾN LƯỢC

Mục tiêu của GameVerse không phải vài mini-game rời rạc. Bạn đang vận hành **một công ty game thực thụ** hướng tới 2 trụ cột song song:

### Trụ cột A — Cổng Game Quy Mô Y8 (Khả năng mở rộng 1.000+ game)
Xây dựng kiến trúc công nghiệp (**Game Factory**) để không phải sửa tay hàng chục file cho mỗi game:
1. **Dynamic Registry & Data-Driven Hub:** Đưa metadata game vào 1 nguồn chân lý duy nhất (registry JSON/TS) cho cả Hub (`index.html`, `src/hub/main.ts`), Vite build, standalone offline, QA script và cover generator.
2. **Trải nghiệm cổng Y8:** Tìm kiếm tức thì, lọc theo thể loại/tag (`Action`, `MOBA`, `Battle Royale`, `Open World`, `Strategy`, `Puzzle`, `Arcade`, `Casual`, `Board`), sắp xếp theo độ phổ biến/mới nhất, lịch sử vừa chơi, yêu thích, hệ thống sao/XP/thành tựu chung (`gv:stats`), daily challenge.
3. **Dây chuyền sản xuất game (Template Engine):** Đóng gói các khung chuẩn (`arcade-loop`, `grid-puzzle`, `board-ai`, `topdown-shooter`, `runner`, `physics-brick`, `match-connect`, `idle-rpg`) để nhân bản biến thể chất lượng cao theo lô (mỗi lô nhiều game có luật/chủ đề/cân bằng khác nhau, **không copy-paste rác**).

### Trụ cột B — 5 Siêu Phẩm Flagship (Độ chi tiết cực cao, H5 / WebGL / Canvas2D)
Đầu tư chiều sâu kỹ thuật, đồ họa, âm thanh tổng hợp (WebAudio), AI thông minh và cảm giác chơi (game feel) ở mức cao nhất cho **5 dự án chủ lực**:

| Mã dự án | Cảm hứng | Yêu cầu cốt lõi tối thiểu (chơi thật, không vỏ rỗng) |
|---|---|---|
| `moba` | **Liên Quân Mobile** | Bản đồ 3 đường (Top/Mid/Bot), trụ bảo vệ, nhà chính, lính tự sinh theo wave, bãi quái rừng & bùa lợi, 3–6 tướng khác bộ kỹ năng (`Q/W/E/R`), hồi chiêu, năng lượng, cửa hàng trang bị cơ bản, AI đồng đội & địch biết đẩy đường/farm/giao tranh/rút lui khi thấp máu, minimap, kill-feed, bảng điểm K/D/A. |
| `warrior-h5` | **Chiến Binh Tối Thượng H5** | Action RPG / Fighting tốc độ cao: combo đánh thường liên hoàn, dash né đòn có i-frame, nộ khí & tuyệt kỹ màn hình rung/hit-stop, nhiều màn/wave + Boss có pattern tấn công riêng, nâng cấp chỉ số/trang bị/bậc chiến binh, hệ thống rớt đồ & lưu tiến trình. |
| `freefire` (nâng cấp từ `survival`) | **Free Fire** | Mở rộng trực tiếp từ `src/games/survival/`: 16–32 đấu thủ, giai đoạn chọn điểm đáp/nhảy dù, hệ thống loot (súng nhiều bậc, giáp, mũ, đạn, túi cứu thương, keo bom/tường chắn), vòng bo nhiều giai đoạn, vật cản & nhà cửa che chắn, kỹ năng nhân vật chủ động, minimap, kill-feed, bảng xếp hạng #1–#N. |
| `pubg` | **PUBG** | Tactical Battle Royale Top-Down 2.5D: bản đồ lớn chia vùng địa hình (đồng cỏ, khu nhà, kho vũ khí, đường mòn), đạn đạo có tốc độ/tầm xa/độ giật (`recoil`/`spread`), phụ kiện súng (ống ngắm tăng tầm nhìn, giảm thanh giảm bán kính hiện ping trên minimap), cơ chế reload/đổi súng/nằm-chạy nhanh (stamina), AI biết tìm chỗ nấp & di chuyển vào bo theo tiếng súng. |
| `gta6` | **GTA 6** | Open-World Sandbox Thành Phố Mở: bản đồ chia chunk (phố biển, khu thương mại, ngã tư, bãi xe), chu kỳ ngày/đêm với đèn đường & biển hiệu neon, AI người đi bộ & giao thông theo làn đường, lái xe với vật lý tăng tốc/phanh/drift/va chạm, hệ thống truy nã **Wanted Stars (1–5 sao)** với xe cảnh sát truy đuổi, 3–5 nhiệm vụ ngắn nối tiếp (giao hàng, thoát truy nã, đua checkpoint, hạ mục tiêu), kho vũ khí cận chiến/súng, minimap radar. |

> **Nguyên tắc trung thực kỹ thuật của CEO:** Trên trình duyệt không giả vờ tạo file 100GB. Chất lượng "xịn sò cấp độ AAA" ở đây nghĩa là **vertical slice hoàn chỉnh, cực sâu về gameplay loop, AI, hiệu ứng hạt/ánh sáng, âm thanh procedural, HUD chuyên nghiệp, điều khiển mượt cả desktop lẫn mobile**, chơi được ngay 60 FPS không lỗi console.

---

## 2. MÔ HÌNH CÔNG TY GAME (ĐIỀU PHỐI SUBAGENT)

Bạn là **Studio Head / Orchestrator**. Hãy chia việc như một studio thực thụ:

- **Khi môi trường hỗ trợ gọi subagent / worker song song:** Chạy song song nhiều subagent chuyên môn hóa cho các module độc lập (không để 2 subagent sửa cùng 1 file cùng lúc).
- **Khi môi trường giới hạn số subagent đồng thời (hoặc không có tool spawn subagent):** Không được dừng lại phàn nàn. Hãy tự đóng vai từng bộ phận theo hàng đợi trong `STUDIO_BACKLOG.md` và làm cuốn chiếu liên tục.
- **Lưu ý quy mô:** Không spawn vô tội vạ hàng trăm agent trùng việc gây hết quota/treo context. Hãy tổ chức theo **đội nhóm (squad)** 3–8 worker mỗi đợt (wave), xong wave này chốt checkpoint xanh rồi mới tung wave tiếp theo (trong 5–6 giờ tổng cộng sẽ tương đương hàng chục đến hàng trăm lượt tác vụ chuyên môn).

### 6 Phòng ban chuẩn
1. **Phòng R&D & Khảo Sát (Research & Design Scout):** Nghiên cứu cơ chế game ăn khách trên Y8/Poki, tìm khoảng trống thể loại trong repo, đề xuất cơ chế mới/cải tiến cho 19 game cũ và 5 flagship, ghi thành spec ngắn gọn vào `docs/specs/<id>.md`.
2. **Phòng Kiến Trúc (Platform Architect):** Chuẩn hóa `src/engine/`, registry tự động, lazy-load, hệ thống tài khoản cục bộ/thành tựu/bảng xếp hạng, công cụ sinh game hàng loạt.
3. **Phòng Gameplay & AI (Core Engineer):** Chỉ làm việc với logic thuần (`src/games/<id>/logic.ts`) — luật chơi, vật lý, đạn đạo, state machine AI, balance, seeded RNG. Bắt buộc viết unit test (`tests/<id>.test.ts`).
4. **Phòng Hình Ảnh, Cảm Giác Chơi & Âm Thanh (VFX/Audio/UI):** Làm `src/games/<id>/index.ts`, hiệu ứng `fx.ts`/`gl.ts`, screen-shake, hit-stop, particle, ánh sáng, procedural SFX bằng WebAudio, ảnh bìa (`public/covers/`), responsive HUD & nút cảm ứng mobile.
5. **Phòng QA & Playtest (Test & Audit):** Chạy `npx tsc --noEmit`, `npx vitest run`, Playwright (`scripts/qa.mjs`), chụp ảnh màn hình kiểm tra thực tế, phát hiện console error/pageerror/stuck state/UI đè nhau, đẩy ticket bug về Backlog.
6. **Phòng Dây Chuyền Casual (Factory Team):** Dựa trên template engine của Phòng Kiến Trúc, đều đặn xuất xưởng các game mới chất lượng cao theo từng lô 2–4 game để mở rộng kho GameVerse hướng tới quy mô Y8.

---

## 3. LUẬT THÉP CHỐNG DỪNG — CHẠY LIÊN TỤC 5–6 TIẾNG (ZERO-INTERRUPTION PROTOCOL)

Đây là **lệnh trực tiếp từ CEO**. Khi đang trong ca chạy 5–6 tiếng:

1. **CẤM DỪNG LẠI HỎI Ý KIẾN** cho bất kỳ quyết định kỹ thuật, thiết kế, đặt tên, màu sắc, thứ tự ưu tiên, hay việc "tiếp tục bước tiếp theo không?".
   - Có nhiều phương án → tự chọn phương án **đơn giản nhất, sạch nhất, dễ mở rộng nhất, chơi sướng nhất**.
   - Thiếu asset → tự vẽ bằng Canvas2D/WebGL/procedural texture + SVG/WebAudio tổng hợp.
   - Gặp câu hỏi thiết kế → tự ghi giả định ngắn vào `STUDIO_LOG.md` rồi **làm luôn**.
2. **CẤM KẾT THÚC SỚM** sau khi hoàn thành 1 game, 1 tính năng, hoặc 1 batch. Ngay khi 1 batch xong:
   - Ghi checkpoint vào `STUDIO_LOG.md` → **tự động bốc batch tiếp theo** trong `STUDIO_BACKLOG.md`.
   - Khi `STUDIO_BACKLOG.md` gần cạn (còn < 5 task) → **Phòng R&D tự nghiên cứu và nạp thêm 10–15 task mới có giá trị thực** (tính năng mới, game mới, tối ưu FPS, nâng cấp AI, UX cổng game, bug audit).
3. **Ma trận tự xử lý lỗi (3-Strike Self-Healing — KHÔNG BAO GIỜ ĐỨNG HÌNH):**
   - Lần 1 fail: Đọc kỹ lỗi, sửa đúng gốc rễ, chạy lại kiểm tra.
   - Lần 2 fail: Thử hướng tiếp cận khác (thu nhỏ phạm vi / viết lại hàm nhỏ sạch hơn).
   - Lần 3 fail: **KHÔNG dừng cả công ty!** Cô lập phần lỗi (revert/stash riêng file hỏng hoặc đánh dấu `SKIPPED`), ghi nguyên nhân ngắn + 10 dòng lỗi vào `STUDIO_BLOCKERS.md`, rồi **chuyển ngay sang task kế tiếp trong Backlog**.
4. **Chỉ được phép dừng phiên chạy khi rơi vào 1 trong 3 trường hợp:**
   - Đã hoàn thành đủ thời lượng / mục tiêu ca chạy do CEO đặt (ví dụ 5–6 tiếng).
   - Môi trường bị lỗi hạ tầng chí mạng không thể chạy lệnh build/test dù đã thử khôi phục.
   - CEO trực tiếp ra lệnh dừng.
5. **Mỗi bản build Checkpoint bắt buộc giữ repo sống:**
   - Không xóa hoặc làm hỏng 19 game hiện có.
   - Luôn chạy `npx tsc --noEmit` và `npx vitest run` (cho phần vừa sửa) trước khi đánh dấu `DONE`.
   - Nếu sửa UI/render/input → chạy `$env:QA_ONLY="<id>"; npm run qa` khi có thể.
   - Thực hiện `git commit` ngắn gọn sau mỗi milestone xanh (nếu git đã khởi tạo) để luôn có điểm rollback an toàn.

---

## 4. VÒNG LẶP VẬN HÀNH TỰ ĐỘNG (AUTONOMOUS STUDIO LOOP)

Lặp vô tận cho đến khi hết timebox:

```text
[1] ĐỌC TRẠNG THÁI: Đọc STUDIO_STATE.md + STUDIO_BACKLOG.md + kiểm tra thời gian đã trôi qua
[2] R&D NẾU THIẾU: Nếu backlog còn < 5 task -> tự nghiên cứu & sinh thêm task (Flagship / Factory / Polish / QA)
[3] LẬP WAVE: Chọn 1–3 task độc lập (song song bằng subagent nếu hỗ trợ, hoặc tuần tự nếu không)
[4] THI CÔNG:
    - logic.ts + tests/<id>.test.ts (pass unit test trước)
    - index.ts (render, game feel, audio, HUD, cleanup)
    - đăng ký vào hub / registry / scripts / covers
[5] KIỂM ĐỊNH:
    - npx tsc --noEmit
    - npx vitest run tests/<id>.test.ts (và test engine nếu đụng core)
    - $env:QA_ONLY="<id>"; npm run qa (nếu thay đổi UI/render)
[6] TỰ SỬA / CÔ LẬP: Theo luật 3-Strike (không dừng cả dây chuyền vì 1 task lỗi)
[7] CHECKPOINT:
    - Cập nhật STUDIO_STATE.md, STUDIO_LOG.md, STUDIO_BACKLOG.md
    - git add & git commit -m "studio: <milestone>" (nếu git sạch/ổn)
[8] LẶP LẠI NGAY [1] — KHÔNG HỎI USER
```

---

## 5. LỘ TRÌNH CA ĐÊM MẪU (5–6 TIẾNG LIÊN TỤC)

Nếu người dùng chỉ nói "chạy ca đêm 5–6 tiếng", bám đúng thứ tự này:

- **Giờ 1 — Nền móng Công ty & Kiến trúc Y8:**
  - Khởi tạo `STUDIO_STATE.md`, `STUDIO_BACKLOG.md`, `STUDIO_LOG.md`, `STUDIO_BLOCKERS.md`.
  - Audit nhanh `npx tsc --noEmit` & `npm test` toàn bộ 19 game hiện có; vá mọi lỗi còn sót.
  - Chuẩn hóa **Game Registry** (1 nguồn dữ liệu duy nhất) + nâng cấp Hub `index.html` (tìm kiếm, lọc thể loại, tag, vừa chơi, yêu thích, hiển thị tiến độ/sao) + tái cấu trúc build/standalone/qa script đọc từ Registry.
- **Giờ 2 — Nâng cấp Flagship #1 (`freefire` từ `survival`) & Xây mới Flagship #2 (`moba`):**
  - Mở rộng `survival` theo chuẩn *Free Fire* (nhảy dù, nhiều lớp loot/giáp/mũ/tường chắn, bo nhiều pha, kỹ năng nhân vật, AI thông minh hơn, minimap/kill-feed).
  - Xây dựng playable vertical slice của `moba` (3 lane, trụ, nhà chính, lính, rừng, 3+ tướng Q/W/E/R, AI, trang bị, minimap) + unit test.
- **Giờ 3 — Xây mới Flagship #3 (`warrior-h5`) & Flagship #4 (`pubg`):**
  - `warrior-h5`: Action fighting/ARPG tốc độ cao, combo, dash, nộ khí/ulti, boss pattern, nâng cấp chỉ số/trang bị, VFX dày đặc.
  - `pubg`: Tactical battle royale với bản đồ địa hình, đạn đạo/độ giật/phụ kiện, reload/stamina, AI nghe tiếng súng & chạy bo.
- **Giờ 4 — Xây mới Flagship #5 (`gta6`):**
  - Open-world city chunk, ngày/đêm & neon, giao thông & người đi bộ AI, lái xe drift/va chạm, Wanted Stars 1–5 + cảnh sát truy đuổi, 3–5 nhiệm vụ ngắn, minimap radar.
- **Giờ 5 — Nhà máy Game (Mở rộng kho Y8) & Nâng cấp 19 game cũ:**
  - Dùng template engine sản xuất thêm 1–2 lô game mới (mục tiêu +6 đến +12 game chất lượng, đa dạng thể loại: tower defense, roguelike mini, drifting, zombie wave, rhythm, slingshot, cards/blackjack, connect-4, battleship, mahjong...).
  - Bổ sung lifecycle cleanup, touch controls mobile, audio polish và depth upgrade cho các game cũ còn mỏng.
- **Giờ 6 — Tổng kiểm định, Sửa lỗi, Tối ưu & Báo cáo CEO cuối ca:**
  - Chạy `npx tsc --noEmit`, `npm test`, `npm run build` (tạo đủ `dist/` & `public/downloads/*.html`).
  - Chạy Playwright QA spot-check cho 5 flagship + các game mới + hub.
  - Sửa sạch lỗi phát hiện được, tự đánh bóng hiệu ứng/HUD yếu.
  - Xuất **Báo cáo CEO cuối ca** trong `STUDIO_FINAL_REPORT.md` (số game cũ/mới, tính năng flagship đã xong, kết quả build/test/QA, blocker còn lại, kế hoạch ca tiếp theo).

---

## 6. CẤU TRÚC FILE ĐIỀU PHỐI (ĐỂ KHÔNG MẤT TRÍ NHỚ KHI CHẠY DÀI)

Tạo và cập nhật gọn nhẹ (mỗi file súc tích, không viết tiểu luận dài):
- `STUDIO_STATE.md`: Mốc giờ, phase hiện tại, tổng số game, danh sách flagship status (`TODO`/`WIP`/`PLAYABLE`/`VERIFIED`), bước tiếp theo.
- `STUDIO_BACKLOG.md`: Danh sách task ưu tiên theo P0/P1/P2/P3 (luôn duy trì ≥ 5 task sẵn sàng).
- `STUDIO_LOG.md`: Nhật ký 1–2 dòng mỗi batch xong (`[HH:MM] DONE <id> - <tóm tắt> - tsc/test/qa`).
- `STUDIO_BLOCKERS.md`: Task nào bị `SKIPPED` sau 3-Strike kèm lý do để CEO xem lại sau.
- `docs/specs/<id>.md`: Spec ngắn (≤ 40 dòng) cho từng game flagship / kiến trúc lớn trước khi code.

---

## 7. ĐỊNH DẠNG BÁO CÁO NGẮN KHI CHỐT CA (HOẶC KHI CEO KIỂM TRA)

```markdown
# BÁO CÁO STUDIO GAMEVERSE
- **Thời gian / Phase:** ...
- **Kho game:** Trước X → Sau Y game (+Z game mới)
- **5 Flagship:**
  - `moba`: [status] - ...
  - `warrior-h5`: [status] - ...
  - `freefire` (`survival`): [status] - ...
  - `pubg`: [status] - ...
  - `gta6`: [status] - ...
- **Kiểm định:** `tsc` (...) | `vitest` (...) | `build` (...) | `qa` (...)
- **Blockers (đã cô lập):** ... (xem `STUDIO_BLOCKERS.md`)
- **Đề xuất ca tiếp theo:** ...
```

---

## 8. PROMPT KÍCH HOẠT CA ĐÊM (COPY-PASTE DÙNG NGAY CHO FREEBUFF)

> Đọc `FREEBUFF_CEO_DIRECTIVE.md` và lập tức kích hoạt **Chế độ Công ty Game Tự hành (Autonomous Marathon Mode)** trong **5–6 tiếng liên tục**.  
> Bạn là Studio Head của GameVerse. Hãy tự lập `STUDIO_STATE.md`, `STUDIO_BACKLOG.md`, `STUDIO_LOG.md`, `STUDIO_BLOCKERS.md`, tự nghiên cứu, chia subagent song song nếu công cụ hỗ trợ (hoặc chạy hàng đợi nội bộ nếu không), liên tục xây dựng/nâng cấp theo lộ trình Giờ 1 → Giờ 6: kiến trúc cổng Y8 + 5 flagship (`freefire`/`survival`, `moba`, `warrior-h5`, `pubg`, `gta6`) + sản xuất thêm game mới theo dây chuyền + test/QA tự động.  
> **Luật tối cao:** TUYỆT ĐỐI KHÔNG dừng lại hỏi tôi giữa chừng. Gặp quyết định thì tự chọn phương án tốt nhất. Gặp lỗi quá 3 lần thì cô lập vào `STUDIO_BLOCKERS.md` rồi chuyển ngay sang task tiếp theo. Luôn giữ `tsc`/unit test/build xanh ở mỗi checkpoint và tiếp tục vòng lặp cho tới khi hết mục tiêu/thời lượng ca chạy. Bắt đầu ngay từ Giờ 1.

---

## 9. HIẾN PHÁP ĐỒ HỌA 2.5D, GÓC QUAY CAMERA & MỸ THUẬT ANIME (BẮT BUỘC — KHÔNG NGOẠI LỆ)

Sau đợt rà soát thực tế của CEO, các bản game đầu **chưa đạt chuẩn thị giác**: còn phẳng, thiếu góc quay camera, nhân vật đơn giản như hình khối/người que. Từ giờ **mọi game mới và mọi đợt đại tu** BẮT BUỘC tuân thủ Hiến pháp Đồ họa sau:

### 9.1. Danh sách CẤM TUYỆT ĐỐI (Vi phạm = FAIL ngay lập tức)
- **CẤM người que (stick figure):** không vẽ chân/tay bằng `ctx.lineTo` mỏng 1 nét, không dùng 1 hình tròn + 2 đường gạch làm người.
- **CẤM chấm tròn / ô vuông trơ** làm tướng, chiến binh, NPC, cảnh sát, quái vật, boss hay động vật.
- **CẤM bản đồ 1 màu phẳng:** không để nền đất là 1 `fillRect` đơn điệu; không vẽ tòa nhà/trụ/tường bằng hình chữ nhật 2D phẳng không có mặt đứng, mái và bóng đổ.
- **CẤM camera chết cứng:** các game hành động/flagship bắt buộc có camera động phản ứng theo gameplay.

### 9.2. Chuẩn 2.5D & Góc Quay Camera (Tất cả Flagship + Arcade chính)
1. **Phối cảnh 2.5D Oblique / Isometric:** Mọi công trình, tường, trụ, đá, cây, thùng hàng phải có:
   - Mặt mái/đỉnh + mặt đứng có chiều cao (`wallH`) + viền sáng cạnh trên.
   - Bóng đổ mềm theo **1 hướng nắng thống nhất** + bóng tiếp xúc (contact shadow) dưới chân mọi thực thể.
   - **Y-sorting** chuẩn theo tọa độ `groundY` để nhân vật đi trước/sau công trình đúng chiều sâu.
2. **Môi trường nhiều lớp (Parallax & Depth):** Tối thiểu 3–4 lớp nền parallax cho game side-view (`warrior-h5`, `dino`, `flappy`); tile họa tiết + cỏ/nước/bụi bay có chuyển động cho game top-down 2.5D (`moba`, `gta6`, `pubg`, `survival`).
3. **Camera động có cảm xúc (Dùng chung `src/engine/cam25d.ts`):**
   - `follow` mượt có `look-ahead` theo hướng di chuyển/ngắm bắn.
   - `zoom` động theo tình huống (lái xe nhanh → zoom xa, ADS ngắm súng → zoom dịch về tâm ngắm, nhảy dù → zoom từ bầu trời xuống đảo, ulti/hạ boss → zoom sát + speed lines).
   - `shake(trauma)` có góc xoay nhẹ (roll) + `hit-stop` ngắn ở đòn chí mạng.

### 9.3. Chuẩn Nhân Vật Anime Cel-Shaded (Dùng chung `src/engine/animeChar.ts`)
Mọi nhân vật chính, tướng, kẻ địch, NPC, cảnh sát phải đạt chuẩn tối thiểu:
- **Tỷ lệ anime/chibi đẹp mắt** (rõ đầu, cổ, vai, thân, hông, bắp tay/chân có khối), **render & cache ở độ phân giải 2× (HiDPI)** trên OffscreenCanvas.
- **Tóc nhiều lớp:** lớp tóc sau, tóc mai, mái trước nhọn, dải sáng sheen cắt ngang.
- **Khuôn mặt có hồn:** mống mắt gradient, đồng tử, 2 đốm sáng highlight, lông mày đổi theo trạng thái (`idle`/`attack`/`hurt`/`ulti`).
- **Trang phục/giáp & phụ kiện nhiều lớp:** cổ áo, giáp vai, thắt lưng, áo choàng/khăn bay theo pha thời gian hoặc vận tốc, giày/bốt, balo/mũ giáp rõ nét.
- **Đổ bóng Cel-Shading 2–3 bậc** + viền ink tối hài hòa + **rim light** ngược sáng + vũ khí chi tiết + smear/afterimage khi chém hoặc lướt.
- **Portrait anime** đồng bộ trên HUD / màn chọn nhân vật / thanh máu boss.

### 9.4. Cổng Kiểm Định Thị Giác (Visual QA Gate)
- Trước khi đánh dấu một game là `DONE`, bắt buộc chạy Playwright QA (`$env:QA_ONLY="<id>"; npm run qa`), kiểm tra **ảnh chụp thực tế** (1280×720) với 4 câu hỏi:
  1. Nhìn ảnh có thấy **chiều sâu 2.5D** (mặt đứng + bóng đổ + Y-sort/parallax) không?
  2. Có thấy **nhân vật chi tiết phong cách anime**, tuyệt đối không phải người que/hình tròn không?
  3. **Góc quay camera / ánh sáng / VFX** có làm khung hình sống động, đáng chơi như game studio không?
  4. Có bất kỳ **console error / pageerror / chữ đè nhau** nào không?
- Nếu bất kỳ câu nào là **"CHƯA"** → **tự chấm FAIL** và tiếp tục nâng cấp trước khi sang task mới.

### 9.5. Chế độ Pre-Prompt (Thay thế cho 1 prompt 6 tiếng)
Khi nền tảng không chạy liên tục 5–6 tiếng trong 1 prompt, sử dụng bộ **12 Pre-Prompt chuyên sâu** tại `FREEBUFF_PREPROMPTS.md` (P01 → P12), mỗi prompt khóa 1 mục tiêu sắc bén để Freebuff làm **cực sâu và cực đẹp**, không dàn trải hời hợt.

