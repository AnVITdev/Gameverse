extends Node3D
## HỎA VỆ BINH — hành động 2.5D góc nhìn ngang giữa đấu trường núi lửa.
## A/D di chuyển, W/Space nhảy (nhảy kép), J/Chuột trái chém, K/Shift lướt.

const LANE_HALF := 24.0
const DUNGEON := "res://assets/kaykit/dungeon/glb/"
const SKELETONS := "res://assets/kaykit/skeletons/"
const BOSS_WAVE := 8

const SLASH_SHADER := """shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
uniform vec4 tint : source_color = vec4(1.0, 0.8, 0.45, 1.0);
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r = length(p);
	float ang = atan(p.y, p.x);
	float band = smoothstep(0.42, 0.62, r) * (1.0 - smoothstep(0.86, 0.98, r));
	float arc = smoothstep(-1.25, -0.35, ang) * (1.0 - smoothstep(0.7, 1.35, ang));
	float rim = 0.45 + 0.9 * smoothstep(0.55, 0.92, r);
	ALBEDO = tint.rgb * rim;
	ALPHA = band * arc * tint.a;
}"""

const ENEMY_KINDS := {
	"minion": {"path": "Skeleton_Minion.glb", "hp": 34.0, "speed": 3.1, "dmg": 8.0, "radius": 0.5, "scale": 1.0, "score": 100, "walk": ["Running_A", "Walking_A"]},
	"rogue": {"path": "Skeleton_Rogue.glb", "hp": 46.0, "speed": 4.5, "dmg": 10.0, "radius": 0.5, "scale": 1.02, "score": 150, "walk": ["Running_A", "Walking_A"]},
	"warrior": {"path": "Skeleton_Warrior.glb", "hp": 95.0, "speed": 2.25, "dmg": 16.0, "radius": 0.65, "scale": 1.18, "score": 250, "walk": ["Walking_A", "Running_A"]},
	"mage": {"path": "Skeleton_Mage.glb", "hp": 52.0, "speed": 2.2, "dmg": 10.0, "radius": 0.5, "scale": 1.08, "score": 200, "walk": ["Walking_A", "Running_A"]},
}

# Trạng thái
var state := "playing"
var wave := 1
var score := 0
var kills := 0
var combo := 0
var combo_t := 0.0
var _wave_break := 0.0
var _wave_spawn_left := 0
var _wave_spawn_t := 0.0
var _boss_spawned := false
var _demo_t := 0.0
var _elapsed := 0.0
var _rng := RandomNumberGenerator.new()

# Người chơi
var _px := 0.0
var _py := 0.0
var _vy := 0.0
var _facing := 1
var _on_ground := true
var _jumps := 2
var _hp := 100.0
var _max_hp := 100.0
var _atk_t := 0.0
var _atk_anim_t := 0.0
var _combo_step := 0
var _dash_t := 0.0
var _dash_cd := 0.0
var _invuln := 0.0
var _hit_t := 0.0
var _prev_jump := false
var _prev_dash := false
var _prev_attack := false
var _shake := 0.0
var _cam_x := 0.0
var _banner_t := 0.0
var _score_pop := 0.0

# Node
var _p_node: Node3D
var _p_model: Node3D
var _p_anim: AnimationPlayer
var _p_light: OmniLight3D
var _camera: Camera3D
var _enemy_root: Node3D
var _fx_root: Node3D

var _enemies: Array[Dictionary] = []
var _eprojs: Array[Dictionary] = []
var _waves: Array[Dictionary] = []
var _rings: Array[Dictionary] = []
var _boss_ref := {}

# Mesh/vật liệu
var _orb_mesh: SphereMesh
var _mat_orb: StandardMaterial3D
var _wave_mesh: BoxMesh
var _mat_wave: StandardMaterial3D
var _slash_shader: Shader

# HUD
var _overlay: Control
var _hp_bar: ProgressBar
var _lbl_hp: Label
var _lbl_wave: Label
var _lbl_score: Label
var _lbl_record: Label
var _lbl_combo: Label
var _dash_bar: ProgressBar
var _boss_box: Control
var _boss_bar: ProgressBar
var _lbl_boss: Label
var _lbl_banner: Label
var _vignette: ColorRect


func _ready() -> void:
	_rng.randomize()
	Audio.play_music("ember")
	_slash_shader = Shader.new()
	_slash_shader.code = SLASH_SHADER
	_build_fx_assets()
	_build_world()
	_build_player()
	_build_ui()
	_cam_x = _px
	_start_wave(1)
	if App.demo_mode:
		_setup_demo()
		_demo_capture()


func _demo_capture() -> void:
	await get_tree().create_timer(3.4).timeout
	await App.capture(App.shot_path, 8)


func _setup_demo() -> void:
	_wave_spawn_left = 0
	_wave_break = 99.0
	_boss_spawned = false
	wave = 3
	score = 2450
	kills = 17
	combo = 4
	combo_t = 2.0
	_invuln = 100.0
	var xs := [-5.2, -3.6, -2.2, 2.0, 3.4, 4.9, 6.4, 7.8]
	var kinds := ["minion", "rogue", "warrior", "minion", "mage", "rogue", "minion", "rogue"]
	for i in xs.size():
		_spawn_enemy(kinds[i], float(xs[i]), false)
	_banner("ĐỢT 3", Color(1.0, 0.72, 0.35))


# ============================================================================
# Dựng thế giới
# ============================================================================

func _build_fx_assets() -> void:
	_mat_orb = GCommon.glow_mat(Color(1.0, 0.42, 0.16), 2.8)
	_orb_mesh = SphereMesh.new()
	_orb_mesh.radius = 0.24
	_orb_mesh.height = 0.48
	_mat_wave = GCommon.additive_mat(Color(1.0, 0.55, 0.2, 0.9), 1.6)
	_wave_mesh = BoxMesh.new()
	_wave_mesh.size = Vector3(0.28, 1.5, 1.8)


