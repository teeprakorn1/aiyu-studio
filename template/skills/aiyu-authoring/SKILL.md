---
aiyu-stamp: "2026-12-04"
name: aiyu-authoring
description: Write and edit scenes in an aiyu-studio project — story/style.js, the layer law, registry API, safe zones, cam() trap, motion curves, speaker-aware lip sync.  Use when creating or modifying scenes, characters, cards, or any visual code in story/. ใช้เมื่อเขียนหรือแก้ฉาก ตัวละคร การ์ด หรือโค้ดภาพใด ๆ — เขียนฉาก แก้ฉาก สร้างตัวละคร ทำการ์ด
---

# aiyu-authoring — writing scenes for aiyu-studio

You are editing **story/** files only. `core/` and `features/` are the runtime — never edit them; missing shared primitives are a reason to stop and tell the user, never a reason to patch the runtime inside a project.

## When this skill applies

| Trigger | Action |
|---|---|
| Writing a new scene or editing `story/style.js` | Read this whole skill first |
| Any visual element "doesn't look right" | Check the cam() trap + safe zones sections before touching coordinates |
| Copying scene code from another project or an example | Read the collision warning in `aiyu-cinematic` / docs §12 pattern — rename or IIFE-wrap |
| Asked to change engine/, core/, or features/ inside a project | 🛑 STOP — tell the user this violates the template law; changes belong upstream |

## ❌/✅ the four fatal patterns

| ❌ WRONG — breaks the film | ✅ CORRECT |
|---|---|
| `Math.random() * 40` for scatter positions | `srnd('motes.7.3.x')` — semantic dotted key, same value every frame |
| `if (o.lp > .5)` to reveal an element | `rv(o, n)` — lp re-triggers the animation on every later line |
| hand-editing `talk.js` numbers to fix timing | fix the input (`segments.json`/dialogue) and re-run `npm run mix` |
| patching `features/cards.js` because a card is almost-right | compose what you need in `story/style.js` from primitives |

> 🔴 **Self-check before writing any scene code:** Does anything in what I'm about to write use `Math.random`, `Date.now`, or read time from anywhere except `o.t`/`o.p`/`o.lp`/`rv()`? If yes → STOP, rewrite as a pure function.

## The two laws that break everything if violated

1. **Determinism** — every visual must be a pure function of time `t` (or progress `p`/`lp`). Never `Math.random()` or `Date.now()` — use `srnd(seed)` from core (accepts a number or a semantic dotted string key; `srnd(5) === srnd('5')`). Violations corrupt parallel chunk rendering silently.
2. **talk.js is the only timing truth** — scenes, mouths, subtitles all derive from `TALK`. Never invent a second timing source, never hand-edit talk.js. Re-time the film by re-running `npm run mix` (or `npm run stub`), never by patching numbers.

## File anatomy — story/style.js

Configuration is explicit registration at the bottom of the file:

```js
const CH = { host: { skin: '#d9a06e', hair: '#7d8087', top: '#1c1c20', hs: 'jensen', jacket: true } };
function scOpening(o) { /* ... */ }
const SC = [[3, scOpening], [8, scTalk], [Infinity, scClosing]];
defineCharacters(CH);
defineScenes(SC);
setFootnote('My story · simulated visuals');
```

- `SC` rows are `[first line of the NEXT scene, sceneFn]` — sorted ascending, **must end with `Infinity`**. `[[3, scOpening]]` means scOpening covers lines 0–2.
- `defineSourceChips([[firstLine, lastLine, label], ...], layout?)` lives in `story/srchips.js` — max 2 rows visible, delete all rows if the story has no citations. Optional `layout` overrides `{ top, step, fontSize, smallFontSize, pillHeight, widthPad, dotOffset, dotRadius, textOffsetX, textOffsetY, alpha, fontWeight }` deterministically; omit it for the standard lower-third style.
- Legacy bare `CH`/`SC`/`FOOTNOTE_TEXT` globals still work as a fallback, but always write the registration calls in new code.

## The `o` object every scene receives

| field | meaning |
|---|---|
| `o.t` | current time in seconds |
| `o.p` | scene progress 0..1 — drives camera zoom |
| `o.i` | current dialogue line index — progressive reveals: `if (o.i >= 4)` |
| `o.lp` | progress within the current line 0..1 |
| `o.line` | current line object (`spk`, `txt`) |
| `o.st` | seconds since this scene started, derived from talk.js |
| `o.sd` | this scene's duration in seconds |

## cam() — the camera trap you must understand

```js
cam(o, { z0: 1.05, z1: 1.13, cy: 1060, punch: .018, driftX: 5 }, () => {
  // background + characters ONLY
});
// cards/text/pop-ins go OUTSIDE cam()
```

Everything inside the callback is zoomed/panned; overlays outside stay fixed. **Because cam zooms, on-screen positions shift** — a heading placed at y=300 in a static frame is not at y=300 in the render. This is why you verify with `preview.html` and stills instead of trusting coordinates.

## Output dimensions

The canvas element is the single dimension truth — W/H in `core/base.js` derive from it, mux verifies against it. Vertical 1080×1920 is the default; landscape is a two-attribute edit in **both** `index.html` and `preview.html` (`width="1920" height="1080"`). Subtitle rail width and baseline scale proportionally with the canvas. Everything else — safe zones, composition, type scale — is your design decision per format; measure and verify visually at the new aspect before shipping.

### Landscape composition lessons (battle-tested in examples/active/ai-what-is-ai — read its logs/techniques.md)

1. **Subtitle lane is sacred.** The landscape rail is wide and covers the bottom band — characters, token characters, and props must never enter it; anchor them at frame edges or shrink them. Audit every still for rail collisions.
2. **Evidence lives above ~0.70H.** Annotation plates, acetate cards, and evidence panels placed lower collide with the YouTube-style rail.
3. **Metadata is a compact top band.** Source chips + footnote form one tight strip at the very top; scene titles go BELOW that band, never beside it. Background decoration (fixtures, beams, tape labels) is part of the collision audit too — the fluorescent-fixture bug in ai-mock-doc came from background elements nobody audited.
4. **Archival panels need a lifecycle.** Era-specific evidence must fade out when superseded — `rv(current) * (1 - rv(next))`, never persist forever.
5. **Dark text on light plates: crisp, not shadowed.** TXTW's cinematic shadow suits light text on dark scenes; on cream acetate it reads as overlapping dirt — use crisp TXT with generous line spacing.
6. **Scene handoff on wide frames:** use the horizontal room — slides one side, characters the other, negative space as a compositional tool rather than centering everything.

## Safe zones (vertical 1080×1920 for Reels/TikTok)

- **Nothing above y=260** — platform UI covers it
- **Nothing below y≈1490 except subtitles** — caption/UI overlays cover it
- Characters stand around y=1500–1700 (they extend below the safe zone deliberately — feet cropping is fine)
- Left/right margins ≈ 60 px

## Speaker-aware lip sync — the contract

`spk` in dialogue.txt is one letter or digit (`M`, `J`, `1`, …). Mouths move only when you wire them:

```js
person('host', { x: 320, y: 1560, scale: 1, t: o.t, mouth: mouthFor('M', o) });
```

If `mouthFor('M', o)` doesn't match the `spk` used in dialogue.txt, that character stays silent-faced forever. One spk = one character.

## Motion curves — use the right one for the property

| curve | behavior | use for |
|---|---|---|
| `ease(p)` | cubic out, never overshoots | **alpha always** (overshoot = invisible/garbage alpha) |
| `easeInOut(p)` | symmetric gentle | camera, continuous motion |
| `easeBack(p)` | overshoots ~1.1 | snappy pop-ins |
| `easeElastic(p)` | rubber wobble | rare playful beats |
| `springy(p, stiffness=170, damping=12)` | exact damped spring, ~20% overshoot | scale/position of anything physical |
| `customEase(x1,y1,x2,y2,res=256)` | compiled Bézier lookup — endpoints exact, deterministic | job-specific curves (nudge tails, seam mirrors); control points are numbers, never SVG |
| `smoothSig(p, inflection=10)` | sigmoid smoothstep, zero slope both ends | gentle symmetric moves with tunable snap |
| `thereAndBack(p)` / `thereAndBackPause(p, pause=1/3)` | 0→1→0 pulse, pause version dwells at 1 | **attention emphasis that must restore state** — scale/color pulses, highlight sweeps |
| `lingering(p)` | linear ramp done by 0.8 then hold | arrive-early settle, matches arrive-slow doctrine |
| `expDecay(p, halfLife=0.1)` | physics-style asymptotic settle | fast drops that need a natural finish |
| `easeWiggle(p, wiggles=2)` | **signed** oscillation weight, 0 at both ends | rotation/offset multiplier only — never alpha/scale |
| `squishRate(fn, a, b)` | compose an ease into a sub-window | multi-phase motion within one progress |
| `waterfallT(i,n,{shrink=0.84,span})` | cascade timing — gaps shrink geometrically, last item ends exactly at window end | word/chip cascades entering from one direction — **binary appear, never fade** |
| `nudge(p)` | slow-fast-slow slide easing (10/65/25 distance over 20/18/62 time) | sliding a whole composition aside to open space |
| `zoomSwap(p,{zoom,enter,blur})` | matched pair `{outK,outA,outB,inK,inA,inB}` — scale+blur+alpha handoff | swapping headline text in place — reads as pass-through, not a cut |
| `rv(o, n, r=1.7)` | line-scoped reveal progress 0→1 during line n, stays 1 after | any element appearing at a line — **never feed raw `o.lp`** or it re-animates every line |

Cards (`nameCard`/`newsCard`/`emailCard`/`quoteCard`/`chartCard`) and `pop()` already use `springy` internally — you get the bounce free.

Impact helpers stay pure functions of time: `shakeAmp(o.t, hitT, 14)` gives a decaying `{x,y}` px offset
for ~0.21 s; `stampIn(o.t, hitT, {rot: .12})` gives `{k, alpha, rot}` for a slam-down entrance;
`breath(o.t, {rate: 1.1, amt: .015})` gives a subtle idle scale. Derive hit times from `L[n].t0`
or `wordT(L[n], keyword)`, never a second hand-authored timeline.

## Runtime API quick reference (all global)

- **Primitives**: `RRECT(x,y,w,h,r,fill)` · `TXT(txt,x,y,size,color,align,weight)` · `fitTXT(txt,x,y,maxW,size,color,align,weight)` (single-line shrink-to-fit) · `measureTXTWidth(txt,size,weight)` (brand-font width in px) · `blockTXT(txt,x,y,maxW,size,color,align,weight,opts)` (explicit multiline text; y is block center, Thai/Lao/Khmer/Myanmar get taller line spacing) · `measureTXTBlock(txt,maxW,size,weight,opts)` (layout metrics without drawing) · `paperCard(txt,x,y,opts)` (measure-first stitched label; expands if text cannot fit at min size) · `LINE/CIRC/LIMB/PATH/SHAPE` · `g` (the ctx) · `W=1080 H=1920` · `srnd(seed)` (number or dotted string key) · `noise2(x,y)` (smooth field, about -1..1) · `morphPts(fromPts, toPts)` (shape morph — build once at setup, call per frame) · `inkPath(pts, p, {size, color, seed, taperStart, taperEnd})` (variable-width ink, p = write-on arc fraction) · `paperTex(kind)`/`stitchPath(pts,{inset,dash,gap,w,color})` (papercraft grain + stitch seams; guard grain with `if (tex)`) · `typeBold(txt,x,y,prog,{size,color})` / `selHL(txt,x,y,prog,{size})` (editorial hook/emphasis, prog derived from t) · `kw(t,lineIdx,picks,{y,size})` (keyword-only captions, word-timing driven) · `kwEmbed(t,lineIdx,picks,{y,size})` (embed typography — promoted keyword coexists WITH the rail subtitle; scarce by doctrine, 1-2 picks max) · `embedGapsOK(times,minGap)` (validate embed spacing — never stack emphasis beats) · `track(keys)`/`atLine(i,frac)`/`atWord(i,word)` (deterministic keyframe compiler — keys anchored to talk.js lines/words ONLY, never hand-authored seconds; endpoint-clamped, per-segment ease, number/array/object values) · `arcPath(pts)`/`cubicPoly(...)` (arc-length paths — pointAt/tangentAt uniform in length, slicePts sub-polylines; constant-speed camera/props/particles/map routes) · `scanlines(alpha)`/`halftone(alpha)`/`liftedBlacks(v)`/`fringe(draw,dx,alpha)` (old-screen frame treatments, outside cam()) · `planeKeys(keys,lt,shake)`/`plane(cs,Z,fn)`/`planePt(cs,x,y,Z)`/`bakeLayer(key,draw,{m,q,haze,blur})`/`drawBaked(baked)` (multiplane depth + baked stills — inside the bake callback all primitives/feature helpers paint the bake canvas automatically, via `withCtx(cx,fn)`) · `ikSolve(ox,oy,tx,ty,l1,l2,bend)` (two-bone IK, radians from +y) · `handheld(lt,amt)` (camera wobble offsets) · `stepT(t,step)`/`stepFrame(t,step)` (stop-motion pose grid — poses absolute in quantized t, camera on raw t) · `sfxCue(name,line,opts)` / `sfxWord(name,line,word,opts)` (offline sound cues; build via `npm run sfx`) · `indicate(x,y,w,h,prog,{color,pad})` / `circumscribe(x,y,w,h,prog,{shape,color})` / `focusOn(x,y,prog,{minR})` / `flash(x,y,prog,{rays,seed})` / `passingFlash(x,y,w,h,prog,{alpha})` (attention indication — brief emphasis that leaves nothing behind; prog always derived from t) · `wigglePose(prog,{rot,dx})` (signed wiggle offsets like shakeAmp — apply around the object's pivot) · `staggerT(i,n,{from,mode,span,gap,ease,seed})`/`staggerP(p,i,n,opts)`/`staggerOrder(i,n,opts)` (deterministic stagger — start/end/center/edges/random, window mode finishes the last item exactly at window end, fixed mode uses absolute gaps) · `wrapT(t,period)`/`loopP(t,period)`/`yoyoP(t,period)`/`repeatP(t,period,delay)` (loop-time helpers — negative-safe wrapping, repeatP pins at 1 during the delay) · `mixHex(a,b,p)` / `hexA(hex,a)` (`#rrggbb` only, throws otherwise) · `clamp01/lerp`

