shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_toon, specular_toon;

uniform vec4 base_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec4 shadow_color : source_color = vec4(0.55, 0.50, 0.68, 1.0);
uniform vec4 rim_color : source_color = vec4(1.0, 0.96, 0.90, 1.0);
uniform float shadow_threshold : hint_range(0.0, 1.0) = 0.42;
uniform float shadow_softness : hint_range(0.001, 0.2) = 0.04;
uniform float rim_power : hint_range(1.0, 8.0) = 3.2;
uniform float rim_strength : hint_range(0.0, 1.0) = 0.45;
uniform float specular_size : hint_range(0.0, 1.0) = 0.12;
uniform float specular_strength : hint_range(0.0, 1.0) = 0.35;

void fragment() {
	ALBEDO = base_color.rgb;
	ALPHA = base_color.a;
	ROUGHNESS = 0.85;
	METALLIC = 0.0;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float band = smoothstep(shadow_threshold - shadow_softness, shadow_threshold + shadow_softness, ndl * ATTENUATION);
	vec3 lit = mix(shadow_color.rgb, vec3(1.0), band);

	vec3 half_vec = normalize(LIGHT + VIEW);
	float ndh = max(dot(NORMAL, half_vec), 0.0);
	float spec = smoothstep(1.0 - specular_size, 1.0 - specular_size + 0.02, ndh) * specular_strength * band;

	float ndv = max(dot(NORMAL, VIEW), 0.0);
	float rim = pow(1.0 - ndv, rim_power) * rim_strength * max(ndl, 0.0);

	DIFFUSE_LIGHT += ALBEDO * lit * LIGHT_COLOR / PI;
	SPECULAR_LIGHT += (vec3(spec) + rim_color.rgb * rim) * LIGHT_COLOR;
}
