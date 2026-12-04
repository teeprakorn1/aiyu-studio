# 🎬 aiyu-studio

**[English](README.md) | [ไทย](README.th.md)**

**Video-as-code for voiced documentaries.** Write scenes in JavaScript, narrate with TTS, and render publish-ready videos for Reels, TikTok & YouTube — vertical 1080×1920 or landscape 1920×1080, no video editor, no timeline scrubbing, no manual subtitle sync.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg?style=for-the-badge)](CHANGELOG.md)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg?style=for-the-badge)](#requirements)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=for-the-badge)](#contributing)

<table>
  <tr>
    <td><img src="docs/images/flagship-broadcast-en.jpg" width="250" alt="Sarakhan state broadcast from the rat-prime-minister example"></td>
    <td><img src="docs/images/flagship-campaign-en.jpg" width="250" alt="Rat prime minister's campaign posters and paper stage"></td>
    <td><img src="docs/images/flagship-transparency-en.jpg" width="250" alt="The empty Transparency Office from the rat-prime-minister example"></td>
  </tr>
  <tr>
    <td align="center"><sub>Sarakhan state broadcast</sub></td>
    <td align="center"><sub>Campaign promises</sub></td>
    <td align="center"><sub>The Transparency Office</sub></td>
  </tr>
</table>

<sub>Selected scene stills from the bilingual rat-prime-minister example — all characters, props, captions and paper textures are rendered by the Canvas 2D runtime. <a href="examples/active/rat-prime-minister/README.md">Explore the example and run its installer.</a></sub>

**▶ [Watch: ทำไมเจนเซนหวงถึงหายไป 11 วัน? — a real production made with this pipeline](https://youtu.be/dNbr5_IbYVY)** — a full Thai-language vertical documentary (the `jensen-legend` project in [examples/legacy/](examples/legacy/jensen-legend/)), demonstrating automatic Thai line-breaking subtitles, speaker-aware lip sync and the final loudness-normalized output in the wild.

## 💡 Why this exists

Vertical documentaries are repetitive to produce: sync subtitles by hand, resize for safe zones, normalize loudness, re-render everything when one line changes. This template treats a video as a **build artifact**: the script is text, the scenes are code, the timing backbone is generated — so changing one line of dialogue re-times the entire film automatically. Battle-tested through seven published iterations of a real production before extraction.

## ✨ Features

- **Single timing backbone** — `talk.js` is generated from your audio and drives scenes, subtitles and lip sync. Nothing is hand-synced, ever
- **Live preview scrubber** — open `preview.html` in a browser (no server needed) and scrub the whole film in real time through the exact production render path: waveform timeline, per-line/scene markers, keyboard transport, A-B loop and scene jump. Catch layout problems before burning a single render
- **Speaker-aware lip sync** — each character's mouth follows only their own lines, with a 30-point energy envelope per line
- **Automatic Thai line-breaking** — subtitles wrap correctly for Thai (and English, and mixed text) via `Intl.Segmenter`; punctuation never orphans onto its own line
- **Spring-motion cards** — cards and pop-ins animate with exact damped-spring physics; every curve is a deterministic pure function, safe for parallel rendering
- **Safe-zone discipline** — built-in margins keep text clear of Reels/TikTok UI overlays; QC live in the preview, then with stills before committing to a full render
- **Parallel chunked rendering** — multiple headless browser processes render disjoint timeline segments simultaneously
- **Broadcast loudness** — two-pass loudnorm to −15.5 LUFS with true-peak limiting, verified by ffprobe after muxing; optional `--bed-duck` sidechain compression ducks the music bed under speech and lets it rise in pauses
- **Papercraft and cinematic depth vocabulary (0.9.0)** — multiplane parallax with baked haze/depth-of-field layers, two-bone IK posing, handheld camera, paper grain/stitching/stop-motion timing, measured multiline labels (`blockTXT`/`paperCard`) with complex-script spacing, type-in headlines and keyword-only captions, ambient audio beds, and opt-in voice-over pause tightening
- **Editorial and atlas vocabulary (0.8.0)** — deterministic SFX cues, ink strokes, cut-covering transitions, impact choreography, semantic random keys, map routes/regions/morphs, and photographic evidence; SFX is opt-in via `npm run sfx`
- **Cinematic feature modules** — optional `features/atmosphere.js` (multi-stop skies, atmospheric depth, living water, weather, film grain) and `features/people.js` (realistic walk-cycle humans), extracted from the `thai-origins` production in [examples/legacy/](examples/legacy/thai-origins/) — plus `features/globe.js` (dot-matrix globe with real lat/lon, great-circle arcs) and `features/tree.js` (tidy tree diagrams) for stories spanning the world or a lineage — and `features/map.js` (`defineMap`/`mapBase`/`focusCam`/`flowPath`) for data-driven regional maps
- **Chrome or Chromium** — automatic browser fallback chain; no Chrome license required
- **Tested** — unit + end-to-end pyramid with zero added dependencies; determinism enforced by hash, not by hope
- **One-command scaffolding** — `new-project.py` gives you a working, renderable demo project in seconds
- **Agent skills in every project** — condensed operational rules (`aiyu-authoring` / `aiyu-pipeline` / `aiyu-cinematic`) are scaffolded into `skills/`, so a coding agent writes correct scene code from the first prompt instead of learning the laws by trial and error
- **Optional auto-segmentation** — `tools/auto-segment` drafts `segments.json` and sliced voice files from one long recording per speaker via whisper word-alignment; the manual voice-file workflow stays fully first-class
- **One-command TTS generation** — `tools/tts-gen` creates per-line voice files and an exact segments mapping; Edge, ElevenLabs, and Gemini were each verified with one Thai sample. Edge is free and keyless; other voices and languages are not broadly verified.
- **Karaoke subtitles** — flip `SUB_KARAOKE` and spoken words highlight left-to-right; word timing flows from tts-gen synthesis, auto-segment emission, optional phoneme-grade alignment, or `story/wordtimes.json` by hand
- **Keyword-beat reveals** — `rvw(o, n, needle)` pops scene elements exactly when the narrator speaks the keyword (falls back to line-granular `rv()` when timing is absent); word timing flows from tts-gen, auto-segment, or optional phoneme-grade forced alignment

- **Free-aspect output (1.0)** — the canvas element is the dimension truth of the whole pipeline: flip two attributes to 1920×1080 in index.html + preview.html and rendering, parallel publish, mux, verification and contact sheets all follow; vertical output stays bit-identical
- **Layout algebra and keyframe tracks (1.0)** — measure-first position solvers (`arrangeRow`/`arrangeGrid`/`nextTo`/`alignTo`) end per-pixel trial-and-error; `track()` keyframes anchor only to talk.js positions (`atLine`/`atWord`), never hand-authored seconds; arc-length paths move props and map routes at constant speed
- **Caption embeds and exposure holds (1.0)** — `kwEmbed` promotes keywords into gold visual typography timed to the spoken word; the optional fourth `holdSeconds` column in segments.json gives dense subtitles real reading time
- **Content-addressed chunk cache (1.0)** — publish `--cache` re-renders only the chunks whose inputs actually changed, engine included in the hash
- **Craft QC gate (1.0)** — `npm run check-craft` measures quality, not just correctness: hook speed and first-line readability from talk.js alone, plus dead stretches, blank spans, black first frames and unaligned hard cuts measured in the real render — every finding labeled measured/inferred with an exact fix line
- **Temporal motion blur (1.0)** — `--motion-blur=low|high` averages sub-shutter renders into every frame for film-like motion on fast movement; bit-exact deterministic and seamless across chunk boundaries because render(t) is pure
- **Motion craft library (1.0)** — custom cubic-Bézier LUT easing, manim-derived attention eases (there-and-back, lingering, exponential decay, wiggle), deterministic stagger/waterfall cascades, loop-time helpers, zoom-through text swaps, and attention indication devices (pulsing frames, write-on loops, spotlights, flash bursts, highlighter sweeps)
- **Motion strip debugging (1.0)** — `npm run strip -- <t>` renders consecutive frames around one moment into a tiled sheet: see transitions, reveals, mouth sync and camera moves without rendering video

## 🏗️ How it works

![Aiyu Studio pipeline: author, generate timing, review, render chunks, then mux and verify](docs/images/pipeline-diagram.svg)

<details>
<summary>🔍 <strong>View ASCII pipeline diagram</strong></summary>

```
  python new-project.py my-story ............ scaffold once per story
          |
          v
  [1] INPUTS .................................. you write this
          story/dialogue.txt ... script, one cue per line, with speaker ids
          story/segments.json .. voice file -> line range groups + global tempo
          story/style.js ....... scenes + optional SFX cues as canvas code over core/ + features/
          vo/*.wav + bed.wav ... voice takes + music bed, at project root
          |
          v
  [2] TIMING BACKBONE ...................... npm run stub / npm run mix
          talk.js ............ single source of truth: timing + mouth envelopes
          narration.wav ...... all voice files joined with gaps
          |
          v
  [3] LAYOUT QC ............ preview.html (live scrub) + npm run stills
          stills/sheet.jpg ... verify layout BEFORE burning render time
          |
          v
  [4] PARALLEL RENDER ...................... npm run publish -- --chunks=N
          out/v1_*.mp4 ....... N headless browsers, disjoint timeline chunks
          |
          v
  [5] MUX + VERIFY ......................... npm run mux
          optional: npm run sfx -> sfx.wav
          chunks + narration + bed [+ SFX] -> 2-pass loudnorm, ffprobe verified
          |
          v
      final.mp4     (canvas aspect, faststart)  =>  Reels / TikTok / YouTube
```

</details>

`new-project.py` scaffolds stage 1; everything downstream derives from `talk.js`.

## 🚀 Quick start

```bash
python new-project.py path/to/my-story   # scaffold a new project
cd path/to/my-story
npm ci                                   # playwright-core (locked)
npm run stub                             # estimated timing — no audio needed yet
npm run stills -- 1,5,10                 # then open stills/sheet.jpg
```

> **Python command:** use `python` on Windows, `python3` on macOS/Linux. On Windows the pipeline prefers `python` from PATH, then `python3`, then the `py` launcher — if `python` opens the Microsoft Store instead, disable that App Execution Alias or set `PYTHON=<full path to python.exe>`.

If the sheet shows characters and subtitles, the pipeline works — or open `preview.html` and scrub the demo live. Continue with the **[quickstart guide](docs/getting-started/01-quickstart.md)** to produce your first full video.

## 📋 Requirements

- **Node.js 20+** · **Python 3** · **ffmpeg** + **ffprobe** on PATH
- **Chrome or Chromium** — the engine tries installed Chrome first, then playwright's headless shell, then the full chromium build (`npx playwright-core install chromium`); override anytime with env `CHROME_PATH` or `--browser=path`
- `playwright-core` — installed with `npm ci` in each project folder

## 📚 Documentation

| Document | Contents |
|---|---|
| [docs/README.md](docs/README.md) | Documentation hub + reading order |
| [docs/getting-started/01-quickstart.md](docs/getting-started/01-quickstart.md) | Zero to first video, step by step — plus troubleshooting for setup failures |
| [docs/authoring/01-scenes.md](docs/authoring/01-scenes.md) | Scene writing, runtime API, safe zones, measured multiline text, ink, papercraft, editorial devices, multiplane depth, transitions, impact motion |
| [docs/authoring/02-dialogue-audio.md](docs/authoring/02-dialogue-audio.md) | Dialogue format, segments.json, TTS voices, tempo, music bed, procedural SFX |
| [docs/authoring/03-cinematic.md](docs/authoring/03-cinematic.md) | Realistic humans, layered backgrounds, water systems, frame treatments, photo evidence, multiplane depth craft |
| [docs/authoring/04-maps.md](docs/authoring/04-maps.md) | Animated maps: projection, routes/regions, morphing, raster basemaps, flow paths |
| [docs/authoring/05-parameterized.md](docs/authoring/05-parameterized.md) | Parameterized rendering — many visual variants from one project |
| [docs/authoring/06-globe.md](docs/authoring/06-globe.md) | Dot-matrix globe: real lat/lon, great-circle arcs, markers |
| [docs/authoring/07-trees.md](docs/authoring/07-trees.md) | Tidy tree diagrams for lineage/succession stories |
| [docs/delivery/01-qc-publish.md](docs/delivery/01-qc-publish.md) | 7-point QC, covers, Reels/TikTok specs, AI-content disclosure — plus the social package and fixing/archival guides beside it |
| [docs/testing/README.md](docs/testing/README.md) | The test pyramid — strategy, unit, e2e, CI |
| [docs/examples/README.md](docs/examples/README.md) | Historical production notes + rebuildable active examples |
| [examples/legacy/tai-speaking-peoples/](examples/legacy/tai-speaking-peoples/) | The first current-architecture reference: two-layer atlas maps, populated scenes, grouped external voice (source + curated preview stills; no rendered audio/video) |
| [examples/active/rat-prime-minister/](examples/active/rat-prime-minister/) | Bilingual fictional political satire: stitched-paper broadcast, edge-tts pipeline, deterministic bed/SFX, one-command installer (source overlays + curated preview stills; no rendered audio/video) |
| [examples/active/ai-what-is-ai/](examples/active/ai-what-is-ai/) | First landscape 1920×1080 production: bilingual Thai/English AI-history mockumentary as a revised 1987 corporate-training film with custom geometric characters, TOKEN-1, exposure holds, map journeys, procedural corporate audio, motion blur, 1.15x playback-speed delivery, and complete production logs (source overlay; no rendered media) |
| [examples/legacy/jensen-legend/](examples/legacy/jensen-legend/) | Complete reference implementation (code only) |
| [examples/legacy/thai-origins/](examples/legacy/thai-origins/) | Cinematic reference: animated map, realistic humans, atmosphere (code only) |
| [CODEBASE.md](CODEBASE.md) | Five-minute map of this repository |
| [AGENTS.md](AGENTS.md) | The five development laws — read before contributing |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Contribution workflow and community standards |
| [SECURITY.md](SECURITY.md) | Private vulnerability reporting and security scope |
| [CHANGELOG.md](CHANGELOG.md) | Version history |

## 🧭 Core principles

1. **Everything derives from `talk.js`** — never hand-edit it; always re-run the mix (`npm run mix` / `npm run stub`)
2. **Scrub in `preview.html` first, verify with stills before every real render** — cam() zoom shifts on-screen positions
3. **Never overwrite older video versions** — always increment v1/v2/v3
4. **Never commit media** — vo/*.wav, out/, *.mp4 are covered by .gitignore

## 📁 Repository structure

```
├── new-project.py            # one-command project scaffolding
├── engine/                   # pipeline scripts (thin shells) + lib/ (all shared logic)
├── template/                 # the project skeleton users receive
│   ├── core/                 #   runtime kernel — primitives, registry, motion, camera, ink, paper, SFX (never edit)
│   ├── features/             #   character/subtitles/environment/cards/transitions + optional atmosphere/people/sketch/globe/tree/map/photo/props/editorial/depth (never edit)
│   ├── story/                #   author inputs: style.js, dialogue.txt, segments.json, srchips.js
│   ├── preview.html          #   live scrubber — no server needed
│   ├── skills/               #   agent skills: aiyu-authoring / aiyu-pipeline / aiyu-cinematic
│   └── assets/fonts/         #   Kanit 4 weights (SIL OFL)
├── tests/                    # unit + e2e pyramid (not scaffolded into projects)
├── tools/auto-segment/       # optional whisper-based segments.json drafter (own deps, not scaffolded)
├── tools/tts-gen/            # optional multi-provider TTS synthesizer (own deps, not scaffolded)
├── tools/phoneme-align/      # optional wav2vec2 forced alignment — phoneme-grade word timing (heavy deps, isolated venv)
├── docs/                     # documentation system — topical folders, numbered files
├── examples/
│   ├── active/               # productions on the current architecture (rat-prime-minister, ai-what-is-ai)
│   └── legacy/               # real productions frozen at their era (jensen-legend, thai-origins, tai-speaking-peoples)
```

## 🗺️ Roadmap

Post-1.0 directions, prioritized by real production pain:

- [x] Layout algebra — position solvers in `core/layout.js` (arrangeRow/arrangeGrid/nextTo/alignTo) ending per-pixel layout trial-and-error
- [x] Caption rail/embed model — `kwEmbed` in features/subtitles.js promotes keywords into gold visual typography coexisting with the rail
- [x] Content-addressed chunk skipping — publish `--cache` with conservative input hashing including the engine itself
- [x] Deterministic keyframe compiler + arc-length motion paths — `core/tracks.js` (atLine/atWord anchors only) + `core/paths.js`
- [x] Landscape (16:9) output plumbing — the canvas element is the dimension truth of the whole pipeline: flip `width`/`height` in index.html + preview.html and rendering, parallel publish, mux and verification all follow. Per-format composition and safe zones remain the author's design work — measured experiment evidence in `video-work/landscape-exp`

- [ ] First-class playback-speed pipeline (`--speed`) — ai-what-is-ai remaps to 1.15x post-hoc with tools/speed_video.py; a deterministic speed factor at mix/publish time would keep the whole film inside the pure render(t) workflow

Ideas and feedback welcome — open an issue.

## 🤝 Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for setup, guidelines and our [Code of Conduct](CODE_OF_CONDUCT.md). Especially valuable: new card/scene patterns for the runtime, TTS provider integrations, and documentation improvements. Please open an issue first for anything beyond a small fix so we can agree on direction. Note that `engine/` and `template/core/` + `template/features/` are intentionally conservative — changes there affect every project built on this template, and the verification gate in [AGENTS.md](AGENTS.md) applies.

## 🙏 Acknowledgements

This pipeline stands on ideas studied from open-source work — most directly **[Yiyu5331/chibi-history-explainer](https://github.com/Yiyu5331/chibi-history-explainer)** (the "video-as-code" philosophy and project-per-story workflow) and **[motion-canvas](https://github.com/motion-canvas/motion-canvas)** (the master-clock player and spring physics — adopted as closed-form pure functions, deliberately diverging from its stateful simulation for the sake of deterministic parallel rendering). No code was copied from any of them; what travelled was ideas, plus hard-won negative knowledge — approaches examined and rejected.

The full provenance — what was adopted, what was rejected and why — lives in **[docs/acknowledgements.md](docs/acknowledgements.md)**.

The pipeline was then hardened through real production (`jensen-legend` v3–v7): tempo scaling, safe-zone discipline for Reels/TikTok, parallel chunk rendering, and loudness-standardized muxing are lessons paid for with actual iterations.

## 📄 License

[MIT](LICENSE) — except the bundled Kanit fonts in `template/assets/fonts/`, which are licensed under the [SIL Open Font License 1.1](template/assets/fonts/OFL.txt) by Cadson Demak.
