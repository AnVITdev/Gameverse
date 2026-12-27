extends ArcadeGame
## NỐI ỐNG: xoay ống để nước chảy từ nguồn trái tới đích phải.
## Nâng cấp: nhiều màn kích thước tăng dần, giới hạn lượt xoay (par), ô van một chiều,
## ô rò rỉ, gợi ý (H/chạm nút), bình dự trữ theo mạng, HUD + hiệu ứng nước chảy.

const N_MAX := 7
const SIZES := [4, 5, 5, 6, 6, 6, 7]
const DIRS := [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]
const DIRV := [Vector2(0, -1), Vector2(1, 0), Vector2(0, 1), Vector2(-1, 0)]
const BITS := [1, 2, 4, 8]
const SLACK := [7, 5, 3]
const C_WATER := Color(0.36, 0.88, 1.0)
const C_WATER_HI := Color(0.8, 0.97, 1.0)
const C_PIPE_DRY := Color(0.55, 0.6, 0.74)
const C_VALVE := Color(1.0, 0.78, 0.35)
const C_LEAK := Color(1.0, 0.42, 0.38)
const C_OK := Color(0.46, 0.94, 0.58)

var n := 6
var level := 1
var time_left := 75.0
var level_time := 75.0
var pulse := 0.0

# Bảng ô được cấp phát lại mỗi màn, không tạo mảng mới trong lúc chơi.
var masks := PackedInt32Array()
var rots := PackedInt32Array()
var conns := PackedInt32Array()
var kinds := PackedByteArray()   # 0 thường, 1 van một chiều, 2 rò rỉ
var vdirs := PackedInt32Array()  # hướng mũi tên của van (0-3)
var flow := PackedByteArray()    # 0 khô, 1 nước chảy, 2 nước tràn vào ô rò rỉ
var queue := PackedInt32Array()
var sol_rot := PackedInt32Array()
var path_cells: Array[int] = []

var par := 0
var moves_total := 0
var moves_left := 0
var hints_left := 3
var has_valve := false
var has_leak := false
var cursor := Vector2i(0, 2)
var kb_active := false
var hint_i := -1
var hint_t := 0.0
var toast := ""
var toast_col := Color.WHITE
var toast_t := 0.0
var _last_sec := -1
var _hint_dirty := true

# Tài nguyên vẽ tạo một lần, tái sử dụng mỗi khung hình.
var _bar_bg: StyleBoxFlat
var _bar_fill: StyleBoxFlat
var _hint_on: StyleBoxFlat
var _hint_off: StyleBoxFlat
var _toast_style: StyleBoxFlat
var _hint_rect := Rect2()


func _init() -> void:
	game_id = "pipes"
	game_title = "NỐI ỐNG"
	accent = Color(0.36, 0.88, 1.0)
	hint = "Bấm ô để xoay ống · Nước phải chảy từ trái sang phải trước khi hết giờ"


func _ensure_styles() -> void:
	if _bar_bg != null:
		return
	_bar_bg = UiKit.style(Color(1, 1, 1, 0.09), 6, Color(1, 1, 1, 0.14), 1, 0)
	_bar_fill = UiKit.style(C_WATER, 6, Color(0, 0, 0, 0), 0, 0)
	_hint_on = UiKit.style(Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.16), 12, Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.55), 1, 0)
	_hint_off = UiKit.style(Color(1, 1, 1, 0.05), 12, Color(1, 1, 1, 0.14), 1, 0)
	_toast_style = UiKit.style(Color(0.03, 0.045, 0.09, 0.88), 14, Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.7), 1, 0)


func _game_reset() -> void:
	level = 1
	pulse = 0.0
	hints_left = 3
	kb_active = false
	hint_i = -1
	hint_t = 0.0
	toast = ""
	toast_t = 0.0
	_last_sec = -1
	_ensure_styles()
	_new_board()
	show_tutorial("Xoay ống để nước chảy từ bình trái sang van xanh bên phải.\n• Ô VÀNG (van một chiều): nước chỉ chảy qua theo chiều mũi tên.\n• Ô ĐỎ (rò rỉ): nước chạm tới là tắc, phải tránh.\n• Mỗi màn có giới hạn lượt xoay; vượt hạn mức bị trừ 2 giây.\n• Phím mũi tên/WASD chọn ô, Space xoay, H gợi ý. Chạm chuột/cảm ứng cũng xoay được.")


