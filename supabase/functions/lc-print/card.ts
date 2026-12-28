// @ts-nocheck
// LiveCard print card PDF (server side), same layout as public/studio/printcard.js:
// debit-card size 53.98 x 85.6 mm portrait + 2 mm bleed, front (name, QR, link, NFC mark) + back (LiveCard ID).
// Coordinates below are printcard.js canvas units (638 x 1011 at 300 dpi), bleed = 24 units.
export async function buildCardPdf(lib: any, a: any): Promise<Uint8Array> {
  // lib: { PDFDocument, rgb, qrcode, hb (harfbuzzjs) }; a: { front, back, fontXB, fontB (Uint8Array), cards: [{title, url, link, nfc}], lcid }
  const { PDFDocument, rgb, qrcode, hb } = lib;
  // a.mm: card width in mm (default 53.98 = PVC card). John 25 Dec 2026 "Include a small size sticker for mobile back panel": same front art scaled to 48 mm wide.
  const W = 638, H = 1011, BL = 24, U = ((a.mm || 53.98) / W) * 72 / 25.4; // pt per unit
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
    const q = qrcode(0, 'M'); q.addData(String(c.qr || c.url)); q.make(); // c.qr = link + LiveCard original code (?o=...), text stays c.link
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
    // John 22 Dec 2026: "User ID, to be printed on front of Pvc card, small fonts black color in bottom of card"
    // -> small black LC ID bottom-left, in the white part left of the round logo (inside the safe area, not in the bleed).
    if (a.lcid && /^LC\d{7}$/.test(a.lcid)) { const sz = 22, w = shape('xb', a.lcid).adv * sz; center(p, 'xb', a.lcid, 880, 200, sz, rgb(0, 0, 0), 44 + w / 2); }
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
    // LC ID moved to the front (John 22 Dec 2026), back art stays clean
  }
  return await doc.save();
}

