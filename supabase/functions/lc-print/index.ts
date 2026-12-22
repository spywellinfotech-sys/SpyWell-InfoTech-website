// LiveCard printer vendors: print-ready PDF + mail to the printer (22 Dec 2026).
// PDF = same layout as Admin -> Print card (printcard.js): front (name, QR to the card, link, NFC mark) + back, 2 mm bleed.
// Text is shaped with HarfBuzz (Hindi names join correctly) and drawn as outlines, so the print shop needs no font.
// Mail goes through Brevo (API key pasted by the admin, kept in Vault). Zoho info@ is not used (it got blocked for volume).
// Calls:
//   {action:'send', job}   from the DB (x-lc-key) or the admin (JWT): make/refresh the PDF, mail it with the delivery address.
//   {action:'pdf', job}    admin or that job's printer (JWT): returns a 10-minute download link.
//   {action:'test'}        admin (JWT): sends a sample mail (sample card, no customer data) to the admin's own login email.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, rgb } from "npm:pdf-lib@1.17.1";
import qrcode from "npm:qrcode-generator@1.4.4";
import * as hb from "npm:harfbuzzjs@1.6.4";
import { buildCardPdf } from "./card.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const BUCKET = "lc-print-jobs", SITE = "https://livecard.in";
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

type Card = { title: string; url: string; link: string; nfc: boolean };
async function makePdf(cards: Card[]): Promise<Uint8Array> {
  const [front, back, fontXB, fontB] = await Promise.all(["card-front-bleed.jpg", "card-back-bleed.jpg", "Baloo2-ExtraBold.ttf", "Baloo2-Bold.ttf"].map(asset));
  return await buildCardPdf({ PDFDocument, rgb, qrcode, hb }, { front, back, fontXB, fontB, cards });
}
function cardsOf(p: any): Card[] | null {
  const c = p.card; if (!c || !c.slug) return null;
  const url = SITE + "/v/" + c.slug, out: Card[] = [];
  if (p.job.pvc > 0) out.push({ title: c.title, url, link: url, nfc: false });
  if (p.job.nfc > 0) out.push({ title: c.title, url, link: url, nfc: true });
  return out.length ? out : [{ title: c.title, url, link: url, nfc: false }];
}
function b64(u: Uint8Array) { let s = ""; const n = 0x8000; for (let i = 0; i < u.length; i += n) s += String.fromCharCode(...u.subarray(i, i + n)); return btoa(s); }

async function ensurePdf(p: any, force = false): Promise<{ path: string; bytes?: Uint8Array } | null> {
  const cards = cardsOf(p); if (!cards) return null;
  const path = `job-${p.job.id}/LiveCard-order-${p.order.id}.pdf`;
  if (!force && p.job.pdf_path) {
    const d = await sb.storage.from(BUCKET).download(p.job.pdf_path);
    if (!d.error && d.data) return { path: p.job.pdf_path, bytes: new Uint8Array(await d.data.arrayBuffer()) };
  }
  const bytes = await makePdf(cards);
  const up = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: true });
  if (up.error) throw new Error("upload " + up.error.message);
  await sb.from("lc_print_jobs").update({ pdf_path: path, pdf_at: new Date().toISOString() }).eq("id", p.job.id);
  return { path, bytes };
}

