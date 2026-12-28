// LiveCard WhatsApp Business (Cloud API), 28 Dec 2026.
// John: "WhatsApp api?" -> login codes + order updates on WhatsApp first -> "हाँ, ऐसे बनाओ". No daily posts, no promo messages.
// Same Meta app as the social auto-post (lc-social); John adds the WhatsApp product, a separate number and a permanent token
// on the "आपसे चाहिए" page (livecard.in/studio/setup/#wa). OFF until then; 'test' mode sends only to admin accounts' mobiles.
// Calls (POST JSON unless said):
//   {action:'otp_send', phone}            public: 6-digit login code by WhatsApp template lc_login_code (rate limited)
//   {action:'otp_verify', phone, code}    public: right code -> {email, otp} for supabase verifyOtp(type 'email'), or {pick:[...], ticket}
//   {action:'otp_pick', ticket, i}        public: one of several accounts on that number
//   {action:'run'}                        x-lc-key (DB trigger / cron): send queued order + card messages (lc_wa_msgs)
//   {action:'admin', op}                  Authorization (admin login): info | templates | submit | test {phone,tpl}
//   GET/POST /lc-wa/hook                   Meta webhook (verify token; X-Hub-Signature-256 with the Meta app secret)
import { createClient } from "jsr:@supabase/supabase-js@2";

const G = "https://graph.facebook.com/v24.0";
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(secret: string, msg: Uint8Array<ArrayBuffer>) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, msg));
}
function same(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const rnd = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)).buffer);
function code6() { const a = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000; return String(a).padStart(6, "0"); }
function norm(p: unknown): string | null {
  const d = String(p ?? "").replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(d) && !/^(\d)\1{9}$/.test(d) ? "91" + d : null;
}
function ipOf(req: Request) {
  return (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim().slice(0, 64);
}
const mask = (e: string) => {
  const [u, d] = String(e).split("@");
  if (d === "mobile.livecard.in") return "मोबाइल नंबर वाला खाता";
  return (u.length <= 2 ? u[0] + "*" : u.slice(0, 2) + "*".repeat(Math.min(6, u.length - 2))) + "@" + d;
};

type Cfg = { mode: string; otp: string; orders: string; phone_id: string | null; waba_id: string | null; verify: string; token: string | null;
  app_secret: string | null; fn_key: string | null; otp_daily: number; test_phones: string[] };
async function cfg(): Promise<Cfg> {
  const { data, error } = await sb.rpc("lc_wa_cfg");
  if (error || !data) throw new Error("cfg " + (error?.message || ""));
  return data as Cfg;
}
const ready = (c: Cfg) => !!(c.phone_id && c.token);

// ---------- templates (John submits them with one button; texts written for him) ----------
const FOOT = "LiveCard · SpyWell InfoTech";
const BTN_ORDERS = [{ type: "URL", text: "ऑर्डर देखें", url: "https://livecard.in/store/" }];
export const TEMPLATES: Record<string, any> = {
  lc_login_code: { category: "AUTHENTICATION", langs: ["hi", "en_US"], components: [
    { type: "BODY", add_security_recommendation: true },
    { type: "FOOTER", code_expiration_minutes: 10 },
    { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "कोड कॉपी करें" }] }] },
  lc_order_paid: { category: "UTILITY", params: 3, body: "नमस्ते {{1}}, आपका LiveCard ऑर्डर {{2}} पक्का हो गया है और ₹{{3}} का भुगतान मिल गया है। कार्ड तैयार होते ही आपके पते पर भेजा जाएगा, हर कदम की जानकारी यहीं मिलेगी।",
    example: ["राहुल", "LCO-4V95HM", "899"], buttons: BTN_ORDERS },
  lc_order_printing: { category: "UTILITY", params: 2, body: "नमस्ते {{1}}, आपके LiveCard ऑर्डर {{2}} का कार्ड अब प्रिंट हो रहा है। भेजते समय कूरियर और ट्रैकिंग नंबर यहीं भेजेंगे।",
    example: ["राहुल", "LCO-4V95HM"], buttons: BTN_ORDERS },
  lc_order_shipped: { category: "UTILITY", params: 4, body: "नमस्ते {{1}}, आपका LiveCard ऑर्डर {{2}} भेज दिया गया है। कूरियर: {{3}}, ट्रैकिंग नंबर: {{4}}। कुछ दिनों में यह आपके पते पर पहुँच जाएगा।",
    example: ["राहुल", "LCO-4V95HM", "DTDC", "D12345678"], buttons: BTN_ORDERS },
  lc_order_delivered: { category: "UTILITY", params: 2, body: "नमस्ते {{1}}, आपका LiveCard ऑर्डर {{2}} पहुँच गया है। कार्ड का QR फ़ोन से स्कैन करके देख लें कि आपका डिजिटल कार्ड खुल रहा है। कोई दिक्कत हो तो इसी नंबर पर लिखें।",
    example: ["राहुल", "LCO-4V95HM"], buttons: BTN_ORDERS },
  lc_order_cancelled: { category: "UTILITY", params: 2, body: "नमस्ते {{1}}, आपका LiveCard ऑर्डर {{2}} रद्द कर दिया गया है। भुगतान वापसी के बारे में हमारी टीम आपसे संपर्क करेगी। कोई सवाल हो तो इसी नंबर पर लिखें।",
    example: ["राहुल", "LCO-4V95HM"], buttons: BTN_ORDERS },
  lc_card_active: { category: "UTILITY", params: 1, body: "नमस्ते {{1}}, आपका LiveCard कार्ड चालू हो गया है। अपना डिजिटल कार्ड बनाने या बदलने के लिए LiveCard ऐप या livecard.in पर इसी मोबाइल नंबर से लॉगिन करें।",
    example: ["राहुल"], buttons: [{ type: "URL", text: "कार्ड बनाएँ", url: "https://livecard.in/studio/" }] },
};
export function tplPayload(name: string, lang: string) {
  const t = TEMPLATES[name];
  if (t.category === "AUTHENTICATION") return { name, language: lang, category: t.category, components: t.components };
  const comps: any[] = [{ type: "BODY", text: t.body, example: { body_text: [t.example] } }, { type: "FOOTER", text: FOOT }];
  if (t.buttons) comps.push({ type: "BUTTONS", buttons: t.buttons });
  return { name, language: "hi", category: t.category, components: comps };
}

