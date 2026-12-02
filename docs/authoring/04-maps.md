# Guide: building animated data-driven maps

How to build parchment-style regional maps — real geography, migration flow
paths, city markers, archival hachure mountains — with `features/map.js`, the
map module ported upstream from the `thai-origins` and `tai-speaking-peoples`
productions. **The renderer is runtime; the geography is story-level data.**

```
Map layers, back to front (mapBase):
ocean gradient → sea strokes* → coastal shelf glow → land shadow → land gradient
(clipped) → land texture* → relief* → detail rivers → borders → country labels
→ coarse named rivers → schematic rivers* → coastline → graticule* → grain* → dim
(* = opt-in via mapBase opts)
then per-scene: influence blobs → flow paths → city markers → label plates
```

## 1. Map data — where geography comes from

Map data files are story-level assets: a single `const MAPDATA = {...}` (~590 KB
for SE Asia) of simplified [Natural Earth](https://www.naturalearthdata.com/)
geometry in lon/lat pairs, loaded in `index.html`/`preview.html` before
`story/style.js`:

| Key | Contents |
|---|---|
| `MAPDATA.land` | array of closed rings (polygons) — mainland + large islands, used for fills |
| `MAPDATA.coast` | array of open polylines — coastlines, used for strokes and shelf glow |
| `MAPDATA.rivers` | object: river name → array of polylines |

To make your own regional dataset: export the region from Natural Earth (or
geojson sources), simplify aggressively (map data at video resolution needs very
few points), then dump as the structure above.

### A second layer — `mapdata-detailed.js`

`tai-speaking-peoples` needed country borders and a named river network on top
of the coarse base, so it generates a second dataset
(`const MAPDATA_DETAIL = {...}`, ~1 MB) loaded **after** `mapdata.js` and before
`story/style.js`:

| Key | Contents |
|---|---|
| `MAPDATA_DETAIL.land` | closed land rings re-clipped to the story bbox — replaces the coarse `MAPDATA.land`/`MAPDATA.coast` when present |
| `MAPDATA_DETAIL.borders` | `[{t, p}]` — admin-0 boundary polylines; `t` is `'i'` (international) or `'d'` (disputed, drawn dashed) |
| `MAPDATA_DETAIL.rivers` | `[{n, r, p}]` — `n` river name, `r` Natural Earth scalerank, `p` array of polylines — drawn by `mapRankStyle(rank)` tiers |
| `MAPDATA_DETAIL.bbox` | `[lonMin, latMin, lonMax, latMax]` the dataset was clipped to |
| `MAPDATA_DETAIL.source` / `.landSource` | provenance strings (Natural Earth release + files) |

Generator tools live in
[examples/active/tai-speaking-peoples/tools/](../../examples/active/tai-speaking-peoples/tools/)
— `build_mapdetail.py` for borders+rivers, `build_worldland.py` to merge in the
detailed land rings. Downloads land in `data-src/` (not committed — public
domain, refetch anytime).

### The tiny-island trap (important)

Real coastline data contains **tiny closed rings** — small delta islands. When
stroked with wide glowing passes they collapse into scratchy fans of lines
(this produced a visible "hair scribble" artifact at the Mekong delta in
production). `defineMap()` filters them automatically via `mapIslet()` — a
closed ring shorter than 60 points whose lon+lat span is under ~1.1° is
dropped. If you build your own datasets or draw raw `MAPDATA.coast` yourself,
apply the same filter.

## 2. defineMap — register once, think in lon/lat

Call `defineMap()` once at story setup (top of `story/style.js`, after the
mapdata scripts load). It builds every `Path2D` **once** — never rebuild paths
per frame; Path2D creation is the expensive part, stroking/filling is cheap.

```js
const MAP = defineMap({
  proj: { k: 60, lon0: 101, lat0: 13, cx: 540, cy: 900 },  // px/deg + anchor
  data: MAPDATA,                                           // {land, coast, rivers}
  detail: MAPDATA_DETAIL,                                  // optional second layer
  cities: { sukhothai: { lon: 99.7, lat: 17.02, n: 'สุโขทัย' } },
  riverStyle: { Mekong: [4.2, .5], 'Chao Phraya': [3.4, .5] }, // width, alpha
  ridges: [[[[97.4,21],[98.2,20],[99.2,19.2],[100,18.4]], 90, .14]],
  labels: [['จีน', 103.3, 25], ['พม่า', 96.2, 21.4]],       // default country labels
  pal: { sea0: '#4F6C64', landHi: '#E7D9B4' },              // palette overrides
});
```

- `proj.k` — pixels per degree (zoom base). `proj.lon0/lat0` sit at
  `proj.cx/cy`. Longitude compresses by `cos(latRef)` — `latRef` defaults to
  `lat0`; set it to your region's center latitude or the map stretches east-west.
- The returned handle carries `{x, y, proj, pal, landP, coastP, landAll,
  riverP, bordersP, detailRiverP, cities, riverStyle, ridges, labels}` for
  custom drawing. The globals `mapX(lon)`/`mapY(lat)` project through the
  registered map.
- Everything geographic is written in lon/lat and converted through
  `mapX()/mapY()` — cities, ridge lines, flow endpoints — so the whole map
  stays geographically truthful.

## 3. mapBase — the layered base map

One call draws the canonical recipe inside the camera transform. Toggle or
tune each layer through opts:

```js
mapBase(o, {
  dim: .3,                 // final dark overlay — map as background texture
  warm: .08,               // warm tint into the sea top stop
  waves: 66,               // decorative sea swirl strokes (0 = off)
  shelf: 1,                // coastal shelf glow strength
  landAlpha: .94,          // land gradient fill alpha
  texture: 82,             // seeded land texture strokes (0 = off)
  relief: 'hachure',       // 'hachure' | 'patch' | array | off
  detailRivers: true,      // MAPDATA_DETAIL river network by scalerank
  borders: true,           // detail borders (disputed = dashed)
  labels: true,            // country labels (array overrides defineMap's list)
  rivers: true,            // coarse named rivers + understroke hierarchy
  schematicRivers: [{ pts: [[110.5,23],[108.6,22.7]], w: 1.7, a: .24 }],
  coastHalo: .12,          // wide soft coast halo alpha (0 = off)
  graticule: 0,            // lat/lon grid alpha — off by default, see below
  grain: .16,              // paper-grain overlay (also callable as mapGrain)
});
```

Layer notes learned in production:

- **Coastal shelf glow** — coast stroked 3× at widths 28/16/8, alpha
  .025/.04/.06: the "shallow water" halo. Cheap and very effective.
- **Land gradient, clipped** — `g.clip(landAll)` then fill-rect is how you
  gradient-fill an arbitrary union of polygons.
- **Rivers earn hierarchy** — widths/alphas per river (`riverStyle`), each
  stroked over a dark understroke so it separates from the land texture.
- **Graticule is off by default** — a grid that's too strong reads as invented
  borders (user feedback on tai-speaking-peoples). Pass `graticule: .04` for a
  faint cartographic feel.
- **dim** — `mapBase(o, { dim: .3 })` darkens everything; use it when the map
  is background texture rather than the subject.

## 4. Relief — two mountain styles

- **Hachures** (`relief: 'hachure'` + `ridges` data) — the little peak marks of
  19th-century maps. Ridges are `[[lonlat-polyline, size px, alpha], …]`; the
  module walks each line in ~18 px steps and draws one asymmetric seeded peak —
  dark fill for the shadowed side, a one-sided light stroke for the lit slope
  (that single-sided highlight is what makes them read as relief). The first
  thai-origins implementation drew translucent ribbons that looked like glowing
  worms — hachures are the fix.
- **Patches** (`relief: 'patch'` + `patches` data) — seeded broken contour
  strokes inside a lon/lat ellipse `[{lon,lat,rxDeg,ryDeg,seed,rot}]`, the
  style tai-speaking-peoples evolved into.
- Pass an array directly as `relief` to override the defineMap data per call.

## 5. focusCam — geographic camera framing

`cam()` works in screen space; map scenes think in lon/lat. `focusCam` pins a
lon/lat to a screen point and delegates to `cam()`:

```js
focusCam(o, 100.6, 16.5, 540, 880, 1.12, 1.22, () => {
  mapBase(o, { dim: .3 });
  // ...scene content in map coordinates
}, { x1: 20, punch: .014, driftX: 3, driftY: 2 });
// → (lon 100.6, lat 16.5) sits at screen (540, 880), zoom drifts 1.12→1.22
```

`extra` accepts `x0/x1/y0/y1` (per-side pan offsets) or `dx/dy` shorthand,
plus `punch`, `driftX`, `driftY`.

## 6. organicBlob — influence zones without borders

Historical influence zones have no hard boundaries, so never draw them as
ellipses or solid-edged polygons:

```js
organicBlob(mapX(100.8), mapY(15.8), 190, 120, .2, '#C79B4A', rv(o, 4), 7);
//            cx          cy          rx   ry   rot   color      progress  seed
```

22 modulated-radius vertices smoothed through midpoints, radial-gradient fill
fading to zero at the edge, and a thin dashed edge that crawls slowly with
time — it reads as "approximate, contested, alive".

## 7. flowPath — migration/flow arrows

The signature element: a tapered, luminous path along a quadratic bezier.

```js
flowPath(mapX(99), mapY(19), mapX(102.5), mapY(17), mapX(101.4), mapY(15.4),
         '#E05252', 10, rv(o, 5, 2.2), o, 3);
//       start          control          end          color  w  progress  scene-obj seed
```

Anatomy: glow pass → tapered core (1.15·w tail → .5·w head — the taper is what
reads as movement) → pale inner highlight → 4 additive particles traveling the
path (only while `o` is passed) → brush-stroke barb arrowhead once `p > .9`.
Drawn segment-by-segment (34 samples) because canvas can't taper one stroke.
Not map-specific — usable anywhere a journey, link, or cause→effect needs a
route.

## 8. cityMark — settlements

```js
cityMark('sukhothai', rv(o, 6), { capital: true });   // gazetteer key
cityMark([100.5, 14.3], rv(o, 7));                    // or lon/lat directly
```

Layers: soft radial halo → expanding entrance pulse while `p < 1` → bronze ring
→ gold core. Capitals get bigger radii; `opts.gold`/`opts.ring` override colors.
Pair with `labelPlate()` from `features/atmosphere.js` for name plates — it's
the only reliable way to keep labels readable over a busy map.

## 9. rv() — reveals driven by narration

```js
const rv = (o, n, r = 1.7) => o.i < n ? 0 : o.i === n ? Math.min(1, o.lp * r) : 1;
```

`rv` returns 0 before line `n`, ramps 0→1 during it, stays 1 after. Every map
element's reveal is tied to a dialogue line index, so when the narrator
mentions a city the city appears and stays — and re-timed audio re-times the
whole choreography automatically. See
[01-scenes.md §3](01-scenes.md#3-the-o-object-each-scene-receives).

## 10. What the module does not (yet) cover

- **Inset mini-maps** — thai-origins' `parchmentInset` (a parchment card
  hosting a second, independently-projected mini-map) was not ported; build one
  from `mapBlobPts`-free parts: a second `defineMap`-style projection over a
  card rect, plus `sketchArrow()` from `features/sketch.js` for hand-drawn
  routes. If you clip paths to a window, **restart the path after gaps** or
  lines spider across the card.
- **Period props** (stupas, stilt houses, boats) — domain vocabulary, kept in
  the example productions rather than upstream.

## Real-geometry routes and regions

When the story narrates actual geography — this river, that highway, the rail
line — decorative beziers are not enough. Register true polylines and named
regions in `defineMap()` and the map module animates them for you:

```js
defineMap({
  proj, data,
  regions: [
    // ring: closed lon/lat polygon; lon/lat: label anchor (centroid-ish)
    { key: 'mueang', n: 'เมืองสุโขทัย', ring: [[99.7,17.1], …], lon: 99.82, lat: 17.0 },
  ],
  routes: {
    yom: {
      paths: [[[99.6,17.5], [99.7,17.4], …]],   // real river polyline(s), lon/lat
      color: '#0d86b4', width: 4, alpha: .8,     // style baked at registration
      dash: [9, 7],                              // optional — rail, planned roads
    },
  },
});
```

- **`mapRoute(key, p, {alpha, clip, color, width, dash})`** — progressive reveal
  along the true arc length (constant speed no matter how uneven the source
  points are), dark underlay + glow + core passes. `clip: '<region-key>'`
  confines the stroke inside a region polygon — the river appears only inside
  the district being narrated. Drive `p` with `rv(o, n)` inside the camera
  transform so the route scales with the map.
- **`mapRoutePoint(key, lon, lat)`** — nearest point on the route to any lon/lat
  (segment-accurate, not just vertices). Use it to pin a label next to the
  feature: `mapTag('แม่น้ำยม', ...mapRoutePoint('yom', d.lon, d.lat), color)`.
- **`mapRegion(key)`** — the region handle `{path, cx, cy, x0, x1, y0, y1, span}`
  in projected px: fill it for highlights, aim camera poses at `cx/cy`, scale
  zoom from `span`.
- **`mapTag(txt, x, y, color, alpha)`** — small paper pill with a colored dot,
  drawn in whatever transform is active.

Routes and regions are projected once in `defineMap` — never rebuild geometry
per frame, and never filter raw lon/lat arrays inside a scene.

## Territory morphing — `morphRegion(keyA, keyB, p, opts)`

The transformation beat: one named region turning into another — empire expansion,
shifting control zones, borders changing across eras. `p = 0` draws region A exactly,
`p = 1` draws region B exactly, and the shapes interpolate smoothly in between
(vertex correspondence is computed once with the flubber-style pipeline: consistent
winding, arc-length resampling, rotation alignment — see `morphPts` in core).

```js
// inside focusCam — the morph lives in world space and zooms with the map
morphRegion('sukhothai-1350', 'sukhothai-1430', rv(o, 5, 2), {
  fill: 'rgba(199,155,74,.35)', stroke: 'rgba(255,244,220,.85)', width: 2.5,
});
```

Unlike the reveal vocabulary this is **not** an entrance — it always draws.
Control visibility with `opts.alpha` (or your own fade), never with `p`. The
interpolator is memoized per region pair; never try to rebuild it per frame.

**Best-guess morphing:** very dissimilar shapes can self-intersect mid-transition.
Eyeball the beat at several `p` values like any other visual. Regions must be
simple polygons without holes. For shapes outside the map vocabulary, the same
engine is exported as `morphPts(fromPts, toPts)` in core — feed it any two
`[[x, y], …]` rings and draw the result with `PATH`/`SHAPE`.

## Raster basemaps (satellite imagery)

`mapImage(img, bbox, {alpha, filter})` pins an already-loaded image to the
projection by its lon/lat corner bbox `[west, south, east, north]` — satellite
tiles (Sentinel-2 and friends) become a layer under the vector art, inside the
same camera transform. The story owns asset loading; layer several calls for
region/extended/local composites and use `filter` (e.g.
`'saturate(1.02) contrast(1.08) brightness(1.12)'`) to grade imagery so vector
overlays stay readable.
