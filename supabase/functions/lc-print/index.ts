// LiveCard printer vendors: print-ready PDF + mail to the printer (22 Dec 2026).
// PDF = same layout as Admin -> Print card (printcard.js): front (name, QR to the card, link, NFC mark) + back with the LiveCard ID, 2 mm bleed.
// Text is shaped with HarfBuzz (Hindi names join correctly) and drawn as outlines, so the print shop needs no font.
// Mail goes through Brevo (API key pasted by the admin, kept in Vault). Zoho info@ is not used (it got blocked for volume).
// John: "Har mail me 3 design attach" / "Ya mail me download link" / "Design printer ke click karte hi bane":
// the mail carries private links; each click builds the design fresh from the live card (nothing is stored).
// Calls:
//   GET ?d=<job token>&f=front|back|stand|wall|address|sticker (|both)   download one file (built now). First download marks the job "received".
//   {action:'send', job}   from the DB (x-lc-key) or the admin (JWT): mail the printer (address + order page + 3 links).
//   {action:'test'}        admin (JWT): sample mail (sample card, no customer data) to the admin's own login email.
//   {action:'selftest'}    x-lc-key: builds the 3 sample PDFs, sends nothing.
//   {action:'catalog_list'} admin: all live visiting cards (for the picker on /studio/carddesigns/).
//   {action:'catalog', slugs?:[], mode:'mail'|'pdf'} admin (or x-lc-key): a separate PDF per chosen card (original PVC design), download page
//                          livecard.in/p/?cj=<token> (each file + ZIP, 7 days); mode mail also mails admin@livecard.in (6 printer files per card attached for 1-2 cards, else the link).
//   GET ?cj=<token>&list=1 = the cards of that link;  GET ?cj=<token>&s=<slug>&k=front|back|stand|wall|address|sticker = that card's printer file, built now (no k = front+back in one).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, rgb } from "npm:pdf-lib@1.17.1";
import qrcode from "npm:qrcode-generator@1.4.4";
import * as hb from "npm:harfbuzzjs@1.6.4";
import { zipSync } from "npm:fflate@0.8.2";
import { buildCardPdf, buildLabelPdf, buildQrPdf, buildMobileStickerPdf } from "./card.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "Content-Disposition",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://livecard.in";
const ASSET_SRC = ["https://raw.githubusercontent.com/spywellinfotech-sys/SpyWell-InfoTech-website/main/public/studio/print/", SITE + "/studio/print/"];
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);

const cache: Record<string, Uint8Array> = {};
async function asset(name: string): Promise<Uint8Array> {
  if (cache[name]) return cache[name];
  let last = "";
  for (const base of ASSET_SRC) {
    try { const r = await fetch(base + name); if (r.ok) { cache[name] = new Uint8Array(await r.arrayBuffer()); return cache[name]; } last = base + " " + r.status; } catch (e) { last = String(e); }
  }
  throw new Error("asset " + name + " " + last);
}

type Card = { title: string; url: string; link: string; nfc: boolean; qr?: string };
// 28 Dec 2026 (John: "ORIGINAL KA code ... url me", "Trail me", "User sirf URL ka QR banwa sakta hai"): the QR on every printer file carries the
// card's original LiveCard code at the end (?o=<letter><8 hex>, p = PVC card / stand / wall, s = mobile sticker). The printed text stays the plain link.
const QRC: Record<string, string> = {};
async function withO(url: string, l: string): Promise<string> {
  const m = /^https:\/\/livecard\.in\/v\/([A-Za-z0-9-]{3,60})$/.exec(String(url || "")); if (!m) return url;
  const key = m[1] + ":" + l; if (key in QRC) return QRC[key] || url;
  try {
    const s = m[1]; let q = sb.from("studio_designs").select("id").eq("product_type", "visiting").eq("status", "published");
    q = /^lc\d{7}(-\d+)?$/i.test(s) ? q.or(`slug.eq.${s.toLowerCase()},lc_code.eq.${s.toUpperCase()}`) : q.eq("slug", s);
    const { data: d } = await q.limit(1).maybeSingle();
    if (!d) { QRC[key] = ""; return url; }
    const { data: o } = await sb.rpc("lc_qr_sig", { p_design: d.id, p_src: l });
    const r = typeof o === "string" && /^[a-z][0-9a-f]{8}$/.test(o) ? url + "?o=" + o : "";
    QRC[key] = r; return r || url;
  } catch (_e) { return url; }
}
// 3 files per order (John: "Har mail me 3 design attach"): front only, back only, and both sides in one file
const PARTS = [{ k: "front", noBack: true, label: "front" }, { k: "back", noFront: true, label: "back" }, { k: "both", label: "front-back" }] as const;
async function makePdf(cards: Card[], part: { noFront?: boolean; noBack?: boolean } = {}, lcid = "", extra: Record<string, unknown> = {}): Promise<Uint8Array> {
  const [front, back, fontXB, fontB] = await Promise.all(["card-front-bleed.jpg", "card-back-bleed.jpg", "Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf"].map(asset));
  const qc = await Promise.all(cards.map(async (c) => ({ ...c, qr: c.qr || await withO(c.url, "p") })));
  return await buildCardPdf({ PDFDocument, rgb, qrcode, hb }, { front, back, fontXB, fontB, cards: qc, lcid, ...part, ...extra });
}
// John 25 Dec 2026: "Include a small size sticker for mobile back panel" (photo of the sticker on his phone): the PVC front design
// (logo, name, "Visiting Card नहीं, अब LiveCard", QR + LC-ID link, stamp). Then "1.5*2 Inch size thik rahega" and "2 stickers":
// 1.5 x 2 inch each, 2 side by side on one sheet (2 mm bleed each), the design John approved ("ठीक है"): card.ts buildMobileStickerPdf.
// "Alag alag 2 Sticker ho": sticker 1 plain design, sticker 2 original card design (sticker-front-bleed.jpg).
async function stickerPdf(c: Card, lcid: string): Promise<Uint8Array> {
  // John 25 Dec 2026 (photo of both stickers): "Mobile stickers dono Same hone chahiye", "1st jaise": both stickers = sticker 1 (plain design), no card art
  const [fontXB, fontB, logo] = await Promise.all(["Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf", "livecard-round-logo.png"].map(asset));
  return await buildMobileStickerPdf({ PDFDocument, rgb, qrcode, hb }, { fontXB, fontB, logo, title: c.title, url: c.url, qr: await withO(c.url, "s"), lcid, n: 2 });
}
async function makeSticker(cards: Card[], lcid = ""): Promise<Uint8Array> {
  return await stickerPdf(cards[0], lcid);
}
// A card still titled "नया विज़िटिंग कार्ड" (the editor's default title) prints the person's name from the card instead.
const PLACEHOLDER = /^(नया\s*)?(visiting\s*card|विज़िटिंग\s*कार्ड|विजिटिंग\s*कार्ड)$/i;
const cardName = (title: unknown, name: unknown) => { const t = String(title || "").trim(), n = String(name || "").trim(); return (!t || PLACEHOLDER.test(t)) ? (n || "LiveCard") : t; };
function cardsOf(p: any): Card[] | null {
  const c = p.card; if (!c || !c.slug) return null;
  const url = SITE + "/v/" + c.slug, out: Card[] = [], title = cardName(c.title, c.name);
  if (p.job.pvc > 0) out.push({ title, url, link: url, nfc: false });
  if (p.job.nfc > 0) out.push({ title, url, link: url, nfc: true });
  return out.length ? out : [{ title, url, link: url, nfc: false }];
}

