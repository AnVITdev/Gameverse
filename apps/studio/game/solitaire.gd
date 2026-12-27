extends ArcadeGame
## XẾP BÀI: Klondike. Bấm bài để chọn, bấm đích để chuyển, xếp đủ bốn bộ để thắng.

const SUITS := ["♠", "♥", "♦", "♣"]
const RANKS := ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]

var cols: Array = []
var found: Array = []
var stock: Array = []
var waste: Array = []
var sel := {}
var moves := 0
var pulse := 0.0


func _init() -> void:
	game_id = "solitaire"
	game_title = "XẾP BÀI"
	accent = Color(0.5, 0.9, 0.72)
	hint = "Bấm bài để chọn rồi bấm đích · Bấm cọc bài để lật · Xếp đủ 4 bộ A→K để thắng"


func _game_reset() -> void:
	cols.clear()
	for _c in 7:
		cols.append([])
	found = [0, 0, 0, 0]
	stock.clear()
	waste.clear()
	sel = {}
	moves = 0
	pulse = 0.0
	var deck: Array = []
	for i in 52:
		deck.append(i)
	deck.shuffle()
	var k := 0
	for c in 7:
		for r in c + 1:
			cols[c].append({"id": int(deck[k]), "up": r == c})
			k += 1
	while k < 52:
		stock.append({"id": int(deck[k]), "up": false})
		k += 1
	_sync_score()
	show_tutorial("Chạm hoặc dùng phím để chơi. ESC để tạm dừng. Chơi lại bất cứ lúc nào.")

func _rank(id: int) -> int:
	return id % 13 + 1


func _suit(id: int) -> int:
	return id / 13


func _red(id: int) -> bool:
	var s := _suit(id)
	return s == 1 or s == 2


func _can_stack(id: int, on: int) -> bool:
	return _rank(on) == _rank(id) + 1 and _red(id) != _red(on)


func _found_count() -> int:
	var n := 0
	for v in found:
		n += int(v)
	return n


func _sync_score() -> void:
	score = _found_count() * 10
	best = maxi(best, score)


func _is_run(cards: Array, idx: int) -> bool:
	if idx < 0 or idx >= cards.size():
		return false
	if not bool(cards[idx]["up"]):
		return false
	for i in range(idx, cards.size() - 1):
		var a := int(cards[i]["id"])
		var b := int(cards[i + 1]["id"])
		if not bool(cards[i + 1]["up"]):
			return false
		if not _can_stack(a, b):
			return false
	return true


func _draw_top() -> void:
	if stock.is_empty():
		if waste.is_empty():
			return
		while not waste.is_empty():
			var c: Dictionary = waste.pop_back()
			c["up"] = false
			stock.append(c)
		moves += 1
		return
	waste.append({"id": stock.pop_back()["id"], "up": true})
	moves += 1


func _tap_stock() -> void:
	sel = {}
	_draw_top()
	Audio.sfx("click", -8.0)
	_sync_score()


func _select_waste() -> void:
	if waste.is_empty():
		return
	sel = {"kind": "waste"}
	Audio.sfx("click", -10.0)


func _select_found(s: int) -> void:
	if int(found[s]) <= 0:
		return
	sel = {"kind": "found", "suit": s}
	Audio.sfx("click", -10.0)


func _flip_exposed() -> void:
	for c in 7:
		if not cols[c].is_empty() and not bool(cols[c][cols[c].size() - 1]["up"]):
			cols[c][cols[c].size() - 1]["up"] = true


func _try_column(c: int) -> void:
	if sel.is_empty():
		Audio.sfx("click", -10.0)
		return
	var card_id := -1
	var kind := str(sel.get("kind", ""))
	if kind == "waste":
		if waste.is_empty():
			return
		card_id = int(waste[waste.size() - 1]["id"])
		moves += 1
	elif kind == "found":
		var s := int(sel["suit"])
		if int(found[s]) <= 0:
			return
		card_id = s * 13 + int(found[s]) - 1
	elif kind == "col":
		var from := int(sel["col"])
		var idx := int(sel["idx"])
		if from == c:
			return
		if not _is_run(cols[from], idx):
			return
		var run: Array = cols[from].slice(idx)
		var head := int(run[0]["id"])
		var target_ok: bool = cols[c].is_empty()
		if not target_ok:
			target_ok = _can_stack(head, int(cols[c][cols[c].size() - 1]["id"]))
		if not target_ok:
			Audio.sfx("hurt", -12.0)
			return
		cols[from].resize(idx)
		for card in run:
			cols[c].append(card)
		_flip_exposed()
		sel = {}
		moves += 1
		Audio.sfx("place", -4.0)
		return
	var top_ok: bool = cols[c].is_empty()
	if not top_ok:
		top_ok = _can_stack(card_id, int(cols[c][cols[c].size() - 1]["id"]))
	if not top_ok:
		Audio.sfx("hurt", -12.0)
		return
	if kind == "waste":
		waste.pop_back()
	elif kind == "found":
		var s2 := int(sel["suit"])
		found[s2] = int(found[s2]) - 1
	cols[c].append({"id": card_id, "up": true})
	sel = {}
	Audio.sfx("place", -4.0)
	_sync_score()


