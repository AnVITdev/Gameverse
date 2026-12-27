extends Node
## Trạng thái toàn app: danh sách game, cài đặt, kỷ lục, thiết kế đã lưu.

const SAVE_PATH := "user://gameverse_save.cfg"
const MENU_SCENE := "res://scenes/main.tscn"

const GAMES: Array[Dictionary] = [
	{
		"id": "hactrieu",
		"title": "HẮC TRIỀU",
		"badge": "2.5D",
		"genre": "Sinh tồn Roguelike",
		"desc": "Sống sót giữa đền cổ. Tự động công kích, chọn nâng cấp, hạ trùm.",
		"accent": Color(0.96, 0.36, 0.46),
		"key": "hactrieu_best",
		"lower": false,
		"scene": "res://game/hactrieu.tscn",
		"record_label": "Thời gian sống sót",
		"how": "WASD di chuyển  •  Shift / Space lướt  •  1-3 chọn nâng cấp  •  ESC tạm dừng",
		"music": "hactrieu",
	},
	{
		"id": "ember",
		"title": "HỎA VỆ BINH",
		"badge": "2.5D",
		"genre": "Hành động đấu trường",
		"desc": "Chặt chém giữa đấu trường núi lửa. Nhảy, lướt, đỡ đòn và hạ Hỏa Chúa.",
		"accent": Color(1.0, 0.6, 0.18),
		"key": "ember_best",
		"lower": false,
		"scene": "res://game/ember.tscn",
		"record_label": "Điểm cao nhất",
		"how": "A / D di chuyển  •  W / Space nhảy  •  J / Chuột trái chém  •  K / Shift lướt  •  ESC tạm dừng",
		"music": "ember",
	},
	{
		"id": "garage",
		"title": "XƯỞNG SIÊU XE",
		"badge": "3D",
		"genre": "Lắp ráp ô tô",
		"desc": "Lắp thân, cabin, cánh gió, bánh, động cơ. Sơn xe và chạy đua tính giờ.",
		"accent": Color(0.24, 0.78, 1.0),
		"key": "garage_best",
		"lower": true,
		"scene": "res://game/garage.tscn",
		"record_label": "Vòng đua nhanh nhất",
		"how": "Kéo chuột để xoay xe  •  W/S ga & phanh  •  A/D lái  •  Space phanh tay  •  ESC quay lại",
		"music": "garage",
	},
	{
		"id": "skyforge",
		"title": "BẦU TRỜI 3D",
		"badge": "3D",
		"genre": "Lắp ráp máy bay",
		"desc": "Lắp thân, cánh, đuôi, động cơ. Bay xuyên vòng ngọc trên đảo trời.",
		"accent": Color(0.52, 0.92, 0.62),
		"key": "skyforge_best",
		"lower": false,
		"scene": "res://game/skyforge.tscn",
		"record_label": "Nhiều vòng ngọc nhất",
		"how": "Kéo chuột để xoay máy bay  •  W/S chúc lên & cúi xuống  •  A/D nghiêng cánh  •  Shift / Ctrl ga  •  ESC quay lại",
		"music": "skyforge",
	},
	{
		"id": "match3",
		"title": "NGỌC PHÁCH",
		"badge": "2D",
		"genre": "Ghép ngọc",
		"desc": "Đổi hai ô kề để ghép 3 viên cùng màu. Ngọc rơi bù, 30 lượt, hết nước đi hợp lệ thì đổi bàn.",
		"accent": Color(0.98, 0.4, 0.62),
		"key": "match3_best",
		"lower": false,
		"scene": "res://game/match3.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm đổi ô  •  Mũi tên chọn, Enter đổi  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "pinball",
		"title": "BI CHẮN",
		"badge": "2D",
		"genre": "Bàn nghiêng",
		"desc": "Bắn bi bằng lò xo, gạt hai mái chèo, đập cột điểm. Có 3 bi, hết bi thì dừng.",
		"accent": Color(0.46, 0.86, 1.0),
		"key": "pinball_best",
		"lower": false,
		"scene": "res://game/pinball.tscn",
		"record_label": "Điểm cao nhất",
		"how": "A/D hoặc chạm hai bên để gạt  •  Space/chạm để bắn bi  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "zuma",
		"title": "BẮN BI MÀU",
		"badge": "2D",
		"genre": "Bắn bi chuỗi",
		"desc": "Chuỗi bi chạy theo đường. Ngắm và bắn bi cùng màu, 3 viên trở lên sẽ nổ. Bi tới đích là thua.",
		"accent": Color(0.5, 0.92, 0.65),
		"key": "zuma_best",
		"lower": false,
		"scene": "res://game/zuma.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm để ngắm  •  Space hoặc chạm để bắn  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "minigolf",
		"title": "GÔN MINI",
		"badge": "2D",
		"genre": "Thể thao",
		"desc": "Ba lỗ, vật cản và bóng lăn. Kéo để ngắm lực, ít gậy càng nhiều điểm.",
		"accent": Color(0.46, 0.92, 0.6),
		"key": "minigolf_best",
		"lower": false,
		"scene": "res://game/minigolf.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Kéo từ bi ra sau rồi thả  •  Enter/ Space đánh về lỗ  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "bowling",
		"title": "NÉM BOWLING",
		"badge": "2D",
		"genre": "Thể thao",
		"desc": "Mười khung, hai lần ném mỗi khung. Có strike và spare, đổ nhiều ghim để ăn điểm.",
		"accent": Color(0.96, 0.66, 0.36),
		"key": "bowling_best",
		"lower": false,
		"scene": "res://game/bowling.tscn",
		"record_label": "Điểm cao nhất",
		"how": "A/D hoặc chạm hai bên để ngắm  •  Space/chạm giữa để ném  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "archery",
		"title": "BẮN CUNG",
		"badge": "2D",
		"genre": "Bắn súng",
		"desc": "Mười mũi tên, gió đổi mỗi lượt. Giữ để lấy lực, thả để bắn vào hồng tâm.",
		"accent": Color(0.68, 0.9, 0.5),
		"key": "archery_best",
		"lower": false,
		"scene": "res://game/archery.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Giữ chuột/chạm hoặc Space lấy lực, thả để bắn  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "fishing",
		"title": "CÂU CÁ",
		"badge": "2D",
		"genre": "Câu cá",
		"desc": "Thả lưỡi, nhấn đúng lúc cá cắn, rồi nhấn đúng vạch để kéo cá lên trước khi dây đứt.",
		"accent": Color(0.42, 0.84, 1.0),
		"key": "fishing_best",
		"lower": false,
		"scene": "res://game/fishing.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Space hoặc chạm để thả lưỡi, cắn câu và kéo cá  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "farming",
		"title": "NÔNG TRẠI VUI",
		"badge": "2D",
		"genre": "Nuôi trồng",
		"desc": "Làm đất, gieo hạt, tưới nước, chờ cây chín rồi thu hoạch bán lấy vàng. Đạt mục tiêu là thắng.",
		"accent": Color(0.62, 0.9, 0.5),
		"key": "farming_best",
		"lower": false,
		"scene": "res://game/farming.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Mũi tên chọn ô  •  Space/chạm để làm đất, gieo, tưới, thu hoạch  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "cooking",
		"title": "QUÁN ĂN VUI",
		"badge": "2D",
		"genre": "Nấu ăn",
		"desc": "Đơn hàng hiện ra theo thứ tự nguyên liệu. Chọn đúng để phục vụ trước khi khách bỏ đi.",
		"accent": Color(0.98, 0.6, 0.45),
		"key": "cooking_best",
		"lower": false,
		"scene": "res://game/cooking.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Phím 1-4 hoặc chạm nút nguyên liệu  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "checkers",
		"title": "CỜ ĐAM",
		"badge": "2D",
		"genre": "Cờ & Bàn",
		"desc": "Bàn 8x8, đi chéo, bắt quân, lên vua. Máy ưu tiên ăn quân, hết quân là thua.",
		"accent": Color(0.96, 0.62, 0.34),
		"key": "checkers_best",
		"lower": false,
		"scene": "res://game/checkers.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm chọn quân và ô  •  Mũi tên chọn, Enter đi  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "solitaire",
		"title": "XẾP BÀI",
		"badge": "2D",
		"genre": "Cờ & Bàn",
		"desc": "Klondike: xếp bài theo chất giảm dần, lật bài, đưa đủ bốn bộ A tới K lên ô trên.",
		"accent": Color(0.5, 0.9, 0.72),
		"key": "solitaire_best",
		"lower": false,
		"scene": "res://game/solitaire.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm chọn bài rồi chọn đích  •  Chạm cọc bài để lật  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "towerstack",
		"title": "XẾP THÁP",
		"badge": "2D",
		"genre": "Xếp khối",
		"desc": "Khối lắc qua lại, thả lệch sẽ bị cắt. Tháp càng cao điểm càng nhiều, lệch hết là thua.",
		"accent": Color(0.66, 0.72, 1.0),
		"key": "towerstack_best",
		"lower": false,
		"scene": "res://game/towerstack.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Space hoặc chạm để thả khối  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "hillclimb",
		"title": "LEO ĐỒI",
		"badge": "2D",
		"genre": "Đua xe",
		"desc": "Xe chạy địa hình lồi lõm, thu xăng và xu, giữ xe không lật tới đích.",
		"accent": Color(0.96, 0.7, 0.36),
		"key": "hillclimb_best",
		"lower": false,
		"scene": "res://game/hillclimb.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Giữ phím phải/nửa phải để ga  •  Phím trái để phanh  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "crossyroad",
		"title": "QUA ĐƯỜNG",
		"badge": "2D",
		"genre": "Nhảy ô",
		"desc": "Nhảy từng ô, tránh xe, đi trên khúc gỗ qua sông. Càng lên cao càng nhiều điểm.",
		"accent": Color(0.5, 0.88, 0.55),
		"key": "crossyroad_best",
		"lower": false,
		"scene": "res://game/crossyroad.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Mũi tên/WASD hoặc chạm bốn hướng  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "stealth",
		"title": "BÓNG ĐÊM",
		"badge": "2D",
		"genre": "Lén lút",
		"desc": "Lính tuần tra có tầm nhìn. Đi vòng qua vùng sáng để tới cửa ra, bị thấy là thua.",
		"accent": Color(0.62, 0.72, 1.0),
		"key": "stealth_best",
		"lower": false,
		"scene": "res://game/stealth.tscn",
		"record_label": "Điểm cao nhất",
		"how": "WASD/mũi tên hoặc chạm để đi  •  Tránh tầm nhìn của lính  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "pipes",
		"title": "NỐI ỐNG",
		"badge": "2D",
		"genre": "Giải đố",
		"desc": "Xoay ống để nước chảy từ nguồn trái tới đích phải trước khi hết giờ. Qua màn sẽ khó hơn.",
		"accent": Color(0.36, 0.88, 1.0),
		"key": "pipes_best",
		"lower": false,
		"scene": "res://game/pipes.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Bấm/chạm ô để xoay ống  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "lightsout",
		"title": "TẮT ĐÈN",
		"badge": "2D",
		"genre": "Giải đố",
		"desc": "Lưới đèn 5x5: bấm một ô sẽ đổi ô đó và bốn ô kề. Tắt hết đèn để qua màn, ít lượt hơn thì thưởng nhiều hơn.",
		"accent": Color(1.0, 0.78, 0.34),
		"key": "lightsout_best",
		"lower": false,
		"scene": "res://game/lightsout.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm bấm ô  •  Mũi tên chọn, Enter bấm  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "darts",
		"title": "NÉM TIÊU",
		"badge": "2D",
		"genre": "Thể thao",
		"desc": "Ngắm, giữ lấy lực rồi thả. Có vòng đôi, vòng ba và hồng tâm. 15 phi tiêu, tính tổng điểm.",
		"accent": Color(0.96, 0.5, 0.55),
		"key": "darts_best",
		"lower": false,
		"scene": "res://game/darts.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Di chuột/kéo để ngắm  •  Giữ để lấy lực, thả để ném  •  Space cũng ném  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "typing",
		"title": "GÕ NHANH",
		"badge": "2D",
		"genre": "Luyện gõ",
		"desc": "Từ tiếng Việt không dấu rơi xuống. Gõ đúng từng ký tự, từ chạm đáy mất một mạng.",
		"accent": Color(0.64, 0.9, 0.72),
		"key": "typing_best",
		"lower": false,
		"scene": "res://game/typing.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Gõ bằng bàn phím  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "billiards",
		"title": "BI-A",
		"badge": "2D",
		"genre": "Thể thao",
		"desc": "Đánh bi trắng vào bi màu, nảy bàn và đưa bi vào lỗ. Đánh bi trắng vào lỗ sẽ trả về chỗ cũ.",
		"accent": Color(0.46, 0.86, 0.64),
		"key": "billiards_best",
		"lower": false,
		"scene": "res://game/billiards.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Kéo từ bi trắng ra sau rồi thả  •  Enter/Space để lấy đà  •  ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "snake",
		"title": "RẮN SĂN MỒI",
		"badge": "2D",
		"genre": "Arcade",
		"desc": "Điều khiển rắn ăn mồi, dài thêm, đụng tường hoặc thân thì thua.",
		"accent": Color(0.5, 0.95, 0.6),
		"key": "snake_best",
		"lower": false,
		"scene": "res://game/snake.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Mũi tên/WASD để rẽ · ESC tạm dừng",
		"music": "snake",
	},
	{
		"id": "flappy",
		"title": "CHIM BAY",
		"badge": "2D",
		"genre": "Arcade",
		"desc": "Chạm để vỗ cánh, tránh ống, bay xa tính điểm.",
		"accent": Color(1.0, 0.85, 0.35),
		"key": "flappy_best",
		"lower": false,
		"scene": "res://game/flappy.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chạm/Space để vỗ cánh · ESC tạm dừng",
		"music": "flappy",
	},
	{
		"id": "pong",
		"title": "PONG",
		"badge": "2D",
		"genre": "Thể thao",
		"desc": "Điều khiển vợt, đánh bóng qua lại. Đến 7 điểm là thắng.",
		"accent": Color(0.6, 0.9, 1.0),
		"key": "pong_best",
		"lower": false,
		"scene": "res://game/pong.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm hoặc W/S · ESC tạm dừng",
		"music": "pong",
	},
	{
		"id": "breakout",
		"title": "PHÁ GẠCH",
		"badge": "2D",
		"genre": "Arcade",
		"desc": "Đánh bóng phá hết gạch. Bóng qua vợt thì thua.",
		"accent": Color(0.95, 0.55, 0.35),
		"key": "breakout_best",
		"lower": false,
		"scene": "res://game/breakout.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm hoặc A/D · ESC tạm dừng",
		"music": "breakout",
	},
	{
		"id": "memory",
		"title": "GHI NHỚ",
		"badge": "2D",
		"genre": "Giải đố",
		"desc": "Lật từng cặp thẻ giống nhau, nhớ vị trí.",
		"accent": Color(0.7, 0.6, 1.0),
		"key": "memory_best",
		"lower": false,
		"scene": "res://game/memory.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chạm thẻ để lật · ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "whack",
		"title": "ĐẬP CHUỘT",
		"badge": "2D",
		"genre": "Arcade",
		"desc": "Chuột xuất hiện ngẫu nhiên, chạm để đập, 30 giây.",
		"accent": Color(0.95, 0.6, 0.3),
		"key": "whack_best",
		"lower": false,
		"scene": "res://game/whack.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chạm chuột khi xuất hiện · ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "runner",
		"title": "CHẠY VÔ TẬN",
		"badge": "2D",
		"genre": "Chạy",
		"desc": "Nhảy qua chướng ngại, thu xu, chạy xa nhất.",
		"accent": Color(0.4, 0.85, 1.0),
		"key": "runner_best",
		"lower": false,
		"scene": "res://game/runner.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Space/Chạm để nhảy · ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "twenty48",
		"title": "2048",
		"badge": "2D",
		"genre": "Giải đố",
		"desc": "Ghép các ô cùng số để đạt 2048.",
		"accent": Color(0.9, 0.75, 0.4),
		"key": "twenty48_best",
		"lower": false,
		"scene": "res://game/twenty48.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Mũi tên để trượt · ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "maze",
		"title": "MÊ CUNG",
		"badge": "2D",
		"genre": "Giải đố",
		"desc": "Tìm đường từ góc trên trái tới góc dưới phải.",
		"accent": Color(0.6, 0.8, 1.0),
		"key": "maze_best",
		"lower": false,
		"scene": "res://game/maze.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Mũi tên/WASD · ESC tạm dừng",
		"music": "hub",
	},
	{
		"id": "catch",
		"title": "HỨNG ĐỒ",
		"badge": "2D",
		"genre": "Arcade",
		"desc": "Di chuyển giỏ để hứng đồ rơi, tránh bom.",
		"accent": Color(0.95, 0.7, 0.4),
		"key": "catch_best",
		"lower": false,
		"scene": "res://game/catch.tscn",
		"record_label": "Điểm cao nhất",
		"how": "Chuột/chạm hoặc A/D · ESC tạm dừng",
		"music": "hub",
	},

]