async function graph(c: Cfg, path: string, init: RequestInit = {}) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000);
  try {
    const r = await fetch(G + path, { ...init, signal: ac.signal, headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json", ...(init.headers || {}) } });
    let j: any = {}; try { j = await r.json(); } catch { /* */ }
    return { ok: r.ok, status: r.status, j };
  } catch (e) { return { ok: false, status: 0, j: { error: { message: String(e).slice(0, 120) } } }; }
  finally { clearTimeout(tm); }
}

// send a template; returns wamid or throws {code,msg,retry}
export function buildMsg(to: string, tpl: string, params: string[], lang: string) {
  const t = TEMPLATES[tpl];
  const comps: any[] = [];
  if (t.category === "AUTHENTICATION") {
    comps.push({ type: "body", parameters: [{ type: "text", text: params[0] }] });
    comps.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: params[0] }] });
  } else if (params.length) comps.push({ type: "body", parameters: params.map((p) => ({ type: "text", text: String(p).slice(0, 60) })) });
  return { messaging_product: "whatsapp", recipient_type: "individual", to, type: "template", template: { name: tpl, language: { code: lang }, components: comps } };
}
async function send(c: Cfg, to: string, tpl: string, params: string[]) {
  const st = await tplState();
  const lang = tpl === "lc_login_code" ? (st["lc_login_code:hi"] === "APPROVED" ? "hi" : "en_US") : "hi";
  const r = await graph(c, `/${c.phone_id}/messages`, { method: "POST", body: JSON.stringify(buildMsg(to, tpl, params, lang)) });
  const id = r.j?.messages?.[0]?.id;
  if (r.ok && id) return String(id);
  const e = r.j?.error || {};
  const codeN = Number(e.code || 0);
  // 131026 not on WhatsApp / undeliverable, 131047 window, 132xxx template problems, 131051 type: not worth retrying
  const retry = r.status === 0 || r.status >= 500 || codeN === 130429 || codeN === 131056 || codeN === 80007 || codeN === 4;
  throw { code: codeN || r.status, msg: String(e.error_user_msg || e.message || "send failed").slice(0, 160), retry };
}
async function tplState(): Promise<Record<string, string>> {
  const { data } = await sb.from("studio_settings").select("v").eq("k", "wa_tpl").maybeSingle();
  try { return JSON.parse(data?.v || "{}"); } catch { return {}; }
}

