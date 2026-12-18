// LiveCard store: pay a placed store order with Razorpay (18 Dec 2026).
// Keys are pasted by the admin on /studio/razorpay/ and kept in Supabase Vault (read here via lc_rzp_creds, service role only).
// Only stores owned by an admin (LiveCard's own) take Razorpay. Amount always comes from the saved order, never from the browser.
// Actions (no login, buyer is a guest): create {slug, order, mobile} -> Razorpay order; verify {order_id, payment_id, signature}.
// Webhook: Razorpay POST with x-razorpay-signature (events payment.captured, order.paid), checked with the webhook secret.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-razorpay-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(secret: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
function same(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function creds(): Promise<{ key_id: string; secret: string; webhook: string; enabled: boolean }> {
  const { data } = await sb.rpc("lc_rzp_creds");
  const d = (data || {}) as any;
  // keys saved on the admin page win; otherwise use the Razorpay keys livecard.in already uses (studio-pay / card-pay secrets)
  const vault = !!(d.key_id && d.secret);
  return {
    key_id: vault ? d.key_id : (Deno.env.get("RAZORPAY_KEY_ID") || ""),
    secret: vault ? d.secret : (Deno.env.get("RAZORPAY_KEY_SECRET") || ""),
    webhook: d.webhook || Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "",
    enabled: d.enabled !== false,
  };
}

// mark paid exactly once; amount (paise) must match the saved order total
async function markPaid(rzpOrder: string, payId: string, paise: number | null): Promise<boolean> {
  const { data: o } = await sb.from("studio_store_orders").select("id,total,paid_at").eq("rzp_order_id", rzpOrder).maybeSingle();
  if (!o) return false;
  if (o.paid_at) return true;
  if (paise !== null && paise !== o.total * 100) return false;
  const u = await sb.from("studio_store_orders").update({ paid_at: new Date().toISOString(), rzp_payment_id: payId, pay: "rzp" })
    .eq("id", o.id).is("paid_at", null);
  return !u.error;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  const raw = await req.text();
  const c = await creds();

  const whSig = req.headers.get("x-razorpay-signature");
  if (whSig) {
    if (!c.webhook || !same(await hmac(c.webhook, raw), whSig)) return json({ code: "bad_signature" }, 400);
    try {
      const ev = JSON.parse(raw);
      if (ev.event === "payment.captured" || ev.event === "order.paid") {
        const p = ev.payload?.payment?.entity;
        if (p?.order_id && p?.id && (p.status === "captured" || ev.event === "order.paid")) await markPaid(String(p.order_id), String(p.id), Number(p.amount) || null);
      }
    } catch { /* ignore */ }
    return json({ ok: true });
  }

  let b: Record<string, any> = {};
  try { b = JSON.parse(raw); } catch { return json({ code: "bad_request" }, 400); }
  // probe: are the site's existing keys there? records it so the store shows the button (no key is ever returned)
  if (b.action === "probe") {
    const env = !!(Deno.env.get("RAZORPAY_KEY_ID") && Deno.env.get("RAZORPAY_KEY_SECRET"));
    await sb.from("lc_rzp_cfg").update({ use_env: env }).eq("id", 1);
    const k = c.key_id || "";
    return json({ env, ready: !!(c.key_id && c.secret), mode: k.startsWith("rzp_live_") ? "live" : k.startsWith("rzp_test_") ? "test" : "", webhook: !!c.webhook });
  }
  if (!c.enabled || !c.key_id || !c.secret) return json({ code: "not_configured" }, 503);
  const auth = "Basic " + btoa(`${c.key_id}:${c.secret}`);

  if (b.action === "create") {
    const slug = clip(b.slug, 80), oid = parseInt(clip(b.order, 12)) || 0, mob = clip(b.mobile, 20).replace(/\D/g, "").slice(-10);
    if (!slug || !oid || !/^[6-9]\d{9}$/.test(mob)) return json({ code: "bad_request" }, 400);
    const { data: d } = await sb.from("studio_designs").select("id,title,content_json").eq("slug", slug).eq("status", "published").maybeSingle();
    if (!d) return json({ code: "not_found" }, 404);
    const { data: o } = await sb.from("studio_store_orders").select("id,design_id,total,cust_mobile,cust_name,status,paid_at,rzp_order_id,created_at")
      .eq("id", oid).eq("design_id", d.id).maybeSingle();
    if (!o || o.cust_mobile !== mob) return json({ code: "not_found" }, 404);
    if (o.paid_at) return json({ code: "already_paid" }, 400);
    if (o.status === "cancel") return json({ code: "cancelled" }, 400);
    if (Date.now() - Date.parse(o.created_at) > 7 * 86400000) return json({ code: "too_old" }, 400);
    const { data: ok } = await sb.rpc("lc_rzp_store_ok", { p_design: d.id });
    if (ok !== true) return json({ code: "not_configured" }, 503);
    if (!(o.total >= 1)) return json({ code: "bad_amount" }, 400);
    const amount = o.total * 100;
    const shop = clip(d.content_json?.fields?.business || d.title || "LiveCard", 60);
    if (o.rzp_order_id) {   // reuse the Razorpay order if it is still open
      const g = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}`, { headers: { Authorization: auth } });
      if (g.ok) { const go = await g.json(); if (go.amount === amount && go.status !== "paid") return json({ order_id: go.id, key_id: c.key_id, amount, name: shop, order: o.id, prefill: { name: o.cust_name, contact: "+91" + mob } }); }
    }
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify({ amount, currency: "INR", receipt: "lcstore_" + o.id, notes: { store: slug, order: String(o.id) } }),
    });
    const ro = await r.json().catch(() => ({}));
    if (!r.ok || !ro.id) return json({ code: r.status === 401 ? "bad_keys" : "order_failed" }, 502);
    const up = await sb.from("studio_store_orders").update({ rzp_order_id: ro.id }).eq("id", o.id).is("paid_at", null);
    if (up.error) return json({ code: "db" }, 500);
    return json({ order_id: ro.id, key_id: c.key_id, amount, name: shop, order: o.id, prefill: { name: o.cust_name, contact: "+91" + mob } });
  }

  if (b.action === "verify") {
    const oid = clip(b.order_id, 60), pid = clip(b.payment_id, 60), sig = clip(b.signature, 100);
    if (!oid || !pid || !sig) return json({ code: "bad_request" }, 400);
    if (!same(await hmac(c.secret, `${oid}|${pid}`), sig)) return json({ code: "not_verified" }, 400);
    if (!(await markPaid(oid, pid, null))) return json({ code: "not_found" }, 404);
    return json({ ok: true });
  }

  return json({ code: "bad_request" }, 400);
});
