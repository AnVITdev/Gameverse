extends ArcadeGame
## BI CHẮN: pinball neon — bumper, slingshot, đích vàng, hệ số combo, bi thưởng, bàn chơi theo độ khó.

const BALL_R := 13.0
const FLIP_R := 17.0
const FLIP_LEN := 108.0
const FLIP_PIVOT_X := 120.0
const FLIP_PIVOT_Y := 66.0
const SLING_R := 21.0
const MAX_SPEED := 2000.0
const MAX_SPEED_SQ := 4000000.0
const COMBO_CAP := 20
const COMBO_TIME := 2.4
const TRAIL_MAX := 10
const MAX_POPUPS := 14
const STAR_COUNT := 22
const TARGET_BASE := 120
const BASE_GRAVITY := 1560.0
const BASE_LAUNCH := 1180.0
const BASE_SLING_KICK := 820.0
const BASE_BONUS_STEP := 8000.0
const BASE_GOAL := 30000.0
const BALLS_BY_DIFF := [4, 3, 2]
const DIFF_NAMES := ["DỄ", "THƯỜNG", "KHÓ"]
const DIFF_SPEED := ["chậm", "vừa", "nhanh"]
const C_BALL := Color(0.93, 0.97, 1.0)
const C_BI := Color(0.72, 0.92, 1.0)
const C_GOLD := Color(1.0, 0.84, 0.42)
const C_DRAIN := Color(1.0, 0.42, 0.48)
const C_RAIL_DARK := Color(0.08, 0.10, 0.19)
const C_BG_TOP := Color(0.075, 0.105, 0.215)
const C_BG_MID := Color(0.048, 0.062, 0.14)
const C_BG_BOT := Color(0.028, 0.035, 0.09)

var ball := Vector2.ZERO
var vel := Vector2.ZERO
var ball_live := false
var balls_left := 3
var flip_l := 0.0
var flip_r := 0.0
var touch_l := 0.0
var touch_r := 0.0
var bumpers: Array = []
var targets: Array = []
var slings: Array = []
var stars: Array = []
var popups: Array = []
var trail: Array = []
var pulse := 0.0
var lost_flash := 0.0
var banner_text := ""
var banner_col := Color.WHITE
var banner_t := 0.0
var banner_max := 1.2

# --- bàn chơi đã cache (dựng lại khi reset hoặc đổi kích thước) ---
var _field_rect := Rect2()
var _table_size := Vector2.ZERO
var _cx := 0.0
var _gravity := BASE_GRAVITY
var _launch_power := BASE_LAUNCH
var _sling_kick := BASE_SLING_KICK
var _rad_mul := 1.0
var _target_cool := COMBO_TIME
var _bonus_step := 8000
var _bonus_idx := 1
var _next_bonus := 8000
var _goal_score := 30000
var _goal_done := false
var _stats_counted := false
var _applied_diff := -1
var _bg_tex: GradientTexture2D = null

# --- hình học gạt + va chạm đã cache ---
var _fl_pivot := Vector2.ZERO
var _fl_tip := Vector2.ZERO
var _fr_pivot := Vector2.ZERO
var _fr_tip := Vector2.ZERO
var _draw_fl := -1.0
var _draw_fr := -1.0
var _hit_n := Vector2.UP
var _flipper_hit_cd := 0.0
var _was_l_down := false
var _was_r_down := false

# --- cache chuỗi HUD ---
var _hint_key := ""
var _hud_bi := -1
var _hud_bi_lbl := ""
var _hud_score := -1
var _hud_next := -1
var _hud_bonus_txt := ""


func _init() -> void:
	game_id = "pinball"
	game_title = "BI CHẮN"
	accent = Color(0.46, 0.86, 1.0)
	hint = "A / D hoặc chạm hai bên để gạt · Space hoặc chạm giữa để bắn bi · Còn 3 bi"


func _game_reset() -> void:
	balls_left = int(BALLS_BY_DIFF[clampi(difficulty, 0, 2)])
	lives = balls_left
	flip_l = 0.0
	flip_r = 0.0
	touch_l = 0.0
	touch_r = 0.0
	pulse = 0.0
	lost_flash = 0.0
	banner_t = 0.0
	banner_text = ""
	_flipper_hit_cd = 0.0
	_was_l_down = false
	_was_r_down = false
	_bonus_idx = 1
	_goal_done = false
	_stats_counted = false
	_applied_diff = -1
	_hint_key = ""
	_hud_bi = -1
	_hud_score = -1
	_hud_next = -1
	popups.clear()
	trail.clear()
	_build_table()
	_reset_ball()
	_update_hint()
	show_tutorial("Dùng A/D hoặc chạm hai bên để gạt · Space hoặc chạm để bắn bi.\nĐập bumper, slingshot và đích vàng liên tiếp để nhân hệ số (tối đa ×5).\nĐạt mốc điểm sẽ được THÊM BI, đạt mục tiêu điểm để thắng mốc. Nút ĐỘ KHÓ đổi số bi và tốc độ bi. ESC để tạm dừng.")


