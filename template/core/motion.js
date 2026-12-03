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

Object.assign(globalThis, {handheld, ease,easeInOut,easeBack,easeElastic,springy,rv,wordT,rvw,shakeAmp,stampIn,breath,stepT,stepFrame });
})();
