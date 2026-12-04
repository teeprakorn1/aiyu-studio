# Production Timeline — ai-mock-doc

## 2026-12-04 12:42 — Scaffold production project
- ทำอะไร: scaffold โปรเจกต์จาก `aiyu-studio` ไปที่ `video-work/ai-mock-doc` ด้วย `py new-project.py ../ai-mock-doc` (ใช้ path จริงของ repo; คำสั่งในบรีฟที่ว่า `python engine/new-project.py` ไม่มีไฟล์นั้น)
- ผลลัพธ์: สำเร็จ
- ไฟล์ที่แตะ: ทั้งโปรเจกต์ scaffold ใหม่

## 2026-12-04 12:43 — Flip canvas เป็น landscape 16:9
- ทำอะไร: แก้ render canvas ใน `index.html` และ `preview.html` จาก `1080x1920` เป็น `1920x1080` ทั้งคู่
- ผลลัพธ์: สำเร็จ — canvas element เป็น dimension truth ตามระบบ landscape ใหม่
- ไฟล์ที่แตะ: `index.html`, `preview.html`

## 2026-12-04 12:43 — สร้าง production logs
- ทำอะไร: สร้าง `logs/` พร้อม `timeline.md`, `techniques.md`, `bugs.md`, `research.md` ก่อนเขียนโค้ดฉากแรก
- ผลลัพธ์: สำเร็จ
- ไฟล์ที่แตะ: `logs/timeline.md`, `logs/techniques.md`, `logs/bugs.md`, `logs/research.md`

## 2026-12-04 12:46 — Research lock พร้อม sources
- ทำอะไร: วิจัย fact ประวัติ AI ผ่าน web search จริง เลือก fact หลัก 12 ข้อ + บันทึก fact ที่ตัดทิ้ง/ข้อควรระวังเชิงประวัติศาสตร์
- ผลลัพธ์: สำเร็จ — มี source chip candidates ครบสำหรับบท
- ไฟล์ที่แตะ: `logs/research.md`

## 2026-12-04 12:47 — ติดตั้ง dependencies ของโปรเจกต์
- ทำอะไร: รัน `npm ci` ใน `video-work/ai-mock-doc`
- ผลลัพธ์: สำเร็จ — playwright-core ติดตั้งผ่าน lockfile, npm audit พบ 0 vulnerabilities
- ไฟล์ที่แตะ: `node_modules/` (generated, gitignored), lockfile unchanged

## 2026-12-04 12:49 — Validate scaffold + landscape plumbing ด้วย demo template
- ทำอะไร: รัน `npm run stub` และ `npm run stills -- 1,3,5` ก่อนแตะบทจริง แล้วตรวจ `stills/sheet.jpg` ด้วยสายตา
- ผลลัพธ์: สำเร็จ — pipeline สร้าง talk.js/stills ได้บน canvas 1920x1080; demo composition ยังเป็น vertical-centric แต่ plumbing ไม่พัง
- ไฟล์ที่แตะ: `talk.js`, `stills/sheet.jpg`, `stills/*.jpg` (generated)
- เฟรมตัวอย่าง: `stills/sheet.jpg`

## 16:18 — เขียนบทเต็มและ casting TTS
- ทำอะไร: เขียนบทภาษาไทย mockumentary 40 บรรทัด โครง cold open → Dartmouth → winters → revival → AlphaGo/Transformer → ChatGPT → punchline พร้อม source chips ร่าง 11 ช่วง และกำหนดเสียง M=Niwat, E=Premwadee, A=AndrewMultilingual
- ผลลัพธ์: สำเร็จในระดับไฟล์ต้นฉบับ ยังไม่ได้สังเคราะห์เสียง
- ไฟล์ที่แตะ: story/dialogue.txt, story/tts.json, story/srchips.js, logs/timeline.md

## 16:24 — บีบอัดบทให้เข้าใกล้ 3 นาที
- ทำอะไร: ลดบทจาก 3,464 ตัวอักษรเหลือราว 2,500 ตัวอักษร โดยตัดประโยคยาวของบรรทัด fact-heavy แต่คง milestone และ running gag ครบ
- ผลลัพธ์: สำเร็จ ยังไม่วัดความยาวเสียงจริง
- ไฟล์ที่แตะ: story/dialogue.txt, logs/timeline.md