async function brevo(key: string, m: { fromEmail: string; fromName: string; to: string; toName: string; subject: string; html: string; text: string; file?: { name: string; bytes: Uint8Array } }) {
  const body: any = { sender: { email: m.fromEmail, name: m.fromName }, to: [{ email: m.to, name: m.toName || m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text,
    replyTo: { email: m.fromEmail, name: m.fromName } };
  if (m.file) body.attachment = [{ name: m.file.name, content: b64(m.file.bytes) }];
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error("brevo " + r.status + " " + t.slice(0, 200));
  return t;
}

function mailBody(p: any, hasPdf: boolean) {
  const o = p.order, j = p.job, c = p.card;
  const what = [j.pvc ? `PVC कार्ड × ${j.pvc}` : "", j.nfc ? `NFC कार्ड × ${j.nfc}` : ""].filter(Boolean).join(" + ") || "कार्ड";
  const addr = [o.addr, o.city, o.state, o.pin ? "PIN " + o.pin : ""].filter(Boolean).join(", ");
  const link = c?.slug ? `${SITE}/v/${c.slug}` : "";
  const panel = `${SITE}/studio/printer/`;
  const rows: [string, string][] = [["नाम", o.name], ["मोबाइल", o.mobile], ["पता", addr], ["नोट", o.note]].filter((r) => r[1]) as any;
  const tbl = rows.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join("");
  const subject = `LiveCard प्रिंट ऑर्डर #${o.id} · ${what} · ${o.name || ""}`.trim();
  const html = `<div style="font:15px Arial,sans-serif;color:#222;max-width:560px">
<h2 style="color:#d4141c;margin:0 0 6px">🖨 नया प्रिंट ऑर्डर #${o.id}</h2>
<p style="margin:0 0 10px"><b>${esc(what)}</b></p>
<p style="margin:0 0 10px">${hasPdf ? "प्रिंट वाली PDF (आगे + पीछे, 2 mm bleed, 53.98 × 85.6 mm) इस मेल के साथ लगी है।" : "इस ऑर्डर का कार्ड अभी तैयार नहीं है, PDF बाद में पैनल में मिलेगी।"}</p>
<h3 style="margin:14px 0 6px">🚚 डिलीवरी पता</h3><table style="border-collapse:collapse;font:15px Arial">${tbl}</table>
${link ? `<p style="margin:12px 0 0">QR इस कार्ड पर खुलता है: <a href="${link}">${esc(link)}</a> (छापने के बाद एक बार स्कैन करके जाँच लें)</p>` : ""}
<p style="margin:16px 0 0"><a href="${panel}" style="display:inline-block;background:#d4141c;color:#fff;text-decoration:none;font-weight:700;padding:10px 16px;border-radius:10px">प्रिंटर पैनल खोलें</a></p>
<p style="color:#666;font-size:13px;margin-top:12px">छपने और भेजने के बाद पैनल में स्टेटस बदलें और कूरियर/ट्रैकिंग नंबर डालें। ग्राहक की जानकारी सिर्फ़ इस ऑर्डर की छपाई और डिलीवरी के लिए है।</p>
<p style="color:#999;font-size:12px">LiveCard.in · admin@livecard.in</p></div>`;
  const text = `LiveCard print order #${o.id}\n${what}\n\nDelivery:\n${rows.map(([k, v]) => k + ": " + v).join("\n")}\n\n${link ? "Card: " + link + "\n" : ""}${hasPdf ? "Print PDF attached.\n" : ""}Panel: ${panel}`;
  return { subject, html, text };
}

async function send(jobId: number, force = false) {
  const { data: p, error } = await sb.rpc("lc_pr_job_payload", { p_job: jobId });
  if (error || !p) return { ok: false, error: "nojob" };
  const upd = (x: Record<string, unknown>) => sb.from("lc_print_jobs").update({ ...x, updated_at: new Date().toISOString() }).eq("id", jobId);
  if (p.job.status === "cancelled") return { ok: false, error: "cancelled" };
  let pdf: { path: string; bytes?: Uint8Array } | null = null, pdfErr = "";
  try { pdf = await ensurePdf(p, force); } catch (e) { pdfErr = String((e as Error)?.message || e); console.log("pdf", jobId, pdfErr); }
  const em = String(p.printer.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { await upd({ mail_state: "noemail", mail_err: pdfErr || null }); return { ok: true, mail: "noemail", pdf: !!pdf }; }
  if (!p.key) { await upd({ mail_state: "nokey", mail_err: pdfErr || null }); return { ok: true, mail: "nokey", pdf: !!pdf }; }
  if (p.job.mail_state === "sent" && !force) return { ok: true, mail: "sent", pdf: !!pdf };
  const m = mailBody(p, !!pdf?.bytes);
  try {
    await brevo(p.key, { fromEmail: p.cfg.from_email, fromName: p.cfg.from_name || "LiveCard", to: em, toName: p.printer.shop || p.printer.name, ...m,
      file: pdf?.bytes ? { name: `LiveCard-order-${p.order.id}.pdf`, bytes: pdf.bytes } : undefined });
    await upd({ mail_state: "sent", mail_at: new Date().toISOString(), mail_err: pdfErr || null, mail_tries: (p.job.mail_tries || 0) + 1 });
    return { ok: true, mail: "sent", pdf: !!pdf };
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    await upd({ mail_state: "failed", mail_err: msg, mail_tries: (p.job.mail_tries || 0) + 1 });
    return { ok: false, mail: "failed", error: msg, pdf: !!pdf };
  }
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
      return json({ error: "action" }, 400);
    }
    const me = await who(req);
    if (!me) return json({ error: "login" }, 401);
    if (b.action === "send") {
      if (!me.admin || !job) return json({ error: "denied" }, 403);
      return json(await send(job, !!b.force));
    }
    if (b.action === "pdf") {
      if (!job) return json({ error: "job" }, 400);
      const { data: p } = await sb.rpc("lc_pr_job_payload", { p_job: job });
      if (!p) return json({ error: "nojob" }, 404);
      if (!me.admin && !(p.printer.user_id === me.uid && p.printer.active)) return json({ error: "denied" }, 403);
      const pdf = await ensurePdf(p, !!b.force && me.admin);
      if (!pdf) return json({ error: "nocard" }, 200);
      const s = await sb.storage.from(BUCKET).createSignedUrl(pdf.path, 600, { download: `LiveCard-order-${p.order.id}.pdf` });
      if (s.error) return json({ error: "sign" }, 500);
      return json({ ok: true, url: s.data.signedUrl });
    }
    if (b.action === "test") {
      if (!me.admin) return json({ error: "denied" }, 403);
      const { data: c } = await sb.from("lc_print_cfg").select("from_email,from_name").eq("id", 1).maybeSingle();
      const { data: k } = await sb.rpc("lc_pr_test_key");
      if (!k) return json({ error: "nokey" });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me.email)) return json({ error: "noemail" });
      const bytes = await makePdf([{ title: "LiveCard", url: SITE + "/v/livecard", link: SITE + "/v/livecard", nfc: true }]);
      const p = { order: { id: "TEST", name: "Sample Customer", mobile: "9000000000", addr: "Sample address", city: "Saharanpur", state: "Uttar Pradesh", pin: "247001", note: "यह टेस्ट मेल है" }, job: { pvc: 0, nfc: 1 }, card: { slug: "livecard" } };
      const m = mailBody(p, true);
      try {
        await brevo(String(k), { fromEmail: c?.from_email || "admin@livecard.in", fromName: c?.from_name || "LiveCard", to: me.email, toName: "LiveCard Admin", ...m, subject: "[TEST] " + m.subject, file: { name: "LiveCard-sample.pdf", bytes } });
        return json({ ok: true, to: me.email });
      } catch (e) { return json({ error: "failed", detail: String((e as Error)?.message || e).slice(0, 300) }); }
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    console.log("lc-print", String((e as Error)?.stack || e));
    return json({ error: "server", detail: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
