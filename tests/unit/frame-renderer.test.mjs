/**
 * @file frame-renderer.test.mjs — pure helpers of engine/lib/frame-renderer.mjs: frame timing math and contact-sheet graphs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameTimes, contactSheetGraph, stripTimes } from '../../engine/lib/frame-renderer.mjs';
import { deliveryEnd } from '../../engine/lib/delivery.mjs';
import { makeBoundaries } from '../../engine/lib/chunking.mjs';

test('frameTimes tiles contiguous chunk ranges without gaps or duplicates', () => {
  const end = deliveryEnd(5.5);
  const bounds = makeBoundaries(end, 3);
  const all = [];
  for (let k = 0; k + 1 < bounds.length; k++) all.push(...frameTimes(bounds[k], bounds[k + 1]));
  const serial = frameTimes(0, end);
  assert.equal(all.length, serial.length, 'parallel chunk frames must equal one serial render');
  for (let i = 0; i < all.length; i++) assert.ok(Math.abs(all[i] - serial[i]) < 1e-9, `frame ${i}: parallel ${all[i]} vs serial ${serial[i]}`);
});

test('frameTimes hits exact grid points', () => {
  const ts = frameTimes(0, 1, 30);
  assert.equal(ts.length, 30);
  assert.equal(ts[0], 0);
  assert.ok(Math.abs(ts[1] - 1 / 30) < 1e-12);
});

test('contactSheetGraph scales every input and fills incomplete rows black', () => {
  const full = contactSheetGraph(6);
  assert.match(full.filter, /xstack=inputs=6/);
  assert.doesNotMatch(full.filter, /fill=black/);
  const partial = contactSheetGraph(4);
  assert.match(partial.filter, /fill=black/);
  assert.equal((partial.filter.match(/scale=320:-1/g) || []).length, 4);
});

test('contactSheetGraph can use canvas-proportional thumbnail rows for landscape output', () => {
  const sheet = contactSheetGraph(6, 3, 180);
  assert.match(sheet.filter, /scale=320:180/);
  assert.match(sheet.filter, /0_180/);
  assert.doesNotMatch(sheet.filter, /0_569/);
  const vertical = contactSheetGraph(6);
  assert.match(vertical.filter, /scale=320:-1/);
  assert.match(vertical.filter, /0_569/);
});

test('stripTimes centers on the snapped frame and stays on the grid', () => {
  const ts = stripTimes(5, 10, 30);
  assert.equal(ts.length, 21);
  // center frame 150 → window frames 140..160
  assert.ok(Math.abs(ts[0] - 140 / 30) < 1e-12);
  assert.ok(Math.abs(ts[10] - 5) < 1e-12, 'centered exactly on t=5');
  assert.ok(Math.abs(ts[20] - 160 / 30) < 1e-12);
  for (let k = 1; k < ts.length; k++) assert.ok(Math.abs(ts[k] - ts[k - 1] - 1 / 30) < 1e-12, 'consecutive frame spacing');
});

test('stripTimes snaps off-grid centers and clamps at zero', () => {
  const snapped = stripTimes(5.01, 2, 30); // frame 150.3 → 150
  assert.ok(Math.abs(snapped[2] - 5) < 1e-12, 'snapped to the nearest frame');
  const early = stripTimes(0.1, 10, 30); // frame 3, radius 10 → clamped start at 0
  assert.equal(early[0], 0, 'never negative');
  assert.equal(early.length, 14, 'frames 0..13');
  assert.ok(Math.abs(early[3] - 0.1) < 1e-12, 'center preserved inside the clamped window');
});
