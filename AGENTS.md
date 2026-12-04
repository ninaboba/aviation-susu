# AGENTS.md — AI Agent Guide for CATC / ATPL Aviation MCQ App

> **Read this file first before making any changes.**
> This document describes the project architecture, source-of-truth rules, multi-section bank system (CAAT & ATPL CAE Oxford), and build workflow.

---

## Project Overview

A multi-section, multi-subject CAAT/EASA & ATPL CAE Oxford aviation exam practice web app hosted on GitHub Pages with a **100% self-contained offline single-file HTML bundle** (`PoF-QuestionBank-website.html`).

### Question Bank Sections (`data/catalog.json` — 18 ready banks, `8,052` total questions)

1. **`caat` — CAAT / CATC Question Bank** (`storagePrefix: ""` — preserves all legacy keys; 5 ready = `977` Qs + 8 `coming_soon` entries):
   - **Subject 010** – Air Law, 200 questions
   - **Subject 031** – Mass & Balance, 106 questions
   - **Subject 040** – Human Performance & Limitations, 271 questions
   - **Subject 050** – Meteorology, 200 questions
   - **Subject 081** – Principles of Flight (Aeroplanes), 200 questions
   - *Coming soon (`0` Qs):* `021`, `022`, `032`, `033`, `061`, `062`, `070`, `090`
2. **`cae_oxford` — ATPL CAE Oxford Textbook Bank** (`storagePrefix: "cae_oxford__"` — all 13 ATPL subjects `ready` = `7,075` questions):
   - **010** Air Law (`757`), **021** AGK Electrics & Powerplant (`1,056`), **022** Instrumentation (`613`), **031** Mass & Balance (`175`), **032** Performance (`578`), **033** Flight Planning (`365`), **040** Human Performance (`831`), **050** Meteorology (`1,078`), **061** General Navigation (`191`), **062** Radio Navigation (`505`), **070** Operational Procedures (`254`), **081** Principles of Flight (`612`), **090** Communications (`60`)
   - Thai/English Quick Take (`explanation_quick`) + Detailed (`explanation`) coverage: **100% across all 13 ATPL subjects (`7,075 / 7,075` Qs; `8,052 / 8,052` total across all 18 ready banks)** — Phase 1 (`050`, `010`, `032`, `062`) & Phase C (`021`, `022`, `031`, `033`, `040`, `061`, `070`, `081`, `090`).

---

## Architecture & Directory Structure

```
pof/
├── index.html                        ← Primary HTML entrypoint (Modern EFB UI)
├── package.json                      ← Tailwind CSS v3 CLI + KaTeX vendor + build scripts
├── tailwind.config.js                ← Semantic color tokens, darkMode: 'class', xs breakpoint
├── css/
│   ├── input.css                     ← Source Tailwind + Semantic CSS Design Tokens (EDIT THIS)
│   └── app.css                       ← Auto-compiled minified CSS (do NOT edit directly)
├── vendor/
│   └── katex/                        ← Local vendored KaTeX CSS/JS/WOFF2 fonts (synced from node_modules)
├── js/
│   ├── config.js                     ← Version, pass mark, pagination & donation constants
│   ├── icons.js                      ← Self-contained inline SVG icon registry (zero CDN)
│   ├── utils.js                      ← escapeHtml, shuffle, debounce, highlightText, KaTeX, confetti
│   ├── storage.js                    ← Cached & namespaced localStorage layer (bankKey isolation)
│   ├── sound.js                      ← Web Audio API tactile sound effects
│   ├── catalog.js                    ← Multi-section catalog loader & Schema v1/v2 normalizer
│   ├── components/
│   │   ├── toast.js                  ← Non-blocking toast notifications
│   │   ├── modals.js                 ← Unified ModalManager, Confirm Dialog & Image Lightbox
│   │   ├── pagination.js             ← Shared pagination bar
│   │   └── question-card.js          ← Shared Review / History Detail / Search question card
│   ├── views/
│   │   ├── dashboard.js              ← Section Switcher, Subject Deck, Configurator & Sticky Launch
│   │   ├── exam.js                   ← Exam Studio, Instant Reveal, Countdown Timer, Palette & Figures
│   │   ├── summary.js                ← SVG Ring Score Gauge, Topic Mastery & Paginated Review
│   │   ├── history.js                ← History List, Trend Chart & Attempt Detail
│   │   └── search.js                 ← Spotlight Search Modal (Ctrl+K) & Mobile Q-Search Sheet
│   └── app.js                        ← Slim orchestrator, event delegation, shortcuts & swipe gestures
├── data/
│   ├── catalog.json                  ← Unified Multi-Section & Multi-Bank manifest (Source of Truth)
│   ├── subjects.json                 ← Legacy CAAT manifest (kept for backward compatibility)
│   ├── subjects/                     ← Immutable CAAT question banks (DO NOT ALTER)
│   └── cae_oxford/                   ← 13 ATPL CAE Oxford PDF-extracted banks + assets/
├── docs/
│   ├── Quick_Start_Guide.html        ← 1-Page Printable Quick Start Infographic
│   └── Quick_Start_Guide.png         ← 1-Page Visual Quick Start Infographic
├── scripts/
│   ├── validate_banks.js             ← Universal catalog & schema validator (`npm run validate`)
│   ├── extract_cae_oxford_pdf.py     ← ATPL CAE Oxford PDF -> Schema v2 extractor CLI
│   ├── import_all_cae_oxford.py      ← Batch PDF importer for all 13 ATPL subjects
│   ├── merge_explanations.py         ← Split/merge/KaTeX validator for bank explanations
│   ├── sync_vendor.js                ← Syncs vendor/katex/ from node_modules
│   ├── parse_pdf_questions.py        ← Legacy CAAT Study Edition PDF parser
│   └── archive/                      ← Historical one-off generation scripts
├── build_html.js                     ← Produces 100% offline PoF-QuestionBank-website.html (`--section caat|cae_oxford|all`)
├── PoF-QuestionBank-website.html     ← Auto-generated offline bundle (do NOT edit directly)
└── AGENTS.md                         ← AI instructions & architecture reference
```

