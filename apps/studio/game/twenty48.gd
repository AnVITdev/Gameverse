extends ArcadeGame
## 2048: ghép các ô cùng số để đạt 2048.

const N := 4

var grid: Array = []
var score_target := 2048
var pulse := 0.0


func _init() -> void:
	game_id = "twenty48"
	game_title = "2048"
	accent = Color(0.9, 0.75, 0.4)
	hint = "Mũi tên để trượt · Ghép số cùng giá trị"


func _game_reset() -> void:
	grid.clear()
	for _i in N * N:
		grid.append(0)
	_spawn_tile()
	_spawn_tile()
	pulse = 0.0
	show_tutorial("Dùng phím mũi tên. Ghép ô cùng số. ESC tạm dừng.")


func _spawn_tile() -> void:
	var empties: Array[int] = []
	for i in grid.size():
		if int(grid[i]) == 0:
			empties.append(i)
	if empties.is_empty():
		return
	var idx: int = empties[_rng.randi_range(0, empties.size() - 1)]
	grid[idx] = 2 if _rng.randf() < 0.9 else 4


func _move(dir: Vector2i) -> bool:
	var changed := false
	if dir.x != 0:
		for r in N:
			var line: Array = []
			for c in N:
				var i := r * N + (c if dir.x > 0 else (N - 1 - c))
				line.append(grid[i])
			var res := _compress_line(line)
			for c in N:
				var i := r * N + (c if dir.x > 0 else (N - 1 - c))
				if grid[i] != res[c]:
					changed = true
				grid[i] = res[c]
	elif dir.y != 0:
		for c in N:
			var line: Array = []
			for r in N:
				var i := (r if dir.y > 0 else (N - 1 - r)) * N + c
				line.append(grid[i])
			var res := _compress_line(line)
			for r in N:
				var i := (r if dir.y > 0 else (N - 1 - r)) * N + c
				if grid[i] != res[r]:
					changed = true
				grid[i] = res[r]
	if changed:
		_spawn_tile()
		Audio.sfx("place", -8.0)
		_check_game_over()
	return changed


func _compress_line(line: Array) -> Array:
	var vals: Array = []
	for v in line:
		if int(v) != 0:
			vals.append(v)
	var out: Array = []
	var i := 0
	while i < vals.size():
		if i + 1 < vals.size() and int(vals[i]) == int(vals[i + 1]):
			var nv := int(vals[i]) * 2
			out.append(nv)
			add_score(nv)
			i += 2
		else:
			out.append(vals[i])
			i += 1
	while out.size() < N:
		out.append(0)
	return out


func _check_game_over() -> void:
	for i in grid.size():
		if int(grid[i]) == 0:
			return
	for r in N:
		for c in N:
			var v := int(grid[r * N + c])
			if c + 1 < N and int(grid[r * N + c + 1]) == v:
				return
			if r + 1 < N and int(grid[(r + 1) * N + c]) == v:
				return
	# thua
	finish("Hết nước đi · Điểm %d" % score)


func _game_tick(delta: float) -> void:
	pulse += delta
	for i in grid.size():
		if int(grid[i]) >= score_target:
			finish("Đạt 2048! · Điểm %d" % score)
			return


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_LEFT:
		_move(Vector2i(-1, 0))
	elif key == KEY_RIGHT:
		_move(Vector2i(1, 0))
	elif key == KEY_UP:
		_move(Vector2i(0, -1))
	elif key == KEY_DOWN:
		_move(Vector2i(0, 1))


func _game_tap(pos: Vector2, pressed: bool) -> void:
	# chạm đơn giản: vuốt theo hướng gần nhất so với tâm
	if not pressed:
		return
	var b := _board()
	var c := b.get_center()
	var d := pos - c
	if absf(d.x) > absf(d.y):
		_move(Vector2i(1 if d.x > 0 else -1, 0))
	else:
		_move(Vector2i(0, 1 if d.y > 0 else -1))


func _board() -> Rect2:
	var side := minf(size.x - 220.0, size.y - 180.0)
	side = floorf(side / N) * N
	return Rect2((size.x - side) * 0.5, 118.0 + maxf((size.y - 200.0 - side) * 0.5, 0.0), side, side)


func _game_draw() -> void:
	var b := _board()
	var cell := b.size.x / N
	for y in N:
		for x in N:
			var p := Rect2(b.position.x + x * cell + 4.0, b.position.y + y * cell + 4.0, cell - 8.0, cell - 8.0)
			var v := int(grid[y * N + x])
			var col := Color(0.12, 0.14, 0.22) if v == 0 else Color.from_hsv(log(float(v)) / log(2.0) * 0.08, 0.5, 0.9)
			draw_rect(p, col)
			if v != 0:
				text_center(p.get_center(), str(v), int(cell * 0.4), Color(0.1, 0.1, 0.15))
	text_at(Vector2(b.position.x, b.position.y - 24.0), "ĐIỂM %s" % UiKit.format_number(score), 20, accent.lightened(0.3))
