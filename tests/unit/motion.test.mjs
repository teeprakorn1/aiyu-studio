/**
 * @file motion.test.mjs — unit tests for core/motion.js curves (the determinism crown jewels).
 * These curves drive every visual in every production; a regression here corrupts all output.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const { ease, easeInOut, easeBack, easeElastic, springy, clamp01, lerp, rv, wordT, rvw, stepT, stepFrame } =
  loadScripts(['core/base.js', 'core/motion.js'], ['ease', 'easeInOut', 'easeBack', 'easeElastic', 'springy', 'clamp01', 'lerp', 'rv', 'wordT', 'rvw', 'stepT', 'stepFrame']);

const STEPS = Array.from({ length: 101 }, (_, i) => i / 100);

test('all curves are finite (no NaN/Infinity) across [0,1]', () => {
  for (const fn of [ease, easeInOut, easeBack, easeElastic, springy]) {
    for (const p of STEPS) assert.ok(Number.isFinite(fn(p)), `${fn.name}(${p}) not finite`);
  }
});

test('ease endpoints exact, monotonic, never overshoots', () => {
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  for (let i = 1; i < STEPS.length; i++) assert.ok(ease(STEPS[i]) >= ease(STEPS[i - 1]));
  for (const p of STEPS) assert.ok(ease(p) <= 1);
});

test('easeInOut symmetric-ish endpoints exact', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.ok(Math.abs(easeInOut(0.5) - 0.5) < 1e-9);
});

test('easeBack overshoots but settles exactly at 1', () => {
  assert.equal(easeBack(1), 1);
  assert.ok(Math.max(...STEPS.map(easeBack)) > 1.05, 'must overshoot visibly');
});

test('easeElastic endpoints exact, oscillates around 1 mid-flight', () => {
  assert.equal(easeElastic(0), 0);
  assert.equal(easeElastic(1), 1);
  assert.ok(STEPS.some(p => easeElastic(p) > 1) && STEPS.some(p => easeElastic(p) < 1 && p > 0.3));
});

test('springy overshoots then settles — exact damped harmonic physics', () => {
  assert.equal(springy(0), 0);
  const peak = Math.max(...STEPS.map(p => springy(p)));
  assert.ok(peak > 1.1 && peak < 1.35, `overshoot in sane range, got ${peak}`);
  assert.ok(Math.abs(springy(1) - 1) < 0.01, 'settled at end');
});

test('springy stiffness/damping params change behavior', () => {
  const stiff = springy(0.3, 300, 12);
  const soft = springy(0.3, 80, 12);
  assert.notEqual(stiff, soft);
});

test('curves are pure — same input, same output, always', () => {
  for (let i = 0; i < 10; i++) assert.equal(springy(0.42), springy(0.42));
});

test('clamp01/lerp primitives', () => {
  assert.equal(clamp01(2), 1);
  assert.equal(clamp01(-1), 0);
  assert.equal(lerp(10, 20, 0.5), 15);
});

test('rv line-scoped reveal: 0 before line, ramps during, 1 after', () => {
  assert.equal(rv({ i: 1, lp: 0.5 }, 3), 0);        // line not reached yet
  assert.equal(rv({ i: 3, lp: 0.5 }, 3, 1), 0.5);   // mid-reveal on its own line
  assert.equal(rv({ i: 4, lp: 0 }, 3), 1);          // after the line
});

/* ---- wordT / rvw — keyword-beat reveal helpers (v0.4.0) ---- */

const LINE = {
  t0: 10, dur: 4, txt: 'the price hit 42 today',
  words: [
    { w: 'the', t0: 10.0 }, { w: 'price', t0: 10.4 }, { w: 'hit', t0: 11.0 }, { w: '42', t0: 11.5 },
  ],
};

test('wordT returns absolute time of first matching word', () => {
  assert.equal(wordT(LINE, '42'), 11.5);
  assert.equal(wordT(LINE, 'price'), 10.4);
});

