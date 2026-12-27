extends ArcadeGame
## CHẠY VÔ TẬN: nhân vật chạy, nhảy qua chướng ngại, thu xu.

var player_y := 0.0
var vel_y := 0.0
var on_ground := true
var obstacles: Array = []
var coins: Array = []
var spawn_t := 0.0
var speed := 320.0
var pulse := 0.0
var ground_y := 0.0


func _init() -> void:
	game_id = "runner"
	game_title = "CHẠY VÔ TẬN"
	accent = Color(0.4, 0.85, 1.0)
	hint = "Space/Chạm để nhảy · Tránh chướng ngại · Thu xu"


func _game_reset() -> void:
	var f := _field()
	ground_y = f.size.y - 120.0
	player_y = ground_y
	vel_y = 0.0
	on_ground = true
	obstacles.clear()
	coins.clear()
	spawn_t = 0.5
	speed = 320.0
	pulse = 0.0
	show_tutorial("Nhấn Space hoặc chạm để nhảy. ESC tạm dừng.")


func _field() -> Rect2:
	return Rect2(0.0, 0.0, size.x, size.y)


func _game_tick(delta: float) -> void:
	pulse += delta
	speed += delta * 4.0
	var f := _field()
	# trọng lực
	if not on_ground:
		vel_y += 1400.0 * delta
		player_y += vel_y * delta
		if player_y >= ground_y:
			player_y = ground_y
			vel_y = 0.0
			on_ground = true
	spawn_t -= delta
	if spawn_t <= 0.0:
		if _rng.randf() < 0.7:
			obstacles.append({"x": f.size.x + 40.0, "h": _rng.randf_range(40.0, 80.0)})
		else:
			coins.append({"x": f.size.x + 40.0, "y": ground_y - _rng.randf_range(60.0, 140.0), "taken": false})
		spawn_t = _rng.randf_range(0.5, 1.1)
	# di chuyển vật thể
	for o in obstacles:
		o["x"] = float(o["x"]) - speed * delta
	for c in coins:
		c["x"] = float(c["x"]) - speed * delta
	# va chạm chướng ngại
	var i := obstacles.size() - 1
	while i >= 0:
		var o: Dictionary = obstacles[i]
		if float(o["x"]) < -60.0:
			obstacles.remove_at(i)
			i -= 1
			continue
		var ox: float = o["x"]
		var oh: float = o["h"]
		if absf(player_x() - ox) < 30.0 and player_y > ground_y - oh - 20.0:
			finish("Va chạm · Điểm %d" % score)
			return
		i -= 1
	# xu
	i = coins.size() - 1
	while i >= 0:
		var c: Dictionary = coins[i]
		if float(c["x"]) < -40.0:
			coins.remove_at(i)
			i -= 1
			continue
		if not bool(c["taken"]) and absf(player_x() - float(c["x"])) < 28.0 and absf(player_y - float(c["y"])) < 28.0:
			c["taken"] = true
			add_score(5)
			spawn_particle(Vector2(float(c["x"]), float(c["y"])), accent, 6)
			Audio.sfx("pickup", -6.0)
		i -= 1
	add_score(int(delta * 2.0))
	hint = "Điểm %s · Tốc độ %d" % [UiKit.format_number(score), int(speed)]


func player_x() -> float:
	return 120.0


func _game_tap(_pos: Vector2, pressed: bool) -> void:
	if pressed and on_ground:
		vel_y = -720.0
		on_ground = false
		Audio.sfx("jump", -4.0)


func _game_key(key: int, pressed: bool) -> void:
	if pressed and on_ground and (key == KEY_SPACE or key == KEY_UP or key == KEY_W or key == KEY_ENTER):
		vel_y = -720.0
		on_ground = false
		Audio.sfx("jump", -4.0)


func _game_draw() -> void:
	var f := _field()
	draw_rect(f, Color(0.18, 0.32, 0.5))
	draw_rect(Rect2(0.0, ground_y, f.size.x, f.size.y - ground_y), Color(0.2, 0.5, 0.25))
	# người chơi
	glow_circle(Vector2(player_x(), player_y - 20.0), 20.0, accent)
	# chướng ngại
	for o in obstacles:
		var ox: float = o["x"]
		var oh: float = o["h"]
		draw_rect(Rect2(ox - 14.0, ground_y - oh, 28.0, oh), Color(0.9, 0.3, 0.3))
		draw_rect(Rect2(ox - 14.0, ground_y - oh, 28.0, oh), Color(1, 1, 1, 0.2), false, 2.0)
	# xu
	for c in coins:
		if not bool(c["taken"]):
			glow_circle(Vector2(float(c["x"]), float(c["y"])), 12.0, Color(1.0, 0.85, 0.3))
	text_at(Vector2(20.0, 40.0), "ĐIỂM %s" % UiKit.format_number(score), 24, Color(1.0, 1.0, 1.0))
