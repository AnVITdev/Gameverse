"""Sinh nhạc nền và hiệu ứng âm thanh cho GameVerse Studio (không dùng file mẫu)."""
import os
import subprocess
import sys
import wave

import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SFX_DIR = os.path.join(ROOT, "assets", "audio", "sfx")
MUSIC_DIR = os.path.join(ROOT, "assets", "audio", "music")
TMP_DIR = os.path.join(ROOT, ".tools", "audio_tmp")
for d in (SFX_DIR, MUSIC_DIR, TMP_DIR):
    os.makedirs(d, exist_ok=True)

RNG = np.random.default_rng(7)


def write_wav(path, data, stereo=True):
    data = np.asarray(data, dtype=np.float64)
    peak = np.max(np.abs(data)) if data.size else 1.0
    if peak > 0:
        data = data / peak * 0.88
    pcm = (np.clip(data, -1, 1) * 32767).astype(np.int16)
    if stereo and pcm.ndim == 1:
        pcm = np.stack([pcm, pcm], axis=1)
    ch = 2 if pcm.ndim == 2 else 1
    with wave.open(path, "wb") as w:
        w.setnchannels(ch)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def decay(n, tau):
    return np.exp(-np.arange(n) / SR / tau)


def sine(freq, dur, phase=0.0):
    return np.sin(2 * np.pi * freq * t_axis(dur) + phase)


def sweep(f0, f1, dur, kind="sine"):
    t = t_axis(dur)
    k = (f1 - f0) / max(dur, 1e-6)
    ph = 2 * np.pi * (f0 * t + 0.5 * k * t * t)
    if kind == "saw":
        return 2 * ((ph / (2 * np.pi)) % 1.0) - 1
    return np.sin(ph)


def noise(dur):
    return RNG.standard_normal(int(dur * SR))


def lowpass(x, cutoff, passes=1):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = x.copy()
    for _ in range(passes):
        b = np.zeros_like(y)
        acc = 0.0
        for i in range(len(y)):
            acc = (1 - a) * y[i] + a * acc
            b[i] = acc
        y = b
    return y


def fast_lowpass(x, cutoff, passes=1):
    """Lowpass one-pole chạy nhanh bằng lfilter kiểu hình học (dùng scipy nếu có, không thì FFT)."""
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    h = 1.0 / np.sqrt(1 + (freqs / max(cutoff, 1.0)) ** (2 * passes))
    return np.fft.irfft(spec * h, n=len(x))


def highpass(x, cutoff):
    return x - fast_lowpass(x, cutoff)


def mix_into(buf, sig, start):
    end = min(len(buf), start + len(sig))
    if end > start:
        buf[start:end] += sig[: end - start]


# ----------------------------------------------------------------------------
# Hiệu ứng âm thanh
# ----------------------------------------------------------------------------

