// Onboarding + cài đặt dùng chung cho các game chưa có hướng dẫn/cài đặt riêng.
// Hiện một lần ở lần chơi đầu (lưu gv:<id>:onboarded), mở lại bằng nút ❓ ở góc phải trên.
// Không import gì từ core để tránh vòng lặp module.

interface Help {
  title: string;
  goal: string;
  keys: string[];
  tips: string[];
}

const HELP: Record<string, Help> = {
  '2048': {
    title: 'Ghép Số 2048',
    goal: 'Trượt các ô số để gộp hai ô giống nhau thành ô gấp đôi. Cố gắng tạo ô 2048.',
    keys: ['Mũi tên / WASD hoặc vuốt trên màn hình để trượt bàn.', 'Z: hoàn tác 1 bước.', 'Chọn bàn 4×4 hoặc 5×5 ở menu.'],
    tips: ['Giữ ô lớn nhất ở một góc, tránh trượt lên xuống liên tục.', 'Mỗi lần gộp hợp lệ được tính điểm; lập kỷ lục mới nhận thêm XP.'],
  },
  basketball: {
    title: 'Bóng Rổ 3 Điểm',
    goal: 'Kéo từ quả bóng theo hướng ngược lại rồi thả để ném vào rổ trong 60 giây. Ném ngoài vạch 3 điểm được 3 điểm; ném sạch không chạm vành là SWISH +1.',
    keys: ['Chuột hoặc ngón tay: nhấn gần bóng, kéo ngược hướng ném rồi thả.', 'Đường bóng dự đoán hiện ngay trên sân.'],
    tips: ['Vào liên tiếp để cộng COMBO — chuỗi càng dài điểm càng cao.', 'SWISH giữ chuỗi combo, hãy nhắm ném thật sạch.'],
  },
  boom: {
    title: 'Bùm! Bùm!',
    goal: 'Đặt bom phá thùng gỗ và hạ 3 đối thủ máy để giành chiến thắng.',
    keys: ['WASD / mũi tên: di chuyển.', 'Space hoặc Enter: đặt bom.', 'Nhặt 5 loại sức mạnh rơi ra từ thùng gỗ.', 'P / Esc: tạm dừng.'],
    tips: ['Đặt bom rồi lùi ra xa trước khi nó nổ; bom có thể nổ dây chuyền.', 'Nhặt sức mạnh tăng số bom và tầm nổ để ép đối thủ.'],
  },
  brick: {
    title: 'Phá Gạch',
    goal: 'Dùng thanh đỡ làm bóng nảy phá hết gạch qua 5 màn. Gạch cứng cần nhiều lần đập, gạch thép không phá được.',
    keys: ['Chuột / ngón tay hoặc ← →: di chuyển thanh đỡ.', 'Space hoặc bấm vào sân: bắn bóng.', 'P / Esc: tạm dừng.'],
    tips: ['Bắt vật phẩm rơi để nhận bóng tách, thanh dài, làm chậm hoặc thêm mạng.', 'Đưa thanh đỡ về giữa khi bóng nảy nhanh.'],
  },
  caro: {
    title: 'Cờ Ca-rô 5 ô',
    goal: 'Xếp đủ 5 quân liên tiếp trên bàn 15×15 để thắng.',
    keys: ['Chạm hoặc nhấn chuột vào ô trống để đặt quân.', 'Chọn đấu với máy hoặc 2 người chơi chung máy ở menu.'],
    tips: ['Vừa tấn công vừa chặn: ưu tiên chặn khi máy có 4 quân liên tiếp.', 'Tạo hai thế 4 quân cùng lúc để buộc đối thủ thua.'],
  },
  chess: {
    title: 'Cờ Vua',
    goal: 'Chiếu bí vua đối phương. Chơi với AI 3 mức, chọn Trắng/Đen và đồng hồ Rapid 10 phút hoặc Blitz 3 phút.',
    keys: ['Nhấn quân rồi nhấn ô đích để đi; chấm sáng là nước hợp lệ.', 'Có gợi ý, hoàn tác và biên bản nước đi.', 'Ván tự lưu để chơi tiếp lần sau.'],
    tips: ['Đưa quân ra giữa bàn, giữ vua an toàn và nhập thành sớm.'],
  },
  dino: {
    title: 'Khủng Long Lướt Gió',
    goal: 'Nhảy qua xương rồng và né thằn lằn bay càng lâu càng tốt. Tốc độ tăng dần, đổi ngày sang đêm ở 700 điểm.',
    keys: ['Space / ↑ / chạm: nhảy (giữ để nhảy cao hơn).', '↓ / giữ chạm: cúi.', 'Giữa không trung nhấn ↓ để rơi nhanh.', 'P: tạm dừng.'],
    tips: ['Nhảy ngắn qua xương rồng đơn, nhảy sớm hơn khi gặp cụm dài.'],
  },
  drift: {
    title: 'Đua Xe Drift',
    goal: 'Chạy 3 vòng qua các vòng vàng theo thứ tự và drift càng lâu càng nhiều điểm (combo tới ×5).',
    keys: ['W / ↑: ga · S / ↓: phanh.', 'A / D hoặc ← / →: đánh lái.', 'Space / Shift: phanh tay để drift.', 'Trên cảm ứng: dùng các nút ga, phanh, lái và phanh tay trên màn hình.'],
    tips: ['Vào cua sớm, giữ ga nhẹ và phanh tay để trượt đuôi; drift liên tục nhân combo.', 'Tránh lao ra cỏ vì sẽ mất tốc độ.'],
  },
  flappy: {
    title: 'Vượt Chướng Ngại',
    goal: 'Vỗ cánh bay qua các ống xanh. Càng nhiều điểm, ống càng hẹp và nhanh hơn.',
    keys: ['Space / ↑ / W / chạm: vỗ cánh.', 'P: tạm dừng.'],
    tips: ['Vỗ đều tay, giữ chim ở giữa khe ống.'],
  },
  football: {
    title: 'Bóng Đá Sân Cỏ',
    goal: 'Bạn cầm Đội Đỏ 4v4 đấu máy trong 90 giây. Ghi nhiều bàn hơn đối thủ để thắng.',
    keys: ['WASD / mũi tên: di chuyển cầu thủ gần bóng nhất.', 'Space hoặc J: sút bóng.', 'Cảm ứng: dùng nút ảo góc trái màn hình.'],
    tips: ['Đưa cầu thủ đến gần bóng rồi sút về phía đồng đội để chuyền.', 'Sút xa khung thành ngay khi có khoảng trống.'],
  },
  gta6: {
    title: 'GTA6: Neon City (2.5D)',
    goal: 'Thành phố mở Neon City: nhận nhiệm vụ giao hàng 2 chặng kiếm tiền, lái xe drift và chiến đấu khi bị truy nã 1–5 sao.',
    keys: ['WASD / mũi tên: đi bộ / lái xe.', 'J: bắn · F: lên / xuống xe · Space hoặc Shift: phanh tay drift.', 'C hoặc V: đổi góc camera.', 'Trên cảm ứng: dùng nút ảo trên màn hình.'],
    tips: ['Đỗ xe gần điểm giao hàng để nhận tiền nhanh.', 'Tránh đám cảnh sát khi mới 1–2 sao, đừng để bị bao vây.'],
  },
  horror: {
    title: 'Ánh Sáng Cuối Đường',
    goal: 'Tìm đủ 3 Ấn mỗi tầng để mở cửa thoát, giữ pin đèn pin và đừng để quái chạm vào bạn. Mê cung ngẫu nhiên 3 tầng.',
    keys: ['WASD / mũi tên: di chuyển.', 'Shift: chạy nhanh (tốn sức, gây tiếng động).', 'E: mở cửa / tương tác · Q: thì thầm chỉ hướng Ấn gần nhất.', 'Esc: tạm dừng.'],
    tips: ['Quái đánh hơi theo tiếng bước chân — đi chậm khi ở gần nó.', 'Xuống tầng sâu hơn được hồi 35% pin.'],
  },
  idle: {
    title: 'Anh Hùng Nhàn Rỗi',
    goal: 'Anh hùng tự chém quái theo DPS; cày vàng để mua nâng cấp, leo tầng vô tận và hạ trùm mỗi 10 tầng.',
    keys: ['Click hoặc Space: chém tay gây thêm sát thương.', 'Phím 1–4 hoặc click thẻ: mua nâng cấp.', 'Esc: về menu.'],
    tips: ['Mua Kiếm Sắc trước để tăng DPS, sau đó Hào Quang và Vương Miện để tăng vàng.'],
  },
  ludo: {
    title: 'Cờ Cá Ngựa',
    goal: 'Bạn là quân Đỏ, đấu 3 máy: tung xúc xắc, ra quân khi được 6, bắt quân đối thủ và đưa đủ 4 ngựa về đích trước.',
    keys: ['Space hoặc nút 🎲: tung xúc xắc.', 'Nhấn vào quân muốn đi (hoặc chọn trong danh sách nước đi).'],
    tips: ['Tung được 6 thì được tung thêm; giữ quân ở nhà khi đối thủ sắp về để chặn.'],
  },
  mahjong: {
    title: 'Mạt Chược',
    goal: 'Ghép các cặp gạch giống nhau và giải hết bàn cờ trước khi hết thời gian.',
    keys: ['Chạm hoặc nhấn chuột vào 2 gạch giống nhau còn tự do (không bị gạch khác che).'],
    tips: ['Ưu tiên mở các lớp trên cùng để lộ gạch bên dưới.', 'Gạch tự do là gạch không bị che bên trái hoặc bên phải.'],
  },
  mecung: {
    title: 'Mê Cung Kinh Điển',
    goal: 'Ăn hết chấm trong mê cung và né 4 hồn ma. Ăn viên năng lượng để biến ma thành màu xanh và ăn điểm chuỗi 200–1600.',
    keys: ['Mũi tên / WASD hoặc D-pad cảm ứng: di chuyển.', 'P / Esc: tạm dừng.'],
    tips: ['Ăn viên năng lượng khi ma ở gần để ăn chuỗi điểm cao.', 'Qua màn ma chạy nhanh hơn — nhớ đường vòng.'],
  },
  memory: {
    title: 'Trí Nhớ',
    goal: 'Lật thẻ tìm các cặp hình giống nhau. Ghép đúng liên tiếp nhân chuỗi điểm, xong nhanh có thưởng thêm.',
    keys: ['Chạm hoặc nhấn chuột vào thẻ để lật.', 'Chọn Dễ 6 cặp, Thường 8 cặp hoặc Khó 12 cặp ở menu.'],
    tips: ['Ghi nhớ vị trí các thẻ đã lật; ghép đúng liên tiếp để nhân điểm.'],
  },
  minesweeper: {
    title: 'Dò Mìn',
    goal: 'Mở hết các ô không có mìn. Số trên ô là số mìn trong 8 ô kề. Lần mở đầu tiên luôn an toàn.',
    keys: ['Chuột / chạm: mở ô.', 'Chuột phải hoặc giữ lâu / nút cắm cờ: cắm cờ.', 'Mở nhanh khi đủ cờ.'],
    tips: ['Đánh số kỹ trước khi mở ô mới; đặt cờ để đánh dấu mìn chắc chắn.'],
  },
  moba: {
    title: 'MOBA 3v3',
    goal: 'Cùng 2 đồng đội AI đẩy đường, phá trụ và nhà chính đối phương trong đấu trường 3v3.',
    keys: ['WASD / mũi tên / giữ chuột: di chuyển.', 'Q W E R hoặc bấm nút: kỹ năng.', 'B: cửa hàng trang bị · P: tạm dừng.'],
    tips: ['Rút lui khi thấp máu; mua trang bị ở cửa hàng để mạnh nhanh hơn.'],
  },
  oanquan: {
    title: 'Ô Ăn Quan',
    goal: 'Rải đá vòng quanh bàn, ăn quan dây chuyền và ăn quan 10 điểm; ai nhiều điểm hơn thắng.',
    keys: ['Chạm hoặc nhấn chuột vào ô của bạn rồi chọn hướng rải.', 'Phím H: xem luật chi tiết.'],
    tips: ['Ưu tiên ô có nhiều đá để ăn dây chuyền; canh nước máy định ăn để chặn.'],
  },
  pikachu: {
    title: 'Kết Nối',
    goal: 'Nối hai ô hình giống nhau bằng đường đi tối đa 2 lần gấp để xóa chúng. Xóa hết bàn trước khi hết giờ.',
    keys: ['Chạm / nhấn chuột lần lượt vào 2 ô giống nhau.', 'Dùng nút Gợi ý và Xáo trộn khi bí.'],
    tips: ['Nối nhanh và liên tiếp để nhân chuỗi điểm; nối hết sớm được thưởng tốc độ.'],
  },
  pong: {
    title: 'Bóng Bàn',
    goal: 'Đưa bóng qua vợt máy; chạm 7 điểm trước để thắng. Bóng nảy càng lâu càng nhanh, đập mép vợt bóng bật chéo.',
    keys: ['1P: kéo chuột / chạm hoặc W/S, ↑/↓ để điều khiển vợt trái.', '2P: W/S cho vợt trái, ↑/↓ cho vợt phải.', 'Space / 1: chơi với máy · 2: 2 người · P: tạm dừng.'],
    tips: ['Đón bóng bằng mép vợt để đổi hướng bất ngờ.', 'Khi bóng nhanh, đưa vợt về giữa sân.'],
  },
  pubg: {
    title: 'PUBG: Chiến Trường Sinh Tồn',
    goal: 'Sinh tồn trước 15 đối thủ AI, né bo 5 pha và là người cuối cùng đứng vững.',
    keys: ['WASD: đi · Shift: chạy nước rút · C: cúi.', 'Chuột: ngắm · Space / nhấn chuột: bắn · R: nạp đạn · Q: đổi súng.', 'E/F: nhặt đồ, hồi máu · H: hồi máu nhanh · P: tạm dừng.'],
    tips: ['Nhặt súng, giáp và ống ngắm sớm; tiếng súng thu hút AI ở gần.', 'Chạy vào bo trước khi nó khép.'],
  },
  rhythm: {
    title: 'Nhạc Điệu',
    goal: 'Nhấn đúng phím khi nốt chạm vạch vàng để ghi điểm. Combo tăng điểm, timing hoàn hảo (Perfect) được thưởng.',
    keys: ['D F J K: 4 làn.', 'Chạm / nhấn chuột vào làn tương ứng trên cảm ứng.', 'Enter / R: chơi lại · Esc: menu.'],
    tips: ['Đọc nốt trước một nhịp, giữ nhịp đều quan trọng hơn bấm nhanh.'],
  },
  roguelike: {
    title: 'Đấu Trường Bất Tận',
    goal: 'Nhân vật tự bắn quái gần nhất; bạn chạy né, hút ngọc XP và chọn 1 trong 3 nâng cấp mỗi lần lên cấp. Sống càng lâu điểm càng cao.',
    keys: ['WASD / mũi tên: chạy.', 'Bấm chuột hoặc phím 1 / 2 / 3: chọn nâng cấp.', 'P: tạm dừng.'],
    tips: ['Giữ khoảng cách với đám đông và ưu tiên nâng cấp tia bắn, sát thương khi đông quái.', 'Trùm xuất hiện theo thời gian — để dành khoảng trống để né.'],
  },
  snake: {
    title: 'Rắn Thần',
    goal: 'Ăn táo để dài ra và lấy điểm, đừng đâm tường hoặc đâm thân mình. Có combo ×5, táo vàng, cổng dịch chuyển và chướng ngại vật theo cấp.',
    keys: ['Mũi tên / WASD hoặc vuốt: đổi hướng.', 'P hoặc Esc: tạm dừng.'],
    tips: ['Ăn nhanh liên tiếp để giữ combo ×5.', 'Cổng màu dịch chuyển bạn tới cổng cùng màu.'],
  },
  sokoban: {
    title: 'Đẩy Thùng',
    goal: 'Đẩy mọi thùng vào ô đích qua 20 màn khó dần. Càng ít bước càng nhiều sao.',
    keys: ['Mũi tên / WASD, chuột hoặc vuốt: di chuyển và đẩy thùng.', 'Z: hoàn tác không giới hạn · R: chơi lại màn.'],
    tips: ['Không đẩy thùng vào góc chết; nghĩ trước thứ tự đẩy rồi mới đi.'],
  },
  space: {
    title: 'Bắn Tàu Vũ Trụ',
    goal: 'Điều khiển phi thuyền né và bắn hạ tàu địch. Mỗi wave địch đông và nhanh hơn.',
    keys: ['A/D hoặc ←/→: di chuyển · Space: bắn · B: dùng bom.', 'Trên cảm ứng: kéo ngang để di chuyển, chạm để bắn.', 'P: tạm dừng · Esc: menu.'],
    tips: ['Dùng bom khi bị vây nhiều tàu địch.'],
  },
  sudoku: {
    title: 'Điền Số Sudoku',
    goal: 'Điền số 1–9 vào bàn 9×9 sao cho mỗi hàng, cột và khối 3×3 không trùng số. Đề ngẫu nhiên mỗi ván, 3 mức Dễ/Thường/Khó, 3 lượt gợi ý và Thử thách hôm nay.',
    keys: ['Chạm / nhấn chuột vào ô rồi bấm số 1–9 (hoặc gõ phím số).', 'Space / Backspace: xóa số · P: tạm dừng.'],
    tips: ['Dùng nút Gợi ý (còn 3 lượt) khi bí.', 'Điền các hàng/cột có nhiều số trước.'],
  },
  survival: {
    title: 'Free Fire: Đảo Sinh Tồn',
    goal: 'Nhảy dù xuống đảo, loot súng/giáp và là người cuối cùng sống sót trong vòng bo 5 pha trước 15 đối thủ.',
    keys: ['WASD / chuột: chọn điểm nhảy dù · Space hoặc nhấn bản đồ: nhảy.', 'WASD: di chuyển · chuột: ngắm · Space / nhấn: bắn · Shift: chạy.', 'E: kỹ năng nhân vật · F: tường băng · P: tạm dừng.'],
    tips: ['Chọn điểm hạ cánh ít địch để loot an toàn.', 'Nhặt giáp và mũ sớm; dùng tường băng khi bị bắn.'],
  },
  tank: {
    title: 'Đấu Xe Tăng',
    goal: 'Điều khiển xe tăng của bạn hạ 3 xe tăng địch. Né đạn, tránh tường và tận dụng góc bắn.',
    keys: ['WASD: di chuyển · Space: bắn · P: tạm dừng · Esc: menu.', 'Trên cảm ứng: dùng nút ảo góc trái và nút bắn.'],
    tips: ['Bắn nấp sau tường rồi lùi ra; đừng đứng yên khi đạn địch bay tới.'],
  },
  td: {
    title: 'Tháp Phòng Thủ',
    goal: 'Đặt tháp lên 12 bệ đá để chặn quái đi theo đường mòn, giữ 20 mạng qua 10 đợt (có trùm ở đợt 5 và 10).',
    keys: ['Phím 1–3 hoặc bấm thẻ: chọn loại tháp (Cung, Pháo Lửa, Băng).', 'Chạm / nhấn bệ đá để xây; chọn tháp để nâng cấp hoặc bán.', 'Space: bắt đầu đợt · Esc: về menu.'],
    tips: ['Đặt tháp Băng ở khúc cua để giữ quái trong tầm Pháo Lửa; nâng cấp khi có vàng.'],
  },
  tetris: {
    title: 'Xếp Gạch',
    goal: 'Xếp gạch lấp đầy hàng ngang để xóa dòng. Tốc độ tăng dần qua 12 cấp, xóa nhiều dòng cùng lúc và combo được nhiều điểm.',
    keys: ['← → hoặc A/D: di chuyển · ↓ / S: rơi nhanh.', '↑ / X: xoay phải · Z / Ctrl: xoay trái.', 'Space: thả thẳng · C / Shift: giữ gạch · P / Esc: tạm dừng.'],
    tips: ['Giữ một cột trống để làm Tetris (xóa 4 dòng) ăn điểm lớn.', 'Dùng ô giữ gạch để chờ thanh I.'],
  },
  thapcanh: {
    title: 'Tháp Canh',
    goal: 'Xây và nâng cấp 5 loại tháp dọc đường quái đi để bảo vệ căn cứ qua 12 màn chiến dịch có 3 boss.',
    keys: ['Chạm / nhấn chuột vào ô đất trống để xây tháp, chọn tháp để nâng cấp hoặc bán.', 'Dùng 2 kỹ năng chỉ huy: Không Kích và Đóng Băng.', 'Đổi tốc độ ×1/×2/×3 ở góc màn hình.'],
    tips: ['Tháp Băng làm chậm quái để Pháo Binh và Tháp Lửa dồn sát thương.'],
  },
  vodai: {
    title: 'Võ Đài',
    goal: 'Đối kháng 1v1 bằng 14 võ sĩ 2D: đánh vơi máu đối thủ trong mỗi hiệp. Có 4 mức máy kể cả ASIA và chế độ 2 người chung bàn phím.',
    keys: ['A/D hoặc ←/→: tiến/lùi · W hoặc ↑: nhảy · S hoặc ↓: đỡ.', 'F/J: đấm · G/K: đá · H/L: tuyệt chiêu (khi đủ nộ) · R/U: ném · T/I: lướt.', 'Trên cảm ứng: các nút ảo hiện trên màn hình.', 'Enter: vào đấu · Phím 1–4: chọn mức khó · P: tạm dừng.'],
    tips: ['Đỡ rồi phản đòn nhanh; để dành nộ cho tuyệt chiêu khi đối thủ còn ít máu.'],
  },
  'warrior-h5': {
    title: 'Chiến Binh Tối Thượng H5',
    goal: 'Action RPG tốc độ cao: combo 3 đòn, lướt có i-frame, tích nộ khí tung tuyệt kỹ, vượt 6 đợt địch và 2 boss. Rớt vàng để nâng cấp vũ khí, giáp, bình máu.',
    keys: ['A/D hoặc ←/→: di chuyển · W / ↑: nhảy · J hoặc Space: đòn thường.', 'K hoặc Shift: lướt (có i-frame) · Q: tuyệt kỹ khi đủ nộ.', '1 / 2 / 3: chọn nâng cấp · Space / Enter: sang đợt kế · P: tạm dừng.'],
    tips: ['Lướt xuyên qua đòn boss để né; đánh boss 50% máu sẽ khiến nó nổi giận.'],
  },
  warzone: {
    title: 'Warzone: Đại Chiến Neon',
    goal: 'Điều khiển lính Xanh cùng 3 đồng đội AI, chiếm 3 điểm A-B-C, phá xe tăng và HQ Đỏ để thắng. Chết sẽ hồi sinh sau 5 giây.',
    keys: ['WASD / mũi tên: di chuyển · Chuột: ngắm · nhấn chuột hoặc Space: bắn.', 'Q: đổi súng · J: đặt lựu đạn · F: lên / xuống xe tăng · Shift: chạy nhanh.', 'C / V: đổi 5 góc camera · R: nạp đạn · P: tạm dừng.'],
    tips: ['Giữ điểm A-B-C để vé địch tụt liên tục; lên xe tăng khi cần phá doanh trại.', 'Trên cảm ứng: dùng nút ảo và nút 🎥 để đổi góc quay.'],
  },
  whack: {
    title: 'Đập Chuột',
    goal: 'Chuột thò lên khỏi 9 hang — đập càng nhanh càng nhiều điểm trong 45 giây. Chuột vàng 50 điểm, chuỗi liên tiếp nhân điểm.',
    keys: ['Chuột / chạm: đập vào chuột hoặc phím Space để đập ô đang chọn.'],
    tips: ['Chuột trốn hoặc đập trượt sẽ mất chuỗi.', 'Ưu tiên chuột vàng nhưng đừng để mất chuỗi vì đập trượt.'],
  },
  zombie: {
    title: 'Sóng Zombie',
    goal: 'Sinh tồn qua 10 wave zombie. Mỗi đợt quái đông và nhanh hơn, hạ càng nhiều điểm càng cao.',
    keys: ['WASD / mũi tên: di chuyển.', 'Chuột: ngắm · giữ chuột hoặc Space: bắn.', 'Enter / R: chơi lại · Esc: menu.'],
    tips: ['Vừa lùi vừa bắn để giữ khoảng cách; đừng để bị vây.'],
  },
};

