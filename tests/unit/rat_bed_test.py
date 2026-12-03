"""Determinism and shape tests for the rat-prime-minister bed generator."""
import importlib.util
import os
import unittest


def load_bed():
    path = os.path.join(os.path.dirname(__file__), '..', '..', 'examples', 'active', 'rat-prime-minister', 'tools', 'make_bed.py')
    spec = importlib.util.spec_from_file_location('rat_make_bed', os.path.abspath(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class RatBedTest(unittest.TestCase):
    cycle_seconds = 16 * 60 / 105

    def test_deterministic_for_same_seed(self):
        mod = load_bed()
        samples = mod.synth_bed(self.cycle_seconds, 8000, 42)
        self.assertEqual(samples, mod.synth_bed(self.cycle_seconds, 8000, 42))

    def test_seed_changes_music(self):
        mod = load_bed()
        self.assertNotEqual(
            mod.synth_bed(self.cycle_seconds, 8000, 42),
            mod.synth_bed(self.cycle_seconds, 8000, 43),
        )

    def test_shape_and_no_clipping(self):
        mod = load_bed()
        samples = mod.synth_bed(self.cycle_seconds, 8000, 54850)
        self.assertEqual(len(samples), round(self.cycle_seconds * 8000))
        self.assertTrue(any(abs(x) > .05 for x in samples), 'bed must not be silence')
        self.assertTrue(all(abs(x) <= .96 for x in samples), 'bed must not clip')

    def test_full_cycles_repeat_exactly_and_have_a_small_loop_seam(self):
        mod = load_bed()
        one_cycle = mod.synth_bed(self.cycle_seconds, 8000, 54850)
        two_cycles = mod.synth_bed(self.cycle_seconds * 2, 8000, 54850)
        self.assertEqual(two_cycles, one_cycle * 2)
        self.assertLessEqual(abs(one_cycle[0] - one_cycle[-1]), .03)

    def test_rejects_non_loop_duration_and_invalid_bpm(self):
        mod = load_bed()
        with self.assertRaisesRegex(ValueError, 'multiple of a 4-bar cycle'):
            mod.synth_bed(16, 8000)
        with self.assertRaisesRegex(ValueError, 'bpm must be finite and positive'):
            mod.synth_bed(self.cycle_seconds, 8000, bpm=0)


if __name__ == '__main__':
    unittest.main()
