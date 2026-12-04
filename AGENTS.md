# AGENTS.md — development rules for aiyu-studio

These rules bind humans and AI agents equally. See CONTRIBUTING.md for the contribution workflow.

## Architecture (the dependency direction is the law)

```
story/dialogue.txt + story/segments.json
      │
      ▼  mix-studio.py
talk.js + narration.wav            ← single timing truth: subs, mouths, scene bounds,
      │                              waveform all derive from talk.js and nothing else
      ▼  index.html (render) + preview.html (scrubber) load the same files in fixed order:
core/  ←  features/  ←  story/style.js + srchips.js
kernel    no cross-    the only layer an author edits
          feature deps
      │
      ▼  driven headless by the engine (thin shells over engine/lib/, run from project root)
render.mjs        stills / single-range video
publish.mjs       parallel chunks ─→ out/*.mp4
mux.mjs           chunks + narration.wav + bed + optional sfx.wav ─→ final.mp4 (loudness + self-verification)
measure-subs.mjs  subtitle QC — reads the same runtime
```

- Template runtime layers: `core/` (kernel — base/registry/motion/camera/ink/paper/sfx/runtime; shared text layout includes `measureTXTWidth()`, `measureTXTBlock()`, `blockTXT()`, and `paperCard()`) ← `features/` (character/subtitles/environment/cards/transitions + optional atmosphere/people/sketch/globe/tree/map/photo/props/editorial/depth) ← `story/` (style.js, srchips.js, dialogue.txt, segments.json — everything an author edits). Story configuration uses the explicit registry (`defineCharacters()`, `defineScenes()`, `definePeople()`, `defineSourceChips()`, `setFootnote()`); legacy global adoption exists only as a compatibility fallback. Lower layers never know about upper ones; features must not depend on each other (shared primitives belong in `core/base.js` or `core/paper.js`). Classic scripts only — ES modules are impossible over file://.
- `preview.html` loads the exact same scripts as `index.html` and drives the same `render(t)` — it is a debugging surface, not a second render path. Never implement preview-only rendering logic.
- `engine/lib/` — shared infrastructure: `cli-args.mjs` (the one CLI parser), `playwright-env.mjs` (browser resolution + launch fallback chain + page readiness), `render-page.mjs` (the one render-page setup), `frame-renderer.mjs` (still/video frame loops), `delivery.mjs` (frame rate + frame-grid duration policy), `ffmpeg.mjs` (process helpers), `encoding.mjs` (x264 option validation), `loudness.mjs` (filter graphs + measurement), `mp4-verify.mjs` (container structure), `chunking.mjs` (parallel boundary math and chunk job planning), `render-spec.mjs` (time specs and output names), `verify.mjs` (final-file QC gates), `concat.mjs` (concat list parsing), `exec.mjs` and `paths.mjs` (PATH-only executables and containment), `python.mjs` (the one Python resolution order), `talk.mjs` (generated talk parsing); Python helpers in `mix_audio.py` (parsing, trimming, envelopes), `timeline.py` (timeline planning), `exec_path.py` (PATH-only executables), and `sfx.py` (procedural SFX synthesis — stdlib + ffmpeg). Never duplicate logic that lives here.
- Engine scripts are thin shells over `engine/lib/` and run from the **project root** (CWD); npm scripts in package.json are the stable user interface — documentation must teach them, not raw `node engine/...` invocations.

## The five laws

