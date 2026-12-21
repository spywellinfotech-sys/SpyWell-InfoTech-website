/* LiveCard: mobile number is required for every user (John, 18 Dec 2026).
   A signed-in user whose profile has no valid 10-digit Indian mobile sees a full-screen step
   before anything else: no close button, only "save" (or log out). Covers Google login,
   email OTP login and older users who joined without a number. Prefilled from their own card.
   DB: lc_my_phone(), lc_set_phone(p_phone). Cache: localStorage lc_mob_ok_<uid>. */
(function () {
  if (window.__lcMobGate) return; window.__lcMobGate = 1;
  try { if (window.top !== window) return; } catch (e) { return; }
  try { if (/^\/studio\/pay\/?/.test(location.pathname) && /[?&]s=/.test(location.search)) return; } catch (e) { }
  var B = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var UID = '', DONE = false, BUSY = false, tries = 0, timer = null;
  function sess() { try { var j = JSON.parse(localStorage.getItem('spywell-studio-auth') || 'null'); if (j && j.currentSession) j = j.currentSession; return j && j.access_token ? j : null } catch (e) { return null } }
  async function rpc(fn, args) {
    if (window.sb && window.sb.rpc && window.sb.auth) {
      try { await window.sb.auth.getSession() } catch (e) { }
      var r = await window.sb.rpc(fn, args || {}); if (r.error) throw r.error; return r.data;
    }
    var s = sess(); if (!s) throw new Error('nosession');
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 5000) throw new Error('expired');
    var x = await fetch(B + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
    if (!x.ok) throw new Error('http ' + x.status); var t = await x.text(); return t ? JSON.parse(t) : null;
  }
  function ck() { return 'lc_mob_ok_' + UID }
  function okCached() { try { var t = +localStorage.getItem(ck()) || 0; return Date.now() - t < 864e5 } catch (e) { return false } }
  function setOk() { try { localStorage.setItem(ck(), String(Date.now())) } catch (e) { } }
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e }
  function valid(m) { return /^[6-9][0-9]{9}$/.test(m) && !/^(\d)\1{9}$/.test(m) }
  function later(ms) { clearTimeout(timer); timer = setTimeout(check, ms) }
  /* 18 Dec 2026 (John): number is required only for NEW accounts (made in the last 48 hours: sign up, or a Google/email login that made a new account).
     Older users are asked once and can tap "Later"; asked again after 30 days. Login itself never needs a number. */
  var NEWU = false;
  function isNew(s) { try { var t = Date.parse((s.user && s.user.created_at) || ''); return !!t && Date.now() - t < 48 * 36e5 } catch (e) { return false } }
  function sk() { return 'lc_mob_skip_' + UID }
  function skipped() { try { var t = +localStorage.getItem(sk()) || 0; return Date.now() - t < 30 * 864e5 } catch (e) { return false } }

  async function check() {
    if (BUSY || document.getElementById('lc-mobgate')) return;
    var s = sess(); if (!s || !s.user || !s.user.id) { later(2500); return }
    if (s.user.id !== UID) { UID = s.user.id; tries = 0; DONE = false }
    if (DONE) { later(15000); return }
    if (okCached()) { DONE = true; later(15000); return }
    NEWU = isNew(s);
    if (!NEWU && skipped()) { DONE = true; later(15000); return }
    BUSY = true; var d = null;
    try { d = await rpc('lc_my_phone') } catch (e) { BUSY = false; later(4000); return }
    BUSY = false;
    if (!d || d.ok === false) { later(4000); return }
    var pm = ''; try { pm = localStorage.getItem('lc_pend_mob') || '' } catch (e) { }
    if (d.phone) { try { localStorage.removeItem('lc_pend_mob') } catch (e) { } setOk(); DONE = true; later(15000); return }
    if (d.profile === false && tries++ < 4) { later(2500); return }   // first login: profile row is being made
    if (valid(pm)) {   // number typed on the login screen before login
      var r = null; try { r = await rpc('lc_set_phone', { p_phone: pm }) } catch (e) { }
      try { localStorage.removeItem('lc_pend_mob') } catch (e) { }
      if (r && r.ok) { setOk(); DONE = true; try { if (window.PFP) window.PFP.phone = pm } catch (e) { } claimed(r); later(15000); return }
    }
    show(valid(pm) ? pm : (d.suggest || ''));
  }

  // 21 Dec 2026 (John): a card the admin made for this mobile (no Gmail given) moves into the account when the number is saved.
  // The page then reloads once so the user sees the card, not an empty profile.
  function claimed(r) {
    if (!r || !(r.claimed > 0)) return false;
    var t = el('div', 'position:fixed;left:12px;right:12px;bottom:96px;z-index:2147483600;background:#14532d;color:#fff;padding:14px;border-radius:14px;font:700 15px/1.4 system-ui,sans-serif;text-align:center', '🎉 LiveCard टीम ने आपका कार्ड बनाया है, वह अब आपके खाते में है।');
    document.body.appendChild(t); setTimeout(function () { try { location.reload() } catch (e) { } }, 1800); return true;
  }
  function show(sug) {
    if (document.getElementById('lc-mobgate')) return;
    var o = el('div', 'position:fixed;inset:0;z-index:2147483640;background:linear-gradient(160deg,#fff5f5,#ffe3e3);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;font:16px/1.5 system-ui,"Noto Sans Devanagari",sans-serif;color:#2b1a14');
    o.id = 'lc-mobgate';
    var c = el('div', 'width:100%;max-width:420px;background:#fff;border-radius:22px;padding:24px 18px;box-shadow:0 12px 40px rgba(180,14,21,.18);text-align:center');
    c.appendChild(el('div', 'font-size:44px;line-height:1', '📱'));
    c.appendChild(el('div', 'font-size:21px;font-weight:800;margin:10px 0 4px;color:#b30e15', 'अपना मोबाइल नंबर डालें'));
    c.appendChild(el('div', 'font-size:14.5px;color:#5b4a44;margin-bottom:14px', NEWU ? 'नया खाता बनाने के लिए मोबाइल नंबर ज़रूरी है। यही नंबर आपके कार्ड और ग्राहकों के कॉल/WhatsApp के लिए काम आएगा।' : 'आपके खाते में मोबाइल नंबर नहीं है। डाल दें तो यह आपके कार्ड और ग्राहकों के कॉल/WhatsApp के लिए काम आएगा।'));
    var w = el('div', 'display:flex;align-items:center;border:2px solid #e9b8b8;border-radius:14px;overflow:hidden;background:#fff');
    w.appendChild(el('span', 'padding:0 10px;font-weight:800;color:#7a0a10;background:#fff1f0;align-self:stretch;display:flex;align-items:center', '+91'));
    var i = el('input', 'flex:1;min-width:0;border:0;outline:0;padding:14px 12px;font:700 20px/1 system-ui,sans-serif;letter-spacing:1px;background:transparent;color:#2b1a14');
    i.type = 'tel'; i.inputMode = 'numeric'; i.maxLength = 10; i.autocomplete = 'tel-national'; i.placeholder = '10 अंकों का नंबर'; i.value = sug || '';
    i.oninput = function () { var v = i.value.replace(/\D/g, ''); if (v.length > 10 && v.indexOf('91') === 0) v = v.slice(2); i.value = v.slice(0, 10); er.textContent = '' };
    w.appendChild(i); c.appendChild(w);
    var er = el('div', 'min-height:20px;color:#c81e1e;font-size:14px;font-weight:700;margin-top:6px'); c.appendChild(er);
    var b = el('button', 'width:100%;margin-top:6px;border:0;border-radius:14px;padding:15px;font:800 17px system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#d4141c,#a50e14);cursor:pointer', '✅ सेव करें और आगे बढ़ें');
    b.type = 'button'; c.appendChild(b);
    if (!NEWU) {
      var ltr = el('button', 'width:100%;margin-top:10px;border:1.5px solid #e2d4d0;border-radius:14px;padding:12px;font:700 15px system-ui,sans-serif;color:#5b4a44;background:#fff;cursor:pointer', 'अभी नहीं, बाद में');
      ltr.type = 'button'; c.appendChild(ltr);
      ltr.onclick = function () { try { localStorage.setItem(sk(), String(Date.now())) } catch (e) { } DONE = true; o.remove(); later(15000) };
    }
    var lo = el('button', 'margin-top:14px;border:0;background:none;color:#7a6a64;font-size:13.5px;text-decoration:underline;cursor:pointer', 'दूसरे खाते से लॉगिन करें');
    lo.type = 'button'; c.appendChild(lo);
    b.onclick = async function () {
      var m = i.value.replace(/\D/g, '').slice(-10);
      if (!valid(m)) { er.textContent = 'सही 10 अंकों का मोबाइल नंबर लिखें (6, 7, 8 या 9 से शुरू)'; i.focus(); return }
      b.disabled = true; b.textContent = 'सेव हो रहा है…';
      var r = null; try { r = await rpc('lc_set_phone', { p_phone: m }) } catch (e) { r = { ok: false, err: 'net' } }
      if (!r || !r.ok) { b.disabled = false; b.textContent = '✅ सेव करें और आगे बढ़ें'; er.textContent = r && r.err === 'bad' ? 'यह नंबर सही नहीं लगता, दोबारा देखें' : 'सेव नहीं हुआ, इंटरनेट देखकर दोबारा कोशिश करें'; return }
      setOk(); DONE = true; o.remove(); later(15000);
      try { if (window.PFP) window.PFP.phone = m } catch (e) { }
      try { window.dispatchEvent(new CustomEvent('lc-mobile-saved', { detail: { phone: m } })) } catch (e) { }
      if (claimed(r)) return;
      var t = el('div', 'position:fixed;left:12px;right:12px;bottom:96px;z-index:2147483600;background:#14532d;color:#fff;padding:14px;border-radius:14px;font:700 15px/1.4 system-ui,sans-serif;text-align:center', '✓ मोबाइल नंबर सेव हो गया');
      document.body.appendChild(t); setTimeout(function () { t.remove() }, 3000);
    };
    i.onkeydown = function (e) { if (e.key === 'Enter') b.onclick() };
    lo.onclick = async function () {
      try { if (window.sb && window.sb.auth) await window.sb.auth.signOut() } catch (e) { }
      try { localStorage.removeItem('spywell-studio-auth') } catch (e) { }
      location.href = '/studio/';
    };
    o.appendChild(c); document.body.appendChild(o);
    setTimeout(function () { try { if (!i.value) i.focus() } catch (e) { } }, 200);
  }

  window.addEventListener('storage', function (e) { if (e.key === 'spywell-studio-auth') { DONE = false; later(500) } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !DONE) later(300) });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { later(600) }); else later(600);
})();
