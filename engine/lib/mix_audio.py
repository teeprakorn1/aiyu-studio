"""Pure parsing, validation, and PCM helpers for engine/mix-studio.py."""
import array, json, math, os, unicodedata


def parse_dialogue_text(text):
    """Parse index|spk|text dialogue rows with validation."""
    lines = []
    for lineno, row in enumerate(text.splitlines(), 1):
        row = row.strip()
        if not row:
            continue
        parts = row.split('|', 2)
        if len(parts) != 3:
            raise ValueError(f'dialogue line {lineno}: expected index|spk|text')
        raw_i, spk, txt = parts
        try:
            i = int(raw_i)
        except ValueError as exc:
            raise ValueError(f'dialogue line {lineno}: index must be an integer') from exc
        if not spk:
            raise ValueError(f'dialogue line {lineno}: speaker must not be empty')
        if not _valid_speaker(spk):
            raise ValueError(f'dialogue line {lineno}: speaker must be one letter or digit, got {spk!r}')
        if not txt.strip():
            raise ValueError(f'dialogue line {lineno}: text must not be empty')
        lines.append({'i': i, 'spk': spk, 'txt': txt})
    n = len(lines)
    if not n:
        raise ValueError('dialogue is empty')
    want = list(range(n))
    got = [l['i'] for l in lines]
    if got != want:
        raise ValueError(f'dialogue index broken: must run 0..{n - 1} in order')
    return lines


def _valid_speaker(spk):
    return len(spk) == 1 and unicodedata.category(spk)[0] in ('L', 'N')


def validate_segments(raw, n):
    """Validate ordered full-line coverage and normalize rows to tuples."""
    if not isinstance(raw, list) or not raw:
        raise ValueError('segments.json: segments must be a non-empty list')
    out = []
    for idx, row in enumerate(raw):
        if not isinstance(row, list) or len(row) not in (3, 4):
            raise ValueError(f'segments.json row {idx}: expected [file.wav, firstLine, lastLine, holdSeconds?]')
        name, a, b = row[:3]
        hold = row[3] if len(row) == 4 else 0.0
        validate_voice_name(name)
        if not isinstance(a, int) or not isinstance(b, int) or a < 0 or b < a:
            raise ValueError(f'segments.json row {idx}: invalid line range {a}..{b}')
        if isinstance(hold, bool) or not isinstance(hold, (int, float)) or not math.isfinite(hold) or not 0 <= hold <= 5:
            raise ValueError(f'segments.json row {idx}: holdSeconds must be a finite number in range 0..5')
        out.append((name, a, b, float(hold)) if len(row) == 4 else (name, a, b))
    covered = [i for row in out for i in range(row[1], row[2] + 1)]
    if covered != list(range(n)):
        raise ValueError(f'segments must cover lines 0..{n - 1} in order without overlaps or gaps')
    return out


def finite_number(settings, key, default, lo, hi):
    v = settings.get(key, default)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        raise ValueError(f'settings.{key} must be a finite number')
    if not lo <= v <= hi:
        raise ValueError(f'settings.{key} must be in range {lo}..{hi}')
    return float(v)


def validate_settings(settings):
    """Validate optional mix settings and return normalized values."""
    if settings is None:
        settings = {}
    if not isinstance(settings, dict):
        raise ValueError('segments.json: settings must be an object')
    tighten = settings.get('tighten')
    if tighten is not None:
        if not isinstance(tighten, dict):
            raise ValueError('segments.json: settings.tighten must be an object')
        tighten = {
            'gap': finite_number(tighten, 'gap', 0.17, 0.05, 2),
            'long': finite_number(tighten, 'long', 0.30, 0.05, 3),
            'longIf': finite_number(tighten, 'longIf', 0.6, 0.1, 5),
            'minSilence': finite_number(tighten, 'minSilence', 0.15, 0.05, 2),
        }
        if tighten['long'] < tighten['gap']:
            raise ValueError('segments.json: settings.tighten.long must be >= gap')
    return {
        'gap': finite_number(settings, 'gap', 0.15, 0, 5),
        'tempo': finite_number(settings, 'tempo', 1.15, 0.5, 2.0),
        'trimThresh': finite_number(settings, 'trimThresh', 500, 1, 32768),
        'lineGap': finite_number(settings, 'lineGap', 0.06, 0, 1),
        'tighten': tighten,
    }


