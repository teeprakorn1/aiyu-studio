/**
 * @file base-morph.test.mjs — morphPts ring interpolation: endpoint fidelity, winding and
 * rotation invariance, count equalization, bit-exact determinism, degenerate-input errors,
 * and a static guard keeping the morph path free of transcendental functions and wall-clock
 * randomness. morphPts is pure — these tests are the determinism proof (no pixel fixture).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadScripts, TEMPLATE } from '../helpers/load-script.mjs';

const { morphPts } = loadScripts(['core/base.js'], ['morphPts']);

const TRIANGLE = [[0, 0], [100, 0], [50, 80]];
const RECT = [[0, 0], [120, 0], [120, 60], [0, 60]];

const signedArea = pts => {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    sum += ax * by - bx * ay;
  }
  return sum / 2;
};

/** Distance from point p to segment ab — used to prove morphed vertices stay on the source perimeter. */
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
  const q = len2 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * q), p[1] - (a[1] + dy * q));
};
const distToRing = (p, ring) => {
  let min = Infinity;
  for (let i = 0; i < ring.length; i++) {
    min = Math.min(min, segDist(p, ring[i], ring[(i + 1) % ring.length]));
  }
  return min;
};

test('endpoints trace the input shapes: area matches and every vertex lies on the perimeter', () => {
  const morph = morphPts(TRIANGLE, RECT);
  for (const [t, src] of [[0, TRIANGLE], [1, RECT]]) {
    const ring = morph(t);
    assert.ok(Math.abs(Math.abs(signedArea(ring)) - Math.abs(signedArea(src))) < 1e-6,
      `t=${t}: area ${signedArea(ring)} should match source ${signedArea(src)}`);
    for (const p of ring) {
      assert.ok(distToRing(p, src) < 1e-6, `t=${t}: vertex ${p} off the source perimeter`);
    }
  }
});

test('winding is normalized: clockwise input and counterclockwise input morph identically', () => {
  const ccw = TRIANGLE.slice().reverse();
  assert.ok(Math.sign(signedArea(TRIANGLE)) !== Math.sign(signedArea(ccw)), 'fixture sanity: windings differ');
  const a = morphPts(TRIANGLE, RECT), b = morphPts(ccw, RECT);
  for (const t of [0, .25, .5, .75, 1]) {
    assert.deepEqual(a(t), b(t), `t=${t}: winding of the input must not change the morph`);
  }
});

test('a duplicated closing point is stripped — open and closed input morph identically', () => {
  const closed = [...TRIANGLE, TRIANGLE[0]];
  const a = morphPts(TRIANGLE, RECT), b = morphPts(closed, RECT);
  assert.deepEqual(a(.5), b(.5));
});

test('rotation alignment: starting vertex order must not twist the morph', () => {
  // same triangle, vertex list rotated — correspondence must be recovered by alignment
  const rotated = [TRIANGLE[1], TRIANGLE[2], TRIANGLE[0]];
  const morph = morphPts(TRIANGLE, rotated);
  const mid = morph(.5);
  // a correct alignment makes this an identity morph: midpoint area equals the triangle's
  assert.ok(Math.abs(Math.abs(signedArea(mid)) - Math.abs(signedArea(TRIANGLE))) < 1e-6,
    `midpoint area ${signedArea(mid)} — a twisted morph collapses the area`);
});

test('shape grows smoothly: area never collapses toward zero for a square-to-rotated-square morph', () => {
  const rot90 = RECT.map(([x, y]) => [-y, x]); // rotate the rectangle 90° about the origin
  const morph = morphPts(RECT, rot90);
  const a0 = Math.abs(signedArea(RECT));
  for (const t of [.1, .25, .5, .75, .9]) {
    const area = Math.abs(signedArea(morph(t)));
    assert.ok(area > a0 * .15, `t=${t}: area ratio ${(area / a0).toFixed(3)} — correspondence is wrong, the morph inverts`);
  }
});

test('count equalization: rings with different vertex counts morph with matched counts', () => {
  const hexagon = Array.from({ length: 6 }, (_, i) => {
    const ang = (i / 6) * Math.PI * 2;
    return [Math.cos(ang) * 60, Math.sin(ang) * 60];
  });
  const morph = morphPts(TRIANGLE, hexagon);
  for (const t of [0, .5, 1]) {
    const ring = morph(t);
    assert.ok(ring.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), 'all vertices finite');
  }
  assert.equal(morph(0).length, morph(1).length, 'both endpoints resample to the same density');
});

test('dense resampling: long edges are subdivided to maxSegmentLength', () => {
  const big = [[0, 0], [500, 0], [250, 300]];
  const morph = morphPts(big, big.map(([x, y]) => [x + 5, y + 5]));
  const ring = morph(0);
  assert.ok(ring.length > 50, `expected dense sampling, got ${ring.length} vertices for a ~1300 px perimeter`);
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
    assert.ok(Math.hypot(bx - ax, by - ay) <= 10 + 1e-9, 'no segment may exceed maxSegmentLength');
  }
});

test('bit-exact determinism: two constructions from identical input are deep-equal at every t', () => {
  const a = morphPts(TRIANGLE, RECT), b = morphPts(TRIANGLE, RECT);
  for (const t of [0, .13, .5, .87, 1]) assert.deepEqual(a(t), b(t), `t=${t}`);
});

test('degenerate input throws TypeError with a useful message', () => {
  assert.throws(() => morphPts([[0, 0], [1, 1]], RECT), TypeError, 'two points');
  assert.throws(() => morphPts('not a ring', RECT), TypeError, 'non-array');
  assert.throws(() => morphPts([[0, 0], [NaN, 0], [50, 50]], RECT), TypeError, 'non-finite point');
  assert.throws(() => morphPts([[5, 5], [5, 5], [5, 5]], RECT), TypeError, 'coincident points — zero perimeter');
  assert.throws(() => morphPts(TRIANGLE, RECT, { maxSegmentLength: 0 }), TypeError, 'zero density');
});

test('static guard: the morph implementation stays arithmetic-only — no transcendental, no randomness', () => {
  const src = readFileSync(path.join(TEMPLATE, 'core', 'base.js'), 'utf8');
  const zone = src.slice(src.indexOf('const ringSignedArea'), src.indexOf('const hexRGB'));
  assert.ok(zone.length > 100, 'morph zone located in base.js');
  for (const bad of ['Math.random', 'Date.now', 'Math.sin', 'Math.cos', 'Math.tan', 'Math.exp', 'Math.log', 'Math.pow']) {
    assert.ok(!zone.includes(bad), `morph path must stay arithmetic-only — found ${bad}`);
  }
});
