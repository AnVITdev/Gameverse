extends ArcadeGame
## GÔN MINI: kéo để ngắm lực, đưa bi vào lỗ qua vật cản, tính gậy theo par.
## Đời mới: 5 lỗ, cối xay quay, bọ đệm di động, bẫy cát, gió, sao theo par, combo, gợi ý đường bóng.

const BALL_R := 11.0
const HOLE_R := 16.0
const CAPTURE_BASE := 18.0
const SINK_TIME := 1.0
const AIM_MAX_PULL := 220.0
const SHOT_MIN_SPEED := 240.0
const SHOT_ADD_SPEED := 1250.0
const ROLL_DRAG := 0.34
const TOAST_DUR := 1.4

var holes: Array = []
var hole_i := 0
var _cur: Dictionary = {}
var ball := Vector2.ZERO
var vel := Vector2.ZERO
var strokes := 0
var total_strokes := 0
var total_par := 0
var total_stars := 0
var aiming := false
var aim_from := Vector2.ZERO
var aim_to := Vector2.ZERO
var key_angle := 0.0
var key_power := 0.64
var sunk := 0.0
var sink_from := Vector2.ZERO
var pulse := 0.0
var _obs_t := 0.0
var _hit_cd := 0.0
var _diff_scale := 1.0
var _last_diff := -1
var _wind := Vector2.ZERO
var _capture_r := CAPTURE_BASE
var _sand_drag := 0.1

# Tối ưu: cache sân đấu theo kích thước, palette nền và mảng đa giác tái sử dụng.
var _field_cache := Rect2()
var _field_size := Vector2.ZERO
var _field_valid := false
var _band_colors: Array[Color] = []
var _flag_poly := PackedVector2Array()
var _arrow_poly := PackedVector2Array()

# Gợi ý đường bóng: chỉ dựng lại khi ngắm/lực đổi, không tính mỗi khung hình.
var _guide_pts := PackedVector2Array()
var _guide_dirty := true

var trail: Array = []
var _toast_text := ""
var _toast_sub := ""
var _toast_color := Color.WHITE
var _toast_t := 0.0
var _hole_flash := 0.0
var _hud_left := ""
var _hud_compact := ""
var _hud_wind := ""


func _init() -> void:
	game_id = "minigolf"
	game_title = "GÔN MINI"
	accent = Color(0.46, 0.92, 0.6)
	hint = "Kéo từ bi ra sau rồi thả để đánh · Phím ←→ ngắm, ↑↓ lực, Space đánh"


func _game_reset() -> void:
	hole_i = 0
	total_strokes = 0
	total_par = 0
	total_stars = 0
	sunk = 0.0
	pulse = 0.0
	_obs_t = 0.0
	_hit_cd = 0.0
	_toast_t = 0.0
	_toast_text = ""
	_toast_sub = ""
	_hole_flash = 0.0
	_last_diff = -1
	_field_valid = false
	_guide_pts.clear()
	_guide_dirty = true
	_init_palette()
	_build_holes()
	_place_ball()
	show_tutorial("Kéo chuột/cảm ứng từ sau bi rồi thả để đánh. Phím: ←→ ngắm, ↑↓ lực, Space đánh. Đưa bi vào lỗ dưới par để nhận sao và combo. ESC tạm dừng.")


func _init_palette() -> void:
	if _band_colors.size() == 8:
		return
	_band_colors.clear()
	var c0 := Color(0.055, 0.205, 0.12)
	var c1 := Color(0.09, 0.3, 0.165)
	for i in 8:
		_band_colors.append(c0.lerp(c1, float(i) / 7.0))


