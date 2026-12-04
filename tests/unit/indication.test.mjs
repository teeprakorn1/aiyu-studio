/**
 * @file tests/unit/indication.test.mjs — null-canvas safety, progress envelope behavior,
 * and determinism of the indication attention devices. Drawing itself is golden-covered.
 * Run: node --test tests/unit/indication.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const { indicate, circumscribe, focusOn, flash, passingFlash, wigglePose, easeWiggle } = loadScripts(
  ['core/base.js', 'core/motion.js', 'core/ink.js', 'features/indication.js'],
  ['indicate', 'circumscribe', 'focusOn', 'flash', 'passingFlash', 'wigglePose', 'easeWiggle']
);

test('all indication devices draw nothing and never throw at prog 0 (null canvas safe)', () => {
  assert.doesNotThrow(() => indicate(100, 100, 200, 80, 0));
  assert.doesNotThrow(() => circumscribe(100, 100, 200, 80, 0));
  assert.doesNotThrow(() => circumscribe(100, 100, 200, 80, 0, { shape: 'rect' }));
  assert.doesNotThrow(() => focusOn(540, 800, 0));
  assert.doesNotThrow(() => flash(540, 800, 0));
  assert.doesNotThrow(() => passingFlash(100, 100, 200, 60, 0));
});

test('negative and over-1 progress are clamped safely', () => {
  assert.doesNotThrow(() => indicate(0, 0, 100, 50, -1));
  assert.doesNotThrow(() => circumscribe(0, 0, 100, 50, 2));
  assert.doesNotThrow(() => focusOn(0, 0, -0.5));
  assert.doesNotThrow(() => flash(0, 0, 5));
  assert.doesNotThrow(() => passingFlash(0, 0, 10, 10, 99));
});

test('wigglePose is zero at both ends and signed in between', () => {
  assert.deepEqual(wigglePose(0), { x: 0, y: 0, rot: 0 });
  const end = wigglePose(1);
  assert.ok(Math.abs(end.rot) < 1e-9 && Math.abs(end.x) < 1e-9, 'dies at the end');
  const mids = [0.2, 0.35, 0.6, 0.8].map(p => wigglePose(p).rot);
  assert.ok(mids.some(v => v > 0.01) && mids.some(v => v < -0.01), 'oscillates signed');
});

test('wigglePose amplitudes scale with options and stay deterministic', () => {
  const a = wigglePose(0.25, { rot: 0.2, dx: 10 });
  const b = wigglePose(0.25, { rot: 0.2, dx: 10 });
  assert.deepEqual(a, b, 'same inputs same pose — chunk safe');
  const base = wigglePose(0.25);
  assert.ok(Math.abs(a.rot) > Math.abs(base.rot), 'larger rot amplitude');
  assert.ok(Math.abs(wigglePose(0.25).rot) <= 0.09 + 1e-9, 'within rot bound');
  assert.ok(Math.abs(wigglePose(0.25).x) <= 5 + 1e-9, 'within dx bound');
});

test('wigglePose composition: weight derives from easeWiggle exactly', () => {
  const p = 0.3;
  const w = easeWiggle(p, 2);
  const pose = wigglePose(p);
  assert.ok(Math.abs(pose.rot - w * 0.09) < 1e-12);
  assert.ok(Math.abs(pose.x - w * 5) < 1e-12);
});
