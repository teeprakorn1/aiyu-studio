# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.8.0] - 2026-12-02

Feature and correctness release — deterministic integer randomness, richer map/vector vocabulary, and an opt-in editorial layer (SFX, transitions, impact motion). **Breaking:** `srnd` now uses integer arithmetic; composition and timing are unchanged, but decorative scatter/jitter/grain patterns land differently. Goldens were rewritten for this reason.

### Added

- **Runtime editorial layer:** `core/sfx.js` line/word-keyed SFX declarations (`sfxCue`/`sfxWord`) resolved offline against talk.js, built with `npm run sfx`, and mixed as an optional third mux input; opt-in `defineTransitions()` (`ink`/`flash`) with scene-local `st`/`sd`; deterministic `shakeAmp`/`stampIn`/`breath` motion helpers.
- **Runtime randomness:** `srnd` accepts semantic string keys (`srnd('motes.7.3.x')`) while numeric seeds remain compatible.
- **Runtime maps:** `defineMap` regions/routes; `mapRoute`, `mapRoutePoint`, `mapTag`, `mapRegion`, `mapRegionReveal`, and `mapImage` for atlas narratives, region lighting, and geo-rectified raster basemaps.
- **Runtime vector vocabulary:** `core/ink.js` variable-width ink outlines and write-on strokes; `morphPts`/`morphRegion` closed-shape morphing; `camAt`/`mixPose` camera tours; optional `features/photo.js` for Ken Burns beats, evidence cards, and leader lines. Techniques adopted from perfect-freehand and flubber — see docs/acknowledgements.md.
- **Engine:** shared frame-grid duration policy (`engine/lib/delivery.mjs`), extracted render-page/frame-loop modules, and shared Python interpreter resolution (`engine/lib/python.mjs`).
- **Tests:** new deterministic coverage for srnd, morphing, ink, SFX, transitions, choreography, delivery, rendering, Python resolution, version sync, and parallel-chunk seams.
- **CI:** weekly Dependabot PRs for npm, pip tooling, and GitHub Actions.

### Changed

- **Breaking:** `srnd` reimplemented as integer arithmetic (FNV-1a + Mulberry32), replacing the non-bit-exact sine hash; see Upgrading for the visual compatibility impact.
- **Examples:** `examples/active/tai-speaking-peoples` modernized onto upstream `features/map.js`, with film-specific vocabulary kept local.
- **Engine:** `publish` duration overrides and talk.js-derived duration follow the 30 fps frame grid instead of padding to whole seconds.
- **Tests/docs:** JSDoc enforcement expanded to all core/features/engine-lib exports; unit tests are glob-discovered; mux examples carry `--concat`; Python/PATH guidance corrected.
- **Docs/skills:** synced for SFX, transitions, scene-local timing, choreography, `srnd`, morphing, ink, and the new modules.

### Fixed

- `render.mjs` initial viewport matches the vertical canvas instead of transposing width/height.
- `render` fails fast with ffmpeg diagnostics when the encoder dies mid-render instead of hanging or crashing on EPIPE.

### Upgrading from 0.7.1

- Re-rendered output differs in decorative scatter/grain/jitter patterns. Pin the previous engine if byte-similar output matters; otherwise re-tune visually tuned seeds by eye.
- Numeric seeds still work. When touching scatter code, prefer dotted string keys for self-documenting, collision-resistant channels.
- Delete copy-pasted local `srnd` definitions in `story/style.js`; they shadow the fixed primitive with the retired sine hash.

## [0.7.1] - 2026-12-02

### Added

- **Mux overwrite protection and atomic output:** `mux` refuses an existing `--out` unless `--force` is passed, matching the `render`/`publish` rule. The output is written to `<out>.partial.mp4` and renamed into place only after every QC gate passes — an interrupted or failed mux no longer leaves a half-written file that looks like a finished render.
- **Adaptive mux video path:** chunks rendered by the current engine already carry limited-range BT.709 delivery color, so mux stream-copies the video instead of re-encoding it — no second lossy encode, and a mux of delivery-form chunks finishes in seconds. Because copying never decodes the bitstream, mux verifies the copy by decoding every frame once. Legacy untagged chunks and mixed sets (for example untouched chunks copied across an engine upgrade when fixing one scene) are re-encoded once through the concat filter, which applies the delivery color conversion per input — legacy chunks are interpreted as full-range BT.601, delivery chunks pass through unconverted — so every combination stays color-correct.
- **Tests:** `outputs`, `encoding` (delivery color graph + concat graph), and extended `verify`/`engine-cli` suites covering chunk evaluation, video-path planning, and the mux overwrite guard.

