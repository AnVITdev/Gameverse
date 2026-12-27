extends Node3D
## XƯỞNG SIÊU XE — lắp ráp ô tô 3D theo từng bộ phận, sơn xe, chạy thử tính giờ.

const SLOT_ORDER := ["body", "cabin", "spoiler", "wheel", "engine", "paint"]
const SLOT_LABELS := {"body": "Thân xe", "cabin": "Cabin", "spoiler": "Cánh gió", "wheel": "Bánh xe", "engine": "Động cơ", "paint": "Màu sơn"}

const BODY_INFO := [
	{"name": "GT Lửa", "desc": "Siêu xe thấp, gọn và nhanh", "speed": 1.0, "accel": 0.95, "handling": 0.96, "style": 0.9},
	{"name": "SUV Cỡ Lớn", "desc": "Cao ráo, chắc chắn, tầm nhìn tốt", "speed": 0.74, "accel": 0.78, "handling": 0.73, "style": 0.85},
	{"name": "Cơ Bắp", "desc": "Dài, mạnh, hầm hố kiểu Mỹ", "speed": 0.88, "accel": 1.0, "handling": 0.8, "style": 0.95},
]
const CABIN_INFO := [
	{"name": "Mui Kính Lùm", "desc": "Kính cong liền khối, mượt mà", "speed": 0.96, "accel": 0.96, "handling": 0.95, "style": 1.0},
	{"name": "Mui Cứng", "desc": "Nóc sơn cứng, cứng cáp", "speed": 1.0, "accel": 0.97, "handling": 1.0, "style": 0.9},
	{"name": "Mui Trần", "desc": "Kính chắn thấp, thanh chống chrome", "speed": 0.97, "accel": 1.0, "handling": 0.93, "style": 1.05},
]
const SPOILER_INFO := [
	{"name": "Không có", "desc": "Gọn gàng, giảm lực cản", "speed": 1.0, "handling": 0.95, "style": 0.0},
	{"name": "Cánh Đôi GT", "desc": "Cánh gió thể thao hai trụ", "speed": 0.97, "handling": 1.05, "style": 0.12},
	{"name": "Đuôi Vịt", "desc": "Môi gió nhỏ gọn ở cốp sau", "speed": 0.99, "handling": 1.02, "style": 0.06},
	{"name": "Cánh Khổng Lồ", "desc": "Cánh lớn, ép xe xuống đường", "speed": 0.94, "handling": 1.09, "style": 0.18},
]
const WHEEL_INFO := [
	{"name": "Thể Thao 5 Chấu", "desc": "Vành hợp kim nhẹ, cân bằng", "speed": 1.0, "accel": 1.0, "handling": 1.0, "style": 0.05},
	{"name": "Đua Khối Lớn", "desc": "Vành đua lớn, bám đường tốt", "speed": 1.03, "accel": 1.02, "handling": 1.05, "style": 0.1},
	{"name": "Cổ Điển Vành Trắng", "desc": "Vành trắng cổ điển, nổi bật", "speed": 0.98, "accel": 0.98, "handling": 0.96, "style": 0.15},
]
const ENGINE_INFO := [
	{"name": "Turbo I4", "desc": "Bốn xi-lanh tăng áp, cân bằng", "speed": 1.0, "accel": 1.0, "handling": 1.0, "style": 0.0},
	{"name": "V8 Siêu Nạp", "desc": "Tám xi-lanh siêu nạp, cực mạnh", "speed": 1.1, "accel": 1.12, "handling": 0.93, "style": 0.1},
	{"name": "Điện Hiệu Suất Cao", "desc": "Mô-tơ điện, tăng tốc tức thì", "speed": 1.02, "accel": 1.18, "handling": 1.02, "style": 0.08},
]
const PAINTS := [
	{"name": "Đỏ Rực", "desc": "Sơn kim loại đỏ bóng", "color": Color(0.86, 0.07, 0.09), "metallic": 0.78, "roughness": 0.18, "style": 0.0},
	{"name": "Xanh Điện", "desc": "Sơn kim loại xanh coban", "color": Color(0.06, 0.34, 0.95), "metallic": 0.8, "roughness": 0.16, "style": 0.02},
	{"name": "Vàng Hổ", "desc": "Vàng kim ánh hổ phách", "color": Color(1.0, 0.68, 0.05), "metallic": 0.72, "roughness": 0.2, "style": 0.03},
	{"name": "Bạc Khói", "desc": "Bạc kim loại lạnh", "color": Color(0.6, 0.64, 0.7), "metallic": 0.95, "roughness": 0.14, "style": 0.02},
	{"name": "Đen Nhám", "desc": "Đen nhám bí ẩn", "color": Color(0.035, 0.04, 0.05), "metallic": 0.6, "roughness": 0.34, "style": 0.04},
	{"name": "Ngọc Lục", "desc": "Xanh ngọc lục bảo", "color": Color(0.05, 0.58, 0.36), "metallic": 0.8, "roughness": 0.17, "style": 0.03},
	{"name": "Tím Hoàng Hôn", "desc": "Tím ánh kim nổi bật", "color": Color(0.48, 0.15, 0.85), "metallic": 0.82, "roughness": 0.17, "style": 0.03},
	{"name": "Trắng Băng", "desc": "Trắng ngọc trai", "color": Color(0.93, 0.95, 0.98), "metallic": 0.4, "roughness": 0.2, "style": 0.02},
]

const BODY_GEO := [
	{
		"stations": [[-2.28, 0.72, 0.34, 0.70, 0.14], [-2.1, 0.92, 0.26, 0.84, 0.2], [-1.4, 1.0, 0.2, 0.9, 0.24], [-0.5, 1.0, 0.18, 0.86, 0.24], [0.4, 0.99, 0.18, 0.76, 0.24], [1.1, 0.97, 0.19, 0.66, 0.22], [1.7, 0.92, 0.21, 0.58, 0.2], [2.1, 0.82, 0.25, 0.5, 0.16], [2.28, 0.66, 0.3, 0.44, 0.12]],
		"roof_base": 0.85, "roof_h": 0.42, "cabin_z": [-0.95, 0.95], "cab_w": 0.72,
		"spoiler_z": -2.12, "spoiler_y": 0.78, "hood_z": 1.15, "front_z": 1.38, "rear_z": -1.38, "wheel_r": 0.37, "half_w": 0.96,
		"front_light": [0.55, 0.56, 2.1], "rear_light": [0.6, 0.66, -2.22], "grille": [0.36, 2.32],
	},
	{
		"stations": [[-2.2, 0.86, 0.38, 1.14, 0.16], [-2.08, 1.0, 0.34, 1.28, 0.2], [-1.3, 1.04, 0.32, 1.32, 0.22], [-0.2, 1.04, 0.32, 1.3, 0.22], [0.7, 1.03, 0.32, 1.26, 0.22], [1.3, 1.0, 0.33, 1.18, 0.22], [1.9, 0.95, 0.35, 1.04, 0.2], [2.22, 0.86, 0.38, 0.92, 0.16], [2.34, 0.68, 0.44, 0.82, 0.12]],
		"roof_base": 1.28, "roof_h": 0.5, "cabin_z": [-1.95, 0.85], "cab_w": 0.86,
		"spoiler_z": -2.12, "spoiler_y": 1.22, "hood_z": 1.25, "front_z": 1.42, "rear_z": -1.4, "wheel_r": 0.46, "half_w": 1.0,
		"front_light": [0.62, 0.83, 2.24], "rear_light": [0.7, 1.04, -2.16], "grille": [0.62, 2.38],
	},
	{
		"stations": [[-2.32, 0.86, 0.32, 0.84, 0.16], [-2.12, 1.0, 0.28, 0.94, 0.2], [-1.2, 1.02, 0.26, 0.97, 0.22], [-0.3, 1.02, 0.26, 0.95, 0.22], [0.45, 1.0, 0.26, 0.92, 0.22], [1.2, 0.99, 0.26, 0.9, 0.22], [1.95, 0.94, 0.28, 0.84, 0.2], [2.3, 0.84, 0.32, 0.76, 0.16], [2.42, 0.64, 0.38, 0.68, 0.12]],
		"roof_base": 0.93, "roof_h": 0.44, "cabin_z": [-1.25, 0.5], "cab_w": 0.76,
		"spoiler_z": -2.18, "spoiler_y": 0.86, "hood_z": 1.35, "front_z": 1.46, "rear_z": -1.42, "wheel_r": 0.42, "half_w": 0.98,
		"front_light": [0.58, 0.72, 2.26], "rear_light": [0.62, 0.8, -2.28], "grille": [0.52, 2.42],
	},
]

const TRACK_RX := 30.0
const TRACK_RZ := 17.0
const ROAD_HALF := 4.1

var mode := "build"
var drive_state := "run"
var design := {"body": 0, "cabin": 0, "spoiler": 1, "wheel": 0, "engine": 0, "paint": 0}
var current_slot := "body"
var stats := {"speed": 0.0, "accel": 0.0, "handling": 0.0, "style": 0.0}

# Showroom
var _we: WorldEnvironment
var _env_show: Environment
var _env_drive: Environment
var _showroom_root: Node3D
var _drive_root: Node3D
var _camera: Camera3D
var _turntable: Node3D
var _car_holder: Node3D
var _car_vis: Dictionary = {}
var _drive_vis: Dictionary = {}
var _tt_angle := 2.35
var _dragging := false
var _accent_col := Color(0.24, 0.78, 1.0)

# Drive runtime
var _d_pos := Vector3.ZERO
var _d_yaw := 0.0
var _d_speed := 0.0
var _d_steer := 0.0
var _d_slide := 0.0
var _d_throttle := 0.0
var _d_lap_t := 0.0
var _d_lap_active := false
var _d_next_cp := 0
var _d_wheel_spin := 0.0
var _d_cam_pos := Vector3.ZERO
var _d_cam_t := 0.0
var _drive_best_lap := 0.0
var _cp_nodes: Array = []
var _cp_mats: Array = []

