# ai-what-is-ai — active example (landscape 1920×1080)

> Authored in AI pair-programming sessions running the **GPT-6 Luna** chat model — like every example in this repository (see [docs/acknowledgements.md](../../../docs/acknowledgements.md)).

A bilingual Thai/English mockumentary production: the history of AI told as a **1987
corporate-training film that has been continuously revised for 66 years** — from the
Dartmouth workshop (1956) through both AI winters, Deep Blue, AlexNet, AlphaGo, and the
Transformer, to ChatGPT (2022). Deadpan institutional narration, acetate slides, CRT
terminals, filing cabinets, and TOKEN-1 — a living monospaced cursor who keeps pointing
out that he merely predicts the next token. Two editions ship side by side:

- `th/` — Thai voice + Thai subtitles/on-screen copy (the original production)
- `en/` — English voice + English subtitles/on-screen copy (adapted jokes, same beats)

This is also **the first landscape production on the architecture** — the canvas truth is
flipped to `1920×1080` in both `index.html` and `preview.html`, and every composition
follows the landscape lessons now taught in `template/skills/aiyu-authoring` (they were
discovered here; see `logs/techniques.md`).

> **These are source overlays, not runnable projects.** Scaffold a fresh project with
> `new-project.py`, then copy the files from one language folder over it. They ship no
> `vo/`, `talk.js`, `out/`, `final.mp4`, or other generated media.

## Quickstart — one command per language

From the aiyu-studio repository root:

```powershell
# Windows: creates a runnable Thai demo, builds stub timing/bed/SFX, and opens preview.html
py examples/active/ai-what-is-ai/tools/install.py th ../aiwhat-th --open

# English edition
py examples/active/ai-what-is-ai/tools/install.py en ../aiwhat-en --open
```

Add `--voice` to synthesize edge-tts narration and run the real mix during install:

```powershell
py -m pip install -r tools/tts-gen/requirements.txt
py examples/active/ai-what-is-ai/tools/install.py th ../aiwhat-th-voice --voice --open
```

POSIX equivalent: `python3 examples/active/ai-what-is-ai/tools/install.py th ../aiwhat-th --open`

The installer refuses to use an existing directory. It performs the scaffold → overlay copy
→ `npm ci` → `bed.wav` → `npm run stub` → `npm run sfx` sequence automatically, so the opened
`preview.html` is the runnable project preview, not the non-runnable source overlay in this folder.

## Manual install, if you want the individual steps

```bash
python new-project.py path/to/aiwhat-demo
cp -r examples/active/ai-what-is-ai/th/* path/to/aiwhat-demo/   # or en/*
cd path/to/aiwhat-demo && npm ci
python ../path/to/repo/examples/active/ai-what-is-ai/tools/make_bed.py --out bed.wav
npm run stub && npm run sfx
```

## What it demonstrates

- **Landscape composition** — sacred subtitle lane, evidence above ~0.70H, compact top
  metadata band, horizontal scene handoffs; the six lessons in `logs/techniques.md` are
  now part of the authoring skill because this production paid for them
- **Keyframe compiler + arc-length paths in anger** — camera confidence indices, market
  curves, map routes, and the token conveyor all run on `track()`/`arcPath` anchored to
  `atLine`/`atWord` only
- **Map journeys** — Dartmouth → the world, London/Seoul for AlphaGo: real geography with
  route animation, city markers, atlas camera
- **Exposure holds** — the optional fourth `holdSeconds` column of segments.json, invented
  here, giving dense documentary subtitles real reading time
- **Procedural everything** — corporate training-library bed (`tools/make_bed.py`), 11
  line/word-keyed SFX cues, zero external audio
- **A complete bilingual pipeline** — 37 lines, same beats, adapted jokes; English
  `wordtimes.json` is intentionally empty so Thai alignment is never reused

## Publishing notes (learned in production — read before rendering)

- Mux with `--bed-gain-db=-13 --bed-duck --tp-headroom=1.2` — the corporate bed is
  melodic and needs ducking under the deadpan narration
- The shipped film ran at **1.15× playback speed** via `tools/speed_video.py` (post-mux
  remap of the verified base file — verify duration/loudness/faststart again afterwards).
  This is a post-process outside the pure render(t) workflow; a first-class `--speed`
  pipeline feature is on the roadmap precisely because of it
- Motion blur was used for delivery (`--motion-blur=low`): fast map routes and the token
  conveyor benefit visibly

## Production logs — read these

`logs/` is part of the example on purpose: `timeline.md` (the full production diary),
`techniques.md` (every technique + invented recipe), `bugs.md` (12 verified findings — six
of them were template-level landscape/seed bugs now fixed upstream), `research.md` (the
factual basis of every source chip). This is what a reference production looks like when
the process itself is the deliverable.

## Preview

Curated stills in `preview/` (Thai edition): cold open, the Dartmouth map, ELIZA in the
first winter, Deep Blue, and the ChatGPT/LLM-machine finale. English-edition stills are
pending its first render.
