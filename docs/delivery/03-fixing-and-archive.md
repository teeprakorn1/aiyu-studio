# Guide: fixing scenes, re-rendering, and archiving the project

Renders are expensive; mistakes are cheap to fix exactly once. This is the workflow for
everything between "the QC pass found a problem" and "the project folder closes".

## Fixing one scene without re-rendering everything

Chunks are independent by design — parallel rendering means every chunk is reproducible
from the same inputs, so a fixed scene only needs its own time ranges re-rendered:

1. Edit `story/style.js` (or dialogue/audio if the timing itself changed — see below).
2. Choose a **new** `--out` prefix, e.g. `v2` — never overwrite v1 chunks.
3. Render only the affected ranges:
   `npm run render -- video <from,to> --out=v2`
4. Copy every untouched chunk: `out/v1_<from>-<to>.mp4` → `out/v2_<from>-<to>.mp4`.
5. List all chunks in publish order in `out/v2concat.txt`.
6. `npm run mux -- --concat=out/v2concat.txt --out=final-v2.mp4`

**Keep the chunk boundaries from the original publish run** — a chunk copied from v1
must cover exactly the same frames as the v2 render expects at the seam. If you need
different boundaries, re-render with `publish` for the whole film instead.

When timing changes (re-mixed audio), everything downstream of the changed lines moves:
the safe fix is a full re-render. Partial patching is only for pure visual edits inside
unchanged timing.

## When to patch vs re-render everything

| Situation | Correct move |
|---|---|
| One scene's visuals wrong, timing untouched | patch the range, copy the rest |
| A typo in dialogue, same reading, same length | patch — but re-run mix if talk.js is regenerated |
| Re-recorded or re-tempoed audio | **full re-render** — every scene's timing derives from talk.js |
| Engine upgrade changed color/determinism internals | full re-render — mixing chunks across engine versions works (mux re-encodes legacy chunks once) but the seam frames may differ visually |
| Anything near a scene boundary | patch a range that extends past the boundary, so the seam lands inside identical content |

A mux of all-current chunks finishes in seconds (stream copy — chunks already carry
BT.709 delivery color); a mixed set still verifies correctly, it just re-encodes once.

## Versioning discipline under pressure

- `final-v1.mp4`, `final-v2.mp4` — numbers are cheap, regret is expensive. mux refuses
  to overwrite without `--force` for exactly this reason.
- The version that **shipped** is read-only forever, including its chunk set. If a
  platform takes the video down or a correction ships, the diff between v-shipped and
  v-fixed is your evidence of what changed.
- Name fix renders by cause, not just number, when the cause matters:
  `final-v2-subfix.mp4` beats `final-v2.mp4` when you later ask "which one fixed the typo".

## Archiving the project when it closes

Storage reality: an 8-minute film accumulates 1+ GB of chunks. What matters is small.

**Keep forever (tiny — these ARE the production):**

- `story/` — dialogue, segments.json, style.js, srchips.js: the complete authored source
- `talk.js` + `vo/` if re-recording is unlikely — talk.js alone regenerates timing
  math, but not the audio
- `distribution/posting-package.md` + final covers
- the shipped `final-vN.mp4` (or move it to cold storage)
- `sfx.wav`, `narration.wav`, `bed.wav` if you keep vo/ — they are cheap to rebuild but
  keeping them makes a re-mux a ten-second operation

**Safe to delete (large, regenerable):**

- `out/` chunks — rebuildable from story/ + vo/ any time with `publish`
- `stills/` — one command away
- `node_modules/` in the scaffolded project — `npm ci` restores it from the lockfile
- `.cache/`, browser profiles, any `*.partial.mp4` strays (a partial that survived means
  a mux crashed — the atomic rename guarantees the final was never half-written)

The test of a good archive: clone the project folder onto a fresh machine, `npm ci`,
`npm run mix` (or stub), `npm run publish` — if the film rebuilds, nothing important
was thrown away.