test('wordT normalizes punctuation and case', () => {
  const ln = { t0: 0, dur: 1, words: [{ w: '42,', t0: 0.3 }] };
  assert.equal(wordT(ln, '42'), 0.3);
  assert.equal(wordT(ln, '42!'), 0.3);
});

test('wordT substring tolerance both directions (Thai subword reality)', () => {
  const ln = { t0: 0, dur: 2, words: [{ w: 'ราคา', t0: 0.5 }] };
  assert.equal(wordT(ln, 'ราคาสินค้า'), 0.5);  // needle contains candidate
  assert.equal(wordT(ln, 'รา'), 0.5);          // candidate contains needle
});

test('wordT null when no words, empty needle, or no match', () => {
  assert.equal(wordT({ t0: 0, dur: 1 }, 'x'), null);
  assert.equal(wordT(LINE, ''), null);
  assert.equal(wordT(LINE, 'zzzz'), null);
});

test('rvw is 0 before the keyword and ramps only after it', () => {
  // word 42 at offset 1.5s into a 4s line; lp 0.3 -> tline 1.2 (before) -> 0
  assert.equal(rvw({ i: 0, lp: 0.3, line: LINE }, 0, '42'), 0);
  // exactly at the word -> still 0 (reveal starts at the word)
  assert.equal(rvw({ i: 0, lp: 1.5 / 4, line: LINE }, 0, '42'), 0);
  // halfway through the remaining 2.5s -> wp 0.5 -> min(1, 0.5*1.7) = 0.85
  assert.ok(Math.abs(rvw({ i: 0, lp: 2.75 / 4, line: LINE }, 0, '42') - 0.85) < 1e-9);
});

test('rvw line-index envelope matches rv: 0 before line, 1 after', () => {
  assert.equal(rvw({ i: 0, lp: 0.9, line: LINE }, 1, '42'), 0);   // i < n
  assert.equal(rvw({ i: 2, lp: 0, line: LINE }, 1, '42'), 1);     // i > n
});

test('rvw FALLBACK CONTRACT: identical to rv when words absent or needle unmatched', () => {
  for (const lp of [0, 0.25, 0.5, 0.9, 1]) {
    // no words at all
    const bare = { t0: 10, dur: 4 };
    assert.equal(rvw({ i: 0, lp, line: bare }, 0, '42'), rv({ i: 0, lp, line: bare }, 0));
    // words present but needle absent
    assert.equal(rvw({ i: 0, lp, line: LINE }, 0, 'zzzz'), rv({ i: 0, lp, line: LINE }, 0));
  }
});

test('rvw degrades to rv when word sits at the very end (no room to ramp)', () => {
  const tail = { t0: 10, dur: 4, words: [{ w: 'end', t0: 13.9999 }] };
  assert.equal(rvw({ i: 0, lp: 0.5, line: tail }, 0, 'end'), rv({ i: 0, lp: 0.5, line: tail }, 0));
});

test('rvw is deterministic — same input, same output (parallel chunk safety)', () => {
  const a = rvw({ i: 0, lp: 0.7, line: LINE }, 0, 'price');
  const b = rvw({ i: 0, lp: 0.7, line: LINE }, 0, 'price');
  assert.equal(a, b);
});

// ---------- impact choreography ----------

const { shakeAmp, stampIn, breath } = loadScripts(['core/base.js', 'core/motion.js'], ['shakeAmp', 'stampIn', 'breath']);

test('shakeAmp is zero outside the ~0.21s window and decays through six steps', () => {
  const t0 = 5;
  assert.deepEqual(shakeAmp(t0 - 0.01, t0, 10), { x: 0, y: 0 });
  assert.deepEqual(shakeAmp(t0 + 0.22, t0, 10), { x: 0, y: 0 });
  const first = shakeAmp(t0, t0, 10);
  assert.ok(Math.hypot(first.x, first.y) <= 10.001, 'first step at full amplitude');
  const late = shakeAmp(t0 + 0.18, t0, 10);   // step 5 -> key 0.2 * 10 = 2px max
  assert.ok(Math.hypot(late.x, late.y) <= 2.001, `late step decayed, got ${Math.hypot(late.x, late.y)}`);
});

