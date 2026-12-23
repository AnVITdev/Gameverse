# GTA6: Neon City — spec flagship

## Ý tưởng
Thành phố mở góc nhìn thứ ba 2.5D/3D (phép chiếu xiên có xoay, camera xoay theo xe), nhịp nhanh: đi bộ, cướp xe, lái xe drift giữa phố neon,
gây chú ý để bị cảnh sát truy đuổi 1–5 sao, vừa chạy vừa làm nhiệm vụ giao hàng 2 chặng để kiếm tiền.

## Logic thuần (`src/games/gta6/logic.ts`)
- Bản đồ `CITY = 3000`, `GRID = 6` đường lớn mỗi trục (`ROAD_LINES = [250, 750, 1250, 1750, 2250, 2750]`), 5×5 ô phố (`CELL = 500`), bến cảng ven biển ở cạnh đông và nam.
  lòng đường rộng `ROAD_HALF = 50`.
- Toà nhà (`BUILDINGS`) dựng theo 4 mẫu bố cục cố định; ô (1,1) là công viên (không va chạm),
  ô (2,2) là sở cảnh sát (`POLICE_POINT = 1250,1250`), ô (0,3) là gara.
- Va chạm: `hitSolid`, `resolveCircle` (đẩy hình tròn ra khỏi toà nhà, kẹp trong bản đồ),
  `onRoad`, `nearestRoadPoint`.
- Người chơi đi bộ tốc độ 195, máu 100; bắn súng hitscan (tầm 330, bán kính lệch 0.38 rad, 30 sát thương/viên, nhịp 0.26s).
  Bắn nơi công cộng khi chưa bị truy nã sẽ được 1 sao.
- Xe: mô hình vận tốc thế giới `vx, vy` tách thành dọc/ngang theo hướng đầu xe.
  Ga 400, phanh 720, lùi tối đa 190, tối đa 540, đánh lái 2.9 rad/s theo tốc độ.
  Bám ngang 9.5 khi thường, 1.6 khi phanh tay → drift thật (vận tốc giữ hướng cũ khi đầu xe xoay).
  Đâm tường: `crash`, mất tốc độ, mất máu xe nếu va mạnh; xe hết máu → `explode`, người chơi bị hất ra (−20 máu),
  xe hồi lại sau 6 giây trên đường gần nhất.
  Cán người đi bộ: người ngã, +1 sao truy nã.
- Truy nã 1–5 sao: mỗi sao gọi 3 cảnh sát (tối đa 15), xuất hiện cách người chơi ≥ 520m.
  Cảnh sát đuổi, giữ khoảng cách ~110–170, nổ súng trong 300m (tỉ lệ trúng 42% + 3%/sao; trong xe thì xe hấp thụ phần lớn).
  Ẩn khỏi tầm nhìn cảnh sát (440m) liên tục `WANTED_COOLDOWN = 14`s → giảm 1 sao.
- Người đi bộ & giao thông: tuần tra trên vỉa hè (`SIDEWALK = 38`) và làn đường (cách tim 24), rẽ ở giao lộ, quấn vòng ở mép bản đồ.
- Nhiệm vụ: 2 chặng, `MISSION_TIME = 42`s (giảm dần theo số nhiệm vụ, tối thiểu 26s),
  thưởng `MISSION_REWARD = [500, 800, 1200, 1800, 2600]`; hết giờ → thất bại, đặt lại mục tiêu, không mất tiền.
- Chu kỳ ngày/đêm `DAY_LEN = 150`s, `nightFactor(clock)` cho 0 (ngày) → 1 (đêm).
- Hết máu: `over = 'busted'` nếu đang bị truy nã, ngược lại `'wasted'`; sau đó mô phỏng đứng yên.

## Hiển thị (`src/games/gta6/index.ts`)
- Nền thành phố vẽ 1 lần vào canvas phụ 2000×2000: vỉa hè, nhựa đường, vạch vàng đôi, vạch qua đường,
  toà nhà có bóng đổ + viền neon + cửa sổ sáng + điều hoà mái + biển hiệu (POLICE / GARAGE / HOTEL),
  công viên có cây, hồ nước, đèn. Mỗi khung hình chỉ blit vùng nhìn thấy.
- Camera mượt theo người chơi / xe, rung màn khi va chạm, nổ, trúng đạn.
- Xe có đèn gầm neon, đèn pha chiếu ban đêm, đèn hậu, vệt drift; cảnh sát nhấp nháy đèn đỏ/xanh + thanh máu + còi hú.
- HUD: tiền mặt + kỷ lục + sao truy nã nhấp nháy + thanh máu; thẻ nhiệm vụ (chặng, thưởng, thanh thời gian, hướng & khoảng cách);
  minimap (đường, ô phố, công viên, gara, mục tiêu, cảnh sát, người chơi); tốc độ km/h + bền xe + chữ DRIFT!;
  banner tên khu vực (3×3 vùng) khi đi sang vùng mới; mưa rào + chớp theo giờ trong ngày (`rainFactor`);
  banner sự kiện; gợi ý phím; nút cảm ứng cho máy touch.
- Menu: tiêu đề neon GTA6 — NEON CITY, camera trôi qua thành phố, thẻ tính năng, kỷ lục tiền mặt.
- Kết thúc: WASTED / BUSTED, thống kê tiền, nhiệm vụ, thời gian, điểm; lưu kỷ lục tiền mặt (`gta6:best`) và `recordScore`.
- Âm thanh tổng hợp: súng, trúng đạn, hạ cảnh sát, cán người, va chạm, nổ, lên/xuống xe, nhận tiền, còi hú, đếm giờ.

## Test (`tests/gta6.test.ts`, 34 test)
Bản đồ & va chạm, vào/ra xe, tăng tốc/lùi/đánh lái, drift phanh tay, đâm tường, xe nổ & hồi, cán người,
truy nã & sinh cảnh sát, đuổi/bắn/trúng/trượt, hết máu busted, hạ cảnh sát, giảm truy nã khi mất dấu,
nhiệm vụ 2 chặng & thưởng, hết giờ, ngày/đêm, giao thông, người đi bộ không vào toà nhà.

## QA
`QA_ONLY="gta6" QA_OUT="$TEMP/gvqa-gta6" node scripts/qa.mjs http://127.0.0.1:4173` — menu → chơi → lên xe → drift → xuống xe → bắn → pause → cuối.
