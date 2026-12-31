/* 29 Dec 2026 (John): "प्रो टूल" on the app home only for Pro users.
   Pro = bought a PVC/NFC card, or turned on by admin (RPC lc_me_premium). Tile stays hidden otherwise. */
(function () {
  return; /* Pro tools tile removed from Utility */
  var SB_URL = 'https://rxhanrtoaplwphmwpgqg.supabase.co', SB_KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  function lib(cb) {
    if (window.supabase) return cb();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = cb; s.onerror = function () {};
    document.head.appendChild(s);
  }
  function run() {
    var els = ['pt-t', 'c-pt'].map(function (i) { return document.getElementById(i); }).filter(Boolean);
    if (!els.length || !window.supabase) return;
    try {
      var sb = window.supabase.createClient(SB_URL, SB_KEY);
      sb.rpc('lc_me_premium').then(function (r) {
        if (r && r.data === true) { els.forEach(function (el) { el.style.display = el.id === 'c-pt' ? 'flex' : ''; }); return; }
        /* not Pro: user can ask for it (admin then turns it on, with or without the request) */
        sb.auth.getSession().then(function (s) {
          var anchor = els[0];
          if (!s || !s.data || !s.data.session || !anchor || document.getElementById('pt-req')) return;
          var b = document.createElement('button');
          b.id = 'pt-req'; b.type = 'button';
          b.textContent = '🔓 Pro tools चालू करवाएँ';
          b.style.cssText = 'display:block;width:calc(100% - 24px);margin:10px auto;padding:12px;border:0;border-radius:14px;font:800 15px system-ui,sans-serif;color:#fff;background:linear-gradient(120deg,#5e060c,#a10d16 55%,#e2242c);cursor:pointer';
          b.onclick = function () {
            b.disabled = true;
            sb.rpc('lc_pro_request').then(function (x) {
              b.textContent = x && !x.error ? '✓ रिक्वेस्ट भेज दी गई' : 'कुछ गड़बड़ हुई, फिर कोशिश करें';
              if (x && x.error) b.disabled = false;
            });
          };
          anchor.parentNode.insertBefore(b, anchor.nextSibling);
        });
      }, function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { lib(run); });
  else lib(run);
})();
