/**
 * scripts/sync_vendor.js
 * Copies pinned KaTeX runtime assets from node_modules/katex/dist/ into ./vendor/katex/
 * so both GitHub Pages and the 100% offline single-file HTML bundle run with zero CDN reliance.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const KATEX_SRC = path.join(ROOT, 'node_modules', 'katex', 'dist');
const KATEX_DEST = path.join(ROOT, 'vendor', 'katex');

if (!fs.existsSync(KATEX_SRC)) {
  console.error('ERROR: node_modules/katex/dist not found. Run `npm install` first.');
  process.exit(1);
}

function copyFileSafe(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

// 1. Copy core JS & CSS files
const files = [
  ['katex.min.css', 'katex.min.css'],
  ['katex.min.js', 'katex.min.js'],
  [path.join('contrib', 'auto-render.min.js'), path.join('contrib', 'auto-render.min.js')]
];

for (const [fromRel, toRel] of files) {
  copyFileSafe(path.join(KATEX_SRC, fromRel), path.join(KATEX_DEST, toRel));
}

// 2. Copy modern .woff2 fonts only (keeps vendor/ compact while covering all modern browsers & iPad Safari)
const fontsSrc = path.join(KATEX_SRC, 'fonts');
const fontsDest = path.join(KATEX_DEST, 'fonts');
fs.mkdirSync(fontsDest, { recursive: true });

let fontCount = 0;
for (const file of fs.readdirSync(fontsSrc)) {
  if (file.endsWith('.woff2')) {
    fs.copyFileSync(path.join(fontsSrc, file), path.join(fontsDest, file));
    fontCount++;
  }
}

console.log(`Synced KaTeX vendor assets -> vendor/katex/ (${files.length} core files, ${fontCount} woff2 fonts)`);
