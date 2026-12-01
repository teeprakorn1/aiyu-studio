# Upstream lessons — every issue this production filed, and its resolution

The production kept a running issue log (`report.md`) of everything that
needed fixing **upstream** rather than patched locally — per the "never edit
engine inside a production" law. All of them shipped in 0.7.0.

## Issue → resolution map

| Issue (as filed) | Resolution in 0.7.0 |
|---|---|
| Windows `py` launcher: `py --version` works but `py script.py` trips the Microsoft Store `python.exe` alias → `npm run stub` fails | `engine/run-py.mjs` now resolves `python` → `python3` → `py` on Windows — a real interpreter beats the launcher. Escape hatches: `PYTHON=<full path>`, disable the Store App Execution Alias. Docs: [getting-started](../../getting-started/01-quickstart.md) |
| Git Bash `npm` fails (`…/npm: No such file or directory`) though the file exists — `npm.cmd` works | Documentation only — not a code defect. `npm.cmd` note added to quickstart and to `template/skills/aiyu-pipeline` troubleshooting |
| `npm run stub` ignored `settings.tempo` — estimates were natural-time while delivery is `atempo`-scaled | `engine/lib/timeline.py` scales the stub char-count estimate by `1/tempo`; stub now predicts the same direction as the real mix. Unit-tested |
| Verbatim Thai lines overflowed the 840px subtitle frame (worst ≈1004px at max 3 rows / min 40px font) | `template/features/subtitles.js`: `SUB_MAX_ROWS` 3→4 with true 4-way balanced partitioning, `SUB_STROKE` 10→4 (a tighter halo reads cleaner on small text), natural-rows fallback kept, `overflow` flag marks un-fittable lines for `check-subs` |
| AAC encode overshoot: loudnorm `TP=-1.5` measured `-1.3 dBTP` post-encode → verify gate failed; tightening the ceiling only made loudness worse | `engine/mux.mjs`: new `--tp-headroom` (default 0.3 dB). `--loudness-tp` is now the **post-encode delivery ceiling**; loudnorm internally targets `ceiling − headroom`. `--verify-tp` defaults to the delivery ceiling. The old "just use −2.0" guidance was corrected — it treated the symptom, not the cause |
| Safe-width exception policy for verbatim subs ("accept 1004px knowingly") | **Superseded** — the 4-row subtitle fix removed the need for the exception; `check-subs` passes 26/26 on the same script |
| Grouped-segment `wordtimes` misattribution (found during this port, not in the original log): per-line keys `0..25` against grouped `g*.wav` files → line 0 inherited line 1's words | Strict schema in `engine/lib/timeline.py`: a `wordtimes` key must be the **first line of its segment**, times relative to that segment's audio; interior keys fail loudly with an actionable error. Unit-tested both directions |

## Two design decisions worth reusing

- **Config, not patch.** The production had edited `core/runtime.js` to move
  source chips up (y≈112 instead of 300). Instead of hard-porting that, 0.7.0
  made it `defineSourceChips(rows, layout?)` — the default is unchanged for
  every existing project, and the example sets its layout in `story/srchips.js`.
- **Fail loudly, not silently.** Both `wordtimes` and `check-subs` were changed
  to *reject* wrong input rather than interpret it generously — a silent wrong
  karaoke track is worse than a loud error, because it ships.

## What the production deliberately did NOT fix upstream

- The silent `bed.wav` — a missing music bed is a content gap, not an engine
  bug; mux correctly skips the bed-vs-speech check without `--pause/--speech`.
- `build_story.py` — an absolute-path historical generator; the pipeline docs
  describe the workflow instead. It was excluded from the example on purpose.