1. **Determinism law** — every visual function must be a pure function of time `t`. No `Math.random()`/`Date.now()` in render paths; use seeded randomness (`srnd` in `core/base.js` — integer-arithmetic hash of a numeric seed or semantic dotted string key, bit-exact across JS engines). Violating this breaks parallel chunk rendering — enforced by `tests/e2e/determinism.test.mjs`.
2. **talk.js is the only timing truth** — scenes, subtitles, mouths, waveform all derive from it. Never invent a second timing source. Never hand-edit talk.js; always re-run `mix-studio.py`.
3. **DRY across engine** — logic used by 2+ engine scripts lives in `engine/lib/`. Copy-paste between scripts is a defect. Logic trapped inside an executable script is equally a defect — it is untestable by construction.
4. **Never edit engine inside a production project** — fix the template, re-copy. Otherwise projects drift.
5. **Verification gate** — a change is done only when: `npm test` is green (unit: node + python), `node --check` passes for every touched engine script, and `npm run test:e2e` passes for changes touching the engine, runtime, or scaffold. Visual output must be unchanged unless intended — intended visual changes rewrite the golden stills with `AIYU_WRITE_GOLDENS=1`, review them by eye, and record the reason in CHANGELOG.md.

## JavaScript API documentation policy (mandatory)

- Every exported/public function in `template/core/`, `template/features/`, and `engine/lib/*.mjs`: full JSDoc with `@param`/`@returns` **including units** (seconds, px, 0..1).
- Every runtime and engine JavaScript file: `@file` header — one-line purpose + usage example for CLI scripts.
- Internal one-line helpers may use a plain comment instead.

## Naming

- Engine scripts: kebab-case, no version suffixes (`publish.mjs` not `publish-v4.mjs`). Version fossils are forbidden in new files — and in defaults: publish `--out` defaults to `v1`, never a fossil like `v4`.
- `engine/lib/` modules: kebab-case `.mjs`, one concern per file.

## Testing (see docs/testing/ for the full guide)

- Tests live in `tests/` at the repo root and are **not** copied into scaffolded projects.
- Zero new dependencies: `node:test` + python `unittest` only.
- New pure logic → unit test. New visual behavior → golden stills cover it; do not write pixel-value assertions. Uncertain placement → read `docs/testing/01-test-strategy.md` first.

## Documentation and examples

- Docs live in `docs/` in topical folders (`getting-started/`, `authoring/`, `delivery/`, `examples/`, `testing/`, `history/`) — each folder has a README index, files are numbered in reading order. A change that alters behavior must update the matching doc in the same change.
- `template/skills/` teaches these laws and the runtime API to coding agents inside scaffolded projects — a rule or API change must sync the matching skill in the same change. Stale skills are worse than none: agents follow them confidently.
- `examples/legacy/` is frozen history — never edit the productions there, not even to "fix" them to current conventions. Their file layouts are fossils on purpose. Modern references belong in `examples/active/`.

## Runtime and engine rules (1.0.0)

- Features draw through `registerOverlay(order, fn)`; `core/runtime.js` never calls feature functions by name.
- External tools (`ffmpeg`, `ffprobe`, Python) resolve from PATH only (`engine/lib/exec.mjs`, `engine/lib/exec_path.py`). Never spawn a bare name that the project folder could shadow.
- User-supplied paths (`--page`, concat entries) must stay inside the project (`engine/lib/paths.mjs`).
- `render` and `publish` never overwrite an existing version without `--force`.
- `mux` refuses an existing output without `--force` and publishes atomically only after verification passes. An existing `sfx.wav` is an optional third audio input; without it, mux keeps the two-input narration + bed graph.
- The Chromium sandbox stays on. `AIYU_CHROMIUM_NO_SANDBOX=1` is the only opt-out, for root-in-container use.
- Goldens: a missing golden fails the suite. `AIYU_WRITE_GOLDENS=1` writes them after an intentional visual change, with the reason recorded in CHANGELOG.
- Accepted exception: `core/runtime.js` adopts the legacy `CH`/`PCH`/`SC`/`SRCCHIPS`/`FOOTNOTE_TEXT` globals so `examples/legacy` keeps working. New code uses the registry.
- JSDoc with every parameter and a return is enforced by `tests/unit/architecture.test.mjs` for exported functions in every `core/` and `features/` module and every `engine/lib/*.mjs` export; the same test enforces the `@file` header on every runtime and engine JavaScript file.
