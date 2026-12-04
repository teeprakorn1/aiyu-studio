/**
 * @file core/ink.js — variable-width ink strokes — inkPts outline generator + inkPath write-on primitive.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 * Technique adopted from perfect-freehand (MIT), reimplemented — see docs/acknowledgements.md.
 *
 * The core problem: canvas has no variable-width stroke. Instead of drawing many small
 * fixed-width segments, the stroke is built as ONE polygon — each polyline point is
 * offset perpendicular to the path by a radius that varies with pressure, and the two
 * sides are joined with round caps. One fill per stroke per frame, with continuous
 * edges instead of segment steps.
 *
 * Unlike perfect-freehand there is no input device here: pressure is a deterministic
 * noise2 field sampled along the running length and keyed by seed — organic ink wobble
 * that stays a pure function of geometry, so parallel chunk rendering is bit-identical.
 */

(() => {

// FIXED_PI: some browsers misrender exact-PI arcs — the offset is invisible. (pf constant)
const FIXED_PI = Math.PI + 0.0001;
const START_CAP_SEGMENTS = 13, END_CAP_SEGMENTS = 29, CORNER_CAP_SEGMENTS = 13;
const MIN_RADIUS = 0.01;

// small vector helpers — internal, arithmetic only
const per = v => [v[1], -v[0]]; // pf convention — cap rotation directions depend on this sign
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const uni = v => { const l = Math.hypot(v[0], v[1]); return l ? [v[0] / l, v[1] / l] : [0, 0]; };
const rotAround = (pt, center, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  const dx = pt[0] - center[0], dy = pt[1] - center[1];
  return [center[0] + dx * c - dy * s, center[1] + dx * s + dy * c];
};

/** Circle-ish polygon for a dot stroke (single point or near-zero length). Internal. */
const dotPolygon = (center, radius) => {
  const pts = [];
  const n = START_CAP_SEGMENTS * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * FIXED_PI * 2;
    pts.push([center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius]);
  }
  return pts;
};

/** Round start cap: rotate from the first right-side point halfway around the start. Internal. */
const roundStartCap = (center, rightPoint) => {
  const cap = [];
  const step = 1 / START_CAP_SEGMENTS;
  for (let t = step; t <= 1; t += step) cap.push(rotAround(rightPoint, center, FIXED_PI * t));
  return cap;
};

/** Round end cap: rotate 1.5 turns so sharp end turns still close correctly. Internal. */
const roundEndCap = (center, direction, radius) => {
  const cap = [];
  const start = [center[0] + direction[0] * radius, center[1] + direction[1] * radius];
  const step = 1 / END_CAP_SEGMENTS;
  for (let t = step; t < 1; t += step) cap.push(rotAround(start, center, FIXED_PI * 3 * t));
  return cap;
};

/**
 * Build the outline polygon of a variable-width ink stroke along a polyline.
 *
 * Pressure is deterministic: noise2 sampled along the running length, keyed by seed —
 * organic width variation without any input device, bit-identical across chunks.
 * `thinning` controls how strongly pressure moves the width (0 = uniform size/2).
 * `taperStart`/`taperEnd` shrink the radius toward either end over that many px —
 * tapered ends come to a point (no cap), untapered ends get round caps.
 * `upto` reveals the stroke progressively along its true arc length: the frontier
 * lands mid-segment exactly, so write-on animation moves at constant speed.
 *
 * Pure and deterministic — but NOT free: build once per frame is fine (a handful of
 * vector ops per point); never recompute needlessly inside nested loops.
 *
 * @param {Array<[number, number]>} pts - polyline vertices in px, in draw order
 * @param {object} [opts] - options
 * @param {number} [opts.size=16] - base stroke diameter in px
 * @param {number} [opts.thinning=.5] - pressure influence 0..1 (0 = uniform width)
 * @param {number|string} [opts.seed=0] - pressure noise channel seed — numeric seeds pass through; semantic strings hash deterministically
 * @param {number} [opts.noiseAmp=.5] - pressure noise amplitude 0..1 (0 = uniform pressure .5)
 * @param {number} [opts.noiseFreq=.011] - noise frequency per px of length (wavelength ≈ 1/freq px)
 * @param {number} [opts.taperStart=0] - taper-in distance in px (0 = round start cap)
 * @param {number} [opts.taperEnd=0] - taper-out distance in px (0 = round end cap)
 * @param {number} [opts.upto=1] - arc-length fraction to draw 0..1 (write-on reveal)
 * @returns {Array<[number, number]>} closed outline polygon [[x, y], …] in px — empty when upto is 0
 * @throws {TypeError} when pts is malformed (non-array, fewer than 1 point, non-finite coordinates)
 * @example
 * const outline = inkPts(curvePts, { size: 14, taperEnd: 60, seed: 9100 + sceneIdx });
 * PATH(outline); g.fillStyle = ink; g.fill();
 */
function inkPts(pts, opts = {}) {
  if (!Array.isArray(pts)) throw new TypeError(`inkPts: pts must be an array of [x, y] points, got ${String(pts)}`);
  for (const p of pts) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new TypeError(`inkPts: every point must be [finite x, finite y], got ${String(p)}`);
    }
  }
  const size = opts.size === undefined ? 16 : opts.size;
  const thinning = opts.thinning === undefined ? .5 : opts.thinning;
  const seed = Number.isFinite(opts.seed) ? opts.seed : Math.floor(srnd(opts.seed || 0) * 1e6);
  const noiseAmp = opts.noiseAmp === undefined ? .5 : opts.noiseAmp;
  const noiseFreq = opts.noiseFreq === undefined ? .011 : opts.noiseFreq;
  const taperStart = opts.taperStart || 0;
  const taperEnd = opts.taperEnd || 0;
  const upto = opts.upto === undefined ? 1 : clamp01(opts.upto);
  if (!Number.isFinite(size) || size <= 0) throw new TypeError(`inkPts: size must be a positive finite number, got ${size}`);

  if (pts.length === 0) return [];
  if (upto <= 0) return [];
  if (pts.length === 1) return dotPolygon(pts[0], size * .5);

  // truncate the polyline at the upto arc-length fraction — the frontier point is
  // interpolated exactly so write-on moves at constant speed regardless of spacing
  let line = pts;
  if (upto < 1) {
    let total = 0;
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(l); total += l;
    }
    let want = total * upto;
    line = [pts[0]];
    for (let i = 0; i < segs.length && want > 0; i++) {
      const a = pts[i], b = pts[i + 1];
      if (want >= segs[i]) { line.push(b); want -= segs[i]; continue; }
      const q = segs[i] ? want / segs[i] : 0;
      line.push([lerp(a[0], b[0], q), lerp(a[1], b[1], q)]);
      want = 0;
    }
    if (line.length === 1) return upto > 0 ? dotPolygon(line[0], size * .25) : [];
  }

  // stroke points: backward unit vector, distance, running length
  const sp = [{ point: line[0], vector: [0, 0], distance: 0, runningLength: 0 }];
  let running = 0;
  for (let i = 1; i < line.length; i++) {
    const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (!d) continue; // skip coincident duplicates
    running += d;
    sp.push({
      point: line[i],
      vector: uni([line[i - 1][0] - line[i][0], line[i - 1][1] - line[i][1]]),
      distance: d, runningLength: running,
    });
  }
  if (sp.length === 1) return dotPolygon(line[0], size * .25);
  sp[0].vector = sp[1].vector;
  const totalLength = running;

  // width profile: noise-seeded pressure → radius, then taper multipliers near the ends
  const radiusAt = (runningLength) => {
    const pressure = clamp01(.5 + noiseAmp * noise2(runningLength * noiseFreq, seed * 13.7));
    let r = size * (.5 - thinning * (.5 - pressure));
    if (taperStart && runningLength < taperStart) {
      const t = runningLength / taperStart;
      r *= t * (2 - t); // pf default start easing — fast in, gentle out
    }
    if (taperEnd && totalLength - runningLength < taperEnd) {
      const t = (totalLength - runningLength) / taperEnd - 1;
      r *= t * t * t + 1; // pf default end easing — cubic falloff to a point
    }
    return Math.max(MIN_RADIUS, r);
  };

  const leftPts = [], rightPts = [];
  const minDist2 = Math.pow(size * .5, 2);
  let prevVector = sp[0].vector;
  let isPrevSharp = false;
  const radiusEnd = radiusAt(totalLength);

  for (let i = 0; i < sp.length; i++) {
    const { point, vector, runningLength } = sp[i];
    const isLast = i === sp.length - 1;
    const r = radiusAt(runningLength);

    const nextVector = (!isLast ? sp[i + 1] : sp[i]).vector;
    const nextDpr = !isLast ? dot(vector, nextVector) : 1;
    const prevDpr = dot(vector, prevVector);
    const isSharp = prevDpr < 0 && !isPrevSharp;
    const isNextSharp = nextDpr < 0;

    if (isSharp || isNextSharp) {
      // sharp corner (turn beyond 90°): fan rotated points around the corner on both
      // sides — without this the offset polygon folds through itself and leaves a spike
      const off = mul2(per(prevVector), r);
      const step = 1 / CORNER_CAP_SEGMENTS;
      for (let t = 0; t <= 1; t += step) {
        leftPts.push(rotAround([point[0] - off[0], point[1] - off[1]], point, FIXED_PI * t));
        rightPts.push(rotAround([point[0] + off[0], point[1] + off[1]], point, FIXED_PI * -t));
      }
      prevVector = vector;
      isPrevSharp = isNextSharp;
      continue;
    }
    isPrevSharp = false;

    // blended offset direction: interpolate between the backward vectors of the two
    // adjoining segments weighted by their alignment — corners bisect instead of folding
    const blend = isLast ? vector : [
      lerp(nextVector[0], vector[0], nextDpr),
      lerp(nextVector[1], vector[1], nextDpr),
    ];
    const off = mul2(per(blend), r);
    const lp = [point[0] - off[0], point[1] - off[1]];
    const rp = [point[0] + off[0], point[1] + off[1]];
    if (isLast) { leftPts.push(lp); rightPts.push(rp); continue; }
    const pl = leftPts[leftPts.length - 1], pr = rightPts[rightPts.length - 1];
    if (!pl || dist2(pl, lp) > minDist2) leftPts.push(lp);
    if (!pr || dist2(pr, rp) > minDist2) rightPts.push(rp);
    prevVector = vector;
  }

  if (!leftPts.length || !rightPts.length) return dotPolygon(line[0], size * .25);

  // caps: tapered ends come to a point (push the tip itself), untapered ends are round
  const first = line[0], last = line[line.length - 1];
  const startCap = [];
  const endCap = [];
  if (!taperStart) startCap.push(...roundStartCap(first, rightPts[0]));
  if (taperEnd) endCap.push(last);
  else endCap.push(...roundEndCap(last, per([-sp[sp.length - 1].vector[0], -sp[sp.length - 1].vector[1]]), radiusEnd));

  return leftPts.concat(endCap, rightPts.reverse(), startCap);
}

