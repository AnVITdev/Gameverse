extends Control
## Màn hình chính: bốn thẻ game, cài đặt âm thanh và hiển thị.

var _bg: HubBg
var _settings: Control
var _t := 0.0


class HubBg extends Control:
	var time := 0.0
	var accent_a := Color(0.42, 0.5, 1.0)
	var accent_b := Color(0.95, 0.36, 0.5)

	func _draw() -> void:
		var w := size.x
		var h := size.y
		var top := Color(0.016, 0.02, 0.05)
		var bot := Color(0.055, 0.04, 0.115)
		var strips := 32
		for i in strips:
			var k := float(i) / float(strips - 1)
			draw_rect(Rect2(0, h * i / strips, w, h / strips + 1.0), top.lerp(bot, k))
		# Quầng sáng lớn
		_glow(Vector2(w * 0.18 + sin(time * 0.25) * 40.0, h * 0.22), 420.0, accent_a, 0.085)
		_glow(Vector2(w * 0.86 + cos(time * 0.2) * 50.0, h * 0.78), 460.0, accent_b, 0.07)
		_glow(Vector2(w * 0.55, h * 1.02), 520.0, Color(0.25, 0.7, 0.95), 0.05)
		# Vệt sáng chéo
		for i in 7:
			var x := w * (0.08 + i * 0.15) + sin(time * 0.12 + i) * 30.0
			draw_line(Vector2(x, -20), Vector2(x + 320, h + 20), Color(1, 1, 1, 0.018), 2.0)
		# Sao lấp lánh
		var rng := RandomNumberGenerator.new()
		rng.seed = 1234
		for i in 110:
			var p := Vector2(rng.randf() * w, rng.randf() * h * 0.85)
			var r := rng.randf_range(0.6, 1.8)
			var tw := 0.25 + 0.35 * (0.5 + 0.5 * sin(time * rng.randf_range(0.4, 1.4) + rng.randf() * 6.28))
			draw_circle(p, r, Color(0.85, 0.9, 1.0, tw))
		# Lưới mờ phía dưới
		for i in 9:
			var y := h * 0.72 + i * i * 2.4
			draw_line(Vector2(0, y), Vector2(w, y), Color(0.5, 0.6, 1.0, 0.03), 1.0)

	func _glow(c: Vector2, radius: float, col: Color, strength: float) -> void:
		var rings := 14
		for i in rings:
			var k := float(i) / float(rings - 1)
			var r := radius * (1.0 - k * 0.78)
			draw_circle(c, r, Color(col.r, col.g, col.b, strength * (0.25 + k * 0.75) / rings * 4.0))