// Shared text helper for the stickers: HarfBuzz-shaped text drawn as outlines, top-down coordinates in pt.
// John 25 Dec 2026: "Sab Sticker round edges hone chahoye": every sticker (4x6, 3x4, address, both 1.5x2) gets rounded corners.
// Coordinates top-down in pt (drawSvgPath with y: PH). KR = cubic handle for a quarter circle.
const KR = 0.5523;
const fx = (v) => v.toFixed(2);
// rounded rectangle path (top-down)
function rrPath(x, y, w, h, r) {
  const k = r * (1 - KR);
  return `M ${fx(x + r)} ${fx(y)} L ${fx(x + w - r)} ${fx(y)} C ${fx(x + w - k)} ${fx(y)} ${fx(x + w)} ${fx(y + k)} ${fx(x + w)} ${fx(y + r)} ` +
    `L ${fx(x + w)} ${fx(y + h - r)} C ${fx(x + w)} ${fx(y + h - k)} ${fx(x + w - k)} ${fx(y + h)} ${fx(x + w - r)} ${fx(y + h)} ` +
    `L ${fx(x + r)} ${fx(y + h)} C ${fx(x + k)} ${fx(y + h)} ${fx(x)} ${fx(y + h - k)} ${fx(x)} ${fx(y + h - r)} ` +
    `L ${fx(x)} ${fx(y + r)} C ${fx(x)} ${fx(y + k)} ${fx(x + k)} ${fx(y)} ${fx(x + r)} ${fx(y)} Z`;
}
// white corner masks: outside a quarter circle of radius r at each corner of the trim box (x, y, w, h), reaching e into the bleed
function roundCorners(p, PH, white, x, y, w, h, r, e = 0) {
  const k = r * (1 - KR);
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]]) {
    const d = `M ${fx(cx - dx * e)} ${fx(cy - dy * e)} L ${fx(cx + dx * r)} ${fx(cy - dy * e)} L ${fx(cx + dx * r)} ${fx(cy)} ` +
      `C ${fx(cx + dx * k)} ${fx(cy)} ${fx(cx)} ${fx(cy + dy * k)} ${fx(cx)} ${fx(cy + dy * r)} L ${fx(cx - dx * e)} ${fx(cy + dy * r)} Z`;
    p.drawSvgPath(d, { x: 0, y: PH, color: white, borderWidth: 0 });
  }
}
function textKit(hb, a, page, PH) {
  const hbf = {}; for (const k of ['xb', 'b']) { const face = new hb.Face(new hb.Blob(k === 'xb' ? a.fontXB : a.fontB)); hbf[k] = { font: new hb.Font(face), upem: face.upem || 1000 }; }
  function shape(k, txt) {
    const f = hbf[k], buf = new hb.Buffer(); buf.addText(txt); buf.guessSegmentProperties(); hb.shape(f.font, buf);
    const inf = buf.getGlyphInfos(), pos = buf.getGlyphPositions(); let adv = 0; const gl = [];
    inf.forEach((g, i) => { gl.push({ d: f.font.glyphToPath(g.codepoint), x: adv + pos[i].xOffset, y: pos[i].yOffset }); adv += pos[i].xAdvance; });
    if (buf.destroy) buf.destroy();
    return { adv: adv / f.upem, gl, upem: f.upem };
  }
  const width = (k, t, s) => shape(k, String(t || '')).adv * s;
  // baseline at yb (from page top); align l/r/c inside [x, x+w]
  function text(k, t, x, yb, s, color, align, w) {
    t = String(t || ''); if (!t) return;
    const sh = shape(k, t), tw = sh.adv * s, sc = s / sh.upem;
    const ox = align === 'r' ? x + w - tw : align === 'c' ? x + (w - tw) / 2 : x;
    let d = '';
    for (const g of sh.gl) { if (!g.d) continue; d += g.d.replace(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g, (_, px, py) => (ox + (g.x + +px) * sc).toFixed(2) + ' ' + (yb - (g.y + +py) * sc).toFixed(2)) + ' '; }
    if (d) page.drawSvgPath(d, { x: 0, y: PH, color, borderWidth: 0 });
  }
  const fit = (k, t, s, w, min = 6) => { while (s > min && width(k, t, s) > w) s -= 0.25; return s; };
  function wrap(k, t, s, w, max) {
    const words = String(t || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean), lines = []; let cur = '';
    for (const wd of words) { const nx = cur ? cur + ' ' + wd : wd; if (width(k, nx, s) <= w || !cur) cur = nx; else { lines.push(cur); cur = wd; } }
    if (cur) lines.push(cur);
    return lines.length > max ? null : lines;
  }
  return { text, width, fit, wrap };
}
const nameOfCard = (t) => { t = String(t || '').trim(); return (!t || /^(visiting\s*card|विज़िटिंग\s*कार्ड|विजिटिंग\s*कार्ड)$/i.test(t)) ? 'LiveCard' : t; };

