/* LiveCard "ऐप डाउनलोड" sheet (Dec 25, 2026).
   Only Android phones in a normal browser get it. Inside any LiveCard app (APK or Play) it does nothing.
   iPhone / computer: the button keeps its old behaviour (web app); an APK link sends them to the web app.
   New Android user: Google Play path (1. join group, 2. become tester, 3. install from Play),
   each step with "यहाँ अटक गए?" help; direct APK + web app always at the bottom.
   Signed-in user who already has the app or is already a tester: no join/tester steps, only what fits them.
   Opened inside WhatsApp / Facebook / Instagram: "Chrome में खोलें" first (Google sign-in fails there), APK + web too.
   Never sends anyone to "Leave the program". Never opens by itself, only on tap (or #getapp in the address).
   Links come from /studio/play-invite.json; "getapp":"store" there = app public on Play, show only Play + APK.
   Pages: home, studio (banner + button), card view, appauth, wallet, /getapp/. Hourly check: livecard smoke.yml.
   Use: LCGetApp.open({src:'home'}) or any element with data-lc-getapp. */
(function () {
  if (window.LCGetApp) return;
  var APK = 'https://livecard.in/app/LiveCard.apk', PKG = 'com.spywell.vicard';
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var DEF = { optin: 'https://play.google.com/apps/testing/' + PKG, store: 'https://play.google.com/store/apps/details?id=' + PKG, group: 'https://groups.google.com/g/livecard-testers' };
  var CFG = null, STATE = null;
  function q(k) { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } }
  var UA = navigator.userAgent || '';
  // a LiveCard app (APK, Play or Admin) always has the ViNative bridge
  function inApp() { try { return !!(window.ViNative || window.Capacitor); } catch (e) { return false; } }
  function dev() {
    var f = q('lcdev'); if (f) return f.replace(/-.*/, '');
    if (/Android/i.test(UA)) return 'android';
    if (/iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return 'desktop';
  }
  // WhatsApp / Facebook / Instagram / other in-app browsers (Android WebView that is not ours)
  function inOther() { var f = q('lcdev'); if (f) return /-wv$/.test(f); return /; wv\)|FBAN|FBAV|Instagram|Line\//.test(UA) && !inApp(); }
  function cfg() {
    if (CFG) return Promise.resolve(CFG);
    return fetch('/studio/play-invite.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
      .then(function (c) { c = c || {}; CFG = { group: c.group || DEF.group, optin: c.optin || DEF.optin, store: c.store || DEF.store, mode: (c.on === false || c.getapp === 'store') ? 'store' : 'test' }; return CFG; });
  }
  function token() { try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || 'null'); j = j && (j.access_token ? j : j.currentSession); return j && j.access_token && (!j.expires_at || j.expires_at * 1000 > Date.now()) ? j.access_token : ''; } catch (e) { return ''; } }
  // 'anon' | 'none' | 'tester' | 'apk' | 'apk_tester' | 'play'  (signed-in users only; never blocks the sheet)
  function state() {
    var f = q('lcstate'); if (f) return Promise.resolve(f);
    if (STATE) return Promise.resolve(STATE);
    var t = token(); if (!t) return Promise.resolve('anon');
    var p = fetch(SB + '/rest/v1/rpc/lc_my_app_state', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : 'anon'; }).then(function (s) { STATE = typeof s === 'string' ? s : 'anon'; return STATE; }).catch(function () { return 'anon'; });
    return Promise.race([p, new Promise(function (r) { setTimeout(function () { r('anon'); }, 2500); })]);
  }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function log(src, ev) { try { (window.__lcGaLog = window.__lcGaLog || []).push([src, ev, Date.now()]); } catch (e) { } }
  function css() {
    if (document.getElementById('lc-ga-css')) return;
    var s = document.createElement('style'); s.id = 'lc-ga-css';
    s.textContent =
      '#lc-ga{position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.6);display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '#lc-ga .bx{background:#fff;color:#1a1212;width:100%;max-width:520px;border-radius:20px 20px 0 0;padding:16px 16px 20px;max-height:94vh;overflow:auto;box-sizing:border-box;box-shadow:0 -10px 30px rgba(0,0,0,.25)}' +
      '#lc-ga .hd{display:flex;align-items:center;gap:10px}#lc-ga .hd img{width:46px;height:46px;border-radius:12px}' +
      '#lc-ga .hd b{font-size:18px;color:#b3121a;display:block;line-height:1.25}#lc-ga .hd span{font-size:13px;color:#6b5b5b}' +
      '#lc-ga .x{margin-left:auto;border:0;background:#f1f5f9;border-radius:50%;width:34px;height:34px;font-size:18px;color:#334155;flex:none}' +
      '#lc-ga .nt{font-size:13.5px;line-height:1.5;background:#fff7ed;border:1px solid #fed7aa;color:#7c2d12;border-radius:12px;padding:9px 11px;margin:12px 0 4px}' +
      '#lc-ga .nt.g{background:#f0fdf4;border-color:#86efac;color:#14532d}' +
      '#lc-ga .st{border:1.5px solid #e2e8f0;border-radius:14px;padding:10px 11px;margin-top:10px}' +
      '#lc-ga .st.on{border-color:#d4141c;box-shadow:0 0 0 3px rgba(212,20,28,.12)}#lc-ga .st.dn{border-color:#86efac;background:#f0fdf4}' +
      '#lc-ga .sb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:0;border-radius:12px;padding:13px 10px;font-size:16px;font-weight:800;color:#fff;text-decoration:none;box-sizing:border-box;cursor:pointer}' +
      '#lc-ga .tx{font-size:13.5px;line-height:1.5;color:#334155;margin:7px 2px 0}' +
      '#lc-ga details{margin:6px 2px 0;font-size:13px;color:#475569}#lc-ga summary{color:#b3121a;font-weight:700;cursor:pointer;list-style:none}#lc-ga summary::-webkit-details-marker{display:none}' +
      '#lc-ga details p{margin:5px 0 0;line-height:1.5}' +
      '#lc-ga .ok{font-size:12.5px;color:#15803d;font-weight:700;margin:6px 2px 0}' +
      '#lc-ga .alt{margin-top:14px;border-top:1px dashed #cbd5e1;padding-top:12px}' +
      '#lc-ga .alt b{font-size:14px;color:#334155}#lc-ga .ab{display:block;text-align:center;margin-top:8px;padding:12px;border-radius:12px;font-weight:800;font-size:15px;text-decoration:none;box-sizing:border-box}' +
      '#lc-ga .lk{display:block;text-align:center;margin-top:10px;font-size:13.5px;color:#b3121a;font-weight:700;background:none;border:0;width:100%;cursor:pointer;text-decoration:underline}' +
      '#lc-ga ol{margin:6px 0 0;padding-left:20px;font-size:13.5px;line-height:1.55;color:#334155}';
    (document.head || document.documentElement).appendChild(s);
  }
  function el(t, cls, txt, par) { var e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (par) par.appendChild(e); return e; }
  function close() { var o = document.getElementById('lc-ga'); if (o) o.remove(); try { document.documentElement.style.overflow = ''; } catch (e) { } }
  function intent(path, pkg) { var u = location.href.split('#')[0]; return 'intent://' + location.host + path + '#Intent;scheme=https;package=' + pkg + ';S.browser_fallback_url=' + encodeURIComponent(u) + ';end'; }
  function head(b, sub) {
    var h = el('div', 'hd', null, b);
    var i = el('img', null, null, h); i.src = '/studio/vicard-icon.webp'; i.alt = '';
    var t = el('div', null, null, h); el('b', null, 'LiveCard ऐप', t); el('span', null, sub, t);
    var x = el('button', 'x', '✕', h); x.type = 'button'; x.setAttribute('aria-label', 'बंद करें'); x.onclick = close;
  }
  function btn(par, txt, href, bg, src, ev, blank) {
    var a = el('a', 'sb', txt, par); a.href = href; a.style.background = bg;
    if (blank) { a.target = '_blank'; a.rel = 'noopener'; }
    a.addEventListener('click', function () { log(src, ev); });
    return a;
  }
  function apkBox(b, src, title) {
    var a = el('div', 'alt', null, b);
    el('b', null, title || 'Play Store में दिक्कत? सीधे ऐप डाउनलोड करें', a);
    var ol = el('ol', null, null, a);
    ['नीचे वाला बटन दबाएँ', 'डाउनलोड पूरा होने पर फ़ाइल खोलें', 'पूछे तो "इस स्रोत से इंस्टॉल की अनुमति दें" चालू करें, फिर Install दबाएँ'].forEach(function (s) { el('li', null, s, ol); });
    var d = el('a', 'ab', '⬇️ सीधे APK डाउनलोड करें (फ़्री)', a); d.href = APK; d.rel = 'noopener';
    d.style.cssText = 'background:#fff;color:#b3121a;border:1.5px solid #d4141c';
    d.addEventListener('click', function () { log(src, 'apk'); });
    var w = el('a', 'ab', '🌐 बिना ऐप, वेब पर चलाएँ', a); w.href = '/studio/'; w.style.cssText = 'background:#f8fafc;color:#334155;border:1px solid #e2e8f0;font-weight:700';
    w.addEventListener('click', function () { log(src, 'web'); close(); });
  }
  function haveApp(b, src) {
    var bx = el('details', null, null, b); bx.style.cssText = 'margin:10px 2px 0;font-size:13.5px';
    el('summary', null, 'LiveCard ऐप पहले से है? यहाँ दबाएँ', bx);
    var p = el('div', null, null, bx); p.style.marginTop = '6px';
    btn(p, '📱 ऐप में खोलें', intent('/studio/', PKG), '#475569', src, 'openapp');
    el('div', 'tx', 'ऐप है तो वही चलाते रहें, कुछ हटाना या दोबारा इंस्टॉल नहीं करना है।', p);
  }
  var HELP1 = ['"Sign in" माँगे तो फ़ोन वाला Gmail चुनें।', 'Join बटन न दिखे तो ऊपर दाईं ओर फ़ोटो पर टैप करके सही Gmail चुनें।', '"Leave group" या "सदस्य हैं" दिखे तो आप पहले से जुड़े हैं। कुछ न दबाएँ, अगला कदम करें।', 'फ़ोन में Gmail (Google खाता) नहीं है? नीचे "सीधे APK डाउनलोड करें" दबाएँ।'];
  var HELP2 = ['"You are a tester" दिखे तो आप पहले से टेस्टर हैं, बस अगला कदम करें। उस पेज पर "Leave the program" न दबाएँ।', '"App not available" दिखे तो पहला कदम इसी Gmail से नहीं हुआ है। कदम 1 दोबारा करें और 1 मिनट बाद यह फिर खोलें।', 'ऊपर दाईं ओर फ़ोटो पर टैप करके देखें कि वही Gmail चुना है।'];
  var HELP3 = ['"Item not found" या ऐप न दिखे तो 5 से 10 मिनट बाद फिर दबाएँ। टेस्टर बनने के बाद Google को थोड़ा समय लगता है।', 'Play Store में भी वही Gmail हो (ऊपर फ़ोटो पर टैप करके बदलें)।', '"App not installed" दिखे तो आपके फ़ोन में वेबसाइट वाला LiveCard ऐप पहले से है। उसे ही चलाते रहें, वो अपने-आप अपडेट होता है।', 'फिर भी न हो तो नीचे "सीधे APK डाउनलोड करें" दबाएँ।'];
  function steps(b, c, src, list) {
    var boxes = [];
    function paint() {
      var first = -1;
      list.forEach(function (s, i) { if (first < 0 && ls(s.k) !== '1') first = i; });
      boxes.forEach(function (bx, i) { var dn = ls(list[i].k) === '1'; bx.className = 'st' + (dn ? ' dn' : (i === first ? ' on' : '')); bx.__ok.style.display = dn ? 'block' : 'none'; });
    }
    list.forEach(function (s) {
      var bx = el('div', 'st', null, b);
      var a = btn(bx, s.t, s.u, s.bg, src, s.ev, true);
      a.addEventListener('click', function () { ls(s.k, '1'); setTimeout(paint, 300); });
      el('div', 'tx', s.tx, bx);
      var d = el('details', null, null, bx); el('summary', null, 'यहाँ अटक गए?', d);
      s.help.forEach(function (h) { el('p', null, '• ' + h, d); });
      bx.__ok = el('div', 'ok', '✓ यह कदम खोल लिया। दोबारा करना हो तो फिर दबाएँ।', bx);
      boxes.push(bx);
    });
    paint();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && document.getElementById('lc-ga')) paint(); });
  }
  var S1 = function (c) { return { k: 'lc_ga_s1', t: '👥 1. ग्रुप में जुड़ें', bg: '#1d4ed8', u: c.group, ev: 'group', tx: 'खुले पेज पर "Join group" (ग्रुप में शामिल हों) दबाएँ, फिर यहाँ वापस आएँ।', help: HELP1 }; };
  var S2 = function (c) { return { k: 'lc_ga_s2', t: '✅ 2. टेस्टर बनें', bg: '#16a34a', u: c.optin, ev: 'optin', tx: 'खुले पेज पर "Become a tester" दबाएँ। "You are a tester" दिखे तो हो गया।', help: HELP2 }; };
  var S3 = function (c, n) { return { k: 'lc_ga_s3', t: '▶️ ' + (n ? n + '. ' : '') + 'Play Store से इंस्टॉल करें', bg: '#b3121a', u: c.store, ev: 'store', tx: 'Play Store खुलेगा, वहाँ Install दबाएँ।', help: HELP3 }; };
  // new user (or not signed in): the full path
  function full(b, c, src) {
    head(b, 'Google Play से, अपने-आप अपडेट होता है');
    if (c.mode === 'store') {
      var s0 = el('div', 'st on', null, b); btn(s0, '▶️ Google Play से इंस्टॉल करें', c.store, '#16a34a', src, 'store', true);
      el('div', 'tx', 'Play Store खुलेगा, वहाँ Install दबाएँ।', s0);
      haveApp(b, src); apkBox(b, src); return;
    }
    el('div', 'nt', 'अभी LiveCard Play Store पर टेस्टिंग में है, इसलिए 3 छोटे कदम हैं। तीनों में वही Gmail रखें जो आपके फ़ोन के Play Store में है।', b);
    steps(b, c, src, [S1(c), S2(c), S3(c, 3)]);
    haveApp(b, src); apkBox(b, src);
  }
  function android(b, c, src, st) {
    b.textContent = '';
    if (st === 'play') {
      head(b, 'आपके पास LiveCard ऐप पहले से है');
      el('div', 'nt g', '✓ आपके फ़ोन में Play Store वाला LiveCard ऐप है। नया कुछ नहीं करना है।', b);
      var s = el('div', 'st on', null, b); btn(s, '📱 ऐप में खोलें', intent('/studio/', PKG), '#d4141c', src, 'openapp');
      el('div', 'tx', 'ऐप हटा दिया था? Play Store से फिर ले लें:', s);
      btn(s, '▶️ Play Store खोलें', c.store, '#16a34a', src, 'store', true).style.marginTop = '6px';
      return;
    }
    if (st === 'apk' || st === 'apk_tester') {
      head(b, 'आपके पास LiveCard ऐप पहले से है');
      el('div', 'nt g', '✓ आपके फ़ोन में LiveCard ऐप है। वही चलाते रहें, वो अपने-आप अपडेट होता है। कुछ हटाना या दोबारा इंस्टॉल नहीं करना है।', b);
      var s2 = el('div', 'st on', null, b); btn(s2, '📱 ऐप में खोलें', intent('/studio/', PKG), '#d4141c', src, 'openapp');
      if (st === 'apk' && c.mode === 'test') {
        var d = el('details', null, null, b); d.style.cssText = 'margin:12px 2px 0;font-size:13.5px';
        el('summary', null, 'Play Store टेस्टिंग में मदद करें (2 कदम, ऐप नहीं हटेगा)', d);
        var p = el('div', null, null, d); steps(p, c, src, [S1(c), S2(c)]);
      }
      var o = el('button', 'lk', 'ऐप हटा दिया था? नया ऐप लेने के कदम देखें', b); o.type = 'button'; o.onclick = function () { b.textContent = ''; full(b, c, src); };
      return;
    }
    if (st === 'tester' && c.mode === 'test') {
      head(b, 'Google Play से, अपने-आप अपडेट होता है');
      el('div', 'nt g', '✓ आप पहले से टेस्टर हैं। ग्रुप या टेस्टर वाला कदम दोबारा नहीं करना है।', b);
      steps(b, c, src, [S3(c, 0)]);
      haveApp(b, src); apkBox(b, src); return;
    }
    full(b, c, src);
  }
  function other(b, c, src) {
    head(b, 'यह लिंक किसी दूसरे ऐप के अंदर खुला है');
    el('div', 'nt', 'WhatsApp, Facebook या Instagram के अंदर Google Play वाले कदम ठीक नहीं चलते। पहले यह पेज Chrome में खोलें।', b);
    var s = el('div', 'st on', null, b);
    btn(s, '🌐 Chrome में खोलें', 'intent://' + location.host + location.pathname + (location.search ? location.search + '&' : '?') + 'getapp=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.href.split('#')[0] + '#getapp') + ';end', '#1d4ed8', src, 'chrome');
    el('div', 'tx', 'Chrome खुलने पर "ऐप डाउनलोड" फिर दबाएँ।', s);
    var d = el('details', null, null, s); el('summary', null, 'यहाँ अटक गए?', d);
    ['बटन से Chrome न खुले तो ऊपर दाईं ओर ⋮ मेनू दबाएँ और "Open in Chrome" या "ब्राउज़र में खोलें" चुनें।', 'या नीचे "सीधे APK डाउनलोड करें" दबाएँ।'].forEach(function (h) { el('p', null, '• ' + h, d); });
    haveApp(b, src); apkBox(b, src, 'या सीधे ऐप डाउनलोड करें');
  }
  function open(o) {
    o = o || {};
    if (inApp() && !o.force) return false;     // already inside a LiveCard app
    if (dev() !== 'android') return false;     // only Android phones get this sheet
    var src = o.src || location.pathname;
    css(); close();
    var w = document.createElement('div'); w.id = 'lc-ga';
    var b = el('div', 'bx', null, w);
    w.onclick = function (e) { if (e.target === w) close(); };
    (document.body || document.documentElement).appendChild(w);
    try { document.documentElement.style.overflow = 'hidden'; } catch (e) { }
    log(src, 'open');
    var c0 = CFG || { group: DEF.group, optin: DEF.optin, store: DEF.store, mode: 'test' };
    if (inOther()) { other(b, c0, src); return true; }
    var st0 = STATE || (q('lcstate') || (token() ? '' : 'anon'));
    if (st0) android(b, c0, src, st0); else { head(b, ''); el('div', 'tx', 'एक पल…', b); }
    Promise.all([cfg(), state()]).then(function (r) {
      var c = r[0], st = r[1];
      if (document.getElementById('lc-ga') !== w) return;
      if (!st0 || st !== st0 || c.mode !== c0.mode || c.group !== c0.group || c.optin !== c0.optin || c.store !== c0.store) android(b, c, src, st);
    });
    return true;
  }
  // tap on anything marked data-lc-getapp: Android browser -> sheet; iPhone/computer -> web app instead of an APK file
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-lc-getapp]');
    if (!t) return;
    if (open({ src: t.getAttribute('data-lc-getapp') || location.pathname })) { e.preventDefault(); e.stopPropagation(); return; }
    if (!inApp() && dev() !== 'android' && t.tagName === 'A' && /\.apk(\?|$)/.test(t.getAttribute('href') || '')) { e.preventDefault(); if (!window.__lcGaTest) location.href = '/studio/'; }
  }, true);
  window.LCGetApp = { open: open, close: close, dev: dev, apk: APK };
  try {
    if (!inApp() && dev() === 'android') {
      setTimeout(function () { cfg(); state(); }, 1500);
      if (location.hash === '#getapp' || q('getapp') === '1') setTimeout(function () { open({ src: 'hash' }); }, 600);
    }
  } catch (e) { }
})();
