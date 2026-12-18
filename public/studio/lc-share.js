/* LiveCard: free users share their card 5 times to keep using LiveCard free (Dec 17 2026).
   Rule (John): a real share counts (app left for 5s+), link opened or not; FB share = 5. Paid users are exempt.
   - Banner with progress on studio home and app home while shares are short.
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
  function link(st) { st = st || ST || {}; if (!st.slug) return 'https://livecard.in/' + (st.uno ? '?r=' + st.uno : ''); return 'https://livecard.in/' + (st.ptype === 'invitation' ? 'inv/' : 'v/') + encodeURIComponent(st.slug) + (st.uno ? '?r=' + st.uno : '') }
  function msg(st) {
    st = st || ST || {}; var inv = st.ptype === 'invitation';
    if (!st.slug) return 'नमस्ते 🙏\nमैं LiveCard इस्तेमाल करता हूँ। आप भी अपना फ़्री डिजिटल विज़िटिंग कार्ड 2 मिनट में बनाइए:\n' + link(st);
    return 'नमस्ते 🙏\n' + (inv ? 'यह मेरा डिजिटल निमंत्रण कार्ड है, एक बार ज़रूर देखें:' : 'यह मेरा डिजिटल विज़िटिंग कार्ड है, एक बार ज़रूर देखें:') + '\n' + link(st) +
      '\n\n🎁 आप भी अपना फ़्री डिजिटल विज़िटिंग कार्ड LiveCard पर 2 मिनट में बनाइए। ऊपर के लिंक पर "अपना फ़्री कार्ड बनाएँ" दबाएँ।';
  }
  function need() { return (ST && ST.need) || 5 }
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
    rpc('lc_share_tap', { p_via: via, p_slug: (ST && ST.slug) || null, p_n: n || 1 }).then(function (st) { if (st) { set(st); if (st.done && !was) toast('🎉 धन्यवाद! आपके ' + st.need + ' शेयर पूरे हो गए। LiveCard फ़्री में चालू है।'); else if (!st.done) toast('✓ ' + Math.min(st.shares, st.need) + '/' + st.need + ' शेयर हो गए') } }).catch(function () { toast('शेयर गिना नहीं जा सका, इंटरनेट देखकर फिर कोशिश करें') });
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
  function back(p, away) {
    if (!p || p.done) return;
    if (away == null) { if (!p.out) return; away = Date.now() - p.out }
    if (away < AWAY_MS) { p.out = 0; toast('मैसेज भेजकर ही वापस आएँ, तभी शेयर गिना जाएगा'); return }
    p.done = true; clearInterval(p.iv); if (PEND === p) PEND = null;
    if (Date.now() - COOL < 10000) return;
    if (p.via === 'fb') { tap('fb', need()); return }
    howMany(p.via);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) left2(PEND); else back(PEND) });
  window.addEventListener('blur', function () { left2(PEND) });
  window.addEventListener('pagehide', function () { left2(PEND) });
  window.addEventListener('focus', function () { setTimeout(function () { back(PEND) }, 300) });
  document.addEventListener('resume', function () { back(PEND) }, false);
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
  function openUrl(u) { try { window.open(u, '_blank', 'noopener') || (location.href = u) } catch (e) { location.href = u } }
  function shareWA() { watch('wa'); openUrl('https://wa.me/?text=' + encodeURIComponent(msg())) }
  function shareTG() { watch('tg'); var m = msg().replace(link() + '\n', ''); openUrl('https://t.me/share/url?url=' + encodeURIComponent(link()) + '&text=' + encodeURIComponent(m)) }
  // Facebook gets LiveCard's own home page, not the user's card, so their phone number is not on a public post (John).
  function fbLink() { return 'https://livecard.in/' + (ST && ST.uno ? '?r=' + ST.uno : '') }
  function shareFB() { watch('fb'); openUrl('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(fbLink())) }
  function shareOther() {
    watch('other'); var m = msg();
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
    var w = el('div', 'margin:10px 0 4px'), n = (ST && ST.shares) || 0, N = need(), pct = Math.min(100, Math.round(n * 100 / N));
    var t = el('div', 'display:flex;justify-content:space-between;font-weight:800;font-size:14px;margin-bottom:5px');
    t.appendChild(el('span', '', '📤 ' + Math.min(n, N) + '/' + N + ' बार शेयर हुआ'));
    t.appendChild(el('span', '', left() ? left() + ' बाकी' : '✅ पूरा'));
    var tr = el('div', 'height:12px;border-radius:99px;overflow:hidden;background:' + (dark ? 'rgba(255,255,255,.25)' : '#f3e1e1'));
    tr.appendChild(el('div', 'height:100%;width:' + pct + '%;border-radius:99px;background:' + (dark ? '#ffd23f' : 'linear-gradient(90deg,#25d366,#16a34a)') + ';transition:width .4s'));
    w.appendChild(t); w.appendChild(tr); return w;
  }
  function btns(dark) {
    var w = el('div', 'margin-top:10px');
    function mk(txt, css, fn) { var x = el('button', 'margin:0;min-height:0;border-radius:12px;cursor:pointer;' + css, txt); x.type = 'button'; x.onclick = fn; return x }
    w.appendChild(mk('📲 WhatsApp पर भेजें', 'display:block;width:100%;padding:13px 8px;border:0;background:#25d366;color:#fff;font:800 16px system-ui,sans-serif', shareWA));
    var r = el('div', 'display:flex;gap:8px;margin-top:8px');
    r.appendChild(mk('✈️ Telegram', 'flex:1;padding:11px 4px;border:0;background:#229ed9;color:#fff;font:800 14px system-ui,sans-serif', shareTG));
    r.appendChild(mk('📘 Facebook (1 = 5)', 'flex:1.3;padding:11px 4px;border:0;background:#1877f2;color:#fff;font:800 14px system-ui,sans-serif', shareFB));
    w.appendChild(r);
    w.appendChild(mk('📤 दूसरे ऐप से', 'display:block;width:100%;margin-top:8px;padding:10px 8px;font:700 14px system-ui,sans-serif;' + (dark ? 'border:1.5px solid rgba(255,255,255,.75);background:rgba(255,255,255,.12);color:#fff' : 'border:1.5px solid #25a35a;background:#fff;color:#15803d'), shareOther));
    w.appendChild(el('div', 'font-size:12px;margin-top:6px;text-align:center;opacity:.85', 'Facebook पर 1 शेयर = पूरे 5। WhatsApp/Telegram पर जितने लोगों को भेजेंगे, उतने गिने जाएँगे।'));
    return w;
  }
  function dt(s) { try { return new Date(s).toLocaleString('hi-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) } catch (e) { return '' } }

  // ---- banner ----
  function banner() {
    var old = document.getElementById('lc-sharebar');
    if (!(HOME || APPHOME) || !active() || ST.locked) { if (old) old.remove(); return }
    var c = old || el('div'); c.id = 'lc-sharebar'; c.className = HOME ? 'card' : '';
    c.style.cssText = 'margin:0 0 10px;padding:14px;border-radius:16px;background:linear-gradient(135deg,#8b1a2b,#d4141c);color:#fff;font:15px/1.45 system-ui,"Noto Sans Devanagari",sans-serif;box-shadow:0 6px 18px rgba(139,26,43,.25)';
    c.textContent = '';
    c.appendChild(el('div', 'font-weight:800;font-size:16px', ST.locked ? '🔒 ऐप फिर चालू करने के लिए अपना कार्ड ' + need() + ' बार शेयर करें' : '📢 फ़्री इस्तेमाल के लिए अपना कार्ड ' + need() + ' बार शेयर करें'));
    c.appendChild(el('div', 'font-size:13px;opacity:.92;margin-top:3px', 'हर शेयर गिना जाता है। दोस्तों को आपका कार्ड मिलेगा और वे भी अपना फ़्री कार्ड बना सकेंगे।' + (ST.grace_until && !ST.locked ? ' ⏳ ' + dt(ST.grace_until) + ' तक पूरा करें।' : '')));
    c.appendChild(bar(true)); c.appendChild(btns(true));
    if (!old) {
      if (HOME) { var d = document.getElementById('v-dash'); if (!d) return; var f = d.children[1] || null; d.insertBefore(c, f) }
      else { var w = document.querySelector('.w'); if (!w) return; w.insertBefore(c, w.firstChild) }
    }
    vis();
  }
  function vis() { var tt = document.body.getAttribute('data-tab'); if (PLANMODE && HOME && tt && tt !== 'me') { PLANMODE = false; apply() } var c = document.getElementById('lc-sharebar'); if (!c || !HOME) return; var t = document.body.getAttribute('data-tab') || 'home'; c.style.display = (t === 'home' && !document.getElementById('v-dash').hidden) ? '' : 'none' }

  // ---- sheet (lock, or once-a-day reminder) ----
  function sheet(lock) {
    var ov = document.getElementById('lc-sharelock'); if (ov) ov.remove();
    ov = el('div', 'position:fixed;inset:0;z-index:2147483000;background:#fff;display:flex;align-items:stretch;justify-content:center;overflow:auto;font:15px/1.45 system-ui,"Noto Sans Devanagari",sans-serif');
    ov.id = 'lc-sharelock'; ov.setAttribute('role', 'dialog'); ov.setAttribute('data-lock', lock ? '1' : '0');
    var s = el('div', 'width:100%;max-width:520px;min-height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;background:#fff;color:#2b1a14;padding:calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom))');
    s.appendChild(el('div', 'font-size:42px;text-align:center;line-height:1', lock ? '🔒' : '📢'));
    s.appendChild(el('div', 'font-weight:800;font-size:19px;color:#8b1a2b;text-align:center;margin-top:6px', 'LiveCard फ़्री में चालू रखने के लिए अपना कार्ड ' + need() + ' बार शेयर करें'));
    s.appendChild(el('div', 'font-size:14px;color:#5b4a44;text-align:center;margin-top:6px', lock
      ? (ST.slug ? 'आपका कार्ड सबके लिए खुला है। ' : '') + 'कार्ड बदलना, नया कार्ड, CRM और बाकी ऐप ' + need() + ' शेयर पूरे होते ही फिर खुल जाएँगे।'
      : 'हर शेयर गिना जाता है।' + (ST.grace_until ? ' ' + dt(ST.grace_until) + ' तक ' + need() + ' शेयर पूरे करें, उसके बाद ऐप के बाकी काम शेयर के बाद ही खुलेंगे।' : '')));
    s.appendChild(bar(false)); s.appendChild(btns(false));
    var lk = el('a', 'display:block;text-align:center;margin-top:12px;padding:11px;border-radius:12px;border:1.5px solid #8b1a2b;color:#8b1a2b;text-decoration:none;font-weight:800', '👀 मेरा कार्ड देखें'); lk.href = link(ST).replace(/\?r=\d+$/, '');
    if (ST.slug) s.appendChild(lk);
    if (!window.LC_PLAY) { var pl = el('a', 'display:block;text-align:center;margin-top:8px;padding:10px;border-radius:12px;background:#fff7e6;color:#92400e;text-decoration:none;font-weight:700;font-size:14px', '💳 प्लान लेने पर यह शर्त नहीं रहती'); pl.href = '/dyname/plans/';
      if (lock) pl.onclick = function (e) {
        e.preventDefault();
        if (HOME && typeof window.setTab === 'function') { PLANMODE = true; ov.remove(); try { setTab('me') } catch (x) { } setTimeout(function () { var p = document.getElementById('c-plans'); if (!p || p.offsetParent === null) p = document.getElementById('c-sub'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, 300) }
        else { try { sessionStorage.setItem('lc_sgplan', '1') } catch (x) { } location.href = '/studio/#me' }
      };
      s.appendChild(pl) }
    var lw = el('div', 'display:flex;justify-content:center;gap:18px;margin-top:10px');
    if (lock) {
      var rf = el('button', 'margin:0;background:none;border:0;color:#666;font:600 14px system-ui,sans-serif;padding:8px;min-height:0;width:auto;cursor:pointer', '🔄 दोबारा जाँचें'); rf.type = 'button'; rf.onclick = function () { load(true) }; lw.appendChild(rf);
      var lo = el('button', 'margin:0;background:none;border:0;color:#999;font:600 13px system-ui,sans-serif;padding:8px;min-height:0;width:auto;cursor:pointer', 'लॉगआउट'); lo.type = 'button';
      lo.onclick = async function () { try { if (window.sb && sb.auth) await sb.auth.signOut() } catch (e) { } try { localStorage.removeItem('spywell-studio-auth') } catch (e) { } location.href = '/studio/' }; lw.appendChild(lo);
    }
    s.appendChild(lw); ov.appendChild(s); document.body.appendChild(ov);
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
    var ov = document.getElementById('lc-sharelock');
    if (active() && ST.locked && !PLANMODE) sheet(true)
    else if (ov && (ov.getAttribute('data-lock') === '1' || !active() || ST.done)) ov.remove();
    if (active() && !ST.locked && HOME) {
      var dk = 'lc_sgpop_' + UID, today = new Date().toISOString().slice(0, 10);
      try { if (localStorage.getItem(dk) !== today && !document.getElementById('lc-sharelock')) { setTimeout(function () { if (active() && !ST.locked && !ST.done && !document.getElementById('lc-sharelock')) { try { localStorage.setItem(dk, today) } catch (x) { } sheet(false) } }, 800) } } catch (e) { }
    }
  }
  function set(st) { ST = st; save(st); apply() }

  async function owner() {
    try {
      var dk = 'lc_sgown_' + UID, today = new Date().toISOString().slice(0, 10); if (localStorage.getItem(dk) === today) return;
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
    document.addEventListener('visibilitychange', function () { if (!document.hidden && UID) { hookOld(); load() } });
    window.addEventListener('storage', function (e) { if (e.key === 'spywell-studio-auth') { var u = uid(); if (u !== UID) { UID = u; ST = null; apply(); if (u) load() } } });
  }
  window.LCShare = { status: function () { return ST }, refresh: function () { return load(true) }, shareWA: shareWA, shareOther: shareOther, link: function () { return link() }, message: function () { return msg() } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
