extends ArcadeGame
## PONG: điều khiển vợt, đánh bóng qua lại, máy cũng chơi. Bóng qua vợt bạn thì thua.

var paddle_y := 0.0
var ai_y := 0.0
var ball := Vector2.ZERO
var vel := Vector2.ZERO
var player_score := 0
var ai_score := 0
var pulse := 0.0
var target_score := 7
var ai_diff := 1
var powerup_t := 0.0
var big_paddle := false
var trail: Array = []
var color_theme := 0


func _init() -> void:
	game_id = "pong"
	game_title = "PONG"
	accent = Color(0.6, 0.9, 1.0)
	hint = "Chuột/chạm hoặc W/S để di chuyển vợt · Đánh bóng qua máy"


func _game_reset() -> void:
	Audio.play_music("pong")
	var f := _field()
	paddle_y = f.get_center().y
	ai_y = f.get_center().y
	ball = f.get_center()
	vel = Vector2(320.0, _rng.randf_range(-120.0, 120.0))
	player_score = 0
	ai_score = 0
	pulse = 0.0
	powerup_t = 0.0
	big_paddle = false
	trail.clear()
	show_tutorial("Di chuyển vợt bằng chuột/chạm hoặc W/S. P đổi mục tiêu, I đổi độ khó AI. ESC tạm dừng.")


func _field() -> Rect2:
	return Rect2(0.0, 0.0, size.x, size.y)


func _game_tick(delta: float) -> void:
	pulse += delta
	var f := _field()
	powerup_t = maxf(0.0, powerup_t - delta)
	if powerup_t <= 0.0:
		big_paddle = false
	var ph := 110.0 + (40.0 if big_paddle else 0.0)
	# người chơi
	if TouchPad.down(KEY_W) or TouchPad.down(KEY_UP):
		paddle_y -= 420.0 * delta
	if TouchPad.down(KEY_S) or TouchPad.down(KEY_DOWN):
		paddle_y += 420.0 * delta
	paddle_y = clampf(paddle_y, 80.0, f.size.y - 80.0)
	# AI
	var ai_speed := 220.0 + ai_diff * 120.0
	var target := ball.y
	# dự đoán
	if ball.x > f.size.x * 0.5:
		target = ball.y + vel.y * 0.1
	ai_y = move_toward(ai_y, target, ai_speed * delta)
	ai_y = clampf(ai_y, 80.0, f.size.y - 80.0)
	# bóng
	ball += vel * delta
	if ball.y < 20.0:
		ball.y = 20.0
		vel.y = absf(vel.y)
	if ball.y > f.size.y - 20.0:
		ball.y = f.size.y - 20.0
		vel.y = -absf(vel.y)
	# va chạm người chơi
	if ball.x < 60.0 and absf(ball.y - paddle_y) < ph * 0.5 + 14.0:
		ball.x = 60.0
		vel.x = absf(vel.x) * 1.06
		vel.y += (ball.y - paddle_y) * 2.5
		spawn_particle(Vector2(60.0, ball.y), accent, 6)
		Audio.sfx("hit", -6.0)
		# power-up
		if _rng.randf() < 0.2:
			big_paddle = true
			powerup_t = 6.0
			Audio.sfx("powerup", -6.0)
	# va chạm AI
	if ball.x > f.size.x - 60.0 and absf(ball.y - ai_y) < 55.0 + 14.0:
		ball.x = f.size.x - 60.0
		vel.x = -absf(vel.x) * 1.06
		vel.y += (ball.y - ai_y) * 2.5
		spawn_particle(Vector2(f.size.x - 60.0, ball.y), Color(0.9, 0.4, 0.4), 6)
		Audio.sfx("hit", -6.0)
	# trail
	trail.append(ball)
	if trail.size() > 10:
		trail.pop_front()
	# ghi điểm
	if ball.x < 0.0:
		ai_score += 1
		shake(8.0, 0.2)
		_reset_ball(1)
		if ai_score >= target_score:
			finish("Máy thắng %d-%d" % [ai_score, player_score])
			return
	if ball.x > f.size.x:
		player_score += 1
		add_score(10)
		shake(8.0, 0.2)
		_reset_ball(-1)
		if player_score >= target_score:
			finish("Bạn thắng %d-%d" % [player_score, ai_score])
			return
	hint = "Bạn %d · Máy %d · Đến %d · AI %d%s" % [player_score, ai_score, target_score, ai_diff, (" · VỢT LỚN" if big_paddle else "")]


func _reset_ball(dir_sign: int) -> void:
	var f := _field()
	ball = f.get_center()
	vel = Vector2(320.0 * dir_sign, _rng.randf_range(-120.0, 120.0))


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if pressed:
		paddle_y = pos.y


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	paddle_y = pos.y


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_P:
		target_score = 7 if target_score == 11 else (11 if target_score == 15 else 15)
		Audio.sfx("click")
		return
	if key == KEY_I:
		ai_diff = (ai_diff + 1) % 3
		Audio.sfx("click")
		return
	if key == KEY_T:
		color_theme = (color_theme + 1) % 3
		Audio.sfx("click")
		return
	if key == KEY_W or key == KEY_UP:
		paddle_y -= 40.0
	elif key == KEY_S or key == KEY_DOWN:
		paddle_y += 40.0


func _game_draw() -> void:
	var f := _field()
	draw_rect(f, Color(0.05, 0.06, 0.1))
	draw_line(Vector2(f.get_center().x, 0.0), Vector2(f.get_center().x, f.size.y), Color(1, 1, 1, 0.15), 2.0)
	# trail
	for i in trail.size():
		var k := float(i) / float(maxi(trail.size(), 1))
		var tp: Vector2 = trail[i]
		draw_circle(tp, 6.0, Color(1.0, 1.0, 1.0, k * 0.3))
	# vợt người chơi
	var pcol := accent
	if color_theme == 1:
		pcol = Color(0.3, 0.8, 1.0)
	elif color_theme == 2:
		pcol = Color(1.0, 0.8, 0.3)
	draw_rect(Rect2(40.0, paddle_y - (55.0 + (20.0 if big_paddle else 0.0)), 16.0, 110.0 + (40.0 if big_paddle else 0.0)), pcol)
	# vợt máy
	draw_rect(Rect2(f.size.x - 56.0, ai_y - 55.0, 16.0, 110.0), Color(0.9, 0.4, 0.4))
	glow_circle(ball, 10.0, Color(1.0, 1.0, 1.0))
	text_at(Vector2(20.0, 40.0), "BẠN %d" % player_score, 24, accent)
	text_at(Vector2(f.size.x - 120.0, 40.0), "MÁY %d" % ai_score, 24, Color(0.9, 0.4, 0.4))
