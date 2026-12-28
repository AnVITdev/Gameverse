# EVAL-ROUND8 — Đưa toàn bộ game lên web + Khu 3D 360° (GTA 3D nâng cấp, tải model miễn phí)

Ngày: 2026-12-27. Trạng thái: xong phần triển khai web + 3D; các phần "nâng mọi game lên 10/10" và "20 game AAA mới" chưa làm (xem mục Còn lại).

## 1. Tải thêm model 3D miễn phí (CC0)
- Động vật: Quaternius Ultimate Animated Animals (12 GLB có animation, ~8 MB) + Farm Animals (Sheep, Pig) + Kenney Cube Pets (16 GLB + colormap) → `nhân vật chính/assets/extra/models-cc0/{animals,cube-pets}/`.
- Bầu trời 360°: 2 HDRI Poly Haven 1k (`kloofendal_48d_partly_cloudy_1k.hdr`, `spruit_sunrise_1k.hdr`) → `nhân vật chính/assets/extra/sky/`.
- Ghi nguồn/giấy phép: `nhân vật chính/assets/extra/3D-SOURCES.md`.

## 2. Khu 3D 360° trên web (`apps/web/public/3d/`)
Dùng three.js r0.160 vendored cục bộ trong `3d/vendor/` (không thêm dependency npm, không phụ thuộc CDN). Ảnh hưởng 98 MB → rút còn 37 MB model CC0 (bản sao từ `nhân vật chính/assets`).
- `index.html` — cổng Khu 3D 360° (4 thẻ: GTA 3D, Vườn Thú 3D, Bảo Tàng 360°, Đua Xe 3D).
- `gta3d.html` + `js/gta3d.js` (+ `js/char-anim.js`) — **nâng cấp GTA**: bản mini GTA 3D dùng thành phố Kenney, xe sedan/6 xe đỗ + taxi truy đuổi, 3 nhân vật anime Broadside có animation retarget (idle/walk/slash), 2 NPC đi bộ, bầu trời HDRI 360°, 9 con vật đi dạo có animation ở dải cỏ, camera xoay 360° (kéo chuột) + phím C tự xoay 360°, phím cuộn zoom, 4 nhiệm vụ. Giữ nguyên minimap, HUD, tiền, thời gian.
- `safari3d.html` — game 3D mới "Vườn Thú 3D 360°": chọn 1/8 nhân vật Blocky, đi dạo công viên (bể nước, đường vòng, 46 cây Kenney), chụp ảnh 12 loài vật (Quaternius + Cube Pets), động vật đi lại + animation, camera xoay 360° + zoom + tự xoay, 150 giây, điểm thưởng khoảng cách, kỷ lục localStorage, nút cảm ứng cho điện thoại.
- `view360.html` — "Bảo Tàng 3D 360°": OrbitControls xoay 360°/pan/zoom, 71 model chia 6 nhóm (12 toà nhà, 12 xe, 25 động vật, 11 nhân vật, 9 đồ đường phố, 2 trời HDRI 360°), phát animation có sẵn, chế độ lưới wireframe, tìm kiếm, bàn phím mũi tên xoay/nâng hạ, phản chiếu HDRI.
- `duaxe3d.html` — game 3D mới "Đua Xe 3D 360°": đường elip 3D, xe thể thao + 9 xe AI, 4 cổng kiểm tra, 3 vòng, drift phanh tay, camera 360° quanh xe (phím C tự xoay), kỷ lục localStorage, nút cảm ứng.
- `scripts/make-3d-catalog.mjs` sinh `public/3d/catalog.json`.
- Liên kết: trang chủ `apps/web/index.html` (nav "3D 360°" + nút hero "Khu 3D 360° (mới)"), trang `apps/web/gta6.html` thêm nút "🧊 Bản 3D 360°".

## 3. Đưa toàn bộ game lên web (triển khai)
- `npm run build` (standalone + tsc + vite) → `apps/web/dist` 63 MB: 55 game web + 55 bản tải offline + 55 ảnh bìa + 16 MB ảnh nhân vật + Khu 3D 360°.
- Thêm `deploy/worker.js`, `deploy/manifest.json`, `deploy/site.json` cho Sites.
- Deploy preview rồi production site `https://linh-tinh-web-a-game-hnj1mg.freebuff.site` (site cdf739f3…). Kiểm tra thực tế bằng curl + Playwright: `/`, `/3d/`, `/3d/gta3d.html`, `/3d/safari3d.html`, `/3d/view360.html`, `/3d/duaxe3d.html`, `/3d/catalog.json`, GLB/HDRI, `/haitrinh.html`, `/gta6.html`, `/downloads/hai-trinh-huyen-thoai.html`, `/covers/haitrinh.jpg` đều 200; `view360` tải xong model đầu, `gta3d` vào chơi được với nhân vật Aki (animReady), `safari3d` đủ 12 con + sky, `haitrinh` hiện canvas; 0 lỗi console.
- Giới hạn deploy: mỗi tệp tối đa 25 MiB → **không đưa được Studio web** (`studio/index.pck` 55 MB, `index.wasm` 35 MB) lên site; đã bỏ khỏi bản deploy (vẫn còn ở `public/studio` và trong bản build local).

## Kiểm thử
- `tsc --noEmit` sạch; `npm run build` EXIT 0; `npx vitest run` 63 tệp / 734 test pass.
- Playwright trên dev (127.0.0.1:5199) chạy 4 trang 3D + chụp ảnh: 0 lỗi console/pageerror sau khi sửa đường dẫn animation Kinemiq.
- Playwright trên production: 4 trang chính tải tốt, 0 lỗi.

