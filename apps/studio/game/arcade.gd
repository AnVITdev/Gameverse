class_name ArcadeGame
extends Control
## Khung chung cho 20 game nhỏ: HUD, tạm dừng, chơi lại, bàn phím và cảm ứng.
## Game con ghi đè _game_reset/_game_tick/_game_draw/_game_key/_game_tap/_game_drag.

var game_id := ""
var game_title := ""
var accent := Color(0.5, 0.6, 1.0)
var score := 0
var best := 0
var state := "play"
var play_time := 0.0
var hint := ""
# --- tính năng chung (độ khó, mạng, combo, hiệu ứng) ---
var difficulty := 1  # 0 dễ, 1 thường, 2 khó
var lives := 3
var combo := 0
var combo_timer := 0.0
var combo_best := 0
var shake_t := 0.0
var shake_amp := 0.0
var particles: Array = []
var stats_games := 0
var stats_wins := 0
var daily_seed := 0
var tutorial_shown := false
var settings_sound := true
var leaderboard: Array = []
var achievements: Dictionary = {}

var _score_lbl: Label
var _best_lbl: Label
var _hint_lbl: Label
var _combo_lbl: Label
var _overlay: Control
var _ov_title: Label
var _ov_text: Label
var _ov_primary: Button
var _primary_action := "restart"
var _last_score := -1
var _last_best := -1
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_ALL
	_rng.randomize()
	if game_id != "":
		best = int(App.get_record(game_id))
		load_leaderboard()
	Audio.play_music("hub")
	_build_ui()
	start_round()
	if App.demo_mode and App.launched_directly and App.shot_path != "":
		App.capture(App.shot_path, 40)


# ---------------------------------------------------------------- vòng chơi

func start_round() -> void:
	score = 0
	play_time = 0.0
	state = "play"
	lives = 3
	combo = 0
	combo_timer = 0.0
	particles.clear()
	shake_t = 0.0
	shake_amp = 0.0
	_last_score = -1
	_game_reset()
	_hide_overlay()
	_update_hud()
	queue_redraw()


func finish(reason: String) -> void:
	if state != "play":
		return
	state = "over"
	var improved := App.set_record(game_id, float(score), false)
	best = int(App.get_record(game_id))
	Audio.sfx("win" if improved else "lose")
	var extra := " · KỶ LỤC MỚI!" if improved else ""
	_show_overlay("KẾT THÚC", "%s\nĐiểm: %s%s\nLuật: %s" % [reason, UiKit.format_number(score), extra, hint], "CHƠI LẠI", "restart")
	_update_hud()


func add_score(n: int) -> void:
	score = maxi(0, score + n)
	combo += 1
	combo_timer = 2.4
	if combo > combo_best:
		combo_best = combo


func toggle_pause() -> void:
	if state == "play":
		pause_game()
	elif state == "pause":
		resume_game()


func pause_game() -> void:
	if state != "play":
		return
	state = "pause"
	Audio.sfx("click")
	_show_overlay("TẠM DỪNG", "Điểm hiện tại: %s\nLuật: %s" % [UiKit.format_number(score), hint], "TIẾP TỤC", "resume")


func resume_game() -> void:
	state = "play"
	Audio.sfx("click")
	_hide_overlay()


func _process(delta: float) -> void:
	if state == "play":
		play_time += delta
		update_particles(delta)
		_game_tick(delta)
		_update_hud()
		queue_redraw()


func _draw() -> void:
	var s := size
	var top := Color(0.031, 0.04, 0.079)
	var bot := Color(0.052, 0.06, 0.122)
	var bands := 18
	for i in bands:
		var k := float(i) / float(bands - 1)
		draw_rect(Rect2(0.0, s.y * float(i) / float(bands), s.x, s.y / float(bands) + 1.0), top.lerp(bot, k))
	var r := minf(s.x, s.y) * 0.34
	draw_circle(Vector2(s.x * 0.84, s.y * 0.16), r, Color(accent.r, accent.g, accent.b, 0.055))
	draw_circle(Vector2(s.x * 0.12, s.y * 0.9), r * 0.8, Color(accent.r, accent.g, accent.b, 0.035))
	var _off := _apply_shake_offset()
	draw_set_transform(_off, 0.0, Vector2.ONE)
	_game_draw()
	draw_particles()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


# ---------------------------------------------------------------- giao diện

