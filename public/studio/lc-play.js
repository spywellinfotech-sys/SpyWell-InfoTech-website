/* LiveCard Play Store app only: no buying inside the app (Google Play payments policy).
   Does nothing in a browser or in the APK app. Loaded first on every Studio page. */
(function () {
  var P = false;
  try { var N = window.ViNative; P = !!(N && N.isPlay && N.isPlay()); } catch (e) { }
  window.LC_PLAY = P;
  if (!P) { try { var sc = document.createElement('script'); sc.src = '/studio/lc-playinvite.js?v=2'; sc.defer = true; (document.head || document.documentElement).appendChild(sc); } catch (e) { } return; }
  var de = document.documentElement;
  de.classList.add('lc-play');
  var st = document.createElement('style');
  st.textContent = '#c-plans,#pf-shop,#cqpay,#spay,a[href*="/studio/shop"]{display:none!important}';
  (document.head || de).appendChild(st);
  var MSG = 'यह सुविधा LiveCard ऐप में उपलब्ध नहीं है।\nThis feature is not available in the app.';
  function note() { try { alert(MSG); } catch (e) { } }
  window.lcPlayNote = note;
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href*="/studio/shop"]');
    if (a) { e.preventDefault(); e.stopPropagation(); note(); }
  }, true);
  var of = window.fetch;
  if (of) window.fetch = function (u, o) {
    try {
      var url = String((u && u.url) || u);
      if (/\/functions\/v1\/studio-pay/.test(url) && o && typeof o.body === 'string') {
        var b = JSON.parse(o.body);
        if (b && /create$/.test(b.action || '')) { note(); return Promise.reject(new Error('dismiss')); }
      }
      if (/\/rest\/v1\/studio_settings/.test(url) && /manual_pay|shop_open|upi_id/.test(decodeURIComponent(url))) {
        return Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }));
      }
    } catch (e) { }
    return of.apply(this, arguments);
  };
  try {
    Object.defineProperty(window, 'Razorpay', {
      configurable: false,
      get: function () { return function () { note(); this.open = function () { }; this.on = function () { }; }; },
      set: function () { }
    });
  } catch (e) { }
  if (/^\/studio\/shop(\/|$)/.test(location.pathname)) {
    var show = function () {
      document.body.innerHTML = '<div style="font-family:sans-serif;max-width:420px;margin:60px auto;padding:20px;text-align:center">' +
        '<div style="font-size:42px">📱</div><p style="font-size:17px;font-weight:700">यह सुविधा LiveCard ऐप में उपलब्ध नहीं है।</p>' +
        '<p style="color:#666">This feature is not available in the app.</p>' +
        '<a href="/studio/" style="display:inline-block;margin-top:12px;padding:12px 22px;border-radius:12px;background:#d4141c;color:#fff;text-decoration:none;font-weight:800">← वापस</a></div>';
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
})();
