extends ArcadeGame
## LEO ĐỒI: đua xe địa hình qua 4 chặng, thu xăng và xu, lật xe trên không để lấy thưởng, dùng nitro.

const START_X := 200.0
const GOAL_X := 6400.0
const TSTEP := 16.0
const BIOME_LEN := 1600.0
const PS := 0.62
const GRAV := 1300.0
const BIOME_NAMES := ["ĐỒI XANH", "SA MẠC", "NÚI ĐÁ", "BĂNG TUYẾT"]
const BIOME_FUEL := [1.0, 1.12, 1.18, 0.88]
const SKY_TOP := [Color(0.08, 0.2, 0.38), Color(0.24, 0.16, 0.3), Color(0.06, 0.08, 0.17), Color(0.1, 0.22, 0.38)]
const SKY_BOT := [Color(0.48, 0.7, 0.84), Color(0.95, 0.64, 0.42), Color(0.34, 0.4, 0.58), Color(0.76, 0.9, 0.97)]
const HILL_FAR := [Color(0.16, 0.36, 0.36), Color(0.52, 0.32, 0.26), Color(0.18, 0.21, 0.32), Color(0.46, 0.6, 0.76)]
const GROUND_FILL := [Color(0.09, 0.19, 0.15), Color(0.29, 0.19, 0.12), Color(0.12, 0.13, 0.18), Color(0.22, 0.32, 0.44)]
const GROUND_EDGE := [Color(0.36, 0.68, 0.4), Color(0.96, 0.74, 0.38), Color(0.62, 0.68, 0.82), Color(0.86, 0.96, 1.0)]
const DUST_COL := [Color(0.62, 0.54, 0.38), Color(0.92, 0.74, 0.48), Color(0.6, 0.62, 0.7), Color(0.9, 0.96, 1.0)]
const CAR_PTS := [Vector2(-42, 6), Vector2(-30, -20), Vector2(10, -26), Vector2(40, -8), Vector2(38, 8), Vector2(-40, 10)]

var x := START_X
var v := 0.0
var car_y := 0.0
var vy := 0.0
var air_rot := 0.0
var air_base := 0.0
var car_angle := 0.0
var airborne := false
var fuel := 100.0
var nitro := 40.0
var nitro_on := false
var nitro_hold := false
var touch_gas := false
var touch_brake := false
var wheel_a := 0.0
var flips := 0
var coins_got := 0
var biome := 0
var banner_t := 0.0
var banner_text := ""
var popups: Array = []
var dust_t := 0.0
var flame_t := 0.0
var _rough := 1.0
var _tsamples := PackedFloat32Array()
var _poly := PackedVector2Array()
var _line := PackedVector2Array()
var _body := PackedVector2Array()
var coins: Array = []
var cans: Array = []


func _init() -> void:
	game_id = "hillclimb"
	game_title = "LEO ĐỒI"
	accent = Color(0.96, 0.7, 0.36)
	hint = "Giữ phải/Space: ga · Trái: phanh · Shift hoặc nút NITRO: tăng tốc · Lật xe trên không để thưởng"


func _game_reset() -> void:
	_rough = 0.84 + 0.16 * float(difficulty)
	_build_samples()
	x = START_X
	v = 0.0
	car_y = _terrain_y(START_X)
	vy = 0.0
	air_rot = 0.0
	air_base = 0.0
	airborne = false
	car_angle = atan((_terrain_y(START_X + 24.0) - _terrain_y(START_X - 24.0)) / 48.0)
	fuel = 100.0
	nitro = 40.0
	nitro_on = false
	nitro_hold = false
	touch_gas = false
	touch_brake = false
	wheel_a = 0.0
	flips = 0
	coins_got = 0
	biome = 0
	banner_text = "CHẶNG 1 • %s" % BIOME_NAMES[0]
	banner_t = 2.4
	popups.clear()
	dust_t = 0.0
	flame_t = 0.0
	lives = 3 + (1 if difficulty == 0 else (-1 if difficulty == 2 else 0))
	coins.clear()
	cans.clear()
	for i in 28:
		var px := 620.0 + float(i) * 205.0 + _rng.randf_range(-55.0, 55.0)
		coins.append({"px": px, "gy": _terrain_y(px), "got": false, "big": i % 6 == 5, "ph": _rng.randf() * TAU})
	for i in 7:
		var px2 := 1100.0 + float(i) * 800.0
		cans.append({"px": px2, "gy": _terrain_y(px2), "got": false})
	show_tutorial("Giữ nửa phải màn hình hoặc phím phải/Space để ga, nửa trái để phanh. Chạm nút NITRO hoặc giữ Shift để tăng tốc. Thu xăng và xu, lật xe trên không để nhận thưởng. ESC để tạm dừng.")


