/**
 * @file tests/unit/tracks.test.mjs — keyframe compiler: boundaries, duplicates, ordering,
 * out-of-range clamping, value shapes, talk.js anchors, repeated evaluation determinism.
 * Run: node --test tests/unit/tracks.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

// base.js freezes L from TALK at load time exactly like the browser — set TALK before loading
globalThis.TALK = { lines: [
  { t0: 0, dur: 2, txt: 'line zero', words: [{ w: 'alpha', t0: 0.4, dur: 0.5 }, { w: 'beta', t0: 1.2, dur: 0.5 }] },
  { t0: 2, dur: 3, txt: 'line one', words: [{ w: 'gamma', t0: 2.5, dur: 0.5 }] },
  { t0: 5, dur: 2, txt: 'line two' },
] };

const { atLine, atWord, mixVal, track } = loadScripts(['core/base.js', 'core/tracks.js'], ['atLine', 'atWord', 'mixVal', 'track']);

test('atLine resolves line start/end/fraction from talk.js only', () => {
  assert.equal(atLine(1), 2);
  assert.equal(atLine(1, 1), 5);
  assert.equal(atLine(1, 0.5), 3.5);
  assert.throws(() => atLine(99), /no talk.js line/);
});

test('atWord resolves exact and substring word times; falls back to line start', () => {
  assert.equal(atWord(0, 'alpha'), 0.4);
  assert.equal(atWord(0, 'alph'), 0.4, 'substring link');
  assert.equal(atWord(0, 1), 1.2, 'index form');
  assert.equal(atWord(2, 'anything'), 5, 'no word timings → line start, never invented seconds');
});

test('endpoint behavior: first value before, last value after', () => {
  const ev = track([{ at: 2, v: 10 }, { at: 5, v: 20 }]);
  assert.equal(ev(0), 10);
  assert.equal(ev(2), 10);
  assert.equal(ev(5), 20);
  assert.equal(ev(99), 20);
});

test('linear interpolation mid-segment', () => {
  const ev = track([{ at: 0, v: 0 }, { at: 4, v: 100 }]);
  assert.equal(ev(2), 50);
});

test('duplicate keys: later authoring order wins (step semantics)', () => {
  const ev = track([{ at: 2, v: 1 }, { at: 2, v: 9 }, { at: 4, v: 3 }]);
  assert.equal(ev(2), 9, 'collapsed to the later key');
  assert.equal(ev(3), 6, 'segment runs from the winning value');
});

test('unordered keys sort by time deterministically', () => {
  const ev = track([{ at: 4, v: 100 }, { at: 0, v: 0 }]);
  assert.equal(ev(2), 50);
});

test('array and object values interpolate elementwise; mismatch throws', () => {
  const ev = track([{ at: 0, v: [0, 10] }, { at: 2, v: [100, 20] }]);
  assert.deepEqual(ev(1), [50, 15]);
  const eo = track([{ at: 0, v: { x: 0, y: 0 } }, { at: 2, v: { x: 4, y: 8 } }]);
  assert.deepEqual(eo(1), { x: 2, y: 4 });
  assert.throws(() => mixVal(1, [1], 0.5), /mismatched/);
});

test('per-segment ease shapes progress inside the segment only', () => {
  const ev = track([{ at: 0, v: 0 }, { at: 2, v: 100, ease: p => p * p }]);
  assert.equal(ev(1), 25, 'quadratic at half-segment');
  assert.equal(ev(2), 100, 'endpoints exact even with ease');
});

test('keys anchored through atLine/atWord evaluate at talk.js times', () => {
  const ev = track([{ at: atLine(0), v: 0 }, { at: atWord(0, 'beta'), v: 1 }]);
  assert.equal(ev(0), 0);
  assert.equal(ev(1.2), 1);
  assert.ok(ev(0.8) > 0 && ev(0.8) < 1, 'mid ramp');
});

test('repeated evaluation is bit-identical (determinism law)', () => {
  const ev = track([{ at: 0, v: 1.1 }, { at: 3, v: 2.7 }]);
  assert.equal(ev(1.234), ev(1.234));
});
