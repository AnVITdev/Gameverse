extends ArcadeGame
## TẮT ĐÈN đời mới: bảng bitmask, PAR tối ưu, gợi ý, cầu chì, sao, thử thách ngày.

const TOP := 118.0
const BOTTOM_UI := 126.0
const TOOL_H := 42.0
const TOOL_GAP := 10.0
const DAILY_BOARDS := 3
const DAILY_N := 6
const LIT_COLOR := Color(1.0, 0.80, 0.38)
const OFF_COLOR := Color(0.09, 0.11, 0.185)
const GOOD_COLOR := Color(0.42, 0.92, 1.0)
const BAD_COLOR := Color(1.0, 0.38, 0.42)
const GOLD_COLOR := Color(1.0, 0.86, 0.48)

var n := 5
var lit_mask := 0
var start_mask := 0
var optimal_mask := 0
var puzzle_par := 0
var par_left := 0
var max_flips := 9
var hints_left := 2
var used_hint := false
var cursor := Vector2i(2, 2)
var level := 1
var flips := 0
var pulse := 0.0
var lit_count := 0
var daily_mode := false
var daily_index := 0
var daily_best := 0
var stars_total := 0
var toast_text := ""
var toast_t := 0.0
var toast_col := GOLD_COLOR
var hint_cell := -1
var bad_flash := 0.0

var _last_difficulty := 1
var _perfect_announced := false
var _daily_key := ""
var _day_text := ""
var _waves: Array = []
var _flash: PackedFloat32Array = PackedFloat32Array()
var _toggle_cache: Dictionary = {}
var _toggle_masks: Array = []

# Cache bố cục: chỉ dựng lại khi đổi kích thước cửa sổ hoặc đổi lưới.
var _layout_size := Vector2(-1.0, -1.0)
var _layout_n := -1
var _board_rect := Rect2()
var _cell_size := 0.0
var _side_panels := true
var _cell_rects: Array = []
var _btn_hint := Rect2()
var _btn_daily := Rect2()

# Cache stylebox: không tạo StyleBox mỗi khung hình.
var _styles_ready := false
var _sb_board: StyleBoxFlat
var _sb_board_warn: StyleBoxFlat
var _sb_cell_off: StyleBoxFlat
var _sb_cell_on: StyleBoxFlat
var _sb_cursor: StyleBoxFlat
var _sb_btn: StyleBoxFlat
var _sb_btn_on: StyleBoxFlat
var _sb_btn_off: StyleBoxFlat
var _sb_toast: StyleBoxFlat
var _sb_bar_bg: StyleBoxFlat


func _init() -> void:
	game_id = "lightsout"
	game_title = "TẮT ĐÈN"
	accent = Color(1.0, 0.78, 0.34)
	hint = "Bấm ô để đổi ô đó và bốn ô kề · Tắt hết đèn để qua màn"


func _ensure_styles() -> void:
	if _styles_ready:
		return
	_styles_ready = true
	_sb_board = UiKit.style(Color(0.045, 0.058, 0.115, 0.94), 24, Color(accent.r, accent.g, accent.b, 0.32), 2, 0, 14)
	_sb_board_warn = UiKit.style(Color(0, 0, 0, 0), 24, Color(1.0, 0.38, 0.42, 0.85), 3)
	_sb_cell_off = UiKit.style(OFF_COLOR, 12, Color(1.0, 1.0, 1.0, 0.06), 1)
	_sb_cell_on = UiKit.style(LIT_COLOR, 12, Color(1.0, 0.95, 0.72, 0.95), 2)
	_sb_cursor = UiKit.style(Color(0, 0, 0, 0), 12, Color(1.0, 1.0, 1.0, 0.88), 2)
	_sb_btn = UiKit.style(Color(0.11, 0.14, 0.24, 0.95), 12, Color(1.0, 1.0, 1.0, 0.14), 1)
	_sb_btn_on = UiKit.style(Color(0.10, 0.20, 0.29, 0.95), 12, Color(0.42, 0.92, 1.0, 0.85), 2)
	_sb_btn_off = UiKit.style(Color(0.085, 0.10, 0.17, 0.75), 12, Color(1.0, 1.0, 1.0, 0.06), 1)
	_sb_toast = UiKit.style(Color(0.045, 0.055, 0.10, 0.92), 999, Color(1.0, 1.0, 1.0, 0.14), 1)
	_sb_bar_bg = UiKit.style(Color(1.0, 1.0, 1.0, 0.10), 4, Color(1.0, 1.0, 1.0, 0.05), 1)


