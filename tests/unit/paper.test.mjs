/**
 * @file tests/unit/paper.test.mjs — stitchPts inset geometry, determinism, input validation,
 * and paperTex null-safety without a DOM. stitchPts is pure geometry — these tests are
 * the determinism proof (no pixel fixture). Texture rasterization is Chromium-covered
 * by the e2e goldens instead.
 * Run: node --test tests/unit/paper.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadScripts, TEMPLATE } from '../helpers/load-script.mjs';

const { stitchPts, stitchPath, paperTex } = loadScripts(['core/base.js', 'core/paper.js'], ['stitchPts', 'stitchPath', 'paperTex']);

// unit square 100x100 at origin, CCW in canvas coords (y-down positive area)
const SQ = [[0, 0], [100, 0], [100, 100], [0, 100]];

test('inset of a square lands exactly inset px inside each edge', () => {
  const out = stitchPts(SQ, { inset: 10 });
  assert.equal(out.length, 4);
  for (const [x, y] of out) {
    assert.ok(Math.abs(x - 10) < .01 || Math.abs(x - 90) < .01, `x ${x} on inset vertical edge`);
    assert.ok(Math.abs(y - 10) < .01 || Math.abs(y - 90) < .01, `y ${y} on inset horizontal edge`);
  }
});

test('inset shrinks the ring area for both windings', () => {
  const areaOf = pts => {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
    }
    return Math.abs(a / 2);
  };
  const cw = [...SQ].reverse();
  for (const ring of [SQ, cw]) {
    const out = stitchPts(ring, { inset: 10 });
    assert.ok(areaOf(out) < areaOf(ring), 'inset ring smaller than source');
    assert.ok(areaOf(out) > 0, 'inset ring not degenerate');
  }
});

test('inset stays inside for a convex shape regardless of distance', () => {
  const out = stitchPts(SQ, { inset: 25 });
  for (const [x, y] of out) {
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100, `point ${x},${y} inside`);
  }
});

test('open polyline offsets without closing', () => {
  const line = [[0, 0], [100, 0], [100, 100]];
  const out = stitchPts(line, { inset: 8, close: false });
  assert.equal(out.length, 3);
  for (const [x, y] of out) assert.ok(Number.isFinite(x) && Number.isFinite(y));
});

test('deterministic: same inputs, bit-identical output', () => {
  const a = stitchPts(SQ, { inset: 12 });
  const b = stitchPts(SQ, { inset: 12 });
  assert.deepEqual(a, b);
});

test('miter clamp: sharp spike corner cannot explode outward', () => {
  const spike = [[0, 0], [200, 0], [100, 12], [200, 200], [0, 200]];
  const out = stitchPts(spike, { inset: 8 });
  for (const [x, y] of out) {
    assert.ok(Math.abs(x) < 300 && Math.abs(y) < 300, `miter clamped at ${x},${y}`);
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }
});

test('input validation rejects malformed pts and inset', () => {
  assert.throws(() => stitchPts('nope'), TypeError);
  assert.throws(() => stitchPts([[0, 0]]), TypeError);
  assert.throws(() => stitchPts([[0, 0], [1, 'x']]), TypeError);
  assert.throws(() => stitchPts(SQ, { inset: NaN }), TypeError);
});

test('paperTex returns null without a DOM and never throws', () => {
  assert.equal(typeof document, 'undefined');
  assert.equal(paperTex('paper'), null);
  assert.equal(paperTex('felt'), null);
});

test('stitchPath is a silent no-op without a DOM canvas', () => {
  assert.doesNotThrow(() => stitchPath(SQ, { inset: 8 }));
});

test('static guard: no wall-clock or Math.random in render paths', () => {
  const src = readFileSync(path.join(TEMPLATE, 'core/paper.js'), 'utf8');
  assert.ok(!src.includes('Math.random'), 'Math.random must not appear in core/paper.js');
  assert.ok(!src.includes('Date.now'), 'Date.now must not appear in core/paper.js');
});
