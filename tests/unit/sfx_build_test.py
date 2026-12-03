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
        self.assertEqual(n, int(6.1 * SR))

    def test_empty_cues_produce_silent_wav(self):
        kept = build([], self.out())
        self.assertEqual(kept, 0)
        n, s = read_wav(self.out())
        self.assertEqual(n, int(6.0 * SR))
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
    def test_papercraft_recipes_sound_and_decay(self):
        # knock is a fast hit: loud at impact, silent well before 1 s
        build([[0.5, 'knock', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 0.5, 0.58), 1500, 'knock must hit hard')
        self.assertTrue(silent_in(snd, 1.2, 2.4), 'knock decays fast')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_bell_rings_longer_than_a_knock(self):
        build([[0.5, 'bell', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 0.5, 0.6), 800, 'bell must sound')
        self.assertGreater(peak_in(snd, 1.0, 1.4), 100, 'bell sustain must still ring at 0.5-0.9 s in')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_wind_is_a_multi_second_swell(self):
        build([[0.5, 'wind', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 1.5, 2.5), 300, 'wind must swell in the middle')
        self.assertTrue(silent_in(snd, 0.0, 0.4), 'wind must not start before the cue')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_every_recipe_renders_finite_audio(self):
        from engine.lib.sfx import RECIPES
        cues = [[0.2 + 0.4 * i, name, 1] for i, name in enumerate(RECIPES)]
        kept = build(cues, self.out())
        self.assertEqual(kept, len(cues))
        _, s = read_wav(self.out())
        # int16 output is finite by construction; assert the mix actually has energy
        self.assertGreater(max(abs(v) for v in s), 500)



    def test_negative_cue_time_raises_instead_of_wrapping(self):
        # negative indexing would write the cue into the buffer tail silently
        with self.assertRaises(ValueError):
            build([[-0.5, 'pop', 1]], self.out())

    def test_non_finite_or_negative_gain_raises(self):
        for bad in (float('nan'), float('inf'), -1.0):
            with self.assertRaises(ValueError, msg=f'gain={bad}'):
                build([[0.5, 'pop', bad]], self.out())

    def test_crickets_chirp_edges_are_click_free(self):
        # hard on/off gating snaps the 4-5 kHz carrier to full amplitude within one sample
        # at every chirp onset — a click train. The soft gates must spread those onsets.
        # Sample-to-sample jumps elsewhere are just the carrier's natural slew, so the
        # comparison has to look at the gate-onset moments themselves.
        import math
        from engine.lib.sfx import _crickets, _ff, SR

        def hard_reference(d=4.0):
            n = int(d * SR)
            out = [0.0] * n
            for v in range(4):
                f0, ph, slow, amp = 4200 + v * 330, (v * 1.7) % 6.28, 0.7 + v * 0.13, 0.5 - v * 0.09
                for i in range(n):
                    t = i / SR
                    chirp = 1.0 if math.sin(2 * math.pi * 28 * t + ph) > 0.3 else 0.0
                    gate = 1.0 if math.sin(2 * math.pi * slow * t + ph) > 0.2 else 0.0
                    out[i] += amp * math.sin(2 * math.pi * f0 * t) * chirp * gate
            return _ff(out, 'lowpass=f=9000')

        hard, soft = hard_reference(), _crickets()
        moments = [i for i in range(1, len(hard))
                   if math.sin(2 * math.pi * 28 * (i - 1) / SR) <= 0.3 < math.sin(2 * math.pi * 28 * i / SR)]

        def onset_jump(x, c, r=3):
            return max(abs(x[j] - x[j - 1]) for j in range(max(1, c - r), min(len(x), c + r)))

        jh = max(onset_jump(hard, m) for m in moments)
        js = max(onset_jump(soft, m) for m in moments)
        self.assertLess(js, jh * 0.8, f'gate onsets must be smoother than hard gating ({js:.3f} vs {jh:.3f})')

    def test_whoosh_block_seams_have_no_transients(self):
        from engine.lib.sfx import _whoosh
        x = _whoosh()
        n = len(x)
        jumps = [abs(x[i] - x[i - 1]) for i in range(1, n)]
        seam_jumps = [abs(x[k] - x[k - 1]) for k in range(2400, n, 2400) if k < n]
        # pre-fix the biggest seam jump equaled the entire signal peak — a full-scale click
        self.assertLess(max(seam_jumps), max(jumps), 'seams must not be the roughest region')


if __name__ == '__main__':
    unittest.main()


class TestEditorialRecipes(unittest.TestCase):
    def setUp(self):
        self._out = os.path.join(tempfile.mkdtemp(), 'sfx.wav')

    def out(self):
        return self._out

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_tapestop_sounds_then_halts(self):
        build([[0.5, 'tapestop', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 0.5, 0.7), 800, 'tapestop must sound while the tape is fast')
        self.assertTrue(silent_in(snd, 1.5, 2.2), 'tapestop ends inside its 0.7 s buffer')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_click_and_slap_are_short_transients(self):
        build([[0.5, 'click', 1], [1.5, 'slap', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 0.5, 0.53), 400, 'click must click')
        self.assertTrue(silent_in(snd, 0.65, 1.45), 'click decays almost instantly')
        self.assertGreater(peak_in(snd, 1.5, 1.58), 800, 'slap must hit')
        self.assertTrue(silent_in(snd, 1.85, 2.4), 'slap decays fast')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_sparkle_rings_in_the_high_band(self):
        build([[0.5, 'sparkle', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 0.5, 0.75), 400, 'sparkle must shimmer early')
        self.assertTrue(silent_in(snd, 1.4, 2.2), 'sparkle decay ends inside its buffer')


class TestAmbientBeds(unittest.TestCase):
    def setUp(self):
        self._out = os.path.join(tempfile.mkdtemp(), 'sfx.wav')

    def out(self):
        return self._out

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_rain_bed_covers_seconds_not_moments(self):
        build([[0.5, 'rain', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 2.0, 4.0), 600, 'rain must sustain for seconds')
        self.assertTrue(silent_in(snd, 0.0, 0.4), 'rain must not start before the cue')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_crickets_chirp_in_the_high_band(self):
        build([[0.5, 'crickets', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 1.0, 3.0), 400, 'crickets must sound through the bed')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_birds_scatter_chirps_and_go_quiet(self):
        build([[0.5, 'birds', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 0.6, 4.0), 200, 'bird chirps must land inside the bed')
        self.assertTrue(silent_in(snd, 5.0, 5.8), 'birds end inside their 4 s buffer')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_water_wobbles_but_never_dies_mid_bed(self):
        build([[0.5, 'water', 1]], self.out())
        _, snd = read_wav(self.out())
        self.assertGreater(peak_in(snd, 1.5, 3.5), 400, 'water must sustain')

    @unittest.skipUnless(has_ffmpeg(), 'ffmpeg not on PATH')
    def test_overlapping_bed_cues_all_survive(self):
        build([[0.0, 'rain', 1], [2.5, 'rain', 1], [5.0, 'rain', 1]], self.out())
        kept = build([[0.0, 'rain', 1], [2.5, 'rain', 1], [5.0, 'rain', 1]], self.out())
        self.assertEqual(kept, 3, 'ambient overlaps must not be eaten by dedup')