func _cell(x: int, y: int) -> int:
	return y * n + x


func _size_for_level(lv: int) -> int:
	return int(SIZES[mini(lv - 1, SIZES.size() - 1)])


func _rot_mask(m: int, r: int) -> int:
	return ((m << r) | (m >> (4 - r))) & 15


func _pick_from(cands: Array[int]) -> int:
	if cands.is_empty():
		return -1
	var k := _rng.randi_range(0, cands.size() - 1)
	var v: int = cands[k]
	cands[k] = cands[cands.size() - 1]
	cands.pop_back()
	return v


func _new_board() -> void:
	_ensure_styles()
	n = _size_for_level(level)
	var total := n * n
	masks.resize(total)
	rots.resize(total)
	conns.resize(total)
	kinds.resize(total)
	vdirs.resize(total)
	flow.resize(total)
	queue.resize(total)
	sol_rot.resize(total)
	masks.fill(0)
	rots.fill(0)
	kinds.fill(0)
	vdirs.fill(0)
	flow.fill(0)
	sol_rot.fill(-1)

	# Cây khung DFS thật (có quay lui) để mọi ô đều nối thông và có đường từ nguồn tới đích.
	var visited := PackedByteArray()
	visited.resize(total)
	visited.fill(0)
	var parent := PackedInt32Array()
	parent.resize(total)
	parent.fill(-1)
	var start := _cell(0, n >> 1)
	var goal := _cell(n - 1, n >> 1)
	var stack: Array[int] = [start]
	visited[start] = 1
	var order := [0, 1, 2, 3]
	while not stack.is_empty():
		var cur: int = stack[stack.size() - 1]
		var cx := cur % n
		@warning_ignore("integer_division")
		var cy := cur / n
		order.shuffle()
		var found := false
		for d in 4:
			var dd: int = order[d]
			var nx: int = cx + DIRS[dd].x
			var ny: int = cy + DIRS[dd].y
			if nx < 0 or ny < 0 or nx >= n or ny >= n:
				continue
			var ni: int = ny * n + nx
			if visited[ni] != 0:
				continue
			masks[cur] = int(masks[cur]) | int(BITS[dd])
			masks[ni] = int(masks[ni]) | int(BITS[(dd + 2) % 4])
			visited[ni] = 1
			parent[ni] = cur
			stack.append(ni)
			found = true
			break
		if not found:
			stack.pop_back()
	masks[start] = int(masks[start]) | 8
	masks[goal] = int(masks[goal]) | 2
	for i in total:
		rots[i] = _rng.randi_range(0, 3)

	# Lần theo đường đi trong cây từ đích về nguồn để tính lời giải tối ưu và par.
	path_cells.clear()
	var walk := goal
	while walk != -1:
		path_cells.append(walk)
		if walk == start:
			break
		walk = int(parent[walk])
	var on_path := PackedByteArray()
	on_path.resize(total)
	on_path.fill(0)
	for ci in path_cells:
		on_path[ci] = 1
	par = 0
	for idx in path_cells.size():
		var ci: int = path_cells[idx]
		var x0 := ci % n
		@warning_ignore("integer_division")
		var y0 := ci / n
		var req := 0
		if ci == start:
			req |= 8
		if ci == goal:
			req |= 2
		if idx > 0:
			req |= _dir_bit(ci, int(path_cells[idx - 1]), x0, y0)
		if idx + 1 < path_cells.size():
			req |= _dir_bit(ci, int(path_cells[idx + 1]), x0, y0)
		var best_r := 0
		var best_cost := 4
		var m: int = int(masks[ci])
		for r in 4:
			if (_rot_mask(m, r) & req) == req:
				var cost := (r - int(rots[ci]) + 4) % 4
				if cost < best_cost:
					best_cost = cost
					best_r = r
		sol_rot[ci] = best_r
		par += best_cost

	# Đặt ô đặc biệt ngoài đường lời giải để màn chắc chắn giải được.
	has_valve = false
	has_leak = false
	var valve_target := 0
	var leak_target := 0
	if level >= 2:
		valve_target = clampi(1 + (level - 2) / 4 + (1 if difficulty == 2 else 0), 0, 3)
	if level >= 3 and (difficulty > 0 or level >= 4):
		leak_target = clampi(1 + (level - 3) / 2 + (difficulty - 1), 0, 4)
	if valve_target > 0:
		var cands: Array[int] = []
		for i in total:
			if on_path[i] == 0:
				var mv: int = int(masks[i])
				if mv == 5 or mv == 10:
					cands.append(i)
		for _k in valve_target:
			var vi := _pick_from(cands)
			if vi < 0:
				break
			kinds[vi] = 1
			var axis := 0 if int(masks[vi]) == 5 else 1
			vdirs[vi] = axis if _rng.randi_range(0, 1) == 0 else axis + 2
			has_valve = true
	if leak_target > 0:
		var cands2: Array[int] = []
		for i in total:
			if on_path[i] == 0 and kinds[i] == 0:
				cands2.append(i)
		for _k in leak_target:
			var li := _pick_from(cands2)
			if li < 0:
				break
			kinds[li] = 2
			has_leak = true

	for i in total:
		conns[i] = _rot_mask(int(masks[i]), int(rots[i]))

	# Thời gian và lượt xoay theo kích thước bàn, màn và độ khó.
	var base_t := maxf(26.0, 23.0 + float(total) * 1.2 - float(level - 1) * 1.5)
	time_left = maxf(base_t / difficulty_scale(), 16.0)
	level_time = time_left
	moves_total = par + int(SLACK[clampi(difficulty, 0, 2)])
	moves_left = moves_total
	cursor = Vector2i(0, n >> 1)
	hint_i = -1
	hint_t = 0.0
	_flood()
	_set_toast("MÀN %d · %d×%d" % [level, n, n], accent.lightened(0.2), 1.1)
	_refresh_hint()


