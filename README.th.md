# 🎬 aiyu-studio

**[English](README.md) | [ไทย](README.th.md)**

**Video-as-code สำหรับสารคดีมีเสียงพากย์** — เขียนฉากด้วย JavaScript พากย์ด้วย TTS แล้วเรนเดอร์วิดีโอพร้อมลง Reels, TikTok & YouTube — แนวตั้ง 1080×1920 หรือแนวนอน 1920×1080 โดยไม่ต้องเปิดโปรแกรมตัดต่อ ไม่ต้องไล่ไทม์ไลน์ ไม่ต้องซิงก์ซับมือ

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg?style=for-the-badge)](CHANGELOG.md)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg?style=for-the-badge)](#ความต้องการระบบ)

<table>
  <tr>
    <td><img src="docs/images/flagship-broadcast-en.jpg" width="250" alt="ฉากข่าวประกาศรัฐสารขัณฑ์จากตัวอย่าง rat-prime-minister"></td>
    <td><img src="docs/images/flagship-campaign-en.jpg" width="250" alt="โปสเตอร์หาเสียงและเวทีกระดาษของนายกหนู"></td>
    <td><img src="docs/images/flagship-transparency-en.jpg" width="250" alt="สำนักงานความโปร่งใสที่ว่างเปล่าจากตัวอย่าง rat-prime-minister"></td>
  </tr>
  <tr>
    <td align="center"><sub>ข่าวประกาศรัฐสารขัณฑ์</sub></td>
    <td align="center"><sub>คำหาเสียง</sub></td>
    <td align="center"><sub>สำนักงานความโปร่งใส</sub></td>
  </tr>
</table>

<sub>ภาพนิ่งคัดจากตัวอย่าง rat-prime-minister แบบ bilingual — ตัวละคร ฉากพร็อพ คำบรรยาย และพื้นผิวกระดาษเรนเดอร์ด้วย Canvas 2D runtime ทั้งหมด <a href="examples/active/rat-prime-minister/README.md">ดูตัวอย่างและวิธีติดตั้ง</a></sub>

**▶ [ดู: ทำไมเจนเซนหวงถึงหายไป 11 วัน? — งานจริงที่ผลิตด้วย pipeline นี้](https://youtu.be/dNbr5_IbYVY)** — สารคดีแนวตั้งภาษาไทยเต็มเรื่อง (โปรเจกต์ `jensen-legend` ใน [examples/legacy/](examples/legacy/jensen-legend/)) พิสูจน์การตัดบรรทัดซับไทยอัตโนมัติ ปากขยับตามผู้พูด และเสียงที่ผ่านการ normalize ตามมาตรฐานในงานจริง

## 💡 ทำไมโปรเจกต์นี้จึงมี

สารคดีแนวตั้งเป็นงานซ้ำซ้อนในการผลิต: ซิงก์ซับด้วยมือ จัด safe zone ทีละจุด normalize เสียงทีละไฟล์ และต้องเรนเดอร์ใหม่ทั้งเรื่องเมื่อแก้บทแค่บรรทัดเดียว template นี้มองวิดีโอเป็น **build artifact** — บทเป็นเท็กซ์ ฉากเป็นโค้ด timing backbone ถูก generate — ดังนั้นการแก้บทหนึ่งบรรทัดจะจับเวลาทั้งเรื่องใหม่ให้อัตโนมัติ ผ่านการทดสอบจริงมาแล้ว 7 เวอร์ชันในงาน production จริงก่อนสกัดออกมา

## ✨ ฟีเจอร์

- **Timing backbone เดียว** — `talk.js` ถูก generate จากเสียงจริงและขับฉาก ซับ และปากตัวละครทั้งหมด ไม่มีการซิงก์มือแม้แต่จุดเดียว
- **พรีวิวสดแบบ scrub ได้** — เปิด `preview.html` ในเบราว์เซอร์ได้เลย (ไม่ต้องมี server) แล้วลากดูทั้งเรื่องแบบเรียลไทม์ผ่าน render path เดียวกับของจริง: waveform timeline, หมุดแยกบรรทัด/ฉาก, คีย์ลัดควบคุมการเล่น, loop A-B และเมนูกระโดดตามฉาก เจอปัญหาเลย์เอาต์ก่อนเสียเวลาเรนเดอร์แม้แต่เฟรมเดียว
- **ปากขยับตามผู้พูด** — ปากของตัวละครแต่ละคนเคลื่อนตามเฉพาะบทของตัวเอง ด้วย energy envelope 30 จุดต่อบรรทัด
- **ตัดบรรทัดไทยอัตโนมัติ** — ซับตัดคำถูกต้องทั้งไทย อังกฤษ และผสมกัน ผ่าน `Intl.Segmenter` เครื่องหมายวรรคตอนไม่มีทางลอยไปขึ้นบรรทัดใหม่
- **การ์ดเด้งแบบสปริง** — การ์ดและ pop-in เคลื่อนด้วยฟิสิกส์สปริงแท้ ทุก curve เป็น pure function deterministic ปลอดภัยกับการเรนเดอร์ขนาน
- **ระบบ safe zone** — ขอบกันตายในตัวกันข้อความโดน UI ของ Reels/TikTok บัง ตรวจสดใน preview แล้วยืนยันด้วยภาพนิ่งก่อนเรนเดอร์จริงทุกครั้ง
- **เรนเดอร์ขนานหลายโปรเซส** — headless browser หลายตัวเรนเดอร์ช่วงเวลาที่ไม่ซ้ำกันพร้อมกัน
- **เสียงมาตรฐาน broadcast** — loudnorm สองผ่านไปที่ −15.5 LUFS พร้อม true-peak limiting ตรวจยืนยันด้วย ffprobe หลัง mux มี `--bed-duck` แบบเลือกได้ ดันดนตรีพื้นหลังลงอัตโนมัติใต้เสียงพูดแล้วดีดกลับช่วงเว้นวรรค
- **ศัพท์ papercraft และมิติเชิงภาพยนตร์ (0.9.0)** — parallax หลายระนาบพร้อมเลเยอร์ haze/depth-of-field แบบ bake, IK สองท่อนสำหรับปักท่าตัวละคร, กล้องสั่นแบบมือถือ, ผิวกระดาษ/ตะเข็บเย็บ/จังหวะ stop-motion, ป้ายหลายบรรทัดที่วัดขนาดข้อความก่อน (`blockTXT`/`paperCard`) พร้อมระยะบรรทัดสำหรับอักษรซับซ้อน, headline พิมพ์ทีละตัวและแคปชันเฉพาะคำสำคัญ, เตียงเสียงบรรยากาศ และบีบช่วงเงียบเสียงพากย์แบบ opt-in
- **เครื่องมือภาพและแผนที่สำหรับงานเล่าเรื่อง (0.8.0)** — SFX แบบ deterministic, เส้นหมึก, transition ปิดรอยตัด, choreography ตอนกระแทก, semantic random keys, route/region/morph บนแผนที่ และภาพถ่ายประกอบ; เปิดใช้ SFX ด้วย `npm run sfx` ได้ตามต้องการ
- **โมดูล cinematic** — `features/atmosphere.js` (ท้องฟ้าหลายชั้น มุมมองลึกด้วยสี น้ำมีชีวิต อากาศ/ฟิล์มเกรน) และ `features/people.js` (ตัวละครมนุษย์สัดส่วนจริงเดินได้) แยกมาจากโปรดักชัน `thai-origins` ใน [examples/legacy/](examples/legacy/thai-origins/) — เพิ่ม `features/globe.js` (โลกจุด lat/lon จริง เส้นโค้ง great-circle) และ `features/tree.js` (แผนผังต้นไม้) สำหรับเรื่องที่ครอบคลุมทั้งโลกหรือสายสืบ — รวม `features/map.js` (`defineMap`/`mapBase`/`focusCam`/`flowPath`) สำหรับแผนที่ภูมิภาคจากข้อมูล
- **Chrome หรือ Chromium ก็ได้** — engine เลือกเบราว์เซอร์ให้อัตโนมัติ ไม่จำเป็นต้องมี Chrome
- **มีเทส** — pyramid ทั้ง unit + end-to-end โดยไม่เพิ่ม dependency เลย determinism ถูกบังคับด้วย hash ไม่ใช่ความหวัง
- **scaffold คำสั่งเดียว** — `new-project.py` ให้โปรเจกต์ demo ที่เรนเดอร์ได้จริงในไม่กี่วินาที
- **agent skills ในทุกโปรเจกต์** — กฎฉบับย่อ (`aiyu-authoring` / `aiyu-pipeline` / `aiyu-cinematic`) ถูก scaffold ไปใน `skills/` เสมอ coding agent เขียนโค้ดฉากถูกตั้งแต่พรอมป์แรก แทนที่จะค่อย ๆ เรียนรู้กฎจากความผิดพลาด
- **auto-segmentation แบบ optional** — `tools/auto-segment` ร่าง `segments.json` และตัดไฟล์เสียงย่อยจากเสียงยาวไฟล์เดียวต่อผู้พูดด้วย whisper word-alignment วิถี manual เดิมยังเป็น first-class เต็มตัว
- **generate เสียง TTS คำสั่งเดียว** — `tools/tts-gen` สร้างไฟล์เสียงทีละบรรทัดพร้อม segments ที่ตรงกันโดยไม่ต้อง align; Edge, ElevenLabs และ Gemini ผ่านการทดสอบเสียงไทยอย่างละหนึ่งตัวอย่างแล้ว โดย Edge ฟรีและไม่ต้องใช้ key (เสียงและภาษาอื่นยังไม่ได้ทดสอบครอบคลุม)
- **ซับคาราโอเกะ** — เปิด `SUB_KARAOKE` แล้วคำที่พูดไฮไลต์ไล่ซ้ายไปขวาตามเสียงจริง word timing มาจาก tts-gen, auto-segment, phoneme alignment แบบ opt-in หรือเขียน `story/wordtimes.json` เอง
- **reveal ตามจังหวะคำพูด** — `rvw(o, n, needle)` ให้กราฟ/ตัวเลขเด้งเป๊ะตอนพากย์พูดคำสำคัญ (fallback เป็น `rv()` แบบเดิมเมื่อไม่มี word timing) เวลารายคำมาจาก tts-gen, auto-segment หรือ phoneme alignment แบบ opt-in

- **ผลลัพธ์อิสระตามสัดส่วนจอ (1.0)** — canvas คือความจริงเรื่องขนาดเพียงจุดเดียวของ pipeline ทั้งหมด: แก้สอง attribute เป็น 1920×1080 ใน index.html + preview.html แล้วการเรนเดอร์ publish ขนาน mux verification และ contact sheet ตามหมด ผลลัพธ์แนวตั้งยัง bit-identical
- **layout algebra และ keyframe track (1.0)** — position solver แบบวัดก่อนวาง (`arrangeRow`/`arrangeGrid`/`nextTo`/`alignTo`) ยุติการไล่แก้ทีละพิกเซล; keyframe ของ `track()` ผูกกับตำแหน่งใน talk.js (`atLine`/`atWord`) เท่านั้น ห้ามวินาทีสัมบูรณ์; arc-length path ให้การเคลื่อนที่ความเร็วคงที่ตามเส้นทาง
- **caption embed และ exposure hold (1.0)** — `kwEmbed` ยกคำสำคัญขึ้นเป็น typography ทองตามจังหวะคำพูด; คอลัมน์ที่สี่ `holdSeconds` ใน segments.json ให้ซับที่หนาแน่นมีเวลาอ่านจริง
- **chunk cache แบบ content-addressed (1.0)** — publish `--cache` เรนเดอร์เฉพาะ chunk ที่ input เปลี่ยนจริง โดย hash รวมตัว engine เองด้วย
- **ประตูตรวจคุณภาพ craft QC (1.0)** — `npm run check-craft` วัด "คุณภาพ" ไม่ใช่แค่ความถูกต้อง: ความเร็ว hook และความอ่านทันของบรรทัดแรกจาก talk.js โดยไม่ต้องเรนเดอร์ บวกช่วงนิ่ง ช่วงว่างดำ เฟรมแรกดำ และจุดตัดที่ไม่ตรงฉาก วัดจากวิดีโอจริง — ทุกผลติดป้าย measured/inferred พร้อมบรรทัดแนวแก้ที่แน่นอน
- **มอชันเบลอแบบฟิล์ม (1.0)** — `--motion-blur=low|high` เฉลี่ยเฟรมย่อยในช่วงชัตเตอร์เข้าแต่ละเฟรม ให้การเคลื่อนไหวเร็วลื่นแบบกล้องฟิล์ม deterministic ระดับไบต์และไร้รอยต่อข้าม chunk เพราะ render(t) บริสุทธิ์
- **ไลบรารี motion craft (1.0)** — custom Bézier LUT easing, ชุด ease จาก manim (there-and-back, lingering, exponential decay, wiggle), stagger/waterfall cascade แบบ deterministic, loop-time helpers, การสลับข้อความแบบ zoom-through และอุปกรณ์ดึงสายตา (กรอบพัลส์ วงล้อมเขียนตาม สปอตไลต์ แฟลช ไฮไลต์กวาด)
- **motion strip สำหรับดีบัก (1.0)** — `npm run strip -- <t>` เรนเดอร์เฟรมติดกันรอบช่วงเวลาหนึ่งเป็นชีตเดียว: เห็น transition, reveal, mouth sync และการเคลื่อนกล้องโดยไม่ต้องเรนเดอร์วิดีโอ

## 🏗️ การทำงาน

![ขั้นตอน aiyu-studio: เขียนเรื่อง สร้าง timing ตรวจภาพ render เป็น chunks แล้ว mux และตรวจไฟล์](docs/images/pipeline-diagram.svg)

<details>
<summary>🔍 <strong>ดู ASCII pipeline diagram</strong></summary>

```
  python new-project.py my-story ............ scaffold ครั้งเดียวต่อเรื่อง
          |
          v
  [1] อินพุต ......................................... ส่วนที่คุณเขียน
          story/dialogue.txt ... บทพูด บรรทัดละ cue พร้อมรหัสผู้พูด
          story/segments.json .. กลุ่ม ไฟล์เสียง → ช่วงบรรทัด + tempo รวม
          story/style.js ....... ฉาก + SFX cues แบบเลือกใช้ เป็นโค้ด canvas บน core/ + features/
          vo/*.wav + bed.wav ... เสียงพากย์ + เพลงประกอบ อยู่ที่ root โปรเจกต์
          |
          v
  [2] TIMING BACKBONE ...................... npm run stub / npm run mix
          talk.js ............ แหล่งความจริงเดียว: เวลา + envelope ปาก
          narration.wav ...... ต่อไฟล์เสียงทั้งหมดพร้อมช่วงเงียบ
          |
          v
  [3] ตรวจเลย์เอาต์ ........ preview.html (scrub สด) + npm run stills
          stills/sheet.jpg ... เช็กเลย์เอาต์ก่อนเสียเวลาเรนเดอร์จริง
          |
          v
  [4] เรนเดอร์ขนาน ......................... npm run publish -- --chunks=N
          out/v1_*.mp4 ....... browser headless N ตัว คนละช่วงเวลา
          |
          v
  [5] MUX + ตรวจยืนยัน ..................... npm run mux
          เลือกได้: npm run sfx -> sfx.wav
          chunks + narration + bed [+ SFX] -> loudnorm 2 ผ่าน ตรวจด้วย ffprobe
          |
          v
      final.mp4     (ขนาดตาม canvas, faststart)  =>  Reels / TikTok / YouTube
```

</details>

`new-project.py` สร้างของในขั้น 1 ทุกอย่าง downstream สืบมาจาก `talk.js`

## 🚀 เริ่มใช้ใน 5 นาที

```bash
python new-project.py path/to/my-story   # scaffold โปรเจกต์ใหม่
cd path/to/my-story
npm ci                                   # playwright-core (locked)
npm run stub                             # timing ประมาณการ — ยังไม่ต้องมีเสียง
npm run stills -- 1,5,10                 # แล้วเปิด stills/sheet.jpg
```

> **คำสั่ง Python:** ใช้ `python` บน Windows, `python3` บน macOS/Linux — pipeline จะลอง `python` จาก PATH ก่อน แล้วจึง `python3` และ `py` ตามลำดับ ถ้า `python` ดันเปิด Microsoft Store ให้ปิด App Execution Alias หรือตั้ง `PYTHON=<path เต็มของ python.exe>`

ถ้า sheet มีตัวละครกับซับแสดง pipeline ทำงานแล้ว — หรือเปิด `preview.html` ลากดู demo สดได้เลย ต่อด้วย **[คู่มือ quickstart](docs/getting-started/01-quickstart.md)** เพื่อผลิตวิดีโอเต็มเรื่องแรก

## 📋 ความต้องการระบบ

- **Node.js 20+** · **Python 3** · **ffmpeg** + **ffprobe** บน PATH
- **Chrome หรือ Chromium** — engine ลอง Chrome ที่ติดตั้งไว้ก่อน ตามด้วย headless shell ของ playwright แล้วจึง chromium build เต็ม (`npx playwright-core install chromium`) หรือชี้ binary เองด้วย env `CHROME_PATH` / `--browser=path`
- `playwright-core` — ติดตั้งด้วย `npm ci` ในโฟลเดอร์โปรเจกต์แต่ละเรื่อง

## 📚 เอกสาร

| เอกสาร | เนื้อหา |
|---|---|
| [docs/README.md](docs/README.md) | ศูนย์รวมเอกสาร + ลำดับการอ่าน |
| [docs/getting-started/01-quickstart.md](docs/getting-started/01-quickstart.md) | ศูนย์ถึงวิดีโอแรก ทีละขั้น — พร้อมคู่มือแก้ปัญหาติดตั้ง |
| [docs/authoring/01-scenes.md](docs/authoring/01-scenes.md) | เขียนฉาก, API ของ runtime, safe zone, ข้อความหลายบรรทัดแบบวัดขนาดก่อน, หมึก, papercraft, editorial devices, multiplane depth, transition และ impact motion |
| [docs/authoring/02-dialogue-audio.md](docs/authoring/02-dialogue-audio.md) | ฟอร์แมตบท, segments.json, เสียง TTS, tempo, เพลงพื้นหลัง และ SFX |
| [docs/authoring/03-cinematic.md](docs/authoring/03-cinematic.md) | ตัวละครมนุษย์สมจริง ฉากหลังหลายชั้น ระบบน้ำ frame treatment ภาพถ่ายประกอบ และ multiplane depth |
| [docs/authoring/04-maps.md](docs/authoring/04-maps.md) | แผนที่แอนิเมชัน: projection, routes/regions, morphing, raster basemaps และ flow paths |
| [docs/authoring/05-parameterized.md](docs/authoring/05-parameterized.md) | parameterized rendering — วิดีโอหลาย variant จากโปรเจกต์เดียว |
| [docs/authoring/06-globe.md](docs/authoring/06-globe.md) | โลกจุด dot-matrix: lat/lon จริง เส้นโค้ง great-circle และ markers |
| [docs/authoring/07-trees.md](docs/authoring/07-trees.md) | แผนผังต้นไม้สำหรับเรื่องสายสืบ/การสืบราชสันตติวงศ์ |
| [docs/delivery/01-qc-publish.md](docs/delivery/01-qc-publish.md) | QC 7 ข้อ, covers, สเปก Reels/TikTok, กฎเปิดเผยเนื้อหา AI — มีคู่มือ social package และ fixing/archival อยู่ข้าง ๆ |
| [docs/testing/README.md](docs/testing/README.md) | test pyramid — กลยุทธ์, unit, e2e, CI |
| [docs/examples/README.md](docs/examples/README.md) | บันทึก production เก่า + ตัวอย่าง active ที่ติดตั้งและสร้างใหม่ได้ |
| [examples/legacy/tai-speaking-peoples/](examples/legacy/tai-speaking-peoples/) | reference บนสถาปัตยกรรมปัจจุบันเรื่องแรก: แผนที่ atlas สองชั้น ฉากมีผู้คน เสียงพากย์ภายนอกแบบ grouped (source + ภาพ preview ที่คัดไว้ ไม่มีไฟล์เสียง/วิดีโอเรนเดอร์) |
| [examples/active/rat-prime-minister/](examples/active/rat-prime-minister/) | ตัวอย่าง flagship ไทย/อังกฤษ 0.9.0: satire ประเทศสมมติ ระบบกระดาษเย็บ และ installer คำสั่งเดียว (มีภาพ preview ที่คัดไว้ ไม่มีไฟล์เสียง/วิดีโอเรนเดอร์) |
| [examples/active/ai-what-is-ai/](examples/active/ai-what-is-ai/) | production แนวนอน 1920×1080 เรื่องแรก: mockumentary ประวัติ AI ไทย/อังกฤษในรูปหนังฝึกอบรมบริษัทปี 1987 ที่ถูกแก้ต่อเนื่อง 66 ปี พร้อมตัวละครเรขาคณิต TOKEN-1 exposure holds แผนที่เดินทาง เสียง corporate แบบ procedural motion blur ความเร็วฉาย 1.15x และ production logs ครบชุด (source overlay ไม่มีไฟล์เรนเดอร์) |
| [examples/legacy/jensen-legend/](examples/legacy/jensen-legend/) | ตัวอย่าง reference implementation เต็ม (เฉพาะโค้ด) |
| [examples/legacy/thai-origins/](examples/legacy/thai-origins/) | ตัวอย่างสไตล์ cinematic: แผนที่แอนิเมชัน ตัวละครสมจริง บรรยากาศ (เฉพาะโค้ด) |
| [CODEBASE.md](CODEBASE.md) | แผนที่ repo ฉบับ 5 นาที |
| [AGENTS.md](AGENTS.md) | กฎ 5 ข้อของการพัฒนา — อ่านก่อน contribute |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | ขั้นตอนร่วมพัฒนาและแนวปฏิบัติชุมชน |
| [SECURITY.md](SECURITY.md) | วิธีรายงานช่องโหว่แบบส่วนตัวและขอบเขตความปลอดภัย |
| [CHANGELOG.md](CHANGELOG.md) | ประวัติเวอร์ชัน |

## 🧭 หลักการหลัก

1. **ทุกอย่างสืบจาก `talk.js`** — ห้ามแก้มือเด็ดขาด ให้รัน mix ใหม่เสมอ (`npm run mix` / `npm run stub`)
2. **scrub ใน `preview.html` ก่อน แล้วยืนยันด้วยภาพนิ่งก่อนเรนเดอร์จริงทุกครั้ง** — cam() zoom ทำตำแหน่งบนจอขยับ
3. **ห้ามทับวิดีโอเวอร์ชันเก่า** — เลื่อน v1/v2/v3 เสมอ
4. **ห้าม commit มีเดีย** — vo/*.wav, out/, *.mp4 ถูกคุมโดย .gitignore แล้ว

## 📁 โครงสร้าง repo

```
├── new-project.py            # scaffold โปรเจกต์คำสั่งเดียว
├── engine/                   # สคริปต์ pipeline (thin shells) + lib/ (logic รวมทั้งหมด)
├── template/                 # โครงเรื่องที่ผู้ใช้ได้รับ
│   ├── core/                 #   runtime kernel — primitives, registry, motion, camera, ink, paper, SFX (ห้ามแก้)
│   ├── features/             #   character/subtitles/environment/cards/transitions + optional atmosphere/people/sketch/globe/tree/map/photo/props/editorial/depth (ห้ามแก้)
│   ├── story/                #   ส่วนที่เขียนเอง: style.js, dialogue.txt, segments.json, srchips.js
│   ├── preview.html          #   live scrubber — ไม่ต้องมี server
│   ├── skills/               #   agent skills: aiyu-authoring / aiyu-pipeline / aiyu-cinematic
│   └── assets/fonts/         #   Kanit 4 weights (SIL OFL)
├── tests/                    # pyramid unit + e2e (ไม่ถูก copy ไปในโปรเจกต์)
├── tools/auto-segment/       # ตัวช่วย draft segments.json ด้วย whisper (optional มี deps ของตัวเอง ไม่ถูก scaffold)
├── tools/tts-gen/            # ตัวสังเคราะห์เสียง TTS หลาย provider (optional deps แยก ไม่ถูก scaffold)
├── tools/phoneme-align/      # forced alignment ระดับ phoneme ด้วย wav2vec2 (deps หนัก venv แยก)
├── docs/                     # ระบบเอกสาร — โฟลเดอร์ตามหมวด ไฟล์ numbered
├── examples/
│   ├── active/               # production บนสถาปัตยกรรมปัจจุบัน (rat-prime-minister, ai-what-is-ai)
│   └── legacy/               # production จริงแช่แข็งตามยุคของมัน (jensen-legend, thai-origins, tai-speaking-peoples)
```

## 🗺️ Roadmap

ทิศทางหลัง 1.0 จัดลำดับตาม pain จาก production จริง:

- [x] Layout algebra — position solvers ใน `core/layout.js` (arrangeRow/arrangeGrid/nextTo/alignTo) ยุติการไล่แก้ layout ทีละพิกเซล
- [x] Caption rail/embed model — `kwEmbed` ใน features/subtitles.js ยกคำสำคัญขึ้นเป็น typography ทองคู่กับ rail
- [x] Content-addressed chunk skipping — publish `--cache` พร้อม input hashing แบบ conservative ที่รวมตัว engine เองด้วย
- [x] Deterministic keyframe compiler + arc-length motion paths — `core/tracks.js` (ผูก atLine/atWord เท่านั้น) + `core/paths.js`
- [x] ผลลัพธ์แนวนอน (16:9) plumbing — canvas element คือความจริงเรื่องขนาดของ pipeline ทั้งหมด: แก้ `width`/`height` ใน index.html + preview.html แล้ว render/publish ขนาน/mux/verification ตามหมด ส่วน composition และ safe zones ต่อ format ยังเป็นงานออกแบบของผู้แต่ง

- [ ] First-class playback-speed pipeline (`--speed`) — ai-what-is-ai remap เป็น 1.15x แบบ post-hoc ด้วย tools/speed_video.py; speed factor แบบ deterministic ตอน mix/publish จะเก็บทั้งเรื่องไว้ใน workflow render(t) บริสุทธิ์

มีไอเดียหรือ feedback ยินดีครับ — เปิด issue ได้เลย

## 🤝 การร่วมพัฒนา

ยินดีรับ contributions — ดู [CONTRIBUTING.md](CONTRIBUTING.md) สำหรับวิธีตั้งค่าและ [Code of Conduct](CODE_OF_CONDUCT.md) โดยเฉพาะ: pattern การ์ด/ฉากใหม่สำหรับ runtime, การเชื่อม TTS provider เพิ่ม และเอกสาร สำหรับอะไรที่มากกว่าแก้เล็กๆ รบกวนเปิด issue คุยทิศทางก่อน หมายเหตุ: `engine/` กับ `template/core/` + `template/features/` ตั้งใจให้ conservative เพราะการเปลี่ยนตรงนั้นกระทบทุกโปรเจกต์ที่สร้างจาก template นี้ และ verification gate ใน [AGENTS.md](AGENTS.md) มีผลบังคับ

## 🙏 กิตติกรรมประกาศ

pipeline นี้ยืนอยู่บนไอเดียที่ศึกษาจากงาน open-source — ตรงที่สุดคือ **[Yiyu5331/chibi-history-explainer](https://github.com/Yiyu5331/chibi-history-explainer)** (ปรัชญา "video-as-code" และ workflow หนึ่งโปรเจกต์ต่อเรื่อง) และ **[motion-canvas](https://github.com/motion-canvas/motion-canvas)** (master-clock player และ spring physics — นำมาใช้ในรูป closed-form pure function โดยเจตนาเบี่ยงจาก simulation ที่มี state เพื่อให้ parallel rendering deterministic) ไม่มีโค้ดของใครถูก copy มาเลย — สิ่งที่เดินทางมาคือไอเดีย บวกกับความรู้เชิงลบอันมีค่า: แนวทางที่ศึกษาแล้วตัดทิ้ง

ประวัติเต็ม — อะไรถูกนำมาใช้ อะไรถูกตัดทิ้ง และเพราะอะไร — อยู่ใน **[docs/acknowledgements.md](docs/acknowledgements.md)**

จากนั้น pipeline ถูกลับคมผ่าน production จริง (`jensen-legend` v3–v7): tempo scaling, วินัย safe zone สำหรับ Reels/TikTok, เรนเดอร์ขนานแบบ chunks และ mux ตามมาตรฐาน loudness คือบทเรียนที่จ่ายไปด้วยการ iterate จริง

## 📄 License

[MIT](LICENSE) — ยกเว้นฟอนต์ Kanit ที่แนบใน `template/assets/fonts/` ซึ่งอยู่ใต้ [SIL Open Font License 1.1](template/assets/fonts/OFL.txt) โดย Cadson Demak
