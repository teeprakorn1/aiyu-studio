---
aiyu-stamp: "2026-12-04"
name: aiyu-cinematic
description: Cinematic visual features in aiyu-studio — realistic personTH humans, layered atmosphere (skies, water, grain, weather), frame treatments, and the regional map module (mapBase, focusCam, flow paths, city markers). Use when building historical, cinematic, or map-driven scenes. ใช้เมื่อสร้างฉากประวัติศาสตร์ ฉากแผนที่ หรือฉาก cinematic — ฉากแผนที่ ฉากประวัติศาสตร์ ภาพยนตร์
---

# aiyu-cinematic — realistic humans, atmosphere, and map patterns

All rules in `aiyu-authoring` still apply — determinism, talk.js timing, safe zones. This skill covers the optional layer on top.

## Choosing your character renderer

| | `person()` (chibi) | `personTH()` (realistic) |
|---|---|---|
| Proportions | 3 heads — mascot | ~5.5 heads — realistic |
| Limbs | capsules | jointed knees/elbows |
| Walk | simple bob | true alternating stride |
| Best for | presenter/news formats | historical/cinematic stories |

They mix fine in one film — mascot host + realistic story characters.

## personTH essentials

```js
personTH('merchant', { x: 540, y: 1560, scale: 1, t: o.t,
  walk: true,         // stride phase derives from (t*walkSpeed+phase)%1 — deterministic
  walkSpeed: 1.6,     // 1.2 amble · 1.6 walk · 2+ brisk
  flip: false, look: 1, blink: (o.t % 3.4) < .12,
  mouth: mouthFor('M', o) });
```

Characters are registered with `definePeople({ id: {skin, hair, top, ...} })` — same registry pattern as `defineCharacters`.

## The layered background recipe (atmosphere.js)

Build depth with opaque layers back-to-front, each pure in `t`. Depth comes from color mixing toward the horizon (`mixHex`), never from lowering alpha:

1. **Sky** — `skyStops([[0,'#1a2436'],[.55,'#3a2a3a'],[1,'#0c0f18']])` multi-stop vertical gradient
2. **Celestial/depth** — `starField(n, seed, yMax, t)`, `cloudsDusk`, `birdsFlock`
3. **Landforms** — `hillsLayer(yBase, amp, seed, col)` several layers, each pre-mixed toward the sky color = atmospheric perspective
4. **Water** — `waterBody` + `ripples` + `lightReflection` as a system: still reflections of bright elements, moving ripple lines over them
5. **Air** — `motes`, `smokeColumn`, weather (`rain` from environment.js)
6. **Haze bands** — `hazeBand(y, h, color, a)` between depth layers

## Frame treatments — fixed order, always last

Three treatments, in this exact order:

```js
cam(o, cfg, () => {
  // background and characters
  captionScrim(.5);      // inside the scene: darkens the subtitle zone so text reads over anything
});
screenVig(.3);           // outside cam(): lens falloff, must not drift with the camera
grainLayer(.035);        // last: film grain over everything — seeded internally, deterministic
```

`labelPlate(txt, x, y)` for archival-style caption plaques; `TXTW` is the weighted text variant; `focusGlow` for attention spots.

## Deterministic randomness — the hard rule

Every scatter (stars, motes, trees, raindrops) must be seeded: `srnd(seed)` with a **constant** key per channel — never `Math.random()`, never seed with `t`. Prefer dotted string keys (`srnd('stars.3.7.x')`) over numeric seed arithmetic; they cannot collide with sibling channels. Same seed + same `t` = same frame in every parallel chunk. `grainLayer`, `starField` & co. already follow this internally; when you compose your own scatter, copy their pattern.

| ❌ WRONG — cinematic edition | ✅ CORRECT |
|---|---|
| `srnd(o.t)` — seed changes every frame: stars boil/flicker, chunks disagree | `srnd('stars.3.7.x')` constant per channel — positions frozen, only brightness/phase animates with `t` |
| animating raindrops by randomizing positions per frame | fixed drop positions from seed + falling offset `= f(t)` |
| one detailed background drawing | ≥4 opaque, color-mixed layers — depth comes from layering, not detail |
| frame treatments scattered through the scene | captionScrim inside the scene, then screenVig and grainLayer once, at the very end |

