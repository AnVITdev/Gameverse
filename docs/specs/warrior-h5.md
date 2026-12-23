# Spec — `warrior-h5` (Chiến Binh Tối Thượng H5)

## Mục tiêu
Action RPG / đối kháng tốc độ cao trên một sân đấu ngang: combo 3 đòn, lướt có i-frame, nộ khí + tuyệt kỹ, 6 đợt địch với 2 boss có pattern riêng, rớt đồ, nâng cấp, thăng bậc chiến binh, lưu tiến trình.

## Luật chơi
- **Nhân vật**: 120 máu, 22 sát thương, tốc độ 300; sân đấu x ∈ [90, 1190], mặt đất y = 560; nhảy có trọng lực (đỉnh ~100 px); đang ở trên không (y > 30) thì né đòn cận chiến và tên.
- **Combo 3 nhịp**: J / Space. Sát thương ×1 / ×1.2 / ×1.9, tầm 96 / 110 / 124. Nhịp 3 là đòn nặng: đẩy lùi 60, gây choáng 0.4s (ngắt gồng đòn), hit-stop 0.08s, rung màn. Cửa sổ nối combo 0.42s.
- **Lướt (K / Shift)**: 0.16s với tốc độ 950, i-frame 0.32s, hồi chiêu 0.85s; né hoàn toàn đòn cận chiến, đạn và đòn boss khi còn i-frame.
- **Nộ khí**: +7 mỗi đòn trúng, +10 mỗi mạng hạ, đồ `rage` +20, tối đa 100. Tuyệt kỹ **Q** tiêu toàn bộ nộ: sát thương ×3.4 cho mọi địch trong bán kính 320, đẩy lùi 110, choáng, hit-stop 0.09s, rung màn 0.55, bất tử 0.65s. Tuyệt kỹ không tự sinh nộ.
- **Địch** (`ENEMY_DEFS`, nhân theo đợt: máu +7%/đợt, sát thương +5%/đợt):
  - `grunt` Cướp Đường: 48 máu, 10 sát thương, chậm rồi vụt.
  - `archer` Cung Thủ: 36 máu, giữ khoảng cách 260–440, gồng 0.5s rồi bắn tên (520 px/s).
  - `brute` Tướng Cướp: 120 máu, 20 sát thương, gồng 0.7s, đòn đẩy lùi mạnh.
  - `boss` Thủ Lĩnh Cướp (đợt 3, 420 máu) / Ma Vương Hắc Ám (đợt 6, 760 máu, nhanh hơn): vòng pattern **đập đất → lao húc → gọi đệ**; đập đất trúng vùng bán kính 210 phía trước; lao húc 520 px/s tối đa 700 px; gọi 2 lính; nổi giận khi ≤ 50% máu (+25% tốc độ, gồng ngắn hơn).
- **6 đợt** (`WAVES`): theo hàng đợi thời gian; xong đợt hồi 15% máu và +20 vàng, mở pha nghỉ để nâng cấp.
- **Rớt đồ**: vàng (mọi địch), hồi máu/bóng nộ (tỉ lệ, boss rơi chắc chắn); tự nhặt trong bán kính 70, đồ hết hạn sau 18 giây.
- **Nâng cấp** (chỉ ở pha nghỉ): Rèn kiếm +6 sát thương (50 × cấp), Luyện giáp +30 máu tối đa & hồi đầy (40 × cấp), Bình máu hồi 50% (25 + 3 × đợt).
- **Bậc chiến binh**: `1 + floor((đợt đã qua + cấp kiếm + cấp giáp) / 4)`, tối đa 8; mỗi bậc +8% sát thương.
- **Lưu tiến trình**: `RunSnap` lưu ở đầu mỗi pha nghỉ (`warrior-h5:save`), `resumeRun` kẹp dữ liệu hợp lệ; kỷ lục đợt (`warrior-h5:best`), số lần vô địch (`warrior-h5:wins`).

## Điều khiển
| Hành động | Phím | Nút trên màn hình |
|---|---|---|
| Di chuyển | A/D hoặc ←/→ | ◀ ▶ |
| Nhảy | W / ↑ | ⤒ |
| Đánh (giữ để đánh liên tục) | J hoặc Space | ⚔ |
| Lướt bất tử | K hoặc Shift | 💨 |
| Tuyệt kỹ (khi đầy nộ) | Q | 🔥 |
| Nâng cấp ở pha nghỉ | 1 / 2 / 3 | bấm thẻ |
| Sang đợt kế | Space / Enter | nút ĐỢT TIẾP THEO |
| Tạm dừng / về menu | P / Esc | bấm nút |

## File
- `src/games/warrior-h5/logic.ts` — logic thuần.
- `src/games/warrior-h5/index.ts` — render, HUD, menu, pha nghỉ, kết thúc, nút cảm ứng.
- `tests/warrior-h5.test.ts` — 24 unit test.
- `scripts/qa.mjs` — kịch bản QA `warrior-h5`.
