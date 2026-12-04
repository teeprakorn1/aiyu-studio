# mix_studio_test.py — unit tests for pure audio/parsing/timeline helpers in engine/lib
import array, unittest, os, math, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..'))

from engine.lib.mix_audio import (
    wave_peaks, trim_edges, trim_edges_with_lead, envelope_from_pcm, compress_pauses, remap_time,
    parse_dialogue_text, validate_segments, validate_settings, validate_voice_name, talk_js_payload,
)
from engine.lib.timeline import apply_wordtimes, plan_timeline


def pcm_sine(seconds, amp=12000, freq=440.0, rate=24000):
    n = int(seconds * rate)
    smp = array.array('h', (int(amp * math.sin(2 * math.pi * freq * i / rate)) for i in range(n)))
    return smp.tobytes()


def pcm_silence(seconds, rate=24000):
    return b'\x00' * int(seconds * rate) * 2


class WavePeaksTest(unittest.TestCase):
    def test_bucket_count_and_range(self):
        out = wave_peaks(pcm_sine(2.0), buckets=2048)
        self.assertEqual(len(out), 2048)
        self.assertTrue(all(0 <= x <= 1 for x in out))

    def test_silence_is_zero(self):
        out = wave_peaks(pcm_silence(1.0), buckets=64)
        self.assertTrue(all(x == 0 for x in out))

    def test_loud_signal_peaks_higher_than_quiet(self):
        loud = max(wave_peaks(pcm_sine(1.0, amp=20000), buckets=64))
        quiet = max(wave_peaks(pcm_sine(1.0, amp=2000), buckets=64))
        self.assertGreater(loud, quiet)

    def test_empty_input(self):
        self.assertEqual(wave_peaks(b''), [])


class TrimEdgesTest(unittest.TestCase):
    def test_trims_leading_and_trailing_silence(self):
        raw = pcm_silence(0.5) + pcm_sine(1.0) + pcm_silence(0.5)
        out = trim_edges(raw)
        self.assertLess(len(out), len(raw) * 0.75)
        self.assertGreater(len(out), 48000 * 0.8)

    def test_pure_silence_returns_untrimmed(self):
        raw = pcm_silence(1.0)
        out = trim_edges(raw)
        self.assertEqual(len(out), len(raw))

    def test_reports_leading_lead_seconds(self):
        out, lead = trim_edges_with_lead(pcm_silence(1.0) + pcm_sine(1.0) + pcm_silence(0.5))
        self.assertAlmostEqual(lead, 0.94, delta=0.01)
        self.assertEqual(len(out) % 2, 0)


class EnvelopeTest(unittest.TestCase):
    def test_envelope_shape_and_range(self):
        out = envelope_from_pcm(pcm_sine(1.0))
        self.assertEqual(len(out), 30)
        self.assertTrue(all(0 <= x <= 1 for x in out))
        self.assertGreater(max(out), 0)

    def test_empty_envelope_is_zero(self):
        self.assertEqual(envelope_from_pcm(b''), [0] * 30)


class DialogueValidationTest(unittest.TestCase):
    def test_valid_dialogue_parses_in_order(self):
        lines = parse_dialogue_text('0|M|hello\n1|G|world\n')
        self.assertEqual([x['i'] for x in lines], [0, 1])
        self.assertEqual(lines[1]['spk'], 'G')

    def test_empty_dialogue_is_clear_error(self):
        with self.assertRaisesRegex(ValueError, 'empty'):
            parse_dialogue_text('\n  \n')

    def test_malformed_row_has_line_number(self):
        with self.assertRaisesRegex(ValueError, 'line 2'):
            parse_dialogue_text('0|M|ok\nbroken\n')

    def test_nonsequential_indexes_rejected(self):
        with self.assertRaisesRegex(ValueError, '0..1'):
            parse_dialogue_text('0|M|ok\n2|M|bad\n')

    def test_speaker_must_be_one_letter_or_digit(self):
        for bad in ['ab', '/', '.']:
            with self.assertRaisesRegex(ValueError, 'speaker'):
                parse_dialogue_text(f'0|{bad}|hello\n')
        self.assertEqual(parse_dialogue_text('0|1|x\n')[0]['spk'], '1')
        self.assertEqual(parse_dialogue_text('0|ก|x\n')[0]['spk'], 'ก')


