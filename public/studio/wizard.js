/* LiveCard – "Get Started" wizard (question-by-question). Shared by Home, Editor, card page, LiveCard and promo pages.
   SWWizard.open({mode:'new'})                       -> pick kind, answer questions, then Studio creates the draft
   SWWizard.open({mode:'fill',type,occ,fields,done}) -> asks the key questions for an existing card, calls done(fields) */
(function () {
var _EN={"📍 मेरी लोकेशन से अपने-आप भरें": "📍 Fill from my location", "⏳ लोकेशन ली जा रही है…": "⏳ Getting location…", "📍 लोकेशन दोबारा लें": "📍 Get location again", "✓ लोकेशन से भर गया। जाँच लें, बदल भी सकते हैं।": "✓ Filled from your location. Check it, you can edit it.", "✓ लोकेशन जुड़ गई। पता खुद लिख दें।": "✓ Location added. Please type the address.", "लोकेशन की इजाज़त नहीं मिली। फ़ोन की सेटिंग में LiveCard को लोकेशन की इजाज़त दें।": "Location permission denied. Allow location for LiveCard in phone settings.", "लोकेशन नहीं मिली। फ़ोन की लोकेशन (GPS) चालू करके दोबारा कोशिश करें।": "Could not get location. Turn on phone location (GPS) and try again.", "क्या है?": "?", " क्या है?": "?", "10 अंक": "10 digits", "10 अंक — कॉल और WhatsApp बटन इसी से बनेंगे": "10 digits — your Call and WhatsApp buttons use this", "अपने बारे में दो लाइन लिखें": "Write two lines about yourself", "आगे →": "Next →", "आप किस चीज़ का काम करते हैं?": "What does your business do?", "आप किस शहर में हैं?": "Which city are you in?", "आप क्या बनाना चाहते हैं?": "What do you want to create?", "आपका ईमेल?": "Your email?", "आपका कार्ड बन रहा है…": "Creating your card…", "आपका नाम क्या है?": "What is your name?", "आपका पद या काम?": "Your designation or role?", "आपका मोबाइल नंबर?": "Your mobile number?", "कार्यक्रम की तारीख?": "Date of the function?", "कुछ आसान सवालों में आपका कार्ड तैयार हो जाएगा।": "Answer a few easy questions and your card is ready.", "कैलेंडर से चुनें": "Pick from calendar", "कॉल, WhatsApp, लोकेशन, QR सब एक जगह": "Call, WhatsApp, location, QR — all in one place", "कौन सा कार्यक्रम है?": "Which function is it?", "गली, मोहल्ला, शहर": "Street, area, city", "छोड़ें": "Skip", "जैसे: 10 साल का अनुभव, भरोसे की सर्विस": "e.g. 10 years of experience, trusted service", "जैसे: CCTV, सॉफ़्टवेयर, कंप्यूटर": "e.g. CCTV, software, computers", "जैसे: naam@gmail.com": "e.g. name@gmail.com", "जैसे: प्रिया": "e.g. Priya", "जैसे: प्रोपराइटर, डॉक्टर, इलेक्ट्रीशियन": "e.g. Proprietor, Doctor, Electrician", "जैसे: राहुल": "e.g. Rahul", "जैसे: विनीत कुमार": "e.g. Vineet Kumar", "जैसे: शुभ लॉन, सहारनपुर": "e.g. Shubh Lawn, Saharanpur", "जैसे: श्री श्याम ट्रेडर्स": "e.g. Shri Shyam Traders", "जैसे: सहारनपुर": "e.g. Saharanpur", "बिज़नेस / ऑफ़िस का पूरा पता?": "Full business / office address?", "बिज़नेस का नाम?": "Business name?", "बिज़नेस / सर्विस की छोटी वेबसाइट": "A small website for your business / service", "दुल्हन का नाम": "Bride's name", "दूल्हे का नाम": "Groom's name", "मोबाइल नंबर 10 अंकों का होना चाहिए।": "Mobile number must be 10 digits.", "यह जानकारी ज़रूरी है।": "This is required.", "शादी, जन्मदिन, सगाई और हर फ़ंक्शन": "Wedding, birthday, engagement and every function", "संपर्क के लिए मोबाइल नंबर?": "Mobile number for contact?", "सवाल ": "Question ", "स्थल का नाम?": "Venue name?", "← पीछे": "← Back", "✅ तैयार करें": "✅ Create", "🌐 मिनी वेबसाइट": "🌐 Mini website", "🎉 बहुत बढ़िया!": "🎉 Great!", "💌 इनविटेशन कार्ड": "💌 Invitation card", "📇 डिजिटल विज़िटिंग कार्ड": "📇 Digital visiting card", "🎬 LiveCard से ऐसा कार्ड बनाएँ": "🎬 Make a card like this with LiveCard", "🔊 आवाज़ चालू करें": "🔊 Turn on sound", "🚀 अपना कार्ड बनाएँ": "🚀 Create your card", "विवाह": "Wedding", "सगाई / रिंग सेरेमनी": "Engagement / Ring ceremony", "जन्मदिन": "Birthday", "वर्षगाँठ": "Anniversary", "गृह प्रवेश": "Griha Pravesh (housewarming)", "नामकरण": "Naming ceremony", "पूजा / कथा": "Puja / Katha", "उद्घाटन": "Opening / Inauguration", "तेरहवीं / रस्म पगड़ी / शोक सभा": "Terahvi / Rasm Pagdi / Prayer meet", "पार्टी / अन्य कार्यक्रम": "Party / other function"};function _lg(){var l='';try{l=localStorage.getItem('sp_lang')||localStorage.getItem('dy_lang')||''}catch(e){}if(!l)try{l=window.I18N&&I18N.lang||''}catch(e){}return l||'en'}function _t(x){if(_lg()==='hi')return x;var v=_EN[x];if(v!=null)return v;try{if(window.I18N&&I18N.trText){var y=I18N.trText(x);if(y)return y}}catch(e){}return x}

  var KEY = 'sw_wz';
  var css = '.wz{position:fixed;inset:0;background:rgba(20,8,8,.6);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;font-family:inherit}' +
    '.wz>div{background:#fff;width:100%;max-width:460px;border-radius:22px 22px 0 0;padding:18px 18px 22px;box-shadow:0 -8px 30px rgba(0,0,0,.3);max-height:92vh;overflow:auto;box-sizing:border-box}' +
    '@media(min-width:520px){.wz{align-items:center}.wz>div{border-radius:22px}}' +
    '.wz .wz-bar{height:6px;border-radius:9px;background:#f3e3cc;overflow:hidden;margin-bottom:12px}.wz .wz-bar i{display:block;height:100%;background:linear-gradient(90deg,#f59a1a,#d4141c);transition:width .25s}' +
    '.wz .wz-st{font-size:13px;color:#7a6248;display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}.wz .wz-x{flex:none!important;width:40px!important;height:40px;min-height:0!important;margin:0!important;background:none;border:0;font-size:22px;line-height:1;color:#7a6248;cursor:pointer;padding:0!important}.wz .wz-st>span{flex:1;min-width:0;white-space:nowrap;font-weight:700}' +
    '.wz h3{margin:4px 0 4px;font-size:20px;color:#7a0a10;line-height:1.3}.wz .wz-hn{font-size:13px;color:#7a6248;margin:0 0 12px;line-height:1.5}' +
    '.wz input,.wz textarea{width:100%;box-sizing:border-box;font-size:17px;padding:13px;border:1.5px solid #e5cfa8;border-radius:12px;outline:0;background:#fffdf8}.wz input:focus,.wz textarea:focus{border-color:#d4141c}' +
    '.wz .wz-ch{display:block;width:100%;text-align:left;margin:8px 0 0;padding:14px;border:1.5px solid #f0c98a;border-radius:14px;background:#fff8ec;font-size:16px;font-weight:700;color:#7a0a10;cursor:pointer}' +
    '.wz .wz-ch small{display:block;font-weight:400;color:#7a6248;font-size:12px;margin-top:2px}' +
    '.wz .wz-er{color:#c0182a;font-size:13px;min-height:16px;margin-top:6px}' +
    '.wz .wz-nv{display:flex;gap:8px;margin-top:12px}.wz .wz-nv button{flex:1;padding:14px;border-radius:99px;border:0;font-size:16px;font-weight:800;cursor:pointer}' +
    '.wz .wz-nx{background:linear-gradient(120deg,#f59a1a,#d4141c);color:#fff}.wz .wz-bk{background:#fff4e0;color:#7a0a10;flex:.6!important}.wz .wz-sk{background:none;color:#7a6248;font-weight:500!important;flex:.7!important}';

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function ensureR(cb) {
    if (window.StudioRender) return cb();
    var s = document.createElement('script'); s.src = '/studio/render.js'; s.onload = cb; s.onerror = cb; document.head.appendChild(s);
  }

  function lcGeo() {
    return new Promise(function (ok, bad) {
      if (!navigator.geolocation) { bad(2); return; }
      var fin = false, g = setTimeout(function () { if (!fin) { fin = true; bad(3); } }, 30000);
      navigator.geolocation.getCurrentPosition(async function (p) {
        if (fin) return; fin = true; clearTimeout(g);
        var la = p.coords.latitude.toFixed(6), lo = p.coords.longitude.toFixed(6), R = { map: 'https://www.google.com/maps?q=' + la + ',' + lo, street: '', city: '', state: '', pin: '' };
        try { var r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=' + la + '&lon=' + lo); if (r.ok) { var j = await r.json(), a = j.address || {};
          R.city = a.city || a.town || a.municipality || a.village || a.county || a.state_district || ''; R.state = a.state || ''; R.pin = a.postcode || '';
          R.street = [a.house_number, a.road, a.neighbourhood || a.suburb || a.quarter, a.village || a.hamlet].filter(Boolean).join(', ');
          if (!R.street && j.display_name) R.street = j.display_name.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x && x !== R.city && x !== R.state && x !== R.pin && x !== 'India' && !/^\d{6}$/.test(x); }).slice(0, 3).join(', ');
        } } catch (e) { }
        if (!R.city || !R.pin) { try { var r2 = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=' + la + '&longitude=' + lo); if (r2.ok) { var j2 = await r2.json(); R.city = R.city || j2.city || j2.locality || ''; R.state = R.state || j2.principalSubdivision || ''; R.pin = R.pin || j2.postcode || ''; R.street = R.street || j2.locality || ''; } } catch (e) { } }
        R.pin = String(R.pin || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(R.pin)) R.pin = '';
        ok(R);
      }, function (e) { if (fin) return; fin = true; clearTimeout(g); bad(e && e.code); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
    });
  }
  var IND_OPTS = [['','— चुनें —'],['retail','रिटेल / जनरल स्टोर'],['grocery','किराना / राशन'],['food','रेस्टोरेंट / खाना / कैटरिंग'],['sweets','मिठाई / बेकरी'],['clothing','कपड़े / गारमेंट्स'],['footwear','जूते-चप्पल'],['jewellery','ज्वेलरी / सुनार'],['electronics','इलेक्ट्रॉनिक्स / मोबाइल'],['electrical','इलेक्ट्रीशियन / बिजली'],['plumber','प्लंबर / सैनिटरी'],['carpenter','कारपेंटर / फर्नीचर'],['construction','निर्माण / ठेकेदार'],['hardware','हार्डवेयर / पेंट'],['realestate','प्रॉपर्टी / रियल एस्टेट'],['auto','ऑटो / गैराज / मैकेनिक'],['carrental','टैक्सी / कार रेंटल / ट्रैवल'],['transport','ट्रांसपोर्ट / लॉजिस्टिक्स'],['medical','डॉक्टर / क्लिनिक / अस्पताल'],['pharmacy','मेडिकल स्टोर / दवाई'],['lab','पैथोलॉजी / लैब'],['education','स्कूल / कोचिंग / ट्यूटर'],['legal','वकील / कानूनी'],['ca','सीए / अकाउंटिंग / टैक्स'],['finance','फाइनेंस / लोन / बीमा'],['it','आईटी / सॉफ्टवेयर / वेब'],['cctv','सीसीटीवी / सिक्योरिटी'],['marketing','मार्केटिंग / प्रिंटिंग / फ्लेक्स'],['photo','फोटोग्राफी / वीडियो'],['event','इवेंट / टेंट / डेकोरेशन'],['salon','सैलून / ब्यूटी पार्लर'],['fitness','जिम / फिटनेस / योग'],['agri','खेती / बीज / खाद'],['dairy','डेयरी / दूध'],['manufacture','मैन्युफैक्चरिंग / फैक्ट्री'],['recycling','रीसाइक्लिंग / कबाड़'],['hotel','होटल / गेस्ट हाउस'],['ngo','एनजीओ / सामाजिक / धार्मिक'],['govt','सरकारी / राजनीति'],['freelance','फ्रीलांसर / सलाहकार'],['other','अन्य']];
  function stepsFor(type, occ, R, site, quick) {
    var O = (R && R.OCCASIONS && R.OCCASIONS[occ]) || {}, L = O.labels || {}, hide = O.hide || [];
    if (type === 'invitation') {
      var s = [];
      s.push({ k: 'bride', q: (L.bride || _t('दुल्हन का नाम')) + _t(' क्या है?'), h: _t('जैसे: प्रिया'), t: 'text', req: 1 });
      if (hide.indexOf('groom') < 0) s.push({ k: 'groom', q: (L.groom || _t('दूल्हे का नाम')) + _t(' क्या है?'), h: _t('जैसे: राहुल'), t: 'text', req: 1 });
      s.push({ k: 'date', q: _t('कार्यक्रम की तारीख?'), h: _t('कैलेंडर से चुनें'), t: 'date', skip: 1 });
      s.push({ k: 'venue', q: _t('स्थल का नाम?'), h: _t('जैसे: शुभ लॉन, सहारनपुर'), t: 'text', skip: 1 });
      s.push({ k: 'c1_phone', q: _t('संपर्क के लिए मोबाइल नंबर?'), h: _t('10 अंक'), t: 'tel', skip: 1 });
      return s;
    }
    // 24 Dec 2026 (John): "Naya user jab Card banata hai to us se puri details lo" - a new card asks every card detail, each one required
    // (mini website / portfolio details come later from their own popup). Email is asked after login only when the account has none.
    if (quick && !site) return [
      { k: 'name', q: _t('आपका नाम क्या है?'), h: _t('जैसे: विनीत कुमार'), t: 'text', req: 1 },
      { k: 'mobile', q: _t('आपका मोबाइल नंबर?'), h: _t('10 अंक — कॉल और WhatsApp बटन इसी से बनेंगे'), t: 'tel', req: 1 },
      { k: 'business', q: _t('बिज़नेस का नाम?'), h: _t('जैसे: श्री श्याम ट्रेडर्स'), t: 'text', req: 1 },
      { k: 'designation', q: _t('आपका पद या काम?'), h: _t('जैसे: प्रोपराइटर, डॉक्टर, इलेक्ट्रीशियन'), t: 'text', req: 1 },
      { k: 'industry', q: _t('आपकी इंडस्ट्री?'), h: _t('सूची से चुनें'), t: 'select', req: 1 },
      { k: 'dealsin', q: _t('आप किस चीज़ का काम करते हैं?'), h: _t('जैसे: CCTV, सॉफ़्टवेयर, कंप्यूटर'), t: 'text', req: 1 },
      { k: 'city', q: _t('आप किस शहर में हैं?'), h: _t('जैसे: सहारनपुर'), t: 'text', req: 1 },
      { k: 'address', q: _t('बिज़नेस / ऑफ़िस का पूरा पता?'), h: _t('गली, मोहल्ला, शहर'), t: 'area', req: 1 }
    ];
    return [
      { k: 'name', q: _t('आपका नाम क्या है?'), h: _t('जैसे: विनीत कुमार'), t: 'text', req: 1 },
      { k: 'business', q: _t('बिज़नेस का नाम?'), h: _t('जैसे: श्री श्याम ट्रेडर्स'), t: 'text', skip: 1 },
      { k: 'designation', q: _t('आपका पद या काम?'), h: _t('जैसे: प्रोपराइटर, डॉक्टर, इलेक्ट्रीशियन'), t: 'text', skip: 1 },
      { k: 'industry', q: _t('आपकी इंडस्ट्री?'), h: _t('सूची से चुनें'), t: 'select', req: 1 },
      { k: 'mobile', q: _t('आपका मोबाइल नंबर?'), h: _t('10 अंक — कॉल और WhatsApp बटन इसी से बनेंगे'), t: 'tel', req: 1 },
      { k: 'city', q: _t('आप किस शहर में हैं?'), h: _t('जैसे: सहारनपुर'), t: 'text', skip: 1 },
      { k: 'address', q: _t('बिज़नेस / ऑफ़िस का पूरा पता?'), h: _t('गली, मोहल्ला, शहर'), t: 'area', skip: 1 },
      { k: 'email', q: _t('आपका ईमेल?'), h: _t('जैसे: naam@gmail.com'), t: 'text', skip: 1 },
      { k: 'dealsin', q: _t('आप किस चीज़ का काम करते हैं?'), h: _t('जैसे: CCTV, सॉफ़्टवेयर, कंप्यूटर'), t: 'text', skip: 1 },
      { k: 'about', q: _t('अपने बारे में दो लाइन लिखें'), h: _t('जैसे: 10 साल का अनुभव, भरोसे की सर्विस'), t: 'area', skip: 1, web: 1 }
    ].filter(function (q) { return !q.web || site; });
  }

  function open(o) {
    o = o || {};
    if (document.querySelector('.wz')) return;
    ensureR(function () { run(o); });
  }

  function run(o) {
    var R = window.StudioRender, mode = o.mode || 'new';
    if (!document.getElementById('wz-css')) { var st = el('style'); st.id = 'wz-css'; st.textContent = css; document.head.appendChild(st); }
    var ov = el('div', 'wz'), box = el('div'); ov.appendChild(box); document.body.appendChild(ov);
    var A = { type: o.type || '', occ: o.occ || '', site: false, fields: {} }; for (var k in (o.fields || {})) A.fields[k] = o.fields[k];
    var steps = [], i = 0, started = false;

    function close() { ov.remove(); }
    function shell(title, hint, idx, total) {
      box.textContent = '';
      var top = el('div', 'wz-st'); top.appendChild(el('span', '', total ? _t('सवाल ') + (idx + 1) + ' / ' + total : '🚀 Get Started'));
      var x = el('button', 'wz-x', '✕'); x.type = 'button'; x.onclick = close; top.appendChild(x); box.appendChild(top);
      if (total) { var b = el('div', 'wz-bar'), f = el('i'); f.style.width = Math.round((idx + 1) / total * 100) + '%'; b.appendChild(f); box.appendChild(b); }
      box.appendChild(el('h3', '', title)); if (hint) box.appendChild(el('p', 'wz-hn', hint));
    }
    function choice(label, sub, fn) { var b = el('button', 'wz-ch', label); b.type = 'button'; if (sub) b.appendChild(el('small', '', sub)); b.onclick = fn; box.appendChild(b); }

    function pickKind() {
      shell(_t('आप क्या बनाना चाहते हैं?'), _t('कुछ आसान सवालों में आपका कार्ड तैयार हो जाएगा।'));
      choice(_t('📇 डिजिटल विज़िटिंग कार्ड'), _t('कॉल, WhatsApp, लोकेशन, QR सब एक जगह'), function () { A.type = 'visiting'; if (window.lcScanCard && window.lcScanCard.can && window.lcScanCard.can()) haveCard(); else begin(); });
      choice(_t('💌 इनविटेशन कार्ड'), _t('शादी, जन्मदिन, सगाई और हर फ़ंक्शन'), function () { A.type = 'invitation'; if (window.lcScanCard && window.lcScanCard.can && window.lcScanCard.can()) haveCard(); else pickOcc(); });
      if (window.lcHowTo) { var hv = el('button', '', _t('▶️ वीडियो देखें: कार्ड कैसे बनाएँ (1 मिनट)')); hv.type = 'button'; hv.style.cssText = 'display:block;width:100%;margin:10px 0 0;min-height:0;padding:10px;border:1.5px dashed #d4141c;border-radius:12px;background:#fff;color:#d4141c;font-weight:800;font-size:14.5px'; hv.onclick = function () { window.lcHowTo(); }; box.appendChild(hv); }
    }
    function haveCard() {
      var INV = A.type === 'invitation';
      shell(_t(INV ? 'क्या आपके पास छपा हुआ इनविटेशन कार्ड है?' : 'क्या आपके पास पहले से विज़िटिंग कार्ड है?'), _t(INV ? 'कार्ड (या उसकी फ़ोटो/PDF की तस्वीर) हो तो AI नाम, तारीख, समय, स्थल सब भर देगा।' : 'काग़ज़ वाला कार्ड हो तो उसकी फ़ोटो से AI सारी जानकारी भर देगा।'));
      choice(_t('📷 हाँ, कार्ड है — फ़ोटो से भरें'), _t(INV ? 'AI नाम, तारीख, समय, स्थल अपने आप भर देगा' : 'AI नाम, मोबाइल, बिज़नेस, पता अपने आप भर देगा'), function () { close(); try { window.lcScanCard(A.type); } catch (e) { } });
      choice(_t('✍️ नहीं, ख़ुद भरूँगा'), _t(INV ? 'कुछ आसान सवाल' : '7 आसान सवाल, 1 मिनट'), function () { if (INV) pickOcc(); else begin(); });
      var b = el('div', 'wz-nv'), bk = el('button', 'wz-bk', _t('← पीछे')); bk.type = 'button'; bk.onclick = pickKind; b.appendChild(bk); box.appendChild(b);
    }
    function pickOcc() {
      var O = (R && R.OCCASIONS) || { wedding: { name: _t('विवाह') } };
      shell(_t('कौन सा कार्यक्रम है?'), '');
      Object.keys(O).forEach(function (k) { choice(_t(O[k].name), '', function () { A.occ = k; begin(); }); });
      var b = el('div', 'wz-nv'), bk = el('button', 'wz-bk', _t('← पीछे')); bk.type = 'button'; bk.onclick = pickKind; b.appendChild(bk); box.appendChild(b);
    }
    function begin() { steps = stepsFor(A.type, A.occ, R, A.site, mode === 'new'); i = 0; started = true; ask(); }

    function ask() {
      var s = steps[i]; shell(s.q, s.h, i, steps.length);
      var inp = s.t === 'area' ? el('textarea') : s.t === 'select' ? el('select') : el('input'); if (s.t === 'select') { IND_OPTS.forEach(function (o) { var op = el('option', '', _t(o[1])); op.value = o[0]; inp.appendChild(op); }); } else if (s.t !== 'area') inp.type = s.t === 'tel' ? 'tel' : s.t === 'date' ? 'date' : 'text';
      if (s.t === 'tel') { inp.inputMode = 'numeric'; inp.maxLength = 10; }
      inp.placeholder = s.t === 'date' ? '' : (s.h || ''); inp.value = A.fields[s.k] || ''; box.appendChild(inp);
      var er = el('div', 'wz-er');
      if (s.k === 'city' || s.k === 'address') {
        var gb = el('button', 'wz-sk', _t('📍 मेरी लोकेशन से अपने-आप भरें')); gb.type = 'button'; gb.style.cssText = 'display:block;width:100%;margin:8px 0 0;padding:11px;border-radius:12px;border:1.5px solid #d4141c;color:#d4141c;background:#fff;font-weight:800';
        box.appendChild(gb);
        gb.onclick = function () {
          er.textContent = ''; var old = gb.textContent; gb.disabled = true; gb.textContent = _t('⏳ लोकेशन ली जा रही है…');
          lcGeo().then(function (A2) {
            gb.disabled = false; gb.textContent = _t('📍 लोकेशन दोबारा लें');
            A.fields.maplink = A2.map; if (A2.city && !A.fields.city) A.fields.city = A2.city; if (A2.state && !A.fields.state) A.fields.state = A2.state; if (A2.pin && !A.fields.pin) A.fields.pin = A2.pin;
            if (A2.street && !A.fields.address) A.fields.address = A2.street;
            var v = s.k === 'city' ? A2.city : A2.street; if (v) inp.value = v;
            er.style.color = '#1b6b35'; er.textContent = v ? _t('✓ लोकेशन से भर गया। जाँच लें, बदल भी सकते हैं।') : _t('✓ लोकेशन जुड़ गई। पता खुद लिख दें।');
          }, function (code) {
            gb.disabled = false; gb.textContent = old; er.style.color = '';
            er.textContent = code === 1 ? _t('लोकेशन की इजाज़त नहीं मिली। फ़ोन की सेटिंग में LiveCard को लोकेशन की इजाज़त दें।') : _t('लोकेशन नहीं मिली। फ़ोन की लोकेशन (GPS) चालू करके दोबारा कोशिश करें।');
          });
        };
      }
      box.appendChild(er);
      var nv = el('div', 'wz-nv');
      var bk = el('button', 'wz-bk', _t('← पीछे')); bk.type = 'button'; bk.onclick = function () { if (i === 0) { if (mode === 'new') { A.fields = {}; pickKind(); } else close(); } else { save(); i--; ask(); } }; nv.appendChild(bk);
      var nx = el('button', 'wz-nx', i === steps.length - 1 ? _t('✅ तैयार करें') : _t('आगे →')); nx.type = 'button';
      function save() { var v = inp.value.trim(); if (s.t === 'tel') v = digits(v).slice(-10); if (v) A.fields[s.k] = v; else if (!s.skipKeep) delete A.fields[s.k]; return v; }
      nx.onclick = function () {
        var v = save();
        if (s.req && !v) { er.textContent = _t('यह जानकारी ज़रूरी है।'); return; }
        if (s.t === 'tel' && v && v.length !== 10) { er.textContent = _t('मोबाइल नंबर 10 अंकों का होना चाहिए।'); return; }
        next();
      };
      nv.appendChild(nx);
      if (s.skip) { var sk = el('button', 'wz-sk', _t('छोड़ें')); sk.type = 'button'; sk.onclick = function () { delete A.fields[s.k]; next(); }; nv.appendChild(sk); }
      box.appendChild(nv);
      inp.onkeydown = function (e) { if (e.key === 'Enter' && s.t !== 'area') { e.preventDefault(); nx.click(); } };
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, 60);
    }
    function next() { if (i < steps.length - 1) { i++; ask(); } else finish(); }

    function finish() {
      if (A.type === 'visiting' && A.fields.mobile && !A.fields.whatsapp) A.fields.whatsapp = A.fields.mobile;
      if (mode === 'fill') { close(); if (o.done) o.done(A.fields); return; }
      var tok = ''; try { tok = localStorage.getItem('lc_wz_tok') || ''; } catch (e) { }
      if (!/^[a-z0-9]{16,40}$/.test(tok)) { tok = ''; for (var q = 0; q < 24; q++) tok += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)); }
      var W = { type: A.type, occ: A.occ, site: A.site, fields: A.fields, t: Date.now(), tok: tok };
      try { localStorage.setItem(KEY, JSON.stringify(W)); localStorage.setItem('lc_wz_tok', tok); localStorage.setItem('lc_wz_tok_t', String(Date.now())); } catch (e) { }
      /* 24 Dec 2026: the answers are also kept on the server before login, so the card reaches the account even if this
         browser's storage is lost (in-app browser -> Chrome, app <-> browser, login hours later). lc_wz_claim takes it after login. */
      try { fetch('https://rxhanrtoaplwphmwpgqg.supabase.co/rest/v1/rpc/lc_wz_save', { method: 'POST', keepalive: true, headers: { apikey: 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', 'Content-Type': 'application/json' }, body: JSON.stringify({ p_tok: tok, p_d: W }) }).catch(function () { }); } catch (e) { }
      shell(_t('🎉 बहुत बढ़िया!'), _t('आपका कार्ड बन रहा है…'));
      try { window.dispatchEvent(new Event('lc-wz-done')); } catch (e) { }
      if (window.SWWZ_RUN) { close(); window.SWWZ_RUN(); } else location.href = '/studio/?wz=1';
    }

    if (mode === 'fill') {
      if (!A.type) { close(); return; }
      begin();
      // skipped questions in fill mode keep what is already filled in
    } else pickKind();
  }

  function pending() { try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && Date.now() - j.t < 6 * 3600 * 1000) return j; } catch (e) { } return null; }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { } }

  // Any element with data-wizard opens the wizard instead of following its link.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('[data-wizard]');
    if (!a) return; e.preventDefault(); open({ mode: 'new' });
  });
  window.SWWizard = { open: open, pending: pending, clear: clear };
})();
