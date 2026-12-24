// LiveCard login / sign-up codes by Brevo (23 Dec 2026).
// John: "Naye User ko otp nahi jaa rha hai" / "Agar Zoho Se jate the to vo Brevo se bhijwa do, aage ke liye".
// Supabase Auth's own mailer used the old Zoho info@ SMTP (Zoho blocks it for volume), so codes reached nobody.
// Now the code is made by the Auth admin API (generateLink, which sends nothing) and mailed here through Brevo
// from LiveCard <admin@livecard.in>. The page then checks it with the normal supabase verifyOtp, so sessions,
// sign-up data (name, mobile) and the new-user triggers stay exactly as before.
// Supabase Auth's own mail (Zoho) is never used: if this function fails, the page says so and the admin gets an alert
// (first failure in 30 min -> admin app notice; hourly check -> red alert on the setup page).
// Calls (POST, apikey header only, no login):
//   {action:'send', email, data?, redirect?}            login or new account: mail a code (rate-limited)
//   {action:'recover', email, redirect?}                password reset link (silent if the email is unknown)
//   {action:'signup', email, password, data?, redirect?} classic email+password sign-up: confirmation link
//   {action:'health'}  x-lc-key (hourly from the DB): Brevo key/sender + Auth admin API + recent sends -> lc_health 'otp_mail'
//   {action:'quota'}   x-lc-key (every 15 min from the DB): Brevo sends left today -> lc_health 'brevo_quota'
// John 23 Dec 2026: "Jab tak 300 mail daily se upar honge tab tak Paid plan ke payment ho jayegi": the free plan sends 300 a day.
// When fewer than 50 are left the setup page / Admin app show a red alert; when fewer than 30 are left, printer, order and
// reminder mails wait (DB lc_brevo_low) so the last ones stay for login codes, which always go.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const SITE = "https://livecard.in";
const FROM = { email: "admin@livecard.in", name: "LiveCard" };
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

function okRedirect(u: unknown): string {
  const s = String(u || "");
  try { const x = new URL(s); if (x.protocol === "https:" && (x.hostname === "livecard.in" || x.hostname.endsWith(".livecard.in"))) return x.toString(); } catch { /* ignore */ }
  return SITE + "/studio/";
}

async function brevoKey(): Promise<string> {
  const { data } = await sb.rpc("lc_pr_test_key");
  return data ? String(data) : "";
}

async function brevoSend(key: string, to: string, subject: string, html: string, text: string, tag: string): Promise<string> {
  // A login code is asked for by the person right now, so if they once pressed "Unsubscribe" on a LiveCard mail,
  // lift Brevo's block for their address first (otherwise Brevo drops the code silently).
  try { await fetch("https://api.brevo.com/v3/smtp/blockedContacts/" + encodeURIComponent(to), { method: "DELETE", headers: { "api-key": key, accept: "application/json" } }); } catch { /* ignore */ }
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: FROM, to: [{ email: to }], replyTo: FROM, subject, htmlContent: html, textContent: text, tags: [tag] }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error("brevo " + r.status + " " + t.slice(0, 160));
  try { return String(JSON.parse(t).messageId || ""); } catch { return ""; }
}

