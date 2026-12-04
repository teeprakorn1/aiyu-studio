# Techniques Ledger — ai-mock-doc

สถานะ: ✅ ใช้แล้วและตรวจในฉาก · 🔄 กำลังใช้/ต้องตรวจเพิ่ม · ☐ ยังไม่ได้ใช้

| เทคนิค | ใช้แล้ว | ฉากที่ใช้ | หมายเหตุ/สูตรที่คิดขึ้นเอง |
|---|---|---|---|
| `person()` chibi characters | ✅ | (ดูสรุปสุดท้าย) | — |
| `personTH()` realistic people | ✅ | (ดูสรุปสุดท้าย) | — |
| อย่างน้อย 3 ตัวละคร/ผู้คน + mouth sync | ✅ | (ดูสรุปสุดท้าย) | — |
| subtitle rail default | ✅ | (ดูสรุปสุดท้าย) | — |
| karaoke active word | ✅ | (ดูสรุปสุดท้าย) | — |
| `kwEmbed()` scarce keyword typography | ✅ | (ดูสรุปสุดท้าย) | — |
| layout algebra `arrangeRow/arrangeGrid/nextTo/alignTo` | ✅ | (ดูสรุปสุดท้าย) | — |
| keyframe `track()` + `atLine()/atWord()` | ✅ | (ดูสรุปสุดท้าย) | — |
| arc-length paths `arcPath/pointAt/tangentAt` | ✅ | (ดูสรุปสุดท้าย) | — |
| camera grammar (`focusCam`, zoom/pan, `focusOn`, `circumscribe`) | ✅ | (ดูสรุปสุดท้าย) | — |
| `paperCard()` cards | ✅ | (ดูสรุปสุดท้าย) | — |
| indication primitives | ✅ | (ดูสรุปสุดท้าย) | — |
| scene transitions | ✅ | (ดูสรุปสุดท้าย) | — |
| atmosphere/texture/light/dust | ✅ | (ดูสรุปสุดท้าย) | — |
| editorial devices | ✅ | (ดูสรุปสุดท้าย) | — |
| depth/multiplane | ✅ | (ดูสรุปสุดท้าย) | — |
| props | ✅ | (ดูสรุปสุดท้าย) | — |
| sketch annotations | ✅ | (ดูสรุปสุดท้าย) | — |
| motion blur ในฉากความเร็วสูง | ✅ | (ดูสรุปสุดท้าย) | — |
| source chips + footnote | ✅ | (ดูสรุปสุดท้าย) | — |
| procedural bed music + SFX cues | ✅ | (ดูสรุปสุดท้าย) | — |
| deterministic semantic `srnd` seeds | ✅ | (ดูสรุปสุดท้าย) | — |
| map module + animated real-geometry routes อย่างน้อย 2 ฉาก | ✅ | (ดูสรุปสุดท้าย) | — |

> ⚠️ ตารางนี้คือเช็คลิสต์ตั้งต้นก่อนเขียน visual system — สถานะจริงสุดท้ายอยู่ที่หัวข้อ "สรุปสุดท้ายหลัง render verification" ด้านล่าง ห้ามอ่านตารางนี้เป็นสถานะปัจจุบัน

## สูตรที่คิดขึ้นเอง / composition patterns

(จะ append เมื่อมี pattern ที่พิสูจน์แล้วในฉากจริง)

