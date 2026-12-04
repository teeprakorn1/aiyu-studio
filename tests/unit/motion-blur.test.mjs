/**
 * @file motion-blur.test.mjs — unit tests for temporal supersampling motion blur pure logic.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shutterSamples, tapWeights, motionBlurPreset } from '../../engine/lib/motion-blur.mjs';

test('shutterSamples: centered symmetric offsets inside the shutter window', () => {
  // 30 fps, 180° → open duration = (1/30) × 0.5 = 1/60 s; window is [-1/120, 1/120]
  const offs = shutterSamples({ fps: 30, angle: 180, samples: 4 });
  assert.equal(offs.length, 4);
  for (const o of offs) {
    assert.ok(o > -1 / 120 && o < 1 / 120, `offset ${o} inside open window`);
  }
  // symmetric around zero: mean of sample centers is exactly the frame time
  const mean = offs.reduce((a, b) => a + b, 0) / offs.length;
  assert.ok(Math.abs(mean) < 1e-15, `centered on frame time, mean=${mean}`);
  // ascending and evenly spaced: slice centers of N equal slices
  const step = (1 / 60) / 4;
  for (let k = 1; k < offs.length; k++) {
    assert.ok(Math.abs(offs[k] - offs[k - 1] - step) < 1e-15, 'uniform slice spacing');
  }
});

test('shutterSamples: angle scales the open duration linearly', () => {
  const narrow = shutterSamples({ fps: 30, angle: 90, samples: 2 });
  const wide = shutterSamples({ fps: 30, angle: 180, samples: 2 });
  // span of offsets scales with angle
  const spanN = narrow[1] - narrow[0];
  const spanW = wide[1] - wide[0];
  assert.ok(Math.abs(spanW / spanN - 2) < 1e-12, '180° spans twice 90°');
});

test('shutterSamples: fps scales the window inversely', () => {
  const slow = shutterSamples({ fps: 30, angle: 180, samples: 2 });
  const fast = shutterSamples({ fps: 60, angle: 180, samples: 2 });
  assert.ok(Math.abs((slow[1] - slow[0]) / (fast[1] - fast[0]) - 2) < 1e-12, '30fps window twice 60fps');
});

test('tapWeights: uniform weights sum to exactly 1 for power-of-two counts', () => {
  for (const n of [4, 8]) {
    const w = tapWeights(n);
    assert.equal(w.length, n);
    assert.ok(w.every(x => x === 1 / n), 'uniform');
    assert.equal(w.reduce((a, b) => a + b, 0), 1, `n=${n} sums to exactly 1 in float64`);
  }
});

test('motionBlurPreset: named presets resolve to shutter parameters', () => {
  assert.deepEqual(motionBlurPreset('off'), { samples: 1, angle: 0 });
  assert.deepEqual(motionBlurPreset('low'), { samples: 4, angle: 180 });
  assert.deepEqual(motionBlurPreset('high'), { samples: 8, angle: 240 });
  assert.throws(() => motionBlurPreset('extreme'), /unknown --motion-blur preset/);
});

test('blur determinism: same inputs produce byte-identical accumulation arithmetic', () => {
  // the float64 accumulation order is fixed: sample-major, pixel-inner — reproducible by construction;
  // this test pins the exact offset sequences so an accidental refactor cannot drift the math
  const a = shutterSamples({ fps: 30, angle: 240, samples: 8 });
  const b = shutterSamples({ fps: 30, angle: 240, samples: 8 });
  assert.deepEqual(a, b);
  // first sample of a 240°/8-tap window at 30fps: -1/90 + (1/45)(0.5)/8 = -1/90 + 1/720
  assert.ok(Math.abs(a[0] - (-(1 / 90) + 1 / 720)) < 1e-15, `first offset ${a[0]}`);
});
