# Research Notes — AI mockumentary

วิจัยเมื่อ 2026-12-04 ด้วย web search จริง; เน้น primary/official sources ก่อน แล้วใช้ secondary sources เฉพาะจุดที่ต้องการบริบทภาพรวม

## Fact lock table

| # | fact | ใช้/ไม่ใช้ | source | หมายเหตุสำหรับบท/source chip |
|---|---|---|---|---|
| 1 | ปี 1956 มี Dartmouth Summer Research Project on Artificial Intelligence ที่ Hanover, New Hampshire; proposal ตั้งแต่ 1955 เสนอการศึกษา 2 เดือน 10 คน | ใช้ | Stanford archive of original proposal: https://www-formal.stanford.edu/jmc/history/dartmouth/dartmouth.html | chip: `Dartmouth proposal · 1955/1956` |
| 2 | คำว่า artificial intelligence ถูกคิดขึ้นโดย John McCarthy และรากฐานสาขาถูกวางในงานประชุม Dartmouth 1956 | ใช้ | Dartmouth IT timeline: https://www.dartmouth.edu/its-tools/archive/history/timeline/early.html | chip: `Dartmouth timeline · verified` |
| 3 | proposal เชื่อว่า “every aspect of learning or any other feature of intelligence” สามารถอธิบายอย่างแม่นจน machine simulate ได้ | ใช้ | Stanford archive of original proposal เดียวกับ #1 | แกนมุกยุคมั่นใจเกินเหตุ |
| 4 | ELIZA ตีพิมพ์ปี 1966 โดย Joseph Weizenbaum; ใช้ keyword-triggered decomposition/reassembly rules สร้างบทสนทนา | ใช้ | Communications of the ACM: https://cacm.acm.org/research/eliza-a-computer-program-for-the-study-of-natural-language-communication-between-man-and-machine-2/ | เหมาะกับมุก “ท่านหมอ ELIZA ไม่ฟัง แต่คนคิดว่าฟัง” |
| 5 | รายงาน ALPAC ปี 1966 ทำให้ funding machine translation ของสหรัฐฯ หดหายไปนานราว 20 ปี | ใช้ | Hutchins/MT archive: https://aclanthology.org/www.mt-archive.info/90/MTNI-1996-Hutchins.pdf และต้นฉบับ NAP: https://nap.nationalacademies.org/resource/alpac_lm/ARC000005.pdf | chip: `ALPAC report · 1966` |
| 6 | Lighthill report ปี 1973 วิจารณ์ basic AI research อย่างหนัก และกลายเป็นสัญลักษณ์การลด support ในสหราชอาณาจักร/ยุค AI winter | ใช้ | House of Lords AI committee history: https://publications.parliament.uk/pa/ld201719/ldselect/ldai/100/10018.htm และ STFC overview | chip: `Lighthill report · 1973` |
| 7 | ธุรกิจ expert systems ผ่านช่วงเลวร้ายปี 1987–88; บริษัทชั้นนำขาดทุน/ปลดคน และ Symbolics พลิกผันหนัก | ใช้ | Cambridge Knowledge Engineering Review extract: https://www.cambridge.org/core/journals/knowledge-engineering-review/article/abs/expert-systemsthe-second-wave/DAAB756DAF0D227762C6D080EDF7E230 | ใช้ทำหน้าหนาวครั้งที่สอง |
| 8 | Deep Blue ของ IBM เป็นคอมพิวเตอร์ระบบแรกที่ชนะแชมป์โลกหมากรุกที่ยังครองตำแหน่งภายใต้ tournament controls ในปี 1997; ประเมินได้ประมาณ 200 ล้านตำแหน่ง/วินาที | ใช้ | IBM history: https://www.ibm.com/history/deep-blue | chip: `IBM Deep Blue · 1997` |
| 9 | AlexNet ปี 2012 ใช้ deep convolutional network ชนะ ImageNet; top-5 error 15.3% เทียบ runner-up 26.2% ในผลการแข่งขัน | ใช้ | NeurIPS paper page: https://proceedings.neurips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html และ NVIDIA-hosted paper PDF | chip: `AlexNet/NeurIPS · 2012` |
| 10 | AlphaGo ชนะ Lee Sedol 4–1 ที่ Seoul เมื่อมีนาคม 2016; มีผู้ชมกว่า 200 ล้านคนตาม DeepMind | ใช้ | Google DeepMind: https://deepmind.google/research/alphago/ และ Nature | chip: `DeepMind AlphaGo · 2016` |
| 11 | ปี 2017 เปเปอร์ “Attention Is All You Need” เสนอ Transformer ที่ใช้ attention ล้วน เลิกพึ่ง recurrence/convolution เพื่อ language tasks | ใช้ | Google Research blog: https://research.google/blog/transformer-a-novel-neural-network-architecture-for-language-understanding/ และ arXiv: https://arxiv.org/abs/1706.03762 | ใช้เป็นสะพานสู่ยุค LLM |
| 12 | OpenAI เปิดตัว ChatGPT วันที่ 30 พฤศจิกายน 2022 เป็น research preview แบบสนทนาโต้ตอบ | ใช้ | OpenAI launch post: https://openai.com/index/chatgpt/ | chip: `OpenAI · 2022-11-30` |
| 13 | large language model ถูกฝึกให้ทำนายคำ/token ถัดไปจาก context; generation คือ sampling/เลือกคำถัดไปซ้ำ ๆ | ใช้ | Stanford CS124 lecture: https://web.stanford.edu/class/cs124/lec/LLM2024.pdf และ Stanford SAIL explainer | แกน running gag: “ไม่ได้คิดเหมือนมนุษย์ แต่ทำนายถัดไปอย่างมั่นใจ” |
| 14 | Perceptron ของ Frank Rosenblatt ปี 1957 เป็น neural network ต้นแบบสำหรับ perception/memory | ไม่ใช้ในบทหลัก | Smithsonian object page: https://americanhistory.si.edu/collections/object/nmah_334414 | น่าสนใจแต่ตัดเพื่อคุมความยาว 3 นาที |

