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
    """Noise through a bandpass that sweeps upward in ~50 ms blocks. Each block's filter
    starts cold, so blocks overlap by a short region and crossfade — hard concatenation
    leaves an audible transient at every seam. `out` stays aligned with the source by
    position, so len(out) is always the source position one past the end."""
    n = int(d * SR)
    src = _noise(n)
    blk = 2400
    xf = 480  # 10 ms overlap/crossfade between blocks
    out = []
    for k in range(0, n, blk):
        b = min(n, k + blk + xf)  # reach past the block edge so both blocks render the overlap
        fc = f0 * (f1 / f0) ** (min(k, n - 1) / n)
        body = _ff(src[k:b], f'bandpass=f={fc:.0f}:w={fc * 0.8:.0f}')
        ov = len(out) - k  # overlap length where both blocks rendered the same source samples
        if ov > 0:
            seam = len(out) - ov
            for j in range(ov):
                w = j / ov
                out[seam + j] = out[seam + j] * (1 - w) + body[j] * w
            out.extend(body[ov:])
        else:
            out.extend(body)
    out = (out + [0.0] * max(0, n - len(out)))[:n]
    return [0.9 * v * (math.sin(math.pi * i / max(1, n - 1)) ** 2) for i, v in enumerate(out)]


def _echo(x, taps):
    """Small multi-tap delay baked into a one-shot buffer — cheap because recipe
    buffers are a second at most, unlike a full-mix reverb pass."""
    out = list(x)
    for delay_s, gain in taps:
        k = int(delay_s * SR)
        for i in range(k, len(out)):
            out[i] += x[i - k] * gain
    return out


def _knock(f=180):
    """Wood knock — fast-decaying sine with a 2.7x partial plus a narrow noise burst.
"""
    n = int(0.2 * SR)
    out = []
    for i in range(n):
        t = i / SR
        v = math.sin(2 * math.pi * f * t) * math.exp(-t * 38)
        v += 0.5 * math.sin(2 * math.pi * f * 2.7 * t) * math.exp(-t * 60)
        out.append(v)
    burst = _ff(_apply_env(_noise(n), 0.0005, 0.008), 'bandpass=f=1400:w=1800')
    return [a + 0.8 * b for a, b in zip(out, burst)]


def _bell(f=1568):
    """Bell/chime — inharmonic partials (1, 2.76, 5.4, 8.9 x f) with long decay and a
    small baked echo tail."""
    n = int(1.4 * SR)
    parts = ((1, 1.0), (2.76, 0.5), (5.4, 0.25), (8.9, 0.1))
    out = []
    for i in range(n):
        t = i / SR
        v = sum(a * math.sin(2 * math.pi * f * k * t) * math.exp(-t * 4.5 * (1 + 0.6 * (k - 1)))
                for k, a in parts)
        out.append(v * min(t / 0.002, 1.0))
    return _echo(out, ((0.047, 0.3), (0.113, 0.2), (0.173, 0.12)))


def _wind(d=3.5):
    """Multi-second wind gust — noise through two offset lowpass bands subtracted for a
    hollow band, slow LFO amplitude wobble, sine-swell envelope. One cue is one gust;
    a storm bed is a few overlapping gusts."""
    n = int(d * SR)
    src = _noise(n)
    lo = _ff(src, 'lowpass=f=900')
    hi = _ff(src, 'lowpass=f=300')
    out = []
    for i in range(n):
        t = i / SR
        lfo = 0.55 + 0.3 * math.sin(2 * math.pi * 0.23 * t) + 0.15 * math.sin(2 * math.pi * 0.61 * t + 1)
        band = lo[i] - hi[i]
        out.append(band * lfo * 6 * (math.sin(math.pi * i / n) ** 1.5))
    return out


def _tapestop(d=0.7, f0=300):
    """Tape stop — a tone whose frequency decays exponentially to zero, like a reel
    halting. Phase is the integral of the falling frequency so the pitch bend is smooth;
    amplitude dies with the speed, ending in a tiny click."""
    n = int(d * SR)
    k = 5.5 / d  # decay rate so the last 15% is near-zero frequency
    out = []
    phase = 0.0
    f = f0
    for i in range(n):
        t = i / SR
        f = f0 * math.exp(-k * t)
        phase += 2 * math.pi * f / SR
        speed = f / f0
        v = math.sin(phase) * (speed ** 1.5)
        v += 0.3 * math.sin(phase * 2.01) * (speed ** 2)
        click = 0.4 * math.exp(-((t - (d - 0.02)) ** 2) / (2 * 0.0004 ** 2))
        out.append(v * 0.9 + click)
    return out


def _click(d=0.03, f=3200):
    """UI-style click — a short sine transient with a noise edge, instant attack.
    Filtered noise is too weak at this length because the filter never reaches steady state."""
    n = int(d * SR)
    nz = _noise(n)
    out = []
    for i in range(n):
        t = i / SR
        env = math.exp(-t / 0.004) * min(t / 0.0003, 1.0)
        out.append((math.sin(2 * math.pi * f * t) + 0.6 * nz[i]) * env)
    return out


def _slap(d=0.16):
    """Slap/hit — broadband noise burst peaked near 1 kHz, fast decay, small low body."""
    n = int(d * SR)
    band = _ff(_noise(n), 'bandpass=f=1000:w=1600')
    out = _apply_env(band, 0.0004, 0.012)
    body = [math.sin(2 * math.pi * 120 * i / SR) * math.exp(-i / SR * 45) for i in range(n)]
    return [a + 0.6 * b for a, b in zip(out, body)]


