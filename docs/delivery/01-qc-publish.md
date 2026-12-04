# Guide: QC and publishing

## 7-point QC checklist — complete every time before sending to phone

| # | Check | Passes when |
|---|---|---|
| 1 | ffprobe on the final file (mux runs it automatically) | dimensions = the canvas truth in index.html (1080×1920 vertical, or the project's flipped profile), 30fps, H.264, yuv420p, BT.709 tv, AAC 48kHz, faststart, frames = fps×dur |
| 2 | hard gate (mux exits non-zero on failure) | integrated within 0.25 LU of −15.5 LUFS, true peak ≤ the verify ceiling (default −1.5 dBTP; `--tp-headroom` accounts for AAC overshoot — see caveats) |
| 3 | music bed below speech | 20–24 dB — **only checked if you pass `--pause=a-b --speech=c-d`** at real regions, see caveats below |
| 4 | chunk seams | extract frames before/after each boundary, compare by eye — differences are acceptable if the boundary coincides with a scene cut |
| 5 | color vs stills | extract a frame from the mp4 at the same timestamp as a still — 1–2 RGB levels off is normal |
| 6 | subs/headings/chips | re-scan every scene against safe zones on the **final file** |
| 7 | character voices | listen to every character-spk source file — correct language/content (production almost shipped with this unverified) |

### Audio measurement caveats (real false positives)

- **The bed check is opt-in.** Without `--pause` and `--speech`, mux prints a skip note. Pick a region that is really silent in your narration (e.g. between two scenes). A window inside speech gives a meaningless reading.
- **True-peak ceiling:** AAC encoding adds roughly 0.1–0.3 dB of overshoot. `--loudness-tp` is the desired post-encode ceiling (default −1.5 dBTP); mux subtracts `--tp-headroom` (default 0.3 dB) internally so loudnorm targets −1.8 dBTP and the encoded file still verifies at −1.5 dBTP. Set `--verify-tp` only when a platform requires a different post-encode ceiling — do not solve overshoot by making the ceiling stricter.
- **Auto-ducking (`--bed-duck`)** changes bed semantics by design: the bed dips under speech and rises in pauses, so the static-mode 20–24 dB pause-vs-speech window no longer applies — read the printed values as information, and judge the balance by ear in a real pause. Ducking is driven by the narration energy itself (ffmpeg `sidechaincompress`), so it works equally for recorded and synthesized voices.
- **Generated SFX is part of the measured mix.** If `sfx.wav` exists, mux auto-detects it as a third input and loudness is normalized after narration + bed + SFX are combined. Rebuild it with `npm run sfx` when cues change; remove it deliberately if the production should return to the 2-input mix.
- The optional pause-vs-speech RMS check measures the **final mixed audio**, not the bed in isolation. Choose regions without SFX hits or they can raise the pause reading and skew the result.
- **A chunk boundary coinciding with a scene cut** always measures high frame difference because the picture genuinely changes — it's not a broken seam; verify continuity of audio/props within the scene instead

## Motion blur — opt-in film-like temporal supersampling

`--motion-blur=low|high` on `render` and `publish` averages sub-shutter renders into every output frame (low: 4 samples at 180°, high: 8 samples at 240° shutter — the film-camera convention). Fast camera moves, walking characters, and cascading graphics gain the smooth motion blur real cameras produce, instead of the staccato step of a zero-shutter render.

- **Cost scales linearly with samples** — a high-blur publish renders 8× the frames. Never use it for layout checks or iteration; decide at final delivery time
- **Deterministic and seamless** — the accumulation is exact IEEE arithmetic inside the page, so blurred chunk seams align pixel-perfectly with a serial blurred render (e2e-verified). The seam QC rule above applies unchanged
- Default is `off`; an off render is byte-identical to before the feature existed
- Because blur softens fast motion, re-run the stills QC (`npm run stills`) unaffected — stills always render sharp; judge blur on the video itself

## Chunk cache — skipping what determinism makes redundant

`npm run publish -- --cache` enables content-addressed chunk skipping. Because render(t) is a pure function, a chunk whose inputs cannot have changed must produce byte-identical output — re-rendering it is wasted work.

- **Conservative by design** — the cache key hashes *every* input globally (index.html, core/, features/, story/, talk.js, the render page, and the engine itself) plus chunk range, encoding settings, and blur preset — an engine upgrade therefore re-renders, which is exactly what correctness demands. Any source edit anywhere invalidates all chunks. Correctness over hit rate: a wrong cache hit would silently ship stale pixels — the worst failure a determinism-guaranteed system can have
- **The real wins** — an interrupted publish resumes for free (finished chunks skip, missing ones render), and a no-change re-publish is instant. The manifest (`out/<prefix>chunk-cache.json`) is written only after a fully successful publish, so a partial chunk from a killed render never has a cache entry and always re-renders
- **After editing source**, increment `--out` as usual (or `--force`, which bypasses the cache entirely) — the never-overwrite law is unchanged
- Opt-in only: without `--cache`, publish behaves exactly as before

## Covers — always make two

A cover is **artwork composed for a static frame**, not a captured video frame — frames are composed for motion (mid-gesture subjects, empty headline space because subtitles own the bottom third, unpredictable cam() crop). Production ships covers painted by a dedicated cover scene or a bespoke artwork script reusing the film's palette. Deliver two per video so the channel can choose:

1. **Light/question** — bright background, the central question as the headline, hero visual.
2. **Dark/twist** — near-black background, the twist or payoff phrasing, one strong accent.

Keep the headline inside the safe margins and test readability at phone-thumbnail size, not editor size. Full workflow — including per-platform cover shapes and the posting package: [02-social-package.md](02-social-package.md).

## File versioning

- Name outputs with `--out`, e.g. `final-v1.mp4, final-v2.mp4` — **never overwrite**; you'll want to roll back or compare pacing. mux enforces this: an existing `--out` is refused unless `--force` is passed, and the file appears atomically — mux writes `<out>.partial.mp4`, verifies every QC gate against it, and renames only on PASS, so a crash or a failed gate never leaves a half-written final file
- Chunks in `out/` eat disk fast (an 8-minute film ≈ 1+ GB) — keep them until the project closes, then clean up
- Fixing only some scenes: render the affected ranges under a NEW `--out` prefix and copy the untouched chunks (see [03-fixing-and-archive.md](03-fixing-and-archive.md)). Chunks rendered by the current engine already carry BT.709 delivery color, so mux stream-copies the video instead of re-encoding it — a mux of all-delivery chunks finishes in seconds. Mixed sets (e.g. copied chunks from before an engine upgrade) still work: mux re-encodes once, converting only the legacy inputs

## Publishing — Facebook Reels / TikTok

### Verified compatible specs

- Vertical 9:16 1080×1920 — both platforms accept natively
- 8–10 minute uploads work in-app, but **Facebook's scheduling/API tools cap at 90 seconds** — if you need a scheduler, produce a separate short cut
- Short videos always finish stronger — consider a 60–90 s teaser edit

### Required at upload time (legal/platform policy)

1. **Tick "AI-generated content" during upload** — both Meta and TikTok require disclosure of synthetic media; skipping risks distribution limits or takedown
2. **The caption must state** that visuals/characters are simulated + character voices are synthetic (when imitating real people)
3. The in-video footnote (registered with `setFootnote()`) — never remove it; it's your disclosure evidence inside the media itself
4. Real-person stories: unverified allegations must be phrased as "reported/unverified" in the script itself, not just in disclaimers

### Final check before publishing — on a real phone only

- Watch the whole film in the actual app (or transfer to phone) — top headings may collide with the account-name bar, subs with UI buttons; passing QC numbers doesn't cover this
- Listen to the pacing — can a general audience keep up with your chosen tempo, not just you who wrote the script