func _dir_bit(ci: int, nj: int, x0: int, y0: int) -> int:
	var dx := (nj % n) - x0
	@warning_ignore("integer_division")
	var dy := (nj / n) - y0
	for d in 4:
		if DIRS[d].x == dx and DIRS[d].y == dy:
			return int(BITS[d])
	return 0


# BFS lan nước dùng mảng đệm cấp sẵn; conns đã cache góc xoay nên không tính lại mỗi lần.
func _flood() -> void:
	flow.fill(0)
	var total := n * n
	var start := _cell(0, n >> 1)
	if (int(conns[start]) & 8) == 0:
		return
	flow[start] = 1
	var head := 0
	var tail := 1
	queue[0] = start
	while head < tail:
		var ci := int(queue[head])
		head += 1
		var c := int(conns[ci])
		var cx := ci % n
		@warning_ignore("integer_division")
		var cy := ci / n
		var ksrc := int(kinds[ci])
		for d in 4:
			if (c & int(BITS[d])) == 0:
				continue
			if ksrc == 1 and int(vdirs[ci]) != d:
				continue
			var nx: int = cx + DIRS[d].x
			var ny: int = cy + DIRS[d].y
			if nx < 0 or ny < 0 or nx >= n or ny >= n:
				continue
			var ni: int = ny * n + nx
			if flow[ni] != 0:
				continue
			if (int(conns[ni]) & int(BITS[(d + 2) % 4])) == 0:
				continue
			if int(kinds[ni]) == 1 and int(vdirs[ni]) != d:
				continue
			if int(kinds[ni]) == 2:
				flow[ni] = 2
				continue
			flow[ni] = 1
			queue[tail] = ni
			tail += 1


func _refresh_hint() -> void:
	_last_sec = int(ceil(maxf(time_left, 0.0)))
	_hint_dirty = false
	hint = "Màn %d · %dx%d · Lượt xoay %d/%d · Còn %d giây" % [level, n, n, moves_left, moves_total, _last_sec]


func _set_toast(msg: String, col: Color, dur: float) -> void:
	toast = msg
	toast_col = col
	toast_t = dur


func _rotate(x: int, y: int) -> void:
	if state != "play":
		return
	var i := _cell(x, y)
	if moves_left > 0:
		moves_left -= 1
		Audio.sfx("click", -6.0, 1.15)
	else:
		time_left -= 2.0
		break_combo()
		shake(3.0, 0.15)
		_set_toast("HẾT LƯỢT XOAY! -2 GIÂY", C_LEAK, 1.0)
		Audio.sfx("hurt", -10.0, 1.1)
	rots[i] = (int(rots[i]) + 1) % 4
	conns[i] = _rot_mask(int(masks[i]), int(rots[i]))
	_hint_dirty = true
	_flood()
	if not _check_win():
		_refresh_hint()


