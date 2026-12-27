extends ArcadeGame
## NGỌC PHÁCH: đổi hai ô kề, ghép 3+ cùng màu nổ, ghép 4 ra ngọc tia, ghép 5 ra ngọc cầu vồng.
## Đạt mục tiêu điểm trong số lượt cho phép để thắng; độ khó đổi số màu, số lượt và mục tiêu.

const COLS := 8
const ROWS := 8
const N := COLS * ROWS
const RAINBOW := 6  # giá trị ô cho ngọc cầu vồng; 0..5 là 6 màu thường
const GEMS: Array[Color] = [
	Color(0.98, 0.36, 0.45),
	Color(0.36, 0.84, 1.0),
	Color(0.46, 0.94, 0.55),
	Color(1.0, 0.82, 0.36),
	Color(0.72, 0.55, 1.0),
	Color(1.0, 0.6, 0.3),
]
const DIFFS: Array[Dictionary] = [
	{"name": "DỄ", "colors": 5, "moves": 30, "target": 2200},
	{"name": "THƯỜNG", "colors": 6, "moves": 26, "target": 3500},
	{"name": "KHÓ", "colors": 6, "moves": 22, "target": 5200},
]
const TUTORIAL := "Đổi hai ô kề nhau để ghép 3+ cùng màu.\nGhép 4 ô thẳng hàng tạo NGỌC TIA (phá cả hàng hoặc cột).\nGhép 5 ô thẳng hàng tạo NGỌC CẦU VỒNG (phá sạch một màu).\nĐạt mục tiêu điểm trước khi hết lượt để thắng!\nĐổi độ khó sẽ bắt đầu ván mới."

var grid: Array = []
var spec: Array = []  # 0 thường, 1 tia hàng, 2 tia cột, 3 cầu vồng
var sel := Vector2i(4, 4)
var moves := 26
var target := 3500
var color_count := 6
var pulse := 0.0
var denied := 0.0
var cascade := 0
var banner_text := ""
var banner_t := 0.0
var idle := 0.0
var hint_pair: Array = []
var flash_a := -1
var flash_b := -1
var flash_t := 0.0
var spawn_cells: Array = []
var _mark: Array = []
var _queued: Array = []
var _runs: Array = []
var _hint_text := ""
# bộ nhớ đệm bố cục bàn (chỉ tính lại khi đổi kích thước cửa sổ)
var _lay_size := Vector2.ZERO
var _lay_board := Rect2()
var _lay_cell := 0.0
var _lay_rects: Array = []


func _init() -> void:
	game_id = "match3"
	game_title = "NGỌC PHÁCH"
	accent = Color(0.98, 0.4, 0.62)
	hint = "Ghép 3+ cùng màu · Ghép 4 = ngọc tia · Ghép 5 = ngọc cầu vồng"


func set_difficulty(d: int) -> void:
	var nd := clampi(d, 0, 2)
	var changed := nd != difficulty
	super.set_difficulty(nd)
	# đổi độ khó giữa ván thì bắt đầu ván mới theo độ khó đó
	if changed and is_node_ready() and state == "play":
		start_round()


func _game_reset() -> void:
	var cfg: Dictionary = DIFFS[difficulty]
	color_count = int(cfg["colors"])
	moves = int(cfg["moves"])
	target = int(cfg["target"])
	_mark.resize(N)
	_queued.resize(N)
	_mark.fill(false)
	_queued.fill(false)
	grid.resize(N)
	spec.resize(N)
	for i in N:
		spec[i] = 0
	for y in ROWS:
		for x in COLS:
			grid[y * COLS + x] = _safe_color(x, y)
	_resolve(false)
	_ensure_move()
	_update_layout()
	sel = Vector2i(COLS / 2, ROWS / 2)
	pulse = 0.0
	denied = 0.0
	cascade = 0
	banner_t = 0.0
	flash_t = 0.0
	flash_a = -1
	flash_b = -1
	idle = 0.0
	hint_pair.clear()
	spawn_cells.clear()
	_refresh_hint()


