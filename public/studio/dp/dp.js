/* LiveCard daily post ("आज का पोस्ट") renderer — 27 Dec 2026.
   John: "Har din ka alag post ... us date pr kya special hai", "Animated post bane", "User ke mobile pe hi generate honi chahiye", "Server pe load na ho".
   Everything is drawn on the user's own phone: canvas animation -> MP4 (WebCodecs + /studio/vendor/mp4-muxer.min.js),
   MediaRecorder as a fallback, and a still JPEG. The server only serves this file, days.js and the fonts/images (static). */
(function () {
  if (window.DP) return;
  var DP = window.DP = { DUR: 7 };
  var HF = '"Rozha One","Hind",serif', BF = '"Hind",sans-serif';
  var MON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  var WD = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
  DP.MON = MON; DP.WD = WD;

  /* ---------- fonts and images (static, cached) ---------- */
  var DEV = 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF';
  DP.fonts = function () {
    if (DP._fp) return DP._fp;
    var b = '/studio/dp/f/', L = [
      ['Hind', 'hind-devanagari-500-normal', '500', DEV], ['Hind', 'hind-devanagari-700-normal', '700', DEV],
      ['Hind', 'hind-latin-500-normal', '500', 'U+0000-00FF,U+2000-206F,U+20B9'], ['Hind', 'hind-latin-700-normal', '700', 'U+0000-00FF,U+2000-206F,U+20B9'],
      ['Rozha One', 'rozha-one-devanagari-400-normal', '400', DEV], ['Rozha One', 'rozha-one-latin-400-normal', '400', 'U+0000-00FF,U+2000-206F']];
    DP._fp = Promise.all(L.map(function (f) {
      try { var ff = new FontFace(f[0], 'url(' + b + f[1] + '.woff2) format("woff2")', { weight: f[2], unicodeRange: f[3] }); document.fonts.add(ff); return ff.load().catch(function () { }); } catch (e) { return null; }
    })).then(function () { return Promise.all([document.fonts.load('700 40px Hind', 'शुभ'), document.fonts.load('40px "Rozha One"', 'शुभ')]).catch(function () { }); });
    return DP._fp;
  };
  function img(src, cors) { return new Promise(function (res) { var i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  DP.img = img;
  DP.assets = function () {
    if (DP._ap) return DP._ap;
    DP._ap = Promise.all([img('/studio/dp/stamp.png?v=1'), img('/studio/dp/mark.png?v=1'), img('/studio/dp/logo440.webp?v=1')]).then(function (r) { return { stamp: r[0], mark: r[1], logo: r[2] }; });
    return DP._ap;
  };

  /* ---------- calendar ---------- */
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  DP.ymd = ymd;
  DP.today = function () { var n = new Date(Date.now() + (new Date().getTimezoneOffset() + 330) * 6e4); return ymd(n); }; // India date on any phone
  DP.parse = function (s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  DP.dateText = function (s) { var d = DP.parse(s); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() + ' · ' + WD[d.getDay()]; };
  // सुविचार of the day: a different line every day (the list repeats only after it runs out)
  DP.suv = function (s, off) { var g = (window.DP_DATA || {}).gm || []; if (!g.length) return ''; var n = Math.round((DP.parse(s) - new Date(2026, 11, 27)) / 864e5) + (off || 0); return g[((n % g.length) + g.length) % g.length]; };
  DP.forDate = function (s) {
    var D = window.DP_DATA || { days: [], gm: [] }, L = D.days.filter(function (e) { return e.d === s; });
    var d = DP.parse(s), doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    var gm = { d: s, id: 'gm', th: 'morning', t: 'सुविचार', h: 'सुप्रभात, शुभ ' + WD[d.getDay()], m: [], tag: '#Suvichar #GoodMorning', gm: 1 };
    var g = D.gm || []; for (var i = 0; i < 3 && g.length; i++) gm.m.push(DP.suv(s, i * 45));
    if (!L.length) L = [gm]; else L = L.concat([gm]);
    var hi = window.DP_HISTORY_GET ? window.DP_HISTORY_GET(s) : null;
    if (hi) L = L.concat([{ d: s, id: 'hist-' + s.slice(5), th: hi.th || 'book', t: 'आज का इतिहास', kick: 'आज का इतिहास · ' + hi.y, h: hi.h, m: [hi.m], tag: hi.tag || '#AajKaItihaas #OnThisDay', hist: 1, y: hi.y, sp: hi.sp || '', st: hi.t || '' }]);
    return L;
  };

  /* ---------- themes ---------- */
  var T = {
    newyear: { bg: ['#0b1240', '#2b1466', '#5a1e8c'], acc: '#ffd36b', p: 'confetti', em: 'firework', ring: 1 },
    tricolor: { bg: ['#fff7ec', '#ffffff', '#ecf8ee'], ink: '#14213d', acc: '#e8730c', p: 'tri', em: 'flag', light: 1 },
    tribute: { bg: ['#0b0e1a', '#1a2033', '#2a2f45'], ink: '#f6efe0', acc: '#e8c57a', p: 'ember', em: 'candle', calm: 1 },
    diya: { bg: ['#2a0610', '#5c0d1d', '#8d1a1f'], acc: '#ffcf5a', p: 'sparkle', em: 'diya', ring: 1 },
    kite: { bg: ['#3aa4f5', '#86cdfb', '#ffe8a6'], ink: '#0d2a4a', acc: '#e8361a', p: 'sparkle', em: 'kite', light: 1 },
    fire: { bg: ['#12050a', '#360c0d', '#6e1b0b'], acc: '#ffb347', p: 'ember', em: 'bonfire' },
    holi: { bg: ['#fff4fa', '#ffffff', '#f1f5ff'], ink: '#3a0b46', acc: '#e91e63', p: 'powder', em: 'splash', light: 1 },
    moon: { bg: ['#03201b', '#0a3b31', '#115849'], acc: '#f3d27a', p: 'star', em: 'crescent', ring: 1 },
    lotus: { bg: ['#36092a', '#76134d', '#b02d69'], acc: '#ffd6e6', p: 'petal', em: 'lotus', ring: 1 },
    mandala: { bg: ['#560a0a', '#9c1e0f', '#dc6118'], acc: '#ffd54f', p: 'marigold', em: 'mandala' },
    navratri: { bg: ['#4a0512', '#960e29', '#cf3a1a'], acc: '#ffcf4a', p: 'marigold', em: 'mandala' },
    flower: { bg: ['#fff5d9', '#ffe7a1', '#ffd064'], ink: '#5a2a00', acc: '#d9480f', p: 'petal', em: 'flower', light: 1 },
    sun: { bg: ['#ffae2e', '#ff7419', '#d53b12'], acc: '#fff3c0', p: 'sparkle', em: 'sun' },
    xmas: { bg: ['#08331f', '#0e5134', '#7e1616'], acc: '#ffd76b', p: 'snow', em: 'tree' },
    green: { bg: ['#ecf9f0', '#d6f2df', '#bde7cd'], ink: '#0b3d24', acc: '#1f9d55', p: 'leaf', em: 'leaf', light: 1 },
    heart: { bg: ['#fff0f4', '#ffdbe6', '#ffc2d4'], ink: '#5a0b2a', acc: '#e0245e', p: 'heart', em: 'heart', light: 1 },
    rakhi: { bg: ['#560a38', '#a01557', '#e6457a'], acc: '#ffd54f', p: 'sparkle', em: 'rakhi', ring: 1 },
    shiv: { bg: ['#061630', '#0e2b57', '#18477d'], acc: '#a9dcff', p: 'star', em: 'trishul', ring: 1 },
    krishna: { bg: ['#05213a', '#0c3c66', '#11688a'], acc: '#ffd54f', p: 'sparkle', em: 'feather', ring: 1 },
    gear: { bg: ['#0a1524', '#112d52', '#194c84'], acc: '#5fd0ff', p: 'dots', em: 'gear' },
    book: { bg: ['#121f49', '#1c3a78', '#2a58ac'], acc: '#ffd54f', p: 'sparkle', em: 'book' },
    biz: { bg: ['#09182c', '#0e3352', '#10567a'], acc: '#3ee08f', p: 'dots', em: 'growth' },
    health: { bg: ['#eaf8fc', '#d3eff8', '#bde4f2'], ink: '#0b3448', acc: '#e53950', p: 'dots', em: 'pulse', light: 1 },
    sport: { bg: ['#03251a', '#06492f', '#0d7a4b'], acc: '#ffd54f', p: 'confetti', em: 'trophy', ring: 1 },
    film: { bg: ['#16051f', '#3c0b4a', '#7a1660'], acc: '#ffcf5a', p: 'star', em: 'clapper', ring: 1 },
    space: { bg: ['#02051a', '#0b1546', '#23307a'], acc: '#8fd3ff', p: 'star', em: 'rocket', ring: 1 },
    trend: { bg: ['#1a0610', '#4a0d1f', '#a3211f'], acc: '#ffb347', p: 'ember', em: 'trend', ring: 1 },
    morning: { em: 'sunrise', p: 'sparkle' }
  };
  var MORN = [ // a different look for each weekday
    { bg: ['#ffcf73', '#ff9a4d', '#ff6a5a'], ink: '#3a1500', acc: '#b4131b', light: 1 },
    { bg: ['#0a2a6e', '#1c63c4', '#38b6e0'], acc: '#ffe08a' },
    { bg: ['#fff3e0', '#ffe0b2', '#ffcc80'], ink: '#4a2500', acc: '#d4141c', light: 1 },
    { bg: ['#064a32', '#0f8a55', '#3fcf86'], acc: '#ffe66d' },
    { bg: ['#fdf2f8', '#fbcfe8', '#f9a8d4'], ink: '#4a0d2e', acc: '#be185d', light: 1 },
    { bg: ['#3a1478', '#7a3fd0', '#ff8a5c'], acc: '#ffe08a' },
    { bg: ['#e0f2fe', '#bae6fd', '#fde68a'], ink: '#0c2d48', acc: '#d4141c', light: 1 }];
  DP.theme = function (e) {
    var b = T[e.th] || T.morning, o = {};
    for (var k in b) o[k] = b[k];
    if (e.th === 'morning' || !b.bg) { var m = MORN[DP.parse(e.d).getDay()]; for (var k2 in m) o[k2] = m[k2]; }
    if (!o.ink) o.ink = '#ffffff';
    return o;
  };

  /* ---------- helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function k(t, a, b) { return cl((t - a) / (b - a)); }
  function eo(x) { return 1 - Math.pow(1 - x, 3); }
  function eb(x) { var c = 1.6; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function wrap(c, txt, maxW) {
    var w = String(txt || '').split(/\s+/), L = [], cur = '';
    for (var i = 0; i < w.length; i++) { var t = cur ? cur + ' ' + w[i] : w[i]; if (c.measureText(t).width > maxW && cur) { L.push(cur); cur = w[i]; } else cur = t; }
    if (cur) L.push(cur); return L;
  }
  function bal(c, txt, maxW, L) { // even line lengths, no lonely last word
    if (L.length < 2) return L; var lo = maxW * 0.5, hi = maxW, best = L;
    for (var i = 0; i < 12; i++) { var mid = (lo + hi) / 2, M = wrap(c, txt, mid); if (M.length <= L.length) { best = M; hi = mid; } else lo = mid; }
    return best;
  }
  function fit(c, txt, maxW, maxL, big, small, fam, wt) {
    for (var f = big; f >= small; f -= 2) { c.font = (wt || '') + ' ' + f + 'px ' + fam; var L = wrap(c, txt, maxW); if (L.length <= maxL) return { f: f, L: bal(c, txt, maxW, L) }; }
    c.font = (wt || '') + ' ' + small + 'px ' + fam; var L2 = wrap(c, txt, maxW); return { f: small, L: L2.slice(0, maxL) };
  }

  /* ---------- particles ---------- */
  function particles(c, W, H, t, th, s, alpha) {
    var kind = th.p || 'sparkle', R = rnd(kind.length * 977 + 13), n = { powder: 9, star: 60, dots: 40, snow: 70, confetti: 60, ember: 46 }[kind] || 34;
    var cols = { confetti: ['#ffd36b', '#ff5c8a', '#5ce1e6', '#8c7bff', '#ffffff'], tri: ['#ff9933', '#ffffff', '#138808'], powder: ['#ff2d7a', '#ffb300', '#00bcd4', '#7c4dff', '#43a047'], marigold: ['#ff9f1a', '#ffc21a', '#ff7a00'], petal: [th.light ? '#ff8a3d' : '#ffc1d9', th.light ? '#ffb000' : '#ffffff'], leaf: ['#2e9e5b', '#7cc96b', '#1f7a45'], heart: ['#ff4d7d', '#ff8fab', '#e0245e'] }[kind] || [th.acc, '#ffffff'];
    c.save(); c.globalAlpha = alpha;
    for (var i = 0; i < n; i++) {
      var x0 = R() * W, y0 = R() * H, sp = (0.3 + R() * 0.7), sz = (0.5 + R()) * s, ph = R() * 6.28, col = cols[i % cols.length];
      var fall = kind === 'snow' || kind === 'confetti' || kind === 'petal' || kind === 'marigold' || kind === 'tri' || kind === 'leaf';
      var rise = kind === 'ember' || kind === 'heart' || kind === 'dots' || kind === 'sparkle';
      var y = y0, x = x0;
      if (fall) { y = (y0 + t * sp * 140 * s) % (H + 80 * s) - 40 * s; x = x0 + Math.sin(t * 1.3 + ph) * 26 * s; }
      if (rise) { y = H - ((H - y0 + t * sp * 90 * s) % (H + 60 * s)) + 30 * s; x = x0 + Math.sin(t * 1.1 + ph) * 14 * s; }
      c.fillStyle = col;
      if (kind === 'sparkle') { var a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + ph)), r = 7 * sz; c.globalAlpha = alpha * a; star4(c, x, y, r); }
      else if (kind === 'star') { c.globalAlpha = alpha * (0.3 + 0.7 * Math.abs(Math.sin(t * 1.7 + ph))); c.beginPath(); c.arc(x0, y0 * 0.75, 2.2 * sz, 0, 6.28); c.fill(); if (i % 9 === 0) star4(c, x0, y0 * 0.75, 8 * sz); }
      else if (kind === 'dots') { c.globalAlpha = alpha * 0.5; c.beginPath(); c.arc(x, y, 3 * sz, 0, 6.28); c.fill(); }
      else if (kind === 'snow') { c.globalAlpha = alpha * 0.85; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, 3.4 * sz, 0, 6.28); c.fill(); }
      else if (kind === 'ember') { c.globalAlpha = alpha * (0.4 + 0.6 * Math.abs(Math.sin(t * 5 + ph))) * (th.calm ? 0.6 : 1); var g = c.createRadialGradient(x, y, 0, x, y, 7 * sz); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.4, th.calm ? '#e8c57a' : '#ff9a2e'); g.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 7 * sz, 0, 6.28); c.fill(); }
      else if (kind === 'powder') { var pr = (90 + R() * 120) * s, px = x0 + Math.sin(t * 0.5 + ph) * 40 * s, py = y0 + Math.cos(t * 0.4 + ph) * 30 * s, g2 = c.createRadialGradient(px, py, 0, px, py, pr); g2.addColorStop(0, hexA(col, 0.32)); g2.addColorStop(1, hexA(col, 0)); c.fillStyle = g2; c.beginPath(); c.arc(px, py, pr, 0, 6.28); c.fill(); }
      else if (kind === 'heart') { c.globalAlpha = alpha * 0.55; heartPath(c, x, y, 9 * sz); c.fill(); }
      else { // falling shapes
        c.save(); c.translate(x, y); c.rotate(t * (1 + sp) + ph);
        if (kind === 'confetti') { c.scale(1, Math.abs(Math.sin(t * 3 + ph)) + 0.2); c.fillRect(-6 * sz, -3 * sz, 12 * sz, 6 * sz); }
        else if (kind === 'marigold') { for (var p = 0; p < 8; p++) { c.rotate(0.785); c.beginPath(); c.ellipse(0, 5 * sz, 3 * sz, 5 * sz, 0, 0, 6.28); c.fill(); } c.fillStyle = '#c75b00'; c.beginPath(); c.arc(0, 0, 2.6 * sz, 0, 6.28); c.fill(); }
        else if (kind === 'leaf') { c.beginPath(); c.moveTo(0, -10 * sz); c.quadraticCurveTo(8 * sz, 0, 0, 10 * sz); c.quadraticCurveTo(-8 * sz, 0, 0, -10 * sz); c.fill(); }
        else { if (col === '#ffffff' && th.light) c.fillStyle = '#d9d9d9'; c.beginPath(); c.ellipse(0, 0, 4.5 * sz, 9 * sz, 0, 0, 6.28); c.fill(); }
        c.restore();
      }
      c.globalAlpha = alpha;
    }
    c.restore();
  }
  function star4(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
  function heartPath(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.5); c.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); c.closePath(); }

  /* ---------- emblems: drawn around (0,0), radius R ---------- */
  function glow(c, R, col, a) { var g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 6.28); c.fill(); }
  function flame(c, x, y, w, h, t, ph) {
    var f = 1 + 0.07 * Math.sin(t * 13 + ph) + 0.04 * Math.sin(t * 21 + ph), sw = Math.sin(t * 6 + ph) * w * 0.12;
    c.save(); c.translate(x, y); c.scale(1, f);
    var g = c.createLinearGradient(0, 0, 0, -h); g.addColorStop(0, '#ff6a00'); g.addColorStop(0.45, '#ffb300'); g.addColorStop(1, '#fff6c8');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(w * 0.75, -h * 0.2, w * 0.4 + sw, -h * 0.65, sw, -h); c.bezierCurveTo(-w * 0.4 + sw, -h * 0.65, -w * 0.75, -h * 0.2, 0, 0); c.fill();
    c.fillStyle = 'rgba(255,255,240,.85)'; c.beginPath(); c.ellipse(sw * 0.4, -h * 0.28, w * 0.18, h * 0.22, 0, 0, 6.28); c.fill(); c.restore();
  }
  var EM = {};
  EM.diya = function (c, R, t, th) {
    glow(c, R * 1.3, '#ffb300', 0.35 + 0.08 * Math.sin(t * 4));
    flame(c, 0, -R * 0.12, R * 0.34, R * 0.9, t, 0);
    var g = c.createLinearGradient(0, -R * 0.15, 0, R * 0.5); g.addColorStop(0, '#e2862e'); g.addColorStop(1, '#8a3a10');
    c.fillStyle = g; c.beginPath(); c.moveTo(-R * 0.95, -R * 0.12); c.quadraticCurveTo(-R * 0.6, R * 0.55, 0, R * 0.55); c.quadraticCurveTo(R * 0.6, R * 0.55, R * 1.05, -R * 0.2); c.quadraticCurveTo(R * 0.2, R * 0.02, -R * 0.95, -R * 0.12); c.fill();
    c.strokeStyle = '#ffd36b'; c.lineWidth = R * 0.04; c.beginPath(); c.moveTo(-R * 0.7, R * 0.18); c.quadraticCurveTo(0, R * 0.42, R * 0.72, R * 0.14); c.stroke();
    c.fillStyle = '#ffd36b'; for (var i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * R * 0.26, R * 0.32 + Math.abs(i) * -R * 0.03, R * 0.04, 0, 6.28); c.fill(); }
  };
  EM.candle = function (c, R, t, th) {
    glow(c, R * 1.2, '#ffcf70', 0.28 + 0.06 * Math.sin(t * 3));
    var g = c.createLinearGradient(-R * 0.28, 0, R * 0.28, 0); g.addColorStop(0, '#d9cbb0'); g.addColorStop(0.5, '#fffaf0'); g.addColorStop(1, '#cbbd9f');
    c.fillStyle = g; rr(c, -R * 0.26, -R * 0.2, R * 0.52, R * 1.05, R * 0.06); c.fill();
    c.strokeStyle = '#3a2a1a'; c.lineWidth = R * 0.025; c.beginPath(); c.moveTo(0, -R * 0.2); c.lineTo(0, -R * 0.3); c.stroke();
    flame(c, 0, -R * 0.28, R * 0.2, R * 0.6, t * 0.7, 1);
    c.fillStyle = hexA(th.acc, 0.8); rr(c, -R * 0.55, R * 0.82, R * 1.1, R * 0.1, R * 0.05); c.fill();
  };
  EM.firework = function (c, R, t, th) {
    var B = [[0, 0, 0, '#ffd36b'], [-0.6, -0.35, 0.7, '#ff5c8a'], [0.62, -0.25, 1.35, '#5ce1e6'], [0.1, 0.45, 1.9, '#b9a6ff']];
    B.forEach(function (b) {
      var p = ((t + b[2]) % 2.4) / 2.4, r = R * (0.25 + 0.75 * eo(p)), a = 1 - p;
      c.save(); c.translate(b[0] * R, b[1] * R); c.strokeStyle = b[3]; c.fillStyle = b[3]; c.globalAlpha = a; c.lineWidth = R * 0.03; c.lineCap = 'round';
      for (var i = 0; i < 16; i++) { var an = i * 0.3927; c.beginPath(); c.moveTo(Math.cos(an) * r * 0.55, Math.sin(an) * r * 0.55); c.lineTo(Math.cos(an) * r, Math.sin(an) * r); c.stroke(); c.beginPath(); c.arc(Math.cos(an) * r * 1.08, Math.sin(an) * r * 1.08, R * 0.025, 0, 6.28); c.fill(); }
      c.restore();
    });
    c.globalAlpha = 1; glow(c, R * 0.5, '#ffd36b', 0.3);
  };
  EM.flag = function (c, R, t, th) {
    var w = R * 1.9, h = R * 1.25, x0 = -w / 2 + R * 0.08, y0 = -h / 2 - R * 0.1, N = 40, C = ['#ff9933', '#ffffff', '#138808'];
    c.fillStyle = '#8a6a43'; rr(c, x0 - R * 0.1, y0 - R * 0.12, R * 0.07, R * 1.95, R * 0.03); c.fill();
    c.fillStyle = '#e8c57a'; c.beginPath(); c.arc(x0 - R * 0.065, y0 - R * 0.14, R * 0.07, 0, 6.28); c.fill();
    c.save(); c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = R * 0.12; c.shadowOffsetY = R * 0.05;
    for (var b = 0; b < 3; b++) {
      c.fillStyle = C[b]; c.beginPath();
      for (var i = 0; i <= N; i++) { var x = x0 + w * i / N, yy = y0 + b * h / 3 + Math.sin(i / N * 6 - t * 3.2) * R * 0.07 * (i / N); if (i === 0) c.moveTo(x, yy); else c.lineTo(x, yy); }
      for (var j = N; j >= 0; j--) { var x2 = x0 + w * j / N, y2 = y0 + (b + 1) * h / 3 + Math.sin(j / N * 6 - t * 3.2) * R * 0.07 * (j / N) + 0.5; c.lineTo(x2, y2); }
      c.closePath(); c.fill(); if (b === 0) c.shadowColor = 'transparent';
    }
    c.restore();
    var cx = x0 + w / 2, cy = y0 + h / 2 + Math.sin(0.5 * 6 - t * 3.2) * R * 0.035, cr = h / 6 * 0.86;
    c.strokeStyle = '#0b2a7a'; c.lineWidth = R * 0.022; c.beginPath(); c.arc(cx, cy, cr, 0, 6.28); c.stroke();
    c.lineWidth = R * 0.008; for (var s2 = 0; s2 < 24; s2++) { var an = s2 * 0.2618; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(an) * cr, cy + Math.sin(an) * cr); c.stroke(); }
    c.fillStyle = '#0b2a7a'; c.beginPath(); c.arc(cx, cy, R * 0.025, 0, 6.28); c.fill();
  };
  EM.kite = function (c, R, t, th) {
    function one(x, y, s, rot, col1, col2) {
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
      c.fillStyle = col1; c.beginPath(); c.moveTo(0, -R * 0.7); c.lineTo(R * 0.55, 0); c.lineTo(0, R * 0.7); c.lineTo(-R * 0.55, 0); c.closePath(); c.fill();
      c.fillStyle = col2; c.beginPath(); c.moveTo(0, -R * 0.7); c.lineTo(R * 0.55, 0); c.lineTo(0, 0); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, R * 0.7); c.lineTo(-R * 0.55, 0); c.lineTo(0, 0); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = R * 0.02; c.beginPath(); c.moveTo(0, -R * 0.7); c.lineTo(0, R * 0.7); c.moveTo(-R * 0.55, 0); c.quadraticCurveTo(0, -R * 0.2, R * 0.55, 0); c.stroke();
      c.fillStyle = col2; c.beginPath(); c.moveTo(0, R * 0.7); c.lineTo(R * 0.12, R * 0.9); c.lineTo(-R * 0.12, R * 0.9); c.closePath(); c.fill();
      c.restore();
    }
    var sw = Math.sin(t * 1.4) * 0.08, sy = Math.sin(t * 1.1) * R * 0.05;
    c.strokeStyle = 'rgba(40,40,60,.45)'; c.lineWidth = R * 0.012; c.beginPath(); c.moveTo(-R * 0.05, R * 0.55 + sy); c.quadraticCurveTo(R * 0.4, R * 1.1, R * 1.2, R * 1.3); c.stroke();
    one(R * 0.55, -R * 0.45 + sy * 0.7, 0.5, 0.3 - sw, '#ffd23f', '#1fa2ff');
    one(-R * 0.05, sy, 1, -0.35 + sw, th.acc, '#ffffff');
  };
  EM.bonfire = function (c, R, t, th) {
    glow(c, R * 1.4, '#ff7a1a', 0.4 + 0.08 * Math.sin(t * 5));
    c.fillStyle = '#5a2e12'; c.save(); c.rotate(0.35); rr(c, -R * 0.8, R * 0.45, R * 1.6, R * 0.16, R * 0.08); c.fill(); c.restore(); c.save(); c.rotate(-0.35); rr(c, -R * 0.8, R * 0.45, R * 1.6, R * 0.16, R * 0.08); c.fill(); c.restore();
    flame(c, -R * 0.35, R * 0.55, R * 0.42, R * 0.95, t, 1); flame(c, R * 0.35, R * 0.55, R * 0.42, R * 1.0, t, 2.2); flame(c, 0, R * 0.6, R * 0.6, R * 1.45, t, 0.4);
  };
  EM.splash = function (c, R, t, th) {
    var C = ['#ff2d7a', '#ffb300', '#00bcd4', '#7c4dff', '#43a047'];
    for (var i = 0; i < 5; i++) {
      var an = i * 1.2566 - 1.2, d = R * 0.42, x = Math.cos(an) * d, y = Math.sin(an) * d, rr2 = R * (0.42 + 0.05 * Math.sin(t * 2 + i));
      c.fillStyle = hexA(C[i], 0.85); c.beginPath();
      for (var j = 0; j <= 24; j++) { var a2 = j / 24 * 6.283, q = rr2 * (1 + 0.16 * Math.sin(a2 * 5 + i * 2 + t * 1.5)); if (j === 0) c.moveTo(x + Math.cos(a2) * q, y + Math.sin(a2) * q); else c.lineTo(x + Math.cos(a2) * q, y + Math.sin(a2) * q); }
      c.closePath(); c.fill();
      for (var dd = 0; dd < 4; dd++) { var a3 = an + (dd - 1.5) * 0.35, q2 = rr2 * (1.35 + 0.15 * dd); c.beginPath(); c.arc(x + Math.cos(a3) * q2, y + Math.sin(a3) * q2, R * 0.035 * (4 - dd) / 2 + R * 0.01, 0, 6.28); c.fill(); }
    }
  };
  EM.crescent = function (c, R, t, th) {
    glow(c, R * 1.25, th.acc, 0.3 + 0.05 * Math.sin(t * 2));
    c.save(); c.rotate(-0.35); c.beginPath(); c.arc(0, 0, R * 0.75, 0, 6.28); c.clip();
    var mg = c.createLinearGradient(-R * 0.75, 0, R * 0.4, 0); mg.addColorStop(0, '#fff6d6'); mg.addColorStop(1, th.acc); c.fillStyle = mg;
    c.beginPath(); c.arc(0, 0, R * 0.75, 0, 6.28); c.moveTo(R * 0.98, -R * 0.12); c.arc(R * 0.32, -R * 0.12, R * 0.66, 0, 6.28); c.fill('evenodd'); c.restore();
    c.fillStyle = th.acc; c.save(); c.translate(R * 0.38, -R * 0.05); c.rotate(t * 0.4); star5(c, 0, 0, R * 0.2, R * 0.08); c.restore();
    [[-R * 0.95, 0.5], [R * 0.98, 0.8]].forEach(function (l, i) {
      var sw = Math.sin(t * 1.5 + i) * 0.06; c.save(); c.translate(l[0], -R * 1.1); c.rotate(sw);
      c.strokeStyle = hexA(th.acc, 0.7); c.lineWidth = R * 0.012; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, R * l[1]); c.stroke();
      c.translate(0, R * l[1]); var g = c.createLinearGradient(0, 0, 0, R * 0.36); g.addColorStop(0, th.acc); g.addColorStop(1, '#b8862b'); c.fillStyle = g;
      c.beginPath(); c.moveTo(-R * 0.1, R * 0.06); c.lineTo(R * 0.1, R * 0.06); c.lineTo(R * 0.13, R * 0.28); c.lineTo(-R * 0.13, R * 0.28); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,240,180,.9)'; c.beginPath(); c.ellipse(0, R * 0.17, R * 0.05, R * 0.08, 0, 0, 6.28); c.fill(); c.restore();
    });
  };
  function star5(c, x, y, r1, r2) { c.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? r2 : r1, a = i * 0.6283 - 1.5708; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }
  EM.lotus = function (c, R, t, th) {
    glow(c, R * 1.25, '#ffd6e6', 0.3);
    var br = 1 + 0.03 * Math.sin(t * 2);
    [[7, 0.95, '#f06292', '#ad1457', 0.42], [5, 0.8, '#f8a5c2', '#d81b60', 0.0], [3, 0.62, '#ffe0ec', '#f06292', 0.0]].forEach(function (L, li) {
      for (var i = 0; i < L[0]; i++) {
        var a = (i - (L[0] - 1) / 2) * (li === 0 ? 0.42 : li === 1 ? 0.36 : 0.4);
        c.save(); c.translate(0, R * 0.35); c.rotate(a * br); var g = c.createLinearGradient(0, 0, 0, -R * L[1]); g.addColorStop(0, L[3]); g.addColorStop(1, L[2]); c.fillStyle = g;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * 0.24, -R * L[1] * 0.55, 0, -R * L[1]); c.quadraticCurveTo(-R * 0.24, -R * L[1] * 0.55, 0, 0); c.fill(); c.restore();
      }
    });
    c.fillStyle = '#2e7d32'; c.beginPath(); c.ellipse(0, R * 0.42, R * 0.75, R * 0.1, 0, 0, 6.28); c.fill();
  };
  EM.mandala = function (c, R, t, th) {
    glow(c, R * 1.3, th.acc, 0.35 + 0.06 * Math.sin(t * 2.5));
    c.save(); c.rotate(t * 0.25); c.fillStyle = hexA(th.acc, 0.9);
    for (var i = 0; i < 16; i++) { c.rotate(0.3927); c.beginPath(); c.moveTo(0, -R * 0.55); c.quadraticCurveTo(R * 0.12, -R * 0.78, 0, -R * 1.0); c.quadraticCurveTo(-R * 0.12, -R * 0.78, 0, -R * 0.55); c.fill(); }
    c.restore(); c.save(); c.rotate(-t * 0.4); c.fillStyle = '#ffffff';
    for (var j = 0; j < 12; j++) { c.rotate(0.5236); c.beginPath(); c.ellipse(0, -R * 0.42, R * 0.07, R * 0.14, 0, 0, 6.28); c.fill(); }
    c.restore(); c.strokeStyle = hexA(th.acc, 0.95); c.lineWidth = R * 0.03; c.beginPath(); c.arc(0, 0, R * 0.3, 0, 6.28); c.stroke();
    var g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.26); g.addColorStop(0, '#fff8d8'); g.addColorStop(1, th.acc); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.24, 0, 6.28); c.fill();
    c.save(); c.rotate(t * 0.6); c.fillStyle = '#c75b00'; for (var p = 0; p < 8; p++) { c.rotate(0.785); c.beginPath(); c.ellipse(0, -R * 0.12, R * 0.035, R * 0.07, 0, 0, 6.28); c.fill(); } c.restore();
  };
  EM.flower = function (c, R, t, th) {
    glow(c, R * 1.2, '#ffffff', 0.45);
    c.save(); c.rotate(t * 0.3);
    for (var L = 0; L < 2; L++) { c.fillStyle = L ? '#ffb300' : '#ff8f00'; c.save(); c.rotate(L * 0.2); for (var i = 0; i < 12; i++) { c.rotate(0.5236); c.beginPath(); c.ellipse(0, -R * (L ? 0.38 : 0.55), R * 0.13, R * (L ? 0.3 : 0.4), 0, 0, 6.28); c.fill(); } c.restore(); }
    c.restore(); var g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.25); g.addColorStop(0, '#ffe082'); g.addColorStop(1, '#e65100'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.24, 0, 6.28); c.fill();
  };
  EM.sun = function (c, R, t, th) {
    glow(c, R * 1.4, '#fff3c0', 0.5);
    c.save(); c.rotate(t * 0.3); c.fillStyle = 'rgba(255,248,210,.9)';
    for (var i = 0; i < 18; i++) { c.rotate(0.349); c.beginPath(); c.moveTo(-R * 0.07, -R * 0.62); c.lineTo(0, -R * (i % 2 ? 0.9 : 1.05)); c.lineTo(R * 0.07, -R * 0.62); c.closePath(); c.fill(); }
    c.restore(); var g = c.createRadialGradient(-R * 0.15, -R * 0.15, 0, 0, 0, R * 0.55); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.6, '#ffd54f'); g.addColorStop(1, '#ff9800'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.52, 0, 6.28); c.fill();
  };
  EM.sunrise = function (c, R, t, th) {
    c.save(); c.beginPath(); c.rect(-R * 1.6, -R * 1.6, R * 3.2, R * 1.9); c.clip();
    c.translate(0, R * 0.3 - eo(k(t, 0, 1.6)) * R * 0.2); EM.sun(c, R * 0.9, t, th); c.restore();
    c.strokeStyle = hexA(th.light ? '#7a3b00' : '#ffffff', 0.55); c.lineWidth = R * 0.03; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-R * 1.2, R * 0.32); c.lineTo(R * 1.2, R * 0.32); c.stroke();
    c.lineWidth = R * 0.02; c.beginPath(); c.moveTo(-R * 0.8, R * 0.45); c.lineTo(R * 0.8, R * 0.45); c.moveTo(-R * 0.45, R * 0.57); c.lineTo(R * 0.45, R * 0.57); c.stroke();
  };
  EM.tree = function (c, R, t, th) {
    glow(c, R * 1.3, '#ffd76b', 0.22);
    var G = ['#1b7a43', '#16693a', '#125a31'];
    for (var i = 0; i < 3; i++) { c.fillStyle = G[i]; var y = -R * 0.55 + i * R * 0.38, w = R * (0.45 + i * 0.22); c.beginPath(); c.moveTo(0, y - R * 0.35); c.lineTo(w, y + R * 0.35); c.lineTo(-w, y + R * 0.35); c.closePath(); c.fill(); }
    c.fillStyle = '#6d3b1a'; c.fillRect(-R * 0.1, R * 0.55, R * 0.2, R * 0.25);
    var B = [[-0.25, -0.35, '#e53935'], [0.2, -0.15, '#ffd54f'], [-0.35, 0.1, '#42a5f5'], [0.4, 0.3, '#e53935'], [-0.1, 0.38, '#ffd54f'], [0.05, -0.02, '#ab47bc']];
    B.forEach(function (b, i) { c.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 2 + i)); c.fillStyle = b[2]; c.beginPath(); c.arc(b[0] * R, b[1] * R, R * 0.06, 0, 6.28); c.fill(); });
    c.globalAlpha = 1; c.fillStyle = '#ffd76b'; c.save(); c.translate(0, -R * 0.95); c.rotate(Math.sin(t) * 0.15); star5(c, 0, 0, R * 0.17, R * 0.07); c.restore();
  };
  EM.leaf = function (c, R, t, th) {
    glow(c, R * 1.2, '#ffffff', 0.5);
    c.save(); c.rotate(-0.5 + Math.sin(t * 1.2) * 0.06);
    var g = c.createLinearGradient(-R, 0, R, 0); g.addColorStop(0, '#2e9e5b'); g.addColorStop(1, '#8bd46e'); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, -R * 0.95); c.bezierCurveTo(R * 0.85, -R * 0.5, R * 0.7, R * 0.55, 0, R * 0.8); c.bezierCurveTo(-R * 0.7, R * 0.55, -R * 0.85, -R * 0.5, 0, -R * 0.95); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = R * 0.03; c.beginPath(); c.moveTo(0, -R * 0.8); c.lineTo(0, R * 1.05); c.stroke();
    c.lineWidth = R * 0.018; for (var i = 0; i < 4; i++) { var y = -R * 0.45 + i * R * 0.3; c.beginPath(); c.moveTo(0, y + R * 0.12); c.quadraticCurveTo(R * 0.2, y, R * 0.42, y - R * 0.1); c.moveTo(0, y + R * 0.12); c.quadraticCurveTo(-R * 0.2, y, -R * 0.42, y - R * 0.1); c.stroke(); }
    c.restore();
  };
  EM.heart = function (c, R, t, th) {
    var b = 1 + 0.06 * Math.max(0, Math.sin(t * 6)) * (Math.sin(t * 3) > 0 ? 1 : 0.4);
    glow(c, R * 1.3, th.acc, 0.25);
    c.save(); c.scale(b, b); var g = c.createLinearGradient(0, -R, 0, R); g.addColorStop(0, '#ff7aa2'); g.addColorStop(1, th.acc); c.fillStyle = g; heartPath(c, 0, -R * 0.05, R * 0.72); c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-R * 0.32, -R * 0.42, R * 0.12, R * 0.07, -0.6, 0, 6.28); c.fill(); c.restore();
  };
  EM.rakhi = function (c, R, t, th) {
    glow(c, R * 1.2, th.acc, 0.3);
    c.strokeStyle = '#ffcf4a'; c.lineWidth = R * 0.06; c.lineCap = 'round';
    [-1, 1].forEach(function (sd) { c.beginPath(); c.moveTo(sd * R * 0.4, 0); c.bezierCurveTo(sd * R * 0.8, -R * 0.15 + Math.sin(t * 2) * R * 0.04, sd * R * 1.1, R * 0.15, sd * R * 1.45, 0); c.stroke(); });
    c.save(); c.rotate(t * 0.35); c.fillStyle = '#ff5722'; for (var i = 0; i < 14; i++) { c.rotate(0.4488); c.beginPath(); c.ellipse(0, -R * 0.4, R * 0.08, R * 0.15, 0, 0, 6.28); c.fill(); }
    c.fillStyle = '#ffcf4a'; for (var j = 0; j < 10; j++) { c.rotate(0.628); c.beginPath(); c.arc(0, -R * 0.26, R * 0.045, 0, 6.28); c.fill(); } c.restore();
    var g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.2); g.addColorStop(0, '#fff3c0'); g.addColorStop(1, '#d81b60'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.19, 0, 6.28); c.fill();
  };
  EM.trishul = function (c, R, t, th) {
    glow(c, R * 1.3, th.acc, 0.3 + 0.05 * Math.sin(t * 2));
    var g = c.createLinearGradient(0, -R, 0, R); g.addColorStop(0, '#fff4c2'); g.addColorStop(1, '#d4a53a'); c.fillStyle = g; c.strokeStyle = g; c.lineCap = 'round';
    c.lineWidth = R * 0.07; c.beginPath(); c.moveTo(0, -R * 0.55); c.lineTo(0, R * 1.0); c.stroke();
    c.beginPath(); c.moveTo(0, -R * 1.0); c.lineTo(R * 0.09, -R * 0.65); c.lineTo(-R * 0.09, -R * 0.65); c.closePath(); c.fill();
    c.lineWidth = R * 0.06; c.beginPath(); c.moveTo(-R * 0.5, -R * 0.75); c.quadraticCurveTo(-R * 0.5, -R * 0.28, 0, -R * 0.28); c.quadraticCurveTo(R * 0.5, -R * 0.28, R * 0.5, -R * 0.75); c.stroke();
    c.beginPath(); c.moveTo(-R * 0.5, -R * 0.92); c.lineTo(-R * 0.42, -R * 0.68); c.lineTo(-R * 0.58, -R * 0.68); c.closePath(); c.fill(); c.beginPath(); c.moveTo(R * 0.5, -R * 0.92); c.lineTo(R * 0.58, -R * 0.68); c.lineTo(R * 0.42, -R * 0.68); c.closePath(); c.fill();
    c.fillStyle = '#d4a53a'; c.beginPath(); c.moveTo(-R * 0.16, R * 0.05); c.lineTo(R * 0.16, R * 0.05); c.lineTo(-R * 0.16, R * 0.35); c.lineTo(R * 0.16, R * 0.35); c.closePath(); c.fill();
    c.strokeStyle = hexA(th.acc, 0.7); c.lineWidth = R * 0.02; c.beginPath(); c.moveTo(R * 0.17, R * 0.2); c.quadraticCurveTo(R * 0.45, R * 0.3 + Math.sin(t * 3) * R * 0.05, R * 0.4, R * 0.55); c.stroke();
  };
  EM.feather = function (c, R, t, th) {
    glow(c, R * 1.2, '#5ce1e6', 0.22);
    c.save(); c.rotate(0.35 + Math.sin(t * 1.3) * 0.05);
    c.strokeStyle = 'rgba(120,200,120,.75)'; c.lineWidth = R * 0.012;
    for (var i = 0; i < 34; i++) { var y = -R * 0.95 + i * R * 0.055, w = Math.sin(i / 34 * 3.14) * R * 0.5 + R * 0.05; c.beginPath(); c.moveTo(0, y + R * 0.05); c.quadraticCurveTo(w * 0.6, y - R * 0.05, w, y - R * 0.12); c.moveTo(0, y + R * 0.05); c.quadraticCurveTo(-w * 0.6, y - R * 0.05, -w, y - R * 0.12); c.stroke(); }
    [[0.36, 0.26, '#1b7a43'], [0.27, 0.19, '#ffd54f'], [0.2, 0.14, '#0b8fb0'], [0.12, 0.085, '#0b2a7a']].forEach(function (e) { c.fillStyle = e[2]; c.beginPath(); c.ellipse(0, -R * 0.42, R * e[1], R * e[0], 0, 0, 6.28); c.fill(); });
    c.strokeStyle = '#e8d9a8'; c.lineWidth = R * 0.03; c.beginPath(); c.moveTo(0, -R * 0.9); c.lineTo(0, R * 1.05); c.stroke(); c.restore();
  };
  function gearP(c, r, n, a) { c.save(); c.rotate(a); c.beginPath(); for (var i = 0; i < n; i++) { var a0 = i / n * 6.283, a1 = (i + 0.5) / n * 6.283; c.lineTo(Math.cos(a0) * r * 1.18, Math.sin(a0) * r * 1.18); c.lineTo(Math.cos(a0 + 0.12) * r * 1.18, Math.sin(a0 + 0.12) * r * 1.18); c.lineTo(Math.cos(a1) * r, Math.sin(a1) * r); c.lineTo(Math.cos(a1 + 0.3) * r, Math.sin(a1 + 0.3) * r); } c.closePath(); c.fill(); c.restore(); }
  EM.gear = function (c, R, t, th) {
    glow(c, R * 1.2, th.acc, 0.25);
    c.save(); c.translate(-R * 0.25, R * 0.1); c.fillStyle = th.acc; gearP(c, R * 0.55, 12, t * 0.6); c.fillStyle = 'rgba(10,21,36,.85)'; c.beginPath(); c.arc(0, 0, R * 0.22, 0, 6.28); c.fill(); c.restore();
    c.save(); c.translate(R * 0.55, -R * 0.5); c.fillStyle = '#ffffff'; gearP(c, R * 0.32, 9, -t * 0.8 + 0.2); c.fillStyle = 'rgba(10,21,36,.85)'; c.beginPath(); c.arc(0, 0, R * 0.12, 0, 6.28); c.fill(); c.restore();
  };
  EM.book = function (c, R, t, th) {
    glow(c, R * 1.3, th.acc, 0.3);
    c.save(); c.translate(0, R * 0.15);
    for (var sd = -1; sd <= 1; sd += 2) { var g = c.createLinearGradient(0, 0, sd * R, 0); g.addColorStop(0, '#e9e2d0'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -R * 0.35); c.quadraticCurveTo(sd * R * 0.45, -R * 0.55, sd * R * 0.95, -R * 0.42); c.lineTo(sd * R * 0.95, R * 0.42); c.quadraticCurveTo(sd * R * 0.45, R * 0.3, 0, R * 0.5); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(60,60,90,.25)'; c.lineWidth = R * 0.015; for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(sd * R * 0.15, -R * 0.25 + i * R * 0.13); c.quadraticCurveTo(sd * R * 0.45, -R * 0.38 + i * R * 0.13, sd * R * 0.8, -R * 0.3 + i * R * 0.13); c.stroke(); } }
    c.restore(); c.fillStyle = th.acc; for (var j = 0; j < 3; j++) { c.globalAlpha = Math.abs(Math.sin(t * 2 + j * 1.3)); star4(c, (j - 1) * R * 0.55, -R * 0.65 - (j % 2) * R * 0.15, R * 0.11); } c.globalAlpha = 1;
  };
  EM.growth = function (c, R, t, th) {
    glow(c, R * 1.2, th.acc, 0.22);
    var H = [0.35, 0.55, 0.78, 1.05];
    for (var i = 0; i < 4; i++) { var h = R * H[i] * (0.35 + 0.65 * eo(k(t, i * 0.15, 0.8 + i * 0.15))); c.fillStyle = i === 3 ? th.acc : 'rgba(255,255,255,.85)'; rr(c, -R * 0.8 + i * R * 0.42, R * 0.6 - h, R * 0.3, h, R * 0.05); c.fill(); }
    var p = eo(k(t, 0.8, 1.8)); c.strokeStyle = th.acc; c.lineWidth = R * 0.06; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-R * 0.85, R * 0.1); var px = -R * 0.85 + p * R * 1.75, py = R * 0.1 - p * R * 0.9; c.lineTo(-R * 0.3, -R * 0.05); if (p > 0.4) c.lineTo(Math.min(px, R * 0.2), Math.max(py, -R * 0.2)); if (p > 0.6) c.lineTo(px, py); c.stroke();
    if (p > 0.9) { c.fillStyle = th.acc; c.save(); c.translate(R * 0.9, -R * 0.8); c.rotate(-0.8); c.beginPath(); c.moveTo(R * 0.14, 0); c.lineTo(-R * 0.1, -R * 0.12); c.lineTo(-R * 0.1, R * 0.12); c.closePath(); c.fill(); c.restore(); }
  };
  EM.pulse = function (c, R, t, th) {
    EM.heart(c, R * 0.85, t, th);
    var p = (t % 2) / 2; c.strokeStyle = '#ffffff'; c.lineWidth = R * 0.05; c.lineJoin = 'round'; c.lineCap = 'round';
    var P = [[-1.2, 0], [-0.4, 0], [-0.25, -0.35], [-0.05, 0.4], [0.12, -0.15], [0.25, 0], [1.2, 0]];
    c.beginPath(); P.forEach(function (q, i) { var x = q[0] * R; if (x / R > -1.2 + p * 2.6) return; if (i === 0) c.moveTo(x, q[1] * R); else c.lineTo(x, q[1] * R); }); c.stroke();
  };

  EM.trophy = function (c, R, t, th) {
    glow(c, R * 1.25, th.acc, 0.3);
    var g = c.createLinearGradient(-R * 0.5, 0, R * 0.5, 0); g.addColorStop(0, '#c98a12'); g.addColorStop(0.45, '#ffe27a'); g.addColorStop(1, '#d9961a');
    c.save(); c.translate(0, -R * 0.05); c.fillStyle = g; c.strokeStyle = g; c.lineWidth = R * 0.09;
    c.beginPath(); c.moveTo(-R * 0.48, -R * 0.62); c.lineTo(R * 0.48, -R * 0.62); c.quadraticCurveTo(R * 0.46, R * 0.12, 0, R * 0.2); c.quadraticCurveTo(-R * 0.46, R * 0.12, -R * 0.48, -R * 0.62); c.fill();
    c.beginPath(); c.arc(-R * 0.5, -R * 0.32, R * 0.2, 1.4, 4.9); c.stroke(); c.beginPath(); c.arc(R * 0.5, -R * 0.32, R * 0.2, -1.75, 1.75); c.stroke();
    c.fillRect(-R * 0.08, R * 0.18, R * 0.16, R * 0.28); rr(c, -R * 0.36, R * 0.44, R * 0.72, R * 0.18, R * 0.05); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-R * 0.2, -R * 0.35, R * 0.07, R * 0.2, 0.25, 0, 6.28); c.fill();
    c.fillStyle = '#fff'; for (var j = 0; j < 3; j++) { c.globalAlpha = Math.abs(Math.sin(t * 2.2 + j * 1.7)); star4(c, (j - 1) * R * 0.72, -R * 0.82 + (j % 2) * R * 0.2, R * 0.1); } c.restore(); c.globalAlpha = 1;
  };
  EM.clapper = function (c, R, t, th) {
    glow(c, R * 1.2, th.acc, 0.25);
    var o = Math.max(0, Math.sin(t * 2.4)) * 0.35;
    c.save(); c.translate(0, R * 0.12); c.fillStyle = '#1b1b24'; rr(c, -R * 0.7, -R * 0.3, R * 1.4, R * 0.95, R * 0.08); c.fill();
    c.fillStyle = '#ffffff'; for (var i = 0; i < 4; i++) { c.save(); c.beginPath(); rr(c, -R * 0.7, -R * 0.3, R * 1.4, R * 0.95, R * 0.08); c.clip(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-R * 0.55, R * 0.02 + i * R * 0.15, R * 1.1, R * 0.05); c.restore(); }
    c.save(); c.translate(-R * 0.7, -R * 0.3); c.rotate(-o); c.fillStyle = '#ffffff'; rr(c, 0, -R * 0.26, R * 1.4, R * 0.24, R * 0.05); c.fill();
    c.fillStyle = '#1b1b24'; for (var q = 0; q < 5; q++) { c.beginPath(); c.moveTo(R * (0.1 + q * 0.28), -R * 0.26); c.lineTo(R * (0.24 + q * 0.28), -R * 0.26); c.lineTo(R * (0.14 + q * 0.28), -R * 0.02); c.lineTo(R * (0.0 + q * 0.28), -R * 0.02); c.fill(); } c.restore();
    c.fillStyle = th.acc; c.beginPath(); c.moveTo(-R * 0.12, R * 0.08); c.lineTo(R * 0.22, R * 0.3); c.lineTo(-R * 0.12, R * 0.52); c.closePath(); c.fill(); c.restore();
  };
  EM.rocket = function (c, R, t, th) {
    glow(c, R * 1.25, th.acc, 0.25);
    var b = Math.sin(t * 3) * R * 0.03; c.save(); c.translate(0, b); c.rotate(0.5);
    flame(c, 0, R * 0.55, R * 0.32, R * 0.55, t, 0);
    var g = c.createLinearGradient(-R * 0.25, 0, R * 0.25, 0); g.addColorStop(0, '#cfd8ea'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#aab6cf');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -R * 0.85); c.bezierCurveTo(R * 0.32, -R * 0.5, R * 0.28, R * 0.25, R * 0.2, R * 0.5); c.lineTo(-R * 0.2, R * 0.5); c.bezierCurveTo(-R * 0.28, R * 0.25, -R * 0.32, -R * 0.5, 0, -R * 0.85); c.fill();
    c.fillStyle = th.acc; c.beginPath(); c.moveTo(-R * 0.2, R * 0.2); c.lineTo(-R * 0.45, R * 0.6); c.lineTo(-R * 0.18, R * 0.5); c.fill(); c.beginPath(); c.moveTo(R * 0.2, R * 0.2); c.lineTo(R * 0.45, R * 0.6); c.lineTo(R * 0.18, R * 0.5); c.fill();
    c.fillStyle = '#16213e'; c.beginPath(); c.arc(0, -R * 0.25, R * 0.12, 0, 6.28); c.fill(); c.strokeStyle = th.acc; c.lineWidth = R * 0.035; c.stroke(); c.restore();
  };
  EM.trend = function (c, R, t, th) {
    glow(c, R * 1.25, th.acc, 0.28);
    c.save(); c.strokeStyle = hexA('#ffffff', 0.2); c.lineWidth = R * 0.02; for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-R * 0.9, i * R * 0.25); c.lineTo(R * 0.9, i * R * 0.25); c.stroke(); }
    var P = [[-0.85, 0.45], [-0.45, 0.15], [-0.15, 0.3], [0.2, -0.15], [0.45, 0.0], [0.82, -0.55]], p = eo(k(t, 0.2, 1.6)), n = 1 + p * (P.length - 1);
    c.strokeStyle = th.acc; c.lineWidth = R * 0.08; c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = hexA(th.acc, 0.7); c.shadowBlur = R * 0.15;
    c.beginPath(); for (var q = 0; q < Math.floor(n); q++) { var x = P[q][0] * R, y = P[q][1] * R; if (q === 0) c.moveTo(x, y); else c.lineTo(x, y); }
    var fl = Math.floor(n), fr = n - fl, ex = P[fl - 1][0], ey2 = P[fl - 1][1]; if (fl < P.length) { ex += (P[fl][0] - ex) * fr; ey2 += (P[fl][1] - ey2) * fr; } c.lineTo(ex * R, ey2 * R); c.stroke();
    c.shadowBlur = 0; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ex * R, ey2 * R, R * 0.1, 0, 6.28); c.fill(); c.fillStyle = th.acc; c.beginPath(); c.arc(ex * R, ey2 * R, R * 0.05, 0, 6.28); c.fill();
    if (p > 0.95) { var pu = 1 + 0.25 * Math.sin(t * 5); c.strokeStyle = hexA('#ffffff', 0.5); c.lineWidth = R * 0.02; c.beginPath(); c.arc(ex * R, ey2 * R, R * 0.18 * pu, 0, 6.28); c.stroke(); }
    c.restore();
  };

  /* ---------- the post ---------- */
  // spec: { e: entry, msg: text, who: {name,biz,mob,link,photo}, brand: bool, A: assets }
  DP.draw = function (c, W, H, t, spec) {
    var e = spec.e, th = DP.theme(e), s = W / 1080, tall = H / W > 1.4, ink = th.ink, acc = th.acc;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.textBaseline = 'alphabetic'; c.globalAlpha = 1;
    // background
    var sh = Math.sin(t * 0.35) * 0.2, g = c.createLinearGradient(W * (0.2 + sh), 0, W * (0.8 - sh), H);
    g.addColorStop(0, th.bg[0]); g.addColorStop(0.55, th.bg[1]); g.addColorStop(1, th.bg[2]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var ey = tall ? H * 0.295 : H * 0.265, ER = (tall ? 270 : 165) * s; if (e.kick) { ER *= tall ? 0.86 : 0.74; ey -= (tall ? 24 : 26) * s; }
    var vg = c.createRadialGradient(W / 2, ey, 0, W / 2, ey, W * 0.75); vg.addColorStop(0, hexA(th.light ? '#ffffff' : acc, th.light ? 0.6 : 0.18)); vg.addColorStop(1, hexA(th.light ? '#ffffff' : '#000000', th.light ? 0 : 0.14)); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if (th.ring) { c.save(); c.translate(W / 2, ey); c.rotate(t * 0.08); c.strokeStyle = hexA(acc, 0.16); c.lineWidth = 2 * s; for (var r = 1; r <= 3; r++) { c.beginPath(); c.arc(0, 0, ER * (1.15 + r * 0.32), 0, 6.28); c.stroke(); } for (var q = 0; q < 36; q++) { c.rotate(0.1745); c.beginPath(); c.arc(0, -ER * 2.11, 4 * s, 0, 6.28); c.fillStyle = hexA(acc, 0.22); c.fill(); } c.restore(); }
    particles(c, W, H, t, th, s, 0.5 + 0.5 * k(t, 0, 0.8));
    // thin inner frame
    c.strokeStyle = hexA(th.light ? acc : '#ffffff', th.light ? 0.35 : 0.22); c.lineWidth = 3 * s; rr(c, 22 * s, 22 * s, W - 44 * s, H - 44 * s, 34 * s); c.stroke();
    // top: date pill + LiveCard stamp
    var tp = 0.6 + 0.4 * eo(k(t, 0, 0.8)); c.globalAlpha = tp; c.font = '700 ' + (tall ? 32 : 28) * s + 'px ' + BF;
    var dt = DP.dateText(e.d), dw = c.measureText(dt).width + 44 * s, dh = (tall ? 58 : 52) * s, dx = 50 * s, dy = (tall ? 70 : 52) * s;
    c.fillStyle = hexA(th.light ? '#ffffff' : '#000000', th.light ? 0.75 : 0.28); rr(c, dx, dy, dw, dh, dh / 2); c.fill();
    c.fillStyle = th.light ? ink : '#ffffff'; c.fillText(dt, dx + 22 * s, dy + dh * 0.68);
    if (spec.A && spec.A.stamp) { var ss = (tall ? 130 : 108) * s; c.drawImage(spec.A.stamp, W - ss - 44 * s, dy - 10 * s, ss, ss); }
    c.globalAlpha = 1;
    // emblem
    var ep = 0.82 + 0.18 * eb(k(t, 0, 1.0)), bob = Math.sin(t * 1.6) * 6 * s;
    c.save(); c.translate(W / 2, ey + bob); c.scale(ep, ep); c.globalAlpha = 1; (EM[th.em] || EM.sunrise)(c, ER, t, th); c.restore(); c.globalAlpha = 1;
    // headline
    var hy = tall ? H * 0.535 : H * 0.53, maxW = W - 150 * s;
    var hf = fit(c, e.h, maxW, 2, (tall ? 104 : 86) * s, 46 * s, HF, '');
    var lh = hf.f * 1.22;
    if (e.kick) { c.save(); var kp = eo(k(t, 0.1, 0.8)); c.globalAlpha = 0.6 + 0.4 * kp; c.font = '700 ' + (tall ? 30 : 24) * s + 'px ' + BF; var kw = c.measureText(e.kick).width + (tall ? 70 : 58) * s, kh = (tall ? 54 : 42) * s, ky = hy - hf.f * 0.92 - kh - (tall ? 22 : 12) * s;
      c.fillStyle = hexA(acc, th.light ? 0.16 : 0.2); rr(c, W / 2 - kw / 2, ky, kw, kh, kh / 2); c.fill(); c.strokeStyle = hexA(acc, 0.7); c.lineWidth = 2 * s; rr(c, W / 2 - kw / 2, ky, kw, kh, kh / 2); c.stroke();
      c.fillStyle = acc; c.beginPath(); c.arc(W / 2 - kw / 2 + kh * 0.55, ky + kh / 2, kh * 0.13 * (1 + 0.3 * Math.sin(t * 6)), 0, 6.28); c.fill();
      c.textAlign = 'center'; c.fillStyle = th.light ? ink : '#ffffff'; c.fillText(e.kick, W / 2 + kh * 0.2, ky + kh * 0.68); c.restore(); }
    hf.L.forEach(function (ln, i) {
      var p = eo(k(t, i * 0.12, 0.7 + i * 0.12));
      c.save(); c.globalAlpha = 0.75 + 0.25 * p; c.font = hf.f + 'px ' + HF; c.textAlign = 'center';
      var y = hy + i * lh + (1 - p) * 24 * s, tw = c.measureText(ln).width;
      var hg = c.createLinearGradient(W / 2 - tw / 2, 0, W / 2 + tw / 2, 0);
      if (th.light) { hg.addColorStop(0, ink); hg.addColorStop(1, ink); } else { hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, acc); }
      c.shadowColor = th.light ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.35)'; c.shadowBlur = 14 * s; c.fillStyle = hg; c.fillText(ln, W / 2, y);
      var sp = ((t - 2.4) % 3.6) / 1.1; // light sweep
      if (t > 2.4 && sp >= 0 && sp <= 1) { c.shadowColor = 'transparent'; c.globalCompositeOperation = 'source-atop'; var cx = W / 2 - tw / 2 + sp * tw * 1.4 - tw * 0.2, sg = c.createLinearGradient(cx - 60 * s, 0, cx + 60 * s, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, th.light ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.7)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillText(ln, W / 2, y); }
      c.restore();
    });
    // divider + message
    var mp = eo(k(t, 0.7, 1.4)), my = hy + (hf.L.length - 1) * lh + (tall ? 70 : 52) * s;
    c.globalAlpha = mp; c.fillStyle = acc; c.save(); c.translate(W / 2, my - (tall ? 22 : 18) * s); c.fillRect(-60 * s * mp, -2 * s, 120 * s * mp, 4 * s); c.rotate(0.785); c.fillRect(-7 * s, -7 * s, 14 * s, 14 * s); c.restore();
    if (e.gm) { c.save(); c.textAlign = 'center'; c.font = '700 ' + (tall ? 28 : 24) * s + 'px ' + BF; c.fillStyle = th.light ? acc : hexA(acc, 0.95); c.fillText('आज का सुविचार', W / 2, my + (tall ? 36 : 26) * s); c.restore(); my += (tall ? 66 : 48) * s; }
    var band = tall && spec.suv && !e.gm && !e.hist;
    var mf = fit(c, e.gm ? '“' + (spec.msg || '') + '”' : (spec.msg || ''), W - 190 * s, band ? 3 : (e.hist ? (tall ? 5 : 4) : (tall ? 4 : 3)), (e.gm ? (tall ? 54 : 42) : tall ? (band ? 40 : 44) : 36) * s, 24 * s, BF, '500');
    c.fillStyle = th.light ? ink : 'rgba(255,255,255,.94)'; c.textAlign = 'center'; c.font = '500 ' + mf.f + 'px ' + BF;
    mf.L.forEach(function (ln, i) { c.fillText(ln, W / 2, my + (tall ? 48 : 38) * s + i * mf.f * 1.42 + (1 - mp) * 20 * s); });
    if (e.src) { c.font = '500 ' + (tall ? 24 : 20) * s + 'px ' + BF; c.fillStyle = th.light ? hexA(ink, 0.65) : 'rgba(255,255,255,.62)'; var sl = fit(c, 'स्रोत: ' + e.src, W - 200 * s, 1, (tall ? 24 : 20) * s, 16 * s, BF, '500'); c.font = '500 ' + sl.f + 'px ' + BF; c.fillText(sl.L[0], W / 2, my + (tall ? 48 : 38) * s + mf.L.length * mf.f * 1.42 + (tall ? 18 : 6) * s); }
    c.textAlign = 'left'; c.globalAlpha = 1;
    if (band) suvBand(c, W, H, t, s, th, spec.suv);
    // footer card
    footer(c, W, H, t, s, tall, th, spec);
    c.restore();
  };
  function suvBand(c, W, H, t, s, th, txt) {
    var p = eo(k(t, 1.5, 2.2)); if (p <= 0) return;
    var bh = 150 * s, bw = W - 140 * s, bx = 70 * s, by = H - 230 * s - 110 * s - bh - 26 * s + (1 - p) * 20 * s;
    c.save(); c.globalAlpha = p; c.fillStyle = th.light ? 'rgba(255,255,255,.72)' : 'rgba(0,0,0,.22)'; rr(c, bx, by, bw, bh, 26 * s); c.fill();
    c.strokeStyle = hexA(th.acc, 0.55); c.lineWidth = 2 * s; rr(c, bx, by, bw, bh, 26 * s); c.stroke();
    c.textAlign = 'center'; c.font = '700 ' + 24 * s + 'px ' + BF; c.fillStyle = th.light ? th.acc : th.acc; c.fillText('आज का सुविचार', W / 2, by + 38 * s);
    var f = fit(c, '“' + txt + '”', bw - 60 * s, 2, 34 * s, 22 * s, BF, '500'); c.font = '500 ' + f.f + 'px ' + BF; c.fillStyle = th.light ? th.ink : '#ffffff';
    var y0 = by + (f.L.length > 1 ? 82 : 98) * s; f.L.forEach(function (ln, i) { c.fillText(ln, W / 2, y0 + i * f.f * 1.35); });
    c.restore();
  }
  function footer(c, W, H, t, s, tall, th, spec) {
    var p = eb(k(t, 1.2, 2.0)); if (p <= 0) return;
    var fh = (tall ? 230 : 172) * s, fw = W - 100 * s, fx = 50 * s, fy = H - fh - (tall ? 110 : 50) * s + (1 - p) * 80 * s;
    c.save(); c.globalAlpha = cl(p * 1.3);
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30 * s; c.shadowOffsetY = 10 * s; c.fillStyle = 'rgba(255,255,255,.96)'; rr(c, fx, fy, fw, fh, 30 * s); c.fill();
    c.shadowColor = 'transparent'; c.fillStyle = th.acc; rr(c, fx, fy, 14 * s, fh, 7 * s); c.fill();
    var w = spec.who || {}, pr = fh * 0.34, pcx = fx + 40 * s + pr, pcy = fy + fh / 2, tx = pcx + pr + 30 * s, tmax = fx + fw - tx - 28 * s;
    if (spec.brand || !w.name) {
      if (spec.A && spec.A.mark) { var mw = fh * 0.95, mh = mw * spec.A.mark.height / spec.A.mark.width; c.drawImage(spec.A.mark, fx + 32 * s, pcy - mh / 2, mw, mh); tx = fx + 52 * s + mw; tmax = fx + fw - tx - 28 * s; }
      c.fillStyle = '#c4161c'; c.font = '700 ' + (tall ? 56 : 44) * s + 'px ' + BF; c.fillText('LiveCard', tx, pcy - (tall ? 26 : 20) * s);
      c.fillStyle = '#333'; var f2 = fit(c, 'अपना डिजिटल विज़िटिंग कार्ड बनाएँ', tmax, 1, (tall ? 34 : 28) * s, 20 * s, BF, '500'); c.fillText(f2.L[0], tx, pcy + (tall ? 20 : 16) * s);
      c.fillStyle = '#c4161c'; c.font = '700 ' + (tall ? 34 : 28) * s + 'px ' + BF; c.fillText('livecard.in', tx, pcy + (tall ? 64 : 52) * s);
    } else {
      c.save(); c.beginPath(); c.arc(pcx, pcy, pr + 5 * s, 0, 6.28); c.fillStyle = th.acc; c.fill(); c.beginPath(); c.arc(pcx, pcy, pr, 0, 6.28); c.clip();
      if (w.photo) { var iw = w.photo.width, ih = w.photo.height, sc = Math.max(pr * 2 / iw, pr * 2 / ih); c.drawImage(w.photo, pcx - iw * sc / 2, pcy - ih * sc / 2, iw * sc, ih * sc); }
      else { c.fillStyle = '#c4161c'; c.fillRect(pcx - pr, pcy - pr, pr * 2, pr * 2); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 ' + pr * 0.9 + 'px ' + BF; c.fillText(String(w.name).trim().charAt(0).toUpperCase(), pcx, pcy + pr * 0.32); c.textAlign = 'left'; }
      c.restore();
      var lines = [], big = (tall ? 46 : 38) * s, mid = (tall ? 32 : 27) * s;
      var n1 = fit(c, w.name, tmax, 1, big, 26 * s, BF, '700'); c.fillStyle = '#16161e'; c.font = '700 ' + n1.f + 'px ' + BF;
      var has2 = !!w.biz, cy0 = pcy - (has2 ? (tall ? 36 : 28) : (tall ? 16 : 12)) * s;
      c.fillText(n1.L[0], tx, cy0);
      if (has2) { var b1 = fit(c, w.biz, tmax, 1, mid, 20 * s, BF, '500'); c.fillStyle = '#4b4b57'; c.font = '500 ' + b1.f + 'px ' + BF; c.fillText(b1.L[0], tx, cy0 + (tall ? 44 : 36) * s); }
      var y3 = cy0 + (has2 ? (tall ? 92 : 74) : (tall ? 52 : 44)) * s, x3 = tx;
      c.font = '700 ' + mid + 'px ' + BF;
      if (w.mob) { phoneIco(c, x3 + mid * 0.45, y3 - mid * 0.33, mid * 0.42, th.acc); c.fillStyle = '#16161e'; var mt = String(w.mob); c.fillText(mt, x3 + mid * 1.05, y3); x3 += mid * 1.05 + c.measureText(mt).width + mid * 0.8; }
      if (w.link) { var room = fx + fw - 28 * s - x3 - mid * 1.05, lt = w.link; c.font = '500 ' + mid * 0.9 + 'px ' + BF; if (c.measureText(lt).width > room) { x3 = tx; y3 += mid * 1.25; room = tmax - mid * 1.05; } while (lt.length > 8 && c.measureText(lt).width > room) lt = lt.slice(0, -2); if (room > mid * 3) { globeIco(c, x3 + mid * 0.45, y3 - mid * 0.33, mid * 0.42, th.acc); c.fillStyle = '#c4161c'; c.fillText(lt, x3 + mid * 1.05, y3); } }
    }
    /* 28 Dec 2026 (नेता जी पैक): supporter's post: representative in the box, the supporter's name on a ribbon above it */
    if (w.by && !spec.brand) { var bt = String(w.by).slice(0, 60), bf = (tall ? 30 : 26) * s; c.font = '700 ' + bf + 'px ' + BF; var bw = Math.min(fw - 60 * s, c.measureText(bt).width + 56 * s), bh = bf * 1.75, bx = fx + 30 * s, by = fy - bh * 0.62;
      c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 16 * s; c.fillStyle = th.acc; rr(c, bx, by, bw, bh, bh / 2); c.fill(); c.shadowColor = 'transparent';
      var bq = fit(c, bt, bw - 48 * s, 1, bf, 18 * s, BF, '700'); c.font = '700 ' + bq.f + 'px ' + BF; var ah = String(th.acc || '#c4161c').replace('#', ''), al = ah.length === 6 ? (0.2126 * parseInt(ah.slice(0, 2), 16) + 0.7152 * parseInt(ah.slice(2, 4), 16) + 0.0722 * parseInt(ah.slice(4, 6), 16)) / 255 : 0; c.fillStyle = al > 0.6 ? '#1d1d26' : '#ffffff'; c.textAlign = 'left'; c.fillText(bq.L[0], bx + 24 * s, by + bh / 2 + bq.f * 0.36); }
    c.restore();
    if (tall) { c.save(); c.globalAlpha = cl(p); c.textAlign = 'center'; c.font = '500 ' + 26 * s + 'px ' + BF; c.fillStyle = th.light ? hexA(th.ink, 0.7) : 'rgba(255,255,255,.75)'; c.fillText('LiveCard से बनाएँ अपना डिजिटल कार्ड · livecard.in', W / 2, H - 58 * s); c.restore(); }
  }
  function phoneIco(c, x, y, r, col) { c.save(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.28); c.fill(); c.translate(x, y); c.rotate(-0.6); c.fillStyle = '#fff'; rr(c, -r * 0.18, -r * 0.55, r * 0.36, r * 1.1, r * 0.12); c.fill(); c.restore(); }
  function globeIco(c, x, y, r, col) { c.save(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.28); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = r * 0.13; c.beginPath(); c.arc(x, y, r * 0.55, 0, 6.28); c.moveTo(x - r * 0.55, y); c.lineTo(x + r * 0.55, y); c.moveTo(x, y - r * 0.55); c.quadraticCurveTo(x + r * 0.45, y, x, y + r * 0.55); c.quadraticCurveTo(x - r * 0.45, y, x, y - r * 0.55); c.stroke(); c.restore(); }

  /* ---------- caption ---------- */
  DP.caption = function (spec) {
    var e = spec.e, w = spec.who || {}, L = [e.kick ? e.kick + ': ' + e.h : e.h, '', e.gm ? 'आज का सुविचार: ' + (spec.msg || '') : (spec.msg || '')];
    if (e.src) L.push('', 'स्रोत: ' + e.src);
    if (spec.suv && !e.gm && !e.hist) L.push('', 'आज का सुविचार: ' + spec.suv);
    if (spec.brand || !w.name) { L.push('', 'अपना डिजिटल विज़िटिंग कार्ड बनाएँ, अभी फ़्री: https://livecard.in'); }
    else if (w.by) { L.push('', w.by, w.name + (w.biz ? ', ' + w.biz : '')); if (w.link && /\/v\//.test(w.link)) L.push('डिजिटल कार्ड: https://' + w.link.replace(/^https?:\/\//, '')); if (w.post) L.push('आप भी अपने नाम से पोस्ट बनाएँ: ' + w.post); }
    else { L.push('', '- ' + w.name + (w.biz ? ', ' + w.biz : '')); if (w.mob) L.push('मोबाइल: ' + w.mob); if (w.link && !/^(https?:\/\/)?(www\.)?livecard\.in\/?$/i.test(w.link)) L.push('मेरा डिजिटल कार्ड: https://' + w.link.replace(/^https?:\/\//, '')); L.push('अपना डिजिटल कार्ड बनाएँ: https://livecard.in'); }
    L.push('', (e.tag ? e.tag + ' ' : '') + '#LiveCard');
    return L.join('\n');
  };

  /* ---------- music: soft, short, made on the phone ---------- */
  function music(ac, dest, dur, calm, at) {
    var now = at || 0, m = ac.createGain(); m.gain.setValueAtTime(0.0001, now); m.connect(dest);
    m.gain.linearRampToValueAtTime(calm ? 0.5 : 0.7, now + 0.6); m.gain.setValueAtTime(calm ? 0.5 : 0.7, now + dur - 1.2); m.gain.linearRampToValueAtTime(0.0001, now + dur);
    function f(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    function note(n, st, du, type, vol) { var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f(n); g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(vol, st + (type === 'sine' ? 0.01 : 0.3)); g.gain.exponentialRampToValueAtTime(0.0008, st + du); o.connect(g); g.connect(m); o.start(st); o.stop(st + du + 0.05); }
    var prog = calm ? [[57, 60, 64], [53, 57, 60], [55, 59, 62], [57, 60, 64]] : [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]];
    var bar = dur / 4;
    for (var b = 0; b < 4; b++) { prog[b].forEach(function (n) { note(n, now + b * bar, bar + 0.4, 'triangle', 0.05); }); note(prog[b][0] - 12, now + b * bar, bar, 'sine', 0.12);
      if (!calm) for (var q = 0; q < 4; q++) note(prog[b][q % 3] + 12 + (q === 3 ? 12 : 0), now + b * bar + q * bar / 4, 1.2, 'sine', 0.05); else note(prog[b][2] + 12, now + b * bar + bar / 2, 1.6, 'sine', 0.04); }
  }

  /* ---------- LiveCard splash (end card on every video / GIF) ----------
     Dec 28 2026 (John): "Video Or GIF ... Jinme Last me Livecard ki Splash Chale". */
  DP.SPL = 1.8;
  DP.splash = function (c, W, H, t, A) { c.save(); try { splash(c, W, H, t, A); } finally { c.restore(); } };
  function splash(c, W, H, t, A) {
    var s = Math.min(W, H) / 720, cx = W / 2, cy = H * (H / W > 1.4 ? 0.42 : 0.4);
    var g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.75);
    g.addColorStop(0, '#e8262e'); g.addColorStop(0.5, '#b10f17'); g.addColorStop(1, '#4a0408');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    /* slow light rays */
    c.save(); c.translate(cx, cy); c.rotate(t * 0.35); c.globalAlpha = 0.09;
    for (var r = 0; r < 12; r++) { c.rotate(Math.PI / 6); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-60 * s, -H); c.lineTo(60 * s, -H); c.closePath(); c.fill(); }
    c.restore(); c.globalAlpha = 1;
    /* sparkles */
    for (var k2 = 0; k2 < 26; k2++) { var a = (k2 * 137.5) % 360 * Math.PI / 180, d = (120 + (k2 * 53) % 260) * s + t * 30 * s, tw = 0.5 + 0.5 * Math.sin(t * 6 + k2);
      c.globalAlpha = cl(t * 2.5) * tw * 0.8; c.fillStyle = k2 % 3 ? '#ffffff' : '#ffd36b'; c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, (1.6 + (k2 % 3)) * s, 0, 6.28); c.fill(); }
    c.globalAlpha = 1;
    /* logo pop with a soft ring pulse */
    var p = cl(t / 0.55), sc = p < 1 ? 0.55 + 0.45 * (1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)) : 1, R = 150 * s;
    var ring = cl((t - 0.3) / 0.9);
    if (ring > 0 && ring < 1) { c.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - ring)) + ')'; c.lineWidth = 6 * s; c.beginPath(); c.arc(cx, cy, R * (1.05 + ring * 0.6), 0, 6.28); c.stroke(); }
    c.save(); c.translate(cx, cy); c.scale(sc, sc); c.globalAlpha = cl(t / 0.25);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40 * s; c.shadowOffsetY = 14 * s;
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, R, 0, 6.28); c.fill(); c.shadowColor = 'transparent';
    if (A && A.logo) c.drawImage(A.logo, -R * 0.96, -R * 0.96, R * 1.92, R * 1.92);
    else if (A && A.stamp) c.drawImage(A.stamp, -R * 0.96, -R * 0.96, R * 1.92, R * 1.92);
    c.restore(); c.globalAlpha = 1;
    /* wordmark, line and link */
    c.textAlign = 'center'; c.textBaseline = 'middle';
    var y1 = cy + R + 78 * s, q1 = eo(cl((t - 0.35) / 0.45));
    c.globalAlpha = q1; c.fillStyle = '#ffffff'; c.font = '700 ' + Math.round(76 * s) + 'px ' + BF; c.fillText('LiveCard', cx, y1 + (1 - q1) * 30 * s);
    var q2 = eo(cl((t - 0.6) / 0.45));
    c.globalAlpha = q2 * 0.95; c.font = '500 ' + Math.round(31 * s) + 'px ' + BF; c.fillText('अपना डिजिटल विज़िटिंग कार्ड बनाएँ', cx, y1 + 66 * s + (1 - q2) * 20 * s);
    var q3 = eo(cl((t - 0.85) / 0.45));
    if (q3 > 0) { c.globalAlpha = q3; var pw = 300 * s, ph = 64 * s, px = cx - pw / 2, py = y1 + 112 * s;
      c.fillStyle = '#ffffff'; rr(c, px, py, pw, ph, ph / 2); c.fill();
      c.fillStyle = '#b10f17'; c.font = '700 ' + Math.round(32 * s) + 'px ' + BF; c.fillText('livecard.in', cx, py + ph / 2 + 2 * s);
      /* light sweep over the pill */
      var sw = cl((t - 1.15) / 0.5); if (sw > 0 && sw < 1) { c.save(); rr(c, px, py, pw, ph, ph / 2); c.clip(); var lx = px - 80 * s + (pw + 160 * s) * sw, lg = c.createLinearGradient(lx - 50 * s, 0, lx + 50 * s, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,220,220,.8)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = lg; c.fillRect(px, py, pw, ph); c.restore(); } }
    c.globalAlpha = 1;
  }
  /* one function that draws any moment of the whole clip: the post, then a short cross-fade into the splash */
  DP.clip = function (body, bodyDur, A) {
    var X = 0.3;
    return { dur: bodyDur + DP.SPL, draw: function (c, W, H, t) {
      if (t < bodyDur) { body(c, W, H, t); return; }
      var u = t - bodyDur;
      if (u < X) { body(c, W, H, bodyDur); c.save(); c.globalAlpha = u / X; DP.splash(c, W, H, u, A); c.restore(); return; }
      DP.splash(c, W, H, u, A);
    } };
  };
  DP.postClip = function (spec) { return DP.clip(function (c, W, H, t) { DP.draw(c, W, H, t, spec); }, DP.DUR, spec.A); };
  /* a still picture (like a greeting card) as a gentle animated clip: slow zoom, shine and sparkles */
  DP.imageClip = function (im, A, bg) {
    return DP.clip(function (c, W, H, t) {
      c.fillStyle = bg || '#1c1020'; c.fillRect(0, 0, W, H);
      var k = Math.min(W / im.width, H / im.height), z = 1 + 0.05 * eo(cl(t / 5.5)), w = im.width * k * z, h = im.height * k * z, p = cl(t / 0.5);
      if (w < W || h < H) { var kb = Math.max(W / im.width, H / im.height) * 1.1; c.save(); c.filter = 'blur(' + Math.round(W / 40) + 'px) brightness(.55)'; c.drawImage(im, (W - im.width * kb) / 2, (H - im.height * kb) / 2, im.width * kb, im.height * kb); c.restore(); c.filter = 'none'; }
      c.globalAlpha = p; c.drawImage(im, (W - w) / 2, (H - h) / 2 + (1 - eo(p)) * 30, w, h); c.globalAlpha = 1;
      var sw = (t % 3.2) / 3.2, lx = -W * 0.4 + W * 1.8 * sw, lg = c.createLinearGradient(lx - W * 0.15, 0, lx + W * 0.15, H * 0.3);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.16)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      c.save(); c.beginPath(); c.rect((W - w) / 2, (H - h) / 2, w, h); c.clip(); c.fillStyle = lg; c.fillRect(0, 0, W, H); c.restore();
      for (var i = 0; i < 18; i++) { var x = ((i * 97) % 100) / 100 * W, y = (((i * 61) % 100) / 100 * H + t * 40 * (1 + i % 3)) % H, tw = 0.5 + 0.5 * Math.sin(t * 5 + i);
        c.globalAlpha = tw * 0.7 * p; c.fillStyle = i % 2 ? '#ffffff' : '#ffd36b'; c.beginPath(); c.arc(x, y, (1.5 + i % 3) * W / 720, 0, 6.28); c.fill(); }
      c.globalAlpha = 1;
    }, 5.5, A);
  };

  /* ---------- export ---------- */
  DP.still = function (spec, W, H, fmt) {
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; DP.draw(cv.getContext('2d'), W, H, DP.DUR, spec);
    var mime = fmt === 'image/png' ? 'image/png' : 'image/jpeg';
    return new Promise(function (res, rej) { try { cv.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, mime, mime === 'image/jpeg' ? 0.92 : undefined); } catch (e) { rej(e); } });
  };
  /* MP4 straight on the phone (WebCodecs). Returns null when the phone can't, so the caller can try DP.recordClip.
     Dec 28 2026 (John: "वीडियो की क्वालिटी डल आ रही है, 720p"): High/Main profile first, ~6 Mbps, quality mode.
     About 4-5 MB for the whole clip, well inside WhatsApp's status limit. */
  DP.mp4Clip = async function (clip, W, H, prog, withMusic, calm) {
    if (!window.VideoEncoder || !window.VideoFrame || !window.Mp4Muxer) return null;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
    var fps = 30, br = Math.min(8e6, Math.round(W * H * 6.5)), vcs = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028', 'avc1.4d001f', 'avc1.42001f'], vc = null, xo = null;
    var X1 = { bitrateMode: 'variable', latencyMode: 'quality' };
    outer: for (var xi = 0; xi < 2; xi++) for (var i = 0; i < vcs.length; i++) { try { var cf = { codec: vcs[i], width: W, height: H, bitrate: br, framerate: fps }; if (xi === 0) for (var k in X1) cf[k] = X1[k]; var q = await VideoEncoder.isConfigSupported(cf); if (q && q.supported) { vc = vcs[i]; xo = xi === 0 ? X1 : null; break outer; } } catch (e) { } }
    if (!vc) return null;
    var SR = 48000, ab = null, acodec = null, DUR = clip.dur;
    if (withMusic && window.AudioEncoder && window.OfflineAudioContext) {
      try { var oc = new OfflineAudioContext(2, Math.ceil(SR * DUR), SR); music(oc, oc.destination, DUR, calm); ab = await oc.startRendering(); } catch (e) { ab = null; }
      /* AAC only: WhatsApp may refuse other audio in MP4; without AAC the video stays silent */ if (ab) for (var cc of [['mp4a.40.2', 'aac']]) { try { var qa = await AudioEncoder.isConfigSupported({ codec: cc[0], sampleRate: SR, numberOfChannels: 2, bitrate: 96000 }); if (qa && qa.supported) { acodec = cc; break; } } catch (e) { } }
    }
    var target = new Mp4Muxer.ArrayBufferTarget(), opt = { target: target, video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' };
    if (acodec) opt.audio = { codec: acodec[1], numberOfChannels: 2, sampleRate: SR };
    var mux = new Mp4Muxer.Muxer(opt), err = null;
    var ve = new VideoEncoder({ output: function (ch, meta) { mux.addVideoChunk(ch, meta); }, error: function (e) { err = e; } });
    var vcfg = { codec: vc, width: W, height: H, bitrate: br, framerate: fps, avc: { format: 'avc' } }; if (xo) for (var k2 in xo) vcfg[k2] = xo[k2];
    ve.configure(vcfg);
    var N = Math.round(DUR * fps);
    for (var f = 0; f < N; f++) {
      if (err) throw err; clip.draw(c, W, H, f / fps);
      var vf = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(vf, { keyFrame: f % 60 === 0 }); vf.close();
      if (f % 6 === 0) { prog && prog(f / N * 0.92); await new Promise(function (r) { setTimeout(r, 0); }); }
      while (ve.encodeQueueSize > 6) await new Promise(function (r) { setTimeout(r, 4); });
    }
    await ve.flush(); ve.close(); if (err) throw err;
    if (acodec) {
      var ae = new AudioEncoder({ output: function (ch, meta) { mux.addAudioChunk(ch, meta); }, error: function (e) { err = e; } });
      ae.configure({ codec: acodec[0], sampleRate: SR, numberOfChannels: 2, bitrate: 96000 });
      var Lc = ab.getChannelData(0), Rc = ab.getChannelData(1), CH = SR / 10;
      for (var o = 0; o < Lc.length; o += CH) { var n = Math.min(CH, Lc.length - o), buf = new Float32Array(n * 2); buf.set(Lc.subarray(o, o + n), 0); buf.set(Rc.subarray(o, o + n), n);
        var ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(o * 1e6 / SR), data: buf }); ae.encode(ad); ad.close(); }
      await ae.flush(); ae.close(); if (err) throw err;
    }
    prog && prog(1); mux.finalize(); return new Blob([target.buffer], { type: 'video/mp4' });
  };
  DP.mp4 = function (spec, W, H, prog, withMusic) { return DP.mp4Clip(DP.postClip(spec), W, H, prog, withMusic, DP.theme(spec.e).calm); };
  /* Fallback: real-time recording (older phones). May give WEBM on some browsers. */
  DP.recordClip = async function (clip, W, H, prog, withMusic, calm) {
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
    if (!window.MediaRecorder || !cv.captureStream) return null;
    var L = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], mime = '';
    for (var i = 0; i < L.length; i++) { try { if (MediaRecorder.isTypeSupported(L[i])) { mime = L[i]; break; } } catch (e) { } }
    clip.draw(c, W, H, 0);
    var DUR = clip.dur, st = cv.captureStream(30), ac = null;
    if (withMusic) try { ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume(); var d = ac.createMediaStreamDestination(); music(ac, d, DUR, calm, ac.currentTime + 0.05); d.stream.getAudioTracks().forEach(function (tk) { st.addTrack(tk); }); } catch (e) { }
    var rec; try { rec = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: Math.min(8e6, Math.round(W * H * 6.5)) } : {}); } catch (e) { rec = new MediaRecorder(st); }
    var ch = []; rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) ch.push(ev.data); };
    var done = new Promise(function (r) { rec.onstop = r; }); rec.start(500);
    var t0 = performance.now();
    await new Promise(function (res) { function step() { var t = (performance.now() - t0) / 1000; if (t >= DUR) { clip.draw(c, W, H, DUR - 0.01); res(); return; } clip.draw(c, W, H, t); prog && prog(t / DUR); requestAnimationFrame(step); } step(); });
    await new Promise(function (r) { setTimeout(r, 250); }); rec.stop(); await done; try { ac && ac.close(); } catch (e) { }
    var type = (rec.mimeType || mime || 'video/webm').split(';')[0]; return new Blob(ch, { type: type });
  };
  DP.record = function (spec, W, H, prog, withMusic) { return DP.recordClip(DP.postClip(spec), W, H, prog, withMusic, DP.theme(spec.e).calm); };
  /* GIF made on the phone (gifenc, MIT). Dec 28 2026 (John: "Pics na bane Image ki jagah GIF").
     Small size and 12 frames a second keep it light for WhatsApp; one shared palette keeps colours steady. */
  DP.gifClip = async function (clip, W, H, prog) {
    var G = window.gifenc; if (!G) throw new Error('gifenc');
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d', { willReadFrequently: true });
    var fps = 10, N = Math.round(clip.dur * fps), delay = Math.round(1000 / fps);
    /* palette from a few moments across the clip, splash included */
    var picks = [0.12, 0.35, 0.6, 0.85, 0.97], S = new Uint8ClampedArray(W * H * 4 * picks.length);
    for (var i = 0; i < picks.length; i++) { clip.draw(c, W, H, clip.dur * picks[i]); S.set(c.getImageData(0, 0, W, H).data, i * W * H * 4); }
    var pal = G.quantize(S, 256, { format: 'rgb565' }), enc = G.GIFEncoder();
    for (var f = 0; f < N; f++) {
      clip.draw(c, W, H, f / fps);
      var d = c.getImageData(0, 0, W, H).data, ix = G.applyPalette(d, pal, 'rgb565');
      enc.writeFrame(ix, W, H, f === 0 ? { palette: pal, delay: delay, repeat: 0 } : { delay: f === N - 1 ? 1500 : delay });
      if (f % 3 === 0) { prog && prog(f / N); await new Promise(function (r) { setTimeout(r, 0); }); }
    }
    enc.finish(); prog && prog(1);
    return new Blob([enc.bytes()], { type: 'image/gif' });
  };
  DP.gif = function (spec, W, H, prog) { return DP.gifClip(DP.postClip(spec), W, H, prog); };
})();
