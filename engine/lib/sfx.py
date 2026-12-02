"""Procedural SFX synthesis for aiyu-studio — pure stdlib plus ffmpeg filtering.

Every recipe is deterministic: one seeded RNG stream shared across all cue occurrences
in sorted-time order, so the same sfx-cues.json always produces a bit-identical sfx.wav.
No third-party audio files and no numpy — the Python tooling stays stdlib-only and
ffmpeg does the filtering, same division of labor as the rest of the pipeline.

Usage is through engine/sfx-build.py; this module never reads files itself.
"""
import array
import math
import random
import subprocess
import wave

from .exec_path import find_executable

SR = 48000
_RNG = random.Random(9)  # single seeded stream — cue order is fixed, output is reproducible
_FFMPEG = None


def _ff(pcm, af):
    """Filter a mono f32 PCM buffer through ffmpeg, return a plain float list."""
    global _FFMPEG
    if _FFMPEG is None:
        _FFMPEG = find_executable('ffmpeg')
    raw_in = array.array('f', pcm).tobytes()
    raw = subprocess.run([_FFMPEG, '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                          '-af', af, '-f', 'f32le', '-'], input=raw_in, capture_output=True, check=True).stdout
    return list(array.array('f', raw))


def _noise(n, lo=-1.0, hi=1.0):
    return [_RNG.uniform(lo, hi) for _ in range(n)]


def _env_at(i, attack, tau):
    t = i / SR
    return min(t / max(attack, 1e-4), 1.0) * math.exp(-t / max(tau, 1e-4))


def _apply_env(x, attack, tau):
    return [v * _env_at(i, attack, tau) for i, v in enumerate(x)]


def _sine_body(freq_fn, n, attack, tau, amp=1.0):
    """Sine whose instantaneous frequency may vary — freq_fn(t_seconds) -> Hz."""
    out, phase = [], 0.0
    for i in range(n):
        t = i / SR
        phase += 2 * math.pi * freq_fn(t) / SR
        out.append(amp * math.sin(phase) * _env_at(i, attack, tau))
    return out


def _thump(f0=70, g_noise=0.35):
    """Low body thump with a pitch drop plus a filtered noise knock."""
    n = int(0.25 * SR)
    body = _sine_body(lambda t: f0 + 90 * math.exp(-t * 40), n, 0.001, 0.07, 0.9)
    knock = _ff(_apply_env(_noise(n), 0.001, 0.025), 'bandpass=f=1800:w=1500')
    return [b + g_noise * k for b, k in zip(body, knock)]


# ---- recipes: each returns a mono float list at SR ----

def _paper(d=0.28):
    n = int(d * SR)
    x = _ff(_noise(n), 'bandpass=f=3500:w=4000')
    return [v * (math.sin(math.pi * i / n) ** 1.5) for i, v in enumerate(x)]


def _pencil(d=0.32, f=4200):
    n = int(d * SR)
    x = _ff(_noise(n), f'bandpass=f={f}:w=2500')
    return [v * (1 if math.sin(2 * math.pi * 22 * (i / SR) + 3 * math.sin(2 * math.pi * 3 * (i / SR))) >= 0 else -1)
            * min(i / (0.01 * SR), 1.0) * max(0.0, min(1.0, (n - i) / (0.05 * SR))) for i, v in enumerate(x)]


def _pop(d=0.12):
    n = int(d * SR)
    return _sine_body(lambda t: 380 + 900 * math.exp(-t * 60), n, 0.001, 0.03)


def _tick(d=0.05):
    n = int(d * SR)
    return _sine_body(lambda t: 1250.0, n, 0.0005, 0.012)


def _snap():
    n = int(0.12 * SR)
    x = _ff(_noise(n), 'bandpass=f=2600:w=1800')
    ping = _sine_body(lambda t: 900.0, n, 0.0005, 0.01, 0.3)
    return [2.2 * a + b for a, b in zip(x, ping)]


def _shh(d=0.5):
    n = int(d * SR)
    x = _ff(_noise(n), 'bandpass=f=6000:w=4000')
    return [0.6 * v * math.sin(math.pi * i / n) for i, v in enumerate(x)]


def _flick(d=0.05):
    n = int(d * SR)
    x = _ff(_noise(n), 'highpass=f=2000')
    return [0.8 * v for v in x]


def _blip(d=0.07):
    n = int(d * SR)
    f = 440 * 2 ** (_RNG.uniform(0, 4) / 12)  # pitch varies per cue — seeded, deterministic
    sq = [1.0 if math.sin(2 * math.pi * f * (i / SR)) >= 0 else -1.0 for i in range(n)]
    sine = _sine_body(lambda t: f, n, 0.002, 0.025, 1.0)
    return [0.5 * (a + b) for a, b in zip(sq, sine)]


def _whoosh(d=0.45, f0=600, f1=3800):
    """Noise through a bandpass that sweeps upward in ~50 ms blocks."""
    n = int(d * SR)
    src = _noise(n)
    blk = 2400
    out = []
    for k in range(0, n, blk):
        seg = src[k:k + blk]
        fc = f0 * (f1 / f0) ** (min(k, n - 1) / n)
        out.extend(_ff(seg, f'bandpass=f={fc:.0f}:w={fc * 0.8:.0f}'))
    return [0.9 * v * (math.sin(math.pi * i / n) ** 2) for i, v in enumerate(out)]


RECIPES = {
    'paper': lambda: _paper(),
    'pencil': lambda: _pencil(),
    'stamp': lambda: _thump(65, 0.45),
    'stampsoft': lambda: [0.6 * v for v in _thump(80, 0.25)],
    'thud': lambda: [0.7 * v for v in _thump(95, 0.1)],
    'pop': lambda: _pop(),
    'tick': lambda: _tick(),
    'snap': _snap,
    'shh': lambda: _shh(),
    'flick': lambda: _flick(),
    'blip': lambda: _blip(),
    'whoosh': lambda: _whoosh(),
    'whoosh-low': lambda: _ff(_whoosh(0.6, 250, 1400), 'lowpass=f=1800'),
}

# per-cue loudness relative to narration — tuned so hits read clearly without masking speech
BASE_GAIN = {
    'paper': 0.22, 'pencil': 0.18, 'stamp': 0.6, 'stampsoft': 0.5, 'thud': 0.4,
    'pop': 0.28, 'tick': 0.2, 'snap': 0.75, 'shh': 0.12, 'flick': 0.2,
    'blip': 0.14, 'whoosh': 0.22, 'whoosh-low': 0.28,
}

_DEDUP = {'blip': 0.09, 'whoosh': 0.3, 'whoosh-low': 0.3}


def _synth(name):
    """One occurrence of a named sound — fresh RNG state each call, deterministic order."""
    fn = RECIPES.get(name)
    if fn is None:
        import sys
        print(f"sfx: unknown cue name '{name}' - falling back to pop", file=sys.stderr)
        fn = RECIPES['pop']
    return fn()


def build(cues, out_path):
    """Synthesize all cues into a stereo 48 kHz PCM16 WAV at out_path.

    @param {list} cues - [[timeSeconds, name, gain], ...] sorted by time (from sfx-cues.json)
    @param {str} out_path - output .wav path
    @returns {int} number of cues actually placed (after spam dedup)
    """
    cues = sorted(cues, key=lambda c: c[0])
    _RNG.seed(9)  # re-seed per build — one build() call is self-contained deterministic
    tail = cues[-1][0] if cues else 0.0
    total = max(1, int((tail + 2.0) * SR))  # 2 s tail covers the longest recipe decay
    left = array.array('f', [0.0]) * total
    right = array.array('f', [0.0]) * total
    last_at = {}
    kept = 0
    for t0, name, gain in cues:
        key = 'whoosh' if name.startswith('whoosh') else name
        gap = _DEDUP.get(name) or _DEDUP.get(key, 0)
        if t0 - last_at.get(key, -9) < gap:
            continue
        last_at[key] = t0
        x = _synth(name)
        g = BASE_GAIN.get(name, BASE_GAIN.get('pop', 0.2)) * gain
        i0 = int(t0 * SR)
        for i, v in enumerate(x):
            j = i0 + i
            if j >= total:
                break
            left[j] += g * v
            right[j] += g * v
        kept += 1
    _write_wav(out_path, left, right)
    return kept


def _write_wav(path, left, right):
    n = min(len(left), len(right))
    pcm = array.array('h', (int(max(-1.0, min(1.0, v)) * 32767)
                           for pair in zip(left[:n], right[:n]) for v in pair))
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