class SegmentValidationTest(unittest.TestCase):
    def test_valid_segments_normalize_to_tuples(self):
        out = validate_segments([['a.wav', 0, 1], ['b.wav', 2, 2]], 3)
        self.assertEqual(out, [('a.wav', 0, 1), ('b.wav', 2, 2)])

    def test_optional_segment_hold_is_validated_and_normalized(self):
        out = validate_segments([['a.wav', 0, 0, 1.25], ['b.wav', 1, 1]], 2)
        self.assertEqual(out[0], ('a.wav', 0, 0, 1.25))
        self.assertEqual(out[1], ('b.wav', 1, 1))
        for bad in [-0.1, 5.1, 'long', True]:
            with self.assertRaises(ValueError, msg=bad):
                validate_segments([['a.wav', 0, 0, bad], ['b.wav', 1, 1]], 2)

    def test_gap_or_overlap_rejected(self):
        with self.assertRaisesRegex(ValueError, 'cover'):
            validate_segments([['a.wav', 0, 0]], 2)
        with self.assertRaisesRegex(ValueError, 'cover'):
            validate_segments([['a.wav', 0, 1], ['b.wav', 1, 2]], 3)

    def test_voice_path_traversal_rejected(self):
        for bad in ['../x.wav', 'dir/x.wav', 'dir\\x.wav', '/tmp/x.wav']:
            with self.assertRaises(ValueError, msg=bad):
                validate_voice_name(bad)


class SettingsValidationTest(unittest.TestCase):
    def test_defaults_match_existing_mix_behavior(self):
        st = validate_settings({})
        self.assertEqual(st, {'gap': 0.15, 'tempo': 1.15, 'trimThresh': 500.0, 'lineGap': 0.06, 'tighten': None})

    def test_invalid_numeric_values_rejected(self):
        for key, value in [('tempo', 0.1), ('tempo', 'fast'), ('gap', -1), ('lineGap', True)]:
            with self.assertRaises(ValueError, msg=f'{key}={value}'):
                validate_settings({key: value})