func _check_win() -> bool:
	var goal := _cell(n - 1, n >> 1)
	if flow[goal] != 1 or (int(conns[goal]) & 2) == 0:
		return false
	var bonus := 100 + int(time_left * 2.0) + moves_left * 15
	add_score(bonus)
	var cleared := level
	var b := _board()
	var ry := b.position.y + (float(n >> 1) + 0.5) * (b.size.x / float(n))
	spawn_particle(Vector2(b.position.x - 18.0, ry), C_WATER, 10)
	spawn_particle(Vector2(b.end.x + 16.0, ry), C_OK, 18)
	shake(5.0, 0.2)
	Audio.sfx("levelup")
	level += 1
	hints_left = mini(hints_left + 1, 4)
	_new_board()
	_set_toast("MÀN %d XONG  +%d" % [cleared, bonus], C_OK, 1.7)
	return true


func _use_hint() -> void:
	if state != "play":
		return
	if hints_left <= 0:
		_set_toast("HẾT GỢI Ý", C_LEAK, 0.9)
		Audio.sfx("hurt", -14.0)
		return
	var pick := -1
	for ci in path_cells:
		if int(rots[ci]) != int(sol_rot[ci]):
			pick = ci
			break
	if pick < 0:
		return
	hints_left -= 1
	rots[pick] = int(sol_rot[pick])
	conns[pick] = _rot_mask(int(masks[pick]), int(rots[pick]))
	hint_i = pick
	hint_t = 1.3
	@warning_ignore("integer_division")
	cursor = Vector2i(pick % n, pick / n)
	_hint_dirty = true
	Audio.sfx("ring", -6.0, 1.3)
	_flood()
	if not _check_win():
		_set_toast("ĐÃ XOAY 1 Ô GỢI Ý", accent.lightened(0.2), 0.9)
		_refresh_hint()


func _game_tick(delta: float) -> void:
	# Khi overlay hướng dẫn còn mở thì đóng băng đồng hồ, tránh mất giờ oan.
	if _overlay != null and _overlay.visible:
		pulse += delta
		return
	pulse += delta
	if toast_t > 0.0:
		toast_t = maxf(0.0, toast_t - delta)
	if hint_t > 0.0:
		hint_t = maxf(0.0, hint_t - delta)
	time_left -= delta
	var sec := int(ceil(maxf(time_left, 0.0)))
	if sec != _last_sec or _hint_dirty:
		_refresh_hint()
	if time_left <= 0.0:
		if lives > 1:
			lose_life()
			time_left = maxf(15.0 / difficulty_scale(), 8.0)
			level_time = maxf(level_time, time_left)
			_set_toast("BÌNH DỰ TRỮ! +%d GIÂY" % int(ceil(time_left)), C_VALVE, 1.5)
			Audio.sfx("hurt", -6.0, 0.9)
			spawn_particle(_board().get_center(), C_WATER, 14)
			_refresh_hint()
		elif not lose_life():
			finish("Hết giờ")


func _board() -> Rect2:
	var side := minf(size.x - 220.0, size.y - 230.0)
	side = floorf(maxf(side, 200.0) / float(n)) * float(n)
	return Rect2((size.x - side) * 0.5, 124.0 + maxf((size.y - 250.0 - side) * 0.5, 0.0), side, side)


func _cell_at(p: Vector2) -> Vector2i:
	var b := _board()
	var cell := b.size.x / float(n)
	var x := int((p.x - b.position.x) / cell)
	var y := int((p.y - b.position.y) / cell)
	if x < 0 or y < 0 or x >= n or y >= n:
		return Vector2i(-1, -1)
	return Vector2i(x, y)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed or state != "play":
		return
	if _hint_rect.has_area() and _hint_rect.has_point(pos):
		_use_hint()
		return
	var c := _cell_at(pos)
	if c.x >= 0:
		cursor = c
		kb_active = false
		_rotate(c.x, c.y)


