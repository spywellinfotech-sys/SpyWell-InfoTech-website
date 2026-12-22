// LiveCard Admin: floating "+" button (22 Dec 2026, John: "Admin app me user ke Card banane ka option + button",
// "Invite etc jo bhi functions ho"). Opens a small menu of the admin's create/invite actions.
// Used on the admin panel (/studio/admin/) and the admin web app (/admin/). Every action is protected on the server.
(function () {
  if (window.__lcAdmFab) return; window.__lcAdmFab = 1;
  var A = [
    ['🪪', 'यूज़र का नया कार्ड बनाएँ', '/studio/#lcadm=cardfor', 'cardfor'],
    ['✉️', 'किसी को इनवाइट भेजें', '/studio/#lcadm=invite', 'invite'],
    ['🙋', 'नई लीड जोड़ें', '/studio/#lcadm=newlead', 'newlead'],
    ['📥', 'लीड बॉक्स', '/studio/#lcadm=leads', 'leads'],
    ['🤝', 'रीसेलर जोड़ें', '/studio/admin/#resellers-add', 'rs'],
    ['🏭', 'प्रिंटर वेंडर जोड़ें', '/studio/printers/'],
    ['🔔', 'सबको ऐप नोटिफ़िकेशन भेजें', '/studio/admin/#push', 'push'],
    ['💬', 'अधूरे कार्ड · WhatsApp रिमाइंडर', '/studio/waremind/'],
    ['🖨️', 'Print Card (QR PDF)', '/studio/printcard/']
  ];
  function el(t, css, txt) { var e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function go(a) {
    var inFrame = false; try { inFrame = window.parent !== window; } catch (e) { }
    if (inFrame && a[3] === 'cardfor') { window.parent.postMessage({ t: 'adm-cardfor', email: '', mobile: '', name: '' }, location.origin); return; }
    var w = window; try { if (inFrame) w = window.top; } catch (e) { }
    // Admin app: the studio home normally jumps back to the admin panel; stay there for this tool (the pill goes back)
    if (/^\/studio\/#/.test(a[2])) { try { w.sessionStorage.setItem('lc_adm_stay', '1'); } catch (e) { } }
    var onAdm = /^\/studio\/admin\/?$/.test(w.location.pathname);
    if (onAdm && a[3] === 'push' && typeof w.lcPushSend === 'function') { w.lcPushSend(); return; }
    if (onAdm && a[2].indexOf('/studio/admin/#') === 0) { var hs = a[2].slice(14); if (w.location.hash === hs) w.location.hash = ''; w.location.hash = hs; return; }
    w.location.href = a[2];
  }
  var ov = null;
  function close() { if (ov) { ov.remove(); ov = null; } fab.textContent = '+'; }
  function openMenu() {
    if (ov) { close(); return; }
    ov = el('div', 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.45)');
    ov.onclick = function (e) { if (e.target === ov) close(); };
    var p = el('div', 'position:absolute;right:14px;bottom:96px;width:min(320px,calc(100vw - 28px));max-height:calc(100vh - 120px);overflow:auto;background:#fff;border-radius:18px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:15px system-ui,sans-serif');
    p.appendChild(el('div', 'padding:8px 10px 6px;font-weight:800;color:#7a0a10', 'जल्दी काम'));
    A.forEach(function (a) {
      var b = el('button', 'display:flex;align-items:center;gap:12px;width:100%;margin:0;min-height:0;padding:11px 10px;border:0;border-radius:12px;background:#fff;color:#222;text-align:left;font:700 15px system-ui,sans-serif;cursor:pointer');
      b.type = 'button';
      b.appendChild(el('span', 'width:36px;height:36px;flex:none;border-radius:10px;background:#fdecec;display:flex;align-items:center;justify-content:center;font-size:19px', a[0]));
      b.appendChild(el('span', '', a[1]));
      b.onclick = function () { close(); go(a); };
      p.appendChild(b);
    });
    ov.appendChild(p); document.body.appendChild(ov); fab.textContent = '×';
  }
  var fab = el('button', 'position:fixed;right:18px;bottom:22px;z-index:9999;width:62px;height:62px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:linear-gradient(135deg,#e11d27,#b5121b);color:#fff;font:400 38px/62px system-ui,sans-serif;box-shadow:0 6px 18px rgba(181,18,27,.45);cursor:pointer', '+');
  fab.type = 'button'; fab.setAttribute('aria-label', 'नया बनाएँ / इनवाइट'); fab.onclick = openMenu;
  function add() { document.body.appendChild(fab); }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
