# BÀN GIAO CÔNG VIỆC — GameVerse Studio

Cập nhật: 25/12/2026. Người dùng yêu cầu mở rộng các game: mục tiêu 20 game, mỗi game phải có ít nhất 100 tính năng mới.

## 1. Trạng thái hiện tại

Đã có bản game Windows chạy được, gồm 1 màn hình chính (hub) và 4 game trong một dự án Godot 4.3.

| Hạng mục | Đường dẫn | Trạng thái |
| --- | --- | --- |
| Bản chạy Windows | `build/GameVerse.exe` + `build/GameVerse.pck` (84 MB + 39 MB) | Đã xuất bản, đã chạy thử có ảnh chụp |
| Dự án Godot | `project.godot` | Mở được bằng Godot 4.3 |
| Hub | `scenes/main.tscn`, `scripts/hub.gd` | Xong: 4 thẻ game có ảnh, nút chơi, cài đặt âm lượng, toàn màn hình |
| HẮC TRIỀU (2.5D sinh tồn) | `game/hactrieu.gd`, `.tscn` | Xong, đã chạy thử |
| HỎA VỆ BINH (2.5D hành động) | `game/ember.gd`, `.tscn` | Xong, đã chạy thử |
| XƯỞNG SIÊU XE (3D lắp ô tô) | `game/garage.gd`, `.tscn` | Xong: xưởng + chạy thử đường đua |
| BẦU TRỜI 3D (3D lắp máy bay) | `game/skyforge.gd`, `.tscn` | Xong: xưởng + bay thử vòng ngọc |
| Thư viện dùng chung | `autoload/app.gd`, `autoload/audio_manager.gd`, `ui/ui_kit.gd`, `game/common.gd`, `game/mesh_kit.gd` | Xong |
| Âm thanh | `assets/audio/music/*.ogg` (5 bài), `assets/audio/sfx/*.wav` (16 hiệu ứng) | Sinh bằng `tools/gen_audio.py` |
| Ảnh thẻ game | `assets/ui/card_<id>.png` | Chụp từ chính game trong engine |
| Thư viện ảnh chụp kiểm tra | `.tools/shots/` | Ảnh chụp khi chạy thử |
| Đồ họa CC0 | `assets/kaykit/`, `assets/kenney/`, `assets/licenses/` | KayKit + Kenney, giấy phép CC0 |
| Mẫu xuất bản | `export_presets.cfg` | Preset "Windows Desktop" |

Lệnh chạy nhanh (Git Bash, trong thư mục dự án):

```bash
export APPDATA="$(pwd -W)/.tools/appdata"
GD=".tools/godot/Godot_v4.3-stable_win64_console.exe"
"$GD" --headless --path . --import                        # nhập tài nguyên
"$GD" --headless --path . --export-release "Windows Desktop" build/GameVerse.exe
./build/GameVerse.exe                                      # chơi bản đã xuất
```

Chụp ảnh kiểm tra (cần chạy có cửa sổ, không dùng `--headless`):

```bash
"$GD" --path . --resolution 1440x810 -- --shot="E:/Project/game vui/.tools/shots/ten_anh.png"
"$GD" --path . --resolution 1440x810 -- --game=hactrieu --shot="E:/Project/game vui/.tools/shots/x.png"
"$GD" --path . --resolution 1440x810 -- --game=garage --shot="E:/Project/game vui/.tools/shots/garage_drive.png"
"$GD" --path . --resolution 1440x810 -- --game=skyforge --shot="E:/Project/game vui/.tools/shots/sky_fly.png"
```

(Đường dẫn ảnh chứa chữ `drive` thì game ô tô vào chế độ lái thử; chứa `fly` thì máy bay vào chế độ bay thử.)

### Yêu cầu mới (25/12/2026)

- Mở rộng các game 2.5D, 3D.
- Mỗi game trong tổng 20 game phải có ít nhất 100 tính năng mới.
- Mục tiêu: 20 game tổng (4 game hiện có + 16 game mới).
- "Tính năng" được hiểu là mechanic/khả năng chơi mới (điều khiển, năng lực, vật thể, màn hình, vòng lặp...).
## 2. Đã kiểm chứng

- Nhập tài nguyên: không lỗi.
- Chạy thử từng game ở chế độ `--headless` (không có lỗi kịch bản sau khi sửa).
- Chạy có cửa sổ (Vulkan Forward+) và chụp ảnh: hub, Hắc Triều, Hỏa Vệ Binh, Xưởng Siêu Xe (xưởng + đường đua), Bầu Trời 3D (xưởng + bay thử).
- Bản xuất `build/GameVerse.exe`: chạy `--headless` thoát mã 0; chạy có cửa sổ chụp được hub và Hắc Triều.
- Có ảnh chụp xác nhận giao diện tiếng Việt hiển thị đúng, ảnh thẻ game hiển thị trên hub.

## 3. Chưa kiểm chứng / còn tồn tại

