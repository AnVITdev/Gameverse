class_name MeshKit
extends RefCounted
## Công cụ dựng lưới thủ tục: dựng khối theo mặt cắt (loft), xoay tròn (revolve), dải đường đua.
## Lưới sinh ra có pháp tuyến mượt riêng; dùng vật liệu tắt mặt sau (cull disabled) để an toàn.


static func _tri(st: SurfaceTool, pts: Array, nrm: Array, uvs: Array, a: int, b: int, c: int) -> void:
	for idx in [a, b, c]:
		st.set_normal(nrm[idx])
		st.set_uv(uvs[idx])
		st.add_vertex(pts[idx])


static func loft(rings: Array, cap_start := true, cap_end := true, uv_scale := Vector2(1, 1)) -> ArrayMesh:
	## rings: mảng các PackedVector3Array (mỗi vòng cùng số điểm, xếp dọc theo trục).
	var n: int = (rings[0] as PackedVector3Array).size()
	var nr := rings.size()
	var pts: Array = []
	var nrm: Array = []
	var uvs: Array = []
	for r in nr:
		var ring: PackedVector3Array = rings[r]
		var ring_next: PackedVector3Array = rings[mini(r + 1, nr - 1)]
		var ring_prev: PackedVector3Array = rings[maxi(r - 1, 0)]
		var c := Vector3.ZERO
		for p in ring:
			c += p
		c /= float(n)
		for i in n:
			var p := ring[i]
			var tang := ring[(i + 1) % n] - ring[(i - 1 + n) % n]
			var along := ring_next[i] - ring_prev[i]
			var v := tang.cross(along)
			var radial := p - c
			if v.length() < 1e-7:
				v = radial
			if radial.length() < 1e-7:
				radial = Vector3(0, 0, 1)
			v = v.normalized()
			if v.dot(radial) < 0.0:
				v = -v
			pts.append(p)
			nrm.append(v)
			uvs.append(Vector2(float(i) / float(n) * uv_scale.x, float(r) / float(maxi(nr - 1, 1)) * uv_scale.y))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for r in nr - 1:
		for i in n:
			var i2 := (i + 1) % n
			var a := r * n + i
			var b := r * n + i2
			var cc := (r + 1) * n + i2
			var d := (r + 1) * n + i
			_tri(st, pts, nrm, uvs, a, b, cc)
			_tri(st, pts, nrm, uvs, a, cc, d)
	# Nắp hai đầu
	if cap_start:
		_cap(st, rings[0], (rings[1] as PackedVector3Array), -1.0, uvs, 0.0)
	if cap_end:
		_cap(st, rings[nr - 1], (rings[nr - 2] as PackedVector3Array), 1.0, uvs, 1.0)
	return st.commit()


static func _cap(st: SurfaceTool, ring: PackedVector3Array, neighbor: PackedVector3Array, dir: float, _uvs: Array, v: float) -> void:
	var n := ring.size()
	var c := Vector3.ZERO
	var cn := Vector3.ZERO
	for i in n:
		c += ring[i]
		cn += neighbor[i]
	c /= float(n)
	cn /= float(n)
	var axis := c - cn
	if axis.length() < 1e-6:
		axis = Vector3(0, 0, dir)
	axis = axis.normalized()
	for i in n:
		var p0 := ring[i]
		var p1 := ring[(i + 1) % n]
		var tri_pts := [c, p0, p1]
		var tri_n := [axis, axis, axis]
		var tri_uv := [Vector2(0.5, v), Vector2(0.5 + (p0.x - c.x) * 0.25, v + (p0.y - c.y) * 0.25), Vector2(0.5 + (p1.x - c.x) * 0.25, v + (p1.y - c.y) * 0.25)]
		_tri(st, tri_pts, tri_n, tri_uv, 0, 1, 2)


static func revolve(profile: PackedVector2Array, steps := 24, cap_start := true, cap_end := true) -> ArrayMesh:
	## profile: các điểm (bán kính, toạ độ z) từ sau ra trước.
	var rings: Array = []
	for pt in profile:
		var rad: float = maxf(pt.x, 0.002)
		var ring := PackedVector3Array()
		for s in steps:
			var a := TAU * float(s) / float(steps)
			ring.append(Vector3(cos(a) * rad, sin(a) * rad, pt.y))
		rings.append(ring)
	return loft(rings, cap_start, cap_end)


static func ring_rounded_rect(w: float, h: float, r: float, segs := 4, cy := 0.0, cx := 0.0) -> PackedVector3Array:
	var ring := PackedVector3Array()
	var rad := minf(r, minf(w, h) * 0.5 - 0.001)
	var hw := w * 0.5 - rad
	var hh := h * 0.5 - rad
	var corners := [Vector2(hw, hh), Vector2(-hw, hh), Vector2(-hw, -hh), Vector2(hw, -hh)]
	for k in 4:
		var c: Vector2 = corners[k]
		var a0 := float(k) * PI * 0.5
		for s in segs + 1:
			var a := a0 + (float(s) / float(segs)) * PI * 0.5
			ring.append(Vector3(cx + c.x + cos(a) * rad, cy + c.y + sin(a) * rad, 0.0))
	return ring


static func ring_ellipse(rx: float, ry: float, segs := 20, cy := 0.0, cx := 0.0) -> PackedVector3Array:
	var ring := PackedVector3Array()
	for s in segs:
		var a := TAU * float(s) / float(segs)
		ring.append(Vector3(cx + cos(a) * rx, cy + sin(a) * ry, 0.0))
	return ring


static func shifted(ring: PackedVector3Array, offset: Vector3) -> PackedVector3Array:
	var out := PackedVector3Array()
	for p in ring:
		out.append(p + offset)
	return out


static func scaled_ring(ring: PackedVector3Array, sx: float, sy: float, cy := 0.0) -> PackedVector3Array:
	var out := PackedVector3Array()
	for p in ring:
		out.append(Vector3(p.x * sx, p.y * sy + cy, 0.0))
	return out


static func ribbon(points: PackedVector3Array, width: float, y := 0.0, closed := true) -> ArrayMesh:
	## Dải phẳng nằm ngang theo đường tâm (dùng cho mặt đường đua).
	var n := points.size()
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var left: Array = []
	var right: Array = []
	var uv_u: Array = []
	var acc := 0.0
	for i in n:
		var prev := points[(i - 1 + n) % n] if closed else points[maxi(i - 1, 0)]
		var next := points[(i + 1) % n] if closed else points[mini(i + 1, n - 1)]
		var tang := next - prev
		tang.y = 0.0
		if tang.length() < 1e-5:
			tang = Vector3(0, 0, 1)
		tang = tang.normalized()
		var side := Vector3(-tang.z, 0, tang.x)
		var p := Vector3(points[i].x, y, points[i].z)
		left.append(p - side * width * 0.5)
		right.append(p + side * width * 0.5)
		if i > 0:
			acc += Vector2(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z).length()
		uv_u.append(acc / 4.0)
	var seg := n if closed else n - 1
	for i in seg:
		var i2 := (i + 1) % n
		var quad := [left[i], right[i], right[i2], left[i2]]
		var quv := [Vector2(uv_u[i], 0.0), Vector2(uv_u[i], 1.0), Vector2(uv_u[i2], 1.0), Vector2(uv_u[i2], 0.0)]
		for tri in [[0, 2, 1], [0, 3, 2]]:
			for idx in tri:
				st.set_normal(Vector3.UP)
				st.set_uv(quv[idx])
				st.add_vertex(quad[idx])
	return st.commit()
