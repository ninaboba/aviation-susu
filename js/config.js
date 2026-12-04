/**
 * js/config.js
 * Single source of truth for application version, constants, and settings.
 */

(function (global) {
  'use strict';

  global.QuizConfig = {
    VERSION: 'v3.0.0',
    RELEASE_DATE: '02 Dec 2026',
    PASS_MARK: 75,
    HISTORY_LIMIT: 20,
    PAGE_SIZE: 10,
    MIN_SEARCH_LENGTH: 3,
    MIN_QSEARCH_LENGTH: 2,
    QSEARCH_MAX_RESULTS: 30,
    AUTO_SAVE_INTERVAL_SEC: 10,
    FONT_SIZES: ['sm', 'normal', 'lg', 'xl'],
    FONT_SIZE_LABELS: {
      sm: '90%',
      normal: '100%',
      lg: '115%',
      xl: '130%'
    },
    DONATION: {
      promptPayRaw: '0825743651',
      promptPayFormatted: '082-574-3651',
      qrPath: './donate_qr.jpg'
    }
  };
})(window);
