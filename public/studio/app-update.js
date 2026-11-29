// LiveCard app: force update when a newer APK exists. Old apps (no versionCode) always get the prompt.
(function () {
  var NV = window.ViNative; if (!NV) return;
  var cur = 0; try { cur = NV.versionCode ? (+NV.versionCode() || 0) : 0; } catch (e) { }
  var APK = 'https://github.com/spywellinfotech-sys/livecard-app/releases/download/vicard-latest/LiveCard-latest.apk', APK_SITE = 'https://livecard.in/app/LiveCard.apk';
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
    var bt = document.getElementById('lc-updb'), info = bt.nextElementSibling;
    window.__lcUpd = function (p) {
      if (p >= 0 && p < 100) { bt.disabled = true; bt.textContent = '⏳ Downloading update… ' + p + '%'; bt.style.background = 'linear-gradient(90deg,#16a34a ' + p + '%,#9ca3af ' + p + '%)'; info.textContent = 'कृपया इंतज़ार करें, ऐप बंद न करें।'; }
      else if (p === 100) { bt.textContent = '✅ डाउनलोड पूरा · इंस्टॉल हो रहा है…'; bt.style.background = '#16a34a'; info.innerHTML = 'अगली स्क्रीन पर <b>Update / Install</b> दबाएँ।'; bt.disabled = false; bt.onclick = function () { try { NV.installUpdate(); } catch (e) { } }; }
      else if (p === -2) { bt.disabled = false; bt.textContent = '✅ अनुमति देकर यहाँ दबाएँ'; bt.style.background = '#16a34a'; info.innerHTML = 'Settings में <b>"Allow from this source"</b> चालू करें, फिर वापस आकर यह बटन दबाएँ।'; bt.onclick = function () { try { NV.installUpdate(); } catch (e) { } }; }
      else { bt.disabled = false; bt.textContent = '🔁 दोबारा कोशिश करें'; bt.style.background = 'linear-gradient(135deg,#d4141c,#8b1a2b)'; info.textContent = 'डाउनलोड नहीं हो पाया। इंटरनेट देखें और दोबारा दबाएँ।'; bt.onclick = start; }
    };
    function start() {
      if (NV.downloadUpdate) { window.__lcUpd(0); try { NV.downloadUpdate(APK); return; } catch (e) { } }
      bt.textContent = '⏳ Downloading update…'; bt.disabled = true; info.innerHTML = 'डाउनलोड होने के बाद ऊपर नोटिफ़िकेशन से फ़ाइल खोलें और <b>Update</b> दबाएँ।';
      try { if (NV.openAuth) { NV.openAuth(APK_SITE); setTimeout(function () { bt.disabled = false; bt.textContent = '⬇️ फिर से डाउनलोड करें'; }, 8000); return; } } catch (e) { }
      location.href = APK_SITE;
    }
    bt.onclick = start;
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
