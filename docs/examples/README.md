# examples — production history and active references

This folder documents selected productions in [../../examples/](../../examples/).
The legacy projects are frozen historical snapshots; current `active/` overlays are
rebuildable examples maintained against the current scaffold. Each production has a
version-prefixed writeup here, so readers can distinguish a historical snapshot from
an example that is expected to run today.

> **AI-assisted authorship:** every production documented here — active and legacy alike — was authored in AI pair-programming sessions running the **GPT-6 Luna** chat model. See [../acknowledgements.md](../acknowledgements.md).

## The productions

| Doc folder | Production | Era | What it demonstrates / taught |
|---|---|---|---|
| [v010-jensen-legend/](v010-jensen-legend/) | 8:30 vertical documentary, 19 scenes | v0.1.0 | historical extraction record for the original engine + runtime |
| [v020-thai-origin/](v020-thai-origin/) | 2:06 cinematic map-driven short | v0.2.0 | production origins for the cinematic modules (`atmosphere`, `people`), map system, and `rv()` |
| [v070-tai-speaking-peoples/](v070-tai-speaking-peoples/) | 2:57 atlas-style documentary, grouped external voice | v0.7.0 | the first current-architecture production (now archived to legacy) — two-layer mapdata, 4-row subtitles, source-chip layout, `--tp-headroom`, strict grouped wordtimes, Windows Python resolution — all found by shipping it |
| [v090-rat-prime-minister/](v090-rat-prime-minister/) | bilingual ~2-minute fictional political satire | v0.9.0 | stitched-paper visual system, localized bilingual editions, edge-tts boundary fallback, deterministic procedural bed/SFX, one-command example installer |
| [v100-ai-what-is-ai/](v100-ai-what-is-ai/) | 2:56 landscape YouTube mockumentary | v1.0.0 | first production use of 1920×1080 composition, per-segment subtitle exposure holds, exposure-aware craft QC, landscape map grammar, procedural-audio loudness calibration, a full custom corporate-training-film visual identity, and final 1.15x playback-speed delivery — writeup index links the shipped production logs |

## The code layout

```
examples/
├── active/    productions built on the current architecture — source overlays,
│              rebuild with the installer/new-project.py, no generated media committed
│   ├── rat-prime-minister/     v0.9.0 era — bilingual stitched-paper satire
│   └── ai-what-is-ai/          v1.0.0 era — first landscape production, bilingual AI-history mockumentary
└── legacy/    productions frozen at their era, kept unchanged on purpose
    ├── jensen-legend/   v0.1.0 era — runtime embedded in the style-v4.js monolith
    ├── thai-origins/    v0.2.0 era — flat rig.js + people.js
    └── tai-speaking-peoples/ v0.7.0 era — the first current-architecture production
```

**Reading them is safe; copying their structure is not.** Legacy scene code uses
compatible global functions (`person()`, `cam()`, `subs()`, `shot()`, …), but its
embedded runtime is historical. Active examples are source overlays, not runnable
projects by themselves. New projects must be scaffolded with `new-project.py`, which lays out the 3-layer
runtime (`core/` ← `features/` ← `story/`). Each legacy folder carries a banner stating its era.

Future productions built on the current template join `examples/active/` as modern-era
references and get their own versioned doc folder here.
