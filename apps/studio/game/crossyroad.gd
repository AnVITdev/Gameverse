extends ArcadeGame
## QUA ĐƯỜNG đời mới: nhảy từng ô, tránh ô tô / xe tải / xe máy / tàu tốc hành, vượt sông bằng khúc gỗ.
## Đại bàng săn nếu đứng lâu, combo khi tiến liên tiếp, 3 mạng hồi sinh ở bãi cỏ an toàn, 4 nhân vật, độ khó đổi tốc độ + mật độ.

const CELL := 54.0
const COLS := 11
const GRASS := 0
const ROAD := 1
const EXPRESS := 2
const MOTO := 3
const WATER := 4
const WRAP := 8.6
const EAGLE_WARN := 3.0
const EAGLE_LIMIT := [10.0, 7.5, 5.5]
const DIFF_NAMES := ["DỄ", "THƯỜNG", "KHÓ"]

# bảng màu tĩnh (hằng, không tạo lại mỗi khung hình)
const C_ROAD := Color(0.15, 0.16, 0.21)
const C_ROAD_EDGE := Color(0.09, 0.1, 0.14)
const C_DASH := Color(1.0, 1.0, 1.0, 0.22)
const C_EXPRESS := Color(0.1, 0.1, 0.15)
const C_EXPRESS_LINE := Color(1.0, 0.82, 0.3, 0.55)
const C_EXPRESS_DASH := Color(1.0, 0.82, 0.3, 0.38)
const C_MOTO := Color(0.19, 0.16, 0.24)
const C_MOTO_EDGE := Color(0.11, 0.08, 0.16)
const C_MOTO_DASH := Color(0.92, 0.55, 0.95, 0.3)
const C_WATER := Color(0.09, 0.28, 0.5)
const C_WATER_LINE := Color(0.45, 0.75, 1.0, 0.16)
const C_WAVE := Color(0.55, 0.85, 1.0, 0.35)
const C_WATER_EDGE := Color(0.05, 0.16, 0.3, 0.8)
const C_GRASS_A := Color(0.16, 0.42, 0.27)
const C_GRASS_B := Color(0.14, 0.38, 0.24)
const C_GRASS_TOP := Color(0.45, 0.78, 0.5, 0.25)
const C_TUFT := Color(0.36, 0.68, 0.42, 0.55)
const C_TREE := Color(0.08, 0.3, 0.2)
const C_TREE_HI := Color(0.15, 0.48, 0.3)
const C_TREE_TOP := Color(0.24, 0.6, 0.38, 0.9)
const C_TRUNK := Color(0.36, 0.24, 0.15)
const C_LOG := Color(0.45, 0.29, 0.17)
const C_LOG_HI := Color(0.6, 0.42, 0.25)
const C_LOG_END := Color(0.62, 0.44, 0.26)
const C_LOG_RING := Color(0.32, 0.19, 0.1, 0.7)
const C_SHADOW := Color(0.0, 0.0, 0.0, 0.3)
const C_LAMP := Color(1.0, 0.95, 0.62, 0.35)
const C_LAMP_CORE := Color(1.0, 0.97, 0.78)
const C_EYE := Color(0.08, 0.09, 0.13)
const C_GOLD := Color(1.0, 0.84, 0.42)
const C_RED := Color(1.0, 0.42, 0.42)
const SKY_TOP := Color(0.06, 0.09, 0.22)
const SKY_MID := Color(0.13, 0.2, 0.38)
const SKY_BOT := Color(0.07, 0.17, 0.17)
const HILL_A := Color(0.07, 0.16, 0.28)
const HILL_B := Color(0.05, 0.12, 0.22)
const CLOUD_COL := Color(0.6, 0.72, 0.95, 0.1)
const CAR_COLORS := [Color(0.92, 0.34, 0.4), Color(0.95, 0.62, 0.25), Color(0.36, 0.62, 0.95), Color(0.62, 0.46, 0.92), Color(0.9, 0.88, 0.84), Color(0.32, 0.78, 0.62)]
const MOTO_COLORS := [Color(0.98, 0.55, 0.25), Color(0.45, 0.85, 0.98), Color(0.98, 0.85, 0.35), Color(0.9, 0.45, 0.85)]
const CHARS := [
	{"name": "GÀ", "body": Color(0.99, 0.88, 0.42), "belly": Color(1.0, 0.96, 0.78), "beak": Color(0.98, 0.55, 0.18), "comb": Color(0.92, 0.28, 0.3), "kind": 0},
	{"name": "VỊT", "body": Color(0.92, 0.95, 0.98), "belly": Color(1.0, 1.0, 1.0), "beak": Color(0.99, 0.65, 0.2), "comb": Color(0.36, 0.68, 0.98), "kind": 1},
	{"name": "ẾCH", "body": Color(0.45, 0.82, 0.4), "belly": Color(0.78, 0.94, 0.55), "beak": Color(0.95, 0.55, 0.5), "comb": Color(0.3, 0.62, 0.3), "kind": 2},
	{"name": "MÈO", "body": Color(0.96, 0.62, 0.3), "belly": Color(1.0, 0.86, 0.68), "beak": Color(0.98, 0.72, 0.72), "comb": Color(0.85, 0.45, 0.2), "kind": 3},
]
const CLOUDS := [Vector2(0.08, 0.12), Vector2(0.34, 0.22), Vector2(0.62, 0.08), Vector2(0.86, 0.3), Vector2(0.5, 0.36)]

