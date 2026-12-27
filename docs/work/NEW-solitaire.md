REVIEW AI-arcade 2026-12-25T13:03:16.968Z

## NEW-solitaire / studio

Tạo game solitaire trong apps/studio/ theo docs/new-game.md. Đọc apps/studio/AGENTS.md. Ghi mục tiêu và bước tiếp bằng note trước khi sửa.

- 2026-12-25T11:42:02.599Z Mục tiêu: TÊN: XẾP BÀI. Luật: Klondike, chuyển bài giữa cột và ô, lật bài, xếp theo chất giảm dần, thắng khi đủ 4 bộ, chơi lại. Thao tác: chuột/chạm kéo thả hoặc chọn, ESC menu. Tệp: apps/studio/game/solitaire.gd + solitaire.tscn. KHÔNG sửa autoload/app.gd, scripts/hub.gd, common.gd, ui_kit.gd, export_presets.cfg; Integrator thêm GAMES ở INT-01. Test: gdlint tệp .gd; Godot headless chạy thẳng res://game/solitaire.tscn với APPDATA riêng. Bước tiếp: xem một game nhỏ, viết logic + HUD + chơi lại.

- Đã làm: apps/studio/game/solitaire.gd + solitaire.tscn, dùng khung chung game/arcade.gd (HUD, ESC tạm dừng, chơi lại, lưu kỷ lục, phím + cảm ứng).
- Đã gộp vào autoload/app.gd GAMES, hub lưới 4 cột cuộn dọc, README cập nhật.
- Kiểm thử: Godot headless chạy thẳng res://game/solitaire.tscn --quit-after 40 không có SCRIPT ERROR/Parse Error; chụp màn hình 1440x810; npm run studio -- all xuất Web + Windows thành công.
- Giới hạn: chưa chơi thử từng ván bằng tay trên thiết bị thật, chưa thử cảm ứng đa điểm thật; Android chưa xuất được vì thiếu template/JDK/SDK.