// ---- card designs PDF (John 24 Dec 2026: "Sab Visiting Cards ka ek Design pdf Mail kar admin ko", "Jo sab ki nhi selected ki",
// then "Sab ke alag alag Design hone chahiye, inme Quality achhi nahi hai"): one A4 page per card, each card its own design
// (vcard.ts). Built as a job in parts (edge CPU limit): lc_catalog_jobs + parts in Storage lc-print-jobs/catalog/<token>/.
function cardRow(d: any) {
  const f = (d.content_json && d.content_json.fields) || {}, im = (d.content_json && d.content_json.images) || {};
  const code = String(d.lc_code || d.slug).toUpperCase(), name = cardName(d.title, f.name);
  const t = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
  const business = t(f.business);
  const addr = [t(f.address), t(f.city), t(f.state)].filter(Boolean).join(", ").replace(/,\s*,/g, ",") + (t(f.pin) ? " - " + t(f.pin) : "");
  const web = t(f.website).replace(/^https?:\/\//, "").replace(/\/$/, "");
  return { slug: d.slug, code, lcid: code.split("-")[0], name, business, a1: t(f.address), city: t(f.city), state: t(f.state), pin: t(f.pin), desig: t(f.designation), mobile: t(f.mobile) || t(f.whatsapp), mobile2: t(f.mobile2),
    email: t(f.email), web, addr, dealsin: t(f.dealsin), tagline: t(f.tagline), url: SITE + "/v/" + d.slug, pub: d.published_at,
    photoUrl: im.photo && im.photo.url ? String(im.photo.url) : "", photoPos: im.photo && im.photo.pos != null ? +im.photo.pos : 50,
    logoUrl: im.logo && im.logo.url ? String(im.logo.url) : "" };
}
async function liveCards() {
  const { data, error } = await sb.from("studio_designs").select("slug,lc_code,title,content_json,published_at")
    .eq("product_type", "visiting").eq("status", "published").order("published_at", { ascending: true });
  if (error) throw new Error("cards " + error.message);
  return (data || []).filter((d: any) => d.slug).map(cardRow);
}
// John 24 Dec 2026: "mera matlab alag alag copy se tha, Design theme to vo hi rakhni hai purani", "Physical card ka Purana Design hi thik hai":
// one separate PDF per card, original LiveCard PVC design (card.ts, same as the printer files), real size with 2 mm bleed, front + back,
// art at 300 dpi (card-front-300.jpg / card-back-300.jpg), text and QR vector. Named <LC ID>-<name>.pdf. Built on click (nothing stored).
const fileName = (c: any) => `${c.code}-${String(c.name || "").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "LiveCard"}.pdf`;
const stickerName = (c: any) => fileName(c).replace(/\.pdf$/, "-mobile-sticker-2x-1.5x2in.pdf");
async function stickerFile(c: any): Promise<Uint8Array> {
  return await stickerPdf({ title: c.name, url: c.url, link: c.url, nfc: false }, c.lcid);
}
async function cardFile(c: any): Promise<Uint8Array> {
  const [front, back, fontXB, fontB] = await Promise.all(["card-front-300.jpg", "card-back-300.jpg", "Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf"].map(asset));
  return await buildCardPdf({ PDFDocument, rgb, qrcode, hb }, { front, back, fontXB, fontB, cards: [{ title: c.name, url: c.url, link: c.url, nfc: false, qr: await withO(c.url, "p") }], lcid: c.lcid });
}
// John 25 Dec 2026: "PVC FRONT AND BACK / 4*6 Sticker. 1 / 3*4 sticker. 1 / 1.5*2 Sticker 2 / Address sticker 1",
// "Jo pehle setup tha, usme 2 sticker badhanr the 1.5*2 inch ke": per card the same 6 printer files (same builders as the printer jobs).
const CAT_KINDS = ["front", "back", "stand", "wall", "address", "sticker"];
const catName = (c: any, k: string) => fname(c.code, k);
async function catKindFile(c: any, k: string): Promise<Uint8Array> {
  const card: Card = { title: c.name, url: c.url, link: c.url, nfc: false };
  if (k === "front") return await makePdf([card], { noBack: true }, c.lcid);
  if (k === "back") return await makePdf([card], { noFront: true }, c.lcid);
  if (k === "stand") return await makeQr(card, c.lcid, 3, 4);
  if (k === "wall") return await makeQr(card, c.lcid, 4, 6);
  if (k === "address") return await makeLabel(c.lcid, { name: c.name, mobile: c.mobile, addr: c.a1, city: c.city, state: c.state, pin: c.pin }, { pvc: 0, nfc: 0 });
  if (k === "sticker") return await stickerFile(c);
  return await cardFile(c);
}
async function jobCards(j: any) {
  const all = await liveCards(), by = new Map(all.map((c) => [c.slug, c]));
  return (j.slugs || []).map((s: string) => by.get(s)).filter(Boolean);
}
async function catStart(b: any, uid: string | null) {
  const all = await liveCards(), want = Array.isArray(b.slugs) ? new Set(b.slugs.map((x: unknown) => String(x))) : null;
  const list = want ? all.filter((c) => want.has(c.slug)) : all;
  if (!list.length) return { error: "none" };
  const { data: j, error } = await sb.from("lc_catalog_jobs").insert({ slugs: list.map((c) => c.slug), n: list.length, chunk: 1, parts: list.length, done: list.length, status: "done", mail: b.mode === "mail", created_by: uid }).select("id,token").single();
  if (error || !j) return { error: "job", detail: error?.message };
  const url = `${SITE}/p/?cj=${j.token}`;
  let mail: string | null = null;
  if (b.mode === "mail") mail = await catMail({ ...j, n: list.length, test: !!b.test }, list, url);
  return { ok: true, job: j.token, n: list.length, url, mail };
}
// mail to admin@livecard.in: up to ~3.5 MB the PDFs go attached (up to 6 cards), more cards = button to the download page (each file + ZIP)
async function catMail(j: any, list: any[], url: string): Promise<string> {
  const upd = (x: Record<string, unknown>) => sb.from("lc_catalog_jobs").update(x).eq("id", j.id);
  try {
    const { data: c } = await sb.from("lc_print_cfg").select("admin_email,from_email,from_name").eq("id", 1).maybeSingle();
    const { data: k } = await sb.rpc("lc_pr_test_key");
    if (!k) { await upd({ mail_state: "failed", mail_err: "nokey" }); return "nokey"; }
    const files: { name: string; bytes: Uint8Array }[] = [];
    if (list.length <= 2) {
      const FN = Deno.env.get("SUPABASE_URL") + "/functions/v1/lc-print";
      const got = await Promise.all(list.flatMap((card) => CAT_KINDS.map(async (k) => {
        const r = await fetch(`${FN}?cj=${j.token}&s=${encodeURIComponent(card.slug)}&k=${k}`);
        if (!r.ok) throw new Error(`file ${card.code} ${k} ${r.status}`);
        return { name: catName(card, k), bytes: new Uint8Array(await r.arrayBuffer()) };
      }))).catch(() => null); // a file that fails = send the link instead
      const tot = got ? got.reduce((a, f) => a + f.bytes.length, 0) : Infinity;
      if (got && tot <= 9 * 1048576) files.push(...got);
    }
    const to = String(c?.admin_email || "admin@livecard.in").trim(), day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    const rows = list.map((x, i) => `<tr><td style="padding:2px 8px 2px 0;color:#666">${i + 1}.</td><td style="padding:2px 8px 2px 0"><b>${esc(x.name)}</b></td><td style="padding:2px 0;color:#666">${esc(x.code)}</td></tr>`).join("");
    const html = `<div style="font:15px Arial,sans-serif;color:#222;max-width:600px">
<h2 style="color:#d4141c;margin:0 0 6px">📄 प्रिंट फ़ाइलें · ${list.length} कार्ड</h2>
<p style="margin:0 0 12px">हर कार्ड की वही 6 प्रिंट फ़ाइलें जो प्रिंटर को जाती हैं: ${CAT_KINDS.map((k) => KIND[k].label).join(", ")}। ${files.length ? "सब PDF इस मेल के साथ लगी हैं।" : "सब फ़ाइलें नीचे के बटन से कार्ड के हिसाब से या एक ZIP में डाउनलोड करें।"}</p>
<p style="margin:0 0 12px"><a href="${esc(url)}" style="display:inline-block;background:#d4141c;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">⬇️ सब PDF डाउनलोड करें</a></p>
<table style="border-collapse:collapse;font-size:13px;margin:0 0 12px">${rows}</table>
<p style="color:#999;font-size:12px">लिंक 7 दिन चलेगा · LiveCard.in · एडमिन पैनल से बनी</p></div>`;
    const text = `LiveCard प्रिंट फ़ाइलें: ${list.length} कार्ड, हर कार्ड की 6 PDF (${CAT_KINDS.map((k) => KIND[k].label).join(", ")})\nडाउनलोड: ${url}\n\n` + list.map((x, i) => `${i + 1}. ${x.name} · ${x.code}`).join("\n");
    await brevo(String(k), { fromEmail: c?.from_email || "admin@livecard.in", fromName: c?.from_name || "LiveCard", to, toName: "LiveCard Admin",
      subject: `${j.test ? "TEST · " : ""}LiveCard प्रिंट फ़ाइलें · ${list.length === 1 ? list[0].code + " " + list[0].name : list.length + " कार्ड"} · ${day}`, html, text, files });
    const st = files.length ? "sent" : "link";
    await upd({ mail_state: st, mail_err: null });
    return st;
  } catch (e) { await upd({ mail_state: "failed", mail_err: String((e as Error)?.message || e).slice(0, 300) }); return "failed"; }
}
// John 25 Dec 2026: "Lc9999999 ke pdf ki test mail bhejo mujhe", "Pdf printer ke end pe banenge", "Printer ko nhi", "Mujhe bhejo":
// a printer-style TEST mail for one live card, ONLY to admin@livecard.in (no print job, no printer). Its button opens the
// download page of that card, where the 6 printer files are built on click (same builders as the printer jobs).
async function testCard(slug: string) {
  const c = (await liveCards()).find((x) => x.slug === slug.toLowerCase());
  if (!c) return { error: "nocard" };
  const { data: j, error } = await sb.from("lc_catalog_jobs").insert({ slugs: [c.slug], n: 1, chunk: 1, parts: 1, done: 1, status: "done", mail: true }).select("id,token").single();
  if (error || !j) return { error: "job" };
  const url = `${SITE}/p/?cj=${j.token}`;
  const { data: cfg } = await sb.from("lc_print_cfg").select("admin_email,from_email,from_name").eq("id", 1).maybeSingle();
  const { data: k } = await sb.rpc("lc_pr_test_key");
  if (!k) return { error: "nokey" };
  const to = String(cfg?.admin_email || "admin@livecard.in").trim();
  const p = { lcid: c.lcid, order: { id: "TEST", name: c.name, city: c.city, state: c.state }, job: { pvc: 1, nfc: 0 } };
  const m = mailBody(p, true, [], url);
  try {
    await brevo(String(k), { fromEmail: cfg?.from_email || "admin@livecard.in", fromName: cfg?.from_name || "LiveCard", to, toName: "LiveCard Admin", ...m, subject: "[TEST] " + m.subject });
    await sb.from("lc_catalog_jobs").update({ mail_state: "sent" }).eq("id", j.id);
    return { ok: true, to, url };
  } catch (e) { return { error: "failed", detail: String((e as Error)?.message || e).slice(0, 300) }; }
}
// John 25 Dec 2026: "Sirf File 1 download hoti hai": phone Chrome blocks a 2nd download on the same page, so all 6 files also come
// as ONE zip (one download). Each file is built in its own call to this function (edge CPU limit), the zip only stores them.
async function zipOf(urls: { url: string; name: string }[], zipName: string): Promise<Response> {
  const got = await Promise.all(urls.map(async (x) => {
    for (let i = 0; i < 2; i++) { const r = await fetch(x.url); if (r.ok) return [x.name, new Uint8Array(await r.arrayBuffer())] as const; }
    throw new Error("file " + x.name);
  }));
  const files: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const [n, b] of got) files[n] = [b, { level: 0 }];
  return new Response(zipSync(files), { headers: { ...cors, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${zipName}"`, "Cache-Control": "no-store" } });
}
const SELF = () => Deno.env.get("SUPABASE_URL") + "/functions/v1/lc-print";
async function catFile(token: string, slug: string | null, list: boolean, inline = false, kind = ""): Promise<Response> {
  const t = String(token || "").replace(/[^a-f0-9]/g, "");
  const { data: j } = await sb.from("lc_catalog_jobs").select("token,slugs,n,created_at").eq("token", t).maybeSingle();
  if (!j || t.length < 32 || Date.now() - new Date(j.created_at).getTime() > 7 * 86400000) return page("यह लिंक अब नहीं चलता। एडमिन पैनल से दोबारा बनाएँ।", 404);
  const cards = await jobCards(j);
  if (list) return json({ ok: true, n: cards.length, kinds: CAT_KINDS.map((k) => ({ k, label: KIND[k].label })),
    cards: cards.map((c: any) => ({ slug: c.slug, code: c.code, name: c.name, file: fileName(c), sfile: stickerName(c), files: CAT_KINDS.map((k) => ({ k, name: catName(c, k) })) })) });
  const c = cards.find((x: any) => x.slug === slug);
  if (!c) return page("यह कार्ड इस लिंक में नहीं है।", 404);
  if (kind === "zip") return await zipOf(CAT_KINDS.map((k) => ({ url: `${SELF()}?cj=${t}&s=${encodeURIComponent(c.slug)}&k=${k}`, name: catName(c, k) })), `${c.code}-print-files.zip`);
  const k = CAT_KINDS.includes(kind) ? kind : "", bytes = await catKindFile(c, k);
  return new Response(bytes, { headers: { ...cors, "Content-Type": "application/pdf", "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${k ? catName(c, k) : fileName(c)}"`, "Cache-Control": "no-store" } });
}
function b64(u: Uint8Array) { let s = ""; const n = 0x8000; for (let i = 0; i < u.length; i += n) s += String.fromCharCode(...u.subarray(i, i + n)); return btoa(s); }

// John: "Pdf File Name User ID ke name se print honi chahiye" ("LC9999999 wali") and "Pdf ke sath size bhi tag karo":
// Address button green text on light green (John: "user ka pata white fonts me likha hai ye green me kar do Dikhta nahi").
// 1. Pvc card Front 2. pvc card back 3. qr table stand 3*4 4. QR wall sticker 4*6 5. User Address (now 4*3, "4*6 Size bada hai") 6. mobile back sticker
const KIND: Record<string, { file: string; label: string }> = {
  front: { file: "pvc-front-85x54mm", label: "1. PVC कार्ड Front · 85×54 mm" },
  back: { file: "pvc-back-85x54mm", label: "2. PVC कार्ड Back · 85×54 mm" },
  stand: { file: "qr-table-stand-3x4in", label: "3. QR टेबल स्टैंड · 3×4 इंच" },
  wall: { file: "qr-wall-sticker-4x6in", label: "4. QR दीवार स्टिकर · 4×6 इंच" },
  address: { file: "address-4x3in", label: "5. यूज़र का पता · 4×3 इंच" },
  sticker: { file: "mobile-sticker-2x-1.5x2in", label: "6. 2 मोबाइल स्टिकर · 1.5×2 इंच" },
  both: { file: "pvc-front-back-85x54mm", label: "PVC कार्ड Front + Back · 85×54 mm" }, // older links only
};
const KINDS = ["front", "back", "stand", "wall", "address", "sticker"];
const fname = (id: unknown, k: string) => `${String(id || "LiveCard").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40) || "LiveCard"}-${(KIND[k] || KIND.both).file}.pdf`;
// John: "Link hide kar do" / "Supabase ke link dikhte hai direct link lagao": printers only see livecard.in links (livecard.in/p/ fetches the file)
const DL = SITE + "/p/";
const dlLinks = (tok: string, id: unknown) => KINDS.map((k) => ({ k, label: KIND[k].label, name: fname(id, k), url: `${DL}?d=${tok}&f=${k}` }));
async function makeQr(card: Card, lcid: string, wIn: number, hIn: number): Promise<Uint8Array> {
  const [fontXB, fontB, logo] = await Promise.all(["Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf", "livecard-round-logo.png"].map(asset));
  return await buildQrPdf({ PDFDocument, rgb, qrcode, hb }, { fontXB, fontB, logo, wIn, hIn, title: card.title, url: card.url, qr: await withO(card.url, "p"), lcid });
}
async function makeLabel(lcid: string, order: any, job: any): Promise<Uint8Array> {
  const [fontXB, fontB] = await Promise.all(["Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf"].map(asset));
  const what = [job.pvc ? `PVC × ${job.pvc}` : "", job.nfc ? `NFC × ${job.nfc}` : ""].filter(Boolean).join(" + ");
  // return address block (SpyWell InfoTech, editable on the printers page)
  const { data: c } = await sb.from("lc_print_cfg").select("ret_name,ret_addr,ret_phone,ret_email,ret_web").eq("id", 1).maybeSingle();
  const ret = c ? { name: c.ret_name, addr: c.ret_addr, phone: c.ret_phone, email: c.ret_email, web: c.ret_web } : {};
  return await buildLabelPdf({ PDFDocument, rgb, hb }, { fontXB, fontB, lcid, order, what, ret });
}

async function brevo(key: string, m: { fromEmail: string; fromName: string; to: string; toName: string; subject: string; html: string; text: string; files?: { name: string; bytes: Uint8Array }[] }) {
  const body: any = { sender: { email: m.fromEmail, name: m.fromName }, to: [{ email: m.to, name: m.toName || m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text,
    replyTo: { email: m.fromEmail, name: m.fromName } };
  if (m.files && m.files.length) body.attachment = m.files.map((f) => ({ name: f.name, content: b64(f.bytes) }));
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error("brevo " + r.status + " " + t.slice(0, 200));
  return t;
}

// Gmail shows "Unsubscribe" on Brevo mails; if a printer presses it, Brevo blocklists the address and later order mails are dropped
// silently. So: check the blocklist before every printer mail and every hour (action health), alert the admin, admin can unblock.
async function brevoBlocked(key: string): Promise<Set<string> | null> {
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/blockedContacts?limit=100&sort=desc", { headers: { "api-key": key, accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    return new Set(((j && j.contacts) || []).map((c: any) => String(c.email || "").toLowerCase()));
  } catch { return null; }
}
async function brevoState(key: string) {
  const { data: c } = await sb.from("lc_print_cfg").select("from_email").eq("id", 1).maybeSingle();
  const fe = String(c?.from_email || "admin@livecard.in").toLowerCase(), dom = fe.split("@")[1] || "livecard.in";
  const g = async (p: string) => { try { const r = await fetch("https://api.brevo.com/v3" + p, { headers: { "api-key": key, accept: "application/json" } }); return { st: r.status, j: r.ok ? await r.json() : null }; } catch { return { st: 0, j: null }; } };
  const acc = await g("/account");
  if (acc.st === 401 || acc.st === 403) return { key: true, valid: false };
  const snd = await g("/senders"), dm = await g("/senders/domains");
  const se = ((snd.j?.senders) || []).find((x: any) => String(x.email || "").toLowerCase() === fe);
  const dd = ((dm.j?.domains) || []).find((x: any) => String(x.domain_name || "").toLowerCase() === dom);
  const bl = await brevoBlocked(key);
  const { data: ps } = await sb.from("lc_printers").select("id,name,shop,email,active,is_test").eq("active", true);
  const blocked = (ps || []).filter((p: any) => bl && bl.has(String(p.email || "").trim().toLowerCase())).map((p: any) => ({ id: p.id, name: p.shop || p.name, email: String(p.email).trim(), test: !!p.is_test }));
  return { key: true, valid: acc.st === 200, from: fe, sender: se ? { found: true, active: !!se.active } : { found: false },
    domain: dd ? { found: true, verified: !!dd.verified, authenticated: !!dd.authenticated } : { found: false }, blocked, blcheck: !!bl };
}

// John: "Printer ko mail me printer Dashboard ka link mile vo vahi se sab manage kar sake" / "Ye sab task usko Uske dashboard me milna chahiye":
// the mail only announces the order and opens the printer's private dashboard (address, 6 files incl. the mobile back sticker, NFC, status, shipping, weekly account are all there).
function mailBody(p: any, hasPdf: boolean, _links: unknown[] = [], page = "") {
  const o = p.order, j = p.job, dash = p.printer?.dash ? `${SITE}/studio/printer/?p=${p.printer.dash}${j?.id ? "&o=" + j.id : ""}` : (page || `${SITE}/studio/printer/`);
  const what = [j.pvc ? `PVC कार्ड × ${j.pvc}` : "", j.nfc ? `NFC कार्ड × ${j.nfc}` : ""].filter(Boolean).join(" + ") || "कार्ड";
  const where = [o.city, o.state].filter(Boolean).join(", ");
  const subject = `LiveCard प्रिंट ऑर्डर ${p.lcid || "#" + o.id} · ${what}${where ? " · " + where : ""}`;
  const html = `<div style="font:15px Arial,sans-serif;color:#222;max-width:560px">
<h2 style="color:#d4141c;margin:0 0 6px">🖨 नया प्रिंट ऑर्डर #${esc(o.id)}${p.lcid ? " · " + esc(p.lcid) : ""}</h2>
<p style="margin:0 0 10px;font-size:17px"><b>${esc(what)}</b>${where ? ` · ${esc(where)}` : ""}</p>
<p style="margin:0 0 14px">इस ऑर्डर का सारा काम आपके डैशबोर्ड में है: ग्राहक का पता, 6 प्रिंट फ़ाइलें (साइज़ के साथ, मोबाइल के पीछे वाले 2 छोटे स्टिकर भी)${j.nfc ? ", NFC लिखना" : ""}, स्टेटस और शिपिंग डिटेल (कूरियर, ट्रैकिंग नंबर, कूरियर खर्च)। आपका हफ़्तेवार हिसाब भी वहीं है।${hasPdf ? "" : " इस ऑर्डर का कार्ड अभी चुना नहीं गया है, डिज़ाइन बाद में डैशबोर्ड पर आएगा।"}</p>
<p style="margin:0 0 14px;background:#fff3f3;border:1px solid #f1c4c6;border-radius:10px;padding:9px 12px">📱 <b>मोबाइल के पीछे वाले 2 स्टिकर भी साथ भेजें</b> (हर स्टिकर 1.5×2 इंच, दोनों एक शीट पर, फ़ाइल नं. 6)</p>
<p style="margin:0 0 14px"><a href="${esc(dash)}" style="display:inline-block;background:#d4141c;color:#fff;text-decoration:none;font-weight:700;font-size:17px;padding:13px 22px;border-radius:12px">📋 मेरा प्रिंटर डैशबोर्ड खोलें</a></p>
<p style="color:#666;font-size:13px;margin:0 0 6px">यह लिंक सिर्फ़ आपके लिए है, किसी और को न भेजें। भुगतान हर हफ़्ते होता है।</p>
<p style="color:#999;font-size:12px">LiveCard.in · admin@livecard.in</p></div>`;
  const text = `LiveCard print order #${o.id}${p.lcid ? " " + p.lcid : ""}\n${what}${where ? " · " + where : ""}\n\nसब कुछ आपके डैशबोर्ड में है (पता, फ़ाइलें, स्टेटस, शिपिंग, हिसाब)। मोबाइल के पीछे वाले 2 स्टिकर (1.5×2 इंच) भी साथ भेजें:\n${dash}\n\nLiveCard.in · admin@livecard.in`;
  return { subject, html, text };
}

async function send(jobId: number, force = false) {
  const { data: p, error } = await sb.rpc("lc_pr_job_payload", { p_job: jobId });
  if (error || !p) return { ok: false, error: "nojob" };
  const upd = (x: Record<string, unknown>) => sb.from("lc_print_jobs").update({ ...x, updated_at: new Date().toISOString() }).eq("id", jobId);
  if (p.job.status === "cancelled") return { ok: false, error: "cancelled" };
  const em = String(p.printer.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { await upd({ mail_state: "noemail" }); return { ok: true, mail: "noemail" }; }
  if (!p.key) { await upd({ mail_state: "nokey" }); return { ok: true, mail: "nokey" }; }
  if (p.job.mail_state === "sent" && !force) { // printer already has it; only a failed admin copy is retried
    if (!p.job.admin_mail_at && p.job.admin_mail_err) return { ok: true, mail: "sent", admin: await adminCopy(p, jobId, em) };
    return { ok: true, mail: "sent" };
  }
  const bl = await brevoBlocked(p.key);
  if (bl && bl.has(em.toLowerCase())) {
    await upd({ mail_state: "blocked", mail_err: "Brevo blocklist: printer email blocked (Unsubscribe pressed?)", mail_tries: (p.job.mail_tries || 0) + 1 });
    return { ok: false, mail: "blocked" };
  }
  const tok = p.job.dl_token, has = !!(p.card && p.card.slug);
  const m = mailBody(p, has, has ? dlLinks(tok, p.lcid) : dlLinks(tok, p.lcid).filter((l) => l.k === "address"), `${SITE}/studio/printer/?d=${tok}`);
  try {
    await brevo(p.key, { fromEmail: p.cfg.from_email, fromName: p.cfg.from_name || "LiveCard", to: em, toName: p.printer.shop || p.printer.name, ...m });
    await upd({ mail_state: "sent", mail_at: new Date().toISOString(), mail_err: null, mail_tries: (p.job.mail_tries || 0) + 1 });
    const adm = (!p.job.admin_mail_at || force) ? await adminCopy(p, jobId, em) : "already";
    return { ok: true, mail: "sent", admin: adm };
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    await upd({ mail_state: "failed", mail_err: msg, mail_tries: (p.job.mail_tries || 0) + 1 });
    return { ok: false, mail: "failed", error: msg };
  }
}

// John: "Printer ke sath sath ek email admin ko bhi jani chahiye": every printer order mail also goes to admin@livecard.in (same Brevo sender).
// A failure here never blocks the printer mail; it is kept on the job (admin_mail_err) and retried by the 5-minute sweep.
async function adminCopy(p: any, jobId: number, printerEmail: string): Promise<string> {
  const mark = (x: Record<string, unknown>) => sb.from("lc_print_jobs").update(x).eq("id", jobId);
  try {
    const { data: c } = await sb.from("lc_print_cfg").select("admin_email,from_email,from_name").eq("id", 1).maybeSingle();
    const to = String(c?.admin_email || "admin@livecard.in").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return "noemail";
    const { data: pr } = await sb.from("lc_printers").select("is_test").eq("id", p.job.printer_id).maybeSingle();
    const o = p.order || {}, j = p.job || {}, test = !!pr?.is_test;
    const what = [j.pvc ? `PVC × ${j.pvc}` : "", j.nfc ? `NFC × ${j.nfc}` : ""].filter(Boolean).join(" + ") || "कार्ड";
    const pn = p.printer?.shop || p.printer?.name || printerEmail;
    const dash = p.printer?.dash ? `${SITE}/studio/printer/?p=${p.printer.dash}&o=${jobId}` : "";
    const addr = [o.addr, [o.city, o.state].filter(Boolean).join(", ") + (o.pin ? " - " + o.pin : "")].filter((v) => v && String(v).trim()).join(", ");
    const subject = `${test ? "[TEST] " : ""}ऑर्डर #${o.id}${p.lcid ? " · " + p.lcid : ""} प्रिंटर ${pn} को भेजा · ${what}`;
    const row = (k: string, v: unknown) => v ? `<tr><td style="color:#666;padding:4px 10px 4px 0;vertical-align:top">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : "";
    const html = `<div style="font:15px Arial,sans-serif;color:#222;max-width:560px">
<h2 style="color:#d4141c;margin:0 0 6px">📦 ऑर्डर #${esc(o.id)} प्रिंटर को भेजा गया${test ? " (टेस्ट)" : ""}</h2>
<p style="margin:0 0 10px">यह कॉपी एडमिन के लिए है। प्रिंटर को उसका मेल अभी गया है।</p>
<table style="border-collapse:collapse;margin:0 0 14px">${row("LiveCard ID", p.lcid)}${row("सामान", what)}${row("प्रिंटर", pn + " (" + printerEmail + ")")}${row("ग्राहक", o.name)}${row("मोबाइल", o.mobile)}${row("पता", addr)}</table>
${dash ? `<p style="margin:0 0 8px"><a href="${esc(dash)}" style="display:inline-block;background:#d4141c;color:#fff;text-decoration:none;font-weight:700;font-size:16px;padding:12px 20px;border-radius:10px">📋 प्रिंटर डैशबोर्ड खोलें</a></p>
<p style="margin:0 0 12px;color:#666;font-size:12px">बटन न खुले तो यह लिंक कॉपी करके ब्राउज़र में खोलें (लॉगिन नहीं चाहिए):<br><span style="color:#222;word-break:break-all">${esc(dash)}</span></p>` : ""}
<p style="margin:0 0 8px"><a href="${SITE}/studio/printers/" style="color:#d4141c">🏭 एडमिन प्रिंटर पेज (लॉगिन के साथ)</a></p>
<p style="color:#999;font-size:12px">LiveCard.in · अपने-आप भेजा गया</p></div>`;
    const text = `ऑर्डर #${o.id}${p.lcid ? " " + p.lcid : ""} प्रिंटर ${pn} (${printerEmail}) को भेजा: ${what}\nग्राहक: ${o.name || ""} ${o.mobile || ""}\n${addr}\n\nप्रिंटर डैशबोर्ड: ${dash || SITE + "/studio/printer/"}\nएडमिन प्रिंटर पेज: ${SITE}/studio/printers/`;
    await brevo(p.key, { fromEmail: c?.from_email || "admin@livecard.in", fromName: c?.from_name || "LiveCard", to, toName: "LiveCard Admin", subject, html, text });
    await mark({ admin_mail_at: new Date().toISOString(), admin_mail_err: null });
    return "sent";
  } catch (e) {
    await mark({ admin_mail_err: String((e as Error)?.message || e).slice(0, 300), updated_at: new Date().toISOString() });
    return "failed";
  }
}

function page(msg: string, st = 200) {
  return new Response(msg, { status: st, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
}
async function download(u: URL): Promise<Response> {
  if (u.searchParams.get("cj")) return await catFile(u.searchParams.get("cj") || "", u.searchParams.get("s"), u.searchParams.get("list") === "1", u.searchParams.get("view") === "1", u.searchParams.get("k") || "");
  if (u.searchParams.get("catalog") === "sample") { // demo per-card file (no customer data), for checks
    const demo = { slug: "livecard", code: "LC0000000", lcid: "LC0000000", name: "Ramesh Kumar", url: SITE + "/v/livecard" };
    const st = u.searchParams.get("k") === "sticker";
    return new Response(st ? await stickerFile(demo) : await cardFile(demo), { headers: { ...cors, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${st ? stickerName(demo) : fileName(demo)}"`, "Cache-Control": "no-store" } });
  }
  const f = u.searchParams.get("f") || "both", part = PARTS.find((x) => x.k === f);
  if (f === "zip") { // all 6 printer files in one download
    const sample = u.searchParams.get("sample") === "1", tok = (u.searchParams.get("d") || "").replace(/[^a-f0-9]/g, "");
    if (!sample && tok.length < 32) return page("Wrong link", 400);
    let id = "LC0000000";
    if (!sample) { const { data: p } = await sb.rpc("lc_pr_dl", { p_token: tok }); if (!p) return page("यह लिंक अब नहीं चलता (ऑर्डर रद्द या पुराना)। LiveCard से संपर्क करें: admin@livecard.in", 404); id = p.lcid || "LiveCard"; }
    const base = sample ? "sample=1" : "d=" + tok;
    return await zipOf(KINDS.map((k) => ({ url: `${SELF()}?${base}&f=${k}`, name: fname(id, k) })), `${String(id).replace(/[^A-Za-z0-9-]/g, "") || "LiveCard"}-print-files.zip`);
  }
  if (!KIND[f]) return page("Wrong link", 400);
  let cards: Card[] | null = null, id = "LiveCard", order: any = null, job: any = null;
  if (u.searchParams.get("sample") === "1") { // sample for the admin's test mail (no customer data)
    cards = [{ title: "LiveCard", url: SITE + "/v/livecard", link: SITE + "/v/livecard", nfc: true }]; id = "LC0000000";
    order = { id: "TEST", name: "Sample Customer", mobile: "9000000000", addr: "Sample address", city: "Saharanpur", state: "Uttar Pradesh", pin: "247001" }; job = { pvc: 0, nfc: 1 };
  } else {
    const tok = (u.searchParams.get("d") || "").replace(/[^a-f0-9]/g, "");
    if (tok.length < 32) return page("Wrong link", 400);
    const { data: p } = await sb.rpc("lc_pr_dl", { p_token: tok });
    if (!p) return page("यह लिंक अब नहीं चलता (ऑर्डर रद्द या पुराना)। LiveCard से संपर्क करें: admin@livecard.in", 404);
    cards = cardsOf(p); id = p.lcid; order = p.order; job = p.job;
    if (!cards && f !== "address") return page("इस ऑर्डर का कार्ड अभी चुना नहीं गया है। LiveCard से संपर्क करें: admin@livecard.in", 409);
  }
  const bytes = f === "address" ? await makeLabel(id, order, job) : f === "sticker" ? await makeSticker(cards!, id) : f === "stand" ? await makeQr(cards![0], id, 3, 4) : f === "wall" ? await makeQr(cards![0], id, 4, 6) : await makePdf(cards!, part as any, id), name = fname(id, f);
  return new Response(bytes, { headers: { ...cors, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}

async function who(req: Request): Promise<{ uid: string; email: string; admin: boolean } | null> {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const u = await sb.auth.getUser(tok);
  if (u.error || !u.data?.user) return null;
  const { data: r } = await sb.from("studio_roles").select("role").eq("user_id", u.data.user.id).eq("role", "admin").maybeSingle();
  return { uid: u.data.user.id, email: u.data.user.email || "", admin: !!r };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method === "GET") return download(new URL(req.url)).catch((e) => { console.log("dl", String(e)); return page("डिज़ाइन नहीं बन पाया, थोड़ी देर बाद दोबारा खोलें।", 500); });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const job = Number(b.job) || 0;
  try {
    const key = req.headers.get("x-lc-key");
    if (key) {
      const { data: c } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
      if (!c || c.fn_key !== key) return json({ error: "denied" }, 403);
      if (b.action === "send" && job) return json(await send(job));
      if (b.action === "health") { // hourly from the database: key valid, sender active, no printer on Brevo's blocklist
        const { data: k } = await sb.rpc("lc_pr_test_key");
        if (!k) { await sb.rpc("lc_health_set", { p_k: "brevo", p_ok: false, p_detail: { key: false } }); return json({ ok: true, key: false }); }
        const st: any = await brevoState(String(k));
        const ok = st.valid === true && !!(st.sender && st.sender.active) && !(st.blocked || []).some((x: any) => !x.test);
        await sb.rpc("lc_health_set", { p_k: "brevo", p_ok: ok, p_detail: st });
        return json({ ok: true, healthy: ok });
      }
      if (b.action === "selftest") { // health check: builds the sample PDFs (incl. the mobile sticker), sends nothing
        const t0 = Date.now(), tc = [{ title: "सुरेश कुमार प्रधान", url: SITE + "/v/livecard", link: SITE + "/v/livecard", nfc: true }], sizes: number[] = [];
        for (const x of PARTS) sizes.push((await makePdf(tc, x as any, "LC0000000")).length);
        sizes.push((await makeQr(tc[0], "LC0000000", 3, 4)).length, (await makeQr(tc[0], "LC0000000", 4, 6)).length);
        sizes.push((await makeLabel("LC0000000", { id: 1, name: "सुरेश कुमार", mobile: "9000000000", addr: "मकान 12, नई बस्ती", city: "Saharanpur", state: "UP", pin: "247001" }, { pvc: 1, nfc: 0 })).length);
        sizes.push((await makeSticker(tc, "LC0000000")).length);
        return json({ ok: true, sizes, ms: Date.now() - t0 });
      }
      if (b.action === "catalog") return json(await catStart(b, null));
      if (b.action === "test_card") return json(await testCard(String(b.slug || "")));

      return json({ error: "action" }, 400);
    }
    const me = await who(req);
    if (!me) return json({ error: "login" }, 401);
    if (b.action === "send") {
      if (!me.admin || !job) return json({ error: "denied" }, 403);
      return json(await send(job, !!b.force));
    }
    if (b.action === "catalog_list") {
      if (!me.admin) return json({ error: "denied" }, 403);
      return json({ ok: true, cards: (await liveCards()).map(({ slug, code, name, business, pub }) => ({ slug, code, name, business, pub })) });
    }
    if (b.action === "catalog") {
      if (!me.admin) return json({ error: "denied" }, 403);
      return json(await catStart(b, me.uid));
    }

    if (b.action === "brevo") { // admin setup page: is the Brevo key valid, sender verified, livecard.in authenticated, any printer blocklisted? (the key itself never leaves)
      if (!me.admin) return json({ error: "denied" }, 403);
      const { data: k } = await sb.rpc("lc_pr_test_key");
      if (!k) return json({ ok: true, key: false });
      const st: any = await brevoState(String(k));
      try { await sb.rpc("lc_health_set", { p_k: "brevo", p_ok: st.valid === true && !!(st.sender && st.sender.active) && !(st.blocked || []).some((x: any) => !x.test), p_detail: st }); } catch { /* ignore */ }
      return json({ ok: true, ...st });
    }
    if (b.action === "unblock") { // admin: take a printer's email off Brevo's blocklist (only emails of our own printers)
      if (!me.admin) return json({ error: "denied" }, 403);
      const em = String(b.email || "").trim().toLowerCase();
      const { data: pr } = await sb.from("lc_printers").select("id,email");
      if (!em || !(pr || []).some((p: any) => String(p.email || "").trim().toLowerCase() === em)) return json({ error: "not_printer" }, 400);
      const { data: k } = await sb.rpc("lc_pr_test_key");
      if (!k) return json({ error: "nokey" });
      const r = await fetch("https://api.brevo.com/v3/smtp/blockedContacts/" + encodeURIComponent(em), { method: "DELETE", headers: { "api-key": String(k), accept: "application/json" } });
      if (!r.ok && r.status !== 404) return json({ error: "failed", status: r.status });
      await sb.from("lc_print_jobs").update({ mail_state: "wait", updated_at: new Date(Date.now() - 3600000).toISOString() }).eq("mail_state", "blocked");
      return json({ ok: true });
    }
    if (b.action === "test") {
      if (!me.admin) return json({ error: "denied" }, 403);
      const { data: c } = await sb.from("lc_print_cfg").select("from_email,from_name").eq("id", 1).maybeSingle();
      const { data: k } = await sb.rpc("lc_pr_test_key");
      if (!k) return json({ error: "nokey" });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me.email)) return json({ error: "noemail" });
      const p = { lcid: "LC0000000", order: { id: "TEST", name: "Sample Customer", mobile: "9000000000", addr: "Sample address", city: "Saharanpur", state: "Uttar Pradesh", pin: "247001", note: "यह टेस्ट मेल है" }, job: { pvc: 0, nfc: 1 }, card: { slug: "livecard" } };
      const m = mailBody(p, true, KINDS.map((k) => ({ k, label: KIND[k].label, name: fname("LC0000000", k), url: `${DL}?sample=1&f=${k}` })), `${SITE}/studio/printer/`);
      try {
        await brevo(String(k), { fromEmail: c?.from_email || "admin@livecard.in", fromName: c?.from_name || "LiveCard", to: me.email, toName: "LiveCard Admin", ...m, subject: "[TEST] " + m.subject });
        return json({ ok: true, to: me.email });
      } catch (e) { return json({ error: "failed", detail: String((e as Error)?.message || e).slice(0, 300) }); }
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    console.log("lc-print", String((e as Error)?.stack || e));
    return json({ error: "server", detail: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
