# Production pipeline — rat-prime-minister

## What was built

`rat-prime-minister` is a bilingual (Thai/English), fully fictional political satire about Nibbles Crumbly, a rat who becomes prime minister of the fictional republic of Sarakhan through generic bureaucratic absurdity. Both editions ship as separate vertical videos with localized jokes rather than literal translation.

## Pipeline actually used

1. Scaffolded clean workdirs outside the repository with `new-project.py`, copied each self-contained language overlay over the scaffold, and ran `npm ci`.
2. Wrote 24 contiguous dialogue rows per language in `index|speaker|text` format, with matching speaker order but localized joke wording.
3. Created one shared stitched-paper visual system plus thin per-language copy/registration files; the two language editions therefore share composition while carrying different typography and jokes.
4. Ran `npm run stub`, contact-sheet stills, and `npm run check-subs` before audio lock. This caught composition and subtitle problems before any expensive publish.
5. Generated scratch edge-tts through `tools/tts-gen`, measured runtime, rewrote the first pass down from roughly 175 seconds (English) to the target range, then regenerated final voice files.
6. Thai voice casting changed during production: `th-TH-PremwadeeNeural` repeatedly returned no audio for the rat lines, including no-boundary attempts. The rat was recast to `en-US-AvaMultilingualNeural`, which synthesized Thai reliably and provided word timing. Narration remains `th-TH-NiwatNeural`.
7. Final timings were produced only by `npm run mix`; `talk.js` was never edited by hand. English locked at about 121.5 seconds. Thai was slowed after the first pass because its initial 94-second runtime was too short for the approximately-two-minute target.
8. Built a deterministic original broken-march bed with `examples/active/rat-prime-minister/tools/make_bed.py`, built declared procedural cues with `npm run sfx`, then published chunks and muxed with narration + bed + SFX. The production bed gain was `-24 dB` (not the mux default); this is what produced the required roughly 22 dB pause-vs-speech separation. After the first complex-script karaoke fix, Thai was republished as `out/v2*` and `final.mp4` was deliberately replaced through mux `--force`. A later shared spacing fix changed Latin karaoke too; the current source overlay and curated stills include it, but the external English final was not republished as part of this repository change and should not be treated as matching that latest renderer. The source bed generator was also corrected to emit whole four-bar cycles; the external production bed and mux were not rebuilt in this source-only follow-up.

## Runtime lessons

- The first pass exposed script-length inflation before render: scratch TTS is not just a voice check, it is the cheapest runtime measurement in the pipeline.
- Thai speech density is not equivalent to English speech density. Matching beat count does not mean matching duration; scratch synthesis must happen before scene lock.
- Karaoke word timing is useful but optional per line. The tool chain correctly degrades when a voice cannot provide it, but production should prefer voices that do provide it when subtitles use karaoke.

## Visual upgrade pass (v2 system, rendered as v3 chunks)

After the first ship, a full-frame audit (19 stills across the timeline) catalogued systematic defects: Thai subtitle rows colliding vertically, copy overflowing fixed-width chips, props clipped by frame edges through multiplane dollies, chips colliding with character heads, and dead vertical space in the 9:16 frame. The upgrade rewrote `story/visual-system.js` around measure-first typography, vertical zone composition, per-scene lighting (light shafts, vignettes), character face expressions (smug/shock/nervous/grin), full scene-transition coverage, and gentler camera dollies — then re-published both languages as v3. Dialogue, voice, and talk.js timing were NOT touched; the upgrade is purely visual.
