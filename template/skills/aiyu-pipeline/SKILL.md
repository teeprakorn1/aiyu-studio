---
name: aiyu-pipeline
description: Run the aiyu-studio production pipeline — dialogue.txt, segments.json, stub/mix timing backbone, QC gates, parallel publish, loudness-verified mux, versioning rules, troubleshooting. Use when mixing audio, rendering, publishing, muxing, or diagnosing pipeline failures.
---

# aiyu-pipeline — taking a story from script to published video

## When this skill applies

| Trigger | Action |
|---|---|
| Running any mix/render/publish/mux command | Use npm scripts — never raw engine invocations |
| Timing looks wrong anywhere | 🛑 STOP — never patch talk.js; fix inputs, re-run the mix |
| About to publish a full render | Run the pre-publish gate below first — every checkbox |
| Anything failed with an error | Read the troubleshooting table before retrying blindly |

## 🛑 Pre-publish gate (mandatory before every real render)

| Gate | Passed? |
|---|---|
| preview.html scrubbed — lip sync + layout verified line by line | |
| `npm run stills` sheet checked with eyes — safe zones, card widths | |
| `npm run check-subs` green | |
| `npm run mix` re-run after the LAST dialogue/voice edit — talk.js is current | |
| `--out` is a NEW version/variant name — nothing overwritten | |

> 🔴 Publishing without the gate = burning 15–30 minutes of render to learn what preview.html shows in 10 seconds.

## The pipeline and its gates

```
story/dialogue.txt + story/segments.json + vo/*.wav
  → npm run stub / npm run mix     talk.js + narration.wav  (the only timing truth)
  → preview.html + npm run stills  layout QC — BEFORE any render
  → npm run publish -- --chunks=N  parallel render → out/v1_*.mp4
  → npm run sfx                      optional: extract story cues + synthesize sfx.wav
  → npm run mux -- --concat=out/v1concat.txt   loudness-normalized final-v1.mp4 (ffprobe-verified;
                                   video stream-copied when chunks carry delivery color, otherwise re-encoded once)
```

**Always use npm scripts — never raw `node engine/...` or `python engine/...` invocations.** The scripts are the stable interface; they pin working directory and flag passing.

## Inputs you author

### story/dialogue.txt

```
0|M|ชายที่ทรงพลังที่สุดในวงการชิป ออกจากตำแหน่งเพียง 11 วัน
15|J|ผมตัดสินใจลาออก มีผลทันที
```

`index|spk|text` — index runs 0..N-1 contiguous, `spk` is one letter or digit and **must match `mouthFor('X', o)`** in style.js. Keep lines short; subtitles re-wrap automatically (Thai line-breaking is built in).

### story/segments.json

```json
{
  "settings": { "tempo": 1.15, "gap": 0.15, "trimThresh": 500, "lineGap": 0.06 },
  "segments": [["n000-004.wav", 0, 4], ["c015_J.wav", 15, 15]]
}
```

- `[file in vo/, first line, last line]` — must cover 0..N-1 in order, no gaps/overlaps (validated with explicit errors)
- Narrator can bundle several lines per file; **character lines are one file per line** (short, need precision)
- Naming convention: `n<from>-<to>.wav` narrator, `c<line>_<spk>.wav` characters

## Two-mode timing workflow

