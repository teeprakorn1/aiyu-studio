# Troubleshooting — setup and first-run failures

Every entry here is a failure a real production hit, or an error path the engine
deliberately carries. Ordered by where in the quickstart you will meet them.

## Machine setup

**`python` opens the Microsoft Store instead of running (Windows)**
The App Execution Alias hijacks the `python` name. The pipeline resolves `python` →
`python3` → the `py` launcher on Windows — but the Store alias can shadow all three.
Fix either way: disable the alias (Settings → Apps → Advanced app settings → App
execution aliases), or point directly: `PYTHON=C:\path\to\python.exe`.

**`npm` fails on Git Bash with `…/npm: No such file or directory` though the file exists**
A Git Bash/Windows PATH mismatch, not a code defect — `npm` is a shell script whose
interpreter resolution differs across shells. Run via `npm.cmd run <script>` instead.

**`ffmpeg` / `ffprobe` not found**
Both resolve from PATH only — the engine never accepts a project-local binary (a file
in the project folder must not be able to shadow a system tool). Install ffmpeg so
`ffmpeg -version` works in the same terminal you render from, then retry.

## First render

**`no browser found` — with a list of failed launch attempts**
The engine tries, in order: an explicit binary (`--browser`/`CHROME_PATH`), installed
Chrome, playwright's headless shell, then playwright's full chromium. Any one working
is enough:

```bash
npx playwright-core install chromium        # managed build, no system Chrome needed
# or point directly:
export CHROME_PATH=/path/to/chrome-binary   # or pass --browser=path to the script
```

The error message lists every attempted binary and why it failed — read it, the real
cause is in that list.

**Browser crashes with sandbox errors inside a container running as root**
The Chromium sandbox stays on by design. For root-in-container use only, opt out:
`AIYU_CHROMIUM_NO_SANDBOX=1`.

**`refusing to overwrite` / output exists (render, publish, mux)**
Rendered versions are never overwritten — that is the protection working, not a bug.
Choose a new `--out` prefix (`v2`, `v3`…) as the workflow intends, or pass `--force`
only when you are certain the old output is disposable. See
[../delivery/03-fixing-and-archive.md](../delivery/03-fixing-and-archive.md) for why
version prefixes exist.

**`path escapes the project` / concat entry rejected**
User-supplied paths (`--page`, concat entries) must stay inside the project folder.
Use relative paths from the project root, not absolute paths or `..` escapes.

## Preview and audio

**preview.html plays in silence / no waveform in stub mode**
Correct behavior: before `npm run mix` there is no narration.wav, so the preview runs
on a silent clock and synthesizes the waveform envelope from talk.js estimates. Use it
to check composition and lip-sync timing; the true waveform appears after the real mix.

**preview.html is blank when opened**
Open it in Chrome/Chromium — it needs no server (file:// is supported by design), but
check the browser console: a syntax error in `story/style.js` is the usual cause, and
the console names the line.

## Audio assembly

**mix fails: line count mismatch / missing voice file**
The log names the exact file it looked for — voice files in `vo/` must match
segments.json names exactly, including case. Grouped segments (`g000-001.wav`)
are fine; the strict rule is that a `wordtimes` key must be the **first line of its
segment** — interior keys fail loudly on purpose, because a silently wrong karaoke
track ships. Details: [../authoring/02-dialogue-audio.md](../authoring/02-dialogue-audio.md).

**mux verification fails on true peak (dBTP)**
AAC encoding overshoots the loudnorm target slightly; the pipeline already targets
`ceiling − headroom` internally (default headroom 0.3 dB). If verification still fails,
the measured peak is in the error — do not blindly lower `--loudness-tp`: production
proved that treats the symptom and makes loudness worse. See
[../delivery/01-qc-publish.md](../delivery/01-qc-publish.md).

## When none of this is it

Render with the smallest reproduction — one still (`npm run stills -- 1`) isolates the
runtime from the video pipeline; preview.html isolates the browser from the engine.
Which half breaks tells you where to look. Engine errors are written to be actionable:
read the whole message before changing anything.
