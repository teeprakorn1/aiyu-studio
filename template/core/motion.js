/**
 * @file core/motion.js — deterministic motion curves — ease family, springy physics, the rv() reveal helper, and impact choreography (shake/stamp/breath).
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {

/**
 * Cubic ease-out — fast start, gentle settle, never overshoots. Safe for alpha.
 * @param {number} p - progress 0..1 (clamped internally)
 * @returns {number} eased progress 0..1
 */
const ease = p => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);

/* Motion curves — deterministic pure functions of progress p (0..1), safe for parallel
 * chunk rendering: same t in, same value out, no simulation state.
 * ease(p) cubic ease-out — never overshoots, use for alpha
 * easeInOut(p) cubic in-out — gentle symmetric ramps
 * easeBack(p) overshoots to ~1.1 then settles — snappy pop-in
 * easeElastic(p) rubber-band wobble — playful settle
 * springy(p, stiffness, damping) exact damped-harmonic response (mass=1, closed form) —
 * physical bounce; stiffer = faster, less damping = more overshoot.
 * Curves may overshoot past 1 by design: use them for scale/position, not alpha. */
/**
 * Cubic ease-in-out — gentle symmetric ramp, slow at both ends.
 * @param {number} p - progress 0..1 (clamped internally)
 * @returns {number} eased progress 0..1
 */
