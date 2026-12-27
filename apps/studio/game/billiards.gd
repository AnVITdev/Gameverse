extends ArcadeGame
## BI-A đời mới: ngắm dự đoán nảy bàn, giữ lực BREAK, combo nhiều bi, bi vàng,
## bi 8 khép màn, độ khó đổi lỗ/vị trí bi, hạt + rung + âm thanh.

const BALL_R := 13.0
const HIT_DIST := 26.0
const HIT_DIST2 := 676.0
const TARGET_POT := 8
const TABLE_MARGIN := 22.0
const POWER_FULL_PULL := 135.0
const BREAK_POWER := 0.88

const COLORS: Array[Color] = [
	Color(0.98, 0.82, 0.25), Color(0.25, 0.5, 0.95), Color(0.9, 0.28, 0.28), Color(0.6, 0.35, 0.85),
	Color(0.95, 0.55, 0.2), Color(0.24, 0.7, 0.42), Color(0.8, 0.18, 0.22), Color(0.2, 0.72, 0.82),
	Color(0.92, 0.42, 0.65), Color(0.55, 0.78, 0.25), Color(0.36, 0.42, 0.9), Color(0.86, 0.62, 0.42),
	Color(0.66, 0.32, 0.2),
]
const RESPOT_OFFSETS: Array[Vector2] = [
	Vector2.ZERO, Vector2(-34, 0), Vector2(0, 34), Vector2(0, -34), Vector2(-34, 34), Vector2(34, -34),
]

var balls: Array = []
var cue_i := 0
var dragging := false
var drag_pos := Vector2.ZERO
var potted_count := 0
var pulse := 0.0

# --- cache hình học (tối ưu: không dựng lại Rect2/mảng lỗ mỗi khung hình) ---
var _geom_size := Vector2(-1.0, -1.0)
var _geom_diff := -1
var _rect := Rect2()
var _pockets: Array[Vector2] = []
var _pocket_r := 26.0
var _in_min := Vector2.ZERO
var _in_max := Vector2.ZERO
var _friction := 0.30
var _base_pts := 35
var _scratch_penalty := true
var _lives_start := 3

# --- trạng thái bóng đang lăn / cú đánh ---
var _active: Array[int] = []
var _active_dirty := false
var _all_still := true
var _shot_active := false
var _shot_pots := 0
var _shot_break := false
var _shot_scratch := false
var _pending_win := false
var _hit_cd := 0.0

# --- điều khiển bàn phím ---
var _kb_charging := false
var _kb_power := 0.0
var _kb_angle := 0.0

# --- đường ngắm dự đoán (cache, chỉ tính lại khi đổi hướng) ---
var _aim_valid := false
var _aim_dir := Vector2.ZERO
var _aim_power := 0.0
var _aim_dots: PackedVector2Array = PackedVector2Array()
var _aim_ghost := Vector2.ZERO
var _aim_ghost_valid := false

# --- thông báo nổi trong game ---
var _toasts: Array = []
func _init() -> void:
	game_id = "billiards"
	game_title = "BI-A"
	accent = Color(0.46, 0.86, 0.64)
	hint = "Kéo từ bi trắng ra sau rồi thả · ←→ ngắm, giữ SPACE tích lực · Đưa 8 bi vào lỗ"


