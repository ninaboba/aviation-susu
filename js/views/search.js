/**
 * js/views/search.js
 * Powers both:
 *  1. Full Bank Spotlight Search Modal (Ctrl+K) — debounced, per-subject suggested keywords,
 *     fixed regex highlighting, unified QuizQuestionCard & pagination
 *  2. Mobile Q-Search Quick Lookup Bottom Sheet — debounced, swipe-to-dismiss, Light/Dark parity
 */

(function (global) {
  'use strict';

  function populateTopicFilter(app) {
    const select = document.getElementById('searchFilterTopic');
    if (!select) return;
    const esc = global.QuizUtils.escapeHtml;
    select.innerHTML =
      '<option value="all">ทุกหมวด / All Topics</option>' +
      (app.topicMetadata || [])
        .map((t) => `<option value="${esc(t.code)}">${esc(t.code)} · ${esc(t.name)}</option>`)
        .join('');
  }

  function updateSearchPlaceholders(app) {
    const kws = (app.currentBank && app.currentBank.suggestedKeywords) || [];
    const sample = kws.slice(0, 3).join(', ') || 'density, stall, ICAO';
    const fullInput = document.getElementById('searchInputField');
    if (fullInput) fullInput.placeholder = `ค้นหาโจทย์ คำตอบ หรือคำอธิบาย เช่น "${sample}"... (ขั้นต่ำ 3 ตัวอักษร)`;
    const qInput = document.getElementById('qsearchInput');
    if (qInput) qInput.placeholder = `พิมพ์คำค้นหา เช่น ${sample}...`;
  }

  function executeFullSearch(app) {
    const U = global.QuizUtils;
    const esc = U.escapeHtml;

    const topicEl = document.getElementById('searchFilterTopic');
    const diffEl = document.getElementById('searchFilterDifficulty');
    app.searchTopic = (topicEl && topicEl.value) ? topicEl.value : 'all';
    app.searchDifficulty = (diffEl && diffEl.value) ? diffEl.value : 'all';

    const rawQ = (app.searchQuery || '').trim();
    const qLower = rawQ.toLowerCase();

    const countText = document.getElementById('searchResultsCountText');
    const actionBtns = document.getElementById('searchActionButtons');
    const container = document.getElementById('searchResultsContainer');
    const bottomBar = document.getElementById('searchPaginationBottom');
    if (!container) return;

    // Update scope tab states
    ['all', 'question', 'correct', 'explanation'].forEach((scope) => {
      const btn = document.getElementById('searchScopeTab_' + scope);
      if (btn) btn.setAttribute('data-active', String(app.searchScope === scope));
    });

    const minLen = global.QuizConfig.MIN_SEARCH_LENGTH;
    if (qLower.length < minLen) {
      if (actionBtns) {
        actionBtns.classList.add('hidden');
        actionBtns.classList.remove('flex');
      }
      if (bottomBar) {
        bottomBar.classList.add('hidden');
        bottomBar.innerHTML = '';
      }
      app.lastSearchResults = [];

      if (countText) {
        countText.innerHTML = qLower.length === 0
          ? `<span class="text-ink-muted">ค้นหาในคลังข้อสอบ ${app.questions.length} ข้อ (ขั้นต่ำ ${minLen} ตัวอักษร)</span>`
          : `<span class="text-amber-500 font-semibold">พิมพ์อย่างน้อย ${minLen} ตัวอักษร (${qLower.length}/${minLen})</span>`;
      }

      const keywords = (app.currentBank && Array.isArray(app.currentBank.suggestedKeywords) && app.currentBank.suggestedKeywords.length > 0)
        ? app.currentBank.suggestedKeywords
        : ['stall', 'ICAO', 'hypoxia', 'front', 'moment'];

      container.innerHTML = `
        <div class="p-6 rounded-2xl efb-card text-center space-y-4">
          <div class="w-11 h-11 mx-auto rounded-2xl status-accent flex items-center justify-center">
            <i data-lucide="sparkles" class="w-5 h-5"></i>
          </div>
          <div>
            <h4 class="text-sm font-bold text-ink">ค้นหาคำศัพท์ โจทย์ หรือประเด็นที่ต้องการทบทวน</h4>
            <p class="text-xs text-ink-muted mt-1">คำค้นหาแนะนำสำหรับวิชา ${esc(app.currentBank ? (app.currentBank.shortTitle || app.currentBank.title) : '')}</p>
          </div>
          <div class="flex flex-wrap gap-2 justify-center max-w-xl mx-auto">
            ${keywords
              .map((kw) => `<button type="button" data-action="suggested-search" data-keyword="${esc(kw)}" class="chip-btn px-2.5 py-1 rounded-lg font-mono text-xs">${esc(kw)}</button>`)
              .join('')}
          </div>
        </div>`;
      global.QuizIcons.render(container);
      return;
    }

    const results = app.questions.filter((q) => {
      if (app.searchTopic !== 'all' && q.topic !== app.searchTopic) return false;
      if (app.searchDifficulty !== 'all' && q.difficulty !== app.searchDifficulty) return false;

      const qText = (q.question || '').toLowerCase();
      const correctText = (q.correct || '').toLowerCase();
      const expText = ((q.explanation_quick || '') + ' ' + (q.explanation || '')).toLowerCase();
      const loText = (q.LO || '').toLowerCase();
      const topicNameText = (q.topicName || '').toLowerCase();
      const sourceText = q.source ? `${q.source.book || ''} ch.${q.source.chapter || ''} p.${q.source.page || ''}`.toLowerCase() : '';
      const optionsText = (q.options || []).join(' ').toLowerCase();

      if (app.searchScope === 'question') return qText.includes(qLower);
      if (app.searchScope === 'correct') return correctText.includes(qLower);
      if (app.searchScope === 'explanation') return expText.includes(qLower) || loText.includes(qLower) || sourceText.includes(qLower);

      return (
        qText.includes(qLower) ||
        correctText.includes(qLower) ||
        expText.includes(qLower) ||
        loText.includes(qLower) ||
        topicNameText.includes(qLower) ||
        sourceText.includes(qLower) ||
        optionsText.includes(qLower)
      );
    });

    app.lastSearchResults = results;

    if (results.length === 0) {
      if (countText) countText.innerHTML = `<span class="text-rose-500 font-semibold">ไม่พบข้อสอบที่ตรงกับ "${esc(rawQ)}"</span>`;
      if (actionBtns) {
        actionBtns.classList.add('hidden');
        actionBtns.classList.remove('flex');
      }
      if (bottomBar) {
        bottomBar.classList.add('hidden');
        bottomBar.innerHTML = '';
      }

      container.innerHTML = `
        <div class="p-8 rounded-2xl efb-card text-center space-y-3">
          <div class="w-11 h-11 mx-auto rounded-2xl bg-muted text-ink-muted flex items-center justify-center">
            <i data-lucide="search-x" class="w-5 h-5"></i>
          </div>
          <h4 class="text-sm font-bold text-ink">ไม่พบผลลัพธ์การค้นหา</h4>
          <p class="text-xs text-ink-muted max-w-md mx-auto">ลองปรับคำค้นหา ตรวจสอบตัวสะกด หรือเปลี่ยนขอบเขตเป็น All Fields</p>
          <button type="button" data-action="set-search-scope" data-scope="all" class="btn-surface px-3.5 py-1.5 rounded-lg text-xs font-mono">
            Reset Scope เป็น All Fields
          </button>
        </div>`;
      global.QuizIcons.render(container);
      return;
    }

    if (countText) {
      countText.innerHTML = `<span class="text-accent-ink font-bold font-mono">พบ ${results.length} ข้อ</span> <span class="text-ink-muted">จากทั้งหมด ${app.questions.length} ข้อ</span>`;
    }
    if (actionBtns) {
      actionBtns.classList.remove('hidden');
      actionBtns.classList.add('flex');
    }
    const studyCnt = document.getElementById('searchStudyCount');
    if (studyCnt) studyCnt.textContent = results.length;

    app.searchCurrentPage = 1;
    renderFullSearchPage(app, 1, false);
  }

  function renderFullSearchPage(app, page = 1, shouldScroll = false) {
    const container = document.getElementById('searchResultsContainer');
    const bottomBar = document.getElementById('searchPaginationBottom');
    if (!container) return;

    const rawQ = (app.searchQuery || '').trim();
    const total = app.lastSearchResults.length;
    const pageSize = global.QuizConfig.PAGE_SIZE;
    const totalPages = Math.ceil(total / pageSize) || 1;

    page = Math.max(1, Math.min(totalPages, page));
    app.searchCurrentPage = page;

    if (total === 0) {
      if (bottomBar) {
        bottomBar.classList.add('hidden');
        bottomBar.innerHTML = '';
      }
      return;
    }

    const startIdx = (page - 1) * pageSize;
    const paged = app.lastSearchResults.slice(startIdx, startIdx + pageSize);

    container.innerHTML = paged
      .map((q) =>
        global.QuizQuestionCard.renderCard({
          question: q,
          mode: 'search',
          query: rawQ,
          isBookmarked: app.bookmarks.has(q.idKey),
          isMistake: app.mistakes.has(q.idKey),
          mistakeCount: global.QuizStorage.getMistakeCount(app.bankKey, q.id),
          bookmarkAction: 'toggle-bookmark-search'
        })
      )
      .join('');

    global.QuizIcons.render(container);

    if (total > pageSize && bottomBar) {
      bottomBar.innerHTML = global.QuizPagination.renderHtml(page, totalPages, 'search-page');
      bottomBar.classList.remove('hidden');
      global.QuizIcons.render(bottomBar);
    } else if (bottomBar) {
      bottomBar.classList.add('hidden');
      bottomBar.innerHTML = '';
    }

    if (shouldScroll) {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /* ========================================================================
     Q-SEARCH: MOBILE QUICK ANSWER LOOKUP BOTTOM SHEET
     ======================================================================== */
  function renderQSearchEmpty() {
    const container = document.getElementById('qsearchResults');
    const countEl = document.getElementById('qsearchCount');
    if (countEl) {
      countEl.textContent = '';
      countEl.classList.add('hidden');
    }
    if (!container) return;
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center py-8 text-center space-y-2 text-ink-muted">
        <div class="w-11 h-11 rounded-2xl status-accent flex items-center justify-center">
          <i data-lucide="zap" class="w-5 h-5"></i>
        </div>
        <p class="text-sm font-semibold text-ink">พิมพ์คำ เห็นคำตอบทันที</p>
        <p class="text-xs max-w-xs">ค้นหาด่วนจากโจทย์และเฉลยที่ถูกต้อง (ขั้นต่ำ 2 ตัวอักษร)</p>
      </div>`;
    global.QuizIcons.render(container);
  }

  function executeQSearch(app, query) {
    const U = global.QuizUtils;
    const esc = U.escapeHtml;
    const container = document.getElementById('qsearchResults');
    const countEl = document.getElementById('qsearchCount');
    if (!container) return;

    const q = (query || '').trim();
    const qLower = q.toLowerCase();

    if (qLower.length < global.QuizConfig.MIN_QSEARCH_LENGTH) {
      renderQSearchEmpty();
      return;
    }

    const results = app.questions
      .filter((item) => {
        const qText = (item.question || '').toLowerCase();
        const correct = (item.correct || '').toLowerCase();
        return qText.includes(qLower) || correct.includes(qLower);
      })
      .slice(0, global.QuizConfig.QSEARCH_MAX_RESULTS);

    if (countEl) {
      countEl.textContent = results.length ? `${results.length} ผล` : '';
      countEl.classList.toggle('hidden', results.length === 0);
    }

    if (results.length === 0) {
      container.innerHTML = `
        <div class="py-10 text-center space-y-2 text-ink-muted">
          <i data-lucide="search-x" class="w-5 h-5 mx-auto opacity-60"></i>
          <p class="text-sm">ไม่พบคำว่า "<strong class="text-ink">${esc(q)}</strong>"</p>
          <p class="text-xs">ลองใช้คำค้นหาภาษาอังกฤษสั้นๆ</p>
        </div>`;
      global.QuizIcons.render(container);
      return;
    }

    container.innerHTML = results
      .map((item) => {
        const topicLabel = item.topicName && item.topicName !== item.topic
          ? `${item.topic} · ${item.topicName}`
          : item.topic;
        const figChip = item.images && item.images.length
          ? `<button type="button" data-action="open-lightbox" data-src="${esc(item.images[0].src)}" data-caption="${esc(item.images[0].caption || '')}" class="px-1.5 py-0.5 rounded status-info text-[10px] font-mono inline-flex items-center gap-1"><i data-lucide="image" class="w-3 h-3"></i><span>Fig</span></button>`
          : '';

        return `
          <div class="rounded-xl efb-card p-3 space-y-2">
            <div class="flex items-center justify-between gap-2 text-[10px] font-mono text-ink-muted">
              <span class="font-bold text-ink">#${esc(item.id)}</span>
              <span class="flex-1 truncate">${esc(topicLabel)}</span>
              ${figChip}
            </div>
            <p class="text-xs text-ink leading-relaxed">${U.highlightText(item.question, q, 2)}</p>
            <div class="flex items-start gap-2 rounded-lg px-2.5 py-2 status-ok">
              <i data-lucide="check-circle" class="w-4 h-4 shrink-0 mt-0.5"></i>
              <p class="text-xs font-bold leading-snug">${U.highlightText(item.correct, q, 2)}</p>
            </div>
            ${item.explanation_quick ? `<p class="text-[11px] text-ink-muted leading-relaxed pl-2 border-l-2 border-accent-border">${U.highlightText(item.explanation_quick, q, 2)}</p>` : ''}
          </div>`;
      })
      .join('');

    global.QuizIcons.render(container);
  }

  function setupQSearchSwipe(app) {
    const panel = document.getElementById('qsearchPanel');
    const handle = document.getElementById('qsearchDragHandle');
    if (!panel || panel._qsSwipeReady) return;
    panel._qsSwipeReady = true;

    let startY = 0;
    let dragging = false;
    const dragTarget = handle || panel;

    dragTarget.addEventListener('touchstart', (e) => {
      startY = e.touches[0].clientY;
      dragging = true;
    }, { passive: true });

    dragTarget.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0) {
        panel.style.transition = 'none';
        panel.style.transform = `translateY(${dy}px)`;
      }
    }, { passive: true });

    dragTarget.addEventListener('touchend', (e) => {
      if (!dragging) return;
      dragging = false;
      panel.style.transition = 'transform 0.26s cubic-bezier(0.32,0.72,0,1)';
      const dy = e.changedTouches[0].clientY - startY;
      if (dy > 75) {
        app.closeQSearch();
      } else {
        panel.style.transform = 'translateY(0)';
      }
    }, { passive: true });
  }

  global.QuizSearchView = {
    populateTopicFilter,
    updateSearchPlaceholders,
    executeFullSearch,
    renderFullSearchPage,
    renderQSearchEmpty,
    executeQSearch,
    setupQSearchSwipe
  };
})(window);