func _field() -> Rect2:
	var w := minf(size.x - 300.0, 760.0)
	return Rect2((size.x - w) * 0.5, 118.0, w, size.y - 190.0)


func _build_table() -> void:
	_field_rect = _field()
	_table_size = size
	var f := _field_rect
	_cx = f.get_center().x
	_ensure_bg()
	_apply_difficulty(true)
	_build_bumpers()
	_build_targets()
	_build_slings()
	_build_stars()
	_update_flipper_geom(true)


func _ensure_bg() -> void:
	if _bg_tex != null:
		return
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.45, 1.0])
	g.colors = PackedColorArray([C_BG_TOP, C_BG_MID, C_BG_BOT])
	_bg_tex = GradientTexture2D.new()
	_bg_tex.gradient = g
	_bg_tex.width = 8
	_bg_tex.height = 256
	_bg_tex.fill_from = Vector2(0.0, 0.0)
	_bg_tex.fill_to = Vector2(0.0, 1.0)


func _build_bumpers() -> void:
	bumpers.clear()
	var f := _field_rect
	var cx := _cx
	var cy := f.position.y + f.size.y * 0.31
	var off_x := f.size.x * 0.205
	var by := cy + f.size.y * 0.155
	bumpers.append(_make_bumper(Vector2(cx, cy), 36.0, Color(1.0, 0.52, 0.38), 60))
	bumpers.append(_make_bumper(Vector2(cx - off_x, by), 27.0, Color(0.42, 0.95, 0.62), 50))
	bumpers.append(_make_bumper(Vector2(cx + off_x, by), 27.0, Color(0.64, 0.6, 1.0), 50))


func _make_bumper(p: Vector2, base_r: float, c: Color, pts: int) -> Dictionary:
	var r := base_r * _rad_mul
	return {"p": p, "base_r": base_r, "r": r, "hit_r": r + BALL_R, "c": c, "pts": pts, "flash": 0.0}


func _build_targets() -> void:
	targets.clear()
	var f := _field_rect
	var ty := f.position.y + f.size.y * 0.13
	var tx := f.size.x * 0.29
	targets.append({"p": Vector2(_cx - tx, ty), "r": 17.0, "hit_r": 17.0 + BALL_R, "c": C_GOLD, "cool": 0.0, "flash": 0.0})
	targets.append({"p": Vector2(_cx + tx, ty), "r": 17.0, "hit_r": 17.0 + BALL_R, "c": C_GOLD, "cool": 0.0, "flash": 0.0})


func _build_slings() -> void:
	slings.clear()
	var f := _field_rect
	var w := f.size.x
	var h := f.size.y
	var bot := f.end.y
	var ay := bot - h * 0.43
	var by := bot - h * 0.23
	slings.append({"a": Vector2(_cx - w * 0.41, ay), "b": Vector2(_cx - w * 0.16, by), "c": Color(0.46, 0.86, 1.0), "flash": 0.0})
	slings.append({"a": Vector2(_cx + w * 0.41, ay), "b": Vector2(_cx + w * 0.16, by), "c": Color(1.0, 0.48, 0.66), "flash": 0.0})


func _build_stars() -> void:
	stars.clear()
	var f := _field_rect
	for _i in STAR_COUNT:
		stars.append({
			"p": Vector2(f.position.x + _rng.randf() * f.size.x, f.position.y + _rng.randf() * f.size.y),
			"s": _rng.randf_range(6.0, 20.0),
			"r": _rng.randf_range(1.0, 2.4),
			"a": _rng.randf_range(0.10, 0.34),
			"ph": _rng.randf_range(0.0, TAU),
		})


func _bonus_threshold(n: int) -> int:
	if n <= 0:
		return 0
	var tri := n * (n + 1)
	return _bonus_step * int(tri * 0.5)


func _apply_difficulty(force: bool) -> void:
	if not force and _applied_diff == difficulty:
		return
	_applied_diff = difficulty
	# difficulty_scale(): DỄ 0.75 · THƯỜNG 1.0 · KHÓ 1.35 → điều khiển tốc độ bi, lực bắn và mốc thưởng.
	var ds := difficulty_scale()
	_gravity = BASE_GRAVITY * ds
	_launch_power = BASE_LAUNCH * sqrt(ds)
	_sling_kick = BASE_SLING_KICK * ds
	_rad_mul = 1.0 + (1.0 - ds) * 0.35
	_target_cool = COMBO_TIME * ds
	_bonus_step = int(round(BASE_BONUS_STEP * ds))
	_goal_score = int(round(BASE_GOAL * ds))
	while _bonus_threshold(_bonus_idx) <= score:
		_bonus_idx += 1
	_next_bonus = _bonus_threshold(_bonus_idx)
	_apply_radii()


