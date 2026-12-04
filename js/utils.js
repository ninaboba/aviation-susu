/**
 * js/utils.js
 * Pure utility functions: HTML escaping, Fisher-Yates shuffle, debounce,
 * regex-safe highlighting, unified KaTeX/math rendering, date/duration formatters,
 * and self-contained Canvas confetti.
 */

(function (global) {
  'use strict';

  function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function shuffleArray(array) {
    const arr = Array.isArray(array) ? array.slice() : [];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function debounce(fn, delay) {
    let timer = null;
    return function debounced(...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn.apply(this, args);
      }, delay);
    };
  }

  /**
   * Escape special regex characters cleanly (fixes legacy double-backslash bug
   * that broke highlighting on queries like "1.5", "(ISA)", and "kg/m³").
   */
  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightText(text, query, minLen = 2) {
    const escapedText = escapeHtml(text);
    const q = (query || '').trim();
    if (q.length < minLen) return escapedText;
    try {
      const escapedQueryHtml = escapeHtml(q);
      const regex = new RegExp(`(${escapeRegExp(escapedQueryHtml)})`, 'gi');
      return escapedText.replace(regex, '<mark class="search-highlight">$1</mark>');
    } catch (e) {
      return escapedText;
    }
  }

  function formatDateThai(iso, compact = false) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      const dateStr = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
      const timeStr = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      return compact ? `${dateStr} ${timeStr} น.` : `${dateStr} • ${timeStr} น.`;
    } catch (e) {
      return String(iso);
    }
  }

  function formatDurationThai(sec) {
    if (sec === null || sec === undefined || isNaN(sec)) return '-';
    const total = Math.max(0, Math.round(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    if (m === 0) return `${s} วินาที`;
    return `${m} นาที ${s} วินาที`;
  }

  function formatClock(sec) {
    const total = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60).toString().padStart(2, '0');
    const s = (total % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  }

  function cleanMathFormula(formula) {
    if (!formula) return '';
    return formula
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\\mathrm\{([^}]+)\}/g, '$1')
      .replace(/\\left/g, '')
      .replace(/\\right/g, '')
      .replace(/\\times/g, ' × ')
      .replace(/\\cdot/g, ' · ')
      .replace(/\\approx/g, ' ≈ ')
      .replace(/\\pm/g, ' ± ')
      .replace(/\\neq/g, ' ≠ ')
      .replace(/\\le/g, ' ≤ ')
      .replace(/\\ge/g, ' ≥ ')
      .replace(/\\propto/g, ' ∝ ')
      .replace(/\\implies/g, ' ⟹ ')
      .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 ÷ $2)')
      .replace(/\\rho_0/g, 'ρ₀')
      .replace(/\\rho/g, 'ρ')
      .replace(/\\alpha_0/g, 'α₀')
      .replace(/\\alpha_\{crit\}/g, 'α_crit')
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\theta/g, 'θ')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\Lambda/g, 'Λ')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\epsilon/g, 'ε')
      .replace(/\\omega/g, 'ω')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\pi/g, 'π')
      .replace(/\\perp/g, '⊥')
      .replace(/\\parallel/g, '∥')
      .replace(/\^2/g, '²')
      .replace(/\^3/g, '³')
      .replace(/_0/g, '₀')
      .replace(/_1/g, '₁')
      .replace(/_2/g, '₂')
      .replace(/\\circ/g, '°')
      .replace(/\\/g, '')
      .trim();
  }

  /**
   * Formats explanation text into safe HTML with fallback math formatting
   * (used when highlighting search matches or if KaTeX is unavailable).
   */
  function formatExplanationHtml(text, query = '') {
    if (!text) return '';
    let out = query ? highlightText(text, query, 2) : escapeHtml(text);

    out = out.replace(/\$\$([\s\S]*?)\$\$/g, (_, formula) => {
      const clean = cleanMathFormula(formula);
      return `<div class="my-2 px-3.5 py-2 rounded-lg status-accent font-mono font-semibold text-center text-sm select-all">${clean}</div>`;
    });

    out = out.replace(/\$([^$]+?)\$/g, (_, inlineFormula) => {
      const clean = cleanMathFormula(inlineFormula);
      return `<span class="px-1.5 py-0.5 rounded status-accent font-mono text-xs font-semibold">${clean}</span>`;
    });

    return out;
  }

  /**
   * Unified KaTeX renderer for a single DOM node (with clean Unicode fallback).
   */
  function renderMathInNode(el, text) {
    if (!el) return;
    if (!text) {
      el.innerHTML = '';
      return;
    }

    const hasMath = /\$\$[\s\S]*?\$\$|\$[^$]+?\$/.test(text);
    if (hasMath && typeof global.renderMathInElement === 'function') {
      el.textContent = text;
      try {
        global.renderMathInElement(el, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false
        });
        return;
      } catch (err) {
        console.warn('KaTeX render fallback:', err);
      }
    }

    el.innerHTML = formatExplanationHtml(text);
  }

  /**
   * Batch-render KaTeX on all `[data-math-raw]` nodes inside a container
   * (used across Review, History Detail, and Search cards so math renders uniformly).
   */
  function renderMathInContainer(container) {
    if (!container) return;
    const nodes = container.querySelectorAll('[data-math-raw]');
    if (!nodes.length) return;
    nodes.forEach((node) => {
      const raw = node.getAttribute('data-math-raw');
      const query = node.getAttribute('data-math-query') || '';
      if (query) {
        node.innerHTML = formatExplanationHtml(raw, query);
      } else {
        renderMathInNode(node, raw);
      }
    });
  }

  /**
   * Lightweight zero-dependency Canvas Confetti burst (100% offline).
   */
  function launchConfetti() {
    try {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:130;';
      document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        canvas.remove();
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const resize = () => {
        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();

      const colors = ['#06b6d4', '#10b981', '#6366f1', '#f59e0b', '#38bdf8', '#34d399'];
      const particles = Array.from({ length: 85 }, () => {
        const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 1.4;
        const speed = 6 + Math.random() * 9;
        return {
          x: window.innerWidth * (0.35 + Math.random() * 0.3),
          y: window.innerHeight * 0.58,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          w: 6 + Math.random() * 5,
          h: 4 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.22,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1
        };
      });

      let frame = 0;
      const tick = () => {
        frame++;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        let alive = 0;
        for (const p of particles) {
          p.vy += 0.24;
          p.vx *= 0.99;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          if (frame > 55) p.alpha -= 0.025;
          if (p.alpha > 0.02 && p.y < window.innerHeight + 30) {
            alive++;
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
          }
        }
        if (alive > 0 && frame < 130) {
          requestAnimationFrame(tick);
        } else {
          canvas.remove();
        }
      };
      requestAnimationFrame(tick);
    } catch (e) {}
  }

  function optionLetter(idx) {
    return String.fromCharCode(65 + idx);
  }

  global.QuizUtils = {
    escapeHtml,
    shuffleArray,
    debounce,
    escapeRegExp,
    highlightText,
    formatDateThai,
    formatDurationThai,
    formatClock,
    cleanMathFormula,
    formatExplanationHtml,
    renderMathInNode,
    renderMathInContainer,
    launchConfetti,
    optionLetter
  };

  // Preserve global shuffleArray compatibility
  global.shuffleArray = shuffleArray;
})(window);
