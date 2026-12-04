/**
 * @file core/base.js — kernel primitives — canvas constants, shape helpers, segmenters, shared color/seeded-random utilities.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {

// The canvas element is the dimension truth of the whole pipeline: every layout constant
// derives from W/H, and the browser paints exactly at canvas size. Vertical 1080x1920 is the
// scaffold default; flipping to landscape is a two-attribute edit in index.html + preview.html.
const canvas = typeof document !== 'undefined' ? document.getElementById('c') : null;
const W = canvas?.width || 1080, H = canvas?.height || 1920, OL = '#1d1a17', OW = 9;
const g = canvas ? canvas.getContext('2d') : null;
const L = typeof TALK !== 'undefined' ? TALK.lines : [];
const FONT = '"Kanit","Leelawadee UI",sans-serif';
/**
 * Clamp a number to the 0..1 range.
 * @param {number} v - input value
 * @returns {number} value in 0..1
 */
const clamp01 = v => Math.min(1, Math.max(0, v));
/**
 * Linear interpolation between two values.
 * @param {number} a - value at p = 0
 * @param {number} b - value at p = 1
 * @param {number} p - progress 0..1 (not clamped)
 * @returns {number} interpolated value
 */
const lerp = (a, b, p) => a + (b - a) * p;
const SEG_WORD = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const SEG_GRAPH = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;
/**
 * Split text into grapheme clusters so Thai vowels and tone marks never separate from their base consonant.
 * @param {string} txt - text to split
 * @returns {string[]} grapheme clusters in order
 */

const splitGraphemes = txt => SEG_GRAPH ? Array.from(SEG_GRAPH.segment(txt), s => s.segment) : Array.from(txt);

/**
 * Two-bone IK solver — pin a hand/foot at a target and get the joint angles back.
 * Pure math: law of cosines with the reach clamped inside [|l1-l2|, l1+l2].
 * Convention: angles in radians, measured from the +y (down) axis, positive toward +x —
 * a1 rotates the root limb at (ox, oy), a2 is the interior angle at the middle joint
 * (pi = straight). Use bend +1/-1 to pick the elbow/knee side.
 * @param {number} ox - root joint x in px @param {number} oy - root joint y in px
 * @param {number} tx - target x in px @param {number} ty - target y in px
 * @param {number} l1 - first bone length in px @param {number} l2 - second bone length in px
 * @param {number} [bend=1] - joint bend direction, +1 or -1
 * @returns {{a1: number, a2: number, reach: number}} angles in radians and the clamped reach in px
 * @example
 *   const { a1, a2 } = ikSolve(hx, hy, cupX, cupY, 90, 88);  // pose an arm to a held cup
 */
const ikSolve = (ox, oy, tx, ty, l1, l2, bend = 1) => {
  for (const [n, v] of [['ox', ox], ['oy', oy], ['tx', tx], ['ty', ty], ['l1', l1], ['l2', l2]]) {
    if (!Number.isFinite(v)) throw new TypeError(`ikSolve: ${n} must be finite, got ${v}`);
  }
  if (l1 <= 0 || l2 <= 0) throw new TypeError('ikSolve: bone lengths must be positive');
  const dx = tx - ox, dy = ty - oy;
  const d = Math.min(l1 + l2 - 1e-6, Math.max(Math.abs(l1 - l2) + 1e-6, Math.hypot(dx, dy)));
  const aim = Math.atan2(dx, dy);
  const al = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const a2 = Math.PI - Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))));
  return { a1: aim - bend * al, a2, reach: d };
};


/* Drawing primitives — the vocabulary every scene is built from:
 * PATH(pts) polygon path · SHAPE(pts,fill) filled+outlined polygon · CIRC(x,y,r,fill,lw)
 * LIMB(x1,y1,x2,y2,w,fill) outlined round-cap segment · LINE(pts,w) polyline
 * RRECT(x,y,w,h,r,fill,lw) rounded rect · TXT(txt,x,y,size,color,align,weight) text (Kanit)
 * fitTXT(txt,x,y,maxW,size,color,align,weight) text shrunk to fit maxW
 * ease(p) cubic ease-out · easeInOut easeBack easeElastic springy motion curves · clamp01(v) · lerp(a,b,p) */
