class_name MainCast
extends RefCounted
## Bộ 14 nhân vật chính vẽ bằng ảnh PNG (dùng chung với bản web).
## Mỗi nhân vật là một dải 5 khung 384×512: idle, run, attack, jump, hurt.
## Ảnh nằm trong res://assets/characters/main/, xem manifest.json cùng thư mục.
##
## Cách dùng trong một game:
##   var frames := MainCast.pose_frames("main-01", "run")
##   sprite.texture = frames[0]        # Sprite2D
##   # hoặc đổi khung theo thời gian: sprite.texture = frames[int(t * 8.0) % frames.size()]

const DIR := "res://assets/characters/main/"
const FRAME_W := 384
const FRAME_H := 512
const POSES: Array[String] = ["idle", "run", "attack", "jump", "hurt"]

## 14 nhân vật: id, tên, danh hiệu, hệ, vũ khí.
const CAST: Array[Dictionary] = [
	{"id": "main-01", "name": "Hỏa Nhẫn", "title": "Hỏa Diệm Nhẫn Giả", "element": "Hỏa", "weapon": "Kunai"},
	{"id": "main-02", "name": "Băng Kiếm Sĩ", "title": "Băng Sương Kiếm Sĩ", "element": "Băng", "weapon": "Katana băng"},
	{"id": "main-03", "name": "Lôi Thương Sĩ", "title": "Lôi Đình Thương Sĩ", "element": "Lôi", "weapon": "Thương vàng"},
	{"id": "main-04", "name": "Thổ Quyền Sư", "title": "Thổ Nham Quyền Sư", "element": "Thổ", "weapon": "Quyền thạch"},
	{"id": "main-05", "name": "Phong Ảnh Thích Khách", "title": "Phong Ảnh Thích Khách", "element": "Phong", "weapon": "Song đao"},
	{"id": "main-06", "name": "Hư Không Pháp Sư", "title": "Hư Không Ma Nữ", "element": "Hư không", "weapon": "Trượng cầu tím"},
	{"id": "main-07", "name": "Quang Minh Cung Thủ", "title": "Quang Minh Cung Thủ", "element": "Quang", "weapon": "Cung vàng"},
	{"id": "main-08", "name": "Hắc Ám Tử Thần", "title": "Hắc Ám Tử Thần", "element": "Hắc ám", "weapon": "Lưỡi hái"},
	{"id": "main-09", "name": "Thánh Y Sư", "title": "Thánh Y Sư", "element": "Mộc", "weapon": "Trượng lá"},
	{"id": "main-10", "name": "Long Quyền Võ Sĩ", "title": "Long Quyền Võ Sĩ", "element": "Hỏa / Long", "weapon": "Long trảo quyền"},
	{"id": "main-11", "name": "Thiết Giáp Vệ", "title": "Hộ Vệ Khiên Thép", "element": "Thép", "weapon": "Khiên tháp và kiếm ngắn"},
	{"id": "main-12", "name": "Thủy Vũ Nữ", "title": "Vũ Nữ Sóng Xanh", "element": "Thủy", "weapon": "Song kiếm ngắn"},
	{"id": "main-13", "name": "Mục Đồng Phong", "title": "Trinh Sát Gió", "element": "Phong", "weapon": "Ná cao su"},
	{"id": "main-14", "name": "Hỏa Đăng Sứ", "title": "Người Giữ Lửa Đêm", "element": "Hỏa", "weapon": "Trượng đèn lồng lửa"},
]


## Ảnh cả dải của một nhân vật (null nếu thiếu tệp).
static func strip(id: String) -> Texture2D:
	if id.is_empty() or id.contains("/") or id.contains(".."):
		return null
	var path := DIR + id + ".png"
	if not ResourceLoader.exists(path):
		return null
	return load(path) as Texture2D


## Danh sách AtlasTexture theo khung của một dáng; rỗng nếu thiếu ảnh.
static func pose_frames(id: String, pose: String) -> Array[AtlasTexture]:
	var out: Array[AtlasTexture] = []
	var tex := strip(id)
	var index := POSES.find(pose)
	if tex == null or index < 0:
		return out
	var atlas := AtlasTexture.new()
	atlas.atlas = tex
	atlas.region = Rect2(index * FRAME_W, 0, FRAME_W, FRAME_H)
	out.append(atlas)
	return out


## Một AtlasTexture của dáng; null nếu thiếu ảnh.
static func pose_texture(id: String, pose: String) -> AtlasTexture:
	var frames := pose_frames(id, pose)
	return frames[0] if frames.size() > 0 else null