func _build_ui() -> void:
	var margin := MarginContainer.new()
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	margin.add_theme_constant_override("margin_left", 26)
	margin.add_theme_constant_override("margin_right", 26)
	margin.add_theme_constant_override("margin_top", 16)
	margin.add_theme_constant_override("margin_bottom", 18)
	margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(margin)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	margin.add_child(v)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(row)

	var back := UiKit.ghost_button("← Menu", 15, UiKit.C_TEXT, 42)
	back.mouse_filter = Control.MOUSE_FILTER_STOP
	back.pressed.connect(_on_back)
	row.add_child(back)

	var title := UiKit.label(game_title, 26, UiKit.C_TEXT, "black")
	title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	row.add_child(title)

	var grow := Control.new()
	grow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(grow)

	var score_chip := _chip_box(accent)
	row.add_child(score_chip)
	_score_lbl = UiKit.label("", 17, accent.lightened(0.35), "bold")
	_score_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	score_chip.add_child(_score_lbl)

	var best_chip := _chip_box(Color(0.82, 0.84, 0.95))
	row.add_child(best_chip)
	_best_lbl = UiKit.label("", 15, UiKit.C_MUTED, "semi")
	_best_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	best_chip.add_child(_best_lbl)

	var pause := UiKit.ghost_button("II", 17, UiKit.C_TEXT, 42)
	pause.custom_minimum_size = Vector2(54, 42)
	pause.mouse_filter = Control.MOUSE_FILTER_STOP
	pause.pressed.connect(toggle_pause)
	row.add_child(pause)

	var grow2 := Control.new()
	grow2.size_flags_vertical = Control.SIZE_EXPAND_FILL
	grow2.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(grow2)

	# combo + độ khó
	var bottom_row := HBoxContainer.new()
	bottom_row.add_theme_constant_override("separation", 10)
	bottom_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(bottom_row)
	_combo_lbl = UiKit.label("", 14, accent.lightened(0.35), "bold")
	bottom_row.add_child(_combo_lbl)
	var grow3 := Control.new()
	grow3.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grow3.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bottom_row.add_child(grow3)
	var diff := UiKit.ghost_button("ĐỘ KHÓ", 13, UiKit.C_TEXT, 36)
	diff.mouse_filter = Control.MOUSE_FILTER_STOP
	diff.pressed.connect(_cycle_difficulty)
	bottom_row.add_child(diff)

	_hint_lbl = UiKit.label(hint, 14, UiKit.C_MUTED, "semi")
	_hint_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hint_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(_hint_lbl)

	_overlay = Control.new()
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_overlay.visible = false
	add_child(_overlay)

	var dim := ColorRect.new()
	dim.color = Color(0.012, 0.015, 0.035, 0.78)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_overlay.add_child(dim)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_overlay.add_child(center)

	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 24, Color(accent.r, accent.g, accent.b, 0.4), 30, 22)
	panel.custom_minimum_size = Vector2(520, 0)
	center.add_child(panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 14)
	panel.add_child(box)

	_ov_title = UiKit.label("", 30, UiKit.C_TEXT, "black")
	_ov_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(_ov_title)

	_ov_text = UiKit.label("", 17, UiKit.C_MUTED, "semi")
	_ov_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_ov_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(_ov_text)

	_ov_primary = UiKit.button("CHƠI LẠI", accent, 19, 52)
	_ov_primary.pressed.connect(_on_primary)
	box.add_child(_ov_primary)

	var menu := UiKit.ghost_button("VỀ MENU", 16, UiKit.C_TEXT, 46)
	menu.pressed.connect(_on_back)
	box.add_child(menu)


func _chip_box(color: Color) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := UiKit.style(Color(color.r, color.g, color.b, 0.12), 999, Color(color.r, color.g, color.b, 0.35), 1, 0)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	sb.content_margin_top = 7
	sb.content_margin_bottom = 7
	p.add_theme_stylebox_override("panel", sb)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p


func _update_hud() -> void:
	if _score_lbl == null:
		return
	if _last_score != score:
		_last_score = score
		_score_lbl.text = "ĐIỂM " + UiKit.format_number(score)
	if _last_best != best:
		_last_best = best
		_best_lbl.text = "KỶ LỤC " + (UiKit.format_number(best) if best > 0 else "--")
	if _hint_lbl.text != hint:
		_hint_lbl.text = hint
	if _combo_lbl != null:
		var ctext := ""
		if combo > 1:
			ctext = "COMBO x%d" % combo
		if _combo_lbl.text != ctext:
			_combo_lbl.text = ctext


func _show_overlay(title_text: String, body: String, primary_text: String, action: String) -> void:
	_primary_action = action
	_ov_title.text = title_text
	_ov_text.text = body
	_ov_primary.text = primary_text
	_overlay.visible = true
	_overlay.modulate.a = 0.0
	create_tween().tween_property(_overlay, "modulate:a", 1.0, 0.16)


func _hide_overlay() -> void:
	_overlay.visible = false


func _on_primary() -> void:
	Audio.sfx("click")
	if _primary_action == "resume":
		resume_game()
	else:
		start_round()


func _on_back() -> void:
	Audio.sfx("click")
	App.goto_menu()


# ---------------------------------------------------------------- nhập liệu

func _gui_input(event: InputEvent) -> void:
	if state != "play":
		return
	if event is InputEventScreenTouch:
		_game_tap(event.position, event.pressed)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		_game_tap(event.position, event.pressed)
	elif event is InputEventScreenDrag:
		_game_drag(event.position, event.relative)
	elif event is InputEventMouseMotion and (event.button_mask & MOUSE_BUTTON_MASK_LEFT) != 0:
		_game_drag(event.position, event.relative)


func _unhandled_input(event: InputEvent) -> void:
	if not (event is InputEventKey):
		return
	if event.echo:
		return
	if event.keycode == KEY_ESCAPE and event.pressed:
		if state == "play" or state == "pause":
			toggle_pause()
		get_viewport().set_input_as_handled()
		return
	if state == "play":
		_game_key(event.keycode, event.pressed)


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and state == "play":
		pause_game()