const easeInOut = p => { p = clamp01(p); return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
/**
 * Overshooting ease-out — pops to ~1.1 then settles exactly at 1. Use for scale/position, not alpha.
 * @param {number} p - progress 0..1 (clamped internally)
 * @returns {number} eased progress, may exceed 1 mid-flight, exactly 1 at p = 1
 */
const easeBack = p => { p = clamp01(p); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
/**
 * Rubber-band ease-out — wobbles around 1 before settling. Use for playful motion, not alpha.
 * @param {number} p - progress 0..1 (clamped internally)
 * @returns {number} eased progress, oscillates around 1 mid-flight, exactly 1 at p = 1
 */
const easeElastic = p => { p = clamp01(p); if (p === 0 || p === 1) return p; const c4 = (2 * Math.PI) / 3; return Math.pow(2, -10 * p) * Math.sin((p * 10 - .75) * c4) + 1; };
/**
 * Exact damped-harmonic spring response (mass = 1, closed form) — physical bounce.
 * Stiffer = faster, less damping = more overshoot.
 * @param {number} p - progress 0..1; returns 0 at p <= 0
 * @param {number} [stiffness=170] - spring stiffness (omega-zero squared)
 * @param {number} [damping=12] - damping coefficient; critical damping is 2 * sqrt(stiffness)
 * @returns {number} spring position, overshoots then settles at 1
 */
const springy = (p, stiffness = 170, damping = 12) => {
  if (p <= 0) return 0;
  const w0 = Math.sqrt(stiffness), z = Math.min(.999, damping / (2 * w0));
  const wd = w0 * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w0 * p) * (Math.cos(wd * p) + (z * w0 / wd) * Math.sin(wd * p));
};


/**
 * Line-scoped reveal progress: 0 before line n, ramps 0→1 during line n, stays 1 after.
 * Use for any element that appears at a line and must not re-animate on later lines.
 * @param {object} o - render context (.i current line index, .lp line progress 0..1)
 * @param {number} n - line index the reveal belongs to
 * @param {number} [r=1.7] - ramp rate; 1 fills the whole line, higher snaps faster
 * @returns {number} progress 0..1
 */
const rv = (o, n, r = 1.7) => o.i < n ? 0 : o.i === n ? Math.min(1, o.lp * r) : 1;

/* Word-level reveal helpers — keyword-beat triggering: scene elements pop exactly when the
 * narration speaks a keyword, not at line start. Word timing comes from talk.js line.words
 * (tts-gen word boundaries, auto-segment emission, or phoneme alignment).
 * IRON RULE — fallback contract: if the line has no word timing or the needle is not found,
 * rvw degrades to plain rv(). Scenes must never break because word data is absent. */

// normalize for fuzzy word matching — lowercase, strip non-letters (Thai subword tolerance)
const wnorm = s => String(s == null ? '' : s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Find the absolute time (seconds) of the first word in line ln matching needle.
 * @param {object} ln - talk.js line object with optional .words [{w,t0,t1}]
 * @param {string} needle - keyword to find; matches if either contains the other after normalization
 * @returns {number|null} absolute seconds of word start, or null when unavailable/unmatched */
const wordT = (ln, needle) => {
  if (!ln || !ln.words || !ln.words.length) return null;
  const target = wnorm(needle);
  if (!target) return null;
  for (const wd of ln.words) {
    const cand = wnorm(wd.w != null ? wd.w : wd[0]);
    if (cand && (cand.includes(target) || target.includes(cand))) return wd.t0 != null ? wd.t0 : wd[1];
  }
  return null;
};

/** Reveal progress keyed to a spoken keyword inside line n — same shape as rv():
 * 0 before the word, ramps up after it, 1 once the line ends. Falls back to rv() exactly
 * when word timing is missing or the needle is absent — scenes never break.
 * @param {object} o - render context (.i current line index, .lp line progress 0..1, .line current line)
 * @param {number} n - line index the reveal belongs to
 * @param {string} needle - keyword whose spoken moment starts the reveal
 * @param {number} [r=1.7] - ramp rate, same meaning as rv()
 * @returns {number} progress 0..1 */
const rvw = (o, n, needle, r = 1.7) => {
  if (o.i !== n) return o.i < n ? 0 : 1;
  const ln = o.line;
  const wt = wordT(ln, needle);
  if (wt == null || !ln || !ln.dur) return rv(o, n, r);
  const tline = o.lp * ln.dur;              // seconds into the line
  const woff = Math.max(0, wt - ln.t0);     // word offset within the line (seconds)
  const remain = ln.dur - woff;
  if (remain <= 0.001) return rv(o, n, r);
  const wp = (tline - woff) / remain;       // word-relative progress through the remainder
  if (wp <= 0) return 0;
  return Math.min(1, wp * r);
};

/* Impact choreography — the small vocabulary that makes a hit feel like it hit.
 * All pure functions of t: same inputs, same offsets, chunk-safe by construction. */

// decaying oscillation table — six 35 ms steps from full amplitude to rest
const SHAKE_STEP = 0.035;
const SHAKE_KEYS = [1, -0.8, 0.6, -0.4, 0.2, 0];

/**
 * Decaying impact shake offset in pixels — call once per frame after a hit time t0.
 * Six stepped oscillations over ~0.21 s; direction is a deterministic srnd axis per impact
 * time with slight per-step jitter, so repeated renders are bit-identical.
 * @param {number} t - current time, seconds
 * @param {number} t0 - impact time, seconds
 * @param {number} [amp=12] - peak offset in px on each axis at the first step
 * @returns {{x: number, y: number}} translate offset in px; {0,0} outside the shake window
 */
const shakeAmp = (t, t0, amp = 12) => {
  const k = Math.floor((t - t0) / SHAKE_STEP + 1e-9);
  if (k < 0 || k >= SHAKE_KEYS.length || !amp) return { x: 0, y: 0 };
  const m = SHAKE_KEYS[k] * amp;
  const axis = srnd(`shake.axis.${Math.round(t0 * 1000)}`) * Math.PI * 2;
  const a = axis + (srnd(`shake.j.${k}`) - 0.5) * 0.8;
  return { x: m * Math.cos(a), y: m * Math.sin(a) };
};

/**
 * Stamp-in progress for a slam-down entrance — scale drops from ~2.3 to 1 with a hard
 * cubic settle, alpha fades in over the first fifth, and an optional rotation decays
 * to zero alongside. Apply as ctx.translate/rotate/scale around the stamped pivot.
 * @param {number} t - current time, seconds
 * @param {number} t0 - stamp impact time, seconds
 * @param {object} [opts] - options
 * @param {number} [opts.dur=0.22] - settle window in seconds
 * @param {number} [opts.from=2.3] - starting scale factor
 * @param {number} [opts.rot=0] - initial rotation in radians, decays to 0
 * @returns {{k: number, alpha: number, rot: number}} k = scale factor, alpha = 0..1, rot = radians
 */
const stampIn = (t, t0, opts = {}) => {
  const dur = opts.dur === undefined ? 0.22 : opts.dur;
  const from = opts.from === undefined ? 2.3 : opts.from;
  const rot0 = opts.rot || 0;
  const p = clamp01((t - t0) / dur);
  const settle = Math.pow(1 - p, 3);
  return {
    k: 1 + (from - 1) * settle,
    alpha: clamp01(p / 0.2),
    rot: rot0 * settle,
  };
};

/**
 * Idle breathing scale — a slow sine yoyo around 1 so static elements feel alive.
 * Multiply into any scale: ctx.scale(s * breath(t), s * breath(t)).
 * @param {number} t - current time, seconds
 * @param {object} [opts] - options
 * @param {number} [opts.rate=1.1] - breath period in seconds
 * @param {number} [opts.amt=0.015] - scale amplitude (±1.5% by default)
 * @param {number} [opts.phase=0] - phase offset in radians
 * @returns {number} scale factor, 1 ± amt
 */
const breath = (t, opts = {}) => {
  const rate = opts.rate === undefined ? 1.1 : opts.rate;
  const amt = opts.amt === undefined ? 0.015 : opts.amt;
  return 1 + amt * Math.sin((2 * Math.PI * t) / rate + (opts.phase || 0));
};

/**
 * Wiggle pose offsets for playful emphasis — rotation and positional jitter that grow
 * to a peak mid-window and die exactly at both ends, built on easeWiggle.
 * Apply as ctx.translate/rotate around the wiggled object's pivot, like shakeAmp.
 * @param {number} prog - wiggle progress 0..1 within the emphasis window
 * @param {object} [opts] - options
 * @param {number} [opts.rot=0.09] - peak rotation amplitude in radians
 * @param {number} [opts.dx=5] - peak horizontal jitter in px
 * @param {number} [opts.wiggles=2] - number of oscillation half-cycles across the window
 * @returns {{x: number, y: number, rot: number}} translate offsets in px and rotation in radians; all zero at both ends
 * @example
 *   const w = wigglePose(clamp01((t - hitT) / 0.9));
 *   ctx.translate(cx + w.x, cy); ctx.rotate(w.rot); ctx.translate(-cx, -cy);
 */
const wigglePose = (prog, opts = {}) => {
  const p = clamp01(prog);
  const rot = opts.rot === undefined ? 0.09 : opts.rot;
  const dx = opts.dx === undefined ? 5 : opts.dx;
  const wiggles = opts.wiggles === undefined ? 2 : opts.wiggles;
  if (!p) return { x: 0, y: 0, rot: 0 };
  const w = easeWiggle(p, wiggles);
  return { x: w * dx, y: w * dx * 0.4, rot: w * rot };
};

/* Within-scene motion grammar — the small filmic vocabulary: waterfall cascades, nudge
 * slides, zoom-through swaps. All pure functions; derive progress from t as usual. */

/**
 * Waterfall cascade timing — items enter one after another with geometrically shrinking
 * gaps (each gap × shrink of the previous), so the cascade accelerates as it lands.
 * Positions are normalized so the final item finishes exactly at the window end.
 * @param {number} i - item index 0..n-1, in entry order
 * @param {number} n - total item count
 * @param {object} [opts] - options
 * @param {number} [opts.shrink=0.84] - gap decay per step; 1 = uniform gaps, lower = faster acceleration
 * @param {number} [opts.span=0.45] - item duration as a fraction of the parent window, 0..1
 * @returns {{start: number, dur: number}} start offset and duration in parent-window fractions 0..1
 * @example
 *   const { start, dur } = waterfallT(k, chips.length, { shrink: 0.84 });
 *   const p = clamp01((lp - start) / dur);  // binary appear — snap, never fade
 */
const waterfallT = (i, n, opts = {}) => {
  const shrink = opts.shrink === undefined ? 0.84 : opts.shrink;
  const span = opts.span === undefined ? 0.45 : opts.span;
  if (n <= 1) return { start: 0, dur: span };
  // cumulative shrinking gaps, then normalized so start_last + span = 1 exactly —
  // the basis is the last start position itself, never the trailing gap after it
  let acc = 0;
  const starts = [];
  for (let k = 0; k < n; k++) {
    starts.push(acc);
    acc += Math.pow(shrink, k);
  }
  const basis = starts[n - 1];
  const scale = basis > 0 ? (1 - span) / basis : 0;
  return { start: starts[i] * scale, dur: span };
};

/**
 * Nudge curve — slow-fast-slow group slide as a single easing. Distance fractions
 * 10/65/25 are covered over time fractions 20/18/62 of the window: a gentle push-off,
 * a fast carry through the middle, and a long settle into the new composition.
 * Piecewise-linear with exact endpoints — use for sliding a whole arrangement aside
 * to open space for a new element.
 * @param {number} p - progress 0..1 (clamped internally)
 * @returns {number} eased progress 0..1, exactly 0 at p=0 and 1 at p=1
 */
const nudge = p => {
  p = clamp01(p);
  if (p < 0.2) return (p / 0.2) * 0.10;
  if (p < 0.38) return 0.10 + ((p - 0.2) / 0.18) * 0.65;
  return 0.75 + ((p - 0.38) / 0.62) * 0.25;
};

/**
 * Zoom-through swap state — matched pair for exchanging one text/element for another
 * in place. The outgoing element scales up, blurs and fades through the first half;
 * the incoming element arrives oversized and sharpens into place through the second.
 * At the midpoint both are ghosted — the swap reads as passing through, not cutting.
 * @param {number} p - swap progress 0..1 (clamped internally)
 * @param {object} [opts] - options
 * @param {number} [opts.zoom=1.6] - peak scale factor for the outgoing element
 * @param {number} [opts.enter=1.35] - starting scale factor for the incoming element
 * @param {number} [opts.blur=10] - peak blur in px at the crossover (caller applies via ctx.filter)
 * @returns {{outK: number, outA: number, outB: number, inK: number, inA: number, inB: number}} scales, alphas 0..1, blurs in px for the outgoing and incoming elements
 */
const zoomSwap = (p, opts = {}) => {
  p = clamp01(p);
  const zoom = opts.zoom === undefined ? 1.6 : opts.zoom;
  const enter = opts.enter === undefined ? 1.35 : opts.enter;
  const blur = opts.blur === undefined ? 10 : opts.blur;
  const half = 0.5;
  if (p <= half) {
    const q = easeInOut(p / half);
    return {
      outK: 1 + (zoom - 1) * q, outA: 1 - q, outB: blur * q,
      inK: enter, inA: 0, inB: blur,
    };
  }
  const q = easeInOut((p - half) / half);
  return {
    outK: zoom, outA: 0, outB: blur,
    inK: enter + (1 - enter) * q, inA: q, inB: blur * (1 - q),
  };
};

/**
 * Stepped (stop-motion) time — quantize t down to a fixed pose grid so puppets/props
 * update only `step` times per second while the camera keeps gliding on raw t.
 * Pattern: evaluate the scene twice per frame — camera with smooth t, poses with
 * `tq = stepT(t)` — every pose must remain an absolute function of tq (never += state),
 * so parallel chunks stay bit-identical.
 * @param {number} t - current time, seconds
 * @param {number} [step=0.1] - pose grid size in seconds (0.1 = 10 poses/s paper stop-motion)
 * @returns {number} largest multiple of step <= t, seconds
 * @example
 * const tq = stepT(o.t); puppet.rotation.z = Math.sin(tq * 2) * .05;
 */
const stepT = (t, step = 0.1) => Math.floor(t / step + 1e-9) * step;

/**
 * Integer pose-grid frame index for use inside srnd keys — deterministic per-step jitter
 * without any accumulated state. Combine with stepT: poses absolute in tq, jitter keyed
 * by the quantized frame, e.g. tilt = (srnd(KEY) - .5) * .04 where KEY = `jitter.` + stepFrame(t).
 * @param {number} t - current time, seconds
 * @param {number} [step=0.1] - pose grid size in seconds
 * @returns {number} integer frame index of the current step
 */
const stepFrame = (t, step = 0.1) => Math.floor(t / step + 1e-9);


/**
 * Handheld camera shake — layered sine wobble at incommensurate frequencies.
 * Pure function of time; add the offsets into any camera pose.
 * @param {number} lt - time in seconds
 * @param {number} [amt=1] - shake amount multiplier (1 = subtle handheld)
 * @returns {{dx: number, dy: number, dr: number}} pan offsets in px and rotation in radians
 */
function handheld(lt, amt = 1) {
  return {
    dx: amt * (Math.sin(lt * 1.7) * 4 + Math.sin(lt * 3.3 + 1) * 1.6),
    dy: amt * (Math.sin(lt * 1.3 + 2) * 3.5 + Math.sin(lt * 2.9) * 1.4),
    dr: amt * Math.sin(lt * .8) * .0015,
  };
}

/* Extended easing library — customBezier LUT + the small manim rate-function family.
 * The manim curves are ports of MIT-licensed math (manim/utils/rate_functions.py,
 * (c) 3Blue1Brown LLC / Manim Community Developers) re-implemented here in minimal form —
 * attribution preserved per the license. All are deterministic pure functions of progress;
 * no state, no dt accumulation, parallel-chunk safe by construction. */

const sigmoid = x => 1 / (1 + Math.exp(-x));

/**
 * Compile a cubic Bézier easing into a deterministic lookup-table evaluator.
 * Endpoints are fixed at (0,0) and (1,1); control points are numeric, never SVG strings.
 * The table is built once at compile time — evaluation is a binary search plus linear
 * interpolation, so every input maps to exactly one output regardless of when it is called.
 * @param {number} x1 - x of the first control point, 0..1 for a monotonic curve
 * @param {number} y1 - y of the first control point, any finite value (may overshoot)
 * @param {number} x2 - x of the second control point, 0..1 for a monotonic curve
 * @param {number} y2 - y of the second control point, any finite value (may overshoot)
 * @param {number} [res=256] - lookup table resolution in samples; fixed and deterministic
 * @returns {function(number): number} easing evaluator — input 0 returns exactly 0, input 1 exactly 1
 */
const customEase = (x1, y1, x2, y2, res = 256) => {
  const N = Math.max(8, Math.floor(res));
  const xs = new Float64Array(N + 1), ys = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const t = i / N, mt = 1 - t;
    xs[i] = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t;
    ys[i] = 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t;
  }
  return p => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let lo = 0, hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] < p) lo = mid; else hi = mid;
    }
    const span = xs[hi] - xs[lo];
    const f = span === 0 ? 0 : (p - xs[lo]) / span;
    return ys[lo] + (ys[hi] - ys[lo]) * f;
  };
};