function shell(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f3f3;font-family:Arial,Helvetica,sans-serif;color:#222">
<div style="max-width:480px;margin:0 auto;padding:24px 16px">
<div style="background:#fff;border-radius:16px;padding:24px;border-top:5px solid #b3121b">
<div style="font-size:20px;font-weight:800;color:#b3121b;margin-bottom:4px">LiveCard</div>
<div style="font-size:13px;color:#777;margin-bottom:18px">डिजिटल विज़िटिंग कार्ड · livecard.in</div>
<div style="font-size:17px;font-weight:700;margin-bottom:10px">${esc(title)}</div>
${body}
<div style="font-size:12px;color:#888;margin-top:22px;line-height:1.5">अगर आपने यह नहीं माँगा था तो इस मेल को छोड़ दें, आपके खाते में कुछ नहीं बदलेगा।<br>If you did not ask for this, ignore this mail.</div>
</div><div style="font-size:11px;color:#999;text-align:center;margin-top:10px">LiveCard · SpyWell InfoTech · livecard.in</div></div></body></html>`;
}

function codeMail(code: string, isNew: boolean) {
  const title = isNew ? "आपका LiveCard खाता बनाने का कोड" : "आपका LiveCard लॉगिन कोड";
  const html = shell(title, `<div style="font-size:15px;line-height:1.6">यह कोड LiveCard पेज पर लिखें:</div>
<div style="font-size:34px;font-weight:800;letter-spacing:8px;background:#fff1f1;color:#b3121b;border-radius:12px;padding:14px 0;text-align:center;margin:14px 0">${esc(code)}</div>
<div style="font-size:13px;color:#555;line-height:1.6">यह कोड 1 घंटे तक चलेगा। किसी को न बताएँ, LiveCard कभी फ़ोन पर कोड नहीं माँगता।<br>Your LiveCard code: <b>${esc(code)}</b> (valid for 1 hour).</div>`);
  const text = `${title}: ${code}\nयह कोड LiveCard पेज पर लिखें। 1 घंटे तक चलेगा। किसी को न बताएँ.\nYour LiveCard code: ${code}\n${SITE}`;
  return { subject: `${code} - ${isNew ? "LiveCard खाता बनाने का कोड" : "LiveCard लॉगिन कोड"}`, html, text };
}

function linkMail(kind: "recover" | "signup", link: string) {
  const title = kind === "recover" ? "LiveCard पासवर्ड बदलें" : "LiveCard खाता पक्का करें";
  const btn = kind === "recover" ? "नया पासवर्ड बनाएँ" : "खाता पक्का करें";
  const html = shell(title, `<div style="font-size:15px;line-height:1.6">नीचे का बटन दबाएँ:</div>
<div style="text-align:center;margin:18px 0"><a href="${esc(link)}" style="display:inline-block;background:#b3121b;color:#fff;text-decoration:none;font-weight:800;border-radius:12px;padding:14px 26px">${btn}</a></div>
<div style="font-size:12px;color:#777;word-break:break-all">बटन न चले तो यह लिंक खोलें: ${esc(link)}</div>`);
  return { subject: title, html, text: `${title}\n${link}\n${SITE}` };
}

function ipOf(req: Request) {
  return (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim().slice(0, 64);
}

// Limits: same email 1 per 45 s and 6 per hour; same IP 15 per hour; whole site 250 per day (Brevo free plan is 300/day, printers need some).
async function limited(email: string, ip: string): Promise<string | null> {
  const now = Date.now(), iso = (ms: number) => new Date(now - ms).toISOString();
  const c = async (col: string, v: string, ms: number) => {
    const { count } = await sb.from("lc_otp_log").select("id", { count: "exact", head: true }).eq(col, v).gte("at", iso(ms)).eq("ok", true);
    return count || 0;
  };
  if (await c("email", email, 45_000)) return "wait";
  if (await c("email", email, 3_600_000) >= 6) return "rate";
  if (ip && await c("ip", ip, 3_600_000) >= 15) return "rate";
  const { count } = await sb.from("lc_otp_log").select("id", { count: "exact", head: true }).gte("at", iso(86_400_000)).eq("ok", true);
  if ((count || 0) >= 250) return "daily";
  return null;
}

const SOFT = /^(rate|wait|daily|bad_email|exists)$/;
async function log(row: Record<string, unknown>) {
  try { await sb.from("lc_otp_log").insert(row); } catch { /* ignore */ }
  if (row.ok || SOFT.test(String(row.err || ""))) return;
  try { // tell the admin at once, once per 30 minutes
    const { data: rs } = await sb.from("lc_otp_log").select("err").eq("ok", false).gte("at", new Date(Date.now() - 30 * 60_000).toISOString()).limit(20);
    if ((rs || []).filter((x: any) => !SOFT.test(String(x.err || ""))).length > 1) return;
    await sb.rpc("lc_notify_admin", { p_kind: "alert", p_title: "⚠️ लॉगिन कोड की मेल नहीं जा पाई", p_body: String(row.err || "").slice(0, 120), p_url: "/studio/setup/" });
  } catch { /* ignore */ }
}

async function existing(email: string): Promise<boolean> {
  const { data } = await sb.rpc("lc_otp_user_exists", { p_email: email });
  return !!data;
}

// Brevo /v3/account: plan[] items with creditsType "sendLimit" carry the sends left (free plan: per day)
async function quota(key: string) {
  try {
    const t0 = Date.now(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
    let a: Response;
    try { a = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": key, accept: "application/json" }, signal: ac.signal }); }
    catch (e) { clearTimeout(tm); await sb.rpc("lc_health_set", { p_k: "brevo_quota", p_ok: false, p_detail: { left: null, error: String(e).slice(0, 120), ms: Date.now() - t0, at: new Date().toISOString() } }); return null; }
    clearTimeout(tm);
    if (!a.ok) { const tx = (await a.text()).slice(0, 160); await sb.rpc("lc_health_set", { p_k: "brevo_quota", p_ok: false, p_detail: { left: null, status: a.status, error: tx, ms: Date.now() - t0, at: new Date().toISOString() } }); return null; }
    const j: any = await a.json();
    const lim = (j.plan || []).filter((p: any) => p.creditsType === "sendLimit" && typeof p.credits === "number");
    const left = lim.length ? Math.min(...lim.map((p: any) => p.credits)) : null;
    const det = { left, plan: (j.plan || []).map((p: any) => p.type).join(","), at: new Date().toISOString() };
    await sb.rpc("lc_health_set", { p_k: "brevo_quota", p_ok: left === null || left >= 50, p_detail: det });
    return det;
  } catch { return null; }
}

async function health() {
  const st: any = { at: new Date().toISOString() };
  const key = await brevoKey();
  st.key = !!key;
  if (key) {
    try {
      const a = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": key, accept: "application/json" } });
      st.valid = a.ok;
      st.quota = await quota(key);
      const s = await fetch("https://api.brevo.com/v3/senders", { headers: { "api-key": key, accept: "application/json" } });
      const sj: any = s.ok ? await s.json() : null;
      const snd = sj && (sj.senders || []).find((x: any) => String(x.email).toLowerCase() === FROM.email);
      st.sender = !!(snd && snd.active);
    } catch (e) { st.valid = false; st.err = String(e).slice(0, 120); }
  }
  try { const { error } = await sb.auth.admin.listUsers({ page: 1, perPage: 1 }); st.admin = !error; } catch { st.admin = false; }
  const since = new Date(Date.now() - 6 * 3_600_000).toISOString();
  const { data: rows } = await sb.from("lc_otp_log").select("ok,err,at").gte("at", since).order("at", { ascending: false }).limit(50);
  const r = rows || [];
  st.sent6h = r.filter((x: any) => x.ok).length;
  st.failed6h = r.filter((x: any) => !x.ok && x.err && !SOFT.test(x.err)).length;
  const lastTwo = r.filter((x: any) => !(x.err && SOFT.test(x.err))).slice(0, 2);
  st.lastFailed = lastTwo.length === 2 && lastTwo.every((x: any) => !x.ok);
  // did Brevo deliver the last codes? (delivered / bounced / blocked per message)
  st.delivery = [];
  if (key) {
    const { data: ms } = await sb.from("lc_otp_log").select("msg_id,at").eq("ok", true).not("msg_id", "is", null).gte("at", new Date(Date.now() - 24 * 3_600_000).toISOString()).lte("at", new Date(Date.now() - 2 * 60_000).toISOString()).order("at", { ascending: false }).limit(3);
    for (const m of ms || []) {
      try {
        const e = await fetch("https://api.brevo.com/v3/smtp/statistics/events?limit=20&messageId=" + encodeURIComponent(String(m.msg_id)), { headers: { "api-key": key, accept: "application/json" } });
        const ej: any = e.ok ? await e.json() : null;
        const evs = ((ej && ej.events) || []).map((x: any) => String(x.event));
        st.delivery.push({ at: m.at, ev: evs });
      } catch { /* ignore */ }
    }
  }
  const badEv = (d: any) => d.ev.some((x: string) => /bounce|blocked|invalid|error|spam/i.test(x)) && !d.ev.some((x: string) => /delivered|opened|click/i.test(x));
  st.badDelivery = st.delivery.length >= 2 && st.delivery.slice(0, 2).every(badEv);
  const ok = st.key && st.valid === true && st.sender === true && st.admin === true && !st.lastFailed && !st.badDelivery;
  await sb.rpc("lc_health_set", { p_k: "otp_mail", p_ok: ok, p_detail: st });
  return { ok: true, healthy: ok, st };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const action = String(b.action || "send");
  try {
    if (action === "health") {
      const { data: c } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
      if (!c || !req.headers.get("x-lc-key") || c.fn_key !== req.headers.get("x-lc-key")) return json({ error: "denied" }, 403);
      return json(await health());
    }
    if (action === "quota") {
      const { data: c } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
      if (!c || !req.headers.get("x-lc-key") || c.fn_key !== req.headers.get("x-lc-key")) return json({ error: "denied" }, 403);
      const k = await brevoKey();
      return json({ ok: true, quota: k ? await quota(k) : null });
    }
    const email = String(b.email || "").trim().toLowerCase();
    const ip = ipOf(req);
    if (!EMAIL_RE.test(email) || email.endsWith("@mobile.livecard.in")) { await log({ email: email.slice(0, 200), ip, kind: action, ok: false, err: "bad_email" }); return json({ ok: false, code: "bad_email" }, 400); }
    const lim = await limited(email, ip);
    if (lim) { await log({ email, ip, kind: action, ok: false, err: lim }); return json({ ok: false, code: lim }, 429); }
    const key = await brevoKey();
    if (!key) { await log({ email, ip, kind: action, ok: false, err: "nokey" }); return json({ ok: false, code: "fallback" }, 503); }
    const redirectTo = okRedirect(b.redirect);

    if (action === "send") {
      const data: Record<string, string> = {};
      if (b.data && typeof b.data === "object") for (const k of ["app", "full_name", "phone"]) if (b.data[k]) data[k] = String(b.data[k]).slice(0, 80);
      if (!data.app) data.app = "studio";
      const isNew = !(await existing(email));
      const { data: g, error } = await sb.auth.admin.generateLink({ type: "magiclink", email, options: { data, redirectTo } });
      const code = g && (g as any).properties && (g as any).properties.email_otp;
      if (error || !code) { await log({ email, ip, kind: "send", ok: false, err: "gen: " + String(error?.message || "no code").slice(0, 150) }); return json({ ok: false, code: "fallback" }, 502); }
      const m = codeMail(String(code), isNew);
      let mid = "";
      try { mid = await brevoSend(key, email, m.subject, m.html, m.text, isNew ? "signup-code" : "login-code"); }
      catch (e) { await log({ email, ip, kind: "send", ok: false, err: String(e).slice(0, 180) }); return json({ ok: false, code: "fallback" }, 502); }
      await log({ email, ip, kind: isNew ? "signup" : "login", ok: true, msg_id: mid });
      await quota(key);
      return json({ ok: true, isNew });
    }

    if (action === "recover") {
      const { data: g, error } = await sb.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } });
      const link = g && (g as any).properties && (g as any).properties.action_link;
      if (error || !link) { await log({ email, ip, kind: "recover", ok: false, err: "gen: " + String(error?.message || "no link").slice(0, 150) }); return json({ ok: true }); } // unknown email: say nothing
      const m = linkMail("recover", String(link));
      try { await brevoSend(key, email, m.subject, m.html, m.text, "recover"); }
      catch (e) { await log({ email, ip, kind: "recover", ok: false, err: String(e).slice(0, 180) }); return json({ ok: false, code: "fallback" }, 502); }
      await log({ email, ip, kind: "recover", ok: true });
      return json({ ok: true });
    }

    if (action === "signup") {
      const password = String(b.password || "");
      if (password.length < 6 || password.length > 72) return json({ ok: false, code: "weak" }, 400);
      if (await existing(email)) { await log({ email, ip, kind: "signup", ok: false, err: "exists" }); return json({ ok: false, code: "exists" }, 409); }
      const data: Record<string, string> = {};
      if (b.data && typeof b.data === "object") for (const k of ["app", "full_name", "phone"]) if (b.data[k]) data[k] = String(b.data[k]).slice(0, 80);
      if (!data.app) data.app = "studio";
      const { data: g, error } = await sb.auth.admin.generateLink({ type: "signup", email, password, options: { data, redirectTo } });
      const link = g && (g as any).properties && (g as any).properties.action_link;
      if (error || !link) { await log({ email, ip, kind: "signup", ok: false, err: "gen: " + String(error?.message || "no link").slice(0, 150) }); return json({ ok: false, code: "fallback" }, 502); }
      const m = linkMail("signup", String(link));
      try { await brevoSend(key, email, m.subject, m.html, m.text, "signup-link"); }
      catch (e) { await log({ email, ip, kind: "signup", ok: false, err: String(e).slice(0, 180) }); return json({ ok: false, code: "mail" }, 502); }
      await log({ email, ip, kind: "signup", ok: true });
      return json({ ok: true });
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    console.log("lc-otp", String(e));
    await log({ email: String(b.email || "").slice(0, 200), kind: action, ok: false, err: "crash: " + String(e).slice(0, 160) });
    return json({ ok: false, code: "fallback" }, 500);
  }
});
