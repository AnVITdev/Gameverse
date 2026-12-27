extends Node3D
## BẦU TRỜI 3D — lắp ráp máy bay 3D theo bộ phận và bay thử xuyên vòng ngọc trên đảo trời.

const SLOT_ORDER := ["body", "wing", "tail", "engine", "cockpit", "livery"]
const SLOT_LABELS := {"body": "Thân", "wing": "Cánh", "tail": "Đuôi", "engine": "Động cơ", "cockpit": "Buồng lái", "livery": "Màu sơn"}

const BODY_INFO := [
	{"name": "Thân Thuôn", "desc": "Dáng cân đối, dễ lái", "speed": 1.0, "handling": 1.0, "lift": 1.0, "style": 0.9},
	{"name": "Thân Béo", "desc": "To khỏe, nâng nhiều, bay chậm", "speed": 0.85, "handling": 0.86, "lift": 1.18, "style": 0.82},
	{"name": "Tiêm Kích", "desc": "Mũi nhọn, dài, rất nhanh", "speed": 1.12, "handling": 0.95, "lift": 0.9, "style": 1.0},
]
const WING_INFO := [
	{"name": "Cánh Thẳng", "desc": "Cân bằng giữa tốc độ và lực nâng", "speed": 1.0, "handling": 1.0, "lift": 1.0, "style": 0.9},
	{"name": "Cánh Xuôi Sau", "desc": "Ít cản gió, bay nhanh hơn", "speed": 1.1, "handling": 0.92, "lift": 0.9, "style": 1.0},
	{"name": "Cánh Rộng", "desc": "Sải cánh lớn, bám không khí tốt", "speed": 0.9, "handling": 1.08, "lift": 1.2, "style": 0.86},
]
const TAIL_INFO := [
	{"name": "Đuôi Chữ T", "desc": "Cánh đuôi ngang trên cao, ổn định", "speed": 1.0, "handling": 1.0, "style": 0.9},
	{"name": "Đuôi Chữ V", "desc": "Hai vây xiên, xoay trở linh hoạt", "speed": 1.0, "handling": 1.06, "style": 1.0},
	{"name": "Đuôi Kép", "desc": "Hai vây đứng, khí động học tốt", "speed": 1.03, "handling": 0.98, "style": 1.05},
]
const ENGINE_INFO := [
	{"name": "Cánh Quạt Đơn", "desc": "Một động cơ mũi, êm ái", "speed": 1.0, "accel": 1.0, "handling": 1.0, "style": 0.0},
	{"name": "Cánh Quạt Đôi", "desc": "Hai động cơ cánh, mạnh mẽ", "speed": 1.08, "accel": 1.12, "handling": 0.96, "style": 0.08},
	{"name": "Phản Lực", "desc": "Động cơ phản lực, cực nhanh", "speed": 1.22, "accel": 1.2, "handling": 0.94, "style": 0.14},
]
const COCKPIT_INFO := [
	{"name": "Kính Bong Bóng", "desc": "Khoang kính tròn cổ điển", "speed": 1.0, "handling": 1.0, "style": 1.0},
	{"name": "Kính Mái Dài", "desc": "Khoang kính dài kiểu tiêm kích", "speed": 1.02, "handling": 1.0, "style": 0.95},
	{"name": "Buồng Mở", "desc": "Kính chắn gió nhỏ, phi công lộ diện", "speed": 0.99, "handling": 0.98, "style": 1.05},
]
const LIVERY := [
	{"name": "Bạc Bầu Trời", "desc": "Bạc kim loại ánh xanh", "color": Color(0.68, 0.73, 0.8), "metallic": 0.9, "roughness": 0.18, "style": 0.0, "stripe": Color(0.15, 0.5, 0.95)},
	{"name": "Xanh Bầu Trời", "desc": "Xanh dương tươi sáng", "color": Color(0.08, 0.42, 0.9), "metallic": 0.65, "roughness": 0.2, "style": 0.02, "stripe": Color(1, 1, 1)},
	{"name": "Đỏ Phi Công", "desc": "Đỏ anh hùng, nổi bật", "color": Color(0.84, 0.09, 0.09), "metallic": 0.65, "roughness": 0.2, "style": 0.03, "stripe": Color(1, 0.95, 0.85)},
	{"name": "Vàng Nắng", "desc": "Vàng tươi như nắng sớm", "color": Color(1.0, 0.7, 0.08), "metallic": 0.6, "roughness": 0.22, "style": 0.03, "stripe": Color(0.12, 0.12, 0.14)},
	{"name": "Xanh Rêu", "desc": "Xanh rêu quân đội", "color": Color(0.2, 0.38, 0.17), "metallic": 0.45, "roughness": 0.32, "style": 0.04, "stripe": Color(0.95, 0.85, 0.4)},
	{"name": "Trắng Mây", "desc": "Trắng tinh khôi", "color": Color(0.93, 0.95, 0.97), "metallic": 0.35, "roughness": 0.2, "style": 0.02, "stripe": Color(0.85, 0.12, 0.12)},
	{"name": "Đen Bão", "desc": "Đen nhám huyền bí", "color": Color(0.05, 0.055, 0.075), "metallic": 0.7, "roughness": 0.28, "style": 0.05, "stripe": Color(0.2, 0.85, 1.0)},
	{"name": "Cam Hoàng Hôn", "desc": "Cam rực rỡ", "color": Color(1.0, 0.4, 0.08), "metallic": 0.62, "roughness": 0.22, "style": 0.03, "stripe": Color(0.1, 0.12, 0.2)},
]

const BODY_GEO := [
	{
		"stations": [[-2.8, 0.12, 0.14, 0.02], [-2.4, 0.28, 0.3, 0.04], [-1.5, 0.42, 0.44, 0.06], [-0.4, 0.5, 0.52, 0.06], [0.6, 0.48, 0.5, 0.04], [1.5, 0.38, 0.4, 0.0], [2.3, 0.24, 0.26, -0.04], [2.8, 0.06, 0.08, -0.08]],
		"wing_z": 0.25, "wing_y": 0.02, "tail_z": -2.3, "tail_y": 0.3, "engine_z": -2.55, "cockpit_z": 0.15, "cockpit_base": 0.54,
		"gear_main": [0.72, -0.92, -0.3], "gear_nose": [0.0, -1.02, 1.35],
	},
	{
		"stations": [[-2.6, 0.16, 0.18, 0.05], [-2.2, 0.38, 0.42, 0.06], [-1.2, 0.56, 0.6, 0.08], [0.0, 0.62, 0.64, 0.06], [1.0, 0.58, 0.6, 0.04], [1.9, 0.46, 0.48, 0.0], [2.45, 0.28, 0.3, -0.04], [2.6, 0.1, 0.1, -0.06]],
		"wing_z": 0.3, "wing_y": 0.16, "tail_z": -2.15, "tail_y": 0.42, "engine_z": -2.4, "cockpit_z": 0.2, "cockpit_base": 0.66,
		"gear_main": [0.86, -0.92, -0.3], "gear_nose": [0.0, -1.02, 1.25],
	},
	{
		"stations": [[-3.1, 0.16, 0.18, 0.04], [-2.7, 0.34, 0.36, 0.05], [-1.6, 0.46, 0.48, 0.06], [-0.3, 0.5, 0.5, 0.05], [0.9, 0.44, 0.44, 0.02], [1.9, 0.32, 0.32, -0.02], [2.7, 0.18, 0.18, -0.06], [3.1, 0.04, 0.04, -0.08]],
		"wing_z": 0.1, "wing_y": 0.0, "tail_z": -2.5, "tail_y": 0.28, "engine_z": -2.8, "cockpit_z": 0.25, "cockpit_base": 0.5,
		"gear_main": [0.72, -0.92, -0.3], "gear_nose": [0.0, -1.02, 1.55],
	},
]

const FOIL := [Vector2(-0.5, 0.0), Vector2(-0.36, 0.07), Vector2(-0.1, 0.105), Vector2(0.18, 0.085), Vector2(0.42, 0.035), Vector2(0.5, 0.0), Vector2(0.32, -0.025), Vector2(-0.05, -0.035), Vector2(-0.34, -0.04)]

const FLIGHT_TIME := 90.0
const RING_COUNT := 8
const COURSE_RX := 56.0
const COURSE_RZ := 38.0

var mode := "build"
var flight_state := "fly"
var design := {"body": 0, "wing": 0, "tail": 0, "engine": 0, "cockpit": 0, "livery": 0}
var current_slot := "body"
var stats := {"speed": 0.0, "handling": 0.0, "lift": 0.0, "style": 0.0}

var _we: WorldEnvironment
var _env: Environment
var _hangar_root: Node3D
var _flight_root: Node3D
var _camera: Camera3D
var _turntable: Node3D
var _plane_holder: Node3D
var _plane_vis: Dictionary = {}
var _fly_vis: Dictionary = {}
var _tt_angle := 2.35
var _dragging := false
var _accent_col := Color(0.52, 0.92, 0.62)

# Runtime bay
var _f_pos := Vector3.ZERO
var _f_rot := Quaternion.IDENTITY
var _f_speed := 38.0
var _f_max_speed := 62.0
var _f_throttle := 0.7
var _f_time := FLIGHT_TIME
var _f_rings := 0
var _f_laps := 0
var _f_next := 0
var _f_best := 0.0
var _f_cam := Vector3.ZERO
var _f_t := 0.0
var _ring_nodes: Array = []
var _ring_mats: Array = []

# UI
var _ui_layer: CanvasLayer
var _build_root: Control
var _flight_ui: Control
var _flight_overlay: Control
var _slot_buttons := {}
var _options_box: VBoxContainer
var _options_title: Label
var _stat_ui := {}
var _lbl_record: Label
var _lbl_time: Label
var _lbl_rings: Label
var _lbl_laps: Label
var _lbl_fly_record: Label
var _lbl_throttle: Label
var _thr_bar: ProgressBar
var _lbl_speed: Label
var _lbl_hint: Label
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	_rng.randomize()
	Audio.play_music("skyforge")
	var saved := App.load_design("skyforge")
	for k in design.keys():
		if saved.has(k):
			design[k] = clampi(int(saved[k]), 0, _option_count(k) - 1)
	_accent_col = App.game_accent("skyforge")
	_env = GCommon.make_env(
		Color(0.1, 0.34, 0.84), Color(0.64, 0.82, 0.98), Color(0.12, 0.28, 0.42), Color(0.55, 0.72, 0.86),
		Color(0.64, 0.72, 0.9), 0.95, 0.8, Color(0, 0, 0), 0.0, 1.0).environment
	_we = WorldEnvironment.new()
	_we.environment = _env
	add_child(_we)
	_camera = Camera3D.new()
	_camera.fov = 42.0
	_camera.near = 0.1
	_camera.far = 600.0
	add_child(_camera)
	_camera.position = Vector3(7.0, 3.3, 8.8)
	_camera.look_at(Vector3(0, 1.5, 0), Vector3.UP)
	_camera.current = true
	_build_hangar()
	_build_interface()
	_rebuild_plane()
	_update_stats_ui()
	if App.demo_mode:
		_tt_angle = 2.35
		_turntable.rotation.y = _tt_angle
		if App.shot_path.contains("fly"):
			_start_flight()
			_demo_fly_capture()
		else:
			_demo_capture()


