# Bugs & System Findings — ai-mock-doc

ยังไม่มีบั๊กที่ยืนยัน — ไฟล์นี้จะ append ทันทีเมื่อเจออาการของระบบ, landscape assumption ที่หลุด, หรือ docs/skills ที่ไม่ตรงความจริง

## BUG-001: measure-subs hardcode vertical subtitle limit ใน landscape
- อาการ: `npm run check-subs` ในโปรเจกต์ 1920×1080 ฟ้อง overflow 33/37 บรรทัด แม้ runtime `SUB_FRAME_MAX` scale ตามความกว้าง canvas แล้วและบรรทัดยาวสุด 1470.7px ยังต่ำกว่า limit landscape 1493.3px
- reproduce: flip canvas เป็น 1920×1080 แล้วรัน `npm run check-subs` กับบทภาษาไทยยาวปกติ
- สาเหตุที่พิสูจน์แล้ว: `template/engine/measure-subs.mjs` เปรียบเทียบ `lay.frameWidth > 840` ตรง ๆ แทนที่จะใช้ `W * 840 / 1080`
- แก้ที่ไหน: template `engine/measure-subs.mjs` แล้ว re-copy เข้า production project; เพิ่มบันทึกใน repo CHANGELOG.md
- สถานะ: fixed

## BUG-002: atmosphere helpers ใช้พิกัด vertical literals
- อาการ: `starField` กระจายดาวกว้างสุดราว 1200px, `hillsLayer` วาดถึง x≈1220 และ `captionScrim` ใช้ y=1180..1920 ของ vertical ทำให้ landscape มีพื้นที่ขวา/ล่างไม่ถูกคลุมตามเจตนา
- reproduce: ใช้ helpers เหล่านั้นใน canvas 1920×1080 แล้ว render still
- สาเหตุที่พิสูจน์แล้ว: constants ใน `template/features/atmosphere.js` hardcode จาก 1080×1920
- แก้ที่ไหน: template feature แล้ว re-copy; สูตรใหม่คูณตาม W/H และ bit-identical ที่ vertical default
- สถานะ: fixed

## BUG-003: source chip width ไม่ scale ตาม canvas
- อาการ: `core/runtime.js` จำกัดความกว้าง source chip ด้วย 820/840/900px ของ vertical ทำให้ landscape บีบหรือตัดข้อความเร็วเกินจำเป็น
- reproduce: ใส่ chip ยาวใน landscape แล้วสังเกต truncation
- สาเหตุที่พิสูจน์แล้ว: constants ไม่ได้ derive จาก W
- แก้ที่ไหน: template core/runtime.js แล้ว re-copy; vertical default คงค่าเดิมทุกประการ
- สถานะ: fixed

## BUG-004: semantic string seed ใน circumscribe/inkPath ทำ noise2 เป็น NaN
- อาการ: render still ที่ t=7 ล้มด้วย `noise2 y must be a finite number, got NaN` จาก `circumscribe(..., { seed: 'summer.circle' })`
- reproduce: `npm run stills -- 7,16,30,40,52,66 --force` ใน ai-mock-doc หลังใส่ seed เป็นข้อความ semantic
- สาเหมือนที่พิสูจน์แล้ว: `core/ink.js` ใช้ `seed * 13.7` ตรง ๆ; JSDoc ของ indication บอกว่ารับ string แต่ ink layer รับเฉพาะ number จึงกลายเป็น NaN
- แก้ที่ไหน: แก้ template `template/core/ink.js` ให้ numeric seed pass through และ string seed hash ด้วย srnd แล้ว re-copy เข้า project; เพิ่ม unit test ใน `tests/unit/ink.test.mjs`
- สถานะ: fixed — `node tests/unit/ink.test.mjs` ผ่าน 15/15

## BUG-005: stills contact sheet assume vertical 320×569 ทำ landscape มีแถบเขียว/ว่างยาว
- อาการ: sheet.jpg ของ stills 6 จุดมีพื้นที่ว่างสีเขียวขนาดใหญ่ระหว่างแถว เพราะ thumbnail จริงคือ 320×180 แต่ layout row spacing เป็น 569
- reproduce: `npm run stills -- 7,16,30,40,52,66 --force` ใน landscape project แล้วเปิด stills/sheet.jpg
- สาเหมือนที่พิสูจน์แล้ว: `contactSheetGraph` hardcode row height 569 และ scale=320:-1 โดยไม่สน aspect ของ canvas
- แก้ที่ไหน: แก้ template `engine/lib/frame-renderer.mjs` ให้อ่าน canvas aspect จากหน้า render และส่ง thumbH เข้า contactSheetGraph; เพิ่ม unit test landscape row spacing แล้ว re-copy เข้า project
- สถานะ: fixed — frame-renderer unit tests 6/6

## BUG-006: source chips + footnote ใช้ตำแหน่ง vertical fossil ทับ composition ของ landscape
- อาการ: chip/footnote อยู่ราว y=268–300 และทับการ์ด/terminal/title ในจอ 1920×1080 ทั้งที่ YouTube landscape ไม่มี UI overlay แบบ vertical
- reproduce: เปิด stills/t16.000.jpg, t30.000.jpg, t52.000.jpg แล้วดูแถบ metadata กลางบน
- สาเหมือนที่พิสูจน์แล้ว: `core/runtime.js` hardcode footnote y=268 และ `core/registry.js` default chip top=300 ตาม vertical safe zone
- แก้ที่ไหน: แก้ template ให้ landscape ใช้ compact top safe zone ที่ derive จาก H และปรับ font/pill เล็กลง; vertical default คงเดิม; re-copy พร้อม unit test landscape registry
- สถานะ: fixed — runtime-registry tests 8/8