> 🔴 Flickering elements in the render = seeded randomness violated somewhere. Chunk seams that don't match = same cause. There is no other suspect — hunt the seed.

## Regional maps (features/map.js)

The animated-map system (parchment base, hachure mountains, flow paths, city markers, `focusCam` geographic camera) is a real feature module — **do not copy map code from examples anymore**. The pattern is: geodata stays story-level (`mapdata.js` files load before `story/style.js`), the renderer is runtime:

```js
// once, at story setup — Natural Earth data, see docs/authoring/04-maps.md
defineMap({
  proj: { k: 60, lon0: 101, lat0: 13 },             // px/degree + anchor
  data: MAPDATA,                                     // {land, coast, rivers}
  detail: MAPDATA_DETAIL,                            // optional borders/river detail
  cities: { sukhothai: { lon: 99.7, lat: 17.02, n: 'สุโขทัย' } },
  riverStyle: { Mekong: [4.2, .5] },                 // width px, alpha
  ridges: [[[[97.4,21],[98.2,20],[99.2,19.2],[100,18.4]], 90, .14]],
});

// inside a scene — think in lon/lat, draw in px
focusCam(o, 100.6, 16.5, 540, 880, 1.12, 1.22, () => {
  mapBase(o, { dim: .3, relief: 'hachure', grain: .15 });
  organicBlob(mapX(100.8), mapY(15.8), 190, 120, .2, '#C79B4A', rv(o, 4), 7);
  flowPath(mapX(99), mapY(19), mapX(102.5), mapY(17), mapX(101.4), mapY(15.4),
           '#E05252', 10, rv(o, 5, 2.2), o, 3);
  cityMark('sukhothai', rv(o, 6), { capital: true });
});
```

- `mapBase` layers in order: ocean → sea strokes (`waves`) → shelf glow → land shadow → clipped land gradient → texture (`texture`) → relief (`'hachure'`|`'patch'`) → detail rivers → borders → labels → coarse rivers → schematic rivers → coastline → graticule (off by default — reads as fake borders) → `grain` → `dim`. Keep the order — it's what makes the map look expensive.
- `MAPDATA_DETAIL` (`{bbox, borders:[{t:'i'|'d',p}], rivers:[{n,r,p}], land}`) layers on top of coarse `MAPDATA`; detail land replaces the coarse set when present. Generator tools live in `examples/legacy/tai-speaking-peoples/tools/`.
- Reveals: drive every blob/path/marker with `rv(o, lineN)` so elements appear on the narration beat and re-time automatically.
- The examples still work as reference material — `examples/legacy/tai-speaking-peoples` shows a full production on this API's predecessor (its `atlasBase` is the same recipe, hand-rolled).

## Editorial pacing and devices

- ~24 scenes/minute; a micro-change (word, tag, highlight, zoom) every 0.5-1 s inside scenes; start scenes ~0.08 s before their phrase.
- One accent color per frame; neutral grey maps with red reserved for the action.
- Hook lines: `typeBold` grapheme-typed headlines; key phrases: `selHL` selection sweep; keyword captions `kw()` instead of full subs for fast news-style edits.
- Old-screen finish: `scanlines`/`halftone`/`liftedBlacks` after scene content (outside cam), `fringe` on the one hero element only.
- Fast delivery: `settings.tighten` in segments.json compresses dead air inside voice clips — karaoke stays aligned automatically.

## Multiplane depth (features/depth.js)

- Compose wide scenes as depth layers: far Z>10, characters at Z0=10, near Z<10 — camera z-push makes near layers sweep. One camera state per scene via `planeKeys(keys, lt, shake)`.
- Bake still backgrounds once with `bakeLayer` (haze + blur at bake time); only truly static content — movement stays dynamic.
- Ambient audio beds: overlap `rain`/`water`/`crickets` cues 2-4 s apart under whole scenes.

## Papercraft props and surfaces (features/props.js + core/paper.js)

Handmade paper-diorama dressing — all pure functions of t, chunk-safe:

