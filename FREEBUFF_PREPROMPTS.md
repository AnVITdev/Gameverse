# FREEBUFF_PREPROMPTS.md — MEGA-WAVE & VÒNG LẶP VÔ HẠN (PHIÊN BẢN VIỆC TO)

> **Cập nhật theo phản hồi CEO:** Các task nhỏ kiểu P01/P02 khiến Freebuff làm quá nhanh (vài phút) và dễ làm hời hợt. Bản mới này gộp thành **5 MEGA-PROMPT (khối lượng cực nặng)** + **1 VÒNG LẶP VÔ HẠN (Infinite Loop Prompt)** để bạn có thể **nhân bản/dán lặp lại 10–30 lần** vào hàng đợi Pre-Prompt của Freebuff.

**Cách xếp hàng đợi (Queue) tối ưu nhất:**
1. Xếp lần lượt **MEGA-1 → MEGA-5** (mỗi prompt là 1 đại công trình full-stack: Engine + Art Anime + 2.5D + Camera + Gameplay + Audio + Playwright Screenshot QA + Tự sửa lỗi).
2. Sau MEGA-5, **dán lặp lại `LOOP-PROMPT` bao nhiêu lần tùy thích** (ví dụ 10–20 lần). Mỗi lần chạy, `LOOP-PROMPT` tự đọc `STUDIO_LOOP.md`, tự chọn hạng mục **điểm thấp nhất / còn xấu nhất / chưa xong**, tự nâng cấp lên chuẩn studio + chụp ảnh QA + chấm lại điểm + cập nhật `STUDIO_LOOP.md` + chuẩn bị mục tiêu tiếp theo cho vòng sau.

---

## MEGA-1 — Nền móng Engine 2.5D + Anime Art + Đại tu TOÀN BỘ `warrior-h5` & `moba`