var row := 0
var col := 0.0
var max_row := 0
var lanes := PackedByteArray()
var trees := {}
var vehicles: Array = []
var logs: Array = []
var generated := 0
var cam_row := 0.0
var visual := Vector2.ZERO
var pulse := 0.0
var hop_anim := 0.0
var face_dx := 0
var safe_row := 0
var safe_col := 0
var invuln := 0.0
var eagle_t := 7.5
var eagle_warned := false
var char_idx := 0
var popups: Array = []
var toast_text := ""
var toast_t := 0.0
var toast_color := Color.WHITE
var trail_t := 0.0
var _hint_key := ""
var _road_streak := 0
var _water_streak := 0
var _clean_row := 0
var _last_limit := 7.5
var _last_water := -10


func _init() -> void:
	game_id = "crossyroad"
	game_title = "QUA ĐƯỜNG"
	accent = Color(0.5, 0.88, 0.55)
	hint = "Mũi tên/WASD hoặc chạm 4 hướng để nhảy · Tránh xe, tàu tốc hành, xe máy và sông · Đứng lâu sẽ bị đại bàng bắt · Phím C đổi nhân vật"


func _game_reset() -> void:
	row = 0
	col = 5.0
	max_row = 0
	_last_water = -10
	lanes.clear()
	lanes.append(GRASS)
	trees.clear()
	vehicles.clear()
	logs.clear()
	generated = 0
	cam_row = 0.0
	visual = Vector2.ZERO
	hop_anim = 0.0
	face_dx = 0
	safe_row = 0
	safe_col = 5
	invuln = 0.0
	char_idx = char_idx % CHARS.size()
	popups.clear()
	toast_text = ""
	toast_t = 0.0
	toast_color = Color.WHITE
	trail_t = 0.0
	_road_streak = 0
	_water_streak = 0
	_hint_key = ""
	_clean_row = 0
	_last_limit = _eagle_limit()
	eagle_t = _last_limit
	eagle_warned = false
	_ensure_rows()
	hint = "Mũi tên/WASD hoặc chạm 4 hướng · Tránh xe, tàu tốc hành, xe máy và sông · Đứng lâu sẽ bị đại bàng bắt · Phím C đổi nhân vật"
	show_tutorial("Chạm hoặc dùng phím mũi tên/WASD để nhảy qua đường, sông và đường tàu.\n- Đại bàng sẽ bắt nếu bạn đứng lâu không tiến lên.\n- Tiến liên tiếp để cộng COMBO, mỗi 5 combo được thưởng điểm.\n- Bạn có 3 mạng; bị đâm hoặc rơi sẽ hồi sinh ở bãi cỏ an toàn gần nhất.\n- Phím C hoặc chạm huy hiệu góc phải để đổi nhân vật (Gà, Vịt, Ếch, Mèo).\nESC để tạm dừng.")


# ---------------------------------------------------------------- tạo hàng

func _eagle_limit() -> float:
	return EAGLE_LIMIT[difficulty]


func _pick_lane(r: int) -> int:
	if r <= 2:
		return GRASS
	var prev := int(lanes[r - 1])
	if prev == WATER:
		var run := 0
		var k := r - 1
		while k >= 0 and int(lanes[k]) == WATER:
			run += 1
			k -= 1
		if run >= 3 or _rng.randf() < 0.35:
			return GRASS
		return WATER
	if prev == GRASS and r > 2 and _rng.randf() < 0.30:
		return GRASS
	var roll := _rng.randf()
	var water_chance := 0.11 + 0.05 * float(difficulty)
	if r - _last_water < 3:
		water_chance = 0.0
	if roll < water_chance:
		return WATER
	roll = _rng.randf()
	if roll < 0.44:
		return ROAD
	if roll < 0.55:
		return EXPRESS
	if roll < 0.72:
		return MOTO
	return GRASS


