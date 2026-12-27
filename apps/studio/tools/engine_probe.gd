extends SceneTree
## Small renderer probe: verifies that Forward+ can draw and save a screenshot.
var frames := 0
var target := "res://.tools/probe_shot.png"

func _initialize() -> void:
	var w := Node3D.new()
	root.add_child(w)
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	sky.sky_material = ProceduralSkyMaterial.new()
	e.sky = sky
	e.glow_enabled = true
	e.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.environment = e
	w.add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-35, 30, 0)
	sun.shadow_enabled = true
	w.add_child(sun)
	var cam := Camera3D.new()
	cam.position = Vector3(0, 1.4, 5)
	cam.look_at_from_position(Vector3(0, 1.4, 5), Vector3.ZERO)
	w.add_child(cam)
	var floor_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(20, 20)
	floor_mesh.mesh = plane
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.08, 0.1, 0.16)
	mat.metallic = 0.7
	mat.roughness = 0.2
	floor_mesh.material_override = mat
	floor_mesh.position.y = -0.5
	w.add_child(floor_mesh)
	var mi := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.7
	torus.outer_radius = 1.2
	mi.mesh = torus
	var m2 := StandardMaterial3D.new()
	m2.albedo_color = Color(1.0, 0.55, 0.15)
	m2.metallic = 1.0
	m2.roughness = 0.15
	mi.material_override = m2
	w.add_child(mi)

func _process(_delta: float) -> bool:
	frames += 1
	if frames == 20:
		await RenderingServer.frame_post_draw
		var img := root.get_texture().get_image()
		if img:
			img.save_png(target)
			print("PROBE_SAVED ", target, " ", img.get_width(), "x", img.get_height())
		else:
			print("PROBE_NO_IMAGE")
		quit(0)
	return false