test('shakeAmp is deterministic per impact time and varies direction by t0', () => {
  const a = shakeAmp(5.01, 5, 12);
  const b = shakeAmp(5.01, 5, 12);
  assert.deepEqual(a, b);
  const c = shakeAmp(9.01, 9, 12);
  assert.notDeepEqual(a, c, 'different impact times shake along different axes');
});

test('stampIn slams from ~2.3x to 1 with alpha fade-in and settling rotation', () => {
  const t0 = 3;
  const before = stampIn(t0 - 0.01, t0, { rot: 0.4 });
  assert.equal(before.alpha, 0);
  assert.ok(before.k > 2, 'starts big');
  const hit = stampIn(t0 + 0.22, t0, { rot: 0.4 });
  assert.equal(hit.k, 1);
  assert.equal(hit.alpha, 1);
  assert.equal(hit.rot, 0);
  const mid = stampIn(t0 + 0.11, t0);
  assert.ok(mid.k > 1 && mid.k < 2, `mid-flight scale ${mid.k}`);
  assert.ok(mid.alpha >= 0.5, 'alpha fades in over first 20%');
});

test('breath oscillates around 1 with the configured period and amplitude', () => {
  const mid = breath(0);                    // sin(0) = 0 -> exactly 1
  assert.equal(mid, 1);
  const peak = breath(1.1 / 4);             // quarter period -> max
  assert.ok(Math.abs(peak - 1.015) < 1e-9);
  const trough = breath(3.3 / 4);           // three-quarter period -> min
  assert.ok(Math.abs(trough - 0.985) < 1e-9);
  const custom = breath(0.5, { rate: 2, amt: 0.1 });
  assert.ok(Math.abs(custom - (1 + 0.1 * Math.sin(Math.PI * 0.5))) < 1e-9);
});

test('stepT quantizes down to the pose grid and never up', () => {
  assert.equal(stepT(0), 0);
  assert.equal(stepT(0.099), 0);
  assert.ok(Math.abs(stepT(0.1) - 0.1) < 1e-9);
  assert.ok(Math.abs(stepT(0.35) - 0.3) < 1e-9);
  assert.ok(Math.abs(stepT(1.0, 0.25) - 1.0) < 1e-9);
  for (const t of [0.07, 0.5, 2.33, 9.99]) assert.ok(stepT(t) <= t, 'never rounds up');
});

test('stepT is monotone and constant within a step', () => {
  assert.equal(stepT(0.101), stepT(0.199));
  assert.notEqual(stepT(0.199), stepT(0.201));
  let prev = -1;
  for (let t = 0; t < 3; t += 0.013) {
    const q = stepT(t);
    assert.ok(q >= prev, 'monotone non-decreasing');
    prev = q;
  }
});

test('stepFrame returns integer grid indexes for srnd keys', () => {
  assert.equal(stepFrame(0), 0);
  assert.equal(stepFrame(0.099), 0);
  assert.equal(stepFrame(0.1), 1);
  assert.equal(stepFrame(2.35), 23);
  assert.ok(Number.isInteger(stepFrame(5.678, 0.125)));
});

// ---------- extended easing library: customEase LUT + manim rate functions (MIT ports) ----------

const { customEase, smoothSig, thereAndBack, thereAndBackPause, lingering, expDecay, easeWiggle, squishRate } =
  loadScripts(['core/base.js', 'core/motion.js'], ['customEase', 'smoothSig', 'thereAndBack', 'thereAndBackPause', 'lingering', 'expDecay', 'easeWiggle', 'squishRate']);

test('customEase endpoints exact regardless of control points', () => {
  for (const pts of [[0.25, 0.1, 0.25, 1], [0, 0, 1, 1], [0.5, 1.5, 0.5, -0.5]]) {
    const fn = customEase(...pts);
    assert.equal(fn(0), 0);
    assert.equal(fn(1), 1);
  }
});

