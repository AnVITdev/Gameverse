---
name: studio-check
description: Kiểm tra một hành vi chơi lại, tạm dừng hoặc nhập phím trong GameVerse Studio Godot 4.3 trên Windows. Dùng cho phiếu G01 đến G04.
---

# Kiểm tra một game

Đọc tiêu chí trong phiếu. Xác định trạng thái trước, thao tác và trạng thái mong đợi. G03 giữ nguyên màn chọn khi nhấn ESC ở levelup. G01/G02 dùng R ở màn kết quả hoặc thoát về xưởng rồi bắt đầu lại.

Trong PowerShell riêng tại apps/studio/, thay garage bằng id trên phiếu. Dùng thư mục dữ liệu riêng để giữ bản lưu của người chơi.

```powershell
$id = 'garage'
$gd = '.\.tools\godot\Godot_v4.3-stable_win64_console.exe'
$env:APPDATA = Join-Path $PWD ".tools\qa-$id"
New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
& $gd --headless --path . --quit-after 120 -- "--game=$id"
$LASTEXITCODE
```

Đọc cả log để tìm SCRIPT ERROR, ERROR và cảnh báo khi thoát. Nếu thiếu engine hoặc cache import, báo người tích hợp. Không tự tải hay chạy import đồng thời.

Khi có quyền chạy cửa sổ, dùng `& $gd --path . -- "--game=$id"`. Thực hiện thao tác trong phiếu hai lần. Ghi giá trị quan sát trước/sau. Không dùng --shot vì cờ này bật demo_mode. Nếu chỉ chạy headless, ghi BLOCKED cho phần tương tác còn thiếu. Đóng phiên PowerShell riêng sau khi thử.