# ---------------------------------------------------------------- địa hình (mẫu sẵn)

func _raw_biome(px: float, b: int) -> float:
	match b:
		0:
			return sin(px * 0.0021) * 96.0 + sin(px * 0.0057) * 34.0 + sin(px * 0.0009) * 120.0
		1:
			return 90.0 + sin(px * 0.0031 + 1.1) * 88.0 + sin(px * 0.0074) * 20.0 + sin(px * 0.0014) * 70.0
		2:
			return 40.0 + sin(px * 0.0044) * 105.0 + sin(px * 0.0105) * 26.0 + absf(sin(px * 0.0021 + 0.6)) * 72.0
		_:
			return 100.0 + sin(px * 0.0019 + 0.4) * 118.0 + sin(px * 0.0061) * 24.0 + sin(px * 0.0008) * 60.0


func _sample_h(px: float) -> float:
	var b := clampi(int(px / BIOME_LEN), 0, 3)
	var t := px - float(b) * BIOME_LEN
	var h := _raw_biome(px, b)
	if b > 0 and t < 140.0:
		var k := t / 140.0
		k = k * k * (3.0 - 2.0 * k)
		h = lerpf(_raw_biome(px, b - 1), h, k)
	elif b < 3 and t > BIOME_LEN - 140.0:
		var k2 := (t - (BIOME_LEN - 140.0)) / 140.0
		k2 = k2 * k2 * (3.0 - 2.0 * k2)
		h = lerpf(h, _raw_biome(px, b + 1), k2)
	return h


func _build_samples() -> void:
	var n := int((GOAL_X + 400.0) / TSTEP) + 2
	_tsamples.resize(n)
	for i in n:
		_tsamples[i] = _sample_h(float(i) * TSTEP)


func _terrain_y(px: float) -> float:
	if _tsamples.size() < 2:
		return 0.0
	var fx := clampf(px / TSTEP, 0.0, float(_tsamples.size() - 2))
	var i := int(fx)
	return lerpf(_tsamples[i], _tsamples[i + 1], fx - float(i)) * _rough


func _goal() -> float:
	return GOAL_X


# ---------------------------------------------------------------- vòng chơi

