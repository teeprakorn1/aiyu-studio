/**
 * @file tests/unit/camera.test.mjs — camera tour primitives: mixPose blending math.
 * Run: node --test tests/unit/camera.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const env = loadScripts(['core/base.js', 'core/motion.js', 'core/camera.js'], ['mixPose', 'camAt']);

test('mixPose lerps x, y, z independently and hits endpoints exactly', () => {
  const a = { x: 100, y: 200, z: 1 }, b = { x: 300, y: 600, z: 2 };
  assert.deepEqual(env.mixPose(a, b, 0), a);
  assert.deepEqual(env.mixPose(a, b, 1), b);
  const mid = env.mixPose(a, b, .5);
  assert.equal(mid.x, 200);
  assert.equal(mid.y, 400);
  assert.equal(mid.z, 1.5);
});

test('mixPose is pure — same inputs, same output, no time dependence', () => {
  const a = { x: 1, y: 2, z: 3 }, b = { x: 4, y: 5, z: 6 };
  assert.deepEqual(env.mixPose(a, b, .37), env.mixPose(a, b, .37));
});

test('camAt is exported as a function', () => {
  assert.equal(typeof env.camAt, 'function');
});