func _game_reset() -> void:
	_ensure_styles()
	level = 1
	daily_index = 0
	stars_total = 0
	pulse = 0.0
	bad_flash = 0.0
	toast_t = 0.0
	toast_text = ""
	hint_cell = -1
	_waves.clear()
	_daily_key = game_id + "_daily"
	daily_best = int(App.get_record(_daily_key))
	_day_text = _today_label()
	if daily_mode:
		daily_seed_init()
	_new_puzzle()
	_refresh_hint()
	show_tutorial("Bấm ô để đổi ô đó và bốn ô kề — tắt hết đèn để qua bảng.\nMỗi bảng có chuẩn PAR: giải đúng PAR, không gợi ý để lấy 3 sao.\nQuá số lượt cho phép sẽ đứt 1 trong 3 cầu chì.\nH = gợi ý nước tối ưu · D = thử thách ngày · 1/2/3 = đổi độ khó.")


func _today_label() -> String:
	var d := Time.get_date_dict_from_system()
	return "%02d/%02d" % [int(d.get("day", 1)), int(d.get("month", 1))]


func _new_puzzle() -> void:
	var lo := 3
	var hi := 4
	if daily_mode:
		n = DAILY_N
		lo = 6 + daily_index * 2
		hi = lo
	elif level <= 2:
		n = 5
		lo = 2 + level
		hi = lo + 1
	elif level <= 4:
		n = 6
		lo = 2 + level
		hi = lo + 2
	else:
		n = 7
		lo = mini(2 + level, 13)
		hi = mini(lo + 1, 14)
	_generate_puzzle(lo, hi)
	_prepare_board()


func _prepare_board() -> void:
	_last_difficulty = difficulty
	max_flips = puzzle_par + _allowance(difficulty)
	hints_left = _hint_cap(difficulty)
	used_hint = false
	flips = 0
	hint_cell = -1
	bad_flash = 0.0
	lit_mask = start_mask
	par_left = _bit_count(optimal_mask)
	lit_count = _bit_count(lit_mask)
	cursor = Vector2i(n / 2, n / 2)
	_flash.resize(n * n)
	for i in _flash.size():
		_flash[i] = 0.0
	_layout_n = -1


func _allowance(d: int) -> int:
	match d:
		0:
			return 6
		2:
			return 2
		_:
			return 4


func _hint_cap(d: int) -> int:
	match d:
		0:
			return 3
		2:
			return 1
		_:
			return 2


func _masks_for(grid_n: int) -> Array:
	if _toggle_cache.has(grid_n):
		return _toggle_cache[grid_n]
	var arr: Array = []
	arr.resize(grid_n * grid_n)
	var dirs: Array[Vector2i] = [Vector2i(0, 0), Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]
	for y in grid_n:
		for x in grid_n:
			var mask := 0
			for d in dirs:
				var dx: int = d.x
				var dy: int = d.y
				var nx: int = x + dx
				var ny: int = y + dy
				if nx >= 0 and ny >= 0 and nx < grid_n and ny < grid_n:
					mask |= 1 << (ny * grid_n + nx)
			arr[y * grid_n + x] = mask
	_toggle_cache[grid_n] = arr
	return arr


func _bit_count(v: int) -> int:
	var c := 0
	while v != 0:
		v &= v - 1
		c += 1
	return c


func _lowest_bit_index(mask: int) -> int:
	var i := 0
	while (mask & 1) == 0:
		mask >>= 1
		i += 1
	return i


