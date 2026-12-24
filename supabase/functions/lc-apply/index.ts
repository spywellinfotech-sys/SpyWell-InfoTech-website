// LiveCard job application form (24 Dec 2026). Role: Sales Executive / Reseller / both ("Job pe Sales executive/Reseller"). John: "Application Form bana do Website pe Ek", "URL DO MUJHE PEHLE www.livecard.in/apply".
// POST multipart/form-data from livecard.in/apply/ (no login): fields + optional resume (PDF/JPG/PNG/WEBP, max 5 MB).
//  -> DB lc_hire_apply (checks + rate limits) -> resume to private bucket lc-hire-resumes -> admin push (lc_notify_admin 'job')
//  -> one Brevo mail to admin@livecard.in (resume attached). If Brevo is nearly used up today (lc_brevo_low) the mail waits
//     (mail_state 'wait') and {action:'retry'} with x-lc-key (cron) sends it later.
// verify_jwt off: public form. Spam guard: honeypot + fill time (client) + DB rate limits + magic-byte file check.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const ADMIN = "admin@livecard.in";
const FROM = { email: "admin@livecard.in", name: "LiveCard" };
const BUCKET = "lc-hire-resumes";
const MAX = 5 * 1024 * 1024;
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
const ipOf = (req: Request) => (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim().slice(0, 64);

function kindOf(b: Uint8Array): { ext: string; mime: string } | null {
  if (b.length < 12) return null;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return { ext: "pdf", mime: "application/pdf" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", mime: "image/png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: "webp", mime: "image/webp" };
  return null;
}
function b64(b: Uint8Array) { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }

async function brevoKey(): Promise<string> { const { data } = await sb.rpc("lc_pr_test_key"); return data ? String(data) : ""; }

const ROLE: Record<string, string> = { sales_executive: "Sales Executive", reseller: "Reseller", both: "Sales Executive + Reseller" };
const EXP: Record<string, string> = { fresher: "फ़्रेशर (नया)", lt1: "1 साल से कम", "1to3": "1–3 साल", gt3: "3 साल से ज़्यादा" };

async function mailOne(id: number): Promise<string> {
  const { data: a } = await sb.from("lc_hire_apps").select("*").eq("id", id).maybeSingle();
  if (!a) return "missing";
  if (a.mail_state === "sent") return "sent";
  const { data: low } = await sb.rpc("lc_brevo_low");
  if (low) { await sb.from("lc_hire_apps").update({ mail_state: "wait" }).eq("id", id); return "wait"; }
  const key = await brevoKey();
  if (!key) { await sb.from("lc_hire_apps").update({ mail_state: "wait", mail_err: "no_key" }).eq("id", id); return "wait"; }
  let attachment: any[] | undefined, resumeLine = "रिज़्यूमे नहीं भेजा";
  if (a.resume_path) {
    const { data: f } = await sb.storage.from(BUCKET).download(a.resume_path);
    if (f) { const u = new Uint8Array(await f.arrayBuffer()); attachment = [{ content: b64(u), name: `Resume-${String(a.name).replace(/[^\w\u0900-\u097F -]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "applicant"}.${String(a.resume_path).split(".").pop()}` }]; resumeLine = "रिज़्यूमे इस मेल के साथ लगा है"; }
  }
  const mob = String(a.mobile);
  const role = ROLE[a.role] || "Sales Executive";
  const rows: [string, string][] = [
    ["किसके लिए", role], ["नाम", a.name], ["मोबाइल", mob], ["ईमेल", a.email || "-"], ["शहर", a.city],
    ["अनुभव", EXP[a.experience] || a.experience || "-"], ["अभी का काम", a.current_work || "-"],
    ["टू-व्हीलर", a.two_wheeler === true ? "हाँ" : a.two_wheeler === false ? "नहीं" : "-"],
    ["भाषाएँ", (a.languages || []).join(", ") || "-"], ["क्यों चुनें", a.why || "-"], ["रिज़्यूमे", resumeLine], ["कहाँ से आया", a.source || "direct"],
  ];
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3f3;font-family:Arial,Helvetica,sans-serif;color:#222">
<div style="max-width:520px;margin:0 auto;padding:20px 14px"><div style="background:#fff;border-radius:16px;padding:20px;border-top:5px solid #b3121b">
<div style="font-size:20px;font-weight:800;color:#b3121b">LiveCard · नया नौकरी आवेदन</div>
<div style="font-size:13px;color:#777;margin:2px 0 14px">${esc(role)} · आवेदन #${a.id}${a.is_test ? " · TEST" : ""}</div>
<table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map(([k, v]) => `<tr><td style="padding:7px 6px;border-top:1px solid #eee;color:#777;width:34%;vertical-align:top">${esc(k)}</td><td style="padding:7px 6px;border-top:1px solid #eee;font-weight:700">${esc(v)}</td></tr>`).join("")}</table>
<div style="margin-top:16px"><a href="tel:+91${esc(mob)}" style="display:inline-block;background:#b3121b;color:#fff;text-decoration:none;font-weight:800;border-radius:10px;padding:11px 16px;margin:0 6px 6px 0">📞 कॉल करें</a>
<a href="https://wa.me/91${esc(mob)}" style="display:inline-block;background:#16a34a;color:#fff;text-decoration:none;font-weight:800;border-radius:10px;padding:11px 16px;margin:0 6px 6px 0">💬 WhatsApp</a>
<a href="https://livecard.in/studio/hire/" style="display:inline-block;background:#fff;color:#b3121b;border:1.5px solid #b3121b;text-decoration:none;font-weight:800;border-radius:10px;padding:10px 16px">सभी आवेदन देखें</a></div>
</div><div style="font-size:11px;color:#999;text-align:center;margin-top:10px">livecard.in/apply · LiveCard · SpyWell InfoTech</div></div></body></html>`;
  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nसभी आवेदन: https://livecard.in/studio/hire/`;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST", headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: FROM, to: [{ email: ADMIN }], replyTo: a.email ? { email: a.email, name: a.name } : FROM,
        subject: `${a.is_test ? "[TEST] " : ""}नया आवेदन: ${role} – ${a.name}, ${a.city}`, htmlContent: html, textContent: text, tags: ["job-apply"], ...(attachment ? { attachment } : {}) }),
    });
    const t = await r.text();
    if (!r.ok) throw new Error("brevo " + r.status + " " + t.slice(0, 160));
    await sb.from("lc_hire_apps").update({ mail_state: "sent", mail_at: new Date().toISOString(), mail_err: null }).eq("id", id);
    return "sent";
  } catch (e) {
    await sb.from("lc_hire_apps").update({ mail_state: "wait", mail_err: String(e).slice(0, 200) }).eq("id", id);
    return "wait";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) { // cron: send held mails
    const k = req.headers.get("x-lc-key") || "";
    const { data: cfg } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
    if (!k || !cfg?.fn_key || k !== cfg.fn_key) return json({ ok: false }, 401);
    const { data: L } = await sb.from("lc_hire_apps").select("id").eq("mail_state", "wait").gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).order("id").limit(10);
    const out: Record<string, string> = {};
    for (const x of L || []) out[x.id] = await mailOne(x.id);
    return json({ ok: true, out });
  }
  let fd: FormData;
  try { fd = await req.formData(); } catch { return json({ ok: false, error: "bad" }, 400); }
  const g = (k: string) => String(fd.get(k) ?? "").slice(0, 600);
  if (g("website").trim() || g("hp").trim()) return json({ ok: true, id: 0 }); // bot
  const file = fd.get("resume");
  let bytes: Uint8Array | null = null, kind: { ext: string; mime: string } | null = null, fname = "";
  if (file && typeof file !== "string" && (file as File).size > 0) {
    if ((file as File).size > MAX) return json({ ok: false, error: "big" });
    bytes = new Uint8Array(await (file as File).arrayBuffer());
    kind = kindOf(bytes);
    if (!kind) return json({ ok: false, error: "type" });
    fname = String((file as File).name || "").slice(0, 120);
  }
  let langs: string[] = [];
  try { langs = JSON.parse(g("languages") || "[]"); } catch { langs = []; }
  let utm: any = null; try { utm = JSON.parse(g("utm") || "null"); } catch { utm = null; }
  const p = { role: g("role"), name: g("name"), mobile: g("mobile"), email: g("email"), city: g("city"), experience: g("experience"), current_work: g("current_work"),
    two_wheeler: g("two_wheeler"), languages: Array.isArray(langs) ? langs.map(String) : [], why: g("why"), source: g("source"), utm, is_test: g("test") === "lc-selftest" };
  const { data: r, error } = await sb.rpc("lc_hire_apply", { p, p_ip: ipOf(req) });
  if (error || !r) return json({ ok: false, error: "db" }, 500);
  if (!r.ok) return json(r);
  const id = Number(r.id);
  if (bytes && kind) {
    const path = `${new Date().toISOString().slice(0, 7)}/${id}-${crypto.randomUUID().slice(0, 8)}.${kind.ext}`;
    const up = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: kind.mime, upsert: false });
    if (!up.error) await sb.from("lc_hire_apps").update({ resume_path: path, resume_name: fname, resume_type: kind.mime, resume_size: bytes.length }).eq("id", id);
  }
  if (!p.is_test) {
    try { await sb.rpc("lc_notify_admin", { p_kind: "job", p_title: "🧑‍💼 नया नौकरी आवेदन", p_body: `${p.name.trim().slice(0, 60)} · ${p.city.trim().slice(0, 40)}`, p_url: "/studio/hire/" }); } catch { /* ignore */ }
  }
  const mail = await mailOne(id);
  return json({ ok: true, id, mail });
});
