extends ArcadeGame
## NÉM BOWLING: 10 khung, hai lần ném mỗi khung, tính strike và spare.

var phase := "aim"
var aim := 0.0
var power := 0.0
var frame := 1
var roll := 1
var pins_left := 10
var roll_t := 0.0
var settle := 0.0
var last_knocked := 0
var flash := ""
var flash_t := 0.0
var pulse := 0.0


func _init() -> void:
	game_id = "bowling"
	game_title = "NÉM BOWLING"
	accent = Color(0.96, 0.66, 0.36)
	hint = "A/D hoặc chạm hai bên để ngắm · Space hoặc chạm giữa ném · 10 khung"


func _game_reset() -> void:
	phase = "aim"
	aim = 0.0
	power = 0.0
	frame = 1
	roll = 1
	pins_left = 10
	roll_t = 0.0
	settle = 0.0
	last_knocked = 0
	flash = ""
	flash_t = 0.0
	pulse = 0.0
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _lane() -> Rect2:
	var w := minf(size.x * 0.42, 380.0)
	return Rect2((size.x - w) * 0.5, 118.0, w, size.y - 210.0)


func _game_tick(delta: float) -> void:
	pulse += delta
	flash_t = maxf(0.0, flash_t - delta)
	if phase == "power":
		power = 0.5 + 0.5 * sin(pulse * 5.5)
	elif phase == "aim":
		if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
			aim = clampf(aim - delta * 0.9, -0.42, 0.42)
		if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
			aim = clampf(aim + delta * 0.9, -0.42, 0.42)
	elif phase == "roll":
		roll_t += delta * 0.85
		if roll_t >= 1.0:
			roll_t = 1.0
			_settle_roll()
	elif phase == "settle":
		settle -= delta
		if settle <= 0.0:
			_finish_roll()
	hint = "Khung %d · Lần ném %d · Còn %d ghim · Tổng %s" % [frame, roll, pins_left, UiKit.format_number(score)]


func _settle_roll() -> void:
	var drift := sin(aim) * 110.0
	var quality := clampf(1.0 - absf(drift) / 150.0, 0.25, 1.0)
	var knock := int(round(lerpf(2.0, 10.0, power) * quality + _rng.randf_range(-1.0, 1.0)))
	knock = clampi(knock, 0, pins_left)
	last_knocked = knock
	flash = "STRIKE!" if knock >= 10 and roll == 1 else ""
	if pins_left == 10 and knock == 0:
		flash = "TRƯỢT"
	flash_t = 1.2
	phase = "settle"
	settle = 0.85
	Audio.sfx("explode", -8.0, 1.2)


func _finish_roll() -> void:
	pins_left -= last_knocked
	add_score(last_knocked)
	if last_knocked >= 10 and roll == 1:
		add_score(10)
		flash = "STRIKE! +10"
		_next_frame()
		return
	if roll == 1:
		roll = 2
		phase = "aim"
		power = 0.0
		return
	if pins_left == 0:
		add_score(5)
		flash = "SPARE! +5"
	_next_frame()


func _next_frame() -> void:
	frame += 1
	roll = 1
	pins_left = 10
	phase = "aim"
	power = 0.0
	roll_t = 0.0
	if frame > 10:
		finish("Xong 10 khung")


func _throw() -> void:
	phase = "roll"
	roll_t = 0.0
	Audio.sfx("shoot", -4.0)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	if phase == "aim":
		var f := _lane()
		if pos.x < f.get_center().x - f.size.x * 0.18:
			aim = clampf(aim - 0.1, -0.42, 0.42)
		elif pos.x > f.get_center().x + f.size.x * 0.18:
			aim = clampf(aim + 0.1, -0.42, 0.42)
		else:
			phase = "power"
			power = 0.0
			pulse = 0.0
	elif phase == "power":
		_throw()


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_SPACE or key == KEY_ENTER:
		if phase == "aim":
			phase = "power"
			power = 0.0
			pulse = 0.0
		elif phase == "power":
			_throw()


func _game_draw() -> void:
	var f := _lane()
	draw_rect(f, Color(0.34, 0.23, 0.14))
	for i in 12:
		var x := f.position.x + f.size.x * float(i) / 12.0
		draw_line(Vector2(x, f.position.y), Vector2(x, f.end.y), Color(0, 0, 0, 0.12), 2.0)
	draw_rect(Rect2(f.position.x - 26.0, f.position.y, 26.0, f.size.y), Color(0.18, 0.12, 0.09))
	draw_rect(Rect2(f.end.x, f.position.y, 26.0, f.size.y), Color(0.18, 0.12, 0.09))
	for i in 7:
		var yy := f.end.y - 40.0 - i * 26.0
		draw_line(Vector2(f.get_center().x - 8.0, yy), Vector2(f.get_center().x + 8.0, yy), Color(1, 1, 1, 0.12), 2.0)
	# ghim
	var pin_rows := [4, 3, 2, 1]
	var idx := 0
	for r in pin_rows.size():
		var cnt: int = pin_rows[r]
		for c in cnt:
			var px := f.get_center().x + (float(c) - float(cnt - 1) * 0.5) * 30.0
			var py := f.position.y + 60.0 + r * 34.0
			if idx < pins_left:
				draw_circle(Vector2(px, py), 8.0, Color(0, 0, 0, 0.35))
				draw_circle(Vector2(px - 2.0, py - 3.0), 7.0, Color(0.96, 0.96, 1.0))
				draw_circle(Vector2(px - 2.0, py - 3.0), 4.0, Color(0.95, 0.35, 0.35))
			idx += 1
	# bóng
	var t := clampf(roll_t, 0.0, 1.0)
	var by := lerpf(f.end.y - 40.0, f.position.y + 180.0, t)
	var bx := f.get_center().x + sin(aim) * 100.0 * t
	if phase == "aim" or phase == "power":
		bx = f.get_center().x
		by = f.end.y - 40.0
	draw_circle(Vector2(bx, by), 14.0, Color(0.05, 0.06, 0.1))
	draw_arc(Vector2(bx, by), 14.0, 0, TAU, 24, Color(0.6, 0.7, 1.0, 0.7), 2.0)
	if phase == "aim" or phase == "power":
		var dir := sin(aim) * 220.0
		draw_line(Vector2(bx, by), Vector2(bx + dir, f.position.y + 40.0), Color(1.0, 0.85, 0.4, 0.7), 3.0)
		var label := "AIM %d°" % int(rad_to_deg(aim))
		text_center(Vector2(f.get_center().x, f.end.y + 26.0), label, 18, UiKit.C_MUTED)
		if phase == "power":
			draw_rect(Rect2(f.position.x - 90.0, f.end.y - 60.0, 58.0, 240.0), Color(0, 0, 0, 0.35))
			var hgt := 240.0 * power
			draw_rect(Rect2(f.position.x - 90.0, f.end.y - 60.0 + (240.0 - hgt), 58.0, hgt), Color(0.46, 0.9, 0.6))
			text_center(Vector2(f.position.x - 61.0, f.end.y - 80.0), "LỰC", 14, UiKit.C_MUTED)
	if flash_t > 0.0:
		text_center(Vector2(f.get_center().x, f.position.y - 40.0), flash, 34, Color(1.0, 0.86, 0.5, minf(flash_t, 1.0)))
	text_at(Vector2(f.position.x, f.end.y + 30.0), "KHUNG %d/10" % frame, 20, UiKit.C_TEXT)
	var label2 := "BẠN %s" % UiKit.format_number(score)
	text_at(Vector2(f.end.x - 150.0, f.end.y + 30.0), label2, 20, accent.lightened(0.3))
