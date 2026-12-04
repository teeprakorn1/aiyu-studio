#!/usr/bin/env python3
"""make_bed.py — deterministic original corporate training-library bed.

The output is a seamless mono wav loop synthesized from integer-seeded oscillators and a
fixed periodic noise table. It uses no samples and no external music source.

Usage: py make_bed.py --out bed.wav [--seed 54850]
"""
import argparse
import hashlib
import math
import struct
import wave

DEFAULT_BPM = 92.0
BEATS_PER_CYCLE = 16
DEFAULT_CYCLES = 4
DEFAULT_SECONDS = DEFAULT_CYCLES * BEATS_PER_CYCLE * 60.0 / DEFAULT_BPM


def midi_hz(note):
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def env(x, attack=0.01, release=0.2):
    if x < 0:
        return 0.0
    if x < attack:
        return x / attack
    return math.exp(-x / release)


def noise_table(seed, n):
    """Deterministic periodic noise values in [-1,1), stable across Python processes."""
    out = []
    for i in range(n):
        h = hashlib.sha256(f'{seed}:{i}'.encode()).digest()
        out.append((int.from_bytes(h[:4], 'big') / 0x100000000) * 2 - 1)
    return out


def _cycle_dimensions(seconds, sr, bpm):
    if not math.isfinite(seconds) or seconds <= 0:
        raise ValueError('seconds must be finite and positive')
    if not isinstance(sr, int) or isinstance(sr, bool) or sr <= 0:
        raise ValueError('sample rate must be a positive integer')
    if not math.isfinite(bpm) or bpm <= 0:
        raise ValueError('bpm must be finite and positive')
    cycle_seconds = BEATS_PER_CYCLE * 60.0 / bpm
    cycles = round(seconds / cycle_seconds)
    if cycles < 1 or not math.isclose(seconds, cycles * cycle_seconds, rel_tol=0, abs_tol=1e-6):
        raise ValueError(
            f'seconds must be a positive multiple of a 4-bar cycle '
            f'({cycle_seconds:.6f}s at {bpm:g} BPM)'
        )
    cycle_samples = round(cycle_seconds * sr)
    if cycle_samples < 1:
        raise ValueError('sample rate is too low for one 4-bar cycle')
    return cycle_samples * cycles, cycle_samples


def synth_bed(seconds=DEFAULT_SECONDS, sr=44100, seed=54850, bpm=DEFAULT_BPM):
    """Return mono float samples for a warm corporate orientation-film loop."""
    total, cycle_samples = _cycle_dimensions(seconds, sr, bpm)
    beat_seconds = 60.0 / bpm
    cycle_seconds = cycle_samples / sr
    beat = cycle_samples / (sr * BEATS_PER_CYCLE)
    brush_noise = noise_table(seed, max(1, (cycle_samples + 11) // 12))
    hiss_noise = noise_table(seed + 3, max(1, (cycle_samples + 15) // 16))
    chords = [
        (53, 57, 60, 64),   # Fmaj7 — reassuring orientation-film opening
        (48, 52, 55, 59),   # Cmaj7
        (55, 58, 62, 65),   # Gm7
        (50, 53, 57, 60),   # Dm(add9)-ish lift back to the top
    ]
    roots = [41, 36, 43, 38]
    melody = [
        (0.0, 69, .62), (1.5, 72, .45), (2.5, 76, .55),
        (4.0, 74, .58), (5.5, 72, .42), (6.5, 69, .48),
        (8.0, 67, .55), (9.5, 70, .45), (10.5, 74, .58),
        (12.0, 72, .52), (13.5, 69, .42), (14.5, 65, .62),
    ]
    out = []
    for n in range(total):
        cycle_n = n % cycle_samples
        t = cycle_n / sr
        pos = cycle_n * BEATS_PER_CYCLE / cycle_samples
        bar = int(pos // 4) % len(chords)
        in_bar = pos % 4
        beat_phase = pos % 1
        v = 0.0

        # Soft electric-piano chord at the start of each bar; it clears before the next bar.
        chord = chords[bar]
        cx = in_bar * beat_seconds
        if cx < 3.55 * beat_seconds:
            for k, note in enumerate(chord):
                f = midi_hz(note)
                wobble = 1.0 + .0015 * math.sin(2 * math.pi * (4.1 + k * .07) * t)
                tone = (
                    math.sin(2 * math.pi * f * wobble * cx)
                    + .32 * math.sin(2 * math.pi * f * 2.003 * cx)
                    + .08 * math.sin(2 * math.pi * f * 3.01 * cx)
                )
                v += .055 * tone * env(cx, .025, .52) * (1 - .16 * k)

        # Round, polite bass: root on beat 1, fifth-ish pickup late in the bar.
        for bp, note, strength in ((0.0, roots[bar], 1.0), (2.5, roots[bar] + 7, .52)):
            x = (in_bar - bp) * beat_seconds
            if 0 <= x < .62 * beat_seconds:
                f = midi_hz(note)
                shape = math.sin(2 * math.pi * f * x) + .18 * math.sin(2 * math.pi * f * 2 * x)
                v += strength * .18 * math.tanh(1.5 * shape) * env(x, .012, .28)

        # Restrained training-film rhythm: soft kick, brushed offbeats, tiny rim click.
        for bp, strength in ((0.0, .34), (2.0, .25)):
            x = (in_bar - bp) * beat_seconds
            if 0 <= x < .16:
                f = 92 - 45 * min(1, x / .16)
                v += strength * math.sin(2 * math.pi * f * x) * env(x, .002, .09)
        for bp in (1.0, 3.0):
            x = (in_bar - bp) * beat_seconds
            if 0 <= x < .18:
                nz = brush_noise[(cycle_n // 12) % len(brush_noise)]
                hp = math.sin(2 * math.pi * 2350 * x) * .16
                v += (nz * .34 + hp) * .11 * env(x, .004, .12)
        if beat_phase < .08 and int(pos) % 4 in (1, 3):
            x = beat_phase * beat_seconds
            v += .07 * math.sin(2 * math.pi * 1480 * x) * env(x, .001, .035)

        # Sparse flute/bell melody, optimistic but intentionally institutional.
        for start, note, amp in melody:
            x = (pos - start) * beat_seconds
            if 0 <= x < .75 * beat_seconds:
                f = midi_hz(note)
                vib = 1 + .004 * math.sin(2 * math.pi * 5.2 * x)
                tone = math.sin(2 * math.pi * f * vib * x) + .18 * math.sin(2 * math.pi * f * 2 * x)
                v += amp * .052 * tone * env(x, .045, .34)

        # Very low tape hiss, periodic by construction.
        v += hiss_noise[(cycle_n // 16) % len(hiss_noise)] * .007
        out.append(max(-0.96, min(0.96, v * .74)))
    return out


def write_wav(path, samples, sr):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        frames = b''.join(struct.pack('<h', int(max(-1, min(1, x)) * 32767)) for x in samples)
        w.writeframes(frames)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--seconds', type=float, default=DEFAULT_SECONDS,
                    help='duration as a positive multiple of a 4-bar cycle')
    ap.add_argument('--sample-rate', type=int, default=44100)
    ap.add_argument('--seed', type=int, default=54850)
    ap.add_argument('--bpm', type=float, default=DEFAULT_BPM)
    args = ap.parse_args(argv)
    try:
        samples = synth_bed(args.seconds, args.sample_rate, args.seed, args.bpm)
    except ValueError as exc:
        ap.error(str(exc))
    write_wav(args.out, samples, args.sample_rate)
    print(f'wrote {args.out}: {len(samples) / args.sample_rate:.3f}s deterministic corporate-training loop')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
