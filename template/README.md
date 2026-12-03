# template/ — project skeleton

This folder is the starting point of every production (copied by `python new-project.py <dir>` on Windows or `python3 new-project.py <dir>` on macOS/Linux; the scaffolder copies both engine and template).

## Files you edit per project

| File | Role |
|---|---|
| `story/dialogue.txt` | script in `index\|spk\|text` — index runs 0..N-1; spk: `M`=narrator, other letters=characters (must match `mouthFor` in style.js) |
| `story/segments.json` | maps `vo/*.wav` voice files to line ranges + tempo/gap settings — must cover all lines in order |
| `story/srchips.js` | source-chip rows passed to `defineSourceChips()` — remove all rows if unused |
| `story/style.js` | **the main file rewritten every project**: character config, sc* scenes, `defineScenes()` table, `setFootnote()` |

## Files you never edit

- `core/` + `features/` — all machinery: person/cam/helpers/subtitles/chips (for extra props, copy from `examples/legacy/jensen-legend/style-v4.js` in the aiyu-studio repository into `story/style.js`)
- `engine/` — render/publish/mux/mix/measure scripts + shared `lib/` (invoke through the npm scripts in `package.json`)

## Agent skills (`skills/`)

Condensed operational knowledge for coding agents — `skills/aiyu-authoring` (scene writing), `skills/aiyu-pipeline` (production commands/QC), `skills/aiyu-cinematic` (atmosphere/people/maps/globe/trees). Point your agent at them before asking it to touch `story/` — see `skills/README.md`.

## Runtime modules (loaded by index.html)

All modules are included and loaded by both `index.html` and `preview.html`; optional means
the feature is opt-in in story code.

- `features/atmosphere.js` — skies, haze, hills, trees, clouds, birds, water, smoke, grain, vignette, caption scrim, label plates. Call them bare from style.js (`skyStops(...)`, `waterBody(...)`, `grainLayer()`)
- `features/people.js` — `personTH(id, o)` realistic humans; project-specific appearances are registered with `definePeople()` in `story/style.js`
- `features/sketch.js` — hand-drawn annotations: `sketchLine/sketchRect/sketchCircle/sketchArrow/sketchUnderline(x…, {seed, rough, boil, t})` — seed from the shape's ROLE never the frame; details `docs/authoring/01-scenes.md`
- `core/base.js` (always loaded) — `srnd()` accepts numeric or semantic string keys; `morphPts()` interpolates closed polygon rings; details `docs/authoring/01-scenes.md` and `04-maps.md`
- `core/motion.js` (always loaded) — deterministic `shakeAmp()`, `stampIn()`, and `breath()` choreography helpers, `handheld()` layered-sine camera wobble, plus `stepT()`/`stepFrame()` stepped stop-motion timing; details `docs/authoring/01-scenes.md`
- `core/camera.js` (always loaded) — `camAt()` and `mixPose()` for pure, world-anchored camera tours
- `core/ink.js` (always loaded) — variable-width ink strokes: `inkPath(pts, p, {size, seed, taperStart, taperEnd})` reveals pen/brush lines progressively (p = arc fraction), `inkPts()` is the pure outline builder; details `docs/authoring/01-scenes.md`
- `core/paper.js` (always loaded) — papercraft surfaces: `paperTex(kind)` baked felt/paper grain, `stitchPts()`/`stitchPath()` dashed seams, and `paperCard()` measure-first stitched labels; `measureTXTWidth()`/`blockTXT()`/`measureTXTBlock()` in `core/base.js` handle measured and centered multiline copy with complex-script spacing; details `docs/authoring/01-scenes.md`
- `core/sfx.js` (always loaded) — declare offline sound cues with `sfxCue(name,line,opts)` / `sfxWord(name,line,word,opts)`; run `npm run sfx` before mux to synthesize the optional `sfx.wav`
- `features/transitions.js` — optional cut-covering `ink` (sepia dip) / `flash` scene transitions via `defineTransitions()`; keys are the incoming scene's first dialogue-line index
- `features/photo.js` — optional photographic evidence: `photoFullscreen()` Ken Burns beats, `photoCard()` evidence cards, and `leaderLine()` connectors; story code loads the images; details `docs/authoring/03-cinematic.md`
- `features/editorial.js` — editorial text devices: `typeBold()` grapheme-typed hook headlines and `selHL()` text-selection emphasis; keyword captions via `kw()` in features/subtitles.js; frame treatments `scanlines()`/`halftone()`/`liftedBlacks()`/`fringe()` in features/atmosphere.js; details `docs/authoring/01-scenes.md`
- `features/depth.js` — multiplane parallax (`planeKeys`/`plane`/`planePt`), baked static layers with haze + depth-of-field blur (`bakeLayer`/`drawBaked`); `ikSolve()` in core/base.js for pinned hand/foot posing; `handheld()` camera wobble in core/motion.js; details `docs/authoring/01-scenes.md`
- `features/props.js` — optional paper-cutout props: `puff()` smoke/steam, `bulbs()` sagging string lights, `fenceRun()`, `parcel()`; all pure functions of `t`
- `features/globe.js` — `dotGlobe()` dot-matrix globe with real lat/lon, `globeArc()` great-circle arcs, `globeMark()` silhouette-culled markers; guide `docs/authoring/06-globe.md` in the aiyu-studio repository
- `features/tree.js` — `treeDiagram()` tidy tree diagrams with overlap-free auto layout; guide `docs/authoring/07-trees.md` in the aiyu-studio repository
- `features/map.js` — `defineMap()` + `mapBase()` layered regional maps (relief/rivers/borders/labels), `focusCam()` geo-anchored camera, `flowPath()`/`organicBlob()`/`cityMark()`, atlas routes/regions (`mapRoute()`/`mapRoutePoint()`/`mapRegion()`/`mapRegionReveal()`/`mapTag()`), `mapImage()` raster basemaps, and `morphRegion()` territory morphing; guide `docs/authoring/04-maps.md` in the aiyu-studio repository

