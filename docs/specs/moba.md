# Spec — `moba` (GameVerse Flagship #2)

## Mục tiêu
Vertical slice MOBA top-down 2D chơi thật: 3 lane (Top/Mid/Bot), trụ, nhà chính, lính theo wave, rừng + bùa, tướng Q/W/E/R, AI đồng đội/địch, minimap, K/D/A.

## Bản đồ
- 48×48 ô, 3 lane nối căn cứ Đỏ (góc dưới trái) và Xanh (góc trên phải).
- Mỗi đội: 1 nhà chính, 2 trụ mỗi lane (6 trụ), 4 bãi rừng (1 bùa xanh hồi nhanh hồi chiêu).
- Sông ở giữa chéo.

## Lính
- Wave mỗi 22 giây, 4 lính (3 lính thường + 1 lính xa), đi theo waypoint lane, đánh mục tiêu gần.

## Tướng (3)
- `kiem` (Kiếm Sĩ): Q chém mạnh, W lướt, E khiên, R xoáy kiếm diện rộng.
- `phap` (Pháp Sư): Q cầu lửa, W làm chậm, E dịch chuyển, R thiên thạch.
- `xathu` (Xạ Thủ): Q bắn xuyên, W tăng tốc, E lùi, R mưa tên.

## Hồi chiêu / năng lượng / kinh nghiệm
- CD theo kỹ năng, năng lượng hồi dần, EXP lên cấp tăng chỉ số.

## AI
- Lính/đồng đội đẩy lane, farm lính, đánh tướng địch khi đông hơn, rút về khi máu thấp, hồi máu tại căn cứ.

## Thắng
- Phá nhà chính đối phương.

## Test (`tests/moba.test.ts`)
- Lane path, spawn wave, trụ bắn lính, kỹ năng gây sát thương + CD, AI rút lui, thắng khi nhà chính vỡ.
