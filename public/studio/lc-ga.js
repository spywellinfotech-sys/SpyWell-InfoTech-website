/* LiveCard – Google Analytics 4 layer
 * ---------------------------------------------------------------
 * CONFIG: put the GA4 Measurement ID below (Admin → Data streams → Web).
 * Empty ID = analytics fully off (nothing loads, nothing is sent).
 * A page may override it with <meta name="lc-ga-id" content="G-XXXX">.
 *
 * Privacy rules enforced here:
 *  - No names, phone numbers, emails, card text, user ids or tokens are sent.
 *  - page_location is rebuilt without query string / hash (only utm_* kept).
 *  - Google signals and ad personalisation are off.
 *  - Skipped for bots, non-livecard hosts and admin devices (localStorage lc_notrack=1).
 *
 * Events: page_view, sign_up, login, card_create, card_publish, template_select,
 *         cta_click, share_card, invitation_create
 * Load order: include right AFTER the supabase-js <script> on pages that use Supabase,
 * so card/auth events are captured without touching page code.
 */
(function () {
  'use strict';
  var GA_ID = 'G-XG41M21MH0';                    // <-- GA4 Measurement ID, e.g. 'G-ABC123XYZ'
  var HOSTS = /(^|\.)livecard\.in$/;   // only real site traffic is measured

  try {
    var m = document.querySelector('meta[name="lc-ga-id"]');
    if (m && /^G-[A-Z0-9]{4,}$/.test(m.content)) GA_ID = m.content;
  } catch (e) {}

  var W = window, off = false;
  try {
    off = !GA_ID || !HOSTS.test(location.hostname) || localStorage.getItem('lc_notrack') === '1' ||
      navigator.webdriver || /bot|crawl|spider|lighthouse|headless|preview/i.test(navigator.userAgent);
  } catch (e) { off = true; }

  /* ---- safe page location (no PII / tokens) ---- */
  function cleanLoc() {
    var keep = [];
    try {
      new URLSearchParams(location.search).forEach(function (v, k) {
        if (/^utm_(source|medium|campaign|term|content)$/.test(k)) keep.push(k + '=' + encodeURIComponent(v.slice(0, 80)));
      });
    } catch (e) {}
    return location.origin + location.pathname + (keep.length ? '?' + keep.join('&') : '');
  }
  function area() {
    var p = location.pathname;
    if (/^\/studio\/crm/.test(p)) return 'crm';
    if (/^\/studio\/(view|v)\b|^\/(v|inv|c)\//.test(p)) return 'card_view';
    if (/^\/studio\//.test(p)) return 'studio';
    return 'site';
  }

  var sent = {};                       // in-page dedupe
  function once(key, ms) {
    var now = Date.now();
    if (sent[key] && now - sent[key] < (ms || 1500)) return false;
    sent[key] = now; return true;
  }
  function clip(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 40); }

  function track(name, params, dedupeKey, ms) {
    if (off) return;
    if (!once(dedupeKey || name + JSON.stringify(params || {}), ms)) return;
    try { if (W.lcPxGa) W.lcPxGa(name, params); } catch (e) {}   // Meta Pixel (lc-px.js) gets sign_up / card events too
    try { W.gtag('event', name, Object.assign({ lc_area: area() }, params || {})); } catch (e) {}
  }
  W.lcTrack = track;                   // manual hook for page code

  /* Meta Pixel layer (ID comes from the admin setup page; empty ID = off) */
  try { if (!W.__lcpx) { var px = document.createElement('script'); px.src = '/studio/lc-px.js?v=1'; px.async = true; (document.head || document.documentElement).appendChild(px); } } catch (e) {}

  if (off) { if (!W.gtag) W.gtag = function () {}; return; }

  /* ---- gtag bootstrap ---- */
  W.dataLayer = W.dataLayer || [];
  W.gtag = function () { W.dataLayer.push(arguments); };
  W.gtag('js', new Date());
  var app = !!(W.ViNative || /vicard|; wv\)/i.test(navigator.userAgent));
  W.gtag('set', 'user_properties', { lc_shell: app ? 'android_app' : 'web' });
  W.gtag('config', GA_ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: cleanLoc(),
    page_referrer: (function () { try { var r = document.referrer; return r ? new URL(r).origin + new URL(r).pathname : ''; } catch (e) { return ''; } })()
  });
  var s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
  (document.head || document.documentElement).appendChild(s);

  /* ---- page_view incl. SPA navigation ---- */
  var lastPV = '';
  function pv() {
    var loc = cleanLoc();
    if (loc === lastPV) return;
    lastPV = loc;
    W.gtag('event', 'page_view', { page_location: loc, page_title: clip(document.title, 90), lc_area: area() });
  }
  pv();
  ['pushState', 'replaceState'].forEach(function (k) {
    var o = history[k];
    if (typeof o !== 'function') return;
    history[k] = function () { var r = o.apply(this, arguments); setTimeout(pv, 0); return r; };
  });
  W.addEventListener('popstate', function () { setTimeout(pv, 0); });

  /* ---- cta_click (marketing pages + homepage data-t buttons) ---- */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a,button');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    // share_card via WhatsApp share links (wa.me/?text=… without a phone number)
    if (/^(https?:\/\/(wa\.me\/\?|api\.whatsapp\.com\/send\?(?!.*phone=)|web\.whatsapp\.com\/send\?(?!.*phone=))|whatsapp:\/\/send\?(?!.*phone=))/i.test(href)) {
      track('share_card', { method: 'whatsapp' }, 'share_wa', 3000);
      return;
    }
    var tid = a.getAttribute('data-t');
    var toStudio = /^(https:\/\/livecard\.in)?\/studio\/?(\?.*)?(#.*)?$|^(https:\/\/livecard\.in)?\/studio\/(app|appauth)\//.test(href);
    if (area() === 'site' && (tid || toStudio || a.classList.contains('cta'))) {
      track('cta_click', { cta_id: clip(tid || a.getAttribute('data-cta') || 'link', 30), cta_text: clip(a.textContent, 40), link_path: href.charAt(0) === '/' ? href.split(/[?#]/)[0] : '' }, 'cta' + (tid || href), 2000);
    }
  }, true);

  /* ---- share_card via native share sheet ---- */
  try {
    if (navigator.share) {
      var ns = navigator.share.bind(navigator);
      navigator.share = function (d) {
        var p = ns(d);
        try {
          var hasFile = !!(d && d.files && d.files.length);
          var kind = hasFile ? (/video/.test(d.files[0].type) ? 'video' : /vcard/.test(d.files[0].type) ? 'contact' : 'file') : 'link';
          if (kind !== 'contact') p.then(function () { track('share_card', { method: 'native', content_type: kind }, 'share_n', 3000); }, function () {});
        } catch (e) {}
        return p;
      };
    }
  } catch (e) {}

  /* ---- Supabase hooks: auth + card create / publish / template ---- */
  var PT = {}, TPL = {};               // design id -> product_type / template_id (memory only)
  function remember(rows) {
    try { (Array.isArray(rows) ? rows : [rows]).forEach(function (r) { if (r && r.id && r.product_type) PT[r.id] = r.product_type; if (r && r.id && r.template_id) TPL[r.id] = r.template_id; }); } catch (e) {}
  }
  function hookThen(b, cb) {
    try {
      var t = b.then;
      if (typeof t !== 'function' || b.__lcga) return b;
      b.__lcga = 1;
      b.then = function (ok, bad) {
        return t.call(this, function (r) { try { cb(r); } catch (e) {} return ok ? ok(r) : r; }, bad);
      };
    } catch (e) {}
    return b;
  }
  function wrapDesigns(qb) {
    try {
      var ins = qb.insert, upd = qb.update, sel = qb.select;
      if (sel) qb.select = function () { return hookThen(sel.apply(this, arguments), function (r) { if (r && r.data) remember(r.data); }); };
      if (ins) qb.insert = function (v) {
        var row = Array.isArray(v) ? v[0] : v || {};
        var b = ins.apply(this, arguments);
        return hookThen(b, function (r) {
          if (!r || r.error) return;
          var pt = clip(row.product_type || 'visiting', 20);
          if (r.data) { var d = Array.isArray(r.data) ? r.data[0] : r.data; if (d && d.id) { PT[d.id] = pt; if (row.template_id) TPL[d.id] = row.template_id; } }
          if (row.template_id) track('template_select', { product_type: pt, template_id: clip(row.template_id, 40) }, 'tpl' + row.template_id, 4000);
          track('card_create', { product_type: pt }, 'create' + pt, 4000);
          if (pt === 'invitation') {
            var occ = '';
            try { occ = clip((row.content_json && (row.content_json.occasion || (row.content_json.fields && row.content_json.fields.occasion))) || '', 20); } catch (e) {}
            track('invitation_create', occ ? { occasion: occ } : {}, 'inv_create', 4000);
          }
        });
      };
      if (upd) qb.update = function (v) {
        v = v || {};
        var b = upd.apply(this, arguments), id = null, eq = b.eq;
        if (eq) b.eq = function (c, val) { if (c === 'id') id = val; return eq.apply(this, arguments); };
        return hookThen(b, function (r) {
          if (!r || r.error) return;
          var pt = id && PT[id] ? PT[id] : undefined;
          if (v.status === 'published') track('card_publish', pt ? { product_type: pt } : {}, 'pub' + id, 5000);
          // editor saves send template_id every time: only a real switch counts
          if (v.template_id && id) { var prev = TPL[id]; TPL[id] = v.template_id; if (prev && prev !== v.template_id) track('template_select', { product_type: pt || 'unknown', template_id: clip(v.template_id, 40) }, 'tpl' + v.template_id, 4000); }
        });
      };
    } catch (e) {}
    return qb;
  }
  function authHook(client) {
    try {
      client.auth.onAuthStateChange(function (ev, session) {
        if (!session || !session.user) return;
        var u = session.user, key = 'lc_ga_auth', last = '';
        try { last = localStorage.getItem(key) || ''; } catch (e) {}
        var mark = String(u.last_sign_in_at || '');
        if (ev === 'INITIAL_SESSION') {
          // fresh sign-in finished by redirect (Google/OTP link) arrives here; older restored sessions are stored silently
          var fresh = Date.now() - Date.parse(u.last_sign_in_at || 0) < 3 * 60 * 1000;
          if (!fresh) { if (mark && mark !== last) try { localStorage.setItem(key, mark); } catch (e) {} return; }
        } else if (ev !== 'SIGNED_IN') return;
        if (!mark || last === mark) return;             // same sign-in seen before (tab refocus, reloads)
        try { localStorage.setItem(key, mark); } catch (e) {}
        var method = clip((u.app_metadata && u.app_metadata.provider) || 'unknown', 20);
        var created = Date.parse(u.created_at || 0), signed = Date.parse(u.last_sign_in_at || 0);
        var isNew = created && signed && Math.abs(signed - created) < 10 * 60 * 1000;
        var sk = 'lc_ga_su';
        var doneSU = false; try { doneSU = localStorage.getItem(sk) === '1'; } catch (e) {}
        if (isNew && !doneSU) { try { localStorage.setItem(sk, '1'); } catch (e) {} track('sign_up', { method: method }, 'signup', 60000); }
        else track('login', { method: method }, 'login', 60000);
      });
    } catch (e) {}
  }
  function patchClient(c) {
    if (!c || c.__lcga) return c;
    c.__lcga = 1;
    try {
      var f = c.from;
      c.from = function (t) { var q = f.apply(this, arguments); return t === 'studio_designs' ? wrapDesigns(q) : q; };
    } catch (e) {}
    authHook(c);
    return c;
  }
  function patchLib(lib) {
    if (!lib || lib.__lcga || typeof lib.createClient !== 'function') return;
    lib.__lcga = 1;
    var cc = lib.createClient;
    lib.createClient = function () { return patchClient(cc.apply(this, arguments)); };
  }
  if (W.supabase) patchLib(W.supabase);
  else {
    // supabase-js loaded after us: patch on assignment
    try {
      var _sb;
      Object.defineProperty(W, 'supabase', { configurable: true, get: function () { return _sb; }, set: function (v) { _sb = v; patchLib(v); } });
    } catch (e) {}
  }
})();
