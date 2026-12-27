extends ArcadeGame
## GÕ NHANH: từ tiếng Việt không dấu rơi xuống, gõ đúng để ghi điểm.

const WORDS := [
	"meo", "cho", "banh", "nha", "hoa", "sach", "but", "com", "ca", "ga",
	"tra", "sua", "ban", "ghe", "cua", "dao", "kem", "pho", "xoai", "dua",
	"bap", "tep", "vit", "ngua", "mua", "nang", "gio", "may", "sao", "bien",
]

var fallers: Array = []
var lives_left := 3
var spawn_t := 0.6
var speed := 30.0
var shake_amt := 0.0
var pulse := 0.0


func _init() -> void:
	game_id = "typing"
	game_title = "GÕ NHANH"
	accent = Color(0.64, 0.9, 0.72)
	hint = "Gõ đúng từ đang rơi bằng bàn phím · Từ chạm đáy sẽ mất một mạng · Có 3 mạng"


func _game_reset() -> void:
	fallers.clear()
	lives_left = 3
	spawn_t = 0.6
	speed = 30.0
	shake_amt = 0.0
	pulse = 0.0
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _spawn() -> void:
	if fallers.size() >= 4:
		return
	var word: String = WORDS[_rng.randi_range(0, WORDS.size() - 1)]
	var x := _rng.randf_range(120.0, size.x - 220.0)
	fallers.append({"word": word, "x": x, "y": 150.0, "typed": 0, "speed": speed * _rng.randf_range(0.85, 1.15)})


func _active_index() -> int:
	var best := -1
	var best_y := -1.0
	for i in fallers.size():
		if int(fallers[i]["typed"]) > 0:
			return i
		if float(fallers[i]["y"]) > best_y:
			best_y = float(fallers[i]["y"])
			best = i
	return best


func _game_tick(delta: float) -> void:
	pulse += delta
	shake_amt = maxf(0.0, shake_amt - delta)
	speed = 30.0 + play_time * 0.55
	spawn_t -= delta
	if spawn_t <= 0.0:
		_spawn()
		spawn_t = maxf(0.9, 2.4 - play_time * 0.02)
	var floor_y := size.y - 190.0
	for i in range(fallers.size() - 1, -1, -1):
		var f: Dictionary = fallers[i]
		f["y"] = float(f["y"]) + float(f["speed"]) * delta
		if float(f["y"]) >= floor_y:
			fallers.remove_at(i)
			lives_left -= 1
			Audio.sfx("hurt", -4.0)
			shake_amt = 0.4
			if lives_left <= 0:
				finish("Hết mạng · Điểm %d" % score)
				return
	hint = "Mạng %d · Điểm %s · Gõ từ rơi xuống" % [lives_left, UiKit.format_number(score)]


func _game_key(key: int, pressed: bool) -> void:
	if not pressed or state != "play":
		return
	var ch := OS.get_keycode_string(key).to_lower()
	if ch.length() != 1:
		return
	var idx := _active_index()
	if idx < 0:
		return
	var f: Dictionary = fallers[idx]
	var word := str(f["word"])
	var typed := int(f["typed"])
	if typed < word.length() and word[typed] == ch:
		f["typed"] = typed + 1
		Audio.sfx("click", -15.0, 1.4)
		if int(f["typed"]) >= word.length():
			add_score(word.length() * 8)
			fallers.remove_at(idx)
			Audio.sfx("pickup", -6.0)
	else:
		f["typed"] = 0
		shake_amt = 0.25
		Audio.sfx("hurt", -14.0)


func _game_draw() -> void:
	var gy := size.y - 190.0
	draw_rect(Rect2(0, gy, size.x, 4.0), Color(1.0, 0.5, 0.5, 0.35))
	var off := Vector2(sin(pulse * 40.0) * 6.0 * shake_amt, 0)
	for f in fallers:
		var word := str(f["word"])
		var typed := int(f["typed"])
		var p := Vector2(float(f["x"]), float(f["y"])) + off
		draw_rect(Rect2(p.x - 12.0, p.y - 26.0, 24.0 * word.length() + 10.0, 40.0), Color(0.1, 0.12, 0.2, 0.8))
		if typed > 0:
			draw_rect(Rect2(p.x - 12.0, p.y - 26.0, 24.0 * word.length() + 10.0, 40.0), Color(0.5, 0.9, 0.65, 0.35), false, 2.0)
			var done := word.substr(0, typed)
			var rest := word.substr(typed)
			text_at(p, done, 30, Color(0.5, 0.95, 0.65))
			text_at(p + Vector2(UiKit.font("bold").get_string_size(done, HORIZONTAL_ALIGNMENT_LEFT, -1, 30).x, 0), rest, 30, Color(0.95, 0.97, 1.0))
		else:
			text_at(p, word, 30, Color(0.9, 0.94, 1.0))
	for i in 3:
		var c := Color(1.0, 0.45, 0.45) if i < lives_left else Color(1, 1, 1, 0.15)
		draw_circle(Vector2(70.0 + i * 34.0, 104.0), 11.0, c)
	text_at(Vector2(size.x - 260.0, 112.0), "ĐIỂM %s" % UiKit.format_number(score), 22, accent.lightened(0.3))
	text_center(Vector2(size.x * 0.5, size.y - 140.0), "GÕ TỪ ĐANG RƠI", 18, Color(0.9, 0.95, 1.0, 0.5))
