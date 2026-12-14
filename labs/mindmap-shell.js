/**
 * labs/mindmap-shell.js
 * Shared Zero-CDN Engine for Tier 3 ATPL Visual Interactive Mindmaps & 1-Page Quick Reference
 * Works offline, supports Pan/Zoom, Expand/Collapse by Node or Depth (L1/L2/All),
 * Instant Search & Highlight, Export PNG/SVG, Light/Dark Theme Sync, and 1-Page Print Sheet.
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const BRANCH_COLORS = {
    dark: {
      cyan:    { stroke: '#22d3ee', fill: '#0c1d2b', pill: 'rgba(34,211,238,0.16)', ink: '#67e8f9' },
      indigo:  { stroke: '#818cf8', fill: '#141935', pill: 'rgba(129,140,248,0.18)', ink: '#c7d2fe' },
      emerald: { stroke: '#34d399', fill: '#0b221c', pill: 'rgba(52,211,153,0.16)', ink: '#6ee7b7' },
      amber:   { stroke: '#fbbf24', fill: '#251a08', pill: 'rgba(251,191,36,0.16)', ink: '#fde68a' },
      rose:    { stroke: '#fb7185', fill: '#281019', pill: 'rgba(251,113,133,0.17)', ink: '#fecdd3' },
      violet:  { stroke: '#c084fc', fill: '#1e132d', pill: 'rgba(192,132,252,0.17)', ink: '#e9d5ff' }
    },
    light: {
      cyan:    { stroke: '#0284c7', fill: '#f0f9ff', pill: '#e0f2fe', ink: '#0369a1' },
      indigo:  { stroke: '#4f46e5', fill: '#eef2ff', pill: '#e0e7ff', ink: '#3730a3' },
      emerald: { stroke: '#059669', fill: '#ecfdf5', pill: '#d1fae5', ink: '#065f46' },
      amber:   { stroke: '#d97706', fill: '#fffbeb', pill: '#fef3c7', ink: '#92400e' },
      rose:    { stroke: '#e11d48', fill: '#fff1f2', pill: '#ffe4e6', ink: '#9f1239' },
      violet:  { stroke: '#7c3aed', fill: '#f5f3ff', pill: '#ede9fe', ink: '#5b21b6' }
    }
  };

  const ICONS = {
    list: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>',
    book: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>',
    mindmap: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="9" width="6" height="6" rx="1.5"/><rect x="15" y="3" width="7" height="5" rx="1.5"/><rect x="15" y="16" width="7" height="5" rx="1.5"/><path d="M8 12h4"/><path d="M12 5.5h3"/><path d="M12 18.5h3"/><path d="M12 5.5v13"/></svg>',
    table: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 10v10"/></svg>',
    sun: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>',
    moon: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    arrow: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    search: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    download: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    print: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>'
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) el.setAttribute(k, String(v));
      }
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  // Deterministic text measurement & Thai/English line wrapper
  let measureCtx = null;
  function getMeasureCtx() {
    if (measureCtx) return measureCtx;
    try {
      const c = document.createElement('canvas');
      if (c && typeof c.getContext === 'function') {
        measureCtx = c.getContext('2d');
      }
    } catch (_) {}
    return measureCtx;
  }

  function textWidth(str, fontSpec, fontSize) {
    const ctx = getMeasureCtx();
    if (ctx) {
      ctx.font = fontSpec;
      const w = ctx.measureText(str).width;
      if (Number.isFinite(w) && w > 0) return w;
    }
    return str.length * (fontSize * 0.56);
  }

  function splitGraphemes(word) {
    // Keep Thai combining vowels/tone marks attached to base char
    const out = [];
    for (const ch of word) {
      if (out.length > 0 && /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(ch)) {
        out[out.length - 1] += ch;
      } else {
        out.push(ch);
      }
    }
    return out;
  }

  function wrapText(text, maxW, fontSpec, fontSize) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const words = raw.split(/\s+/);
    const lines = [];
    let cur = '';

    const pushCharWrapped = (token) => {
      const clusters = splitGraphemes(token);
      for (const g of clusters) {
        const cand = cur + g;
        if (cur && textWidth(cand, fontSpec, fontSize) > maxW) {
          lines.push(cur);
          cur = g;
        } else {
          cur = cand;
        }
      }
    };

    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (textWidth(cand, fontSpec, fontSize) <= maxW) {
        cur = cand;
      } else if (textWidth(w, fontSpec, fontSize) > maxW) {
        if (cur) { lines.push(cur); cur = ''; }
        pushCharWrapped(w);
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function mount(config) {
    const rootMount = document.getElementById('mindmapApp') || document.body;

    // 1. Build standardized chrome
    rootMount.innerHTML = `
      <header class="mm-header">
        <div class="mm-header-inner">
          <div class="mm-brand">
            <div class="mm-badge">${esc(config.code)}</div>
            <div style="min-width:0">
              <div class="mm-brand-title">${esc(config.code)} • ${esc(config.title)}</div>
              <div class="mm-brand-sub">${esc(config.subtitle)}</div>
            </div>
            <nav class="workspace-switcher" aria-label="สลับโหมดใช้งาน">
              <a href="${esc(config.examHref)}" class="workspace-tab" data-active="false">${ICONS.list}<span>กดข้อสอบ</span></a>
              <a href="../labs.html" class="workspace-tab" data-active="true">${ICONS.book}<span>เนื้อหา &amp; Mindmap</span></a>
            </nav>
          </div>

          <div class="mm-view-tabs" role="tablist" aria-label="สลับมุมมองเนื้อหา">
            <button type="button" class="mm-view-tab active" id="btnViewMindmap" role="tab" aria-selected="true">
              ${ICONS.mindmap}<span>Mindmap</span>
            </button>
            <button type="button" class="mm-view-tab" id="btnViewRef" role="tab" aria-selected="false">
              ${ICONS.table}<span>ตารางสรุป 1 หน้า</span>
            </button>
          </div>

          <div class="mm-header-actions">
            <button type="button" class="mm-btn" id="btnMmTheme" title="สลับโหมดสว่าง/มืด">
              ${ICONS.sun}<span id="mmThemeLbl">Daylight</span>
            </button>
            <a href="${esc(config.examHref)}" class="mm-btn mm-btn-primary">
              <span>ฝึกข้อสอบ ${esc(config.code)}</span>${ICONS.arrow}
            </a>
          </div>
        </div>
      </header>

      <main>
        <section class="mm-stage" id="mmStage" aria-label="Interactive Mindmap">
          <div class="mm-toolbar">
            <div class="mm-tool-group">
              <div class="mm-search-wrap">
                ${ICONS.search}
                <input type="text" class="mm-search-input" id="mmSearchInput" placeholder="ค้นหาใน Mindmap..." aria-label="ค้นหาใน Mindmap">
                <span class="mm-search-count" id="mmSearchCount"></span>
              </div>
              <button type="button" class="mm-btn mm-btn-xs" id="btnDepth1" title="ยุบเหลือหัวข้อหลัก">L1</button>
              <button type="button" class="mm-btn mm-btn-xs active" id="btnDepth2" title="แสดงหัวข้อย่อย">L2</button>
              <button type="button" class="mm-btn mm-btn-xs" id="btnDepthAll" title="กางทั้งหมด">All</button>
            </div>
            <div class="mm-tool-group">
              <button type="button" class="mm-btn mm-btn-xs" id="btnExportPng" title="บันทึก Mindmap เป็นรูป PNG">
                ${ICONS.download}<span>Export PNG</span>
              </button>
            </div>
          </div>

          <svg class="mm-svg" id="mmSvg" xmlns="http://www.w3.org/2000/svg">
            <g id="mmViewport"></g>
          </svg>

          <div class="mm-hint-pill">คลิกที่กิ่ง/โหนดเพื่อ ย่อ–ขยาย • ลากเพื่อเลื่อน • Scroll เพื่อซูม</div>

          <div class="mm-zoom-controls">
            <button type="button" class="mm-btn mm-btn-xs" id="btnZoomOut" aria-label="Zoom Out">−</button>
            <span class="mm-zoom-pct" id="mmZoomPct">100%</span>
            <button type="button" class="mm-btn mm-btn-xs" id="btnZoomIn" aria-label="Zoom In">+</button>
            <button type="button" class="mm-btn mm-btn-xs" id="btnZoomFit" title="Fit to Screen">Fit</button>
          </div>
        </section>

        <section class="ref-view hidden" id="refView" aria-label="1-Page Quick Reference Sheet">
          <div class="ref-topbar mm-no-print">
            <div>
              <div class="ref-topbar-title">${esc(config.code)} • ${esc(config.title)} — สรุป 1 หน้าก่อนเข้าห้องสอบ</div>
              <div class="ref-topbar-sub">รวมตัวเลขสำคัญ ตารางเทียบเกณฑ์ และจุดหลอกในข้อสอบไว้ครบในหน้าเดียว</div>
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
              <button type="button" class="mm-btn mm-btn-xs" id="btnRefToMindmap">${ICONS.mindmap}<span>กลับไปดู Mindmap</span></button>
              <button type="button" class="mm-btn mm-btn-xs mm-btn-primary" id="btnPrintRef">${ICONS.print}<span>Print / Save PDF</span></button>
            </div>
          </div>
          <div class="ref-grid" id="refGrid"></div>
        </section>
      </main>
    `;

    // 2. State & Internal Tree Annotation
    const nodesById = new Map();
    const defaultDepth = typeof config.defaultExpandDepth === 'number' ? config.defaultExpandDepth : 2;
    let idSeq = 0;

    function prepareTree(node, depth, color, parent) {
      const nid = node.id || `n_${++idSeq}`;
      const nodeColor = node.color || color || 'cyan';
      const kids = Array.isArray(node.children) ? node.children : [];
      const item = {
        id: nid,
        label: node.label || '',
        sub: node.sub || '',
        badge: node.badge || '',
        trap: Boolean(node.trap),
        depth,
        color: nodeColor,
        parent: parent || null,
        collapsed: depth >= defaultDepth && kids.length > 0,
        children: []
      };
      nodesById.set(nid, item);
      item.children = kids.map((c) => prepareTree(c, depth + 1, nodeColor, item));
      return item;
    }

    const rootNode = prepareTree(config.tree, 0, 'cyan', null);

    // 3. Layout & Render Engine
    const svg = document.getElementById('mmSvg');
    const viewport = document.getElementById('mmViewport');
    const stage = document.getElementById('mmStage');
    const zoomPctEl = document.getElementById('mmZoomPct');
    const searchInput = document.getElementById('mmSearchInput');
    const searchCountEl = document.getElementById('mmSearchCount');

    const tf = { x: 40, y: 120, k: 1 };
    let bounds = { minX: 0, minY: 0, maxX: 800, maxY: 500 };
    let searchMatches = [];
    let activeMatchIdx = 0;
    let activeQuery = '';

    function countDescendants(node) {
      let c = 0;
      for (const ch of node.children) c += 1 + countDescendants(ch);
      return c;
    }

    function measureNodeBox(node) {
      const isRoot = node.depth === 0;
      const isL1 = node.depth === 1;
      const maxTextW = isRoot ? 210 : (isL1 ? 215 : 260);
      const titleFontSize = isRoot ? 14.5 : (isL1 ? 13 : 12.2);
      const subFontSize = 11;
      const titleFont = `700 ${titleFontSize}px Inter, Sarabun, sans-serif`;
      const subFont = `500 ${subFontSize}px Inter, Sarabun, sans-serif`;

      const titleLines = wrapText(node.label, maxTextW, titleFont, titleFontSize);
      const subLines = node.sub ? wrapText(node.sub, maxTextW, subFont, subFontSize) : [];

      let widest = 0;
      for (const ln of titleLines) widest = Math.max(widest, textWidth(ln, titleFont, titleFontSize));
      for (const ln of subLines) widest = Math.max(widest, textWidth(ln, subFont, subFontSize));
      if (node.badge || node.trap) widest = Math.max(widest, 120);

      const padX = isRoot ? 18 : 14;
      const padY = isRoot ? 13 : 9;
      const topExtra = (node.badge || node.trap) ? 18 : 0;
      const titleH = titleLines.length * (titleFontSize * 1.32);
      const subH = subLines.length > 0 ? 4 + subLines.length * (subFontSize * 1.32) : 0;

      node.w = Math.round(Math.max(isRoot ? 170 : 142, widest + padX * 2));
      node.h = Math.round(padY * 2 + topExtra + titleH + subH);
      node.titleLines = titleLines;
      node.subLines = subLines;
      node.titleFontSize = titleFontSize;
      node.subFontSize = subFontSize;
      node.padX = padX;
      node.padY = padY;
      node.topExtra = topExtra;
    }

    const V_GAP = 14;
    const H_GAP = 54;

    function computeSubtreeHeight(node) {
      measureNodeBox(node);
      if (node.collapsed || node.children.length === 0) {
        node.subH = node.h;
        return node.subH;
      }
      let sum = 0;
      node.children.forEach((ch, idx) => {
        sum += computeSubtreeHeight(ch);
        if (idx > 0) sum += V_GAP;
      });
      node.subH = Math.max(node.h, sum);
      return node.subH;
    }

    function assignCoords(node, x, topY) {
      node.x = x;
      node.y = topY + (node.subH - node.h) / 2;

      if (!node.collapsed && node.children.length > 0) {
        let childrenBlockH = 0;
        node.children.forEach((ch, idx) => {
          childrenBlockH += ch.subH + (idx > 0 ? V_GAP : 0);
        });
        let curY = topY + (node.subH - childrenBlockH) / 2;
        const childX = x + node.w + H_GAP;
        for (const ch of node.children) {
          assignCoords(ch, childX, curY);
          curY += ch.subH + V_GAP;
        }
      }
    }

    function applyTransform() {
      viewport.setAttribute('transform', `translate(${tf.x.toFixed(1)}, ${tf.y.toFixed(1)}) scale(${tf.k.toFixed(3)})`);
      if (zoomPctEl) zoomPctEl.textContent = `${Math.round(tf.k * 100)}%`;
    }

    function getThemeColors() {
      const isLight = document.documentElement.classList.contains('light');
      return {
        isLight,
        palette: isLight ? BRANCH_COLORS.light : BRANCH_COLORS.dark,
        ink: isLight ? '#0f172a' : '#f1f5f9',
        sub: isLight ? '#475569' : '#94a3b8',
        rootFill: isLight ? '#ffffff' : '#0f172a',
        rootStroke: isLight ? '#059669' : '#10b981',
        trapFill: isLight ? '#fff1f2' : '#2a1019',
        trapStroke: isLight ? '#e11d48' : '#fb7185',
        trapPill: isLight ? '#ffe4e6' : 'rgba(244,63,94,0.22)',
        trapInk: isLight ? '#9f1239' : '#fda4af',
        badgeBg: isLight ? '#ffffff' : '#0c1322'
      };
    }

    function renderTree() {
      computeSubtreeHeight(rootNode);
      assignCoords(rootNode, 0, 0);

      while (viewport.firstChild) viewport.removeChild(viewport.firstChild);
      const tc = getThemeColors();
      const edgesG = svgEl('g', { class: 'mm-edges' }, viewport);
      const nodesG = svgEl('g', { class: 'mm-nodes' }, viewport);

      const visibleNodes = [];
      const collect = (n) => {
        visibleNodes.push(n);
        if (!n.collapsed) n.children.forEach(collect);
      };
      collect(rootNode);

      // Bounds calculation
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of visibleNodes) {
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + n.w + (n.children.length > 0 ? 18 : 0));
        maxY = Math.max(maxY, n.y + n.h);
      }
      bounds = { minX, minY, maxX, maxY };

      const activeMatchId = searchMatches.length > 0 ? searchMatches[activeMatchIdx % searchMatches.length].id : null;
      const matchSet = new Set(searchMatches.map((m) => m.id));
      const hasSearch = activeQuery.length > 0;

      // Render smooth Bezier edges
      for (const n of visibleNodes) {
        if (n.collapsed || n.children.length === 0) continue;
        const x1 = n.x + n.w + 10;
        const y1 = n.y + n.h / 2;
        for (const ch of n.children) {
          const x2 = ch.x;
          const y2 = ch.y + ch.h / 2;
          const mx = (x1 + x2) / 2;
          const col = tc.palette[ch.color] || tc.palette.cyan;
          const dim = hasSearch && !matchSet.has(ch.id) && !matchSet.has(n.id);
          svgEl('path', {
            class: `mm-edge${dim ? ' mm-dim' : ''}`,
            d: `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`,
            stroke: col.stroke,
            'stroke-width': ch.depth === 1 ? 2.6 : 1.8,
            'stroke-opacity': ch.depth === 1 ? 0.85 : 0.65
          }, edgesG);
        }
      }

      // Render node boxes
      for (const n of visibleNodes) {
        const col = tc.palette[n.color] || tc.palette.cyan;
        const isRoot = n.depth === 0;
        const isMatch = matchSet.has(n.id);
        const isActiveMatch = activeMatchId === n.id;
        const dim = hasSearch && !isMatch && !isRoot;

        const g = svgEl('g', {
          class: `mm-node-group${isRoot ? ' is-root' : ''}${dim ? ' mm-dim' : ''}${isMatch ? ' mm-match' : ''}${isActiveMatch ? ' mm-match-active' : ''}`,
          'data-node-id': n.id,
          transform: `translate(${n.x}, ${n.y})`
        }, nodesG);

        const fill = isRoot ? tc.rootFill : (n.trap ? tc.trapFill : col.fill);
        const stroke = isRoot ? tc.rootStroke : (n.trap ? tc.trapStroke : col.stroke);
        const rx = isRoot ? 14 : (n.depth === 1 ? 11 : 9);

        svgEl('rect', {
          class: 'mm-node-box',
          x: 0,
          y: 0,
          width: n.w,
          height: n.h,
          rx,
          fill,
          stroke,
          'stroke-width': isRoot ? 2.6 : (n.depth === 1 ? 2 : 1.4)
        }, g);

        // Left accent stripe for L2/L3
        if (!isRoot && n.depth >= 1) {
          svgEl('rect', {
            x: 0,
            y: 4,
            width: 4,
            height: Math.max(8, n.h - 8),
            rx: 2,
            fill: n.trap ? tc.trapStroke : col.stroke
          }, g);
        }

        let curTextY = n.padY;

        // Badge / TRAP tag
        if (n.badge || n.trap) {
          const pillText = n.trap ? (n.badge ? `TRAP • ${n.badge}` : 'EXAM TRAP') : n.badge;
          const pillW = Math.min(n.w - n.padX * 2, textWidth(pillText, '700 9.5px monospace', 9.5) + 12);
          svgEl('rect', {
            x: n.padX,
            y: curTextY - 1,
            width: pillW,
            height: 15,
            rx: 4,
            fill: n.trap ? tc.trapPill : col.pill
          }, g);
          const bt = svgEl('text', {
            x: n.padX + 6,
            y: curTextY + 9.5,
            fill: n.trap ? tc.trapInk : col.ink,
            'font-family': 'var(--font-mono)',
            'font-size': '9.5',
            'font-weight': '700'
          }, g);
          bt.textContent = pillText;
          curTextY += n.topExtra;
        }

        // Title lines
        for (const ln of n.titleLines) {
          curTextY += n.titleFontSize * 1.05;
          const tt = svgEl('text', {
            x: n.padX,
            y: curTextY,
            fill: isRoot ? tc.ink : (n.depth === 1 ? col.ink : tc.ink),
            'font-family': 'var(--font-sans)',
            'font-size': String(n.titleFontSize),
            'font-weight': n.depth <= 1 ? '800' : '700'
          }, g);
          tt.textContent = ln;
          curTextY += n.titleFontSize * 0.27;
        }

        // Subtitle lines
        if (n.subLines.length > 0) {
          curTextY += 4;
          for (const ln of n.subLines) {
            curTextY += n.subFontSize * 1.02;
            const st = svgEl('text', {
              x: n.padX,
              y: curTextY,
              fill: tc.sub,
              'font-family': 'var(--font-sans)',
              'font-size': String(n.subFontSize),
              'font-weight': '500'
            }, g);
            st.textContent = ln;
            curTextY += n.subFontSize * 0.30;
          }
        }

        // Expand / Collapse indicator badge on right edge
        if (!isRoot && n.children.length > 0) {
          const cx = n.w;
          const cy = n.h / 2;
          const desc = n.collapsed ? countDescendants(n) : 0;
          const badgeTxt = n.collapsed ? `+${desc}` : '−';
          const bw = n.collapsed && desc >= 10 ? 24 : 20;
          svgEl('rect', {
            class: 'mm-toggle-badge',
            x: cx - 4,
            y: cy - 9,
            width: bw,
            height: 18,
            rx: 9,
            fill: tc.badgeBg,
            stroke: col.stroke,
            'stroke-width': 1.5
          }, g);
          const ct = svgEl('text', {
            class: 'mm-toggle-badge',
            x: cx - 4 + bw / 2,
            y: cy + 3.5,
            'text-anchor': 'middle',
            fill: col.ink,
            'font-family': 'var(--font-mono)',
            'font-size': '10',
            'font-weight': '800'
          }, g);
          ct.textContent = badgeTxt;
        }
      }

      applyTransform();
      return visibleNodes;
    }

    function fitView(padding = 48) {
      const rect = stage.getBoundingClientRect();
      const sw = rect && rect.width > 50 ? rect.width : 1100;
      const sh = rect && rect.height > 50 ? rect.height : 650;
      const bw = Math.max(100, bounds.maxX - bounds.minX);
      const bh = Math.max(100, bounds.maxY - bounds.minY);
      const topPad = padding + 42; // leave breathing room for floating toolbar
      const k = Math.max(0.32, Math.min(1.15, Math.min((sw - padding * 2) / bw, (sh - topPad - padding) / bh)));
      tf.k = k;
      tf.x = (sw - bw * k) / 2 - bounds.minX * k;
      tf.y = topPad + (sh - topPad - padding - bh * k) / 2 - bounds.minY * k;
      applyTransform();
    }

    function zoomAt(factor, clientX, clientY) {
      const rect = stage.getBoundingClientRect();
      const cx = (typeof clientX === 'number' ? clientX - rect.left : rect.width / 2);
      const cy = (typeof clientY === 'number' ? clientY - rect.top : rect.height / 2);
      const newK = Math.max(0.28, Math.min(2.3, tf.k * factor));
      const ratio = newK / tf.k;
      tf.x = cx - (cx - tf.x) * ratio;
      tf.y = cy - (cy - tf.y) * ratio;
      tf.k = newK;
      applyTransform();
    }

    function setExpandDepth(depthLimit) {
      const walk = (n) => {
        if (n.depth > 0 && n.children.length > 0) {
          n.collapsed = n.depth >= depthLimit;
        }
        n.children.forEach(walk);
      };
      walk(rootNode);
      document.getElementById('btnDepth1').classList.toggle('active', depthLimit === 1);
      document.getElementById('btnDepth2').classList.toggle('active', depthLimit === 2);
      document.getElementById('btnDepthAll').classList.toggle('active', depthLimit >= 99);
      renderTree();
      fitView();
    }

    function toggleNode(nodeId) {
      const n = nodesById.get(nodeId);
      if (!n || n.depth === 0 || n.children.length === 0) return false;
      n.collapsed = !n.collapsed;
      document.getElementById('btnDepth1').classList.remove('active');
      document.getElementById('btnDepth2').classList.remove('active');
      document.getElementById('btnDepthAll').classList.remove('active');
      renderTree();
      return true;
    }

    function focusNode(node) {
      if (!node) return;
      const rect = stage.getBoundingClientRect();
      const sw = rect && rect.width > 50 ? rect.width : 1100;
      const sh = rect && rect.height > 50 ? rect.height : 650;
      const cx = node.x + node.w / 2;
      const cy = node.y + node.h / 2;
      tf.k = Math.max(tf.k, 0.85);
      tf.x = sw / 2 - cx * tf.k;
      tf.y = sh / 2 - cy * tf.k;
      applyTransform();
    }

    function runSearch(query, advance = false) {
      activeQuery = String(query || '').trim().toLowerCase();
      if (!activeQuery) {
        searchMatches = [];
        activeMatchIdx = 0;
        searchCountEl.textContent = '';
        renderTree();
        return [];
      }

      searchMatches = [];
      for (const n of nodesById.values()) {
        const hay = `${n.label} ${n.sub} ${n.badge}`.toLowerCase();
        if (hay.includes(activeQuery)) {
          searchMatches.push(n);
          // Expand ancestors so match is visible
          let p = n.parent;
          while (p) {
            p.collapsed = false;
            p = p.parent;
          }
        }
      }

      if (advance && searchMatches.length > 0) {
        activeMatchIdx = (activeMatchIdx + 1) % searchMatches.length;
      } else {
        activeMatchIdx = 0;
      }

      searchCountEl.textContent = searchMatches.length > 0
        ? `${activeMatchIdx + 1}/${searchMatches.length}`
        : '0';

      renderTree();
      if (searchMatches.length > 0) {
        focusNode(searchMatches[activeMatchIdx]);
      }
      return searchMatches;
    }

    // 4. Pan / Zoom / Click Interaction
    let dragState = null;
    let movedSinceDown = false;
    let pinchStartDist = 0;
    let pinchStartK = 1;

    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.mm-toolbar, .mm-zoom-controls')) return;
      movedSinceDown = false;
      dragState = { x: e.clientX, y: e.clientY, tx: tf.x, ty: tf.y };
      stage.classList.add('dragging');
    });

    global.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      const dx = e.clientX - dragState.x;
      const dy = e.clientY - dragState.y;
      if (Math.hypot(dx, dy) > 4) movedSinceDown = true;
      tf.x = dragState.tx + dx;
      tf.y = dragState.ty + dy;
      applyTransform();
    });

    global.addEventListener('pointerup', () => {
      dragState = null;
      stage.classList.remove('dragging');
    });

    stage.addEventListener('click', (e) => {
      if (movedSinceDown) return;
      const nodeEl = e.target.closest('[data-node-id]');
      if (!nodeEl) return;
      toggleNode(nodeEl.getAttribute('data-node-id'));
    });

    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomAt(factor, e.clientX, e.clientY);
    }, { passive: false });

    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartK = tf.k;
      }
    }, { passive: true });

    stage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const targetK = Math.max(0.28, Math.min(2.3, pinchStartK * (dist / pinchStartDist)));
        zoomAt(targetK / tf.k, mx, my);
      }
    }, { passive: true });

    // Toolbar bindings
    document.getElementById('btnDepth1').addEventListener('click', () => setExpandDepth(1));
    document.getElementById('btnDepth2').addEventListener('click', () => setExpandDepth(2));
    document.getElementById('btnDepthAll').addEventListener('click', () => setExpandDepth(99));
    document.getElementById('btnZoomIn').addEventListener('click', () => zoomAt(1.2));
    document.getElementById('btnZoomOut').addEventListener('click', () => zoomAt(0.83));
    document.getElementById('btnZoomFit').addEventListener('click', () => fitView());

    searchInput.addEventListener('input', () => runSearch(searchInput.value, false));
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runSearch(searchInput.value, true);
      } else if (e.key === 'Escape') {
        searchInput.value = '';
        runSearch('', false);
      }
    });

    // Export PNG
    document.getElementById('btnExportPng').addEventListener('click', () => {
      const pad = 40;
      const w = Math.ceil(bounds.maxX - bounds.minX + pad * 2);
      const h = Math.ceil(bounds.maxY - bounds.minY + pad * 2);
      const isLight = document.documentElement.classList.contains('light');
      const bg = isLight ? '#f4f7fb' : '#060a12';

      const clone = svg.cloneNode(true);
      clone.setAttribute('width', String(w));
      clone.setAttribute('height', String(h));
      clone.setAttribute('viewBox', `${bounds.minX - pad} ${bounds.minY - pad} ${w} ${h}`);
      const vp = clone.querySelector('#mmViewport');
      if (vp) vp.setAttribute('transform', 'translate(0,0) scale(1)');

      const bgRect = svgEl('rect', {
        x: bounds.minX - pad,
        y: bounds.minY - pad,
        width: w,
        height: h,
        fill: bg
      });
      clone.insertBefore(bgRect, clone.firstChild);

      const xml = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const scale = Math.min(2, Math.max(1, 2400 / w));
          canvas.width = Math.round(w * scale);
          canvas.height = Math.round(h * scale);
          const ctx = canvas.getContext('2d');
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((pngBlob) => {
            if (!pngBlob) return;
            const a = document.createElement('a');
            a.href = URL.createObjectURL(pngBlob);
            a.download = `${config.exportName || config.code + '-Mindmap'}.png`;
            a.click();
          }, 'image/png');
        } catch (_) {
          const a = document.createElement('a');
          a.href = url;
          a.download = `${config.exportName || config.code + '-Mindmap'}.svg`;
          a.click();
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    });

    // 5. Render 1-Page Quick Reference Sheet
    function renderQuickRef() {
      const grid = document.getElementById('refGrid');
      const isLight = document.documentElement.classList.contains('light');
      const pal = isLight ? BRANCH_COLORS.light : BRANCH_COLORS.dark;

      grid.innerHTML = (config.quickRef || []).map((card) => {
        const dotColor = (pal[card.color] || pal.cyan).stroke;
        const tableHtml = card.table
          ? `
            <div class="ref-table-wrap">
              <table class="ref-table">
                <thead><tr>${card.table.headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
                <tbody>${card.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
              </table>
            </div>`
          : '';
        const bulletsHtml = card.bullets && card.bullets.length
          ? `<ul class="ref-bullets">${card.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>`
          : '';
        const trapHtml = card.trap
          ? `<div class="ref-trap"><strong>EXAM TRAP:</strong> ${card.trap}</div>`
          : '';

        return `
          <article class="ref-card">
            <div class="ref-card-head">
              <div class="ref-card-title">
                <span class="ref-dot" style="background:${dotColor}"></span>
                <span>${esc(card.title)}</span>
              </div>
              ${card.badge ? `<span class="ref-badge info">${esc(card.badge)}</span>` : ''}
            </div>
            <div class="ref-card-body">
              ${tableHtml}
              ${bulletsHtml}
              ${trapHtml}
            </div>
          </article>`;
      }).join('');
    }

    // 6. View Switcher & Theme Sync
    const refView = document.getElementById('refView');
    const btnViewMindmap = document.getElementById('btnViewMindmap');
    const btnViewRef = document.getElementById('btnViewRef');

    function setView(mode) {
      const isRef = mode === 'ref';
      stage.classList.toggle('hidden', isRef);
      refView.classList.toggle('hidden', !isRef);
      btnViewMindmap.classList.toggle('active', !isRef);
      btnViewRef.classList.toggle('active', isRef);
      btnViewMindmap.setAttribute('aria-selected', String(!isRef));
      btnViewRef.setAttribute('aria-selected', String(isRef));
      if (!isRef) {
        renderTree();
        fitView();
      }
    }

    btnViewMindmap.addEventListener('click', () => setView('mindmap'));
    btnViewRef.addEventListener('click', () => setView('ref'));
    document.getElementById('btnRefToMindmap').addEventListener('click', () => setView('mindmap'));
    document.getElementById('btnPrintRef').addEventListener('click', () => global.print && global.print());

    const themeBtn = document.getElementById('btnMmTheme');
    function syncThemeBtn() {
      const isLight = document.documentElement.classList.contains('light');
      themeBtn.innerHTML = `${isLight ? ICONS.moon : ICONS.sun}<span>${isLight ? 'Night' : 'Daylight'}</span>`;
    }
    themeBtn.addEventListener('click', () => {
      const nextLight = !document.documentElement.classList.contains('light');
      document.documentElement.classList.toggle('light', nextLight);
      document.documentElement.classList.toggle('dark', !nextLight);
      const mode = nextLight ? 'light' : 'dark';
      try {
        localStorage.setItem('quiz_theme', mode);
        localStorage.setItem('pof_fundamentals__theme', mode);
      } catch (_) {}
      syncThemeBtn();
      renderTree();
      renderQuickRef();
    });

    global.addEventListener('resize', () => {
      if (!stage.classList.contains('hidden')) fitView();
    });

    // Initial render
    syncThemeBtn();
    renderQuickRef();
    renderTree();
    fitView();

    const params = new URLSearchParams(global.location ? global.location.search : '');
    if (params.get('view') === 'ref') setView('ref');

    return {
      nodesById,
      getVisibleCount: () => viewport.querySelectorAll('.mm-node-group').length,
      setExpandDepth,
      toggleNode,
      runSearch,
      setView,
      fitView
    };
  }

  global.ATPLMindmap = { mount };
})(window);