func _build_holes() -> void:
	holes.clear()
	var f := _field()
	var o := f.position
	var w := f.size.x
	var h := f.size.y
	# 1. Đồi cỏ: làm quen, par 2, gió nhẹ.
	holes.append({
		"name": "ĐỒI CỎ",
		"start": o + Vector2(w * 0.18, h * 0.72),
		"hole": o + Vector2(w * 0.82, h * 0.28),
		"par": 2,
		"walls": [Rect2(o + Vector2(w * 0.42, h * 0.05), Vector2(26.0, h * 0.42))],
		"circles": [],
		"sands": [],
		"wind": Vector2(14.0, -4.0),
		"windmills": [],
		"movers": [],
	})
	# 2. Cối xay: cánh quạt quay giữa khe, par 3.
	holes.append({
		"name": "CỐI XAY",
		"start": o + Vector2(w * 0.14, h * 0.18),
		"hole": o + Vector2(w * 0.86, h * 0.82),
		"par": 3,
		"walls": [
			Rect2(o + Vector2(w * 0.45, h * 0.35), Vector2(w * 0.2, 26.0)),
			Rect2(o + Vector2(w * 0.45, h * 0.55), Vector2(w * 0.2, 26.0)),
		],
		"circles": [{"p": o + Vector2(w * 0.3, h * 0.55), "r": 30.0}],
		"sands": [],
		"wind": Vector2(28.0, 10.0),
		"windmills": [{"p": o + Vector2(w * 0.58, h * 0.45), "len": 92.0, "speed": 1.55, "phase": 0.0, "thick": 8.0}],
		"movers": [],
	})
	# 3. Hành lang: tường chắn giữa, bẫy cát bên phải, gió ngược.
	holes.append({
		"name": "HÀNH LANG",
		"start": o + Vector2(w * 0.5, h * 0.85),
		"hole": o + Vector2(w * 0.5, h * 0.15),
		"par": 3,
		"walls": [
			Rect2(o + Vector2(w * 0.12, h * 0.42), Vector2(w * 0.28, 24.0)),
			Rect2(o + Vector2(w * 0.6, h * 0.42), Vector2(w * 0.28, 24.0)),
			Rect2(o + Vector2(w * 0.3, h * 0.62), Vector2(w * 0.4, 22.0)),
		],
		"circles": [{"p": o + Vector2(w * 0.22, h * 0.25), "r": 24.0}, {"p": o + Vector2(w * 0.78, h * 0.25), "r": 24.0}],
		"sands": [{"p": o + Vector2(w * 0.82, h * 0.58), "r": 58.0}],
		"wind": Vector2(-26.0, 12.0),
		"windmills": [],
		"movers": [],
	})
	# 4. Cối xay gió: hai cối xay, bọ đệm ngang và cát góc.
	holes.append({
		"name": "CỐI XAY GIÓ",
		"start": o + Vector2(w * 0.12, h * 0.82),
		"hole": o + Vector2(w * 0.88, h * 0.18),
		"par": 4,
		"walls": [
			Rect2(o + Vector2(w * 0.24, h * 0.28), Vector2(w * 0.22, 24.0)),
			Rect2(o + Vector2(w * 0.54, h * 0.68), Vector2(w * 0.22, 24.0)),
		],
		"circles": [],
		"sands": [{"p": o + Vector2(w * 0.78, h * 0.78), "r": 55.0}],
		"wind": Vector2(44.0, -20.0),
		"windmills": [
			{"p": o + Vector2(w * 0.34, h * 0.55), "len": 84.0, "speed": 1.75, "phase": 0.0, "thick": 8.0},
			{"p": o + Vector2(w * 0.68, h * 0.35), "len": 84.0, "speed": -1.6, "phase": 1.1, "thick": 8.0},
		],
		"movers": [{"p": o + Vector2(w * 0.52, h * 0.52), "dir": Vector2(1.0, 0.0), "range": w * 0.07, "speed": 1.25, "phase": 0.0, "r": 25.0}],
	})
	# 5. Chung kết: cối xay trung tâm, hai bọ đệm, hai bẫy cát.
	holes.append({
		"name": "CHUNG KẾT",
		"start": o + Vector2(w * 0.5, h * 0.9),
		"hole": o + Vector2(w * 0.5, h * 0.1),
		"par": 4,
		"walls": [
			Rect2(o + Vector2(w * 0.18, h * 0.3), Vector2(w * 0.2, 24.0)),
			Rect2(o + Vector2(w * 0.62, h * 0.3), Vector2(w * 0.2, 24.0)),
		],
		"circles": [{"p": o + Vector2(w * 0.2, h * 0.55), "r": 24.0}, {"p": o + Vector2(w * 0.8, h * 0.55), "r": 24.0}],
		"sands": [{"p": o + Vector2(w * 0.18, h * 0.78), "r": 50.0}, {"p": o + Vector2(w * 0.82, h * 0.78), "r": 50.0}],
		"wind": Vector2(-36.0, -16.0),
		"windmills": [{"p": o + Vector2(w * 0.5, h * 0.5), "len": 108.0, "speed": 2.0, "phase": 0.4, "thick": 9.0}],
		"movers": [
			{"p": o + Vector2(w * 0.28, h * 0.68), "dir": Vector2(1.0, 0.0), "range": w * 0.09, "speed": 1.4, "phase": 0.0, "r": 23.0},
			{"p": o + Vector2(w * 0.72, h * 0.68), "dir": Vector2(-1.0, 0.0), "range": w * 0.09, "speed": 1.4, "phase": PI, "r": 23.0},
		],
	})


