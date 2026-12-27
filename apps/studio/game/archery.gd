extends ArcadeGame
## BẮN CUNG: giữ để lấy lực, có gió, bắn vào bia tính vòng điểm, 10 mũi.

var aim_point := Vector2.ZERO
var charging := false
var charge := 0.0
var arrows_left := 10
var wind := 0.0
var flying := 0.0
var arrow_from := Vector2.ZERO
var arrow_to := Vector2.ZERO
var last_score := 0
var last_text := ""
var flash := 0.0
var pulse := 0.0


func _init() -> void:
	game_id = "archery"
	game_title = "BẮN CUNG"
	accent = Color(0.68, 0.9, 0.5)
	hint = "Giữ chuột hoặc Space để lấy lực, thả để bắn · Gió đổi mỗi lượt · Còn 10 mũi"


func _game_reset() -> void:
	arrows_left = 10
	charging = false
	charge = 0.0
	flying = 0.0
	last_score = 0
	last_text = ""
	flash = 0.0
	pulse = 0.0
	aim_point = _target_center()
	_new_wind()
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _new_wind() -> void:
	wind = _rng.randf_range(-1.0, 1.0)


func _field() -> Rect2:
	var w := minf(size.x - 260.0, 940.0)
	var h := minf(size.y - 210.0, 520.0)
	return Rect2((size.x - w) * 0.5, 128.0 + maxf((size.y - 240.0 - h) * 0.5, 0.0), w, h)


func _target_center() -> Vector2:
	var f := _field()
	return Vector2(f.end.x - f.size.x * 0.2, f.get_center().y)


func _target_radius() -> float:
	var f := _field()
	return minf(f.size.y * 0.34, 150.0)


func _game_tick(delta: float) -> void:
	pulse += delta
	flash = maxf(0.0, flash - delta)
	if charging:
		charge = minf(charge + delta * 1.1, 1.0)
	if flying > 0.0:
		flying -= delta
		if flying <= 0.0:
			_resolve_shot()
		return
	hint = "Còn %d mũi · Gió %s · Giữ để lấy lực" % [arrows_left, _wind_text()]


func _wind_text() -> String:
	if absf(wind) < 0.12:
		return "lặng"
	var arrow := "→" if wind > 0.0 else "←"
	return "%s %d" % [arrow, int(round(absf(wind) * 10.0))]


func _fire() -> void:
	if arrows_left <= 0 or state != "play":
		return
	charging = false
	arrows_left -= 1
	var f := _field()
	var scatter := (1.0 - charge) * 90.0
	var hit := aim_point + Vector2(wind * 130.0, (1.0 - charge) * 220.0) + Vector2(_rng.randf_range(-scatter, scatter) * 0.35, _rng.randf_range(-scatter, scatter) * 0.35)
	arrow_from = Vector2(f.position.x + 60.0, f.get_center().y + 40.0)
	arrow_to = hit
	flying = 0.42
	charge = 0.0
	Audio.sfx("shoot", -4.0)


func _resolve_shot() -> void:
	var c := _target_center()
	var r := _target_radius()
	var dist := arrow_to.distance_to(c)
	var ring := clampi(10 - int(floor(dist / (r * 0.1))), 0, 10)
	last_score = ring
	add_score(ring)
	if ring == 10:
		last_text = "HỒNG TÂM! +10"
		Audio.sfx("win")
	elif ring > 0:
		last_text = "%d điểm" % ring
		Audio.sfx("hit", -6.0)
	else:
		last_text = "TRƯỢT"
		Audio.sfx("hurt", -8.0)
	flash = 1.0
	_new_wind()
	if arrows_left <= 0:
		finish("Hết 10 mũi · Tổng điểm %d" % score)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if flying > 0.0:
		return
	if pressed:
		aim_point = pos
		charging = true
		Audio.sfx("click", -12.0)
	elif charging:
		_fire()


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	if charging:
		aim_point = pos


func _game_key(key: int, pressed: bool) -> void:
	if key == KEY_SPACE or key == KEY_ENTER:
		if pressed and not charging and flying <= 0.0:
			charging = true
			charge = 0.0
		elif not pressed and charging:
			_fire()
		return
	if not pressed:
		return
	if key == KEY_LEFT:
		aim_point.x -= 22.0
	elif key == KEY_RIGHT:
		aim_point.x += 22.0
	elif key == KEY_UP:
		aim_point.y -= 22.0
	elif key == KEY_DOWN:
		aim_point.y += 22.0


func _game_draw() -> void:
	var f := _field()
	draw_rect(f, Color(0.1, 0.2, 0.14))
	draw_rect(f, Color(0.24, 0.42, 0.26), false, 3.0)
	for i in 6:
		var yy := f.position.y + f.size.y * (0.15 + i * 0.15)
		draw_line(Vector2(f.position.x, yy), Vector2(f.end.x, yy), Color(1, 1, 1, 0.03), 2.0)
	# bia
	var c := _target_center()
	var r := _target_radius()
	for i in 5:
		var rr := r * (1.0 - i * 0.2)
		var col := Color(0.96, 0.96, 0.98) if i % 2 == 0 else Color(0.9, 0.35, 0.4)
		draw_circle(c, rr, col)
	draw_circle(c, r * 0.18, Color(1.0, 0.82, 0.35))
	draw_circle(c, r * 0.09, Color(0.98, 0.98, 1.0))
	# cung
	var bow := Vector2(f.position.x + 66.0, f.get_center().y + 40.0)
	draw_arc(bow, 62.0, -1.1, 1.1, 30, Color(0.9, 0.72, 0.42), 6.0)
	draw_line(bow + Vector2(-2, -56), bow + Vector2(-2, 56), Color(0.95, 0.95, 1.0, 0.8), 2.0)
	# dây ngắm
	if charging:
		var aim_alpha := 0.4 + charge * 0.5
		draw_line(bow, aim_point, Color(1, 1, 1, aim_alpha), 2.0)
		var predicted := aim_point + Vector2(wind * 130.0, (1.0 - charge) * 220.0)
		draw_circle(predicted, 9.0, Color(1.0, 0.85, 0.4, 0.9))
		draw_arc(predicted, 18.0, 0, TAU, 24, Color(1.0, 0.85, 0.4, 0.5), 2.0)
		draw_rect(Rect2(bow.x, bow.y + 84.0, 160.0, 12.0), Color(0, 0, 0, 0.35))
		draw_rect(Rect2(bow.x, bow.y + 84.0, 160.0 * charge, 12.0), Color(0.46, 0.9, 0.6))
	if flying > 0.0:
		var t := 1.0 - clampf(flying / 0.42, 0.0, 1.0)
		var p := arrow_from.lerp(arrow_to, t)
		draw_line(arrow_from.lerp(arrow_to, maxf(t - 0.14, 0.0)), p, Color(1, 0.9, 0.6), 4.0)
		draw_circle(p, 4.0, Color(1, 1, 0.9))
	else:
		draw_circle(arrow_to, 4.0, Color(0.9, 0.9, 1.0))
	if flash > 0.0:
		text_center(Vector2(c.x, c.y - r - 42.0), last_text, 30, Color(1.0, 0.9, 0.5, minf(flash, 1.0)))
	text_at(Vector2(f.position.x + 20.0, f.position.y - 18.0), "GIÓ: %s" % _wind_text(), 20, Color(0.8, 0.9, 1.0))
	text_at(Vector2(f.end.x - 210.0, f.position.y - 18.0), "CÒN %d MŨI" % arrows_left, 20, UiKit.C_TEXT)