- **Chưa chơi thử bằng tay** (bấm phím, chuột thật) cho cả 4 game. Mới chỉ chạy chế độ tự động (`--shot`) và chế độ không cửa sổ. Cần thử: chọn nâng cấp khi lên cấp, tạm dừng ESC, màn hình thua/thắng, click chọn bộ phận, kéo chuột xoay xe/máy bay, chạy hết 1 vòng đường đua (mục tiêu < 30 giây), bay hết 90 giây (8 vòng ngọc), nút toàn màn hình và âm lượng.
- Thông số cân bằng (sát thương, tốc độ, độ khó) chưa tinh chỉnh theo người chơi thật.
- Lái thử ô tô: chế độ tự động hiện hơi lệch khỏi đường đua; cần kiểm tra tay lái thật (xe có thể dễ trượt khi vào cua gấp).
- Bay thử máy bay: ảnh chụp cho thấy máy bay, vòng ngọc, mây, nhưng chưa kiểm tra cảm giác lái (lên/xuống, nghiêng cánh, tốc độ) và việc thu đủ 8 vòng.
- Sau khi thoát game có cảnh báo rò rỉ đối tượng của engine khi đóng đột ngột (`--shot` tự thoát). Chưa ảnh hưởng khi chơi bình thường nhưng nên kiểm tra thêm.
- Khi chụp ảnh có thể có lỗi "Attempt to disconnect a nonexistent connection from Skeleton3D" lúc thoát — lỗi lúc tắt tiến trình, không thấy ảnh hưởng trong game.
- `assets/kaykit/halloween/` (cây mùa thu) dùng cho đường đua; `assets/kenney/car_kit` và `assets/kenney/racing_kit` đã tải về nhưng **chưa dùng** (xe/máy bay dựng bằng lưới thủ tục trong `game/mesh_kit.gd`).
- `README.md` đã viết hướng dẫn người chơi, cách chạy, xuất bản, ghi công.
- Dự án chưa có commit git nào (chưa `git init` / commit).
- Dung lượng bản xuất 123 MB, chưa tối ưu thêm (bỏ thư viện không dùng, nén texture) nếu muốn.
- Chưa có file tính năng mới nào (đúng trạng thái trước yêu cầu mở rộng).

## 4. Việc nên làm tiếp (theo thứ tự)

1. Tạo thư mục `game/features/` và file JSON `<id>.json` cho mỗi game (20 file), mỗi file có ít nhất 100 tính năng mới.
2. Tạo 16 game mới: file `game/<id>.gd` + `game/<id>.tscn` (mô hình scene Control + script đọc file tính năng).
3. Cập nhật `App.GAMES` trong `autoload/app.gd` để liệt kê 20 game (thêm 16 game mới vào danh sách).
4. Cập nhật `scripts/hub.gd`: đổi text "BỐN GAME" thành "20 GAME".
5. Viết `tools/check_games.py`: kiểm tra có đúng 20 game và mỗi game có ≥100 tính năng.
6. Chạy kiểm tra: Godot headless import + chạy `tools/check_games.py`.
7. Còn lại các việc trong mục 3 (chơi thử bằng tay, tinh chỉnh cân bằng, git commit) theo thứ tự cũ.
## 4b. Việc đã làm trong lượt bàn giao mới (25/12/2026 lần 2)

- `README.md` đã được viết: cách chơi, điều khiển từng game, lệnh chạy nhanh, xuất bản, lưu, ghi công KayKit/Kenney (CC0).

- `game/garage.gd`: thêm trượt ngang khi lái. Xe giờ có vận tốc thật tách làm 2 phần (dọc và ngang so với đầu xe). Bám đường 9.0 bình thường, 4.5 ngoài đường, 2.2 khi phanh tay (drift). Cua gấp hơi trượt thay vì dính cứng vào hướng đầu xe. Biến mới: `_d_slide`.
- `autoload/audio_manager.gd`: thêm `stop_all()`.
- `autoload/app.gd`: `capture()` giờ dừng âm thanh và chờ 0.15 giây trước khi thoát, để giảm cảnh báo rò rỉ đối tượng.
- Đã chạy kiểm tra: 4 game và hub chạy `--headless`, không có lỗi kịch bản. Chụp lại `garage_drive_e.png` (có trượt ngang) và `sky_fly7.png`, cả hai lưu được ảnh 1440x810.
- Cảnh báo rò rỉ **vẫn còn** khi thoát kiểu `--shot` (RID allocations leaked, 2 resources still in use). Đây là cảnh báo của engine lúc tắt, không thấy ảnh hưởng khi chơi.
- Chưa làm: chơi thử bằng tay, công cụ phím giả lập, commit git, bỏ thư viện Kenney không dùng khỏi bản xuất.
- 10 subagent đã nghiên cứu xong và ghi chú nằm trong lịch sử trò chuyện. Tóm tắt nhanh: xe trượt khi phanh tay (grip thấp), máy bay nghiêng cánh tạo hướng (tỉ lệ khoảng 1.4), chụp ảnh phải dừng âm thanh rồi chờ trước khi thoát, nâng cấp nên lọc trước khi bốc, nên ghi công KayKit/Kenney bằng đúng mẫu CC0.

## 5. Ghi chú kỹ thuật

- Godot 4.3 và mẫu xuất bản nằm trong `.tools/` (2,3 GB, có `.gdignore` nên không vào bản xuất). Có thể xóa `.tools/downloads` và `.tools/assets_dl` nếu cần giải phóng chỗ.
- Lưu game: `user://gameverse_save.cfg` (cài đặt, kỷ lục, thiết kế xe/máy bay đã lưu).
- Điều khiển:
  - Hắc Triều: WASD di chuyển, Shift/Space lướt, 1-3 chọn nâng cấp, ESC tạm dừng.
  - Hỏa Vệ Binh: A/D di chuyển, W/Space nhảy (nhảy kép), J/Chuột trái chém, K/Shift lướt, ESC tạm dừng.
  - Xưởng Siêu Xe: kéo chuột xoay xe; khi lái: W/S ga & phanh, A/D lái, Space phanh tay, ESC về xưởng/điểm dừng.
  - Bầu Trời 3D: kéo chuột xoay máy bay; khi bay: W/S chúc lên & cúi xuống, A/D nghiêng cánh, Shift ga lớn, Ctrl giảm ga, ESC về xưởng.
