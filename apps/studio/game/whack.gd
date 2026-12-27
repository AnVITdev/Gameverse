extends ArcadeGame
## ĐẬP CHUỘT: chuột xuất hiện ngẫu nhiên, chạm để đập, bỏ lỡ thì mất điểm.

var holes: Array = []
var spawn_t := 0.0
var time_left := 30.0
var pulse := 0.0
var bomb_chance := 0.15
var golden_chance := 0.1
var time_mode := 30.0
var color_theme := 0


func _init() -> void:
	game_id = "whack"
	game_title = "ĐẬP CHUỘT"
	accent = Color(0.95, 0.6, 0.3)
	hint = "Chạm vào chuột khi xuất hiện · 30 giây"


func _game_reset() -> void:
	Audio.play_music("hub")
	holes.clear()
	for i in 9:
		holes.append({"up": false, "t": 0.0, "type": 0})
	spawn_t = 0.6
	time_left = time_mode
	pulse = 0.0
	combo = 0
	show_tutorial("Chạm chuột khi xuất hiện. T đổi thời gian 30/60s. Chuột vàng +30, bom -20. ESC tạm dừng.")


func _board() -> Rect2:
	var side := minf(size.x - 220.0, size.y - 180.0)
	return Rect2((size.x - side) * 0.5, 118.0 + maxf((size.y - 200.0 - side) * 0.5, 0.0), side, side)


func _game_tick(delta: float) -> void:
	pulse += delta
	time_left -= delta
	if time_left <= 0.0:
		finish("Hết giờ · Điểm %d" % score)
		return
	spawn_t -= delta
	if spawn_t <= 0.0:
		var i := _rng.randi_range(0, holes.size() - 1)
		if not bool(holes[i]["up"]):
			holes[i]["up"] = true
			holes[i]["t"] = _rng.randf_range(0.5, 1.1)
			var r := _rng.randf()
			if r < golden_chance:
				holes[i]["type"] = 2
			elif r < golden_chance + bomb_chance:
				holes[i]["type"] = 1
			else:
				holes[i]["type"] = 0
		spawn_t = _rng.randf_range(0.3, 0.65)
	for h in holes:
		if bool(h["up"]):
			h["t"] = float(h["t"]) - delta
			if float(h["t"]) <= 0.0:
				h["up"] = false
				if int(h["type"]) != 1:
					add_score(-3)
					combo = 0
	hint = "Điểm %s · Thời gian %d · Combo x%d" % [UiKit.format_number(score), int(time_left), combo]


func _cell_at(p: Vector2) -> int:
	var b := _board()
	var cell := b.size.x / 3.0
	var x := int((p.x - b.position.x) / cell)
	var y := int((p.y - b.position.y) / cell)
	if x < 0 or y < 0 or x >= 3 or y >= 3:
		return -1
	return y * 3 + x


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	var idx := _cell_at(pos)
	if idx < 0:
		return
	var h: Dictionary = holes[idx]
	if bool(h["up"]):
		h["up"] = false
		var t := int(h["type"])
		if t == 1:
			add_score(-20)
			shake(10.0, 0.2)
			combo = 0
			Audio.sfx("hurt", -8.0)
		elif t == 2:
			combo += 1
			add_score(30 * (1 + combo / 3))
			spawn_particle(pos, Color(1.0, 0.85, 0.3), 10)
			Audio.sfx("win", -4.0)
		else:
			combo += 1
			add_score(10 * (1 + combo / 4))
			spawn_particle(pos, accent, 6)
			Audio.sfx("hit", -6.0)
	else:
		add_score(-2)
		combo = 0


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_T:
		time_mode = 60.0 if time_mode == 30.0 else 30.0
		_game_reset()
		Audio.sfx("click")


func _game_draw() -> void:
	var b := _board()
	var cell := b.size.x / 3.0
	for y in 3:
		for x in 3:
			var idx := y * 3 + x
			var p := Rect2(b.position.x + x * cell + 8.0, b.position.y + y * cell + 8.0, cell - 16.0, cell - 16.0)
			draw_rect(p, Color(0.25, 0.18, 0.12))
			draw_rect(p, Color(1, 1, 1, 0.1), false, 2.0)
			if bool(holes[idx]["up"]):
				var col := Color(0.95, 0.45, 0.25)
				if int(holes[idx]["type"]) == 1:
					col = Color(0.2, 0.2, 0.2)
				elif int(holes[idx]["type"]) == 2:
					col = Color(1.0, 0.85, 0.3)
				glow_circle(p.get_center(), cell * 0.32, col)
	text_at(Vector2(b.position.x, b.position.y - 24.0), "ĐIỂM %s" % UiKit.format_number(score), 20, accent.lightened(0.3))
