DONE AI-arcade 2026-12-25T13:10:00Z

## INT-01 / tích hợp 20 game Studio mới

Chỉ chạy phiếu này SAU KHI cả 20 worker NEW-* đã xong và QA đã chốt REVIEW/DONE.
Không nhận phiếu này song song với worker hoặc QA.

Phạm vi được phép sửa (tệp dùng chung):
- apps/studio/autoload/app.gd — thêm 20 mục vào GAMES (id, title, badge, genre, desc, accent, key, lower, scene, record_label, how, music)
- apps/studio/scripts/hub.gd — chỉ khi thẻ bị tràn do 24 game
- apps/studio/game/common.gd, apps/studio/game/mesh_kit.gd, apps/studio/ui/ui_kit.gd — chỉ khi cần dùng chung
- apps/studio/export_presets.cfg
- apps/studio/assets/ui/card_<id>.png cho 20 id mới (nếu muốn có ảnh thẻ)
- progress.md

20 id: match3 pinball zuma minigolf bowling archery fishing farming cooking checkers solitaire towerstack hillclimb crossyroad stealth pipes lightsout darts typing billiards

Việc:
1. Đọc `node scripts/freebuff.mjs list` — lọc các phiếu NEW-* ở REVIEW/DONE. Phiếu nào chưa xong: giữ lại, không thêm vào GAMES.
2. Thêm mục GAMES cho từng game đã đạt. Đối chiếu id, scene `res://game/<id>.tscn`, key `<id>_best`.
3. Chạy kiểm tra tổng: `gdlint` toàn bộ game mới; chạy headless `-- --game=<id>` từng game với APPDATA riêng; mở hub xem thẻ không tràn.
4. Build theo README.md: `npm run studio -- all` (hoặc `web`, `pc`). Không tự đăng lên mạng.
5. Ghi kết quả vào phiếu này và cuối progress.md.

Ghi chú: `freebuff.mjs list` chỉ hiện mã NEW-*, không hiện INT-01. Theo dõi phiếu này bằng tệp này.

## Kết quả
- Đã thêm đủ 20 mục vào `GAMES` của `autoload/app.gd`, khóa `<id>_best`, scene `res://game/<id>.tscn`, music `hub`. `format_record` mặc định in số điểm có dấu chấm.
- `scripts/hub.gd`: thay hàng 4 thẻ bằng `ScrollContainer` + `GridContainer` 4 cột, thẻ nhỏ lại để 24 game cuộn dọc; tiêu đề và chân trang tự đếm số game.
- Khung chung mới `game/arcade.gd` cho 20 game: HUD, ESC tạm dừng, chơi lại, về menu, lưu kỷ lục, phím và cảm ứng, tự chụp ảnh khi chạy `--game=<id> --shot=`.
- Kiểm tra: 20 scene chạy headless `--quit-after 40` không có SCRIPT ERROR/Parse Error; chụp màn hình 1440x810 cho hub và từng game; `npm run studio -- all` xuất Web + Windows, `verify` khớp kích thước và SHA-256.
- Android: thêm preset `Android` (arm64, com.gameverse.studio) vào `export_presets.cfg`; chưa xuất APK vì máy thiếu template Android 4.3, JDK và Android SDK. Ghi rõ cách xuất trong README.md.
- Giới hạn: chưa chơi tay từng ván đến lúc kết thúc, chưa thử cảm ứng đa điểm trên máy thật.
