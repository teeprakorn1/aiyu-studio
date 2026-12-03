# examples — production history and active references

This folder documents selected productions in [../../examples/](../../examples/).
The legacy projects are frozen historical snapshots; current `active/` overlays are
rebuildable examples maintained against the current scaffold. Each production has a
version-prefixed writeup here, so readers can distinguish a historical snapshot from
an example that is expected to run today.

## The productions

| Doc folder | Production | Era | What it demonstrates / taught |
|---|---|---|---|
| [v010-jensen-legend/](v010-jensen-legend/) | 8:30 vertical documentary, 19 scenes | v0.1.0 | historical extraction record for the original engine + runtime |
| [v020-thai-origin/](v020-thai-origin/) | 2:06 cinematic map-driven short | v0.2.0 | production origins for the cinematic modules (`atmosphere`, `people`), map system, and `rv()` |
| [v070-tai-speaking-peoples/](v070-tai-speaking-peoples/) | 2:57 atlas-style documentary, grouped external voice | v0.7.0 | the first **active** example — two-layer mapdata, 4-row subtitles, source-chip layout, `--tp-headroom`, strict grouped wordtimes, Windows Python resolution — all found by shipping it |
| [v090-rat-prime-minister/](v090-rat-prime-minister/) | bilingual ~2-minute fictional political satire | v0.9.0 | stitched-paper visual system, localized bilingual editions, edge-tts boundary fallback, deterministic procedural bed/SFX, one-command example installer |

## The code layout

```
examples/
├── active/    productions built on the current architecture — source overlays,
│              rebuild with the installer/new-project.py, no generated media committed
│   ├── tai-speaking-peoples/   v0.7.0 era — the first active production
│   └── rat-prime-minister/     v0.9.0 era — bilingual stitched-paper satire
└── legacy/    pre-0.3.0 snapshots, kept unchanged on purpose
    ├── jensen-legend/   v0.1.0 era — runtime embedded in the style-v4.js monolith
    └── thai-origins/    v0.2.0 era — flat rig.js + people.js
```

**Reading them is safe; copying their structure is not.** Legacy scene code uses
compatible global functions (`person()`, `cam()`, `subs()`, `shot()`, …), but its
embedded runtime is historical. Active examples are source overlays, not runnable
projects by themselves. New projects must be scaffolded with `new-project.py`, which lays out the 3-layer
runtime (`core/` ← `features/` ← `story/`). Each legacy folder carries a banner stating its era.

Future productions built on the current template join `examples/active/` as modern-era
references and get their own versioned doc folder here.