func _game_reset() -> void:
	balls.clear()
	potted_count = 0
	dragging = false
	pulse = 0.0
	cue_i = 0
	_kb_charging = false
	_kb_power = 0.0
	_kb_angle = 0.0
	_shot_active = false
	_shot_pots = 0
	_shot_break = false
	_shot_scratch = false
	_pending_win = false
	_hit_cd = 0.0
	_all_still = true
	_active_dirty = false
	_active.clear()
	_toasts.clear()
	_clear_aim()
	_geom_diff = -1
	_ensure_geometry()
	lives = _lives_start
	var f := _rect
	var cue_home := Vector2(f.position.x + f.size.x * 0.24, f.get_center().y)
	balls.append({"p": cue_home, "v": Vector2.ZERO, "c": Color(0.97, 0.97, 1.0), "cue": true, "potted": false, "kind": "cue", "home": cue_home})
	# Độ khó đổi vị trí bóng trong bàn (dễ lùi về trái, khó đẩy sang phải)
	var rack_pct := 0.64 if difficulty == 0 else (0.68 if difficulty == 2 else 0.66)
	var start_x := f.position.x + f.size.x * rack_pct
	var gap := 27.5
	var idx := 0
	for row in 5:
		for col in row + 1:
			var p := Vector2(start_x + row * gap * 0.866, f.get_center().y + (float(col) - float(row) * 0.5) * gap)
			var kind := "normal"
			var colr: Color = COLORS[idx % COLORS.size()]
			if idx == 0:
				kind = "gold"
				colr = Color(1.0, 0.82, 0.25)
			elif idx == 5:
				kind = "eight"
				colr = Color(0.10, 0.10, 0.13)
			balls.append({"p": p, "v": Vector2.ZERO, "c": colr, "cue": false, "potted": false, "kind": kind, "home": p})
			idx += 1
	_rebuild_active()
	show_tutorial("Kéo từ bi trắng ra sau rồi thả để đánh (càng kéo xa càng mạnh, ≥88% là BREAK).\nBàn phím: ← → xoay hướng ngắm, giữ SPACE hoặc ENTER để tích lực rồi thả.\nĐưa 8 bi vào lỗ · Bi vàng thưởng +75 · Bi 8 vào sớm mất 1 mạng, vào đúng bi cuối thưởng +200 · Bi trắng vào lỗ mất 1 mạng.")


func _ensure_geometry() -> void:
	if _geom_size == size and _geom_diff == difficulty:
		return
	_geom_size = size
	_geom_diff = difficulty
	var w := clampf(size.x - 180.0, 360.0, 1100.0)
	var h := clampf(size.y - 210.0, 180.0, 580.0)
	_rect = Rect2((size.x - w) * 0.5, 124.0 + maxf((size.y - 240.0 - h) * 0.5, 0.0), w, h)
	# Độ khó: lỗ to/nhỏ, ma sát, mục tiêu điểm, mạng và số lỗ (KHÓ chỉ còn 4 lỗ góc)
	match difficulty:
		0:
			_pocket_r = 31.0
			_friction = 0.34
			_base_pts = 25
			_scratch_penalty = false
			_lives_start = 4
		2:
			_pocket_r = 21.5
			_friction = 0.255
			_base_pts = 45
			_scratch_penalty = true
			_lives_start = 2
		_:
			_pocket_r = 26.0
			_friction = 0.30
			_base_pts = 35
			_scratch_penalty = true
			_lives_start = 3
	_pockets.clear()
	var rx := _rect.position.x + 26.0
	var ry := _rect.position.y + 26.0
	_pockets.append(Vector2(rx, ry))
	_pockets.append(Vector2(_rect.end.x - 26.0, ry))
	_pockets.append(Vector2(rx, _rect.end.y - 26.0))
	_pockets.append(Vector2(_rect.end.x - 26.0, _rect.end.y - 26.0))
	if difficulty < 2:
		_pockets.append(Vector2(_rect.get_center().x, _rect.position.y + 16.0))
		_pockets.append(Vector2(_rect.get_center().x, _rect.end.y - 16.0))
	_in_min = _rect.position + Vector2(TABLE_MARGIN + BALL_R, TABLE_MARGIN + BALL_R)
	_in_max = _rect.end - Vector2(TABLE_MARGIN + BALL_R, TABLE_MARGIN + BALL_R)


func _rebuild_active() -> void:
	_active.clear()
	for i in balls.size():
		if not bool(balls[i]["potted"]):
			_active.append(i)
	_active_dirty = false


