/* LiveCard reseller helper (20 Dec 2026).
   1) Remembers a reseller code from ?rs=CODE (any page that loads this file) for 30 days.
   2) On studio pages, after login, links a new account to that reseller (lc_rs_claim) once.
   3) Shows a "🤝 रीसेलर पैनल" tile to resellers, and a small "रीसेलर बनें" tile to everyone else,
      on the studio home (#c-ref), the app home (#h-pts) and apphome (.g grid). */
(function () {
  var KEY = 'lc_rs_code', TS = 'lc_rs_at';
  try {
    var q = new URLSearchParams(location.search).get('rs');
    if (q && /^[A-Za-z0-9]{3,12}$/.test(q)) { localStorage.setItem(KEY, q.toUpperCase()); localStorage.setItem(TS, String(Date.now())); }
    var at = +localStorage.getItem(TS) || 0; if (at && Date.now() - at > 30 * 864e5) { localStorage.removeItem(KEY); localStorage.removeItem(TS); }
  } catch (e) { }
  if (!/^\/studio(\/|$)/.test(location.pathname)) return; // website pages: only remember the code
  var SB_URL = 'https://rxhanrtoaplwphmwpgqg.supabase.co', SB_KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  function lib() { return new Promise(function (ok) { if (window.supabase) return ok(); var n = 0, t = setInterval(function () { if (window.supabase || ++n > 40) { clearInterval(t); ok(); } }, 250); }); }
  function tile(me, req) {
    var a = document.createElement('a'); a.id = 'lc-rs-tile'; a.href = '/studio/reseller/';
    var isR = me && me.active;
    a.style.cssText = 'display:flex;align-items:center;gap:12px;text-decoration:none;border-radius:16px;padding:12px 14px;margin:0 0 12px;box-sizing:border-box;' +
      (isR ? 'background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff' : 'background:#f0fdfa;border:1.5px solid #5eead4;color:#134e4a');
    var t1 = isR ? '🤝 रीसेलर पैनल' : (req && req.status === 'new' ? '🤝 रीसेलर अनुरोध भेजा गया' : '🤝 रीसेलर बनें');
    var t2 = isR ? ('आपका कोड ' + me.code + ' · बाकी कमीशन ₹' + (me.balance || 0)) : (req && req.status === 'new' ? 'एडमिन की मंज़ूरी का इंतज़ार' : 'LiveCard कार्ड बनाएँ, हर कार्ड पर कमीशन कमाएँ');
    a.innerHTML = '<span style="font-size:30px;line-height:1">🤝</span><span style="flex:1;min-width:0"><b style="display:block;font-size:16px"></b><small style="display:block;font-size:12.5px;opacity:.9"></small></span><span style="font-size:22px">›</span>';
    a.querySelector('b').textContent = t1.replace(/^🤝 /, ''); a.querySelector('small').textContent = t2;
    return a;
  }
  function place(el) {
    var old = document.getElementById('lc-rs-tile'); if (old) old.remove();
    var ref = document.getElementById('c-ref');
    /* studio home only: on other tabs the tile stays hidden (index.html setTab toggles it) */
    var curTab = document.body && document.body.getAttribute('data-tab');
    if (ref && ref.parentNode) { if (curTab && curTab !== 'home') el.classList.add('tab-h'); ref.parentNode.insertBefore(el, ref); return true; }
    var pts = document.getElementById('h-pts');
    if (pts && pts.parentNode) { pts.parentNode.insertBefore(el, pts.nextSibling); return true; }
    var g = document.querySelector('.app .w .g');
    if (g && g.parentNode) { el.style.margin = '12px 0'; g.parentNode.insertBefore(el, g.nextSibling); return true; }
    return false;
  }
  lib().then(async function () {
    if (!window.supabase) return;
    var sb = window.__lcRsSb || (window.__lcRsSb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'spywell-studio-auth', detectSessionInUrl: false } }));
    var s = await sb.auth.getSession(); var u = s && s.data && s.data.session && s.data.session.user;
    if (!u) return;
    var code = null; try { code = localStorage.getItem(KEY); } catch (e) { }
    if (code) { try { var c = await sb.rpc('lc_rs_claim', { p_code: code }); if (c && c.data && c.data.state !== 'login') { localStorage.removeItem(KEY); localStorage.removeItem(TS); } } catch (e) { } }
    try { var inv = localStorage.getItem('lc_rs_inv'); if (inv && !/\/studio\/reseller\//.test(location.pathname)) { localStorage.removeItem('lc_rs_inv'); location.href = '/studio/reseller/?inv=' + encodeURIComponent(inv); return; } } catch (e) { }
    if (/\/studio\/(reseller|admin)\//.test(location.pathname)) return;
    var me = null, req = null;
    try { var r = await sb.rpc('lc_rs_me'); me = r && r.data; } catch (e) { }
    window.__lcRs = !!(me && me.active);
    if (!me) { try { var q2 = await sb.rpc('lc_rs_my_request'); req = q2 && q2.data; } catch (e) { } }
    place(tile(me, req));
    /* the app home re-draws its screen on every tab change: put the tile back when its spot comes back */
    var busy = false, ob = new MutationObserver(function () {
      if (busy || document.getElementById('lc-rs-tile')) return; busy = true;
      setTimeout(function () { busy = false; if (!document.getElementById('lc-rs-tile')) place(tile(me, req)); }, 120);
    });
    ob.observe(document.body, { childList: true, subtree: true });
  });
})();
