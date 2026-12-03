# Upstream lessons and engine changes

## Fixed upstream

### Shared multiline text and measure-first paper labels

The production initially implemented `blockTXT()` and `chip()` in its story visual
system because the runtime only offered single-line `TXT()`/`fitTXT()`. That made
measure-first bilingual labels possible, but duplicated general-purpose rendering
logic in the example. The shared runtime now provides `measureTXTBlock()` and
`blockTXT()` in `core/base.js`, plus `paperCard()` in `core/paper.js`; the example's
`chip()` is now only a thin style adapter over `paperCard()`. The card grows if copy
cannot fit at the minimum font size instead of clipping it.

The same audit found the story's custom thread dash loop could use the existing
`stitchPath()` open-polyline API. The shared visual system now delegates that seam too,
while retaining its production-specific fray strokes and paper composition.

### edge-tts no-boundary fallback

`tools/tts-gen/lib_providers.py` previously tried `WordBoundary` and then `SentenceBoundary`. Live production exposed a third failure mode: some voices reject boundary requests but can still synthesize ordinary audio. The provider now retries once more without any boundary parameter, returning untimed audio instead of losing the line.

A mocked provider unit test in `tests/unit/tts_gen_test.py` verifies the exact fallback order:

1. `WordBoundary`
2. `SentenceBoundary`
3. boundary omitted

This fix lives in the template repository, not in either production workdir, per the engine-drift rule.


### Karaoke row registration and spacing

The first Thai final exposed a second karaoke defect: even when fragments were drawn as whole strings, each fragment was positioned with independently measured widths. Thai vowels/tone marks shape across a continuous run, so those positions did not exactly match the centered base row and the highlight could overlap the white glyphs.

`template/features/subtitles.js` now redraws the **full row** inside clipped spoken-prefix and active-word regions for every script. This keeps Latin spacing fixed and preserves Thai/Lao/Khmer/Myanmar shaping; approximate width measurement can move the color boundary but cannot reposition or overlap glyphs. The active word uses a brighter tint without scaling or shifting it. Golden coverage includes a Thai highlight at t=0.5 and Latin spacing at t=5. The Thai production was republished after the complex-script fix; the later shared Latin-spacing change is present in the current source overlay and stills, not in the external English final.

## Production workaround, not an engine bug

`th-TH-PremwadeeNeural` continued to fail for the rat lines even after the fallback. Short unrelated probes sometimes succeeded, so this appeared to be voice/service instability rather than a deterministic tool bug. The production solution was casting `en-US-AvaMultilingualNeural` for the Thai rat lines. That choice preserved reliable synthesis and word timing, at the cost of a less native Thai voice than Premwadee would have provided.

## Test coverage added

- structural source-overlay tests in `tests/unit/rat-prime-minister.test.mjs`
- deterministic full-cycle repetition and loop-seam tests in `tests/unit/rat_bed_test.py`
- installer dependency-preflight coverage in `tests/unit/rat_install_test.py`
- edge fallback coverage in `tests/unit/tts_gen_test.py`
- clean-scaffold rat example e2e coverage in `tests/e2e/rat-example.test.mjs`, wired into `npm run test:e2e`

### Complex-script subtitle vertical metrics

Latin-tuned subtitle metrics (`pillH` 1.12x, row spacing 1.18x font size) made multi-row Thai pills collide vertically — Thai vowel signs and tone marks extend far above and below the baseline. `subVMetrics` in `template/features/subtitles.js` now gives complex-script lines a 1.34x pill and 1.46x spacing; the Latin sizing metrics remain unchanged. Goldens cover both Thai vertical clearance and Latin karaoke spacing.

## Production lessons from the 2.0 visual upgrade (no engine changes needed)

### Measure-first typography is mandatory for bilingual overlays

The first version sized paper chips first and fitted text into them. Thai copy is longer than English in different places, so fixed containers overflowed in one language or the other — and `\n` inside copy strings did not render as line breaks because `fitTXT` is single-line. The rewrite measures every string first and builds the chip around the measured text (`chip()`), with multi-line `blockTXT` for posters, documents, and box copy. The paper cards expand if text cannot fit at the minimum size; authors still need explicit line breaks for `blockTXT` rows.

### Multiplane dollies magnify authored coordinates

`planeKeys` z-dollies scale the character plane around screen center (z 1.8 ≈ 1.22x at scene end). Content authored near the frame edge silently leaves the frame by the end of the scene — the first version's clipped posters and selection highlights were this, not bad x positions. The upgrade reduced dollies to z 1.1 and positions edge-sensitive text with the end-of-scene projection in mind.

### Draw order is a composition tool

The closing gag only read once the rat was drawn BEFORE the power box, so the box front occludes his lower body and he genuinely sits inside it. Ministry chips moved from floating labels (which collided with heads) to nameplates on the table — the same information, but anchored to the physical prop they describe.