func _free_spot(home: Vector2, skip_i: int) -> Vector2:
	for off in RESPOT_OFFSETS:
		var p: Vector2 = home + off
		var ok := true
		for idx in _active:
			if idx == skip_i:
				continue
			if p.distance_squared_to(balls[idx]["p"]) < 900.0:
				ok = false
				break
		if ok:
			return p
	return home


func _clear_aim() -> void:
	_aim_valid = false
	_aim_dir = Vector2.ZERO
	_aim_power = 0.0
	_aim_dots.clear()
	_aim_ghost_valid = false
func _game_tap(pos: Vector2, pressed: bool) -> void:
	if state != "play":
		return
	_ensure_geometry()
	if pressed:
		if not _all_still or _kb_charging:
			return
		dragging = true
		drag_pos = pos
		_refresh_aim()
		return
	if not dragging:
		return
	dragging = false
	_refresh_aim()
	var cue: Dictionary = balls[cue_i]
	if bool(cue["potted"]) or not _all_still:
		_clear_aim()
		return
	var cp: Vector2 = cue["p"]
	var pull := cp - pos
	if pull.length() < 14.0:
		_clear_aim()
		return
	var power := clampf(pull.length() / POWER_FULL_PULL, 0.15, 1.0)
	_shoot(pull.normalized(), power)


func _game_drag(pos: Vector2, _rel: Vector2) -> void:
	if dragging and pos != drag_pos:
		drag_pos = pos
		_refresh_aim()


func _game_key(key: int, pressed: bool) -> void:
	if key != KEY_SPACE and key != KEY_ENTER:
		return
	if pressed:
		if _kb_charging or dragging or not _all_still or bool(balls[0]["potted"]):
			return
		_kb_charging = true
		_kb_power = 0.0
		_refresh_aim()
	else:
		if not _kb_charging:
			return
		_kb_charging = false
		var power := maxf(_kb_power, 0.22)
		_kb_power = 0.0
		_shoot(Vector2.from_angle(_kb_angle), power)


func _shoot(dir: Vector2, power: float) -> void:
	if not _all_still or state != "play":
		return
	var cue: Dictionary = balls[cue_i]
	if bool(cue["potted"]):
		return
	var d := dir.normalized()
	if d == Vector2.ZERO:
		return
	_clear_aim()
	dragging = false
	_kb_charging = false
	_kb_power = 0.0
	var p := clampf(power, 0.15, 1.0)
	cue["v"] = d * (320.0 + 1000.0 * p)
	_shot_active = true
	_shot_pots = 0
	_shot_break = p >= BREAK_POWER
	_shot_scratch = false
	_all_still = false
	var cp: Vector2 = cue["p"]
	if _shot_break:
		Audio.sfx("shoot", 0.0, 0.8)
		Audio.sfx("dash", -7.0, 0.9)
		shake(4.5, 0.18)
		spawn_particle(cp, Color(1.0, 0.9, 0.65), 10)
		_toast("BREAK! %.0f%%" % (p * 100.0), cp + Vector2(0, -36), Color(1.0, 0.8, 0.4), 0.9)
	else:
		Audio.sfx("shoot", -4.0, 0.9 + p * 0.25)


func _refresh_aim() -> void:
	var dir := Vector2.ZERO
	var power := 0.0
	var has_aim := false
	if dragging:
		var cp: Vector2 = balls[cue_i]["p"]
		var pull := cp - drag_pos
		var pl := pull.length()
		if pl >= 8.0:
			dir = pull / pl
			power = clampf(pl / POWER_FULL_PULL, 0.0, 1.0)
			has_aim = true
	elif _kb_charging:
		dir = Vector2.from_angle(_kb_angle)
		power = _kb_power
		has_aim = true
	_aim_power = power
	if not has_aim:
		if _aim_valid:
			_clear_aim()
		return
	if _aim_valid and absf(dir.x - _aim_dir.x) < 0.0005 and absf(dir.y - _aim_dir.y) < 0.0005:
		return
	_aim_dir = dir
	_aim_valid = true
	_compute_aim(dir)


