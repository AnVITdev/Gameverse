<div align="center">

# 🎮 GameVerse

**Cổng game web đa thể loại & Khu 3D 360° — chơi ngay trên trình duyệt, không cần cài đặt!**

[![Live Demo](https://img.shields.io/badge/Ch%C6%A1i%20Ngay-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)
[![Games](https://img.shields.io/badge/55%2B%20Game-2D%20%7C%202.5D%20%7C%203D-ff6b35?style=for-the-badge)](./apps/web)
[![Platform](https://img.shields.io/badge/PC%20%26%20Mobile-B%C3%A0n%20ph%C3%ADm%20%2B%20C%E1%BA%A3m%20%E1%BB%A9ng-2ea44f?style=for-the-badge)](./apps/web)
[![Vite](https://img.shields.io/badge/Vite-TypeScript-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)

*Hơn 55 trò chơi từ hành động, đối kháng, phiêu lưu biển cả đến giải đố cổ điển và thế giới 3D 360°. Tối ưu cho cả máy tính lẫn điện thoại xoay ngang, hỗ trợ tải bản offline chơi mọi lúc.*

</div>

---

## ✨ Điểm nổi bật

- **55+ game sẵn sàng chơi ngay** — chỉ cần mở link, không cần đăng nhập hay tải ứng dụng nặng.
- **Đầy đủ thể loại**: Hành động, Đối kháng, Chiến thuật, Giải đố, Thể thao, Nhạc điệu, Arcade, Phiêu lưu & 3D 360°.
- **Hỗ trợ đa thiết bị**: Dùng chung luật chơi mượt mà cho **bàn phím / chuột** (PC) và **nút chạm / joystick ảo** (điện thoại).
- **Độ khó thử thách**: Nhiều game kinh điển hỗ trợ tới 4 mức độ (bao gồm mức **ASIA** cực khó).
- **Chơi offline**: Mỗi game có sẵn bản HTML độc lập trong `apps/web/public/downloads/` để lưu về máy chơi khi không có mạng.

---

## 🔥 Tựa game nổi bật

| Tựa game | Thể loại | Mô tả ngắn |
|---|---|---|
| **⚓ Hải Trình Huyền Thoại** | Phiêu lưu biển cả | Khám phá 12 đảo, giao thương, câu cá 12 loài, săn cổ vật, chiến đấu Kraken 2 pha và góc nhìn thứ nhất trên mũi tàu. |
| **🥊 Võ Đài** | Đối kháng 2D | 14 nhân vật với đòn đấm, đá, ném, lao, tuyệt chiêu 2 bậc, 4 sân đấu và chế độ 2 người chơi hoặc đấu AI. |
| **⚡ Warzone: Đại Chiến Neon** | Hành động | Bắn súng tốc độ cao trong đấu trường neon rực rỡ. |
| **⚔️ MOBA 3v3** | Chiến thuật / Đấu trường | Phối hợp đẩy trụ và hạ gục đối thủ trong trận đấu 3v3 gọn nhẹ. |
| **🛡️ Chiến Binh Tối Thượng H5** | Hành động | Càn quét kẻ địch và nâng cấp sức mạnh liên tục. |
| **🪂 PUBG / Free Fire (Web)** | Sinh tồn | Phiên bản web thu gọn, vào trận nhanh ngay trên trình duyệt. |

### 🌐 Khu 3D 360° & Game xu hướng

- **GTA 3D** — Đi bộ, chạy, lái xe arcade và hoàn thành nhiệm vụ trong thành phố 3D 360°.
- **Vườn Thú 3D** — Khám phá động vật 3D giữa đồng cỏ hoàng hôn với bản đồ gợi ý.
- **Công Viên Khủng Long 3D** — Tham quan 6 loài khủng long với chu kỳ ngày/đêm, thời tiết, chụp ảnh và chế độ khám phá.
- **Đua Xe 3D** — Đường đua rộng, camera bám sau mượt mà và nút quay lại đường nhanh.
- **Bảo Tàng 3D 360°** — Không gian trưng bày hàng chục mô hình 3D xoay nhìn tự do.
- **Game xu hướng**: *Suika Merge*, *Survivors*, *Idle Tycoon*.

---

## 🚀 Chạy thử trên máy tính

Yêu cầu: **Node.js 18+**

```bash
# 1. Cài đặt phụ thuộc
npm install

# 2. Chạy máy chủ phát triển
npm run dev

# 3. Build bản production (dùng cho Vercel)
npm run build
```

Sau khi chạy `npm run dev`, mở địa chỉ hiển thị trên terminal để trải nghiệm toàn bộ cổng game.

---

## ☁️ Triển khai lên Vercel

Dự án đã được cấu hình sẵn qua [`vercel.json`](./vercel.json):

- **Build Command**: `npm run build && rm -rf apps/web/dist/studio`
- **Output Directory**: `apps/web/dist`
- **Clean URLs**: Bật sẵn (`cleanUrls: true`)
- **Cache Control**: Tối ưu bộ nhớ đệm dài hạn cho `/assets/*` và `/3d/assets/*`

Chỉ cần **Import repository** vào Vercel và nhấn **Deploy** — không cần cấu hình thêm biến môi trường.

---

## 📁 Cấu trúc thư mục

```text
.
├── apps/
│   └── web/            # Cổng game chính (Vite + TypeScript + HTML + 3D)
│       ├── public/     # Asset web, Khu 3D 360° và bản tải offline
│       └── src/        # Engine dùng chung, hub và mã nguồn từng game
├── package.json        # Scripts dev / build / preview
├── vercel.json         # Cấu hình triển khai Vercel
└── README.md           # Giới thiệu dự án
```

---

## 📄 Ghi chú & Tài nguyên

Một số mô hình 3D, sprite và ảnh nền 360° được sử dụng từ các bộ tài nguyên miễn phí CC0 (Kenney, Quaternius, Poly Haven).

<div align="center">

**Chúc bạn chơi game vui vẻ! Nếu thích dự án, hãy để lại một ⭐ trên GitHub nhé.**

</div>
