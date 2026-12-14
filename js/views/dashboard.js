/**
 * js/views/dashboard.js
 * Dashboard / Setup Workbench renderer:
 *  - Section Switcher (CAAT Bank vs ATPL CAE Oxford)
 *  - Visual Subject Deck with mastery progress bars & Coming Soon cards
 *  - Unified Practice Configurator (Mode, Exam Countdown Timer, Topics, Quantity)
 *  - Sticky Mission Briefing & Launch Panel
 *  - Resume Active Session Banner
 */

(function (global) {
  'use strict';

  function renderSectionSwitcher(app) {
    const container = document.getElementById('sectionSwitcherTabs');
    if (!container) return;

    const esc = global.QuizUtils.escapeHtml;
    const sections = app.sections || [];
    const activeId = app.currentSection ? app.currentSection.id : 'caat';

    container.innerHTML = sections
      .map((sec) => {
        const isActive = sec.id === activeId;
        const totalQs = global.QuizCatalog.getSectionTotalQuestions(sec);
        const readyCount = global.QuizCatalog.getSectionReadyCount(sec);
        const iconName = sec.id === 'cae_oxford' ? 'graduation-cap' : 'shield-check';
        const pillText = totalQs > 0
          ? `${totalQs} ข้อ`
          : (readyCount > 0 ? `${readyCount} วิชา` : 'PDF Ready');

        return `
          <button type="button" data-action="switch-section" data-section-id="${esc(sec.id)}" data-active="${isActive}"
            role="tab" aria-selected="${isActive}"
            class="section-tab px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap">
            <i data-lucide="${iconName}" class="w-4 h-4 ${isActive ? 'text-accent-ink' : 'text-ink-muted'}"></i>
            <span>${esc(sec.shortName || sec.name)}</span>
            <span class="px-1.5 py-0.5 rounded-md font-mono text-[10px] tabular-nums ${
              isActive ? 'status-accent font-bold' : 'bg-muted text-ink-muted'
            }">${esc(pillText)}</span>
          </button>`;
      })
      .join('');

    const secBadge = document.getElementById('activeSectionBadge');
    const secDesc = document.getElementById('activeSectionDesc');
    if (app.currentSection) {
      if (secBadge) secBadge.textContent = app.currentSection.badge || app.currentSection.name;
      if (secDesc) secDesc.textContent = app.currentSection.description || '';
    }

    global.QuizIcons.render(container);
  }

  function renderSubjectSelectors(app) {
    const section = app.currentSection;
    if (!section) return;

    const esc = global.QuizUtils.escapeHtml;
    const banks = section.banks || [];
    const activeKey = app.currentBank ? app.currentBank.subjectKey : '';

    // Header & mobile selects (ready banks only, or all if none ready)
    const selectableBanks = banks.some((b) => b.status === 'ready')
      ? banks.filter((b) => b.status === 'ready')
      : banks;

    const optionsHtml = selectableBanks
      .map((b) => `<option value="${esc(b.subjectKey)}" ${b.subjectKey === activeKey ? 'selected' : ''}>${esc(b.code)} · ${esc(b.shortTitle || b.title)}</option>`)
      .join('');

    const headerSelect = document.getElementById('headerSubjectSelect');
    if (headerSelect) {
      headerSelect.innerHTML = optionsHtml;
      if (selectableBanks.some((b) => b.subjectKey === activeKey)) {
        headerSelect.value = activeKey;
      }
    }

    const dashSelect = document.getElementById('dashboardSubjectSelect');
    if (dashSelect) {
      dashSelect.innerHTML = optionsHtml;
      if (selectableBanks.some((b) => b.subjectKey === activeKey)) {
        dashSelect.value = activeKey;
      }
    }

    const headerSecPill = document.getElementById('headerSectionPill');
    if (headerSecPill) {
      headerSecPill.textContent = section.shortName || section.id.toUpperCase();
    }

    // Subject Deck Filter Bar (shown when section has coming_soon entries, e.g. CAAT 5 ready / 13 total)
    const readyBanks = banks.filter((b) => b.status === 'ready');
    const hasComingSoon = readyBanks.length > 0 && readyBanks.length < banks.length;
    const filterBar = document.getElementById('subjectDeckFilterBar');
    if (filterBar) {
      filterBar.classList.toggle('hidden', !hasComingSoon);
      const btnReady = document.getElementById('btnDeckFilterReady');
      const btnAll = document.getElementById('btnDeckFilterAll');
      const deckFilter = app.deckFilter || 'ready';
      if (btnReady) {
        btnReady.textContent = `พร้อมฝึก (${readyBanks.length})`;
        btnReady.setAttribute('data-active', String(deckFilter === 'ready'));
      }
      if (btnAll) {
        btnAll.textContent = `ทั้งหมด (${banks.length})`;
        btnAll.setAttribute('data-active', String(deckFilter === 'all'));
      }
    }

    // Visual Subject Deck
    const deck = document.getElementById('subjectCardsDeck');
    if (!deck) return;

    const visibleBanks = (hasComingSoon && (app.deckFilter || 'ready') === 'ready')
      ? readyBanks
      : banks;
    const isDense = visibleBanks.length > 6;

    deck.innerHTML = visibleBanks
      .map((b) => {
        const isActive = b.subjectKey === activeKey;
        const isReady = b.status === 'ready';
        const bankKey = global.QuizCatalog.getBankKey(section, b);
        const mistakesCount = isReady ? global.QuizStorage.getMistakes(bankKey).size : 0;
        const attemptedCount = isReady ? global.QuizStorage.getAttempted(bankKey).size : 0;
        const total = b.questionCount || 0;
        const pct = total > 0 ? Math.min(100, Math.round((attemptedCount / total) * 100)) : 0;

        return `
          <button type="button" data-action="select-bank" data-subject-key="${esc(b.subjectKey)}"
            data-active="${isActive}" data-status="${esc(b.status)}"
            class="subject-card rounded-2xl ${isDense ? 'p-3 gap-2' : 'p-3.5 gap-3'} text-left flex flex-col justify-between w-full">
            <div class="flex items-start justify-between gap-2">
              <div class="${isDense ? 'w-8 h-8' : 'w-9 h-9'} rounded-xl flex items-center justify-center shrink-0 ${
                isActive ? 'status-accent' : 'bg-muted text-ink-secondary'
              }">
                <i data-lucide="${esc(b.icon || 'book')}" class="w-4 h-4"></i>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  isActive ? 'status-accent' : 'bg-muted text-ink-muted'
                }">${esc(b.code)}</span>
                ${!isReady ? '<span class="font-mono text-[9px] uppercase font-bold px-1.5 py-0.5 rounded status-warn">Soon</span>' : ''}
              </div>
            </div>

            <div class="min-w-0">
              <div class="${isDense ? 'text-xs' : 'text-sm'} font-bold text-ink truncate leading-snug">${esc(b.shortTitle || b.title)}</div>
              <div class="mt-1 flex items-center justify-between text-[11px] font-mono text-ink-muted tabular-nums">
                <span>${isReady ? `${total} ข้อ` : 'รอ Import PDF'}</span>
                ${mistakesCount > 0 ? `<span class="text-rose-500 font-semibold">ผิด ${mistakesCount}</span>` : (isReady ? `<span>${pct}%</span>` : '')}
              </div>
              ${isReady ? `
                <div class="mt-1.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background-color: var(--accent-primary);"></div>
                </div>
              ` : `
                <div class="mt-2 h-1.5 w-full rounded-full bg-muted/60"></div>
              `}
            </div>
          </button>
        `;
      })
      .join('');

    global.QuizIcons.render(deck);
  }

  function renderWorkbenchVisibility(app) {
    const isReady = app.currentBank && app.currentBank.status === 'ready';
    const workbench = document.getElementById('dashboardWorkbench');
    const comingSoon = document.getElementById('comingSoonPanel');

    if (workbench) workbench.classList.toggle('hidden', !isReady);
    if (comingSoon) comingSoon.classList.toggle('hidden', isReady);

    if (!isReady && comingSoon && app.currentBank) {
      const esc = global.QuizUtils.escapeHtml;
      const b = app.currentBank;
      const cmd = `python scripts/extract_cae_oxford_pdf.py --pdf ./pdf/CAE_Oxford_${b.code}.pdf --subject ${b.subjectKey} --code ${b.code} --book "${b.title}" --update-catalog`;

      comingSoon.innerHTML = `
        <div class="efb-panel rounded-2xl p-6 sm:p-8 max-w-3xl mx-auto space-y-5 animate-fadeIn">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
            <div class="flex items-start gap-3.5">
              <div class="w-11 h-11 rounded-2xl status-accent flex items-center justify-center shrink-0">
                <i data-lucide="graduation-cap" class="w-6 h-6"></i>
              </div>
              <div>
                <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md status-warn font-mono text-[10px] font-bold uppercase mb-1">
                  ATPL CAE Oxford · Ready for PDF Import
                </div>
                <h2 class="text-lg sm:text-xl font-bold text-ink">${esc(b.title)}</h2>
                <p class="text-xs text-ink-secondary mt-0.5">โครงสร้าง Section, Storage Namespace (<code class="font-mono">cae_oxford__${esc(b.subjectKey)}</code>), Schema v2 และตัวแสดงรูปภาพ/Lightbox พร้อมใช้งานแล้ว</p>
              </div>
            </div>
            <button type="button" data-action="switch-to-caat-same-subject" class="btn-accent px-4 py-2.5 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 shrink-0">
              <i data-lucide="arrow-left" class="w-4 h-4"></i>
              <span>กลับไปฝึกวิชา ${esc(b.code)} (CAAT Bank)</span>
            </button>
          </div>

          <div class="space-y-2.5 text-xs text-ink-secondary">
            <div class="font-semibold text-ink">ขั้นตอนเพิ่มข้อสอบจากไฟล์ PDF หนังสือ ATPL CAE Oxford ในอนาคต:</div>
            <ol class="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>วางไฟล์ PDF ต้นฉบับในโฟลเดอร์ <code class="font-mono px-1.5 py-0.5 rounded bg-muted">./pdf/</code> (ถูก ignore จาก Git อัตโนมัติ)</li>
              <li>รันคำสั่ง Extract เพื่อแปลงเป็น JSON Schema v2 และสร้างรายการตรวจรูปแผนภูมิอัตโนมัติ:</li>
            </ol>
            <div class="p-3 rounded-xl efb-card font-mono text-[11px] text-ink overflow-x-auto select-all">${esc(cmd)}</div>
            <ol start="3" class="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>วางรูป Figure (ถ้ามี) ใน <code class="font-mono px-1.5 py-0.5 rounded bg-muted">${esc(b.assetsDir || './data/cae_oxford/assets/' + b.subjectKey)}/</code></li>
              <li>รัน <code class="font-mono px-1.5 py-0.5 rounded bg-muted">npm run build</code> เพื่อ validate, build CSS และ sync ไฟล์ Offline Bundle อัตโนมัติ</li>
            </ol>
          </div>
        </div>
      `;
      global.QuizIcons.render(comingSoon);
    }
  }

  function renderTelemetryAndStats(app) {
    const bank = app.currentBank;
    const section = app.currentSection;
    if (!bank || !section) return;

    const total = app.questions.length;
    const attemptedCount = app.questions.filter((q) => app.attempted.has(q.idKey)).length;
    const unattemptedCount = Math.max(0, total - attemptedCount);
    const attemptedPct = total > 0 ? Math.round((attemptedCount / total) * 100) : 0;

    const minN = Math.max(1, parseInt(app.minMistakes, 10) || 1);
    const mistakeCount = app.mistakes.size;
    const statsMap = global.QuizStorage.getQuestionStats(app.bankKey);
    const filteredMistakeCount = app.questions.filter((q) => {
      const rec = statsMap[q.idKey];
      const cnt = rec ? (rec.wrong || 0) : 0;
      const effective = Math.max(cnt, app.mistakes.has(q.idKey) ? 1 : 0);
      return effective >= minN;
    }).length;
    const bookmarkCount = app.bookmarks.size;
    const histCount = app.examHistory.length;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('heroSubjectTitle', bank.title);
    setText('heroBankTotal', total);
    setText('heroAttemptedPct', `${attemptedPct}%`);
    setText('heroAttemptedFrac', `${attemptedCount}/${total} ข้อ`);
    setText('heroMistakeTotal', mistakeCount);

    setText('panelUnattemptedCount', unattemptedCount);
    setText('panelMistakeCount', app.mistakesOnly ? filteredMistakeCount : mistakeCount);
    setText('panelBookmarkCount', bookmarkCount);

    setText('quickMistakesCount', mistakeCount);
    setText('quickBookmarksCount', bookmarkCount);

    setText('headerMistakeCount', mistakeCount);
    setText('headerBookmarkCount', bookmarkCount);
    setText('headerHistoryCount', histCount);
    setText('historyCountText', histCount);
    setText('heroExamCount', `${histCount} ครั้ง`);

    // Avg score prefers exam-mode records
    const heroAvg = document.getElementById('heroAvgScore');
    if (heroAvg) {
      if (histCount > 0) {
        const examRecords = app.examHistory.filter((h) => h.mode === 'exam');
        const pool = examRecords.length > 0 ? examRecords : app.examHistory;
        const avg = Math.round(pool.reduce((acc, c) => acc + (c.percentage || 0), 0) / pool.length);
        heroAvg.textContent = `${avg}%`;
      } else {
        heroAvg.textContent = '-%';
      }
    }

    // Header red notification dot
    const dot = document.getElementById('headerMenuDot');
    if (dot) dot.classList.toggle('hidden', mistakeCount === 0);

    // Brief panel active bank label
    setText('briefBankTitle', `${bank.code} · ${bank.shortTitle || bank.title}`);
    setText('briefSectionLabel', section.shortName || section.name);
  }

  function renderTopicGrid(app) {
    const container = document.getElementById('topicGridContainer');
    if (!container) return;

    const esc = global.QuizUtils.escapeHtml;
    const mistakeByTopic = {};
    for (const q of app.questions) {
      if (app.mistakes.has(q.idKey)) {
        mistakeByTopic[q.topic] = (mistakeByTopic[q.topic] || 0) + 1;
      }
    }

    const totalBadge = document.getElementById('topicMistakeTotalCount');
    if (totalBadge) totalBadge.textContent = app.mistakes.size;

    container.innerHTML = app.topicMetadata
      .map((t) => {
        const checked = app.selectedTopics.has(t.code);
        const mCount = mistakeByTopic[t.code] || 0;
        const codeEsc = esc(t.code);

        return `
          <div class="rounded-xl border transition p-3 flex items-center gap-3 ${
            checked ? 'border-accent-border bg-accent-soft/50' : 'border-line bg-elevated hover:border-line-strong'
          }">
            <label class="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
              <input type="checkbox" data-action="toggle-topic" data-topic="${codeEsc}" ${checked ? 'checked' : ''}
                class="w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer">
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-xs font-bold text-accent-ink">${codeEsc}</span>
                  <span class="font-mono text-[11px] text-ink-muted tabular-nums shrink-0">${t.count} ข้อ</span>
                </div>
                <p class="text-xs text-ink-secondary truncate mt-0.5" title="${esc(t.name)}">${esc(t.name)}</p>
              </div>
            </label>
            ${mCount > 0 ? `
              <button type="button" data-action="practice-topic-mistakes" data-topic="${codeEsc}"
                class="px-2 py-1 rounded-lg status-err font-mono text-[10px] font-bold flex items-center gap-1 shrink-0 hover:brightness-95 transition"
                title="ฝึกเฉพาะ ${mCount} ข้อที่เคยผิดในบท ${codeEsc}">
                <i data-lucide="rotate-ccw" class="w-3 h-3"></i>
                <span>ผิด ${mCount}</span>
              </button>
            ` : ''}
          </div>
        `;
      })
      .join('');

    global.QuizIcons.render(container);
  }

  function renderModeAndTimerUI(app) {
    const studyCard = document.getElementById('modeCardStudy');
    const examCard = document.getElementById('modeCardExam');
    const timerBox = document.getElementById('examTimerConfigBox');

    if (studyCard) studyCard.setAttribute('data-active', String(app.mode === 'study'));
    if (examCard) examCard.setAttribute('data-active', String(app.mode === 'exam'));
    if (timerBox) timerBox.classList.toggle('hidden', app.mode !== 'exam');

    // Timer mode tabs (stopwatch vs countdown)
    const btnSw = document.getElementById('btnTimerStopwatch');
    const btnCd = document.getElementById('btnTimerCountdown');
    const cdOptions = document.getElementById('countdownOptionsRow');
    if (btnSw) btnSw.setAttribute('data-active', String(app.timerMode === 'stopwatch'));
    if (btnCd) btnCd.setAttribute('data-active', String(app.timerMode === 'countdown'));
    if (cdOptions) cdOptions.classList.toggle('hidden', app.timerMode !== 'countdown');

    // Countdown preset chips
    document.querySelectorAll('[data-action="set-countdown-rate"]').forEach((btn) => {
      const rate = btn.getAttribute('data-rate');
      btn.setAttribute('data-active', String(app.countdownRate === rate));
    });

    const customWrap = document.getElementById('customCountdownWrap');
    if (customWrap) customWrap.classList.toggle('hidden', app.countdownRate !== 'custom');
  }

  function updateFilterSummary(app) {
    const matching = app.getFilteredCandidateQuestions();
    const max = matching.length;
    const slider = document.getElementById('countSlider');

    if (slider) {
      slider.min = Math.min(5, Math.max(1, max));
      slider.max = Math.max(1, max);
      slider.step = 1;
      if (app.questionCount > max) {
        app.questionCount = Math.max(1, max);
      }
      if (max === 0) {
        slider.value = 1;
        slider.disabled = true;
      } else {
        slider.disabled = false;
        slider.value = app.questionCount;
      }
    }

    const displayCount = max === 0 ? 0 : app.questionCount;
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('maxAvailableLabel', `${max} ข้อ`);
    setText('questionCountDisplay', `${displayCount} ข้อ`);
    setText('matchingCountNotice', max === 0 ? '0 ข้อที่ตรงเงื่อนไข' : `${displayCount} ข้อ`);

    // Estimated or countdown time label
    let timeText = `เวลาแนะนำ ~${Math.max(1, displayCount)} นาที (1 นาที/ข้อ)`;
    if (app.mode === 'exam' && app.timerMode === 'countdown') {
      const mins = app.computeCountdownMinutes(displayCount);
      timeText = `จับเวลาถอยหลัง ${mins} นาที`;
    }
    setText('estimatedTimeNotice', timeText);
    setText('briefModeLabel', app.mode === 'study' ? 'Study Mode · เฉลยทันที' : (app.timerMode === 'countdown' ? 'Exam · Countdown' : 'Exam · Stopwatch'));
    setText('briefTopicsCount', `${app.selectedTopics.size} / ${app.topicMetadata.length} บท`);

    // Update preset chip active states
    document.querySelectorAll('[data-action="set-count-preset"]').forEach((btn) => {
      const val = btn.getAttribute('data-preset');
      const active = val === 'max'
        ? (max > 0 && displayCount === max)
        : (max > 0 && displayCount === Math.min(Number(val), max) && Number(val) === displayCount);
      btn.setAttribute('data-active', String(active));
    });

    // Update Start button label without rebuilding inner SVG icon (zero flicker on slider drag!)
    const startBtn = document.getElementById('btnStartExam');
    const startLabel = document.getElementById('btnStartExamLabel');
    if (startBtn && startLabel) {
      if (max === 0) {
        startBtn.disabled = true;
        startLabel.textContent = 'ไม่พบข้อสอบที่ตรงเงื่อนไข';
      } else {
        startBtn.disabled = false;
        const modeLabel = app.mode === 'study' ? 'เริ่มโหมดเรียนรู้' : 'เริ่มทำข้อสอบ';
        startLabel.textContent = `${modeLabel} (${displayCount} ข้อ)`;
      }
    }
  }

  function renderResumeBanner(app) {
    const banner = document.getElementById('resumeSessionBanner');
    if (!banner || !app.currentBank) return;

    const session = global.QuizStorage.getSession(app.bankKey);
    if (session && Array.isArray(session.sessionQuestions) && session.sessionQuestions.length > 0 && app.currentBank.status === 'ready') {
      const answeredCount = Object.keys(session.userAnswers || {}).length;
      const totalCount = session.sessionQuestions.length;
      const currentQ = Math.min((session.currentIndex || 0) + 1, totalCount);
      const pct = Math.round((answeredCount / totalCount) * 100);
      const mins = Math.floor((session.timeElapsedSeconds || 0) / 60);

      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setText('resumeModeBadge', (session.mode || 'exam').toUpperCase());
      setText('resumeSubjectName', `${app.currentBank.code} · ${app.currentBank.shortTitle || app.currentBank.title}`);
      setText('resumeCurrentIndex', currentQ);
      setText('resumeTotalCount', totalCount);
      setText('resumeAnsweredCount', answeredCount);
      setText('resumeTimeSpent', `${mins} นาที`);

      const bar = document.getElementById('resumeProgressFill');
      if (bar) bar.style.width = `${pct}%`;

      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function renderLabCallout(app) {
    const box = document.getElementById('subjectLabCallout');
    if (!box) return;

    const labsApi = global.ATPLLabs;
    const bank = app.currentBank;
    const lab = labsApi && bank ? labsApi.getBySubjectKey(bank.subjectKey) : null;

    if (!lab || lab.status !== 'ready') {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const esc = global.QuizUtils.escapeHtml;
    const isMindmap = lab.tier === 'tier3' || lab.format === 'mindmap';
    const prog = isMindmap ? null : labsApi.getProgress(lab);
    const badgeLabel = isMindmap ? 'Mindmap &amp; Quick Ref' : 'Interactive Lab Ready';
    const titleLine = isMindmap
      ? `แผนผัง Mindmap + ตารางสรุป 1 หน้า ประจำวิชา ${esc(lab.code)} · ${esc(lab.shortTitle)}`
      : `บทเรียนจำลองภาพประจำวิชา ${esc(lab.code)} · ${esc(lab.shortTitle)} (${lab.moduleCount} บท)`;
    const subLine = isMindmap
      ? esc(lab.subtitle)
      : `${esc(lab.subtitle)} • <span class="font-mono font-semibold text-accent-ink">Mastery ${prog.doneAll}/${prog.totalAll} (${prog.pct}%)</span>`;
    const ctaLabel = isMindmap ? 'เปิด Mindmap &amp; สรุป' : 'เปิด Interactive Lab';

    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="efb-panel rounded-2xl p-3.5 sm:p-4 border-accent-border bg-accent-soft/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start sm:items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-xl status-accent flex items-center justify-center shrink-0">
            <i data-lucide="${esc(lab.icon || 'book-open')}" class="w-5 h-5"></i>
          </div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded status-accent">${badgeLabel}</span>
              <h2 class="text-xs sm:text-sm font-bold text-ink truncate">${titleLine}</h2>
            </div>
            <p class="text-[11px] text-ink-secondary mt-0.5 truncate">${subLine}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <a href="./labs.html" class="btn-surface px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
            <span>รวมเนื้อหา</span>
          </a>
          ${lab.mindmapFile ? `
          <a href="${esc(lab.mindmapFile)}" class="btn-surface px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
            <i data-lucide="git-branch" class="w-3.5 h-3.5 text-accent-ink"></i>
            <span>Mindmap</span>
          </a>` : ''}
          <a href="${esc(lab.file)}" class="btn-accent px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5">
            <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
            <span>${ctaLabel}</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </a>
        </div>
      </div>
    `;
    global.QuizIcons.render(box);
  }

  global.QuizDashboardView = {
    renderSectionSwitcher,
    renderSubjectSelectors,
    renderWorkbenchVisibility,
    renderLabCallout,
    renderTelemetryAndStats,
    renderTopicGrid,
    renderModeAndTimerUI,
    updateFilterSummary,
    renderResumeBanner
  };
})(window);