```text
Đọc Mục 9 (Hiến pháp Đồ họa 2.5D & Anime) trong FREEBUFF_CEO_DIRECTIVE.md.
Đây là **MEGA-WAVE 1 (đại công trình, CẤM làm qua loa, CẤM dừng hỏi giữa chừng)**. Bạn phải hoàn thành TRỌN GÓI 4 hạng mục lớn sau trong 1 lượt duy nhất:

1. XÂY `src/engine/cam25d.ts` (+ `tests/cam25d.test.ts`):
   - Camera 2.5D động: follow có damping + look-ahead, zoom lerp động theo sự kiện, shake(trauma) có roll nhẹ, pan/focusAt cho cinematic intro/ulti/boss, worldToScreen/screenToWorld hỗ trợ oblique foreshortening (scaleY ~0.75).
   - Helper vẽ 2.5D thật: `drawExtrudedBox`, `drawCylinder25D`, `drawCastShadow` (theo hướng nắng thống nhất), `sortByGroundY`, `drawSunlightRays`, `drawFogLayer`, `createAmbientDust`.

2. XÂY `src/engine/animeChar.ts` (+ `tests/animeChar.test.ts`):
   - Hệ thống vẽ & cache OffscreenCanvas HiDPI (2×) nhân vật phong cách **ANIME CEL-SHADED** — CHẤM DỨT VĨNH VIỄN người que / chấm tròn / hình khối đơn giản.
   - Tóc nhiều lớp + highlight sheen, mắt gradient + 2 đốm sáng, lông mày biểu cảm theo pose, giáp/trang phục nhiều lớp, áo choàng/khăn bay theo vận tốc & sin(t), viền ink tối hài hòa, rim-light ngược sáng, vũ khí chi tiết (`katana`, `greatsword`, `spear`, `rifle`, `sniper`, `dual_pistol`, `staff`, `bow`, `shield`, `fist`), 6 pose (`idle`, `run`, `attack`, `dash`, `hurt`, `down`) + `drawAnimePortrait`.
   - Tạo tối thiểu 12 preset nhân vật anime đẹp, khác biệt rõ rệt (MOBA, Warrior H5, PUBG, Free Fire, GTA6, Arcade).

3. ĐẠI TU TOÀN DIỆN `src/games/warrior-h5/`:
   - Gắn `cam25d.ts` + `animeChar.ts`: thay toàn bộ nhân vật chính, quái và Boss thành nhân vật anime chi tiết (Boss to, giáp/sừng/telegraph đỏ rõ, portrait anime ở HUD).
   - Đấu trường parallax 4 lớp + sàn 2.5D có phối cảnh/bụi/vết nứt.
   - Camera zoom động khi combo cao/ulti (dim nền, speed lines anime, hit-stop, crescent smear, afterimage dash, screen-shake).
   - Đẩy sâu gameplay: ít nhất 2 pattern Boss mới (AOE telegraph + charge/summon), combo scaling, nâng cấp chỉ số/bậc lưu `localStorage`, audio procedural (chém, trúng, ulti, boss roar).

4. ĐẠI TU TOÀN DIỆN `src/games/moba/`:
   - Bản đồ 3 đường oblique 2.5D: Trụ, Nhà chính, Tường rừng, Bệ đá có mặt đứng + mái + bóng đổ dài; sông phản sáng + bờ kè; bụi cỏ đung đưa mờ khi tướng nấp; Y-sorting chuẩn.
   - Toàn bộ tướng/lính/quái rừng vẽ chi tiết bằng `animeChar.ts` (không chấm tròn).
   - Camera follow + look-ahead + tự nới zoom khi combat lớn/ulti. Skill indicator sắc nét, VFX Q/W/E/R nhiều lớp. Minimap radar rõ + icon kỹ năng + avatar anime.
   - Cải thiện AI tướng (farm, ăn rừng, đẩy lính, rút lui khi thấp máu, giao tranh quanh trụ).

5. KHỞI TẠO `STUDIO_LOOP.md` (bảng điểm chất lượng `/10` cho TOÀN BỘ 25 game + Hub theo 4 tiêu chí: 2.5D, Camera, Anime Art, Gameplay/Audio).

Kiểm định bắt buộc trước khi kết thúc:
- `npx tsc --noEmit` PASS
- `npx vitest run tests/cam25d.test.ts tests/animeChar.test.ts tests/warrior-h5.test.ts tests/moba.test.ts` PASS
- Chạy Playwright QA: `$env:QA_ONLY="warrior-h5"; npm run qa` và `$env:QA_ONLY="moba"; npm run qa`
- Tự soi screenshot thật: nếu còn phẳng, còn người que, lỗi console, hoặc dưới 8/10 -> **TỰ SỬA NGAY** rồi chụp lại cho đến khi đạt mới xong.
```

---

## MEGA-2 — Đại tu TOÀN DIỆN 3 siêu phẩm bắn súng & thế giới mở: `gta6`, `pubg`, `survival` (Free Fire)