func _demo_capture() -> void:
	await get_tree().create_timer(2.6).timeout
	await App.capture(App.shot_path, 8)


func _demo_fly_capture() -> void:
	await get_tree().create_timer(2.1).timeout
	await App.capture(App.shot_path, 8)


func _option_count(slot: String) -> int:
	match slot:
		"body": return BODY_INFO.size()
		"wing": return WING_INFO.size()
		"tail": return TAIL_INFO.size()
		"engine": return ENGINE_INFO.size()
		"cockpit": return COCKPIT_INFO.size()
		"livery": return LIVERY.size()
	return 0


# ============================================================================
# Sân bay trên mây
# ============================================================================

func _build_hangar() -> void:
	_hangar_root = Node3D.new()
	add_child(_hangar_root)

	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.96, 0.88)
	sun.light_energy = 1.55
	sun.rotation_degrees = Vector3(-44, -36, 0)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 90.0
	_hangar_root.add_child(sun)
	sun.name = "Sun"

	var key := SpotLight3D.new()
	key.light_color = Color(1.0, 0.97, 0.92)
	key.light_energy = 30.0
	key.spot_range = 30.0
	key.spot_angle = 32.0
	key.shadow_enabled = true
	_hangar_root.add_child(key)
	key.look_at_from_position(Vector3(5.5, 8.5, 7.5), Vector3(0, 1.3, 0), Vector3.UP)

	var rim := SpotLight3D.new()
	rim.light_color = Color(0.55, 0.8, 1.0)
	rim.light_energy = 22.0
	rim.spot_range = 30.0
	rim.spot_angle = 30.0
	_hangar_root.add_child(rim)
	rim.look_at_from_position(Vector3(-6, 7.5, -8), Vector3(0, 1.5, 0), Vector3.UP)

	# Bệ tròn trên mây
	var pad := MeshInstance3D.new()
	var pc := CylinderMesh.new()
	pc.top_radius = 9.0
	pc.bottom_radius = 8.2
	pc.height = 0.5
	pc.radial_segments = 64
	pad.mesh = pc
	pad.material_override = GCommon.mat(Color(0.22, 0.26, 0.34), 0.8, 0.3)
	pad.position = Vector3(0, -0.25, 0)
	_hangar_root.add_child(pad)

	var inner := MeshInstance3D.new()
	var ic := CylinderMesh.new()
	ic.top_radius = 6.4
	ic.bottom_radius = 6.4
	ic.height = 0.06
	ic.radial_segments = 64
	inner.mesh = ic
	inner.material_override = GCommon.mat(Color(0.3, 0.36, 0.47), 0.7, 0.35)
	inner.position = Vector3(0, 0.02, 0)
	_hangar_root.add_child(inner)

	var ring := MeshInstance3D.new()
	var tor := TorusMesh.new()
	tor.inner_radius = 6.5
	tor.outer_radius = 6.68
	tor.rings = 96
	tor.ring_segments = 8
	ring.mesh = tor
	ring.material_override = GCommon.glow_mat(Color(0.35, 0.9, 0.6), 2.0)
	ring.position = Vector3(0, 0.06, 0)
	_hangar_root.add_child(ring)

	var ring_o := MeshInstance3D.new()
	var tor2 := TorusMesh.new()
	tor2.inner_radius = 8.75
	tor2.outer_radius = 8.95
	tor2.rings = 96
	tor2.ring_segments = 8
	ring_o.mesh = tor2
	ring_o.material_override = GCommon.glow_mat(Color(0.35, 0.8, 1.0), 1.8)
	ring_o.position = Vector3(0, 0.03, 0)
	_hangar_root.add_child(ring_o)

	# Tháp đỡ phía dưới
	var tower := MeshInstance3D.new()
	var tc := CylinderMesh.new()
	tc.top_radius = 2.6
	tc.bottom_radius = 5.5
	tc.height = 26.0
	tc.radial_segments = 16
	tower.mesh = tc
	tower.material_override = GCommon.mat(Color(0.16, 0.19, 0.26), 0.6, 0.4)
	tower.position = Vector3(0, -13.5, 0)
	_hangar_root.add_child(tower)

	# Cột đèn sân bay
	for i in 6:
		var a := TAU * float(i) / 6.0 + 0.4
		var pole := MeshInstance3D.new()
		var pm := CylinderMesh.new()
		pm.top_radius = 0.07
		pm.bottom_radius = 0.09
		pm.height = 3.2
		pole.mesh = pm
		pole.material_override = GCommon.mat(Color(0.2, 0.22, 0.28), 0.7, 0.3)
		pole.position = Vector3(cos(a) * 8.5, 1.6, sin(a) * 8.5)
		_hangar_root.add_child(pole)
		var lamp := MeshInstance3D.new()
		var lm := SphereMesh.new()
		lm.radius = 0.16
		lm.height = 0.3
		lamp.mesh = lm
		lamp.material_override = GCommon.glow_mat(Color(1.0, 0.85, 0.5), 2.6)
		lamp.position = Vector3(cos(a) * 8.5, 3.25, sin(a) * 8.5)
		_hangar_root.add_child(lamp)

	# Cụm mây quanh sân
	var cloud_mat := GCommon.mat(Color(1, 1, 1), 0.0, 1.0, Color(0.9, 0.95, 1.0), 0.25)
	for i in 14:
		var a2 := TAU * float(i) / 14.0 + _rng.randf_range(-0.2, 0.2)
		var rr := _rng.randf_range(22.0, 70.0)
		var cl := MeshInstance3D.new()
		var cs := SphereMesh.new()
		cs.radius = 1.0
		cs.height = 2.0
		cs.radial_segments = 20
		cs.rings = 10
		cl.mesh = cs
		cl.material_override = cloud_mat
		cl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var yy := _rng.randf_range(-10.0, -2.0) if i % 2 == 0 else _rng.randf_range(4.0, 16.0)
		cl.position = Vector3(cos(a2) * rr, yy, sin(a2) * rr)
		var sc := _rng.randf_range(7.0, 15.0)
		cl.scale = Vector3(sc * 1.6, sc * 0.42, sc)
		_hangar_root.add_child(cl)

	# Đảo nổi xa xa
	for i in 4:
		var a3 := TAU * float(i) / 4.0 + 0.9
		var rr3 := _rng.randf_range(62.0, 90.0)
		var isl := MeshInstance3D.new()
		var icm := CylinderMesh.new()
		icm.top_radius = _rng.randf_range(2.2, 3.8)
		icm.bottom_radius = icm.top_radius * 0.4
		icm.height = _rng.randf_range(3.0, 5.0)
		icm.radial_segments = 10
		isl.mesh = icm
		isl.material_override = GCommon.mat(Color(0.36, 0.32, 0.3), 0.0, 0.95)
		isl.position = Vector3(cos(a3) * rr3, _rng.randf_range(-17.0, -11.0), sin(a3) * rr3)
		_hangar_root.add_child(isl)
		var top := MeshInstance3D.new()
		var tcm := CylinderMesh.new()
		tcm.top_radius = icm.top_radius * 1.02
		tcm.bottom_radius = icm.top_radius * 1.02
		tcm.height = 0.5
		tcm.radial_segments = 10
		top.mesh = tcm
		top.material_override = GCommon.mat(Color(0.22, 0.48, 0.24), 0.0, 0.95)
		top.position = isl.position + Vector3(0, icm.height * 0.5 + 0.1, 0)
		_hangar_root.add_child(top)

	# Bệ xoay
	_turntable = Node3D.new()
	_hangar_root.add_child(_turntable)
	_plane_holder = Node3D.new()
	_plane_holder.position = Vector3(0, 1.16, 0)
	_turntable.add_child(_plane_holder)


# ============================================================================
# Dựng máy bay
# ============================================================================

