/**
 * @file sfx.test.mjs — unit tests for core/sfx.js declarative cue registry.
 * Cues key off dialogue line/word indices and resolve against talk.js (stubbed as globalThis.TALK);
 * sfxCues() must be deterministic and loud about bad declarations.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

// fresh module state per test — the cue registry accumulates inside the IIFE
const load = () => loadScripts(['core/base.js', 'core/motion.js', 'core/sfx.js'], ['sfxCue', 'sfxWord', 'sfxCues']);

// minimal talk.js line shape: { t0, dur, words?: [{w,t0,t1}] } — word t0 is absolute seconds
const LINES = [
  { t0: 0.0, dur: 2.0 },
  { t0: 2.5, dur: 3.0, words: [{ w: 'สำคัญ', t0: 3.0, t1: 3.4 }, { w: 'มาก', t0: 3.5, t1: 3.8 }] },
  { t0: 6.0, dur: 1.5 },
];

test('sfxCue validates name, line, offset, gain', () => {
  const { sfxCue } = load();
  assert.throws(() => sfxCue('', 0), /name must be a non-empty string/);
  assert.throws(() => sfxCue('pop', -1), /line must be a non-negative integer/);
  assert.throws(() => sfxCue('pop', 0.5), /line must be a non-negative integer/);
  assert.throws(() => sfxCue('pop', 0, { offset: NaN }), /offset must be finite/);
  assert.throws(() => sfxCue('pop', 0, { gain: -1 }), /gain must be a finite number >= 0/);
  assert.throws(() => sfxCue('pop', 0, { gain: Infinity }), /gain must be a finite number >= 0/);
});

test('sfxWord validates the needle', () => {
  const { sfxWord } = load();
  assert.throws(() => sfxWord('tick', 0, ''), /word must be a non-empty string/);
  assert.throws(() => sfxWord('tick', 0), /word must be a non-empty string/);
});

test('sfxCues resolves line-anchored cues to absolute times', () => {
  globalThis.TALK = { lines: LINES };
  const { sfxCue, sfxCues } = load();
  sfxCue('stamp', 1);
  sfxCue('paper', 2, { offset: 0.4 });
  sfxCue('pop', 0, { offset: -1 }); // clamps to 0
  assert.deepEqual(sfxCues(), [
    [0, 'pop', 1],
    [2.5, 'stamp', 1],
    [6.4, 'paper', 1],
  ]);
});

test('sfxWord resolves to the spoken moment via wordT fuzzy matching', () => {
  globalThis.TALK = { lines: LINES };
  const { sfxWord, sfxCues } = load();
  sfxWord('tick', 1, 'สำคัญ');
  sfxWord('tick', 1, 'คัญ'); // subword needle still matches (Thai tolerance)
  assert.deepEqual(sfxCues(), [[3.0, 'tick', 1], [3.0, 'tick', 1]]);
});

test('sfxCues sorts by absolute time regardless of declaration order', () => {
  globalThis.TALK = { lines: LINES };
  const { sfxCue, sfxCues } = load();
  sfxCue('late', 2);
  sfxCue('early', 0);
  sfxCue('mid', 1, { offset: 0.25 });
  assert.deepEqual(sfxCues().map(c => c[1]), ['early', 'mid', 'late']);
});

test('sfxCues carries gain through unchanged', () => {
  globalThis.TALK = { lines: LINES };
  const { sfxCue, sfxCues } = load();
  sfxCue('impact', 0, { gain: 0.5 });
  assert.deepEqual(sfxCues(), [[0, 'impact', 0.5]]);
});

test('sfxCues is deterministic — same declarations, same output', () => {
  globalThis.TALK = { lines: LINES };
  const { sfxCue, sfxWord, sfxCues } = load();
  sfxWord('whoosh', 1, 'มาก');
  sfxCue('stamp', 0, { offset: 0.5, gain: 0.8 });
  const a = JSON.stringify(sfxCues());
  const b = JSON.stringify(sfxCues());
  assert.equal(a, b);
  assert.deepEqual(JSON.parse(a), [[0.5, 'stamp', 0.8], [3.5, 'whoosh', 1]]);
});

test('sfxCues throws loudly on out-of-range line and unmatched word', () => {
  globalThis.TALK = { lines: LINES };
  const { sfxCue, sfxWord, sfxCues } = load();
  sfxCue('pop', 99);
  assert.throws(() => sfxCues(), /line 99 out of range/);

  const fresh = load();
  fresh.sfxWord('tick', 0, 'ไม่มีคำนี้'); // line 0 has no words at all
  assert.throws(() => fresh.sfxCues(), /not found in line 0/);
});

test('sfxWord falls back error only when word timing exists but needle misses', () => {
  globalThis.TALK = { lines: [
    { t0: 0, dur: 1 },                                     // no words -> unmatched error
    { t0: 2, dur: 1, words: [{ w: 'hello', t0: 2.1, t1: 2.4 }] },
  ] };
  const { sfxWord, sfxCues } = load();
  sfxWord('tick', 1, 'missing');
  assert.throws(() => sfxCues(), /word 'missing' not found in line 1/);
});
