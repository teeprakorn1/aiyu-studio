/**
 * @file tests/unit/map.test.mjs — regional map module: projection math, the islet
 * filter, organic-blob geometry, flow taper, rank styles, and defineMap wiring.
 * Pure helpers carry the logic; drawing is exercised only through a recording stub ctx.
 * Run: node --test tests/unit/map.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const env = loadScripts(['core/base.js', 'core/motion.js', 'features/map.js'],
  ['defineMap', 'mapX', 'mapY', 'focusCam', 'mapBase', 'organicBlob', 'flowPath', 'cityMark',
   'mapProject', 'mapIslet', 'mapBlobPts', 'mapRankStyle', 'qbPoint', 'flowTaper',
   'partialPts', 'mapRegion', 'mapRoutePoint', 'mapRoute', 'mapTag', 'mapImage', 'mapRegionReveal', 'morphRegion']);
const { defineMap, mapX, mapIslet, mapBlobPts, mapRankStyle, qbPoint, flowTaper } = env;

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const PROJ = { k: 60, lon0: 101, lat0: 13, cx: 540, cy: 900 };

// ── projection ────────────────────────────────────────────

test('mapProject anchors lon0/lat0 at cx/cy', () => {
  const [x, y] = env.mapProject(PROJ, 101, 13);
  assert.equal(x, 540);
  assert.equal(y, 900);
});

test('mapProject compresses longitude by cos(latRef)', () => {
  const cos = Math.cos(13 * Math.PI / 180);
  const [x] = env.mapProject(PROJ, 102, 13);
  assert.ok(near(x, 540 + 60 * cos, 1e-9), 'one degree east = k·cos px');
  const [xWide] = env.mapProject({ ...PROJ, latRef: 60 }, 102, 13);
  assert.ok(near(xWide, 540 + 60 * Math.cos(60 * Math.PI / 180), 1e-9), 'latRef overrides correction');
});

test('mapProject y grows south (lat decreases → y increases)', () => {
  const [, yN] = env.mapProject(PROJ, 101, 14);
  const [, yS] = env.mapProject(PROJ, 101, 12);
  assert.ok(yN < 900 && yS > 900, 'north is up');
});

// ── islet filter ──────────────────────────────────────────

test('mapIslet rejects tiny closed rings but keeps open and large rings', () => {
  const tinyClosed = [[100, 10], [100.4, 10], [100.4, 10.3], [100, 10.3], [100, 10]];
  const bigClosed = [[100, 10], [102, 10], [102, 12], [100, 12], [100, 10]];
  const open = [[100, 10], [100.4, 10.2], [100.9, 10.1]];
  assert.equal(mapIslet(tinyClosed), true);
  assert.equal(mapIslet(bigClosed), false);
  assert.equal(mapIslet(open), false);
  const longRing = Array.from({ length: 70 }, (_, i) => [100 + i * .001, 10 + i * .001]);
  longRing.push(longRing[0]);
  assert.equal(mapIslet(longRing), false, 'many-point rings are real coast, not islets');
});

// ── blob geometry ─────────────────────────────────────────

test('mapBlobPts is deterministic and stays inside the radius envelope', () => {
  const a = mapBlobPts(190, 120, 7), b = mapBlobPts(190, 120, 7);
  assert.deepEqual(a, b);
  assert.equal(a.length, 22);
  for (const [x, y] of a) {
    assert.ok(Math.abs(x) <= 190 * 1.15 && Math.abs(y) <= 120 * 1.15, 'within modulated envelope');
  }
  const other = mapBlobPts(190, 120, 8);
  assert.notDeepEqual(a, other, 'seed changes the shape');
});

// ── flow taper + bezier ───────────────────────────────────

test('flowTaper decreases monotonically tail→head', () => {
  let prev = Infinity;
  for (let t = 0; t <= 1; t += .1) {
    const w = flowTaper(10, t);
    assert.ok(w < prev); prev = w;
  }
  assert.ok(near(flowTaper(10, 0), 11.5) && near(flowTaper(10, 1), 5));
});

test('qbPoint traces the quadratic bezier endpoints', () => {
  assert.deepEqual(qbPoint(0, 0, 50, 100, 200, 0, 0), [0, 0]);
  assert.deepEqual(qbPoint(0, 0, 50, 100, 200, 0, 1), [200, 0]);
  const [mx, my] = qbPoint(0, 0, 50, 100, 200, 0, .5);
  assert.ok(near(mx, 75) && near(my, 50), 'quadratic midpoint = .25P0 + .5C + .25P2');
});

// ── rank styles ───────────────────────────────────────────

test('mapRankStyle tiers shrink with scalerank', () => {
  assert.deepEqual(mapRankStyle(1), [2.2, .18]);
  assert.deepEqual(mapRankStyle(4), [1.7, .15]);
  assert.deepEqual(mapRankStyle(6), [1.25, .115]);
  assert.deepEqual(mapRankStyle(9), [1, .09]);
});

// ── defineMap wiring (stub Path2D) ────────────────────────

test('defineMap projects, filters islets, prefers detail land, and errors without data', () => {
  class P2 { constructor() { this.n = 0; } moveTo() { this.n++; } lineTo() { this.n++; } closePath() {} addPath() {} }
  const restore = globalThis.Path2D;
  globalThis.Path2D = P2;
  try {
    const tiny = [[100, 10], [100.3, 10], [100.3, 10.2], [100, 10]];
    const m = defineMap({
      proj: PROJ,
      data: {
        land: [[[98, 8], [102, 8], [102, 14], [98, 14], [98, 8]]],
        coast: [tiny, [[96, 8], [99, 9], [103, 8.5]]],
        rivers: { Mekong: [[[100, 20], [101, 18], [102, 16]]] },
      },
      detail: { land: [[[99, 9], [101, 9], [101, 13], [99, 13], [99, 9]]], borders: [{ t: 'd', p: [[100, 10], [101, 11]] }], rivers: [{ n: 'Nan', r: 3, p: [[[101, 19], [102, 18]]] }] },
      cities: { sukhothai: { lon: 99.7, lat: 17.02 } },
    });
    assert.equal(m.landP.length, 1, 'detail land replaces coarse land');
    assert.equal(m.coastP.length, 1, 'detail land becomes the coast source too');
    assert.equal(m.riverP.Mekong.length, 1);
    assert.equal(m.bordersP[0].type, 'd');
    assert.equal(m.detailRiverP[0].rank, 3);
    assert.ok(near(mapX(101), 540) && near(m.y(13), 900), 'handle + globals project');
  } finally { globalThis.Path2D = restore; }
});

test('mapX throws a clear error before defineMap', () => {
  // CUR is module-scoped; a fresh load has no map registered.
  const fresh = loadScripts(['core/base.js', 'core/motion.js', 'features/map.js'], ['mapX']);
  assert.throws(() => fresh.mapX(100), /defineMap\(\) first/);
});

// ── routes and regions (atlas toolkit) ───────────────────

// Path2D is a browser API — the harness runs in node, so stub the geometry
// container (the tests assert projection math, not path recording).
if (typeof globalThis.Path2D !== 'function') {
  globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} addPath() {} };
}

test('partialPts reveals along true arc length, not point count', () => {
  // uneven spacing: short hop then long leg — p=.5 must land mid-leg, not at a vertex
  const pts = [[0, 0], [10, 0], [110, 0]];
  const half = env.partialPts(pts, .5);
  const last = half[half.length - 1];
  assert.ok(near(last[0], 55, 1e-9), 'total length 110, half = x 55');
  assert.deepEqual(env.partialPts(pts, 1), pts, 'p=1 returns the full line');
  assert.deepEqual(env.partialPts(pts, 0), [[0, 0]], 'p=0 is just the start');
});

test('defineMap projects regions with center, bbox and span in px', () => {
  env.defineMap({ proj: PROJ, data: {}, regions: [
    { key: 'dist', ring: [[100, 12], [102, 12], [102, 14], [100, 14], [100, 12]], lon: 101, lat: 13 },
  ] });
  const r = env.mapRegion('dist');
  assert.equal(r.cx, 540);
  assert.equal(r.cy, 900);
  const cos = Math.cos(13 * Math.PI / 180);
  assert.ok(near(r.x1 - r.x0, 2 * 60 * cos, 1e-6), 'bbox width = 2 deg in px');
  assert.ok(near(r.y1 - r.y0, 2 * 60, 1e-6), 'latitude is uncompressed');
  assert.equal(r.span, Math.max(r.x1 - r.x0, r.y1 - r.y0));
  assert.throws(() => env.mapRegion('nope'), /unknown region/);
});

test('defineMap projects routes once into px polylines', () => {
  env.defineMap({ proj: PROJ, data: {}, routes: {
    river: { paths: [[[101, 13], [102, 13]]], color: '#0d86b4', width: 4 },
  } });
  const cos = Math.cos(13 * Math.PI / 180);
  const pt = env.mapRoutePoint('river', 101.5, 13.5);
  assert.ok(near(pt[1], 900, 1e-9), 'route stays on its own latitude, not the query one');
  assert.ok(pt[0] > 540 && pt[0] < 540 + 60 * cos, 'nearest point lies between the endpoints');
  assert.throws(() => env.mapRoutePoint('nope', 101, 13), /unknown route/);
});

test('mapImage paints nothing without a registered map or image, and tolerates missing image', () => {
  env.defineMap({ proj: PROJ, data: {} });
  assert.doesNotThrow(() => env.mapImage(null, [100, 12, 102, 14]), 'missing image is a no-op');
});

// ── morphRegion (territory-over-time) ────────────────────

test('defineMap stores ringPx in projected px coordinates', () => {
  env.defineMap({ proj: PROJ, data: {}, regions: [
    { key: 'dist', ring: [[100, 12], [102, 12], [102, 14], [100, 14]], lon: 101, lat: 13 },
  ] });
  const r = env.mapRegion('dist');
  assert.ok(Array.isArray(r.ringPx) && r.ringPx.length === 4, 'ringPx mirrors the input ring');
  const cos = Math.cos(13 * Math.PI / 180);
  assert.ok(near(r.ringPx[0][0], 540 - 60 * cos, 1e-9) && near(r.ringPx[0][1], 900 + 60, 1e-9),
    'lon/lat west-north corner projects exactly like mapProject');
});

/** Recording ctx stub — captures moveTo/lineTo coordinates so morph geometry is assertable. */
const recordingCtx = () => {
  const ops = [];
  const ctx = new Proxy({ __ops: ops }, {
    get: (t, k) => {
      if (k === '__ops') return ops;
      return (...a) => ops.push([k, ...a]);
    },
    set: () => true,
  });
  return { ctx, ops };
};

