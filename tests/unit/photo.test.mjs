/**
 * @file tests/unit/photo.test.mjs — photo beat timing math (pure) for the
 * fullscreen Ken Burns machinery. Run: node --test tests/unit/photo.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const env = loadScripts(['core/base.js', 'core/motion.js', 'features/photo.js'],
  ['photoBeatAt', 'photoCard', 'leaderLine', 'photoKenBurns', 'photoFullscreen']);

test('photoBeatAt splits the beat evenly across photos', () => {
  // beat 10..20 over 2 photos: active window ends .5 early, len = 4.75 each
  const first = env.photoBeatAt(11, 10, 20, 2);
  assert.equal(first.i, 0);
  assert.ok(first.on);
  const second = env.photoBeatAt(16, 10, 20, 2);
  assert.equal(second.i, 1, 'halfway through the beat the second photo is on');
});

test('photoBeatAt is silent outside the beat and fades at the tail', () => {
  assert.equal(env.photoBeatAt(5, 10, 20, 2).on, false);
  assert.equal(env.photoBeatAt(21, 10, 20, 2).on, false);
  const nearEnd = env.photoBeatAt(19.9, 10, 20, 2);
  assert.ok(nearEnd.aEnd < .3, 'last .5s fades out');
  const mid = env.photoBeatAt(15, 10, 20, 2);
  assert.equal(mid.aEnd, 1, 'mid-beat has no fade-out');
});

test('photoBeatAt never indexes past the last photo at the boundary', () => {
  const atEnd = env.photoBeatAt(19.5, 10, 20, 3);
  assert.equal(atEnd.i, 2);
});

test('photoBeatAt is pure — identical inputs, identical output', () => {
  assert.deepEqual(env.photoBeatAt(12.34, 10, 20, 2), env.photoBeatAt(12.34, 10, 20, 2));
});

test('drawing API is exported', () => {
  ['photoCard', 'leaderLine', 'photoKenBurns', 'photoFullscreen'].forEach(n =>
    assert.equal(typeof env[n], 'function', n));
});
