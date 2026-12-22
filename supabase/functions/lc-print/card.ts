// @ts-nocheck
// LiveCard print card PDF (server side), same layout as public/studio/printcard.js:
// debit-card size 53.98 x 85.6 mm portrait + 2 mm bleed, front (name, QR, link, NFC mark) + back (LiveCard ID).
// Coordinates below are printcard.js canvas units (638 x 1011 at 300 dpi), bleed = 24 units.
export async function buildCardPdf(lib: any, a: any): Promise<Uint8Array> {
  // lib: { PDFDocument, rgb, qrcode, hb (harfbuzzjs) }; a: { front, back, fontXB, fontB (Uint8Array), cards: [{title, url, link, nfc}], lcid }
  const { PDFDocument, rgb, qrcode, hb } = lib;
  const W = 638, H = 1011, BL = 24, U = (53.98 / W) * 72 / 25.4; // pt per unit
  const PW = (W + 2 * BL) * U, PH = (H + 2 * BL) * U;
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard print card'); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
    const front = a.noFront ? null : await doc.embedJpg(a.front), back = a.back && !a.noBack ? await doc.embedJpg(a.back) : null;
  const X = (u) => (u + BL) * U, Y = (u) => PH - (u + BL) * U; // canvas -> pdf (y down -> y up)
  const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  // text: shaped with HarfBuzz (correct Hindi joins), drawn as vector outlines (no font embedding)
  const hbf = {}; for (const k of ['xb', 'b']) { const face = new hb.Face(new hb.Blob(k === 'xb' ? a.fontXB : a.fontB)); hbf[k] = { face, font: new hb.Font(face), upem: face.upem || 1000 }; }
  function shape(k, txt) {
    const f = hbf[k], buf = new hb.Buffer(); buf.addText(txt); buf.guessSegmentProperties(); hb.shape(f.font, buf);
    const inf = buf.getGlyphInfos(), pos = buf.getGlyphPositions(); let adv = 0; const gl = [];
    inf.forEach((g, i) => { gl.push({ d: f.font.glyphToPath(g.codepoint), x: adv + pos[i].xOffset, y: pos[i].yOffset }); adv += pos[i].xAdvance; });
    if (buf.destroy) buf.destroy();
    return { adv: adv / f.upem, gl, upem: f.upem };
  }
  // canvas textBaseline "middle": Baloo 2 hhea ascent 1078 / descent -524 per 1000 -> baseline = middle + 0.277 em
  function center(page, k, txt, cy, max, size, color, cx) {
    let s = size, sh = shape(k, txt);
    while (s > 14 && sh.adv * s > max) s -= 2;
    const sc = (s * U) / sh.upem, ox = X(cx == null ? W / 2 : cx) - (sh.adv * s * U) / 2, base = (cy + BL + 0.277 * s) * U; // y down from page top
    let d = '';
    for (const g of sh.gl) {
      if (!g.d) continue;
      d += g.d.replace(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g, (_, px, py) => (ox + (g.x + +px) * sc).toFixed(3) + ' ' + (base - (g.y + +py) * sc).toFixed(3)) + ' ';
    }
    if (d) page.drawSvgPath(d, { x: 0, y: PH, color, borderWidth: 0 });
  }
  // text on the back: (lx, ly) = left end / middle line in landscape back units (1011 x 638); landscape -> portrait: u = 638 - y, v = x
  function backText(page, k, txt, lx, ly, size, color) {
    const sh = shape(k, txt), sc = size / sh.upem, base = ly + 0.277 * size;
    let d = '';
    for (const g of sh.gl) {
      if (!g.d) continue;
      d += g.d.replace(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g, (_, px, py) => {
        const xl = lx + (g.x + +px) * sc, yl = base - (g.y + +py) * sc;
        return ((638 - yl + BL) * U).toFixed(3) + ' ' + ((xl + BL) * U).toFixed(3);
      }) + ' ';
    }
    if (d) page.drawSvgPath(d, { x: 0, y: PH, color, borderWidth: 0 });
  }
  const nameOf = (t) => { t = String(t || '').trim(); return (!t || /^(visiting\s*card|विज़िटिंग\s*कार्ड|विजिटिंग\s*कार्ड)$/i.test(t)) ? 'LiveCard' : t; };
  for (const c of (a.noFront ? [] : a.cards)) {
    const p = doc.addPage([PW, PH]);
    p.drawImage(front, { x: 0, y: 0, width: PW, height: PH });
    center(p, 'xb', nameOf(c.title), 224, 440, 50, hex('#7a0a10'));
    // QR: qrcode-generator, level M (same as qr.js), drawn without quiet zone into a 292-unit square centred at (319, 541)
    const q = qrcode(0, 'M'); q.addData(String(c.url)); q.make();
    const n = q.getModuleCount(), qs = 292, cell = qs / n, x0 = W / 2 - qs / 2, y0 = 541 - qs / 2;
    for (let r = 0; r < n; r++) {
      let cs = -1;
      for (let cc = 0; cc <= n; cc++) {
        const dark = cc < n && q.isDark(r, cc);
        if (dark && cs < 0) cs = cc;
        if (!dark && cs >= 0) { p.drawRectangle({ x: X(x0 + cs * cell), y: Y(y0 + (r + 1) * cell), width: (cc - cs) * cell * U + 0.02, height: cell * U + 0.02, color: rgb(0, 0, 0) }); cs = -1; }
      }
    }
    const ln = String(c.link || c.url).replace(/^https?:\/\//, '');
    center(p, 'b', ln, 757, 370, 31, hex('#333333'));
    if (c.nfc) {
      const cx = 556, cy = 500, r = 28;
      p.drawCircle({ x: X(cx), y: Y(cy), size: r * U, color: hex('#e8141c') });
      const arc = (R, a1, a2) => { // canvas arc (clockwise, y down) as svg path in pdf units around (cx+9, cy)
        const ax = cx + 9, pts = [];
        for (let i = 0; i <= 16; i++) { const t = (a1 + (a2 - a1) * i / 16) * Math.PI; pts.push([(ax + R * Math.cos(t)) * 1, (cy + R * Math.sin(t)) * 1]); }
        return 'M ' + pts.map((q2) => (q2[0] + BL) * U + ' ' + (q2[1] + BL) * U).join(' L ');
      };
      for (const [R, a1, a2] of [[22, 0.68, 1.32], [12, 0.66, 1.34]]) p.drawSvgPath(arc(R, a1, a2), { x: 0, y: PH, borderColor: rgb(1, 1, 1), borderWidth: 5 * U, borderLineCap: 1 });
      p.drawCircle({ x: X(cx + 9), y: Y(cy), size: 4.5 * U, color: rgb(1, 1, 1) });
      center(p, 'xb', 'NFC', cy + 50, 200, 24, hex('#0b2a4a'), cx);
      center(p, 'b', 'Tap', cy + 72, 200, 13, hex('#555555'), cx);
    }
  }
  if (back && !a.noBack) {
    const p = doc.addPage([PW, PH]); p.drawImage(back, { x: 0, y: 0, width: PW, height: PH });
    // John 22 Dec 2026: "Livecard Id card ke upar honi Chahiye ... pvc card me bhi" (his sample: ID bottom-left on the back,
    // under the feature tiles). The back art is the landscape back turned 90 deg clockwise, so the text is turned with it.
    if (a.lcid && /^LC\d{7}$/.test(a.lcid)) backText(p, 'xb', a.lcid, 222, 549, 24, hex('#222222'));
  }
  return await doc.save();
}

// Delivery address sticker (22 Dec 2026, John: "Usi ke sath Address ka sticker hi print hona chahiye"): 4 x 6 inch label.
// a: { fontXB, fontB, lcid, order: {id,name,mobile,addr,city,state,pin}, what }
export async function buildLabelPdf(lib: any, a: any): Promise<Uint8Array> {
  const { PDFDocument, rgb, hb } = lib;
  const PW = 288, PH = 432, M = 16;
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard address label ' + (a.lcid || '')); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
  const p = doc.addPage([PW, PH]);
  const hbf = {}; for (const k of ['xb', 'b']) { const face = new hb.Face(new hb.Blob(k === 'xb' ? a.fontXB : a.fontB)); hbf[k] = { font: new hb.Font(face), upem: face.upem || 1000 }; }
  function shape(k, txt) {
    const f = hbf[k], buf = new hb.Buffer(); buf.addText(txt); buf.guessSegmentProperties(); hb.shape(f.font, buf);
    const inf = buf.getGlyphInfos(), pos = buf.getGlyphPositions(); let adv = 0; const gl = [];
    inf.forEach((g, i) => { gl.push({ d: f.font.glyphToPath(g.codepoint), x: adv + pos[i].xOffset, y: pos[i].yOffset }); adv += pos[i].xAdvance; });
    if (buf.destroy) buf.destroy();
    return { adv: adv / f.upem, gl, upem: f.upem };
  }
  const width = (k, t, s) => shape(k, t).adv * s;
  // draw text with its baseline at yb (from page top); align l/r/c within [x, x+w]
  function text(k, t, x, yb, s, color, align, w) {
    t = String(t || ''); if (!t) return;
    const sh = shape(k, t), tw = sh.adv * s, sc = s / sh.upem;
    const ox = align === 'r' ? x + w - tw : align === 'c' ? x + (w - tw) / 2 : x;
    let d = '';
    for (const g of sh.gl) { if (!g.d) continue; d += g.d.replace(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g, (_, px, py) => (ox + (g.x + +px) * sc).toFixed(2) + ' ' + (yb - (g.y + +py) * sc).toFixed(2)) + ' '; }
    if (d) p.drawSvgPath(d, { x: 0, y: PH, color, borderWidth: 0 });
  }
  function fit(k, t, s, w) { while (s > 8 && width(k, t, s) > w) s -= 0.5; return s; }
  function wrap(k, t, s, w, max) {
    const words = String(t || '').replace(/\s+/g, ' ').trim().split(' '), lines = []; let cur = '';
    for (const wd of words) { const nx = cur ? cur + ' ' + wd : wd; if (width(k, nx, s) <= w || !cur) cur = nx; else { lines.push(cur); cur = wd; } }
    if (cur) lines.push(cur);
    if (lines.length > max) { const keep = lines.slice(0, max); keep[max - 1] = keep[max - 1] + ' …'; return keep; }
    return lines;
  }
  const red = rgb(0.83, 0.08, 0.11), ink = rgb(0.1, 0.1, 0.12), mut = rgb(0.42, 0.45, 0.5), white = rgb(1, 1, 1);
  const o = a.order || {}, W = PW - 2 * M;
  p.drawRectangle({ x: 6, y: 6, width: PW - 12, height: PH - 12, borderColor: ink, borderWidth: 1.4 });
  p.drawRectangle({ x: 6, y: PH - 58, width: PW - 12, height: 52, color: red });
  text('xb', 'LiveCard', M, 38, 22, white, 'l', W);
  text('b', 'livecard.in', M, 52, 10, white, 'l', W);
  text('xb', a.lcid || '', M, 34, fit('xb', a.lcid || '', 17, 150), white, 'r', W);
  text('b', 'Order #' + (o.id ?? ''), M, 51, 10, white, 'r', W);
  let y = 82;
  text('b', 'TO / प्राप्तकर्ता', M, y, 10.5, mut, 'l', W); y += 22;
  text('xb', o.name || '', M, y, fit('xb', o.name || '', 20, W), ink, 'l', W); y += 22;
  for (const ln of wrap('b', o.addr || '', 14, W, 6)) { text('b', ln, M, y, 14, ink, 'l', W); y += 18; }
  const cs = [o.city, o.state].filter(Boolean).join(', ');
  if (cs) { text('xb', cs, M, y, fit('xb', cs, 15, W), ink, 'l', W); y += 22; }
  if (o.pin) { y += 6; text('xb', 'PIN ' + o.pin, M, y, 26, ink, 'l', W); y += 26; }
  if (o.mobile) { text('xb', 'Mob: ' + o.mobile, M, y, 16, ink, 'l', W); y += 14; }
  const fy = PH - 92;
  p.drawLine({ start: { x: M, y: PH - fy + 10 }, end: { x: PW - M, y: PH - fy + 10 }, thickness: 0.8, color: mut, dashArray: [4, 3] });
  text('b', [a.lcid, a.what].filter(Boolean).join(' · '), M, fy + 6, fit('b', [a.lcid, a.what].filter(Boolean).join(' · '), 11, W), mut, 'l', W);
  text('b', 'FROM / भेजने वाला', M, fy + 26, 10.5, mut, 'l', W);
  text('xb', 'LiveCard · livecard.in', M, fy + 44, 14, ink, 'l', W);
  text('b', 'admin@livecard.in', M, fy + 60, 12, ink, 'l', W);
  return await doc.save();
}