/**
 * Sigmoid-based smooth ease-in-out with tunable sharpness (manim `smooth`, MIT).
 * Zero slope at both ends, exactly 0 at p=0 and exactly 1 at p=1 after normalization.
 * @param {number} p - progress 0..1 (clamped internally)
 * @param {number} [inflection=10] - sharpness of the mid transition; higher = snappier center
 * @returns {number} eased progress 0..1
 */
const smoothSig = (p, inflection = 10) => {
  p = clamp01(p);
  const error = sigmoid(-inflection / 2);
  return Math.min(Math.max((sigmoid(inflection * (p - 0.5)) - error) / (1 - 2 * error), 0), 1);
};

/**
 * There-and-back pulse (manim, MIT) — rises to 1 at the midpoint and returns to 0 at p=1.
 * The beating heart of every attention indication: use it for scale/color emphasis that
 * must restore the original state inside a single time window.
 * @param {number} p - progress 0..1 (clamped internally)
 * @param {number} [inflection=10] - sharpness of the rise/fall ramps
 * @returns {number} 0 at both ends, 1 at p=0.5
 */
const thereAndBack = (p, inflection = 10) => {
  p = clamp01(p);
  const nt = p < 0.5 ? 2 * p : 2 * (1 - p);
  return smoothSig(nt, inflection);
};

