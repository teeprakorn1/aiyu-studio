/**
 * @file tests/unit/depth.test.mjs — ikSolve geometry, handheld shake, planeKeys evaluation,
 * and multiplane parallax math. All pure logic — no DOM needed.
 * Run: node --test tests/unit/depth.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const env = loadScripts(
  ['core/base.js', 'core/motion.js', 'features/depth.js'],
  ['ikSolve', 'handheld', 'planeKeys', 'planePt', 'easeInOut', 'withCtx', 'SHAPE', 'TXT']
);
const { ikSolve, handheld, planeKeys, planePt, withCtx, SHAPE, TXT } = env;

test('ikSolve: fully extended target gives a nearly straight joint', () => {
  const { a2, reach } = ikSolve(0, 0, 0, 100, 60, 40);
  assert.ok(Math.abs(a2) < .01, `straight reach -> interior angle ~ pi complement ${a2}`);
  assert.ok(Math.abs(reach - 100) < .001 || Math.abs(reach - 99.999) < .01);
});

test('ikSolve: folded target bends the joint and aims the root correctly', () => {
  const r = ikSolve(0, 0, 0, 60, 60, 40);
  assert.ok(r.a2 > 1, 'folded -> interior joint well under straight');
  assert.ok(Number.isFinite(r.a1));
});

test('ikSolve: clamped reach never exceeds bone sum and bend flips the root side', () => {
  const far = ikSolve(0, 0, 0, 500, 60, 40);
  assert.ok(far.reach < 100.001, 'reach clamped at l1+l2');
  const plus = ikSolve(0, 0, 50, 50, 60, 40, 1);
  const minus = ikSolve(0, 0, 50, 50, 60, 40, -1);
  assert.ok(Math.abs(plus.a1 + minus.a1 - 2 * Math.atan2(50, 50)) < 1e-9, 'bends mirror around the aim line');
});

test('ikSolve validates input', () => {
  assert.throws(() => ikSolve(0, 0, NaN, 0, 10, 10), TypeError);
  assert.throws(() => ikSolve(0, 0, 0, 10, 0, 10), TypeError);
});

test('ikSolve is deterministic', () => {
  assert.deepEqual(ikSolve(3, 4, 50, 60, 30, 25), ikSolve(3, 4, 50, 60, 30, 25));
});

test('handheld is deterministic, bounded, and zero at zero amount', () => {
  assert.deepEqual(handheld(3.7), handheld(3.7));
  const h = handheld(3.7, 0);
  assert.deepEqual(h, { dx: 0, dy: 0, dr: 0 });
  for (const lt of [0, 1.1, 5.5, 42]) {
    const v = handheld(lt);
    assert.ok(Math.abs(v.dx) <= 5.6 + 1e-9 && Math.abs(v.dy) <= 4.9 + 1e-9, 'pan bounded by sine sum');
    assert.ok(Math.abs(v.dr) <= .0015 + 1e-9, 'rotation bounded');
  }
});

test('planeKeys hits endpoints exactly and interpolates midway', () => {
  const keys = [[0, 0, 0, 0, 0], [4, 100, -30, 2, .1]];
  assert.deepEqual(planeKeys(keys, -1), { x: 0, y: 0, z: 0, rot: 0 });
  assert.deepEqual(planeKeys(keys, 99), { x: 100, y: -30, z: 2, rot: .1 });
  const mid = planeKeys(keys, 2);
  const u = easeInOut(.5);
  assert.ok(Math.abs(mid.x - 100 * u) < 1e-9, 'midpoint follows easeInOut interpolation');
});

test('planeKeys shake adds handheld but stays deterministic', () => {
  assert.deepEqual(planeKeys([[0, 0, 0, 0, 0]], 1.5, .8), planeKeys([[0, 0, 0, 0, 0]], 1.5, .8));
  const calm = planeKeys([[0, 0, 0, 0, 0]], 1.5, 0);
  assert.equal(calm.x, 0);
});

test('planePt is identity at Z0 with a zero camera', () => {
  const [x, y, s] = planePt({ x: 0, y: 0, z: 0, rot: 0 }, 200, 300, 10);
  assert.deepEqual([x, y], [200, 300]);
  assert.equal(s, 1);
});

test('parallax ordering: nearer layers scale and pan more on a dolly', () => {
  const cs = { x: 0, y: 0, z: 2, rot: 0 };
  const near = planePt(cs, 540, 960, 6)[2];
  const mid = planePt(cs, 540, 960, 10)[2];
  const far = planePt(cs, 540, 960, 16)[2];
  assert.ok(near > mid && mid > far, `scales decrease with depth: ${near} ${mid} ${far}`);
});

test('parallax pan: camera x shifts near layers more than far ones', () => {
  const cs = { x: 40, y: 0, z: 0, rot: 0 };
  const dxNear = planePt(cs, 540, 960, 6)[0] - planePt({ x: 0, y: 0, z: 0 }, 540, 960, 6)[0];
  const dxFar = planePt(cs, 540, 960, 16)[0] - planePt({ x: 0, y: 0, z: 0 }, 540, 960, 16)[0];
  assert.ok(Math.abs(dxNear) > Math.abs(dxFar), 'near pan stronger');
  assert.ok(dxNear < 0 && dxFar < 0, 'layers shift against camera movement');
});

test('withCtx retargets primitives to the swapped context and restores after', () => {
  const calls = [];
  const mock = new Proxy({}, { get: (t, k) => (typeof k === 'string' && ['beginPath','moveTo','lineTo','closePath','fill','stroke','arc','roundRect','fillText','measureText'].includes(k))
    ? (k === 'measureText' ? () => ({ width: 10 }) : (...a) => calls.push(k)) : undefined, set: () => true });
  const prev = globalThis.g;
  globalThis.g = { marker: 'main' };
  withCtx(mock, () => { SHAPE([[0, 0], [1, 0], [1, 1]], '#fff'); TXT('x', 0, 0, 10, '#fff'); });
  assert.ok(calls.includes('beginPath') && calls.includes('fill') && calls.includes('fillText'), `primitives drew on the mock: ${calls}`);
  assert.equal(globalThis.g.marker, 'main', 'main context restored after withCtx');
  globalThis.g = prev;
});

test('withCtx restores the context even when fn throws', () => {
  const prev = globalThis.g;
  globalThis.g = { marker: 'main' };
  assert.throws(() => withCtx({}, () => { throw new Error('boom'); }), /boom/);
  assert.equal(globalThis.g.marker, 'main');
  globalThis.g = prev;
});