```text
Đọc Mục 9 (Hiến pháp Đồ họa 2.5D & Anime) trong FREEBUFF_CEO_DIRECTIVE.md.
Đây là **MEGA-WAVE 2 (đại công trình, CẤM làm qua loa, CẤM dừng hỏi)**. Phải đại tu TOÀN DIỆN cả 3 siêu phẩm sau bằng `src/engine/cam25d.ts` và `src/engine/animeChar.ts`:

1. `src/games/gta6/` (Thành phố mở Vice City 2.5D thực thụ):
   - Tất cả tòa nhà vẽ 2.5D extruded có mặt đứng nhiều tầng, cửa sổ sáng đèn ấm/neon, ban công/biển hiệu, mái chi tiết (điều hòa/sân thượng), bóng đổ theo hướng nắng.
   - Đường nhựa kẻ vạch, vỉa hè nổi gờ 2.5D, vạch sang đường, đèn đường, cây cọ đung đưa, sóng biển lấp lánh, Y-sorting chuẩn.
   - Xe hơi nhiều lớp (bóng gầm, thân bóng, kính phản chiếu, đèn pha nón sáng ban đêm, đèn phanh, khói & vệt drift).
   - Nhân vật chính, NPC, cảnh sát vẽ bằng `animeChar.ts` (CẤM người que/chấm tròn).
   - Chu kỳ ngày/hoàng hôn/đêm neon + camera zoom out khi lái nhanh/look-ahead xa, zoom in khi đi bộ/bắn súng.
   - Cải thiện AI giao thông né nhau tại ngã tư + chiến thuật cảnh sát theo Wanted 1–5 sao + hoàn thiện chuỗi 4–5 nhiệm vụ đa dạng có thưởng tiền lưu `localStorage`.

2. `src/games/pubg/` (Tactical Battle Royale 2.5D):
   - Địa hình phân vùng cỏ/đất/đá/đường mòn, bụi cỏ đung đưa, đá có khối & bóng đổ.
   - Nhà cửa/kho/tường bê tông vẽ khối 2.5D có mặt đứng, cửa ra vào, **mái nhà tự động fade alpha** khi người chơi bước vào bên trong.
   - Cây có thân 2.5D + nhiều lớp tán lá + bóng đổ dài. Loot có icon sắc nét + viền rarity.
   - Chiến binh người chơi & bot render bằng `animeChar.ts` (hiển thị mũ/giáp cấp 1–3, balo, súng dài AR/SMG/Shotgun/Sniper).
   - Camera look-ahead mạnh theo hướng ngắm; khi bật ADS/scope zoom mượt & dịch về tâm ngắm kèm vignette.
   - Micro-kick giật camera, muzzle flash chiếu sáng, vỏ đạn văng, tracer, khói bụi trúng tường, tường bo xanh lượn sóng.
   - AI biết nấp vật cản, chạy bo sớm, quay về hướng tiếng súng.

3. `src/games/survival/` (Free Fire 2.5D):
   - Bổ sung/đại tu **pha nhảy dù 2.5D**: camera bắt đầu zoom cao thấy toàn cảnh đảo + mây bay qua, nhân vật mang dù lượn nghiêng đáp xuống với bóng dù thu nhỏ dần rồi zoom mượt vào góc chơi 2.5D.
   - Đảo/nhà/container/rương/cây dừa 2.5D có mặt đứng & bóng đổ. Tường keo bom (gloo wall) dạng 2.5D năng lượng.
   - Skin anime đường phố rực rỡ bằng `animeChar.ts`, headshot burst vàng-đỏ, hit-marker, vòng sáng hồi máu, airdrop thả dù giữa trận, kill-feed icon vũ khí, audio procedural chân thực hơn.
   - Nút cảm ứng mobile tối ưu không đè nhân vật.

Kiểm định bắt buộc:
- `npx tsc --noEmit` PASS
- `npx vitest run tests/gta6.test.ts tests/pubg.test.ts tests/survival.test.ts` PASS
- Chạy Playwright QA cho cả 3: `gta6`, `pubg`, `survival`. Tự soi screenshot, sửa ngay mọi điểm còn phẳng/xấu/lỗi console.
- Cập nhật điểm số & trạng thái mới vào `STUDIO_LOOP.md`.
```

---

## MEGA-3 — Đại tu Toàn Bộ Nhóm Action/Arcade (6 game) + Tạo 3 Game Mới Đẳng Cấp Cao

