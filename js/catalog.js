/**
 * js/catalog.js
 * Multi-section & multi-bank catalog loader (CAAT Bank + ATPL CAE Oxford).
 * Handles schema v1/v2 normalization, offline embedded data & assets, and question caching.
 */

(function (global) {
  'use strict';

  const questionCache = new Map();

  function getBankKey(section, bank) {
    const prefix = (section && section.storagePrefix) || '';
    return prefix + bank.subjectKey;
  }

  function resolveAssetSrc(src) {
    if (!src) return '';
    if (/^data:|^https?:\/\//i.test(src)) return src;
    const normalized = src.replace(/^\.\//, '');
    if (global.EMBEDDED_ASSETS) {
      if (global.EMBEDDED_ASSETS[src]) return global.EMBEDDED_ASSETS[src];
      if (global.EMBEDDED_ASSETS[normalized]) return global.EMBEDDED_ASSETS[normalized];
      if (global.EMBEDDED_ASSETS['./' + normalized]) return global.EMBEDDED_ASSETS['./' + normalized];
    }
    return src;
  }

  function normalizeImages(q) {
    const rawList = Array.isArray(q.images) ? q.images : (q.image ? [q.image] : []);
    return rawList
      .map((item, idx) => {
        if (typeof item === 'string') {
          return {
            src: resolveAssetSrc(item),
            caption: `Figure ${idx + 1}`,
            alt: `Question figure ${idx + 1}`
          };
        }
        if (item && item.src) {
          return {
            src: resolveAssetSrc(item.src),
            caption: item.caption || '',
            alt: item.alt || item.caption || `Question figure ${idx + 1}`
          };
        }
        return null;
      })
      .filter(Boolean);
  }

  function normalizeQuestions(rawQuestions) {
    if (!Array.isArray(rawQuestions)) return [];
    return rawQuestions.map((q, idx) => {
      const options = Array.isArray(q.options) ? q.options : [];
      let answerIdx = typeof q.answer === 'number' ? q.answer : -1;
      let correct = q.correct;

      if (!correct && answerIdx >= 0 && answerIdx < options.length) {
        correct = options[answerIdx];
      }
      if (answerIdx < 0 && correct) {
        answerIdx = options.indexOf(correct);
      }
      if (!correct && options.length > 0) {
        correct = options[0];
        answerIdx = 0;
      }

      return {
        ...q,
        id: q.id !== undefined && q.id !== null ? q.id : idx + 1,
        idKey: String(q.id !== undefined && q.id !== null ? q.id : idx + 1),
        topic: q.topic || 'General',
        topicName: q.topicName || q.topic || 'General',
        options,
        answer: answerIdx,
        correct: correct || '',
        LO: q.LO ? String(q.LO).trim() : '',
        difficulty: q.difficulty ? String(q.difficulty).trim() : '',
        cognitive: q.cognitive ? String(q.cognitive).trim() : '',
        verb: q.verb ? String(q.verb).trim() : '',
        explanation: q.explanation ? String(q.explanation).trim() : '',
        explanation_quick: q.explanation_quick ? String(q.explanation_quick).trim() : '',
        source: q.source && typeof q.source === 'object' ? q.source : null,
        images: normalizeImages(q)
      };
    });
  }

  async function loadCatalog(cacheBuster = '') {
    if (global.EMBEDDED_CATALOG && Array.isArray(global.EMBEDDED_CATALOG.sections)) {
      return global.EMBEDDED_CATALOG;
    }

    // Legacy offline fallback if only EMBEDDED_SUBJECTS exists
    if (global.EMBEDDED_SUBJECTS && Array.isArray(global.EMBEDDED_SUBJECTS)) {
      return wrapLegacySubjects(global.EMBEDDED_SUBJECTS);
    }

    try {
      const res = await fetch('./data/catalog.json' + cacheBuster);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.sections)) return data;
      }
    } catch (e) {
      console.warn('Could not load data/catalog.json, falling back to data/subjects.json:', e);
    }

    const fallbackRes = await fetch('./data/subjects.json' + cacheBuster);
    if (!fallbackRes.ok) {
      throw new Error(`HTTP ${fallbackRes.status} loading catalog`);
    }
    const subjects = await fallbackRes.json();
    return wrapLegacySubjects(subjects);
  }

  function wrapLegacySubjects(subjects) {
    const iconMap = {
      pof: 'plane',
      human_factors: 'activity',
      air_law: 'scale',
      meteorology: 'cloud-sun',
      mass_and_balance: 'weight'
    };
    return {
      schemaVersion: 2,
      sections: [
        {
          id: 'caat',
          name: 'CAAT / CATC Question Bank',
          shortName: 'CAAT Bank',
          badge: 'TCAR PEL Part-FCL Rev. 2025',
          description: 'คลังข้อสอบ CAAT / CATC',
          storagePrefix: '',
          accent: 'cyan',
          passMark: 75,
          banks: subjects.map((s) => ({
            subjectKey: s.id,
            code: s.code,
            title: s.title,
            shortTitle: s.title.replace(/^Subject\s+\d+\s*-\s*/i, ''),
            description: s.description || '',
            icon: iconMap[s.id] || 'book',
            file: s.file,
            questionCount: s.questionCount || 0,
            status: 'ready',
            suggestedKeywords: []
          }))
        }
      ]
    };
  }

  async function loadBankQuestions(section, bank, cacheBuster = '') {
    const bankKey = getBankKey(section, bank);
    if (questionCache.has(bankKey)) {
      return questionCache.get(bankKey);
    }

    if (bank.status !== 'ready') {
      return [];
    }

    let raw = null;
    if (global.EMBEDDED_DATA) {
      if (Array.isArray(global.EMBEDDED_DATA[bankKey])) {
        raw = global.EMBEDDED_DATA[bankKey];
      } else if (!section.storagePrefix && Array.isArray(global.EMBEDDED_DATA[bank.subjectKey])) {
        raw = global.EMBEDDED_DATA[bank.subjectKey];
      }
    }

    if (!raw) {
      const res = await fetch(bank.file + cacheBuster);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading ${bank.file}`);
      }
      raw = await res.json();
    }

    const normalized = normalizeQuestions(raw);
    questionCache.set(bankKey, normalized);
    return normalized;
  }

  function extractTopics(questions) {
    const map = new Map();
    for (const q of questions) {
      const code = q.topic || 'General';
      const name = q.topicName || code;
      if (!map.has(code)) {
        map.set(code, { code, name, count: 0 });
      }
      map.get(code).count++;
    }
    return Array.from(map.values()).sort((a, b) =>
      a.code.localeCompare(b.code, undefined, { numeric: true })
    );
  }

  function getSectionTotalQuestions(section) {
    if (!section || !Array.isArray(section.banks)) return 0;
    return section.banks.reduce((sum, b) => sum + (b.status === 'ready' ? (b.questionCount || 0) : 0), 0);
  }

  function getSectionReadyCount(section) {
    if (!section || !Array.isArray(section.banks)) return 0;
    return section.banks.filter((b) => b.status === 'ready').length;
  }

  global.QuizCatalog = {
    getBankKey,
    resolveAssetSrc,
    normalizeQuestions,
    loadCatalog,
    loadBankQuestions,
    extractTopics,
    getSectionTotalQuestions,
    getSectionReadyCount
  };
})(window);