func _game_tick(delta: float) -> void:
	pulse += delta
	_update_layout()
	if not tutorial_shown:
		show_tutorial(TUTORIAL)
		return
	if hint != _hint_text:
		hint = _hint_text
	if denied > 0.0:
		denied = maxf(0.0, denied - delta)
	if banner_t > 0.0:
		banner_t = maxf(0.0, banner_t - delta)
	if flash_t > 0.0:
		flash_t = maxf(0.0, flash_t - delta)
	if not spawn_cells.is_empty():
		var k := spawn_cells.size() - 1
		while k >= 0:
			spawn_cells[k]["t"] = float(spawn_cells[k]["t"]) - delta
			if float(spawn_cells[k]["t"]) <= 0.0:
				spawn_cells.remove_at(k)
			k -= 1
	idle += delta
	if idle >= 4.0 and hint_pair.is_empty():
		idle = 0.0
		hint_pair = _find_move()


func _refresh_hint() -> void:
	_hint_text = "Mục tiêu %s điểm trong %d lượt · %s · Ghép 4 = tia, ghép 5 = cầu vồng" % [
		UiKit.format_number(target), moves, str(DIFFS[difficulty]["name"])
	]
	hint = _hint_text


func _safe_color(x: int, y: int) -> int:
	for _i in 30:
		var c := _rng.randi_range(0, color_count - 1)
		if x >= 2 and int(grid[y * COLS + x - 1]) == c and int(grid[y * COLS + x - 2]) == c:
			continue
		if y >= 2 and int(grid[(y - 1) * COLS + x]) == c and int(grid[(y - 2) * COLS + x]) == c:
			continue
		return c
	return _rng.randi_range(0, color_count - 1)


func _swap_idx(a: int, b: int) -> void:
	var t = grid[a]
	grid[a] = grid[b]
	grid[b] = t
	var s = spec[a]
	spec[a] = spec[b]
	spec[b] = s


func _swap(a: Vector2i, b: Vector2i) -> void:
	_swap_idx(a.y * COLS + a.x, b.y * COLS + b.x)


## Quét toàn bàn, điền _mark và danh sách nhóm _runs (dùng lại mảng, không cấp phát mới mỗi bước).
func _scan_matches() -> void:
	_runs.clear()
	_mark.fill(false)
	for y in ROWS:
		var x := 0
		while x < COLS:
			var base := y * COLS + x
			var c := int(grid[base])
			var run := 1
			if c >= 0 and c < RAINBOW:
				while x + run < COLS and int(grid[base + run]) == c:
					run += 1
			if run >= 3:
				var cells: Array = []
				for k in run:
					var idx := base + k
					cells.append(idx)
					_mark[idx] = true
				_runs.append({"cells": cells, "horiz": true, "len": run, "color": c})
			x += maxi(run, 1)
	for x in COLS:
		var y2 := 0
		while y2 < ROWS:
			var base2 := y2 * COLS + x
			var c2 := int(grid[base2])
			var run2 := 1
			if c2 >= 0 and c2 < RAINBOW:
				while y2 + run2 < ROWS and int(grid[base2 + run2 * COLS]) == c2:
					run2 += 1
			if run2 >= 3:
				var cells2: Array = []
				for k in run2:
					var idx2 := base2 + k * COLS
					cells2.append(idx2)
					_mark[idx2] = true
				_runs.append({"cells": cells2, "horiz": false, "len": run2, "color": c2})
			y2 += maxi(run2, 1)


## Kiểm tra nhanh một ô có nằm trong hàng/cột 3+ cùng màu không (chỉ quét hàng & cột của ô đó).
func _match_at(idx: int) -> bool:
	var c := int(grid[idx])
	if c < 0 or c >= RAINBOW:
		return false
	var x := idx % COLS
	var y := idx / COLS
	var cnt := 1
	var k := x - 1
	while k >= 0 and int(grid[y * COLS + k]) == c:
		cnt += 1
		k -= 1
	k = x + 1
	while k < COLS and int(grid[y * COLS + k]) == c:
		cnt += 1
		k += 1
	if cnt >= 3:
		return true
	cnt = 1
	var ky := y - 1
	while ky >= 0 and int(grid[ky * COLS + x]) == c:
		cnt += 1
		ky -= 1
	ky = y + 1
	while ky < ROWS and int(grid[ky * COLS + x]) == c:
		cnt += 1
		ky += 1
	return cnt >= 3


