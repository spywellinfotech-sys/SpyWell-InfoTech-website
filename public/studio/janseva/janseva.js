/* LiveCard – नेता जी टूल (28 Dec 2026).
   John: "जनप्रतिनिधि पैक बनाओ"; reference post: a representative's video with a name strip at the bottom (own logo, name, post, area).
   Everything is made on the user's own phone (canvas → JPG/PNG, MediaRecorder / WebCodecs → video). Nothing is uploaded.
   Party-neutral: no party symbol or colour is preset; the user adds their own logo if they want. */
(function () {
  'use strict';
  var JS = window.JS = {};
  var HF = '"Rozha One","Hind",serif', BF = '"Hind",sans-serif';
  function rr(c, x, y, w, h, r) { r = Math.min(r, h / 2, w / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function eo(p) { return 1 - Math.pow(1 - cl(p), 3); }
  function lum(hex) { var h = String(hex || '#000').replace('#', ''); var r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
  function shade(hex, k) { var h = String(hex).replace('#', ''), o = '#'; for (var i = 0; i < 3; i++) { var v = parseInt(h.slice(i * 2, i * 2 + 2), 16); v = k < 0 ? v * (1 + k) : v + (255 - v) * k; v = Math.max(0, Math.min(255, Math.round(v))); o += (v < 16 ? '0' : '') + v.toString(16); } return o; }
  function fitText(c, txt, maxW, big, small, font, wt) { var f = big; c.font = wt + ' ' + f + 'px ' + font; while (f > small && c.measureText(txt).width > maxW) { f -= 1; c.font = wt + ' ' + f + 'px ' + font; } var t = txt; if (c.measureText(t).width > maxW) { while (t.length > 3 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1); t += '…'; } return { f: f, t: t }; }
  function cover(c, im, x, y, w, h, zoom, posY) { var k = Math.max(w / im.width, h / im.height) * (zoom || 1), iw = im.width * k, ih = im.height * k; c.drawImage(im, x + (w - iw) / 2, y + (h - ih) * (posY == null ? 0.5 : posY), iw, ih); }
  function contain(c, im, x, y, w, h) { var k = Math.min(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k; c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }

  /* ---------------- name strip (lower third) ---------------- */
  JS.PRESETS = [['navy', 'गहरा नीला', '#0b2a6b', '#f5b301'], ['maroon', 'मरून', '#6b0f1a', '#e8c06a'], ['teal', 'फ़िरोज़ी', '#0f5e59', '#f2c14e'], ['black', 'काला-सुनहरा', '#141414', '#c9a227'], ['purple', 'बैंगनी', '#3b1c6b', '#f0b429'], ['white', 'सफ़ेद', '#ffffff', '#1e3a8a']];
  /* o = {org, name, post, area, logo:Image|null, c1, c2}; t = seconds since the strip appears (Infinity = fully shown) */
  JS.strip = function (c, W, H, o, t) {
    if (t == null) t = 1e9; var land = W >= H, bh = (land ? 0.088 : 0.15) * W, m = bh * 0.34, R = bh * 0.7, cx = m + R, cy = H - m - bh / 2;
    var by = H - m - bh, bx = cx, bw = W - bx - m * 0.7, c1 = o.c1 || '#0b2a6b', c2 = o.c2 || '#f5b301', light = lum(c1) > 0.6, tx = light ? '#14203d' : '#ffffff', t2 = lum(c2) > 0.55 ? '#1a1205' : '#ffffff';
    var pc = eo(t / 0.45), pb = eo((t - 0.2) / 0.6), pt = cl((t - 0.55) / 0.45);
    if (pc <= 0) return;
    c.save();
    /* main bar (wipes in from the logo) */
    if (pb > 0) {
      c.save(); c.beginPath(); c.rect(bx, by - bh, bw * pb + 2, bh * 2 + 4); c.clip();
      c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = bh * 0.25; c.shadowOffsetY = bh * 0.06;
      var g = c.createLinearGradient(bx, by, bx + bw, by); g.addColorStop(0, shade(c1, light ? -0.04 : 0.12)); g.addColorStop(1, shade(c1, light ? -0.1 : -0.18));
      c.fillStyle = g; rr(c, bx, by, bw, bh, bh * 0.22); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = c2; c.fillRect(bx + R, by + bh - bh * 0.075, bw - R - bh * 0.22, bh * 0.075);
      /* org tab above the bar */
      if (o.org) { c.font = '700 ' + Math.round(bh * 0.25) + 'px ' + BF; var of = fitText(c, o.org, bw * 0.7, Math.round(bh * 0.25), Math.round(bh * 0.17), BF, '700'), ow = c.measureText(of.t).width + bh * 0.5, oh = bh * 0.42, ox = bx + R * 0.95, oy = by - oh * 0.82;
        c.fillStyle = c2; rr(c, ox, oy, ow, oh, oh * 0.28); c.fill(); c.fillStyle = t2; c.font = '700 ' + of.f + 'px ' + BF; c.textBaseline = 'middle'; c.fillText(of.t, ox + bh * 0.25, oy + oh * 0.54); }
      /* shine */
      var sw = ((t - 1) % 6) / 1.2; if (t > 1 && sw > 0 && sw < 1) { c.save(); rr(c, bx, by, bw, bh, bh * 0.22); c.clip(); var lx = bx + (bw + bh * 2) * sw - bh, lg = c.createLinearGradient(lx - bh, 0, lx + bh, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.22)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = lg; c.fillRect(bx, by, bw, bh); c.restore(); }
      /* text */
      if (pt > 0) { c.globalAlpha = pt; c.textBaseline = 'alphabetic'; var lx0 = bx + R + bh * 0.26, mw = bw - (lx0 - bx) - bh * 0.3, sub = [o.post, o.area].filter(Boolean).join(' · ');
        var nf = fitText(c, o.name || 'आपका नाम', mw, Math.round(bh * (sub ? 0.4 : 0.46)), Math.round(bh * 0.24), BF, '700'); c.font = '700 ' + nf.f + 'px ' + BF; c.fillStyle = tx; c.fillText(nf.t, lx0 + (1 - pt) * bh * 0.3, by + (sub ? bh * 0.47 : bh * 0.62));
        if (sub) { var sf = fitText(c, sub, mw, Math.round(bh * 0.25), Math.round(bh * 0.15), BF, '500'); c.font = '500 ' + sf.f + 'px ' + BF; c.fillStyle = light ? '#3b4766' : 'rgba(255,255,255,.88)'; c.fillText(sf.t, lx0 + (1 - pt) * bh * 0.3, by + bh * 0.8); }
        c.globalAlpha = 1; }
      c.restore();
    }
    /* logo circle */
    c.save(); c.translate(cx, cy); var sc = 0.6 + 0.4 * pc; c.scale(sc, sc); c.globalAlpha = cl(pc * 1.4);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = bh * 0.22; c.fillStyle = c2; c.beginPath(); c.arc(0, 0, R, 0, 6.283); c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, R * 0.9, 0, 6.283); c.fill();
    if (o.logo) { c.save(); c.beginPath(); c.arc(0, 0, R * 0.9, 0, 6.283); c.clip(); if (o.logoFill) cover(c, o.logo, -R * 0.9, -R * 0.9, R * 1.8, R * 1.8); else contain(c, o.logo, -R * 0.74, -R * 0.74, R * 1.48, R * 1.48); c.restore(); }
    else { c.fillStyle = light ? c2 : c1; c.font = '700 ' + Math.round(R * 0.95) + 'px ' + BF; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(o.name || 'L').trim().charAt(0).toUpperCase(), 0, R * 0.08); }
    c.restore();
    c.restore();
  };

  /* ---------------- श्रद्धांजलि (tribute) ---------------- */
  JS.TRIB_DUR = 6.5; JS.TRIB_END = 1.4;
  /* o = {photo:Image|null, head, name, dates, msg, from:{name,post,photo}} */
  JS.tribute = function (c, W, H, o, t, still) {
    var s = W / 1080, tall = H / W > 1.3, D = JS.TRIB_DUR;
    var bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#30343b'); bg.addColorStop(0.55, '#1f2227'); bg.addColorStop(1, '#121417'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var vg = c.createRadialGradient(W / 2, H * 0.4, W * 0.1, W / 2, H * 0.45, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(255,240,210,.10)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    var tt = still ? 99 : t, gold = '#e7d3a1';
    /* a few slow white petals */
    for (var i = 0; i < 10; i++) { var px = ((i * 97) % 100) / 100 * W, py = (((i * 53) % 100) / 100 * H + tt * (14 + i % 4 * 5) * s) % H, rot = tt * 0.4 + i;
      c.save(); c.globalAlpha = 0.18 + (i % 3) * 0.06; c.translate(px, py); c.rotate(rot); c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(0, 0, 9 * s, 4.5 * s, 0, 0, 6.283); c.fill(); c.restore(); }
    var y = (tall ? 150 : 86) * s;
    function fade(a, b) { return still ? 1 : eo(cl((tt - a) / (b - a))); }
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    /* headline */
    var p1 = fade(0.2, 1.1); c.globalAlpha = p1; var hf = fitText(c, o.head || 'विनम्र श्रद्धांजलि', W * 0.84, Math.round((tall ? 96 : 80) * s), Math.round(40 * s), HF, '400'); c.font = '400 ' + hf.f + 'px ' + HF; c.fillStyle = gold; c.fillText(hf.t, W / 2, y + (1 - p1) * 20 * s);
    c.fillStyle = 'rgba(231,211,161,.55)'; c.fillRect(W / 2 - 120 * s, y + 30 * s, 240 * s, 2 * s); c.globalAlpha = 1;
    /* photo frame */
    var fw = W * (tall ? 0.6 : 0.4), fh = fw * 1.22, fx = (W - fw) / 2, fy = y + (tall ? 80 : 60) * s, p2 = fade(0.5, 1.6);
    c.save(); c.globalAlpha = p2; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 40 * s; c.fillStyle = '#f5efe2'; rr(c, fx - 14 * s, fy - 14 * s, fw + 28 * s, fh + 28 * s, 22 * s); c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(160,130,70,.6)'; c.lineWidth = 3 * s; rr(c, fx - 6 * s, fy - 6 * s, fw + 12 * s, fh + 12 * s, 16 * s); c.stroke();
    c.save(); rr(c, fx, fy, fw, fh, 12 * s); c.clip(); if (o.photo) { var z = 1 + 0.035 * (still ? 1 : cl(tt / D)); cover(c, o.photo, fx, fy, fw, fh, z, 0.3); c.fillStyle = 'rgba(20,20,20,.06)'; c.fillRect(fx, fy, fw, fh); } else { c.fillStyle = '#d9d3c7'; c.fillRect(fx, fy, fw, fh); c.fillStyle = '#9a9286'; c.font = '500 ' + Math.round(34 * s) + 'px ' + BF; c.fillText('फ़ोटो जोड़ें', W / 2, fy + fh / 2); }
    c.restore();
    /* white flower string along the bottom of the frame */
    var n = 13; for (var k = 0; k < n; k++) { var a = Math.PI * (0.08 + 0.84 * k / (n - 1)), gx = W / 2 + Math.cos(a) * (fw / 2 + 4 * s) * -1, gy = fy + fh - 8 * s + Math.sin(a) * 46 * s;
      c.fillStyle = k % 2 ? '#fffdf6' : '#f7f0de'; c.beginPath(); c.arc(gx, gy, 13 * s, 0, 6.283); c.fill(); c.fillStyle = '#e9c46a'; c.beginPath(); c.arc(gx, gy, 4 * s, 0, 6.283); c.fill(); }
    c.restore();
    y = fy + fh + (tall ? 110 : 84) * s;
    /* name, dates, message */
    var p3 = fade(1.2, 2.1); c.globalAlpha = p3; var nf = fitText(c, o.name || 'स्वर्गीय …', W * 0.88, Math.round((tall ? 64 : 54) * s), Math.round(32 * s), BF, '700'); c.font = '700 ' + nf.f + 'px ' + BF; c.fillStyle = '#ffffff'; c.fillText(nf.t, W / 2, y);
    if (o.dates) { y += (tall ? 52 : 44) * s; var df = fitText(c, o.dates, W * 0.8, Math.round(32 * s), Math.round(22 * s), BF, '500'); c.font = '500 ' + df.f + 'px ' + BF; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText(df.t, W / 2, y); }
    c.globalAlpha = 1;
    if (o.msg) { var p4 = fade(1.8, 2.8); c.globalAlpha = p4; y += (tall ? 64 : 50) * s; c.font = '500 ' + Math.round((tall ? 36 : 30) * s) + 'px ' + BF; c.fillStyle = 'rgba(255,255,255,.86)';
      var words = String(o.msg).split(/\s+/), line = '', L = []; words.forEach(function (w) { var tst = line ? line + ' ' + w : w; if (c.measureText(tst).width > W * 0.82 && line) { L.push(line); line = w; } else line = tst; }); if (line) L.push(line); L = L.slice(0, tall ? 3 : 2);
      L.forEach(function (ln, i) { c.fillText(ln, W / 2, y + i * (tall ? 50 : 42) * s); }); y += (L.length - 1) * (tall ? 50 : 42) * s; c.globalAlpha = 1; }
    /* diya with a soft flame */
    var dy = Math.min(y + (tall ? 120 : 76) * s, H - (o.from && o.from.name ? (tall ? 330 : 230) : 150) * s), p5 = fade(1.0, 2.0);
    c.save(); c.globalAlpha = p5; var fl = still ? 1 : 1 + 0.06 * Math.sin(tt * 9) + 0.04 * Math.sin(tt * 23);
    var gl = c.createRadialGradient(W / 2, dy - 40 * s, 0, W / 2, dy - 40 * s, 110 * s); gl.addColorStop(0, 'rgba(255,190,90,.35)'); gl.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = gl; c.fillRect(W / 2 - 120 * s, dy - 160 * s, 240 * s, 200 * s);
    c.fillStyle = '#9a5b2c'; c.beginPath(); c.ellipse(W / 2, dy, 62 * s, 20 * s, 0, 0, Math.PI); c.fill(); c.fillStyle = '#c47a3d'; c.beginPath(); c.ellipse(W / 2, dy, 62 * s, 9 * s, 0, 0, 6.283); c.fill();
    c.save(); c.translate(W / 2, dy - 6 * s); c.scale(1, fl); var fg = c.createLinearGradient(0, -78 * s, 0, 0); fg.addColorStop(0, 'rgba(255,240,180,.95)'); fg.addColorStop(0.6, '#ffb347'); fg.addColorStop(1, '#ff7b22');
    c.fillStyle = fg; c.beginPath(); c.moveTo(0, -78 * s); c.quadraticCurveTo(24 * s, -30 * s, 0, 0); c.quadraticCurveTo(-24 * s, -30 * s, 0, -78 * s); c.fill(); c.restore(); c.restore();
    /* from: the representative */
    var F = o.from || {};
    if (F.name) { var p6 = fade(2.4, 3.3), bh = (tall ? 170 : 130) * s, bw2 = W - 120 * s, bx2 = 60 * s, by2 = H - bh - (tall ? 110 : 56) * s + (1 - p6) * 30 * s;
      c.save(); c.globalAlpha = p6; c.fillStyle = 'rgba(255,255,255,.07)'; rr(c, bx2, by2, bw2, bh, 26 * s); c.fill(); c.strokeStyle = 'rgba(231,211,161,.35)'; c.lineWidth = 2 * s; rr(c, bx2, by2, bw2, bh, 26 * s); c.stroke();
      var r = bh * 0.34, pcx = bx2 + 30 * s + r, pcy = by2 + bh / 2, x0 = pcx + r + 26 * s, mw = bx2 + bw2 - x0 - 26 * s;
      if (F.photo) { c.save(); c.beginPath(); c.arc(pcx, pcy, r, 0, 6.283); c.clip(); cover(c, F.photo, pcx - r, pcy - r, r * 2, r * 2); c.restore(); c.strokeStyle = 'rgba(231,211,161,.7)'; c.lineWidth = 3 * s; c.beginPath(); c.arc(pcx, pcy, r + 2 * s, 0, 6.283); c.stroke(); } else { x0 = bx2 + 34 * s; mw = bw2 - 68 * s; }
      c.textAlign = 'left'; c.font = '500 ' + Math.round((tall ? 26 : 22) * s) + 'px ' + BF; c.fillStyle = 'rgba(231,211,161,.9)'; c.fillText('श्रद्धासुमन अर्पित करते हैं', x0, pcy - (tall ? 32 : 24) * s);
      var ff = fitText(c, F.name, mw, Math.round((tall ? 42 : 34) * s), Math.round(24 * s), BF, '700'); c.font = '700 ' + ff.f + 'px ' + BF; c.fillStyle = '#ffffff'; c.fillText(ff.t, x0, pcy + (tall ? 14 : 12) * s);
      if (F.post) { var pf = fitText(c, F.post, mw, Math.round((tall ? 26 : 22) * s), Math.round(18 * s), BF, '500'); c.font = '500 ' + pf.f + 'px ' + BF; c.fillStyle = 'rgba(255,255,255,.72)'; c.fillText(pf.t, x0, pcy + (tall ? 52 : 42) * s); }
      c.restore(); }
    c.textAlign = 'center'; c.font = '500 ' + Math.round(20 * s) + 'px ' + BF; c.fillStyle = 'rgba(255,255,255,.32)'; c.fillText('livecard.in', W / 2, H - (tall ? 46 : 22) * s);
    /* calm ending: a slow fade, then a small quiet LiveCard line (no festive splash) */
    if (!still && t > D) { var e = cl((t - D) / 0.7); c.fillStyle = 'rgba(14,15,18,' + (0.86 * e) + ')'; c.fillRect(0, 0, W, H);
      var e2 = cl((t - D - 0.45) / 0.6); c.globalAlpha = e2; c.font = '700 ' + Math.round(46 * s) + 'px ' + BF; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText('LiveCard', W / 2, H / 2);
      c.font = '500 ' + Math.round(26 * s) + 'px ' + BF; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText('livecard.in', W / 2, H / 2 + 46 * s); c.globalAlpha = 1; }
  };
  JS.tribClip = function (o) { return { dur: JS.TRIB_DUR + JS.TRIB_END, draw: function (c, W, H, t) { JS.tribute(c, W, H, o, t, false); } }; };

  /* ---------------- name strip on the user's own video (real time, on the phone) ---------------- */
  JS.burnVideo = function (file, o, prog, maxSec) {
    return new Promise(function (resolve, reject) {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { reject(new Error('norec')); return; }
      var v = document.createElement('video'), url = URL.createObjectURL(file); v.src = url; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', '');
      v.onerror = function () { URL.revokeObjectURL(url); reject(new Error('video')); };
      v.onloadedmetadata = async function () {
        try {
          var dur = v.duration; if (!isFinite(dur) || dur <= 0) dur = 60; if (dur > (maxSec || 180)) { URL.revokeObjectURL(url); reject(new Error('long')); return; }
          var vw = v.videoWidth || 720, vh = v.videoHeight || 1280, k = Math.min(1, 1280 / Math.max(vw, vh)), W = Math.round(vw * k / 2) * 2, H = Math.round(vh * k / 2) * 2;
          var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d'), st = cv.captureStream(30), ac = null;
          try { ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume(); var src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach(function (tk) { st.addTrack(tk); }); } catch (e) { ac = null; v.muted = true; }
          var LST = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], mime = '';
          for (var i = 0; i < LST.length; i++) { try { if (MediaRecorder.isTypeSupported(LST[i])) { mime = LST[i]; break; } } catch (e) { } }
          var rec; try { rec = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: Math.min(8e6, Math.round(W * H * 6)) } : {}); } catch (e) { rec = new MediaRecorder(st); }
          var ch = []; rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) ch.push(ev.data); };
          var fin = false, t0 = 0.4;
          function frame() { if (fin) return; c.drawImage(v, 0, 0, W, H); JS.strip(c, W, H, o, v.currentTime - t0); prog && prog(cl(v.currentTime / dur)); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(frame); else requestAnimationFrame(frame); }
          rec.onstop = function () { try { ac && ac.close(); } catch (e) { } URL.revokeObjectURL(url); var type = (rec.mimeType || mime || 'video/webm').split(';')[0]; resolve(new Blob(ch, { type: type })); };
          v.onended = function () { if (fin) return; fin = true; c.drawImage(v, 0, 0, W, H); JS.strip(c, W, H, o, 99); setTimeout(function () { try { rec.stop(); } catch (e) { } }, 200); };
          v.currentTime = 0; c.drawImage(v, 0, 0, W, H);
          rec.start(500); await v.play(); frame();
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
    });
  };
  JS.photoStrip = function (im, o) {
    var k = Math.min(1, 2160 / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k), cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
    c.drawImage(im, 0, 0, W, H); JS.strip(c, W, H, o, 99);
    return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/jpeg', 0.92); });
  };
  JS.pngStrip = function (o, land) {
    var W = land ? 1920 : 1080, H = land ? 1080 : 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H; JS.strip(cv.getContext('2d'), W, H, o, 99);
    return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/png'); });
  };
  JS.loadFileImg = function (file) { return new Promise(function (res) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { URL.revokeObjectURL(u); res(null); }; i.src = u; }); };
})();

