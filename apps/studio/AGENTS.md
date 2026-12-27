# GameVerse Studio • Godot 4.3

Đọc ../../AGENTS.md. Chạy lệnh nhận phiếu từ gốc GameVerse. Đường dẫn dưới đây tính từ apps/studio/.

- Mở đúng game/<id>.gd. Chỉ đọc .tscn nếu liên quan đến node. Tìm hàm với rg, lấy khoảng 30–80 dòng mỗi lần.
- autoload/app.gd quản lý danh mục, lưu và chuyển cảnh. scripts/hub.gd dựng menu. game/common.gd, game/mesh_kit.gd và ui/ui_kit.gd dùng chung. Tách thay đổi các tệp này thành việc riêng.
- Với G01–G04, đọc ../../.agents/skills/studio-check/SKILL.md. Chỉ mở thêm một SKILL.md nếu bị kẹt. Dùng input-systems cho phím, save-systems cho lưu, game-ui-ux cho HUD, performance-optimization cho vấn đề đã đo.
- Điều khiển liên tục dùng TouchPad.down(KEY_...) để hỗ trợ cả bàn phím và cảm ứng. Kiểm tra nhả phím, đa chạm, chuyển màn và mất tiêu điểm. Duy trì Web Compatibility và Windows Forward+.
- Không tính ý tưởng, đổi tên hay chỉnh một hằng số là tính năng đã giao. Cần hành vi người chơi có thể thử và kết quả kiểm chứng.
