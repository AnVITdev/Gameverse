extends Node3D

const TOON_SHADER := preload("res://game/anime_toon.gdshader")
const OUTLINE_SHADER := preload("res://game/anime_outline.gdshader")

const HEROES: Array[Dictionary] = [
	{
		"id": "ren",
		"name": "Hỏa Kiếm (Ren)",
		"role": "Kiếm Sĩ • Sát Thương Gần",
		"hair": Color(0.88, 0.18, 0.20),
		"eye": Color(1.0, 0.72, 0.16),
		"skin": Color(0.98, 0.85, 0.76),
		"outfit": Color(0.14, 0.18, 0.32),
		"accent": Color(0.95, 0.68, 0.18),
		"weapon": "sword",
		"model_path": "res://assets/heroes/ren.glb",
	},
	{
		"id": "sora",
		"name": "Băng Pháp (Sora)",
		"role": "Pháp Sư • Khống Chế Từ Xa",
		"hair": Color(0.92, 0.95, 1.0),
		"eye": Color(0.18, 0.82, 0.98),
		"skin": Color(0.99, 0.88, 0.82),
		"outfit": Color(0.16, 0.38, 0.78),
		"accent": Color(0.68, 0.92, 1.0),
		"weapon": "staff",
		"model_path": "res://assets/heroes/sora.glb",
	},
	{
		"id": "kaito",
		"name": "Phong Cung (Kaito)",
		"role": "Cung Thủ • Tốc Độ Cao",
		"hair": Color(0.18, 0.68, 0.42),
		"eye": Color(0.98, 0.80, 0.18),
		"skin": Color(0.97, 0.84, 0.74),
		"outfit": Color(0.16, 0.36, 0.24),
		"accent": Color(0.94, 0.88, 0.72),
		"weapon": "bow",
		"model_path": "res://assets/heroes/kaito.glb",
	},
	{
		"id": "yuki",
		"name": "Lôi Quyền (Yuki)",
		"role": "Đấu Sĩ • Liên Hoàn Đấm",
		"hair": Color(0.56, 0.24, 0.86),
		"eye": Color(0.96, 0.26, 0.72),
		"skin": Color(0.98, 0.86, 0.79),
		"outfit": Color(0.12, 0.11, 0.18),
		"accent": Color(0.16, 0.92, 0.96),
		"weapon": "gauntlet",
		"model_path": "res://assets/heroes/yuki.glb",
	},
	{
		"id": "aria",
		"name": "Thánh Khiên (Aria)",
		"role": "Hiệp Sĩ • Đỡ Đòn & Hỗ Trợ",
		"hair": Color(0.96, 0.80, 0.28),
		"eye": Color(0.18, 0.76, 0.48),
		"skin": Color(0.99, 0.88, 0.81),
		"outfit": Color(0.90, 0.92, 0.96),
		"accent": Color(0.95, 0.76, 0.22),
		"weapon": "shield",
		"model_path": "res://assets/heroes/aria.glb",
	},
]

var _current_idx: int = 0
var _pivot: Node3D
var _model_root: Node3D
var _auto_rotate: bool = true
var _time: float = 0.0
var _title_label: Label
var _role_label: Label
var _source_label: Label
var _dragging: bool = false
var _last_x: float = 0.0


func _ready() -> void:
	_setup_environment()
	_setup_ui()
	_show_hero(0)


func _setup_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.11, 0.12, 0.18)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.75, 0.78, 0.92)
	env.ambient_light_energy = 0.55
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-38.0, 32.0, 0.0)
	sun.light_energy = 1.6
	sun.shadow_enabled = true
	add_child(sun)

	var cam := Camera3D.new()
	cam.position = Vector3(0.0, 1.45, 3.8)
	cam.look_at(Vector3(0.0, 1.0, 0.0), Vector3.UP)
	add_child(cam)

	var pedestal := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 1.15
	cyl.bottom_radius = 1.25
	cyl.height = 0.12
	pedestal.mesh = cyl
	pedestal.position = Vector3(0.0, -0.06, 0.0)
	pedestal.material_override = _make_toon_mat(Color(0.18, 0.20, 0.28), false)
	add_child(pedestal)

	_pivot = Node3D.new()
	add_child(_pivot)
	_model_root = Node3D.new()
	_pivot.add_child(_model_root)


