/* LiveCard admin: "💰 कमाई" box (20 Dec 2026, John: "Admin panel me kamai nhi dikh rha").
   LCEarnAdmin.mount(sb, box): money received, money still due, today's orders and the latest store orders,
   from lc_admin_earnings (read-only). An online order counts as received only when Razorpay's payment is recorded. */
(function () {
  function h(t, a, ch) { var e = document.createElement(t); a = a || {}; for (var k in a) { if (a[k] == null) continue; if (k === 'text') e.textContent = a[k]; else if (k.slice(0, 2) === 'on') e[k] = a[k]; else e.setAttribute(k, a[k]); } (ch || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function rs(n) { return '₹' + (+n || 0).toLocaleString('en-IN'); }
  function dtt(x) { try { return new Date(x).toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }); } catch (e) { return ''; } }
  function tile(lbl, val, sub, bg, fg) {
    return h('div', { style: 'flex:1;min-width:0;padding:10px 8px;border-radius:12px;background:' + bg + ';color:' + fg + ';text-align:center' }, [
      h('div', { text: lbl, style: 'font-size:12px;font-weight:700;opacity:.85' }),
      h('div', { text: val, style: 'font-size:20px;font-weight:900;margin-top:2px' }),
      sub ? h('div', { text: sub, style: 'font-size:11px;opacity:.8;margin-top:2px' }) : null]);
  }
  function stTxt(o) {
    if (o.st === 'paid') return ['✅ पैसा मिल गया', '#e7f6ec', '#0f7a37'];
    if (o.pay === 'rzp') return ['⏳ ऑनलाइन भुगतान पूरा नहीं हुआ', '#fff7e6', '#9a5b00'];
    if (o.pay === 'upi') return ['🔎 UPI भुगतान जाँचें', '#eef2ff', '#3730a3'];
    return ['💵 डिलीवरी पर नकद मिलेगा', '#f1f5f9', '#334155'];
  }
  async function mount(sb, box) {
    var W = h('div', { id: 'earnings', style: 'margin:12px 0 4px;border-radius:16px;overflow:hidden;border:1.5px solid #bbf7d0;background:#fff' });
    var hd = h('div', { style: 'display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(135deg,#15803d,#22c55e);color:#fff' }, [
      h('span', { text: '💰', style: 'font-size:22px' }),
      h('div', { style: 'flex:1;min-width:0' }, [h('b', { text: 'कमाई', style: 'display:block;font-size:16px' }), h('span', { text: 'LiveCard स्टोर के PVC/NFC कार्ड ऑर्डर', style: 'font-size:12px;opacity:.9' })])]);
    var B = h('div', { style: 'padding:10px 10px 12px;background:#f8fafc' }, [h('div', { text: 'लोड हो रहा है…', style: 'color:#64748b;font-size:13px' })]);
    W.appendChild(hd); W.appendChild(B); box.appendChild(W);
    // first ask Razorpay (via lc-store-pay "sync") which unpaid online orders are actually paid, then load the numbers
    var SY = null; try { if (sb.functions) { var sr = await sb.functions.invoke('lc-store-pay', { body: { action: 'sync' } }); SY = sr && sr.data; } } catch (e) { }
    var r = await sb.rpc('lc_admin_earnings'); var d = r && r.data;
    B.textContent = '';
    if (r.error || !d || d.error) { B.appendChild(h('div', { text: 'कमाई अभी लोड नहीं हुई। पेज दोबारा खोलें।', style: 'color:#b91c1c;font-size:13px' })); return; }
    B.appendChild(h('div', { style: 'display:flex;gap:6px' }, [
      tile('मिल चुका', rs(d.paid_all), d.paid_n + ' ऑर्डर', '#dcfce7', '#14532d'),
      tile('बाकी', rs(d.due_all), d.due_n + ' ऑर्डर', '#fef3c7', '#78350f'),
      tile('आज के ऑर्डर', rs(d.today_orders), d.today_n + ' ऑर्डर', '#e0f2fe', '#0c4a6e')]));
    if (SY && SY.ok) { var mk = (SY.orders || []).filter(function (x) { return x.state === 'marked_paid'; }); B.appendChild(h('div', { text: '🔄 Razorpay से अभी जाँचा' + (mk.length ? ': ' + mk.length + ' ऑर्डर का पैसा मिला (' + mk.map(function (x) { return '#' + x.id; }).join(', ') + ')' : ''), style: 'font-size:12px;color:#15803d;margin-top:7px;font-weight:700' })); }
    var lines = ['इस महीने मिला: ' + rs(d.paid_month) + ' · आज मिला: ' + rs(d.paid_today)];
    if (+d.other_all) lines.push('दूसरे ऑनलाइन भुगतान (प्लान, AI आदि): ' + rs(d.other_all) + ' · इस महीने ' + rs(d.other_month));
    if (+d.rs_due) lines.push('रीसेलर कमीशन देना बाकी: ' + rs(d.rs_due));
    lines.forEach(function (t) { B.appendChild(h('div', { text: t, style: 'font-size:13px;color:#334155;margin-top:7px;font-weight:600' })); });
    if (+d.due_all) B.appendChild(h('div', { text: '"बाकी" में वे ऑर्डर हैं जिनका पैसा अभी नहीं आया: ऑनलाइन भुगतान अधूरा, UPI की जाँच बाकी, या नकद डिलीवरी पर मिलेगा।', style: 'font-size:12px;color:#64748b;margin-top:6px' }));
    var L = d.orders || [];
    if (L.length) {
      B.appendChild(h('div', { text: 'नए ऑर्डर', style: 'font-size:13px;font-weight:800;color:#0f172a;margin:10px 0 4px' }));
      L.forEach(function (o) {
        var s = stTxt(o);
        B.appendChild(h('div', { style: 'padding:8px 10px;border-radius:12px;background:#fff;border:1px solid #e2e8f0;margin-top:6px' }, [
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, [
            h('b', { text: '#' + o.id + ' · ' + (o.items || 'ऑर्डर'), style: 'font-size:14px;color:#0f172a;min-width:0' }),
            h('b', { text: rs(o.total), style: 'font-size:15px;color:#0f172a;flex:none' })]),
          h('div', { text: [o.name, o.city].filter(Boolean).join(', ') + ' · ' + dtt(o.at), style: 'font-size:12px;color:#64748b;margin-top:2px' }),
          h('span', { text: s[0], style: 'display:inline-block;margin-top:5px;padding:3px 8px;border-radius:8px;font-size:12px;font-weight:800;background:' + s[1] + ';color:' + s[2] })]));
      });
    }
    B.appendChild(h('a', { href: '/studio/store/', target: '_top', text: 'सारे ऑर्डर और शिपिंग खोलें ›', style: 'display:inline-block;margin-top:10px;font-weight:800;color:#15803d;text-decoration:none;font-size:14px' }));
  }
  window.LCEarnAdmin = { mount: mount };
})();
