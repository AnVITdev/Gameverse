class_name GCommon
extends RefCounted
## Hàm tiện ích dùng chung cho các game: nạp mô hình, điều khiển hoạt ảnh, vật liệu, môi trường.


static func model(path: String) -> Node3D:
	if not ResourceLoader.exists(path):
		push_warning("Thiếu mô hình: " + path)
		return Node3D.new()
	var ps: PackedScene = load(path)
	if ps == null:
		return Node3D.new()
	var inst = ps.instantiate()
	if inst is Node3D:
		return inst
	inst.queue_free()
	return Node3D.new()


static func find_anim(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n
	for c in n.get_children():
		var r := find_anim(c)
		if r != null:
			return r
	return null


static func play(ap: AnimationPlayer, names: Array, loop := true, speed := 1.0, blend := 0.12) -> String:
	if ap == null:
		return ""
	var list := ap.get_animation_list()
	for c in names:
		var found := ""
		for nm in list:
			if str(nm) == str(c):
				found = str(nm)
				break
		if found == "":
			for nm in list:
				if str(nm).begins_with(str(c) + "-") or str(nm).begins_with(str(c) + "_"):
					found = str(nm)
					break
		if found != "":
			var a := ap.get_animation(found)
			if a != null:
				a.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
			if ap.current_animation != found or not ap.is_playing():
				ap.play(found, blend)
			ap.speed_scale = speed
			return found
	return ""


static func mat(color: Color, metallic := 0.0, roughness := 0.6, emission := Color(0, 0, 0, 1), emission_energy := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.metallic = metallic
	m.roughness = roughness
	if emission_energy > 0.0:
		m.emission_enabled = true
		m.emission = emission
		m.emission_energy_multiplier = emission_energy
	return m


static func glow_mat(color: Color, energy := 2.0, alpha := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color(color.r, color.g, color.b, alpha)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA if alpha < 1.0 else BaseMaterial3D.TRANSPARENCY_DISABLED
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = energy
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func additive_mat(color: Color, energy := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = color
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = energy
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.no_depth_test = false
	return m


static func make_env(top: Color, horizon: Color, ground_bottom: Color, ground_horizon: Color, ambient: Color, ambient_energy := 0.6, glow := 0.9, fog_color := Color(0, 0, 0, 0), fog_density := 0.0, exposure := 1.0) -> WorldEnvironment:
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = top
	sm.sky_horizon_color = horizon
	sm.ground_bottom_color = ground_bottom
	sm.ground_horizon_color = ground_horizon
	sm.sun_angle_max = 18.0
	sky.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = ambient
	env.ambient_light_energy = ambient_energy
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = exposure
	env.glow_enabled = true
	env.glow_intensity = glow
	env.glow_bloom = 0.12
	env.glow_hdr_threshold = 1.0
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT
	if fog_density > 0.0:
		env.fog_enabled = true
		env.fog_light_color = fog_color
		env.fog_density = fog_density
		env.fog_sky_affect = 0.3
	var we := WorldEnvironment.new()
	we.environment = env
	return we


static func mesh_instance(mesh: Mesh, material: Material, pos := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = material
	mi.position = pos
	return mi


static func text3d(text: String, size := 48, color := Color.WHITE, outline := 6) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font = UiKit.font("bold")
	l.font_size = size
	l.pixel_size = 0.01
	l.modulate = color
	l.outline_size = outline
	l.outline_modulate = Color(0, 0, 0, 0.85)
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.fixed_size = false
	return l
