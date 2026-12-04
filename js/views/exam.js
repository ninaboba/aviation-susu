/**
 * js/views/exam.js
 * Active Exam & Study Studio renderer:
 *  - Instant Reveal in Study Mode (zero redundant Check Answer button)
 *  - Stopwatch & Countdown Timer in Exam Mode with warning thresholds
 *  - Dark-Mode-safe Textbook Figure Gallery + Click-to-Zoom Lightbox
 *  - Synced Bookmark indicators & Prev/Next states across HUD, Mobile Dock & Flight Navigator
 *  - Complete Flight Navigator Palette (including Exam Answered blue state)
 */

(function (global) {
  'use strict';

  function renderQuestion(app) {
    const q = app.sessionQuestions[app.currentIndex];
    if (!q) return;

    const U = global.QuizUtils;
    const esc = U.escapeHtml;
    const total = app.sessionQuestions.length;
    const answeredCount = Object.keys(app.userAnswers).length;
    const answeredPct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    // HUD & Breadcrumb
    setText('currentQuestionNumBadge', `Q ${app.currentIndex + 1} / ${total}`);
    setText('topicBreadcrumb', `${q.topic}${q.topicName && q.topicName !== q.topic ? ' · ' + q.topicName : ''}`);
    setText('progressPercentText', `${answeredCount}/${total} ตอบแล้ว (${answeredPct}%)`);

    const pFill = document.getElementById('progressBarFill');
    const pMobileFill = document.getElementById('mobileProgressBarFill');
    if (pFill) pFill.style.width = `${answeredPct}%`;
    if (pMobileFill) pMobileFill.style.width = `${answeredPct}%`;

    const modeBadge = document.getElementById('examActiveModeBadge');
    if (modeBadge) {
      modeBadge.textContent = app.mode === 'study' ? 'STUDY' : 'EXAM';
      modeBadge.className = `px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${
        app.mode === 'study' ? 'status-accent' : 'status-info'
      }`;
    }

    const secBadge = document.getElementById('examActiveSectionBadge');
    if (secBadge && app.currentSection && app.currentBank) {
      secBadge.textContent = `${app.currentSection.shortName} · ${app.currentBank.code}`;
    }

    // Metadata pills (gracefully hide optional badges when empty — e.g. CAE Oxford PDF extracts)
    setText('badgeQuestionId', `#${q.id}`);

    const badgeLO = document.getElementById('badgeLO');
    if (badgeLO) {
      if (q.LO) {
        badgeLO.textContent = `LO: ${q.LO}`;
        badgeLO.classList.remove('hidden');
      } else {
        badgeLO.classList.add('hidden');
      }
    }

    const badgeSource = document.getElementById('badgeSource');
    if (badgeSource) {
      if (q.source) {
        const parts = [];
        if (q.source.chapter !== undefined && q.source.chapter !== '') parts.push(`Ch.${q.source.chapter}`);
        if (q.source.page) parts.push(`p.${q.source.page}`);
        if (q.source.questionNumber) parts.push(`Q${q.source.questionNumber}`);
        badgeSource.textContent = parts.length ? parts.join(' · ') : (q.source.book || 'Textbook');
        badgeSource.title = q.source.book || '';
        badgeSource.classList.remove('hidden');
      } else {
        badgeSource.classList.add('hidden');
      }
    }

    const badgeDiff = document.getElementById('badgeDifficulty');
    if (badgeDiff) {
      if (q.difficulty) {
        badgeDiff.textContent = q.difficulty;
        badgeDiff.className = `px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold ${
          q.difficulty === 'Easy' ? 'status-ok' : q.difficulty === 'Medium' ? 'status-warn' : 'status-err'
        }`;
        badgeDiff.classList.remove('hidden');
      } else {
        badgeDiff.classList.add('hidden');
      }
    }

    const badgeCog = document.getElementById('badgeCognitive');
    if (badgeCog) {
      if (q.cognitive) {
        badgeCog.textContent = q.cognitive;
        badgeCog.classList.remove('hidden');
      } else {
        badgeCog.classList.add('hidden');
      }
    }

    // Mistake history count badge (cached lookup!)
    const mistakeCount = global.QuizStorage.getMistakeCount(app.bankKey, q.id);
    const badgeMistake = document.getElementById('badgeMistakeCount');
    const badgeMistakeText = document.getElementById('badgeMistakeCountText');
    if (badgeMistake && badgeMistakeText) {
      if (mistakeCount > 0) {
        badgeMistakeText.textContent = `เคยตอบผิด ${mistakeCount} ครั้ง`;
        badgeMistake.classList.remove('hidden');
      } else {
        badgeMistake.classList.add('hidden');
      }
    }

    // Sync Bookmark state across ALL 3 buttons (HUD, Mobile Dock, Flight Navigator Sidebar)
    const isBookmarked = app.bookmarks.has(q.idKey);
    ['btnBookmark', 'btnMobileBookmark', 'btnSidebarBookmark'].forEach((btnId) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(isBookmarked));
      btn.classList.toggle('status-warn', isBookmarked);
      btn.classList.toggle('btn-surface', !isBookmarked);
      const svg = btn.querySelector('svg[data-lucide="bookmark"]');
      if (svg) svg.classList.toggle('fill-current', isBookmarked);
    });

    // Question prompt (with KaTeX support if question contains $math$)
    const promptEl = document.getElementById('questionPromptText');
    if (promptEl) {
      U.renderMathInNode(promptEl, q.question);
    }

    // Optional Textbook Figures / Diagrams (CAE Oxford ready!)
    const figContainer = document.getElementById('questionFiguresContainer');
    if (figContainer) {
      if (Array.isArray(q.images) && q.images.length > 0) {
        figContainer.innerHTML = q.images
          .map((img) => {
            const src = esc(img.src);
            const cap = esc(img.caption || '');
            const alt = esc(img.alt || img.caption || 'Question Figure');
            return `
              <button type="button" data-action="open-lightbox" data-src="${src}" data-caption="${cap}" data-alt="${alt}"
                class="question-figure-card w-full text-left group">
                <div class="relative p-3 bg-white flex items-center justify-center min-h-[160px] max-h-[340px]">
                  <img src="${src}" alt="${alt}" class="max-h-[300px] max-w-full object-contain">
                  <span class="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-mono flex items-center gap-1.5 opacity-90 group-hover:opacity-100 shadow">
                    <i data-lucide="zoom-in" class="w-3.5 h-3.5"></i>
                    <span>คลิกเพื่อขยาย</span>
                  </span>
                </div>
                ${cap ? `<div class="question-figure-caption px-3.5 py-2 text-xs font-medium">${cap}</div>` : ''}
              </button>`;
          })
          .join('');
        figContainer.classList.remove('hidden');
        global.QuizIcons.render(figContainer);
      } else {
        figContainer.innerHTML = '';
        figContainer.classList.add('hidden');
      }
    }

    // Render Multiple-Choice Options
    const selected = app.userAnswers[app.currentIndex];
    const isRevealed = app.mode === 'study' && Boolean(app.revealedInStudy[app.currentIndex]);
    const optionsEl = document.getElementById('optionsContainer');

    if (optionsEl) {
      optionsEl.innerHTML = (q.shuffledOptions || q.options || [])
        .map((opt, idx) => {
          const letter = U.optionLetter(idx);
          const isSelected = selected === opt;
          const isCorrect = opt === q.correct;

          let state = 'idle';
          if (isRevealed) {
            if (isCorrect) state = 'correct';
            else if (isSelected) state = 'incorrect';
            else state = 'muted';
          } else if (isSelected) {
            state = 'selected';
          }

          const statusIcon = isRevealed
            ? (isCorrect
                ? '<i data-lucide="check-circle" class="w-5 h-5 text-emerald-500 shrink-0 mt-0.5"></i>'
                : (isSelected ? '<i data-lucide="x-circle" class="w-5 h-5 text-rose-500 shrink-0 mt-0.5"></i>' : ''))
            : '';

          return `
            <button type="button" role="radio"
              aria-checked="${isSelected}"
              data-action="select-option"
              data-option-index="${idx}"
              data-state="${state}"
              data-locked="${isRevealed}"
              class="option-card">
              <span class="option-keycap">${letter}</span>
              <span class="flex-1 min-w-0 pt-0.5 reading-option">${esc(opt)}</span>
              ${statusIcon}
            </button>`;
        })
        .join('');

      global.QuizIcons.render(optionsEl);
    }

    // Explanation Panel (Study Mode after reveal)
    const expBox = document.getElementById('explanationBox');
    const verdictPill = document.getElementById('studyAnswerStatusPill');
    const isLast = app.currentIndex === total - 1;

    if (expBox) {
      if (isRevealed) {
        expBox.classList.remove('hidden');

        if (verdictPill) {
          const isRight = selected === q.correct;
          verdictPill.textContent = isRight ? 'ถูกต้อง · CORRECT' : 'ไม่ถูกต้อง · INCORRECT';
          verdictPill.className = `px-3 py-1 rounded-lg font-mono text-xs font-bold inline-flex items-center gap-1.5 ${
            isRight ? 'status-ok' : 'status-err'
          }`;
        }

        const quickBox = document.getElementById('explanationQuickBox');
        const quickText = document.getElementById('explanationQuickText');
        if (quickBox && quickText) {
          if (q.explanation_quick) {
            U.renderMathInNode(quickText, q.explanation_quick);
            quickBox.classList.remove('hidden');
          } else {
            quickBox.classList.add('hidden');
          }
        }

        const detailWrap = document.getElementById('explanationDetailWrap');
        const detailText = document.getElementById('explanationText');
        const emptyExpNote = document.getElementById('explanationEmptyNote');

        if (q.explanation) {
          if (detailWrap) detailWrap.classList.remove('hidden');
          if (detailText) U.renderMathInNode(detailText, q.explanation);
          if (emptyExpNote) emptyExpNote.classList.add('hidden');
        } else {
          if (detailWrap) detailWrap.classList.add('hidden');
          if (emptyExpNote) emptyExpNote.classList.toggle('hidden', Boolean(q.explanation_quick));
        }

        // Metadata footer inside explanation
        const metaRow = document.getElementById('explanationMetaRow');
        if (metaRow) {
          const items = [];
          if (q.LO) items.push(`<span><strong class="text-ink-muted">LO:</strong> <span class="text-accent-ink">${esc(q.LO)}</span></span>`);
          if (q.cognitive) items.push(`<span><strong class="text-ink-muted">Cognitive:</strong> ${esc(q.cognitive)}</span>`);
          if (q.verb) items.push(`<span><strong class="text-ink-muted">Verb:</strong> ${esc(q.verb)}</span>`);
          if (q.source && q.source.book) {
            const ref = [q.source.book, q.source.chapter ? `Ch.${q.source.chapter}` : '', q.source.page ? `p.${q.source.page}` : '']
              .filter(Boolean)
              .join(' · ');
            items.push(`<span><strong class="text-ink-muted">Source:</strong> <span class="text-accent-ink">${esc(ref)}</span></span>`);
          }
          metaRow.innerHTML = items.join('');
          metaRow.classList.toggle('hidden', items.length === 0);
        }

        const nextBottomLabel = document.getElementById('btnNextQBottomLabel');
        if (nextBottomLabel) nextBottomLabel.textContent = isLast ? 'ส่งข้อสอบ / ดูผล' : 'ข้อถัดไป';
      } else {
        expBox.classList.add('hidden');
      }
    }

    // Navigation buttons (Desktop Footer + Mobile Dock)
    const isFirst = app.currentIndex === 0;
    const btnPrev = document.getElementById('btnPrevQ');
    const btnMobilePrev = document.getElementById('btnMobilePrev');
    if (btnPrev) btnPrev.disabled = isFirst;
    if (btnMobilePrev) btnMobilePrev.disabled = isFirst;

    const nextLabelText = isLast ? 'ส่งข้อสอบ' : 'ข้อถัดไป';
    setText('btnNextQLabel', nextLabelText);
    setText('btnMobileNextLabel', isLast ? 'ส่ง' : 'ถัดไป');
    setText('mobilePaletteLabel', `${app.currentIndex + 1}/${total}`);

    renderPalette(app);
  }

  function renderPalette(app) {
    const modalContainer = document.getElementById('paletteGridButtons');
    const sidebarContainer = document.getElementById('sidebarPaletteButtons');
    const total = app.sessionQuestions.length;
    const answeredCount = Object.keys(app.userAnswers).length;
    const flaggedCount = app.sessionQuestions.filter((q) => app.bookmarks.has(q.idKey)).length;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText('sidebarProgressCount', `${app.currentIndex + 1} / ${total}`);
    setText('sidebarAnsweredCount', answeredCount);
    setText('sidebarFlaggedCount', flaggedCount);
    setText('sidebarRemainingCount', Math.max(0, total - answeredCount));

    if (!modalContainer && !sidebarContainer) return;

    const html = app.sessionQuestions
      .map((q, idx) => {
        const userAns = app.userAnswers[idx];
        const isAnswered = Boolean(userAns);
        const isFlagged = app.bookmarks.has(q.idKey);
        const isCurrent = idx === app.currentIndex;
        const isRevealed = app.mode === 'study'
          ? Boolean(app.revealedInStudy[idx])
          : Boolean(app.examSubmitted);

        let state = 'unanswered';
        let stateLabel = 'ยังไม่ได้ตอบ';

        if (isAnswered && isRevealed) {
          if (userAns === q.correct) {
            state = 'correct';
            stateLabel = 'ตอบถูก ✓';
          } else {
            state = 'incorrect';
            stateLabel = 'ตอบผิด ✗';
          }
        } else if (isAnswered) {
          state = 'answered';
          stateLabel = 'ตอบแล้ว (รอตรวจเมื่อส่งข้อสอบ)';
        } else if (isFlagged) {
          state = 'flagged';
          stateLabel = 'Flagged (ยังไม่ได้ตอบ)';
        }

        const flagDot = isFlagged && state !== 'flagged'
          ? '<span class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-[var(--bg-surface)]" aria-hidden="true"></span>'
          : '';

        return `
          <button type="button" data-action="jump-question" data-index="${idx}"
            data-state="${state}" data-current="${isCurrent}"
            class="palette-btn"
            title="ข้อ ${idx + 1}: ${stateLabel}${isFlagged ? ' · Flagged' : ''}">
            <span>${idx + 1}</span>
            ${flagDot}
          </button>`;
      })
      .join('');

    if (modalContainer) modalContainer.innerHTML = html;
    if (sidebarContainer) sidebarContainer.innerHTML = html;
  }

  function updateTimerDisplay(app) {
    const timerEl = document.getElementById('liveTimerText');
    const timerBox = document.getElementById('examTimerPill');
    if (!timerEl) return;

    const U = global.QuizUtils;
    if (app.mode === 'exam' && app.timerMode === 'countdown' && app.countdownLimitSeconds > 0) {
      const remaining = Math.max(0, app.countdownLimitSeconds - app.timeElapsedSeconds);
      timerEl.textContent = U.formatClock(remaining);

      if (timerBox) {
        timerBox.classList.remove('status-warn', 'status-err', 'efb-card');
        const warnThreshold = Math.min(300, Math.round(app.countdownLimitSeconds * 0.2));
        if (remaining <= 60) {
          timerBox.classList.add('status-err');
        } else if (remaining <= warnThreshold) {
          timerBox.classList.add('status-warn');
        } else {
          timerBox.classList.add('efb-card');
        }
      }
    } else {
      timerEl.textContent = U.formatClock(app.timeElapsedSeconds);
      if (timerBox) {
        timerBox.classList.remove('status-warn', 'status-err');
        timerBox.classList.add('efb-card');
      }
    }
  }

  global.QuizExamView = {
    renderQuestion,
    renderPalette,
    updateTimerDisplay
  };
})(window);