def build_sfx():
    out = {}

    # click
    n = int(0.07 * SR)
    s = sine(1180, 0.07) * decay(n, 0.018) + 0.3 * sine(2360, 0.07) * decay(n, 0.008)
    out["click"] = s

    # hover
    n = int(0.05 * SR)
    out["hover"] = sine(760, 0.05) * decay(n, 0.015) * 0.6

    # shoot
    n = int(0.16 * SR)
    s = sweep(1100, 320, 0.16) * decay(n, 0.05)
    out["shoot"] = s * 0.8

    # slash
    dur = 0.22
    n = int(dur * SR)
    ns = noise(dur)
    env = np.sin(np.linspace(0, np.pi, n)) ** 1.5
    s = highpass(ns, 1800) * env * 0.9 + sweep(1900, 500, dur) * env * 0.25
    out["slash"] = s

    # hit
    dur = 0.16
    n = int(dur * SR)
    s = fast_lowpass(noise(dur), 2200) * decay(n, 0.035) * 0.9 + np.sin(2 * np.pi * (150 * t_axis(dur) - 120 * t_axis(dur) ** 2)) * decay(n, 0.05)
    out["hit"] = s

    # hurt
    dur = 0.3
    t = t_axis(dur)
    ph = 2 * np.pi * (240 * t - 330 * t * t)
    s = (2 * ((ph / (2 * np.pi)) % 1.0) - 1) * decay(len(t), 0.09)
    s += fast_lowpass(noise(dur), 1500) * decay(len(t), 0.03) * 0.4
    out["hurt"] = np.tanh(s * 1.8)

    # dash
    dur = 0.24
    n = int(dur * SR)
    env = np.linspace(0, 1, n) ** 1.2 * decay(n, 0.09)
    s = highpass(noise(dur), 1200) * env + sweep(300, 1400, dur) * env * 0.2
    out["dash"] = s

    # pickup
    out["pickup"] = np.concatenate([
        sine(880, 0.055) * decay(int(0.055 * SR), 0.03),
        sine(1320, 0.09) * decay(int(0.09 * SR), 0.035) * 0.9,
    ])

    # levelup
    seq = [523.25, 659.25, 783.99, 1046.5]
    buf = np.zeros(int(0.72 * SR))
    for i, f in enumerate(seq):
        d = 0.34
        n = int(d * SR)
        sig = (np.sin(2 * np.pi * f * t_axis(d)) + 0.35 * np.sin(4 * np.pi * f * t_axis(d))) * decay(n, 0.11)
        mix_into(buf, sig * 0.8, int(i * 0.085 * SR))
    out["levelup"] = buf

    # explode
    dur = 0.7
    n = int(dur * SR)
    s = fast_lowpass(noise(dur), 900) * decay(n, 0.16) * 1.2
    s += np.sin(2 * np.pi * (70 * t_axis(dur) - 25 * t_axis(dur) ** 2)) * decay(n, 0.2)
    out["explode"] = np.tanh(s * 1.5)

    # jump
    dur = 0.2
    n = int(dur * SR)
    out["jump"] = sweep(320, 760, dur) * decay(n, 0.07)

    # place
    dur = 0.16
    n = int(dur * SR)
    s = np.sin(2 * np.pi * 190 * t_axis(dur)) * decay(n, 0.03) + fast_lowpass(noise(dur), 3000) * decay(n, 0.012) * 0.5
    out["place"] = s

    # ring
    dur = 0.5
    n = int(dur * SR)
    s = (np.sin(2 * np.pi * 1318.5 * t_axis(dur)) + 0.5 * np.sin(2 * np.pi * 1975.5 * t_axis(dur)) + 0.25 * np.sin(2 * np.pi * 2637 * t_axis(dur))) * decay(n, 0.14)
    out["ring"] = s

    # win
    seq = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    buf = np.zeros(int(1.3 * SR))
    for i, f in enumerate(seq):
        d = 0.6
        n = int(d * SR)
        sig = (np.sin(2 * np.pi * f * t_axis(d)) + 0.3 * np.sin(6 * np.pi * f * t_axis(d))) * decay(n, 0.2)
        mix_into(buf, sig * 0.7, int(i * 0.11 * SR))
    out["win"] = buf

    # lose
    seq = [392.0, 329.63, 261.63, 196.0]
    buf = np.zeros(int(1.4 * SR))
    for i, f in enumerate(seq):
        d = 0.65
        n = int(d * SR)
        sig = (np.sin(2 * np.pi * f * t_axis(d)) + 0.4 * np.sin(4 * np.pi * f * t_axis(d))) * decay(n, 0.24)
        mix_into(buf, sig * 0.7, int(i * 0.16 * SR))
    out["lose"] = buf

    # wave horn
    dur = 0.6
    n = int(dur * SR)
    t = t_axis(dur)
    ph = 2 * np.pi * 146.8 * t
    s = (2 * ((ph / (2 * np.pi)) % 1.0) - 1) * 0.5
    s += (2 * (((ph * 1.5) / (2 * np.pi)) % 1.0) - 1) * 0.4
    env = np.minimum(t / 0.06, 1.0) * np.minimum((dur - t) / 0.25, 1.0)
    out["horn"] = fast_lowpass(s * env, 1400) * 0.9

    for name, sig in out.items():
        write_wav(os.path.join(SFX_DIR, name + ".wav"), sig, stereo=False)
    print("SFX:", ", ".join(sorted(out.keys())))


# ----------------------------------------------------------------------------
# Nhạc nền
# ----------------------------------------------------------------------------
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12.0)


def tone(freq, dur, wave_kind="saw", attack=0.005, release=0.08, detune=0.0):
    t = t_axis(dur)
    ph = 2 * np.pi * freq * (1 + detune) * t
    if wave_kind == "sine":
        s = np.sin(ph)
    elif wave_kind == "tri":
        s = 2 * np.abs(2 * ((ph / (2 * np.pi)) % 1.0) - 1) - 1
    elif wave_kind == "square":
        s = np.sign(np.sin(ph)) * 0.6
    else:
        s = 2 * ((ph / (2 * np.pi)) % 1.0) - 1
    n = len(t)
    env = np.minimum(t / max(attack, 1e-4), 1.0) * np.minimum((dur - t) / max(release, 1e-4), 1.0)
    return s * np.clip(env, 0, 1)