func _move_cursor(dx: int, dy: int) -> void:
	kb_active = true
	cursor = Vector2i(clampi(cursor.x + dx, 0, n - 1), clampi(cursor.y + dy, 0, n - 1))
	Audio.sfx("hover", -14.0)


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	match key:
		KEY_LEFT, KEY_A:
			_move_cursor(-1, 0)
		KEY_RIGHT, KEY_D:
			_move_cursor(1, 0)
		KEY_UP, KEY_W:
			_move_cursor(0, -1)
		KEY_DOWN, KEY_S:
			_move_cursor(0, 1)
		KEY_SPACE, KEY_ENTER, KEY_KP_ENTER:
			_rotate(cursor.x, cursor.y)
		KEY_H, KEY_G:
			_use_hint()


# ------------------------------------------------------------------ vẽ

func _text_right(x_right: float, y: float, s: String, fsize: int, color: Color, weight := "bold") -> void:
	var f := UiKit.font(weight)
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x
	draw_string(f, Vector2(x_right - w, y), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, color)


func _draw_valve(center: Vector2, cell: float, i: int, wet: bool) -> void:
	var dv: Vector2 = DIRV[int(vdirs[i])]
	var perp := Vector2(-dv.y, dv.x)
	var r := cell * 0.23
	draw_circle(center, r + 2.0, Color(0.03, 0.03, 0.06, 0.85))
	draw_circle(center, r, Color(0.16, 0.13, 0.06, 0.95))
	var ring_col := C_VALVE.lightened(0.35) if wet else C_VALVE
	draw_arc(center, r, 0.0, TAU, 20, ring_col, 2.0, true)
	var tip := center + dv * (r * 0.75)
	var b1 := center - dv * (r * 0.3) + perp * (r * 0.58)
	var b2 := center - dv * (r * 0.3) - perp * (r * 0.58)
	draw_colored_polygon(PackedVector2Array([tip, b1, b2]), ring_col)


func _draw_leak(center: Vector2, cell: float, leaking: bool, x: int, y: int) -> void:
	var r := cell * 0.23
	draw_circle(center, r + 2.0, Color(0.05, 0.02, 0.03, 0.85))
	draw_circle(center, r, Color(0.2, 0.07, 0.08, 0.95))
	var ring_col := C_LEAK.lightened(0.25) if leaking else C_LEAK
	draw_arc(center, r, 0.0, TAU, 20, ring_col, 2.0, true)
	var p0 := center + Vector2(-r * 0.55, -r * 0.1)
	var p1 := center + Vector2(-r * 0.05, r * 0.12)
	var p2 := center + Vector2(r * 0.12, -r * 0.38)
	var p3 := center + Vector2(r * 0.55, -r * 0.15)
	draw_line(p0, p1, ring_col, 2.0, true)
	draw_line(p1, p2, ring_col, 2.0, true)
	draw_line(p2, p3, ring_col, 2.0, true)
	if leaking:
		for d in 4:
			var dv: Vector2 = DIRV[d]
			var ph := fposmod(pulse * 2.2 + float(d) * 0.25 + float(x + y) * 0.13, 1.0)
			var p := center + dv * (r + ph * cell * 0.3)
			draw_circle(p, 3.2 * (1.0 - ph * 0.5), Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.85 * (1.0 - ph)))


