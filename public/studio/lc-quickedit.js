/* LiveCard – the one simple edit form (replaces the old card editor for users).
   LCQuickEdit.open(sb, designId, {photo:true, isNew:true, done:fn})
   Photos (with crop), details in clear sections, ⭐ on required fields, colour choice, one Save button.
   One font and automatic sizing are handled by render.js – nothing to choose here. */
(function () {
  var R = function () { return window.StudioRender || {}; };
  var SECT = {
    visiting: [
      ['👤 ज़रूरी जानकारी', ['name', 'mobile', 'business', 'designation', 'whatsapp', 'mobile2', 'landline', 'email']],
      ['📍 पता', ['address', 'city', 'state', 'pin', 'maplink']],
      ['🏪 कारोबार के बारे में', ['dealsin', 'about', 'hours']],
      ['🌐 सोशल मीडिया और लिंक', ['facebook', 'instagram', 'youtube', 'linkedin', 'telegram', 'xhandle', 'booking', 'website', 'gbiz', 'ytvideo']],
      ['💳 पेमेंट QR (UPI)', ['upi', 'upi_name']]
    ],
    invitation: [
      ['💌 ज़रूरी जानकारी', ['bride', 'groom', 'date', 'time', 'venue']],
      ['📍 स्थल', ['address', 'maplink']],
      ['📞 संपर्क', ['c1_name', 'c1_phone', 'c2_name', 'c2_phone']],
      ['📝 संदेश', ['message', 'heading']]
    ]
  };
  var SKIP = { industry: 1, industry_other: 1, sms: 1 };
  var REQ = { visiting: { name: 1, mobile: 1 }, invitation: { bride: 1 } };
  /* 24 Dec 2026 (John: "Mobile no. Email. Address mandatory fields honi chahiye", "jo or fields bhi ho mandatory vo bhi dekh lena"):
     for users and resellers a visiting card also needs business, designation, deals-in, city, address and email
     (professional cards: no business / deals-in). The super admin making a card for a customer is not held to this. */
  var REQ_MORE = { business: 1, designation: 1, dealsin: 1, city: 1, address: 1, email: 1 };
  function lcReq(type, k, kind) {
    if (REQ[type] && REQ[type][k]) return 1;
    if (type !== 'visiting' || window.__lcAdm === true || !REQ_MORE[k]) return 0;
    if ((kind === 'portfolio' || kind === 'student') && (k === 'business' || k === 'dealsin')) return 0;
    if (kind === 'neta' && k === 'dealsin') return 0;
    return 1;
  }
  var MAINPH = { visiting: ['photo', 'logo'], invitation: ['couple'] };
  var CROP = { photo: 1, couple: 1, bride: 1, groom: 1 };
  /* colour themes: bg / text / accent */
  var COLORS = [
    ['', 'डिज़ाइन वाला', null],
    ['wine', 'मरून', { bg: '#fdf6e8', fg: '#2b1a14', ac: '#8b1a2b' }],
    ['red', 'लाल', { bg: '#ffffff', fg: '#1f1f1f', ac: '#d4141c' }],
    ['blue', 'नीला', { bg: '#ffffff', fg: '#1b2430', ac: '#1a56db' }],
    ['green', 'हरा', { bg: '#f4fbf6', fg: '#17301f', ac: '#1b8a4b' }],
    ['gold', 'काला-सुनहरा', { bg: '#1c1c1e', fg: '#f2efe6', ac: '#c9a227' }],
    ['purple', 'बैंगनी', { bg: '#faf5ff', fg: '#2e1a47', ac: '#7c3aed' }],
    ['orange', 'केसरिया', { bg: '#fff8f0', fg: '#3a2210', ac: '#ea6a0a' }],
    ['teal', 'फ़िरोज़ी', { bg: '#f0fbfa', fg: '#12302d', ac: '#0f8b84' }],
    ['pink', 'गुलाबी', { bg: '#fff5f8', fg: '#3b1426', ac: '#db2777' }],
    ['navy', 'गहरा नीला', { bg: '#0f1b33', fg: '#eef2ff', ac: '#f5b301' }]
  ];
  /* 28 Dec 2026 (John: "Card banate samay पद ki list honi chaahiye", "Proprietor, manager engineer etc", "Student researchers"):
     a searchable list for the पद (designation) box; picking fills the box, "अन्य (खुद लिखें)" keeps free typing. Existing text is never changed. */
  var DESIG = {
    biz: [['Proprietor', 'प्रोपराइटर'], ['Owner', 'मालिक'], ['Founder', 'संस्थापक'], ['Co-Founder', 'सह-संस्थापक'], ['Director', 'डायरेक्टर'], ['Managing Director', 'प्रबंध निदेशक'], ['CEO', 'सीईओ'], ['Partner', 'पार्टनर'], ['Manager', 'मैनेजर'], ['General Manager', 'जनरल मैनेजर'], ['Branch Manager', 'ब्रांच मैनेजर'], ['Sales Manager', 'सेल्स मैनेजर'], ['Marketing Manager', 'मार्केटिंग मैनेजर'], ['Sales Executive', 'सेल्स एक्ज़ीक्यूटिव'], ['Marketing Executive', 'मार्केटिंग एक्ज़ीक्यूटिव'], ['Business Development Executive', 'बिज़नेस डेवलपमेंट'], ['Dealer', 'डीलर'], ['Distributor', 'डिस्ट्रीब्यूटर'], ['Wholesaler', 'होलसेलर'], ['Retailer', 'रिटेलर'], ['Trader', 'व्यापारी'], ['Contractor', 'ठेकेदार'], ['Agent', 'एजेंट'], ['Insurance Advisor', 'बीमा सलाहकार'], ['Property Advisor', 'प्रॉपर्टी सलाहकार'], ['Farmer', 'किसान']],
    pro: [['Engineer', 'इंजीनियर'], ['Software Engineer', 'सॉफ़्टवेयर इंजीनियर'], ['Civil Engineer', 'सिविल इंजीनियर'], ['Architect', 'आर्किटेक्ट'], ['Interior Designer', 'इंटीरियर डिज़ाइनर'], ['Graphic Designer', 'ग्राफ़िक डिज़ाइनर'], ['Developer', 'डेवलपर'], ['Doctor', 'डॉक्टर'], ['Dentist', 'दाँतों के डॉक्टर'], ['Pharmacist', 'फ़ार्मासिस्ट'], ['Nurse', 'नर्स'], ['Advocate', 'वकील'], ['Chartered Accountant', 'सीए'], ['Accountant', 'अकाउंटेंट'], ['Consultant', 'सलाहकार'], ['Freelancer', 'फ़्रीलांसर'], ['Teacher', 'शिक्षक'], ['Professor', 'प्रोफ़ेसर'], ['Principal', 'प्रधानाचार्य'], ['Tutor', 'ट्यूटर'], ['Student', 'विद्यार्थी'], ['Researcher', 'शोधकर्ता'], ['Photographer', 'फ़ोटोग्राफ़र'], ['Technician', 'टेक्नीशियन'], ['Electrician', 'इलेक्ट्रीशियन'], ['Plumber', 'प्लंबर'], ['Mechanic', 'मैकेनिक'], ['Chef', 'शेफ़'], ['Driver', 'ड्राइवर'], ['Social Worker', 'समाजसेवी']],
    neta: [['विधायक', 'MLA'], ['सांसद', 'MP'], ['मंत्री', 'Minister'], ['महापौर', 'Mayor'], ['पार्षद', 'Councillor'], ['नगर पालिका अध्यक्ष', 'Chairman, Nagar Palika'], ['नगर पंचायत अध्यक्ष', 'Chairman, Nagar Panchayat'], ['ज़िला पंचायत अध्यक्ष', 'District Panchayat Chairman'], ['ज़िला पंचायत सदस्य', 'District Panchayat Member'], ['ब्लॉक प्रमुख', 'Block Pramukh'], ['क्षेत्र पंचायत सदस्य (BDC)', 'BDC Member'], ['ग्राम प्रधान', 'Gram Pradhan'], ['उप प्रधान', 'Up Pradhan'], ['सरपंच', 'Sarpanch'], ['पंच', 'Panch'], ['ज़िला अध्यक्ष', 'District President'], ['प्रदेश पदाधिकारी', 'State Office Bearer'], ['प्रत्याशी', 'Candidate'], ['पूर्व विधायक', 'Former MLA'], ['पूर्व प्रधान', 'Former Pradhan'], ['युवा नेता', 'Youth Leader'], ['समाजसेवी', 'Social Worker']]
  };
  function desigPick(inp, kind, onPick) {
    var groups = kind === 'neta' ? [['नेता जी', 'neta'], ['बिज़नेस', 'biz'], ['नौकरी / प्रोफ़ेशनल', 'pro']] : (kind === 'portfolio' || kind === 'student') ? [['नौकरी / प्रोफ़ेशनल', 'pro'], ['बिज़नेस', 'biz'], ['नेता जी', 'neta']] : [['बिज़नेस', 'biz'], ['नौकरी / प्रोफ़ेशनल', 'pro'], ['नेता जी', 'neta']];
    var bd = el('div', 'position:fixed;inset:0;z-index:99995;background:rgba(10,10,20,.5);display:flex;align-items:flex-end;justify-content:center');
    var sh = el('div', 'width:100%;max-width:560px;max-height:86vh;display:flex;flex-direction:column;background:#fff;border-radius:22px 22px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.25);padding:14px 14px calc(14px + env(safe-area-inset-bottom));box-sizing:border-box');
    var hd = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:10px'); hd.appendChild(el('div', 'flex:1;font-weight:800;font-size:17px;color:#7a0a10', T('पद चुनें')));
    var x = btn('flex:none;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:#f3eeee;color:#444;font-size:17px', '✕'); hd.appendChild(x); sh.appendChild(hd);
    var q = el('input', inpCss0() + ';margin-bottom:8px'); q.type = 'search'; q.placeholder = T('खोजें, जैसे Manager, इंजीनियर, प्रधान'); sh.appendChild(q);
    var other = btn('display:flex;align-items:center;gap:8px;width:100%;padding:12px;margin:0 0 8px;border:1.5px dashed #d4141c;border-radius:12px;background:#fff8f8;color:#b30e15;font-weight:800;font-size:14.5px;text-align:left', T('✍️ अन्य (खुद लिखें)')); sh.appendChild(other);
    var lst = el('div', 'flex:1;overflow:auto;-webkit-overflow-scrolling:touch'); sh.appendChild(lst); bd.appendChild(sh);
    function close() { bd.remove(); }
    function draw() {
      var t = q.value.trim().toLowerCase(); lst.textContent = ''; var n = 0;
      groups.forEach(function (g) {
        var L = DESIG[g[1]].filter(function (o) { return !t || o[0].toLowerCase().indexOf(t) >= 0 || o[1].toLowerCase().indexOf(t) >= 0; }); if (!L.length) return;
        lst.appendChild(el('div', 'font-size:12.5px;font-weight:800;color:#8a6d6d;margin:8px 2px 6px;letter-spacing:.3px', T(g[0])));
        var w = el('div', 'display:flex;flex-wrap:wrap;gap:7px'); lst.appendChild(w);
        L.forEach(function (o) { n++; var b = btn('display:flex;flex-direction:column;align-items:flex-start;padding:8px 12px;border:1.5px solid #ecdcdc;border-radius:12px;background:#fff;text-align:left', '');
          b.appendChild(el('span', 'font-weight:800;font-size:14px;color:#2b1a1a', o[0])); b.appendChild(el('span', 'font-size:11.5px;font-weight:600;color:#8a7777', o[1]));
          b.onclick = function () { inp.value = o[0]; close(); onPick(); }; w.appendChild(b); });
      });
      if (!n) lst.appendChild(el('div', 'padding:14px 4px;color:#777;font-size:14px', T('सूची में नहीं मिला। "अन्य (खुद लिखें)" दबाकर अपना पद लिखें।')));
    }
    q.oninput = draw; x.onclick = close; bd.onclick = function (e) { if (e.target === bd) close(); };
    other.onclick = function () { close(); setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { } }, 60); };
    draw(); document.body.appendChild(bd); try { if (window.I18N && I18N.apply) I18N.apply(sh); } catch (e) { }
  }
  function inpCss0() { return 'display:block;width:100%;box-sizing:border-box;margin:0;padding:11px 12px;border:1.5px solid #d9d4d4;border-radius:12px;font:16px inherit;background:#fff'; }
  /* ---------- opening hours helpers ---------- */
  var HDAYS = [['', 'दिन न लिखें, सिर्फ़ समय'], ['ms', 'सोम–शनि (रविवार बंद)'], ['mu', 'रोज़ खुला (सोम–रवि)'], ['mf', 'सोम–शुक्र'], ['cu', 'अलग-अलग दिन चुनें'], ['h24', '24 घंटे खुला']];
  var WD = [['Mon', 'सोम', 'mon'], ['Tue', 'मंगल', 'tue'], ['Wed', 'बुध', 'wed'], ['Thu', 'गुरु', 'thu'], ['Fri', 'शुक्र', 'fri'], ['Sat', 'शनि', 'sat'], ['Sun', 'रवि', 'sun']];
  var HDTXT = { ms: 'Mon–Sat', mu: 'Daily', mf: 'Mon–Fri' };
  function f12(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return ''; var H = +m[1]; return ((H % 12) || 12) + ':' + m[2] + ' ' + (H < 12 ? 'AM' : 'PM'); }
  function composeHours(d, o, c, days) {
    if (d === 'h24') return 'Open 24 hours';
    if (d === 'cu' && days && days.every(Boolean)) d = 'mu';
    var dt = HDTXT[d] || '';
    if (d === 'cu' && days) { var runs = [], st = -1; for (var i = 0; i <= 7; i++) { if (i < 7 && days[i]) { if (st < 0) st = i; } else if (st >= 0) { runs.push(i - st >= 3 ? WD[st][0] + '–' + WD[i - 1][0] : WD.slice(st, i).map(function (w) { return w[0]; }).join(', ')); st = -1; } } dt = runs.join(', '); }
    var tm = f12(o) && f12(c) ? f12(o) + ' – ' + f12(c) : f12(o) ? f12(o) + ' ' + 'onwards' : '';
    if (!tm) return '';
    return (dt ? dt + ' · ' : '') + tm;
  }
  /* read an old free-text value ("8am-20pm", "10 AM – 7 PM", "सोम–शनि · 10:00 AM – 7:00 PM", "09:00-21:00") */
  function parseHours(v) {
    var r = { d: '', o: '', c: '', ok: false, days: [true, true, true, true, true, true, false] }; v = String(v || ''); if (!v) return r;
    var lw = v.toLowerCase();
    if (/24\s*(घंटे|hours?|hrs?|x\s*7)/.test(lw) && !/[\d]{1,2}\s*[:.]?\s*\d{0,2}\s*(am|pm|बजे)/.test(lw)) { r.d = 'h24'; r.ok = true; return r; }
    if (/mon\s*[–-]\s*sat|सोम\s*[–-]\s*शनि/.test(lw)) r.d = 'ms'; else if (/mon\s*[–-]\s*fri|सोम\s*[–-]\s*शुक्र/.test(lw)) r.d = 'mf'; else if (/daily|every\s*day|रोज़|रोज|सोम\s*[–-]\s*रवि|mon\s*[–-]\s*sun|all\s*days/.test(lw)) r.d = 'mu';
    if (!r.d) { var hit = WD.map(function (w) { return new RegExp('(^|[^a-z\u0900-\u097f])(' + w[2] + '[a-z]*|' + w[1] + ')(?![\u0900-\u097f])', 'i').test(v); }); if (hit.filter(Boolean).length) {
        var rg = new RegExp('(' + WD.map(function (w) { return w[2] + '[a-z]*|' + w[1]; }).join('|') + ')\\s*(?:to|till|upto|–|-|से)\\s*(' + WD.map(function (w) { return w[2] + '[a-z]*|' + w[1]; }).join('|') + ')', 'i').exec(v);
        if (rg) { var ix = function (x) { x = x.toLowerCase(); for (var j = 0; j < 7; j++) if (x === WD[j][1] || x.indexOf(WD[j][2]) === 0) return j; return -1; }, a0 = ix(rg[1]), b0 = ix(rg[2]); if (a0 >= 0 && b0 >= 0) { for (var j = a0; ; j = (j + 1) % 7) { hit[j] = true; if (j === b0) break; } } }
        var key = hit.map(function (x) { return x ? 1 : 0; }).join('');
        r.d = key === '1111110' ? 'ms' : key === '1111100' ? 'mf' : key === '1111111' ? 'mu' : 'cu'; r.days = hit; } }
    var t = [], re = /(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|बजे)?/gi, m;
    while ((m = re.exec(v)) && t.length < 3) {
      var H = +m[1], M = m[2] ? +m[2] : 0, ap = (m[3] || '').toLowerCase().replace(/[^ap]/g, '');
      if (H > 23 || M > 59) continue;
      if (ap === 'p' && H < 12) H += 12; else if (ap === 'a' && H === 12) H = 0;
      t.push({ h: H, m: M, ap: ap });
    }
    var many = t.length > 2; t = t.slice(0, 2);
    if (t.length === 2 && !t[1].ap && t[1].h <= 12 && t[1].h <= t[0].h) t[1].h += 12;
    function hh(x) { return (x.h < 10 ? '0' : '') + x.h + ':' + (x.m < 10 ? '0' : '') + x.m; }
    if (t[0]) r.o = hh(t[0]); if (t[1]) r.c = hh(t[1]);
    r.ok = !!(r.o && r.c);
    /* words we don't understand (e.g. "closed on Tuesday", "lunch 1-2") → keep the old text as it is */
    var rest = lw.replace(/(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?|सोम|मंगल|बुध|गुरु|शुक्र|शनि|रवि|a\.?\s*m\.?|p\.?\s*m\.?|hours?|hrs?|open|to|till|upto|daily|every\s*day|all\s*days|रोज़|रोज|से|तक|बजे|सुबह|शाम|रात|दोपहर|खुला|घंटे|[\d\s:.,·()–\-]/g, '');
    if (rest || many) r.ok = false;
    return r;
  }
  function T(h) { try { return window.I18N && I18N.tr ? (I18N.tr(h, I18N.lang) || h) : h; } catch (e) { return h; } }
  /* ---------- card completion (10–100%) ---------- */
  /* [key, weight, label, kind, hint]  kind: f=field, img, gal=any website photo, list=services, base=name+mobile */
  var DONE = [
    ['base', 10, '👤 नाम और मोबाइल', 'base'],
    ['photo', 10, '🤳 आपकी फ़ोटो', 'img'],
    ['logo', 7, '🏷️ लोगो', 'img'],
    ['business', 8, '🏪 बिज़नेस / कंपनी का नाम', 'f'],
    ['designation', 3, '💼 पद', 'f'],
    ['email', 5, '📧 ईमेल', 'f'],
    ['address', 5, '📍 पता', 'f'],
    ['city', 3, '🏙️ शहर', 'f'],
    ['state', 2, '🗺️ राज्य', 'f'],
    ['pin', 2, '🔢 पिन कोड', 'f'],
    ['maplink', 6, '📌 लोकेशन (Google Maps)', 'f', 'कार्ड पर लोकेशन बटन चालू होगा'],
    ['dealsin', 5, '🛒 किस चीज़ का काम (Deals in)', 'f'],
    ['about', 7, '📝 कारोबार के बारे में', 'f'],
    ['hours', 3, '🕘 खुलने का समय', 'f'],
    ['facebook', 3, '📘 Facebook', 'f', 'कार्ड पर Facebook बटन चालू होगा'],
    ['instagram', 3, '📸 Instagram', 'f', 'कार्ड पर Instagram बटन चालू होगा'],
    ['youtube', 2, '▶️ YouTube', 'f', 'कार्ड पर YouTube बटन चालू होगा'],
    ['linkedin', 2, '💼 LinkedIn', 'f', 'कार्ड पर LinkedIn बटन चालू होगा'],
    ['gbiz', 2, '⭐ Google रिव्यू लिंक', 'f', 'कार्ड पर "रिव्यू दें" बटन चालू होगा'],
    ['website', 2, '🌐 अपनी वेबसाइट', 'f', 'कार्ड पर वेबसाइट बटन चालू होगा'],
    ['services', 6, '🛠️ सेवाएँ / प्रोडक्ट', 'list'],
    ['gallery', 4, '🖼️ वेबसाइट की फ़ोटो', 'gal']
  ];
  var SOCIAL = { facebook: 1, instagram: 1, youtube: 1, linkedin: 1 };
  /* professional card (style.kind portfolio/student): same weights, portfolio items in place of business items */
  var PRO_DONE = {
    business: ['skills', 8, '🧠 स्किल्स', 'f'],
    dealsin: ['experience', 5, '💼 अनुभव', 'f'],
    about: ['about', 7, '📝 मेरे बारे में', 'f'],
    hours: ['education', 3, '🎓 पढ़ाई / योग्यता', 'f'],
    services: ['services', 6, '🚀 प्रोजेक्ट / काम', 'list'],
    gallery: ['gallery', 4, '🖼️ काम की फ़ोटो', 'gal']
  };
  /* 28 Dec 2026 (John: "जनप्रतिनिधि पैक बनाओ"): representative card (style.kind 'neta') */
  var NETA_DONE = {
    business: ['business', 8, '🏛️ क्षेत्र / निर्वाचन क्षेत्र', 'f'],
    dealsin: ['achievements', 5, '✅ किए गए काम', 'f'],
    about: ['about', 7, '📝 परिचय', 'f'],
    hours: ['hours', 3, '🕘 जनता से मिलने का समय', 'f'],
    services: ['services', 6, '🛠️ जनता के लिए सेवाएँ', 'list'],
    gallery: ['gallery', 4, '🖼️ काम की फ़ोटो', 'gal']
  };
  function isPro(C) { var k = C && C.style && C.style.kind; return k === 'portfolio' || k === 'student'; }
  /* C = content_json of a visiting card → {pct, miss:[item…]} ; invitation → null */
  function score(C) {
    C = C || {}; var F = C.fields || {}, I = C.images || {}, got = 0, miss = [], LST = isPro(C) ? DONE.map(function (d) { return PRO_DONE[d[0]] || d; }) : (C.style && C.style.kind === 'neta') ? DONE.map(function (d) { return NETA_DONE[d[0]] || d; }) : DONE;
    function has(v) { v = String(v == null ? '' : v).trim(); return !!v && !/^none$/i.test(v); }
    function img(k) { return !!(I[k] && I[k].url); }
    LST.forEach(function (d) {
      var k = d[0], ok = d[3] === 'base' ? has(F.name) && has(F.mobile) : d[3] === 'img' ? img(k) : d[3] === 'gal' ? ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'cover'].some(img) : d[3] === 'list' ? (Array.isArray(C[k]) && C[k].some(has)) : has(F[k]);
      if (ok) got += d[1]; else miss.push(d);
    });
    miss.sort(function (a, b) { return b[1] - a[1]; });
    return { pct: Math.max(10, Math.min(100, got)), miss: miss };
  }
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function btn(css, txt) { var b = el('button', 'margin:0;min-height:0;width:auto;' + css, txt); b.type = 'button'; return b; }
  function loadImg(file) { return new Promise(function (res) { var img = new Image(), u = URL.createObjectURL(file); img.onload = function () { res({ img: img, u: u }); }; img.onerror = function () { URL.revokeObjectURL(u); res(null); }; img.src = u; }); }
  function shrink(img, png) {
    return new Promise(function (res) {
      var m = png ? 700 : 1000, s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
      var x = c.getContext('2d'); if (!png) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(function (b) { res(b); }, png ? 'image/png' : 'image/jpeg', 0.75);
    });
  }
  /* simple square cropper: drag to move, slider or two fingers to zoom */
  function cropper(img, round) {
    return new Promise(function (res) {
      var o = el('div', 'position:fixed;inset:0;z-index:99995;background:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;touch-action:none;font-family:inherit');
      o.appendChild(el('div', 'color:#fff;font-weight:800;font-size:17px;text-align:center', T('✂️ फ़ोटो सेट करें')));
      o.appendChild(el('div', 'color:#ccc;font-size:13.5px;text-align:center;margin-top:-8px', T('उंगली से खिसकाएँ, नीचे से छोटा-बड़ा करें')));
      var S = Math.min(window.innerWidth - 40, 340), cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = S * dpr; cv.height = S * dpr; cv.style.cssText = 'width:' + S + 'px;height:' + S + 'px;border-radius:' + (round ? '50%' : '16px') + ';background:#333;touch-action:none;box-shadow:0 0 0 3px #fff';
      o.appendChild(cv);
      var base = Math.max(S / img.width, S / img.height), z = 1, cx = 0, cy = 0;
      var zr = el('input', 'width:' + S + 'px;accent-color:#d4141c'); zr.type = 'range'; zr.min = 1; zr.max = 4; zr.step = 0.01; zr.value = 1; o.appendChild(zr);
      var row = el('div', 'display:flex;gap:10px;width:' + S + 'px');
      var cn = btn('flex:1;padding:13px;border:0;border-radius:12px;background:#444;color:#fff;font-weight:800;font-size:16px', T('रद्द करें'));
      var ok = btn('flex:1;padding:13px;border:0;border-radius:12px;background:#16a34a;color:#fff;font-weight:800;font-size:16px', T('✅ ठीक है'));
      row.appendChild(cn); row.appendChild(ok); o.appendChild(row);
      var x = cv.getContext('2d');
      function clamp() { var sc = base * z, w = img.width * sc, h = img.height * sc, mx = Math.max(0, (w - S) / 2), my = Math.max(0, (h - S) / 2); cx = Math.max(-mx, Math.min(mx, cx)); cy = Math.max(-my, Math.min(my, cy)); }
      function draw() { clamp(); var sc = base * z, w = img.width * sc, h = img.height * sc; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.drawImage(img, (S - w) / 2 + cx, (S - h) / 2 + cy, w, h); }
      draw();
      var pts = {}, last = null, pinch = null;
      cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; });
      cv.addEventListener('pointermove', function (e) {
        if (!pts[e.pointerId]) return; var p = pts[e.pointerId], ids = Object.keys(pts);
        if (ids.length >= 2) { pts[e.pointerId] = [e.clientX, e.clientY]; var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { z = Math.max(1, Math.min(4, z * d / pinch)); zr.value = z; } pinch = d; draw(); return; }
        cx += e.clientX - p[0]; cy += e.clientY - p[1]; pts[e.pointerId] = [e.clientX, e.clientY]; draw();
      });
      function up(e) { delete pts[e.pointerId]; pinch = null; }
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      zr.oninput = function () { z = +zr.value; draw(); };
      function done(v) { o.remove(); res(v); }
      cn.onclick = function () { done(null); };
      ok.onclick = function () {
        var N = 900, c = document.createElement('canvas'); c.width = N; c.height = N; var y = c.getContext('2d'), k = N / S, sc = base * z * k, w = img.width * sc, h = img.height * sc;
        y.fillStyle = '#fff'; y.fillRect(0, 0, N, N); y.drawImage(img, (N - w) / 2 + cx * k, (N - h) / 2 + cy * k, w, h);
        c.toBlob(function (b) { done(b); }, 'image/jpeg', 0.8);
      };
      document.body.appendChild(o);
    });
  }
  /* template chooser overlay: the old editor's Template tab (tab=tpl) inside a full-screen frame */
  function openTplPicker(designId) {
    var ov = document.createElement('div');
    ov.id = 'lc-tplov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#fff;display:flex;flex-direction:column';
    var hd = document.createElement('div');
    hd.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #eee;font-weight:700';
    hd.appendChild(document.createElement('span')).textContent = '🎨 टेम्पलेट चुनें';
    var x = document.createElement('button');
    x.type = 'button'; x.textContent = '✕ बंद';
    x.style.cssText = 'border:0;background:#f3f3f3;padding:6px 12px;border-radius:8px;font-size:14px';
    x.onclick = function () { ov.remove(); };
    hd.appendChild(x); ov.appendChild(hd);
    var fr = document.createElement('iframe');
    fr.src = '/studio/editor/?v=20261129&tab=tpl&id=' + encodeURIComponent(designId);
    fr.style.cssText = 'flex:1;border:0;width:100%';
    ov.appendChild(fr);
    document.body.appendChild(ov);
  }
  async function open(sb, id, o) {
    o = o || {};
    var q = await sb.from('studio_designs').select('id,user_id,product_type,title,status,slug,content_json,template_id').eq('id', id).single();
    if (q.error || !q.data) { alert(T('कार्ड खुल नहीं पाया। दोबारा कोशिश करें।')); return; }
    var ME_ID = ''; try { var gu = await sb.auth.getUser(); ME_ID = (gu && gu.data && gu.data.user && gu.data.user.id) || ''; } catch (e) { }
    var D = q.data, type = D.product_type === 'invitation' ? 'invitation' : 'visiting';
    var C = JSON.parse(JSON.stringify(D.content_json || {})); C.fields = C.fields || {}; C.images = C.images || {};
    if (!C.style || typeof C.style !== 'object') C.style = {};
    var FL = {}; ((R().FIELDS || {})[type] || []).forEach(function (f) { FL[f[0]] = f; });
    var IM = {}; ((R().IMAGES || {})[type] || []).forEach(function (d) { IM[d[0]] = d; });
    if (type === 'invitation') { try { var oc = (R().OCCASIONS || {})[(C.style && C.style.occasion) || 'wedding'] || {}; var L = oc.labels || {}; Object.keys(L).forEach(function (k) { if (FL[k]) FL[k] = [k, L[k], FL[k][2], FL[k][3]]; }); } catch (e) { } }
    var ov = el('div', 'position:fixed;inset:0;z-index:99990;background:#f6f3f2;overflow:auto;font-family:inherit');
    var top = el('div', 'position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff');
    var bk = btn('flex:none;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:22px', '←');
    var tt = el('div', 'flex:1;font-weight:800;font-size:18px', o.isNew ? 'नया कार्ड — जानकारी भरें' : 'कार्ड की जानकारी बदलें');
    top.appendChild(bk); top.appendChild(tt); ov.appendChild(top);
    var wrap = el('div', 'max-width:560px;margin:0 auto;padding:12px 12px 110px'); ov.appendChild(wrap);
    if (o.note) wrap.appendChild(el('div', 'background:#fff4c2;border:1.5px solid #f0c24b;border-radius:12px;padding:10px 12px;margin:0 0 10px;font-weight:700;font-size:14px;color:#5a4500', o.note));
    wrap.appendChild(el('div', 'font-size:13px;color:#6b5b5b;margin:2px 4px 10px', '⭐ वाले खाने ज़रूरी हैं, बाकी चाहें तो खाली छोड़ दें।'));
    var dirty = false, inputs = {}, firstPick = null, tiles = {}, meterUpd = function () { }, meterTop = null;
    /* business card → Mini website, professional card → Portfolio (stored as style.kind: '' | 'portfolio' | 'student') */
    var kind0 = (C.style.kind === 'portfolio' || C.style.kind === 'student' || C.style.kind === 'neta') ? C.style.kind : '', curKind = kind0, KL = [], kindPaint = function () { };
    /* new card from the नेता जी page (livecard.in/netaji/) or o.kind: start as a representative card */
    if (type === 'visiting' && !kind0 && (o.kind === 'neta' || (o.isNew && (function () { try { var x = JSON.parse(localStorage.getItem('lc_newkind') || 'null'); if (x && x.k === 'neta' && Date.now() - x.at < 6 * 36e5) { localStorage.removeItem('lc_newkind'); return true; } } catch (e) { } return false; })()))) { curKind = 'neta'; }
    function kl(node, biz, pro, prop, neta) { KL.push([node, biz, pro, prop || 'textContent', neta === undefined ? biz : neta]); }
    if (type === 'visiting') {
      /* header: % pill + thin bar */
      var hpill = el('button', 'flex:none;margin:0;min-height:0;width:auto;border:0;border-radius:99px;padding:6px 11px;background:#fff;color:#b30e15;font-weight:800;font-size:14px', '');
      hpill.type = 'button'; top.appendChild(hpill);
      var hbar = el('div', 'position:absolute;left:0;bottom:0;height:4px;width:0;background:#ffc21a;transition:width .35s'); top.appendChild(hbar);
      meterTop = el('div', 'background:#fff;border-radius:16px;padding:14px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.06);border:1.5px solid #f3d3d4');
      wrap.appendChild(meterTop);
      /* 31 Dec: quick edit me template badalne ka button (purana editor ka Template tab, overlay me) */
      var tplBtn = el('button', 'width:100%;margin:0 0 12px;padding:11px;border-radius:12px;border:1.5px solid #d4141c;background:#fff;color:#7a0a10;font-weight:800;font-size:15px;min-height:0', T('🎨 टेम्पलेट / डिज़ाइन बदलें'));
      tplBtn.type = 'button'; tplBtn.onclick = function () { openTplPicker(id); };
      wrap.appendChild(tplBtn);
      hpill.onclick = function () { meterTop.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
      var mh = el('div', 'display:flex;align-items:baseline;justify-content:space-between;gap:8px');
      mh.appendChild(el('div', 'font-weight:800;font-size:16px;color:#7a0a10', T('📊 आपका कार्ड कितना पूरा है')));
      var mpc = el('div', 'font-weight:900;font-size:26px;line-height:1'); mh.appendChild(mpc); meterTop.appendChild(mh);
      var mtr = el('div', 'height:12px;border-radius:99px;background:#f1e3e1;overflow:hidden;margin:10px 0 6px'), mfl = el('div', 'height:100%;width:10%;border-radius:99px;transition:width .35s,background .35s'); mtr.appendChild(mfl); meterTop.appendChild(mtr);
      var mmsg = el('div', 'font-size:13.5px;font-weight:700;color:#444'); meterTop.appendChild(mmsg);
      var msoc = el('div', 'display:none;margin-top:10px;background:#eef5ff;border-radius:12px;padding:9px 10px;font-size:13px;font-weight:700;color:#0b3d7a'); msoc.appendChild(el('div', '', T('🔗 सोशल मीडिया लिंक भरते ही कार्ड पर उनके बटन चालू हो जाएँगे, ताकि ग्राहक सीधे आपके पेज पर जा सकें।'))); 
      var mlist = el('div', 'display:flex;flex-wrap:wrap;gap:7px;margin-top:10px'); meterTop.appendChild(mlist);
      var mmore = btn('display:none;margin-top:8px;padding:4px 0;border:0;background:none;color:#b30e15;font-weight:800;font-size:13.5px;text-decoration:underline', ''); meterTop.appendChild(mmore);
      meterTop.appendChild(msoc); var mslist = el('div', 'display:flex;flex-wrap:wrap;gap:7px;margin-top:8px'); msoc.appendChild(mslist);
      var showAll = false; mmore.onclick = function () { showAll = !showAll; meterUpd(); };
      var liveC = function () {
        var S = { fields: {}, images: C.images, style: { kind: curKind } };
        Object.keys(C.fields).forEach(function (k) { S.fields[k] = C.fields[k]; });
        Object.keys(inputs).forEach(function (k) { S.fields[k] = inputs[k].value; });
        if (lists && lists.services) S.services = lists.services[0].value.split('\n'); else S.services = C.services;
        return S;
      };
      var jump = function (d) {
        var k = d[0], t = null;
        if (d[3] === 'img') t = tiles[k];
        else if (d[3] === 'gal') t = galCard;
        else if (d[3] === 'list') t = lists && lists.services && lists.services[0];
        else if (d[3] === 'base') t = inputs.name && !String(inputs.name.value).trim() ? inputs.name : inputs.mobile;
        else t = k === 'hours' ? hoursSel : inputs[k];
        if (!t) return;
        if (t.closest && t.closest('details')) det.open = true;
        t.scrollIntoView({ block: 'center', behavior: 'smooth' });
        try { if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) setTimeout(function () { try { t.focus({ preventScroll: true }); } catch (e) { } }, 350); } catch (e) { }
        if (d[3] === 'img' || d[3] === 'gal') { t.style.transition = 'box-shadow .3s'; t.style.boxShadow = '0 0 0 3px #ffc21a'; setTimeout(function () { t.style.boxShadow = ''; }, 1600); }
      };
      meterUpd = function () {
        var r = score(liveC()), p = r.pct, col = p >= 80 ? '#16a34a' : p >= 50 ? '#ea8a0a' : '#d4141c';
        mpc.textContent = p + '%'; mpc.style.color = col; mfl.style.width = p + '%'; mfl.style.background = col;
        hpill.textContent = p + '% ' + T('पूरा'); hbar.style.width = p + '%';
        mmsg.textContent = p >= 100 ? T('🎉 बहुत बढ़िया! आपका कार्ड 100% पूरा है।') : p >= 80 ? T('लगभग पूरा! बस थोड़ी जानकारी और भरें।') : p >= 50 ? T('अच्छा चल रहा है। नीचे वाली जानकारी भरें, कार्ड और भरोसेमंद लगेगा।') : T('पूरी जानकारी वाला कार्ड ग्राहक ज़्यादा देखते हैं। नीचे दबाकर भरें:');
        var soc = r.miss.filter(function (d) { return SOCIAL[d[0]]; }), oth = r.miss.filter(function (d) { return !SOCIAL[d[0]]; });
        msoc.style.display = soc.length ? '' : 'none';
        mlist.textContent = ''; mslist.textContent = '';
        var chip = function (d, box, blue) {
          var b = btn('display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:7px 10px;border:1.5px solid ' + (blue ? '#9cc0f0' : '#e8a3a6') + ';border-radius:12px;background:' + (blue ? '#fff' : '#fff8f8') + ';color:' + (blue ? '#0b3d7a' : '#7a0a10') + ';text-align:left', '');
          var l1 = el('span', 'font-weight:800;font-size:13.5px'); l1.textContent = T(d[2]) + '  +' + d[1] + '%'; b.appendChild(l1);
          if (d[4] && !blue) b.appendChild(el('span', 'font-size:11.5px;font-weight:700;color:#1b6b35', T(d[4])));
          b.onclick = function () { jump(d); }; box.appendChild(b);
        };
        soc.forEach(function (d) { chip(d, mslist, true); });
        var N = showAll ? oth.length : Math.min(6, oth.length);
        oth.slice(0, N).forEach(function (d) { chip(d, mlist); });
        var rest = oth.length - Math.min(6, oth.length);
        mmore.style.display = rest > 0 ? '' : 'none';
        mmore.textContent = showAll ? T('कम दिखाएँ') : '+' + rest + ' ' + T('और देखें');
      };
      ov.addEventListener('input', function () { meterUpd(); }); ov.addEventListener('change', function () { meterUpd(); });
    }
    function card(title, parent) { var c = el('div', 'background:#fff;border-radius:16px;padding:14px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.06)'); if (title) c.appendChild(el('div', 'font-weight:800;font-size:16px;color:#7a0a10;margin-bottom:8px', title)); (parent || wrap).appendChild(c); return c; }
    function inpCss(req) { return 'display:block;width:100%;box-sizing:border-box;margin:0;padding:11px 12px;border:1.5px solid ' + (req ? '#e8a3a6' : '#d9d4d4') + ';border-radius:12px;font:16px inherit;background:#fff'; }
    /* ---------- photos ---------- */
    function photoTile(k, parent, small) {
      var d = IM[k]; if (!d) return; var lab = String(d[1]).replace(/\s*\((वैकल्पिक|मिनी वेबसाइट[^)]*)\)\s*$/, '');
      var sz = small ? 76 : 96, box = el('div', 'display:flex;flex-direction:column;align-items:center;gap:6px;width:' + (sz + 14) + 'px');
      var th = el('div', 'width:' + sz + 'px;height:' + sz + 'px;border-radius:' + ((k === 'photo' || k === 'couple') ? '50%' : '14px') + ';background:#f1e8e7 center/cover no-repeat;border:2px dashed #e0b9bb;display:flex;align-items:center;justify-content:center;font-size:28px;color:#c9a3a5;cursor:pointer');
      var bt = btn('padding:6px 10px;border:0;border-radius:10px;background:#d4141c;color:#fff;font-weight:800;font-size:12.5px', '');
      var rm = btn('padding:2px 6px;border:0;background:none;color:#888;font-size:12px;text-decoration:underline', 'हटाएँ');
      function paint() { var im = C.images[k]; if (im && im.url) { th.style.backgroundImage = 'url("' + im.url + '")'; th.style.backgroundSize = k === 'logo' ? 'contain' : 'cover'; th.style.border = '2px solid #e0b9bb'; th.textContent = ''; bt.textContent = '📷 बदलें'; rm.style.display = ''; } else { th.style.backgroundImage = ''; th.textContent = '＋'; bt.textContent = '📷 जोड़ें'; rm.style.display = 'none'; } try { I18N.apply && I18N.apply(box); } catch (e) { } try { meterUpd(); } catch (e) { } }
      paint();
      var fi = el('input'); fi.type = 'file'; fi.accept = 'image/jpeg,image/png,image/webp'; fi.style.display = 'none';
      bt.onclick = function () { fi.click(); }; th.onclick = function () { fi.click(); };
      rm.onclick = function () { delete C.images[k]; dirty = true; paint(); };
      fi.onchange = async function () {
        var f = fi.files[0]; fi.value = ''; if (!f) return; pmsg.textContent = '';
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { pmsg.textContent = T('सिर्फ JPG, PNG या WEBP फ़ोटो चलेगी।'); return; }
        if (f.size > 15 * 1024 * 1024) { pmsg.textContent = T('फ़ोटो बहुत बड़ी है। दूसरी फ़ोटो चुनें।'); return; }
        var L = await loadImg(f); if (!L) { pmsg.textContent = T('यह फ़ोटो खुल नहीं पाई। दूसरी फ़ोटो चुनें।'); return; }
        var blob = CROP[k] ? await cropper(L.img, k === 'photo' || k === 'couple') : await shrink(L.img, (k === 'logo' || k === 'payqr') && f.type === 'image/png');
        URL.revokeObjectURL(L.u); if (!blob) return;
        bt.disabled = true; bt.textContent = '⏳';
        var path = (ME_ID || D.user_id) + '/' + D.id + '/' + k + '-' + Date.now() + (blob.type === 'image/png' ? '.png' : '.jpg');
        var up = await sb.storage.from('studio-assets').upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '31536000' });
        bt.disabled = false;
        if (up.error) { pmsg.textContent = T('फ़ोटो अपलोड नहीं हुई। दोबारा कोशिश करें।'); paint(); return; }
        try { await sb.from('studio_assets').insert({ user_id: ME_ID || D.user_id, design_id: D.id, path: path, mime: blob.type, size_bytes: blob.size }); } catch (e) { }
        var old = C.images[k] || {}; C.images[k] = { url: (R().BUCKET || '') + path, size: old.size || d[2] || 0, pos: 50 };
        dirty = true; paint();
      };
      tiles[k] = box; box.appendChild(th); box.appendChild(el('div', 'font-size:12px;font-weight:700;color:#444;text-align:center;line-height:1.25', lab)); box.appendChild(bt); box.appendChild(rm); box.appendChild(fi); parent.appendChild(box);
      if (!firstPick) firstPick = fi;
    }
    var hoursSel = null, galCard = null, lists = {}, det = null;
    if (type === 'visiting') {
      var kc = card('🧭 यह कार्ड किसके लिए है?'), krow = el('div', 'display:flex;gap:8px'), kbs = {};
      [['', '🏪', 'बिज़नेस', 'मिनी वेबसाइट मिलेगी'], ['pro', '💼', 'प्रोफ़ेशनल / नौकरी', 'पोर्टफ़ोलियो मिलेगा'], ['neta', '🏛️', 'नेता जी', 'जनसेवा पेज मिलेगा']].forEach(function (x) {
        var b = btn('flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:11px 4px;border-radius:14px;text-align:center', '');
        b.appendChild(el('span', 'font-size:24px;line-height:1', x[1])); b.appendChild(el('span', 'font-weight:800;font-size:14px;line-height:1.2', x[2])); b.appendChild(el('span', 'font-size:11.5px;font-weight:700;opacity:.85;line-height:1.25', x[3]));
        b.onclick = function () { var nk = x[0] === 'pro' ? ((kind0 === 'portfolio' || kind0 === 'student') ? kind0 : 'portfolio') : x[0]; if (nk === curKind) return; curKind = nk; dirty = true; kindPaint(); try { meterUpd(); } catch (e) { } };
        kbs[x[0]] = b; krow.appendChild(b);
      });
      kc.appendChild(krow);
      var kn = el('div', 'font-size:13px;color:#555;margin-top:8px;line-height:1.4'); kc.appendChild(kn);
      kl(kn, 'आपके कार्ड के साथ मिनी वेबसाइट बनेगी: सेवाएँ, प्रोडक्ट, फ़ोटो और ग्राहकों की राय।', 'आपके कार्ड के साथ पोर्टफ़ोलियो बनेगा: स्किल्स, अनुभव, पढ़ाई, प्रोजेक्ट और काम की फ़ोटो।', null, 'आपके कार्ड के साथ जनसेवा पेज बनेगा: परिचय, किए गए काम, फ़ोटो, जनता की शिकायत / सुझाव, और समर्थकों के लिए आपकी फ़ोटो वाले शुभकामना पोस्ट।');
      var knn = el('div', 'display:none;font-size:12.5px;color:#6b5000;background:#fff8e1;border:1px solid #f3dd9b;border-radius:10px;padding:8px 10px;margin-top:8px;line-height:1.45'); kc.appendChild(knn);
      knn.textContent = 'कार्ड पर किसी पार्टी का निशान या रंग हम नहीं लगाते। चाहें तो अपना लोगो खुद लगाएँ। चुनाव के समय आचार संहिता लागू रहती है, उस दौरान प्रचार वाले पोस्ट का हिसाब आपकी टीम को खुद रखना होगा।';
      kl(knn, false, false, 'show', true);
      kindPaint = function () {
        var K = curKind === 'neta' ? 'neta' : curKind ? 'pro' : '', pro = K === 'pro';
        [['', K === ''], ['pro', K === 'pro'], ['neta', K === 'neta']].forEach(function (z) { var b = kbs[z[0]], on = z[1]; b.style.border = '2px solid ' + (on ? '#d4141c' : '#e8d3d4'); b.style.background = on ? '#fff1f1' : '#fff'; b.style.color = on ? '#7a0a10' : '#555'; b.style.boxShadow = on ? '0 0 0 2px #fbd5d6' : 'none'; });
        KL.forEach(function (q) { var v = K === 'neta' ? q[4] : pro ? q[2] : q[1]; if (q[3] === 'show') q[0].style.display = v ? '' : 'none'; else q[0].textContent = T(v); });
      };
    }
    var pc = card('📷 फ़ोटो'), pmsg = el('div', 'font-size:13px;color:#b00020;margin-top:6px');
    var prow = el('div', 'display:flex;gap:14px;flex-wrap:wrap'); pc.appendChild(prow); pc.appendChild(pmsg);
    (MAINPH[type] || []).forEach(function (k) { photoTile(k, prow); });
    /* ---------- fields ---------- */
    /* opening hours: days + two clock pickers (stored as one clean line, e.g. "Mon–Sat · 10:00 AM – 7:00 PM") */
    function hoursField(k, c) {
      var f = FL[k], cur = String(C.fields[k] || '').trim(), HID = /^none$/i.test(cur);
      var P0 = HID ? { d: '', o: '', c: '', ok: true, days: [true, true, true, true, true, true, false] } : parseHours(cur || 'Daily 9am-6pm');
      var lab = el('label', 'display:block;font-size:13.5px;font-weight:700;color:#333;margin:10px 0 4px'); var hl0 = String(f[1]).replace(/\s*\((मिनी वेबसाइट|पोर्टफोलियो)\)\s*$/, ''), hls = el('span', '', hl0); lab.appendChild(hls); kl(hls, hl0, hl0, null, 'जनता से मिलने का समय');
      var hid = el('input'); hid.type = 'hidden'; hid.setAttribute('data-k', k); hid.value = cur;
      var sel = el('select', inpCss(false) + ';appearance:auto'); hoursSel = sel;
      HDAYS.forEach(function (d) { var op = el('option', '', T(d[1])); op.value = d[0]; sel.appendChild(op); });
      sel.value = P0.d;
      var DS = P0.days.slice(), dw = el('div', 'display:none;flex-wrap:wrap;gap:6px;margin-top:8px'), dbs = [];
      WD.forEach(function (w, i) { var b = btn('padding:8px 10px;border-radius:20px;font-weight:800;font-size:13.5px', T(w[1])); function pm() { b.style.background = DS[i] ? '#d4141c' : '#fff'; b.style.color = DS[i] ? '#fff' : '#7a0a10'; b.style.border = '1.5px solid ' + (DS[i] ? '#d4141c' : '#e8a3a6'); } pm(); b.onclick = function () { DS[i] = !DS[i]; pm(); upd(true); }; dbs.push(b); dw.appendChild(b); });
      var tw = el('div', 'display:flex;gap:10px;margin-top:8px');
      function tbox(lb, v) { var b = el('label', 'flex:1;display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:700;color:#7a0a10'); b.appendChild(el('span', '', T(lb))); var t = el('input', inpCss(false) + ';font-size:17px;font-weight:700;text-align:center;border-color:#e8a3a6;background:#fff8f8'); t.type = 'time'; t.step = 300; t.value = v; b.appendChild(t); tw.appendChild(b); return t; }
      var t1 = tbox('🕘 खुलने का समय', P0.o), t2 = tbox('🔒 बंद होने का समय', P0.c);
      var pv = el('div', 'font-size:13.5px;font-weight:700;color:#1b6b35;margin-top:8px');
      var old = el('div', 'font-size:12.5px;color:#8a6d00;margin-top:4px');
      var clr = btn('padding:4px 0;border:0;background:none;color:#888;font-size:12.5px;text-decoration:underline;margin-top:2px', T('कार्ड से समय हटाएँ'));
      function upd(touch) {
        var d = sel.value; tw.style.display = d === 'h24' ? 'none' : 'flex'; dw.style.display = d === 'cu' ? 'flex' : 'none';
        var v = composeHours(d, t1.value, t2.value, DS); hid.value = touch ? (v || 'none') : HID ? 'none' : (P0.ok ? v : cur);
        pv.textContent = hid.value && hid.value !== 'none' ? T('कार्ड पर दिखेगा:') + ' 🕘 ' + hid.value : T('कार्ड पर समय नहीं दिखेगा। घड़ी से समय चुनें तो दिखेगा।');
        old.textContent = (!touch && cur && !P0.ok) ? T('अभी लिखा है:') + ' ' + cur : '';
        if (touch) dirty = true;
      }
      sel.onchange = function () { upd(true); }; t1.onchange = t1.oninput = t2.onchange = t2.oninput = function () { upd(true); };
      clr.onclick = function () { t1.value = ''; t2.value = ''; sel.value = ''; upd(true); };
      upd(false);
      inputs[k] = hid; c.appendChild(lab); c.appendChild(sel); c.appendChild(dw); c.appendChild(tw); c.appendChild(pv); c.appendChild(old); c.appendChild(clr); c.appendChild(hid);
    }
    /* 📍 my location: phone GPS -> Google Maps link (+ address, city, state, PIN where empty) */
    function gpsBox(c) {
      var b = btn('display:block;width:100%;padding:12px;border:0;border-radius:12px;background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff;font-weight:800;font-size:15.5px', T('📍 मेरी लोकेशन अपने-आप भरें'));
      var m = el('div', 'font-size:13px;font-weight:700;margin-top:6px;color:#1b6b35');
      c.appendChild(b); c.appendChild(m);
      function setIf(k, v) { var i = inputs[k]; v = String(v || '').trim(); if (!i || !v || i.value.trim()) return false; i.value = v.slice(0, (FL[k] && FL[k][3]) || 200); return true; }
      b.onclick = function () {
        m.style.color = '#b00020'; m.textContent = '';
        if (!navigator.geolocation) { m.textContent = T('इस फ़ोन में लोकेशन उपलब्ध नहीं है'); return; }
        var old = b.textContent, fin = false; b.disabled = true; b.textContent = T('⏳ लोकेशन ली जा रही है…');
        var guard = setTimeout(function () { if (fin) return; fin = true; b.disabled = false; b.textContent = old; m.textContent = T('लोकेशन नहीं मिली। फ़ोन की लोकेशन चालू करके दोबारा कोशिश करें।'); }, 30000);
        navigator.geolocation.getCurrentPosition(async function (p) {
          if (fin) return; fin = true; clearTimeout(guard);
          var la = p.coords.latitude.toFixed(6), lo = p.coords.longitude.toFixed(6);
          if (inputs.maplink) inputs.maplink.value = 'https://www.google.com/maps?q=' + la + ',' + lo;
          dirty = true; var A = null;
          try { var r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=' + la + '&lon=' + lo); if (r.ok) { var j = await r.json(), a = j.address || {}; A = { street: [a.house_number, a.road, a.neighbourhood || a.suburb || a.quarter, a.village || a.hamlet].filter(Boolean).join(', '), city: a.city || a.town || a.municipality || a.village || a.county || a.state_district || '', state: a.state || '', pin: a.postcode || '' }; if (!A.street && j.display_name) A.street = j.display_name.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x && x !== A.city && x !== A.state && x !== A.pin && x !== 'India' && !/^\d{6}$/.test(x); }).slice(0, 3).join(', '); } } catch (e) { }
          if (!A || !A.city) { try { var r2 = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=' + la + '&longitude=' + lo); if (r2.ok) { var j2 = await r2.json(); A = A || {}; A.city = A.city || j2.city || j2.locality || ''; A.state = A.state || j2.principalSubdivision || ''; A.pin = A.pin || j2.postcode || ''; A.street = A.street || (j2.locality && j2.locality !== j2.city ? j2.locality : ''); } } catch (e) { } }
          var n = 0; if (A) { if (setIf('address', A.street)) n++; if (setIf('city', A.city)) n++; if (setIf('state', A.state)) n++; if (/^\d{6}$/.test(String(A.pin).replace(/\s/g, '')) && setIf('pin', String(A.pin).replace(/\s/g, ''))) n++; }
          b.disabled = false; b.textContent = T('📍 लोकेशन दोबारा लें'); try { meterUpd(); } catch (e) { }
          m.style.color = '#1b6b35'; m.textContent = n ? T('✓ लोकेशन और पता भर गया। जाँच लें, बदल भी सकते हैं।') : T('✓ लोकेशन लिंक भर गया। पता खुद जाँच लें।');
        }, function (e) {
          if (fin) return; fin = true; clearTimeout(guard);
          b.disabled = false; b.textContent = old;
          m.textContent = e && e.code === 1 ? T('लोकेशन की इजाज़त नहीं मिली। फ़ोन की सेटिंग में LiveCard को लोकेशन की इजाज़त दें।') : T('लोकेशन नहीं मिली। फ़ोन की लोकेशन चालू करके दोबारा कोशिश करें।');
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
      };
    }
    function field(k, c) {
      if (k === 'hours') return hoursField(k, c);
      var f = FL[k]; if (!f || inputs[k]) return; var req = lcReq(type, k, (typeof curKind !== 'undefined' ? curKind : '')), lab = el('label', 'display:block;font-size:13.5px;font-weight:700;color:#333;margin:10px 0 4px');
      if (req) lab.appendChild(el('span', 'color:#d4141c', '⭐ '));
      lab.appendChild(el('span', '', String(f[1]).replace(/\s*\((मिनी वेबसाइट|पोर्टफोलियो)\)\s*$/, '')));
      var inp = f[2] === 'area' ? el('textarea') : el('input');
      if (f[2] !== 'area') inp.type = (f[2] === 'tel' || f[2] === 'land') ? 'tel' : f[2] === 'email' ? 'email' : f[2] === 'url' ? 'url' : f[2] === 'date' ? 'date' : f[2] === 'time' ? 'time' : 'text'; else inp.rows = 3;
      if (f[3]) inp.maxLength = f[3];
      inp.value = C.fields[k] || ''; inp.setAttribute('data-k', k); inp.style.cssText = inpCss(req);
      if (f[2] === 'url') inp.placeholder = 'https://';
      if (k === 'mobile2') inp.placeholder = T('चाहें तो, जैसे 98XXXXXXXX');
      if (f[2] === 'land') inp.placeholder = T('चाहें तो, जैसे 0132-2712345');
      inp.oninput = function () { dirty = true; inp.style.borderColor = req ? '#e8a3a6' : '#d9d4d4'; };
      inputs[k] = inp; c.appendChild(lab); c.appendChild(inp);
      if (type === 'visiting' && k === 'designation') {
        var dpb = btn('display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:7px 12px;border:1.5px solid #e8a3a6;border-radius:99px;background:#fff8f8;color:#b30e15;font-weight:800;font-size:13px', T('📋 सूची से पद चुनें'));
        dpb.onclick = function () { desigPick(inp, typeof curKind !== 'undefined' ? curKind : '', function () { dirty = true; inp.style.borderColor = req ? '#e8a3a6' : '#d9d4d4'; try { meterUpd(); } catch (e) { } }); };
        if (!String(inp.value || '').trim()) inp.placeholder = T('सूची से चुनें या खुद लिखें');
        c.appendChild(dpb);
      }
    }
    (SECT[type] || []).forEach(function (s) {
      var keys = s[1].filter(function (k) { return FL[k]; }); if (!keys.length) return;
      var c = card(s[0]); if (keys.indexOf('maplink') >= 0) gpsBox(c);
      if (type === 'visiting' && keys.indexOf('upi') >= 0) c.appendChild(el('div', 'font-size:13px;color:#555;line-height:1.4', T('UPI ID भरें तो आपके कार्ड पर "पेमेंट करें" बटन आएगा। ग्राहक स्कैन करके सीधे आपके खाते में पैसे भेजेंगे।')));
      keys.forEach(function (k) { field(k, c); });
      if (type === 'visiting' && keys.indexOf('upi') >= 0) {
        if (inputs.upi) { inputs.upi.placeholder = 'naam@okicici'; inputs.upi.autocapitalize = 'off'; inputs.upi.spellcheck = false; }
        c.appendChild(el('div', 'font-size:13px;color:#555;margin:12px 0 6px', T('या अपने PhonePe / Google Pay / Paytm का QR फ़ोटो लगाएँ (चाहें तो):')));
        var pqr = el('div', 'display:flex;gap:14px;flex-wrap:wrap'); c.appendChild(pqr); photoTile('payqr', pqr, true);
        var pql = el('a', 'display:block;margin-top:10px;text-align:center;padding:11px;border-radius:12px;border:1.5px solid #0f7a37;color:#0f7a37;font-weight:800;text-decoration:none', T('📤 अपना पेमेंट QR देखें / शेयर करें'));
        pql.href = '/studio/pay/'; c.appendChild(pql);
      }
      if (type === 'visiting' && keys.indexOf('about') >= 0) kl(c.firstChild, s[0], '💼 मेरे बारे में', null, '🏛️ जनसेवा के बारे में');
    });
    if (type === 'visiting') {
      var lb = function (k) { var i = inputs[k], l = i && i.previousSibling; return l && l.lastChild; };
      if (lb('business')) kl(lb('business'), String(FL.business[1]), 'कंपनी / संस्था का नाम (जहाँ काम करते हैं)', null, 'क्षेत्र / निर्वाचन क्षेत्र (जैसे वार्ड 12, सहारनपुर)');
      if (lb('about')) kl(lb('about'), String(FL.about[1]), 'मेरे बारे में', null, 'परिचय (अपने बारे में, जनसेवा का सफ़र)');
      if (lb('address')) kl(lb('address'), String(FL.address[1]), 'पता', null, 'कार्यालय का पता');
      if (lb('designation')) kl(lb('designation'), String(FL.designation[1]), String(FL.designation[1]), null, 'पद (जैसे विधायक, पार्षद, ग्राम प्रधान, समाजसेवी)');
      if (lb('dealsin')) kl(lb('dealsin'), String(FL.dealsin[1]), String(FL.dealsin[1]), null, 'मुख्य काम / मुद्दे (छोटा, जैसे सड़क, पानी, शिक्षा)');
    }
    /* ---------- colour ---------- */
    /* 26 Dec 2026 (John: "Theme color me Picker laga do", "Usme Do jagah ke color change karne ka option ho, Card color, and Background color"):
       two separate choices, each with ready colours + "अपना रंग" picker (hue + shade sliders + colour code).
       Card colour -> style.flip (preset theme) or style.flip 'custom' + style.fc; style.cbase = chosen card colour; style.ac = card colour made readable on the background.
       Background colour -> style.bg; style.fg = dark or light text to stay readable. Print design (PVC/NFC) is not touched. */
    var RR = R();
    var hasCP = !!(RR.customFront && RR.mixHex && RR.lumHex);
    var CARDP = COLORS.filter(function (x) { return x[2]; }).map(function (x) { return [x[0], x[1], x[2].ac]; });
    var BGP = [['white', 'सफ़ेद', '#ffffff'], ['cream', 'क्रीम', '#fdf6e8'], ['pinkl', 'हल्का गुलाबी', '#fff5f8'], ['bluel', 'हल्का नीला', '#eef5ff'], ['greenl', 'हल्का हरा', '#f4fbf6'], ['purplel', 'हल्का बैंगनी', '#faf5ff'], ['yellowl', 'हल्का पीला', '#fffbe6'], ['grey', 'ग्रे', '#f1f1f1'], ['black', 'काला', '#1c1c1e'], ['navy', 'गहरा नीला', '#0f1b33']];
    function lum(x) { return hasCP ? RR.lumHex(x) : 0.5; }
    function contrast(a, b) { var A = lum(a), B = lum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); }
    function h2x(h, sat, l) { h /= 360; var q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q; function f(t) { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; } return '#' + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(function (v) { v = Math.round(v * 255); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
    function x2h(x) { var c = String(x || '#1a56db').replace('#', ''), r = parseInt(c.slice(0, 2), 16) / 255, g = parseInt(c.slice(2, 4), 16) / 255, b = parseInt(c.slice(4, 6), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, sat = 0;
      if (d) { sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return { h: h, s: sat, l: l }; }
    function cardBase() { var s = C.style; return s.cbase || (s.flip === 'custom' && s.fc) || s.ac || ''; }
    function pageBg() { return C.style.bg || '#ffffff'; }
    /* accent = card colour, darkened or lightened until it reads on the background */
    function fixAc() { var base = cardBase(); if (!base || !hasCP) return; var bg = pageBg(), dk = lum(bg) < 0.3, ac = base, n = 0;
      while (contrast(ac, bg) < 3.2 && n++ < 14) ac = RR.mixHex(ac, dk ? '#ffffff' : '#000000', 0.12); C.style.ac = ac; }
    var cc = card('🎨 रंग चुनें');
    /* live preview: page background with the card on it */
    var pvBox = el('div', 'position:sticky;top:68px;z-index:1;border-radius:14px;padding:12px;border:1px solid #e5e0e0;margin-bottom:6px;box-shadow:0 4px 10px rgba(0,0,0,.08)'); cc.appendChild(pvBox);
    var pvCard = el('div', 'height:64px;border-radius:12px;display:flex;align-items:center;padding:0 14px;font-weight:800;font-size:17px;box-shadow:0 4px 12px rgba(0,0,0,.25)'); pvBox.appendChild(pvCard);
    pvCard.appendChild(el('span', '', String(C.fields.name || 'LiveCard')));
    var pvTx = el('div', 'margin-top:8px;font-size:13px;font-weight:700;text-align:center', T('बैकग्राउंड पर लिखावट ऐसी दिखेगी')); pvBox.appendChild(pvTx);
    function paintPv() {
      var s = C.style, F = RR.FLIPTH || {}, fk = s.flip || (RR.ACFLIP || {})[String(s.ac || '').toLowerCase()] || 'red', bgc = F.red ? F.red[1] : '#d4141c', dark = false;
      if (s.flip === 'custom' && s.fc && hasCP) { var cf = RR.customFront(s.fc); bgc = cf.bg; dark = cf.dark; } else if (F[fk]) bgc = F[fk][1];
      pvCard.style.background = bgc; pvCard.style.color = dark ? '#1a1212' : '#fff';
      pvBox.style.background = s.bg || '#ffffff'; pvTx.style.color = s.fg || '#1f1f1f';
      if (!s.bg) pvTx.textContent = T('बैकग्राउंड: डिज़ाइन वाला'); else pvTx.textContent = T('बैकग्राउंड पर लिखावट ऐसी दिखेगी');
    }
    /* one row of round swatches + "अपना रंग" with its picker panel */
    function colourRow(title, items, isCur, pick, custom) {
      cc.appendChild(el('div', 'font-weight:800;font-size:14.5px;color:#7a0a10;margin:14px 0 8px', T(title)));
      var row = el('div', 'display:flex;gap:10px;flex-wrap:wrap'); cc.appendChild(row); var marks = [];
      items.forEach(function (x) {
        var b = btn('display:flex;flex-direction:column;align-items:center;gap:4px;width:64px;padding:0;border:0;background:none;font-size:11.5px;font-weight:700;color:#444', '');
        var dot = el('span', 'display:block;width:46px;height:46px;border-radius:50%;box-sizing:border-box;border:1px solid #ddd;background:' + x[3]);
        b.appendChild(dot); b.appendChild(el('span', '', x[1]));
        marks.push(function () { dot.style.boxShadow = isCur() === x[0] ? '0 0 0 3px #fff,0 0 0 5px #d4141c' : 'none'; });
        b.setAttribute('data-cp', custom.id + ':' + (x[0] || 'def'));
        b.onclick = function () { pick(x); if (pan) pan.style.display = 'none'; dirty = true; all(); }; row.appendChild(b);
      });
      var pan = null;
      if (hasCP) {
        var b = btn('display:flex;flex-direction:column;align-items:center;gap:4px;width:64px;padding:0;border:0;background:none;font-size:11.5px;font-weight:700;color:#444', '');
        var dot = el('span', 'display:flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:50%;box-sizing:border-box;border:1px solid #ddd;font-size:20px;color:#fff;font-weight:900;text-shadow:0 1px 3px rgba(0,0,0,.6)', '＋');
        b.setAttribute('data-cpk', custom.id); b.appendChild(dot); b.appendChild(el('span', '', T('अपना रंग'))); row.appendChild(b);
        marks.push(function () { var on = isCur() === 'custom', v = custom.get(); dot.style.background = on && v ? v : 'conic-gradient(#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)'; dot.textContent = on && v ? '' : '＋'; dot.style.boxShadow = on ? '0 0 0 3px #fff,0 0 0 5px #d4141c' : 'none'; });
        pan = el('div', 'display:none;margin-top:10px;border:1.5px solid #eee;border-radius:14px;padding:12px;background:#fcfafa'); cc.appendChild(pan);
        var HS = { h: 210, s: 0.85, l: 0.45 };
        function rng(lbl, bg, max) { pan.appendChild(el('div', 'font-size:13px;font-weight:700;color:#555;margin:4px 0 6px', T(lbl))); var r = el('input', 'display:block;width:100%;height:26px;margin:0 0 10px;border-radius:99px;-webkit-appearance:none;appearance:none;background:' + bg + ';border:1px solid #ddd;padding:0'); r.type = 'range'; r.min = 0; r.max = max; r.step = 1; r.className = 'lc-cpk'; pan.appendChild(r); return r; }
        var hr = rng('रंग', 'linear-gradient(90deg,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)', 360), lr = rng('हल्का / गहरा', '#ccc', 100);
        var hx = el('input', 'display:block;width:100%;box-sizing:border-box;margin:2px 0 0;padding:10px 12px;border:1.5px solid #d9d4d4;border-radius:12px;font:16px monospace;text-transform:uppercase'); hx.maxLength = 7; hx.placeholder = '#1A56DB'; hx.setAttribute('data-cpk-hex', custom.id); hx.onfocus = function () { try { hx.select(); } catch (e) { } }; pan.appendChild(hx);
        pan.appendChild(el('div', 'font-size:12px;color:#777;margin-top:6px', T('चाहें तो रंग का कोड (#1A56DB जैसा) भी लिख सकते हैं।')));
        function shade() { lr.style.background = 'linear-gradient(90deg,' + h2x(HS.h, HS.s, 0.1) + ',' + h2x(HS.h, HS.s, 0.5) + ',' + h2x(HS.h, HS.s, 0.96) + ')'; }
        function setFrom(x) { var q = x2h(x); HS = { h: q.h, s: q.s < 0.12 ? (q.l > 0.9 || q.l < 0.1 ? 0 : 0.85) : q.s, l: q.l }; hr.value = Math.round(HS.h); lr.value = Math.round(HS.l * 100); hx.value = String(x).toUpperCase(); shade(); }
        function use(x) { custom.set(x.toLowerCase()); dirty = true; all(); }
        function fromS() { HS.h = +hr.value; HS.l = +lr.value / 100; if (HS.s < 0.12) HS.s = 0.85; shade(); var x = h2x(HS.h, HS.s, HS.l); hx.value = x.toUpperCase(); use(x); }
        hr.oninput = fromS; lr.oninput = fromS;
        hx.oninput = function () { var v = hx.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { var q = x2h(v); HS = { h: q.h, s: q.s, l: q.l }; hr.value = Math.round(q.h); lr.value = Math.round(q.l * 100); shade(); use(v); } };
        b.onclick = function () { if (pan.style.display === 'none') { pan.style.display = ''; var st = custom.get() || custom.start(); setFrom(st); use(st); try { I18N.apply && I18N.apply(pan); } catch (e) { } } else pan.style.display = 'none'; };
        if (isCur() === 'custom' && custom.get()) setTimeout(function () { setFrom(custom.get()); }, 0);
      }
      return marks;
    }
    var M = [];
    function all() { M.forEach(function (m) { m(); }); paintPv(); }
    var FT = RR.FLIPTH || {}, AF = RR.ACFLIP || {};
    var cardItems = [['', 'डिज़ाइन वाला', '', 'conic-gradient(#d4141c,#f5b301,#16a34a,#1a56db,#7c3aed,#d4141c)']].concat(CARDP.map(function (x) { var fk = AF[x[2]]; return [x[0], x[1], x[2], fk && FT[fk] ? FT[fk][1] : x[2]]; }));
    function curCard() { var s = C.style; if (s.flip === 'custom' && s.fc) return 'custom'; var b = String(s.cbase || s.ac || '').toLowerCase(); for (var i = 0; i < CARDP.length; i++) if (CARDP[i][2] === b) return CARDP[i][0];
      if (s.flip) for (var j = 0; j < CARDP.length; j++) if (AF[CARDP[j][2]] === s.flip) return CARDP[j][0]; return ''; }
    M = M.concat(colourRow('💳 कार्ड का रंग', cardItems, curCard, function (x) {
      var s = C.style; delete s.fc;
      if (!x[2]) { delete s.flip; delete s.ac; delete s.cbase; return; }
      s.cbase = x[2]; var fk = AF[x[2]]; if (fk) s.flip = fk; else delete s.flip; fixAc();
    }, { id: 'card', get: function () { return C.style.flip === 'custom' ? C.style.fc : ''; }, start: function () { return cardBase() || '#1a56db'; },
      set: function (x) { var s = C.style; s.flip = 'custom'; s.fc = x; s.cbase = x; fixAc(); } }));
    var bgItems = [['', 'डिज़ाइन वाला', '', 'linear-gradient(135deg,#fff 0 50%,#eee 50%)']].concat(BGP.map(function (x) { return [x[0], x[1], x[2], x[2]]; }));
    function curBg() { var b = String(C.style.bg || '').toLowerCase(); if (!b) return ''; for (var i = 0; i < BGP.length; i++) if (BGP[i][2] === b) return BGP[i][0]; return 'custom'; }
    function setBg(x) { var s = C.style; if (!x) { delete s.bg; delete s.fg; } else { s.bg = x; s.fg = lum(x) < 0.3 ? '#f2efe6' : '#1f1f1f'; } fixAc(); }
    M = M.concat(colourRow('🖼️ बैकग्राउंड का रंग', bgItems, curBg, function (x) { setBg(x[2]); },
      { id: 'bg', get: function () { return curBg() === 'custom' ? C.style.bg : ''; }, start: function () { return curBg() === 'custom' ? C.style.bg : '#e3ecfa'; }, set: function (x) { setBg(x); } }));
    if (!document.getElementById('lc-cpk-css')) { var cpcs = document.createElement('style'); cpcs.id = 'lc-cpk-css'; cpcs.textContent = '.lc-cpk::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:30px;border-radius:50%;background:#fff;border:3px solid #333;box-shadow:0 1px 4px rgba(0,0,0,.4)}.lc-cpk::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:#fff;border:3px solid #333}'; document.head.appendChild(cpcs); }
    all();
    /* ---------- more (optional, folded away) ---------- */
    det = el('details', 'background:#fff;border-radius:16px;padding:0;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.06)');
    var sm = el('summary', 'padding:14px;font-weight:800;font-size:16px;color:#7a0a10;cursor:pointer', '➕ और जानकारी (चाहें तो)'); det.appendChild(sm);
    var mw = el('div', 'padding:0 14px 14px'); det.appendChild(mw); wrap.appendChild(det);
    if (type === 'visiting') {
      sm.textContent = ''; var smt = el('span', '', ''); sm.appendChild(smt);
      kl(smt, '➕ मिनी वेबसाइट की जानकारी (चाहें तो)', '➕ पोर्टफ़ोलियो की जानकारी (चाहें तो)', null, '➕ जनसेवा पेज की जानकारी: किए गए काम, फ़ोटो (चाहें तो)');
      var mwn = el('div', 'font-size:13px;color:#555;margin:0 2px 10px;line-height:1.4', ''); mw.appendChild(mwn);
      kl(mwn, 'यहाँ भरी सारी जानकारी और फ़ोटो आपकी मिनी वेबसाइट पर दिखती है।', 'यहाँ भरी सारी जानकारी और फ़ोटो आपके पोर्टफ़ोलियो पेज पर दिखती है।', null, 'यहाँ भरी सारी जानकारी और फ़ोटो आपके जनसेवा पेज पर दिखती है।');
    }
    function listBox(key, title, hint, max, pro, neta) {
      var c = card(title, mw); c.style.boxShadow = 'none'; c.style.border = '1px solid #eee';
      var h = el('div', 'font-size:12.5px;color:#777;margin-bottom:6px', hint); c.appendChild(h);
      if (pro) { kl(c.firstChild, title, pro[0], null, neta ? neta[0] : title); kl(h, hint, pro[1], null, neta ? neta[1] : hint); }
      var ta = el('textarea'); ta.rows = 4; ta.style.cssText = inpCss(false);
      var arr = Array.isArray(C[key]) ? C[key] : []; ta.value = arr.join('\n');
      ta.oninput = function () { dirty = true; }; c.appendChild(ta); lists[key] = [ta, max];
    }
    if (type === 'visiting') {
      listBox('services', '🛠️ सेवाएँ / प्रोडक्ट', 'हर लाइन में एक, जैसे: CCTV लगाना | ₹999 से', (R().MAX_SERVICES || 12), ['🚀 मेरे प्रोजेक्ट / काम', 'हर लाइन में एक, जैसे: ABC स्टोर की वेबसाइट बनाई'], ['🛠️ जनता के लिए सेवाएँ', 'हर लाइन में एक, जैसे: पेंशन और राशन कार्ड में मदद']);
      listBox('highlights', '✨ ख़ास बातें', 'हर लाइन में एक, जैसे: होम डिलीवरी', (R().MAX_HIGH || 8), ['✨ मेरी खूबियाँ', 'हर लाइन में एक, जैसे: समय पर काम पूरा'], ['✨ हमारी प्राथमिकताएँ', 'हर लाइन में एक, जैसे: हर गाँव में पक्की सड़क']);
    }
    if (type === 'invitation') {
      var ec = card('🎊 कार्यक्रम (हल्दी, मेहंदी, शादी…)', mw); ec.style.boxShadow = 'none'; ec.style.border = '1px solid #eee';
      var EV = (Array.isArray(C.events) ? C.events : []).map(function (e) { return { title: e.title || '', date: e.date || '', time: e.time || '', place: e.place || '' }; });
      var el2 = el('div', ''); ec.appendChild(el2);
      var addE = btn('display:block;width:100%;margin-top:8px;padding:10px;border:1.5px dashed #d4141c;border-radius:12px;background:#fff;color:#d4141c;font-weight:800', '➕ कार्यक्रम जोड़ें');
      ec.appendChild(addE);
      var drawE = function () {
        el2.textContent = '';
        EV.forEach(function (e, i) {
          var b = el('div', 'border:1px solid #eee;border-radius:12px;padding:8px;margin-top:8px;display:grid;grid-template-columns:1fr 1fr;gap:6px');
          [['title', 'नाम, जैसे हल्दी', 'text', 2], ['date', '', 'date', 1], ['time', '', 'time', 1], ['place', 'जगह', 'text', 2]].forEach(function (p) {
            var i2 = el('input'); i2.type = p[2]; i2.placeholder = T(p[1]); i2.value = e[p[0]]; i2.style.cssText = inpCss(false) + ';padding:9px 10px;grid-column:span ' + p[3];
            i2.oninput = function () { e[p[0]] = i2.value; dirty = true; }; b.appendChild(i2);
          });
          var x = btn('grid-column:span 2;justify-self:end;padding:4px 8px;border:0;background:none;color:#b00020;font-weight:700;font-size:13px', '✕ हटाएँ');
          x.onclick = function () { EV.splice(i, 1); dirty = true; drawE(); }; b.appendChild(x); el2.appendChild(b);
        });
        addE.style.display = EV.length >= (R().MAX_EVENTS || 8) ? 'none' : '';
        try { I18N.apply && I18N.apply(ec); } catch (e) { }
      };
      addE.onclick = function () { EV.push({ title: '', date: '', time: '', place: '' }); dirty = true; drawE(); };
      drawE(); lists.events = EV;
    }
    var restF = Object.keys(FL).filter(function (k) { return !inputs[k] && !SKIP[k]; });
    var ONLY_BIZ = { since: 1, products: 1 }, ONLY_PRO = { skills: 1, experience: 1, education: 1, resume: 1, github: 1, achievements: 1, certifications: 1 };
    if (restF.length) { var rc = card('📝 बाकी जानकारी', mw); rc.style.boxShadow = 'none'; rc.style.border = '1px solid #eee'; restF.forEach(function (k) {
      if (type !== 'visiting' || !(ONLY_BIZ[k] || ONLY_PRO[k])) { field(k, rc); return; }
      var bx = el('div', ''); rc.appendChild(bx); field(k, bx); kl(bx, !!ONLY_BIZ[k], !!ONLY_PRO[k], 'show', k === 'since' || k === 'achievements');
      var nl = { achievements: 'किए गए काम: हर लाइन में एक (जैसे गाँव में पक्की सड़क बनवाई)', since: 'जनसेवा में कब से (वर्ष, जैसे 2010)' }[k], lbx = bx.querySelector('label'); if (nl && lbx && lbx.lastChild) kl(lbx.lastChild, lbx.lastChild.textContent, lbx.lastChild.textContent, null, nl);
    }); }
    var restP = Object.keys(IM).filter(function (k) { return (MAINPH[type] || []).indexOf(k) < 0 && !tiles[k]; });
    if (restP.length) {
      var gc = card(type === 'visiting' ? '🖼️ वेबसाइट की फ़ोटो' : '🖼️ और फ़ोटो', mw); galCard = gc; if (type === 'visiting') kl(gc.firstChild, '🖼️ वेबसाइट की फ़ोटो', '🖼️ काम की फ़ोटो', null, '🖼️ किए गए काम की फ़ोटो'); gc.style.boxShadow = 'none'; gc.style.border = '1px solid #eee';
      var grow = el('div', 'display:flex;gap:10px;flex-wrap:wrap'); gc.appendChild(grow); restP.forEach(function (k) { photoTile(k, grow, true); });
    }
    kindPaint(); try { meterUpd(); } catch (e) { }
    /* ---------- save bar ---------- */
    var bar = el('div', 'position:fixed;left:0;right:0;bottom:0;z-index:3;background:#fff;border-top:1px solid #eee;padding:10px 12px calc(10px + env(safe-area-inset-bottom))');
    var msg = el('div', 'max-width:560px;margin:0 auto 6px;font-size:13.5px;font-weight:700;color:#b00020;text-align:center');
    var SVT = o.isNew ? '🚀 सेव करें और कार्ड लाइव करें' : '✅ सेव करें';
    var sv = btn('display:block;width:100%;max-width:560px;margin:0 auto;border:0;border-radius:14px;padding:15px;font-weight:800;font-size:17px;color:#fff;background:linear-gradient(135deg,#16a34a,#0f7a37)', SVT);
    bar.appendChild(msg); bar.appendChild(sv); ov.appendChild(bar);
    /* 24 Dec 2026 (John: draft saved, then editing broke / jumped to home): the phone's back now closes this editor (asks first if
       something is unsaved) instead of leaving the page; closing the editor takes its own history step back. */
    var QP = false; try { history.pushState({ qe: 1 }, ''); QP = true; } catch (e) { }
    window.__lcBackHooks = window.__lcBackHooks || []; var qHook = function () { return ov.isConnected; }; window.__lcBackHooks.push(qHook);
    function onPop() { if (!ov.isConnected) return; if (dirty && !confirm(T('बदलाव सेव नहीं हुए। फिर भी बंद करें?'))) { try { history.pushState({ qe: 1 }, ''); } catch (e) { } return; } QP = false; close(); }
    window.addEventListener('popstate', onPop);
    function close() { ov.remove(); document.documentElement.style.overflow = ''; window.removeEventListener('popstate', onPop); var i = window.__lcBackHooks.indexOf(qHook); if (i >= 0) window.__lcBackHooks.splice(i, 1);
      if (QP) { QP = false; try { if (history.state && history.state.qe) { window.__lcBackIgnore = true; history.back(); setTimeout(function () { window.__lcBackIgnore = false; }, 800); } } catch (e) { } } }
    bk.onclick = function () { if (dirty && !confirm(T('बदलाव सेव नहीं हुए। फिर भी बंद करें?'))) return; close(); };
    sv.onclick = async function () {
      msg.textContent = ''; var bad = null;
      Object.keys(inputs).forEach(function (k) {
        var v = inputs[k].value.trim(), f = FL[k];
        if (f[2] === 'tel' && v) { v = v.replace(/\D/g, ''); if (v.length > 10 && /^91/.test(v)) v = v.slice(-10); if (k !== 'pin' && v.length !== 10 && !bad) bad = [k, 'मोबाइल नंबर 10 अंकों का होना चाहिए।']; }
        if (f[2] === 'land' && v) { v = v.replace(/[^\d+\-\s()]/g, '').replace(/\s+/g, ' ').trim(); if (!(R().V && R().V.land ? R().V.land(v) : /^\d{10,11}$/.test(v.replace(/\D/g, ''))) && !bad) bad = [k, 'ऑफ़िस नंबर STD कोड के साथ लिखें, जैसे 0132-2712345']; }
        if (lcReq(type, k, (typeof curKind !== 'undefined' ? curKind : '')) && !v && !bad) bad = [k, 'यह जानकारी ज़रूरी है।'];
        if (k === 'upi' && v) { v = v.replace(/\s+/g, '').toLowerCase(); if (!/^[a-z0-9._-]{2,50}@[a-z][a-z0-9.-]{1,30}$/.test(v) && !bad) bad = [k, 'UPI ID सही नहीं है। ऐसे लिखें: naam@okicici']; }
        if (v) C.fields[k] = v; else delete C.fields[k];
      });
      if (bad) { msg.textContent = T(bad[1]); inputs[bad[0]].style.borderColor = '#d4141c'; if (inputs[bad[0]].closest('details')) det.open = true; inputs[bad[0]].scrollIntoView({ block: 'center', behavior: 'smooth' }); try { inputs[bad[0]].focus(); } catch (e) { } return; }
      ['services', 'highlights'].forEach(function (k) { if (!lists[k]) return; var a = lists[k][0].value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, lists[k][1]); if (a.length) C[k] = a; else delete C[k]; });
      if (lists.events) { var ev = lists.events.filter(function (e) { return (e.title || '').trim() || e.date; }).map(function (e) { return { title: (e.title || '').trim(), date: e.date || '', time: e.time || '', place: (e.place || '').trim() }; }); if (ev.length) C.events = ev; else delete C.events; }
      if (type === 'visiting' && C.fields.mobile && !C.fields.whatsapp) C.fields.whatsapp = C.fields.mobile;
      if (type === 'visiting') { if (curKind) C.style.kind = curKind; else delete C.style.kind; if (curKind === 'neta' && !C.fields.industry) C.fields.industry = 'govt'; if (curKind === 'neta' && kind0 !== 'neta' && C.style.site === undefined) C.style.site = true; }
      /* one font, automatic size: clear old manual choices */
      ['font', 'nameFont', 'size', 'weight'].forEach(function (k) { delete C.style[k]; });
      sv.disabled = true; sv.textContent = T('⏳ सेव हो रहा है…');
      var upd = { content_json: C }; try { if (R().title) upd.title = R().title(D.product_type, C); } catch (e) { }
      var r = await sb.from('studio_designs').update(upd).eq('id', D.id).select('id').single();
      sv.disabled = false; sv.textContent = T(SVT);
      if (r.error || !r.data) { msg.textContent = T('सेव नहीं हुआ। इंटरनेट जाँचकर दोबारा दबाएँ।'); return; }
      dirty = false; close();
      /* 29 Dec 2026 (John: "Neta ji card banaye me khul jaye"): a netaji card opens its Jan Seva page after saving */
      var netaSaved = !!(C.style && C.style.kind === 'neta');
      if (o.done) try { var dr = o.done(D.id); if (netaSaved) Promise.resolve(dr).then(function () { location.href = '/studio/janseva/'; }, function () { location.href = '/studio/janseva/'; }); } catch (e) { }
      else if (netaSaved) location.href = '/studio/janseva/';
    };
    document.documentElement.style.overflow = 'hidden'; document.body.appendChild(ov);
    try { if (window.I18N && I18N.apply) I18N.apply(ov); } catch (e) { }
    if (o.photo && firstPick) setTimeout(function () { try { firstPick.click(); } catch (e) { } }, 150);
  }
  window.LCQuickEdit = { open: open, parseHours: parseHours, composeHours: composeHours, score: score };
})();