// ---------- login code ----------
async function limits(phone: string, ip: string, daily: number): Promise<string | null> {
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  const cnt = async (col: string, v: string, ms: number) => {
    const { count } = await sb.from("lc_wa_otp").select("id", { count: "exact", head: true }).eq(col, v).gte("created_at", ago(ms));
    return count || 0;
  };
  if (await cnt("phone", phone, 60_000)) return "wait";
  if (await cnt("phone", phone, 3_600_000) >= 5) return "rate";
  if (await cnt("phone", phone, 86_400_000) >= 10) return "rate";
  if (ip && await cnt("ip", ip, 3_600_000) >= 10) return "rate";
  const { count } = await sb.from("lc_wa_otp").select("id", { count: "exact", head: true }).gte("created_at", ago(86_400_000));
  if ((count || 0) >= daily) return "daily";
  return null;
}
async function accounts(phone: string) {
  const { data } = await sb.rpc("lc_wa_accounts", { p10: phone.slice(-10) });
  return (data || []) as { id: string; email: string; name: string; lc: string | null }[];
}
async function loginFor(email: string, phone: string) {
  const { data: g, error } = await sb.auth.admin.generateLink({ type: "magiclink", email, options: { data: { phone: phone.slice(-10), app: "studio" } } });
  const otp = (g as any)?.properties?.email_otp;
  if (error || !otp) throw new Error("gen " + String(error?.message || "no code"));
  return { ok: true, email, otp: String(otp) };
}
async function alertAdmin(title: string, body: string) {
  try { await sb.rpc("lc_notify_admin", { p_kind: "alert", p_title: title, p_body: body.slice(0, 140), p_url: "/studio/setup/#wa" }); } catch { /* */ }
}

async function otpSend(c: Cfg, b: any, ip: string) {
  const phone = norm(b.phone);
  if (!phone) return json({ ok: false, code: "bad_phone" }, 400);
  const st = await tplState();
  const tplOk = st["lc_login_code:hi"] === "APPROVED" || st["lc_login_code:en_US"] === "APPROVED";
  if (!ready(c) || c.mode === "off" || c.otp !== "on" || !tplOk) return json({ ok: false, code: "off" }, 503);
  if (c.mode === "test" && !(c.test_phones || []).includes(phone)) return json({ ok: false, code: "off" }, 503);
  const lim = await limits(phone, ip, c.otp_daily || 300);
  if (lim) return json({ ok: false, code: lim }, 429);
  const code = code6();
  const pepper = String(c.fn_key || "lc");
  const { data: row, error } = await sb.from("lc_wa_otp").insert({ phone, code_h: await sha(pepper + "|" + phone + "|" + code), exp: new Date(Date.now() + 10 * 60_000).toISOString(), ip })
    .select("id").single();
  if (error || !row) return json({ ok: false, code: "fail" }, 500);
  const isNew = (await accounts(phone)).length === 0;
  try {
    const wamid = await send(c, phone, "lc_login_code", [code]);
    await sb.from("lc_wa_msgs").insert({ kind: "otp", phone, tpl: "lc_login_code", status: "sent", wamid, cat: "authentication", sent_at: new Date().toISOString() });
    return json({ ok: true, isNew });
  } catch (e: any) {
    await sb.from("lc_wa_otp").update({ ok: false, used_at: new Date().toISOString() }).eq("id", row.id);
    await sb.from("lc_wa_msgs").insert({ kind: "otp", phone, tpl: "lc_login_code", status: "failed", err: `${e?.code || ""} ${e?.msg || e}`.slice(0, 200) });
    const { count } = await sb.from("lc_wa_msgs").select("id", { count: "exact", head: true }).eq("kind", "otp").eq("status", "failed").gte("at", new Date(Date.now() - 30 * 60_000).toISOString());
    if ((count || 0) <= 1) await alertAdmin("⚠️ WhatsApp लॉगिन कोड नहीं गया", `${e?.code || ""} ${e?.msg || ""}`);
    return json({ ok: false, code: Number(e?.code) === 131026 ? "not_wa" : "fail" }, 502);
  }
}