All are IIFE-wrapped and export through `window`/`globalThis`. Copied legacy helper declarations can shadow them inside `story/style.js`, so remove duplicate helpers unless an override is intentional. Details: `docs/authoring/03-cinematic.md` and `docs/authoring/01-scenes.md` §6 + §12.

Engine-side but author-configured: `settings.tighten` in segments.json — optional pause compression inside voice clips (karaoke stays aligned); details `docs/authoring/02-dialogue-audio.md`.

## Scene cheatsheet (in style.js)

```js
function scExample(o) {
  cam(o, { z0: 1.05, z1: 1.12, cy: 1000, punch: .02, driftX: 5 }, () => {
    // background+characters inside the camera — cam always zooms,
    // real position = cy + (val-cy)*z — beware the safe-zone trap
    person('host', { x: 540, y: 1600, scale: 1, t: o.t, look: 1,
      blink: (o.t % 3.4) < .12,          // blinking
      mood: 'smile',                      // neutral smile worry hurt tense resolute
      mouth: mouthFor('H', o),            // mouth moves only when spk matches
      pose: 'fold',                       // idle fold point open — or arms: [[a,b],[a,b]]
      flip: false, back: false, walk: false, sit: false });
    rim(540, 1600, 1, 1, 'rgba(118,185,0,.4)');
  });
  if (o.i >= 2) TXT('appears from line 2', 540, 400, 60, '#e8dede');
  // rv(o, n) ramps 0→1 during line n and stays 1 after — prefer it over o.lp for anything that must not re-animate
  // rvw(o, n, 'keyword') same but timed to the SPOKEN word — needs word timing (tts-gen/auto-segment/phoneme)
}
defineScenes([[3, scExample], [Infinity, scEnd]]);  // first scene covers lines 0–2
```

## Safe zones (1080×1920)

- Top: keep 0–260 px empty (footnote already sits at y≈268) — headings/cards must stay below 260
- Bottom: last subtitle row at y≈1490, max width 840 px with 120 px side margins — nothing important below 1500
- **Key trap:** cam() zoom shifts real positions — `actual = cy + (val − cy) × zoom`; always verify with stills. Details in `docs/authoring/01-scenes.md`

## person() full parameters

`x y scale flip back walk sit t look(-1..1) blink mood mouth pose arms` — see moods/poses in the runtime (face fn / POSE). `walk: true` alternates the legs; `sit: true` hides them.

Character config extras (set in `defineCharacters()`, also in `definePeople()` for personTH): `hs` hairstyle, clothing flags (`jacket/suit/tie/blazer/dress/floral`), `glasses lashes earring ghost bw young`, plus craft details `blush` (cheek color hex or `true` for pink) and `glint` (eye highlight in all moods)