func _build_plane_visual(d: Dictionary) -> Dictionary:
	var root := Node3D.new()
	var bi: int = clampi(int(d["body"]), 0, BODY_GEO.size() - 1)
	var geo: Dictionary = BODY_GEO[bi]
	var ld: Dictionary = LIVERY[clampi(int(d["livery"]), 0, LIVERY.size() - 1)]
	var col: Color = ld["color"]
	var paint := GCommon.mat(col, float(ld["metallic"]), float(ld["roughness"]))
	paint.clearcoat_enabled = true
	paint.clearcoat = 0.85
	paint.clearcoat_roughness = 0.08
	paint.cull_mode = BaseMaterial3D.CULL_DISABLED
	var stripe_col: Color = ld["stripe"]
	var stripe := GCommon.mat(stripe_col, 0.3, 0.3)
	stripe.cull_mode = BaseMaterial3D.CULL_DISABLED
	var dark := GCommon.mat(Color(0.06, 0.065, 0.08), 0.6, 0.35)
	dark.cull_mode = BaseMaterial3D.CULL_DISABLED
	var metal := GCommon.mat(Color(0.75, 0.78, 0.84), 1.0, 0.15)
	metal.cull_mode = BaseMaterial3D.CULL_DISABLED
	var rubber := GCommon.mat(Color(0.025, 0.025, 0.03), 0.0, 0.86)
	rubber.cull_mode = BaseMaterial3D.CULL_DISABLED
	var glass := GCommon.mat(Color(0.06, 0.11, 0.17), 0.85, 0.05)
	glass.clearcoat_enabled = true
	glass.clearcoat = 1.0
	glass.cull_mode = BaseMaterial3D.CULL_DISABLED
	var glow_w := GCommon.glow_mat(Color(1.0, 0.95, 0.8), 2.4)
	var glow_r := GCommon.glow_mat(Color(1.0, 0.25, 0.2), 2.6)
	var blade_mat := GCommon.mat(Color(0.12, 0.13, 0.16), 0.5, 0.35)
	blade_mat.cull_mode = BaseMaterial3D.CULL_DISABLED

	# ---------- Thân ----------
	var rings: Array = []
	for st in geo["stations"]:
		var ring := MeshKit.ring_ellipse(float(st[1]), float(st[2]), 16, float(st[3]))
		rings.append(MeshKit.shifted(ring, Vector3(0, 0, float(st[0]))))
	var fuse := MeshInstance3D.new()
	fuse.mesh = MeshKit.loft(rings, true, true)
	fuse.material_override = paint
	root.add_child(fuse)

	# Dải sơn nhận diện quanh thân
	var band_z := float(geo["wing_z"]) + 0.55
	var band_r := _fuse_radius_at(geo, band_z)
	var band_cy := _fuse_cy_at(geo, band_z)
	var band_prof := PackedVector2Array([Vector2(band_r * 1.01, band_z - 0.22), Vector2(band_r * 1.045, band_z), Vector2(band_r * 1.01, band_z + 0.22)])
	var band := MeshInstance3D.new()
	band.mesh = MeshKit.revolve(band_prof, 18, false, false)
	band.material_override = stripe
	band.position = Vector3(0, band_cy, 0)
	band.scale = Vector3(1.0, _fuse_ry_over_rx(geo, band_z), 1.0)
	root.add_child(band)

	# Mũi chóp kim loại + đèn
	var nose := MeshInstance3D.new()
	var nc := CylinderMesh.new()
	nc.top_radius = 0.0
	nc.bottom_radius = 0.07
	nc.height = 0.3
	nc.radial_segments = 12
	nose.mesh = nc
	nose.material_override = metal
	nose.rotation_degrees = Vector3(90, 0, 0)
	nose.position = Vector3(0, float(geo["stations"][geo["stations"].size() - 1][3]), float(geo["stations"][geo["stations"].size() - 1][0]) + 0.05)
	root.add_child(nose)
	# Đèn cánh
	for side in [-1.0, 1.0]:
		var nav := MeshInstance3D.new()
		var nm := SphereMesh.new()
		nm.radius = 0.07
		nm.height = 0.14
		nav.mesh = nm
		nav.material_override = glow_w if side > 0.0 else glow_r
		nav.position = Vector3(0.52 * side, -0.1, float(geo["wing_z"]) + 0.6)
		root.add_child(nav)
		var tl := MeshInstance3D.new()
		tl.mesh = nm
		tl.material_override = glow_r
		tl.position = Vector3(0.22 * side, float(geo["stations"][0][3]) + 0.05, float(geo["stations"][0][0]) - 0.05)
		root.add_child(tl)

	# ---------- Cánh ----------
	_build_wing(root, int(d["wing"]), geo, paint, stripe, metal)

	# ---------- Đuôi ----------
	_build_tail(root, int(d["tail"]), geo, paint, stripe, metal)

	# ---------- Buồng lái ----------
	_build_cockpit(root, int(d["cockpit"]), geo, glass, paint, dark, metal)

	# ---------- Càng đáp ----------
	var gm: Array = geo["gear_main"]
	var gn: Array = geo["gear_nose"]
	var wheel_mesh := CylinderMesh.new()
	wheel_mesh.top_radius = 0.2
	wheel_mesh.bottom_radius = 0.2
	wheel_mesh.height = 0.14
	wheel_mesh.radial_segments = 16
	var hub_mesh := CylinderMesh.new()
	hub_mesh.top_radius = 0.1
	hub_mesh.bottom_radius = 0.1
	hub_mesh.height = 0.16
	hub_mesh.radial_segments = 12
	var strut_mesh := CylinderMesh.new()
	strut_mesh.top_radius = 0.045
	strut_mesh.bottom_radius = 0.045
	strut_mesh.height = 0.5
	strut_mesh.radial_segments = 8
	for g in [[gm[0], gm[1], gm[2], 0.2], [-gm[0], gm[1], gm[2], 0.2], [gn[0], gn[1], gn[2], 0.17]]:
		var wheel := MeshInstance3D.new()
		wheel.mesh = wheel_mesh
		wheel.material_override = rubber
		wheel.rotation_degrees = Vector3(0, 0, 90)
		var sc: float = float(g[3]) / 0.2
		wheel.scale = Vector3(sc, 0.9, sc)
		wheel.position = Vector3(g[0], g[1], g[2])
		root.add_child(wheel)
		var hub := MeshInstance3D.new()
		hub.mesh = hub_mesh
		hub.material_override = metal
		hub.rotation_degrees = Vector3(0, 0, 90)
		hub.scale = Vector3(sc, 0.9, sc)
		hub.position = Vector3(g[0], g[1], g[2])
		root.add_child(hub)
		var strut := MeshInstance3D.new()
		strut.mesh = strut_mesh
		strut.material_override = metal
		strut.position = Vector3(g[0], float(g[1]) + 0.3, float(g[2]))
		root.add_child(strut)

	# ---------- Động cơ ----------
	var eng := _build_engine(root, int(d["engine"]), geo, paint, metal, dark, blade_mat, stripe_col)
	return {"root": root, "props": eng[0], "flames": eng[1], "blur": eng[2]}


func _fuse_radius_at(geo: Dictionary, z: float) -> float:
	var st: Array = geo["stations"]
	if z <= float(st[0][0]):
		return float(st[0][1])
	for i in st.size() - 1:
		if z >= float(st[i][0]) and z <= float(st[i + 1][0]):
			var k := (z - float(st[i][0])) / maxf(float(st[i + 1][0]) - float(st[i][0]), 0.0001)
			return lerpf(float(st[i][1]), float(st[i + 1][1]), k)
	return float(st[st.size() - 1][1])


func _fuse_ry_over_rx(geo: Dictionary, z: float) -> float:
	var st: Array = geo["stations"]
	if z <= float(st[0][0]):
		return float(st[0][2]) / float(st[0][1])
	for i in st.size() - 1:
		if z >= float(st[i][0]) and z <= float(st[i + 1][0]):
			var k := (z - float(st[i][0])) / maxf(float(st[i + 1][0]) - float(st[i][0]), 0.0001)
			var rx := lerpf(float(st[i][1]), float(st[i + 1][1]), k)
			var ry := lerpf(float(st[i][2]), float(st[i + 1][2]), k)
			return ry / rx
	return 1.0


func _fuse_cy_at(geo: Dictionary, z: float) -> float:
	var st: Array = geo["stations"]
	if z <= float(st[0][0]):
		return float(st[0][3])
	for i in st.size() - 1:
		if z >= float(st[i][0]) and z <= float(st[i + 1][0]):
			var k := (z - float(st[i][0])) / maxf(float(st[i + 1][0]) - float(st[i][0]), 0.0001)
			return lerpf(float(st[i][3]), float(st[i + 1][3]), k)
	return float(st[st.size() - 1][3])


func _wing_loft(half_span: float, root_c: float, tip_c: float, sweep: float, dihedral: float, y0: float, z0: float, n_st := 11) -> ArrayMesh:
	var rings: Array = []
	for i in n_st:
		var k := -1.0 + 2.0 * float(i) / float(n_st - 1)
		var ak := absf(k)
		var x := k * half_span
		var chord := lerpf(root_c, tip_c, pow(ak, 0.9))
		var yc := y0 + ak * half_span * dihedral
		var zc := z0 + ak * half_span * sweep
		var ring := PackedVector3Array()
		for f in FOIL:
			ring.append(Vector3(x, yc + f.y * chord, zc + f.x * chord))
		rings.append(ring)
	return MeshKit.loft(rings, true, true)


func _build_wing(root: Node3D, kind: int, geo: Dictionary, paint: Material, stripe: Material, metal: Material) -> void:
	var wz: float = geo["wing_z"]
	var wy: float = geo["wing_y"]
	var half_span := 2.9
	var root_c := 1.25
	var tip_c := 0.75
	var sweep := 0.08
	var dihedral := 0.09
	match kind:
		0:
			half_span = 2.9
			root_c = 1.25
			tip_c = 0.75
			sweep = 0.06
			dihedral = 0.09
		1:
			half_span = 2.8
			root_c = 1.45
			tip_c = 0.55
			sweep = 0.42
			dihedral = 0.07
		_:
			half_span = 3.4
			root_c = 1.5
			tip_c = 1.0
			sweep = 0.05
			dihedral = 0.05
	var wing := MeshInstance3D.new()
	wing.mesh = _wing_loft(half_span, root_c, tip_c, sweep, dihedral, wy, wz)
	wing.material_override = paint
	root.add_child(wing)
	# Mép cánh nhấn màu
	for side in [-1.0, 1.0]:
		var tip := MeshInstance3D.new()
		var tb := BoxMesh.new()
		tb.size = Vector3(0.12, 0.07, tip_c * 0.95)
		tip.mesh = tb
		tip.material_override = stripe
		tip.position = Vector3(side * half_span, wy + half_span * dihedral + 0.02, wz + half_span * sweep)
		tip.rotation_degrees = Vector3(0, rad_to_deg(atan(sweep * 0.0)), 0)
		root.add_child(tip)
		# Đèn cánh nhấp nháy màu
	# Thanh chống cánh (nếu cánh trên cao)
	if kind == 2:
		for side in [-1.0, 1.0]:
			for dz in [-0.35, 0.35]:
				var strut := MeshInstance3D.new()
				var sm := CylinderMesh.new()
				sm.top_radius = 0.035
				sm.bottom_radius = 0.035
				sm.height = 0.9
				strut.mesh = sm
				strut.material_override = metal
				strut.position = Vector3(0.95 * side, wy - 0.38 + 0.22, wz + dz)
				strut.rotation_degrees = Vector3(0, 0, side * 10.0)
				root.add_child(strut)


func _fin_loft(height: float, root_c: float, tip_c: float, sweep: float) -> ArrayMesh:
	var rings: Array = []
	var n_st := 7
	for i in n_st:
		var k := float(i) / float(n_st - 1)
		var chord := lerpf(root_c, tip_c, k)
		var zc := k * sweep
		var ring := PackedVector3Array()
		for f in FOIL:
			ring.append(Vector3(f.y * chord, k * height, zc + f.x * chord))
		rings.append(ring)
	return MeshKit.loft(rings, true, true)


func _build_tail(root: Node3D, kind: int, geo: Dictionary, paint: Material, stripe: Material, metal: Material) -> void:
	var tz: float = geo["tail_z"]
	var ty: float = geo["tail_y"]
	if kind == 0:
		# Đuôi chữ T: một vây đứng lớn + cánh ngang trên đỉnh
		var fin := MeshInstance3D.new()
		fin.mesh = _fin_loft(1.1, 1.15, 0.55, 0.55)
		fin.material_override = paint
		fin.position = Vector3(0, ty, tz)
		root.add_child(fin)
		var tip := MeshInstance3D.new()
		var tb := BoxMesh.new()
		tb.size = Vector3(0.08, 0.07, 0.62)
		tip.mesh = tb
		tip.material_override = stripe
		tip.position = Vector3(0, ty + 1.08, tz + 0.52)
		root.add_child(tip)
		var stab := MeshInstance3D.new()
		stab.mesh = _wing_loft(1.2, 0.75, 0.45, 0.12, 0.04, 0.0, 0.0)
		stab.material_override = paint
		stab.position = Vector3(0, ty + 1.06, tz + 0.42)
		root.add_child(stab)
	elif kind == 1:
		# Đuôi chữ V
		for side in [-1.0, 1.0]:
			var fin2 := MeshInstance3D.new()
			fin2.mesh = _fin_loft(0.95, 1.1, 0.5, 0.5)
			fin2.material_override = paint
			fin2.position = Vector3(0.32 * side, ty, tz)
			fin2.rotation_degrees = Vector3(0, 0, -side * 34.0)
			root.add_child(fin2)
		var stab2 := MeshInstance3D.new()
		stab2.mesh = _wing_loft(0.9, 0.65, 0.4, 0.12, 0.03, 0.0, 0.0)
		stab2.material_override = paint
		stab2.position = Vector3(0, ty + 0.02, tz + 0.05)
		root.add_child(stab2)
	else:
		# Đuôi kép: hai vây đứng + cánh ngang thấp
		for side in [-1.0, 1.0]:
			var fin3 := MeshInstance3D.new()
			fin3.mesh = _fin_loft(0.9, 1.05, 0.5, 0.5)
			fin3.material_override = paint
			fin3.position = Vector3(0.52 * side, ty, tz)
			fin3.rotation_degrees = Vector3(0, 0, -side * 8.0)
			root.add_child(fin3)
			var tip3 := MeshInstance3D.new()
			var tb3 := BoxMesh.new()
			tb3.size = Vector3(0.07, 0.06, 0.56)
			tip3.mesh = tb3
			tip3.material_override = stripe
			tip3.position = Vector3(0.52 * side + side * 0.09, ty + 0.88, tz + 0.48)
			root.add_child(tip3)
		var stab3 := MeshInstance3D.new()
		stab3.mesh = _wing_loft(1.35, 0.75, 0.42, 0.12, 0.03, 0.0, 0.0)
		stab3.material_override = paint
		stab3.position = Vector3(0, ty + 0.04, tz + 0.12)
		root.add_child(stab3)