async function otpVerify(c: Cfg, b: any) {
  const phone = norm(b.phone), code = String(b.code || "").replace(/\D/g, "");
  if (!phone || code.length !== 6) return json({ ok: false, code: "wrong" }, 400);
  const { data: row } = await sb.from("lc_wa_otp").select("*").eq("phone", phone).eq("ok", true).is("used_at", null)
    .gte("exp", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row || row.tries >= 5) return json({ ok: false, code: "expired" }, 400);
  const pepper = String(c.fn_key || "lc");
  if (!same(await sha(pepper + "|" + phone + "|" + code), row.code_h)) {
    await sb.from("lc_wa_otp").update({ tries: row.tries + 1 }).eq("id", row.id);
    return json({ ok: false, code: row.tries + 1 >= 5 ? "expired" : "wrong" }, 400);
  }
  const acc = await accounts(phone);
  if (acc.length <= 1) {
    await sb.from("lc_wa_otp").update({ used_at: new Date().toISOString() }).eq("id", row.id);
    const email = acc.length ? acc[0].email : phone.slice(-10) + "@mobile.livecard.in";
    return json({ ...(await loginFor(email, phone)), isNew: !acc.length });
  }
  const ticket = rnd(24);
  await sb.from("lc_wa_otp").update({ used_at: new Date().toISOString(), ticket_h: await sha(ticket), ticket_exp: new Date(Date.now() + 10 * 60_000).toISOString(), users: acc.map((a) => a.id) }).eq("id", row.id);
  return json({ ok: true, ticket, pick: acc.map((a, i) => ({ i, name: a.name || "", lc: a.lc || "", email: mask(a.email) })) });
}

async function otpPick(b: any) {
  const t = String(b.ticket || ""), i = Number(b.i);
  if (!/^[0-9a-f]{48}$/.test(t) || !Number.isInteger(i)) return json({ ok: false, code: "expired" }, 400);
  const { data: row } = await sb.from("lc_wa_otp").select("*").eq("ticket_h", await sha(t)).gte("ticket_exp", new Date().toISOString()).maybeSingle();
  if (!row || !row.users || !row.users[i]) return json({ ok: false, code: "expired" }, 400);
  await sb.from("lc_wa_otp").update({ ticket_h: null, ticket_exp: null }).eq("id", row.id);
  const { data: u } = await sb.auth.admin.getUserById(row.users[i]);
  const email = u?.user?.email;
  if (!email) return json({ ok: false, code: "expired" }, 400);
  return json(await loginFor(email, row.phone));
}