func _game_tick(delta: float) -> void:
	if delta <= 0.0001:
		return
	var dt := minf(delta, 0.05)
	_rough = 0.84 + 0.16 * float(difficulty)
	wheel_a += v * dt * 0.05
	var gas := TouchPad.down(KEY_RIGHT) or TouchPad.down(KEY_D) or touch_gas
	var brake := TouchPad.down(KEY_LEFT) or TouchPad.down(KEY_A) or touch_brake
	var want_nitro := (TouchPad.down(KEY_SHIFT) or nitro_hold) and nitro > 0.0 and fuel > 0.0
	if want_nitro and not nitro_on:
		Audio.sfx("dash", -4.0)
		shake(3.5, 0.16)
	nitro_on = want_nitro

	# chặng mới
	var b := clampi(int(maxf(x, 0.0) / BIOME_LEN), 0, 3)
	if b != biome:
		biome = b
		banner_text = "CHẶNG %d • %s" % [b + 1, BIOME_NAMES[b]]
		banner_t = 2.4
		Audio.sfx("horn", -9.0)
	if banner_t > 0.0:
		banner_t = maxf(0.0, banner_t - dt)

	var slope := (_terrain_y(x + 24.0) - _terrain_y(x - 24.0)) / 48.0
	var angle := atan(slope)
	var power := 1.0 if (gas and fuel > 0.0) else 0.0

	if airborne:
		# trên không: giữ ga để lộn tới, phanh để lộn ngược, thả ra tự cân bằng về bội số vòng
		x += v * dt
		v -= v * 0.05 * dt
		vy -= GRAV * dt
		car_y += vy * dt
		if gas and not brake:
			air_rot += (6.0 + clampf(absf(v) * 0.004, 0.0, 3.5)) * dt
		elif brake:
			air_rot -= 6.5 * dt
		else:
			var target := roundf(air_rot / TAU) * TAU
			air_rot = move_toward(air_rot, target, 5.5 * dt)
		car_angle = air_base + air_rot
		var gh := _terrain_y(x)
		if car_y <= gh:
			car_y = gh
			airborne = false
			var mis := absf(wrapf(air_rot, -PI, PI))
			var rot_done := air_rot
			air_rot = 0.0
			if mis > 1.45 and absf(v) > 170.0:
				_crash()
				if state != "play":
					return
			else:
				car_angle = atan((_terrain_y(x + 24.0) - _terrain_y(x - 24.0)) / 48.0)
				var fl := int(roundf(absf(rot_done) / TAU))
				if fl > 0 and absf(rot_done) > TAU * 0.8:
					_reward_flip(fl)
				vy = 0.0
				if absf(v) > 190.0:
					spawn_particle(_car_screen() + Vector2(0.0, 14.0), DUST_COL[biome], 6)
					shake(4.0, 0.14)
					Audio.sfx("place", -9.0)
	else:
		var accel := power * 560.0 + (520.0 if nitro_on else 0.0)
		var drag := 0.42
		var grav := 430.0
		if biome == 3:
			drag = 0.26
			grav = 390.0
		v += (accel - sin(angle) * grav - v * drag) * dt
		if brake:
			v -= (200.0 if biome == 3 else 520.0) * dt
		if fuel <= 0.0:
			v -= v * 0.7 * dt
		if nitro_on:
			nitro = maxf(0.0, nitro - 28.0 * dt)
			if nitro <= 0.0:
				nitro_on = false
		v = clampf(v, -250.0, 1250.0 if nitro_on else 920.0)
		var nx := x + v * dt
		var gh2 := _terrain_y(nx)
		if v > 110.0:
			var need_vy := (gh2 - car_y) / dt
			if vy - GRAV * dt > need_vy + 50.0 and vy > 35.0:
				# vượt đỉnh dốc đủ nhanh -> bay lên
				airborne = true
				air_rot = 0.0
				air_base = angle
				vy = vy - GRAV * dt
				x = nx
				car_y += vy * dt
				car_angle = angle
				Audio.sfx("jump", -12.0)
			else:
				vy = clampf(need_vy, -900.0, 900.0)
				car_y = gh2
				x = nx
				car_angle = angle
		else:
			x = nx
			vy = 0.0
			car_y = gh2
			car_angle = angle

	# xăng
	if fuel > 0.0:
		var f_rate := (0.8 + 0.22 * float(difficulty)) * float(BIOME_FUEL[biome])
		fuel = maxf(0.0, fuel - (0.32 + power * 2.3 + (1.0 if nitro_on else 0.0)) * f_rate * dt)

	# đồng xu
	var car_hi := car_y + 20.0
	for i in coins.size():
		var c: Dictionary = coins[i]
		if bool(c["got"]):
			continue
		if absf(float(c["px"]) - x) < 48.0 and absf(car_hi - float(c["gy"]) - 34.0) < 72.0:
			c["got"] = true
			coins_got += 1
			var big := bool(c["big"])
			var base_pts := 40 if big else 15
			var gain := base_pts * (1 + combo / 5)
			add_combo(base_pts)
			nitro = minf(100.0, nitro + (12.0 if big else 5.0))
			Audio.sfx("ring" if big else "pickup", -7.0, 1.25 if big else 1.0)
			spawn_particle(_pickup_screen(c), Color(1.0, 0.86, 0.35), 9 if big else 3)
			if big:
				_popup("XU LỚN +%d" % gain, Color(1.0, 0.88, 0.45))
	# bình xăng
	for j in cans.size():
		var c2: Dictionary = cans[j]
		if bool(c2["got"]):
			continue
		if absf(float(c2["px"]) - x) < 52.0 and absf(car_hi - float(c2["gy"]) - 32.0) < 78.0:
			c2["got"] = true
			fuel = minf(100.0, fuel + 34.0)
			nitro = minf(100.0, nitro + 12.0)
			var gain2 := 10 * (1 + combo / 5)
			add_combo(10)
			Audio.sfx("ring", -6.0)
			spawn_particle(_pickup_screen(c2), Color(1.0, 0.48, 0.36), 10)
			_popup("+XĂNG +%d" % gain2, Color(1.0, 0.62, 0.5))

	# bụi bánh xe + lửa nitro
	if not airborne and absf(v) > 120.0:
		dust_t -= dt
		if dust_t <= 0.0:
			dust_t = 0.04
			spawn_particle(_car_screen() + Vector2(-24.0, 14.0), DUST_COL[biome], 1)
	if nitro_on:
		flame_t -= dt
		if flame_t <= 0.0:
			flame_t = 0.03
			spawn_particle(_car_screen() + Vector2(-44.0, 0.0).rotated(car_angle), Color(1.0, 0.56, 0.2), 1)

	# chữ nổi
	var k2 := popups.size() - 1
	while k2 >= 0:
		var pu: Dictionary = popups[k2]
		pu["t"] = float(pu["t"]) - dt
		pu["p"] = (pu["p"] as Vector2) + Vector2(0.0, -42.0 * dt)
		if float(pu["t"]) <= 0.0:
			popups.remove_at(k2)
		k2 -= 1

	if fuel <= 0.0 and absf(v) < 12.0:
		break_combo()
		finish("Hết xăng")
		return
	if x >= GOAL_X:
		_win()
		return
	var distance := int(maxf(x - START_X, 0.0) / 10.0)
	hint = "Chặng %d/4 %s · %d m · Xăng %d%% · Nitro %d%% · %d xu · %.1fs" % [biome + 1, BIOME_NAMES[biome], distance, int(roundf(fuel)), int(roundf(nitro)), coins_got, play_time]


