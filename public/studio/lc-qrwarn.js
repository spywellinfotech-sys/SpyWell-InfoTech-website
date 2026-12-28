/* LiveCard: warning for a flagged card (28 Dec 2026).
   John: "Agar koi user flag hota hai to usko warning milni chahiye", "Or hum usko block kar denge".
   lc_qr_warn_me says whether one of the signed-in user's cards is opened again and again by a QR / NFC that LiveCard did not make
   (only free users, only cards made after go-live). Then a polite note with the buy-card button, at most once in 24 hours.
   Nothing is blocked here; blocking stays the admin's own Suspend button (/studio/qrscan/). */
(function () {
  try {
    if (window.__lcQrWarn) return; window.__lcQrWarn = 1;
    var KEY = 'lc_qrwarn_at';
    try { if (+localStorage.getItem(KEY) > Date.now() - 864e5) return; } catch (e) { }
    var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
    function tok() { try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || localStorage.getItem('sb-rxhanrtoaplwphmwpgqg-auth-token') || 'null'); if (j && j.currentSession) j = j.currentSession; if (j && j.access_token && (!j.expires_at || j.expires_at * 1000 > Date.now() + 5000)) return j.access_token; } catch (e) { } return ''; }
    function run(n) {
      var t = tok(); if (!t) { if (n < 6) setTimeout(function () { run(n + 1); }, 2500); return; }
      fetch(SB + '/rest/v1/rpc/lc_qr_warn_me', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: '{}' })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.warn === true) show(d); }).catch(function () { });
    }
    function show(d) {
      if (document.getElementById('lc-qrwarn')) return;
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { }
      var st = document.createElement('style');
      st.textContent = '#lc-qrwarn{position:fixed;inset:0;z-index:2147483000;background:rgba(10,12,20,.55);display:flex;align-items:flex-end;justify-content:center;padding:14px;animation:lcqwF .25s ease}' +
        '#lc-qrwarn .bx{width:100%;max-width:420px;background:#fff;border-radius:22px;padding:20px 18px 16px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2430;animation:lcqwU .35s cubic-bezier(.2,.9,.3,1.2)}' +
        '#lc-qrwarn .ic{width:52px;height:52px;border-radius:16px;background:linear-gradient(135deg,#f59e0b,#d4141c);color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;margin:0 auto 10px}' +
        '#lc-qrwarn h3{margin:0 0 6px;text-align:center;font-size:18px;color:#7a0a10}#lc-qrwarn p{margin:0 0 10px;color:#4b5563;font-size:14.5px}' +
        '#lc-qrwarn a,#lc-qrwarn button{display:block;width:100%;box-sizing:border-box;margin:8px 0 0;padding:13px;border-radius:999px;font-weight:800;font-size:15.5px;text-align:center;text-decoration:none;border:0;cursor:pointer}' +
        '#lc-qrwarn a{background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#fff;box-shadow:0 8px 20px rgba(29,78,216,.3)}#lc-qrwarn button{background:#f3f4f6;color:#374151}' +
        '@keyframes lcqwF{from{opacity:0}}@keyframes lcqwU{from{transform:translateY(40px);opacity:0}}@media (prefers-reduced-motion:reduce){#lc-qrwarn,#lc-qrwarn .bx{animation:none}}';
      document.head.appendChild(st);
      var w = document.createElement('div'); w.id = 'lc-qrwarn'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
      var b = document.createElement('div'); b.className = 'bx'; w.appendChild(b);
      function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; b.appendChild(e); return e; }
      el('div', 'ic', '⚠️');
      el('h3', '', 'आपके कार्ड के लिए ज़रूरी सूचना');
      el('p', '', 'आपका LiveCard' + (d.lc ? ' (' + d.lc + ')' : '') + ' बार-बार ऐसे QR या NFC से खुल रहा है जो LiveCard ने नहीं बनाया।');
      el('p', '', 'कृपया सिर्फ़ असली LiveCard PVC / NFC कार्ड और LiveCard ऐप का QR इस्तेमाल करें। दूसरे ऐप से बने QR इस्तेमाल होते रहे तो आपका कार्ड बंद (block) किया जा सकता है।');
      var a = el('a', '', '💳 असली LiveCard कार्ड लें'); a.href = d.store && /^\/[a-z0-9/_?=&.-]*$/i.test(d.store) ? d.store : '/store/';
      var c = el('button', '', 'समझ गया'); c.type = 'button';
      function close() { try { w.remove(); } catch (e) { } }
      c.onclick = close; w.addEventListener('click', function (e) { if (e.target === w) close(); });
      document.body.appendChild(w);
    }
    if (document.readyState === 'complete') setTimeout(function () { run(0); }, 1500); else window.addEventListener('load', function () { setTimeout(function () { run(0); }, 1500); });
  } catch (e) { }
})();