func _build_cockpit(root: Node3D, kind: int, geo: Dictionary, glass: Material, paint: Material, dark: Material, metal: Material) -> void:
	var cz: float = geo["cockpit_z"]
	var by: float = geo["cockpit_base"]
	if kind == 0:
		# Kính bong bóng
		var prof := [[-0.62, 0.3, 0.05], [-0.42, 0.44, 0.5], [-0.08, 0.5, 0.9], [0.3, 0.46, 1.0], [0.62, 0.36, 0.62], [0.88, 0.24, 0.2], [-0.62, 0.3, 0.05]]
		prof.pop_back()
		var rings: Array = []
		for p in prof:
			var w: float = 0.46 * float(p[1]) * 2.0
			var h: float = 0.52 * float(p[2])
			var ring := MeshKit.ring_ellipse(w * 0.5, h * 0.5, 14, 0.0)
			rings.append(MeshKit.shifted(ring, Vector3(0, by + h * 0.5 - 0.02, cz + float(p[0]))))
		var mi := MeshInstance3D.new()
		mi.mesh = MeshKit.loft(rings, true, true)
		mi.material_override = glass
		root.add_child(mi)
		# Viền kim loại chân kính
		var frame := MeshInstance3D.new()
		var fb := TorusMesh.new()
		fb.inner_radius = 0.36
		fb.outer_radius = 0.41
		fb.rings = 24
		fb.ring_segments = 6
		frame.mesh = fb
		frame.material_override = metal
		frame.scale = Vector3(1.0, 1.0, 2.3)
		frame.position = Vector3(0, by + 0.02, cz + 0.1)
		root.add_child(frame)
	elif kind == 1:
		# Kính mái dài kiểu tiêm kích
		var prof2 := [[-1.05, 0.3, 0.06], [-0.8, 0.44, 0.62], [-0.3, 0.5, 0.95], [0.3, 0.46, 1.0], [0.8, 0.36, 0.62], [1.15, 0.22, 0.12]]
		var rings2: Array = []
		for p in prof2:
			var w2: float = 0.44 * float(p[1]) * 2.0
			var h2: float = 0.42 * float(p[2])
			var ring2 := MeshKit.ring_rounded_rect(w2, h2, h2 * 0.45, 4, 0.0)
			rings2.append(MeshKit.shifted(ring2, Vector3(0, by + h2 * 0.5 - 0.03, cz + float(p[0]))))
		var mi2 := MeshInstance3D.new()
		mi2.mesh = MeshKit.loft(rings2, true, true)
		mi2.material_override = glass
		root.add_child(mi2)
		var spine := MeshInstance3D.new()
		var sb := BoxMesh.new()
		sb.size = Vector3(0.09, 0.06, 1.9)
		spine.mesh = sb
		spine.material_override = paint
		spine.position = Vector3(0, by + 0.41, cz - 0.05)
		root.add_child(spine)
	else:
		# Buồng mở: kính chắn gió nhỏ + phi công mũ bảo hiểm
		var rings3: Array = []
		for p in [[0.0, 0.62, 0.05], [0.4, 0.9, 0.66], [0.75, 0.78, 0.95], [1.0, 0.58, 0.3]]:
			var f: float = p[0]
			var w3: float = 0.42 * float(p[1]) * 2.0
			var h3: float = 0.36 * float(p[2])
			var ring3 := MeshKit.ring_ellipse(w3 * 0.5, h3 * 0.5, 14, 0.0)
			rings3.append(MeshKit.shifted(ring3, Vector3(0, by + h3 * 0.5 - 0.02, cz + 0.3 + f * 0.6)))
		var mi3 := MeshInstance3D.new()
		mi3.mesh = MeshKit.loft(rings3, true, true)
		mi3.material_override = glass
		root.add_child(mi3)
		var seat := MeshInstance3D.new()
		var sk := BoxMesh.new()
		sk.size = Vector3(0.42, 0.34, 0.4)
		seat.mesh = sk
		seat.material_override = dark
		seat.position = Vector3(0, by + 0.12, cz - 0.35)
		root.add_child(seat)
		var head := MeshInstance3D.new()
		var hs := SphereMesh.new()
		hs.radius = 0.17
		hs.height = 0.34
		head.mesh = hs
		head.material_override = GCommon.mat(Color(0.9, 0.88, 0.84), 0.2, 0.35)
		head.position = Vector3(0, by + 0.4, cz - 0.32)
		root.add_child(head)
		var visor := MeshInstance3D.new()
		var vb := BoxMesh.new()
		vb.size = Vector3(0.26, 0.08, 0.1)
		visor.mesh = vb
		visor.material_override = dark
		visor.position = Vector3(0, by + 0.42, cz - 0.16)
		root.add_child(visor)


func _build_engine(root: Node3D, kind: int, geo: Dictionary, paint: Material, metal: Material, dark: Material, blade: Material, stripe_col: Color) -> Array:
	var props: Array = []
	var flames: Array = []
	var blur: Array = []
	var ez: float = geo["engine_z"]
	var ey: float = _fuse_cy_at(geo, ez)
	if kind == 0:
		var st_n: Array = geo["stations"][geo["stations"].size() - 1]
		ez = float(st_n[0]) - 0.78
		ey = _fuse_cy_at(geo, ez)
	elif kind == 1:
		ez = float(geo["wing_z"]) + 0.95
		ey = float(geo["wing_y"]) + 0.02
	var blade_mesh := BoxMesh.new()
	blade_mesh.size = Vector3(0.14, 1.0, 0.035)
	var spin_mesh := CylinderMesh.new()
	spin_mesh.top_radius = 0.02
	spin_mesh.bottom_radius = 0.14
	spin_mesh.height = 0.34
	spin_mesh.radial_segments = 12
	var disc_mat := GCommon.additive_mat(Color(0.85, 0.9, 1.0, 0.1), 0.8)
	var cowl_prof := PackedVector2Array([Vector2(0.2, 0.3), Vector2(0.34, 0.24), Vector2(0.44, 0.14), Vector2(0.46, -0.04), Vector2(0.42, -0.28), Vector2(0.34, -0.42)])
	var cowl_mesh := MeshKit.revolve(cowl_prof, 20, false, false)
	if kind == 0 or kind == 1:
		var spots: Array = []
		if kind == 0:
			spots = [[0.0, ey, ez, 0.92]]
		else:
			spots = [[-1.35, ey, ez, 0.66], [1.35, ey, ez, 0.66]]
		# Cánh quạt quay
		for sp in spots:
			var sc: float = sp[3]
			var cowl := MeshInstance3D.new()
			cowl.mesh = cowl_mesh
			cowl.material_override = paint
			cowl.position = Vector3(sp[0], sp[1], sp[2])
			cowl.scale = Vector3(sc, sc, sc)
			root.add_child(cowl)
			var lip := MeshInstance3D.new()
			var lc := TorusMesh.new()
			lc.inner_radius = 0.41 * sc
			lc.outer_radius = 0.47 * sc
			lc.rings = 20
			lc.ring_segments = 8
			lip.mesh = lc
			lip.material_override = metal
			lip.rotation_degrees = Vector3(90, 0, 0)
			lip.position = Vector3(sp[0], sp[1], float(sp[2]) + 0.15 * sc)
			root.add_child(lip)
			var prop := Node3D.new()
			prop.position = Vector3(sp[0], sp[1], float(sp[2]) + 0.32 * sc)
			root.add_child(prop)
			var spinner := MeshInstance3D.new()
			spinner.mesh = spin_mesh
			spinner.material_override = metal
			spinner.rotation_degrees = Vector3(90, 0, 0)
			spinner.scale = Vector3(sc, sc, sc)
			prop.add_child(spinner)
			for b in 3:
				var bl := MeshInstance3D.new()
				bl.mesh = blade_mesh
				bl.material_override = blade
				bl.position = Vector3(0, 0, 0)
				bl.scale = Vector3(sc, sc * 1.35, sc)
				var holder := Node3D.new()
				holder.rotation.z = TAU * float(b) / 3.0
				holder.add_child(bl)
				bl.position = Vector3(0, 0.55 * sc * 1.35, 0)
				prop.add_child(holder)
			var blur_mi := MeshInstance3D.new()
			var dm := CylinderMesh.new()
			dm.top_radius = 0.72 * sc
			dm.bottom_radius = 0.72 * sc
			dm.height = 0.01
			dm.radial_segments = 24
			blur_mi.mesh = dm
			blur_mi.material_override = disc_mat
			blur_mi.rotation_degrees = Vector3(90, 0, 0)
			blur_mi.position = Vector3(0, 0, -0.02)
			blur_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			prop.add_child(blur_mi)
			props.append(prop)
			blur.append(blur_mi)
	else:
		# Phản lực: ống động cơ + luồng lửa
		var pod_prof := PackedVector2Array([Vector2(0.26, 0.55), Vector2(0.4, 0.42), Vector2(0.46, 0.1), Vector2(0.46, -0.35), Vector2(0.4, -0.6), Vector2(0.34, -0.62)])
		var pod_mesh := MeshKit.revolve(pod_prof, 22, true, false)
		var pod := MeshInstance3D.new()
		pod.mesh = pod_mesh
		pod.material_override = paint
		pod.position = Vector3(0, ey + 0.02, ez + 0.1)
		root.add_child(pod)
		var lip2 := MeshInstance3D.new()
		var l2 := TorusMesh.new()
		l2.inner_radius = 0.36
		l2.outer_radius = 0.44
		l2.rings = 24
		l2.ring_segments = 8
		lip2.mesh = l2
		lip2.material_override = metal
		lip2.rotation_degrees = Vector3(90, 0, 0)
		lip2.position = Vector3(0, ey + 0.02, ez + 0.62)
		root.add_child(lip2)
		var nozzle := MeshInstance3D.new()
		var nz := CylinderMesh.new()
		nz.top_radius = 0.33
		nz.bottom_radius = 0.38
		nz.height = 0.18
		nz.radial_segments = 20
		nozzle.mesh = nz
		nozzle.material_override = dark
		nozzle.rotation_degrees = Vector3(90, 0, 0)
		nozzle.position = Vector3(0, ey + 0.02, ez - 0.56)
		root.add_child(nozzle)
		var flame_mat := GCommon.additive_mat(Color(1.0, 0.55, 0.2, 0.85), 2.2)
		var flame := MeshInstance3D.new()
		var fm := CylinderMesh.new()
		fm.top_radius = 0.0
		fm.bottom_radius = 0.3
		fm.height = 2.2
		fm.radial_segments = 14
		flame.mesh = fm
		flame.material_override = flame_mat
		flame.rotation_degrees = Vector3(-90, 0, 0)
		flame.position = Vector3(0, ey + 0.02, ez - 1.65)
		flame.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(flame)
		var core := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.0
		cm.bottom_radius = 0.15
		cm.height = 1.3
		cm.radial_segments = 12
		core.mesh = cm
		core.material_override = GCommon.additive_mat(Color(1.0, 0.92, 0.7, 0.9), 2.6)
		core.rotation_degrees = Vector3(-90, 0, 0)
		core.position = Vector3(0, ey + 0.02, ez - 1.25)
		core.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(core)
		flames.append(flame)
		flames.append(core)
	# Đèn nhấp nháy màu dải sơn ở đuôi động cơ
	if stripe_col.r + stripe_col.g + stripe_col.b > 0.0:
		pass
	return [props, flames, blur]


