# ✈️ Aviation MCQ Examination Training Platform

> แพลตฟอร์มฝึกทำข้อสอบนักบินสไตล์ **Modern Electronic Flight Bag (EFB)** รองรับหลายคลังข้อสอบ (**CAAT / CATC Bank** และ **ATPL CAE Oxford**)
> ใช้งานได้ทั้งออนไลน์บน GitHub Pages และ **100% ออฟไลน์** ผ่านไฟล์เดี่ยว `PoF-QuestionBank-website.html`

---

## 🌐 เข้าใช้งาน

| ช่องทาง | รายละเอียด |
|---------|------------|
| **GitHub Pages (หลัก)** | **https://ninaboba.github.io/aviation-susu/** |
| **100% Offline Bundle** | ดาวน์โหลด `PoF-QuestionBank-website.html` แล้วเปิดในเบราว์เซอร์ได้ทันทีแม้ไม่มีอินเทอร์เน็ต |

---

## 📚 คลังข้อสอบและรายวิชาที่รองรับ (`data/catalog.json`)

### 1. CAAT / CATC Question Bank (`977` ข้อ · พร้อมใช้งาน)
| รหัส | ชื่อวิชา | จำนวนข้อ |
|------|---------|----------|
| **081** | Principles of Flight (Aeroplanes) | 200 ข้อ |
| **040** | Human Performance & Limitations | 271 ข้อ |
| **010** | Air Law | 200 ข้อ |
| **050** | Meteorology | 200 ข้อ |
| **031** | Mass & Balance | 106 ข้อ |

### 2. ATPL CAE Oxford Textbook Bank (พร้อมรองรับการ Import จาก PDF)
- รองรับ 5 วิชาหลักเดียวกัน (`081`, `040`, `010`, `050`, `031`) โดยแยกประวัติ คลังข้อผิด บุ๊กมาร์ก และสถิติออกจากคลัง CAAT อัตโนมัติ (`cae_oxford__*`)
- รองรับ **รูปภาพ/แผนภูมิ (Figures)** พร้อม Lightbox กดขยาย (100% / 150% / 200%) และกรอบพื้นหลังสีขาวเพื่อความคมชัดแม้เปิด Dark Mode
- รองรับอ้างอิง **Chapter / หน้าหนังสือ / หมายเลขข้อ** และแสดงผลได้อย่างเรียบร้อยแม้ข้อสอบที่เพิ่ง extract จาก PDF ยังไม่มี `LO` หรือ `explanation`

---

## ✨ ฟีเจอร์หลัก

- **Section & Subject Deck:** สลับระหว่าง `CAAT Bank` กับ `ATPL CAE Oxford` ได้ในคลิกเดียว พร้อมแถบความคืบหน้า (`Attempted %`) รายวิชา
- **Study Mode (Instant Reveal):** คลิกเลือกแล้วเฉลยทันทีพร้อม Quick Take, คำอธิบายละเอียด + สูตรคณิตศาสตร์ **KaTeX แบบ Offline**
- **Exam Mode (Stopwatch & Countdown):** จำลองสนามสอบจริง เลือกจับเวลาเดินหน้าหรือ **Countdown Timer** (`1 นาที/ข้อ`, `1.5 นาที/ข้อ`, หรือกำหนดเอง) พร้อมเตือนก่อนหมดเวลาและส่งอัตโนมัติ
- **Flight Navigator & Mobile Dock:** แผนผังเลขข้อครบทุกสถานะ (ถูก, ผิด, ตอบแล้ว-Exam, Flagged, ยังไม่ตอบ) พร้อมแถบควบคุมมือถือชุดเดียวไม่ซ้ำซ้อน
- **Performance Summary & History:** กราฟวงแหวน SVG แสดงคะแนน, แยกความแม่นยำรายบทเรียงจากบทที่อ่อนที่สุดก่อน, ประวัติ 20 ครั้งล่าสุด + กราฟแนวโน้ม + ฝึกซ่อมเฉพาะข้อที่ผิดในรอบนั้นได้ทันที
- **Spotlight Search (`Ctrl+K`) & Q-Search:** ค้นหาแบบ Debounce พร้อมคำค้นหาแนะนำแยกตามรายวิชา และ Q-Search Bottom Sheet สำหรับมือถือ
- **Dual Theme (Night Cockpit / Daylight Chart):** Dark Mode และ Light Mode ที่ออกแบบด้วย Semantic CSS Tokens ปรับขนาดตัวอักษรได้ 4 ระดับ (90%–130%) และเปิด-ปิดเสียงได้

---

## 🛠️ Developer Guide & Build Workflow

### โครงสร้างโปรเจกต์
```
pof/
├── index.html                        ← Primary HTML entrypoint (Modern EFB UI)
├── package.json                      ← Tailwind CLI + KaTeX vendor + build scripts
├── tailwind.config.js                ← Semantic theme tokens & xs breakpoint
├── css/
│   ├── input.css                     ← Source CSS (แก้ไขไฟล์นี้)
│   └── app.css                       ← Auto-compiled static CSS
├── vendor/katex/                     ← Local KaTeX CSS/JS/WOFF2 fonts
├── js/
│   ├── config.js, icons.js, utils.js, sound.js, storage.js, catalog.js
│   ├── components/                   ← toast.js, modals.js, pagination.js, question-card.js
│   ├── views/                        ← dashboard.js, exam.js, summary.js, history.js, search.js
│   └── app.js                        ← Slim orchestrator & event delegation
├── data/
│   ├── catalog.json                  ← Multi-section manifest (CAAT + CAE Oxford)
│   ├── subjects/*.json               ← CAAT question banks (Immutable)
│   └── cae_oxford/                   ← CAE Oxford banks & figure assets/
├── scripts/
│   ├── validate_banks.js             ← Universal catalog & schema validator
│   ├── extract_cae_oxford_pdf.py     ← ATPL CAE Oxford PDF -> Schema v2 CLI
│   └── sync_vendor.js                ← Syncs KaTeX from node_modules
├── build_html.js                     ← Builds 100% offline PoF-QuestionBank-website.html
└── PoF-QuestionBank-website.html     ← Auto-generated offline bundle
```

### คำสั่ง Build มาตรฐาน
```powershell
npm install         # ติดตั้ง devDependencies (ครั้งแรกเท่านั้น)
npm run validate    # ตรวจสอบความถูกต้องของทุกคลังข้อสอบและรูปภาพ
npm run build       # validate + sync KaTeX + compile CSS + build offline HTML
```

### การเพิ่มข้อสอบ ATPL CAE Oxford จากไฟล์ PDF ในอนาคต
1. วางไฟล์ PDF ใน `./pdf/` (ถูก ignore จาก Git)
2. รันสคริปต์ Extract:
   ```powershell
   python scripts/extract_cae_oxford_pdf.py --pdf ./pdf/CAE_Oxford_081_PoF.pdf --subject pof --code 081 --book "CAE Oxford ATPL - Principles of Flight" --update-catalog
   ```
3. ตรวจสอบไฟล์ `data/cae_oxford/<subject>_figures_todo.json` แล้วนำรูป Figure (ถ้ามี) วางใน `data/cae_oxford/assets/<subject>/`
4. รัน `npm run build` แล้ว commit + push ขึ้น GitHub Pages ได้เลย

---

## App Version
Current: **v3.0.0** — ดูรายละเอียดค่าคอนฟิกที่ `js/config.js`
