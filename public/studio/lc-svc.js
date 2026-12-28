/* LiveCard "हमारी सेवाएँ" on the customer dashboard (26 Dec 2026).
   John: "Is user id se hum apni Baki services bhi Customer ko bech sakenge", "Website software etc", then yes to a services section
   where the customer sends an enquiry in one tap ("Ha", "Ye sahi rahega").
   - Signed-in users see the active services (admin list: /studio/services/) on the studio home (web dashboard), the app home
     and the tiles home, below the main tiles. Line icons (SVG), soft gradients, light animation.
   - Tap a service -> bottom sheet with the details that go along (name, business, mobile, LC ID from the account) + optional note
     -> lc_svc_enquire -> admin push + mail to admin@livecard.in. Nothing is sent to the customer.
   - A service asked in the last 30 days shows "✓ पूछताछ भेजी". Same service again within a day makes no second enquiry.
   - ?lcsvc=1 shows demo data (no login, nothing saved). Safe to load twice. */
/* 28 Dec 2026 John (admin home screenshot, "Inko compact kar ke Menu me laga do sab ke liye"): the big section is no longer on the
   home page for anyone. One compact row "हमारी सेवाएँ" sits in the Menu tab (#v-prof); it opens a compact list, and each service
   opens the same enquiry sheet as before (enquiries reach admin the same way). Pages without the Menu tab (/studio/app/,
   /studio/apphome/) show the same compact row in place of the big section. */