def compress_pauses(raw, gap=0.17, long=0.30, long_if=0.6, min_silence=0.15, thresh=500):
    """Compress silence runs inside an s16le/24kHz/mono PCM clip.

    Runs of at least min_silence seconds below thresh are shortened to gap seconds;
    runs that were long in the source (>= long_if) keep long seconds so chapter
    breaks still breathe. Splices land inside near-silent audio, with 1.5 ms edge
    ramps as click insurance. Pure stdlib signal math — deterministic.

    @param {bytes} raw - s16le/24kHz/mono PCM
    @param {float} gap - target seconds for ordinary pauses
    @param {float} long - target seconds for originally-long pauses
    @param {float} long_if - source run length in seconds that counts as a chapter break
    @param {float} min_silence - shortest run in seconds treated as a pause at all
    @param {float} thresh - absolute sample amplitude below which audio counts as silence
    @returns {tuple[bytes, list[tuple[float, float]]]} compressed PCM and remap anchors
        (src seconds, dst seconds) piecewise-linear, starting at (0, 0)
    """
    sr = 24000
    x = array.array('h')
    x.frombytes(raw)
    n = len(x)
    if n < sr // 10:
        return raw, [(0.0, 0.0)]
    # silence run detection
    runs = []
    run_start = None
    for i in range(n):
        if -thresh < x[i] < thresh:
            if run_start is None:
                run_start = i
        elif run_start is not None:
            runs.append((run_start, i))
            run_start = None
    if run_start is not None:
        runs.append((run_start, n))
    min_len = int(min_silence * sr)
    pieces = []  # (src_a, src_b) sample ranges copied into the output
    cur = 0
    for a, b in runs:
        ln = b - a
        if ln < min_len:
            continue
        sec = ln / sr
        tgt = long if sec >= long_if else gap
        if sec <= tgt + 0.01:
            continue
        keep = int(tgt * sr)
        half = keep // 2
        if a > cur:
            pieces.append((cur, a + half))
        cur = b - (keep - half)
    if cur < n:
        pieces.append((cur, n))
    if not pieces or len(pieces) == 1 and pieces[0] == (0, n):
        return raw, [(0.0, 0.0)]
    # assemble with 1.5 ms edge ramps on pieces long enough to carry them.
    # Anchors mark BOTH ends of every piece: inside a piece the slope is exactly 1,
    # and the removed spans collapse between a piece end and the next piece start —
    # marking starts only would skew speech times earlier the further they sit into a piece.
    ramp = int(0.0015 * sr)
    out = array.array('h')
    remap = [(0.0, 0.0)]
    for a, b in pieces:
        seg = x[a:b]
        if len(seg) > 4 * ramp:
            for k in range(ramp):
                seg[k] = int(seg[k] * (k + 1) / ramp)
                seg[-1 - k] = int(seg[-1 - k] * (k + 1) / ramp)
        remap.append((a / sr, len(out) / sr))
        out.extend(seg)
        remap.append((b / sr, len(out) / sr))
    remap.append((n / sr, len(out) / sr))
    deduped = [remap[0]]
    for pt in remap[1:]:
        if pt != deduped[-1]:
            deduped.append(pt)
    return out.tobytes(), deduped


def remap_time(remap, t):
    """Piecewise-linear lookup over (src, dst) anchors — monotone by construction.

    @param {list[tuple[float, float]]} remap - anchors from compress_pauses, or None
    @param {float} t - source-time seconds
    @returns {float} destination-time seconds
    """
    if not remap:
        return t
    if t <= remap[0][0]:
        return remap[0][1] + (t - remap[0][0])
    for k in range(1, len(remap)):
        s0, d0 = remap[k - 1]
        s1, d1 = remap[k]
        if t <= s1:
            if s1 - s0 < 1e-9:
                return d1
            return d0 + (d1 - d0) * (t - s0) / (s1 - s0)
    s0, d0 = remap[-1]
    return d0 + (t - s0)


def validate_voice_name(name):
    """Voice files are direct children of vo/ — no paths or traversal."""
    if not isinstance(name, str) or not name.strip():
        raise ValueError('voice file name must be a non-empty string')
    if os.path.isabs(name) or '/' in name or '\\' in name or name in ('.', '..'):
        raise ValueError(f'voice file must be a file name inside vo/, not a path: {name}')


def trim_edges_with_lead(raw, thresh=500, pad_ms=60):
    """Trim edge silence from s16le/24kHz/mono PCM, keeping pad_ms of context at each edge.

    @param {bytes} raw - s16le/24kHz/mono PCM
    @param {float} thresh - absolute sample amplitude below which audio counts as silence
    @param {int} pad_ms - milliseconds kept before the first and after the last loud window
    @returns {tuple[bytes, float]} trimmed PCM and the source-time seconds removed from the front
    """
    smp = array.array('h'); smp.frombytes(raw)
    n = len(smp); win = 240
    def loud(i):
        return max(abs(x) for x in smp[i:i + win]) if i + win <= n else 0
    h = 0
    while h + win < n * 0.6 and loud(h) < thresh: h += win
    h = max(0, h - int(pad_ms * 24))
    tp = n - win
    while tp > n * 0.4 and loud(tp) < thresh: tp -= win
    tp = min(n, tp + win + int(pad_ms * 24))
    if tp - h < n // 3: return raw, 0.0
    out = array.array('h'); out.extend(smp[h:tp])
    return out.tobytes(), h / 24000


def trim_edges(raw, thresh=500, pad_ms=60):
    """Trim edge silence from s16le/24kHz/mono PCM; keep 60ms pads by default."""
    return trim_edges_with_lead(raw, thresh, pad_ms)[0]


def envelope_from_pcm(raw, buckets=30):
    """RMS envelope normalized for mouth openness, from s16le/24kHz/mono PCM."""
    smp = array.array('h'); smp.frombytes(raw)
    if not smp:
        return [0] * buckets
    w = max(1, len(smp) // buckets)
    return [
        min(1.0, (sum(s * s for s in smp[i * w:(i + 1) * w]) / max(1, len(smp[i * w:(i + 1) * w]))) ** .5 / 9000)
        for i in range(buckets)
    ]


def wave_peaks(raw, buckets=2048):
    """Fixed-resolution peak envelope for preview.html's timeline."""
    smp = array.array('h'); smp.frombytes(raw)
    n = len(smp)
    if not n: return []
    w = max(1, n // buckets)
    stride = max(1, w // 400)
    out = []
    for i in range(buckets):
        seg = smp[i * w:(i + 1) * w:stride]
        if not seg: break
        out.append(round(min(1.0, max(abs(x) for x in seg) / 32768), 2))
    return out

def talk_js_payload(talk):
    """Serialize TALK as classic-script JavaScript without allowing </script> breakout."""
    return 'const TALK=' + json.dumps(talk, ensure_ascii=False).replace('</', '<\\/') + ';\n'