# ---------------------------------------------------------------- hook cho game

func _game_reset() -> void:
	pass


func _game_tick(_delta: float) -> void:
	pass


func _game_draw() -> void:
	pass


func _game_key(_key: int, _pressed: bool) -> void:
	pass


func _game_tap(_pos: Vector2, _pressed: bool) -> void:
	pass


func _game_drag(_pos: Vector2, _rel: Vector2) -> void:
	pass


# ---------------------------------------------------------------- vẽ

func text_at(pos: Vector2, s: String, fsize := 18, color := Color.WHITE, weight := "bold") -> void:
	draw_string(UiKit.font(weight), pos, s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, color)


func text_center(center: Vector2, s: String, fsize := 18, color := Color.WHITE, weight := "bold") -> void:
	var f := UiKit.font(weight)
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x
	draw_string(f, center + Vector2(-w * 0.5, fsize * 0.36), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, color)


func glow_circle(center: Vector2, radius: float, color: Color) -> void:
	draw_circle(center, radius, Color(color.r, color.g, color.b, color.a * 0.18))
	draw_circle(center, radius * 0.72, Color(color.r, color.g, color.b, color.a * 0.3))
	draw_circle(center, radius * 0.5, color)


# --- tính năng chung ---
func _cycle_difficulty() -> void:
	set_difficulty((difficulty + 1) % 3)
	var names := ["DỄ", "THƯỜNG", "KHÓ"]
	hint = "Độ khó: " + names[difficulty]


func difficulty_scale() -> float:
	match difficulty:
		0: return 0.75
		2: return 1.35
		_: return 1.0


func set_difficulty(d: int) -> void:
	difficulty = clampi(d, 0, 2)
	Audio.sfx("click")


func lose_life() -> bool:
	lives -= 1
	combo = 0
	combo_timer = 0.0
	shake(8.0, 0.25)
	if lives <= 0:
		finish("Hết mạng")
		return true
	return false


func add_combo(n: int = 1) -> void:
	add_score(n * (1 + combo / 5))


func break_combo() -> void:
	combo = 0
	combo_timer = 0.0


func shake(amp: float, dur: float) -> void:
	shake_amp = maxf(shake_amp, amp)
	shake_t = maxf(shake_t, dur)


func spawn_particle(p: Vector2, color: Color, count: int = 12) -> void:
	for _i in count:
		var ang := _rng.randf() * TAU
		var spd := _rng.randf_range(60.0, 220.0)
		var pt := {"p": p, "v": Vector2.from_angle(ang) * spd, "c": color, "t": _rng.randf_range(0.35, 0.7)}
		particles.append(pt)


func update_particles(delta: float) -> void:
	var i := particles.size() - 1
	while i >= 0:
		particles[i]["p"] = particles[i]["p"] + particles[i]["v"] * delta
		particles[i]["v"] = particles[i]["v"] * (1.0 - delta * 3.0)
		particles[i]["t"] = float(particles[i]["t"]) - delta
		if float(particles[i]["t"]) <= 0.0:
			particles.remove_at(i)
		i -= 1
	if shake_t > 0.0:
		shake_t = maxf(0.0, shake_t - delta)
		if shake_t <= 0.0:
			shake_amp = 0.0
	if combo_timer > 0.0:
		combo_timer = maxf(0.0, combo_timer - delta)
		if combo_timer <= 0.0:
			combo = 0


func _apply_shake_offset() -> Vector2:
	if shake_t <= 0.0:
		return Vector2.ZERO
	return Vector2(_rng.randf_range(-shake_amp, shake_amp), _rng.randf_range(-shake_amp, shake_amp))


func draw_particles() -> void:
	for pt in particles:
		var p: Vector2 = pt["p"]
		var c: Color = pt["c"]
		var t: float = pt["t"]
		draw_circle(p, 3.0 + t * 4.0, Color(c.r, c.g, c.b, clampf(t, 0.0, 1.0)))


func show_tutorial(text: String) -> void:
	if tutorial_shown:
		return
	tutorial_shown = true
	_show_overlay("HƯỚNG DẪN", text, "BẮT ĐẦU", "resume")


func record_stat(win: bool) -> void:
	stats_games += 1
	if win:
		stats_wins += 1
	App.set_record(game_id + "_games", float(stats_games), false)
	App.set_record(game_id + "_wins", float(stats_wins), false)


func daily_seed_init() -> void:
	var day := int(Time.get_date_dict_from_system()["day"])
	daily_seed = day * 9973 + game_id.hash()
	_rng.seed = daily_seed


func save_state() -> void:
	App.set_record(game_id + "_save", float(score), false)


func load_leaderboard() -> void:
	leaderboard.clear()
	var v := int(App.get_record(game_id))
	if v > 0:
		leaderboard.append(v)


func new_achievement(key: String, text: String) -> void:
	if achievements.has(key):
		return
	achievements[key] = text
	_show_overlay("THÀNH TỰU", text, "TIẾP TỤC", "resume")