func _build_world() -> void:
	add_child(GCommon.make_env(
		Color(0.03, 0.015, 0.045), Color(0.42, 0.14, 0.08), Color(0.02, 0.012, 0.02), Color(0.3, 0.09, 0.05),
		Color(0.55, 0.34, 0.3), 0.55, 1.15, Color(0.32, 0.11, 0.06), 0.011, 1.08))

	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.8, 0.62)
	sun.light_energy = 1.35
	sun.rotation_degrees = Vector3(-40, -32, 0)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 60.0
	add_child(sun)

	var rim := DirectionalLight3D.new()
	rim.light_color = Color(0.45, 0.35, 0.95)
	rim.light_energy = 0.45
	rim.rotation_degrees = Vector3(-20, 150, 0)
	add_child(rim)

	# Nền đá núi lửa
	var ground := MeshInstance3D.new()
	var gp := PlaneMesh.new()
	gp.size = Vector2(140, 70)
	ground.mesh = gp
	ground.material_override = GCommon.mat(Color(0.085, 0.075, 0.095), 0.05, 0.88)
	ground.position = Vector3(0, -0.02, -6)
	add_child(ground)

	# Thảm đá lát đường đấu
	var lane := MeshInstance3D.new()
	var lp := PlaneMesh.new()
	lp.size = Vector2(58, 7.2)
	lane.mesh = lp
	var lm := StandardMaterial3D.new()
	var tex_path := "res://assets/textures/stone_floor.png"
	if ResourceLoader.exists(tex_path):
		lm.albedo_texture = load(tex_path)
		lm.uv1_scale = Vector3(14, 1.8, 1)
		lm.albedo_color = Color(0.95, 0.82, 0.78)
	else:
		lm.albedo_color = Color(0.16, 0.13, 0.14)
	lm.roughness = 0.6
	lm.metallic = 0.15
	lane.material_override = lm
	lane.position = Vector3(0, 0.01, 0)
	add_child(lane)

	# Biển dung nham phía sau
	var lava := MeshInstance3D.new()
	var lavap := PlaneMesh.new()
	lavap.size = Vector2(260, 110)
	lava.mesh = lavap
	lava.material_override = GCommon.mat(Color(1.0, 0.32, 0.05), 0.0, 0.4, Color(1.0, 0.38, 0.06), 2.6)
	lava.position = Vector3(0, -0.45, -40)
	add_child(lava)

	var lav_front := MeshInstance3D.new()
	var lavap2 := PlaneMesh.new()
	lavap2.size = Vector2(160, 12)
	lav_front.mesh = lavap2
	lav_front.material_override = GCommon.mat(Color(1.0, 0.32, 0.05), 0.0, 0.4, Color(1.0, 0.38, 0.06), 2.2)
	lav_front.position = Vector3(0, -0.25, -7.5)
	add_child(lav_front)

	# Vách đá + nón núi lửa phía xa
	var rock_mat := GCommon.mat(Color(0.075, 0.055, 0.075), 0.05, 0.9)
	var vent_mat := GCommon.mat(Color(1.0, 0.45, 0.1), 0.0, 0.5, Color(1.0, 0.45, 0.1), 3.5)
	for i in 13:
		var x := -52.0 + float(i) * 8.6 + _rng.randf_range(-2.5, 2.5)
		var z := _rng.randf_range(-44.0, -20.0)
		var h := _rng.randf_range(9.0, 24.0)
		var r := _rng.randf_range(3.2, 7.0)
		var spire := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = r * 0.22
		cm.bottom_radius = r
		cm.height = h
		cm.radial_segments = 7
		cm.rings = 3
		spire.mesh = cm
		spire.material_override = rock_mat
		spire.position = Vector3(x, h * 0.5 - 0.5, z)
		spire.rotation.y = _rng.randf() * TAU
		add_child(spire)
		var vent := MeshInstance3D.new()
		var vm := SphereMesh.new()
		vm.radius = r * 0.2
		vm.height = r * 0.5
		vent.mesh = vm
		vent.material_override = vent_mat
		vent.position = Vector3(x, h - 0.4, z)
		add_child(vent)
	# Núi lửa lớn ở xa
	var volcano := MeshInstance3D.new()
	var vc := CylinderMesh.new()
	vc.top_radius = 5.5
	vc.bottom_radius = 34.0
	vc.height = 30.0
	vc.radial_segments = 10
	volcano.mesh = vc
	volcano.material_override = rock_mat
	volcano.position = Vector3(-6, 14.2, -78)
	add_child(volcano)
	var crater := MeshInstance3D.new()
	var crm := CylinderMesh.new()
	crm.top_radius = 5.2
	crm.bottom_radius = 5.6
	crm.height = 0.6
	crater.mesh = crm
	crater.material_override = vent_mat
	crater.position = Vector3(-6, 29.0, -78)
	add_child(crater)
	var vl := OmniLight3D.new()
	vl.light_color = Color(1.0, 0.42, 0.12)
	vl.light_energy = 5.0
	vl.omni_range = 45.0
	vl.position = Vector3(-6, 34.0, -70)
	add_child(vl)

	# Cột đền, đuốc, thùng gỗ dọc hai bên đường đấu
	for i in 12:
		var x2 := -33.0 + float(i) * 6.0
		var z2 := -4.8
		var col_name := "column.glb" if i % 2 == 0 else "pillar_decorated.glb"
		var col := GCommon.model(DUNGEON + col_name)
		add_child(col)
		col.position = Vector3(x2, 0, z2)
		col.rotation.y = _rng.randf_range(-0.08, 0.08)
		col.scale = Vector3.ONE * 1.3
		if i % 2 == 0:
			var torch := GCommon.model(DUNGEON + "torch_lit.glb")
			add_child(torch)
			torch.position = Vector3(x2, 0.35, z2 + 0.8)
			torch.scale = Vector3.ONE * 1.8
			var l := OmniLight3D.new()
			l.light_color = Color(1.0, 0.58, 0.25)
			l.light_energy = 3.0
			l.omni_range = 10.0
			l.omni_attenuation = 1.4
			l.position = Vector3(x2, 2.6, z2 + 1.0)
			add_child(l)
	# Thùng gỗ, rương, đá vụn phía xa (không che tầm nhìn)
	var clutter := ["barrel_large.glb", "crates_stacked.glb", "barrel_small_stack.glb", "rubble_half.glb", "chest_gold.glb", "barrel_large_decorated.glb"]
	for i in 18:
		var x3 := -32.0 + float(i) * 3.7 + _rng.randf_range(-1.0, 1.0)
		var z3 := _rng.randf_range(-4.2, -3.6)
		var c := GCommon.model(DUNGEON + str(clutter[i % clutter.size()]))
		add_child(c)
		c.position = Vector3(x3, 0, z3)
		c.rotation.y = _rng.randf() * TAU
		c.scale = Vector3.ONE * _rng.randf_range(0.75, 0.95)

	# Cờ hiệu thưa phía sau
	for i in 5:
		var x4 := -26.0 + float(i) * 13.0
		var b := GCommon.model(DUNGEON + ("banner_patternA_red.glb" if i % 2 == 0 else "banner_triple_brown.glb"))
		add_child(b)
		b.position = Vector3(x4, 0.2, -7.2)
		b.scale = Vector3.ONE * 1.3

	# Dòng than hồng bay lên
	var embers := GPUParticles3D.new()
	embers.amount = 200
	embers.lifetime = 6.0
	embers.preprocess = 4.0
	embers.visibility_aabb = AABB(Vector3(-36, -2, -14), Vector3(72, 26, 30))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(36, 0.4, 5)
	pm.gravity = Vector3(0.3, 1.6, 0)
	pm.initial_velocity_min = 0.5
	pm.initial_velocity_max = 1.8
	pm.scale_min = 0.5
	pm.scale_max = 1.6
	pm.color = Color(1.0, 0.55, 0.2, 0.9)
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 1.2
	embers.process_material = pm
	var quad := QuadMesh.new()
	quad.size = Vector2(0.1, 0.1)
	var qm := GCommon.additive_mat(Color(1.0, 0.6, 0.25, 0.9), 1.6)
	qm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	quad.material = qm
	embers.draw_pass_1 = quad
	embers.position = Vector3(0, 0.3, -2)
	add_child(embers)

	_enemy_root = Node3D.new()
	add_child(_enemy_root)
	_fx_root = Node3D.new()
	add_child(_fx_root)


