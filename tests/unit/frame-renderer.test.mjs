/**
 * @file frame-renderer.test.mjs — pure helpers of engine/lib/frame-renderer.mjs: frame timing math and contact-sheet graphs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameTimes, contactSheetGraph } from '../../engine/lib/frame-renderer.mjs';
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