1. `npm run stub` — **before audio exists**: estimated timing (~12.5 chars/sec, adjusted by `settings.tempo`). Build and polish all scenes against this.
2. `npm run mix` — **after voices are in vo/**: real timing, joins narration.wav, computes the 30-point mouth envelope per line, embeds the true waveform in talk.js for the preview scrubber.

Recommended order: write dialogue → stub → finish scenes → generate voices → real mix → adjust scenes to real timing. Never hand-edit talk.js — re-run the mix.

## tempo — one knob for the film's pace

`tempo` in settings uses ffmpeg atempo (pitch-preserving speedup); everything rescales because everything reads talk.js. Battle-tested: **1.15 is the sweet spot** for Thai documentary narration (1.0 drags, 1.25 is too fast). Adjust ±0.05 per iteration. Don't touch `gap`/`trimThresh` defaults without reason.

## QC gates — never skip

1. **preview.html** — scrub live, check lip sync per line, catch layout problems
2. `npm run stills -- 1,5,10` then open `stills/sheet.jpg` — verify layout/safe zones statically
3. `npm run check-subs` — subtitle width/overflow verification
4. After mux: the command exits non-zero unless every hard gate passes — stream shape, faststart, duration, frames = fps × duration, loudness within 0.25 LU of −15.5 LUFS, true peak within the ceiling, and the bed 20–24 dB below speech when measured with `--pause` and `--speech`

## Versioning rules (sacred)

- **Never overwrite older versions** — `--out` is `v1` by default; increment: `--out=v2`, `--out=v3` (publish chunks → `out/v2_*.mp4`, mux `--out=final-v2.mp4`). `render`, `publish`, and `mux` all refuse to overwrite an existing output unless `--force` is passed. mux writes `<out>.partial.mp4` and renames it into place only after every QC gate passes — an interrupted mux leaves no misleading final file.
- **Never commit media** — `vo/*.wav`, `out/`, `*.mp4` are gitignored
- `bed.wav` (music bed) is a **required** mux input — create/copy it into the project root before muxing; keep it quiet
- `sfx.wav` is optional — declare line/word-keyed cues with `sfxCue()`/`sfxWord()` in `story/style.js`, then run `npm run sfx` before mux. When present it becomes the third audio input; when absent the existing narration+bed mix is unchanged.

| ❌ WRONG | ✅ CORRECT |
|---|---|
| re-render over `out/v1_*` "because it's just a small fix" | `--out=v2` — storage is cheap, lost work is not |
| patch talk.js `dur` so publish covers the end | re-run `npm run mix` — the input changed, not the truth |
| retry the same failing command 3 times | read the error — validation messages say exactly what is wrong |

## Troubleshooting — seen in production

| Symptom | Cause | Fix |
|---|---|---|
| Mouths never move | spk in dialogue.txt ≠ `mouthFor('X', o)` argument | align the single-character ids |
| `env` all zeros in talk.js (real mode) | silent/corrupt voice file | regenerate that vo file, re-mix |
| Validation error: coverage/overlap in segments.json | line ranges don't tile 0..N-1 exactly | fix the ranges — every line exactly once |
| mux refuses: narration longer than video | publish didn't cover full timeline | re-publish (duration auto-derives from talk.js — check talk.js dur is current) |
| Everything suddenly re-times wrong | someone hand-edited talk.js | re-run `npm run mix` — never patch talk.js |
| Chunks differ at seams | non-deterministic code in story/ (Math.random/Date.now) | use `srnd(seed)` — this breaks the determinism law |
| No waveform in preview | only ran stub | normal — real waveform appears after `npm run mix` |
| Publish stalls/hangs | stuck headless browser or bad flags | check error output; unknown flags are rejected loudly — read the message |
| `already exists — choose a new --out prefix` | a rendered version with that prefix is on disk | pick a new `--out` (`v2`, `v3`…); pass `--force` only to overwrite deliberately |
| `--X requires a value` | a flag was typed without `=value` | write `--X=<value>` |
| `frame count is N, expected M` | the final file does not match fps × duration | re-publish the affected chunks and mux again — never accept the file |
| `python` opens the Microsoft Store / mix fails on Windows | the Store `python.exe` alias shadowed the real interpreter | the runner prefers `python` then `py` from PATH; fix App Execution Aliases or set `PYTHON=<full path to python.exe>` |
| npm scripts can't find python on Git Bash/Windows | PATH differences between shells | run via `npm.cmd run <script>` and/or set `PYTHON` explicitly |
| `wordtimes key <N> is not the first line of its segment` | keys were per-line indexes into grouped segment audio | emit keys at segment first-lines only, with times relative to that segment's file — or drop wordtimes and re-mix |
| mux fails verify: true peak a hair over the ceiling | AAC encode overshoot (~0.1–0.3 dB) | raise `--tp-headroom` (default 0.3); don't tighten `--loudness-tp` |

## Rendering flags cheatsheet

- `npm run publish -- --chunks=4` — parallel chunk count (default usually fine; more chunks = more browser processes)
- `--crf` / `--preset` — encoding quality/speed, validated and forwarded to every chunk
- `npm run render -- video 0,10 --out=<new-prefix>` — single-range test render; the range is a positional `from,to` in seconds (see `--help`)
- `npm run mux -- --concat=out/v1concat.txt --loudness-tp=-1.5 --tp-headroom=0.3` — desired post-encode true-peak ceiling plus AAC overshoot headroom; `--verify-tp` overrides the delivery ceiling only when needed
- mux video is adaptive: chunks rendered by the current engine already carry BT.709 delivery color and are stream-copied (mux finishes in seconds, no second lossy encode); legacy untagged chunks — or any mix of the two forms — are re-encoded once with per-input conversion, so copying untouched chunks across an engine upgrade stays color-correct

## Word timing sources (karaoke + rvw)

`story/wordtimes.json` is the single input; three ways to produce it, pick per voice type:

| Voice source | Path | Precision |
|---|---|---|
| tts-gen edge voice WITH word boundaries (e.g. th-TH-NiwatNeural) | automatic — wordtimes.auto.json | word-grade |
| tts-gen voice WITHOUT boundaries / recorded voice | `tools/auto-segment` emits wordtimes.auto.json from whisper data | fuzzy-grade |
| maximum precision, heavy deps acceptable | `tools/phoneme-align` (torch venv, opt-in) | phoneme-grade |

All three write the SAME schema mix-studio.py merges into talk.js. Keys are the **first line of each segment**, with times relative to that segment audio file; a grouped `g000-001.wav` covering lines 0–1 uses key `0` for both lines. Rename the draft to
`story/wordtimes.json`, re-run `npm run mix`, enable `SUB_KARAOKE` in style.js and/or use
`rvw()` in scenes. Grades compose honestly: fuzzy is fine for reveal beats, phoneme for tight karaoke.
