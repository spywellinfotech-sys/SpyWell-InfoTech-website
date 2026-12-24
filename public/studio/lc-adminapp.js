// LiveCard Admin app only (separate APK, ViNative.isAdminApp() === true). Loaded by app-update.js.
// - login screen: email + password / email code / mobile (the admin app has no Google sign-in of its own)
// - only the LiveCard admin can use it: anyone else gets a "admin only" screen and a logout button
//   (the admin data itself is protected on the server: every admin RPC checks studio_roles)
// - opens on the admin panel; a small button switches between the admin panel and the LiveCard home
(function () {
  var NV = window.ViNative;
  try { if (!NV || !NV.isAdminApp || !NV.isAdminApp()) return; } catch (e) { return; }
  try { if (window.top !== window) return; } catch (e) { return; }
  if (window.__lcAdmOn) return; window.__lcAdmOn = 1;
  var SB = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', SK = 'spywell-studio-auth';
  var ADMIN = '/studio/admin/', P = location.pathname;
  var isAdminPage = /^\/studio\/admin\/?$/.test(P), isHome = /^\/studio\/?$/.test(P);
  // a notification or admin tool that opens a home tool (lead box, card create) must not be moved to the admin panel
  if (isHome && /lcadm=|[?&](go|edit)=/.test(location.hash + location.search)) setStay(true); // 24 Dec 2026: ✏️ edit from the admin user page opens the card editor here (was bounced back to the admin panel)
  function tok() { try { var j = JSON.parse(localStorage.getItem(SK) || 'null'); return (j && (j.access_token || (j.currentSession && j.currentSession.access_token))) || ''; } catch (e) { return ''; } }
  function stay() { try { return sessionStorage.getItem('lc_adm_stay') === '1'; } catch (e) { return false; } }
  function setStay(v) { try { if (v) sessionStorage.setItem('lc_adm_stay', '1'); else sessionStorage.removeItem('lc_adm_stay'); } catch (e) { } }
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

  function loginUi() {
    var g = document.getElementById('g-btn'), em = document.getElementById('li-em');
    if (!g || !em || g.__adm) return; g.__adm = 1;
    g.style.display = 'none';
    var k = g.previousElementSibling; if (k && k.className === 'k') k.style.display = 'none';
    em.hidden = false; em.style.setProperty('display', 'block', 'important'); // the studio stylesheet hides #li-em with !important
    try { document.getElementById('li-e').required = true; document.getElementById('li-p').required = true; } catch (e) { }
    var n = document.createElement('div');
    n.style.cssText = 'background:#111827;color:#fde047;border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:14px;line-height:1.5;font-weight:600';
    n.textContent = '🛡️ LiveCard Admin: अपने एडमिन ईमेल और पासवर्ड से लॉगिन करें (या नीचे ईमेल OTP से)।';
    g.parentNode.insertBefore(n, g);
    g.parentNode.insertBefore(em, g); // email + password first, right under the note
    var gs = document.getElementById('g-gsi'); if (gs) gs.style.display = 'none';
  }

  function block() {
    if (document.getElementById('lc-adm-block')) return;
    var ov = document.createElement('div'); ov.id = 'lc-adm-block';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#111827;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font-family:system-ui,sans-serif;text-align:center';
    ov.innerHTML = '<div style="max-width:360px"><div style="font-size:52px">🛡️</div><div style="font-size:20px;font-weight:800;margin:8px 0">यह ऐप सिर्फ़ LiveCard एडमिन के लिए है</div>' +
      '<div style="font-size:14px;color:#cbd5e1;margin-bottom:18px">इस खाते को एडमिन की अनुमति नहीं है। ग्राहक वाला LiveCard ऐप livecard.in से लें।</div>' +
      '<button id="lc-adm-out" style="width:100%;padding:14px;border:0;border-radius:14px;background:#d4141c;color:#fff;font-weight:800;font-size:16px">लॉगआउट करें</button></div>';
    (document.body || document.documentElement).appendChild(ov);
    document.getElementById('lc-adm-out').onclick = function () {
      var t = tok();
      var done = function () { try { if (NV.pushOff) NV.pushOff(); } catch (e) { } try { localStorage.removeItem(SK); } catch (e) { } setStay(false); location.replace('/studio/'); };
      if (!t) return done();
      fetch(SB + '/auth/v1/logout', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t } }).then(done, done);
    };
  }

  // 23 Dec 2026 (John): admin notifications (orders, payments, online users, leads, new users, alerts, printer) come to
  // this Admin app; the user app gets only that user's own notifications. The server keeps them apart (lc_push_devices.app).
  var pushKey = '', pushOn = false;
  function rid() { var a = new Uint8Array(24); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  // notification bell with per-type on/off (lc-admbell.js)
  function bell() {
    if (window.__lcBell || document.getElementById('lc-admbell-js')) return;
    var b = document.createElement('script'); b.id = 'lc-admbell-js'; b.src = '/studio/lc-admbell.js?v=2'; b.defer = true;
    (document.head || document.documentElement).appendChild(b);
  }
  function pushReg(t) {
    if (!NV.pushSetup || pushOn) return;
    var key = ''; try { key = NV.pushKey() || ''; } catch (e) { }
    if (!key) key = rid();
    fetch(SB + '/rest/v1/rpc/lc_push_register', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_key: key, p_platform: 'android', p_sub: null, p_app: 'admin' }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (since) {
        if (since === null || since === undefined) return;
        pushKey = key; pushOn = true;
        try { NV.pushSetup(key, String(since || 0)); } catch (e) { }
      }, function () { });
  }
  // while the Admin app is open, look for new admin notifications every 45 s (closed: Android checks every ~15 min)
  setInterval(function () {
    if (!pushOn || document.hidden) return;
    try { if (NV.pushAllowed && !NV.pushAllowed()) return; NV.pushSetup(pushKey, '0'); } catch (e) { }
  }, 45000);

  var lastTok = '', isAdm = false;
  function check() {
    var t = tok();
    if (!t) { lastTok = ''; return; }
    if (t === lastTok) return; lastTok = t;
    fetch(SB + '/rest/v1/rpc/studio_is_admin', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d === true) {
          isAdm = true;
          pushReg(t);
          bell();
          var o = document.getElementById('lc-adm-block'); if (o) o.remove();
          if (isHome && !stay()) location.replace(ADMIN);
        } else if (d === false) block();
        else lastTok = ''; // network / server problem: try again later
      }, function () { lastTok = ''; });
  }

  function pill() {
    if (document.getElementById('lc-adm-pill') || document.getElementById('lc-adm-pill-h') || !isAdm || !tok()) return;
    if (isHome && !stay()) return; // about to move to the admin panel
    var go = function () { if (isAdminPage) { setStay(true); location.href = '/studio/'; } else { setStay(false); location.href = ADMIN; } };
    if (hdrSlot()) {
      // page has a top bar: admin sub-pages already have their own back link; the admin panel gets a home icon in the bar
      if (!isAdminPage) return;
      var hb = hdrBtn('lc-adm-pill-h', '🏠', 'LiveCard होम (यूज़र वाला)', 4); if (!hb) return; hb.onclick = go;
      var um = document.querySelector('body>.top a[href="/studio/#me"]'); if (um) um.style.display = 'none'; // same job as the home icon
      return;
    }
    var b = document.createElement('button'); b.id = 'lc-adm-pill'; b.type = 'button';
    b.textContent = isAdminPage ? '🏠 LiveCard' : '🛡️ एडमिन पैनल';
    b.style.cssText = 'position:fixed;left:10px;right:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 86px);z-index:2147483000;width:auto;max-width:max-content;min-height:0;height:auto;margin:0;padding:8px 13px;border:0;border-radius:999px;background:#111827;color:#fde047;font:700 13px system-ui,sans-serif;line-height:1.2;box-shadow:0 3px 10px rgba(0,0,0,.35);opacity:.92';
    b.onclick = function () { if (isAdminPage) { setStay(true); location.href = '/studio/'; } else { setStay(false); location.href = ADMIN; } };
    document.body.appendChild(b);
  }

  // 22 Dec 2026 (John's screenshot): the pill took the page's full-width button style and sat over the form and its Save
  // button. Now it keeps its own small size and hides while a full-screen form or sheet is open.
  function covered() {
    var W = innerWidth, H = innerHeight, c = document.body ? document.body.children : [];
    for (var i = 0; i < c.length; i++) {
      var e = c[i]; if (/^lc-(adm|dock|upd)/.test(e.id || '')) continue;
      var s = getComputedStyle(e); if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.1) continue;
      var r = e.getBoundingClientRect(); if (r.width >= W * 0.9 && r.height >= H * 0.75) return true;
    }
    return false;
  }
  function fit() { var b = document.getElementById('lc-adm-pill'); if (b) b.style.display = covered() ? 'none' : ''; }
  setInterval(fit, 600);
  function tick() { loginUi(); check(); pill(); fit(); }
  if (document.body) tick(); else document.addEventListener('DOMContentLoaded', tick);
  setInterval(tick, 1500);
  window.addEventListener('storage', function (e) { if (e.key === SK) tick(); });
})();