## รอบเขียน visual system แรก (13:31)
| เทคนิค | ใช้แล้ว | ฉากที่ใช้ | หมายเหตุ/สูตรที่คิดขึ้นเอง |
|---|---:|---|---|
| characters + mouth sync | ใช่ | ทุกฉาก | host/expert/archivist ใช้ person(); AI เป็น custom procedural unit; crowdTH ใช้ personTH เป็นผู้ชม/ประชาชน |
| subtitles rail/karaoke | เตรียมแล้ว | ทั้งเรื่อง | SUB_KARAOKE=true และ wordtimes.json จริง; kwEmbed ใช้เฉพาะคำ turning point |
| layout algebra | ใช่ | cold/expert/modern | arrangeRow สำหรับแผน 3 ใบ, arrangeGrid สำหรับ rules/แมว/pos |
| keyframe tracks | ใช่ | cold/expert/revival | COLD_ZOOM, MARKET_P, CONFIDENCE_P, REVIVAL_CAM_KEYS ผูก atLine เท่านั้น |
| arc-length paths | ใช่ | dartmouth/alphago/expert/modern | route + arrow marker บน arcPath; confidence graph slicePts; token conveyor เคลื่อนตาม arc-length |
| camera grammar | ใช่ | ทุกฉาก | cam drift ต่ำมาก; focusCam สำหรับ atlas map; focusOn/circumscribe ใช้เป็น editorial attention |
| cards + indication | ใช่ | dartmouth/winter/expert/revival/alphago/modern | paperEvidence เป็น archival evidence; speechPlate เป็น dry forensic annotation |
| transitions | ใช่ | boundaries 5/11/16/20/25/30 | ink สำหรับกระโดดยุค, flash สั้นสำหรับ reveal สำคัญ |
| atmosphere | ใช่ | ทุกฉาก | circuit field, floor gradient, glow, snow, caption scrim, grain, vignette |
| editorial/depth/props/sketch | ใช่บางส่วน | winter/dartmouth/modern/revival | sketchArrow/underline, plane-depth server room, source chips/footnote; ต้อง QC ความพอดี |
| motion blur | ยัง | จะใช้ตอน render/publish เฉพาะช่วงความเร็วสูง | candidate: map route และ token conveyor |
| source chips | ใช่ | ทั้งเรื่อง | srchips.js ผูก fact ranges แล้ว แต่ยังต้องตรวจ visual collision |
| SFX cues | ใช่ | punchline/transition | tapestop/paper/stamp/wind/sparkle/click/whoosh/pop/bell; ยังไม่ build sfx.wav |

## บันทึก refinement รอบ 1 (13:52)
- Landscape metadata formula: source chips/footnote ต้องเป็น compact top band แล้วค่อยวาง title ใต้ band นั้น ไม่ใช่ scale vertical y=268/300 ตรง ๆ
- Annotation rule ที่ใช้ได้: speechPlate/evidence card ต้องอยู่เหนือ y≈0.70H ใน landscape เพราะ subtitle rail แบบ YouTube ครอบคลุมพื้นที่ล่าง
- Scene handoff rule: archival panel ที่เป็นของยุคก่อนต้องมี lifecycle fade-out ไม่ใช่ค้างถาวร — ใช้ `rv(current)*(1-rv(next))` สำหรับ evidence ที่ถูกแทนที่

## สรุปสุดท้ายหลัง render verification (14:25)

ตารางแรกด้านบนเป็นเช็คลิสต์ตั้งต้นก่อนเขียน visual system; สถานะที่แท้จริงของ production สรุปที่นี่ ทุกข้อถูกใช้หรือตัดสินใจอย่างมีเหตุผลแล้ว:

| เทคนิค | ใช้แล้ว | ฉากที่ใช้ | หมายเหตุ/สูตรที่คิดขึ้นเอง |
|---|---|---|---|
| `person()` chibi characters | ✅ | cold/expert/revival/modern | host/expert/archivist เป็น person rigs แยก silhouette และบทบาทชัด |
| `personTH()` realistic people | ✅ | revival/alphago/modern | crowdTH ใช้เป็นประชาชน/ผู้ชมแบบไม่แย่งความสนใจ |
| อย่างน้อย 3 ตัวละคร/ผู้คน + mouth sync | ✅ | ทั้งเรื่อง | narrator/expert/AI voice + host/expert puppets; mouth envelopes มาจาก talk.js |
| subtitle rail default | ✅ | ทั้งเรื่อง | landscape lower rail, max width QC ผ่าน |
| karaoke active word | ✅ | 32/37 timed lines | wordtimes จริงจาก edge-tts เมื่อ voice รองรับ |
| `kwEmbed()` scarce keyword typography | ✅ | Dartmouth/Deep Blue/AlphaGo/Transformer/ChatGPT | ใช้เฉพาะ turning point ไม่ใช้เป็นตัวตกแต่งทั่วไป |
| layout algebra | ✅ | cold/expert/modern | arrangeRow/arrangeGrid/nextTo/alignTo สำหรับแผน 3 ใบ, rules, token rows |
| keyframe `track()` + `atLine()/atWord()` | ✅ | cold/expert/revival/map beats | ไม่มีวินาทีสัมบูรณ์ใน keyframes |
| arc-length paths | ✅ | Dartmouth map, AlphaGo map, confidence graph, token conveyor | route ใช้ cubicPoly/arcPath/pointAt/tangentAt |
| camera grammar | ✅ | ทั้งเรื่อง | focusCam/cam/focusOn/circumscribe; drift ต่ำเพื่อลด seasickness ใน landscape |
| `paperCard()` cards | ✅ | Dartmouth/ALPAC/Lighthill/expert/Transformer/ChatGPT | evidence card + compact metadata band |
| indication primitives | ✅ | ทุก act | speechPlate, selHL, sketch arrows/underlines |
| scene transitions | ✅ | boundaries 5/11/16/20/25/30 | ink/flash/whoosh ตามการเปลี่ยนยุค ไม่ใช้ transition ทุกบรรทัด |
| atmosphere/texture/light/dust | ✅ | ทั้งเรื่อง | circuit field, floor gradient, glow, snow, caption scrim, grain, vignette |
| editorial devices | ✅ | ทั้งเรื่อง | source chips, footnote, evidence labels, dry annotations |
| depth/multiplane | ✅ | Deep Blue/server room/modern | server depth planes และ foreground/background separation |
| props | ✅ | chessboard, Go board, cats, servers, token chips, AI unit | props ทำหน้าที่เล่าเรื่อง ไม่ใช่ของแต่งจอ |
| sketch annotations | ✅ | winter/dartmouth/modern/revival | arrows/underline/circle ใช้แบบหน่วยสืบสวน |
| motion blur ในฉากความเร็วสูง | ✅ | final render ทั้งเรื่องด้วย `--motion-blur=low` | temporal supersampling 180°; มีผลชัดใน map route/token conveyor/camera moves |
| source chips + footnote | ✅ | ทั้งเรื่อง | chips ผูก fact ranges และ footnote disclosure synthetic voices/interpretation |
| procedural bed music + SFX cues | ✅ | ทั้งเรื่อง | broken-march bed 34.286s loop + 11 cues; bed calibrated ด้วย measured pause-vs-speech gap |
| deterministic semantic `srnd` seeds | ✅ | ทุก texture/props | ใช้ semantic dotted keys; string-seed NaN ถูกแก้ใน template ระหว่าง production |
| map module + animated real-geometry routes อย่างน้อย 2 ฉาก | ✅ | Dartmouth act, AlphaGo/Transformer act | world map จริง + route animation + city labels; ไม่ใช่แผนที่ static |

## สูตรที่คิดขึ้นเอง / production recipes

- **Documentary readability hold:** อย่าเร่งเสียงให้ผิดธรรมชาติเพื่อผ่านตารางเวลา ให้เพิ่ม post-segment hold แล้วปล่อย subtitle ค้าง — การอ่านจริงคือ exposure ถึงบรรทัดถัดไป ไม่ใช่ความยาวเสียงพูดอย่างเดียว
- **Landscape evidence triangle:** title/evidence ด้านบน, hero visual กลางซ้ายหรือกลางขวา, ตัวละคร anchor ฝั่งตรงข้าม, subtitle rail เจ้าของพื้นที่ล่าง — ห้ามวาง annotation ต่ำกว่า ~0.70H
- **Mockumentary timing:** deadpan fact → 0.8–2.0s hold → visual correction/callback; ช่องเงียบคือส่วนหนึ่งของมุกและเวลาอ่าน ไม่ใช่ waste
- **Procedural bed calibration:** loudness target ต้องวัดหลัง mux เสมอ อย่า assume bed generatorมีระดับเดียวกัน; ใช้ pause-vs-speech gate เป็นตัวตัดสิน ไม่ใช่ความรู้สึกจาก meter เดี่ยว