# UI
var _ui_layer: CanvasLayer
var _build_root: Control
var _drive_ui: Control
var _drive_overlay: Control
var _slot_buttons := {}
var _options_box: VBoxContainer
var _options_title: Label
var _stat_ui := {}
var _lbl_record: Label
var _lbl_drive_time: Label
var _lbl_drive_record: Label
var _lbl_drive_hint: Label
var _lbl_speed: Label
var _speed_bar: ProgressBar
var _lbl_cp: Label
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	_rng.randomize()
	Audio.play_music("garage")
	var saved := App.load_design("garage")
	for k in design.keys():
		if saved.has(k):
			design[k] = clampi(int(saved[k]), 0, _option_count(k) - 1)
	_accent_col = App.game_accent("garage")
	_env_show = GCommon.make_env(
		Color(0.03, 0.04, 0.1), Color(0.2, 0.25, 0.45), Color(0.03, 0.035, 0.06), Color(0.12, 0.14, 0.26),
		Color(0.52, 0.58, 0.82), 1.35, 0.9, Color(0, 0, 0), 0.0, 1.25).environment
	_env_drive = GCommon.make_env(
		Color(0.14, 0.38, 0.86), Color(0.62, 0.8, 0.98), Color(0.08, 0.2, 0.12), Color(0.45, 0.65, 0.76),
		Color(0.66, 0.73, 0.86), 0.66, 0.7, Color(0, 0, 0), 0.0, 1.0).environment
	_we = WorldEnvironment.new()
	_we.environment = _env_show
	add_child(_we)
	_camera = Camera3D.new()
	_camera.fov = 38.0
	_camera.near = 0.1
	_camera.far = 400.0
	add_child(_camera)
	_camera.position = Vector3(7.4, 3.3, 9.2)
	_camera.look_at(Vector3(0, 0.95, 0), Vector3.UP)
	_camera.current = true
	_build_showroom()
	_drive_best_lap = App.get_record("garage")
	_build_interface()
	_rebuild_car()
	_update_stats_ui()
	if App.demo_mode:
		_tt_angle = 2.35
		_turntable.rotation.y = _tt_angle
		if App.shot_path.contains("drive"):
			_start_drive()
			_demo_drive_capture()
		else:
			_demo_capture()


func _demo_capture() -> void:
	await get_tree().create_timer(2.6).timeout
	await App.capture(App.shot_path, 8)


func _demo_drive_capture() -> void:
	await get_tree().create_timer(2.9).timeout
	await App.capture(App.shot_path, 8)


func _option_count(slot: String) -> int:
	match slot:
		"body": return BODY_INFO.size()
		"cabin": return CABIN_INFO.size()
		"spoiler": return SPOILER_INFO.size()
		"wheel": return WHEEL_INFO.size()
		"engine": return ENGINE_INFO.size()
		"paint": return PAINTS.size()
	return 0


# ============================================================================
# Showroom
# ============================================================================

func _build_showroom() -> void:
	_showroom_root = Node3D.new()
	add_child(_showroom_root)

	var key := SpotLight3D.new()
	key.light_color = Color(1.0, 0.96, 0.92)
	key.light_energy = 55.0
	key.spot_range = 32.0
	key.spot_angle = 30.0
	key.spot_attenuation = 0.9
	key.shadow_enabled = true
	_showroom_root.add_child(key)
	key.look_at_from_position(Vector3(6, 9.5, 7), Vector3(0, 0.8, 0), Vector3.UP)

	var fill := SpotLight3D.new()
	fill.light_color = Color(0.55, 0.72, 1.0)
	fill.light_energy = 16.0
	fill.spot_range = 30.0
	fill.spot_angle = 34.0
	_showroom_root.add_child(fill)
	fill.look_at_from_position(Vector3(-7, 7.5, 5), Vector3(0, 0.8, 0), Vector3.UP)

	var rim := SpotLight3D.new()
	rim.light_color = Color(0.5, 0.75, 1.0)
	rim.light_energy = 30.0
	rim.spot_range = 32.0
	rim.spot_angle = 28.0
	rim.shadow_enabled = true
	_showroom_root.add_child(rim)
	rim.look_at_from_position(Vector3(0, 8.5, -9), Vector3(0, 1.0, 0), Vector3.UP)

	var center_l := OmniLight3D.new()
	center_l.light_color = Color(0.85, 0.9, 1.0)
	center_l.light_energy = 3.0
	center_l.omni_range = 18.0
	center_l.position = Vector3(0, 3.8, 2.5)
	_showroom_root.add_child(center_l)

	var top_l := OmniLight3D.new()
	top_l.light_color = Color(1.0, 0.96, 0.92)
	top_l.light_energy = 5.0
	top_l.omni_range = 22.0
	top_l.position = Vector3(3.0, 8.0, 5.0)
	_showroom_root.add_child(top_l)

	# Sàn bóng
	var floor_mi := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 16.0
	cyl.bottom_radius = 16.0
	cyl.height = 0.3
	cyl.radial_segments = 64
	floor_mi.mesh = cyl
	floor_mi.material_override = GCommon.mat(Color(0.05, 0.056, 0.085), 0.86, 0.16)
	floor_mi.position = Vector3(0, -0.15, 0)
	_showroom_root.add_child(floor_mi)

	var outer := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(80, 80)
	outer.mesh = plane
	outer.material_override = GCommon.mat(Color(0.02, 0.022, 0.035), 0.7, 0.35)
	outer.position = Vector3(0, -0.31, 0)
	_showroom_root.add_child(outer)

	# Bệ xoay
	_turntable = Node3D.new()
	_turntable.position = Vector3(0, 0.0, 0)
	_showroom_root.add_child(_turntable)

	var disc := MeshInstance3D.new()
	var tc := CylinderMesh.new()
	tc.top_radius = 4.3
	tc.bottom_radius = 4.5
	tc.height = 0.2
	tc.radial_segments = 64
	disc.mesh = tc
	disc.material_override = GCommon.mat(Color(0.1, 0.115, 0.155), 0.9, 0.22)
	disc.position = Vector3(0, 0.1, 0)
	_turntable.add_child(disc)

	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 4.46
	torus.outer_radius = 4.6
	torus.rings = 96
	torus.ring_segments = 8
	ring.mesh = torus
	ring.material_override = GCommon.glow_mat(Color(0.3, 0.8, 1.0), 2.2)
	ring.position = Vector3(0, 0.02, 0)
	_turntable.add_child(ring)

	var ring2 := MeshInstance3D.new()
	var torus2 := TorusMesh.new()
	torus2.inner_radius = 6.4
	torus2.outer_radius = 6.48
	torus2.rings = 96
	torus2.ring_segments = 6
	ring2.mesh = torus2
	ring2.material_override = GCommon.additive_mat(Color(0.25, 0.6, 1.0, 0.35), 1.0)
	ring2.position = Vector3(0, -0.29, 0)
	_showroom_root.add_child(ring2)

	_car_holder = Node3D.new()
	_car_holder.position = Vector3(0, 0.2, 0)
	_turntable.add_child(_car_holder)

	# Cột đèn LED tạo vệt phản chiếu quanh phòng
	var bars := [[Color(0.55, 0.85, 1.0), 1.1], [Color(1.0, 0.95, 0.9), 1.0], [Color(1.0, 0.55, 0.75), 0.85]]
	for i in 8:
		var a := deg_to_rad(128.0 + float(i) * 25.0)
		var col: Color = bars[i % 3][0]
		var bar_mi := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.16, 3.8, 0.16)
		bar_mi.mesh = bm
		bar_mi.material_override = GCommon.glow_mat(col, bars[i % 3][1])
		bar_mi.position = Vector3(cos(a) * 12.8, 1.9, sin(a) * 12.8)
		_showroom_root.add_child(bar_mi)
		var bar_mi2 := MeshInstance3D.new()
		var bm2 := BoxMesh.new()
		bm2.size = Vector3(1.3, 0.1, 0.1)
		bar_mi2.mesh = bm2
		bar_mi2.material_override = bar_mi.material_override
		bar_mi2.position = Vector3(cos(a) * 12.7, 3.8, sin(a) * 12.7)
		bar_mi2.rotation.y = -a
		_showroom_root.add_child(bar_mi2)

	var drive_sun := DirectionalLight3D.new()
	drive_sun.light_color = Color(1.0, 0.94, 0.84)
	drive_sun.light_energy = 1.5
	drive_sun.rotation_degrees = Vector3(-48, -38, 0)
	drive_sun.shadow_enabled = true
	drive_sun.directional_shadow_max_distance = 120.0
	drive_sun.visible = false
	drive_sun.name = "DriveSun"
	add_child(drive_sun)


# ============================================================================
# Dựng xe từ linh kiện
# ============================================================================

func _body_top_at(geo: Dictionary, z: float) -> float:
	var st: Array = geo["stations"]
	if z <= float(st[0][0]):
		return float(st[0][3])
	for i in st.size() - 1:
		var z0: float = st[i][0]
		var z1: float = st[i + 1][0]
		if z >= z0 and z <= z1:
			var k := (z - z0) / maxf(z1 - z0, 0.0001)
			return lerpf(float(st[i][3]), float(st[i + 1][3]), k)
	return float(st[st.size() - 1][3])