test('customEase with identity control points approximates linear', () => {
  const fn = customEase(1 / 3, 1 / 3, 2 / 3, 2 / 3);
  for (const p of [0.25, 0.5, 0.75]) assert.ok(Math.abs(fn(p) - p) < 0.01, `fn(${p}) ≈ ${p}, got ${fn(p)}`);
});

test('customEase lookup is deterministic — repeated evaluation identical', () => {
  const fn = customEase(0.7, 0, 0.3, 1);
  for (let i = 0; i < 10; i++) assert.equal(fn(0.37), fn(0.37));
  // independently compiled tables agree exactly
  assert.equal(customEase(0.7, 0, 0.3, 1)(0.42), customEase(0.7, 0, 0.3, 1)(0.42));
});

test('customEase monotonic when control x in [0,1]', () => {
  const fn = customEase(0.25, 0.1, 0.25, 1);  // css ease-in-out-ish
  let prev = -1;
  for (const p of STEPS) {
    const v = fn(p);
    assert.ok(v >= prev - 1e-12, `non-monotonic at ${p}`);
    assert.ok(Number.isFinite(v));
    prev = v;
  }
});

test('customEase supports overshooting y control points for anticipation curves', () => {
  const fn = customEase(0.5, -0.3, 0.5, 1.3);
  assert.ok(STEPS.some(p => fn(p) < 0), 'dips below zero');
  assert.ok(STEPS.some(p => fn(p) > 1), 'overshoots one');
  assert.equal(fn(0), 0);
  assert.equal(fn(1), 1);
});

test('smoothSig endpoints exact and symmetric midpoint', () => {
  assert.equal(smoothSig(0), 0);
  assert.equal(smoothSig(1), 1);
  assert.ok(Math.abs(smoothSig(0.5) - 0.5) < 1e-9);
});

test('smoothSig monotonic and steeper with higher inflection', () => {
  let prev = -1;
  for (const p of STEPS) {
    assert.ok(smoothSig(p) >= prev - 1e-12);
    prev = smoothSig(p);
  }
  assert.ok(smoothSig(0.3, 20) < smoothSig(0.3, 4), 'sharper inflection = slower start');
});

test('thereAndBack peaks at midpoint and returns to zero', () => {
  assert.equal(thereAndBack(0), 0);
  assert.equal(thereAndBack(1), 0);
  assert.ok(Math.abs(thereAndBack(0.5) - 1) < 1e-9);
  // symmetric
  for (const p of [0.1, 0.3, 0.42]) assert.ok(Math.abs(thereAndBack(p) - thereAndBack(1 - p)) < 1e-9);
});

test('thereAndBackPause holds exactly 1 through the central pause', () => {
  assert.equal(thereAndBackPause(0), 0);
  assert.equal(thereAndBackPause(1), 0);
  // pause window is [0.5 - r/2, 0.5 + r/2] = [1/3, 2/3] for r = 1/3
  for (const p of [0.34, 0.5, 0.66]) assert.equal(thereAndBackPause(p), 1);
  assert.ok(thereAndBackPause(0.1) < 1, 'rising before the pause');
});

test('lingering reaches 1 by 0.8 and stays — arrive-early rest', () => {
  assert.equal(lingering(0), 0);
  assert.equal(lingering(0.8), 1);
  assert.equal(lingering(1), 1);
  assert.equal(lingering(0.4), 0.5);
});

test('expDecay fast start asymptotic finish, monotone', () => {
  assert.equal(expDecay(0), 0);
  assert.ok(expDecay(1) > 0.999, 'effectively settled at end');
  assert.ok(expDecay(0.1) > expDecay(0.05), 'monotone rise');
  assert.ok(expDecay(0.2) - expDecay(0.1) < expDecay(0.1) - expDecay(0), 'decelerating');
});

