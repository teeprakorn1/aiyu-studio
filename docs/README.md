# aiyu-studio documentation

Organized by production journey. Each guide folder has a README index; `images/` holds the README stills and pipeline diagrams.

```
docs/
├── README.md                     ← you are here (the hub)
├── acknowledgements.md           external lineage, deliberate divergences, and original production work
├── getting-started/
│   ├── README.md                 setup and first-project guide index
│   ├── 01-quickstart.md          zero to first video, step by step + scaffolded structure
│   └── 02-troubleshooting.md     setup/first-run failures productions hit — python alias, npm.cmd, browser, mux
├── authoring/
│   ├── README.md                 authoring guide index
│   ├── 01-scenes.md              scenes in style.js · runtime API · safe zones · ink · papercraft/text layout · editorial · depth · transitions
│   ├── 02-dialogue-audio.md      dialogue · segments.json · TTS · tempo · music bed · SFX
│   ├── 03-cinematic.md           realistic humans · layered backgrounds · water · frame treatments · photo evidence · multiplane depth
│   ├── 04-maps.md                animated data-driven maps · routes/regions · morphing · raster basemaps
│   ├── 05-parameterized.md       data-driven variants · batch rendering
│   ├── 06-globe.md               dot-matrix globe · great-circle arcs · markers
│   └── 07-trees.md               tidy tree diagrams · lineage/succession stories
├── delivery/
│   ├── README.md                 delivery guide index
│   ├── 01-qc-publish.md          7-point QC · covers · Reels/TikTok specs · legal/platform rules
│   ├── 02-social-package.md      posting package — titles · per-platform captions · chapters · cover artwork
│   └── 03-fixing-and-archive.md  patching scenes · re-render decisions · project archival
├── examples/
│   ├── README.md                 what the examples/ folders are — active vs legacy archaeology
│   ├── v010-jensen-legend/       the first production — pipeline notes v3–v7
│   ├── v020-thai-origin/         the cinematic production — where the modules came from
│   ├── v070-tai-speaking-peoples/ first active production — atlas maps · upstreamed fixes · fact-check & sources
│   ├── v090-rat-prime-minister/ bilingual satire — stitched-paper system · TTS lessons · technique selection
│   └── v100-ai-what-is-ai/     first landscape production — corporate-film identity · landscape rules · production logs
├── testing/
│   ├── README.md                 index + quick reference
│   ├── 01-test-strategy.md       why the pyramid exists · what is enforced · what is not tested
│   ├── 02-unit-tests.md          unit suite · load-script harness · adding tests
│   ├── 03-e2e-tests.md           pipeline · determinism · preview · golden stills · platform traps
│   └── 04-ci.md                  workflow anatomy · reproducing CI locally
├── history/                    release development narratives archived out of CHANGELOG.md
└── images/                       flagship scene stills + SVG/JPG pipeline diagram used by the repo READMEs
```

## Recommended path

**First project:** quickstart → (audio + scenes interleaved) → qc-publish before release

**Later projects:** jump straight into whichever guide you need

**Choosing a character style:** mascot / presenter formats use the runtime's `person()` (see authoring/01-scenes). Historical or cinematic stories use `personTH()` from `features/people.js` together with `features/atmosphere.js` (see authoring/03-cinematic). The two can be mixed in one film.

**Copying code from examples:** examples are code only. Check [authoring/01-scenes.md §12](authoring/01-scenes.md) for global-name collisions before pasting.

**Current runnable examples:** [rat-prime-minister](../examples/active/rat-prime-minister/README.md) (vertical bilingual satire) and [ai-what-is-ai](../examples/active/ai-what-is-ai/README.md) (landscape bilingual mockumentary) are source-overlay examples; their installers create a clean scaffold rather than asking you to copy generated project files.

## Related docs elsewhere in the repo

| File | Use when |
|---|---|
| [../README.md](../README.md) | repo overview + golden rules |
| [../template/README.md](../template/README.md) | scene cheatsheet + complete person() params — keep open next to authoring/01-scenes while writing |
| [../AGENTS.md](../AGENTS.md) | the five development laws, dependency direction, JSDoc policy — read before contributing |
| [../examples/legacy/jensen-legend/README.md](../examples/legacy/jensen-legend/README.md) | see how complex scenes are written in the real 19-scene implementation |
| [../examples/legacy/thai-origins/README.md](../examples/legacy/thai-origins/README.md) | the cinematic production the map/humans/atmosphere modules were extracted from |
| [../examples/legacy/tai-speaking-peoples/README.md](../examples/legacy/tai-speaking-peoples/README.md) | atlas maps, grouped narration, chip layout — the first active production |
| [../examples/active/rat-prime-minister/README.md](../examples/active/rat-prime-minister/README.md) | bilingual stitched-paper satire — use `tools/install.py` for the easiest runnable demo |
| [history/README.md](history/README.md) | development narratives per release — the verbose process records archived out of the changelog |
| [../CHANGELOG.md](../CHANGELOG.md) | version history |

## Three rules that will save you even if you read nothing else

1. **Everything derives from the single `talk.js`** — subtitles, scene boundaries, mouth envelopes, video duration all scale with the audio automatically. Never hand-edit talk.js; always re-run `mix-studio.py`
2. **Always check safe zones with stills before a real render** — cam() zooms constantly, so on-screen positions never match the coordinates you wrote
3. **Keep older video versions** — use a new `--out` prefix (`v1`, `v2`, `v3`); only use `--force` when replacement is intentional
