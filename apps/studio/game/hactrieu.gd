extends Node3D
## HẮC TRIỀU — sinh tồn roguelike 2.5D góc nhìn isometric.
## WASD di chuyển, tự động công kích, Shift/Space lướt, 1-3 chọn nâng cấp.

const ARENA := 21.0
const CAM_OFFSET := Vector3(17.0, 19.0, 17.0)
const DUNGEON := "res://assets/kaykit/dungeon/glb/"
const SKELETONS := "res://assets/kaykit/skeletons/"

const UPGRADES: Array[Dictionary] = [
	{"id": "damage", "name": "Lưỡi Thép", "desc": "+25% sát thương kiếm khí", "glyph": "S", "color": Color(1.0, 0.45, 0.45), "max": 8},
	{"id": "rate", "name": "Cuồng Phong", "desc": "+18% tốc độ công kích", "glyph": "T", "color": Color(1.0, 0.75, 0.3), "max": 6},
	{"id": "speed", "name": "Phong Hành", "desc": "+10% tốc độ di chuyển", "glyph": "B", "color": Color(0.45, 0.9, 1.0), "max": 5},
	{"id": "hp", "name": "Huyết Thạch", "desc": "+25 máu tối đa, hồi 30% máu", "glyph": "+", "color": Color(0.4, 0.95, 0.55), "max": 6},
	{"id": "multi", "name": "Phân Thân Kiếm", "desc": "+1 luồng kiếm khí mỗi lần bắn", "glyph": "3", "color": Color(0.7, 0.6, 1.0), "max": 4},
	{"id": "pierce", "name": "Xuyên Tâm", "desc": "Kiếm khí xuyên thêm 1 mục tiêu", "glyph": "X", "color": Color(1.0, 0.55, 0.85), "max": 3},
	{"id": "pickup", "name": "Tụ Linh", "desc": "+45% bán kính hút linh hồn", "glyph": "O", "color": Color(0.55, 0.85, 1.0), "max": 4},
	{"id": "dash", "name": "Ảnh Bộ", "desc": "-22% hồi chiêu lướt", "glyph": "L", "color": Color(0.8, 0.9, 0.55), "max": 4},
	{"id": "heal", "name": "Bình Máu", "desc": "Hồi ngay 40% máu tối đa", "glyph": "H", "color": Color(0.4, 0.95, 0.55), "max": 99},
]

const ENEMY_KINDS := {
	"minion": {"path": "Skeleton_Minion.glb", "hp": 22.0, "speed": 3.0, "dmg": 6.0, "xp": 3.0, "radius": 0.5, "scale": 0.88, "walk": ["Running_A", "Walking_A"]},
	"rogue": {"path": "Skeleton_Rogue.glb", "hp": 34.0, "speed": 4.2, "dmg": 8.0, "xp": 5.0, "radius": 0.5, "scale": 0.92, "walk": ["Running_A", "Walking_A"]},
	"warrior": {"path": "Skeleton_Warrior.glb", "hp": 78.0, "speed": 2.3, "dmg": 12.0, "xp": 9.0, "radius": 0.62, "scale": 1.05, "walk": ["Walking_A", "Running_A"]},
	"mage": {"path": "Skeleton_Mage.glb", "hp": 42.0, "speed": 2.6, "dmg": 9.0, "xp": 8.0, "radius": 0.5, "scale": 0.95, "walk": ["Walking_A", "Running_A"]},
}

# Trạng thái
var state := "playing"
var elapsed := 0.0
var kills := 0
var level := 1
var xp := 0.0
var xp_need := 10.0
var pending_levels := 0

# Chỉ số người chơi
var max_hp := 100.0
var hp := 100.0
var move_speed := 6.4
var damage := 16.0
var atk_rate := 2.0
var shot_count := 1
var pierce := 0
var pickup := 3.2
var dash_cooldown := 1.6
var up_counts := {}

# Biến runtime
var _p_pos := Vector3.ZERO
var _p_facing := Vector3(0, 0, 1)
var _dash_t := 0.0
var _dash_cd := 0.0
var _dash_dir := Vector3.ZERO
var _invuln := 0.0
var _atk_t := 0.35
var _spawn_t := 0.4
var _next_boss := 120.0
var _shake := 0.0
var _cam_target := Vector3.ZERO
var _demo_t := 0.0
var _prev_dash := false
var _cur_options: Array = []
var _banner_t := 0.0
var _hit_flash := 0.0
var _rng := RandomNumberGenerator.new()

# Node
var _p_node: Node3D
var _p_model: Node3D
var _p_anim: AnimationPlayer
var _p_light: OmniLight3D
var _camera: Camera3D
var _enemy_root: Node3D
var _fx_root: Node3D
var _gem_root: Node3D

# Thực thể
var _enemies: Array[Dictionary] = []
var _shots: Array[Dictionary] = []
var _eprojs: Array[Dictionary] = []
var _gems: Array[Dictionary] = []
var _rings: Array[Dictionary] = []

# Vật liệu dùng chung
var _mat_shot: StandardMaterial3D
var _mat_gem: StandardMaterial3D
var _mat_orb: StandardMaterial3D
var _mat_ring: StandardMaterial3D
var _shot_mesh: SphereMesh
var _gem_mesh: SphereMesh
var _orb_mesh: SphereMesh

# HUD
var _hud: Control
var _overlay: Control
var _lbl_timer: Label
var _lbl_record: Label
var _lbl_kills: Label
var _lbl_level: Label
var _lbl_hp: Label
var _hp_bar: ProgressBar
var _xp_bar: ProgressBar
var _dash_bar: ProgressBar
var _boss_box: Control
var _boss_bar: ProgressBar
var _lbl_boss: Label
var _lbl_banner: Label
var _vignette: ColorRect


func _ready() -> void:
	_rng.randomize()
	Audio.play_music("hactrieu")
	_build_materials()
	_build_world()
	_build_player()
	_build_ui()
	_cam_target = _p_pos
	_update_hud()
	if App.demo_mode:
		_setup_demo()
		_demo_capture()


func _demo_capture() -> void:
	await get_tree().create_timer(4.2).timeout
	await App.capture(App.shot_path, 8)


func _setup_demo() -> void:
	for i in 13:
		var a := TAU * float(i) / 13.0 + 0.3
		var r := _rng.randf_range(3.2, 7.5)
		var kinds := ["minion", "minion", "rogue", "warrior", "mage"]
		_spawn_enemy(kinds[i % kinds.size()], Vector3(cos(a) * r, 0, sin(a) * r), false)
	for i in 12:
		var a2 := TAU * float(i) / 12.0
		var r2 := _rng.randf_range(1.4, 5.0)
		_spawn_gem(Vector3(cos(a2) * r2, 0, sin(a2) * r2), 3.0)
	_invuln = 100.0
	xp = 6.0
	elapsed = 47.0
	kills = 23


# ============================================================================
# Dựng thế giới
# ============================================================================