func _try_found(s: int) -> void:
	if sel.is_empty():
		return
	var kind := str(sel.get("kind", ""))
	if kind == "found":
		return
	var card_id := -1
	if kind == "waste":
		if waste.is_empty():
			return
		card_id = int(waste[waste.size() - 1]["id"])
	elif kind == "col":
		var from := int(sel["col"])
		var idx := int(sel["idx"])
		if idx != cols[from].size() - 1:
			Audio.sfx("hurt", -12.0)
			return
		card_id = int(cols[from][idx]["id"])
	if _suit(card_id) != s or _rank(card_id) != int(found[s]) + 1:
		Audio.sfx("hurt", -12.0)
		return
	if kind == "waste":
		waste.pop_back()
	elif kind == "col":
		var from2 := int(sel["col"])
		cols[from2].pop_back()
		_flip_exposed()
	found[s] = int(found[s]) + 1
	sel = {}
	moves += 1
	Audio.sfx("place", -4.0)
	_sync_score()
	if _found_count() == 52:
		add_score(500)
		finish("Bạn đã xếp đủ bốn bộ bài")


func _select_col(c: int) -> void:
	if cols[c].is_empty():
		return
	if sel.is_empty():
		var idx: int = cols[c].size() - 1
		if not bool(cols[c][idx]["up"]):
			cols[c][idx]["up"] = true
			moves += 1
			Audio.sfx("click", -8.0)
			return
		for i in cols[c].size():
			if _is_run(cols[c], i):
				sel = {"kind": "col", "col": c, "idx": i}
				Audio.sfx("click", -10.0)
				return
	_handle_target_col(c)


func _handle_target_col(c: int) -> void:
	_try_column(c)


func _layout() -> Dictionary:
	var cw := clampf(size.x / 9.2, 56.0, 96.0)
	var ch := cw * 1.42
	var gap := cw * 0.22
	var total := 7.0 * cw + 6.0 * gap
	var ox := (size.x - total) * 0.5
	var top_y := 132.0
	var col_y := top_y + ch + 34.0
	var step := minf(ch * 0.3, maxf((size.y - col_y - ch - 70.0) / 12.0, 16.0))
	return {"cw": cw, "ch": ch, "gap": gap, "ox": ox, "top_y": top_y, "col_y": col_y, "step": step, "total": total}


func _card_rect(l: Dictionary, col_index: int, row: int) -> Rect2:
	var cw: float = l["cw"]
	var ch: float = l["ch"]
	var gap: float = l["gap"]
	var ox: float = l["ox"]
	return Rect2(ox + col_index * (cw + gap), float(l["col_y"]) + row * float(l["step"]), cw, ch)


func _draw_card(r: Rect2, id: int, up: bool, highlighted := false) -> void:
	if up:
		draw_rect(r, Color(0.96, 0.97, 1.0))
		draw_rect(r, Color(1, 1, 1, 0.5), false, 1.0)
		var col := Color(0.85, 0.2, 0.28) if _red(id) else Color(0.12, 0.13, 0.18)
		var f := UiKit.font("bold")
		var size_f := int(r.size.y * 0.24)
		draw_string(f, r.position + Vector2(8, size_f + 4), RANKS[_rank(id) - 1], HORIZONTAL_ALIGNMENT_LEFT, -1, size_f, col)
		draw_string(f, r.position + Vector2(8, size_f * 2 + 6), SUITS[_suit(id)], HORIZONTAL_ALIGNMENT_LEFT, -1, size_f, col)
		draw_string(f, r.position + Vector2(r.size.x * 0.5 - 8, r.size.y * 0.72), SUITS[_suit(id)], HORIZONTAL_ALIGNMENT_LEFT, -1, int(size_f * 1.4), col)
	else:
		draw_rect(r, Color(0.16, 0.2, 0.38))
		draw_rect(r.grow(-6.0), Color(0.24, 0.3, 0.58), false, 2.0)
	if highlighted:
		draw_rect(r.grow(2.0), Color(1.0, 0.9, 0.4, 0.8), false, 3.0)