/**
 * Build a closed polygon path on the current canvas context.
 * @param {Array<[number, number]>} pts - vertices in px
 * @returns {void}
 */
const PATH = pts => { const g = globalThis.g; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
/**
 * Fill a polygon and outline it.
 * @param {Array<[number, number]>} pts - vertices in px
 * @param {string} fill - CSS fill color
 * @returns {void}
 */
const SHAPE = (pts, fill) => { const g = globalThis.g; PATH(pts); g.fillStyle = fill; g.fill(); g.lineWidth = OW; g.strokeStyle = OL; g.lineJoin = 'round'; g.stroke(); };
/**
 * Fill a circle with an optional outline.
 * @param {number} x - center x in px
 * @param {number} y - center y in px
 * @param {number} r - radius in px
 * @param {string} fill - CSS fill color
 * @param {number} [lw=OW] - outline width in px; 0 disables the outline
 * @returns {void}
 */
const CIRC = (x, y, r, fill, lw = OW) => { const g = globalThis.g; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = OL; g.stroke(); } };
/**
 * Draw an outlined round-cap segment, used for limbs.
 * @param {number} x1 - start x in px
 * @param {number} y1 - start y in px
 * @param {number} x2 - end x in px
 * @param {number} y2 - end y in px
 * @param {number} w - stroke width in px
 * @param {string} fill - CSS color of the segment body
 * @returns {void}
 */
const LIMB = (x1, y1, x2, y2, w, fill) => { const g = globalThis.g; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = OL; g.lineWidth = w + OW * 2; g.stroke(); g.strokeStyle = fill; g.lineWidth = w; g.stroke(); };
/**
 * Stroke an open polyline with round caps.
 * @param {Array<[number, number]>} pts - vertices in px
 * @param {number} w - stroke width in px
 * @returns {void}
 */
const LINE = (pts, w) => { const g = globalThis.g; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = OL; g.stroke(); };
/**
 * Fill a rounded rectangle with an optional outline.
 * @param {number} x - left edge in px
 * @param {number} y - top edge in px
 * @param {number} w - width in px
 * @param {number} h - height in px
 * @param {number} r - corner radius in px
 * @param {string} fill - CSS fill color
 * @param {number} [lw=OW] - outline width in px; 0 disables the outline
 * @returns {void}
 */
const RRECT = (x, y, w, h, r, fill, lw = OW) => { const g = globalThis.g; g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = OL; g.stroke(); } };
/**
 * Draw one line of text in the brand font.
 * @param {string} txt - text to draw
 * @param {number} x - anchor x in px
 * @param {number} y - baseline y in px
 * @param {number} size - font size in px
 * @param {string} color - CSS fill color
 * @param {string} [align='center'] - canvas textAlign value
 * @param {number} [weight=700] - font weight 100..900
 * @returns {void}
 */
const TXT = (txt, x, y, size, color, align = 'center', weight = 700) => { const g = globalThis.g; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.fillStyle = color; g.fillText(txt, x, y); };
/**
 * Draw text, shrinking the font in 2 px steps until it fits maxW (never below 24 px).
 * @param {string} txt - text to draw
 * @param {number} x - anchor x in px
 * @param {number} y - baseline y in px
 * @param {number} maxW - maximum rendered width in px
 * @param {number} size - starting font size in px
 * @param {string} color - CSS fill color
 * @param {string} [align='center'] - canvas textAlign value
 * @param {number} [weight=700] - font weight 100..900
 * @returns {number} font size actually used in px
 */
const fitTXT = (txt, x, y, maxW, size, color, align = 'center', weight = 700) => {
  const g = globalThis.g;
  let sz = size;
  g.font = `${weight} ${sz}px ${FONT}`;
  while (g.measureText(txt).width > maxW && sz > 24) { sz -= 2; g.font = `${weight} ${sz}px ${FONT}`; }
  TXT(txt, x, y, sz, color, align, weight);
  return sz;
};

