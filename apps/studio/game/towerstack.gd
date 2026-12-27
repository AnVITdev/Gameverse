extends ArcadeGame
## XẾP THÁP: khối lắc qua lại, thả đúng để xếp cao, lệch quá thì thua.

const BLOCK_H := 26.0

var blocks: Array = []
var cur_x := 0.0
var cur_w := 200.0
var dir := 1.0
var cam := 0.0
var speed := 160.0
var flash := ""
var flash_t := 0.0
var pulse := 0.0


func _init() -> void:
	game_id = "towerstack"
	game_title = "XẾP THÁP"
	accent = Color(0.66, 0.72, 1.0)
	hint = "Space hoặc chạm để thả khối · Tháp càng cao điểm càng nhiều · Lệch hết khối là thua"


func _game_reset() -> void:
	blocks.clear()
	cur_w = 220.0
	blocks.append({"x": size.x * 0.5, "w": cur_w})
	cur_x = size.x * 0.5
	dir = 1.0
	cam = 0.0
	speed = 150.0
	flash = ""
	flash_t = 0.0
	pulse = 0.0
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _base_y() -> float:
	return size.y - 110.0


func _drop() -> void:
	if state != "play":
		return
	var top: Dictionary = blocks[blocks.size() - 1]
	var tx: float = top["x"]
	var tw: float = top["w"]
	var left := maxf(cur_x - cur_w * 0.5, tx - tw * 0.5)
	var right := minf(cur_x + cur_w * 0.5, tx + tw * 0.5)
	var new_w := right - left
	if new_w <= 4.0:
		finish("Khối lệch quá, tháp đổ")
		return
	var new_x := (left + right) * 0.5
	var perfect := absf(new_x - tx) < 6.0
	blocks.append({"x": new_x, "w": new_w})
	add_score(10 + blocks.size() / 2 + (20 if perfect else 0))
	flash = "HOÀN HẢO! +20" if perfect else ""
	flash_t = 0.8
	Audio.sfx("levelup" if perfect else "place", -4.0)
	cur_w = new_w
	cur_x = new_x if perfect else new_x
	var f := _field()
	cur_x = _rng.randf_range(f.position.x + cur_w * 0.5, f.end.x - cur_w * 0.5)
	dir = 1.0 if _rng.randf() < 0.5 else -1.0
	speed = minf(speed + 5.0, 420.0)


func _field() -> Rect2:
	return Rect2(90.0, 120.0, size.x - 180.0, size.y - 200.0)


func _block_y(index: int) -> float:
	return _base_y() - float(index + 1) * BLOCK_H + cam


func _game_tick(delta: float) -> void:
	pulse += delta
	flash_t = maxf(0.0, flash_t - delta)
	var f := _field()
	cur_x += dir * speed * delta
	if cur_x > f.end.x - cur_w * 0.5:
		cur_x = f.end.x - cur_w * 0.5
		dir = -1.0
	if cur_x < f.position.x + cur_w * 0.5:
		cur_x = f.position.x + cur_w * 0.5
		dir = 1.0
	var top_y := _block_y(blocks.size())
	var limit := size.y * 0.32
	if top_y < limit:
		cam += (limit - top_y) * minf(delta * 8.0, 1.0)
	hint = "Tầng %d · Điểm %s · Tốc độ %d" % [blocks.size(), UiKit.format_number(score), int(speed)]


func _game_tap(_pos: Vector2, pressed: bool) -> void:
	if pressed:
		_drop()


func _game_key(key: int, pressed: bool) -> void:
	if pressed and (key == KEY_SPACE or key == KEY_ENTER):
		_drop()


func _game_draw() -> void:
	var f := _field()
	draw_rect(Rect2(0, _base_y() + cam + 6.0, size.x, size.y), Color(0.08, 0.1, 0.16))
	draw_line(Vector2(f.position.x - 20.0, _base_y() + 4.0), Vector2(f.end.x + 20.0, _base_y() + 4.0), Color(1, 1, 1, 0.16), 2.0)
	for i in blocks.size():
		var b: Dictionary = blocks[i]
		var bx: float = b["x"]
		var bw: float = b["w"]
		var y := _block_y(i)
		var col := accent.lerp(Color(1.0, 0.85, 0.5), float(i % 5) / 5.0)
		if i == blocks.size() - 1:
			col = Color(0.98, 0.92, 0.62)
		draw_rect(Rect2(bx - bw * 0.5, y, bw, BLOCK_H - 2.0), Color(col.r * 0.55, col.g * 0.55, col.b * 0.7, 0.96))
		draw_rect(Rect2(bx - bw * 0.5, y, bw, 6.0), col)
		draw_rect(Rect2(bx - bw * 0.5, y, bw, BLOCK_H - 2.0), Color(1, 1, 1, 0.12), false, 1.0)
	var y2 := _block_y(blocks.size())
	draw_rect(Rect2(cur_x - cur_w * 0.5, y2, cur_w, BLOCK_H - 2.0), Color(0.9, 0.95, 1.0, 0.92))
	draw_rect(Rect2(cur_x - cur_w * 0.5, y2, cur_w, BLOCK_H - 2.0), Color(1, 1, 1, 0.4), false, 1.0)
	if flash_t > 0.0:
		text_center(Vector2(size.x * 0.5, size.y * 0.24), flash, 28, Color(1.0, 0.9, 0.55, minf(flash_t, 1.0)))
	text_at(Vector2(f.position.x, 96.0), "TẦNG %d" % blocks.size(), 22, UiKit.C_TEXT)