func _apply_radii() -> void:
	for b in bumpers:
		var r: float = float(b["base_r"]) * _rad_mul
		b["r"] = r
		b["hit_r"] = r + BALL_R


func _reset_ball() -> void:
	var f := _field_rect
	ball = Vector2(f.end.x - 40.0, f.end.y - 74.0)
	vel = Vector2.ZERO
	ball_live = false
	trail.clear()


func _launch() -> void:
	if ball_live:
		return
	# Bắn chéo nhẹ từ làn phải để bi lao vào cụm bumper thay vì rơi thẳng xuống đáy.
	vel = Vector2(-_rng.randf_range(160.0, 280.0), -_launch_power)
	ball_live = true
	_flipper_hit_cd = 0.0
	Audio.sfx("jump", -2.0, 1.15)
	spawn_particle(ball + Vector2(0.0, 10.0), Color(0.62, 0.9, 1.0), 8)
	shake(2.0, 0.1)


func _drain() -> void:
	ball_live = false
	vel = Vector2.ZERO
	lost_flash = 0.75
	break_combo()
	trail.clear()
	var at := Vector2(ball.x, minf(ball.y, _field_rect.end.y - 6.0))
	Audio.sfx("hurt", -4.0, 0.8)
	spawn_particle(at, C_DRAIN, 22)
	shake(9.0, 0.28)
	if lose_life():
		if not _stats_counted:
			_stats_counted = true
			record_stat(false)
		spawn_particle(Vector2(_cx, _field_rect.end.y - 30.0), Color(1.0, 0.6, 0.4), 26)
		shake(12.0, 0.4)
		_update_hint()
		return
	balls_left = lives
	_reset_ball()
	_show_banner("CÒN %d BI" % lives, Color(1.0, 0.72, 0.55), 1.1)
	_update_hint()


func _mult() -> int:
	return 1 + int(float(mini(combo, COMBO_CAP)) / 5.0)


func _mult_color(m: int) -> Color:
	match m:
		2: return Color(0.5, 0.9, 1.0)
		3: return Color(0.52, 1.0, 0.66)
		4: return Color(1.0, 0.84, 0.42)
		5: return Color(1.0, 0.5, 0.62)
		_: return Color(0.72, 0.8, 0.94)


func _show_banner(text: String, col: Color, dur: float = 1.2) -> void:
	banner_text = text
	banner_col = col
	banner_t = dur
	banner_max = dur


func _popup(at: Vector2, text: String, col: Color, fsize: int = 24) -> void:
	if popups.size() >= MAX_POPUPS:
		popups.pop_front()
	popups.append({"p": at, "txt": text, "c": col, "t": 0.85, "max": 0.85, "s": fsize})


# Cộng điểm theo hệ số combo hiện tại; combo tối đa ×5 (COMBO_CAP = 20 lần đập).
func _award(base: int, at: Vector2, col: Color) -> void:
	var before := _mult()
	var gained := base * before
	if combo < COMBO_CAP:
		add_combo(base)
		if combo > COMBO_CAP:
			combo = COMBO_CAP
	else:
		add_score(base * before)
		combo = COMBO_CAP
	combo_timer = COMBO_TIME
	_popup(at, "+%d" % gained, col, 24 if gained < 300 else 30)
	var after := _mult()
	if after > before:
		_show_banner("COMBO ×%d!" % after, Color(1.0, 0.86, 0.45), 0.9)
		Audio.sfx("pickup", -3.0, 0.9 + 0.12 * float(after))
	_check_milestones(at)


func _check_milestones(at: Vector2) -> void:
	if score >= _next_bonus:
		while _bonus_threshold(_bonus_idx) <= score:
			_bonus_idx += 1
		_next_bonus = _bonus_threshold(_bonus_idx)
		if lives < 9:
			lives += 1
			balls_left = lives
			_show_banner("THÊM BI!", Color(0.55, 1.0, 0.72), 1.4)
			_popup(Vector2(_cx, _field_rect.position.y + _field_rect.size.y * 0.62), "+1 BI", Color(0.55, 1.0, 0.72), 34)
			Audio.sfx("levelup", -2.0)
			spawn_particle(Vector2(_cx, _field_rect.end.y - 120.0), C_GOLD, 24)
			shake(6.0, 0.3)
		else:
			add_score(2000)
			combo = mini(combo, COMBO_CAP)
			_show_banner("THƯỞNG 2000", C_GOLD, 1.2)
			Audio.sfx("pickup", -2.0, 1.1)
		_update_hint()
	if not _goal_done and score >= _goal_score:
		_goal_done = true
		record_stat(true)
		_show_banner("ĐẠT MỤC TIÊU!", C_GOLD, 1.6)
		Audio.sfx("win", -4.0)
		spawn_particle(at, C_GOLD, 26)
		shake(7.0, 0.32)
		add_score(int(round(1500.0 * difficulty_scale())))
		combo = mini(combo, COMBO_CAP)
		_update_hint()