func _build_car_visual(d: Dictionary) -> Dictionary:
	var root := Node3D.new()
	var bi: int = clampi(int(d["body"]), 0, BODY_GEO.size() - 1)
	var geo: Dictionary = BODY_GEO[bi]
	var pd: Dictionary = PAINTS[clampi(int(d["paint"]), 0, PAINTS.size() - 1)]
	var paint_col: Color = pd["color"]
	var paint := GCommon.mat(paint_col, float(pd["metallic"]), float(pd["roughness"]))
	paint.clearcoat_enabled = true
	paint.clearcoat = 0.9
	paint.clearcoat_roughness = 0.06
	paint.cull_mode = BaseMaterial3D.CULL_DISABLED
	var paint_dark := GCommon.mat(paint_col.darkened(0.35), 0.6, 0.3)
	paint_dark.cull_mode = BaseMaterial3D.CULL_DISABLED
	var glass := GCommon.mat(Color(0.015, 0.022, 0.04), 0.9, 0.05)
	glass.clearcoat_enabled = true
	glass.clearcoat = 1.0
	glass.clearcoat_roughness = 0.03
	glass.cull_mode = BaseMaterial3D.CULL_DISABLED
	var trim := GCommon.mat(Color(0.022, 0.022, 0.028), 0.25, 0.55)
	trim.cull_mode = BaseMaterial3D.CULL_DISABLED
	var chrome := GCommon.mat(Color(0.86, 0.88, 0.92), 1.0, 0.1)
	chrome.cull_mode = BaseMaterial3D.CULL_DISABLED
	var rubber := GCommon.mat(Color(0.022, 0.022, 0.026), 0.0, 0.86)
	rubber.cull_mode = BaseMaterial3D.CULL_DISABLED
	var light_w := GCommon.mat(Color(1, 0.97, 0.9), 0.0, 0.3, Color(1.0, 0.95, 0.82), 3.6)
	var light_r := GCommon.mat(Color(0.9, 0.05, 0.05), 0.0, 0.3, Color(1.0, 0.08, 0.05), 3.4)
	var accent_mat := GCommon.glow_mat(Color(paint_col.lightened(0.25).r, paint_col.lightened(0.25).g, paint_col.lightened(0.25).b, 1.0), 2.2)

	# ---------- Thân xe (loft theo mặt cắt) ----------
	var rings: Array = []
	for st in geo["stations"]:
		var z: float = st[0]
		var hw: float = st[1]
		var by: float = st[2]
		var ty: float = st[3]
		var cr: float = st[4]
		var ring := MeshKit.ring_rounded_rect(hw * 2.0, ty - by, cr, 4, (ty + by) * 0.5)
		rings.append(MeshKit.shifted(ring, Vector3(0, 0, z)))
	var body_mi := MeshInstance3D.new()
	body_mi.mesh = MeshKit.loft(rings, true, true)
	body_mi.material_override = paint
	root.add_child(body_mi)

	# Ốp gầm và cản trước/sau
	var skirt := MeshInstance3D.new()
	var sk_rings: Array = []
	for z2 in [-2.05, -1.3, 0.0, 1.3, 2.05]:
		var top_floor: float = 0.3
		var r2 := MeshKit.ring_rounded_rect(float(geo["half_w"]) * 1.9, 0.1, 0.04, 2, top_floor - 0.02)
		sk_rings.append(MeshKit.shifted(r2, Vector3(0, 0, z2)))
	skirt.mesh = MeshKit.loft(sk_rings, true, true)
	skirt.material_override = trim
	root.add_child(skirt)

	var grille := MeshInstance3D.new()
	var gb := BoxMesh.new()
	gb.size = Vector3(float(geo["grille"][0]) * 2.0, 0.16, 0.08)
	grille.mesh = gb
	grille.material_override = trim
	grille.position = Vector3(0, float(geo["grille"][1]), _front_z(geo) + 0.02)
	root.add_child(grille)

	# Đèn trước / sau
	var fl: Array = geo["front_light"]
	for side in [-1.0, 1.0]:
		var hl := MeshInstance3D.new()
		var hb := BoxMesh.new()
		hb.size = Vector3(0.4, 0.075, 0.12)
		hl.mesh = hb
		hl.material_override = light_w
		hl.position = Vector3(float(fl[0]) * side, float(fl[1]), float(fl[2]))
		hl.rotation.y = -0.28 * side
		root.add_child(hl)
		var tl := MeshInstance3D.new()
		var tb := BoxMesh.new()
		tb.size = Vector3(0.46, 0.085, 0.09)
		tl.mesh = tb
		tl.material_override = light_r
		var rl: Array = geo["rear_light"]
		tl.position = Vector3(float(rl[0]) * side, float(rl[1]), float(rl[2]))
		root.add_child(tl)

	# Gương hai bên
	var cz: Array = geo["cabin_z"]
	var mirror_z: float = float(cz[1]) - 0.25
	for side in [-1.0, 1.0]:
		var mir := MeshInstance3D.new()
		var mb := BoxMesh.new()
		mb.size = Vector3(0.17, 0.09, 0.13)
		mir.mesh = mb
		mir.material_override = paint
		mir.position = Vector3((float(geo["half_w"]) * 0.92 + 0.1) * side, float(geo["roof_base"]) + 0.08, mirror_z)
		root.add_child(mir)

	# ---------- Cabin ----------
	_build_cabin(root, d, geo, glass, paint, chrome, trim)

	# ---------- Cánh gió ----------
	_build_spoiler(root, d, geo, paint, trim, chrome)

	# ---------- Động cơ ----------
	_build_engine(root, d, geo, paint, chrome, trim, accent_mat)

	# ---------- Bánh xe ----------
	var wheel_res := _build_wheels(root, d, geo, rubber, chrome, accent_mat)
	return {"root": root, "wheel_spins": wheel_res[0], "wheel_steers": wheel_res[1], "wheel_r": float(geo["wheel_r"])}


func _front_z(geo: Dictionary) -> float:
	var st: Array = geo["stations"]
	return float(st[st.size() - 1][0])


func _build_cabin(root: Node3D, d: Dictionary, geo: Dictionary, glass: Material, paint: Material, chrome: Material, trim: Material) -> void:
	var kind: int = clampi(int(d["cabin"]), 0, CABIN_INFO.size() - 1)
	var cz: Array = geo["cabin_z"]
	var back: float = cz[0]
	var front: float = cz[1]
	var base_y: float = geo["roof_base"]
	var h: float = geo["roof_h"]
	var cw: float = geo["cab_w"]
	if kind == 0 or kind == 1:
		# Bong bóng kính (loft thuôn hai đầu)
		var prof: Array = []
		if kind == 0:
			prof = [[-1.0, 0.72, 0.05], [-0.84, 0.9, 0.6], [-0.5, 1.0, 0.94], [-0.05, 1.0, 1.0], [0.32, 0.94, 0.86], [0.66, 0.82, 0.48], [0.92, 0.68, 0.1], [1.0, 0.55, 0.03]]
		else:
			prof = [[-1.0, 0.74, 0.05], [-0.82, 0.92, 0.62], [-0.45, 1.0, 0.92], [0.05, 0.98, 0.97], [0.48, 0.88, 0.7], [0.82, 0.72, 0.3], [1.0, 0.56, 0.03]]
		var rings: Array = []
		for p in prof:
			var f: float = p[0]
			var wf: float = p[1]
			var hf: float = p[2]
			var z := lerpf(back, front, (f + 1.0) * 0.5)
			var ring := MeshKit.ring_rounded_rect(cw * 2.0 * wf, h * hf, 0.13, 4, base_y + h * hf * 0.5)
			rings.append(MeshKit.shifted(ring, Vector3(0, 0, z)))
		var mi := MeshInstance3D.new()
		mi.mesh = MeshKit.loft(rings, true, true)
		mi.material_override = glass
		root.add_child(mi)
		if kind == 1:
			# Nóc sơn cứng
			var roof_rings: Array = []
			for z3 in [lerpf(back, front, 0.18), lerpf(back, front, 0.36), lerpf(back, front, 0.52), lerpf(back, front, 0.66)]:
				var rr := MeshKit.ring_rounded_rect(cw * 2.0 * 0.92, 0.075, 0.035, 3, base_y + h * 0.955 + 0.025)
				roof_rings.append(MeshKit.shifted(rr, Vector3(0, 0, z3)))
			var rmi := MeshInstance3D.new()
			rmi.mesh = MeshKit.loft(roof_rings, true, true)
			rmi.material_override = paint
			root.add_child(rmi)
	else:
		# Mui trần: kính chắn gió thấp + thanh chống chrome
		var prof2: Array = [[0.0, 0.74, 0.04], [0.3, 0.9, 0.62], [0.62, 0.8, 0.88], [0.85, 0.66, 0.3], [1.0, 0.5, 0.04]]
		var rings2: Array = []
		for p in prof2:
			var f2: float = p[0]
			var wf2: float = p[1]
			var hf2: float = p[2]
			var z4 := lerpf(front - 0.95, front, f2)
			var ring2 := MeshKit.ring_rounded_rect(cw * 2.0 * wf2, h * hf2, 0.12, 4, base_y + h * hf2 * 0.5)
			rings2.append(MeshKit.shifted(ring2, Vector3(0, 0, z4)))
		var gmi := MeshInstance3D.new()
		gmi.mesh = MeshKit.loft(rings2, true, true)
		gmi.material_override = glass
		root.add_child(gmi)
		# Khoang lái tối
		var cockpit := MeshInstance3D.new()
		var cb := BoxMesh.new()
		cb.size = Vector3(cw * 1.5, 0.12, maxf(front - back - 0.9, 0.6))
		cockpit.mesh = cb
		cockpit.material_override = trim
		cockpit.position = Vector3(0, base_y - 0.02, (back + front) * 0.5 - 0.3)
		root.add_child(cockpit)
		for side in [-1.0, 1.0]:
			var hoop := MeshInstance3D.new()
			var hm := TorusMesh.new()
			hm.inner_radius = 0.11
			hm.outer_radius = 0.16
			hm.rings = 16
			hm.ring_segments = 8
			hoop.mesh = hm
			hoop.material_override = chrome
			hoop.position = Vector3(0.36 * side, base_y + 0.2, back + 0.22)
			hoop.rotation_degrees = Vector3(-18, 0, 0)
			root.add_child(hoop)
			var post := MeshInstance3D.new()
			var pm := CylinderMesh.new()
			pm.top_radius = 0.035
			pm.bottom_radius = 0.05
			pm.height = 0.3
			post.mesh = pm
			post.material_override = chrome
			post.position = Vector3(0.36 * side, base_y + 0.1, back + 0.16)
			post.rotation_degrees = Vector3(-18, 0, 0)
			root.add_child(post)


