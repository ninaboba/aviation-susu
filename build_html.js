/**
 * build_html.js — 100% Self-Contained Offline Standalone Website Bundler
 *
 * SOURCE OF TRUTH (never overwritten by this script):
 *   - HTML & UI:   index.html
 *   - CSS:         css/input.css -> css/app.css (compiled via Tailwind CLI)
 *   - KaTeX:       vendor/katex/
 *   - Scripts:     js/*.js, js/components/*.js, js/views/*.js
 *   - Catalog:     data/catalog.json
 *   - Questions:   data/subjects/*.json, data/cae_oxford/*.json
 *   - Assets:      donate_qr.jpg, data/cae_oxford/assets/
 *
 * Usage:
 *   npm run build                        (recommended: validate + sync vendor + build CSS + build offline)
 *   node build_html.js                   (all sections -> PoF-QuestionBank-website.html)
 *   node build_html.js --section caat    (CAAT only -> PoF-QuestionBank-caat.html)
 *   node build_html.js --section cae_oxford (CAE Oxford only -> PoF-QuestionBank-cae-oxford.html)
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SOURCE = path.join(ROOT, 'index.html');

// Parse optional --section caat|cae_oxford|all
let sectionFilter = 'all';
const secArgIdx = process.argv.indexOf('--section');
if (secArgIdx !== -1 && process.argv[secArgIdx + 1]) {
  sectionFilter = process.argv[secArgIdx + 1].trim();
}
const OUT_MAP = {
  all: 'PoF-QuestionBank-website.html',
  caat: 'PoF-QuestionBank-caat.html',
  cae_oxford: 'PoF-QuestionBank-cae-oxford.html'
};
const SINGLE_FILE = path.join(ROOT, OUT_MAP[sectionFilter] || OUT_MAP.all);

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

const escapeScriptClose = (str) => str.replace(/<\/script/gi, '<\\/script');

if (!fs.existsSync(SOURCE)) {
  console.error('ERROR: Source file not found: ' + SOURCE);
  process.exit(1);
}

let html = fs.readFileSync(SOURCE, 'utf8');

// 1. Inline compiled CSS (css/app.css)
const appCssPath = path.join(ROOT, 'css', 'app.css');
if (!fs.existsSync(appCssPath)) {
  console.error('ERROR: css/app.css not found. Run `npm run build:css` first.');
  process.exit(1);
}
const appCss = fs.readFileSync(appCssPath, 'utf8');
const appCssLinkRe = /<link\s+rel=["']stylesheet["']\s+href=["']\.\/css\/app\.css[^"']*["'][^>]*>/i;
if (appCssLinkRe.test(html)) {
  html = html.replace(
    appCssLinkRe,
    () => `<!-- Inlined Pre-Compiled Tailwind + EFB Theme CSS -->\n  <style>\n${appCss}\n  </style>`
  );
} else {
  console.warn('WARN: ./css/app.css link tag not found in index.html');
}

// 2. Inline vendored KaTeX CSS (with embedded base64 .woff2 fonts for true offline math!)
const katexCssPath = path.join(ROOT, 'vendor', 'katex', 'katex.min.css');
const katexFontsDir = path.join(ROOT, 'vendor', 'katex', 'fonts');
const katexCssLinkRe = /<link\s+rel=["']stylesheet["']\s+href=["']\.\/vendor\/katex\/katex\.min\.css[^"']*["'][^>]*>/i;
if (fs.existsSync(katexCssPath) && katexCssLinkRe.test(html)) {
  let katexCss = fs.readFileSync(katexCssPath, 'utf8');

  // Replace @font-face src declarations with base64 woff2 data URIs only (zero external font requests)
  katexCss = katexCss.replace(
    /src:url\(fonts\/([^)]+?)\.woff2\)\s*format\("woff2"\)(?:,url\(fonts\/[^)]+\)\s*format\("[^"]+"\))*/g,
    (match, fontBase) => {
      const woff2Path = path.join(katexFontsDir, fontBase + '.woff2');
      if (fs.existsSync(woff2Path)) {
        const b64 = fs.readFileSync(woff2Path).toString('base64');
        return `src:url(data:font/woff2;base64,${b64}) format("woff2")`;
      }
      return match;
    }
  );

  html = html.replace(
    katexCssLinkRe,
    () => `<!-- Inlined KaTeX CSS + Base64 WOFF2 Fonts -->\n  <style>\n${katexCss}\n  </style>`
  );
}

// 3. Inline vendored KaTeX JS scripts
const katexScripts = [
  {
    re: /<script(?:\s+defer)?\s+src=["']\.\/vendor\/katex\/katex\.min\.js[^"']*["']><\/script>/i,
    file: path.join(ROOT, 'vendor', 'katex', 'katex.min.js'),
    label: 'KaTeX Runtime'
  },
  {
    re: /<script(?:\s+defer)?\s+src=["']\.\/vendor\/katex\/contrib\/auto-render\.min\.js[^"']*["']><\/script>/i,
    file: path.join(ROOT, 'vendor', 'katex', 'contrib', 'auto-render.min.js'),
    label: 'KaTeX Auto-Render'
  }
];

for (const ks of katexScripts) {
  if (fs.existsSync(ks.file) && ks.re.test(html)) {
    const code = escapeScriptClose(fs.readFileSync(ks.file, 'utf8'));
    html = html.replace(ks.re, () => `<!-- Inlined ${ks.label} -->\n  <script>\n${code}\n  </script>`);
  }
}

