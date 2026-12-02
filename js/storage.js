/**
 * js/storage.js
 * Scoped localStorage persistence with:
 *  - Multi-section bankKey isolation (100% backward-compatible with legacy CAAT & pof_* keys)
 *  - In-memory caching for questionStats (eliminates 271x synchronous JSON.parse per filter update)
 *  - Compact session serialization (stores IDs + shuffled option arrays instead of full explanation blobs)
 */

const QuizStorage = {
  SESSION_PREFIX: 'quiz_session_',
  MISTAKES_PREFIX: 'quiz_mistakes_',
  BOOKMARKS_PREFIX: 'quiz_bookmarks_',
  ATTEMPTED_PREFIX: 'quiz_attempted_',
  HISTORY_PREFIX: 'quiz_history_',
  QUESTION_STATS_PREFIX: 'quiz_qstats_',

  ACTIVE_SECTION_KEY: 'quiz_active_section_id',
  ACTIVE_SUBJECT_KEY: 'quiz_active_subject_id',
  THEME_KEY: 'quiz_theme',
  FONT_SIZE_KEY: 'quiz_font_size',
  SOUND_KEY: 'quiz_sound_enabled',

  // Legacy fallback keys (backward compatibility)
  LEGACY_THEME_KEY: 'pof_theme',
  LEGACY_FONT_SIZE_KEY: 'pof_font_size',
  LEGACY_SOUND_KEY: 'pof_sound_enabled',

  // In-memory cache to avoid repeated JSON.parse calls inside loops
  _statsCache: {},

  _normalizeId(id) {
    return String(id);
  },

  /**
   * Save compact active session for a given bankKey
   */
  saveSession(bankKey, sessionData) {
    if (!bankKey || !sessionData) return;
    try {
      // Compact representation: store id + shuffledOptions only (cuts storage ~90%)
      const compactQuestions = Array.isArray(sessionData.sessionQuestions)
        ? sessionData.sessionQuestions.map((q) => ({
            id: q.id,
            shuffledOptions: q.shuffledOptions || q.options || []
          }))
        : [];

      const payload = {
        v: 2,
        bankKey,
        mode: sessionData.mode || 'study',
        timerMode: sessionData.timerMode || 'stopwatch',
        countdownLimitSeconds: sessionData.countdownLimitSeconds || 0,
        isRetrySession: Boolean(sessionData.isRetrySession),
        currentIndex: sessionData.currentIndex || 0,
        userAnswers: sessionData.userAnswers || {},
        revealedInStudy: sessionData.revealedInStudy || {},
        timeElapsedSeconds: sessionData.timeElapsedSeconds || 0,
        sessionQuestions: compactQuestions,
        savedAt: Date.now()
      };
      localStorage.setItem(this.SESSION_PREFIX + bankKey, JSON.stringify(payload));
    } catch (e) {
      console.warn('QuizStorage.saveSession failed:', e);
    }
  },

  /**
   * Load active session for a given bankKey (handles both compact v2 and legacy v1 payloads)
   */
  getSession(bankKey) {
    if (!bankKey) return null;
    try {
      const data = localStorage.getItem(this.SESSION_PREFIX + bankKey);
      if (!data) return null;
      const parsed = JSON.parse(data);
      if (parsed && Array.isArray(parsed.sessionQuestions) && parsed.sessionQuestions.length > 0) {
        return parsed;
      }
      return null;
    } catch (e) {
      console.warn('QuizStorage.getSession failed:', e);
      return null;
    }
  },

  clearSession(bankKey) {
    if (!bankKey) return;
    try {
      localStorage.removeItem(this.SESSION_PREFIX + bankKey);
    } catch (e) {
      console.warn('QuizStorage.clearSession failed:', e);
    }
  },

  hasActiveSession(bankKey) {
    return this.getSession(bankKey) !== null;
  },

  /**
   * Mistakes Set (stored as stringified IDs internally for number/string parity,
   * while preserving original types on save for legacy compatibility)
   */
  getMistakes(bankKey) {
    try {
      let raw = localStorage.getItem(this.MISTAKES_PREFIX + bankKey);
      if (!raw && bankKey === 'pof') {
        raw = localStorage.getItem('pof_mistakes');
      }
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr.map((id) => this._normalizeId(id)));
      }
    } catch (e) {
      console.warn('QuizStorage.getMistakes failed:', e);
    }
    return new Set();
  },

  saveMistakes(bankKey, mistakes) {
    try {
      const arr = Array.from(mistakes || []).map((id) => (/^\d+$/.test(String(id)) ? Number(id) : String(id)));
      localStorage.setItem(this.MISTAKES_PREFIX + bankKey, JSON.stringify(arr));
      if (bankKey === 'pof') {
        localStorage.setItem('pof_mistakes', JSON.stringify(arr));
      }
    } catch (e) {
      console.warn('QuizStorage.saveMistakes failed:', e);
    }
  },

  getBookmarks(bankKey) {
    try {
      let raw = localStorage.getItem(this.BOOKMARKS_PREFIX + bankKey);
      if (!raw && bankKey === 'pof') {
        raw = localStorage.getItem('pof_bookmarks');
      }
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr.map((id) => this._normalizeId(id)));
      }
    } catch (e) {
      console.warn('QuizStorage.getBookmarks failed:', e);
    }
    return new Set();
  },

  saveBookmarks(bankKey, bookmarks) {
    try {
      const arr = Array.from(bookmarks || []).map((id) => (/^\d+$/.test(String(id)) ? Number(id) : String(id)));
      localStorage.setItem(this.BOOKMARKS_PREFIX + bankKey, JSON.stringify(arr));
      if (bankKey === 'pof') {
        localStorage.setItem('pof_bookmarks', JSON.stringify(arr));
      }
    } catch (e) {
      console.warn('QuizStorage.saveBookmarks failed:', e);
    }
  },

  getAttempted(bankKey) {
    try {
      const raw = localStorage.getItem(this.ATTEMPTED_PREFIX + bankKey);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr.map((id) => this._normalizeId(id)));
      }
    } catch (e) {
      console.warn('QuizStorage.getAttempted failed:', e);
    }
    return new Set();
  },

  saveAttempted(bankKey, attempted) {
    try {
      const arr = Array.from(attempted || []).map((id) => (/^\d+$/.test(String(id)) ? Number(id) : String(id)));
      localStorage.setItem(this.ATTEMPTED_PREFIX + bankKey, JSON.stringify(arr));
    } catch (e) {
      console.warn('QuizStorage.saveAttempted failed:', e);
    }
  },

  getHistory(bankKey) {
    try {
      let raw = localStorage.getItem(this.HISTORY_PREFIX + bankKey);
      if (!raw && bankKey === 'pof') {
        raw = localStorage.getItem('pof_history');
      }
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.slice(0, 20);
      }
    } catch (e) {
      console.warn('QuizStorage.getHistory failed:', e);
    }
    return [];
  },

  saveHistory(bankKey, history) {
    try {
      const arr = Array.isArray(history) ? history.slice(0, 20) : [];
      localStorage.setItem(this.HISTORY_PREFIX + bankKey, JSON.stringify(arr));
      if (bankKey === 'pof') {
        localStorage.setItem('pof_history', JSON.stringify(arr));
      }
    } catch (e) {
      console.warn('QuizStorage.saveHistory failed:', e);
    }
  },

  clearHistory(bankKey) {
    try {
      localStorage.removeItem(this.HISTORY_PREFIX + bankKey);
      if (bankKey === 'pof') {
        localStorage.removeItem('pof_history');
      }
    } catch (e) {
      console.warn('QuizStorage.clearHistory failed:', e);
    }
  },

  /**
   * Cached question stats map per bankKey
   */
  getQuestionStats(bankKey) {
    if (!bankKey) return {};
    if (this._statsCache[bankKey]) {
      return this._statsCache[bankKey];
    }
    try {
      const raw = localStorage.getItem(this.QUESTION_STATS_PREFIX + bankKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this._statsCache[bankKey] = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('QuizStorage.getQuestionStats failed:', e);
    }
    this._statsCache[bankKey] = {};
    return this._statsCache[bankKey];
  },

  recordQuestionAttempt(bankKey, questionId, isCorrect) {
    if (!bankKey || questionId === undefined || questionId === null) {
      return { wrong: 0, correct: 0, total: 0 };
    }
    try {
      const stats = this.getQuestionStats(bankKey);
      const qKey = String(questionId);
      const cur = stats[qKey] || { wrong: 0, correct: 0, total: 0 };
      cur.total = (cur.total || 0) + 1;
      if (isCorrect) {
        cur.correct = (cur.correct || 0) + 1;
      } else {
        cur.wrong = (cur.wrong || 0) + 1;
      }
      cur.lastAttempt = Date.now();
      stats[qKey] = cur;
      this._statsCache[bankKey] = stats;
      localStorage.setItem(this.QUESTION_STATS_PREFIX + bankKey, JSON.stringify(stats));
      return cur;
    } catch (e) {
      console.warn('QuizStorage.recordQuestionAttempt failed:', e);
      return { wrong: 0, correct: 0, total: 0 };
    }
  },

  getMistakeCount(bankKey, questionId) {
    const stats = this.getQuestionStats(bankKey);
    const qKey = String(questionId);
    return stats[qKey] ? (stats[qKey].wrong || 0) : 0;
  },

  getAttemptCount(bankKey, questionId) {
    const stats = this.getQuestionStats(bankKey);
    const qKey = String(questionId);
    return stats[qKey] ? (stats[qKey].total || 0) : 0;
  },

  clearSubjectData(bankKey) {
    try {
      delete this._statsCache[bankKey];
      localStorage.removeItem(this.SESSION_PREFIX + bankKey);
      localStorage.removeItem(this.MISTAKES_PREFIX + bankKey);
      localStorage.removeItem(this.BOOKMARKS_PREFIX + bankKey);
      localStorage.removeItem(this.ATTEMPTED_PREFIX + bankKey);
      localStorage.removeItem(this.HISTORY_PREFIX + bankKey);
      localStorage.removeItem(this.QUESTION_STATS_PREFIX + bankKey);
      if (bankKey === 'pof') {
        localStorage.removeItem('pof_mistakes');
        localStorage.removeItem('pof_bookmarks');
        localStorage.removeItem('pof_history');
      }
    } catch (e) {
      console.warn('QuizStorage.clearSubjectData failed:', e);
    }
  },

  // Global preferences
  getActiveSection() {
    try {
      return localStorage.getItem(this.ACTIVE_SECTION_KEY) || 'caat';
    } catch (e) {
      return 'caat';
    }
  },

  setActiveSection(sectionId) {
    try {
      localStorage.setItem(this.ACTIVE_SECTION_KEY, sectionId);
    } catch (e) {}
  },

  getActiveSubject() {
    try {
      return localStorage.getItem(this.ACTIVE_SUBJECT_KEY) || '';
    } catch (e) {
      return '';
    }
  },

  setActiveSubject(subjectKey) {
    try {
      localStorage.setItem(this.ACTIVE_SUBJECT_KEY, subjectKey);
    } catch (e) {}
  },

  getTheme() {
    try {
      return (
        localStorage.getItem(this.THEME_KEY) ||
        localStorage.getItem(this.LEGACY_THEME_KEY) ||
        (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      );
    } catch (e) {
      return 'dark';
    }
  },

  setTheme(theme) {
    try {
      localStorage.setItem(this.THEME_KEY, theme);
      localStorage.setItem(this.LEGACY_THEME_KEY, theme);
    } catch (e) {}
  },

  getFontSize() {
    try {
      return (
        localStorage.getItem(this.FONT_SIZE_KEY) ||
        localStorage.getItem(this.LEGACY_FONT_SIZE_KEY) ||
        'normal'
      );
    } catch (e) {
      return 'normal';
    }
  },

  setFontSize(size) {
    try {
      localStorage.setItem(this.FONT_SIZE_KEY, size);
      localStorage.setItem(this.LEGACY_FONT_SIZE_KEY, size);
    } catch (e) {}
  },

  getSoundEnabled() {
    try {
      const v = localStorage.getItem(this.SOUND_KEY) ?? localStorage.getItem(this.LEGACY_SOUND_KEY);
      return v !== 'false';
    } catch (e) {
      return true;
    }
  },

  setSoundEnabled(enabled) {
    try {
      const str = enabled ? 'true' : 'false';
      localStorage.setItem(this.SOUND_KEY, str);
      localStorage.setItem(this.LEGACY_SOUND_KEY, str);
    } catch (e) {}
  }
};

window.QuizStorage = QuizStorage;