func _build_player() -> void:
	_p_node = Node3D.new()
	add_child(_p_node)
	_p_model = GCommon.model("res://assets/kaykit/adventurers/Knight.glb")
	_p_model.scale = Vector3.ONE * 1.15
	_p_node.add_child(_p_model)
	_p_anim = GCommon.find_anim(_p_model)
	GCommon.play(_p_anim, ["Idle"], true)
	_p_light = OmniLight3D.new()
	_p_light.light_color = Color(1.0, 0.7, 0.4)
	_p_light.light_energy = 2.2
	_p_light.omni_range = 8.0
	_p_light.position = Vector3(0, 1.8, 0.8)
	_p_node.add_child(_p_light)

	_camera = Camera3D.new()
	_camera.fov = 42.0
	_camera.near = 0.3
	_camera.far = 260.0
	add_child(_camera)
	_camera.position = Vector3(0, 3.6, 12.8)
	_camera.look_at(Vector3(0, 2.7, 0), Vector3.UP)
	_camera.current = true


# ============================================================================
# Vòng lặp chính
# ============================================================================

func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	if state == "playing":
		_elapsed += delta
		_demo_t += delta
		_update_player(delta)
		_update_waves(delta)
		_update_enemies(delta)
		_update_eprojs(delta)
		_update_firewaves(delta)
		_update_fx(delta)
		_update_camera(delta)
	_update_hud()


func _axis() -> float:
	if App.demo_mode:
		return signf(sin(_demo_t * 1.1)) * (0.7 if absf(sin(_demo_t * 1.1)) > 0.25 else 0.0)
	var a := 0.0
	if TouchPad.down(KEY_A) or TouchPad.down(KEY_LEFT):
		a -= 1.0
	if TouchPad.down(KEY_D) or TouchPad.down(KEY_RIGHT):
		a += 1.0
	return a


func _pressed_jump() -> bool:
	if App.demo_mode:
		return fmod(_demo_t, 1.9) < 0.06
	return TouchPad.down(KEY_W) or TouchPad.down(KEY_UP) or TouchPad.down(KEY_SPACE)


func _pressed_dash() -> bool:
	if App.demo_mode:
		return fmod(_demo_t, 2.6) < 0.06
	return TouchPad.down(KEY_K) or TouchPad.down(KEY_SHIFT)


func _pressed_attack() -> bool:
	if App.demo_mode:
		return true
	return TouchPad.down(KEY_J) or (not TouchPad.visible and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT))


func _update_player(delta: float) -> void:
	var axis := _axis()
	if axis != 0.0:
		_facing = 1 if axis > 0.0 else -1

	# Lướt
	_dash_cd = maxf(0.0, _dash_cd - delta)
	var dash_down := _pressed_dash()
	if _dash_t > 0.0:
		_dash_t -= delta
		_px += float(_facing) * 17.0 * delta
		if _rng.randf() < 0.5:
			_spark(Vector3(_px, _py + _rng.randf_range(0.4, 1.6), 0.2), Color(1.0, 0.55, 0.25), 1.6)
	elif dash_down and not _prev_dash and _dash_cd <= 0.0:
		_dash_t = 0.2
		_dash_cd = 1.15
		_invuln = maxf(_invuln, 0.32)
		Audio.sfx("dash", -3.0)
		_ring(Vector3(_px, _py + 0.1, 0), Color(1.0, 0.6, 0.3), 1.8, 0.3)
	_prev_dash = dash_down

	var speed := 7.4 * (0.0 if _dash_t > 0.0 else 1.0)
	if not _on_ground:
		speed *= 0.85
	_px += axis * speed * delta
	_px = clampf(_px, -LANE_HALF, LANE_HALF)

	# Nhảy (nhảy kép)
	var jump_down := _pressed_jump()
	if jump_down and not _prev_jump and _jumps > 0:
		_vy = 12.6
		_on_ground = false
		_jumps -= 1
		Audio.sfx("jump", -4.0, 1.0 + (0.15 if _jumps == 0 else 0.0))
		_ring(Vector3(_px, _py + 0.05, 0), Color(1.0, 0.75, 0.45), 1.1, 0.25)
	_prev_jump = jump_down
	if not _on_ground:
		_vy -= 34.0 * delta
		_py += _vy * delta
		if _py <= 0.0:
			_py = 0.0
			_vy = 0.0
			_on_ground = true
			_jumps = 2
			_ring(Vector3(_px, 0.06, 0), Color(1.0, 0.7, 0.4), 0.9, 0.2)

	# Công kích
	_atk_t = maxf(0.0, _atk_t - delta)
	if _atk_anim_t > 0.0:
		_atk_anim_t -= delta
	var atk_down := _pressed_attack()
	if atk_down and _atk_t <= 0.0:
		_do_attack()
	if _invuln > 0.0:
		_invuln -= delta
	if _hit_t > 0.0:
		_hit_t -= delta

	# Hoạt ảnh + hướng nhìn
	var target_rot := PI * 0.5 * float(_facing)
	_p_model.rotation.y = lerp_angle(_p_model.rotation.y, target_rot, 1.0 - exp(-18.0 * delta))
	if _atk_anim_t > 0.0:
		GCommon.play(_p_anim, ["1H_Melee_Attack_Slice_Horizontal"], false, 1.9, 0.06)
	elif _dash_t > 0.0:
		GCommon.play(_p_anim, ["Dodge_Forward", "Running_A"], true, 1.2, 0.05)
	elif not _on_ground:
		GCommon.play(_p_anim, ["Jump_Idle", "Idle"], true, 1.0, 0.08)
	elif absf(axis) > 0.01:
		GCommon.play(_p_anim, ["Running_A"], true, 1.2, 0.1)
	else:
		GCommon.play(_p_anim, ["Idle"], true, 1.0, 0.12)
	_p_node.position = Vector3(_px, _py, 0.0)
	if _hit_t > 0.0:
		var k := _hit_t / 0.3
		_p_model.scale = Vector3.ONE * 1.15 * (1.0 + 0.1 * k)
		_p_light.light_color = Color(1.0, 0.3, 0.25).lerp(Color(1.0, 0.7, 0.4), 1.0 - k)
	else:
		_p_model.scale = Vector3.ONE * 1.15
		_p_light.light_color = Color(1.0, 0.7, 0.4)