func _update_hint() -> void:
	var d := clampi(difficulty, 0, 2)
	var key := "%d|%d|%d|%d" % [d, lives, _next_bonus, 1 if _goal_done else 0]
	if key == _hint_key:
		return
	_hint_key = key
	hint = "Mục tiêu %s%s · Bi thưởng kế: %s · Độ khó %s (%d bi, bi %s) · A/D gạt · Space bắn" % [
		UiKit.format_number(_goal_score),
		" (đã đạt)" if _goal_done else "",
		UiKit.format_number(_next_bonus),
		DIFF_NAMES[d], int(BALLS_BY_DIFF[d]), DIFF_SPEED[d]]


func _update_flipper_geom(force: bool) -> void:
	if not force and absf(flip_l - _draw_fl) < 0.0005 and absf(flip_r - _draw_fr) < 0.0005:
		return
	_draw_fl = flip_l
	_draw_fr = flip_r
	var py := _field_rect.end.y - FLIP_PIVOT_Y
	_fl_pivot = Vector2(_cx - FLIP_PIVOT_X, py)
	_fr_pivot = Vector2(_cx + FLIP_PIVOT_X, py)
	_fl_tip = _fl_pivot + Vector2.from_angle(0.5 - flip_l * 0.9) * FLIP_LEN
	_fr_tip = _fr_pivot + Vector2.from_angle(PI - 0.5 + flip_r * 0.9) * FLIP_LEN


