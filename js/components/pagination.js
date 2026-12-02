/**
 * js/components/pagination.js
 * Shared accessible pagination bar renderer using data-page attributes for clean delegation.
 */

(function (global) {
  'use strict';

  function renderHtml(currentPage, totalPages, actionName) {
    if (totalPages <= 1) return '';
    const isFirst = currentPage <= 1;
    const isLast = currentPage >= totalPages;

    const pagesToShow = [];
    if (totalPages <= 7) {
      for (let p = 1; p <= totalPages; p++) pagesToShow.push(p);
    } else {
      pagesToShow.push(1);
      if (currentPage > 3) pagesToShow.push('...');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let p = start; p <= end; p++) pagesToShow.push(p);
      if (currentPage < totalPages - 2) pagesToShow.push('...');
      pagesToShow.push(totalPages);
    }

    const pageBtns = pagesToShow
      .map((item) => {
        if (item === '...') {
          return '<span class="px-1.5 text-ink-muted select-none">…</span>';
        }
        const active = item === currentPage;
        return `<button type="button" data-action="${actionName}" data-page="${item}" data-active="${active}" class="chip-btn w-8 h-8 rounded-lg font-mono text-xs flex items-center justify-center" aria-current="${active ? 'page' : 'false'}">${item}</button>`;
      })
      .join('');

    return `
      <div class="flex flex-wrap items-center justify-between gap-3 pt-2 font-mono text-xs">
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" data-action="${actionName}" data-page="${currentPage - 1}" ${isFirst ? 'disabled' : ''} class="btn-surface px-2.5 py-1.5 rounded-lg flex items-center gap-1">
            <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
            <span>ก่อนหน้า</span>
          </button>
          ${pageBtns}
          <button type="button" data-action="${actionName}" data-page="${currentPage + 1}" ${isLast ? 'disabled' : ''} class="btn-surface px-2.5 py-1.5 rounded-lg flex items-center gap-1">
            <span>ถัดไป</span>
            <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
        <div class="text-ink-muted text-[11px] tabular-nums">
          หน้า <strong class="text-ink">${currentPage}</strong> / ${totalPages}
        </div>
      </div>
    `;
  }

  global.QuizPagination = { renderHtml };
})(window);
