// LiveCard: reminder email for users whose visiting card is incomplete (18 Dec 2026).
// Mail goes by Brevo from LiveCard <admin@livecard.in> (mail.ts, key in Vault lc_brevo_key); Zoho info@ is no longer used (23 Dec 2026).
// Settings (on/off, batches) in table lc_mail_cfg. Sending to customers happens only from the daily cron tick, and only when lc_mail_cfg.enabled is true.
// Actions:
//   run      (cron, header x-lc-key) {limit}  send a small batch (lc_mail_room decides how many may go now)
//   status   (admin JWT)               is SMTP ready, is the system on
//   preview  (admin JWT) {user_id?}    subject + html for one user, nothing sent
//   test     (admin JWT) {user_id?}    send that user's email to the ADMIN'S OWN login email only
//   tester   (header x-lc-key) {mode:"test"|"send", limit}  Play tester invite (tester.ts); test goes only to admin emails
// Plus RFC 8058 one-click unsubscribe: POST ?u=<token>
import { createClient } from "jsr:@supabase/supabase-js@2";
import { sendMail, FROM } from "./mail.ts";
import { featuresHtml, featuresText } from "./features.ts";
import { buildTester } from "./tester.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://livecard.in";
const ONE_CLICK = Deno.env.get("SUPABASE_URL")!.replace(/\/$/, "") + "/functions/v1/lc-remind";

type Person = { user_id: string; email: string; name: string; design_id: string | null; slug: string | null; live: boolean; pct: number | null; missing: string[] | null; sent_count: number; token: string };

