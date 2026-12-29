/* 29 Dec 2026 (John): "प्रो टूल" on the app home only for Pro users.
   Pro = bought a PVC/NFC card, or turned on by admin (RPC lc_me_premium). Tile stays hidden otherwise. */
(function () {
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
      sb.rpc('lc_me_premium').then(function (r) { if (r && r.data === true) els.forEach(function (el) { el.style.display = el.id === 'c-pt' ? 'flex' : ''; }); }, function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { lib(run); });
  else lib(run);
})();