func _build_materials() -> void:
	_mat_shot = GCommon.additive_mat(Color(0.55, 0.9, 1.0, 0.95), 1.2)
	_shot_mesh = SphereMesh.new()
	_shot_mesh.radius = 0.17
	_shot_mesh.height = 0.34
	_shot_mesh.radial_segments = 10
	_shot_mesh.rings = 6
	_shot_mesh.material = _mat_shot

	_mat_gem = GCommon.glow_mat(Color(0.35, 0.95, 1.0), 2.2)
	_gem_mesh = SphereMesh.new()
	_gem_mesh.radius = 0.17
	_gem_mesh.height = 0.5
	_gem_mesh.radial_segments = 4
	_gem_mesh.rings = 2
	_gem_mesh.material = _mat_gem

	_mat_orb = GCommon.glow_mat(Color(1.0, 0.42, 0.2), 2.4)
	_orb_mesh = SphereMesh.new()
	_orb_mesh.radius = 0.24
	_orb_mesh.height = 0.48
	_orb_mesh.material = _mat_orb

	_mat_ring = GCommon.additive_mat(Color(1.0, 0.45, 0.2, 0.85), 1.2)


func _build_world() -> void:
	add_child(GCommon.make_env(
		Color(0.018, 0.028, 0.075), Color(0.10, 0.12, 0.24), Color(0.01, 0.014, 0.03), Color(0.05, 0.07, 0.13),
		Color(0.34, 0.42, 0.64), 0.55, 1.0, Color(0.045, 0.075, 0.16), 0.012, 1.05))

	var sun := DirectionalLight3D.new()
	sun.light_color = Color(0.66, 0.76, 1.0)
	sun.light_energy = 1.05
	sun.rotation_degrees = Vector3(-52, -38, 0)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 70.0
	add_child(sun)

	var rim := DirectionalLight3D.new()
	rim.light_color = Color(1.0, 0.55, 0.42)
	rim.light_energy = 0.35
	rim.rotation_degrees = Vector3(-24, 140, 0)
	add_child(rim)

	# Sàn đá
	var floor_mi := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(78, 78)
	floor_mi.mesh = plane
	var fm := StandardMaterial3D.new()
	fm.albedo_color = Color(0.72, 0.78, 0.95)
	var tex_path := "res://assets/textures/stone_floor.png"
	if ResourceLoader.exists(tex_path):
		fm.albedo_texture = load(tex_path)
		fm.uv1_scale = Vector3(19, 19, 1)
	else:
		fm.albedo_color = Color(0.11, 0.13, 0.19)
	fm.roughness = 0.72
	fm.metallic = 0.12
	floor_mi.material_override = fm
	floor_mi.position.y = -0.02
	add_child(floor_mi)

	# Sàn phát sáng mờ dưới chân người chơi (vòng phép)
	var rune := MeshInstance3D.new()
	var rplane := PlaneMesh.new()
	rplane.size = Vector2(5.2, 5.2)
	rune.mesh = rplane
	var rm := GCommon.additive_mat(Color(0.2, 0.55, 0.95, 0.22), 0.8)
	rune.material_override = rm
	rune.position.y = 0.02
	add_child(rune)
	var rune_ring := MeshInstance3D.new()
	var rt := TorusMesh.new()
	rt.inner_radius = 2.35
	rt.outer_radius = 2.5
	rt.rings = 48
	rt.ring_segments = 8
	rune_ring.mesh = rt
	rune_ring.material_override = GCommon.additive_mat(Color(0.35, 0.8, 1.0, 0.55), 1.0)
	rune_ring.position.y = 0.05
	add_child(rune_ring)
	rune_ring.set_meta("spin", true)
	set_meta("rune", rune_ring)
	set_meta("rune_disc", rune)

	# Cột đền quanh đấu trường
	var col_paths := ["column.glb", "pillar.glb", "pillar_decorated.glb"]
	for i in 30:
		var a := TAU * float(i) / 30.0
		var rad := 26.0 + (0.5 if i % 2 == 0 else 0.0)
		var path: String = col_paths[i % col_paths.size()]
		_prop(path, Vector3(cos(a) * rad, 0, sin(a) * rad), -a + PI * 0.5, 1.6 + (0.25 if i % 2 == 0 else 0.0))
	# Tường đổ và đá vụn phía sau cột
	var decor := [
		["wall_broken.glb", 6, 28.6, 1.0, 1.3], ["rubble_large.glb", 9, 26.2, 0.5, 1.15],
		["wall_cracked.glb", 8, 28.6, 1.0, 1.3], ["barrel_large.glb", 7, 25.4, 0.2, 1.15],
		["crates_stacked.glb", 5, 25.6, 0.5, 1.1], ["chest_gold.glb", 3, 24.9, 0.4, 1.15],
		["sword_shield.glb", 4, 24.7, 0.3, 1.2], ["rubble_half.glb", 8, 25.0, 0.4, 1.1],
	]
	var seed_i := 0
	for d in decor:
		for j in int(d[1]):
			seed_i += 1
			var a2 := TAU * fposmod(float(seed_i) * 0.618 + float(j) * 0.17, 1.0)
			var rad2: float = float(d[2]) + _rng.randf_range(-0.5, 0.9)
			_prop(str(d[0]), Vector3(cos(a2) * rad2, 0, sin(a2) * rad2), _rng.randf() * TAU, float(d[4]) * _rng.randf_range(0.85, 1.15))

	# Bó đuốc + đèn vàng
	for i in 8:
		var a3 := TAU * float(i) / 8.0 + 0.39
		var p3 := Vector3(cos(a3) * 24.3, 0, sin(a3) * 24.3)
		var torch := _prop("torch_lit.glb", p3, -a3 + PI * 0.5, 2.4)
		torch.position.y = 0.7
		var l := OmniLight3D.new()
		l.light_color = Color(1.0, 0.6, 0.26)
		l.light_energy = 3.2
		l.omni_range = 12.0
		l.omni_attenuation = 1.4
		l.position = p3 + Vector3(0, 2.6, 0)
		add_child(l)

	# Cờ hiệu hai bên
	for i in 6:
		var a4 := TAU * float(i) / 6.0 + 0.52
		_prop("banner_patternA_red.glb" if i % 2 == 0 else "banner_shield_blue.glb", Vector3(cos(a4) * 28.0, 0, sin(a4) * 28.0), -a4 + PI * 0.5, 1.6)

	# Tinh thể phát sáng trang trí
	for i in 7:
		var a5 := TAU * float(i) / 7.0 + 0.9
		var p5 := Vector3(cos(a5) * 23.2, 0, sin(a5) * 23.2)
		var gem := MeshInstance3D.new()
		var gm := SphereMesh.new()
		gm.radius = 0.28
		gm.height = 1.5
		gm.radial_segments = 5
		gm.rings = 2
		gem.mesh = gm
		gem.material_override = GCommon.glow_mat(Color(0.3, 0.85, 1.0), 2.6)
		gem.position = p5 + Vector3(0, 0.75, 0)
		add_child(gem)
		var gl := OmniLight3D.new()
		gl.light_color = Color(0.3, 0.8, 1.0)
		gl.light_energy = 1.8
		gl.omni_range = 7.0
		gl.position = p5 + Vector3(0, 1.2, 0)
		add_child(gl)

	# Tro bay lơ lửng
	var embers := GPUParticles3D.new()
	embers.amount = 140
	embers.lifetime = 7.0
	embers.preprocess = 4.0
	embers.visibility_aabb = AABB(Vector3(-32, -2, -32), Vector3(64, 22, 64))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(23, 0.3, 23)
	pm.gravity = Vector3(0, 1.1, 0)
	pm.initial_velocity_min = 0.3
	pm.initial_velocity_max = 1.0
	pm.scale_min = 0.5
	pm.scale_max = 1.3
	pm.color = Color(1.0, 0.55, 0.25, 0.9)
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 0.6
	embers.process_material = pm
	var quad := QuadMesh.new()
	quad.size = Vector2(0.09, 0.09)
	var qm := GCommon.additive_mat(Color(1.0, 0.6, 0.3, 0.8), 1.4)
	qm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	quad.material = qm
	embers.draw_pass_1 = quad
	embers.position.y = 0.4
	add_child(embers)

	_enemy_root = Node3D.new()
	_enemy_root.name = "Enemies"
	add_child(_enemy_root)
	_fx_root = Node3D.new()
	_fx_root.name = "FX"
	add_child(_fx_root)
	_gem_root = Node3D.new()
	_gem_root.name = "Gems"
	add_child(_gem_root)