## 16:29 — ตัดบทเป็น 37 บรรทัดเพื่อคุมความยาว
- ทำอะไร: ตัดบรรทัดเปลี่ยนผ่านที่ซ้ำซ้อน 3 บรรทัด และบีบ fact-heavy lines โดยไม่ตัด milestone หลัก ยังเหลือ running gag “อีกสิบปี” และ “คำถัดไป/token”
- ผลลัพธ์: สำเร็จ บทลดเหลือ 37 บรรทัด ราว 2.5k ตัวอักษร ยังต้องวัดเสียงจริงหลัง mix
- ไฟล์ที่แตะ: story/dialogue.txt, story/srchips.js, logs/timeline.md

## 16:33 — สร้าง world map dataset
- ทำอะไร: ดาวน์โหลด Natural Earth 110m land GeoJSON และแปลงเป็น story/mapdata-world.js สำหรับ map.js โดยตัด Antarctica เพื่อรักษา composition ของ world view
- ผลลัพธ์: สำเร็จ ได้ 128 land/coast rings ขนาดไฟล์ราว 140KB
- ไฟล์ที่แตะ: story/mapdata-world.js, logs/timeline.md

## 16:35 — แก้ world map dataset ให้ตัด Antarctica จริง
- ทำอะไร: พบว่า GeoJSON 110m ไม่มีชื่อประเทศใน properties จึงเปลี่ยนเป็นกรองตาม latitude (ละทิ้ง ring ที่ max latitude < -55) แทนการอ่าน name
- ผลลัพธ์: แก้แล้วผ่าน เหลือ 119 rings จากเดิม 127; dataset พร้อมใช้กับ world composition
- ไฟล์ที่แตะ: story/mapdata-world.js, logs/timeline.md