---

## Source of Truth & Editing Workflow

| Task | File to Edit |
|------|--------------|
| **HTML / Layout changes** | `index.html` |
| **CSS / Theme tokens** | `css/input.css` + `tailwind.config.js` (then run `npm run build:css`) |
| **Quiz logic / UI modules** | `js/app.js`, `js/views/*`, `js/components/*`, `js/catalog.js` |
| **Storage / persistence** | `js/storage.js` |
| **Sections & Subject metadata** | `data/catalog.json` |
| **Validate + Compile CSS + Offline bundle** | Run `npm run build` |

### Critical Rules

1. **`index.html` is the primary web entrypoint** — it loads compiled `css/app.css`, vendored `vendor/katex/`, and modular `js/**/*.js` scripts with zero runtime JS/CSS CDN dependencies.
2. **`css/app.css` and `PoF-QuestionBank-website.html` are AUTO-GENERATED** — never edit them directly.
3. **`build_html.js` only produces `PoF-QuestionBank-website.html`** — it never overwrites or alters `index.html`.
4. **INTERNAL EXAM BANK IMMUTABILITY RULE**: The questions and choice options in `data/subjects/*.json` are internal exam data. Never alter, rewrite, or normalize choice texts or answers in these files.
5. **After any changes to `index.html`, `css/input.css`, `js/`, or `data/`, run `npm run build`** to validate banks, recompile `css/app.css`, and keep `PoF-QuestionBank-website.html` synced.

---

## Key Element IDs

| ID | Purpose |
|----|---------|
| `viewSetup` | Dashboard / setup workbench view |
| `viewExam` | Active quiz / exam studio view |
| `viewSummary` | Quiz results & analytics view |
| `sectionSwitcherTabs` | Top-level Section switcher (`CAAT Bank` vs `ATPL CAE Oxford`) |
| `headerSubjectSelect` | Compact subject selector dropdown in header |
| `dashboardSubjectSelect` | Mobile subject selector dropdown on dashboard |
| `subjectCardsDeck` | Visual subject deck cards |
| `heroSubjectTitle` | Active subject heading |
| `heroBankTotal` | Total questions in active bank |
| `heroAvgScore` | Average user score (opens History modal) |
| `explanationBox` | Study Mode Instant-Reveal explanation drawer |
| `btnNextQ` | Desktop footer Next question button |
| `btnNextQBottom` | In-explanation Next question button |
| `headerOverflowBtn` | `⋯` utilities menu button (`aria-expanded` synced) |
| `headerOverflowDropdown` | Overflow popover (Font Size, Sound, Mistakes, Bookmarks, History, Q-Search) |
| `headerMenuDot` | Red notification dot on `⋯` when `mistakes.size > 0` |
| `headerMistakeCount` | Mistake count badge |
| `headerBookmarkCount` | Bookmark count badge |
| `soundToggleBtn` / `soundIcon` | Audio toggle button |
| `modalImageLightbox` | Zoomable Lightbox modal for textbook figures/diagrams |

---

## Question Data Schema v2

```json
{
  "id": "081-CH01-Q01",
  "topic": "CH01",
  "topicName": "Definitions & Basic Concepts",
  "question": "Which SI unit is used for density?",
  "options": ["kg/m³", "N", "Pa", "W/m²"],
  "correct": "kg/m³",
  "answer": 0,
  "LO": "081 01 01 01",
  "difficulty": "Easy",
  "cognitive": "KNOW",
  "verb": "Identify",
  "explanation": "Density is mass per unit volume, $\\rho = \\frac{m}{V}$.",
  "explanation_quick": "Density = Mass / Volume (kg/m³)",
  "source": {
    "book": "CAE Oxford ATPL - Principles of Flight",
    "chapter": 1,
    "page": 24,
    "questionNumber": "1.1"
  },
  "images": [
    {
      "src": "./data/cae_oxford/assets/pof/ch01_fig01.png",
      "caption": "Figure 1.1",
      "alt": "Diagram description"
    }
  ]
}
```
*(Optional fields `LO`, `difficulty`, `cognitive`, `verb`, `explanation`, `explanation_quick`, `source`, and `images` degrade gracefully in the UI when omitted.)*

---

## Build & Git Workflow

```bash
npm install          # first time only (installs Tailwind CLI + KaTeX)
npm run build        # validate banks + sync KaTeX + compile css/app.css + build offline HTML
git add -A
git commit -m "feat/fix: ..."
git push
```
