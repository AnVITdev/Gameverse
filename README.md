# GameVerse

Mở thư mục này trong Freebuff để dùng chung AGENTS.md, bộ skill và hàng đợi. Có thể nhắn **tiếp**, **tiếp web**, **tiếp game**, **tiến độ**, **G01**, **review G01**, **đóng gói**. Nếu chat chưa đọc rule, nhắn “Đọc AGENTS.md, tiếp”.

| Thư mục | Nội dung |
|---|---|
| apps/web | Cổng game Vite, game TypeScript, các trang HTML và test |
| apps/studio | Một dự án Godot 4.3, 24 game dùng chung cho Web, điện thoại và Windows |
| .agents/skills | Kho skill chung. skills-lock.json tại gốc ghi nguồn của các skill cài thêm |
| scripts | Điều phối AI, xuất và kiểm tra Studio |
| docs | Quy trình, phiếu công việc, ảnh QA, tài liệu cũ trong archive |
| releases | ZIP Windows và mã kiểm tra cục bộ, không đưa lên Git |

## Chạy từ gốc bằng PowerShell

Nhắn **làm thêm 1 game mới** để AI theo [quy trình tạo game](docs/new-game.md). Khi phiên cũ bị ngắt, mở cùng thư mục và nhắn **tiếp** hoặc **tiếp NEW-orbit** với mã thật. Xem [mốc bàn giao](progress.md). Nếu có nhiều chat đang làm, chỉ rõ mã cần tiếp quản.

- npm run dev mở máy chủ Vite. Truy cập địa chỉ hiện trên terminal. Chọn Studio hoặc mở /studio/index.html. Không mở trực tiếp HTML Godot qua file://.
- npm test -- tests/sokoban.test.ts chạy test web riêng.
- npm run tasks xem phiếu. Chi tiết trong [quy trình Freebuff](docs/freebuff.md).
- npm run studio -- web xuất 24 game vào apps/web/public/studio/. WebAssembly và dữ liệu .pck tải khi vào Studio. Chơi trên điện thoại bằng trình duyệt hỗ trợ WebGL 2, xoay ngang.
- Android: đã có preset "Android" trong apps/studio/export_presets.cfg (APK arm64, gói com.gameverse.studio). Máy này chưa có template Android, JDK và Android SDK nên chưa xuất được APK. Khi có đủ, chạy: `apps/studio/.tools/godot/Godot_v4.3-stable_win64_console.exe --headless --path apps/studio --export-release "Android" apps/studio/build/android/GameVerse.apk`. Chưa có bản iOS.
- npm run studio -- pc tạo releases/GameVerse-Windows-x64.zip. Giải nén cả thư mục rồi mở GameVerse.exe cạnh GameVerse.pck. Nút tải ZIP thử nghiệm chỉ hiện khi dùng máy chủ dev qua localhost.
- npm run studio -- all xuất cả hai đích. npm run studio -- verify đối chiếu kích thước Web và mã SHA-256 của ZIP hiện có. node scripts/check-studio.mjs thử Chrome cảm ứng giả lập sau khi xuất cả hai.
- Bản xuất dùng Godot trong apps/studio/.tools/godot hoặc biến GODOT_BIN. Cache và template 4.3.stable ở apps/studio/.tools/appdata/Godot/export_templates/. Đây là công cụ cục bộ, không đi kèm Git. Máy mới cần Node, npm ci, Godot 4.3 cùng template Windows x64, Web không luồng và (cho Android) Android template, JDK 17, Android SDK. Máy đóng gói PC cần PowerShell trên Windows.

## Phát hành

Tệp ZIP cục bộ chưa ký. So sánh Get-FileHash .\releases\GameVerse-Windows-x64.zip -Algorithm SHA256 với giá trị từ kênh tin cậy độc lập. SHA-256 chỉ kiểm tra toàn vẹn khi có mốc đáng tin. Người thay được cả ZIP lẫn tệp .sha256 có thể thay cả hai.

Trước khi phát hành công khai, ký mã cho ứng dụng và gói cài chứa cả dữ liệu, kiểm tra chữ ký và phân phối qua HTTPS. Để khóa riêng ngoài kho mã. Nếu cần bảng xếp hạng hoặc thành tích có thưởng, máy chủ phải xác thực kết quả. Không tin điểm hoặc bản lưu từ máy khách. Chưa có dịch vụ xác thực này.

Studio dùng Godot 4.3 theo dự án gốc. Trước khi phát hành, thử nâng cấp trên nhánh riêng, rà soát giấy phép tài nguyên và thử trên thiết bị thật. Không coi hoàn tất build là kiểm chứng gameplay.
