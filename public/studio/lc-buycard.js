/* 24 Dec 2026: this popup also carries the daily WhatsApp / Facebook share (one popup, no separate share screen).
   LiveCard: "buy your PVC / NFC card" popup each time the app starts (John, 19 Dec 2026:
   "Free user ko card purchase karne ka popup ana chahiye app start hote hi").
   Who sees it: signed-in free users inside the LiveCard app (not plan payers, not PVC/NFC
   buyers: lc_share_status().exempt, which comes from lc_user_paid).
   Order with the other screens (only one full screen at a time):
     1. app update screen (#lc-upd) and the mobile number step (#lc-mobgate) come first;
     2. if the 5-share lock page is showing (st.locked), no popup: the lock page wins;
     3. new users: no popup for their first 3 days after sign-up (lc_share_status grace_until,
        John 19 Dec: "Naye user ke app me 3 din tak popup nhi");
     4. users without a published card don't see it yet (they are still making their
        first card); they see it on the first app start after their card is live.
   Every app open: each cold start, and each return from the background after 60 s or more
   (sessionStorage flag cleared on that return). Close button, "बाद में" and tapping outside all close it.
   No lifetime / free membership claims (John 19 Dec: "Membership fees lifetime nhi h", "Free nhi h").
   Buy button -> /store/ (PVC ₹299 / NFC ₹499, studio_store_products).
   Preview for checking: add ?lcbuy=1 to any page that loads this file (shows it at once). */
