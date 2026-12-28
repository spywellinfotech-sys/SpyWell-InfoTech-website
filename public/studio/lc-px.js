/* LiveCard – Meta (Facebook / Instagram) Pixel. 22 Dec 2026
 * ---------------------------------------------------------------
 * The Pixel ID is NOT in this file: the admin saves it on livecard.in/studio/setup/ ("आपसे चाहिए"),
 * it lives in studio_settings k='meta_pixel_id' (public read). Empty = nothing loads, nothing is sent.
 * Loaded by lc-t.js (public pages) and lc-ga.js (studio pages); safe to load twice.
 *
 * Rules:
 *  - Only on livecard.in, never inside the LiveCard Android app (WebView), never for bots,
 *    never on admin devices (localStorage lc_notrack=1), never on customers' card / business / pay pages
 *    or admin / printer pages (those belong to card owners or staff, not to our ads).
 *  - No advanced matching: names, phone numbers, emails, card text, user ids are never sent.
 *
 * Events: PageView (load), Lead (lead form sent), CompleteRegistration (sign_up),
 *         CardCreate / CardPublish (custom), InitiateCheckout (store pay opened), Purchase (store paid).
 * Page code calls window.lcPx('Lead', {content_name:'pvc'}) – calls made before the ID arrives are queued.
 */
(function () {
  'use strict';
  var W = window;
  if (W.__lcpx) return; W.__lcpx = 1;
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var CUSTOM = { CardCreate: 1, CardPublish: 1 };
  var q = [], ready = false;
  function noop() {}
  W.lcPx = function (ev, p) { if (q.length < 30) q.push([ev, p]); };
  W.lcPxGa = noop;

  var off = false, ua = navigator.userAgent || '', path = location.pathname || '/';
  try {
    off = !/(^|\.)livecard\.in$/.test(location.hostname) ||
      localStorage.getItem('lc_notrack') === '1' || navigator.webdriver ||
      /bot|crawl|spider|lighthouse|headless|preview/i.test(ua) ||
      !!W.ViNative || /vicard|; wv\)/i.test(ua) ||
      /^\/(v|c|i|inv|web|g|shop|pay|n|card)\//.test(path) ||
      /^\/studio\/(view|company|pay|store\/view|nfc|greeting\/v|printer|printers|admin|setup|siteins|smartorders|waremind|mailremind|reseller|razorpay|pushkey|leads)\b/.test(path);
  } catch (e) { off = true; }
  if (off) { W.lcPx = noop; return; }

  function send(ev, p) {
    try {
      var o = {};
      if (p) for (var k in p) if (/^(content_name|content_category|value|currency|num_items)$/.test(k)) o[k] = typeof p[k] === 'number' ? p[k] : String(p[k]).slice(0, 40);
      W.fbq(CUSTOM[ev] ? 'trackCustom' : 'track', ev, o);
    } catch (e) {}
  }

  function start(id) {
    if (!/^\d{10,20}$/.test(id || '')) { W.lcPx = noop; q = []; return; }
    /* Meta's standard loader */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(W, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    W.fbq('init', id);
    W.fbq('track', 'PageView');
    ready = true;
    W.lcPx = send;
    q.forEach(function (x) { send(x[0], x[1]); }); q = [];
  }

  /* lc-ga.js forwards its events here */
  var MAP = { sign_up: 'CompleteRegistration', card_create: 'CardCreate', card_publish: 'CardPublish' };
  W.lcPxGa = function (name, params) { if (MAP[name]) W.lcPx(MAP[name], params && params.product_type ? { content_category: params.product_type } : null); };

  /* ID: cached 30 min so most pages need no extra request */
  var CK = 'lc_px_id';
  try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && Date.now() - c.t < 1800000) { start(c.id); return; } } catch (e) {}
  fetch(SB + '/rest/v1/studio_settings?k=eq.meta_pixel_id&select=v', { headers: { apikey: KEY } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      var id = (rows && rows[0] && String(rows[0].v || '').trim()) || '';
      try { localStorage.setItem(CK, JSON.stringify({ id: id, t: Date.now() })); } catch (e) {}
      start(id);
    })
    .catch(function () { W.lcPx = noop; q = []; });
})();
