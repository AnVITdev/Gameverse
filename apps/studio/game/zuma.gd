extends ArcadeGame
## BẮN BI MÀU: chuỗi bi chạy theo đường, bắn bi cùng màu để 3+ viên nổ.

const COLORS: Array[Color] = [
	Color(0.98, 0.36, 0.45),
	Color(0.36, 0.84, 1.0),
	Color(0.46, 0.94, 0.55),
	Color(1.0, 0.82, 0.36),
]

var path: PackedVector2Array = []
var cum: PackedFloat32Array = []
var total_len := 0.0
var balls: Array = []
var shooter := Vector2.ZERO
var aim := Vector2.ZERO
var next_color := 0
var shot_p := Vector2.ZERO
var shot_v := Vector2.ZERO
var shot_live := false
var level := 1
var speed := 26.0
var pulse := 0.0


func _init() -> void:
	game_id = "zuma"
	game_title = "BẮN BI MÀU"
	accent = Color(0.5, 0.92, 0.65)
	hint = "Ngắm bằng chuột hoặc chạm · Space hoặc chạm để bắn · Bắn 3 viên cùng màu"


func _game_reset() -> void:
	level = 1
	pulse = 0.0
	_build_level()
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _field() -> Rect2:
	var w := minf(size.x - 220.0, 1060.0)
	var h := minf(size.y - 250.0, 560.0)
	return Rect2((size.x - w) * 0.5, 122.0, w, h)


func _build_level() -> void:
	var f := _field()
	path = PackedVector2Array()
	var left := f.position.x + 120.0
	var right := f.end.x - 120.0
	var top := f.position.y + 44.0
	var mid := f.position.y + f.size.y * 0.38
	var bottom := f.position.y + f.size.y * 0.68
	path.append(Vector2(left, top))
	path.append(Vector2(right, top))
	path.append(Vector2(right, mid))
	path.append(Vector2(left, mid))
	path.append(Vector2(left, bottom))
	path.append(Vector2(right, bottom))
	cum = PackedFloat32Array()
	cum.append(0.0)
	total_len = 0.0
	for i in range(1, path.size()):
		total_len += path[i].distance_to(path[i - 1])
		cum.append(total_len)
	balls.clear()
	var gap := 27.0
	var s := -gap * 8.0
	var n := 12 + mini(level * 2, 14)
	var last_c := -1
	for i in n:
		var c := _rng.randi_range(0, COLORS.size() - 1)
		if c == last_c and _rng.randf() < 0.6:
			c = (c + 1) % COLORS.size()
		last_c = c
		balls.append({"s": s, "c": c})
		s -= gap
	speed = 20.0 + level * 7.0
	shot_live = false
	next_color = _rng.randi_range(0, COLORS.size() - 1)
	shooter = Vector2(f.get_center().x, f.end.y - 6.0)
	aim = shooter + Vector2(0, -160)
	_resolve()


func _point_at(s: float) -> Vector2:
	if total_len <= 0.0:
		return path[0]
	if s <= 0.0:
		var d := path[1] - path[0]
		return path[0] + d.normalized() * s
	if s >= total_len:
		var d2 := path[path.size() - 1] - path[path.size() - 2]
		return path[path.size() - 1] + d2.normalized() * (s - total_len)
	for i in range(1, path.size()):
		if s <= cum[i]:
			var seg := cum[i] - cum[i - 1]
			var t := (s - cum[i - 1]) / maxf(seg, 0.001)
			return path[i - 1].lerp(path[i], t)
	return path[path.size() - 1]


func _resolve() -> void:
	var sorted: Array = balls.duplicate()
	sorted.sort_custom(func(a, b): return float(a["s"]) < float(b["s"]))
	var removed := true
	while removed:
		removed = false
		var i := 0
		while i < sorted.size():
			var run := 1
			while i + run < sorted.size() and int(sorted[i + run]["c"]) == int(sorted[i]["c"]):
				run += 1
			if run >= 3:
				for k in run:
					add_score(15)
				sorted = sorted.slice(0, i) + sorted.slice(i + run, sorted.size())
				removed = true
				Audio.sfx("hit", -6.0, 1.1)
			else:
				i += run
	balls = sorted
	if balls.is_empty() and state == "play":
		add_score(150 + level * 50)
		Audio.sfx("win")
		level += 1
		_build_level()


