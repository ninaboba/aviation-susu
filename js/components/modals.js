/**
 * js/components/modals.js
 * Unified ModalManager:
 *  - Modal stack with ESC closing topmost modal
 *  - Body scroll-lock & trigger focus restoration
 *  - Confirm Modal with safe backdrop dismissal (fixes legacy closeConfirmModal bug)
 *  - Donation Modal + Clipboard helper
 *  - Image Lightbox Modal for ATPL CAE Oxford textbook figures/diagrams (zoomable)
 */

(function (global) {
  'use strict';

  const openStack = [];
  let confirmHandlers = null;
  let lightboxZoom = 1;

  function syncBodyScroll() {
    if (openStack.length > 0) {
      document.body.classList.add('modal-open');
    } else {
      document.body.classList.remove('modal-open');
    }
  }

  function open(modalId, options = {}) {
    const el = document.getElementById(modalId);
    if (!el) return false;

    const existingIdx = openStack.findIndex((item) => item.id === modalId);
    if (existingIdx !== -1) openStack.splice(existingIdx, 1);

    openStack.push({
      id: modalId,
      trigger: document.activeElement,
      onClose: options.onClose || null
    });

    el.classList.remove('hidden');
    syncBodyScroll();

    if (global.QuizIcons) global.QuizIcons.render(el);

    if (options.focusSelector) {
      setTimeout(() => {
        const target = el.querySelector(options.focusSelector);
        if (target && typeof target.focus === 'function') target.focus();
      }, 60);
    }
    return true;
  }

  function close(modalId, skipCallback = false) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');

    const idx = openStack.findIndex((item) => item.id === modalId);
    let popped = null;
    if (idx !== -1) {
      popped = openStack.splice(idx, 1)[0];
    }

    syncBodyScroll();

    if (!skipCallback && popped && typeof popped.onClose === 'function') {
      popped.onClose();
    }

    if (popped && popped.trigger && typeof popped.trigger.focus === 'function' && document.contains(popped.trigger)) {
      try {
        popped.trigger.focus({ preventScroll: true });
      } catch (e) {}
    }
  }

  function isAnyOpen() {
    return openStack.length > 0;
  }

  function isOpen(modalId) {
    return openStack.some((item) => item.id === modalId);
  }

  function getTopModalId() {
    return openStack.length > 0 ? openStack[openStack.length - 1].id : null;
  }

  function closeTop() {
    const topId = getTopModalId();
    if (!topId) return false;

    if (topId === 'modalConfirm') {
      closeConfirm(false);
      return true;
    }
    if (topId === 'modalQSearch' && global.app && typeof global.app.closeQSearch === 'function') {
      global.app.closeQSearch();
      return true;
    }
    if (topId === 'modalExamHistory' && global.app && global.app.currentHistoryView === 'detail') {
      global.app.backToHistoryList();
      return true;
    }
    close(topId);
    return true;
  }

  /**
   * Confirmation Dialog
   */
  function showConfirm(options = {}) {
    const modal = document.getElementById('modalConfirm');
    if (!modal) return;

    const titleEl = document.getElementById('confirmModalTitle');
    const msgEl = document.getElementById('confirmModalMessage');
    const okBtn = document.getElementById('confirmModalOkBtn');
    const cancelBtn = document.getElementById('confirmModalCancelBtn');

    if (titleEl) titleEl.textContent = options.title || 'ยืนยันการทำรายการ';
    if (msgEl) msgEl.textContent = options.message || 'คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?';
    if (okBtn) {
      okBtn.textContent = options.okText || 'ยืนยัน';
      okBtn.className = options.danger
        ? 'px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition'
        : 'px-4 py-2 rounded-xl btn-accent text-xs';
    }
    if (cancelBtn) cancelBtn.textContent = options.cancelText || 'ยกเลิก';

    confirmHandlers = {
      onOk: options.onOk || null,
      onCancel: options.onCancel || null
    };

    if (okBtn) okBtn.onclick = () => closeConfirm(true);
    if (cancelBtn) cancelBtn.onclick = () => closeConfirm(false);

    open('modalConfirm', { focusSelector: '#confirmModalOkBtn' });
  }

  function closeConfirm(confirmed = false) {
    const handlers = confirmHandlers;
    confirmHandlers = null;
    const okBtn = document.getElementById('confirmModalOkBtn');
    const cancelBtn = document.getElementById('confirmModalCancelBtn');
    if (okBtn) okBtn.onclick = null;
    if (cancelBtn) cancelBtn.onclick = null;

    close('modalConfirm', true);

    if (confirmed && handlers && typeof handlers.onOk === 'function') {
      handlers.onOk();
    } else if (!confirmed && handlers && typeof handlers.onCancel === 'function') {
      handlers.onCancel();
    }
  }

  /**
   * Image Lightbox Modal for ATPL CAE Oxford Figures & Diagrams
   */
  function openLightbox(src, caption = '', alt = '') {
    const imgEl = document.getElementById('lightboxImage');
    const capEl = document.getElementById('lightboxCaption');
    if (!imgEl) return;

    lightboxZoom = 1;
    imgEl.src = src;
    imgEl.alt = alt || caption || 'Question Figure';
    imgEl.style.transform = 'scale(1)';
    imgEl.style.cursor = 'zoom-in';

    if (capEl) {
      capEl.textContent = caption || alt || 'แผนภูมิประกอบโจทย์';
      capEl.classList.toggle('hidden', !caption && !alt);
    }
    updateLightboxZoomBadge();
    open('modalImageLightbox');
  }

  function cycleLightboxZoom(step = null) {
    const imgEl = document.getElementById('lightboxImage');
    if (!imgEl) return;
    const levels = [1, 1.5, 2];
    if (step === 'reset') {
      lightboxZoom = 1;
    } else if (typeof step === 'number') {
      const idx = levels.indexOf(lightboxZoom);
      const nextIdx = Math.max(0, Math.min(levels.length - 1, idx + step));
      lightboxZoom = levels[nextIdx];
    } else {
      const idx = levels.indexOf(lightboxZoom);
      lightboxZoom = levels[(idx + 1) % levels.length];
    }
    imgEl.style.transform = `scale(${lightboxZoom})`;
    imgEl.style.cursor = lightboxZoom > 1 ? 'zoom-out' : 'zoom-in';
    updateLightboxZoomBadge();
  }

  function updateLightboxZoomBadge() {
    const badge = document.getElementById('lightboxZoomLabel');
    if (badge) badge.textContent = Math.round(lightboxZoom * 100) + '%';
  }

  function closeLightbox() {
    close('modalImageLightbox');
  }

  /**
   * Copy PromptPay helper (clean Toast feedback instead of prompt/button hack)
   */
  function copyPromptPay(number) {
    const num = number || (global.QuizConfig ? global.QuizConfig.DONATION.promptPayRaw : '0825743651');
    if (global.QuizSound) global.QuizSound.click();

    const onSuccess = () => {
      if (global.QuizToast) {
        global.QuizToast.success(`คัดลอกเบอร์พร้อมเพย์ ${num} เรียบร้อยแล้ว ขอบคุณมากครับ!`);
      }
      ['btnCopyPromptPay', 'btnCopyPromptPayModal'].forEach((id) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const label = btn.querySelector('span');
        if (!label) return;
        const prevText = label.textContent;
        label.textContent = 'คัดลอกสำเร็จ!';
        setTimeout(() => {
          label.textContent = prevText;
        }, 2000);
      });
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(num).then(onSuccess).catch(() => {
        if (global.QuizToast) global.QuizToast.info(`เลขพร้อมเพย์: ${num}`);
      });
    } else if (global.QuizToast) {
      global.QuizToast.info(`เลขพร้อมเพย์: ${num}`);
    }
  }

  global.QuizModals = {
    open,
    close,
    isAnyOpen,
    isOpen,
    getTopModalId,
    closeTop,
    showConfirm,
    closeConfirm,
    openLightbox,
    cycleLightboxZoom,
    closeLightbox,
    copyPromptPay
  };
})(window);
