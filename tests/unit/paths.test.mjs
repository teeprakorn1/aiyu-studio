/**
 * @file tests/unit/paths.test.mjs — arc-length path primitives: endpoints, length, monotonic
 * progress, tangents, slicing, repeated evaluation. Visual use is golden/e2e-covered.
 * Run: node --test tests/unit/paths.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const { arcPath, cubicPoly } = loadScripts(['core/base.js', 'core/paths.js'], ['arcPath', 'cubicPoly']);

test('arcPath length is exact for straight and right-angle polylines', () => {
  assert.equal(arcPath([[0, 0], [3, 4]]).length, 5);
  assert.equal(arcPath([[0, 0], [3, 0], [3, 4]]).length, 7);
});

test('pointAt endpoints are exact; progress is uniform in arc length', () => {
  const p = arcPath([[0, 0], [100, 0], [100, 100]]);
  assert.deepEqual(p.pointAt(0), [0, 0]);
  assert.deepEqual(p.pointAt(1), [100, 100]);
  // halfway in LENGTH on an L-shaped path is the corner, not the middle vertex param
  assert.deepEqual(p.pointAt(0.5), [100, 0]);
  const q = p.pointAt(0.25);
  assert.ok(Math.abs(q[0] - 50) < 1e-9 && Math.abs(q[1]) < 1e-9, 'quarter length along first segment');
});

test('out-of-range progress clamps to endpoints', () => {
  const p = arcPath([[0, 0], [10, 0]]);
  assert.deepEqual(p.pointAt(-0.5), [0, 0]);
  assert.deepEqual(p.pointAt(1.5), [10, 0]);
});

test('tangentAt returns unit vectors along the segment direction', () => {
  const p = arcPath([[0, 0], [100, 0], [100, 100]]);
  assert.deepEqual(p.tangentAt(0.25), [1, 0]);
  const t2 = p.tangentAt(0.75);
  assert.ok(Math.abs(t2[0]) < 1e-9 && Math.abs(t2[1] - 1) < 1e-9, 'second segment tangent points +y');
});

test('degenerate single-point path is legal and stable', () => {
  const p = arcPath([[7, 9]]);
  assert.equal(p.length, 0);
  assert.deepEqual(p.pointAt(0.5), [7, 9]);
  assert.deepEqual(p.tangentAt(0.5), [1, 0]);
});

test('slicePts includes exact cut points and interior vertices in order', () => {
  const p = arcPath([[0, 0], [10, 0], [20, 0], [30, 0]]);
  const s = p.slicePts(0.1, 0.8);
  assert.deepEqual(s[0], [3, 0], 'starts at exact cut point');
  assert.deepEqual(s[s.length - 1], [24, 0], 'ends at exact cut point');
  assert.deepEqual(s[1], [10, 0]);
  assert.deepEqual(s[2], [20, 0]);
  assert.ok(s.length === 4, 'no extra vertices');
});

test('repeated evaluation is bit-identical (determinism law)', () => {
  const p = arcPath(cubicPoly(0, 0, 50, -80, 150, -80, 200, 0, 16));
  const a = p.pointAt(0.37), b = p.pointAt(0.37);
  assert.equal(a[0], b[0]);
  assert.equal(a[1], b[1]);
});

test('cubicPoly hits exact endpoints and produces n+1 points', () => {
  const pts = cubicPoly(0, 0, 50, -80, 150, -80, 200, 0, 16);
  assert.equal(pts.length, 17);
  assert.deepEqual(pts[0], [0, 0]);
  assert.deepEqual(pts[16], [200, 0]);
  assert.ok(pts[8][1] < 0, 'midpoint bows toward control points');
});
