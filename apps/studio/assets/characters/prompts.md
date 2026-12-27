# 10 nhân vật anime — gói prompt tạo ảnh (5 trạng thái x 10 nhân vật)

Nhân vật **original** phong cách anime (không sao chép nhân vật có bản quyền).
Ảnh `idle` là đầu vào duy nhất cho Tripo 3D; các trạng thái còn lại dùng cho
2D và làm tham chiếu animation khi gắn xương cho model 3D.

## Khối phong cách dùng chung (dán vào mọi prompt)

```text
Production asset for a 2D/3D anime action game. Original cel-shaded anime
character, clean black outlines, flat vibrant colors with simple two-tone
cel shading, sharp silhouette. Plain solid pure white background, one
character only, no scenery, complete head-to-feet inside the frame with
margin. Exclude text, watermark, logo, duplicate characters, cropped edges,
glow effects.
```

## Mô tả từng nhân vật (thay `<CHAR>` trong mẫu trạng thái)

1. **kaze-ren** — 17-year-old male wind swordsman, spiky dark navy-blue hair, teal eyes, confident slight smile, dark navy short jacket with cyan trim over grey shirt, black pants, brown belt, brown boots, katana in a dark scabbard sheathed at his left hip.
2. **hana-yui** — 17-year-old female shrine archer, long black hair in a high ponytail tied with a red ribbon, warm brown eyes, red and white shrine-maiden inspired top with detached sleeves, short red hakama skirt over black leggings, brown boots, wooden bow strapped diagonally across her back.
3. **gan-daichi** — 19-year-old tall broad muscular male earth brawler, short flat dark-brown hair, amber eyes, determined grin, orange-brown sleeveless vest showing muscular arms, large brown fingerless gauntlets, dark cargo pants, heavy brown boots, no weapon.
4. **mizu-sae** — 16-year-old female water mage, long wavy light-blue hair to her waist, blue eyes, gentle expression, blue and white dress tunic ending above the knees with detached wide sleeves, dark blue leggings, blue boots, slender staff with a blue crystal tip strapped diagonally on her back.
5. **aka-rin** — 17-year-old male fire mage, messy bright red hair, orange eyes, playful smirk, black high-collar jacket with red flame-pattern trim over a dark red shirt, black pants, black boots, slim wand with an orange crystal strapped on his back.
6. **yoru-kage** — 18-year-old female shadow assassin, short black-purple bob hair covering one side, violet eyes, calm sharp gaze, dark purple and black fitted ninja outfit with a short hooded cloak ending at the waist, purple scarf, two sheathed daggers at her hips, black boots.
7. **solena-hikari** — 18-year-old female light paladin, long golden hair in a side braid, green eyes, bright confident smile, white and gold armor tunic with a short cape ending at the waist behind her legs, brown belt, sword in a scabbard at her right hip, small round shield strapped on her back, white-gold boots.
8. **tetsu-gou** — 18-year-old male mechanic engineer, silver-white tousled hair, teal eyes, brass goggles resting on his forehead, friendly grin, brown-green work jacket with tool pouches over a grey shirt, large wrench hanging from his belt loop, cargo pants, scuffed brown boots.
9. **tsuki-runa** — 16-year-old female moon witch, long straight silver-lavender hair, purple eyes, dreamy expression, dark violet dress with a gold crescent-moon brooch, wide-brimmed purple witch hat, thigh-high striped socks, dark purple boots, slender staff with a crescent-moon ornament strapped on her back.
10. **hayashi-ryu** — 18-year-old male forest spearman, dark green hair tied in a low ponytail, emerald eyes, calm serious expression, green and brown leaf-clasped tunic with bandage wraps on his forearms, cloth leg wraps, brown sandals-boots, long spear strapped diagonally across his back.

## Mẫu prompt theo trạng thái (dán sau `<CHAR>`)

| Trạng thái | Mẫu | Ghi chú |
|---|---|---|
| `idle` | Full body front view facing camera, neutral A-pose: arms relaxed angled about 35 degrees away from the body with open hands, legs straight and slightly apart, feet flat on the ground, hands empty, signature weapon worn on the back or hip clearly separated from the body outline. | Ảnh đầu vào cho Tripo — giữ đúng dáng này, không chạy/đánh |
| `run` | Side profile running to the right, mid-stride, arms swinging, hair and cloth flowing backward, determined expression, weapon held or worn on the back. | Dùng ảnh `idle` làm tham chiếu khi sửa ảnh |
| `attack` | Side profile in a dynamic attacking stance to the right, signature weapon swung forward in a clear slash/cast pose, bent front knee. | Vũ khí được cầm ở trạng thái này |
| `jump` | Airborne jumping pose, knees tucked, arms raised, hair and cloth lifted, feet off the ground, looking up-right. | |
| `hurt` | Recoiling backward as if struck, torso leaning back, one arm raised defensively, pained expression, staggered feet. | |

## Cách chạy khi có số dư tạo ảnh

1. Tạo 10 ảnh `idle` trước (mẫu `idle` + mô tả nhân vật), lưu
   `apps/studio/assets/characters/png/<id>-idle.png`. Duyệt nhanh 10 ảnh:
   cùng tỉ lệ đầu/thân, viền đen, nền trắng phẳng, không lỗi tay/chân.
2. Với mỗi nhân vật, dùng chính ảnh `idle` làm ảnh tham chiếu để tạo
   `run`, `attack`, `jump`, `hurt` — giữ nguyên mặt, tóc, trang phục, màu;
   chỉ đổi dáng.
3. Chuẩn hoá về khung 512x512 nền trong suốt:

   ```bash
   python apps/studio/assets/characters/normalize_assets.py apps/studio/assets/characters/png
   ```
4. Kiểm tra: góc ảnh trong suốt, chân cách đáy ~10px, không mất tay/chân
   (xem mục QA trong `docs/character-assets.md`).
5. Khi có API key Tripo: đưa 10 ảnh `idle` qua Tripo, xuất `.glb` có xương
   vào `apps/studio/assets/models/` (quy trình ở `apps/studio/assets/models/README.md`).

## Trạng thái bị chặn hiện tại

- Tạo ảnh: tài khoản OpenCode/OpenRouter đều hết số dư
  ("balance is empty" / "Insufficient credits") tại thời điểm chạy —
  nạp số dư rồi chạy lại gói prompt này, không cần viết lại.
- Tripo 3D: chưa có skill/API key (xem `apps/studio/assets/models/README.md`).
