// Social media optimization for the livecard.in info pages, run on dist after the /dyname/ -> / rewrite.
// For every page that comes from public/dyname (home, plans, city/business pages, blog, free ...):
//  - fills missing Open Graph + Twitter tags (title, description, url, site name, locale, 1200x630 image, alt)
//  - gives the "free card" style pages the share picture made from the real LiveCard card screenshot (og-card.jpg)
//  - adds the in-house visit counter (lc-t.js, counts visits by source) where a page lacks it
//  - adds a small "Follow LiveCard" row with the real social profiles where a page has none
// Never touches card / mini website / store pages (/v, /web, /inv, /i, /shop, /studio).
const fs = require('fs'), path = require('path');
const DIST = process.argv[2] || 'dist', ORIGIN = 'https://livecard.in', SRC = path.join('public', 'dyname');
const SOCIAL = [['Facebook', 'https://www.facebook.com/livecard.in'], ['Instagram', 'https://www.instagram.com/livecard_in/'], ['YouTube', 'https://www.youtube.com/@livecard_in']];
const BIG = new Set(['og.jpg', 'og-card.jpg']); // our own 1200x630 pictures
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const unesc = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// pages whose share picture should show the real card (free card / we make it / city / business / blog posts)
const CARDPIC = (rel) => /^(free|card-banwaiye|free-digital-business-card|digital-visiting-card[a-z-]*|online-visiting-card|digital-business-card-maker|blog\/[a-z0-9-]+)$/.test(rel);

function pages(dir, base = '') {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const rel = base ? base + '/' + e.name : e.name;
    if (fs.existsSync(path.join(dir, e.name, 'index.html'))) out.push(rel);
    out = out.concat(pages(path.join(dir, e.name), rel));
  }
  return out;
}
const meta = (h, attr, key) => { const m = h.match(new RegExp('<meta[^>]*' + attr + '=["\']' + key.replace(/[.:]/g, '\\$&') + '["\'][^>]*>', 'i')); if (!m) return null; const c = m[0].match(/content=["']([^"']*)["']/i); return c ? unesc(c[1]) : ''; };
const setMeta = (h, attr, key, val) => {
  const re = new RegExp('<meta[^>]*' + attr + '=["\']' + key.replace(/[.:]/g, '\\$&') + '["\'][^>]*>', 'i'), tag = '<meta ' + attr + '="' + key + '" content="' + esc(val) + '">';
  return re.test(h) ? h.replace(re, tag) : h.replace(/<\/head>/i, tag + '\n</head>');
};
const addMeta = (h, attr, key, val) => meta(h, attr, key) === null && val ? setMeta(h, attr, key, val) : h;

let n = 0, list = [''].concat(pages(SRC));
for (const rel of list) {
  const f = path.join(DIST, rel, 'index.html');
  if (!fs.existsSync(f)) continue;
  let h = fs.readFileSync(f, 'utf8'); const before = h;
  if (/<meta[^>]*http-equiv=["']refresh/i.test(h)) continue;
  const title = meta(h, 'property', 'og:title') || unesc(((h.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || 'LiveCard').trim());
  const desc = meta(h, 'property', 'og:description') || meta(h, 'name', 'description') || 'LiveCard: free digital visiting card, mini website and invitations. Share on WhatsApp in one tap.';
  const canon = (h.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || [])[1];
  const url = canon && /^https:\/\/livecard\.in\//.test(canon) ? canon : ORIGIN + '/' + (rel ? rel + '/' : '');
  const lang = ((h.match(/<html[^>]*lang=["']([a-z]{2})/i) || [])[1] || 'en').toLowerCase();
  let img = meta(h, 'property', 'og:image') || '';
  if (!img || /\/og\.jpg$/.test(img)) img = ORIGIN + (CARDPIC(rel) ? '/og-card.jpg' : '/og.jpg');
  img = img.replace(/^https:\/\/livecard\.in\/dyname\//, ORIGIN + '/');
  const bigImg = BIG.has(img.split('/').pop()); if (bigImg) img += '?v=2'; // new logo (22 Dec 2026): new URL so WhatsApp/Facebook fetch the new picture
  h = addMeta(h, 'property', 'og:type', /^blog\/./.test(rel) ? 'article' : 'website');
  h = addMeta(h, 'property', 'og:site_name', 'LiveCard.in');
  h = addMeta(h, 'property', 'og:locale', lang === 'hi' ? 'hi_IN' : 'en_IN');
  h = addMeta(h, 'property', 'og:title', title);
  h = addMeta(h, 'property', 'og:description', desc);
  h = addMeta(h, 'property', 'og:url', url);
  h = setMeta(h, 'property', 'og:image', img);
  if (bigImg) {
    h = setMeta(h, 'property', 'og:image:width', '1200'); h = setMeta(h, 'property', 'og:image:height', '630');
    h = setMeta(h, 'property', 'og:image:type', 'image/jpeg');
    h = addMeta(h, 'property', 'og:image:alt', 'LiveCard digital visiting card');
  }
  h = addMeta(h, 'name', 'twitter:card', 'summary_large_image');
  h = addMeta(h, 'name', 'twitter:title', title);
  h = addMeta(h, 'name', 'twitter:description', desc);
  h = setMeta(h, 'name', 'twitter:image', img);
  if (!/lc-t\.js/.test(h)) h = h.replace(/<\/head>/i, '<script src="/lc-t.js" defer></script>\n</head>');
  if (!/facebook\.com\/livecard\.in/.test(h) && /<\/body>/i.test(h)) {
    const row = '<div class="lc-follow" style="text-align:center;padding:14px 10px 18px;font:600 14px system-ui,sans-serif;color:#555">Follow LiveCard: ' +
      SOCIAL.map(([k, u]) => '<a href="' + u + '" target="_blank" rel="noopener" style="color:#d4141c;text-decoration:none;margin:0 6px">' + k + '</a>').join('·') + '</div>';
    h = h.replace(/<footer/i, (x) => row + x) === h ? h.replace(/<\/body>/i, row + '</body>') : h.replace(/<footer/i, (x) => row + x);
  }
  if (h !== before) { fs.writeFileSync(f, h); n++; }
}
console.log('smo pages updated:', n, 'of', list.length);