func _rebuild_plane() -> void:
	if not _plane_vis.is_empty():
		_plane_vis["root"].queue_free()
	_plane_vis = _build_plane_visual(design)
	_plane_holder.add_child(_plane_vis["root"])
	if _flight_root != null:
		if not _fly_vis.is_empty():
			_fly_vis["root"].queue_free()
		_fly_vis = _build_plane_visual(design)
		_flight_root.add_child(_fly_vis["root"])


# ============================================================================
# Thông số
# ============================================================================

func _compute_stats() -> Dictionary:
	var b: Dictionary = BODY_INFO[int(design["body"])]
	var w: Dictionary = WING_INFO[int(design["wing"])]
	var t: Dictionary = TAIL_INFO[int(design["tail"])]
	var e: Dictionary = ENGINE_INFO[int(design["engine"])]
	var c: Dictionary = COCKPIT_INFO[int(design["cockpit"])]
	var l: Dictionary = LIVERY[int(design["livery"])]
	var spd := clampf(265.0 * float(b["speed"]) * float(w["speed"]) * float(t["speed"]) * float(e["speed"]) * float(c["speed"]), 150.0, 480.0)
	var hand := clampf(70.0 * float(b["handling"]) * float(w["handling"]) * float(t["handling"]) * float(e["handling"]) * float(c["handling"]), 35.0, 100.0)
	var lift := clampf(60.0 * float(b["lift"]) * float(w["lift"]) * (1.0 + (float(c["handling"]) - 1.0) * 0.5), 30.0, 100.0)
	var style := clampf(48.0 + (float(l["style"]) + float(e["style"])) * 130.0 + (float(w["style"]) - 0.9) * 120.0 + (float(t["style"]) - 0.9) * 100.0 + (float(c["style"]) - 1.0) * 60.0, 0.0, 100.0)
	return {"speed": spd, "handling": hand, "lift": lift, "style": style}


func _update_stats_ui() -> void:
	stats = _compute_stats()
	_stat_ui["speed"]["val"].text = "%d km/h" % int(round(float(stats["speed"])))
	_stat_ui["speed"]["bar"].value = clampf((float(stats["speed"]) - 140.0) / 340.0, 0.0, 1.0) * 100.0
	_stat_ui["handling"]["val"].text = "%d / 100" % int(round(float(stats["handling"])))
	_stat_ui["handling"]["bar"].value = float(stats["handling"])
	_stat_ui["lift"]["val"].text = "%d / 100" % int(round(float(stats["lift"])))
	_stat_ui["lift"]["bar"].value = float(stats["lift"])
	_stat_ui["style"]["val"].text = "%d / 100" % int(round(float(stats["style"])))
	_stat_ui["style"]["bar"].value = float(stats["style"])


# ============================================================================
# Giao diện lắp ráp
# ============================================================================

func _choice_button(title: String, desc: String, selected: bool, accent: Color, cb: Callable) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(0, 60 if desc != "" else 42)
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.add_theme_stylebox_override("normal", UiKit.style(Color(1, 1, 1, 0.07 if selected else 0.035), 12, accent if selected else Color(1, 1, 1, 0.09), 2 if selected else 1, 0))
	b.add_theme_stylebox_override("hover", UiKit.style(Color(1, 1, 1, 0.13), 12, Color(accent.r, accent.g, accent.b, 0.75), 1, 0))
	b.add_theme_stylebox_override("pressed", UiKit.style(Color(1, 1, 1, 0.05), 12, accent, 1, 0))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.pressed.connect(cb)
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	m.add_theme_constant_override("margin_left", 14)
	m.add_theme_constant_override("margin_right", 12)
	m.add_theme_constant_override("margin_top", 7)
	m.add_theme_constant_override("margin_bottom", 7)
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	m.add_child(v)
	var t := UiKit.label(title, 15 if desc != "" else 14, Color.WHITE if selected else UiKit.C_TEXT, "bold")
	t.clip_text = true
	v.add_child(t)
	if desc != "":
		var d := UiKit.label(desc, 12, UiKit.C_MUTED, "medium")
		d.clip_text = true
		v.add_child(d)
	return b


func _stat_row(title: String, key: String, color: Color) -> Control:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 5)
	var row := HBoxContainer.new()
	v.add_child(row)
	var l := UiKit.label(title, 14, UiKit.C_MUTED, "semi")
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(l)
	var val := UiKit.label("--", 16, UiKit.C_TEXT, "bold")
	row.add_child(val)
	var bar := UiKit.progress(0, 100, color, 10)
	v.add_child(bar)
	_stat_ui[key] = {"val": val, "bar": bar}
	return v


func _build_interface() -> void:
	_ui_layer = CanvasLayer.new()
	_ui_layer.layer = 5
	add_child(_ui_layer)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_layer.add_child(root)

	_build_root = Control.new()
	_build_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(_build_root)

	# Tiêu đề
	var head := HBoxContainer.new()
	head.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	head.offset_left = 30
	head.offset_right = -30
	head.offset_top = 22
	head.add_theme_constant_override("separation", 14)
	head.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build_root.add_child(head)
	var title_panel := PanelContainer.new()
	title_panel.add_theme_stylebox_override("panel", UiKit.style(Color(0.035, 0.065, 0.12, 0.62), 16, Color(1, 1, 1, 0.1), 1, 12))
	title_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(title_panel)
	var title_box := VBoxContainer.new()
	title_box.add_theme_constant_override("separation", -2)
	title_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	title_panel.add_child(title_box)
	var trow := HBoxContainer.new()
	trow.add_theme_constant_override("separation", 10)
	trow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	title_box.add_child(trow)
	trow.add_child(UiKit.label("BẦU TRỜI 3D", 30, UiKit.C_TEXT, "black"))
	var chip3d := UiKit.chip("3D", _accent_col, 13)
	chip3d.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	trow.add_child(chip3d)
	title_box.add_child(UiKit.label("Lắp ráp máy bay từng bộ phận  •  Sơn màu  •  Bay xuyên vòng ngọc", 13, Color(0.82, 0.9, 0.98), "semi"))

	var rec_panel := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.12), 12)
	rec_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(rec_panel)
	var recv := VBoxContainer.new()
	recv.add_theme_constant_override("separation", -2)
	recv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rec_panel.add_child(recv)
	var rcap := UiKit.label("NHIỀU VÒNG NGỌC NHẤT", 11, UiKit.C_MUTED, "bold")
	rcap.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	recv.add_child(rcap)
	_lbl_record = UiKit.label(_record_text(), 24, Color(_accent_col.r, _accent_col.g, _accent_col.b).lightened(0.35), "display")
	_lbl_record.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	recv.add_child(_lbl_record)

	var menu_btn := UiKit.ghost_button("VỀ MENU", 15, UiKit.C_TEXT, 44)
	menu_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	menu_btn.pressed.connect(func():
		Audio.sfx("click")
		App.goto_menu())
	head.add_child(menu_btn)

	# Bảng trái
	var left := UiKit.panel(Color(0.055, 0.075, 0.115, 0.92), 20, Color(1, 1, 1, 0.12), 18, 16)
	left.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	left.offset_left = 30
	left.offset_top = 112
	left.offset_bottom = -104
	left.custom_minimum_size = Vector2(360, 0)
	_build_root.add_child(left)
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 10)
	left.add_child(lv)
	lv.add_child(UiKit.label("BỘ PHẬN MÁY BAY", 13, UiKit.C_MUTED, "bold"))
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	lv.add_child(grid)
	for slot in SLOT_ORDER:
		var b := _choice_button(SLOT_LABELS[slot], "", slot == current_slot, _accent_col, _select_slot.bind(slot))
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(100, 40)
		grid.add_child(b)
		_slot_buttons[slot] = b
	lv.add_child(UiKit.hsep())
	_options_title = UiKit.label("CHỌN THÂN", 13, _accent_col.lightened(0.3), "bold")
	lv.add_child(_options_title)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	lv.add_child(scroll)
	_options_box = VBoxContainer.new()
	_options_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_options_box.add_theme_constant_override("separation", 8)
	scroll.add_child(_options_box)

	# Bảng phải
	var right := UiKit.panel(Color(0.055, 0.075, 0.115, 0.92), 20, Color(1, 1, 1, 0.12), 18, 16)
	right.set_anchors_and_offsets_preset(Control.PRESET_RIGHT_WIDE)
	right.offset_right = -30
	right.offset_left = -330
	right.offset_top = 112
	right.offset_bottom = -104
	_build_root.add_child(right)
	var rv := VBoxContainer.new()
	rv.add_theme_constant_override("separation", 12)
	right.add_child(rv)
	rv.add_child(UiKit.label("THÔNG SỐ BAY", 13, UiKit.C_MUTED, "bold"))
	rv.add_child(_stat_row("Tốc độ tối đa", "speed", Color(0.35, 0.8, 1.0)))
	rv.add_child(_stat_row("Độ linh hoạt", "handling", Color(1.0, 0.72, 0.3)))
	rv.add_child(_stat_row("Lực nâng", "lift", Color(0.5, 0.95, 0.6)))
	rv.add_child(_stat_row("Phong cách", "style", Color(0.88, 0.6, 1.0)))
	rv.add_child(UiKit.hsep())
	var tip := UiKit.label("Kéo chuột để xoay máy bay. Mọi thay đổi được lưu tự động.", 12, UiKit.C_MUTED, "medium")
	tip.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rv.add_child(tip)

	var fly_btn := UiKit.button("CẤT CÁNH BAY THỬ", _accent_col, 21, 58)
	fly_btn.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	fly_btn.offset_left = -200
	fly_btn.offset_right = 200
	fly_btn.offset_top = -86
	fly_btn.offset_bottom = -28
	fly_btn.pressed.connect(_start_flight)
	_build_root.add_child(fly_btn)

	# ---------------- HUD bay ----------------
	_flight_ui = Control.new()
	_flight_ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_flight_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_flight_ui.visible = false
	root.add_child(_flight_ui)

	var back_btn := UiKit.ghost_button("VỀ XƯỞNG (ESC)", 15, UiKit.C_TEXT, 44)
	back_btn.position = Vector2(26, 22)
	back_btn.pressed.connect(_exit_flight)
	_flight_ui.add_child(back_btn)

	var timer_panel := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.14), 12)
	timer_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	timer_panel.offset_left = -160
	timer_panel.offset_right = 160
	timer_panel.offset_top = 20
	timer_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_flight_ui.add_child(timer_panel)
	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", -2)
	tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	timer_panel.add_child(tv)
	_lbl_time = UiKit.label("1:30", 44, UiKit.C_TEXT, "display")
	_lbl_time.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tv.add_child(_lbl_time)
	var tcap := UiKit.label("THỜI GIAN CÒN LẠI", 11, UiKit.C_MUTED, "bold")
	tcap.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tv.add_child(tcap)

	_lbl_hint = UiKit.label("Bay xuyên qua vòng ngọc phát sáng!", 22, Color(1.0, 0.88, 0.5), "bold")
	_lbl_hint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_lbl_hint.offset_left = -500
	_lbl_hint.offset_right = 500
	_lbl_hint.offset_top = 128
	_lbl_hint.offset_bottom = 164
	_lbl_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_hint.add_theme_constant_override("outline_size", 8)
	_lbl_hint.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.55))
	_flight_ui.add_child(_lbl_hint)

	var score_panel := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.14), 12)
	score_panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	score_panel.offset_left = -250
	score_panel.offset_right = -26
	score_panel.offset_top = 22
	score_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_flight_ui.add_child(score_panel)
	var sv := VBoxContainer.new()
	sv.add_theme_constant_override("separation", -2)
	sv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	score_panel.add_child(sv)
	var scap := UiKit.label("VÒNG NGỌC", 11, UiKit.C_MUTED, "bold")
	scap.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	sv.add_child(scap)
	_lbl_rings = UiKit.label("0", 34, Color(1.0, 0.86, 0.45), "display")
	_lbl_rings.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	sv.add_child(_lbl_rings)
	_lbl_laps = UiKit.label("Vòng 1  •  0 / 8", 12, UiKit.C_MUTED, "semi")
	_lbl_laps.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	sv.add_child(_lbl_laps)
	_lbl_fly_record = UiKit.label("Kỷ lục: " + _record_text(), 12, UiKit.C_MUTED, "semi")
	_lbl_fly_record.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	sv.add_child(_lbl_fly_record)

	var thr_panel := UiKit.panel(UiKit.C_PANEL, 20, Color(1, 1, 1, 0.14), 16)
	thr_panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	thr_panel.offset_left = 26
	thr_panel.offset_right = 270
	thr_panel.offset_top = -140
	thr_panel.offset_bottom = -26
	thr_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_flight_ui.add_child(thr_panel)
	var tv2 := VBoxContainer.new()
	tv2.add_theme_constant_override("separation", 4)
	tv2.mouse_filter = Control.MOUSE_FILTER_IGNORE
	thr_panel.add_child(tv2)
	var tr := HBoxContainer.new()
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tv2.add_child(tr)
	var tl := UiKit.label("TỐC ĐỘ", 11, UiKit.C_MUTED, "bold")
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tl.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	tr.add_child(tl)
	_lbl_speed = UiKit.label("0 km/h", 24, UiKit.C_TEXT, "display")
	tr.add_child(_lbl_speed)
	_thr_bar = UiKit.progress(70, 100, _accent_col, 10)
	tv2.add_child(_thr_bar)
	_lbl_throttle = UiKit.label("Ga 70%", 12, UiKit.C_MUTED, "semi")
	tv2.add_child(_lbl_throttle)

	var fhint := UiKit.label("W/S chúc lên & cúi xuống   •   A/D nghiêng cánh   •   Shift ga lớn   •   Ctrl giảm ga", 13, Color(0.92, 0.97, 1.0, 0.75), "semi")
	fhint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	fhint.offset_left = -470
	fhint.offset_right = 470
	fhint.offset_top = -38
	fhint.offset_bottom = -14
	fhint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_flight_ui.add_child(fhint)

	_flight_overlay = Control.new()
	_flight_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_flight_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_flight_overlay.visible = false
	_flight_ui.add_child(_flight_overlay)

	_refresh_options()


