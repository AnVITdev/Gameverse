extends ArcadeGame
## NÉM TIÊU: ngắm, giữ lấy lực, thả để ném vào bia 20-1. 3 phi tiêu mỗi lượt, 5 lượt.

const SECTORS := [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]

var aim := Vector2.ZERO
var charging := false
var power := 0.0
var darts_left := 15
var marks: Array = []
var last_text := ""
var last_score := 0
var flash := 0.0
var pulse := 0.0


func _init() -> void:
	game_id = "darts"
	game_title = "NÉM TIÊU"
	accent = Color(0.96, 0.5, 0.55)
	hint = "Di chuột hoặc kéo để ngắm · Giữ để lấy lực, thả để ném · 15 phi tiêu"


func _game_reset() -> void:
	aim = _center()
	charging = false
	power = 0.0
	darts_left = 15
	marks.clear()
	last_text = ""
	last_score = 0
	flash = 0.0
	pulse = 0.0
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _center() -> Vector2:
	return Vector2(size.x * 0.5, 128.0 + (size.y - 220.0) * 0.5)


func _radius() -> float:
	return minf(size.x * 0.2, (size.y - 220.0) * 0.44)


func _game_tick(delta: float) -> void:
	pulse += delta
	flash = maxf(0.0, flash - delta)
	if charging:
		power = 0.5 + 0.5 * sin(pulse * 5.0)
	hint = "Còn %d phi tiêu · Điểm lượt này: %d" % [darts_left, _mark_sum()]


func _mark_sum() -> int:
	var n := 0
	for i in range(maxi(0, marks.size() - 3), marks.size()):
		n += int(marks[i])
	return n


func _throw() -> void:
	if darts_left <= 0 or state != "play":
		return
	charging = false
	darts_left -= 1
	var c := _center()
	var r := _radius()
	var diff := absf(power - 0.5) * 2.0
	var scatter := r * (0.08 + diff * 0.42)
	var ang := _rng.randf_range(0.0, TAU)
	var dist := _rng.randf_range(0.0, scatter)
	var hit := aim + Vector2.from_angle(ang) * dist
	var score_val := _score_at(hit, c, r)
	marks.append(score_val)
	last_score = score_val
	add_score(score_val)
	if score_val >= 50:
		last_text = "HỒNG TÂM! +50"
		Audio.sfx("win")
	elif score_val >= 30:
		last_text = "+%d" % score_val
		Audio.sfx("levelup")
	elif score_val > 0:
		last_text = "+%d" % score_val
		Audio.sfx("hit", -8.0)
	else:
		last_text = "TRƯỢT"
		Audio.sfx("hurt", -8.0)
	flash = 0.9
	power = 0.0
	if darts_left <= 0:
		finish("Hết 15 phi tiêu")


func _score_at(p: Vector2, c: Vector2, r: float) -> int:
	var d := p.distance_to(c) / r
	if d > 1.02:
		return 0
	if d < 0.075:
		return 50
	if d < 0.18:
		return 25
	var dx := p.x - c.x
	var dy := p.y - c.y
	var angle := fposmod(atan2(dx, -dy) + deg_to_rad(9.0), TAU)
	var idx := int(floor(angle / deg_to_rad(18.0))) % 20
	var num: int = SECTORS[idx]
	if d >= 0.44 and d <= 0.56:
		return num * 3
	if d >= 0.86 and d <= 0.96:
		return num * 2
	return num


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if state != "play":
		return
	var c := _center()
	var r := _radius()
	var clamped := pos - c
	if clamped.length() > r * 1.15:
		clamped = clamped.normalized() * r * 1.15
	aim = c + clamped
	if pressed:
		charging = true
		power = 0.0
		pulse = 0.0
	elif charging:
		_throw()


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	var c := _center()
	var r := _radius()
	var clamped := pos - c
	if clamped.length() > r * 1.15:
		clamped = clamped.normalized() * r * 1.15
	aim = c + clamped


