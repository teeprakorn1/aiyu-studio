/**
 * @file tests/unit/ink.test.mjs — inkPts/inkPath variable-width ink strokes: uniform-width
 * geometry, taper behavior, upto write-on reveal, seeded pressure variation, bit-exact
 * determinism, sharp-corner robustness, degenerate input, drawing through a recording
 * stub ctx, and a static guard against wall-clock randomness. inkPts is pure — these tests
 * are the determinism proof (no pixel fixture).
 * Run: node --test tests/unit/ink.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadScripts, TEMPLATE } from '../helpers/load-script.mjs';

const { inkPts, inkPath } = loadScripts(['core/base.js', 'core/ink.js'], ['inkPts', 'inkPath']);

// horizontal 600 px line at y=200 — spacing 20 px
const LINE = Array.from({ length: 31 }, (_, i) => [100 + i * 20, 200]);
const UNIFORM = { size: 20, thinning: 0, noiseAmp: 0 };

const bbox = pts => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const area = pts => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return Math.abs(a / 2);
};

// ── uniform width geometry ────────────────────────────────

test('uniform stroke: a horizontal line at thinning=0 fills exactly size px of height', () => {
  const out = inkPts(LINE, UNIFORM);
  assert.ok(out.length > 10, 'outline has a real polygon');
  const { h } = bbox(out);
  assert.ok(Math.abs(h - 20) < 1e-6, `stroke height ${h} should equal size 20`);
  const { w } = bbox(out);
  assert.ok(w > 600 && w < 621, `length ${w} = 600 px line plus round-cap radius at both ends`);
  assert.ok(out.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), 'all vertices finite');
});

// ── taper ─────────────────────────────────────────────────

test('taper shrinks the ink area and tapered strokes end in points', () => {
  const full = inkPts(LINE, UNIFORM);
  const tapered = inkPts(LINE, { ...UNIFORM, taperStart: 120, taperEnd: 120 });
  // theory: middle 360 px full width + taper zones averaging ~.7 → ratio ≈ .93
  const ratio = area(tapered) / area(full);
  assert.ok(ratio < .96 && ratio > .8,
    `tapered/untapered area ratio ${ratio} — taper must shrink the ink meaningfully but not destroy it`);
  // the tapered stroke's vertical extent near its start is smaller than mid-stroke:
  // a pointed tip cannot carry the full width
  const midBand = tapered.filter(([x]) => x > 300 && x < 500).map(p => p[1]);
  const tipBand = tapered.filter(([x]) => x < 130).map(p => p[1]);
  const spread = arr => Math.max(...arr) - Math.min(...arr);
  assert.ok(spread(tipBand) < spread(midBand) * .8,
    `tip spread ${spread(tipBand)} vs mid spread ${spread(midBand)} — the taper never pinches`);
});

// ── upto write-on reveal ──────────────────────────────────

test('upto reveals along the arc length: empty at 0, half the extent at .5, full at 1', () => {
  assert.deepEqual(inkPts(LINE, { ...UNIFORM, upto: 0 }), [], 'upto 0 draws nothing');
  const full = bbox(inkPts(LINE, UNIFORM));
  const half = bbox(inkPts(LINE, { ...UNIFORM, upto: .5 }));
  const ratio = half.w / full.w;
  assert.ok(ratio > .42 && ratio < .58, `half-reveal covers ${(ratio * 100).toFixed(0)}% of the width`);
  // monotone frontier: longer upto never shrinks the extent
  let prev = 0;
  for (const p of [.1, .25, .5, .75, 1]) {
    const { w } = bbox(inkPts(LINE, { ...UNIFORM, upto: p }));
    assert.ok(w >= prev, `extent must not shrink as p grows (p=${p})`);
    prev = w;
  }
});

test('upto truncates mid-segment exactly: the frontier lands between vertices', () => {
  // two points 600 apart — any p strictly inside lands mid-segment
  const two = [[100, 200], [700, 200]];
  for (const p of [.37, .5, .63]) {
    const out = inkPts(two, { ...UNIFORM, upto: p });
    const xs = out.map(pt => pt[0]);
    const frontier = 100 + 600 * p;
    assert.ok(Math.abs(Math.max(...xs) - frontier) < UNIFORM.size,
      `p=${p}: frontier x ${Math.max(...xs)} near expected ${frontier} (within cap radius)`);
  }
});

// ── seeded pressure ───────────────────────────────────────

test('seeded pressure: different seeds give different outlines, same seed is identical', () => {
  const a = inkPts(LINE, { size: 20, thinning: .8, seed: 5 });
  const b = inkPts(LINE, { size: 20, thinning: .8, seed: 9 });
  assert.notDeepEqual(a, b, 'seed must move the pressure noise channel');
  assert.deepEqual(inkPts(LINE, { size: 20, thinning: .8, seed: 5 }), a, 'same seed, same ink');
});

test('semantic string seeds hash deterministically instead of poisoning noise2', () => {
  const a = inkPts(LINE, { size: 20, thinning: .8, seed: 'summer.circle' });
  const b = inkPts(LINE, { size: 20, thinning: .8, seed: 'dart.arrow' });
  assert.deepEqual(inkPts(LINE, { size: 20, thinning: .8, seed: 'summer.circle' }), a, 'same semantic seed, same ink');
  assert.notDeepEqual(a, b, 'different semantic seeds move the pressure channel');
  assert.ok(a.every(pt => pt.every(Number.isFinite)), 'string seeds must produce finite geometry');
});

test('noise pressure varies the width: high thinning + noise is wider at peaks than uniform', () => {
  const uniformH = bbox(inkPts(LINE, { size: 20, thinning: 1, noiseAmp: 0 })).h;
  const noisyH = bbox(inkPts(LINE, { size: 20, thinning: 1, noiseAmp: .5, seed: 7 })).h;
  assert.ok(noisyH > uniformH * 1.15,
    `noisy width ${noisyH} should exceed uniform width ${uniformH} at pressure peaks`);
});

test('noiseAmp=0 collapses to the uniform-pressure geometry', () => {
  const a = inkPts(LINE, { size: 20, thinning: .8, noiseAmp: 0, seed: 5 });
  const b = inkPts(LINE, { size: 20, thinning: .8, noiseAmp: 0, seed: 99 });
  assert.deepEqual(a, b, 'with no noise amplitude the seed is irrelevant');
});

// ── determinism ───────────────────────────────────────────

test('bit-exact determinism: identical input produces identical outlines', () => {
  const curve = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    curve.push([100 + t * 500, 300 + Math.sin(t * Math.PI * 2) * 120]);
  }
  const opts = { size: 16, thinning: .6, seed: 42, taperStart: 40, taperEnd: 80 };
  assert.deepEqual(inkPts(curve, opts), inkPts(curve, opts));
});

// ── corners ───────────────────────────────────────────────

test('sharp corners do not throw or produce non-finite vertices', () => {
  // a 180° reversal — the hardest possible corner
  const hairpin = [[100, 100], [400, 100], [100, 100], [400, 100]];
  const out = inkPts(hairpin, { size: 16 });
  assert.ok(out.length > 10, 'outline exists');
  assert.ok(out.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), 'all finite');
  // right-angle zigzag — common in handwriting
  const zigzag = [[100, 100], [300, 100], [300, 300], [500, 300], [500, 100]];
  const zz = inkPts(zigzag, { size: 16 });
  assert.ok(zz.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), 'zigzag finite');
});

// ── degenerate input ──────────────────────────────────────

test('degenerate input: empty returns [], one point returns a dot, junk throws TypeError', () => {
  assert.deepEqual(inkPts([], {}), []);
  const dot = inkPts([[50, 50]], { size: 20 });
  assert.ok(dot.length > 6 && area(dot) > 50, 'a single point is a filled dot');
  assert.throws(() => inkPts('nope'), TypeError, 'non-array');
  assert.throws(() => inkPts([[1, 2], [NaN, 3]]), TypeError, 'non-finite coordinate');
  assert.throws(() => inkPts([[1, 2], [3, 4]], { size: -5 }), TypeError, 'non-positive size');
});

test('coincident duplicate points are skipped, not fatal', () => {
  const dup = [[100, 100], [100, 100], [400, 100], [400, 100], [700, 300]];
  const out = inkPts(dup, { size: 16 });
  assert.ok(out.length > 10 && out.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
});

// ── inkPath drawing ───────────────────────────────────────

const recordingCtx = () => {
  const ops = [];
  const ctx = new Proxy({ __ops: ops }, {
    get: (t, k) => (k === '__ops' ? ops : (...a) => ops.push([k, ...a])),
    set: () => true,
  });
  return { ctx, ops };
};

test('inkPath fills the ink polygon through the canvas context', () => {
  const { ctx, ops } = recordingCtx();
  globalThis.g = ctx;
  inkPath(LINE, 1, { size: 20, color: '#123456' });
  const names = ops.map(([k]) => k);
  assert.ok(names.includes('fill'), 'the polygon is filled');
  assert.ok(ops.filter(([k]) => k === 'lineTo').length > 10, 'a real outline reaches the canvas');
  assert.ok(ops.some(([k]) => k === 'closePath'), 'the path closes');
  globalThis.g = undefined;
});

test('inkPath draws nothing at p=0 or alpha=0', () => {
  const { ctx, ops } = recordingCtx();
  globalThis.g = ctx;
  inkPath(LINE, 0, { size: 20 });
  inkPath(LINE, 1, { size: 20, alpha: 0 });
  assert.equal(ops.filter(([k]) => k === 'fill').length, 0, 'no fill call');
  globalThis.g = undefined;
});

// ── static guard ──────────────────────────────────────────

test('static guard: ink.js stays free of wall-clock randomness', () => {
  const src = readFileSync(path.join(TEMPLATE, 'core', 'ink.js'), 'utf8');
  for (const banned of ['Math.random', 'Date.now', 'new Date', 'performance.now']) {
    assert.ok(!src.includes(banned), `core/ink.js must not contain ${banned} — determinism law`);
  }
});
