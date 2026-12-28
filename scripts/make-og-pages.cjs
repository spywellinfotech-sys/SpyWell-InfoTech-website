// After the build: writes a small static page for every published Studio card (/v/<slug>, /inv/<slug>, /i/<slug>, /web/<slug>)
// carrying that card's own title, description and picture, so WhatsApp/Telegram show a rich link preview.
// People are sent on to the real viewer by a script; link-preview bots read only the meta tags.
const fs = require('fs'), path = require('path');
const B = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
const ORIGIN = process.env.SITE_ORIGIN || 'https://spywell.in';
let FALLBACK = ORIGIN + '/studio/vicard-icon.png', BRAND = 'LiveCard'; // both can be changed from studio_settings (brand_name, brand_icon)
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const okImg = (u) => typeof u === 'string' && u.indexOf(B + '/storage/v1/object/public/') === 0 && u.indexOf('..') < 0 ? u : '';

let sharp = null; try { sharp = require('sharp'); } catch (e) { console.warn('sharp missing: small thumbnails skipped'); }
// keeps where the visitor came from (utm/src, Facebook/Instagram app, referrer) when the preview page hands over to the viewer
const LCSRC = fs.readFileSync(path.join(__dirname, 'lc-src.js'), 'utf8').trim();
const redirect = (to) => '<script>' + LCSRC + '(function(){var u=' + JSON.stringify(to) + ';try{var s=window.lcSrc();if(s)u+=\'&src=\'+encodeURIComponent(s)}catch(e){}try{var o=new URLSearchParams(location.search).get(\'o\');if(o&&/^[a-z][0-9a-f]{8}$/i.test(o))u+=\'&o=\'+o.toLowerCase()}catch(e){}try{var r=new URLSearchParams(location.search).get(\'r\');if(r&&/^(lc)?[0-9]{3,7}$/i.test(r))u+=\'&r=\'+r.replace(/^lc/i,\'\')}catch(e){}location.replace(u)})()</script>';
const THUMB = {}, ALIAS = {}, SHOPALIAS = {}; // slug -> small square preview url (WhatsApp shows a small side thumbnail for small images)
function page(kind, slug, d) {
  const f = (d.content_json && d.content_json.fields) || {}, im = (d.content_json && d.content_json.images) || {};
  const inv = d.product_type === 'invitation';
  let title, desc, img;
  if (inv) {
    const who = [f.bride, f.groom].filter(Boolean).join(' संग '); // birthday / puja etc. have only one name
    const MON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(f.date || ''), when = dm ? (+dm[3]) + ' ' + MON[+dm[2] - 1] + ' ' + dm[1] : '';
    title = clip((d.content_json && d.content_json.demo === true ? 'DEMO · ' : '') + (d.title || (f.heading && who ? f.heading.replace(/\s+/g, ' ').trim() + ' · ' + who : who) || f.heading || 'डिजिटल निमंत्रण'), 90);
    desc = clip([when, f.venue, f.message || 'आप सपरिवार सादर आमंत्रित हैं।'].filter(Boolean).join(' · '), 160);
    img = okImg(im.couple && im.couple.url) || okImg(im.family && im.family.url) || okImg(im.bg && im.bg.url); // the person / couple first, then family, then background
  } else {
    const isWeb = kind === 'web', nm = f.name || f.business || d.title || 'डिजिटल कार्ड';
    if (isWeb) { // mini website: the shop / business name leads
      title = clip((d.content_json && d.content_json.demo === true ? 'DEMO · ' : '') + (f.business || nm), 90);
      desc = clip([f.dealsin || f.about, f.city, 'कॉल, WhatsApp, लोकेशन और सब जानकारी एक जगह'].filter(Boolean).join(' · '), 160);
    } else { // visiting card: the person's name leads
      title = clip((d.content_json && d.content_json.demo === true ? 'DEMO · ' : '') + nm, 90);
      desc = clip([f.designation, f.business && f.name ? f.business : '', f.dealsin || 'डिजिटल विज़िटिंग कार्ड'].filter(Boolean).join(' · '), 160);
    }
    img = okImg(im.photo && im.photo.url) || okImg(im.logo && im.logo.url);
  }
  img = img || FALLBACK;
  if (!inv && THUMB[slug]) img = THUMB[slug];
  const t = kind === 'inv' || kind === 'i' ? 'i' : kind === 'web' ? 'w' : 'v';
  const LCC = !inv && /^LC\d{7}(-\d+)?$/.test(d.lc_code || '') ? d.lc_code : ''; // permanent LiveCard ID link
  const PS = /^lc\d{7}(-\d+)?$/.test(slug) ? slug.toUpperCase() : slug; // 23 Dec 2026: every link is the LiveCard ID (LC1234567)
  const url = (kind === 's' || kind === 'v') && LCC ? ORIGIN + '/v/' + LCC : kind === 's' ? ORIGIN + '/v/' + PS : ORIGIN + '/' + (kind === 'i' ? 'inv' : kind) + '/' + PS;
  const to = '/studio/view/?t=' + t + '&s=' + slug + '&b=' + Date.now().toString(36);
  const big = inv && img !== FALLBACK;
  return '<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '"><link rel="canonical" href="' + esc(url) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="' + esc(BRAND) + '"><meta property="og:url" content="' + esc(url) + '">' +
    (THUMB[slug] && img === THUMB[slug] ? '<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="200"><meta property="og:image:height" content="200">' : '') + '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:image" content="' + esc(img) + '">' +
    '<meta name="twitter:card" content="' + (big ? 'summary_large_image' : 'summary') + '"><meta name="twitter:title" content="' + esc(title) + '"><meta name="twitter:image" content="' + esc(img) + '">' +
    '<meta name="robots" content="noindex">' + redirect(to) + '</head>' +
    '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fff4ee;font-family:sans-serif"><img src="/studio/livecard-stamp-t.png" alt="" width="96" height="96" style="width:96px;height:96px"><noscript><p style="position:fixed;bottom:30px;left:0;right:0;text-align:center"><a href="' + esc(to) + '">' + esc(title) + ' — खोलें</a></p></noscript></body></html>';
}