func _setup_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)

	var panel := PanelContainer.new()
	panel.position = Vector2(24, 24)
	layer.add_child(panel)

	var vbox := VBoxContainer.new()
	panel.add_child(vbox)

	_title_label = Label.new()
	_title_label.add_theme_font_size_override("font_size", 28)
	vbox.add_child(_title_label)

	_role_label = Label.new()
	_role_label.add_theme_font_size_override("font_size", 18)
	vbox.add_child(_role_label)

	_source_label = Label.new()
	_source_label.add_theme_font_size_override("font_size", 14)
	_source_label.modulate = Color(0.80, 0.85, 0.95)
	vbox.add_child(_source_label)

	var bar := HBoxContainer.new()
	bar.anchor_left = 0.5
	bar.anchor_right = 0.5
	bar.anchor_top = 1.0
	bar.anchor_bottom = 1.0
	bar.offset_left = -360
	bar.offset_right = 360
	bar.offset_top = -76
	bar.offset_bottom = -20
	bar.alignment = BoxContainer.ALIGNMENT_CENTER
	bar.add_theme_constant_override("separation", 10)
	layer.add_child(bar)

	for i in range(HEROES.size()):
		var btn := Button.new()
		btn.text = "%d. %s" % [i + 1, HEROES[i]["name"]]
		btn.custom_minimum_size = Vector2(132, 46)
		var idx := i
		btn.pressed.connect(func() -> void: _show_hero(idx))
		bar.add_child(btn)


func _process(delta: float) -> void:
	_time += delta
	if _auto_rotate and not _dragging:
		_pivot.rotation.y += delta * 0.55
	_model_root.position.y = sin(_time * 2.4) * 0.03


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k := (event as InputEventKey).keycode
		if k >= KEY_1 and k <= KEY_5:
			_show_hero(k - KEY_1)
		elif k == KEY_RIGHT or k == KEY_D:
			_show_hero((_current_idx + 1) % HEROES.size())
		elif k == KEY_LEFT or k == KEY_A:
			_show_hero((_current_idx - 1 + HEROES.size()) % HEROES.size())
		elif k == KEY_SPACE:
			_auto_rotate = not _auto_rotate
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_dragging = mb.pressed
			_last_x = mb.position.x
	elif event is InputEventMouseMotion and _dragging:
		var mm := event as InputEventMouseMotion
		_pivot.rotation.y += (mm.position.x - _last_x) * 0.012
		_last_x = mm.position.x


func _show_hero(idx: int) -> void:
	_current_idx = idx
	for child in _model_root.get_children():
		child.queue_free()

	var data: Dictionary = HEROES[idx]
	_title_label.text = data["name"]
	_role_label.text = data["role"]

	var path: String = data["model_path"]
	if ResourceLoader.exists(path):
		var packed := load(path) as PackedScene
		if packed != null:
			var inst := packed.instantiate()
			_model_root.add_child(inst)
			_source_label.text = "Nguồn 3D: %s (model thật)" % path
			return

	_build_procedural_anime_hero(data)
	_source_label.text = "Nguồn 3D: Procedural Toon (thả %s để thay model VRoid)" % path


func _make_toon_mat(color: Color, with_outline: bool = true) -> ShaderMaterial:
	var mat := ShaderMaterial.new()
	mat.shader = TOON_SHADER
	mat.set_shader_parameter("base_color", color)
	mat.set_shader_parameter("shadow_color", color.darkened(0.32))
	if with_outline:
		var outline := ShaderMaterial.new()
		outline.shader = OUTLINE_SHADER
		outline.set_shader_parameter("outline_width", 0.012)
		mat.next_pass = outline
	return mat