// User address sticker, 4 x 3 inch, landscape (4 in wide, 3 in high).
// John 22 Dec 2026: "If undelivered, please return to" + SpyWell InfoTech address in a single line, contact no., email, website;
// then "4*6 Size bada hai" -> 4 x 3 inch; heading just "To"; return address in 2 bigger lines ("दो लाइन में करो").
// a: { fontXB, fontB, lcid, what, order: {id,name,mobile,addr,city,state,pin}, ret: {name,addr,phone,email,web} }
export async function buildLabelPdf(lib: any, a: any): Promise<Uint8Array> {
  const { PDFDocument, rgb, hb } = lib;
  const PW = 288, PH = 216, M = 10, W = PW - 2 * M;
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard address sticker 4x3 in ' + (a.lcid || '')); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
  const p = doc.addPage([PW, PH]);
  const T = textKit(hb, a, p, PH);
  const red = rgb(0.83, 0.08, 0.11), ink = rgb(0.1, 0.1, 0.12), mut = rgb(0.42, 0.45, 0.5), white = rgb(1, 1, 1);
  const o = a.order || {}, rt = a.ret || {};
  // rounded corners (page radius 12, border radius 8, header bar rounded on top)
  p.drawSvgPath(rrPath(4, 4, PW - 8, PH - 8, 8), { x: 0, y: PH, borderColor: ink, borderWidth: 1 });
  { const r = 8, k = r * (1 - KR), x0 = 4, x1 = PW - 4, y0 = 4, y1 = 30;
    p.drawSvgPath(`M ${fx(x0)} ${fx(y1)} L ${fx(x0)} ${fx(y0 + r)} C ${fx(x0)} ${fx(y0 + k)} ${fx(x0 + k)} ${fx(y0)} ${fx(x0 + r)} ${fx(y0)} L ${fx(x1 - r)} ${fx(y0)} C ${fx(x1 - k)} ${fx(y0)} ${fx(x1)} ${fx(y0 + k)} ${fx(x1)} ${fx(y0 + r)} L ${fx(x1)} ${fx(y1)} Z`, { x: 0, y: PH, color: red, borderWidth: 0 }); }
  T.text('xb', 'LiveCard', M, 22, 15, white, 'l', W);
  const tr = [a.lcid, o.id != null ? '#' + o.id : '', a.what].filter(Boolean).join(' \u00b7 ');
  T.text('xb', tr, M, 21.5, T.fit('xb', tr, 11, 170), white, 'r', W);
  let y = 42;
  T.text('xb', 'To', M, y, 9, mut, 'l', W); y += 18;
  T.text('xb', o.name || '', M, y, T.fit('xb', o.name || '', 17, W), ink, 'l', W);
  let as = 13.5, lines = null; while (as >= 9 && !(lines = T.wrap('b', o.addr || '', as, W, 3))) as -= 0.5;
  if (!lines) lines = (T.wrap('b', o.addr || '', 9, W, 99) || []).slice(0, 3);
  for (const ln of lines) { y += as * 1.2; T.text('b', ln, M, y, as, ink, 'l', W); }
  // John: "PINcode State ke baad, Or mobile no. niche Bade font me"
  const cs = [o.city, o.state].filter(Boolean).join(', ') + (o.pin ? ' - ' + o.pin : '');
  if (cs.trim()) { y += 16; T.text('xb', cs, M, y, T.fit('xb', cs, 13, W), ink, 'l', W); }
  const by = PH - 60;
  if (o.mobile) T.text('xb', 'Mob: ' + o.mobile, M, by, T.fit('xb', 'Mob: ' + o.mobile, 20, W), ink, 'l', W);
  // return block (John: "दो लाइन में करो"): "If undelivered, please return to: <name>, <address>" in up to 2 lines, bigger; then contact, email, website
  const dy = PH - 52;
  p.drawLine({ start: { x: M, y: PH - dy }, end: { x: PW - M, y: PH - dy }, thickness: 0.9, color: ink }); // solid line (John: "Ek horizontal line ke niche 2 line me")
  const radd = [rt.name, rt.addr].filter((v) => v && String(v).trim()).join(', ');
  if (radd) {
    const l1 = 'If undelivered, please return to: ' + radd;
    let rs = 9, rl = null; while (rs > 5 && !(rl = T.wrap('xb', l1, rs, W, 2))) rs -= 0.25;
    if (!rl) { rs = 5; rl = (T.wrap('xb', l1, rs, W, 99) || []).slice(0, 2); }
    let ry = dy + 3;
    for (const ln of rl) { ry += rs * 1.18; T.text('xb', ln, M, ry, rs, ink, 'l', W); }
    const l2 = [rt.phone ? 'Contact: ' + rt.phone : '', rt.email ? 'Email: ' + rt.email : '', rt.web ? 'Web: ' + rt.web : ''].filter(Boolean).join('  \u00b7  ');
    if (l2) T.text('b', l2, M, PH - 10, T.fit('b', l2, 8, W, 4.5), ink, 'l', W);
  } else {
    T.text('b', 'From: LiveCard \u00b7 livecard.in', M, PH - 14, 8, mut, 'l', W);
  }
  roundCorners(p, PH, white, 0, 0, PW, PH, 12); // rounded sticker corners
  return await doc.save();
}

