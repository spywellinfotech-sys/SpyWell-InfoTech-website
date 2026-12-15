/* LiveCard admin: fill "make a card for a customer" from a phone contact, the call log,
   or text / contact shared from WhatsApp (share target in the app) or pasted.
   Nothing is sent to the contact. Used by lcCardFor() in /studio/index.html. */
(function () {
  var NV = function () { return window.ViNative || null; };
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function mob(t) { var n = String(t || '').replace(/\D/g, ''); if (n.length > 10) n = n.slice(-10); return /^[6-9][0-9]{9}$/.test(n) ? n : ''; }
  function clean(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n || 120); }

  /* ---------- parsing ---------- */
  function parseVcard(t) {
    var s = String(t || ''), i = s.search(/BEGIN:VCARD/i); if (i < 0) return null;
    s = s.slice(i).split(/END:VCARD/i)[0].replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
    var o = { tels: [] };
    s.split(/\r?\n/).forEach(function (ln) {
      var k = ln.indexOf(':'); if (k < 0) return;
      var key = ln.slice(0, k).toUpperCase(), v = ln.slice(k + 1).replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').trim();
      var base = key.split(';')[0].replace(/^ITEM\d+\./, '');
      if (base === 'FN' && v) o.name = v;
      else if (base === 'N' && !o.name) { var p = v.split(';'); o.name = clean([p[3], p[1], p[2], p[0], p[4]].filter(Boolean).join(' ')); }
      else if (base === 'TEL') { var w = /WAID=(\d+)/.exec(key); o.tels.push(w ? w[1] : v); }
      else if (base === 'EMAIL' && !o.email) o.email = v;
      else if (base === 'ORG' && !o.org) o.org = v.split(';')[0];
      else if (base === 'TITLE' && !o.title) o.title = v;
      else if (base === 'URL' && !o.web) o.web = v;
      else if (base === 'ADR' && !o.addr) { var a = v.split(';'); o.addr = clean([a[2], a[3], a[4], a[5]].filter(Boolean).join(', '), 200); o.city = clean(a[3], 60); o.state = clean(a[4], 60); o.pin = clean(a[5], 10); }
    });
    return o;
  }
  var NUMRX = /(?:\+?91[\s-]*|0)?[6-9]\d(?:[\s-]*\d){8}/g;
  function numbersIn(t) { var out = [], m; NUMRX.lastIndex = 0; while ((m = NUMRX.exec(String(t || '')))) { var n = mob(m[0]); if (n && out.indexOf(n) < 0) out.push(n); } return out; }
  /* shared/pasted payload -> {name, tel, tels, email, org, ...} */
  function parsePayload(P) {
    P = P || {}; var text = String(P.text || ''), file = String(P.file || ''), sub = String(P.subject || '');
    var vc = parseVcard(text) || parseVcard(file);
    if (vc) { vc.tel = vc.tels.map(mob).filter(Boolean)[0] || ''; return vc; }
    var o = { tels: [] };
    var w = /WhatsApp.*?(?:with|के साथ)\s+(.+?)(?:\.txt)?$/i.exec(sub) || /WhatsApp Chat with (.+?)\.txt/i.exec(text);
    if (w) { var who = w[1].trim(); if (mob(who)) o.tel = mob(who); else o.name = clean(who, 80); }
    if (!o.tel && file) { /* exported chat: senders that are plain numbers */
      var S = []; file.split(/\r?\n/).slice(0, 4000).forEach(function (ln) { var m = /^\[?\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4},?\s[^-\]]*[-\]]\s*([^:]{3,40}):/.exec(ln); if (m) { var n = mob(m[1]); if (n && S.indexOf(n) < 0) S.push(n); } });
      if (S.length === 1) o.tel = S[0];
    }
    var all = numbersIn(text + '\n' + (o.tel || o.name ? '' : file.slice(0, 20000)));
    var wa = /wa\.me\/(?:91)?(\d{10})/.exec(text); if (wa && mob(wa[1])) all.unshift(mob(wa[1]));
    if (!o.tel) o.tel = all[0] || '';
    o.tels = all;
    var em = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(text); if (em) o.email = em[0];
    if (!o.name) { /* short text like "Ramesh Kumar 98765 43210" */
      var rest = text.replace(NUMRX, ' ').replace(/wa\.me\/\S+/g, ' ').replace(/[A-Za-z0-9._%+-]+@\S+/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[+:,;|()\[\]"]/g, ' ').replace(/\s+/g, ' ').trim();
      if (rest && rest.length <= 40 && text.split(/\n/).length <= 4 && !/[0-9]{3}/.test(rest)) o.name = rest;
    }
    return o;
  }

  /* ---------- sheets ---------- */
  function sheet(title) {
    var ov = el('div', 'position:fixed;inset:0;z-index:340;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center');
    var sh = el('div', 'background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:14px;max-height:88vh;display:flex;flex-direction:column;box-sizing:border-box');
    var top = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:8px'); var h = el('b', 'flex:1;font-size:16px', title); top.appendChild(h);
    var x = el('button', 'width:auto;margin:0;padding:6px 12px;min-height:0;background:#fff;color:#555;border:1px solid #ccc;border-radius:10px;font-size:13px', 'बंद करें'); x.type = 'button'; x.onclick = function () { ov.remove(); }; top.appendChild(x);
    sh.appendChild(top); ov.appendChild(sh); ov.onclick = function (e) { if (e.target === ov) ov.remove(); }; document.body.appendChild(ov);
    return { ov: ov, sh: sh };
  }
  var TYI = { 1: '📥', 2: '📤', 3: '❌', 5: '🚫', 6: '🚫' };
  function when(t) { var d = new Date(t), n = new Date(); var same = d.toDateString() === n.toDateString(); var y = new Date(n.getTime() - 864e5).toDateString() === d.toDateString(); var hm = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); return same ? 'आज ' + hm : y ? 'कल ' + hm : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + hm; }
  function callSheet(L, pick) {
    var seen = {}, R = [];
    (L || []).forEach(function (c) { var n = mob(c.n); if (!n) return; if (seen[n]) { seen[n].k++; return; } var r = { n: n, name: clean(c.name, 80), org: clean(c.c, 80), city: clean(c.ci, 60), d: c.d, t: c.t, k: 1 }; seen[n] = r; R.push(r); });
    R = R.slice(0, 400);
    var s = sheet('📞 कॉल लॉग से नंबर चुनें'), sh = s.sh;
    if (!R.length) { sh.appendChild(el('div', 'padding:10px;color:#555', 'कॉल लॉग में कोई मोबाइल नंबर नहीं मिला।')); return; }
    var q = document.createElement('input'); q.type = 'search'; q.placeholder = '🔍 नाम या नंबर खोजें'; q.style.cssText = 'margin:0 0 8px;padding:10px 12px;border:1.5px solid #ddd;border-radius:12px;font-size:15px'; sh.appendChild(q);
    var ls = el('div', 'flex:1;overflow:auto;border:1px solid #eee;border-radius:12px'); sh.appendChild(ls);
    var rows = R.map(function (r) {
      var b = el('button', 'display:flex;align-items:center;gap:10px;width:100%;margin:0;min-height:0;padding:10px 12px;border:0;border-bottom:1px solid #f2f2f2;background:#fff;color:#222;text-align:left;font-size:14px;border-radius:0'); b.type = 'button';
      b.appendChild(el('span', 'font-size:18px;flex:none', TYI[r.t] || '📞'));
      var tx = el('div', 'flex:1;min-width:0'); var nm = el('b', 'display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', r.name || ('+91 ' + r.n)); tx.appendChild(nm);
      tx.appendChild(el('span', 'font-size:12px;color:#666', (r.name ? '+91 ' + r.n + ' · ' : '') + when(r.d) + (r.k > 1 ? ' · ' + r.k + ' कॉल' : '') + (r.org ? ' · ' + r.org : ''))); b.appendChild(tx);
      b.appendChild(el('span', 'flex:none;color:#d4141c;font-weight:800;font-size:13px', 'चुनें'));
      b.onclick = function () { s.ov.remove(); pick({ name: r.name, tel: r.n, org: r.org, city: r.city }, 'call'); };
      ls.appendChild(b); return { b: b, k: (r.name + ' ' + r.n).toLowerCase() };
    });
    q.oninput = function () { var v = q.value.trim().toLowerCase().replace(/\s+/g, ''); rows.forEach(function (z) { z.b.style.display = !v || z.k.replace(/\s+/g, '').indexOf(v) >= 0 ? 'flex' : 'none'; }); };
  }
  function pasteSheet(pick) {
    var s = sheet('💬 WhatsApp / कॉपी किया नंबर'), sh = s.sh, nv = NV();
    sh.appendChild(el('div', 'font-size:13.5px;color:#444;line-height:1.5', 'WhatsApp चैट में ऊपर नाम दबाएँ → नंबर पर देर तक दबाकर कॉपी करें। फिर नीचे "📋 कॉपी किया लगाएँ" दबाएँ। नंबर, नाम या पूरा मैसेज भी पेस्ट कर सकते हैं।'));
    if (nv && nv.cardSrcV) sh.appendChild(el('div', 'font-size:13px;color:#0f7a37;margin-top:6px;line-height:1.5', '✅ सीधा भी: WhatsApp में कॉन्टैक्ट या मैसेज → Share → "LiveCard: Make card" चुनें।'));
    var ta = document.createElement('textarea'); ta.rows = 4; ta.placeholder = 'जैसे: Ramesh Kumar 98765 43210'; ta.style.cssText = 'margin:10px 0 0;padding:10px 12px;border:1.5px solid #e8a3a6;border-radius:12px;font-size:15px;width:100%;box-sizing:border-box'; sh.appendChild(ta);
    var msg = el('div', 'color:#b00020;font-weight:700;font-size:13px;margin-top:6px', ''); sh.appendChild(msg);
    var row = el('div', 'display:flex;gap:8px;margin-top:8px'); sh.appendChild(row);
    var cp = el('button', 'flex:1;margin:0;min-height:0;padding:12px;border-radius:12px;border:1.5px solid #1a56db;background:#eef4ff;color:#1a56db;font-weight:800;font-size:14px', '📋 कॉपी किया लगाएँ'); cp.type = 'button'; row.appendChild(cp);
    var ok = el('button', 'flex:1;margin:0;min-height:0;padding:12px;border-radius:12px;border:0;background:#d4141c;color:#fff;font-weight:800;font-size:14px', '✅ भरें'); ok.type = 'button'; row.appendChild(ok);
    function use(t) { var o = parsePayload({ text: t }); if (!o.tel && !o.name) { msg.textContent = 'इसमें नंबर नहीं मिला। 10 अंक का मोबाइल नंबर लगाएँ।'; return false; } s.ov.remove(); pick(o, 'paste'); return true; }
    cp.onclick = async function () {
      msg.textContent = ''; var t = '';
      try { if (nv && nv.clipText) t = nv.clipText(); } catch (e) { }
      if (!t) { try { if (navigator.clipboard && navigator.clipboard.readText) t = await navigator.clipboard.readText(); } catch (e) { } }
      if (!t) { msg.textContent = 'कॉपी किया हुआ नहीं मिला। ऊपर बॉक्स में देर तक दबाकर Paste करें।'; ta.focus(); return; }
      ta.value = t; use(t);
    };
    ok.onclick = function () { msg.textContent = ''; if (!ta.value.trim()) { msg.textContent = 'पहले नंबर लगाएँ।'; return; } use(ta.value); };
    setTimeout(function () { try { ta.focus(); } catch (e) { } }, 200);
  }

  /* ---------- mount inside lcCardFor ---------- */
  var EXTRA_KEYS = ['business', 'designation', 'email', 'address', 'city', 'state', 'pin', 'website'];
  function mount(card, fe, fm, fn, er, P) {
    var st = { x: {} }, nv = NV();
    var box = el('div', 'margin:12px 0 0;padding:10px;border-radius:14px;background:#fff7f7;border:1.5px dashed #f0b9bc');
    box.appendChild(el('b', 'display:block;font-size:13.5px;color:#7a0a10;margin-bottom:8px', '⚡ जल्दी भरें — फ़ोन से चुनें'));
    var row = el('div', 'display:flex;gap:6px;flex-wrap:wrap'); box.appendChild(row);
    var info = el('div', 'font-size:12.5px;color:#444;margin-top:8px;line-height:1.45', ''); box.appendChild(info);
    function btn(t, f) { var b = el('button', 'flex:1 1 30%;margin:0;min-height:0;padding:10px 4px;border-radius:12px;border:1.5px solid #f0d6d6;background:#fff;color:#7a0a10;font-weight:800;font-size:13px;white-space:nowrap', t); b.type = 'button'; b.onclick = function () { info.style.color = '#444'; info.textContent = ''; f(b); }; row.appendChild(b); return b; }
    function say(t, bad) { info.style.color = bad ? '#b00020' : '#0f7a37'; info.textContent = t; }

    function fill(o, src) {
      o = o || {}; var tel = mob(o.tel) || (o.tels || []).map(mob).filter(Boolean)[0] || '';
      if (o.name) fn[1].value = clean(o.name, 80);
      if (tel) fm[1].value = tel;
      var em = clean(o.email, 120).toLowerCase();
      if (em && /@gmail\.com$/.test(em) && !fe[1].value.trim()) fe[1].value = em;
      var x = {};
      if (o.org) x.business = clean(o.org, 80); if (o.title) x.designation = clean(o.title, 60); if (em) x.email = em;
      if (o.addr) x.address = clean(o.addr, 200); if (o.city) x.city = clean(o.city, 60); if (o.state) x.state = clean(o.state, 60);
      if (o.pin && /^\d{6}$/.test(String(o.pin).replace(/\s/g, ''))) x.pin = String(o.pin).replace(/\s/g, '');
      if (o.web && /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}/i.test(o.web)) x.website = clean(o.web, 150);
      st.x = x;
      var got = []; if (x.business) got.push('कंपनी'); if (x.designation) got.push('पद'); if (x.email) got.push('ईमेल'); if (x.address) got.push('पता'); if (x.website) got.push('वेबसाइट');
      if (!tel) { say('✓ नाम भर दिया, पर 10 अंक का मोबाइल नंबर नहीं मिला — नंबर हाथ से लिखें।', true); fm[1].focus(); }
      else say('✓ भर दिया' + (got.length ? ' (साथ में ' + got.join(', ') + ' भी कार्ड में जाएगा)' : '') + (P && P.noDup ? '। जाँचकर भेजें।' : '। जाँचकर "आगे" दबाएँ।'));
      if (tel && !(P && P.noDup)) dupCheck(tel);
      if (!o.name) try { fn[1].focus(); } catch (e) { }
      try { card.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { }
    }
    var dupMsg = el('div', 'font-size:12.5px;color:#9a3412;font-weight:700;margin-top:6px', ''); box.appendChild(dupMsg);
    async function dupCheck(n) {
      dupMsg.textContent = ''; var sb = window.__sb; if (!sb) return;
      try { var r = await sb.rpc('studio_admin_handovers'); if ((r.data || []).some(function (z) { return String(z.mobile || '') === n; })) { dupMsg.textContent = '⚠️ इस नंबर का ग्राहक कार्ड आप पहले बना चुके हैं (नीचे सूची देखें)। फिर भी नया बना सकते हैं।'; return; } } catch (e) { }
      try { var q = await sb.from('studio_designs').select('id').eq('slug', n).limit(1); if (q.data && q.data.length) dupMsg.textContent = '⚠️ इस नंबर का LiveCard कार्ड पहले से लाइव है। फिर भी नया बना सकते हैं।'; } catch (e) { }
    }

    btn('📇 कॉन्टैक्ट', async function (b) {
      if (nv && nv.pickContactFull) { window.__vcContactFull = function (js) { b.disabled = false; if (!js) return; var o = {}; try { o = JSON.parse(js); } catch (e) { } if (!o.tel && !o.name) return; fill(o, 'contact'); }; b.disabled = true; setTimeout(function () { b.disabled = false; }, 4000); try { nv.pickContactFull(); return; } catch (e) { b.disabled = false; } }
      if (nv && nv.pickContact) { window.__vcContact = function (nm, tel) { if (!nm && !tel) return; fill({ name: nm, tel: tel }, 'contact'); }; try { nv.pickContact(); return; } catch (e) { } }
      if (navigator.contacts && navigator.contacts.select) {
        try {
          var props = ['name', 'tel']; try { var av = await navigator.contacts.getProperties(); ['email', 'address'].forEach(function (p) { if (av.indexOf(p) >= 0) props.push(p); }); } catch (e) { }
          var r = await navigator.contacts.select(props, { multiple: false }); if (!r || !r.length) return; var c = r[0], a = (c.address || [])[0] || null;
          fill({ name: (c.name || [])[0], tels: c.tel || [], email: (c.email || [])[0], addr: a ? clean((a.addressLine || []).concat([a.city, a.region, a.postalCode]).filter(Boolean).join(', '), 200) : '', city: a && a.city, state: a && a.region, pin: a && a.postalCode }, 'contact');
        } catch (e) { say('कॉन्टैक्ट नहीं चुना जा सका।', true); }
        return;
      }
      say('यह ब्राउज़र कॉन्टैक्ट नहीं देता। LiveCard ऐप में खोलें, या 💬 से नंबर पेस्ट करें।', true);
    });
    btn('📞 कॉल लॉग', function (b) {
      if (!(nv && nv.recentCalls)) { say('कॉल लॉग सिर्फ़ LiveCard ऐप (Android) में मिलेगा। यहाँ 💬 से नंबर पेस्ट करें।', true); return; }
      var old = window.__vcCalls; b.disabled = true; b.textContent = '⏳ पढ़ रहे हैं…';
      window.__vcCalls = function (js) {
        window.__vcCalls = old; b.disabled = false; b.textContent = '📞 कॉल लॉग';
        if (js === 'denied') { say('कॉल लॉग की अनुमति नहीं मिली। फ़ोन Settings → Apps → LiveCard → Permissions में Call logs चालू करें।', true); return; }
        var L = []; try { L = JSON.parse(js); } catch (e) { } callSheet(L, fill);
      };
      try { nv.recentCalls(); } catch (e) { window.__vcCalls = old; b.disabled = false; b.textContent = '📞 कॉल लॉग'; }
    });
    btn('💬 WhatsApp / पेस्ट', function () { pasteSheet(fill); });
    if (nv && !nv.pickContactFull && nv.pickContact) info.textContent = 'ऐप अपडेट करने पर कॉन्टैक्ट की कंपनी, ईमेल और पता भी अपने आप भरेंगे।';
    card.insertBefore(box, fe[0]);
    if (P && P.src) setTimeout(function () { fill(P.src, P.srcKind || 'share'); }, 50);
    return { extras: function () { return st.x; } };
  }

  /* after studio_admin_card_for: put the contact's extra details into the new card (only empty fields) */
  async function applyExtras(sb, id, x) {
    if (!x || !Object.keys(x).length) return;
    try {
      var q = await sb.from('studio_designs').select('content_json').eq('id', id).single(); if (q.error || !q.data) return;
      var C = q.data.content_json || {}; C.fields = C.fields || {}; var ch = false;
      EXTRA_KEYS.forEach(function (k) { if (x[k] && !C.fields[k]) { C.fields[k] = x[k]; ch = true; } });
      if (ch) await sb.from('studio_designs').update({ content_json: C }).eq('id', id);
    } catch (e) { }
  }

  /* shared into the app (WhatsApp contact / text): open the form for the admin */
  function takeShare() {
    var nv = NV(); if (!nv || !nv.takeShare) return;
    if (window.__lcAdm !== true && window.__lcAdm !== false) return; /* admin status not known yet; boot() calls again */
    var s = ''; try { s = nv.takeShare(); } catch (e) { } if (!s) return;
    if (window.__lcAdm !== true) { try { nv.setShareTarget(false); } catch (e) { } return; }
    var P = {}; try { P = JSON.parse(s); } catch (e) { return; }
    var o = parsePayload(P);
    if (!o.tel && !o.name) { alert('शेयर किए गए में नाम या मोबाइल नंबर नहीं मिला।'); return; }
    var go = function () { if (typeof window.lcCardFor === 'function') window.lcCardFor({ src: o, srcKind: 'share' }); };
    if (document.readyState === 'complete') setTimeout(go, 300); else window.addEventListener('load', function () { setTimeout(go, 300); });
  }
  window.__vcShare = takeShare;
  function boot(isAdmin) {
    var nv = NV(); if (!nv) return;
    try { if (nv.setShareTarget) nv.setShareTarget(!!isAdmin); } catch (e) { }
    takeShare();
  }
  window.LCCardSrc = { mount: mount, applyExtras: applyExtras, boot: boot, parse: parsePayload };
})();
