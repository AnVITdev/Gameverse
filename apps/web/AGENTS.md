# Web GameVerse

Đọc ../../AGENTS.md. Đường dẫn mã nguồn dưới đây tính từ apps/web/. Chạy npm từ gốc dự án.

- Vite + TypeScript. Danh mục src/registry/games.json (trường `dir` = thư mục thể loại), trang <id>.html, src/entries/<id>.ts và src/games/<dir>/<id>/. Test đúng game bằng npm test -- tests/<id>.test.ts.
- Dùng npm run dev khi cần giao diện. Không chạy build toàn bộ để thử một game. Không sửa trực tiếp public/downloads, public/studio, dist hoặc bg.ts.
- Kiểm tra tương tác chạm và bàn phím. Không tải trước WASM hoặc ZIP khi xem trang chủ. Không chép logic Studio sang TypeScript.