/**
 * There-and-back with a hold at the top (manim, MIT) — rise, dwell at 1, then fall.
 * Use for highlights the viewer must finish reading before they fade.
 * @param {number} p - progress 0..1 (clamped internally)
 * @param {number} [pauseRatio=0.3333333333333333] - fraction of the window spent held at 1, 0..1
 * @returns {number} 0 at both ends, 1 during the central pause
 */
const thereAndBackPause = (p, pauseRatio = 1 / 3) => {
  p = clamp01(p);
  const a = 2 / (1 - pauseRatio);
  if (p < 0.5 - pauseRatio / 2) return smoothSig(a * p);
  if (p < 0.5 + pauseRatio / 2) return 1;
  return smoothSig(a - a * p);
};

/**
 * Lingering ease (manim, MIT) — linear ramp compressed into the first 80%, then hold at 1.
 * Arrives slightly early and rests — matches the arrive-slow doctrine for settled motion.
 * @param {number} p - progress 0..1 (clamped internally)
 * @returns {number} eased progress 0..1, exactly 1 for p >= 0.8
 */
const lingering = p => {
  p = clamp01(p);
  return Math.min(1, p / 0.8);
};

/**
 * Exponential decay approach (manim, MIT) — physics-style settle toward 1.
 * Fast start, asymptotic finish; the cutoff error at p=1 is negligible for small half-lives.
 * @param {number} p - progress 0..1 (clamped internally)
 * @param {number} [halfLife=0.1] - fraction of the window for the remaining gap to halve
 * @returns {number} eased progress 0..1
 */