def _sparkle(d=0.55):
    """Sparkle — a cluster of high sine partials with staggered onsets, each decaying
    fast. Deterministic partial layout from the seeded noise helper."""
    n = int(d * SR)
    partials = [(3200 + 900 * i, i * 0.045) for i in range(5)]
    out = [0.0] * n
    for k, (f, delay) in enumerate(partials):
        g = 0.5 - k * 0.08
        j0 = int(delay * SR)
        for i in range(j0, n):
            t = (i - j0) / SR
            out[i] += g * math.sin(2 * math.pi * f * t) * math.exp(-t * 9)
    return out


def _crickets(d=4.0):
    """Night crickets — several high sine voices gated by a fast chirp envelope (~28 Hz)
    and slower on/off patterns at staggered phases. Continuous texture, no events."""
    n = int(d * SR)
    out = [0.0] * n
    for v in range(4):
        f0 = 4200 + v * 330
        ph = (v * 1.7) % 6.28
        slow = 0.7 + v * 0.13
        amp = 0.5 - v * 0.09
        for i in range(n):
            t = i / SR
            # soft gates: hard on/off edges click at the 28 Hz chirp rate — a short
            # smoothstep around the threshold keeps the pulse but kills the click
            cs = math.sin(2 * math.pi * 28 * t + ph)
            chirp = min(1.0, max(0.0, (cs - 0.15) / 0.3))
            chirp *= chirp
            gs = math.sin(2 * math.pi * slow * t + ph)
            gate = min(1.0, max(0.0, (gs - 0.05) / 0.3))
            gate *= gate
            out[i] += amp * math.sin(2 * math.pi * f0 * t) * chirp * gate
    # soften the harsh digital edges with a mild lowpass pass
    return _ff(out, 'lowpass=f=9000')


def _birds(d=4.0):
    """Scattered bird chirps — short whistles gliding up-then-down at seeded positions.
    Phase integrates the gliding frequency so each chirp is a smooth sweep."""
    n = int(d * SR)
    out = [0.0] * n
    for k in range(7):
        start = int(srnd1('birds.pos.' + str(k)) * (d - 0.3) * SR)
        m = int(0.12 * SR)
        base = 2400 + srnd1('birds.frq.' + str(k)) * 900
        phase = 0.0
        for i in range(m):
            if start + i >= n:
                break
            f = base + 700 * math.sin(math.pi * i / m)
            phase += 2 * math.pi * f / SR
            out[start + i] += math.sin(phase) * math.sin(math.pi * i / m) * 0.3
    return out


def srnd1(key):
    """Deterministic 0..1 hash from a string key — integer arithmetic only."""
    h = 2166136261
    for ch in key:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 1274126177) & 0xFFFFFFFF
    h ^= h >> 16
    return (h & 0xFFFFFF) / 0x1000000


def _rain(d=5.0):
    """Rain bed — noise shaped toward the high band by subtracting a lowpassed copy,
    with a soft sine-swell edge so overlapping cues do not thump."""
    n = int(d * SR)
    src = _noise(n)
    lo = _ff(src, 'lowpass=f=900')
    out = []
    for i in range(n):
        edge = math.sin(math.pi * i / n) ** 0.5
        out.append((src[i] - lo[i]) * edge * 0.8)
    return out


def _water(d=5.0):
    """Stream/water bed — noise shaped to the low-mid band with a 1.7 Hz amplitude wobble."""
    n = int(d * SR)
    src = _noise(n)
    hi = _ff(src, 'highpass=f=2500')
    out = []
    for i in range(n):
        t = i / SR
        wob = 0.6 + 0.4 * math.sin(2 * math.pi * 1.7 * t) ** 2
        edge = math.sin(math.pi * i / n) ** 0.5
        out.append((src[i] - hi[i]) * wob * edge * 0.7)
    return out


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
    'knock': lambda: _knock(),
    'bell': lambda: _bell(),
    'wind': lambda: _wind(),
    'tapestop': lambda: _tapestop(),
    'click': lambda: _click(),
    'slap': lambda: _slap(),
    'sparkle': lambda: _sparkle(),
    'crickets': lambda: _crickets(),
    'birds': lambda: _birds(),
    'rain': lambda: _rain(),
    'water': lambda: _water(),
}

# per-cue loudness relative to narration — tuned so hits read clearly without masking speech
BASE_GAIN = {
    'paper': 0.22, 'pencil': 0.18, 'stamp': 0.6, 'stampsoft': 0.5, 'thud': 0.4,
    'pop': 0.28, 'tick': 0.2, 'snap': 0.75, 'shh': 0.12, 'flick': 0.2,
    'blip': 0.14, 'whoosh': 0.22, 'whoosh-low': 0.28,
    'knock': 0.5, 'bell': 0.22, 'wind': 0.35,
    'tapestop': 0.3, 'click': 0.3, 'slap': 0.4, 'sparkle': 0.2,
    'crickets': 0.12, 'birds': 0.15, 'rain': 0.25, 'water': 0.25,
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
    total = max(1, int((tail + 6.0) * SR))  # tail covers the longest ambient recipe (rain/water 5 s + margin)
    left = array.array('f', [0.0]) * total
    right = array.array('f', [0.0]) * total
    last_at = {}
    kept = 0
    for t0, name, gain in cues:
        if not isinstance(t0, (int, float)) or not math.isfinite(t0) or t0 < 0:
            raise ValueError(f'sfx cue time must be a finite number >= 0, got {t0!r}')
        if not isinstance(gain, (int, float)) or not math.isfinite(gain) or gain < 0:
            raise ValueError(f'sfx cue gain must be a finite number >= 0, got {gain!r}')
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
