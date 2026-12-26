// LiveCard adaptive layout (22 Dec 2026, John: "Har resolution pe", "Adaptive system banao").
// Runs on the finished livecard.in site (dist) before bust-cache.cjs: puts /studio/lc-layout.css as the FIRST stylesheet
// of every page, so every page (new ones too) gets the shared guards + building blocks, and each page's own CSS still wins.
// Pages without a viewport tag get the standard phone one (otherwise phones show them zoomed out at 980px).
// Usage: node scripts/lc-layout-inject.cjs dist
const fs = require('fs'), path = require('path');
const DIST = process.argv[2] || 'dist';
const CSS = '/studio/lc-layout.css';
const WA = '/studio/lc-waicon.js'; // real WhatsApp logo in place of the 💬 emoji on every page (John 26 Dec 2026: "sab jagah")
const HAS_WA = fs.existsSync(path.join(DIST, 'studio/lc-waicon.js'));
if (!fs.existsSync(path.join(DIST, 'studio/lc-layout.css'))) { console.log('lc-layout.css missing, nothing done'); process.exit(0); }
const walk = (d, out = []) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const s = fs.statSync(p); if (s.isDirectory()) { if (n !== 'assets' && n !== 'node_modules') walk(p, out); } else if (n.endsWith('.html')) out.push(p); } return out; };
let done = 0, vp = 0, skip = 0;
for (const f of walk(DIST)) {
  let h = fs.readFileSync(f, 'utf8');
  const needCss = !h.includes(CSS), needWa = HAS_WA && !h.includes(WA);
  if (!needCss && !needWa) { skip++; continue; }
  const m = /<head[^>]*>/i.exec(h);
  if (!m || !/<body/i.test(h)) { skip++; continue; } // redirects / fragments: leave alone
  let ins = '';
  if (needCss && !/<meta[^>]+name=["']?viewport/i.test(h)) { ins += '<meta name="viewport" content="width=device-width,initial-scale=1">'; vp++; }
  if (needCss) ins += '<link rel="stylesheet" href="' + CSS + '">';
  if (needWa) ins += '<script src="' + WA + '" defer></script>';
  // after <meta charset> when it is the first thing in <head>, so the charset stays within the first bytes
  const cs = /^\s*<meta[^>]+charset[^>]*>/i.exec(h.slice(m.index + m[0].length));
  const at = m.index + m[0].length + (cs ? cs[0].length : 0);
  h = h.slice(0, at) + ins + h.slice(at);
  fs.writeFileSync(f, h); done++;
}
console.log('lc-layout: added to ' + done + ' pages, viewport added to ' + vp + ', skipped ' + skip);
