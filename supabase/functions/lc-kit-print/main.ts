// LiveCard kit batch print files (26 Dec 2026). John: "10 kit ka ek Batch Ka Design bana ke mujhe mail pe bhejo",
// "Design Printer ko bhejne ka system ... admin panel se hona chahiye batch kitne kit ka print karana hai, Or send to printer ka button",
// "Kit ke sabhi QR pe Kit ID print hogi".
// Every QR of a kit (its card, its 5 stickers, its box label) is the kit's own Kit link livecard.in/LCK… with the Kit ID printed under it.
// Same card art and builders as the named-card printer files (lc-print/card.ts, imported at a fixed commit).
// Calls:
//   GET ?kb=<batch print token>&p=<part>&f=front|back|stickers|labels|list|zip   one file of 50 kits, built on click
//   POST {action:'send', batch, to:'admin'|'printer'}  admin JWT: mail the files (links; attached for up to 10 kits)
//   POST {action:'send_admin', batch}  x-lc-key (database): same mail to the admin only
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, rgb, degrees, StandardFonts } from "npm:pdf-lib@1.17.1";
import qrcode from "npm:qrcode-generator@1.4.4";
import * as hb from "npm:harfbuzzjs@1.6.4";
import { zipSync } from "npm:fflate@0.8.2";
import { buildCardPdf, buildQrPdf, buildMobileStickerPdf } from "../lc-print/card.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "Content-Disposition",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://livecard.in";
const SELF = () => Deno.env.get("SUPABASE_URL") + "/functions/v1/lc-kit-print";
const ASSET_SRC = ["https://raw.githubusercontent.com/spywellinfotech-sys/SpyWell-InfoTech-website/main/public/studio/print/", SITE + "/studio/print/"];
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
const page = (msg: string, st = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px system-ui;padding:30px;text-align:center;color:#7a0a10">${esc(msg)}</body>`, { status: st, headers: { ...cors, "Content-Type": "text/html; charset=utf-8" } });
const cache: Record<string, Uint8Array> = {};
async function asset(name: string): Promise<Uint8Array> {
  if (cache[name]) return cache[name];
  let last = "";
  for (const base of ASSET_SRC) {
    try { const r = await fetch(base + name); if (r.ok) { cache[name] = new Uint8Array(await r.arrayBuffer()); return cache[name]; } last = base + " " + r.status; } catch (e) { last = String(e); }
  }
  throw new Error("asset " + name + " " + last);
}
function b64(u: Uint8Array) { let s = ""; const n = 0x8000; for (let i = 0; i < u.length; i += n) s += String.fromCharCode(...u.subarray(i, i + n)); return btoa(s); }
async function brevo(key: string, m: { fromEmail: string; fromName: string; to: string; toName: string; subject: string; html: string; text: string; files?: { name: string; bytes: Uint8Array }[] }) {
  const body: any = { sender: { email: m.fromEmail, name: m.fromName }, to: [{ email: m.to, name: m.toName || m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text,
    replyTo: { email: m.fromEmail, name: m.fromName } };
  if (m.files && m.files.length) body.attachment = m.files.map((f) => ({ name: f.name, content: b64(f.bytes) }));
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error("brevo " + r.status + " " + t.slice(0, 200));
  return t;
}
async function zipOf(urls: { url: string; name: string }[], zipName: string): Promise<Response> {
  const got: (readonly [string, Uint8Array])[] = [];
  for (const x of urls) { // one at a time (each file is built by its own request; parallel builds hit the CPU limit)
    let ok = false;
    for (let i = 0; i < 2 && !ok; i++) { const r = await fetch(x.url); if (r.ok) { got.push([x.name, new Uint8Array(await r.arrayBuffer())] as const); ok = true; } }
    if (!ok) throw new Error("file " + x.name);
  }
  const files: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const [n, b] of got) files[n] = [b, { level: 0 }];
  return new Response(zipSync(files), { headers: { ...cors, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${zipName}"`, "Cache-Control": "no-store" } });
}
const lib = () => ({ PDFDocument, rgb, qrcode, hb });

const PART = 10; // kits per file (edge CPU limit)
const FILES: Record<string, { label: string; name: string }> = {
  front: { label: "1. कार्ड आगे (हर कार्ड का अपना QR और Kit ID)", name: "cards-front" },
  back: { label: "1. कार्ड पीछे (सब कार्ड पर एक जैसा, ऐप डाउनलोड QR के साथ)", name: "card-back" },
  stickers: { label: "2. QR स्टिकर 1.5x2 इंच, A4 शीट पर (हर किट के 6, उसी Kit ID के)", name: "qr-stickers-1.5x2in" },
  wall: { label: "3. दीवार स्टिकर 4x6 इंच, A4 शीट पर (हर किट का 1, उसी Kit ID का)", name: "wall-sticker-4x6in" },
  labels: { label: "4. लिफ़ाफ़े का स्टिकर 4 x 3.1 इंच, A4 शीट पर (कार्ड वाला डिज़ाइन, कंपनी का पता और किट नंबर; कोई किट QR नहीं)", name: "envelope-stickers-4in" },
  tsticker: { label: "6. टेबल स्टिकर (QR) 3x4 इंच, A4 शीट पर (हर किट का 1, उसी Kit ID का)", name: "table-sticker-qr-3x4in" },
  tcard: { label: "6. टेबल स्टिकर (कार्ड डिज़ाइन) 3 इंच चौड़ा, A4 शीट पर (हर किट का 1)", name: "table-sticker-card-3in" },
  list: { label: "लिस्ट (CSV): किट, Kit ID, NFC में लिखने का लिंक", name: "list" },
};
const kitUrl = (kid: string) => SITE + "/" + kid;
// John 26 Dec 2026: "Chhute na, aage se". Every item of the old named-card printer job must have a kit version; the build stops if
// one is missing. Old job: card front, card back, table stand 3x4, wall sticker 4x6, address sticker 4x3, mobile stickers 1.5x2.
// Address sticker: left out of kits by John ("Kit me address wale sticker nahi banenge"); the envelope sticker carries the company address.
// John 27 Dec 2026, printer's "One Kit" sheet: "Is Format me pura batch banana hai, 5 no. Ko chhod ke" (no table stand sheet file)
const KIT_CHECK: [string, string][] = [["front", "कार्ड आगे"], ["back", "कार्ड पीछे"], ["stickers", "QR स्टिकर 1.5x2 (6)"], ["wall", "दीवार स्टिकर 4x6"],
  ["labels", "लिफ़ाफ़े का स्टिकर"], ["tsticker", "टेबल स्टिकर QR 3x4"], ["tcard", "टेबल स्टिकर कार्ड डिज़ाइन"], ["list", "लिस्ट"]];
for (const [k] of KIT_CHECK) if (!FILES[k]) throw new Error("kit file missing in FILES: " + k);
async function data(token: string, part: number) {
  const t = String(token || "").replace(/[^a-f0-9]/g, "");
  if (t.length < 24) return null;
  const { data: b } = await sb.from("lc_kit_batches").select("id,batch_no,qty,test,type_id,print_token,note").eq("print_token", t).maybeSingle();
  if (!b) return null;
  const { data: ty } = await sb.from("lc_kit_types").select("code,name,kit_price,pvc,nfc,stickers").eq("id", b.type_id).maybeSingle();
  const { data: all } = await sb.from("lc_kits").select("id,kit_code,serial").eq("batch_id", b.id).order("serial").limit(5000);
  const kits = all || [], parts = Math.max(1, Math.ceil(kits.length / PART)), p = Math.min(Math.max(1, part || 1), parts);
  const slice = kits.slice((p - 1) * PART, p * PART), ids = slice.map((k: any) => k.id);
  const { data: items } = ids.length ? await sb.from("lc_kit_items").select("id,kit_id,kind,link_id,item_code").in("kit_id", ids).order("id").limit(2000) : { data: [] as any[] };
  const rows = slice.map((k: any) => {
    const its = (items || []).filter((i: any) => i.kit_id === k.id);
    const cards = its.filter((i: any) => i.kind !== "sticker" && i.link_id).sort((x: any, y: any) => (x.kind === "nfc" ? 1 : 0) - (y.kind === "nfc" ? 1 : 0) || x.id - y.id);
    const kid = cards.length ? cards[0].link_id : "";
    return { code: k.kit_code, kid, cards: cards.map((c: any) => ({ kind: c.kind, kid, item: c.item_code })), stickers: its.filter((i: any) => i.kind === "sticker").length };
  });
  return { b, ty, rows, parts, p, total: kits.length };
}
// John 26 Dec 2026: "PvC card pe back side me Hamare app download karne ka QR bhi print hona chahiye": an app-download panel
// (livecard.in/getapp/) over the last two feature tiles of the back art (landscape art turned 90 deg in a portrait page).
async function addAppQr(lib: any, bytes: Uint8Array, a: any): Promise<Uint8Array> {
  const { PDFDocument, rgb, qrcode, hb } = lib;
  const doc = await PDFDocument.load(bytes), p = doc.getPage(0);
  const W = 638, BL = 24, U = (53.98 / W) * 72 / 25.4, PH = p.getHeight();
  // landscape units (1011 x 638, y down) -> pdf points
  const P = (x: number, y: number): [number, number] => [(W - y + BL) * U, PH - (x + BL) * U];
  const rectL = (x0: number, y0: number, x1: number, y1: number, o: any) => { const [X, Y] = P(x1, y1); p.drawRectangle({ x: X, y: Y, width: (y1 - y0) * U, height: (x1 - x0) * U, ...o }); };
  const rr = (x0: number, y0: number, x1: number, y1: number, r: number) => { // rounded rect path in landscape units -> svg (page top-down)
    const pt = (x: number, y: number) => { const [X, Y] = P(x, y); return X.toFixed(2) + ' ' + (PH - Y).toFixed(2); };
    return `M ${pt(x0 + r, y0)} L ${pt(x1 - r, y0)} Q ${pt(x1, y0)} ${pt(x1, y0 + r)} L ${pt(x1, y1 - r)} Q ${pt(x1, y1)} ${pt(x1 - r, y1)} L ${pt(x0 + r, y1)} Q ${pt(x0, y1)} ${pt(x0, y1 - r)} L ${pt(x0, y0 + r)} Q ${pt(x0, y0)} ${pt(x0 + r, y0)} Z`;
  };
  const red = rgb(0.83, 0.08, 0.11), wine = rgb(0.48, 0.04, 0.06), ink = rgb(0.15, 0.15, 0.17), white = rgb(1, 1, 1);
  const x0 = 708, y0 = 366, x1 = 980, y1 = 514;
  p.drawSvgPath(rr(x0, y0, x1, y1, 16), { x: 0, y: PH, color: white, borderColor: red, borderWidth: 2.2 * U });
  // QR (upright when the card is held in landscape)
  const qs = 124, qx = x1 - 10 - qs, qy = (y0 + y1) / 2 - qs / 2;
  const q = qrcode(0, 'M'); q.addData(String(a.url)); q.make();
  const n = q.getModuleCount(), cell = qs / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) rectL(qx + c * cell, qy + r * cell, qx + (c + 1) * cell + 0.04, qy + (r + 1) * cell + 0.04, { color: rgb(0, 0, 0) });
  // text, shaped with HarfBuzz and drawn as outlines, turned with the art
  const face = new hb.Face(new hb.Blob(a.fontXB)), font = new hb.Font(face), upem = face.upem || 1000;
  const shape = (txt: string) => { const buf = new hb.Buffer(); buf.addText(txt); buf.guessSegmentProperties(); hb.shape(font, buf); const inf = buf.getGlyphInfos(), pos = buf.getGlyphPositions(); let adv = 0; const gl: any[] = []; inf.forEach((g: any, i: number) => { gl.push({ d: font.glyphToPath(g.codepoint), x: adv + pos[i].xOffset, y: pos[i].yOffset }); adv += pos[i].xAdvance; }); return { adv: adv / upem, gl }; };
  const tx0 = x0 + 10, tw = qx - 16 - tx0;
  const line = (txt: string, cy: number, size: number, color: any) => {
    let s = size, sh = shape(txt); while (s > 10 && sh.adv * s > tw) s -= 1;
    const sc = s / upem, lx = tx0 + (tw - sh.adv * s) / 2, base = cy + 0.277 * s; let d = '';
    for (const g of sh.gl) { if (!g.d) continue; d += g.d.replace(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g, (_: string, px: string, py: string) => { const xl = lx + (g.x + +px) * sc, yl = base - (g.y + +py) * sc; const [X, Y] = P(xl, yl); return X.toFixed(3) + ' ' + (PH - Y).toFixed(3); }) + ' '; }
    if (d) p.drawSvgPath(d, { x: 0, y: PH, color, borderWidth: 0 });
  };
  const cy = (y0 + y1) / 2;
  line('LiveCard ऐप', cy - 40, 25, red);
  line('डाउनलोड करें', cy - 4, 24, wine);
  line('स्कैन करें →', cy + 36, 18, ink);
  return await doc.save();
}

async function merge(list: Uint8Array[]): Promise<Uint8Array> {
  const d = await PDFDocument.create(); d.setTitle("LiveCard kit print"); d.setCreator("LiveCard.in"); d.setProducer("LiveCard.in");
  for (const x of list) { const s = await PDFDocument.load(x); const pg = await d.copyPages(s, s.getPageIndices()); pg.forEach((q) => d.addPage(q)); }
  return await d.save();
}
// John 27 Dec 2026, his printer's one-kit layout ("Table Stand" + "Table Sticker") and his tent sample ("Kya ye mere stand ke liye
// compatible hai"): self-locking flat-pack table tent, 3 in wide, flat height 11.25 in, 350 GSM. Top to bottom: locking tab 1.25 in
// (0.63 in full width + 0.62 in tab), crease, base panel 2 in, crease, front panel 4 in (art upside down), apex crease, back panel 4 in
// (art upright, its lowest 0.5 in white with a 1.5 in slit for the tab). Both faces carry the kit's own QR (same 3x4 art as the
// stickers). Page = trim + 1.5 mm bleed. a = null: the die-line guide only (same page size, cut / crease / slit), no art.
async function buildTent(d: any, a: any): Promise<Uint8Array> {
  const IN = 72, B = 1.5 * 72 / 25.4, TW = 3 * IN, TH = 11.25 * IN, PW = TW + 2 * B, PH = TH + 2 * B;
  const yT = (inch: number) => PH - B - inch * IN; // pdf y of a line `inch` below the trim top
  const doc = await PDFDocument.create(); doc.setTitle(a ? "LiveCard kit table tent" : "LiveCard table tent die-line"); doc.setCreator("LiveCard.in"); doc.setProducer("LiveCard.in");
  const fb = await doc.embedFont(StandardFonts.HelveticaBold), fr = await doc.embedFont(StandardFonts.Helvetica);
  const RED = rgb(0.83, 0.07, 0.11), MUT = rgb(0.45, 0.47, 0.52), K = rgb(0, 0, 0);
  const tabW = 1.4 * IN, neckW = 1.12 * IN, tabH = 0.62 * IN, notchH = 0.2 * IN, cx = PW / 2;
  const cut = (pg: any) => { // outline: body with rounded shoulders + tab with notches, svg coords from page top
    const L = B, R = B + TW, top = B + tabH, bot = B + TH, r = 0.18 * IN, tl = cx - tabW / 2, tr = cx + tabW / 2, nl = cx - neckW / 2, nr = cx + neckW / 2, tr2 = 0.12 * IN;
    const path = `M ${L} ${top + r} Q ${L} ${top} ${L + r} ${top} L ${nl} ${top} L ${nl} ${top - notchH} L ${tl} ${top - notchH} L ${tl} ${B + tr2} Q ${tl} ${B} ${tl + tr2} ${B} L ${tr - tr2} ${B} Q ${tr} ${B} ${tr} ${B + tr2} L ${tr} ${top - notchH} L ${nr} ${top - notchH} L ${nr} ${top} L ${R - r} ${top} Q ${R} ${top} ${R} ${top + r} L ${R} ${bot} L ${L} ${bot} Z`;
    pg.drawSvgPath(path, { x: 0, y: PH, borderColor: K, borderWidth: 0.6 });
  };
  const creases = [1.25, 3.25, 7.25], slitY = 11.25 - 0.5, slitW = 1.5 * IN;
  const marks = (pg: any) => {
    for (const c of creases) pg.drawLine({ start: { x: B, y: yT(c) }, end: { x: B + TW, y: yT(c) }, thickness: 0.6, color: RED, dashArray: [4, 3] });
    pg.drawRectangle({ x: cx - slitW / 2, y: yT(slitY) - 1.2, width: slitW, height: 2.4, color: RED });
  };
  if (!a) {
    const pg = doc.addPage([PW, PH]);
    pg.drawRectangle({ x: 0, y: 0, width: PW, height: PH, color: rgb(1, 1, 1) });
    cut(pg); marks(pg);
    const t = (s: string, y: number, z = 7, f = fr, c = MUT) => pg.drawText(s, { x: cx - f.widthOfTextAtSize(s, z) / 2, y, size: z, font: f, color: c });
    t("LOCKING TAB", yT(0.95), 6.5, fb, K);
    t("BASE PANEL 3 x 2 in", yT(2.3), 7.5, fb, K); t("(fold under, sits on table)", yT(2.5));
    t("FRONT PANEL 3 x 4 in", yT(5.2), 7.5, fb, K); t("art printed upside down", yT(5.4));
    t("TOP APEX FOLD", yT(7.12), 6, fb, RED);
    t("BACK PANEL 3 x 4 in", yT(9.2), 7.5, fb, K); t("art right side up", yT(9.4));
    t("SLIT 1.5 in (cut) - 0.5 in from bottom", yT(slitY) - 10, 6.2, fb, RED);
    t("Solid black = cut  |  Red dashed = crease  |  Red bar = slit", B + 6, 5.6);
    t("Trim 3 x 11.25 in, page has 1.5 mm bleed. 350 GSM matte.", B + 14, 5.6);
    return await doc.save();
  }
  for (const r of d.rows) {
    if (!r.kid) continue;
    const pg = doc.addPage([PW, PH]);
    pg.drawRectangle({ x: 0, y: 0, width: PW, height: PH, color: rgb(1, 1, 1) });
    const front = await buildQrPdf(lib(), { ...a, wIn: 3, hIn: 4, title: "LiveCard", url: kitUrl(r.kid), lcid: "" });
    const back = await buildQrPdf(lib(), { ...a, wIn: 3, hIn: 3.5, title: "LiveCard", url: kitUrl(r.kid), lcid: "" });
    const [ef] = await doc.embedPdf(front, [0]), [eb] = await doc.embedPdf(back, [0]);
    // front panel 3.25..7.25 in, turned 180 deg (reads upright once the tent stands)
    pg.drawPage(ef, { x: B + TW, y: yT(3.25), width: TW, height: 4 * IN, rotate: degrees(180) });
    // back panel 7.25..10.75 in upright, then 0.5 in white strip with the slit
    pg.drawPage(eb, { x: B, y: yT(10.75), width: TW, height: 3.5 * IN });
    // base panel: kit number small, for matching (it sits under the tent)
    const kt = "KIT " + r.code; pg.drawText(kt, { x: cx - fb.widthOfTextAtSize(kt, 8) / 2, y: yT(2.35), size: 8, font: fb, color: MUT });
    const w = "www.livecard.in"; pg.drawText(w, { x: cx - fr.widthOfTextAtSize(w, 7) / 2, y: yT(2.6), size: 7, font: fr, color: MUT });
  }
  return await doc.save();
}

// John 27 Dec 2026: "Paper waste na ho Alag alag size ke sticker alag alag page pe banao", "A4 size pe banao": every sticker size is
// ganged on its own A4 sheets (portrait, piece turned 90 deg when that fits more), pieces in kit order, crop marks in the margin.
// pieces: { bytes (pdf), page, times }; bleed: the piece's bleed in pt (pieces with bleed touch, trim marks inset by it); gap between
// pieces without bleed.
async function gang(pieces: { bytes: Uint8Array; page: number; times: number; tag?: string }[], o: { title: string; bleed: number; gap: number }): Promise<Uint8Array> {
  const SW = 595.28, SH = 841.89, M = 22; // A4, 22 pt margin for marks and caption
  const doc = await PDFDocument.create(); doc.setTitle("LiveCard " + o.title + " (A4)"); doc.setCreator("LiveCard.in"); doc.setProducer("LiveCard.in");
  const fr = await doc.embedFont(StandardFonts.Helvetica), K = rgb(0, 0, 0);
  const emb = new Map<Uint8Array, any[]>();
  const list: { ep: any; tag: string }[] = [];
  for (const pc of pieces) {
    if (!emb.has(pc.bytes)) { const src = await PDFDocument.load(pc.bytes); emb.set(pc.bytes, await doc.embedPdf(pc.bytes, src.getPageIndices())); }
    const ep = emb.get(pc.bytes)![pc.page];
    for (let k = 0; k < pc.times; k++) list.push({ ep, tag: pc.tag || "" });
  }
  if (!list.length) { doc.addPage([SW, SH]); return await doc.save(); }
  const w0 = list[0].ep.width, h0 = list[0].ep.height, g = o.gap;
  const fit = (w: number, h: number) => ({ c: Math.floor((SW - 2 * M + g) / (w + g)), r: Math.floor((SH - 2 * M + g) / (h + g)) });
  const a = fit(w0, h0), b = fit(h0, w0), rot = b.c * b.r > a.c * a.r;
  const { c: C, r: R } = rot ? b : a, w = rot ? h0 : w0, h = rot ? w0 : h0, per = Math.max(1, C * R), sheets = Math.ceil(list.length / per);
  const gw = C * w + (C - 1) * g, gh = R * h + (R - 1) * g, x0 = (SW - gw) / 2, yTop = (SH + gh) / 2;
  for (let s = 0; s < sheets; s++) {
    const pg = doc.addPage([SW, SH]), items = list.slice(s * per, (s + 1) * per);
    items.forEach((it, i) => {
      const c = i % C, r = Math.floor(i / C), x = x0 + c * (w + g), y = yTop - (r + 1) * h - r * g;
      if (rot) pg.drawPage(it.ep, { x: x + w, y, width: h, height: w, rotate: degrees(90) });
      else pg.drawPage(it.ep, { x, y, width: w, height: h });
    });
    // crop marks at every trim line, outside the grid
    const used = Math.ceil(items.length / C), L = 9, off = 3, bl = o.bleed;
    const xs: number[] = [], ys: number[] = [];
    for (let c = 0; c < C; c++) { const x = x0 + c * (w + g); xs.push(x + bl, x + w - bl); }
    for (let r = 0; r < used; r++) { const y = yTop - (r + 1) * h - r * g; ys.push(y + bl, y + h - bl); }
    const yb = yTop - used * h - (used - 1) * g;
    for (const x of xs) { pg.drawLine({ start: { x, y: yTop + off }, end: { x, y: yTop + off + L }, thickness: 0.3, color: K }); pg.drawLine({ start: { x, y: yb - off }, end: { x, y: yb - off - L }, thickness: 0.3, color: K }); }
    for (const y of ys) { pg.drawLine({ start: { x: x0 - off, y }, end: { x: x0 - off - L, y }, thickness: 0.3, color: K }); pg.drawLine({ start: { x: x0 + gw + off, y }, end: { x: x0 + gw + off + L, y }, thickness: 0.3, color: K }); }
    const tags = items.map((it) => it.tag).filter(Boolean), cap = `LiveCard · ${o.title} · A4 sheet ${s + 1}/${sheets} · ${items.length} pcs` + (tags.length ? ` · ${tags[0]}${tags.length > 1 && tags[tags.length - 1] !== tags[0] ? " to " + tags[tags.length - 1] : ""}` : "");
    pg.drawText(cap, { x: M, y: 8, size: 6.5, font: fr, color: rgb(0.4, 0.4, 0.45) });
  }
  return await doc.save();
}

async function file(d: any, f: string): Promise<{ bytes: Uint8Array; type: string }> {
  if (f === "list") {
    const csv = ["kit,kit_id,card,qr_link,nfc_write_link"].concat(d.rows.flatMap((r: any) => r.cards.map((c: any) => [r.code, c.kid, c.item + " " + String(c.kind).toUpperCase(), kitUrl(c.kid), c.kind === "nfc" ? kitUrl(c.kid) + "?n=1" : ""].join(",")))).join("\n");
    return { bytes: new TextEncoder().encode("\ufeff" + csv), type: "text/csv; charset=utf-8" };
  }
  const [front, back, fontXB, fontB, logo] = await Promise.all(["card-front-bleed.jpg", "card-back-bleed.jpg", "Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf", "livecard-round-logo-360.png"].map(asset));
  const cards = d.rows.flatMap((r: any) => r.cards.map((c: any) => ({ title: "LiveCard", url: kitUrl(c.kid), link: "livecard.in/" + c.kid, nfc: c.kind === "nfc" })));
  const plain = [{ title: "LiveCard", url: SITE, link: "livecard.in", nfc: false }];
  if (f === "front") return { bytes: await buildCardPdf(lib(), { front, back, fontXB, fontB, cards: cards.length ? cards : plain, lcid: "", noBack: true }), type: "application/pdf" };
  const backPdf = async () => await addAppQr(lib(), await buildCardPdf(lib(), { front, back, fontXB, fontB, cards: plain, lcid: "", noFront: true }), { url: SITE + "/getapp/", fontXB });
  if (f === "back") return { bytes: await backPdf(), type: "application/pdf" };
  if (f === "stickers") {
    // one sticker per kit is built and placed as many times as the kit has stickers (all the same Kit ID), ganged on A4
    const pcs = [];
    for (const r of d.rows) {
      const ns = Math.max(r.stickers || 0, Number(d.ty?.stickers) || 0); if (!r.kid || ns < 1) continue;
      pcs.push({ bytes: await buildMobileStickerPdf(lib(), { fontXB, fontB, logo, title: "LiveCard", url: kitUrl(r.kid), lcid: "", n: 1 }), page: 0, times: ns, tag: r.code });
    }
    return { bytes: await gang(pcs, { title: "QR stickers 1.5 x 2 in", bleed: 1.5 * 72 / 25.4, gap: 0 }), type: "application/pdf" };
  }
  if (f === "tsticker" || f === "wall") {
    // John 26 Dec 2026: "WALL Sticker 4*6 Table stand sticker 3*4 nhi h": one of each per kit, same design as the named-card printer files
    const out: Uint8Array[] = [], wIn = f === "wall" ? 4 : 3, hIn = f === "wall" ? 6 : 4; // tsticker = the 3x4 table sticker
    const pcs = [];
    for (const r of d.rows) if (r.kid) pcs.push({ bytes: await buildQrPdf(lib(), { fontXB, fontB, logo, wIn, hIn, title: "LiveCard", url: kitUrl(r.kid), lcid: "" }), page: 0, times: 1, tag: r.code });
    return { bytes: await gang(pcs, { title: f === "wall" ? "wall stickers 4 x 6 in" : "table stickers (QR) 3 x 4 in", bleed: 0, gap: 6 }), type: "application/pdf" };
  }
  if (f === "tcard") {
    // printer's sheet item 6, second piece: the card design (card back with the app QR) as a landscape sticker 3 in wide (+1.5 mm bleed)
    const bp = await backPdf(), src = await PDFDocument.load(bp), sp = src.getPage(0), w = sp.getWidth(), h = sp.getHeight();
    const doc = await PDFDocument.create(); doc.setTitle("LiveCard kit table sticker (card design)"); doc.setCreator("LiveCard.in"); doc.setProducer("LiveCard.in");
    const [ep] = await doc.embedPdf(bp, [0]), s2 = (3 * 72 + 2 * 1.5 * 72 / 25.4) / h;
    const pg = doc.addPage([h * s2, w * s2]); pg.drawPage(ep, { x: h * s2, y: 0, width: w * s2, height: h * s2, rotate: degrees(90) });
    const one = await doc.save(), n = d.rows.filter((r: any) => r.kid).length;
    return { bytes: await gang([{ bytes: one, page: 0, times: n, tag: "" }], { title: "table stickers (card design) 3 in", bleed: 1.5 * 72 / 25.4, gap: 0 }), type: "application/pdf" };
  }
  if (f === "labels") {
    // John 26 Dec 2026: "Ek envelope pe upar sticker lagana hai", "card pe jo back side pe design hai vo lagwa do", "KIT KA QR nhi",
    // "Vo sealed envelope me jayega", "Koi or use kar sakte hai": the card back design (with the app QR), turned upright and 4 in wide
    // (+1.5 mm bleed), with only the kit number (LC-PV-000001) printed small. No Kit-ID QR or LCK link outside the sealed envelope:
    // the kit number opens nothing (only the retailer's own panel finds it); activation needs the card's QR inside.
    // + John: "Or company address email website bhi": a white strip under the design with SpyWell InfoTech's address, mail, website.
    const bp = await backPdf(), src = await PDFDocument.load(bp), sp = src.getPage(0), w = sp.getWidth(), h = sp.getHeight();
    const doc = await PDFDocument.create(); doc.setTitle("LiveCard kit envelope stickers"); doc.setCreator("LiveCard.in"); doc.setProducer("LiveCard.in");
    const [ep] = await doc.embedPdf(bp, [0]), fb = await doc.embedFont(StandardFonts.HelveticaBold), fr = await doc.embedFont(StandardFonts.Helvetica);
    const s = (4 * 72 + 2 * 1.5 * 72 / 25.4) / h, PW = h * s, FH = 40, PH = w * s + FH;
    const RED = rgb(0.83, 0.07, 0.11), INK = rgb(0.13, 0.14, 0.17), MUT = rgb(0.38, 0.4, 0.45);
    const addr = "189, Meerpur Gandewer, Behat, Chakrata Road, Saharanpur, Uttar Pradesh";
    for (const r of d.rows) {
      const pg = doc.addPage([PW, PH]);
      pg.drawRectangle({ x: 0, y: 0, width: PW, height: PH, color: rgb(1, 1, 1) });
      pg.drawPage(ep, { x: PW, y: FH, width: w * s, height: h * s, rotate: degrees(90) });
      const L = 14, R = PW - 14;
      pg.drawLine({ start: { x: L, y: FH - 1 }, end: { x: R, y: FH - 1 }, thickness: 0.5, color: rgb(0.88, 0.88, 0.9) });
      const kt = "KIT  " + r.code, kz = 9.5, kw = fb.widthOfTextAtSize(kt, kz) + 14;
      pg.drawRectangle({ x: R - kw, y: 12, width: kw, height: 18, color: RED });
      pg.drawText(kt, { x: R - kw + 7, y: 17.6, size: kz, font: fb, color: rgb(1, 1, 1) });
      const aw = R - kw - 8 - L; let az = 6.4; while (az > 4.6 && fr.widthOfTextAtSize(addr, az) > aw) az -= 0.1;
      pg.drawText("SpyWell InfoTech", { x: L, y: 26, size: 7.2, font: fb, color: INK });
      pg.drawText(addr, { x: L, y: 17.5, size: az, font: fr, color: MUT });
      pg.drawText("admin@livecard.in  ·  www.livecard.in", { x: L, y: 9, size: 6.6, font: fb, color: RED });
    }
    const all = await doc.save(), kits = d.rows.map((r: any) => r.code);
    return { bytes: await gang(kits.map((c: string, i: number) => ({ bytes: all, page: i, times: 1, tag: c })), { title: "envelope stickers 4 x 3.1 in", bleed: 1.5 * 72 / 25.4, gap: 0 }), type: "application/pdf" };
  }
  const csv = ["kit,kit_id,card,qr_link,nfc_write_link"].concat(d.rows.flatMap((r: any) => r.cards.map((c: any) => [r.code, c.kid, c.item + " " + String(c.kind).toUpperCase(), kitUrl(c.kid), c.kind === "nfc" ? kitUrl(c.kid) + "?n=1" : ""].join(",")))).join("\n");
  return { bytes: new TextEncoder().encode("\ufeff" + csv), type: "text/csv; charset=utf-8" };
}
const fname = (d: any, f: string) => `${d.b.batch_no}${d.parts > 1 ? "-part" + d.p : ""}-${FILES[f].name}.${f === "list" ? "csv" : "pdf"}`;
async function download(u: URL): Promise<Response> {
  const f = u.searchParams.get("f") || "zip", p = Number(u.searchParams.get("p")) || 1;
  const d = await data(u.searchParams.get("kb") || "", p);
  if (!d) return page("यह लिंक नहीं मिला। LiveCard से संपर्क करें: admin@livecard.in", 404);
  if (f === "zip") return await zipOf(Object.keys(FILES).map((k) => ({ url: `${SELF()}?kb=${d.b.print_token}&p=${d.p}&f=${k}`, name: fname(d, k) })), `${d.b.batch_no}${d.parts > 1 ? "-part" + d.p : ""}-print-files.zip`);
  if (f === "mail") return new Response(mailHtml(d.b, d, true), { headers: { ...cors, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }); // preview of the printer mail text, no mail sent
  if (!FILES[f]) return page("Wrong link", 400);
  const x = await file(d, f);
  return new Response(x.bytes, { headers: { ...cors, "Content-Type": x.type, "Content-Disposition": `${u.searchParams.get("view") === "1" ? "inline" : "attachment"}; filename="${fname(d, f)}"`, "Cache-Control": "no-store" } });
}
function mailHtml(b: any, d: any, attached: boolean): string {
  const note = String(b.note || "").trim();
  const ty = d.ty || {}, perKit = (ty.pvc || 0) + (ty.nfc || 0), nCards = d.total * (perKit || 1);
  const links: string[] = [];
  for (let p = 1; p <= d.parts; p++) {
    const base = `${SELF()}?kb=${b.print_token}&p=${p}`;
    links.push(`<p style="margin:12px 0 4px"><b>${d.parts > 1 ? "हिस्सा " + p + " (किट " + ((p - 1) * PART + 1) + "-" + Math.min(p * PART, d.total) + ")" : "फ़ाइलें"}</b></p>` +
      `<p style="margin:0 0 8px"><a href="${esc(base + "&f=zip")}" style="display:inline-block;background:#d4141c;color:#fff;text-decoration:none;font-weight:700;padding:10px 16px;border-radius:10px">⬇️ सब फ़ाइलें एक ZIP में</a></p>` +
      Object.keys(FILES).map((f) => `<div style="margin:2px 0">• <a href="${esc(base + "&f=" + f)}">${esc(FILES[f].label)}</a></div>`).join(""));
  }
  return `<div style="font:15px Arial,sans-serif;color:#222;max-width:620px">
<h2 style="color:#d4141c;margin:0 0 6px">🖨 LiveCard किट प्रिंट · बैच ${esc(b.batch_no)}</h2>
<p style="margin:0 0 10px">${esc(ty.name || "किट")}: <b>${d.total} किट</b> (${nCards} कार्ड, हर किट में ${ty.stickers ?? 6} QR स्टिकर, 1 दीवार स्टिकर, लिफ़ाफ़े का 1 स्टिकर और 2 टेबल स्टिकर)। ${attached ? "सब फ़ाइलें इस मेल के साथ लगी हैं, नीचे के लिंक से भी डाउनलोड कर सकते हैं।" : "फ़ाइलें नीचे के लिंक से डाउनलोड करें।"}</p>
<ul style="margin:0 0 10px;padding-left:18px;font-size:14px">
<li>1. कार्ड: PVC, 54 x 86 mm, 2 mm bleed, हर किट 1। आगे की फ़ाइल में हर पेज एक कार्ड है, हर कार्ड का QR और Kit ID अलग है। पीछे की फ़ाइल एक ही पेज है, हर कार्ड के पीछे यही छापें (${nCards} कॉपी)।</li>
<li>सब स्टिकर A4 शीट पर हैं, हर साइज़ की अलग फ़ाइल, किनारे पर कटिंग के निशान। किट के क्रम में लगे हैं, हर स्टिकर पर उसका Kit ID या किट नंबर है।</li>\n<li>2. QR स्टिकर 1.5 x 2 इंच: हर किट के ${ty.stickers ?? 6} (गोल कोने)।</li>
<li>3. दीवार स्टिकर 4 x 6 इंच: हर किट का 1, उसी Kit ID के QR के साथ।</li>
<li>4. लिफ़ाफ़े का स्टिकर 4 x 3.1 इंच: कार्ड वाला डिज़ाइन, नीचे कंपनी का पता, ईमेल, वेबसाइट और किट नंबर (जैसे ${esc(d.rows?.[0]?.code || "")}), कोई QR नहीं। लिफ़ाफ़ा 10 x 4.5 इंच।</li>
<li>5. टेबल स्टैंड शीट (11.5 x 3 इंच): इसकी फ़ाइल नहीं है।</li>
<li>6. टेबल स्टिकर, हर किट का 1 सेट: QR वाला 3 x 4 इंच (उसी Kit ID का) और कार्ड डिज़ाइन वाला 3 इंच चौड़ा।</li>
<li>एक किट = ऊपर की सब चीज़ें एक बंद (सील) लिफ़ाफ़े में, ऊपर उसी किट नंबर का स्टिकर। सब फ़ाइलें एक ही क्रम में हैं (पहला कार्ड = पहले स्टिकर = पहला लिफ़ाफ़ा); मिलान के लिए लिस्ट (CSV) में किट नंबर और Kit ID दोनों हैं।</li>
${ty.nfc ? "<li><b>NFC:</b> हर NFC कार्ड में लिस्ट (CSV) का nfc_write_link लिखें।</li>" : ""}
</ul>${note ? `<div style="margin:12px 0;padding:12px 14px;border:2px solid #d4141c;border-radius:12px;background:#fff5f5"><b style="color:#d4141c">LiveCard का संदेश / Message from LiveCard:</b><br>${esc(note).replace(/\n/g, "<br>")}</div>` : ""}${links.join("")}
<p style="color:#999;font-size:12px;margin-top:14px">LiveCard.in · एडमिन पैनल से भेजा गया · admin@livecard.in</p></div>`;
}
async function send(batchId: number, to: string, uid: string | null) {
  const { data: b } = await sb.from("lc_kit_batches").select("id,batch_no,print_token,test,note").eq("id", batchId).maybeSingle();
  if (!b) return { error: "batch" };
  if (to === "printer" && b.test) return { error: "test_batch" };
  const d = await data(b.print_token, 1);
  if (!d || !d.total) return { error: "empty" };
  const { data: c } = await sb.from("lc_print_cfg").select("admin_email,from_email,from_name").eq("id", 1).maybeSingle();
  const { data: k } = await sb.rpc("lc_pr_test_key");
  if (!k) return { error: "nokey" };
  const { data: low } = await sb.rpc("lc_brevo_low"); // Brevo daily limit guard (fewer than 30 mails left today)
  if (low === true) return { error: "mail_low" };
  const admin = String(c?.admin_email || "admin@livecard.in").trim();
  let pr: any = null;
  if (to === "printer") {
    const { data: pid } = await sb.rpc("lc_pr_pick");
    if (!pid) return { error: "no_printer" };
    const { data: p } = await sb.from("lc_printers").select("id,name,shop,email").eq("id", pid).maybeSingle();
    if (!p || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.email || "").trim())) return { error: "printer_email" };
    pr = p;
  }
  // build every file of part 1 first (one at a time, CPU limit): if any item is missing or fails, nothing is mailed
  const got: { name: string; bytes: Uint8Array }[] = [];
  for (const [f, nm] of KIT_CHECK) {
    let ok = false;
    for (let i = 0; i < 2 && !ok; i++) {
      const r = await fetch(`${SELF()}?kb=${b.print_token}&p=1&f=${f}`);
      if (r.ok) { const u = new Uint8Array(await r.arrayBuffer()); if (u.length > 200) { got.push({ name: fname(d, f), bytes: u }); ok = true; } }
    }
    if (!ok) return { error: "files_check", file: nm };
  }
  const files: { name: string; bytes: Uint8Array }[] = [];
  if (d.total <= 10 && got.reduce((a, x) => a + x.bytes.length, 0) <= 9 * 1048576) files.push(...got);
  const html = mailHtml(b, d, files.length > 0);
  const text = `LiveCard किट प्रिंट · बैच ${b.batch_no} · ${d.total} किट\n` + Array.from({ length: d.parts }, (_, i) => `${SELF()}?kb=${b.print_token}&p=${i + 1}&f=zip`).join("\n");
  const subject = `${b.test ? "TEST · " : ""}LiveCard किट प्रिंट · ${b.batch_no} · ${d.total} किट`;
  const from = { fromEmail: c?.from_email || "admin@livecard.in", fromName: c?.from_name || "LiveCard" };
  if (pr) {
    await brevo(String(k), { ...from, to: String(pr.email).trim(), toName: pr.shop || pr.name || "Printer", subject, html, text, files });
    try { await brevo(String(k), { ...from, to: admin, toName: "LiveCard Admin", subject: "कॉपी: " + subject + " · " + (pr.shop || pr.name), html: `<p style="font:14px Arial">यह मेल प्रिंटर <b>${esc(pr.shop || pr.name)}</b> (${esc(pr.email)}) को भेजा गया।</p>` + html, text, files }); } /* John: "Jab print job bheja jata h to mail admin ko bhi jani chaye": same mail, same files */ catch (e) { console.log("admin copy", String(e)); }
    await sb.from("lc_kit_batches").update({ sent_at: new Date().toISOString(), sent_to: (pr.shop || pr.name || "") + " <" + String(pr.email).trim() + ">" }).eq("id", b.id);
    await sb.from("lc_kit_audit").insert({ action: "batch_sent", obj: b.batch_no, data: { printer: pr.id, by: uid, kits: d.total } });
    return { ok: true, to: pr.shop || pr.name, files: files.length };
  }
  await brevo(String(k), { ...from, to: admin, toName: "LiveCard Admin", subject, html, text, files });
  await sb.from("lc_kit_batches").update({ mailed_admin_at: new Date().toISOString() }).eq("id", b.id);
  return { ok: true, to: admin, files: files.length };
}
async function isAdmin(req: Request): Promise<string | null> {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const u = await sb.auth.getUser(tok);
  if (u.error || !u.data?.user) return null;
  const { data: r } = await sb.from("studio_roles").select("role").eq("user_id", u.data.user.id).eq("role", "admin").maybeSingle();
  return r ? u.data.user.id : null;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method === "GET") return download(new URL(req.url)).catch((e) => { console.log("dl", String((e as Error)?.stack || e)); return page("फ़ाइल नहीं बन पाई, थोड़ी देर बाद दोबारा खोलें।", 500); });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  try {
    const key = req.headers.get("x-lc-key");
    if (key) {
      const { data: c } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
      if (!c || c.fn_key !== key) return json({ error: "denied" }, 403);
      if (b.action === "send_admin") return json(await send(Number(b.batch) || 0, "admin", null));
      return json({ error: "action" }, 400);
    }
    const uid = await isAdmin(req);
    if (!uid) return json({ error: "admin" }, 403);
    if (b.action === "send") return json(await send(Number(b.batch) || 0, b.to === "printer" ? "printer" : "admin", uid));
    return json({ error: "action" }, 400);
  } catch (e) {
    console.log("lc-kit-print", String((e as Error)?.stack || e));
    return json({ error: "server", detail: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
