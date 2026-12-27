# GameVerse • quyết định sản phẩm và cách giao việc

## Đề xuất cho đợt tới

Giữ web ở chế độ bảo trì. Dùng bốn game Godot để kiểm chứng khả năng chơi trọn một lượt và chơi lại trước khi mở rộng. Đây là đề xuất dựa trên rủi ro kỹ thuật. Hiện chưa có số liệu người chơi để kết luận nền tảng nào hấp dẫn hơn.

| Quan sát tại thời điểm rà soát | Quyết định đề xuất |
|---|---|
| Web có 53 mục trong registry. Vite và bộ xuất offline cùng đọc danh mục đó. | Giữ một nguồn dữ liệu. Dùng test riêng theo game khi làm việc. Giao khâu đóng gói cho một người. |
| STUDIO_LOOP.md chấm điểm đồ họa chủ quan. HANDOVER.md ghi rõ còn thiếu kiểm tra phím và chuột thật. | Đo số lượt hoàn thành, số lần chơi lại thành công và lỗi chặn chơi. Ghi cả số lượt đã thử. |
| Mục tiêu Godot 20 game × 100 tính năng tương đương ít nhất 2.000 thay đổi có thể chơi thử. | Giữ mục tiêu dài hạn. Trước mắt chọn một cải tiến từ phản hồi người chơi, đo lại rồi mới quyết định nhân rộng. |
| garage.gd và skyforge.gd đều trên 1.700 dòng, chứa giao diện và mô phỏng. | Khi có lỗi lặp lại, tách riêng phần tính thời gian hoặc tiến độ thành hàm có test. Tránh chia lại mọi tệp trong cùng đợt. |
| apps/studio/ và apps/web/ đã gom cùng dự án. Chưa commit cấu trúc mới. | Ưu tiên tạo mốc lưu mã nguồn Godot, tài nguyên và giấy phép sau khi rà soát riêng. Kiểm tra riêng mỗi nhóm thay đổi trước khi commit. |

## Nhắn vài từ khi mở chat

Mở đúng gốc GameVerse. AGENTS.md định nghĩa các câu lệnh ngắn. Dùng “tiến độ” để xem, “tiếp” để nối lại việc dở theo progress.md hoặc nhận việc mới khi không có việc dở, “G02” để giao đích danh, “review G02” để kiểm tra. Công cụ tự tạo tên người nhận. Nếu chat chạy trên bản sao riêng, phân trước mỗi chat một mã khác nhau. Phiếu giữa các bản sao không tự đồng bộ.

## Điều phối

1. Chạy từ thư mục có package.json. Bắt đầu với một chat Godot và một chat test web. Các chat phải cùng dùng một thư mục vật lý để việc chống nhận trùng có hiệu lực. Phiếu chỉ giữ mã việc, không khóa mã nguồn.
2. Xem tiến độ bằng `node scripts/freebuff.mjs list`. Khi chat ngắt, đọc `node scripts/freebuff.mjs show G01`. Xác nhận chat cũ đã dừng rồi ghi tên người tiếp quản trên dòng đầu phiếu, giữ lịch sử bên dưới và tiếp tục từ bước còn thiếu. Không xóa phiếu để nhận lại.
3. Người tích hợp kiểm tra từng phiếu REVIEW, chạy lại bước tái hiện, đối chiếu tệp mới và diff. Ghi DONE khi đạt. Nếu chưa đạt, ghi BLOCKED kèm bước tái hiện. Phiếu chỉ nằm trên máy cho tới khi được lưu vào Git.
4. Thêm việc bằng cách nối một dòng vào jobs trong scripts/freebuff.mjs với mã mới và tiêu chí quan sát được. Mẫu G dành cho game/<id>.gd, W cho tests/<id>.test.ts. Không mở hai mã cùng tệp. Tách việc dùng chung ra phiên riêng.

## Bộ skill

Trước khi bổ sung studio-check, .agents/skills có 36 thư mục, 3.645 tệp, khoảng 119 MB. Riêng design-taste-frontend chiếm khoảng 118 MB. Dung lượng đĩa không phản ánh số token đã dùng. Tiết kiệm bằng cách chỉ đọc đúng SKILL.md, sau đó mở tài liệu tham chiếu nếu cần.

- Dùng studio-check cho bốn phiếu Godot. Chỉ dùng puzzle khi cần xét luật giải đố, game-feel sau khi đã xác nhận thao tác đúng. Không cần skill phụ cho test ngưỡng điểm.
- game-loop dành cho vòng phát triển rộng. Không đưa vào phiên sửa một lỗi. Phaser, PixiJS và các mẫu thiết kế web không thuộc luồng Godot.
- skills-lock.json ở gốc đã gộp 36 skill bên ngoài. studio-check do dự án tự viết. Không cài lại cả bộ chỉ để đồng bộ số lượng.

## Khi nào nên mở rộng

Sau G01–G04, kiểm tra thêm luồng từ hub vào từng game, kết thúc một lượt, chơi lại và quay về hub. Ghi nhận lỗi mất dữ liệu và lỗi buộc thoát. Chỉ đề xuất game thứ năm khi cả bốn luồng đều qua hai lần liên tiếp và không còn lỗi chặn. Chọn game để đầu tư tiếp bằng số người tự chọn chơi lại trên tổng số người đã thử, kèm lý do họ dừng.