class CardPreview extends Control:
	var tex: Texture2D
	var accent := Color(0.5, 0.6, 1.0)
	var glyph := "GV"

	func _draw() -> void:
		var w := size.x
		var h := size.y
		if tex != null:
			var ts := tex.get_size()
			var sc := maxf(w / ts.x, h / ts.y)
			var src_size := Vector2(w, h) / sc
			var src := Rect2((ts - src_size) * 0.5, src_size)
			draw_texture_rect_region(tex, Rect2(0, 0, w, h), src)
			# Viền tối nhẹ phía trên để nổi badge
			draw_rect(Rect2(0, 0, w, 46), Color(0.02, 0.025, 0.05, 0.45))
		else:
			var steps := 24
			for i in steps:
				var k := float(i) / float(steps - 1)
				var c := Color(accent.r * 0.26, accent.g * 0.22, accent.b * 0.32).lerp(Color(0.04, 0.045, 0.085), k)
				draw_rect(Rect2(0, h * i / steps, w, h / steps + 1.0), c)
			var c0 := Vector2(w * 0.5, h * 0.4)
			for i in 10:
				var r := 120.0 - i * 10.0
				draw_circle(c0, r, Color(accent.r, accent.g, accent.b, 0.035 + i * 0.012))
				draw_arc(c0, r + 6.0, 0, TAU, 64, Color(accent.r, accent.g, accent.b, 0.09), 2.0)
			var f := UiKit.font("display")
			var fs := 92
			var tw := f.get_string_size(glyph, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
			draw_string(f, c0 + Vector2(-tw * 0.5, 32), glyph, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(1, 1, 1, 0.92))
		# Mờ dần xuống màu thẻ
		var fade_h := 150.0
		for i in 16:
			var k2 := float(i) / 15.0
			var a := pow(k2, 1.7) * 0.96
			draw_rect(Rect2(0, h - fade_h + k2 * fade_h, w, fade_h / 15.0 + 1.0), Color(0.068, 0.078, 0.122, a))
		draw_line(Vector2(0, 1), Vector2(w, 1), Color(accent.r, accent.g, accent.b, 0.55), 2.0)


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	Audio.play_music("hub")
	_build()
	if App.demo_mode and App.shot_path != "" and not App.launched_directly:
		App.capture(App.shot_path, 24)


func _process(delta: float) -> void:
	_t += delta
	if _bg != null:
		_bg.time = _t
		_bg.queue_redraw()


func _build() -> void:
	_bg = HubBg.new()
	_bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_bg)

	var margin := MarginContainer.new()
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	margin.add_theme_constant_override("margin_left", 54)
	margin.add_theme_constant_override("margin_right", 54)
	margin.add_theme_constant_override("margin_top", 30)
	margin.add_theme_constant_override("margin_bottom", 22)
	add_child(margin)

	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 20)
	margin.add_child(root)

	# ---------------- Header ----------------
	var header := HBoxContainer.new()
	header.add_theme_constant_override("separation", 18)
	root.add_child(header)

	var logo := PanelContainer.new()
	var lsb := UiKit.style(Color(0.42, 0.5, 1.0), 16, Color(0.7, 0.78, 1.0, 0.6), 1, 0)
	lsb.shadow_color = Color(0.3, 0.4, 1.0, 0.35)
	lsb.shadow_size = 16
	logo.add_theme_stylebox_override("panel", lsb)
	logo.custom_minimum_size = Vector2(62, 62)
	logo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var logo_l := UiKit.label("GV", 26, Color(0.04, 0.05, 0.1), "display")
	logo_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	logo_l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	logo.add_child(logo_l)
	header.add_child(logo)

	var title_box := VBoxContainer.new()
	title_box.add_theme_constant_override("separation", -2)
	title_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title_box)
	var title_row := HBoxContainer.new()
	title_row.add_theme_constant_override("separation", 12)
	title_box.add_child(title_row)
	title_row.add_child(UiKit.label("GAMEVERSE", 34, UiKit.C_TEXT, "black"))
	title_row.add_child(UiKit.label("STUDIO", 34, Color(0.62, 0.72, 1.0), "display"))
	title_box.add_child(UiKit.label("%d GAME GỐC  •  CHƠI NGAY TRÊN MÁY  •  KHÔNG CẦN MẠNG" % App.GAMES.size(), 13, UiKit.C_MUTED, "semi"))

	var fs_btn := UiKit.ghost_button("Toàn màn hình", 15, UiKit.C_TEXT, 44)
	fs_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	fs_btn.pressed.connect(func():
		App.set_fullscreen(not bool(App.settings["fullscreen"]))
		Audio.sfx("click"))
	header.add_child(fs_btn)

	var set_btn := UiKit.ghost_button("Âm thanh", 15, UiKit.C_TEXT, 44)
	set_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	set_btn.pressed.connect(func():
		Audio.sfx("click")
		_open_settings())
	header.add_child(set_btn)

	# ---------------- Cards ----------------
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	root.add_child(scroll)

	var cards := GridContainer.new()
	cards.columns = 4
	cards.add_theme_constant_override("h_separation", 18)
	cards.add_theme_constant_override("v_separation", 18)
	cards.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(cards)

	for g in App.GAMES:
		cards.add_child(_build_card(g))

	# ---------------- Footer ----------------
	var footer := HBoxContainer.new()
	root.add_child(footer)
	var fl := UiKit.label("Đồ họa: KayKit & Kenney (CC0)  •  Engine: Godot 4.3  •  Nhạc và hiệu ứng: tổng hợp thủ tục  •  %d game" % App.GAMES.size(), 13, Color(0.5, 0.55, 0.68), "medium")
	fl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	footer.add_child(fl)
	footer.add_child(UiKit.label("MẸO: Trong game, nhấn ESC để tạm dừng hoặc quay lại", 13, Color(0.5, 0.55, 0.68), "medium"))


