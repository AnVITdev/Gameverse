extends ArcadeGame
## CỜ ĐAM: bàn 8x8, đi chéo, bắt quân, lên vua, máy ưu tiên ăn quân.

const N := 8

var board: Array = []
var turn := "player"
var sel := Vector2i(-1, -1)
var chain := Vector2i(-1, -1)
var ai_timer := 0.0
var pulse := 0.0


func _init() -> void:
	game_id = "checkers"
	game_title = "CỜ ĐAM"
	accent = Color(0.96, 0.62, 0.34)
	hint = "Bấm quân rồi bấm ô để đi · Ăn quân bằng cách nhảy qua · Lên vua khi tới hàng cuối"


func _game_reset() -> void:
	board.clear()
	for _i in N * N:
		board.append(0)
	for y in N:
		for x in N:
			if (x + y) % 2 == 1:
				if y < 3:
					board[y * N + x] = 2
				elif y > 4:
					board[y * N + x] = 1
	turn = "player"
	sel = Vector2i(-1, -1)
	chain = Vector2i(-1, -1)
	ai_timer = 0.0
	pulse = 0.0
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _is_player(v: int) -> bool:
	return v == 1 or v == 3


func _is_ai(v: int) -> bool:
	return v == 2 or v == 4


func _is_king(v: int) -> bool:
	return v == 3 or v == 4