func _record_text() -> String:
	var b := App.get_record("skyforge")
	if b <= 0.0:
		return "-- vòng"
	return "%d vòng" % int(b)


func _select_slot(slot: String) -> void:
	if mode != "build":
		return
	current_slot = slot
	Audio.sfx("click", -6.0)
	for k in _slot_buttons.keys():
		var b: Button = _slot_buttons[k]
		var sel: bool = k == slot
		b.add_theme_stylebox_override("normal", UiKit.style(Color(1, 1, 1, 0.07 if sel else 0.035), 12, _accent_col if sel else Color(1, 1, 1, 0.09), 2 if sel else 1, 0))
	_refresh_options()


func _refresh_options() -> void:
	UiKit.clear_children(_options_box)
	_options_title.text = "CHỌN " + str(SLOT_LABELS[current_slot]).to_upper()
	var list: Array = []
	match current_slot:
		"body": list = BODY_INFO
		"wing": list = WING_INFO
		"tail": list = TAIL_INFO
		"engine": list = ENGINE_INFO
		"cockpit": list = COCKPIT_INFO
		"livery": list = LIVERY
	for i in list.size():
		var item: Dictionary = list[i]
		var cb := _on_option_picked.bind(i)
		var selected: bool = int(design[current_slot]) == i
		var btn: Button
		if current_slot == "livery":
			btn = _paint_button(item, selected, cb)
		else:
			btn = _choice_button(str(item["name"]), str(item["desc"]), selected, _accent_col, cb)
		_options_box.add_child(btn)


func _paint_button(item: Dictionary, selected: bool, cb: Callable) -> Button:
	var b := _choice_button(str(item["name"]), str(item["desc"]), selected, _accent_col, cb)
	var m: MarginContainer = b.get_child(0)
	m.add_theme_constant_override("margin_left", 50)
	var sw := PanelContainer.new()
	var col: Color = item["color"]
	sw.add_theme_stylebox_override("panel", UiKit.style(col, 9, Color(1, 1, 1, 0.55), 1, 0))
	sw.position = Vector2(12, 12)
	sw.custom_minimum_size = Vector2(30, 30)
	sw.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(sw)
	return b


func _on_option_picked(idx: int) -> void:
	if mode != "build":
		return
	design[current_slot] = idx
	App.save_design("skyforge", design)
	Audio.sfx("place", -3.0)
	_rebuild_plane()
	_update_stats_ui()
	_refresh_options()


# ============================================================================
# Đảo trời & đường bay
# ============================================================================

func _ring_pos(i: int) -> Vector3:
	var t := TAU * float(i) / float(RING_COUNT)
	var alt := 22.0 + 9.0 * sin(t * 2.0 + 0.6)
	return Vector3(COURSE_RX * sin(t), alt, COURSE_RZ * cos(t))


func _ring_tangent(i: int) -> Vector3:
	var t := TAU * float(i) / float(RING_COUNT)
	var d := Vector3(COURSE_RX * cos(t), 0.0, -COURSE_RZ * sin(t))
	return d.normalized()