class TimelineTest(unittest.TestCase):
    SETTINGS = {'gap': 2.0, 'tempo': 1.0, 'trimThresh': 500.0, 'lineGap': 0.06}
    LINES = parse_dialogue_text('0|M|one\n1|M|two\n2|H|three\n3|H|four\n')
    SEGMENTS = [('a.wav', 0, 1), ('b.wav', 2, 3)]

    def test_gap_is_only_between_segments(self):
        clips = [(pcm_sine(1.0), 0.0, None), (pcm_sine(2.0), 0.0, None)]
        plan = plan_timeline(self.LINES, self.SEGMENTS, self.SETTINGS, clips)
        self.assertEqual(len(plan['narration']), 48000 + 96000 + 96000)
        self.assertAlmostEqual(plan['talk_lines'][2]['t0'], 3.0, places=2)
        self.assertAlmostEqual(plan['t_end'], 5.0, places=2)

    def test_segment_hold_extends_exposure_and_narration_before_the_next_segment(self):
        segments = [('a.wav', 0, 1, 1.5), ('b.wav', 2, 3)]
        clips = [(pcm_sine(1.0), 0.0, None), (pcm_sine(2.0), 0.0, None)]
        plan = plan_timeline(self.LINES, segments, self.SETTINGS, clips)
        self.assertEqual(len(plan['narration']), 48000 + 72000 + 96000 + 96000)
        self.assertAlmostEqual(plan['talk_lines'][2]['t0'], 4.5, places=2)
        self.assertAlmostEqual(plan['t_end'], 6.5, places=2)

    def test_stub_timing_has_no_audio(self):
        plan = plan_timeline(self.LINES, self.SEGMENTS, self.SETTINGS)
        self.assertIsNone(plan['narration'])
        self.assertEqual(len(plan['talk_lines']), 4)
        self.assertTrue(all(sum(l['env']) == 0 for l in plan['talk_lines']))

    def test_stub_timing_scales_with_tempo(self):
        slow = plan_timeline(self.LINES, self.SEGMENTS, {**self.SETTINGS, 'tempo': 1.0})
        fast = plan_timeline(self.LINES, self.SEGMENTS, {**self.SETTINGS, 'tempo': 2.0})
        self.assertAlmostEqual(slow['t_end'], 3.2, places=2)
        self.assertAlmostEqual(fast['t_end'], 2.6, places=2)

    def test_word_times_follow_trimmed_audio(self):
        lines = [{'i': 0, 'spk': 'M', 't0': 0.0, 'dur': 2.0, 'txt': 'hello', 'env': [0] * 30}]
        n = apply_wordtimes(lines, [(0, 0, 0.0, 0.94, None)], {'0': [['hello', 1.0, 1.5]]}, 1.0)
        self.assertEqual(n, 1)
        self.assertAlmostEqual(lines[0]['words'][0]['t0'], 0.06, places=2)

    def test_word_times_reject_malformed_rows(self):
        lines = [{'i': 0, 'spk': 'M', 't0': 0.0, 'dur': 2.0, 'txt': 'x', 'env': [0] * 30}]
        with self.assertRaisesRegex(ValueError, 'malformed'):
            apply_wordtimes(lines, [(0, 0, 0.0, 0.0)], {'0': [['x', 'a', 1]]}, 1.0)

    def test_word_times_keyed_by_segment_first_line_cover_all_lines(self):
        lines = [
            {'i': 0, 'spk': 'M', 't0': 0.0, 'dur': 1.0, 'txt': 'one', 'env': [0] * 30},
            {'i': 1, 'spk': 'M', 't0': 1.0, 'dur': 1.0, 'txt': 'two', 'env': [0] * 30},
        ]
        n = apply_wordtimes(lines, [(0, 1, 0.0, 0.0, None)], {'0': [['one', 0.0, 0.4], ['two', 1.1, 1.5]]}, 1.0)
        self.assertEqual(n, 2)
        self.assertEqual(lines[0]['words'][0]['w'], 'one')
        self.assertEqual(lines[1]['words'][0]['w'], 'two')

    def test_word_times_reject_interior_keys_in_grouped_segments(self):
        lines = [
            {'i': 0, 'spk': 'M', 't0': 0.0, 'dur': 1.0, 'txt': 'one', 'env': [0] * 30},
            {'i': 1, 'spk': 'M', 't0': 1.0, 'dur': 1.0, 'txt': 'two', 'env': [0] * 30},
        ]
        with self.assertRaisesRegex(ValueError, 'segment first line 0'):
            apply_wordtimes(lines, [(0, 1, 0.0, 0.0, None)], {'1': [['two', 1.1, 1.5]]}, 1.0)


class TalkJsPayloadTest(unittest.TestCase):
    def test_script_close_sequence_is_escaped_but_json_remains_parseable(self):
        import json
        payload = talk_js_payload({'dur': 1, 'lines': [{'txt': 'x</script><script>alert(1)</script>'}]})
        self.assertNotIn('</script>', payload)
        body = payload.removeprefix('const TALK=').removesuffix(';\n')
        self.assertEqual(json.loads(body)['lines'][0]['txt'], 'x</script><script>alert(1)</script>')


class MixStudioCliIntegrationTest(unittest.TestCase):
    def test_stub_output_uses_safe_serialized_payload(self):
        import json, subprocess, tempfile
        from pathlib import Path
        root = Path(HERE).resolve().parents[1]
        with tempfile.TemporaryDirectory() as td:
            story = Path(td) / 'story'
            story.mkdir()
            (story / 'dialogue.txt').write_text('0|M|safe </script><script>alert(1)</script> text\n', encoding='utf-8')
            (story / 'segments.json').write_text('{"segments":[["missing.wav",0,0]]}', encoding='utf-8')
            cp = subprocess.run(
                [sys.executable, str(root / 'engine' / 'mix-studio.py'), '--stub'],
                cwd=td, capture_output=True, text=True
            )
            self.assertEqual(cp.returncode, 0, cp.stdout + cp.stderr)
            payload = (Path(td) / 'talk.js').read_text(encoding='utf-8')
            self.assertNotIn('</script>', payload)
            body = payload.removeprefix('const TALK=').removesuffix('\n').removesuffix(';')
            self.assertEqual(json.loads(body)['lines'][0]['txt'], 'safe </script><script>alert(1)</script> text')


