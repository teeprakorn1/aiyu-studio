/**
 * @file features/map.js — animated regional cartography (optional module)
 * ------------------------------------------------------------------
 * The "documentary map" toolkit ported upstream from the thai-origins (v0.2.0)
 * and tai-speaking-peoples (v0.7.0) productions: an equirectangular lon/lat
 * projection, a layered parchment-style base map (ocean → shelf glow → land →
 * relief → rivers → borders → coastline), a geo-anchored camera, city markers,
 * organic influence blobs, and tapered luminous flow paths for migrations and
 * journeys — all deterministic, all driven by dialogue lines through rv().
 *
 * DATA, NOT GEOGRAPHY: this module renders whatever `defineMap()` is given.
 * Geodata is story-level — build it from Natural Earth (public domain) or reuse
 * the bundled datasets; see docs/authoring/04-maps.md for the MAPDATA and
 * MAPDATA_DETAIL schemas and the generator tools in
 * examples/legacy/tai-speaking-peoples/tools/.
 *
 * LOAD ORDER: after core/ runtime files, before story/style.js — it uses core
 * globals only (g, W, H, srnd, noise2, mixHex, hexA, clamp01, lerp, ease, cam,
 * CIRC, TXT, fitTXT). Features must not depend on each other.
 *
 * QUICK RECIPE
 * ------------
 *   // once, at story setup (data lives in story-level mapdata.js files):
 *   defineMap({
 *     proj: { k: 60, lon0: 101, lat0: 13 },          // px/deg + anchor lon/lat
 *     data: MAPDATA,                                  // {land, coast, rivers}
 *     detail: MAPDATA_DETAIL,                         // optional {land, borders, rivers}
 *     cities: { sukhothai: { lon: 99.7, lat: 17.02, n: 'สุโขทัย' } },
 *     riverStyle: { Mekong: [4.2, .5], 'Chao Phraya': [3.4, .5] },
 *     ridges: [[[[97.4,21],[98.2,20],[99.2,19.2],[100,18.4]], 90, .14]],
 *   });
 *
 *   // inside a scene:
 *   focusCam(o, 100.6, 16.5, 540, 880, 1.12, 1.22, () => {
 *     mapBase(o, { dim: .3 });
 *     organicBlob(mapX(100.8), mapY(15.8), 190, 120, .2, '#C79B4A', rv(o, 4), 7);
 *     flowPath(mapX(99), mapY(19), mapX(102.5), mapY(17), mapX(101.4), mapY(15.4),
 *              '#E05252', 10, rv(o, 5, 2.2), o, 3);
 *     cityMark('sukhothai', rv(o, 6), { capital: true });
 *   });
 *
 * Everything is a pure function of t: Path2D geometry is built once in
 * defineMap, ambient animation (blob dash crawl, flow particles) derives from
 * g.__t / o.t, and all scatter uses srnd() seeds — chunk rendering stays
 * bit-identical.
 */

// NOTE: like atmosphere.js and globe.js this module is fully IIFE-wrapped; nothing
// is declared at global lexical scope. Pure helpers (mapProject, mapIslet,
// mapBlobPts, qbPoint, flowTaper) are exported for unit tests — the author-facing
// API is defineMap/mapX/mapY/focusCam/mapBase/cityMark/organicBlob/flowPath.

