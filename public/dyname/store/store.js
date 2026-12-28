/* LiveCard Store (livecard.in/store/): cart, choose the card to print, address from that card (editable), Razorpay, my orders. 18 Dec 2026 */
(function () {
  var SB_URL = 'https://rxhanrtoaplwphmwpgqg.supabase.co', SB_KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var P = { pvc: { id: '4ac20708-dd49-4076-83b0-04ab352e8f0f', name: 'LiveCard PVC Smart Card', price: 899 }, nfc: { id: 'e06a7acf-7e8d-431b-a132-386d147711f0', name: 'LiveCard NFC Smart Card', price: 1199 } };
  var HOME = /\/dyname\//.test(location.pathname) ? '/dyname/store/' : '/store/';
  var $ = function (id) { return document.getElementById(id); };
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  var cart = {}; try { cart = JSON.parse(localStorage.getItem('lc_store_cart') || '{}') || {}; } catch (e) { cart = {}; }
  function saveCart() { try { localStorage.setItem('lc_store_cart', JSON.stringify(cart)); } catch (e) { } paintN(); }
  function count() { var n = 0; for (var k in cart) if (P[k]) n += cart[k]; return n; }
  function total() { var t = 0; for (var k in cart) if (P[k]) t += P[k].price * cart[k]; return t; }
  function paintN() { var n = $('cartn'); if (n) n.textContent = count(); }
  function add(k, go) { if (!P[k]) return; cart[k] = Math.min((cart[k] || 0) + 1, 20); saveCart(); if (go || !$('cartl')) { location.href = HOME + '#cart'; return; } paintCart(); var c = $('cart'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-add]'); if (b) { e.preventDefault(); add(b.getAttribute('data-add'), b.getAttribute('data-go')); } });
  paintN();
  var qs = new URLSearchParams(location.search);
  try { var rq = qs.get('ref') || qs.get('r'); if (rq && /^[A-Za-z0-9]{4,10}$/.test(rq)) localStorage.setItem('st_ref', rq.toUpperCase()); } catch (e) { } if (qs.get('add') && P[qs.get('add')]) { cart[qs.get('add')] = Math.max(cart[qs.get('add')] || 0, 1); saveCart(); try { history.replaceState(null, '', location.pathname + '#cart'); } catch (e) { } }
  if (!$('cartl')) return; // product pages: only the cart button

  var sb = null, ME = null, CARDS = [], SEL = null, touched = {};
  function client() { return new Promise(function (ok) { if (window.supabase) { ok(); return; } var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = ok; document.head.appendChild(s); }); }

  function paintCart() {
    var L = $('cartl'); L.innerHTML = ''; var n = count();
    if (!n) { L.appendChild(el('p', 'color:#6b6b6b;margin:0', 'कार्ट खाली है। ऊपर से कार्ड चुनें और "Add to cart" दबाएँ।')); $('checkout').classList.add('hide'); return; }
    Object.keys(cart).forEach(function (k) {
      if (!P[k] || !cart[k]) return; var r = el('div'); r.className = 'row';
      r.appendChild(el('div', 'flex:1;font-weight:700', P[k].name + ' · ₹' + P[k].price));
      var q = el('div'); q.className = 'q'; var m = el('button', '', '−'), v = el('b', 'min-width:20px;text-align:center', String(cart[k])), pl = el('button', '', '+'); m.type = pl.type = 'button';
      m.onclick = function () { cart[k]--; if (cart[k] < 1) delete cart[k]; saveCart(); paintCart(); }; pl.onclick = function () { cart[k] = Math.min(cart[k] + 1, 20); saveCart(); paintCart(); };
      q.appendChild(m); q.appendChild(v); q.appendChild(pl); r.appendChild(q); L.appendChild(r);
    });
    var dl = el('div', 'display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding:8px 10px;border-radius:10px;background:#e9f8ef;color:#0f7a37;font-weight:800'); /* John Dec 26: PVC/NFC home delivery is free */
    dl.appendChild(el('span', '', '🚚 होम डिलीवरी · Home delivery')); dl.appendChild(el('span', '', 'फ़्री · ₹0')); L.appendChild(dl);
    L.appendChild(el('div', 'text-align:right;font-size:20px;font-weight:900;color:#b8121a;margin-top:8px', 'कुल: ₹' + total()));
    $('checkout').classList.remove('hide'); paintCheckout();
  }

  function fv(d, k) { var f = (d && d.content_json && d.content_json.fields) || {}; return String(f[k] || '').trim(); }
  function paintCheckout() {
    var C = $('ck'); if (C.getAttribute('data-ready') === '1' && ME) return; C.innerHTML = '';
    if (!ME) {
      C.appendChild(el('p', 'margin:0 0 10px', 'ऑर्डर करने के लिए लॉग इन करें, ताकि आपका कार्ड चुनकर प्रिंट हो सके।'));
      var b = el('button', '', '🔐 लॉग इन करें / Login'); b.className = 'btn'; b.type = 'button';
      b.onclick = function () { try { sessionStorage.setItem('lc_go', 'store'); localStorage.setItem('lc_go_store', String(Date.now())); } catch (e) { } location.href = '/studio/?go=store'; };
      C.appendChild(b); return;
    }
    if (!CARDS.length) {
      C.appendChild(el('p', 'margin:0 0 10px', 'आपका अभी कोई विज़िटिंग कार्ड नहीं है। पहले फ़्री कार्ड बनाएँ, फिर वही कार्ड प्रिंट होगा।'));
      var a = el('a', '', '➕ फ़्री कार्ड बनाएँ'); a.className = 'btn'; a.href = '/studio/?go=visiting'; C.appendChild(a); return;
    }
    C.setAttribute('data-ready', '1');
    var W = el('div'); W.className = 'cards'; C.appendChild(W);
    CARDS.forEach(function (d) {
      var t = el('div'); t.className = 'cd'; t.setAttribute('data-id', d.id);
      var tx = el('div'); tx.appendChild(el('b', '', fv(d, 'name') || d.title || 'मेरा कार्ड'));
      tx.appendChild(el('small', '', [fv(d, 'business'), fv(d, 'mobile'), d.status === 'published' ? '✅ लाइव' : '📝 ड्राफ़्ट'].filter(Boolean).join(' · ')));
      t.appendChild(el('span', 'font-size:22px', '📇')); t.appendChild(tx);
      if (d.slug) { var v = el('a', '', '👁 देखें'); v.href = '/v/' + encodeURIComponent(d.slug); v.target = '_blank'; v.rel = 'noopener'; v.onclick = function (e) { e.stopPropagation(); }; t.appendChild(v); }
      t.onclick = function () { pick(d); }; W.appendChild(t);
    });
    var note = el('div', 'font-size:13px;color:#b8121a;margin-top:6px'); note.id = 'ck-note'; C.appendChild(note);
    C.appendChild(el('h2', 'margin:18px 0 4px;font-size:19px', '🚚 डिलीवरी पता'));
    C.appendChild(el('div', 'font-size:13px;color:#6b6b6b', 'चुने हुए कार्ड से अपने-आप भरा गया है। बदल भी सकते हैं।'));
    function inp(id, lbl, area, mx, mode) { C.appendChild(el('label', '', lbl)); var i = document.createElement(area ? 'textarea' : 'input'); if (area) i.rows = 2; i.id = id; i.maxLength = mx; if (mode) i.setAttribute('inputmode', mode); i.oninput = function () { touched[id] = 1; }; C.appendChild(i); return i; }
    inp('o-name', 'नाम', false, 60); inp('o-mob', 'मोबाइल नंबर', false, 10, 'numeric'); inp('o-mail', 'ईमेल (ऑर्डर की कॉपी इस पर आएगी)', false, 120, 'email');
    inp('o-addr', 'पूरा पता (मकान नंबर, गली, एरिया)', true, 240);
    var two = el('div'); two.className = 'two'; C.appendChild(two);
    [['o-city', 'शहर', 40], ['o-pin', 'पिन कोड', 6, 'numeric']].forEach(function (x) { var w = el('div'); w.appendChild(el('label', '', x[1])); var i = el('input'); i.id = x[0]; i.maxLength = x[2]; if (x[3]) i.setAttribute('inputmode', x[3]); i.oninput = function () { touched[x[0]] = 1; }; w.appendChild(i); two.appendChild(w); });
    inp('o-state', 'राज्य', false, 40); inp('o-note', 'कुछ कहना है? (खाली छोड़ सकते हैं)', false, 200);
    var cb = el('div'); cb.id = 'o-credit'; C.appendChild(cb); loadCredit();
    // 28 Dec 2026: order updates on WhatsApp from LiveCard's number, only with the buyer's tick (shown once the WhatsApp setup is live)
    var wa = el('label', 'display:none;align-items:flex-start;gap:9px;margin:12px 0 0;padding:10px 12px;border:1.5px solid #c9f0d9;background:#f3fdf7;border-radius:12px;font-size:14px;line-height:1.4;cursor:pointer');
    wa.id = 'o-wa'; wa.innerHTML = '<input type="checkbox" id="o-wack" checked style="width:20px;height:20px;margin:1px 0 0;flex:none;accent-color:#128c7e"><span><b style="color:#0f7a37">ऑर्डर की हर ख़बर WhatsApp पर पाएँ</b><br><span style="color:#555">LiveCard अपने WhatsApp नंबर से इस मोबाइल पर पेमेंट, छपाई, कूरियर और डिलीवरी की जानकारी भेजेगा। कोई विज्ञापन नहीं। कभी भी STOP लिखकर बंद कर सकते हैं।</span></span>';
    C.appendChild(wa);
    (async function () { try { var w = await sb.rpc('lc_wa_pub'); var d = w && w.data; var t = false; try { t = localStorage.getItem('lc_wa_test') === '1'; } catch (e) { } if (d && d.orders && (d.mode === 'all' || (d.mode === 'test' && t))) wa.style.display = 'flex'; } catch (e) { } })();
    var er = el('div'); er.className = 'err'; er.id = 'o-err'; C.appendChild(er);
    var pay = el('button', '', payLabel()); pay.className = 'btn'; pay.type = 'button'; pay.id = 'o-pay'; C.appendChild(pay);
    pay.onclick = placeOrder;
    var def = CARDS.filter(function (d) { return d.status === 'published'; })[0] || CARDS[0]; pick(def);
  }
  function setv(id, v, force) { var i = $(id); if (!i) return; if (force || !touched[id] || !i.value.trim()) { i.value = v || ''; } }
  function pick(d) {
    SEL = d; touched = {};
    Array.prototype.forEach.call(document.querySelectorAll('.cd'), function (t) { t.classList.toggle('on', t.getAttribute('data-id') === d.id); });
    $('ck-note').textContent = d.status === 'published' ? '' : 'यह कार्ड अभी ड्राफ़्ट है। QR ठीक से खुले, इसके लिए इसे लाइव कर दें।';
    var mob = (fv(d, 'mobile') || fv(d, 'whatsapp') || (ME.phone || '')).replace(/\D/g, '').slice(-10);
    setv('o-name', fv(d, 'name') || (ME.user_metadata && ME.user_metadata.full_name) || '', 1); setv('o-mob', mob, 1); setv('o-mail', ME.email || fv(d, 'email'), 1);
    setv('o-addr', fv(d, 'address'), 1); setv('o-city', fv(d, 'city'), 1); setv('o-state', fv(d, 'state'), 1); setv('o-pin', fv(d, 'pin').replace(/\D/g, ''), 1);
    var pb = $('o-pay'); if (pb) pb.textContent = payLabel();
  }
  /* Refer & Earn (28 Dec 2026, John: "Refer and earn me reward honge vo purchase pe redeem honge"): the buyer's confirmed reward
     balance can pay part or all of the order. The server decides the amount (lc_pp_redeem_apply); Razorpay is charged only the rest. */
  var CREDIT = { avail: 0, held: 0 }, USEC = true;
  function useAmt() { return USEC ? Math.min(CREDIT.avail, total()) : 0; }
  function payLabel() { var u = useAmt(), d = total() - u;
    if (u > 0 && d <= 0) return '✅ ₹' + total() + ' का ऑर्डर रेफ़र इनाम से पक्का करें';
    return '💳 ₹' + d + ' का भुगतान करें' + (u > 0 ? ' (₹' + u + ' इनाम से कटे)' : ' (UPI / कार्ड / नेटबैंकिंग)'); }
  function paintCredit() {
    var B = $('o-credit'); if (!B) return; B.innerHTML = '';
    if (!(CREDIT.avail > 0)) { if (CREDIT.held > 0) B.appendChild(el('div', 'margin-top:12px;font-size:13px;color:#6b6b6b', '₹' + CREDIT.held + ' का रेफ़र इनाम एक अधूरे ऑर्डर पर रुका है। वह ऑर्डर पूरा न हुआ तो इनाम कुछ देर में वापस आ जाएगा।')); return; }
    var w = el('label', 'display:flex;gap:10px;align-items:center;margin-top:14px;padding:12px;border-radius:14px;border:1.5px solid #bfe8cf;background:linear-gradient(135deg,#f0fbf4,#ffffff);cursor:pointer;font-weight:400');
    var cbx = document.createElement('input'); cbx.type = 'checkbox'; cbx.checked = USEC; cbx.style.cssText = 'width:22px;height:22px;flex:none;accent-color:#16A34A;margin:0';
    cbx.onchange = function () { USEC = cbx.checked; paintCredit(); var pb = $('o-pay'); if (pb && !pb.disabled) pb.textContent = payLabel(); };
    var tx = el('div', 'flex:1;min-width:0'); tx.appendChild(el('b', 'display:block;color:#0f7a37;font-size:15px', 'रेफ़र इनाम इस्तेमाल करें'));
    var u = Math.min(CREDIT.avail, total());
    tx.appendChild(el('span', 'font-size:13px;color:#3f4a44', 'आपके पास ₹' + CREDIT.avail + ' का इनाम है।' + (USEC ? ' इस ऑर्डर में ₹' + u + ' कटेंगे' + (total() - u > 0 ? ', बाकी ₹' + (total() - u) + ' का भुगतान करें।' : ', कुछ भी भुगतान नहीं करना।') : '')));
    w.appendChild(cbx); w.appendChild(tx); B.appendChild(w);
  }
  async function loadCredit() { if (!sb || !ME) return; try { var r = await sb.rpc('lc_pp_credit'); var d = (r && r.data) || {}; CREDIT = { avail: (+d.available || 0) + (+d.held || 0), held: 0 }; /* balance held on an unfinished order is freed again when this order uses it */ } catch (e) { } paintCredit(); var pb = $('o-pay'); if (pb && !pb.disabled) pb.textContent = payLabel(); }
  var ERR = { login: 'पहले लॉग इन करें।', design: 'कार्ड चुनें।', addr: 'पूरा पता लिखें।', pin: 'पिन कोड 6 अंकों का लिखें।', city: 'शहर लिखें।', mobile: 'सही 10 अंकों का मोबाइल नंबर लिखें।', name: 'नाम लिखें।', slow: 'बहुत सारे ऑर्डर एक साथ। थोड़ी देर बाद कोशिश करें।', items: 'कार्ट खाली है।', closed: 'स्टोर अभी बंद है।' };
  function loadRzp() { return new Promise(function (ok, bad) { if (window.Razorpay) { ok(); return; } var s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }
  async function fn(body) { var r = await fetch(SB_URL + '/functions/v1/lc-store-pay', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify(body) }); var j = {}; try { j = await r.json(); } catch (e) { } if (!r.ok) throw new Error(j.code || 'fail'); return j; }
  async function placeOrder() {
    var er = $('o-err'), pb = $('o-pay'); er.textContent = '';
    if (!SEL) { er.textContent = ERR.design; return; }
    var v = function (id) { return ($(id).value || '').trim(); };
    var mob = v('o-mob').replace(/\D/g, '').slice(-10);
    if (v('o-name').length < 2) { er.textContent = ERR.name; return; } if (!/^[6-9]\d{9}$/.test(mob)) { er.textContent = ERR.mobile; return; }
    if (v('o-addr').length < 8) { er.textContent = ERR.addr; return; } if (v('o-city').length < 2) { er.textContent = ERR.city; return; } if (!/^[1-9]\d{5}$/.test(v('o-pin'))) { er.textContent = ERR.pin; return; }
    var items = Object.keys(cart).filter(function (k) { return P[k] && cart[k] > 0; }).map(function (k) { return { id: P[k].id, q: cart[k] }; });
    pb.disabled = true; var old = pb.textContent; pb.textContent = '⏳ ऑर्डर बन रहा है…';
    // same cart + card + address as the last unpaid try -> reuse that order (no duplicate orders on a second "pay" press)
    var wantC = useAmt() > 0;
    var key = JSON.stringify([items, SEL.id, v('o-name'), mob, v('o-addr'), v('o-city'), v('o-pin'), wantC ? 'c' : '']), oid = null; OCODE = '';
    try { var pend = JSON.parse(sessionStorage.getItem('lc_store_pend') || 'null'); if (pend && pend.k === key && Date.now() - pend.t < 6 * 3600000) { oid = pend.o; OCODE = pend.c || ''; } } catch (e) { }
    try {
      if (!oid) {
        try { var prc = localStorage.getItem('st_ref'); if (prc) { var pa = await sb.rpc('lc_pp_apply', { p_code: prc, p_source: 'link' }); if (pa && pa.data && pa.data.error !== 'login') localStorage.removeItem('st_ref'); } } catch (e) { } // Partner Program: link from a partner counts before the first order
        var r = await sb.rpc('lc_card_order', { p_items: items, p_design: SEL.id, p_name: v('o-name'), p_mobile: mob, p_email: v('o-mail'), p_addr: v('o-addr'), p_city: v('o-city'), p_state: v('o-state'), p_pin: v('o-pin'), p_note: v('o-note') });
        if (r.error || !r.data || r.data.error) { er.textContent = ERR[(r.data && r.data.error) || ''] || 'ऑर्डर नहीं बन पाया। इंटरनेट जाँचकर दोबारा कोशिश करें।'; pb.disabled = false; pb.textContent = old; return; }
        oid = r.data.order; OCODE = r.data.code || ''; try { sessionStorage.setItem('lc_store_pend', JSON.stringify({ k: key, o: oid, c: OCODE, t: Date.now() })); } catch (e) { }
      }
      try { var wae = document.getElementById('o-wa'); if (wae && wae.style.display !== 'none') await sb.rpc('lc_wa_order_optin', { p_order: oid, p_on: !!document.getElementById('o-wack').checked }); } catch (e) { }
      if (wantC) {
        pb.textContent = '⏳ इनाम लगाया जा रहा है…';
        var rc = await sb.rpc('lc_pp_redeem_apply', { p_order: oid, p_use: true }); var dc = (rc && rc.data) || {};
        if (dc.paid) { try { sessionStorage.removeItem('lc_store_pend'); } catch (x) { } try { await fn({ action: 'credit_done', order: oid, mobile: mob }); } catch (x) { } done(oid, true); return; }
        if (dc.error === 'none') { CREDIT.avail = 0; paintCredit(); }
      }
      await openPay(oid, mob, v('o-name'), v('o-mail'), pb, er, old);
    } catch (e) { er.textContent = 'भुगतान नहीं खुल पाया। इंटरनेट जाँचकर दोबारा कोशिश करें।'; pb.disabled = false; pb.textContent = old; }
  }
  var PAYMSG = { already_paid: 'इस ऑर्डर का भुगतान पहले ही हो चुका है।', too_old: 'यह ऑर्डर पुराना हो गया है। कार्ट से नया ऑर्डर बनाएँ।' };
  async function openPay(oid, mob, name, mail, pb, er, old) {
    pb.disabled = true; pb.textContent = '⏳ भुगतान खुल रहा है…';
    var c; try { c = await fn({ action: 'create', slug: 'livecard', order: oid, mobile: mob }); } catch (e) {
      if (PAYMSG[e.message]) { er.textContent = PAYMSG[e.message]; try { sessionStorage.removeItem('lc_store_pend'); } catch (x) { } pb.disabled = false; pb.textContent = old; loadOrders(); return; }
      throw e;
    }
    await loadRzp();
    try { window.lcPx && window.lcPx('InitiateCheckout', { value: Math.round(c.amount) / 100, currency: 'INR' }); } catch (x) { }
    var rz = new Razorpay({ key: c.key_id, amount: c.amount, currency: 'INR', name: 'LiveCard', description: 'Order ' + (OCODE || ''), order_id: c.order_id, prefill: { name: name, contact: '+91' + mob, email: mail || '' }, theme: { color: '#ED1C24' },
      handler: async function (res) { pb.textContent = '⏳ भुगतान जाँचा जा रहा है…'; try { sessionStorage.removeItem('lc_store_pend'); } catch (x) { } try { await fn({ action: 'verify', order_id: res.razorpay_order_id, payment_id: res.razorpay_payment_id, signature: res.razorpay_signature }); try { window.lcPx && window.lcPx('Purchase', { value: Math.round(c.amount) / 100, currency: 'INR' }); } catch (x) { } done(oid); } catch (e) { er.textContent = 'भुगतान हो गया हो तो चिंता न करें, ऑर्डर #' + oid + ' हमें मिल गया है। हम जाँच कर लेंगे।'; pb.disabled = false; pb.textContent = old; loadOrders(); } },
      modal: { ondismiss: function () { pb.disabled = false; pb.textContent = old; er.textContent = 'भुगतान पूरा नहीं हुआ। ऑर्डर ' + (OCODE || '') + ' सेव है, दोबारा "भुगतान करें" दबाएँ। नया ऑर्डर नहीं बनेगा।'; loadOrders(); } } });
    rz.open();
  }
  var OCODE = ''; // random order code shown to the buyer (John: order count must not show)
  function done(oid, byCredit) {
    cart = {}; saveCart(); var C = $('ck'); C.removeAttribute('data-ready'); C.innerHTML = ''; CREDIT = { avail: 0, held: 0 };
    C.appendChild(el('div', 'font-size:20px;font-weight:900;color:#0f7a37', (byCredit ? '✅ ऑर्डर पक्का! पूरा भुगतान आपके रेफ़र इनाम से हुआ। ऑर्डर ' : '✅ भुगतान मिल गया! ऑर्डर ') + (OCODE || '')));
    C.appendChild(el('p', '', 'आपका कार्ड जल्दी प्रिंट होकर आपके पते पर भेजा जाएगा, होम डिलीवरी फ़्री है। ऑर्डर की कॉपी आपके ईमेल पर भेजी गई है। कूरियर और ट्रैकिंग नीचे "मेरे ऑर्डर" में दिखेंगे।'));
    $('cartl').innerHTML = ''; $('cartl').appendChild(el('p', 'color:#6b6b6b;margin:0', 'धन्यवाद!')); loadOrders(); $('orders').scrollIntoView({ behavior: 'smooth' });
  }
  var SHIP = { new: ['🆕 ऑर्डर मिला', '#fff4e5', '#8a5300'], printing: ['🖨 प्रिंट हो रहा है', '#eef4ff', '#1d4ed8'], packed: ['📦 पैक हो गया', '#eef4ff', '#1d4ed8'], shipped: ['🚚 भेज दिया', '#eef4ff', '#1d4ed8'], delivered: ['✅ पहुँच गया', '#e9f8ef', '#0f7a37'] };
  function trackUrl(c, n) { c = String(c || '').toLowerCase(); n = encodeURIComponent(String(n || '').trim());
    if (/delhivery/.test(c)) return 'https://www.delhivery.com/track/package/' + n;
    if (/shiprocket/.test(c)) return 'https://shiprocket.co/tracking/' + n;
    if (/india ?post|speed ?post|dak/.test(c)) return 'https://www.indiapost.gov.in/';
    return 'https://www.google.com/search?q=' + encodeURIComponent((c ? c + ' ' : 'courier ') + 'tracking ') + n; }
  async function loadOrders() {
    var L = $('ordl'); if (!ME) return; var r = await sb.rpc('lc_my_store_orders'); var A = (r && r.data) || []; L.innerHTML = '';
    if (!A.length) { L.appendChild(el('p', 'color:#6b6b6b;margin:0', 'अभी कोई ऑर्डर नहीं है।')); return; }
    A.forEach(function (o) {
      var b = el('div'); b.className = 'oc'; var s = o.status === 'cancel' ? ['❌ रद्द', '#fdecec', '#b00020'] : SHIP[o.ship] || SHIP.new;
      var h = el('div', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap'); h.appendChild(el('b', '', (o.code || ('#' + o.id)) + ' · ₹' + o.total));
      var tg = el('span', 'background:' + s[1] + ';color:' + s[2], s[0]); tg.className = 'tag'; h.appendChild(tg);
      var pg = el('span', 'background:' + (o.paid ? '#e9f8ef;color:#0f7a37' : '#fff4e5;color:#8a5300'), o.paid ? '💳 भुगतान मिला' : '⏳ भुगतान बाकी'); pg.className = 'tag'; h.appendChild(pg);
      h.appendChild(el('small', 'margin-left:auto;color:#6b6b6b', new Date(o.at).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' }))); b.appendChild(h);
      b.appendChild(el('div', 'margin-top:6px', (o.items || []).map(function (i) { return i.name + ' × ' + i.q; }).join(', ')));
      if (o.credit > 0) b.appendChild(el('div', 'color:#0f7a37;font-weight:700', '🎁 रेफ़र इनाम से ₹' + o.credit + (o.total - o.credit > 0 ? ' · ऑनलाइन ₹' + (o.total - o.credit) : ' · पूरा भुगतान इनाम से')));
      if (o.card) b.appendChild(el('div', '', '🖨 प्रिंट: ' + (o.card.title || '') + (o.card.slug ? ' (livecard.in/v/' + String(o.card.slug || '').replace(/^lc(?=\d{7})/,'LC') + ')' : '')));
      b.appendChild(el('div', 'color:#444', '🚚 ' + [o.name, o.mobile, o.addr].filter(Boolean).join(', ')));
      if (!o.paid && o.status !== 'cancel' && Date.now() - Date.parse(o.at) < 6 * 86400000 && (o.items || []).some(function (i) { return i.id === P.pvc.id || i.id === P.nfc.id; })) {
        var pe = el('div', 'color:#b00020;font-size:13px;margin-top:4px'), pbn = el('button', 'margin-top:8px;padding:10px', '💳 अभी भुगतान करें · ₹' + (o.total - (o.credit || 0))); pbn.className = 'btn'; pbn.type = 'button';
        pbn.onclick = function () { var t = pbn.textContent; openPay(o.id, String(o.mobile || '').replace(/\D/g, '').slice(-10), o.name || '', (ME && ME.email) || '', pbn, pe, t).catch(function () { pe.textContent = 'भुगतान नहीं खुल पाया। इंटरनेट जाँचकर दोबारा कोशिश करें।'; pbn.disabled = false; pbn.textContent = t; }); };
        b.appendChild(pbn); b.appendChild(pe);
      }
      if (o.courier || o.tracking) b.appendChild(el('div', 'font-weight:800;color:#1d4ed8', '📮 ' + [o.courier, o.tracking ? 'ट्रैकिंग: ' + o.tracking : ''].filter(Boolean).join(' · ') + (o.shipped_at ? ' · भेजा ' + new Date(o.shipped_at).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' }) : '')));
      /* John: "user track kar sake" -> track button opens the courier's tracking page (or a search for it) */
      if (o.tracking && o.ship !== 'delivered') { var tu = trackUrl(o.courier, o.tracking), ta = el('a', 'display:inline-block;margin-top:6px;margin-right:6px;padding:8px 14px;border-radius:10px;background:#1d4ed8;color:#fff;font-weight:800;text-decoration:none', '📍 पार्सल ट्रैक करें'); ta.href = tu; ta.target = '_blank'; ta.rel = 'noopener'; b.appendChild(ta);
        var cp = el('button', 'margin-top:6px;padding:8px 12px;border-radius:10px;border:1px solid #c7d7fe;background:#eef4ff;color:#1d4ed8;font-weight:800', '📋 नंबर कॉपी'); cp.type = 'button'; cp.onclick = function () { try { navigator.clipboard.writeText(o.tracking); cp.textContent = '✓ कॉपी हुआ' } catch (e) { } }; b.appendChild(cp); }
      L.appendChild(b);
    });
  }
  paintCart();
  client().then(async function () {
    if (!window.supabase) return;
    sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'spywell-studio-auth' } });
    var s = await sb.auth.getSession(); ME = s && s.data && s.data.session && s.data.session.user;
    if (ME) {
      var r = await sb.from('studio_designs').select('id,slug,title,status,content_json,updated_at').eq('user_id', ME.id).eq('product_type', 'visiting').order('updated_at', { ascending: false }).limit(30);
      CARDS = (r && r.data) || []; loadOrders();
    }
    $('ck').removeAttribute('data-ready'); if (count()) paintCheckout();
    if (location.hash === '#orders' || location.hash === '#cart' || location.hash === '#checkout') { var t = $(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView(); }, 200); }
  });
})();