export const LABEL: Record<string, [string, string]> = {
  base: ["👤 नाम और मोबाइल नंबर", "ग्राहक सीधे आपको कॉल कर सकें"],
  photo: ["🤳 आपकी फ़ोटो", "फ़ोटो वाले कार्ड पर लोग ज़्यादा भरोसा करते हैं"],
  logo: ["🏷️ लोगो", "आपका ब्रांड पहचाना जाए"],
  business: ["🏪 बिज़नेस / कंपनी का नाम", "लोग आपको काम के नाम से खोज सकें"],
  skills: ["🧠 स्किल्स", "लोग जानें कि आप क्या कर सकते हैं"],
  about: ["📝 कारोबार के बारे में", "दो लाइन में बताएँ कि आप क्या करते हैं"],
  maplink: ["📌 लोकेशन (Google Maps)", "कार्ड पर लोकेशन बटन चालू होगा"],
  services: ["🛠️ सेवाएँ / प्रोडक्ट", "ग्राहक देखें कि आप क्या बेचते हैं"],
  email: ["📧 ईमेल", "कार्ड पर ईमेल बटन चालू होगा"],
  address: ["📍 पता", "ग्राहक आप तक पहुँच सकें"],
  dealsin: ["🛒 किस चीज़ का काम (Deals in)", "सही ग्राहक आपको ढूँढ सकें"],
  experience: ["💼 अनुभव", "आपके काम पर भरोसा बढ़ेगा"],
  gallery: ["🖼️ वेबसाइट की फ़ोटो", "आपकी मिनी वेबसाइट सुंदर दिखेगी"],
  city: ["🏙️ शहर", "आपके शहर के लोग आपको खोज सकें"],
  designation: ["💼 पद", "जैसे मालिक, मैनेजर"],
  hours: ["🕘 खुलने का समय", "ग्राहक जानें कब आना है"],
  education: ["🎓 पढ़ाई / योग्यता", "आपकी प्रोफ़ाइल पूरी लगेगी"],
  facebook: ["📘 Facebook", "कार्ड पर Facebook बटन चालू होगा"],
  instagram: ["📸 Instagram", "कार्ड पर Instagram बटन चालू होगा"],
  state: ["🗺️ राज्य", ""],
  pin: ["🔢 पिन कोड", ""],
  youtube: ["▶️ YouTube", "कार्ड पर YouTube बटन चालू होगा"],
  linkedin: ["💼 LinkedIn", "कार्ड पर LinkedIn बटन चालू होगा"],
  gbiz: ["⭐ Google रिव्यू लिंक", "कार्ड पर \"रिव्यू दें\" बटन चालू होगा"],
  website: ["🌐 अपनी वेबसाइट", "कार्ड पर वेबसाइट बटन चालू होगा"],
};

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function build(p: Person) {
  const first = (p.name || "").trim().split(/\s+/)[0] || "";
  const hi = first ? `नमस्ते ${esc(first)} जी,` : "नमस्ते,";
  const finish = `${SITE}/studio/?go=finish&utm_source=email&utm_medium=remind&utm_campaign=card_finish`;
  const unsub = `${SITE}/studio/unsub/?t=${p.token}`;
  const noCard = !p.design_id;
  const pct = p.pct ?? 0;
  const col = pct >= 80 ? "#16a34a" : pct >= 50 ? "#ea8a0a" : "#d4141c";
  const miss = (p.missing || []).filter((k) => LABEL[k]);
  let subject: string, lead: string, items = "", bar = "", btn: string;
  if (noCard) {
    subject = `${first ? first + " जी, " : ""}आपका LiveCard डिजिटल कार्ड अभी बना नहीं है`;
    lead = "आपने LiveCard पर खाता बनाया, पर आपका डिजिटल विज़िटिंग कार्ड अभी बना नहीं है। 2 मिनट में बन जाता है: नाम, मोबाइल और काम भरें, फिर कार्ड का लिंक WhatsApp पर किसी को भी भेजें।";
    btn = "🪪 अपना कार्ड बनाएँ";
  } else {
    const notLive = !p.live;
    subject = notLive
      ? `${first ? first + " जी, " : ""}आपका LiveCard कार्ड अभी लाइव नहीं है`
      : `${first ? first + " जी, " : ""}आपका LiveCard कार्ड ${pct}% पूरा है, बस थोड़ा बाकी`;
    lead = notLive
      ? `आपका कार्ड ${pct}% भरा है पर अभी प्रकाशित (लाइव) नहीं हुआ, इसलिए ग्राहक इसे देख नहीं पा रहे। एक बार खोलें और "लाइव करें" दबाएँ।`
      : `आपका LiveCard कार्ड ${pct}% पूरा है। नीचे की चीज़ें भरने से कार्ड पर और बटन चालू होंगे और ग्राहकों का भरोसा बढ़ेगा।`;
    bar = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 4px"><tr><td style="font:700 14px Arial,sans-serif;color:#333">📊 कार्ड ${pct}% पूरा</td></tr>
<tr><td style="padding-top:6px"><div style="height:10px;border-radius:10px;background:#f1e3e1;overflow:hidden"><div style="height:10px;width:${pct}%;background:${col};border-radius:10px"></div></div></td></tr></table>`;
    const rows = (notLive ? [["🚀 कार्ड लाइव (प्रकाशित) करें", "तभी ग्राहक आपका कार्ड खोल पाएँगे"]] : []).concat(miss.slice(0, notLive ? 4 : 5).map((k) => LABEL[k]));
    items = `<p style="margin:16px 0 6px;font:700 15px Arial,sans-serif;color:#7a0a10">अभी ये बाकी है:</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">` +
      rows.map(([t, w]) => `<tr><td style="padding:8px 10px;border:1px solid #f3d5d6;border-radius:8px;background:#fff8f8;font:14px Arial,sans-serif;color:#222"><b>${esc(t)}</b>${w ? `<br><span style="color:#666;font-size:12.5px">${esc(w)}</span>` : ""}</td></tr><tr><td style="height:6px"></td></tr>`).join("") +
      (miss.length > rows.length - (notLive ? 1 : 0) ? `<tr><td style="font:12.5px Arial,sans-serif;color:#666">और ${miss.length - (rows.length - (notLive ? 1 : 0))} चीज़ें कार्ड खोलने पर दिखेंगी।</td></tr>` : "") + `</table>`;
    btn = notLive ? "🚀 कार्ड खोलें और लाइव करें" : "✅ कार्ड पूरा करें";
  }
  const cardLine = p.live && p.slug ? `<p style="margin:14px 0 0;font:13px Arial,sans-serif;color:#555">आपका कार्ड: <a href="${SITE}/v/${encodeURIComponent(p.slug)}" style="color:#b30e15">livecard.in/v/${esc(p.slug)}</a></p>` : "";
  const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f1ea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1ea"><tr><td align="center" style="padding:18px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #ecd9c6">
<tr><td align="center" style="background:#b30e15;padding:18px 16px 14px"><img src="${SITE}/studio/livecard-stamp.png" width="96" height="96" alt="LiveCard" style="display:block;border:0;border-radius:50%;background:#fff"><div style="font:800 18px Arial,sans-serif;color:#fff;margin-top:8px">LiveCard · डिजिटल विज़िटिंग कार्ड</div></td></tr>
<tr><td style="padding:20px 20px 8px;font:15px/1.6 Arial,sans-serif;color:#222">
<p style="margin:0 0 10px;font-weight:700">${hi}</p>
<p style="margin:0">${esc(lead)}</p>${bar}${items}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px auto 6px"><tr><td align="center" style="background:#d4141c;border-radius:12px"><a href="${finish}" style="display:inline-block;padding:14px 26px;font:800 17px Arial,sans-serif;color:#ffffff;text-decoration:none">${btn}</a></td></tr></table>
<p style="margin:6px 0 0;text-align:center;font:12.5px Arial,sans-serif;color:#777">बटन दबाने पर LiveCard खुलेगा। लॉगिन उसी Google खाते से करें जिससे खाता बनाया था।</p>
${cardLine}
</td></tr>
${featuresHtml(finish, btn)}
<tr><td style="padding:16px 20px 20px;border-top:1px solid #f0e2d3;font:12px/1.6 Arial,sans-serif;color:#888;text-align:center">
LiveCard · SpyWell InfoTech · <a href="${SITE}" style="color:#888">livecard.in</a><br>
आपको यह ईमेल इसलिए मिला क्योंकि आपने LiveCard पर खाता बनाया है।<br>
<a href="${unsub}" style="color:#888">ये याद दिलाने वाले ईमेल बंद करें</a>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${first ? `नमस्ते ${first} जी,` : "नमस्ते,"}\n\n${lead}\n\n${noCard ? "" : (!p.live ? "- कार्ड लाइव (प्रकाशित) करें\n" : "") + miss.slice(0, 5).map((k) => "- " + LABEL[k][0]).join("\n") + "\n\n"}${btn}: ${finish}\n\n${featuresText()}—\nLiveCard · SpyWell InfoTech · livecard.in\nये ईमेल बंद करें: ${unsub}\n`;
  return { subject, html, text, unsub, token: p.token };
}

async function smtpCfg() {
  const { data, error } = await sb.rpc("lc_mail_smtp");
  if (error || !data) throw new Error("cfg");
  const { data: k } = await sb.rpc("lc_pr_test_key");
  // "pass" now means: the Brevo key is there (never the old Zoho password)
  return { ...data, host: "Brevo", port: 0, user: FROM, pass: k ? String(k) : "" } as { host: string; port: number; user: string; from_name: string; enabled: boolean; cron_key: string; ok: boolean; pass: string };
}

async function send(c: Awaited<ReturnType<typeof smtpCfg>>, to: string, m: { subject: string; html: string; text: string; token: string }) {
  let t: number | undefined;
  const limit = new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error("smtp timeout")), 40000); });
  try { await Promise.race([limit, sendMail({
    key: c.pass, fromName: c.from_name === "LiveCard.in" ? "LiveCard" : (c.from_name || "LiveCard"), to,
    subject: m.subject, text: m.text, html: m.html,
    headers: {
      "List-Unsubscribe": `<${ONE_CLICK}?u=${m.token}>, <mailto:admin@livecard.in?subject=unsubscribe>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  })]); } finally { clearTimeout(t); }
}