# Giải tối ưu bằng duyệt 2^n mẫu hàng đầu rồi "đuổi đèn" xuống các hàng dưới.
func _solve(g: int, grid_n: int, tm: Array) -> int:
	var row_bits := (1 << grid_n) - 1
	var best := -1
	var best_count := 1000
	var first_limit := 1 << grid_n
	for first in first_limit:
		var m := g
		var sol := first
		for c in grid_n:
			if (first & (1 << c)) != 0:
				m ^= int(tm[c])
		for r in grid_n - 1:
			var lit_row := (m >> (r * grid_n)) & row_bits
			if lit_row == 0:
				continue
			sol |= lit_row << ((r + 1) * grid_n)
			for c in grid_n:
				if (lit_row & (1 << c)) != 0:
					m ^= int(tm[(r + 1) * grid_n + c])
		if ((m >> ((grid_n - 1) * grid_n)) & row_bits) == 0:
			var cnt := _bit_count(sol)
			if cnt < best_count:
				best_count = cnt
				best = sol
				if cnt <= 1:
					break
	return best


# Sinh bảng từ một tập nước bấm ngẫu nhiên rồi kiểm tra PAR tối ưu thật.
func _generate_puzzle(lo: int, hi: int) -> void:
	_toggle_masks = _masks_for(n)
	var k := _rng.randi_range(lo, hi)
	var attempts := 0
	while attempts < 100:
		attempts += 1
		var sol := 0
		var made := 0
		while made < k:
			var bit := 1 << _rng.randi_range(0, n * n - 1)
			if (sol & bit) == 0:
				sol |= bit
				made += 1
		var board := 0
		for i in n * n:
			if ((sol >> i) & 1) != 0:
				board ^= int(_toggle_masks[i])
		if board == 0:
			continue
		var opt := _solve(board, n, _toggle_masks)
		var par := _bit_count(opt)
		if par >= lo and par <= hi:
			start_mask = board
			optimal_mask = opt
			puzzle_par = par
			par_left = par
			return
	var idx := _rng.randi_range(0, n * n - 1)
	start_mask = int(_toggle_masks[idx])
	optimal_mask = _solve(start_mask, n, _toggle_masks)
	par_left = _bit_count(optimal_mask)
	puzzle_par = par_left


func _stars_now() -> int:
	if flips <= puzzle_par and not used_hint:
		return 3
	if flips <= puzzle_par + 2:
		return 2
	return 1


func _cell_center(idx: int) -> Vector2:
	_ensure_layout()
	if idx < 0 or idx >= _cell_rects.size():
		return _board_rect.get_center()
	var r: Rect2 = _cell_rects[idx]
	return r.get_center()


func _add_wave(p: Vector2, col: Color, dur: float) -> void:
	_waves.append({"p": p, "t": dur, "dur": dur, "col": col})


func _press(x: int, y: int) -> void:
	if state != "play" or x < 0 or y < 0 or x >= n or y >= n:
		return
	var idx := y * n + x
	var prev_par := par_left
	lit_mask ^= int(_toggle_masks[idx])
	flips += 1
	hint_cell = -1
	cursor = Vector2i(x, y)
	var fm := int(_toggle_masks[idx])
	for i in n * n:
		if ((fm >> i) & 1) != 0:
			_flash[i] = 1.0
	var opt := _solve(lit_mask, n, _toggle_masks)
	var np := _bit_count(opt)
	optimal_mask = opt
	par_left = np
	lit_count = _bit_count(lit_mask)
	var center := _cell_center(idx)
	_add_wave(center, accent, 0.36)
	if np == 0:
		_on_solved(center)
		return
	if np < prev_par:
		add_combo(1)
		Audio.sfx("place", -5.0, 0.95 + minf(float(combo), 10.0) * 0.05)
		spawn_particle(center, accent, 2)
	else:
		break_combo()
		if np > prev_par:
			Audio.sfx("hit", -5.0, 0.8)
			shake(2.5, 0.1)
			bad_flash = 0.35
			spawn_particle(center, BAD_COLOR, 4)
			_add_wave(center, BAD_COLOR, 0.3)
		else:
			Audio.sfx("click", -6.0, 0.85)
	if flips >= max_flips:
		_overload()
		return
	_refresh_hint()