func _draw_terminals(b: Rect2, cell: float) -> void:
	var ry := b.position.y + (float(n >> 1) + 0.5) * cell
	var sx := b.position.x
	var gx := b.end.x
	# Bình nguồn bên trái có mực nước dao động và bong bóng.
	var sr := Rect2(sx - 30.0, ry - 17.0, 26.0, 34.0)
	draw_rect(sr, Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.18))
	var lvl := 8.0 + 3.0 * sin(pulse * 3.0)
	draw_rect(Rect2(sr.position.x + 2.0, sr.end.y - 2.0 - lvl, sr.size.x - 4.0, lvl), Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.75))
	draw_rect(sr, C_WATER, false, 2.0)
	for j in 3:
		var ph := fposmod(pulse * 0.85 + float(j) * 0.37, 1.0)
		draw_circle(Vector2(sr.position.x + 6.0 + float(j) * 7.0, sr.end.y - 6.0 - ph * 22.0), 2.0 * (1.0 - ph * 0.4), Color(1, 1, 1, 0.65 * (1.0 - ph)))
	# Van đích bên phải, sáng rực khi nước tới.
	var done := flow[_cell(n - 1, n >> 1)] == 1
	var gr := Rect2(gx + 4.0, ry - 17.0, 26.0, 34.0)
	if done:
		glow_circle(gr.get_center(), 26.0 + 3.0 * sin(pulse * 6.0), Color(C_OK.r, C_OK.g, C_OK.b, 0.45))
	draw_rect(gr, Color(C_OK.r, C_OK.g, C_OK.b, 0.82) if done else Color(C_OK.r, C_OK.g, C_OK.b, 0.18))
	draw_rect(gr, C_OK, false, 2.0)
	var ax := gr.end.x + 4.0
	draw_line(Vector2(ax, ry), Vector2(ax + 12.0, ry), C_OK, 3.0, true)
	draw_line(Vector2(ax + 12.0, ry), Vector2(ax + 6.0, ry - 5.0), C_OK, 3.0, true)
	draw_line(Vector2(ax + 12.0, ry), Vector2(ax + 6.0, ry + 5.0), C_OK, 3.0, true)


func _draw_life_drop(pos: Vector2, on: bool) -> void:
	if on:
		var tip := pos + Vector2(0.0, -14.0)
		draw_colored_polygon(PackedVector2Array([tip, pos + Vector2(-7.0, -3.0), pos + Vector2(7.0, -3.0)]), C_WATER)
		draw_circle(pos, 8.0, C_WATER)
		draw_circle(pos + Vector2(-2.5, -2.0), 2.2, Color(1, 1, 1, 0.65))
	else:
		draw_circle(pos, 8.0, Color(1, 1, 1, 0.1))
		draw_arc(pos, 8.0, 0.0, TAU, 16, Color(1, 1, 1, 0.2), 1.5, true)