func _ensure_rows() -> void:
	while lanes.size() <= row + 18:
		var r := lanes.size()
		var t := _pick_lane(r)
		if t == WATER:
			_last_water = r
		lanes.append(t)
		if t == GRASS:
			var cols: Array = []
			if r > 2:
				var count := 0
				if _rng.randf() < 0.55:
					count = 1 + (1 if _rng.randf() < 0.35 else 0)
				for _i in count:
					var c := _rng.randi_range(1, COLS - 2)
					if not cols.has(c) and c != 5:
						cols.append(c)
			trees[r] = cols
		elif t == WATER:
			_spawn_logs(r)
		else:
			_spawn_vehicles(r, t)


func _spawn_vehicles(r: int, t: int) -> void:
	var scale := difficulty_scale()
	var dir := 1 if _rng.randf() < 0.5 else -1
	if t == EXPRESS:
		var spd := _rng.randf_range(8.0, 11.0) * scale
		var st := _rng.randf_range(-6.0, float(COLS) + 2.0)
		vehicles.append({"row": r, "col": st, "len": 4.0, "dir": dir, "speed": spd, "kind": t, "color": CAR_COLORS[_rng.randi_range(0, CAR_COLORS.size() - 1)]})
		if _rng.randf() < 0.40:
			var st2 := st + float(dir) * 9.0
			vehicles.append({"row": r, "col": st2, "len": 4.0, "dir": dir, "speed": spd, "kind": t, "color": CAR_COLORS[_rng.randi_range(0, CAR_COLORS.size() - 1)]})
		return
	var count := 1
	if t == ROAD:
		count = 1 + (1 if _rng.randf() < 0.42 + 0.12 * float(difficulty) else 0)
	else:
		count = 2 + (1 if _rng.randf() < 0.25 + 0.1 * float(difficulty) else 0)
	var span := float(COLS) + 8.0
	for i in count:
		var l := 1.0
		if t == ROAD and _rng.randf() < 0.34:
			l = 2.0
		var spd2 := (_rng.randf_range(3.0, 5.2) if t == ROAD else _rng.randf_range(4.0, 6.4)) * scale
		var st3 := _rng.randf_range(-3.0, float(COLS)) + float(i) * (span / float(count))
		st3 = fposmod(st3, span) - l - 2.0
		var col: Color = CAR_COLORS[_rng.randi_range(0, CAR_COLORS.size() - 1)] if t == ROAD else MOTO_COLORS[_rng.randi_range(0, MOTO_COLORS.size() - 1)]
		vehicles.append({"row": r, "col": st3, "len": l + 0.02, "dir": dir, "speed": spd2, "kind": t, "color": col})


func _spawn_logs(r: int) -> void:
	var dir := 1 if _rng.randf() < 0.5 else -1
	var count := 2 + (1 if difficulty == 2 else 0)
	var span := float(COLS) + 4.0
	for i in count:
		var l := _rng.randf_range(2.0, 3.4)
		var spd := _rng.randf_range(1.3, 2.3) * difficulty_scale()
		var st := _rng.randf_range(0.0, span) + float(i) * (span / float(count))
		st = fposmod(st, span) - l
		logs.append({"row": r, "col": st, "len": l, "dir": dir, "speed": spd, "ph": _rng.randf() * TAU})


# ---------------------------------------------------------------- vòng chơi

func _log_under_row(r: int) -> Dictionary:
	for lg in logs:
		if int(lg["row"]) != r:
			continue
		if col >= float(lg["col"]) - 0.12 and col <= float(lg["col"]) + float(lg["len"]) + 0.12:
			return lg
	return {}