```text
Đọc Mục 9 (Hiến pháp Đồ họa 2.5D & Anime) trong FREEBUFF_CEO_DIRECTIVE.md.
Đây là **MEGA-WAVE 3 (đại công trình, CẤM làm qua loa, CẤM dừng hỏi)**. Hoàn thành trọn gói:

1. ĐẠI TU ĐỒ HỌA 2.5D, ÁNH SÁNG & ANIME CHO 6 GAME (`horror`, `boom`, `dino`, `flappy`, `brick`, `pong`):
   - `horror`: Ánh sáng đèn pin nón sáng raycast/bóng che mềm theo tường đá 2.5D có mặt đứng & rêu ẩm; nhân vật & quái vẽ bằng `animeChar.ts`/quái chi tiết (cấm chấm tròn); sương mù + hạt bụi + nhịp tim/bước chân.
   - `boom`: Sân gạch/gỗ khối 2.5D có mặt đứng + bóng đổ; nhân vật anime sắc nét (`animeChar.ts`); bom bóng loáng + tia lửa; nổ đa lớp có sóng xung kích & khói tan.
   - `dino`: Parallax 4 lớp ngày-đêm mượt (núi, mây, mặt trăng, mặt đất cát có đá/cỏ); nhân vật/khủng long vẽ cel-shaded có đuôi/mắt sáng/chân bước mượt (cấm hình chữ nhật đen).
   - `flappy`: Bầu trời parallax 3–4 lớp; ống cống có ánh sáng kim loại/đá nổi 2.5D; nhân vật/chim vỗ cánh có lông chi tiết cel-shaded.
   - `brick`: Nền cyber/space có chiều sâu lưới xa dần; gạch pha lê nổi khối + vỡ mảnh; bóng có đuôi năng lượng & tia lửa va chạm.
   - `pong`: Sân thể thao tương lai 2.5D nghiêng nhẹ, phản chiếu mặt bàn, bóng tăng tốc có trail + spark + shake nhẹ.

2. SẢN XUẤT MỚI 2–3 GAME FLAGSHIP PHỤ / THỂ LOẠI HOT TRÊN Y8 (đầy đủ `logic.ts`, `tests/<id>.test.ts`, `index.ts`, entries, html, đăng ký hub/vite/standalone/qa/covers):
   - Gợi ý ưu tiên cao:
     - `towerdefense` (Thủ thành 2.5D anime: đường mòn nổi khối, nhiều loại tháp có hoạt ảnh bắn/nâng cấp, wave quái chi tiết có HP bar, boss, VFX phép thuật).
     - `roguelike` (Đấu trường sinh tồn kiểu Vampire Survivors 2.5D anime: nhân vật `animeChar.ts`, đàn quái 2.5D, lên cấp chọn 3 thẻ kỹ năng, tiến hóa vũ khí, nam châm hút ngọc XP).
     - `drift` (Đua xe Drift 2.5D góc nhìn chéo: xe nhiều lớp có vệt lốp/khói/đèn pha, đường đua có khán đài/cây/gờ curb 2.5D, camera zoom động theo tốc độ & drift combo).
   - Nếu game nào đã có thì chọn thể loại mới chưa có trong `src/games/`.

Kiểm định bắt buộc:
- `npx tsc --noEmit` PASS
- `npx vitest run` (các game vừa sửa + game mới) PASS
- Playwright QA screenshot cho `horror`, `boom`, `dino` + các game mới. Tự sửa lỗi console/hình xấu.
- Cập nhật `STUDIO_LOOP.md`.
```

---

## MEGA-4 — Đại tu Mỹ thuật 2.5D Toàn Bộ Nhóm Board/Puzzle (13 game)

```text
Đọc Mục 9 (Hiến pháp Đồ họa 2.5D & Anime) trong FREEBUFF_CEO_DIRECTIVE.md.
Đây là **MEGA-WAVE 4 (đại công trình, CẤM làm qua loa, CẤM dừng hỏi)**.
Nâng cấp đồng loạt 13 game trí tuệ/cờ (`chess`, `oanquan`, `ludo`, `caro`, `sokoban`, `mecung`, `pikachu`, `minesweeper`, `2048`, `tetris`, `sudoku`, `memory`, `whack`) từ "phẳng cơ bản" thành "chất liệu studio 2.5D tinh xảo":

- Chất liệu thật (procedural canvas texture): vân gỗ ấm có thớ (`chess`, `oanquan`, `caro`, `ludo`), đá/giấy cổ (`sudoku`, `minesweeper`), gạch pha lê/kính mờ (`2048`, `tetris`), vườn cỏ đất nổi (`whack`).
- Khối 2.5D có độ dày cạnh dưới, highlight cạnh trên và bóng đổ tiếp xúc (`chess` quân cờ có khối nổi, `oanquan` sỏi/quan bóng mượt, `sokoban` thùng gỗ & tường đá 2.5D, `mecung` tường 2.5D có đèn).
- **Bắt buộc dùng `animeChar.ts`** cho nhân vật trong `sokoban` và `mecung` (chibi anime sắc nét, CẤM chấm tròn/người que).
- `whack`: vẽ chuột/linh vật cel-shaded chi tiết có tai/mắt/biểu cảm choáng khi bị đập + búa gỗ hoạt ảnh quật + bụi đất văng.
- `pikachu` & `memory`: thẻ bài nổi 2.5D có hiệu ứng lật mượt, tia nối năng lượng/ánh sáng quét qua khi ăn cặp.
- `tetris` & `2048`: hiệu ứng xóa dòng/gộp ô nổ hạt, rung nhẹ, combo banner sắc nét.
- Giữ nguyên logic thuần đã test xanh; chỉ nâng cấp đồ họa, juice, SFX và UI.

Kiểm định bắt buộc:
- `npx tsc --noEmit` PASS
- `npx vitest run` (test toàn bộ nhóm board/puzzle) PASS
- Playwright QA screenshot mẫu cho `sokoban`, `oanquan`, `chess`, `whack`, `mecung`. Tự soi ảnh & sửa chỗ còn xấu.
- Cập nhật `STUDIO_LOOP.md`.
```

