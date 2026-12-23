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
  function setBadge(n) { badge.style.display = n > 0 ? 'block' : 'none'; badge.textContent = n > 99 ? '99+' : String(n); }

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
    document.body.appendChild(btn); document.body.appendChild(sheet);
    load(1).catch(function () { });
    setInterval(function () { if (!open && !document.hidden) load(1).catch(function () { }); }, 60000);
    setInterval(function () { if (!open) btn.style.display = covered() ? 'none' : ''; }, 700);
  }
  window.lcAdminBell = { open: show };
  start();
})();
