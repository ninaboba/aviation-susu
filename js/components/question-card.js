/**
 * js/components/question-card.js
 * Unified Question Card renderer shared across:
 *   1. Summary Review List
 *   2. Exam History Attempt Detail
 *   3. Full Question Bank Search Results
 *
 * Guarantees consistent escapeHtml safety, KaTeX math rendering, graceful optional badges
 * (CAAT LO vs ATPL CAE Oxford textbook source), and click-to-zoom figure thumbnails.
 */

(function (global) {
  'use strict';

  function formatSourceBadge(source) {
    if (!source || typeof source !== 'object') return '';
    const parts = [];
    if (source.chapter !== undefined && source.chapter !== null && source.chapter !== '') {
      parts.push(`Ch.${source.chapter}`);
    }
    if (source.page) {
      parts.push(`p.${source.page}`);
    }
    if (source.questionNumber) {
      parts.push(`Q${source.questionNumber}`);
    }
    if (parts.length === 0 && source.book) {
      parts.push(source.book);
    }
    if (parts.length === 0) return '';
    const esc = global.QuizUtils.escapeHtml;
    return `<span class="px-2 py-0.5 rounded-md status-accent text-[10px] font-mono font-semibold inline-flex items-center gap-1" title="${esc(source.book || '')}">
      <i data-lucide="book-open" class="w-3 h-3"></i>
      <span>${esc(parts.join(' · '))}</span>
    </span>`;
  }

  function renderFiguresStrip(images) {
    if (!Array.isArray(images) || images.length === 0) return '';
    const esc = global.QuizUtils.escapeHtml;
    const cards = images
      .map((img) => {
        const src = esc(img.src);
        const cap = esc(img.caption || '');
        const alt = esc(img.alt || img.caption || 'Figure');
        return `
          <button type="button" data-action="open-lightbox" data-src="${src}" data-caption="${cap}" data-alt="${alt}"
            class="question-figure-card text-left group w-full sm:w-56 shrink-0">
            <div class="relative p-2 flex items-center justify-center bg-white h-32">
              <img src="${src}" alt="${alt}" loading="lazy" class="max-h-28 max-w-full object-contain">
              <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-mono flex items-center gap-1 opacity-85 group-hover:opacity-100">
                <i data-lucide="zoom-in" class="w-3 h-3"></i>
                <span>ขยาย</span>
              </span>
            </div>
            ${cap ? `<div class="question-figure-caption px-2.5 py-1.5 text-[11px] truncate">${cap}</div>` : ''}
          </button>
        `;
      })
      .join('');
    return `<div class="flex flex-wrap gap-2.5">${cards}</div>`;
  }

  /**
   * Render a question review/search card.
   * @param {Object} params
   *   - question: normalized question object
   *   - mode: 'review' | 'history' | 'search'
   *   - indexNumber: optional 1-based session number
   *   - userAns: optional user selected option string
   *   - isCorrect: optional boolean
   *   - isBookmarked: boolean
   *   - isMistake: boolean
   *   - mistakeCount: number
   *   - query: optional highlight query (for search mode)
   *   - bookmarkAction: data-action string (e.g. 'toggle-bookmark-search' | 'toggle-bookmark-history')
   */
  function renderCard(params) {
    const U = global.QuizUtils;
    const esc = U.escapeHtml;
    const q = params.question;
    const mode = params.mode || 'review';
    const query = params.query || '';
    const isSearch = mode === 'search';
    const isCorrect = Boolean(params.isCorrect);
    const isBookmarked = Boolean(params.isBookmarked);
    const mistakeCount = params.mistakeCount || 0;
    const qIdAttr = esc(q.idKey || String(q.id));

    const borderTone = isSearch
      ? 'border-line'
      : isCorrect
        ? 'border-emerald-500/35'
        : 'border-rose-500/35';

    // Top metadata pills
    const idLabel = params.indexNumber
      ? `#${params.indexNumber} · ID ${esc(q.id)}`
      : `ID #${esc(q.id)}`;

    const diffBadge = q.difficulty
      ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${
          q.difficulty === 'Easy' ? 'status-ok' : q.difficulty === 'Medium' ? 'status-warn' : 'status-err'
        }">${esc(q.difficulty)}</span>`
      : '';

    const loBadge = q.LO
      ? `<span class="px-2 py-0.5 rounded-md status-info text-[10px] font-mono font-medium">LO: ${esc(q.LO)}</span>`
      : '';

    const sourceBadge = formatSourceBadge(q.source);

    const mistakeBadge = mistakeCount > 0
      ? `<span class="px-2 py-0.5 rounded-md status-err text-[10px] font-mono font-bold" title="เคยตอบข้อนี้ผิด ${mistakeCount} ครั้ง">ผิดสะสม ${mistakeCount}x</span>`
      : (params.isMistake ? '<span class="px-2 py-0.5 rounded-md status-err text-[10px] font-mono font-bold">Mistake Bank</span>' : '');

    // Right side status / flag control
    let rightControls = '';
    if (params.bookmarkAction) {
      rightControls += `
        <button type="button" data-action="${esc(params.bookmarkAction)}" data-qid="${qIdAttr}"
          class="px-2 py-1 rounded-lg border text-[11px] font-mono inline-flex items-center gap-1 transition ${
            isBookmarked ? 'status-warn font-bold' : 'btn-surface'
          }" title="${isBookmarked ? 'นำบุ๊กมาร์กออก' : 'บุ๊กมาร์กข้อนี้'}">
          <i data-lucide="bookmark" class="w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}"></i>
          <span>${isBookmarked ? 'Flagged' : 'Flag'}</span>
        </button>`;
    } else if (isBookmarked) {
      rightControls += `<span class="px-2 py-0.5 rounded-md status-warn text-[10px] font-mono font-semibold inline-flex items-center gap-1"><i data-lucide="bookmark" class="w-3 h-3 fill-current"></i><span>Flagged</span></span>`;
    }

    if (!isSearch) {
      const verdictText = isCorrect ? 'CORRECT' : (params.userAns ? 'INCORRECT' : 'SKIPPED');
      rightControls += `<span class="px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold ${isCorrect ? 'status-ok' : 'status-err'}">${verdictText}</span>`;
    }

    // Question stem
    const stemHtml = query ? U.highlightText(q.question, query, 2) : esc(q.question);

    // Options / Answers body
    let bodyHtml = '';
    if (isSearch) {
      const opts = (q.options || [])
        .map((opt, idx) => {
          const correct = opt === q.correct;
          return `
            <div class="p-2.5 rounded-xl border flex items-start gap-2.5 reading-option ${correct ? 'status-ok font-semibold' : 'efb-card text-ink-secondary'}">
              <span class="w-6 h-6 rounded-md font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                correct ? 'bg-emerald-600 text-white' : 'bg-muted text-ink-muted'
              }">${U.optionLetter(idx)}</span>
              <div class="min-w-0 flex-1">
                <span>${U.highlightText(opt, query, 2)}</span>
                ${correct ? '<span class="ml-1.5 text-[10px] font-mono font-bold uppercase">✓ เฉลย</span>' : ''}
              </div>
            </div>`;
        })
        .join('');
      bodyHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${opts}</div>`;
    } else {
      const userAnsHtml = params.userAns
        ? esc(params.userAns)
        : '<em class="opacity-75">ไม่ได้เลือกคำตอบ (Skipped)</em>';
      bodyHtml = `
        <div class="space-y-2 reading-option">
          <div class="p-3 rounded-xl flex items-start gap-2.5 ${isCorrect ? 'status-ok' : 'status-err'}">
            <i data-lucide="${isCorrect ? 'check-circle' : 'x-circle'}" class="w-4 h-4 mt-0.5 shrink-0"></i>
            <div class="min-w-0"><span class="font-bold">คำตอบที่เลือก:</span> ${userAnsHtml}</div>
          </div>
          ${!isCorrect ? `
            <div class="p-3 rounded-xl flex items-start gap-2.5 status-ok">
              <i data-lucide="check-circle-2" class="w-4 h-4 mt-0.5 shrink-0"></i>
              <div class="min-w-0"><span class="font-bold">เฉลยที่ถูกต้อง:</span> ${esc(q.correct)}</div>
            </div>
          ` : ''}
        </div>`;
    }

    // Explanation panel (gracefully handles missing quick tip / missing explanation for raw PDF imports)
    let expHtml = '';
    if (q.explanation_quick || q.explanation) {
      const quickBlock = q.explanation_quick
        ? `
          <div class="p-2.5 rounded-lg status-accent flex items-start gap-2 reading-explanation">
            <i data-lucide="zap" class="w-3.5 h-3.5 mt-0.5 shrink-0"></i>
            <div class="min-w-0">
              <span class="font-mono font-bold text-[10px] uppercase tracking-wide mr-1">Quick Take:</span>
              <span data-math-raw="${esc(q.explanation_quick)}" data-math-query="${esc(query)}">${
                query ? U.formatExplanationHtml(q.explanation_quick, query) : esc(q.explanation_quick)
              }</span>
            </div>
          </div>`
        : '';

      const detailBlock = q.explanation
        ? `
          <div class="space-y-1">
            <div class="text-[11px] font-mono font-semibold text-accent-ink flex items-center gap-1.5">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              <span>คำอธิบายละเอียด</span>
            </div>
            <div class="reading-explanation text-ink-secondary whitespace-pre-line" data-math-raw="${esc(q.explanation)}" data-math-query="${esc(query)}">${
              query ? U.formatExplanationHtml(q.explanation, query) : esc(q.explanation)
            }</div>
          </div>`
        : '';

      expHtml = `<div class="p-3.5 rounded-xl efb-card space-y-2.5">${quickBlock}${detailBlock}</div>`;
    } else {
      expHtml = `
        <div class="px-3.5 py-2.5 rounded-xl efb-card text-xs text-ink-muted flex items-center gap-2">
          <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
          <span>ยังไม่มีคำอธิบายเพิ่มเติมสำหรับข้อนี้ (พร้อมเพิ่มเฉลยละเอียดในภายหลัง)</span>
        </div>`;
    }

    return `
      <article class="efb-panel rounded-2xl p-4 sm:p-5 border ${borderTone} space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-md bg-muted text-ink font-mono text-[11px] font-bold">${idLabel}</span>
            <span class="px-2 py-0.5 rounded-md efb-card text-ink-secondary font-mono text-[10px]">${esc(q.topic)}${isSearch && q.topicName ? ' · ' + esc(q.topicName) : ''}</span>
            ${loBadge}
            ${sourceBadge}
            ${diffBadge}
            ${mistakeBadge}
          </div>
          <div class="flex items-center gap-2 shrink-0">${rightControls}</div>
        </div>

        <h4 class="reading-prompt font-semibold text-ink">${stemHtml}</h4>

        ${renderFiguresStrip(q.images)}

        ${bodyHtml}

        ${expHtml}
      </article>
    `;
  }

  global.QuizQuestionCard = { renderCard, formatSourceBadge, renderFiguresStrip };
})(window);