func _dirs_for(v: int) -> Array:
	if _is_king(v):
		return [Vector2i(1, 1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(-1, -1)]
	if _is_player(v):
		return [Vector2i(1, -1), Vector2i(-1, -1)]
	return [Vector2i(1, 1), Vector2i(-1, 1)]


func _inside(p: Vector2i) -> bool:
	return p.x >= 0 and p.y >= 0 and p.x < N and p.y < N


func _moves_for(cell: Vector2i) -> Array:
	var v := int(board[cell.y * N + cell.x])
	var out: Array = []
	if v == 0:
		return out
	for d in _dirs_for(v):
		var one: Vector2i = cell + d
		if _inside(one) and int(board[one.y * N + one.x]) == 0:
			out.append({"to": one, "jump": false})
		var two: Vector2i = cell + d * 2
		var mid: Vector2i = cell + d
		if _inside(two) and _inside(mid):
			var mv := int(board[mid.y * N + mid.x])
			if (_is_player(v) and _is_ai(mv)) or (_is_ai(v) and _is_player(mv)):
				if int(board[two.y * N + two.x]) == 0:
					out.append({"to": two, "jump": true})
	return out


func _all_moves(for_ai: bool) -> Array:
	var out: Array = []
	for y in N:
		for x in N:
			var v := int(board[y * N + x])
			if (for_ai and _is_ai(v)) or (not for_ai and _is_player(v)):
				for m in _moves_for(Vector2i(x, y)):
					out.append({"from": Vector2i(x, y), "to": m["to"], "jump": m["jump"]})
	return out


func _apply(from: Vector2i, to: Vector2i, jump: bool) -> void:
	var v := int(board[from.y * N + from.x])
	board[from.y * N + from.x] = 0
	board[to.y * N + to.x] = v
	if jump:
		var mid := (from + to) / 2
		board[mid.y * N + mid.x] = 0
		add_score(15)
		Audio.sfx("hit", -6.0)
	else:
		Audio.sfx("place", -8.0)
	if _is_player(v) and to.y == 0:
		board[to.y * N + to.x] = 3
		Audio.sfx("levelup")
	if _is_ai(v) and to.y == N - 1:
		board[to.y * N + to.x] = 4


func _side_alive(for_ai: bool) -> bool:
	for v in board:
		if (for_ai and _is_ai(int(v))) or (not for_ai and _is_player(int(v))):
			return true
	return false


func _check_end() -> bool:
	if turn != "player" or state != "play":
		return false
	if not _side_alive(false):
		finish("Bạn đã bị ăn hết quân")
		return true
	if _all_moves(false).is_empty():
		finish("Bạn không còn nước đi")
		return true
	if not _side_alive(true) or _all_moves(true).is_empty():
		add_score(200)
		finish("Bạn đã thắng máy")
		return true
	return false


func _finish_turn() -> void:
	sel = Vector2i(-1, -1)
	chain = Vector2i(-1, -1)
	turn = "ai"
	ai_timer = 0.55
	if _check_end():
		return


func _player_pick(cell: Vector2i) -> void:
	var v := int(board[cell.y * N + cell.x])
	if chain.x >= 0:
		if cell == chain:
			return
		for m in _moves_for(chain):
			if m["to"] == cell:
				_apply(chain, cell, m["jump"])
				if m["jump"]:
					chain = cell
					var more := _moves_for(cell)
					var can_jump := false
					for mm in more:
						if mm["jump"]:
							can_jump = true
					if can_jump:
						return
				_finish_turn()
				return
		return
	if sel.x < 0:
		if _is_player(v):
			sel = cell
			Audio.sfx("click", -10.0)
		return
	if _is_player(v) and cell != sel:
		sel = cell
		return
	if v == 0:
		for m in _moves_for(sel):
			if m["to"] == cell:
				_apply(sel, cell, m["jump"])
				if m["jump"]:
					var more2 := _moves_for(cell)
					for mm2 in more2:
						if mm2["jump"]:
							chain = cell
							return
				_finish_turn()
				return


func _ai_step() -> void:
	if state != "play" or turn != "ai":
		return
	var moves := _all_moves(true)
	if moves.is_empty():
		add_score(200)
		finish("Bạn đã thắng máy")
		return
	var jumps: Array = []
	for m in moves:
		if m["jump"]:
			jumps.append(m)
	var pick = jumps[_rng.randi_range(0, jumps.size() - 1)] if not jumps.is_empty() else moves[_rng.randi_range(0, moves.size() - 1)]
	_apply(pick["from"], pick["to"], pick["jump"])
	turn = "player"
	if _check_end():
		return


func _game_tick(delta: float) -> void:
	pulse += delta
	if turn == "ai":
		ai_timer -= delta
		if ai_timer <= 0.0:
			_ai_step()
	hint = "Lượt bạn · Chọn quân rồi chọn ô" if turn == "player" else "Máy đang đi…"


func _board() -> Rect2:
	var side := minf(size.x - 300.0, size.y - 220.0)
	side = floorf(maxf(side, 240.0) / N) * N
	return Rect2((size.x - side) * 0.5, 116.0 + maxf((size.y - 240.0 - side) * 0.5, 0.0), side, side)


func _cell_at(p: Vector2) -> Vector2i:
	var b := _board()
	var cell := b.size.x / N
	var x := int((p.x - b.position.x) / cell)
	var y := int((p.y - b.position.y) / cell)
	if x < 0 or y < 0 or x >= N or y >= N:
		return Vector2i(-1, -1)
	return Vector2i(x, y)


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed or turn != "player" or state != "play":
		return
	var c := _cell_at(pos)
	if c.x >= 0:
		_player_pick(c)


func _game_key(key: int, pressed: bool) -> void:
	if not pressed or turn != "player":
		return
	if sel.x < 0:
		return
	if key == KEY_LEFT:
		sel.x = maxi(0, sel.x - 1)
	elif key == KEY_RIGHT:
		sel.x = mini(N - 1, sel.x + 1)
	elif key == KEY_UP:
		sel.y = maxi(0, sel.y - 1)
	elif key == KEY_DOWN:
		sel.y = mini(N - 1, sel.y + 1)
	elif key == KEY_ENTER or key == KEY_SPACE:
		for m in _moves_for(sel):
			_player_pick(m["to"])
			break


func _game_draw() -> void:
	var b := _board()
	var cell := b.size.x / N
	for y in N:
		for x in N:
			var p := Rect2(b.position.x + x * cell, b.position.y + y * cell, cell, cell)
			var light := (x + y) % 2 == 0
			draw_rect(p, Color(0.62, 0.55, 0.44, 0.35) if light else Color(0.2, 0.18, 0.24, 0.75))
			var v := int(board[y * N + x])
			if v == 0:
				continue
			var center := p.get_center()
			var is_p := _is_player(v)
			var col := Color(0.98, 0.45, 0.4) if is_p else Color(0.55, 0.7, 1.0)
			draw_circle(center + Vector2(0, 3), cell * 0.32, Color(0, 0, 0, 0.4))
			glow_circle(center, cell * 0.33, col)
			if _is_king(v):
				draw_arc(center, cell * 0.2, 0, TAU, 24, Color(1.0, 0.86, 0.4), 3.0)
			if Vector2i(x, y) == sel or Vector2i(x, y) == chain:
				draw_arc(center, cell * 0.43, 0, TAU, 30, Color(1, 1, 1, 0.55 + 0.35 * sin(pulse * 6.0)), 3.0)
			if Vector2i(x, y) == sel:
				for m in _moves_for(sel):
					var t: Vector2i = m["to"]
					var tp := b.position + Vector2(t) * cell + Vector2(cell, cell) * 0.5
					draw_circle(tp, cell * 0.12, Color(1, 1, 1, 0.28))
	text_at(Vector2(b.position.x - 250.0, b.position.y + 20.0), "BẠN", 16, Color(0.98, 0.55, 0.5))
	text_at(Vector2(b.position.x - 250.0, b.position.y + 46.0), str(_count(true)), 32, UiKit.C_TEXT)
	text_at(Vector2(b.position.x - 250.0, b.position.y + 110.0), "MÁY", 16, Color(0.6, 0.75, 1.0))
	text_at(Vector2(b.position.x - 250.0, b.position.y + 136.0), str(_count(false)), 32, UiKit.C_TEXT)
	var label := "LƯỢT BẠN" if turn == "player" else "LƯỢT MÁY"
	text_center(Vector2(b.get_center().x, b.end.y + 30.0), label, 20, accent.lightened(0.25))


func _count(player_side: bool) -> int:
	var n := 0
	for v in board:
		if (player_side and _is_player(int(v))) or (not player_side and _is_ai(int(v))):
			n += 1
	return n