func _build_flight_world() -> void:
	if _flight_root != null:
		return
	_flight_root = Node3D.new()
	add_child(_flight_root)
	_flight_root.visible = false

	# Biển
	var sea := MeshInstance3D.new()
	var sp := PlaneMesh.new()
	sp.size = Vector2(700, 700)
	sea.mesh = sp
	sea.material_override = GCommon.mat(Color(0.05, 0.3, 0.56), 0.0, 0.42)
	sea.position = Vector3(0, -20.0, 0)
	_flight_root.add_child(sea)

	# Đảo trời
	var rock := MeshInstance3D.new()
	var rc := CylinderMesh.new()
	rc.top_radius = 48.0
	rc.bottom_radius = 12.0
	rc.height = 16.0
	rc.radial_segments = 22
	rc.rings = 3
	rock.mesh = rc
	rock.material_override = GCommon.mat(Color(0.34, 0.29, 0.26), 0.0, 0.95)
	rock.position = Vector3(0, -23.0, 0)
	_flight_root.add_child(rock)
	var top := MeshInstance3D.new()
	var tc := CylinderMesh.new()
	tc.top_radius = 47.0
	tc.bottom_radius = 48.2
	tc.height = 1.4
	tc.radial_segments = 22
	top.mesh = tc
	var gm := StandardMaterial3D.new()
	var tex_path := "res://assets/textures/grass.png"
	if ResourceLoader.exists(tex_path):
		gm.albedo_texture = load(tex_path)
		gm.uv1_scale = Vector3(14, 14, 1)
	gm.albedo_color = Color(0.95, 1.0, 0.9)
	gm.roughness = 0.95
	top.material_override = gm
	top.position = Vector3(0, -14.6, 0)
	_flight_root.add_child(top)

	# Núi giữa đảo
	var mount := MeshInstance3D.new()
	var mc := CylinderMesh.new()
	mc.top_radius = 2.2
	mc.bottom_radius = 17.0
	mc.height = 20.0
	mc.radial_segments = 12
	mount.mesh = mc
	mount.material_override = GCommon.mat(Color(0.4, 0.37, 0.36), 0.0, 0.95)
	mount.position = Vector3(0, -4.0, 0)
	_flight_root.add_child(mount)
	var snow := MeshInstance3D.new()
	var scn := CylinderMesh.new()
	scn.top_radius = 1.8
	scn.bottom_radius = 5.2
	scn.height = 4.2
	scn.radial_segments = 12
	snow.mesh = scn
	snow.material_override = GCommon.mat(Color(0.95, 0.97, 1.0), 0.0, 0.7)
	snow.position = Vector3(0, 5.6, 0)
	_flight_root.add_child(snow)

	# Rừng thông trên đảo
	var tree_mat := GCommon.mat(Color(0.13, 0.38, 0.2), 0.0, 0.9)
	var trunk_mat := GCommon.mat(Color(0.3, 0.2, 0.12), 0.0, 0.9)
	var cone_mesh := CylinderMesh.new()
	cone_mesh.top_radius = 0.0
	cone_mesh.bottom_radius = 1.6
	cone_mesh.height = 4.6
	cone_mesh.radial_segments = 8
	var cone2_mesh := CylinderMesh.new()
	cone2_mesh.top_radius = 0.0
	cone2_mesh.bottom_radius = 1.15
	cone2_mesh.height = 3.2
	cone2_mesh.radial_segments = 8
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.2
	trunk_mesh.bottom_radius = 0.28
	trunk_mesh.height = 1.4
	trunk_mesh.radial_segments = 6
	for i in 70:
		var a := _rng.randf() * TAU
		var rr := _rng.randf_range(8.0, 43.0)
		var base := Vector3(cos(a) * rr, -13.9, sin(a) * rr)
		if Vector2(base.x, base.z).length() < 19.0:
			base.y += (19.0 - Vector2(base.x, base.z).length()) * 0.9
		var scale := _rng.randf_range(0.9, 1.8)
		var t1 := MeshInstance3D.new()
		t1.mesh = cone_mesh
		t1.material_override = tree_mat
		t1.position = base + Vector3(0, 3.4 * scale, 0)
		t1.scale = Vector3.ONE * scale
		t1.rotation.y = _rng.randf() * TAU
		_flight_root.add_child(t1)
		var t2 := MeshInstance3D.new()
		t2.mesh = cone2_mesh
		t2.material_override = tree_mat
		t2.position = base + Vector3(0, 5.3 * scale, 0)
		t2.scale = Vector3.ONE * scale
		t2.rotation.y = _rng.randf() * TAU
		_flight_root.add_child(t2)
		var tr1 := MeshInstance3D.new()
		tr1.mesh = trunk_mesh
		tr1.material_override = trunk_mat
		tr1.position = base + Vector3(0, 0.7 * scale, 0)
		tr1.scale = Vector3.ONE * scale
		_flight_root.add_child(tr1)

	# Vài đảo nổi nhỏ quanh đảo chính
	for i in 5:
		var a2 := TAU * float(i) / 5.0 + 0.5
		var rr2 := _rng.randf_range(125.0, 165.0)
		var ihi := _rng.randf_range(-6.0, 10.0)
		var isl := MeshInstance3D.new()
		var icm := CylinderMesh.new()
		icm.top_radius = _rng.randf_range(3.2, 5.2)
		icm.bottom_radius = icm.top_radius * 0.42
		icm.height = _rng.randf_range(4.0, 6.5)
		icm.radial_segments = 9
		isl.mesh = icm
		isl.material_override = GCommon.mat(Color(0.34, 0.3, 0.28), 0.0, 0.95)
		isl.position = Vector3(cos(a2) * rr2, ihi, sin(a2) * rr2)
		_flight_root.add_child(isl)
		var itop := MeshInstance3D.new()
		var itc := CylinderMesh.new()
		itc.top_radius = icm.top_radius * 1.03
		itc.bottom_radius = icm.top_radius * 1.03
		itc.height = 0.7
		itc.radial_segments = 9
		itop.mesh = itc
		itop.material_override = tree_mat
		itop.position = isl.position + Vector3(0, icm.height * 0.5 + 0.2, 0)
		_flight_root.add_child(itop)

	# Mây
	var cloud_mat := GCommon.mat(Color(0.98, 0.99, 1.0), 0.0, 1.0, Color(0.9, 0.95, 1.0), 0.12)
	for i in 10:
		var a3 := _rng.randf() * TAU
		var rr3 := _rng.randf_range(90.0, 220.0)
		var cl := MeshInstance3D.new()
		var cs := SphereMesh.new()
		cs.radius = 1.0
		cs.height = 2.0
		cs.radial_segments = 16
		cs.rings = 8
		cl.mesh = cs
		cl.material_override = cloud_mat
		cl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		cl.position = Vector3(cos(a3) * rr3, _rng.randf_range(46.0, 66.0), sin(a3) * rr3)
		var sc2 := _rng.randf_range(5.0, 9.0)
		cl.scale = Vector3(sc2 * 1.8, sc2 * 0.4, sc2)
		_flight_root.add_child(cl)
	# Biển mây thấp
	for i in 14:
		var a4 := _rng.randf() * TAU
		var rr4 := _rng.randf_range(95.0, 210.0)
		var cl2 := MeshInstance3D.new()
		var cs2 := SphereMesh.new()
		cs2.radius = 1.0
		cs2.height = 2.0
		cs2.radial_segments = 14
		cs2.rings = 7
		cl2.mesh = cs2
		cl2.material_override = cloud_mat
		cl2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		cl2.position = Vector3(cos(a4) * rr4, _rng.randf_range(-15.0, -9.0), sin(a4) * rr4)
		var sc3 := _rng.randf_range(10.0, 19.0)
		cl2.scale = Vector3(sc3 * 1.7, sc3 * 0.32, sc3)
		_flight_root.add_child(cl2)

	# Vòng ngọc
	for i in RING_COUNT:
		var p := _ring_pos(i)
		var tg := _ring_tangent(i)
		var holder := Node3D.new()
		_flight_root.add_child(holder)
		holder.position = p
		holder.look_at(p + tg, Vector3.UP)
		var ring := MeshInstance3D.new()
		var tor := TorusMesh.new()
		tor.inner_radius = 5.0
		tor.outer_radius = 5.55
		tor.rings = 48
		tor.ring_segments = 10
		ring.mesh = tor
		var mat := GCommon.additive_mat(Color(1.0, 0.58, 0.1, 0.9), 0.95)
		ring.material_override = mat
		ring.rotation_degrees = Vector3(90, 0, 0)
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(ring)
		# Vòng phụ trang trí
		var ring2 := MeshInstance3D.new()
		var tor2 := TorusMesh.new()
		tor2.inner_radius = 6.05
		tor2.outer_radius = 6.15
		tor2.rings = 48
		tor2.ring_segments = 6
		ring2.mesh = tor2
		ring2.material_override = GCommon.additive_mat(Color(0.6, 0.9, 1.0, 0.35), 1.0)
		ring2.rotation_degrees = Vector3(90, 0, 0)
		ring2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(ring2)
		_ring_nodes.append(holder)
		_ring_mats.append([mat, ring2.material_override])


func _start_flight() -> void:
	if mode != "build":
		return
	Audio.sfx("click")
	_build_flight_world()
	if _fly_vis.is_empty():
		_fly_vis = _build_plane_visual(design)
		_flight_root.add_child(_fly_vis["root"])
	mode = "fly"
	show_hangar(false)
	_flight_root.visible = true
	_build_root.visible = false
	_flight_ui.visible = true
	_flight_overlay.visible = false
	UiKit.clear_children(_flight_overlay)
	_reset_flight()


func show_hangar(on: bool) -> void:
	_hangar_root.visible = on


func _reset_flight() -> void:
	stats = _compute_stats()
	flight_state = "fly"
	_flight_overlay.visible = false
	UiKit.clear_children(_flight_overlay)
	_f_max_speed = 34.0 + float(stats["speed"]) / 11.0
	_f_speed = _f_max_speed * 0.7
	_f_throttle = 0.7
	_f_time = FLIGHT_TIME
	_f_rings = 0
	_f_laps = 0
	_f_next = 0
	_f_t = 0.0
	# Xuất phát phía sau vòng 0, bay hướng về vòng 0
	var p0 := _ring_pos(0)
	var tg0 := _ring_tangent(0)
	_f_pos = p0 - tg0 * 46.0 + Vector3(0, 2.5, 0)
	var look := Basis.looking_at(tg0, Vector3.UP)
	# Basis.looking_at cho trục -Z nhìn theo hướng; ta cần trục +Z của máy bay theo hướng bay
	_f_rot = (look * Basis(Vector3.UP, PI)).get_rotation_quaternion()
	_f_cam = _f_pos - tg0 * 9.0 + Vector3(0, 3.1, 0)
	for i in _ring_nodes.size():
		(_ring_nodes[i] as Node3D).visible = true
	_sync_fly_plane(0.0)


func _exit_flight() -> void:
	if mode != "fly":
		return
	Audio.sfx("click")
	mode = "build"
	_flight_root.visible = false
	show_hangar(true)
	_build_root.visible = true
	_flight_ui.visible = false
	_camera.fov = 42.0
	_camera.position = Vector3(7.0, 3.3, 8.8)
	_camera.look_at(Vector3(0, 1.5, 0), Vector3.UP)
	_lbl_record.text = _record_text()


func _sync_fly_plane(delta: float) -> void:
	if _fly_vis.is_empty():
		return
	var root: Node3D = _fly_vis["root"]
	root.position = _f_pos
	root.transform.basis = Basis(_f_rot)
	for pr in _fly_vis["props"]:
		(pr as Node3D).rotation.z += (10.0 + 55.0 * _f_throttle) * delta
	for bl in _fly_vis["blur"]:
		(bl as MeshInstance3D).transparency = 0.0 if _f_throttle > 0.05 else 1.0
	for fl in _fly_vis["flames"]:
		var n: MeshInstance3D = fl
		n.visible = flight_state == "fly"
		n.scale = Vector3(0.8 + 0.3 * _f_throttle, 0.8 + 0.3 * _f_throttle, 0.35 + 1.3 * _f_throttle + sin(_f_t * 40.0) * 0.08)


