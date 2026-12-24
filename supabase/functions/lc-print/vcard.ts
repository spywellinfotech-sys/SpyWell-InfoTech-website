// @ts-nocheck
// LiveCard visiting card designs (John 24 Dec 2026: "Sab ke alag alag Design hone chahiye, inme Quality achhi nahi hai").
// Each live card gets its own business-card design (85 x 54 mm, landscape): its own layout + colour set (picked from the card,
// so the same card always looks the same), with the person's name, designation, business, phone, email, address, website,
// photo or logo. Back: QR to the card, LiveCard badge, link, LiveCard ID.
// Everything is vector (text = HarfBuzz-shaped Baloo 2 outlines, kept once per glyph as form XObjects) and images are
// embedded as they come (photos ~300 dpi at card size). One A4 page per card: front and back shown 2x.
// Everything is written into one raw content stream per page (fast enough for the edge function's CPU limit).
// a: { fontXB, fontB, badge (jpg), cards: [{ name, desig, business, mobile, mobile2, email, web, addr, dealsin, tagline,
//      code, lcid, url, photo: {bytes, type, pos}, logo: {bytes, type} }], cover: bool, total, when, startIndex }
export async function buildVisitingPdf(lib, a) {
  const { PDFDocument, hb, qrcode } = lib;
  const A4W = 595.28, A4H = 841.89, MM = 72 / 25.4;
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard visiting card designs'); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
  const badge = a.badge ? await doc.embedJpg(a.badge) : null;

  // ---------- text (HarfBuzz, script runs, glyph XObjects) ----------
  const hbf = {}; for (const k of ['xb', 'b']) { const face = new hb.Face(new hb.Blob(k === 'xb' ? a.fontXB : a.fontB)); hbf[k] = { font: new hb.Font(face), upem: face.upem || 1000 }; }
  const DEV = /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF\u200C\u200D]/, NEUTRAL = /[\s.,:;·\-–—()\/&'"!?0-9×+@|]/;
  function runs(txt) {
    const out = []; let cur = '', dev = null;
    for (const ch of Array.from(txt)) {
      const d = DEV.test(ch) ? true : NEUTRAL.test(ch) ? null : false;
      if (d === null || dev === null || d === dev) { cur += ch; if (d !== null) dev = d; } else { out.push(cur); cur = ch; dev = d; }
    }
    if (cur) out.push(cur);
    return out;
  }
  const memo = new Map();
  function shape(k, txt) {
    const key = k + '\u0000' + txt; if (memo.has(key)) return memo.get(key);
    const f = hbf[k]; let adv = 0; const gl = [];
    for (const part of runs(txt)) {
      const buf = new hb.Buffer(); buf.addText(part); buf.guessSegmentProperties(); hb.shape(f.font, buf);
      const inf = buf.getGlyphInfos(), pos = buf.getGlyphPositions();
      inf.forEach((g, i) => { gl.push({ d: f.font.glyphToPath(g.codepoint), x: adv + pos[i].xOffset, y: pos[i].yOffset }); adv += pos[i].xAdvance; });
      if (buf.destroy) buf.destroy();
    }
    const r = { adv: adv / f.upem, gl, upem: f.upem }; memo.set(key, r); return r;
  }
  const gcache = new Map(), gref = new Map();
  function gparse(d) {
    if (gcache.has(d)) return gcache.get(d);
    const out = [], re = /([MLQCZ])|(-?[\d.]+(?:e-?\d+)?)/g; let m, cur = null;
    while ((m = re.exec(d))) { if (m[1]) { cur = [m[1]]; out.push(cur); } else if (cur) cur.push(+m[2]); }
    gcache.set(d, out); return out;
  }
  function glyphRef(d) {
    let ref = gref.get(d); if (ref) return ref;
    let o = '', cx = 0, cy = 0;
    for (const s of gparse(d)) {
      if (s[0] === 'M') { o += `${s[1]} ${s[2]} m\n`; cx = s[1]; cy = s[2]; }
      else if (s[0] === 'L') { o += `${s[1]} ${s[2]} l\n`; cx = s[1]; cy = s[2]; }
      else if (s[0] === 'Q') { const [, x1, y1, x2, y2] = s; o += `${(cx + 2 / 3 * (x1 - cx)).toFixed(1)} ${(cy + 2 / 3 * (y1 - cy)).toFixed(1)} ${(x2 + 2 / 3 * (x1 - x2)).toFixed(1)} ${(y2 + 2 / 3 * (y1 - y2)).toFixed(1)} ${x2} ${y2} c\n`; cx = x2; cy = y2; }
      else if (s[0] === 'C') { o += `${s[1]} ${s[2]} ${s[3]} ${s[4]} ${s[5]} ${s[6]} c\n`; cx = s[5]; cy = s[6]; }
      else if (s[0] === 'Z') o += 'h\n';
    }
    ref = doc.context.register(doc.context.flateStream(o + 'f\n', { Type: 'XObject', Subtype: 'Form', BBox: [-2000, -2000, 4000, 4000] }));
    gref.set(d, ref); return ref;
  }

  // ---------- page writer ----------
  const pages = [];
  function newPage() {
    const page = doc.addPage([A4W, A4H]), names = new Map();
    const P = { page, ops: [], xo(key, ref) { let n = names.get(key); if (!n) { n = String(page.node.newXObject('X', ref)); names.set(key, n); } return n; } };
    pages.push(P); return P;
  }
  const hexrgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const col = (h) => hexrgb(h).map((v) => v.toFixed(3)).join(' ');
  const n2 = (v) => v.toFixed(2);

  // a "canvas" over a page region: card coordinates in mm (top-left origin), zoom z
  // k = pt per unit (card: MM * zoom, page: 1), tz = text zoom (card: zoom, page: 1)
  function canvas(P, ox, oy, k, tz) {
    const upt = tz / k, z = tz, X = (x) => ox + x * k, Y = (y) => A4H - (oy + y * k);
    const C = {
      k, X, Y,
      rect(x, y, w, h, c) { P.ops.push(`${col(c)} rg ${n2(X(x))} ${n2(Y(y + h))} ${n2(w * k)} ${n2(h * k)} re f\n`); },
      rrect(x, y, w, h, r, c, stroke, sw) { P.ops.push(`${stroke ? col(c) + ' RG ' + n2(sw * k) + ' w' : col(c) + ' rg'} ${rrPath(x, y, w, h, r)} ${stroke ? 'S' : 'f'}\n`); },
      circle(cx, cy, r, c) { P.ops.push(`${col(c)} rg ${circPath(cx, cy, r)} f\n`); },
      ring(cx, cy, r, c, sw) { P.ops.push(`${col(c)} RG ${n2(sw * k)} w ${circPath(cx, cy, r)} S\n`); },
      poly(pts, c) { P.ops.push(`${col(c)} rg ${pts.map((p, i) => `${n2(X(p[0]))} ${n2(Y(p[1]))} ${i ? 'l' : 'm'}`).join(' ')} h f\n`); },
      line(x1, y1, x2, y2, c, sw) { P.ops.push(`${col(c)} RG ${n2(sw * k)} w 1 J ${n2(X(x1))} ${n2(Y(y1))} m ${n2(X(x2))} ${n2(Y(y2))} l S\n`); },
      // image: cover-fit into a box (x, y, w, h); clip 'circle' | 'rrect' | null; pos = vertical focus 0..100
      image(img, x, y, w, h, clip, pos = 50, r = 2) {
        if (!img) return;
        const iw = img.width, ih = img.height, s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
        const dx = x + (w - dw) / 2, dy = y + (h - dh) * (pos / 100);
        const nm = P.xo(img, img.ref);
        const cl = clip === 'circle' ? circPath(x + w / 2, y + h / 2, Math.min(w, h) / 2) + ' W n' : clip === 'rrect' ? rrPath(x, y, w, h, r) + ' W n' : `${n2(X(x))} ${n2(Y(y + h))} ${n2(w * k)} ${n2(h * k)} re W n`;
        P.ops.push(`q ${cl} q ${n2(dw * k)} 0 0 ${n2(dh * k)} ${n2(X(dx))} ${n2(Y(dy + dh))} cm ${nm} Do Q Q\n`);
      },
      // contain-fit (logos)
      imageFit(img, x, y, w, h) {
        if (!img) return;
        const s = Math.min(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s, dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
        P.ops.push(`q ${n2(dw * k)} 0 0 ${n2(dh * k)} ${n2(X(dx))} ${n2(Y(dy + dh))} cm ${P.xo(img, img.ref)} Do Q\n`);
      },
      width(f, t, pt) { return shape(f, String(t || '')).adv * pt * upt; }, // in canvas units
      fit(f, t, pt, maxw, min = 4.5) { while (pt > min && C.width(f, t, pt) > maxw) pt -= 0.25; return pt; },
      // text: baseline y (mm), size pt at real card size; align l/c/r within [x, x+w]
      text(f, t, x, y, pt, c, align = 'l', w = 0) {
        t = String(t || '').trim(); if (!t) return;
        const sh = shape(f, t), sc = pt * z / sh.upem, tw = sh.adv * pt * upt;
        const lx = align === 'c' ? x + (w - tw) / 2 : align === 'r' ? x + w - tw : x;
        let o = `q ${col(c)} rg\n`;
        for (const g of sh.gl) {
          if (!g.d) continue;
          const nm = P.xo(g.d, glyphRef(g.d));
          o += `q ${sc.toFixed(5)} 0 0 ${sc.toFixed(5)} ${n2(X(lx) + g.x * sc)} ${n2(Y(y) + g.y * sc)} cm ${nm} Do Q\n`;
        }
        P.ops.push(o + 'Q\n');
      },
      // wrap into at most `max` lines that fit w (shrinks the size first)
      lines(f, t, pt, w, max, min = 5) {
        t = String(t || '').replace(/\s+/g, ' ').trim(); if (!t) return { pt, ls: [] };
        for (let s = pt; s >= min; s -= 0.25) {
          const words = t.split(' '), ls = []; let cur = '';
          for (const wd of words) { const nx = cur ? cur + ' ' + wd : wd; if (C.width(f, nx, s) <= w || !cur) cur = nx; else { ls.push(cur); cur = wd; } }
          if (cur) ls.push(cur);
          if (ls.length <= max && ls.every((l) => C.width(f, l, s) <= w)) return { pt: s, ls };
        }
        const words = t.split(' '), ls = []; let cur = '';
        for (const wd of words) { const nx = cur ? cur + ' ' + wd : wd; if (C.width(f, nx, min) <= w || !cur) cur = nx; else { ls.push(cur); cur = wd; } }
        if (cur) ls.push(cur);
        const out = ls.slice(0, max); if (ls.length > max) out[max - 1] = out[max - 1].replace(/.{0,2}$/, '…');
        return { pt: min, ls: out };
      },
      qr(url, x, y, size, c = '#000000') {
        const q = qrcode(0, 'M'); q.addData(String(url)); q.make();
        const n = q.getModuleCount(), cell = size / n; let o = `${col(c)} rg\n`;
        for (let r = 0; r < n; r++) { let cs = -1; for (let cc = 0; cc <= n; cc++) { const dk = cc < n && q.isDark(r, cc); if (dk && cs < 0) cs = cc; if (!dk && cs >= 0) { o += `${n2(X(x + cs * cell))} ${n2(Y(y + (r + 1) * cell))} ${n2((cc - cs) * cell * k + 0.03)} ${n2(cell * k + 0.03)} re\n`; cs = -1; } } }
        P.ops.push(o + 'f\n');
      },
      clipBegin(x, y, w, h, r) { P.ops.push(`q ${r ? rrPath(x, y, w, h, r) : `${n2(X(x))} ${n2(Y(y + h))} ${n2(w * k)} ${n2(h * k)} re`} W n\n`); },
      clipEnd() { P.ops.push('Q\n'); },
    };
    function circPath(cx, cy, r) {
      const m = 0.5523 * r, p = (x, y) => `${n2(X(x))} ${n2(Y(y))}`;
      return `${p(cx + r, cy)} m ${p(cx + r, cy - m)} ${p(cx + m, cy - r)} ${p(cx, cy - r)} c ${p(cx - m, cy - r)} ${p(cx - r, cy - m)} ${p(cx - r, cy)} c ${p(cx - r, cy + m)} ${p(cx - m, cy + r)} ${p(cx, cy + r)} c ${p(cx + m, cy + r)} ${p(cx + r, cy + m)} ${p(cx + r, cy)} c h`;
    }
    function rrPath(x, y, w, h, r) {
      const m = 0.5523 * r, p = (a, b) => `${n2(X(a))} ${n2(Y(b))}`;
      return `${p(x + r, y)} m ${p(x + w - r, y)} l ${p(x + w - r + m, y)} ${p(x + w, y + r - m)} ${p(x + w, y + r)} c ${p(x + w, y + h - r)} l ${p(x + w, y + h - r + m)} ${p(x + w - r + m, y + h)} ${p(x + w - r, y + h)} c ${p(x + r, y + h)} l ${p(x + r - m, y + h)} ${p(x, y + h - r + m)} ${p(x, y + h - r)} c ${p(x, y + r)} l ${p(x, y + r - m)} ${p(x + r - m, y)} ${p(x + r, y)} c h`;
    }
    return C;
  }

  // ---------- design system ----------
  const PAL = [
    { p: '#7a0a10', a: '#d4141c', l: '#fff4f4', t: '#1f2430', g: '#f2c94c' },   // LiveCard wine / red
    { p: '#0b1f3a', a: '#c9a227', l: '#f7f3e8', t: '#111827', g: '#c9a227' },   // navy / gold
    { p: '#0f5e57', a: '#14b8a6', l: '#effcf9', t: '#0f2e2b', g: '#99f6e4' },   // teal
    { p: '#14532d', a: '#65a30d', l: '#f2fbef', t: '#132a1c', g: '#bef264' },   // green
    { p: '#3b1478', a: '#a855f7', l: '#f8f3ff', t: '#1e1336', g: '#e9d5ff' },   // purple
    { p: '#1f2937', a: '#f97316', l: '#fff6ec', t: '#111827', g: '#fdba74' },   // charcoal / orange
    { p: '#1e3a8a', a: '#2563eb', l: '#eef4ff', t: '#0f1b3d', g: '#93c5fd' },   // blue
    { p: '#5a2d14', a: '#d97706', l: '#fff8eb', t: '#2a1609', g: '#fcd34d' },   // brown / amber
    { p: '#831843', a: '#e11d48', l: '#fff1f5', t: '#2a0e1b', g: '#fda4af' },   // magenta / rose
    { p: '#164e63', a: '#0891b2', l: '#ecfbff', t: '#0b2731', g: '#67e8f9' },   // ocean
  ];
  const W = 85, H = 54, WHITE = '#ffffff';
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const initials = (n) => { const w = String(n || '').trim().split(/\s+/).filter((x) => /[A-Za-z\u0900-\u097F]/.test(x)); return ((w[0] || 'L')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };
  const phone = (m) => { const d = String(m || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''); return d.length === 10 ? '+91 ' + d.slice(0, 5) + ' ' + d.slice(5) : String(m || '').trim(); };

  // contact rows: small coloured tag + text
  function contacts(C, c, x, y, w, pal, opt = {}) {
    const rows = [];
    const ph = [phone(c.mobile), c.mobile2 ? phone(c.mobile2) : ''].filter(Boolean).join(' / ');
    if (ph) rows.push(['M', ph]);
    if (c.email) rows.push(['E', c.email]);
    if (c.web) rows.push(['W', c.web]);
    if (c.addr) rows.push(['A', c.addr]);
    const max = opt.max || 4, pt = opt.pt || 6.6, gap = opt.gap || 4.6, tag = opt.tag || pal.a, ink = opt.ink || pal.t, tagInk = opt.tagInk || WHITE;
    let yy = y;
    for (const [t, v] of rows.slice(0, max)) {
      C.circle(x + 1.45, yy - 0.95, 1.45, tag);
      C.text('xb', t, x + 0.55, yy - 0.2, 4.6, tagInk);
      if (t === 'A') {
        const L = C.lines('b', v, pt, w - 4.2, 2, 4.8);
        L.ls.forEach((l, i) => C.text('b', l, x + 4.2, yy + i * L.pt * 0.42, L.pt, ink));
        yy += gap + (L.ls.length - 1) * L.pt * 0.42;
      } else {
        C.text('b', v, x + 4.2, yy, C.fit('b', v, pt, w - 4.2), ink);
        yy += gap;
      }
    }
    return yy;
  }
  function avatar(C, c, cx, cy, r, pal, ringC) {
    if (c.photo) { C.circle(cx, cy, r + 0.7, ringC || WHITE); C.image(c.photo, cx - r, cy - r, 2 * r, 2 * r, 'circle', c.photo.pos); return; }
    if (c.logo) { C.circle(cx, cy, r + 0.7, ringC || WHITE); C.circle(cx, cy, r, WHITE); C.imageFit(c.logo, cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44); return; }
    C.circle(cx, cy, r + 0.7, ringC || WHITE); C.circle(cx, cy, r, pal.a);
    const ini = initials(c.name), pt = r * 1.15 * MM / 1.0;
    C.text('xb', ini, cx - r, cy + r * 0.38, Math.min(pt, 26), WHITE, 'c', 2 * r);
  }
  const lcMark = (C, x, y, pt, c) => { C.text('xb', 'LiveCard', x, y, pt, c); };

  const T = [
    // 0: left band
    function (C, c, pal) {
      C.rect(0, 0, W, H, WHITE); C.rect(0, 0, 28, H, pal.p); C.poly([[28, 0], [33, 0], [28, H]], pal.a);
      avatar(C, c, 14, 18, 9, pal);
      C.text('xb', c.business || 'LiveCard', 2, 35.5, C.fit('xb', c.business || 'LiveCard', 7.2, 24), WHITE, 'c', 24);
      if (c.dealsin) C.text('b', c.dealsin, 2, 40, C.fit('b', c.dealsin, 5.2, 24), pal.g, 'c', 24);
      lcMark(C, 2, 50.5, 4.6, '#ffffffaa'.slice(0, 7));
      const x = 36, w = W - x - 4;
      C.text('xb', c.name, x, 11, C.fit('xb', c.name, 13, w), pal.p);
      if (c.desig) C.text('b', c.desig, x, 15.8, C.fit('b', c.desig, 7, w), pal.a);
      C.line(x, 18.5, x + 16, 18.5, pal.a, 0.6);
      contacts(C, c, x, 24, w, pal);
    },
    // 1: top header
    function (C, c, pal) {
      C.rect(0, 0, W, H, WHITE); C.rect(0, 0, W, 17, pal.p); C.rect(0, 17, W, 1.2, pal.a);
      const hasImg = c.logo || c.photo;
      if (hasImg) avatar(C, c, W - 10.5, 8.5, 6, pal);
      const bw = hasImg ? W - 24 : W - 8;
      C.text('xb', c.business || c.name, 4, 9.2, C.fit('xb', c.business || c.name, 10.5, bw), WHITE);
      if (c.dealsin || c.tagline) C.text('b', c.dealsin || c.tagline, 4, 13.8, C.fit('b', c.dealsin || c.tagline, 5.6, bw), pal.g);
      C.text('xb', c.name, 4, 25.5, C.fit('xb', c.name, 11.5, W - 8), pal.t);
      if (c.desig) C.text('b', c.desig, 4, 29.6, C.fit('b', c.desig, 6.5, W - 8), pal.a);
      contacts(C, c, 4, 35, W - 8, pal, { max: 4, gap: 4.4, pt: 6.4 });
      C.rect(0, H - 1.4, W, 1.4, pal.a);
    },
    // 2: diagonal block right
    function (C, c, pal) {
      C.rect(0, 0, W, H, WHITE);
      C.poly([[56, 0], [W, 0], [W, H], [44, H]], pal.p); C.poly([[53, 0], [56, 0], [44, H], [41, H]], pal.a);
      avatar(C, c, 68, 19, 9.5, pal);
      C.text('xb', c.business || 'LiveCard', 50, 37, C.fit('xb', c.business || 'LiveCard', 6.8, 32), WHITE, 'c', 34);
      if (c.dealsin) C.text('b', c.dealsin, 50, 41.5, C.fit('b', c.dealsin, 5, 32), pal.g, 'c', 34);
      const w = 40;
      C.text('xb', c.name, 4, 11, C.fit('xb', c.name, 12.5, w), pal.p);
      if (c.desig) C.text('b', c.desig, 4, 15.6, C.fit('b', c.desig, 6.6, w), pal.a);
      C.line(4, 18.3, 18, 18.3, pal.a, 0.6);
      contacts(C, c, 4, 24, w - 2, pal, { pt: 6.2, gap: 4.5 });
    },
    // 3: minimal centred
    function (C, c, pal) {
      C.rect(0, 0, W, H, pal.l);
      C.poly([[0, 0], [14, 0], [0, 14]], pal.p); C.poly([[W, H], [W - 14, H], [W, H - 14]], pal.p);
      C.poly([[0, 0], [8, 0], [0, 8]], pal.a); C.poly([[W, H], [W - 8, H], [W, H - 8]], pal.a);
      let y = 12;
      if (c.logo || c.photo) { avatar(C, c, W / 2, 9.5, 5.5, pal, pal.a); y = 21.5; } else y = 15;
      C.text('xb', c.name, 6, y, C.fit('xb', c.name, 13, W - 12), pal.p, 'c', W - 12);
      C.line(W / 2 - 9, y + 2.3, W / 2 + 9, y + 2.3, pal.a, 0.7);
      let y2 = y + 6.6;
      if (c.desig) { C.text('b', c.desig, 6, y2, C.fit('b', c.desig, 6.6, W - 12), pal.a, 'c', W - 12); y2 += 4.3; }
      if (c.business) { C.text('xb', c.business, 6, y2, C.fit('xb', c.business, 7.6, W - 12), pal.t, 'c', W - 12); y2 += 4.6; }
      if (c.dealsin && y2 < H - 17) C.text('b', c.dealsin, 10, y2, C.fit('b', c.dealsin, 5.6, W - 20), pal.a, 'c', W - 20);
      const l1 = [phone(c.mobile), c.email].filter(Boolean).join('   ·   ');
      const l2 = [c.addr, c.web].filter(Boolean).join('  ·  ');
      const L = C.lines('b', l2, 5.6, W - 34, 2, 4.8), base = H - 4.6 - (L.ls.length ? (L.ls.length - 1) * L.pt * 0.42 : 0);
      C.text('b', l1, 12, base - (L.ls.length ? 4.4 : 0), C.fit('b', l1, 6.4, W - 24), pal.t, 'c', W - 24);
      L.ls.forEach((l, i) => C.text('b', l, 17, base + i * L.pt * 0.42, L.pt, pal.t, 'c', W - 34));
    },
    // 4: dark
    function (C, c, pal) {
      C.rect(0, 0, W, H, pal.p); C.rect(4, 7, 0.9, 26, pal.g);
      C.circle(W + 6, -6, 26, pal.a); C.circle(W + 6, -6, 19, pal.p);
      const img = c.photo || c.logo;
      if (img) { C.rrect(W - 26.5, 15.5, 21, 21, 2.5, WHITE); if (c.photo) C.image(c.photo, W - 26, 16, 20, 20, 'rrect', c.photo.pos, 2.2); else C.imageFit(c.logo, W - 25, 17, 18, 18); }
      const w = img ? 48 : W - 14;
      C.text('xb', c.name, 8, 14, C.fit('xb', c.name, 12.5, w), WHITE);
      if (c.desig) C.text('b', c.desig, 8, 18.8, C.fit('b', c.desig, 6.6, w), pal.g);
      if (c.business) C.text('xb', c.business, 8, 25, C.fit('xb', c.business, 7.6, w), WHITE);
      if (c.dealsin) C.text('b', c.dealsin, 8, 29.2, C.fit('b', c.dealsin, 5.4, w), '#d1d5db');
      C.rect(0, 36.5, W, H - 36.5, '#ffffff');
      contacts(C, { ...c, addr: '' , web: c.web }, 5, 41.5, 37, pal, { max: 3, pt: 5.8, gap: 4.2 });
      if (c.addr) { const L = C.lines('b', c.addr, 5.8, 36, 3, 4.8); C.circle(45.6, 40.55, 1.45, pal.a); C.text('xb', 'A', 44.75, 41.3, 4.6, WHITE); L.ls.forEach((l, i) => C.text('b', l, 48.5, 41.5 + i * L.pt * 0.42, L.pt, pal.t)); }
    },
    // 5: frame
    function (C, c, pal) {
      C.rect(0, 0, W, H, WHITE); C.rrect(2, 2, W - 4, H - 4, 2.2, pal.p, true, 0.9); C.rrect(3.4, 3.4, W - 6.8, H - 6.8, 1.6, pal.a, true, 0.35);
      for (const [x, y] of [[2, 2], [W - 2, 2], [2, H - 2], [W - 2, H - 2]]) C.circle(x, y, 1.6, pal.a);
      avatar(C, c, 17, 20, 9, pal, pal.a);
      const x = 31, w = W - x - 6;
      C.text('xb', c.name, x, 13, C.fit('xb', c.name, 12, w), pal.p);
      if (c.desig) C.text('b', c.desig, x, 17.6, C.fit('b', c.desig, 6.4, w), pal.a);
      if (c.business) C.text('xb', c.business, x, 23, C.fit('xb', c.business, 7.4, w), pal.t);
      if (c.dealsin) C.text('b', c.dealsin, 7, 35.5, C.fit('b', c.dealsin, 5.2, 21), pal.a, 'c', 20);
      contacts(C, c, x, 29.5, w, pal, { pt: 6, gap: 4.3 });
    },
  ];

  function back(C, c, pal, variant) {
    const dark = variant % 2 === 0;
    C.rect(0, 0, W, H, dark ? pal.p : pal.l);
    if (dark) { C.circle(-8, -8, 30, pal.a); C.circle(-8, -8, 24, pal.p); } else { C.rect(0, 0, W, 3, pal.p); C.rect(0, H - 3, W, 3, pal.p); }
    C.rrect(W - 35, 7, 29, 36, 2.6, WHITE);
    C.qr(c.url, W - 32.5, 9.5, 24, '#111111');
    C.text('xb', 'स्कैन करें · Scan Me', W - 35, 39.8, 6.2, pal.p, 'c', 29);
    const ink = dark ? WHITE : pal.t, sub = dark ? pal.g : pal.a;
    if (badge) { C.circle(16, 17, 10.6, WHITE); C.image(badge, 6.2, 7.2, 19.6, 19.6, 'circle', 50); }
    C.text('xb', c.business || c.name, 4, 34.5, C.fit('xb', c.business || c.name, 9, 43), ink);
    const tl = c.tagline || c.dealsin || 'मेरा डिजिटल विज़िटिंग कार्ड', TL = C.lines('b', tl, 6, 43, 2, 4.8);
    TL.ls.forEach((l, i) => C.text('b', l, 4, 39 + i * TL.pt * 0.4, TL.pt, sub));
    const ln = String(c.url).replace(/^https?:\/\//, '');
    C.text('xb', ln, 4, 45.2, C.fit('xb', ln, 6.4, 43), ink);
    C.text('b', 'LiveCard ID: ' + c.lcid, 4, 48.9, 5.4, sub);
  }

  // ---------- pages ----------
  const Z = 2, CW = W * MM * Z, CH = H * MM * Z, ox = (A4W - CW) / 2;
  if (a.cover) {
    const P = newPage(), C = canvas(P, 0, 0, 1, 1); // 1 unit = 1 pt here
    C.rect(0, 0, A4W, 46, '#d4141c');
    C.text('xb', 'LiveCard', 28, 30, 20, WHITE);
    C.text('xb', 'विज़िटिंग कार्ड डिज़ाइन', 130, 29.5, 13, WHITE);
    if (badge) C.image(badge, A4W / 2 - 80, 120, 160, 160, 'circle', 50);
    C.text('xb', 'हर कार्ड का अपना डिज़ाइन', 0, 340, 26, '#7a0a10', 'c', A4W);
    C.text('b', `कुल ${a.total} कार्ड · ${a.when || ''}`, 0, 372, 14, '#1f2430', 'c', A4W);
    C.text('b', 'हर पेज पर एक कार्ड: आगे (नाम, बिज़नेस, फ़ोटो/लोगो, फ़ोन, ईमेल, पता) और पीछे (QR, कार्ड लिंक, LiveCard ID)।', 40, 410, C.fit('b', 'हर पेज पर एक कार्ड: आगे (नाम, बिज़नेस, फ़ोटो/लोगो, फ़ोन, ईमेल, पता) और पीछे (QR, कार्ड लिंक, LiveCard ID)।', 11, A4W - 80), '#4b5563', 'c', A4W - 80);
    C.text('b', 'कार्ड साइज़ 85 × 54 mm · यहाँ 2 गुना बड़ा दिखाया है · सब कुछ वेक्टर, ज़ूम करने पर भी साफ़', 40, 430, C.fit('b', 'कार्ड साइज़ 85 × 54 mm · यहाँ 2 गुना बड़ा दिखाया है · सब कुछ वेक्टर, ज़ूम करने पर भी साफ़', 11, A4W - 80), '#4b5563', 'c', A4W - 80);
    C.text('b', 'LiveCard.in · admin@livecard.in', 0, A4H - 30, 10, '#6b7280', 'c', A4W);
  }
  const emb = async (im) => { if (!im || !im.bytes) return null; try { const e = im.type === 'png' ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes); e.pos = im.pos == null ? 50 : +im.pos; return e; } catch { return null; } };
  const list = a.cards || [];
  for (let i = 0; i < list.length; i++) {
    const c = { ...list[i] }; c.photo = await emb(c.photo); c.logo = await emb(c.logo);
    // design from the LiveCard number, so neighbouring cards differ and a card always gets the same design
    const num = parseInt(String(c.code || '').replace(/^LC/i, '').split('-')[0], 10), suf = parseInt(String(c.code || '').split('-')[1] || '0', 10) || 0;
    const h = Number.isFinite(num) ? num + suf * 3 : hash(c.url), tpl = h % T.length, pal = PAL[(h * 7 + 3) % PAL.length];
    const P = newPage(), L = canvas(P, 0, 0, 1, 1);
    L.rect(0, 0, A4W, 40, pal.p);
    const no = (a.startIndex || 0) + i + 1;
    L.text('xb', `${no}. ${c.name}`, 28, 25, L.fit('xb', `${no}. ${c.name}`, 14, 330), WHITE);
    L.text('b', [c.code, a.total ? `${no}/${a.total}` : ''].filter(Boolean).join('  ·  '), 28, 25, 10.5, WHITE, 'r', A4W - 56);
    const y1 = 70, y2 = y1 + CH + 52;
    L.text('xb', 'आगे · Front', ox, y1 - 10, 10, '#374151');
    L.text('xb', 'पीछे · Back', ox, y2 - 10, 10, '#374151');
    // soft shadow
    L.rrect(ox + 2, y1 + 3, CW, CH, 10, '#e5e7eb'); L.rrect(ox + 2, y2 + 3, CW, CH, 10, '#e5e7eb');
    const F = canvas(P, ox, y1, MM * Z, Z), B = canvas(P, ox, y2, MM * Z, Z);
    F.clipBegin(0, 0, W, H, 3); T[tpl](F, c, pal); F.clipEnd(); F.rrect(0, 0, W, H, 3, '#d1d5db', true, 0.15);
    B.clipBegin(0, 0, W, H, 3); back(B, c, pal, Math.floor(h / T.length)); B.clipEnd(); B.rrect(0, 0, W, H, 3, '#d1d5db', true, 0.15);
    const info = [c.url.replace(/^https?:\/\//, ''), 'साइज़ 85 × 54 mm (यहाँ 2× बड़ा)'].join('   ·   ');
    L.text('b', info, 0, A4H - 26, L.fit('b', info, 9.5, A4W - 60), '#6b7280', 'c', A4W);
  }
  for (const P of pages) if (P.ops.length) P.page.node.addContentStream(doc.context.register(doc.context.flateStream(P.ops.join(''))));
  return await doc.save();
}
