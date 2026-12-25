/* LiveCard "ऐप डाउनलोड" sheet (Dec 25, 2026).
   Android browser: Google Play path first (1. join group, 2. become tester, 3. install from Play),
   each step with a "यहाँ अटक गए?" help line; direct APK and the web app always visible at the bottom,
   so nobody leaves without the app. iPhone / computer: web app (+ home screen steps).
   Links come from /studio/play-invite.json (group, optin, store). If "getapp":"store" is set there
   (after the app is live on Play), the sheet shows only Play Store + APK.
   Inside the LiveCard app it does nothing.
   Use: LCGetApp.open({src:'home'}) or <a data-lc-getapp href="/app/LiveCard.apk">. */
(function () {
  if (window.LCGetApp) return;
  var APK = 'https://livecard.in/app/LiveCard.apk';
  var DEF = { optin: 'https://play.google.com/apps/testing/com.spywell.vicard', store: 'https://play.google.com/store/apps/details?id=com.spywell.vicard', group: 'https://groups.google.com/g/livecard-testers' };
  var CFG = null;
  function inApp() { try { return !!(window.ViNative || window.Capacitor || /; wv\)/.test(navigator.userAgent)); } catch (e) { return false; } }
  function dev() {
    var f = ''; try { f = new URLSearchParams(location.search).get('lcdev') || ''; } catch (e) { }
    if (f) return f;
    var u = navigator.userAgent || '';
    if (/Android/i.test(u)) return 'android';
    if (/iphone|ipad|ipod/i.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return 'desktop';
  }
  function cfg() {
    if (CFG) return Promise.resolve(CFG);
    return fetch('/studio/play-invite.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
      .then(function (c) { c = c || {}; CFG = { group: c.group || DEF.group, optin: c.optin || DEF.optin, store: c.store || DEF.store, mode: (c.on === false || c.getapp === 'store') ? 'store' : 'test' }; return CFG; });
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
      '#lc-ga .st{border:1.5px solid #e2e8f0;border-radius:14px;padding:10px 11px;margin-top:10px}' +
      '#lc-ga .st.on{border-color:#d4141c;box-shadow:0 0 0 3px rgba(212,20,28,.12)}#lc-ga .st.dn{border-color:#86efac;background:#f0fdf4}' +
      '#lc-ga .sb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:0;border-radius:12px;padding:13px 10px;font-size:16px;font-weight:800;color:#fff;text-decoration:none;box-sizing:border-box;cursor:pointer}' +
      '#lc-ga .tx{font-size:13.5px;line-height:1.5;color:#334155;margin:7px 2px 0}' +
      '#lc-ga details{margin:6px 2px 0;font-size:13px;color:#475569}#lc-ga summary{color:#b3121a;font-weight:700;cursor:pointer;list-style:none}#lc-ga summary::-webkit-details-marker{display:none}' +
      '#lc-ga details p{margin:5px 0 0;line-height:1.5}' +
      '#lc-ga .ok{font-size:12.5px;color:#15803d;font-weight:700;margin:6px 2px 0}' +
      '#lc-ga .alt{margin-top:14px;border-top:1px dashed #cbd5e1;padding-top:12px}' +
      '#lc-ga .alt b{font-size:14px;color:#334155}#lc-ga .ab{display:block;text-align:center;margin-top:8px;padding:12px;border-radius:12px;font-weight:800;font-size:15px;text-decoration:none;box-sizing:border-box}' +
      '#lc-ga ol{margin:6px 0 0;padding-left:20px;font-size:13.5px;line-height:1.55;color:#334155}';
    (document.head || document.documentElement).appendChild(s);
  }
  function el(t, cls, txt, par) { var e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (par) par.appendChild(e); return e; }
  function openUrl(u) { var w = null; try { w = window.open(u, '_blank', 'noopener'); } catch (e) { } if (!w) location.href = u; }
  function close() { var o = document.getElementById('lc-ga'); if (o) o.remove(); try { document.documentElement.style.overflow = ''; } catch (e) { } }
  function head(b, sub) {
    var h = el('div', 'hd', null, b);
    var i = el('img', null, null, h); i.src = '/studio/vicard-icon.webp'; i.alt = '';
    var t = el('div', null, null, h); el('b', null, 'LiveCard ऐप लें', t); el('span', null, sub, t);
    var x = el('button', 'x', '✕', h); x.type = 'button'; x.setAttribute('aria-label', 'बंद करें'); x.onclick = close;
  }
  function apkBox(b, src, big) {
    var a = el('div', 'alt', null, b);
    el('b', null, big ? 'सीधे ऐप डाउनलोड करें' : 'Play Store में दिक्कत? सीधे ऐप डाउनलोड करें', a);
    var ol = el('ol', null, null, a);
    ['नीचे वाला बटन दबाएँ', 'डाउनलोड पूरा होने पर फ़ाइल खोलें', 'पूछे तो "इस स्रोत से इंस्टॉल की अनुमति दें" चालू करें, फिर Install दबाएँ'].forEach(function (s) { el('li', null, s, ol); });
    var d = el('a', 'ab', '⬇️ सीधे APK डाउनलोड करें (फ़्री)', a); d.href = APK; d.rel = 'noopener';
    d.style.cssText = big ? 'background:#d4141c;color:#fff' : 'background:#fff;color:#b3121a;border:1.5px solid #d4141c';
    d.onclick = function () { log(src, 'apk'); };
    var w = el('a', 'ab', '🌐 बिना ऐप, वेब पर चलाएँ', a); w.href = '/studio/'; w.style.cssText = 'background:#f8fafc;color:#334155;border:1px solid #e2e8f0;font-weight:700';
    w.onclick = function () { log(src, 'web'); close(); };
  }
  function android(b, c, src) {
    if (c.mode === 'store') {
      head(b, 'Google Play से, अपने-आप अपडेट होता है');
      var s0 = el('div', 'st on', null, b);
      var p = el('a', 'sb', '▶️ Google Play से इंस्टॉल करें', s0); p.href = c.store; p.style.background = '#16a34a'; p.target = '_blank'; p.rel = 'noopener';
      p.onclick = function () { log(src, 'store'); };
      apkBox(b, src, false); return;
    }
    head(b, 'Google Play से, अपने-आप अपडेट होता है');
    el('div', 'nt', 'अभी LiveCard Play Store पर टेस्टिंग में है, इसलिए 3 छोटे कदम हैं। तीनों में वही Gmail रखें जो आपके फ़ोन के Play Store में है।', b);
    var steps = [
      { k: 'lc_ga_s1', n: '1', t: '👥 1. ग्रुप में जुड़ें', bg: '#1d4ed8', u: c.group, ev: 'group',
        tx: 'खुले पेज पर "Join group" (ग्रुप में शामिल हों) दबाएँ, फिर यहाँ वापस आएँ।',
        help: ['"Sign in" माँगे तो फ़ोन वाला Gmail चुनें।', 'Join बटन न दिखे तो ऊपर दाईं ओर फ़ोटो पर टैप करके सही Gmail चुनें।', '"You\'re a member" या "सदस्य हैं" दिखे तो आप जुड़ चुके हैं, अगला कदम करें।'] },
      { k: 'lc_ga_s2', n: '2', t: '✅ 2. टेस्टर बनें', bg: '#16a34a', u: c.optin, ev: 'optin',
        tx: 'खुले पेज पर "Become a tester" दबाएँ। "You are a tester" दिखे तो हो गया। (उसी पेज पर "download it on Google Play" से भी ऐप ले सकते हैं।)',
        help: ['"App not available" दिखे तो पहला कदम इसी Gmail से नहीं हुआ है। कदम 1 दोबारा करें और 1 मिनट बाद यह फिर खोलें।', 'ऊपर दाईं ओर फ़ोटो पर टैप करके देखें कि वही Gmail चुना है।'] },
      { k: 'lc_ga_s3', n: '3', t: '▶️ 3. Play Store से इंस्टॉल करें', bg: '#b3121a', u: c.store, ev: 'store',
        tx: 'Play Store खुलेगा, वहाँ Install दबाएँ।',
        help: ['"Item not found" या ऐप न दिखे तो 5 से 10 मिनट बाद फिर दबाएँ। टेस्टर बनने के बाद Google को थोड़ा समय लगता है।', 'Play Store में भी वही Gmail हो (ऊपर फ़ोटो पर टैप करके बदलें)।', '"App not installed" दिखे तो आपके फ़ोन में वेबसाइट वाला LiveCard ऐप पहले से है। उसे ही चलाते रहें, वो अपने-आप अपडेट होता है।', 'फिर भी न हो तो नीचे "सीधे APK डाउनलोड करें" दबाएँ।'] }
    ];
    var boxes = [];
    function paint() {
      var first = -1;
      steps.forEach(function (s, i) { if (first < 0 && ls(s.k) !== '1') first = i; });
      boxes.forEach(function (bx, i) {
        var dn = ls(steps[i].k) === '1';
        bx.className = 'st' + (dn ? ' dn' : (i === first ? ' on' : ''));
        bx.__ok.style.display = dn ? 'block' : 'none';
      });
    }
    steps.forEach(function (s) {
      var bx = el('div', 'st', null, b);
      var a = el('a', 'sb', s.t, bx); a.href = s.u; a.target = '_blank'; a.rel = 'noopener'; a.style.background = s.bg;
      a.onclick = function () { ls(s.k, '1'); log(src, s.ev); setTimeout(paint, 300); };
      el('div', 'tx', s.tx, bx);
      var d = el('details', null, null, bx); el('summary', null, 'यहाँ अटक गए?', d);
      s.help.forEach(function (h) { el('p', null, '• ' + h, d); });
      bx.__ok = el('div', 'ok', '✓ यह कदम खोल लिया। दोबारा करना हो तो फिर दबाएँ।', bx);
      boxes.push(bx);
    });
    paint();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); });
    apkBox(b, src, false);
  }
  function ios(b, src) {
    head(b, 'iPhone पर LiveCard वेब ऐप की तरह चलता है');
    el('div', 'nt', 'iPhone के लिए अलग ऐप अभी नहीं है। LiveCard की हर सुविधा वेब पर पूरी चलती है।', b);
    var s = el('div', 'st on', null, b);
    var w = el('a', 'sb', '🌐 LiveCard खोलें', s); w.href = '/studio/'; w.style.background = '#d4141c'; w.onclick = function () { log(src, 'web'); };
    el('div', 'tx', 'होम स्क्रीन पर आइकन चाहिए तो Safari में:', s);
    var ol = el('ol', null, null, s);
    ['नीचे (या ऊपर) Share बटन ⬆️ दबाएँ', '"Add to Home Screen" चुनें', 'Add दबाएँ'].forEach(function (x) { el('li', null, x, ol); });
  }
  function desktop(b, src) {
    head(b, 'ऐप Android फ़ोन के लिए है');
    el('div', 'nt', 'फ़ोन में livecard.in/getapp खोलें और वहीं से ऐप लें। कंप्यूटर पर LiveCard वेब पर पूरा चलता है।', b);
    var s = el('div', 'st on', null, b);
    var w = el('a', 'sb', '🌐 कंप्यूटर पर LiveCard खोलें', s); w.href = '/studio/'; w.style.background = '#d4141c'; w.onclick = function () { log(src, 'web'); };
    var q = el('div', null, null, s); q.style.cssText = 'text-align:center;margin-top:10px';
    var cv = el('canvas', null, null, q); cv.style.cssText = 'width:150px;height:150px;border:1px solid #e2e8f0;border-radius:10px;padding:6px;background:#fff';
    function draw() { try { window.StudioQR.draw(cv, 'https://livecard.in/getapp/', 300); } catch (e) { q.remove(); } }
    if (window.StudioQR) draw(); else { var sc = document.createElement('script'); sc.src = '/studio/qr.js'; sc.onload = draw; sc.onerror = function () { q.remove(); }; document.head.appendChild(sc); }
    el('div', 'tx', 'फ़ोन के कैमरे से यह QR स्कैन करें', q);
  }
  function open(o) {
    o = o || {};
    if (inApp() && !o.force) return false;
    var src = o.src || location.pathname;
    css(); close();
    var w = document.createElement('div'); w.id = 'lc-ga';
    var b = el('div', 'bx', null, w);
    w.onclick = function (e) { if (e.target === w) close(); };
    (document.body || document.documentElement).appendChild(w);
    try { document.documentElement.style.overflow = 'hidden'; } catch (e) { }
    log(src, 'open');
    var d = dev();
    if (d === 'ios') { ios(b, src); return true; }
    if (d === 'desktop') { desktop(b, src); return true; }
    // open at once with the saved links; redraw only if the settings file says something else
    var c0 = CFG || { group: DEF.group, optin: DEF.optin, store: DEF.store, mode: 'test' };
    android(b, c0, src);
    if (!CFG) cfg().then(function (c) { if (c.mode !== c0.mode || c.group !== c0.group || c.optin !== c0.optin || c.store !== c0.store) { b.textContent = ''; android(b, c, src); } });
    return true;
  }
  // any link or button marked data-lc-getapp opens the sheet (its href stays the APK as a no-script fallback)
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-lc-getapp]');
    if (!t) return;
    if (open({ src: t.getAttribute('data-lc-getapp') || location.pathname })) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.LCGetApp = { open: open, close: close, dev: dev, apk: APK };
  // fetch the links early so the sheet opens at once
  try { if (!inApp() && dev() === 'android') setTimeout(cfg, 1500); } catch (e) { }
})();