func _do_attack() -> void:
	_atk_t = 0.34
	_atk_anim_t = 0.28
	_combo_step = (_combo_step + 1) % 3
	var heavy := _combo_step == 0
	var dmg := 24.0 * (1.7 if heavy else 1.0)
	var reach := 3.5 if heavy else 2.9
	var hit_any := false
	for e in _enemies:
		if e["dead"]:
			continue
		var ep: Vector3 = e["pos"]
		var dx := (ep.x - _px) * float(_facing)
		if dx > -0.3 and dx < reach + float(e["radius"]) and absf(ep.y - _py) < 2.2:
			_hit_enemy(e, dmg, 1.25 if heavy else 0.7)
			hit_any = true
	Audio.sfx("slash", -3.0, 1.25 if heavy else _rng.randf_range(0.95, 1.1))
	_slash_vfx(heavy)
	if heavy:
		_shake = maxf(_shake, 0.28)
		_ring(Vector3(_px + float(_facing) * 1.4, _py + 0.1, 0), Color(1.0, 0.55, 0.25), 3.6, 0.36, true)
		_firewave(Vector3(_px + float(_facing) * 1.0, _py + 0.9, 0), _facing, 30.0, 3.2)
	if hit_any:
		combo += 1
		combo_t = 2.2
		_score_pop = 0.25


func _slash_vfx(heavy: bool) -> void:
	var mat := ShaderMaterial.new()
	mat.shader = _slash_shader
	var col := Color(1.0, 0.62, 0.25, 0.95) if not heavy else Color(1.0, 0.82, 0.5, 1.0)
	mat.set_shader_parameter("tint", col)
	var mi := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(3.8 if not heavy else 4.8, 3.8 if not heavy else 4.8)
	mi.mesh = qm
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position = Vector3(_px + float(_facing) * 0.9, _py + 1.25, 0.6)
	mi.scale = Vector3(0.75 * float(_facing), 0.75, 1.0)
	_fx_root.add_child(mi)
	var tw := mi.create_tween()
	tw.set_parallel(true)
	tw.tween_property(mi, "scale", Vector3(1.2 * float(_facing), 1.2, 1.0), 0.2).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(mat, "shader_parameter/tint", Color(col.r, col.g, col.b, 0.0), 0.22).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.chain().tween_callback(mi.queue_free)


func _firewave(pos: Vector3, dir: int, speed: float, dmg: float) -> void:
	var mi := MeshInstance3D.new()
	mi.mesh = _wave_mesh
	mi.material_override = _mat_wave
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position = pos
	mi.scale = Vector3(1.0, 1.0 + 0.15 * float(dir), 1.0)
	_fx_root.add_child(mi)
	var hit_nodes: Array = []
	_waves.append({"node": mi, "pos": pos, "dir": dir, "speed": speed, "dmg": dmg, "life": 0.75, "hit": hit_nodes})


func _update_firewaves(delta: float) -> void:
	for i in range(_waves.size() - 1, -1, -1):
		var w: Dictionary = _waves[i]
		w["life"] = float(w["life"]) - delta
		var pos: Vector3 = w["pos"]
		pos.x += float(w["dir"]) * float(w["speed"]) * delta
		w["pos"] = pos
		var node: MeshInstance3D = w["node"]
		node.position = pos
		node.scale.y = 1.0 + sin(_elapsed * 30.0) * 0.08
		for e in _enemies:
			if e["dead"] or w["hit"].has(e["node"]):
				continue
			var ep: Vector3 = e["pos"]
			if absf(ep.x - pos.x) < 0.9 + float(e["radius"]) and absf(ep.y - _py) < 2.0:
				w["hit"].append(e["node"])
				_hit_enemy(e, float(w["dmg"]), 0.9 * float(w["dir"]))
		if float(w["life"]) <= 0.0:
			node.queue_free()
			_waves.remove_at(i)


# ---------------------------- Địch -------------------------------------------

func _update_waves(delta: float) -> void:
	if _wave_spawn_left > 0:
		_wave_spawn_t -= delta
		if _wave_spawn_t <= 0.0:
			_wave_spawn_t = 0.34
			_wave_spawn_left -= 1
			_spawn_wave_enemy()
	elif _wave_break > 0.0:
		_wave_break -= delta
		if _wave_break <= 0.0:
			_start_wave(wave + 1)
	elif _enemies.is_empty() and state == "playing":
		# Hết đợt
		if _boss_spawned and wave >= BOSS_WAVE:
			_win()
			return
		_hp = minf(_max_hp, _hp + _max_hp * 0.25)
		score += wave * 50
		_banner("HẾT ĐỢT %d  •  +%d ĐIỂM  •  HỒI 25%% MÁU" % [wave, wave * 50], Color(0.6, 0.95, 0.65))
		Audio.sfx("levelup", -6.0)
		_wave_break = 2.2