func _compute_aim(dir: Vector2) -> void:
	_aim_dots.clear()
	_aim_ghost_valid = false
	var pos: Vector2 = balls[cue_i]["p"]
	var d := dir
	var step := 9.0
	var travel := 0.0
	var next_dot := 16.0
	var bounces := 0
	var pr2 := _pocket_r * _pocket_r * 0.82
	for _s in 130:
		var nxt := pos + d * step
		var hit_i := -1
		for idx in _active:
			if idx == cue_i:
				continue
			if nxt.distance_squared_to(balls[idx]["p"]) < HIT_DIST2:
				hit_i = idx
				break
		if hit_i >= 0:
			var bpos: Vector2 = balls[hit_i]["p"]
			var contact := bpos - d * HIT_DIST
			_aim_ghost = contact
			_aim_ghost_valid = true
			_aim_dots.append(contact)
			return
		var in_pocket := false
		for pk in _pockets:
			if nxt.distance_squared_to(pk) < pr2:
				in_pocket = true
				break
		if in_pocket:
			_aim_dots.append(nxt)
			return
		travel += step
		pos = nxt
		if travel >= next_dot:
			_aim_dots.append(pos)
			next_dot += 17.0
		var bounced := false
		if pos.x < _in_min.x:
			pos.x = _in_min.x
			d.x = absf(d.x)
			bounced = true
		elif pos.x > _in_max.x:
			pos.x = _in_max.x
			d.x = -absf(d.x)
			bounced = true
		if pos.y < _in_min.y:
			pos.y = _in_min.y
			d.y = absf(d.y)
			bounced = true
		elif pos.y > _in_max.y:
			pos.y = _in_max.y
			d.y = -absf(d.y)
			bounced = true
		if bounced:
			bounces += 1
			_aim_dots.append(pos)
			if bounces > 2:
				return
func _game_tick(delta: float) -> void:
	_ensure_geometry()
	pulse += delta
	_tick_fx(delta)
	if _kb_charging:
		_kb_power = minf(1.0, _kb_power + delta / 0.62)
		var turn := 0.0
		if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A):
			turn -= 1.0
		if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D):
			turn += 1.0
		if turn != 0.0:
			_kb_angle = wrapf(_kb_angle + turn * 1.7 * delta, -PI, PI)
		_refresh_aim()
	var any_moving := false
	for i in _active:
		if bool(balls[i]["potted"]):
			continue
		var b: Dictionary = balls[i]
		var v: Vector2 = b["v"]
		if v == Vector2.ZERO:
			continue
		v *= pow(_friction, delta)
		if v.length_squared() < 36.0:
			b["v"] = Vector2.ZERO
			continue
		any_moving = true
		var prev: Vector2 = b["p"]
		var p := prev + v * delta
		var mid := (prev + p) * 0.5
		var pr2 := _pocket_r * _pocket_r
		var potted_now := false
		for pk in _pockets:
			if prev.distance_squared_to(pk) < pr2 or mid.distance_squared_to(pk) < pr2 or p.distance_squared_to(pk) < pr2:
				potted_now = true
				break
		if potted_now:
			b["p"] = p
			b["v"] = Vector2.ZERO
			_pot_ball(i)
			if state != "play":
				return
			continue
		# Nảy thành bàn (ma sát mất 14% mỗi lần chạm)
		if p.x < _in_min.x:
			p.x = _in_min.x
			v.x = absf(v.x) * 0.86
		elif p.x > _in_max.x:
			p.x = _in_max.x
			v.x = -absf(v.x) * 0.86
		if p.y < _in_min.y:
			p.y = _in_min.y
			v.y = absf(v.y) * 0.86
		elif p.y > _in_max.y:
			p.y = _in_max.y
			v.y = -absf(v.y) * 0.86
		b["p"] = p
		b["v"] = v
	if _active_dirty:
		_rebuild_active()
	if any_moving:
		_resolve_collisions()
	if not any_moving:
		if _shot_active:
			_resolve_shot()
			if state != "play":
				return
		_all_still = true
	else:
		_all_still = false
	if _pending_win and state == "play":
		_win_round()
		return
	var remaining := maxi(0, _active.size() - 1)
	hint = "Còn %d bi · Đã vào %d/%d · Kéo lùi rồi thả hoặc ←→ + giữ SPACE" % [remaining, potted_count, TARGET_POT]