/* Supporter-link QR poster (28 Dec 2026): A4 for the office wall, square for social media. Made on the phone, party-neutral. */
(function () {
  var JS = window.JS, BF = '"Hind",sans-serif', HF = '"Rozha One","Hind",serif';
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fit(c, t, mw, big, small, font, wt) { var f = big; c.font = wt + ' ' + f + 'px ' + font; while (f > small && c.measureText(t).width > mw) { f -= 2; c.font = wt + ' ' + f + 'px ' + font; } while (t.length > 3 && c.measureText(t).width > mw) t = t.slice(0, -2); return f; }
  /* o = {name, post, area, photo, url, logo} */
  JS.poster = function (c, W, H, o) {
    var s = W / 1080, sq = H / W < 1.2, band = H * (sq ? 0.36 : 0.24);
    c.fillStyle = '#f7f8fc'; c.fillRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, W, band); g.addColorStop(0, '#0b1f4d'); g.addColorStop(0.6, '#1e3a8a'); g.addColorStop(1, '#0f766e');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, band); c.quadraticCurveTo(W / 2, band + 90 * s, 0, band); c.closePath(); c.fill();
    c.globalAlpha = 0.08; c.fillStyle = '#fff'; for (var i = 0; i < 6; i++) { c.beginPath(); c.arc(W * (0.1 + i * 0.18), band * (0.2 + (i % 2) * 0.5), (60 + i * 14) * s, 0, 6.283); c.fill(); } c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    var y = (sq ? 88 : 120) * s; c.fillStyle = '#ffd166'; var f1 = fit(c, 'त्योहार की शुभकामना, आपके नाम से', W * 0.86, (sq ? 64 : 72) * s, 36 * s, HF, '400'); c.fillText('त्योहार की शुभकामना, आपके नाम से', W / 2, y);
    c.fillStyle = 'rgba(255,255,255,.9)'; var sub = 'QR स्कैन करें, ' + (o.name || '') + ' के साथ अपना पोस्ट बनाएँ'; fit(c, sub, W * 0.86, (sq ? 32 : 36) * s, 20 * s, BF, '500'); c.fillText(sub, W / 2, y + (sq ? 52 : 62) * s);
    /* photo */
    var R = (sq ? 92 : 112) * s, pcy = band + (sq ? 6 : 14) * s, pcx = W / 2;
    c.save(); c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 30 * s; c.fillStyle = '#e0a91b'; c.beginPath(); c.arc(pcx, pcy, R + 10 * s, 0, 6.283); c.fill(); c.restore();
    c.save(); c.beginPath(); c.arc(pcx, pcy, R, 0, 6.283); c.clip(); c.fillStyle = '#e8ecf7'; c.fillRect(pcx - R, pcy - R, R * 2, R * 2);
    if (o.photo) { var k = Math.max(R * 2 / o.photo.width, R * 2 / o.photo.height); c.drawImage(o.photo, pcx - o.photo.width * k / 2, pcy - o.photo.height * k / 2, o.photo.width * k, o.photo.height * k); }
    else { c.fillStyle = '#1e3a8a'; c.font = '700 ' + Math.round(R) + 'px ' + BF; c.textBaseline = 'middle'; c.fillText(String(o.name || 'L').trim().charAt(0), pcx, pcy + R * 0.08); c.textBaseline = 'alphabetic'; }
    c.restore();
    y = pcy + R + (sq ? 70 : 90) * s; c.fillStyle = '#141a2e'; fit(c, o.name || '', W * 0.86, (sq ? 56 : 70) * s, 30 * s, BF, '700'); c.fillText(o.name || '', W / 2, y);
    var pa = [o.post, o.area].filter(Boolean).join(' · '); if (pa) { y += (sq ? 46 : 58) * s; c.fillStyle = '#5d6479'; fit(c, pa, W * 0.86, (sq ? 30 : 36) * s, 20 * s, BF, '500'); c.fillText(pa, W / 2, y); }
    /* QR */
    var qy = y + (sq ? 36 : 56) * s, qs = sq ? Math.min(330 * s, H - y - 150 * s) : Math.max(300 * s, Math.min(480 * s, H - qy - 380 * s)), qx = (W - qs) / 2;
    c.save(); c.shadowColor = 'rgba(20,26,46,.18)'; c.shadowBlur = 40 * s; c.shadowOffsetY = 12 * s; c.fillStyle = '#fff'; rr(c, qx - 26 * s, qy - 26 * s, qs + 52 * s, qs + 52 * s, 34 * s); c.fill(); c.restore();
    c.strokeStyle = '#1e3a8a'; c.lineWidth = 4 * s; rr(c, qx - 26 * s, qy - 26 * s, qs + 52 * s, qs + 52 * s, 34 * s); c.stroke();
    if (window.StudioQR) { var qc = document.createElement('canvas'); StudioQR.draw(qc, unescape(encodeURIComponent(o.url)), 900, 'H'); c.imageSmoothingEnabled = false; c.drawImage(qc, qx, qy, qs, qs); c.imageSmoothingEnabled = true;
      var lr = qs * 0.1; c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, qy + qs / 2, lr * 1.18, 0, 6.283); c.fill(); if (o.logo) c.drawImage(o.logo, W / 2 - lr, qy + qs / 2 - lr, lr * 2, lr * 2); }
    y = qy + qs + (sq ? 70 : 96) * s;
    if (!sq) {
      /* three steps */
      var st = ['QR स्कैन करें', 'अपना नाम लिखें', 'वीडियो शेयर करें'], cw = W * 0.28;
      st.forEach(function (t, i) { var cx = W / 2 + (i - 1) * cw * 1.08; c.fillStyle = '#1e3a8a'; c.beginPath(); c.arc(cx, y, 34 * s, 0, 6.283); c.fill(); c.fillStyle = '#fff'; c.font = '700 ' + Math.round(34 * s) + 'px ' + BF; c.fillText(String(i + 1), cx, y + 12 * s); c.fillStyle = '#141a2e'; fit(c, t, cw, 34 * s, 22 * s, BF, '700'); c.fillText(t, cx, y + 86 * s); });
      y += 160 * s;
    }
    var u = String(o.url).replace(/^https?:\/\//, ''); c.fillStyle = '#1e3a8a'; fit(c, u, W * 0.9, (sq ? 26 : 30) * s, 16 * s, BF, '700'); c.fillText(u, W / 2, Math.min(y, H - (sq ? 60 : 90) * s));
    c.fillStyle = '#9aa0b3'; c.font = '500 ' + Math.round((sq ? 22 : 26) * s) + 'px ' + BF; c.fillText('LiveCard से बना · livecard.in', W / 2, H - (sq ? 24 : 40) * s);
  };
  JS.posterBlob = function (o, sq) { var W = sq ? 1080 : 1654, H = sq ? 1080 : 2339, cv = document.createElement('canvas'); cv.width = W; cv.height = H; JS.poster(cv.getContext('2d'), W, H, o); return new Promise(function (r) { cv.toBlob(function (b) { r(b); }, 'image/jpeg', 0.93); }); };
})();
