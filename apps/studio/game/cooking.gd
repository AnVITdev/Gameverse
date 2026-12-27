extends ArcadeGame
## QUÁN ĂN VUI: đơn hàng nhiều bước, đơn vàng thưởng lớn, combo phục vụ nhanh,
## khách sốt ruột dần theo ca làm việc và độ khó. Chọn nguyên liệu đúng thứ tự trước khi khách bỏ đi.

const ING := ["Bánh", "Thịt", "Rau", "Sốt"]
const ING_COL := [
	Color(0.96, 0.82, 0.5),
	Color(0.9, 0.38, 0.36),
	Color(0.45, 0.86, 0.45),
	Color(0.95, 0.55, 0.3),
]
const DISH_NAMES := ["Bánh mì kẹp", "Burger quán", "Cơm tấm", "Mì xào rau", "Pizza lò", "Bún bò", "Cơm rang", "Cuốn tôm"]
const GOLD_EVERY := 4
const BTN_H := 96.0
const BTN_GAP := 18.0
const ORDER_GAP := 12.0
const ORDER_H := 100.0

var order: Array[int] = []
var plate: Array[int] = []
var patience := 0.0
var max_patience := 14.0
var time_left := 100.0
var streak := 0
var best_streak := 0
var served := 0
var level := 1
var order_gold := false
var order_dish := ""
var order_age := 0.0
var order_limit := 1.0
var pulse := 0.0
var flash := ""
var flash_t := 0.0
var flash_col := Color(1.0, 0.92, 0.6)
var press_t: Array[float] = [0.0, 0.0, 0.0, 0.0]
# Tối ưu: cache hình chữ nhật nút, chỉ tính lại khi kích thước đổi
var _btn_rects: Array[Rect2] = []
var _btn_size := Vector2.ZERO
# Tối ưu: chỉ dựng lại chuỗi gợi ý khi giây hoặc chuỗi thay đổi
var _hint_sec := -1
var _hint_streak := -1


func _init() -> void:
	game_id = "cooking"
	game_title = "QUÁN ĂN VUI"
	accent = Color(0.98, 0.6, 0.45)
	hint = "Phím 1-4 hoặc chạm nguyên liệu · Làm đúng thứ tự món · Đơn vàng thưởng lớn · Phục vụ nhanh để ăn combo"


func _game_reset() -> void:
	time_left = 100.0
	streak = 0
	best_streak = 0
	served = 0
	level = 1
	pulse = 0.0
	flash = ""
	flash_t = 0.0
	flash_col = Color(1.0, 0.92, 0.6)
	_hint_sec = -1
	_hint_streak = -1
	for i in 4:
		press_t[i] = 0.0
	_btn_size = Vector2.ZERO
	_new_order()
	show_tutorial("Chạm hoặc bấm phím 1-4 để xếp nguyên liệu đúng thứ tự món. Đơn vàng nhân 2.5 điểm nhưng khách chờ ngắn hơn. Phục vụ nhanh trong nửa đầu thời gian chờ để được thưởng NHANH TAY. Sai nguyên liệu sẽ mất 2.5 giây kiên nhẫn, khách bỏ đi mất 1 mạng (có 3 mạng). ESC để tạm dừng.")


func _ensure_layout() -> void:
	if _btn_size == size and _btn_rects.size() == 4:
		return
	_btn_size = size
	var w := minf(size.x - 140.0, 900.0)
	var bw := (w - 3.0 * BTN_GAP) / 4.0
	var x0 := (size.x - w) * 0.5
	var y := size.y - 148.0
	for i in 4:
		if _btn_rects.size() <= i:
			_btn_rects.append(Rect2())
		_btn_rects[i] = Rect2(x0 + i * (bw + BTN_GAP), y, bw, BTN_H)


func _new_order() -> void:
	order.clear()
	plate.clear()
	# Độ khó và ca làm việc quyết định số bước của món
	var extra := 0
	if level >= 3:
		extra += 1
	if difficulty == 2:
		extra += 1
	elif difficulty == 0:
		extra -= 1
	var n := clampi(2 + (level - 1) / 2 + extra, 2, 5)
	for _i in n:
		var ing := _rng.randi_range(0, ING.size() - 1)
		if order.size() >= 1 and ing == order[order.size() - 1] and _rng.randf() < 0.65:
			ing = (ing + _rng.randi_range(1, 3)) % ING.size()
		order.append(ing)
	order_gold = (served > 0 and served % GOLD_EVERY == GOLD_EVERY - 1) or (served >= 6 and _rng.randf() < 0.1)
	order_dish = DISH_NAMES[_rng.randi_range(0, DISH_NAMES.size() - 1)]
	var base_p := maxf(7.0, 14.5 - float(level - 1) * 0.7)
	if order_gold:
		base_p *= 0.85
	# Khó: khách sốt ruột nhanh hơn; Dễ: chờ lâu hơn
	max_patience = base_p / difficulty_scale()
	patience = max_patience
	order_age = 0.0
	order_limit = max_patience