# Va chạm bi với một đoạn thẳng (gạt / slingshot). Ghi pháp tuyến vào _hit_n.
func _seg_collide(a: Vector2, b: Vector2, rad: float, kick: float, rest: float) -> bool:
	var ab := b - a
	var t := clampf((ball - a).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
	var closest := a + ab * t
	var d := ball - closest
	var d2 := d.length_squared()
	if d2 > rad * rad:
		return false
	var dist := sqrt(d2)
	var n := d / dist if dist > 0.01 else Vector2(0.0, -1.0)
	ball = closest + n * (rad + 0.5)
	vel = vel.bounce(n) * rest + n * kick
	_hit_n = n
	return true


func _on_bumper(b: Dictionary) -> void:
	var bp: Vector2 = b["p"]
	var col: Color = b["c"]
	b["flash"] = 1.0
	_award(int(b["pts"]), bp + _hit_n * (float(b["r"]) + 8.0), col)
	Audio.sfx("ring", -5.0, 0.92 + 0.07 * float(_mult()))
	spawn_particle(bp + _hit_n * float(b["r"]), col, 10)
	shake(4.0, 0.12)


func _on_target(t: Dictionary) -> void:
	var tp: Vector2 = t["p"]
	var col: Color = t["c"]
	if float(t["cool"]) <= 0.0:
		t["cool"] = _target_cool
		t["flash"] = 1.0
		_award(TARGET_BASE, tp + Vector2(0.0, -float(t["r"]) - 10.0), col)
		Audio.sfx("pickup", -4.0, 0.95 + 0.08 * float(_mult()))
		spawn_particle(tp, col, 14)
		shake(4.5, 0.14)


func _on_sling(s: Dictionary) -> void:
	var col: Color = s["c"]
	s["flash"] = 1.0
	_award(30, ball + Vector2(0.0, -20.0), col)
	Audio.sfx("dash", -7.0, 1.25)
	spawn_particle(ball, col, 8)
	shake(3.5, 0.1)


func _on_flipper(left: bool) -> void:
	if _flipper_hit_cd > 0.0:
		return
	# Điểm nhỏ, không cộng combo để combo chỉ tăng từ vật thể tính điểm.
	_flipper_hit_cd = 0.09
	score += 5
	Audio.sfx("hit", -11.0, 1.5 if left else 1.6)


func _simulate(delta: float) -> void:
	var dt := minf(delta, 0.025)
	var steps := 4
	var h := dt / float(steps)
	var f := _field_rect
	var xmin := f.position.x + BALL_R + 1.0
	var xmax := f.end.x - BALL_R - 1.0
	var ymin := f.position.y + BALL_R + 1.0
	var drain_y := f.end.y + 26.0
	for _i in steps:
		vel.y += _gravity * h
		ball += vel * h
		if ball.x < xmin:
			ball.x = xmin
			vel.x = absf(vel.x) * 0.86
		elif ball.x > xmax:
			ball.x = xmax
			vel.x = -absf(vel.x) * 0.86
		if ball.y < ymin:
			ball.y = ymin
			vel.y = absf(vel.y) * 0.72
		for b in bumpers:
			var bp: Vector2 = b["p"]
			var dd := ball - bp
			var hr: float = b["hit_r"]
			var d2 := dd.length_squared()
			if d2 < hr * hr:
				var dist := sqrt(d2)
				_hit_n = dd / dist if dist > 0.01 else Vector2(0.0, -1.0)
				ball = bp + _hit_n * (hr + 0.5)
				vel = vel.bounce(_hit_n) * 1.08 + _hit_n * 150.0
				_on_bumper(b)
		for t in targets:
			var tp: Vector2 = t["p"]
			var td := ball - tp
			var thr: float = t["hit_r"]
			var td2 := td.length_squared()
			if td2 < thr * thr:
				var think := sqrt(td2)
				var tn := td / think if think > 0.01 else Vector2(0.0, -1.0)
				ball = tp + tn * (thr + 0.5)
				if float(t["cool"]) <= 0.0:
					vel = vel.bounce(tn) * 1.06 + tn * 150.0
					_hit_n = tn
					_on_target(t)
				else:
					vel = vel.bounce(tn) * 1.0 + tn * 70.0
					Audio.sfx("click", -16.0, 0.8)
		for s in slings:
			var sa: Vector2 = s["a"]
			var sb: Vector2 = s["b"]
			if _seg_collide(sa, sb, SLING_R, _sling_kick, 1.02):
				_on_sling(s)
		if _seg_collide(_fl_pivot, _fl_tip, FLIP_R, 640.0 if flip_l > 0.35 else 160.0, 1.02):
			_on_flipper(true)
		if _seg_collide(_fr_pivot, _fr_tip, FLIP_R, 640.0 if flip_r > 0.35 else 160.0, 1.02):
			_on_flipper(false)
		var sp2 := vel.length_squared()
		if sp2 > MAX_SPEED_SQ:
			vel = vel * (MAX_SPEED / sqrt(sp2))
		if ball.y > drain_y:
			_drain()
			break


func _update_popups(delta: float) -> void:
	var i := popups.size() - 1
	while i >= 0:
		var pp: Dictionary = popups[i]
		var t: float = float(pp["t"]) - delta
		pp["t"] = t
		var ppos: Vector2 = pp["p"]
		pp["p"] = ppos + Vector2(0.0, -42.0 * delta)
		if t <= 0.0:
			popups.remove_at(i)
		i -= 1


func _game_tick(delta: float) -> void:
	if _table_size != size:
		_build_table()
		if not ball_live:
			ball = Vector2(_field_rect.end.x - 40.0, _field_rect.end.y - 74.0)
	if _applied_diff != difficulty:
		_apply_difficulty(false)
		_show_banner("ĐỘ KHÓ: %s" % DIFF_NAMES[clampi(difficulty, 0, 2)], accent.lightened(0.3), 1.1)
		Audio.sfx("click")
		_update_hint()
	pulse += delta
	lost_flash = maxf(0.0, lost_flash - delta)
	touch_l = maxf(0.0, touch_l - delta)
	touch_r = maxf(0.0, touch_r - delta)
	banner_t = maxf(0.0, banner_t - delta)
	_flipper_hit_cd = maxf(0.0, _flipper_hit_cd - delta)
	for b in bumpers:
		var bf: float = b["flash"]
		if bf > 0.0:
			b["flash"] = maxf(0.0, bf - delta * 3.2)
	for s in slings:
		var sf: float = s["flash"]
		if sf > 0.0:
			s["flash"] = maxf(0.0, sf - delta * 3.6)
	for t in targets:
		var tf: float = t["flash"]
		if tf > 0.0:
			t["flash"] = maxf(0.0, tf - delta * 3.0)
		var tc: float = t["cool"]
		if tc > 0.0:
			t["cool"] = maxf(0.0, tc - delta)
	var fy_top := _field_rect.position.y + 4.0
	var fy_bot := _field_rect.end.y - 4.0
	var fx0 := _field_rect.position.x + 10.0
	var fx1 := _field_rect.end.x - 10.0
	for st in stars:
		var sp: Vector2 = st["p"]
		sp.y += float(st["s"]) * delta
		if sp.y > fy_bot:
			sp.y = fy_top
			sp.x = _rng.randf_range(fx0, fx1)
		st["p"] = sp
	_update_popups(delta)
	var a_down := TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT) or touch_l > 0.0
	var d_down := TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT) or touch_r > 0.0
	if a_down and not _was_l_down:
		Audio.sfx("click", -13.0, 1.55)
	if d_down and not _was_r_down:
		Audio.sfx("click", -13.0, 1.7)
	_was_l_down = a_down
	_was_r_down = d_down
	var prev_l := flip_l
	var prev_r := flip_r
	flip_l = move_toward(flip_l, 1.0 if a_down else 0.0, delta * 8.0)
	flip_r = move_toward(flip_r, 1.0 if d_down else 0.0, delta * 8.0)
	if flip_l != prev_l or flip_r != prev_r:
		_update_flipper_geom(false)
	if ball_live:
		_simulate(delta)
		if ball_live:
			trail.append(ball)
			if trail.size() > TRAIL_MAX:
				trail.pop_front()
	_update_hint()


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	if not ball_live:
		_launch()
		return
	if pos.x < _cx:
		touch_l = 0.22
	else:
		touch_r = 0.22