// QR table stand (3 x 4 inch) and QR wall sticker (4 x 6 inch). John 22 Dec 2026: "qr table stand 3*4", "QR wall sticker.4*6".
// a: { fontXB, fontB, logo (png bytes, round LiveCard logo), wIn, hIn, title, url, lcid }
export async function buildQrPdf(lib: any, a: any): Promise<Uint8Array> {
  const { PDFDocument, rgb, qrcode, hb } = lib;
  const PW = a.wIn * 72, PH = a.hIn * 72, s = PW / 216;
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard QR ' + a.wIn + 'x' + a.hIn + ' in ' + (a.lcid || '')); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
  const p = doc.addPage([PW, PH]);
  const T = textKit(hb, a, p, PH);
  const red = rgb(0.83, 0.08, 0.11), wine = rgb(0.48, 0.04, 0.06), ink = rgb(0.1, 0.1, 0.12), mut = rgb(0.38, 0.4, 0.45), white = rgb(1, 1, 1), soft = rgb(1, 0.96, 0.96);
  const M = 12 * s, IW = PW - 2 * M;
  // frame
  p.drawRectangle({ x: 0, y: 0, width: PW, height: PH, color: white });
  p.drawSvgPath(rrPath(5 * s, 5 * s, PW - 10 * s, PH - 10 * s, 9 * s), { x: 0, y: PH, borderColor: red, borderWidth: 2.4 * s }); // rounded (page corners 14 s)
  // sizes of the blocks, top to bottom
  const logo = Math.round(PW * 0.24), title = nameOfCard(a.title), ts = T.fit('xb', title, 17 * s, IW, 9 * s);
  const pillH = 17 * s, linkS = 8.5 * s, idS = 8 * s;
  const fixed = 9 * s + logo + 6 * s + ts * 1.15 + 6 * s + pillH + 9 * s /*qr*/ + 9 * s + linkS * 1.3 + idS * 1.4 + 10 * s;
  const qbox = Math.min(IW - 6 * s, PH - fixed);
  const extra = Math.max(0, PH - fixed - qbox), gap = extra / 6;
  let y = 9 * s + gap;
  if (a.logo) { const im = await doc.embedPng(a.logo); p.drawImage(im, { x: (PW - logo) / 2, y: PH - y - logo, width: logo, height: logo }); }
  y += logo + 6 * s + gap;
  y += ts * 0.85; T.text('xb', title, M, y, ts, wine, 'c', IW); y += ts * 0.3 + 6 * s + gap;
  const pill = 'स्कैन करें · Scan Me', ps = 9.5 * s, pw = T.width('xb', pill, ps) + 20 * s;
  p.drawRectangle({ x: (PW - pw) / 2, y: PH - y - pillH, width: pw, height: pillH, color: red });
  T.text('xb', pill, 0, y + pillH * 0.5 + ps * 0.3, ps, white, 'c', PW); y += pillH + 9 * s;
  // QR in a soft red box with a white quiet zone
  const bx = (PW - qbox) / 2;
  p.drawRectangle({ x: bx, y: PH - y - qbox, width: qbox, height: qbox, color: soft, borderColor: red, borderWidth: 1.2 * s });
  const pad = 7 * s, q = qrcode(0, 'M'); q.addData(String(a.qr || a.url)); q.make();
  const n = q.getModuleCount(), qs = qbox - 2 * pad, cell = qs / n, qx = bx + pad, qy = y + pad;
  p.drawRectangle({ x: qx - 2 * s, y: PH - qy - qs - 2 * s, width: qs + 4 * s, height: qs + 4 * s, color: white });
  for (let r = 0; r < n; r++) {
    let c0 = -1;
    for (let c = 0; c <= n; c++) {
      const dark = c < n && q.isDark(r, c);
      if (dark && c0 < 0) c0 = c;
      if (!dark && c0 >= 0) { p.drawRectangle({ x: qx + c0 * cell, y: PH - qy - (r + 1) * cell, width: (c - c0) * cell + 0.02, height: cell + 0.02, color: rgb(0, 0, 0) }); c0 = -1; }
    }
  }
  y += qbox + 9 * s + gap;
  const ln = String(a.url).replace(/^https?:\/\//, '');
  y += linkS; T.text('b', ln, M, y, T.fit('b', ln, linkS, IW, 5 * s), ink, 'c', IW); y += linkS * 0.3 + 3 * s;
  if (a.lcid) { y += idS; T.text('xb', 'LiveCard ID: ' + a.lcid, M, y, idS, mut, 'c', IW); }
  roundCorners(p, PH, white, 0, 0, PW, PH, 14 * s); // rounded sticker corners
  return await doc.save();
}

// Mobile back sticker, 1.5 x 2 inch each, 2 on one sheet (John 25 Dec 2026: "Include a small size sticker for mobile back panel",
// "1.5*2 Inch size thik rahega", "2 stickers", then "ठीक है" on the sample): red curved bands top and bottom, round LiveCard logo,
// name, "Visiting Card नहीं, अब LiveCard" between two lines, QR (LC ID link) in a rounded box, link, "स्कैन करें · मेरा LiveCard देखें".
// Then "Khali jagah jyada na ho to better hai", "Alag alag 2 Sticker ho": sticker 1 = this plain design with less empty space and a
// bigger QR; sticker 2 = the original card-front design (a.art = sticker-front-bleed.jpg, card art fitted to the height, edges extended).
// Then "Size and Empty space dekho": both exactly 450 x 600 (1.5 x 2 in), 1.5 mm bleed each and no gap, so the two trims are 3 mm apart;
// less empty space, bigger logo / name / QR / link. Layout in 300-dpi units; text as outlines, QR as vector.
// a: { fontXB, fontB, logo (png), art (jpg, optional), title, url, lcid, n }
export async function buildMobileStickerPdf(lib: any, a: any): Promise<Uint8Array> {
  const { PDFDocument, rgb, qrcode, hb } = lib;
  const u = 72 / 300, mm = 72 / 25.4, TW = 450 * u, TH = 600 * u, B = 1.5 * mm, G = 0, N = Math.max(1, a.n || 2);
  const PW = N * (TW + 2 * B) + (N - 1) * G, PH = TH + 2 * B;
  const doc = await PDFDocument.create();
  doc.setTitle('LiveCard mobile sticker 1.5x2 in'); doc.setCreator('LiveCard.in'); doc.setProducer('LiveCard.in');
  const p = doc.addPage([PW, PH]);
  const T = textKit(hb, a, p, PH);
  const c = (r, g, b) => rgb(r / 255, g / 255, b / 255);
  const RED = c(200, 20, 30), GREY = c(160, 160, 160), WHITE = rgb(1, 1, 1);
  const f = (v) => v.toFixed(2);
  const rr = (x, y, w, h, r) => `M ${f(x + r)} ${f(y)} L ${f(x + w - r)} ${f(y)} Q ${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)} L ${f(x + w)} ${f(y + h - r)} Q ${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} L ${f(x + r)} ${f(y + h)} Q ${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)} L ${f(x)} ${f(y + r)} Q ${f(x)} ${f(y)} ${f(x + r)} ${f(y)} Z`;
  const path = (d, o) => p.drawSvgPath(d, { x: 0, y: PH, ...o });
  const logo = a.logo ? await doc.embedPng(a.logo) : null, art = a.art ? await doc.embedJpg(a.art) : null;
  const qrDraw = (x0, y0, size, quiet) => { // x0, y0 top-left in pt (top-down), size in pt incl. quiet zone (modules)
    const cell = size / (nm + 2 * quiet);
    for (let r = 0; r < nm; r++) {
      let c0 = -1;
      for (let cc = 0; cc <= nm; cc++) {
        const dark = cc < nm && q.isDark(r, cc);
        if (dark && c0 < 0) c0 = cc;
        if (!dark && c0 >= 0) { p.drawRectangle({ x: x0 + (quiet + c0) * cell, y: PH - (y0 + (quiet + r + 1) * cell), width: (cc - c0) * cell + 0.02, height: cell + 0.02, color: rgb(0, 0, 0) }); c0 = -1; }
      }
    }
  };
  const name = nameOfCard(a.title), link = String(a.url || ''), shown = link.replace(/^https?:\/\//, '');
  const q = qrcode(0, 'M'); q.addData(String(a.qr || link)); q.make();
  const nm = q.getModuleCount();
  p.drawRectangle({ x: 0, y: 0, width: PW, height: PH, color: WHITE });
  for (let k = 0; k < N; k++) {
    const ox = k * (TW + 2 * B + G) + B, oy = B, X = (v) => ox + v * u, Y = (v) => oy + v * u;
    if (k === 1 && art) { // original design: card front art; positions in card canvas units (638 x 1011 + 24 bleed), as on the PVC card
      const U2 = PH / 1059, cx0 = ox - B + (TW + 2 * B - 686 * U2) / 2, CX = (v) => cx0 + (v + 24) * U2, CY = (v) => (v + 24) * U2;
      p.drawImage(art, { x: ox - B, y: 0, width: TW + 2 * B, height: PH });
      const cen = (kf, t, cy, max, size, color) => { const sz = T.fit(kf, t, size * U2, max * U2, 8 * U2); T.text(kf, t, CX(319) - 400 * U2, CY(cy) + 0.277 * sz, sz, color, 'c', 800 * U2); };
      cen('xb', name, 224, 440, 50, c(122, 10, 16));
      qrDraw(CX(319 - 170), CY(541 - 170), 340 * U2, 0); // bigger than on the card, still inside the white box (about 400 x 371)
      cen('b', shown, 757, 370, 31, c(51, 51, 51));
      if (a.lcid && /^LC\d{7}$/.test(a.lcid)) { const sz = 22 * U2; T.text('xb', a.lcid, CX(44), CY(880) + 0.277 * sz, sz, rgb(0, 0, 0), 'l', 300 * U2); }
      continue;
    }
    // curved red bands: red where y < top of the ellipse (cx 225, cy 137, rx 425, ry 123), at most 34 deep; mirrored at the bottom
    const band = (bottom) => {
      const pts = []; const x0 = -B / u, x1 = 450 + B / u;
      for (let i = 0; i <= 40; i++) { const xv = x0 + (x1 - x0) * i / 40, t = (xv - 225) / 425, e = 137 - 123 * Math.sqrt(Math.max(0, 1 - t * t)); pts.push([xv, Math.min(34, e)]); }
      const yy = (v) => bottom ? Y(600 - v) : Y(v), edge = bottom ? PH : 0;
      return `M ${f(X(x0))} ${f(edge)} L ${f(X(x1))} ${f(edge)} ` + pts.slice().reverse().map(([xv, yv]) => `L ${f(X(xv))} ${f(yy(yv))}`).join(' ') + ' Z';
    };
    path(band(false), { color: RED, borderWidth: 0 }); path(band(true), { color: RED, borderWidth: 0 });
    path(rr(X(1.5), Y(1.5), TW - 3 * u, TH - 3 * u, 28 * u), { borderColor: c(220, 220, 220), borderWidth: 3 * u });
    let y = 10;
    if (logo) p.drawImage(logo, { x: X(173), y: PH - Y(y) - 104 * u, width: 104 * u, height: 104 * u });
    y += 104;
    const ns = T.fit('xb', name, 38 * u, 420 * u, 14 * u);
    T.text('xb', name, ox, Y(y) + ns * 0.92, ns, c(90, 50, 50), 'c', TW); y += Math.max(30, ns / u) + 4;
    p.drawLine({ start: { x: X(150), y: PH - Y(y) }, end: { x: X(300), y: PH - Y(y) }, thickness: 2 * u, color: GREY }); y += 4;
    const tg = 'Visiting Card नहीं, अब LiveCard', ts = T.fit('xb', tg, 30 * u, 426 * u, 12 * u);
    T.text('xb', tg, ox, Y(y) + ts * 0.92, ts, RED, 'c', TW); y += ts / u + 10;
    p.drawLine({ start: { x: X(150), y: PH - Y(y) }, end: { x: X(300), y: PH - Y(y) }, thickness: 2 * u, color: GREY }); y += 6;
    path(rr(X(75), Y(y), 300 * u, 300 * u, 16 * u), { color: WHITE, borderColor: c(225, 225, 225), borderWidth: 2 * u });
    qrDraw(X(82), Y(y + 7), 286 * u, 1);
    y += 306;
    const us = T.fit('xb', shown, 26 * u, 426 * u, 10 * u);
    T.text('xb', shown, ox, Y(y) + us * 0.92, us, c(40, 40, 40), 'c', TW); y += us / u + 2;
    T.text('b', 'स्कैन करें · मेरा LiveCard देखें', ox, Y(y) + 19 * u * 0.92, 19 * u, c(110, 110, 110), 'c', TW);
  }
  for (let k = 0; k < N; k++) roundCorners(p, PH, WHITE, k * (TW + 2 * B + G) + B, B, TW, TH, 30 * u, B); // rounded corners on each sticker
  return await doc.save();
}
