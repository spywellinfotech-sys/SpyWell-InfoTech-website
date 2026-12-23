/* LiveCard NFC writing (22 Dec 2026, John: "Vahin nfc card writing ho", "Nfc writing ka option user app me bana do",
   "Nfc card read only banega").
   LCNfc.can()                    -> true in the LiveCard Android app (native bridge) or Android Chrome (Web NFC)
   LCNfc.write(url, msg, done)    -> writes the link to the tag; msg(text) shows progress, done(ok, uid) at the end
   LCNfc.lock(url, msg, done)     -> reads the tag back (must hold exactly url), then makes it read-only for ever (app 1.0.140+ / Chrome)
   LCNfc.flow(box, getUrl, done)  -> write -> confirm -> lock, drawn into box. getUrl() returns the card's permanent /n/ link.
   On the studio home (app/web) it also adds a quiet "NFC कार्ड पर लिखें" row for the user's own published card. */
(function () {
  if (window.LCNfc) return;
  var NM = { ok: '✅ NFC कार्ड पर लिख दिया और पढ़कर जाँच लिया।', nonfc: 'इस फ़ोन में NFC नहीं है।', off: 'फ़ोन की Settings में NFC चालू करें।', readonly: 'यह NFC कार्ड लॉक है, इस पर नहीं लिखा जा सकता।',
    small: 'इस NFC कार्ड की मेमोरी कम है।', verify: 'लिखा गया पर जाँच में मेल नहीं खाया, दोबारा लिखें।', error: 'नहीं लिखा गया। कार्ड को फ़ोन के पीछे बीच में रखें और दोबारा कोशिश करें।' };
  function native() { var N = window.ViNative; return !!(N && N.writeNfc); }
  function can() { return native() || ('NDEFReader' in window); }
  function write(url, msg, done) {
    msg = msg || function () { }; done = done || function () { };
    var N = window.ViNative;
    if (native()) {
      var st = ''; try { st = N.nfcState ? N.nfcState() : ''; } catch (e) { }
      if (st === 'none') { msg(NM.nonfc); done(false); return; }
      if (st === 'off') { msg(NM.off); done(false); return; }
      var fin = false;
      function end(ok, code, uid) { if (fin) return; fin = true; window.__nfcW = null; window.__vcNfc = null; msg(ok ? NM.ok : (NM[code] || NM.error)); done(ok, uid || ''); }
      window.__nfcW = function (res) { var j = {}; try { j = JSON.parse(res); } catch (e) { j = { ok: false, err: 'error' }; } end(!!j.ok, j.err, j.uid); };
      window.__vcNfc = function (r) { setTimeout(function () { end(r === 'ok', r, ''); }, 60); };
      var ok = false; try { ok = N.writeNfc(url); } catch (e) { }
      if (ok === false) { fin = true; msg('NFC शुरू नहीं हो पाया।'); done(false); return; }
      msg('📲 अब NFC कार्ड को फ़ोन के पीछे बीच में लगाकर रखें…');
      return;
    }
    if ('NDEFReader' in window) {
      msg('📲 अब NFC कार्ड को फ़ोन के पीछे बीच में लगाकर रखें…');
      try { new NDEFReader().write({ records: [{ recordType: 'url', data: url }] }).then(function () { msg(NM.ok); done(true, ''); }, function (e) { msg(/NotAllowed/i.test(String(e && e.name)) ? 'NFC की इजाज़त नहीं मिली। दोबारा दबाकर Allow करें।' : NM.error); done(false); }); }
      catch (e) { msg(NM.error); done(false); }
      return;
    }
    msg('इस फ़ोन/ब्राउज़र से NFC नहीं लिखा जा सकता। LiveCard ऐप या Android फ़ोन में Chrome से यह पेज खोलें। या "NFC Tools" ऐप में Write → URL → यह लिंक डालें: ' + url);
    done(false);
  }
  var LM = { locked: '🔒 कार्ड लॉक हो गया। अब इस पर कोई कुछ नहीं बदल सकेगा।', already: '🔒 यह कार्ड पहले से लॉक है और इसमें सही लिंक है।', mismatch: 'इस कार्ड में यह लिंक नहीं है। पहले लिखें, फिर उसी कार्ड को लॉक करें।',
    empty: 'कार्ड खाली है। पहले लिखें, फिर लॉक करें।', cantlock: 'यह NFC कार्ड लॉक नहीं हो सकता (चिप में यह सुविधा नहीं)।', unsupported: 'यह NFC कार्ड इस तरह लॉक नहीं होता।', error: 'लॉक नहीं हुआ। कार्ड को फ़ोन के पीछे बीच में रखें और दोबारा कोशिश करें।' };
  function canLock() { var N = window.ViNative; return !!(N && N.lockNfc) || (('NDEFReader' in window) && !(N && N.writeNfc) && typeof NDEFReader.prototype.makeReadOnly === 'function'); }
  function lock(url, msg, done) {
    msg = msg || function () { }; done = done || function () { };
    var N = window.ViNative;
    if (N && N.lockNfc) {
      var fin = false;
      window.__nfcL = function (res) { if (fin) return; fin = true; window.__nfcL = null; var j = {}; try { j = JSON.parse(res); } catch (e) { j = { ok: false, err: 'error' }; } msg(LM[j.err] || LM.error); done(!!j.ok, j.uid || ''); };
      var ok = false; try { ok = N.lockNfc(url); } catch (e) { }
      if (ok === false) { fin = true; msg('NFC शुरू नहीं हो पाया। फ़ोन का NFC चालू करें।'); done(false); return; }
      msg('🔒 वही NFC कार्ड फिर से फ़ोन के पीछे लगाएँ…'); return;
    }
    if (N && N.writeNfc) { msg('लॉक करने के लिए LiveCard ऐप अपडेट करें (1.0.140 या नया)।'); done(false); return; }
    if ('NDEFReader' in window && typeof NDEFReader.prototype.makeReadOnly === 'function') {
      var rd = new NDEFReader(), ac = new AbortController(), busy = false;
      msg('🔒 वही NFC कार्ड फिर से फ़ोन के पीछे लगाएँ…');
      rd.onreading = function (ev) {
        if (busy) return; busy = true;
        var got = ''; try { var r = ev.message.records[0]; if (r && r.recordType === 'url') got = new TextDecoder().decode(r.data); } catch (e) { }
        if (got !== url) { ac.abort(); msg(got ? LM.mismatch : LM.empty); done(false); return; }
        rd.makeReadOnly().then(function () { ac.abort(); msg(LM.locked); done(true, ev.serialNumber || ''); }, function () { ac.abort(); msg(LM.cantlock); done(false); });
      };
      rd.scan({ signal: ac.signal }).catch(function () { msg(LM.error); done(false); });
      return;
    }
    msg('इस फ़ोन/ब्राउज़र से NFC लॉक नहीं हो सकता। LiveCard ऐप (1.0.140+) या Android Chrome से खोलें।'); done(false);
  }
  /* write -> read back -> confirm -> lock, inside box */
  function flow(box, getUrl, done, opt) {
    opt = opt || {}; done = done || function () { };
    box.textContent = '';
    var m = document.createElement('div'); m.style.cssText = 'font-size:14px;margin:8px 0;min-height:20px;font-weight:600;color:#4c1d95';
    function btn(t, bg, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'width:100%;border:0;border-radius:12px;padding:12px;font-weight:800;font-size:15px;color:#fff;margin-top:8px;background:' + bg; b.onclick = fn; return b; }
    var url = '';
    var wb = btn(opt.again ? '📶 फिर से लिखें' : '📶 NFC पर लिखें', 'linear-gradient(135deg,#7c3aed,#5b21b6)', async function () {
      wb.disabled = true; m.textContent = '⏳…';
      try { url = await getUrl(); } catch (e) { url = ''; }
      if (!url) { m.textContent = 'कार्ड का स्थायी लिंक नहीं मिला, दोबारा कोशिश करें।'; wb.disabled = false; return; }
      write(url, function (t) { m.textContent = t; }, function (ok, uid) {
        wb.disabled = false; if (!ok) return; done({ written: true, locked: false, uid: uid, url: url });
        if (!canLock()) { var n = document.createElement('div'); n.className = 'k'; n.style.cssText = 'font-size:13px;color:#6b7280'; n.textContent = 'कार्ड लॉक करने के लिए LiveCard ऐप 1.0.140+ या Android Chrome चाहिए।'; box.appendChild(n); return; }
        var cf = document.createElement('div'); cf.style.cssText = 'background:#fff7ed;border:1.5px solid #fdba74;border-radius:12px;padding:10px;margin-top:8px;font-size:14px';
        cf.innerHTML = '<b>🔒 कार्ड लॉक करें?</b><div style="margin-top:4px">कार्ड हमेशा के लिए लॉक होगा, बाद में बदला नहीं जा सकेगा। इसमें स्थायी लिंक है, कार्ड की जानकारी बदलने पर भी यही चलेगा।</div>';
        var lb = btn('🔒 हाँ, हमेशा के लिए लॉक करें', 'linear-gradient(135deg,#ea580c,#c2410c)', function () {
          lb.disabled = true; lock(url, function (t) { m.textContent = t; }, function (ok2, uid2) { lb.disabled = false; if (ok2) { cf.remove(); done({ written: true, locked: true, uid: uid2 || uid, url: url }); } });
        });
        var nb = document.createElement('button'); nb.type = 'button'; nb.textContent = 'अभी नहीं'; nb.style.cssText = 'width:100%;border:0;background:none;color:#6b7280;padding:8px;font-size:14px'; nb.onclick = function () { cf.remove(); };
        cf.appendChild(lb); cf.appendChild(nb); box.appendChild(cf);
      });
    });
    box.appendChild(wb); box.appendChild(m);
  }
  window.LCNfc = { can: can, write: write, lock: lock, canLock: canLock, flow: flow };

  /* ---- user's own card: quiet row on the studio home ---- */
  if (!/^\/studio(\/|\/app\/|\/apphome\/)?(index\.html)?$/.test(location.pathname)) return;
  // printer who logged in from the printer panel goes back there
  try { var bk = localStorage.getItem('lc_pr_back'); if (bk && /^\/studio\/printer\//.test(bk)) { var k0 = Object.keys(localStorage).some(function (k) { return k === 'spywell-studio-auth' && /access_token/.test(localStorage.getItem(k) || ''); }); if (k0) { localStorage.removeItem('lc_pr_back'); location.replace(bk); return; } } } catch (e) { }
  if (!can()) return;
  var ID = 'lc-nfcw-row', CARDS = null, SB = null;
  function sheet() {
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,sans-serif';
    var b = document.createElement('div'); b.style.cssText = 'background:#fff;width:100%;max-width:520px;border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));color:#1f2430';
    ov.appendChild(b); ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    b.innerHTML = '<b style="font-size:18px">📲 NFC कार्ड पर अपना LiveCard लिखें</b><div style="font-size:13.5px;color:#6b7280;margin:6px 0 10px">NFC कार्ड पर आपके कार्ड का स्थायी लिंक लिखा जाएगा। फिर कोई भी फ़ोन कार्ड से छुआते ही आपका LiveCard खुलेगा। लिखने के बाद कार्ड हमेशा के लिए लॉक भी कर सकते हैं।</div>';
    // LiveCard-styled card picker (photo + name); one card -> shown as the chosen card, no list
    var pick = CARDS[0].slug, list = document.createElement('div'); list.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:10px;max-height:40vh;overflow:auto';
    function av(c) { var i = document.createElement('span'); i.style.cssText = 'flex:none;width:44px;height:44px;border-radius:50%;background:#fde2e3 center/cover no-repeat;color:#b5121b;font:800 18px system-ui;display:flex;align-items:center;justify-content:center;border:2px solid #f1c4c6'; if (c.photo) i.style.backgroundImage = 'url("' + String(c.photo).replace(/["\\]/g, '') + '")'; else i.textContent = String(c.title || 'L').trim().charAt(0).toUpperCase(); return i; }
    var rows = [];
    CARDS.forEach(function (c) {
      var r = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:14px;border:2px solid #eee;cursor:pointer;background:#fff';
      var t = document.createElement('div'); t.style.cssText = 'flex:1;min-width:0';
      var n = document.createElement('b'); n.style.cssText = 'display:block;font-size:15px;color:#1f2430;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; n.textContent = c.title || c.slug;
      var l = document.createElement('small'); l.style.cssText = 'display:block;font-size:12px;color:#6b7280'; l.textContent = 'livecard.in/v/' + String(c.slug || '').replace(/^lc(?=\d{7})/,'LC');
      var ck = document.createElement('span'); ck.style.cssText = 'font-size:20px;color:#d4141c'; t.appendChild(n); t.appendChild(l);
      r.appendChild(av(c)); r.appendChild(t); r.appendChild(ck); list.appendChild(r); rows.push([r, ck, c.slug]);
      r.onclick = function () { pick = c.slug; mark(); };
    });
    function mark() { rows.forEach(function (x) { var on = x[2] === pick; x[0].style.borderColor = on ? '#d4141c' : '#eee'; x[0].style.background = on ? '#fff5f5' : '#fff'; x[1].textContent = on ? '●' : '○'; }); }
    mark(); if (CARDS.length === 1) rows[0][1].textContent = '✓';
    b.appendChild(list);
    var fb = document.createElement('div'); b.appendChild(fb);
    flow(fb, async function () { var r = await SB.rpc('lc_nfc_my_link', { p_slug: pick }); return r && r.data && r.data.ok ? r.data.url : ''; }, function () { });
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'बंद करें'; x.style.cssText = 'width:100%;border:0;background:none;color:#6b7280;padding:10px;font-size:14px;margin-top:4px'; x.onclick = function () { ov.remove(); };
    b.appendChild(x); document.body.appendChild(ov);
  }
  function row() {
    var a = document.createElement('a'); a.id = ID; a.href = 'javascript:void 0';
    a.style.cssText = 'display:flex;align-items:center;gap:10px;text-decoration:none;border-radius:14px;padding:10px 14px;margin:0 0 12px;box-sizing:border-box;background:#fff;border:1.5px solid #f1c4c6;color:#7a0a10;font-family:system-ui,sans-serif';
    a.innerHTML = '<span style="font-size:24px">📲</span><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">NFC कार्ड पर लिखें</b><small style="display:block;font-size:12px;color:#6b7280">अपना LiveCard NFC कार्ड/टैग पर डालें</small></span><span style="font-size:20px">›</span>';
    a.onclick = function (e) { e.preventDefault(); sheet(); };
    return a;
  }
  function place() {
    if (!CARDS || !CARDS.length || document.getElementById(ID)) return;
    var el = row(), ord = document.getElementById('lc-ord-tile'), ref = document.getElementById('c-ref'), pts = document.getElementById('h-pts'), g = document.querySelector('.app .w .g');
    var at = ord || ref || pts || g; if (!at || !at.parentNode) return;
    if (at === g) el.style.margin = '12px 0';
    at.parentNode.insertBefore(el, ord ? ord.nextSibling : at);
  }
  function lib() { return new Promise(function (ok) { if (window.supabase) return ok(); var n = 0, t = setInterval(function () { if (window.supabase || ++n > 40) { clearInterval(t); ok(); } }, 250); }); }
  lib().then(async function () {
    if (!window.supabase) return;
    var sb = SB = window.__lcRsSb || (window.__lcRsSb = window.supabase.createClient('https://rxhanrtoaplwphmwpgqg.supabase.co', 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', { auth: { storageKey: 'spywell-studio-auth', detectSessionInUrl: false } }));
    var s = await sb.auth.getSession(); var u = s && s.data && s.data.session && s.data.session.user; if (!u) return;
    // John 22 Dec 2026: "Ye option sirf un user ko milna chahiye jo hamare paas se nfc card kharidte hai" -> only buyers of a LiveCard NFC card, only that order's card
    var r = await sb.rpc('lc_nfc_my_cards');
    CARDS = (r && Array.isArray(r.data)) ? r.data : []; place();
    var busy = false; new MutationObserver(function () { if (busy || !CARDS || !CARDS.length || document.getElementById(ID)) return; busy = true; setTimeout(function () { busy = false; place(); }, 200); }).observe(document.body, { childList: true, subtree: true });
  });
})();