## v2 corporate-training rewrite techniques (15:58)
- **Corporate artifact framing:** ใช้ wall panels, fluorescent bars, tape labels, acetate slides, overhead-projector beam, CRT housing และ training-table geometry แทน dark documentary stage/paper evidence ของ v1
- **Geometric cast grammar:** TRAINER-07 สูงแคบและนิ่ง, CONSULTANT-10 เตี้ยกว้างและ gestures กว้าง, TOKEN-1 เป็น tile/cursor ไม่มีใบหน้ามนุษย์ — mouth sync ถูกแปลงเป็น mouth slit/caret/scan blocks ตาม speaker
- **Slide-first composition:** hero information อยู่ใน projected acetate/business slide กลางจอ; ตัวละครอยู่ foreground edges และ subtitle rail ยังครอบพื้นที่ล่าง
- **Corporate palette discipline:** warm wall beige/concrete/olive/orange/teal/red; ไม่มี purple/violet หรือ synthwave neon; analog damage จำกัดที่ scanlines/grain/vignette เพื่อไม่ทำลาย readability
- **Music replacement:** procedural bed ใหม่เป็น warm corporate library loop 92 BPM ด้วย soft electric-piano chords, polite bass, brushed percussion, sparse flute/bell melody และ tape hiss ต่ำ — ไม่ใช่ broken march เดิม

## v2 final technique coverage (16:45)
| เทคนิค | ใช้แล้ว | ฉากที่ใช้ | หมายเหตุ |
|---|---:|---|---|
| custom characters/people อย่างน้อย 3 ตัว + mouth sync | ✅ | ทั้งเรื่อง | TRAINER-07, CONSULTANT-10, TOKEN-1, geometric employees; M/E ใช้ mouth slit, TOKEN-1 ใช้ caret/scan/typing behavior |
| subtitle rail + karaoke + scarce keyword typography | ✅ | ทั้งเรื่อง | rail karaoke เดิมจาก talk.js; kwEmbed เฉพาะ turning-point terms |
| layout algebra | ✅ | cold/expert/revival/alphago/modern | arrangeRow/arrangeGrid สำหรับ metric acetates, rules, cats, transformer tokens, chat bubbles |
| keyframe tracks ด้วย `atLine()/atWord()` | ✅ | cold/expert/revival | COLD_ZOOM, MARKET_P, CONFIDENCE_P, REVIVAL_CAM_KEYS |
| arc-length paths | ✅ | Dartmouth/AlphaGo/expert/modern | map routes, confidence graph slice, token conveyor |
| camera grammar | ✅ | ทุกฉาก | slow cam drift, focusCam map, planeKeys in revival; ไม่ใช้ motion แรงเกินใน landscape |
| corporate cards/indication primitives | ✅ | ทุก act | acetate slides, tape labels, source chips, selHL, circumscribe move 37 |
| transitions | ✅ | boundaries 5/11/16/20/25/30 | warm flash/ink business-tape transitions ไม่ใช่ dark-stage wipe เดิม |
| atmosphere/texture/light | ✅ | ทั้งเรื่อง | warm wall panels, fluorescent bars, floor perspective, scanlines, grain, vignette, CRT phosphor |
| depth/props/editorial/sketch annotations | ✅ | revival/alphago/winter/modern | AV cart/table, filing cabinets, pull charts, chessboard, Go board, terminal, projector beam, route/attention annotations |
| motion blur | ✅ | final render | `--motion-blur=low` ทั้งเรื่อง |
| source chips + footnote | ✅ | ทั้งเรื่อง | factual chips เดิมคงไว้; corporate artifact ไม่แทนที่ provenance |
| procedural corporate bed + SFX cues | ✅ | ทั้งเรื่อง | 92 BPM library-style loop + flick/shh/tapestop/click/whoosh/pop/bell; bed gain calibrated at -13 dB |
| deterministic semantic `srnd` seeds | ✅ | props/cats/connectors/texture | semantic keys สำหรับ cats, attention connectors, cabinet lights, token scan states |
| map module + animated real-geometry routes อย่างน้อย 2 ฉาก | ✅ | Dartmouth/AlphaGo | real world map + Hanover/New York/Seoul route logic retained from factual v1 |