(() => {

// ── Pure helpers (exported for tests; also useful in scene code) ────

/**
 * Project lon/lat degrees to canvas px using an equirectangular projection with
 * latitude compression at the reference latitude.
 * @param {object} proj - {k:px per degree, lon0, lat0: anchor degrees, cx, cy: anchor px, latRef?: degrees for cos correction}
 * @param {number} lon - longitude in degrees
 * @param {number} lat - latitude in degrees
 * @returns {[number, number]} [x, y] in px
 */
function mapProject(proj, lon, lat) {
  const cos = Math.cos(((proj.latRef === undefined ? proj.lat0 : proj.latRef) * Math.PI) / 180);
  return [proj.cx + proj.k * cos * (lon - proj.lon0), proj.cy - proj.k * (lat - proj.lat0)];
}

/**
 * The tiny-island trap: real coast data carries small closed rings (delta islets)
 * that collapse into scratchy fans when stroked wide. Detect them for filtering.
 * @param {Array<[number, number]>} line - lon/lat polyline
 * @param {number} [maxSpanDeg=1.1] - reject closed rings whose lon+lat span (deg) is below this
 * @returns {boolean} true if the line is a tiny closed islet ring
 */
function mapIslet(line, maxSpanDeg = 1.1) {
  if (line.length >= 60) return false;
  const a = line[0], b = line[line.length - 1];
  if (Math.abs(a[0] - b[0]) >= .01 || Math.abs(a[1] - b[1]) >= .01) return false;
  let minLo = 1e9, maxLo = -1e9, minLa = 1e9, maxLa = -1e9;
  for (const [lo, la] of line) {
    if (lo < minLo) minLo = lo; if (lo > maxLo) maxLo = lo;
    if (la < minLa) minLa = la; if (la > maxLa) maxLa = la;
  }
  return (maxLo - minLo) + (maxLa - minLa) < maxSpanDeg;
}

// Numeric seed channel for trig/noise arithmetic — numeric seeds pass through exactly;
// semantic strings hash through the same deterministic srnd key space as the rest of the runtime.
const mapSeedNum = seed => Number.isFinite(seed) ? seed : srnd(seed || 0) * 1000;

/**
 * Organic-blob vertices: N points on a modulated ellipse (two sine harmonics),
 * in the blob's local unrotated space — translate/rotate at draw time.
 * @param {number} rx - x radius in px
 * @param {number} ry - y radius in px
 * @param {number|string} seed - srnd-style shape seed, shifts the harmonics
 * @param {number} [n=22] - vertex count
 * @returns {Array<[number, number]>} local-space polygon points
 */
function mapBlobPts(rx, ry, seed, n = 22) {
  const seedN = mapSeedNum(seed);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const mod = 1 + .09 * Math.sin(3 * a + seedN * 2.3) + .05 * Math.sin(5 * a + seedN * 4.1);
    pts.push([Math.cos(a) * rx * mod, Math.sin(a) * ry * mod]);
  }
  return pts;
}

/**
 * Point on a quadratic bezier at parameter t (de Casteljau).
 * @param {number} x1 - start x px @param {number} y1 - start y px
 * @param {number} cx - control x px @param {number} cy - control y px
 * @param {number} x2 - end x px @param {number} y2 - end y px
 * @param {number} t - parameter 0..1
 * @returns {[number, number]} point in px
 */
function qbPoint(x1, y1, cx, cy, x2, y2, t) {
  const xa = lerp(x1, cx, t), ya = lerp(y1, cy, t);
  const xb = lerp(cx, x2, t), yb = lerp(cy, y2, t);
  return [lerp(xa, xb, t), lerp(ya, yb, t)];
}

/**
 * Flow-path stroke width at parameter t — tapers from 1.15·w at the tail to
 * 0.5·w at the head; the taper is what reads as movement rather than a hose.
 * @param {number} w - base stroke width in px
 * @param {number} t - path parameter 0..1
 * @returns {number} stroke width in px
 */
function flowTaper(w, t) { return lerp(w * 1.15, w * .5, t); }

/**
 * Detail-river stroke tier by Natural Earth scalerank (smaller rank = bigger river).
 * @param {number} rank - scalerank integer (1..10)
 * @returns {[number, number]} [lineWidth px, alpha 0..1]
 */
function mapRankStyle(rank) {
  return rank <= 2 ? [2.2, .18] : rank <= 4 ? [1.7, .15] : rank <= 6 ? [1.25, .115] : [1, .09];
}

// ── Map registry ────────────────────────────────────────────────────

const DEF_PAL = {
  sea0: '#4F6C64', sea1: '#314C46', shelf: '#9FC8B8',
  landHi: '#E7D9B4', landMid: '#D6C69C', landLo: '#B39C72',
  river: '#315F7D', riverHi: '#78A9C7', coast: '#E9DDBB',
  ink: '#18201F', border: '#F5EBD2', dispute: '#C7483A',
  bronze: '#8a6f3f', goldHi: '#F0BE61', label: '#18201F',
};

let CUR = null; // the active map definition (defineMap replaces it)

/**
 * Register the project's map: projection, geodata, gazetteer, styling data.
 * Builds all Path2D geometry once — never rebuild paths per frame.
 * @param {object} cfg - map configuration
 * @param {object} cfg.proj - {k px/deg, lon0, lat0 anchor deg, cx, cy anchor px, latRef? deg}
 * @param {object} cfg.data - coarse geodata {land: rings, coast: lines, rivers: {name: [lines]}}
 * @param {object} [cfg.detail] - MAPDATA_DETAIL {land?, borders:[{t:'i'|'d',p}], rivers:[{n,r,p}]}
 * @param {object} [cfg.cities] - gazetteer {key: {lon, lat, n?}} for cityMark
 * @param {object} [cfg.riverStyle] - coarse river hierarchy {name: [width px, alpha]}
 * @param {Array} [cfg.ridges] - hachure data [[lonlat-polyline, size px, alpha], …]
 * @param {Array} [cfg.patches] - relief-patch data [{lon,lat,rxDeg,ryDeg,seed,rot}]
 * @param {Array} [cfg.labels] - country labels [[text, lon, lat], …] for the default recipe
 * @param {object} [cfg.pal] - palette overrides (sea0, sea1, shelf, landHi, landMid, landLo, river, riverHi, coast, ink, border, dispute, bronze, goldHi, label)
 * @returns {object} the map handle {x, y, proj, pal, cities, riverStyle, ridges, patches, labels, landP, coastP, landAll, riverP, bordersP, detailRiverP}
 */
function defineMap(cfg) {
  const proj = Object.assign({ cx: 540, cy: 900 }, cfg.proj);
  const pal = Object.assign({}, DEF_PAL, cfg.pal);
  const x = lon => mapProject(proj, lon, proj.lat0)[0];
  const y = lat => mapProject(proj, proj.lon0, lat)[1];
  const projected = line => {
    const p = new Path2D();
    line.forEach(([lo, la], i) => { const q = mapProject(proj, lo, la); i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); });
    return p;
  };
  // finer detail land replaces the coarse set for both fills and coastline
  const landSrc = (cfg.detail && cfg.detail.land) ? cfg.detail.land : (cfg.data.land || []);
  const coastSrc = (cfg.detail && cfg.detail.land) ? cfg.detail.land : (cfg.data.coast || []);
  const landP = [], coastP = [], riverP = {}, bordersP = [], detailRiverP = [];
  const landAll = new Path2D();
  landSrc.forEach(ring => { const p = projected(ring); p.closePath(); landP.push(p); landAll.addPath(p); });
  coastSrc.forEach(line => { if (!mapIslet(line)) coastP.push(projected(line)); });
  Object.keys(cfg.data.rivers || {}).forEach(name => { riverP[name] = cfg.data.rivers[name].map(projected); });
  if (cfg.detail) {
    (cfg.detail.borders || []).forEach(b => bordersP.push({ type: b.t, path: projected(b.p) }));
    (cfg.detail.rivers || []).forEach(r => detailRiverP.push({ name: r.n, rank: r.r, paths: r.p.map(projected) }));
  }
  const riverStyle = cfg.riverStyle || Object.fromEntries(Object.keys(riverP).map(n => [n, [2, .35]]));
  const regions = {}, routes = {};
  (cfg.regions || []).forEach(r => {
    const p = projected(r.ring); p.closePath();
    const xs = r.ring.map(pt => x(pt[0])), ys = r.ring.map(pt => y(pt[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    regions[r.key] = { ...r, path: p, ringPx: r.ring.map(([lo, la]) => mapProject(proj, lo, la)), cx: x(r.lon), cy: y(r.lat), x0, x1, y0, y1, span: Math.max(x1 - x0, y1 - y0) };
  });
  Object.entries(cfg.routes || {}).forEach(([key, r]) => {
    routes[key] = { ...r, pathsPx: r.paths.map(line => line.map(([lo, la]) => mapProject(proj, lo, la))) };
  });
  CUR = {
    x, y, proj, pal, cities: cfg.cities || {}, riverStyle,
    ridges: cfg.ridges || [], patches: cfg.patches || [], labels: cfg.labels || [],
    landP, coastP, landAll, riverP, bordersP, detailRiverP, regions, routes,
  };
  MORPH_CACHE.clear(); // region geometry changed — built interpolators are stale
  return CUR;
}

const need = fn => { if (!CUR) throw new Error(`${fn}: call defineMap() first`); return CUR; };

/**
 * Project a longitude to canvas x via the registered map.
 * @param {number} lon - longitude in degrees
 * @returns {number} x in px
 */
function mapX(lon) { return need('mapX').x(lon); }

/**
 * Project a latitude to canvas y via the registered map.
 * @param {number} lat - latitude in degrees
 * @returns {number} y in px
 */
function mapY(lat) { return need('mapY').y(lat); }

/**
 * Geo-anchored camera: keeps lon/lat glued to a screen point while cam() zooms,
 * punches and drifts around it — scenes never compute camera math themselves.
 * @param {object} o - scene object {t, p, i, lp, line, em, fn}
 * @param {number} lon - longitude to pin, degrees
 * @param {number} lat - latitude to pin, degrees
 * @param {number} sx - target screen x px @param {number} sy - target screen y px
 * @param {number} z0 - start zoom @param {number} z1 - end zoom
 * @param {function} fn - scene content drawn inside the camera transform
 * @param {object} [extra] - {x0,x1,y0,y1: extra pan px, dx,dy: pan shorthand, punch, driftX, driftY}
 * @returns {void}
 */
function focusCam(o, lon, lat, sx, sy, z0, z1, fn, extra = {}) {
  const m = need('focusCam');
  const cx = m.x(lon), cy = m.y(lat);
  const dx = extra.dx || 0, dy = extra.dy || 0;
  cam(o, {
    z0, z1, cx, cy,
    x0: sx - cx + (extra.x0 ?? dx), x1: sx - cx + (extra.x1 ?? dx),
    y0: sy - cy + (extra.y0 ?? dy), y1: sy - cy + (extra.y1 ?? dy),
    punch: extra.punch ?? .012, driftX: extra.driftX ?? 2.4, driftY: extra.driftY ?? 1.7,
  }, fn);
}

// ── Layered base map ────────────────────────────────────────────────

let GRAIN_TEX = null;
function grainTex() {
  if (GRAIN_TEX || typeof document === 'undefined') return GRAIN_TEX;
  const c = document.createElement('canvas'); c.width = 270; c.height = 480;
  const ctx = c.getContext('2d'), img = ctx.createImageData(c.width, c.height);
  for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) {
    const i = (yy * c.width + xx) * 4;
    const n = noise2(xx * .075, yy * .075) + .45 * noise2(xx * .22 + 17, yy * .22 - 9);
    const fiber = srnd(`grain.${xx}.${yy}.fiber`) > .986 ? 34 : 0;
    const v = Math.max(0, Math.min(255, 150 + n * 34 + fiber));
    img.data[i] = v; img.data[i + 1] = v * .94; img.data[i + 2] = v * .78; img.data[i + 3] = 34 + Math.max(0, n) * 18;
  }
  ctx.putImageData(img, 0, 0); GRAIN_TEX = c; return c;
}

/**
 * Paper-grain overlay for map scenes — a cached noise texture composited at
 * low alpha. Cheap film texture; safe to call every frame.
 * @param {number} [alpha=.16] - overlay strength 0..1
 * @returns {void}
 */
function mapGrain(alpha = .16) {
  const tex = grainTex(); if (!tex) return;
  g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = 'overlay';
  g.drawImage(tex, -80, -80, W + 160, H + 160); g.restore();
}

/**
 * Hachure mountains along ridge polylines — the 19th-century archival style.
 * One small asymmetric peak per ~18 px of ridge, seeded jitter, two passes:
 * dark fill for the shadowed side, one-sided light stroke for the lit slope.
 * @param {Array} ridges - [[lonlat-polyline, size px, alpha], …] (defaults to defineMap ridges)
 * @returns {void}
 */
function mapHachures(ridges) {
  const m = need('mapHachures');
  (ridges || m.ridges).forEach(([pts, w, a], ri) => {
    const px = pts.map(([lo, la]) => [m.x(lo), m.y(la)]);
    const samples = [];
    for (let s = 0; s < px.length - 1; s++) {
      const [x1, y1] = px[s], [x2, y2] = px[s + 1];
      const n = Math.max(1, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 18));
      for (let i = 0; i < n; i++) samples.push([x1 + (x2 - x1) * (i / n), y1 + (y2 - y1) * (i / n)]);
    }
    samples.forEach(([sx, sy], i) => {
      const j1 = srnd(`hachure.${ri}.${i}.j1`), j2 = srnd(`hachure.${ri}.${i}.j2`), j3 = srnd(`hachure.${ri}.${i}.j3`);
      const sc = w / 70, hw = (13 + j1 * 9) * sc, hh = (9 + j2 * 5) * sc;
      g.save();
      g.translate(sx + (j3 - .5) * 16, sy + (j1 - .5) * 12);
      g.rotate((j2 - .5) * .35);
      g.fillStyle = `rgba(8,18,12,${a * 2.8})`;
      g.beginPath();
      g.moveTo(-hw, 0);
      g.quadraticCurveTo(-hw * .42, -hh * .92, -hw * .08, -hh);
      g.quadraticCurveTo(hw * .3, -hh * .8, hw, 0);
      g.closePath(); g.fill();
      g.strokeStyle = `rgba(165,190,135,${a * 1.5})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-hw, -1);
      g.quadraticCurveTo(-hw * .42, -hh * .92, -hw * .08, -hh);
      g.stroke();
      g.restore();
    });
  });
}

/**
 * Relief patches — seeded broken contour strokes inside an ellipse, the
 * alternative mountain style (tai-speaking-peoples). Deterministic via srnd.
 * @param {Array} patches - [{lon,lat,rxDeg,ryDeg,seed,rot}] (defaults to defineMap patches)
 * @returns {void}
 */
function mapRelief(patches) {
  const m = need('mapRelief');
  (patches || m.patches).forEach(({ lon, lat, rxDeg, ryDeg, seed, rot = 0 }) => {
    const cx = m.x(lon), cy = m.y(lat), rx = rxDeg * m.proj.k * Math.cos(m.proj.lat0 * Math.PI / 180), ry = ryDeg * m.proj.k;
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.strokeStyle = 'rgba(38,45,39,.16)'; g.lineWidth = 1.15; g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      if (srnd(`relief.${seed}.${i}.skip`) < .18) continue;
      const r = .22 + srnd(`relief.${seed}.${i}.r`) * .72, a = srnd(`relief.${seed}.${i}.ang`) * Math.PI * 2;
      const x0 = Math.cos(a) * rx * r, y0 = Math.sin(a) * ry * r;
      const len = 18 + srnd(`relief.${seed}.${i}.len`) * 34, bend = (srnd(`relief.${seed}.${i}.bend`) - .5) * 18;
      g.beginPath(); g.moveTo(x0 - len * .5, y0);
      g.quadraticCurveTo(x0, y0 + bend, x0 + len * .5, y0 + bend * .35); g.stroke();
    }
    g.restore();
  });
}

/**
 * The canonical layered base map: ocean gradient → optional sea strokes →
 * coastal shelf glow → land shadow → clipped land gradient → land texture →
 * relief (hachures or patches) → detail rivers → borders → country labels →
 * coarse named rivers → schematic rivers → crisp coastline → graticule →
 * paper grain → dim. Every layer toggles via opts; palette comes from
 * defineMap's pal (override per-call with opts.pal).
 * @param {object} o - scene object (ambient motion reads g.__t)
 * @param {object} [opts] - layer switches and tuning
 * @param {object} [opts.pal] - per-call palette overrides
 * @param {number} [opts.warm=0] - warm-tint mix into the sea top stop 0..1
 * @param {number} [opts.waves=0] - decorative sea swirl strokes count (0 = off)
 * @param {number} [opts.shelf=1] - coastal shelf glow strength 0..1
 * @param {number} [opts.landAlpha=.94] - land gradient fill alpha 0..1
 * @param {number} [opts.texture=0] - seeded land texture strokes count (0 = off)
 * @param {string|Array} [opts.relief] - 'hachure' | 'patch' | array of ridge/patch data | falsy off
 * @param {boolean} [opts.detailRivers=true] - draw MAPDATA_DETAIL river network by scalerank
 * @param {boolean} [opts.borders=true] - draw detail borders (disputed = dashed)
 * @param {boolean|Array} [opts.labels=true] - country labels; array overrides the defineMap list
 * @param {boolean} [opts.rivers=true] - coarse named rivers with understroke hierarchy
 * @param {Array} [opts.schematicRivers] - extra dashed river guesses [{pts,w,a}]
 * @param {number} [opts.coastHalo=.12] - wide soft coast halo alpha (0 = off)
 * @param {number} [opts.graticule=0] - lat/lon grid alpha (0 = off — reads as fake borders when too strong)
 * @param {number} [opts.grain=0] - paper grain overlay alpha (0 = off)
 * @param {number} [opts.dim=0] - final dark overlay alpha 0..1
 * @returns {void}
 */
function mapBase(o, opts = {}) {
  const m = need('mapBase');
  const pal = Object.assign({}, m.pal, opts.pal);
  const cos = Math.cos(m.proj.lat0 * Math.PI / 180);
  // 1. ocean — full bleed beyond camera
  const gr = g.createLinearGradient(0, -400, 0, 1900);
  gr.addColorStop(0, opts.warm ? mixHex(pal.sea0, '#72513A', opts.warm) : pal.sea0);
  gr.addColorStop(.55, pal.sea0); gr.addColorStop(1, pal.sea1);
  g.fillStyle = gr; g.fillRect(-1000, -800, W + 2000, H + 1600);
  // 2. decorative sea strokes (deterministic swirls)
  if (opts.waves) {
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < opts.waves; i++) {
      const yy = -560 + i * (2400 / opts.waves) + (srnd(`waves.${i}.rowy`) - .5) * 18;
      const xx = -850 + srnd(`waves.${i}.x`) * 520, len = 520 + srnd(`waves.${i}.len`) * 760;
      g.strokeStyle = i % 4 ? hexA(pal.riverHi, .07 + srnd(`waves.${i}.alpha`) * .035) : hexA(pal.goldHi, .045);
      g.lineWidth = .9 + srnd(`waves.${i}.w`) * 1.1;
      g.beginPath(); g.moveTo(xx, yy);
      g.quadraticCurveTo(xx + len * .42, yy - 20 + srnd(`waves.${i}.rise`) * 40, xx + len, yy + (srnd(`waves.${i}.endy`) - .5) * 32);
      g.stroke();
    }
    g.restore();
  }
  // 3. coastal shelf glow — the "shallow water" halo
  const shelf = opts.shelf === undefined ? 1 : opts.shelf;
  if (shelf > 0) m.coastP.forEach(p => {
    g.lineCap = 'round';
    [28, 16, 8].forEach((w, i) => {
      g.globalAlpha = [.025, .04, .06][i] * shelf;
      g.strokeStyle = pal.shelf; g.lineWidth = w; g.stroke(p);
    });
    g.globalAlpha = 1;
  });
  // 4. land shadow lifts the landmass off the ocean
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 22;
  g.fillStyle = pal.landLo; m.landP.forEach(p => g.fill(p)); g.restore();
  // 5. clipped land gradient + inside-clip layers
  g.save(); g.clip(m.landAll);
  const lg = g.createLinearGradient(0, m.y(m.proj.lat0 + 8), 0, m.y(m.proj.lat0 - 8));
  lg.addColorStop(0, pal.landHi); lg.addColorStop(.55, pal.landMid); lg.addColorStop(1, pal.landLo);
  g.globalAlpha = opts.landAlpha ?? .94; g.fillStyle = lg;
  g.fillRect(-1000, -800, W + 2000, H + 1600); g.globalAlpha = 1;
  // 6. seeded land texture strokes
  if (opts.texture) {
    g.strokeStyle = 'rgba(30,39,34,.19)'; g.lineWidth = 1.15;
    for (let i = 0; i < opts.texture; i++) {
      const sx = -150 + srnd(`landtex.${i}.x`) * 1450, sy = 260 + srnd(`landtex.${i}.y`) * 1050, len = 28 + srnd(`landtex.${i}.len`) * 70;
      g.beginPath(); g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + len * .45, sy - 8 + srnd(`landtex.${i}.rise`) * 16, sx + len, sy + (srnd(`landtex.${i}.endy`) - .5) * 22); g.stroke();
    }
  }
  // 7. relief — archival hachures or seeded contour patches
  if (opts.relief === 'hachure' || Array.isArray(opts.relief) && opts.relief[0] && Array.isArray(opts.relief[0][0])) mapHachures(Array.isArray(opts.relief) ? opts.relief : undefined);
  else if (opts.relief === 'patch' || (Array.isArray(opts.relief) && opts.relief[0] && opts.relief[0].lon !== undefined)) mapRelief(Array.isArray(opts.relief) ? opts.relief : undefined);
  // 8. detail river network by scalerank
  if (opts.detailRivers !== false) m.detailRiverP.forEach(r => {
    const [w, a] = mapRankStyle(r.rank);
    r.paths.forEach(p => { g.strokeStyle = hexA(pal.riverHi, a); g.lineWidth = w; g.lineCap = 'round'; g.stroke(p); });
  });
  // 9. borders — disputed dashed
  if (opts.borders !== false) m.bordersP.forEach(b => {
    g.save();
    if (b.type === 'd') g.setLineDash([6, 7]);
    g.strokeStyle = b.type === 'd' ? hexA(pal.dispute, .24) : hexA(pal.border, .22);
    g.lineWidth = b.type === 'd' ? 1.7 : 1.25;
    g.stroke(b.path); g.restore();
  });
  // 10. country labels
  const labels = opts.labels === undefined ? m.labels : opts.labels;
  if (labels && labels.length) {
    g.save(); g.globalAlpha = .34;
    labels.forEach(([txt, lo, la]) => TXT(txt, m.x(lo), m.y(la), 24, pal.label, 'center', 750));
    g.restore();
  }
  g.restore();
  // 11. coarse named rivers — hierarchy widths + dark understroke
  if (opts.rivers !== false) Object.keys(m.riverStyle).forEach(name => {
    const [w, a] = m.riverStyle[name];
    (m.riverP[name] || []).forEach(p => {
      g.lineCap = 'round'; g.strokeStyle = 'rgba(4,10,12,.55)'; g.lineWidth = w + 2.2; g.stroke(p);
      g.strokeStyle = pal.river; g.globalAlpha = a; g.lineWidth = w; g.stroke(p); g.globalAlpha = 1;
    });
  });
  // 12. schematic rivers — author-drawn guesses, dashed
  (opts.schematicRivers || []).forEach((r, ri) => {
    const pts = r.pts.map(([lo, la]) => [m.x(lo), m.y(la)]);
    g.save(); g.strokeStyle = pal.riverHi; g.globalAlpha = r.a; g.lineWidth = r.w;
    g.setLineDash([7, 8]); g.lineDashOffset = ri * 3;
    g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke();
    g.restore();
  });
  // 13. coastline — optional wide halo + crisp pass
  const halo = opts.coastHalo === undefined ? .12 : opts.coastHalo;
  m.coastP.forEach(p => {
    if (halo > 0) { g.strokeStyle = hexA(pal.riverHi, halo); g.lineWidth = 7; g.stroke(p); }
    g.strokeStyle = hexA(pal.coast, .42); g.lineWidth = 1.15; g.stroke(p);
  });
  // 14. graticule — off by default (strong grids read as fake borders)
  if (opts.graticule) {
    g.save(); g.strokeStyle = `rgba(170,200,190,${opts.graticule})`; g.lineWidth = 1;
    const lo0 = m.proj.lon0 - (m.proj.cx + 800) / (m.proj.k * cos), lo1 = m.proj.lon0 + (W + 800 - m.proj.cx) / (m.proj.k * cos);
    const la0 = m.proj.lat0 - (H + 800 - m.proj.cy) / m.proj.k, la1 = m.proj.lat0 + (m.proj.cy + 800) / m.proj.k;
    for (let lo = Math.ceil(lo0 / 2) * 2; lo <= lo1; lo += 2) {
      g.beginPath(); g.moveTo(m.x(lo), -500); g.lineTo(m.x(lo), 1800); g.stroke();
    }
    for (let la = Math.ceil(la0 / 2) * 2; la <= la1; la += 2) {
      g.beginPath(); g.moveTo(-600, m.y(la)); g.lineTo(1600, m.y(la)); g.stroke();
    }
    g.restore();
  }
  if (opts.grain) mapGrain(opts.grain);
  if (opts.dim) { g.fillStyle = `rgba(3,5,5,${opts.dim})`; g.fillRect(-1000, -800, W + 2000, H + 1600); }
}

// ── Map actors: blobs, flows, cities ────────────────────────────────

/**
 * Organic influence blob — territory without hard borders. Modulated-radius
 * polygon smoothed through midpoints, radial-gradient fill fading to zero at
 * the edge, and a thin dashed edge that crawls slowly with time (reads as
 * "approximate, contested, alive"). Draw in map space inside focusCam.
 * @param {number} cx - center x px (usually mapX(lon))
 * @param {number} cy - center y px (usually mapY(lat))
 * @param {number} rx - x radius px @param {number} ry - y radius px
 * @param {number} rot - rotation radians
 * @param {string} col - '#rrggbb' fill/edge color
 * @param {number} p - reveal progress 0..1 (drive with rv(o, n))
 * @param {number} [seed=1] - shape seed
 * @returns {void}
 */
function organicBlob(cx, cy, rx, ry, rot, col, p, seed = 1) {
  if (p <= 0) return;
  const pts = mapBlobPts(rx, ry, seed), N = pts.length;
  const trace = () => {
    g.beginPath();
    pts.forEach(([x0, y0], i) => {
      const [nx, ny] = pts[(i + 1) % N];
      if (!i) g.moveTo((x0 + nx) / 2, (y0 + ny) / 2);
      else g.quadraticCurveTo(x0, y0, (x0 + nx) / 2, (y0 + ny) / 2);
    });
    g.closePath();
  };
  g.save();
  g.translate(cx, cy); g.rotate(rot);
  const sc = Math.min(1, .6 + .4 * ease(clamp01(p)));
  g.scale(sc, sc);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  gr.addColorStop(0, hexA(col, .14)); gr.addColorStop(.7, hexA(col, .06)); gr.addColorStop(1, hexA(col, 0));
  g.globalAlpha = clamp01(p); trace(); g.fillStyle = gr; g.fill();
  trace(); g.strokeStyle = col; g.globalAlpha = clamp01(p) * .5; g.lineWidth = 2.2;
  g.setLineDash([7, 9]); g.lineDashOffset = -(g.__t || 0) * 6; g.stroke(); g.setLineDash([]);
  g.restore();
}

/**
 * Tapered luminous flow path along a quadratic bezier — the migration/route
 * signature. Three passes (glow, tapered core, pale highlight) drawn segment by
 * segment (canvas can't taper one stroke), traveling additive particles, and a
 * brush-stroke barb arrowhead once p > .9.
 * @param {number} x1 - start x px @param {number} y1 - start y px
 * @param {number} cx - control x px @param {number} cy - control y px
 * @param {number} x2 - end x px @param {number} y2 - end y px
 * @param {string} col - '#rrggbb' path color
 * @param {number} w - base stroke width px
 * @param {number} p - reveal progress 0..1 (drive with rv(o, n))
 * @param {object} [o] - scene object; pass it to animate traveling particles via o.t
 * @param {number|string} [seed=0] - particle phase seed
 * @returns {void}
 */
function flowPath(x1, y1, cx, cy, x2, y2, col, w, p, o, seed = 0) {
  if (p <= 0) return;
  const seedN = mapSeedNum(seed);
  const N = 34, upto = Math.max(2, Math.floor(N * p));
  const seg = (wMul, style, alpha) => {
    g.globalAlpha = alpha * Math.min(1, p * 1.5);
    if (style) g.strokeStyle = style;
    for (let i = 1; i <= upto; i++) {
      const t0 = (i - 1) / N, t1 = i / N;
      const [ax, ay] = qbPoint(x1, y1, cx, cy, x2, y2, t0);
      const [bx, by] = qbPoint(x1, y1, cx, cy, x2, y2, t1);
      g.lineWidth = wMul(t0);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
  };
  g.save(); g.lineCap = 'round';
  g.shadowColor = col; g.shadowBlur = 18; g.strokeStyle = col;
  seg(t => flowTaper(w, t) + 5, col, .5);          // glow pass
  g.shadowBlur = 0;
  seg(t => flowTaper(w, t), col, .95);             // tapered core
  seg(t => lerp(w * .45, w * .18, t), '#FFF4DC', .35); // inner highlight
  if (o) {
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const tt = ((o.t * .25 + k * .25 + seedN * .13) % 1);
      if (tt > p) continue;
      const [px, py] = qbPoint(x1, y1, cx, cy, x2, y2, tt);
      CIRC(px, py, lerp(w * .9, w * .4, tt), hexA(col, .6 * (1 - tt) * Math.min(1, p * 1.5)), 0);
    }
    g.globalCompositeOperation = 'source-over';
  }
  if (p > .9) {
    const [tx, ty] = qbPoint(x1, y1, cx, cy, x2, y2, 1);
    const [px2, py2] = qbPoint(x1, y1, cx, cy, x2, y2, .93);
    const a = Math.atan2(ty - py2, tx - px2), ah = 13 + w * 1.5;
    g.globalAlpha = Math.min(1, (p - .9) * 10); g.fillStyle = col;
    g.beginPath(); g.moveTo(tx, ty);
    g.quadraticCurveTo(tx - ah * .7 * Math.cos(a - .3), ty - ah * .7 * Math.sin(a - .3), tx - ah * Math.cos(a - .5), ty - ah * Math.sin(a - .5));
    g.lineTo(tx - ah * .42 * Math.cos(a), ty - ah * .42 * Math.sin(a));
    g.lineTo(tx - ah * Math.cos(a + .5), ty - ah * Math.sin(a + .5));
    g.quadraticCurveTo(tx - ah * .7 * Math.cos(a + .3), ty - ah * .7 * Math.sin(a + .3), tx, ty);
    g.closePath(); g.fill();
  }
  g.restore();
}

/**
 * City marker — soft halo + entrance pulse ring + bronze ring + bright core.
 * Accepts a gazetteer key, a [lon, lat] pair, or {lon, lat}.
 * @param {string|Array|object} where - city key in defineMap cities, [lon,lat], or {lon,lat}
 * @param {number} p - reveal progress 0..1 (drive with rv(o, n))
 * @param {object} [opts] - {capital: bigger radii, gold: core color override, ring: ring color override}
 * @returns {void}
 */
function cityMark(where, p, opts = {}) {
  if (p <= 0) return;
  const m = need('cityMark');
  const c = typeof where === 'string' ? m.cities[where] : (Array.isArray(where) ? { lon: where[0], lat: where[1] } : where);
  if (!c) throw new Error(`cityMark: unknown city "${where}"`);
  const pal = m.pal;
  const x = m.x(c.lon), y = m.y(c.lat);
  const r = (opts.capital ? 8 : 5.5) * Math.min(1, p * 1.4);
  g.save(); g.globalAlpha = clamp01(p);
  const hr = opts.capital ? 46 : 30;
  const gr = g.createRadialGradient(x, y, 0, x, y, hr);
  gr.addColorStop(0, hexA(opts.gold || pal.goldHi, .3)); gr.addColorStop(1, hexA(opts.gold || pal.goldHi, 0));
  g.fillStyle = gr; g.fillRect(x - hr, y - hr, hr * 2, hr * 2);
  if (p < 1) {
    g.strokeStyle = `rgba(255,225,160,${.5 * (1 - p)})`; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, 10 + p * 26, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = opts.ring || pal.bronze; g.lineWidth = 2.4;
  g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2); g.stroke();
  CIRC(x, y, r, opts.gold || pal.goldHi, 0);
  g.restore();
}

// ── Real-geometry routes and regions (atlas narrative toolkit) ─────

/**
 * Arc-length partial of a polyline: returns the first `p` fraction of the
 * path measured along its true length, so progressive reveals move at constant
 * speed regardless of point spacing. Pure — safe for parallel chunk rendering.
 * @param {Array} pts - [[x, y], …] in px
 * @param {number} p - fraction of total length 0..1
 * @returns {Array} the partial polyline [[x, y], …] in px
 */
function partialPts(pts, p) {
  if (p >= 1) return pts;
  if (p <= 0) return [pts[0]];
  const lens = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
  let want = total * clamp01(p), out = [pts[0]];
  for (let i = 0; i < lens.length; i++) {
    const a = pts[i], b = pts[i + 1];
    if (want >= lens[i]) { out.push(b); want -= lens[i]; continue; }
    const q = lens[i] ? want / lens[i] : 0;
    out.push([lerp(a[0], b[0], q), lerp(a[1], b[1], q)]);
    break;
  }
  return out;
}

/**
 * Region handle for a defineMap region: projected Path2D, center, bbox, span —
 * the geometry stories need for highlight fills, camera poses, and route clips.
 * @param {string} key - region key from defineMap cfg.regions
 * @returns {object} {key, path, cx, cy, x0, x1, y0, y1, span} in px
 */
function mapRegion(key) {
  const m = need('mapRegion');
  const r = m.regions[key];
  if (!r) throw new Error(`mapRegion: unknown region "${key}"`);
  return r;
}

/**
 * Nearest point on a registered route to a lon/lat — in map (world) px, for
 * placing labels next to the feature a district or city sits on.
 * @param {string} key - route key from defineMap cfg.routes
 * @param {number} lon - longitude in degrees
 * @param {number} lat - latitude in degrees
 * @returns {Array} [x, y] nearest route point in px
 */
function mapRoutePoint(key, lon, lat) {
  const m = need('mapRoutePoint');
  const r = m.routes[key];
  if (!r) throw new Error(`mapRoutePoint: unknown route "${key}"`);
  const tx = m.x(lon), ty = m.y(lat);
  let best = r.pathsPx[0][0], bd = Infinity;
  r.pathsPx.forEach(path => {
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i];
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      const q = len2 ? clamp01(((tx - ax) * dx + (ty - ay) * dy) / len2) : 0;
      const px = ax + dx * q, py = ay + dy * q;
      const d = Math.hypot(px - tx, py - ty);
      if (d < bd) { bd = d; best = [px, py]; }
    }
  });
  return best;
}

/**
 * Progressive reveal of a real-geometry route registered in defineMap — rivers,
 * highways, rail drawn from true polylines, not decorative beziers. Each path
 * reveals along its own arc length (constant speed), with a dark underlay plus
 * glow pass under the colored core, matching the layered base-map style.
 * @param {string} key - route key from defineMap cfg.routes
 * @param {number} p - reveal progress 0..1 (drive with rv(o, n))
 * @param {object} [opts] - {alpha: overall 0..1, clip: region key to confine the stroke to, color/width/dash overrides}
 * @returns {void}
 */
function mapRoute(key, p, opts = {}) {
  if (p <= 0) return;
  const m = need('mapRoute');
  const r = m.routes[key];
  if (!r) throw new Error(`mapRoute: unknown route "${key}"`);
  const alpha = (opts.alpha ?? 1) * (r.alpha ?? .8);
  if (alpha <= 0) return;
  const width = opts.width ?? r.width ?? 3;
  const color = opts.color || r.color || '#4f8fe8';
  const glow = r.glow || hexA(color, .16);
  const dash = opts.dash || r.dash || [];
  const line = (pts, col, w, a) => {
    const pp = partialPts(pts, p);
    if (pp.length < 2) return;
    g.globalAlpha = a; g.setLineDash(dash);
    g.beginPath(); pp.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.strokeStyle = 'rgba(3,14,18,.55)'; g.lineWidth = w + 2.6; g.stroke();
    g.strokeStyle = col; g.lineWidth = w; g.stroke();
  };
  g.save();
  if (opts.clip) g.clip(mapRegion(opts.clip).path);
  g.lineJoin = 'round'; g.lineCap = 'round';
  r.pathsPx.forEach(pts => {
    line(pts, glow, width + 2.6, alpha * .8);
    line(pts, color, width, alpha);
  });
  g.setLineDash([]);
  g.restore();
}

/**
 * Small pill label for map features — rounded paper tag with a colored dot,
 * drawn in whatever transform is active (inside cam() = world px, outside = screen).
 * @param {string} txt - label text
 * @param {number} x - center x px @param {number} y - center y px
 * @param {string} color - dot and border color '#rrggbb'
 * @param {number} [alpha=1] - overall opacity 0..1
 * @returns {void}
 */
function mapTag(txt, x, y, color, alpha = 1) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.font = `800 24px ${FONT}`;
  const w = Math.min(360, g.measureText(txt).width + 64), h = 42;
  RRECT(x - w / 2, y - h / 2, w, h, 21, 'rgba(255,248,220,.96)', 0);
  g.strokeStyle = color; g.lineWidth = 3;
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 21); g.stroke();
  CIRC(x - w / 2 + 22, y, 7, color, 0);
  TXT(txt, x + 10, y + 8, 24, '#071821', 'center', 800);
  g.restore();
}

/**
 * Geo-rectified raster layer — satellite imagery (Sentinel-2 etc.) pinned to the
 * projection by its lon/lat corner bbox, drawn inside whatever camera transform
 * is active. The story owns asset loading; this only rectifies and paints.
 * Layer under vector art (call before mapBase detail layers or standalone).
 * @param {Image|HTMLCanvasElement} img - loaded image asset
 * @param {Array} bbox - [lonWest, latSouth, lonEast, latNorth] degrees the image covers
 * @param {object} [opts] - {alpha 0..1, filter: canvas filter string e.g. 'brightness(1.1) saturate(1.05)'}
 * @returns {void}
 */
function mapImage(img, bbox, opts = {}) {
  if (!img) return;
  const m = need('mapImage');
  const x0 = m.x(bbox[0]), x1 = m.x(bbox[2]);
  const y0 = m.y(bbox[3]), y1 = m.y(bbox[1]);
  g.save();
  if (opts.alpha != null) g.globalAlpha = clamp01(opts.alpha);
  if (opts.filter) g.filter = opts.filter;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(img, x0, y0, x1 - x0, y1 - y0);
  g.restore();
}

/**
 * Sequential region reveal — lights regions one after another along `keys` as
 * p runs 0..1 (the atlas "counting districts" beat). Each region crossfades
 * from the dim base fill to the lit fill; the region currently lighting gets
 * the hot color. Pure function of p — draw inside the camera transform.
 * @param {Array} keys - region keys in reveal order
 * @param {number} p - overall progress 0..1
 * @param {object} [opts] - {base: dim fill, lit: done fill, hot: active fill, stroke, width px, alpha}
 * @returns {void}
 */
function mapRegionReveal(keys, p, opts = {}) {
  const base = opts.base || 'rgba(55,198,239,.3)', lit = opts.lit || 'rgba(183,224,46,.5)';
  const hot = opts.hot || 'rgba(255,225,74,.68)', stroke = opts.stroke || 'rgba(255,255,255,.82)';
  const w = opts.width ?? 2, alpha = opts.alpha ?? 1;
  if (alpha <= 0) return;
  const seq = clamp01(p) * keys.length;
  g.save(); g.globalAlpha = alpha; g.lineJoin = 'round'; g.lineCap = 'round';
  keys.forEach((key, i) => {
    const r = mapRegion(key);
    const fill = i < Math.floor(seq) ? lit : (i === Math.floor(seq) && seq < keys.length ? hot : base);
    g.fillStyle = fill; g.fill(r.path);
    g.strokeStyle = stroke; g.lineWidth = w; g.stroke(r.path);
  });
  g.restore();
}

// Memoized morph interpolators — correspondence is O(n²) to compute, so it is built
// once per region pair and reused across frames. Pure memoization: same pair, same
// geometry, so this never violates the determinism law. Cleared by defineMap — a new
// map definition invalidates the geometry the interpolators were built from.
const MORPH_CACHE = new Map();

/**
 * Territory-over-time morph — one named region transforming into another (empire
 * expansion, shifting control zones, historical boundary change). Driven by a single
 * progress value: p = 0 draws region A exactly, p = 1 draws region B exactly. Unlike
 * the reveal vocabulary this is a transformation beat — it always draws; control
 * visibility with opts.alpha (or your own fade math) rather than p.
 *
 * The morph interpolator is built once per region pair and memoized — never rebuild
 * it per frame. Best-guess morphing: very dissimilar shapes can self-intersect
 * mid-transition, so eyeball the beat like any other visual. Regions must be simple
 * polygons without holes.
 *
 * @param {string} keyA - starting region key from defineMap cfg.regions (shape at p = 0)
 * @param {string} keyB - ending region key from defineMap cfg.regions (shape at p = 1)
 * @param {number} p - morph progress 0..1 (drive with rv(o, n) or your own curve; clamped)
 * @param {object} [opts] - {fill: fill color, stroke: edge color, width: edge width px, alpha: overall 0..1, maxSegmentLength: resample density px}
 * @returns {void}
 */
function morphRegion(keyA, keyB, p, opts = {}) {
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0) return;
  const m = need('morphRegion');
  const ra = m.regions[keyA], rb = m.regions[keyB];
  if (!ra) throw new Error(`morphRegion: unknown region "${keyA}"`);
  if (!rb) throw new Error(`morphRegion: unknown region "${keyB}"`);
  const ck = JSON.stringify([keyA, keyB, opts.maxSegmentLength || 0]);
  let morph = MORPH_CACHE.get(ck);
  if (!morph) {
    const density = opts.maxSegmentLength ? { maxSegmentLength: opts.maxSegmentLength } : {};
    morph = morphPts(ra.ringPx, rb.ringPx, density);
    MORPH_CACHE.set(ck, morph);
  }
  const pts = morph(clamp01(p));
  g.save();
  g.globalAlpha = alpha; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.fillStyle = opts.fill || 'rgba(55,198,239,.3)'; g.fill();
  if (opts.width !== 0) {
    g.strokeStyle = opts.stroke || 'rgba(255,255,255,.82)'; g.lineWidth = opts.width ?? 2; g.stroke();
  }
  g.restore();
}

Object.assign(globalThis, {
  defineMap, mapX, mapY, focusCam, mapBase, mapGrain, mapHachures, mapRelief,
  organicBlob, flowPath, cityMark,
  mapProject, mapIslet, mapBlobPts, mapRankStyle, qbPoint, flowTaper,
  partialPts, mapRegion, mapRoutePoint, mapRoute, mapTag, mapImage, mapRegionReveal, morphRegion,
});
})();