func _crash() -> void:
	break_combo()
	airborne = false
	air_rot = 0.0
	vy = 0.0
	car_y = _terrain_y(x)
	v = 0.0
	Audio.sfx("hurt", -3.0)
	spawn_particle(_car_screen(), Color(1.0, 0.45, 0.25), 22)
	shake(13.0, 0.4)
	if lose_life():
		return
	Audio.sfx("hit", -8.0)
	_popup("LẬT XE! CÒN %d MẠNG" % lives, Color(1.0, 0.55, 0.45))
	hint = "Xe bị lật! Còn %d mạng — thả ga giữa không trung để tự cân bằng" % lives


func _reward_flip(n: int) -> void:
	flips += n
	var gain := 90 * n * (1 + combo / 5)
	add_combo(90 * n)
	nitro = minf(100.0, nitro + 34.0 * float(n))
	_popup("LẬT XE x%d  +%d" % [n, gain], Color(0.6, 0.95, 1.0))
	spawn_particle(_car_screen(), Color(0.6, 0.95, 1.0), 16)
	shake(6.0, 0.22)
	Audio.sfx("levelup", -5.0)


func _win() -> void:
	var time_bonus := int(maxf(0.0, 480.0 - play_time) * 3.0)
	var fuel_bonus := int(fuel * 4.0)
	var life_bonus := lives * 120
	add_score(400 + time_bonus + fuel_bonus + life_bonus)
	record_stat(true)
	Audio.sfx("levelup", -4.0)
	hint = "Về đích: 400 + thời gian %d + xăng %d + mạng %d · %d lần lật · %d xu" % [time_bonus, fuel_bonus, life_bonus, flips, coins_got]
	finish("Về đích!")


func _popup(text: String, color: Color) -> void:
	popups.append({"p": _car_screen() + Vector2(0.0, -48.0), "t": 1.25, "text": text, "c": color})


# ---------------------------------------------------------------- toạ độ màn hình

func _cam_x() -> float:
	return maxf(x - size.x * 0.32, 0.0)


func _on_screen(px: float) -> float:
	return px - _cam_x()


func _car_screen() -> Vector2:
	var base := size.y * 0.62
	return Vector2(_on_screen(x), base - (car_y + 20.0) * PS)


func _pickup_screen(c: Dictionary) -> Vector2:
	var base := size.y * 0.62
	return Vector2(_on_screen(float(c["px"])), base - (float(c["gy"]) + 34.0) * PS)


func _nitro_rect() -> Rect2:
	return Rect2(size.x - 196.0, size.y - 210.0, 150.0, 54.0)


# ---------------------------------------------------------------- nhập liệu