func _build_spoiler(root: Node3D, d: Dictionary, geo: Dictionary, paint: Material, trim: Material, chrome: Material) -> void:
	var kind: int = clampi(int(d["spoiler"]), 0, SPOILER_INFO.size() - 1)
	if kind == 0:
		return
	var sz: float = geo["spoiler_z"]
	var sy: float = geo["spoiler_y"]
	if kind == 2:
		# Đuôi vịt
		var lip := MeshInstance3D.new()
		var lb := BoxMesh.new()
		lb.size = Vector3(float(geo["half_w"]) * 1.62, 0.055, 0.36)
		lip.mesh = lb
		lip.material_override = paint
		lip.position = Vector3(0, sy + 0.045, sz + 0.08)
		lip.rotation_degrees = Vector3(-14, 0, 0)
		root.add_child(lip)
		return
	var big := kind == 3
	var post_h := 0.5 if big else 0.26
	var span := 1.12 if big else 0.98
	var chord := 1.7 if big else 1.25
	var post_x := 0.62 if big else 0.5
	for side in [-1.0, 1.0]:
		var post := MeshInstance3D.new()
		var pb := BoxMesh.new()
		pb.size = Vector3(0.07, post_h, 0.16)
		post.mesh = pb
		post.material_override = trim
		post.position = Vector3(post_x * side, sy + post_h * 0.5, sz + 0.05)
		root.add_child(post)
	# Cánh gió dạng cánh máy bay (loft theo sải cánh)
	var wing_y := sy + post_h + 0.02
	var foil := [Vector2(-0.3, 0.0), Vector2(-0.16, 0.07), Vector2(0.05, 0.08), Vector2(0.26, 0.03), Vector2(0.24, 0.0), Vector2(0.06, -0.02), Vector2(-0.18, -0.04)]
	var rings: Array = []
	var n_st := 9
	var tilt := -0.16
	for i in n_st:
		var k := float(i) / float(n_st - 1)
		var x := lerpf(-span, span, k)
		var taper := 1.0 - 0.18 * pow(absf(k - 0.5) * 2.0, 2.0)
		var ring := PackedVector3Array()
		for pt in foil:
			var zz: float = pt.x * chord * taper
			var yy: float = pt.y * chord * taper
			var ry := yy * cos(tilt) - zz * sin(tilt)
			var rz := yy * sin(tilt) + zz * cos(tilt)
			ring.append(Vector3(x, ry, rz))
		rings.append(ring)
	var wing := MeshInstance3D.new()
	wing.mesh = MeshKit.loft(rings, true, true)
	wing.material_override = paint
	wing.position = Vector3(0, wing_y, sz)
	root.add_child(wing)
	for side in [-1.0, 1.0]:
		var ep := MeshInstance3D.new()
		var eb := BoxMesh.new()
		eb.size = Vector3(0.05, 0.3 if big else 0.24, chord * 0.72)
		ep.mesh = eb
		ep.material_override = trim
		ep.position = Vector3(span * side, wing_y + 0.02, sz + 0.04)
		ep.rotation_degrees = Vector3(-9, 0, 0)
		root.add_child(ep)


func _build_engine(root: Node3D, d: Dictionary, geo: Dictionary, paint: Material, chrome: Material, trim: Material, accent: Material) -> void:
	var kind: int = clampi(int(d["engine"]), 0, ENGINE_INFO.size() - 1)
	var hz: float = geo["hood_z"]
	var top_y := _body_top_at(geo, hz)
	if kind == 0:
		var scoop := MeshInstance3D.new()
		var sb := BoxMesh.new()
		sb.size = Vector3(0.62, 0.13, 0.95)
		scoop.mesh = sb
		scoop.material_override = trim
		scoop.position = Vector3(0, top_y + 0.05, hz)
		scoop.rotation_degrees = Vector3(2.0, 0, 0)
		root.add_child(scoop)
		var slit := MeshInstance3D.new()
		var slb := BoxMesh.new()
		slb.size = Vector3(0.5, 0.05, 0.07)
		slit.mesh = slb
		slit.material_override = chrome
		slit.position = Vector3(0, top_y + 0.085, hz + 0.44)
		root.add_child(slit)
	elif kind == 1:
		# Máy nén siêu nạp khổng lồ + 4 họng nạp
		var blower := MeshInstance3D.new()
		var bb := BoxMesh.new()
		bb.size = Vector3(0.58, 0.24, 0.88)
		blower.mesh = bb
		blower.material_override = chrome
		blower.position = Vector3(0, top_y + 0.13, hz)
		root.add_child(blower)
		for i in 3:
			var rib := MeshInstance3D.new()
			var rb := BoxMesh.new()
			rb.size = Vector3(0.5, 0.05, 0.1)
			rib.mesh = rb
			rib.material_override = trim
			rib.position = Vector3(0, top_y + 0.26, hz - 0.26 + float(i) * 0.26)
			root.add_child(rib)
		for sx in [-1.0, 1.0]:
			for sz2 in [-1.0, 1.0]:
				var stack := MeshInstance3D.new()
				var sc := CylinderMesh.new()
				sc.top_radius = 0.075
				sc.bottom_radius = 0.06
				sc.height = 0.3
				stack.mesh = sc
				stack.material_override = chrome
				stack.position = Vector3(0.44 * sx, top_y + 0.2, hz + 0.17 * sz2)
				root.add_child(stack)
		var pulley := MeshInstance3D.new()
		var pc := CylinderMesh.new()
		pc.top_radius = 0.13
		pc.bottom_radius = 0.13
		pc.height = 0.08
		pulley.mesh = pc
		pulley.material_override = trim
		pulley.rotation_degrees = Vector3(90, 0, 0)
		pulley.position = Vector3(0, top_y + 0.14, hz + 0.54)
		root.add_child(pulley)
	else:
		# Điện: dải sáng và cánh tản nhiệt phát sáng
		var strip := MeshInstance3D.new()
		var stb := BoxMesh.new()
		stb.size = Vector3(float(geo["half_w"]) * 1.4, 0.03, 0.1)
		strip.mesh = stb
		strip.material_override = accent
		strip.position = Vector3(0, top_y + 0.02, hz + 0.12)
		root.add_child(strip)
		for i in 2:
			var fin := MeshInstance3D.new()
			var fb := BoxMesh.new()
			fb.size = Vector3(0.05, 0.1, 0.8)
			fin.mesh = fb
			fin.material_override = accent
			fin.position = Vector3((0.24 + float(i) * 0.16) * (-1.0 if i == 0 else 1.0), top_y + 0.05, hz - 0.1)
			root.add_child(fin)


func _build_wheels(root: Node3D, d: Dictionary, geo: Dictionary, rubber: Material, chrome: Material, accent: Material) -> Array:
	var kind: int = clampi(int(d["wheel"]), 0, WHEEL_INFO.size() - 1)
	var r: float = geo["wheel_r"]
	var spins: Array = []
	var steers: Array = []
	var rim_mat: StandardMaterial3D
	var spoke_count := 5
	match kind:
		0:
			rim_mat = GCommon.mat(Color(0.78, 0.8, 0.85), 1.0, 0.16)
			spoke_count = 5
		1:
			rim_mat = GCommon.mat(Color(0.09, 0.095, 0.11), 0.9, 0.24)
			spoke_count = 6
		_:
			rim_mat = GCommon.mat(Color(0.92, 0.92, 0.89), 0.45, 0.28)
			spoke_count = 8
	rim_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var hub_mat: StandardMaterial3D = chrome if kind != 1 else accent
	hub_mat.cull_mode = BaseMaterial3D.CULL_DISABLED

	var tire_profile := PackedVector2Array([Vector2(0.6 * r, -0.14), Vector2(0.92 * r, -0.17), Vector2(r, -0.11), Vector2(r, 0.11), Vector2(0.92 * r, 0.17), Vector2(0.6 * r, 0.14)])
	var tire_mesh := MeshKit.revolve(tire_profile, 26, true, true)
	var rim_inner := 0.55 if kind == 2 else 0.62
	var rim_profile := PackedVector2Array([Vector2(0.02, -0.12), Vector2(rim_inner * r, -0.135), Vector2(rim_inner * r + 0.02, 0.0), Vector2(rim_inner * r, 0.135), Vector2(0.02, 0.12)])
	var rim_mesh := MeshKit.revolve(rim_profile, 26, true, true)
	var spoke_mesh := BoxMesh.new()
	spoke_mesh.size = Vector3(0.115 * r, 0.52 * r, 0.07 * r)
	var hub_mesh := CylinderMesh.new()
	hub_mesh.top_radius = 0.13 * r
	hub_mesh.bottom_radius = 0.15 * r
	hub_mesh.height = 0.3 * r
	hub_mesh.radial_segments = 12

	var positions := [
		[float(geo["half_w"]) + 0.02, float(geo["front_z"]), true],
		[-(float(geo["half_w"]) + 0.02), float(geo["front_z"]), true],
		[float(geo["half_w"]) + 0.02, float(geo["rear_z"]), false],
		[-(float(geo["half_w"]) + 0.02), float(geo["rear_z"]), false],
	]
	for pos in positions:
		var pivot := Node3D.new()
		pivot.position = Vector3(pos[0], r, pos[1])
		if pos[0] < 0.0:
			pivot.rotation.y = PI
		root.add_child(pivot)
		if bool(pos[2]):
			steers.append(pivot)
		var spin := Node3D.new()
		pivot.add_child(spin)
		spins.append(spin)
		var align := Node3D.new()
		align.rotation_degrees = Vector3(0, 90, 0)
		spin.add_child(align)
		var tire := MeshInstance3D.new()
		tire.mesh = tire_mesh
		tire.material_override = rubber
		align.add_child(tire)
		var rim := MeshInstance3D.new()
		rim.mesh = rim_mesh
		rim.material_override = rim_mat
		align.add_child(rim)
		for side in [-1.0, 1.0]:
			for k in spoke_count:
				var sp := MeshInstance3D.new()
				sp.mesh = spoke_mesh
				sp.material_override = rim_mat
				var a := TAU * float(k) / float(spoke_count)
				sp.position = Vector3(0, 0.3 * r, 0.12 * r * side)
				sp.rotation.z = a
				align.add_child(sp)
		var hub := MeshInstance3D.new()
		hub.mesh = hub_mesh
		hub.material_override = hub_mat
		hub.rotation_degrees = Vector3(90, 0, 0)
		align.add_child(hub)
		if kind == 1:
			var caliper := MeshInstance3D.new()
			var cbx := BoxMesh.new()
			cbx.size = Vector3(0.1 * r, 0.24 * r, 0.06 * r)
			caliper.mesh = cbx
			caliper.material_override = accent
			caliper.position = Vector3(0.36 * r, 0, 0.09 * r)
			align.add_child(caliper)
	return [spins, steers]