const INSTALLED = new Set<string>();

function lsGet<T>(k: string, def: T): T {
  try {
    const v = localStorage.getItem('gv:' + k);
    return v == null ? def : (JSON.parse(v) as T);
  } catch {
    return def;
  }
}
function lsSet(k: string, v: unknown) {
  try {
    localStorage.setItem('gv:' + k, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

function injectStyle() {
  if (document.getElementById('gv-pk-style')) return;
  const el = document.createElement('style');
  el.id = 'gv-pk-style';
  el.textContent = `
.gv-pk-mask{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(4,6,18,.72);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);font-family:'Be Vietnam Pro',system-ui,sans-serif;color:#eef1ff}
.gv-pk-mask.on{display:flex}
.gv-pk-panel{position:relative;width:min(620px,94vw);max-height:88vh;overflow:auto;box-sizing:border-box;padding:22px 24px 20px;border-radius:20px;background:linear-gradient(180deg,#141a3a,#0b0f24);border:1px solid rgba(140,165,255,.32);box-shadow:0 30px 90px rgba(0,0,0,.75),0 0 60px rgba(70,100,255,.22);text-align:left}
.gv-pk-panel h2{margin:2px 0 8px;font-size:clamp(20px,3.2vw,26px);font-weight:900;color:#ffe27a;line-height:1.2}
.gv-pk-kicker{font-size:11px;font-weight:800;letter-spacing:.14em;color:#8fa4ff}
.gv-pk-goal{margin:0 0 10px;font-size:14.5px;line-height:1.55;color:#e6ebff}
.gv-pk-best{display:inline-block;margin:0 0 12px;padding:5px 12px;border-radius:999px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.45);color:#ffe27a;font-size:13px;font-weight:700}
.gv-pk-h{margin:12px 0 6px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8fa4ff}
.gv-pk-panel ul{margin:0;padding-left:18px}
.gv-pk-panel li{font-size:13.5px;line-height:1.55;margin:0 0 4px;color:#dfe5ff}
.gv-pk-row{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 12px}
.gv-pk-tog{cursor:pointer;padding:8px 14px;border-radius:12px;border:1px solid rgba(140,165,255,.32);background:rgba(30,40,90,.6);color:#dfe5ff;font:700 13px 'Be Vietnam Pro',system-ui,sans-serif}
.gv-pk-tog.on{background:linear-gradient(180deg,#2c8f5a,#1d6b41);border-color:rgba(130,255,180,.45);color:#eafff2}
.gv-pk-start{cursor:pointer;width:100%;padding:13px 18px;border-radius:14px;border:0;background:linear-gradient(180deg,#ffb347,#ff6a3d);color:#fff;font:800 16px 'Be Vietnam Pro',system-ui,sans-serif;box-shadow:0 10px 26px rgba(255,110,50,.35)}
.gv-pk-start:active{transform:translateY(1px)}
.gv-pk-note{margin-top:10px;font-size:11.5px;color:#9aa6d6;text-align:center}
.gv-pk-x{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:10px;cursor:pointer;border:1px solid rgba(140,165,255,.3);background:rgba(12,16,36,.7);color:#dfe5ff;font-size:15px}
.gv-pk-fab{position:fixed;top:12px;right:12px;z-index:50;width:38px;height:38px;border-radius:12px;cursor:pointer;border:1px solid rgba(140,160,255,.25);background:rgba(12,16,36,.72);color:#dfe5ff;font-size:16px}
@media(max-width:560px){.gv-pk-panel{padding:18px 16px 16px;border-radius:16px}.gv-pk-panel li{font-size:13px}}
`;
  document.head.appendChild(el);
}

export function installPlaykit(id: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const help = HELP[id];
  if (!help || INSTALLED.has(id)) return;
  INSTALLED.add(id);
  injectStyle();

  const stats = lsGet<{ high?: Record<string, number> }>('stats', {});
  const best = Math.max(0, Math.floor(Number(stats.high?.[id] ?? 0) || 0));
  const soundOn = () => !lsGet<boolean>('muted', false);
  const hapticOn = () => lsGet<boolean>('haptic', true) !== false;

  const mask = document.createElement('div');
  mask.className = 'gv-pk-mask';
  mask.innerHTML = `
    <div class="gv-pk-panel" role="dialog" aria-modal="true" aria-label="Hướng dẫn và cài đặt">
      <button type="button" class="gv-pk-x" aria-label="Đóng">✕</button>
      <div class="gv-pk-kicker">HƯỚNG DẪN NHANH</div>
      <h2></h2>
      <p class="gv-pk-goal"></p>
      ${best > 0 ? `<div class="gv-pk-best">🏆 Kỷ lục của bạn: ${best.toLocaleString('vi-VN')}</div>` : ''}
      <div class="gv-pk-h">Điều khiển</div>
      <ul class="gv-pk-keys"></ul>
      <div class="gv-pk-h">Mẹo chơi</div>
      <ul class="gv-pk-tips"></ul>
      <div class="gv-pk-h">Cài đặt</div>
      <div class="gv-pk-row">
        <button type="button" class="gv-pk-tog gv-pk-snd"></button>
        <button type="button" class="gv-pk-tog gv-pk-hap"></button>
      </div>
      <button type="button" class="gv-pk-start">▶ Bắt đầu chơi</button>
      <div class="gv-pk-note">Mở lại hướng dẫn &amp; cài đặt bất cứ lúc nào bằng nút ❓ ở góc phải trên.</div>
    </div>`;
  mask.querySelector('h2')!.textContent = help.title;
  mask.querySelector('.gv-pk-goal')!.textContent = '🎯 ' + help.goal;
  const keysUl = mask.querySelector('.gv-pk-keys')!;
  for (const k of help.keys) {
    const li = document.createElement('li');
    li.textContent = k;
    keysUl.appendChild(li);
  }
  const tipsUl = mask.querySelector('.gv-pk-tips')!;
  for (const t of help.tips) {
    const li = document.createElement('li');
    li.textContent = t;
    tipsUl.appendChild(li);
  }
  const sndBtn = mask.querySelector<HTMLButtonElement>('.gv-pk-snd')!;
  const hapBtn = mask.querySelector<HTMLButtonElement>('.gv-pk-hap')!;
  const syncTog = () => {
    sndBtn.textContent = `🔊 Âm thanh: ${soundOn() ? 'Bật' : 'Tắt'}`;
    sndBtn.classList.toggle('on', soundOn());
    hapBtn.textContent = `📳 Rung tay: ${hapticOn() ? 'Bật' : 'Tắt'}`;
    hapBtn.classList.toggle('on', hapticOn());
  };
  syncTog();
  sndBtn.addEventListener('click', () => {
    const muted = !lsGet<boolean>('muted', false);
    lsSet('muted', muted);
    try {
      window.dispatchEvent(new CustomEvent('gv-sound', { detail: muted }));
    } catch {
      /* ignore */
    }
    if (!muted) {
      try {
        navigator.vibrate?.(8);
      } catch {
        /* ignore */
      }
    }
    syncTog();
  });
  hapBtn.addEventListener('click', () => {
    const on = !hapticOn();
    lsSet('haptic', on);
    if (on) {
      try {
        navigator.vibrate?.(20);
      } catch {
        /* ignore */
      }
    }
    syncTog();
  });

  let open = false;
  const keyGuard = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.type === 'keydown' && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
      return;
    }
    if (e.type === 'keydown' || e.type === 'keyup' || e.type === 'keypress') {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const ptrGuard = (e: Event) => {
    if (!open) return;
    const t = e.target as Node | null;
    const panel = mask.querySelector('.gv-pk-panel');
    if (t && panel && panel.contains(t)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  window.addEventListener('keydown', keyGuard, true);
  window.addEventListener('keyup', keyGuard, true);
  window.addEventListener('keypress', keyGuard, true);
  window.addEventListener('pointerdown', ptrGuard, true);
  window.addEventListener('pointerup', ptrGuard, true);

  function openPanel() {
    open = true;
    mask.classList.add('on');
    syncTog();
  }
  function close() {
    if (!open) return;
    open = false;
    mask.classList.remove('on');
    lsSet(id + ':onboarded', true);
  }
  mask.querySelector('.gv-pk-start')!.addEventListener('click', close);
  mask.querySelector('.gv-pk-x')!.addEventListener('click', close);
  mask.addEventListener('pointerdown', (e) => {
    if (e.target === mask) close();
  });
  document.body.appendChild(mask);

  setTimeout(() => {
    if (!lsGet<boolean>(id + ':onboarded', false)) openPanel();
    const corner = document.querySelector('.g-corner');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = 'Hướng dẫn & cài đặt';
    btn.setAttribute('aria-label', 'Hướng dẫn và cài đặt');
    btn.textContent = '❓';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPanel();
    });
    if (corner) corner.insertBefore(btn, corner.firstChild);
    else {
      btn.className = 'gv-pk-fab';
      document.body.appendChild(btn);
    }
  }, 150);
}
