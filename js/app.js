/**
 * js/app.js
 * Slim Application Orchestrator for the Aviation MCQ Platform.
 * Wires Catalog, Storage, Sound, Modals, Views, Keyboard Shortcuts, Swipe Gestures, and Event Delegation.
 */

(function (global) {
  'use strict';

  const app = {
    // Multi-Section & Multi-Bank Catalog State
    catalog: null,
    sections: [],
    currentSection: null,
    currentBank: null,
    questions: [],
    topicMetadata: [],

    // Setup / Practice Configuration State
    mode: 'study',
    deckFilter: 'ready',          // 'ready' | 'all' for Subject Deck
    timerMode: 'stopwatch',       // 'stopwatch' | 'countdown'
    countdownRate: '1',           // '1' | '1.5' | 'custom' (minutes per question)
    customCountdownMins: 30,
    selectedTopics: new Set(),
    questionCount: 20,
    unattemptedOnly: false,
    mistakesOnly: false,
    bookmarksOnly: false,
    shuffleQuestions: true,
    isRetrySession: false,
    minMistakes: 1,

    // Active Session State
    sessionQuestions: [],
    currentIndex: 0,
    userAnswers: {},
    revealedInStudy: {},
    examSubmitted: false,
    timerInterval: null,
    timeElapsedSeconds: 0,
    countdownLimitSeconds: 0,
    _countdownWarned60: false,
    _countdownExpired: false,

    // Scoped User Progress (stringified IDs)
    attempted: new Set(),
    mistakes: new Set(),
    bookmarks: new Set(),
    examHistory: [],
    sessionMistakesList: [],

    // History & Review & Search UI State
    currentHistoryView: 'list',
    selectedHistoryIndex: null,
    activeHistoryDetailFilter: 'all',
    activeReviewFilter: 'all',
    reviewCurrentPage: 1,
    reviewFilteredList: [],

    searchScope: 'all',
    searchQuery: '',
    searchTopic: 'all',
    searchDifficulty: 'all',
    lastSearchResults: [],
    searchCurrentPage: 1,

    // Preferences
    theme: 'dark',
    fontSize: 'normal',

    get version() {
      return global.QuizConfig.VERSION;
    },

    get releaseDate() {
      return global.QuizConfig.RELEASE_DATE;
    },

    get cacheBuster() {
      return '?v=' + encodeURIComponent(this.version);
    },

    get bankKey() {
      if (!this.currentSection || !this.currentBank) return 'pof';
      return global.QuizCatalog.getBankKey(this.currentSection, this.currentBank);
    },

    // Backward-compatible getter alias
    get currentSubject() {
      return this.currentBank;
    },

    get currentSubjectId() {
      return this.bankKey;
    },

    async init() {
      this.initVersionInfo();
      this.initTheme();
      this.initFontSize();
      this.updateSoundUI();
      this.setupDelegatedEvents();
      this.setupDebouncedSearchHandlers();
      this.setupKeyboardShortcuts();
      this.setupSwipeGestures();

      global.QuizIcons.render(document);
      await this.loadCatalog();
    },

    initVersionInfo() {
      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setText('footerAppVersion', this.version);
      setText('footerAppDate', `Updated ${this.releaseDate}`);
    },

    /* ======================================================================
       CATALOG, SECTIONS & SUBJECT BANKS
       ====================================================================== */
    async loadCatalog() {
      try {
        this.catalog = await global.QuizCatalog.loadCatalog(this.cacheBuster);
        this.sections = this.catalog.sections || [];

        const params = new URLSearchParams(global.location ? global.location.search : '');
        const urlSection = params.get('section');
        const urlSubject = params.get('subject');

        const savedSectionId = global.QuizStorage.getActiveSection();
        const savedSubjectKey = global.QuizStorage.getActiveSubject();

        let targetSection = null;
        if (urlSection) {
          targetSection = this.sections.find((s) => s.id === urlSection) || null;
        }
        if (!targetSection && urlSubject) {
          targetSection = this.sections.find((s) =>
            (s.banks || []).some((b) => b.subjectKey === urlSubject && b.status === 'ready')
          ) || this.sections.find((s) =>
            (s.banks || []).some((b) => b.subjectKey === urlSubject)
          ) || null;
        }
        if (!targetSection) {
          targetSection = this.sections.find((s) => s.id === savedSectionId) || this.sections[0];
        }
        if (!targetSection) throw new Error('No sections available in catalog');

        const preferredSubject = urlSubject || savedSubjectKey;
        await this.switchSection(targetSection.id, preferredSubject, true);
      } catch (err) {
        console.error('Failed to load catalog:', err);
        const titleEl = document.getElementById('heroSubjectTitle');
        if (titleEl) titleEl.textContent = 'ไม่สามารถโหลดรายการคลังข้อสอบได้';
        global.QuizToast.error('ไม่สามารถโหลดไฟล์ data/catalog.json ได้ กรุณาตรวจสอบไฟล์ข้อมูล');
      }
    },

    async switchSection(sectionId, preferredSubjectKey = '', silent = false) {
      const section = this.sections.find((s) => s.id === sectionId);
      if (!section) return;

      if (!silent) global.QuizSound.click();

      const prevSubjectKey = preferredSubjectKey || (this.currentBank ? this.currentBank.subjectKey : '');
      this.currentSection = section;
      global.QuizStorage.setActiveSection(section.id);

      // Apply dynamic section accent (cyan for CAAT, indigo for ATPL CAE Oxford)
      document.documentElement.setAttribute('data-section-accent', section.accent || 'cyan');

      // Ensure we return to Dashboard if currently in Exam/Summary
      this._returnToSetupIfNeeded();

      // Match same subjectKey across sections seamlessly!
      const banks = section.banks || [];
      let targetBank = banks.find((b) => b.subjectKey === prevSubjectKey) ||
                       banks.find((b) => b.status === 'ready') ||
                       banks[0];

      global.QuizDashboardView.renderSectionSwitcher(this);

      if (targetBank) {
        await this.switchBank(targetBank.subjectKey, true);
      }
    },

    async switchBank(subjectKey, silent = false) {
      if (!this.currentSection) return;
      const bank = (this.currentSection.banks || []).find((b) => b.subjectKey === subjectKey);
      if (!bank) return;

      if (!silent) global.QuizSound.click();

      this.currentBank = bank;
      global.QuizStorage.setActiveSubject(bank.subjectKey);

      try {
        this.questions = await global.QuizCatalog.loadBankQuestions(this.currentSection, bank, this.cacheBuster);
        this.topicMetadata = global.QuizCatalog.extractTopics(this.questions);
        this.selectedTopics = new Set(this.topicMetadata.map((t) => t.code));

        // Reset bank-specific filters cleanly on bank switch
        this.unattemptedOnly = false;
        this.mistakesOnly = false;
        this.bookmarksOnly = false;
        this._syncFilterToggleInputs();

        // Load scoped user progress for this bankKey
        this.attempted = global.QuizStorage.getAttempted(this.bankKey);
        this.mistakes = global.QuizStorage.getMistakes(this.bankKey);
        this.bookmarks = global.QuizStorage.getBookmarks(this.bankKey);
        this.examHistory = global.QuizStorage.getHistory(this.bankKey);

        // Render Dashboard & Search helpers
        global.QuizDashboardView.renderSectionSwitcher(this);
        global.QuizDashboardView.renderSubjectSelectors(this);
        global.QuizDashboardView.renderWorkbenchVisibility(this);
        global.QuizDashboardView.renderLabCallout(this);
        global.QuizDashboardView.renderTelemetryAndStats(this);
        global.QuizDashboardView.renderTopicGrid(this);
        global.QuizDashboardView.renderModeAndTimerUI(this);
        global.QuizDashboardView.updateFilterSummary(this);
        global.QuizDashboardView.renderResumeBanner(this);

        global.QuizSearchView.populateTopicFilter(this);
        global.QuizSearchView.updateSearchPlaceholders(this);
      } catch (err) {
        console.error(`Failed to load bank ${this.bankKey}:`, err);
        global.QuizToast.error(`ไม่สามารถโหลดข้อสอบ ${bank.title} ได้ กรุณาตรวจสอบไฟล์ ${bank.file}`);
      }
    },

    handleSubjectChange(newSubjectKey) {
      this._returnToSetupIfNeeded();
      this.switchBank(newSubjectKey);
    },

    _returnToSetupIfNeeded() {
      const viewExam = document.getElementById('viewExam');
      const viewSummary = document.getElementById('viewSummary');
      const inExam = viewExam && !viewExam.classList.contains('hidden');
      const inSummary = viewSummary && !viewSummary.classList.contains('hidden');
      if (inExam) {
        this.autoSaveSession();
      }
      if (inExam || inSummary) {
        this.stopTimer();
        if (viewExam) viewExam.classList.add('hidden');
        if (viewSummary) viewSummary.classList.add('hidden');
        const viewSetup = document.getElementById('viewSetup');
        if (viewSetup) viewSetup.classList.remove('hidden');
      }
    },

    /* ======================================================================
       THEME, FONT SIZE, SOUND & OVERFLOW MENU
       ====================================================================== */
    initTheme() {
      this.theme = global.QuizStorage.getTheme();
      this.applyTheme();
    },

    toggleTheme() {
      this.theme = this.theme === 'dark' ? 'light' : 'dark';
      global.QuizStorage.setTheme(this.theme);
      this.applyTheme();
      global.QuizSound.click();
    },

    applyTheme() {
      const html = document.documentElement;
      const isLight = this.theme === 'light';
      html.classList.toggle('dark', !isLight);
      html.classList.toggle('light', isLight);

      const icon = document.getElementById('themeIcon');
      const btn = document.getElementById('themeToggleBtn');
      if (icon) {
        icon.setAttribute('data-lucide', isLight ? 'moon' : 'sun');
        if (btn) global.QuizIcons.render(btn);
      }
      if (btn) {
        btn.title = isLight ? 'สลับเป็น Dark Mode' : 'สลับเป็น Light Mode';
      }
    },

    initFontSize() {
      this.setFontSize(global.QuizStorage.getFontSize(), false);
    },

    setFontSize(size, playSound = true) {
      const sizes = global.QuizConfig.FONT_SIZES;
      if (!sizes.includes(size)) size = 'normal';
      this.fontSize = size;

      sizes.forEach((s) => document.documentElement.classList.remove('font-size-' + s));
      document.documentElement.classList.add('font-size-' + size);
      global.QuizStorage.setFontSize(size);

      const pct = global.QuizConfig.FONT_SIZE_LABELS[size] || '100%';
      const examInd = document.getElementById('fontSizeExamIndicator');
      if (examInd) examInd.textContent = pct;

      document.querySelectorAll('[data-action="set-font-size"]').forEach((btn) => {
        btn.setAttribute('data-active', String(btn.getAttribute('data-size') === size));
      });

      if (playSound) global.QuizSound.click();
    },

    adjustFontSizeStep(delta) {
      const sizes = global.QuizConfig.FONT_SIZES;
      const next = Math.max(0, Math.min(sizes.length - 1, sizes.indexOf(this.fontSize) + delta));
      this.setFontSize(sizes[next], true);
    },

    toggleSound() {
      global.QuizSound.enabled = !global.QuizSound.enabled;
      global.QuizStorage.setSoundEnabled(global.QuizSound.enabled);
      this.updateSoundUI();
      if (global.QuizSound.enabled) global.QuizSound.click();
    },

    updateSoundUI() {
      const icon = document.getElementById('soundIcon');
      const stateLabel = document.getElementById('soundStateLabel');
      const btn = document.getElementById('soundToggleBtn');
      const on = global.QuizSound.enabled;

      if (icon) {
        icon.setAttribute('data-lucide', on ? 'volume-2' : 'volume-x');
        if (btn) global.QuizIcons.render(btn);
      }
      if (stateLabel) {
        stateLabel.textContent = on ? 'ON' : 'OFF';
        stateLabel.className = `font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${on ? 'status-ok' : 'bg-muted text-ink-muted'}`;
      }
    },

    toggleHeaderMenu() {
      const dropdown = document.getElementById('headerOverflowDropdown');
      const btn = document.getElementById('headerOverflowBtn');
      if (!dropdown) return;
      const willOpen = dropdown.classList.contains('hidden');
      if (willOpen) {
        dropdown.classList.remove('hidden');
        if (btn) btn.setAttribute('aria-expanded', 'true');
        setTimeout(() => {
          this._outsideMenuHandler = (e) => {
            const wrap = document.getElementById('headerOverflowMenuWrap');
            if (wrap && !wrap.contains(e.target)) this.closeHeaderMenu();
          };
          document.addEventListener('click', this._outsideMenuHandler);
        }, 0);
      } else {
        this.closeHeaderMenu();
      }
    },

    closeHeaderMenu() {
      const dropdown = document.getElementById('headerOverflowDropdown');
      const btn = document.getElementById('headerOverflowBtn');
      if (dropdown) dropdown.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      if (this._outsideMenuHandler) {
        document.removeEventListener('click', this._outsideMenuHandler);
        this._outsideMenuHandler = null;
      }
    },

    /* ======================================================================
       SETUP CONFIGURATION & FILTERING
       ====================================================================== */
    saveUserData() {
      if (!this.currentBank) return;
      global.QuizStorage.saveAttempted(this.bankKey, this.attempted);
      global.QuizStorage.saveMistakes(this.bankKey, this.mistakes);
      global.QuizStorage.saveBookmarks(this.bankKey, this.bookmarks);
      global.QuizStorage.saveHistory(this.bankKey, this.examHistory);
      global.QuizDashboardView.renderTelemetryAndStats(this);
    },

    _syncFilterToggleInputs() {
      const setChecked = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.checked = Boolean(val);
      };
      setChecked('toggleUnattemptedOnly', this.unattemptedOnly);
      setChecked('toggleMistakesOnly', this.mistakesOnly);
      setChecked('toggleBookmarksOnly', this.bookmarksOnly);
      setChecked('toggleShuffleQuestions', this.shuffleQuestions);

      const minBox = document.getElementById('minMistakesContainer');
      if (minBox) minBox.classList.toggle('hidden', !this.mistakesOnly);
    },

    setMode(mode) {
      this.mode = mode === 'exam' ? 'exam' : 'study';
      global.QuizSound.click();
      global.QuizDashboardView.renderModeAndTimerUI(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    setTimerMode(timerMode) {
      this.timerMode = timerMode === 'countdown' ? 'countdown' : 'stopwatch';
      global.QuizSound.click();
      global.QuizDashboardView.renderModeAndTimerUI(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    setCountdownRate(rate) {
      this.countdownRate = String(rate);
      global.QuizSound.click();
      global.QuizDashboardView.renderModeAndTimerUI(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    setCustomCountdownMins(val) {
      const n = Math.max(1, Math.min(240, parseInt(val, 10) || 1));
      this.customCountdownMins = n;
      global.QuizDashboardView.updateFilterSummary(this);
    },

    computeCountdownMinutes(qCount) {
      if (this.countdownRate === 'custom') {
        return Math.max(1, this.customCountdownMins || 20);
      }
      const rate = parseFloat(this.countdownRate) || 1;
      return Math.max(1, Math.round(qCount * rate));
    },

    handleTopicToggle(code, checked) {
      if (checked) this.selectedTopics.add(code);
      else this.selectedTopics.delete(code);
      global.QuizDashboardView.renderTopicGrid(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    selectAllTopics(select) {
      global.QuizSound.click();
      this.selectedTopics = select ? new Set(this.topicMetadata.map((t) => t.code)) : new Set();
      global.QuizDashboardView.renderTopicGrid(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    selectMistakeTopicsOnly() {
      global.QuizSound.click();
      const mistakeTopics = new Set();
      for (const q of this.questions) {
        if (this.mistakes.has(q.idKey)) mistakeTopics.add(q.topic);
      }
      if (mistakeTopics.size === 0) {
        global.QuizToast.success('ยอดเยี่ยม! ยังไม่มีข้อที่ตอบผิดสะสมในวิชานี้');
        return;
      }
      this.selectedTopics = mistakeTopics;
      this.mistakesOnly = true;
      this.unattemptedOnly = false;
      this.bookmarksOnly = false;
      this._syncFilterToggleInputs();
      global.QuizDashboardView.renderTopicGrid(this);
      global.QuizDashboardView.renderTelemetryAndStats(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    toggleUnattemptedOnly() {
      const el = document.getElementById('toggleUnattemptedOnly');
      this.unattemptedOnly = el ? el.checked : false;
      if (this.unattemptedOnly && this.mistakesOnly) {
        this.mistakesOnly = false;
      }
      this._syncFilterToggleInputs();
      global.QuizDashboardView.updateFilterSummary(this);
    },

    toggleMistakesOnly() {
      const el = document.getElementById('toggleMistakesOnly');
      this.mistakesOnly = el ? el.checked : false;
      if (this.mistakesOnly && this.unattemptedOnly) {
        this.unattemptedOnly = false;
      }
      this._syncFilterToggleInputs();
      global.QuizDashboardView.renderTelemetryAndStats(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    setMinMistakes(n) {
      const val = Math.max(1, Math.min(99, parseInt(n, 10) || 1));
      this.minMistakes = val;

      document.querySelectorAll('[data-action="set-min-mistakes"]').forEach((btn) => {
        btn.setAttribute('data-active', String(Number(btn.getAttribute('data-value')) === val));
      });
      const input = document.getElementById('inputMinMistakes');
      if (input && parseInt(input.value, 10) !== val) input.value = val;
      const label = document.getElementById('minMistakesLabel');
      if (label) label.textContent = `≥ ${val} ครั้ง`;

      global.QuizDashboardView.renderTelemetryAndStats(this);
      global.QuizDashboardView.updateFilterSummary(this);
    },

    toggleBookmarksOnly() {
      const el = document.getElementById('toggleBookmarksOnly');
      this.bookmarksOnly = el ? el.checked : false;
      global.QuizDashboardView.updateFilterSummary(this);
    },

    toggleShuffleQuestions() {
      const el = document.getElementById('toggleShuffleQuestions');
      this.shuffleQuestions = el ? el.checked : true;
    },

    getFilteredCandidateQuestions() {
      let list = this.questions.filter((q) => this.selectedTopics.has(q.topic));
      if (this.unattemptedOnly) {
        list = list.filter((q) => !this.attempted.has(q.idKey));
      }
      if (this.mistakesOnly) {
        const minN = Math.max(1, parseInt(this.minMistakes, 10) || 1);
        const statsMap = global.QuizStorage.getQuestionStats(this.bankKey);
        list = list.filter((q) => {
          const rec = statsMap[q.idKey];
          const cnt = rec ? (rec.wrong || 0) : 0;
          const effective = Math.max(cnt, this.mistakes.has(q.idKey) ? 1 : 0);
          return effective >= minN;
        });
      }
      if (this.bookmarksOnly) {
        list = list.filter((q) => this.bookmarks.has(q.idKey));
      }
      return list;
    },

    updateQuestionCount(val) {
      const n = Math.max(1, parseInt(val, 10) || 1);
      this.questionCount = n;
      global.QuizDashboardView.updateFilterSummary(this);
    },

    setCountPreset(val) {
      global.QuizSound.click();
      const max = this.getFilteredCandidateQuestions().length;
      if (max === 0) return;
      const target = val === 'max' || val === 'all' ? max : Math.max(1, Math.min(Number(val) || max, max));
      this.questionCount = target;
      global.QuizDashboardView.updateFilterSummary(this);
    },

    /* ======================================================================
       QUICK LAUNCH & SESSION EXECUTION ENGINE
       ====================================================================== */
    startQuickSession(count = 10, mode = 'study') {
      if (!this.currentBank || this.currentBank.status !== 'ready') {
        global.QuizToast.info('คลังข้อสอบนี้ยังรอการ Import จาก PDF');
        return;
      }
      this.mode = mode;
      this.unattemptedOnly = false;
      this.mistakesOnly = false;
      this.bookmarksOnly = false;
      this.selectedTopics = new Set(this.topicMetadata.map((t) => t.code));
      this._syncFilterToggleInputs();
      this.questionCount = Math.min(count, this.questions.length);
      global.QuizDashboardView.renderModeAndTimerUI(this);
      global.QuizDashboardView.renderTopicGrid(this);
      global.QuizDashboardView.updateFilterSummary(this);
      this.startPracticeSession();
    },

    openMistakesManager() {
      if (this.mistakes.size === 0) {
        global.QuizToast.success('ยินดีด้วย! คุณยังไม่มีข้อที่ตอบผิดสะสมในวิชานี้');
        return;
      }
      // Fix: launch directly from actual mistakes list without conflicting dashboard filters!
      const mistakePool = this.questions.filter((q) => this.mistakes.has(q.idKey));
      if (mistakePool.length === 0) {
        global.QuizToast.info('ไม่พบข้อผิดที่ตรงกับคลังข้อสอบปัจจุบัน');
        return;
      }
      this.startPracticeSession(mistakePool, { isRetry: true, mode: 'study' });
    },

    openBookmarksManager() {
      if (this.bookmarks.size === 0) {
        global.QuizToast.info('คุณยังไม่ได้บุ๊กมาร์ก/Flag ข้อสอบไว้ในวิชานี้');
        return;
      }
      const bookmarkPool = this.questions.filter((q) => this.bookmarks.has(q.idKey));
      if (bookmarkPool.length === 0) {
        global.QuizToast.info('ไม่พบบุ๊กมาร์กในคลังข้อสอบปัจจุบัน');
        return;
      }
      this.startPracticeSession(bookmarkPool, { isRetry: false, mode: 'study' });
    },

    practiceTopicMistakes(topicCode) {
      const pool = this.questions.filter((q) => q.topic === topicCode && this.mistakes.has(q.idKey));
      if (pool.length === 0) {
        global.QuizToast.success('ไม่มีข้อที่ตอบผิดในบทนี้แล้ว!');
        return;
      }
      this.startPracticeSession(pool, { isRetry: true, mode: 'study' });
    },

    practiceTopic(topicCode) {
      const pool = this.questions.filter((q) => q.topic === topicCode);
      if (pool.length === 0) return;
      this.startPracticeSession(pool, { isRetry: false, mode: 'study' });
    },

    startPracticeSession(customList = null, opts = {}) {
      // Support legacy signature startPracticeSession(list, isRetryBool)
      const options = typeof opts === 'boolean' ? { isRetry: opts } : (opts || {});
      if (options.mode) {
        this.mode = options.mode;
      }

      global.QuizSound.click();
      this.isRetrySession = Boolean(options.isRetry || this.mistakesOnly);

      const candidatePool = Array.isArray(customList) ? customList : this.getFilteredCandidateQuestions();
      if (candidatePool.length === 0) {
        global.QuizToast.warning('ไม่พบข้อสอบที่ตรงกับเงื่อนไข กรุณาปรับตัวกรองใหม่');
        return;
      }

      let chosen = candidatePool.slice();
      if (this.shuffleQuestions) {
        chosen = global.QuizUtils.shuffleArray(chosen);
      }

      const count = Array.isArray(customList) ? chosen.length : Math.min(this.questionCount, chosen.length);
      chosen = chosen.slice(0, count);

      this.sessionQuestions = chosen.map((q) => ({
        ...q,
        shuffledOptions: global.QuizUtils.shuffleArray(q.options)
      }));

      this.currentIndex = 0;
      this.userAnswers = {};
      this.revealedInStudy = {};
      this.examSubmitted = false;
      this.timeElapsedSeconds = 0;
      this._countdownWarned60 = false;
      this._countdownExpired = false;

      if (this.mode === 'exam' && this.timerMode === 'countdown') {
        this.countdownLimitSeconds = this.computeCountdownMinutes(this.sessionQuestions.length) * 60;
      } else {
        this.countdownLimitSeconds = 0;
      }

      this._enterExamView();
      this.autoSaveSession();
    },

    _enterExamView() {
      const setHidden = (id, hidden) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', hidden);
      };
      setHidden('viewSetup', true);
      setHidden('viewSummary', true);
      setHidden('viewExam', false);

      this.startTimer();
      global.QuizExamView.renderQuestion(this);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    startTimer() {
      this.stopTimer();
      this._timerStartedAt = Date.now() - this.timeElapsedSeconds * 1000;
      this._lastAutoSaveSec = this.timeElapsedSeconds;

      const tick = () => {
        this.timeElapsedSeconds = Math.floor((Date.now() - this._timerStartedAt) / 1000);
        global.QuizExamView.updateTimerDisplay(this);

        // Countdown warning & auto-submit
        if (this.mode === 'exam' && this.timerMode === 'countdown' && this.countdownLimitSeconds > 0) {
          const remaining = this.countdownLimitSeconds - this.timeElapsedSeconds;
          if (remaining <= 60 && remaining > 0 && !this._countdownWarned60) {
            this._countdownWarned60 = true;
            global.QuizSound.warning();
            global.QuizToast.warning('เหลือเวลาทำข้อสอบอีก 1 นาที!');
          }
          if (remaining <= 0 && !this._countdownExpired) {
            this._countdownExpired = true;
            global.QuizSound.warning();
            global.QuizToast.warning('หมดเวลาทำข้อสอบ ระบบกำลังส่งคำตอบอัตโนมัติ');
            this.calculateAndShowSummary();
            return;
          }
        }

        if (this.timeElapsedSeconds - this._lastAutoSaveSec >= global.QuizConfig.AUTO_SAVE_INTERVAL_SEC) {
          this._lastAutoSaveSec = this.timeElapsedSeconds;
          this.autoSaveSession();
        }
      };

      tick();
      this.timerInterval = setInterval(tick, 1000);
    },

    stopTimer() {
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    },

    autoSaveSession() {
      if (!this.currentBank || !this.sessionQuestions.length) return;
      const viewExam = document.getElementById('viewExam');
      if (!viewExam || viewExam.classList.contains('hidden')) return;

      global.QuizStorage.saveSession(this.bankKey, {
        mode: this.mode,
        timerMode: this.timerMode,
        countdownLimitSeconds: this.countdownLimitSeconds,
        isRetrySession: this.isRetrySession,
        currentIndex: this.currentIndex,
        userAnswers: this.userAnswers,
        revealedInStudy: this.revealedInStudy,
        timeElapsedSeconds: this.timeElapsedSeconds,
        sessionQuestions: this.sessionQuestions
      });
    },

    resumeSession() {
      global.QuizSound.click();
      if (!this.currentBank) return;
      const session = global.QuizStorage.getSession(this.bankKey);
      if (!session || !Array.isArray(session.sessionQuestions) || session.sessionQuestions.length === 0) return;

      // Reconstruct full question objects from current bank (handles both compact v2 and legacy v1 sessions)
      const qById = new Map(this.questions.map((q) => [q.idKey, q]));
      const rebuilt = session.sessionQuestions
        .map((savedQ) => {
          const full = qById.get(String(savedQ.id));
          if (full) {
            return {
              ...full,
              shuffledOptions: Array.isArray(savedQ.shuffledOptions) && savedQ.shuffledOptions.length
                ? savedQ.shuffledOptions
                : full.options
            };
          }
          if (savedQ.question) {
            return global.QuizCatalog.normalizeQuestions([savedQ])[0];
          }
          return null;
        })
        .filter(Boolean);

      if (rebuilt.length === 0) {
        global.QuizStorage.clearSession(this.bankKey);
        global.QuizDashboardView.renderResumeBanner(this);
        global.QuizToast.warning('ไม่สามารถกู้คืนเซสชันเดิมได้ กรุณาเริ่มทำใหม่');
        return;
      }

      this.mode = session.mode || 'exam';
      this.timerMode = session.timerMode || 'stopwatch';
      this.countdownLimitSeconds = session.countdownLimitSeconds || 0;
      this.isRetrySession = Boolean(session.isRetrySession);
      this.sessionQuestions = rebuilt;
      this.currentIndex = Math.min(session.currentIndex || 0, rebuilt.length - 1);
      this.userAnswers = session.userAnswers || {};
      this.revealedInStudy = session.revealedInStudy || {};
      this.examSubmitted = false;
      this.timeElapsedSeconds = session.timeElapsedSeconds || 0;
      this._countdownWarned60 = false;
      this._countdownExpired = false;

      this._enterExamView();
    },

    discardSession() {
      global.QuizSound.click();
      global.QuizStorage.clearSession(this.bankKey);
      global.QuizDashboardView.renderResumeBanner(this);
      global.QuizToast.info('ลบเซสชันที่ค้างไว้แล้ว');
    },

    /* ======================================================================
       QUESTION INTERACTION (INSTANT REVEAL IN STUDY MODE)
       ====================================================================== */
    selectOptionByIndex(idx) {
      const q = this.sessionQuestions[this.currentIndex];
      if (!q || !q.shuffledOptions || idx < 0 || idx >= q.shuffledOptions.length) return;
      this.selectOption(q.shuffledOptions[idx]);
    },

    selectOption(optionText) {
      if (this.mode === 'study' && this.revealedInStudy[this.currentIndex]) return;

      global.QuizSound.click();
      this.userAnswers[this.currentIndex] = optionText;

      const q = this.sessionQuestions[this.currentIndex];
      if (q) this.attempted.add(q.idKey);

      if (this.mode === 'study') {
        const isFirstReveal = !this.revealedInStudy[this.currentIndex];
        this.revealedInStudy[this.currentIndex] = true;

        if (optionText === q.correct) {
          global.QuizSound.correct();
          if (isFirstReveal && !this.isRetrySession) {
            global.QuizStorage.recordQuestionAttempt(this.bankKey, q.id, true);
          }
          this.mistakes.delete(q.idKey);
        } else {
          global.QuizSound.incorrect();
          if (isFirstReveal && !this.isRetrySession) {
            global.QuizStorage.recordQuestionAttempt(this.bankKey, q.id, false);
          }
          this.mistakes.add(q.idKey);
        }
      }

      this.saveUserData();
      global.QuizExamView.renderQuestion(this);
      this.autoSaveSession();
    },

    triggerSlideAnimation(direction) {
      const card = document.getElementById('questionCardContainer');
      if (!card) return;
      card.classList.remove('animate-slide-left', 'animate-slide-right');
      void card.offsetWidth;
      if (direction === 'left') card.classList.add('animate-slide-left');
      else if (direction === 'right') card.classList.add('animate-slide-right');
    },

    nextQuestion() {
      global.QuizSound.click();
      if (this.currentIndex < this.sessionQuestions.length - 1) {
        this.currentIndex++;
        this.triggerSlideAnimation('left');
        global.QuizExamView.renderQuestion(this);
        this.autoSaveSession();
      } else {
        this.confirmFinishExam();
      }
    },

    prevQuestion() {
      global.QuizSound.click();
      if (this.currentIndex > 0) {
        this.currentIndex--;
        this.triggerSlideAnimation('right');
        global.QuizExamView.renderQuestion(this);
        this.autoSaveSession();
      }
    },

    jumpToQuestion(index) {
      global.QuizSound.click();
      if (index < 0 || index >= this.sessionQuestions.length) return;
      const dir = index > this.currentIndex ? 'left' : (index < this.currentIndex ? 'right' : null);
      this.currentIndex = index;
      if (dir) this.triggerSlideAnimation(dir);
      this.toggleGridDrawer(false);
      global.QuizExamView.renderQuestion(this);
      this.autoSaveSession();
    },

    toggleBookmarkCurrent() {
      const q = this.sessionQuestions[this.currentIndex];
      if (!q) return;
      if (this.bookmarks.has(q.idKey)) {
        this.bookmarks.delete(q.idKey);
      } else {
        this.bookmarks.add(q.idKey);
      }
      global.QuizSound.click();
      this.saveUserData();
      global.QuizExamView.renderQuestion(this);
      this.autoSaveSession();
    },

    toggleGridDrawer(show) {
      if (show) {
        global.QuizSound.click();
        global.QuizExamView.renderPalette(this);
        global.QuizModals.open('modalQuestionGrid');
      } else {
        global.QuizModals.close('modalQuestionGrid');
      }
    },

    confirmExitExam() {
      global.QuizSound.click();
      global.QuizModals.showConfirm({
        title: 'ออกจากหน้าทำข้อสอบ?',
        message: 'ความคืบหน้าของคุณจะถูกบันทึกไว้ในเครื่องอัตโนมัติ สามารถกลับมากด "ทำต่อ" ได้ตลอดเวลา',
        okText: 'กลับหน้าหลัก',
        cancelText: 'ทำต่อ',
        onOk: () => {
          this.stopTimer();
          this.autoSaveSession();
          this.goHome();
        }
      });
    },

    confirmFinishExam() {
      global.QuizSound.click();
      const total = this.sessionQuestions.length;
      const answeredCount = Object.keys(this.userAnswers).length;
      const unansweredCount = total - answeredCount;

      const msg = unansweredCount > 0
        ? `คุณตอบไปแล้ว ${answeredCount} จาก ${total} ข้อ (ยังเหลืออีก ${unansweredCount} ข้อที่ไม่ได้ตอบ) ต้องการส่งข้อสอบเลยหรือไม่?`
        : `คุณตอบครบทั้ง ${total} ข้อแล้ว พร้อมส่งคำตอบและดูผลวิเคราะห์คะแนนหรือไม่?`;

      global.QuizModals.showConfirm({
        title: 'ยืนยันการส่งข้อสอบ?',
        message: msg,
        okText: 'ส่งข้อสอบและดูผล',
        cancelText: 'ตรวจสอบอีกครั้ง',
        onOk: () => this.calculateAndShowSummary()
      });
    },

    /* ======================================================================
       SUMMARY & ANALYTICS
       ====================================================================== */
    calculateAndShowSummary() {
      this.stopTimer();
      this.examSubmitted = true;
      global.QuizSound.complete();

      if (this.currentBank) {
        global.QuizStorage.clearSession(this.bankKey);
      }

      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      const topicStats = {};
      this.topicMetadata.forEach((t) => {
        topicStats[t.code] = { name: t.name, total: 0, correct: 0, incorrect: 0, unanswered: 0 };
      });

      const sessionMistakesList = [];

      this.sessionQuestions.forEach((q, idx) => {
        const userAns = this.userAnswers[idx];
        if (!topicStats[q.topic]) {
          topicStats[q.topic] = { name: q.topicName || q.topic, total: 0, correct: 0, incorrect: 0, unanswered: 0 };
        }
        const t = topicStats[q.topic];
        t.total++;

        if (!userAns) {
          unansweredCount++;
          t.unanswered++;
          if (this.mode === 'exam') {
            this.mistakes.add(q.idKey);
            sessionMistakesList.push(q);
            if (!this.isRetrySession) {
              global.QuizStorage.recordQuestionAttempt(this.bankKey, q.id, false);
            }
          }
        } else {
          this.attempted.add(q.idKey);
          if (userAns === q.correct) {
            correctCount++;
            t.correct++;
            this.mistakes.delete(q.idKey);
            if (this.mode === 'exam' && !this.isRetrySession) {
              global.QuizStorage.recordQuestionAttempt(this.bankKey, q.id, true);
            }
          } else {
            incorrectCount++;
            t.incorrect++;
            this.mistakes.add(q.idKey);
            sessionMistakesList.push(q);
            if (this.mode === 'exam' && !this.isRetrySession) {
              global.QuizStorage.recordQuestionAttempt(this.bankKey, q.id, false);
            }
          }
        }
      });

      this.sessionMistakesList = sessionMistakesList;
      const total = this.sessionQuestions.length;
      const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const passMark = (this.currentSection && this.currentSection.passMark) || global.QuizConfig.PASS_MARK;
      const isPass = percentage >= passMark;

      const questionDetails = this.sessionQuestions.map((q, idx) => {
        const userAns = this.userAnswers[idx] || null;
        return {
          id: q.id,
          userAns,
          isCorrect: userAns === q.correct
        };
      });

      this.examHistory.unshift({
        date: new Date().toISOString(),
        mode: this.mode,
        total,
        correctCount,
        percentage,
        timeSpent: this.timeElapsedSeconds,
        isPass,
        questions: questionDetails
      });
      if (this.examHistory.length > global.QuizConfig.HISTORY_LIMIT) {
        this.examHistory = this.examHistory.slice(0, global.QuizConfig.HISTORY_LIMIT);
      }

      this.saveUserData();

      if (isPass) {
        global.QuizUtils.launchConfetti();
      }

      document.getElementById('viewExam').classList.add('hidden');
      document.getElementById('viewSetup').classList.add('hidden');
      document.getElementById('viewSummary').classList.remove('hidden');

      global.QuizSummaryView.renderSummaryHeader(this, {
        total,
        correctCount,
        incorrectCount,
        unansweredCount,
        percentage,
        timeSpent: this.timeElapsedSeconds,
        sessionMistakesCount: sessionMistakesList.length,
        topicStats
      });

      this.filterReviewList('all', 1, false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    filterReviewList(filterType, page = 1, shouldScroll = false) {
      this.activeReviewFilter = filterType;
      this.reviewFilteredList = global.QuizSummaryView.renderReviewFilterTabs(this);
      global.QuizSummaryView.renderReviewPage(this, page, shouldScroll);
    },

    goToReviewPage(targetPage) {
      global.QuizSound.click();
      global.QuizSummaryView.renderReviewPage(this, targetPage, true);
    },

    practiceSessionMistakes() {
      if (!this.sessionMistakesList || this.sessionMistakesList.length === 0) {
        global.QuizToast.success('ยอดเยี่ยม! ไม่มีข้อที่ตอบผิดในรอบนี้');
        return;
      }
      this.startPracticeSession(this.sessionMistakesList, { isRetry: true, mode: 'study' });
    },

    retakeCurrentConfig() {
      this.startPracticeSession(null, { isRetry: this.isRetrySession });
    },

    goHome() {
      global.QuizSound.click();
      this.stopTimer();
      this.isRetrySession = false;

      document.getElementById('viewExam').classList.add('hidden');
      document.getElementById('viewSummary').classList.add('hidden');
      document.getElementById('viewSetup').classList.remove('hidden');

      global.QuizDashboardView.renderSubjectSelectors(this);
      global.QuizDashboardView.renderTelemetryAndStats(this);
      global.QuizDashboardView.renderTopicGrid(this);
      global.QuizDashboardView.updateFilterSummary(this);
      global.QuizDashboardView.renderResumeBanner(this);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    clearAllData() {
      global.QuizSound.click();
      const label = this.currentBank ? this.currentBank.shortTitle || this.currentBank.title : 'วิชานี้';
      global.QuizModals.showConfirm({
        title: `รีเซ็ตข้อมูลวิชา ${label}?`,
        message: 'การดำเนินการนี้จะล้างประวัติการสอบ คลังข้อผิด บุ๊กมาร์ก และสถิติของวิชานี้ใน Section ปัจจุบันทั้งหมด (ไม่สามารถย้อนกลับได้)',
        okText: 'ล้างข้อมูลทั้งหมด',
        cancelText: 'ยกเลิก',
        danger: true,
        onOk: () => {
          global.QuizStorage.clearSubjectData(this.bankKey);
          this.attempted.clear();
          this.mistakes.clear();
          this.bookmarks.clear();
          this.examHistory = [];
          this.unattemptedOnly = false;
          this.mistakesOnly = false;
          this.bookmarksOnly = false;
          this._syncFilterToggleInputs();
          global.QuizDashboardView.renderSubjectSelectors(this);
          global.QuizDashboardView.renderTelemetryAndStats(this);
          global.QuizDashboardView.renderTopicGrid(this);
          global.QuizDashboardView.updateFilterSummary(this);
          global.QuizDashboardView.renderResumeBanner(this);
          global.QuizToast.success('ล้างข้อมูลความคืบหน้าของวิชานี้เรียบร้อยแล้ว');
        }
      });
    },

    /* ======================================================================
       EXAM HISTORY MODAL
       ====================================================================== */
    openHistoryModal() {
      global.QuizSound.click();
      this.currentHistoryView = 'list';
      this.selectedHistoryIndex = null;
      const mainView = document.getElementById('historyMainView');
      const detailView = document.getElementById('historyDetailView');
      if (mainView) mainView.classList.remove('hidden');
      if (detailView) detailView.classList.add('hidden');

      global.QuizHistoryView.renderList(this);
      global.QuizModals.open('modalExamHistory');
    },

    closeHistoryModal() {
      global.QuizModals.close('modalExamHistory');
      this.currentHistoryView = 'list';
      this.selectedHistoryIndex = null;
    },

    openHistoryDetail(attemptIdx) {
      global.QuizSound.click();
      const rec = this.examHistory ? this.examHistory[attemptIdx] : null;
      if (!rec) return;

      this.currentHistoryView = 'detail';
      this.selectedHistoryIndex = attemptIdx;
      this.activeHistoryDetailFilter = 'all';

      document.getElementById('historyMainView').classList.add('hidden');
      document.getElementById('historyDetailView').classList.remove('hidden');

      global.QuizHistoryView.renderDetail(this);
      const list = document.getElementById('historyDetailQuestionsList');
      if (list) list.scrollTop = 0;
    },

    backToHistoryList() {
      global.QuizSound.click();
      this.currentHistoryView = 'list';
      this.selectedHistoryIndex = null;

      document.getElementById('historyMainView').classList.remove('hidden');
      document.getElementById('historyDetailView').classList.add('hidden');
      global.QuizHistoryView.renderList(this);
    },

    filterHistoryDetail(filterType) {
      global.QuizSound.click();
      this.activeHistoryDetailFilter = filterType;
      ['all', 'incorrect', 'correct'].forEach((t) => {
        const btn = document.getElementById('historyTab' + t.charAt(0).toUpperCase() + t.slice(1));
        if (btn) btn.setAttribute('data-active', String(t === filterType));
      });
      global.QuizHistoryView.renderDetailQuestions(this);
    },

    /**
     * Fixed: cleanly launches Study Mode retry session using startPracticeSession()
     * instead of crashing on undefined this.shuffleArray / this.renderActiveQuestion.
     */
    practiceAttemptMistakes(attemptIdx) {
      const rec = this.examHistory ? this.examHistory[attemptIdx] : null;
      if (!rec || !Array.isArray(rec.questions)) return;

      const wrongKeys = new Set(rec.questions.filter((q) => !q.isCorrect).map((q) => String(q.id)));
      if (wrongKeys.size === 0) {
        global.QuizToast.success('รอบนี้ทำคะแนนเต็ม ไม่มีข้อที่ตอบผิดครับ!');
        return;
      }

      const pool = this.questions.filter((q) => wrongKeys.has(q.idKey));
      if (pool.length === 0) {
        global.QuizToast.warning('ไม่พบข้อสอบที่ตรงกันในคลังปัจจุบัน');
        return;
      }

      this.closeHistoryModal();
      this.startPracticeSession(pool, { isRetry: true, mode: 'study' });
    },

    toggleBookmarkByIdKey(idKey) {
      global.QuizSound.click();
      if (this.bookmarks.has(idKey)) this.bookmarks.delete(idKey);
      else this.bookmarks.add(idKey);
      this.saveUserData();
    },

    clearHistory() {
      global.QuizSound.click();
      if (!this.examHistory.length) return;
      const subTitle = this.currentBank ? this.currentBank.shortTitle || this.currentBank.title : 'วิชานี้';
      global.QuizModals.showConfirm({
        title: 'ล้างประวัติการสอบ?',
        message: `ต้องการลบประวัติการสอบ 20 ครั้งล่าสุดของ ${subTitle} หรือไม่? (คลังข้อผิดและบุ๊กมาร์กจะยังคงอยู่)`,
        okText: 'ล้างประวัติ',
        cancelText: 'ยกเลิก',
        danger: true,
        onOk: () => {
          global.QuizStorage.clearHistory(this.bankKey);
          this.examHistory = [];
          this.saveUserData();
          global.QuizHistoryView.renderList(this);
          global.QuizToast.success('ล้างประวัติการสอบเรียบร้อยแล้ว');
        }
      });
    },

    /* ======================================================================
       SEARCH & Q-SEARCH
       ====================================================================== */
    setupDebouncedSearchHandlers() {
      this._debouncedFullSearch = global.QuizUtils.debounce(() => {
        global.QuizSearchView.executeFullSearch(this);
      }, 170);

      this._debouncedQSearch = global.QuizUtils.debounce((val) => {
        global.QuizSearchView.executeQSearch(this, val);
      }, 120);
    },

    openSearchModal(initialQuery = '') {
      global.QuizSound.click();
      const input = document.getElementById('searchInputField');
      if (initialQuery && input) {
        input.value = initialQuery;
        this.searchQuery = initialQuery;
      }
      global.QuizModals.open('modalSearch', { focusSelector: '#searchInputField' });
      global.QuizSearchView.executeFullSearch(this);
    },

    closeSearchModal() {
      global.QuizModals.close('modalSearch');
    },

    handleSearchInput(val) {
      this.searchQuery = val;
      const clearBtn = document.getElementById('searchClearBtn');
      if (clearBtn) clearBtn.classList.toggle('hidden', !val);
      this._debouncedFullSearch();
    },

    clearSearchQuery() {
      const input = document.getElementById('searchInputField');
      if (input) {
        input.value = '';
        input.focus();
      }
      this.searchQuery = '';
      const clearBtn = document.getElementById('searchClearBtn');
      if (clearBtn) clearBtn.classList.add('hidden');
      global.QuizSearchView.executeFullSearch(this);
    },

    setSearchScope(scope) {
      this.searchScope = scope;
      global.QuizSound.click();
      global.QuizSearchView.executeFullSearch(this);
    },

    setSuggestedSearch(keyword) {
      const input = document.getElementById('searchInputField');
      if (input) {
        input.value = keyword;
        input.focus();
      }
      this.searchQuery = keyword;
      const clearBtn = document.getElementById('searchClearBtn');
      if (clearBtn) clearBtn.classList.remove('hidden');
      global.QuizSound.click();
      global.QuizSearchView.executeFullSearch(this);
    },

    startPracticeFromSearch(mode = 'study') {
      if (!this.lastSearchResults || this.lastSearchResults.length === 0) return;
      this.closeSearchModal();
      this.startPracticeSession(this.lastSearchResults, { mode });
    },

    openQSearch() {
      global.QuizSound.click();
      const panel = document.getElementById('qsearchPanel');
      global.QuizSearchView.renderQSearchEmpty();
      global.QuizModals.open('modalQSearch', { focusSelector: '#qsearchInput' });

      if (panel) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            panel.style.transform = 'translateY(0)';
          });
        });
      }
      global.QuizSearchView.setupQSearchSwipe(this);
    },

    closeQSearch() {
      const panel = document.getElementById('qsearchPanel');
      if (panel) panel.style.transform = 'translateY(100%)';
      setTimeout(() => {
        global.QuizModals.close('modalQSearch');
        const input = document.getElementById('qsearchInput');
        if (input) input.value = '';
        const clearBtn = document.getElementById('qsearchClearBtn');
        if (clearBtn) clearBtn.classList.add('hidden');
        global.QuizSearchView.renderQSearchEmpty();
      }, 250);
    },

    handleQSearchInput(val) {
      const clearBtn = document.getElementById('qsearchClearBtn');
      if (clearBtn) clearBtn.classList.toggle('hidden', !val);
      this._debouncedQSearch(val);
    },

    clearQSearch() {
      const input = document.getElementById('qsearchInput');
      if (input) {
        input.value = '';
        input.focus();
      }
      const clearBtn = document.getElementById('qsearchClearBtn');
      if (clearBtn) clearBtn.classList.add('hidden');
      global.QuizSearchView.renderQSearchEmpty();
    },

    /* ======================================================================
       DONATION, CONFIRM & TOAST PUBLIC COMPATIBILITY BRIDGES
       ====================================================================== */
    openDonationModal() {
      global.QuizSound.click();
      global.QuizModals.open('modalDonate');
    },

    closeDonationModal() {
      global.QuizSound.click();
      global.QuizModals.close('modalDonate');
    },

    closeConfirmModal(confirmed = false) {
      global.QuizModals.closeConfirm(confirmed);
    },

    copyPromptPay(num) {
      global.QuizModals.copyPromptPay(num);
    },

    showToast(msg, type = 'info', duration = 3200) {
      global.QuizToast.show(msg, type, duration);
    },

    /* ======================================================================
       CENTRALIZED EVENT DELEGATION, KEYBOARD SHORTCUTS & TOUCH SWIPE
       ====================================================================== */
    setupDelegatedEvents() {
      document.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;
        const action = target.getAttribute('data-action');

        switch (action) {
          case 'go-home':
            this.goHome();
            break;
          case 'switch-section':
            this.switchSection(target.getAttribute('data-section-id'));
            break;
          case 'switch-to-caat-same-subject':
            this.switchSection('caat', this.currentBank ? this.currentBank.subjectKey : 'pof');
            break;
          case 'select-bank':
            this.switchBank(target.getAttribute('data-subject-key'));
            break;
          case 'set-deck-filter':
            this.deckFilter = target.getAttribute('data-filter') || 'ready';
            global.QuizSound.click();
            global.QuizDashboardView.renderSubjectSelectors(this);
            break;
          case 'set-mode':
            this.setMode(target.getAttribute('data-mode'));
            break;
          case 'set-timer-mode':
            this.setTimerMode(target.getAttribute('data-timer-mode'));
            break;
          case 'set-countdown-rate':
            this.setCountdownRate(target.getAttribute('data-rate'));
            break;
          case 'set-count-preset':
            this.setCountPreset(target.getAttribute('data-preset'));
            break;
          case 'select-all-topics':
            this.selectAllTopics(true);
            break;
          case 'clear-all-topics':
            this.selectAllTopics(false);
            break;
          case 'select-mistake-topics':
            this.selectMistakeTopicsOnly();
            break;
          case 'practice-topic-mistakes':
            e.preventDefault();
            e.stopPropagation();
            this.practiceTopicMistakes(target.getAttribute('data-topic'));
            break;
          case 'practice-topic':
            this.practiceTopic(target.getAttribute('data-topic'));
            break;
          case 'set-min-mistakes':
            this.setMinMistakes(target.getAttribute('data-value'));
            break;
          case 'quick-start':
            this.startQuickSession(Number(target.getAttribute('data-count')), target.getAttribute('data-mode'));
            break;
          case 'start-practice':
            this.startPracticeSession();
            break;
          case 'resume-session':
            this.resumeSession();
            break;
          case 'discard-session':
            this.discardSession();
            break;
          case 'open-mistakes':
            this.closeHeaderMenu();
            this.openMistakesManager();
            break;
          case 'open-bookmarks':
            this.closeHeaderMenu();
            this.openBookmarksManager();
            break;
          case 'open-history':
            this.closeHeaderMenu();
            this.openHistoryModal();
            break;
          case 'open-search':
            this.openSearchModal();
            break;
          case 'open-qsearch':
            this.closeHeaderMenu();
            this.openQSearch();
            break;
          case 'open-donate':
            this.closeHeaderMenu();
            this.openDonationModal();
            break;
          case 'toggle-theme':
            this.toggleTheme();
            break;
          case 'toggle-sound':
            this.toggleSound();
            break;
          case 'toggle-header-menu':
            this.toggleHeaderMenu();
            break;
          case 'set-font-size':
            this.setFontSize(target.getAttribute('data-size'), true);
            break;
          case 'font-step':
            this.adjustFontSizeStep(Number(target.getAttribute('data-delta')));
            break;
          case 'clear-all-data':
            this.clearAllData();
            break;
          // Exam view
          case 'confirm-exit':
            this.confirmExitExam();
            break;
          case 'confirm-finish':
            this.confirmFinishExam();
            break;
          case 'toggle-bookmark':
            this.toggleBookmarkCurrent();
            break;
          case 'open-grid':
            this.toggleGridDrawer(true);
            break;
          case 'close-grid':
            this.toggleGridDrawer(false);
            break;
          case 'select-option':
            this.selectOptionByIndex(Number(target.getAttribute('data-option-index')));
            break;
          case 'prev-question':
            this.prevQuestion();
            break;
          case 'next-question':
            this.nextQuestion();
            break;
          case 'jump-question':
            this.jumpToQuestion(Number(target.getAttribute('data-index')));
            break;
          // Summary view
          case 'retake-config':
            this.retakeCurrentConfig();
            break;
          case 'practice-session-mistakes':
            this.practiceSessionMistakes();
            break;
          case 'filter-review':
            global.QuizSound.click();
            this.filterReviewList(target.getAttribute('data-filter'), 1, false);
            break;
          case 'review-page':
            this.goToReviewPage(Number(target.getAttribute('data-page')));
            break;
          // History modal
          case 'close-history':
            this.closeHistoryModal();
            break;
          case 'open-history-detail':
            this.openHistoryDetail(Number(target.getAttribute('data-history-index')));
            break;
          case 'back-history-list':
            this.backToHistoryList();
            break;
          case 'filter-history-detail':
            this.filterHistoryDetail(target.getAttribute('data-filter'));
            break;
          case 'practice-attempt-mistakes':
            this.practiceAttemptMistakes(Number(target.getAttribute('data-history-index')));
            break;
          case 'clear-history':
            this.clearHistory();
            break;
          case 'toggle-bookmark-history':
            e.stopPropagation();
            this.toggleBookmarkByIdKey(target.getAttribute('data-qid'));
            global.QuizHistoryView.renderDetailQuestions(this);
            break;
          // Search & Q-Search modals
          case 'close-search':
            this.closeSearchModal();
            break;
          case 'clear-search':
            this.clearSearchQuery();
            break;
          case 'set-search-scope':
            this.setSearchScope(target.getAttribute('data-scope'));
            break;
          case 'suggested-search':
            this.setSuggestedSearch(target.getAttribute('data-keyword'));
            break;
          case 'search-page':
            global.QuizSound.click();
            global.QuizSearchView.renderFullSearchPage(this, Number(target.getAttribute('data-page')), true);
            break;
          case 'practice-search':
            this.startPracticeFromSearch(target.getAttribute('data-mode'));
            break;
          case 'toggle-bookmark-search':
            e.stopPropagation();
            this.toggleBookmarkByIdKey(target.getAttribute('data-qid'));
            global.QuizSearchView.renderFullSearchPage(this, this.searchCurrentPage, false);
            break;
          case 'close-qsearch':
            this.closeQSearch();
            break;
          case 'clear-qsearch':
            this.clearQSearch();
            break;
          // Donate / Lightbox / Modals
          case 'close-donate':
            this.closeDonationModal();
            break;
          case 'copy-promptpay':
            this.copyPromptPay();
            break;
          case 'open-lightbox':
            global.QuizSound.click();
            global.QuizModals.openLightbox(
              target.getAttribute('data-src'),
              target.getAttribute('data-caption') || '',
              target.getAttribute('data-alt') || ''
            );
            break;
          case 'close-lightbox':
            global.QuizModals.closeLightbox();
            break;
          case 'lightbox-zoom':
            global.QuizModals.cycleLightboxZoom(
              target.getAttribute('data-step') === 'reset'
                ? 'reset'
                : (target.hasAttribute('data-step') ? Number(target.getAttribute('data-step')) : null)
            );
            break;
          case 'close-confirm-backdrop':
            if (e.target === target) global.QuizModals.closeConfirm(false);
            break;
          case 'close-modal-backdrop':
            if (e.target === target) {
              const id = target.id;
              if (id === 'modalQSearch') this.closeQSearch();
              else global.QuizModals.close(id);
            }
            break;
          default:
            break;
        }
      });

      // Change & Input delegation
      document.addEventListener('change', (e) => {
        const t = e.target;
        if (!t) return;
        if (t.id === 'headerSubjectSelect' || t.id === 'dashboardSubjectSelect') {
          this.handleSubjectChange(t.value);
        } else if (t.getAttribute('data-action') === 'toggle-topic') {
          this.handleTopicToggle(t.getAttribute('data-topic'), t.checked);
        } else if (t.id === 'toggleUnattemptedOnly') {
          this.toggleUnattemptedOnly();
        } else if (t.id === 'toggleMistakesOnly') {
          this.toggleMistakesOnly();
        } else if (t.id === 'toggleBookmarksOnly') {
          this.toggleBookmarksOnly();
        } else if (t.id === 'toggleShuffleQuestions') {
          this.toggleShuffleQuestions();
        } else if (t.id === 'searchFilterTopic' || t.id === 'searchFilterDifficulty') {
          global.QuizSearchView.executeFullSearch(this);
        }
      });

      document.addEventListener('input', (e) => {
        const t = e.target;
        if (!t) return;
        if (t.id === 'countSlider') {
          this.updateQuestionCount(t.value);
        } else if (t.id === 'inputMinMistakes') {
          this.setMinMistakes(t.value);
        } else if (t.id === 'inputCustomCountdownMins') {
          this.setCustomCountdownMins(t.value);
        } else if (t.id === 'searchInputField') {
          this.handleSearchInput(t.value);
        } else if (t.id === 'qsearchInput') {
          this.handleQSearchInput(t.value);
        }
      });
    },

    setupKeyboardShortcuts() {
      window.addEventListener('keydown', (e) => {
        // Ctrl+K / Cmd+K toggles Search Modal
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (global.QuizModals.isOpen('modalSearch')) {
            this.closeSearchModal();
          } else {
            this.openSearchModal();
          }
          return;
        }

        if (e.key === 'Escape') {
          this.closeHeaderMenu();
          if (global.QuizModals.closeTop()) return;
        }

        if (global.QuizModals.isAnyOpen()) return;

        // Ignore typing in form controls
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        const viewExam = document.getElementById('viewExam');
        if (!viewExam || viewExam.classList.contains('hidden')) return;

        const q = this.sessionQuestions[this.currentIndex];
        if (!q) return;

        const key = e.key.toUpperCase();
        const optMap = { '1': 0, A: 0, '2': 1, B: 1, '3': 2, C: 2, '4': 3, D: 3, '5': 4, E: 4 };

        if (key in optMap) {
          e.preventDefault();
          this.selectOptionByIndex(optMap[key]);
        } else if (key === 'F') {
          e.preventDefault();
          this.toggleBookmarkCurrent();
        } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          this.nextQuestion();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.prevQuestion();
        }
      });
    },

    setupSwipeGestures() {
      const card = document.getElementById('questionCardContainer');
      if (!card) return;

      let startX = 0;
      let startY = 0;
      let startTime = 0;

      card.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTime = Date.now();
      }, { passive: true });

      card.addEventListener('touchend', (e) => {
        if (!startX && !startY) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        const elapsed = Date.now() - startTime;
        startX = 0;
        startY = 0;

        if (elapsed > 600) return;
        if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          if (dx < 0) this.nextQuestion();
          else this.prevQuestion();
        }
      }, { passive: true });
    }
  };

  global.app = app;

  document.addEventListener('DOMContentLoaded', () => {
    app.init();
  });
})(window);
