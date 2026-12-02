/**
 * @file base-srnd.test.mjs — srnd is a bit-exact integer-arithmetic hash: pinned parity fixtures,
 * statistical quality smoke, and a static guard against regressing to transcendental functions.
 * Reference values were computed once from the canonical implementation and pinned here so any
 * engine that deviates (or any regression in the arithmetic) fails immediately.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadScripts, TEMPLATE } from '../helpers/load-script.mjs';

const { srnd } = loadScripts(['core/base.js'], ['srnd']);

test('srnd matches pinned reference values (parity fixtures)', () => {
  const pinned = {
    '0': 0.49139764392748475,
    '1': 0.8317172497045249,
    '5': 0.2060674785170704,
    '1000': 0.30864451243542135,
    '-7': 0.050912341102957726,
    '2.5': 0.904883339535445,
    'motes.7.3.x': 0.7837021090090275,
    'rain.3.phase': 0.9435392653103918,
    'a': 0.621685681398958,
  };
  for (const [key, expected] of Object.entries(pinned)) {
    assert.equal(srnd(key), expected, `srnd(${JSON.stringify(key)})`);
  }
  assert.equal(srnd('เมฆ.2.y'), 0.7394095619674772, 'unicode keys hash by UTF-16 code units');
});

test('numeric and string seeds share one path: srnd(5) === srnd("5")', () => {
  assert.equal(srnd(5), srnd('5'));
  assert.equal(srnd(2.5), srnd('2.5'));
  assert.equal(srnd(0), srnd('0'));
});

test('srnd stays in [0, 1) for edge inputs', () => {
  for (const seed of [0, 1, -1, -7, 2.5, 1e9, -1e9, Number.MAX_SAFE_INTEGER, '', 'x', 'a'.repeat(500), '\u{1f600}']) {
    const v = srnd(seed);
    assert.ok(v >= 0 && v < 1, `srnd(${String(seed).slice(0, 20)}) = ${v} outside [0,1)`);
    assert.ok(Number.isFinite(v), 'must be finite');
  }
});

test('srnd is uniform enough for visual scatter (mean and variance smoke)', () => {
  const vals = Array.from({ length: 4000 }, (_, i) => srnd(i));
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
  const variance = vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length;
  assert.ok(Math.abs(mean - 0.5) < 0.02, `mean ${mean} — expected near 0.5`);
  assert.ok(Math.abs(variance - 1 / 12) < 0.01, `variance ${variance} — expected near ${1 / 12}`);
});

test('adjacent seeds are not correlated (the sine-hash weakness must stay fixed)', () => {
  // Pearson correlation between consecutive values — a weak hash drifts with the seed, a good one centres on 0
  const vals = Array.from({ length: 2000 }, (_, i) => srnd(i));
  const n = vals.length - 1;
  const xs = vals.slice(0, n), ys = vals.slice(1);
  const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let cov = 0, vx = 0, vy = 0;
  for (let i = 0; i < n; i++) { cov += (xs[i] - mx) * (ys[i] - my); vx += (xs[i] - mx) ** 2; vy += (ys[i] - my) ** 2; }
  const r = cov / Math.sqrt(vx * vy);
  assert.ok(Math.abs(r) < 0.05, `lag-1 correlation r=${r.toFixed(4)} — expected near 0 for independent seeds`);
});

test('distinct keys never collapse: semantic channels are independent', () => {
  const a = srnd('motes.7.3.x');
  const b = srnd('motes.7.3.y');
  assert.notEqual(a, b, 'sibling channels must differ — a collision here would correlate scatter axes');
});

test('srnd is a pure function of its seed — order independent', () => {
  const first = [srnd('x.1'), srnd('x.2'), srnd('x.3')];
  const second = [srnd('x.3'), srnd('x.2'), srnd('x.1')];
  assert.deepEqual([first[0], first[1], first[2]], [second[2], second[1], second[0]]);
});

test('static guard: the srnd implementation must never return to transcendental functions', () => {
  const src = readFileSync(path.join(TEMPLATE, 'core', 'base.js'), 'utf8');
  const srndZone = src.slice(src.indexOf('const fnv1a'), src.indexOf('const finiteArg'));
  for (const fn of ['Math.sin', 'Math.cos', 'Math.tan', 'Math.exp', 'Math.log', 'Math.sqrt', 'Math.pow']) {
    assert.ok(!srndZone.includes(fn), `srnd/fnv1a implementation must stay integer-only — found ${fn}`);
  }
});