test('easeWiggle zero at both ends, oscillates signed in between', () => {
  assert.equal(easeWiggle(0), 0);
  assert.ok(Math.abs(easeWiggle(1)) < 1e-9);
  const vals = STEPS.map(p => easeWiggle(p));
  assert.ok(vals.some(v => v > 0.1) && vals.some(v => v < -0.1), 'signed oscillation');
});

test('squishRate pins endpoints outside the sub-window and rescales inside', () => {
  const fn = squishRate(p => p * p, 0.4, 0.6);
  assert.equal(fn(0.2), 0);      // before a -> fn(0)
  assert.equal(fn(0.9), 1);      // after b -> fn(1)
  assert.equal(fn(0.5), 0.25);   // midpoint of window -> fn(0.5)
  assert.equal(fn(0.4), 0);
  assert.equal(fn(0.6), 1);
});

test('all extended eases are finite across [0,1] and deterministic', () => {
  const fns = [smoothSig, thereAndBack, thereAndBackPause, lingering, expDecay, easeWiggle];
  for (const fn of fns) {
    for (const p of STEPS) assert.ok(Number.isFinite(fn(p)), `${fn.name}(${p}) not finite`);
    assert.equal(fn(0.42), fn(0.42), `${fn.name} deterministic`);
  }
});

// ---------- stagger/distribute + loop-time helpers ----------

const { staggerOrder, staggerT, staggerP, wrapT, loopP, yoyoP, repeatP } =
  loadScripts(['core/base.js', 'core/motion.js'], ['staggerOrder', 'staggerT', 'staggerP', 'wrapT', 'loopP', 'yoyoP', 'repeatP']);

test('staggerOrder start/end are exact mirrors covering [0,1]', () => {
  assert.equal(staggerOrder(0, 4, { from: 'start' }), 0);
  assert.equal(staggerOrder(3, 4, { from: 'start' }), 1);
  assert.equal(staggerOrder(0, 4, { from: 'end' }), 1);
  assert.equal(staggerOrder(3, 4, { from: 'end' }), 0);
});

test('staggerOrder center: middle item first, edges last, deterministic tiebreak', () => {
  const n = 5;
  const positions = Array.from({ length: n }, (_, i) => staggerOrder(i, n, { from: 'center' }));
  assert.equal(positions[2], 0, 'exact center goes first');
  const edgeMin = Math.min(positions[0], positions[4]);
  assert.ok(edgeMin > positions[1], 'edges after inner items');
  // full coverage — positions are a permutation of 0..1 steps
  assert.deepEqual([...positions].sort((a, b) => a - b), [0, 0.25, 0.5, 0.75, 1]);
});

test('staggerOrder edges is the inverse ranking of center', () => {
  const n = 5;
  const c = Array.from({ length: n }, (_, i) => staggerOrder(i, n, { from: 'center' }));
  const e = Array.from({ length: n }, (_, i) => staggerOrder(i, n, { from: 'edges' }));
  assert.equal(e[2], 1, 'center goes last in edges mode');
  assert.deepEqual([...e].sort((a, b) => a - b), [0, 0.25, 0.5, 0.75, 1]);
  assert.notDeepEqual(c, e);
});

test('staggerOrder random is deterministic per seed and covers all positions', () => {
  const a = Array.from({ length: 6 }, (_, i) => staggerOrder(i, 6, { from: 'random', seed: 'chip.row' }));
  const b = Array.from({ length: 6 }, (_, i) => staggerOrder(i, 6, { from: 'random', seed: 'chip.row' }));
  assert.deepEqual(a, b, 'same seed same order');
  assert.deepEqual([...a].sort((x, y) => x - y).map(v => Math.round(v * 5)), [0, 1, 2, 3, 4, 5], 'permutation');
  const c = Array.from({ length: 6 }, (_, i) => staggerOrder(i, 6, { from: 'random', seed: 'other' }));
  assert.notDeepEqual(a, c, 'different seeds reshuffle');
});

