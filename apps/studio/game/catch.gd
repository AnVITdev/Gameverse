extends ArcadeGame
## HỨNG ĐỒ: di chuyển giỏ để hứng đồ rơi, tránh bom.

var basket_x := 0.0
var items: Array = []
var spawn_t := 0.0
var lives_left := 3
var pulse := 0.0


func _init() -> void:
	game_id = "catch"
	game_title = "HỨNG ĐỒ"
	accent = Color(0.95, 0.7, 0.4)
	hint = "Di chuyển giỏ để hứng đồ · Tránh bom"


func _game_reset() -> void:
	var f := _field()
	basket_x = f.get_center().x
	items.clear()
	spawn_t = 0.5
	lives_left = 3
	pulse = 0.0
	show_tutorial("Di chuyển giỏ bằng chuột/chạm hoặc A/D. ESC tạm dừng.")


func _field() -> Rect2:
	return Rect2(0.0, 0.0, size.x, size.y)


func _game_tick(delta: float) -> void:
	pulse += delta
	var f := _field()
	spawn_t -= delta
	if spawn_t <= 0.0:
		var is_bomb := _rng.randf() < 0.25
		items.append({"x": _rng.randf_range(60.0, f.size.x - 60.0), "y": 80.0, "vy": _rng.randf_range(180.0, 320.0), "bomb": is_bomb, "caught": false})
		spawn_t = _rng.randf_range(0.35, 0.7)
	# di chuyển giỏ
	if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
		basket_x -= 520.0 * delta
	if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
		basket_x += 520.0 * delta
	basket_x = clampf(basket_x, 60.0, f.size.x - 60.0)
	# cập nhật đồ
	var i := items.size() - 1
	while i >= 0:
		var it: Dictionary = items[i]
		if bool(it["caught"]):
			items.remove_at(i)
			i -= 1
			continue
		it["y"] = float(it["y"]) + float(it["vy"]) * delta
		if float(it["y"]) >= f.size.y - 90.0:
			# chạm đất
			if bool(it["bomb"]):
				pass
			else:
				lives_left -= 1
				Audio.sfx("hurt", -6.0)
				if lives_left <= 0:
					finish("Mất hết mạng · Điểm %d" % score)
					return
			items.remove_at(i)
			i -= 1
			continue
		# va chạm giỏ
		if absf(float(it["x"]) - basket_x) < 50.0 and float(it["y"]) > f.size.y - 130.0 and float(it["y"]) < f.size.y - 70.0:
			it["caught"] = true
			if bool(it["bomb"]):
				lives_left -= 1
				Audio.sfx("hurt", -6.0)
				spawn_particle(Vector2(float(it["x"]), float(it["y"])), Color(1.0, 0.3, 0.3), 8)
				if lives_left <= 0:
					finish("Trúng bom · Điểm %d" % score)
					return
			else:
				add_score(10)
				Audio.sfx("pickup", -6.0)
				spawn_particle(Vector2(float(it["x"]), float(it["y"])), accent, 6)
			items.remove_at(i)
		i -= 1
	hint = "Mạng %d · Điểm %s" % [lives_left, UiKit.format_number(score)]


func _game_tap(pos: Vector2, _pressed: bool) -> void:
	basket_x = pos.x


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	basket_x = pos.x


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_A or key == KEY_LEFT:
		basket_x -= 40.0
	elif key == KEY_D or key == KEY_RIGHT:
		basket_x += 40.0


func _game_draw() -> void:
	var f := _field()
	draw_rect(f, Color(0.12, 0.2, 0.35))
	# giỏ
	draw_rect(Rect2(basket_x - 50.0, f.size.y - 100.0, 100.0, 20.0), accent)
	draw_rect(Rect2(basket_x - 50.0, f.size.y - 100.0, 100.0, 20.0), Color(1, 1, 1, 0.2), false, 2.0)
	for it in items:
		if bool(it["bomb"]):
			glow_circle(Vector2(float(it["x"]), float(it["y"])), 14.0, Color(0.2, 0.2, 0.2))
		else:
			glow_circle(Vector2(float(it["x"]), float(it["y"])), 14.0, Color(1.0, 0.85, 0.3))
	for i in lives_left:
		draw_circle(Vector2(40.0 + i * 30.0, 50.0), 10.0, Color(1.0, 0.4, 0.45))
	text_at(Vector2(20.0, 80.0), "ĐIỂM %s" % UiKit.format_number(score), 22, Color(1.0, 1.0, 1.0))
