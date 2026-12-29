// LiveCard app: force update when a newer APK exists. Old apps (no versionCode) always get the prompt.
(function () {
  var NV = window.ViNative; if (!NV || window.__lcUpdOn) return;
  try { if (window.top !== window) return; } catch (e) { return; } // only the page on top, never inside a frame
  window.__lcUpdOn = 1;
  var cur = 0; try { cur = NV.versionCode ? (+NV.versionCode() || 0) : 0; } catch (e) { }
  // Play Store app: updates come only from Google Play (the app forces them itself), never an APK download
  var PLAY = false; try { PLAY = !!(NV.isPlay && NV.isPlay()); } catch (e) { }
  // LiveCard Admin (separate admin APK): its own APK + version file, and the admin-only shell
  var ADM = false; try { ADM = !!(NV.isAdminApp && NV.isAdminApp()); } catch (e) { }
  if (ADM) { var as = document.createElement('script'); as.src = '/studio/lc-adminapp.js?v=4'; (document.head || document.documentElement).appendChild(as); }
  // admin side panel: only in the LiveCard Admin app (22 Dec 2026: the user app stays simple, no admin tools)
  if (ADM) (function () { var ds = document.createElement('script'); ds.src = '/studio/lc-admdock.js?v=10'; ds.defer = true; (document.head || document.documentElement).appendChild(ds); })();
  // Campaign Studio app (wrapper of /studio/campaign/): its own APK + version file, never the LiveCard app's
  var CAMP = !ADM && (/^\/studio\/campaign\/?$/.test(location.pathname) || (function () { try { return localStorage.getItem('lc_camp') === '1'; } catch (e) { return false; } })());
  var VJ = ADM ? 'https://livecard.in/app/admin-v.json' : CAMP ? 'https://livecard.in/studio/app/campaign-v.json' : 'https://livecard.in/app/v.json', APKN = ADM ? 'LiveCard-Admin.apk' : CAMP ? 'LiveCard-Campaign.apk' : 'LiveCard.apk';
  var VJ_GH = 'https://raw.githubusercontent.com/spywellinfotech-sys/livecard-app/admin-release/admin-v.json', APK_GH_ADM = 'https://raw.githubusercontent.com/spywellinfotech-sys/livecard-app/admin-release/LiveCard-Admin.apk';
  var APK_GH = 'https://github.com/spywellinfotech-sys/livecard-app/releases/download/vicard-latest/LiveCard-latest.apk', APK = APK_GH, APK_SITE = CAMP ? 'https://livecard.in/studio/app/' : 'https://livecard.in/app/';
  function show(lat) {
    if (document.getElementById('lc-upd')) return;
    var ov = document.createElement('div'); ov.id = 'lc-upd';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(20,0,0,.82);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;font-family:system-ui,sans-serif';
    ov.innerHTML = '<div style="background:#fff;border-radius:20px;max-width:380px;width:100%;padding:22px;text-align:center;color:#222">' +
      '<div style="font-size:44px">🚀</div><div style="font-weight:800;font-size:19px;margin:6px 0">A new version of LiveCard' + (ADM ? ' Admin' : '') + ' is available</div>' +
      '<div style="font-size:14px;color:#555;margin-bottom:14px">Please update the app to get the new features' + (lat ? ' (1.0.' + lat + ')' : '') + '.</div>' +
      '<button id="lc-updb" style="width:100%;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff;font-weight:800;font-size:16px">⬇️ Update now</button>' +
      '<div style="font-size:12px;color:#777;margin-top:10px">After the download, open the file and tap <b>Update / Install</b>. Your data stays safe.</div></div>';
    document.body.appendChild(ov);
    var bt = document.getElementById('lc-updb'), info = bt.nextElementSibling;
    window.__lcUpd = function (p) {
      if (p >= 0 && p < 100) { bt.disabled = true; bt.textContent = '⏳ Downloading update… ' + p + '%'; bt.style.background = 'linear-gradient(90deg,#16a34a ' + p + '%,#9ca3af ' + p + '%)'; info.textContent = 'Please wait, do not close the app.'; }
      else if (p === 100) { bt.textContent = '✅ Download complete · installing…'; bt.style.background = '#16a34a'; info.innerHTML = 'Tap <b>Update / Install</b> on the next screen.'; bt.disabled = false; bt.onclick = function () { try { NV.installUpdate(); } catch (e) { } }; }
      else if (p === -2) { bt.disabled = false; bt.textContent = '✅ Allow, then tap here'; bt.style.background = '#16a34a'; info.innerHTML = 'Turn on <b>"Allow from this source"</b> in Settings, then come back and tap this button.'; bt.onclick = function () { try { NV.installUpdate(); } catch (e) { } }; }
      else { bt.disabled = false; bt.textContent = '🔁 Try again'; bt.style.background = 'linear-gradient(135deg,#d4141c,#8b1a2b)'; info.textContent = 'Download failed. Check your internet and tap again.'; bt.onclick = start; }
    };
    function start() {
      if (NV.downloadUpdate) { window.__lcUpd(0); try { NV.downloadUpdate(APK); return; } catch (e) { } }
      bt.textContent = '⏳ Downloading update…'; bt.disabled = true; info.innerHTML = 'After the download, open the file from the notification and tap <b>Update</b>.';
      try { if (NV.openAuth) { NV.openAuth(APK_SITE); setTimeout(function () { bt.disabled = false; bt.textContent = '⬇️ Download again'; }, 8000); return; } } catch (e) { }
      location.href = APK_SITE;
    }
    bt.onclick = start;
  }
  function go() {
    if (PLAY) return;
    // fast path: APK + version served from livecard.in (CDN in India); GitHub only as fallback
    fetch(VJ + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) { if (v && v.v) return v; if (!ADM) return null; return fetch(VJ_GH + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (g) { if (g && g.v) { g.gh = 1; return g; } return null; }); })
      .then(function (v) { if (v && v.v) { APK = v.gh ? APK_GH_ADM : (CAMP ? 'https://livecard.in/studio/app/' : 'https://livecard.in/app/') + APKN + '?v=' + v.v; return { name: '1.0.' + v.v }; } if (ADM || CAMP) return null; APK = APK_GH; return fetch('https://api.github.com/repos/spywellinfotech-sys/livecard-app/releases/tags/vicard-latest', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); })
      .then(function (j) {
        var m = j && /1\.0\.(\d+)/.exec(j.name || ''), lat = m ? +m[1] : 0;
        try { if (lat) localStorage.setItem('lc_apk_latest', String(lat)); } catch (e) { }
        if (lat && cur < lat) show(lat);
      })
      .catch(function () { var l = 0; try { l = +localStorage.getItem('lc_apk_latest') || 0; } catch (e) { } if (l && cur < l) show(l); });
  }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  // install count for the admin: one random id per installed app, sent when the app opens
  function ping() {
    try {
      var id = localStorage.getItem('lc_dev');
      if (!/^[0-9a-f]{32}$/.test(id || '')) { var a = new Uint8Array(16); crypto.getRandomValues(a); id = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); localStorage.setItem('lc_dev', id); }
      var sb = window.__sb;
      if (sb && sb.rpc) { sb.rpc('lc_app_ping', { p_dev: id, p_ver: cur }).then(function () { }, function () { }); return; }
      var K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
      var T = K; try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || 'null'); j = j && (j.access_token ? j : j.currentSession); if (j && j.access_token) T = j.access_token; } catch (e) { }
      fetch('https://rxhanrtoaplwphmwpgqg.supabase.co/rest/v1/rpc/lc_app_ping', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_dev: id, p_ver: cur }) }).catch(function () { });
    } catch (e) { }
  }
  var lastPing = 0;
  function maybePing() { if (ADM) return; var lp = 0; try { lp = +localStorage.getItem('lc_dev_pt') || 0; } catch (e) { } lastPing = Math.max(lastPing, lp); if (Date.now() - lastPing > 30 * 60000) { lastPing = Date.now(); try { localStorage.setItem('lc_dev_pt', String(lastPing)); } catch (e) { } ping(); } }
  setTimeout(maybePing, 5000);
  // 22 Dec 2026: link this phone to the user as soon as they log in (admin list "📱 ऐप वाले यूज़र")
  function uidNow() { try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || 'null'); j = j && (j.access_token ? j : j.currentSession); return (j && j.user && j.user.id) || ''; } catch (e) { return ''; } }
  setInterval(function () { if (ADM) return; var u = uidNow(); if (!u) return; var k = ''; try { k = localStorage.getItem('lc_dev_uid') || ''; } catch (e) { } if (k === u) return; try { localStorage.setItem('lc_dev_uid', u); localStorage.setItem('lc_dev_pt', String(Date.now())); } catch (e) { } lastPing = Date.now(); ping(); }, 15000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') maybePing(); });
  // check again whenever the app comes back to the front (it can stay open in the background for days)
  var last = Date.now();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Date.now() - last > 120000) { last = Date.now(); go(); } });
  setInterval(function () { if (document.visibilityState === 'visible' && Date.now() - last > 1800000) { last = Date.now(); go(); } }, 600000);
})();