(async () => {
  let rows = [];
  try {
    const r = await fetch(B + '/rest/v1/studio_designs?status=eq.published&slug=not.is.null&select=slug,lc_code,product_type,title,content_json&limit=2000', { headers: { apikey: K, Authorization: 'Bearer ' + K } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    rows = await r.json();
  } catch (e) { console.warn('og pages skipped:', e.message); return; }
  try {
    const br = await fetch(B + '/rest/v1/rpc/studio_brand', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: '{}' });
    if (br.ok) { const j = await br.json(); if (j && j.name) BRAND = String(j.name).slice(0, 60); if (j && /^https:\/\//.test(j.icon || '')) FALLBACK = j.icon; }
  } catch (e) { console.warn('brand default used:', e.message); }
  const TCACHE = path.join(process.env.OG_CACHE || '.ogcache', 'thumbs'), TUSED = new Set(); let hits = 0;
  if (sharp) {
    fs.mkdirSync(path.join('dist', 'og'), { recursive: true }); fs.mkdirSync(TCACHE, { recursive: true });
    for (const d of rows) {
      const slug = String(d.slug || '').toLowerCase();
      if (d.product_type === 'invitation' || !/^[a-z0-9-]{1,60}$/.test(slug)) continue;
      const im = (d.content_json && d.content_json.images) || {}, src = okImg(im.photo && im.photo.url) || okImg(im.logo && im.logo.url);
      if (!src) continue;
      try {
        // storage file names are unique per upload, so a thumbnail made once is reused (no repeat download)
        const ck = path.join(TCACHE, require('crypto').createHash('sha1').update(src).digest('hex') + '.jpg');
        if (fs.existsSync(ck)) { fs.copyFileSync(ck, path.join('dist', 'og', slug + '.jpg')); TUSED.add(path.basename(ck)); THUMB[slug] = ORIGIN + '/og/' + slug + '.jpg'; hits++; continue; }
        const r = await fetch(src); if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        await sharp(buf).rotate().resize(200, 200, { fit: 'cover', position: 'attention' }).jpeg({ quality: 80 }).toFile(path.join('dist', 'og', slug + '.jpg'));
        fs.copyFileSync(path.join('dist', 'og', slug + '.jpg'), ck); TUSED.add(path.basename(ck));
        THUMB[slug] = ORIGIN + '/og/' + slug + '.jpg';
      } catch (e) { console.warn('thumb skipped', slug, e.message); }
    }
  }
  if (sharp) { for (const f of fs.readdirSync(TCACHE)) if (!TUSED.has(f)) fs.rmSync(path.join(TCACHE, f)); console.log('thumbnails from cache:', hits, '/', TUSED.size); }
  // old links (mobile-number slugs, names, old codes) -> current LC slug: same preview, opens the new LC link (23 Dec 2026)
  try {
    const ar = await fetch(B + '/rest/v1/rpc/lc_slug_aliases', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: '{}' });
    const al = ar.ok ? await ar.json() : [];
    for (const a of (Array.isArray(al) ? al : [])) {
      const o = String(a.o || '').toLowerCase(), cur = String(a.s || '').toLowerCase(); if (!/^[a-z0-9-]{1,60}$/.test(o) || !cur) continue;
      const key = (a.t === 'invitation' ? 'i:' : 'v:') + cur; (ALIAS[key] = ALIAS[key] || []).push(o); if (/^lc\d{7}(-\d+)?$/.test(o)) ALIAS[key].push(o.toUpperCase());
      if (a.t !== 'invitation') { (SHOPALIAS[cur] = SHOPALIAS[cur] || []).push(o); if (/^lc\d{7}(-\d+)?$/.test(o)) SHOPALIAS[cur].push(o.toUpperCase()); }
    }
    console.log('old links kept:', al.length);
  } catch (e) { console.warn('aliases skipped:', e.message); }
  let n = 0;
  for (const d of rows) {
    const slug = String(d.slug || '').toLowerCase();
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) continue;
    const kinds = d.product_type === 'invitation' ? ['inv', 'i'] : ['v', 'web'];
    // short link livecard.in/<slug> as a real page (HTTP 200), so it opens everywhere and shows a preview
    if (d.product_type !== 'invitation' && /^[a-z0-9-]{3,40}$/.test(slug) && !/^(about|services|products|portfolio|industries|contact|privacy|terms|refund|studio|plans|g|c|i|v|web|inv|card|apps|og|assets|dyname|admin|app|api|static|images|img|public|favicon|robots|sitemap|index)$/.test(slug)) kinds.push('s');
    const names = [slug].concat(/^lc\d{7}(-\d+)?$/.test(slug) ? [slug.toUpperCase()] : []).concat(ALIAS[(d.product_type === 'invitation' ? 'i:' : 'v:') + slug] || []);
    for (const nm of names) for (const k of kinds) {
      if (k === 's' && (nm !== slug && !/^(lc\d{7}(-\d+)?|[0-9a-z-]{3,40})$/i.test(nm) || /^(about|services|products|portfolio|industries|contact|privacy|terms|refund|studio|plans|g|c|i|v|web|inv|card|apps|og|assets|dyname|admin|app|api|static|images|img|public|favicon|robots|sitemap|index|shop|store|pay|n|p|m|lead|printer|reseller)$/i.test(nm))) continue;
      const dir = k === 's' ? path.join('dist', nm) : path.join('dist', k, nm);
      if (fs.existsSync(path.join(dir, 'index.html'))) continue; // never overwrite a real page
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.html'), page(k, slug, d)); n++;
    }
    // livecard.in/v/LC0001234 (and lower case): the permanent link that survives a mobile-number change
    if (d.product_type !== 'invitation' && /^LC\d{7}(-\d+)?$/.test(d.lc_code || '')) {
      for (const code of [d.lc_code, d.lc_code.toLowerCase()]) {
        const dir = path.join('dist', 'v', code);
        if (fs.existsSync(path.join(dir, 'index.html'))) continue;
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), page('v', slug, d)); n++;
      }
    }
  }
  console.log('og pages written:', n);

  // mini store: livecard.in/shop/<slug> with the store's own name and a product photo
  let ns = 0;
  try {
    const sr = await fetch(B + '/rest/v1/rpc/lc_store_slugs', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: '{}' });
    const list = sr.ok ? await sr.json() : [];
    for (const it of (Array.isArray(list) ? list : [])) {
      const slug = String(it.s || '').toLowerCase();
      if (!/^[a-z0-9-]{1,60}$/.test(slug)) continue;
      const snames = [slug].concat(/^lc\d{7}(-\d+)?$/.test(slug) ? [slug.toUpperCase()] : []).concat(SHOPALIAS[slug] || []).filter((x) => !fs.existsSync(path.join('dist', 'shop', x, 'index.html')));
      if (!snames.length) continue;
      const pr = await fetch(B + '/rest/v1/rpc/studio_store_public', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }) });
      const st = pr.ok ? await pr.json() : null; if (!st || !st.title) continue;
      const prods = Array.isArray(st.products) ? st.products : [];
      const pimg = (prods.find((x) => x && x.in !== false && okImg(x.img)) || prods.find((x) => x && okImg(x.img)) || {}).img;
      const img = okImg(pimg) || THUMB[slug] || okImg(st.logo) || okImg(st.photo) || ORIGIN + '/studio/store/og.jpg?v=3';
      const pay = [st.upi ? 'UPI' : '', st.cod ? 'कैश ऑन डिलीवरी' : ''].filter(Boolean).join(' / ');
      const title = clip(st.title + ' · ऑनलाइन स्टोर', 90);
      const desc = clip([prods.length + ' प्रोडक्ट', st.city, 'देखें और WhatsApp पर ऑर्डर करें', pay].filter(Boolean).join(' · '), 160);
      const url = ORIGIN + '/shop/' + (/^lc\d{7}(-\d+)?$/.test(slug) ? slug.toUpperCase() : slug), to = '/studio/store/view/?s=' + slug;
      const html = '<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '"><link rel="canonical" href="' + esc(url) + '">' +
        '<meta property="og:type" content="website"><meta property="og:site_name" content="' + esc(BRAND) + '"><meta property="og:url" content="' + esc(url) + '">' +
        '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:image" content="' + esc(img) + '">' +
        '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) + '"><meta name="twitter:description" content="' + esc(desc) + '"><meta name="twitter:image" content="' + esc(img) + '">' +
        '<meta name="robots" content="noindex">' + redirect(to) + '</head>' +
        '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fff4ee;font-family:sans-serif"><img src="/studio/livecard-stamp-t.png" alt="" width="96" height="96" style="width:96px;height:96px"><noscript><p style="position:fixed;bottom:30px;left:0;right:0;text-align:center"><a href="' + esc(to) + '">' + esc(title) + ' — खोलें</a></p></noscript></body></html>';
      for (const x of snames) { const dir = path.join('dist', 'shop', x); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'index.html'), html); ns++; }
    }
  } catch (e) { console.warn('shop pages skipped:', e.message); }
  console.log('shop pages written:', ns);
})();
