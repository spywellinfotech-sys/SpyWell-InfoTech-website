/* LiveCard admin: resellers and their commission (20 Dec 2026, compact + search 21 Dec 2026).
   21 Dec 2026 John: "Reseller panel ko admin panel me compact kar do", "Or Search karne ka system bhi bana do".
   LCRsAdmin.mount(sb, box) draws one collapsible box on the admin panel:
   numbers on top, one search (resellers, their orders, customers, cards, requests, invites),
   4 tool buttons (requests, invite, add, default commission) that open one at a time,
   and a short row per reseller that opens on tap (numbers, commission, payouts, orders / customers / cards tabs).
   Payouts are records only, no money moves. Nothing here sends a message by itself. */
(function () {
  function h(t, a, ch) { var e = document.createElement(t); a = a || {}; for (var k in a) { if (a[k] == null) continue; if (k === 'text') e.textContent = a[k]; else if (k.slice(0, 2) === 'on') e[k] = a[k]; else e.setAttribute(k, a[k]); } (ch || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function rs(n) { return '₹' + (+n || 0).toLocaleString('en-IN'); }
  function dt(s) { try { return new Date(s).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function bt(t, bg, fg, f) { return h('button', { type: 'button', text: t, style: 'flex:none;width:auto;margin:6px 6px 0 0;min-height:0;padding:7px 10px;border-radius:10px;font-size:12.5px;font-weight:800;border:0;background:' + bg + ';color:' + fg, onclick: f }); }
  function inp(ph, v, w, mode) { var i = h('input', { placeholder: ph, inputmode: mode || null, style: 'width:' + (w || '100%') + ';padding:8px 10px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:15px;margin:0;box-sizing:border-box' }); if (v != null) i.value = v; return i; }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ''); }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function hit(q, parts) { if (!q) return true; var t = norm(parts.join(' ')), d = digits(q); if (t.indexOf(norm(q)) >= 0) return true; return d.length >= 3 && digits(parts.join(' ')).indexOf(d) >= 0; }
  function waTo(mob, txt) { window.open('https://wa.me/91' + String(mob).replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(txt), '_blank'); }
  function copy(txt, m) { try { navigator.clipboard.writeText(txt); if (m) { m.className = 'k'; m.textContent = '✅ कॉपी हो गया'; } } catch (x) { prompt('कॉपी करें', txt); } }
  var ERR = { notfound: 'यह यूज़र नहीं मिला। पहले वह LiveCard पर लॉग इन करे, फिर उसकी Gmail / मोबाइल / यूज़र नंबर डालें।', many: 'इस नंबर के एक से ज़्यादा खाते हैं। Gmail से जोड़ें।', code: 'कोड 3 से 12 अक्षर/अंक का हो (A-Z, 0-9)।', code_taken: 'यह कोड पहले से किसी और का है।', amount: 'रकम सही लिखें (0 से 5000)।', nouser: 'ग्राहक नहीं मिला।', isrs: 'यह खुद रीसेलर है।' };
  var ST = { open: '⏳ खुला नहीं', used: '✅ रीसेलर बन गए', expired: '⌛ पुराना', cancelled: '✖ रद्द' };
  var KIND = { reseller: '🤝 रीसेलर', order: '💳 ऑर्डर', customer: '👥 ग्राहक', card: '🪪 कार्ड' };
  function invMsg(nm, url) { return 'नमस्ते ' + nm + ' जी 🙏\nआपको LiveCard रीसेलर बनने का न्योता है। इस लिंक को खोलें, लॉग इन करें और "रीसेलर बनें" दबाएँ:\n' + url + '\n\nइसके बाद आप अपने शहर में डिजिटल विज़िटिंग कार्ड और PVC/NFC स्मार्ट कार्ड बनाकर हर कार्ड पर कमीशन कमा सकते हैं।'; }

  function mount(sb, box) {
    var open = false; try { open = localStorage.getItem('lc_adm_rs') === '1' || location.hash === '#resellers'; } catch (e) { }
    var W = h('div', { id: 'resellers', style: 'margin:12px 0 4px;border-radius:16px;overflow:hidden;border:1.5px solid #5eead4;background:#fff' });
    var ar = h('span', { style: 'font-size:14px;flex:none' }), sub = h('span', { text: 'रीसेलर जोड़ें · कमीशन तय करें · ऑर्डर और भुगतान', style: 'display:block;font-size:11.5px;opacity:.92;line-height:1.3' });
    var hd = h('div', { style: 'display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;background:linear-gradient(135deg,#134e4a,#0f766e);color:#fff' },
      [h('span', { text: '🤝', style: 'font-size:22px' }), h('div', { style: 'flex:1;min-width:0' }, [h('b', { text: 'रीसेलर और कमीशन कंट्रोल', style: 'display:block;font-size:16px' }), sub]), ar]);
    var B = h('div', { style: 'padding:8px 10px 12px;background:#f8fafc' });
    var loaded = false;
    function setOpen(v) { open = !!v; try { localStorage.setItem('lc_adm_rs', open ? '1' : '0'); } catch (e) { } B.hidden = !open; ar.textContent = open ? '▲' : '▼'; if (open && !loaded) draw(); }
    hd.onclick = function () { setOpen(!open); };
    W.appendChild(hd); W.appendChild(B); box.appendChild(W); B.hidden = !open; ar.textContent = open ? '▲' : '▼';
    function goHere() { setOpen(true); setTimeout(function () { try { W.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { } }, 350); }
    function hashGo() { if (location.hash === '#resellers') goHere(); else if (location.hash === '#resellers-add') { S.tool = 'add'; try { openTool('add', true); } catch (e) { } goHere(); } }
    setTimeout(hashGo, 0);
    window.addEventListener('hashchange', hashGo);

    /* state that survives a redraw */
    var S = { q: '', tool: '', filter: 'all', openRow: {}, tab: {}, more: {}, allInv: false };
    var D = null, RS = [], RQ = [], IL = [], DET = {}, LIST = null, HITS = null, CNT = null, TOOLBOX = null, toolBtns = {}, srT = null, srN = 0;

    async function draw() {
      loaded = true;
      var r = await sb.rpc('lc_rs_admin_list'), q = await sb.rpc('lc_rs_admin_requests'), inv = await sb.rpc('lc_rs_admin_invites');
      B.textContent = '';
      if (r.error || !r.data) { B.appendChild(h('div', { class: 'e', text: 'रीसेलर लिस्ट नहीं खुली।' })); return; }
      D = r.data; RS = D.resellers || []; RQ = (q && q.data) || []; IL = (inv && inv.data) || []; DET = {};
      var NEW = RQ.filter(function (x) { return x.status === 'new'; }), OPENI = IL.filter(function (x) { return x.state === 'open'; });
      var act = RS.filter(function (x) { return x.active; }).length;
      var due = RS.reduce(function (a, x) { return a + (x.balance > 0 ? x.balance : 0); }, 0);
      var paid = RS.reduce(function (a, x) { return a + (+x.paid || 0); }, 0);
      var pv = RS.reduce(function (a, x) { return a + (+x.pvc || 0); }, 0), nf = RS.reduce(function (a, x) { return a + (+x.nfc || 0); }, 0);
      var pend = RS.reduce(function (a, x) { return a + (+x.pending || 0); }, 0);
      sub.textContent = act + ' रीसेलर · बाकी कमीशन ' + rs(due) + (NEW.length ? ' · 🆕 ' + NEW.length + ' अनुरोध' : '');

      /* 1. numbers on top */
      function tile(l, v, s, bg, fg, f) { var t = h('div', { style: 'min-width:0;padding:7px 4px;border-radius:12px;text-align:center;background:' + bg + ';color:' + fg + (f ? ';cursor:pointer' : '') }, [h('div', { text: l, style: 'font-size:11px;font-weight:700;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }), h('div', { text: v, style: 'font-size:17px;font-weight:900;line-height:1.25' }), s ? h('div', { text: s, style: 'font-size:10.5px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }) : null]); if (f) t.onclick = f; return t; }
      B.appendChild(h('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:6px' }, [
        tile('रीसेलर', act + (RS.length > act ? '/' + RS.length : ''), 'चालू', '#ccfbf1', '#134e4a', function () { setFilter('active'); }),
        tile('बाकी कमीशन', rs(due), 'दिया ' + rs(paid), '#fee2e2', '#7f1d1d', function () { setFilter('due'); }),
        tile('बिके कार्ड', String(pv + nf), 'PVC ' + pv + ' · NFC ' + nf, '#e0e7ff', '#312e81'),
        tile('अनुरोध', String(NEW.length), OPENI.length + ' इनवाइट खुले', NEW.length ? '#fef3c7' : '#f1f5f9', NEW.length ? '#78350f' : '#334155', function () { openTool(NEW.length ? 'req' : 'inv'); })]));
      if (pend) B.appendChild(h('div', { class: 'k', style: 'font-size:12px;margin-top:5px;color:#64748b', text: '⏳ भुगतान बाकी वाले ऑर्डर का कमीशन: ' + rs(pend) + ' (पैसा आने पर "बाकी" में जुड़ेगा)' }));

      /* 2. search */
      var sIn = h('input', { type: 'search', placeholder: '🔍 नाम, मोबाइल, कोड, शहर, ऑर्डर नंबर, ग्राहक या कार्ड', style: 'width:100%;padding:10px 12px;border:1.5px solid #5eead4;border-radius:12px;font-size:15px;margin:8px 0 0;box-sizing:border-box;background:#fff' });
      sIn.value = S.q;
      sIn.oninput = function () { S.q = sIn.value.trim(); if (S.tool === 'req' || S.tool === 'inv') openTool(S.tool, true); renderList(); serverSearch(); };
      B.appendChild(sIn);
      HITS = h('div'); B.appendChild(HITS);

      /* 3. tools: 4 buttons, one panel open at a time */
      var TB = h('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px' });
      toolBtns = {};
      [['req', '🆕', 'अनुरोध', NEW.length], ['inv', '📨', 'इनवाइट', OPENI.length], ['add', '➕', 'जोड़ें', 0], ['def', '💰', 'कमीशन', 0]].forEach(function (t) {
        var b = h('div', { style: 'position:relative;cursor:pointer;border-radius:12px;padding:7px 2px;text-align:center;font-weight:800;font-size:12px;border:1.5px solid #99f6e4;background:#fff;color:#134e4a' }, [h('div', { text: t[1], style: 'font-size:18px;line-height:1.2' }), h('div', { text: t[2] })]);
        if (t[3]) b.appendChild(h('span', { text: String(t[3]), style: 'position:absolute;top:3px;right:5px;background:#f59e0b;color:#fff;border-radius:9px;padding:0 6px;font-size:11px;font-weight:900' }));
        b.onclick = function () { openTool(S.tool === t[0] ? '' : t[0]); };
        toolBtns[t[0]] = b; TB.appendChild(b);
      });
      B.appendChild(TB);
      TOOLBOX = h('div'); B.appendChild(TOOLBOX);
      openTool(S.tool, true);

      /* 4. list with filter chips */
      var FC = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px' });
      var FL = [['all', 'सभी'], ['active', 'चालू'], ['off', 'बंद'], ['due', 'कमीशन बाकी']];
      FL.forEach(function (f) { var c = h('span', { text: f[1], 'data-f': f[0], style: 'cursor:pointer;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:800' }); c.onclick = function () { setFilter(f[0]); }; FC.appendChild(c); });
      CNT = h('span', { style: 'margin-left:auto;font-size:12px;color:#64748b;font-weight:700' }); FC.appendChild(CNT);
      B.appendChild(FC); B._fc = FC;
      LIST = h('div'); B.appendChild(LIST);
      renderList();
      if (S.q) serverSearch();
    }

    function setFilter(f) { S.filter = f; renderList(); try { LIST.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { } }
    function openTool(k, silent) {
      S.tool = k || ''; if (!TOOLBOX) return; TOOLBOX.textContent = '';
      Object.keys(toolBtns).forEach(function (t) { var on = t === S.tool; toolBtns[t].style.background = on ? '#0f766e' : '#fff'; toolBtns[t].style.color = on ? '#fff' : '#134e4a'; });
      if (!S.tool) return;
      var p = S.tool === 'req' ? toolReq() : S.tool === 'inv' ? toolInv() : S.tool === 'add' ? toolAdd() : toolDef();
      TOOLBOX.appendChild(p);
      if (!silent) setTimeout(function () { try { p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { } }, 50);
    }
    function panel(title, border) { var c = h('div', { class: 'card', style: 'border:1.5px solid ' + (border || '#14b8a6') + ';margin-top:8px' }); c.appendChild(h('b', { text: title })); return c; }

    function toolReq() {
      var NEW = RQ.filter(function (x) { return x.status === 'new' && hit(S.q, [x.name, x.shop, x.city, x.mobile, x.email, x.uno]); });
      var rc = panel('🆕 रीसेलर बनने के अनुरोध (' + NEW.length + ')', '#f59e0b');
      if (!NEW.length) rc.appendChild(h('div', { class: 'k', text: S.q ? 'खोज से कोई नया अनुरोध नहीं मिला।' : 'अभी कोई नया अनुरोध नहीं।' }));
      NEW.forEach(function (x) {
        var d = h('div', { style: 'border-top:1px solid #eee;margin-top:6px;padding-top:6px' });
        d.appendChild(h('b', { text: x.name + (x.shop ? ' · ' + x.shop : ''), style: 'font-size:14px' }));
        d.appendChild(h('div', { class: 'k', text: '📍 ' + x.city + ' · 📞 ' + x.mobile + (x.email ? ' · ' + x.email : '') + (x.uno ? ' · यूज़र ' + x.uno : '') + ' · ' + dt(x.at) }));
        var m = h('div', { class: 'k' });
        d.appendChild(bt('✅ मंज़ूर', '#16a34a', '#fff', async function () { var c = prompt('रीसेलर कोड (खाली छोड़ें तो अपने-आप बनेगा)', ''); if (c === null) return; var e = await sb.rpc('lc_rs_admin_request_set', { p_id: x.id, p_ok: true, p_code: c.trim() || null }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || 'नहीं हो पाया।'; return; } draw(); }));
        d.appendChild(bt('✖ मना', '#fff1f2', '#7a0a10', async function () { if (!confirm(x.name + ' का अनुरोध मना करें?')) return; await sb.rpc('lc_rs_admin_request_set', { p_id: x.id, p_ok: false, p_code: null }); draw(); }));
        d.appendChild(bt('💬 WhatsApp', '#ecfdf5', '#14532d', function () { waTo(x.mobile, 'नमस्ते ' + x.name + ' जी 🙏 LiveCard रीसेलर अनुरोध के बारे में बात करनी है।'); }));
        d.appendChild(bt('📞 कॉल', '#eef2ff', '#3730a3', function () { location.href = 'tel:+91' + digits(x.mobile).slice(-10); }));
        d.appendChild(m); rc.appendChild(d);
      });
      var OLD = RQ.filter(function (x) { return x.status !== 'new'; });
      if (OLD.length) rc.appendChild(h('div', { class: 'k', style: 'margin-top:6px', text: 'पहले के फ़ैसले: ' + OLD.length }));
      return rc;
    }

    function toolInv() {
      var D0 = D.defaults;
      var iv = panel('📨 रीसेलर इनवाइट करें');
      iv.appendChild(h('div', { class: 'k', style: 'font-size:12px', text: 'नाम और मोबाइल भरें, लिंक बनेगा। आप उसे WhatsApp पर भेजें। वह लॉग इन करके एक टैप में रीसेलर बनेगा। लिंक 30 दिन, एक बार चलेगा।' }));
      var iN = inp('⭐ नाम'), iM = inp('⭐ मोबाइल नंबर', null, '100%', 'numeric'), iC = inp('शहर', null, '48%'), iK = inp('कोड (खाली = अपने-आप)', null, '48%'), iP = inp('डिफ़ॉल्ट ' + D0.pvc, null, '100%', 'numeric'), iF = inp('डिफ़ॉल्ट ' + D0.nfc, null, '100%', 'numeric'), im = h('div', { class: 'k' }), iOut = h('div');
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
      iv.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:6px' }, [iN, iM]));
      iv.appendChild(h('div', { style: 'display:flex;gap:8px;justify-content:space-between;margin-top:6px' }, [iC, iK]));
      iv.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:6px' }, [h('label', { style: 'flex:1;font-size:12px;font-weight:700' }, ['PVC कमीशन ₹', iP]), h('label', { style: 'flex:1;font-size:12px;font-weight:700' }, ['NFC कमीशन ₹', iF])]));
      iv.appendChild(bt('📨 इनवाइट लिंक बनाएँ', '#0f766e', '#fff', async function () {
        im.className = 'k'; im.textContent = ''; var mob = iM.value.replace(/\D/g, '').slice(-10);
        if (iN.value.trim().length < 2) { im.className = 'e'; im.textContent = 'नाम लिखें।'; return; } if (!/^[6-9]\d{9}$/.test(mob)) { im.className = 'e'; im.textContent = 'सही 10 अंकों का मोबाइल नंबर लिखें।'; return; }
        function nv(i) { var s = i.value.trim(); return s === '' ? null : parseInt(s, 10); }
        var e = await sb.rpc('lc_rs_admin_invite_create', { p_name: iN.value.trim(), p_mobile: mob, p_city: iC.value.trim() || null, p_code: iK.value.trim() || null, p_pvc: nv(iP), p_nfc: nv(iF) });
        if (e.error || !e.data || !e.data.ok) { im.className = 'e'; im.textContent = ({ name: 'नाम लिखें।', mobile: 'सही मोबाइल नंबर लिखें।' })[e.data && e.data.error] || ERR[e.data && e.data.error] || 'लिंक नहीं बना।'; return; }
        var nm = iN.value.trim(), url = e.data.url; iOut.textContent = '';
        iOut.appendChild(h('div', { style: 'margin-top:8px;background:#f0fdfa;border-radius:10px;padding:8px;font-size:13px;word-break:break-all', text: '✅ लिंक बन गया: ' + url }));
        iOut.appendChild(bt('💬 ' + nm + ' को WhatsApp पर भेजें', '#16a34a', '#fff', function () { waTo(mob, invMsg(nm, url)); }));
        iOut.appendChild(bt('📋 लिंक कॉपी', '#f1f5f9', '#334155', function () { copy(url, im); }));
        [iN, iM, iC, iK, iP, iF].forEach(function (i) { i.value = ''; });
      }));
      iv.appendChild(im); iv.appendChild(iOut);
      /* sent invites: open ones first, the rest behind a tap; search filters them too */
      var L = IL.filter(function (x) { return hit(S.q, [x.name, x.mobile, x.city, x.code, x.used_name]); });
      var shown = (S.allInv || S.q) ? L : L.filter(function (x) { return x.state === 'open'; });
      if (IL.length) {
        var hdr = h('div', { style: 'display:flex;align-items:center;margin-top:10px' }, [h('b', { text: 'भेजे गए इनवाइट (' + L.length + ')', style: 'flex:1;font-size:13px' })]);
        if (!S.q && L.length > shown.length) hdr.appendChild(h('span', { text: S.allInv ? 'सिर्फ़ खुले' : 'सभी दिखाएँ', style: 'cursor:pointer;color:#0f766e;font-weight:800;font-size:12.5px', onclick: function () { S.allInv = !S.allInv; openTool('inv', true); } }));
        else if (S.allInv && !S.q) hdr.appendChild(h('span', { text: 'सिर्फ़ खुले', style: 'cursor:pointer;color:#0f766e;font-weight:800;font-size:12.5px', onclick: function () { S.allInv = false; openTool('inv', true); } }));
        iv.appendChild(hdr);
        if (!shown.length) iv.appendChild(h('div', { class: 'k', text: S.q ? 'खोज से कोई इनवाइट नहीं मिला।' : 'कोई खुला इनवाइट नहीं।' }));
        shown.slice(0, 40).forEach(function (x) {
          var url = 'https://livecard.in/studio/reseller/?inv=' + x.token;
          var row = h('div', { style: 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;border-top:1px solid #eee;padding:4px 0;font-size:12.5px' }, [h('div', { style: 'flex:1;min-width:150px' }, [h('b', { text: x.name }), h('span', { text: ' · ' + x.mobile + (x.city ? ' · ' + x.city : '') + ' · ' + (ST[x.state] || x.state) + (x.used_name ? ' (' + x.used_name + ')' : '') + ' · ' + dt(x.at), style: 'color:#64748b' })])]);
          if (x.state === 'open') {
            row.appendChild(bt('💬 फिर भेजें', '#ecfdf5', '#14532d', function () { waTo(x.mobile, invMsg(x.name, url)); }));
            row.appendChild(bt('📋', '#f1f5f9', '#334155', function () { copy(url); }));
            row.appendChild(bt('✖', '#fff1f2', '#b00020', async function () { if (!confirm(x.name + ' का इनवाइट लिंक रद्द करें?')) return; await sb.rpc('lc_rs_admin_invite_cancel', { p_id: x.id }); draw(); }));
          }
          iv.appendChild(row);
        });
      }
      return iv;
    }

    function toolAdd() {
      var ad = panel('➕ नया रीसेलर जोड़ें');
      ad.appendChild(h('div', { class: 'k', style: 'font-size:12px', text: 'जो LiveCard पर लॉग इन कर चुका है, उसकी Gmail, मोबाइल या यूज़र नंबर लिखें। जो अभी नहीं जुड़ा, उसे 📨 इनवाइट भेजें।' }));
      var w1 = inp('Gmail / मोबाइल / यूज़र नंबर'), c1 = inp('कोड (खाली = अपने-आप)', null, '48%'), ci = inp('शहर', null, '48%'), am = h('div', { class: 'k' });
      ad.appendChild(h('div', { style: 'margin-top:6px' }, [w1])); ad.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:6px;justify-content:space-between' }, [c1, ci]));
      ad.appendChild(bt('➕ रीसेलर बनाएँ', '#0f766e', '#fff', async function () { if (!w1.value.trim()) { am.className = 'e'; am.textContent = 'Gmail / मोबाइल / यूज़र नंबर लिखें।'; return; } var e = await sb.rpc('lc_rs_admin_add', { p_who: w1.value.trim(), p_code: c1.value.trim() || null, p_name: null, p_city: ci.value.trim() || null, p_pvc: null, p_nfc: null }); if (e.error || !e.data || !e.data.ok) { am.className = 'e'; am.textContent = ERR[e.data && e.data.error] || 'नहीं जुड़ पाया।'; return; } am.className = 'k'; am.textContent = '✅ जुड़ गया, कोड ' + e.data.code; setTimeout(draw, 700); }));
      ad.appendChild(am);
      return ad;
    }

    function toolDef() {
      var dc = panel('💰 डिफ़ॉल्ट कमीशन (हर कार्ड पर)');
      dc.appendChild(h('div', { class: 'k', style: 'font-size:12px', text: 'जिस रीसेलर का अलग कमीशन नहीं है, उसे यही मिलेगा। बदलाव सिर्फ़ नए ऑर्डर पर लागू होगा।' }));
      var p1 = inp('PVC', D.defaults.pvc, '100%', 'numeric'), n1 = inp('NFC', D.defaults.nfc, '100%', 'numeric'), i1 = inp('%', D.defaults.inv_pct == null ? 10 : D.defaults.inv_pct, '100%', 'numeric'), dm = h('div', { class: 'k' });
      dc.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:6px' }, [h('label', { style: 'flex:1;font-weight:700;font-size:12px' }, ['PVC (₹699) पर ₹', p1]), h('label', { style: 'flex:1;font-weight:700;font-size:12px' }, ['NFC (₹1199) पर ₹', n1]), h('label', { style: 'flex:1;font-weight:700;font-size:12px' }, ['💌 इन्विटेशन शुल्क का %', i1])]));
      dc.appendChild(bt('💾 सेव करें', '#0f766e', '#fff', async function () { var e = await sb.rpc('lc_rs_admin_defaults', { p_pvc: parseInt(p1.value, 10), p_nfc: parseInt(n1.value, 10), p_inv_pct: parseInt(i1.value, 10) }); if (e.error || !e.data || !e.data.ok) { dm.className = 'e'; dm.textContent = ERR.amount; return; } dm.className = 'k'; dm.textContent = '✅ सेव हो गया'; setTimeout(draw, 700); }));
      dc.appendChild(dm);
      return dc;
    }

    /* list */
    function renderList() {
      if (!LIST) return;
      [].forEach.call(B._fc.querySelectorAll('[data-f]'), function (c) { var on = c.getAttribute('data-f') === S.filter; c.style.background = on ? '#0f766e' : '#e2e8f0'; c.style.color = on ? '#fff' : '#334155'; });
      var L = RS.filter(function (x) {
        if (S.filter === 'active' && !x.active) return false; if (S.filter === 'off' && x.active) return false; if (S.filter === 'due' && !(x.balance > 0)) return false;
        return hit(S.q, [x.name, x.code, x.city, x.mobile, x.email, x.uno, x.note]) || (HITS && HITS._rids && HITS._rids[x.user_id]);
      });
      CNT.textContent = L.length + ' / ' + RS.length;
      LIST.textContent = '';
      if (!RS.length) { LIST.appendChild(h('div', { class: 'k', style: 'text-align:center;padding:8px', text: 'अभी कोई रीसेलर नहीं। ऊपर 📨 इनवाइट से जोड़ें।' })); return; }
      if (!L.length) { LIST.appendChild(h('div', { class: 'k', style: 'text-align:center;padding:8px', text: 'इस खोज / फ़िल्टर में कोई रीसेलर नहीं।' })); return; }
      L.forEach(function (x) { LIST.appendChild(row(x)); });
    }

    async function serverSearch() {
      clearTimeout(srT); var q = S.q;
      if (q.length < 2) { HITS.textContent = ''; HITS._rids = null; return; }
      srT = setTimeout(async function () {
        var n = ++srN, r = await sb.rpc('lc_rs_admin_search', { p_q: q }); if (n !== srN || q !== S.q) return;
        HITS.textContent = ''; HITS._rids = {};
        var L = ((r && r.data && r.data.hits) || []).filter(function (x) { return x.kind !== 'reseller'; });
        L.forEach(function (x) { HITS._rids[x.rid] = 1; });
        if (L.length) {
          var c = h('div', { class: 'card', style: 'border:1.5px solid #a5b4fc;padding:6px 10px' }, [h('b', { text: '🔍 ऑर्डर, ग्राहक और कार्ड में मिले (' + L.length + ')', style: 'font-size:13px' })]);
          L.slice(0, 30).forEach(function (x) {
            var it = h('div', { style: 'border-top:1px solid #eee;padding:5px 0;font-size:12.5px;cursor:pointer' }, [h('span', { text: (KIND[x.kind] || '') + ' ', style: 'font-weight:800;color:#3730a3' }), h('b', { text: x.title }), h('span', { text: (x.sub ? ' · ' + x.sub : '') + (x.at ? ' · ' + dt(x.at) : ''), style: 'color:#64748b' }), h('div', { text: '→ रीसेलर: ' + (x.rname || '') + ' (' + x.rcode + ')', style: 'color:#0f766e;font-weight:700;font-size:12px' })]);
            it.onclick = function () { S.openRow[x.rid] = true; S.tab[x.rid] = x.kind === 'order' ? 'sales' : x.kind === 'customer' ? 'cust' : x.kind === 'card' ? 'cards' : S.tab[x.rid]; S.filter = 'all'; renderList(); var el = document.getElementById('rsrow-' + x.rid); if (el) try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { } };
            c.appendChild(it);
          });
          HITS.appendChild(c);
        }
        renderList();
      }, 300);
    }

    function row(x) {
      var df = D.defaults, isOpen = !!S.openRow[x.user_id];
      var c = h('div', { id: 'rsrow-' + x.user_id, class: 'card', style: 'padding:0;overflow:hidden;border-left:5px solid ' + (x.active ? '#14b8a6' : '#cbd5e1') });
      var top = h('div', { style: 'display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer' }, [
        h('div', { style: 'flex:1;min-width:0' }, [
          h('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, [h('b', { text: x.name || '-', style: 'font-size:14.5px' }), h('span', { text: x.code, style: 'background:#f0fdfa;color:#134e4a;border-radius:8px;padding:1px 7px;font-weight:900;font-size:11.5px' }), x.active ? null : h('span', { text: '⏸ बंद', style: 'font-size:11.5px;font-weight:800;color:#64748b' })]),
          h('div', { text: [x.city, x.mobile, 'PVC ' + (x.pvc || 0) + ' · NFC ' + (x.nfc || 0), (x.customers || 0) + ' ग्राहक'].filter(Boolean).join(' · '), style: 'font-size:12px;color:#64748b;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' })]),
        h('div', { style: 'text-align:right;flex:none' }, [h('div', { text: rs(x.balance), style: 'font-weight:900;font-size:14px;color:' + (x.balance > 0 ? '#b91c1c' : '#0f766e') }), h('div', { text: x.balance > 0 ? 'बाकी' : 'हिसाब साफ़', style: 'font-size:10.5px;color:#64748b' })]),
        h('span', { text: isOpen ? '▲' : '▼', style: 'font-size:12px;color:#64748b;flex:none' })]);
      top.onclick = function () { S.openRow[x.user_id] = !isOpen; var n = row(x); c.replaceWith(n); };
      c.appendChild(top);
      if (!isOpen) return c;
      var body = h('div', { style: 'padding:0 10px 10px;border-top:1px solid #f1f5f9' });
      body.appendChild(h('div', { class: 'k', style: 'font-size:12px;margin-top:6px', text: [x.email || '', x.uno ? 'यूज़र ' + x.uno : '', 'जुड़े ' + dt(x.since)].filter(Boolean).join(' · ') }));
      if (x.note) body.appendChild(h('div', { class: 'k', style: 'font-size:12px', text: '📝 ' + x.note }));
      body.appendChild(h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:6px' }, [
        ['🪪 कार्ड बनाए', x.cards_made + (x.cards_waiting ? ' (' + x.cards_waiting + ' बाकी)' : '')], ['💳 ऑर्डर', x.orders || 0], ['🛒 बिक्री', rs(x.sales_inr)], ['💰 कमाया', rs(x.earned)], ['💸 दिया', rs(x.paid)], ['⏳ आने वाला', rs(x.pending)]
      ].map(function (s) { return h('div', { style: 'background:#f8fafc;border-radius:9px;padding:4px;text-align:center' }, [h('div', { text: s[0], style: 'font-size:10.5px;color:#64748b' }), h('b', { text: String(s[1]), style: 'font-size:13px' })]); })));
      /* commission in one line */
      var dpi = df.inv_pct == null ? 10 : df.inv_pct; var p = inp('डिफ़ॉल्ट ' + df.pvc, x.comm_pvc, '100%', 'numeric'), n = inp('डिफ़ॉल्ट ' + df.nfc, x.comm_nfc, '100%', 'numeric'), iv = inp('डिफ़ॉल्ट ' + dpi, x.comm_inv_pct, '100%', 'numeric'), m = h('div', { class: 'k' });
      function v(i) { var s = i.value.trim(); return s === '' ? -1 : parseInt(s, 10); }
      var sv = bt('💾', '#0f766e', '#fff', async function () { var e = await sb.rpc('lc_rs_admin_set', { p_user: x.user_id, p_code: null, p_name: null, p_city: null, p_pvc: v(p), p_nfc: v(n), p_active: null, p_note: null, p_inv_pct: v(iv) }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || ERR.amount; return; } m.className = 'k'; m.textContent = '✅ कमीशन सेव (नए ऑर्डर पर लागू)'; setTimeout(draw, 800); });
      sv.style.margin = '0'; sv.style.alignSelf = 'flex-end'; sv.style.padding = '9px 12px';
      body.appendChild(h('div', { style: 'display:flex;gap:6px;margin-top:8px;align-items:flex-end' }, [h('label', { style: 'flex:1;font-size:11.5px;font-weight:700' }, ['PVC कमीशन ₹', p]), h('label', { style: 'flex:1;font-size:11.5px;font-weight:700' }, ['NFC कमीशन ₹', n]), h('label', { style: 'flex:1;font-size:11.5px;font-weight:700' }, ['💌 इन्विटेशन %', iv]), sv]));
      body.appendChild(h('div', { style: 'font-size:11px;color:#94a3b8;margin-top:2px', text: 'खाली = डिफ़ॉल्ट (PVC ₹' + df.pvc + ' · NFC ₹' + df.nfc + ' · इन्विटेशन ' + dpi + '%)' }));
      /* main actions */
      var acts = h('div', { style: 'display:flex;flex-wrap:wrap' });
      acts.appendChild(bt('💸 भुगतान दर्ज', '#16a34a', '#fff', async function () { var a = prompt(x.name + ' को कितने रुपये दिए? (सिर्फ़ हिसाब में दर्ज होगा, पैसा यहाँ से नहीं जाएगा)\nबाकी: ' + rs(x.balance), x.balance > 0 ? String(x.balance) : ''); if (!a) return; var amt = parseInt(String(a).replace(/\D/g, ''), 10); if (!amt) return; var nt = prompt('नोट (जैसे: UPI 20 Dec, नकद)', '') || ''; var e = await sb.rpc('lc_rs_admin_payout', { p_user: x.user_id, p_amount: amt, p_note: nt }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = 'दर्ज नहीं हुआ।'; return; } draw(); }));
      if (x.mobile) {
        acts.appendChild(bt('💬 WhatsApp', '#ecfdf5', '#14532d', function () { waTo(x.mobile, 'नमस्ते ' + (x.name || '') + ' जी 🙏\nआपका LiveCard रीसेलर पैनल: https://livecard.in/studio/reseller/\nआपका कोड: ' + x.code + '\nआपका लिंक: https://livecard.in/?rs=' + x.code); }));
        acts.appendChild(bt('📞 कॉल', '#eef2ff', '#3730a3', function () { location.href = 'tel:+91' + digits(x.mobile).slice(-10); }));
      }
      acts.appendChild(bt('🔗 लिंक कॉपी', '#f1f5f9', '#334155', function () { copy('https://livecard.in/?rs=' + x.code, m); }));
      acts.appendChild(bt(S.more[x.user_id] ? '▲ कम' : '⋯ और', '#f1f5f9', '#334155', function () { S.more[x.user_id] = !S.more[x.user_id]; c.replaceWith(row(x)); }));
      body.appendChild(acts);
      if (S.more[x.user_id]) {
        var more = h('div', { style: 'display:flex;flex-wrap:wrap;background:#f8fafc;border-radius:10px;padding:0 6px 6px;margin-top:6px' });
        more.appendChild(bt('✏️ कोड / नाम / शहर / नोट', '#fff', '#334155', async function () { var cd = prompt('रीसेलर कोड', x.code); if (cd === null) return; var nm = prompt('नाम', x.name || ''); if (nm === null) return; var ct = prompt('शहर', x.city || ''); if (ct === null) return; var nt = prompt('नोट (सिर्फ़ आपके लिए)', x.note || ''); if (nt === null) return; var e = await sb.rpc('lc_rs_admin_set', { p_user: x.user_id, p_code: cd, p_name: nm, p_city: ct, p_pvc: null, p_nfc: null, p_active: null, p_note: nt }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || 'नहीं हुआ।'; return; } draw(); }));
        more.appendChild(bt('🔗 ग्राहक जोड़ें', '#fff', '#334155', async function () { var w = prompt('ग्राहक की Gmail / मोबाइल / यूज़र नंबर'); if (!w) return; var e = await sb.rpc('lc_rs_admin_link', { p_reseller: x.user_id, p_who: w.trim() }); if (e.error || !e.data || !e.data.ok) { m.className = 'e'; m.textContent = ERR[e.data && e.data.error] || 'नहीं जुड़ा।'; return; } m.className = 'k'; m.textContent = '✅ ग्राहक जुड़ गया'; setTimeout(draw, 700); }));
        more.appendChild(bt(x.active ? '⏸ बंद करें' : '▶ चालू करें', '#fff7ed', '#9a3412', async function () { await sb.rpc('lc_rs_admin_set', { p_user: x.user_id, p_code: null, p_name: null, p_city: null, p_pvc: null, p_nfc: null, p_active: !x.active, p_note: null }); draw(); }));
        more.appendChild(bt('🗑 हटाएँ', '#fff1f2', '#b00020', async function () { if (!confirm(x.name + ' को रीसेलर से हटाएँ? जिसके ऑर्डर का हिसाब है, उसका खाता सिर्फ़ बंद होगा ताकि हिसाब बचा रहे।')) return; var e = await sb.rpc('lc_rs_admin_remove', { p_user: x.user_id }); if (e.data && e.data.off) alert('इसके ऑर्डर का हिसाब है, इसलिए रीसेलर खाता बंद कर दिया गया।'); draw(); }));
        body.appendChild(more);
      }
      body.appendChild(m);
      /* details as tabs, loaded once */
      var tabs = h('div', { style: 'display:flex;gap:4px;margin-top:8px;border-bottom:1.5px solid #e2e8f0' }), pane = h('div');
      body.appendChild(tabs); body.appendChild(pane);
      c.appendChild(body);
      function showTabs(L) {
        var T = [['sales', '💳 ऑर्डर', L ? L.sales.length : '…'], ['pay', '💸 भुगतान', L ? L.payouts.length : '…'], ['cust', '👥 ग्राहक', L ? L.customers.length : '…'], ['cards', '🪪 कार्ड', L ? L.cards.length : '…']];
        var cur = S.tab[x.user_id] || 'sales'; tabs.textContent = '';
        T.forEach(function (t) { var on = t[0] === cur; var b = h('span', { text: t[1] + ' ' + t[2], style: 'cursor:pointer;padding:5px 7px;font-size:12px;font-weight:800;border-bottom:2.5px solid ' + (on ? '#0f766e' : 'transparent') + ';color:' + (on ? '#0f766e' : '#64748b') + ';margin-bottom:-1.5px;white-space:nowrap' }); b.onclick = function () { S.tab[x.user_id] = t[0]; showTabs(L); }; tabs.appendChild(b); });
        pane.textContent = '';
        if (!L) { pane.appendChild(h('div', { class: 'k', style: 'padding:6px 0', text: 'लोड हो रहा है…' })); return; }
        pane.appendChild(detailPane(x, L, cur));
      }
      showTabs(DET[x.user_id] || null);
      if (!DET[x.user_id]) sb.rpc('lc_rs_admin_detail', { p_user: x.user_id }).then(function (r) { var L = r && r.data; if (!L) { pane.textContent = ''; pane.appendChild(h('div', { class: 'e', text: 'नहीं खुला।' })); return; } DET[x.user_id] = L; showTabs(L); });
      return c;
    }

    function detailPane(x, L, cur) {
      var dd = h('div', { style: 'max-height:320px;overflow:auto' }), q = S.q;
      function empty(t) { dd.appendChild(h('div', { class: 'k', style: 'padding:6px 0', text: t })); }
      function rowEl(ch) { return h('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #f1f5f9;padding:5px 0;font-size:12.5px' }, ch); }
      /* the search narrows the tab too, but only when the reseller itself was not the match */
      var own = hit(q, [x.name, x.code, x.city, x.mobile, x.email, x.uno, x.note]); function f(parts) { return own || hit(q, parts); }
      if (cur === 'sales') {
        var SS = { pending: '⏳ भुगतान बाकी', earned: '✅ कमाया', cancelled: '❌ रद्द' };
        var A = L.sales.filter(function (s) { return f(['#' + s.order, s.order, s.cust, s.city]); });
        if (!A.length) empty('कोई ऑर्डर नहीं।');
        A.forEach(function (s) {
          var it = []; if (s.pvc) it.push('PVC × ' + s.pvc); if (s.nfc) it.push('NFC × ' + s.nfc);
          var inv = s.kind === 'invitation'; if (inv) it = ['💌 इन्विटेशन' + (s.title ? ' · ' + s.title : '')];
          var r = rowEl([h('b', { text: inv ? '💌' : '#' + s.order }), h('span', { text: SS[s.state] || s.state }), h('span', { text: (s.self ? 'खुद' : s.cust) + ' · ' + it.join(', ') + ' · ' + rs(s.sale) + ' · ' + dt(s.at), style: 'color:#64748b;flex:1;min-width:130px' }), h('b', { text: rs(s.commission) + (s.adjusted ? ' ✏️' : ''), style: 'color:#0f766e' })]);
          var b = bt('बदलें', '#f1f5f9', '#334155', async function () { var a = prompt((s.kind === 'invitation' ? 'इन्विटेशन' : 'ऑर्डर #' + s.order) + ' का कमीशन (₹)', String(s.commission)); if (a === null) return; var e = await sb.rpc('lc_rs_admin_sale_set', { p_id: s.id, p_commission: parseInt(a, 10) }); if (e.error || !e.data || !e.data.ok) { alert(ERR.amount); return; } draw(); }); b.style.margin = '0'; r.appendChild(b);
          dd.appendChild(r);
        });
      } else if (cur === 'pay') {
        if (!L.payouts.length) empty('अभी कोई भुगतान दर्ज नहीं।');
        L.payouts.forEach(function (p) { var r = rowEl([h('b', { text: rs(p.amount) }), h('span', { text: dt(p.at) + (p.note ? ' · ' + p.note : ''), style: 'flex:1;color:#64748b' })]); var b = bt('🗑', '#fff1f2', '#b00020', async function () { if (!confirm(rs(p.amount) + ' वाला भुगतान हिसाब से हटाएँ?')) return; await sb.rpc('lc_rs_admin_payout_del', { p_id: p.id }); draw(); }); b.style.margin = '0'; r.appendChild(b); dd.appendChild(r); });
      } else if (cur === 'cust') {
        var VIA = { link: 'लिंक से', card: 'बनाए कार्ड से', admin: 'एडमिन ने जोड़ा' };
        var C = L.customers.filter(function (u) { return f([u.name, u.mobile, u.slug]); });
        if (!C.length) empty('कोई ग्राहक नहीं।');
        C.forEach(function (u) { var r = rowEl([h('span', { text: (u.name || '-') + (u.mobile ? ' · ' + u.mobile : '') + ' · ' + (VIA[u.via] || '') + (u.orders ? ' · ' + u.orders + ' ऑर्डर' : '') + ' · ' + dt(u.at), style: 'flex:1' })]); if (u.id && window.LCOpenUser) r.appendChild(h('button', { type: 'button', text: '👤 पूरा डेटा', style: 'margin:0;width:auto;min-height:0;padding:3px 9px;border-radius:8px;border:1.5px solid #7a0a10;background:#fff;color:#7a0a10;font-weight:800;font-size:12px;cursor:pointer', onclick: function () { window.LCOpenUser({ id: u.id, full_name: u.name, phone: u.mobile }); } })); if (u.slug) r.appendChild(h('a', { href: 'https://livecard.in/v/' + String(u.slug || '').replace(/^lc(?=\d{7})/,'LC'), target: '_blank', text: 'कार्ड ›', style: 'font-weight:800;color:#0f766e;text-decoration:none' })); var b = bt('अलग करें', '#fff1f2', '#b00020', async function () { if (!confirm((u.name || 'ग्राहक') + ' को इस रीसेलर से अलग करें?')) return; await sb.rpc('lc_rs_admin_unlink', { p_customer: u.id }); draw(); }); b.style.margin = '0'; r.appendChild(b); dd.appendChild(r); });
      } else {
        var K = L.cards.filter(function (z) { return f([z.name, z.mobile, z.email, z.slug, z.title]); });
        if (!K.length) empty('कोई कार्ड नहीं।');
        K.slice(0, 100).forEach(function (z) { var r = rowEl([h('span', { text: (z.name || '-') + (z.mobile ? ' · ' + z.mobile : '') + ' · ' + (z.status === 'published' ? '🟢 लाइव' : '📝 ड्राफ़्ट') + ' · ' + (z.claimed_at ? '✅ ग्राहक के पास' : '⏳ रीसेलर के पास'), style: 'flex:1' })]); if (z.slug && z.status === 'published') r.appendChild(h('a', { href: 'https://livecard.in/v/' + String(z.slug || '').replace(/^lc(?=\d{7})/,'LC'), target: '_blank', text: 'देखें ›', style: 'font-weight:800;color:#0f766e;text-decoration:none' })); dd.appendChild(r); });
      }
      return dd;
    }

    if (open && !loaded) draw();
    window.__lcRsAdmDraw = draw;
  }
  window.LCRsAdmin = { mount: mount };
})();
