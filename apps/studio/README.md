# GameVerse Studio

Một dự án Godot 4.3, 24 game, chơi trên Windows, trình duyệt (HTML5) và Android (khi máy có đủ template, JDK và SDK).

## 4 game gốc

- **Hắc Triều** (`game/hactrieu.tscn`): sinh tồn roguelike isometric. WASD di chuyển; Shift/Space lướt; 1-3 chọn nâng cấp; ESC tạm dừng.
- **Hỏa Vệ Binh** (`game/ember.tscn`): hành động 2.5D. A/D đi; W/Space nhảy; J/Chuột trái chém; K/Shift lướt; ESC tạm dừng.
- **Xưởng Siêu Xe** (`game/garage.tscn`): 3D lắp ô tô và chạy đua tính giờ. Kéo chuột xoay xe; W/S ga & phanh; A/D lái; Space phanh tay.
- **Bầu Trời 3D** (`game/skyforge.tscn`): 3D lắp máy bay và bay xuyên vòng. Kéo chuột xoay; W/S chúc & cúi; A/D nghiêng cánh; Shift/Ctrl ga.

## 20 game arcade 2D

Tất cả dùng khung chung `game/arcade.gd`: HUD, tạm dừng (ESC), chơi lại, lưu kỷ lục, hỗ trợ bàn phím và cảm ứng. Mỗi game một tệp `.gd` và một `.tscn`.

| Nhóm | Game (id) |
|---|---|
| Ghép & giải đố | Ngọc Phách `match3`, Nối Ống `pipes`, Tắt Đèn `lightsout`, Xếp Bài `solitaire` |
| Cờ & bàn | Cờ Đam `checkers` |
| Thể thao | Gôn Mini `minigolf`, Ném Bowling `bowling`, Ném Tiêu `darts`, Bi-a `billiards`, Bắn Cung `archery` |
| Bàn nghiêng & bắn | Bi Chắn `pinball`, Bắn Bi Màu `zuma` |
| Hành động & khéo | Xếp Tháp `towerstack`, Leo Đồi `hillclimb`, Qua Đường `crossyroad`, Bóng Đêm `stealth` |
| Đời sống & luyện tập | Câu Cá `fishing`, Nông Trại Vui `farming`, Quán Ăn Vui `cooking`, Gõ Nhanh `typing` |

Hướng dẫn điều khiển của từng game nằm ở thanh dưới màn hình và trong `GAMES` của `autoload/app.gd`.

Hub (`scenes/main.tscn`) có lưới 4 cột cho 24 thẻ game, cuộn dọc, cài đặt âm lượng và nút Toàn màn hình.

## Xuất bản

Từ gốc dự án:

```bash
npm run studio -- web      # HTML5 -> apps/web/public/studio/
npm run studio -- pc       # Windows x64 -> releases/GameVerse-Windows-x64.zip
npm run studio -- all      # cả hai, rồi kiểm tra kích thước và SHA-256
```

Android: preset có sẵn trong `export_presets.cfg` (APK arm64). Máy cần template Android 4.3, JDK 17 và Android SDK, sau đó:

```bash
apps/studio/.tools/godot/Godot_v4.3-stable_win64_console.exe --headless --path apps/studio \
  --export-release "Android" apps/studio/build/android/GameVerse.apk
```

Máy hiện tại chưa có template Android, JDK và SDK nên APK chưa được tạo.

## Làm chạy khi phát triển

```bash
export APPDATA="$(pwd -W)/.tools/appdata"          # Git Bash, trong apps/studio
GD=".tools/godot/Godot_v4.3-stable_win64_console.exe"
"$GD" --headless --path . --import                 # nhập tài nguyên
"$GD" --path . --resolution 1440x810 -- --game=match3   # chạy thẳng một game
"$GD" --path . --resolution 1440x810 -- --shot=".tools/shots/x.png"   # chụp màn hình
```

## Lưu

- Cài đặt, kỷ lục 24 game: `user://gameverse_save.cfg`.
- Kỷ lục dùng khóa `<id>_best`; game mới tự ghi qua `App.set_record`.

## Tài nguyên và ghi công

- KayKit (Kay Lousberg), CC0: https://kaylousberg.com
- Kenney, CC0: https://www.kenney.nl
- Giấy phép trong `assets/licenses/`.
- Nhạc và hiệu ứng: tổng hợp trong `tools/gen_audio.py`.