func _rebuild_car() -> void:
	if not _car_vis.is_empty():
		_car_vis["root"].queue_free()
	_car_vis = _build_car_visual(design)
	_car_holder.add_child(_car_vis["root"])
	if _drive_root != null:
		if not _drive_vis.is_empty():
			_drive_vis["root"].queue_free()
		_drive_vis = _build_car_visual(design)
		_drive_root.add_child(_drive_vis["root"])


# ============================================================================
# Thông số
# ============================================================================

func _compute_stats() -> Dictionary:
	var b: Dictionary = BODY_INFO[int(design["body"])]
	var c: Dictionary = CABIN_INFO[int(design["cabin"])]
	var s: Dictionary = SPOILER_INFO[int(design["spoiler"])]
	var w: Dictionary = WHEEL_INFO[int(design["wheel"])]
	var e: Dictionary = ENGINE_INFO[int(design["engine"])]
	var p: Dictionary = PAINTS[int(design["paint"])]
	var product := func(key: String) -> float:
		var out := 1.0
		for d in [b, c, s, w, e]:
			if d.has(key):
				out *= float(d[key])
		return out
	var spd := clampf(250.0 * float(product.call("speed")), 150.0, 420.0)
	var acc := clampf(3.7 / maxf(float(product.call("accel")), 0.2), 1.8, 9.0)
	var hand := clampf(72.0 * float(product.call("handling")), 35.0, 100.0)
	var style := clampf(40.0 + (float(s["style"]) + float(w["style"]) + float(e["style"]) + float(p["style"])) * 130.0 + (float(c["style"]) - 0.9) * 40.0, 0.0, 100.0)
	return {"speed": spd, "accel": acc, "handling": hand, "style": style}


func _update_stats_ui() -> void:
	stats = _compute_stats()
	_stat_ui["speed"]["val"].text = "%d km/h" % int(round(float(stats["speed"])))
	_stat_ui["speed"]["bar"].value = clampf((float(stats["speed"]) - 140.0) / 280.0, 0.0, 1.0) * 100.0
	_stat_ui["accel"]["val"].text = "%.2f giây" % float(stats["accel"])
	_stat_ui["accel"]["bar"].value = clampf((7.5 - float(stats["accel"])) / 5.5, 0.0, 1.0) * 100.0
	_stat_ui["handling"]["val"].text = "%d / 100" % int(round(float(stats["handling"])))
	_stat_ui["handling"]["bar"].value = float(stats["handling"])
	_stat_ui["style"]["val"].text = "%d / 100" % int(round(float(stats["style"])))
	_stat_ui["style"]["bar"].value = float(stats["style"])


# ============================================================================
# Giao diện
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


func _build_interface() -> void:
	_ui_layer = CanvasLayer.new()
	_ui_layer.layer = 5
	add_child(_ui_layer)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_layer.add_child(root)

	# ---------------- Giao diện xưởng ----------------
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
	var title_box := VBoxContainer.new()
	title_box.add_theme_constant_override("separation", -2)
	title_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(title_box)
	var trow := HBoxContainer.new()
	trow.add_theme_constant_override("separation", 10)
	trow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	title_box.add_child(trow)
	trow.add_child(UiKit.label("XƯỞNG SIÊU XE", 30, UiKit.C_TEXT, "black"))
	var chip3d := UiKit.chip("3D", _accent_col, 13)
	chip3d.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	trow.add_child(chip3d)
	title_box.add_child(UiKit.label("Lắp ráp từng bộ phận  •  Sơn xe  •  Chạy thử tính giờ", 13, UiKit.C_MUTED, "semi"))

	var rec_panel := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.1), 12)
	rec_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(rec_panel)
	var recv := VBoxContainer.new()
	recv.add_theme_constant_override("separation", -2)
	recv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rec_panel.add_child(recv)
	var rcap := UiKit.label("VÒNG ĐUA NHANH NHẤT", 11, UiKit.C_MUTED, "bold")
	rcap.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	recv.add_child(rcap)
	_lbl_record = UiKit.label(UiKit.format_lap(_drive_best_lap), 24, Color(_accent_col.r, _accent_col.g, _accent_col.b).lightened(0.35), "display")
	_lbl_record.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	recv.add_child(_lbl_record)

	var menu_btn := UiKit.ghost_button("VỀ MENU", 15, UiKit.C_TEXT, 44)
	menu_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	menu_btn.pressed.connect(func():
		Audio.sfx("click")
		App.goto_menu())
	head.add_child(menu_btn)

	# Bảng trái: bộ phận
	var left := UiKit.panel(Color(0.055, 0.064, 0.105, 0.93), 20, Color(1, 1, 1, 0.1), 18, 16)
	left.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	left.offset_left = 30
	left.offset_top = 112
	left.offset_bottom = -104
	left.custom_minimum_size = Vector2(360, 0)
	_build_root.add_child(left)
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 10)
	left.add_child(lv)
	lv.add_child(UiKit.label("BỘ PHẬN XE", 13, UiKit.C_MUTED, "bold"))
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
	_options_title = UiKit.label("CHỌN THÂN XE", 13, _accent_col.lightened(0.3), "bold")
	lv.add_child(_options_title)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus = false
	lv.add_child(scroll)
	_options_box = VBoxContainer.new()
	_options_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_options_box.add_theme_constant_override("separation", 8)
	scroll.add_child(_options_box)

	# Bảng phải: thông số
	var right := UiKit.panel(Color(0.055, 0.064, 0.105, 0.93), 20, Color(1, 1, 1, 0.1), 18, 16)
	right.set_anchors_and_offsets_preset(Control.PRESET_RIGHT_WIDE)
	right.offset_right = -30
	right.offset_left = -330
	right.offset_top = 112
	right.offset_bottom = -104
	_build_root.add_child(right)
	var rv := VBoxContainer.new()
	rv.add_theme_constant_override("separation", 12)
	right.add_child(rv)
	rv.add_child(UiKit.label("THÔNG SỐ XE", 13, UiKit.C_MUTED, "bold"))
	rv.add_child(_stat_row("Tốc độ tối đa", "speed", Color(0.35, 0.8, 1.0)))
	rv.add_child(_stat_row("Tăng tốc 0-100 km/h", "accel", Color(1.0, 0.72, 0.3)))
	rv.add_child(_stat_row("Độ bám đường", "handling", Color(0.5, 0.95, 0.6)))
	rv.add_child(_stat_row("Phong cách", "style", Color(0.88, 0.6, 1.0)))
	rv.add_child(UiKit.hsep())
	var tip := UiKit.label("Kéo chuột để xoay xe. Mọi thay đổi được lưu tự động.", 12, UiKit.C_MUTED, "medium")
	tip.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rv.add_child(tip)

	# Nút chạy thử dưới cùng
	var run_btn := UiKit.button("CHẠY THỬ TRÊN ĐƯỜNG ĐUA", _accent_col, 21, 58)
	run_btn.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	run_btn.offset_left = -210
	run_btn.offset_right = 210
	run_btn.offset_top = -86
	run_btn.offset_bottom = -28
	run_btn.pressed.connect(_start_drive)
	_build_root.add_child(run_btn)

	# ---------------- HUD chạy thử ----------------
	_drive_ui = Control.new()
	_drive_ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_drive_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_drive_ui.visible = false
	root.add_child(_drive_ui)

	var back_btn := UiKit.ghost_button("VỀ XƯỞNG (ESC)", 15, UiKit.C_TEXT, 44)
	back_btn.position = Vector2(26, 22)
	back_btn.pressed.connect(_exit_drive)
	_drive_ui.add_child(back_btn)

	var timer_panel := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.12), 12)
	timer_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	timer_panel.offset_left = -170
	timer_panel.offset_right = 170
	timer_panel.offset_top = 20
	timer_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_drive_ui.add_child(timer_panel)
	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", -2)
	tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	timer_panel.add_child(tv)
	_lbl_drive_time = UiKit.label("0:00.00", 44, UiKit.C_TEXT, "display")
	_lbl_drive_time.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tv.add_child(_lbl_drive_time)
	_lbl_drive_record = UiKit.label("Kỷ lục " + UiKit.format_lap(_drive_best_lap), 12, UiKit.C_MUTED, "semi")
	_lbl_drive_record.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tv.add_child(_lbl_drive_record)

	_lbl_drive_hint = UiKit.label("", 22, Color(1.0, 0.85, 0.45), "bold")
	_lbl_drive_hint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_lbl_drive_hint.offset_left = -500
	_lbl_drive_hint.offset_right = 500
	_lbl_drive_hint.offset_top = 128
	_lbl_drive_hint.offset_bottom = 164
	_lbl_drive_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_drive_hint.add_theme_constant_override("outline_size", 8)
	_lbl_drive_hint.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.6))
	_drive_ui.add_child(_lbl_drive_hint)

	var sp_panel := UiKit.panel(UiKit.C_PANEL, 20, Color(1, 1, 1, 0.12), 16)
	sp_panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	sp_panel.offset_left = -250
	sp_panel.offset_right = -26
	sp_panel.offset_top = -150
	sp_panel.offset_bottom = -26
	sp_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_drive_ui.add_child(sp_panel)
	var spv := VBoxContainer.new()
	spv.add_theme_constant_override("separation", 2)
	spv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sp_panel.add_child(spv)
	var spRow := HBoxContainer.new()
	spRow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	spv.add_child(spRow)
	_lbl_speed = UiKit.label("0", 46, UiKit.C_TEXT, "display")
	_lbl_speed.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_lbl_speed.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	spRow.add_child(_lbl_speed)
	var unit := UiKit.label("km/h", 15, UiKit.C_MUTED, "bold")
	unit.size_flags_vertical = Control.SIZE_SHRINK_END
	spRow.add_child(unit)
	_speed_bar = UiKit.progress(0, 100, _accent_col, 10)
	spv.add_child(_speed_bar)
	_lbl_cp = UiKit.label("Cổng 0 / 4", 12, UiKit.C_MUTED, "semi")
	_lbl_cp.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	spv.add_child(_lbl_cp)

	var dhint := UiKit.label("W/S ga & phanh   •   A/D lái   •   Space phanh tay   •   Đi qua các vòng sáng theo thứ tự", 13, Color(0.92, 0.95, 1.0, 0.7), "semi")
	dhint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	dhint.offset_left = -470
	dhint.offset_right = 470
	dhint.offset_top = -38
	dhint.offset_bottom = -14
	dhint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_drive_ui.add_child(dhint)

	_drive_overlay = Control.new()
	_drive_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_drive_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_drive_overlay.visible = false
	_drive_ui.add_child(_drive_overlay)

	_refresh_options()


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
		"cabin": list = CABIN_INFO
		"spoiler": list = SPOILER_INFO
		"wheel": list = WHEEL_INFO
		"engine": list = ENGINE_INFO
		"paint": list = PAINTS
	for i in list.size():
		var item: Dictionary = list[i]
		var title := str(item["name"])
		var cb := _on_option_picked.bind(i)
		var btn: Button
		if current_slot == "paint":
			# Nút màu có ô vuông màu
			btn = _paint_button(item, int(design["paint"]) == i, cb)
		else:
			btn = _choice_button(title, str(item["desc"]), int(design[current_slot]) == i, _accent_col, cb)
		_options_box.add_child(btn)


