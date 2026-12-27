extends ArcadeGame
## PHÁ GẠCH: đánh bóng phá hết gạch, bóng qua vợt thì thua.

var paddle_x := 0.0
var ball := Vector2.ZERO
var vel := Vector2.ZERO
var bricks: Array = []
var ball_live := false
var pulse := 0.0
var paddle_w := 100.0
var powerup_t := 0.0
var level := 1
var sticky := false
var sticky_t := 0.0


func _init() -> void:
	game_id = "breakout"
	game_title = "PHÁ GẠCH"
	accent = Color(0.95, 0.55, 0.35)
	hint = "Chuột/chạm hoặc A/D để di chuyển vợt · Phá hết gạch"


func _game_reset() -> void:
	Audio.play_music("breakout")
	var f := _field()
	paddle_x = f.get_center().x
	ball = Vector2(f.get_center().x, f.size.y - 120.0)
	vel = Vector2(260.0, -420.0)
	ball_live = true
	paddle_w = 100.0
	powerup_t = 0.0
	level = 1
	_build_bricks()
	pulse = 0.0
	show_tutorial("Di chuyển vợt bằng chuột/chạm hoặc A/D. ESC tạm dừng.")


func _field() -> Rect2:
	return Rect2(0.0, 0.0, size.x, size.y)


func _build_bricks() -> void:
	bricks.clear()
	var f := _field()
	var cols := 10
	var rows := 5 + mini(level, 4)
	var bw := (f.size.x - 120.0) / cols
	var bh := 24.0
	for r in rows:
		for c in cols:
			var hp := 1
			if r < 2 and _rng.randf() < 0.4:
				hp = 2
			bricks.append({"r": Rect2(60.0 + c * bw + 4.0, 70.0 + r * (bh + 6.0), bw - 8.0, bh), "alive": true, "hp": hp, "color": Color.from_hsv(float(r) / rows, 0.7, 0.9)})



func _game_tick(delta: float) -> void:
	pulse += delta
	powerup_t = maxf(0.0, powerup_t - delta)
	sticky_t = maxf(0.0, sticky_t - delta)
	if sticky_t <= 0.0:
		sticky = false
	if sticky and vel == Vector2.ZERO:
		ball.x = paddle_x
	if powerup_t <= 0.0:
		paddle_w = 100.0
	var f := _field()
	var ph := paddle_w
	# vợt
	if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
		paddle_x -= 520.0 * delta
	if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
		paddle_x += 520.0 * delta
	paddle_x = clampf(paddle_x, ph * 0.5 + 20.0, f.size.x - ph * 0.5 - 20.0)
	if not ball_live:
		return
	ball += vel * delta
	if ball.x < 14.0:
		ball.x = 14.0
		vel.x = absf(vel.x)
	if ball.x > f.size.x - 14.0:
		ball.x = f.size.x - 14.0
		vel.x = -absf(vel.x)
	if ball.y < 14.0:
		ball.y = 14.0
		vel.y = absf(vel.y)
	# va chạm gạch
	for b in bricks:
		if not bool(b["alive"]):
			continue
		var r: Rect2 = b["r"]
		if r.has_point(ball):
			b["hp"] = int(b["hp"]) - 1
			vel.y = -vel.y
			add_score(10)
			spawn_particle(r.get_center(), b["color"], 8)
			Audio.sfx("hit", -8.0, 1.2)
			if int(b["hp"]) <= 0:
				b["alive"] = false
				# power-up ngẫu nhiên
				if _rng.randf() < 0.15:
					paddle_w = 160.0
					powerup_t = 8.0
					Audio.sfx("powerup", -6.0)
				if _rng.randf() < 0.1:
					sticky = true
					sticky_t = 6.0
					Audio.sfx("powerup", -6.0)
			break
	# va chạm vợt
	if ball.y > f.size.y - 110.0 and absf(ball.x - paddle_x) < ph * 0.5 + 14.0:
		ball.y = f.size.y - 110.0
		if sticky:
			vel = Vector2.ZERO
			ball.x = paddle_x
		else:
			vel.y = -absf(vel.y)
			vel.x += (ball.x - paddle_x) * 3.0
		Audio.sfx("hit", -6.0)
	if ball.y > f.size.y:
		shake(10.0, 0.3)
		finish("Mất bóng · Điểm %d" % score)
		return
	# thắng
	var alive := false
	for b in bricks:
		if bool(b["alive"]):
			alive = true
			break
	if not alive:
		level += 1
		add_score(50)
		_build_bricks()
		ball = Vector2(f.get_center().x, f.size.y - 120.0)
		vel = Vector2(260.0 + level * 20.0, -420.0 - level * 20.0)
		Audio.sfx("win")
	hint = "Điểm %s · Cấp %d · %s%s" % [UiKit.format_number(score), level, ("NỚI VỢT " if powerup_t > 0.0 else ""), ("DÍNH " if sticky else "")]


func _game_tap(pos: Vector2, pressed: bool) -> void:
	paddle_x = pos.x
	if pressed and sticky and vel == Vector2.ZERO:
		vel = Vector2(260.0, -420.0)
		sticky = false
		sticky_t = 0.0


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	paddle_x = pos.x


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_A or key == KEY_LEFT:
		paddle_x -= 40.0
	elif key == KEY_D or key == KEY_RIGHT:
		paddle_x += 40.0


func _game_draw() -> void:
	var f := _field()
	draw_rect(f, Color(0.05, 0.06, 0.1))
	for b in bricks:
		if bool(b["alive"]):
			draw_rect(b["r"], b["color"])
			draw_rect(b["r"], Color(1, 1, 1, 0.2), false, 1.0)
			if int(b["hp"]) > 1:
				draw_rect(b["r"], Color(1, 1, 1, 0.5), false, 2.0)
	draw_rect(Rect2(paddle_x - paddle_w * 0.5, f.size.y - 100.0, paddle_w, 16.0), accent if not sticky else Color(0.4, 0.9, 1.0))
	draw_circle(ball, 10.0, Color(1.0, 1.0, 1.0))
	text_at(Vector2(20.0, 40.0), "ĐIỂM %s" % UiKit.format_number(score), 24, accent.lightened(0.3))