func _game_tick(delta: float) -> void:
	pulse += delta
	hop_anim = maxf(0.0, hop_anim - delta * 5.5)
	invuln = maxf(0.0, invuln - delta)
	cam_row = lerpf(cam_row, maxf(0.0, float(row) - 2.0), minf(1.0, delta * 6.0))
	visual = visual.lerp(Vector2.ZERO, minf(1.0, delta * 12.0))
	if toast_t > 0.0:
		toast_t = maxf(0.0, toast_t - delta)
	var i := popups.size() - 1
	while i >= 0:
		popups[i]["t"] = float(popups[i]["t"]) - delta
		popups[i]["p"] = Vector2(popups[i]["p"].x, popups[i]["p"].y - delta * 46.0)
		if float(popups[i]["t"]) <= 0.0:
			popups.remove_at(i)
		i -= 1
	var wrapw := float(COLS) + 4.0
	for v in vehicles:
		v["col"] = float(v["col"]) + float(v["dir"]) * float(v["speed"]) * delta
		if float(v["col"]) > float(COLS) + 2.0:
			v["col"] = -float(v["len"]) - 2.0
		elif float(v["col"]) + float(v["len"]) < -2.0:
			v["col"] = float(COLS) + 2.0
		else:
			pass
	for lg in logs:
		lg["col"] = float(lg["col"]) + float(lg["dir"]) * float(lg["speed"]) * delta
		if float(lg["col"]) > float(COLS) + 1.0:
			lg["col"] = -float(lg["len"]) - 1.0
		elif float(lg["col"]) + float(lg["len"]) < -1.0:
			lg["col"] = float(COLS) + 1.0
	# nước: trôi theo khúc gỗ hoặc chìm
	var lane := int(lanes[row]) if row < lanes.size() else GRASS
	if lane == WATER:
		var lg := _log_under_row(row)
		if lg.is_empty():
			_die("RƠI XUỐNG SÔNG!")
		else:
			var drift := float(lg["dir"]) * float(lg["speed"]) * delta
			col = clampf(col + drift, 0.0, float(COLS) - 1.0)
			if int(lg["row"]) >= 0:
				_water_streak = int(play_time) # giữ biến dùng cho thống kê
	elif lane == ROAD or lane == EXPRESS or lane == MOTO:
		for v in vehicles:
			if int(v["row"]) != row:
				continue
			if col >= float(v["col"]) - 0.32 and col <= float(v["col"]) + float(v["len"]) + 0.32:
				_die("BỊ XE ĐÂM!" if lane != EXPRESS else "TRÚNG TÀU TỐC HÀNH!")
				break
	# đại bàng săn khi đứng lâu
	if state == "play":
		eagle_t = maxf(0.0, eagle_t - delta)
		if eagle_t <= EAGLE_WARN and not eagle_warned:
			eagle_warned = true
			_toast("ĐẠI BÀNG ĐẾN GẦN!", C_RED)
			Audio.sfx("click")
		if eagle_t <= 0.0:
			_die("ĐẠI BÀNG BẮT!")


func _hop(dx: int, dy: int) -> void:
	if state != "play" or (dx == 0 and dy == 0):
		return
	var nr := row + dy
	var nc := col + float(dx)
	if nr < 0 or nc < 0.0 or nc > float(COLS) - 1.0:
		return
	_ensure_rows()
	if int(lanes[nr]) == GRASS:
		for tc in trees.get(nr, []):
			if absf(nc - float(tc)) < 0.55:
				return
	row = nr
	col = nc
	hop_anim = 1.0
	face_dx = dx
	visual = Vector2(float(dx) * 0.45, float(dy) * 0.45)
	Audio.sfx("click")
	if row > max_row:
		max_row = row
	if row > _clean_row:
		_clean_row = row
		eagle_t = _eagle_limit()
		eagle_warned = false
		var gain := 10 + difficulty * 5 + (2 if int(lanes[row]) == GRASS else 0)
		if (combo + 1) % 5 == 0:
			gain += 25
			_popup("COMBO x%d +25" % (combo + 1), C_GOLD)
			spawn_particle(Vector2(_sx(col), _sy(float(row))), C_GOLD, 14)
		add_score(gain)
	var lt := int(lanes[row])
	if lt == GRASS:
		safe_row = row
		safe_col = int(round(col))
		spawn_particle(Vector2(_sx(col), _sy(float(row)) + 6.0), C_TUFT, 4)
		if _hint_key == "":
			_hint_key = "grass"


func _die(reason: String) -> void:
	if invuln > 0.0 or state != "play":
		return
	spawn_particle(Vector2(_sx(col), _sy(float(row)) - 10.0), C_RED, 22)
	Audio.sfx("hit")
	shake(10.0, 0.3)
	if lose_life():
		return
	_respawn()
	_toast(reason, C_RED)


func _respawn() -> void:
	row = safe_row
	col = float(safe_col)
	visual = Vector2.ZERO
	hop_anim = 0.0
	invuln = 1.5
	_clean_row = safe_row
	cam_row = maxf(0.0, float(row) - 2.0)
	eagle_t = _eagle_limit()
	eagle_warned = false
	_ensure_rows()


func _popup(text: String, color: Color) -> void:
	popups.append({"p": Vector2(_sx(col), _sy(float(row)) - 30.0), "text": text, "color": color, "t": 1.0})


