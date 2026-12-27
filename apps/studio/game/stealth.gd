extends ArcadeGame
## BÓNG ĐÊM: nấp và đi tránh tầm nhìn của lính, tới cửa ra thì qua màn.

const FOV := 0.55

var player := Vector2.ZERO
var target := Vector2.ZERO
var walls: Array = []
var guards: Array = []
var exit_pos := Vector2.ZERO
var level := 1
var caught := 0.0
var pulse := 0.0
var use_target := false


func _init() -> void:
	game_id = "stealth"
	game_title = "BÓNG ĐÊM"
	accent = Color(0.62, 0.72, 1.0)
	hint = "WASD hoặc mũi tên để đi · Chạm để đi tới chỗ chạm · Tránh tầm nhìn của lính · Tới cửa sáng"


func _game_reset() -> void:
	level = 1
	caught = 0.0
	pulse = 0.0
	_build()
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _room() -> Rect2:
	var w := minf(size.x - 220.0, 1080.0)
	var h := minf(size.y - 210.0, 560.0)
	return Rect2((size.x - w) * 0.5, 122.0 + maxf((size.y - 240.0 - h) * 0.5, 0.0), w, h)


func _build() -> void:
	var f := _room()
	player = Vector2(f.position.x + 70.0, f.end.y - 70.0)
	target = player
	use_target = false
	exit_pos = Vector2(f.end.x - 55.0, f.position.y + 55.0)
	walls.clear()
	var cx := f.get_center().x
	var cy := f.get_center().y
	walls.append(Rect2(cx - 220.0, cy - 120.0, 60.0, 260.0))
	walls.append(Rect2(cx + 90.0, cy - 190.0, 240.0, 54.0))
	walls.append(Rect2(cx + 150.0, cy + 90.0, 54.0, 180.0))
	guards.clear()
	var n := 2 + mini(level, 3)
	for i in n:
		var gy := f.position.y + 90.0 + i * (f.size.y - 160.0) / float(maxi(n, 1))
		var a := Vector2(f.position.x + 140.0, gy)
		var b := Vector2(f.end.x - 180.0, gy)
		guards.append({"a": a, "b": b, "t": _rng.randf(), "dir": 1.0, "speed": 0.16 + level * 0.02 + _rng.randf_range(0.0, 0.08), "facing": Vector2.RIGHT})


func _inside_wall(p: Vector2) -> bool:
	for w in walls:
		if w.has_point(p):
			return true
	return false


func _game_tick(delta: float) -> void:
	pulse += delta
	caught = maxf(0.0, caught - delta)
	var f := _room()
	var dir := Vector2.ZERO
	if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
		dir.x -= 1.0
	if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
		dir.x += 1.0
	if TouchPad.down(KEY_W) or TouchPad.down(KEY_UP):
		dir.y -= 1.0
	if TouchPad.down(KEY_S) or TouchPad.down(KEY_DOWN):
		dir.y += 1.0
	var speed := 240.0
	var next := player
	if dir != Vector2.ZERO:
		use_target = false
		next = player + dir.normalized() * speed * delta
	elif use_target:
		var to_t := target - player
		if to_t.length() > 6.0:
			next = player + to_t.normalized() * speed * delta
	var inner := f.grow(-22.0)
	next.x = clampf(next.x, inner.position.x, inner.end.x)
	next.y = clampf(next.y, inner.position.y, inner.end.y)
	if not _inside_wall(next):
		player = next
	else:
		if not _inside_wall(Vector2(next.x, player.y)):
			player = Vector2(next.x, player.y)
		elif not _inside_wall(Vector2(player.x, next.y)):
			player = Vector2(player.x, next.y)
	for g in guards:
		var a: Vector2 = g["a"]
		var b: Vector2 = g["b"]
		var t := float(g["t"]) + float(g["dir"]) * float(g["speed"]) * delta
		if t > 1.0:
			t = 1.0
			g["dir"] = -1.0
		elif t < 0.0:
			t = 0.0
			g["dir"] = 1.0
		g["t"] = t
		var pos := a.lerp(b, t)
		g["pos"] = pos
		var face := (b - a).normalized() * float(g["dir"])
		g["facing"] = face
		var to_p := player - pos
		if to_p.length() < 270.0 and to_p.length() > 1.0:
			if face.dot(to_p.normalized()) > cos(FOV):
				finish("Bị lính phát hiện ở màn %d" % level)
				return
	if player.distance_to(exit_pos) < 34.0:
		add_score(120 + level * 30)
		Audio.sfx("win")
		level += 1
		_build()
		return
	hint = "Màn %d · Tới cửa sáng · Đừng vào vùng sáng của lính" % level


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if pressed:
		target = pos
		use_target = true


func _game_draw() -> void:
	var f := _room()
	draw_rect(f, Color(0.07, 0.08, 0.14))
	draw_rect(f, Color(0.3, 0.36, 0.6, 0.5), false, 3.0)
	for i in 6:
		var gy := f.position.y + f.size.y * float(i) / 6.0
		draw_line(Vector2(f.position.x, gy), Vector2(f.end.x, gy), Color(1, 1, 1, 0.025), 1.0)
	for w in walls:
		draw_rect(w, Color(0.16, 0.18, 0.3))
		draw_rect(w, Color(0.4, 0.48, 0.8, 0.4), false, 1.5)
	# cửa ra
	var door := Rect2(exit_pos - Vector2(22, 28), Vector2(44, 56))
	draw_rect(door, Color(0.4, 0.95, 0.6, 0.3))
	draw_rect(door, Color(0.5, 0.95, 0.65, 0.9), false, 2.0)
	text_center(exit_pos + Vector2(0, -42.0), "CỬA RA", 13, Color(0.6, 0.95, 0.7))
	for g in guards:
		var gp: Vector2 = g.get("pos", g["a"])
		var face: Vector2 = g["facing"]
		var ang := face.angle()
		var cone := PackedVector2Array([gp])
		var pts := 12
		for i in pts + 1:
			var a := ang - FOV + float(i) / float(pts) * FOV * 2.0
			cone.append(gp + Vector2.from_angle(a) * 270.0)
		draw_colored_polygon(cone, Color(1.0, 0.85, 0.4, 0.1))
		draw_arc(gp, 270.0, ang - FOV, ang + FOV, 24, Color(1.0, 0.85, 0.4, 0.3), 2.0)
		draw_circle(gp, 13.0, Color(0.9, 0.4, 0.45))
		draw_arc(gp, 13.0, 0, TAU, 20, Color(1, 1, 1, 0.4), 2.0)
	# người chơi
	glow_circle(player, 14.0, Color(0.55, 0.85, 1.0))
	draw_arc(player, 20.0 + sin(pulse * 4.0) * 2.0, 0, TAU, 26, Color(0.55, 0.85, 1.0, 0.3), 2.0)
	if use_target:
		draw_arc(target, 10.0, 0, TAU, 18, Color(1, 1, 1, 0.35), 1.5)
	text_at(Vector2(f.position.x, f.position.y - 16.0), "MÀN %d" % level, 19, UiKit.C_TEXT)
	text_at(Vector2(f.end.x - 190.0, f.position.y - 16.0), "TRÁNH TẦM NHÌN", 14, UiKit.C_MUTED)