func _game_tap(pos: Vector2, pressed: bool) -> void:
	if _nitro_rect().has_point(pos):
		nitro_hold = pressed
		return
	if pos.x < size.x * 0.5:
		touch_brake = pressed
	else:
		touch_gas = pressed


func _game_key(key: int, pressed: bool) -> void:
	if key == KEY_SPACE or key == KEY_ENTER:
		touch_gas = pressed
	elif key == KEY_SHIFT:
		nitro_hold = pressed


# ---------------------------------------------------------------- vẽ

func _game_draw() -> void:
	var w := size.x
	var h := size.y
	var base := h * 0.62
	var cam := _cam_x()
	var bi := clampi(biome, 0, 3)

	# bầu trời theo chặng
	var sky_t: Color = SKY_TOP[bi]
	var sky_b: Color = SKY_BOT[bi]
	var bands := 12
	for i in bands:
		var k := float(i) / float(bands - 1)
		draw_rect(Rect2(0.0, h * float(i) / float(bands), w, h / float(bands) + 1.0), sky_t.lerp(sky_b, k))
	var sun := Vector2(w * 0.8, h * 0.2)
	draw_circle(sun, 46.0, Color(1.0, 0.92, 0.7, 0.16))
	draw_circle(sun, 27.0, Color(1.0, 0.94, 0.74, 0.85))
	for i in 3:
		var cxp := fposmod(float(i) * 430.0 - cam * 0.12 + play_time * 9.0, w + 240.0) - 120.0
		var cyp := h * (0.12 + 0.05 * float(i))
		draw_circle(Vector2(cxp, cyp), 26.0, Color(1.0, 1.0, 1.0, 0.14))
		draw_circle(Vector2(cxp + 26.0, cyp + 4.0), 20.0, Color(1.0, 1.0, 1.0, 0.12))
		draw_circle(Vector2(cxp - 24.0, cyp + 6.0), 18.0, Color(1.0, 1.0, 1.0, 0.1))

	# đồi xa parallax 2 lớp
	var hill_col: Color = HILL_FAR[bi]
	for layer in 2:
		var par := 0.18 + 0.14 * float(layer)
		var amp := 54.0 - 16.0 * float(layer)
		var yb := base - 74.0 + 26.0 * float(layer)
		_poly.clear()
		_poly.append(Vector2(-20.0, h))
		var step := maxf(w / 16.0, 40.0)
		var sx := -20.0
		while sx <= w + 20.0:
			var wx := cam * par + sx
			var hy := yb - (sin(wx * 0.004 + float(layer) * 1.9) * amp + sin(wx * 0.011) * amp * 0.3)
			_poly.append(Vector2(sx, hy))
			sx += step
		_poly.append(Vector2(w + 20.0, h))
		draw_colored_polygon(_poly, Color(hill_col.r, hill_col.g, hill_col.b, 0.45 + 0.25 * float(layer)))

	# địa hình lấy từ mẫu đã cache (không gọi sin mỗi khung hình)
	_poly.clear()
	_line.clear()
	var i0 := maxi(int((cam - 40.0) / TSTEP), 0)
	var i1 := mini(int((cam + w + 60.0) / TSTEP) + 1, _tsamples.size() - 2)
	var rough := _rough
	for i in range(i0, i1 + 1):
		var pt := Vector2(float(i) * TSTEP - cam, base - _tsamples[i] * rough * PS)
		_line.append(pt)
		_poly.append(pt)
	if _line.size() > 1:
		_poly.append(Vector2(float(i1) * TSTEP - cam, h + 10.0))
		_poly.append(Vector2(float(i0) * TSTEP - cam, h + 10.0))
		draw_colored_polygon(_poly, GROUND_FILL[bi])
		draw_polyline(_line, GROUND_EDGE[bi], 5.0, true)

	# cờ đích
	var gx := GOAL_X - cam
	if gx > -70.0 and gx < w + 70.0:
		var gy := base - _terrain_y(GOAL_X) * PS
		draw_line(Vector2(gx, gy), Vector2(gx, gy - 122.0), Color(0.92, 0.94, 0.98), 4.0)
		draw_rect(Rect2(gx, gy - 122.0, 66.0, 36.0), Color(0.95, 0.35, 0.35))
		text_center(Vector2(gx + 33.0, gy - 104.0), "ĐÍCH", 16, Color.WHITE)

	# đồng xu
	for i in coins.size():
		var c: Dictionary = coins[i]
		if bool(c["got"]):
			continue
		var cxp2 := float(c["px"]) - cam
		if cxp2 < -30.0 or cxp2 > w + 30.0:
			continue
		var bob := sin(play_time * 4.0 + float(c["ph"])) * 4.0
		var cp := Vector2(cxp2, base - (float(c["gy"]) + 34.0) * PS + bob)
		if bool(c["big"]):
			draw_circle(cp, 15.0, Color(1.0, 0.8, 0.3, 0.25))
			draw_circle(cp, 10.5, Color(1.0, 0.86, 0.35))
			draw_arc(cp, 6.0, 0.0, TAU, 12, Color(0.75, 0.45, 0.1), 2.0)
		else:
			draw_circle(cp, 9.0, Color(1.0, 0.84, 0.3))
			draw_circle(cp + Vector2(-2.5, -2.5), 3.0, Color(1.0, 0.96, 0.78, 0.9))

	# bình xăng
	for j in cans.size():
		var c2: Dictionary = cans[j]
		if bool(c2["got"]):
			continue
		var cxp3 := float(c2["px"]) - cam
		if cxp3 < -30.0 or cxp3 > w + 30.0:
			continue
		var cyp3 := base - (float(c2["gy"]) + 32.0) * PS
		draw_rect(Rect2(cxp3 - 11.0, cyp3 - 14.0, 22.0, 28.0), Color(0.96, 0.4, 0.3))
		draw_rect(Rect2(cxp3 - 11.0, cyp3 - 14.0, 22.0, 7.0), Color(0.78, 0.2, 0.2))
		draw_rect(Rect2(cxp3 - 4.0, cyp3 - 19.0, 8.0, 5.0), Color(0.85, 0.88, 0.95))
		draw_circle(Vector2(cxp3, cyp3 + 3.0), 5.0, Color(1.0, 0.9, 0.6))

	# vạch tốc độ khi nitro
	if nitro_on:
		for i in 6:
			var lx := fposmod(float(i) * 173.0 - cam * 2.0 + play_time * 260.0, w)
			var ly := h * (0.3 + 0.07 * float(i))
			draw_line(Vector2(lx, ly), Vector2(lx - 70.0, ly), Color(1.0, 0.95, 0.8, 0.25), 2.0)

	# xe
	var cx := _on_screen(x)
	var center := Vector2(cx, base - car_y * PS - 20.0)
	var ca := car_angle
	if nitro_on:
		var ex := center + Vector2(-44.0, 0.0).rotated(ca)
		var fl := 30.0 + 14.0 * sin(play_time * 40.0)
		draw_line(ex, ex + Vector2(-fl, 0.0).rotated(ca), Color(1.0, 0.6, 0.2, 0.9), 9.0)
		draw_line(ex, ex + Vector2(-fl * 0.6, 0.0).rotated(ca), Color(1.0, 0.92, 0.55, 0.95), 5.0)
	_body.clear()
	for p in CAR_PTS:
		var vp: Vector2 = p
		_body.append(center + vp.rotated(ca))
	draw_colored_polygon(_body, Color(0.98, 0.6, 0.25))
	draw_line(center + Vector2(-34, -4).rotated(ca), center + Vector2(34, -6).rotated(ca), Color(1.0, 0.82, 0.5), 3.0)
	for side in [-26.0, 26.0]:
		var wp: Vector2 = center + Vector2(float(side), 6.0).rotated(ca)
		draw_circle(wp, 13.0, Color(0.07, 0.08, 0.13))
		draw_circle(wp, 7.0, Color(0.32, 0.34, 0.42))
		for k3 in 4:
			var wa := wheel_a + float(k3) * PI * 0.5
			draw_line(wp, wp + Vector2.from_angle(wa) * 6.5, Color(0.78, 0.82, 0.9), 2.0)
	draw_circle(center + Vector2(-8, -25).rotated(ca), 6.0, Color(0.9, 0.95, 1.0, 0.9))

	# chữ nổi trong game
	for k4 in popups.size():
		var pu: Dictionary = popups[k4]
		var pp: Vector2 = pu["p"]
		var pt: float = float(pu["t"])
		var pc: Color = pu["c"]
		text_center(pp, String(pu["text"]), 19, Color(pc.r, pc.g, pc.b, clampf(pt * 1.6, 0.0, 1.0)))

	# biểu ngữ chặng
	if banner_t > 0.0:
		var ba := minf(1.0, banner_t * 3.0)
		var bw := minf(420.0, w - 60.0)
		var by := h * 0.17
		draw_rect(Rect2(w * 0.5 - bw * 0.5, by, bw, 44.0), Color(0.02, 0.04, 0.09, 0.62 * ba))
		draw_rect(Rect2(w * 0.5 - bw * 0.5, by, bw, 3.0), Color(accent.r, accent.g, accent.b, ba))
		text_center(Vector2(w * 0.5, by + 21.0), banner_text, 20, Color(1.0, 1.0, 1.0, ba))

	# HUD trong canvas
	var bx := 80.0
	var bw2 := maxf(w - 160.0, 140.0)
	var progress := clampf((x - START_X) / (GOAL_X - START_X), 0.0, 1.0)
	var y1 := h - 124.0
	draw_rect(Rect2(bx, y1, bw2, 12.0), Color(0.0, 0.0, 0.0, 0.42))
	draw_rect(Rect2(bx, y1, bw2 * progress, 12.0), Color(0.42, 0.88, 0.62))
	for k5 in range(1, 4):
		var tx := bx + bw2 * (float(k5) / 4.0)
		draw_line(Vector2(tx, y1 - 3.0), Vector2(tx, y1 + 15.0), Color(1.0, 1.0, 1.0, 0.4), 2.0)
	draw_circle(Vector2(bx + bw2 * progress, y1 + 6.0), 6.5, Color(1.0, 0.95, 0.85))
	text_at(Vector2(bx, y1 - 8.0), "ĐÍCH %d%% · %s" % [int(progress * 100.0), BIOME_NAMES[bi]], 15, UiKit.C_MUTED)
	text_at(Vector2(bx + bw2 - 96.0, y1 - 8.0), "%.1fs" % play_time, 15, UiKit.C_MUTED)

	var y2 := h - 92.0
	var fuel_col: Color = Color(1.0, 0.72, 0.3)
	var fuel_txt: Color = UiKit.C_MUTED
	if fuel < 25.0:
		fuel_col = Color(1.0, 0.36, 0.3).lerp(Color(1.0, 0.8, 0.4), 0.5 + 0.5 * sin(play_time * 10.0))
		fuel_txt = Color(1.0, 0.55, 0.45)
	draw_rect(Rect2(bx, y2, bw2, 12.0), Color(0.0, 0.0, 0.0, 0.42))
	draw_rect(Rect2(bx, y2, bw2 * fuel / 100.0, 12.0), fuel_col)
	text_at(Vector2(bx, y2 - 8.0), "XĂNG %d%% · MẠNG %d · LẬT %d" % [int(roundf(fuel)), lives, flips], 15, fuel_txt)

	var y3 := h - 60.0
	var ncol: Color = Color(0.42, 0.82, 1.0) if not nitro_on else Color(0.78, 0.96, 1.0)
	draw_rect(Rect2(bx, y3, bw2, 12.0), Color(0.0, 0.0, 0.0, 0.42))
	draw_rect(Rect2(bx, y3, bw2 * nitro / 100.0, 12.0), ncol)
	text_at(Vector2(bx, y3 - 8.0), "NITRO %d%%%s" % [int(roundf(nitro)), " · ĐANG TĂNG TỐC" if nitro_on else ""], 15, UiKit.C_MUTED)

	# nút NITRO (chạm hoặc giữ Shift)
	var nr := _nitro_rect()
	var nbg: Color = Color(0.1, 0.32, 0.5, 0.85) if nitro > 0.0 else Color(0.12, 0.14, 0.2, 0.6)
	if nitro_on or nitro_hold:
		nbg = Color(0.25, 0.62, 0.92, 0.95) if nitro > 0.0 else nbg
	draw_rect(nr, nbg)
	draw_rect(nr, Color(0.6, 0.9, 1.0, 0.8), false, 2.0)
	text_center(nr.get_center() + Vector2(0.0, -8.0), "NITRO", 17, Color.WHITE)
	text_center(nr.get_center() + Vector2(0.0, 10.0), "Shift / chạm", 11, Color(0.85, 0.93, 1.0, 0.85), "semi")