func _prop(file: String, pos: Vector3, rot_y: float, sc: float) -> Node3D:
	var node := GCommon.model(DUNGEON + file)
	add_child(node)
	node.position = pos
	node.rotation.y = rot_y
	node.scale = Vector3.ONE * sc
	return node


func _build_player() -> void:
	_p_node = Node3D.new()
	_p_node.name = "Player"
	add_child(_p_node)
	_p_model = GCommon.model("res://assets/kaykit/adventurers/Knight.glb")
	_p_node.add_child(_p_model)
	_p_anim = GCommon.find_anim(_p_model)
	GCommon.play(_p_anim, ["Idle"], true)
	_p_light = OmniLight3D.new()
	_p_light.light_color = Color(0.45, 0.8, 1.0)
	_p_light.light_energy = 2.0
	_p_light.omni_range = 7.5
	_p_light.position = Vector3(0, 1.6, 0)
	_p_node.add_child(_p_light)

	_camera = Camera3D.new()
	_camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	_camera.size = 16.5
	_camera.near = 0.5
	_camera.far = 140.0
	add_child(_camera)
	_camera.position = CAM_OFFSET
	_camera.look_at(Vector3(0, 0.8, 0), Vector3.UP)
	_camera.current = true


# ============================================================================
# Vòng lặp chính
# ============================================================================

func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	if state == "playing":
		_demo_t += delta
		_update_playing(delta)
	elif state == "levelup" and App.demo_mode:
		_demo_t += delta
		if _cur_options.size() > 0:
			_choose_upgrade(0)
	_update_camera(delta)
	_update_hud()


func _update_playing(delta: float) -> void:
	elapsed += delta
	_update_player(delta)
	_update_spawns(delta)
	_update_enemies(delta)
	_update_shots(delta)
	_update_eprojs(delta)
	_update_gems(delta)
	_update_rings(delta)
	_cleanup_fx(delta)
	if xp >= xp_need:
		while xp >= xp_need:
			xp -= xp_need
			level += 1
			pending_levels += 1
			xp_need = _xp_for_level(level)
		_open_levelup()


func _xp_for_level(lv: int) -> float:
	return floor(9.0 * pow(1.27, float(lv - 1)) + float(lv) * 2.0)


func _input_dir() -> Vector3:
	if App.demo_mode:
		var a := _demo_t * 0.7
		return Vector3(cos(a), 0, sin(a))
	var v := Vector2.ZERO
	if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
		v.x -= 1.0
	if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
		v.x += 1.0
	if TouchPad.down(KEY_W) or TouchPad.down(KEY_UP):
		v.y -= 1.0
	if TouchPad.down(KEY_S) or TouchPad.down(KEY_DOWN):
		v.y += 1.0
	if v == Vector2.ZERO:
		return Vector3.ZERO
	v = v.normalized()
	var right := Vector3(0.70710678, 0.0, -0.70710678)
	var fwd := Vector3(-0.70710678, 0.0, -0.70710678)
	return (right * v.x + fwd * -v.y).normalized()


func _update_player(delta: float) -> void:
	var dir := _input_dir()
	if dir.length() > 0.05:
		_p_facing = dir.normalized()

	if _invuln > 0.0:
		_invuln -= delta
	if _hit_flash > 0.0:
		_hit_flash -= delta

	# Lướt
	var dash_down := TouchPad.down(KEY_SHIFT) or TouchPad.down(KEY_SPACE)
	if App.demo_mode:
		dash_down = fmod(_demo_t, 3.0) < 0.1
	if _dash_t > 0.0:
		_dash_t -= delta
		_p_pos += _dash_dir * move_speed * 3.5 * delta
	elif dash_down and not _prev_dash and _dash_cd <= 0.0:
		_dash_dir = _p_facing if dir.length() < 0.05 else dir.normalized()
		_dash_t = 0.2
		_dash_cd = dash_cooldown
		_invuln = maxf(_invuln, 0.32)
		Audio.sfx("dash", -3.0)
		_spawn_ring(_p_pos + Vector3(0, 0.1, 0), Color(0.4, 0.8, 1.0), 1.6, 0.28)
	_prev_dash = dash_down
	if _dash_cd > 0.0 and _dash_t <= 0.0:
		_dash_cd = maxf(0.0, _dash_cd - delta)

	_p_pos += dir * move_speed * (1.0 if _dash_t <= 0.0 else 0.0) * delta
	_p_pos.x = clampf(_p_pos.x, -ARENA, ARENA)
	_p_pos.z = clampf(_p_pos.z, -ARENA, ARENA)
	var flat := Vector2(_p_pos.x, _p_pos.z)
	if flat.length() > 19.0:
		flat = flat.normalized() * 19.0
		_p_pos.x = flat.x
		_p_pos.z = flat.y
	_p_pos.y = 0.0

	# Hoạt ảnh + hướng nhìn
	_p_model.rotation.y = lerp_angle(_p_model.rotation.y, atan2(_p_facing.x, _p_facing.z), 1.0 - exp(-14.0 * delta))
	var moving := dir.length() > 0.05
	if _dash_t > 0.0:
		GCommon.play(_p_anim, ["Running_A"], true, 1.9)
	elif moving:
		GCommon.play(_p_anim, ["Running_A"], true, 1.15)
	else:
		GCommon.play(_p_anim, ["Idle"], true, 1.0)
	var hop := 0.0
	if _dash_t > 0.0:
		hop = 0.12
	_p_node.position = _p_pos + Vector3(0, hop, 0)
	# Nhấp nháy khi bất tử
	if _hit_flash > 0.0:
		var k := _hit_flash / 0.3
		_p_model.scale = Vector3.ONE * (1.0 + 0.12 * k)
		_p_light.light_color = Color(1.0, 0.35, 0.3).lerp(Color(0.45, 0.8, 1.0), 1.0 - k)
	else:
		_p_model.scale = Vector3.ONE
		_p_light.light_color = Color(0.45, 0.8, 1.0)

	# Vòng phép dưới chân
	var rune: Node3D = get_meta("rune")
	if rune != null:
		rune.rotation.y += delta * 0.5
		rune.position = Vector3(_p_pos.x, 0.05, _p_pos.z)
	var disc: Node3D = get_meta("rune_disc")
	if disc != null:
		disc.position = Vector3(_p_pos.x, 0.02, _p_pos.z)

	# Tự động công kích
	_atk_t -= delta
	if _atk_t <= 0.0:
		_try_fire()


func _nearest_enemy(pos: Vector3, max_dist: float) -> Dictionary:
	var best := {}
	var best_d := max_dist * max_dist
	for e in _enemies:
		if e["dead"]:
			continue
		var p: Vector3 = e["pos"]
		var d := p.distance_squared_to(pos)
		if d < best_d:
			best_d = d
			best = e
	return best