func _paint_button(item: Dictionary, selected: bool, cb: Callable) -> Button:
	var b := _choice_button(str(item["name"]), str(item["desc"]), selected, _accent_col, cb)
	var m: MarginContainer = b.get_child(0)
	m.add_theme_constant_override("margin_left", 50)
	var sw := PanelContainer.new()
	var col: Color = item["color"]
	var sb := UiKit.style(col, 9, Color(1, 1, 1, 0.55), 1, 0)
	sw.add_theme_stylebox_override("panel", sb)
	sw.position = Vector2(12, 12)
	sw.custom_minimum_size = Vector2(30, 30)
	sw.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(sw)
	return b


func _on_option_picked(idx: int) -> void:
	if mode != "build":
		return
	design[current_slot] = idx
	App.save_design("garage", design)
	Audio.sfx("place", -3.0)
	_rebuild_car()
	_update_stats_ui()
	_refresh_options()


# ============================================================================
# Đường đua & chế độ lái thử
# ============================================================================

func _track_point(t: float) -> Vector3:
	return Vector3(TRACK_RX * sin(t), 0.0, TRACK_RZ * cos(t))


func _track_tangent(t: float) -> Vector3:
	var d := Vector3(TRACK_RX * cos(t), 0.0, -TRACK_RZ * sin(t))
	return d.normalized()


func _build_drive_world() -> void:
	if _drive_root != null:
		return
	_drive_root = Node3D.new()
	add_child(_drive_root)
	_drive_root.visible = false
	_drive_root.get_node_or_null("x")
	# Cỏ
	var grass := MeshInstance3D.new()
	var gp := PlaneMesh.new()
	gp.size = Vector2(420, 420)
	grass.mesh = gp
	var gm := StandardMaterial3D.new()
	var tex_path := "res://assets/textures/grass.png"
	if ResourceLoader.exists(tex_path):
		gm.albedo_texture = load(tex_path)
		gm.uv1_scale = Vector3(70, 70, 1)
		gm.albedo_color = Color(1, 1, 1)
	else:
		gm.albedo_color = Color(0.16, 0.34, 0.16)
	gm.roughness = 0.95
	grass.material_override = gm
	grass.position = Vector3(0, -0.06, 0)
	_drive_root.add_child(grass)

	# Đường đua dạng dải
	var pts := PackedVector3Array()
	var n := 120
	for i in n:
		pts.append(_track_point(TAU * float(i) / float(n)))
	var edge := MeshInstance3D.new()
	edge.mesh = MeshKit.ribbon(pts, ROAD_HALF * 2.0 + 0.9, 0.02)
	var edge_mat := GCommon.mat(Color(0.92, 0.92, 0.9), 0.0, 0.7)
	edge_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	edge.material_override = edge_mat
	_drive_root.add_child(edge)
	var road := MeshInstance3D.new()
	road.mesh = MeshKit.ribbon(pts, ROAD_HALF * 2.0, 0.035)
	var road_mat := GCommon.mat(Color(0.055, 0.06, 0.075), 0.05, 0.82)
	road_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	road.material_override = road_mat
	_drive_root.add_child(road)
	# Vạch giữa nét đứt
	for i in 60:
		if i % 2 == 1:
			continue
		var t := TAU * (float(i) + 0.5) / 60.0
		var p := _track_point(t)
		var dash := MeshInstance3D.new()
		var db := BoxMesh.new()
		db.size = Vector3(0.16, 0.012, 2.2)
		dash.mesh = db
		dash.material_override = edge_mat
		dash.position = Vector3(p.x, 0.045, p.z)
		var tg := _track_tangent(t)
		dash.rotation.y = atan2(tg.x, tg.z)
		_drive_root.add_child(dash)

	# Vạch xuất phát kẻ ô caro
	var start_p := _track_point(0.0)
	for row in 2:
		for col in 9:
			var sq := MeshInstance3D.new()
			var sbx := BoxMesh.new()
			sbx.size = Vector3(0.85, 0.012, 0.88)
			sq.mesh = sbx
			var colr := Color(0.95, 0.95, 0.95) if (row + col) % 2 == 0 else Color(0.04, 0.04, 0.05)
			sq.material_override = GCommon.mat(colr, 0.0, 0.7)
			sq.position = Vector3(-0.45 + float(row) * 0.9, 0.05, start_p.z - ROAD_HALF + 0.46 + float(col) * 0.9)
			_drive_root.add_child(sq)

	# Cổng kiểm soát (vòng sáng)
	var cp_colors := [Color(0.4, 0.9, 1.0), Color(1.0, 0.8, 0.35), Color(0.55, 1.0, 0.6), Color(0.95, 0.6, 1.0)]
	for i in 4:
		var t := TAU * float(i) / 4.0
		var p := _track_point(t)
		var tg := _track_tangent(t)
		var holder := Node3D.new()
		holder.position = Vector3(p.x, 3.4, p.z)
		holder.rotation.y = atan2(tg.x, tg.z)
		_drive_root.add_child(holder)
		var ring := MeshInstance3D.new()
		var tor := TorusMesh.new()
		tor.inner_radius = 3.3
		tor.outer_radius = 3.65
		tor.rings = 48
		tor.ring_segments = 10
		ring.mesh = tor
		var mat := GCommon.additive_mat(Color(cp_colors[i].r, cp_colors[i].g, cp_colors[i].b, 0.9), 1.6)
		ring.material_override = mat
		ring.rotation_degrees = Vector3(90, 0, 0)
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(ring)
		_cp_nodes.append(holder)
		_cp_mats.append(mat)
		# Cột mốc hai bên cổng
		for side in [-1.0, 1.0]:
			var post := MeshInstance3D.new()
			var pb := BoxMesh.new()
			pb.size = Vector3(0.28, 4.0, 0.28)
			post.mesh = pb
			post.material_override = GCommon.mat(Color(0.9, 0.9, 0.92), 0.2, 0.5)
			var sidev := Vector3(tg.z, 0, -tg.x)
			post.position = Vector3(p.x, 1.9, p.z) + sidev * (ROAD_HALF + 0.7) * side
			_drive_root.add_child(post)

	# Đồi và núi xa
	var hill_mat := GCommon.mat(Color(0.16, 0.32, 0.2), 0.0, 0.95)
	for i in 7:
		var a := TAU * float(i) / 7.0 + 0.4
		var hill := MeshInstance3D.new()
		var hs := SphereMesh.new()
		hs.radius = 1.0
		hs.height = 2.0
		hs.radial_segments = 24
		hs.rings = 12
		hill.mesh = hs
		hill.material_override = hill_mat
		var rr := _rng.randf_range(92.0, 128.0)
		hill.position = Vector3(cos(a) * rr, -3.0, sin(a) * rr)
		hill.scale = Vector3(_rng.randf_range(26.0, 44.0), _rng.randf_range(9.0, 19.0), _rng.randf_range(22.0, 36.0))
		_drive_root.add_child(hill)

	# Cây thông mùa thu quanh đường đua
	var trees := ["tree_pine_orange_large.gltf", "tree_pine_yellow_large.gltf", "tree_dead_large.gltf", "tree_pine_orange_medium.gltf", "tree_pine_yellow_medium.gltf"]
	var placed := 0
	var attempts := 0
	while placed < 34 and attempts < 120:
		attempts += 1
		var t2 := _rng.randf() * TAU
		var e := _rng.randf_range(1.52, 1.95)
		var p2 := Vector3(TRACK_RX * e * sin(t2), 0, TRACK_RZ * e * cos(t2))
		var tree := GCommon.model("res://assets/kaykit/halloween/gltf/" + str(trees[placed % trees.size()]))
		_drive_root.add_child(tree)
		tree.position = p2
		tree.rotation.y = _rng.randf() * TAU
		tree.scale = Vector3.ONE * _rng.randf_range(1.6, 2.3)
		placed += 1
	# Hàng rào cột đá hai bên một số đoạn
	for i in 26:
		var t3 := TAU * float(i) / 26.0 + 0.12
		var side3 := 1.0 if i % 2 == 0 else -1.0
		var p3 := _track_point(t3)
		var tg3 := _track_tangent(t3)
		var sidev3 := Vector3(tg3.z, 0, -tg3.x)
		var post2 := MeshInstance3D.new()
		var pbx := CylinderMesh.new()
		pbx.top_radius = 0.3
		pbx.bottom_radius = 0.36
		pbx.height = 1.9
		pbx.radial_segments = 8
		post2.mesh = pbx
		post2.material_override = GCommon.mat(Color(0.82, 0.8, 0.76), 0.05, 0.7)
		post2.position = p3 + sidev3 * (ROAD_HALF + 1.9) * side3 + Vector3(0, 0.95, 0)
		post2.rotation.z = TAU * float(i) / 13.0
		_drive_root.add_child(post2)

	# Mây
	var cloud_mat := GCommon.mat(Color(1, 1, 1), 0.0, 1.0, Color(1, 1, 1), 0.25)
	for i in 12:
		var cl := MeshInstance3D.new()
		var cs := SphereMesh.new()
		cs.radius = 1.0
		cs.height = 2.0
		cs.radial_segments = 16
		cs.rings = 8
		cl.mesh = cs
		cl.material_override = cloud_mat
		cl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var a2 := _rng.randf() * TAU
		var rr2 := _rng.randf_range(60.0, 190.0)
		cl.position = Vector3(cos(a2) * rr2, _rng.randf_range(48.0, 82.0), sin(a2) * rr2)
		cl.scale = Vector3(_rng.randf_range(12.0, 26.0), _rng.randf_range(3.0, 6.0), _rng.randf_range(9.0, 18.0))
		_drive_root.add_child(cl)