(function () {
  if (window.LCSvc) return; window.LCSvc = {};
  var path = location.pathname;
  if (!/^\/studio(\/|$)/.test(path) || /\/studio\/(store|admin|reseller|partner|services|printer|printers|kits|retail|setup)\//.test(path)) return;
  var SB_URL = 'https://rxhanrtoaplwphmwpgqg.supabase.co', SB_KEY = 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d';
  var DEMO = /[?&]lcsvc=1\b/.test(location.search), SB = null, D = null, ID = 'lc-svc';

  var IC = { // 24x24 line icons
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>',
    receipt: '<path d="M6 3h12v18l-2.2-1.5L13.6 21l-1.6-1.5L10.4 21l-2.2-1.5L6 21z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M9.5 6.5h5"/>',
    invite: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/><path d="M12 16.8c-1.6-1-2.6-1.9-2.6-3a1.3 1.3 0 0 1 2.6-.4 1.3 1.3 0 0 1 2.6.4c0 1.1-1 2-2.6 3z" fill="currentColor" stroke="none" transform="translate(0 -1.2) scale(1)"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    cart: '<path d="M3 4h2.2l2.3 11h10.3l2-7.5H6.4"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>',
    megaphone: '<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M7 14l1.2 5H10.5L9.5 14"/>',
    camera: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
    map: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.4"/>',
    code: '<path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13"/>',
    card: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><circle cx="8" cy="11" r="2"/><path d="M5.2 15.5c.6-1.4 1.6-2 2.8-2s2.2.6 2.8 2M13.5 10h5M13.5 13h3.5"/>'
  };
  var TONE = { red: ['#d4141c', '#7a0a10', '#fdecec'], blue: ['#2563eb', '#1e3a8a', '#e8f0ff'], violet: ['#7c3aed', '#4c1d95', '#f1eaff'], rose: ['#e11d74', '#9d174d', '#fde9f2'],
    amber: ['#f59e0b', '#b45309', '#fff4dc'], green: ['#16a34a', '#14532d', '#e7f8ee'], teal: ['#0d9488', '#134e4a', '#e2f6f4'], slate: ['#475569', '#1e293b', '#eef1f5'] };
  function icon(k, sz, col) { return '<svg viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" stroke="' + (col || 'currentColor') + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;color:' + (col || 'currentColor') + '">' + (IC[k] || IC.globe) + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function css() {
    if (document.getElementById('lc-svc-css')) return;
    var s = document.createElement('style'); s.id = 'lc-svc-css';
    s.textContent = '@keyframes lcsvIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@keyframes lcsvUp{from{transform:translateY(100%)}to{transform:none}}' +
      '@keyframes lcsvShine{0%{transform:translateX(-130%) skewX(-18deg)}55%,100%{transform:translateX(330%) skewX(-18deg)}}@keyframes lcsvPop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}' +
      '@keyframes lcsvDraw{to{stroke-dashoffset:0}}@keyframes lcsvSpin{to{transform:rotate(360deg)}}' +
      '.lcsv{position:relative;box-sizing:border-box;margin:4px 0 14px;padding:16px 14px 14px;border-radius:20px;background:linear-gradient(180deg,#fff 0%,#fff9f7 100%);border:1px solid #f1dfdc;box-shadow:0 10px 28px -18px rgba(122,10,16,.45);font-family:Hind,Poppins,system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2430;overflow:hidden;animation:lcsvIn .45s ease both}' +
      '.lcsv:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,#7a0a10,#d4141c,#f59e0b,#d4141c,#7a0a10);background-size:200% 100%}' +
      'body[data-tab]:not([data-tab="home"]) #lc-svc{display:none}' + /* web dashboard: only on the Home tab */
      '.lcsv *{box-sizing:border-box}.lcsv-hd{display:flex;align-items:flex-end;gap:10px;margin:0 2px 12px}.lcsv-hd .tt{flex:1;min-width:0}' +
      '.lcsv-tag{display:inline-block;font:800 10.5px/1 system-ui,sans-serif;letter-spacing:.8px;text-transform:uppercase;color:#b3121b;background:#fdecec;border-radius:999px;padding:5px 9px;margin-bottom:6px}' +
      '.lcsv-hd b{display:block;font-size:19px;line-height:1.2;color:#1f2430}.lcsv-hd small{display:block;font-size:13px;color:#6b7280;margin-top:3px;line-height:1.35}' +
      '.lcsv-gr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(min-width:620px){.lcsv-gr{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:980px){.lcsv-gr{grid-template-columns:repeat(4,minmax(0,1fr))}}' +
      '.lcsv-t{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-height:138px;width:100%;margin:0;padding:13px 12px 12px;border-radius:16px;border:1px solid #eee3e1;background:#fff;color:#1f2430;text-align:left;cursor:pointer;font:inherit;overflow:hidden;' +
      'box-shadow:0 4px 14px -10px rgba(31,36,48,.35);transition:transform .18s ease,box-shadow .18s ease;animation:lcsvIn .45s ease both;-webkit-tap-highlight-color:transparent}' +
      '@media(max-width:619px){.lcsv-gr>.lcsv-t:last-child:nth-child(odd){grid-column:1/-1;min-height:0;display:grid;grid-template-columns:44px 1fr auto;column-gap:12px;row-gap:2px;align-items:center}.lcsv-gr>.lcsv-t:last-child:nth-child(odd) .ic{grid-row:1/3}.lcsv-gr>.lcsv-t:last-child:nth-child(odd) .go{grid-column:3;grid-row:1/3}.lcsv-gr>.lcsv-t:last-child:nth-child(odd) .sb{grid-column:2}}' +
      '.lcsv-t:hover{transform:translateY(-2px);box-shadow:0 12px 22px -14px rgba(31,36,48,.45)}.lcsv-t:active{transform:scale(.97)}' +
      '.lcsv-t:after{content:"";position:absolute;top:0;bottom:0;left:0;width:28%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent);animation:lcsvShine 7s ease-in-out infinite;pointer-events:none}' +
      '.lcsv-t .ic{width:44px;height:44px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 8px 16px -9px var(--sh)}' +
      '.lcsv-t .nm{font-weight:800;font-size:14.5px;line-height:1.28}.lcsv-t .sb{font-size:12px;line-height:1.35;color:#6b7280;flex:1}' +
      '.lcsv-t .go{display:inline-flex;align-items:center;gap:4px;font:800 12.5px system-ui,sans-serif;color:var(--c);background:var(--bg);border-radius:999px;padding:5px 10px}' +
      '.lcsv-t .go.ok{color:#15803d;background:#e7f8ee}' +
      '.lcsv-ft{display:flex;align-items:center;gap:6px;margin:12px 2px 0;font-size:12px;color:#6b7280}.lcsv-ft svg{flex:none}' +
      '.lcsv-ov{position:fixed;inset:0;z-index:2147482990;background:rgba(15,23,42,.5);display:flex;align-items:flex-end;justify-content:center;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}' +
      '.lcsv-sh{width:100%;max-width:480px;max-height:92vh;overflow:auto;background:#fff;border-radius:24px 24px 0 0;padding:0 0 calc(16px + env(safe-area-inset-bottom));animation:lcsvUp .3s cubic-bezier(.2,.8,.2,1) both;font-family:Hind,Poppins,system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2430}' +
      '@media(min-width:700px){.lcsv-ov{align-items:center}.lcsv-sh{border-radius:24px;max-height:88vh}}' +
      '.lcsv-sh *{box-sizing:border-box}.lcsv-sh .hd{position:relative;color:#fff;padding:22px 18px 18px;text-align:center;overflow:hidden}' +
      '.lcsv-sh .hd:after{content:"";position:absolute;right:-40px;top:-40px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.1)}' +
      '.lcsv-sh .hd .ic{width:62px;height:62px;margin:0 auto 10px;border-radius:20px;background:rgba(255,255,255,.18);border:1.5px solid rgba(255,255,255,.4);display:flex;align-items:center;justify-content:center}' +
      '.lcsv-sh .hd b{display:block;font-size:19px;line-height:1.3}.lcsv-sh .hd small{display:block;font-size:13.5px;opacity:.92;margin-top:4px}' +
      '.lcsv-sh .x{position:absolute;top:10px;right:10px;z-index:2;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:20px;line-height:34px;cursor:pointer;padding:0}' +
      '.lcsv-sh .bd{padding:14px 18px 0}.lcsv-sh .lb{font:800 12.5px system-ui,sans-serif;color:#6b7280;margin:0 0 6px}' +
      '.lcsv-me{border:1px solid #eee3e1;background:#fffafa;border-radius:14px;padding:4px 12px}.lcsv-me div{display:flex;gap:10px;padding:7px 0;border-top:1px dashed #f0e2e0;font-size:14px}.lcsv-me div:first-child{border-top:0}' +
      '.lcsv-me span{flex:none;width:92px;color:#6b7280}.lcsv-me b{flex:1;min-width:0;word-break:break-word}' +
      '.lcsv-sh textarea{display:block;width:100%;min-height:78px;margin:12px 0 0;padding:11px 12px;border:1.5px solid #e3d4d2;border-radius:14px;font:15px/1.4 system-ui,sans-serif;color:#1f2430;resize:vertical;background:#fff}' +
      '.lcsv-sh textarea:focus{outline:0;border-color:#d4141c;box-shadow:0 0 0 3px rgba(212,20,28,.12)}' +
      '.lcsv-bt{display:flex;align-items:center;justify-content:center;gap:9px;width:calc(100% - 36px);margin:14px 18px 0;padding:14px;border:0;border-radius:15px;color:#fff;font:800 16px system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 20px -10px var(--sh)}' +
      '.lcsv-bt[disabled]{opacity:.7;cursor:default}.lcsv-bt .sp{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(255,255,255,.45);border-top-color:#fff;animation:lcsvSpin .8s linear infinite}' +
      '.lcsv-pv{display:flex;align-items:center;justify-content:center;gap:6px;text-align:center;font-size:12px;color:#6b7280;margin:9px 18px 0}.lcsv-er{color:#b00020;font-weight:700;font-size:13.5px;text-align:center;margin:8px 18px 0}' +
      '.lcsv-row{display:flex;align-items:center;gap:10px;width:100%;margin:8px 0;padding:10px 12px;min-height:56px;border:1.5px solid #f1dcd9;border-radius:12px;background:linear-gradient(180deg,#fff,#fff8f6);color:#1f2430;text-align:left;cursor:pointer;font:inherit;box-shadow:0 4px 12px -10px rgba(122,10,16,.5);-webkit-tap-highlight-color:transparent}' +
      '.lcsv-row:active{transform:scale(.985)}.lcsv-row .ic{flex:none;width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;color:#fff;background:linear-gradient(135deg,#d4141c,#7a0a10);box-shadow:0 6px 12px -7px #d4141c}' +
      '.lcsv-row .tx{flex:1;min-width:0}.lcsv-row b{display:block;font-size:15px;line-height:1.25}.lcsv-row small{display:block;font-size:12.5px;color:#6b6b78;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.lcsv-row .ar{flex:none;color:#b8a9a9;font-size:20px;line-height:1}.lcsv-row .nw{flex:none;font:800 11px/1 system-ui,sans-serif;color:#b3121b;background:#fdecec;border-radius:999px;padding:5px 8px}' +
      '.lcsv-li{padding:8px 12px 0}.lcsv-it{display:flex;align-items:center;gap:11px;width:100%;margin:0 0 8px;padding:10px;border:1px solid #eee3e1;border-radius:14px;background:#fff;color:#1f2430;text-align:left;cursor:pointer;font:inherit;animation:lcsvIn .35s ease both}' +
      '.lcsv-it:active{transform:scale(.985)}.lcsv-it .ic{flex:none;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center}.lcsv-it .tx{flex:1;min-width:0}' +
      '.lcsv-it .nm{display:block;font-weight:800;font-size:14.5px;line-height:1.25}.lcsv-it .sb{display:block;font-size:12.5px;color:#6b7280;line-height:1.3}.lcsv-it .go{flex:none;font:800 12.5px system-ui,sans-serif;color:var(--c);background:var(--bg);border-radius:999px;padding:6px 10px}.lcsv-it .go.ok{color:#15803d;background:#e7f8ee}' +
      '.lcsv-ok{padding:28px 20px 6px;text-align:center}.lcsv-ok .ck{width:82px;height:82px;margin:0 auto 14px;border-radius:50%;background:linear-gradient(135deg,#22c55e,#15803d);display:flex;align-items:center;justify-content:center;animation:lcsvPop .5s ease both;box-shadow:0 14px 26px -12px rgba(21,128,61,.7)}' +
      '.lcsv-ok .ck path{stroke-dasharray:40;stroke-dashoffset:40;animation:lcsvDraw .45s .3s ease forwards}.lcsv-ok b{display:block;font-size:20px}.lcsv-ok p{margin:8px 0 0;font-size:14.5px;color:#4b5563;line-height:1.5}';
    document.head.appendChild(s);
  }
  var LOCK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  function sentAt(id) { return D && D.sent && D.sent[String(id)]; }
  function section() {
    var sec = document.createElement('section'); sec.id = ID; sec.className = 'lcsv'; sec.setAttribute('aria-label', 'हमारी सेवाएँ');
    sec.innerHTML = '<div class="lcsv-hd"><div class="tt"><span class="lcsv-tag">SpyWell InfoTech</span><b>हमारी सेवाएँ</b><small>आपके बिज़नेस के लिए और भी बहुत कुछ, एक टैप में पूछें</small></div></div><div class="lcsv-gr"></div>' +
      '<div class="lcsv-ft">' + LOCK + '<span>पूछताछ सिर्फ़ LiveCard टीम को जाती है, आपकी जानकारी कहीं और नहीं जाती।</span></div>';
    var gr = sec.querySelector('.lcsv-gr');
    D.services.forEach(function (sv, i) {
      var t = TONE[sv.tone] || TONE.red, b = document.createElement('button'); b.type = 'button'; b.className = 'lcsv-t';
      b.style.cssText = '--c:' + t[1] + ';--bg:' + t[2] + ';--sh:' + t[0] + ';animation-delay:' + (0.06 * i) + 's';
      var done = !!sentAt(sv.id);
      b.innerHTML = '<span class="ic" style="background:linear-gradient(135deg,' + t[0] + ',' + t[1] + ')">' + icon(sv.icon, 23, '#fff') + '</span><span class="nm">' + esc(sv.title) + '</span>' +
        (sv.sub ? '<span class="sb">' + esc(sv.sub) + '</span>' : '<span class="sb"></span>') + '<span class="go' + (done ? ' ok' : '') + '">' + (done ? '✓ पूछताछ भेजी' : 'पूछें ›') + '</span>';
      b.onclick = function () { sheet(sv); };
      gr.appendChild(b);
    });
    return sec;
  }
  function anchor() {
    var ref = document.getElementById('c-ref'); if (ref && ref.parentNode) return ref;
    var pts = document.getElementById('h-pts'); if (pts && pts.parentNode) return pts;
    var g = document.querySelector('.app .w .g'); if (g && g.parentNode) return g;
    return null;
  }
  var RID = 'lc-svc-row';
  function row() {
    var b = document.createElement('button'); b.type = 'button'; b.id = RID; b.className = 'lcsv-row';
    var names = D.services.map(function (x) { return x.title; }).slice(0, 4).join(' · ');
    b.innerHTML = '<span class="ic">' + icon('spark', 20, '#fff') + '</span><span class="tx"><b>हमारी सेवाएँ</b><small>' + esc(names) + '</small></span><span class="nw">' + D.services.length + ' सेवाएँ</span><span class="ar">›</span>';
    b.onclick = function () { list(); };
    return b;
  }
  function draw() {
    var old = document.getElementById(ID); if (old) old.remove();
    var oldR = document.getElementById(RID); if (oldR) oldR.remove();
    if (!D || !D.services || !D.services.length) return;
    css();
    var mp = document.getElementById('v-prof');
    if (mp) { // Menu tab: one compact row after the shop buttons
      var af = document.getElementById('pf-shop') || document.getElementById('pf-qr') || document.getElementById('pf-btns');
      var r = row(); if (af && af.parentNode === mp) mp.insertBefore(r, af.nextSibling); else mp.insertBefore(r, mp.firstChild); return;
    }
    var at = anchor(); if (!at) return;
    var r2 = row(); r2.style.margin = '12px 0'; at.parentNode.insertBefore(r2, at.nextSibling);
  }
  // compact list of all services (bottom sheet); a tap opens that service's enquiry sheet
  function list() {
    if (document.querySelector('.lcsv-ov')) return;
    css();
    var ov = document.createElement('div'); ov.className = 'lcsv-ov';
    ov.innerHTML = '<div class="lcsv-sh" role="dialog" aria-modal="true" aria-label="हमारी सेवाएँ" style="--sh:#d4141c">' +
      '<div class="hd" style="background:linear-gradient(135deg,#d4141c,#7a0a10);padding:18px 18px 14px"><button class="x" type="button" aria-label="बंद करें">×</button><b>हमारी सेवाएँ</b><small>SpyWell InfoTech · आपके बिज़नेस के लिए और भी बहुत कुछ, एक टैप में पूछें</small></div>' +
      '<div class="lcsv-li"></div><div class="lcsv-pv" style="margin-top:4px">' + LOCK + '<span>पूछताछ सिर्फ़ LiveCard टीम को जाती है, आपकी जानकारी कहीं और नहीं जाती।</span></div></div>';
    var sh = ov.firstChild, li = sh.querySelector('.lcsv-li');
    D.services.forEach(function (sv, i) {
      var t = TONE[sv.tone] || TONE.red, done = !!sentAt(sv.id), b = document.createElement('button'); b.type = 'button'; b.className = 'lcsv-it';
      b.style.cssText = '--c:' + t[1] + ';--bg:' + t[2] + ';animation-delay:' + (0.04 * i) + 's';
      b.innerHTML = '<span class="ic" style="background:linear-gradient(135deg,' + t[0] + ',' + t[1] + ')">' + icon(sv.icon, 21, '#fff') + '</span><span class="tx"><span class="nm">' + esc(sv.title) + '</span>' +
        (sv.sub ? '<span class="sb">' + esc(sv.sub) + '</span>' : '') + '</span><span class="go' + (done ? ' ok' : '') + '">' + (done ? '✓ भेजी' : 'पूछें ›') + '</span>';
      b.onclick = function () { close(); setTimeout(function () { sheet(sv); }, 420); };
      li.appendChild(b);
    });
    var pushed = false; try { history.pushState({ lcsv: 1 }, ''); pushed = true; } catch (e) { }
    window.__lcBackHooks = window.__lcBackHooks || []; var hook = function () { return ov.isConnected; }; window.__lcBackHooks.push(hook);
    function onPop() { if (!ov.isConnected) return; pushed = false; close(); }
    window.addEventListener('popstate', onPop);
    function close() {
      if (!ov.isConnected) return; ov.remove(); document.documentElement.style.overflow = ''; window.removeEventListener('popstate', onPop);
      var i = window.__lcBackHooks.indexOf(hook); if (i >= 0) window.__lcBackHooks.splice(i, 1);
      if (pushed) { pushed = false; try { if (history.state && history.state.lcsv) { window.__lcBackIgnore = true; history.back(); setTimeout(function () { window.__lcBackIgnore = false; }, 400); } } catch (e) { } }
    }
    ov.onclick = function (e) { if (e.target === ov) close(); };
    sh.querySelector('.x').onclick = close;
    document.body.appendChild(ov); document.documentElement.style.overflow = 'hidden';
  }

  function sheet(sv) {
    if (document.querySelector('.lcsv-ov')) return;
    css();
    var t = TONE[sv.tone] || TONE.red, me = (D && D.me) || {};
    var ov = document.createElement('div'); ov.className = 'lcsv-ov';
    var rows = [['नाम', me.name], ['बिज़नेस', me.business], ['मोबाइल', me.mobile], ['शहर', me.city], ['LiveCard ID', me.lc_id]].filter(function (r) { return r[1]; });
    var was = sentAt(sv.id);
    ov.innerHTML = '<div class="lcsv-sh" role="dialog" aria-modal="true" aria-label="' + esc(sv.title) + '" style="--sh:' + t[0] + '">' +
      '<div class="hd" style="background:linear-gradient(135deg,' + t[0] + ',' + t[1] + ')"><button class="x" type="button" aria-label="बंद करें">×</button><div class="ic">' + icon(sv.icon, 32, '#fff') + '</div><b>' + esc(sv.title) + '</b>' + (sv.sub ? '<small>' + esc(sv.sub) + '</small>' : '') + '</div>' +
      '<div class="bd"><div class="lb">आपकी यह जानकारी साथ जाएगी</div><div class="lcsv-me">' +
      (rows.length ? rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') : '<div><b>आपके LiveCard खाते की जानकारी</b></div>') + '</div>' +
      '<textarea maxlength="500" placeholder="कुछ बताना चाहें? जैसे: बिज़नेस का काम, बजट, कब तक चाहिए (ज़रूरी नहीं)"></textarea></div>' +
      '<div class="lcsv-er" hidden></div>' +
      '<button class="lcsv-bt" type="button" style="background:linear-gradient(135deg,' + t[0] + ',' + t[1] + ')"><span>' + (was ? 'फिर से पूछताछ भेजें' : 'पूछताछ भेजें') + '</span></button>' +
      '<div class="lcsv-pv">' + LOCK + '<span>हमारी टीम आपको कॉल या WhatsApp करेगी</span></div></div>';
    var sh = ov.firstChild, bt = sh.querySelector('.lcsv-bt'), er = sh.querySelector('.lcsv-er'), ta = sh.querySelector('textarea');
    var pushed = false; try { history.pushState({ lcsv: 1 }, ''); pushed = true; } catch (e) { }
    window.__lcBackHooks = window.__lcBackHooks || []; var hook = function () { return ov.isConnected; }; window.__lcBackHooks.push(hook);
    function onPop() { if (!ov.isConnected) return; pushed = false; close(); }
    window.addEventListener('popstate', onPop);
    function close() {
      if (!ov.isConnected) return; ov.remove(); document.documentElement.style.overflow = ''; window.removeEventListener('popstate', onPop);
      var i = window.__lcBackHooks.indexOf(hook); if (i >= 0) window.__lcBackHooks.splice(i, 1);
      if (pushed) { pushed = false; try { if (history.state && history.state.lcsv) { window.__lcBackIgnore = true; history.back(); setTimeout(function () { window.__lcBackIgnore = false; }, 800); } } catch (e) { } }
    }
    ov.onclick = function (e) { if (e.target === ov) close(); };
    sh.querySelector('.x').onclick = close;
    bt.onclick = async function () {
      er.hidden = true; bt.disabled = true; bt.innerHTML = '<span class="sp"></span><span>भेज रहे हैं…</span>';
      var r = null;
      if (DEMO) { await new Promise(function (ok) { setTimeout(ok, 700); }); r = { data: { ok: true, id: 0 } }; }
      else { try { r = await SB.rpc('lc_svc_enquire', { p_service: sv.id, p_note: ta.value.trim() || null }); } catch (e) { r = { error: e }; } }
      var d = r && r.data;
      if (!d || !d.ok) {
        bt.disabled = false; bt.innerHTML = '<span>पूछताछ भेजें</span>'; er.hidden = false;
        er.textContent = d && d.error === 'limit' ? 'आज की पूछताछ पूरी हो गई। कल फिर भेजें या WhatsApp पर बात करें।' : d && d.error === 'login' ? 'पहले लॉगिन करें।' : 'पूछताछ नहीं गई। इंटरनेट देखकर दोबारा भेजें।';
        return;
      }
      D.sent = D.sent || {}; D.sent[String(sv.id)] = new Date().toISOString(); draw();
      sh.innerHTML = '<div class="lcsv-ok"><div class="ck"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
        '<b>पूछताछ मिल गई!</b><p>' + esc(sv.title) + ' के लिए हमारी टीम जल्द ही ' + (me.mobile ? 'आपके नंबर ' + esc(me.mobile) + ' पर ' : '') + 'कॉल या WhatsApp करेगी।</p></div>' +
        '<button class="lcsv-bt" type="button" style="--sh:#15803d;background:linear-gradient(135deg,#22c55e,#15803d)"><span>ठीक है</span></button>';
      sh.querySelector('.lcsv-bt').onclick = close;
    };
    document.body.appendChild(ov); document.documentElement.style.overflow = 'hidden';
  }

  function lib() { return new Promise(function (ok) { if (window.supabase) return ok(); var n = 0, t = setInterval(function () { if (window.supabase || ++n > 40) { clearInterval(t); ok(); } }, 250); }); }
  async function load() {
    if (DEMO) {
      D = { ok: true, me: { name: 'रमेश कुमार', business: 'कुमार इलेक्ट्रॉनिक्स', mobile: '9876543210', city: 'सहारनपुर', lc_id: 'LC0001234' }, sent: { '2': '2026-12-26' }, services: [
        { id: 1, title: 'बिज़नेस वेबसाइट बनवाएँ', sub: 'अपना डोमेन, मोबाइल पर सुंदर, Google पर दिखे', icon: 'globe', tone: 'red' },
        { id: 2, title: 'बिलिंग और बिज़नेस सॉफ़्टवेयर', sub: 'बिल, स्टॉक, उधार और हिसाब एक जगह', icon: 'receipt', tone: 'blue' },
        { id: 3, title: 'अपना मोबाइल ऐप बनवाएँ', sub: 'आपके बिज़नेस के नाम से Android ऐप', icon: 'phone', tone: 'violet' },
        { id: 4, title: 'डिजिटल शादी / फ़ंक्शन कार्ड', sub: 'फ़ोटो, वीडियो और लोकेशन वाला निमंत्रण', icon: 'invite', tone: 'rose' },
        { id: 5, title: 'कुछ और बनवाना है?', sub: 'बताइए, हम सही हल बताएँगे', icon: 'spark', tone: 'amber' }] };
      return;
    }
    try { var r = await SB.rpc('lc_svc_list'); if (!r.error && r.data && r.data.ok) D = r.data; } catch (e) { }
  }
  lib().then(async function () {
    if (!DEMO) {
      if (!window.supabase) return;
      SB = window.__lcRsSb || (window.__lcRsSb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'spywell-studio-auth', detectSessionInUrl: false } }));
      var s = await SB.auth.getSession(); if (!(s && s.data && s.data.session)) return;
    }
    await load(); if (!D) return;
    draw();
    var tm = 0; new MutationObserver(function () { if (tm || document.getElementById(RID)) return; tm = setTimeout(function () { tm = 0; if (!document.getElementById(RID)) draw(); }, 250); }).observe(document.body, { childList: true, subtree: true });
  });
  window.LCSvc.list = function () { if (D) list(); };
  window.LCSvc.open = function (id) { if (!D) return; var sv = (D.services || []).filter(function (x) { return x.id === id; })[0]; if (sv) sheet(sv); };
})();
