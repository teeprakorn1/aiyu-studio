/**
 * @file features/transitions.js — cut-covering scene transitions — defineTransitions() declares
 * full-screen dips/flashes centered on scene boundaries. Unlike crossfades these need no second
 * scene render: a single overlay dims the frame around the cut, so they cost nothing per frame
 * and stay pure functions of t. Boundary keys are the first-line indices used in defineScenes()
 * (SC[k][0] values); times always derive from talk.js — never hand-authored seconds.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 * @example
 * defineTransitions({
 *   12: { type: 'ink' },              // sepia dip at the scene starting on line 12
 *   30: { type: 'flash', dur: .2 },   // quicker white peak at the next boundary
 * });
 */

(() => {

const specs = {};   // boundary line index -> {type, dur, peak, rgb}
let registered = false;

const TYPES = {
  ink:   { dur: 0.36, peak: 0.92, rgb: '96,74,48' },    // sepia — aged-paper dip
  flash: { dur: 0.25, peak: 0.85, rgb: '255,255,255' }, // white — cut flash
};

/**
 * Declare transitions at scene boundaries. Call once in story/style.js next to defineScenes().
 * Keys are boundary line indices — the same numbers that start each scene in defineScenes()
 * (the first dialogue line of the incoming scene). Values pick a type plus optional overrides.
 * @param {object} map - { [boundaryLineIndex]: { type: 'ink'|'flash', dur?: number, peak?: number, color?: string } }
 * @param {number} [map[].dur] - transition window in seconds, centered on the boundary (default per type)
 * @param {number} [map[].peak] - maximum overlay alpha 0..1 at the boundary instant (default per type)
 * @param {string} [map[].color] - override rgb triple like '255,255,255'
 * @returns {void}
 * @throws {TypeError} on unknown type, malformed index, or out-of-range duration/peak
 */
function defineTransitions(map) {
  if (!map || typeof map !== 'object') throw new TypeError('defineTransitions: expected a {lineIndex: spec} object');
  for (const [key, spec] of Object.entries(map)) {
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx >= L.length)
      throw new TypeError(`defineTransitions: boundary '${key}' must be a dialogue line index in [0, ${L.length - 1}]`);
    if (!spec || typeof spec !== 'object') throw new TypeError(`defineTransitions: spec for line ${idx} must be an object`);
    const base = TYPES[spec.type];
    if (!base) throw new TypeError(`defineTransitions: unknown type '${spec.type}' for line ${idx} — known: ${Object.keys(TYPES).join(', ')}`);
    const dur = spec.dur === undefined ? base.dur : spec.dur;
    const peak = spec.peak === undefined ? base.peak : spec.peak;
    if (!Number.isFinite(dur) || dur <= 0) throw new TypeError(`defineTransitions: dur must be positive seconds, got ${String(spec.dur)}`);
    if (!Number.isFinite(peak) || peak <= 0 || peak > 1) throw new TypeError(`defineTransitions: peak must be in (0, 1], got ${String(spec.peak)}`);
    specs[idx] = { dur, peak, rgb: spec.color || base.rgb };
  }
  if (!registered) {
    registered = true;
    registerOverlay(90, drawTransitions);  // after every scene overlay (subtitles sit at 20)
  }
}

/** Overlay body — for each declared boundary, cover the cut with a smooth 0→peak→0 envelope. */
function drawTransitions(o) {
  for (const idx in specs) {
    const { dur, peak, rgb } = specs[idx];
    const tb = L[idx].t0;
    const q = (o.t - (tb - dur / 2)) / dur;   // 0..1 across the window
    if (q <= 0 || q >= 1) continue;
    const a = peak * Math.sin(Math.PI * q);  // smooth dip: zero at both edges, peak at the cut
    if (a <= 0.004) continue;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = `rgb(${rgb})`;
    g.fillRect(0, 0, W, H);
    g.restore();
  }
}

Object.assign(globalThis, { defineTransitions });
})();
