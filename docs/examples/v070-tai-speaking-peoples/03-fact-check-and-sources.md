# Fact-check notes and sources — why the script says what it says

Distilled from the production's editorial log (`log/story.md` §8–9). The film
compresses a genuinely contested subject into 2:57, so the production kept an
explicit list of **things the narration must not claim** and **things the cards
and footnotes must carry instead**. Reproduced here because the same rules apply
to anyone extending or localizing this production — and because the footnote
chips in `story/style.js` only make sense with this list in hand.

## Naming and classification caveats

These are the traps the script deliberately walks around. Several are
administrative or geographic categories that look like language groups but
aren't:

- `จ้วง` (Zhuang) is an official Chinese administrative category spanning
  several Tai branches — not one tidy language group.
- `ไต` (Dai) in China is likewise an administrative umbrella — Tai Lue, Tai
  Nüa/Tai Mao and others — centered on Sipsongpanna and Dehong, but covering
  more than a single area.
- `ตั่ย`/`นุง` (Tày/Nùng) usually sit in the traditional Central branch;
  `ไทดำ/ไทขาว/ไทแดง` (Black/White/Red Tai) are Southwestern in the traditional
  frame — but "Red Tai" has real classification and identity disputes.
- Tai Nüa is Southwestern in the traditional three-branch frame despite the
  name meaning "northern/upper Tai"; internal Southwestern splits remain
  contested.
- `ลาวลุ่ม/ลาวเทิง/ลาวสูง` are old geographic/altitude categories, not language
  groups — and most Lao Theung/Lao Sung are **not** Tai-language speakers.
- `อีสาน` is linguistically close to Lao but carries identity/political
  dimensions — never call it all "Lao Isan" without a caveat.
- `ไทเขิน` (not "ไทคืน") matches Thai academic usage and the Khuen language's
  own name.
- `ผู้ไท` (Phu Thai) and `พวน/ไทพวน` are not the same group, despite
  name-similarity confusion in some contexts.
- Ethnic population counts ≠ speaker counts.
- `ไทอาหม` (Ahom) is no longer an everyday spoken language — it survives via
  manuscripts, ritual, and revival teaching; its ~13th-century arrival in Assam
  rests on tradition/local history, so the detailed chronology ships as a
  footnote, not narration.
- Proto-Kra-Dai's homeland and Proto-Tai's branching point are not necessarily
  the same place, and both are debated.

## Era handling

- The narration speaks in **พุทธศตวรรษ** (Buddhist centuries) because the
  audience is Thai; every timeline and footnote on screen shows the
  **คริสต์ศตวรรษ** (CE) range alongside to stay anchored to the sources.
- The Chinese-loanword evidence window (พ.ศ. 13–16) covers roughly **CE 8th–10th
  centuries**; the written-record window (พ.ศ. 16–19) covers roughly **CE
  11th–13th** — the two century systems don't align on round numbers.

## The one rule the whole film hangs on

**A language map is not an ancestry map.** Language spread is not wholesale
population migration. Line 26's phrasing — "the map doesn't tell you who shares
blood" — was chosen over any positive ancestry claim, and the on-screen
disclaimer bar ("map is schematic · ranges approximate · language map ≠
ethnicity map") is the visual form of the same rule.

## Where the caveats live

The narration stays conversational; the precision lives in the visual layer:

- **Main cards** carry facts the colloquial narration can't (e.g. "the
  single-migration Altai theory lacks modern academic support" backs line 1's
  "it's more complicated than that").
- **Footnote chips** carry the contested points — central-branch dispute,
  schematic-map disclaimer, naming caveats.
- **One main card per scene** — never stack multiple long cards at once.

## Sources the editorial decisions leaned on

Grouped by role, as the log kept them:

- **Family overviews** — Jenks & Pittayaporn, "Kra-Dai Languages" (Oxford
  Bibliographies); Strecker & Pittayaporn, "Tai Languages" (The World's Major
  Languages)
- **The dating evidence** — Pittayaporn, "Layers of Chinese Loanwords in
  Proto-Southwestern Tai…" (Manusya 17, 2014)
- **Origins and dispersal** — Baker, "From Yue to Tai" (JSS 90); Evans, "The
  Tai Original Diaspora" (JSS 104); Tao et al., "Phylogenetic evidence reveals
  early Kra-Dai divergence…" (Nature Communications 2023 — used as
  model-dependent)
- **Border-region linguistics** — Holm, "Linguistic Diversity along the
  China–Vietnam Border" (LTBA 33.2); Luo, Hartmann, Li & Sysamouth, "GIS
  Mapping and Analysis of Tai Linguistic and Settlement Patterns in Southern
  China"
- **Classification internals** — Robinson, "Further classification of
  Southwestern Tai 'P' group languages" (Chula MA thesis, 1994)
- **Demographics** — Lao Statistics Bureau/UNFPA Census 2015; Vietnam GSO 53
  Ethnic Minorities 2019
- **Ahom/NE India** — Stephen Morey's work on Assam Tai languages and Ahom
  maintenance/revitalization
- **Tai Khuen specifically** — อรพัช บวรรักษา วิราพร หงษ์เวียงจันทร์ และเนมิ
  อุนากรสวัสดิ์, "อิทธิพลของภาษาไทยที่มีต่อภาษาไทเขินถิ่นเชียงตุง…" (มังรายสาร
  2024); วิถี พานิชพันธ์, "ไทเขินแห่งเชียงตุง" (2556)
- **Phu Thai contact** — Pacquement, "Languages in contact: the case of Phu
  Thai" (SEALS 25, 2015)
- **Counting/classification variance** — Ethnologue / Glottolog / Endangered
  Languages Project, cited on screen as examples of *differing* counts, not
  settled truth
- **Genetics 2013–2024** — read as migration + admixture, not replacement

The on-screen source chips (`story/srchips.js`) name a per-scene subset of
these — Strecker & Pittayaporn / Ethnologue, Pittayaporn 2014, Baker, Evans,
and the census sources — via `defineSourceChips()`.