func _toast(text: String, color: Color) -> void:
	toast_text = text
	toast_t = 1.4
	toast_color = color


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_UP or key == KEY_W:
		_hop(0, 1)
	elif key == KEY_DOWN or key == KEY_S:
		_hop(0, -1)
	elif key == KEY_LEFT or key == KEY_A:
		_hop(-1, 0)
	elif key == KEY_RIGHT or key == KEY_D:
		_hop(1, 0)
	elif key == KEY_C:
		char_idx = (char_idx + 1) % CHARS.size()
		Audio.sfx("click")
		_toast("NHÂN VẬT: " + str(CHARS[char_idx]["name"]), C_GOLD)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	if pos.y < 130.0 and pos.x > size.x - 270.0:
		char_idx = (char_idx + 1) % CHARS.size()
		Audio.sfx("click")
		_toast("NHÂN VẬT: " + str(CHARS[char_idx]["name"]), C_GOLD)
		return
	var pp := Vector2(_sx(col), _sy(float(row)) - 12.0)
	var d := pos - pp
	if absf(d.x) > absf(d.y):
		_hop(1 if d.x > 0.0 else -1, 0)
	else:
		_hop(0, 1 if d.y < 0.0 else -1)


func _game_drag(_pos: Vector2, _rel: Vector2) -> void:
	pass


# ---------------------------------------------------------------- vẽ

func _sx(c: float) -> float:
	return size.x * 0.5 + (c - 5.0) * 66.0


func _sy(r: float) -> float:
	return size.y * 0.80 - (r - cam_row) * CELL


func _draw_cloud(pos: Vector2, scale: float) -> void:
	var col := Color(CLOUD_COL.r, CLOUD_COL.g, CLOUD_COL.b, CLOUD_COL.a * 1.6)
	draw_circle(pos, 26.0 * scale, col)
	draw_circle(pos + Vector2(30.0 * scale, 6.0 * scale), 20.0 * scale, col)
	draw_circle(pos + Vector2(-28.0 * scale, 8.0 * scale), 18.0 * scale, col)
	var rect := Rect2(pos + Vector2(-46.0 * scale, 6.0 * scale), Vector2(100.0 * scale, 20.0 * scale))
	draw_rect(rect, col)


func _draw_tree(pos: Vector2, r: int) -> void:
	draw_rect(Rect2(pos + Vector2(-6.0, 4.0), Vector2(12.0, 22.0)), C_SHADOW)
	draw_rect(Rect2(pos + Vector2(-4.0, -2.0), Vector2(8.0, 18.0)), C_TRUNK)
	draw_circle(pos + Vector2(0.0, -10.0), 20.0, C_TREE)
	draw_circle(pos + Vector2(-3.0, -14.0), 13.0, C_TREE_HI)
	draw_circle(pos + Vector2(-5.0, -17.0), 5.0, C_TREE_TOP)
	if (r + 3) % 4 == 0:
		draw_circle(pos + Vector2(9.0, -4.0), 4.0, C_GOLD)


func _draw_vehicle(v: Dictionary, y: float) -> void:
	var len_c := float(v["len"])
	var x0 := _sx(float(v["col"]))
	var w := len_c * 66.0 - 8.0
	var h := 38.0
	var kind := int(v["kind"])
	var col: Color = v["color"]
	draw_rect(Rect2(x0 + 4.0, y + 4.0, w, h + 6.0), C_SHADOW)
	if kind == EXPRESS:
		draw_rect(Rect2(x0, y - 18.0, w, h), col.darkened(0.15))
		draw_rect(Rect2(x0, y - 26.0, w, 16.0), col)
		for k in int(len_c) * 2:
			draw_rect(Rect2(x0 + 12.0 + float(k) * 30.0, y - 15.0, 18.0, 12.0), C_LAMP_CORE)
		draw_rect(Rect2(x0 + 6.0, y + 12.0, w - 12.0, 5.0), C_EXPRESS_LINE)
	elif kind == MOTO:
		draw_rect(Rect2(x0, y - 8.0, w, h - 10.0), col)
		draw_rect(Rect2(x0 + 8.0, y - 20.0, w - 16.0, 16.0), col.lightened(0.25))
		var hx := x0 + (w - 10.0 if int(v["dir"]) > 0 else 10.0)
		draw_circle(Vector2(hx, y - 22.0), 7.0, CHARS[0]["body"])
		draw_circle(Vector2(x0 + 12.0, y + 12.0), 8.0, C_EYE)
		draw_circle(Vector2(x0 + w - 12.0, y + 12.0), 8.0, C_EYE)
	else:
		var top_h := 16.0
		draw_rect(Rect2(x0, y - 6.0, w, h), col)
		draw_rect(Rect2(x0 + w * 0.16, y - 6.0 - top_h, w * 0.68, top_h + 4.0), col.lightened(0.16))
		draw_rect(Rect2(x0 + w * 0.22, y - 6.0 - top_h + 4.0, w * 0.56, top_h - 6.0), Color(0.12, 0.18, 0.32, 0.85))
		draw_circle(Vector2(x0 + 16.0, y + h - 8.0), 8.0, C_EYE)
		draw_circle(Vector2(x0 + w - 16.0, y + h - 8.0), 8.0, C_EYE)
		var lx := x0 + w - 6.0 if int(v["dir"]) > 0 else x0 + 6.0
		draw_rect(Rect2(lx - 4.0, y - 2.0, 8.0, 8.0), C_LAMP_CORE)