func _game_key(key: int, pressed: bool) -> void:
	if key == KEY_SPACE or key == KEY_ENTER:
		if pressed and not charging:
			charging = true
			power = 0.0
			pulse = 0.0
		elif not pressed and charging:
			_throw()
		return
	if not pressed:
		return
	if key == KEY_LEFT:
		aim.x -= 14.0
	elif key == KEY_RIGHT:
		aim.x += 14.0
	elif key == KEY_UP:
		aim.y -= 14.0
	elif key == KEY_DOWN:
		aim.y += 14.0


func _game_draw() -> void:
	var c := _center()
	var r := _radius()
	draw_circle(c, r, Color(0.08, 0.09, 0.14))
	draw_circle(c, r * 0.96, Color(0.14, 0.16, 0.22))
	for i in 5:
		var frac := 1.0 - i * 0.2
		var col := Color(0.96, 0.96, 0.98) if i % 2 == 0 else Color(0.14, 0.16, 0.22)
		draw_arc(c, r * frac, 0, TAU, 48, Color(col.r, col.g, col.b, 0.85), 2.0)
	for i in 20:
		var a := deg_to_rad(-81.0 + i * 18.0)
		draw_line(c + Vector2.from_angle(a - PI * 0.5) * r * 0.18, c + Vector2.from_angle(a - PI * 0.5) * r * 0.96, Color(1, 1, 1, 0.12), 2.0)
	draw_circle(c, r * 0.18, Color(0.2, 0.5, 0.4))
	draw_circle(c, r * 0.075, Color(0.9, 0.25, 0.3))
	draw_circle(c, r * 0.44, Color(0.9, 0.8, 0.3, 0.16))
	draw_circle(c, r * 0.55, Color(0.9, 0.8, 0.3, 0.16))
	draw_circle(c, r * 0.86, Color(0.9, 0.4, 0.4, 0.14))
	draw_circle(c, r * 0.96, Color(0.9, 0.4, 0.4, 0.14))
	for i in marks.size():
		var s: int = int(marks[i])
		var mp := c + Vector2.from_angle(float(i) * 2.4) * r * (0.1 + float(i % 5) * 0.16)
		draw_circle(mp, 4.0, Color(1.0, 0.9, 0.6) if s > 0 else Color(0.5, 0.5, 0.6))
	# ngắm
	var pull := aim - c
	if pull.length() > r * 1.15:
		pull = pull.normalized() * r * 1.15
	var ap := c + pull
	draw_arc(ap, 14.0, 0, TAU, 24, Color(1.0, 0.85, 0.5, 0.85), 2.0)
	draw_line(ap + Vector2(-20, 0), ap + Vector2(20, 0), Color(1.0, 0.85, 0.5, 0.6), 1.5)
	draw_line(ap + Vector2(0, -20), ap + Vector2(0, 20), Color(1.0, 0.85, 0.5, 0.6), 1.5)
	if charging:
		var bar := Rect2(c.x - 90.0, c.y + r + 34.0, 180.0, 12.0)
		draw_rect(bar, Color(0, 0, 0, 0.4))
		draw_rect(Rect2(bar.position.x, bar.position.y, 180.0 * power, 12.0), Color(0.46, 0.9, 0.6))
		draw_line(Vector2(bar.position.x + 90.0, bar.position.y - 4.0), Vector2(bar.position.x + 90.0, bar.position.y + 16.0), Color(1, 1, 1, 0.7), 2.0)
	if flash > 0.0:
		text_center(Vector2(c.x, c.y - r - 36.0), last_text, 30, Color(1.0, 0.9, 0.55, minf(flash, 1.0)))
	text_at(Vector2(c.x - r, c.y - r - 60.0), "CÒN %d PHI TIÊU" % darts_left, 18, UiKit.C_MUTED)
	text_at(Vector2(c.x + r - 150.0, c.y - r - 60.0), "LƯỢT: %d" % _mark_sum(), 18, accent.lightened(0.3))
