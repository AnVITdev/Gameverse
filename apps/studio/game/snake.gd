extends ArcadeGame
## RẮN SĂN MỒI: điều khiển rắn ăn mồi, dài thêm, đụng tường hoặc thân thì thua.

const GRID := 22

var snake: Array[Vector2i] = []
var dir := Vector2i(1, 0)
var next_dir := Vector2i(1, 0)
var food := Vector2i(5, 5)
var golden_food := Vector2i(-1, -1)
var golden_t := 0.0
var speed_boost_t := 0.0
var move_t := 0.0
var speed := 0.18
var pulse := 0.0
var wrap_mode := false
var obstacles: Array = []
var slow_t := 0.0
var color_theme := 0
var level := 1


func _init() -> void:
	game_id = "snake"
	game_title = "RẮN SĂN MỒI"
	accent = Color(0.5, 0.95, 0.6)
	hint = "Mũi tên/WASD để rẽ · Ăn mồi để dài · Đụng tường hoặc thân thì thua"


func _game_reset() -> void:
	Audio.play_music("snake")
	snake.clear()
	snake.append(Vector2i(GRID / 2, GRID / 2))
	snake.append(Vector2i(GRID / 2 - 1, GRID / 2))
	snake.append(Vector2i(GRID / 2 - 2, GRID / 2))
	dir = Vector2i(1, 0)
	next_dir = Vector2i(1, 0)
	_place_food()
	move_t = 0.0
	speed = 0.18
	pulse = 0.0
	obstacles.clear()
	slow_t = 0.0
	golden_food = Vector2i(-1, -1)
	golden_t = 0.0
	speed_boost_t = 0.0
	level = 1
	show_tutorial("Dùng phím mũi tên hoặc WASD. O đổi chế độ xuyên tường, T đổi màu. ESC tạm dừng.")


func _add_obstacle() -> void:
	var tries := 0
	while tries < 100:
		tries += 1
		var p := Vector2i(_rng.randi_range(1, GRID - 2), _rng.randi_range(1, GRID - 2))
		if not snake.has(p) and p != food and not obstacles.has(p):
			obstacles.append(p)
			return


func _place_food() -> void:
	var tries := 0
	while tries < 1000:
		tries += 1
		var p := Vector2i(_rng.randi_range(1, GRID - 2), _rng.randi_range(1, GRID - 2))
		if not snake.has(p):
			food = p
			return


func _board() -> Rect2:
	var side := minf(size.x - 220.0, size.y - 200.0)
	side = floorf(side / GRID) * GRID
	return Rect2((size.x - side) * 0.5, 118.0 + maxf((size.y - 220.0 - side) * 0.5, 0.0), side, side)