def pluck(freq, dur, wave_kind="saw", bright=2400, tau=0.14):
    s = tone(freq, dur, wave_kind, 0.003, 0.04)
    env = np.exp(-t_axis(dur) / tau)
    return fast_lowpass(s * env, bright)


def kick(dur=0.32):
    t = t_axis(dur)
    ph = 2 * np.pi * (48 * t + (120 / (2 * 14)) * (1 - np.exp(-14 * t)))
    s = np.sin(ph) * np.exp(-t / 0.12)
    s[: int(0.004 * SR)] += RNG.standard_normal(int(0.004 * SR)) * 0.3
    return s


def snare(dur=0.22):
    t = t_axis(dur)
    n = len(t)
    s = highpass(RNG.standard_normal(n), 900) * np.exp(-t / 0.055) * 0.7
    s += np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.04) * 0.5
    return s


def hat(dur=0.06, open_=False):
    t = t_axis(dur if not open_ else 0.2)
    n = len(t)
    s = highpass(RNG.standard_normal(n), 6500) * np.exp(-t / (0.11 if open_ else 0.018))
    return s * 0.32


def make_track(name, bpm, prog, scale, lead_wave, pad_wave, lead_octave, lead_pattern, bass_pattern, drum_mode, mix):
    """prog: list (root_midi, [intervals]) mỗi hợp âm 1 ô nhịp 4/4."""
    beat = 60.0 / bpm
    bar = beat * 4
    bars = len(prog) * 2
    total = bars * bar
    n_total = int(total * SR)
    L = np.zeros(n_total + SR)
    Rr = np.zeros(n_total + SR)

    def add(sig, start_sec, gain=1.0, pan=0.0):
        start = int(start_sec * SR) % n_total
        end = start + len(sig)
        if end <= len(L):
            L[start:end] += sig * gain * (1 - max(pan, 0) * 0.7)
            Rr[start:end] += sig * gain * (1 + min(pan, 0) * 0.7)

    k_sig = kick()
    s_sig = snare()
    h_sig = hat()
    oh_sig = hat(open_=True)

    for b in range(bars):
        bar_start = b * bar
        root, intervals = prog[b % len(prog)]
        # pad
        for iv in intervals:
            f = midi(root + iv)
            pad = tone(f, bar * 1.02, pad_wave, 0.6, 0.8, 0.003) + tone(f, bar * 1.02, pad_wave, 0.6, 0.8, -0.004)
            pad = fast_lowpass(pad, 1300)
            add(pad * 0.16, bar_start, mix["pad"], pan=RNG.uniform(-0.4, 0.4))
        # bass
        steps = 8
        for i in range(steps):
            if bass_pattern[i % len(bass_pattern)]:
                f = midi(root - 24 + (12 if (i % 4 == 2) else 0))
                bs = fast_lowpass(tone(f, beat / 2 * 0.92, "saw", 0.004, 0.05), 420)
                add(bs * 0.34, bar_start + i * beat / 2, mix["bass"])
        # arp / lead
        steps = 16
        for i in range(steps):
            if lead_pattern[i % len(lead_pattern)]:
                iv = intervals[i % len(intervals)]
                base = root + 12 * lead_octave
                shift = 12 if (i // 4) % 2 == 1 and (i % 4) == 3 else 0
                f = midi(base + iv + shift)
                ld = pluck(f, beat / 4 * 2.1, lead_wave)
                pan = 0.45 if i % 2 == 0 else -0.45
                add(ld * 0.26, bar_start + i * beat / 4, mix["lead"], pan=pan)
        # drums
        for i in range(16):
            step_t = bar_start + i * beat / 4
            if drum_mode == "soft":
                if i % 8 == 0:
                    add(k_sig, step_t, 0.5 * mix["drum"])
                if i % 16 == 8:
                    add(s_sig, step_t, 0.18 * mix["drum"])
                if i % 2 == 0:
                    add(h_sig, step_t, 0.35 * mix["drum"], 0.3)
            elif drum_mode == "drive":
                if i % 8 in (0, 3) or i % 16 == 10:
                    add(k_sig, step_t, 0.62 * mix["drum"])
                if i % 8 == 4:
                    add(s_sig, step_t, 0.34 * mix["drum"])
                if i % 2 == 0:
                    add(h_sig, step_t, 0.4 * mix["drum"], 0.3)
            elif drum_mode == "rock":
                if i % 8 in (0, 4) or i % 16 == 14:
                    add(k_sig, step_t, 0.68 * mix["drum"])
                if i % 8 in (2, 6):
                    add(s_sig, step_t, 0.4 * mix["drum"])
                if i % 2 == 0:
                    add(h_sig, step_t, 0.42 * mix["drum"], 0.3)
                if i % 16 == 15:
                    add(oh_sig, step_t, 0.25 * mix["drum"], -0.3)
            elif drum_mode == "funk":
                if i % 16 in (0, 3, 8, 11):
                    add(k_sig, step_t, 0.6 * mix["drum"])
                if i % 16 in (4, 12):
                    add(s_sig, step_t, 0.32 * mix["drum"])
                add(h_sig, step_t, (0.34 if i % 2 == 0 else 0.16) * mix["drum"], 0.3)

    L = L[:n_total]
    Rr = Rr[:n_total]
    # Làm mượt vòng lặp: 40ms đầu/cuối giao thoa
    fade = int(0.04 * SR)
    seg = np.linspace(0, 1, fade)
    stereo = np.stack([L, Rr], axis=1)
    stereo[:fade] = stereo[:fade] * seg[:, None] + stereo[-fade:][::-1] * 0.0
    stereo[-fade:] *= (1 - seg[:, None] * 0.35)
    stereo = np.tanh(stereo * 1.1)
    wav_path = os.path.join(TMP_DIR, name + ".wav")
    write_wav(wav_path, stereo, stereo=True)
    ogg_path = os.path.join(MUSIC_DIR, name + ".ogg")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-c:a", "libvorbis", "-q:a", "4", ogg_path]
    subprocess.run(cmd, check=True)
    os.remove(wav_path)
    print("MUSIC:", name, "%.1fs" % total)


def n(name):
    return NOTE[name] + 12  # quãng 4


def build_music():
    # Hub: Ấm, thư thái, synthwave nhẹ
    make_track(
        "hub", 94,
        [(n("A") - 12, [0, 3, 7, 10]), (n("F") - 12, [0, 4, 7, 11]), (n("C") - 12, [0, 4, 7, 11]), (n("G") - 12, [0, 4, 7, 14])],
        None, "tri", "saw", 1,
        [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 1, 0, 1, 1],
        "soft", {"pad": 1.0, "bass": 0.9, "lead": 0.85, "drum": 0.8},
    )
    # Hắc Triều: u tối, dồn dập
    make_track(
        "hactrieu", 106,
        [(n("D") - 12, [0, 3, 7, 10]), (n("A#") - 24, [0, 3, 7, 10]), (n("F") - 12, [0, 4, 7, 11]), (n("C") - 12, [0, 4, 7, 10])],
        None, "saw", "square", 1,
        [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
        [1, 1, 0, 1, 1, 1, 0, 1],
        "drive", {"pad": 0.9, "bass": 1.1, "lead": 0.95, "drum": 1.0},
    )
    # Hỏa Vệ Binh: mạnh, nhanh
    make_track(
        "ember", 132,
        [(n("E") - 12, [0, 3, 7, 10]), (n("C") - 12, [0, 4, 7, 11]), (n("G") - 12, [0, 4, 7, 11]), (n("D") - 12, [0, 4, 7, 10])],
        None, "saw", "saw", 1,
        [1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1],
        [1, 1, 1, 0, 1, 1, 1, 0],
        "rock", {"pad": 0.8, "bass": 1.0, "lead": 0.9, "drum": 1.15},
    )
    # Xưởng Siêu Xe: funk hiện đại
    make_track(
        "garage", 112,
        [(n("C") - 12, [0, 3, 7, 10]), (n("G#") - 24, [0, 4, 7, 11]), (n("D#") - 12, [0, 4, 7, 11]), (n("A#") - 24, [0, 4, 7, 10])],
        None, "square", "saw", 1,
        [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0],
        [1, 0, 1, 1, 0, 1, 1, 0],
        "funk", {"pad": 0.85, "bass": 1.15, "lead": 0.8, "drum": 1.0},
    )
    # Bầu Trời 3D: trong trẻo, bay bổng
    make_track(
        "skyforge", 120,
        [(n("D") - 12, [0, 4, 7, 11]), (n("B") - 24, [0, 3, 7, 10]), (n("G") - 12, [0, 4, 7, 11]), (n("A") - 12, [0, 4, 7, 14])],
        None, "tri", "tri", 1,
        [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1],
        [1, 0, 1, 0, 1, 1, 0, 1],
        "soft", {"pad": 1.0, "bass": 0.8, "lead": 1.0, "drum": 0.85},
    )


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("all", "sfx"):
        build_sfx()
    if what in ("all", "music"):
        build_music()
    print("AUDIO_DONE")