var settings := {
	"master": 0.9,
	"music": 0.6,
	"sfx": 0.85,
	"fullscreen": false,
}
var records := {}
var designs := {}
var shot_path := ""
var demo_mode := false
var launched_directly := false
var start_game := ""


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shot="):
			shot_path = a.substr(7)
		elif a.begins_with("--game="):
			start_game = a.substr(7)
		elif a == "--fullscreen":
			settings["fullscreen"] = true
	demo_mode = shot_path != ""
	load_save()
	apply_audio()
	if not demo_mode and bool(settings.get("fullscreen", false)):
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
	if start_game != "":
		launched_directly = true
		var g := game_by_id(start_game)
		start_game = ""
		if not g.is_empty():
			call_deferred("change_scene", str(g["scene"]))


func game_by_id(id: String) -> Dictionary:
	for g in GAMES:
		if g["id"] == id:
			return g
	return {}


func game_accent(id: String) -> Color:
	var g := game_by_id(id)
	return g["accent"] if not g.is_empty() else Color(0.44, 0.56, 1.0)


func apply_audio() -> void:
	if has_node("/root/Audio"):
		get_node("/root/Audio").apply_volumes(float(settings["master"]), float(settings["music"]), float(settings["sfx"]))


func set_fullscreen(on: bool) -> void:
	settings["fullscreen"] = on
	if not demo_mode:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if on else DisplayServer.WINDOW_MODE_WINDOWED)
	save_all()