test('staggerT window mode: last item finishes exactly at window end', () => {
  const n = 4, span = 0.5;
  for (let i = 0; i < n; i++) {
    const { start, dur } = staggerT(i, n, { span });
    assert.ok(start + dur <= 1 + 1e-12, `item ${i} ends within window`);
  }
  const last = staggerT(3, n, { span });
  assert.ok(Math.abs(last.start + last.dur - 1) < 1e-12, 'normalized total time — last ends at 1');
});

test('staggerT fixed mode: starts grow by absolute gap regardless of n', () => {
  const a = staggerT(1, 3, { mode: 'fixed', gap: 0.1, span: 0.5 });
  const b = staggerT(1, 10, { mode: 'fixed', gap: 0.1, span: 0.5 });
  assert.equal(a.start, b.start, 'fixed delay independent of count');
  assert.ok(Math.abs(a.start - 0.1) < 1e-12, 'second item (rank 1) at 1*gap');
});

test('staggerP item progress: 0 before, ramps during, pinned 1 after — never re-animates', () => {
  const p0 = staggerP(0, 0, 4, { span: 0.5 });
  assert.equal(p0, 0);
  const firstMid = staggerP(0.25, 0, 4, { span: 0.5 });
  assert.equal(firstMid, 0.5);
  const lastLate = staggerP(1, 3, 4, { span: 0.5 });
  assert.equal(lastLate, 1);
  const firstDone = staggerP(0.9, 0, 4, { span: 0.5 });
  assert.equal(firstDone, 1, 'first item long finished — stays 1');
});

test('staggerP with ease remaps positions deterministically', () => {
  const fn = p => p * p;
  const a = staggerP(0.5, 1, 4, { ease: fn });
  assert.equal(a, staggerP(0.5, 1, 4, { ease: fn }));
});

test('wrapT handles negative time correctly where % fails', () => {
  assert.equal(wrapT(0, 2), 0);
  assert.ok(Math.abs(wrapT(2.5, 2) - 0.5) < 1e-12);
  assert.ok(Math.abs(wrapT(-0.5, 2) - 1.5) < 1e-12, 'negative wraps positive');
  assert.ok(wrapT(-4, 2) < 1e-12);
});

test('loopP sawtooth exact cycle boundaries', () => {
  assert.equal(loopP(0, 2), 0);
  assert.equal(loopP(1, 2), 0.5);
  assert.ok(loopP(2, 2) < 1e-12, 'exact wrap at period');
  assert.ok(Math.abs(loopP(-0.5, 2) - 0.75) < 1e-12);
});

test('yoyoP triangle turning points exact', () => {
  assert.equal(yoyoP(0, 2), 0);
  assert.equal(yoyoP(1, 2), 1, 'peak at half period');
  assert.ok(yoyoP(2, 2) < 1e-12, 'returns to 0 at full period');
  assert.equal(yoyoP(0.5, 2), 0.5);
  assert.equal(yoyoP(1.5, 2), 0.5, 'symmetric descent');
});

test('repeatP pins at 1 during the delay then restarts at 0', () => {
  // period 1s, delay 0.5s -> cycle 1.5s
  assert.equal(repeatP(0, 1, 0.5), 0);
  assert.equal(repeatP(0.5, 1, 0.5), 0.5);
  assert.equal(repeatP(1.25, 1, 0.5), 1, 'delay window holds end state');
  assert.ok(repeatP(1.5, 1, 0.5) < 1e-12, 'next cycle restarts at 0');
  assert.equal(repeatP(2.0, 1, 0.5), 0.5, 'second cycle progresses normally — progress is relative to period');
  assert.equal(repeatP(1.25, 1, 0), 0.25, 'zero delay degrades to plain loop');
});

test('loop helpers deterministic and finite across wide time range', () => {
  for (const t of [-10, -0.001, 0, 0.3, 5.5, 999.7]) {
    for (const fn of [loopP, yoyoP]) {
      assert.ok(Number.isFinite(fn(t, 0.7)) && fn(t, 0.7) >= 0 && fn(t, 0.7) <= 1 + 1e-12);
      assert.equal(fn(t, 0.7), fn(t, 0.7));
    }
  }
});

