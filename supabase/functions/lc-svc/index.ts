// LiveCard "हमारी सेवाएँ" enquiry mail (26 Dec 2026). John: "Is user id se hum apni Baki services bhi Customer ko bech sakenge", "Website software etc".
// Called only by the database (lc_svc_mail_kick) with x-lc-key: {action:'send', id} right after a customer taps "पूछताछ भेजें",
// {action:'retry'} every 30 min for mails that waited (Brevo nearly used up / error). One Brevo mail to admin@livecard.in per enquiry.
// Nothing goes to the customer. verify_jwt off; the key check is the guard.
import { createClient } from "jsr:@supabase/supabase-js@2";

const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const ADMIN = "admin@livecard.in";
const FROM = { email: "admin@livecard.in", name: "LiveCard" };
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);

async function mailOne(id: number): Promise<string> {
  const { data: a } = await sb.from("lc_svc_enq").select("*").eq("id", id).maybeSingle();
  if (!a) return "missing";
  if (a.mail_state === "sent") return "sent";
  const { data: low } = await sb.rpc("lc_brevo_low");
  if (low) { await sb.from("lc_svc_enq").update({ mail_state: "wait" }).eq("id", id); return "wait"; }
  const { data: key } = await sb.rpc("lc_pr_test_key");
  if (!key) { await sb.from("lc_svc_enq").update({ mail_state: "wait", mail_err: "no_key" }).eq("id", id); return "wait"; }
  const mob = String(a.mobile || "");
  const card = a.card_slug ? `https://livecard.in/v/${encodeURIComponent(a.card_slug)}` : "";
  const rows: [string, string][] = [
    ["सेवा", a.service], ["नाम", a.name || "-"], ["बिज़नेस", a.business || "-"], ["मोबाइल", mob || "-"], ["ईमेल", a.email || "-"],
    ["शहर", a.city || "-"], ["LiveCard ID", a.lc_id || "-"], ["ग्राहक का संदेश", a.note || "-"],
  ];
  const btn = (href: string, bg: string, fg: string, t: string, bd = bg) =>
    `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};border:1.5px solid ${bd};text-decoration:none;font-weight:800;border-radius:10px;padding:10px 16px;margin:0 6px 6px 0">${t}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3f3;font-family:Arial,Helvetica,sans-serif;color:#222">
<div style="max-width:520px;margin:0 auto;padding:20px 14px"><div style="background:#fff;border-radius:16px;padding:20px;border-top:5px solid #b3121b">
<div style="font-size:20px;font-weight:800;color:#b3121b">LiveCard · नई सेवा पूछताछ</div>
<div style="font-size:13px;color:#777;margin:2px 0 14px">${esc(a.service)} · पूछताछ #${a.id}${a.is_test ? " · TEST" : ""}</div>
<table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map(([k, v]) => `<tr><td style="padding:7px 6px;border-top:1px solid #eee;color:#777;width:34%;vertical-align:top">${esc(k)}</td><td style="padding:7px 6px;border-top:1px solid #eee;font-weight:700">${esc(v)}</td></tr>`).join("")}</table>
<div style="margin-top:16px">${mob ? btn("tel:+91" + mob, "#b3121b", "#fff", "📞 कॉल करें") + btn("https://wa.me/91" + mob, "#16a34a", "#fff", "💬 WhatsApp") : ""}${card ? btn(card, "#fff", "#b3121b", "कार्ड देखें", "#b3121b") : ""}
${btn("https://livecard.in/studio/services/", "#fff", "#b3121b", "सभी पूछताछ", "#b3121b")}</div>
</div><div style="font-size:11px;color:#999;text-align:center;margin-top:10px">LiveCard डैशबोर्ड · हमारी सेवाएँ · SpyWell InfoTech</div></div></body></html>`;
  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n") + (card ? `\nकार्ड: ${card}` : "") + `\n\nसभी पूछताछ: https://livecard.in/studio/services/`;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST", headers: { "api-key": String(key), "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: FROM, to: [{ email: ADMIN }], replyTo: a.email ? { email: a.email, name: a.name || "LiveCard ग्राहक" } : FROM,
        subject: `${a.is_test ? "[TEST] " : ""}सेवा पूछताछ: ${a.service} – ${a.name || "ग्राहक"}${a.city ? ", " + a.city : ""}`,
        htmlContent: html, textContent: text, tags: ["svc-enquiry"] }),
    });
    const t = await r.text();
    if (!r.ok) throw new Error("brevo " + r.status + " " + t.slice(0, 160));
    await sb.from("lc_svc_enq").update({ mail_state: "sent", mail_at: new Date().toISOString(), mail_err: null }).eq("id", id);
    return "sent";
  } catch (e) {
    await sb.from("lc_svc_enq").update({ mail_state: "wait", mail_err: String(e).slice(0, 200) }).eq("id", id);
    return "wait";
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const k = req.headers.get("x-lc-key") || "";
  const { data: cfg } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
  if (!k || !cfg?.fn_key || k !== cfg.fn_key) return json({ ok: false }, 401);
  let b: any = {}; try { b = await req.json(); } catch { b = {}; }
  if (b.action === "send" && Number(b.id) > 0) return json({ ok: true, mail: await mailOne(Number(b.id)) });
  if (b.action === "retry") {
    const { data: L } = await sb.from("lc_svc_enq").select("id").eq("mail_state", "wait").gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).order("id").limit(10);
    const out: Record<string, string> = {};
    for (const x of L || []) out[x.id] = await mailOne(x.id);
    return json({ ok: true, out });
  }
  return json({ ok: false, error: "action" }, 400);
});
