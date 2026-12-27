extends CanvasLayer
## One control per finger. Keep menus and the workshop on Godot's usual GUI input.
var fingers := {}
var controls := {}
var active := ""


func _ready() -> void:
	layer = 110
	visible = false
	set_process(DisplayServer.is_touchscreen_available())


func down(code: int) -> bool:
	return Input.is_key_pressed(code) or (not fingers.is_empty() and fingers.values().has(code))


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		fingers.clear()
		_refresh()


func _process(_delta: float) -> void:
	var scene := get_tree().current_scene
	var game := ""
	if scene != null:
		match scene.scene_file_path:
			"res://game/hactrieu.tscn", "res://game/ember.tscn":
				if scene.state == "playing":
					game = scene.scene_file_path.get_file().get_basename()
			"res://game/garage.tscn":
				if scene.mode == "drive" and scene.drive_state == "run":
					game = "garage"
			"res://game/skyforge.tscn":
				if scene.mode == "fly" and scene.flight_state == "fly":
					game = "skyforge"
	if game == active:
		return
	active = game
	visible = game != ""
	fingers.clear()
	controls.clear()
	for child in get_children():
		child.queue_free()
	if not visible:
		return
	_button(KEY_A, "Trái", 28, 200)
	_button(KEY_D, "Phải", 308, 200)
	if game != "ember":
		_button(KEY_W, "Ga" if game == "garage" else "Lên", 168, 300)
		_button(KEY_S, "Lùi" if game == "garage" else "Xuống", 168, 156)
	match game:
		"hactrieu", "ember":
			_button(KEY_SHIFT, "Lướt", -166, 174)
			_button(KEY_ESCAPE, "Dừng", -166, 340)
			if game == "ember":
				_button(KEY_W, "Nhảy", -308, 174)
				_button(KEY_J, "Chém", -450, 174)
		"garage":
			_button(KEY_SPACE, "Phanh", -166, 174)
		"skyforge":
			_button(KEY_SHIFT, "Ga +", -166, 280)
			_button(KEY_CTRL, "Ga −", -166, 136)
	_refresh()


func _button(code: int, caption: String, x: float, bottom: float) -> void:
	var label := UiKit.label(caption, 29, Color.WHITE, "bold")
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	add_child(label)
	label.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT if x < 0 else Control.PRESET_BOTTOM_LEFT)
	label.offset_left = x
	label.offset_right = x + 130
	label.offset_top = -bottom
	label.offset_bottom = 130 - bottom
	var style := StyleBoxFlat.new()
	style.set_corner_radius_all(48)
	style.set_border_width_all(3)
	style.border_color = Color(0.62, 0.88, 1, 0.76)
	label.add_theme_stylebox_override("normal", style)
	controls[code] = label


func _refresh() -> void:
	for code in controls:
		var style: StyleBoxFlat = controls[code].get_theme_stylebox("normal")
		style.bg_color = Color(0.13, 0.55, 0.88, 0.9) if fingers.values().has(code) else Color(0.02, 0.05, 0.14, 0.67)


func _input(event: InputEvent) -> void:
	if not (event is InputEventScreenTouch or event is InputEventScreenDrag):
		return
	if not is_processing():
		set_process(true)
		_process(0.0)
	if not visible:
		return
	var idx: int = event.index
	var consumed := fingers.has(idx)
	fingers.erase(idx)
	if event is InputEventScreenDrag or (event.pressed and not event.canceled):
		for code in controls:
			if controls[code].get_global_rect().has_point(event.position):
				fingers[idx] = code
				consumed = true
				if code == KEY_ESCAPE and event is InputEventScreenTouch:
					get_tree().current_scene._pause()
				break
	if consumed:
		get_viewport().set_input_as_handled()
		_refresh()