func _draw_log(lg: Dictionary, y: float, water_col: Color) -> void:
	var x0 := _sx(float(lg["col"])) + 4.0
	var w := float(lg["len"]) * 66.0 - 8.0
	var bob := sin(pulse * 2.0 + float(lg["ph"])) * 2.0
	var ry := y + bob
	draw_rect(Rect2(x0 + 4.0, ry + 6.0, w, 30.0), Color(0.02, 0.08, 0.16, 0.45))
	draw_rect(Rect2(x0, ry - 6.0, w, 30.0), C_LOG)
	draw_rect(Rect2(x0 + 3.0, ry - 6.0, w - 6.0, 9.0), C_LOG_HI)
	draw_rect(Rect2(x0, ry + 8.0, w, 5.0), Color(0.3, 0.18, 0.09, 0.8))
	draw_circle(Vector2(x0 + 4.0, ry + 9.0), 14.0, C_LOG_END)
	draw_circle(Vector2(x0 + w - 4.0, ry + 9.0), 14.0, C_LOG_END)
	draw_circle(Vector2(x0 + 4.0, ry + 9.0), 8.0, C_LOG_RING)
	draw_circle(Vector2(x0 + w - 4.0, ry + 9.0), 8.0, C_LOG_RING)
	if water_col.a > 0.0:
		draw_rect(Rect2(x0 - 2.0, ry + 14.0, w + 4.0, 6.0), Color(C_WAVE.r, C_WAVE.g, C_WAVE.b, 0.25))


func _draw_player(pos: Vector2, ch: Dictionary) -> void:
	var body: Color = ch["body"]
	var belly: Color = ch["belly"]
	var beak: Color = ch["beak"]
	var comb: Color = ch["comb"]
	var kind := int(ch["kind"])
	draw_circle(pos + Vector2(0.0, 22.0), 20.0, C_SHADOW)
	draw_rect(Rect2(pos + Vector2(-4.0, 10.0), Vector2(8.0, 16.0)), beak.darkened(0.35))
	draw_rect(Rect2(pos + Vector2(-4.0, 10.0), Vector2(8.0, 16.0)), beak.darkened(0.2))
	draw_circle(pos + Vector2(0.0, -2.0), 21.0, body)
	draw_circle(pos + Vector2(0.0, 4.0), 12.0, belly)
	if kind == 1:
		draw_circle(pos + Vector2(-20.0, -2.0), 12.0, body)
	elif kind == 2:
		draw_circle(pos + Vector2(-14.0, -18.0), 7.0, body)
		draw_circle(pos + Vector2(14.0, -18.0), 7.0, body)
		draw_circle(pos + Vector2(-14.0, -19.0), 4.5, C_EYE)
		draw_circle(pos + Vector2(14.0, -19.0), 4.5, C_EYE)
	elif kind == 3:
		draw_colored_polygon(PackedVector2Array([pos + Vector2(-18.0, -14.0), pos + Vector2(-22.0, -34.0), pos + Vector2(-6.0, -20.0)]), body)
		draw_colored_polygon(PackedVector2Array([pos + Vector2(18.0, -14.0), pos + Vector2(22.0, -34.0), pos + Vector2(6.0, -20.0)]), body)
	else:
		draw_circle(pos + Vector2(-9.0, -22.0), 6.0, comb)
		draw_circle(pos + Vector2(0.0, -25.0), 7.0, comb)
		draw_circle(pos + Vector2(9.0, -22.0), 6.0, comb)
	draw_circle(pos + Vector2(-7.0, -6.0), 4.0, C_EYE)
	draw_circle(pos + Vector2(7.0, -6.0), 4.0, C_EYE)
	draw_circle(pos + Vector2(-7.0, -6.0), 1.6, Color.WHITE)
	draw_circle(pos + Vector2(7.0, -6.0), 1.6, Color.WHITE)
	if kind != 2:
		var bx := -9.0 if face_dx < 0 else 9.0
		draw_colored_polygon(PackedVector2Array([pos + Vector2(bx, -1.0), pos + Vector2(bx + (-10.0 if face_dx < 0 else 10.0), 4.0), pos + Vector2(bx, 8.0)]), beak)