## Tìm một nước đi hợp lệ: trả về [ô a, ô b] hoặc [] nếu bí.
func _find_move() -> Array:
	for i in N:
		if int(spec[i]) != 0:
			var x0 := i % COLS
			var nb := i + 1 if x0 + 1 < COLS else i - 1
			return [i, nb]
	for y in ROWS:
		for x in COLS:
			var a := y * COLS + x
			if x + 1 < COLS:
				_swap_idx(a, a + 1)
				var ok := _match_at(a) or _match_at(a + 1)
				_swap_idx(a, a + 1)
				if ok:
					return [a, a + 1]
			if y + 1 < ROWS:
				_swap_idx(a, a + COLS)
				var ok2 := _match_at(a) or _match_at(a + COLS)
				_swap_idx(a, a + COLS)
				if ok2:
					return [a, a + COLS]
	return []


func _has_move() -> bool:
	return not _find_move().is_empty()


func _ensure_move() -> void:
	var guard := 0
	while guard < 30:
		guard += 1
		if _has_move():
			return
		# bàn bí: xáo trộn lại toàn bộ ngọc (bỏ ngọc đặc biệt cũ)
		for i in N:
			spec[i] = 0
		for y in ROWS:
			for x in COLS:
				grid[y * COLS + x] = _safe_color(x, y)
		_resolve(false)
	hint_pair.clear()


## Gộp ngọc rơi xuống và sinh ngọc mới từ trên; dời cả ngọc đặc biệt. Không cấp phát mảng phụ.
func _collapse() -> void:
	for x in COLS:
		var write := ROWS - 1
		for y in range(ROWS - 1, -1, -1):
			var idx := y * COLS + x
			var v := int(grid[idx])
			if v >= 0:
				if write != y:
					var dst := write * COLS + x
					grid[dst] = v
					spec[dst] = int(spec[idx])
				write -= 1
		while write >= 0:
			var idx2 := write * COLS + x
			grid[idx2] = _rng.randi_range(0, color_count - 1)
			spec[idx2] = 0
			write -= 1


func _touch(idx: int, queue: Array) -> void:
	if not _mark[idx]:
		_mark[idx] = true
	if int(spec[idx]) != 0 and not _queued[idx]:
		_queued[idx] = true
		queue.append(idx)


func _resolve(award: bool, forced: Array = [], focus: Array = [], rainbow_color: int = -1) -> int:
	var total := 0
	var steps := 0
	var step_forced := forced
	var rainbow_pick := rainbow_color
	var guard := 0
	while guard < 60:
		guard += 1
		_scan_matches()
		if _runs.is_empty() and step_forced.is_empty():
			break
		steps += 1
		for idx in step_forced:
			_mark[int(idx)] = true
		# chọn ô đặt ngọc đặc biệt từ các nhóm 4+
		var anchors := {}
		if award:
			for r in _runs:
				var ln: int = int(r["len"])
				if ln < 4:
					continue
				var cells: Array = r["cells"]
				var anchor := -1
				for ci in cells:
					if int(spec[int(ci)]) == 0 and focus.has(int(ci)):
						anchor = int(ci)
						break
				if anchor < 0:
					var mid := int(cells[ln / 2])
					if int(spec[mid]) == 0:
						anchor = mid
				if anchor < 0:
					for ci in cells:
						if int(spec[int(ci)]) == 0:
							anchor = int(ci)
							break
				if anchor < 0 or anchors.has(anchor):
					continue
				var ns := 3 if ln >= 5 else (1 if bool(r["horiz"]) else 2)
				var nv := RAINBOW if ns == 3 else int(r["color"])
				anchors[anchor] = [nv, ns]
		# màu mà ngọc cầu vồng sẽ phá
		var rb := rainbow_pick
		if rb >= 0 and rb >= color_count:
			rb = -1
		if rb == -1:
			if not _runs.is_empty():
				rb = int(_runs[0]["color"])
			else:
				rb = _rng.randi_range(0, color_count - 1)
		# lan truyền hiệu ứng ngọc đặc biệt bị phá
		_queued.fill(false)
		var queue: Array = []
		for i in N:
			if _mark[i] and int(spec[i]) != 0 and not anchors.has(i):
				_queued[i] = true
				queue.append(i)
		var activated := 0
		while not queue.is_empty():
			var qi := int(queue.pop_back())
			var s := int(spec[qi])
			if s == 0:
				continue
			activated += 1
			var px := qi % COLS
			var py := qi / COLS
			if s == 1:
				for x2 in COLS:
					_touch(py * COLS + x2, queue)
			elif s == 2:
				for y2 in ROWS:
					_touch(y2 * COLS + px, queue)
			elif s == 3:
				if rb == -2:
					for k in N:
						_touch(k, queue)
				else:
					for k in N:
						if int(grid[k]) == rb:
							_touch(k, queue)
		# thu thập ô bị phá của riêng bước này
		var cleared: Array = []
		var removed := 0
		for i in N:
			if _mark[i] and not anchors.has(i):
				removed += 1
				if award:
					cleared.append(i)
		total += removed
		if removed == 0 and anchors.is_empty():
			break
		if award:
			cascade = steps
			var made := anchors.size()
			var pts := removed * 10 * cascade + made * 60 * cascade
			add_score(pts)
			banner_t = 1.1
			banner_text = ("CHUỖI x%d  +%s" % [cascade, UiKit.format_number(pts)]) if cascade > 1 else ("+%s" % UiKit.format_number(pts))
			_fx_step(cleared, activated, anchors, cascade)
		# xoá ngọc
		for i in N:
			if _mark[i] and not anchors.has(i):
				grid[i] = -1
				spec[i] = 0
		# biến ô neo thành ngọc đặc biệt
		for a_key in anchors:
			var ai := int(a_key)
			var info: Array = anchors[a_key]
			grid[ai] = int(info[0])
			spec[ai] = int(info[1])
			if award:
				spawn_cells.append({"i": ai, "t": 0.6})
		_collapse()
		step_forced = []
		rainbow_pick = -1
	if not award:
		cascade = 0
	return total