func _build_card(g: Dictionary) -> Control:
	var accent: Color = g["accent"]
	var id: String = g["id"]
	var card := PanelContainer.new()
	var sb := UiKit.style(Color(0.068, 0.078, 0.122, 0.96), 24, Color(accent.r, accent.g, accent.b, 0.32), 1, 0, 18)
	sb.shadow_color = Color(0, 0, 0, 0.45)
	card.add_theme_stylebox_override("panel", sb)
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.custom_minimum_size = Vector2(310, 0)
	card.size_flags_stretch_ratio = 1.0
	card.clip_contents = true
	card.mouse_filter = Control.MOUSE_FILTER_STOP
	card.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 0)
	vbox.mouse_filter = Control.MOUSE_FILTER_PASS
	card.add_child(vbox)

	# Ảnh xem trước
	var preview_holder := Control.new()
	preview_holder.custom_minimum_size = Vector2(0, 196)
	preview_holder.size_flags_vertical = Control.SIZE_EXPAND_FILL
	preview_holder.clip_contents = true
	preview_holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vbox.add_child(preview_holder)

	var preview := CardPreview.new()
	preview.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	preview.mouse_filter = Control.MOUSE_FILTER_IGNORE
	preview.accent = accent
	preview.glyph = str(g.get("glyph", "GV"))
	var card_path := "res://assets/ui/card_%s.png" % id
	if ResourceLoader.exists(card_path):
		var t = load(card_path)
		if t is Texture2D:
			preview.tex = t
	preview_holder.add_child(preview)

	# Hàng badge nổi trên ảnh
	var badge_row := HBoxContainer.new()
	badge_row.add_theme_constant_override("separation", 8)
	badge_row.position = Vector2(16, 16)
	badge_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	preview_holder.add_child(badge_row)
	badge_row.add_child(UiKit.chip(str(g["badge"]), accent))
	var genre_chip := UiKit.chip(str(g["genre"]), Color(0.9, 0.93, 1.0), 12)
	badge_row.add_child(genre_chip)

	# Nội dung chữ
	var body := MarginContainer.new()
	body.add_theme_constant_override("margin_left", 22)
	body.add_theme_constant_override("margin_right", 22)
	body.add_theme_constant_override("margin_top", 2)
	body.add_theme_constant_override("margin_bottom", 22)
	body.mouse_filter = Control.MOUSE_FILTER_PASS
	vbox.add_child(body)

	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 10)
	bv.mouse_filter = Control.MOUSE_FILTER_PASS
	body.add_child(bv)

	bv.add_child(UiKit.label(str(g["title"]), 23, UiKit.C_TEXT, "black"))
	var desc := UiKit.label(str(g["desc"]), 15, UiKit.C_MUTED, "medium")
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.custom_minimum_size = Vector2(0, 58)
	desc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	bv.add_child(desc)

	# Kỷ lục
	var rec_panel := PanelContainer.new()
	var rsb := UiKit.style(Color(1, 1, 1, 0.045), 12, Color(1, 1, 1, 0.07), 1, 0)
	rsb.content_margin_left = 14
	rsb.content_margin_right = 14
	rsb.content_margin_top = 9
	rsb.content_margin_bottom = 9
	rec_panel.add_theme_stylebox_override("panel", rsb)
	rec_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bv.add_child(rec_panel)
	var rec_row := HBoxContainer.new()
	rec_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rec_panel.add_child(rec_row)
	var rec_lbl := UiKit.label(str(g["record_label"]).to_upper(), 11, UiKit.C_MUTED, "semi")
	rec_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rec_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	rec_row.add_child(rec_lbl)
	var best := App.get_record(id)
	var rec_val := UiKit.label(App.format_record(id, best), 18, Color(accent.r, accent.g, accent.b, 1.0).lightened(0.35), "bold")
	rec_row.add_child(rec_val)

	var play := UiKit.button("CHƠI NGAY", accent, 18, 50)
	play.pressed.connect(func():
		Audio.sfx("click")
		App.change_scene(str(g["scene"])))
	bv.add_child(play)

	# Hiệu ứng rê chuột
	card.resized.connect(func(): card.pivot_offset = card.size * 0.5)
	card.mouse_entered.connect(func():
		Audio.sfx("hover", -8.0)
		var tw := create_tween()
		tw.tween_property(card, "scale", Vector2(1.025, 1.025), 0.14).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT))
	card.mouse_exited.connect(func():
		var tw := create_tween()
		tw.tween_property(card, "scale", Vector2(1.0, 1.0), 0.16).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT))
	card.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			Audio.sfx("click")
			App.change_scene(str(g["scene"])))
	return card


