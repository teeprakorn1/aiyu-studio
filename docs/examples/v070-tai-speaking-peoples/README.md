# tai-speaking-peoples — the first active production (v0.7.0)

A **2:57** Thai-language vertical documentary (1080×1920, 30fps) about the
Tai/Kra-Dai language family — who speaks Tai languages, where they live, and how
they got there — built on the current 3-layer architecture and shipped to
TikTok / Reels / Shorts.

**Production code:** [examples/active/tai-speaking-peoples/](../../../examples/active/tai-speaking-peoples/)

## In this folder

| File | Contents |
|---|---|
| [01-production-pipeline.md](01-production-pipeline.md) | distilled production narrative: scaffold → script → scene plan → mapdata generation → voice production → visual iteration → subtitle/timing QC → publish/mux → social package |
| [02-upstream-lessons.md](02-upstream-lessons.md) | every issue this production filed against the engine/template, mapped to the fix that landed in 0.7.0 |
| [03-fact-check-and-sources.md](03-fact-check-and-sources.md) | the naming/classification caveats, era-conversion rules, and academic sources behind the script — why the footnote chips say what they say |

## What this production gave the release

| Surfaced by this production | Where it landed |
|---|---|
| Stub timing ignored `settings.tempo` | `engine/lib/timeline.py` — stub estimates now scale by tempo |
| Windows `py` launcher resolves the Store alias | `engine/run-py.mjs` — prefers `python` → `python3` → `py` on Windows |
| Long Thai subtitles had no legal layout | `template/features/subtitles.js` — 4-row balanced wrap + overflow flag |
| Production patched `core/runtime.js` for chip position | `defineSourceChips(rows, layout?)` — deterministic story-level override |
| AAC overshoot failed the −1.5 dBTP gate | `engine/mux.mjs` — `--tp-headroom` separates delivery ceiling from loudnorm target |
| Grouped-segment `wordtimes` misattributed words | strict first-line-key schema in `timeline.py` |
| Detailed map needs beyond `mapdata.js` | `mapdata-detailed.js` + generator tools — see [../../authoring/04-maps.md](../../authoring/04-maps.md) |

It also proved the full loop end-to-end on a second machine: external voice
production (Google AI Studio "Charon"), grouped multi-line segments, 4-row
subtitles, and the social distribution package — none of which the earlier
productions had exercised together.
