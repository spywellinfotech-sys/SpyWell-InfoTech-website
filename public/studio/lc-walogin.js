/* LiveCard: login with a code on WhatsApp (28 Dec 2026, John: "WhatsApp api?" -> "हाँ, ऐसे बनाओ").
   Adds a "WhatsApp पर कोड से लॉगिन" button to the login screens (studio and app). The code comes from LiveCard's WhatsApp
   Business number (edge function lc-wa); the page then signs in with the normal supabase verifyOtp, so sessions and the
   new-user flow stay as they are. Email / Google login stay as they are. The button shows only when the WhatsApp setup is
   live (lc_wa_pub); in test mode only after opening any page once with ?watest=1 (admins test on their own number). */
(function () {
  if (window.LCWaLogin) return; window.LCWaLogin = 1;
  var B = 'https://rxhanrtoaplwphmwpgqg.supabase.co', K = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', F = B + '/functions/v1/lc-wa';
  try { var q = new URLSearchParams(location.search); if (q.get('watest') === '1') localStorage.setItem('lc_wa_test', '1'); if (q.get('watest') === '0') localStorage.removeItem('lc_wa_test'); } catch (e) { }
  var LOGO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="flex:none"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35m-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.43 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.31-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41"/></svg>';
  var CSS = '.lcwa-b{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;border:0;border-radius:14px;padding:13px 14px;font:700 16px system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff;background:linear-gradient(135deg,#25d366,#128c7e);box-shadow:0 6px 18px rgba(18,140,126,.28);cursor:pointer;transition:transform .15s}' +
    '.lcwa-b:active{transform:scale(.98)}' +
    '.lcwa-o{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;animation:lcwaF .2s ease}' +
    '@media(min-width:640px){.lcwa-o{align-items:center}}@keyframes lcwaF{from{opacity:0}to{opacity:1}}@keyframes lcwaU{from{transform:translateY(24px);opacity:.4}to{transform:none;opacity:1}}' +
    '.lcwa-s{background:#fff;color:#1f2430;width:100%;max-width:420px;border-radius:22px 22px 0 0;padding:20px 18px 24px;box-shadow:0 -10px 40px rgba(0,0,0,.25);animation:lcwaU .25s ease;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '@media(min-width:640px){.lcwa-s{border-radius:22px}}' +
    '.lcwa-h{display:flex;align-items:center;gap:10px;margin-bottom:6px}.lcwa-h i{display:flex;width:40px;height:40px;border-radius:12px;align-items:center;justify-content:center;color:#fff;background:linear-gradient(135deg,#25d366,#128c7e)}' +
    '.lcwa-h b{font-size:18px;flex:1}.lcwa-x{border:0;background:#f1f3f6;border-radius:10px;width:34px;height:34px;font-size:18px;cursor:pointer;color:#555}' +
    '.lcwa-k{color:#6b7280;font-size:13.5px;margin:0 0 12px}.lcwa-l{display:block;font-size:13px;font-weight:700;margin:10px 0 4px}' +
    '.lcwa-r{display:flex;border:1.5px solid #d6d9e0;border-radius:12px;overflow:hidden}.lcwa-r span{padding:12px 10px;background:#f6f7fb;color:#374151;font-weight:700}' +
    '.lcwa-r input,.lcwa-c{flex:1;border:0;padding:12px;font:600 17px system-ui,sans-serif;outline:none;min-width:0;background:#fff;color:#1f2430}' +
    '.lcwa-c{width:100%;border:1.5px solid #d6d9e0;border-radius:12px;letter-spacing:8px;text-align:center;font-size:24px}' +
    '.lcwa-go{width:100%;margin-top:14px;border:0;border-radius:12px;padding:13px;font:800 16px system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#25d366,#128c7e);cursor:pointer}.lcwa-go[disabled]{opacity:.55}' +
    '.lcwa-e{color:#b00020;font-weight:700;font-size:13.5px;margin-top:8px;min-height:1px}.lcwa-ok{color:#0f7a37;font-weight:700;font-size:13.5px;margin-top:8px}' +
    '.lcwa-a{display:block;width:100%;margin-top:10px;border:0;background:none;color:#128c7e;font-weight:700;font-size:14px;cursor:pointer;padding:6px}' +
    '.lcwa-p{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1.5px solid #d6f5e3;background:#f3fdf7;border-radius:12px;padding:11px 12px;margin-top:8px;cursor:pointer;font:15px system-ui,sans-serif;color:#1f2430}' +
    '.lcwa-p small{display:block;color:#6b7280}';
  function el(t, a, h) { var e = document.createElement(t); if (a) for (var k in a) e.setAttribute(k, a[k]); if (h != null) e.innerHTML = h; return e }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  function hit(p) { try { window.lcHit && lcHit(p) } catch (e) { } }
  async function call(body) {
    try { var r = await fetch(F, { method: 'POST', headers: { 'content-type': 'application/json', apikey: K }, body: JSON.stringify(body) }); var j = {}; try { j = await r.json() } catch (e) { } return j || {} }
    catch (e) { return { code: 'net' } }
  }
  var MSG = {
    wait: 'अभी कोड भेजा था। 1 मिनट बाद दोबारा भेजें।', rate: 'बहुत बार कोशिश हुई। थोड़ी देर बाद करें, या ईमेल से लॉगिन करें।', daily: 'आज के कोड पूरे हो गए। ईमेल या Google से लॉगिन करें।',
    not_wa: 'इस नंबर पर WhatsApp नहीं मिला। ईमेल या Google से लॉगिन करें।', off: 'अभी WhatsApp कोड नहीं जा पा रहा। ईमेल या Google से लॉगिन करें।',
    fail: 'अभी WhatsApp कोड नहीं जा पाया। ईमेल या Google से लॉगिन करें।', net: 'इंटरनेट की दिक्कत, दोबारा कोशिश करें।', bad_phone: 'सही 10 अंकों का मोबाइल नंबर लिखें।',
    wrong: 'कोड गलत है, WhatsApp में आया 6 अंकों का कोड देखें।', expired: 'कोड पुराना हो गया या बहुत बार गलत लिखा गया। दोबारा कोड भेजें।'
  };
  function client() { return window.__sb || window.sb || null }
  function emailFallback() { close(); try { if (window.otMode) { otMode(false); return } } catch (e) { } try { var em = document.getElementById('em'); if (em) em.focus() } catch (e) { } }
  var ov = null;
  function close() { if (ov) { ov.remove(); ov = null } }
  function open() {
    hit('/studio/#wa-open'); close();
    ov = el('div', { class: 'lcwa-o' }); var s = el('div', { class: 'lcwa-s', role: 'dialog', 'aria-modal': 'true' }); ov.appendChild(s); document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov) close() });
    var saved = ''; try { saved = localStorage.getItem('lc_wa_m') || '' } catch (e) { }
    var phone = '', timer = 0;
    function head(sub) { return '<div class="lcwa-h"><i>' + LOGO + '</i><b>WhatsApp पर कोड से लॉगिन</b><button type="button" class="lcwa-x" aria-label="बंद करें">✕</button></div><p class="lcwa-k">' + sub + '</p>' }
    function wire() { s.querySelector('.lcwa-x').onclick = close; var a = s.querySelector('[data-mail]'); if (a) a.onclick = emailFallback }
    function step1(err) {
      s.innerHTML = head('अपना मोबाइल नंबर लिखें। LiveCard के WhatsApp से 6 अंकों का कोड आएगा। नया हो तो खाता भी बन जाएगा।') +
        '<label class="lcwa-l" for="lcwa-m">मोबाइल नंबर (जिस पर WhatsApp चलता है)</label><div class="lcwa-r"><span>+91</span><input id="lcwa-m" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10 अंकों का नंबर"></div>' +
        '<div class="lcwa-e" id="lcwa-er">' + esc(err || '') + '</div><button type="button" class="lcwa-go" id="lcwa-send">WhatsApp पर कोड भेजें</button><button type="button" class="lcwa-a" data-mail>✉️ ईमेल कोड से लॉगिन करें</button>';
      wire(); var m = s.querySelector('#lcwa-m'); m.value = saved; setTimeout(function () { try { m.focus() } catch (e) { } }, 60);
      m.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go() } });
      s.querySelector('#lcwa-send').onclick = go;
      async function go() {
        var v = m.value.replace(/\D/g, '').slice(-10), er = s.querySelector('#lcwa-er'), b = s.querySelector('#lcwa-send');
        if (!/^[6-9]\d{9}$/.test(v)) { er.textContent = MSG.bad_phone; return }
        b.disabled = true; b.textContent = 'भेज रहे हैं…'; er.textContent = '';
        var r = await call({ action: 'otp_send', phone: v });
        if (r.ok || r.code === 'wait') { phone = v; saved = v; try { localStorage.setItem('lc_wa_m', v) } catch (e) { } hit('/studio/#wa-code-sent'); step2(r.code === 'wait' ? 'कोड पहले ही भेजा जा चुका है, WhatsApp देखें।' : ''); return }
        b.disabled = false; b.textContent = 'WhatsApp पर कोड भेजें'; er.textContent = MSG[r.code] || MSG.fail; hit('/studio/#wa-send-' + (r.code || 'fail'))
      }
    }
    function step2(note) {
      s.innerHTML = head('+91 ' + esc(phone) + ' पर LiveCard के WhatsApp में आया 6 अंकों का कोड लिखें।') +
        '<input class="lcwa-c" id="lcwa-k" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••">' +
        (note ? '<div class="lcwa-ok">' + esc(note) + '</div>' : '') + '<div class="lcwa-e" id="lcwa-er"></div>' +
        '<button type="button" class="lcwa-go" id="lcwa-ok">लॉगिन करें</button><button type="button" class="lcwa-a" id="lcwa-re" disabled>दोबारा कोड भेजें</button>' +
        '<button type="button" class="lcwa-a" id="lcwa-ch" style="margin-top:0">नंबर बदलें</button><button type="button" class="lcwa-a" data-mail style="margin-top:0">✉️ ईमेल कोड से लॉगिन करें</button>';
      wire(); var k = s.querySelector('#lcwa-k'), re = s.querySelector('#lcwa-re'); setTimeout(function () { try { k.focus() } catch (e) { } }, 60);
      var left = 60; clearInterval(timer); re.textContent = 'दोबारा कोड भेजें (' + left + ' सेकंड)';
      timer = setInterval(function () { left--; if (!document.body.contains(re)) { clearInterval(timer); return } if (left <= 0) { clearInterval(timer); re.disabled = false; re.textContent = 'दोबारा कोड भेजें' } else re.textContent = 'दोबारा कोड भेजें (' + left + ' सेकंड)' }, 1000);
      re.onclick = async function () { re.disabled = true; var r = await call({ action: 'otp_send', phone: phone }); if (r.ok) step2('नया कोड भेज दिया।'); else { s.querySelector('#lcwa-er').textContent = MSG[r.code] || MSG.fail; re.disabled = false } };
      s.querySelector('#lcwa-ch').onclick = function () { clearInterval(timer); step1('') };
      k.addEventListener('input', function () { var v = k.value.replace(/\D/g, ''); if (k.value !== v) k.value = v; if (v.length === 6) verify() });
      s.querySelector('#lcwa-ok').onclick = verify;
      var busy = false;
      async function verify() {
        if (busy) return; var v = k.value.replace(/\D/g, ''), er = s.querySelector('#lcwa-er'), b = s.querySelector('#lcwa-ok');
        if (v.length !== 6) { er.textContent = 'WhatsApp में आया 6 अंकों का कोड लिखें'; return }
        busy = true; b.disabled = true; b.textContent = 'जाँच रहे हैं…'; er.textContent = '';
        var r = await call({ action: 'otp_verify', phone: phone, code: v });
        busy = false; b.disabled = false; b.textContent = 'लॉगिन करें';
        if (r.ok && r.pick) { clearInterval(timer); pick(r); return }
        if (r.ok && r.email) { clearInterval(timer); await finish(r, er); return }
        er.textContent = MSG[r.code] || MSG.fail; hit('/studio/#wa-' + (r.code || 'fail'))
      }
    }
    function pick(r) {
      s.innerHTML = head('इस नंबर से ' + r.pick.length + ' खाते जुड़े हैं। किस खाते में जाना है?') + '<div id="lcwa-pl"></div><div class="lcwa-e" id="lcwa-er"></div>';
      wire(); var pl = s.querySelector('#lcwa-pl');
      r.pick.forEach(function (p) {
        var b = el('button', { type: 'button', class: 'lcwa-p' }, '<span style="font-size:22px">👤</span><span><b>' + esc(p.name || 'नाम नहीं') + (p.lc ? ' · ' + esc(p.lc) : '') + '</b><small>' + esc(p.email) + '</small></span>');
        b.onclick = async function () { b.disabled = true; var x = await call({ action: 'otp_pick', ticket: r.ticket, i: p.i }); if (x.ok && x.email) await finish(x, s.querySelector('#lcwa-er')); else { s.querySelector('#lcwa-er').textContent = MSG[x.code] || MSG.expired; b.disabled = false } };
        pl.appendChild(b)
      })
    }
    async function finish(r, er) {
      var sb = client(); if (!sb) { er.textContent = 'पेज पूरा नहीं खुला, दोबारा खोलें।'; return }
      s.innerHTML = head('लॉगिन हो रहा है…') + '<div class="lcwa-e" id="lcwa-er"></div>'; wire();
      try {
        var v = await sb.auth.verifyOtp({ email: r.email, token: r.otp, type: 'email' });
        if (v.error) { hit('/studio/#wa-login-fail'); step1('लॉगिन पूरा नहीं हुआ, दोबारा कोशिश करें।'); return }
        hit(r.isNew ? '/studio/#wa-signup-ok' : '/studio/#wa-login-ok'); close();
      } catch (e) { step1(MSG.net) }
    }
    step1('');
  }
  function button() { var b = el('button', { type: 'button', class: 'lcwa-b', 'data-lcwa': '1' }, LOGO + '<span>WhatsApp पर कोड से लॉगिन करें</span>'); b.onclick = open; return b }
  function place() {
    if (document.querySelector('[data-lcwa]')) return true;
    var a = document.getElementById('li-otpb'); // studio login screen
    if (a && a.parentNode) { a.parentNode.insertBefore(button(), a); return true }
    var g = document.getElementById('g'), ef = document.getElementById('ef'); // app login screen
    if (g && ef && g.parentNode) { var b = button(); b.style.marginTop = '12px'; g.parentNode.insertBefore(b, g.nextSibling); return true }
    return false
  }
  async function start() {
    var d = null;
    try { var r = await fetch(B + '/rest/v1/rpc/lc_wa_pub', { method: 'POST', headers: { 'content-type': 'application/json', apikey: K }, body: '{}' }); d = await r.json() } catch (e) { return }
    var t = false; try { t = localStorage.getItem('lc_wa_test') === '1' } catch (e) { }
    if (!d || !d.otp || !(d.mode === 'all' || (d.mode === 'test' && t))) return;
    document.head.appendChild(el('style', null, CSS));
    place(); // the app redraws its login screen, so keep it there
    var pend = 0; new MutationObserver(function () { if (pend) return; pend = 1; requestAnimationFrame(function () { pend = 0; place() }) }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
