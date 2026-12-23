// Link previews that look like the real card: screenshots every published visiting card (/v) and mini website (/web)
// from the built site, puts the picture on a 1200x630 canvas, and points og:image of the preview pages at it.
// Needs playwright + chromium (installed by the workflow). Any failure just leaves the old small photo preview in place.
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
// Cache: a card is screenshotted again only when the card (updated_at), its template or the viewer code changed,
// or the cached picture is over 7 days old. Everything else is copied from .ogcache (kept between runs by the workflow).
const B = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
const CACHE = process.env.OG_CACHE || '.ogcache', SHOTS = path.join(CACHE, 'shots'), NEWSHOTS = path.join(CACHE, 'shots.new'), MAXAGE = 7 * 864e5;
const sha = (x) => crypto.createHash('sha1').update(x).digest('hex');
const ORIGIN = process.env.SITE_ORIGIN || 'https://spywell.in', DIST = 'dist', LIMIT = 400;
let chromium, sharp;
try { chromium = require('playwright').chromium; } catch (e) { console.warn('playwright missing, shots skipped'); process.exit(0); }
try { sharp = require('sharp'); } catch (e) { console.warn('sharp missing, shots skipped'); process.exit(0); }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(8799, r));
  const jobs = [], others = [];
  // 23 Dec 2026: a page whose viewer link points at another slug (old mobile link, LC1234567 in capitals, old code) is not
  // shot again; it gets the picture of the card it opens, so every link to a card shows the same big preview.
  const targetOf = (k, dirName) => { try { const h = fs.readFileSync(path.join(DIST, k, dirName, 'index.html'), 'utf8'); const m = h.match(/\/studio\/view\/\?t=[a-z]&(?:amp;)?s=([a-z0-9-]+)/); return m ? m[1] : dirName; } catch (e) { return dirName; } };
  for (const k of ['v', 'web', 'inv']) {
    const dir = path.join(DIST, k); if (!fs.existsSync(dir)) continue;
    for (const slug of fs.readdirSync(dir)) { if (fs.existsSync(path.join(dir, slug, 'index.html')) && /^[a-z0-9-]+$/.test(slug) && targetOf(k, slug) === slug) jobs.push([k, slug]); else if (fs.existsSync(path.join(dir, slug, 'index.html'))) others.push([k, slug]); }
  }
  // what a card looks like depends on: the card row, its template, and the viewer code
  let UPD = {}, TPL = '', CODE = '';
  try {
    const r = await fetch(B + '/rest/v1/studio_designs?status=eq.published&slug=not.is.null&select=slug,updated_at,template_id&limit=2000', { headers: { apikey: K, Authorization: 'Bearer ' + K } });
    if (r.ok) for (const d of await r.json()) UPD[String(d.slug).toLowerCase()] = (d.updated_at || '') + '|' + (d.template_id || '');
    const t = await fetch(B + '/rest/v1/studio_templates?select=id,config&order=id.asc', { headers: { apikey: K, Authorization: 'Bearer ' + K } });
    if (t.ok) TPL = sha(await t.text());
  } catch (e) { console.warn('cache info unavailable, shooting all:', e.message); UPD = {}; }
  // only the files that change how a card looks; any other code change must not throw away every picture (21 Dec 2026)
  try { const h = crypto.createHash('sha1'); h.update(fs.readFileSync(path.join(DIST, 'studio/view/index.html'))); for (const f of ['render.js', 'i18n.js', 'i18n-data.js', 'i18n-extra.js', 'lc-theme.js']) { const fp = path.join(DIST, 'studio', f); if (fs.existsSync(fp)) h.update(fs.readFileSync(fp)); } CODE = h.digest('hex'); } catch (e) { CODE = String(Date.now()); }
  // last good picture of every card, kept by slug: used when a card can't be shot in this run (time budget, error)
  const BYSLUG = path.join(CACHE, 'byslug'), NEWBY = path.join(CACHE, 'byslug.new');
  fs.rmSync(NEWBY, { recursive: true, force: true }); fs.mkdirSync(NEWBY, { recursive: true }); fs.mkdirSync(BYSLUG, { recursive: true });
  const keepBy = (k, slug) => { for (const f of outs(k, slug)) { const src = path.join(DIST, 'og', f); if (fs.existsSync(src)) fs.copyFileSync(src, path.join(NEWBY, f)); } };
  const oldBy = (k, slug) => { const f0 = outs(k, slug)[0]; if (!fs.existsSync(path.join(BYSLUG, f0))) return false; for (const f of outs(k, slug)) { const src = path.join(BYSLUG, f); if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(DIST, 'og', f)); fs.copyFileSync(src, path.join(NEWBY, f)); } } return true; };
  fs.rmSync(NEWSHOTS, { recursive: true, force: true }); fs.mkdirSync(NEWSHOTS, { recursive: true });
  const sigOf = (k, slug) => UPD[slug] && TPL ? sha([CODE, TPL, k, slug, UPD[slug]].join('#')) : null;
  const outs = (k, slug) => k === 'inv' ? ['inv-' + slug + '.jpg'] : [k + '-' + slug + '.jpg', 't-' + k + '-' + slug + '.jpg'];
  function fromCache(k, slug) {
    const sig = sigOf(k, slug); if (!sig) return false;
    const dir = path.join(SHOTS, sig); const meta = path.join(dir, 'at');
    if (!fs.existsSync(meta) || Date.now() - +fs.readFileSync(meta, 'utf8') > MAXAGE) return false;
    const need = outs(k, slug).slice(0, 1); if (!need.every((f) => fs.existsSync(path.join(dir, f)))) return false;
    for (const f of outs(k, slug)) if (fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(dir, f), path.join(DIST, 'og', f));
    fs.cpSync(dir, path.join(NEWSHOTS, sig), { recursive: true });
    return true;
  }
  function toCache(k, slug) {
    const sig = sigOf(k, slug); if (!sig) return;
    const dir = path.join(NEWSHOTS, sig); fs.mkdirSync(dir, { recursive: true });
    for (const f of outs(k, slug)) if (fs.existsSync(path.join(DIST, 'og', f))) fs.copyFileSync(path.join(DIST, 'og', f), path.join(dir, f));
    fs.writeFileSync(path.join(dir, 'at'), String(Date.now()));
  }
  function metaInv(slug, img) {
    const u2 = ORIGIN + '/og/inv-' + (img || slug) + '.jpg';
    for (const kk of ['inv', 'i']) { const pf2 = path.join(DIST, kk, slug, 'index.html'); if (!fs.existsSync(pf2)) continue; let h2 = fs.readFileSync(pf2, 'utf8');
      h2 = h2.replace(/(<meta property="og:image" content=")[^"]*(">)/, '$1' + u2 + '$2<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="360"><meta property="og:image:height" content="360">')
        .replace(/(<meta name="twitter:image" content=")[^"]*(">)/, '$1' + u2 + '$2').replace(/(<meta name="twitter:card" content=")[^"]*(">)/, '$1summary$2'); fs.writeFileSync(pf2, h2); }
  }
  function metaCard(k, slug, img) {
    const pf = path.join(DIST, k, slug, 'index.html'); let h = fs.readFileSync(pf, 'utf8'); const u = ORIGIN + '/og/' + k + '-' + (img || slug) + '.jpg';
    h = h.replace(/<meta property="og:image:type"[^>]*><meta property="og:image:width"[^>]*><meta property="og:image:height"[^>]*>/, '')
      .replace(/(<meta property="og:image" content=")[^"]*(">)/, '$1' + u + '$2<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">')
      .replace(/(<meta name="twitter:image" content=")[^"]*(">)/, '$1' + u + '$2').replace(/(<meta name="twitter:card" content=")[^"]*(">)/, '$1summary_large_image$2');
    fs.writeFileSync(pf, h);
  }
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, locale: 'hi-IN' });
  fs.mkdirSync(path.join(DIST, 'og'), { recursive: true });
  let ok = 0, cached = 0, late = 0;
  // 21 Dec 2026 (John: changes must show at once): the deploy must not wait minutes for screenshots.
  // Cached pictures are copied first; then new or changed cards are shot newest first, inside a time budget.
  // A card not shot in time keeps its photo preview (title, text and photo are already in its page) and is shot next deploy.
  const BUDGET = (+process.env.OG_SHOT_BUDGET || 100) * 1000, T0 = Date.now();
  const todo = [];
  for (const [k, slug] of jobs.slice(0, LIMIT)) {
    if (fromCache(k, slug)) { if (k === 'inv') metaInv(slug); else metaCard(k, slug); keepBy(k, slug); ok++; cached++; continue; }
    todo.push([k, slug]);
  }
  const updOf = (slug) => String(UPD[slug] || '').split('|')[0];
  todo.sort((a, b) => (updOf(b[1]) > updOf(a[1]) ? 1 : updOf(b[1]) < updOf(a[1]) ? -1 : 0));
  for (const [k, slug] of todo) {
    if (Date.now() - T0 > BUDGET) { late++; if (oldBy(k, slug)) { if (k === 'inv') metaInv(slug); else metaCard(k, slug); } continue; }
    const page = await ctx.newPage();
    try {
      await page.goto('http://localhost:8799/studio/view/?t=' + (k === 'web' ? 'w' : k === 'inv' ? 'i' : 'v') + '&s=' + slug + '&nt=1', { waitUntil: 'load', timeout: 15000 });
      try { await page.waitForLoadState('networkidle', { timeout: 4000 }); } catch (e) { } // cards with maps / videos never go idle
      await page.waitForFunction(() => { const b = document.getElementById('sheet'); return b && b.children.length > 0 && !/उपलब्ध नहीं|नहीं खुल|चालू नहीं/.test(b.innerText); }, { timeout: 10000 });
      await page.waitForTimeout(1200);
      await page.evaluate(() => { document.querySelectorAll('*').forEach((e) => { const s = getComputedStyle(e); if (s.position === 'fixed') e.style.display = 'none'; }); window.scrollTo(0, 0); });
      if (k === 'inv') { // invitations: a small square preview of the cover
        await page.waitForTimeout(1800);
        const sq = await page.screenshot({ clip: { x: 0, y: 0, width: 408, height: 408 } });
        await sharp(sq).resize(360, 360, { fit: 'cover' }).jpeg({ quality: 80 }).toFile(path.join(DIST, 'og', 'inv-' + slug + '.jpg'));
        metaInv(slug); toCache(k, slug); keepBy(k, slug);
        ok++; await page.close(); continue;
      }
      try { const th = await page.screenshot({ clip: { x: 0, y: 0, width: 420, height: k === 'v' ? 600 : 672 } }); await sharp(th).resize({ width: 300 }).jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(DIST, 'og', 't-' + k + '-' + slug + '.jpg')); } catch (e) { }
      let buf;
      if (k === 'v') { const el = await page.$('#sheet .sr-vc, #sheet .sr'); if (!el) throw new Error('no card'); buf = await el.screenshot(); const mt = await sharp(buf).metadata(); const ch = Math.min(mt.height - 8, 700); buf = await sharp(buf).extract({ left: 6, top: 4, width: mt.width - 12, height: ch }).toBuffer(); }
      else buf = await page.screenshot({ clip: { x: 0, y: 0, width: 408, height: 500 } });
      const card = await sharp(buf).resize({ height: 600, fit: 'inside' }).png().toBuffer(); const m = await sharp(card).metadata();
      const bg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a0a10"/><stop offset="1" stop-color="#d4141c"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/></svg>');
      await sharp(bg).composite([{ input: card, left: Math.round((1200 - m.width) / 2), top: Math.round((630 - m.height) / 2) }]).jpeg({ quality: 82 }).toFile(path.join(DIST, 'og', k + '-' + slug + '.jpg'));
      metaCard(k, slug); toCache(k, slug); keepBy(k, slug);
      ok++;
    } catch (e) { console.warn('shot skipped', k, slug, String(e.message).split('\n')[0]); if (oldBy(k, slug)) { if (k === 'inv') metaInv(slug); else metaCard(k, slug); } }
    await page.close();
  }
  let linked = 0;
  for (const [k, dn] of others) {
    const t = targetOf(k, dn); if (!t || t === dn) continue;
    try {
      if (k === 'inv') { if (fs.existsSync(path.join(DIST, 'og', 'inv-' + t + '.jpg'))) { metaInv(dn, t); linked++; } }
      else if (fs.existsSync(path.join(DIST, 'og', k + '-' + t + '.jpg'))) { metaCard(k, dn, t); linked++; }
    } catch (e) { console.warn('link preview copy skipped', k, dn, e.message); }
  }
  // short links livecard.in/<x> (and livecard.in/LC1234567): same big picture as the card they open
  try { for (const dn of fs.readdirSync(DIST)) { const pf = path.join(DIST, dn, 'index.html'); if (!fs.existsSync(pf) || !/^[A-Za-z0-9-]{3,40}$/.test(dn)) continue;
    const h = fs.readFileSync(pf, 'utf8'); const m = h.match(/\/studio\/view\/\?t=v&(?:amp;)?s=([a-z0-9-]+)/); if (!m || !/name="robots" content="noindex"/.test(h)) continue;
    if (!fs.existsSync(path.join(DIST, 'og', 'v-' + m[1] + '.jpg'))) continue;
    const u = ORIGIN + '/og/v-' + m[1] + '.jpg';
    fs.writeFileSync(pf, h.replace(/<meta property="og:image:type"[^>]*><meta property="og:image:width"[^>]*><meta property="og:image:height"[^>]*>/, '')
      .replace(/(<meta property="og:image" content=")[^"]*(">)/, '$1' + u + '$2<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">')
      .replace(/(<meta name="twitter:image" content=")[^"]*(">)/, '$1' + u + '$2').replace(/(<meta name="twitter:card" content=")[^"]*(">)/, '$1summary_large_image$2')); linked++; } } catch (e) { console.warn('short link previews skipped', e.message); }
  console.log('previews linked to their card picture:', linked);
  await browser.close(); server.close();
  fs.rmSync(SHOTS, { recursive: true, force: true }); fs.renameSync(NEWSHOTS, SHOTS); // keep only what this run used
  fs.rmSync(BYSLUG, { recursive: true, force: true }); fs.renameSync(NEWBY, BYSLUG);
  console.log('card shots:', ok, '/', jobs.length, '· from cache:', cached, '· new:', ok - cached, '· left for next deploy:', late);
})().catch((e) => { console.warn('og shots failed:', e.message); try { server.close(); } catch (x) { } process.exit(0); });
