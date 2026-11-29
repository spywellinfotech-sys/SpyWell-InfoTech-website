// LiveCard app: force update when a newer APK exists. Old apps (no versionCode) always get the prompt.
(function () {
  var NV = window.ViNative; if (!NV) return;
  var cur = 0; try { cur = NV.versionCode ? (+NV.versionCode() || 0) : 0; } catch (e) { }
  var APK = 'https://github.com/spywellinfotech-sys/livecard-app/releases/download/vicard-latest/LiveCard-latest.apk';
  function show(lat) {
    if (document.getElementById('lc-upd')) return;
    var ov = document.createElement('div'); ov.id = 'lc-upd';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(20,0,0,.82);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;font-family:system-ui,sans-serif';
    ov.innerHTML = '<div style="background:#fff;border-radius:20px;max-width:380px;width:100%;padding:22px;text-align:center;color:#222">' +
      '<div style="font-size:44px">🚀</div><div style="font-weight:800;font-size:19px;margin:6px 0">LiveCard का नया वर्ज़न आया है</div>' +
      '<div style="font-size:14px;color:#555;margin-bottom:14px">नई सुविधाओं के लिए ऐप अपडेट करना ज़रूरी है' + (lat ? ' (1.0.' + lat + ')' : '') + '।</div>' +
      '<button id="lc-updb" style="width:100%;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#d4141c,#8b1a2b);color:#fff;font-weight:800;font-size:16px">⬇️ अभी अपडेट करें</button>' +
      '<div style="font-size:12px;color:#777;margin-top:10px">डाउनलोड होने के बाद फ़ाइल खोलें और <b>Update / Install</b> दबाएँ। आपका डेटा सुरक्षित रहेगा।</div></div>';
    document.body.appendChild(ov);
    document.getElementById('lc-updb').onclick = function () {
      try { if (NV.openAuth) { NV.openAuth(APK); return; } } catch (e) { }
      location.href = APK;
    };
  }
  function go() {
    fetch('https://api.github.com/repos/spywellinfotech-sys/livecard-app/releases/tags/vicard-latest', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var m = j && /1\.0\.(\d+)/.exec(j.name || ''), lat = m ? +m[1] : 0;
        try { if (lat) localStorage.setItem('lc_apk_latest', String(lat)); } catch (e) { }
        if (lat && cur < lat) show(lat);
      })
      .catch(function () { var l = 0; try { l = +localStorage.getItem('lc_apk_latest') || 0; } catch (e) { } if (l && cur < l) show(l); });
  }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