func _serve(btn_pos: Vector2) -> void:
	var frac := clampf(patience / maxf(max_patience, 0.01), 0.0, 1.0)
	var n := order.size()
	var gained := 30 + n * 12 + streak * 6 + int(frac * 45.0)
	var tag := ""
	if order_age <= order_limit * 0.5:
		gained = int(float(gained) * 1.25)
		tag = " · NHANH TAY"
	if order_gold:
		gained = int(float(gained) * 2.5)
		tag += " · ĐƠN VÀNG"
	served += 1
	streak += 1
	if streak > best_streak:
		best_streak = streak
	add_score(gained)
	Audio.sfx("win", -4.0, 1.0 + minf(streak, 6) * 0.04)
	if order_gold:
		Audio.sfx("ring", -3.0)
		shake(3.0, 0.14)
	spawn_particle(btn_pos, Color(1.0, 0.85, 0.35) if order_gold else Color(1.0, 0.95, 0.8), 16)
	flash = "PHỤC VỤ +%d · CHUỖI %d%s" % [gained, streak, tag]
	flash_t = 1.1
	flash_col = Color(1.0, 0.86, 0.35) if order_gold else Color(1.0, 0.95, 0.72)
	if level < 9 and served % 5 == 0:
		level += 1
		var bonus := 40 * level
		add_score(bonus)
		flash = "CA MỚI · CẤP %d (+%d)" % [level, bonus]
		flash_t = 1.3
		flash_col = Color(0.55, 0.95, 1.0)
		Audio.sfx("levelup", -4.0)
		shake(4.0, 0.18)
	_new_order()


func _add_ing(i: int) -> void:
	if state != "play":
		return
	if plate.size() >= order.size():
		return
	_ensure_layout()
	press_t[i] = 0.2
	var r := _btn_rects[i]
	var pos := Vector2(r.get_center().x, r.position.y + 32.0)
	if i == int(order[plate.size()]):
		plate.append(i)
		Audio.sfx("place", -6.0, 1.0 + 0.06 * float(plate.size()))
		spawn_particle(pos, ING_COL[i], 5)
		if plate.size() >= order.size():
			_serve(pos)
	else:
		streak = 0
		break_combo()
		Audio.sfx("hurt", -3.0)
		spawn_particle(pos, Color(0.95, 0.4, 0.35), 10)
		shake(6.0, 0.22)
		patience = maxf(0.35, patience - 2.5)
		flash = "SAI NGUYÊN LIỆU! (-2.5s)"
		flash_t = 0.9
		flash_col = Color(1.0, 0.5, 0.45)


func _game_tick(delta: float) -> void:
	pulse += delta
	if flash_t > 0.0:
		flash_t = maxf(0.0, flash_t - delta)
	for i in 4:
		if press_t[i] > 0.0:
			press_t[i] = maxf(0.0, press_t[i] - delta)
	time_left -= delta
	patience -= delta
	order_age += delta
	if patience <= 0.0:
		streak = 0
		Audio.sfx("lose", -5.0)
		flash = "KHÁCH BỎ ĐI! Còn %d mạng" % maxi(lives - 1, 0)
		flash_t = 1.0
		flash_col = Color(1.0, 0.45, 0.4)
		if lose_life():
			return
		_new_order()
	if time_left <= 0.0:
		finish("Hết giờ · %d món · Chuỗi tốt nhất %d" % [served, best_streak])
		return
	var sec := int(ceil(maxf(time_left, 0.0)))
	if sec != _hint_sec or streak != _hint_streak:
		_hint_sec = sec
		_hint_streak = streak
		var lv := "THƯỜNG"
		if difficulty == 0:
			lv = "DỄ"
		elif difficulty == 2:
			lv = "KHÓ"
		hint = "Độ khó %s · Còn %ds · Cấp %d · Chuỗi %d · %d món đã phục vụ" % [lv, sec, level, streak, served]


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	_ensure_layout()
	for i in _btn_rects.size():
		if _btn_rects[i].has_point(pos):
			_add_ing(i)
			return


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_1 or key == KEY_KP_1:
		_add_ing(0)
	elif key == KEY_2 or key == KEY_KP_2:
		_add_ing(1)
	elif key == KEY_3 or key == KEY_KP_3:
		_add_ing(2)
	elif key == KEY_4 or key == KEY_KP_4:
		_add_ing(3)


