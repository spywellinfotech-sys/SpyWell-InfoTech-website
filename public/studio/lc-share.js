/* 24 Dec 2026: no full-screen lock any more (John: not on login, new or old user); home banner only.
   LiveCard: free users share their card 5 times to keep using LiveCard free (Dec 17 2026).
   Rule (John): a real share counts (app left for 5s+), link opened or not; FB share = 5. Paid users are exempt.
   - Banner with progress on studio home and app home while shares are short.
   - Dec 19 2026 (later): lock page made simple: one line, big WhatsApp button, 2/5 count.
   - Dec 19 2026: new users get 3 days with no sheet (banner only after their card is live).
   - Dec 18 2026: new users get 48 hours; after that every free user (card published or not, app home too)
     sees the lock. Old note: after the grace time a free user with a
     published card who has not shared 5 times sees a lock sheet on studio pages: the card stays
     open for everyone, the rest of the app opens after 5 shares (or a plan).
   - Share text invites the person to make their own free LiveCard; link carries ?r=<user no.>.
   DB: lc_share_status, lc_share_tap (table lc_share_log), lc_share_owner, lc_ref_claim (lc_referrals). */
(function () {
  if (window.__lcShare) return; window.__lcShare = 1;
  try { if (window.top !== window) return; } catch (e) { return; }
  try { if (navigator.webdriver) return; } catch (e) { }
  var B = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var PATH = location.pathname, HOME = /^\/studio\/?(index\.html)?$/.test(PATH), APPHOME = /^\/studio\/apphome\/?/.test(PATH);
  var ST = null, UID = '', busy = false, PLANMODE = false;
  try { if (sessionStorage.getItem('lc_sgplan') === '1') { sessionStorage.removeItem('lc_sgplan'); if (HOME) PLANMODE = true } } catch (e) { }
  function sess() { try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || 'null'); if (j && j.currentSession) j = j.currentSession; return j && j.access_token ? j : null } catch (e) { return null } }
  async function rpc(fn, args) {
    var s = sess();
    if ((!s || (s.expires_at && s.expires_at * 1000 < Date.now() + 5000)) && window.sb && window.sb.auth && window.sb.rpc) {
      try { await window.sb.auth.getSession() } catch (e) { }
      var r = await window.sb.rpc(fn, args || {}); if (r.error) throw r.error; return r.data;
    }
    if (!s) throw new Error('nosession');
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 5000) throw new Error('expired');
    var x = await fetch(B + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
    if (!x.ok) throw new Error('http ' + x.status); var tx = await x.text(); return tx ? JSON.parse(tx) : null;
  }
  function ck() { return 'lc_sg_' + UID }
  function save(st) { try { localStorage.setItem(ck(), JSON.stringify({ t: Date.now(), s: st })) } catch (e) { } }
  function cached() { try { var j = JSON.parse(localStorage.getItem(ck()) || 'null'); return j && j.s } catch (e) { return null } }
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e }
  // 23 Dec 2026: links carry the LiveCard ID (LC1234567), never a mobile number; invite = livecard.in/?r=LC1234567
  function rid(st) { return st && st.uno ? 'LC' + ('0000000' + String(st.uno).replace(/\D/g, '')).slice(-7) : '' }
  function lcu(x) { return /^lc\d{7}(-\d+)?$/i.test(x || '') ? String(x).toUpperCase() : x }
  function link(st) { st = st || ST || {}; if (!st.slug) return 'https://livecard.in/' + (st.uno ? '?r=' + rid(st) : ''); return 'https://livecard.in/' + (st.ptype === 'invitation' ? 'inv/' : 'v/') + encodeURIComponent(lcu(st.slug)) + (st.uno ? '?r=' + rid(st) : '') }
  function msg(st) {
    st = st || ST || {}; var inv = st.ptype === 'invitation';
    if (!st.slug) return 'नमस्ते 🙏\nमैं LiveCard इस्तेमाल करता हूँ। आप भी अपना फ़्री डिजिटल विज़िटिंग कार्ड 2 मिनट में बनाइए:\n' + link(st);
    return 'नमस्ते 🙏\n' + (inv ? 'यह मेरा डिजिटल निमंत्रण कार्ड है, एक बार ज़रूर देखें:' : 'यह मेरा डिजिटल विज़िटिंग कार्ड है, एक बार ज़रूर देखें:') + '\n' + link(st) +
      '\n\n🎁 आप भी अपना फ़्री डिजिटल विज़िटिंग कार्ड LiveCard पर 2 मिनट में बनाइए। ऊपर के लिंक पर "अपना फ़्री कार्ड बनाएँ" दबाएँ।';
  }
  function need() { return (ST && ST.need) || 5 }
  // 21 Dec 2026 John: "5 logo ki jagah Group me share karne ki banao", "WhatsApp group me bheje ya facebook pe share kare". Group mode: the app opens again once
  // 2 different people have opened the shared link (counted on the server, the user's own phone/internet excluded).
  function grp() { return !!(ST && (ST.mode === 'group' || ST.mode === 'daily_share')) }
  // 21 Dec 2026 John: "Ye kholne wali shart nhi", "Khule na khule": one real share a day (WhatsApp group or
  // Facebook, app left for 5s+) is enough; nobody has to open the link.
  function d1() { return !!(ST && ST.mode === 'daily_share') }
  function oneed() { return (ST && ST.opens_need) || 2 }
  function vop() { return Math.min((ST && ST.vopens) || 0, oneed()) }
  function left() { return Math.max(0, need() - ((ST && ST.shares) || 0)) }
  function active(st) { st = st || ST; return !!(st && st.on && !st.exempt && !st.done) }
  function toast(t) { var d = el('div', 'position:fixed;left:12px;right:12px;bottom:96px;z-index:2147483600;background:#14532d;color:#fff;padding:14px;border-radius:14px;font:700 15px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);text-align:center', t); d.onclick = function () { d.remove() }; document.body.appendChild(d); setTimeout(function () { d.remove() }, 5000) }

  // ---- share actions ----
  // A share counts only after the app really went to WhatsApp/Telegram/Facebook and stayed there
  // for a few seconds (John, 17 Dec: bare taps were closing the popup). WhatsApp/Telegram/other:
  // the user then says how many people got it (1-5). Facebook: one share = the whole 5.
  var AWAY_MS = 5000, PEND = null, COOL = 0;
  function tap(via, n) {
    var was = ST && ST.done; COOL = Date.now();
    rpc('lc_share_tap', { p_via: via, p_slug: (ST && ST.slug) || null, p_n: n || 1 }).then(function (st) { if (st) { set(st); if (st.done && !was) toast(st.mode === 'daily_share' ? '🎉 धन्यवाद! आज के लिए LiveCard चालू है।' : '🎉 धन्यवाद! आपके ' + st.need + ' शेयर पूरे हो गए। LiveCard फ़्री में चालू है।'); else if (!st.done && st.mode !== 'daily_share') toast('✓ ' + Math.min(st.shares, st.need) + '/' + st.need + ' शेयर हो गए') } }).catch(function () { toast('शेयर गिना नहीं जा सका, इंटरनेट देखकर फिर कोशिश करें') });
  }
  function watch(via) {
    if (PEND && PEND.iv) clearInterval(PEND.iv);
    var p = PEND = { via: via, t0: Date.now(), out: 0, tick: Date.now(), done: false };
    p.iv = setInterval(function () {
      var now = Date.now(), gap = now - p.tick; p.tick = now;
      if (gap > 3000 && !p.out) back(p, gap);             // page was paused while the other app was open
      if (now - p.t0 > 600000) { clearInterval(p.iv); if (PEND === p) PEND = null }
    }, 500);
  }
  function left2(p) { if (p && !p.done && !p.out && Date.now() - p.t0 < 15000) p.out = Date.now() }
  // 21 Dec 2026 (John: "Share hone pe bhi app me wapas nahi ho raha hai"): inside the Android app the page often gets no
  // blur/hidden event and its timers keep running while WhatsApp is open, so the share was never counted and the lock stayed.
  // Now any sign of coming back (focus, visible, resume, the app's own resume call, or the first tap after returning)
  // counts when at least 5 seconds passed since the share button was pressed.
  function back(p, away, ret) {
    if (!p || p.done) return;
    if (away == null) { if (p.out) away = Date.now() - p.out; else if (ret && Date.now() - p.t0 >= AWAY_MS + 1500) away = Date.now() - p.t0 - 1000; else return }
    if (away < AWAY_MS) { p.out = 0; toast('मैसेज भेजकर ही वापस आएँ, तभी शेयर गिना जाएगा'); return }
    p.done = true; clearInterval(p.iv); if (PEND === p) PEND = null;
    if (Date.now() - COOL < 10000) return;
    if (d1()) { tap(p.via, 1); return }
    if (p.via === 'fb') { tap('fb', need()); return }
    howMany(p.via);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) left2(PEND); else back(PEND, null, true) });
  window.addEventListener('blur', function () { left2(PEND) });
  window.addEventListener('pagehide', function () { left2(PEND) });
  window.addEventListener('focus', function () { setTimeout(function () { back(PEND, null, true) }, 300) });
  window.addEventListener('pageshow', function () { setTimeout(function () { back(PEND, null, true) }, 300) });
  document.addEventListener('resume', function () { back(PEND, null, true) }, false);
  // LiveCard app (new APK): tells the page how long it was in the background
  window.__lcResume = function (ms) { try { var p = PEND; if (!p || p.done) return; ms = +ms || 0; if (ms >= AWAY_MS) back(p, ms); else back(p, null, true) } catch (e) { } };
  // last resort: the first tap after coming back
  function tapBack() { var p = PEND; if (p && !p.done && Date.now() - p.t0 >= AWAY_MS + 3000) back(p, p.out ? Date.now() - p.out : Date.now() - p.t0 - 1000) }
  document.addEventListener('touchstart', tapBack, true);
  document.addEventListener('mousedown', tapBack, true);
  function howMany(via) {
    var o = document.getElementById('lc-sharehm'); if (o) o.remove();
    o = el('div', 'position:fixed;inset:0;z-index:2147483500;background:rgba(20,6,8,.75);display:flex;align-items:center;justify-content:center;padding:18px;font:15px/1.45 system-ui,"Noto Sans Devanagari",sans-serif'); o.id = 'lc-sharehm';
    var c = el('div', 'width:100%;max-width:420px;background:#fff;color:#2b1a14;border-radius:20px;padding:20px 16px;text-align:center');
    var app = via === 'tg' ? 'Telegram' : via === 'wa' ? 'WhatsApp' : '';
    c.appendChild(el('div', 'font-weight:800;font-size:18px;color:#8b1a2b', app ? app + ' पर कितने लोगों को भेजा?' : 'कितने लोगों को भेजा?'));
    c.appendChild(el('div', 'font-size:13px;color:#6b5a54;margin-top:4px', 'एक बार में 5 लोगों को चुनकर भेज सकते हैं।'));
    var r = el('div', 'display:flex;gap:8px;justify-content:center;margin-top:14px');
    [1, 2, 3, 4, 5].forEach(function (n) { var b = el('button', 'flex:1;margin:0;min-height:0;padding:13px 0;border:0;border-radius:12px;background:#25d366;color:#fff;font:800 18px system-ui,sans-serif;cursor:pointer', String(n)); b.type = 'button'; b.onclick = function () { o.remove(); tap(via, n) }; r.appendChild(b) });
    c.appendChild(r);
    var no = el('button', 'margin:12px 0 0;background:none;border:0;color:#777;font:600 14px system-ui,sans-serif;padding:8px;min-height:0;width:auto;cursor:pointer', 'भेजा नहीं'); no.type = 'button'; no.onclick = function () { o.remove() };
    c.appendChild(no); o.appendChild(c); document.body.appendChild(o);
  }
  var SENT = 0;
  function sent() { SENT = Date.now() }
  function openUrl(u) { try { window.open(u, '_blank', 'noopener') || (location.href = u) } catch (e) { location.href = u } }
  function shareWA() { if (grp() && !d1()) { sent() } else watch('wa'); openUrl('https://wa.me/?text=' + encodeURIComponent(msg())) }
  function shareTG() { watch('tg'); var m = msg().replace(link() + '\n', ''); openUrl('https://t.me/share/url?url=' + encodeURIComponent(link()) + '&text=' + encodeURIComponent(m)) }
  // Facebook gets LiveCard's own home page, not the user's card, so their phone number is not on a public post (John).
  function fbLink() { return 'https://livecard.in/' + (ST && ST.uno ? '?r=' + rid(ST) : '') }
  function shareFB() { if (grp() && !d1()) { sent() } else watch('fb'); openUrl('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(fbLink())) }
  function shareOther() {
    if (grp() && !d1()) sent(); else watch('other'); var m = msg();
    try { if (window.ViNative && ViNative.shareText) { ViNative.shareText(m); return } } catch (e) { }
    if (navigator.share) { navigator.share({ text: m }).catch(function () { }); return }
    try { navigator.clipboard.writeText(m); toast('✓ मैसेज कॉपी हो गया, किसी को भी पेस्ट करके भेजें') } catch (e) { window.prompt('यह मैसेज कॉपी करके भेजें', m) }
  }
  // Existing share buttons in the studio (card share / link) count the same way.
  function hookOld() {
    try { if (typeof window.shTick === 'function' && !window.shTick.__lc) { var o = window.shTick; window.shTick = function (id) { try { if (active()) watch('card') } catch (e) { } return o.apply(this, arguments) }; window.shTick.__lc = 1 } } catch (e) { }
  }

  // ---- progress pieces ----
  function bar(dark) {
    var G = grp(), w = el('div', 'margin:10px 0 4px'), n = G ? vop() : (ST && ST.shares) || 0, N = G ? oneed() : need(), pct = Math.min(100, Math.round(n * 100 / N));
    var t = el('div', 'display:flex;justify-content:space-between;font-weight:800;font-size:14px;margin-bottom:5px');
    t.appendChild(el('span', '', G ? '👀 ' + Math.min(n, N) + '/' + N + ' लोगों ने कार्ड खोला' : '📤 ' + Math.min(n, N) + '/' + N + ' बार शेयर हुआ'));
    t.appendChild(el('span', '', n < N ? (N - n) + ' बाकी' : '✅ पूरा'));
    var tr = el('div', 'height:12px;border-radius:99px;overflow:hidden;background:' + (dark ? 'rgba(255,255,255,.25)' : '#f3e1e1'));
    tr.appendChild(el('div', 'height:100%;width:' + pct + '%;border-radius:99px;background:' + (dark ? '#ffd23f' : 'linear-gradient(90deg,#25d366,#16a34a)') + ';transition:width .4s'));
    w.appendChild(t); w.appendChild(tr); return w;
  }
  function btns(dark) {
    var w = el('div', 'margin-top:10px');
    var x = el('button', 'display:block;width:100%;margin:0;min-height:0;border-radius:12px;cursor:pointer;padding:13px 8px;border:0;background:#25d366;color:#fff;font:800 17px system-ui,sans-serif', (grp() ? '📲 WhatsApp ग्रुप में भेजें' : '📲 WhatsApp पर भेजें')); x.type = 'button'; x.onclick = shareWA; w.appendChild(x);
    var f = el('button', 'display:block;width:100%;margin:8px 0 0;min-height:0;border-radius:12px;cursor:pointer;padding:12px 8px;border:0;background:#1877f2;color:#fff;font:800 16px system-ui,sans-serif', (grp() ? '📘 Facebook पर शेयर करें' : '📘 Facebook पर 1 बार शेयर करें')); f.type = 'button'; f.onclick = shareFB; w.appendChild(f);
    return w;
  }
  function dt(s) { try { return new Date(s).toLocaleString('hi-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) } catch (e) { return '' } }

  // ---- banner ----
  function banner() {
    var old = document.getElementById('lc-sharebar');
    if (!(HOME || APPHOME) || !active() || !ST.slug) { if (old) old.remove(); return }
    var c = old || el('div'); c.id = 'lc-sharebar'; c.className = HOME ? 'card' : '';
    c.style.cssText = 'margin:0 0 10px;padding:14px;border-radius:16px;background:linear-gradient(135deg,#8b1a2b,#d4141c);color:#fff;font:15px/1.45 system-ui,"Noto Sans Devanagari",sans-serif;box-shadow:0 6px 18px rgba(139,26,43,.25)';
    c.textContent = '';
    c.appendChild(el('div', 'font-weight:800;font-size:16px', grp() ? '📢 फ़्री इस्तेमाल के लिए कार्ड WhatsApp ग्रुप में भेजें या Facebook पर शेयर करें' : ST.locked ? '🔒 ऐप फिर चालू करने के लिए अपना कार्ड ' + need() + ' बार शेयर करें' : '📢 फ़्री इस्तेमाल के लिए अपना कार्ड ' + need() + ' बार शेयर करें'));
    c.appendChild(el('div', 'font-size:13px;opacity:.92;margin-top:3px', (d1() ? 'रोज़ एक बार, कार्ड भेजकर वापस आएँ।' : grp() ? oneed() + ' लोग कार्ड खोलेंगे, तब शर्त पूरी होगी।' : 'हर शेयर गिना जाता है। दोस्तों को आपका कार्ड मिलेगा और वे भी अपना फ़्री कार्ड बना सकेंगे।') + (ST.grace_until && !ST.locked ? ' ⏳ ' + dt(ST.grace_until) + ' तक पूरा करें।' : '')));
    if (!d1()) c.appendChild(bar(true)); c.appendChild(btns(true));
    if (!old) {
      if (HOME) { var d = document.getElementById('v-dash'); if (!d) return; var f = d.children[1] || null; d.insertBefore(c, f) }
      else { var w = document.querySelector('.w'); if (!w) return; w.insertBefore(c, w.firstChild) }
    }
    vis();
  }
  function vis() { var tt = document.body.getAttribute('data-tab'); if (PLANMODE && HOME && tt && tt !== 'me') { PLANMODE = false; apply() } var c = document.getElementById('lc-sharebar'); if (!c || !HOME) return; var t = document.body.getAttribute('data-tab') || 'home'; c.style.display = (t === 'home' && !document.getElementById('v-dash').hidden) ? '' : 'none' }

  // ---- sheet (lock, or once-a-day reminder) ----
  // 19 Dec 2026 John: "Ye bahut jyada complicated hai ise easy karo" -> one short line, a big
  // WhatsApp button and a 2/5 count; everything else removed. Layout scrolls instead of clipping
  // the top on short phones (his screen 1080x1582).
  function sheet(lock) {
    var ov = document.getElementById('lc-sharelock'); if (ov) ov.remove();
    ov = el('div', 'position:fixed;inset:0;z-index:2147483000;background:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch;font:16px/1.45 system-ui,"Noto Sans Devanagari",sans-serif');
    ov.id = 'lc-sharelock'; ov.setAttribute('role', 'dialog'); ov.setAttribute('data-lock', lock ? '1' : '0');
    var s = el('div', 'box-sizing:border-box;min-height:100%;max-width:440px;margin:0 auto;display:flex;flex-direction:column;justify-content:center;align-items:stretch;text-align:center;color:#2b1a14;padding:calc(20px + env(safe-area-inset-top)) 22px calc(20px + env(safe-area-inset-bottom))');
    var G = grp(), n = G ? vop() : Math.min((ST && ST.shares) || 0, need()), N = G ? oneed() : need();
    s.appendChild(el('div', 'font-size:40px;line-height:1.1', '🔒'));
    s.appendChild(el('div', 'font-weight:800;font-size:23px;line-height:1.35;color:#8b1a2b;margin-top:8px', G ? 'WhatsApp ग्रुप में भेजें या Facebook पर शेयर करें' : 'अपना कार्ड शेयर करें'));
    s.appendChild(el('div', 'font-size:16px;color:#5b4a44;margin-top:6px', d1() ? 'रोज़ एक बार। कार्ड भेजकर वापस आएँ, LiveCard आज के लिए चालू हो जाएगा।' : G ? (ST.daily ? 'रोज़ एक बार। आज ' + N + ' लोग आपका कार्ड खोलेंगे, तो LiveCard आज के लिए अपने-आप चालू हो जाएगा।' : 'जब ' + N + ' लोग आपका कार्ड खोलेंगे, LiveCard अपने-आप चालू हो जाएगा।') : 'WhatsApp पर ' + N + ' लोगों को भेजें, या Facebook पर 1 बार शेयर करें। फिर LiveCard फ़्री में चालू रहेगा।'));
    if (!d1()) {
      s.appendChild(el('div', 'font-weight:700;font-size:15px;color:#15803d;margin-top:20px', G ? (ST.daily ? 'आज कार्ड खोला गया' : 'कार्ड खोला गया') : 'WhatsApp'));
      s.appendChild(el('div', 'font-weight:800;font-size:46px;line-height:1.1;color:#16a34a;margin-top:2px', n + '/' + N));
      var tr = el('div', 'height:12px;border-radius:99px;overflow:hidden;background:#e7f6ec;margin:10px 0 0');
      tr.appendChild(el('div', 'height:100%;width:' + Math.round(n * 100 / N) + '%;border-radius:99px;background:#25d366;transition:width .4s'));
      s.appendChild(tr);
    }
    var wa = el('button', 'display:block;width:100%;margin:24px 0 0;min-height:0;padding:18px 10px;border:0;border-radius:16px;background:#25d366;color:#fff;font:800 21px system-ui,"Noto Sans Devanagari",sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(37,211,102,.35)', G ? '📲 WhatsApp ग्रुप में भेजें' : '📲 WhatsApp पर भेजें');
    wa.type = 'button'; wa.onclick = shareWA; s.appendChild(wa);
    // 19 Dec 2026 John: "Fb ka button bhi", "5whatsapp/1fb": 5 WhatsApp people OR 1 Facebook share. Facebook shares LiveCard's home page; 1 share = all 5.
    var fb = el('button', 'display:block;width:100%;margin:12px 0 0;min-height:0;padding:15px 10px;border:0;border-radius:16px;background:#1877f2;color:#fff;font:800 19px system-ui,"Noto Sans Devanagari",sans-serif;cursor:pointer', G ? '📘 Facebook पर शेयर करें' : '📘 Facebook पर 1 बार शेयर करें');
    fb.type = 'button'; fb.onclick = shareFB; s.appendChild(fb);
    var ot = el('button', 'margin:14px auto 0;background:none;border:0;color:#8a7a74;font:600 14px system-ui,"Noto Sans Devanagari",sans-serif;padding:8px;min-height:0;width:auto;cursor:pointer;text-decoration:underline', 'दूसरे ऐप से भेजें');
    ot.type = 'button'; ot.onclick = shareOther; s.appendChild(ot);
    if (G && !d1() && SENT) s.appendChild(el('div', 'font-size:14px;color:#15803d;margin-top:10px', '✓ भेज दिया। जैसे ही ' + N + ' लोग कार्ड खोलेंगे, ऐप खुल जाएगा। यह पेज अपने-आप जाँचता रहेगा।'));
    ov.appendChild(s); document.body.appendChild(ov);
    try { document.activeElement && document.activeElement.blur && document.activeElement.blur() } catch (e) { }
  }
  // While locked, taps anywhere outside the sheet only bring the sheet back.
  document.addEventListener('click', function (e) {
    if (!ST || !ST.locked || !active() || PLANMODE) return;
    var ov = document.getElementById('lc-sharelock'); if (ov && ov.contains(e.target)) return; var hm = document.getElementById('lc-sharehm'); if (hm && hm.contains(e.target)) return;
    // 18 Dec 2026: never block the mobile-number step or the app-update screen (they sit above this sheet; blocking them left users stuck)
    if (e.target && e.target.closest && e.target.closest('#lc-mobgate,#lc-upd')) return;
    e.preventDefault(); e.stopPropagation(); sheet(true);
  }, true);

  function apply() {
    banner();
    // 24 Dec 2026 John: "Jo Fb or whatsApp pe share karne ka lock lagta hai, vo login karte hi nahi aana chahiye,
    // chahe user purana ho ya naya". The full-screen lock never opens by itself (not on login, not on app open),
    // for new and old users; the server also always says locked=false. Only the small home banner asks for the share.
    if (ST) ST.locked = false;
    var ov = document.getElementById('lc-sharelock');
    if (ov) ov.remove();
    // 19 Dec 2026 John: "Naye user ko bhi share karne ka gate aa rha hai ... isliye naye user nahi ban rahe".
    // New users in their first days (grace) get no full-screen sheet at all, only the small home banner
    // once their card is published, so sign-up -> make card -> publish -> use is never covered.
  }
  function set(st) { var was = ST && ST.locked; if (st) st.locked = false; ST = st; save(st); apply(); if (was && st && !st.locked && st.done && grp()) toast(st.daily ? '🎉 धन्यवाद! आज के लिए LiveCard चालू है।' : '🎉 धन्यवाद! LiveCard चालू है।') }

  async function owner() {
    try {
      var dk = 'lc_sgown_' + UID, today = new Date().toISOString().slice(0, 13); if (localStorage.getItem(dk) === today) return;
      var vid = localStorage.getItem('sv_vid') || '';
      if (!vid) { vid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 32); localStorage.setItem('sv_vid', vid) }
      await rpc('lc_share_owner', { p_visitor: vid }); localStorage.setItem(dk, today);
    } catch (e) { }
  }
  async function ref(n) {
    try {
      var j = JSON.parse(localStorage.getItem('lc_ref') || 'null'); if (!j || !j.r) return;
      if (j.at && Date.now() - j.at > 7 * 864e5) { localStorage.removeItem('lc_ref'); return }
      var r = await rpc('lc_ref_claim', { p_ref: String(j.r), p_slug: j.s || null });
      if (r === 'noprof' && (n || 0) < 4) { setTimeout(function () { ref((n || 0) + 1) }, 5000); return }
      if (r) localStorage.removeItem('lc_ref');
    } catch (e) { }
  }
  async function load(force) {
    if (busy && !force) return; busy = true;
    try { var st = await rpc('lc_share_status'); if (st) set(st) } catch (e) { } finally { busy = false }
  }
  function uid() { var s = sess(); return (s && s.user && s.user.id) || '' }
  function boot() {
    hookOld();
    UID = uid(); if (!UID) return false;
    var c = cached(); if (c) { ST = c; apply() }
    load(); owner(); ref();
    return true;
  }
  function start() {
    if (HOME) {
      try { new MutationObserver(vis).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] }) } catch (e) { }
      var dv = document.getElementById('v-dash'); if (dv) try { new MutationObserver(function () { vis(); if (ST) banner() }).observe(dv, { attributes: true, attributeFilter: ['hidden'] }) } catch (e) { }
    }
    var tries = 0; (function wait() { if (boot()) return; if (++tries < 600) setTimeout(wait, tries < 40 ? 1500 : 4000) })();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && UID) { hookOld(); load(); owner() } });
    setInterval(function () { if (UID && ST && ST.locked && grp() && !document.hidden) load() }, 20000);
    window.addEventListener('storage', function (e) { if (e.key === 'spywell-studio-auth') { var u = uid(); if (u !== UID) { UID = u; ST = null; apply(); if (u) load() } } });
  }
  window.LCShare = { status: function () { return ST }, refresh: function () { return load(true) }, shareWA: shareWA, shareFB: shareFB, shareOther: shareOther, due: function () { return active() }, link: function () { return link() }, message: function () { return msg() } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
