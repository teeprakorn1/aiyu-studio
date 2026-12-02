/**
 * @file transitions.test.mjs — unit tests for features/transitions.js + shot() st/sd context.
 * The overlay is a pure function of t: envelope must be zero at window edges, peak at the cut,
 * and validation must reject malformed declarations loudly.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const LINES = [
  { t0: 0.0, dur: 2.0 },
  { t0: 2.0, dur: 2.0 },
  { t0: 4.0, dur: 2.0 },
  { t0: 6.0, dur: 2.0 },
];

const load = () => {
  globalThis.TALK = { lines: LINES, dur: 8 };
  return loadScripts(
    ['core/base.js', 'core/registry.js', 'core/motion.js', 'features/transitions.js', 'core/runtime.js'],
    ['defineTransitions', 'defineScenes', 'runtimeConfig', 'shot'],
  );
};

/** Minimal 2d-context stand-in that records fillRect calls. */
const fakeCtx = () => {
  const calls = [];
  return {
    calls,
    save() {}, restore() {},
    fillRect(x, y, w, h) { calls.push({ x, y, w, h, alpha: this.globalAlpha, fill: this.fillStyle }); },
  };
};

test('shot() exposes scene-local time st and duration sd', () => {
  const { defineScenes, shot } = load();
  const scene = () => {};
  defineScenes([[2, scene], [Infinity, scene]]);
  const mid0 = shot(1.0);   // scene 0: lines 0-1 -> t in [0,4)
  assert.equal(mid0.st, 1.0);
  assert.equal(mid0.sd, 4.0);
  const mid1 = shot(5.0);   // scene 1: lines 2-3 -> t in [4,8)
  assert.equal(mid1.st, 1.0);
  assert.equal(mid1.sd, 4.0);
  const edge = shot(4.0);   // exactly on the boundary belongs to scene 1
  assert.equal(edge.st, 0);
  assert.equal(edge.sd, 4.0);
});

test('defineTransitions validates declarations loudly', () => {
  const { defineTransitions } = load();
  assert.throws(() => defineTransitions(null), /expected a \{lineIndex: spec\} object/);
  assert.throws(() => defineTransitions({ 1: { type: 'bogus' } }), /unknown type 'bogus'/);
  assert.throws(() => defineTransitions({ 99: { type: 'ink' } }), /dialogue line index/);
  assert.throws(() => defineTransitions({ 1: { type: 'ink', dur: 0 } }), /dur must be positive/);
  assert.throws(() => defineTransitions({ 1: { type: 'ink', peak: 1.5 } }), /peak must be in \(0, 1\]/);
  assert.throws(() => defineTransitions({ 1: { type: 'ink', peak: 0 } }), /peak must be in \(0, 1\]/);
});

test('ink transition peaks at the boundary and is clear at window edges', () => {
  const { defineTransitions, runtimeConfig } = load();
  defineTransitions({ 2: { type: 'ink' } });   // boundary at L[2].t0 = 4.0, dur .36 -> window [3.82, 4.18]
  const overlays = runtimeConfig().overlays;
  assert.equal(overlays.length, 1);
  assert.equal(overlays[0].order, 90, 'transitions draw after every scene overlay');

  const g = fakeCtx();
  globalThis.g = g;
  const draw = overlays[0].fn;

  draw({ t: 3.0 });  // far outside
  draw({ t: 3.82 }); // exact window start -> q = 0 -> skipped
  draw({ t: 4.18 }); // exact window end -> q = 1 -> skipped
  assert.equal(g.calls.length, 0, 'no cover outside the window');

  draw({ t: 4.0 });  // the cut itself -> peak
  assert.equal(g.calls.length, 1);
  assert.ok(Math.abs(g.calls[0].alpha - 0.92) < 1e-9, `peak alpha ${g.calls[0].alpha}`);
  assert.equal(g.calls[0].fill, 'rgb(96,74,48)', 'ink dips sepia');
  assert.deepEqual([g.calls[0].x, g.calls[0].y, g.calls[0].w, g.calls[0].h], [0, 0, 1080, 1920]);

  draw({ t: 3.91 }); // quarter into the window -> sin(pi*0.25) ~= .707 of peak
  const mid = g.calls[1].alpha;
  assert.ok(mid > 0.5 && mid < 0.7, `rising edge alpha ${mid}`);
});

test('flash uses the white peak and honors dur/peak overrides', () => {
  const { defineTransitions, runtimeConfig } = load();
  defineTransitions({ 2: { type: 'flash', dur: 0.2, peak: 0.5 } });
  const draw = runtimeConfig().overlays[0].fn;
  const g = fakeCtx();
  globalThis.g = g;
  draw({ t: 4.0 });   // boundary L[2].t0 = 4.0
  assert.equal(g.calls[0].alpha, 0.5);
  assert.equal(g.calls[0].fill, 'rgb(255,255,255)');
  draw({ t: 4.15 });  // outside the shorter 0.2 s window [3.9, 4.1]
  assert.equal(g.calls.length, 1);
});

test('repeated defineTransitions calls share one overlay registration', () => {
  const { defineTransitions, runtimeConfig } = load();
  defineTransitions({ 1: { type: 'ink' } });
  defineTransitions({ 2: { type: 'flash' } });
  assert.equal(runtimeConfig().overlays.length, 1, 'one overlay serves all boundaries');
  const g = fakeCtx();
  globalThis.g = g;
  runtimeConfig().overlays[0].fn({ t: 2.0 });  // boundary line 1 -> L[1].t0
  assert.equal(g.calls.length, 1);
  assert.equal(g.calls[0].fill, 'rgb(96,74,48)');
});
