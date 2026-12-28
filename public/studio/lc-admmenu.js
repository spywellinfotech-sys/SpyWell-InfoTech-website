// LiveCard Admin: ONE grouped list of every admin function (24 Dec 2026, John: "Admin ke Sab Function organise kar do Groups me",
// "Related Groups me lagao sab functions"). Used the same way on every admin entry point: the admin panel (/studio/admin/),
// the + button menu (lc-admfab.js), the side panel in the Admin app (lc-admdock.js) and the /admin/ start page.
// Groups fold open/closed (remembered per place). Red counts (new leads, new store orders, orders stuck before a printer,
// setup warnings, account delete requests) show on the item and on its group, so nothing urgent hides inside a closed group.
// Every admin action stays protected on the server (each admin RPC checks studio_roles). Admin only: never loaded by the user app.
(function () {
  if (window.LCAdmMenu) return;
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', SK = 'spywell-studio-auth';
  var ORD = '/studio/store/?t=ord&d=06066c96-4ab5-45fe-b1e4-c63b5e8c8dcf';
  // item: [icon, label, where, badge key]. where: '/path' = open page, '#x' = admin panel action, 'tool:x' = small tool sheet (lc-admfab.js)
  var GROUPS = [
    /* 26 Dec 2026 John: kit system on top ("Ye sab check kar ke dekho", "Purane wala system hatwa do jo kaam ka nhi").
       Items marked 'old' belong to the named-card printing that is switched off: hidden from the menu while kits run
       (lc_kit_cfg.old_cards_on = false), shown again if the old system is switched back on. Pages, data and orders stay. */
    { id: 'orders', ic: '📦', t: 'ऑर्डर और प्रिंटिंग', c: '#7a0a10,#d4141c', items: [
      ['🧰', 'किट बैच बनाएँ · प्रिंटर को भेजें', '/studio/kits/#batch', 'kbatch'],
      ['🚚', 'ऑर्डर पर किट और शिपिंग', '/studio/kits/#orders', 'kwait'],
      ['🤝', 'रीसेलर किट ऑर्डर', '/studio/kits/#orders', 'kbulk'],
      ['📦', 'किट स्टॉक · रिटेलर को दें', '/studio/kits/#stock'],
      ['📊', 'किट डैशबोर्ड · एक्टिवेशन', '/studio/kits/'],
      ['💳', 'PVC / NFC स्टोर ऑर्डर', ORD, 'orders'],
      ['🧾', 'ऑफ़लाइन PVC / NFC ऑर्डर (नकद / UPI)', 'tool:offline'],
      ['🏭', 'प्रिंटर वेंडर · प्रिंट ऑर्डर', '/studio/printers/', 'print'],
      ['💰', 'Razorpay · स्टोर पेमेंट', '/studio/razorpay/'],
      ['🏪', 'स्टोर चालू / बंद', '#store'],
      ['📄', 'कार्ड डिज़ाइन PDF (पुराना, नाम वाली छपाई)', '/studio/carddesigns/', null, 'old'],
      ['🖨️', 'Print Card (पुराना, कार्ड का QR PDF)', '/studio/printcard/', null, 'old'],
      ['📲', 'LiveCard NFC (पुराना स्टॉक सिस्टम)', '/studio/nfc/', null, 'old'],
      ['🎫', 'Smart Card ऑर्डर (पुराना)', '/studio/smartorders/', null, 'old']] },
    { id: 'cards', ic: '🪪', t: 'कार्ड', c: '#1e1b4b,#4338ca', items: [
      ['➕', 'यूज़र का नया कार्ड बनाएँ', '/studio/#lcadm=cardfor'],
      ['🛠️', 'एडमिन के बनाए कार्ड', '#adminmade'],
      ['📱', 'किसी कार्ड का QR और शेयर लिंक', 'tool:cardqr'],
      ['💬', 'अधूरे कार्ड · WhatsApp रिमाइंडर', '/studio/waremind/'],
      ['📧', 'अधूरे कार्ड · रिमाइंडर ईमेल', '/studio/mailremind/'],
      ['🎨', 'टेम्पलेट (चालू / बंद · कीमत)', '#tpl'],
      ['📅', 'रोज़ का खास पोस्ट · सुबह 8 बजे नोटिफ़िकेशन', '/studio/dailyposts/'],
      ['✨', 'आज का राशिफल · सुबह 7 बजे सूचना', '/studio/dailyposts/#rf'],
      ['🔥', 'आज के ट्रेंडिंग टॉपिक · सुबह 9:30 सूचना', '/studio/dailyposts/#tt'],
      ['🎬', 'LiveCard रील पोस्ट · FB, Instagram, YouTube', '/studio/socialpost/'],
      ['🔗', 'यूज़र का ऑटो-पोस्ट · Facebook / Instagram सेटअप', '/studio/setup/#social'],
      ['📈', 'लिंक व्यू रिपोर्ट', '#g-links'],
      ['🌐', 'डायरेक्टरी, डोमेन और इंडस्ट्री', '#g-dir']] },
    { id: 'users', ic: '👥', t: 'यूज़र और लीड', c: '#92400e,#d97706', items: [
      ['🙋', 'लीड बॉक्स', '#leads', 'leads'],
      ['🧩', 'सेवा पूछताछ · वेबसाइट, सॉफ़्टवेयर, ऐप', '/studio/services/', 'svcq'],
      ['📝', 'नई लीड जोड़ें', '/studio/#lcadm=newlead'],
      ['🧑‍💼', 'आवेदन · Sales Executive / Reseller', '/studio/hire/', 'hire'],
      ['🔍', 'यूज़र खोजें · पूरा डेटा एक पेज पर', 'tool:search'],
      ['👥', 'सभी ग्राहक', '#cust'],
      ['🆕', 'आज नए यूज़र', '#newtoday'],
      ['✉️', 'किसी को इनवाइट भेजें', '/studio/#lcadm=invite'],
      ['📱', 'ऐप वाले यूज़र · टेस्टर बनाएँ', 'tool:appusers'],
      ['🧪', 'Play टेस्टर लिस्ट', '#testers'],
      ['📲', 'ऐप इंस्टॉल की गिनती', '#apps'],
      ['🗑️', 'खाता हटाने के अनुरोध', '#delreq', 'del']] },
    { id: 'money', ic: '🤝', t: 'कमाई, रीसेलर और Partner', c: '#134e4a,#0f766e', items: [
      ['💰', 'कमाई (मिला · बाकी · आज)', '#earn'],
      ['🤝', 'रीसेलर पैनल · कमीशन', '#resellers'],
      ['➕', 'रीसेलर जोड़ें', '#resellers-add'],
      ['🎁', 'Partner Program · इनाम, निकासी, दरें', '/studio/partners/', 'partner'],
      ['🎫', 'किट और कार्ड एक्टिवेशन (रिटेल बिक्री)', '/studio/kits/'],
      ['🏪', 'रिटेलर पैनल (किट)', '/studio/retail/'],
      ['🧾', 'सर्विस चार्ज और कीमतें', '#svc'],
      ['💳', 'पैसा, AI टोकन और प्लान', '#g-money'],
      ['🏆', 'लिंक व्यू इनाम (मासिक टॉप 3)', '#g-reward'],
      ['📊', 'आज का हिसाब', 'tool:today']] },
    { id: 'promo', ic: '📣', t: 'प्रचार, नोटिफ़िकेशन और इनसाइट्स', c: '#9a3412,#f97316', items: [
      ['🔔', 'सबको ऐप नोटिफ़िकेशन भेजें', '#push'],
      ['📣', 'प्रमोशन (पेज · फ़ोटो · वीडियो)', '#promo'],
      ['🧰', 'प्रमोशन किट (30 दिन के पोस्ट)', '/studio/kit/'],
      ['🔗', 'SEO · बैकलिंक', '/studio/seo/'],
      ['📈', 'वेबसाइट इनसाइट्स · लाइव विज़िटर · चैट', '/studio/siteins/']] },
    { id: 'setup', ic: '⚙️', t: 'सेटअप और टूल्स', c: '#334155,#64748b', items: [
      ['⚙️', 'आपसे चाहिए (Brevo, प्रिंटर, पता, रेट)', '/studio/setup/', 'setup'],
      ['🔕', 'ऐप नोटिफ़िकेशन सेटअप (Firebase)', '/studio/pushkey/'],
      ['🔋', 'AI बैलेंस · Help चैट', '#ai'],
      ['🤖', 'AI सहायक', '#g-ai'],
      ['📜', 'एडमिन लॉग', '#g-log']] }
  ];

  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function tok() { try { var j = JSON.parse(localStorage.getItem(SK) || 'null'); return (j && (j.access_token || (j.currentSession && j.currentSession.access_token))) || ''; } catch (e) { return ''; } }
  function rpc(n, a) {
    var t = tok(); if (!t) return Promise.reject('login');
    return fetch(SB + '/rest/v1/rpc/' + n, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(a || {}) })
      .then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (x) { return x ? JSON.parse(x) : null; });
  }
  function topWin() { var w = window; try { if (window.parent !== window && window.top.location.origin === location.origin) w = window.top; } catch (e) { } return w; }

  /* ---------- open one function ---------- */
  function go(where) {
    var w = topWin(), inFrame = w !== window;
    if (where.indexOf('tool:') === 0) {
      var k = where.slice(5), T = window.LCAdmTools || (w.LCAdmTools);
      if (T && typeof T[k] === 'function') { T[k](); return; }
      w.location.href = '/studio/admin/#t-' + k; return;
    }
    if (where.charAt(0) === '#') where = '/studio/admin/' + where;
    if (inFrame && where === '/studio/#lcadm=cardfor') { window.parent.postMessage({ t: 'adm-cardfor', email: '', mobile: '', name: '' }, location.origin); return; }
    var hm = /^\/studio\/#(.*)$/.exec(where);
    if (hm) { try { w.sessionStorage.setItem('lc_adm_stay', '1'); } catch (e) { } } // Admin app: stay on the studio home for this tool
    var am = /^\/studio\/admin\/(#.*)$/.exec(where);
    if (am && /^\/studio\/admin\/?$/.test(w.location.pathname)) { if (w.location.hash === am[1]) { try { w.history.replaceState(null, '', w.location.pathname + w.location.search); } catch (e) { } } w.location.hash = am[1]; return; }
    if (hm && /^\/studio\/?$/.test(w.location.pathname)) { w.location.hash = hm[1]; return; }
    w.location.href = where;
  }

  /* ---------- red counts ---------- */
  var CK = 'lc_admg_cnt', cnt = null, subs = [], loading = null;
  try { var c0 = JSON.parse(sessionStorage.getItem(CK) || 'null'); if (c0 && Date.now() - c0.ts < 600000) cnt = c0.c; } catch (e) { }
  function counts(force) {
    if (loading) return loading;
    if (!force && cnt && cnt.__ts && Date.now() - cnt.__ts < 50000) return Promise.resolve(cnt);
    var c = { __ts: Date.now() }, P = [];
    P.push(rpc('lc_admin_dock').then(function (d) { if (d) { c.leads = +d.leads_new || 0; c.orders = +d.store_new || 0; } }).catch(function () { }));
    P.push(rpc('lc_admin_print_alerts').then(function (d) { if (d) c.print = +d.n || 0; }).catch(function () { }));
    P.push(rpc('lc_admin_setup').then(function (d) { if (!d) return; var R = d.ret || {}; c.setup = (d.alerts || []).filter(function (x) { return x.lvl === 'red'; }).length + [!!d.key, !!d.printer, !!(R.name && R.addr && R.phone), d.rate_pvc > 0 && d.rate_nfc > 0].filter(function (x) { return !x; }).length; }).catch(function () { }));
    P.push(rpc('lc_pp_admin_count').then(function (n) { c.partner = +n || 0; }).catch(function () { }));
    P.push(rpc('lc_admin_hire_apps_new').then(function (n) { c.hire = +n || 0; }).catch(function () { }));
    P.push(rpc('lc_admin_svc_new').then(function (n) { c.svcq = +n || 0; }).catch(function () { }));
    P.push(rpc('lc_kit_admin_counts').then(function (d) { if (d && !d.error) { c.kbatch = +d.batch_unsent || 0; c.kwait = +d.online_wait || 0; c.kbulk = +d.bulk_wait || 0; c.old_on = !!d.old_on; } }).catch(function () { }));
    P.push(rpc('lc_admin_delete_requests').then(function (L) { if (L) c.del = L.filter(function (x) { return x.status === 'pending'; }).length; }).catch(function () { }));
    loading = Promise.all(P).then(function () { loading = null; cnt = c; try { sessionStorage.setItem(CK, JSON.stringify({ ts: Date.now(), c: c })); } catch (e) { } subs.forEach(function (f) { try { f(c); } catch (e) { } }); return c; });
    return loading;
  }
  function total(c) { if (!c) return 0; var n = 0; ['leads', 'orders', 'print', 'setup', 'del', 'hire', 'partner', 'svcq', 'kbatch', 'kwait', 'kbulk'].forEach(function (k) { n += +c[k] || 0; }); return n; }
  setInterval(function () { if (subs.length && !document.hidden) counts(true); }, 60000);

  /* ---------- look ---------- */
  var CSS = '.lcg{min-width:0;max-width:100%;font-family:Hind,Poppins,system-ui,sans-serif;color:#1f2430}.lcg *{box-sizing:border-box}' +
    '.lcg-s{display:block;width:100%;margin:0 0 8px;padding:11px 12px;border:1.5px solid #e8c9cb;border-radius:12px;font:15px system-ui,sans-serif;background:#fff;color:#1f2430}' +
    '.lcg-g{border-radius:14px;overflow:hidden;margin:0 0 8px;background:#fff;border:1px solid #eadfd4}' +
    '.lcg-h{display:flex;align-items:center;gap:10px;width:100%;margin:0;min-height:0;padding:11px 12px;border:0;color:#fff;text-align:left;cursor:pointer;font:inherit}' +
    '.lcg-h .i{font-size:21px;flex:none;width:28px;text-align:center}.lcg-h .tt{flex:1 1 0;width:0;min-width:0}.lcg-h b{display:block;font-size:15.5px;line-height:1.25}.lcg-h small{display:block;font-size:11.5px;opacity:.88;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.lcg-h .a{flex:none;font-size:13px}.lcg-n{flex:none;min-width:22px;height:22px;padding:0 7px;border-radius:11px;background:#facc15;color:#111;font:800 12.5px/22px system-ui,sans-serif;text-align:center}' +
    '.lcg-b{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px;padding:6px}.lcg-b[hidden]{display:none}' +
    '.lcg-it{display:flex;align-items:center;gap:10px;width:100%;margin:0;min-height:48px;padding:7px 8px;border:0;border-radius:11px;background:#fff;color:#1f2430;text-align:left;text-decoration:none;font:700 14.5px/1.3 system-ui,sans-serif;cursor:pointer}' +
    '.lcg-it:hover,.lcg-it:active{background:#fdf2f2}.lcg-it .i{width:36px;height:36px;flex:none;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:19px;background:#f6eeee}.lcg-it .l{flex:1;min-width:0}' +
    '.lcg-it .lcg-n{background:#d4141c;color:#fff}.lcg-it .r{flex:none;color:#b8a9a9;font-size:18px}.lcg-p{grid-column:1/-1;padding:4px 2px 2px}.lcg-p:empty{display:none}' +
    '.lcg-x{padding:8px 4px;color:#888;font-size:13.5px}';
  function css() { if (document.getElementById('lcg-css')) return; var s = document.createElement('style'); s.id = 'lcg-css'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }

  // render(box, {key, search, onPick, panels}) -> {panel(gid), open(gid, v), groupOf(el), refresh()}
  function render(box, o) {
    o = o || {}; css();
    var key = 'lc_admg_' + (o.key || 'x'), OPEN = {};
    try { OPEN = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { OPEN = {}; }
    var root = el('div'); root.className = 'lcg'; box.appendChild(root);
    var S = null;
    if (o.search !== false) { S = el('input'); S.className = 'lcg-s'; S.type = 'search'; S.placeholder = '🔍 कौन सा काम? लिखकर ढूँढें (जैसे: प्रिंटर, लीड)'; root.appendChild(S); }
    var none = el('div', '', 'ऐसा कोई काम नहीं मिला।'); none.className = 'lcg-x'; none.hidden = true; root.appendChild(none);
    /* 24 Dec 2026: typed text may be a person: one row opens the user search with it */
    var uq = el('button'); uq.type = 'button'; uq.className = 'lcg-it'; uq.style.cssText = 'display:none;border:1.5px solid #d97706;border-radius:12px;margin:6px 0;background:#fffbeb';
    var uqL = el('span'); uqL.className = 'l'; uq.appendChild(el('span', '', '👤')).className = 'i'; uq.appendChild(uqL); uq.appendChild(el('span', '', '›')).className = 'r'; root.appendChild(uq);
    uq.onclick = function () { var q = S ? S.value.trim() : ''; if (o.onPick) o.onPick(['👤', '', '#find=' + q]); var w = topWin(); if (w.__admFind && /^\/studio\/admin\/?$/.test(w.location.pathname)) { w.__admFind(q); return; } w.location.href = '/studio/admin/#find=' + encodeURIComponent(q); };
    var G = {}, OLDON = false;
    GROUPS.forEach(function (g) {
      var w = el('div'); w.className = 'lcg-g'; w.dataset.g = g.id;
      var hd = el('button'); hd.type = 'button'; hd.className = 'lcg-h'; hd.style.background = 'linear-gradient(135deg,' + g.c + ')';
      hd.appendChild(el('span', '', g.ic)).className = 'i';
      var tt = el('span'); tt.className = 'tt'; tt.appendChild(el('b', '', g.t));
      tt.appendChild(el('small', '', g.items.filter(function (x) { return x[4] !== 'old'; }).map(function (x) { return x[1].replace(/ \(.*\)$/, ''); }).join(' · ')));
      hd.appendChild(tt);
      var gn = el('span'); gn.className = 'lcg-n'; gn.hidden = true; hd.appendChild(gn);
      var ar = el('span'); ar.className = 'a'; hd.appendChild(ar);
      var bd = el('div'); bd.className = 'lcg-b';
      var items = g.items.map(function (x) {
        var lk = x[2].charAt(0) === '/' && x[2].indexOf('/studio/#') !== 0, it = el(lk ? 'a' : 'button'); it.className = 'lcg-it';
        if (lk) { it.href = x[2]; if (topWin() !== window) it.target = '_top'; } else it.type = 'button';
        it.appendChild(el('span', '', x[0])).className = 'i'; it.appendChild(el('span', '', x[1])).className = 'l';
        var n = el('span'); n.className = 'lcg-n'; n.hidden = true; it.appendChild(n); it.appendChild(el('span', '', '›')).className = 'r';
        it.onclick = function (e) { if (o.onPick) o.onPick(x); if (!lk) { e.preventDefault(); go(x[2]); } };
        if (x[4] === 'old') it.style.display = 'none';
        bd.appendChild(it); return { x: x, e: it, n: n, old: x[4] === 'old', s: (x[1] + ' ' + g.t).toLowerCase() };
      });
      var pn = el('div'); pn.className = 'lcg-p'; bd.appendChild(pn);
      w.appendChild(hd); w.appendChild(bd); root.appendChild(w);
      var G1 = G[g.id] = { w: w, bd: bd, ar: ar, gn: gn, items: items, pn: pn, open: !!OPEN[g.id] };
      hd.onclick = function () { setOpen(g.id, !G1.open, true); };
    });
    function sync(id) { var g = G[id], q = S && S.value.trim(); g.bd.hidden = q ? false : !g.open; g.ar.textContent = g.bd.hidden ? '▼' : '▲'; }
    function setOpen(id, v, save) { var g = G[id]; if (!g) return; g.open = !!v; if (save) { OPEN[id] = g.open; try { localStorage.setItem(key, JSON.stringify(OPEN)); } catch (e) { } } sync(id); }
    function filter() {
      var q = S ? S.value.trim().toLowerCase() : '', any = false;
      GROUPS.forEach(function (gg) {
        var g = G[gg.id], hit = 0;
        g.items.forEach(function (it) { var ok = (!it.old || OLDON) && (!q || it.s.indexOf(q) >= 0); it.e.style.display = ok ? '' : 'none'; if (ok) hit++; });
        g.pn.style.display = q ? 'none' : ''; g.w.style.display = hit ? '' : 'none'; if (hit) any = true; sync(gg.id);
      });
      none.hidden = any; uq.style.display = q ? '' : 'none'; if (q) uqL.textContent = 'यूज़र में खोजें: "' + (S.value.trim()) + '"';
    }
    if (S) S.oninput = filter;
    GROUPS.forEach(function (g) { sync(g.id); });
    function paint(c) {
      var was = OLDON; OLDON = !!(c && c.old_on); if (was !== OLDON) filter();
      GROUPS.forEach(function (gg) {
        var g = G[gg.id], t = 0;
        g.items.forEach(function (it) { var k = it.x[3], v = k && c ? +c[k] || 0 : 0; it.n.hidden = !v; it.n.textContent = v > 99 ? '99+' : String(v); t += v; });
        g.gn.hidden = !t; g.gn.textContent = t > 99 ? '99+' : String(t);
      });
    }
    if (cnt) paint(cnt);
    if (o.counts !== false && tok()) { subs.push(paint); counts().then(paint).catch(function () { }); }
    return {
      panel: function (id) { return G[id] ? G[id].pn : null; },
      open: function (id, v) { setOpen(id, v !== false, true); },
      groupOf: function (node) { for (var p = node; p && p !== root; p = p.parentNode) if (p.dataset && p.dataset.g) return p.dataset.g; return null; },
      refresh: function () { return counts(true).then(paint); },
      root: root
    };
  }

  window.LCAdmMenu = { GROUPS: GROUPS, render: render, go: go, counts: counts, total: total, onCounts: function (f) { subs.push(f); if (cnt) f(cnt); } };
})();
