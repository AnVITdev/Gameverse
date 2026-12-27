extends ArcadeGame
## CÂU CÁ: thả lưỡi, nhấn đúng lúc cá cắn, giữ thanh kéo cá trước khi dây đứt.

var phase := "ready"
var time_left := 70.0
var bite_t := 0.0
var bite_window := 0.0
var fishes: Array = []
var hook := Vector2.ZERO
var reel_progress := 0.0
var marker := 0.0
var marker_dir := 1.0
var zone := 0.5
var zone_w := 0.26
var current_fish := {}
var pulse := 0.0
var flash := ""
var flash_t := 0.0


func _init() -> void:
	game_id = "fishing"
	game_title = "CÂU CÁ"
	accent = Color(0.42, 0.84, 1.0)
	hint = "Space hoặc chạm để thả lưỡi · Nhấn khi cá cắn · Nhấn đúng vạch xanh để kéo cá lên"


func _game_reset() -> void:
	phase = "ready"
	time_left = 70.0
	bite_t = 0.0
	bite_window = 0.0
	reel_progress = 0.0
	marker = 0.0
	marker_dir = 1.0
	flash = ""
	flash_t = 0.0
	pulse = 0.0
	fishes.clear()
	current_fish = {}
	var f := _water()
	for i in 7:
		fishes.append({"p": Vector2(_rng.randf_range(f.position.x + 50.0, f.end.x - 50.0), _rng.randf_range(f.position.y + 40.0, f.end.y - 40.0)), "v": Vector2(_rng.randf_range(-55.0, 55.0), 0.0), "c": _rng.randi_range(0, 3)})
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _water() -> Rect2:
	var w := minf(size.x - 220.0, 1040.0)
	var h := minf(size.y - 300.0, 400.0)
	return Rect2((size.x - w) * 0.5, 230.0 + maxf((size.y - 280.0 - h) * 0.5, 0.0), w, h)


func _fish_colors() -> Array:
	return [Color(0.98, 0.6, 0.35), Color(0.5, 0.9, 0.6), Color(0.6, 0.7, 1.0), Color(0.95, 0.85, 0.4)]


func _act() -> void:
	if state != "play":
		return
	if phase == "ready":
		phase = "wait"
		bite_t = _rng.randf_range(1.2, 2.8)
		hook = Vector2(_rng.randf_range(_water().position.x + 80.0, _water().end.x - 80.0), _water().position.y + 10.0)
		Audio.sfx("click", -8.0)
	elif phase == "wait":
		phase = "ready"
		Audio.sfx("hurt", -10.0)
	elif phase == "bite":
		phase = "reel"
		reel_progress = 0.0
		marker = 0.0
		marker_dir = 1.0
		zone = _rng.randf_range(0.3, 0.7)
		var sizes := ["nhỏ", "vừa", "lớn", "khổng lồ"]
		current_fish = {"size": _rng.randi_range(0, 3), "name": sizes[_rng.randi_range(0, 3)], "value": _rng.randi_range(20, 60)}
		Audio.sfx("pickup", -6.0)
	elif phase == "reel":
		if absf(marker - zone) < zone_w * 0.5:
			reel_progress += 0.34
			Audio.sfx("hit", -6.0, 1.2)
		else:
			reel_progress -= 0.16
			Audio.sfx("hurt", -10.0)
		if reel_progress >= 1.0:
			var val := int(current_fish.get("value", 20))
			add_score(val)
			flash = "CÂU ĐƯỢC CÁ %s +%d" % [str(current_fish.get("name", "")).to_upper(), val]
			flash_t = 1.4
			phase = "ready"
			Audio.sfx("win")
			reel_progress = 0.0
		elif reel_progress < 0.0:
			phase = "ready"
			reel_progress = 0.0
			flash = "DÂY CĂNG QUÁ, CÁ SỔNG MẤT"
			flash_t = 1.4
			Audio.sfx("lose", -6.0)


func _game_tick(delta: float) -> void:
	pulse += delta
	flash_t = maxf(0.0, flash_t - delta)
	time_left -= delta
	var f := _water()
	for fish in fishes:
		fish["p"] = Vector2(float(fish["p"].x) + float(fish["v"].x) * delta, float(fish["p"].y))
		if float(fish["p"].x) < f.position.x + 30.0 or float(fish["p"].x) > f.end.x - 30.0:
			fish["v"] = Vector2(-float(fish["v"].x), 0.0)
	if phase == "wait":
		hook.y += 34.0 * delta
		if hook.y > f.end.y - 40.0:
			hook.y = f.end.y - 40.0
		bite_t -= delta
		if bite_t <= 0.0:
			phase = "bite"
			bite_window = 1.0
			Audio.sfx("ring", -6.0)
	elif phase == "bite":
		bite_window -= delta
		hook.y += sin(pulse * 30.0) * 2.0
		if bite_window <= 0.0:
			phase = "ready"
			flash = "CÁ ĐÃ BƠI MẤT"
			flash_t = 1.0
	elif phase == "reel":
		marker += marker_dir * delta * 1.35
		if marker > 1.0:
			marker = 1.0
			marker_dir = -1.0
		elif marker < 0.0:
			marker = 0.0
			marker_dir = 1.0
		reel_progress = maxf(0.0, reel_progress - delta * 0.12)
	if time_left <= 0.0:
		finish("Hết giờ câu · Điểm %d" % score)
		return
	hint = "Còn %d giây · Điểm %s · %s" % [int(ceil(maxf(time_left, 0.0))), UiKit.format_number(score), _phase_text()]


