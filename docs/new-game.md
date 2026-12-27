# Khi nhận “làm thêm 1 game mới”

Tự thực hiện một game nguyên bản, phù hợp mọi lứa tuổi. Nếu người dùng không chỉ định nền tảng, chọn Studio để dùng một mã nguồn cho web, điện thoại ngang và PC. Nếu yêu cầu HTML nhẹ, chọn web. Không tạo hai bản mã độc lập.

1. Đọc AGENTS.md của ứng dụng đã chọn. Chỉ tra tên và id bằng `rg '"(id|title)"' apps/studio/autoload/app.gd` và `node -e "console.log(require('./apps/web/src/registry/games.json').games.map(g=>g.id).join(' '))"`. Tránh trùng ý tưởng. Chọn tên, id chữ thường ASCII và một cơ chế chính. Nếu không có đề bài, tự quyết, không hỏi lại.
2. Chạy `node scripts/freebuff.mjs new orbit studio` với id thật và đích studio hoặc web. Nếu trùng phiếu, đọc phiếu trước. Ghi note với tên, mục tiêu, luật thắng/thua, thao tác, tệp định sửa và bước kế tiếp. Khi tiếp quản phiếu NEW, bỏ qua bước tạo. Không sửa danh mục cùng lúc với chat khác.
3. Làm vòng chơi hoàn chỉnh gồm hướng dẫn ngắn, điều khiển bàn phím và chạm, phản hồi, kết thúc, chơi lại, quay về menu. Chỉ mở một skill liên quan khi cần. Chạy thử ngay khi có bản chơi được.

## Studio

Trong apps/studio/ tạo game/<id>.gd và .tscn. Xem một scene nhỏ để học cấu trúc. Thêm một mục vào GAMES của autoload/app.gd, dùng App.goto_menu(). Xem vòng lặp App.GAMES và _build_card trong scripts/hub.gd. Kiểm tra thẻ mới không tràn màn hình, ảnh assets/ui/card_<id>.png và nút chạm. Tái dùng autoload/touch_pad.gd khi phù hợp. Chỉ đọc hàm cần dùng của ui/ui_kit.gd. Kiểm tra riêng bằng .agents/skills/studio-check/SKILL.md ở gốc. Kiểm tra bản Web và Windows theo README.md trước khi báo hỗ trợ cả hai.

## Web

Trong apps/web/ dùng reflex.html, src/entries/reflex.ts và chữ ký mount trong src/games/reflex/index.ts làm mẫu. Tạo <id>.html, src/entries/<id>.ts, src/games/<thể-loại>/<id>/{index,logic}.ts (thư mục thể loại lấy theo trường `dir`), tests/<id>.test.ts và public/covers/<id>.jpg. Bổ sung mục trong src/registry/games.json theo src/registry/index.ts. Kiểm tra tên tệp offline duy nhất. Chạy npm test -- tests/<id>.test.ts từ gốc và thử trang riêng bằng npm run dev. Không báo tải offline đã sẵn sàng nếu chưa xuất và thử tệp đó.

Ghi rõ phần chưa thử. Cập nhật phiếu và note trước khi kết thúc. Không tự làm thêm game thứ hai.