## Fact-check cautions

- คำว่า AI winter ยุคแรกมี debate เชิงประวัติศาสตร์ (บางงาน 2026 ใน ACM โต้ว่า “first winter” ไม่ชัด) — บทจึงควรพูดแบบภาพลักษณ์/สำนวน เช่น “ช่วงที่งบหายไป” มากกว่า proclaim วันหนาวแน่นอน
- “AI ไม่ได้คิด” เป็น simplification เชิงการ์ตูน ถ้าใช้ต้องใส่น้ำหนักให้ถูก: LLM ทำนายคำ/token ถัดไป ไม่ใช่มีสำนึกเหมือนมนุษย์โดยตรง
- จำนวนผู้ชม AlphaGo 200 ล้านมาจาก DeepMind; ใช้เป็น claim ของ DeepMind ไม่ใช่ตัวเลข audit อิสระ

## Tone notes

- ตลกจากความมั่นใจเกินจริงของมนุษย์ ไม่ใช่ล้อเทคโนโลยีแบบไม่มีแหล่ง
- ใช้ deadpan: ประโยคธรรมดา + ความไร้สาระทางสถิติ เช่น “พวกเขาขอเวลาสองเดือน แล้วโลกใช้เวลาอีกหกทศวรรษ”
- running gag candidates:
  1. “ทำนายคำถัดไป” กลับมาเป็นไก่/หมากรุก/โก/แชต
  2. “อีกสิบปี” กลับมาเป็นคำสาบของทุกยุค
  3. ผู้บรรยายพยายามจริงจัง แต่ AI ในเรื่องตอบกลับแบบ literal เกินไป

## การใช้งานในบทฉบับเต็ม
- ใช้ Dartmouth/คำว่า AI, ELIZA/ELIZA effect, ALPAC, Lighthill, expert-systems bust, Deep Blue, AlexNet, AlphaGo, Transformer, ChatGPT, next-token prediction
- ตัด Rosenblatt/Perceptron ออกเพื่อคุมเวลา 3 นาที และเพราะหน่วยความทรงจำของเรื่องมี milestone มากแล้ว
- ใช้ "อีกสิบปี" เป็น running gag จาก optimism ของยุค Dartmouth และ expert systems โดยระบุชัดว่าเป็นมุกร้อยเรียง ไม่ใช่คำพูดโดยตรงในเอกสารต้นฉบับ

## v2 visual-direction research note (production decision, 16:05)
- ไม่ใช่ fact research ใหม่ — factual script/timing/sources คงเดิมตาม approved plan
- การตัดสินใจเชิงภาพ: ใช้ corporate training film ปี 1987 เป็น fictional framing device เพราะช่วยอธิบายการ splice ข้ามยุค 1956–2022 โดยไม่ต้องเปลี่ยนข้อเท็จจริงหลัก
- ข้อจำกัดที่ยึดถือ: ไม่ใช่ฟิล์มอบรมจริงขององค์กรใด ไม่มีการอ้างแหล่งเก็บถาวรจริง และไม่ใช้ภาพ/เพลง/โลโก้ภายนอก — ทุก surface, character, bed และ SFX เป็น procedural/original

## v3 revision note (production decision, 16:52)
- ไม่มีการเปลี่ยน factual research หรือ source grouping — revision นี้เป็น visual anatomy/layout correction และ playback-speed delivery เท่านั้น
- ความเร็ว 1.15x เป็น presentation choice หลัง mux; เวลาในบท/เสียงต้นฉบับยังคงสัดส่วนเดิมทุก event เพราะทั้ง video, baked subtitles, mouths, narration, bed และ SFX ถูก remap พร้อมกัน