func _start_wave(n: int) -> void:
	wave = n
	_wave_break = 0.0
	_boss_spawned = false
	if n >= BOSS_WAVE:
		_boss_spawned = true
		_wave_spawn_left = 2
		_spawn_boss()
		_banner("HỎA CHÚA GIÁNG THẾ!", Color(1.0, 0.45, 0.3))
		Audio.sfx("horn")
		_shake = maxf(_shake, 0.5)
	else:
		_wave_spawn_left = mini(4 + n * 2, 16)
		_banner("ĐỢT %d" % n, Color(1.0, 0.72, 0.35))
		Audio.sfx("horn", -4.0)


func _spawn_boss() -> void:
	_spawn_enemy("warrior", _cam_x + 13.0, true)
	_boss_box.visible = true


func _spawn_wave_enemy() -> void:
	var side := 1.0 if _rng.randf() < 0.5 else -1.0
	var x := _cam_x + side * _rng.randf_range(13.5, 17.0)
	x = clampf(x, -LANE_HALF - 3.0, LANE_HALF + 3.0)
	if absf(x - _px) < 7.0:
		x = _px - side * 13.0
		x = clampf(x, -LANE_HALF - 3.0, LANE_HALF + 3.0)
	_spawn_enemy(_pick_kind(), x, false)


func _pick_kind() -> String:
	var r := _rng.randf()
	if wave <= 1:
		return "minion" if r < 0.75 else "rogue"
	if wave <= 3:
		return "minion" if r < 0.5 else ("rogue" if r < 0.85 else "warrior")
	if wave <= 5:
		return "minion" if r < 0.36 else ("rogue" if r < 0.62 else ("warrior" if r < 0.82 else "mage"))
	return "minion" if r < 0.28 else ("rogue" if r < 0.52 else ("warrior" if r < 0.74 else "mage"))


func _spawn_enemy(kind: String, x: float, boss: bool) -> void:
	var info: Dictionary = ENEMY_KINDS[kind]
	var node := Node3D.new()
	var model := GCommon.model(SKELETONS + str(info["path"]))
	node.add_child(model)
	_enemy_root.add_child(node)
	var ap := GCommon.find_anim(model)
	var sc: float = float(info["scale"])
	var max_ehp: float = float(info["hp"]) * (1.0 + float(wave - 1) * 0.12)
	var spd: float = float(info["speed"])
	var dmg: float = float(info["dmg"]) * (1.0 + float(wave - 1) * 0.05)
	var radius: float = float(info["radius"])
	var sc_score: int = int(info["score"])
	var walk: Array = info["walk"]
	if boss:
		sc = 2.7
		max_ehp = 680.0 + float(wave - BOSS_WAVE) * 80.0
		spd = 2.5
		dmg = 26.0
		radius = 1.3
		sc_score = 5000
		walk = ["Walking_A", "Running_A"]
	node.scale = Vector3.ONE * sc
	node.position = Vector3(x, 0, 0)
	GCommon.play(ap, walk, true, _rng.randf_range(0.95, 1.1))
	if boss:
		var bl := OmniLight3D.new()
		bl.light_color = Color(1.0, 0.4, 0.2)
		bl.light_energy = 3.5
		bl.omni_range = 12.0
		bl.position = Vector3(0, 2.0, 0)
		node.add_child(bl)
	_ring(Vector3(x, 0.05, 0), Color(1.0, 0.45, 0.25) if boss else Color(0.8, 0.35, 0.95), 1.6 if not boss else 4.0, 0.4)
	var e := {
		"node": node, "model": model, "anim": ap, "kind": kind, "boss": boss,
		"pos": Vector3(x, 0, _rng.randf_range(-0.35, 0.35)), "hp": max_ehp, "max_hp": max_ehp, "speed": spd, "dmg": dmg,
		"radius": radius, "scale": sc, "score": sc_score, "dead": false, "dead_t": 0.0, "hit_t": 0.0,
		"atk_t": _rng.randf_range(0.2, 0.7), "shoot_t": _rng.randf_range(1.0, 2.4), "slam_t": 4.5, "phase": _rng.randf() * TAU, "walk": walk, "cast_t": 0.0,
	}
	_enemies.append(e)
	if boss:
		_boss_ref = e


func _update_enemies(delta: float) -> void:
	var boss_alive := false
	for i in range(_enemies.size() - 1, -1, -1):
		var e: Dictionary = _enemies[i]
		var node: Node3D = e["node"]
		if e["dead"]:
			e["dead_t"] = float(e["dead_t"]) + delta
			if float(e["dead_t"]) > 1.25:
				node.queue_free()
				_enemies.remove_at(i)
			continue
		if e["boss"]:
			boss_alive = true
		var pos: Vector3 = e["pos"]
		var to_p := _px - pos.x
		var adx := absf(to_p)
		var toward := signf(to_p) if adx > 0.01 else 1.0
		var spd: float = e["speed"]
		var casting: bool = float(e["cast_t"]) > 0.0
		if casting:
			e["cast_t"] = float(e["cast_t"]) - delta
		elif e["kind"] == "mage" and not e["boss"]:
			if adx < 6.0:
				pos.x -= toward * spd * 0.8 * delta
			elif adx > 8.5:
				pos.x += toward * spd * delta
			e["shoot_t"] = float(e["shoot_t"]) - delta
			if float(e["shoot_t"]) <= 0.0 and adx < 18.0 and state == "playing":
				e["shoot_t"] = 2.7
				e["cast_t"] = 0.45
				GCommon.play(e["anim"], ["Spellcast_Shoot", "Walking_A"], true, 1.0, 0.1)
				var from := Vector3(pos.x + toward * 0.5, 1.35, 0.0)
				var target := Vector3(_px, _py + 0.9, 0.0)
				var vel := (target - from).normalized() * 8.0
				_spawn_eproj(from, vel, float(e["dmg"]))
		else:
			if adx > 0.8 + (0.5 if e["boss"] else 0.0):
				pos.x += toward * spd * delta
		# Sát thương tiếp xúc
		if state == "playing" and adx < 0.7 + float(e["radius"]) and absf(_py) < 1.9:
			e["atk_t"] = float(e["atk_t"]) - delta
			if float(e["atk_t"]) <= 0.0:
				e["atk_t"] = 0.9
				_damage_player(float(e["dmg"]), pos.x)
				if not e["boss"]:
					GCommon.play(e["anim"], ["1H_Melee_Attack_Chop", "Walking_A"], true, 1.0, 0.08)
		# Trùm: đập đất tạo vòng lửa
		if e["boss"] and state == "playing":
			e["slam_t"] = float(e["slam_t"]) - delta
			if float(e["slam_t"]) <= 0.0 and adx < 16.0:
				e["slam_t"] = 4.4
				_ring(Vector3(pos.x, 0.1, 0), Color(1.0, 0.45, 0.2), 4.2, 0.55, true)
				_shake = maxf(_shake, 0.5)
				Audio.sfx("explode", -3.0, 1.25)
				if absf(_px - pos.x) < 3.6 and _py < 1.2:
					_damage_player(float(e["dmg"]) * 0.85, pos.x)
		pos.x = clampf(pos.x, -LANE_HALF - 4.0, LANE_HALF + 4.0)
		e["pos"] = pos
		node.position = Vector3(pos.x, 0.0, pos.z)
		var dy := _py - 0.0
		var face := signf(to_p) if adx > 0.05 else toward
		node.rotation.y = lerp_angle(node.rotation.y, PI * 0.5 * face, 1.0 - exp(-12.0 * delta))
		if not casting:
			GCommon.play(e["anim"], e["walk"], true, 1.0 if adx > 0.9 else 0.6, 0.1)
		var dy_adjust := 0.0
		if float(e["hit_t"]) > 0.0:
			e["hit_t"] = float(e["hit_t"]) - delta
			var k: float = clampf(float(e["hit_t"]) / 0.14, 0.0, 1.0)
			node.scale = Vector3.ONE * float(e["scale"]) * (1.0 + 0.12 * k)
		else:
			node.scale = Vector3.ONE * float(e["scale"])
		if boss_alive and _boss_ref.get("node", null) == node:
			_boss_bar.max_value = float(e["max_hp"])
			_boss_bar.value = maxf(0.0, float(e["hp"]))
		if dy_adjust != 0.0:
			pass
	_boss_box.visible = boss_alive


