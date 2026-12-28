// LiveCard Admin app only: notification bell (list of admin notifications) + per-type on/off.
// 23 Dec 2026 (John): "एडमिन ऐप में नोटिफिकेशन बेल भी लगाओ, और अलग अलग नोटिफिकेशन जो डिसेबल करना होता है
// वो उसमें हटाने का ऑप्शन भी होना चाहिए हर नोटिफिकेशन में अलग अलग"
// Loaded by lc-adminapp.js after the admin check. Data: rpc lc_admin_bell / lc_admin_bell_seen / lc_admin_bell_set (admin only on the server).
(function () {
  if (window.__lcBell) return; window.__lcBell = 1;
  try { if (window.top !== window) return; } catch (e) { return; }
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', SK = 'spywell-studio-auth';
  var ICON = { order: '🛒', pay: '💰', live: '🟢', lead: '📝', user: '👤', card: '🪪', print: '🖨', vchat: '💬', claim: '🙋', reseller: '🤝', req: '📨', alert: '⚠️', test: '🔔' };
  var data = null, tab = 'list', open = false;
  // 24 Dec 2026 (John: "Ye Functions ki placement header palet pe bana do"): on admin pages with a top bar, admin buttons sit in the bar, not over the page
  function hdrSlot() {
    try {
      var s = document.getElementById('lc-hacts'); if (s) return s;
      var t = document.querySelector('body>.top'); if (!t) return null;
      var cs = getComputedStyle(t); if (cs.display === 'none' || !/sticky|fixed/.test(cs.position)) return null;
      if (!document.getElementById('lc-hacts-css')) { var st = document.createElement('style'); st.id = 'lc-hacts-css'; st.textContent = '#lc-hacts{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto}body>.top>b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lc-hb{position:relative;flex:none;width:38px;height:38px;min-height:0;max-width:38px;margin:0;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;border:1.5px solid rgba(255,255,255,.55);box-shadow:0 2px 6px rgba(0,0,0,.25);font:19px/1 system-ui,sans-serif;cursor:pointer;text-decoration:none}.lc-hb>i{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#facc15;color:#111;font:800 11px/18px system-ui,sans-serif;font-style:normal;text-align:center;display:none}@media(max-width:380px){.lc-hb{width:34px;height:34px;max-width:34px;font-size:17px}#lc-hacts{gap:4px}}'; (document.head || document.documentElement).appendChild(st); }
      s = document.createElement('div'); s.id = 'lc-hacts'; var r = t.querySelector('#rfa'); if (r && r.parentNode === t) t.insertBefore(s, r); else t.appendChild(s); return s;
    } catch (e) { return null; }
  }
  function hdrBtn(id, ic, lbl, order) {
    var s = hdrSlot(); if (!s) return null;
    var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'lc-hb'; b.title = lbl; b.setAttribute('aria-label', lbl); b.textContent = ic; b.style.order = order;
    var n = document.createElement('i'); b.appendChild(n); b.__badge = n; s.appendChild(b); return b;
  }

  function tok() { try { var j = JSON.parse(localStorage.getItem(SK) || 'null'); return (j && (j.access_token || (j.currentSession && j.currentSession.access_token))) || ''; } catch (e) { return ''; } }
  function rpc(fn, body) {
    var t = tok(); if (!t) return Promise.reject('login');
    return fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (x) { return x ? JSON.parse(x) : null; });
  }
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function ago(iso) {
    var s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    if (s < 60) return 'अभी'; if (s < 3600) return Math.floor(s / 60) + ' मिनट पहले';
    if (s < 86400) return Math.floor(s / 3600) + ' घंटे पहले'; if (s < 172800) return 'कल';
    return Math.floor(s / 86400) + ' दिन पहले';
  }

  // ---- bell button ----
  var btn = el('button', 'position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 130px);z-index:2147483000;width:46px;height:46px;min-height:0;max-width:46px;margin:0;padding:0;border:0;border-radius:50%;background:#111827;color:#fff;font:22px/46px system-ui,sans-serif;text-align:center;box-shadow:0 3px 10px rgba(0,0,0,.35);opacity:.95');
  btn.id = 'lc-adm-bell'; btn.type = 'button'; btn.setAttribute('aria-label', 'नोटिफिकेशन'); btn.textContent = '🔔';
  var badge = el('span', 'position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:#d4141c;color:#fff;font:700 12px/20px system-ui,sans-serif;display:none');
  btn.appendChild(badge);
  btn.onclick = function () { show(); };
  var MERGE = null, aN = 0;
  function uN() { var u = document.getElementById('hbell-n'); if (!MERGE || !u || u.hidden) return 0; return parseInt(u.textContent, 10) || 0; }
  function paintB() { var n = aN + uN(); badge.style.display = n > 0 ? 'block' : 'none'; badge.textContent = n > 99 ? '99+' : String(n); }
  function setBadge(n) { aN = +n || 0; paintB(); }

  // ---- sheet ----
  var sheet = el('div', 'position:fixed;inset:0;z-index:2147483600;background:#f6f7fb;color:#1f2430;display:none;flex-direction:column;font:15px/1.45 Hind,Poppins,system-ui,sans-serif');
  sheet.id = 'lc-adm-bellsheet';
  var head = el('div', 'background:linear-gradient(135deg,#7a0a10,#d4141c);color:#fff;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 10px;display:flex;align-items:center;gap:10px');
  var back = el('button', 'border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:10px;width:38px;height:38px;font-size:20px;padding:0;min-height:0', '←');
  back.onclick = hide;
  head.appendChild(back); head.appendChild(el('div', 'flex:1;font-weight:800;font-size:18px', '🔔 एडमिन नोटिफिकेशन'));
  var tabs = el('div', 'display:flex;gap:8px;padding:10px 12px;background:#fff;border-bottom:1px solid #eceef2');
  var tList = el('button', '', 'सभी नोटिफिकेशन'), tSet = el('button', '', '⚙️ कौन-सी आएँ');
  [tList, tSet].forEach(function (b) { b.style.cssText = 'flex:1;border:0;border-radius:10px;padding:9px;font-weight:700;font-size:14px;min-height:0'; tabs.appendChild(b); });
  tList.onclick = function () { tab = 'list'; render(); }; tSet.onclick = function () { tab = 'set'; render(); };
  var body = el('div', 'flex:1;overflow:auto;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 20px)');
  sheet.appendChild(head); sheet.appendChild(tabs); sheet.appendChild(body);

  function render() {
    tList.style.background = tab === 'list' ? '#d4141c' : '#f1f2f5'; tList.style.color = tab === 'list' ? '#fff' : '#1f2430';
    tSet.style.background = tab === 'set' ? '#d4141c' : '#f1f2f5'; tSet.style.color = tab === 'set' ? '#fff' : '#1f2430';
    body.innerHTML = '';
    if (!data) { body.appendChild(el('div', 'text-align:center;color:#6b7280;padding:30px', 'लोड हो रहा है…')); return; }
    if (tab === 'set') return renderSet();
    var items = data.items || [];
    if (MERGE && window.lcNotif && lcNotif.open) { // the page's own notices (cards, follow-ups, enquiries) one tap away
      var n = uN(), my = el('button', 'display:flex;align-items:center;gap:10px;width:100%;margin:0 0 10px;padding:12px;min-height:0;border:1.5px solid #e5d0ce;border-radius:12px;background:#fff;color:#1f2430;text-align:left;font:inherit;cursor:pointer');
      my.type = 'button';
      my.innerHTML = '<span style="flex:none;width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#d4141c,#7a0a10);color:#fff"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></span>' +
        '<span style="flex:1;min-width:0"><b style="display:block;font-size:15px">मेरी सूचनाएँ</b><small style="display:block;color:#6b7280;font-size:12.5px">कार्ड व्यू, फ़ॉलो-अप, पूछताछ, ऑर्डर</small></span>' +
        (n ? '<span style="flex:none;min-width:22px;height:22px;padding:0 7px;border-radius:11px;background:#d4141c;color:#fff;font:800 12px/22px system-ui,sans-serif;text-align:center">' + (n > 99 ? '99+' : n) + '</span>' : '') + '<span style="flex:none;color:#b8a9a9;font-size:20px">›</span>';
      my.onclick = function () { hide(); setTimeout(function () { try { lcNotif.open(); } catch (e) { } }, 350); };
      body.appendChild(my);
      body.appendChild(el('div', 'font:800 12.5px system-ui,sans-serif;color:#6b7280;margin:2px 2px 8px', 'एडमिन नोटिफ़िकेशन'));
    }
    if (!items.length) { body.appendChild(el('div', 'text-align:center;color:#6b7280;padding:30px', 'अभी कोई नोटिफिकेशन नहीं है')); return; }
    items.forEach(function (it) {
      var unread = it.id > (data.seenBefore || 0);
      var row = el('div', 'display:flex;gap:10px;background:' + (unread ? '#fff7f7' : '#fff') + ';border:1px solid ' + (unread ? '#f5c2c4' : '#eceef2') + ';border-radius:12px;padding:10px;margin-bottom:8px;cursor:pointer');
      row.appendChild(el('div', 'font-size:22px;line-height:1.2', ICON[it.k] || '🔔'));
      var c = el('div', 'flex:1;min-width:0');
      c.appendChild(el('div', 'font-weight:700;font-size:14.5px;word-break:break-word', it.t || ''));
      if (it.b) c.appendChild(el('div', 'color:#4b5563;font-size:13px;word-break:break-word', it.b));
      c.appendChild(el('div', 'color:#9ca3af;font-size:12px;margin-top:2px', ago(it.at)));
      row.appendChild(c);
      row.onclick = function () { var u = it.u || ''; if (/^\/[^\/]/.test(u)) { hide(); location.href = u; } };
      body.appendChild(row);
    });
  }

  function renderSet() {
    body.appendChild(el('div', 'color:#4b5563;font-size:13.5px;margin:2px 2px 10px', 'जो नोटिफिकेशन नहीं चाहिए, उसका बटन बंद कर दें। बंद वाली न फ़ोन पर आएगी, न इस सूची में।'));
    (data.kinds || []).forEach(function (k) {
      if (k.k === 'test') return;
      var row = el('label', 'display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #eceef2;border-radius:12px;padding:12px;margin-bottom:8px');
      row.appendChild(el('div', 'flex:1;font-weight:600;font-size:14.5px', k.n));
      var st = el('span', 'font-size:12.5px;font-weight:700;color:' + (k.on ? '#16a34a' : '#9ca3af'), k.on ? 'चालू' : 'बंद');
      var sw = el('input', 'width:22px;height:22px;accent-color:#d4141c;margin:0'); sw.type = 'checkbox'; sw.checked = !!k.on;
      sw.onchange = function () {
        var want = sw.checked; sw.disabled = true;
        rpc('lc_admin_bell_set', { p_kind: k.k, p_on: want }).then(function () {
          k.on = want; st.textContent = want ? 'चालू' : 'बंद'; st.style.color = want ? '#16a34a' : '#9ca3af';
        }, function () { sw.checked = !want; alert('सेव नहीं हुआ, फिर से कोशिश करें'); }).then(function () { sw.disabled = false; });
      };
      row.appendChild(st); row.appendChild(sw);
      body.appendChild(row);
    });
  }

  function load(n) {
    return rpc('lc_admin_bell', { p_limit: n || 80 }).then(function (d) { if (d) { var sb4 = data ? data.seenBefore : null; data = d; data.seenBefore = sb4 != null && open ? sb4 : d.seen; setBadge(d.unread || 0); } return d; });
  }
  function show() {
    open = true; tab = 'list'; sheet.style.display = 'flex'; btn.style.display = 'none';
    var p = document.getElementById('lc-adm-pill'); if (p) p.style.visibility = 'hidden';
    data = null; render();
    load(80).then(function (d) {
      render();
      var top = d && d.items && d.items[0] ? d.items[0].id : 0;
      if (top > (d.seen || 0)) rpc('lc_admin_bell_seen', { p_id: top }).then(function () { setBadge(0); }, function () { });
    }, function () { body.innerHTML = ''; body.appendChild(el('div', 'text-align:center;color:#b91c1c;padding:30px', 'नोटिफिकेशन लोड नहीं हुईं, फिर से खोलें')); });
    try { history.pushState({ lcBell: 1 }, ''); } catch (e) { }
  }
  function hide() {
    if (!open) return; open = false; sheet.style.display = 'none'; btn.style.display = '';
    var p = document.getElementById('lc-adm-pill'); if (p) p.style.visibility = '';
    try { if (history.state && history.state.lcBell) history.back(); } catch (e) { }
  }
  window.addEventListener('popstate', function () { if (open) { open = false; sheet.style.display = 'none'; btn.style.display = ''; var p = document.getElementById('lc-adm-pill'); if (p) p.style.visibility = ''; } });

  // hide the bell while a full-screen form or sheet of the page is open (same rule as the admin pill)
  function covered() {
    var W = innerWidth, H = innerHeight, c = document.body ? document.body.children : [];
    for (var i = 0; i < c.length; i++) {
      var e = c[i]; if (/^lc-(adm|dock|upd)/.test(e.id || '')) continue;
      var s = getComputedStyle(e); if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.1) continue;
      var r = e.getBoundingClientRect(); if (r.width >= W * 0.9 && r.height >= H * 0.75) return true;
    }
    return false;
  }
  function start() {
    if (!document.body) return setTimeout(start, 200);
    // header bar if the page has one (badge stays on the bell)
    /* 28 Dec 2026 John (screenshot of the Admin app home: two bells in the top bar): on the LiveCard home the page's own bell
       (#hbell, card / follow-up / enquiry notices) and this admin bell are now ONE bell. It opens the admin list, whose first row
       opens "मेरी सूचनाएँ"; its badge is both counts added together. */
    var ub = document.getElementById('hbell');
    if (ub) {
      MERGE = ub; ub.removeAttribute('onclick'); ub.onclick = function (e) { e.preventDefault(); show(); };
      ub.title = 'सूचनाएँ'; ub.setAttribute('aria-label', 'सूचनाएँ'); try { head.children[1].textContent = 'सूचनाएँ'; } catch (e) { }
      var un = document.getElementById('hbell-n'); if (un) un.style.setProperty('display', 'none', 'important');
      badge.style.cssText = 'position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#facc15;color:#111;font:800 11px/18px system-ui,sans-serif;text-align:center;display:none;pointer-events:none';
      ub.appendChild(badge); btn = ub; btn.__hdr = 1;
      if (un) try { new MutationObserver(paintB).observe(un, { childList: true, characterData: true, subtree: true, attributes: true }); } catch (e) { }
      document.body.appendChild(sheet); load(1).catch(function () { });
      setInterval(function () { if (!open && !document.hidden) load(1).catch(function () { }); }, 60000);
      return;
    }
    var hb = hdrBtn('lc-adm-bell-h', '🔔', 'एडमिन नोटिफ़िकेशन', 1);
    if (hb) { hb.onclick = function () { show(); }; badge.style.cssText = ''; hb.removeChild(hb.__badge); hb.appendChild(badge); badge.style.display = 'none'; btn = hb; btn.__hdr = 1; }
    else document.body.appendChild(btn);
    document.body.appendChild(sheet);
    load(1).catch(function () { });
    setInterval(function () { if (!open && !document.hidden) load(1).catch(function () { }); }, 60000);
    setInterval(function () { if (!open && !btn.__hdr) btn.style.display = covered() ? 'none' : ''; }, 700);
  }
  window.lcAdminBell = { open: show };
  start();
})();
