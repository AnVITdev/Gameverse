# MAIN-CAST — 14 nhân vật chính bằng ảnh PNG, dùng chung

Trạng thái: DONE (web) • Studio: đã có bộ ảnh + hàm đọc, chưa gắn vào từng game.

## Nguồn
`nhân vật chính/assets/characters/` — 14 nhân vật (10 chính, 4 phụ), mỗi người 5 dáng
idle / run / attack / jump / hurt, ảnh PNG trong suốt 768×1024.

## Đã làm
- Tạo dải ảnh 1920×512 (5 khung 384×512) cho từng nhân vật bằng Pillow, lưu ở:
  - `apps/web/public/characters/main/main-01.png` … `main-14.png` + `manifest.json`
  - `apps/studio/assets/characters/main/` (cùng tệp + `manifest.json`)
  - Tổng 13 MB mỗi bên; bỏ thư mục `raw/` của bản gốc.
- `apps/web/src/characters/mainCast.ts`: danh sách 14 nhân vật, nạp dải ảnh theo yêu cầu,
  `drawMainChar`, `drawMainPortrait`, chọn/bỏ chọn (`gv:main`), mục chọn trong trang characters.
- `characters/active.ts`: chọn hero thủ tục thì tự bỏ chọn nhân vật PNG.
- Game web vẽ nhân vật PNG khi đã chọn (nếu chưa nạp xong thì vẽ nhân vật cũ):
  moba, pubg, survival, roguelike — gồm cả chân dung HUD ở moba và roguelike.
- `gallery.css`: sửa lỗi lớp phủ `#ch-sheet` chặn chuột khi đang ẩn (trang characters và npcs).
- Studio: `apps/studio/game/main_cast.gd` — `MainCast.strip(id)`, `pose_texture(id, pose)`,
  danh sách `CAST` 14 người. Chưa gắn vào game Studio nào.

## Còn lại
- Gắn `MainCast` vào từng game Studio (mỗi game một phiếu Dev theo GEN2-00).
- Ảnh chỉ có 1 khung mỗi dáng, nên chuyển động là đổi dáng + nhún nhẹ, không phải hoạt ảnh nhiều khung.

## Kiểm tra
- `npx tsc --noEmit` sạch; 93 test của characters, moba, pubg, survival, roguelike đạt.
- Trình duyệt: trang characters hiện 14 thẻ, chọn thẻ ghi `gv:main`; roguelike vẽ nhân vật PNG
  trong màn chơi và ở chân dung HUD; moba hiện chân dung PNG (màn đấu chưa kịp bắt đầu khi chụp).
