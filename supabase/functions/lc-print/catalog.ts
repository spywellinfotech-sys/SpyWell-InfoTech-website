// @ts-nocheck
// LiveCard "card designs" PDF (John 24 Dec 2026: "Sab Visiting Cards ka ek Design pdf Mail kar admin ko",
// "Ye admin panel se bhi hona chahiye kaam", "Jo sab ki nhi selected ki").
// A4 catalogue: page 1 = cover with the common PVC back + a sample front at real size,
// then 9 PVC fronts per page (same art as the printer files: name, QR to the card, link, LC ID), each labelled
// with name, card ID and business. The per-order print files (card.ts) stay the print-ready source; this is for viewing / sharing.
// a: { front, back, fontXB, fontB, cards: [{ name, code, lcid, business, url }], when }
export async function buildCatalogPdf(lib, a) {
  const { PDFDocument, rgb, qrcode, hb, ops } = lib;
  const A4W = 595.28, A4H = 841.89;
  const W = 638, H = 1011, BL = 24, U = (53.98 / W) * 72 / 25.4; // card units -> pt (real size)
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard visiting card designs'); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
  const front = await doc.embedJpg(a.front), back = a.back ? await doc.embedJpg(a.back) : null;
  const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const red = hex('#d4141c'), wine = hex('#7a0a10'), ink = hex('#1f2430'), mut = hex('#6b7280'), line = hex('#e5e7eb'), white = rgb(1, 1, 1);
  const hbf = {}; for (const k of ['xb', 'b']) { const face = new hb.Face(new hb.Blob(k === 'xb' ? a.fontXB : a.fontB)); hbf[k] = { font: new hb.Font(face), upem: face.upem || 1000 }; }
  const memo = new Map();
  // shape by script runs: HarfBuzz guesses one script per buffer, so "QR, कार्ड लिंक" in one buffer would leave the Hindi unshaped
  const DEV = /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF\u200C\u200D]/, NEUTRAL = /[\s.,:;·\-–—()\/&'"!?0-9×+]/;
  function runs(txt) {
    const out = []; let cur = '', dev = null;
    for (const ch of Array.from(txt)) {
      const d = DEV.test(ch) ? true : NEUTRAL.test(ch) ? null : false;
      if (d === null || dev === null || d === dev) { cur += ch; if (d !== null) dev = d; }
      else { out.push(cur); cur = ch; dev = d; }
    }
    if (cur) out.push(cur);
    return out;
  }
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
  const width = (k, t, s) => shape(k, String(t || '')).adv * s;
  const fit = (k, t, s, w, min = 5) => { while (s > min && width(k, t, s) > w) s -= 0.25; return s; };
  // Glyph outlines parsed once per glyph into numbers (font units), then written as raw PDF path operators
  // (pdf-lib's drawSvgPath parser is too slow for 70+ cards inside the edge function's CPU limit).
  const gcache = new Map();
  function gparse(d) {
    if (gcache.has(d)) return gcache.get(d);
    const out = [], re = /([MLQCZ])|(-?[\d.]+(?:e-?\d+)?)/g; let m, cur = null;
    while ((m = re.exec(d))) { if (m[1]) { cur = [m[1]]; out.push(cur); } else if (cur) cur.push(+m[2]); }
    gcache.set(d, out); return out;
  }
  const f2 = (v) => Math.round(v * 100) / 100;
  // raw PDF operators per page, attached as one extra (compressed) content stream after pdf-lib's own drawing on that page
  const rawBuf = new Map();
  const raw = (page, str) => { const l = rawBuf.get(page); if (l) l.push(str); else rawBuf.set(page, [str]); };
  // text with its baseline at yb (pt, from page top), left x; align c/r inside w
  function text(page, k, t, x, yb, s, color, align, w) {
    t = String(t || ''); if (!t) return;
    const sh = shape(k, t), tw = sh.adv * s, sc = s / sh.upem;
    const ox = align === 'r' ? x + w - tw : align === 'c' ? x + (w - tw) / 2 : x;
    let o = `q ${color.red.toFixed(3)} ${color.green.toFixed(3)} ${color.blue.toFixed(3)} rg\n`;
    const k2 = sc.toFixed(5), base = A4H - yb;
    for (const g of sh.gl) {
      if (!g.d) continue;
      o += `q ${k2} 0 0 ${k2} ${(ox + g.x * sc).toFixed(2)} ${(base + g.y * sc).toFixed(2)} cm ${glyphUse(page, g.d)} Do Q\n`;
    }
    raw(page, o + 'Q\n');
  }
  // each glyph outline is written once as a Form XObject (font units) and reused everywhere: keeps the PDF small
  const gref = new Map(), pageNames = new Map();
  function glyphUse(page, d) {
    let ref = gref.get(d);
    if (!ref) {
      let o = '', cx = 0, cy = 0;
      for (const a of gparse(d)) {
        if (a[0] === 'M') { o += `${a[1]} ${a[2]} m\n`; cx = a[1]; cy = a[2]; }
        else if (a[0] === 'L') { o += `${a[1]} ${a[2]} l\n`; cx = a[1]; cy = a[2]; }
        else if (a[0] === 'Q') { const [, x1, y1, x2, y2] = a; o += `${(cx + 2 / 3 * (x1 - cx)).toFixed(1)} ${(cy + 2 / 3 * (y1 - cy)).toFixed(1)} ${(x2 + 2 / 3 * (x1 - x2)).toFixed(1)} ${(y2 + 2 / 3 * (y1 - y2)).toFixed(1)} ${x2} ${y2} c\n`; cx = x2; cy = y2; }
        else if (a[0] === 'C') { o += `${a[1]} ${a[2]} ${a[3]} ${a[4]} ${a[5]} ${a[6]} c\n`; cx = a[5]; cy = a[6]; }
        else if (a[0] === 'Z') o += 'h\n';
      }
      ref = doc.context.register(doc.context.flateStream(o + 'f\n', { Type: 'XObject', Subtype: 'Form', BBox: [-2000, -2000, 4000, 4000] }));
      gref.set(d, ref);
    }
    let pm = pageNames.get(page); if (!pm) { pm = new Map(); pageNames.set(page, pm); }
    let nm = pm.get(d); if (!nm) { nm = String(page.node.newXObject('G', ref)); pm.set(d, nm); }
    return nm;
  }
  const clipOn = (page, x, yTop, w, h) => page.pushOperators(ops.pushGraphicsState(), ops.rectangle(x, A4H - yTop - h, w, h), ops.clip(), ops.endPath());
  const clipOff = (page) => page.pushOperators(ops.popGraphicsState());

  // one PVC front, trimmed (no bleed), top-left at (ox, oy) pt from page top, scale k (1 = real size)
  function drawFront(page, ox, oy, k, c) {
    const S = U * k, X = (u) => ox + u * S, T = (v) => oy + v * S;
    clipOn(page, ox, oy, W * S, H * S);
    page.drawImage(front, { x: ox - BL * S, y: A4H - oy - (H + BL) * S, width: (W + 2 * BL) * S, height: (H + 2 * BL) * S });
    const center = (fk, txt, cy, max, size, color, cx) => { // same rules as card.ts center()
      let s = size; const sh = shape(fk, txt);
      while (s > 14 && sh.adv * s > max) s -= 2;
      text(page, fk, txt, X((cx == null ? W / 2 : cx)) - sh.adv * s * S / 2, T(cy + 0.277 * s), s * S, color, 'l', 0);
    };
    center('xb', c.name, 224, 440, 50, wine);
    const q = qrcode(0, 'M'); q.addData(String(c.url)); q.make();
    const n = q.getModuleCount(), qs = 292, cell = qs / n, x0 = W / 2 - qs / 2, y0 = 541 - qs / 2;
    let o = 'q 0 0 0 rg\n';
    for (let r = 0; r < n; r++) {
      let cs = -1;
      for (let cc = 0; cc <= n; cc++) {
        const dark = cc < n && q.isDark(r, cc);
        if (dark && cs < 0) cs = cc;
        if (!dark && cs >= 0) { const x = X(x0 + cs * cell), w = (cc - cs) * cell * S + 0.02, h = cell * S + 0.02, y = A4H - T(y0 + r * cell) - h; o += `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re\n`; cs = -1; }
      }
    }
    raw(page, o + 'f Q\n');
    center('b', String(c.url).replace(/^https?:\/\//, ''), 757, 370, 31, hex('#333333'));
    if (c.lcid && /^LC\d{7}$/.test(c.lcid)) { const sz = 22, w = shape('xb', c.lcid).adv * sz; center('xb', c.lcid, 880, 200, sz, rgb(0, 0, 0), 44 + w / 2); }
    clipOff(page);
    page.drawRectangle({ x: ox, y: A4H - oy - H * S, width: W * S, height: H * S, borderColor: line, borderWidth: 0.6 });
  }
  function drawBack(page, ox, oy, k) {
    const S = U * k;
    clipOn(page, ox, oy, W * S, H * S);
    page.drawImage(back, { x: ox - BL * S, y: A4H - oy - (H + BL) * S, width: (W + 2 * BL) * S, height: (H + 2 * BL) * S });
    clipOff(page);
    page.drawRectangle({ x: ox, y: A4H - oy - H * S, width: W * S, height: H * S, borderColor: line, borderWidth: 0.6 });
  }
  function header(page, title, right) {
    page.drawRectangle({ x: 0, y: A4H - 40, width: A4W, height: 40, color: red });
    text(page, 'xb', 'LiveCard', 28, 26, 17, white, 'l', 0);
    text(page, 'xb', title, 120, 25.5, fit('xb', title, 12, 300), white, 'l', 0);
    if (right) text(page, 'b', right, 28, 25.5, 10, white, 'r', A4W - 56);
  }
  const cards = a.cards || [];
  const per = 9, pages = Math.ceil(cards.length / per), total = pages + 1;
  // cover
  const cv = doc.addPage([A4W, A4H]);
  header(cv, 'विज़िटिंग कार्ड डिज़ाइन', 'पेज 1/' + total);
  text(cv, 'xb', 'सब विज़िटिंग कार्ड के डिज़ाइन', 28, 88, 24, wine, 'l', 0);
  text(cv, 'b', `कुल ${cards.length} कार्ड · ${a.when || ''}`, 28, 112, 13, ink, 'l', 0);
  text(cv, 'b', 'PVC / NFC कार्ड · साइज़ 85 × 54 mm · आगे: नाम, QR, कार्ड लिंक, LiveCard ID · पीछे: सब कार्ड पर एक जैसा', 28, 132, fit('b', 'PVC / NFC कार्ड · साइज़ 85 × 54 mm · आगे: नाम, QR, कार्ड लिंक, LiveCard ID · पीछे: सब कार्ड पर एक जैसा', 10.5, A4W - 56), mut, 'l', 0);
  const cw = W * U, ch = H * U, gx = (A4W - 2 * cw - 40) / 2, cy0 = 170;
  if (cards[0]) drawFront(cv, gx, cy0, 1, cards[0]);
  if (back) drawBack(cv, gx + cw + 40, cy0, 1);
  text(cv, 'xb', 'आगे (उदाहरण)', gx, cy0 + ch + 20, 11, ink, 'c', cw);
  text(cv, 'xb', 'पीछे (सब कार्ड पर एक जैसा)', gx + cw + 40, cy0 + ch + 20, 11, ink, 'c', cw);
  text(cv, 'b', 'असली साइज़ में दिखाया गया है। छपाई के लिए हर ऑर्डर की अलग प्रिंट फ़ाइल (2 mm bleed के साथ) प्रिंटर डैशबोर्ड पर बनती है।', 28, cy0 + ch + 52, fit('b', 'असली साइज़ में दिखाया गया है। छपाई के लिए हर ऑर्डर की अलग प्रिंट फ़ाइल (2 mm bleed के साथ) प्रिंटर डैशबोर्ड पर बनती है।', 10, A4W - 56), mut, 'l', 0);
  text(cv, 'b', 'LiveCard.in · admin@livecard.in', 28, A4H - 24, 9, mut, 'l', 0);
  // grid pages: 3 x 3 fronts
  const k = 0.85, gw = W * U * k, gh = H * U * k, cols = 3, gap = (A4W - 2 * 24 - cols * gw) / (cols - 1), labH = 38, rowH = gh + labH + 10, top = 54;
  for (let pi = 0; pi < pages; pi++) {
    const pg = doc.addPage([A4W, A4H]);
    header(pg, 'विज़िटिंग कार्ड डिज़ाइन', `पेज ${pi + 2}/${total}`);
    cards.slice(pi * per, pi * per + per).forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols), x = 24 + col * (gw + gap), y = top + row * rowH;
      drawFront(pg, x, y, k, c);
      const n = pi * per + i + 1, nm = `${n}. ${c.label || c.name}`;
      text(pg, 'xb', nm, x, y + gh + 13, fit('xb', nm, 10, gw), ink, 'l', 0);
      const l2 = [c.code, c.business].filter(Boolean).join(' · ');
      text(pg, 'b', l2, x, y + gh + 25, fit('b', l2, 8.5, gw), mut, 'l', 0);
      const l3 = String(c.url).replace(/^https?:\/\//, '');
      text(pg, 'b', l3, x, y + gh + 36, fit('b', l3, 8, gw), red, 'l', 0);
    });
    text(pg, 'b', 'LiveCard.in · admin@livecard.in', 24, A4H - 16, 8.5, mut, 'l', 0);
  }
  for (const [page, parts] of rawBuf) page.node.addContentStream(doc.context.register(doc.context.flateStream(parts.join(''))));
  return await doc.save();
}
