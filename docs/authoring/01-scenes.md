# Guide: writing scenes in style.js

`story/style.js` is the main scene file rewritten per project — the `core/` + `features/` runtime already contains all machinery. **Never edit core/ or features/** (if you need extra props/backgrounds, copy them from `examples/legacy/jensen-legend/style-v4.js` into your `story/style.js`)

## 1. File anatomy — configuration and scenes

```js
const CH = { ... };            // mascot/presenter character definitions
defineCharacters(CH);          // explicit runtime registration
function scXxx(o) { ... }      // one function per scene
defineScenes([[3, scOpening], [Infinity, scXxx]]);
setFootnote('...');            // faint fine print at y≈268 (empty = hidden)
```

`defineCharacters()`, `defineScenes()`, `definePeople()`, `defineSourceChips()`, and `setFootnote()` are the public story-configuration API. Registration is explicit in new projects. Legacy `CH`/`SC`/`PCH` globals are still adopted as a compatibility fallback, but new work should use the registration functions directly.

## 2. The SC table — wiring scenes to the script

```js
defineScenes([[3, scOpening], [8, scTalk], [Infinity, scClosing]]);
```

Read as: **scOpening covers lines 0–2, scTalk covers 3–7, scClosing covers 8–end**
(each number is "the first line of the NEXT scene" — always end with Infinity)

Rows must be sorted by increasing line number and end with `Infinity`; `defineScenes()` validates this loudly instead of letting a misordered table render the wrong scene.

Scenes are not defined in seconds — **they bind to dialogue lines**, because line timing shifts with the real audio. Speed up the tempo and scenes shrink automatically. This is why the whole system rescales from a single parameter.

## 3. The `o` object each scene receives

| Field | Meaning | Typical use |
|---|---|---|
| `o.t` | current time (seconds) | continuous animation, e.g. `blink: (o.t % 3.4) < .12` |
| `o.p` | scene progress 0→1 | zoom/reveals, e.g. `pop(..., Math.min(1, o.p * 2))` |
| `o.i` | current dialogue line index | progressive reveals: `if (o.i >= 2) TXT(...)` |
| `o.lp` | progress within the line 0→1 | fading chips/cards with the speech |
| `o.line` | current line {spk, txt, t0, dur} | checking who speaks |
| `o.em` | audio envelope right now 0..1 — **0 in the gaps between lines** | used via mouthFor(); rarely touched directly |
| `o.st` | seconds since the current scene started | scene-local timing that survives line-count edits |
| `o.sd` | current scene duration in seconds | progress = `o.st / o.sd` when you need it |

**Reveals that must not re-animate:** `rv(o, n, r)` returns 0 before line `n`, ramps 0→1 during it, and stays 1 after. Use it for anything that appears at a line — feeding `o.lp` directly restarts the animation every time the narration advances.

```js
if (rv(o, 6, 3)) quoteCard(lines, rv(o, 6, 3), 560);   // appears at line 6, then stays
```

## 4. cam() — the camera (wraps background + characters)

```js
cam(o, { z0: 1.05, z1: 1.13, x0: 0, x1: 0, cy: 1000, cx: 540,
         punch: .02, punchDur: .55, driftX: 5, driftY: 4, phase: 0 }, () => {
  // draw background + characters inside here
});
```

- `z0→z1` slow zoom-in across the scene (1.04–1.14 is the production range — don't exceed it)
- `punch` a zoom kick at each new line — keeps the frame alive as the narrator moves between sentences
- `driftX/Y` slow floating so the frame never feels frozen
- `cy` the zoom center — **critical for safe zones, see below**
- Place text/cards **outside** cam if you don't want them moving with the camera

## 5. person() — characters

```js
person('host', { x: 540, y: 1600, scale: 1, t: o.t,
  look: 1,              // facing direction -1..1
  flip: false,          // mirror horizontally (for two characters facing each other)
  back: false,          // back turned (cold opens)
  blink: (o.t % 3.4) < .12,
  mood: 'neutral',      // neutral smile worry hurt tense resolute
  mouth: mouthFor('H', o),   // mouth moves only when spk matches this letter
  pose: 'idle',         // idle fold point open (or arms: [[a,b],[a,b]] for custom angles)
  walk: false, sit: false });
rim(540, 1600, 1, 1, 'rgba(118,185,0,.4)');   // rim light — separates character from dark backgrounds
```

Character definitions are plain objects registered with `defineCharacters()` — key fields: `hs` hairstyle (`jensen|swoop|bob|blonde|longF|pony|none`), clothing `jacket|suit+tie|blazer|dress+floral`, extras `glasses lashes earring ghost bw young` — plus opt-in craft details `blush` (cheek color hex, or `true` for default pink) and `glint` (eye highlight in all moods, not just shocked); both also work in `definePeople()` for `personTH()`

### The lip sync lesson (paid for in production)

`mouthFor('H', o)` returns 0 while anyone else speaks — pass `mouth: o.em` directly and **every character chews along with the narrator**, which looks wrong instantly. Always use mouthFor, and the letter must match spk in dialogue.txt.

## 6. Feature vocabulary already loaded

`index.html` and `preview.html` load the full runtime vocabulary; nothing needs script-tag
surgery. "Optional" means use is opt-in in story code, not that modules must be enabled.
`atmosphere.js` and `people.js` were extracted from the real production in
`examples/legacy/thai-origins/` — read that example's README for the full story.
`sketch.js` (hand-drawn annotations — see §14) arrived in 0.5.0; `globe.js` and `tree.js`
are self-contained visual systems added in 0.6.0; `map.js`
(data-driven regional maps — see [04-maps.md](04-maps.md)) arrived in 0.7.0. The 0.8.0
editorial layer adds `features/photo.js` and `features/transitions.js`, plus the always-loaded
core helpers `core/ink.js` and `core/sfx.js`. 0.9.0 adds the papercraft/editorial/depth layer:
`core/paper.js` (§15b), `features/props.js` (§15b), `features/editorial.js` (§15c), and
`features/depth.js` (§15d).

**`features/atmosphere.js`** — atmosphere & nature: `skyStops()` multi-stop skies, `hillsLayer()` /
`treeMass()` / `cloudsDusk()` / `birdsFlock()` for living horizons, `waterBody()` +
`ripples()` + `lightReflection()` for water, `smokeColumn()` / `motes()` / `starField()`
for air. Frame treatments: `captionScrim()` inside the scene (before subtitles), then `screenVig()` outside `cam()`, then `grainLayer()` last
(always draw them last, in that order; see the aiyu-cinematic skill). See the module
header for copy-paste recipes.

**`features/people.js`** — `personTH()` as an alternative to the runtime's `person()`:

```js
personTH('merchant', { x: 540, y: 1560, scale: 1, t: o.t,
  walk: true,       // boolean — stride position is (t*walkSpeed+phase)%1; .25 = max leg spread
  walkSpeed: 1, look: 1, blink: (o.t % 3.4) < .12, mood: 'neutral' });
```

Choose per project: `person()` mascot proportions suit presenter/news formats
(jensen-legend); `personTH()` realistic proportions suit historical/cinematic stories
(thai-origins). They can even mix in one film.

**`features/globe.js`** — `dotGlobe()` dot-matrix globe with real lat/lon coordinates,
`globeArc()` great-circle arcs, `globeMark()` silhouette-culled markers — for stories that
span countries. **`features/tree.js`** — `treeDiagram()` tidy tree diagrams with
overlap-free auto layout — for lineage/succession/branching stories.

**`features/map.js`** — `defineMap()` configures geodata, projection, palette and a
place-name gazetteer; `mapBase()` paints the layered base (ocean → land → relief →
rivers → borders → labels) with per-layer toggles; `focusCam()` geo-anchors the camera;
`flowPath()` / `organicBlob()` / `cityMark()` are the moving actors; atlas regions/routes,
`morphRegion()` territory morphing, and `mapImage()` raster basemaps cover larger geographic
narratives. Full guide: [04-maps.md](04-maps.md).

**`features/photo.js`** — photographic evidence vocabulary: `photoFullscreen()` Ken Burns
beats, `photoCard()` polaroid evidence cards, and `leaderLine()` connectors. The story owns
image loading. Guide: [03-cinematic.md](03-cinematic.md).

**`features/transitions.js`** — `defineTransitions()` full-screen cut covers (`ink` sepia
dips and `flash` peaks) keyed to incoming scene line indexes. Guide: §16 below.

**`core/ink.js`** — variable-width ink outlines and write-on strokes (`inkPts()`/`inkPath()`),
deterministic through seeded pressure noise. Guide: §15 below.

**`core/sfx.js`** — offline sound-effect declarations (`sfxCue()`/`sfxWord()`) keyed to
dialogue lines/words; nothing plays during render. Build with `npm run sfx` before mux.
Guide: [02-dialogue-audio.md](02-dialogue-audio.md).

**`core/paper.js`** — papercraft grain textures and stitch seams; **`features/props.js`** —
paper-cutout props (`puff`/`bulbs`/`fenceRun`/`parcel`). Guide: §15b below.

**`features/editorial.js`** — type-in headlines and selection-highlight sweeps.
Guide: §15c below.

**`features/indication.js`** — attention indication devices: `indicate` pulsing frames,
`circumscribe` write-on loops around document words/numbers, `focusOn` converging spotlights,
`flash` radiating bursts, `passingFlash` highlighter sweeps. All pure functions of a progress
argument derived from t, all brief — emphasis that leaves nothing behind. Use one at a time;
never permanent markup. Pair with `wigglePose` (signed offsets, `core/motion.js`) for the
target itself, or scale it with `1 + 0.08 * thereAndBack(prog)`.

**`features/depth.js`** — multiplane parallax layers, baked stills with haze/depth-of-field.
Guide: §15d below.

> Deep dives: [03-cinematic.md](03-cinematic.md) for humans/backgrounds/water/frame treatments, [04-maps.md](04-maps.md) for the animated map system, [06-globe.md](06-globe.md) for the globe, [07-trees.md](07-trees.md) for tree diagrams.

**Hard-won production rules** (also in the module comments):

- Depth comes from **color mixing toward the horizon color** (`mixHex`), never from
  lowering alpha — alpha-faded objects read as ghosts
- Never use `Math.random()` in scenes — use `srnd()` with semantic string keys or stable seeds,
  or frames flicker and chunk-parallel rendering breaks
- Clouds must be wide flat overlapping strips; round shaded discs read as UFOs
- Large text/props should be sized in explicit pixels — relative sizing surprises at scale

## 7. What the runtime already gives you

**Drawing primitives:** `TXT fitTXT measureTXTWidth measureTXTBlock blockTXT RRECT CIRC LIMB LINE SHAPE PATH` · **scenery/effects:** `wall floorY win glow city stars lamp rain circuitField rim vig tint zoom cam` · **cards/props:** `paperCard nameCard newsCard emailCard quoteCard pop chip chartCard` · **systems:** `subs sourceChips footnote mouthFor shot render`

**Helpers:** `srnd(seed)` seeded value in [0,1) — number or semantic dotted string key (`srnd(5) === srnd('5')`); prefer keys like `motes.${seed}.${i}.x` over seed arithmetic · `noise2(x, y)` smooth field, about -1..1 · `mixHex(a, b, p)` and `hexA(hex, a)` take `#rrggbb` only and throw on anything else · `clamp01(v)` · `lerp(a, b, p)`

Special-purpose props built in production (paperSheet, wallClock, routeCurve, cargoShip, serverRack, gpuChip, photoCard, docBadge, doorLight + 12 backgrounds like bgHQ/bgOffice) — copy them from `examples/legacy/jensen-legend/style-v4.js` as needed.

## 8. Safe zones — the rules that make videos readable on phones

<a id="safe-zone"></a>

```
┌──────────────────────┐
│ 0–260 px   EMPTY     │ ← status bar/app icons (footnote sits at y≈268)
│ y≈300/354  source    │
│            chips     │
├──────────────────────┤
│   CONTENT ZONE       │
│   headings/cards/    │
│   characters         │
├──────────────────────┤
│ y≈1490 last subtitle │ ← max width 840px, 120px side margins
│ below      EMPTY     │ ← app buttons/captions overlap here
└──────────────────────┘
```

### ⚠ The cam() zoom trap — the most expensive lesson in production

Written coordinates ≠ on-screen positions, because zoom pulls everything toward (cx, cy):

```
actual = cy + (val − cy) × zoom
```

Real example: a heading at y=300 inside cam(cy=1060, z=1.13) → on screen `1060 + (300−1060)×1.13 ≈ y 200` — **silently floating into the top forbidden zone mid-scene**

How to stay safe:
1. **Scrub the scene live in `preview.html` first** — free and instant, no render at all: drag through the timeline and watch headings/cards while the camera zooms. Most collisions are visible here in seconds
2. Render stills of every scene **before** any real render — `npm run stills -- t1,t2,...`. Where stills show layout, the **motion strip** shows motion: `npm run strip -- 5` renders 21 consecutive frames around t=5 (±10 frames on the 30fps grid, `npm run strip -- 5,15` widens the radius) into `strips/` with a tiled `strip-t5.000.jpg` overview — use it to debug transitions, reveals, mouth sync, and camera moves without rendering video
3. Overlay a red line at y=250 and yellow at y=1570 on the contact sheet and scan by eye (or inspect each still)
4. After any fix, re-check ALL stills, not just the fixed spot — moving one element affects others in the same scene

## 8.5 Layout algebra — measure first, then place by relationship

Hand-tuned pixel coordinates are the slowest part of scene authoring and the first thing a camera move breaks. The layout solvers in core/layout.js turn measured sizes into placed boxes: `arrangeRow`/`arrangeGrid` for groups (centered, gap-exact, mixed heights aligned deliberately), `nextTo` to attach a label to an already-placed element, `alignTo` to align inside any frame. Measure text first with `measureTXTWidth`/`blockTXT`, pass the sizes in, draw at the returned boxes — positions stay correct when content changes length, and the same boxes feed `circumscribe`/`focusOn` when you need attention devices on the group.

## 9. Subtitles — fully automatic, nothing to do

The runtime handles everything: Thai word-breaking via Intl.Segmenter, balanced wrapping up to 4 rows, font shrink 52→40px, max width 840px, and a tighter text stroke for legibility. To check which lines overflow: `npm run check-subs` — needs `talk.js`; prints the widest lines, exits with code 2 if any line still overflows the 840px frame.

## 10. Battle-tested scene patterns from production

| Goal | Pattern |
|---|---|
| Cold open 0–3 s | back-turned character + big pop hook text + rim light |
| Two-character dialogue | x positions ~450px apart, right one `flip: true` + mouthFor with separate spk |
| Documents/news beats | character shrinks, cards appear one by one via `o.i` |
| Closing | slow zoom-in + two lines of big text + darkening tint |

Full implementations: `template/story/style.js` (compact examples) and `examples/legacy/jensen-legend/style-v4.js` (19 real scenes)

## 11. Motion curves — making reveals feel premium

The runtime ships deterministic pure functions of progress `p` (0..1) — same input, same output, safe for parallel chunk rendering:

| curve | feel | use for |
|---|---|---|
| `ease(p)` | cubic ease-out, never overshoots | alpha/fades (default) |
| `easeInOut(p)` | symmetric gentle ramp | camera moves, continuous motion |
| `easeBack(p)` | slight overshoot (~1.1) then settle | snappy pop-ins |
| `easeElastic(p)` | rubber-band wobble | playful beats (sparingly) |
| `springy(p, stiffness, damping)` | exact damped-spring physics (~20% overshoot at defaults 170/12) | cards, headings, anything that should feel physical |
| `customEase(x1,y1,x2,y2)` | compiled Bézier lookup table, endpoints exact | job-specific curves; numeric control points only |
| `smoothSig(p, inflection)` | sigmoid smoothstep, tunable mid sharpness | gentle symmetric moves |
| `thereAndBack(p)` / `thereAndBackPause(p)` | 0→1→0 pulse (pause version dwells at 1) | attention emphasis that must restore state |
| `lingering(p)` | linear ramp done by 0.8, then hold | arrive-early settle |
| `expDecay(p, halfLife)` | asymptotic physics settle | fast drops with a natural finish |
| `easeWiggle(p, wiggles)` | **signed** oscillation, zero at both ends | rotation/offset multiplier — never alpha/scale |
| `squishRate(fn, a, b)` | compose an ease into a sub-window | multi-phase motion within one progress |

Group timing and loop helpers (same purity rules — derive everything from t):

| helper | behavior | use for |
|---|---|---|
| `staggerT(i,n,{from,mode,span,gap,ease,seed})` | normalized `{start,dur}` window per item — from: start/end/center/edges/random (seeded), window mode finishes the last item exactly at window end, fixed mode uses absolute gaps | waterfall entries, chip rows, card cascades |
| `staggerP(p,i,n,opts)` | item progress 0..1 inside the group — 0 before, pinned 1 after, never re-animates | the direct consumer of staggerT |
| `wrapT/loopP/yoyoP` | negative-safe wrap, sawtooth loop, ping-pong triangle | ambient loops with exact cycle boundaries |
| `repeatP(t,period,delay)` | loop that pins at 1 during a post-cycle delay | loops that breathe — act, rest, act |
| `wigglePose(prog,{rot,dx})` | signed wiggle offsets, zero at both ends | playful emphasis transforms (apply around the pivot) |
| `waterfallT(i,n,{shrink,span})` | cascade timing, geometrically shrinking gaps, last item ends exactly at window end | word/chip cascades — binary appear, never fade |
| `nudge(p)` | slow-fast-slow slide easing (10/65/25 distance over 20/18/62 time) | sliding a composition aside to open space |
| `zoomSwap(p,{zoom,enter,blur})` | matched scale/blur/alpha handoff pair `{outK,outA,outB,inK,inA,inB}` | swapping headline text in place without cutting |

Rules of thumb:

- **scale/position** may overshoot → spring/back curves are safe there
- **alpha** must never exceed 1 → keep `ease()` for opacity
- cards (`nameCard`/`newsCard`/`emailCard`) and `pop()` already use `springy` internally for scale — you get the premium bounce for free; reach for the primitives when animating your own elements:

```js
const sp = springy(rv(o, 4, 2));   // physical pop-in tied to line 4
g.save(); g.translate(x, y); g.scale(sp, sp); g.globalAlpha = ease(rv(o, 4, 2));
// draw your element…
g.restore();
```

### Impact choreography — shake, stamp, breath

Three small helpers give hits physical weight. All pure functions of `t`:

```js
const sh = shakeAmp(o.t, hitT, 14);          // {x,y} px — decaying 6-step shake over ~0.21 s after hitT
// …apply as g.translate(sh.x, sh.y) inside your camera/scene transform

const st = stampIn(o.t, stampT, { rot: .12 }); // {k, alpha, rot} — scale 2.3→1 slam, rot settles to 0
// draw the stamped element at k/alpha/rot around its pivot

const br = breath(o.t);                       // 1±.015 scale — idle life for static elements; opts {rate, amt, phase}
```

`hitT`/`stampT` are absolute seconds — derive them from line times (`L[n].t0`) or word times (`wordT`), never wall clock.

## 12. Name collisions when copying code

Runtime files are IIFE-wrapped and expose their public API through `window`/`globalThis` (`W`, `H`, `g`, `ease`, `springy`, `personTH`, `skyStops`, `rv`, …). They do **not** create top-level lexical bindings, so copied legacy code that declares `const srnd` or `const mixHex` no longer throws a cross-script redeclaration `SyntaxError`.

That does not make shadowing safe: a local `const ease`, `const srnd`, or `const personTH` in `style.js` wins inside that file and can silently change which implementation your scene uses. When copying old production code, remove duplicate helper declarations unless the copy intentionally overrides the runtime helper. Prefer the shared implementations in `core/base.js` and the optional modules.

## 13. Keyword-beat reveals: rvw()

`rv(o, n)` starts every reveal at line start. When the line carries word timing (see
dialogue-audio §6b), `rvw(o, n, needle)` starts the reveal at the moment the keyword is SPOKEN:

```
const p = rvw(o, 4, '42');         // pops exactly on the spoken figure
if (p > 0) statCard(ctx, easeBack(p));
```

Fallback contract: missing word timing or an unmatched needle degrades to `rv(o, n)` exactly —
scenes never break, they just become line-granular. Needles match with substring tolerance both
directions (Thai subword chunks); repeated words hit the first occurrence. `wordT(ln, needle)`
returns the absolute seconds for custom logic.
## 14. Hand-drawn sketch annotations

`features/sketch.js` gives five drop-in primitives — conversions are one-line changes:

```
// before: plain card frame          // after: hand-drawn frame
g.strokeRect(x, y, w, h);            sketchRect(x, y, w, h, {seed: 901});
// bar chart bar edge                 sketchLine(x, yBase, x, yTop, {seed: 940 + i});
// map route                          sketchArrow(x1, y1, x2, y2, {seed: 970, rough: 1.4});
// number emphasis                    sketchCircle(cx, cy, r, {seed: 988, boil: 3, t});
```

Options: `rough` (1 = subtle hand shake), `bow` (line warp), `boil` (frames per redraw — squigglevision,
pure function of t, chunk-safe but costs bitrate). **Seed law:** derive from the shape's role
(`9000 + sceneIdx*37 + shapeIdx`), never the frame — frame-derived seeds break parallel chunks.
Technique adopted from rough.js; dense fills deliberately excluded (compression shimmer).

## 15. Ink strokes — variable-width lines with write-on

`core/ink.js` draws pen/brush strokes — the sibling of the pencil sketch layer. Where sketch lines are
fixed-width with jitter, ink strokes carry **pressure**: width swells and thins along the line,
ends taper to a point like a lifted pen, and the whole stroke can write itself on progressively.

```
inkPath(pts, p, { size: 14, color: '#3A2A1A', taperEnd: 60, seed: 9100 + sceneIdx });
// pts: polyline [[x, y], …] in px · p: arc-length fraction drawn — drive with rv(o, n)
```

Options: `size` base diameter px (16) · `thinning` pressure influence 0..1 (.5; 0 = uniform width) ·
`taperStart`/`taperEnd` taper distance in px (0 = round cap) · `noiseAmp`/`noiseFreq` — pressure is a
**seeded noise field** along the running length, not input velocity: organic wobble that stays a pure
function of geometry, so parallel chunks stitch exactly. Same seed law as sketch — derive from the shape's role.
`inkPts(pts, opts)` returns the outline polygon itself when you need to fill/clip/compose it by hand.

✅ ink annotations on archive paper (circles around evidence, struck-through lines, handwritten arrows),
brush-style title strokes, write-on underlines beneath key phrases, pen-and-ink map marginalia
❌ dense scribble fills, replacing the pencil sketch layer (different voice — keep both), very thick strokes
around sharp corners (the outline self-intersects — best-guess geometry, same as the reference technique)


## 15b. Papercraft surfaces — grain, stitches, and stop-motion (core/paper.js)

Three pieces make the handmade paper-diorama look.

**Fiber grain** — bake once, overlay everywhere:

```js
SHAPE(pts, '#c4d1f5');              // flat color first
const tex = paperTex('felt');           // or 'paper' — subtler
if (tex) { PATH(pts); g.fillStyle = tex; g.fill(); }   // grain overlay
```

The pattern is null without a DOM (unit tests) — always guard with `if (tex)`. Bake is deterministic and chunk-safe; do not re-bake per frame (`paperTex` caches per kind, call it freely).

**Measured multiline labels** — `blockTXT` sizes explicit rows together, chooses extra line spacing for Thai/Lao/Khmer/Myanmar marks, and centers the block vertically. `paperCard` measures the same text first and builds a stitched paper frame around it:

```js
blockTXT('BUDGET\\nAPPROVED', 540, 520, 500, 48, ink); // y is the block's vertical center
paperCard('MINISTER OF\\nHOLES', 540, 700, { maxW: 360, rot: -.02 });
```

`measureTXTBlock` returns the selected size, widest row, line height, total height, and a `fits` flag without drawing. `maxW` is the preferred text width; if content still exceeds it at `minSize`, `paperCard` expands to keep the text visible rather than clipping it.

**Stitched seams** — dashed thread inset along any polygon:

```js
stitchPath(pts, { inset: 12, color: '#eef3ff', dash: 11, gap: 9, w: 2.5 });
```

`stitchPts(pts, {inset})` is the pure geometry if you need the seam polyline itself. Miter is clamped so sharp corners cannot spike; open polylines pass `close: false` and offset to the left of travel.

**Stepped stop-motion** — poses snap on a grid, camera stays smooth:

```js
const tq = stepT(o.t);                       // default 10 poses/s
puppetTilt = Math.sin(tq * 2) * .05;         // absolute pose in tq — never += state
const jf = stepFrame(o.t);                   // integer grid index
tilt += (srnd('jitter.' + jf) - .5) * .04;   // keyed per-step jitter, chunk-safe
```

Everything except the camera evaluates at the quantized time; the camera alone uses raw `o.t`. Poses must be absolute functions of tq — accumulated `+=` drift breaks parallel chunks.

## 15c. Old-screen frame treatments + editorial devices

**Frame treatments** (`features/atmosphere.js` — draw outside `cam()`, after scene content, before/with grain):

```js
scanlines(.1);      // horizontal CRT-style darkening bands
halftone(.28);      // 45-degree dot screen multiplied over the frame
liftedBlacks(.07);  // screen-blended wash so black never reaches zero (film-print feel)
```

`fringe(draw, dx, alpha)` adds RGB chromatic fringe around ONE object — the draw callback runs three times and receives `'red'`, `'cyan'`, or `null`; tint with the channel color when set. Use sparingly on headlines or hero props — it triples the object's draw cost:

```js
fringe(ch => { g.fillStyle = ch === 'red' ? '#F02828' : ch === 'cyan' ? '#00BEFF' : ink; TXT('พาดหัว', x, y, 120, g.fillStyle); });
```

**Editorial devices** (`features/editorial.js`) — hook lines and key-phrase emphasis, both pure functions of a progress you derive from `t`:

```js
typeBold('เมื่อไรสงครามเริ่ม', W/2, 700, clamp01((t - sc.t0) / .9), { size: 150 });  // typed grapheme by grapheme, Thai-safe
selHL('24 กุมภาพันธ์ 2022', W/2, 900, clamp01((t - sc.t0 - .4) / .5));              // selection-box sweep with handles
```

**Keyword captions** — `kw(t, lineIdx, picks, o)` shows only 1-3 keywords of a line instead of full subtitles; each pops in when actually spoken (word-timing driven, even-spacing fallback). Upper-middle zone by default (`y: 520`). Never run full subtitles and keyword captions for the same line.

**Embed typography** — `kwEmbed(t, lineIdx, picks, o)` promotes a keyword out of the narration into visual type: large (default 110px), gold (the karaoke-active `#ffd166`, linking the two vocabularies), upper zone (`y: 400`), appearing exactly when spoken with a springy pop, holding a breath past the line end, then fading. Unlike `kw`, embed **coexists** with the rail subtitle — the rail carries readability, the embed carries emphasis. This is the caption classification model: every word is `rail` (default — ordinary subtitle text), `drop` (filler the author leaves unpromoted), or `embed` (the rare promoted keyword). Scarcity is the doctrine: at most one embed beat at a time, spaced at least a spoken beat apart — validate declared hit times with `embedGapsOK(times, minGap)` before publishing. Never a laundry list; 1-2 picks per line at most.

## 15d. Multiplane depth — parallax layers, baked stills, and depth of field (features/depth.js)

Flat 2D reads cinematic when layers at different depths move differently. Author every layer in reference-camera screen pixels, assign each a depth Z (Z0 = 10 is the character plane — smaller Z is closer), and drive one camera state per scene:

```js
const cs = planeKeys([[0, 0, 0, 0, 0], [4, 0, -30, 2.2, 0]], st, .8);  // keys [lt, x, y, z, rot] + handheld .8
plane(cs, 16, () => farHills());      // far: barely moves
plane(cs, 10, () => hero());          // character plane
plane(cs, 6,  () => nearBranches());  // near: sweeps past on a dolly
```

- Push `z` up over time for a dolly-in; `planePt(cs, x, y, Z)` projects authored points to screen for pinned overlays.
- `handheld(lt, amt)` returns `{dx, dy, dr}` offsets — add into any camera pose, not just depth scenes.

**Bake static layers** — complex still backgrounds cost once per process, not per frame:

```js
const bg = bakeLayer('ep1.s3.hills', () => { skyStops(...); hillsLayer(...); SHAPE(pts, '#2A1E16'); }, { m: 150, blur: 3, haze: ['#8899aa', .25] });
// per frame: plane(cs, 16, () => drawBaked(bg));
```

The bake callback runs inside `withCtx()` — every core primitive (`SHAPE`/`TXT`/`CIRC`/...) and feature helper targets the bake canvas automatically, exactly as if painting the main canvas. Use the passed-in context argument only for raw state operations (`save`/`translate`/`clip`).

`haze` tints only drawn pixels toward the fog color (flat alpha or vertical stops) — atmospheric depth as a mechanic, matching the color-mixing rule. `blur` is depth of field, paid once at bake. Memory is real (4-17 MB per layer depending on `q`/`m`) — bake only truly static content, keep anything moving in dynamic draws, and never close over `t` in the bake callback.

**IK posing** — `ikSolve(ox, oy, tx, ty, l1, l2, bend)` returns `{a1, a2, reach}`: pin a hand to a cup or a foot to the ground, then read the joint angles back. Angles are radians from the +y (down) axis; `bend` ±1 picks the elbow/knee side.

## 16. Scene transitions — cut-covering dips and flashes

Scenes hard-cut by default. `defineTransitions()` (features/transitions.js, always loaded)
adds full-screen covers centered on a scene boundary — no second scene render, so they are
cheap and stay deterministic. Declare once in style.js next to `defineScenes()`; keys are
the **first line index of the incoming scene** (the same numbers that appear in the SC table):

```js
defineTransitions({
  12: { type: 'ink' },               // sepia dip, .36 s window, peak alpha .92
  30: { type: 'flash', dur: .2 },    // white peak .85 over .2 s
});
```

| type | look | defaults |
|---|---|---|
| `ink` | sepia `rgb(96,74,48)` dip — aged-paper blink at the cut | dur .36 s, peak .92 |
| `flash` | white peak | dur .25 s, peak .85 |

Options per boundary: `dur` (seconds, centered on the cut), `peak` (max alpha 0..1),
`color` (`'r,g,b'` override). The envelope is a smooth 0→peak→0 sine — zero at both window
edges, so nothing ever looks half-covered. The overlay registers at order 90, after every
scene overlay including subtitles; the footnote still draws on top.

✅ punctuation cuts — a chapter change, a time skip, a reveal sting ❌ covering every cut
(every boundary dipped reads as a stylistic tic — pick the moments that matter)


## Camera tours (world-anchored movement)

`cam()` zooms one static anchor per scene. When the camera must *travel* —
district to district, no hard cuts — use the kernel tour primitives instead:

- **`camAt(wx, wy, z, fn, {ax, ay, dx, dy})`** — pins world point `(wx, wy)`
  under the screen anchor at zoom `z`. No scene object needed.
- **`mixPose(a, b, p)`** — pure lerp of `{x, y, z}` poses.

The pattern: compute poses for each stop (for map stories, `mapRegion` gives
`cx/cy/span` to derive them), find the current segment from `o.t`, blend with
`mixPose(a, b, easeInOut(clamp01((t - start) / dur)))`, then draw inside
`camAt(pose.x, pose.y, pose.z, fn)`. Add life by feeding small sinusoid offsets
into `dx/dy` and a slow breathing term into `z` — all pure functions of `t`,
so parallel chunks still stitch exactly.

**Keyframe tracks and arc-length paths** — `track(keys)` compiles keyframes into a pure evaluator: keys anchor through `atLine(lineIdx, frac)` / `atWord(lineIdx, word)` — talk.js stays the only timing truth, hand-authored absolute seconds are forbidden by design. Endpoint-clamped, per-segment `ease`, values interpolate as numbers, arrays, or explicit objects. `arcPath(pts)` compiles polylines (or sampled cubics via `cubicPoly`) into arc-length-parameterized paths — `pointAt(p)` is uniform in LENGTH so cameras, props, and particles move at constant speed without ease correction; `tangentAt` orients them along the path; `slicePts` cuts sub-paths for write-on reveals. Both are core-layer pure functions — compile once at scene setup, evaluate at any t.

 Guide: writing scenes in style.js

`story/style.js` is the main scene file rewritten per project — the `core/` + `features/` runtime already contains all machinery. **Never edit core/ or features/** (if you need extra props/backgrounds, copy them from `examples/legacy/jensen-legend/style-v4.js` into your `story/style.js`)

## 1. File anatomy — configuration and scenes

```js
const CH = { ... };            // mascot/presenter character definitions
defineCharacters(CH);          // explicit runtime registration
function scXxx(o) { ... }      // one function per scene
defineScenes([[3, scOpening], [Infinity, scXxx]]);
setFootnote('...');            // faint fine print at y≈268 (empty = hidden)
```

`defineCharacters()`, `defineScenes()`, `definePeople()`, `defineSourceChips()`, and `setFootnote()` are the public story-configuration API. Registration is explicit in new projects. Legacy `CH`/`SC`/`PCH` globals are still adopted as a compatibility fallback, but new work should use the registration functions directly.

## 2. The SC table — wiring scenes to the script

```js
defineScenes([[3, scOpening], [8, scTalk], [Infinity, scClosing]]);
```

Read as: **scOpening covers lines 0–2, scTalk covers 3–7, scClosing covers 8–end**
(each number is "the first line of the NEXT scene" — always end with Infinity)

Rows must be sorted by increasing line number and end with `Infinity`; `defineScenes()` validates this loudly instead of letting a misordered table render the wrong scene.

Scenes are not defined in seconds — **they bind to dialogue lines**, because line timing shifts with the real audio. Speed up the tempo and scenes shrink automatically. This is why the whole system rescales from a single parameter.

## 3. The `o` object each scene receives

| Field | Meaning | Typical use |
|---|---|---|
| `o.t` | current time (seconds) | continuous animation, e.g. `blink: (o.t % 3.4) < .12` |
| `o.p` | scene progress 0→1 | zoom/reveals, e.g. `pop(..., Math.min(1, o.p * 2))` |
| `o.i` | current dialogue line index | progressive reveals: `if (o.i >= 2) TXT(...)` |
| `o.lp` | progress within the line 0→1 | fading chips/cards with the speech |
| `o.line` | current line {spk, txt, t0, dur} | checking who speaks |
| `o.em` | audio envelope right now 0..1 — **0 in the gaps between lines** | used via mouthFor(); rarely touched directly |
| `o.st` | seconds since the current scene started | scene-local timing that survives line-count edits |
| `o.sd` | current scene duration in seconds | progress = `o.st / o.sd` when you need it |

**Reveals that must not re-animate:** `rv(o, n, r)` returns 0 before line `n`, ramps 0→1 during it, and stays 1 after. Use it for anything that appears at a line — feeding `o.lp` directly restarts the animation every time the narration advances.

```js
if (rv(o, 6, 3)) quoteCard(lines, rv(o, 6, 3), 560);   // appears at line 6, then stays
```

## 4. cam() — the camera (wraps background + characters)

```js
cam(o, { z0: 1.05, z1: 1.13, x0: 0, x1: 0, cy: 1000, cx: 540,
         punch: .02, punchDur: .55, driftX: 5, driftY: 4, phase: 0 }, () => {
  // draw background + characters inside here
});
```

- `z0→z1` slow zoom-in across the scene (1.04–1.14 is the production range — don't exceed it)
- `punch` a zoom kick at each new line — keeps the frame alive as the narrator moves between sentences
- `driftX/Y` slow floating so the frame never feels frozen
- `cy` the zoom center — **critical for safe zones, see below**
- Place text/cards **outside** cam if you don't want them moving with the camera

## 5. person() — characters

```js
person('host', { x: 540, y: 1600, scale: 1, t: o.t,
  look: 1,              // facing direction -1..1
  flip: false,          // mirror horizontally (for two characters facing each other)
  back: false,          // back turned (cold opens)
  blink: (o.t % 3.4) < .12,
  mood: 'neutral',      // neutral smile worry hurt tense resolute
  mouth: mouthFor('H', o),   // mouth moves only when spk matches this letter
  pose: 'idle',         // idle fold point open (or arms: [[a,b],[a,b]] for custom angles)
  walk: false, sit: false });
rim(540, 1600, 1, 1, 'rgba(118,185,0,.4)');   // rim light — separates character from dark backgrounds
```

Character definitions are plain objects registered with `defineCharacters()` — key fields: `hs` hairstyle (`jensen|swoop|bob|blonde|longF|pony|none`), clothing `jacket|suit+tie|blazer|dress+floral`, extras `glasses lashes earring ghost bw young` — plus opt-in craft details `blush` (cheek color hex, or `true` for default pink) and `glint` (eye highlight in all moods, not just shocked); both also work in `definePeople()` for `personTH()`

### The lip sync lesson (paid for in production)

`mouthFor('H', o)` returns 0 while anyone else speaks — pass `mouth: o.em` directly and **every character chews along with the narrator**, which looks wrong instantly. Always use mouthFor, and the letter must match spk in dialogue.txt.

## 6. Feature vocabulary already loaded

`index.html` and `preview.html` load the full runtime vocabulary; nothing needs script-tag
surgery. "Optional" means use is opt-in in story code, not that modules must be enabled.
`atmosphere.js` and `people.js` were extracted from the real production in
`examples/legacy/thai-origins/` — read that example's README for the full story.
`sketch.js` (hand-drawn annotations — see §14) arrived in 0.5.0; `globe.js` and `tree.js`
are self-contained visual systems added in 0.6.0; `map.js`
(data-driven regional maps — see [04-maps.md](04-maps.md)) arrived in 0.7.0. The 0.8.0
editorial layer adds `features/photo.js` and `features/transitions.js`, plus the always-loaded
core helpers `core/ink.js` and `core/sfx.js`. 0.9.0 adds the papercraft/editorial/depth layer:
`core/paper.js` (§15b), `features/props.js` (§15b), `features/editorial.js` (§15c), and
`features/depth.js` (§15d).

**`features/atmosphere.js`** — atmosphere & nature: `skyStops()` multi-stop skies, `hillsLayer()` /
`treeMass()` / `cloudsDusk()` / `birdsFlock()` for living horizons, `waterBody()` +
`ripples()` + `lightReflection()` for water, `smokeColumn()` / `motes()` / `starField()`
for air. Frame treatments: `captionScrim()` inside the scene (before subtitles), then `screenVig()` outside `cam()`, then `grainLayer()` last
(always draw them last, in that order; see the aiyu-cinematic skill). See the module
header for copy-paste recipes.

**`features/people.js`** — `personTH()` as an alternative to the runtime's `person()`:

```js
personTH('merchant', { x: 540, y: 1560, scale: 1, t: o.t,
  walk: true,       // boolean — stride position is (t*walkSpeed+phase)%1; .25 = max leg spread
  walkSpeed: 1, look: 1, blink: (o.t % 3.4) < .12, mood: 'neutral' });
```

Choose per project: `person()` mascot proportions suit presenter/news formats
(jensen-legend); `personTH()` realistic proportions suit historical/cinematic stories
(thai-origins). They can even mix in one film.

**`features/globe.js`** — `dotGlobe()` dot-matrix globe with real lat/lon coordinates,
`globeArc()` great-circle arcs, `globeMark()` silhouette-culled markers — for stories that
span countries. **`features/tree.js`** — `treeDiagram()` tidy tree diagrams with
overlap-free auto layout — for lineage/succession/branching stories.

**`features/map.js`** — `defineMap()` configures geodata, projection, palette and a
place-name gazetteer; `mapBase()` paints the layered base (ocean → land → relief →
rivers → borders → labels) with per-layer toggles; `focusCam()` geo-anchors the camera;
`flowPath()` / `organicBlob()` / `cityMark()` are the moving actors; atlas regions/routes,
`morphRegion()` territory morphing, and `mapImage()` raster basemaps cover larger geographic
narratives. Full guide: [04-maps.md](04-maps.md).

**`features/photo.js`** — photographic evidence vocabulary: `photoFullscreen()` Ken Burns
beats, `photoCard()` polaroid evidence cards, and `leaderLine()` connectors. The story owns
image loading. Guide: [03-cinematic.md](03-cinematic.md).

**`features/transitions.js`** — `defineTransitions()` full-screen cut covers (`ink` sepia
dips and `flash` peaks) keyed to incoming scene line indexes. Guide: §16 below.

**`core/ink.js`** — variable-width ink outlines and write-on strokes (`inkPts()`/`inkPath()`),
deterministic through seeded pressure noise. Guide: §15 below.

**`core/sfx.js`** — offline sound-effect declarations (`sfxCue()`/`sfxWord()`) keyed to
dialogue lines/words; nothing plays during render. Build with `npm run sfx` before mux.
Guide: [02-dialogue-audio.md](02-dialogue-audio.md).

**`core/paper.js`** — papercraft grain textures and stitch seams; **`features/props.js`** —
paper-cutout props (`puff`/`bulbs`/`fenceRun`/`parcel`). Guide: §15b below.

**`features/editorial.js`** — type-in headlines and selection-highlight sweeps.
Guide: §15c below.

**`features/indication.js`** — attention indication devices: `indicate` pulsing frames,
`circumscribe` write-on loops around document words/numbers, `focusOn` converging spotlights,
`flash` radiating bursts, `passingFlash` highlighter sweeps. All pure functions of a progress
argument derived from t, all brief — emphasis that leaves nothing behind. Use one at a time;
never permanent markup. Pair with `wigglePose` (signed offsets, `core/motion.js`) for the
target itself, or scale it with `1 + 0.08 * thereAndBack(prog)`.

**`features/depth.js`** — multiplane parallax layers, baked stills with haze/depth-of-field.
Guide: §15d below.

> Deep dives: [03-cinematic.md](03-cinematic.md) for humans/backgrounds/water/frame treatments, [04-maps.md](04-maps.md) for the animated map system, [06-globe.md](06-globe.md) for the globe, [07-trees.md](07-trees.md) for tree diagrams.

**Hard-won production rules** (also in the module comments):

- Depth comes from **color mixing toward the horizon color** (`mixHex`), never from
  lowering alpha — alpha-faded objects read as ghosts
- Never use `Math.random()` in scenes — use `srnd()` with semantic string keys or stable seeds,
  or frames flicker and chunk-parallel rendering breaks
- Clouds must be wide flat overlapping strips; round shaded discs read as UFOs
- Large text/props should be sized in explicit pixels — relative sizing surprises at scale

## 7. What the runtime already gives you

**Drawing primitives:** `TXT fitTXT measureTXTWidth measureTXTBlock blockTXT RRECT CIRC LIMB LINE SHAPE PATH` · **scenery/effects:** `wall floorY win glow city stars lamp rain circuitField rim vig tint zoom cam` · **cards/props:** `paperCard nameCard newsCard emailCard quoteCard pop chip chartCard` · **systems:** `subs sourceChips footnote mouthFor shot render`

**Helpers:** `srnd(seed)` seeded value in [0,1) — number or semantic dotted string key (`srnd(5) === srnd('5')`); prefer keys like `motes.${seed}.${i}.x` over seed arithmetic · `noise2(x, y)` smooth field, about -1..1 · `mixHex(a, b, p)` and `hexA(hex, a)` take `#rrggbb` only and throw on anything else · `clamp01(v)` · `lerp(a, b, p)`

Special-purpose props built in production (paperSheet, wallClock, routeCurve, cargoShip, serverRack, gpuChip, photoCard, docBadge, doorLight + 12 backgrounds like bgHQ/bgOffice) — copy them from `examples/legacy/jensen-legend/style-v4.js` as needed.

## 8. Safe zones — the rules that make videos readable on phones

<a id="safe-zone"></a>

```
┌──────────────────────┐
│ 0–260 px   EMPTY     │ ← status bar/app icons (footnote sits at y≈268)
│ y≈300/354  source    │
│            chips     │
├──────────────────────┤
│   CONTENT ZONE       │
│   headings/cards/    │
│   characters         │
├──────────────────────┤
│ y≈1490 last subtitle │ ← max width 840px, 120px side margins
│ below      EMPTY     │ ← app buttons/captions overlap here
└──────────────────────┘
```

### ⚠ The cam() zoom trap — the most expensive lesson in production

Written coordinates ≠ on-screen positions, because zoom pulls everything toward (cx, cy):

```
actual = cy + (val − cy) × zoom
```

Real example: a heading at y=300 inside cam(cy=1060, z=1.13) → on screen `1060 + (300−1060)×1.13 ≈ y 200` — **silently floating into the top forbidden zone mid-scene**

How to stay safe:
1. **Scrub the scene live in `preview.html` first** — free and instant, no render at all: drag through the timeline and watch headings/cards while the camera zooms. Most collisions are visible here in seconds
2. Render stills of every scene **before** any real render — `npm run stills -- t1,t2,...`. Where stills show layout, the **motion strip** shows motion: `npm run strip -- 5` renders 21 consecutive frames around t=5 (±10 frames on the 30fps grid, `npm run strip -- 5,15` widens the radius) into `strips/` with a tiled `strip-t5.000.jpg` overview — use it to debug transitions, reveals, mouth sync, and camera moves without rendering video
3. Overlay a red line at y=250 and yellow at y=1570 on the contact sheet and scan by eye (or inspect each still)
4. After any fix, re-check ALL stills, not just the fixed spot — moving one element affects others in the same scene

## 8.5 Layout algebra — measure first, then place by relationship

 Guide: writing scenes in style.js

`story/style.js` is the main scene file rewritten per project — the `core/` + `features/` runtime already contains all machinery. **Never edit core/ or features/** (if you need extra props/backgrounds, copy them from `examples/legacy/jensen-legend/style-v4.js` into your `story/style.js`)

## 1. File anatomy — configuration and scenes

```js
const CH = { ... };            // mascot/presenter character definitions
defineCharacters(CH);          // explicit runtime registration
function scXxx(o) { ... }      // one function per scene
defineScenes([[3, scOpening], [Infinity, scXxx]]);
setFootnote('...');            // faint fine print at y≈268 (empty = hidden)
```

`defineCharacters()`, `defineScenes()`, `definePeople()`, `defineSourceChips()`, and `setFootnote()` are the public story-configuration API. Registration is explicit in new projects. Legacy `CH`/`SC`/`PCH` globals are still adopted as a compatibility fallback, but new work should use the registration functions directly.

## 2. The SC table — wiring scenes to the script

```js
defineScenes([[3, scOpening], [8, scTalk], [Infinity, scClosing]]);
```

Read as: **scOpening covers lines 0–2, scTalk covers 3–7, scClosing covers 8–end**
(each number is "the first line of the NEXT scene" — always end with Infinity)

Rows must be sorted by increasing line number and end with `Infinity`; `defineScenes()` validates this loudly instead of letting a misordered table render the wrong scene.

Scenes are not defined in seconds — **they bind to dialogue lines**, because line timing shifts with the real audio. Speed up the tempo and scenes shrink automatically. This is why the whole system rescales from a single parameter.

## 3. The `o` object each scene receives

| Field | Meaning | Typical use |
|---|---|---|
| `o.t` | current time (seconds) | continuous animation, e.g. `blink: (o.t % 3.4) < .12` |
| `o.p` | scene progress 0→1 | zoom/reveals, e.g. `pop(..., Math.min(1, o.p * 2))` |
| `o.i` | current dialogue line index | progressive reveals: `if (o.i >= 2) TXT(...)` |
| `o.lp` | progress within the line 0→1 | fading chips/cards with the speech |
| `o.line` | current line {spk, txt, t0, dur} | checking who speaks |
| `o.em` | audio envelope right now 0..1 — **0 in the gaps between lines** | used via mouthFor(); rarely touched directly |
| `o.st` | seconds since the current scene started | scene-local timing that survives line-count edits |
| `o.sd` | current scene duration in seconds | progress = `o.st / o.sd` when you need it |

**Reveals that must not re-animate:** `rv(o, n, r)` returns 0 before line `n`, ramps 0→1 during it, and stays 1 after. Use it for anything that appears at a line — feeding `o.lp` directly restarts the animation every time the narration advances.

```js
if (rv(o, 6, 3)) quoteCard(lines, rv(o, 6, 3), 560);   // appears at line 6, then stays
```

## 4. cam() — the camera (wraps background + characters)

```js
cam(o, { z0: 1.05, z1: 1.13, x0: 0, x1: 0, cy: 1000, cx: 540,
         punch: .02, punchDur: .55, driftX: 5, driftY: 4, phase: 0 }, () => {
  // draw background + characters inside here
});
```

- `z0→z1` slow zoom-in across the scene (1.04–1.14 is the production range — don't exceed it)
- `punch` a zoom kick at each new line — keeps the frame alive as the narrator moves between sentences
- `driftX/Y` slow floating so the frame never feels frozen
- `cy` the zoom center — **critical for safe zones, see below**
- Place text/cards **outside** cam if you don't want them moving with the camera

## 5. person() — characters

```js
person('host', { x: 540, y: 1600, scale: 1, t: o.t,
  look: 1,              // facing direction -1..1
  flip: false,          // mirror horizontally (for two characters facing each other)
  back: false,          // back turned (cold opens)
  blink: (o.t % 3.4) < .12,
  mood: 'neutral',      // neutral smile worry hurt tense resolute
  mouth: mouthFor('H', o),   // mouth moves only when spk matches this letter
  pose: 'idle',         // idle fold point open (or arms: [[a,b],[a,b]] for custom angles)
  walk: false, sit: false });
rim(540, 1600, 1, 1, 'rgba(118,185,0,.4)');   // rim light — separates character from dark backgrounds
```

Character definitions are plain objects registered with `defineCharacters()` — key fields: `hs` hairstyle (`jensen|swoop|bob|blonde|longF|pony|none`), clothing `jacket|suit+tie|blazer|dress+floral`, extras `glasses lashes earring ghost bw young` — plus opt-in craft details `blush` (cheek color hex, or `true` for default pink) and `glint` (eye highlight in all moods, not just shocked); both also work in `definePeople()` for `personTH()`

### The lip sync lesson (paid for in production)

`mouthFor('H', o)` returns 0 while anyone else speaks — pass `mouth: o.em` directly and **every character chews along with the narrator**, which looks wrong instantly. Always use mouthFor, and the letter must match spk in dialogue.txt.

## 6. Feature vocabulary already loaded

`index.html` and `preview.html` load the full runtime vocabulary; nothing needs script-tag
surgery. "Optional" means use is opt-in in story code, not that modules must be enabled.
`atmosphere.js` and `people.js` were extracted from the real production in
`examples/legacy/thai-origins/` — read that example's README for the full story.
`sketch.js` (hand-drawn annotations — see §14) arrived in 0.5.0; `globe.js` and `tree.js`
are self-contained visual systems added in 0.6.0; `map.js`
(data-driven regional maps — see [04-maps.md](04-maps.md)) arrived in 0.7.0. The 0.8.0
editorial layer adds `features/photo.js` and `features/transitions.js`, plus the always-loaded
core helpers `core/ink.js` and `core/sfx.js`. 0.9.0 adds the papercraft/editorial/depth layer:
`core/paper.js` (§15b), `features/props.js` (§15b), `features/editorial.js` (§15c), and
`features/depth.js` (§15d).

**`features/atmosphere.js`** — atmosphere & nature: `skyStops()` multi-stop skies, `hillsLayer()` /
`treeMass()` / `cloudsDusk()` / `birdsFlock()` for living horizons, `waterBody()` +
`ripples()` + `lightReflection()` for water, `smokeColumn()` / `motes()` / `starField()`
for air. Frame treatments: `captionScrim()` inside the scene (before subtitles), then `screenVig()` outside `cam()`, then `grainLayer()` last
(always draw them last, in that order; see the aiyu-cinematic skill). See the module
header for copy-paste recipes.

**`features/people.js`** — `personTH()` as an alternative to the runtime's `person()`:

```js
personTH('merchant', { x: 540, y: 1560, scale: 1, t: o.t,
  walk: true,       // boolean — stride position is (t*walkSpeed+phase)%1; .25 = max leg spread
  walkSpeed: 1, look: 1, blink: (o.t % 3.4) < .12, mood: 'neutral' });
```

Choose per project: `person()` mascot proportions suit presenter/news formats
(jensen-legend); `personTH()` realistic proportions suit historical/cinematic stories
(thai-origins). They can even mix in one film.

**`features/globe.js`** — `dotGlobe()` dot-matrix globe with real lat/lon coordinates,
`globeArc()` great-circle arcs, `globeMark()` silhouette-culled markers — for stories that
span countries. **`features/tree.js`** — `treeDiagram()` tidy tree diagrams with
overlap-free auto layout — for lineage/succession/branching stories.

**`features/map.js`** — `defineMap()` configures geodata, projection, palette and a
place-name gazetteer; `mapBase()` paints the layered base (ocean → land → relief →
rivers → borders → labels) with per-layer toggles; `focusCam()` geo-anchors the camera;
`flowPath()` / `organicBlob()` / `cityMark()` are the moving actors; atlas regions/routes,
`morphRegion()` territory morphing, and `mapImage()` raster basemaps cover larger geographic
narratives. Full guide: [04-maps.md](04-maps.md).

**`features/photo.js`** — photographic evidence vocabulary: `photoFullscreen()` Ken Burns
beats, `photoCard()` polaroid evidence cards, and `leaderLine()` connectors. The story owns
image loading. Guide: [03-cinematic.md](03-cinematic.md).

**`features/transitions.js`** — `defineTransitions()` full-screen cut covers (`ink` sepia
dips and `flash` peaks) keyed to incoming scene line indexes. Guide: §16 below.

**`core/ink.js`** — variable-width ink outlines and write-on strokes (`inkPts()`/`inkPath()`),
deterministic through seeded pressure noise. Guide: §15 below.

**`core/sfx.js`** — offline sound-effect declarations (`sfxCue()`/`sfxWord()`) keyed to
dialogue lines/words; nothing plays during render. Build with `npm run sfx` before mux.
Guide: [02-dialogue-audio.md](02-dialogue-audio.md).

**`core/paper.js`** — papercraft grain textures and stitch seams; **`features/props.js`** —
paper-cutout props (`puff`/`bulbs`/`fenceRun`/`parcel`). Guide: §15b below.

**`features/editorial.js`** — type-in headlines and selection-highlight sweeps.
Guide: §15c below.

**`features/indication.js`** — attention indication devices: `indicate` pulsing frames,
`circumscribe` write-on loops around document words/numbers, `focusOn` converging spotlights,
`flash` radiating bursts, `passingFlash` highlighter sweeps. All pure functions of a progress
argument derived from t, all brief — emphasis that leaves nothing behind. Use one at a time;
never permanent markup. Pair with `wigglePose` (signed offsets, `core/motion.js`) for the
target itself, or scale it with `1 + 0.08 * thereAndBack(prog)`.

**`features/depth.js`** — multiplane parallax layers, baked stills with haze/depth-of-field.
Guide: §15d below.

> Deep dives: [03-cinematic.md](03-cinematic.md) for humans/backgrounds/water/frame treatments, [04-maps.md](04-maps.md) for the animated map system, [06-globe.md](06-globe.md) for the globe, [07-trees.md](07-trees.md) for tree diagrams.

**Hard-won production rules** (also in the module comments):

- Depth comes from **color mixing toward the horizon color** (`mixHex`), never from
  lowering alpha — alpha-faded objects read as ghosts
- Never use `Math.random()` in scenes — use `srnd()` with semantic string keys or stable seeds,
  or frames flicker and chunk-parallel rendering breaks
- Clouds must be wide flat overlapping strips; round shaded discs read as UFOs
- Large text/props should be sized in explicit pixels — relative sizing surprises at scale

## 7. What the runtime already gives you

**Drawing primitives:** `TXT fitTXT measureTXTWidth measureTXTBlock blockTXT RRECT CIRC LIMB LINE SHAPE PATH` · **scenery/effects:** `wall floorY win glow city stars lamp rain circuitField rim vig tint zoom cam` · **cards/props:** `paperCard nameCard newsCard emailCard quoteCard pop chip chartCard` · **systems:** `subs sourceChips footnote mouthFor shot render`

**Helpers:** `srnd(seed)` seeded value in [0,1) — number or semantic dotted string key (`srnd(5) === srnd('5')`); prefer keys like `motes.${seed}.${i}.x` over seed arithmetic · `noise2(x, y)` smooth field, about -1..1 · `mixHex(a, b, p)` and `hexA(hex, a)` take `#rrggbb` only and throw on anything else · `clamp01(v)` · `lerp(a, b, p)`

Special-purpose props built in production (paperSheet, wallClock, routeCurve, cargoShip, serverRack, gpuChip, photoCard, docBadge, doorLight + 12 backgrounds like bgHQ/bgOffice) — copy them from `examples/legacy/jensen-legend/style-v4.js` as needed.

## 8. Safe zones — the rules that make videos readable on phones

<a id="safe-zone"></a>

```
┌──────────────────────┐
│ 0–260 px   EMPTY     │ ← status bar/app icons (footnote sits at y≈268)
│ y≈300/354  source    │
│            chips     │
├──────────────────────┤
│   CONTENT ZONE       │
│   headings/cards/    │
│   characters         │
├──────────────────────┤
│ y≈1490 last subtitle │ ← max width 840px, 120px side margins
│ below      EMPTY     │ ← app buttons/captions overlap here
└──────────────────────┘
```

### ⚠ The cam() zoom trap — the most expensive lesson in production

Written coordinates ≠ on-screen positions, because zoom pulls everything toward (cx, cy):

```
actual = cy + (val − cy) × zoom
```

Real example: a heading at y=300 inside cam(cy=1060, z=1.13) → on screen `1060 + (300−1060)×1.13 ≈ y 200` — **silently floating into the top forbidden zone mid-scene**

How to stay safe:
1. **Scrub the scene live in `preview.html` first** — free and instant, no render at all: drag through the timeline and watch headings/cards while the camera zooms. Most collisions are visible here in seconds
2. Render stills of every scene **before** any real render — `npm run stills -- t1,t2,...`. Where stills show layout, the **motion strip** shows motion: `npm run strip -- 5` renders 21 consecutive frames around t=5 (±10 frames on the 30fps grid, `npm run strip -- 5,15` widens the radius) into `strips/` with a tiled `strip-t5.000.jpg` overview — use it to debug transitions, reveals, mouth sync, and camera moves without rendering video
3. Overlay a red line at y=250 and yellow at y=1570 on the contact sheet and scan by eye (or inspect each still)
4. After any fix, re-check ALL stills, not just the fixed spot — moving one element affects others in the same scene

## 8.5 Layout algebra — measure first, then place by relationship

Hand-tuned pixel coordinates are the slowest part of scene authoring and the first thing a camera move breaks. The layout solvers in core/layout.js turn measured sizes into placed boxes: `arrangeRow`/`arrangeGrid` for groups (centered, gap-exact, mixed heights aligned deliberately), `nextTo` to attach a label to an already-placed element, `alignTo` to align inside any frame. Measure text first with `measureTXTWidth`/`blockTXT`, pass the sizes in, draw at the returned boxes — positions stay correct when content changes length, and the same boxes feed `circumscribe`/`focusOn` when you need attention devices on the group.

## 9. Subtitles — fully automatic, nothing to do

The runtime handles everything: Thai word-breaking via Intl.Segmenter, balanced wrapping up to 4 rows, font shrink 52→40px, max width 840px, and a tighter text stroke for legibility. To check which lines overflow: `npm run check-subs` — needs `talk.js`; prints the widest lines, exits with code 2 if any line still overflows the 840px frame.

## 10. Battle-tested scene patterns from production

| Goal | Pattern |
|---|---|
| Cold open 0–3 s | back-turned character + big pop hook text + rim light |
| Two-character dialogue | x positions ~450px apart, right one `flip: true` + mouthFor with separate spk |
| Documents/news beats | character shrinks, cards appear one by one via `o.i` |
| Closing | slow zoom-in + two lines of big text + darkening tint |

Full implementations: `template/story/style.js` (compact examples) and `examples/legacy/jensen-legend/style-v4.js` (19 real scenes)

## 11. Motion curves — making reveals feel premium

The runtime ships deterministic pure functions of progress `p` (0..1) — same input, same output, safe for parallel chunk rendering:

| curve | feel | use for |
|---|---|---|
| `ease(p)` | cubic ease-out, never overshoots | alpha/fades (default) |
| `easeInOut(p)` | symmetric gentle ramp | camera moves, continuous motion |
| `easeBack(p)` | slight overshoot (~1.1) then settle | snappy pop-ins |
| `easeElastic(p)` | rubber-band wobble | playful beats (sparingly) |
| `springy(p, stiffness, damping)` | exact damped-spring physics (~20% overshoot at defaults 170/12) | cards, headings, anything that should feel physical |
| `customEase(x1,y1,x2,y2)` | compiled Bézier lookup table, endpoints exact | job-specific curves; numeric control points only |
| `smoothSig(p, inflection)` | sigmoid smoothstep, tunable mid sharpness | gentle symmetric moves |
| `thereAndBack(p)` / `thereAndBackPause(p)` | 0→1→0 pulse (pause version dwells at 1) | attention emphasis that must restore state |
| `lingering(p)` | linear ramp done by 0.8, then hold | arrive-early settle |
| `expDecay(p, halfLife)` | asymptotic physics settle | fast drops with a natural finish |
| `easeWiggle(p, wiggles)` | **signed** oscillation, zero at both ends | rotation/offset multiplier — never alpha/scale |
| `squishRate(fn, a, b)` | compose an ease into a sub-window | multi-phase motion within one progress |

Group timing and loop helpers (same purity rules — derive everything from t):

| helper | behavior | use for |
|---|---|---|
| `staggerT(i,n,{from,mode,span,gap,ease,seed})` | normalized `{start,dur}` window per item — from: start/end/center/edges/random (seeded), window mode finishes the last item exactly at window end, fixed mode uses absolute gaps | waterfall entries, chip rows, card cascades |
| `staggerP(p,i,n,opts)` | item progress 0..1 inside the group — 0 before, pinned 1 after, never re-animates | the direct consumer of staggerT |
| `wrapT/loopP/yoyoP` | negative-safe wrap, sawtooth loop, ping-pong triangle | ambient loops with exact cycle boundaries |
| `repeatP(t,period,delay)` | loop that pins at 1 during a post-cycle delay | loops that breathe — act, rest, act |
| `wigglePose(prog,{rot,dx})` | signed wiggle offsets, zero at both ends | playful emphasis transforms (apply around the pivot) |
| `waterfallT(i,n,{shrink,span})` | cascade timing, geometrically shrinking gaps, last item ends exactly at window end | word/chip cascades — binary appear, never fade |
| `nudge(p)` | slow-fast-slow slide easing (10/65/25 distance over 20/18/62 time) | sliding a composition aside to open space |
| `zoomSwap(p,{zoom,enter,blur})` | matched scale/blur/alpha handoff pair `{outK,outA,outB,inK,inA,inB}` | swapping headline text in place without cutting |

Rules of thumb:

- **scale/position** may overshoot → spring/back curves are safe there
- **alpha** must never exceed 1 → keep `ease()` for opacity
- cards (`nameCard`/`newsCard`/`emailCard`) and `pop()` already use `springy` internally for scale — you get the premium bounce for free; reach for the primitives when animating your own elements:

```js
const sp = springy(rv(o, 4, 2));   // physical pop-in tied to line 4
g.save(); g.translate(x, y); g.scale(sp, sp); g.globalAlpha = ease(rv(o, 4, 2));
// draw your element…
g.restore();
```

### Impact choreography — shake, stamp, breath

Three small helpers give hits physical weight. All pure functions of `t`:

```js
const sh = shakeAmp(o.t, hitT, 14);          // {x,y} px — decaying 6-step shake over ~0.21 s after hitT
// …apply as g.translate(sh.x, sh.y) inside your camera/scene transform

const st = stampIn(o.t, stampT, { rot: .12 }); // {k, alpha, rot} — scale 2.3→1 slam, rot settles to 0
// draw the stamped element at k/alpha/rot around its pivot

const br = breath(o.t);                       // 1±.015 scale — idle life for static elements; opts {rate, amt, phase}
```

`hitT`/`stampT` are absolute seconds — derive them from line times (`L[n].t0`) or word times (`wordT`), never wall clock.

## 12. Name collisions when copying code

Runtime files are IIFE-wrapped and expose their public API through `window`/`globalThis` (`W`, `H`, `g`, `ease`, `springy`, `personTH`, `skyStops`, `rv`, …). They do **not** create top-level lexical bindings, so copied legacy code that declares `const srnd` or `const mixHex` no longer throws a cross-script redeclaration `SyntaxError`.

That does not make shadowing safe: a local `const ease`, `const srnd`, or `const personTH` in `style.js` wins inside that file and can silently change which implementation your scene uses. When copying old production code, remove duplicate helper declarations unless the copy intentionally overrides the runtime helper. Prefer the shared implementations in `core/base.js` and the optional modules.

## 13. Keyword-beat reveals: rvw()

`rv(o, n)` starts every reveal at line start. When the line carries word timing (see
dialogue-audio §6b), `rvw(o, n, needle)` starts the reveal at the moment the keyword is SPOKEN:

```
const p = rvw(o, 4, '42');         // pops exactly on the spoken figure
if (p > 0) statCard(ctx, easeBack(p));
```

Fallback contract: missing word timing or an unmatched needle degrades to `rv(o, n)` exactly —
scenes never break, they just become line-granular. Needles match with substring tolerance both
directions (Thai subword chunks); repeated words hit the first occurrence. `wordT(ln, needle)`
returns the absolute seconds for custom logic.
## 14. Hand-drawn sketch annotations

`features/sketch.js` gives five drop-in primitives — conversions are one-line changes:

```
// before: plain card frame          // after: hand-drawn frame
g.strokeRect(x, y, w, h);            sketchRect(x, y, w, h, {seed: 901});
// bar chart bar edge                 sketchLine(x, yBase, x, yTop, {seed: 940 + i});
// map route                          sketchArrow(x1, y1, x2, y2, {seed: 970, rough: 1.4});
// number emphasis                    sketchCircle(cx, cy, r, {seed: 988, boil: 3, t});
```

Options: `rough` (1 = subtle hand shake), `bow` (line warp), `boil` (frames per redraw — squigglevision,
pure function of t, chunk-safe but costs bitrate). **Seed law:** derive from the shape's role
(`9000 + sceneIdx*37 + shapeIdx`), never the frame — frame-derived seeds break parallel chunks.
Technique adopted from rough.js; dense fills deliberately excluded (compression shimmer).

## 15. Ink strokes — variable-width lines with write-on

`core/ink.js` draws pen/brush strokes — the sibling of the pencil sketch layer. Where sketch lines are
fixed-width with jitter, ink strokes carry **pressure**: width swells and thins along the line,
ends taper to a point like a lifted pen, and the whole stroke can write itself on progressively.

```
inkPath(pts, p, { size: 14, color: '#3A2A1A', taperEnd: 60, seed: 9100 + sceneIdx });
// pts: polyline [[x, y], …] in px · p: arc-length fraction drawn — drive with rv(o, n)
```

Options: `size` base diameter px (16) · `thinning` pressure influence 0..1 (.5; 0 = uniform width) ·
`taperStart`/`taperEnd` taper distance in px (0 = round cap) · `noiseAmp`/`noiseFreq` — pressure is a
**seeded noise field** along the running length, not input velocity: organic wobble that stays a pure
function of geometry, so parallel chunks stitch exactly. Same seed law as sketch — derive from the shape's role.
`inkPts(pts, opts)` returns the outline polygon itself when you need to fill/clip/compose it by hand.

✅ ink annotations on archive paper (circles around evidence, struck-through lines, handwritten arrows),
brush-style title strokes, write-on underlines beneath key phrases, pen-and-ink map marginalia
❌ dense scribble fills, replacing the pencil sketch layer (different voice — keep both), very thick strokes
around sharp corners (the outline self-intersects — best-guess geometry, same as the reference technique)


## 15b. Papercraft surfaces — grain, stitches, and stop-motion (core/paper.js)

Three pieces make the handmade paper-diorama look.

**Fiber grain** — bake once, overlay everywhere:

```js
SHAPE(pts, '#c4d1f5');              // flat color first
const tex = paperTex('felt');           // or 'paper' — subtler
if (tex) { PATH(pts); g.fillStyle = tex; g.fill(); }   // grain overlay
```

The pattern is null without a DOM (unit tests) — always guard with `if (tex)`. Bake is deterministic and chunk-safe; do not re-bake per frame (`paperTex` caches per kind, call it freely).

**Measured multiline labels** — `blockTXT` sizes explicit rows together, chooses extra line spacing for Thai/Lao/Khmer/Myanmar marks, and centers the block vertically. `paperCard` measures the same text first and builds a stitched paper frame around it:

```js
blockTXT('BUDGET\\nAPPROVED', 540, 520, 500, 48, ink); // y is the block's vertical center
paperCard('MINISTER OF\\nHOLES', 540, 700, { maxW: 360, rot: -.02 });
```

`measureTXTBlock` returns the selected size, widest row, line height, total height, and a `fits` flag without drawing. `maxW` is the preferred text width; if content still exceeds it at `minSize`, `paperCard` expands to keep the text visible rather than clipping it.

**Stitched seams** — dashed thread inset along any polygon:

```js
stitchPath(pts, { inset: 12, color: '#eef3ff', dash: 11, gap: 9, w: 2.5 });
```

`stitchPts(pts, {inset})` is the pure geometry if you need the seam polyline itself. Miter is clamped so sharp corners cannot spike; open polylines pass `close: false` and offset to the left of travel.

**Stepped stop-motion** — poses snap on a grid, camera stays smooth:

```js
const tq = stepT(o.t);                       // default 10 poses/s
puppetTilt = Math.sin(tq * 2) * .05;         // absolute pose in tq — never += state
const jf = stepFrame(o.t);                   // integer grid index
tilt += (srnd('jitter.' + jf) - .5) * .04;   // keyed per-step jitter, chunk-safe
```

Everything except the camera evaluates at the quantized time; the camera alone uses raw `o.t`. Poses must be absolute functions of tq — accumulated `+=` drift breaks parallel chunks.

## 15c. Old-screen frame treatments + editorial devices

**Frame treatments** (`features/atmosphere.js` — draw outside `cam()`, after scene content, before/with grain):

```js
scanlines(.1);      // horizontal CRT-style darkening bands
halftone(.28);      // 45-degree dot screen multiplied over the frame
liftedBlacks(.07);  // screen-blended wash so black never reaches zero (film-print feel)
```

`fringe(draw, dx, alpha)` adds RGB chromatic fringe around ONE object — the draw callback runs three times and receives `'red'`, `'cyan'`, or `null`; tint with the channel color when set. Use sparingly on headlines or hero props — it triples the object's draw cost:

```js
fringe(ch => { g.fillStyle = ch === 'red' ? '#F02828' : ch === 'cyan' ? '#00BEFF' : ink; TXT('พาดหัว', x, y, 120, g.fillStyle); });
```

**Editorial devices** (`features/editorial.js`) — hook lines and key-phrase emphasis, both pure functions of a progress you derive from `t`:

```js
typeBold('เมื่อไรสงครามเริ่ม', W/2, 700, clamp01((t - sc.t0) / .9), { size: 150 });  // typed grapheme by grapheme, Thai-safe
selHL('24 กุมภาพันธ์ 2022', W/2, 900, clamp01((t - sc.t0 - .4) / .5));              // selection-box sweep with handles
```

**Keyword captions** — `kw(t, lineIdx, picks, o)` shows only 1-3 keywords of a line instead of full subtitles; each pops in when actually spoken (word-timing driven, even-spacing fallback). Upper-middle zone by default (`y: 520`). Never run full subtitles and keyword captions for the same line.

**Embed typography** — `kwEmbed(t, lineIdx, picks, o)` promotes a keyword out of the narration into visual type: large (default 110px), gold (the karaoke-active `#ffd166`, linking the two vocabularies), upper zone (`y: 400`), appearing exactly when spoken with a springy pop, holding a breath past the line end, then fading. Unlike `kw`, embed **coexists** with the rail subtitle — the rail carries readability, the embed carries emphasis. This is the caption classification model: every word is `rail` (default — ordinary subtitle text), `drop` (filler the author leaves unpromoted), or `embed` (the rare promoted keyword). Scarcity is the doctrine: at most one embed beat at a time, spaced at least a spoken beat apart — validate declared hit times with `embedGapsOK(times, minGap)` before publishing. Never a laundry list; 1-2 picks per line at most.

## 15d. Multiplane depth — parallax layers, baked stills, and depth of field (features/depth.js)

Flat 2D reads cinematic when layers at different depths move differently. Author every layer in reference-camera screen pixels, assign each a depth Z (Z0 = 10 is the character plane — smaller Z is closer), and drive one camera state per scene:

```js
const cs = planeKeys([[0, 0, 0, 0, 0], [4, 0, -30, 2.2, 0]], st, .8);  // keys [lt, x, y, z, rot] + handheld .8
plane(cs, 16, () => farHills());      // far: barely moves
plane(cs, 10, () => hero());          // character plane
plane(cs, 6,  () => nearBranches());  // near: sweeps past on a dolly
```

- Push `z` up over time for a dolly-in; `planePt(cs, x, y, Z)` projects authored points to screen for pinned overlays.
- `handheld(lt, amt)` returns `{dx, dy, dr}` offsets — add into any camera pose, not just depth scenes.

**Bake static layers** — complex still backgrounds cost once per process, not per frame:

```js
const bg = bakeLayer('ep1.s3.hills', () => { skyStops(...); hillsLayer(...); SHAPE(pts, '#2A1E16'); }, { m: 150, blur: 3, haze: ['#8899aa', .25] });
// per frame: plane(cs, 16, () => drawBaked(bg));
```

The bake callback runs inside `withCtx()` — every core primitive (`SHAPE`/`TXT`/`CIRC`/...) and feature helper targets the bake canvas automatically, exactly as if painting the main canvas. Use the passed-in context argument only for raw state operations (`save`/`translate`/`clip`).

`haze` tints only drawn pixels toward the fog color (flat alpha or vertical stops) — atmospheric depth as a mechanic, matching the color-mixing rule. `blur` is depth of field, paid once at bake. Memory is real (4-17 MB per layer depending on `q`/`m`) — bake only truly static content, keep anything moving in dynamic draws, and never close over `t` in the bake callback.

**IK posing** — `ikSolve(ox, oy, tx, ty, l1, l2, bend)` returns `{a1, a2, reach}`: pin a hand to a cup or a foot to the ground, then read the joint angles back. Angles are radians from the +y (down) axis; `bend` ±1 picks the elbow/knee side.

## 16. Scene transitions — cut-covering dips and flashes

Scenes hard-cut by default. `defineTransitions()` (features/transitions.js, always loaded)
adds full-screen covers centered on a scene boundary — no second scene render, so they are
cheap and stay deterministic. Declare once in style.js next to `defineScenes()`; keys are
the **first line index of the incoming scene** (the same numbers that appear in the SC table):

```js
defineTransitions({
  12: { type: 'ink' },               // sepia dip, .36 s window, peak alpha .92
  30: { type: 'flash', dur: .2 },    // white peak .85 over .2 s
});
```

| type | look | defaults |
|---|---|---|
| `ink` | sepia `rgb(96,74,48)` dip — aged-paper blink at the cut | dur .36 s, peak .92 |
| `flash` | white peak | dur .25 s, peak .85 |

Options per boundary: `dur` (seconds, centered on the cut), `peak` (max alpha 0..1),
`color` (`'r,g,b'` override). The envelope is a smooth 0→peak→0 sine — zero at both window
edges, so nothing ever looks half-covered. The overlay registers at order 90, after every
scene overlay including subtitles; the footnote still draws on top.

✅ punctuation cuts — a chapter change, a time skip, a reveal sting ❌ covering every cut
(every boundary dipped reads as a stylistic tic — pick the moments that matter)


## Camera tours (world-anchored movement)

`cam()` zooms one static anchor per scene. When the camera must *travel* —
district to district, no hard cuts — use the kernel tour primitives instead:

- **`camAt(wx, wy, z, fn, {ax, ay, dx, dy})`** — pins world point `(wx, wy)`
  under the screen anchor at zoom `z`. No scene object needed.
- **`mixPose(a, b, p)`** — pure lerp of `{x, y, z}` poses.

The pattern: compute poses for each stop (for map stories, `mapRegion` gives
`cx/cy/span` to derive them), find the current segment from `o.t`, blend with
`mixPose(a, b, easeInOut(clamp01((t - start) / dur)))`, then draw inside
`camAt(pose.x, pose.y, pose.z, fn)`. Add life by feeding small sinusoid offsets
into `dx/dy` and a slow breathing term into `z` — all pure functions of `t`,
so parallel chunks still stitch exactly.

**Keyframe tracks and arc-length paths** — `track(keys)` compiles keyframes into a pure evaluator: keys anchor through `atLine(lineIdx, frac)` / `atWord(lineIdx, word)` — talk.js stays the only timing truth, hand-authored absolute seconds are forbidden by design. Endpoint-clamped, per-segment `ease`, values interpolate as numbers, arrays, or explicit objects. `arcPath(pts)` compiles polylines (or sampled cubics via `cubicPoly`) into arc-length-parameterized paths — `pointAt(p)` is uniform in LENGTH so cameras, props, and particles move at constant speed without ease correction; `tangentAt` orients them along the path; `slicePts` cuts sub-paths for write-on reveals. Both are core-layer pure functions — compile once at scene setup, evaluate at any t.

 Guide: writing scenes in style.js

`story/style.js` is the main scene file rewritten per project — the `core/` + `features/` runtime already contains all machinery. **Never edit core/ or features/** (if you need extra props/backgrounds, copy them from `examples/legacy/jensen-legend/style-v4.js` into your `story/style.js`)

## 1. File anatomy — configuration and scenes

```js
const CH = { ... };            // mascot/presenter character definitions
defineCharacters(CH);          // explicit runtime registration
function scXxx(o) { ... }      // one function per scene
defineScenes([[3, scOpening], [Infinity, scXxx]]);
setFootnote('...');            // faint fine print at y≈268 (empty = hidden)
```

`defineCharacters()`, `defineScenes()`, `definePeople()`, `defineSourceChips()`, and `setFootnote()` are the public story-configuration API. Registration is explicit in new projects. Legacy `CH`/`SC`/`PCH` globals are still adopted as a compatibility fallback, but new work should use the registration functions directly.

## 2. The SC table — wiring scenes to the script

```js
defineScenes([[3, scOpening], [8, scTalk], [Infinity, scClosing]]);
```

Read as: **scOpening covers lines 0–2, scTalk covers 3–7, scClosing covers 8–end**
(each number is "the first line of the NEXT scene" — always end with Infinity)

Rows must be sorted by increasing line number and end with `Infinity`; `defineScenes()` validates this loudly instead of letting a misordered table render the wrong scene.

Scenes are not defined in seconds — **they bind to dialogue lines**, because line timing shifts with the real audio. Speed up the tempo and scenes shrink automatically. This is why the whole system rescales from a single parameter.

## 3. The `o` object each scene receives

| Field | Meaning | Typical use |
|---|---|---|
| `o.t` | current time (seconds) | continuous animation, e.g. `blink: (o.t % 3.4) < .12` |
| `o.p` | scene progress 0→1 | zoom/reveals, e.g. `pop(..., Math.min(1, o.p * 2))` |
| `o.i` | current dialogue line index | progressive reveals: `if (o.i >= 2) TXT(...)` |
| `o.lp` | progress within the line 0→1 | fading chips/cards with the speech |
| `o.line` | current line {spk, txt, t0, dur} | checking who speaks |
| `o.em` | audio envelope right now 0..1 — **0 in the gaps between lines** | used via mouthFor(); rarely touched directly |
| `o.st` | seconds since the current scene started | scene-local timing that survives line-count edits |
| `o.sd` | current scene duration in seconds | progress = `o.st / o.sd` when you need it |

**Reveals that must not re-animate:** `rv(o, n, r)` returns 0 before line `n`, ramps 0→1 during it, and stays 1 after. Use it for anything that appears at a line — feeding `o.lp` directly restarts the animation every time the narration advances.

```js
if (rv(o, 6, 3)) quoteCard(lines, rv(o, 6, 3), 560);   // appears at line 6, then stays
```

## 4. cam() — the camera (wraps background + characters)

```js
cam(o, { z0: 1.05, z1: 1.13, x0: 0, x1: 0, cy: 1000, cx: 540,
         punch: .02, punchDur: .55, driftX: 5, driftY: 4, phase: 0 }, () => {
  // draw background + characters inside here
});
```

- `z0→z1` slow zoom-in across the scene (1.04–1.14 is the production range — don't exceed it)
- `punch` a zoom kick at each new line — keeps the frame alive as the narrator moves between sentences
- `driftX/Y` slow floating so the frame never feels frozen
- `cy` the zoom center — **critical for safe zones, see below**
- Place text/cards **outside** cam if you don't want them moving with the camera

## 5. person() — characters

```js
person('host', { x: 540, y: 1600, scale: 1, t: o.t,
  look: 1,              // facing direction -1..1
  flip: false,          // mirror horizontally (for two characters facing each other)
  back: false,          // back turned (cold opens)
  blink: (o.t % 3.4) < .12,
  mood: 'neutral',      // neutral smile worry hurt tense resolute
  mouth: mouthFor('H', o),   // mouth moves only when spk matches this letter
  pose: 'idle',         // idle fold point open (or arms: [[a,b],[a,b]] for custom angles)
  walk: false, sit: false });
rim(540, 1600, 1, 1, 'rgba(118,185,0,.4)');   // rim light — separates character from dark backgrounds
```

Character definitions are plain objects registered with `defineCharacters()` — key fields: `hs` hairstyle (`jensen|swoop|bob|blonde|longF|pony|none`), clothing `jacket|suit+tie|blazer|dress+floral`, extras `glasses lashes earring ghost bw young` — plus opt-in craft details `blush` (cheek color hex, or `true` for default pink) and `glint` (eye highlight in all moods, not just shocked); both also work in `definePeople()` for `personTH()`

### The lip sync lesson (paid for in production)

`mouthFor('H', o)` returns 0 while anyone else speaks — pass `mouth: o.em` directly and **every character chews along with the narrator**, which looks wrong instantly. Always use mouthFor, and the letter must match spk in dialogue.txt.

## 6. Feature vocabulary already loaded

`index.html` and `preview.html` load the full runtime vocabulary; nothing needs script-tag
surgery. "Optional" means use is opt-in in story code, not that modules must be enabled.
`atmosphere.js` and `people.js` were extracted from the real production in
`examples/legacy/thai-origins/` — read that example's README for the full story.
`sketch.js` (hand-drawn annotations — see §14) arrived in 0.5.0; `globe.js` and `tree.js`
are self-contained visual systems added in 0.6.0; `map.js`
(data-driven regional maps — see [04-maps.md](04-maps.md)) arrived in 0.7.0. The 0.8.0
editorial layer adds `features/photo.js` and `features/transitions.js`, plus the always-loaded
core helpers `core/ink.js` and `core/sfx.js`. 0.9.0 adds the papercraft/editorial/depth layer:
`core/paper.js` (§15b), `features/props.js` (§15b), `features/editorial.js` (§15c), and
`features/depth.js` (§15d).

**`features/atmosphere.js`** — atmosphere & nature: `skyStops()` multi-stop skies, `hillsLayer()` /
`treeMass()` / `cloudsDusk()` / `birdsFlock()` for living horizons, `waterBody()` +
`ripples()` + `lightReflection()` for water, `smokeColumn()` / `motes()` / `starField()`
for air. Frame treatments: `captionScrim()` inside the scene (before subtitles), then `screenVig()` outside `cam()`, then `grainLayer()` last
(always draw them last, in that order; see the aiyu-cinematic skill). See the module
header for copy-paste recipes.

**`features/people.js`** — `personTH()` as an alternative to the runtime's `person()`:

```js
personTH('merchant', { x: 540, y: 1560, scale: 1, t: o.t,
  walk: true,       // boolean — stride position is (t*walkSpeed+phase)%1; .25 = max leg spread
  walkSpeed: 1, look: 1, blink: (o.t % 3.4) < .12, mood: 'neutral' });
```

Choose per project: `person()` mascot proportions suit presenter/news formats
(jensen-legend); `personTH()` realistic proportions suit historical/cinematic stories
(thai-origins). They can even mix in one film.

**`features/globe.js`** — `dotGlobe()` dot-matrix globe with real lat/lon coordinates,
`globeArc()` great-circle arcs, `globeMark()` silhouette-culled markers — for stories that
span countries. **`features/tree.js`** — `treeDiagram()` tidy tree diagrams with
overlap-free auto layout — for lineage/succession/branching stories.

**`features/map.js`** — `defineMap()` configures geodata, projection, palette and a
place-name gazetteer; `mapBase()` paints the layered base (ocean → land → relief →
rivers → borders → labels) with per-layer toggles; `focusCam()` geo-anchors the camera;
`flowPath()` / `organicBlob()` / `cityMark()` are the moving actors; atlas regions/routes,
`morphRegion()` territory morphing, and `mapImage()` raster basemaps cover larger geographic
narratives. Full guide: [04-maps.md](04-maps.md).

**`features/photo.js`** — photographic evidence vocabulary: `photoFullscreen()` Ken Burns
beats, `photoCard()` polaroid evidence cards, and `leaderLine()` connectors. The story owns
image loading. Guide: [03-cinematic.md](03-cinematic.md).

**`features/transitions.js`** — `defineTransitions()` full-screen cut covers (`ink` sepia
dips and `flash` peaks) keyed to incoming scene line indexes. Guide: §16 below.

**`core/ink.js`** — variable-width ink outlines and write-on strokes (`inkPts()`/`inkPath()`),
deterministic through seeded pressure noise. Guide: §15 below.

**`core/sfx.js`** — offline sound-effect declarations (`sfxCue()`/`sfxWord()`) keyed to
dialogue lines/words; nothing plays during render. Build with `npm run sfx` before mux.
Guide: [02-dialogue-audio.md](02-dialogue-audio.md).

**`core/paper.js`** — papercraft grain textures and stitch seams; **`features/props.js`** —
paper-cutout props (`puff`/`bulbs`/`fenceRun`/`parcel`). Guide: §15b below.

**`features/editorial.js`** — type-in headlines and selection-highlight sweeps.
Guide: §15c below.

**`features/indication.js`** — attention indication devices: `indicate` pulsing frames,
`circumscribe` write-on loops around document words/numbers, `focusOn` converging spotlights,
`flash` radiating bursts, `passingFlash` highlighter sweeps. All pure functions of a progress
argument derived from t, all brief — emphasis that leaves nothing behind. Use one at a time;
never permanent markup. Pair with `wigglePose` (signed offsets, `core/motion.js`) for the
target itself, or scale it with `1 + 0.08 * thereAndBack(prog)`.

**`features/depth.js`** — multiplane parallax layers, baked stills with haze/depth-of-field.
Guide: §15d below.

> Deep dives: [03-cinematic.md](03-cinematic.md) for humans/backgrounds/water/frame treatments, [04-maps.md](04-maps.md) for the animated map system, [06-globe.md](06-globe.md) for the globe, [07-trees.md](07-trees.md) for tree diagrams.

**Hard-won production rules** (also in the module comments):

- Depth comes from **color mixing toward the horizon color** (`mixHex`), never from
  lowering alpha — alpha-faded objects read as ghosts
- Never use `Math.random()` in scenes — use `srnd()` with semantic string keys or stable seeds,
  or frames flicker and chunk-parallel rendering breaks
- Clouds must be wide flat overlapping strips; round shaded discs read as UFOs
- Large text/props should be sized in explicit pixels — relative sizing surprises at scale

## 7. What the runtime already gives you

**Drawing primitives:** `TXT fitTXT measureTXTWidth measureTXTBlock blockTXT RRECT CIRC LIMB LINE SHAPE PATH` · **scenery/effects:** `wall floorY win glow city stars lamp rain circuitField rim vig tint zoom cam` · **cards/props:** `paperCard nameCard newsCard emailCard quoteCard pop chip chartCard` · **systems:** `subs sourceChips footnote mouthFor shot render`

**Helpers:** `srnd(seed)` seeded value in [0,1) — number or semantic dotted string key (`srnd(5) === srnd('5')`); prefer keys like `motes.${seed}.${i}.x` over seed arithmetic · `noise2(x, y)` smooth field, about -1..1 · `mixHex(a, b, p)` and `hexA(hex, a)` take `#rrggbb` only and throw on anything else · `clamp01(v)` · `lerp(a, b, p)`

Special-purpose props built in production (paperSheet, wallClock, routeCurve, cargoShip, serverRack, gpuChip, photoCard, docBadge, doorLight + 12 backgrounds like bgHQ/bgOffice) — copy them from `examples/legacy/jensen-legend/style-v4.js` as needed.

## 8. Safe zones — the rules that make videos readable on phones

<a id="safe-zone"></a>

```
┌──────────────────────┐
│ 0–260 px   EMPTY     │ ← status bar/app icons (footnote sits at y≈268)
│ y≈300/354  source    │
│            chips     │
├──────────────────────┤
│   CONTENT ZONE       │
│   headings/cards/    │
│   characters         │
├──────────────────────┤
│ y≈1490 last subtitle │ ← max width 840px, 120px side margins
│ below      EMPTY     │ ← app buttons/captions overlap here
└──────────────────────┘
```

### ⚠ The cam() zoom trap — the most expensive lesson in production

Written coordinates ≠ on-screen positions, because zoom pulls everything toward (cx, cy):

```
actual = cy + (val − cy) × zoom
```

Real example: a heading at y=300 inside cam(cy=1060, z=1.13) → on screen `1060 + (300−1060)×1.13 ≈ y 200` — **silently floating into the top forbidden zone mid-scene**

How to stay safe:
1. **Scrub the scene live in `preview.html` first** — free and instant, no render at all: drag through the timeline and watch headings/cards while the camera zooms. Most collisions are visible here in seconds
2. Render stills of every scene **before** any real render — `npm run stills -- t1,t2,...`. Where stills show layout, the **motion strip** shows motion: `npm run strip -- 5` renders 21 consecutive frames around t=5 (±10 frames on the 30fps grid, `npm run strip -- 5,15` widens the radius) into `strips/` with a tiled `strip-t5.000.jpg` overview — use it to debug transitions, reveals, mouth sync, and camera moves without rendering video
3. Overlay a red line at y=250 and yellow at y=1570 on the contact sheet and scan by eye (or inspect each still)
4. After any fix, re-check ALL stills, not just the fixed spot — moving one element affects others in the same scene

## 8.5 Layout algebra — measure first, then place by relationship

Hand-tuned pixel coordinates are the slowest part of scene authoring and the first thing a camera move breaks. The layout solvers in core/layout.js turn measured sizes into placed boxes: `arrangeRow`/`arrangeGrid` for groups (centered, gap-exact, mixed heights aligned deliberately), `nextTo` to attach a label to an already-placed element, `alignTo` to align inside any frame. Measure text first with `measureTXTWidth`/`blockTXT`, pass the sizes in, draw at the returned boxes — positions stay correct when content changes length, and the same boxes feed `circumscribe`/`focusOn` when you need attention devices on the group.

## 9. Subtitles — fully automatic, nothing to do

The runtime handles everything: Thai word-breaking via Intl.Segmenter, balanced wrapping up to 4 rows, font shrink 52→40px, max width 840px, and a tighter text stroke for legibility. To check which lines overflow: `npm run check-subs` — needs `talk.js`; prints the widest lines, exits with code 2 if any line still overflows the 840px frame.

## 10. Battle-tested scene patterns from production

| Goal | Pattern |
|---|---|
| Cold open 0–3 s | back-turned character + big pop hook text + rim light |
| Two-character dialogue | x positions ~450px apart, right one `flip: true` + mouthFor with separate spk |
| Documents/news beats | character shrinks, cards appear one by one via `o.i` |
| Closing | slow zoom-in + two lines of big text + darkening tint |

Full implementations: `template/story/style.js` (compact examples) and `examples/legacy/jensen-legend/style-v4.js` (19 real scenes)

## 11. Motion curves — making reveals feel premium

The runtime ships deterministic pure functions of progress `p` (0..1) — same input, same output, safe for parallel chunk rendering:

| curve | feel | use for |
|---|---|---|
| `ease(p)` | cubic ease-out, never overshoots | alpha/fades (default) |
| `easeInOut(p)` | symmetric gentle ramp | camera moves, continuous motion |
| `easeBack(p)` | slight overshoot (~1.1) then settle | snappy pop-ins |
| `easeElastic(p)` | rubber-band wobble | playful beats (sparingly) |
| `springy(p, stiffness, damping)` | exact damped-spring physics (~20% overshoot at defaults 170/12) | cards, headings, anything that should feel physical |
| `customEase(x1,y1,x2,y2)` | compiled Bézier lookup table, endpoints exact | job-specific curves; numeric control points only |
| `smoothSig(p, inflection)` | sigmoid smoothstep, tunable mid sharpness | gentle symmetric moves |
| `thereAndBack(p)` / `thereAndBackPause(p)` | 0→1→0 pulse (pause version dwells at 1) | attention emphasis that must restore state |
| `lingering(p)` | linear ramp done by 0.8, then hold | arrive-early settle |
| `expDecay(p, halfLife)` | asymptotic physics settle | fast drops with a natural finish |
| `easeWiggle(p, wiggles)` | **signed** oscillation, zero at both ends | rotation/offset multiplier — never alpha/scale |
| `squishRate(fn, a, b)` | compose an ease into a sub-window | multi-phase motion within one progress |

Group timing and loop helpers (same purity rules — derive everything from t):

| helper | behavior | use for |
|---|---|---|
| `staggerT(i,n,{from,mode,span,gap,ease,seed})` | normalized `{start,dur}` window per item — from: start/end/center/edges/random (seeded), window mode finishes the last item exactly at window end, fixed mode uses absolute gaps | waterfall entries, chip rows, card cascades |
| `staggerP(p,i,n,opts)` | item progress 0..1 inside the group — 0 before, pinned 1 after, never re-animates | the direct consumer of staggerT |
| `wrapT/loopP/yoyoP` | negative-safe wrap, sawtooth loop, ping-pong triangle | ambient loops with exact cycle boundaries |
| `repeatP(t,period,delay)` | loop that pins at 1 during a post-cycle delay | loops that breathe — act, rest, act |
| `wigglePose(prog,{rot,dx})` | signed wiggle offsets, zero at both ends | playful emphasis transforms (apply around the pivot) |
| `waterfallT(i,n,{shrink,span})` | cascade timing, geometrically shrinking gaps, last item ends exactly at window end | word/chip cascades — binary appear, never fade |
| `nudge(p)` | slow-fast-slow slide easing (10/65/25 distance over 20/18/62 time) | sliding a composition aside to open space |
| `zoomSwap(p,{zoom,enter,blur})` | matched scale/blur/alpha handoff pair `{outK,outA,outB,inK,inA,inB}` | swapping headline text in place without cutting |

Rules of thumb:

- **scale/position** may overshoot → spring/back curves are safe there
- **alpha** must never exceed 1 → keep `ease()` for opacity
- cards (`nameCard`/`newsCard`/`emailCard`) and `pop()` already use `springy` internally for scale — you get the premium bounce for free; reach for the primitives when animating your own elements:

```js
const sp = springy(rv(o, 4, 2));   // physical pop-in tied to line 4
g.save(); g.translate(x, y); g.scale(sp, sp); g.globalAlpha = ease(rv(o, 4, 2));
// draw your element…
g.restore();
```

### Impact choreography — shake, stamp, breath

Three small helpers give hits physical weight. All pure functions of `t`:

```js
const sh = shakeAmp(o.t, hitT, 14);          // {x,y} px — decaying 6-step shake over ~0.21 s after hitT
// …apply as g.translate(sh.x, sh.y) inside your camera/scene transform

const st = stampIn(o.t, stampT, { rot: .12 }); // {k, alpha, rot} — scale 2.3→1 slam, rot settles to 0
// draw the stamped element at k/alpha/rot around its pivot

const br = breath(o.t);                       // 1±.015 scale — idle life for static elements; opts {rate, amt, phase}
```

`hitT`/`stampT` are absolute seconds — derive them from line times (`L[n].t0`) or word times (`wordT`), never wall clock.

## 12. Name collisions when copying code

Runtime files are IIFE-wrapped and expose their public API through `window`/`globalThis` (`W`, `H`, `g`, `ease`, `springy`, `personTH`, `skyStops`, `rv`, …). They do **not** create top-level lexical bindings, so copied legacy code that declares `const srnd` or `const mixHex` no longer throws a cross-script redeclaration `SyntaxError`.

That does not make shadowing safe: a local `const ease`, `const srnd`, or `const personTH` in `style.js` wins inside that file and can silently change which implementation your scene uses. When copying old production code, remove duplicate helper declarations unless the copy intentionally overrides the runtime helper. Prefer the shared implementations in `core/base.js` and the optional modules.

## 13. Keyword-beat reveals: rvw()

`rv(o, n)` starts every reveal at line start. When the line carries word timing (see
dialogue-audio §6b), `rvw(o, n, needle)` starts the reveal at the moment the keyword is SPOKEN:

```
const p = rvw(o, 4, '42');         // pops exactly on the spoken figure
if (p > 0) statCard(ctx, easeBack(p));
```

Fallback contract: missing word timing or an unmatched needle degrades to `rv(o, n)` exactly —
scenes never break, they just become line-granular. Needles match with substring tolerance both
directions (Thai subword chunks); repeated words hit the first occurrence. `wordT(ln, needle)`
returns the absolute seconds for custom logic.
## 14. Hand-drawn sketch annotations

`features/sketch.js` gives five drop-in primitives — conversions are one-line changes:

```
// before: plain card frame          // after: hand-drawn frame
g.strokeRect(x, y, w, h);            sketchRect(x, y, w, h, {seed: 901});
// bar chart bar edge                 sketchLine(x, yBase, x, yTop, {seed: 940 + i});
// map route                          sketchArrow(x1, y1, x2, y2, {seed: 970, rough: 1.4});
// number emphasis                    sketchCircle(cx, cy, r, {seed: 988, boil: 3, t});
```

Options: `rough` (1 = subtle hand shake), `bow` (line warp), `boil` (frames per redraw — squigglevision,
pure function of t, chunk-safe but costs bitrate). **Seed law:** derive from the shape's role
(`9000 + sceneIdx*37 + shapeIdx`), never the frame — frame-derived seeds break parallel chunks.
Technique adopted from rough.js; dense fills deliberately excluded (compression shimmer).

## 15. Ink strokes — variable-width lines with write-on

`core/ink.js` draws pen/brush strokes — the sibling of the pencil sketch layer. Where sketch lines are
fixed-width with jitter, ink strokes carry **pressure**: width swells and thins along the line,
ends taper to a point like a lifted pen, and the whole stroke can write itself on progressively.

```
inkPath(pts, p, { size: 14, color: '#3A2A1A', taperEnd: 60, seed: 9100 + sceneIdx });
// pts: polyline [[x, y], …] in px · p: arc-length fraction drawn — drive with rv(o, n)
```

Options: `size` base diameter px (16) · `thinning` pressure influence 0..1 (.5; 0 = uniform width) ·
`taperStart`/`taperEnd` taper distance in px (0 = round cap) · `noiseAmp`/`noiseFreq` — pressure is a
**seeded noise field** along the running length, not input velocity: organic wobble that stays a pure
function of geometry, so parallel chunks stitch exactly. Same seed law as sketch — derive from the shape's role.
`inkPts(pts, opts)` returns the outline polygon itself when you need to fill/clip/compose it by hand.

✅ ink annotations on archive paper (circles around evidence, struck-through lines, handwritten arrows),
brush-style title strokes, write-on underlines beneath key phrases, pen-and-ink map marginalia
❌ dense scribble fills, replacing the pencil sketch layer (different voice — keep both), very thick strokes
around sharp corners (the outline self-intersects — best-guess geometry, same as the reference technique)


## 15b. Papercraft surfaces — grain, stitches, and stop-motion (core/paper.js)

Three pieces make the handmade paper-diorama look.

**Fiber grain** — bake once, overlay everywhere:

```js
SHAPE(pts, '#c4d1f5');              // flat color first
const tex = paperTex('felt');           // or 'paper' — subtler
if (tex) { PATH(pts); g.fillStyle = tex; g.fill(); }   // grain overlay
```

The pattern is null without a DOM (unit tests) — always guard with `if (tex)`. Bake is deterministic and chunk-safe; do not re-bake per frame (`paperTex` caches per kind, call it freely).

**Measured multiline labels** — `blockTXT` sizes explicit rows together, chooses extra line spacing for Thai/Lao/Khmer/Myanmar marks, and centers the block vertically. `paperCard` measures the same text first and builds a stitched paper frame around it:

```js
blockTXT('BUDGET\\nAPPROVED', 540, 520, 500, 48, ink); // y is the block's vertical center
paperCard('MINISTER OF\\nHOLES', 540, 700, { maxW: 360, rot: -.02 });
```

`measureTXTBlock` returns the selected size, widest row, line height, total height, and a `fits` flag without drawing. `maxW` is the preferred text width; if content still exceeds it at `minSize`, `paperCard` expands to keep the text visible rather than clipping it.

**Stitched seams** — dashed thread inset along any polygon:

```js
stitchPath(pts, { inset: 12, color: '#eef3ff', dash: 11, gap: 9, w: 2.5 });
```

`stitchPts(pts, {inset})` is the pure geometry if you need the seam polyline itself. Miter is clamped so sharp corners cannot spike; open polylines pass `close: false` and offset to the left of travel.

**Stepped stop-motion** — poses snap on a grid, camera stays smooth:

```js
const tq = stepT(o.t);                       // default 10 poses/s
puppetTilt = Math.sin(tq * 2) * .05;         // absolute pose in tq — never += state
const jf = stepFrame(o.t);                   // integer grid index
tilt += (srnd('jitter.' + jf) - .5) * .04;   // keyed per-step jitter, chunk-safe
```

Everything except the camera evaluates at the quantized time; the camera alone uses raw `o.t`. Poses must be absolute functions of tq — accumulated `+=` drift breaks parallel chunks.

## 15c. Old-screen frame treatments + editorial devices

**Frame treatments** (`features/atmosphere.js` — draw outside `cam()`, after scene content, before/with grain):

```js
scanlines(.1);      // horizontal CRT-style darkening bands
halftone(.28);      // 45-degree dot screen multiplied over the frame
liftedBlacks(.07);  // screen-blended wash so black never reaches zero (film-print feel)
```

`fringe(draw, dx, alpha)` adds RGB chromatic fringe around ONE object — the draw callback runs three times and receives `'red'`, `'cyan'`, or `null`; tint with the channel color when set. Use sparingly on headlines or hero props — it triples the object's draw cost:

```js
fringe(ch => { g.fillStyle = ch === 'red' ? '#F02828' : ch === 'cyan' ? '#00BEFF' : ink; TXT('พาดหัว', x, y, 120, g.fillStyle); });
```

**Editorial devices** (`features/editorial.js`) — hook lines and key-phrase emphasis, both pure functions of a progress you derive from `t`:

```js
typeBold('เมื่อไรสงครามเริ่ม', W/2, 700, clamp01((t - sc.t0) / .9), { size: 150 });  // typed grapheme by grapheme, Thai-safe
selHL('24 กุมภาพันธ์ 2022', W/2, 900, clamp01((t - sc.t0 - .4) / .5));              // selection-box sweep with handles
```

**Keyword captions** — `kw(t, lineIdx, picks, o)` shows only 1-3 keywords of a line instead of full subtitles; each pops in when actually spoken (word-timing driven, even-spacing fallback). Upper-middle zone by default (`y: 520`). Never run full subtitles and keyword captions for the same line.

**Embed typography** — `kwEmbed(t, lineIdx, picks, o)` promotes a keyword out of the narration into visual type: large (default 110px), gold (the karaoke-active `#ffd166`, linking the two vocabularies), upper zone (`y: 400`), appearing exactly when spoken with a springy pop, holding a breath past the line end, then fading. Unlike `kw`, embed **coexists** with the rail subtitle — the rail carries readability, the embed carries emphasis. This is the caption classification model: every word is `rail` (default — ordinary subtitle text), `drop` (filler the author leaves unpromoted), or `embed` (the rare promoted keyword). Scarcity is the doctrine: at most one embed beat at a time, spaced at least a spoken beat apart — validate declared hit times with `embedGapsOK(times, minGap)` before publishing. Never a laundry list; 1-2 picks per line at most.

## 15d. Multiplane depth — parallax layers, baked stills, and depth of field (features/depth.js)

Flat 2D reads cinematic when layers at different depths move differently. Author every layer in reference-camera screen pixels, assign each a depth Z (Z0 = 10 is the character plane — smaller Z is closer), and drive one camera state per scene:

```js
const cs = planeKeys([[0, 0, 0, 0, 0], [4, 0, -30, 2.2, 0]], st, .8);  // keys [lt, x, y, z, rot] + handheld .8
plane(cs, 16, () => farHills());      // far: barely moves
plane(cs, 10, () => hero());          // character plane
plane(cs, 6,  () => nearBranches());  // near: sweeps past on a dolly
```

- Push `z` up over time for a dolly-in; `planePt(cs, x, y, Z)` projects authored points to screen for pinned overlays.
- `handheld(lt, amt)` returns `{dx, dy, dr}` offsets — add into any camera pose, not just depth scenes.

**Bake static layers** — complex still backgrounds cost once per process, not per frame:

```js
const bg = bakeLayer('ep1.s3.hills', () => { skyStops(...); hillsLayer(...); SHAPE(pts, '#2A1E16'); }, { m: 150, blur: 3, haze: ['#8899aa', .25] });
// per frame: plane(cs, 16, () => drawBaked(bg));
```

The bake callback runs inside `withCtx()` — every core primitive (`SHAPE`/`TXT`/`CIRC`/...) and feature helper targets the bake canvas automatically, exactly as if painting the main canvas. Use the passed-in context argument only for raw state operations (`save`/`translate`/`clip`).

`haze` tints only drawn pixels toward the fog color (flat alpha or vertical stops) — atmospheric depth as a mechanic, matching the color-mixing rule. `blur` is depth of field, paid once at bake. Memory is real (4-17 MB per layer depending on `q`/`m`) — bake only truly static content, keep anything moving in dynamic draws, and never close over `t` in the bake callback.

**IK posing** — `ikSolve(ox, oy, tx, ty, l1, l2, bend)` returns `{a1, a2, reach}`: pin a hand to a cup or a foot to the ground, then read the joint angles back. Angles are radians from the +y (down) axis; `bend` ±1 picks the elbow/knee side.

## 16. Scene transitions — cut-covering dips and flashes

Scenes hard-cut by default. `defineTransitions()` (features/transitions.js, always loaded)
adds full-screen covers centered on a scene boundary — no second scene render, so they are
cheap and stay deterministic. Declare once in style.js next to `defineScenes()`; keys are
the **first line index of the incoming scene** (the same numbers that appear in the SC table):

```js
defineTransitions({
  12: { type: 'ink' },               // sepia dip, .36 s window, peak alpha .92
  30: { type: 'flash', dur: .2 },    // white peak .85 over .2 s
});
```

| type | look | defaults |
|---|---|---|
| `ink` | sepia `rgb(96,74,48)` dip — aged-paper blink at the cut | dur .36 s, peak .92 |
| `flash` | white peak | dur .25 s, peak .85 |

Options per boundary: `dur` (seconds, centered on the cut), `peak` (max alpha 0..1),
`color` (`'r,g,b'` override). The envelope is a smooth 0→peak→0 sine — zero at both window
edges, so nothing ever looks half-covered. The overlay registers at order 90, after every
scene overlay including subtitles; the footnote still draws on top.

✅ punctuation cuts — a chapter change, a time skip, a reveal sting ❌ covering every cut
(every boundary dipped reads as a stylistic tic — pick the moments that matter)


## Camera tours (world-anchored movement)

`cam()` zooms one static anchor per scene. When the camera must *travel* —
district to district, no hard cuts — use the kernel tour primitives instead:

- **`camAt(wx, wy, z, fn, {ax, ay, dx, dy})`** — pins world point `(wx, wy)`
  under the screen anchor at zoom `z`. No scene object needed.
- **`mixPose(a, b, p)`** — pure lerp of `{x, y, z}` poses.

The pattern: compute poses for each stop (for map stories, `mapRegion` gives
`cx/cy/span` to derive them), find the current segment from `o.t`, blend with
`mixPose(a, b, easeInOut(clamp01((t - start) / dur)))`, then draw inside
`camAt(pose.x, pose.y, pose.z, fn)`. Add life by feeding small sinusoid offsets
into `dx/dy` and a slow breathing term into `z` — all pure functions of `t`,
so parallel chunks still stitch exactly.
