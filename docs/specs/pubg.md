# Spec — `pubg` (PUBG: Chiến Trường Sinh Tồn)

## Mục tiêu
Battle royale chiến thuật top-down 2.5D: bản đồ lớn chia vùng địa hình, đạn đạo có tốc độ/tầm/độ giật/độ toả, phụ kiện súng, stamina, bo 5 pha, 15 đối thủ AI nghe tiếng súng và biết tìm chỗ nấp.

## Bản đồ (2400 × 2400)
- **Vùng địa hình** (`TERRAIN`): Khu Phố Cổ (220,220,760×760), Kho Vũ Khí (1440,1400,640×640), 2 đường mòn (ngang y 1080–1200, dọc x 1100–1220), còn lại là đồng cỏ.
- **Vật cản**: 14 nhà trong phố, 9 thùng quân dụng trong kho, ~24 đá/cây rải đồng cỏ; chặn di chuyển, chặn đạn và chặn tầm nhìn (`lineClear`).
- **Spawn**: 16 điểm cố định; người chơi ở ngã tư đường mòn (1180,1180), tự né vật cản.
- **Loot**: ~47 món (súng, đạn, băng cứu thương, giáp, 4 phụ kiện), đồ xịn tập trung ở Kho Vũ Khí.

## Súng (`WEAPONS`)
| id | bậc | sát thương | nhịp | băng | tầm | tốc độ đạn | độ toả | giật | tiếng |
|---|---|---|---|---|---|---|---|---|---|
| pistol P92 | 1 | 20 | 320 | 12 | 520 | 1500 | 0.035 | 0.05 | 560 |
| smg UMP45 (tự động) | 2 | 15 | 660 | 30 | 500 | 1400 | 0.055 | 0.026 | 640 |
| shotgun S686 (8 mảnh) | 2 | 12×8 | 140 | 2 | 330 | 1200 | 0.16 | 0.08 | 820 |
| ar M416 (tự động) | 3 | 23 | 600 | 30 | 780 | 1800 | 0.03 | 0.03 | 760 |
| sniper Kar98k | 4 | 78 | 48 | 5 | 1400 | 2600 | 0.006 | 0.1 | 980 |

- **Đạn**: mỗi viên là một thực thể có vận tốc, tầm (`maxDist`), kiểm tra đoạn thẳng với vật cản và nhân vật; súng săn bắn 8 mảnh.
- **Độ giật/độ toả**: mỗi phát cộng `recoil` vào `bloom` (trần `bloomMax`), ngừng bắn 0.16s thì dịu 2.4/s; góc đạn = hướng ngắm ± độ toả. Cúi ×0.72, chạy ×1.25.
- **Phụ kiện**: `scope` tầm nhìn 520→720; `silencer` bán kính tiếng súng còn 38%; `extmag` băng +35%; `grip` giảm 35% giật & độ toả.
- **Nạp/đổi súng**: R nạp (tự nạp khi hết băng mà còn đạn dự trữ), Q đổi 2 ô súng; bán tự động cần nhấn lại, tự động giữ cò.

## Người chơi
- 100 máu, 16px bán kính, tốc 205; **Shift** chạy nước rút ×1.45 đốt 24 stamina/s, hồi 16/s, hết stamina phải hồi ≥ 25 mới chạy tiếp; **C** cúi ×0.55 tốc, giảm độ toả; **H** băng cứu thương hồi 45 máu sau 1.8s (bắn sẽ ngắt).
- Giáp cấp 0/1/2 giảm sát thương còn 100% / 75% / 55%; đạn dự trữ tối đa 300, tối đa 5 băng cứu thương.

## AI & bo
- 15 máy 80 máu, tên riêng, xuất phát có súng (45% P92, 30% UMP, 15% S686, 10% tay không), tự nhặt súng/đạn/băng khi đi qua.
- **Nghe tiếng súng**: phát bắn tạo ping bán kính = tiếng súng (giảm thanh thì nhỏ hơn) trên minimap; máy trong bán kính (trừ khi đang giao tranh/nấp) chuyển sang `hunt` tới vị trí tiếng súng (±45px nhiễu) trong 7s.
- **Tầm nhìn** 560px (người chơi cúi: 380px) và phải thông thoáng; trạng thái: `roam`/`loot` → `hunt` → `fight` (né ngang, giữ khoảng cách, ngắm dần, bắn đạn thật, nạp khi hết băng) → `cover` (máu < 45% & còn băng: nấp sau vật cản gần nhất, hồi 35 máu sau 1.4s) → `rotate` (ngoài bo: chạy về tâm, ưu tiên cao nhất).
- **Bo** (`ZONE_PHASES`): 5 pha bán kính 1100 → 780 → 520 → 300 → 120, mỗi pha chờ 26/20/16/14/12s rồi siết 16/14/12/10/9s về tâm mới ngẫu nhiên nằm trong vòng an toàn; ngoài bo mất 1.5/2.5/4/7/10 HP/giây.
- Kết thúc: chết → `over`, hạng = số máy còn sống + 1; hạ hết 15 máy → `win`, hạng #1.

## Điều khiển
| Hành động | Phím / chuột | Nút cảm ứng |
|---|---|---|
| Di chuyển | WASD / mũi tên | ▲ ◀ ▶ ▼ |
| Ngắm | Chuột (cảm ứng: tự ngắm địch gần nhất) | — |
| Bắn | Space / giữ chuột | 🔥 |
| Chạy nước rút | Shift | 💨 (bật/tắt) |
| Cúi | C / Ctrl | — |
| Nạp đạn / đổi súng / hồi máu | R / Q / H | ↻ / ⇄ / ✚ |
| Tạm dừng / về menu | P / Esc | — |

## File
- `src/games/pubg/logic.ts` — logic thuần; `tests/pubg.test.ts` — 32 unit test.
- `src/games/pubg/index.ts` — render, HUD, minimap, menu, kết thúc, nút cảm ứng.
- `scripts/qa.mjs` — kịch bản QA `pubg`.
