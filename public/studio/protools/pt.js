/* LiveCard प्रो टूल (28 Dec 2026, John: "Koi bhi technique jo abhi Apps me chalti hai vo hamare system se missing nahi honi chahiye").
   Made on the phone from the user's own visiting card, nothing goes to the server:
   1) email signature (rich HTML + plain text for the phone Gmail app)
   2) video-call background 1920x1080 (Meet / Zoom / Teams) with the card QR
   3) lock-screen QR wallpaper 1080x2340 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NV = window.ViNative || null;
  var C = null, CARDS = [], IMG = { photo: null, logo: null, brand: null }, ST = { sig: 0, bg: 0, wp: 0 }, TAB = 'sig';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clip(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n || 80); }
  function mob(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length > 10) d = d.slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : ''; }
  function fmtMob(d) { return d ? '+91 ' + d.slice(0, 5) + ' ' + d.slice(5) : ''; }
  function okUrl(u) { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { var x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.indexOf('.') > 0 ? x.href : ''; } catch (e) { return ''; } }
  function short(u) { return String(u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, ''); }
  function img(src) { return new Promise(function (res) { if (!src) return res(null); var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  function hit(k) { try { if (window.gtag) gtag('event', 'cta_click', { cta: 'protools_' + k }); } catch (e) { } }

  /* ---------- card data ---------- */
  function toCard(d) {
    var f = (d.content_json && d.content_json.fields) || {}, im = (d.content_json && d.content_json.images) || {};
    var slug = String(d.slug || '').replace(/^lc(?=\d{6,7}$)/i, 'LC');
    var pub = d.status === 'published' && slug;
    var m = mob(f.mobile), w = mob(f.whatsapp) || m;
    return {
      id: d.id, name: clip(f.name, 50), biz: clip(f.business || f.company, 60), des: clip(f.designation, 50),
      mob: m, wa: w, email: clip(f.email, 100), web: okUrl(f.website), city: clip(f.city, 40),
      link: pub ? 'https://livecard.in/v/' + slug : '', slug: pub ? slug : '',
      photo: /^https:\/\//.test((im.photo && im.photo.url) || '') ? im.photo.url : '',
      logo: /^https:\/\//.test((im.logo && im.logo.url) || '') ? im.logo.url : ''
    };
  }
  async function pick(i) {
    C = CARDS[i] || CARDS[0];
    $('warn').hidden = !!C.link;
    IMG.photo = await img(C.photo); IMG.logo = await img(C.logo); await loadO(C);
    draw();
  }

  /* ---------- 1) email signature ---------- */
  function sigHtml(s) {
    var red = '#d4141c', ink = '#1f1f27', mut = '#5f5f6b', F = 'font-family:Arial,Helvetica,sans-serif;';
    var pic = C.photo || C.logo;
    var lines = [];
    if (C.mob) lines.push('<a href="tel:+91' + C.mob + '" style="color:' + ink + ';text-decoration:none">' + esc(fmtMob(C.mob)) + '</a>');
    if (C.email) lines.push('<a href="mailto:' + esc(C.email) + '" style="color:' + ink + ';text-decoration:none">' + esc(C.email) + '</a>');
    if (C.web) lines.push('<a href="' + esc(C.web) + '" style="color:' + ink + ';text-decoration:none">' + esc(short(C.web)) + '</a>');
    var sub = [C.des, C.biz].filter(Boolean).map(esc).join(' &middot; ');
    var btnCard = C.link ? '<a href="' + esc(C.link) + '" style="display:inline-block;padding:6px 12px;border-radius:6px;background:' + red + ';color:#ffffff;font-weight:bold;font-size:12px;text-decoration:none;' + F + '">मेरा डिजिटल कार्ड</a>' : '';
    var btnWa = C.wa ? '<a href="https://wa.me/91' + C.wa + '" style="display:inline-block;padding:5px 11px;border-radius:6px;border:1px solid #25d366;color:#128c4a;font-weight:bold;font-size:12px;text-decoration:none;' + F + '">WhatsApp</a>' : '';
    var btns = [btnCard, btnWa].filter(Boolean).join('&nbsp;&nbsp;');
    var foot = '<div style="margin-top:8px;font-size:10.5px;color:#9a9aa5;' + F + '">LiveCard डिजिटल कार्ड &middot; <a href="https://livecard.in" style="color:#9a9aa5;text-decoration:none">livecard.in</a></div>';
    if (s === 2) {
      return '<div style="' + F + 'font-size:13px;color:' + ink + ';line-height:1.55"><b style="font-size:15px">' + esc(C.name) + '</b>' + (sub ? '<br><span style="color:' + mut + '">' + sub + '</span>' : '') +
        (lines.length ? '<br>' + lines.join(' &nbsp;|&nbsp; ') : '') + (btns ? '<div style="margin-top:7px">' + btns + '</div>' : '') + foot + '</div>';
    }
    if (s === 1) {
      return '<table cellpadding="0" cellspacing="0" border="0" style="' + F + 'font-size:13px;color:' + ink + ';line-height:1.5;border-collapse:collapse"><tr><td style="padding:0 0 8px 0;border-bottom:2px solid ' + red + '">' +
        (pic ? '<img src="' + esc(pic) + '" width="44" height="44" alt="" style="width:44px;height:44px;border-radius:22px;vertical-align:middle;margin-right:10px">' : '') +
        '<span style="vertical-align:middle;display:inline-block"><b style="font-size:16px;color:' + ink + '">' + esc(C.name) + '</b>' + (sub ? '<br><span style="color:' + red + ';font-weight:bold;font-size:12px">' + sub + '</span>' : '') + '</span></td></tr>' +
        '<tr><td style="padding-top:8px;color:' + mut + '">' + lines.join('<br>') + (btns ? '<div style="margin-top:8px">' + btns + '</div>' : '') + foot + '</td></tr></table>';
    }
    return '<table cellpadding="0" cellspacing="0" border="0" style="' + F + 'font-size:13px;color:' + ink + ';line-height:1.5;border-collapse:collapse"><tr>' +
      (pic ? '<td valign="top" style="padding-right:14px"><img src="' + esc(pic) + '" width="78" height="78" alt="" style="width:78px;height:78px;border-radius:39px;display:block"></td>' : '') +
      '<td valign="top" style="border-left:3px solid ' + red + ';padding-left:14px"><b style="font-size:17px;color:' + ink + '">' + esc(C.name) + '</b>' +
      (sub ? '<br><span style="color:' + mut + '">' + sub + '</span>' : '') +
      (lines.length ? '<div style="margin-top:6px">' + lines.join('<br>') + '</div>' : '') +
      (btns ? '<div style="margin-top:9px">' + btns + '</div>' : '') + foot + '</td></tr></table>';
  }
  function sigText() {
    var t = [C.name];
    var sub = [C.des, C.biz].filter(Boolean).join(', '); if (sub) t.push(sub);
    if (C.mob) t.push('मोबाइल: ' + fmtMob(C.mob));
    if (C.email) t.push('ईमेल: ' + C.email);
    if (C.web) t.push(short(C.web));
    if (C.link) t.push('मेरा डिजिटल कार्ड: ' + C.link);
    return t.join('\n');
  }
  function drawSig() { $('sig-prev').innerHTML = sigHtml(ST.sig); }
  function say(id, t, bad) { var m = $(id); m.className = 'msg' + (bad ? ' err' : ''); m.textContent = t; clearTimeout(m._t); m._t = setTimeout(function () { m.textContent = ''; }, 6000); }
  async function copyRich() {
    var html = sigHtml(ST.sig);
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([sigText()], { type: 'text/plain' }) })]);
        return true;
      }
    } catch (e) { }
    try {
      var n = $('sig-prev'), r = document.createRange(); r.selectNodeContents(n);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      var ok = document.execCommand('copy'); s.removeAllRanges(); return ok;
    } catch (e) { return false; }
  }
  async function copyText(t) {
    try { if (navigator.clipboard) { await navigator.clipboard.writeText(t); return true; } } catch (e) { }
    try { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove(); return ok; } catch (e) { return false; }
  }

  /* ---------- canvas helpers ---------- */
  function rr(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }
  function fitText(x, t, max, size, weight) { var s = size; do { x.font = weight + ' ' + s + 'px Hind, sans-serif'; if (x.measureText(t).width <= max) break; s -= 2; } while (s > 18); return s; }
  function circleImg(x, im, cx, cy, r, ring) {
    if (!im) return; x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath(); x.clip();
    var s = Math.max(2 * r / im.width, 2 * r / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, cx - w / 2, cy - h / 2, w, h); x.restore();
    if (ring) { x.beginPath(); x.arc(cx, cy, r + 5, 0, Math.PI * 2); x.lineWidth = 8; x.strokeStyle = ring; x.stroke(); }
  }
  function containImg(x, im, X, Y, W, H) { if (!im) return; var s = Math.min(W / im.width, H / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, X + (W - w) / 2, Y + (H - h) / 2, w, h); }
  /* 28 Dec 2026: the QR carries the card's original LiveCard code (?o=w wallpaper, b call background, g widget) so scans count in insights; the text stays the plain link */
  function qrUrl(l) { var o = C && C.o && C.o[l]; return C.link ? C.link + (o && /^[a-z][0-9a-f]{8}$/.test(o) ? '?o=' + o : '') : 'https://livecard.in'; }
  async function loadO(c) { if (!c || !c.id || !c.link || c.o || !window.__sb) return; c.o = {}; try { var r = await Promise.all(['w', 'b', 'g'].map(function (l) { return window.__sb.rpc('lc_qr_code', { p_id: c.id, p_src: l }); })); ['w', 'b', 'g'].forEach(function (l, i) { var v = r[i] && r[i].data; if (typeof v === 'string') c.o[l] = v; }); } catch (e) { } }
  function qrCanvas(px, l) { var c = document.createElement('canvas'); window.StudioQR.draw(c, qrUrl(l || 'w'), px, 'H'); return c; }
  function qrBox(x, X, Y, S, label, dark, l) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 12; x.fillStyle = '#fff'; rr(x, X, Y, S, S + (label ? 70 : 0), 34); x.fill(); x.restore();
    var q = qrCanvas(S, l), pad = Math.round(S * 0.06); x.imageSmoothingEnabled = false; x.drawImage(q, X + pad, Y + pad, S - 2 * pad, S - 2 * pad); x.imageSmoothingEnabled = true;
    if (IMG.brand) { var b = Math.round(S * 0.17), bx = X + (S - b) / 2, by = Y + (S - b) / 2; x.fillStyle = '#fff'; rr(x, bx - 8, by - 8, b + 16, b + 16, 18); x.fill(); containImg(x, IMG.brand, bx, by, b, b); }
    if (label) { x.fillStyle = dark || '#1f1f27'; x.textAlign = 'center'; x.font = '700 ' + Math.round(S * 0.085) + 'px Hind, sans-serif'; x.fillText(label, X + S / 2, Y + S + 38); }
  }

  /* ---------- 2) video-call background ---------- */
  var BG = [
    { a: '#f7f5f2', b: '#e9e4dd', ink: '#1d1d26', mut: '#5f5f6b', acc: '#d4141c', line: 'rgba(212,20,28,.9)' },
    { a: '#0f2347', b: '#071328', ink: '#ffffff', mut: 'rgba(255,255,255,.78)', acc: '#e8c06a', line: '#e8c06a' },
    { a: '#c8121a', b: '#5e060c', ink: '#ffffff', mut: 'rgba(255,255,255,.85)', acc: '#ffffff', line: '#ffd7d9' },
    { a: '#1b1712', b: '#0c0a07', ink: '#f6e7c1', mut: 'rgba(246,231,193,.75)', acc: '#d9a93f', line: '#d9a93f' }
  ];
  function drawBg() {
    var cv = $('bg-cv'), x = cv.getContext('2d'), W = 1920, H = 1080, T = BG[ST.bg];
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, T.a); g.addColorStop(1, T.b); x.fillStyle = g; x.fillRect(0, 0, W, H);
    /* soft shapes far from the centre, where the person sits */
    x.save(); x.globalAlpha = ST.bg === 0 ? 0.07 : 0.1; x.fillStyle = T.acc;
    x.beginPath(); x.arc(W + 60, -80, 520, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(-120, H + 140, 460, 0, Math.PI * 2); x.fill(); x.restore();
    x.save(); x.globalAlpha = ST.bg === 0 ? 0.5 : 0.25; x.strokeStyle = T.line; x.lineWidth = 2;
    for (var i = 0; i < 4; i++) { x.beginPath(); x.arc(W + 60, -80, 600 + i * 46, 0, Math.PI * 2); x.stroke(); } x.restore();
    /* top left: logo + business */
    var lx = 90, ly = 86;
    if (IMG.logo) { x.save(); x.fillStyle = '#fff'; rr(x, lx, ly, 120, 120, 26); x.fill(); x.restore(); containImg(x, IMG.logo, lx + 12, ly + 12, 96, 96); lx += 150; }
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    if (C.biz) { x.fillStyle = T.ink; fitText(x, C.biz, 640, 46, 700); x.fillText(C.biz, lx, ly + (IMG.logo ? 70 : 44)); }
    if (C.city) { x.fillStyle = T.mut; x.font = '500 28px Hind, sans-serif'; x.fillText(C.city, lx, ly + (IMG.logo ? 112 : 86)); }
    /* right column: name block + QR */
    var R = W - 90; x.textAlign = 'right';
    x.fillStyle = T.ink; var ns = fitText(x, C.name, 640, 72, 700); x.fillText(C.name, R, 160);
    x.fillStyle = T.acc; x.fillRect(R - 120, 186, 120, 6);
    var y = 248; x.fillStyle = T.mut; x.font = '500 34px Hind, sans-serif';
    if (C.des) { fitText(x, C.des, 640, 36, 500); x.fillText(C.des, R, y); y += 50; }
    x.font = '700 34px Hind, sans-serif'; x.fillStyle = T.ink;
    if (C.mob) { x.fillText(fmtMob(C.mob), R, y); y += 50; }
    x.font = '500 30px Hind, sans-serif'; x.fillStyle = T.mut;
    if (C.email) { fitText(x, C.email, 640, 30, 500); x.fillText(C.email, R, y); y += 46; }
    var S = 300; qrBox(x, R - S, H - S - 70 - 120, S, 'स्कैन करें · मेरा कार्ड', '#1f1f27', 'b');
    x.fillStyle = T.mut; x.font = '500 26px Hind, sans-serif'; x.textAlign = 'right';
    if (C.link) x.fillText(short(C.link), R, H - 80);
    void ns;
  }

  /* ---------- 3) lock-screen QR wallpaper ---------- */
  var WP = [
    { a: '#e2242c', b: '#5e060c', ink: '#ffffff', mut: 'rgba(255,255,255,.85)', acc: '#ffd28a' },
    { a: '#1e3a8a', b: '#0b1230', ink: '#ffffff', mut: 'rgba(255,255,255,.8)', acc: '#93c5fd' },
    { a: '#2a2218', b: '#0a0806', ink: '#f6e7c1', mut: 'rgba(246,231,193,.78)', acc: '#d9a93f' },
    { a: '#fbf7f2', b: '#efe6db', ink: '#1d1d26', mut: '#5f5f6b', acc: '#d4141c' }
  ];
  function drawWp() {
    var cv = $('wp-cv'), x = cv.getContext('2d'), W = 1080, H = 2340, T = WP[ST.wp];
    var g = x.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, T.a); g.addColorStop(1, T.b); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.globalAlpha = 0.12; x.fillStyle = T.acc; x.beginPath(); x.arc(W * 0.85, H * 0.18, 380, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(W * 0.1, H * 0.92, 300, 0, Math.PI * 2); x.fill(); x.restore();
    /* top ~40% is left clear for the clock and notifications */
    var top = 1000;
    if (IMG.photo || IMG.logo) { circleImg(x, IMG.photo || IMG.logo, W / 2, top, 96, T.acc); top += 150; } else top += 40;
    x.textAlign = 'center'; x.fillStyle = T.ink; fitText(x, C.name, W - 160, 70, 700); x.fillText(C.name, W / 2, top + 20);
    var sub = [C.des, C.biz].filter(Boolean).join(' · ');
    if (sub) { x.fillStyle = T.mut; fitText(x, sub, W - 160, 38, 500); x.fillText(sub, W / 2, top + 76); }
    var S = 560, qy = top + 130; qrBox(x, (W - S) / 2, qy, S, 'स्कैन करें, मेरा कार्ड सेव करें', '#1f1f27', 'w');
    x.fillStyle = T.mut; x.font = '500 32px Hind, sans-serif'; x.textAlign = 'center';
    if (C.mob) x.fillText(fmtMob(C.mob), W / 2, qy + S + 150);
    if (IMG.brand) { var b = 56; containImg(x, IMG.brand, W / 2 - 110, H - 150, b, b); x.textAlign = 'left'; x.fillStyle = T.mut; x.font = '700 32px Hind, sans-serif'; x.fillText('LiveCard', W / 2 - 40, H - 110); }
  }

  /* ---------- saving ---------- */
  function b64(cv) { return cv.toDataURL('image/png').split(',')[1]; }
  async function saveCanvas(cv, name, mid) {
    try {
      if (NV && NV.saveFile) {
        var u = NV.saveFile(b64(cv), name, 'image/png');
        if (u) { say(mid, 'सेव हो गया: फ़ोन की Download / LiveCard फ़ोल्डर में'); return; }
      }
    } catch (e) { }
    try {
      var blob = await new Promise(function (r) { cv.toBlob(r, 'image/png'); });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      say(mid, 'फ़ोटो सेव हो गई');
    } catch (e) { say(mid, 'सेव नहीं हुआ, दोबारा कोशिश करें', true); }
  }


  /* ---------- 4) Google Wallet pass (lc-gwallet; shown when the admin has switched it on) ---------- */
  var GW = 'off', ADM = false;
  async function gwInit(sb) {
    try {
      if (window.__PT_MOCK_GW) { GW = window.__PT_MOCK_GW; ADM = true; }
      else { var r = await sb.rpc('lc_gw_pub'); GW = (r && r.data && r.data.mode) || 'off'; if (GW === 'test') { var a = await sb.rpc('studio_is_admin'); ADM = a && a.data === true; } }
    } catch (e) { GW = 'off'; }
    gwShow();
  }
  function gwShow() { var on = GW === 'all' || (GW === 'test' && ADM); $('gw').classList.toggle('on', on); if (on && GW === 'test') $('gw-m').textContent = 'अभी सिर्फ़ एडमिन टेस्ट'; }
  async function gwGo() {
    var m = $('gw-m'), b = $('gw-b');
    if (!C.link) { m.style.color = '#b00020'; m.textContent = 'पहले कार्ड लाइव करें'; return; }
    b.disabled = true; m.style.color = ''; m.textContent = 'तैयार हो रहा है…'; hit('gw');
    try {
      var url = '';
      if (window.__PT_MOCK_GW) url = 'https://pay.google.com/gp/v/save/MOCK';
      else {
        var ss = await window.__sb.auth.getSession(), t = ss.data.session.access_token;
        var r = await fetch('https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-gwallet', { method: 'POST', headers: { 'content-type': 'application/json', apikey: 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', authorization: 'Bearer ' + t }, body: JSON.stringify({ action: 'link', design_id: C.id }) });
        var j = await r.json(); url = j && j.url || '';
        if (!url) throw new Error((j && j.error) || 'x');
      }
      m.textContent = 'Google Wallet खुल रहा है, वहाँ "Save" दबाएँ';
      window.__gwLast = url;
      if (NV && NV.openAuth) NV.openAuth(url); else if (!window.__PT_MOCK_GW) location.href = url;
    } catch (e) { m.style.color = '#b00020'; m.textContent = String(e.message) === 'notlive' ? 'पहले कार्ड लाइव करें' : 'अभी नहीं हो पाया, थोड़ी देर बाद फिर कोशिश करें'; }
    b.disabled = false;
  }

  /* ---------- 5) home-screen QR widget (LiveCard app 28 Dec 2026+: ViNative.setWidget / pinWidget) ---------- */
  function wdOk() { try { return !!(NV && NV.setWidget); } catch (e) { return false; } }
  function wdPic() {
    var S = 600, c = document.createElement('canvas'); c.width = S; c.height = S; var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
    var q = qrCanvas(S, 'g'); x.imageSmoothingEnabled = false; x.drawImage(q, 0, 0, S, S); x.imageSmoothingEnabled = true;
    if (IMG.brand) { var b = 96, bx = (S - b) / 2; x.fillStyle = '#fff'; rr(x, bx - 10, bx - 10, b + 20, b + 20, 18); x.fill(); containImg(x, IMG.brand, bx, bx, b, b); }
    return c.toDataURL('image/png').split(',')[1];
  }
  function wdRefresh() { try { if (wdOk() && C && C.link && NV.widgetCount && NV.widgetCount() > 0) NV.setWidget(wdPic(), C.name, C.link); } catch (e) { } }
  function wdGo() {
    var m = $('wd-m'); m.style.color = '';
    if (!C.link) { m.style.color = '#b00020'; m.textContent = 'पहले कार्ड लाइव करें'; return; }
    hit('widget');
    var ok = false; try { ok = NV.setWidget(wdPic(), C.name, C.link); } catch (e) { }
    if (!ok) { m.style.color = '#b00020'; m.textContent = 'अभी नहीं हो पाया, ऐप अपडेट करके फिर कोशिश करें'; return; }
    var pin = false; try { pin = NV.pinWidget && NV.pinWidget(); } catch (e) { }
    m.textContent = pin ? 'फ़ोन पूछेगा, "जोड़ें / Add" दबाएँ' : 'होम स्क्रीन पर खाली जगह दबाकर रखें → विजेट → LiveCard QR';
  }
  /* ---------- UI ---------- */
  function draw() { drawSig(); if (TAB === 'bg') drawBg(); if (TAB === 'wp') drawWp(); }
  function chips(id, key, fn) { var w = $(id); w.addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; ST[key] = +b.getAttribute('data-s'); [].forEach.call(w.children, function (c) { c.classList.toggle('on', c === b); }); fn(); hit(key + ST[key]); }); }
  function setTab(t) {
    TAB = t; [].forEach.call(document.querySelectorAll('.tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    ['sig', 'bg', 'wp'].forEach(function (k) { $('t-' + k).hidden = k !== t; }); draw(); hit('tab_' + t);
    try { history.replaceState(null, '', location.pathname + '?t=' + t); } catch (e) { }
  }
  function wire() {
    [].forEach.call(document.querySelectorAll('.tab'), function (b) { b.onclick = function () { setTab(b.getAttribute('data-t')); }; });
    chips('sig-st', 'sig', drawSig); chips('bg-st', 'bg', drawBg); chips('wp-st', 'wp', drawWp);
    $('sig-copy').onclick = async function () { var ok = await copyRich(); say('sig-m', ok ? 'कॉपी हो गया। अब Gmail की सिग्नेचर में पेस्ट करें।' : 'कॉपी नहीं हुआ। ऊपर सिग्नेचर को दबाकर रखें और कॉपी करें।', !ok); hit('sig_copy'); };
    $('sig-html').onclick = async function () { var ok = await copyText(sigHtml(ST.sig)); say('sig-m', ok ? 'HTML कोड कॉपी हो गया' : 'कॉपी नहीं हुआ', !ok); hit('sig_html'); };
    $('sig-txt').onclick = async function () { var ok = await copyText(sigText()); say('sig-m', ok ? 'सादा सिग्नेचर कॉपी हो गया। फ़ोन के Gmail ऐप में पेस्ट करें।' : 'कॉपी नहीं हुआ', !ok); hit('sig_text'); };
    $('bg-save').onclick = function () { drawBg(); saveCanvas($('bg-cv'), 'LiveCard-call-background-' + (C.slug || 'card') + '.png', 'bg-m'); hit('bg_save'); };
    $('wp-save').onclick = function () { drawWp(); saveCanvas($('wp-cv'), 'LiveCard-QR-wallpaper-' + (C.slug || 'card') + '.png', 'wp-m'); hit('wp_save'); };
    $('pick').onchange = function () { pick(+this.value); };
    $('gw-b').onclick = gwGo;
    $('wd-b').onclick = wdGo;
  }

  async function start() {
    wire();
    try { await Promise.all([document.fonts.load('700 40px Hind'), document.fonts.load('500 40px Hind'), document.fonts.load('700 40px Hind', 'नमस्ते'), document.fonts.load('500 40px Hind', 'नमस्ते')]); } catch (e) { }
    IMG.brand = await img('/studio/livecard-mark.png');
    var sb = null, u = null;
    try { sb = window.__sb = supabase.createClient('https://rxhanrtoaplwphmwpgqg.supabase.co', 'sb_publishable_C76zU42qscFbBnfOcn5Zew_1VcRcL4d', { auth: { storageKey: 'spywell-studio-auth', detectSessionInUrl: false } }); } catch (e) { }
    if (window.__PT_MOCK) { CARDS = window.__PT_MOCK.map(toCard); }
    else {
      try { var ss = sb && await sb.auth.getSession(); u = ss && ss.data && ss.data.session && ss.data.session.user; } catch (e) { }
      $('ld').hidden = true;
      if (!u) { $('login').hidden = false; $('login').querySelector('a').onclick = function () { try { sessionStorage.setItem('lc_go', 'protools'); } catch (e) { } }; return; }
      try {
        var d = await sb.from('studio_designs').select('id,slug,status,content_json,created_at').eq('user_id', u.id).eq('product_type', 'visiting').order('created_at', { ascending: true }).limit(20);
        var L = (d.data || []).filter(function (r) { var f = r.content_json && r.content_json.fields; return f && f.name; });
        L.sort(function (a, b) { return (b.status === 'published') - (a.status === 'published'); });
        CARDS = L.map(toCard);
      } catch (e) { }
    }
    $('ld').hidden = true;
    if (!CARDS.length) { $('nocard').hidden = false; return; }
    if (CARDS.length > 1) { var p = $('pick'); p.hidden = false; p.innerHTML = CARDS.map(function (c, i) { return '<option value="' + i + '">' + esc(c.name + (c.biz ? ' · ' + c.biz : '') + (c.slug ? ' (' + c.slug + ')' : ' (ड्राफ़्ट)')) + '</option>'; }).join(''); }
    $('app').hidden = false;
    gwInit(sb);
    $('wd').classList.toggle('on', wdOk());
    var t = new URLSearchParams(location.search).get('t');
    await pick(0);
    if (t === 'bg' || t === 'wp') setTab(t);
    wdRefresh();
    window.__ptReady = true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
