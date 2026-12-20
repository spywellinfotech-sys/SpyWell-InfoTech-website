/* LiveCard: invite website-APK users to the Google Play closed test (20 Dec 2026).
   Shown only inside the LiveCard APK from livecard.in (not the Play app, not the admin app, not a browser),
   only on the Studio home. Settings come from /studio/play-invite.json (on, links, days). */
(function () {
  var N = window.ViNative;
  try { if (!N || (N.isPlay && N.isPlay()) || (N.isAdminApp && N.isAdminApp())) return; } catch (e) { return; }
  if (!/^\/studio\/?(index\.html)?$/.test(location.pathname)) return;
  var K = 'lc_pinv_until', KD = 'lc_pinv_done';
  try { if (localStorage.getItem(KD) === '1' || +localStorage.getItem(K) > Date.now()) return; } catch (e) { }
  function open(u) { try { if (N.openAuth) { N.openAuth(u); return } } catch (e) { } try { if (N.openWeb) { N.openWeb(u); return } } catch (e) { } location.href = u; }
  function snooze(d) { try { localStorage.setItem(K, String(Date.now() + d * 864e5)); } catch (e) { } }
  function show(c) {
    if (!c || !c.on || document.getElementById('lc-pinv')) return;
    var w = document.createElement('div'); w.id = 'lc-pinv';
    w.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,sans-serif';
    var b = document.createElement('div');
    b.style.cssText = 'background:#fff;width:100%;max-width:520px;border-radius:20px 20px 0 0;padding:18px 18px 22px;box-shadow:0 -8px 30px rgba(0,0,0,.25);max-height:92vh;overflow:auto;color:#111';
    function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; b.appendChild(e); return e; }
    el('div', 'font-size:34px;text-align:center', '▶️');
    el('b', 'display:block;text-align:center;font-size:19px;color:#b3121a;margin:4px 0 6px', 'LiveCard अब Google Play पर आ रहा है');
    el('div', 'font-size:14px;line-height:1.5;color:#333;text-align:center;margin-bottom:12px', 'अभी LiveCard Play Store पर टेस्टिंग में है। सिर्फ़ टेस्टर बनकर आप हमें Play Store पर आने में मदद कर सकते हैं।');
    var st = el('div', 'font-size:13.5px;line-height:1.55;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:12px');
    ['1. "ग्रुप में जुड़ें" दबाएँ और Google Groups पेज पर "Join group" दबाएँ। उसी Gmail से जो LiveCard में है।',
     '2. फिर "टेस्टर बनें" दबाएँ और Play पेज पर "Become a tester" दबाएँ। सिर्फ़ हमारा बटन दबाने से आप अपने-आप नहीं जुड़ते।',
     'बस इतना ही। यह ऐप पहले की तरह चलता रहेगा, कुछ हटाना या दोबारा इंस्टॉल नहीं करना है।'].forEach(function (s) { var p = document.createElement('div'); p.textContent = s; p.style.margin = '3px 0'; st.appendChild(p); });
    function btn(t, bg, fg, f) { var x = el('button', 'display:block;width:100%;border:0;border-radius:12px;padding:13px;font-size:15.5px;font-weight:800;margin-top:8px;background:' + bg + ';color:' + fg, t); x.type = 'button'; x.onclick = f; return x; }
    if (c.group) btn('👥 1. ग्रुप में जुड़ें', '#1d4ed8', '#fff', function () { open(c.group); });
    btn('✅ 2. टेस्टर बनें', '#16a34a', '#fff', function () { open(c.optin); });
    btn('✔️ मैं टेस्टर बन गया', '#ecfdf5', '#14532d', function () { try { localStorage.setItem(KD, '1'); } catch (e) { } try { var S = window.__sb; if (S) S.rpc('lc_play_tester_mark'); } catch (e) { } w.remove(); });
    btn('बाद में', '#f1f5f9', '#334155', function () { snooze(c.later_days || 2); w.remove(); });
    w.appendChild(b); w.onclick = function (e) { if (e.target === w) { snooze(c.later_days || 2); w.remove(); } };
    (document.body || document.documentElement).appendChild(w);
  }
  function check(c) {
    if (!c || !c.on) return;
    var S = window.__sb; if (!S || !S.rpc) { show(c); return; }
    S.auth.getSession().then(function (r) {
      if (!r || !r.data || !r.data.session) { show(c); return; }
      return S.rpc('lc_play_tester_state').then(function (x) {
        if (x && x.data === true) { try { localStorage.setItem(KD, '1'); } catch (e) { } return; }
        show(c);
      });
    }).catch(function () { show(c); });
  }
  function go() { setTimeout(function () { fetch('/studio/play-invite.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null }).then(check).catch(function () { }); }, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