// ---------- queued order / card messages ----------
async function run(c: Cfg) {
  if (!ready(c) || c.mode === "off") return { ok: true, sent: 0, off: true };
  const { data: q } = await sb.from("lc_wa_msgs").select("*").eq("status", "queued").lte("tries", 4).order("at").limit(40);
  let sent = 0, failed = 0;
  for (const m of q || []) {
    // claim the row so two runs never send it twice
    const { data: cl } = await sb.from("lc_wa_msgs").update({ tries: m.tries + 1, upd_at: new Date().toISOString() }).eq("id", m.id).eq("status", "queued").eq("tries", m.tries).select("id");
    if (!cl || !cl.length) continue;
    const { data: ok } = await sb.rpc("lc_wa_allowed", { p_phone: m.phone, p_kind: m.kind });
    if (ok !== true) { await sb.from("lc_wa_msgs").update({ status: "skipped", err: "not allowed now" }).eq("id", m.id); continue; }
    try {
      const wamid = await send(c, m.phone, m.tpl, (m.params || []).map(String));
      await sb.from("lc_wa_msgs").update({ status: "sent", wamid, cat: "utility", sent_at: new Date().toISOString(), err: null }).eq("id", m.id);
      sent++;
    } catch (e: any) {
      const last = !e?.retry || m.tries + 1 >= 5;
      await sb.from("lc_wa_msgs").update({ status: last ? "failed" : "queued", err: `${e?.code || ""} ${e?.msg || e}`.slice(0, 200) }).eq("id", m.id);
      if (last) failed++;
    }
  }
  if (failed) {
    const { count } = await sb.from("lc_wa_msgs").select("id", { count: "exact", head: true }).neq("kind", "otp").eq("status", "failed").gte("at", new Date(Date.now() - 60 * 60_000).toISOString());
    if ((count || 0) === failed) await alertAdmin("⚠️ WhatsApp ऑर्डर मैसेज नहीं गया", `${failed} मैसेज नहीं गए, आपसे चाहिए पेज पर कारण देखें`);
  }
  return { ok: true, sent, failed };
}