func _try_fire() -> void:
	var target := _nearest_enemy(_p_pos, 10.5)
	if target.is_empty():
		_atk_t = 0.06
		return
	_atk_t = 1.0 / atk_rate
	var tpos: Vector3 = target["pos"]
	var dir := (tpos - _p_pos)
	dir.y = 0.0
	if dir.length() < 0.01:
		dir = _p_facing
	dir = dir.normalized()
	var count := shot_count
	for i in count:
		var ang := 0.0
		if count > 1:
			ang = (float(i) - float(count - 1) * 0.5) * 0.16
		var d2 := dir.rotated(Vector3.UP, ang)
		var node := MeshInstance3D.new()
		node.mesh = _shot_mesh
		node.material_override = _mat_shot
		node.scale = Vector3(1.0, 1.0, 2.4)
		node.position = _p_pos + Vector3(0, 1.0, 0) + d2 * 0.6
		node.rotation.y = atan2(d2.x, d2.z)
		_fx_root.add_child(node)
		_shots.append({"node": node, "pos": node.position, "vel": d2 * 21.0, "life": 0.8, "dmg": damage, "pierce": pierce, "last": null})
	if _rng.randf() < 0.6:
		Audio.sfx("shoot", -11.0, _rng.randf_range(0.95, 1.15))


func _damage_player(amount: float, from: Vector3) -> void:
	if _invuln > 0.0 or _dash_t > 0.0 or state != "playing":
		return
	hp -= amount
	_invuln = 0.45
	_hit_flash = 0.3
	_shake = maxf(_shake, 0.35)
	Audio.sfx("hurt", -2.0)
	var away := _p_pos - from
	away.y = 0.0
	if away.length() > 0.01:
		_p_pos += away.normalized() * 0.6
	var tw := create_tween()
	_vignette.color = Color(0.9, 0.1, 0.12, 0.28)
	tw.tween_property(_vignette, "color", Color(0.9, 0.1, 0.12, 0.0), 0.32)
	if hp <= 0.0:
		hp = 0.0
		_die()


func _die() -> void:
	state = "dead"
	Audio.sfx("lose")
	GCommon.play(_p_anim, ["Death_A"], false, 1.0, 0.05)
	var is_rec := App.set_record("hactrieu", elapsed)
	_show_dead(is_rec)


func _update_spawns(delta: float) -> void:
	if elapsed >= _next_boss:
		_next_boss += 120.0
		_spawn_enemy("warrior", _ring_point(), true)
		_banner("HẮC VƯƠNG XƯƠNG CỐT XUẤT HIỆN!", Color(1.0, 0.45, 0.35))
		Audio.sfx("horn")
		_shake = maxf(_shake, 0.5)
	_spawn_t -= delta
	if _spawn_t <= 0.0:
		_spawn_t = maxf(0.14, 0.72 - elapsed * 0.0042)
		var alive := _enemies.size()
		if alive < 85:
			var count := 1 + int(elapsed / 55.0)
			for i in count:
				if _enemies.size() >= 90:
					break
				_spawn_enemy(_pick_kind(), _ring_point(), false)


func _ring_point() -> Vector3:
	for attempt in 6:
		var a := _rng.randf() * TAU
		var r := _rng.randf_range(12.5, 18.0)
		var p := _p_pos + Vector3(cos(a) * r, 0, sin(a) * r)
		if absf(p.x) <= ARENA and absf(p.z) <= ARENA:
			return Vector3(p.x, 0, p.z)
	# Nếu người chơi đứng sát mép, lấy điểm đối diện qua tâm
	var a2 := _rng.randf() * TAU
	return Vector3(cos(a2) * 14.0, 0, sin(a2) * 14.0)


func _pick_kind() -> String:
	var r := _rng.randf()
	if elapsed < 25.0:
		return "minion" if r < 0.8 else "rogue"
	if elapsed < 50.0:
		return "minion" if r < 0.55 else ("rogue" if r < 0.85 else "warrior")
	if elapsed < 90.0:
		return "minion" if r < 0.4 else ("rogue" if r < 0.68 else ("warrior" if r < 0.86 else "mage"))
	return "minion" if r < 0.3 else ("rogue" if r < 0.55 else ("warrior" if r < 0.76 else "mage"))


func _spawn_enemy(kind: String, pos: Vector3, boss: bool) -> void:
	var info: Dictionary = ENEMY_KINDS[kind]
	var node := Node3D.new()
	var model := GCommon.model(SKELETONS + str(info["path"]))
	node.add_child(model)
	_enemy_root.add_child(node)
	var ap := GCommon.find_anim(model)
	var hp_scale := 1.0 + elapsed / 70.0
	var max_ehp: float = float(info["hp"]) * hp_scale
	var sc: float = float(info["scale"])
	var spd: float = float(info["speed"])
	var dmg: float = float(info["dmg"]) * (1.0 + elapsed / 160.0)
	var exp: float = float(info["xp"])
	var radius: float = float(info["radius"])
	var walk: Array = info["walk"]
	if boss:
		sc = 2.3
		max_ehp = 720.0 * (1.0 + elapsed / 420.0)
		spd = 2.7
		dmg = 24.0 * (1.0 + elapsed / 500.0)
		exp = 90.0
		radius = 1.15
		walk = ["Walking_A", "Running_A"]
	node.scale = Vector3.ONE * sc
	node.position = pos
	GCommon.play(ap, walk, true, _rng.randf_range(0.95, 1.1))
	if boss:
		var bl := OmniLight3D.new()
		bl.light_color = Color(1.0, 0.3, 0.25)
		bl.light_energy = 3.0
		bl.omni_range = 10.0
		bl.position = Vector3(0, 1.4 / sc * 1.0, 0)
		node.add_child(bl)
	_spawn_ring(pos + Vector3(0, 0.08, 0), Color(0.75, 0.3, 0.95) if not boss else Color(1.0, 0.35, 0.25), radius * 2.2 + 0.6, 0.45)
	_enemies.append({
		"node": node, "model": model, "anim": ap, "kind": kind, "boss": boss,
		"pos": pos, "hp": max_ehp, "max_hp": max_ehp, "hp_scale": hp_scale, "speed": spd, "dmg": dmg, "xp": exp,
		"radius": radius, "scale": sc, "dead": false, "dead_t": 0.0, "hit_t": 0.0, "atk_t": _rng.randf_range(0.2, 0.7),
		"phase": _rng.randf() * TAU, "shoot_t": _rng.randf_range(1.0, 2.6), "slam_t": 4.0, "walk": walk, "flash": 0.0,
	})
	if boss:
		_boss_box.visible = true


