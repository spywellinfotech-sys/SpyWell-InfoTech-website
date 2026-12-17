/* LiveCard: a Home button on public pages (card, mini website, portfolio, invitation, online store).
   Inside the LiveCard app it opens the app home (/studio/), on the web the LiveCard home page.
   (On livecard.in the deploy rewrites /dyname/ to /, so the web link becomes livecard.in/.) */
(function () {
  try { if (window.top !== window || window.__lcHome || navigator.webdriver) return; } catch (e) { return; }
  window.__lcHome = 1;
  function inApp() {
    try { if (window.ViNative || window.Capacitor) return true; } catch (e) {}
    return /; wv\)/.test(navigator.userAgent || '');
  }
  function go() { return inApp() ? '/studio/' : '/dyname/'; }
  function add() {
    if (!document.body || document.getElementById('lcHomeBtn')) return;
    var a = document.createElement('a');
    a.id = 'lcHomeBtn'; a.className = 'notranslate'; a.href = go();
    a.setAttribute('aria-label', 'LiveCard Home');
    a.innerHTML = '<span style="font-size:17px;line-height:1">🏠</span><span>Home</span>';
    a.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top,0px));left:10px;z-index:95;display:flex;align-items:center;gap:6px;padding:8px 14px 8px 11px;border-radius:99px;background:#fff;color:#8b1a2b;border:1.5px solid #8b1a2b;font:800 14px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.25);-webkit-tap-highlight-color:transparent';
    a.addEventListener('click', function () { a.href = go(); }, true);
    document.body.appendChild(a);
    place();
  }
  /* keep other top-left buttons (online store pill) from sitting under Home */
  function place() {
    var h = document.getElementById('lcHomeBtn'); if (!h) { if (document.body) add(); return; }
    /* mini website / portfolio: sit inside its sticky top bar, before the business name */
    var nav = document.querySelector('.ws-nav');
    if (nav && h.parentNode !== nav) {
      h.style.position = 'static'; h.style.top = h.style.left = 'auto'; h.style.boxShadow = 'none';
      h.style.padding = '6px 11px 6px 9px'; h.style.fontSize = '13px'; h.style.flex = 'none'; h.style.marginRight = '10px';
      nav.insertBefore(h, nav.firstChild);
      var b = nav.querySelector('b'); if (b) { b.style.flex = '1'; b.style.minWidth = '0'; b.style.overflow = 'hidden'; b.style.textOverflow = 'ellipsis'; b.style.whiteSpace = 'nowrap'; }
      return;
    }
    if (nav) return;
    var r = h.getBoundingClientRect(); if (!r.width) return;
    var els = document.querySelectorAll('.lc-stb');
    for (var i = 0; i < els.length; i++) {
      var s = els[i];
      if (s.style.position === 'fixed' && parseFloat(s.style.left || '99') < r.right) s.style.left = Math.round(r.right + 8) + 'px';
    }
  }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  function watch() { try { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  setTimeout(place, 800); setTimeout(place, 2500); window.addEventListener('resize', place);
})();