func _use_hint() -> void:
	if state != "play":
		return
	if hints_left <= 0 or optimal_mask == 0:
		if state == "play" and hints_left <= 0:
			Audio.sfx("click", -6.0, 0.7)
			toast_text = "HẾT GỢI Ý CHO BẢNG NÀY"
			toast_col = BAD_COLOR
			toast_t = 1.4
		return
	hints_left -= 1
	used_hint = true
	var idx := _lowest_bit_index(optimal_mask)
	hint_cell = idx
	Audio.sfx("pickup", -3.0, 1.25)
	var c := _cell_center(idx)
	_add_wave(c, GOOD_COLOR, 0.45)
	spawn_particle(c, GOOD_COLOR, 6)
	toast_text = "GỢI Ý: BẤM Ô SÁNG VIỀN XANH"
	toast_col = GOOD_COLOR
	toast_t = 1.5
	_refresh_hint()


func _on_solved(center: Vector2) -> void:
	var st := _stars_now()
	var spare := maxi(0, max_flips - flips)
	var bonus := int(round(float(60 + st * 70 + puzzle_par * 8 + spare * 5) * difficulty_scale()))
	add_score(bonus)
	stars_total += st
	Audio.sfx("levelup" if st >= 3 else "win", -2.0)
	shake(3.5, 0.14)
	spawn_particle(center, GOLD_COLOR, 16)
	spawn_particle(center, GOOD_COLOR, 10)
	_add_wave(center, GOOD_COLOR, 0.5)
	if daily_mode:
		if daily_index + 1 >= DAILY_BOARDS:
			_finish_daily(bonus)
			return
		var done_board := daily_index + 1
		daily_index += 1
		toast_text = "BẢNG %d/%d XONG · %d SAO · +%s ĐIỂM" % [done_board, DAILY_BOARDS, st, UiKit.format_number(bonus)]
		toast_col = GOLD_COLOR
		toast_t = 2.0
		_new_puzzle()
		_refresh_hint()
		_maybe_celebrate(st)
	else:
		var done_level := level
		level += 1
		toast_text = "MÀN %d XONG · %d SAO · +%s ĐIỂM" % [done_level, st, UiKit.format_number(bonus)]
		toast_col = GOLD_COLOR
		toast_t = 2.0
		_new_puzzle()
		_refresh_hint()
		_maybe_celebrate(st)


func _maybe_celebrate(st: int) -> void:
	if st == 3 and not _perfect_announced:
		_perfect_announced = true
		new_achievement("perfect", "Màn đầu tiên đạt 3 sao — giải đúng PAR, không cần gợi ý!")


func _finish_daily(bonus: int) -> void:
	if score > daily_best:
		daily_best = score
		App.set_record(_daily_key, float(score), false)
	record_stat(true)
	hint = "Ngày %s hoàn thành · %d/%d sao · Thưởng cuối %s" % [_day_text, stars_total, DAILY_BOARDS * 3, UiKit.format_number(bonus)]
	toast_t = 0.0
	finish("Hoàn thành %d bảng 6×6 · Kỷ lục ngày %s" % [DAILY_BOARDS, UiKit.format_number(daily_best)])
	_ov_title.text = "HOÀN THÀNH NGÀY"
	_ov_primary.text = "CHƠI LẠI NGÀY"
	Audio.sfx("win", -2.0, 1.0)


func _overload() -> void:
	hint_cell = -1
	break_combo()
	bad_flash = 0.5
	shake(8.0, 0.3)
	Audio.sfx("explode", -3.0, 0.8)
	var center := _board_rect.get_center()
	_add_wave(center, BAD_COLOR, 0.5)
	spawn_particle(center, BAD_COLOR, 14)
	if lives <= 1:
		if daily_mode:
			hint = "Ngày %s · Đứt cầu chì ở bảng %d/%d · Điểm %s" % [_day_text, daily_index + 1, DAILY_BOARDS, UiKit.format_number(score)]
		else:
			hint = "Đứt cầu chì ở màn %d · Điểm %s" % [level, UiKit.format_number(score)]
		lose_life()
		record_stat(false)
		_ov_title.text = "ĐỨT CẦU CHÌ"
		return
	lose_life()
	lit_mask = start_mask
	optimal_mask = _solve(lit_mask, n, _toggle_masks)
	par_left = _bit_count(optimal_mask)
	lit_count = _bit_count(lit_mask)
	flips = 0
	for i in _flash.size():
		_flash[i] = 0.0
	toast_text = "QUÁ TẢI! MẤT 1 CẦU CHÌ · CÒN %d" % lives
	toast_col = BAD_COLOR
	toast_t = 2.0
	_refresh_hint()


