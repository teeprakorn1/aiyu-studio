/**
 * @file core/paths.js — pure arc-length motion path primitives (polylines/cubic curves as arrays, no DOM).
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {
'use strict';

/**
 * Sample a cubic Bézier into polyline points — pure math, the generalized form of map.js qbPoint.
 * @param {number} x1 - start x in px
 * @param {number} y1 - start y in px
 * @param {number} c1x - first control x in px
 * @param {number} c1y - first control y in px
 * @param {number} c2x - second control x in px
 * @param {number} c2y - second control y in px
 * @param {number} x2 - end x in px
 * @param {number} y2 - end y in px
 * @param {number} [n=24] - sample count (points returned is n+1, endpoints exact)
 * @returns {number[][]} sampled [[x,y], ...] including both exact endpoints
 * @example
 *   cubicPoly(0, 0, 50, -80, 150, -80, 200, 0, 16);
 */
function cubicPoly(x1, y1, c1x, c1y, c2x, c2y, x2, y2, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([
      u * u * u * x1 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x2,
      u * u * u * y1 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y2,
    ]);
  }
  return pts;
}

/**
 * Compile a polyline into an arc-length parameterized path — the deterministic lookup table.
 * pointAt/tangentAt then evaluate uniform-progress positions: p=0.5 means HALFWAY ALONG the
 * path's length, not halfway through the parameter — constant-speed motion for cameras,
 * props, particles, and map routes without manual ease correction.
 * Degenerate zero-length paths are legal: pointAt returns the single point, tangent [1,0].
 * @param {number[][]} pts - polyline vertices [[x,y], ...] in px, at least 1 point
 * @returns {{ length: number, pointAt: function(number): number[], tangentAt: function(number): number[], slicePts: function(number, number): number[][] }}
 *   length in px; pointAt/tangentAt take progress 0..1 and return [x,y] / unit [dx,dy];
 *   slicePts(p0,p1) returns the sub-polyline covering progress p0..p1 inclusive of exact cut points; the range is normalized so points always run FORWARD along the path even when p0>p1 — reverse the returned array yourself for reverse traversal
 * @example
 *   const route = arcPath(cubicPoly(100, 900, 300, 400, 700, 400, 900, 900));
 *   const [x, y] = route.pointAt(loopP(t, 6));
 *   const [dx, dy] = route.tangentAt(0.5);
 */
function arcPath(pts) {
  if (!pts.length) throw new Error('arcPath: needs at least one point');
  // cumulative length table — one pass, deterministic float addition in fixed order
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
    cum.push(cum[i - 1] + Math.sqrt(dx * dx + dy * dy));
  }
  const length = cum[cum.length - 1];

  /** locate segment index and local fraction for arc distance d — linear scan in fixed order */
  function locate(d) {
    if (d <= 0) return { i: 0, f: 0 };
    for (let i = 1; i < cum.length; i++) {
      if (d <= cum[i]) {
        const segLen = cum[i] - cum[i - 1];
        return { i: i - 1, f: segLen > 0 ? (d - cum[i - 1]) / segLen : 0 };
      }
    }
    return { i: cum.length - 2, f: 1 };
  }

  function pointAt(p) {
    if (length === 0) return [pts[0][0], pts[0][1]];
    const d = Math.min(Math.max(p, 0), 1) * length;
    const { i, f } = locate(d);
    const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  function tangentAt(p) {
    if (length === 0) return [1, 0];
    const d = Math.min(Math.max(p, 0), 1) * length;
    const { i } = locate(d);
    const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.sqrt(dx * dx + dy * dy);
    return len > 0 ? [dx / len, dy / len] : [1, 0];
  }

  function slicePts(p0, p1) {
    const lo = Math.min(Math.max(Math.min(p0, p1), 0), 1), hi = Math.min(Math.max(Math.max(p0, p1), 0), 1);
    if (length === 0) return [[pts[0][0], pts[0][1]]];
    const out = [pointAt(lo)];
    const dLo = lo * length, dHi = hi * length;
    for (let i = 1; i < cum.length - 1; i++) {
      if (cum[i] > dLo && cum[i] < dHi) out.push([pts[i][0], pts[i][1]]);
    }
    out.push(pointAt(hi));
    return out;
  }

  return { length, pointAt, tangentAt, slicePts };
}

Object.assign(globalThis, { cubicPoly, arcPath });
})();
