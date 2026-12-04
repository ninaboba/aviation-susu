/**
 * js/views/summary.js
 * Performance Summary & Analytics view:
 *  - Animated SVG Ring Score Gauge
 *  - 4 KPI metrics (Time, Avg/Q, Correct, Incorrect/Skipped)
 *  - Weakest-first Topic Mastery Breakdown with 1-click practice
 *  - Paginated Question Review powered by shared QuizQuestionCard + KaTeX
 */

(function (global) {
  'use strict';

  const RING_CIRCUMFERENCE = 2 * Math.PI * 54; // r=54 -> ~339.29

  function renderSummaryHeader(app, stats) {
    const U = global.QuizUtils;
    const passMark = (app.currentSection && app.currentSection.passMark) || global.QuizConfig.PASS_MARK;
    const isPass = stats.percentage >= passMark;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const badge = document.getElementById('summaryPassBadge');
    const failBanner = document.getElementById('summaryFailBanner');
    if (failBanner) {
      failBanner.classList.toggle('hidden', isPass);
      if (!isPass) {
        const img1 = document.getElementById('failBannerImg1');
        const img2 = document.getElementById('failBannerImg2');
        if (img1 && img2) {
          let nextIdx = 0;
          try {
            const prev = parseInt(localStorage.getItem('fail_banner_idx') || '1', 10);
            nextIdx = prev === 0 ? 1 : 0;
            localStorage.setItem('fail_banner_idx', String(nextIdx));
          } catch (_) {
            app._failBannerIdx = app._failBannerIdx === 0 ? 1 : 0;
            nextIdx = app._failBannerIdx;
          }
          const showSecond = nextIdx === 1;
          img1.classList.toggle('hidden', showSecond);
          img2.classList.toggle('hidden', !showSecond);
        }
      }
    }
    if (badge) {
      badge.className = `inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-mono text-xs font-bold uppercase tracking-wide ${
        isPass ? 'status-ok' : 'status-err'
      }`;
      badge.innerHTML = isPass
        ? `<i data-lucide="check-circle-2" class="w-4 h-4"></i><span>PASS · ผ่านเกณฑ์ ${passMark}%</span>`
        : `<i data-lucide="alert-triangle" class="w-4 h-4"></i><span>BELOW THRESHOLD · ต่ำกว่าเกณฑ์ ${passMark}%</span>`;
      global.QuizIcons.render(badge);
    }

    setText('summaryPercentScore', `${stats.percentage}%`);
    setText('summaryFractionScore', `${stats.correctCount} / ${stats.total} ข้อ`);

    // Animated SVG Ring Gauge
    const ring = document.getElementById('summaryScoreRingFill');
    if (ring) {
      ring.setAttribute('stroke-dasharray', String(RING_CIRCUMFERENCE));
      ring.setAttribute('stroke', isPass ? 'var(--ok-solid)' : 'var(--err-solid)');
      ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
      requestAnimationFrame(() => {
        const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, stats.percentage)) / 100);
        ring.style.strokeDashoffset = String(offset);
      });
    }

    const avgSec = stats.total > 0 ? Math.round(stats.timeSpent / stats.total) : 0;
    setText('summaryTimeTaken', U.formatClock(stats.timeSpent));
    setText('summaryAvgPerQ', `${avgSec} วิ/ข้อ`);
    setText('summaryCorrectCount', stats.correctCount);
    setText('summaryIncorrectCount', stats.incorrectCount);
    setText('summaryUnansweredCount', stats.unansweredCount);
    setText('sessionMistakesBtnCount', stats.sessionMistakesCount);

    const btnMistakes = document.getElementById('btnRetrySessionMistakes');
    if (btnMistakes) {
      btnMistakes.classList.toggle('hidden', stats.sessionMistakesCount === 0);
    }

    // Topic breakdown sorted weakest-first
    const topicGrid = document.getElementById('topicAccuracyGrid');
    if (topicGrid) {
      const esc = U.escapeHtml;
      const entries = Object.entries(stats.topicStats)
        .filter(([, data]) => data.total > 0)
        .map(([code, data]) => ({
          code,
          ...data,
          pct: Math.round((data.correct / data.total) * 100)
        }))
        .sort((a, b) => a.pct - b.pct);

      topicGrid.innerHTML = entries
        .map((t) => {
          const ok = t.pct >= passMark;
          return `
            <div class="efb-card rounded-xl p-4 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <span class="font-mono text-xs font-bold text-accent-ink">${esc(t.code)}</span>
                  <p class="text-xs text-ink-secondary truncate mt-0.5" title="${esc(t.name)}">${esc(t.name)}</p>
                </div>
                <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${ok ? 'status-ok' : 'status-err'}">
                  ${t.pct}% (${t.correct}/${t.total})
                </span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500" style="width:${t.pct}%; background-color:${ok ? 'var(--ok-solid)' : 'var(--err-solid)'};"></div>
              </div>
              ${!ok ? `
                <div class="flex justify-end">
                  <button type="button" data-action="practice-topic" data-topic="${esc(t.code)}"
                    class="text-[11px] font-mono font-semibold text-accent-ink hover:underline inline-flex items-center gap-1">
                    <i data-lucide="rotate-ccw" class="w-3 h-3"></i>
                    <span>ทบทวนบทนี้</span>
                  </button>
                </div>
              ` : ''}
            </div>`;
        })
        .join('');

      global.QuizIcons.render(topicGrid);
    }
  }

  function renderReviewFilterTabs(app) {
    const allItems = app.sessionQuestions.map((q, idx) => {
      const userAns = app.userAnswers[idx];
      const isCorrect = userAns === q.correct;
      const isFlagged = app.bookmarks.has(q.idKey);
      return { q, idx, userAns, isCorrect, isFlagged };
    });

    const counts = {
      all: allItems.length,
      incorrect: allItems.filter((i) => !i.isCorrect).length,
      correct: allItems.filter((i) => i.isCorrect).length,
      flagged: allItems.filter((i) => i.isFlagged).length
    };

    const tabIds = {
      all: ['tabReviewAll', 'All'],
      incorrect: ['tabReviewIncorrect', 'Incorrect'],
      correct: ['tabReviewCorrect', 'Correct'],
      flagged: ['tabReviewFlagged', 'Flagged']
    };

    Object.entries(tabIds).forEach(([key, [elId, label]]) => {
      const btn = document.getElementById(elId);
      if (!btn) return;
      btn.setAttribute('data-active', String(app.activeReviewFilter === key));
      btn.textContent = `${label} (${counts[key]})`;
    });

    return allItems.filter((item) => {
      if (app.activeReviewFilter === 'incorrect') return !item.isCorrect;
      if (app.activeReviewFilter === 'correct') return item.isCorrect;
      if (app.activeReviewFilter === 'flagged') return item.isFlagged;
      return true;
    });
  }

  function renderReviewPage(app, page = 1, shouldScroll = false) {
    const filtered = app.reviewFilteredList || [];
    const total = filtered.length;
    const pageSize = global.QuizConfig.PAGE_SIZE;
    const totalPages = Math.ceil(total / pageSize) || 1;

    page = Math.max(1, Math.min(totalPages, page));
    app.reviewCurrentPage = page;

    const container = document.getElementById('reviewQuestionsContainer');
    const topBar = document.getElementById('reviewPaginationTop');
    const bottomBar = document.getElementById('reviewPaginationBottom');
    if (!container) return;

    if (total === 0) {
      container.innerHTML = `
        <div class="p-10 text-center efb-card rounded-2xl space-y-2 text-ink-muted">
          <i data-lucide="inbox" class="w-6 h-6 mx-auto opacity-60"></i>
          <p class="text-xs font-medium">ไม่มีข้อสอบในตัวกรองนี้</p>
        </div>`;
      if (topBar) topBar.classList.add('hidden');
      if (bottomBar) {
        bottomBar.classList.add('hidden');
        bottomBar.innerHTML = '';
      }
      global.QuizIcons.render(container);
      return;
    }

    const startIdx = (page - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const paged = filtered.slice(startIdx, endIdx);

    container.innerHTML = paged
      .map(({ q, idx, userAns, isCorrect, isFlagged }) =>
        global.QuizQuestionCard.renderCard({
          question: q,
          mode: 'review',
          indexNumber: idx + 1,
          userAns,
          isCorrect,
          isBookmarked: isFlagged,
          mistakeCount: global.QuizStorage.getMistakeCount(app.bankKey, q.id)
        })
      )
      .join('');

    global.QuizUtils.renderMathInContainer(container);
    global.QuizIcons.render(container);

    if (total > pageSize) {
      if (topBar) {
        topBar.innerHTML = `<span>แสดงข้อ <strong>${startIdx + 1}–${endIdx}</strong> จาก <strong>${total}</strong> ข้อ</span><span class="text-ink-muted">หน้า ${page}/${totalPages}</span>`;
        topBar.classList.remove('hidden');
        topBar.classList.add('flex');
      }
      if (bottomBar) {
        bottomBar.innerHTML = global.QuizPagination.renderHtml(page, totalPages, 'review-page');
        bottomBar.classList.remove('hidden');
        global.QuizIcons.render(bottomBar);
      }
    } else {
      if (topBar) {
        topBar.classList.add('hidden');
        topBar.classList.remove('flex');
      }
      if (bottomBar) {
        bottomBar.classList.add('hidden');
        bottomBar.innerHTML = '';
      }
    }

    if (shouldScroll) {
      const target = document.getElementById('reviewSectionWrapper');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  global.QuizSummaryView = {
    renderSummaryHeader,
    renderReviewFilterTabs,
    renderReviewPage
  };
})(window);
