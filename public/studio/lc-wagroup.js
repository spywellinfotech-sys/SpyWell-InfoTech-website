/* LiveCard WhatsApp community button (26 Dec 2026, John: "सभी यूजर्स के नंबरों से एक व्हाट्सएप ग्रुप भी बनाना है").
   John makes the group or Channel in WhatsApp and pastes its invite link on "आपसे चाहिए" (studio_settings wa_group_url).
   While a link is set, signed-in users see a premium "WhatsApp ग्रुप से जुड़ें" card:
     - studio home (web dashboard, app home, tiles home), the Partner page and the reseller panel
     - the × folds it into a small pill in the same place (easy to find again)
     - once per link, a gentle bottom sheet on the studio home, only when no other popup is open
   Nobody is added by us: each user taps and joins by themselves, so no number is shown to anyone.
   No link set -> nothing is shown. Safe to load twice. */
(function () {
  if (window.LCWaGroup) return; window.LCWaGroup = {};
  if (/[?&]demo=1/.test(location.search)) return;
  var SB_URL = 'https://rxhanrtoaplwphmwpgqg.supabase.co', SB_KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var P = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
  function logo(c, s) { return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false" style="display:block"><path fill="' + c + '" d="' + P + '"/></svg>'; }
  var URL0 = '', SB = null, ID = 'lc-wag', K_MIN = 'lc_wag_min', K_JOIN = 'lc_wag_join', K_POP = 'lc_wag_pop';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return ''; } }
  function isCh() { return /whatsapp\.com\/channel\//.test(URL0); }
  function T() { return isCh() ? { t: 'WhatsApp चैनल से जुड़ें', s: 'LiveCard चैनल', j: 'चैनल खोलें' } : { t: 'WhatsApp ग्रुप से जुड़ें', s: 'LiveCard ग्रुप', j: 'ग्रुप खोलें' }; }
  var page = /\/studio\/partner\//.test(location.pathname) ? 'partner' : /\/studio\/reseller\//.test(location.pathname) ? 'reseller' : 'home';

  function css() {
    if (document.getElementById('lc-wag-css')) return;
    var s = document.createElement('style'); s.id = 'lc-wag-css';
    s.textContent = '@keyframes lcwagShine{0%{transform:translateX(-120%) skewX(-18deg)}60%,100%{transform:translateX(320%) skewX(-18deg)}}' +
      '@keyframes lcwagPulse{0%{box-shadow:0 0 0 0 rgba(37,211,102,.55)}70%{box-shadow:0 0 0 12px rgba(37,211,102,0)}100%{box-shadow:0 0 0 0 rgba(37,211,102,0)}}' +
      '@keyframes lcwagUp{from{transform:translateY(100%)}to{transform:none}}@keyframes lcwagIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}' +
      '.lcwag{position:relative;overflow:hidden;display:flex;align-items:center;gap:12px;box-sizing:border-box;border-radius:18px;padding:14px 14px 14px 14px;margin:0 0 12px;color:#fff;cursor:pointer;text-decoration:none;' +
      'background:linear-gradient(135deg,#075e54 0%,#128c7e 55%,#25d366 100%);box-shadow:0 10px 24px -12px rgba(7,94,84,.75),inset 0 1px 0 rgba(255,255,255,.18);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;animation:lcwagIn .35s ease both}' +
      '.lcwag:after{content:"";position:absolute;top:0;bottom:0;left:0;width:30%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.22),transparent);animation:lcwagShine 5.5s ease-in-out 1.2s infinite;pointer-events:none}' +
      '.lcwag .lg{flex:none;width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;animation:lcwagPulse 2.6s ease-out infinite}' +
      '.lcwag .tx{flex:1;min-width:0}.lcwag b{display:block;font-size:16px;line-height:1.25;letter-spacing:.1px}.lcwag small{display:block;font-size:12.5px;opacity:.92;margin-top:2px;line-height:1.35}' +
      '.lcwag .go{flex:none;background:#fff;color:#075e54;font-weight:800;font-size:13.5px;border-radius:999px;padding:8px 13px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.15)}' +
      '.lcwag .x{position:absolute;top:4px;right:6px;width:24px;height:24px;border:0;background:transparent;color:rgba(255,255,255,.8);font-size:17px;line-height:24px;cursor:pointer;padding:0;z-index:2}' +
      '.lcwag.ok{padding:10px 14px}.lcwag.ok .lg{width:34px;height:34px;animation:none}.lcwag.ok b{font-size:14.5px}' +
      '.lcwagp{display:inline-flex;align-items:center;gap:7px;margin:0 0 12px;padding:7px 13px 7px 9px;border-radius:999px;background:#e9f8ef;border:1.5px solid #b7e6c9;color:#075e54;font:800 13px system-ui,sans-serif;cursor:pointer;text-decoration:none}' +
      '.lcwag-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.45);display:flex;align-items:flex-end;justify-content:center}' +
      '.lcwag-sh{width:100%;max-width:460px;background:#fff;border-radius:22px 22px 0 0;padding:0 0 calc(16px + env(safe-area-inset-bottom));overflow:hidden;animation:lcwagUp .3s ease both;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2430}' +
      '.lcwag-hd{background:linear-gradient(135deg,#075e54,#128c7e 55%,#25d366);color:#fff;padding:22px 18px 18px;text-align:center;position:relative}' +
      '.lcwag-hd .lg{width:64px;height:64px;margin:0 auto 10px;border-radius:50%;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.4);display:flex;align-items:center;justify-content:center;animation:lcwagPulse 2.6s ease-out infinite}' +
      '.lcwag-hd b{display:block;font-size:19px}.lcwag-hd small{display:block;font-size:13.5px;opacity:.92;margin-top:4px}' +
      '.lcwag-li{list-style:none;margin:14px 18px 4px;padding:0}.lcwag-li li{display:flex;gap:10px;align-items:center;font-size:14.5px;padding:6px 0}.lcwag-li i{flex:none;width:22px;height:22px;border-radius:50%;background:#e9f8ef;color:#128c7e;font-style:normal;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center}' +
      '.lcwag-bt{display:flex;align-items:center;justify-content:center;gap:9px;margin:12px 18px 0;padding:13px;border-radius:14px;border:0;width:calc(100% - 36px);background:linear-gradient(135deg,#128c7e,#25d366);color:#fff;font:800 16px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 18px -8px rgba(18,140,126,.8)}' +
      '.lcwag-lt{display:block;margin:8px auto 0;border:0;background:transparent;color:#6b7280;font:700 14px system-ui,sans-serif;padding:8px 16px;cursor:pointer}' +
      '.lcwag-pv{text-align:center;font-size:12px;color:#6b7280;margin:6px 18px 0}';
    document.head.appendChild(s);
  }
  function open() {
    if (!URL0) return;
    ls(K_JOIN, URL0);
    try { if (SB) SB.rpc('lc_wa_group_click').then(function () { }, function () { }); } catch (e) { }
    var N = null; try { N = window.ViNative && window.ViNative.openWeb ? window.ViNative : (parent !== window && parent.ViNative && parent.ViNative.openWeb ? parent.ViNative : null); } catch (e) { }
    if (N) { try { N.openWeb(URL0); setTimeout(draw, 400); return; } catch (e) { } }
    var w = null; try { w = window.open(URL0, '_blank', 'noopener'); } catch (e) { }
    if (!w) location.href = URL0;
    setTimeout(draw, 400);
  }
  function card() {
    var t = T(), joined = ls(K_JOIN) === URL0, a = document.createElement('div');
    a.id = ID; a.setAttribute('role', 'button'); a.setAttribute('data-wa', 'whatsapp');
    if (ls(K_MIN) === URL0 && !joined) {
      a.className = 'lcwagp'; a.innerHTML = logo('#25d366', 18) + '<span>' + t.s + '</span><span style="opacity:.6">›</span>';
      a.onclick = function () { ls(K_MIN, null); draw(); };
      return a;
    }
    a.className = 'lcwag' + (joined ? ' ok' : '');
    a.innerHTML = '<span class="lg">' + logo('#fff', joined ? 19 : 26) + '</span><span class="tx"><b>' + (joined ? '✓ आप ' + t.s + ' में हैं' : t.t) + '</b><small>' +
      (joined ? 'नए ऑफ़र और अपडेट वहीं मिलेंगे' : 'नए ऑफ़र, फ़ीचर और कमाई के टिप्स सबसे पहले पाएँ') + '</small></span><span class="go">' + (joined ? t.j : 'जुड़ें') + '</span>' +
      (joined ? '' : '<button class="x" type="button" aria-label="छोटा करें">×</button>');
    a.onclick = function (e) { if (e.target && e.target.className === 'x') { e.stopPropagation(); ls(K_MIN, URL0); draw(); return; } open(); };
    return a;
  }
  function anchorHome() {
    var ord = document.getElementById('lc-ord-tile'), ref = document.getElementById('c-ref'), pts = document.getElementById('h-pts'), g = document.querySelector('.app .w .g');
    var at = ord || ref || pts || g; if (!at || !at.parentNode) return null;
    return [at.parentNode, at];
  }
  function anchorPage() {
    var app = document.getElementById('app'); if (!app || !app.parentNode) return null;
    var box = document.getElementById('lc-wag-box');
    if (!box) { box = document.createElement('div'); box.id = 'lc-wag-box'; var cs = getComputedStyle(app); box.style.cssText = 'max-width:' + (cs.maxWidth && cs.maxWidth !== 'none' ? cs.maxWidth : '760px') + ';margin:12px auto 0;padding:0 12px;box-sizing:border-box'; app.parentNode.insertBefore(box, app); }
    return [box, null];
  }
  function draw() {
    var old = document.getElementById(ID); if (old) old.remove();
    if (!URL0) return;
    var an = page === 'home' ? anchorHome() : anchorPage(); if (!an) return;
    css(); var el = card(); if (an[1] && an[1].className === 'g') el.style.margin = '12px 0';
    an[0].insertBefore(el, an[1]);
  }
  function busy() {
    // another sheet/popup is up? (anything fixed covering the middle of the screen)
    try {
      var n = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      for (var i = 0; n && n !== document.body && i < 30; n = n.parentElement, i++) { var cs = getComputedStyle(n); if (cs.position === 'fixed' && n.offsetHeight > innerHeight * 0.4) return true; }
    } catch (e) { }
    return false;
  }
  function popup(tries) {
    if (page !== 'home' || !URL0 || ls(K_POP) === URL0 || ls(K_JOIN) === URL0 || document.querySelector('.lcwag-ov')) return;
    if (document.hidden || busy()) { if (tries < 8) setTimeout(function () { popup(tries + 1); }, 12000); return; }
    ls(K_POP, URL0); css();
    var t = T(), ov = document.createElement('div'); ov.className = 'lcwag-ov';
    ov.innerHTML = '<div class="lcwag-sh" role="dialog" aria-label="' + t.t + '"><div class="lcwag-hd"><div class="lg">' + logo('#fff', 36) + '</div><b>' + t.s + ' से जुड़िए</b><small>LiveCard परिवार अब WhatsApp पर</small></div>' +
      '<ul class="lcwag-li"><li><i>✓</i>नए ऑफ़र और फ़ीचर की खबर सबसे पहले</li><li><i>✓</i>कार्ड से ज़्यादा ग्राहक पाने के टिप्स</li><li><i>✓</i>दोस्तों को रेफ़र करके इनाम पाने के तरीके</li></ul>' +
      '<button class="lcwag-bt" type="button">' + logo('#fff', 20) + '<span>' + t.t + '</span></button>' +
      '<div class="lcwag-pv">' + (isCh() ? 'चैनल में आपका नंबर किसी को नहीं दिखता।' : 'आप खुद जुड़ते हैं, कोई आपको जोड़ता नहीं।') + '</div>' +
      '<button class="lcwag-lt" type="button">बाद में</button></div>';
    function close() { ov.remove(); }
    ov.onclick = function (e) { if (e.target === ov) close(); };
    ov.querySelector('.lcwag-bt').onclick = function () { close(); open(); };
    ov.querySelector('.lcwag-lt').onclick = close;
    document.body.appendChild(ov);
  }
  function lib() { return new Promise(function (ok) { if (window.supabase) return ok(); var n = 0, t = setInterval(function () { if (window.supabase || ++n > 40) { clearInterval(t); ok(); } }, 250); }); }
  lib().then(async function () {
    if (!window.supabase) return;
    SB = window.__lcRsSb || (window.__lcRsSb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'spywell-studio-auth', detectSessionInUrl: false } }));
    var s = await SB.auth.getSession(); if (!(s && s.data && s.data.session)) return;
    var r = await SB.from('studio_settings').select('v').eq('k', 'wa_group_url').maybeSingle();
    URL0 = (r && r.data && r.data.v) || '';
    if (!/^https:\/\/(chat\.whatsapp\.com|(www\.)?whatsapp\.com\/channel)\//.test(URL0)) URL0 = '';
    if (!URL0) return;
    draw();
    var t = 0; new MutationObserver(function () { if (document.getElementById(ID) || t) return; t = setTimeout(function () { t = 0; if (!document.getElementById(ID)) draw(); }, 250); }).observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { popup(0); }, 9000);
  });
  window.LCWaGroup.open = function () { open(); };
})();