func _fx_step(cleared: Array, activated: int, anchors: Dictionary, cas: int) -> void:
	var cell := _lay_cell
	var origin := _lay_board.position
	var cnt := cleared.size()
	if cnt > 0:
		var bursts := mini(cnt, 14)
		var per := 4 if bursts <= 8 else 2
		for k in bursts:
			var idx := int(cleared[k * cnt / bursts])
			var v := int(grid[idx])
			var col: Color = GEMS[v] if v >= 0 and v < RAINBOW else Color(1.0, 1.0, 1.0)
			var pos := origin + Vector2((idx % COLS + 0.5) * cell, (idx / COLS + 0.5) * cell)
			spawn_particle(pos, col, per)
	var made_rainbow := false
	var made_stripe := false
	for a_key in anchors:
		var info: Array = anchors[a_key]
		if int(info[1]) == 3:
			made_rainbow = true
		else:
			made_stripe = true
	if activated > 0:
		Audio.sfx("explode", -4.0, 0.9 + minf(0.1 * float(cas), 0.5))
		shake(6.0 + 3.0 * minf(float(activated), 3.0), 0.22)
	elif made_rainbow or made_stripe:
		Audio.sfx("ring", -5.0, 1.0 + minf(0.08 * float(cas), 0.4))
		shake(3.0, 0.14)
	else:
		Audio.sfx("hit", -7.0, 1.0 + minf(0.12 * float(cas), 0.7))
	if cas >= 3:
		shake(4.0, 0.2)
	_maybe_unlock(made_rainbow, made_stripe, cas)


func _maybe_unlock(made_rainbow: bool, made_stripe: bool, cas: int) -> void:
	if made_rainbow:
		new_achievement("rainbow", "NGỌC CẦU VỒNG!\nĐổi ngọc cầu vồng với một ngọc màu để phá sạch toàn bộ màu đó.")
	elif made_stripe:
		new_achievement("stripe", "NGỌC TIA!\nGhép 4 tạo ngọc tia — ghép tiếp hoặc đổi với ô kề để phá cả hàng hoặc cột.")
	elif cas >= 4:
		new_achievement("chain4", "CHUỖI x4!\nMột nước đi làm nổ liên hoàn 4 đợt ngọc.")