func _game_draw() -> void:
	var l := _layout()
	var cw: float = l["cw"]
	var ch: float = l["ch"]
	var gap: float = l["gap"]
	var ox: float = l["ox"]
	var top_y: float = l["top_y"]
	var total: float = l["total"]
	var stock_rect := Rect2(ox, top_y, cw, ch)
	var waste_rect := Rect2(ox + cw + gap, top_y, cw, ch)
	draw_rect(stock_rect, Color(1, 1, 1, 0.05))
	draw_rect(stock_rect, Color(1, 1, 1, 0.16), false, 1.5)
	if stock.is_empty():
		draw_arc(stock_rect.get_center(), cw * 0.2, 0, TAU, 24, Color(1, 1, 1, 0.35), 2.0)
	else:
		_draw_card(stock_rect, 0, false)
	draw_rect(waste_rect, Color(1, 1, 1, 0.04))
	draw_rect(waste_rect, Color(1, 1, 1, 0.12), false, 1.5)
	if not waste.is_empty():
		var wcard: Dictionary = waste[waste.size() - 1]
		var wsel := str(sel.get("kind", "")) == "waste"
		_draw_card(waste_rect, int(wcard["id"]), true, wsel)
	for s in 4:
		var fr := Rect2(ox + total - (4 - s) * (cw + gap) + gap, top_y, cw, ch)
		draw_rect(fr, Color(1, 1, 1, 0.04))
		draw_rect(fr, Color(1, 1, 1, 0.12), false, 1.5)
		var fcol := Color(0.85, 0.3, 0.36) if (s == 1 or s == 2) else Color(0.6, 0.65, 0.78)
		text_center(fr.get_center(), SUITS[s], 34, Color(fcol.r, fcol.g, fcol.b, 0.55))
		if int(found[s]) > 0:
			_draw_card(fr, s * 13 + int(found[s]) - 1, true, str(sel.get("kind", "")) == "found" and int(sel.get("suit", -1)) == s)
	for c in 7:
		var empty := Rect2(ox + c * (cw + gap), float(l["col_y"]), cw, ch)
		draw_rect(empty, Color(1, 1, 1, 0.03))
		draw_rect(empty, Color(1, 1, 1, 0.1), false, 1.0)
		for i in cols[c].size():
			var card: Dictionary = cols[c][i]
			var r := _card_rect(l, c, i)
			var hi: bool = str(sel.get("kind", "")) == "col" and int(sel.get("col", -1)) == c and i >= int(sel.get("idx", 99))
			_draw_card(r, int(card["id"]), bool(card["up"]), hi)
	text_at(Vector2(ox, size.y - 46.0), "LƯỢT: %d" % moves, 15, UiKit.C_MUTED)
	text_at(Vector2(ox + total - 190.0, size.y - 46.0), "BỘ ĐÃ XẾP: %d/52" % _found_count(), 15, UiKit.C_MUTED)


func _hit(pos: Vector2) -> Dictionary:
	var l := _layout()
	var cw: float = l["cw"]
	var ch: float = l["ch"]
	var gap: float = l["gap"]
	var ox: float = l["ox"]
	var top_y: float = l["top_y"]
	var total: float = l["total"]
	var stock_rect := Rect2(ox, top_y, cw, ch)
	if stock_rect.has_point(pos):
		return {"kind": "stock"}
	var waste_rect := Rect2(ox + cw + gap, top_y, cw, ch)
	if waste_rect.has_point(pos):
		return {"kind": "waste"}
	for s in 4:
		var fr := Rect2(ox + total - (4 - s) * (cw + gap) + gap, top_y, cw, ch)
		if fr.has_point(pos):
			return {"kind": "found", "suit": s}
	for c in 7:
		if cols[c].is_empty():
			continue
		for i in range(cols[c].size() - 1, -1, -1):
			var r := _card_rect(l, c, i)
			r.size.y = ch if i == cols[c].size() - 1 else float(l["step"])
			if r.has_point(pos):
				return {"kind": "col", "col": c, "idx": i}
	return {}


func _game_tap(pos: Vector2, pressed: bool) -> void:
	if not pressed:
		return
	var hit := _hit(pos)
	if hit.is_empty():
		sel = {}
		return
	match str(hit["kind"]):
		"stock":
			_tap_stock()
		"waste":
			if str(sel.get("kind", "")) == "":
				_select_waste()
			elif sel.has("kind"):
				sel = {}
				Audio.sfx("click", -10.0)
		"found":
			if str(sel.get("kind", "")) == "":
				_select_found(int(hit["suit"]))
			else:
				_try_found(int(hit["suit"]))
		"col":
			if sel.is_empty():
				_select_col(int(hit["col"]))
			else:
				_try_column(int(hit["col"]))
