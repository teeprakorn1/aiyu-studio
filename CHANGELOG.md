# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-04

First stable release — a pure-render(t) canvas studio for deterministic talking-head documentaries, battle-tested by flagship productions in both aspect ratios. The development narrative is archived in [docs/history/02-v100-development.md](docs/history/02-v100-development.md); pre-release versions (0.1.0–0.9.0) live in [docs/history/01-pre-100-versions.md](docs/history/01-pre-100-versions.md).

### Added

- **Layered classic-script runtime** — `core/` kernel (base/registry/motion/camera/ink/paper/sfx) ← `features/` (characters, subtitles, cards, transitions, atmosphere, people, sketch, map, editorial, depth, props) ← `story/`; every visual is a pure function of `t` with seeded randomness only, so parallel chunks render bit-identical.
- **talk.js single timing truth** — scenes, subtitles, mouths and waveform all derive from one generated file; `mix-studio.py` rebuilds it from `dialogue.txt` + `segments.json`, never hand-edited.
- **Free-aspect output** — the canvas element is the single dimension truth: flipping two attributes to 1920×1080 makes rendering, parallel publish, mux, verification and contact sheets follow, with vertical output bit-identical.
- **Deterministic keyframe compiler** — `core/tracks.js` `track(keys)` anchored only to talk.js positions (`atLine`/`atWord`), never hand-authored seconds.
- **Arc-length motion paths** — `core/paths.js` constant-speed `pointAt`/`tangentAt` and exact-cut slices for map routes and moving props.
- **Layout algebra** — `core/layout.js` measure-first solvers `arrangeRow`/`arrangeGrid`/`nextTo`/`alignTo` ending per-pixel trial-and-error.
- **Caption rail/embed model** — rail subtitles with karaoke active word, `kwEmbed` keyword typography timed to the spoken word, scarcity validation via `embedGapsOK`.
- **Attention indication devices** — `indicate`/`circumscribe`/`focusOn`/`flash`/`passingFlash` — brief emphasis that leaves no permanent markup.
- **Motion vocabulary** — extended easings, stagger/loop helpers, within-scene motion grammar, temporal-supersampling motion blur (`--motion-blur`).
- **Full delivery pipeline** — `render` stills/video, `publish` parallel chunks with content-addressed `--cache` skipping, `mux` two-pass loudness with self-verification and atomic output.
- **QC gates** — `measure-subs` subtitle width/duration checks, `check-craft` quality measurement (hook speed, readability, dead stretches), mp4 structural verification.
- **Procedural audio** — `sfx.py` recipes and ambient beds, ducking bed mix, edge-tts narration with word-level timing.
- **Dev surfaces** — preview.html scrubber driving the same render(t), motion strip debugging tool, contact sheets.
- **Agent authoring skills** — `template/skills/` teaches the five laws and the runtime API inside every scaffolded project.
- **Examples** — `rat-prime-minister` (vertical bilingual flagship) and `ai-what-is-ai` (first landscape production, bilingual, shipping its full production logs); `examples/legacy/` frozen history.
- **Bilingual docs and community files** — English/Thai READMEs, topical docs tree, testing guide, MIT license.


### Fixed

- **Landscape-correctness bugs found by the first 16:9 production** — each fixed upstream with unit coverage, vertical output kept bit-identical; details in [docs/history/02-v100-development.md](docs/history/02-v100-development.md) and the production's `logs/bugs.md`:
  - measure-subs read the rail width from a vertical-only literal instead of the canvas
  - atmosphere star fields, hills and caption scrims used hardcoded vertical extents
  - source chips and metadata band assumed vertical type metrics
  - semantic string seeds produced NaN in ink and map modules
  - contact sheets assumed the vertical aspect when tiling frames

### Notes

- **New active example: `examples/active/ai-what-is-ai`** — the first landscape production (bilingual Thai/English AI-history mockumentary as a revised 1987 corporate-training film), shipping with complete production logs as part of the example. `tai-speaking-peoples` moved to `examples/legacy/`.
- Roadmap items completed in this release (layout algebra, caption rail/embed, chunk skipping, keyframe compiler + paths, landscape plumbing) are marked done in README.md.


[1.0.0]: https://github.com/teeprakorn1/aiyu-studio/releases/tag/v1.0.0
