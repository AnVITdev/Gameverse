# Spec — `freefire` (nâng cấp từ `survival`)

## Mục tiêu
Battle royale 2D top-down theo chuẩn Free Fire: 16 đấu thủ (bạn + 15 máy), nhảy dù chọn điểm đáp, loot nhiều bậc, giáp/mũ/khiên, kỹ năng nhân vật chủ động, tường băng, vòng bo nhiều pha, máy biết nhặt đồ, minimap và kill-feed.

## Luật chơi
- **Nhảy dù (`phase: 'drop'`)**: bản đồ 16 ô, người chơi di chuột / WASD chọn điểm, Space hoặc nhấn vào bản đồ để hạ cánh. Máy được dàn ngẫu nhiên cách người chơi ít nhất 340 đơn vị. Sinh 46 món loot khắp đảo + 2 món cạnh mỗi nhà.
- **Loot** (`Pickup.kind` + `tier`):
  - `med`: hồi 35 máu.
  - `gun`: 4 bậc, chỉ nâng cấp khi bậc cao hơn súng đang cầm (Súng ngắn → Tiểu liên → Súng trường → Súng săn).
  - `armor`: giáp 60 / 95 / 140 điểm theo bậc 1–3; hấp thụ 50% sát thương đạn cho tới khi hết.
  - `helmet`: bậc 1–3, mỗi bậc giảm 12% sát thương đạn (tối đa 36%).
  - `wall`: tường băng, mang tối đa 3; nhấn F (hoặc bấm nút) đặt sau lưng theo hướng ngắm, chặn đạn cả hai phía, tồn tại 15 giây.
- **Nhân vật** (`CHARACTERS`, chọn ở menu, lưu `survival:char`):
  - Alok (🎧): hồi 45 máu + tăng tốc 25% trong 4 giây, hồi chiêu 22s.
  - Kelly (👟): tăng tốc 60% trong 3,5 giây, hồi chiêu 14s.
  - Chrono (🛡️): khiên 60 điểm chặn sát thương trước cả giáp, hồi chiêu 26s.
- **Vật cản**: 18 nhà/tường đá sinh tất định theo rng, không đè hành lang giữa và không chồng nhau; chặn đạn nhưng không chặn đường đi.
- **Sát thương đạn**: khiên → giáp (50%) → mũ (12%/bậc) → máu.
- **Vòng bo**: 5 pha thu nhỏ (1500 → 920 → 580 → 330 → 150 → 40), chờ 15s, thu 11s; sát thương tăng mỗi pha và bỏ qua giáp/khiên.
- **Máy**: né bo, chọn mục tiêu gần nhất, giữ khoảng cách theo tầm súng, đi ngang né đòn, đi nhặt đồ có ích trong bán kính 400 (ưu tiên khi máu thấp hoặc đồ ở gần hơn mục tiêu), nhặt đồ khi đi qua.
- **Kết thúc**: chết → hạng = số người còn sống + 1; còn 1 người → vô địch.

## Điều khiển
| Hành động | Phím / chuột | Chạm |
|---|---|---|
| Di chuyển | WASD / mũi tên | (chưa có joystick ảo) |
| Bắn (tự ngắm) | Space hoặc giữ chuột | giữ màn hình |
| Kỹ năng | E | nút E trên HUD |
| Tường băng | F | nút F trên HUD |
| Tạm dừng / menu | P / Esc | bấm màn hình khi tạm dừng |

## File
- `src/games/survival/logic.ts` — logic thuần (không phụ thuộc DOM).
- `src/games/survival/index.ts` — render, HUD, menu chọn nhân vật, bản đồ nhảy dù.
- `tests/survival.test.ts` — 27 unit test.
- `scripts/qa.mjs` — kịch bản QA `survival` (menu → nhảy dù → chơi → kỹ năng → tường băng).
