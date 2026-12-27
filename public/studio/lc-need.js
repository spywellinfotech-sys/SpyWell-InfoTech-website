/* LiveCard: "card details" step (24 Dec 2026, John: "Naya user jab Card banata hai to us se puri details lo ...
   koi bhi user puri details nahi daal rha, sab ke card incomplete hai, admin ko pure karne padte hai").
   After login, a user whose own visiting card misses any card detail sees a full-screen step that asks only what is
   missing, one question at a time with progress, and can't be skipped (only logout). Photo: camera or gallery
   ("Profile photo ke liye camera bhi chalna chahiye"). Mini website / portfolio details are NOT asked here; on a later
   visit a popup (can be closed) invites the user to build them ("Mini Website ka data baad me bharwa sakte hai").
   Needs: DB lc_my_card_todo() (missing list, lc_card_need), StudioRender (render.js), LCQuickPub for draft cards.
   Also used by the reseller panel: LCNeed.ask(fields, opts) -> same questions for a card being made for a customer. */
(function () {
  if (window.LCNeed) return;
  var B = 'https://rxhanrtoaplwphmwpgqg.supabase.co/storage/v1/object/public/studio-assets/';
  function T(h) { try { return window.I18N && I18N.tr ? (I18N.tr(h, I18N.lang) || h) : h } catch (e) { return h } }
  function el(t, css, x) { var e = document.createElement(t); if (css) e.style.cssText = css; if (x != null) e.textContent = x; return e }
  function digits(s) { return String(s || '').replace(/\D/g, '') }
  var ORDER = ['name', 'mobile', 'business', 'designation', 'dealsin', 'city', 'address', 'email', 'pic'];
  var Q = {
    name: ['आपका नाम क्या है?', 'जैसे: विनीत कुमार', 'text', 60],
    mobile: ['आपका मोबाइल नंबर?', '10 अंक — कॉल और WhatsApp बटन इसी से बनेंगे', 'tel', 10],
    business: ['दुकान / व्यवसाय का नाम?', 'जैसे: श्री श्याम ट्रेडर्स', 'text', 80],
    designation: ['आपका पद या काम?', 'जैसे: प्रोपराइटर, डॉक्टर, इलेक्ट्रीशियन', 'text', 60],
    dealsin: ['आप किस चीज़ का काम करते हैं?', 'जैसे: CCTV, सॉफ़्टवेयर, कंप्यूटर', 'text', 160],
    city: ['आप किस शहर में हैं?', 'जैसे: सहारनपुर', 'text', 40],
    address: ['दुकान / ऑफ़िस का पूरा पता?', 'गली, मोहल्ला, शहर', 'area', 200],
    email: ['आपका ईमेल?', 'जैसे: naam@gmail.com', 'email', 100],
    pic: ['अपनी फ़ोटो या दुकान का लोगो लगाएँ', 'फ़ोटो वाला कार्ड ग्राहक ज़्यादा याद रखते हैं और भरोसा करते हैं।', 'pic', 0]
  };
  /* the same questions when a reseller makes a card for a customer */
  var CUST_Q = {
    business: ['ग्राहक की दुकान / व्यवसाय का नाम?', 'जैसे: श्री श्याम ट्रेडर्स', 'text', 80],
    designation: ['ग्राहक का पद या काम?', 'जैसे: प्रोपराइटर, डॉक्टर, इलेक्ट्रीशियन', 'text', 60],
    dealsin: ['ग्राहक किस चीज़ का काम करते हैं?', 'जैसे: CCTV, सॉफ़्टवेयर, कंप्यूटर', 'text', 160],
    city: ['ग्राहक किस शहर में हैं?', 'जैसे: सहारनपुर', 'text', 40],
    address: ['ग्राहक की दुकान / ऑफ़िस का पूरा पता?', 'गली, मोहल्ला, शहर', 'area', 200],
    pic: ['ग्राहक की फ़ोटो या दुकान का लोगो लगाएँ', 'कैमरा से अभी फ़ोटो लें या गैलरी से चुनें।', 'pic', 0]
  };
  var PRO_Q = { designation: ['आप क्या काम करते हैं / आपका पद?', 'जैसे: अकाउंटेंट, टीचर, इंजीनियर', 'text', 60] };
  function validEmail(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) }
  function validMob(v) { return /^[6-9][0-9]{9}$/.test(v) && !/^(\d)\1{9}$/.test(v) }

  /* shared full-screen stepper. keys = what to ask, F = current fields, opt.photo(file) -> Promise(url|''), opt.done(F, pic) */
  function stepper(keys, F, opt) {
    opt = opt || {};
    var ov = el('div', 'position:fixed;inset:0;z-index:2147482000;background:rgba(20,8,8,.62);display:flex;align-items:flex-end;justify-content:center;font-family:inherit');
    ov.id = opt.id || 'lc-need';
    var box = el('div', 'background:#fff;width:100%;max-width:470px;border-radius:22px 22px 0 0;padding:18px 18px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;max-height:94vh;overflow:auto');
    if (innerWidth >= 520) { ov.style.alignItems = 'center'; box.style.borderRadius = '22px' }
    ov.appendChild(box); document.body.appendChild(ov);
    var i = 0, pic = '';
    function close() { ov.remove() }
    function ask() {
      var k = keys[i], q = (opt.cust && CUST_Q[k]) || (opt.pro && PRO_Q[k]) || Q[k]; box.textContent = '';
      var top = el('div', 'display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#7a6248;font-weight:700;margin-bottom:6px');
      top.appendChild(el('span', '', (opt.head ? T(opt.head) + ' · ' : '') + T('सवाल') + ' ' + (i + 1) + ' / ' + keys.length));
      if (opt.closable) { var x = el('button', 'border:0;background:none;font-size:22px;color:#7a6248;padding:0 4px;min-height:0;width:auto;margin:0', '✕'); x.type = 'button'; x.onclick = function () { close(); opt.cancel && opt.cancel() }; top.appendChild(x) }
      box.appendChild(top);
      var bar = el('div', 'height:6px;border-radius:9px;background:#f3e3cc;overflow:hidden;margin-bottom:12px'), fl = el('i', 'display:block;height:100%;background:linear-gradient(90deg,#f59a1a,#d4141c);width:' + Math.round((i + 1) / keys.length * 100) + '%');
      bar.appendChild(fl); box.appendChild(bar);
      if (i === 0 && opt.intro) box.appendChild(el('div', 'background:#fff4e0;color:#7a0a10;border-radius:12px;padding:10px 12px;font-size:14px;font-weight:700;margin-bottom:10px;line-height:1.45', T(opt.intro)));
      box.appendChild(el('h3', 'margin:4px 0 4px;font-size:20px;color:#7a0a10;line-height:1.3', T(q[0])));
      box.appendChild(el('p', 'font-size:13px;color:#7a6248;margin:0 0 12px;line-height:1.5', T(q[1])));
      var er = el('div', 'color:#c0182a;font-size:13px;min-height:16px;margin-top:6px');
      var inp = null;
      if (q[2] === 'pic') {
        var th = el('div', 'width:120px;height:120px;border-radius:50%;margin:4px auto 12px;background:#f1e8e7 center/cover no-repeat;border:2px dashed #e0b9bb;display:flex;align-items:center;justify-content:center;font-size:40px;color:#c9a3a5', '👤');
        if (pic) { th.style.backgroundImage = 'url("' + pic + '")'; th.textContent = '' }
        box.appendChild(th);
        var row = el('div', 'display:flex;gap:8px');
        function picker(label, cam) {
          var b = el('button', 'flex:1;margin:0;padding:13px 6px;border-radius:14px;border:1.5px solid #d4141c;background:' + (cam ? '#d4141c;color:#fff' : '#fff;color:#d4141c') + ';font-weight:800;font-size:15px;min-height:0', T(label)); b.type = 'button';
          var fi = el('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.style.display = 'none'; if (cam) fi.setAttribute('capture', 'user');
          b.onclick = function () { er.textContent = ''; fi.value = ''; fi.click() };
          fi.onchange = async function () {
            var f = fi.files && fi.files[0]; if (!f) return;
            b.disabled = true; var old = b.textContent; b.textContent = '⏳ ' + T('लग रही है…');
            var u = ''; try { u = await opt.photo(f) } catch (e) { u = '' }
            b.disabled = false; b.textContent = old;
            if (!u) { er.textContent = T('फ़ोटो नहीं लग पाई। दोबारा कोशिश करें।'); return }
            pic = u; th.style.backgroundImage = 'url("' + u + '")'; th.textContent = ''; th.style.border = '2px solid #e0b9bb';
          };
          row.appendChild(b); box.appendChild(fi);
        }
        picker('📷 कैमरा से फ़ोटो', true); picker('🖼️ गैलरी से चुनें', false);
        box.appendChild(row);
      } else {
        inp = q[2] === 'area' ? el('textarea', 'min-height:84px') : el('input');
        if (q[2] !== 'area') inp.type = q[2] === 'tel' ? 'tel' : q[2] === 'email' ? 'email' : 'text';
        if (q[2] === 'tel') { inp.inputMode = 'numeric'; inp.maxLength = 10 } else if (q[3]) inp.maxLength = q[3];
        inp.style.cssText += ';width:100%;box-sizing:border-box;font-size:17px;padding:13px;border:1.5px solid #e5cfa8;border-radius:12px;outline:0;background:#fffdf8';
        inp.placeholder = T(q[1]); inp.value = F[k] || ''; box.appendChild(inp);
        if ((k === 'city' || k === 'address') && navigator.geolocation && !opt.cust) {
          var gb = el('button', 'display:block;width:100%;margin:8px 0 0;padding:11px;border-radius:12px;border:1.5px solid #d4141c;color:#d4141c;background:#fff;font-weight:800;min-height:0', T('📍 मेरी लोकेशन से अपने-आप भरें')); gb.type = 'button';
          gb.onclick = function () {
            gb.disabled = true; gb.textContent = T('⏳ लोकेशन ली जा रही है…');
            navigator.geolocation.getCurrentPosition(async function (p) {
              var la = p.coords.latitude.toFixed(6), lo = p.coords.longitude.toFixed(6); F.maplink = 'https://www.google.com/maps?q=' + la + ',' + lo;
              try { var r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=' + la + '&lon=' + lo); var j = await r.json(), a = j.address || {};
                var city = a.city || a.town || a.municipality || a.village || a.county || a.state_district || '';
                if (a.state && !F.state) F.state = a.state; if (a.postcode && /^\d{6}$/.test(String(a.postcode).replace(/\s/g, '')) && !F.pin) F.pin = String(a.postcode).replace(/\s/g, '');
                var street = [a.house_number, a.road, a.neighbourhood || a.suburb || a.quarter, a.village || a.hamlet].filter(Boolean).join(', ');
                var v = k === 'city' ? city : street; if (v) inp.value = v; if (k === 'city' && street && !F.address) F.address = street;
              } catch (e) { }
              gb.disabled = false; gb.textContent = T('📍 लोकेशन दोबारा लें');
            }, function () { gb.disabled = false; gb.textContent = T('📍 मेरी लोकेशन से अपने-आप भरें'); er.textContent = T('लोकेशन नहीं मिली। खुद लिख दें।') }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
          };
          box.appendChild(gb);
        }
      }
      box.appendChild(er);
      var nv = el('div', 'display:flex;gap:8px;margin-top:12px');
      if (i > 0) { var bk = el('button', 'flex:.6;margin:0;padding:14px;border-radius:99px;border:0;background:#fff4e0;color:#7a0a10;font-weight:800;font-size:16px;min-height:0', T('← पीछे')); bk.type = 'button'; bk.onclick = function () { save(); i--; ask() }; nv.appendChild(bk) }
      var nx = el('button', 'flex:1;margin:0;padding:14px;border-radius:99px;border:0;background:linear-gradient(120deg,#f59a1a,#d4141c);color:#fff;font-weight:800;font-size:16px;min-height:0', T(i === keys.length - 1 ? '✅ कार्ड पूरा करें' : 'आगे →')); nx.type = 'button';
      function save() { if (!inp) return ''; var v = inp.value.trim(); if (q[2] === 'tel') v = digits(v).slice(-10); if (v) F[k] = v; return v }
      nx.onclick = async function () {
        if (q[2] === 'pic') { if (!pic) { er.textContent = T('फ़ोटो लगाना ज़रूरी है — कैमरा से लें या गैलरी से चुनें।'); return } }
        else {
          var v = save();
          if (!v) { er.textContent = T('यह जानकारी ज़रूरी है।'); return }
          if (q[2] === 'tel' && !validMob(v)) { er.textContent = T('सही 10 अंकों का मोबाइल नंबर लिखें।'); return }
          if (q[2] === 'email' && !validEmail(v)) { er.textContent = T('सही ईमेल लिखें, जैसे naam@gmail.com'); return }
        }
        if (i < keys.length - 1) { i++; ask(); return }
        nx.disabled = true; nx.textContent = '⏳ ' + T('सेव हो रहा है…');
        var ok = false; try { ok = await opt.done(F, pic) } catch (e) { ok = false }
        if (ok === false) { nx.disabled = false; nx.textContent = T('✅ कार्ड पूरा करें'); er.textContent = T('सेव नहीं हुआ। इंटरनेट देखकर दोबारा दबाएँ।'); return }
        close();
      };
      nv.appendChild(nx); box.appendChild(nv);
      if (opt.logout) { var lo2 = el('button', 'display:block;margin:14px auto 0;border:0;background:none;color:#888;font-size:12.5px;text-decoration:underline;min-height:0;width:auto;padding:4px', T('लॉगआउट करें')); lo2.type = 'button'; lo2.onclick = opt.logout; box.appendChild(lo2) }
      if (inp) { inp.onkeydown = function (e) { if (e.key === 'Enter' && q[2] !== 'area') { e.preventDefault(); nx.click() } }; setTimeout(function () { try { inp.focus() } catch (e) { } }, 60) }
      try { I18N.apply && I18N.apply(box) } catch (e) { }
    }
    ask();
    return { close: close };
  }

  /* square photo, max 720 px, JPEG */
  function squareJpeg(file) {
    return new Promise(function (ok) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(im.naturalWidth, im.naturalHeight), n = Math.min(720, s), c = document.createElement('canvas'); c.width = c.height = n;
        c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, n, n);
        URL.revokeObjectURL(u); c.toBlob(function (b) { ok(b) }, 'image/jpeg', 0.86);
      };
      im.onerror = function () { URL.revokeObjectURL(u); ok(null) }; im.src = u;
    });
  }
  async function upload(sb, uid, did, file) {
    var b = await squareJpeg(file); if (!b) return '';
    var path = uid + '/' + did + '/photo-' + Date.now() + '.jpg';
    var up = await sb.storage.from('studio-assets').upload(path, b, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
    if (up.error) return '';
    try { await sb.from('studio_assets').insert({ user_id: uid, design_id: did, path: path, mime: 'image/jpeg', size_bytes: b.size }) } catch (e) { }
    return ((window.StudioRender && StudioRender.BUCKET) || B) + path;
  }
  function busyUi() { return !!(document.querySelector('.wz') || document.getElementById('lc-mobgate') || document.getElementById('pc-ov') || document.getElementById('lc-need') || document.getElementById('lc-mw')) }
  async function waitFree(n) { for (var t = 0; t < (n || 240) && busyUi(); t++) await new Promise(function (r) { setTimeout(r, 1000) }) }

  /* the logged-in user's own card */
  async function need(sb, user) {
    if (window.__lcNeedOn || !sb || !user) return; window.__lcNeedOn = true;
    try {
      if (window.__lcAdm === true) return;
      /* 24 Dec 2026 (John: "Mere account se Popup hata do"): owner / admin / test accounts get no popup from here */
      try { var ex = await sb.rpc('lc_popup_exempt_me'); if (ex && ex.data === true) return; } catch (e) { }
      var r = await sb.rpc('lc_my_card_todo'); if (r.error || !Array.isArray(r.data)) return;
      /* 24 Dec 2026: a new account that never made a card (Google login straight from the app, no questions before) gets the same
         required questions, and the card is made from them (LC9999878 joined with 0 cards) */
      if (!r.data.length) { var cn = await sb.from('studio_designs').select('id', { count: 'exact', head: true }).eq('user_id', user.id); if (cn.error || cn.count > 0) return; /* 27 Dec 2026: someone who logged in only to save a scanned card is not forced to make a card for 24 h (lc_need_wait, set by the save-on-login step) */ try { if ((+localStorage.getItem('lc_need_wait') || 0) > Date.now()) { window.__lcNeedOn = false; return; } } catch (e) { } await waitFree(); return await create(sb, user); }
      var L = r.data, c = L.filter(function (x) { return x.missing && x.missing.length })[0];
      if (!c) { window.__lcNeedOn = false; return mini(sb, user, L[0]) }
      await waitFree();
      var d = await sb.from('studio_designs').select('id,status,content_json').eq('id', c.id).maybeSingle(); if (!d.data) return;
      var cj = d.data.content_json || {}, F = Object.assign({}, cj.fields || {});
      var miss = ORDER.filter(function (k) { return c.missing.indexOf(k) >= 0 });
      if (miss.indexOf('email') >= 0 && user.email && validEmail(user.email)) { F.email = user.email; miss = miss.filter(function (k) { return k !== 'email' }) }
      if (!F.name) { var m = user.user_metadata || {}; if (m.full_name || m.name) F.name = String(m.full_name || m.name).slice(0, 60) }
      if (!miss.length) { await saveCard(sb, user, c.id, F, ''); return }
      var tot = ORDER.length, have = tot - miss.length, pct = Math.round(have / tot * 100);
      stepper(miss, F, {
        pro: c.kind === 'portfolio' || c.kind === 'student',
        intro: '🪪 आपका कार्ड अभी ' + pct + '% पूरा है। ' + miss.length + ' आसान सवालों में इसे पूरा करें, फिर ग्राहक आपको सही से पहचान पाएँगे।',
        photo: function (f) { return upload(sb, user.id, c.id, f) },
        done: function (F2, pic) { return saveCard(sb, user, c.id, F2, pic) },
        logout: async function () { try { await sb.auth.signOut() } catch (e) { } location.reload() }
      });
      try { window.lcHit && lcHit('/studio/#need-open') } catch (e) { }
    } finally { if (!document.getElementById('lc-need')) window.__lcNeedOn = false; else watchDone() }
  }
  async function create(sb, user) {
    if (document.getElementById('lc-need')) return;
    var p = await sb.from('studio_profiles').select('full_name,phone').eq('id', user.id).maybeSingle(), pd = p.data || {}, m = user.user_metadata || {};
    var F = { name: String(pd.full_name || m.full_name || m.name || '').slice(0, 60), mobile: /^[6-9]\d{9}$/.test(pd.phone || '') ? pd.phone : '', email: validEmail(user.email || '') ? user.email : '' };
    var keys = ORDER.filter(function (k) { return k === 'pic' || !(k === 'mobile' ? validMob(F.mobile) : k === 'email' ? validEmail(F.email) : String(F[k] || '').trim()) });
    if (keys.indexOf('name') < 0) keys.unshift('name');   // let them check the name Google gave
    stepper(keys, F, {
      intro: '🪪 अपना फ़्री डिजिटल विज़िटिंग कार्ड बनाएँ। ' + keys.length + ' आसान सवाल, 1 मिनट।',
      photo: function (f) { return upload(sb, user.id, 'new', f) },
      done: async function (F2, pic) {
        var t = await sb.from('studio_templates').select('id').eq('active', true).eq('product_type', 'visiting').order('sort', { ascending: true }).limit(1);
        var tid = t.data && t.data[0] && t.data[0].id; if (!tid) return false;
        var f2 = Object.assign({}, F2); if (f2.mobile && !f2.whatsapp) f2.whatsapp = f2.mobile;
        var cj = { fields: f2, images: {} }; if (pic) cj.images.photo = { url: pic, size: 0, pos: 50 };
        var ttl; try { ttl = StudioRender.title('visiting', cj) } catch (e) { ttl = f2.name || 'विज़िटिंग कार्ड' }
        var ins = await sb.from('studio_designs').insert({ user_id: user.id, template_id: tid, product_type: 'visiting', title: String(ttl).slice(0, 120), content_json: cj }).select('id').single();
        if (ins.error || !ins.data) return false;
        try { var up = {}; if (!pd.full_name && f2.name) up.full_name = f2.name.slice(0, 80); if (!/^[6-9]\d{9}$/.test(pd.phone || '') && f2.mobile) up.phone = f2.mobile; if (Object.keys(up).length) await sb.from('studio_profiles').update(up).eq('id', user.id) } catch (e) { }
        try { window.lcHit && lcHit('/studio/#need-made') } catch (e) { }
        try { localStorage.setItem('lc_mw_after_' + ins.data.id, String(Date.now())) } catch (e) { }
        var ok = false; try { if (window.LCQuickPub) { var q = await LCQuickPub.publish(sb, ins.data.id); if (q && q.ok) { LCQuickPub.sheet(q); ok = true } } } catch (e) { }
        if (!ok) { try { window.lcToast ? lcToast(T('🎉 आपका कार्ड बन गया!')) : alert(T('🎉 आपका कार्ड बन गया!')) } catch (e) { } }
        try { window.loadList && loadList() } catch (e) { } try { window.pfLoad && pfLoad() } catch (e) { }
        return true;
      },
      logout: async function () { try { await sb.auth.signOut() } catch (e) { } location.reload() }
    });
    try { window.lcHit && lcHit('/studio/#need-new') } catch (e) { }
  }
  function watchDone() { var t = setInterval(function () { if (!document.getElementById('lc-need')) { clearInterval(t); window.__lcNeedOn = false } }, 1000) }
  async function saveCard(sb, user, id, F, pic) {
    var cur = await sb.from('studio_designs').select('content_json,status').eq('id', id).maybeSingle(); if (cur.error || !cur.data) return false;
    var cj = cur.data.content_json || {}; cj.fields = Object.assign({}, cj.fields || {}, F);
    if (cj.fields.mobile && !cj.fields.whatsapp) cj.fields.whatsapp = cj.fields.mobile;
    if (pic) { cj.images = (cj.images && typeof cj.images === 'object') ? cj.images : {}; var sz = 0; try { var IM = (StudioRender.IMAGES || {}).visiting || []; IM.forEach(function (d) { if (d[0] === 'photo') sz = d[2] || 0 }) } catch (e) { } cj.images.photo = { url: pic, size: sz, pos: 50 } }
    var ttl; try { ttl = StudioRender.title('visiting', cj) } catch (e) { ttl = cj.fields.name || cj.fields.business || 'विज़िटिंग कार्ड' }
    var w = await sb.from('studio_designs').update({ content_json: cj, title: String(ttl).slice(0, 120) }).eq('id', id).select('id');
    if (w.error || !w.data || !w.data.length) return false;
    try { var p = await sb.from('studio_profiles').select('full_name,phone').eq('id', user.id).maybeSingle(); var pd = p.data || {}, up = {}; if (!pd.full_name && F.name) up.full_name = F.name.slice(0, 80); if (!/^[6-9]\d{9}$/.test(pd.phone || '') && F.mobile) up.phone = F.mobile; if (Object.keys(up).length) await sb.from('studio_profiles').update(up).eq('id', user.id) } catch (e) { }
    try { window.lcHit && lcHit('/studio/#need-done') } catch (e) { }
    var pubd = false;
    if (cur.data.status !== 'published' && window.LCQuickPub) { try { var q = await LCQuickPub.publish(sb, id); if (q && q.ok) { LCQuickPub.sheet(q); pubd = true } } catch (e) { } }
    if (!pubd) { try { window.lcToast ? lcToast(T('🎉 आपका कार्ड 100% पूरा हो गया!')) : alert(T('🎉 आपका कार्ड 100% पूरा हो गया!')) } catch (e) { } }
    try { window.loadList && loadList() } catch (e) { } try { window.pfLoad && pfLoad() } catch (e) { }
    try { localStorage.setItem('lc_mw_after_' + id, String(Date.now())) } catch (e) { }
    return true;
  }

  /* saves fields + photo into any card the signed-in user may edit (reseller's customer card); no profile change, no publish */
  async function fillCard(sb, id, F, pic) {
    var cur = await sb.from('studio_designs').select('content_json').eq('id', id).maybeSingle(); if (cur.error || !cur.data) return false;
    var cj = cur.data.content_json || {}; cj.fields = Object.assign({}, cj.fields || {}, F);
    if (cj.fields.mobile && !cj.fields.whatsapp) cj.fields.whatsapp = cj.fields.mobile;
    if (pic) { cj.images = (cj.images && typeof cj.images === 'object') ? cj.images : {}; cj.images.photo = { url: pic, size: 0, pos: 50 } }
    var ttl; try { ttl = StudioRender.title('visiting', cj) } catch (e) { ttl = cj.fields.name || 'विज़िटिंग कार्ड' }
    var w = await sb.from('studio_designs').update({ content_json: cj, title: String(ttl).slice(0, 120) }).eq('id', id).select('id');
    return !(w.error || !w.data || !w.data.length);
  }

  /* mini website / portfolio invite on a later visit (can be closed; asked again after 3 days) */
  async function mini(sb, user, c) {
    try {
      if (!c || (c.site && c.about)) return;
      var k = 'lc_mw_snooze_' + c.id, sn = +localStorage.getItem(k) || 0; if (Date.now() - sn < 3 * 864e5) return;
      var made = Date.parse(c.created_at || '') || 0, fin = +localStorage.getItem('lc_mw_after_' + c.id) || 0;
      if (Date.now() - made < 60 * 60e3 || (fin && Date.now() - fin < 60 * 60e3)) return; // not in the visit the card was made / completed
      await waitFree(60); if (busyUi()) return;
      var pro = c.kind === 'portfolio' || c.kind === 'student', PN = pro ? 'पोर्टफ़ोलियो पेज' : 'मिनी वेबसाइट';
      var ov = el('div', 'position:fixed;inset:0;z-index:2147481000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center'); ov.id = 'lc-mw';
      var b = el('div', 'background:#fff;width:100%;max-width:470px;border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));box-sizing:border-box;text-align:center'); ov.appendChild(b);
      if (innerWidth >= 520) { ov.style.alignItems = 'center'; b.style.borderRadius = '22px' }
      b.appendChild(el('div', 'font-size:44px;line-height:1', pro ? '💼' : '🌐'));
      b.appendChild(el('h3', 'margin:8px 0 6px;font-size:20px;color:#7a0a10', T('अब अपनी ' + PN + ' बनाएँ')));
      b.appendChild(el('p', 'margin:0 0 14px;font-size:14px;color:#555;line-height:1.5', T(pro ? 'अपना काम, अनुभव, पढ़ाई और फ़ोटो एक पेज पर। कार्ड पर इसका बटन आ जाएगा।' : 'अपनी दुकान के बारे में, सेवाएँ, फ़ोटो गैलरी और खुलने का समय एक पेज पर। कार्ड पर इसका बटन आ जाएगा।')));
      var go = el('button', 'display:block;width:100%;margin:0;padding:14px;border:0;border-radius:99px;background:linear-gradient(120deg,#f59a1a,#d4141c);color:#fff;font-weight:800;font-size:16px;min-height:0', T('✨ ' + PN + ' बनाएँ')); go.type = 'button';
      go.onclick = async function () {
        go.disabled = true; try { localStorage.setItem(k, String(Date.now())) } catch (e) { } try { window.lcHit && lcHit('/studio/#mw-go') } catch (e) { }
        try { var q = await sb.from('studio_designs').select('content_json').eq('id', c.id).maybeSingle(); var cj = (q.data && q.data.content_json) || {}; cj.style = (cj.style && typeof cj.style === 'object') ? cj.style : {}; if (cj.style.site !== true) { cj.style.site = true; await sb.from('studio_designs').update({ content_json: cj }).eq('id', c.id) } } catch (e) { }
        location.href = '/studio/webeditor/?v=20261129&id=' + c.id + '&tab=info';
      };
      b.appendChild(go);
      var lt = el('button', 'display:block;width:100%;margin:8px 0 0;padding:10px;border:0;background:none;color:#777;font-size:14px;min-height:0', T('बाद में')); lt.type = 'button';
      lt.onclick = function () { try { localStorage.setItem(k, String(Date.now())) } catch (e) { } ov.remove() };
      b.appendChild(lt); ov.onclick = function (e) { if (e.target === ov) lt.click() };
      document.body.appendChild(ov); try { I18N.apply && I18N.apply(b) } catch (e) { }
      try { window.lcHit && lcHit('/studio/#mw-ask') } catch (e) { }
    } catch (e) { }
  }

  window.lcNeed = need;
  window.LCNeed = { need: need, mini: mini, stepper: stepper, upload: upload, fill: fillCard, ORDER: ORDER, validEmail: validEmail, validMob: validMob };
})();
