extends Node
## Quản lý nhạc nền và hiệu ứng âm thanh.

const MUSIC_DIR := "res://assets/audio/music/"
const SFX_DIR := "res://assets/audio/sfx/"
const POOL_SIZE := 12

var _music: AudioStreamPlayer
var _pool: Array[AudioStreamPlayer] = []
var _cache := {}
var _current := ""
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for bus_name in ["Music", "SFX"]:
		if AudioServer.get_bus_index(bus_name) < 0:
			AudioServer.add_bus()
			var idx := AudioServer.bus_count - 1
			AudioServer.set_bus_name(idx, bus_name)
			AudioServer.set_bus_send(idx, "Master")
	_music = AudioStreamPlayer.new()
	_music.bus = "Music"
	add_child(_music)
	for i in POOL_SIZE:
		var p := AudioStreamPlayer.new()
		p.bus = "SFX"
		add_child(p)
		_pool.append(p)


func apply_volumes(master: float, music: float, sfx: float) -> void:
	_set_bus("Master", master)
	_set_bus("Music", music)
	_set_bus("SFX", sfx)


func _set_bus(bus_name: String, linear: float) -> void:
	var idx := AudioServer.get_bus_index(bus_name)
	if idx < 0:
		return
	AudioServer.set_bus_mute(idx, linear <= 0.001)
	AudioServer.set_bus_volume_db(idx, linear_to_db(clampf(linear, 0.001, 1.0)))


func _load_stream(path: String) -> AudioStream:
	if _cache.has(path):
		return _cache[path]
	if not ResourceLoader.exists(path):
		_cache[path] = null
		return null
	var s: AudioStream = load(path)
	if s is AudioStreamOggVorbis:
		s.loop = true
	elif s is AudioStreamWAV:
		s.loop_mode = AudioStreamWAV.LOOP_DISABLED
	_cache[path] = s
	return s


func play_music(track: String) -> void:
	if track == _current and _music.playing:
		return
	_current = track
	var s := _load_stream(MUSIC_DIR + track + ".ogg")
	if s == null:
		_music.stop()
		return
	_music.stream = s
	_music.volume_db = 0.0
	_music.play()


func stop_music() -> void:
	_current = ""
	_music.stop()


func stop_all() -> void:
	_current = ""
	_music.stop()
	for p in _pool:
		p.stop()


func sfx(sfx_name: String, volume_db := 0.0, pitch := 1.0) -> void:
	var s := _load_stream(SFX_DIR + sfx_name + ".wav")
	if s == null:
		return
	for p in _pool:
		if not p.playing:
			p.stream = s
			p.volume_db = volume_db
			p.pitch_scale = pitch * _rng.randf_range(0.96, 1.04)
			p.play()
			return
	var first := _pool[0]
	first.stream = s
	first.volume_db = volume_db
	first.pitch_scale = pitch
	first.play()