func _update_enemies(delta: float) -> void:
	var player_alive: bool = state == "playing" and hp > 0.0
	var boss_ref := {}
	for i in range(_enemies.size() - 1, -1, -1):
		var e: Dictionary = _enemies[i]
		var node: Node3D = e["node"]
		if e["dead"]:
			e["dead_t"] = float(e["dead_t"]) + delta
			if float(e["dead_t"]) > 1.15:
				node.queue_free()
				_enemies.remove_at(i)
			continue
		var pos: Vector3 = e["pos"]
		var to_p: Vector3 = _p_pos - pos
		to_p.y = 0.0
		var dist := to_p.length()
		var dir := to_p.normalized() if dist > 0.001 else Vector3(0, 0, 1)
		var spd: float = e["speed"]
		if e["kind"] == "mage" and not e["boss"]:
			if dist < 7.2:
				pos -= dir * spd * 0.55 * delta
			elif dist > 9.8:
				pos += dir * spd * delta
			e["shoot_t"] = float(e["shoot_t"]) - delta
			if float(e["shoot_t"]) <= 0.0 and dist < 18.0 and player_alive:
				e["shoot_t"] = 2.9
				_spawn_eproj(pos + Vector3(0, 1.25, 0), dir * 7.8, float(e["dmg"]), pos)
				GCommon.play(e["anim"], ["Spellcast_Shoot", "Walking_A"], false, 1.0, 0.1)
		elif dist > 0.7 + (0.5 if e["boss"] else 0.0):
			var phase: float = e["phase"]
			var side := Vector3(-dir.z, 0, dir.x) * sin(elapsed * 1.6 + phase) * 0.32
			pos += (dir + side).normalized() * spd * delta
		pos.x = clampf(pos.x, -ARENA - 1.5, ARENA + 1.5)
		pos.z = clampf(pos.z, -ARENA - 1.5, ARENA + 1.5)
		pos.y = 0.0

		# Sát thương tiếp xúc
		var touch: float = 0.55 + float(e["radius"])
		if player_alive and dist < touch:
			e["atk_t"] = float(e["atk_t"]) - delta
			if float(e["atk_t"]) <= 0.0:
				e["atk_t"] = 0.85
				_damage_player(float(e["dmg"]), pos)

		# Trùm: đập đất
		if e["boss"]:
			boss_ref = e
			e["slam_t"] = float(e["slam_t"]) - delta
			if float(e["slam_t"]) <= 0.0 and player_alive and dist < 14.0:
				e["slam_t"] = 4.2
				_spawn_ring(pos + Vector3(0, 0.1, 0), Color(1.0, 0.4, 0.2), 3.6, 0.55, true)
				_shake = maxf(_shake, 0.45)
				Audio.sfx("explode", -4.0, 1.3)
				if _p_pos.distance_to(pos) < 3.6:
					_damage_player(float(e["dmg"]) * 0.85, pos)

		e["pos"] = pos
		node.position = pos
		if dist > 0.05:
			node.rotation.y = lerp_angle(node.rotation.y, atan2(dir.x, dir.z), 1.0 - exp(-9.0 * delta))
		# Nhấp nháy khi trúng đòn
		if float(e["hit_t"]) > 0.0:
			e["hit_t"] = float(e["hit_t"]) - delta
			var k: float = clampf(float(e["hit_t"]) / 0.12, 0.0, 1.0)
			node.scale = Vector3.ONE * float(e["scale"]) * (1.0 + 0.1 * k)
		else:
			node.scale = Vector3.ONE * float(e["scale"])

	if boss_ref.is_empty():
		_boss_box.visible = false
	else:
		_boss_box.visible = true
		_boss_bar.max_value = float(boss_ref["max_hp"])
		_boss_bar.value = maxf(0.0, float(boss_ref["hp"]))


func _update_shots(delta: float) -> void:
	for i in range(_shots.size() - 1, -1, -1):
		var s: Dictionary = _shots[i]
		s["life"] = float(s["life"]) - delta
		var pos: Vector3 = s["pos"] + s["vel"] * delta
		s["pos"] = pos
		var node: MeshInstance3D = s["node"]
		node.position = pos
		var hit := false
		for e in _enemies:
			if e["dead"] or e["node"] == s["last"]:
				continue
			var ep: Vector3 = e["pos"]
			var d := Vector2(pos.x - ep.x, pos.z - ep.z).length()
			if d < 0.6 + float(e["radius"]) and pos.y < 3.2:
				var dirv: Vector3 = s["vel"]
				dirv.y = 0.0
				_hit_enemy(e, float(s["dmg"]), dirv.normalized())
				s["last"] = e["node"]
				s["pierce"] = int(s["pierce"]) - 1
				_spawn_spark(pos, Color(0.6, 0.9, 1.0))
				if int(s["pierce"]) < 0:
					hit = true
				break
		if hit or float(s["life"]) <= 0.0 or absf(pos.x) > ARENA + 4.0 or absf(pos.z) > ARENA + 4.0:
			node.queue_free()
			_shots.remove_at(i)


func _hit_enemy(e: Dictionary, amount: float, dir: Vector3) -> void:
	if e["dead"]:
		return
	var crit := _rng.randf() < 0.15
	var dmg := amount * (1.8 if crit else 1.0)
	e["hp"] = float(e["hp"]) - dmg
	e["hit_t"] = 0.12
	if not e["boss"]:
		var p: Vector3 = e["pos"]
		p += dir * (0.35 if e["kind"] != "warrior" else 0.18)
		e["pos"] = p
	if _enemies.size() < 45 or crit or float(e["hp"]) <= 0.0:
		_spawn_dmg(Vector3(float(e["pos"].x), 1.9 * float(e["scale"]) + 0.4, float(e["pos"].z)), str(int(dmg)), Color(1.0, 0.85, 0.35) if crit else Color(0.92, 0.96, 1.0), crit)
	if float(e["hp"]) <= 0.0:
		_kill_enemy(e)
	elif _rng.randf() < 0.3:
		Audio.sfx("hit", -12.0, _rng.randf_range(0.9, 1.2))


func _kill_enemy(e: Dictionary) -> void:
	e["dead"] = true
	e["dead_t"] = 0.0
	kills += 1
	GCommon.play(e["anim"], ["Death_A"], false, 1.0, 0.05)
	var pos: Vector3 = e["pos"]
	if e["boss"]:
		Audio.sfx("explode", 0.0, 0.8)
		_shake = maxf(_shake, 0.7)
		_spawn_ring(pos + Vector3(0, 0.15, 0), Color(1.0, 0.5, 0.25), 7.5, 0.8, true)
		_spawn_ring(pos + Vector3(0, 0.15, 0), Color(1.0, 0.85, 0.5), 4.5, 0.6)
		for j in 10:
			var a := TAU * float(j) / 10.0
			_spawn_gem(pos + Vector3(cos(a), 0, sin(a)) * _rng.randf_range(0.6, 2.6), 9.0)
		hp = minf(max_hp, hp + max_hp * 0.3)
		_banner("ĐÃ HẠ HẮC VƯƠNG! HỒI 30% MÁU", Color(1.0, 0.85, 0.45))
		_boss_box.visible = false
	else:
		Audio.sfx("hit", -8.0, 0.8)
		var n := 1
		if e["kind"] == "warrior":
			n = 2
		for j in n:
			_spawn_gem(pos + Vector3(_rng.randf_range(-0.5, 0.5), 0, _rng.randf_range(-0.5, 0.5)), float(e["xp"]))


func _spawn_eproj(from: Vector3, vel: Vector3, dmg: float, _unused: Vector3) -> void:
	var node := MeshInstance3D.new()
	node.mesh = _orb_mesh
	node.material_override = _mat_orb
	node.position = from
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fx_root.add_child(node)
	_eprojs.append({"node": node, "pos": from, "vel": vel, "dmg": dmg, "life": 3.4})
	Audio.sfx("shoot", -14.0, 0.7)