const expDecay = (p, halfLife = 0.1) => {
  p = clamp01(p);
  return Math.min(1, 1 - Math.exp(-p / halfLife));
};

/**
 * Oscillating wiggle weight (manim `wiggle`, MIT) — sine bursts shaped by a there-and-back
 * envelope, so the oscillation is strongest mid-window and dies at both ends.
 * Signed: the return oscillates positive and negative — use as a rotation/offset multiplier,
 * never as alpha or scale directly. Renamed from manim's `wiggle` to avoid colliding with
 * the indication effect that consumes it.
 * @param {number} p - progress 0..1 (clamped internally)
 * @param {number} [wiggles=2] - number of full oscillation half-cycles across the window
 * @returns {number} signed oscillation weight, 0 at both ends
 */
const easeWiggle = (p, wiggles = 2) => {
  p = clamp01(p);
  return thereAndBack(p) * Math.sin(wiggles * Math.PI * p);
};

/**
 * Compose an easing into a sub-window of progress (manim `squish_rate_func`, MIT).
 * Outside [a, b] the result is pinned to the eased endpoints; inside, the easing is
 * rescaled to the sub-window. Core utility for keyframe compilers and multi-phase motion.
 * @param {function(number): number} fn - easing to compose, progress 0..1 in and out
 * @param {number} [a=0.4] - sub-window start in parent progress, 0..1
 * @param {number} [b=0.6] - sub-window end in parent progress, 0..1; must differ from a
 * @returns {function(number): number} composed evaluator over parent progress 0..1
 */
