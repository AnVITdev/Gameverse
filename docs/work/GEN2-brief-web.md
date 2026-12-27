# Brief Dev Worker • Web (đọc kỹ trước khi sửa)

Bạn là Dev Worker của đợt GEN2-00. Làm việc tại gốc repo `E:\Project\linh tinh freebuff (web đa game)` (Windows PowerShell). Trả lời tiếng Việt.

## Việc phải làm với game được giao

Nâng game `<id>` (thư mục `apps/web/src/games/<dir>/<id>/`, test `apps/web/tests/<id>.test.ts`) lên "đời mới":

1. **Tính năng mới có thể chơi/kiểm chứng:** thêm ít nhất 1 cơ chế mới rõ rệt (chế độ/độ khó, combo/streak, power-up, nâng cấp, kẻ địch/mẫu AI mới, màn/đợt, daily seed, achievement, luật mới...). Không tính đổi tên, đổi màu hay chỉnh hằng số. Game nhỏ (<250 dòng) nên làm lại trải nghiệm cho xứng "đời mới"; game lớn chỉ thêm có kiểm soát, không phá vỡ luật cũ.
2. **Trải nghiệm:** nâng `index.ts` (vẽ canvas 2.5D/glow/parallax/particle/juice, chuyển cảnh menu → chơi → kết quả, HUD rõ, hướng dẫn ngắn, âm thanh `Sfx`, phản hồi thắng/thua, best score, chơi lại). Dùng `Particles`, `drawButton`, `drawPauseOverlay`, `store`, `recordScore`, `addCorner`... đã có trong `engine/core.ts` nếu phù hợp.
3. **Điều khiển:** bàn phím + chuột/chạm đều chơi được. Không bắt buộc phải có touchpad nếu game chỉ dùng chạm/chuột, nhưng phải hỗ trợ `pointerdown` trên canvas (chuột lẫn cảm ứng) và không phụ thuộc hover. Giữ chữ ký `mount(host: HTMLElement, standalone = false)` và `return () => { stop(); st.destroy(); }` (dọn listener).
4. **Tối ưu code:** ít nhất 1 cải thiện thật (logic thuần tách vào `logic.ts`, cache nền/layer/gradient tĩnh, tránh cấp phát mảng/object mỗi frame, gộp vòng lặp, giảm DOM/localStorage ghi thừa, giới hạn particle...). Nêu rõ trong báo cáo.
5. **Test:** giữ toàn bộ test cũ xanh; thêm test cho logic/tính năng mới (tối thiểu +4 test mới cho game nhỏ, +2 cho game lớn). `logic.ts` nên thuần, deterministic, không đụng DOM.

## Ràng buộc cứng

- CHỈ sửa các tệp trong `apps/web/src/games/<dir>/<id>/` (index.ts, logic.ts, có thể thêm tệp phụ trong cùng thư mục) và `apps/web/tests/<id>.test.ts`. Không sửa `engine/*`, `registry/*`, `entries/*`, `*.html`, `public/*`, `bg.ts`, `package.json`, `vite.config.ts`, tệp của game khác, `docs/*`, `progress.md`. Không commit/reset, không thêm phụ thuộc.
- KHÔNG chạy `npm run build`, `npm run studio`, `vite build`, không chạy full `tsc` (Orchestrator chạy sau đợt để tiết kiệm RAM). Chỉ chạy đúng test của game mình.
- Không phá API mà entry/HTML đang dùng. Canvas thường 1280x720 (giữ `W`, `H` như cũ trừ khi game tự căn theo `st.w/st.h`). Không đọc/ghi localStorage key đặc biệt ngoài tiền tố `gv:` qua `store`.
- TypeScript strict: không để lỗi kiểu, không `any` tràn lan; code sạch, không import thừa gây lỗi.
- Không sửa `bg.ts` (tệp nền sinh sẵn); không quét toàn bộ skill/docs.

## Kiểm thử bắt buộc (từ gốc repo)

```powershell
npm test -- tests/<id>.test.ts
```

- Phải xanh 100%. Nếu test cũ mâu thuẫn với tính năng mới, giữ tương thích hoặc cập nhật test đúng theo luật mới (không xóa test cũ để né lỗi).
- Có thể tự chạy thêm kiểm tra nhanh cú pháp bằng `node`/`vite` nếu cần, nhưng không build.

## Báo cáo cuối (ngắn, đúng 1 dòng theo mẫu + ghi chú nếu cần)

`GEN2-<id> | Tệp: ... | Tính năng mới: ... | Tối ưu: ... | Test: <số test> passed | Hạn chế: chưa chơi thử UI bằng trình duyệt | REVIEW`