/**
 * Measure one string using the runtime brand font.
 * @param {string} txt - text to measure
 * @param {number} size - font size in px
 * @param {number} [weight=700] - font weight 100..900
 * @returns {number} rendered text width in px
 * @throws {TypeError} when the canvas context or size is invalid
 */
const measureTXTWidth = (txt, size, weight = 700) => {
  const g = globalThis.g;
  if (!g || !Number.isFinite(size) || size <= 0) throw new TypeError('measureTXTWidth: context and positive finite size are required');
  g.font = `${weight} ${size}px ${FONT}`;
  return g.measureText(String(txt)).width;
};

/**
 * Measure explicit lines and choose a font size that fits a text block within maxW.
 * Thai, Lao, Khmer, and Myanmar use taller line spacing for combining marks.
 * @param {string} txt - text with optional newline-separated rows
 * @param {number} maxW - maximum row width in px
 * @param {number} size - starting font size in px
 * @param {number} [weight=700] - font weight 100..900
 * @param {object} [opts] - layout options
 * @param {number} [opts.min=18] - minimum font size in px
 * @param {number} [opts.lineH] - line height multiplier; defaults by script
 * @returns {{lines: string[], size: number, width: number, lineH: number, height: number, fits: boolean}} measured layout in px
 * @throws {TypeError} when width or font metrics are invalid
 */
const measureTXTBlock = (txt, maxW, size, weight = 700, opts = {}) => {
  if (!Number.isFinite(maxW) || maxW <= 0 || !Number.isFinite(size) || size <= 0) {
    throw new TypeError('measureTXTBlock: maxW and size must be finite positive px values');
  }
  const lines = String(txt).split(/\r?\n/);
  const complex = /[\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF]/.test(txt);
  const min = opts.min === undefined ? 18 : opts.min;
  if (!Number.isFinite(min) || min <= 0) throw new TypeError('measureTXTBlock: min must be finite positive px');
  let actualSize = size;
  const measure = () => Math.max(1, ...lines.map(line => measureTXTWidth(line, actualSize, weight)));
  let width = measure();
  while (width > maxW && actualSize > min) {
    actualSize = Math.max(min, actualSize - 2);
    width = measure();
  }
  const lineH = Math.round(actualSize * (opts.lineH || (complex ? 1.34 : 1.18)));
  return { lines, size: actualSize, width, lineH, height: lineH * lines.length, fits: width <= maxW };
};

/**
 * Draw newline-separated text centered vertically around y, shrinking until each row fits.
 * @param {string} txt - text with optional newline-separated rows
 * @param {number} x - horizontal anchor in px
 * @param {number} y - vertical center of the text block in px
 * @param {number} maxW - maximum row width in px
 * @param {number} size - starting font size in px
 * @param {string} color - CSS fill color
 * @param {string} [align='center'] - canvas textAlign value
 * @param {number} [weight=700] - font weight 100..900
 * @param {object} [opts] - layout options passed to measureTXTBlock
 * @returns {{lines: string[], size: number, width: number, lineH: number, height: number, fits: boolean}} measured layout in px
 */
const blockTXT = (txt, x, y, maxW, size, color, align = 'center', weight = 700, opts = {}) => {
  const layout = measureTXTBlock(txt, maxW, size, weight, opts);
  const firstY = y - (layout.lines.length - 1) * layout.lineH / 2;
  layout.lines.forEach((line, i) => TXT(line, x, firstY + i * layout.lineH, layout.size, color, align, weight));
  return layout;
};

// shared color/seeded-random primitives (used by atmosphere, people, and any feature)
/**
 * FNV-1a 32-bit hash of a string, hashing UTF-16 code units with integer multiply+xor only
 * (offset basis 0x811c9dc5, prime 0x01000193) — bit-exact in every JS engine by construction.
 * @param {string} str - input text
 * @returns {number} unsigned 32-bit hash
 */