func _hit_enemy(e: Dictionary, amount: float, push: float) -> void:
	if e["dead"]:
		return
	e["hp"] = float(e["hp"]) - amount
	e["hit_t"] = 0.14
	var pos: Vector3 = e["pos"]
	if not e["boss"]:
		pos.x += push * float(_facing) * 0.6
	else:
		pos.x += push * float(_facing) * 0.1
	pos.x = clampf(pos.x, -LANE_HALF - 4.0, LANE_HALF + 4.0)
	e["pos"] = pos
	_spark(Vector3(pos.x, 1.3, 0.35), Color(1.0, 0.65, 0.3), 1.5)
	_dmg_num(Vector3(pos.x, 2.0 * float(e["scale"]) + 0.35, 0.2), str(int(amount)), Color(1.0, 0.85, 0.5) if amount > 30.0 else Color(1.0, 0.95, 0.9), amount > 30.0)
	Audio.sfx("hit", -9.0, _rng.randf_range(0.92, 1.15))
	if float(e["hp"]) <= 0.0:
		_kill_enemy(e)


func _kill_enemy(e: Dictionary) -> void:
	e["dead"] = true
	e["dead_t"] = 0.0
	kills += 1
	var mult := 1.0 + minf(float(combo), 30.0) * 0.04
	var add := int(round(float(e["score"]) * mult))
	score += add
	_score_pop = 0.2
	GCommon.play(e["anim"], ["Death_A"], false, 1.0, 0.05)
	var pos: Vector3 = e["pos"]
	if e["boss"]:
		Audio.sfx("explode", 0.0, 0.8)
		_shake = maxf(_shake, 0.8)
		_ring(Vector3(pos.x, 0.15, 0), Color(1.0, 0.55, 0.25), 9.0, 0.9, true)
		_ring(Vector3(pos.x, 0.15, 0), Color(1.0, 0.9, 0.6), 6.0, 0.7)
		_boss_box.visible = false
		for j in 6:
			_spark(Vector3(pos.x + _rng.randf_range(-2, 2), _rng.randf_range(0.5, 3.0), 0.5), Color(1.0, 0.7, 0.3), 3.0)
	else:
		Audio.sfx("explode", -10.0, _rng.randf_range(1.1, 1.5))
		_spark(Vector3(pos.x, 1.2, 0.4), Color(1.0, 0.55, 0.25), 2.2)


func _spawn_eproj(from: Vector3, vel: Vector3, dmg: float) -> void:
	var mi := MeshInstance3D.new()
	mi.mesh = _orb_mesh
	mi.material_override = _mat_orb
	mi.position = from
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fx_root.add_child(mi)
	_eprojs.append({"node": mi, "pos": from, "vel": vel, "dmg": dmg, "life": 4.0})
	Audio.sfx("shoot", -12.0, 0.75)


func _update_eprojs(delta: float) -> void:
	for i in range(_eprojs.size() - 1, -1, -1):
		var p: Dictionary = _eprojs[i]
		p["life"] = float(p["life"]) - delta
		var pos: Vector3 = p["pos"] + p["vel"] * delta
		p["pos"] = pos
		var node: MeshInstance3D = p["node"]
		node.position = pos
		if _rng.randf() < 0.5:
			_spark(pos, Color(1.0, 0.5, 0.2), 0.9)
		var remove := float(p["life"]) <= 0.0 or pos.x < -LANE_HALF - 6.0 or pos.x > LANE_HALF + 6.0
		if state == "playing" and Vector2(pos.x - _px, pos.y - (_py + 0.95)).length() < 0.85:
			_damage_player(float(p["dmg"]), pos.x - signf(p["vel"].x) * 3.0)
			remove = true
		if remove:
			node.queue_free()
			_eprojs.remove_at(i)


func _damage_player(amount: float, from_x: float) -> void:
	if _invuln > 0.0 or _dash_t > 0.0 or state != "playing":
		return
	_hp -= amount
	_invuln = 0.7
	_hit_t = 0.3
	_shake = maxf(_shake, 0.4)
	combo = 0
	combo_t = 0.0
	Audio.sfx("hurt", -1.0)
	var away := signf(_px - from_x)
	if away == 0.0:
		away = -float(_facing)
	_px = clampf(_px + away * 0.9, -LANE_HALF, LANE_HALF)
	_vy = maxf(_vy, 3.0)
	_on_ground = false
	var tw := create_tween()
	_vignette.color = Color(0.95, 0.12, 0.1, 0.28)
	tw.tween_property(_vignette, "color", Color(0.95, 0.12, 0.1, 0.0), 0.32)
	if _hp <= 0.0:
		_hp = 0.0
		_die()


