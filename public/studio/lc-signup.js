/* LiveCard: simpler sign-up (21 Dec 2026, John: "साइन-अप आसान करो").
   Data (15-20 Dec): Google sign-ups 15 of 16 finished and made a live card; email-code sign-ups 2 of 9 finished
   (most never typed the code). So: one clear Google button first, sign-up and login are the same step,
   email code needs only the email (mobile is asked after login by lc-mobgate.js), clear code screen with
   resend timer, "open mail" button and auto-submit. In-app browsers get "Open in Chrome" first (lc IA script
   in index.html) and the wizard card travels along (?wzd=). Taps are counted with lcHit for the next check. */
(function () {
  if (window.__lcSignup) return; window.__lcSignup = 1;
  function $(i) { return document.getElementById(i) }
  function hit(p) { try { window.lcHit && lcHit(p) } catch (e) { } }
  var f = $('v-login'), o = $('v-otp'); if (!f || !o) return;
  var IA = !!window.LC_IA, APP = !!window.ViNative;
  function HI() { try { return (window.I18N && I18N.lang ? I18N.lang : (localStorage.getItem('sp_lang') || 'en')) === 'hi' } catch (e) { return false } }
  function tx(hi, en) { return HI() ? hi : en }
  function pend() { try { return !!(window.SWWizard && SWWizard.pending()) } catch (e) { return false } }

  /* ---------- 1. login screen: one path ---------- */
  var h = f.querySelector('h1'), k = f.querySelector('.k');
  function head() {
    var p = pend();
    if (h) h.textContent = p ? tx('✅ आपका कार्ड तैयार है', '✅ Your card is ready') : tx('🆓 फ़्री डिजिटल कार्ड बनाएँ', '🆓 Make your free digital card');
    if (k) { k.style.display = ''; k.textContent = p ? tx('बस Google से 1 टैप में सेव करें। कोई फ़ॉर्म नहीं, कोई पासवर्ड नहीं।', 'Save it with Google in 1 tap. No form, no password.') : tx('Google से 1 टैप में शुरू करें। नया खाता हो या पुराना, दोनों यहीं से।', 'Start with Google in 1 tap. New or old account, both start here.') }
  }
  if (!IA) {
    head();
    var su = $('li-sup'); if (su) su.style.display = 'none';
    [].forEach.call(f.querySelectorAll('div'), function (d) { if (/^— नए हैं\? —$/.test((d.textContent || '').trim())) d.style.display = 'none' });
    var ob = $('li-otpb'); if (ob) { ob.textContent = tx('✉️ Google नहीं है? ईमेल पर कोड पाएँ', '✉️ No Google? Get a code by email'); ob.style.cssText += ';margin-top:14px' }
    var mb = f.querySelector('[data-go="mob"]');
    if (mb) { mb.textContent = tx('📱 पुराना खाता मोबाइल नंबर + पासवर्ड वाला है? यहाँ', '📱 Old account with mobile number + password? Tap here'); mb.className = 'link'; mb.style.cssText = 'margin-top:6px;font-size:13.5px;min-height:0;padding:8px;background:none;border:0;color:#555;text-decoration:underline;width:100%' }
    var tip = document.createElement('div'); tip.className = 'k'; tip.style.cssText = 'margin-top:10px;font-size:12.5px;text-align:center';
    tip.textContent = tx('🔒 हम आपके Google खाते से सिर्फ़ नाम और ईमेल लेते हैं।', '🔒 We only take your name and email from Google.'); var eb = $('li-err'); if (eb) eb.parentNode.insertBefore(tip, eb.nextSibling);
    new MutationObserver(function () { if (!f.hidden) head() }).observe(f, { attributes: true, attributeFilter: ['hidden'] });
    /* 24 Dec 2026: a visitor who just finished the card questions on this page sees at once that the card is ready to save */
    window.addEventListener('lc-wz-done', function () { setTimeout(function () { head(); try { if (!f.hidden) f.scrollIntoView({ block: 'start' }) } catch (e) { } }, 50) });
  }
  /* count Google taps (the Google button is drawn inside an iframe, so watch for focus moving into it) */
  var gb = $('g-btn'); if (gb) gb.addEventListener('click', function () { hit('/studio/#google-tap') }, true);
  window.addEventListener('blur', function () { setTimeout(function () { var a = document.activeElement; if (a && a.tagName === 'IFRAME' && a.closest && a.closest('#g-gsi')) hit('/studio/#google-tap') }, 0) });
  var ob2 = $('li-otpb'); if (ob2) ob2.addEventListener('click', function () { hit('/studio/#email-start') }, true);

  /* ---------- 2. email code: email only, then a clear code screen ---------- */
  /* name + mobile boxes are dropped from the email step (mobile is asked right after login for new accounts) */
  function trim() { var a = $('ot-mbw'), b = $('ot-nmw'); if (a) a.hidden = true; if (b) b.hidden = true; var m = $('ot-m'); if (m) m.value = m.value || '' }
  try { var _om = window.otMode; if (typeof _om === 'function') { window.otMode = function (sup) { _om(sup); trim(); var hh = o.querySelector('h1'); if (hh && !IA) hh.textContent = tx('✉️ ईमेल पर कोड पाएँ', '✉️ Get a code by email'); var kk = o.querySelector('.k'); if (kk && !IA) kk.textContent = tx('अपना ईमेल लिखें। 6 अंकों का कोड आएगा। नया हो तो खाता अपने आप बन जाएगा।', 'Enter your email. We will send a 6-digit code. New here? Your account is made automatically.') } } } catch (e) { }
  /* the old button handlers call the inner otMode directly; keep the boxes hidden whenever the form shows */
  new MutationObserver(function () { if (!o.hidden) trim() }).observe(o, { attributes: true, attributeFilter: ['hidden'] });
  ['li-sup', 'li-otpb'].forEach(function (id) { var b = $(id); if (b) b.addEventListener('click', function () { setTimeout(trim, 0) }) });

  var kc = $('ot-c'), ki = $('ot-k'), re = $('ot-re'), ok = $('ot-ok'), em = $('ot-e');
  if (ki) { ki.style.cssText += ';font-size:26px;letter-spacing:8px;text-align:center;font-weight:800'; ki.placeholder = '••••••' }
  var bar = document.createElement('div'); bar.style.cssText = 'display:none;gap:8px;flex-wrap:wrap;margin:10px 0 0';
  var mail = document.createElement('a'); mail.textContent = tx('📬 ईमेल ऐप खोलें', '📬 Open email app'); mail.target = '_blank'; mail.rel = 'noopener';
  mail.style.cssText = 'flex:1;min-width:140px;text-align:center;padding:11px;border-radius:12px;border:1.5px solid #1a73e8;color:#1a73e8;font-weight:800;text-decoration:none;background:#fff';
  var rs = document.createElement('button'); rs.type = 'button'; rs.style.cssText = 'flex:1;min-width:140px;margin:0;padding:11px;border-radius:12px;border:1.5px solid #888;background:#fff;color:#333;font-weight:700';
  bar.appendChild(mail); bar.appendChild(rs);
  var help = document.createElement('div'); help.className = 'k'; help.style.cssText = 'display:none;margin-top:10px;font-size:13px;line-height:1.5';
  help.textContent = tx('कोड नहीं मिला? Spam / Promotions फ़ोल्डर देखें। ईमेल में कोड की जगह बटन/लिंक आए तो उसी को दबा दें, खाता खुल जाएगा। या वापस जाकर Google से लॉगिन कर लें।', 'No code? Check the Spam / Promotions folder. If the email has a button/link instead of a code, tap it and your account opens. Or go back and log in with Google.');
  if (kc) { kc.parentNode.insertBefore(help, kc.nextSibling); kc.parentNode.insertBefore(bar, kc.nextSibling) }
  if (re) re.textContent = tx('✏️ ईमेल बदलें', '✏️ Change email');
  var left = 0, tm = null;
  function tick() { if (left > 0) { rs.disabled = true; rs.textContent = tx('🔁 दोबारा कोड (' + left + ' सेकंड)', '🔁 Resend code (' + left + 's)'); left--; tm = setTimeout(tick, 1000) } else { rs.disabled = false; rs.textContent = tx('🔁 दोबारा कोड भेजें', '🔁 Send code again') } }
  function mailHref(e) {
    var d = (e.split('@')[1] || '').toLowerCase();
    if (/Android/i.test(navigator.userAgent) && !APP) return 'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.APP_EMAIL;end';
    if (/^(gmail|googlemail)\.com$/.test(d)) return 'https://mail.google.com/mail/u/0/#inbox';
    if (/^(yahoo|ymail)\./.test(d)) return 'https://mail.yahoo.com/';
    if (/^(outlook|hotmail|live)\./.test(d)) return 'https://outlook.live.com/mail/';
    if (/^zoho/.test(d)) return 'https://mail.zoho.in/';
    return '';
  }
  var was = false;
  function onSent() {
    var e = (em && em.value || '').trim(); if (!e) return;
    if (ok) ok.textContent = tx('📩 ' + e + ' पर कोड भेज दिया है। ईमेल खोलकर कोड यहाँ लिखें।', '📩 Code sent to ' + e + '. Open the email and type the code here.');
    var mh = mailHref(e); mail.style.display = mh ? '' : 'none'; if (mh) mail.href = mh;
    bar.style.display = 'flex'; help.style.display = ''; clearTimeout(tm); left = 60; tick();
    setTimeout(function () { try { ki.focus() } catch (x) { } }, 80);
  }
  if (kc) new MutationObserver(function () { var s = !kc.hidden; if (s && !was) onSent(); if (!s) { bar.style.display = 'none'; help.style.display = 'none'; clearTimeout(tm) } was = s }).observe(kc, { attributes: true, attributeFilter: ['hidden'] });
  rs.onclick = function () {
    if (rs.disabled) return; hit('/studio/#otp-resend');
    var e = em.value; try { window.otReset ? otReset() : re.click() } catch (x) { re.click() } em.value = e; was = false;
    try { o.requestSubmit ? o.requestSubmit() : $('ot-go').click() } catch (x) { $('ot-go').click() }
  };
  /* type (or paste) the code: it checks by itself */
  if (ki) ki.addEventListener('input', function () {
    var v = ki.value.replace(/\D/g, ''); if (v !== ki.value) ki.value = v;
    if ((v.length === 6 || v.length === 8) && !ki.__auto) { ki.__auto = 1; setTimeout(function () { ki.__auto = 0 }, 4000); try { o.requestSubmit ? o.requestSubmit() : $('ot-go').click() } catch (x) { } }
  });
})();
