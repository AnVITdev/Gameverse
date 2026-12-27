extends ArcadeGame
## CHIM BAY: chạm để vỗ cánh, tránh ống, bay xa tính điểm.

var bird := Vector2.ZERO
var vel := 0.0
var pipes: Array = []
var spawn_t := 0.0
var gap := 180.0
var pipe_w := 70.0
var score_line := 0.0
var pulse := 0.0
var shield := false
var shield_t := 0.0
var coins: Array = []
var day_phase := 0.0
var double_score := false
var double_t := 0.0
var wind := 0.0
var wind_t := 0.0


func _init() -> void:
	game_id = "flappy"
	game_title = "CHIM BAY"
	accent = Color(1.0, 0.85, 0.35)
	hint = "Chạm/Space để vỗ cánh · Tránh ống · Bay xa để ghi điểm"


func _game_reset() -> void:
	Audio.play_music("flappy")
	var f := _field()
	bird = Vector2(f.position.x + 120.0, f.get_center().y)
	vel = 0.0
	pipes.clear()
	coins.clear()
	spawn_t = 0.0
	gap = 180.0
	score_line = bird.x
	pulse = 0.0
	shield = false
	shield_t = 0.0
	day_phase = 0.0
	double_score = false
	double_t = 0.0
	wind = 0.0
	wind_t = 0.0
	show_tutorial("Chạm hoặc Space để vỗ cánh. Thu khiên để bảo vệ. ESC tạm dừng.")


func _field() -> Rect2:
	return Rect2(0.0, 0.0, size.x, size.y)


func _game_tick(delta: float) -> void:
	pulse += delta
	day_phase = fmod(day_phase + delta * 0.05, 1.0)
	shield_t = maxf(0.0, shield_t - delta)
	if shield_t <= 0.0:
		shield = false
	double_t = maxf(0.0, double_t - delta)
	if double_t <= 0.0:
		double_score = false
	wind_t -= delta
	if wind_t <= 0.0:
		wind = _rng.randf_range(-60.0, 60.0)
		wind_t = _rng.randf_range(3.0, 6.0)
	vel += 980.0 * delta
	bird.y += wind * delta * 0.3
	bird.y += vel * delta
	bird.x += 160.0 * delta
	var f := _field()
	spawn_t -= delta
	if spawn_t <= 0.0:
		var top := _rng.randf_range(80.0, f.size.y - gap - 80.0)
		pipes.append({"x": f.size.x + 40.0, "top": top, "scored": false})
		if _rng.randf() < 0.35:
			coins.append({"x": f.size.x + 40.0, "y": top + gap * 0.5, "taken": false})
		spawn_t = maxf(1.2, 1.9 - play_time * 0.01)
	var floor_y := f.size.y - 60.0
	var ceil_y := 60.0
	if bird.y > floor_y or bird.y < ceil_y:
		if shield:
			shield = false
			vel = -360.0
			bird.y = clampf(bird.y, ceil_y + 20.0, floor_y - 20.0)
		else:
			shake(10.0, 0.3)
			finish("Rơi · Điểm %d" % score)
			return
	for p in pipes:
		p["x"] = float(p["x"]) - 160.0 * delta
		var px: float = p["x"]
		if bird.x > px + pipe_w * 0.5 and not bool(p["scored"]):
			p["scored"] = true
			add_score(1 * (2 if double_score else 1))
		if bird.x + 18.0 > px - pipe_w * 0.5 and bird.x - 18.0 < px + pipe_w * 0.5:
			var top: float = p["top"]
			if bird.y - 16.0 < top or bird.y + 16.0 > top + gap:
				if shield:
					shield = false
					bird.y = top + gap * 0.5
					vel = -200.0
				else:
					shake(10.0, 0.3)
					finish("Đụng ống · Điểm %d" % score)
					return
	var i := pipes.size() - 1
	while i >= 0:
		if float(pipes[i]["x"]) < -100.0:
			pipes.remove_at(i)
		i -= 1
	# xu + khiên
	i = coins.size() - 1
	while i >= 0:
		var c: Dictionary = coins[i]
		c["x"] = float(c["x"]) - 160.0 * delta
		if float(c["x"]) < -40.0:
			coins.remove_at(i)
			i -= 1
			continue
		if not bool(c["taken"]) and bird.distance_to(Vector2(float(c["x"]), float(c["y"]))) < 30.0:
			c["taken"] = true
			add_score(3 * (2 if double_score else 1))
			if _rng.randf() < 0.3:
				shield = true
				shield_t = 6.0
				Audio.sfx("powerup", -6.0)
			if _rng.randf() < 0.25:
				double_score = true
				double_t = 6.0
				Audio.sfx("powerup", -6.0)
			Audio.sfx("pickup", -6.0)
			spawn_particle(Vector2(float(c["x"]), float(c["y"])), accent, 6)
		i -= 1
	hint = "Điểm %s · Chạm để vỗ cánh%s%s%s" % [UiKit.format_number(score), " · KHIÊN" if shield else "", " · GẤP ĐÔI" if double_score else "", " · GIÓ" if absf(wind) > 30.0 else ""]


func _game_tap(_pos: Vector2, pressed: bool) -> void:
	if pressed:
		vel = -360.0
		Audio.sfx("jump", -4.0)


func _game_key(key: int, pressed: bool) -> void:
	if pressed and (key == KEY_SPACE or key == KEY_ENTER or key == KEY_UP or key == KEY_W):
		vel = -360.0
		Audio.sfx("jump", -4.0)


func _game_draw() -> void:
	var f := _field()
	var sky := Color(0.12, 0.35, 0.55).lerp(Color(0.05, 0.1, 0.25), day_phase)
	draw_rect(f, sky)
	# mặt đất
	draw_rect(Rect2(0.0, f.size.y - 60.0, f.size.x, 60.0), Color(0.18, 0.5, 0.22))
	for p in pipes:
		var px: float = p["x"]
		var top: float = p["top"]
		draw_rect(Rect2(px - pipe_w * 0.5, 0.0, pipe_w, top), Color(0.2, 0.7, 0.3))
		draw_rect(Rect2(px - pipe_w * 0.5, top + gap, pipe_w, f.size.y - (top + gap)), Color(0.2, 0.7, 0.3))
		draw_rect(Rect2(px - pipe_w * 0.5, 0.0, pipe_w, top), Color(0.1, 0.5, 0.2), false, 2.0)
		draw_rect(Rect2(px - pipe_w * 0.5, top + gap, pipe_w, f.size.y - (top + gap)), Color(0.1, 0.5, 0.2), false, 2.0)
	if shield:
		draw_arc(bird, 26.0, 0, TAU, 30, Color(0.4, 0.9, 1.0, 0.7), 3.0)
	glow_circle(bird, 18.0, accent)
	for c in coins:
		if not bool(c["taken"]):
			glow_circle(Vector2(float(c["x"]), float(c["y"])), 10.0, Color(0.4, 1.0, 0.9))
	text_at(Vector2(20.0, 118.0), "ĐIỂM %s" % UiKit.format_number(score), 24, Color(1.0, 1.0, 1.0))