func _place_ball() -> void:
	_cur = holes[hole_i]
	ball = _cur["start"]
	vel = Vector2.ZERO
	strokes = 0
	aiming = false
	sunk = 0.0
	_obs_t = 0.0
	_hole_flash = 0.0
	trail.clear()
	_guide_pts.clear()
	key_angle = (Vector2(_cur["hole"]) - ball).angle()
	key_power = 0.64
	_last_diff = -1
	_apply_difficulty()
	_guide_dirty = true


func _apply_difficulty() -> void:
	_last_diff = difficulty
	_diff_scale = difficulty_scale()
	if _cur.is_empty():
		return
	_wind = Vector2(_cur["wind"]) * _diff_scale
	# Khó hơn: lỗ hút nhỏ hơn, cát ghì mạnh hơn, gió và cối xay nhanh hơn.
	_capture_r = CAPTURE_BASE * (1.5 - 0.5 * _diff_scale)
	_sand_drag = 0.11 / _diff_scale
	_guide_dirty = true
	_update_hint()


func _update_hint() -> void:
	if _cur.is_empty():
		return
	var par := int(_cur["par"])
	var max_stars := holes.size() * 3
	var diff_name: String = ["DỄ", "THƯỜNG", "KHÓ"][difficulty]
	hint = "Lỗ %d/%d · Par %d · Gậy %d · Tổng %d · Sao %d/%d" % [hole_i + 1, holes.size(), par, strokes, total_strokes, total_stars, max_stars]
	_hud_left = "LỖ %d/%d · %s · PAR %d · GẬY %d · TỔNG %d" % [hole_i + 1, holes.size(), str(_cur["name"]), par, strokes, total_strokes]
	_hud_compact = "LỖ %d/%d · PAR %d · GẬY %d · SAO %d/%d" % [hole_i + 1, holes.size(), par, strokes, total_stars, max_stars]
	_hud_wind = "GIÓ %d · SAO %d/%d · %s" % [int(round(_wind.length())), total_stars, max_stars, diff_name]


func _field() -> Rect2:
	if _field_valid and _field_size == size:
		return _field_cache
	var w := minf(size.x - 220.0, 1040.0)
	var h := minf(size.y - 210.0, 600.0)
	_field_cache = Rect2((size.x - w) * 0.5, 124.0 + maxf((size.y - 240.0 - h) * 0.5, 0.0), w, h)
	_field_size = size
	_field_valid = true
	return _field_cache

# --- PART2 ---