func _fire() -> void:
	if shot_live or state != "play":
		return
	var dir := aim - shooter
	if dir.length() < 20.0:
		return
	shot_p = shooter
	shot_v = dir.normalized() * 620.0
	shot_live = true
	Audio.sfx("shoot", -6.0)


func _game_tick(delta: float) -> void:
	pulse += delta
	var f := _field()
	if balls.is_empty():
		return
	for b in balls:
		b["s"] = float(b["s"]) + speed * delta
	var top_s := -1000.0
	for b in balls:
		if float(b["s"]) > top_s:
			top_s = float(b["s"])
	if top_s >= total_len:
		finish("Bi đã tới đích")
		return
	if shot_live:
		shot_p += shot_v * delta
		var best := -1
		var best_d := 18.0
		for i in balls.size():
			var bp := _point_at(float(balls[i]["s"]))
			var d := shot_p.distance_to(bp)
			if d < best_d:
				best_d = d
				best = i
		if best >= 0:
			var s := float(balls[best]["s"]) + 2.0
			balls.append({"s": s, "c": next_color})
			shot_live = false
			Audio.sfx("place", -8.0)
			_resolve()
			next_color = _rng.randi_range(0, COLORS.size() - 1)
		elif not f.has_point(shot_p):
			shot_live = false
			next_color = _rng.randi_range(0, COLORS.size() - 1)
		else:
			var highest := 0.0
			for b in balls:
				highest = maxf(highest, float(b["s"]))
			if highest > total_len:
				shot_live = false
	if not shot_live:
		aim = aim.lerp(shooter + (aim - shooter), 1.0)
	hint = "Màn %d · Còn %d bi trên đường · Chuỗi chạy nhanh dần" % [level, balls.size()]


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	aim = pos
	_fire()


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	aim = pos


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_SPACE or key == KEY_ENTER:
		_fire()
	elif key == KEY_LEFT:
		aim.x -= 30.0
	elif key == KEY_RIGHT:
		aim.x += 30.0
	elif key == KEY_UP:
		aim.y -= 30.0
	elif key == KEY_DOWN:
		aim.y += 30.0


func _game_draw() -> void:
	var f := _field()
	draw_rect(Rect2(f.position - Vector2(10, 10), f.size + Vector2(20, 20)), Color(1, 1, 1, 0.03))
	for i in range(1, path.size()):
		draw_line(path[i - 1], path[i], Color(0.3, 0.36, 0.5, 0.55), 26.0)
		draw_line(path[i - 1], path[i], Color(0.1, 0.12, 0.2, 0.6), 20.0)
	for b in balls:
		var bp := _point_at(float(b["s"]))
		if bp.y < f.position.y - 20.0:
			continue
		var col: Color = COLORS[int(b["c"])]
		draw_circle(bp + Vector2(0, 3), 12.0, Color(0, 0, 0, 0.35))
		glow_circle(bp, 12.0, col)
	if shot_live:
		glow_circle(shot_p, 11.0, COLORS[next_color])
	var nd := (aim - shooter).normalized()
	draw_line(shooter, shooter + nd * 130.0, Color(1, 1, 1, 0.22), 3.0)
	draw_circle(shooter + Vector2(0, 10), 26.0, Color(0.1, 0.12, 0.2))
	draw_arc(shooter + Vector2(0, 10), 26.0, 0, TAU, 30, Color(0.5, 0.6, 0.8), 2.0)
	glow_circle(shooter + Vector2(0, 10), 13.0, COLORS[next_color])
	draw_line(shooter + Vector2(0, -6), shooter + Vector2(0, -26), Color(0.7, 0.8, 1.0, 0.6), 8.0)
	text_at(Vector2(f.position.x, f.position.y - 26.0), "MÀN %d" % level, 20, UiKit.C_TEXT)
	text_at(Vector2(f.end.x - 240.0, f.position.y - 26.0), "CÒN %d BI" % balls.size(), 20, accent.lightened(0.3))
