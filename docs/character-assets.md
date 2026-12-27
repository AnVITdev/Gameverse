# Nhân vật 2D/3D từ ảnh — quy trình

## 1. Nhân vật 2D (đã có trong dự án)

Đã làm cho `hero-akirah` (3 trạng thái: đứng yên, chạy, đánh).

Quy trình:

1. Tạo 1 ảnh chuẩn (hero asset) bằng công cụ tạo ảnh: cel-shaded anime, toàn thân, nền trắng phẳng.
2. Dùng chính ảnh đó làm `image_url` tham chiếu để tạo các trạng thái còn lại. Ghi rõ: giữ nguyên mặt, tóc, trang phục, màu; chỉ đổi dáng.
3. Lưu ảnh gốc vào `apps/web/public/characters/ai/src/<id>-<state>.jpg`.
   - `<id>`: `hero-akirah`, `hero-mirei`, …
   - `<state>`: `idle`, `run`, `attack`, `jump`, `hurt`.
4. Chạy script chuẩn hoá:

   ```bash
   python scripts/import-character-assets.py
   ```

   Script làm:
   - tách nền trắng bằng flood fill từ 4 góc (giữ vùng trắng bên trong nhân vật),
   - làm mềm viền, cắt sát nhân vật,
   - đưa về khung 512×512, chân sát đáy (pivot 0.5 / 0.98),
   - xuất `<id>-<state>.png`, `<id>-sheet.png` và `manifest.json`.

5. Kiểm tra: mở `manifest.json`, xem nhanh các PNG trên nền tối. Phải thấy viền trong suốt, không còn quầng trắng, không mất tay/chân.
6. Dùng trong web:
   - ảnh tĩnh: `<img src="/characters/ai/<id>-idle.png">`
   - canvas: `loadSpriteSheet` + `drawSpriteFrame` trong `apps/web/src/engine/spriteSheet.ts`
   - xem trước nhiều khung: `animateFrames`.

Trang `characters.html` tự đọc manifest và hiện mục "Nhân vật 2D vẽ bằng ảnh AI". Thêm nhân vật mới chỉ cần thêm ảnh nguồn rồi chạy lại script.

### Kiểm tra chất lượng (QA)

- Nền: góc ảnh phải trong suốt (alpha = 0), nhân vật không bị khoét lỗ.
- Kích thước: đúng 512×512, chân cách đáy khoảng 10 px.
- Đồng nhất: mặt, màu tóc, chiều dài áo giống ảnh gốc giữa các khung.
- Trong game: xem ở kích thước thật, trên nền tối và nền sáng.

## 2. Nhân vật 3D (.glb có xương)

Máy này **không có** công cụ tạo model 3D (không có Tripo, Meshy hay Hunyuan3D). Vì vậy chưa tạo được file `.glb` trong phiên này.

Khi có tài khoản dịch vụ 3D, quy trình:

1. Dùng ảnh 2D đã duyệt ở trên làm ảnh đầu vào.
2. Dựng model, gắn xương (rig), xuất `.glb`.
3. Kiểm tra: tỉ lệ, hướng mặt, pivot ở chân, số xương, animation có tên rõ ràng (`idle`, `run`, `attack`).
4. Đặt file vào `apps/web/public/models/<id>.glb`, nạp bằng Three.js `GLTFLoader`.
5. Với Godot 4: kéo `.glb` vào dự án, dùng `AnimationPlayer` và `AnimationTree`.

Chưa có bước nào của phần 3D được chạy trong phiên này.