### Changed

- `render` now applies the delivery color graph and BT.709 tags while encoding each chunk; the same conversion previously happened during the mux re-encode. The delivered pixels are the same conversion result, encoded once instead of twice — goldens unchanged.
- `engine/lib/outputs.mjs` (`assertFreshOutputs`) — the overwrite guard shared by render, publish, and mux.
- `finalAudioGraph` accepts explicit narration/bed input indices for the per-input re-encode layout; defaults unchanged.

## [0.7.0] - 2026-12-02

Production-hardening release — the first `examples/active/` production (`tai-speaking-peoples`, a 2:57 atlas-style documentary) shipped on this codebase; every issue it surfaced was fixed upstream. **Breaking:** `wordtimes.json` keys must be the first line of their segment — interior keys used to silently misattribute words. Goldens unchanged: all visual changes stayed within tolerance.

### Added

- **Runtime:** `features/map.js` — regional cartography ported from `thai-origins`, generalized for `MAPDATA_DETAIL`: `defineMap()` (projection + geodata + gazetteer + palette, Path2D built once with the tiny-islet filter), `mapX`/`mapY`, the toggleable layered `mapBase` recipe, `focusCam` geo-anchored camera, `cityMark`, `organicBlob`, `flowPath` — relief as archival `hachures` or seeded contour `patches`. Optional module; pure helpers exported for tests.
- **Examples:** `examples/active/tai-speaking-peoples/` — first current-architecture example: two-layer Natural Earth mapdata, atlas scenes, migration waves, grouped narration (`tempo 1.25`), source chips, social package. Source overlay only; notes in `docs/examples/v070-tai-speaking-peoples/`.
- **Runtime:** `defineSourceChips(rows, layout?)` accepts an optional deterministic layout object — chip position is now story config instead of a `core/runtime.js` patch. Defaults unchanged.
- **Mux:** `--tp-headroom` (default `0.3` dB) — `--loudness-tp` is now the post-encode delivery ceiling (default −1.5 dBTP); loudnorm targets `ceiling − headroom` so AAC overshoot no longer fails verification.

### Changed

- **Subtitles:** up to 4 rows (`SUB_MAX_ROWS`) with true 4-way partitioning, `SUB_STROKE` 10 → 4, natural-rows fallback, and an `overflow` flag reported by `check-subs` — fixes verbatim lines up to ~1000 px that had no legal layout. Only affected lines render differently; goldens stayed in tolerance.
- **Windows:** `engine/run-py.mjs` resolves `python` → `python3` → `py` (was `py` first — it can hit the Microsoft Store stub). `PYTHON` still overrides.
- **Docs/skills:** synced for `npm.cmd` on Git Bash, `PYTHON`, the grouped wordtimes schema, `--tp-headroom`, 4-row subtitles, chip layout, and `features/map.js` (04-maps.md rewritten for the feature API). The wrong "use −2.0 for overshoot" advice in 01-qc-publish.md was corrected.

### Fixed

- **`engine/lib/timeline.py`:** stub timing scales the char-count estimate by `1/tempo`; `apply_wordtimes` enforces the first-line-key schema — interior keys raise an actionable error instead of silently misattributing words.
- **`engine/mux.mjs`:** AAC encode overshoot (~0.1–0.3 dB) no longer fails the verify ceiling — see `--tp-headroom` above.
- **`engine/lib/playwright-env.mjs`:** launches pass `--disable-accelerated-2d-canvas` — accelerated canvas picked GPU vs CPU raster paths per process, drifting ~70 px between identical frames; software rasterization makes `render(t)` bit-stable across chunks.

### Upgrading from 0.6.0

- **`wordtimes.json`:** grouped segments must key by segment first-line with segment-relative times — regenerate with `tools/auto-segment` or `tools/phoneme-align`. Per-line files unaffected.
- **Source chips:** no action — to move chips, pass a layout object to `defineSourceChips` in `story/srchips.js` instead of patching `core/runtime.js`.
- **Mux:** drop any `--verify-tp` overshoot workaround — headroom now covers AAC encode.

## [0.6.0] - 2026-11-27

