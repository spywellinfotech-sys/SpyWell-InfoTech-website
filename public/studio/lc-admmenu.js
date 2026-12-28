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
  /* 28 Dec 2026 John: "Admin panel se bekar chize hata do" -> list shown first ("जो हटाओगे पहले बता देना"), his answer
     "4 no. Ko roko baki sab kar do": duplicate entries removed (kit page twice, two buttons for the same kit-orders tab, reseller add
     = inside the reseller panel, users' auto-post setup = part of the setup page, user search on the panel = top search box);
     rarely used tools moved into the closed group "और टूल" at the bottom. Daily post / rashifal / trending kept as they were.
     Icons: clean line icons instead of emoji ("Har feature premium Dikhne chahiye"). No page, data or server function removed. */
  // item: [icon, label, where, badge key(s) joined by +, flag]. flag 'old' = named-card printing (shown only while it is switched on),
  // 'nopanel' = not listed on the admin panel itself (the panel has the same thing on top).
  var GROUPS = [
    { id: 'orders', ic: 'box', t: 'ऑर्डर और किट', c: '#7a0a10,#d4141c', items: [
      ['layers', 'किट बैच बनाएँ · प्रिंटर को भेजें', '/studio/kits/#batch', 'kbatch'],
      ['truck', 'किट ऑर्डर · शिपिंग और रीसेलर बल्क ऑर्डर', '/studio/kits/#orders', 'kwait+kbulk'],
      ['archive', 'किट स्टॉक · रिटेलर को दें', '/studio/kits/#stock'],
      ['chart', 'किट डैशबोर्ड · एक्टिवेशन', '/studio/kits/'],
      ['card', 'PVC / NFC स्टोर ऑर्डर', ORD, 'orders'],
      ['receipt', 'ऑफ़लाइन PVC / NFC ऑर्डर (नकद / UPI)', 'tool:offline'],
      ['printer', 'प्रिंटर वेंडर · प्रिंट ऑर्डर', '/studio/printers/', 'print'],
      ['toggle', 'स्टोर चालू / बंद', '#store'],
      ['file', 'कार्ड डिज़ाइन PDF (पुराना, नाम वाली छपाई)', '/studio/carddesigns/', null, 'old'],
      ['printer', 'Print Card (पुराना, कार्ड का QR PDF)', '/studio/printcard/', null, 'old'],
      ['nfc', 'LiveCard NFC (पुराना स्टॉक सिस्टम)', '/studio/nfc/', null, 'old'],
      ['ticket', 'Smart Card ऑर्डर (पुराना)', '/studio/smartorders/', null, 'old']] },
    { id: 'users', ic: 'users', t: 'यूज़र और लीड', c: '#92400e,#d97706', items: [
      ['inbox', 'लीड बॉक्स', '#leads', 'leads'],
      ['puzzle', 'सेवा पूछताछ · वेबसाइट, सॉफ़्टवेयर, ऐप', '/studio/services/', 'svcq'],
      ['userplus', 'नई लीड जोड़ें', '/studio/#lcadm=newlead'],
      ['briefcase', 'आवेदन · Sales Executive / Reseller', '/studio/hire/', 'hire'],
      ['qr', 'शक वाले यूज़र · नकली QR', '/studio/qrscan/', 'qrsus'],
      ['search', 'यूज़र खोजें · पूरा डेटा एक पेज पर', 'tool:search', null, 'nopanel'],
      ['users', 'सभी ग्राहक', '#cust'],
      ['sparkle', 'आज नए यूज़र', '#newtoday'],
      ['send', 'किसी को इनवाइट भेजें', '/studio/#lcadm=invite'],
      ['phone', 'ऐप वाले यूज़र · टेस्टर बनाएँ', 'tool:appusers'],
      ['trash', 'खाता हटाने के अनुरोध', '#delreq', 'del']] },
    { id: 'cards', ic: 'idcard', t: 'कार्ड', c: '#1e1b4b,#4338ca', items: [
      ['plus', 'यूज़र का नया कार्ड बनाएँ', '/studio/#lcadm=cardfor'],
      ['wrench', 'एडमिन के बनाए कार्ड', '#adminmade'],
      ['qr', 'किसी कार्ड का QR और शेयर लिंक', 'tool:cardqr'],
      ['chat', 'अधूरे कार्ड · WhatsApp रिमाइंडर', '/studio/waremind/'],
      ['palette', 'टेम्पलेट (चालू / बंद · कीमत)', '#tpl'],
      ['calendar', 'रोज़ का खास पोस्ट · सुबह 8 बजे नोटिफ़िकेशन', '/studio/dailyposts/'],
      ['star', 'आज का राशिफल · सुबह 7 बजे सूचना', '/studio/dailyposts/#rf'],
      ['flame', 'आज के ट्रेंडिंग टॉपिक · सुबह 9:30 सूचना', '/studio/dailyposts/#tt'],
      ['film', 'LiveCard रील पोस्ट · FB, Instagram, YouTube', '/studio/socialpost/'],
      ['eye', 'लिंक व्यू रिपोर्ट', '#g-links'],
      ['globe', 'डायरेक्टरी, डोमेन और इंडस्ट्री', '#g-dir']] },
    { id: 'money', ic: 'wallet', t: 'कमाई, रीसेलर और Partner', c: '#134e4a,#0f766e', items: [
      ['coins', 'कमाई (मिला · बाकी · आज)', '#earn'],
      ['handshake', 'रीसेलर पैनल · कमीशन · नया रीसेलर', '#resellers'],
      ['gift', 'Partner Program · इनाम, निकासी, दरें', '/studio/partners/', 'partner'],
      ['tag', 'सर्विस चार्ज और कीमतें', '#svc'],
      ['calc', 'आज का हिसाब', 'tool:today']] },
    { id: 'promo', ic: 'megaphone', t: 'प्रचार, नोटिफ़िकेशन और इनसाइट्स', c: '#9a3412,#f97316', items: [
      ['bell', 'सबको ऐप नोटिफ़िकेशन भेजें', '#push'],
      ['megaphone', 'प्रमोशन (पेज · फ़ोटो · वीडियो)', '#promo'],
      ['grid', 'प्रमोशन किट (30 दिन के पोस्ट)', '/studio/kit/'],
      ['link', 'SEO · बैकलिंक', '/studio/seo/'],
      ['trend', 'वेबसाइट इनसाइट्स · लाइव विज़िटर · चैट', '/studio/siteins/']] },
    { id: 'setup', ic: 'gear', t: 'सेटअप', c: '#334155,#64748b', items: [
      ['gear', 'आपसे चाहिए (Brevo, प्रिंटर, पता, रेट, सोशल)', '/studio/setup/', 'setup']] },
    { id: 'more', ic: 'tools', t: 'और टूल', c: '#475569,#94a3b8', items: [
      ['flask', 'Play टेस्टर लिस्ट (पुराना, अब Google Group)', '#testers'],
      ['download', 'ऐप इंस्टॉल की गिनती', '#apps'],
      ['mail', 'अधूरे कार्ड · रिमाइंडर ईमेल (मेल रिमाइंडर बंद)', '/studio/mailremind/'],
      ['bank', 'Razorpay · स्टोर पेमेंट', '/studio/razorpay/'],
      ['shop', 'रिटेलर पैनल (किट)', '/studio/retail/'],
      ['trophy', 'लिंक व्यू इनाम (मासिक टॉप 3)', '#g-reward'],
      ['wallet', 'पैसा, AI टोकन, प्लान · पुराना Refer & Earn', '#g-money'],
      ['bellx', 'ऐप नोटिफ़िकेशन सेटअप (Firebase)', '/studio/pushkey/'],
      ['battery', 'AI बैलेंस · Help चैट', '#ai'],
      ['bot', 'AI सहायक', '#g-ai'],
      ['scroll', 'एडमिन लॉग', '#g-log']] }
  ];
  /* line icons (24 px grid, drawn with the text colour) */
  var IP = {
    box: 'M21 8l-9-5-9 5v8l9 5 9-5z|M3 8l9 5 9-5|M12 13v8', layers: 'M12 3l9 5-9 5-9-5z|M3 13l9 5 9-5', truck: 'M2 6h11v10H2z|M13 10h4l4 4v2h-8z|C6.5 17.5 1.8|C17.5 17.5 1.8',
    archive: 'M3 4h18v4H3z|M5 8v12h14V8|M10 12h4', chart: 'M4 20V10|M10 20V4|M16 20v-7|M22 20H2', card: 'R2 5 20 14 2.5|M2 10h20|M6 15h4',
    receipt: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z|M9 8h6|M9 12h6', printer: 'M6 9V3h12v6|R3 9 18 8 2|M6 14h12v7H6z', toggle: 'R2 7 20 10 5|C16 12 3',
    file: 'M14 3H6v18h12V7z|M14 3v4h4|M9 13h6|M9 17h6', nfc: 'M6 8a6 6 0 0 1 0 8|M10 6a9 9 0 0 1 0 12|M14 4a12 12 0 0 1 0 16', ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z|M14 7v10',
    users: 'C9 8 3.5|M2 21a7 7 0 0 1 14 0|M16 4.5a3.5 3.5 0 0 1 0 7|M18 14a6 6 0 0 1 4 7', inbox: 'M3 13h5l1.5 3h5L16 13h5|M5 4h14l2 9v7H3v-7z', puzzle: 'M4 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z',
    userplus: 'C9 8 3.5|M2 21a7 7 0 0 1 14 0|M19 8v6|M16 11h6', briefcase: 'R3 7 18 13 2|M9 7V5h6v2|M3 12h18', search: 'C11 11 7|M16.5 16.5L21 21',
    sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', send: 'M22 2L11 13|M22 2l-7 20-4-9-9-4z', phone: 'R6 2 12 20 2.5|M10 18h4', trash: 'M3 6h18|M8 6V4h8v2|M5 6l1 15h12l1-15|M10 11v6|M14 11v6',
    idcard: 'R2 4 20 16 2.5|C8 11 2.5|M4.5 17a3.5 3.5 0 0 1 7 0|M14 9h5|M14 13h5', plus: 'M12 5v14|M5 12h14', wrench: 'M14.5 6.5a4 4 0 0 0 5 5L12 19l-3 1-2-2 1-3z|M14.5 6.5L17 4',
    qr: 'R3 3 7 7 1|R14 3 7 7 1|R3 14 7 7 1|M14 14h3v3h-3z|M20 14v7|M14 20h3', chat: 'M21 12a8 8 0 0 1-12 7l-5 1 1.5-4.5A8 8 0 1 1 21 12z', palette: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.5 1-2.5 2.5-2.5H18a3 3 0 0 0 3-3c0-6-4-11-9-11z|C7.5 11 1|C12 7 1|C16.5 10 1',
    calendar: 'R3 5 18 16 2|M3 10h18|M8 3v4|M16 3v4', star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.3l1-6.2L3 9.7l6.2-.9z', flame: 'M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-3 3-5 5-5 8a7 7 0 0 0 7 7z',
    film: 'R3 4 18 16 2|M7 4v16|M17 4v16|M3 9h4|M3 15h4|M17 9h4|M17 15h4', eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z|C12 12 3', globe: 'C12 12 9|M3 12h18|M12 3a14 14 0 0 1 0 18|M12 3a14 14 0 0 0 0 18',
    wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z|M3 7l12-4v4|C16.5 13.5 1.2', coins: 'C9 9 6|M15 3.5a6 6 0 0 1 0 11|M9 6v6|M7 7.5h3.5a1.5 1.5 0 0 1 0 3H7', handshake: 'M2 11l4-4 4 2 3-2 3 1 6 4|M2 11l6 6 2-1 2 2 2-1 2 1 6-6|M10 9l4 4',
    gift: 'R3 8 18 4 1|M5 12v9h14v-9|M12 8v13|M12 8c-2-4-6-4-6-1s4 1 6 1c2 0 6 2 6-1s-4-3-6 1', tag: 'M3 3h8l10 10-8 8L3 11z|C7.5 7.5 1.5', calc: 'R5 2 14 20 2|M8 6h8v3H8z|M8 13h.5|M12 13h.5|M16 13h.5|M8 17h.5|M12 17h.5|M16 17h.5',
    megaphone: 'M3 10v4h3l9 5V5L6 10z|M18 9a4 4 0 0 1 0 6|M7 14l1 6', bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4z|M10 21h4', grid: 'R3 3 7 7 1.5|R14 3 7 7 1.5|R3 14 7 7 1.5|R14 14 7 7 1.5', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1|M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
    trend: 'M3 17l6-6 4 4 8-8|M15 7h6v6', gear: 'C12 12 3|M12 2v3|M12 19v3|M2 12h3|M19 12h3|M4.9 4.9l2.1 2.1|M17 17l2.1 2.1|M4.9 19.1L7 17|M17 7l2.1-2.1', tools: 'M14.5 6.5a4 4 0 0 0 5 5L12 19l-3 1-2-2 1-3z|M4 4l6 6|M3 7l4-4',
    flask: 'M9 3h6|M10 3v6l-6 10a1.5 1.5 0 0 0 1.3 2h13.4A1.5 1.5 0 0 0 20 19L14 9V3|M7 15h10', download: 'M12 3v12|M7 10l5 5 5-5|M4 20h16', mail: 'R2 5 20 14 2|M2 7l10 7 10-7', bank: 'M3 10l9-6 9 6|M5 10v8|M10 10v8|M14 10v8|M19 10v8|M3 21h18',
    shop: 'M4 9l1-5h14l1 5|M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0|M5 11v10h14V11|M10 21v-5h4v5', trophy: 'M8 4h8v5a4 4 0 0 1-8 0z|M8 6H4a3 3 0 0 0 4 4|M16 6h4a3 3 0 0 1-4 4|M12 13v4|M8 21h8|M10 17h4', bellx: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4z|M10 21h4|M3 3l18 18',
    battery: 'R2 7 17 10 2|M21 11v2|M5 10h6v4H5z', bot: 'R4 8 16 12 3|M12 4v4|C12 3 1|C9 13.5 1.2|C15 13.5 1.2|M9 17h6', scroll: 'M7 3h11a2 2 0 0 1 2 2v2h-4|M16 7v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2h10|M7 3a2 2 0 0 0-2 2v12|M9 8h4|M9 12h4'
  };
  var NS = 'http://www.w3.org/2000/svg';
  function ico(n, sz) {
    var sv = document.createElementNS(NS, 'svg'); sv.setAttribute('viewBox', '0 0 24 24'); sv.setAttribute('width', sz || 20); sv.setAttribute('height', sz || 20);
    sv.setAttribute('fill', 'none'); sv.setAttribute('stroke', 'currentColor'); sv.setAttribute('stroke-width', '1.8'); sv.setAttribute('stroke-linecap', 'round'); sv.setAttribute('stroke-linejoin', 'round'); sv.setAttribute('aria-hidden', 'true');
    (IP[n] || IP.box).split('|').forEach(function (d) {
      var e, m;
      if ((m = /^C([\d.]+) ([\d.]+) ([\d.]+)$/.exec(d))) { e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', m[1]); e.setAttribute('cy', m[2]); e.setAttribute('r', m[3]); }
      else if ((m = /^R([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)$/.exec(d))) { e = document.createElementNS(NS, 'rect'); e.setAttribute('x', m[1]); e.setAttribute('y', m[2]); e.setAttribute('width', m[3]); e.setAttribute('height', m[4]); e.setAttribute('rx', m[5]); }
      else { e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); }
      sv.appendChild(e);
    });
    return sv;
  }
  function icoBox(n, sz) { var s = document.createElement('span'); s.className = 'i'; s.appendChild(ico(n, sz)); return s; }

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
    P.push(rpc('lc_qr_suspects', { p_days: 30 }).then(function (d) { c.qrsus = ((d && d.rows) || []).filter(function (x) { return !x.blocked; }).length; }).catch(function () { }));
    P.push(rpc('lc_kit_admin_counts').then(function (d) { if (d && !d.error) { c.kbatch = +d.batch_unsent || 0; c.kwait = +d.online_wait || 0; c.kbulk = +d.bulk_wait || 0; c.old_on = !!d.old_on; } }).catch(function () { }));
    P.push(rpc('lc_admin_delete_requests').then(function (L) { if (L) c.del = L.filter(function (x) { return x.status === 'pending'; }).length; }).catch(function () { }));
    loading = Promise.all(P).then(function () { loading = null; cnt = c; try { sessionStorage.setItem(CK, JSON.stringify({ ts: Date.now(), c: c })); } catch (e) { } subs.forEach(function (f) { try { f(c); } catch (e) { } }); return c; });
    return loading;
  }
  function total(c) { if (!c) return 0; var n = 0; ['leads', 'orders', 'print', 'setup', 'del', 'hire', 'partner', 'svcq', 'kbatch', 'kwait', 'kbulk', 'qrsus'].forEach(function (k) { n += +c[k] || 0; }); return n; }
  setInterval(function () { if (subs.length && !document.hidden) counts(true); }, 60000);

  /* ---------- look ---------- */
  var CSS = '.lcg{min-width:0;max-width:100%;font-family:Hind,Poppins,system-ui,sans-serif;color:#1f2430}.lcg *{box-sizing:border-box}' +
    '.lcg-s{display:block;width:100%;margin:0 0 8px;padding:11px 12px;border:1.5px solid #e8c9cb;border-radius:12px;font:15px system-ui,sans-serif;background:#fff;color:#1f2430}' +
    '.lcg-g{border-radius:14px;overflow:hidden;margin:0 0 8px;background:#fff;border:1px solid #eadfd4}' +
    '.lcg-h{display:flex;align-items:center;gap:10px;width:100%;margin:0;min-height:0;padding:11px 12px;border:0;color:#fff;text-align:left;cursor:pointer;font:inherit}' +
    '.lcg-h .i{flex:none;width:28px;height:28px;display:flex;align-items:center;justify-content:center}.lcg-h .tt{flex:1 1 0;width:0;min-width:0}.lcg-h b{display:block;font-size:15.5px;line-height:1.25}.lcg-h small{display:block;font-size:11.5px;opacity:.88;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.lcg-h .a{flex:none;font-size:13px}.lcg-n{flex:none;min-width:22px;height:22px;padding:0 7px;border-radius:11px;background:#facc15;color:#111;font:800 12.5px/22px system-ui,sans-serif;text-align:center}' +
    '.lcg-b{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px;padding:6px}.lcg-b[hidden]{display:none}' +
    '.lcg-it{display:flex;align-items:center;gap:10px;width:100%;margin:0;min-height:48px;padding:7px 8px;border:0;border-radius:11px;background:#fff;color:#1f2430;text-align:left;text-decoration:none;font:700 14.5px/1.3 system-ui,sans-serif;cursor:pointer}' +
    '.lcg-it:hover,.lcg-it:active{background:#fdf2f2}.lcg-it .i{width:36px;height:36px;flex:none;border-radius:10px;display:flex;align-items:center;justify-content:center;background:#f7eded;color:#8b1a2b}.lcg-it .i svg,.lcg-h .i svg{display:block}.lcg-it .l{flex:1;min-width:0}' +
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
    if (o.search !== false) { S = el('input'); S.className = 'lcg-s'; S.type = 'search'; S.placeholder = 'कौन सा काम? लिखकर ढूँढें (जैसे: प्रिंटर, लीड)'; root.appendChild(S); }
    var none = el('div', '', 'ऐसा कोई काम नहीं मिला।'); none.className = 'lcg-x'; none.hidden = true; root.appendChild(none);
    /* 24 Dec 2026: typed text may be a person: one row opens the user search with it */
    var uq = el('button'); uq.type = 'button'; uq.className = 'lcg-it'; uq.style.cssText = 'display:none;border:1.5px solid #d97706;border-radius:12px;margin:6px 0;background:#fffbeb';
    var uqL = el('span'); uqL.className = 'l'; uq.appendChild(icoBox('search', 20)); uq.appendChild(uqL); uq.appendChild(el('span', '', '›')).className = 'r'; root.appendChild(uq);
    uq.onclick = function () { var q = S ? S.value.trim() : ''; if (o.onPick) o.onPick(['👤', '', '#find=' + q]); var w = topWin(); if (w.__admFind && /^\/studio\/admin\/?$/.test(w.location.pathname)) { w.__admFind(q); return; } w.location.href = '/studio/admin/#find=' + encodeURIComponent(q); };
    var G = {}, OLDON = false;
    var PANEL = o.key === 'panel';
    GROUPS.forEach(function (g) {
      var w = el('div'); w.className = 'lcg-g'; w.dataset.g = g.id;
      var hd = el('button'); hd.type = 'button'; hd.className = 'lcg-h'; hd.style.background = 'linear-gradient(135deg,' + g.c + ')';
      hd.appendChild(icoBox(g.ic, 22));
      var tt = el('span'); tt.className = 'tt'; tt.appendChild(el('b', '', g.t));
      tt.appendChild(el('small', '', g.items.filter(function (x) { return x[4] !== 'old' && !(PANEL && x[4] === 'nopanel'); }).map(function (x) { return x[1].replace(/ \(.*\)$/, ''); }).join(' · ')));
      hd.appendChild(tt);
      var gn = el('span'); gn.className = 'lcg-n'; gn.hidden = true; hd.appendChild(gn);
      var ar = el('span'); ar.className = 'a'; hd.appendChild(ar);
      var bd = el('div'); bd.className = 'lcg-b';
      var items = g.items.filter(function (x) { return !(PANEL && x[4] === 'nopanel'); }).map(function (x) {
        var lk = x[2].charAt(0) === '/' && x[2].indexOf('/studio/#') !== 0, it = el(lk ? 'a' : 'button'); it.className = 'lcg-it';
        if (lk) { it.href = x[2]; if (topWin() !== window) it.target = '_top'; } else it.type = 'button';
        it.appendChild(icoBox(x[0], 20)); it.appendChild(el('span', '', x[1])).className = 'l';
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
        g.items.forEach(function (it) { var k = it.x[3], v = 0; if (k && c) String(k).split('+').forEach(function (kk) { v += +c[kk] || 0; }); it.n.hidden = !v; it.n.textContent = v > 99 ? '99+' : String(v); t += v; });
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