func _start_drive() -> void:
	if mode != "build":
		return
	Audio.sfx("click")
	_build_drive_world()
	if _drive_vis.is_empty():
		_drive_vis = _build_car_visual(design)
		_drive_root.add_child(_drive_vis["root"])
	mode = "drive"
	drive_state = "run"
	showroom_toggle(false)
	_drive_root.visible = true
	_we.environment = _env_drive
	var sun := get_node_or_null("DriveSun")
	if sun != null:
		sun.visible = true
	_build_root.visible = false
	_drive_ui.visible = true
	_drive_overlay.visible = false
	UiKit.clear_children(_drive_overlay)
	_reset_drive()


func showroom_toggle(on: bool) -> void:
	_showroom_root.visible = on


func _reset_drive() -> void:
	stats = _compute_stats()
	drive_state = "run"
	_drive_overlay.visible = false
	UiKit.clear_children(_drive_overlay)
	var t0 := -0.24
	_d_pos = _track_point(t0)
	var tg := _track_tangent(t0)
	_d_yaw = atan2(tg.x, tg.z)
	_d_speed = 0.0
	_d_steer = 0.0
	_d_slide = 0.0
	_d_lap_t = 0.0
	_d_lap_active = false
	_d_next_cp = 0
	_d_wheel_spin = 0.0
	_d_cam_t = 0.0
	var fwd := Vector3(sin(_d_yaw), 0, cos(_d_yaw))
	_d_cam_pos = _d_pos - fwd * 8.5 + Vector3(0, 3.8, 0)
	_camera.fov = 62.0
	if not _drive_vis.is_empty():
		_sync_drive_car()
		_camera.position = _d_cam_pos
		_camera.look_at(_d_pos + fwd * 5.0 + Vector3(0, 1.1, 0), Vector3.UP)


func _exit_drive() -> void:
	if mode != "drive":
		return
	Audio.sfx("click")
	mode = "build"
	_drive_root.visible = false
	showroom_toggle(true)
	var sun := get_node_or_null("DriveSun")
	if sun != null:
		sun.visible = false
	_we.environment = _env_show
	_build_root.visible = true
	_drive_ui.visible = false
	_camera.fov = 38.0
	_camera.position = Vector3(7.4, 3.3, 9.2)
	_camera.look_at(Vector3(0, 0.95, 0), Vector3.UP)
	_lbl_record.text = UiKit.format_lap(_drive_best_lap)


func _sync_drive_car() -> void:
	if _drive_vis.is_empty():
		return
	_drive_vis["root"].position = Vector3(_d_pos.x, 0.04, _d_pos.z)
	_drive_vis["root"].rotation.y = _d_yaw
	var wr: float = _drive_vis["wheel_r"]
	for sp in _drive_vis["wheel_spins"]:
		sp.rotation.x = _d_wheel_spin / wr
	for st in _drive_vis["wheel_steers"]:
		st.rotation.y = (PI if st.position.x < 0.0 else 0.0) + _d_steer * 0.42