func _tick_fx(delta: float) -> void:
	if _hit_cd > 0.0:
		_hit_cd = maxf(0.0, _hit_cd - delta)
	var k := _toasts.size() - 1
	while k >= 0:
		var tt: Dictionary = _toasts[k]
		tt["t"] = float(tt["t"]) - delta
		tt["p"] = Vector2(tt["p"]) + Vector2(0.0, -26.0 * delta)
		if float(tt["t"]) <= 0.0:
			_toasts.remove_at(k)
		k -= 1


func _toast(text: String, pos: Vector2, color: Color, dur: float = 1.0) -> void:
	if _toasts.size() >= 6:
		_toasts.pop_front()
	_toasts.append({"text": text, "p": pos, "t": dur, "max": dur, "c": color})
func _resolve_collisions() -> void:
	var n := _active.size()
	var strongest := 0.0
	var hit_pos := Vector2.ZERO
	for a in n:
		var i: int = _active[a]
		var bi: Dictionary = balls[i]
		var pa: Vector2 = bi["p"]
		var va: Vector2 = bi["v"]
		for c in range(a + 1, n):
			var j: int = _active[c]
			var bj: Dictionary = balls[j]
			var pb: Vector2 = bj["p"]
			var d := pb - pa
			var d2 := d.length_squared()
			if d2 >= HIT_DIST2 or d2 < 0.0001:
				continue
			var dist := sqrt(d2)
			var nrm := d / dist
			var overlap := HIT_DIST - dist
			pa -= nrm * overlap * 0.5
			pb += nrm * overlap * 0.5
			var vb: Vector2 = bj["v"]
			var diff := (vb - va).dot(nrm)
			if diff < 0.0:
				var imp := diff * 0.96
				va += nrm * imp
				vb -= nrm * imp
				var rel := -diff
				if rel > strongest:
					strongest = rel
					hit_pos = pa + nrm * (dist * 0.5)
			bi["p"] = pa
			bj["p"] = pb
			bi["v"] = va
			bj["v"] = vb
	# Chỉ phát 1 âm thanh va chạm mỗi nhịp, âm lượng/pitch theo lực va (tối ưu + đỡ ồn)
	if _hit_cd <= 0.0:
		if strongest > 180.0:
			Audio.sfx("hit", clampf(-16.0 + strongest / 90.0, -14.0, 0.0), clampf(0.85 + strongest / 3000.0, 0.85, 1.25))
			_hit_cd = 0.035
			if strongest > 520.0:
				spawn_particle(hit_pos, Color(1.0, 0.93, 0.72), 5)
		elif strongest > 40.0:
			Audio.sfx("hit", -18.0, 1.1)
			_hit_cd = 0.035