// 4. Inline QR code image as Base64 Data URI
const qrPath = path.join(ROOT, 'donate_qr.jpg');
if (fs.existsSync(qrPath)) {
  const qrDataUri = `data:image/jpeg;base64,${fs.readFileSync(qrPath).toString('base64')}`;
  html = html.replace(/src=["'](?:\.\/)?donate_qr\.jpg["']/g, () => `src="${qrDataUri}"`);
}
const failBannerPath = path.join(ROOT, 'fail_banner.jpg');
if (fs.existsSync(failBannerPath)) {
  const failBannerDataUri = `data:image/jpeg;base64,${fs.readFileSync(failBannerPath).toString('base64')}`;
  html = html.replace(/src=["'](?:\.\/)?fail_banner\.jpg["']/g, () => `src="${failBannerDataUri}"`);
}
const failBanner2Path = path.join(ROOT, 'fail_banner_2.jpg');
if (fs.existsSync(failBanner2Path)) {
  const failBanner2DataUri = `data:image/jpeg;base64,${fs.readFileSync(failBanner2Path).toString('base64')}`;
  html = html.replace(/src=["'](?:\.\/)?fail_banner_2\.jpg["']/g, () => `src="${failBanner2DataUri}"`);
}

// 5. Load Multi-Section Catalog, Ready Question Banks & Referenced Figure Assets
const catalogPath = path.join(ROOT, 'data', 'catalog.json');
if (!fs.existsSync(catalogPath)) {
  console.error('ERROR: data/catalog.json not found.');
  process.exit(1);
}
const rawCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const catalog = sectionFilter === 'all'
  ? rawCatalog
  : {
      ...rawCatalog,
      sections: (rawCatalog.sections || []).filter((s) => s.id === sectionFilter)
    };
const embeddedData = {};
const embeddedAssets = {};
let bankCount = 0;
let assetCount = 0;

for (const section of catalog.sections || []) {
  const prefix = section.storagePrefix || '';
  for (const bank of section.banks || []) {
    if (bank.status !== 'ready') continue;
    const qFile = path.resolve(ROOT, bank.file);
    if (!fs.existsSync(qFile)) {
      console.warn(`WARN: Bank file missing (${bank.file}), skipping.`);
      continue;
    }
    const questions = JSON.parse(fs.readFileSync(qFile, 'utf8'));
    const bankKey = prefix + bank.subjectKey;
    embeddedData[bankKey] = questions;
    bankCount++;

    // Inline any referenced figure images (e.g. ATPL CAE Oxford diagrams)
    for (const q of questions) {
      const imgs = Array.isArray(q.images) ? q.images : (q.image ? [q.image] : []);
      for (const img of imgs) {
        const src = typeof img === 'string' ? img : (img && img.src);
        if (!src || /^data:|^https?:\/\//i.test(src)) continue;
        const absImg = path.resolve(ROOT, src);
        if (fs.existsSync(absImg) && !embeddedAssets[src]) {
          const ext = path.extname(absImg).toLowerCase();
          const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
          const dataUri = `data:${mime};base64,${fs.readFileSync(absImg).toString('base64')}`;
          embeddedAssets[src] = dataUri;
          assetCount++;
        }
      }
    }
  }
}

// 6. Discover and inline all modular ./js/**/*.js scripts in exact HTML load order
const jsScriptRe = /<script\s+src=["'](\.\/js\/[^"'?]+)(?:\?[^"']*)?["']><\/script>/gi;
const discoveredScripts = [];
let match;
while ((match = jsScriptRe.exec(html)) !== null) {
  discoveredScripts.push({ tag: match[0], relPath: match[1] });
}

if (discoveredScripts.length === 0) {
  console.error('ERROR: No ./js/*.js script tags found in index.html.');
  process.exit(1);
}

const embeddedDataBlock = `<!-- Embedded Multi-Section Offline Catalog, Question Banks & Assets -->
  <script>
    window.EMBEDDED_CATALOG = ${escapeScriptClose(JSON.stringify(catalog))};
    window.EMBEDDED_DATA = ${escapeScriptClose(JSON.stringify(embeddedData))};
    window.EMBEDDED_ASSETS = ${escapeScriptClose(JSON.stringify(embeddedAssets))};
  </script>`;

const inlinedModules = discoveredScripts
  .map(({ relPath }) => {
    const absPath = path.resolve(ROOT, relPath);
    if (!fs.existsSync(absPath)) {
      console.error('ERROR: Referenced JS module missing: ' + relPath);
      process.exit(1);
    }
    const content = escapeScriptClose(fs.readFileSync(absPath, 'utf8'));
    return `  <!-- Inlined ${relPath} -->\n  <script>\n${content}\n  </script>`;
  })
  .join('\n');

// Replace first JS script tag with embedded data + all modules, and strip subsequent JS script tags
let replacedFirst = false;
html = html.replace(jsScriptRe, () => {
  if (!replacedFirst) {
    replacedFirst = true;
    return `${embeddedDataBlock}\n${inlinedModules}`;
  }
  return '';
});

fs.writeFileSync(SINGLE_FILE, html, 'utf8');

const srcKB = (fs.statSync(SOURCE).size / 1024).toFixed(1);
const cssKB = (fs.statSync(appCssPath).size / 1024).toFixed(1);
const outKB = (fs.statSync(SINGLE_FILE).size / 1024).toFixed(1);

console.log('Built 100% self-contained offline bundle successfully!');
console.log(`  Source  : index.html                    (${srcKB} KB)`);
console.log(`  CSS     : css/app.css                   (${cssKB} KB)`);
console.log(`  Modules : ${discoveredScripts.length} JS files inlined`);
console.log(`  Data    : ${bankCount} ready bank(s), ${assetCount} figure asset(s)`);
console.log(`  Output  : ${path.basename(SINGLE_FILE)} (${outKB} KB)`);