func _apply_difficulty_change() -> void:
	var old_allow := _allowance(_last_difficulty)
	var old_hints := _hint_cap(_last_difficulty)
	_last_difficulty = difficulty
	max_flips = puzzle_par + _allowance(difficulty)
	if flips >= max_flips:
		max_flips = flips + 1
	hints_left = clampi(hints_left + _hint_cap(difficulty) - old_hints, 0, _hint_cap(difficulty))
	var names: Array[String] = ["DỄ", "THƯỜNG", "KHÓ"]
	toast_text = "ĐỘ KHÓ %s · TỐI ĐA %d LƯỢT · %d GỢI Ý" % [names[difficulty], max_flips, hints_left]
	toast_col = accent
	toast_t = 1.6
	Audio.sfx("hover", -4.0, 1.0)
	_refresh_hint()


func _game_tick(delta: float) -> void:
	pulse += delta
	if toast_t > 0.0:
		toast_t = maxf(0.0, toast_t - delta)
	if bad_flash > 0.0:
		bad_flash = maxf(0.0, bad_flash - delta)
	for i in _flash.size():
		if _flash[i] > 0.0:
			_flash[i] = maxf(0.0, _flash[i] - delta * 4.5)
	var wi := _waves.size() - 1
	while wi >= 0:
		var w: Dictionary = _waves[wi]
		w["t"] = float(w["t"]) - delta
		if float(w["t"]) <= 0.0:
			_waves.remove_at(wi)
		wi -= 1
	if _last_difficulty != difficulty:
		_apply_difficulty_change()


func _refresh_hint() -> void:
	if state != "play":
		return
	if daily_mode:
		var best_txt := UiKit.format_number(daily_best) if daily_best > 0 else "--"
		hint = "Ngày %s · Bảng %d/%d · 6×6 · PAR %d · Lượt %d/%d · Kỷ lục ngày %s" % [_day_text, daily_index + 1, DAILY_BOARDS, puzzle_par, flips, max_flips, best_txt]
	else:
		hint = "Màn %d · %d×%d · PAR %d · Lượt %d/%d · %d sao · Gợi ý %d" % [level, n, n, puzzle_par, flips, max_flips, _stars_now(), hints_left]


func _toggle_daily() -> void:
	if state != "play":
		return
	daily_mode = not daily_mode
	if not daily_mode:
		_rng.randomize()
	start_round()
	toast_text = ("THỬ THÁCH NGÀY %s · %d BẢNG 6×6" % [_day_text, DAILY_BOARDS]) if daily_mode else "CHẾ ĐỘ MÀN CHƠI · BẮT ĐẦU TỪ MÀN 1"
	toast_col = GOOD_COLOR if daily_mode else accent
	toast_t = 2.2
	Audio.sfx("click", -2.0, 1.05)


