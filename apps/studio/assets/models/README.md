# Models 3D (.glb) — trạng thái: CHƯA XUẤT ĐƯỢC

Thư mục đích cho 10 model `.glb` có xương của các nhân vật trong
`apps/studio/assets/characters/manifest.json`.

## Vì sao trống

Máy này chưa có công cụ tạo model 3D và chưa có API key (đã kiểm chứng:

- Không có skill Tripo trong `.agents/skills/`; tìm trên skills.sh chỉ có
  `calesthio/generative-media-skills@tripo-3d` (263 installs), chưa cài.
- Không có biến môi trường `TRIPO_API_KEY`.
- Xem thêm mục 2 trong `docs/character-assets.md`.

## Cách mở khóa (khi có key)

1. Tạo API key tại Tripo (platform.tripo3d.ai), đặt biến môi trường:

   ```powershell
   $env:TRIPO_API_KEY = "..."
   ```

2. (Tuỳ chọn) Cài skill để có quy trình chuẩn:

   ```bash
   npx skills add calesthio/generative-media-skills@tripo-3d -g -y
   ```

3. Đưa từng ảnh `apps/studio/assets/characters/png/<id>-idle.png` qua Tripo
   (ảnh đứng yên mặt trước, dáng A-pose là đầu vào duy nhất), dựng model,
   gắn xương/rig, xuất `<id>.glb` vào thư mục này.
4. Kiểm tra từng file: tỉ lệ, hướng mặt, pivot ở chân, có xương và
   animation đặt tên rõ ràng (`idle`, `run`, `attack`, `jump`, `hurt`) —
   các hành động 3D gắn trên khung xương, không xuất riêng model theo动作.
5. Nạp vào Godot 4 bằng cách kéo `.glb` vào dự án, dùng `AnimationPlayer`.

## Lưu ý

Không tạo `.glb` giả bằng khối cầu/capsule trong code: file như vậy không
đạt chất lượng nhân vật anime và không thay thế được model dựng từ ảnh.