// ---------- within-scene motion grammar: waterfall, nudge, zoom swap ----------

const { waterfallT, nudge, zoomSwap } =
  loadScripts(['core/base.js', 'core/motion.js'], ['waterfallT', 'nudge', 'zoomSwap']);

test('waterfallT: last item finishes exactly at window end, gaps shrink geometrically', () => {
  const n = 5, span = 0.45;
  const ws = Array.from({ length: n }, (_, i) => waterfallT(i, n, { span }));
  const last = ws[n - 1];
  assert.ok(Math.abs(last.start + last.dur - 1) < 1e-9, 'normalized to window end');
  // gaps between consecutive starts must shrink by ~0.84 each step
  const gaps = [];
  for (let i = 1; i < n; i++) gaps.push(ws[i].start - ws[i - 1].start);
  for (let i = 1; i < gaps.length; i++) {
    assert.ok(Math.abs(gaps[i] / gaps[i - 1] - 0.84) < 1e-9, `gap ratio ${gaps[i] / gaps[i - 1]}`);
  }
});

test('waterfallT: uniform gaps when shrink=1, deterministic repeat evaluation', () => {
  const a = waterfallT(2, 4, { shrink: 1 });
  const b = waterfallT(2, 4, { shrink: 1 });
  assert.deepEqual(a, b);
  const w0 = waterfallT(0, 4, { shrink: 1 });
  const w1 = waterfallT(1, 4, { shrink: 1 });
  const w2 = waterfallT(2, 4, { shrink: 1 });
  assert.ok(Math.abs((w1.start - w0.start) - (w2.start - w1.start)) < 1e-12, 'uniform spacing');
});

test('waterfallT single item starts at 0', () => {
  assert.deepEqual(waterfallT(0, 1), { start: 0, dur: 0.45 });
});

test('nudge endpoints exact and distance fractions land at segment boundaries', () => {
  assert.equal(nudge(0), 0);
  assert.equal(nudge(1), 1);
  assert.ok(Math.abs(nudge(0.2) - 0.10) < 1e-12, '10% distance at 20% time');
  assert.ok(Math.abs(nudge(0.38) - 0.75) < 1e-12, '75% distance at 38% time — fast middle carry');
});

test('nudge is slow-fast-slow: mid segment velocity highest', () => {
  const v1 = (nudge(0.1) - nudge(0.05)) / 0.05;
  const v2 = (nudge(0.3) - nudge(0.25)) / 0.05;
  const v3 = (nudge(0.8) - nudge(0.75)) / 0.05;
  assert.ok(v2 > v1 && v2 > v3, `fast carry ${v2} vs ${v1}/${v3}`);
  assert.ok(v3 < v1, 'long slow settle');
  let prev = -1;
  for (const p of STEPS) { assert.ok(nudge(p) >= prev); prev = nudge(p); }
});

test('zoomSwap endpoints: outgoing starts clean, incoming ends clean', () => {
  const s0 = zoomSwap(0);
  assert.deepEqual([s0.outK, s0.outA, s0.outB], [1, 1, 0]);
  assert.equal(s0.inA, 0);
  const s1 = zoomSwap(1);
  assert.deepEqual([s1.inK, s1.inA, s1.inB], [1, 1, 0]);
  assert.equal(s1.outA, 0);
});

test('zoomSwap crossover: both ghosted mid-swap, monotonic alpha handoff', () => {
  const mid = zoomSwap(0.5);
  assert.ok(mid.outA < 0.05 && mid.inA < 0.05, 'both transparent at the crossover');
  assert.ok(mid.outB > 9 && mid.inB > 9, 'both blurred at the crossover');
  // alpha never negative or above 1 anywhere
  for (const p of STEPS) {
    const s = zoomSwap(p);
    for (const k of ['outA', 'inA']) assert.ok(s[k] >= 0 && s[k] <= 1, `${k} bounded at ${p}`);
    assert.ok(Number.isFinite(s.outK) && Number.isFinite(s.inK));
  }
});
