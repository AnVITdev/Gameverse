extends ArcadeGame
## NÔNG TRẠI VUI: làm đất, gieo, tưới, chờ chín, thu hoạch bán lấy vàng.

const N := 4
const GOAL := 340

var plots: Array = []
var sel := Vector2i(0, 0)
var money := 0
var time_left := 160.0
var pulse := 0.0
var flash := ""
var flash_t := 0.0


func _init() -> void:
	game_id = "farming"
	game_title = "NÔNG TRẠI VUI"
	accent = Color(0.62, 0.9, 0.5)
	hint = "Mũi tên chọn ô · Space hoặc chạm để làm đất, gieo, tưới, thu hoạch · Đạt mục tiêu vàng"


func _game_reset() -> void:
	plots.clear()
	for _i in N * N:
		plots.append({"state": 0, "growth": 0.0, "wet": 0.0})
	sel = Vector2i(0, 0)
	money = 0
	time_left = 160.0
	pulse = 0.0
	flash = ""
	flash_t = 0.0
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _act(x: int, y: int) -> void:
	var p: Dictionary = plots[y * N + x]
	var st := int(p["state"])
	if st == 0:
		p["state"] = 1
		Audio.sfx("place", -8.0)
	elif st == 1:
		p["state"] = 2
		p["growth"] = 0.0
		p["wet"] = 0.0
		Audio.sfx("pickup", -8.0)
	elif st == 2:
		if float(p["growth"]) >= 1.0:
			money += 45
			add_score(45)
			p["state"] = 0
			p["growth"] = 0.0
			p["wet"] = 0.0
			flash = "THU HOẠCH +45 vàng"
			flash_t = 1.0
			Audio.sfx("levelup")
			if money >= GOAL:
				finish("Đạt %d vàng mục tiêu" % GOAL)
		else:
			p["wet"] = 6.0
			Audio.sfx("click", -6.0, 1.2)


func _game_tick(delta: float) -> void:
	pulse += delta
	flash_t = maxf(0.0, flash_t - delta)
	time_left -= delta
	for p in plots:
		if float(p["wet"]) > 0.0:
			p["wet"] = maxf(0.0, float(p["wet"]) - delta)
		if int(p["state"]) == 2 and float(p["wet"]) > 0.0 and float(p["growth"]) < 1.0:
			p["growth"] = minf(1.0, float(p["growth"]) + delta * 0.32)
	if time_left <= 0.0:
		finish("Hết giờ · Kiếm được %d vàng" % money)
		return
	var ripe := 0
	for p2 in plots:
		if int(p2["state"]) == 2 and float(p2["growth"]) >= 1.0:
			ripe += 1
	hint = "Vàng %d/%d · Còn %ds · Chín %d ô" % [money, GOAL, int(ceil(maxf(time_left, 0.0))), ripe]


func _grid() -> Rect2:
	var side := minf(size.x - 320.0, size.y - 250.0)
	side = floorf(maxf(side, 200.0) / N) * N
	return Rect2((size.x - side) * 0.5, 130.0 + maxf((size.y - 280.0 - side) * 0.5, 0.0), side, side)


func _cell_at(pos: Vector2) -> Vector2i:
	var g := _grid()
	var cell := g.size.x / N
	var x := int((pos.x - g.position.x) / cell)
	var y := int((pos.y - g.position.y) / cell)
	if x < 0 or y < 0 or x >= N or y >= N:
		return Vector2i(-1, -1)
	return Vector2i(x, y)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	var c := _cell_at(pos)
	if c.x >= 0:
		sel = c
		_act(c.x, c.y)


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_LEFT:
		sel.x = maxi(0, sel.x - 1)
	elif key == KEY_RIGHT:
		sel.x = mini(N - 1, sel.x + 1)
	elif key == KEY_UP:
		sel.y = maxi(0, sel.y - 1)
	elif key == KEY_DOWN:
		sel.y = mini(N - 1, sel.y + 1)
	elif key == KEY_SPACE or key == KEY_ENTER:
		_act(sel.x, sel.y)


func _game_draw() -> void:
	var g := _grid()
	var cell := g.size.x / N
	for y in N:
		for x in N:
			var p: Dictionary = plots[y * N + x]
			var r := Rect2(g.position.x + x * cell + 4.0, g.position.y + y * cell + 4.0, cell - 8.0, cell - 8.0)
			var st := int(p["state"])
			var soil := Color(0.3, 0.22, 0.16)
			if st == 1:
				soil = Color(0.42, 0.3, 0.2)
			draw_rect(r, soil)
			if float(p["wet"]) > 0.0:
				draw_rect(r, Color(0.2, 0.4, 0.6, 0.22))
			for i in 4:
				var ly := r.position.y + 14.0 + i * (r.size.y - 20.0) / 4.0
				draw_line(Vector2(r.position.x + 8.0, ly), Vector2(r.end.x - 8.0, ly), Color(0, 0, 0, 0.18), 2.0)
			if st == 2:
				var growth := clampf(float(p["growth"]), 0.0, 1.0)
				var h := (r.size.y - 40.0) * growth
				var cx := r.get_center().x
				var base_y := r.end.y - 16.0
				draw_line(Vector2(cx, base_y), Vector2(cx, base_y - h), Color(0.3, 0.7, 0.3), 4.0)
				draw_circle(Vector2(cx, base_y - h), 10.0 + growth * 12.0, Color(0.4, 0.86, 0.4) if growth < 1.0 else Color(1.0, 0.85, 0.35))
				if growth >= 1.0:
					draw_arc(Vector2(cx, base_y - h), 22.0, 0, TAU, 20, Color(1, 1, 0.7, 0.5 + sin(pulse * 4.0) * 0.3), 2.0)
			if Vector2i(x, y) == sel:
				draw_rect(r.grow(1.0), Color(1, 1, 1, 0.8), false, 3.0)
			var tag := "ĐẤT" if st == 0 else ("LUỐNG" if st == 1 else "CÂY")
			text_at(Vector2(r.position.x + 8.0, r.position.y + 18.0), tag, 11, Color(1, 1, 1, 0.35))
	if flash_t > 0.0:
		text_center(Vector2(g.get_center().x, g.position.y - 26.0), flash, 24, Color(1.0, 0.92, 0.5, minf(flash_t, 1.0)))
	text_at(Vector2(g.position.x - 250.0, g.position.y + 20.0), "VÀNG", 15, UiKit.C_MUTED)
	text_at(Vector2(g.position.x - 250.0, g.position.y + 48.0), str(money), 40, accent.lightened(0.3))
	text_at(Vector2(g.position.x - 250.0, g.position.y + 112.0), "MỤC TIÊU", 15, UiKit.C_MUTED)
	text_at(Vector2(g.position.x - 250.0, g.position.y + 138.0), str(GOAL), 26, UiKit.C_TEXT)
	text_at(Vector2(g.position.x - 250.0, g.position.y + 200.0), "CÒN LẠI", 15, UiKit.C_MUTED)
	text_at(Vector2(g.position.x - 250.0, g.position.y + 224.0), "%ds" % int(ceil(maxf(time_left, 0.0))), 26, UiKit.C_TEXT)