func _game_tick(delta: float) -> void:
	pulse += delta
	slow_t = maxf(0.0, slow_t - delta)
	speed_boost_t = maxf(0.0, speed_boost_t - delta)
	golden_t = maxf(0.0, golden_t - delta)
	if golden_t <= 0.0 and golden_food.x >= 0:
		golden_food = Vector2i(-1, -1)
	if golden_food.x < 0 and _rng.randf() < 0.005:
		golden_food = Vector2i(_rng.randi_range(1, GRID - 2), _rng.randi_range(1, GRID - 2))
		golden_t = 6.0
	var cur_speed := speed
	if speed_boost_t > 0.0:
		cur_speed *= 1.6
	if slow_t > 0.0:
		cur_speed *= 0.6
	move_t += delta
	if move_t < cur_speed:
		return
	move_t = 0.0
	dir = next_dir
	var head: Vector2i = snake[0] + dir
	if wrap_mode:
		head.x = (head.x + GRID) % GRID
		head.y = (head.y + GRID) % GRID
	else:
		if head.x < 0 or head.y < 0 or head.x >= GRID or head.y >= GRID:
			shake(10.0, 0.3)
			finish("Đụng tường · Điểm %d" % score)
			return
	if snake.has(head) or obstacles.has(head):
		shake(10.0, 0.3)
		finish("Đụng thân/vật cản · Điểm %d" % score)
		return
	snake.insert(0, head)
	if head == golden_food:
		add_score(50)
		spawn_particle(Vector2(head.x, head.y), Color(1.0, 0.85, 0.3), 12)
		golden_food = Vector2i(-1, -1)
		golden_t = 0.0
		Audio.sfx("win", -6.0)
	elif head == food:
		add_score(10)
		spawn_particle(Vector2(head.x, head.y), accent, 8)
		_place_food()
		speed = maxf(0.07, speed - 0.004)
		if _rng.randf() < 0.2:
			speed_boost_t = 4.0
			Audio.sfx("powerup", -6.0)
		level = 1 + score / 50
		# thêm vật cản mỗi 50 điểm
		if score % 50 == 0 and score > 0:
			_add_obstacle()
		# power-up ngẫu nhiên
		if _rng.randf() < 0.25:
			slow_t = 3.0
			Audio.sfx("powerup", -6.0)
		Audio.sfx("pickup", -6.0)
	else:
		snake.pop_back()
	hint = "Điểm %s · Độ dài %d · Cấp %d%s" % [UiKit.format_number(score), snake.size(), level, (" · CHẬM" if slow_t > 0.0 else "") + (" · TĂNG TỐC" if speed_boost_t > 0.0 else "") + (" · XUYÊN" if wrap_mode else "")]


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_O:
		wrap_mode = not wrap_mode
		Audio.sfx("click")
		return
	if key == KEY_T:
		color_theme = (color_theme + 1) % 3
		Audio.sfx("click")
		return
	if key == KEY_LEFT or key == KEY_A:
		if dir != Vector2i(1, 0):
			next_dir = Vector2i(-1, 0)
	elif key == KEY_RIGHT or key == KEY_D:
		if dir != Vector2i(-1, 0):
			next_dir = Vector2i(1, 0)
	elif key == KEY_UP or key == KEY_W:
		if dir != Vector2i(0, 1):
			next_dir = Vector2i(0, -1)
	elif key == KEY_DOWN or key == KEY_S:
		if dir != Vector2i(0, -1):
			next_dir = Vector2i(0, 1)


func _game_draw() -> void:
	var b := _board()
	var cell := b.size.x / GRID
	for y in GRID:
		for x in GRID:
			var p := Rect2(b.position.x + x * cell + 1.0, b.position.y + y * cell + 1.0, cell - 2.0, cell - 2.0)
			draw_rect(p, Color(0.06, 0.08, 0.14))
	for o in obstacles:
		var op := Rect2(b.position.x + o.x * cell + 2.0, b.position.y + o.y * cell + 2.0, cell - 4.0, cell - 4.0)
		draw_rect(op, Color(0.9, 0.3, 0.3))
		draw_rect(op, Color(1, 1, 1, 0.2), false, 1.0)
	for i in snake.size():
		var s: Vector2i = snake[i]
		var p := Rect2(b.position.x + s.x * cell + 2.0, b.position.y + s.y * cell + 2.0, cell - 4.0, cell - 4.0)
		var col := accent if i == 0 else accent.darkened(0.35)
		if color_theme == 1:
			col = Color(0.3, 0.8, 1.0) if i == 0 else Color(0.2, 0.5, 0.7)
		elif color_theme == 2:
			col = Color(1.0, 0.8, 0.3) if i == 0 else Color(0.7, 0.5, 0.2)
		draw_rect(p, col)
	var fp := Rect2(b.position.x + food.x * cell + 4.0, b.position.y + food.y * cell + 4.0, cell - 8.0, cell - 8.0)
	glow_circle(fp.get_center(), cell * 0.3, Color(1.0, 0.4, 0.45))
	if golden_food.x >= 0:
		var gp := Rect2(b.position.x + golden_food.x * cell + 2.0, b.position.y + golden_food.y * cell + 2.0, cell - 4.0, cell - 4.0)
		glow_circle(gp.get_center(), cell * 0.4, Color(1.0, 0.85, 0.3))
	text_at(Vector2(b.position.x, b.position.y - 24.0), "ĐIỂM %s" % UiKit.format_number(score), 20, accent.lightened(0.3))