func _phase_text() -> String:
	match phase:
		"ready":
			return "Nhấn để thả lưỡi"
		"wait":
			return "Chờ cá cắn câu…"
		"bite":
			return "CÁ CẮN! NHẤN NGAY!"
		"reel":
			return "Nhấn đúng vạch xanh để kéo"
	return ""


func _game_tap(_pos: Vector2, pressed: bool) -> void:
	if pressed:
		_act()


func _game_key(key: int, pressed: bool) -> void:
	if pressed and (key == KEY_SPACE or key == KEY_ENTER):
		_act()


func _game_draw() -> void:
	var f := _water()
	draw_rect(Rect2(0, 150.0, size.x, f.position.y - 150.0), Color(0.12, 0.16, 0.3))
	draw_rect(Rect2(0, f.position.y, size.x, f.end.y - f.position.y), Color(0.08, 0.24, 0.38))
	for i in 8:
		var wy := f.position.y + f.size.y * float(i) / 8.0
		draw_line(Vector2(0, wy), Vector2(size.x, wy), Color(0.3, 0.6, 0.8, 0.08), 2.0)
	var cols := _fish_colors()
	for fish in fishes:
		var p: Vector2 = fish["p"]
		var col: Color = cols[int(fish["c"])]
		var flip := 1.0 if float(fish["v"].x) >= 0.0 else -1.0
		draw_colored_polygon(PackedVector2Array([
			p + Vector2(16.0 * flip, 0),
			p + Vector2(-8.0 * flip, -9.0),
			p + Vector2(-8.0 * flip, 9.0),
		]), col)
		draw_circle(p + Vector2(10.0 * flip, -3.0), 2.0, Color(0.05, 0.06, 0.1))
	var boat := Vector2(size.x * 0.5, 168.0)
	draw_colored_polygon(PackedVector2Array([boat + Vector2(-60, 0), boat + Vector2(60, 0), boat + Vector2(42, 24), boat + Vector2(-42, 24)]), Color(0.5, 0.32, 0.2))
	draw_line(boat, Vector2(boat.x, 150.0), Color(0.9, 0.85, 0.7), 4.0)
	if phase == "wait" or phase == "bite" or phase == "reel":
		draw_line(Vector2(boat.x, 150.0), hook, Color(0.9, 0.9, 0.8, 0.7), 2.0)
		draw_circle(hook, 8.0, Color(0.95, 0.35, 0.35))
		if phase == "bite":
			draw_circle(hook, 16.0 + sin(pulse * 18.0) * 5.0, Color(1.0, 0.6, 0.4, 0.35))
	if phase == "reel":
		var bar := Rect2(size.x * 0.5 - 220.0, f.end.y + 34.0, 440.0, 22.0)
		draw_rect(bar, Color(0, 0, 0, 0.45))
		draw_rect(Rect2(bar.position.x + (zone - zone_w * 0.5) * 440.0, bar.position.y, zone_w * 440.0, 22.0), Color(0.42, 0.9, 0.6))
		draw_rect(Rect2(bar.position.x + marker * 440.0 - 3.0, bar.position.y - 6.0, 6.0, 34.0), Color(1, 1, 1))
		var prog := Rect2(size.x * 0.5 - 220.0, f.end.y + 68.0, 440.0, 12.0)
		draw_rect(prog, Color(0, 0, 0, 0.4))
		draw_rect(Rect2(prog.position.x, prog.position.y, 440.0 * clampf(reel_progress, 0.0, 1.0), 12.0), Color(1.0, 0.8, 0.35))
	if flash_t > 0.0:
		text_center(Vector2(size.x * 0.5, 190.0), flash, 26, Color(1.0, 0.92, 0.6, minf(flash_t, 1.0)))
	text_at(Vector2(f.position.x, f.position.y - 20.0), _phase_text(), 20, Color(0.85, 0.95, 1.0))
	text_at(Vector2(f.end.x - 200.0, f.position.y - 20.0), "CÒN %ds" % int(ceil(maxf(time_left, 0.0))), 20, accent.lightened(0.3))
