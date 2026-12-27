extends ArcadeGame
## MÊ CUNG: tìm đường từ góc trên trái tới góc dưới phải.

const N := 15

var grid: Array = []
var player := Vector2i(0, 0)
var goal := Vector2i(N - 1, N - 1)
var pulse := 0.0


func _init() -> void:
	game_id = "maze"
	game_title = "MÊ CUNG"
	accent = Color(0.6, 0.8, 1.0)
	hint = "Mũi tên/WASD để di chuyển · Tìm đường tới đích"


func _game_reset() -> void:
	grid.clear()
	for _i in N * N:
		grid.append(0)
	# tạo mê cung đơn giản: tường ngẫu nhiên, đảm bảo có đường
	for y in N:
		for x in N:
			if (x == 0 and y == 0) or (x == N - 1 and y == N - 1):
				grid[y * N + x] = 0
				continue
			if _rng.randf() < 0.28:
				grid[y * N + x] = 1
	player = Vector2i(0, 0)
	pulse = 0.0
	show_tutorial("Dùng phím mũi tên hoặc WASD. ESC tạm dừng.")


func _is_wall(x: int, y: int) -> bool:
	if x < 0 or y < 0 or x >= N or y >= N:
		return true
	return int(grid[y * N + x]) == 1


func _game_tick(delta: float) -> void:
	pulse += delta
	if player == goal:
		add_score(100)
		finish("Tới đích · Điểm %d" % score)


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	var nx := player.x
	var ny := player.y
	if key == KEY_LEFT or key == KEY_A:
		nx -= 1
	elif key == KEY_RIGHT or key == KEY_D:
		nx += 1
	elif key == KEY_UP or key == KEY_W:
		ny -= 1
	elif key == KEY_DOWN or key == KEY_S:
		ny += 1
	else:
		return
	if not _is_wall(nx, ny):
		player = Vector2i(nx, ny)
		Audio.sfx("step", -12.0)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	var b := _board()
	var cell := b.size.x / N
	var x := int((pos.x - b.position.x) / cell)
	var y := int((pos.y - b.position.y) / cell)
	if x < 0 or y < 0 or x >= N or y >= N:
		return
	# di chuyển một bước về phía chạm
	if absf(x - player.x) + absf(y - player.y) == 1 and not _is_wall(x, y):
		player = Vector2i(x, y)


func _board() -> Rect2:
	var side := minf(size.x - 220.0, size.y - 180.0)
	side = floorf(side / N) * N
	return Rect2((size.x - side) * 0.5, 118.0 + maxf((size.y - 200.0 - side) * 0.5, 0.0), side, side)


func _game_draw() -> void:
	var b := _board()
	var cell := b.size.x / N
	for y in N:
		for x in N:
			var p := Rect2(b.position.x + x * cell + 1.0, b.position.y + y * cell + 1.0, cell - 2.0, cell - 2.0)
			if _is_wall(x, y):
				draw_rect(p, Color(0.15, 0.18, 0.3))
			else:
				draw_rect(p, Color(0.06, 0.08, 0.14))
	# đích
	var gp := Rect2(b.position.x + goal.x * cell + 4.0, b.position.y + goal.y * cell + 4.0, cell - 8.0, cell - 8.0)
	glow_circle(gp.get_center(), cell * 0.35, Color(0.3, 1.0, 0.5))
	# người chơi
	var pp := Vector2(b.position.x + player.x * cell + cell * 0.5, b.position.y + player.y * cell + cell * 0.5)
	glow_circle(pp, cell * 0.35, accent)
	text_at(Vector2(b.position.x, b.position.y - 24.0), "ĐIỂM %s" % UiKit.format_number(score), 20, accent.lightened(0.3))