const squishRate = (fn, a = 0.4, b = 0.6) => p => {
  if (a === b) return a;
  const nt = p < a ? 0 : p > b ? 1 : (p - a) / (b - a);
  return fn(nt);
};


/* Stagger/distribute + loop-time helpers — deterministic scheduling math. Pure functions:
 * same inputs, same outputs, no hidden state — safe for parallel chunk rendering. */

/**
 * Order position 0..1 of item i among n items for a distribution pattern.
 * center/edges rank by distance from the middle index with deterministic index tiebreak;
 * random uses seeded srnd ranks — bit-identical across engines and chunk boundaries.
 * @param {number} i - item index 0..n-1
 * @param {number} n - total item count
 * @param {object} [opts] - options
 * @param {string} [opts.from=start] - distribution origin: start | end | center | edges | random
 * @param {string|number} [opts.seed= stagger] - semantic seed for random order
 * @returns {number} order position 0..1 (0 = first to animate, 1 = last)
 */
const staggerOrder = (i, n, opts = {}) => {
  if (n <= 1) return 0;
  const from = opts.from || 'start';
  if (from === 'start') return i / (n - 1);
  if (from === 'end') return (n - 1 - i) / (n - 1);
  const mid = (n - 1) / 2;
  const keys = Array.from({ length: n }, (_, k) => k);
  if (from === 'random') {
    const seed = opts.seed === undefined ? 'stagger' : opts.seed;
    keys.sort((a, b) => (srnd(`stagger.${seed}.${a}`) - srnd(`stagger.${seed}.${b}`)) || (a - b));
  } else {
    const sign = from === 'edges' ? -1 : 1;
    keys.sort((a, b) => (sign * (Math.abs(a - mid) - Math.abs(b - mid))) || (a - b));
  }
  return keys.indexOf(i) / (n - 1);
};

