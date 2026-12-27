# Brief Dev Worker • Studio (đọc kỹ trước khi sửa)

Bạn là Dev Worker của đợt GEN2-00. Làm việc tại gốc repo `E:\Project\linh tinh freebuff (web đa game)` (Windows PowerShell). Trả lời tiếng Việt.

## Việc phải làm với game được giao

Nâng game `<id>` lên "đời mới" trong đúng 1 tệp `apps/studio/game/<id>.gd` (chỉ sửa `.tscn` nếu thật sự cần):

1. **Tính năng mới có thể chơi/kiểm chứng:** thêm ít nhất 1 cơ chế mới rõ rệt (ví dụ: màn/đợt khó dần, combo/streak, power-up, perfect bonus, chế độ daily, nâng cấp giữa các đợt, kẻ địch/nhiệm vụ mới, nhiều mạng, tính điểm mới). Không tính đổi tên, đổi màu hay chỉnh hằng số.
2. **Dùng các năng lực của khung `ArcadeGame`:** đọc nhanh `apps/studio/game/arcade.gd` để biết API có sẵn (`difficulty` 0/1/2 + `difficulty_scale()`, `combo` + `add_combo()`/`break_combo()`, `lives` + `lose_life()`, `spawn_particle()`, `shake()`, `add_score()`, `finish()`, `show_tutorial()`, `new_achievement()`, `daily_seed_init()`, `record_stat()`...). Làm cho `difficulty` thực sự ảnh hưởng lối chơi (tốc độ, thời gian, kích thước, số lượng địch...). Không sửa `arcade.gd`.
3. **Trải nghiệm đời mới:** nâng phần vẽ `_game_draw()` (gradient/glow/parallax/trail/nền chuyển động, HUD trong canvas, thông báo trong game), thêm hạt, rung màn hình, âm thanh `Audio.sfx(...)` hợp lý, phản hồi khi thắng/thua. Giữ phong cách riêng của game, tránh vẽ chồng chữ.
4. **Tối ưu code:** ít nhất 1 cải thiện thật (cache dữ liệu tĩnh/Vector2/Rect2, tránh tạo mảng/dictionary mỗi khung hình, giảm tính toán lặp trong `_game_tick`/`_game_draw`, chỉ cập nhật khi cần). Nêu rõ trong báo cáo.
5. **Điều khiển:** phím, chuột, cảm ứng đều dùng được theo đúng luật game. ESC/tạm dừng/chơi lại do khung lo. Không làm hỏng `_game_reset/_game_tick/_game_draw/_game_key/_game_tap/_game_drag`.

## Ràng buộc cứng

- CHỈ sửa `apps/studio/game/<id>.gd` (và `<id>.tscn` nếu bất khả kháng). Không sửa bất kỳ tệp nào khác: không sửa `arcade.gd`, `common.gd`, `mesh_kit.gd`, `ui/ui_kit.gd`, `autoload/*`, `scripts/hub.gd`, `project.godot`, `export_presets.cfg`, `docs/*`, `progress.md`, web... Không commit/reset, không thêm thư viện.
- Không xóa hoặc ghi đè thay đổi có sẵn của người khác. Không đổi `game_id`, `game_title` (có thể giữ nguyên), không đổi đường dẫn scene.
- Code GDScript 4.3: dùng tab, chú thích tiếng Việt ngắn gọn khi cần; tránh cảnh báo/`push_error`; không dùng cú pháp Godot 4.4+.
- Không chạy export/import Godot, không build. `gdlint` không có trong môi trường; không cần cài.

## Kiểm thử bắt buộc (từ gốc repo, PowerShell)

```powershell
cd apps/studio
$id = '<id>'
$gd = '.\.tools\godot\Godot_v4.3-stable_win64_console.exe'
$env:APPDATA = Join-Path $PWD ".tools\qa-$id-gen2"
New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
& $gd --headless --path . --quit-after 180 -- "--game=$id"
$LASTEXITCODE
```

- Phải thoát mã 0, log không có `SCRIPT ERROR`, `ERROR`, `Parse Error` (cảnh báo lặt vặt cũng nên xử lý nếu do tệp bạn sửa). Nếu engine báo lỗi, sửa đến khi sạch. Không bỏ qua kiểm thử; nếu bất khả kháng ghi BLOCKED kèm log.
- Nếu game có màn hướng dẫn `show_tutorial`, vẫn phải chạy không lỗi.

## Báo cáo cuối (ngắn, đúng 1 dòng theo mẫu + ghi chú nếu cần)

`GEN2-<id> | Tệp: apps/studio/game/<id>.gd | Tính năng mới: ... | Tối ưu: ... | Test: exit 0, log sạch | Hạn chế: chưa thử tay trên cửa sổ thật | REVIEW`
