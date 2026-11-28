// LiveCard: mobile OTP for trial eligibility. SMS via MSG91 (secrets MSG91_AUTH_KEY, MSG91_TEMPLATE_ID).
// Actions (user access token required): status, send {phone}, verify {phone, code}.
import { createClient } from "jsr:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = new TextEncoder();
async function sha(s: string) { const b = await crypto.subtle.digest("SHA-256", enc.encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
const norm = (v: unknown) => { let d = String(v ?? "").replace(/\D/g, ""); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); if (d.length === 11 && d.startsWith("0")) d = d.slice(1); return /^[6-9]\d{9}$/.test(d) ? d : ""; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  const key = Deno.env.get("MSG91_AUTH_KEY"), tpl = Deno.env.get("MSG91_TEMPLATE_ID"), pepper = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const ready = !!(key && tpl);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: au } = await sb.auth.getUser(token);
  const user = au?.user;
  if (!user) return json({ code: "unauthorized" }, 401);
  let b: Record<string, any> = {};
  try { b = await req.json(); } catch { return json({ code: "bad_request" }, 400); }
  if (b.action === "status") return json({ ready });
  if (!ready) return json({ code: "not_configured" }, 503);
  const phone = norm(b.phone);
  if (!phone) return json({ code: "bad_phone" }, 400);

  if (b.action === "send") {
    const { data: other } = await sb.from("studio_phone_verify").select("user_id").eq("phone", phone).maybeSingle();
    if (other && other.user_id !== user.id) return json({ code: "phone_used" }, 409);
    const since15 = new Date(Date.now() - 15 * 60000).toISOString(), since24 = new Date(Date.now() - 86400000).toISOString();
    const { count: c1 } = await sb.from("studio_otp_codes").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since15);
    const { count: c2 } = await sb.from("studio_otp_codes").select("id", { count: "exact", head: true }).eq("phone", phone).gte("created_at", since24);
    if ((c1 || 0) >= 3 || (c2 || 0) >= 8) return json({ code: "too_many" }, 429);
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const r = await fetch(`https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(tpl!)}&mobile=91${phone}&otp=${code}&otp_expiry=10`, { method: "POST", headers: { authkey: key!, "Content-Type": "application/json" }, body: "{}" });
    if (!r.ok) return json({ code: "sms_failed" }, 502);
    await sb.from("studio_otp_codes").insert({ user_id: user.id, phone, code_hash: await sha(pepper + phone + code), expires_at: new Date(Date.now() + 10 * 60000).toISOString() });
    return json({ ok: true });
  }

  if (b.action === "verify") {
    const code = String(b.code ?? "").replace(/\D/g, "").slice(0, 6);
    const { data: row } = await sb.from("studio_otp_codes").select("id,code_hash,expires_at,attempts,used").eq("user_id", user.id).eq("phone", phone).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!row || row.used || new Date(row.expires_at) < new Date()) return json({ code: "expired" }, 400);
    if (row.attempts >= 5) return json({ code: "too_many" }, 429);
    if (row.code_hash !== await sha(pepper + phone + code)) { await sb.from("studio_otp_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id); return json({ code: "wrong" }, 400); }
    await sb.from("studio_otp_codes").update({ used: true }).eq("id", row.id);
    const up = await sb.from("studio_phone_verify").upsert({ user_id: user.id, phone, verified_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (up.error) return json({ code: "phone_used" }, 409);
    return json({ ok: true });
  }
  return json({ code: "bad_request" }, 400);
});