func _die() -> void:
	state = "dead"
	Audio.sfx("lose")
	GCommon.play(_p_anim, ["Death_A"], false, 1.0, 0.05)
	var rec := App.set_record("ember", float(score))
	_show_end(false, rec)


func _win() -> void:
	state = "won"
	Audio.sfx("win")
	score += 1000
	var rec := App.set_record("ember", float(score))
	_show_end(true, rec)


# ---------------------------- Hiệu ứng ---------------------------------------

func _spark(pos: Vector3, color: Color, size: float) -> void:
	var m := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.1
	sm.height = 0.2
	m.mesh = sm
	m.material_override = GCommon.additive_mat(Color(color.r, color.g, color.b, 0.95), 1.6)
	m.position = pos
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fx_root.add_child(m)
	var s := size * _rng.randf_range(0.7, 1.3)
	var dx := _rng.randf_range(-0.5, 0.5) * s
	var tw := m.create_tween()
	tw.set_parallel(true)
	tw.tween_property(m, "position", pos + Vector3(dx, 0.6 * s, 0.3), 0.22).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_property(m, "scale", Vector3.ONE * s * 2.2, 0.22).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_property(m, "transparency", 1.0, 0.22).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.chain().tween_callback(m.queue_free)


func _dmg_num(pos: Vector3, text: String, color: Color, big: bool) -> void:
	if _enemies.size() > 22 and not big and _rng.randf() < 0.5:
		return
	var l := GCommon.text3d(text, 58 if big else 42, color, 8)
	l.position = pos
	_fx_root.add_child(l)
	var tw := l.create_tween()
	tw.set_parallel(true)
	tw.tween_property(l, "position:y", pos.y + 1.4, 0.5).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "modulate:a", 0.0, 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_property(l, "outline_modulate:a", 0.0, 0.5)
	tw.chain().tween_callback(l.queue_free)


func _ring(pos: Vector3, color: Color, radius: float, dur: float, big := false) -> void:
	var m := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.86
	torus.outer_radius = 1.0
	torus.rings = 40
	torus.ring_segments = 6
	m.mesh = torus
	m.material_override = GCommon.additive_mat(Color(color.r, color.g, color.b, 0.9), 1.4)
	m.position = pos
	m.scale = Vector3.ONE * 0.2
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fx_root.add_child(m)
	_rings.append({"node": m, "t": 0.0, "dur": dur, "radius": radius, "big": big})


func _update_fx(delta: float) -> void:
	for i in range(_rings.size() - 1, -1, -1):
		var r: Dictionary = _rings[i]
		r["t"] = float(r["t"]) + delta
		var k: float = clampf(float(r["t"]) / float(r["dur"]), 0.0, 1.0)
		var node: MeshInstance3D = r["node"]
		var ease_k := 1.0 - pow(1.0 - k, 2.0)
		node.scale = Vector3(1.0, 1.0 if bool(r["big"]) else 0.4, 1.0) * (0.2 + ease_k * float(r["radius"]))
		var mat: StandardMaterial3D = node.material_override
		mat.albedo_color.a = 0.9 * (1.0 - k)
		if k >= 1.0:
			node.queue_free()
			_rings.remove_at(i)
	if _shake > 0.0:
		_shake = maxf(0.0, _shake - delta * 1.8)
	if _banner_t > 0.0:
		_banner_t -= delta
		if _banner_t <= 0.0:
			_lbl_banner.visible = false
	if combo_t > 0.0:
		combo_t -= delta
		if combo_t <= 0.0:
			combo = 0
	if _score_pop > 0.0:
		_score_pop -= delta


func _update_camera(delta: float) -> void:
	var target := clampf(_px * 0.82, -16.5, 16.5)
	_cam_x = lerpf(_cam_x, target, 1.0 - exp(-4.5 * delta))
	var shake_off := Vector3.ZERO
	if _shake > 0.0:
		shake_off = Vector3(_rng.randf_range(-1, 1), _rng.randf_range(-1, 1), 0) * _shake * 0.5
	_camera.position = Vector3(_cam_x, 3.6, 12.8) + shake_off
	_camera.look_at(Vector3(_cam_x, 2.7, 0) + shake_off * 0.6, Vector3.UP)


# ============================================================================
# Giao diện
# ============================================================================

func _build_ui() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	var hud := Control.new()
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(hud)

	_vignette = ColorRect.new()
	_vignette.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_vignette.color = Color(0.95, 0.12, 0.1, 0.0)
	_vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(_vignette)

	var top := HBoxContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_left = 26
	top.offset_right = -26
	top.offset_top = 24
	top.add_theme_constant_override("separation", 16)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(top)

	# Máu + đợt + lướt
	var left := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.1), 12)
	left.custom_minimum_size = Vector2(360, 0)
	left.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(left)
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 6)
	lv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	left.add_child(lv)
	var lrow := HBoxContainer.new()
	lrow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lv.add_child(lrow)
	_lbl_wave = UiKit.label("ĐỢT 1 / %d" % BOSS_WAVE, 13, Color(1.0, 0.72, 0.35), "bold")
	_lbl_wave.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lrow.add_child(_lbl_wave)
	var dash_lbl := UiKit.label("LƯỚT", 11, UiKit.C_MUTED, "bold")
	dash_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lrow.add_child(dash_lbl)
	_dash_bar = UiKit.progress(100, 100, Color(1.0, 0.7, 0.35), 8)
	_dash_bar.custom_minimum_size = Vector2(66, 8)
	_dash_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	lrow.add_child(_dash_bar)
	_hp_bar = UiKit.progress(100, 100, Color(0.98, 0.32, 0.3), 14)
	lv.add_child(_hp_bar)
	_lbl_hp = UiKit.label("100 / 100", 15, UiKit.C_TEXT, "bold")
	lv.add_child(_lbl_hp)

	# Giữa: thanh trùm
	var center := VBoxContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(center)
	_boss_box = UiKit.panel(Color(0.1, 0.05, 0.06, 0.92), 14, Color(1.0, 0.4, 0.3, 0.5), 10)
	_boss_box.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	_boss_box.custom_minimum_size = Vector2(520, 0)
	_boss_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_boss_box.visible = false
	center.add_child(_boss_box)
	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 4)
	bv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_boss_box.add_child(bv)
	_lbl_boss = UiKit.label("HỎA CHÚA", 14, Color(1.0, 0.6, 0.45), "bold")
	_lbl_boss.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(_lbl_boss)
	_boss_bar = UiKit.progress(100, 100, Color(1.0, 0.38, 0.26), 14)
	bv.add_child(_boss_bar)

	# Điểm
	var right := UiKit.panel(UiKit.C_PANEL, 16, Color(1, 1, 1, 0.1), 12)
	right.custom_minimum_size = Vector2(230, 0)
	right.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(right)
	var rv := VBoxContainer.new()
	rv.add_theme_constant_override("separation", -2)
	rv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	right.add_child(rv)
	_lbl_record = UiKit.label("Kỷ lục --", 12, UiKit.C_MUTED, "semi")
	_lbl_record.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	rv.add_child(_lbl_record)
	_lbl_score = UiKit.label("0", 34, Color(1.0, 0.8, 0.45), "display")
	_lbl_score.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	rv.add_child(_lbl_score)
	_lbl_combo = UiKit.label("", 14, Color(1.0, 0.62, 0.3), "semi")
	_lbl_combo.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	rv.add_child(_lbl_combo)

	_lbl_banner = UiKit.label("", 40, UiKit.C_GOLD, "black")
	_lbl_banner.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	_lbl_banner.offset_left = -650
	_lbl_banner.offset_right = 650
	_lbl_banner.offset_top = -230
	_lbl_banner.offset_bottom = -160
	_lbl_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_banner.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_lbl_banner.add_theme_constant_override("outline_size", 10)
	_lbl_banner.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	_lbl_banner.visible = false
	hud.add_child(_lbl_banner)

	var hint := UiKit.label("A / D di chuyển   •   W / Space nhảy (nhảy kép)   •   J / Chuột trái chém   •   K / Shift lướt   •   ESC tạm dừng", 13, Color(0.95, 0.88, 0.85, 0.6), "semi")
	hint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	hint.offset_left = -520
	hint.offset_right = 520
	hint.offset_top = -38
	hint.offset_bottom = -14
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud.add_child(hint)

	_overlay = Control.new()
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_overlay.visible = false
	hud.add_child(_overlay)


