/**
 * scripts/validate_banks.js
 * Universal validator for all Sections & Question Banks in data/catalog.json.
 * Checks schema integrity, answer consistency, asset existence, and manifest counts.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'data', 'catalog.json');

if (!fs.existsSync(CATALOG_PATH)) {
  console.error('ERROR: data/catalog.json not found.');
  process.exit(1);
}

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
if (!catalog || !Array.isArray(catalog.sections)) {
  console.error('ERROR: Invalid catalog.json structure (missing sections array).');
  process.exit(1);
}

let totalErrors = 0;
let totalWarnings = 0;
let totalReadyBanks = 0;
let totalQuestions = 0;

console.log('=== Aviation MCQ Catalog & Question Bank Validator ===\n');

for (const section of catalog.sections) {
  console.log(`Section [${section.id}] — ${section.name}`);
  if (!Array.isArray(section.banks)) {
    console.error(`  ERROR: Section "${section.id}" is missing banks array.`);
    totalErrors++;
    continue;
  }

  const seenSubjectKeys = new Set();

  for (const bank of section.banks) {
    if (seenSubjectKeys.has(bank.subjectKey)) {
      console.error(`  ERROR: Duplicate subjectKey "${bank.subjectKey}" in section "${section.id}".`);
      totalErrors++;
    }
    seenSubjectKeys.add(bank.subjectKey);

    if (bank.status !== 'ready') {
      console.log(`  - [${bank.code}] ${bank.subjectKey}: status=${bank.status} (skipped)`);
      continue;
    }

    totalReadyBanks++;
    const filePath = path.resolve(ROOT, bank.file);
    if (!fs.existsSync(filePath)) {
      console.error(`  ERROR: [${bank.code}] ${bank.subjectKey} file missing: ${bank.file}`);
      totalErrors++;
      continue;
    }

    let questions;
    try {
      questions = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      console.error(`  ERROR: [${bank.code}] Failed to parse JSON (${bank.file}): ${err.message}`);
      totalErrors++;
      continue;
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      console.error(`  ERROR: [${bank.code}] ${bank.file} must contain a non-empty array.`);
      totalErrors++;
      continue;
    }

    totalQuestions += questions.length;

    const bankErrors = [];
    const bankWarnings = [];
    const ids = new Set();
    let withLO = 0;
    let withExp = 0;
    let withQuick = 0;
    let withImages = 0;
    let withSource = 0;

    if (bank.questionCount !== questions.length) {
      bankErrors.push(`catalog.json questionCount=${bank.questionCount} does not match actual count=${questions.length}`);
    }

    questions.forEach((q, idx) => {
      const label = `Q#${idx + 1} (id=${q && q.id})`;

      if (q === null || typeof q !== 'object') {
        bankErrors.push(`${label}: entry is not an object`);
        return;
      }

      if (q.id === undefined || q.id === null || String(q.id).trim() === '') {
        bankErrors.push(`${label}: missing id`);
      } else {
        const idStr = String(q.id);
        if (ids.has(idStr)) {
          bankErrors.push(`${label}: duplicate id "${idStr}"`);
        }
        ids.add(idStr);
      }

      if (!q.question || typeof q.question !== 'string' || !q.question.trim()) {
        bankErrors.push(`${label}: missing or empty question text`);
      }

      if (!Array.isArray(q.options) || q.options.length < 2) {
        bankErrors.push(`${label}: options must be an array with at least 2 items`);
      } else {
        q.options.forEach((opt, oi) => {
          if (typeof opt !== 'string' || !opt.trim()) {
            bankErrors.push(`${label}: option[${oi}] is empty or non-string`);
          }
        });
      }

      const hasAnswerIdx = typeof q.answer === 'number' && Number.isInteger(q.answer);
      if (hasAnswerIdx) {
        if (!Array.isArray(q.options) || q.answer < 0 || q.answer >= q.options.length) {
          bankErrors.push(`${label}: answer index ${q.answer} out of bounds`);
        } else if (q.correct !== undefined && q.options[q.answer] !== q.correct) {
          bankErrors.push(`${label}: correct="${q.correct}" does not match options[${q.answer}]="${q.options[q.answer]}"`);
        }
      } else if (!q.correct || (Array.isArray(q.options) && !q.options.includes(q.correct))) {
        bankErrors.push(`${label}: neither valid answer index nor matching correct text provided`);
      }

      if (!q.topic || typeof q.topic !== 'string') {
        bankErrors.push(`${label}: missing topic`);
      }

      if (q.LO && String(q.LO).trim()) withLO++;
      if (q.explanation && String(q.explanation).trim()) withExp++;
      if (q.explanation_quick && String(q.explanation_quick).trim()) withQuick++;
      if (q.source && typeof q.source === 'object') withSource++;

      const images = Array.isArray(q.images) ? q.images : (q.image ? [q.image] : []);
      if (images.length > 0) {
        withImages++;
        images.forEach((img, ii) => {
          const src = typeof img === 'string' ? img : (img && img.src);
          if (!src) {
            bankErrors.push(`${label}: image[${ii}] missing src`);
            return;
          }
          if (!/^data:|^https?:\/\//i.test(src)) {
            const imgPath = path.resolve(ROOT, src);
            if (!fs.existsSync(imgPath)) {
              bankErrors.push(`${label}: image asset not found on disk: ${src}`);
            } else {
              const kb = fs.statSync(imgPath).size / 1024;
              if (kb > 500) {
                bankWarnings.push(`${label}: image ${src} is ${kb.toFixed(0)} KB (> 500 KB; consider compressing)`);
              }
            }
          }
        });
      }
    });

    totalErrors += bankErrors.length;
    totalWarnings += bankWarnings.length;

    const statusIcon = bankErrors.length === 0 ? 'PASS' : 'FAIL';
    console.log(
      `  [${statusIcon}] [${bank.code}] ${bank.subjectKey}: ${questions.length} Qs ` +
      `(LO:${withLO}, Exp:${withExp}, Quick:${withQuick}, Src:${withSource}, Fig:${withImages})`
    );

    if (bankErrors.length > 0) {
      bankErrors.slice(0, 10).forEach(e => console.error(`      ERROR: ${e}`));
      if (bankErrors.length > 10) {
        console.error(`      ... and ${bankErrors.length - 10} more errors`);
      }
    }
    if (bankWarnings.length > 0) {
      bankWarnings.slice(0, 5).forEach(w => console.warn(`      WARN: ${w}`));
    }
  }
  console.log('');
}

console.log(`Summary: ${totalReadyBanks} ready bank(s), ${totalQuestions} total questions, ${totalErrors} error(s), ${totalWarnings} warning(s).`);

if (totalErrors > 0) {
  process.exit(1);
}