Attention indication is **spotlight seasoning, not a glaze** — one emphasis at a time, it must finish before the next begins, and it may never become permanent markup. Use `circumscribe` for document words/numbers, `focusOn` for map/photo points, `passingFlash` for lines being read, `indicate`/`flash`/`wigglePose` for single beats. For scaling the target itself: `1 + 0.08 * thereAndBack(prog)`.
- **Transitions**: `defineTransitions({ [boundaryLine]: {type:'ink'|'flash', dur, peak} })` — optional covers at incoming-scene line indices
- **Choreography**: `shakeAmp(t,t0,amp)` · `stampIn(t,t0,opts)` · `breath(t,opts)` — pure impact/idle helpers
- **Environment**: `wall(top,bottom)` `floorY(y,color)` `city(x,y,w,h,n,color)` `stars(n)` `rain(alpha,n,t)` `glow(x,y,r,rgb,a)` `rim(x,y,s,side,col)` `vig()` `tint(rgb,a)` `lamp(x,y,s)` `win(x,y,w,h,sky,div)` `circuitField(alpha,col)`
- **Character (chibi)**: `person(id, opts)` — opts: x y scale t flip look blink mood mouth back young ghost bw glasses lashes earring blush glint; `hs` hairstyles: `jensen|swoop|bob|blonde|longF|pony|none`; clothing flags in CH: `jacket/suit/tie/blazer/dress/floral`
- **Cards**: `pop(txt,x,y,color,p,size)` `chip(txt,x,y,color,size)` `quoteCard(lines,p,y)` `chartCard(x,y,w,h,pts,col,label)`