func load_save() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	for k in ["master", "music", "sfx", "fullscreen"]:
		if cfg.has_section_key("settings", k):
			settings[k] = cfg.get_value("settings", k)
	if cfg.has_section("records"):
		for k in cfg.get_section_keys("records"):
			records[k] = float(cfg.get_value("records", k))
	if cfg.has_section("designs"):
		for k in cfg.get_section_keys("designs"):
			var parsed = JSON.parse_string(str(cfg.get_value("designs", k)))
			if parsed is Dictionary:
				designs[k] = parsed


func save_all() -> void:
	var cfg := ConfigFile.new()
	for k in settings.keys():
		cfg.set_value("settings", k, settings[k])
	for k in records.keys():
		cfg.set_value("records", k, records[k])
	for k in designs.keys():
		cfg.set_value("designs", k, JSON.stringify(designs[k]))
	cfg.save(SAVE_PATH)


func get_record(id: String) -> float:
	var g := game_by_id(id)
	if g.is_empty():
		return 0.0
	return float(records.get(str(g["key"]), 0.0))


func set_record(id: String, value: float, lower_is_better := false) -> bool:
	var g := game_by_id(id)
	if g.is_empty():
		return false
	var key: String = g["key"]
	var cur: float = float(records.get(key, 0.0))
	var better := false
	if cur <= 0.0:
		better = true
	elif lower_is_better:
		better = value < cur
	else:
		better = value > cur
	if better:
		records[key] = value
		save_all()
	return better


