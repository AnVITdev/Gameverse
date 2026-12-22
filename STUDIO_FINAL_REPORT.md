# BÁO CÁO STUDIO GAMEVERSE

- **Thời gian / Phase:** Giờ 1–2 (phiên tự hành rút gọn — dừng theo giới hạn phiên, chưa đủ 5–6 tiếng)
- **Kho game:** Trước 19 → Sau 20 game (+1 game mới: `moba`)
- **5 Flagship:**
  - `moba`: PLAYABLE — 3 đường (Top/Mid/Bot), 12 trụ, 2 nhà chính, lính wave 20 giây, 4 bãi rừng (2 bùa lợi), 3 tướng (Kiếm Sĩ / Pháp Sư / Xạ Thủ) với Q/W/E/R, hồi chiêu + năng lượng + cấp độ, AI đẩy đường/farm/rút lui khi thấp máu/đánh bùa, shop 4 trang bị (mua bằng vàng), minimap, kill-feed, bảng tỉ số K/D/A, tạm dừng P, nhạc/tiếng động WebAudio tổng hợp.
  - `freefire` (`survival`): PLAYABLE bản cũ — chưa nâng cấp theo chuẩn Free Fire.
  - `warrior-h5`: TODO
  - `pubg`: TODO
  - `gta6`: TODO
- **Kiến trúc Y8:** `src/registry/games.json` là nguồn dữ liệu duy nhất; Hub render card/chip động, thêm sắp xếp, yêu thích (`gv:fav`), vừa chơi, thống kê; Vite build, `scripts/standalone.mjs`, `scripts/qa.mjs`, `scripts/make-bg.mjs` đều đọc Registry.
- **Kiểm định:** `tsc` PASS | `vitest` 21 file / 274 test PASS | `build` PASS | `qa` hub + moba + chess + 19 bản offline PASS (0 console error)
- **Blockers (đã cô lập):** Không có (xem `STUDIO_BLOCKERS.md`)
- **Đề xuất ca tiếp theo:** Nâng cấp `survival` → `freefire`, rồi lần lượt `warrior-h5`, `pubg`, `gta6`; sau đó dựng template engine và xuất lô game casual mới.