// ---------- admin ----------
// two-step verification PIN for the WhatsApp number: made from the server key, so it never has to be stored anywhere
async function pinOf(c: Cfg) {
  const h = await hmac(String(c.fn_key || "lc"), enc.encode("lc-wa-pin") as Uint8Array<ArrayBuffer>);
  const n = parseInt(h.slice(0, 8), 16) % 1_000_000;
  return String(n).padStart(6, "0");
}
async function syncTemplates(c: Cfg) {
  if (!c.waba_id || !c.token) return { error: "no_waba" };
  const r = await graph(c, `/${c.waba_id}/message_templates?fields=name,status,language,category,rejected_reason&limit=200`);
  if (!r.ok) return { error: "graph", msg: r.j?.error?.message || String(r.status) };
  const st: Record<string, string> = {};
  for (const t of r.j.data || []) if (TEMPLATES[t.name]) st[t.name + ":" + t.language] = t.status + (t.status === "REJECTED" && t.rejected_reason && t.rejected_reason !== "NONE" ? " (" + t.rejected_reason + ")" : "");
  await sb.rpc("lc_wa_note", { p_k: "wa_tpl", p_v: JSON.stringify(st) });
  await sb.rpc("lc_wa_note", { p_k: "wa_tpl_at", p_v: new Date().toISOString() });
  const login = st["lc_login_code:hi"] === "APPROVED" || st["lc_login_code:en_US"] === "APPROVED" ? "APPROVED" : "";
  await sb.rpc("lc_wa_note", { p_k: "wa_tpl_login", p_v: login });
  return { ok: true, tpl: st };
}
async function phoneInfo(c: Cfg) {
  if (!c.phone_id || !c.token) return { error: "no_phone" };
  const r = await graph(c, `/${c.phone_id}?fields=display_phone_number,verified_name,quality_rating,code_verification_status,name_status,messaging_limit_tier,platform_type`);
  const info = r.ok ? r.j : { error: r.j?.error?.message || String(r.status) };
  await sb.rpc("lc_wa_note", { p_k: "wa_phone_info", p_v: JSON.stringify({ ...info, at: new Date().toISOString() }) });
  return info;
}
async function admin(req: Request, c: Cfg, b: any) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "login" }, 401);
  const us = createClient(URL_SB, ANON || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: isA } = await us.rpc("studio_is_admin");
  if (isA !== true) return json({ error: "denied" }, 403);
  const op = String(b.op || "info");
  if (op === "pin") return json({ ok: true, pin: await pinOf(c) });
  if (op === "info") {
    let p: any = await phoneInfo(c);
    // a number added in the Meta dashboard must also be registered for the Cloud API (else every send fails with 133010)
    let reg: any = null;
    if (p && !p.error && p.platform_type && p.platform_type !== "CLOUD_API" && p.code_verification_status === "VERIFIED") {
      const r = await graph(c, `/${c.phone_id}/register`, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", pin: await pinOf(c) }) });
      reg = r.ok ? true : String(r.j?.error?.error_user_msg || r.j?.error?.message || r.status).slice(0, 160);
      p = await phoneInfo(c);
    }
    const t = await syncTemplates(c);
    // subscribe the app to this WhatsApp account so the webhook gets delivery receipts (safe to repeat)
    let sub: any = null;
    if (c.waba_id && c.token) { const s = await graph(c, `/${c.waba_id}/subscribed_apps`, { method: "POST" }); sub = s.ok ? true : (s.j?.error?.message || s.status); }
    return json({ ok: true, phone: p, tpl: t, sub, reg });
  }
  if (op === "submit") {
    if (!c.waba_id || !c.token) return json({ error: "no_waba" }, 400);
    const cur = await syncTemplates(c);
    const have = (cur as any).tpl || {};
    const out: Record<string, string> = {};
    for (const name of Object.keys(TEMPLATES)) {
      const langs = TEMPLATES[name].langs || ["hi"];
      for (const lang of langs) {
        const k = name + ":" + lang;
        if (have[k]) { out[k] = have[k]; continue; } // rejected ones keep their name; texts are changed in code, not re-sent as is
        const r = await graph(c, `/${c.waba_id}/message_templates`, { method: "POST", body: JSON.stringify(tplPayload(name, lang)) });
        out[k] = r.ok ? (r.j.status || "PENDING") : "ERROR: " + String(r.j?.error?.error_user_msg || r.j?.error?.message || r.status).slice(0, 140);
      }
    }
    await syncTemplates(c);
    return json({ ok: true, out });
  }
  if (op === "test") {
    const phone = norm(b.phone), tpl = String(b.tpl || "lc_order_paid");
    if (!phone || !TEMPLATES[tpl] || tpl === "lc_login_code") return json({ error: "bad" }, 400);
    if (!(c.test_phones || []).includes(phone)) return json({ error: "not_test_number" }, 400);
    if (!ready(c)) return json({ error: "not_ready" }, 400);
    try {
      const wamid = await send(c, phone, tpl, TEMPLATES[tpl].example);
      await sb.from("lc_wa_msgs").insert({ kind: "test", phone, tpl, params: TEMPLATES[tpl].example, status: "sent", wamid, cat: "utility", sent_at: new Date().toISOString() });
      return json({ ok: true });
    } catch (e: any) {
      await sb.from("lc_wa_msgs").insert({ kind: "test", phone, tpl, status: "failed", err: `${e?.code || ""} ${e?.msg || e}`.slice(0, 200) });
      return json({ ok: false, error: `${e?.code || ""} ${e?.msg || e}` });
    }
  }
  return json({ error: "op" }, 400);
}

