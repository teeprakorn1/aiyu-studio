# rat-prime-minister — active example (v0.9.0 era)

> Authored in AI pair-programming sessions running the **GPT-6 Luna** chat model — like every example in this repository (see [docs/acknowledgements.md](../../../docs/acknowledgements.md)).

A bilingual fictional political satire production: a rat becomes prime minister of the invented republic of **Sarakhan / สารขัณฑ์** through absurdly generic democratic machinery. Two editions ship side by side:

- `th/` — Thai voice + Thai subtitles/on-screen text
- `en/` — English voice + English subtitles/on-screen text

Both are bad-joke satire about generic political behavior only. They intentionally reference **no real people, parties, countries, places, or events**.

> **These are source overlays, not runnable projects.** Scaffold a fresh project with
> `new-project.py`, then copy the files from one language folder over it. They ship no
> `vo/`, `talk.js`, `out/`, `final.mp4`, or other generated media.

## Quickstart — one command per language

From the aiyu-studio repository root:

```powershell
# Windows: creates a runnable Thai demo, builds stub timing/bed/SFX, and opens preview.html
py examples/active/rat-prime-minister/tools/install.py th ../ratpm-th --open

# English edition
py examples/active/rat-prime-minister/tools/install.py en ../ratpm-en --open
```

Add `--voice` to synthesize edge-tts narration and run the real mix during install:

```powershell
py -m pip install -r tools/tts-gen/requirements.txt
py examples/active/rat-prime-minister/tools/install.py th ../ratpm-th-voice --voice --open
```

Install the optional TTS dependency with the same Python launcher/environment you use for the installer. If it is missing, the installer reports the exact command before scaffolding.

POSIX equivalent:

```bash
python3 examples/active/rat-prime-minister/tools/install.py th ../ratpm-th --open
```

The installer refuses to use an existing directory. It performs the scaffold → overlay copy → `npm ci` → `bed.wav` → `npm run stub` → `npm run sfx` sequence automatically, so the opened `preview.html` is the runnable project preview, not the non-runnable source overlay in this folder.

## Manual install, if you want the individual steps

```bash
python new-project.py path/to/ratpm-demo
cp -r examples/active/rat-prime-minister/th/* path/to/ratpm-demo/   # or en/*
cd path/to/ratpm-demo && npm ci
npm run stub
```

Then iterate or render:

```bash
npm run stills      # contact sheet + individual frames
npm run check-subs  # subtitle width QC
# synthesize voices with the repo's optional tools/tts-gen, then:
npm run mix         # real timing + narration.wav
npm run publish     # render chunks
npm run mux -- --concat=out/v1concat.txt --bed-gain-db=-24
```

## What's inside

| Path | What it is |
|---|---|
| `th/story/dialogue.txt`, `en/story/dialogue.txt` | 24 adapted lines per language; same speaker/beat sequence, different jokes where the language demands it |
| `*/story/segments.json` | exact one-line/one-file edge-tts mapping, generous comic gaps |
| `*/story/tts.json` | edge-tts casting: dry narrator `M`, rat prime minister `R` |
| `*/story/visual-system.js` | the original shared "stitched paper state broadcast" visual system — byte-identical in both overlays; delegates multiline labels to runtime `blockTXT()`/`paperCard()` and thread seams to `stitchPath()` |
| `*/story/style.js` | localized on-screen copy + registration/SFX cues |
| `*/cover.html`, `*/story/cover.js` | dedicated static cover renderer, variants `?variant=1` and `?variant=2` |
| `*/distribution/posting-package.md` | localized titles/captions/hashtags/disclosures |
| `tools/install.py` | one-command demo installer: scaffold + overlay + npm + stub + bed/SFX + optional voice/mix/preview |
| `tools/make_bed.py` | deterministic synthesized broken-march music-bed generator |
| `preview/` | committed cover/reference stills only; no audio or video media |

## Voice rebuild

`tts.json` uses free edge-tts voices through `tools/tts-gen` in the repo root. The files are deliberately one WAV per dialogue line (`n000-000.wav`, `c001_R.wav`, …), so the segment mapping is exact by construction. Generate scratch voices first, listen to every character file, then regenerate the ship pass after script/visual lock.

## Why no source chips?

This is fiction. `srchips.js` is intentionally empty because fabricating citations for an invented country would teach the wrong provenance habit.

See [docs/examples/v090-rat-prime-minister/](../../../docs/examples/v090-rat-prime-minister/) for the production pipeline, upstream lessons, and technique-selection notes.
