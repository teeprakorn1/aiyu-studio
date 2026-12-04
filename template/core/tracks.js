/**
 * @file core/tracks.js — deterministic keyframe/track compiler; keys anchor to talk.js lines/words only.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {
'use strict';

/**
 * Resolve a line-relative time anchor into seconds — the ONLY legal way to position keys.
 * @param {number} lineIdx - talk.js line index
 * @param {number} [frac=0] - fraction through the line 0..1 (0=start, 1=end)
 * @returns {number} timeline seconds
 * @example
 *   track([{ at: atLine(3), v: 0 }, { at: atLine(3, 1), v: 1 }])  // ramp across line 3
 */
function atLine(lineIdx, frac = 0) {
  const ln = L[lineIdx];
  if (!ln) throw new Error('atLine: no talk.js line ' + lineIdx);
  return ln.t0 + ln.dur * frac;
}

/**
 * Resolve a spoken word's start time into seconds — emphasis keyed to the narration itself.
 * @param {number} lineIdx - talk.js line index
 * @param {number|string} word - word index, or exact word text to find
 * @returns {number} timeline seconds; falls back to line start when word timings are absent
 * @example
 *   track([{ at: atWord(3, 'สงคราม'), v: 1 }])
 */
function atWord(lineIdx, word) {
  const ln = L[lineIdx];
  if (!ln) throw new Error('atWord: no talk.js line ' + lineIdx);
  if (ln.words && ln.words.length) {
    const hit = typeof word === 'number'
      ? ln.words[word]
      : ln.words.find(w => w.w === word) ?? ln.words.find(w => w.w && (w.w.includes(word) || word.includes(w.w)));
    if (hit) return hit.t0;
  }
  return ln.t0; // no timing data — degrade to the line start, never invent seconds
}

/**
 * Interpolate two keyframe values of matching shape — number, array, or plain object.
 * Explicit by construction: mismatched shapes throw instead of silently mis-tweening.
 * @param {number|number[]|object} a - start value
 * @param {number|number[]|object} b - end value
 * @param {number} p - progress 0..1
 * @returns {number|number[]|object} interpolated value, same shape as inputs
 */
function mixVal(a, b, p) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * p;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.map((v, i) => v + (b[i] - v) * p);
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const out = {};
    for (const k of Object.keys(a)) {
      if (!(k in b)) throw new Error('mixVal: key "' + k + '" missing in target object');
      out[k] = mixVal(a[k], b[k], p);
    }
    return out;
  }
  throw new Error('mixVal: mismatched keyframe value shapes');
}

/**
 * Compile keyframes into a deterministic evaluator — compile once, evaluate at any t.
 * Keys sort by time (stable); keys sharing the same time collapse with the LATER one in
 * authoring order winning (deterministic override, useful for stepped values). Before the
 * first key the first value holds; after the last key the last value holds. Each segment
 * interpolates with the ease of the key that ENDS it (default linear) applied to segment progress — an ease on the very first key is never used, matching standard keyframe-editor semantics.
 * @param {Array<{at: number, v: number|number[]|object, ease?: function(number): number}>} keys -
 *   keyframes; `at` must come from atLine/atWord or scene progress math, never invented seconds
 * @returns {function(number): (number|number[]|object)} pure evaluator t seconds → value
 * @example
 *   const zoom = track([
 *     { at: atLine(0), v: 1.0 },
 *     { at: atWord(2, 'ยูเครน'), v: 1.3, ease: easeInOut },
 *     { at: atLine(2, 1), v: 1.3 },   // hold
 *     { at: atLine(4), v: 1.0 },
 *   ]);
 *   cam(o, { z0: zoom(o.t) }, () => { ... });
 */
function track(keys) {
  if (!keys.length) throw new Error('track: needs at least one key');
  // stable sort by time — duplicate times resolve by authoring order below
  const sorted = keys.map((k, order) => ({ ...k, order })).sort((a, b) => a.at - b.at || a.order - b.order);
  // collapse duplicate times: later authoring order wins
  const ks = [];
  for (const k of sorted) {
    if (ks.length && ks[ks.length - 1].at === k.at) ks[ks.length - 1] = k;
    else ks.push(k);
  }
  return function evaluate(t) {
    if (t <= ks[0].at) return ks[0].v;
    if (t >= ks[ks.length - 1].at) return ks[ks.length - 1].v;
    // linear scan in fixed order — key counts in scenes are small, determinism is absolute
    for (let i = 1; i < ks.length; i++) {
      if (t < ks[i].at) {
        const a = ks[i - 1], b = ks[i];
        const span = b.at - a.at;
        const raw = span > 0 ? (t - a.at) / span : 1;
        const p = b.ease ? b.ease(clamp01(raw)) : raw;
        return mixVal(a.v, b.v, p);
      }
    }
    return ks[ks.length - 1].v;
  };
}

Object.assign(globalThis, { atLine, atWord, mixVal, track });
})();
