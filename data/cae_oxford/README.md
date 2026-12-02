# ATPL CAE Oxford Question Banks (`data/cae_oxford/`)

Directory for future MCQ banks extracted from **ATPL CAE Oxford** textbook PDFs.

## Question Schema v2

All fields below are supported natively by the application. Missing optional fields (`LO`, `difficulty`, `cognitive`, `explanation_quick`, `explanation`) degrade gracefully in the UI.

```json
{
  "id": "081-CH01-Q01",
  "topic": "CH01",
  "topicName": "Definitions & Basic Concepts",
  "question": "Refer to Figure 1.2. At constant IAS, as altitude increases:",
  "options": [
    "TAS decreases",
    "TAS increases",
    "TAS remains constant",
    "Dynamic pressure increases"
  ],
  "answer": 1,
  "correct": "TAS increases",
  "explanation": "",
  "explanation_quick": "",
  "source": {
    "book": "CAE Oxford ATPL - Principles of Flight",
    "edition": "4th Edition",
    "chapter": 1,
    "chapterTitle": "Definitions & Basic Concepts",
    "page": 24,
    "questionNumber": "1.1"
  },
  "images": [
    {
      "src": "./data/cae_oxford/assets/pof/ch01_fig02.png",
      "caption": "Figure 1.2 — Airspeed vs Altitude",
      "alt": "Graph showing TAS increasing with altitude at constant IAS"
    }
  ]
}
```

## Importing a New PDF Subject Bank

1. Place your source PDF inside `./pdf/` (git-ignored).
2. Run the extractor:
   ```powershell
   python scripts/extract_cae_oxford_pdf.py --pdf ./pdf/CAE_Oxford_081_PoF.pdf --subject pof --code 081 --book "CAE Oxford ATPL - Principles of Flight" --update-catalog
   ```
3. Check the generated `data/cae_oxford/<subject>_figures_todo.json` report and export any referenced diagram images into `data/cae_oxford/assets/<subject>/` (keep images compressed under 300 KB PNG/WebP so the offline HTML bundle remains fast).
4. Validate and rebuild:
   ```powershell
   npm run build
   ```
