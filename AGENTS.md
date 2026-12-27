# GameVerse • quy tắc mặc định cho mọi phiên

**Đọc đầu tiên theo thứ tự** — AGENTS.md này → progress.md ở cùng thư mục → phiếu liên quan → đúng tệp cần cho việc đó. Nếu đã được nạp tự động thì không cần đọc lại. Thao tác đọc tệp đầu tiên sau hướng dẫn này là đọc progress.md. Không bắt đầu bằng liệt kê thư mục, git status toàn kho hoặc đọc tất cả skill.

Làm việc từ thư mục chứa package.json và AGENTS.md. Trả lời tiếng Việt. Ưu tiên yêu cầu cụ thể của người dùng. Với câu lệnh ngắn, tự thực hiện theo bảng sau. Không yêu cầu người dùng dán lại quy trình.

| Người dùng nhắn | Việc cần làm |
|---|---|
| tiến độ, báo cáo | Chạy node scripts/freebuff.mjs list, tóm tắt việc đang làm, bị chặn, chờ duyệt. Không sửa tệp. |
| tiếp, làm tiếp, tiếp tục | Chạy node scripts/freebuff.mjs resume. Ưu tiên việc dở theo progress.md. Chỉ chạy next nếu không có việc cần tiếp quản. |
| tiếp G01, tiếp NEW-orbit | Chạy node scripts/freebuff.mjs resume <mã>. Đối chiếu phiếu và tệp thực trước khi làm tiếp. |
| làm thêm 1 game mới, thêm game, tạo game mới | Đọc docs/new-game.md. Tự chọn ý tưởng nếu chưa nêu, tạo phiếu new và triển khai. Không lấy phiếu QA bằng next. |
| tiếp web, tiếp game | Chạy node scripts/freebuff.mjs next W hoặc next G tương ứng. |
| G01 hoặc mã khác | Xem bằng node scripts/freebuff.mjs show G01. Nếu OPEN, chạy node scripts/freebuff.mjs claim G01. Nếu đã có người nhận, báo trạng thái, không giành việc. |
| xem G01, review G01 | Dùng show, đối chiếu bằng chứng và test, chỉ báo kết quả. |
| đóng gói, build PC, build mobile | Đọc README.md rồi chạy npm run studio -- all, pc hoặc web tương ứng. Không tự đăng lên mạng. |

## Một phiếu mỗi phiên

- Lệnh next tự nhận việc và tạo tên. Nếu trùng, chạy lại một lần. Hết OPEN thì báo tình trạng. Phiếu chỉ chống trùng trong cùng thư mục vật lý. Nếu dùng các workspace tách biệt, chỉ nhận mã được phân riêng.
- Chỉ sửa phạm vi trên phiếu và lưu mốc theo progress.md. Đọc apps/studio/AGENTS.md cho G, apps/web/AGENTS.md cho W. Xem git status --short -- <đường dẫn> và giữ thay đổi có sẵn. Không xóa, ghi đè công việc dở, reset, tự commit hay thêm phụ thuộc.
- Dùng rg tìm hàm trước khi đọc. Kho skill duy nhất là .agents/skills/<tên>/SKILL.md. Chọn theo docs/freebuff.md. Không quét hàng loạt skill, .freebuff, .tools, .godot, node_modules, build, dist, public/downloads, public/studio, bg.ts hay docs/archive.
- Tái hiện, sửa tối thiểu, chạy lại phép thử. Điền docs/work/<mã>.md, đổi DOING thành REVIEW khi có bằng chứng hoặc BLOCKED kèm bước còn thiếu. Giữ tên và ngày. Chỉ người tích hợp xác nhận DONE. Báo ngắn kết quả, tệp sửa, kiểm thử và giới hạn.
- Game mới dùng chung luật chơi cho bàn phím và cảm ứng. Kiểm tra web máy tính, điện thoại ngang và Windows khi có thay đổi đa nền tảng. Không đưa bí mật, khóa ký hoặc tệp tải không rõ nguồn vào dự án.

## Chế độ công ty • đa subagent (20 Dev + 3 QA + 1 Integrator)

Khi công việc gồm nhiều game, tối ưu hàng loạt hoặc tạo game mới, **luôn chia song song nhiều subagent** theo mô hình công ty:

| Vai trò | Số lượng | Trách nhiệm & phạm vi |
|---|---|---|
| Orchestrator | 1 | Đọc `progress.md`, chạy `node scripts/freebuff.mjs list`, gán cứng mã phiếu không trùng tệp cho từng subagent. Không tự sửa mã nguồn game. |
| Dev Worker | tối đa 20 | Mỗi subagent sở hữu **đúng 1 game / 1 phiếu** (`apps/studio/game/<id>.gd` hoặc `apps/web/src/games/<id>/` + `tests/<id>.test.ts`). Tối ưu game được giao hoặc tạo game mới độc lập. |
| QA Test | 3 | Chỉ đọc/chạy thử phiếu `REVIEW`: kiểm tra `git diff`, chạy lại test tự động & luồng chơi lại, ghi bằng chứng, không tự sửa logic game. |
| Integrator | 1 | Người **duy nhất** được sửa tệp dùng chung (`autoload/app.gd`, `scripts/hub.gd`, `game/common.gd`, `ui/ui_kit.gd`, `src/registry/games.json`, `export_presets.cfg`), chạy `npm run build` / `npm run studio -- web\|pc\|all`, và chốt `DONE`. |

### Rule bắt buộc cho mọi Dev Worker & QA
- **1 tệp = 1 chủ:** tuyệt đối không giao 2 subagent cùng sửa một tệp. Nếu dùng nhiều workspace/git worktree tách biệt, Orchestrator phải gán trước mã phiếu (không tự gọi `next`).
- **Tối thiểu ngữ cảnh:** dùng `rg` tìm đúng hàm (30–80 dòng/lần), chỉ mở 1–2 `SKILL.md` liên quan (`studio-check`, `godot-gdscript`, `godot-ui-control`, `godot-3d-essentials`, `vitest`, `playwright-cli`, `mobile-native`).
- **Không đụng build chung:** Worker không chạy `npm run build`, export/import Godot đồng thời, hay `git commit` / `git reset`.
- **Tự kiểm thử trước khi bàn giao:**
  - Godot (`.gd`): chạy `gdlint <tệp.gd>` và kiểm tra headless với `APPDATA` riêng (`--quit-after 120`) theo `studio-check`.
  - Web (`.ts`): chạy `npm test -- tests/<id>.test.ts` (và `playwright-cli` khi kiểm tra UI/cảm ứng).
- **Báo cáo ngắn 5 dòng khi xong:** `Mã phiếu | Tệp đã sửa | Kết quả test | Giới hạn chưa thử | Trạng thái (REVIEW/BLOCKED)`.
- **Khi hết quyền/công cụ hoặc gặp lỗi chặn:** không đoán hay bỏ qua kiểm thử; ghi `BLOCKED` kèm bước tái hiện để QA/Integrator xử lý.
