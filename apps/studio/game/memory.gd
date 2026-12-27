extends ArcadeGame
## GHI NHỚ: lật từng cặp thẻ giống nhau, nhớ vị trí.

const COLS := 4
const ROWS := 4

var cards: Array = []
var flipped: Array = []
var matched := 0
var lock := false
var pulse := 0.0
var grid_n := 4
var time_left := 0.0
var timer_mode := false
var peek_t := 0.0
var color_theme := 0
var pairs_total := 8


func _init() -> void:
	game_id = "memory"
	game_title = "GHI NHỚ"
	accent = Color(0.7, 0.6, 1.0)
	hint = "Chạm thẻ để lật · Tìm cặp giống nhau"


func _game_reset() -> void:
	Audio.play_music("hub")
	cards.clear()
	flipped.clear()
	matched = 0
	lock = false
	pulse = 0.0
	peek_t = 0.0
	combo = 0
	pairs_total = grid_n * grid_n / 2
	var symbols := ["★", "●", "■", "▲", "◆", "♥", "♣", "♠", "♠", "♠", "♠", "♠", "♠", "♠", "♠", "♠"]
	var deck: Array = []
	for i in pairs_total:
		deck.append(symbols[i % symbols.size()])
		deck.append(symbols[i % symbols.size()])
	deck.shuffle()
	for i in grid_n * grid_n:
		cards.append({"sym": deck[i], "open": false, "done": false})
	if timer_mode:
		time_left = 60.0
	else:
		time_left = 0.0
	# peek ban đầu
	peek_t = 2.0
	for c in cards:
		c["open"] = true
	show_tutorial("Lật từng cặp thẻ giống nhau. P đổi chế độ thời gian, G xem trước. ESC tạm dừng.")


func _board() -> Rect2:
	var side := minf(size.x - 220.0, size.y - 180.0)
	return Rect2((size.x - side) * 0.5, 118.0 + maxf((size.y - 200.0 - side) * 0.5, 0.0), side, side)


func _cell_at(p: Vector2) -> int:
	var b := _board()
	var cell := b.size.x / grid_n
	var x := int((p.x - b.position.x) / cell)
	var y := int((p.y - b.position.y) / cell)
	if x < 0 or y < 0 or x >= grid_n or y >= grid_n:
		return -1
	return y * grid_n + x


func _game_tick(delta: float) -> void:
	pulse += delta
	if peek_t > 0.0:
		peek_t -= delta
		if peek_t <= 0.0:
			for c in cards:
				if not bool(c["done"]):
					c["open"] = false
	if timer_mode and time_left > 0.0:
		time_left -= delta
		if time_left <= 0.0:
			time_left = 0.0
			finish("Hết giờ · %d/%d cặp" % [matched / 2, pairs_total])
			return
	if lock and flipped.size() == 2:
		var a: Dictionary = cards[flipped[0]]
		var b: Dictionary = cards[flipped[1]]
		if a["sym"] == b["sym"]:
			a["done"] = true
			b["done"] = true
			matched += 1
			combo += 1
			add_score(20 * combo)
			spawn_particle(Vector2(0.0, 0.0), accent, 8)
			Audio.sfx("win", -6.0)
			if matched >= pairs_total:
				finish("Hoàn thành · Điểm %d" % score)
		else:
			a["open"] = false
			b["open"] = false
			combo = 0
			shake(5.0, 0.15)
			Audio.sfx("hurt", -8.0)
		flipped.clear()
		lock = false
	hint = "Điểm %s · Cặp %d/%d%s" % [UiKit.format_number(score), matched / 1, pairs_total, (" · %ds" % int(time_left) if timer_mode else "")]


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed or lock:
		return
	var idx := _cell_at(pos)
	if idx < 0:
		return
	var c: Dictionary = cards[idx]
	if c["done"] or c["open"]:
		return
	c["open"] = true
	flipped.append(idx)
	if flipped.size() >= 2:
		lock = true


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_T:
		timer_mode = not timer_mode
		_game_reset()
		Audio.sfx("click")
	elif key == KEY_G and peek_t <= 0.0:
		peek_t = 2.0
		for c in cards:
			if not bool(c["done"]):
				c["open"] = true
		Audio.sfx("powerup", -6.0)
	elif key == KEY_PLUS or key == KEY_EQUAL:
		if grid_n < 6:
			grid_n += 2
			_game_reset()
			Audio.sfx("click")
	elif key == KEY_MINUS:
		if grid_n > 2:
			grid_n -= 2
			_game_reset()
			Audio.sfx("click")


func _game_draw() -> void:
	var b := _board()
	var cell := b.size.x / grid_n
	for y in grid_n:
		for x in grid_n:
			var idx := y * grid_n + x
			var c: Dictionary = cards[idx]
			var p := Rect2(b.position.x + x * cell + 6.0, b.position.y + y * cell + 6.0, cell - 12.0, cell - 12.0)
			if bool(c["done"]):
				draw_rect(p, Color(0.2, 0.6, 0.35))
			elif bool(c["open"]):
				draw_rect(p, Color(0.95, 0.95, 1.0))
				text_center(p.get_center(), str(c["sym"]), int(cell * 0.5), Color(0.1, 0.1, 0.2))
			else:
				draw_rect(p, Color(0.25, 0.28, 0.45))
				draw_rect(p, Color(1, 1, 1, 0.15), false, 2.0)
	text_at(Vector2(b.position.x, b.position.y - 24.0), "ĐIỂM %s" % UiKit.format_number(score), 20, accent.lightened(0.3))