func _game_draw() -> void:
	var w := size.x
	var h := size.y
	var bands := 12
	for i in bands:
		var k := float(i) / float(bands - 1)
		var c := SKY_TOP.lerp(SKY_MID, clampf(k * 2.0, 0.0, 1.0)).lerp(SKY_BOT, clampf(k * 2.0 - 1.0, 0.0, 1.0))
		draw_rect(Rect2(0.0, h * float(i) / float(bands), w, h / float(bands) + 1.0), c)
	# đồi xa
	for layer in 2:
		var base_y := 170.0 + float(layer) * 40.0
		var col := HILL_A if layer == 0 else HILL_B
		var pts := PackedVector2Array()
		pts.append(Vector2(0.0, h))
		for s in 9:
			var x := w * float(s) / 8.0
			var yy := base_y + sin(float(s) * 0.9 + float(layer) * 2.0) * 30.0 - cam_row * (2.0 + float(layer) * 1.5)
			pts.append(Vector2(x, yy))
		pts.append(Vector2(w, h))
		draw_colored_polygon(pts, col)
	# mây trôi
	for i in CLOUDS.size():
		var cl: Vector2 = CLOUDS[i]
		var cx := fposmod(cl.x * w + pulse * (6.0 + float(i) * 2.0), w + 160.0) - 80.0
		var cy := cl.y * h * 0.55 - cam_row * 3.0 + 60.0
		_draw_cloud(Vector2(cx, cy), 0.8 + float(i % 2) * 0.25)
	# vùng hàng nhìn thấy
	var r0 := maxi(0, int(floor(cam_row)) - 2)
	var r1 := mini(lanes.size() - 1, int(floor(cam_row)) + 11)
	for r in range(r0, r1 + 1):
		var y := _sy(float(r))
		var lt := int(lanes[r])
		var top := y - CELL * 0.5
		var fill := C_GRASS_A if r % 2 == 0 else C_GRASS_B
		if lt == ROAD:
			fill = C_ROAD
		elif lt == EXPRESS:
			fill = C_EXPRESS
		elif lt == MOTO:
			fill = C_MOTO
		elif lt == WATER:
			fill = C_WATER
		draw_rect(Rect2(0.0, top, w, CELL + 1.0), fill)
		if lt == GRASS:
			draw_rect(Rect2(0.0, top, w, 5.0), C_GRASS_TOP)
			for gx in 14:
				var tx := fposmod(float(gx) * 97.0 + float(r) * 41.0, w)
				var ty := top + 12.0 + fposmod(float(gx) * 37.0 + float(r) * 13.0, CELL - 20.0)
				if (gx + r) % 2 == 0:
					draw_line(Vector2(tx, ty), Vector2(tx + 3.0, ty - 7.0), C_TUFT, 2.0)
					draw_line(Vector2(tx + 5.0, ty), Vector2(tx + 2.0, ty - 6.0), C_TUFT, 2.0)
			for tc in trees.get(r, []):
				_draw_tree(Vector2(_sx(float(tc)), y + 4.0), r)
		elif lt == WATER:
			draw_rect(Rect2(0.0, top, w, 6.0), C_WATER_EDGE)
			draw_rect(Rect2(0.0, top + CELL - 6.0, w, 6.0), C_WATER_EDGE)
			for wv in 8:
				var wx := fposmod(float(wv) * 170.0 + sin(pulse * 1.6 + float(wv) + float(r)) * 26.0 + float(r) * 50.0, w + 80.0) - 40.0
				var wy := top + 14.0 + float((wv * 3 + r) % 3) * 12.0
				draw_line(Vector2(wx, wy), Vector2(wx + 34.0, wy), C_WAVE, 2.0)
		elif lt == ROAD:
			draw_rect(Rect2(0.0, top, w, 4.0), C_ROAD_EDGE)
			draw_rect(Rect2(0.0, top + CELL - 4.0, w, 4.0), C_ROAD_EDGE)
			for dx in 12:
				var lx := fposmod(float(dx) * 110.0 + float(r) * 33.0, w + 60.0) - 30.0
				draw_rect(Rect2(lx, y - 1.5, 46.0, 3.0), C_DASH)
		elif lt == EXPRESS:
			draw_rect(Rect2(0.0, top + 2.0, w, 4.0), C_EXPRESS_LINE)
			draw_rect(Rect2(0.0, top + CELL - 6.0, w, 4.0), C_EXPRESS_LINE)
			for dx in 12:
				var lx2 := fposmod(float(dx) * 80.0 + float(r) * 17.0, w + 40.0) - 20.0
				draw_rect(Rect2(lx2, y - 1.0, 34.0, 2.5), C_EXPRESS_DASH)
		elif lt == MOTO:
			draw_rect(Rect2(0.0, top, w, 4.0), C_MOTO_EDGE)
			draw_rect(Rect2(0.0, top + CELL - 4.0, w, 4.0), C_MOTO_EDGE)
			for dx in 12:
				var lx3 := fposmod(float(dx) * 96.0 + float(r) * 51.0, w + 60.0) - 30.0
				draw_rect(Rect2(lx3, y - 1.2, 30.0, 2.5), C_MOTO_DASH)
		# vật thể trên hàng
		if r >= r0 - 1 and r <= r1 + 1:
			for lg in logs:
				if int(lg["row"]) == r:
					_draw_log(lg, y, C_WATER if lt == WATER else Color(0, 0, 0, 0))
			for v in vehicles:
				if int(v["row"]) == r:
					_draw_vehicle(v, y)
	# người chơi
	var bounce := sin(hop_anim * PI) * 20.0
	var ppos := Vector2(_sx(col) + visual.x * 20.0, _sy(float(row)) - bounce - 14.0)
	if invuln > 0.0 and fmod(invuln * 12.0, 2.0) < 1.0:
		pass
	else:
		_draw_player(ppos, CHARS[char_idx])
	# đại bàng cảnh báo
	if eagle_t <= EAGLE_WARN and state == "play":
		var k := 1.0 - eagle_t / EAGLE_WARN
		var ex := w * 0.5 + sin(pulse * 5.0) * 30.0
		var ey := 60.0 - k * 20.0 + 150.0
		var flap := sin(pulse * 14.0) * 14.0
		draw_colored_polygon(PackedVector2Array([Vector2(ex, ey), Vector2(ex - 60.0, ey - 20.0 - flap), Vector2(ex - 22.0, ey + 4.0)]), Color(0.12, 0.1, 0.16, 0.9))
		draw_colored_polygon(PackedVector2Array([Vector2(ex, ey), Vector2(ex + 60.0, ey - 20.0 - flap), Vector2(ex + 22.0, ey + 4.0)]), Color(0.12, 0.1, 0.16, 0.9))
		draw_circle(Vector2(ex, ey), 14.0, Color(0.16, 0.13, 0.2, 0.95))
		draw_circle(Vector2(ex + 5.0, ey - 3.0), 3.5, C_GOLD)
		draw_rect(Rect2(w * 0.32, 96.0, w * 0.36, 14.0), Color(0.1, 0.1, 0.16, 0.8))
		draw_rect(Rect2(w * 0.32, 96.0, w * 0.36 * (eagle_t / EAGLE_WARN), 14.0), C_RED)
		text_center(Vector2(w * 0.5, 86.0), "ĐẠI BÀNG ĐẾN GẦN!", 16, C_RED, "bold")
	# HUD nhỏ trong canvas
	var ch: Dictionary = CHARS[char_idx]
	text_center(Vector2(w * 0.5, 78.0), "❤ %d   ·   ĐỘ KHÓ: %s   ·   COMBO: %d" % [lives, DIFF_NAMES[difficulty], combo], 16, Color(0.86, 0.9, 1.0, 0.92), "bold")
	draw_rect(Rect2(w - 262.0, 26.0, 236.0, 44.0), Color(0.06, 0.09, 0.2, 0.82))
	draw_rect(Rect2(w - 262.0, 26.0, 236.0, 44.0), Color(accent.r, accent.g, accent.b, 0.6), false, 2.0)
	text_center(Vector2(w - 144.0, 42.0), "NHÂN VẬT: %s  (C)" % str(ch["name"]), 15, C_GOLD, "bold")
	if toast_t > 0.0:
		var a := clampf(toast_t, 0.0, 1.0)
		text_center(Vector2(w * 0.5, 150.0), toast_text, 26, Color(toast_color.r, toast_color.g, toast_color.b, a), "black")
	for pp in popups:
		var tp := float(pp["t"])
		var pc: Color = pp["color"]
		var ppos2: Vector2 = pp["p"]
		text_center(ppos2, str(pp["text"]), 20, Color(pc.r, pc.g, pc.b, clampf(tp, 0.0, 1.0)), "black")
