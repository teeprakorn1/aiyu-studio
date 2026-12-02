"""Unit tests for engine/lib/sfx.py — deterministic procedural SFX synthesis into sfx.wav."""
import array
import os
import sys
import tempfile
import unittest
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..'))

from engine.lib.sfx import build, SR  # noqa: E402
from engine.lib.exec_path import find_executable  # noqa: E402


def read_wav(path):
    """Return (nframes, interleaved int16 samples) for a 48 kHz stereo 16-bit WAV."""
    with wave.open(path, 'rb') as w:
        assert w.getnchannels() == 2, 'sfx.wav must be stereo'
        assert w.getsampwidth() == 2, 'sfx.wav must be PCM16'
        assert w.getframerate() == SR, f'sfx.wav must be {SR} Hz'
        n = w.getnframes()
        raw = w.readframes(n)
    s = array.array('h')
    s.frombytes(raw)
    return n, s


def peak_in(samples, t0, t1):
    """Max absolute int16 amplitude across both channels in the [t0,t1) second window."""
    a, b = int(t0 * SR), min(len(samples) // 2, int(t1 * SR))
    return max((abs(v) for v in samples[2 * a:2 * b]), default=0)


def silent_in(samples, t0, t1):
    a, b = int(t0 * SR), min(len(samples) // 2, int(t1 * SR))
    return all(v == 0 for v in samples[2 * a:2 * b])


def has_ffmpeg():
    try:
        find_executable('ffmpeg')
        return True
    except FileNotFoundError:
        return False


class SfxBuildTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()

    def tearDown(self):
        for f in os.listdir(self.dir):
            os.remove(os.path.join(self.dir, f))
        os.rmdir(self.dir)

    def out(self, name='sfx.wav'):
        return os.path.join(self.dir, name)

    def test_wav_format_and_duration(self):
        # last cue at 0.1 s -> buffer is int((0.1 + 2.0) * SR) frames
        kept = build([[0.1, 'pop', 1]], self.out())
        self.assertEqual(kept, 1)
        n, _ = read_wav(self.out())
        self.assertEqual(n, int(2.1 * SR))

    def test_empty_cues_produce_silent_wav(self):
        kept = build([], self.out())
        self.assertEqual(kept, 0)
        n, s = read_wav(self.out())
        self.assertEqual(n, int(2.0 * SR))
        self.assertTrue(silent_in(s, 0, n / SR))

    def test_silence_before_first_cue_and_after_recipe_decay(self):
        build([[1.0, 'pop', 1]], self.out())
        _, s = read_wav(self.out())
        self.assertTrue(silent_in(s, 0.0, 0.9), 'must be silent before the cue')
        self.assertTrue(silent_in(s, 1.5, 2.9), 'must be silent after the recipe decays')
        self.assertGreater(peak_in(s, 1.0, 1.15), 1000, 'cue must actually sound')

    def test_multiple_cues_land_at_their_times(self):
        build([[0.5, 'tick', 1], [2.0, 'tick', 1]], self.out())
        _, s = read_wav(self.out())
        self.assertGreater(peak_in(s, 0.5, 0.56), 500)
        self.assertGreater(peak_in(s, 2.0, 2.06), 500)
        self.assertTrue(silent_in(s, 0.8, 1.9), 'gap between cues must stay silent')

    def test_gain_scales_cue_loudness(self):
        build([[0.5, 'pop', 1.0]], self.out('loud.wav'))
        build([[0.5, 'pop', 0.5]], self.out('quiet.wav'))
        _, loud = read_wav(self.out('loud.wav'))
        _, quiet = read_wav(self.out('quiet.wav'))
        lp, qp = peak_in(loud, 0.5, 0.62), peak_in(quiet, 0.5, 0.62)
        self.assertGreater(lp, 0)
        self.assertAlmostEqual(qp / lp, 0.5, delta=0.05)

    def test_dedup_drops_spam_but_keeps_spaced_cues(self):
        # blip dedups inside 0.09 s; pop has no dedup window
        kept = build([[1.0, 'blip', 1], [1.05, 'blip', 1], [1.0, 'pop', 1], [1.05, 'pop', 1]], self.out())
        self.assertEqual(kept, 3)  # first blip + both pops; second blip dropped

    def test_unknown_name_falls_back_to_pop(self):
        kept = build([[0.5, 'bogus-name', 1]], self.out())
        self.assertEqual(kept, 1)
        _, s = read_wav(self.out())
        self.assertGreater(peak_in(s, 0.5, 0.62), 500)

    def test_byte_identical_rebuild(self):
        cues = [[0.3, 'stamp', 0.8], [1.2, 'whoosh', 1], [2.0, 'blip', 0.5]]
        build(cues, self.out('a.wav'))
        build(cues, self.out('b.wav'))
        with open(self.out('a.wav'), 'rb') as f:
            a = f.read()
        with open(self.out('b.wav'), 'rb') as f:
            b = f.read()
        self.assertEqual(a, b, 'same cues must produce a bit-identical sfx.wav')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_every_recipe_renders_finite_audio(self):
        from engine.lib.sfx import RECIPES
        cues = [[0.2 + 0.4 * i, name, 1] for i, name in enumerate(RECIPES)]
        kept = build(cues, self.out())
        self.assertEqual(kept, len(cues))
        _, s = read_wav(self.out())
        # int16 output is finite by construction; assert the mix actually has energy
        self.assertGreater(max(abs(v) for v in s), 500)


if __name__ == '__main__':
    unittest.main()