## Battle-tested scene patterns

1. **Cold open** — back-turned figure (`back: true`) + rain/night + big red `pop()` hook text
2. **Dialogue** — two persons facing each other (`flip: true` on the right one), reveal cards line by line with `if (o.i >= n)`
3. **Closing** — front-facing resolute character, large text fading in with `ease(o.p * 1.3)` on alpha
4. Blink naturally: `blink: (o.t % 3.4) < .12` — different modulo per character

## Verify before rendering

Open `preview.html` and scrub — catches layout/safe-zone/lip-sync problems in seconds. `npm run stills -- 1,5,10` for a static check before any real render. Never discover layout bugs after a 20-minute publish.

## 🔴 Self-check before saying a scene is done

| Check | Question |
|---|---|
| Determinism | No `Math.random`/`Date.now`/external state anywhere in the scene? |
| Timing | Everything derives from `o` fields/`rv()` — no invented timers? |
| Safe zone | Nothing above y=260, nothing important below y≈1490? |
| Lip sync | Every speaking character has `mouth: mouthFor('<spk>', o)` matching dialogue.txt? |
| Camera | Cards/text outside `cam()`, background+characters inside? |
| Preview | Actually scrubbed the scene in preview.html — not just "should be fine"? |

> ❌ Declaring done without previewing = the scene is not done. ✅ Scrub first, then stills, then render.