## 16:43 — สังเคราะห์เสียง edge-tts ครบและสร้าง segments จริง
- ทำอะไร: เจนเสียง 37 บรรทัดด้วย edge-tts; line 8 ล้มครั้งแรกด้วย “No audio was received” แต่ retry ผ่าน; สร้าง story/segments.json เองเพราะการ retry แบบ --only เขียนทับ segments.auto.json ให้เหลือเฉพาะ line เดียว; copy wordtimes.auto.json เป็น wordtimes.json
- ผลลัพธ์: สำเร็จ พร้อม mix; word timing มี 32/37 lines (PremwadeeNeural ไม่คืน word timing และบางบรรทัดสั้นของ Andrew ว่าง)
- ไฟล์ที่แตะ: vo/*.wav, story/segments.json, story/wordtimes.json, logs/timeline.md

## 16:47 — mix จริงและปรับ pacing เป็นราว 3 นาที
- ทำอะไร: mix ครั้งแรก tempo 1.18 ได้ 166.0s สั้นกว่าเป้า จึงลด tempo เป็น 1.10 เพื่อให้ documentary pacing ใกล้ 180s
- ผลลัพธ์: คาดว่าสำเร็จ — timeline จริงออกมาราว 178–179s (ดูผล npm run mix ในเทอร์มินัล) และ karaoke merge 32/37 lines
- ไฟล์ที่แตะ: story/segments.json, talk.js, narration.wav, logs/timeline.md

## 16:50 — ยืนยัน timeline จริง
- ทำอะไร: mix ด้วย tempo 1.10 สำเร็จ; talk.js 37 lines ระยะเวลารวม 177.3s และ narration.wav 176.5s — ตรงเป้า “ประมาณ 3 นาที” พอดี
- ผลลัพธ์: สำเร็จ; คำสั่ง node เสริมสำหรับอ่าน talk.js พลาดเพราะ eval JSON ผิดวิธี แต่ไม่กระทบ production artifact
- ไฟล์ที่แตะ: talk.js, narration.wav, logs/timeline.md

## 16:55 — พบและแก้ BUG-001 check-subs landscape
- ทำอะไร: ไล่ความแตกต่างระหว่าง runtime `SUB_FRAME_MAX` กับ checker พบ checker hardcode 840px ของ vertical จึงแก้ template และ copy script กลับเข้าโปรเจกต์ตามกฎ
- ผลลัพธ์: แก้แล้วในไฟล์ ยังไม่ได้รัน check-subs ซ้ำ/ยังไม่ได้อัปเดต CHANGELOG
- ไฟล์ที่แตะ: ../aiyu-studio/template/engine/measure-subs.mjs, engine/measure-subs.mjs, logs/bugs.md, logs/timeline.md

## 17:03 — แก้ landscape assumptions เพิ่มใน atmosphere/runtime
- ทำอะไร: แก้ source-of-truth ที่ repo ไม่ใช่ path template/engine ตามที่บันทึกผิดไปก่อนหน้า; แก้ BUG-001 จริงแล้วและ check-subs PASS พร้อมแก้ BUG-002/003 ที่พบระหว่างเตรียม scene landscape
- ผลลัพธ์: check-subs ผ่าน failures=0; atmosphere/source chips scale ตาม canvas แล้ว
- ไฟล์ที่แตะ: ../aiyu-studio/engine/measure-subs.mjs, ../aiyu-studio/template/features/atmosphere.js, ../aiyu-studio/template/core/runtime.js, engine/measure-subs.mjs, features/atmosphere.js, core/runtime.js, logs/bugs.md, logs/timeline.md

## 13:30 — ตรวจยืนยัน TTS/talk.js หลังสร้างเสียงจริง
- ทำอะไร: ตรวจไฟล์ vo/*.wav, story/segments.json, story/wordtimes.json, narration.wav และ talk.js ที่ mix สร้างจากเสียงจริง
- ผลลัพธ์: สำเร็จ — talk.js duration 177.3 วินาที, 37 บรรทัด, มี envelope + word timings
- ไฟล์ที่แตะ: ไม่มี (verification เท่านั้น)

## 13:31 — เขียน visual-system.js และ style.js ครบทุก scene ในรอบแรก
- ทำอะไร: สร้างระบบ visual เฉพาะเรื่อง (AI unit, evidence cards, terminal, snow, token chips, map labels, chess/go/cat/network props) และเขียน 7 scene functions ครอบคลุมบรรทัด 0–36 พร้อม transitions/SFX cues
- ผลลัพธ์: syntax ผ่าน node --check ทั้งสองไฟล์; runtime render t=0 สำเร็จ ยังไม่ผ่านการตรวจ composition ครบทุกฉาก
- ไฟล์ที่แตะ: story/visual-system.js, story/style.js
- เฟรมตัวอย่าง: stills/t0.000.jpg

## 13:34 — แก้ runtime bug: semantic string seed ของ ink/circumscribe
- ทำอะไร: reproduce ด้วย stills, trace ไปที่ ink noise seed, patch template core/ink.js, re-copy เข้า production project, เพิ่ม unit test และอัปเดต CHANGELOG ฝั่ง repo
- ผลลัพธ์: แก้แล้วผ่าน — ink unit tests 15/15; numeric seeds ไม่เปลี่ยนพฤติกรรม
- ไฟล์ที่แตะ: ../aiyu-studio/template/core/ink.js, ../aiyu-studio/tests/unit/ink.test.mjs, ../aiyu-studio/CHANGELOG.md, core/ink.js, logs/bugs.md

## 13:38 — แก้ landscape assumption ของ stills contact sheet
- ทำอะไร: ตรวจ sheet.jpg พบ row spacing vertical fossil, patch template engine/lib/frame-renderer.mjs, re-copy, เพิ่ม unit test และบันทึก CHANGELOG
- ผลลัพธ์: แก้แล้วผ่าน — frame-renderer tests 6/6; contact sheet รอบถัดไปควรเป็น 320×180 ต่อ tile
- ไฟล์ที่แตะ: ../aiyu-studio/engine/lib/frame-renderer.mjs, ../aiyu-studio/tests/unit/frame-renderer.test.mjs, ../aiyu-studio/CHANGELOG.md, engine/lib/frame-renderer.mjs, logs/bugs.md

## 13:42 — ตรวจ stills ชุดแรกและแก้ metadata overlay สำหรับ landscape
- ทำอะไร: ตรวจ t16/t30/t52 ด้วยสายตา พบ composition หลักใช้ได้ แต่ source chip/footnote ทับฉาก; patch template registry/runtime และ re-copy
- ผลลัพธ์: แก้แล้วผ่าน unit test; เหลือปรับตำแหน่ง AI/ตัวละครและ composition เฉพาะฉากในรอบถัดไป
- ไฟล์ที่แตะ: ../aiyu-studio/template/core/registry.js, ../aiyu-studio/template/core/runtime.js, ../aiyu-studio/tests/unit/runtime-registry.test.mjs, ../aiyu-studio/CHANGELOG.md, core/registry.js, core/runtime.js, logs/bugs.md
- เฟรมตัวอย่าง: stills/t16.000.jpg, stills/t30.000.jpg, stills/t52.000.jpg

## 13:47 — แก้ semantic seed ของ map flowPath/organic blob
- ทำอะไร: reproduce runtime crash ที่ AlphaGo map route, trace ไปที่ particle phase, patch template map.js, re-copy, เพิ่ม unit test และบันทึก CHANGELOG
- ผลลัพธ์: แก้แล้วผ่าน — map tests 20/20
- ไฟล์ที่แตะ: ../aiyu-studio/template/features/map.js, ../aiyu-studio/tests/unit/map.test.mjs, ../aiyu-studio/CHANGELOG.md, features/map.js, logs/bugs.md

## 13:52 — QC stills ครบทุก scene และ refine composition รอบ 1
- ทำอะไร: render stills 10 จุดครบ expert/revival/alphago/modern/final; ตรวจ contact sheet และเฟรมเต็ม; ปรับ metadata safe zone, annotation plates ให้อยู่เหนือ subtitle rail, ลดตัวละครบัง AlexNet panel, dynamic title Deep Blue→AlexNet, เพิ่มความชัด final callback panel, ขยาย chat bubbles
- ผลลัพธ์: render ผ่านทุกจุดหลังแก้; composition อ่านได้แล้วในระดับ production rough-cut แต่ยังต้องตรวจ motion/craft/audio
- ไฟล์ที่แตะ: story/style.js
- เฟรมตัวอย่าง: stills/sheet.jpg, stills/t102.000.jpg, stills/t125.000.jpg, stills/t152.000.jpg, stills/t174.000.jpg

## 13:55 — สร้าง music bed และ procedural SFX
- ทำอะไร: คัดลอก/ adapt deterministic broken-march generator จาก flagship reference เป็น tools/make_bed.py; สร้าง bed.wav 34.286 วินาทีที่ loop เป็นจังหวะ 4 บาร์ครบถ้วน; รัน npm run sfx
- ผลลัพธ์: สำเร็จ — sfx-cues.json 11 cues และ sfx.wav ถูกสร้าง; cue ทั้งหมด resolve ได้ไม่มี missing word
- ไฟล์ที่แตะ: tools/make_bed.py, bed.wav, sfx-cues.json, sfx.wav

## 14:02 — แก้ readability ด้วย exposure holds และผ่าน correctness gates
- ทำอะไร: วิเคราะห์ line_unread 30 findings พบว่า speech เร็วแต่ subtitle สามารถค้างผ่านช่วงเงียบได้; เพิ่ม optional holdSeconds ใน template engine, ใส่ hold เฉพาะบรรทัดหนาแน่น, re-mix real audio, rebuild sfx
- ผลลัพธ์: สำเร็จ — talk.js duration 202.8s; check-craft PASS ไม่มี findings; check-subs PASS; sfx 11/11
- ไฟล์ที่แตะ: ../aiyu-studio/engine/lib/mix_audio.py, ../aiyu-studio/engine/lib/timeline.py, ../aiyu-studio/engine/mix-studio.py, ../aiyu-studio/engine/lib/craft-checks.mjs, tests/docs/skills/CHANGELOG ฝั่ง repo, engine copies, story/segments.json, talk.js, narration.wav, sfx.wav

## 14:07 — เขียน YouTube posting package ระหว่าง publish
- ทำอะไร: สร้าง distribution/posting-package.md พร้อม title options, description, chapters จาก talk.js จริง, tags และ pinned comment
- ผลลัพธ์: สำเร็จ — thumbnail guide ยังรอสร้างไฟล์จริงหลัง mux
- ไฟล์ที่แตะ: distribution/posting-package.md

## 14:20 — mux รอบแรกไม่ผ่าน bed-gap verification
- ทำอะไร: publish 6 chunks สำเร็จและ mux ด้วย bed ducking; ตรวจ loudness/true peak/stream/color ผ่าน แต่ pause-vs-speech bed gap = -2.96 dB ไม่อยู่ในช่วง 20–24 dB
- ผลลัพธ์: ล้มเหลวตาม gate อย่างถูกต้อง — ไม่มี final file; สาเหตุคือ procedural bed ดังกว่าค่า default gain มาก ต้องลด bed gain ตามการวัดจริง
- ไฟล์ที่แตะ: final-v1.mp4.partial.mp4 (จะถูก mux รอบถัดไปแทนที่)

## 14:24 — mux ผ่านและตรวจเฟรมจริงจาก final-v1.mp4
- ทำอะไร: calibrate bed gain จาก measured response สามรอบ ได้ `--bed-gain-db=-25.5`; mux verification PASS; extract เฟรมจริง 10 จุด (8,25,55,82,105,132,150,165,188,199s)
- ผลลัพธ์: สำเร็จ — final-v1.mp4 202.8667s, 6086 frames, 1920x1080, BT.709, faststart, integrated -15.55 LUFS, true peak -1.58 dBTP, bed pause-vs-speech gap 22.0 dB; composition อ่านได้ทั้ง opening/map/evidence/chat/summary/callback
- ไฟล์ที่แตะ: final-v1.mp4, verify-frames/*.png, distribution/youtube-thumbnail.jpg
- เฟรมตัวอย่าง: verify-frames/contact.png, verify-frames/endcontact.png

## 14:32 — verification gate ของ repo ผ่านครบและปิด production
- ทำอะไร: รัน `npm test` และ `npm run test:e2e` ใน aiyu-studio หลังแก้ engine/template; ตรวจ syntax ไฟล์ที่แตะ; ทำความสะอาด example overlay ให้เหลือเฉพาะ source/docs/logs
- ผลลัพธ์: สำเร็จ — unit 454 Node tests + 129 Python tests pass; e2e 36/36 pass รวม determinism, parallel seams, motion blur, mux verification, preview, rat overlay regression
- ไฟล์ที่แตะ: logs/timeline.md, examples/active/ai-what-is-ai/* source overlay indexes/docs

## 15:05 — เริ่ม v2 full visual rewrite ตาม approved plan
- ทำอะไร: ผู้ใช้อนุมัติแผนเปลี่ยน identity ทั้งหมดเป็น full-frame 1987 corporate training film; backup v1 `style.js` และ `visual-system.js` ไว้ใน logs ก่อนเขียนใหม่
- ผลลัพธ์: พร้อมเริ่ม implementation — script/voices/talk.js/timing/facts จะคงเดิมตามแผน
- ไฟล์ที่แตะ: logs/v1-style.backup.js, logs/v1-visual-system.backup.js, logs/timeline.md

## 15:45 — v2 visual system/style rewrite รอบแรก + still QC
- ทำอะไร: เขียน `story/visual-system.js` ใหม่เป็น corporate training film system พร้อม TRAINER-07 / CONSULTANT-10 / TOKEN-1 และเขียน `story/style.js` ใหม่ทั้ง 7 scenes; พบและแก้ bug transform ของ `trainingSlide` ใน story layer ทำให้ panel ขยับผิดตำแหน่ง
- ผลลัพธ์: stills ตัวแทนครบทุก act ผ่าน runtime และ identity เปลี่ยนชัดจาก v1; เหลือ polish/QC และ audio bed ใหม่
- ไฟล์ที่แตะ: story/visual-system.js, story/style.js, stills/*.jpg, logs/timeline.md

## 15:58 — v2 corporate bed + SFX + correctness gates
- ทำอะไร: แทนที่เพลง broken-march เดิมด้วย deterministic corporate training-library loop ใหม่ใน `tools/make_bed.py` (92 BPM, 4-bar cycle-safe, warm electric piano/brushed percussion/flute-like melody); remap SFX cues ให้เข้ากับ tape/projector/corporate grammar แล้ว rebuild `sfx.wav`
- ผลลัพธ์: สำเร็จ — bed.wav 41.739s; sfx 11/11 cues; `check-subs` PASS; `check-craft` PASS ไม่มี findings
- ไฟล์ที่แตะ: tools/make_bed.py, bed.wav, sfx-cues.json, sfx.wav

## 16:04 — สร้าง thumbnail v2 corporate identity
- ทำอะไร: สร้าง `distribution/youtube-thumbnail.jpg` ใหม่ด้วย PIL ในภาษา corporate training film: warm wall/floor, projected slide, TOKEN-1 และ badge นิยามใหม่ในอีก 10 ปี แทน thumbnail ที่อิง v1 map
- ผลลัพธ์: thumbnail v2 draft พร้อมใช้สำหรับ social package; รอ final mux เพื่อยืนยัน package ทั้งหมด
- ไฟล์ที่แตะ: distribution/youtube-thumbnail.jpg, logs/timeline.md, logs/bugs.md

## 16:12 — sync example overlay/docs ระหว่าง v2 render
- ทำอะไร: copy v2 source overlay (`story/*`, `tools/make_bed.py`, posting package, logs) เข้า `examples/active/ai-what-is-ai/`; rewrite example README เป็นภาษา corporate training film; update examples active index, repo README row, docs examples row และ repo CHANGELOG
- ผลลัพธ์: overlay source-only ผ่านการตรวจเบื้องต้น — ไม่มี wav/mp4/mp3/jpg/png/webm; syntax ของ copied story files ผ่าน
- ไฟล์ที่แตะ: ../aiyu-studio/examples/active/ai-what-is-ai/*, ../aiyu-studio/examples/active/README.md, ../aiyu-studio/README.md, ../aiyu-studio/docs/examples/README.md, ../aiyu-studio/CHANGELOG.md

## 16:25 — publish v2 สำเร็จครบ 6 chunks
- ทำอะไร: render parallel ด้วย `--motion-blur=low` เป็น `out/v2_*.mp4` ครบ 6086 frames / 202.8667s
- ผลลัพธ์: สำเร็จ — parallel wall time 521.13s; concat list `out/v2concat.txt` พร้อม mux
- ไฟล์ที่แตะ: out/v2_0-34.mp4, out/v2_34-68.mp4, out/v2_68-101.mp4, out/v2_101-135.mp4, out/v2_135-169.mp4, out/v2_169-202.867.mp4, out/v2concat.txt

## 16:34 — mux v2 รอบแรกผ่าน bed-gap แต่ไม่ผ่าน true peak
- ทำอะไร: mux ด้วย corporate bed gain `-13 dB`; verification วัด bed pause-vs-speech gap ได้ 20.63 dB (ผ่านช่วง 20–24) แต่ post-encode true peak เป็น -0.68 dBTP เกิน ceiling -1.5 dBTP
- ผลลัพธ์: ล้มเหลวตาม hard gate อย่างถูกต้อง — ไม่มี final-v2.mp4; จะเพิ่ม `--tp-headroom` เพื่อรองรับ AAC overshoot แล้ว mux ใหม่ โดยไม่เปลี่ยน bed gain ที่วัดผ่านแล้ว
- ไฟล์ที่แตะ: logs/mux-v2-attempt1.log, final-v2.mp4.partial.mp4

## 16:45 — mux v2 ผ่าน verification และตรวจเฟรมจริง
- ทำอะไร: mux รอบสองด้วย `--bed-gain-db=-13 --tp-headroom=1.2`; extract เฟรมจริงจาก `final-v2.mp4` ที่ 8/25/55/82/105/132/150/165/188/199s และสร้าง contact sheet
- ผลลัพธ์: สำเร็จ — mux verification PASS; duration 202.866667s; 6086 frames; 1920x1080; BT.709; faststart; integrated -15.63 LUFS; true peak -1.94 dBTP; bed pause-vs-speech gap 20.35 dB; composition ทั้ง 10 จุดอ่านได้และ identity เป็น corporate training film สม่ำเสมอ
- ไฟล์ที่แตะ: final-v2.mp4, logs/mux-v2-attempt2.log, verify-frames-v2/*.png

## 16:55 — ปิดงาน v2 และ verification ฝั่ง repo
- ทำอะไร: sync final logs/README exact mux settings เข้า example overlay; ตรวจ source-only overlay, checksum story sources, final ffprobe, legacy visual vocabulary scan และรัน repo unit verification
- ผลลัพธ์: สำเร็จ — overlay ไม่มี generated media; production/overlay story sources checksum ตรงกัน; ไม่พบ symbols ของ v1 identity (`drawAIUnit`, `personTH`, `paperEvidence`, `paperCard`, `circuitField`, host/archivist, purple/violet) ใน v2 story sources; repo `npm test` ผ่าน Node 454/454 และ Python 129/129
- ไฟล์ที่แตะ: logs/timeline.md, ../aiyu-studio/examples/active/ai-what-is-ai/logs/*, C:/Users/15000/.devin/plans/plan-eeb49884a6488e8a.md

## 17:05 — เริ่ม revision ตาม feedback ผู้ใช้: anatomy/overlap/1.15x
- ทำอะไร: ผู้ใช้แจ้งว่าคอ/ปากตัวละครดูแปลก บางจุดทับกัน และต้องการความเร็ว 1.15x; backup v2 `style.js` และ `visual-system.js` ก่อนแก้
- ผลลัพธ์: เตรียมแก้ source และ render เป็น v3 แยกจาก final-v2 เพื่อไม่ทับ deliverable เดิม
- ไฟล์ที่แตะ: logs/v2-style.backup.js, logs/v2-visual-system.backup.js, logs/timeline.md

## 17:22 — แก้ anatomy และ overlap ตาม feedback รอบ still QC
- ทำอะไร: ปรับ TRAINER-07 ให้คอสั้นลง/หัวเชื่อมกับลำตัวถูกต้องและปากอยู่ในใบหน้า ไม่ใช่บล็อกลอยแถวคอ; ปรับ CONSULTANT-10 ในลักษณะเดียวกัน; ย้าย acetate ที่ชน subtitle ใน Dartmouth/Winter/Expert; จัด rule cards ใหม่เป็น row ไม่ทับ flip chart; ลบ keyword embeds ที่ซ้ำกับ scene titles ใน Deep Blue/AlphaGo; ย้าย tape labels ออกจาก source-chip zone; ย้าย TOKEN-1 และ selection highlight ออกจาก subtitle rail
- ผลลัพธ์: still QC รอบใหม่ผ่าน visual inspection — anatomy อ่านเป็นคนมากขึ้นและจุดทับกันหลักหายไป
- ไฟล์ที่แตะ: story/visual-system.js, story/style.js, stills/v3-fix-contact*.jpg

## 17:32 — เตรียม playback-speed pipeline 1.15x ระหว่าง render v3
- ทำอะไร: ตรวจ prototype ffmpeg speed remap บนตัวอย่างสั้นจาก final-v2 — `setpts=PTS/1.15,fps=30` + `atempo=1.15` ให้ duration/frame count ถูกต้องและคง BT.709; เพิ่ม `tools/speed_video.py` สำหรับ final speed pass และปรับ chapters ใน posting package ตามเวลาใหม่
- ผลลัพธ์: พร้อมสร้าง final-v3 ความเร็ว 1.15x หลัง mux base — chapters ใหม่ runtime ประมาณ 2:56; overlay README เตรียมคำสั่ง speed pass แล้ว
- ไฟล์ที่แตะ: tools/speed_video.py, distribution/posting-package.md, ../aiyu-studio/examples/active/ai-what-is-ai/README.md, ../aiyu-studio/examples/active/ai-what-is-ai/tools/speed_video.py

## 16:20 — v3 visual corrections validated and publish restarted
- ทำอะไร: หยุด publish รอบแรกหลัง still audit พบปัญหาจริงที่ยังหลุดจาก feedback — acetate ใช้ shadowed text จนตัวไทยดูทับ/เละ, Dartmouth card สองใบชนกัน, keyword/rule cards ชนกันในฉาก expert systems, และ trainer/consultant บางฉากอยู่ใน subtitle lane
- ผลลัพธ์: แก้ neck/head registration ให้สั้นและซ่อนใต้ collar, เปลี่ยน acetate/slide typography เป็น crisp text, เพิ่ม Thai-aware line spacing ของ acetate, กระจาย cards ใน Dartmouth/winter/expert systems, ย้าย trainer/consultant ออกจากแนว subtitle, เลื่อน token ขึ้นจาก subtitle bar และย้าย Deep Blue acetate ออกจาก AlexNet slide
- ไฟล์ที่แตะ: story/visual-system.js, story/style.js, stills/v3-final-contact.jpg

## 16:25 — regenerated v3 YouTube thumbnail
- ทำอะไร: ตรวจ `distribution/youtube-thumbnail.jpg` พบว่า social asset เองก็มี overlap/crop — TOKEN label ชนขอบ slide และ trainer ถูกตัดขอบ/ทับ badge — จึงสร้าง thumbnail ใหม่ด้วย composition ที่ทุก object อยู่ใน frame และ badge ไม่ทับตัวละคร
- ผลลัพธ์: thumbnail ใหม่สะอาดขึ้น, trainer เต็มตัว, TOKEN-1 ไม่ชนขอบ, scanlines ถูก soften เพื่อเลี่ยง moire ในขนาด YouTube
- ไฟล์ที่แตะ: distribution/youtube-thumbnail.jpg

## 16:30 — speed-adjusted readability gate
- ทำอะไร: รัน `npm run check-craft -- --cps=14.375` เพื่อจำลองงานอ่าน subtitle หลัง playback speed 1.15x (12.5 × 1.15)
- ผลลัพธ์: PASS ไม่มี findings — subtitle exposure เดิมมี headroom พอสำหรับความเร็วที่ผู้ใช้ต้องการ
- ไฟล์ที่แตะ: check-craft-v3-speed115.log

## 16:40 — v3 publish and base mux verification passed
- ทำอะไร: publish v3 ใหม่ 6 chunks หลัง correction round ที่สอง แล้ว mux ด้วย `--bed-gain-db=-13 --bed-duck --tp-headroom=1.2`
- ผลลัพธ์: `final-v3-base.mp4` — 202.866667s, 6086 frames, H.264 High/yuv420p/BT.709/faststart, integrated -15.63 LUFS, true peak -1.94 dBTP, bed pause-vs-speech gap 20.35 dB, mux verification PASS
- ไฟล์ที่แตะ: out/v3_*.mp4, out/v3concat.txt, final-v3-base.mp4, mux-v3-base.log, publish-v3.log

## 16:52 — final-v3 1.15x verification passed
- ทำอะไร: สร้าง `final-v3.mp4` จาก `final-v3-base.mp4` ด้วย `tools/speed_video.py --speed 1.15` (`setpts=PTS/1.15,fps=30` + `atempo=1.15`) แล้ว verify container, stream durations, decode, loudness, scaled bed gap และ faststart atom order
- ผลลัพธ์: PASS — duration 176.400000s (2:56.4; expected 176.405797s, frame quantization error -5.797ms), 5292 frames at 30fps, video duration 176.400000s, audio duration 176.360812s (AAC framing difference 39.188ms), H.264 High/yuv420p/BT.709, AAC-LC mono 48kHz, decode PASS, integrated -15.68 LUFS, true peak -2.26 dBTP, LRA 4.70 LU, scaled bed pause-vs-speech gap 20.05 dB, faststart atom order PASS (`ftyp,moov,free,mdat`)
- ไฟล์ที่แตะ: final-v3.mp4, verify-v3-speed-metrics.txt, verify-frames-v3/*

## 16:58 — final overlay sync and repo verification
- ทำอะไร: selective-sync `story/`, `logs/*.md`, `distribution/posting-package.md`, `tools/make_bed.py`, `tools/speed_video.py` เข้า `examples/active/ai-what-is-ai/`; ล้าง generated cache/artifacts ที่หลุดเข้า overlay ระหว่าง broad copy; ตรวจ source-only scan, checksums, story syntax และ repo unit tests
- ผลลัพธ์: PASS — overlay ไม่มี generated media (`wav/mp4/mp3/jpg/png/webm/pyc`), common source checksum ตรงกับ production 15/15 files, `node --check` story sources ผ่าน, repo `npm test` ผ่าน Node 454/454 และ Python 129/129
- ไฟล์ที่แตะ: ../aiyu-studio/examples/active/ai-what-is-ai/README.md, ../aiyu-studio/examples/active/ai-what-is-ai/story/*, ../aiyu-studio/examples/active/ai-what-is-ai/logs/*.md, ../aiyu-studio/examples/active/ai-what-is-ai/distribution/posting-package.md, ../aiyu-studio/examples/active/ai-what-is-ai/tools/*, ../aiyu-studio/docs/examples/README.md, ../aiyu-studio/CHANGELOG.md

## 17:20 — v4 correction: remove fluorescent fixtures and tape labels from header zone
- ทำอะไร: ผู้ใช้พบว่า source chip ยังทับกับ decorative elements ที่ขอบบนของจอ และอนุญาตให้เอาออกได้เลย; ตรวจพบว่า fluorescent light fixtures ใน `corpBG` วาดที่ `y = H*.07` ซึ่งเป็น source-chip lane พอดี จึงทับกับ chip ในทุกฉาก บวกกับ `tapeLabel` 2 จุด (Deep Blue insert, Modern REV. 2022) ที่ยังเสี่ยงชน
- ผลลัพธ์: เอา fluorescent fixture bars ออกจาก `corpBG` ทั้งหมด, ลบ `tapeLabel` calls ทั้ง 2 จุดและลบ function ที่เป็น dead code; still audit 10 จุดทุก act ยืนยัน header สะอาด — เหลือ footnote + centered source chip + corner slate ที่ไม่ชนกัน; sync overlay แล้ว render v4 ด้วย motion blur
- ไฟล์ที่แตะ: story/visual-system.js, story/style.js, stills/v4-header-audit.png, publish-v4.log

## v4 final render, speed pass, and verification
- ทำอะไร: หลังผู้ใช้พบ decorative bar ทับ source chip อีกครั้ง ตรวจ scene stills แล้วพบ fluorescent fixture bars ใน `corpBG` อยู่ตรง top-center chip lane; ลบ fixture bars ทั้งหมดพร้อม `tapeLabel` 2 จุดและ helper ที่ไม่ใช้; ตรวจ header crops จาก 10 scenes ก่อน publish; publish 6 chunks, mux base, แล้ว remap audio/video เป็น 1.15x
- ผลลัพธ์: `final-v4.mp4` PASS — 176.400s / 2:56.4, 5292 frames @30fps, 1920x1080 H.264 High yuv420p BT.709, AAC-LC mono 48kHz; full decode PASS; -15.68 LUFS, -2.26 dBTP, LRA 4.70 LU; scaled pause-vs-speech bed gap 20.05dB; A/V duration diff 39.188ms; faststart atom order `ftyp,moov,free,mdat`; final frame crop confirms source chip lane is clear of fixture bars/tape labels
- Base mux: `final-v4-base.mp4`, 202.866667s, 40,601,582 bytes, -15.63 LUFS, -1.94 dBTP, bed gap 20.348473dB, mux verification PASS
- ไฟล์ที่แตะ: story/style.js, story/visual-system.js, out/v4_*.mp4, final-v4-base.mp4, final-v4.mp4, mux-v4-base.log, publish-v4.log, verify-v4-speed-metrics.txt, stills/v4-header-audit.png, stills/final-v4-header-crop.png