Feature release — geographic and hierarchical scene vocabulary: a rotating dot-matrix globe with real lat/lon arcs, tidy tree diagrams for lineage stories, and deterministic simplex noise for organic motion. **Breaking:** `mixHex`/`hexA` now validate their color inputs strictly. Existing correct productions render pixel-identical output — the goldens are unchanged.

### Added

- **Runtime:** `features/globe.js` — optional dot-matrix globe (`dotGlobe`, `globeArc`, `globeMark`) with real lat/lon coordinates, a baked 1-bit landmask, fibonacci-lattice dots, bezier great-circle arcs, and silhouette-culled markers. ~2 ms/frame at default density. Technique adapted from cobe (MIT); see docs/acknowledgements.md. Guide: `docs/authoring/06-globe.md`.
- **Runtime:** `features/tree.js` — optional tidy tree diagrams (`treeDiagram`, `treeLayout`) for lineage/succession/branching stories: Reingold-Tilford layout (overlap-free, plates auto-sized from the layout spacing), depth-first spring reveal driven by `rv()`. Technique adapted from d3-hierarchy (ISC); see docs/acknowledgements.md. Guide: `docs/authoring/07-trees.md`.
- **Runtime:** `noise2(x, y)` — deterministic 2D simplex noise, about -1..1. It uses integer hashing and IEEE arithmetic only (no trigonometry or sqrt), so its values do not depend on engine-specific math approximations. The demo does not call it yet.
- **Docs:** new authoring guides `docs/authoring/06-globe.md` and `docs/authoring/07-trees.md`. `docs/acknowledgements.md` now records the library study rounds behind this release — cobe and d3-hierarchy adopted as technique, chroma.js color mixing and city-roads geographic visuals evaluated and rejected with measured reasons.
- **Tests:** new `globe`, `tree`, `base-noise`, and `base-color` unit suites. The determinism e2e fixture now exercises the optional modules (globe, tree, people, sketch annotations, karaoke), proving parallel-chunk bit-identity for all of them.

### Changed

- **Breaking:** `mixHex` and `hexA` accept only `#rrggbb` colors and throw `TypeError` for anything else (`#fff`, `#ff000080`, color names, `rgb()`). A non-number or non-finite `p` or alpha throws, and finite values outside 0..1 are clamped. Valid input returns the same strings as before.
- **Skills:** `aiyu-cinematic` teaches the globe and tree modules; `aiyu-authoring` documents the strict color contract and `noise2`.

### Fixed

- `mixHex` and `hexA` returned wrong colors without an error: `mixHex('#fff', '#000', 0)` gave `rgb(0,15,255)` instead of white, a color name gave black, `hexA('red', .5)` dropped the alpha, an 8-digit hex produced negative channels, out-of-range `p` produced negative channels, and out-of-range alpha was passed through unclamped.

### Upgrading from 0.5.0

- Scan existing `story/style.js` files for `mixHex`/`hexA` calls that pass anything but six-digit hex — they now throw instead of silently producing wrong colors. Expand shorthand (`#fff` → `#ffffff`) and the scene renders exactly as 0.5.0 did.
- The globe and tree modules ship inside `template/`; projects scaffolded before 0.6.0 can adopt them by copying `features/globe.js` and `features/tree.js` into the project and adding the two `<script src="features/...">` tags (after `features/people.js`) in both `index.html` and `preview.html`.

## [0.5.0] - 2026-11-27

Correctness and hardening release. **Breaking:** stricter speaker IDs, numeric flags and mux QC; existing renders are protected from accidental overwrite. `t2.000.jpg` was regenerated after the font-loading fix.

### Added

- **Runtime:** `fitTXT` for text fitting, `renderPortrait` for registered portraits, and ordered `registerOverlay` draw stages.
- **Tests and CI:** Windows coverage, e2e failure artifacts, and stronger determinism, scaffold, and golden checks.

### Changed

