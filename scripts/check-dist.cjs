// Pre-deploy safety check for the built site (dist). Exits 1 on any problem, so a broken build is never published.
// 1. key pages exist, 2. every plain .js file and every inline <script> compiles,
// 3. every local <script src> / <link href> .js/.css reference points to a real file, 4. the card 404 redirect is intact.
const fs = require('fs'), path = require('path'), vm = require('vm');
const DIST = process.argv[2] || 'dist';
const REQUIRED = (process.env.CHECK_REQUIRED || 'index.html,404.html,studio/index.html,studio/view/index.html,studio/render.js,studio/admin/index.html').split(',');
const errs = [];
const walk = (d, out = []) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const s = fs.statSync(p); if (s.isDirectory()) walk(p, out); else out.push(p); } return out; };
const rel = (p) => path.relative(DIST, p).split(path.sep).join('/');
const isOgPage = (r) => /^(v|web|inv|i|og|shop)\//.test(r) || /^[a-z0-9-]+\/index\.html$/i.test(r) && !fs.existsSync(path.join('public', r)) && !fs.existsSync(path.join('public', 'dyname', r));

for (const r of REQUIRED) if (!fs.existsSync(path.join(DIST, r))) errs.push('missing page: ' + r);
const nf = path.join(DIST, '404.html');
if (fs.existsSync(nf) && process.env.CHECK_404 !== '0') { const h = fs.readFileSync(nf, 'utf8'); if (h.indexOf('var nf=') < 0 || h.indexOf('/studio/view/?t=') < 0) errs.push('404.html lost the card redirect'); }

const files = walk(DIST);
let js = 0, inl = 0, refs = 0;
for (const f of files) {
  const r = rel(f);
  if (r.startsWith('assets/')) continue; // Vite bundles (ES modules, already checked by the build)
  if (f.endsWith('.js')) {
    js++;
    try { new vm.Script(fs.readFileSync(f, 'utf8'), { filename: r }); } catch (e) { errs.push('JS syntax: ' + r + ' — ' + e.message); }
  } else if (f.endsWith('.html')) {
    if (isOgPage(r)) continue; // generated link-preview pages
    const h = fs.readFileSync(f, 'utf8');
    const re = /<script([^>]*)>([\s\S]*?)<\/script>/gi; let m;
    while ((m = re.exec(h))) {
      const attrs = m[1];
      if (/\bsrc\s*=/.test(attrs)) {
        const s = /\bsrc\s*=\s*["']([^"']+)["']/.exec(attrs); if (s && s[1].startsWith('/') && !s[1].startsWith('//')) { refs++; const p = s[1].split(/[?#]/)[0]; if (!fs.existsSync(path.join(DIST, p))) errs.push('missing script ' + s[1] + ' in ' + r); }
        continue;
      }
      const t = /\btype\s*=\s*["']([^"']+)["']/i.exec(attrs);
      if (t && !/^(text|application)\/(javascript|ecmascript)$/i.test(t[1])) continue; // json-ld, module, templates
      if (!m[2].trim()) continue;
      inl++;
      try { new vm.Script(m[2], { filename: r + ' (inline)' }); } catch (e) { errs.push('inline JS syntax: ' + r + ' — ' + e.message); }
    }
    const lr = /<link[^>]+href\s*=\s*["'](\/[^"'?#]+\.css)[^"']*["']/gi; let l;
    while ((l = lr.exec(h))) { refs++; if (!fs.existsSync(path.join(DIST, l[1]))) errs.push('missing stylesheet ' + l[1] + ' in ' + r); }
  }
}
console.log(`check-dist: ${js} js files, ${inl} inline scripts, ${refs} local references checked`);
if (errs.length) { console.error('check-dist FAILED:\n - ' + errs.slice(0, 60).join('\n - ')); process.exit(1); }
console.log('check-dist: OK');
