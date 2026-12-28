// LiveCard Admin: floating "+" button (22 Dec 2026, John: "Admin app me user ke Card banane ka option + button",
// "Invite etc jo bhi functions ho", "Kuch kaam jo aapko sahi lagte ho, vo bana do", "Better experience ho jisse").
// Grouped quick menu of admin actions + small tools (search, today's numbers, a card's QR / share link),
// and a "back to admin panel" pill on admin sub-pages of the web app. Used on /studio/admin/, /admin/ and admin sub-pages.
// Every admin action is protected on the server (admin check in each RPC).
(function () {
  if (window.__lcAdmFab) return; window.__lcAdmFab = 1;
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', SK = 'spywell-studio-auth';
  // 24 Dec 2026 (John: "Admin ke Sab Function organise kar do Groups me"): the menu is the shared grouped list in lc-admmenu.js
  function needMenu(cb) { if (window.LCAdmMenu) return cb(); var sc = document.createElement('script'); sc.src = '/studio/lc-admmenu.js?v=10'; sc.onload = cb; sc.onerror = cb; document.head.appendChild(sc); }
  needMenu(function () { });
  // 24 Dec 2026 (John: "Ye Functions ki placement header palet pe bana do"): on admin pages with a top bar, admin buttons sit in the bar, not over the page
  function hdrSlot() {
    try {
      var s = document.getElementById('lc-hacts'); if (s) return s;
      var t = document.querySelector('body>.top'); if (!t) return null;
      var cs = getComputedStyle(t); if (cs.display === 'none' || !/sticky|fixed/.test(cs.position)) return null;
      if (!document.getElementById('lc-hacts-css')) { var st = document.createElement('style'); st.id = 'lc-hacts-css'; st.textContent = '#lc-hacts{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto}body>.top>b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lc-hb{position:relative;flex:none;width:38px;height:38px;min-height:0;max-width:38px;margin:0;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;border:1.5px solid rgba(255,255,255,.55);box-shadow:0 2px 6px rgba(0,0,0,.25);font:19px/1 system-ui,sans-serif;cursor:pointer;text-decoration:none}.lc-hb>i{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#facc15;color:#111;font:800 11px/18px system-ui,sans-serif;font-style:normal;text-align:center;display:none}@media(max-width:380px){.lc-hb{width:34px;height:34px;max-width:34px;font-size:17px}#lc-hacts{gap:4px}}'; (document.head || document.documentElement).appendChild(st); }
      s = document.createElement('div'); s.id = 'lc-hacts'; var r = t.querySelector('#rfa'); if (r && r.parentNode === t) t.insertBefore(s, r); else t.appendChild(s); return s;
    } catch (e) { return null; }
  }
  function hdrBtn(id, ic, lbl, order) {
    var s = hdrSlot(); if (!s) return null;
    var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'lc-hb'; b.title = lbl; b.setAttribute('aria-label', lbl); b.textContent = ic; b.style.order = order;
    var n = document.createElement('i'); b.appendChild(n); b.__badge = n; s.appendChild(b); return b;
  }
  var P = location.pathname, ON_PANEL = /^\/studio\/admin\/?$/.test(P), ON_LAND = /^\/admin\/?$/.test(P);
  var NATIVE_ADM = false; try { NATIVE_ADM = !!(window.ViNative && window.ViNative.isAdminApp && window.ViNative.isAdminApp()); } catch (e) { }
  try { sessionStorage.setItem('lc_ctx', 'admin'); } catch (e) { }

  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function tok() { try { var j = JSON.parse(localStorage.getItem(SK) || 'null'); return (j && (j.access_token || (j.currentSession && j.currentSession.access_token))) || ''; } catch (e) { return ''; } }
  function rpc(n, a) {
    var t = tok(); if (!t) return Promise.reject('login');
    return fetch(SB + '/rest/v1/rpc/' + n, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(a || {}) })
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); });
  }
  function go(a) {
    var inFrame = false; try { inFrame = window.parent !== window; } catch (e) { }
    if (inFrame && a[3] === 'cardfor') { window.parent.postMessage({ t: 'adm-cardfor', email: '', mobile: '', name: '' }, location.origin); return; }
    var w = window; try { if (inFrame) w = window.top; } catch (e) { }
    // Admin app: the studio home normally jumps back to the admin panel; stay there for this tool (the pill goes back)
    if (/^\/studio\/#/.test(a[2])) { try { w.sessionStorage.setItem('lc_adm_stay', '1'); } catch (e) { } }
    var onAdm = /^\/studio\/admin\/?$/.test(w.location.pathname);
    if (onAdm && a[3] === 'push' && typeof w.lcPushSend === 'function') { w.lcPushSend(); return; }
    if (onAdm && a[2].indexOf('/studio/admin/#') === 0) { var hs = a[2].slice(14); if (w.location.hash === hs) w.location.hash = ''; w.location.hash = hs; return; }
    w.location.href = a[2];
  }

  /* ---------- sheet (bottom panel) used by the small tools ---------- */
  function sheet(title) {
    var o = el('div', 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center');
    var b = el('div', 'width:100%;max-width:520px;max-height:90vh;overflow:auto;background:#fff;border-radius:20px 20px 0 0;padding:16px 16px 22px;box-sizing:border-box;font:15px/1.45 system-ui,sans-serif;color:#1f2430');
    var hd = el('div', 'display:flex;align-items:center;gap:10px;margin-bottom:10px');
    hd.appendChild(el('b', 'flex:1;font-size:18px', title));
    var x = el('button', 'width:40px;height:40px;margin:0;min-height:0;padding:0;border:0;border-radius:50%;background:#f3f4f6;font-size:20px;cursor:pointer', '×'); x.type = 'button';
    x.onclick = function () { o.remove(); }; o.onclick = function (e) { if (e.target === o) o.remove(); };
    hd.appendChild(x); b.appendChild(hd); o.appendChild(b); document.body.appendChild(o);
    return { box: b, close: function () { o.remove(); } };
  }
  function input(ph) { var i = el('input', 'display:block;width:100%;box-sizing:border-box;margin:0;padding:13px 12px;border:1.5px solid #e8a3a6;border-radius:12px;font-size:16px'); i.type = 'search'; i.placeholder = ph; return i; }
  function bigBtn(t, bg, fn) { var b = el('button', 'display:block;width:100%;margin:10px 0 0;min-height:0;padding:14px;border:0;border-radius:14px;background:' + bg + ';color:#fff;font:800 16px system-ui,sans-serif;cursor:pointer', t); b.type = 'button'; b.onclick = fn; return b; }
  function note(box, t, bad) { var d = el('div', 'margin-top:10px;font-size:14px;color:' + (bad ? '#b00020' : '#555'), t); box.appendChild(d); return d; }

  /* 24 Dec 2026: open one user's full admin page (same page from every admin place) */
  function openU(c) { var w = window; try { if (window.parent !== window && window.top.location.origin === location.origin) w = window.top; } catch (e) { }
    if (w.LCOpenUser && /^\/studio\/admin\/?$/.test(w.location.pathname)) { w.LCOpenUser(c); return; } w.location.href = '/studio/admin/#u=' + encodeURIComponent(c.id); }
  window.LCAdmOpenUser = openU;
  function toolSearch() {
    /* 24 Dec 2026: results right here; one tap opens that user's full page (cards, orders, leads, login) */
    var s = sheet('🔍 यूज़र खोजें'), i = input('नाम, मोबाइल, ईमेल या LC9999999'), res = el('div', 'margin-top:8px;max-height:60vh;overflow:auto'), tm, seq = 0, L = [];
    s.box.appendChild(i); s.box.appendChild(res);
    function lcid(n) { return 'LC' + ('0000000' + String(n).replace(/\D/g, '')).slice(-7); }
    function open(c) { s.close(); openU(c); }
    function find() { var v = i.value.trim(), my = ++seq; res.textContent = ''; L = []; if (v.length < 2) return; note(res, 'खोज रहे हैं…');
      rpc('studio_admin_customers', { p_search: v }).then(function (d) { if (my !== seq) return; res.textContent = ''; L = (d || []).slice(0, 12);
        if (!L.length) { note(res, 'कोई यूज़र नहीं मिला।'); return; }
        L.forEach(function (c) { var b = el('button', 'display:block;width:100%;text-align:left;margin:0 0 6px;min-height:0;padding:10px 12px;border-radius:12px;border:1.5px solid #f1c4c6;background:#fff;cursor:pointer'); b.type = 'button';
          b.appendChild(el('b', 'display:block;font-size:15px;color:#1f2430', (c.full_name || '(नाम नहीं)') + '  ›'));
          b.appendChild(el('span', 'display:block;font-size:12.5px;color:#6b7280;word-break:break-all', [c.user_no ? lcid(c.user_no) : '', c.phone, c.email].filter(Boolean).join(' · ')));
          b.appendChild(el('span', 'display:block;font-size:12px;color:#6b7280', 'कार्ड ' + c.designs + ' · प्रकाशित ' + c.published));
          b.onclick = function () { open(c); }; res.appendChild(b); });
      }).catch(function () { if (my === seq) { res.textContent = ''; note(res, 'खोज नहीं हुई, फिर कोशिश करें।'); } }); }
    i.oninput = function () { clearTimeout(tm); tm = setTimeout(find, 300); };
    i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (L.length === 1) open(L[0]); else { clearTimeout(tm); find(); } } };
    setTimeout(function () { i.focus(); }, 150);
  }

  function toolToday() {
    var s = sheet('📊 आज का हिसाब'), g = el('div', 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px');
    s.box.appendChild(g); var m = note(s.box, 'लोड हो रहा है…');
    rpc('lc_admin_dock').then(function (d) {
      if (!d) throw 0; m.remove();
      var T = [['users_today', 'नए यूज़र', '/studio/admin/'], ['cards_today', 'नए कार्ड', '/studio/admin/'], ['leads_new', 'नई लीड', '/studio/#lcadm=leads'],
        ['store_new', 'नए ऑर्डर', '/studio/store/?t=ord&d=06066c96-4ab5-45fe-b1e4-c63b5e8c8dcf'], ['visitors_today', 'विज़िटर', '/studio/siteins/'], ['card_views_today', 'कार्ड व्यू', '/studio/siteins/'],
        ['shares_today', 'शेयर', '/studio/siteins/'], ['app_today', 'ऐप खुला', '/studio/siteins/'], ['online', 'अभी ऑनलाइन', '/studio/siteins/'],
        ['users', 'कुल यूज़र', '/studio/admin/'], ['live_cards', 'लाइव कार्ड', '/studio/admin/'], ['drafts', 'अधूरे कार्ड', '/studio/waremind/']];
      T.forEach(function (t) {
        var v = d[t[0]], hot = (t[0] === 'leads_new' || t[0] === 'store_new') && +v > 0;
        var c = el('button', 'margin:0;min-height:0;padding:12px 4px;border-radius:14px;border:1.5px solid ' + (hot ? '#f59e0b' : '#eee') + ';background:' + (hot ? '#fffbeb' : '#fafafa') + ';text-align:center;cursor:pointer');
        c.type = 'button'; c.appendChild(el('b', 'display:block;font-size:22px;color:#7a0a10', v == null ? '–' : String(v))); c.appendChild(el('span', 'display:block;font-size:12.5px;color:#555;font-weight:700', t[1]));
        c.onclick = function () { s.close(); go(['', '', t[2], t[2].indexOf('#lcadm=') > 0 ? 'x' : '']); };
        g.appendChild(c);
      });
      note(s.box, 'किसी डिब्बे पर दबाएँ, उसकी पूरी लिस्ट खुलेगी।');
    }).catch(function (e) { m.textContent = e === 'login' ? 'पहले एडमिन लॉगिन करें।' : 'नहीं खुला, फिर कोशिश करें।'; m.style.color = '#b00020'; });
  }

  function loadQR(cb) { if (window.StudioQR) return cb(); var sc = document.createElement('script'); sc.src = '/studio/qr.js'; sc.onload = cb; sc.onerror = cb; document.head.appendChild(sc); }
  function copy(t, b) { var ok = function () { var o = b.textContent; b.textContent = '✓ कॉपी हो गया'; setTimeout(function () { b.textContent = o; }, 1500); };
    try { navigator.clipboard.writeText(t).then(ok, function () { prompt('लिंक कॉपी करें', t); }); } catch (e) { prompt('लिंक कॉपी करें', t); } }
  function toolCardQR() {
    var s = sheet('📱 किसी कार्ड का QR और शेयर लिंक'), i = input('नाम, मोबाइल, LC ID या कार्ड लिंक'), res = el('div');
    s.box.appendChild(i);
    var f = function () {
      var v = i.value.trim(); if (!v) { i.focus(); return; } res.textContent = ''; var m = note(res, 'खोज रहे हैं…');
      rpc('lc_admin_card_find', { p_q: v }).then(function (L) {
        m.remove(); if (!L || !L.length) { note(res, 'कोई लाइव कार्ड नहीं मिला।', true); return; }
        if (L.length === 1) return show(L[0]);
        L.forEach(function (c) {
          var b = el('button', 'display:block;width:100%;margin:8px 0 0;min-height:0;padding:12px;border:1.5px solid #eee;border-radius:12px;background:#fff;text-align:left;cursor:pointer');
          b.type = 'button'; b.appendChild(el('b', 'display:block;font-size:15px', (c.kind === 'invitation' ? '💌 ' : '🪪 ') + (c.title || c.slug)));
          b.appendChild(el('span', 'display:block;font-size:13px;color:#666', [c.owner, c.phone, c.user_no ? 'LC' + ('0000000' + c.user_no).slice(-7) : ''].filter(Boolean).join(' · ')));
          b.onclick = function () { show(c); }; res.appendChild(b);
        });
      }).catch(function (e) { m.textContent = e === 'login' ? 'पहले एडमिन लॉगिन करें।' : 'नहीं खुला, फिर कोशिश करें।'; m.style.color = '#b00020'; });
    };
    function show(c) {
      res.textContent = ''; var url = 'https://livecard.in/v/' + String(c.slug || '').replace(/^lc(?=\d{7})/,'LC');
      res.appendChild(el('b', 'display:block;margin-top:12px;font-size:16px', c.title || c.slug));
      res.appendChild(el('div', 'font-size:13.5px;color:#1d4ed8;word-break:break-all;margin:2px 0 8px', url));
      var cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:220px;height:220px;margin:6px auto;background:#fff;padding:8px;border:1px solid #eee;border-radius:12px';
      res.appendChild(cv);
      loadQR(function () { try { window.StudioQR.draw(cv, unescape(encodeURIComponent(url)), 440); } catch (e) { cv.remove(); } });
      var row = el('div', 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px');
      var cb = bigBtn('📋 लिंक कॉपी', '#334155', function () { copy(url, cb); }); cb.style.margin = '0';
      var wa = bigBtn('💬 WhatsApp पर भेजें', '#16a34a', function () { var t = (c.title ? c.title + ' का ' : '') + 'डिजिटल विज़िटिंग कार्ड 👇\n' + url; var w = window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); if (!w) location.href = 'https://wa.me/?text=' + encodeURIComponent(t); }); wa.style.margin = '0';
      row.appendChild(cb); row.appendChild(wa); res.appendChild(row);
      var dl = bigBtn('⬇️ QR फ़ोटो डाउनलोड', '#d4141c', function () { try { var a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'LiveCard-QR-' + c.slug + '.png'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { } });
      res.appendChild(dl); res.appendChild(bigBtn('🔗 कार्ड खोलें', '#1d4ed8', function () { window.open(url, '_blank'); }));
      note(res, 'WhatsApp में आप खुद नंबर चुनकर भेजेंगे, अपने-आप कुछ नहीं जाता।');
    }
    i.onkeydown = function (e) { if (e.key === 'Enter') f(); };
    s.box.appendChild(bigBtn('कार्ड ढूँढें', '#d4141c', f)); s.box.appendChild(res); setTimeout(function () { i.focus(); }, 150);
  }
  /* offline PVC / NFC order (cash, UPI or phone sale): goes to the default printer like a paid store order */
  function pickCard(box, ph, cb) {
    var i = input(ph), res = el('div'); box.appendChild(i);
    var f = function () {
      var v = i.value.trim(); if (!v) { i.focus(); return; } res.textContent = ''; var m = note(res, 'खोज रहे हैं…');
      rpc('lc_admin_card_find', { p_q: v }).then(function (L) {
        m.remove(); if (!L || !L.length) { note(res, 'कोई लाइव कार्ड नहीं मिला।', true); return; }
        L.forEach(function (c) {
          var b = el('button', 'display:block;width:100%;margin:8px 0 0;min-height:0;padding:12px;border:1.5px solid #eee;border-radius:12px;background:#fff;text-align:left;cursor:pointer');
          b.type = 'button'; b.appendChild(el('b', 'display:block;font-size:15px', (c.kind === 'invitation' ? '💌 ' : '🪪 ') + (c.title || c.slug)));
          b.appendChild(el('span', 'display:block;font-size:13px;color:#666', [c.owner, c.phone, c.user_no ? 'LC' + ('0000000' + c.user_no).slice(-7) : ''].filter(Boolean).join(' · ')));
          b.onclick = function () { cb(c); }; res.appendChild(b);
        });
      }).catch(function (e) { m.textContent = e === 'login' ? 'पहले एडमिन लॉगिन करें।' : 'नहीं खुला, फिर कोशिश करें।'; m.style.color = '#b00020'; });
    };
    i.onkeydown = function (e) { if (e.key === 'Enter') f(); };
    box.appendChild(bigBtn('कार्ड ढूँढें', '#d4141c', f)); box.appendChild(res); setTimeout(function () { i.focus(); }, 150);
  }
  function toolOffline() {
    var s = sheet('🧾 ऑफ़लाइन PVC / NFC ऑर्डर'), B = s.box;
    note(B, 'नकद, UPI या फ़ोन पर बिका कार्ड। पहले वह कार्ड चुनें जो छपेगा।');
    pickCard(B, 'ग्राहक का नाम, मोबाइल, LC ID या कार्ड लिंक', form);
    function form(c) {
      B.textContent = ''; var hd = el('div', 'display:flex;align-items:center;gap:10px;margin-bottom:6px'); hd.appendChild(el('b', 'flex:1;font-size:18px', '🧾 ऑफ़लाइन ऑर्डर'));
      var x = el('button', 'width:40px;height:40px;margin:0;min-height:0;padding:0;border:0;border-radius:50%;background:#f3f4f6;font-size:20px;cursor:pointer', '×'); x.type = 'button'; x.onclick = s.close; hd.appendChild(x); B.appendChild(hd);
      B.appendChild(el('div', 'background:#fdecec;border-radius:12px;padding:10px 12px;font-weight:700', '🪪 छपेगा: ' + (c.title || c.slug)));
      function lab(t) { B.appendChild(el('div', 'font-size:13.5px;font-weight:700;margin:12px 0 4px', t)); }
      function inp(t, type, v) { lab(t); var i = el('input', 'display:block;width:100%;box-sizing:border-box;margin:0;padding:12px;border:1.5px solid #e8a3a6;border-radius:12px;font-size:16px'); i.type = type || 'text'; if (v) i.value = v; B.appendChild(i); return i; }
      var qr = el('div', 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px'); B.appendChild(qr);
      function qty(t) { var w = el('div', 'border:1.5px solid #eee;border-radius:12px;padding:8px;text-align:center'); w.appendChild(el('div', 'font-weight:800;font-size:14px', t)); var r = el('div', 'display:flex;align-items:center;justify-content:center;gap:10px;margin-top:6px'); var n = 0, v = el('b', 'font-size:20px;min-width:26px', '0');
        function b(t2, d) { var k = el('button', 'width:40px;height:40px;margin:0;min-height:0;padding:0;border:0;border-radius:50%;background:#d4141c;color:#fff;font-size:22px;cursor:pointer', t2); k.type = 'button'; k.onclick = function () { n = Math.max(0, Math.min(50, n + d)); v.textContent = n; sum(); }; return k; }
        r.appendChild(b('−', -1)); r.appendChild(v); r.appendChild(b('+', 1)); w.appendChild(r); qr.appendChild(w); return function () { return n; }; }
      var gp = qty('PVC ₹899'), gn = qty('NFC ₹1199');
      var nm = inp('⭐ ग्राहक का नाम', 'text', c.owner || ''), mb = inp('⭐ मोबाइल', 'tel', (c.phone || '').replace(/\D/g, '').slice(-10)); mb.maxLength = 10;
      lab('⭐ पूरा पता (कार्ड यहाँ भेजना है)'); var ad = el('textarea', 'display:block;width:100%;box-sizing:border-box;margin:0;padding:12px;border:1.5px solid #e8a3a6;border-radius:12px;font-size:16px'); ad.rows = 2; B.appendChild(ad);
      var ci = inp('शहर'), stt = inp('राज्य'), pn = inp('⭐ पिन कोड', 'tel'); pn.maxLength = 6;
      lab('पैसा कैसे मिला'); var PY = 'cash', pr = el('div', 'display:flex;gap:6px'); B.appendChild(pr);
      [['cash', 'नकद'], ['upi', 'UPI'], ['phone', 'फ़ोन / बाद में']].forEach(function (p) { var k = el('button', 'flex:1;margin:0;min-height:0;padding:11px 4px;border-radius:12px;font-weight:800;font-size:14px;cursor:pointer', p[1]); k.type = 'button'; k._k = p[0]; k.onclick = function () { PY = p[0]; pp(); }; pr.appendChild(k); });
      function pp() { Array.prototype.forEach.call(pr.children, function (k) { var on = k._k === PY; k.style.background = on ? '#d4141c' : '#fff'; k.style.color = on ? '#fff' : '#7a0a10'; k.style.border = '1.5px solid ' + (on ? '#d4141c' : '#f0d6d6'); }); } pp();
      var tt = inp('कुल रक़म (₹)', 'number'), touched = false; tt.oninput = function () { touched = true; };
      function sum() { if (!touched) tt.value = gp() * 899 + gn() * 1199 || ''; }
      var nt = inp('नोट (हो तो)'), er = el('div', 'color:#b00020;font-weight:700;font-size:14px;margin-top:10px'); B.appendChild(er);
      var go2 = bigBtn('✅ ऑर्डर बनाएँ', 'linear-gradient(135deg,#16a34a,#0f7a37)', function () {
        er.textContent = ''; var m = mb.value.replace(/\D/g, '');
        if (gp() + gn() === 0) { er.textContent = 'PVC या NFC की गिनती चुनें।'; return; }
        if (!nm.value.trim()) { er.textContent = 'ग्राहक का नाम लिखें।'; return; }
        if (!/^[6-9]\d{9}$/.test(m)) { er.textContent = 'सही 10 अंक का मोबाइल लिखें।'; return; }
        if (!ad.value.trim() || !/^[1-9]\d{5}$/.test(pn.value.trim())) { er.textContent = 'पूरा पता और 6 अंक का पिन कोड लिखें।'; return; }
        var t = parseInt(tt.value, 10); if (isNaN(t)) t = gp() * 899 + gn() * 1199;
        if (!confirm('ऑर्डर बनाएँ? ' + (gp() ? gp() + ' PVC ' : '') + (gn() ? gn() + ' NFC ' : '') + '· ₹' + t + '\nऑर्डर "ऑर्डर पर किट" में आएगा: स्टॉक का किट जोड़कर भेजें।')) return;
        go2.disabled = true; go2.textContent = 'बना रहे हैं…';
        rpc('lc_admin_offline_order', { p_print_design: c.id, p_pvc: gp(), p_nfc: gn(), p_name: nm.value.trim(), p_mobile: m, p_addr: ad.value.trim(), p_city: ci.value.trim(), p_state: stt.value.trim(), p_pin: pn.value.trim(), p_pay: PY, p_total: t, p_note: nt.value.trim() || null }).then(function (r) {
          if (!r || !r.ok) { go2.disabled = false; go2.textContent = '✅ ऑर्डर बनाएँ'; er.textContent = 'नहीं बना: ' + ({ admin: 'सिर्फ़ एडमिन बना सकता है।', qty: 'गिनती देखें।', name: 'नाम लिखें।', mobile: 'मोबाइल देखें।', addr: 'पता और पिन कोड देखें।', card: 'कार्ड लाइव नहीं है।' }[r && r.error] || 'फिर कोशिश करें।'); return; }
          B.textContent = ''; B.appendChild(el('div', 'font-size:44px;text-align:center', '✅'));
          B.appendChild(el('b', 'display:block;text-align:center;font-size:18px', 'ऑर्डर #' + r.id + ' बन गया'));
          /* 26 Dec 2026: kits only, named printing off: the order waits in "ऑर्डर पर किट" (old printer route only if old cards are back on) */
          note(B, r.printer ? 'डिफ़ॉल्ट प्रिंटर को छपाई के लिए भेज दिया।' : 'ऑर्डर "ऑर्डर पर किट" में आ गया। स्टॉक का किट (LCK…) जोड़ें, फिर कूरियर भरकर भेजें।');
          B.appendChild(bigBtn('🧰 ऑर्डर पर किट खोलें', '#7a0a10', function () { location.href = '/studio/kits/#orders'; }));
          B.appendChild(bigBtn('💳 सारे ऑर्डर देखें', '#1d4ed8', function () { location.href = '/studio/store/?t=ord&d=06066c96-4ab5-45fe-b1e4-c63b5e8c8dcf'; }));
        }).catch(function (e) { go2.disabled = false; go2.textContent = '✅ ऑर्डर बनाएँ'; er.textContent = e === 'login' ? 'पहले एडमिन लॉगिन करें।' : 'नहीं बना, फिर कोशिश करें।'; });
      });
      B.appendChild(go2);
    }
  }
  /* users who use the Android app (22 Dec 2026, John: "Kis kis user ne app Install kiya hai", "Isse Unko tester banana asan hoga") */
  function openWa(num, text) {
    var ok = false; try { var NV = window.ViNative; if (NV && NV.openWa) ok = NV.openWa('91' + num, text, false); } catch (e) { }
    if (!ok) { var u = 'https://wa.me/91' + num + '?text=' + encodeURIComponent(text), w = window.open(u, '_blank'); if (!w) location.href = u; }
  }
  function toolAppUsers() {
    var s = sheet('📱 ऐप वाले यूज़र'), B = s.box, m = note(B, 'लोड हो रहा है…'), CF = null;
    fetch('/studio/play-invite.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) { CF = c; }).catch(function () { });
    rpc('lc_admin_app_users').then(function (L) {
      m.remove(); L = L || [];
      var gm = L.map(function (x) { return x.email; }).filter(function (e) { return e && /@gmail\.com$/i.test(e); });
      B.appendChild(el('div', 'font-weight:800;font-size:15px;margin-bottom:6px', L.length + ' यूज़र ऐप में दिखे · ' + gm.length + ' के पास Gmail'));
      var cp = bigBtn('📋 सारे ऐप यूज़र्स के Gmail कॉपी करें (' + gm.length + ')', '#14532d', function () { copy(gm.join(', '), cp); }); B.appendChild(cp);
      note(B, 'इन्हें Google ग्रुप या Play Console की टेस्टर लिस्ट में चिपका दें। "टेस्टर बनाएँ" से WhatsApp पर तैयार मैसेज खुलता है, भेजते आप खुद हैं।');
      L.forEach(function (x) {
        var c = el('div', 'border:1.5px solid #eee;border-radius:14px;padding:10px 12px;margin-top:8px');
        var nb = c.appendChild(el('b', 'display:block;font-size:15px;cursor:pointer;color:#7a0a10', (x.full_name || '(नाम नहीं)') + '  › पूरा डेटा')); if (x.id) nb.onclick = function () { s.close(); openU(x); };
        var d = x.last_seen ? new Date(x.last_seen).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' }) : '';
        c.appendChild(el('div', 'font-size:13px;color:#555', [x.user_no ? 'LC' + ('0000000' + x.user_no).slice(-7) : '', x.phone, x.email].filter(Boolean).join(' · ')));
        c.appendChild(el('div', 'font-size:12.5px;color:#14532d;font-weight:700;margin-top:2px', '📱 ' + (x.ver ? 'ऐप 1.0.' + x.ver : 'ऐप') + (d ? ' · आख़िरी बार ' + d : '') + (x.opens ? ' · ' + x.opens + ' बार खोला' : '')));
        var ph = String(x.phone || '').replace(/\D/g, '').slice(-10);
        if (/^[6-9]\d{9}$/.test(ph)) {
          var b = el('button', 'margin:8px 0 0;min-height:0;padding:10px 14px;border:0;border-radius:12px;background:#16a34a;color:#fff;font:800 14px system-ui,sans-serif;cursor:pointer', '🧪 टेस्टर बनाएँ (WhatsApp)'); b.type = 'button';
          b.onclick = function () {
            var g = (CF && CF.group) || 'https://groups.google.com/g/livecard-testers', o = (CF && CF.optin) || 'https://play.google.com/apps/testing/com.spywell.vicard', st = (CF && CF.store) || 'https://play.google.com/store/apps/details?id=com.spywell.vicard';
            var t = 'नमस्ते ' + (x.full_name || '') + ' जी 🙏 LiveCard ऐप इस्तेमाल करने के लिए धन्यवाद। LiveCard को Google Play Store पर लाने में आपकी छोटी सी मदद चाहिए, 2 मिनट का काम है:\n\n1️⃣ इस Google ग्रुप से जुड़ें (उसी Gmail से जो आपके Play Store में है' + (x.email ? ': ' + x.email : '') + '):\n' + g + '\n\n2️⃣ फिर यह लिंक खोलकर "Become a tester" दबाएँ:\n' + o + '\n\n3️⃣ फिर Play Store से LiveCard इंस्टॉल करें:\n' + st + '\n\nधन्यवाद!';
            openWa(ph, t);
          };
          c.appendChild(b);
        } else c.appendChild(el('div', 'font-size:12.5px;color:#b45309;margin-top:6px', 'मोबाइल नंबर नहीं है, Gmail से जोड़ें।'));
        B.appendChild(c);
      });
    }).catch(function (e) { m.textContent = e === 'login' ? 'पहले एडमिन लॉगिन करें।' : 'नहीं खुला, फिर कोशिश करें।'; m.style.color = '#b00020'; });
  }
  window.lcAppUsers = toolAppUsers;
  var TOOLS = { search: toolSearch, today: toolToday, cardqr: toolCardQR, offline: toolOffline, appusers: toolAppUsers };
  window.LCAdmTools = TOOLS;

  /* ---------- the + menu ---------- */
  var ov = null;
  function close() { if (ov) { ov.remove(); ov = null; } fab.textContent = '+'; }
  function openMenu() {
    if (ov) { close(); return; }
    ov = el('div', 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.45)');
    ov.onclick = function (e) { if (e.target === ov) close(); };
    var p = el('div', 'position:absolute;right:12px;bottom:94px;width:min(340px,calc(100vw - 24px));max-height:calc(100vh - 116px);overflow:auto;background:#fff;border-radius:20px;padding:6px 8px 10px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:15px system-ui,sans-serif');
    p.appendChild(el('div', 'padding:10px 6px 8px;font-weight:800;font-size:16px;color:#7a0a10', '🛡️ एडमिन के सब काम'));
    var box = el('div'); p.appendChild(box);
    needMenu(function () {
      if (!window.LCAdmMenu) { box.appendChild(el('div', 'padding:10px;color:#b00020', 'मेन्यू नहीं खुला, पेज रिफ़्रेश करें।')); return; }
      LCAdmMenu.render(box, { key: 'fab', onPick: function () { close(); } });
    });
    if (fab.__hdr) { var tb = Math.round(fab.getBoundingClientRect().bottom + 8); p.style.top = tb + 'px'; p.style.bottom = 'auto'; p.style.maxHeight = 'calc(100vh - ' + (tb + 12) + 'px)'; }
    ov.appendChild(p); document.body.appendChild(ov); fab.textContent = '×';
  }
  var fab = el('button', 'position:fixed;right:18px;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);z-index:9999;width:62px;height:62px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:linear-gradient(135deg,#e11d27,#b5121b);color:#fff;font:400 38px/62px system-ui,sans-serif;box-shadow:0 6px 18px rgba(181,18,27,.45);cursor:pointer', '+');
  fab.type = 'button'; fab.setAttribute('aria-label', 'एडमिन के जल्दी काम'); fab.onclick = openMenu;

  // back to the admin panel from an admin sub-page (the Admin app has its own pill for this)
  var back = null;
  if (!ON_PANEL && !ON_LAND && !NATIVE_ADM) {
    back = el('a', 'position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 30px);z-index:9997;padding:11px 15px;border-radius:999px;background:#111827;color:#fde047;font:800 14px system-ui,sans-serif;text-decoration:none;box-shadow:0 3px 10px rgba(0,0,0,.35)', '‹ एडमिन पैनल');
    back.href = '/studio/admin/';
  }
  function add() {
    if (ON_LAND) return; // the /admin/ page itself shows the full grouped list
    var hb = hdrBtn('lc-adm-fab-h', '+', 'एडमिन के सब काम', 3); if (hb) hb.style.font = '400 28px/1 system-ui,sans-serif';
    if (hb) { if (NATIVE_ADM) { hb.remove(); return; } // Admin app: the 🛡️ side panel button in the bar has the same list
      hb.__hdr = 1; hb.onclick = openMenu; fab = hb; return; }
    document.body.appendChild(fab); if (back && !document.querySelector('a[href="/studio/admin/"]')) document.body.appendChild(back); }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