const fnv1a = str => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
};
/**
 * Deterministic pseudo-random value in [0, 1) for a seed — a pure hash, not a sequence:
 * the same seed always yields the same value regardless of call order, and every value is
 * bit-exact across JS engines because the implementation is integer arithmetic only
 * (FNV-1a string hash feeding one Mulberry32 diffusion step; no transcendental functions).
 *
 * Seeds may be numbers or strings, with `srnd(5) === srnd('5')`. Prefer semantic dotted
 * string keys over numeric seed arithmetic — `srnd(`motes.${seed}.${i}.x`)` documents which
 * channel the value feeds and can never collide with a sibling channel by construction.
 * The author-facing seed parameter stays inside the key so authors still re-tune a pattern
 * by changing one number.
 *
 * @param {number|string} seed - numeric seed or string key
 * @returns {number} value in [0, 1)
 * @example
 * srnd('rain.3.phase')   // semantic key — stable, self-documenting
 * srnd(7)                // numeric seed — same value as srnd('7')
 */
const srnd = seed => {
  const z = (fnv1a(String(seed)) + 0x6d2b79f5) | 0;
  let t = Math.imul(z ^ (z >>> 15), z | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const finiteArg = (v, name) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${name} must be a finite number, got ${String(v)}`);
  return v;
};
const hash32 = n => { n = Math.imul(n ^ (n >>> 16), 0x7feb352d); n = Math.imul(n ^ (n >>> 15), 0x846ca68b); return (n ^ (n >>> 16)) >>> 0; };
const NOISE_PERM = (() => {
  const p = Array.from({ length: 256 }, (_, k) => k);
  for (let k = 255; k > 0; k--) { const j = hash32(k ^ 0x5a17c3e9) % (k + 1); [p[k], p[j]] = [p[j], p[k]]; }
  return Array.from({ length: 512 }, (_, k) => p[k & 255]);
})();
const NOISE_GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 1], [0, -1]];
const NOISE_F2 = 0.3660254037844386, NOISE_G2 = 0.21132486540518713;
const noiseCorner = (cx, cy, gi) => {
  const t = .5 - cx * cx - cy * cy;
  if (t <= 0) return 0;
  const t2 = t * t;
  const grad = NOISE_GRAD[gi];
  return t2 * t2 * (grad[0] * cx + grad[1] * cy);
};
/**
 * Deterministic 2D simplex noise: a fixed field that is smooth, with values about -1..1.
 * The scale is the caller's: noise2(x * freq, y * freq) changes on a length of about 1 / freq.
 * @param {number} x - sample x, unitless
 * @param {number} y - sample y, unitless
 * @returns {number} noise value, about -1..1
 * @throws {TypeError} when x or y is not a finite number
 */
const noise2 = (x, y) => {
  finiteArg(x, 'noise2 x'); finiteArg(y, 'noise2 y');
  const s = (x + y) * NOISE_F2;
  const i = Math.floor(x + s), j = Math.floor(y + s);
  const u = (i + j) * NOISE_G2;
  const x0 = x - (i - u), y0 = y - (j - u);
  const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
  const x1 = x0 - i1 + NOISE_G2, y1 = y0 - j1 + NOISE_G2;
  const x2 = x0 - 1 + 2 * NOISE_G2, y2 = y0 - 1 + 2 * NOISE_G2;
  const ii = ((i % 256) + 256) % 256, jj = ((j % 256) + 256) % 256;
  const n = noiseCorner(x0, y0, NOISE_PERM[ii + NOISE_PERM[jj]] % 12)
    + noiseCorner(x1, y1, NOISE_PERM[ii + i1 + NOISE_PERM[jj + j1]] % 12)
    + noiseCorner(x2, y2, NOISE_PERM[ii + 1 + NOISE_PERM[jj + 1]] % 12);
  return 70 * n;
};

// ── Shape morphing — technique adopted from flubber (MIT), reimplemented; see docs/acknowledgements.md.
// Correspondence is the real problem of morphing: which point of ring A pairs with which
// point of ring B. The pipeline: normalize both rings (consistent winding, dense even
// sampling), equalize point counts along true arc length, rotate one ring to the offset
// that minimizes total squared error — then the interpolation itself is a plain lerp.
// Arithmetic only (no transcendental functions), so results are stable across engines.

/** Signed area of a closed ring (positive = counterclockwise in math orientation). Internal. */
const ringSignedArea = pts => {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    sum += ax * by - bx * ay;
  }
  return sum / 2;
};

/** Perimeter of a closed ring in px. Internal. */
const ringPerimeter = pts => {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    sum += Math.hypot(bx - ax, by - ay);
  }
  return sum;
};

/** Validate, strip a duplicated closing point, enforce consistent winding, and resample
 * so no segment exceeds maxSeg — dense even sampling is what makes interpolation smooth. Internal. */
const morphNorm = (pts, maxSeg) => {
  if (!Array.isArray(pts)) throw new TypeError(`morphPts: ring must be an array of [x, y] points, got ${String(pts)}`);
  const ring = pts.slice();
  if (ring.length > 1) {
    const [ax, ay] = ring[0], [bx, by] = ring[ring.length - 1];
    if (Math.hypot(bx - ax, by - ay) < 1e-9) ring.pop();
  }
  if (ring.length < 3) throw new TypeError(`morphPts: ring needs at least 3 distinct points, got ${ring.length}`);
  for (const p of ring) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new TypeError(`morphPts: every point must be [finite x, finite y], got ${String(p)}`);
    }
  }
  if (ringSignedArea(ring) > 0) ring.reverse();
  if (!ringPerimeter(ring)) throw new TypeError('morphPts: degenerate ring — all points are coincident');
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    out.push(a);
    const slices = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxSeg);
    for (let k = 1; k < slices; k++) out.push([lerp(a[0], b[0], k / slices), lerp(a[1], b[1], k / slices)]);
  }
  return out;
};

/** Insert numPoints extra vertices spaced evenly along the perimeter (step = perimeter/numPoints),
 * so added points carry geometric meaning instead of clustering on long edges. Mutates ring. Internal. */
const addRingPoints = (ring, numPoints) => {
  const desired = ring.length + numPoints, step = ringPerimeter(ring) / numPoints;
  let i = 0, cursor = 0, insertAt = step / 2;
  while (ring.length < desired) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (insertAt <= cursor + seg) {
      const q = seg ? (insertAt - cursor) / seg : 0;
      ring.splice(i + 1, 0, [lerp(a[0], b[0], q), lerp(a[1], b[1], q)]);
      insertAt += step;
      continue;
    }
    cursor += seg;
    i++;
  }
};

/** Rotate ring in place to the starting offset that minimizes total squared distance to vs —
 * the alignment step that separates a natural morph from a twisting one. Runs once at
 * interpolator construction, never per frame. Internal. */
const alignRing = (ring, vs) => {
  const len = ring.length;
  let min = Infinity, best = 0;
  for (let offset = 0; offset < len; offset++) {
    let sum = 0;
    for (let i = 0; i < len; i++) {
      const [ax, ay] = ring[(offset + i) % len], [bx, by] = vs[i];
      const d = Math.hypot(ax - bx, ay - by);
      sum += d * d;
      if (sum >= min) break; // branchless early-out: this offset cannot win
    }
    if (sum < min) { min = sum; best = offset; }
  }
  if (best) ring.push(...ring.splice(0, best));
};

/**
 * Build a shape morph interpolator between two closed polygons. Returns a pure function
 * of t: fn(0) traces the from-shape, fn(1) the to-shape, values in between morph smoothly
 * without the inversions and twists of naive vertex interpolation. Point correspondence
 * is chosen once at construction (winding normalization, arc-length equalization,
 * rotation alignment) — construction cost is O(n²) in the denser point count, so build
 * the interpolator once at setup and reuse it across frames, never inside a render loop.
 *
 * Both inputs must be simple polygons (no holes); self-intersection mid-morph is possible
 * for very dissimilar shapes — this is a best-guess morph, so eyeball it like any visual.
 * Deterministic: pure arithmetic, identical inputs always produce identical output.
 *
 * @param {Array<[number, number]>} fromPts - starting ring vertices in px (closing point optional)
 * @param {Array<[number, number]>} toPts - ending ring vertices in px (closing point optional)
 * @param {object} [opts] - options
 * @param {number} [opts.maxSegmentLength=10] - resampling density in px; smaller = smoother correspondence, larger construction cost
 * @returns {function} interpolator fn(t) with t 0..1 returning a ring [[x, y], …] in px
 * @throws {TypeError} when a ring is malformed (non-finite points, fewer than 3 distinct points, zero perimeter)
 * @example
 * const morph = morphPts(territory1350, territory1430);  // once, at setup
 * SHAPE(morph(rv(o, 4)), fill);                          // per frame, driven by dialogue
 */
const morphPts = (fromPts, toPts, opts = {}) => {
  const maxSeg = opts.maxSegmentLength === undefined ? 10 : finiteArg(opts.maxSegmentLength, 'morphPts maxSegmentLength');
  if (maxSeg <= 0) throw new TypeError(`morphPts: maxSegmentLength must be positive, got ${maxSeg}`);
  const a = morphNorm(fromPts, maxSeg), b = morphNorm(toPts, maxSeg);
  const diff = a.length - b.length;
  if (diff < 0) addRingPoints(a, -diff);
  else if (diff > 0) addRingPoints(b, diff);
  alignRing(a, b);
  return t => a.map((pa, i) => [lerp(pa[0], b[i][0], t), lerp(pa[1], b[i][1], t)]);
};

const hexRGB = (name, hex) => {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) throw new TypeError(`${name} must be a #rrggbb color, got ${String(hex)}`);
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
/**
 * Mix two #rrggbb colors and return an rgb() string.
 * @param {string} a - start color as #rrggbb
 * @param {string} b - end color as #rrggbb
 * @param {number} p - mix amount, clamped to 0..1 (0 = a, 1 = b)
 * @returns {string} rgb(r,g,b) CSS color
 * @throws {TypeError} when a or b is not #rrggbb, or p is not a finite number
 */
function mixHex(a, b, p) {
  const [ar, ag, ab] = hexRGB('mixHex a', a), [br, bg, bb] = hexRGB('mixHex b', b);
  const q = clamp01(finiteArg(p, 'mixHex p'));
  return `rgb(${Math.round(lerp(ar, br, q))},${Math.round(lerp(ag, bg, q))},${Math.round(lerp(ab, bb, q))})`;
}

/**
 * Convert a #rrggbb color to rgba() with the given alpha.
 * @param {string} hex - color as #rrggbb
 * @param {number} a - alpha, clamped to 0..1
 * @returns {string} CSS color
 * @throws {TypeError} when hex is not #rrggbb, or a is not a finite number
 */
function hexA(hex, a) {
  const [cr, cg, cb] = hexRGB('hexA color', hex);
  return `rgba(${cr},${cg},${cb},${clamp01(finiteArg(a, 'hexA alpha'))})`;
}

/**
 * Run fn with every drawing primitive and feature helper targeting cx instead of the
 * main canvas context. Story/feature code resolves the context through globalThis.g at
 * call time, so rebinding it swaps the draw target system-wide for the synchronous
 * duration of fn — restored in finally even when fn throws. Synchronous use only.
 * @param {CanvasRenderingContext2D} cx - draw target for the duration of fn
 * @param {function} fn - synchronous drawing callback
 * @returns {*} fn's return value
 * @example
 *   withCtx(offscreenCtx, () => { SHAPE(hillPts, '#2A1E16'); TXT('ฝาแฝด', 100, 200, 40, '#fff'); });
 */
const withCtx = (cx, fn) => {
  const prev = globalThis.g;
  globalThis.g = cx;
  try { return fn(); } finally { globalThis.g = prev; }
};

Object.assign(globalThis, { W,H,OL,OW,g,L,FONT,clamp01,lerp,SEG_WORD,SEG_GRAPH,splitGraphemes,ikSolve,withCtx,PATH,SHAPE,CIRC,LIMB,LINE,RRECT,TXT,fitTXT,measureTXTWidth,measureTXTBlock,blockTXT,srnd,noise2,morphPts,mixHex,hexA });
})();
