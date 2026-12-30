/* LiveCard mini store orders on the app home (20 Dec 2026).
   Shows the card owner a "🛒 N नए ऑर्डर" tile (or a quiet "🧾 मेरे स्टोर के ऑर्डर" tile when there is no new order)
   on the studio home (#c-ref), the app home (#h-pts) and apphome (.g grid). One small RPC (lc_store_orders_me),
   again when the app comes back to the screen (at most once a minute). */
(function () {
  if (!/^\/studio(\/|$)/.test(location.pathname) || /\/studio\/(store|admin|reseller)\//.test(location.pathname)) return;
  var SB_URL = 'https://rxhanrtoaplwphmwpgqg.supabase.co', SB_KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var ME = null, last = 0, ID = 'lc-ord-tile';
  function lib() { return new Promise(function (ok) { if (window.supabase) return ok(); var n = 0, t = setInterval(function () { if (window.supabase || ++n > 40) { clearInterval(t); ok(); } }, 250); }); }
  function tile(m) {
    var a = document.createElement('a'); a.id = ID;
    a.href = '/studio/store/?t=ord' + (m.d ? '&d=' + encodeURIComponent(m.d) : '');
    var hot = m.n > 0;
    a.style.cssText = 'display:flex;align-items:center;gap:12px;text-decoration:none;border-radius:16px;padding:12px 14px;margin:0 0 12px;box-sizing:border-box;' +
      (hot ? 'background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff;box-shadow:0 6px 18px rgba(180,14,21,.25)' : 'background:#fff;border:1.5px solid #f1c4c6;color:#7a0a10');
    a.innerHTML = '<span style="font-size:30px;line-height:1;position:relative">🛒</span><span style="flex:1;min-width:0"><b style="display:block;font-size:16px"></b><small style="display:block;font-size:12.5px;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></small></span><span style="font-size:22px">›</span>';
    a.querySelector('b').textContent = hot ? (m.n + ' नए ऑर्डर आए हैं') : 'मेरे स्टोर के ऑर्डर';
    a.querySelector('small').textContent = hot && m.last ? ('ताज़ा: ' + (m.last.code || ('#' + m.last.id)) + ' · ' + (m.last.name || '') + ' · ₹' + Number(m.last.total || 0).toLocaleString('en-IN')) : 'मिनी स्टोर के सारे ऑर्डर यहाँ देखें';
    if (hot) { var dot = document.createElement('i'); dot.textContent = m.n > 99 ? '99+' : String(m.n); dot.style.cssText = 'position:absolute;top:-6px;right:-10px;background:#fff;color:#d4141c;font:800 11px system-ui;border-radius:10px;padding:1px 5px;font-style:normal'; a.firstChild.appendChild(dot); }
    return a;
  }
  function place() {
    var old = document.getElementById(ID); if (old) old.remove();
    if (!ME || (!ME.store && !ME.n)) return;
    var el = tile(ME);
    var ref = document.getElementById('c-ref');
    /* studio home only: on other tabs the tile stays hidden (index.html setTab toggles it) */
    var curTab = document.body && document.body.getAttribute('data-tab');
    if (ref && ref.parentNode) { if (curTab && curTab !== 'home') el.classList.add('tab-h'); ref.parentNode.insertBefore(el, ref); return; }
    var pts = document.getElementById('h-pts');
    if (pts && pts.parentNode) { if (curTab && curTab !== 'home') el.classList.add('tab-h'); pts.parentNode.insertBefore(el, pts); return; }
    var g = document.querySelector('.app .w .g');
    if (g && g.parentNode) { el.style.margin = '12px 0'; g.parentNode.insertBefore(el, g); }
  }
  lib().then(async function () {
    if (!window.supabase) return;
    var sb = window.__lcRsSb || (window.__lcRsSb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'spywell-studio-auth', detectSessionInUrl: false } }));
    var demo = /[?&]lcord=1\b/.test(location.search);
    var s = await sb.auth.getSession(); if (!demo && !(s && s.data && s.data.session)) return;
    // 22 Dec 2026 John: user app stays free of admin things ("Mera app jo hai Vo alag user app rakhna hai"): LiveCard's own store orders show only in the Admin app / admin web
    var admCtx = false; try { admCtx = !!(window.ViNative && window.ViNative.isAdminApp && window.ViNative.isAdminApp()) || sessionStorage.getItem('lc_ctx') === 'admin'; } catch (e) { }
    if (!demo && !admCtx) { try { var ia = await sb.rpc('studio_is_admin'); if (ia && ia.data === true) return; } catch (e) { } }
    async function load() { if (demo) { ME = { store: true, n: 2, last: { id: 12, name: 'Ramesh Kumar', total: 1230 } }; place(); return; } last = Date.now(); try { var r = await sb.rpc('lc_store_orders_me'); if (!r.error) ME = r.data; } catch (e) { } place(); }
    await load();
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Date.now() - last > 60000) load(); });
    var busy = false, ob = new MutationObserver(function () {
      if (busy || !ME || (!ME.store && !ME.n) || document.getElementById(ID)) return; busy = true;
      setTimeout(function () { busy = false; if (!document.getElementById(ID)) place(); }, 150);
    });
    ob.observe(document.body, { childList: true, subtree: true });
  });
})();
