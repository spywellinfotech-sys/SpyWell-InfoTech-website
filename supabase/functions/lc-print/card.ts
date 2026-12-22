// @ts-nocheck
// LiveCard print card PDF (server side), same layout as public/studio/printcard.js:
// debit-card size 53.98 x 85.6 mm portrait + 2 mm bleed, front (name, QR, link, NFC mark) + back.
// Coordinates below are printcard.js canvas units (638 x 1011 at 300 dpi), bleed = 24 units.
export async function buildCardPdf(lib: any, a: any): Promise<Uint8Array> {
  // lib: { PDFDocument, rgb, qrcode, hb (harfbuzzjs) }; a: { front, back, fontXB, fontB (Uint8Array), cards: [{title, url, link, nfc}] }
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
  if (back && !a.noBack) { const p = doc.addPage([PW, PH]); p.drawImage(back, { x: 0, y: 0, width: PW, height: PH }); }
  return await doc.save();
}