## Còn lại (chưa làm trong vòng này)
- Nâng 13 game còn lại của GEN3 (slingshot, battleship, rhythm, mahjong, zombie, football, roguelike, drift, basketball, idle, td, tank, space) lên 10/10 và các game cũ khác.
- 20 game AAA mới (người dùng yêu cầu chia nhiều đợt) — chưa tạo vòng này.
- Studio Godot web chưa lên site do giới hạn 25 MiB/tệp; nếu cần phải chia nhỏ hoặc host tệp lớn ở nơi khác.
- Chưa chơi tay trên điện thoại thật; mới mô phỏng Chromium.

## Bổ sung 2026-12-28 — Sửa phản hồi người dùng (nhân vật lạ, animation, hướng dẫn)
- **Nhân vật**: bỏ 3 nhân vật anime Broadside (Aki/Rosa/Quark — mặc đồ rực rỡ bị chê) khỏi web; GTA 3D, Vườn Thú 3D và Bảo Tàng dùng **8 nhân vật Blocky** (Vuena CC0) sạch sẽ, có animation gốc. Đã xoá `assets/models/broadside`, `assets/extra/animations`, `js/char-anim.js`, `manifest.json`; sinh lại `catalog.json` (68 model: 12 toà nhà, 12 xe, 25 động vật, 8 người, 9 đường phố, 2 trời). Asset 3D còn 17 MB.
- **GTA 3D viết lại** (`js/gta3d.js`, `gta3d.html`): dùng animation gốc idle/walk/run/punch của Blocky (bỏ retarget làm tay chân biến dạng), di chuyển theo hướng camera, tốc độ đi 3,6 m/s – chạy 7,2 m/s, tốc độ animation khớp chân; 2 NPC + 1 khách + 9 động vật; camera xoay 360° (kéo chuột, phím C tự xoay, cuộn zoom).
- **Hướng dẫn rõ ràng**: màn hình mở đầu GTA có 3 mục (chọn nhân vật, 4 nhiệm vụ, bảng điều khiển), nút ❓ Hướng dẫn / phím H / P-Esc tạm dừng. Trong trận: mục tiêu từng bước, mũi tên vàng + khoảng cách, vòng cam 3D, bản đồ, thông báo từng bước. Vườn Thú và Đua Xe thêm mục "Hướng dẫn chơi" + bảng ❓/phím H (tạm dừng). Hub `/3d/` thêm mục "Hướng dẫn nhanh".
- **Sửa lỗi 404**: bỏ tham chiếu model không tồn tại (`tree-default`, `building-g`) trong Vườn Thú/Đua Xe.
- Kiểm thử: Playwright chạy thật GTA 3D (đi bộ → chạy → lên xe → lái → hoàn thành lần lượt 4 nhiệm vụ → màn hình thắng $1800; help/pause hoạt động), chụp ảnh 4 màn hình và xem trực tiếp; Vườn Thú (chụp 1 loài +74 điểm, help/Esc), Đua Xe, Bảo Tàng (chọn nhân vật Blocky) — 0 lỗi console, 0 phản hồi 404. Build lại (45 MB), deploy lại production.

## Bổ sung 2026-12-28b — Làm 3 game 3D dễ chơi, mượt tay hơn (theo góp ý "quá khó chơi")
- **GTA 3D** (`js/gta3d.js`, `gta3d.html`): lái kiểu arcade — tốc độ tối đa 19, tăng tốc 13, phanh 22, đánh lái theo rad/s (2.0 × grip × speedDamp) nên vào cua nhẹ và chắc tay; camera tự bám sau xe nhanh (1.2 s sau khi kéo chuột, lerp dt×6); bỏ việc camera tự đổi khoảng cách khi lái (giữ zoom người chơi); xe đỗ sát chỗ xuất phát (z 6.4), bán kính lên xe 5.5 m; đi bộ 4.8 / chạy 8.4; thời gian nhiệm vụ 85/95/95/95 s, bán kính đích 9–10 m, truy đuổi giữ 3.5 s trong 11 m, taxi chạy 7.0; thêm phím **R** đưa xe/người về đường gần nhất (`resetToRoad`).
- **Vườn Thú 3D** (`safari3d.html`): 180 s, đi 7.2 / chạy 13, bán kính chụp 10.5 m; dòng gợi ý dưới mục tiêu hiện "Con gần nhất: <tên> — N m <mũi tên 8 hướng theo camera>" khi chưa ở gần con nào.
- **Đua Xe 3D** (`duaxe3d.html`): camera bám sau xe (lerp dt×5, trì hoãn 1.2 s sau khi kéo chuột); đường rộng hơn (HALF_W 8); xe người chơi tối đa 25, AI 17.5/19.2/20.5; đánh lái 1.9 (AI 2.2) × speedDamp, phanh tay grip 0.55, off-track chậm ít hơn; bán kính cổng 8 m; thêm pill 🚩 cổng kế tiếp + mũi tên + khoảng cách; phím **R** về đường đua (`resetToTrack`).
- Kiểm thử Playwright (dev): GTA lên xe bằng E, lái 16.7 m/s, R về đường, hoàn thành đủ 4 nhiệm vụ → end $1800; Vườn Thú gợi ý "Con gần nhất: Cáo — 16 m ➡", chụp đủ 12 loài 948 điểm; Đua Xe tăng tốc, camera bám sau, R về đường, qua 3 vòng → end; 0 lỗi console/pageerror.
- **Vercel**: thêm `.vercelignore` (bỏ thư mục nặng), `vercel.json` build thêm `rm -rf apps/web/dist/studio`; deploy production thành công. **GitHub**: chờ người dùng nhập mã đăng nhập thiết bị.