/**
 * Normalized start/duration window for item i of a staggered group, in parent-window
 * fractions. Two modes: window spreads order positions so the last item finishes exactly
 * at the window end; fixed starts items at absolute gaps so more items finish later.
 * @param {number} i - item index 0..n-1
 * @param {number} n - total item count
 * @param {object} [opts] - options
 * @param {string} [opts.from=start] - distribution origin, see staggerOrder
 * @param {string} [opts.mode=window] - window | fixed
 * @param {number} [opts.span=0.5] - item duration as a fraction of the parent window, 0..1
 * @param {number} [opts.gap=0.1] - fixed-mode start spacing in window fractions
 * @param {function(number): number} [opts.ease] - optional easing remapping the order position
 * @param {string|number} [opts.seed] - semantic seed for random order
 * @returns {{start: number, dur: number}} start offset and duration, both in parent-window fractions 0..1
 */
const staggerT = (i, n, opts = {}) => {
  const span = opts.span === undefined ? 0.5 : opts.span;
  let o = staggerOrder(i, n, opts);
  if (opts.ease) o = clamp01(opts.ease(o));
  if ((opts.mode || 'window') === 'fixed') return { start: o * (opts.gap === undefined ? 0.1 : opts.gap) * (n > 1 ? n - 1 : 1), dur: span };
  return { start: o * (1 - span), dur: span };
};

/**
 * Item progress 0..1 inside a staggered group — the direct consumer of staggerT.
 * Returns 0 before the item's window, ramps during it, pins at 1 after — never re-animates.
 * @param {number} p - parent progress 0..1
 * @param {number} i - item index 0..n-1
 * @param {number} n - total item count
 * @param {object} [opts] - same options as staggerT
 * @returns {number} item-local progress 0..1
 */
const staggerP = (p, i, n, opts = {}) => {
  const { start, dur } = staggerT(i, n, opts);
  if (!dur) return p >= start ? 1 : 0;
  return clamp01((p - start) / dur);
};

/**
 * Positive modulo time wrap — correct for negative t unlike the % operator.
 * @param {number} t - time in seconds, may be negative
 * @param {number} period - wrap period in seconds, must be positive
 * @returns {number} wrapped time in [0, period), seconds
 */
const wrapT = (t, period) => ((t % period) + period) % period;

/**
 * Sawtooth loop progress — 0..1 repeating every period, exact 0 at each cycle start.
 * @param {number} t - time in seconds, may be negative
 * @param {number} period - loop period in seconds, must be positive
 * @returns {number} loop progress 0..1
 */
const loopP = (t, period) => wrapT(t, period) / period;

/**
 * Ping-pong progress — triangle wave 0→1→0 over each period, exact turning points.
 * @param {number} t - time in seconds, may be negative
 * @param {number} period - full there-and-back period in seconds, must be positive
 * @returns {number} ping-pong progress 0..1
 */
const yoyoP = (t, period) => {
  const ph = wrapT(t, period) / period;
  return ph < 0.5 ? ph * 2 : 2 - ph * 2;
};

/**
 * Loop progress with a hold at the end state — after each active period the progress
 * pins at 1 for repeatDelay seconds before the next cycle restarts at 0.
 * @param {number} t - time in seconds, may be negative
 * @param {number} period - active loop duration in seconds, must be positive
 * @param {number} [repeatDelay=0] - hold duration after each cycle in seconds
 * @returns {number} loop progress 0..1; exactly 1 during the delay window
 */
const repeatP = (t, period, repeatDelay = 0) => {
  const cycle = period + repeatDelay;
  const w = wrapT(t, cycle);
  if (w >= period) return 1;
  return w / period;
};

Object.assign(globalThis, {handheld, ease,easeInOut,easeBack,easeElastic,springy,rv,wordT,rvw,shakeAmp,stampIn,breath,stepT,stepFrame,customEase,smoothSig,thereAndBack,thereAndBackPause,lingering,expDecay,easeWiggle,squishRate,staggerOrder,staggerT,staggerP,wrapT,loopP,yoyoP,repeatP,wigglePose,waterfallT,nudge,zoomSwap });
})();