func _ensure_layout() -> void:
	if _layout_size == size and _layout_n == n and _cell_rects.size() == n * n:
		return
	_layout_size = size
	_layout_n = n
	var avail_h := maxf(size.y - TOP - BOTTOM_UI - TOOL_GAP - TOOL_H, 110.0)
	var avail_w := size.x - 420.0
	_side_panels = avail_w >= 200.0 and avail_h >= 236.0
	var side := minf(avail_h, avail_w if _side_panels else size.x - 24.0)
	side = maxf(side, 120.0)
	side = floorf(side / float(n)) * float(n)
	_cell_size = side / float(n)
	var gap := clampf(_cell_size * 0.075, 3.0, 6.0)
	_board_rect = Rect2((size.x - side) * 0.5, TOP + maxf((avail_h - side) * 0.5, 0.0), side, side)
	_cell_rects.clear()
	_cell_rects.resize(n * n)
	var cs := _cell_size - gap * 2.0
	for y in n:
		for x in n:
			_cell_rects[y * n + x] = Rect2(_board_rect.position.x + x * _cell_size + gap, _board_rect.position.y + y * _cell_size + gap, cs, cs)
	var tool_y := _board_rect.end.y + TOOL_GAP
	var total_w := 304.0
	var sc := clampf((size.x - 20.0) / total_w, 0.35, 1.0)
	var w1 := 164.0 * sc
	var w2 := 130.0 * sc
	var t_gap := 10.0 * sc
	var x0 := (size.x - (w1 + w2 + t_gap)) * 0.5
	_btn_hint = Rect2(x0, tool_y, w1, TOOL_H)
	_btn_daily = Rect2(x0 + w1 + t_gap, tool_y, w2, TOOL_H)


func _cell_at(p: Vector2) -> Vector2i:
	_ensure_layout()
	if not _board_rect.has_point(p):
		return Vector2i(-1, -1)
	var x := int((p.x - _board_rect.position.x) / _cell_size)
	var y := int((p.y - _board_rect.position.y) / _cell_size)
	if x < 0 or y < 0 or x >= n or y >= n:
		return Vector2i(-1, -1)
	return Vector2i(x, y)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed or state != "play":
		return
	_ensure_layout()
	if _btn_hint.has_point(pos):
		_use_hint()
		return
	if _btn_daily.has_point(pos):
		_toggle_daily()
		return
	var c := _cell_at(pos)
	if c.x >= 0:
		_press(c.x, c.y)


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_LEFT:
		cursor.x = maxi(0, cursor.x - 1)
	elif key == KEY_RIGHT:
		cursor.x = mini(n - 1, cursor.x + 1)
	elif key == KEY_UP:
		cursor.y = maxi(0, cursor.y - 1)
	elif key == KEY_DOWN:
		cursor.y = mini(n - 1, cursor.y + 1)
	elif key == KEY_ENTER or key == KEY_KP_ENTER or key == KEY_SPACE:
		_press(cursor.x, cursor.y)
	elif key == KEY_H:
		_use_hint()
	elif key == KEY_D:
		_toggle_daily()
	elif key == KEY_1:
		set_difficulty(0)
	elif key == KEY_2:
		set_difficulty(1)
	elif key == KEY_3:
		set_difficulty(2)


# ---------------------------------------------------------------- vẽ

func _draw_star(center: Vector2, radius: float, color: Color) -> void:
	var pts := PackedVector2Array()
	pts.resize(10)
	for i in 10:
		var rad := radius if (i % 2) == 0 else radius * 0.45
		var ang := -PI * 0.5 + float(i) * PI / 5.0
		pts[i] = center + Vector2(cos(ang), sin(ang)) * rad
	draw_colored_polygon(pts, color)


func _draw_bar(rect: Rect2, frac: float) -> void:
	draw_style_box(_sb_bar_bg, rect)
	var f := clampf(frac, 0.0, 1.0)
	if f <= 0.0:
		return
	var col := Color(0.42, 0.9, 0.56)
	if f >= 0.85:
		col = BAD_COLOR
	elif f >= 0.6:
		col = accent
	var fill_rect := Rect2(rect.position.x + 1.0, rect.position.y + 1.0, maxf(0.0, (rect.size.x - 2.0) * f), rect.size.y - 2.0)
	draw_rect(fill_rect, col)


