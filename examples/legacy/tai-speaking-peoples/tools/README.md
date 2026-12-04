# tools/ — map data generators

Two throwaway-quality scripts the production used to turn public-domain Natural
Earth GeoJSON into `mapdata-detailed.js`. They are kept as provenance, not
maintained pipeline code — `data-src/` downloads are intentionally not committed
(fetch them by running the tools).

> `mapdata.js` itself is **not** built here — it is the v0.2.0 thai-origins
> dataset (`{coast, rivers, land}`), copied into the production by its historical
> setup script. Any thai-origins-era `mapdata.js` works as the coarse base.

## build_mapdetail.py → `mapdata-detailed.js` (run first)

Downloads `ne_10m_admin_0_boundary_lines_land.geojson` +
`ne_10m_rivers_lake_centerlines.geojson`, clips to the tighter story bbox
`(86,2,116,33)`, simplifies deterministically, and writes
`MAPDATA_DETAIL = { bbox, source, borders, rivers }` —
borders as `{t: 'i'|'d', p}` (international/disputed), rivers as `{n, r, p}`
(name, scalerank, polylines).

## build_worldland.py → land layer (run second)

Downloads `ne_10m_land.geojson`, clips to the generous regional bbox
`(70,-15,135,45)` (oversized on purpose, so no straight crop edge is ever
visible), then **injects** `land` + `landSource` into the existing
`mapdata-detailed.js`. The result is the full atlas layer: faint country
borders, disputed-boundary dashes, named river network, and detailed landmass.

## Usage

```bash
python tools/build_mapdetail.py    # borders + rivers
python tools/build_worldland.py    # + land rings, merged into the same file
```

Both are idempotent — re-run only when you want fresher Natural Earth data.
