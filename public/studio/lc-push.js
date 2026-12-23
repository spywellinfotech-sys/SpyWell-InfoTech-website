/* LiveCard notifications: app (background check) + browser (Web Push). window.lcPushInit(sb) after login. */
(function () {
  var VAPID = 'BIN_Rx_YurWQ5gRBno1sKWBdvQ0S6kyPKb-X7P9gonIjjl3I7Q53wpxz7mJdiseDeQmcZM3kQmPDc4HSv__GKEc';
  var T = function (x) { try { return window.I18N && I18N.tr ? I18N.tr(x) : x; } catch (e) { return x; } };
  function rid() { var a = new Uint8Array(24); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function b64u(s) { var p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  // 23 Dec 2026: the LiveCard Admin app registers as 'admin' (gets only admin notifications), the user app as 'user'
  function appKind() { try { return window.ViNative && ViNative.isAdminApp && ViNative.isAdminApp() ? 'admin' : 'user'; } catch (e) { return 'user'; } }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  async function app(sb) {
    var N = window.ViNative; if (!N || !N.pushSetup) return;
    var key = ''; try { key = N.pushKey() || ''; } catch (e) {}
    if (!key || ls('lc_push_uid') !== window.__lcUid) key = key || rid();
    var r = await sb.rpc('lc_push_register', { p_key: key, p_platform: 'android', p_sub: null, p_app: appKind() });
    if (r.error) return;
    N.pushSetup(key, String(r.data || 0)); ls('lc_push_uid', window.__lcUid || '');
  }

  async function subscribeWeb(sb) {
    var reg = await navigator.serviceWorker.register('/studio/lc-sw.js', { scope: '/studio/' });
    await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
    var key = ls('lc_push_key'); if (!key) { key = rid(); ls('lc_push_key', key); }
    var r = await sb.rpc('lc_push_register', { p_key: key, p_platform: 'web', p_sub: sub.toJSON() });
    return !r.error;
  }

  function ask(sb) {
    if (document.getElementById('lc-push-ask') || ls('lc_push_later') && Date.now() - Number(ls('lc_push_later')) < 7 * 864e5) return;
    var w = document.createElement('div'); w.id = 'lc-push-ask';
    w.style.cssText = 'position:fixed;left:10px;right:10px;bottom:14px;z-index:9998;max-width:440px;margin:0 auto;background:#fff;border-radius:16px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:14px;font:15px/1.45 Hind,Poppins,system-ui,sans-serif;color:#222;display:flex;gap:10px;align-items:center';
    w.innerHTML = '<div style="font-size:30px">🔔</div><div style="flex:1"><b></b><div style="font-size:13px;color:#555"></div></div>';
    w.querySelector('b').textContent = T('नोटिफिकेशन चालू करें');
    w.querySelector('div div').textContent = T('Enquiry, मैसेज और कार्ड खुलने की खबर तुरंत पाएँ');
    var y = document.createElement('button'); y.textContent = T('चालू करें'); y.style.cssText = 'border:0;background:#d4141c;color:#fff;font-weight:700;border-radius:10px;padding:9px 12px;font-size:14px';
    var n = document.createElement('button'); n.textContent = '✕'; n.style.cssText = 'border:0;background:none;color:#888;font-size:18px;padding:4px';
    y.onclick = async function () { y.disabled = true; try { var p = await Notification.requestPermission(); if (p === 'granted') await subscribeWeb(sb); } catch (e) {} w.remove(); };
    n.onclick = function () { ls('lc_push_later', String(Date.now())); w.remove(); };
    w.appendChild(y); w.appendChild(n); document.body.appendChild(w);
  }

  async function web(sb) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    if (/; wv\)/.test(navigator.userAgent)) return;
    if (Notification.permission === 'granted') { try { await subscribeWeb(sb); } catch (e) {} return; }
    if (Notification.permission === 'denied') return;
    setTimeout(function () { ask(sb); }, 6000);
  }

  window.lcPushInit = async function (sb) {
    try {
      if (!sb || window.__lcPushDone) return; window.__lcPushDone = 1;
      var u = await sb.auth.getUser(); if (!u.data || !u.data.user) return; window.__lcUid = u.data.user.id;
      if (window.ViNative) await app(sb); else await web(sb);
    } catch (e) {}
  };
  // on logout: forget this device
  window.lcPushOff = function (sb) {
    try { var k = window.ViNative && ViNative.pushKey ? ViNative.pushKey() : ls('lc_push_key'); if (k && sb) sb.rpc('lc_push_unregister', { p_key: k }); if (window.ViNative && ViNative.pushOff) ViNative.pushOff(); } catch (e) {}
  };
})();