## BUG-007: flowPath ใช้ semantic string seed แล้ว particle alpha เป็น NaN
- อาการ: stills ช่วง AlphaGo ล้มด้วย `hexA alpha must be a finite number, got NaN` เมื่อเรียก `flowPath(..., 'journey-local')`
- reproduce: `npm run stills -- 75,84,92,102,116,125,132,142,152,174 --force`
- สาเหมือนที่พิสูจน์แล้ว: `features/map.js` ใช้ `seed * .13` ใน particle phase; string seed กลายเป็น NaN เหมือน ink seed bug แต่คนละจุด
- แก้ที่ไหน: เพิ่ม numeric seed normalization ใน template `features/map.js` สำหรับ flowPath และ mapBlobPts แล้ว re-copy; เพิ่ม unit test semantic seed
- สถานะ: fixed — map unit tests 20/20

## BUG-008: craft QC วัดเฉพาะ speech duration ทั้งที่ subtitle ค้างผ่านช่วงเงียบ
- อาการ: check-craft เตือน line_unread 30 บรรทัด แม้ runtime `shot()` เก็บบรรทัดก่อนหน้าไว้ระหว่าง gap และ production ใช้ one-line segments ที่สามารถเพิ่ม exposure ได้โดยไม่ต้องเร่งเสียง
- reproduce: `npm run check-craft` หลัง mix real audio รอบแรก
- สาเหมือนที่พิสูจน์แล้ว: `talkChecks` ใช้ `ln.dur` อย่างเดียว ไม่ได้คำนวณถึง next-line start หรือ final tail; ระบบ segments ยังไม่มี per-segment hold สำหรับเพิ่มเวลาอ่านอย่าง deterministic
- แก้ที่ไหน: แก้ template craft-checks ให้วัด exposure จริง และเพิ่ม optional fourth field `holdSeconds` ใน segments schema + timeline insertion; re-copy engine เข้า production project และใส่ hold 23 บรรทัดตามความหนาแน่นจริง
- สถานะ: fixed — mix realtime ผ่าน, check-craft PASS, check-subs PASS, sfx rebuild 11/11

## BUG-v2-01 — v2 story-layer slide transform placed panels off-position (found in v2 still QC)
- อาการ: หลังเขียน visual system ใหม่ `trainingSlide()` ใช้ center-scale transform ผิด (`translate(-w/2,-h/2)` แทนที่จะย้อนกลับไปยัง center จริง) ทำให้ projected slide ในบาง scene เลื่อนออกจอหรือหายไปจากตำแหน่งที่คาด
- สาเหตุ: bug ใน story layer ใหม่ ไม่ใช่ engine/template defect; พบจาก still review จริง ไม่ใช่การเดา
- การแก้: แก้ transform เป็น translate ไป center → scale → translate กลับ center เดิม; rerender stills ครบทุก act แล้ว composition กลับมาถูกต้อง
- สถานะ: fixed ใน production source; ไม่ต้อง copy กลับ template เพราะ helper เป็น story-specific ของ example นี้

## BUG-v3-01 — Thai acetate typography read as overlapping text
- อาการ: ตัวอักษรไทยใน acetate ดูเละ/ทับกันแม้ line spacing เพิ่มแล้ว เพราะ dark text ใช้ `TXTW` shadow บนพื้นสีอ่อน
- สาเหตุ: cinematic text shadow เหมาะกับ light text บนฉากมืด แต่ไม่เหมาะกับ dark text บน cream acetate
- การแก้: acetate/slide text เปลี่ยนเป็น crisp `TXT`, เพิ่ม line spacing และแยกตำแหน่ง cards
- สถานะ: fixed in v3 pre-publish still audit

## BUG-v3-02 — characters entered subtitle lane in winter/revival scenes
- อาการ: subtitle rail ทับหน้า/ลำตัว consultant และ trainer ในบางเฟรม
- สาเหตุ: character anchors อยู่กลางขวาใกล้ขอบ subtitle pill ซึ่งกว้างมากในบรรทัดไทยยาว
- การแก้: ย้ายตัวละครไปขอบขวาสุด/ลด scale และเลื่อน token/props ขึ้นจาก caption lane
- สถานะ: fixed in v3 pre-publish still audit

## BUG-v4-01 — fluorescent fixtures drawn inside source-chip lane
- อาการ: bar สีครีมปลายเข้มของ fluorescent light fixtures ทับกับ source chip ที่ top-center ในทุกฉาก ทำให้ chip ดูรกและอ่านยาก
- สาเหตุ: `corpBG` วาด fixture 4 ตัวที่ `y = H*.07` ซึ่งตรงกับ compact top safe zone ของ landscape source chips; fixtures เป็น background element จึงไม่ถูกตรวจใน scene-level overlap audit รอบก่อน
- การแก้: เอา fixtures ออกจาก corpBG ทั้งหมด + ลบ tapeLabel ทั้ง 2 จุดที่เสี่ยงชน (ผู้ใช้อนุญาตให้เอาออก); still audit 10 จุดยืนยัน header สะอาด
- สถานะ: fixed in v4