function mul2(v, k) { return [v[0] * k, v[1] * k]; }
function dist2(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; return dx * dx + dy * dy; }

/**
 * Fill a variable-width ink stroke along a polyline, revealed progressively — the
 * write-on primitive. `p` is the arc-length fraction drawn: drive it with rv(o, n)
 * so ink flows onto the page at constant speed. p = 0 draws nothing; p = 1 draws the
 * full stroke. Fill only (an ink stroke is its own shape — never outline it).
 * @param {Array<[number, number]>} pts - polyline vertices in px, in draw order
 * @param {number} p - reveal progress 0..1 along true arc length (clamped)
 * @param {object} [opts] - inkPts options plus:
 * @param {string} [opts.color='#18201F'] - ink fill color
 * @param {number} [opts.alpha=1] - overall opacity 0..1 (0 draws nothing)
 * @returns {void}
 * @example
 * inkPath(circlePts, rv(o, 4), { size: 12, color: '#3A2A1A', taperEnd: 50, seed: 9301 });
 */
function inkPath(pts, p, opts = {}) {
  const alpha = opts.alpha === undefined ? 1 : opts.alpha;
  if (alpha <= 0 || p <= 0) return;
  const outline = inkPts(pts, { ...opts, upto: clamp01(p) });
  if (!outline.length) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.beginPath();
  outline.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.fillStyle = opts.color || '#18201F';
  g.fill();
  g.restore();
}

Object.assign(globalThis, { inkPts, inkPath });
})();