func _update_eprojs(delta: float) -> void:
	for i in range(_eprojs.size() - 1, -1, -1):
		var p: Dictionary = _eprojs[i]
		p["life"] = float(p["life"]) - delta
		var pos: Vector3 = p["pos"] + p["vel"] * delta
		p["pos"] = pos
		var node: MeshInstance3D = p["node"]
		node.position = pos + Vector3(0, sin(elapsed * 9.0 + float(i)) * 0.05, 0)
		var d := Vector2(pos.x - _p_pos.x, pos.z - _p_pos.z).length()
		var remove := float(p["life"]) <= 0.0
		if d < 0.75 and absf(pos.y - 0.9) < 1.2:
			_damage_player(float(p["dmg"]), Vector3(pos.x - p["vel"].x, 0, pos.z - p["vel"].z))
			_spawn_spark(pos, Color(1.0, 0.5, 0.25))
			remove = true
		if remove:
			node.queue_free()
			_eprojs.remove_at(i)


func _spawn_gem(pos: Vector3, value: float) -> void:
	var node := MeshInstance3D.new()
	node.mesh = _gem_mesh
	node.material_override = _mat_gem
	node.position = pos + Vector3(0, 0.6, 0)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_gem_root.add_child(node)
	_gems.append({"node": node, "pos": Vector3(pos.x, 0, pos.z), "value": value, "vel": Vector3.ZERO, "t": _rng.randf() * TAU})


func _update_gems(delta: float) -> void:
	for i in range(_gems.size() - 1, -1, -1):
		var g: Dictionary = _gems[i]
		var pos: Vector3 = g["pos"]
		var node: MeshInstance3D = g["node"]
		g["t"] = float(g["t"]) + delta * 3.0
		var to_p: Vector3 = _p_pos - pos
		to_p.y = 0.0
		var d := to_p.length()
		if d < pickup and state == "playing":
			var sp: float = minf(22.0, 8.0 + (pickup - d) * 6.0)
			pos += to_p.normalized() * sp * delta
			g["pos"] = pos
			if d < 0.6:
				xp += float(g["value"])
				Audio.sfx("pickup", -10.0, _rng.randf_range(0.95, 1.25))
				_spawn_spark(pos + Vector3(0, 0.6, 0), Color(0.4, 0.9, 1.0))
				node.queue_free()
				_gems.remove_at(i)
				continue
		node.position = Vector3(pos.x, 0.6 + sin(float(g["t"])) * 0.12, pos.z)
		node.rotation.y = float(g["t"]) * 0.8


func _spawn_dmg(pos: Vector3, text: String, color: Color, crit: bool) -> void:
	var l := GCommon.text3d(text, 52 if crit else 40, color, 8)
	l.position = pos
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_fx_root.add_child(l)
	var tw := l.create_tween()
	tw.set_parallel(true)
	tw.tween_property(l, "position:y", pos.y + 1.5, 0.55).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "modulate:a", 0.0, 0.55).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_property(l, "outline_modulate:a", 0.0, 0.55)
	tw.chain().tween_callback(l.queue_free)


func _spawn_spark(pos: Vector3, color: Color) -> void:
	var m := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.16
	sm.height = 0.32
	m.mesh = sm
	m.material_override = GCommon.additive_mat(Color(color.r, color.g, color.b, 0.95), 1.5)
	m.position = pos
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fx_root.add_child(m)
	var tw := m.create_tween()
	tw.set_parallel(true)
	tw.tween_property(m, "scale", Vector3.ONE * 3.2, 0.18)
	tw.tween_property(m, "transparency", 1.0, 0.18)
	tw.chain().tween_callback(m.queue_free)


func _spawn_ring(pos: Vector3, color: Color, radius: float, dur: float, big := false) -> void:
	var m := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.86
	torus.outer_radius = 1.0
	torus.rings = 40
	torus.ring_segments = 6
	m.mesh = torus
	var mm := GCommon.additive_mat(Color(color.r, color.g, color.b, 0.9), 1.4)
	mm.no_depth_test = false
	m.material_override = mm
	m.position = pos
	m.scale = Vector3.ONE * 0.2
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fx_root.add_child(m)
	_rings.append({"node": m, "t": 0.0, "dur": dur, "radius": radius, "big": big})


func _update_rings(delta: float) -> void:
	for i in range(_rings.size() - 1, -1, -1):
		var r: Dictionary = _rings[i]
		r["t"] = float(r["t"]) + delta
		var k: float = clampf(float(r["t"]) / float(r["dur"]), 0.0, 1.0)
		var node: MeshInstance3D = r["node"]
		var ease_k := 1.0 - pow(1.0 - k, 2.0)
		node.scale = Vector3(1.0, 0.35 if not bool(r["big"]) else 1.2, 1.0) * (0.2 + ease_k * float(r["radius"]))
		var mat: StandardMaterial3D = node.material_override
		mat.albedo_color.a = 0.9 * (1.0 - k)
		if k >= 1.0:
			node.queue_free()
			_rings.remove_at(i)


func _cleanup_fx(_delta: float) -> void:
	if _shake > 0.0:
		_shake = maxf(0.0, _shake - _delta * 1.8)
	if _banner_t > 0.0:
		_banner_t -= _delta
		if _banner_t <= 0.0:
			_lbl_banner.visible = false


func _update_camera(delta: float) -> void:
	_cam_target = _cam_target.lerp(_p_pos, 1.0 - exp(-5.0 * delta))
	var shake_off := Vector3.ZERO
	if _shake > 0.0:
		shake_off = Vector3(_rng.randf_range(-1, 1), _rng.randf_range(-1, 1), _rng.randf_range(-1, 1)) * _shake * 0.5
	_camera.position = _cam_target + CAM_OFFSET + shake_off
	_camera.look_at(_cam_target + Vector3(0, 0.8, 0) + shake_off * 0.5, Vector3.UP)


# ============================================================================
# Giao diện
# ============================================================================