(function () {
  // 21 Dec 2026 John: switched OFF at 02:24Z, then back ON at 02:36Z:
  // "Popup sirf unko dikhao jinhone card banaya hua hai" (only users with a published card).
  // Kill switch: set OFF = true (and remove the script tag from studio/, apphome/, app/).
  var OFF = false; if (OFF) return;
  if (window.__lcBuy) return; window.__lcBuy = 1;
  try { if (window.top !== window) return; } catch (e) { return; }
  try { if (navigator.webdriver) return; } catch (e) { }
  var B = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var SK = 'lc_buy_shown', PREVIEW = /[?&]lcbuy=1/.test(location.search);
  /* 31 Dec: prices and on/off come from admin (lc_popup_cfg). Fallback = old prices if the read fails. */
  var CFG = { pvc: 299, nfc: 499, enabled: true }, CFG_DONE = false;
  function inApp() { try { return !!window.ViNative || /; wv\)/.test(navigator.userAgent) } catch (e) { return false } }
  function sess() { try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || 'null'); if (j && j.currentSession) j = j.currentSession; return j && j.access_token ? j : null } catch (e) { return null } }
  async function rpc(fn, args) {
    if (window.sb && window.sb.rpc && window.sb.auth) {
      try { await window.sb.auth.getSession() } catch (e) { }
      var r = await window.sb.rpc(fn, args || {}); if (r.error) throw r.error; return r.data;
    }
    var s = sess(); if (!s) throw new Error('nosession');
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 5000) throw new Error('expired');
    var x = await fetch(B + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: '{}' });
    if (!x.ok) throw new Error('http ' + x.status); var tx = await x.text(); return tx ? JSON.parse(tx) : null;
  }
  function shown() { try { return sessionStorage.getItem(SK) === '1' } catch (e) { return true } }
  function mark() { try { sessionStorage.setItem(SK, '1') } catch (e) { } }
  function blocked() { return !!document.querySelector('#lc-mobgate,#lc-sharelock,#lc-upd,#lc-buycard') }
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e }

  // 26 Dec 2026: opt.note = one extra line under the heading (the locked QR button in the My card box uses it); such a tap does not count as the daily popup.
  function show(st, opt) {
    opt = opt || {};
    if (document.getElementById('lc-buycard')) return; if (!opt.note) mark();
    var o = el('div', 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,10,12,.62);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Devanagari",sans-serif;overflow-y:auto;-webkit-overflow-scrolling:touch');
    o.id = 'lc-buycard';
    var c = el('div', 'position:relative;width:100%;max-width:400px;margin:auto;background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.45);color:#161616;transform:translateY(16px) scale(.97);opacity:0;transition:transform .25s ease,opacity .25s ease');
    var x = el('button', 'position:absolute;top:10px;right:10px;z-index:2;width:38px;height:38px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font:700 20px/38px system-ui,sans-serif;padding:0;cursor:pointer', '✕');
    x.setAttribute('aria-label', 'बंद करें'); x.type = 'button';
    var pic = document.createElement('picture');
    var so = document.createElement('source'); so.srcset = '/studio/lc-buycard.webp?v=1'; so.type = 'image/webp'; pic.appendChild(so);
    var im = el('img', 'display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;background:#f3e6e6');
    im.src = '/studio/lc-buycard.jpg?v=1'; im.alt = 'LiveCard PVC और NFC कार्ड'; im.width = 900; im.height = 600; pic.appendChild(im);
    var b = el('div', 'padding:14px 18px 18px');
    b.appendChild(el('div', 'font-size:21px;font-weight:800;line-height:1.25;color:#b8121a', 'अपना LiveCard कार्ड मँगाएँ'));
    b.appendChild(el('div', 'font-size:14px;color:#555;margin-top:4px', 'कार्ड आपके पते पर भेजा जाएगा'));
    if (opt.note) b.appendChild(el('div', 'margin-top:10px;padding:9px 12px;border-radius:12px;background:#fff7e6;border:1.5px solid #f6c56b;color:#7a4a00;font-size:14.5px;font-weight:800;line-height:1.4', opt.note));
    var ul = el('div', 'margin:12px 0 4px;font-size:14.5px;line-height:1.55');
    ['💳 मज़बूत प्रीमियम PVC कार्ड, LiveCard डिज़ाइन', '🔳 कार्ड का अपना QR, स्कैन करते ही आपका LiveCard', '📶 NFC कार्ड: फ़ोन से छुआते ही कार्ड खुलेगा', '🏷️ 5 QR स्टिकर, टेबल स्टैंड और दीवार स्टिकर साथ में'].forEach(function (t) { ul.appendChild(el('div', '', t)) });
    b.appendChild(ul);
    var pr = el('div', 'display:flex;gap:10px;margin:12px 0 14px');
    [['PVC कार्ड', '₹' + CFG.pvc], ['NFC कार्ड', '₹' + CFG.nfc]].forEach(function (p) {
      var d = el('div', 'flex:1;border:1.5px solid #f0c4c6;background:#fff5f5;border-radius:14px;padding:8px 6px;text-align:center');
      d.appendChild(el('div', 'font-size:13px;font-weight:700;color:#6e0d12', p[0]));
      d.appendChild(el('div', 'font-size:22px;font-weight:800;color:#161616', p[1]));
      pr.appendChild(d);
    });
    b.appendChild(pr);
    b.appendChild(el('div', 'margin:-6px 0 12px;text-align:center;font-size:14px;font-weight:800;color:#0f7a37', '🚚 डिलीवरी शुल्क अलग से · Free Home Delivery')); /* John Dec 26 */
    var buy = el('a', 'display:block;text-align:center;text-decoration:none;background:linear-gradient(90deg,#ED1C24,#b8121a);color:#fff;font-weight:800;font-size:18px;padding:15px 10px;border-radius:14px;box-shadow:0 6px 16px rgba(237,28,36,.35)', '🛒 अभी खरीदें');
    buy.href = '/store/';
    var later = el('button', 'display:block;width:100%;margin-top:8px;border:0;background:none;color:#777;font-size:14.5px;font-weight:700;padding:10px;cursor:pointer', 'बाद में');
    later.type = 'button';
    b.appendChild(buy);
    // 24 Dec 2026 John: "Ye jo purchase Card wala option hai is pe hi share karne ka Option laga sakte hai. Alag alag popup nahi
    // chalane padenge". The daily WhatsApp / Facebook share sits inside this one popup (no separate share screen). Shown only while
    // today's share is still due (lc_share_status: on, not paid, not done); a share counts when the user comes back (lc-share.js).
    var LS = window.LCShare, due = !!(LS && LS.shareWA && LS.shareFB && (PREVIEW || (st && st.on && !st.exempt && !st.done)));
    if (due) {
      var sh = el('div', 'margin-top:14px;padding-top:12px;border-top:1px dashed #e5c9cb;text-align:center');
      sh.appendChild(el('div', 'font-size:14.5px;font-weight:800;color:#3a2a26', '📢 फ़्री इस्तेमाल के लिए आज अपना कार्ड शेयर करें'));
      sh.appendChild(el('div', 'font-size:12.5px;color:#777;margin-top:2px', 'रोज़ एक बार, भेजकर वापस आएँ।'));
      var row = el('div', 'display:flex;gap:8px;margin-top:10px');
      var wa = el('button', 'flex:1;margin:0;min-height:0;border:0;border-radius:12px;background:#25d366;color:#fff;font:800 15px system-ui,"Noto Sans Devanagari",sans-serif;padding:12px 6px;cursor:pointer', '📲 WhatsApp ग्रुप');
      var fb = el('button', 'flex:1;margin:0;min-height:0;border:0;border-radius:12px;background:#1877f2;color:#fff;font:800 15px system-ui,"Noto Sans Devanagari",sans-serif;padding:12px 6px;cursor:pointer', '📘 Facebook');
      wa.type = 'button'; fb.type = 'button';
      wa.onclick = function () { try { if (window.gtag) window.gtag('event', 'lc_buycard_share', { via: 'wa' }) } catch (e) { } close(); LS.shareWA() };
      fb.onclick = function () { try { if (window.gtag) window.gtag('event', 'lc_buycard_share', { via: 'fb' }) } catch (e) { } close(); LS.shareFB() };
      row.appendChild(wa); row.appendChild(fb); sh.appendChild(row); b.appendChild(sh);
    }
    b.appendChild(later);
    c.appendChild(x); c.appendChild(pic); c.appendChild(b); o.appendChild(c);
    function close() { c.style.opacity = '0'; c.style.transform = 'translateY(16px) scale(.97)'; setTimeout(function () { o.remove() }, 200) }
    x.onclick = close; later.onclick = close;
    o.addEventListener('click', function (e) { if (e.target === o) close() });
    buy.addEventListener('click', function () { try { if (window.gtag) window.gtag('event', 'lc_buycard_click') } catch (e) { } });
    document.body.appendChild(o);
    requestAnimationFrame(function () { requestAnimationFrame(function () { c.style.opacity = '1'; c.style.transform = 'none' }) });
    try { if (window.gtag) window.gtag('event', 'lc_buycard_view') } catch (e) { }
  }

  async function check() {
    if (shown() || blocked()) return 'wait';
    if (!sess()) return 'nosess';
    if (!CFG_DONE) { CFG_DONE = true; try { var cf = await rpc('lc_popup_cfg_get'); if (cf) CFG = { pvc: cf.pvc, nfc: cf.nfc, enabled: cf.enabled !== false } } catch (e) { } }
    if (!CFG.enabled) return 'off';
    var st = null; try { st = await rpc('lc_share_status') } catch (e) { return 'err' }
    if (!st) return 'nosess';
    if (st.exempt) { mark(); return 'paid' }          // plan or PVC/NFC card: never
    if (st.on && st.locked) { mark(); return 'locked' } // 5-share lock page is showing
    if (st.grace_until && new Date(st.grace_until) > new Date()) return 'new'; // first 3 days after sign-up (John 19 Dec)
    if (!st.slug) return 'nocard';                      // still making the first card
    if (blocked() || shown()) return 'wait';
    show(st); return 'shown';
  }
  var RUN = false, HID = 0;
  function start() {
    if (PREVIEW) { show(); return }
    if (!inApp() || shown() || RUN) return;
    RUN = true;
    var n = 0, calm = 0;
    (function tick() {
      if (shown()) { RUN = false; return }
      n++;
      if (blocked()) calm = 0; else calm++;
      // give the update check and the mobile step time to appear first (about 4 s)
      if (calm >= 4) {
        check().then(function (r) {
          if (r === 'wait' && n < 60) { calm = 0; setTimeout(tick, 1000) }
          else if ((r === 'nosess' || r === 'err') && n < 60) setTimeout(tick, 3000);
          else RUN = false;
        });
        return;
      }
      if (n < 90) setTimeout(tick, 1000); else RUN = false;
    })();
  }
  // John 19 Dec: "Har baar app kholne pe milna chahiye". Opening the app again from the
  // background (away 60 s or more) counts as a new app open; a quick trip to WhatsApp does not.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { HID = Date.now(); return }
    if (HID && Date.now() - HID >= 60000 && !document.getElementById('lc-buycard')) {
      try { sessionStorage.removeItem(SK) } catch (e) { }
      start();
    }
    HID = 0;
  });
  window.LCBuyCard = { show: show };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
