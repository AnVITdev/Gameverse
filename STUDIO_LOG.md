# STUDIO_LOG — GameVerse

- [00:35] DONE freefire — nâng cấp `survival`: 16 đấu thủ, pha nhảy dù chọn điểm đáp, loot bậc (súng 4 bậc, giáp, mũ, thuốc, tường băng), 3 nhân vật Alok/Kelly/Chrono có kỹ năng E, tường băng F, 18 nhà che đạn, máy biết nhặt đồ, bo 5 pha; menu chọn nhân vật + màn nhảy dù; registry/QA/spec/freefire.md. Check: tsc PASS, vitest 287 PASS, build PASS, qa hub+survival PASS (0 lỗi), ảnh chụp menu/drop/play OK.
- [21:41] AUDIT baseline — `tsc` PASS, `vitest` 20 file / 262 test PASS, git working tree có thay đổi chưa commit từ phiên trước.
- [22:15] DONE moba — thêm flagship `moba` (logic.ts thuần + index.ts render/audio/HUD/shop/minimap + 12 unit test + cover + registry + QA script). Check: tsc PASS, vitest moba 12/12 PASS, build PASS, qa moba PASS (0 console error), ảnh chụp menu/play/shop/late có HUD rõ.
- [21:48] DONE registry+hub — thêm `src/registry/games.json` + `src/registry/index.ts`; Hub render card/chip động, thêm sắp xếp, yêu thích `gv:fav`; vite/standalone/qa/make-bg đọc Registry. Check: tsc PASS, vitest 262 PASS, build PASS, qa hub + 19 offline PASS.
