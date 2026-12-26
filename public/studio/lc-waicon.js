/* 26 Dec 2026: the LiveCard app blocks screenshots only while the QR page is open (ViNative.secure). A fresh page never has
   the QR page open, so make sure the block is off here (this file loads on every livecard.in page). */
(function () { try { if (window.ViNative && ViNative.secure) ViNative.secure(false); } catch (e) { } })();
/* LiveCard: real WhatsApp logo everywhere (26 Dec 2026, John: "Ispe WhatsApp Button bhi change kar do, sab jagah").
   Swaps the 💬 / 📲 emoji used for WhatsApp buttons and links with the real WhatsApp logo.
   White logo when the text around it is light (green buttons/tiles), WhatsApp green when the text is dark.
   Loaded on every livecard.in page (scripts/lc-layout-inject.cjs) and by render.js. Safe to load twice. */
(function () {
  if (window.LCWaIcon) return;
  var P = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
  function svg(color, size) { return '<svg viewBox="0 0 24 24" width="' + (size || '1em') + '" height="' + (size || '1em') + '" aria-hidden="true" focusable="false" style="display:block"><path fill="' + (color || '#fff') + '" d="' + P + '"/></svg>'; }
  var WORD = /(whats\s?app|व्हाट्स|वॉट्स|वाट्स|व्हॉट्स|વોટ્સ|વૉટ્સ|ਵਟਸ|ਵ੍ਹਟਸ|واٹس|وٹس)/i;
  var EMO = /(\uD83D\uDCAC|\uD83D\uDCF2)\uFE0F?/; // 💬 📲
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, OPTION: 1, SELECT: 1, TITLE: 1, NOSCRIPT: 1, INPUT: 1, svg: 1, SVG: 1 };
  function waCtx(el) {
    for (var n = el, i = 0; n && n.nodeType === 1 && i < 6; n = n.parentNode, i++) {
      var h = (n.getAttribute && (n.getAttribute('href') || '')) || '';
      if (/wa\.me|whatsapp/i.test(h)) return true;
      var da = n.getAttribute && (n.getAttribute('data-act') || n.getAttribute('data-wa') || '');
      if (/whatsapp|(^|-)wa(-|$)|^1$/i.test(da || '')) return true;
      var bg = (n.getAttribute && n.getAttribute('style') || '').replace(/\s/g, '').toLowerCase();
      if (/^(A|BUTTON)$/.test(n.tagName) && /background(-color)?:(#25d366|#1ea952|#128c7e|#075e54|rgb\(37,211,102\))/.test(bg)) return true;
      var c = typeof n.className === 'string' ? n.className : '';
      if (/(^|\s)(wa|whatsapp|share-wa|share-wab|wa-btn|btn-wa|bt-wa)(\s|$)/i.test(c)) return true;
      var al = n.getAttribute && (n.getAttribute('aria-label') || '');
      if (WORD.test(al)) return true;
      if (/^(A|BUTTON)$/.test(n.tagName)) break;
    }
    return false;
  }
  function light(el) {
    try { var m = getComputedStyle(el).color.match(/\d+(\.\d+)?/g); if (!m) return false; var a = m[3] === undefined ? 1 : +m[3]; return a > 0.3 && (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 175; } catch (e) { return false; }
  }
  function fix(t) {
    var s = t.nodeValue, p = t.parentNode; if (!p || p.nodeType !== 1 || SKIP[p.tagName] || p.isContentEditable) return;
    if (p.closest && p.closest('[data-lc-nowa],textarea,select,svg')) return;
    var m = EMO.exec(s); if (!m) return;
    var rest = s.slice(m.index + m[0].length, m.index + m[0].length + 18);
    var only = s.replace(m[0], '').trim() === '';
    if (!WORD.test(rest) && !((only || m[1] === '\uD83D\uDCAC') && waCtx(p))) return;
    var after = t.splitText(m.index); after.nodeValue = after.nodeValue.slice(m[0].length);
    var sp = document.createElement('span'); sp.className = 'lc-waic'; if (WORD.test(rest)) sp.setAttribute('aria-hidden', 'true'); else { sp.setAttribute('role', 'img'); sp.setAttribute('aria-label', 'WhatsApp'); }
    // short labels: break after the logo, never inside the word ("WhatsA|pp")
    if ((p.textContent || '').length <= 28) { var bx = (p.closest && p.closest('a,button')) || p; [p, bx].forEach(function (z) { z.style.overflowWrap = 'normal'; z.style.wordBreak = 'normal'; }); }
    var big = only && p.childNodes.length <= 2;
    sp.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;vertical-align:-.16em;width:' + (big ? '1.3em' : '1.15em') + ';height:' + (big ? '1.3em' : '1.15em') + ';line-height:1;flex:none';
    sp.innerHTML = svg(light(p) ? '#fff' : '#25D366');
    p.insertBefore(sp, after);
    if (after.nodeValue && EMO.test(after.nodeValue)) fix(after);
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (EMO.test(root.nodeValue)) fix(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && SKIP[root.tagName]) return;
    var w = document.createTreeWalker(root, 4, null), a = [], n;
    while ((n = w.nextNode())) if (EMO.test(n.nodeValue)) a.push(n);
    for (var i = 0; i < a.length; i++) fix(a[i]);
  }
  var q = [], pend = false;
  function flush() { pend = false; var b = q; q = []; for (var i = 0; i < b.length; i++) if (b[i].isConnected !== false) scan(b[i]); }
  function push(n) { q.push(n); if (!pend) { pend = true; (window.requestAnimationFrame || setTimeout)(flush); } }
  function start() {
    scan(document.body);
    try { new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.type === 'characterData') push(m.target); else for (var j = 0; j < m.addedNodes.length; j++) push(m.addedNodes[j]); } }).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) { }
  }
  window.LCWaIcon = { svg: svg, path: P, scan: scan };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
