/* LiveCard admin: resellers and their commission (20 Dec 2026).
   LCRsAdmin.mount(sb, box) draws one collapsible box on the admin panel:
   new requests (approve / reject), default commission per PVC / NFC card, add a reseller,
   and per reseller: commission, on/off, remove, sales, customers, payouts (records only, no money moves). */
(function () {
  function h(t, a, ch) { var e = document.createElement(t); a = a || {}; for (var k in a) { if (a[k] == null) continue; if (k === 'text') e.textContent = a[k]; else if (k.slice(0, 2) === 'on') e[k] = a[k]; else e.setAttribute(k, a[k]); } (ch || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function rs(n) { return '₹' + (+n || 0).toLocaleString('en-IN'); }
  function dt(s) { try { return new Date(s).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function bt(t, bg, fg, f) { return h('button', { type: 'button', text: t, style: 'flex:none;width:auto;margin:6px 6px 0 0;min-height:0;padding:8px 11px;border-radius:10px;font-size:13px;font-weight:800;border:0;background:' + bg + ';color:' + fg, onclick: f }); }
  function inp(ph, v, w, mode) { var i = h('input', { placeholder: ph, inputmode: mode || null, style: 'width:' + (w || '100%') + ';padding:9px 10px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:15px;margin:0;box-sizing:border-box' }); if (v != null) i.value = v; return i; }
  var ERR = { notfound: 'यह यूज़र नहीं मिला। पहले वह LiveCard पर लॉग इन करे, फिर उसकी Gmail / मोबाइल / यूज़र नंबर डालें।', many: 'इस नंबर के एक से ज़्यादा खाते हैं। Gmail से जोड़ें।', code: 'कोड 3 से 12 अक्षर/अंक का हो (A-Z, 0-9)।', code_taken: 'यह कोड पहले से किसी और का है।', amount: 'रकम सही लिखें (0 से 5000)।', nouser: 'ग्राहक नहीं मिला।', isrs: 'यह खुद रीसेलर है।' };

  function mount(sb, box) {
    var open = false; try { open = localStorage.getItem('lc_adm_rs') === '1' || location.hash === '#resellers'; } catch (e) { }
    var W = h('div', { id: 'resellers', style: 'margin:12px 0 4px;border-radius:16px;overflow:hidden;border:1.5px solid #5eead4;background:#fff' });
    var ar = h('span', { style: 'font-size:14px;flex:none' }), sub = h('span', { text: 'रीसेलर जोड़ें · कमीशन तय करें · बिक्री और भुगतान', style: 'display:block;font-size:11.5px;opacity:.92;line-height:1.3' });
    var hd = h('div', { style: 'display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;background:linear-gradient(135deg,#134e4a,#0f766e);color:#fff' },
      [h('span', { text: '🤝', style: 'font-size:22px' }), h('div', { style: 'flex:1;min-width:0' }, [h('b', { text: 'रीसेलर और कमीशन कंट्रोल', style: 'display:block;font-size:16px' }), sub]), ar]);
    var B = h('div', { style: 'padding:10px 12px 14px;background:#f8fafc' });
    function sync() { B.hidden = !open; ar.textContent = open ? '▲' : '▼'; }
    hd.onclick = function () { open = !open; try { localStorage.setItem('lc_adm_rs', open ? '1' : '0'); } catch (e) { } sync(); if (open) draw(); };
    W.appendChild(hd); W.appendChild(B); box.appendChild(W); sync();
    var DET = {};
    async function draw() {
      var r = await sb.rpc('lc_rs_admin_list'), q = await sb.rpc('lc_rs_admin_requests'), inv = await sb.rpc('lc_rs_admin_invites');
      B.textContent = '';
      if (r.error || !r.data) { B.appendChild(h('div', { class: 'e', text: 'रीसेलर लिस्ट नहीं खुली।' })); return; }
      var D = r.data, RS = D.resellers || [], RQ = (q && q.data) || [], NEW = RQ.filter(function (x) { return x.status === 'new'; });
      var due = RS.reduce(function (a, x) { return a + (x.balance > 0 ? x.balance : 0); }, 0);
      sub.textContent = RS.filter(function (x) { return x.active; }).length + ' रीसेलर · बाकी कमीशन ' + rs(due) + (NEW.length ? ' · 🆕 ' + NEW.length + ' अनुरोध' : '');
      /* requests */
      if (NEW.length) {
        var rc = h('div', { class: 'card', style: 'border:1.5px solid #f59e0b' }); rc.appendChild(h('b', { text: '🆕 रीसेलर बनने के अनुरोध (' + NEW.length + ')' }));
        NEW.forEach(function (x) {
          var d = h('div', { style: 'border-top:1px solid #eee;margin-top:8px;padding-top:8px' });
          d.appendChild(h('b', { text: x.name + (x.shop ? ' · ' + x.shop : '') }));
          d.appendChild(h('div', { class: 'k', text: '📍 ' + x.city + ' · 📞 ' + x.mobile + (x.email ? ' · ' + x.email : '') + (x.uno ? ' · यूज़र ' + x.uno : '') + ' · ' + dt(x.at) }));
          var m = h('div', { class: 'k' });
          d.appendChild(bt('✅ मंज़ूर करें', '#16a34a', '#fff', async function () { var c = prompt('रीसेलर कोड (खाली छोड़ें तो अपने-आप बनेगा)', ''); if (c === null) return; var e = await sb.rpc('lc_rs_admin_request_set', { p_id: x.id, p_ok: true, p_code: c.trim() || null }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || 'नहीं हो पाया।'; return; } draw(); }));
          d.appendChild(bt('✖ मना करें', '#fff1f2', '#7a0a10', async function () { if (!confirm(x.name + ' का अनुरोध मना करें?')) return; await sb.rpc('lc_rs_admin_request_set', { p_id: x.id, p_ok: false, p_code: null }); draw(); }));
          d.appendChild(bt('💬 WhatsApp', '#ecfdf5', '#14532d', function () { window.open('https://wa.me/91' + x.mobile + '?text=' + encodeURIComponent('नमस्ते ' + x.name + ' जी 🙏 LiveCard रीसेलर अनुरोध के बारे में बात करनी है।'), '_blank'); }));
          d.appendChild(m); rc.appendChild(d);
        });
        B.appendChild(rc);
      }
      /* invite a reseller: personal link sent on WhatsApp, the person becomes reseller with one tap */
      var iv = h('div', { class: 'card', style: 'border:1.5px solid #14b8a6' }); iv.appendChild(h('b', { text: '📨 रीसेलर इनवाइट करें' }));
      iv.appendChild(h('div', { class: 'k', text: 'नाम और मोबाइल भरें। उस व्यक्ति के लिए एक लिंक बनेगा, जिसे WhatsApp पर भेजें। वह लिंक खोलकर लॉग इन करेगा और एक टैप में रीसेलर बन जाएगा (मंज़ूरी पहले से)। लिंक 30 दिन चलेगा और एक ही बार काम करेगा।' }));
      var iN = inp('⭐ नाम'), iM = inp('⭐ मोबाइल नंबर', null, '100%', 'numeric'), iC = inp('शहर', null, '48%'), iK = inp('कोड (खाली = अपने-आप)', null, '48%'), iP = inp('डिफ़ॉल्ट ' + D.defaults.pvc, null, '100%', 'numeric'), iF = inp('डिफ़ॉल्ट ' + D.defaults.nfc, null, '100%', 'numeric'), im = h('div', { class: 'k' }), iOut = h('div');
      iM.maxLength = 10;
      /* 20 Dec 2026 John: pick the number from the phone book or the call log (LiveCard app on Android) */
      var pkm = h('div', { class: 'k' });
      function fillPick(nm, tel) { var n = String(tel || '').replace(/\D/g, ''); if (n.length > 10) n = n.slice(-10); if (!/^[6-9]\d{9}$/.test(n)) { pkm.className = 'e'; pkm.textContent = 'इसमें 10 अंक का मोबाइल नंबर नहीं मिला।'; return; } iM.value = n; if (nm) iN.value = String(nm).replace(/\s+/g, ' ').trim().slice(0, 80); pkm.className = 'k'; pkm.textContent = '✓ भर दिया' + (nm ? ': ' + iN.value : '') + ' · ' + n; }
      function NV() { return window.ViNative || null; }
      var pkRow = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:8px' });
      pkRow.appendChild(bt('📇 फ़ोन बुक से चुनें', '#eef2ff', '#3730a3', async function () {
        pkm.className = 'k'; pkm.textContent = ''; var nv = NV();
        if (nv && nv.pickContactFull) { window.__vcContactFull = function (js) { var o = {}; try { o = JSON.parse(js || '{}'); } catch (e) { } fillPick(o.name, o.tel || (o.tels || [])[0]); }; try { nv.pickContactFull(); return; } catch (e) { } }
        if (nv && nv.pickContact) { window.__vcContact = function (nm, tel) { if (!nm && !tel) return; fillPick(nm, tel); }; try { nv.pickContact(); return; } catch (e) { } }
        if (navigator.contacts && navigator.contacts.select) { try { var r = await navigator.contacts.select(['name', 'tel'], { multiple: false }); if (r && r[0]) fillPick((r[0].name || [])[0], (r[0].tel || [])[0]); } catch (e) { pkm.className = 'e'; pkm.textContent = 'कॉन्टैक्ट नहीं चुना जा सका।'; } return; }
        pkm.className = 'e'; pkm.textContent = 'फ़ोन बुक सिर्फ़ LiveCard ऐप (Android) में खुलेगी।';
      }));
      pkRow.appendChild(bt('📞 कॉल लॉग से चुनें', '#ecfdf5', '#14532d', function (ev) {
        pkm.className = 'k'; pkm.textContent = ''; var nv = NV(), b = ev && ev.target;
        if (!(nv && nv.recentCalls)) { pkm.className = 'e'; pkm.textContent = 'कॉल लॉग सिर्फ़ LiveCard ऐप (Android) में खुलेगा।'; return; }
        var old = window.__vcCalls; if (b) { b.disabled = true; b.textContent = '⏳ पढ़ रहे हैं…'; }
        window.__vcCalls = function (js) {
          window.__vcCalls = old; if (b) { b.disabled = false; b.textContent = '📞 कॉल लॉग से चुनें'; }
          if (js === 'denied') { pkm.className = 'e'; pkm.textContent = 'कॉल लॉग की अनुमति नहीं मिली। फ़ोन Settings → Apps → LiveCard → Permissions में Call logs चालू करें।'; return; }
          var L = []; try { L = JSON.parse(js) || []; } catch (e) { } callPick(L);
        };
        try { nv.recentCalls(); } catch (e) { window.__vcCalls = old; if (b) { b.disabled = false; b.textContent = '📞 कॉल लॉग से चुनें'; } }
      }));
      function callPick(L) {
        var seen = {}, R = [];
        L.forEach(function (c) { var n = String(c.n || '').replace(/\D/g, ''); if (n.length > 10) n = n.slice(-10); if (!/^[6-9]\d{9}$/.test(n) || seen[n]) return; seen[n] = 1; R.push({ n: n, name: String(c.name || '').trim(), d: c.d }); });
        var ov = h('div', { style: 'position:fixed;inset:0;z-index:400;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center' });
        var sh = h('div', { style: 'background:#fff;width:100%;max-width:560px;height:80vh;border-radius:18px 18px 0 0;padding:14px;box-sizing:border-box;display:flex;flex-direction:column' });
        ov.appendChild(sh); ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
        sh.appendChild(h('div', { style: 'display:flex;align-items:center;margin-bottom:8px' }, [h('b', { text: '📞 कॉल लॉग से नंबर चुनें', style: 'flex:1;font-size:16px' }), bt('✕', '#f1f5f9', '#334155', function () { ov.remove(); })]));
        if (!R.length) { sh.appendChild(h('div', { class: 'k', text: 'कॉल लॉग में कोई मोबाइल नंबर नहीं मिला।' })); document.body.appendChild(ov); return; }
        var q = inp('🔍 नाम या नंबर खोजें'); sh.appendChild(q);
        var ls = h('div', { style: 'flex:1;overflow:auto;border:1px solid #eee;border-radius:12px;margin-top:6px' }); sh.appendChild(ls);
        var rows = R.slice(0, 400).map(function (r) {
          var when = ''; try { if (r.d) when = new Date(+r.d || r.d).toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { }
          var row = h('div', { style: 'padding:10px 12px;border-bottom:1px solid #f2f2f2;cursor:pointer' }, [h('b', { text: r.name || ('+91 ' + r.n), style: 'display:block;font-size:14px' }), h('span', { text: (r.name ? '+91 ' + r.n + ' · ' : '') + when, style: 'font-size:12px;color:#666' })]);
          row.onclick = function () { fillPick(r.name, r.n); ov.remove(); }; row._t = (r.name + ' ' + r.n).toLowerCase(); ls.appendChild(row); return row;
        });
        q.oninput = function () { var t = q.value.trim().toLowerCase().replace(/\s+/g, ''); rows.forEach(function (x) { x.style.display = !t || x._t.replace(/\s+/g, '').indexOf(t) >= 0 ? '' : 'none'; }); };
        document.body.appendChild(ov);
      }
      iv.appendChild(pkRow); iv.appendChild(pkm);
      iv.appendChild(h('div', { style: 'margin-top:8px' }, [iN, iM])); iv.appendChild(h('div', { style: 'display:flex;gap:8px;justify-content:space-between' }, [iC, iK]));
      iv.appendChild(h('div', { style: 'margin-top:4px;font-weight:800;font-size:13px', text: 'कमीशन (खाली = डिफ़ॉल्ट)' }));
      iv.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:4px' }, [h('label', { style: 'flex:1;font-size:12.5px;font-weight:700' }, ['PVC पर ₹', iP]), h('label', { style: 'flex:1;font-size:12.5px;font-weight:700' }, ['NFC पर ₹', iF])]));
      function invMsg(nm, url) { return 'नमस्ते ' + nm + ' जी 🙏\nआपको LiveCard रीसेलर बनने का न्योता है। इस लिंक को खोलें, लॉग इन करें और "रीसेलर बनें" दबाएँ:\n' + url + '\n\nइसके बाद आप अपने शहर में डिजिटल विज़िटिंग कार्ड और PVC/NFC स्मार्ट कार्ड बनाकर हर कार्ड पर कमीशन कमा सकते हैं।'; }
      function waTo(mob, txt) { window.open('https://wa.me/91' + String(mob).replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(txt), '_blank'); }
      iv.appendChild(bt('📨 इनवाइट लिंक बनाएँ', '#0f766e', '#fff', async function () {
        im.className = 'k'; im.textContent = ''; var mob = iM.value.replace(/\D/g, '').slice(-10);
        if (iN.value.trim().length < 2) { im.className = 'e'; im.textContent = 'नाम लिखें।'; return; } if (!/^[6-9]\d{9}$/.test(mob)) { im.className = 'e'; im.textContent = 'सही 10 अंकों का मोबाइल नंबर लिखें।'; return; }
        function nv(i) { var s = i.value.trim(); return s === '' ? null : parseInt(s, 10); }
        var e = await sb.rpc('lc_rs_admin_invite_create', { p_name: iN.value.trim(), p_mobile: mob, p_city: iC.value.trim() || null, p_code: iK.value.trim() || null, p_pvc: nv(iP), p_nfc: nv(iF) });
        if (e.error || !e.data || !e.data.ok) { im.className = 'e'; im.textContent = ({ name: 'नाम लिखें।', mobile: 'सही मोबाइल नंबर लिखें।' })[e.data && e.data.error] || ERR[e.data && e.data.error] || 'लिंक नहीं बना।'; return; }
        var nm = iN.value.trim(), url = e.data.url; iOut.textContent = '';
        iOut.appendChild(h('div', { style: 'margin-top:8px;background:#f0fdfa;border-radius:10px;padding:8px;font-size:13px;word-break:break-all', text: '✅ लिंक बन गया: ' + url }));
        iOut.appendChild(bt('💬 ' + nm + ' को WhatsApp पर भेजें', '#16a34a', '#fff', function () { waTo(mob, invMsg(nm, url)); }));
        iOut.appendChild(bt('📋 लिंक कॉपी', '#f1f5f9', '#334155', function () { try { navigator.clipboard.writeText(url); im.className = 'k'; im.textContent = '✅ कॉपी हो गया'; } catch (x) { prompt('लिंक कॉपी करें', url); } }));
        [iN, iM, iC, iK, iP, iF].forEach(function (i) { i.value = ''; });
      }));
      iv.appendChild(im); iv.appendChild(iOut);
      var IL = (inv && inv.data) || [];
      if (IL.length) {
        iv.appendChild(h('div', { style: 'margin-top:10px;font-weight:800;font-size:13.5px', text: 'भेजे गए इनवाइट (' + IL.length + ')' }));
        var ST = { open: '⏳ खुला नहीं', used: '✅ रीसेलर बन गए', expired: '⌛ पुराना', cancelled: '✖ रद्द' };
        IL.slice(0, 30).forEach(function (x) {
          var url = 'https://livecard.in/studio/reseller/?inv=' + x.token;
          var row = h('div', { style: 'border-top:1px solid #eee;padding:6px 0;font-size:13px' }, [h('b', { text: x.name }), h('span', { text: ' · ' + x.mobile + (x.city ? ' · ' + x.city : '') + ' · ' + (ST[x.state] || x.state) + (x.used_name ? ' (' + x.used_name + ')' : '') + ' · ' + dt(x.at), style: 'color:#64748b' })]);
          if (x.state === 'open') {
            row.appendChild(h('br'));
            row.appendChild(bt('💬 फिर भेजें', '#ecfdf5', '#14532d', function () { waTo(x.mobile, invMsg(x.name, url)); }));
            row.appendChild(bt('✖ रद्द करें', '#fff1f2', '#b00020', async function () { if (!confirm(x.name + ' का इनवाइट लिंक रद्द करें?')) return; await sb.rpc('lc_rs_admin_invite_cancel', { p_id: x.id }); draw(); }));
          }
          iv.appendChild(row);
        });
      }
      B.appendChild(iv);
      /* default commission */
      var dc = h('div', { class: 'card' }); dc.appendChild(h('b', { text: '💰 डिफ़ॉल्ट कमीशन (हर बिके कार्ड पर)' }));
      dc.appendChild(h('div', { class: 'k', text: 'जिस रीसेलर का अलग कमीशन नहीं है, उसे यही मिलेगा। बदलाव सिर्फ़ नए ऑर्डर पर लागू होगा, पुराने हिसाब नहीं बदलेंगे।' }));
      var p1 = inp('PVC', D.defaults.pvc, '100%', 'numeric'), n1 = inp('NFC', D.defaults.nfc, '100%', 'numeric'), dm = h('div', { class: 'k' });
      dc.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:8px' }, [h('label', { style: 'flex:1;font-weight:700;font-size:13px' }, ['PVC कार्ड (₹699) पर ₹', p1]), h('label', { style: 'flex:1;font-weight:700;font-size:13px' }, ['NFC कार्ड (₹1199) पर ₹', n1])]));
      dc.appendChild(bt('💾 डिफ़ॉल्ट कमीशन सेव करें', '#0f766e', '#fff', async function () { var e = await sb.rpc('lc_rs_admin_defaults', { p_pvc: parseInt(p1.value, 10), p_nfc: parseInt(n1.value, 10) }); if (e.error || !e.data || !e.data.ok) { dm.className = 'e'; dm.textContent = ERR.amount; return; } dm.className = 'k'; dm.textContent = '✅ सेव हो गया'; setTimeout(draw, 700); }));
      dc.appendChild(dm); B.appendChild(dc);
      /* add reseller */
      var ad = h('div', { class: 'card' }); ad.appendChild(h('b', { text: '➕ नया रीसेलर जोड़ें' }));
      ad.appendChild(h('div', { class: 'k', text: 'पहले वह LiveCard पर लॉग इन कर चुका हो। उसकी Gmail, मोबाइल नंबर या यूज़र नंबर लिखें।' }));
      var w1 = inp('Gmail / मोबाइल / यूज़र नंबर'), c1 = inp('कोड (खाली = अपने-आप)', null, '48%'), ci = inp('शहर', null, '48%'), am = h('div', { class: 'k' });
      ad.appendChild(h('div', { style: 'margin-top:8px' }, [w1])); ad.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:8px;justify-content:space-between' }, [c1, ci]));
      ad.appendChild(bt('➕ रीसेलर बनाएँ', '#0f766e', '#fff', async function () { if (!w1.value.trim()) { am.className = 'e'; am.textContent = 'Gmail / मोबाइल / यूज़र नंबर लिखें।'; return; } var e = await sb.rpc('lc_rs_admin_add', { p_who: w1.value.trim(), p_code: c1.value.trim() || null, p_name: null, p_city: ci.value.trim() || null, p_pvc: null, p_nfc: null }); if (e.error || !e.data || !e.data.ok) { am.className = 'e'; am.textContent = ERR[e.data && e.data.error] || 'नहीं जुड़ पाया।'; return; } am.className = 'k'; am.textContent = '✅ जुड़ गया, कोड ' + e.data.code; setTimeout(draw, 700); }));
      ad.appendChild(am); B.appendChild(ad);
      /* list */
      if (!RS.length) { B.appendChild(h('div', { class: 'k', style: 'text-align:center;padding:8px', text: 'अभी कोई रीसेलर नहीं।' })); return; }
      RS.forEach(function (x) { B.appendChild(one(x, D.defaults)); });
    }
    function one(x, df) {
      var c = h('div', { class: 'card', style: 'border-left:5px solid ' + (x.active ? '#14b8a6' : '#cbd5e1') });
      c.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, [h('b', { text: x.name || '-', style: 'font-size:15.5px' }), h('span', { text: x.code, style: 'background:#f0fdfa;color:#134e4a;border-radius:8px;padding:2px 8px;font-weight:900;font-size:12.5px' }), h('span', { text: x.active ? '🟢 चालू' : '⏸ बंद', style: 'font-size:12.5px;font-weight:800;color:' + (x.active ? '#0f7a37' : '#64748b') })]));
      c.appendChild(h('div', { class: 'k', text: [x.city ? '📍 ' + x.city : '', x.mobile ? '📞 ' + x.mobile : '', x.email || '', 'जुड़े ' + dt(x.since)].filter(Boolean).join(' · ') }));
      if (x.note) c.appendChild(h('div', { class: 'k', text: '📝 ' + x.note }));
      c.appendChild(h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px' }, [
        ['👥 ग्राहक', x.customers], ['🪪 कार्ड बनाए', x.cards_made], ['💳 ऑर्डर', 'PVC ' + x.pvc + ' · NFC ' + x.nfc], ['💰 कमाया', rs(x.earned)], ['💸 दिया', rs(x.paid)], ['🔴 बाकी', rs(x.balance)]
      ].map(function (s) { return h('div', { style: 'background:#f8fafc;border-radius:10px;padding:6px;text-align:center' }, [h('div', { text: s[0], style: 'font-size:11.5px;color:#64748b' }), h('b', { text: String(s[1]), style: 'font-size:14px' })]); })));
      if (x.pending) c.appendChild(h('div', { class: 'k', style: 'margin-top:4px', text: '⏳ भुगतान बाकी वाले ऑर्डर का कमीशन: ' + rs(x.pending) }));
      /* commission */
      var p = inp('डिफ़ॉल्ट ' + df.pvc, x.comm_pvc, '100%', 'numeric'), n = inp('डिफ़ॉल्ट ' + df.nfc, x.comm_nfc, '100%', 'numeric'), m = h('div', { class: 'k' });
      c.appendChild(h('div', { style: 'margin-top:10px;font-weight:800;font-size:13.5px', text: '💰 इस रीसेलर का कमीशन (खाली = डिफ़ॉल्ट)' }));
      c.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:4px' }, [h('label', { style: 'flex:1;font-size:12.5px;font-weight:700' }, ['PVC पर ₹', p]), h('label', { style: 'flex:1;font-size:12.5px;font-weight:700' }, ['NFC पर ₹', n])]));
      function v(i) { var s = i.value.trim(); return s === '' ? -1 : parseInt(s, 10); }
      c.appendChild(bt('💾 कमीशन सेव करें', '#0f766e', '#fff', async function () { var e = await sb.rpc('lc_rs_admin_set', { p_user: x.user_id, p_code: null, p_name: null, p_city: null, p_pvc: v(p), p_nfc: v(n), p_active: null, p_note: null }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || ERR.amount; return; } m.className = 'k'; m.textContent = '✅ सेव हो गया (नए ऑर्डर पर लागू)'; setTimeout(draw, 800); }));
      c.appendChild(bt('💸 भुगतान दर्ज करें', '#16a34a', '#fff', async function () { var a = prompt(x.name + ' को कितने रुपये दिए? (सिर्फ़ हिसाब में दर्ज होगा, पैसा यहाँ से नहीं जाएगा)\nबाकी: ' + rs(x.balance), x.balance > 0 ? String(x.balance) : ''); if (!a) return; var amt = parseInt(String(a).replace(/\D/g, ''), 10); if (!amt) return; var nt = prompt('नोट (जैसे: UPI 20 Dec, नकद)', '') || ''; var e = await sb.rpc('lc_rs_admin_payout', { p_user: x.user_id, p_amount: amt, p_note: nt }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = 'दर्ज नहीं हुआ।'; return; } draw(); }));
      c.appendChild(bt(DET[x.user_id] ? '▲ बिक्री छिपाएँ' : '📋 बिक्री, ग्राहक, भुगतान', '#eef2ff', '#3730a3', function () { DET[x.user_id] = !DET[x.user_id]; draw(); }));
      c.appendChild(bt('✏️ कोड / नाम / शहर', '#f1f5f9', '#334155', async function () { var cd = prompt('रीसेलर कोड', x.code); if (cd === null) return; var nm = prompt('नाम', x.name || ''); if (nm === null) return; var ct = prompt('शहर', x.city || ''); if (ct === null) return; var nt = prompt('नोट (सिर्फ़ आपके लिए)', x.note || ''); if (nt === null) return; var e = await sb.rpc('lc_rs_admin_set', { p_user: x.user_id, p_code: cd, p_name: nm, p_city: ct, p_pvc: null, p_nfc: null, p_active: null, p_note: nt }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || 'नहीं हुआ।'; return; } draw(); }));
      c.appendChild(bt('🔗 ग्राहक जोड़ें', '#f1f5f9', '#334155', async function () { var w = prompt('ग्राहक की Gmail / मोबाइल / यूज़र नंबर'); if (!w) return; var e = await sb.rpc('lc_rs_admin_link', { p_reseller: x.user_id, p_who: w.trim() }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || 'नहीं जुड़ा।'; return; } m.className = 'k'; m.textContent = '✅ ग्राहक जुड़ गया'; setTimeout(draw, 700); }));
      c.appendChild(bt(x.active ? '⏸ बंद करें' : '▶ चालू करें', '#fff7ed', '#9a3412', async function () { await sb.rpc('lc_rs_admin_set', { p_user: x.user_id, p_code: null, p_name: null, p_city: null, p_pvc: null, p_nfc: null, p_active: !x.active, p_note: null }); draw(); }));
      c.appendChild(bt('🗑 हटाएँ', '#fff1f2', '#b00020', async function () { if (!confirm(x.name + ' को रीसेलर से हटाएँ? जिसकी बिक्री का हिसाब है, उसका खाता सिर्फ़ बंद होगा ताकि हिसाब बचा रहे।')) return; var e = await sb.rpc('lc_rs_admin_remove', { p_user: x.user_id }); if (e.data && e.data.off) alert('इसकी बिक्री का हिसाब है, इसलिए रीसेलर खाता बंद कर दिया गया।'); draw(); }));
      if (x.mobile) c.appendChild(bt('💬 WhatsApp', '#ecfdf5', '#14532d', function () { window.open('https://wa.me/91' + String(x.mobile).replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent('नमस्ते ' + (x.name || '') + ' जी 🙏\nआपका LiveCard रीसेलर पैनल: https://livecard.in/studio/reseller/\nआपका कोड: ' + x.code + '\nआपका लिंक: https://livecard.in/?rs=' + x.code), '_blank'); }));
      c.appendChild(m);
      if (DET[x.user_id]) { var dd = h('div', { style: 'margin-top:10px;border-top:1px dashed #cbd5e1;padding-top:8px' }, [h('div', { class: 'k', text: 'लोड हो रहा है…' })]); c.appendChild(dd); detail(x, dd); }
      return c;
    }
    async function detail(x, dd) {
      var r = await sb.rpc('lc_rs_admin_detail', { p_user: x.user_id }); var L = r && r.data; dd.textContent = '';
      if (!L) { dd.appendChild(h('div', { class: 'e', text: 'नहीं खुला।' })); return; }
      var S = { pending: '⏳ भुगतान बाकी', earned: '✅ कमाया', cancelled: '❌ रद्द' };
      dd.appendChild(h('b', { text: '💳 बिक्री (' + L.sales.length + ')' }));
      if (!L.sales.length) dd.appendChild(h('div', { class: 'k', text: 'अभी कोई बिक्री नहीं।' }));
      L.sales.forEach(function (s) {
        var it = []; if (s.pvc) it.push('PVC × ' + s.pvc); if (s.nfc) it.push('NFC × ' + s.nfc);
        var row = h('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;border-top:1px solid #eee;padding:6px 0;font-size:13px' }, [
          h('b', { text: '#' + s.order }), h('span', { text: S[s.state] || s.state }), h('span', { text: (s.self ? 'खुद' : s.cust) + ' · ' + it.join(', ') + ' · ' + rs(s.sale) + ' · ' + dt(s.at), style: 'color:#64748b;flex:1;min-width:140px' }),
          h('b', { text: rs(s.commission) + (s.adjusted ? ' ✏️' : ''), style: 'color:#0f766e' })]);
        row.appendChild(bt('बदलें', '#f1f5f9', '#334155', async function () { var a = prompt('ऑर्डर #' + s.order + ' का कमीशन (₹)', String(s.commission)); if (a === null) return; var e = await sb.rpc('lc_rs_admin_sale_set', { p_id: s.id, p_commission: parseInt(a, 10) }); if (e.error || !e.data || !e.data.ok) { alert(ERR.amount); return; } draw(); }));
        dd.appendChild(row);
      });
      dd.appendChild(h('b', { text: '💸 दर्ज भुगतान (' + L.payouts.length + ')', style: 'display:block;margin-top:10px' }));
      L.payouts.forEach(function (p) { var row = h('div', { style: 'display:flex;gap:6px;align-items:center;border-top:1px solid #eee;padding:6px 0;font-size:13px' }, [h('b', { text: rs(p.amount) }), h('span', { text: dt(p.at) + (p.note ? ' · ' + p.note : ''), style: 'flex:1;color:#64748b' })]); row.appendChild(bt('🗑', '#fff1f2', '#b00020', async function () { if (!confirm(rs(p.amount) + ' वाला भुगतान हिसाब से हटाएँ?')) return; await sb.rpc('lc_rs_admin_payout_del', { p_id: p.id }); draw(); })); dd.appendChild(row); });
      dd.appendChild(h('b', { text: '👥 ग्राहक (' + L.customers.length + ')', style: 'display:block;margin-top:10px' }));
      var VIA = { link: 'लिंक से', card: 'बनाए कार्ड से', admin: 'एडमिन ने जोड़ा' };
      L.customers.forEach(function (u) { var row = h('div', { style: 'display:flex;gap:6px;align-items:center;border-top:1px solid #eee;padding:6px 0;font-size:13px' }, [h('span', { text: (u.name || '-') + (u.mobile ? ' · ' + u.mobile : '') + ' · ' + (VIA[u.via] || '') + ' · ' + dt(u.at), style: 'flex:1' })]); row.appendChild(bt('हटाएँ', '#fff1f2', '#b00020', async function () { if (!confirm((u.name || 'ग्राहक') + ' को इस रीसेलर से अलग करें?')) return; await sb.rpc('lc_rs_admin_unlink', { p_customer: u.id }); draw(); })); dd.appendChild(row); });
      dd.appendChild(h('b', { text: '🪪 बनाए कार्ड (' + L.cards.length + ')', style: 'display:block;margin-top:10px' }));
      L.cards.slice(0, 50).forEach(function (z) { dd.appendChild(h('div', { style: 'border-top:1px solid #eee;padding:6px 0;font-size:13px', text: (z.name || '-') + ' · ' + (z.status === 'published' ? '🟢 लाइव' : '📝 ड्राफ़्ट') + ' · ' + (z.claimed_at ? '✅ ग्राहक के पास' : '⏳ रीसेलर के पास') + (z.slug ? ' · livecard.in/v/' + z.slug : '') })); });
    }
    draw();
    window.__lcRsAdmDraw = draw;
  }
  window.LCRsAdmin = { mount: mount };
})();