const MORPH_REGIONS = [
  { key: 'small', ring: [[100.6, 12.8], [101.4, 12.8], [101, 13.4]], lon: 101, lat: 13 },
  { key: 'large', ring: [[100, 12], [102, 12], [102, 14], [100, 14]], lon: 101, lat: 13 },
];

test('morphRegion endpoints trace region A and B, midpoint differs from both', () => {
  env.defineMap({ proj: PROJ, data: {}, regions: MORPH_REGIONS });
  const traceAt = p => {
    const { ctx, ops } = recordingCtx();
    globalThis.g = ctx;
    env.morphRegion('small', 'large', p);
    return ops.filter(([k]) => k === 'moveTo' || k === 'lineTo').map(([, x, y]) => [x, y]);
  };
  const at0 = traceAt(0), atMid = traceAt(.5), at1 = traceAt(1);
  assert.ok(at0.length > 3 && at1.length > 3, 'the morph path reaches the canvas');
  assert.notDeepEqual(at0, at1, 'distinct regions morph between distinct shapes');
  assert.notDeepEqual(atMid, at0);
  assert.notDeepEqual(atMid, at1);
  // endpoints sit on the source perimeters: first vertex of p=0 lies on the small triangle
  const smallPx = MORPH_REGIONS[0].ring.map(([lo, la]) => env.mapProject(PROJ, lo, la));
  const distToSeg = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const q = l2 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(p[0] - (a[0] + dx * q), p[1] - (a[1] + dy * q));
  };
  for (const vtx of at0) {
    const best = Math.min(...smallPx.map((a, i) => distToSeg(vtx, a, smallPx[(i + 1) % smallPx.length])));
    assert.ok(best < 1e-6, `p=0 vertex ${vtx} must lie on region A's perimeter (off by ${best})`);
  }
});

