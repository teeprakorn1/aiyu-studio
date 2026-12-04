/**
 * @file frame-diff.test.mjs — unit tests for engine/lib/frame-diff.mjs pure measurement logic.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meanAbsDiff, meanLuma, diffSeries, median, rollingBaseline, classifyChanges, holdRuns, blankSpans } from '../../engine/lib/frame-diff.mjs';

/** build a constant grey signature */
const sig = (v, n = 64) => new Array(n).fill(v);
/** noisy signature — deterministic pseudo-noise around a base value */
const noisy = (base, amp, n = 64) => Array.from({ length: n }, (_, i) => base + ((i * 7919) % (2 * amp + 1)) - amp);

test('meanAbsDiff is zero for identical and symmetric for swapped inputs', () => {
  assert.equal(meanAbsDiff(sig(100), sig(100)), 0);
  assert.equal(meanAbsDiff(sig(100), sig(110)), 10);
  assert.equal(meanAbsDiff(sig(110), sig(100)), 10);
  assert.equal(meanAbsDiff([], []), 0);
});

test('meanLuma reports the coverage proxy', () => {
  assert.equal(meanLuma(sig(0)), 0);
  assert.equal(meanLuma(sig(255)), 255);
  assert.equal(meanLuma([0, 100, 200]), 100);
});

test('diffSeries measures consecutive frames only', () => {
  const frames = [sig(0), sig(0), sig(50), sig(50)];
  assert.deepEqual(diffSeries(frames), [0, 50, 0]);
});

test('median is robust to outliers (viral-post principle)', () => {
  assert.equal(median([1, 2, 3]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([1, 1, 1, 1, 1000]), 1);
  assert.equal(median([]), 0);
});

test('rollingBaseline excludes the sample itself so spikes keep a low baseline', () => {
  const series = new Array(31).fill(1);
  series[15] = 100;  // single spike in the middle
  const base = rollingBaseline(series, 15);
  assert.ok(base[15] < 5, `spike baseline stays low, got ${base[15]}`);
  assert.equal(base[0], 1);
});

test('classifyChanges detects a cut with adaptive threshold even in noisy footage', () => {
  // 60 frames of mild noise, hard scene change at frame 30
  const frames = [];
  for (let i = 0; i < 30; i++) frames.push(noisy(40, 1));
  for (let i = 0; i < 30; i++) frames.push(noisy(180, 1));
  const { events, confidence } = classifyChanges(frames);
  assert.equal(confidence, 'ok');
  const cuts = events.filter(e => e.kind === 'cut');
  assert.equal(cuts.length, 1);
  assert.equal(cuts[0].frame, 30);
});

test('classifyChanges does not fire on gradual motion alone', () => {
  // slow drift — typical documentary pan: small constant diffs
  const frames = [];
  for (let i = 0; i < 40; i++) frames.push(sig(Math.min(200, 40 + i)));
  const { events } = classifyChanges(frames, { absFloor: 6 });
  assert.equal(events.length, 0);
});

test('classifyChanges separates flash from cut when content returns', () => {
  // steady scene A, one-frame white flash, back to scene A
  const frames = [];
  for (let i = 0; i < 20; i++) frames.push(sig(40));
  frames.push(sig(250));
  frames.push(sig(250) === undefined ? sig(40) : sig(40));
  for (let i = 0; i < 18; i++) frames.push(sig(40));
  const { events } = classifyChanges(frames, { absFloor: 6, flashSim: 2 });
  assert.ok(events.length >= 1, 'at least one event');
  assert.ok(events.some(e => e.kind === 'flash'), `flash detected, got ${JSON.stringify(events)}`);
  assert.ok(!events.some(e => e.kind === 'cut'), 'no cut misclassification');
});

test('classifyChanges reports low confidence under 10 samples', () => {
  const frames = [sig(0), sig(0), sig(100)];
  assert.equal(classifyChanges(frames).confidence, 'low');
});

test('holdRuns finds long static spans and ignores brief pauses', () => {
  // fps 30: 100 frames static (3.3s), 30 moving, 30 static (1s — too short)
  const diffs = [];
  for (let i = 0; i < 100; i++) diffs.push(0.2);
  for (let i = 0; i < 30; i++) diffs.push(8);
  for (let i = 0; i < 30; i++) diffs.push(0.2);
  const runs = holdRuns(diffs, { fps: 30, minDur: 3 });
  assert.equal(runs.length, 1);
  assert.equal(runs[0].startFrame, 1);
  assert.ok(runs[0].durSec >= 3, `durSec ${runs[0].durSec}`);
});

test('holdRuns requires absolute floor — small nonzero diffs are not holds', () => {
  // held-animation trap: move-hold-move with diffs above the noise floor must not count
  const diffs = new Array(200).fill(2.5);
  assert.equal(holdRuns(diffs, { holdFloor: 1.5 }).length, 0);
  assert.equal(holdRuns(diffs, { holdFloor: 3 }).length, 1, 'same data counts when floor raised');
});

test('blankSpans finds dark spans and reports frames correctly', () => {
  const frames = [];
  for (let i = 0; i < 10; i++) frames.push(sig(100));
  for (let i = 0; i < 20; i++) frames.push(sig(1));   // 0.67s blank at fps 30
  for (let i = 0; i < 10; i++) frames.push(sig(100));
  const spans = blankSpans(frames, { fps: 30, minDur: 0.5 });
  assert.equal(spans.length, 1);
  assert.equal(spans[0].startFrame, 10);
  assert.equal(spans[0].endFrame, 30);
});

test('blankSpans ignores short dark flickers below minDur', () => {
  const frames = [];
  for (let i = 0; i < 30; i++) frames.push(sig(100));
  frames.push(sig(0), sig(0));
  for (let i = 0; i < 30; i++) frames.push(sig(100));
  assert.equal(blankSpans(frames, { fps: 30, minDur: 0.5 }).length, 0);
});
