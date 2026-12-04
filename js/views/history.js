/**
 * js/views/history.js
 * Exam History Modal (Overview + Trend Chart + Attempt Detail Review).
 * Uses shared QuizQuestionCard for consistent KaTeX, escapeHtml & figures,
 * and fixes the legacy practiceAttemptMistakes() crash cleanly.
 */

(function (global) {
  'use strict';

  const MODE_BADGES = {
    exam: { label: 'Exam Mode', cls: 'status-info' },
    study: { label: 'Study Mode', cls: 'status-warn' },
    practice: { label: 'Practice', cls: 'status-accent' }
  };

  function renderList(app) {
    const U = global.QuizUtils;
    const esc = U.escapeHtml;
    const passMark = (app.currentSection && app.currentSection.passMark) || global.QuizConfig.PASS_MARK;

    const badgeEl = document.getElementById('historySubjectBadge');
    if (badgeEl && app.currentBank && app.currentSection) {
      badgeEl.textContent = `${app.currentSection.shortName} · ${app.currentBank.code}`;
    }

    const history = (app.examHistory || []).slice(0, global.QuizConfig.HISTORY_LIMIT);
    const count = history.length;
    const passCount = history.filter((h) => h.isPass).length;
    const passRate = count > 0 ? Math.round((passCount / count) * 100) : 0;
    const avgScore = count > 0 ? Math.round(history.reduce((s, h) => s + (h.percentage || 0), 0) / count) : 0;
    const bestScore = count > 0 ? Math.max(...history.map((h) => h.percentage || 0)) : 0;

    // 1. Stats Bar
    const statsBar = document.getElementById('historyStatsBar');
    if (statsBar) {
      statsBar.innerHTML = `
        <div class="efb-card p-3 rounded-xl text-center">
          <span class="text-[11px] text-ink-muted block">จำนวนครั้ง</span>
          <span class="text-lg font-bold font-mono text-accent-ink tabular-nums">${count}<span class="text-xs text-ink-muted font-normal">/20</span></span>
        </div>
        <div class="efb-card p-3 rounded-xl text-center">
          <span class="text-[11px] text-ink-muted block">อัตราผ่านเกณฑ์</span>
          <span class="text-lg font-bold font-mono tabular-nums ${passRate >= passMark ? 'text-emerald-500' : 'text-amber-500'}">${count ? passRate + '%' : '-%'}</span>
        </div>
        <div class="efb-card p-3 rounded-xl text-center">
          <span class="text-[11px] text-ink-muted block">คะแนนเฉลี่ย</span>
          <span class="text-lg font-bold font-mono tabular-nums ${avgScore >= passMark ? 'text-emerald-500' : 'text-amber-500'}">${count ? avgScore + '%' : '-%'}</span>
        </div>
        <div class="efb-card p-3 rounded-xl text-center">
          <span class="text-[11px] text-ink-muted block">สถิติสูงสุด</span>
          <span class="text-lg font-bold font-mono text-emerald-500 tabular-nums">${count ? bestScore + '%' : '-%'}</span>
        </div>`;
    }

    // 2. Trend Strip
    const trendEl = document.getElementById('historyTrendContainer');
    if (trendEl) {
      if (count === 0) {
        trendEl.classList.add('hidden');
      } else {
        trendEl.classList.remove('hidden');
        const chronological = [...history].reverse();
        const bars = chronological
          .map((item, idx) => {
            const origIdx = history.length - 1 - idx;
            const hPct = Math.max(10, Math.min(100, item.percentage || 0));
            const color = item.isPass ? 'var(--ok-solid)' : 'var(--err-solid)';
            return `
              <button type="button" data-action="open-history-detail" data-history-index="${origIdx}"
                class="flex-1 flex flex-col items-center justify-end h-full min-w-[16px] group"
                title="ครั้งที่ ${idx + 1}: ${item.percentage}% (${item.correctCount || 0}/${item.total || 0}) — คลิกเพื่อดูเฉลย">
                <div class="w-full max-w-[26px] rounded-t-md transition-transform group-hover:scale-y-105 origin-bottom" style="height:${hPct}%; background-color:${color};"></div>
                <span class="text-[9px] font-mono font-bold mt-1 tabular-nums ${item.isPass ? 'text-emerald-500' : 'text-rose-500'}">${item.percentage}%</span>
              </button>`;
          })
          .join('');

        trendEl.innerHTML = `
          <div class="flex items-center justify-between text-xs pb-2 mb-2 border-b border-line">
            <span class="font-semibold text-ink inline-flex items-center gap-1.5">
              <i data-lucide="trending-up" class="w-3.5 h-3.5 text-accent-ink"></i>
              <span>แนวโน้มคะแนน (${count} ครั้งล่าสุด)</span>
            </span>
            <span class="font-mono text-[10px] text-ink-muted">เกณฑ์ผ่าน ${passMark}%</span>
          </div>
          <div class="relative h-24 pt-3">
            <div class="absolute left-0 right-0 border-b border-dashed border-emerald-500/45 pointer-events-none flex justify-end" style="top:${100 - passMark}%">
              <span class="text-[9px] font-mono text-emerald-500 bg-surface px-1 -translate-y-1/2">${passMark}%</span>
            </div>
            <div class="flex items-end justify-between gap-1.5 h-full relative z-10">${bars}</div>
          </div>`;
        global.QuizIcons.render(trendEl);
      }
    }

    // 3. History List
    const listEl = document.getElementById('historyListContainer');
    if (listEl) {
      if (count === 0) {
        listEl.innerHTML = `
          <div class="py-10 text-center space-y-2.5 text-ink-muted">
            <div class="w-11 h-11 rounded-2xl efb-card flex items-center justify-center mx-auto">
              <i data-lucide="inbox" class="w-5 h-5"></i>
            </div>
            <p class="text-sm font-semibold text-ink">ยังไม่มีประวัติการสอบสำหรับวิชานี้</p>
            <p class="text-xs max-w-xs mx-auto">เมื่อทำแบบทดสอบเสร็จและกดส่ง ระบบจะบันทึกผลย้อนหลังสูงสุด 20 ครั้งโดยอัตโนมัติ</p>
          </div>`;
      } else {
        listEl.innerHTML = history
          .map((rec, idx) => {
            const modeObj = MODE_BADGES[rec.mode] || { label: String(rec.mode || 'Practice'), cls: 'efb-card' };
            const avgPerQ = rec.total > 0 && rec.timeSpent ? Math.round(rec.timeSpent / rec.total) : null;

            return `
              <button type="button" data-action="open-history-detail" data-history-index="${idx}"
                class="w-full text-left p-3.5 rounded-xl efb-card hover:border-accent-border transition flex items-center justify-between gap-3 group">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-9 h-9 rounded-xl font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                    rec.isPass ? 'status-ok' : 'status-err'
                  }">#${count - idx}</div>
                  <div class="min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-xs font-semibold text-ink group-hover:text-accent-ink transition">${esc(U.formatDateThai(rec.date))}</span>
                      <span class="text-[10px] font-mono px-1.5 py-0.5 rounded ${modeObj.cls}">${esc(modeObj.label)}</span>
                      ${idx === 0 ? '<span class="text-[9px] font-mono px-1.5 py-0.5 rounded status-accent font-bold">ล่าสุด</span>' : ''}
                    </div>
                    <div class="text-[11px] text-ink-muted flex flex-wrap items-center gap-x-2">
                      <span>ถูก <strong class="text-ink font-mono">${rec.correctCount}/${rec.total}</strong> ข้อ</span>
                      <span>•</span>
                      <span>${esc(U.formatDurationThai(rec.timeSpent))}</span>
                      ${avgPerQ ? `<span>•</span><span>${avgPerQ} วิ/ข้อ</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="text-right shrink-0 flex items-center gap-2.5">
                  <div>
                    <div class="text-lg font-black font-mono tabular-nums ${rec.isPass ? 'text-emerald-500' : 'text-rose-500'}">${rec.percentage}%</div>
                    <div class="text-[10px] font-mono font-bold ${rec.isPass ? 'text-emerald-500' : 'text-rose-500'}">${rec.isPass ? 'PASS' : 'FAIL'}</div>
                  </div>
                  <i data-lucide="chevron-right" class="w-4 h-4 text-ink-muted group-hover:translate-x-0.5 transition-transform"></i>
                </div>
              </button>`;
          })
          .join('');
      }
      global.QuizIcons.render(listEl);
    }

    const clearBtn = document.getElementById('btnClearHistoryBtn');
    if (clearBtn) {
      clearBtn.disabled = count === 0;
      clearBtn.classList.toggle('opacity-40', count === 0);
      clearBtn.classList.toggle('pointer-events-none', count === 0);
    }
  }

  function renderDetail(app) {
    if (app.selectedHistoryIndex === null || !app.examHistory) return;
    const rec = app.examHistory[app.selectedHistoryIndex];
    if (!rec) return;

    const U = global.QuizUtils;
    const esc = U.escapeHtml;
    const modeObj = MODE_BADGES[rec.mode] || { label: String(rec.mode || 'Practice'), cls: 'efb-card' };

    const badgeEl = document.getElementById('historyDetailAttemptBadge');
    if (badgeEl) {
      badgeEl.innerHTML = `<span class="text-accent-ink">Attempt #${app.examHistory.length - app.selectedHistoryIndex}</span> · ${esc(U.formatDateThai(rec.date, true))}`;
    }

    const bannerEl = document.getElementById('historyDetailBanner');
    if (bannerEl) {
      bannerEl.innerHTML = `
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-xl font-black font-mono text-lg flex items-center justify-center shrink-0 tabular-nums ${
            rec.isPass ? 'status-ok' : 'status-err'
          }">${rec.percentage}%</div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm font-bold text-ink">${rec.isPass ? 'PASS · ผ่านเกณฑ์มาตรฐาน' : 'FAIL · ต่ำกว่าเกณฑ์ 75%'}</span>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded ${modeObj.cls}">${esc(modeObj.label)}</span>
            </div>
            <div class="text-xs text-ink-muted mt-0.5">
              ถูกต้อง <strong class="text-ink font-mono">${rec.correctCount}/${rec.total}</strong> ข้อ • ใช้เวลา ${esc(U.formatDurationThai(rec.timeSpent))}
            </div>
          </div>
        </div>`;
    }

    const questions = rec.questions || [];
    const totalQ = questions.length > 0 ? questions.length : rec.total;
    const incorrectQ = questions.length > 0 ? questions.filter((q) => !q.isCorrect).length : (rec.total - rec.correctCount);
    const correctQ = questions.length > 0 ? questions.filter((q) => q.isCorrect).length : rec.correctCount;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText('historyDetailCountAll', totalQ);
    setText('historyDetailCountIncorrect', incorrectQ);
    setText('historyDetailCountCorrect', correctQ);

    ['all', 'incorrect', 'correct'].forEach((t) => {
      const btn = document.getElementById('historyTab' + t.charAt(0).toUpperCase() + t.slice(1));
      if (btn) btn.setAttribute('data-active', String(app.activeHistoryDetailFilter === t));
    });

    const actionWrap = document.getElementById('historyDetailActionWrapper');
    if (actionWrap) {
      if (incorrectQ > 0 && questions.length > 0) {
        actionWrap.innerHTML = `
          <button type="button" data-action="practice-attempt-mistakes" data-history-index="${app.selectedHistoryIndex}"
            class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1.5 transition">
            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
            <span>ฝึกซ่อมข้อที่ผิด (${incorrectQ})</span>
          </button>`;
        global.QuizIcons.render(actionWrap);
      } else {
        actionWrap.innerHTML = '';
      }
    }

    renderDetailQuestions(app);
  }

  function renderDetailQuestions(app) {
    if (app.selectedHistoryIndex === null || !app.examHistory) return;
    const rec = app.examHistory[app.selectedHistoryIndex];
    const container = document.getElementById('historyDetailQuestionsList');
    if (!rec || !container) return;

    const questions = rec.questions || [];
    if (questions.length === 0) {
      container.innerHTML = `
        <div class="py-10 px-4 text-center space-y-2 efb-card rounded-2xl text-ink-muted">
          <i data-lucide="file-question" class="w-6 h-6 mx-auto opacity-60"></i>
          <p class="text-sm font-semibold text-ink">ไม่มีข้อมูลคำตอบรายข้อสำหรับรอบนี้</p>
          <p class="text-xs max-w-md mx-auto">รอบนี้เป็นข้อมูลเก่าก่อนเปิดใช้งานระบบบันทึกรายข้อ</p>
        </div>`;
      global.QuizIcons.render(container);
      return;
    }

    const filterType = app.activeHistoryDetailFilter || 'all';
    const filtered = questions
      .map((item, sessionIdx) => ({ ...item, sessionIdx }))
      .filter((item) => {
        if (filterType === 'incorrect') return !item.isCorrect;
        if (filterType === 'correct') return item.isCorrect;
        return true;
      });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="p-8 text-center efb-card rounded-2xl text-ink-muted text-xs">
          ไม่มีข้อสอบในตัวกรองนี้
        </div>`;
      return;
    }

    const qById = new Map((app.questions || []).map((q) => [q.idKey, q]));

    container.innerHTML = filtered
      .map((item) => {
        const key = String(item.id);
        const q = qById.get(key) || {
          id: item.id,
          idKey: key,
          question: `Question #${item.id}`,
          correct: item.isCorrect ? item.userAns : '-',
          topic: 'General',
          options: [],
          images: []
        };
        return global.QuizQuestionCard.renderCard({
          question: q,
          mode: 'history',
          indexNumber: item.sessionIdx + 1,
          userAns: item.userAns,
          isCorrect: item.isCorrect,
          isBookmarked: app.bookmarks.has(q.idKey),
          bookmarkAction: 'toggle-bookmark-history'
        });
      })
      .join('');

    global.QuizUtils.renderMathInContainer(container);
    global.QuizIcons.render(container);
  }

  global.QuizHistoryView = {
    renderList,
    renderDetail,
    renderDetailQuestions
  };
})(window);