- **Breaking:** `mux` now fails on QC errors (loudness, true peak, frame count, output shape, or measured bed gap); dialogue speaker IDs must be one Unicode letter or digit; numeric flags require valid values; `render` and `publish` require `--force` to replace existing output.
- Runtime timing/configuration is stricter and more deterministic: `defineScenes()` validates boundaries, `mouthFor()` clamps its output, and `rain()` accepts explicit time. Engine logic now lives in tested `engine/lib/` modules; unused `out/cues.json` output was removed.
- Root and scaffolded projects require Node.js 20 or newer. Missing visual goldens now fail tests unless explicitly regenerated with `AIYU_WRITE_GOLDENS=1`.
- Gemini and ElevenLabs are verified with one Thai sample each (`gemini-3.8-flash-tts` / Kore; `eleven_v4` / Sarah). Other voices and languages remain untested; ASR heard Gemini's `นี่` as `มี`, though it was judged clear by ear.

### Fixed

- Fixed timeline gaps and trimmed-audio word offsets; corrected karaoke highlight drift and first-frame font loading.
- Fixed CTC alignment offsets/final-token loss, Gemini Interactions response handling, and ElevenLabs request format/Thai model selection. `tts-gen --list-voices edge` now lists voices.
- Failed renders clean up partial files; `publish` stops child renders on Ctrl+C; `measure-subs` honors `--browser` and closes the browser reliably.

### Security

- Chromium sandbox is enabled by default (`AIYU_CHROMIUM_NO_SANDBOX=1` opts out); external tools resolve from PATH only; user-supplied page and concat paths are confined to the project.
- TTS keys use auth headers, not URLs or error text. GitHub Actions use commit-SHA pins.

### Upgrading from 0.4.0

- Rename speaker IDs longer than one character (including matching TTS config and voice filenames); pass `--force` only when replacing output; provide values for numeric flags.
- Check scripts that invoke `mux`: QC failures now return a non-zero exit code.

## [0.4.0] - 2026-11-26

Feature release — word timing everywhere (karaoke, keyword-beat reveals, three generator paths), TTS generation, auto-ducking, hand-drawn sketch annotations, agent skills, and preview quality-of-life. No breaking changes.

### Added

- Runtime & scenes:
  - `rvw(o, n, needle)` / `wordT(ln, needle)` in `core/motion.js` — keyword-beat reveals: scene elements pop when the keyword is SPOKEN, not at line start; falls back to `rv()` exactly when word timing is absent
  - `features/sketch.js` — hand-drawn annotation primitives (line/rect/circle/arrow/underline) on `srnd` (rough.js technique, zero deps); role-derived seeds keep parallel chunks bitwise-safe, optional quantized `boil` for squigglevision
  - Karaoke subtitle mode — `SUB_KARAOKE` in style.js highlights spoken words left-to-right (default off)
  - Spring subtitle entrance — exact damped-spring pop on subtitle blocks (golden stills re-initialized)

- Voice & word timing:
  - `tools/tts-gen/` — optional multi-provider TTS: per-line `vo/*.wav` with exact-by-construction `segments.json` and word timing; edge-tts verified live (free, keyless, Thai — word timing is voice-specific, detected at runtime), ElevenLabs/Gemini experimental
  - `tools/auto-segment/` — optional whisper-based drafter of `segments.json` + sliced `vo/*.wav` from one long recording per speaker; now also emits `wordtimes.auto.json` — karaoke timing for recorded voices, zero new deps; manual workflow untouched
  - `tools/phoneme-align/` — optional heavy-deps-isolated wav2vec2 forced alignment of vo files against their known transcripts (no ASR); phoneme-grade word timing, Thai model verified live
  - `mux.mjs --bed-duck` — sidechain auto-ducking: the music bed dips under speech and rises in pauses (opt-in; tunables `--duck-*`)