func _try_swap(a: Vector2i, b: Vector2i) -> void:
	var ia := a.y * COLS + a.x
	var ib := b.y * COLS + b.x
	idle = 0.0
	hint_pair.clear()
	_swap_idx(ia, ib)
	flash_a = ia
	flash_b = ib
	flash_t = 0.35
	var sa := int(spec[ia])
	var sb := int(spec[ib])
	var forced: Array = []
	var rb_color := -1
	if sa == 3 or sb == 3:
		# ngọc cầu vồng kích hoạt ngay khi đổi
		if sa == 3:
			forced.append(ia)
			if sb == 3:
				forced.append(ib)
				rb_color = -2
			elif int(grid[ib]) < RAINBOW:
				rb_color = int(grid[ib])
		else:
			forced.append(ib)
			if int(grid[ia]) < RAINBOW:
				rb_color = int(grid[ia])
	else:
		_scan_matches()
		if _runs.is_empty():
			if sa == 1 or sa == 2 or sb == 1 or sb == 2:
				# đổi ngọc tia với ô kề cũng kích hoạt tia
				if sa == 1 or sa == 2:
					forced.append(ia)
				if sb == 1 or sb == 2:
					forced.append(ib)
			else:
				_swap_idx(ia, ib)
				denied = 0.35
				Audio.sfx("hurt", -10.0)
				shake(4.0, 0.12)
				return
	moves -= 1
	Audio.sfx("place", -4.0)
	_refresh_hint()
	_resolve(true, forced, [ia, ib], rb_color)
	_ensure_move()
	_refresh_hint()
	if score >= target:
		_end(true)
	elif moves <= 0:
		_end(false)


func _end(win: bool) -> void:
	record_stat(win)
	if win:
		if moves > 0:
			add_score(moves * 50)
		spawn_particle(_lay_board.get_center(), accent, 30)
		shake(8.0, 0.3)
		finish("Đạt mục tiêu %s điểm! Thưởng %d lượt dư" % [UiKit.format_number(target), moves])
	else:
		shake(6.0, 0.25)
		finish("Hết lượt — còn thiếu %s điểm" % UiKit.format_number(maxi(target - score, 0)))


## Tính bố cục bàn một lần cho mỗi kích thước; _game_draw và nhập liệu dùng lại Rect2 đã đệm.
func _update_layout() -> void:
	if size == _lay_size and _lay_rects.size() == N:
		return
	_lay_size = size
	var side := minf(size.x - 140.0, size.y - 230.0)
	side = floorf(maxf(side, 160.0) / COLS) * COLS
	_lay_board = Rect2((size.x - side) * 0.5, 128.0 + maxf((size.y - 260.0 - side) * 0.5, 0.0), side, side)
	_lay_cell = side / COLS
	if _lay_rects.size() != N:
		_lay_rects.resize(N)
	var pad := maxf(2.0, _lay_cell * 0.07)
	for y in ROWS:
		for x in COLS:
			_lay_rects[y * COLS + x] = Rect2(
				_lay_board.position.x + x * _lay_cell + pad,
				_lay_board.position.y + y * _lay_cell + pad,
				_lay_cell - pad * 2.0,
				_lay_cell - pad * 2.0
			)


func _board() -> Rect2:
	_update_layout()
	return _lay_board


func _cell_at(p: Vector2) -> Vector2i:
	_update_layout()
	if not _lay_board.has_point(p):
		return Vector2i(-1, -1)
	var x := int((p.x - _lay_board.position.x) / _lay_cell)
	var y := int((p.y - _lay_board.position.y) / _lay_cell)
	if x < 0 or y < 0 or x >= COLS or y >= ROWS:
		return Vector2i(-1, -1)
	return Vector2i(x, y)


func _overlay_blocks() -> bool:
	return _overlay != null and _overlay.visible


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed or _overlay_blocks():
		return
	var c := _cell_at(pos)
	if c.x < 0:
		return
	idle = 0.0
	hint_pair.clear()
	if sel.x < 0:
		sel = c
		return
	if c == sel:
		return
	var d := (c - sel).abs()
	if d.x + d.y == 1:
		var from := sel
		sel = c
		Audio.sfx("click", -12.0)
		_try_swap(from, c)
	else:
		sel = c
		Audio.sfx("click", -12.0)