## Keyword-beat reveals (rvw)

`rv(o, n)` reveals at line start. `rvw(o, n, needle)` reveals when the narration SPEAKS the keyword —
the chart pops exactly on "42", not at the top of the line. Requires word timing in talk.js
(from tts-gen, auto-segment, or phoneme-align — any source).

```
// the number pops exactly when the narrator says the figure
const p = rvw(o, 4, '42');
if (p > 0) drawBigNumber(ctx, easeBack(p), '42%');
```

**THE IRON RULE — fallback contract:** if the line has no word timing or the needle is absent,
`rvw` degrades to plain `rv()` exactly — scenes never break. This means you may use `rvw` freely,
but NEVER depend on word timing existing for correctness; design scenes so the line-granular
fallback still reads well. Prefer short distinctive needles (they match Thai subword chunks via
substring tolerance); repeated words in one line match the FIRST occurrence.

## Hand-drawn sketch annotations (features/sketch.js)

Five opt-in primitives for documentary emphasis: `sketchLine/sketchRect/sketchCircle/sketchArrow/sketchUnderline(x…, {seed, rough, bow, width, color, boil, t})`.

**THE SEED LAW:** seed derives from the shape's ROLE, never the frame — `seed: 9000 + sceneIdx*37 + shapeIdx`.
Frame-derived seeds break parallel chunk rendering (chunk seams). Optional `boil` (frames per redraw)
gives squigglevision — re-seeds quantized as a pure function of t, so it is chunk-safe, but it costs
bitrate: use sparingly, never on dense diagrams.