func _update_flight(delta: float) -> void:
	_f_t += delta
	# Nhấp nháy vòng kế tiếp
	for i in _ring_nodes.size():
		var holder: Node3D = _ring_nodes[i]
		var mats: Array = _ring_mats[i]
		var active: bool = flight_state == "fly" and i == _f_next
		var pulse := 0.5 + 0.5 * sin(_f_t * 5.0)
		if active:
			(mats[0] as StandardMaterial3D).albedo_color = Color(1.0, 0.62 + 0.08 * pulse, 0.12, 0.92)
			(mats[0] as StandardMaterial3D).emission_energy_multiplier = 1.0 + 0.6 * pulse
			holder.scale = Vector3.ONE * (1.0 + 0.05 * pulse)
		else:
			(mats[0] as StandardMaterial3D).albedo_color = Color(0.85, 0.45, 0.1, 0.32)
			(mats[0] as StandardMaterial3D).emission_energy_multiplier = 0.5
			holder.scale = Vector3.ONE

	if flight_state != "fly":
		# Camera lượn quanh máy bay khi kết thúc
		var fwd0 := _f_rot * Vector3(0, 0, 1)
		var target0 := _f_pos - fwd0 * 12.0 + Vector3(6.0 * sin(_f_t * 0.6), 4.0, 6.0 * cos(_f_t * 0.6))
		_f_cam = _f_cam.lerp(target0, 1.0 - exp(-2.0 * delta))
		_camera.position = _f_cam
		_camera.look_at(_f_pos, Vector3.UP)
		_sync_fly_plane(delta * 0.3)
		return

	_f_time -= delta
	if _f_time <= 0.0:
		_f_time = 0.0
		_finish_flight()

	# Điều khiển
	var pitch_in := 0.0
	var roll_in := 0.0
	var thr_target := 0.72
	var right0 := _f_rot * Vector3(1, 0, 0)
	var bank := right0.y
	if App.demo_mode:
		# Tự lái: hướng mũi bay về vòng kế tiếp
		var target_pos := _ring_pos(_f_next)
		var to_w := (target_pos - _f_pos)
		var dist_t := to_w.length()
		if dist_t < 40.0 and _f_next + 1 < RING_COUNT:
			# Ngắm trước vòng sau
			var nx := _ring_pos((_f_next + 1) % RING_COUNT)
			to_w = to_w.normalized() * to_w.length() * 0.5 + (nx - target_pos).normalized() * 20.0
		var flat := Vector3(to_w.x, 0.0, to_w.z)
		var local_h := _f_rot.inverse() * flat.normalized()
		var yaw_err := atan2(local_h.x, local_h.z)
		var dy_alt := target_pos.y - _f_pos.y
		pitch_in = clampf(dy_alt * 0.05, -0.35, 0.45)
		roll_in = clampf(-yaw_err * 2.2 - bank * 2.4, -1.0, 1.0)
		thr_target = 0.8
	else:
		if TouchPad.down(KEY_W) or TouchPad.down(KEY_UP):
			pitch_in += 1.0
		if TouchPad.down(KEY_S) or TouchPad.down(KEY_DOWN):
			pitch_in -= 1.0
		if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
			roll_in -= 1.0
		if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
			roll_in += 1.0
		if TouchPad.down(KEY_SHIFT):
			thr_target = 1.0
		elif TouchPad.down(KEY_CTRL):
			thr_target = 0.25
	_f_throttle = lerpf(_f_throttle, thr_target, 1.0 - exp(-2.2 * delta))
	var hand_f: float = float(stats["handling"]) / 70.0
	var pitch_rate := 1.25 * (0.75 + 0.25 * hand_f)
	var roll_rate := 2.3 * (0.75 + 0.25 * hand_f)
	var rot := _f_rot
	rot = rot * Quaternion(Vector3(1, 0, 0), -pitch_in * pitch_rate * delta)
	rot = rot * Quaternion(Vector3(0, 0, 1), roll_in * roll_rate * delta)
	# Ngân hàng cánh tự tạo chuyển hướng
	var right := rot * Vector3(1, 0, 0)
	var yaw_rate := -right.y * 1.25
	rot = Quaternion(Vector3.UP, yaw_rate * delta) * rot
	rot = rot.normalized()

	# Tốc độ: ga, trọng lực theo góc chúc, giới hạn thấp nhất
	var fwd := rot * Vector3(0, 0, 1)
	var target_spd := lerpf(_f_max_speed * 0.3, _f_max_speed, _f_throttle) * (0.85 + 0.15 * hand_f)
	_f_speed = lerpf(_f_speed, target_spd, 1.0 - exp(-0.85 * delta))
	_f_speed -= fwd.y * 13.0 * delta
	_f_speed = clampf(_f_speed, 16.0, _f_max_speed * 1.12)

	# Giới hạn vùng bay & độ cao
	var horiz := Vector2(_f_pos.x, _f_pos.z).length()
	if horiz > 175.0 or _f_pos.y > 88.0 or _f_pos.y < 9.0:
		# Tự động kéo máy bay về vùng an toàn
		var to_center := Vector3(-_f_pos.x, 0, -_f_pos.z)
		var desired_yaw := atan2(to_center.x, to_center.z) if to_center.length() > 0.1 else 0.0
		var cur_yaw := atan2(fwd.x, fwd.z)
		var dy := wrapf(desired_yaw - cur_yaw, -PI, PI)
		rot = Quaternion(Vector3.UP, clampf(dy, -1.0, 1.0) * 1.4 * delta) * rot
		var level_right := rot * Vector3(1, 0, 0)
		var level_fwd := rot * Vector3(0, 0, 1)
		var err_roll := -atan2(level_right.y, 1.0)
		rot = rot * Quaternion(Vector3(0, 0, 1), err_roll * 0.9 * delta)
		var pitch_fix := 0.0
		if _f_pos.y < 9.0:
			pitch_fix = -0.5
		elif _f_pos.y > 88.0:
			pitch_fix = 0.5
		rot = (rot * Quaternion(Vector3(1, 0, 0), pitch_fix * 1.2 * delta)).normalized()
		_f_speed = maxf(_f_speed, 26.0)
		if level_fwd.length() > 0.0:
			pass
	_f_rot = rot.normalized()
	fwd = _f_rot * Vector3(0, 0, 1)
	_f_pos += fwd * _f_speed * delta
	if _f_pos.y < 6.0:
		_f_pos.y = 6.0

	# Thu vòng ngọc
	var rp := _ring_pos(_f_next)
	if _f_pos.distance_to(rp) < 5.6:
		_collect_ring()
	_sync_fly_plane(delta)

	# Camera đuổi theo máy bay
	var up := _f_rot * Vector3(0, 1, 0)
	var cam_target := _f_pos - fwd * (7.4 + _f_speed * 0.02) + Vector3(0, 1, 0) * 2.5 + up * 0.7
	_f_cam = _f_cam.lerp(cam_target, 1.0 - exp(-14.0 * delta))
	_camera.position = _f_cam
	var look_target := _f_pos + fwd * 7.0 + up * 0.4
	_camera.look_at(look_target, Vector3.UP)
	var bank_now := (_f_rot * Vector3(1, 0, 0)).y
	_camera.rotate_object_local(Vector3(0, 0, 1), -bank_now * 0.28)
	_camera.fov = lerpf(_camera.fov, 62.0 + 12.0 * clampf(_f_speed / _f_max_speed, 0.0, 1.0), 1.0 - exp(-3.0 * delta))

	# HUD
	_lbl_time.text = "%d:%02d" % [int(_f_time) / 60, int(_f_time) % 60]
	_lbl_rings.text = str(_f_rings)
	_lbl_laps.text = "Vòng %d  •  %d / %d" % [_f_laps + 1, _f_next, RING_COUNT]
	_lbl_speed.text = "%d km/h" % int(round(_f_speed * 3.6))
	_thr_bar.value = _f_throttle * 100.0
	_lbl_throttle.text = "Ga %d%%" % int(round(_f_throttle * 100.0))
	var dist_to := _f_pos.distance_to(_ring_pos(_f_next))
	if dist_to > 120.0:
		_lbl_hint.text = "Quay lại đường bay! Vòng ngọc còn cách %d m" % int(dist_to)
	else:
		_lbl_hint.text = "Xuyên qua vòng ngọc phát sáng!  Còn %d m" % int(dist_to)


func _collect_ring() -> void:
	var p := _ring_pos(_f_next)
	(_ring_nodes[_f_next] as Node3D).visible = false
	_f_rings += 1
	Audio.sfx("ring", -2.0, 0.9 + 0.06 * float(_f_rings % 12))
	_fx_burst(p, Color(1.0, 0.85, 0.4))
	_f_next += 1
	if _f_next >= RING_COUNT:
		_f_next = 0
		_f_laps += 1
		Audio.sfx("levelup", -5.0)
		for i in _ring_nodes.size():
			(_ring_nodes[i] as Node3D).visible = true
		_fx_burst(p, Color(0.5, 0.95, 1.0))


func _fx_burst(pos: Vector3, color: Color) -> void:
	for i in 8:
		var mi := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.22
		sm.height = 0.44
		mi.mesh = sm
		mi.material_override = GCommon.additive_mat(Color(color.r, color.g, color.b, 0.95), 1.6)
		mi.position = pos
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_flight_root.add_child(mi)
		var dir := Vector3(_rng.randf_range(-1, 1), _rng.randf_range(-1, 1), _rng.randf_range(-1, 1)).normalized()
		var tw := mi.create_tween()
		tw.set_parallel(true)
		tw.tween_property(mi, "position", pos + dir * 4.5, 0.45).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		tw.tween_property(mi, "scale", Vector3.ONE * 0.2, 0.45)
		tw.tween_property(mi, "transparency", 1.0, 0.45)
		tw.chain().tween_callback(mi.queue_free)


func _finish_flight() -> void:
	flight_state = "result"
	Audio.sfx("win", -2.0)
	var is_record := App.set_record("skyforge", float(_f_rings))
	_lbl_fly_record.text = "Kỷ lục: " + _record_text()
	_show_flight_result(is_record)


func _show_flight_result(is_record: bool) -> void:
	UiKit.clear_children(_flight_overlay)
	_flight_overlay.visible = true
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.08, 0.16, 0.55)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_flight_overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_flight_overlay.add_child(center)
	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 26, Color(_accent_col.r, _accent_col.g, _accent_col.b, 0.5), 34, 28)
	panel.custom_minimum_size = Vector2(540, 0)
	center.add_child(panel)
	var pv := VBoxContainer.new()
	pv.add_theme_constant_override("separation", 12)
	panel.add_child(pv)
	var t := UiKit.label("HẾT GIỜ BAY", 34, UiKit.C_TEXT, "black")
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(t)
	pv.add_child(UiKit.hsep())
	var cap := UiKit.label("TỔNG VÒNG NGỌC", 12, UiKit.C_MUTED, "bold")
	cap.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(cap)
	var big := UiKit.label(str(_f_rings), 62, Color(_accent_col.r, _accent_col.g, _accent_col.b).lightened(0.35), "display")
	big.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(big)
	if is_record and _f_rings > 0:
		var rc := UiKit.chip("KỶ LỤC MỚI!", UiKit.C_GOLD, 15)
		rc.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		pv.add_child(rc)
	var stats_row := HBoxContainer.new()
	stats_row.alignment = BoxContainer.ALIGNMENT_CENTER
	stats_row.add_theme_constant_override("separation", 12)
	pv.add_child(stats_row)
	stats_row.add_child(UiKit.chip("HOÀN THÀNH  %d VÒNG" % _f_laps, Color(0.7, 0.92, 1.0), 14))
	stats_row.add_child(UiKit.chip("TỐC ĐỘ  %d km/h" % int(float(stats["speed"])), Color(1.0, 0.85, 0.6), 14))
	var best_lbl := UiKit.label("Kỷ lục hiện tại: " + _record_text(), 14, UiKit.C_MUTED, "semi")
	best_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(best_lbl)
	var rating := "Phi công tập sự — thử cánh rộng và động cơ phản lực nhé!"
	if _f_rings >= 20:
		rating = "Huyền thoại bầu trời! Vòng ngọc nào cũng không thoát khỏi tay bạn."
	elif _f_rings >= 12:
		rating = "Phi công cừ khôi! Tay lái rất vững."
	elif _f_rings >= 6:
		rating = "Khá lắm! Bay thêm vài vòng nữa là chuẩn."
	var rl := UiKit.label(rating, 15, UiKit.C_MUTED, "semi")
	rl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	pv.add_child(rl)
	pv.add_child(UiKit.spacer(0, 4))
	var again := UiKit.button("BAY LẠI", _accent_col, 19, 52)
	again.pressed.connect(func():
		Audio.sfx("click")
		_reset_flight())
	pv.add_child(again)
	var back := UiKit.ghost_button("VỀ XƯỞNG LẮP MÁY BAY", 16, UiKit.C_TEXT, 46)
	back.pressed.connect(_exit_flight)
	pv.add_child(back)
	var menu := UiKit.ghost_button("VỀ MENU", 16, UiKit.C_TEXT, 46)
	menu.pressed.connect(func():
		Audio.sfx("click")
		App.goto_menu())
	pv.add_child(menu)


# ============================================================================
# Vòng lặp chính
# ============================================================================

func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	if mode == "build":
		if not _dragging and not App.demo_mode:
			_tt_angle += delta * 0.22
		_turntable.rotation.y = _tt_angle
	else:
		_update_flight(delta)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and mode == "build":
		_dragging = event.pressed
	elif event is InputEventMouseMotion and _dragging and mode == "build":
		_tt_angle += event.relative.x * 0.008
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_ESCAPE:
			if mode == "fly":
				_exit_flight()
			else:
				App.goto_menu()
			get_viewport().set_input_as_handled()
		elif mode == "fly" and flight_state == "result" and event.keycode == KEY_R:
			_reset_flight()
			get_viewport().set_input_as_handled()