```js
puff(300, 700, 40, { t: o.t, seed: 12 });            // chimney smoke / steam cluster
bulbs(120, 500, 960, 460, 9, { sag: 55, t: o.t });   // sagging string lights, gentle twinkle
fenceRun(140, 1500, 12, { scale: 1.2 });                // picket fence run
parcel(760, 1420, 130, 100, { color: '#8fb8d9' });   // ribboned package
```

- Compose with grain/stitch for the full treatment: fill flat, overlay `paperTex('felt')` (guard with `if (tex)`), seam with `stitchPath(pts, {inset: 12})`.
- Stop-motion feel: evaluate poses at `stepT(o.t)` (10 poses/s) while the camera uses raw `o.t`; keyed jitter via `srnd('jitter.' + stepFrame(o.t))` — never += accumulated state.
- Seasonal dressing (snowmen, wreaths) is story-level by design, not engine vocabulary.

## The dot-matrix globe (features/globe.js)

A rotating Earth of dots for globalization/"X to Y" stories — the modern counterpart to the parchment map. Real `[lat, lon]` coordinates throughout:

```js
const GLOBE = { cx: 540, cy: 700, r: 360, spin: .14, face: [20, 20] }; // face = [lat, lon] aimed at camera at t=0
dotGlobe(GLOBE, o.t, { land: '#cfe0ff', ocean: .1, glow: '120,160,255' });
globeArc(GLOBE, o.t, [20, 20], [40.7, -74], rv(o, 3), { color: '#7fd4ff' });  // p = reveal 0..1, drive with rv()
globeMark(GLOBE, o.t, [40.7, -74], rv(o, 4), { color: '#ffd166' });        // auto-hides behind the disc
```

- `spin` is rad/s; `face` beats `phi0`/`theta`. Spec is a plain object — never mutate it, all calls read it fresh per frame.
- Draw `dotGlobe` first, arcs/marks after. ~2 ms/frame at default density; lower `opts.dots` for multiple globes.
- Landmask is baked in (~5 KB) — no assets, works over `file://`. Polar caps read as ice, intentional.
- Full guide: `docs/authoring/06-globe.md` in the aiyu-studio repository (docs are not copied into projects).

## Tidy tree diagrams (features/tree.js)

Dynasty/succession/branching stories — node-link trees laid out overlap-free (Reingold-Tilford):

```js
const DYNASTY = { name: 'ออกญา', sub: '1320–1355', children: [
  { name: 'เจ้าโปรย', sub: '1355–1381', children: [{ name: 'เจ้าเมือง' }] },
  { name: 'เจ้าจีน' },
]};
treeDiagram({ data: DYNASTY, x0: 90, x1: 990, y0: 430, y1: 1360 }, rv(o, 4), { line: '#c8a24a' });
```

- `name` required, `sub` optional second line, `children` optional — plain nested objects, order preserved left-to-right.
- Second argument is reveal progress 0..1 — drive with `rv()`/`rvw()`. Parents always appear before children; the link draws first, then the plate springs in.
- Plates auto-size so same-depth nodes never overlap — but vertical readability caps practical trees at ~5–15 nodes, 2–4 levels. Bigger genealogy? one branch per scene.
- Custom node visuals (portraits, branch colours): use `treeLayout(data, region)` for positions and draw yourself.
- Full guide: `docs/authoring/07-trees.md` in the aiyu-studio repository (docs are not copied into projects).

## Palettes as named systems

Don't scatter raw hex through scenes. Define per-story palette objects (`const PAL = { skyTop: ..., skin: ... }`) at the top of style.js — one place to regrade the whole film.

## The master checklist for a cinematic scene

- [ ] depth comes from ≥4 opaque, color-mixed layers, not one detailed drawing
- [ ] every scatter seeded with constants
- [ ] frame treatments in order: captionScrim inside the scene, then screenVig and grainLayer last
- [ ] walk cycles use `walk:true` + `walkSpeed`, never manual leg math
- [ ] safe zones still respected — cinematic is no excuse for unreadable text
- [ ] verified in preview.html scrub + stills before any render

Map routes read beautifully hand-drawn: `sketchArrow(x1, y1, x2, y2, {seed: 970+i, rough: 1.4})` instead of straight vector lines — the documentary expedition-map tell.