func _draw_heart(pos: Vector2, alive: bool) -> void:
	var c := Color(0.95, 0.35, 0.38) if alive else Color(0.32, 0.3, 0.34)
	draw_circle(pos + Vector2(-4.0, -2.0), 6.0, c)
	draw_circle(pos + Vector2(4.0, -2.0), 6.0, c)
	draw_colored_polygon(PackedVector2Array([pos + Vector2(-9.5, 1.5), pos + Vector2(9.5, 1.5), pos + Vector2(0.0, 12.0)]), c)
	if alive:
		draw_circle(pos + Vector2(-5.0, -4.0), 2.0, Color(1.0, 0.85, 0.85, 0.8))


func _draw_stage(cx: float, oy: float) -> void:
	# Đơn hàng nhiều bước
	var n := order.size()
	var gap := ORDER_GAP
	var card_w := minf(128.0, (size.x - 80.0) / float(maxi(n, 1)) - gap)
	var total := float(n) * (card_w + gap) - gap
	var x0 := cx - total * 0.5
	var next_ing := int(order[plate.size()]) if plate.size() < n else -1
	for i in n:
		var r := Rect2(x0 + float(i) * (card_w + gap), oy, card_w, ORDER_H)
		var rcx := r.position.x + card_w * 0.5
		var idx := int(order[i])
		var col: Color = ING_COL[idx]
		var done := i < plate.size()
		var current := i == plate.size()
		if order_gold:
			var gl := 0.5 + 0.5 * sin(pulse * 5.0)
			draw_rect(r.grow(5.0), Color(1.0, 0.8, 0.3, 0.1 + 0.12 * gl) if not done else Color(1.0, 0.8, 0.3, 0.06))
		draw_rect(r, Color(0.13, 0.1, 0.12) if not done else Color(0.09, 0.09, 0.11))
		var border := Color(1.0, 0.82, 0.34, 0.9) if order_gold else Color(1, 1, 1, 0.14)
		if current:
			border = Color(1.0, 0.78, 0.4) if not order_gold else Color(1.0, 0.9, 0.45)
			draw_rect(r.grow(3.0), Color(border.r, border.g, border.b, 0.35 + 0.25 * sin(pulse * 6.0)), false, 3.0)
		draw_rect(r, border, false, 2.0)
		# số bước
		text_center(Vector2(r.position.x + 18.0, r.position.y + 18.0), str(i + 1), 13, Color(1, 1, 1, 0.45 if not done else 0.22))
		var alpha := 1.0 if not done else 0.32
		draw_circle(Vector2(rcx, r.position.y + 42.0), 23.0, Color(col.r, col.g, col.b, alpha))
		draw_circle(Vector2(rcx - 6.0, r.position.y + 34.0), 6.0, Color(1, 1, 1, 0.28 * alpha))
		draw_arc(Vector2(rcx, r.position.y + 42.0), 23.0, 0.0, TAU, 24, Color(1, 1, 1, 0.25 * alpha), 2.0)
		text_center(Vector2(rcx, r.end.y - 17.0), ING[idx], 14, Color(1, 1, 1, 0.75 if not done else 0.3))
		if done:
			draw_line(r.position + Vector2(14, 50), r.position + Vector2(card_w - 14, 50), Color(0.4, 0.95, 0.6, 0.55), 4.0)
			draw_line(Vector2(rcx - 11.0, r.position.y + 42.0), Vector2(rcx - 3.0, r.position.y + 50.0), Color(0.85, 1.0, 0.9, 0.95), 4.0)
			draw_line(Vector2(rcx - 3.0, r.position.y + 50.0), Vector2(rcx + 12.0, r.position.y + 34.0), Color(0.85, 1.0, 0.9, 0.95), 4.0)
	# tên món + nhãn đơn vàng
	var dish_txt := ("ĐƠN VÀNG · " + order_dish) if order_gold else order_dish
	var dish_col := Color(1.0, 0.86, 0.4) if order_gold else Color(1, 1, 1, 0.55)
	text_center(Vector2(cx, oy + ORDER_H + 22.0), dish_txt, 16, dish_col)
	# đĩa
	var plate_w := maxf(230.0, float(n) * 76.0)
	var py := oy + ORDER_H + 38.0
	var pr := Rect2(cx - plate_w * 0.5, py, plate_w, 72.0)
	draw_rect(pr.grow(3.0), Color(1, 1, 1, 0.04))
	draw_rect(pr, Color(1, 1, 1, 0.07))
	draw_rect(pr, Color(1, 1, 1, 0.2), false, 2.0)
	# hơi bốc lên từ đĩa
	var steam_n := 5 if not plate.is_empty() else 3
	for j in steam_n:
		var t := fposmod(pulse * 0.42 + float(j) * 0.19, 1.0)
		var sx := cx + float(j - 2) * 22.0 + sin((pulse * 1.8) + float(j) * 1.3) * 11.0
		var sy := py - 4.0 - t * 44.0
		var sa := (1.0 - t) * (0.17 if not plate.is_empty() else 0.07)
		draw_circle(Vector2(sx, sy), 7.0 + t * 15.0, Color(1.0, 0.95, 0.88, sa))
	for i in plate.size():
		var pcol: Color = ING_COL[int(plate[i])]
		var pc := Vector2(pr.position.x + 42.0 + float(i) * 66.0, pr.get_center().y)
		draw_circle(pc, 21.0, pcol)
		draw_circle(pc + Vector2(-6.0, -6.0), 5.0, Color(1, 1, 1, 0.3))
		draw_arc(pc, 21.0, 0.0, TAU, 24, Color(1, 1, 1, 0.3), 2.0)
	if plate.is_empty():
		text_center(pr.get_center(), "ĐĨA TRỐNG · Chọn nguyên liệu theo thứ tự", 14, Color(1, 1, 1, 0.3))
	# thanh kiên nhẫn
	var bw := minf(460.0, size.x - 120.0)
	var bx := cx - bw * 0.5
	var by := pr.end.y + 24.0
	var frac := clampf(patience / maxf(max_patience, 0.01), 0.0, 1.0)
	draw_rect(Rect2(bx - 2.0, by - 2.0, bw + 4.0, 16.0), Color(0, 0, 0, 0.45))
	var pcol2 := Color(0.95, 0.36, 0.34).lerp(Color(0.98, 0.78, 0.32), clampf(frac * 2.0, 0.0, 1.0)).lerp(Color(0.4, 0.9, 0.58), clampf(frac * 2.0 - 1.0, 0.0, 1.0))
	if frac < 0.3:
		pcol2.a = 0.65 + 0.35 * sin(pulse * 12.0)
	draw_rect(Rect2(bx, by, bw * frac, 12.0), pcol2)
	draw_rect(Rect2(bx, by, bw * frac, 5.0), Color(1, 1, 1, 0.22))
	for k in range(1, 4):
		var tx := bx + bw * float(k) * 0.25
		draw_line(Vector2(tx, by), Vector2(tx, by + 12.0), Color(0, 0, 0, 0.28), 2.0)
	var wait_txt := "KHÁCH CHỜ · %.1fs" % maxf(patience, 0.0)
	text_center(Vector2(cx, by + 30.0), wait_txt, 13, UiKit.C_MUTED.lerp(pcol2, 0.45))
	# gợi ý nguyên liệu kế tiếp trên nút
	_ensure_layout()
	for i in _btn_rects.size():
		var r2 := _btn_rects[i]
		var col2: Color = ING_COL[i]
		var hp := press_t[i] / 0.2
		var rr := r2.grow(hp * 4.0)
		draw_rect(rr.grow(4.0), Color(0, 0, 0, 0.35))
		draw_rect(rr, Color(col2.r * 0.26 + hp * 0.12, col2.g * 0.26 + hp * 0.1, col2.b * 0.26 + hp * 0.08, 0.96))
		draw_rect(Rect2(rr.position.x, rr.position.y, rr.size.x, 6.0), Color(col2.r, col2.g, col2.b, 0.55 + hp * 0.4))
		draw_rect(rr, Color(col2.r, col2.g, col2.b, 0.8), false, 2.0)
		if i == next_ing:
			var hpulse := 0.55 + 0.45 * sin(pulse * 6.0)
			draw_rect(rr.grow(3.0), Color(col2.r, col2.g, col2.b, 0.35 + 0.45 * hpulse), false, 3.0)
		text_center(Vector2(rr.position.x + 22.0, rr.position.y + 22.0), str(i + 1), 14, Color(1, 1, 1, 0.55))
		var ic := Vector2(rr.get_center().x, rr.position.y + 36.0)
		draw_circle(ic, 21.0, col2)
		draw_circle(ic + Vector2(-6.0, -6.0), 5.0, Color(1, 1, 1, 0.3))
		draw_arc(ic, 21.0, 0.0, TAU, 24, Color(1, 1, 1, 0.3), 2.0)
		text_center(Vector2(rr.get_center().x, rr.end.y - 20.0), ING[i], 15, Color(1, 1, 1, 0.92))