func _add_part(mesh: Mesh, pos: Vector3, rot_deg: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.material_override = mat
	_model_root.add_child(mi)
	return mi


func _build_procedural_anime_hero(d: Dictionary) -> void:
	var skin := _make_toon_mat(d["skin"])
	var hair := _make_toon_mat(d["hair"])
	var eye := _make_toon_mat(d["eye"], false)
	var outfit := _make_toon_mat(d["outfit"])
	var accent := _make_toon_mat(d["accent"])

	# Head
	var head := SphereMesh.new()
	head.radius = 0.25
	head.height = 0.50
	_add_part(head, Vector3(0.0, 1.56, 0.0), Vector3.ZERO, skin)

	# Eyes
	var eye_mesh := SphereMesh.new()
	eye_mesh.radius = 0.042
	eye_mesh.height = 0.095
	_add_part(eye_mesh, Vector3(-0.085, 1.55, 0.215), Vector3.ZERO, eye)
	_add_part(eye_mesh, Vector3(0.085, 1.55, 0.215), Vector3.ZERO, eye)

	# Hair crown + spikes
	var crown := SphereMesh.new()
	crown.radius = 0.27
	crown.height = 0.38
	_add_part(crown, Vector3(0.0, 1.66, -0.02), Vector3.ZERO, hair)

	var spike := PrismMesh.new()
	spike.size = Vector3(0.16, 0.24, 0.14)
	_add_part(spike, Vector3(0.0, 1.84, -0.05), Vector3(-18.0, 0.0, 0.0), hair)
	_add_part(spike, Vector3(-0.18, 1.72, 0.02), Vector3(0.0, 0.0, 32.0), hair)
	_add_part(spike, Vector3(0.18, 1.72, 0.02), Vector3(0.0, 0.0, -32.0), hair)

	# Torso & skirt/belt
	var torso := CapsuleMesh.new()
	torso.radius = 0.18
	torso.height = 0.58
	_add_part(torso, Vector3(0.0, 1.06, 0.0), Vector3.ZERO, outfit)

	var belt := CylinderMesh.new()
	belt.top_radius = 0.20
	belt.bottom_radius = 0.24
	belt.height = 0.12
	_add_part(belt, Vector3(0.0, 0.84, 0.0), Vector3.ZERO, accent)

	# Arms
	var arm := CapsuleMesh.new()
	arm.radius = 0.068
	arm.height = 0.48
	_add_part(arm, Vector3(-0.28, 1.08, 0.0), Vector3(0.0, 0.0, 18.0), outfit)
	_add_part(arm, Vector3(0.28, 1.08, 0.0), Vector3(0.0, 0.0, -18.0), outfit)

	# Legs
	var leg := CapsuleMesh.new()
	leg.radius = 0.085
	leg.height = 0.68
	_add_part(leg, Vector3(-0.12, 0.40, 0.0), Vector3.ZERO, outfit)
	_add_part(leg, Vector3(0.12, 0.40, 0.0), Vector3.ZERO, outfit)

	# Signature Weapon / Accessory
	match d["weapon"]:
		"sword":
			var blade := BoxMesh.new()
			blade.size = Vector3(0.05, 0.88, 0.08)
			_add_part(blade, Vector3(0.46, 1.16, 0.12), Vector3(0.0, 0.0, -24.0), accent)
		"staff":
			var pole := CylinderMesh.new()
			pole.top_radius = 0.025
			pole.bottom_radius = 0.025
			pole.height = 1.45
			_add_part(pole, Vector3(0.42, 0.95, 0.10), Vector3.ZERO, accent)
			var orb := SphereMesh.new()
			orb.radius = 0.11
			orb.height = 0.22
			_add_part(orb, Vector3(0.42, 1.72, 0.10), Vector3.ZERO, eye)
		"bow":
			var bow := TorusMesh.new()
			bow.inner_radius = 0.34
			bow.outer_radius = 0.39
			_add_part(bow, Vector3(0.42, 1.08, 0.10), Vector3(0.0, 90.0, 0.0), accent)
		"gauntlet":
			var glove := BoxMesh.new()
			glove.size = Vector3(0.16, 0.18, 0.16)
			_add_part(glove, Vector3(-0.34, 0.86, 0.06), Vector3.ZERO, accent)
			_add_part(glove, Vector3(0.34, 0.86, 0.06), Vector3.ZERO, accent)
		"shield":
			var sh := BoxMesh.new()
			sh.size = Vector3(0.42, 0.56, 0.06)
			_add_part(sh, Vector3(-0.38, 1.02, 0.22), Vector3(0.0, 18.0, 0.0), accent)