---

## MEGA-5 — Cổng Game Y8 Đẳng Cấp Studio + Kiến Trúc Mở Rộng 1.000 Game + Tổng Nghiệm Thu Build

```text
Đây là **MEGA-WAVE 5 (đại công trình hoàn thiện nền tảng Y8, CẤM dừng hỏi)**. Thực hiện trọn gói:

1. KIẾN TRÚC DATA-DRIVEN (1 nguồn dữ liệu duy nhất để mở rộng 100 → 1.000 game):
   - Tạo `src/hub/registry.ts` (hoặc `src/games/registry.json`) chứa toàn bộ metadata cho TẤT CẢ game hiện có trong `src/games/` (id, tên, thể loại, tags, flagship, mô tả ngắn, điều khiển, rating).
   - Đồng bộ `vite.config.ts`, `scripts/standalone.mjs`, `scripts/qa.mjs`, `src/hub/main.ts` đọc/khớp 100% với danh sách game thật (không sót game nào).

2. NÂNG CẤP TRANG CHỦ `index.html` + `src/hub/` LÊN ĐẲNG CẤP Y8 / POKI:
   - Hero Showcase nổi bật tôn vinh 5 siêu phẩm (`moba`, `warrior-h5`, `gta6`, `pubg`, `survival`) có chuyển slide/spotlight mượt, badge thể loại, nút "Chơi ngay" nổi bật.
   - Thanh tìm kiếm tức thì theo tên/tag + bộ lọc thể loại (`Tất cả`, `Flagship`, `Action`, `Battle Royale`, `MOBA`, `Open World`, `Strategy`, `Puzzle`, `Arcade`, `Board`).
   - Mục "Vừa chơi", "Yêu thích" (`localStorage`), thống kê số game, sao/điểm cao từ `gv:stats`.
   - Giao diện tối ưu cả desktop (1280×720) lẫn mobile, không tràn ngang, card có hiệu ứng hover nâng khối 2.5D.

3. ẢNH BÌA ĐỒNG BỘ & ĐẸP (`public/covers/*.jpg`):
   - Kiểm tra mọi game trong `src/games/` đều có ảnh bìa trong `public/covers/`.
   - Nâng cấp `scripts/make-covers.mjs` hoặc render bìa mới sắc nét từ screenshot/canvas 2.5D thật cho 5 flagship và các game mới.

4. TỔNG KIỂM ĐỊNH:
   - `npx tsc --noEmit` PASS
   - `npm test` PASS
   - `npm run build` PASS (tạo đủ `dist/` + `public/downloads/*.html`)
   - Playwright QA cho Hub (`index.html`) + 5 flagship.
   - Cập nhật `STUDIO_LOOP.md` (bảng điểm toàn diện) + `STUDIO_VISUAL_AUDIT.md` liệt kê trung thực game nào còn dưới 9/10 để `LOOP-PROMPT` tiếp tục cày.
```

---

## LOOP-PROMPT — VÒNG LẶP VÔ HẠN (COPY-PASTE LẶP LẠI 10–30 LẦN VÀO QUEUE!)

> **Cách dùng:** Dán nguyên khối dưới đây lặp đi lặp lại vào hàng đợi Pre-Prompt của Freebuff (5, 10, 20 lần…). Mỗi lần chạy, nó sẽ tự đọc `STUDIO_LOOP.md`, **tự chọn 2–3 việc nặng nhất còn yếu nhất**, nâng cấp thật sâu, chụp ảnh QA tự soi, sửa đến khi điểm tăng lên thật rồi mới ghi lại cho vòng tiếp theo!

```text
Đọc `FREEBUFF_CEO_DIRECTIVE.md` (đặc biệt Mục 9 — Hiến pháp Đồ họa 2.5D & Anime) và `STUDIO_LOOP.md`.
Nếu `STUDIO_LOOP.md` chưa tồn tại, hãy tự quét toàn bộ thư mục `src/games/` và tạo `STUDIO_LOOP.md` với bảng điểm hiện tại `/10` (4 tiêu chí: 2.5D Depth, Camera Angles, Anime Art/No-Stick-Figure, Gameplay/Audio) cùng danh sách game chưa tồn tại có tiềm năng lớn trên Y8.

NHIỆM VỤ CỦA VÒNG LẶP NÀY (CHẾ ĐỘ STUDIO TỰ HÀNH — CẤM LÀM VIỆC MINI, CẤM DỪNG HỎI):
1. CHỌN 1 GÓI CÔNG VIỆC NẶNG (bắt buộc làm cả 2 vế A + B trong cùng 1 lượt):
   - **Vế A — Nâng cấp sâu 2 game điểm thấp nhất trong `STUDIO_LOOP.md`:** (ưu tiên 5 flagship nếu bất kỳ tiêu chí nào < 9/10, sau đó tới các game còn lại). Với MỖI game, nâng cấp thật sự cả:
     * Đồ họa 2.5D (extrusions, mặt đứng, mái, bóng đổ hướng nắng, Y-sort, texture, parallax, ánh sáng động).
     * Nhân vật Anime Cel-Shaded (`src/engine/animeChar.ts` — tuyệt đối 0 người que / 0 chấm tròn).
     * Góc quay Camera động (`src/engine/cam25d.ts` — zoom theo tình huống, look-ahead, shake/roll, hit-stop, cinematic ulti/intro).
     * Chiều sâu Gameplay/AI/VFX/Audio (cơ chế mới, AI thông minh hơn, pattern boss/wave mới, SFX procedural dày hơn, unit test mới).
   - **Vế B — Mở rộng kho Y8:** Xây mới **1 game hoàn chỉnh** theo thể loại chưa có trong `src/games/` (đầy đủ `logic.ts` + `tests/<id>.test.ts` + `index.ts` dùng `cam25d.ts` & `animeChar.ts` + entry/html + registry/vite/standalone/qa/cover), HOẶC nếu đã ≥ 40 game thì dành toàn bộ sức nâng cấp chiều sâu + tối ưu 60 FPS + shader/lighting cho 5 flagship.

2. KIỂM ĐỊNH THỊ GIÁC & TỰ SỬA (BẮT BUỘC):
   - `npx tsc --noEmit` PASS
   - `npx vitest run` (các game vừa sửa + game mới) PASS
   - Chạy Playwright QA (`$env:QA_ONLY="<id>"; npm run qa`) cho TỪNG game vừa sửa và game mới.
   - Tự soi screenshot thật: chấm lại 4 tiêu chí (`/10`) một cách khắt khe. Nếu bất kỳ game nào còn phẳng, nhân vật xấu/đơn giản, camera cứng, hoặc còn lỗi console -> **TỰ SỬA NGAY** trong lượt này trước khi kết thúc.

3. CẬP NHẬT `STUDIO_LOOP.md` (để vòng lặp tiếp theo chạy nối tiếp):
   - Tăng số `ITERATION` lên +1.
   - Cập nhật điểm số mới, ghi ngắn gọn 3–5 dòng đã nâng cấp gì.
   - Đề xuất rõ **NEXT_TARGET** (2 game yếu nhất + 1 game mới kế tiếp) cho lần chạy `LOOP-PROMPT` sau.
   - Nếu `git` sẵn sàng và toàn bộ test/tsc xanh, `git add` + `git commit -m "loop-iter-<N>: <tóm tắt>"`.

Luật tối cao: TUYỆT ĐỐI KHÔNG dừng lại hỏi tôi. Gặp lỗi quá 3 lần ở 1 hạng mục nhỏ thì cô lập ghi vào `STUDIO_BLOCKERS.md` rồi hoàn thành các hạng mục còn lại trong gói công việc này.
```