func _open_settings() -> void:
	if _settings != null:
		return
	var layer := CanvasLayer.new()
	layer.layer = 20
	add_child(layer)
	_settings = Control.new()
	_settings.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(_settings)

	var dim := ColorRect.new()
	dim.color = Color(0.01, 0.012, 0.03, 0.72)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_settings.add_child(dim)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_settings.add_child(center)

	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 24, Color(1, 1, 1, 0.14), 30, 24)
	panel.custom_minimum_size = Vector2(560, 0)
	center.add_child(panel)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 16)
	panel.add_child(v)

	v.add_child(UiKit.label("ÂM THANH & HIỂN THỊ", 24, UiKit.C_TEXT, "black"))
	v.add_child(UiKit.hsep())
	v.add_child(_slider_row("Âm lượng chung", "master"))
	v.add_child(_slider_row("Nhạc nền", "music"))
	v.add_child(_slider_row("Hiệu ứng", "sfx"))

	var fs_row := HBoxContainer.new()
	v.add_child(fs_row)
	var fs_lbl := UiKit.label("Toàn màn hình", 17, UiKit.C_TEXT, "semi")
	fs_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	fs_row.add_child(fs_lbl)
	var fs_chk := CheckButton.new()
	fs_chk.button_pressed = bool(App.settings["fullscreen"])
	fs_chk.focus_mode = Control.FOCUS_NONE
	fs_chk.toggled.connect(func(on: bool):
		App.set_fullscreen(on)
		Audio.sfx("click"))
	fs_row.add_child(fs_chk)

	v.add_child(UiKit.spacer(0, 4))
	var done := UiKit.button("XONG", Color(0.5, 0.6, 1.0), 19, 50)
	done.pressed.connect(_close_settings)
	v.add_child(done)


func _slider_row(title: String, key: String) -> Control:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	var row := HBoxContainer.new()
	v.add_child(row)
	var lbl := UiKit.label(title, 17, UiKit.C_TEXT, "semi")
	lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(lbl)
	var val_lbl := UiKit.label("%d%%" % int(round(float(App.settings[key]) * 100.0)), 15, UiKit.C_MUTED, "bold")
	row.add_child(val_lbl)
	var slider := HSlider.new()
	slider.min_value = 0.0
	slider.max_value = 1.0
	slider.step = 0.01
	slider.value = float(App.settings[key])
	slider.focus_mode = Control.FOCUS_NONE
	slider.custom_minimum_size = Vector2(0, 26)
	slider.add_theme_stylebox_override("slider", UiKit.style(Color(1, 1, 1, 0.1), 999, Color(0, 0, 0, 0), 0, 0))
	slider.add_theme_stylebox_override("grabber_area", UiKit.style(Color(0.5, 0.62, 1.0), 999, Color(0, 0, 0, 0), 0, 0))
	slider.add_theme_stylebox_override("grabber_area_highlight", UiKit.style(Color(0.62, 0.72, 1.0), 999, Color(0, 0, 0, 0), 0, 0))
	slider.value_changed.connect(func(val: float):
		App.settings[key] = val
		val_lbl.text = "%d%%" % int(round(val * 100.0))
		App.apply_audio()
		App.save_all()
		if key != "music" and val > 0.0:
			Audio.sfx("click", -6.0))
	v.add_child(slider)
	return v


func _close_settings() -> void:
	if _settings != null:
		_settings.queue_free()
		_settings = null
		layer_cleanup.call_deferred()


func layer_cleanup() -> void:
	for c in get_children():
		if c is CanvasLayer:
			c.queue_free()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		if _settings != null:
			Audio.sfx("click")
			_close_settings()
			get_viewport().set_input_as_handled()
