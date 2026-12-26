/* LiveCard kits: shared helpers (26 Dec 2026). Data only through lc_kit_* RPCs and the lc-kit-pay edge function. */
(function () {
  var URL0 = 'https://rxhanrtoaplwphmwpgqg.supabase.co', PK = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var sb = window.supabase.createClient(URL0, PK, { auth: { storageKey: 'spywell-studio-auth' } });
  var I = {
    check: '<path d="M20 6 9 17l-5-5"/>', card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/>',
    nfc: '<path d="M6 8.3a6 6 0 0 1 0 7.4"/><path d="M9.5 5.5a10 10 0 0 1 0 13"/><path d="M13 3a14 14 0 0 1 0 18"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    back: '<path d="m15 18-6-6 6-6"/>', scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', rupee: '<path d="M6 3h12M6 8h12M6 13h3a5 5 0 0 0 0-10M6 13l8.5 8"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    store: '<path d="M3 9 4.5 4h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/>'
  };
  function ic(n, c) { return '<svg class="i' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (I[n] || '') + '</svg>'; }
  var WA = '<svg class="i" viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/></svg>';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inr(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
  function toast(t) { var e = document.getElementById('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; document.body.appendChild(e); } e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('on'); }, 2600); }
  async function rpc(n, a) { var r = await sb.rpc(n, a || {}); if (r.error) return { error: 'net', msg: r.error.message }; return r.data; }
  async function pay(body) {
    try { var r = await fetch(URL0 + '/functions/v1/lc-kit-pay', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: PK }, body: JSON.stringify(body) }); return await r.json(); }
    catch (e) { return { code: 'net' }; }
  }
  function kindName(k) { return k === 'nfc' ? 'NFC कार्ड' : k === 'pvc' ? 'PVC कार्ड' : 'QR स्टिकर'; }
  function kindIc(k) { return ic(k === 'nfc' ? 'nfc' : k === 'pvc' ? 'card' : 'qr'); }
  function split(total, inclGst, pct) { if (inclGst) { var g = Math.round(total - total / (1 + pct / 100)); return { fee: total - g, gst: g, total: total }; } var g2 = Math.round(total * pct / 100); return { fee: total, gst: g2, total: total + g2 }; }
  var ERR = {
    login: 'पहले लॉगिन करें।', slow: 'बहुत जल्दी-जल्दी कोशिश हुई। थोड़ी देर बाद फिर करें।', notfound: 'यह कार्ड या किट नहीं मिला।', not_live: 'यह किट अभी चालू नहीं हुआ है।',
    blocked: 'यह किट बंद है। सहायता के लिए LiveCard से बात करें।', item_taken: 'यह कार्ड पहले से चालू हो रहा है या चालू है।', items: 'कम से कम एक कार्ड चुनें।',
    card_first: 'पहले कोई कार्ड चालू करें, स्टिकर उसी के साथ अपने-आप चालू होंगे।', consent: 'आगे बढ़ने के लिए सहमति पर टिक करें।', name: 'नाम लिखें (कम से कम 2 अक्षर)।',
    mobile: 'सही 10 अंक का मोबाइल नंबर लिखें।', email: 'ईमेल सही नहीं है।', not_your_kit: 'यह किट आपके स्टॉक में नहीं है।', bundle_done: 'इस किट का एक्टिवेशन पहले हो चुका है।',
    need_otp: 'पहले मोबाइल OTP से नंबर पक्का करें।', free: 'इस कार्ड की फ़ीस शून्य है, LiveCard से बात करें।', not_retailer: 'यह पैनल सिर्फ़ LiveCard रिटेलर के लिए है।', admin: 'सिर्फ़ एडमिन।',
    net: 'इंटरनेट जाँचें और फिर से कोशिश करें।', no_order: 'आपके खाते में इस तरह के कार्ड का कोई भुगतान किया हुआ ऑनलाइन ऑर्डर नहीं मिला।', no_old: 'बदलने के लिए आपका पुराना कार्ड नहीं मिला।',
    already: 'इस ऑर्डर पर किट पहले से जुड़ चुका है।', kit_mismatch: 'किट का कार्ड ऑर्डर से मेल नहीं खाता (PVC/NFC जाँचें)।', kit_notfound: 'यह किट नहीं मिला या पहले से इस्तेमाल हो चुका है।', not_paid: 'ऑर्डर का भुगतान पक्का नहीं है।',
    no_card: 'ग्राहक का LiveCard नहीं मिला।', test_kit: 'टेस्ट किट असली ऑर्डर पर नहीं भेज सकते।', lc_notfound: 'यह LC ID नहीं मिली।', order: 'ऑर्डर नहीं मिला।', status: 'यह किट इस काम के लिए सही स्थिति में नहीं है।'
  };
  Object.assign(ERR, { moq: 'कम से कम तय गिनती के किट मँगवाएँ।', ship: 'डिलीवरी का नाम, सही मोबाइल, पूरा पता, शहर और 6 अंक का पिन कोड भरें।', off: 'थोक ऑर्डर अभी बंद है।',
    type: 'यह किट अभी नहीं मिल रहा।', too_many: 'बहुत सारे अधूरे ऑर्डर हैं। पहले उनका भुगतान करें या रद्द करें।', no_stock: 'इस किट का स्टॉक खाली है। नया बैच बनाकर प्रिंटर को भेजें।',
    not_paid: 'इस ऑर्डर का भुगतान अभी नहीं आया।', kits_left: 'पहले सारे किट दें, फिर भेजें।', courier: 'कूरियर का नाम लिखें।', not_assigned: 'पहले किट दें, फिर भेजें।',
    test_batch: 'टेस्ट बैच प्रिंटर को नहीं जाता।', no_printer: 'कोई डिफ़ॉल्ट प्रिंटर चुना नहीं है (प्रिंटर पेज देखें)।', printer_email: 'डिफ़ॉल्ट प्रिंटर का ईमेल सही नहीं है।', empty: 'इस बैच में कोई किट नहीं।', nokey: 'मेल की सेटिंग अधूरी है।', server: 'सर्वर पर दिक्कत आई, थोड़ी देर बाद फिर करें।', files_check: 'कोई छपाई की फ़ाइल नहीं बन पाई, इसलिए कुछ नहीं भेजा। थोड़ी देर बाद फिर दबाएँ।', mail_low: 'आज की मेल सीमा लगभग पूरी है। कल भेजें या ZIP डाउनलोड करके खुद भेजें।' });
  function err(r) { return ERR[(r && (r.error || r.code)) || 'net'] || ('कुछ गड़बड़ हुई (' + esc((r && (r.error || r.code)) || '') + ')'); }
  function loadRzp() { return new Promise(function (ok, no) { if (window.Razorpay) return ok(); var s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  // pay an activation code: Razorpay checkout -> server verify (signature + payment fetched from Razorpay) -> done
  async function payCode(code, desc, onDone, onFail) {
    var o = await pay({ action: 'order', code: code });
    if (!o || !o.order_id) { onFail(o && o.code === 'expired' ? 'भुगतान का समय निकल गया, फिर से शुरू करें।' : o && o.code === 'status' ? 'यह एक्टिवेशन पहले ही पूरा या बंद हो चुका है।' : 'भुगतान शुरू नहीं हो पाया। फिर से कोशिश करें।'); return; }
    try { await loadRzp(); } catch (e) { onFail('भुगतान पेज नहीं खुला। इंटरनेट जाँचें।'); return; }
    var done = false;
    var rz = new window.Razorpay({ key: o.key_id, amount: o.amount, currency: 'INR', order_id: o.order_id, name: 'LiveCard', description: desc || ('कार्ड एक्टिवेशन ' + code),
      image: 'https://livecard.in/studio/livecard-logo.png', prefill: o.prefill || {}, theme: { color: '#ED1C24' }, notes: { kind: 'kit', activation: code },
      handler: async function (resp) {
        done = true;
        var v = await pay({ action: 'verify', order_id: resp.razorpay_order_id, payment_id: resp.razorpay_payment_id, signature: resp.razorpay_signature });
        if (v && v.ok) { onDone(); return; }
        // payment may still be settling: watch the activation for up to 90 s (server also checks every 10 min)
        for (var i = 0; i < 18; i++) { await new Promise(function (r) { setTimeout(r, 5000); }); var s = await rpc('lc_kit_act_info', { p_code: code }); if (s && s.status === 'ACTIVE') { onDone(); return; } }
        onFail('भुगतान मिल गया तो कार्ड 10 मिनट में अपने-आप चालू हो जाएगा। यह पेज फिर से खोलकर देखें।');
      },
      modal: { ondismiss: function () { if (!done) onFail('भुगतान पूरा नहीं हुआ। फिर से कोशिश करें।'); } } });
    rz.on('payment.failed', function () { });
    rz.open();
  }
  // reseller bulk kit order: same server checks as activations (signature + payment fetched from Razorpay)
  async function payBulk(code, total, onDone, onFail) {
    var o = await pay({ action: 'order', code: code });
    if (!o || !o.order_id) { onFail(o && o.code === 'status' ? 'इस ऑर्डर का भुगतान पहले हो चुका है या यह रद्द है।' : 'भुगतान शुरू नहीं हो पाया। फिर से कोशिश करें।'); return; }
    try { await loadRzp(); } catch (e) { onFail('भुगतान पेज नहीं खुला। इंटरनेट जाँचें।'); return; }
    var done = false;
    var rz = new window.Razorpay({ key: o.key_id, amount: o.amount, currency: 'INR', order_id: o.order_id, name: 'LiveCard', description: 'किट ऑर्डर ' + code,
      image: 'https://livecard.in/studio/livecard-logo.png', prefill: o.prefill || {}, theme: { color: '#ED1C24' }, notes: { kind: 'kit', bulk: code },
      handler: async function (resp) {
        done = true;
        var v = await pay({ action: 'verify', order_id: resp.razorpay_order_id, payment_id: resp.razorpay_payment_id, signature: resp.razorpay_signature });
        if (v && v.ok) { onDone(); return; }
        for (var i = 0; i < 18; i++) { await new Promise(function (r) { setTimeout(r, 5000); }); var s = await rpc('lc_kit_bulk_mine'); var x = s && s.orders && s.orders.filter(function (q) { return q.code === code; })[0]; if (x && x.status !== 'PENDING') { onDone(); return; } }
        onFail('भुगतान मिल गया तो ऑर्डर 10 मिनट में अपने-आप पक्का हो जाएगा। यह पेज फिर से खोलकर देखें।');
      },
      modal: { ondismiss: function () { if (!done) onFail('भुगतान पूरा नहीं हुआ। फिर से कोशिश करें।'); } } });
    rz.open();
  }
  window.LCK = { payBulk: payBulk, sb: sb, rpc: rpc, pay: pay, payCode: payCode, ic: ic, WA: WA, esc: esc, inr: inr, toast: toast, kindName: kindName, kindIc: kindIc, split: split, err: err };
})();