test('morphRegion draws fill and stroke, honors alpha=0 as a no-op', () => {
  env.defineMap({ proj: PROJ, data: {}, regions: MORPH_REGIONS });
  const { ctx, ops } = recordingCtx();
  globalThis.g = ctx;
  env.morphRegion('small', 'large', .5, { fill: '#abcabc' });
  assert.ok(ops.some(([k]) => k === 'fill'), 'fill painted');
  assert.ok(ops.some(([k]) => k === 'stroke'), 'stroke painted by default');
  const before = ops.length;
  env.morphRegion('small', 'large', .5, { alpha: 0 });
  assert.equal(ops.length, before, 'alpha 0 draws nothing');
  const { ctx: ctx2, ops: ops2 } = recordingCtx();
  globalThis.g = ctx2;
  env.morphRegion('small', 'large', .5, { width: 0 });
  assert.ok(!ops2.some(([k]) => k === 'stroke'), 'width: 0 disables the stroke');
});

test('morphRegion throws a clear error for unknown regions', () => {
  env.defineMap({ proj: PROJ, data: {}, regions: MORPH_REGIONS });
  globalThis.g = recordingCtx().ctx;
  assert.throws(() => env.morphRegion('nope', 'large', .5), /unknown region "nope"/);
  assert.throws(() => env.morphRegion('small', 'nope', .5), /unknown region "nope"/);
});