func _draw_hud(b: Rect2, _cell_px: float) -> void:
	var bx := b.position.x
	var by := b.position.y
	var sec := int(ceil(maxf(time_left, 0.0)))
	var frac := clampf(time_left / maxf(level_time, 0.01), 0.0, 1.0)
	var time_col := C_WATER.lightened(0.25)
	if frac < 0.25:
		time_col = C_LEAK.lerp(Color(1, 1, 1), 0.25 + 0.25 * sin(pulse * 9.0))
	elif frac < 0.5:
		time_col = C_VALVE
	# Hàng chữ ngay trên bàn.
	if b.position.x >= 176.0:
		text_at(Vector2(bx, by - 30.0), "MÀN %d · %d×%d" % [level, n, n], 20, accent.lightened(0.25))
	else:
		text_at(Vector2(bx, by - 30.0), "M%d · LƯỢT %d/%d" % [level, moves_left, moves_total], 17, accent.lightened(0.25))
	_text_right(b.end.x, by - 30.0, "CÒN %d GIÂY" % sec, 20, time_col)
	# Thanh thời gian.
	draw_style_box(_bar_bg, Rect2(bx, by - 17.0, b.size.x, 9.0))
	var fw := b.size.x * frac
	if fw > 4.0:
		_bar_fill.bg_color = Color(time_col.r, time_col.g, time_col.b, 0.92)
		_bar_fill.border_color = Color(1, 1, 1, 0.25)
		draw_style_box(_bar_fill, Rect2(bx, by - 17.0, fw, 9.0))

	if b.position.x >= 176.0:
		# Cột trái: lượt xoay, tối ưu, mạng.
		var lx := maxf(28.0, bx - 204.0)
		var ly := by + 12.0
		text_at(Vector2(lx, ly), "LƯỢT XOAY", 13, UiKit.C_MUTED)
		var move_col := Color(0.72, 0.96, 0.82) if moves_left > 0 else C_LEAK
		text_at(Vector2(lx, ly + 36.0), "%d/%d" % [moves_left, moves_total], 28, move_col)
		text_at(Vector2(lx, ly + 62.0), "TỐI ƯU %d LƯỢT" % par, 12, UiKit.C_MUTED)
		text_at(Vector2(lx, ly + 106.0), "MẠNG", 13, UiKit.C_MUTED)
		for k in 3:
			_draw_life_drop(Vector2(lx + 12.0 + float(k) * 28.0, ly + 132.0), k < lives)

		# Cột phải: nút gợi ý + chú giải ô đặc biệt.
		var rx := minf(b.end.x + 24.0, size.x - 182.0)
		var ry := by + 4.0
		_hint_rect = Rect2(rx, ry, 160.0, 46.0)
		var usable := hints_left > 0
		draw_style_box(_hint_on if usable else _hint_off, _hint_rect)
		text_center(Vector2(rx + 80.0, ry + 23.0), "GỢI Ý ×%d  [H]" % hints_left, 16, accent.lightened(0.3) if usable else UiKit.C_MUTED)
		var gy := ry + 82.0
		if has_valve:
			draw_circle(Vector2(rx + 11.0, gy - 5.0), 8.0, Color(0.16, 0.13, 0.06, 0.95))
			draw_arc(Vector2(rx + 11.0, gy - 5.0), 8.0, 0.0, TAU, 16, C_VALVE, 2.0, true)
			draw_line(Vector2(rx + 7.0, gy - 5.0), Vector2(rx + 15.0, gy - 5.0), C_VALVE, 2.5, true)
			draw_line(Vector2(rx + 15.0, gy - 5.0), Vector2(rx + 11.5, gy - 8.5), C_VALVE, 2.5, true)
			draw_line(Vector2(rx + 15.0, gy - 5.0), Vector2(rx + 11.5, gy - 1.5), C_VALVE, 2.5, true)
			text_at(Vector2(rx + 26.0, gy), "Van một chiều", 13, UiKit.C_MUTED)
			gy += 24.0
		if has_leak:
			draw_circle(Vector2(rx + 11.0, gy - 5.0), 8.0, Color(0.2, 0.07, 0.08, 0.95))
			draw_arc(Vector2(rx + 11.0, gy - 5.0), 8.0, 0.0, TAU, 16, C_LEAK, 2.0, true)
			draw_line(Vector2(rx + 7.0, gy - 5.0), Vector2(rx + 11.0, gy - 3.0), C_LEAK, 2.0, true)
			draw_line(Vector2(rx + 11.0, gy - 3.0), Vector2(rx + 15.0, gy - 7.0), C_LEAK, 2.0, true)
			text_at(Vector2(rx + 26.0, gy), "Ống rò rỉ (tắc)", 13, UiKit.C_MUTED)
	else:
		_hint_rect = Rect2(b.end.x + 2.0, by + 2.0, 60.0, 30.0)
		var usable2 := hints_left > 0
		draw_style_box(_hint_on if usable2 else _hint_off, _hint_rect)
		text_center(Vector2(_hint_rect.position.x + 30.0, _hint_rect.position.y + 15.0), "H×%d" % hints_left, 14, accent.lightened(0.3) if usable2 else UiKit.C_MUTED)