## v3 revision techniques (17:35)
- **Neck/head registration:** geometric characters need head, neck, and torso to overlap by a few pixels in draw order; a visible gap or long isolated neck reads as a detached block at YouTube scale. TRAINER-07/CONSULTANT-10 now use short necks partly hidden by collar volume.
- **Header collision rule:** tape labels and revision tags must not share the top-center source-chip lane. Place them at the lateral edges or omit them when the scene already has a title.
- **Keyword scarcity over duplication:** if the scene title already says `Deep Blue`/`AlphaGo`, `kwEmbed` is duplication rather than emphasis and can collide with the header; retain embed typography only where it adds a conceptual beat such as `อีกสิบปี` or `token`.
- **Playback-speed delivery:** use timestamp remapping (`setpts=PTS/speed,fps=30`) plus `atempo=speed` so visuals, baked subtitles, mouths, music and SFX remain synchronized; do not speed only audio or only video.

## v3 typography correction (16:20)
- **Dark text on light acetate must not use cinematic shadow:** `TXTW`'s black shadow is useful over noisy dark scenes, but on cream acetate it makes Thai strokes merge and reads as overlapping text. Acetate/slide text now uses crisp `TXT`; reserve shadows for light text over dark backgrounds.
- **Subtitle lane is a horizontal exclusion zone:** in landscape lower-third captions can span most of the width. Primary speaking characters must be at the extreme edges or scaled down; otherwise the black rail crosses faces and hands even when the anchor x looks outside the text width.
- **Transition objects need collision-aware crossfades:** a fading information card may overlap the incoming slide only if their text regions do not intersect. Better: move the outgoing card into a visually empty zone or shorten its fade before the incoming slide becomes opaque.

## v3 final speed verification (16:52)
- **AAC duration difference after tempo remap:** container/video duration quantize to the final video frame grid while AAC remains stream-based; a small tens-of-ms difference is expected. In `final-v3.mp4` video is 176.400000s and audio 176.360812s, within normal container framing tolerance, and full decode passes.
- **Verify scaled measurement regions:** when checking the bed ducking gap after a speed pass, scale pause/speech measurement windows by the same factor (`t / 1.15`) instead of reusing base-time ranges. The final scaled bed gap is 20.05 dB.
- **Faststart verification:** parse top-level MP4 atoms rather than searching byte strings; metadata inside `moov` can contain the bytes `mdat` and produce false negatives/positives. Final order is `ftyp → moov → free → mdat`.

## v4 header-zone correction (17:20)
- **Source-chip lane is a permanent exclusion zone:** decorative wall elements (light fixtures, tape labels, revision tags) must never be drawn in the compact top metadata band of landscape productions, even when they are part of the room background rather than scene content. Background furniture reads as "part of the wall" only when it does not share rows with typography.
- **Removal beats repositioning for non-essential decoration:** when a decorative element exists in every scene and collides with a metadata lane, deleting it is safer than moving it — a moved fixture creates a new collision surface in scenes with tall slides or titles.

## v4 source-chip clearance verification
- Header audit sampled 10 story timestamps after removing `corpBG` fixture bars; final encoded crop at 19.5s confirms source-chip text is no longer crossed by decorative wall fixtures or tape labels. Keep factual source chips and footnote; remove only non-essential decor in their lane.
- Final v4 speed metrics match v3 playback profile: 176.400s, 5292 frames @30fps, -15.68 LUFS, -2.26 dBTP, scaled bed gap 20.05dB, full decode PASS and faststart PASS.