test('redefining the map invalidates cached interpolators — morph follows the new geometry', () => {
  env.defineMap({ proj: PROJ, data: {}, regions: MORPH_REGIONS });
  const traceAt = p => {
    const { ctx, ops } = recordingCtx();
    globalThis.g = ctx;
    env.morphRegion('small', 'large', p);
    return ops.filter(([k]) => k === 'moveTo' || k === 'lineTo').map(([, x, y]) => [x, y]);
  };
  const before = traceAt(1);
  // redefine: same keys, shifted geometry — a stale cache would reproduce the old shape
  const shifted = MORPH_REGIONS.map(r => ({ ...r, ring: r.ring.map(([lo, la]) => [lo + 2, la]) }));
  env.defineMap({ proj: PROJ, data: {}, regions: shifted });
  const after = traceAt(1);
  assert.notDeepEqual(before, after, 'the morph must rebuild from the new region geometry');
  const cos = Math.cos(13 * Math.PI / 180);
  const dx = after[0][0] - before[0][0];
  assert.ok(near(dx, 2 * 60 * cos, 1e-6), `the shift is exactly 2 degrees east in px, got ${dx}`);
});

test('semantic string seeds are deterministic and finite for blobs and flow particles', () => {
  const a = mapBlobPts(100, 50, 'journey-local');
  assert.deepEqual(mapBlobPts(100, 50, 'journey-local'), a, 'same semantic blob seed, same geometry');
  assert.notDeepEqual(a, mapBlobPts(100, 50, 'ny-seoul'), 'different semantic seeds reshape the blob');
  assert.ok(a.flat().every(Number.isFinite), 'blob geometry finite');
  const { ctx, ops } = recordingCtx();
  globalThis.g = ctx;
  assert.doesNotThrow(() => env.flowPath(0, 0, 50, -40, 100, 0, '#e8b84c', 6, .8, { t: 2 }, 'journey-local'));
  const coords = ops.filter(([k]) => k === 'moveTo' || k === 'lineTo').flatMap(([, ...args]) => args);
  assert.ok(coords.length > 0 && coords.every(Number.isFinite), 'flow path coordinates finite');
});
