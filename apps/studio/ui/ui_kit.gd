class_name UiKit
extends RefCounted
## Bộ thành phần giao diện dùng chung: font, nhãn, nút, khung, thanh tiến trình.

const C_BG := Color(0.031, 0.036, 0.066)
const C_PANEL := Color(0.07, 0.08, 0.125, 0.92)
const C_PANEL_LIGHT := Color(0.11, 0.125, 0.19, 0.95)
const C_STROKE := Color(1, 1, 1, 0.09)
const C_TEXT := Color(0.95, 0.96, 0.99)
const C_MUTED := Color(0.63, 0.68, 0.79)
const C_GOLD := Color(1.0, 0.82, 0.42)
const C_RED := Color(1.0, 0.38, 0.4)
const C_GREEN := Color(0.42, 0.9, 0.56)
const C_CYAN := Color(0.36, 0.84, 1.0)

static var _fonts := {}


static func font(weight := "semi") -> Font:
	if _fonts.has(weight):
		return _fonts[weight]
	var paths := {
		"medium": "res://assets/fonts/BeVietnamPro-Medium.ttf",
		"semi": "res://assets/fonts/BeVietnamPro-SemiBold.ttf",
		"bold": "res://assets/fonts/BeVietnamPro-Bold.ttf",
		"black": "res://assets/fonts/BeVietnamPro-ExtraBold.ttf",
		"display": "res://assets/fonts/Oxanium.ttf",
	}
	var path: String = paths.get(weight, paths["semi"])
	var f: Font = load(path)
	_fonts[weight] = f
	return f


static func label(text: String, size := 18, color := C_TEXT, weight := "semi") -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font(weight))
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func rich(text: String, size := 16, color := C_MUTED, weight := "medium") -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.autowrap_mode = TextServer.AUTOWRAP_OFF
	r.text = text
	r.add_theme_font_override("normal_font", font(weight))
	r.add_theme_font_override("bold_font", font("bold"))
	r.add_theme_font_size_override("normal_font_size", size)
	r.add_theme_font_size_override("bold_font_size", size)
	r.add_theme_color_override("default_color", color)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


static func style(bg: Color, radius := 16, border_color := C_STROKE, border := 1, margin := 0, shadow := 0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.set_corner_radius_all(radius)
	sb.set_border_width_all(border)
	sb.border_color = border_color
	sb.set_content_margin_all(margin)
	sb.anti_aliasing = true
	if shadow > 0:
		sb.shadow_color = Color(0, 0, 0, 0.35)
		sb.shadow_size = shadow
		sb.shadow_offset = Vector2(0, 6)
	return sb


static func panel(bg := C_PANEL, radius := 20, border_color := C_STROKE, margin := 20, shadow := 0) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", style(bg, radius, border_color, 1, margin, shadow))
	return p


static func button(text: String, accent := Color(0.44, 0.56, 1.0), size := 20, min_h := 52) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, min_h)
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.add_theme_font_override("font", font("bold"))
	b.add_theme_font_size_override("font_size", size)
	var dark := Color(0.045, 0.05, 0.08)
	b.add_theme_color_override("font_color", dark)
	b.add_theme_color_override("font_hover_color", dark)
	b.add_theme_color_override("font_pressed_color", dark)
	b.add_theme_color_override("font_focus_color", dark)
	b.add_theme_stylebox_override("normal", style(accent, 14, accent.lightened(0.25), 1, 10, 8))
	b.add_theme_stylebox_override("hover", style(accent.lightened(0.16), 14, accent.lightened(0.45), 1, 10, 12))
	b.add_theme_stylebox_override("pressed", style(accent.darkened(0.14), 14, accent, 1, 10, 2))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	return b


static func ghost_button(text: String, size := 17, accent := C_TEXT, min_h := 46) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, min_h)
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.add_theme_font_override("font", font("semi"))
	b.add_theme_font_size_override("font_size", size)
	b.add_theme_color_override("font_color", accent)
	b.add_theme_color_override("font_hover_color", Color.WHITE)
	b.add_theme_color_override("font_pressed_color", accent)
	b.add_theme_stylebox_override("normal", style(Color(1, 1, 1, 0.06), 12, Color(1, 1, 1, 0.12), 1, 10))
	b.add_theme_stylebox_override("hover", style(Color(1, 1, 1, 0.14), 12, Color(1, 1, 1, 0.28), 1, 10))
	b.add_theme_stylebox_override("pressed", style(Color(1, 1, 1, 0.03), 12, Color(1, 1, 1, 0.2), 1, 10))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	return b


static func chip(text: String, color: Color, size := 13) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := style(Color(color.r, color.g, color.b, 0.16), 999, Color(color.r, color.g, color.b, 0.55), 1, 0)
	sb.content_margin_left = 12
	sb.content_margin_right = 12
	sb.content_margin_top = 5
	sb.content_margin_bottom = 5
	p.add_theme_stylebox_override("panel", sb)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l := label(text, size, color.lightened(0.25), "bold")
	p.add_child(l)
	return p


static func progress(value: float, max_value: float, fill_color: Color, min_h := 12) -> ProgressBar:
	var pb := ProgressBar.new()
	pb.show_percentage = false
	pb.min_value = 0
	pb.max_value = max_value
	pb.value = value
	pb.custom_minimum_size = Vector2(0, min_h)
	pb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	pb.add_theme_stylebox_override("background", style(Color(1, 1, 1, 0.09), 999, Color(0, 0, 0, 0), 0, 0))
	var fill := style(fill_color, 999, fill_color.lightened(0.2), 0, 0)
	pb.add_theme_stylebox_override("fill", fill)
	return pb


static func hsep(color := Color(1, 1, 1, 0.08)) -> ColorRect:
	var c := ColorRect.new()
	c.color = color
	c.custom_minimum_size = Vector2(0, 1)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func spacer(w := 0, h := 0) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(w, h)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func clear_children(node: Node) -> void:
	for c in node.get_children():
		node.remove_child(c)
		c.queue_free()


static func format_number(n: int) -> String:
	var s := str(absi(n))
	var out := ""
	var count := 0
	for i in range(s.length() - 1, -1, -1):
		out = s[i] + out
		count += 1
		if count % 3 == 0 and i > 0:
			out = "." + out
	return ("-" if n < 0 else "") + out


static func format_time(sec: float) -> String:
	var total := int(maxf(sec, 0.0))
	return "%02d:%02d" % [total / 60, total % 60]


static func format_lap(sec: float) -> String:
	if sec <= 0.0:
		return "--:--.--"
	var m := int(sec / 60.0)
	var s := fmod(sec, 60.0)
	return "%d:%05.2f" % [m, s]