func _draw_toast(cx: float, cy: float) -> void:
	var txt_w := UiKit.font("bold").get_string_size(toast_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x
	var w := minf(txt_w + 36.0, size.x - 24.0)
	draw_style_box(_sb_toast, Rect2(cx - w * 0.5, cy - 15.0, w, 30.0))
	var a := clampf(toast_t / 0.25, 0.0, 1.0)
	text_center(Vector2(cx, cy), toast_text, 14, Color(toast_col.r, toast_col.g, toast_col.b, a), "bold")


func _draw_side_left(b: Rect2) -> void:
	var x := b.position.x - 178.0
	var y := b.position.y + 4.0
	text_at(Vector2(x, y + 14.0), "ĐÈN CÒN", 13, UiKit.C_MUTED)
	text_at(Vector2(x, y + 52.0), str(lit_count), 40, accent.lightened(0.2))
	draw_rect(Rect2(x, y + 64.0, 130.0, 1.0), Color(1.0, 1.0, 1.0, 0.08))
	if daily_mode:
		text_at(Vector2(x, y + 92.0), "BẢNG", 13, UiKit.C_MUTED)
		text_at(Vector2(x, y + 124.0), "%d/%d" % [daily_index + 1, DAILY_BOARDS], 28, UiKit.C_TEXT)
	else:
		text_at(Vector2(x, y + 92.0), "MÀN", 13, UiKit.C_MUTED)
		text_at(Vector2(x, y + 124.0), str(level), 28, UiKit.C_TEXT)
	text_at(Vector2(x, y + 160.0), "LƯỚI %d×%d" % [n, n], 13, GOOD_COLOR)


func _draw_side_right(b: Rect2) -> void:
	var x := b.end.x + 34.0
	var y := b.position.y + 4.0
	var st := _stars_now()
	text_at(Vector2(x, y + 14.0), "CHUẨN PAR", 13, UiKit.C_MUTED)
	text_at(Vector2(x, y + 48.0), str(puzzle_par), 36, GOLD_COLOR)
	text_at(Vector2(x, y + 74.0), "SAO", 13, UiKit.C_MUTED)
	for i in 3:
		var col := GOLD_COLOR if i < st else Color(1.0, 1.0, 1.0, 0.14)
		_draw_star(Vector2(x + 12.0 + i * 26.0, y + 94.0), 10.0, col)
	text_at(Vector2(x, y + 124.0), "LƯỢT", 13, UiKit.C_MUTED)
	text_at(Vector2(x, y + 150.0), "%d / %d" % [flips, max_flips], 20, UiKit.C_TEXT)
	_draw_bar(Rect2(x, y + 160.0, 128.0, 8.0), float(flips) / float(maxi(max_flips, 1)))
	text_at(Vector2(x, y + 190.0), "GỢI Ý", 13, UiKit.C_MUTED)
	var hcol := GOOD_COLOR if hints_left > 0 else Color(0.55, 0.6, 0.72, 0.7)
	text_at(Vector2(x, y + 212.0), "CÒN %d [H]" % hints_left, 15, hcol)


func _draw_compact(b: Rect2) -> void:
	var st := _stars_now()
	var cx := b.position.x + b.size.x * 0.5
	var s := ""
	if daily_mode:
		s = "NGÀY %s · BẢNG %d/%d · PAR %d · LƯỢT %d/%d · %d SAO" % [_day_text, daily_index + 1, DAILY_BOARDS, puzzle_par, flips, max_flips, st]
	else:
		s = "MÀN %d · %d×%d · PAR %d · LƯỢT %d/%d · %d SAO" % [level, n, n, puzzle_par, flips, max_flips, st]
	text_center(Vector2(cx, b.position.y - 43.0), s, 13, UiKit.C_MUTED, "semi")
	_draw_bar(Rect2(cx - 80.0, b.position.y - 28.0, 160.0, 6.0), float(flips) / float(maxi(max_flips, 1)))


func _draw_toolbar() -> void:
	var hint_ok := hints_left > 0
	draw_style_box(_sb_btn if hint_ok else _sb_btn_off, _btn_hint)
	var hcol := GOOD_COLOR if hint_ok else Color(0.55, 0.6, 0.72, 0.55)
	text_center(_btn_hint.get_center(), "GỢI Ý · %d [H]" % hints_left, 14, hcol, "bold")
	draw_style_box(_sb_btn_on if daily_mode else _sb_btn, _btn_daily)
	var dcol := GOOD_COLOR if daily_mode else UiKit.C_TEXT
	text_center(_btn_daily.get_center(), "MÀN [D]" if daily_mode else "NGÀY [D]", 14, dcol, "bold")


# __CHUNK5__