func _draw_toast(b: Rect2) -> void:
	var a := clampf(toast_t * 2.5, 0.0, 1.0)
	var f := UiKit.font("bold")
	var tw := f.get_string_size(toast, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
	var w := tw + 44.0
	var h := 40.0
	var r := Rect2(b.get_center().x - w * 0.5, b.get_center().y - h * 0.5, w, h)
	_toast_style.bg_color = Color(0.03, 0.045, 0.09, 0.88 * a)
	_toast_style.border_color = Color(toast_col.r, toast_col.g, toast_col.b, 0.7 * a)
	draw_style_box(_toast_style, r)
	text_center(Vector2(r.get_center().x, r.get_center().y), toast, 20, Color(toast_col.r, toast_col.g, toast_col.b, a))


func _game_draw() -> void:
	_ensure_styles()
	var b := _board()
	var bpos := b.position
	var cell := b.size.x / float(n)
	# Nền bàn.
	var frame := Rect2(bpos - Vector2(10.0, 10.0), b.size + Vector2(20.0, 20.0))
	draw_rect(frame, Color(0.035, 0.05, 0.095, 0.6))
	draw_rect(frame, Color(accent.r, accent.g, accent.b, 0.16), false, 2.0)

	var half := cell * 0.5
	var lw := clampf(cell * 0.15, 7.0, 15.0)
	var jr := lw * 0.62
	var grid_off := Vector2(3.0, 3.0)
	var grid_sz := Vector2(cell - 6.0, cell - 6.0)
	for y in n:
		for x in n:
			var i := y * n + x
			var px := bpos.x + float(x) * cell
			var py := bpos.y + float(y) * cell
			var rect := Rect2(px + grid_off.x, py + grid_off.y, grid_sz.x, grid_sz.y)
			var kind := int(kinds[i])
			draw_rect(rect, Color(1, 1, 1, 0.04))
			if kind == 1:
				draw_rect(rect, Color(C_VALVE.r, C_VALVE.g, C_VALVE.b, 0.08))
			elif kind == 2:
				draw_rect(rect, Color(0.75, 0.2, 0.2, 0.12))
			draw_rect(rect, Color(1, 1, 1, 0.05), false, 1.0)
			var center := Vector2(px + half, py + half)
			var c := int(conns[i])
			var fl := int(flow[i])
			var wet := fl != 0
			var body := C_WATER if wet else C_PIPE_DRY
			for d in 4:
				if (c & int(BITS[d])) == 0:
					continue
				var dv: Vector2 = DIRV[d]
				var edge := center + dv * half
				draw_line(center, edge, Color(0.01, 0.02, 0.05, 0.55), lw + 6.0, true)
				draw_line(center, edge, body, lw, true)
				if wet:
					draw_line(center.lerp(edge, 0.12), center.lerp(edge, 0.88), Color(C_WATER_HI.r, C_WATER_HI.g, C_WATER_HI.b, 0.32), lw * 0.26, true)
					var ph := fposmod(pulse * 1.35 + float((x * 3 + y * 5 + d) % 7) * 0.17, 1.0)
					draw_circle(center.lerp(edge, ph), lw * 0.27, Color(C_WATER_HI.r, C_WATER_HI.g, C_WATER_HI.b, 0.85))
					draw_circle(center.lerp(edge, fposmod(ph + 0.5, 1.0)), lw * 0.19, Color(1, 1, 1, 0.45))
				else:
					draw_line(center.lerp(edge, 0.2), center.lerp(edge, 0.8), Color(1, 1, 1, 0.1), lw * 0.25, true)
			# Khớp nối ở tâm ô.
			draw_circle(center, jr + 3.0, Color(0.01, 0.02, 0.05, 0.55))
			draw_circle(center, jr, body)
			if wet:
				glow_circle(center, cell * 0.3, Color(C_WATER.r, C_WATER.g, C_WATER.b, 0.2 + 0.1 * sin(pulse * 5.0 + float(x + y))))
			if kind == 1:
				_draw_valve(center, cell, i, wet)
			elif kind == 2:
				_draw_leak(center, cell, fl == 2, x, y)
			elif wet and fl == 1 and ((x + y) & 1) == 0:
				# Bong bóng nhỏ nổi quanh mối nối đang có nước.
				var bt := fposmod(pulse * 0.7 + float(x * 3 + y) * 0.19, 1.0)
				draw_circle(center + Vector2(sin(pulse * 2.0 + float(y)) * 5.0, -half * 0.35 - bt * half * 0.5), 2.2 * (1.0 - bt * 0.5), Color(1, 1, 1, 0.35 * (1.0 - bt)))

	_draw_terminals(b, cell)

	# Ô gợi ý vừa xoay.
	if hint_t > 0.0 and hint_i >= 0:
		var hx := float(hint_i % n)
		@warning_ignore("integer_division")
		var hy := float(hint_i / n)
		var hr := Rect2(bpos.x + hx * cell + 3.0, bpos.y + hy * cell + 3.0, cell - 6.0, cell - 6.0)
		var ha := clampf(hint_t, 0.0, 1.0)
		draw_rect(hr, Color(C_OK.r, C_OK.g, C_OK.b, 0.3 * ha), false, 3.0)

	# Con trỏ bàn phím.
	if kb_active:
		var cr := Rect2(bpos.x + float(cursor.x) * cell + 2.0, bpos.y + float(cursor.y) * cell + 2.0, cell - 4.0, cell - 4.0)
		var ca := 0.55 + 0.35 * sin(pulse * 6.0)
		draw_rect(cr, Color(accent.r, accent.g, accent.b, ca), false, 3.0)

	_draw_hud(b, cell)
	if toast_t > 0.0:
		_draw_toast(b)
