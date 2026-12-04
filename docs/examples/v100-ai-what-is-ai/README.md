# v100-ai-what-is-ai — writeup index

Production notes for [`examples/active/ai-what-is-ai/`](../../../examples/active/ai-what-is-ai/), the first landscape (1920×1080) production and the bilingual YouTube mockumentary example for aiyu-studio 1.0.0 — a Thai/English AI-history documentary rewritten as a revised 1987 corporate-training film.

Unlike earlier productions, this one shipped **continuous production logs inside the example overlay** — written during production, not reconstructed after. They are the detailed writeup:

| File | Contents |
|---|---|
| [logs/timeline.md](../../../examples/active/ai-what-is-ai/logs/timeline.md) | the full production timeline — every scene, correction round, and render pass as it happened |
| [logs/techniques.md](../../../examples/active/ai-what-is-ai/logs/techniques.md) | the technique checklist with per-scene usage and the composition recipes invented along the way (the landscape rules now taught in the authoring skill) |
| [logs/bugs.md](../../../examples/active/ai-what-is-ai/logs/bugs.md) | twelve structured bug reports — eight template-level defects fixed upstream with unit coverage, four story-level composition bugs whose lessons became skill rules |
| [logs/research.md](../../../examples/active/ai-what-is-ai/logs/research.md) | the real research notes behind every verified source chip in the film |

## What it taught upstream

- **Landscape correctness** — six template bugs (vertical-only literals in measure-subs/atmosphere/chips/metadata, NaN from semantic string seeds in ink/map, vertical-assumed contact sheets) fixed in the template with tests, vertical output kept bit-identical.
- **Landscape composition grammar** — the six rules now in the `aiyu-authoring` skill: sacred subtitle lane, evidence above ~0.70H, compact top metadata band with background decoration inside the collision audit, archival panel lifecycles, crisp dark-on-light text, horizontal-room scene handoffs.
- **Exposure holds** — the fourth `holdSeconds` column in segments.json, born here and upstreamed as a pipeline feature with craft-QC exposure measurement.
- **Known limitation recorded** — the final 1.15x playback-speed pass is a post-hoc remap outside the pure render(t) workflow; a first-class `--speed` pipeline option is on the roadmap.

The example rebuild path (installer, per-language bed seeds, mux parameters) is documented in [the example README](../../../examples/active/ai-what-is-ai/README.md).
