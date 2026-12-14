/**
 * labs/lab-shell.js
 * Shared Interactive Lab Engine for ATPL Study Labs (PoF 081, GEN 061, RNAV 062, PERF 032).
 * Handles:
 *  - Synced Light/Dark theme via 'quiz_theme' (+ optional legacyThemeKey)
 *  - State persistence, Discovery Missions, Concept Check Quizzes
 *  - Two-part Sidebar & Mobile Pill Navigation, Global Mastery Ring
 *  - Interactive Formula Studio, Formula & Units Drawer, Keyboard Shortcuts
 *  - HiDPI Canvas helpers (prepCanvas, drawArrow, drawSubLabel) & Animation Loop
 */

(function (global) {
  'use strict';

  const im = (html) => `<span class="im">${html}</span>`;

  function showToast(msg) {
    const box = document.getElementById('toastBox');
    const txt = document.getElementById('toastText');
    if (!box) return;
    if (txt) txt.innerHTML = msg;
    else box.innerHTML = msg;
    box.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => box.classList.remove('show'), 3200);
  }

  function setBanner(el, type, htmlContent) {
    if (!el) return;
    el.className = `alert-banner ${type}`;
    const iconId = type === 'err' ? '#i-alert' : (type === 'warn' ? '#i-alert' : '#i-info');
    const useEl = el.querySelector('svg use');
    if (useEl) useEl.setAttribute('href', iconId);
    const txtEl = el.querySelector('.alert-text');
    if (txtEl) txtEl.innerHTML = htmlContent;
    else el.innerHTML = htmlContent;
  }

  function syncRangeTrack(inputEl) {
    if (!inputEl) return;
    const min = parseFloat(inputEl.min || '0');
    const max = parseFloat(inputEl.max || '100');
    const val = parseFloat(inputEl.value || '0');
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    inputEl.style.setProperty('--pct', `${Math.max(0, Math.min(100, pct)).toFixed(2)}%`);
  }

  function syncAllRangeTracks() {
    document.querySelectorAll('input[type="range"]').forEach(syncRangeTrack);
  }

  function prepCanvas(canvas) {
    if (!canvas) return null;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w <= 0 || h <= 0) return null;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.5, head = 8) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSubLabel(ctx, parts, x, y, color, font = 'bold 11px monospace') {
    ctx.save();
    ctx.fillStyle = color;
    let cx = x;
    const subFont = font.replace(/(\d+)px/, (_, sz) => `${Math.max(8, Math.round(Number(sz) * 0.76))}px`);
    for (const part of parts) {
      if (typeof part === 'string') {
        ctx.font = font;
        ctx.fillText(part, cx, y);
        cx += ctx.measureText(part).width;
      } else if (part && part.b !== undefined) {
        ctx.font = font;
        ctx.fillText(part.b, cx, y);
        cx += ctx.measureText(part.b).width;
        if (part.s) {
          ctx.font = subFont;
          ctx.fillText(part.s, cx + 0.5, y + 3);
          cx += ctx.measureText(part.s).width + 1;
        }
      }
    }
    ctx.restore();
  }

  function formatMathText(str) {
    return String(str)
      .replace(/C_Lmax/g, '<var>C</var><sub>L max</sub>')
      .replace(/C_L max/g, '<var>C</var><sub>L max</sub>')
      .replace(/C_D0/g, '<var>C</var><sub>D0</sub>')
      .replace(/C_lβ/g, '<var>C</var><sub>lβ</sub>')
      .replace(/C_nβ/g, '<var>C</var><sub>nβ</sub>')
      .replace(/M_crit/g, '<var>M</var><sub>crit</sub>')
      .replace(/M_DR/g, '<var>M</var><sub>DR</sub>')
      .replace(/M_MO/g, '<var>M</var><sub>MO</sub>')
      .replace(/M_DF/g, '<var>M</var><sub>DF</sub>')
      .replace(/V_S\(turn\)/g, '<var>V</var><sub>S(turn)</sub>')
      .replace(/V_S1g/g, '<var>V</var><sub>S1g</sub>')
      .replace(/V_MCA/g, '<var>V</var><sub>MCA</sub>')
      .replace(/V_MCG/g, '<var>V</var><sub>MCG</sub>')
      .replace(/V_MD/g, '<var>V</var><sub>MD</sub>')
      .replace(/V_MP/g, '<var>V</var><sub>MP</sub>')
      .replace(/V_MR/g, '<var>V</var><sub>MR</sub>')
      .replace(/V_FE/g, '<var>V</var><sub>FE</sub>')
      .replace(/V_NO/g, '<var>V</var><sub>NO</sub>')
      .replace(/V_NE/g, '<var>V</var><sub>NE</sub>')
      .replace(/V_MO/g, '<var>V</var><sub>MO</sub>')
      .replace(/V_A1/g, '<var>V</var><sub>A1</sub>')
      .replace(/V_A2/g, '<var>V</var><sub>A2</sub>')
      .replace(/V_A\b/g, '<var>V</var><sub>A</sub>')
      .replace(/V_X\b/g, '<var>V</var><sub>X</sub>')
      .replace(/V_Y\b/g, '<var>V</var><sub>Y</sub>')
      .replace(/n_max/g, '<var>n</var><sub>max</sub>')
      .replace(/n_ult/g, '<var>n</var><sub>ult</sub>')
      .replace(/n_limit/g, '<var>n</var><sub>limit</sub>')
      .replace(/x_hinge/g, '<var>x</var><sub>hinge</sub>')
      .replace(/x_CG/g, '<var>x</var><sub>CG</sub>')
      .replace(/U_de/g, '<var>U</var><sub>de</sub>')
      .replace(/L\/D_max/g, '<var>L</var>/<var>D</var><sub>max</sub>')
      .replace(/([A-Za-zα-ωΑ-Ω])_([A-Za-z0-9]+)/g, '<var>$1</var><sub>$2</sub>');
  }

  function createLab(config) {
    const STORAGE_STATE = config.storageKey;
    const LEGACY_THEME = config.legacyThemeKey || '';
    const MODULES_META = config.modulesMeta || [];
    const MISSIONS = config.missions || {};
    const QUIZZES = config.quizzes || {};
    const partLabels = config.partLabels || {
      1: { title: 'Part I • Core Fundamentals', badge: 'M1–M6' },
      2: { title: 'Part II • Advanced ATPL', badge: 'M7–M12' }
    };

    const defaultState = () => ({
      activeMod: 1,
      missions: {},
      quizzes: {},
      flags: Object.assign({}, config.defaultFlags || {})
    });

    let appState = defaultState();
    try {
      const saved = JSON.parse(global.localStorage.getItem(STORAGE_STATE) || 'null');
      if (saved && typeof saved === 'object') {
        appState = {
          activeMod: saved.activeMod || 1,
          missions: saved.missions || {},
          quizzes: saved.quizzes || {},
          flags: Object.assign(defaultState().flags, saved.flags || {})
        };
      }
    } catch (_) {}

    function saveState() {
      try { global.localStorage.setItem(STORAGE_STATE, JSON.stringify(appState)); } catch (_) {}
    }

    let simPaused = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    let lastOpenedTrigger = null;

    function completeMission(modId, missionId) {
      if (appState.missions[missionId]) return;
      appState.missions[missionId] = true;
      saveState();
      renderMissions(modId);
      updateGlobalBadges();
      const m = (MISSIONS[modId] || []).find((x) => x.id === missionId);
      if (m) showToast(`ผ่านภารกิจ: ${m.title}`);
    }

    function renderMissions(modId) {
      const box = document.getElementById(`missions-${modId}`);
      if (!box) return;
      const list = MISSIONS[modId] || [];
      box.innerHTML = list.map((m) => {
        const done = !!appState.missions[m.id];
        return `
          <div class="mission-item ${done ? 'completed' : ''}">
            <div class="mission-head">
              <span>${m.title}</span>
              <span class="mission-status">${done ? '<svg class="icon icon-sm" aria-hidden="true"><use href="#i-check"/></svg> ผ่านแล้ว' : 'รอทดลอง'}</span>
            </div>
            <p class="mission-desc">${m.desc}</p>
            <div class="mission-aha"><strong>Aha!</strong> ${m.aha}</div>
          </div>`;
      }).join('');
    }

    function renderQuizzes(modId) {
      const box = document.getElementById(`quiz-${modId}`);
      if (!box) return;
      const list = QUIZZES[modId] || [];
      box.innerHTML = list.map((q) => {
        const chosen = appState.quizzes[q.id];
        const answered = typeof chosen === 'number';
        return `
          <div class="quiz-q" data-qid="${q.id}" data-mod="${modId}">
            <div class="quiz-prompt">${q.prompt}</div>
            <div class="quiz-opts">
              ${q.options.map((opt, idx) => {
                let cls = 'quiz-opt';
                if (answered) {
                  if (idx === q.answer) cls += ' correct';
                  else if (idx === chosen) cls += ' wrong';
                }
                return `<button type="button" class="${cls}" data-opt="${idx}">${opt}</button>`;
              }).join('')}
            </div>
            <div class="quiz-exp ${answered ? 'show' : ''}">
              <strong>${answered ? (chosen === q.answer ? 'ถูกต้อง: ' : 'ลองดูเหตุผล: ') : ''}</strong>${q.exp}
            </div>
          </div>`;
      }).join('');

      box.querySelectorAll('.quiz-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qEl = btn.closest('.quiz-q');
          const qid = qEl.dataset.qid;
          const idx = Number(btn.dataset.opt);
          appState.quizzes[qid] = idx;
          saveState();
          renderQuizzes(modId);
          updateGlobalBadges();
        });
      });
    }

    function renderNav() {
      const side = document.getElementById('sidebarNav');
      const mob = document.getElementById('mobileNav');
      if (!side || !mob) return;

      const renderItem = (m) => {
        const mList = MISSIONS[m.id] || [];
        const qList = QUIZZES[m.id] || [];
        const mDone = mList.filter((x) => appState.missions[x.id]).length;
        const qDone = qList.filter((x) => appState.quizzes[x.id] === x.answer).length;
        const allDone = (mDone === mList.length) && (qDone === qList.length);
        const dotsHtml = [
          ...mList.map((x) => `<span class="nav-dot ${appState.missions[x.id] ? 'ok' : ''}"></span>`),
          ...qList.map((x) => `<span class="nav-dot ${appState.quizzes[x.id] === x.answer ? 'accent' : ''}"></span>`)
        ].join('');

        return `
          <button type="button" class="nav-item ${m.part === 2 ? 'advanced' : ''} ${appState.activeMod === m.id ? 'active' : ''} ${allDone ? 'done' : ''}" data-mod-btn="${m.id}" aria-current="${appState.activeMod === m.id ? 'page' : 'false'}">
            <span class="nav-num">${allDone ? '<svg class="icon icon-sm" aria-hidden="true"><use href="#i-check"/></svg>' : m.id}</span>
            <span class="nav-text">
              <div class="nav-title">${m.short}</div>
              <div class="nav-meta">
                <span>${m.sub}</span>
                <span class="nav-dots" aria-hidden="true">${dotsHtml}</span>
              </div>
            </span>
          </button>`;
      };

      const part1 = MODULES_META.filter((m) => (m.part || 1) === 1);
      const part2 = MODULES_META.filter((m) => m.part === 2);

      if (part2.length > 0) {
        const p1 = partLabels[1] || { title: 'Part I', badge: `M1–M${part1.length}` };
        const p2 = partLabels[2] || { title: 'Part II', badge: `M${part1.length + 1}–M${MODULES_META.length}` };
        side.innerHTML = `
          <div class="sidebar-section-head"><span>${p1.title}</span><span class="part-badge">${p1.badge}</span></div>
          ${part1.map(renderItem).join('')}
          <div class="sidebar-section-head"><span>${p2.title}</span><span class="part-badge adv">${p2.badge}</span></div>
          ${part2.map(renderItem).join('')}
        `;
        mob.innerHTML = [
          ...part1.map((m) => `<button type="button" class="mobile-pill ${appState.activeMod === m.id ? 'active' : ''}" data-mod-btn="${m.id}">${m.id}. ${m.short}</button>`),
          `<span class="mobile-sep" aria-hidden="true">Advanced</span>`,
          ...part2.map((m) => `<button type="button" class="mobile-pill ${appState.activeMod === m.id ? 'active' : ''}" data-mod-btn="${m.id}">${m.id}. ${m.short}</button>`)
        ].join('');
      } else {
        side.innerHTML = MODULES_META.map(renderItem).join('');
        mob.innerHTML = MODULES_META.map((m) =>
          `<button type="button" class="mobile-pill ${appState.activeMod === m.id ? 'active' : ''}" data-mod-btn="${m.id}">${m.id}. ${m.short}</button>`
        ).join('');
      }

      document.querySelectorAll('[data-mod-btn]').forEach((btn) => {
        btn.addEventListener('click', () => switchModule(Number(btn.dataset.modBtn)));
      });
    }

    function updateGlobalBadges() {
      const totalM = Object.values(MISSIONS).reduce((a, b) => a + b.length, 0);
      const doneM = Object.values(MISSIONS).flat().filter((m) => appState.missions[m.id]).length;
      const totalQ = Object.values(QUIZZES).reduce((a, b) => a + b.length, 0);
      const doneQ = Object.values(QUIZZES).flat().filter((q) => appState.quizzes[q.id] === q.answer).length;

      const mBadge = document.getElementById('missionCountBadge');
      const qBadge = document.getElementById('quizCountBadge');
      if (mBadge) mBadge.textContent = `${doneM}/${totalM}`;
      if (qBadge) qBadge.textContent = `${doneQ}/${totalQ}`;

      const mBar = document.getElementById('missionBarFill');
      const qBar = document.getElementById('quizBarFill');
      if (mBar && totalM > 0) mBar.style.width = `${Math.round((doneM / totalM) * 100)}%`;
      if (qBar && totalQ > 0) qBar.style.width = `${Math.round((doneQ / totalQ) * 100)}%`;

      const totalAll = totalM + totalQ;
      const doneAll = doneM + doneQ;
      const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;
      const ring = document.getElementById('masteryRingFill');
      const pctEl = document.getElementById('masteryPct');
      const sumEl = document.getElementById('masterySummary');
      if (ring && totalAll > 0) {
        const circ = 113.1;
        ring.style.strokeDashoffset = (circ * (1 - doneAll / totalAll)).toFixed(2);
        ring.style.stroke = pct === 100 ? 'var(--ok)' : 'var(--accent)';
      }
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (sumEl) sumEl.textContent = `${doneAll} / ${totalAll} items completed`;

      MODULES_META.forEach((m) => {
        const mList = MISSIONS[m.id] || [];
        const qList = QUIZZES[m.id] || [];
        const mDone = mList.filter((x) => appState.missions[x.id]).length;
        const qDone = qList.filter((x) => appState.quizzes[x.id] === x.answer).length;
        const pill = document.getElementById(`m${m.id}StatusPill`);
        if (pill) {
          pill.textContent = `${mDone}/${mList.length} Missions • ${qDone}/${qList.length} Quiz`;
          pill.className = 'tag ' + ((mDone === mList.length && qDone === qList.length) ? 'tag-ok' : 'tag-neutral');
        }
        const mc = document.getElementById(`mCount-${m.id}`);
        if (mc) {
          mc.textContent = `${mDone}/${mList.length}`;
          mc.className = 'tag ' + (mDone === mList.length ? 'tag-ok' : 'tag-neutral');
        }
        const qc = document.getElementById(`qCount-${m.id}`);
        if (qc) {
          qc.textContent = `${qDone}/${qList.length}`;
          qc.className = 'tag ' + (qDone === qList.length ? 'tag-ok' : 'tag-neutral');
        }
      });

      renderNav();
      if (typeof config.onAfterBadges === 'function') {
        config.onAfterBadges();
      }
    }

    function redrawActiveModule(dt = 0.016, timeSec = 0) {
      if (typeof config.onDraw === 'function') {
        config.onDraw(appState.activeMod, dt, timeSec);
      }
    }

    function switchModule(modId, scrollTarget) {
      const clamped = Math.max(1, Math.min(MODULES_META.length, modId));
      appState.activeMod = clamped;
      saveState();
      document.querySelectorAll('.module-view').forEach((sec) => {
        sec.classList.toggle('active', Number(sec.dataset.module) === clamped);
      });
      renderNav();
      if (scrollTarget) {
        setTimeout(() => document.getElementById(scrollTarget)?.scrollIntoView({ behavior: 'smooth' }), 60);
      } else {
        global.scrollTo({ top: 0, behavior: 'smooth' });
      }
      global.requestAnimationFrame(() => redrawActiveModule());
    }

    function initFormulaBars() {
      document.querySelectorAll('[data-formula-box]').forEach((box) => {
        const id = box.dataset.formulaBox;
        const expEl = document.getElementById(`fexp-${id}`);
        const syms = box.querySelectorAll('.f-sym');
        const renderInspector = (sym) => {
          if (!expEl || !sym) return;
          const label = formatMathText(sym.dataset.sym || sym.textContent.trim());
          const unit = sym.dataset.unit || '';
          const exp = formatMathText(sym.dataset.exp || '');
          expEl.innerHTML = `
            <span class="insp-sym">${label}</span>
            ${unit ? `<span class="insp-unit">${unit}</span>` : ''}
            <span class="insp-text">${exp}</span>
          `;
        };
        const first = box.querySelector('.f-sym.active') || syms[0];
        if (first) renderInspector(first);

        syms.forEach((sym) => {
          sym.addEventListener('click', () => {
            syms.forEach((s) => {
              s.classList.remove('active');
              s.setAttribute('aria-pressed', 'false');
            });
            sym.classList.add('active');
            sym.setAttribute('aria-pressed', 'true');
            renderInspector(sym);
          });
        });
      });
    }

    function initThemeAndDrawer() {
      const html = document.documentElement;
      const themeBtn = document.getElementById('btnThemeToggle');
      const applyTheme = (mode) => {
        const isLight = mode === 'light';
        html.classList.toggle('light', isLight);
        html.classList.toggle('dark', !isLight);
        if (themeBtn) {
          themeBtn.innerHTML = `<svg class="icon icon-sm" aria-hidden="true"><use href="#i-${isLight ? 'moon' : 'sun'}"/></svg><span>${isLight ? 'Night Deck' : 'Daylight'}</span>`;
        }
        try {
          global.localStorage.setItem('quiz_theme', mode);
          if (LEGACY_THEME) global.localStorage.setItem(LEGACY_THEME, mode);
        } catch (_) {}
      };

      let savedTheme = 'dark';
      try {
        const prefersLight = global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches;
        savedTheme = global.localStorage.getItem('quiz_theme') ||
          (LEGACY_THEME && global.localStorage.getItem(LEGACY_THEME)) ||
          (prefersLight ? 'light' : 'dark');
      } catch (_) {}
      applyTheme(savedTheme);
      if (themeBtn) {
        themeBtn.addEventListener('click', () => applyTheme(html.classList.contains('light') ? 'dark' : 'light'));
      }

      const pauseBtn = document.getElementById('btnSimPause');
      const syncPauseBtn = () => {
        if (!pauseBtn) return;
        pauseBtn.setAttribute('aria-pressed', String(simPaused));
        pauseBtn.innerHTML = `<svg class="icon icon-sm" aria-hidden="true"><use href="#i-${simPaused ? 'play' : 'pause'}"/></svg><span>${simPaused ? 'Resume' : 'Pause'}</span>`;
      };
      syncPauseBtn();
      if (pauseBtn) {
        pauseBtn.addEventListener('click', () => {
          simPaused = !simPaused;
          syncPauseBtn();
        });
      }

      const drawer = document.getElementById('formulaDrawer');
      const openBtn = document.getElementById('btnOpenFormula');
      const closeBtn = document.getElementById('btnCloseFormula');
      const openDrawer = () => {
        if (!drawer) return;
        lastOpenedTrigger = document.activeElement;
        drawer.classList.add('open');
        drawer.setAttribute('aria-hidden', 'false');
        document.body.classList.add('drawer-open');
        if (closeBtn) setTimeout(() => closeBtn.focus(), 40);
      };
      const closeDrawer = () => {
        if (!drawer) return;
        drawer.classList.remove('open');
        drawer.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('drawer-open');
        if (lastOpenedTrigger && typeof lastOpenedTrigger.focus === 'function') {
          lastOpenedTrigger.focus();
        }
      };
      if (openBtn) openBtn.addEventListener('click', openDrawer);
      if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
      if (drawer) {
        drawer.addEventListener('click', (e) => { if (e.target === drawer) closeDrawer(); });
        const filterBtns = drawer.querySelectorAll('[data-drawer-cat]');
        const sections = drawer.querySelectorAll('[data-drawer-section]');
        filterBtns.forEach((b) => b.addEventListener('click', () => {
          const cat = b.dataset.drawerCat;
          filterBtns.forEach((x) => x.classList.toggle('active', x === b));
          sections.forEach((sec) => {
            sec.style.display = (cat === 'all' || sec.dataset.drawerSection === cat) ? 'flex' : 'none';
          });
        }));
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && drawer && drawer.classList.contains('open')) {
          e.preventDefault();
          closeDrawer();
          return;
        }
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          if (drawer) drawer.classList.contains('open') ? closeDrawer() : openDrawer();
        } else if (!drawer || !drawer.classList.contains('open')) {
          const keyMap = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '0': 10, '-': 11, '=': 12 };
          if (keyMap[e.key] && keyMap[e.key] <= MODULES_META.length) {
            switchModule(keyMap[e.key]);
          } else if (e.key === '[') {
            switchModule(Math.max(1, (appState.activeMod || 1) - 1));
          } else if (e.key === ']') {
            switchModule(Math.min(MODULES_META.length, (appState.activeMod || 1) + 1));
          }
        }
      });

      const jumpRoad = document.getElementById('btnJumpRoadmap');
      if (jumpRoad && config.roadmapModule) {
        jumpRoad.addEventListener('click', () => switchModule(config.roadmapModule, 'roadmapSection'));
      }

      const resetBtn = document.getElementById('btnResetProgress');
      if (resetBtn) {
        let confirmResetTimer = null;
        let confirmingReset = false;
        const setResetNormal = () => {
          confirmingReset = false;
          resetBtn.classList.remove('btn-danger-confirm');
          resetBtn.innerHTML = `<svg class="icon icon-sm" aria-hidden="true"><use href="#i-rotate"/></svg><span>รีเซ็ตความคืบหน้า</span>`;
        };
        resetBtn.addEventListener('click', () => {
          if (!confirmingReset) {
            confirmingReset = true;
            resetBtn.classList.add('btn-danger-confirm');
            resetBtn.innerHTML = `<svg class="icon icon-sm" aria-hidden="true"><use href="#i-alert"/></svg><span>กดอีกครั้งเพื่อยืนยันรีเซ็ต</span>`;
            clearTimeout(confirmResetTimer);
            confirmResetTimer = setTimeout(setResetNormal, 3500);
            return;
          }
          clearTimeout(confirmResetTimer);
          setResetNormal();
          appState.missions = {};
          appState.quizzes = {};
          appState.flags = defaultState().flags;
          saveState();
          MODULES_META.forEach((m) => { renderMissions(m.id); renderQuizzes(m.id); });
          if (typeof config.onReset === 'function') config.onReset();
          updateGlobalBadges();
          showToast('รีเซ็ตความคืบหน้าเรียบร้อยแล้ว');
        });
      }

      document.querySelectorAll('[data-goto-mod]').forEach((b) => {
        b.addEventListener('click', () => switchModule(Number(b.dataset.gotoMod)));
      });
    }

    let lastTs = global.performance ? global.performance.now() : Date.now();
    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (!simPaused) {
        redrawActiveModule(dt, ts / 1000);
      }
      global.requestAnimationFrame(loop);
    }

    const api = {
      get state() { return appState; },
      saveState,
      completeMission,
      switchModule,
      updateGlobalBadges,
      isPaused: () => simPaused,
      redraw: redrawActiveModule,
      bootstrap() {
        initThemeAndDrawer();
        initFormulaBars();
        MODULES_META.forEach((m) => { renderMissions(m.id); renderQuizzes(m.id); });
        if (typeof config.onInit === 'function') config.onInit(api);
        syncAllRangeTracks();
        updateGlobalBadges();
        switchModule(appState.activeMod || 1);
        global.addEventListener('resize', () => redrawActiveModule(0.016, (global.performance ? global.performance.now() : Date.now()) / 1000));
        global.requestAnimationFrame(loop);
      }
    };

    return api;
  }

  global.ATPLLabShell = {
    im,
    showToast,
    setBanner,
    syncRangeTrack,
    syncAllRangeTracks,
    prepCanvas,
    drawArrow,
    drawSubLabel,
    formatMathText,
    createLab
  };
})(window);