func _build_ui() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	_hud = Control.new()
	_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(_hud)

	_vignette = ColorRect.new()
	_vignette.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_vignette.color = Color(0.9, 0.1, 0.12, 0.0)
	_vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.add_child(_vignette)

	# Thanh kinh nghiệm trên cùng
	var xp_wrap := PanelContainer.new()
	xp_wrap.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	xp_wrap.offset_bottom = 12
	xp_wrap.add_theme_stylebox_override("panel", UiKit.style(Color(0, 0, 0, 0.35), 0, Color(0, 0, 0, 0), 0, 0))
	xp_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.add_child(xp_wrap)
	_xp_bar = UiKit.progress(0, 10, Color(0.4, 0.85, 1.0), 12)
	xp_wrap.add_child(_xp_bar)

	# Cụm trên
	var top := HBoxContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_left = 26
	top.offset_right = -26
	top.offset_top = 26
	top.add_theme_constant_override("separation", 16)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.add_child(top)

	# Máu + cấp
	var left := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.1), 12)
	left.custom_minimum_size = Vector2(330, 0)
	left.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(left)
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 6)
	lv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	left.add_child(lv)
	var lrow := HBoxContainer.new()
	lrow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lv.add_child(lrow)
	var hp_title := UiKit.label("SINH LỰC", 12, UiKit.C_MUTED, "bold")
	hp_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lrow.add_child(hp_title)
	_lbl_level = UiKit.label("CẤP 1", 13, Color(0.45, 0.88, 1.0), "bold")
	lrow.add_child(_lbl_level)
	_hp_bar = UiKit.progress(100, 100, Color(0.95, 0.32, 0.4), 14)
	lv.add_child(_hp_bar)
	var hp_row := HBoxContainer.new()
	hp_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lv.add_child(hp_row)
	_lbl_hp = UiKit.label("100 / 100", 15, UiKit.C_TEXT, "bold")
	_lbl_hp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hp_row.add_child(_lbl_hp)
	var dash_lbl := UiKit.label("LƯỚT", 11, UiKit.C_MUTED, "bold")
	dash_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hp_row.add_child(dash_lbl)
	_dash_bar = UiKit.progress(100, 100, Color(0.45, 0.9, 1.0), 8)
	_dash_bar.custom_minimum_size = Vector2(74, 8)
	_dash_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hp_row.add_child(_dash_bar)

	# Giữa: đồng hồ + kỷ lục
	var center := VBoxContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	center.add_theme_constant_override("separation", 0)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(center)
	var timer_panel := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.1), 10)
	timer_panel.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	timer_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(timer_panel)
	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", -2)
	tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	timer_panel.add_child(tv)
	_lbl_timer = UiKit.label("00:00", 40, UiKit.C_TEXT, "display")
	_lbl_timer.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tv.add_child(_lbl_timer)
	_lbl_record = UiKit.label("Kỷ lục 00:00", 12, UiKit.C_MUTED, "semi")
	_lbl_record.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tv.add_child(_lbl_record)

	# Phải: hạ gục
	var right := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.1), 12)
	right.custom_minimum_size = Vector2(190, 0)
	right.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(right)
	var rv := VBoxContainer.new()
	rv.add_theme_constant_override("separation", 2)
	rv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	right.add_child(rv)
	var kl := UiKit.label("HẠ GỤC", 12, UiKit.C_MUTED, "bold")
	kl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	rv.add_child(kl)
	_lbl_kills = UiKit.label("0", 28, Color(1.0, 0.78, 0.45), "display")
	_lbl_kills.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	rv.add_child(_lbl_kills)

	# Thanh máu trùm
	_boss_box = UiKit.panel(Color(0.09, 0.05, 0.08, 0.92), 14, Color(1.0, 0.4, 0.35, 0.45), 10)
	_boss_box.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_boss_box.offset_left = -280
	_boss_box.offset_right = 280
	_boss_box.offset_top = 132
	_boss_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_boss_box.visible = false
	_hud.add_child(_boss_box)
	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 4)
	bv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_boss_box.add_child(bv)
	_lbl_boss = UiKit.label("HẮC VƯƠNG XƯƠNG CỐT", 14, Color(1.0, 0.55, 0.5), "bold")
	_lbl_boss.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(_lbl_boss)
	_boss_bar = UiKit.progress(100, 100, Color(1.0, 0.35, 0.3), 14)
	bv.add_child(_boss_bar)

	# Thông báo giữa màn hình
	_lbl_banner = UiKit.label("", 34, UiKit.C_GOLD, "black")
	_lbl_banner.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	_lbl_banner.offset_left = -600
	_lbl_banner.offset_right = 600
	_lbl_banner.offset_top = -210
	_lbl_banner.offset_bottom = -150
	_lbl_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_banner.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_lbl_banner.add_theme_constant_override("outline_size", 8)
	_lbl_banner.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	_lbl_banner.visible = false
	_hud.add_child(_lbl_banner)

	# Gợi ý điều khiển dưới cùng
	var hint := UiKit.label("WASD di chuyển   •   Shift / Space lướt   •   Tự động công kích   •   ESC tạm dừng", 13, Color(0.8, 0.85, 0.95, 0.55), "semi")
	hint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	hint.offset_left = -420
	hint.offset_right = 420
	hint.offset_top = -38
	hint.offset_bottom = -14
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hud.add_child(hint)

	_overlay = Control.new()
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_overlay.visible = false
	_hud.add_child(_overlay)


func _banner(text: String, color: Color) -> void:
	_lbl_banner.text = text
	_lbl_banner.add_theme_color_override("font_color", color)
	_lbl_banner.visible = true
	_banner_t = 2.6


func _update_hud() -> void:
	_lbl_timer.text = UiKit.format_time(elapsed)
	var best := App.get_record("hactrieu")
	if best > 0.0:
		_lbl_record.text = "Kỷ lục " + UiKit.format_time(best)
	_lbl_kills.text = UiKit.format_number(kills)
	_lbl_level.text = "CẤP %d" % level
	_hp_bar.max_value = max_hp
	_hp_bar.value = maxf(0.0, hp)
	_lbl_hp.text = "%d / %d" % [int(ceil(hp)), int(max_hp)]
	_xp_bar.max_value = xp_need
	_xp_bar.value = xp
	if dash_cooldown > 0.0:
		_dash_bar.value = (1.0 - clampf(_dash_cd / dash_cooldown, 0.0, 1.0)) * 100.0
	else:
		_dash_bar.value = 100.0


func _overlay_base() -> VBoxContainer:
	UiKit.clear_children(_overlay)
	_overlay.visible = true
	var dim := ColorRect.new()
	dim.color = Color(0.012, 0.014, 0.035, 0.74)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(center)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 18)
	center.add_child(v)
	return v


func _hide_overlay() -> void:
	UiKit.clear_children(_overlay)
	_overlay.visible = false


# ---------------------------- Nâng cấp --------------------------------------

func _open_levelup() -> void:
	state = "levelup"
	Audio.sfx("levelup", -2.0)
	var v := _overlay_base()
	var head := HBoxContainer.new()
	head.alignment = BoxContainer.ALIGNMENT_CENTER
	head.add_theme_constant_override("separation", 14)
	v.add_child(head)
	var chip := UiKit.chip("CẤP %d" % level, UiKit.C_GOLD, 16)
	chip.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	head.add_child(chip)
	head.add_child(UiKit.label("CHỌN NÂNG CẤP", 34, UiKit.C_TEXT, "black"))
	var sub := UiKit.label("Chọn 1 trong 3 sức mạnh. Bấm chuột hoặc nhấn phím 1-3.", 15, UiKit.C_MUTED, "medium")
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(sub)

	_cur_options = _roll_upgrades(3)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 18)
	v.add_child(row)
	for i in _cur_options.size():
		row.add_child(_option_card(_cur_options[i], i))


func _roll_upgrades(count: int) -> Array:
	var pool: Array = []
	for u in UPGRADES:
		var id: String = u["id"]
		if id == "heal":
			if hp < max_hp * 0.8:
				pool.append(u)
		elif int(up_counts.get(id, 0)) < int(u["max"]):
			pool.append(u)
	pool.shuffle()
	return pool.slice(0, mini(count, pool.size()))


