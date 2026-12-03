#!/usr/bin/env python3
"""make_bed.py — deterministic original broken-march music bed for rat-prime-minister.

The output is a seamless mono wav loop synthesized from integer-seeded oscillators and a
fixed periodic noise table. It uses no samples and no external music source.

Usage: py make_bed.py --out bed.wav [--seed 54850]
"""
import argparse
import hashlib
import math
import struct
import wave

DEFAULT_BPM = 105.0
BEATS_PER_CYCLE = 16
DEFAULT_CYCLES = 2
DEFAULT_SECONDS = DEFAULT_CYCLES * BEATS_PER_CYCLE * 60.0 / DEFAULT_BPM


def midi_hz(note):
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def env(x, attack=0.008, release=0.16):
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
    """Return mono float samples for a wonky paper-parliament march loop.

    The march is intentionally unstable: a straight kick/snare frame is undermined by
    missing eighth notes, late woodblocks, bent little brass stabs, and a bassline that
    occasionally steps into the wrong hole. Duration must contain whole four-bar cycles,
    so every repeated loop starts at the same musical and noise phase.
    """
    total, cycle_samples = _cycle_dimensions(seconds, sr, bpm)
    beat = cycle_samples / (sr * BEATS_PER_CYCLE)
    eighth = beat / 2
    snare_noise = noise_table(seed, max(1, (cycle_samples + 7) // 8))
    hiss_noise = noise_table(seed + 1, max(1, (cycle_samples + 15) // 16))
    out = []
    # F minor-ish, with a bassline that keeps stepping into the wrong hole.
    chords = [(53, 56, 60), (51, 56, 60), (50, 53, 58), (53, 56, 60)]
    bassline = [29, 29, 32, 29, 27, 29, 34, 32, 29, 0, 29, 31, 27, 26, 27, 0]
    for n in range(total):
        cycle_n = n % cycle_samples
        pos = cycle_n * BEATS_PER_CYCLE / cycle_samples
        bar = int(pos // 4) % len(chords)
        eighth_pos = pos * 2
        epos = int(eighth_pos)
        in_e = eighth_pos - epos
        v = 0.0

        # Crooked kick: beats 1 and 3, plus an apologetic thump in alternating bars.
        for bp, strength in ((0.0, 1.0), (2.0, 0.82), (3.72 if int(pos // 4) % 2 else 99.0, 0.55)):
            x = pos % 4 - bp
            if 0 <= x < .22:
                f = 88 - 42 * min(1, x / .22)
                v += strength * .48 * math.sin(2 * math.pi * f * x * beat) * env(x * beat, .002, .11)

        # Paper-snare noise on 2 and 4, deliberately dry and thin.
        for bp in (1.0, 3.0):
            x = pos % 4 - bp
            if 0 <= x < .12:
                nz = snare_noise[(cycle_n // 8) % len(snare_noise)]
                hp = math.sin(2 * math.pi * 1800 * x * beat) * .25
                v += (nz * .48 + hp) * .22 * env(x * beat, .001, .07)

        # Woodblock/pencil ticks stumble through the offbeats; every fourth bar drops one.
        slot = epos % 8
        if slot in (1, 3, 5, 7) and not (int(pos // 4) % 4 == 3 and slot == 5):
            x = in_e * eighth
            v += .22 * math.sin(2 * math.pi * 1180 * x) * env(x, .001, .035)

        # Wrong-hole bassline: some slots are rests; one is a semitone too low on purpose.
        bi = epos % len(bassline)
        note = bassline[bi]
        if note and in_e < .72:
            f = midi_hz(note)
            x = in_e * eighth
            shape = math.tanh(2.2 * math.sin(2 * math.pi * f * x) + .45 * math.sin(2 * math.pi * f * 2.01 * x))
            v += .25 * shape * env(x, .006, .18)

        # Tiny bent brass stab at the start of each chord, decaying before the loop edge.
        bx = (pos % 4) * beat
        if bx < .55:
            chord = chords[bar]
            for k, note in enumerate(chord):
                bend = 1 + .008 * math.sin(2 * math.pi * (1.7 + k * .13) * bx)
                f = midi_hz(note) * bend
                tone = math.sin(2 * math.pi * f * bx) + .38 * math.sin(2 * math.pi * f * 2 * bx)
                v += .075 * tone * env(bx, .018, .34)

        # Craft-table hiss, periodic by construction.
        v += hiss_noise[(cycle_n // 16) % len(hiss_noise)] * .012
        out.append(max(-0.96, min(0.96, v * .78)))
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
    ap.add_argument(
        '--seconds',
        type=float,
        default=DEFAULT_SECONDS,
        help='duration as a positive multiple of a 4-bar cycle (default: two cycles)',
    )
    ap.add_argument('--sample-rate', type=int, default=44100)
    ap.add_argument('--seed', type=int, default=54850)
    ap.add_argument('--bpm', type=float, default=DEFAULT_BPM)
    args = ap.parse_args(argv)
    try:
        samples = synth_bed(args.seconds, args.sample_rate, args.seed, args.bpm)
    except ValueError as exc:
        ap.error(str(exc))
    write_wav(args.out, samples, args.sample_rate)
    print(f'wrote {args.out}: {len(samples) / args.sample_rate:.3f}s deterministic broken-march loop')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