func save_design(id: String, data: Dictionary) -> void:
	designs[id] = data.duplicate(true)
	save_all()


func load_design(id: String) -> Dictionary:
	if designs.has(id) and designs[id] is Dictionary:
		return designs[id].duplicate(true)
	return {}


func record_text(id: String, value: float) -> String:
	var g := game_by_id(id)
	if g.is_empty():
		return ""
	if value <= 0.0:
		return "Chưa có kỷ lục"
	return "%s: %s" % [str(g["record_label"]), format_record(id, value)]


func format_record(id: String, value: float) -> String:
	if value <= 0.0:
		return "--"
	if id == "hactrieu":
		return UiKit.format_time(value)
	if id == "garage":
		return UiKit.format_lap(value)
	if id == "skyforge":
		return str(int(value)) + " vòng"
	return UiKit.format_number(int(value)) + " điểm"


func change_scene(path: String) -> void:
	if path == "":
		return
	var layer := CanvasLayer.new()
	layer.layer = 128
	var rect := ColorRect.new()
	rect.color = Color(0.02, 0.025, 0.05, 1.0)
	rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	rect.modulate.a = 0.0
	layer.add_child(rect)
	get_tree().root.add_child(layer)
	if demo_mode:
		get_tree().change_scene_to_file(path)
		layer.queue_free()
		return
	var tw := create_tween()
	tw.tween_property(rect, "modulate:a", 1.0, 0.18)
	await tw.finished
	get_tree().change_scene_to_file(path)
	await get_tree().process_frame
	var tw2 := create_tween()
	tw2.tween_property(rect, "modulate:a", 0.0, 0.25)
	await tw2.finished
	layer.queue_free()


func goto_menu() -> void:
	change_scene(MENU_SCENE)


func capture(path: String, frames := 30) -> void:
	for i in frames:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	if img == null:
		print("SHOT_FAILED no image")
		get_tree().quit(1)
		return
	var p := path
	if p.begins_with("res://"):
		p = ProjectSettings.globalize_path(p)
	var err := img.save_png(p)
	print("SHOT_SAVED ", p, " ", img.get_width(), "x", img.get_height(), " err=", err)
	# Dọn dẹp trước khi thoát để giảm cảnh báo rò rỉ đối tượng của engine
	img = null
	if has_node("/root/Audio"):
		get_node("/root/Audio").stop_all()
	await get_tree().create_timer(0.15).timeout
	get_tree().quit(0 if err == OK else 1)
