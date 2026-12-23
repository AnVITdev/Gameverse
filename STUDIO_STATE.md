# STUDIO_STATE — GameVerse

- **Cập nhật:** 2026-12-23 (Giờ 4 · phiên 6h thứ 2 · nâng cấp 2.5D/3D)
- **Phase:** 5/5 Flagship PLAYABLE (`gta6`, `freefire`, `moba`, `warrior-h5`, `pubg`); GTA6 đã lên góc nhìn thứ ba 2.5D/3D
- **Tổng số game:** 23 (18 cũ + `moba` + `warrior-h5` + `pubg` + `gta6`)
- **Nguồn dữ liệu game:** `src/registry/games.json` (Hub, Vite, standalone, QA, make-bg đều đọc từ đây)
- **Kiểm định gần nhất:** `tsc` PASS | `vitest` 24 file / 377 test PASS | `build` PASS | `qa` hub + toàn bộ 23 game PASS (0 console error) | offline `gta6` PASS

## 5 Flagship

| id | trạng thái | ghi chú |
|---|---|---|
| `freefire` (`survival`) | PLAYABLE | 16 đấu thủ, nhảy dù chọn điểm đáp, loot 46+ món (súng 4 bậc, giáp 3 bậc, mũ 3 bậc, thuốc, tường băng), 3 nhân vật (Alok/Kelly/Chrono) có kỹ năng chủ động, 18 nhà che đạn dạng khối 2.5D (tường, cửa, cửa sổ sáng, mái băng dốc), máy biết nhặt đồ và né bo, bo 5 pha, minimap, kill-feed, 27 test |
| `moba` | PLAYABLE | 3 lane, 12 trụ, 2 nhà chính, lính wave 20s, 4 bãi rừng (2 bùa), 3 tướng Q/W/E/R, AI đẩy đường/farm/rút lui, shop 4 món, minimap, K/D/A, kill-feed, pause, 12 test. Đồ họa mới: sông có sóng, đường đất, tháp pha lê, rune nhà chính, bãi quái |
| `warrior-h5` | PLAYABLE | Action RPG 6 đợt, 2 boss (đập đất → lao húc → gọi đệ, nổi giận 50% máu), combo 3 đòn, lướt i-frame, nộ khí + tuyệt kỹ Q, rớt vàng/máu/nộ, 3 nâng cấp, bậc chiến binh 1–8, lưu/tiếp tục, nút cảm ứng, 24 test |
| `pubg` | PLAYABLE | Battle royale top-down, bản đồ 2400m 4 vùng, 47 vật cản, 5 súng đạn đạo, 4 phụ kiện, loot 47 món, nạp/đổi súng, stamina, cúi, băng cứu thương, bo 5 pha, 15 AI nghe tiếng súng, minimap ping + kill-feed, nút cảm ứng, 32 test. Nền địa hình cache canvas phụ 2400×2400. Vật cản 2.5D: nhà có tường + mái dốc, thùng gỗ khối hộp, gò đá, cây thân + tán |
| `gta6` | PLAYABLE | Neon City, **góc nhìn thứ ba 2.5D/3D** (`render.ts`: phép chiếu xiên có xoay, tháp nhiều tầng thu nhỏ dần có mái riêng + mặt kính + ăng-ten đèn nhấp nháy + biển neon trên nóc, cửa hàng tầng trệt kính ấm + mái hiên neon, cột đèn giao thông, sóng nước chạy, quầng đèn đường ban đêm, taxi/van/sedan, người đi bộ có chân bước, sắp xếp xa→gần, camera xoay theo xe): thành phố mở 3000m 25 ô phố (5×5, 6 tuyến đường mỗi trục) + 3 công viên + 3 gara + sở cảnh sát + bến cảng ven biển, mưa rào + chớp theo giờ, banner 9 khu vực, 18 xe giao thông + 40 người đi bộ, đi bộ/lên xuống xe, lái xe drift (phanh tay), giao thông 10 xe, 22 người đi bộ, truy nã 1–5 sao (tối đa 15 cảnh sát, còi hú, mất dấu 14s giảm sao), xe nổ & hồi sau 6s, nhiệm vụ giao hàng 2 chặng có thưởng, chu kỳ ngày/đêm 150s, minimap, kỷ lục tiền mặt, nút cảm ứng, 34 test |

## Nâng cấp đồ họa & tối ưu (phiên này)
1. **Auto post-FX toàn cục** (`src/engine/core.ts`): game nào chưa có `postFX` riêng sẽ tự nhận lớp WebGL bloom + chromatic + vignette (tắt khi `?fx=0`, giảm chuyển động, máy ≤ 2 nhân).
2. **Trang game** (`src/engine/ui.css`): nền aurora chuyển động, lưới mờ, thanh trên gradient, quầng sáng quanh khung canvas, nút glass.
3. **Hub** (`src/hub/style.css` + `index.html`): quầng sáng hero, tia lướt thẻ, cover phóng to khi hover, hero card chính là GTA6.
4. **MOBA**: vẽ lại toàn bộ chiến trường (cỏ mảng, hoa, sông sóng chạy, đường đất, tháp 2.5D pha lê, bãi quái rune, bóng đổ lính/tướng).
5. **GTA6**: nền thành phố neon cache 2000×2000; xe có đèn pha/đèn gầm neon; cảnh sát nhấp nháy đèn; minimap.
6. **Tối ưu**: cache nền tĩnh PUBG (2400²) và MOBA (1600²) vào canvas phụ, mỗi khung hình chỉ blit vùng nhìn thấy; `scripts/perf.mjs` đo ScriptDuration/TaskDuration mỗi khung (headless Chromium render phần mềm: pubg −12%, moba −10% thời gian script/khung).

## Bước tiếp theo
1. Template engine `src/engine/templates/` + lô game casual mới (tower defense, roguelike mini, drift, zombie wave...).
2. Daily challenge chung trên Hub.
3. P2/P3: tướng thứ 4 cho `moba`, ảnh bìa AI cho `gta6` (khi dịch vụ ảnh rảnh), rà QA toàn bộ game.
