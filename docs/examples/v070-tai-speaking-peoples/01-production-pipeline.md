# Production pipeline — how tai-speaking-peoples was made

Distilled from the session logs (`flow.md`, `story.md`) of the real production.
This is the narrative of what was actually done and why — the failures it
surfaced are catalogued separately in [02-upstream-lessons.md](02-upstream-lessons.md).

## 1. Scaffold

`new-project.py` into a folder **outside** the repo (`clips/my-first-video`),
keeping the repo as template source-of-truth — the "never edit engine in a
production" law starts here. Two Windows traps hit immediately:

- `py new-project.py …` failed via the Microsoft Store Python alias; plain
  `python` worked. (→ upstream fix: `run-py.mjs` resolution order)
- `npm ci` failed in Git Bash (`/bin/bash: …/npm: No such file or directory`);
  `npm.cmd ci` worked. (→ documented, not a code fix)

## 2. Script

The script went through several hands: a first agent draft, a friend's draft,
and three feedback rounds — mostly about factual precision (Altai theory is a
hypothesis, not settled; "ไท" vs "ไทย"; Kra-Dai vs Tai-Kadai naming) and about
the hook talking *to* the viewer instead of lecturing. Final shape: a verbatim
26-line monologue, narrator-only (`M`), no character lines.

Editorial rules that survived every round:

- Frame origins as **multiple waves over ~1,000 years**, not one migration
- Keep the Altai question as the hook but land on "more complicated than that"
- Language maps are not ethnicity maps — the footnote says so on screen

## 3. Scene plan

Eight clusters planned against the script (hook → family tree → southern
China/northern Vietnam → Laos/Shan/Thailand → NE India → origins & waves →
contact & blending → closing mosaic), later drawn as ~18 micro-scenes inside one
continuous visual system rather than disconnected shots.

## 4. Map data — two layers, two tools

The stock `mapdata.js` (coarse land/coast) wasn't enough: the film needed
country borders and named rivers.

- `tools/build_worldland.py` — `ne_10m_land` → `mapdata.js` (the parchment base)
- `tools/build_mapdetail.py` — `ne_10m` boundary lines + river centerlines,
  clipped to the story bbox and simplified deterministically →
  `mapdata-detailed.js` (~160 KB of geometry: 623 boundary segments, 66 named
  river groups)

Both files load in `index.html`/`preview.html` **after** `mapdata.js`, before
`story/style.js` — the only change to the scaffold pages. All map geometry is
public-domain Natural Earth; `data-src/` downloads stay out of the repo.

## 5. Voice production — external, grouped

Two voice passes happened:

1. **Scratch pass** — `tts-gen` with edge `th-TH-NiwatNeural`, one file per
   line, to get real timing early (the "stub → scenes → real mix" workflow)
2. **Ship pass** — Google AI Studio "Charon" narration, produced *outside* the
   pipeline from `voice-guide.md`: a paste-ready package with one chunk per
   segment, a fixed style instruction, and a `g<from>-<to>.wav` naming scheme
   that deliberately doesn't collide with the earlier `n*.wav` TTS files

Segments are **grouped** (e.g. `g000-001.wav` covers lines 0–1), 16 files for
26 lines — which is exactly why the strict `wordtimes` schema matters (a
per-line wordtimes file cannot be interpreted against grouped audio).

## 6. Visual system — "Living Palimpsest Atlas"

One rewrite of `story/style.js`, then ~15 directed iterations on real stills.
The system: procedural paper grain, schematic atlas base, constellation
clusters for language groups, uncertainty hatching, river-tree branching,
multi-wave migration threads, ledger cards, and a sediment/stratigraphy
timeline. `inkFigure()` gives deterministic paper-cut people — several scenes
were redirected wholesale on user feedback (a diagram became a populated
ancient city; a strata chart became a two-track evidence timeline).

Rules that held through every iteration:

- Everything stays a pure function of `t` — `srnd()` seeds, never `Math.random()`
- Backup `style.js` before each major rework (`style.backup-pre-*.js`)
- Still → motion test → QC loop; never render blind

## 7. Subtitle / timing QC — where the engine got fixed

- Verbatim long lines overflowed the 840px subtitle frame (worst ≈1004px).
  First accepted as a known exception, then **fixed properly upstream**:
  4-row balanced wrapping + heavier stroke + an `overflow` flag —
  `check-subs` went 26/26 green without cutting the script.
- Tempo moved 1.20 → 1.25 and **two scenes were cut entirely** (the
  status/revival scene and the blending scene) to land under 3:00. Cutting
  whole scenes worked cleanly because segment files map to scene ranges —
  the WAVs moved to `vo/unused-cut-scenes/`, not the bin.
- The grouped-segment `wordtimes.json` from the TTS pass misattributed words —
  root cause became the strict first-line-key schema upstream.

## 8. Publish / mux

Render in 6 parallel chunks, concat, mux with loudness verification. The AAC
true-peak overshoot (−1.3 dBTP measured against a −1.5 ceiling) forced a
`--verify-tp` workaround in production; the proper fix is `--tp-headroom`,
which landed upstream in 0.7.0. The music bed was digital silence — the QC
docs are honest that the bed-below-speech check was skipped, not passed.

Final file: 177 s, ~65 MB, loudness −15.51 LUFS, true peak −1.57 dBTP.

## 9. Social package

`distribution/posting-package.md` carries the shipped title options,
per-platform captions (Facebook throttles hashtags to 3–5), tag set, and cover
guidance. Covers were generated as standalone artwork (a bespoke painter
script, not video frames) — `preview/cover.jpg` in the example is the result.
