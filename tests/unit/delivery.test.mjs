/**
 * @file delivery.test.mjs — engine/lib/delivery.mjs: the one duration policy shared by render and publish.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deliveryEnd, DELIVERY_FPS } from '../../engine/lib/delivery.mjs';
import { fmtTime } from '../../engine/lib/render-spec.mjs';

test('deliveryEnd ceilings to the frame grid, never the whole second', () => {
  assert.equal(deliveryEnd(3.2), 3.2);              // already frame-aligned: 96 frames exactly
  assert.equal(deliveryEnd(2.2), 2.2);              // 66 frames exactly
  const e = deliveryEnd(3.21);                       // 96.3 frames -> 97 frames
  assert.equal(e, 97 / 30);
  assert.ok(e - 3.21 < 1 / DELIVERY_FPS + 1e-9, 'error is under one frame');
  assert.ok(e >= 3.21, 'never cuts the tail');
});

test('deliveryEnd never exceeds dur by more than one frame', () => {
  for (const dur of [1, 3.2, 12.799999, 157.8234, 0.04]) {
    const e = deliveryEnd(dur);
    assert.ok(e >= dur, `${dur}: end ${e} must not precede the duration`);
    assert.ok(e - dur <= 1 / DELIVERY_FPS + 1e-9, `${dur}: overshoot ${e - dur}s exceeds one frame`);
    assert.ok(Math.abs(e * DELIVERY_FPS - Math.round(e * DELIVERY_FPS)) < 1e-6, `${dur}: end must sit on the frame grid`);
  }
});

test('deliveryEnd absorbs floating noise instead of charging a whole frame', () => {
  assert.equal(deliveryEnd(96 / 30 - 1e-12), 3.2, 'noise below the grid must not cost a frame');
});

test('deliveryEnd rejects invalid input', () => {
  assert.throws(() => deliveryEnd(0), /positive finite/);
  assert.throws(() => deliveryEnd(-5), /positive finite/);
  assert.throws(() => deliveryEnd(NaN), /positive finite/);
  assert.throws(() => deliveryEnd(Infinity), /positive finite/);
});

test('fmtTime keeps integral values integral and trims frame-grid noise', () => {
  assert.equal(fmtTime(2), 2);
  assert.equal(fmtTime(157.83333333333334), 157.833);
  assert.equal(fmtTime(3.2), 3.2);
});