✅ emphasis circles on numbers, underlines on keywords, arrows, sketchy map routes, hand-drawn bar edges
❌ whole-scene sketching (readability), hachure-style dense fills (compression shimmer), tiny text sketches

**Ink is the sibling, not the pencil:** `core/ink.js` gives `inkPath(pts, p, {size, thinning, seed, taperStart, taperEnd, color, alpha})` —
variable-width pressure strokes (pen/brush, not pencil) with a write-on reveal: `p` is the arc-length fraction,
drive it with `rv(o, n)`. `inkPts(pts, opts)` is the pure outline builder when you need the polygon itself.
Same seed law; tapered ends come to a point, untapered ends get round caps.

## Layout algebra — place by relationship, not by pixel trial-and-error

Measure first, then place: `arrangeRow(items, {cx, y, gap, valign, vanchor})` centers a row of measured `{w,h}` sizes on cx (per-item vertical alignment inside the tallest-item band); `arrangeGrid(items, {cx, y, cols, gapX, gapY})` flows reading-order items into a fixed-column grid with uneven rows centered; `nextTo(box, anchorBox, {side, buff, align})` attaches a box to an already-placed one; `alignTo(box, frame, {h, v, dx, dy})` aligns inside any frame (safe zone, card, canvas). All pure functions returning `{x,y,w,h}` — recompute every frame when animated; feed the returned boxes straight to `circumscribe`/`focusOn` when attention devices need target bounds. Stop hand-tuning x coordinates one compile at a time.