func _update_drive(delta: float) -> void:
	_prune_particles_orbs()
	# Nhấp nháy cổng kế tiếp
	for i in _cp_nodes.size():
		var holder: Node3D = _cp_nodes[i]
		var mat: StandardMaterial3D = _cp_mats[i]
		var active: bool = drive_state == "run" and i == _d_next_cp
		var pulse := 0.5 + 0.5 * sin(_d_cam_t * 5.0)
		if active:
			mat.albedo_color.a = 0.65 + 0.35 * pulse
			mat.emission_energy_multiplier = 1.4 + 1.2 * pulse
			holder.scale = Vector3.ONE * (1.0 + 0.04 * pulse)
		else:
			mat.albedo_color.a = 0.18
			mat.emission_energy_multiplier = 0.6
			holder.scale = Vector3.ONE

	if drive_state != "run":
		_camera.position = _camera.position.lerp(_d_pos + Vector3(6.0, 3.4, 7.5), 1.0 - exp(-2.0 * delta))
		_camera.look_at(_d_pos + Vector3(0, 0.8, 0), Vector3.UP)
		return

	_d_cam_t += delta
	# Điều khiển
	var thr := 0.0
	if TouchPad.down(KEY_W) or TouchPad.down(KEY_UP):
		thr += 1.0
	if TouchPad.down(KEY_S) or TouchPad.down(KEY_DOWN):
		thr -= 1.0
	var steer_in := 0.0
	if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
		steer_in += 1.0
	if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
		steer_in -= 1.0
	var handbrake := TouchPad.down(KEY_SPACE)
	if App.demo_mode:
		thr = 0.85
		var cp_demo := _track_point(TAU * float(_d_next_cp % 4) / 4.0)
		var to_demo := cp_demo - _d_pos
		var ang_demo := atan2(to_demo.x, to_demo.z)
		steer_in = clampf(wrapf(ang_demo - _d_yaw, -PI, PI) * 2.4, -1.0, 1.0)
	_d_throttle = thr
	var spd_kmh: float = stats["speed"]
	var max_spd: float = 22.0 + spd_kmh / 12.0
	var accel_ms: float = (100.0 / 3.6) / maxf(float(stats["accel"]), 0.5)
	# Mặt đường: trong hay ngoài đường đua
	var e_val := sqrt(pow(_d_pos.x / TRACK_RX, 2.0) + pow(_d_pos.z / TRACK_RZ, 2.0))
	var on_road := absf(e_val - 1.0) < 0.34
	if not on_road:
		max_spd *= 0.55
		accel_ms *= 0.6
	if thr > 0.0:
		if _d_speed < 0.0:
			_d_speed = minf(0.0, _d_speed + 26.0 * delta)
		else:
			_d_speed += accel_ms * delta * clampf(1.0 - _d_speed / max_spd, 0.0, 1.0)
	elif thr < 0.0:
		if _d_speed > 0.3:
			_d_speed = maxf(0.0, _d_speed - 24.0 * delta)
		else:
			_d_speed = maxf(-11.0, _d_speed - 9.0 * delta)
	else:
		var drag := (3.2 + 0.018 * _d_speed * _d_speed + (0.0 if on_road else 9.0)) * delta
		if absf(_d_speed) <= drag:
			_d_speed = 0.0
		else:
			_d_speed -= signf(_d_speed) * drag
	if handbrake:
		if absf(_d_speed) <= 34.0 * delta:
			_d_speed = 0.0
		else:
			_d_speed -= signf(_d_speed) * 34.0 * delta
	# Lái
	var hand_f: float = float(stats["handling"]) / 80.0
	var speed_f := clampf(absf(_d_speed) / 9.0, 0.0, 1.0)
	var turn_rate := (1.35 + 0.9 * hand_f) * speed_f * (1.0 - 0.42 * clampf(absf(_d_speed) / maxf(max_spd, 1.0), 0.0, 1.0))
	if handbrake:
		turn_rate *= 1.45
	var fwd_prev := Vector3(sin(_d_yaw), 0.0, cos(_d_yaw))
	var right_prev := Vector3(fwd_prev.z, 0.0, -fwd_prev.x)
	_d_steer = lerpf(_d_steer, steer_in, 1.0 - exp(-10.0 * delta))
	_d_yaw += _d_steer * turn_rate * delta * (1.0 if _d_speed >= 0.0 else -1.0)
	var fwd := Vector3(sin(_d_yaw), 0.0, cos(_d_yaw))
	var right := Vector3(fwd.z, 0.0, -fwd.x)
	# Vận tốc thật giữ hướng cũ một phần khi đầu xe quay: cua gấp hơi trượt, phanh tay thì drift
	var old_vel := fwd_prev * _d_speed + right_prev * _d_slide
	var v_long := old_vel.dot(fwd)
	var v_lat := old_vel.dot(right)
	var grip := 9.0
	if not on_road:
		grip = 4.5
	if handbrake:
		grip = 2.2
	v_lat *= exp(-grip * delta)
	_d_speed = v_long
	_d_slide = v_lat
	_d_pos += (fwd * v_long + right * v_lat) * delta
	_d_wheel_spin += _d_speed * delta
	_sync_drive_car()
	# Rung nhẹ theo tốc độ
	var wob := 0.012 * clampf(absf(_d_speed) / max_spd, 0.0, 1.0)
	_drive_vis["root"].rotation.z = -_d_steer * 0.045 * speed_f + sin(_d_cam_t * 23.0) * wob
	_drive_vis["root"].rotation.x = -clampf((thr - 0.0) * 0.022 * speed_f, -0.04, 0.04)

	# Đèn và bụi tốc độ
	if absf(_d_speed) > 4.0 and _rng.randf() < 0.3:
		_spawn_dust(_d_pos - fwd * 1.6 + Vector3(_rng.randf_range(-0.6, 0.6), 0.1, _rng.randf_range(-0.6, 0.6)) if on_road else _d_pos - fwd * 1.6 + Vector3(_rng.randf_range(-0.5, 0.5), 0.1, _rng.randf_range(-0.5, 0.5)), on_road)

	# Kiểm soát vòng đua
	if _d_lap_active:
		_d_lap_t += delta
	var cp_t := TAU * float(_d_next_cp % 4) / 4.0
	var cp_p := _track_point(cp_t)
	var dcp := Vector2(_d_pos.x - cp_p.x, _d_pos.z - cp_p.z).length()
	if dcp < ROAD_HALF + 1.4:
		# Đúng hướng: tích vô hướng với hướng đường > 0
		var tg := _track_tangent(cp_t)
		if fwd.dot(tg) > 0.2:
			if _d_next_cp == 0:
				if _d_lap_active:
					_finish_lap()
				else:
					_d_lap_active = true
					_d_lap_t = 0.0
					Audio.sfx("ring", -6.0)
			else:
				Audio.sfx("ring", -5.0, 1.0 + 0.06 * float(_d_next_cp))
				_ring_fx(cp_p, Color(0.5, 0.9, 1.0), 4.0, 0.5)
			_d_next_cp = (_d_next_cp + 1) % 4
			if _d_next_cp == 0:
				pass

	# Camera đuổi
	var cam_target := _d_pos - fwd * (8.2 + absf(_d_speed) * 0.03) + Vector3(0, 3.6, 0)
	_d_cam_pos = _d_cam_pos.lerp(cam_target, 1.0 - exp(-6.0 * delta))
	_camera.position = _d_cam_pos
	_camera.look_at(_d_pos + fwd * 5.0 + Vector3(0, 1.2, 0), Vector3.UP)
	_camera.fov = lerpf(_camera.fov, 60.0 + 12.0 * clampf(absf(_d_speed) / maxf(max_spd, 1.0), 0.0, 1.0), 1.0 - exp(-4.0 * delta))

	# HUD
	_lbl_drive_time.text = UiKit.format_lap(_d_lap_t) if _d_lap_active else "0:00.00"
	_lbl_speed.text = str(int(round(absf(_d_speed) * 3.6)))
	_speed_bar.value = clampf(absf(_d_speed) / maxf(max_spd, 1.0), 0.0, 1.0) * 100.0
	_lbl_cp.text = "Cổng %d / 4" % _d_next_cp
	if not _d_lap_active:
		_lbl_drive_hint.text = "Chạy qua vạch caro để bắt đầu tính giờ!"
	elif _d_next_cp == 0:
		_lbl_drive_hint.text = "Về đích! Chạy qua vạch caro để hoàn thành vòng"
	else:
		_lbl_drive_hint.text = "Đi qua vòng sáng tiếp theo  (%d / 4)" % _d_next_cp

	if App.demo_mode:
		_cam_t_drive_demo += delta


var _cam_t_drive_demo := 0.0
var _dust: Array = []


func _prune_particles_orbs() -> void:
	for i in range(_dust.size() - 1, -1, -1):
		var d: Dictionary = _dust[i]
		d["t"] = float(d["t"]) + get_process_delta_time()
		var node: MeshInstance3D = d["node"]
		node.position += d["vel"] * get_process_delta_time()
		if float(d["t"]) > 0.6:
			node.queue_free()
			_dust.remove_at(i)


func _spawn_dust(pos: Vector3, on_road: bool) -> void:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.22
	sm.height = 0.44
	sm.radial_segments = 8
	sm.rings = 4
	mi.mesh = sm
	var col := Color(0.55, 0.56, 0.6, 0.35) if on_road else Color(0.45, 0.38, 0.25, 0.45)
	mi.material_override = GCommon.additive_mat(col, 0.6)
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_drive_root.add_child(mi)
	_dust.append({"node": mi, "vel": Vector3(_rng.randf_range(-0.6, 0.6), _rng.randf_range(0.6, 1.4), _rng.randf_range(-0.6, 0.6)), "t": 0.0})


func _ring_fx(pos: Vector3, color: Color, radius: float, dur: float) -> void:
	var m := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.86
	torus.outer_radius = 1.0
	torus.rings = 40
	torus.ring_segments = 6
	m.mesh = torus
	m.material_override = GCommon.additive_mat(Color(color.r, color.g, color.b, 0.9), 1.4)
	m.position = Vector3(pos.x, 0.3, pos.z)
	m.rotation_degrees = Vector3(90, 0, 0)
	m.scale = Vector3.ONE * 0.3
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_drive_root.add_child(m)
	var tw := m.create_tween()
	tw.set_parallel(true)
	tw.tween_property(m, "scale", Vector3.ONE * radius, dur).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(m, "transparency", 1.0, dur)
	tw.chain().tween_callback(m.queue_free)


func _finish_lap() -> void:
	drive_state = "result"
	var lap := _d_lap_t
	_drive_best_lap = App.get_record("garage")
	var is_record := App.set_record("garage", lap, true)
	_drive_best_lap = App.get_record("garage")
	Audio.sfx("win", -2.0)
	_lbl_drive_record.text = "Kỷ lục " + UiKit.format_lap(_drive_best_lap)
	_show_drive_result(lap, is_record)


func _show_drive_result(lap: float, is_record: bool) -> void:
	UiKit.clear_children(_drive_overlay)
	_drive_overlay.visible = true
	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.03, 0.06, 0.62)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_drive_overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_drive_overlay.add_child(center)
	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 26, Color(_accent_col.r, _accent_col.g, _accent_col.b, 0.45), 34, 28)
	panel.custom_minimum_size = Vector2(540, 0)
	center.add_child(panel)
	var pv := VBoxContainer.new()
	pv.add_theme_constant_override("separation", 12)
	panel.add_child(pv)
	var t := UiKit.label("HOÀN THÀNH VÒNG ĐUA", 32, UiKit.C_TEXT, "black")
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(t)
	pv.add_child(UiKit.hsep())
	var cap := UiKit.label("THỜI GIAN VÒNG", 12, UiKit.C_MUTED, "bold")
	cap.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(cap)
	var time_lbl := UiKit.label(UiKit.format_lap(lap), 62, Color(_accent_col.r, _accent_col.g, _accent_col.b).lightened(0.35), "display")
	time_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(time_lbl)
	if is_record:
		var rc := UiKit.chip("KỶ LỤC MỚI!", UiKit.C_GOLD, 15)
		rc.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		pv.add_child(rc)
	var rating := "Xe đua đỉnh cao!"
	if lap > 26.0:
		rating = "Xe hơi nặng — thử động cơ mạnh hơn nhé!"
	elif lap > 19.0:
		rating = "Khá lắm! Tinh chỉnh thêm để nhanh hơn."
	elif lap > 14.5:
		rating = "Rất nhanh! Tay lái cứng đấy."
	var rl := UiKit.label(rating, 15, UiKit.C_MUTED, "semi")
	rl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(rl)
	var best_lbl := UiKit.label("Kỷ lục hiện tại: " + UiKit.format_lap(_drive_best_lap), 14, UiKit.C_MUTED, "semi")
	best_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(best_lbl)
	pv.add_child(UiKit.spacer(0, 4))
	var again := UiKit.button("CHẠY LẠI", _accent_col, 19, 52)
	again.pressed.connect(func():
		Audio.sfx("click")
		_reset_drive())
	pv.add_child(again)
	var back := UiKit.ghost_button("VỀ XƯỞNG LẮP XE", 16, UiKit.C_TEXT, 46)
	back.pressed.connect(_exit_drive)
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
		_update_drive(delta)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and mode == "build":
		_dragging = event.pressed
	elif event is InputEventMouseMotion and _dragging and mode == "build":
		_tt_angle += event.relative.x * 0.008
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_ESCAPE:
			if mode == "drive":
				if drive_state == "result":
					_exit_drive()
				else:
					_exit_drive()
			else:
				App.goto_menu()
			get_viewport().set_input_as_handled()
		elif mode == "drive" and drive_state == "result" and event.keycode == KEY_R:
			_reset_drive()
			get_viewport().set_input_as_handled()