func _game_key(key: int, pressed: bool) -> void:
	if not pressed or _overlay_blocks():
		return
	var old := sel
	if key == KEY_LEFT:
		sel.x = maxi(0, sel.x - 1)
	elif key == KEY_RIGHT:
		sel.x = mini(COLS - 1, sel.x + 1)
	elif key == KEY_UP:
		sel.y = maxi(0, sel.y - 1)
	elif key == KEY_DOWN:
		sel.y = mini(ROWS - 1, sel.y + 1)
	elif key == KEY_ENTER or key == KEY_SPACE:
		var target_cell := sel + Vector2i(1, 0)
		if target_cell.x >= COLS:
			target_cell = sel + Vector2i(-1, 0)
		if target_cell.x >= 0:
			_try_swap(sel, target_cell)
		return
	if sel != old:
		idle = 0.0
		hint_pair.clear()
		Audio.sfx("hover", -16.0)


func _text_right(right_x: float, baseline_y: float, s: String, fsize: int, color: Color) -> void:
	var f := UiKit.font("bold")
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x
	draw_string(f, Vector2(right_x - w, baseline_y), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, color)


func _game_draw() -> void:
	_update_layout()
	var b := _lay_board
	var cell := _lay_cell
	# nền bàn và ô cờ nhạt
	draw_rect(b.grow(6.0), Color(0.025, 0.033, 0.08, 0.78))
	draw_rect(b.grow(6.0), Color(accent.r, accent.g, accent.b, 0.5), false, 2.0)
	for y in ROWS:
		for x in COLS:
			if ((x + y) & 1) == 0:
				draw_rect(_lay_rects[y * COLS + x], Color(1.0, 1.0, 1.0, 0.03))
	var r := cell * 0.34
	var spin := pulse * 1.4
	var stripe_w := maxf(2.0, cell * 0.08)
	for y in ROWS:
		for x in COLS:
			var idx := y * COLS + x
			var v := int(grid[idx])
			if v < 0:
				continue
			var p: Rect2 = _lay_rects[idx]
			var center := p.get_center()
			var sp := int(spec[idx])
			if v == RAINBOW:
				draw_rect(p, Color(0.14, 0.12, 0.22, 0.9))
				for k in 6:
					var a0 := spin + float(k) * TAU / 6.0
					var gcol: Color = GEMS[k]
					draw_arc(center, r, a0, a0 + TAU / 6.0 + 0.05, 5, Color(gcol.r, gcol.g, gcol.b, 0.95), stripe_w * 1.3)
				glow_circle(center, r * 0.62, Color(1.0, 1.0, 1.0, 0.95))
				draw_circle(center, r * 0.3, Color(1.0, 1.0, 1.0, 0.95))
			else:
				var col: Color = GEMS[clampi(v, 0, GEMS.size() - 1)]
				draw_rect(p, Color(col.r * 0.2, col.g * 0.2, col.b * 0.28, 0.9))
				glow_circle(center, r, Color(col.r, col.g, col.b, 0.96))
				draw_arc(center, r * 1.18, 0.0, TAU, 24, Color(col.r, col.g, col.b, 0.55), 2.0)
				draw_circle(center + Vector2(-r * 0.42, -r * 0.42), maxf(1.5, r * 0.2), Color(1.0, 1.0, 1.0, 0.75))
				if sp == 1:
					draw_line(center + Vector2(-r * 0.95, 0.0), center + Vector2(r * 0.95, 0.0), Color(1.0, 1.0, 1.0, 0.95), stripe_w)
					draw_line(center + Vector2(-r * 0.45, -r * 0.38), center + Vector2(-r * 0.95, 0.0), Color(1.0, 1.0, 1.0, 0.95), stripe_w)
					draw_line(center + Vector2(r * 0.45, -r * 0.38), center + Vector2(r * 0.95, 0.0), Color(1.0, 1.0, 1.0, 0.95), stripe_w)
				elif sp == 2:
					draw_line(center + Vector2(0.0, -r * 0.95), center + Vector2(0.0, r * 0.95), Color(1.0, 1.0, 1.0, 0.95), stripe_w)
					draw_line(center + Vector2(-r * 0.38, -r * 0.45), center + Vector2(0.0, -r * 0.95), Color(1.0, 1.0, 1.0, 0.95), stripe_w)
					draw_line(center + Vector2(-r * 0.38, r * 0.45), center + Vector2(0.0, r * 0.95), Color(1.0, 1.0, 1.0, 0.95), stripe_w)
			# nháy sáng khi vừa đổi / báo ô sai
			if flash_t > 0.0 and (idx == flash_a or idx == flash_b):
				var fa := clampf(flash_t / 0.35, 0.0, 1.0)
				if denied > 0.0:
					draw_rect(p, Color(1.0, 0.28, 0.32, fa * 0.5))
				else:
					draw_rect(p, Color(1.0, 1.0, 1.0, fa * 0.42))
	# vòng sáng ngọc đặc biệt vừa tạo
	for e in spawn_cells:
		var eidx := int(e["i"])
		var et := clampf(float(e["t"]) / 0.6, 0.0, 1.0)
		var ep: Rect2 = _lay_rects[eidx]
		draw_arc(ep.get_center(), cell * (0.62 - et * 0.3), 0.0, TAU, 28, Color(1.0, 1.0, 0.85, et * 0.9), 3.0)
	# gợi ý nước đi khi treo máy
	if not hint_pair.is_empty():
		var ht := 0.5 + 0.5 * sin(pulse * 5.0)
		for hi in hint_pair:
			var hp: Rect2 = _lay_rects[int(hi)]
			draw_rect(hp.grow(2.0), Color(accent.r, accent.g, accent.b, 0.35 + ht * 0.55), false, 3.0)
	# khung chọn
	if sel.x >= 0 and sel.y >= 0:
		var st := 0.5 + 0.5 * sin(pulse * 6.0)
		var sp_rect: Rect2 = _lay_rects[sel.y * COLS + sel.x]
		draw_rect(sp_rect.grow(2.0 + st * 1.5), Color(1.0, 1.0, 1.0, 0.45 + st * 0.45), false, 3.0)
		draw_rect(sp_rect.grow(5.0 + st * 2.0), Color(accent.r, accent.g, accent.b, 0.55), false, 2.0)
	# HUD trong canvas: lượt, điểm / mục tiêu, thanh tiến độ
	var top_y := b.position.y - 34.0
	var moves_col := Color(0.85, 0.9, 1.0) if moves > 3 else Color(1.0, 0.55, 0.55)
	text_at(Vector2(b.position.x, top_y), "LƯỢT %d" % moves, 20, moves_col)
	_text_right(b.end.x, top_y, "ĐIỂM %s / %s" % [UiKit.format_number(score), UiKit.format_number(target)], 20, accent.lightened(0.3))
	var bar := Rect2(b.position.x, b.position.y - 16.0, b.size.x, 8.0)
	draw_rect(bar, Color(1.0, 1.0, 1.0, 0.1))
	var prog := clampf(float(score) / float(maxi(target, 1)), 0.0, 1.0)
	if prog > 0.0:
		draw_rect(Rect2(bar.position, Vector2(bar.size.x * prog, bar.size.y)), accent.lerp(Color(0.55, 1.0, 0.65), prog))
	if prog >= 1.0:
		draw_rect(bar.grow(2.0), Color(1.0, 1.0, 1.0, 0.8), false, 2.0)
	# thông báo chuỗi / điểm giữa bàn
	if banner_t > 0.0:
		var ba := clampf(banner_t / 1.1, 0.0, 1.0)
		var bc := b.get_center() + Vector2(0.0, -b.size.y * 0.28)
		var bw := 150.0 + float(banner_text.length()) * 6.0
		draw_rect(Rect2(bc.x - bw * 0.5, bc.y - 24.0, bw, 44.0), Color(0.03, 0.035, 0.09, 0.6 * ba))
		draw_rect(Rect2(bc.x - bw * 0.5, bc.y - 24.0, bw, 44.0), Color(accent.r, accent.g, accent.b, 0.6 * ba), false, 2.0)
		text_center(bc, banner_text, 26, Color(1.0, 0.95, 0.72, ba))
	if denied > 0.0:
		var c2 := b.get_center()
		var da := clampf(denied / 0.35, 0.0, 1.0)
		draw_rect(Rect2(c2.x - 160.0, c2.y - 24.0, 320.0, 44.0), Color(0.08, 0.02, 0.03, 0.6 * da))
		text_center(c2, "NƯỚC ĐI KHÔNG HỢP LỆ", 24, Color(1.0, 0.55, 0.55, da))