## Atlas toolkit additions (features/map.js + core/camera.js + features/photo.js)

Real-geometry storytelling pieces ported from the sukhothai-amphoe production:

- `defineMap({regions, routes})` — named lon/lat polygons and styled real-world
  polylines, projected once at registration. `mapRoute(key, p, {clip})` reveals
  a route along its true arc length (optionally confined to a region);
  `mapRoutePoint` finds the nearest on-route point for labels; `mapTag` draws
  the paper pill; `mapRegion` exposes center/bbox/span for camera poses;
  `mapRegionReveal(keys, p)` lights regions in sequence; `mapImage` pins
  satellite imagery to the projection by lon/lat bbox; `morphRegion(keyA, keyB, p)`
  transforms one territory into another (empire expansion across eras) — a
  transformation beat, not a reveal: it always draws, fade with `alpha`.
- Camera tours: `mixPose(a, b, p)` blends `{x,y,z}` poses, `camAt(wx, wy, z, fn)`
  applies the world-anchored transform — continuous travel, no hard cuts.
- `photoFullscreen(o, entries, t0, t1)` — fullscreen Ken Burns beats with
  per-photo focus points; `photoCard` polaroids; `leaderLine` screen-space
  evidence connectors. Stories own all image assets.

## The documentary craft doctrine (BANNED-by-default + what to do instead)

The generated look comes from defaults repeated without intent. Each item is banned **as a default** — a deliberate, story-motivated use is fine; the sin is unthinking repetition:

- every scene entering with the same fade + slide-up
- breathing/floating loops as filler when nothing is happening
- a centered title card at every scene opening
- the same slow push-in camera values in every scene
- parchment + sepia + serif in every production without a reason
- lower-third chips in scenes with no narrative justification

**This list must grow with every production** — when a default slips into the first render and you catch it, add it here before fixing the scene.

### Transform, don't replace

Things should rarely pop in or vanish — they should be *written* or *transformed* from what is already on screen. The runtime vocabulary exists for exactly this: ink write-on with `inkPath` (a hand drawing the evidence), `morphRegion` turning one territory into another across eras, `zoomSwap` exchanging one text for another in place as a pass-through rather than a cut, a keyword lifting out of the subtitle line to become visual typography. A number on a document can become the chart; a route line can become the frame of the next scene. The viewer reads transformation as causality — pop-ins read as slides.

### Caption classification: rail / drop / embed

Every spoken word has exactly one caption class. **Rail** is the default — ordinary subtitle text in the bottom pill block, carrying readability. **Drop** is filler the author simply leaves unpromoted. **Embed** is the rare keyword promoted out of the sentence into visual typography via `kwEmbed(t, lineIdx, picks, o)` — large, gold (`#ffd166`, the karaoke-active color, linking the vocabularies), upper zone, appearing exactly when spoken and coexisting WITH the rail subtitle. This is the transform-don't-replace doctrine made literal: the word lifts out of the subtitle line into the picture.

Scarcity is the entire doctrine: at most one embed beat at a time, spaced at least one spoken beat apart, never more than 1-2 picks per line — an embed on every line is a karaoke machine, not emphasis. Validate declared hit times with `embedGapsOK(times)` before publishing. Choose embeds for the words that ARE the evidence — the number, the date, the name — never for emphasis of emphasis.

### Script structure grammar (documentary cut)

Structure the narration as **hook → setup/context → evidence/examples → payoff**:

- **Hook**: open with a question, a counterintuitive fact, or mid-story action — never with an introduction. "ในวันนี้เราจะมาพูดถึง..." is BANNED in dialogue exactly as the defaults above are BANNED in visuals; the first line must earn the next three seconds (see `check-craft` — it measures this)
- **Content atoms**: write in units that stand alone — each fact/story/quote can be re-cut or expanded into its own episode; this mirrors the chunk structure of the pipeline itself
- **Filtered out absolutely**: marketing CTAs, buying intent, controversy bait. Ours is the documentary genre — retention craft yes, hook-trap no

This grammar guides writing only — hook/setup/payoff bind to talk.js line indexes exactly as everything else does. It is not a timing source.