// ---------- Meta webhook ----------
const STOP = /^\s*(stop|unsubscribe|band|bandh|बंद|रोको|रोकें|मत भेजो)\s*[.!]*\s*$/i;
const START = /^\s*(start|shuru|चालू|शुरू)\s*$/i;
async function hook(req: Request, c: Cfg) {
  const raw = new Uint8Array(await req.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  const sig = (req.headers.get("x-hub-signature-256") || "").replace(/^sha256=/, "");
  if (!c.app_secret || !same(await hmac(c.app_secret, raw), sig)) return new Response("bad signature", { status: 403 });
  let b: any = {}; try { b = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response("ok"); }
  await sb.rpc("lc_wa_note", { p_k: "wa_hook_at", p_v: new Date().toISOString() });
  for (const en of b.entry || []) for (const ch of en.changes || []) {
    const v = ch.value || {};
    for (const s of v.statuses || []) {
      const stt = String(s.status || "");
      if (!["sent", "delivered", "read", "failed"].includes(stt)) continue;
      const err = stt === "failed" ? `${s.errors?.[0]?.code || ""} ${s.errors?.[0]?.title || s.errors?.[0]?.message || ""}`.slice(0, 200) : null;
      const rank: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };
      const { data: m } = await sb.from("lc_wa_msgs").select("id,status").eq("wamid", String(s.id)).maybeSingle();
      if (m && (rank[stt] || 0) > (rank[m.status] || 0)) await sb.from("lc_wa_msgs").update({ status: stt, err: err ?? undefined, upd_at: new Date().toISOString() }).eq("id", m.id);
    }
    const names: Record<string, string> = {};
    for (const ct of v.contacts || []) names[String(ct.wa_id)] = String(ct.profile?.name || "");
    for (const msg of v.messages || []) {
      const from = norm(msg.from) || String(msg.from || "").slice(0, 20);
      const body = String(msg.text?.body || msg.button?.text || msg.interactive?.button_reply?.title || ("[" + (msg.type || "msg") + "]")).slice(0, 1000);
      const { error } = await sb.from("lc_wa_inbox").insert({ phone: from, name: names[String(msg.from)] || null, body, wamid: String(msg.id || "") || null });
      if (error) continue; // duplicate delivery
      if (STOP.test(body)) await sb.from("lc_wa_optout").upsert({ phone: from, why: body.slice(0, 40) });
      else if (START.test(body)) await sb.from("lc_wa_optout").delete().eq("phone", from);
      try { await sb.rpc("lc_notify_admin", { p_kind: "order", p_title: "💬 WhatsApp पर ग्राहक का मैसेज", p_body: `${names[String(msg.from)] || "ग्राहक"} (…${from.slice(-4)}): ${body}`.slice(0, 140), p_url: "/studio/setup/#wa" }); } catch { /* */ }
    }
  }
  return new Response("ok");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const u = new URL(req.url);
  try {
    if (u.pathname.endsWith("/hook")) {
      const c = await cfg();
      if (req.method === "GET") {
        const ok = u.searchParams.get("hub.mode") === "subscribe" && same(u.searchParams.get("hub.verify_token") || "", c.verify || "");
        return ok ? new Response(u.searchParams.get("hub.challenge") || "", { status: 200 }) : new Response("forbidden", { status: 403 });
      }
      if (req.method === "POST") return await hook(req, c);
      return new Response("method", { status: 405 });
    }
    if (req.method === "GET") return json({ ok: true, fn: "lc-wa" });
    if (req.method !== "POST") return json({ error: "method" }, 405);
    let b: any = {}; try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
    const action = String(b.action || "");
    const c = await cfg();
    if (action === "otp_send") return await otpSend(c, b, ipOf(req));
    if (action === "otp_verify") return await otpVerify(c, b);
    if (action === "otp_pick") return await otpPick(b);
    if (action === "run") {
      if (!c.fn_key || !same(String(c.fn_key), req.headers.get("x-lc-key") || "")) return json({ error: "forbidden" }, 403);
      return json(await run(c));
    }
    if (action === "admin") return await admin(req, c, b);
    return json({ error: "action" }, 400);
  } catch (e) {
    console.log("lc-wa", String(e));
    return json({ ok: false, code: "fail" }, 500);
  }
});