func _pot_ball(i: int) -> void:
	var b: Dictionary = balls[i]
	var bp: Vector2 = b["p"]
	var kind: String = b["kind"]
	var col: Color = b["c"]
	_active_dirty = true
	b["v"] = Vector2.ZERO
	if kind == "cue":
		_shot_scratch = true
		_shot_pots = 0
		break_combo()
		b["potted"] = false
		b["p"] = _free_spot(b["home"], i)
		spawn_particle(bp, Color(0.9, 0.95, 1.0), 14)
		shake(6.0, 0.22)
		_toast("LỖI! BI TRẮNG VÀO LỖ", bp + Vector2(0, -22), Color(1.0, 0.45, 0.4))
		Audio.sfx("hurt", -5.0, 0.9)
		if _scratch_penalty:
			lose_life()
		return
	b["potted"] = true
	if kind == "eight":
		if potted_count + 1 >= TARGET_POT:
			potted_count += 1
			_shot_pots += 1
			add_score(200)
			combo_timer = 8.0
			spawn_particle(bp, Color(1.0, 0.85, 0.4), 26)
			spawn_particle(bp, Color(0.92, 0.92, 1.0), 12)
			Audio.sfx("levelup", -2.0, 0.85)
			_toast("BI 8 KHÉP MÀN! +200", bp + Vector2(0, -24), Color(1.0, 0.86, 0.4), 1.4)
			shake(8.0, 0.3)
			_pending_win = true
			return
		# Bi 8 vào sớm: mất 1 mạng và trả bi 8 về điểm cũ
		spawn_particle(bp, Color(0.9, 0.3, 0.25), 16)
		shake(7.0, 0.24)
		_toast("BI 8 VÀO SỚM! -1 MẠNG", bp + Vector2(0, -22), Color(1.0, 0.45, 0.4), 1.3)
		Audio.sfx("hurt", -4.0, 0.8)
		b["potted"] = false
		b["p"] = _free_spot(b["home"], i)
		_active_dirty = true
		lose_life()
		return
	potted_count += 1
	_shot_pots += 1
	var pts := _base_pts
	add_score(pts)
	combo_timer = 7.0
	spawn_particle(bp, col, 16)
	Audio.sfx("pickup", -5.0, 1.0 + float(mini(combo, 12)) * 0.02)
	if kind == "gold":
		add_score(75)
		combo_timer = 7.0
		spawn_particle(bp, Color(1.0, 0.85, 0.3), 22)
		Audio.sfx("ring", -3.0, 1.1)
		_toast("BI VÀNG +75", bp + Vector2(0, -22), Color(1.0, 0.86, 0.35), 1.2)
		shake(4.0, 0.15)
	else:
		_toast("+%d" % pts, bp + Vector2(0, -20), col.lightened(0.35))
	if potted_count >= TARGET_POT:
		_pending_win = true


func _finish_shot_bonus() -> int:
	var pots := _shot_pots
	var had_break := _shot_break
	if pots >= 2:
		var before := score
		add_combo(pots)
		combo_timer = 8.0
		var gained := score - before
		_toast("COMBO x%d! +%d" % [pots, gained], _rect.get_center() + Vector2(0, -34), Color(1.0, 0.88, 0.45), 1.6)
		spawn_particle(_rect.get_center(), Color(1.0, 0.85, 0.4), 20)
		Audio.sfx("levelup", -3.0, 1.15)
		shake(5.0, 0.2)
	if pots >= 1:
		combo_timer = 8.0
		if had_break:
			add_score(25)
			combo_timer = 8.0
			_toast("BREAK ĐẸP! +25", _rect.get_center() + Vector2(0, 26), Color(0.55, 0.95, 0.75), 1.3)
	return pots


func _resolve_shot() -> void:
	if not _shot_active:
		return
	var scratch := _shot_scratch
	var pots := _finish_shot_bonus()
	_shot_active = false
	_shot_pots = 0
	_shot_break = false
	_shot_scratch = false
	dragging = false
	_kb_charging = false
	_kb_power = 0.0
	_clear_aim()
	if scratch or pots == 0:
		break_combo()


func _win_round() -> void:
	_pending_win = false
	if _shot_active:
		_finish_shot_bonus()
		_shot_active = false
		_shot_pots = 0
		_shot_break = false
		_shot_scratch = false
	dragging = false
	_kb_charging = false
	_kb_power = 0.0
	_clear_aim()
	var life_bonus := maxi(lives, 0) * 50
	if life_bonus > 0:
		add_score(life_bonus)
	spawn_particle(_rect.get_center(), Color(0.55, 0.95, 0.7), 36)
	spawn_particle(_rect.get_center(), Color(1.0, 0.88, 0.45), 18)
	shake(7.0, 0.28)
	Audio.sfx("levelup", -3.0, 1.05)
	finish("Bạn đã đưa đủ %d bi vào lỗ · Thưởng mạng: +%d" % [TARGET_POT, life_bonus])
# @@APPEND@@
