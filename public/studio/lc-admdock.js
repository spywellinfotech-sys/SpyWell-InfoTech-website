// LiveCard app: admin side panel (21 Dec 2026, John: "Admin ke liye app me insights ka button ... side se slide hone wala ... jisme admin ke sab function ho").
// Loaded by app-update.js (LiveCard app and LiveCard Admin app). Shows a small tab on the right edge only for the admin
// (server check studio_is_admin). Tapping it slides out a panel: today's numbers (lc_admin_dock) + every admin tool.
// The tab can be dragged up or down. All admin data stays protected on the server (every admin RPC checks studio_roles).
(function () {
  try { if (window.top !== window) return; } catch (e) { return; }
  if (window.__lcDock) return; window.__lcDock = 1;
  if (/[?&]embed=1/.test(location.search)) return;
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
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', SK = 'spywell-studio-auth';
  var P = location.pathname, HOME = /^\/studio\/?$/.test(P);

  function sess() { try { var j = JSON.parse(localStorage.getItem(SK) || 'null'); j = j && (j.access_token ? j : j.currentSession); return j && j.access_token ? j : null; } catch (e) { return null; } }
  function uid() { var s = sess(); try { return (s.user && s.user.id) || JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } }
  function rpc(n, a) {
    try { if (window.__sb && window.__sb.rpc) return window.__sb.rpc(n, a || {}).then(function (r) { if (r.error) throw r.error; return r.data; }); } catch (e) { }
    var s = sess(); if (!s) return Promise.reject('nologin');
    return fetch(SB + '/rest/v1/rpc/' + n, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(a || {}) })
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); });
  }
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }

  // where each tool lives; fn: run on the studio home (functions there), else open that page
  function goHome(act) { if (HOME) { runAct(act); return; } location.href = '/studio/#lcadm=' + act; }
  function runAct(act) {
    var n = 0; (function t() {
      var f = { cardfor: window.lcCardFor, invite: window.lcInvite, leads: window.lcReqList }[act];
      if (typeof f === 'function' && window.__lcAdm) { try { f(); } catch (e) { } return; }
      if (++n < 40) setTimeout(t, 250);
    })();
  }
  function goAdmin(h) { location.href = '/studio/admin/' + (h || ''); }
  // 24 Dec 2026 (John: "Admin ke Sab Function organise kar do Groups me", "Related Groups me lagao sab functions"):
  // the tool list is the shared grouped list in lc-admmenu.js (same as the admin panel, the + button and /admin/)
  function needMenu(cb) { if (window.LCAdmMenu) return cb(); var sc = document.createElement('script'); sc.src = '/studio/lc-admmenu.js?v=10'; sc.onload = cb; sc.onerror = cb; (document.head || document.documentElement).appendChild(sc); }
  var hotC = 0;
  var tab, ov, pan, statBox, badge, open = false;
  function build() {
    if (tab) return;
    var st = document.createElement('style');
    st.textContent = '#lc-dock-tab{position:fixed;right:0;z-index:2147483000;width:30px;height:96px;border-radius:14px 0 0 14px;background:linear-gradient(180deg,#d4141c,#7a0a10);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;box-shadow:-3px 3px 12px rgba(0,0,0,.3);font:800 12px/1 system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer}' +
      '#lc-dock-tab span.v{writing-mode:vertical-rl;letter-spacing:1px}#lc-dock-tab b{position:absolute;top:-6px;left:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#facc15;color:#111;font-size:11px;line-height:18px;text-align:center;display:none}' +
      '#lc-dock-ov{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .25s}#lc-dock-ov.on{opacity:1;pointer-events:auto}' +
      '#lc-dock-p{position:fixed;top:0;right:0;bottom:0;z-index:2147483002;width:min(88vw,380px);background:#f6f3f2;box-shadow:-8px 0 24px rgba(0,0,0,.25);transform:translateX(105%);transition:transform .28s ease;display:flex;flex-direction:column;font-family:Hind,Poppins,system-ui,sans-serif;color:#1c1414}#lc-dock-p.on{transform:none}' +
      '#lc-dock-p .hd{display:flex;align-items:center;gap:8px;padding:12px 12px;background:linear-gradient(135deg,#7a0a10,#d4141c);color:#fff;padding-top:calc(12px + env(safe-area-inset-top))}#lc-dock-p .hd b{flex:1;font-size:17px}' +
      '#lc-dock-p .hd button{width:36px;height:36px;margin:0;min-height:0;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:18px}' +
      '#lc-dock-p .bd{flex:1;overflow:auto;padding:10px 10px 28px;-webkit-overflow-scrolling:touch}#lc-dock-p h4{margin:14px 2px 6px;font-size:13px;color:#7a6248;font-weight:800}' +
      '#lc-dock-p .kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#lc-dock-p .k{background:#fff;border:1px solid #eadfd4;border-radius:12px;padding:7px 4px;text-align:center;cursor:pointer}#lc-dock-p .k b{display:block;font-size:19px;line-height:1.15;color:#8b1a2b}#lc-dock-p .k span{display:block;font-size:11px;line-height:1.25;color:#6b5a4a}#lc-dock-p .k.hot b{color:#d4141c}#lc-dock-p .k.hot{border-color:#f5b4b4;background:#fff5f5}' +
      '#lc-dock-p .tg{display:grid;grid-template-columns:1fr 1fr;gap:7px}#lc-dock-p .t{display:flex;align-items:center;gap:7px;padding:10px 9px;border-radius:12px;color:#fff;text-decoration:none;font-weight:800;font-size:13px;line-height:1.25;min-width:0;border:0;text-align:left;margin:0;min-height:0;width:auto}#lc-dock-p .t i{font-style:normal;font-size:19px;flex:none}' +
      '#lc-dock-p .nt{font-size:11.5px;color:#888;margin:6px 2px 0}';
    document.head.appendChild(st);
    var hb = hdrBtn('lc-dock-hb', '🛡️', 'एडमिन पैनल · आज की गिनती और सब काम', 2);
    if (hb) { tab = hb; tab.__hdr = 1; badge = hb.__badge; hb.onclick = function () { show(true); }; }
    else {
    tab = el('div'); tab.id = 'lc-dock-tab'; tab.setAttribute('role', 'button'); tab.setAttribute('aria-label', 'एडमिन पैनल');
    tab.appendChild(el('span', 'font-size:15px', '🛡️')); var tv = el('span', '', 'एडमिन'); tv.className = 'v'; tab.appendChild(tv);
    badge = el('b'); tab.appendChild(badge);
    var top = 42; try { top = Math.min(85, Math.max(8, +localStorage.getItem('lc_dock_y') || 42)); } catch (e) { }
    tab.style.top = top + '%';
    // tap opens; drag moves it up/down
    var sy = 0, st0 = 0, moved = false, down = false;
    tab.addEventListener('pointerdown', function (e) { down = true; moved = false; sy = e.clientY; st0 = tab.getBoundingClientRect().top; try { tab.setPointerCapture(e.pointerId); } catch (x) { } });
    tab.addEventListener('pointermove', function (e) { if (!down) return; var d = e.clientY - sy; if (Math.abs(d) > 6) moved = true; if (moved) { var y = Math.min(innerHeight - 100, Math.max(8, st0 + d)); tab.style.top = y + 'px'; } });
    tab.addEventListener('pointerup', function () { if (!down) return; down = false; if (moved) { var pc = Math.round(tab.getBoundingClientRect().top / innerHeight * 100); tab.style.top = pc + '%'; try { localStorage.setItem('lc_dock_y', String(pc)); } catch (x) { } } else show(true); });
    tab.addEventListener('pointercancel', function () { down = false; });
    document.body.appendChild(tab);
    }

    ov = el('div'); ov.id = 'lc-dock-ov'; ov.onclick = function () { show(false); }; document.body.appendChild(ov);
    pan = el('div'); pan.id = 'lc-dock-p';
    var hd = el('div'); hd.className = 'hd'; hd.appendChild(el('b', '', '🛡️ एडमिन'));
    var rf = el('button', '', '↻'); rf.type = 'button'; rf.setAttribute('aria-label', 'रिफ़्रेश'); rf.onclick = loadStats; hd.appendChild(rf);
    var cl = el('button', '', '✕'); cl.type = 'button'; cl.setAttribute('aria-label', 'बंद करें'); cl.onclick = function () { show(false); }; hd.appendChild(cl);
    pan.appendChild(hd);
    var bd = el('div'); bd.className = 'bd'; pan.appendChild(bd);
    bd.appendChild(el('h4', 'margin-top:4px', '📊 आज की इनसाइट्स'));
    statBox = el('div'); statBox.className = 'kp'; bd.appendChild(statBox);
    var nt = el('div'); nt.className = 'nt'; nt.id = 'lc-dock-at'; bd.appendChild(nt);
    bd.appendChild(el('h4', '', '🛡️ एडमिन के सब काम'));
    var mb = el('div'); bd.appendChild(mb);
    needMenu(function () {
      if (!window.LCAdmMenu) { mb.appendChild(el('div', 'padding:8px;color:#b00020;font-size:13px', 'लिस्ट नहीं खुली, पेज रिफ़्रेश करें।')); return; }
      LCAdmMenu.render(mb, { key: 'dock', onPick: function () { show(false); } });
      LCAdmMenu.onCounts(function (c) { hotC = LCAdmMenu.total(c); setBadge(); });
    });
    document.body.appendChild(pan);
    // Android back button / gesture closes the panel first
    window.addEventListener('popstate', function () { if (open) show(false, true); });
  }
  function show(v, fromBack) {
    if (v === open) return; open = v;
    ov.classList.toggle('on', v); pan.classList.toggle('on', v); if (!tab.__hdr) tab.style.display = v ? 'none' : 'flex';
    if (v) { try { history.pushState({ lcDock: 1 }, ''); } catch (e) { } loadStats(); }
    else if (!fromBack) { try { if (history.state && history.state.lcDock) history.back(); } catch (e) { } }
  }
  function tile(n, t, hot, fn) { var d = el('div'); d.className = 'k' + (hot && n > 0 ? ' hot' : ''); d.appendChild(el('b', '', n == null ? '–' : String(n))); d.appendChild(el('span', '', t)); if (fn) d.onclick = function () { show(false); fn(); }; statBox.appendChild(d); }
  function paint(d) {
    statBox.textContent = '';
    var ins = function () { location.href = '/studio/siteins/'; }, adm = function () { goAdmin(''); };
    tile(d.visitors_today, 'आज विज़िटर', 0, ins); tile(d.visits_today, 'आज विज़िट', 0, ins); tile(d.online, 'अभी ऑनलाइन', 0, ins);
    tile(d.card_views_today, 'आज कार्ड व्यू', 0, ins); tile(d.shares_today, 'आज शेयर', 0, ins); tile(d.app_today, 'आज ऐप खुला', 0, ins);
    tile(d.users_today, 'आज नए यूज़र', 0, function () { goAdmin('#newtoday'); }); tile(d.cards_today, 'आज नए कार्ड', 0, adm); tile(d.leads_new, 'नई लीड', 1, function () { goAdmin('#leads'); });
    tile(d.users, 'कुल यूज़र', 0, adm); tile(d.live_cards, 'लाइव कार्ड', 0, adm); tile(d.drafts, 'अधूरे (ड्राफ़्ट)', 0, function () { location.href = '/studio/waremind/'; });
    if (d.store_new) tile(d.store_new, 'नए स्टोर ऑर्डर', 1, function () { location.href = '/studio/store/?t=ord&d=06066c96-4ab5-45fe-b1e4-c63b5e8c8dcf'; });
    var at = document.getElementById('lc-dock-at'); if (at) at.textContent = 'अभी अपडेट हुआ: ' + new Date().toLocaleTimeString('hi-IN', { hour: 'numeric', minute: '2-digit' });
    lastHot = (+d.leads_new || 0) + (+d.store_new || 0); setBadge();
  }
  var lastHot = 0;
  function setBadge() { if (!badge) return; var hot = Math.max(lastHot, hotC); badge.textContent = hot > 99 ? '99+' : String(hot); badge.style.display = hot ? 'block' : 'none'; }
  function loadStats() {
    if (!statBox) return;
    if (!statBox.firstChild) statBox.appendChild(el('div', 'grid-column:1/-1;padding:10px;color:#888;font-size:13px', 'लोड हो रहा है…'));
    rpc('lc_admin_dock').then(function (d) { if (d) { paint(d); try { sessionStorage.setItem('lc_dock_last', JSON.stringify(d)); } catch (e) { } } })
      .catch(function () { if (statBox.firstChild && statBox.firstChild.className !== 'k') statBox.firstChild.textContent = 'इनसाइट्स नहीं खुलीं। ↻ दबाकर फिर कोशिश करें।'; });
  }

  function start() {
    var u = uid(); if (!u) return;
    var ck = ''; try { ck = localStorage.getItem('lc_dock_adm') || ''; } catch (e) { }
    if (ck === u) up();
    rpc('studio_is_admin').then(function (a) {
      if (a === true) { try { localStorage.setItem('lc_dock_adm', u); } catch (e) { } up(); }
      else { try { localStorage.removeItem('lc_dock_adm'); } catch (e) { } teardown(); }
    }).catch(function () { });
  }
  var upd = false;
  function teardown() { if (open) show(false); [tab, ov, pan].forEach(function (x) { if (x) x.remove(); }); tab = ov = pan = statBox = badge = null; upd = false; }
  function up() {
    if (upd) return; upd = true; build();
    try { var l = JSON.parse(sessionStorage.getItem('lc_dock_last') || 'null'); if (l) paint(l); else rpc('lc_admin_dock').then(function (d) { if (d) paint(d); }).catch(function () { }); } catch (e) { }
    // tool asked for from another page: /studio/#lcadm=cardfor|invite|leads
    var m = /[#&]lcadm=(cardfor|invite|leads)/.exec(location.hash);
    if (m && HOME) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } runAct(m[1]); }
  }
  // hide the tab if the person logs out on this page
  setInterval(function () { if (tab && !sess()) teardown(); }, 5000);
  // 22 Dec 2026 (John's screenshot): the tab sat over the new-card form. It now hides while a full-screen form or sheet is open.
  function covered() {
    var W = innerWidth, H = innerHeight, c = document.body ? document.body.children : [];
    for (var i = 0; i < c.length; i++) {
      var e = c[i]; if (/^lc-(adm|dock|upd)/.test(e.id || '')) continue;
      var s = getComputedStyle(e); if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.1) continue;
      var r = e.getBoundingClientRect(); if (r.width >= W * 0.9 && r.height >= H * 0.75) return true;
    }
    return false;
  }
  setInterval(function () { if (!tab || open || tab.__hdr) return; tab.style.display = covered() ? 'none' : 'flex'; }, 600);
  if (document.body) setTimeout(start, 400); else document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); });
})();
