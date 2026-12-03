/**
 * @file core/paper.js — paper-craft surface vocabulary — baked grain textures (paperTex)
 * and dashed stitch seams (stitchPts/stitchPath) for the handmade paper-diorama look.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 *
 * Texture strategy: instead of a 3D bump-mapped material, the grain is baked ONCE per kind
 * into a small seamless tile and reused as a CanvasPattern. Fill the shape with its color,
 * then re-path and fill again with the pattern — the low-alpha strokes read as fiber grain.
 * Baking uses only srnd-keyed integer-hash randomness and canvas strokes, so the tile is
 * bit-identical across parallel render chunks (same Chromium rasterizer in tests and production).
 */

(() => {

const TILE = 256;
const texCache = new Map();

/**
 * Baked grain texture as a repeatable CanvasPattern — paper or felt fiber grain.
 * Bake once per kind, then use as a fillStyle overlay: fill the shape with its flat
 * color first, re-path, and fill again with this pattern to lay fiber grain on top.
 * Returns null where no DOM canvas exists (Node unit tests) — callers must treat a
 * null pattern as "skip the grain pass", never as an error.
 * @param {string} [kind='paper'] - 'paper' (subtle, 2200 short strokes) or 'felt' (dense, 7000 longer strokes)
 * @returns {CanvasPattern|null} repeating pattern, or null without a DOM
 * @example
 * SHAPE(pts, '#8a5a3a');
 * const tex = paperTex('felt');
 * if (tex) { PATH(pts); g.fillStyle = tex; g.fill(); }
 */
function paperTex(kind = 'paper') {
  if (typeof document === 'undefined') return null;
  if (texCache.has(kind)) return texCache.get(kind);
  const felt = kind === 'felt';
  const cv = document.createElement('canvas');
  cv.width = cv.height = TILE;
  const x = cv.getContext('2d');
  const n = felt ? 7000 : 2200;
  for (let i = 0; i < n; i++) {
    const a = srnd(`paper.${kind}.${i}.angle`) * Math.PI * 2;
    const len = felt ? 3 + srnd(`paper.${kind}.${i}.len`) * 9 : 2 + srnd(`paper.${kind}.${i}.len`) * 5;
    const px = srnd(`paper.${kind}.${i}.x`) * TILE, py = srnd(`paper.${kind}.${i}.y`) * TILE;
    const white = srnd(`paper.${kind}.${i}.w`) < .5;
    x.strokeStyle = white ? `rgba(255,255,255,${felt ? .11 : .05})` : `rgba(0,0,0,${felt ? .11 : .05})`;
    x.lineWidth = felt ? 1.3 : 1;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) {
      x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + dx, py + oy + dy); x.stroke();
    }
  }
  const pat = g ? g.createPattern(cv, 'repeat') : null;
  texCache.set(kind, pat);
  return pat;
}

// inward normal of edge tangent (tx, ty) for the given winding sign — pure vector math
const inNormal = (tx, ty, wind) => wind > 0 ? [-ty, tx] : [ty, -tx];

/**
 * Inset polyline parallel to pts at a fixed distance inward — the seam line a stitch
 * row follows. Per-vertex miter offset of the averaged edge normals, clamped so sharp
 * corners cannot spike. Closed shapes derive the inward side from their winding;
 * open polylines offset to the left of travel direction (no interior exists).
 * Pure geometry — deterministic and unit-testable without a DOM.
 * @param {Array<[number, number]>} pts - polygon/polyline vertices in px
 * @param {object} [opts] - options
 * @param {number} [opts.inset=8] - inset distance in px (positive = inward)
 * @param {boolean} [opts.close=true] - treat pts as a closed polygon ring
 * @returns {Array<[number, number]>} inset polyline in px, same length as pts
 * @throws {TypeError} when pts is malformed or inset is not finite
 * @example
 * const seam = stitchPts(hillPts, { inset: 10 });
 */
function stitchPts(pts, opts = {}) {
  if (!Array.isArray(pts) || pts.length < 2) throw new TypeError(`stitchPts: pts must be an array of at least 2 points, got ${String(pts)}`);
  for (const p of pts) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new TypeError(`stitchPts: every point must be [finite x, finite y], got ${String(p)}`);
    }
  }
  const inset = opts.inset === undefined ? 8 : opts.inset;
  if (!Number.isFinite(inset)) throw new TypeError(`stitchPts: inset must be a finite number of px, got ${String(inset)}`);
  const close = opts.close === undefined ? true : opts.close;
  const n = pts.length;
  const count = close ? n : n - 1;
  // winding of the ring — shoelace sign decides which normal points inward
  let area = 0;
  if (close) for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
    area += x1 * y2 - x2 * y1;
  }
  const wind = close ? Math.sign(area) || 1 : 1;
  // unit inward normal per edge
  const norms = [];
  for (let i = 0; i < count; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
    const l = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = inNormal((x2 - x1) / l, (y2 - y1) / l, wind);
    norms.push([nx, ny]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    // adjacent edges: previous edge ends here, next edge starts here
    const pi = close ? (i - 1 + n) % n : Math.max(0, i - 1);
    const ni = close ? i : Math.min(i, count - 1);
    let [ax, ay] = norms[pi], [bx, by] = norms[ni];
    let mx = ax + bx, my = ay + by;
    const ml = Math.hypot(mx, my);
    if (ml < 1e-9) { mx = bx; my = by; } else { mx /= ml; my /= ml; }
    // miter correction: stretch along the bisector so perpendicular inset stays exact,
    // clamped to 3× so needle-sharp corners cannot spike across the shape
    const cosHalf = Math.max(.34, mx * bx + my * by);
    const d = inset / cosHalf;
    out.push([pts[i][0] + mx * d, pts[i][1] + my * d]);
  }
  return out;
}

/**
 * Stroke a dashed stitch seam along the inset of a polygon — the papercraft thread row.
 * Draws nothing where no DOM canvas exists. Uses setLineDash on the inset polyline, so
 * dash placement is the canvas rasterizer's own — stable within one Chromium version.
 * @param {Array<[number, number]>} pts - polygon/polyline vertices in px
 * @param {object} [opts] - stitchPts options plus:
 * @param {number} [opts.dash=9] - dash length in px
 * @param {number} [opts.gap=7] - gap length in px
 * @param {number} [opts.w=2.5] - thread width in px
 * @param {string} [opts.color='#f6f1e4'] - thread color
 * @param {number} [opts.alpha=1] - overall opacity 0..1
 * @returns {void}
 * @example
 * SHAPE(hillPts, '#c4d1f5');
 * stitchPath(hillPts, { inset: 12, color: '#eef3ff', dash: 11, gap: 9 });
 */
function stitchPath(pts, opts = {}) {
  if (!g) return;
  const alpha = opts.alpha === undefined ? 1 : opts.alpha;
  if (alpha <= 0) return;
  const seam = stitchPts(pts, opts);
  const close = opts.close === undefined ? true : opts.close;
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.beginPath();
  seam.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  if (close) g.closePath();
  g.setLineDash([opts.dash === undefined ? 9 : opts.dash, opts.gap === undefined ? 7 : opts.gap]);
  g.lineWidth = opts.w === undefined ? 2.5 : opts.w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = opts.color || '#f6f1e4';
  g.stroke();
  g.restore();
}

Object.assign(globalThis, { paperTex, stitchPts, stitchPath });
})();