class TightenTest(unittest.TestCase):
    """compress_pauses shortens silence runs inside a clip and remap_time warps source times."""

    def test_short_pause_compresses_to_gap(self):
        clip = pcm_sine(1.0) + pcm_silence(0.5) + pcm_sine(1.0)
        out, remap = compress_pauses(clip, gap=0.17, long=0.30, long_if=0.6, min_silence=0.15, thresh=500)
        dur = len(out) / 2 / 24000
        self.assertAlmostEqual(dur, 2.17, delta=0.05, msg='two seconds of speech plus the 0.17 s compressed pause')

    def test_long_pause_keeps_breathing_room(self):
        clip = pcm_sine(1.0) + pcm_silence(1.5) + pcm_sine(1.0)
        out, _ = compress_pauses(clip)
        self.assertAlmostEqual(len(out) / 2 / 24000, 2.30, delta=0.05, msg='a 1.5 s chapter-break pause becomes 0.30 s, not 0.17 s')

    def test_short_unchanged_and_tiny_input_is_identity(self):
        clip = pcm_sine(1.0) + pcm_silence(0.1) + pcm_sine(1.0)
        out, remap = compress_pauses(clip)
        self.assertEqual(out, clip, 'a pause shorter than min_silence stays untouched')
        self.assertEqual(remap, [(0.0, 0.0)])

    def test_remap_is_monotone_and_anchors_exact(self):
        clip = pcm_sine(1.0) + pcm_silence(1.0) + pcm_sine(1.0)
        _, remap = compress_pauses(clip)
        srcs = [a for a, _ in remap]
        dsts = [b for _, b in remap]
        self.assertEqual(srcs, sorted(srcs))
        self.assertEqual(dsts, sorted(dsts))
        for a, b in remap:
            self.assertAlmostEqual(remap_time(remap, a), b, places=6, msg='every anchor maps exactly')

    def test_remap_time_handles_none_and_edges(self):
        self.assertEqual(remap_time(None, 3.5), 3.5)
        remap = [(0.0, 0.0), (1.0, 1.0), (2.0, 1.17)]
        self.assertAlmostEqual(remap_time(remap, 1.5), 1.085, places=3, msg='linear across the compressed span')

    def test_speech_times_before_the_pause_map_exactly(self):
        # regression: anchors at piece starts only made the in-piece slope != 1,
        # so a word at source t=0.5 inside the first speech chunk warped to ~0.42
        clip = pcm_sine(1.0) + pcm_silence(0.5) + pcm_sine(1.0)
        _, remap = compress_pauses(clip)
        self.assertAlmostEqual(remap_time(remap, 0.5), 0.5, places=3,
                               msg='speech before the pause is unmoved — slope inside a piece must be exactly 1')
        self.assertAlmostEqual(remap_time(remap, 0.99), 0.99, places=3,
                               msg='the end of the first speech chunk is still exact')

    def test_word_times_warp_through_compression(self):
        # speech 1 s, pause compressed 0.5 -> 0.17 s, then a word 0.3 s into the second chunk
        clip = pcm_sine(1.0) + pcm_silence(0.5) + pcm_sine(1.0)
        _, remap = compress_pauses(clip)
        lines = [{'i': 0, 'spk': 'A', 't0': 0.0, 'dur': 3.0, 'txt': 'x', 'env': []}]
        windows = [(0, 0, 0.0, 0.0, remap)]
        n = apply_wordtimes(lines, windows, {'0': [['w', 1.8, 2.1]]}, 1.0)
        self.assertEqual(n, 1)
        w = lines[0]['words'][0]
        # source 1.8 s = 1.0 speech + 0.5 pause + 0.3 into the second chunk;
        # compressed: 1.0 + 0.17 + 0.3 = 1.47 at tempo 1
        self.assertAlmostEqual(w['t0'], 1.47, delta=0.02, msg='word after the pause shifts earlier by the removed silence')

    def test_tighten_settings_validation(self):
        st = validate_settings({'tighten': {}})
        self.assertEqual(st['tighten'], {'gap': 0.17, 'long': 0.3, 'longIf': 0.6, 'minSilence': 0.15})
        with self.assertRaises(ValueError):
            validate_settings({'tighten': {'long': 0.1}})  # long < gap
        with self.assertRaises(ValueError):
            validate_settings({'tighten': True})


if __name__ == '__main__':
    unittest.main()