func _option_card(u: Dictionary, idx: int) -> Control:
	var col: Color = u["color"]
	var b := Button.new()
	b.custom_minimum_size = Vector2(300, 250)
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.add_theme_stylebox_override("normal", UiKit.style(UiKit.C_PANEL_LIGHT, 20, Color(col.r, col.g, col.b, 0.4), 2, 0, 12))
	b.add_theme_stylebox_override("hover", UiKit.style(Color(0.15, 0.17, 0.26, 0.98), 20, Color(col.r, col.g, col.b, 0.9), 2, 0, 18))
	b.add_theme_stylebox_override("pressed", UiKit.style(Color(0.1, 0.12, 0.19, 0.98), 20, col, 2, 0, 4))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.pressed.connect(_choose_upgrade.bind(idx))

	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	m.add_theme_constant_override("margin_left", 22)
	m.add_theme_constant_override("margin_right", 22)
	m.add_theme_constant_override("margin_top", 20)
	m.add_theme_constant_override("margin_bottom", 20)
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_child(v)

	var top := HBoxContainer.new()
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(top)
	var chip := UiKit.chip("LỰA CHỌN %d" % (idx + 1), Color(0.85, 0.9, 1.0), 12)
	chip.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(chip)

	var glyph_panel := PanelContainer.new()
	var gsb := UiKit.style(Color(col.r, col.g, col.b, 0.16), 18, Color(col.r, col.g, col.b, 0.5), 1, 0)
	glyph_panel.add_theme_stylebox_override("panel", gsb)
	glyph_panel.custom_minimum_size = Vector2(68, 68)
	glyph_panel.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	glyph_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(glyph_panel)
	var gl := UiKit.label(str(u["glyph"]), 34, col.lightened(0.2), "display")
	gl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	gl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	glyph_panel.add_child(gl)

	v.add_child(UiKit.label(str(u["name"]), 23, UiKit.C_TEXT, "black"))
	var desc := UiKit.label(str(u["desc"]), 15, UiKit.C_MUTED, "medium")
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(desc)
	var lv: int = int(up_counts.get(str(u["id"]), 0))
	if lv > 0 and int(u["max"]) < 90:
		v.add_child(UiKit.label("Đã có: cấp %d / %d" % [lv, int(u["max"])], 12, Color(col.r, col.g, col.b, 0.9), "semi"))
	return b


func _choose_upgrade(idx: int) -> void:
	if state != "levelup" or idx < 0 or idx >= _cur_options.size():
		return
	var u: Dictionary = _cur_options[idx]
	var id: String = u["id"]
	up_counts[id] = int(up_counts.get(id, 0)) + 1
	match id:
		"damage":
			damage *= 1.25
		"rate":
			atk_rate *= 1.18
		"speed":
			move_speed *= 1.10
		"hp":
			max_hp += 25.0
			hp = minf(max_hp, hp + max_hp * 0.3)
		"multi":
			shot_count += 1
		"pierce":
			pierce += 1
		"pickup":
			pickup *= 1.45
		"dash":
			dash_cooldown *= 0.78
		"heal":
			hp = minf(max_hp, hp + max_hp * 0.4)
	pending_levels = maxi(0, pending_levels - 1)
	Audio.sfx("place", -2.0)
	_spawn_ring(_p_pos + Vector3(0, 0.1, 0), Color(1.0, 0.85, 0.45), 3.2, 0.45)
	_cur_options = []
	if pending_levels > 0:
		_open_levelup()
	else:
		_hide_overlay()
		state = "playing"


# ---------------------------- Kết thúc / tạm dừng ----------------------------

func _show_dead(is_record: bool) -> void:
	var v := _overlay_base()
	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 26, Color(1.0, 0.4, 0.4, 0.35), 34, 28)
	panel.custom_minimum_size = Vector2(560, 0)
	v.add_child(panel)
	var pv := VBoxContainer.new()
	pv.add_theme_constant_override("separation", 12)
	panel.add_child(pv)
	var t := UiKit.label("NGÃ XUỐNG", 40, Color(1.0, 0.45, 0.45), "black")
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(t)
	var sub := UiKit.label("Bóng tối đã nuốt chửng ngươi... nhưng linh hồn thì chưa.", 15, UiKit.C_MUTED, "medium")
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(sub)
	pv.add_child(UiKit.hsep())
	var time_lbl := UiKit.label(UiKit.format_time(elapsed), 56, UiKit.C_TEXT, "display")
	time_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(time_lbl)
	var cap := UiKit.label("THỜI GIAN SỐNG SÓT", 12, UiKit.C_MUTED, "bold")
	cap.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(cap)
	if is_record and elapsed > 0.0:
		var rec_chip := UiKit.chip("KỶ LỤC MỚI!", UiKit.C_GOLD, 15)
		rec_chip.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		pv.add_child(rec_chip)
	var stats := HBoxContainer.new()
	stats.alignment = BoxContainer.ALIGNMENT_CENTER
	stats.add_theme_constant_override("separation", 12)
	pv.add_child(stats)
	stats.add_child(UiKit.chip("HẠ GỤC  %s" % UiKit.format_number(kills), Color(0.75, 0.85, 1.0), 14))
	stats.add_child(UiKit.chip("CẤP  %d" % level, Color(0.6, 0.9, 1.0), 14))
	var best := App.get_record("hactrieu")
	var best_lbl := UiKit.label("Kỷ lục hiện tại: " + UiKit.format_time(best), 14, UiKit.C_MUTED, "semi")
	best_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(best_lbl)
	pv.add_child(UiKit.spacer(0, 4))
	var again := UiKit.button("CHƠI LẠI", Color(1.0, 0.5, 0.5), 20, 54)
	again.pressed.connect(func():
		Audio.sfx("click")
		get_tree().reload_current_scene())
	pv.add_child(again)
	var menu := UiKit.ghost_button("VỀ MENU", 17, UiKit.C_TEXT, 46)
	menu.pressed.connect(func():
		Audio.sfx("click")
		App.goto_menu())
	pv.add_child(menu)
	var hint := UiKit.label("Nhấn R để chơi lại  •  ESC về menu", 12, UiKit.C_MUTED, "medium")
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(hint)


func _pause() -> void:
	state = "paused"
	Audio.sfx("click")
	var v := _overlay_base()
	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 26, Color(1, 1, 1, 0.14), 34, 28)
	panel.custom_minimum_size = Vector2(440, 0)
	v.add_child(panel)
	var pv := VBoxContainer.new()
	pv.add_theme_constant_override("separation", 12)
	panel.add_child(pv)
	var t := UiKit.label("TẠM DỪNG", 36, UiKit.C_TEXT, "black")
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(t)
	pv.add_child(UiKit.hsep())
	var resume := UiKit.button("TIẾP TỤC", Color(0.5, 0.62, 1.0), 19, 52)
	resume.pressed.connect(_resume)
	pv.add_child(resume)
	var again := UiKit.ghost_button("CHƠI LẠI", 17, UiKit.C_TEXT, 46)
	again.pressed.connect(func():
		Audio.sfx("click")
		get_tree().reload_current_scene())
	pv.add_child(again)
	var menu := UiKit.ghost_button("VỀ MENU", 17, UiKit.C_TEXT, 46)
	menu.pressed.connect(func():
		Audio.sfx("click")
		App.goto_menu())
	pv.add_child(menu)


func _resume() -> void:
	Audio.sfx("click")
	_hide_overlay()
	state = "playing"


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var key: int = event.keycode
		if key == KEY_ESCAPE:
			if state == "playing":
				_pause()
			elif state == "paused":
				_resume()
			elif state == "dead":
				App.goto_menu()
			get_viewport().set_input_as_handled()
		elif state == "levelup" and (key == KEY_1 or key == KEY_KP_1):
			_choose_upgrade(0)
			get_viewport().set_input_as_handled()
		elif state == "levelup" and (key == KEY_2 or key == KEY_KP_2):
			_choose_upgrade(1)
			get_viewport().set_input_as_handled()
		elif state == "levelup" and (key == KEY_3 or key == KEY_KP_3):
			_choose_upgrade(2)
			get_viewport().set_input_as_handled()
		elif state == "dead" and key == KEY_R:
			get_tree().reload_current_scene()
			get_viewport().set_input_as_handled()