func _banner(text: String, color: Color) -> void:
	_lbl_banner.text = text
	_lbl_banner.add_theme_color_override("font_color", color)
	_lbl_banner.visible = true
	_banner_t = 2.0


func _update_hud() -> void:
	_lbl_wave.text = "ĐỢT %d / %d" % [mini(wave, BOSS_WAVE), BOSS_WAVE]
	_hp_bar.max_value = _max_hp
	_hp_bar.value = maxf(0.0, _hp)
	_lbl_hp.text = "%d / %d" % [int(ceil(_hp)), int(_max_hp)]
	_dash_bar.value = (1.0 - clampf(_dash_cd / 1.15, 0.0, 1.0)) * 100.0
	var best := App.get_record("ember")
	_lbl_record.text = "Kỷ lục " + (UiKit.format_number(int(best)) + " điểm" if best > 0.0 else "--")
	_lbl_score.text = UiKit.format_number(score)
	_lbl_score.pivot_offset = _lbl_score.size * 0.5
	var s := 1.0 + clampf(_score_pop / 0.2, 0.0, 1.0) * 0.12
	_lbl_score.scale = Vector2(s, s)
	if combo >= 2:
		_lbl_combo.text = "CHUỖI x%d  (+%d%%)" % [combo, int(minf(float(combo), 30.0) * 4.0)]
	else:
		_lbl_combo.text = ""


func _overlay_base() -> VBoxContainer:
	UiKit.clear_children(_overlay)
	_overlay.visible = true
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.012, 0.02, 0.76)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.add_child(center)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 16)
	center.add_child(v)
	return v


func _hide_overlay() -> void:
	UiKit.clear_children(_overlay)
	_overlay.visible = false


func _show_end(won: bool, is_record: bool) -> void:
	var v := _overlay_base()
	var accent := Color(1.0, 0.62, 0.3) if won else Color(1.0, 0.4, 0.36)
	var panel := UiKit.panel(UiKit.C_PANEL_LIGHT, 26, Color(accent.r, accent.g, accent.b, 0.4), 34, 28)
	panel.custom_minimum_size = Vector2(580, 0)
	v.add_child(panel)
	var pv := VBoxContainer.new()
	pv.add_theme_constant_override("separation", 12)
	panel.add_child(pv)
	var t := UiKit.label("CHIẾN THẮNG!" if won else "GỤC NGÃ", 44, accent, "black")
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(t)
	var sub_text := "Hỏa Chúa đã bị đánh bại. Ngọn lửa núi lửa đã dịu lại." if won else "Ngọn lửa vẫn cháy. Đứng dậy và thử lại!"
	var sub := UiKit.label(sub_text, 15, UiKit.C_MUTED, "medium")
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(sub)
	pv.add_child(UiKit.hsep())
	var cap := UiKit.label("ĐIỂM", 12, UiKit.C_MUTED, "bold")
	cap.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(cap)
	var score_lbl := UiKit.label(UiKit.format_number(score), 58, UiKit.C_TEXT, "display")
	score_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(score_lbl)
	if is_record and score > 0:
		var rec_chip := UiKit.chip("KỶ LỤC MỚI!", UiKit.C_GOLD, 15)
		rec_chip.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		pv.add_child(rec_chip)
	var stats := HBoxContainer.new()
	stats.alignment = BoxContainer.ALIGNMENT_CENTER
	stats.add_theme_constant_override("separation", 12)
	pv.add_child(stats)
	stats.add_child(UiKit.chip("ĐỢT  %d" % wave, Color(0.9, 0.75, 0.6), 14))
	stats.add_child(UiKit.chip("HẠ GỤC  %s" % UiKit.format_number(kills), Color(0.95, 0.85, 0.8), 14))
	var best := App.get_record("ember")
	var best_lbl := UiKit.label("Kỷ lục hiện tại: %s điểm" % UiKit.format_number(int(best)), 14, UiKit.C_MUTED, "semi")
	best_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pv.add_child(best_lbl)
	pv.add_child(UiKit.spacer(0, 4))
	var again := UiKit.button("CHƠI LẠI", accent, 20, 54)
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
	var resume := UiKit.button("TIẾP TỤC", Color(1.0, 0.62, 0.3), 19, 52)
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
			elif state == "dead" or state == "won":
				App.goto_menu()
			get_viewport().set_input_as_handled()
		elif (state == "dead" or state == "won") and key == KEY_R:
			get_tree().reload_current_scene()
			get_viewport().set_input_as_handled()