func _game_key(key: int, pressed: bool) -> void:
	if not pressed:
		return
	if key == KEY_SPACE or key == KEY_ENTER or key == KEY_UP:
		_launch()


func _draw_flipper(a: Vector2, b: Vector2, col: Color, active: bool) -> void:
	if active:
		draw_line(a, b, Color(col.r, col.g, col.b, 0.22), 30.0)
	draw_line(a + Vector2(0.0, 2.0), b + Vector2(0.0, 2.0), Color(0.03, 0.04, 0.09, 0.55), 20.0)
	draw_line(a, b, Color(0.10, 0.12, 0.22), 18.0)
	draw_line(a, b, col.lightened(0.25) if active else col, 12.0)
	draw_circle(a, 10.0, Color(0.86, 0.91, 1.0))
	draw_circle(a, 5.5, Color(0.2, 0.26, 0.42))
	draw_circle(b, 6.5, col.lightened(0.3))


func _game_draw() -> void:
	if _bg_tex == null or _table_size == Vector2.ZERO:
		return
	var f := _field_rect
	var cx := _cx
	var top_y := f.position.y
	draw_texture_rect(_bg_tex, f, false)
	# lưới mờ tĩnh
	var gcol := Color(0.5, 0.7, 1.0, 0.045)
	var gx := f.position.x + 76.0
	while gx < f.end.x - 10.0:
		draw_line(Vector2(gx, top_y + 2.0), Vector2(gx, f.end.y - 2.0), gcol, 1.0)
		gx += 76.0
	var gy := top_y + 76.0
	while gy < f.end.y - 10.0:
		draw_line(Vector2(f.position.x + 2.0, gy), Vector2(f.end.x - 2.0, gy), gcol, 1.0)
		gy += 76.0
	# sao nền trôi chậm (parallax)
	for st in stars:
		var sp: Vector2 = st["p"]
		var tw := 0.62 + 0.38 * sin(pulse * 1.7 + float(st["ph"]))
		draw_circle(sp, float(st["r"]), Color(0.72, 0.86, 1.0, float(st["a"]) * tw))
	# khung sân + đường ray phát sáng
	draw_rect(f, Color(accent.r, accent.g, accent.b, 0.07), false, 10.0)
	draw_rect(f, Color(accent.r, accent.g, accent.b, 0.55), false, 3.0)
	# cửa thoát bi + vạch cảnh báo
	var dg := 0.15 + 0.07 * sin(pulse * 4.0)
	draw_rect(Rect2(cx - 62.0, f.end.y - 11.0, 124.0, 11.0), Color(C_DRAIN.r, C_DRAIN.g, C_DRAIN.b, dg))
	# mũi tên làn bắn bên phải
	var lane_x := f.end.x - 40.0
	var ch_y := f.end.y - 82.0 - fmod(pulse * 44.0, 34.0)
	for i in 2:
		var yy := ch_y - float(i) * 34.0
		if yy > top_y + 40.0:
			var ca := 0.3 - float(i) * 0.12
			draw_line(Vector2(lane_x - 10.0, yy + 8.0), Vector2(lane_x, yy), Color(accent.r, accent.g, accent.b, ca), 3.0)
			draw_line(Vector2(lane_x + 10.0, yy + 8.0), Vector2(lane_x, yy), Color(accent.r, accent.g, accent.b, ca), 3.0)
	# slingshot
	for s in slings:
		var a: Vector2 = s["a"]
		var b2: Vector2 = s["b"]
		var scol: Color = s["c"]
		var sfl: float = s["flash"]
		draw_line(a, b2, C_RAIL_DARK, 20.0)
		if sfl > 0.0:
			draw_line(a, b2, Color(scol.r, scol.g, scol.b, 0.35 * sfl), 30.0)
		draw_line(a, b2, scol.lerp(Color.WHITE, sfl * 0.6), 11.0)
		draw_circle(a, 9.0, Color(0.16, 0.2, 0.32))
		draw_circle(a, 6.0, scol)
		draw_circle(b2, 9.0, Color(0.16, 0.2, 0.32))
		draw_circle(b2, 6.0, scol)
		if sfl > 0.0:
			var mid := (a + b2) * 0.5
			draw_arc(mid, 22.0 + (1.0 - sfl) * 30.0, 0.0, TAU, 20, Color(scol.r, scol.g, scol.b, sfl * 0.55), 2.5)
	# đích vàng
	for t in targets:
		var tp: Vector2 = t["p"]
		var tcol: Color = t["c"]
		var tfl: float = t["flash"]
		var cool: float = t["cool"]
		if cool <= 0.0:
			var pl := 0.5 + 0.5 * sin(pulse * 4.0 + tp.x * 0.03)
			glow_circle(tp, 25.0 + pl * 3.0, tcol)
			draw_circle(tp, 7.0, Color(1.0, 0.98, 0.88))
			draw_arc(tp, 26.0, pulse * 1.6, pulse * 1.6 + PI * 1.25, 16, Color(tcol.r, tcol.g, tcol.b, 0.75), 2.5)
		else:
			draw_circle(tp, 17.0, Color(0.14, 0.17, 0.27))
			draw_circle(tp, 11.0, Color(tcol.r * 0.38, tcol.g * 0.38, tcol.b * 0.45, 0.9))
			var frac := clampf(1.0 - cool / maxf(_target_cool, 0.1), 0.0, 1.0)
			draw_arc(tp, 26.0, -PI * 0.5, -PI * 0.5 + TAU * frac, 20, Color(tcol.r, tcol.g, tcol.b, 0.7), 2.5)
		if tfl > 0.0:
			draw_arc(tp, 24.0 + (1.0 - tfl) * 26.0, 0.0, TAU, 24, Color(tcol.r, tcol.g, tcol.b, tfl * 0.6), 2.5)
	# bumper
	for b in bumpers:
		var bp: Vector2 = b["p"]
		var br: float = b["r"]
		var bcol: Color = b["c"]
		var bfl: float = b["flash"]
		var wob := 1.0 + 0.05 * sin(pulse * 2.6 + bp.x * 0.05)
		glow_circle(bp, br * wob + bfl * 5.0, Color(bcol.r, bcol.g, bcol.b, 0.95))
		draw_arc(bp, br * 0.56, 0.0, TAU, 20, Color(1.0, 1.0, 1.0, 0.35 + bfl * 0.45), 2.5)
		draw_circle(bp, br * 0.22, Color(1.0, 1.0, 1.0, 0.55 + bfl * 0.35))
		if bfl > 0.0:
			draw_arc(bp, br + 6.0 + (1.0 - bfl) * 22.0, 0.0, TAU, 28, Color(bcol.r, bcol.g, bcol.b, bfl * 0.6), 3.0)
	# vệt bi
	var tcount := trail.size()
	for i in tcount:
		var p: Vector2 = trail[i]
		var k := float(i + 1) / float(tcount + 1)
		draw_circle(p, 4.0 + k * 5.0, Color(0.5, 0.85, 1.0, k * 0.26))
	# hai gạt (dùng hình học đã cache)
	_draw_flipper(_fl_pivot, _fl_tip, accent, flip_l > 0.45)
	_draw_flipper(_fr_pivot, _fr_tip, accent, flip_r > 0.45)
	# bi
	if ball_live:
		var spd := clampf(vel.length() / 1500.0, 0.0, 1.0)
		glow_circle(ball, 15.0 + spd * 3.0, C_BALL)
		draw_circle(ball + Vector2(-4.0, -4.5), 3.6, Color(1.0, 1.0, 1.0, 0.95))
		if spd > 0.3:
			draw_arc(ball, 17.0 + spd * 5.0, 0.0, TAU, 18, Color(accent.r, accent.g, accent.b, 0.16 + spd * 0.26), 2.0)
	else:
		var lp := Vector2(f.end.x - 40.0, f.end.y - 74.0)
		draw_arc(lp, BALL_R + 1.0, 0.0, TAU, 20, Color(0.8, 0.9, 1.0, 0.55 + 0.25 * sin(pulse * 4.0)), 2.5)
		draw_circle(lp, BALL_R - 4.0, Color(0.8, 0.9, 1.0, 0.16))
		draw_line(lp + Vector2(0.0, 18.0), lp + Vector2(0.0, 56.0), Color(0.7, 0.8, 1.0, 0.4), 4.0)
		draw_line(lp + Vector2(-9.0, 56.0), lp + Vector2(0.0, 46.0), Color(0.7, 0.8, 1.0, 0.45), 3.0)
		draw_line(lp + Vector2(9.0, 56.0), lp + Vector2(0.0, 46.0), Color(0.7, 0.8, 1.0, 0.45), 3.0)
		if state == "play":
			var pa := 0.68 + 0.32 * sin(pulse * 4.0)
			text_center(Vector2(cx, top_y + f.size.y * 0.68), "SPACE / CHẠM ĐỂ BẮN BI", 21, Color(0.82, 0.9, 1.0, pa))
	# điểm bay lên
	for pp in popups:
		var ppos: Vector2 = pp["p"]
		var pt: float = pp["t"]
		var pm: float = pp["max"]
		var pk := clampf(pt / pm, 0.0, 1.0)
		var pa2 := clampf(pt * 3.2, 0.0, 1.0)
		var pc: Color = pp["c"]
		var ptxt: String = pp["txt"]
		text_center(ppos, ptxt, int(float(pp["s"]) * (0.85 + 0.22 * pk)), Color(pc.r, pc.g, pc.b, pa2))
	# thông báo trong sân
	if banner_t > 0.0:
		var ba := clampf(banner_t * 5.0, 0.0, 1.0)
		var pop := 1.0 + 0.2 * clampf((banner_t - (banner_max - 0.12)) / 0.12, 0.0, 1.0)
		text_center(Vector2(cx, top_y + 36.0), banner_text, int(27.0 * pop), Color(banner_col.r, banner_col.g, banner_col.b, ba))
	if lost_flash > 0.0:
		text_center(f.get_center(), "MẤT BI", 46, Color(1.0, 0.42, 0.46, clampf(lost_flash / 0.75, 0.0, 1.0)))
	# HUD trong canvas phía trên sân
	var fb := UiKit.font("bold")
	var fs := UiKit.font("semi")
	if _hud_bi != lives:
		_hud_bi = lives
		_hud_bi_lbl = "BI ×%d" % lives
	draw_circle(Vector2(f.position.x + 11.0, top_y - 23.0), 11.0, Color(C_BALL.r, C_BALL.g, C_BALL.b, 0.18))
	draw_circle(Vector2(f.position.x + 11.0, top_y - 23.0), 7.5, C_BALL)
	draw_string(fb, Vector2(f.position.x + 28.0, top_y - 16.0), _hud_bi_lbl, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, C_BI)
	var m := _mult()
	var mcol := _mult_color(m)
	var mtxt := "HỆ SỐ ×%d" % m
	var mw := fb.get_string_size(mtxt, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
	draw_string(fb, Vector2(f.end.x - mw, top_y - 16.0), mtxt, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, mcol)
	var cb_w := 96.0
	var cb_x := f.end.x - cb_w
	var cb_y := top_y - 10.0
	draw_rect(Rect2(cb_x, cb_y, cb_w, 4.0), Color(1.0, 1.0, 1.0, 0.10))
	var cr := clampf(combo_timer / COMBO_TIME, 0.0, 1.0)
	if cr > 0.0:
		draw_rect(Rect2(cb_x, cb_y, cb_w * cr, 4.0), mcol)
	# thanh tiến độ bi thưởng (chuỗi cache, chỉ dựng lại khi điểm/mốc đổi)
	var bar_w := clampf(f.size.x * 0.3, 150.0, 220.0)
	var bar_x := cx - bar_w * 0.5
	if _hud_next != _next_bonus or _hud_score != score:
		_hud_next = _next_bonus
		_hud_score = score
		_hud_bonus_txt = "BI THƯỞNG %s/%s" % [UiKit.format_number(score), UiKit.format_number(_next_bonus)]
	var btw := fs.get_string_size(_hud_bonus_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
	draw_string(fs, Vector2(cx - btw * 0.5, top_y - 30.0), _hud_bonus_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1.0, 0.86, 0.5, 0.95))
	draw_rect(Rect2(bar_x, top_y - 25.0, bar_w, 8.0), Color(1.0, 1.0, 1.0, 0.09))
	var br := clampf(float(score) / float(maxi(_next_bonus, 1)), 0.0, 1.0)
	if br > 0.0:
		draw_rect(Rect2(bar_x, top_y - 25.0, bar_w * br, 8.0), C_GOLD)
		draw_rect(Rect2(bar_x, top_y - 25.0, bar_w * br, 3.0), Color(1.0, 0.95, 0.75, 0.55))