func _game_draw() -> void:
	var w := size.x
	var h := size.y
	var cx := w * 0.5
	# Phòng bếp ấm: gradient tường + sàn kẻ caro + ánh đèn
	var wall_top := Color(0.13, 0.075, 0.06)
	var wall_bot := Color(0.26, 0.14, 0.09)
	for i in 10:
		var k := float(i) / 9.0
		draw_rect(Rect2(0.0, h * 0.08 + h * 0.6 * float(i) / 10.0, w, h * 0.06 + 1.0), wall_top.lerp(wall_bot, k))
	var counter_y := h - 210.0
	# đèn thả trần lắc nhẹ
	for j in 3:
		var lx := w * (0.22 + float(j) * 0.28)
		var sway := sin(pulse * 1.4 + float(j) * 1.7) * 8.0
		draw_line(Vector2(lx, 0.0), Vector2(lx + sway, 46.0), Color(0.12, 0.08, 0.06), 3.0)
		draw_circle(Vector2(lx + sway, 54.0), 34.0, Color(1.0, 0.72, 0.36, 0.07))
		draw_circle(Vector2(lx + sway, 54.0), 16.0, Color(1.0, 0.78, 0.42, 0.22))
		draw_circle(Vector2(lx + sway, 52.0), 7.0, Color(1.0, 0.9, 0.65, 0.55))
	# quầy gỗ + sàn caro
	draw_rect(Rect2(0.0, counter_y, w, 210.0), Color(0.14, 0.09, 0.07))
	draw_rect(Rect2(0.0, counter_y, w, 8.0), Color(0.42, 0.27, 0.16))
	draw_rect(Rect2(0.0, counter_y + 8.0, w, 3.0), Color(0.72, 0.48, 0.26, 0.6))
	var tile := 64.0
	var rows := 3
	for ry in rows:
		for tx_i in int(w / tile) + 2:
			var tx := float(tx_i) * tile - (tile * 0.5 if ry % 2 == 1 else 0.0)
			var ty := counter_y + 11.0 + float(ry) * tile
			if ty > h:
				continue
			var dark := (tx_i + ry) % 2 == 0
			draw_rect(Rect2(tx, ty, tile - 2.0, tile - 2.0), Color(1, 1, 1, 0.035 if dark else 0.012))
	# vị trí sân khấu
	var oy := clampf(h * 0.21, 132.0, 160.0)
	if oy + 280.0 > counter_y:
		oy = maxf(126.0, counter_y - 280.0)
	# HUD trong canvas: thời gian, mạng, điểm
	var sec := int(ceil(maxf(time_left, 0.0)))
	text_at(Vector2(44.0, 94.0), "CÒN %ds" % sec, 19, UiKit.C_TEXT)
	draw_rect(Rect2(44.0, 102.0, 200.0, 9.0), Color(0, 0, 0, 0.45))
	var tfrac := clampf(time_left / 100.0, 0.0, 1.0)
	var tcol := Color(0.98, 0.62, 0.4) if tfrac > 0.2 else Color(0.95, 0.35, 0.35)
	draw_rect(Rect2(44.0, 102.0, 200.0 * tfrac, 9.0), tcol)
	for i in 3:
		_draw_heart(Vector2(272.0 + float(i) * 26.0, 84.0), i < lives)
	var hud_r := "CẤP %d · ĐIỂM %s · CHUỖI %d" % [level, UiKit.format_number(score), streak]
	draw_string(UiKit.font("bold"), Vector2(w - 344.0, 94.0), hud_r, HORIZONTAL_ALIGNMENT_RIGHT, 300.0, 19, accent.lightened(0.32))
	if order_gold:
		var gtxt := "ĐƠN VÀNG x2.5"
		draw_string(UiKit.font("semi"), Vector2(w - 344.0, 114.0), gtxt, HORIZONTAL_ALIGNMENT_RIGHT, 300.0, 14, Color(1.0, 0.84, 0.4, 0.75 + 0.25 * sin(pulse * 6.0)))
	# sân khấu chính
	_draw_stage(cx, oy)
	# thông báo nổi
	if flash_t > 0.0:
		var fa := clampf(flash_t * 1.6, 0.0, 1.0)
		var fy := maxf(oy - 28.0, 122.0)
		text_center(Vector2(cx, fy + 2.0), flash, 26, Color(0, 0, 0, 0.55 * fa))
		text_center(Vector2(cx, fy), flash, 26, Color(flash_col.r, flash_col.g, flash_col.b, fa))
