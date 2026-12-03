# Guide: the social package — titles, captions, covers

The video file is only half of what a platform shows. The other half — title, caption,
hashtags, cover — is written under time pressure at upload time unless it was prepared
while the production facts were still fresh. The practice that survived production:
**write the package as a document inside the project, before the render finishes.**

## The document: `distribution/posting-package.md`

One markdown file per production, committed with the project (it is text — the
no-media rule does not apply). Compare the localized [Thai](../../examples/active/rat-prime-minister/th/distribution/posting-package.md)
and [English](../../examples/active/rat-prime-minister/en/distribution/posting-package.md)
satire packages, or the platform-specific [documentary package](../../examples/active/tai-speaking-peoples/distribution/posting-package.md).

Sections it must carry:

1. **Title options** — one recommendation plus 3-4 alternatives. The forms that work
   for documentary shorts: a question the viewer cannot answer ("X จริงหรือ?"), or a
   scope correction ("ไม่ได้มีแค่ในประเทศไทย"). Write them while the script's hook is
   still in your head — after a week every title reads the same.
2. **Per-platform captions** — do not reuse one caption everywhere:
   - **TikTok** — short, hook first line, question at the end to pull comments, hashtags
     can run long (5-8).
   - **Facebook Reels** — Facebook throttles distribution when hashtags pass ~3-5; write
     a fuller caption (Facebook audiences read) and keep the tag list short.
   - **Instagram** — mid-length, add the factual caveat lines the video itself carries
     (they age well in comments).
   - **YouTube** — keyword-front title, a real description paragraph, **chapters with
     timestamps** (read them off talk.js line times — they are already exact), and a
     comma-separated tag list mixing Thai and English terms.
3. **Hashtag pool** — more tags than you will use, so swapping is a copy-paste, not a
   writing session.
4. **Cover guide** — which cover files exist and which platform each is for (below).

## Covers are artwork, not frames

A video frame is composed for motion: the subject is mid-gesture, the headline space is
empty because subtitles own the bottom third, and cam() zoom crops unpredictably.
Production learned this the hard way — the shipped cover was painted by a **dedicated
cover scene/script as standalone artwork**, not captured from the film.

Practical approach, cheapest first:

1. **Dedicated cover scene in style.js** — a scene that never enters `defineScenes`,
   composed for a static frame: headline huge and centered in the upper half (inside
   safe margins), one hero visual, no subtitle band. Render it with
   `npm run stills -- <t>` and crop/export the jpg.
2. **Bespoke artwork script** — for map/painterly films, a small standalone canvas
   composition reusing the film's palette and vocabulary at poster density.
3. **Frame capture** — acceptable only when a frame happens to read as a poster at
   thumbnail size; verify by shrinking it to phone-thumbnail scale, not editor size.

Make several covers per platform shape (vertical for TikTok/Reels/Shorts, horizontal
for YouTube proper) and note them in the cover guide with one line each: which mood,
which platform. Uploaders pick, they don't compose.

## Timing

Write the package during the QC pass, not after: the facts you need (exact chapter
times, the hook phrasing, the caveat wording) are all on screen in front of you.
A package written a week later is measurably worse — production notes show the
caveats and chapter list were lifted straight from the QC viewing.
