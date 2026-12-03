/**
 * @file tests/unit/kw.test.mjs — keyword caption timing resolution: word-timing matching,
 * substring fallback, even-spacing fallback, determinism. Drawing is golden-covered.
 * Run: node --test tests/unit/kw.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const { kwTimes, kw } = loadScripts(['core/base.js', 'core/registry.js', 'core/motion.js', 'core/runtime.js', 'features/subtitles.js'], ['kwTimes', 'kw']);

const LN = {
  t0: 10, dur: 3,
  words: [
    { w: 'สงคราม', t0: 10.2, dur: .5 },
    { w: 'รัสเซีย', t0: 10.8, dur: .4 },
    { w: 'ยูเครน', t0: 11.5, dur: .5 },
  ],
};

test('exact word matches resolve to their spoken times', () => {
  const rows = kwTimes(LN, ['สงคราม', 'ยูเครน']);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].txt, 'สงคราม');
  assert.equal(rows[1].txt, 'ยูเครน');
  assert.ok(Math.abs(rows[0].at - .2) < .001, 'first word at its spoken time');
  assert.ok(Math.abs(rows[1].at - 1.5) < .001, 'second word at its spoken time');
});

test('substring matching links subword-ish ASR tokens', () => {
  const ln = { ...LN, words: [{ w: 'สงครามรัสเซีย', t0: 10.4, dur: .9 }] };
  const rows = kwTimes(ln, ['สงคราม']);
  assert.equal(rows.length, 1);
  assert.ok(Math.abs(rows[0].at - .4) < .001);
});

test('unmatched picks fall back to even spacing across the line', () => {
  const ln = { t0: 0, dur: 4 };
  const rows = kwTimes(ln, ['หนึ่ง', 'สอง']);
  assert.ok(Math.abs(rows[0].at - 4 / 3) < .001 && Math.abs(rows[1].at - 8 / 3) < .001, 'even spacing');
});

test('mixed: matched picks keep word times, unmatched fall back', () => {
  const rows = kwTimes(LN, ['สงคราม', 'ไม่มีในบรรทัด']);
  assert.ok(Math.abs(rows[0].at - .2) < .001);
  assert.ok(rows[1].at > 0 && rows[1].at < LN.dur, 'fallback inside the line');
});

test('display order follows picks, not spoken order', () => {
  const rows = kwTimes(LN, ['ยูเครน', 'สงคราม']);
  assert.deepEqual(rows.map(r => r.txt), ['ยูเครน', 'สงคราม']);
});

test('kwTimes is deterministic', () => {
  assert.deepEqual(kwTimes(LN, ['สงคราม']), kwTimes(LN, ['สงคราม']));
});

test('kw outside the line window or for an unknown line draws nothing', () => {
  assert.doesNotThrow(() => kw(0, 999, ['x']));
});
