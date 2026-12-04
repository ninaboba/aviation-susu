/**
 * js/components/toast.js
 * Non-blocking accessible toast notification system (replaces all window.alert calls).
 */

(function (global) {
  'use strict';

  const ICON_BY_TYPE = {
    info: { name: 'info', cls: 'text-sky-500' },
    success: { name: 'check-circle-2', cls: 'text-emerald-500' },
    warning: { name: 'alert-triangle', cls: 'text-amber-500' },
    error: { name: 'x-circle', cls: 'text-rose-500' }
  };

  function ensureContainer() {
    let el = document.getElementById('toastContainer');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toastContainer';
      el.className = 'toast-container';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function show(message, type = 'info', duration = 3200) {
    const container = ensureContainer();
    const spec = ICON_BY_TYPE[type] || ICON_BY_TYPE.info;
    const toast = document.createElement('div');
    toast.className = 'toast-item';
    toast.setAttribute('data-type', ICON_BY_TYPE[type] ? type : 'info');

    const iconHtml = global.QuizIcons
      ? global.QuizIcons.svgString(spec.name, `w-4 h-4 ${spec.cls}`)
      : '';
    toast.innerHTML = `${iconHtml}<span class="toast-text leading-snug"></span>`;
    toast.querySelector('.toast-text').textContent = message;

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      toast.classList.remove('toast-show');
      setTimeout(() => toast.remove(), 240);
    };

    toast.addEventListener('click', dismiss);
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('toast-show'));
    setTimeout(dismiss, duration);
  }

  global.QuizToast = {
    show,
    info: (msg, ms) => show(msg, 'info', ms),
    success: (msg, ms) => show(msg, 'success', ms),
    warning: (msg, ms) => show(msg, 'warning', ms),
    error: (msg, ms) => show(msg, 'error', ms)
  };
})(window);