- Agent experience & docs:
  - Agent Skills pack in `template/skills/` (`aiyu-authoring` / `aiyu-pipeline` / `aiyu-cinematic`) — operational rules for coding agents, with ❌/✅ pattern tables, gates, and self-checks
  - `preview.html` A-B loop marks (`[`/`]`/`\`) and a scene-jump menu built from the registered scene table
  - `docs/authoring/05-parameterized.md` — data-driven variants pattern under an audio-derived timing backbone
  - `docs/acknowledgements.md` — provenance of every influence (remotion, aiyu-multi-agent, MoneyPrinterTurbo, whisperX, rough.js): what was adopted, what was rejected, and why

## [0.3.1] - 2026-11-26

Bugfix and hardening release — no intentional visual output changes; determinism and golden stills remain green.

### Added

- Runtime registry in `core/registry.js` (`defineCharacters()`, `defineScenes()`, `definePeople()`, `defineSourceChips()`, `setFootnote()`) — explicit story configuration replacing hidden globals; legacy `CH`/`SC`/`PCH` globals still work as a compatibility fallback
- Committed root and template `package-lock.json` — scaffolded projects install with `npm ci`; CI uses the locked Playwright version
- `engine/run-py.mjs` cross-platform Python launcher, `engine/lib/encoding.mjs` x264 validation, `engine/lib/talk.mjs` safe talk parsing, `engine/lib/mix_audio.py` importable audio helpers

### Changed

- Runtime files are IIFE-wrapped with explicit `globalThis` exports — no more cross-script lexical redeclaration crashes, still classic-script `file://` compatible
- `publish.mjs` reads duration from `talk.js` automatically (ceiled); `--duration` is now just an override
- e2e tests exercise the real npm-script interface; golden comparison uses pixel drift instead of JPEG byte size

### Fixed

- `publish` referenced nonexistent `meta.totalSec`, rounded duration down (truncating the ending), silently dropped `--crf`, and accepted invalid chunk counts/unknown flags
- `render` lacked `--help` and input validation, ignored ffmpeg exit codes, and could report success on missing/empty output
- `mix-studio.py` used asserts and silent failures for malformed dialogue, bad segment coverage, invalid settings, and voice path traversal; generated `talk.js` could break out of its script tag on `</script>` in dialogue
- `mux` accepted invalid loudness/encoding values and inverted verification regions; ffmpeg stderr capture was uncapped
- `preview.html` injected dialogue via `innerHTML`; character/personTH resolution was coupled through hidden globals

## [0.3.0] - 2026-11-26

Architecture release — engine and template restructured into testable layers, plus live preview, spring motion, Chromium support, and a full test pyramid. **Breaking for scaffolded projects** — see Upgrading.

### Added

- `preview.html` — live scrubber in the browser (`file://`, no server): waveform timeline, per-line/scene markers, click-drag seeking, speed control, keyboard transport. Real mode uses true narration peaks (`wave`/`waveDur` now embedded in `talk.js` by `mix-studio.py`); stub mode synthesizes the waveform from line envelopes
- Motion curves `easeInOut` / `easeBack` / `easeElastic` / `springy` — deterministic pure functions, safe for parallel chunk rendering
- Full test pyramid — `node:test` units (`engine/lib`, motion curves, python audio math), e2e (pipeline smoke, determinism sha256, golden stills, preview transport), GitHub Actions workflow — separate fast unit / slow e2e jobs, npm scripts as single source of truth, version-keyed chromium cache, per-ref concurrency. Zero new dependencies
- npm scripts in scaffolded projects — `mix` / `stub` / `stills` / `render` / `publish` / `mux` / `check-subs`
- `AGENTS.md` — development rules: dependency direction, the five laws, mandatory JSDoc, naming rules

### Changed

- **Breaking — engine layout:** scripts live in `engine/` inside projects and resolve from the project root; renamed `publish-v4.mjs` → `publish.mjs`, `mux-v4.mjs` → `mux.mjs`, `mix_studio.py` → `mix-studio.py`; shared logic extracted into `engine/lib/` (`cli-args` / `playwright-env` / `ffmpeg` / `loudness` / `mp4-verify` / `chunking`)
- **Breaking — template runtime:** monolithic `rig.js` split into 3 layers `core/` ← `features/` ← `story/`; author inputs moved to `story/` (`mix-studio.py` reads `story/dialogue.txt` + `story/segments.json` by default); hidden `people.js` → `atmosphere` dependency removed (shared color/random primitives now in `core/base.js`)
- **Docs restructured** into topical folders with numbered files and per-folder indexes — `getting-started/` `authoring/` `delivery/` `examples/` `testing/`; all guides now teach the npm-script interface and the preview-first safe-zone workflow, and the pyramid is documented end to end (strategy → unit → e2e → CI)
- **Examples reorganized** into `examples/active/` (future productions on the current architecture) and `examples/legacy/` — v0.1.0/v0.2.0 snapshots kept byte-identical as historical documents with era banners — documented in versioned folders under `docs/examples/` including full production notes for both films; do not copy their file organization
- Chrome-only → Chrome **or Chromium** — automatic fallback chain (installed Chrome → playwright headless shell → full chromium); override with env `CHROME_PATH` or `--browser=path`, forwarded to every parallel chunk
- Cards and `pop()` now scale with `springy` — physical ~20% overshoot settle out of the box; all other visuals unchanged

### Fixed

- `new-project.py` crashed when `engine/` contained a directory (`__pycache__`)
- `regionSpec` rejected whitespace-padded time regions
- Stub-mode preview showed an empty waveform — lines now render as presence blocks
- `publish.mjs` default `--out` prefix was the fossil `v4` — now `v1`

### Upgrading from 0.2.0

- Copy `engine/` (whole tree), `template/core/`, `template/features/`, `template/preview.html` into existing projects; move `dialogue.txt`/`segments.json`/`style.js`/`srchips.js` into `story/`; replace `index.html`; delete the old flat engine scripts, `rig.js`, `atmos.js`, `people.js`
- `style.js` content needs no changes — every function keeps its global name
- Re-run `mix-studio.py` in real mode to embed the waveform; re-check stills (card entrances now bounce)

## [0.2.0] - 2026-11-26

Cinematic upgrade — techniques proven in the `thai-origins` production, extracted into two optional template modules.

### Added

- `template/atmos.js` — cinematic atmosphere library: multi-stop skies, haze, hills/trees/clouds/birds, living water, smoke, motes, film grain, vignette, caption scrim. Deterministic and chunk-parallel-safe
- `template/people.js` — `personTH()` realistic human renderer: ~5.5-head proportions, jointed limbs, correct alternating walk cycle, config-driven characters. An alternative to rig's mascot `person()`
- `examples/thai-origins/` — complete production code: animated parchment map, dusk city scenes, bespoke thumbnail painter
- `docs/guide-cinematic.md` + `docs/guide-map.md` — deep dives into the techniques above
- `rv(o, n)` — line-scoped reveal helper in rig.js (exported via `window`, like the modules)
- `mux-v4.mjs --verify-tp` — verify true peak against the −2.0 dBTP delivery ceiling instead of the loudnorm target, which AAC always overshoots

### Changed

- `template/index.html` loads `atmos.js` and `people.js` (optional)
- `rig.js` `person()` API is unchanged; its walk animation is fixed (see Fixed)
- `mux-v4.mjs` writes `final.mp4` in the project folder by default (was `../video/output.mp4`)
- `mux-v4.mjs` bed-vs-speech check runs only when `--pause` and `--speech` are passed

### Fixed

- `rig.js` `person()`: legs swung in unison instead of alternating
- `rig.js` `shot()`: mouth envelope no longer holds its last value during gaps between lines
- `render.mjs`: the `pageerror` listener is attached before page load, so script errors are reported; the default output name was a non-English placeholder left over from the source production, now `video`
- `mux-v4.mjs`: removed production-specific default verification timestamps
- `measure-subs.mjs`: overflow threshold now matches the rig's 840px frame limit
- Template demo: quote card no longer re-animates on every following line

### Upgrading from 0.1.0

- Copy `engine/*` and `template/rig.js` into existing projects to get the walk, mouth and render fixes
- Existing `style.js` files need no changes; `rv()` and the cinematic modules are optional

## [0.1.0] - 2026-11-26

First public release — extracted from the real production of `jensen-legend` (v3–v7), verified end-to-end.

### Added

- Five reusable engine scripts: `render.mjs`, `publish-v4.mjs` (parallel chunks), `mux-v4.mjs` (2-pass loudnorm −15.5 LUFS + ffprobe verify), `mix_studio.py` (generic, reads `dialogue.txt` + `segments.json`, stub mode), `measure-subs.mjs`
- Single timing backbone: everything derives from generated `talk.js` — subtitles, scenes, mouth envelopes
- `rig.js` with full JSDoc: characters, cam() camera, Thai/English auto line-breaking subtitles, source chips, card props
- Speaker-aware lip sync — mouths follow only the character's own lines
- `new-project.py` one-command scaffolding (includes ready `.gitignore` in generated projects)
- `template/` skeleton with a 3-scene demo that renders out of the box + Kanit fonts with full `OFL.txt`
- Bilingual docs: English + Thai READMEs, guides in `docs/`, real demo frames, pipeline diagram, linked production video
- Community files: MIT LICENSE, CONTRIBUTING.md, Contributor Covenant 2.1
- `examples/jensen-legend/` reference implementation (code only)


[Unreleased]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/teeprakorn1/aiyu-studio/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/teeprakorn1/aiyu-studio/releases/tag/v0.1.0