// stop the run (and switch reminders off) when Brevo refuses the account itself: bad key, no credits, sender not allowed
const BLOCKED = /brevo 40[13]|not_enough_credits|permission_denied|unauthorized|no_brevo_key/i;
// how many mails may go right now (shared limit for every reminder / tester mail: batch, hour cap, day cap, 9 AM-9 PM IST)
async function room(): Promise<number> { const { data } = await sb.rpc("lc_mail_room"); return Number(data) || 0; }
const pause = () => new Promise((r) => setTimeout(r, 30000 + Math.floor(Math.random() * 20000)));
async function stopBlocked(err: string) {
  await sb.from("lc_mail_cfg").update({ enabled: false, last_run_at: new Date().toISOString(), last_run_res: { error: "mail_blocked", detail: err.slice(0, 200) } }).eq("id", 1);
}

async function adminUser(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await sb.auth.getUser(token);
  const u = data?.user;
  if (!u) return null;
  const { data: r } = await sb.from("studio_roles").select("role").eq("user_id", u.id).eq("role", "admin").maybeSingle();
  return r ? u : null;
}

async function personFor(uid?: string): Promise<Person | null> {
  const { data } = await sb.rpc("lc_remind_due", { p_limit: 1000 });
  let list = (data || []) as Person[];
  if (uid) list = list.filter((x) => x.user_id === uid);
  if (list.length) return list[0];
  if (!uid) return null;
  // not due right now (sent recently / complete / unsubscribed): still build the preview
  const { data: all } = await sb.rpc("lc_remind_people");
  const p = ((all || []) as any[]).find((x) => x.user_id === uid);
  if (!p) return null;
  const { data: pr } = await sb.from("lc_mail_prefs").select("token").eq("user_id", uid).maybeSingle();
  return { ...p, token: pr?.token || "0".repeat(32) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  // RFC 8058 one-click unsubscribe (Gmail/Yahoo "Unsubscribe" button): POST ?u=<token>
  const u = new URL(req.url).searchParams.get("u");
  if (u !== null) {
    if (req.method !== "POST" || !/^[0-9a-f]{32}$/.test(u) || /^0+$/.test(u)) return new Response("bad request", { status: 400 });
    await sb.rpc("lc_mail_unsub", { p_token: u, p_off: true });
    return new Response("unsubscribed", { status: 200 });
  }
  if (req.method !== "POST") return json({ code: "method" }, 405);
  let b: Record<string, any> = {};
  try { b = await req.json(); } catch { return json({ code: "bad_request" }, 400); }

  if (b.action === "run") {
    const c = await smtpCfg();
    if ((req.headers.get("x-lc-key") || "") !== c.cron_key) return json({ code: "unauthorized" }, 401);
    if (!c.enabled) return json({ code: "off" });
    if (!c.pass) { await sb.from("lc_mail_cfg").update({ last_run_at: new Date().toISOString(), last_run_res: { error: "no_smtp_pass" } }).eq("id", 1); return json({ code: "no_smtp_pass" }, 503); }
    // customers only get mail after a test mail to the admin worked with this password
    if (!c.ok) { await sb.from("lc_mail_cfg").update({ last_run_at: new Date().toISOString(), last_run_res: { error: "no_test" } }).eq("id", 1); return json({ code: "no_test" }, 503); }
    { const { data: low } = await sb.rpc("lc_brevo_low"); if (low === true) return json({ code: "brevo_low" }); } // keep the last Brevo sends of the day for login codes
    const n = Math.min(await room(), Math.max(Number(b.limit) || 0, 0));
    if (n <= 0) return json({ code: "wait" });
    const { data } = await sb.rpc("lc_remind_due", { p_limit: n });
    const due = (data || []) as Person[];
    let sent = 0, failed = 0, blocked = false;
    for (const [i, p] of due.entries()) {
      if (i > 0) await pause();
      const m = build(p);
      const { data: lg } = await sb.from("lc_mail_log").insert({ user_id: p.user_id, email: p.email, pct: p.pct, missing: p.missing, status: "sending" }).select("id").single();
      try { await send(c, p.email, m); sent++; await sb.from("lc_mail_log").update({ status: "sent" }).eq("id", lg!.id); }
      catch (e) {
        failed++; const err = String((e as Error)?.message || e).slice(0, 300);
        await sb.from("lc_mail_log").update({ status: "failed", error: err }).eq("id", lg!.id);
        if (BLOCKED.test(err)) { blocked = true; await stopBlocked(err); break; }
        if (failed >= 3 && sent === 0) break;
      }
    }
    if (blocked) return json({ due: due.length, sent, failed, blocked: true });
    const res = { due: due.length, sent, failed };
    const upd: Record<string, unknown> = { last_run_at: new Date().toISOString(), last_run_res: res };
    if (failed >= 3 && sent === 0) upd.smtp_ok_at = null; // password stopped working: wait for a new test
    await sb.from("lc_mail_cfg").update(upd).eq("id", 1);
    return json(res);
  }

  if (b.action === "tester") {
    const c = await smtpCfg();
    if ((req.headers.get("x-lc-key") || "") !== c.cron_key) return json({ code: "unauthorized" }, 401);
    if (!c.pass || !c.ok) return json({ code: "smtp_not_ready" }, 503);
    if (b.mode === "test") {
      // only to the admins' own login emails, with a dummy unsubscribe token
      const { data: rs } = await sb.from("studio_roles").select("user_id").eq("role", "admin");
      const out: unknown[] = [];
      for (const r of (rs || []) as { user_id: string }[]) {
        const { data: ud } = await sb.auth.admin.getUserById(r.user_id);
        const to = ud?.user?.email; if (!to) continue;
        const m = buildTester("", to, "0".repeat(32));
        try { await send(c, to, { ...m, subject: "[टेस्ट] " + m.subject }); await sb.from("lc_mail_log").insert({ email: to, status: "test", kind: "tester_test" }); out.push({ to, ok: true }); }
        catch (e) { const err = String((e as Error)?.message || e).slice(0, 300); await sb.from("lc_mail_log").insert({ email: to, status: "failed", kind: "tester_test", error: err }); out.push({ to, ok: false, err }); }
      }
      return json({ test: out });
    }
    if (b.mode === "send") {
      { const { data: low } = await sb.rpc("lc_brevo_low"); if (low === true) return json({ code: "brevo_low" }); }
      const n = Math.min(Math.max(Number(b.limit) || 2, 1), await room());
      if (n <= 0) return json({ code: "wait" });
      const { data } = await sb.rpc("lc_tester_due", { p_limit: n });
      const due = (data || []) as { email: string; user_id: string | null; token: string; name: string }[];
      let sent = 0, failed = 0;
      for (const [i, p] of due.entries()) {
        if (i > 0) await pause();
        const m = buildTester(p.name, p.email, p.token);
        const { data: lg } = await sb.from("lc_mail_log").insert({ user_id: p.user_id, email: p.email, status: "sending", kind: "tester_invite" }).select("id").single();
        try {
          await send(c, p.email, m); sent++;
          await sb.from("lc_mail_log").update({ status: "sent" }).eq("id", lg!.id);
          await sb.from("lc_tester_invite").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("email", p.email);
        } catch (e) {
          failed++; const err = String((e as Error)?.message || e).slice(0, 300);
          await sb.from("lc_mail_log").update({ status: "failed", error: err }).eq("id", lg!.id);
          await sb.from("lc_tester_invite").update({ status: "failed", error: err }).eq("email", p.email);
          if (BLOCKED.test(err)) { await stopBlocked(err); break; }
          if (failed >= 3 && sent === 0) break;
        }
      }
      return json({ due: due.length, sent, failed });
    }
    return json({ code: "bad_request" }, 400);
  }

  const admin = await adminUser(req);
  if (!admin) return json({ code: "unauthorized" }, 401);
  if (b.action === "status") {
    const c = await smtpCfg();
    return json({ smtp_ready: !!c.pass, smtp_ok: c.ok, enabled: c.enabled, host: c.host, user: c.user, admin_email: admin.email });
  }
  if (b.action === "preview" || b.action === "test") {
    const p = await personFor(b.user_id);
    if (!p) return json({ code: "nobody" }, 404);
    // preview/test never carry the customer's real unsubscribe token
    const m = build({ ...p, token: "0".repeat(32) });
    if (b.action === "preview") return json({ to: p.email, subject: m.subject, html: m.html });
    const c = await smtpCfg();
    if (!c.pass) return json({ code: "no_smtp_pass" }, 503);
    const to = admin.email!;
    try { await send(c, to, { ...m, subject: "[टेस्ट] " + m.subject }); }
    catch (e) { await sb.from("lc_mail_log").insert({ email: to, pct: p.pct, status: "failed", kind: "test", error: String((e as Error)?.message || e).slice(0, 300) }); return json({ code: "smtp_failed", error: String((e as Error)?.message || e).slice(0, 200) }, 502); }
    await sb.from("lc_mail_log").insert({ email: to, pct: p.pct, status: "test", kind: "test" });
    await sb.from("lc_mail_cfg").update({ smtp_ok_at: new Date().toISOString() }).eq("id", 1);
    return json({ ok: true, to, about: p.email });
  }
  return json({ code: "bad_request" }, 400);
});
