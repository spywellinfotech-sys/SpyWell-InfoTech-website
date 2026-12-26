// LiveCard kit activation payments (26 Dec 2026, John's kit spec). A kit card goes live ONLY after Razorpay confirms the payment here:
// signature checked with the key secret AND the payment fetched from Razorpay (status captured, same order, same amount). Never on a
// browser message alone. Amount always comes from the saved activation (lc_kit_activations.total), never from the browser.
// Actions: order {code} -> Razorpay order (no login: the 12-char activation code is the secret);
//          verify {order_id, payment_id, signature} -> lc_kit_paid (atomic, idempotent);
//          sync (x-lc-key = lc_print_cfg.fn_key, cron lc-kit-tick) -> payments made after the browser closed;
//          Razorpay webhook (x-razorpay-signature) for orders whose notes.kind = "kit".
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-razorpay-signature, x-lc-key",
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
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function creds() {
  const { data } = await sb.rpc("lc_rzp_creds");
  const d = (data || {}) as any;
  const vault = !!(d.key_id && d.secret);
  return {
    key_id: vault ? d.key_id : (Deno.env.get("RAZORPAY_KEY_ID") || ""),
    secret: vault ? d.secret : (Deno.env.get("RAZORPAY_KEY_SECRET") || ""),
    webhook: d.webhook || Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "",
    enabled: d.enabled !== false,
  };
}

// confirmation mail (Brevo, admin@livecard.in) to the customer if an email was given; never blocks activation
async function mailDone(code: string) {
  try {
    const { data: a } = await sb.from("lc_kit_activations").select("id,code,cust_name,cust_email,total,status,test,item_ids").eq("code", code).maybeSingle();
    if (!a || a.status !== "ACTIVE" || !a.cust_email) return;
    const { data: bk } = await sb.rpc("lc_pr_test_key"); const key = bk ? String(bk) : ""; if (!key) return;
    const { data: low } = await sb.rpc("lc_brevo_low"); if (low === true) return;
    const { data: it } = await sb.from("lc_kit_items").select("item_code,kind,card_id").in("id", a.item_ids || []);
    const ids = (it || []).map((x: any) => x.card_id);
    const { data: cards } = await sb.from("nfc_cards").select("id,token").in("id", ids);
    const tok = new Map((cards || []).map((c: any) => [c.id, c.token]));
    const rows = (it || []).map((x: any) => `${x.kind === "nfc" ? "NFC" : x.kind === "pvc" ? "PVC" : "QR स्टिकर"} ${x.item_code}: https://livecard.in/n/${tok.get(x.card_id)}`);
    const html = `<div style="font:14px Arial;color:#222"><h2 style="color:#d4141c;margin:0 0 8px">✅ आपका LiveCard चालू हो गया</h2>
<p>नमस्ते ${esc(a.cust_name)}, भुगतान ₹${a.total} मिल गया (${esc(a.code)})।</p><p>${rows.map(esc).join("<br>")}</p>
<p>अपना कार्ड बनाने या बदलने के लिए इसी मोबाइल/ईमेल से लॉगिन करें: <a href="https://livecard.in/studio/">livecard.in/studio</a></p>
<p style="color:#666">Thank you · LiveCard.in</p></div>`;
    await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { email: "admin@livecard.in", name: "LiveCard" }, to: [{ email: a.cust_email }], replyTo: { email: "admin@livecard.in", name: "LiveCard" },
        subject: "आपका LiveCard चालू हो गया (" + a.code + ")", htmlContent: html, textContent: rows.join("\n"), tags: ["kit-activation"] }) });
  } catch (e) { console.log("mail", String((e as Error)?.message || e)); }
}

// ask Razorpay for the payment itself; only "captured" for this exact order counts
async function confirm(auth: string, orderId: string, paymentId: string) {
  const g = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { Authorization: auth } });
  if (!g.ok) return { ok: false, why: "rzp_" + g.status };
  const p = await g.json();
  if (p.order_id !== orderId) return { ok: false, why: "order_mismatch" };
  if (p.status !== "captured") return { ok: false, why: "status_" + p.status };
  return { ok: true, amount: Number(p.amount) };
}

async function paid(orderId: string, paymentId: string, paise: number) {
  const { data, error } = await sb.rpc("lc_kit_paid", { p_rzp_order: orderId, p_payment: paymentId, p_paise: paise });
  if (error) return { error: "db" };
  let r = (data || {}) as any;
  if (r.error === "notfound") { // reseller bulk kit order (26 Dec 2026, "Vo Bulk me kits mangwa sakega")
    const q = await sb.rpc("lc_kit_bulk_paid", { p_rzp_order: orderId, p_payment: paymentId, p_paise: paise });
    if (q.error) return { error: "db" };
    r = (q.data || {}) as any; r.bulk = true;
    return r;
  }
  if (r.ok && !r.already) await mailDone(String(r.code));
  return r;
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
      const p = ev.payload?.payment?.entity;
      if ((ev.event === "payment.captured" || ev.event === "order.paid") && p?.order_id && p?.id && p?.notes?.kind === "kit" && p.status === "captured")
        await paid(String(p.order_id), String(p.id), Number(p.amount));
      if (ev.event === "payment.failed" && p?.order_id) await sb.rpc("lc_kit_failed", { p_rzp_order: String(p.order_id), p_reason: clip(p.error_description || "failed", 200) });
    } catch { /* ignore */ }
    return json({ ok: true });
  }

  let b: Record<string, any> = {};
  try { b = JSON.parse(raw); } catch { return json({ code: "bad_request" }, 400); }
  if (b.action === "probe") return json({ ready: !!(c.enabled && c.key_id && c.secret), mode: c.key_id.startsWith("rzp_live_") ? "live" : c.key_id.startsWith("rzp_test_") ? "test" : "" });
  if (!c.enabled || !c.key_id || !c.secret) return json({ code: "not_configured" }, 503);
  const auth = "Basic " + btoa(`${c.key_id}:${c.secret}`);

  if (b.action === "order" && /^KB[A-Z0-9]{10}$/.test(clip(b.code, 14).toUpperCase())) {
    const code = clip(b.code, 14).toUpperCase();
    const { data: o } = await sb.from("lc_kit_bulk_orders").select("id,code,status,total,rzp_order_id,ship_name,ship_mobile").eq("code", code).maybeSingle();
    if (!o) return json({ code: "not_found" }, 404);
    if (o.status !== "PENDING") return json({ code: "status", status: o.status }, 400);
    const amount = o.total * 100;
    const pre = { name: o.ship_name, contact: "+91" + o.ship_mobile };
    if (o.rzp_order_id) {
      const g = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}`, { headers: { Authorization: auth } });
      if (g.ok) { const go = await g.json(); if (go.amount === amount && go.status !== "paid") return json({ order_id: go.id, key_id: c.key_id, amount, prefill: pre }); }
    }
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify({ amount, currency: "INR", receipt: "lckb_" + o.code, notes: { kind: "kit", bulk: o.code } }),
    });
    const ro = await r.json().catch(() => ({}));
    if (!r.ok || !ro.id) return json({ code: r.status === 401 ? "bad_keys" : "order_failed" }, 502);
    const up = await sb.from("lc_kit_bulk_orders").update({ rzp_order_id: ro.id, updated_at: new Date().toISOString() }).eq("id", o.id).eq("status", "PENDING");
    if (up.error) return json({ code: "db" }, 500);
    return json({ order_id: ro.id, key_id: c.key_id, amount, prefill: pre });
  }

  if (b.action === "order") {
    const code = clip(b.code, 14).toUpperCase();
    if (!/^KA[A-Z0-9]{10}$/.test(code)) return json({ code: "bad_request" }, 400);
    const { data: a } = await sb.from("lc_kit_activations").select("id,code,status,total,expires_at,rzp_order_id,cust_name,cust_mobile,cust_email,test").eq("code", code).maybeSingle();
    if (!a) return json({ code: "not_found" }, 404);
    if (a.status !== "PENDING") return json({ code: "status", status: a.status }, 400);
    if (Date.parse(a.expires_at) <= Date.now()) return json({ code: "expired" }, 400);
    const amount = a.total * 100;
    const pre = { name: a.cust_name, contact: "+91" + a.cust_mobile, email: a.cust_email || undefined };
    if (a.rzp_order_id) {
      const g = await fetch(`https://api.razorpay.com/v1/orders/${a.rzp_order_id}`, { headers: { Authorization: auth } });
      if (g.ok) { const go = await g.json(); if (go.amount === amount && go.status !== "paid") return json({ order_id: go.id, key_id: c.key_id, amount, prefill: pre }); }
    }
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify({ amount, currency: "INR", receipt: "lckit_" + a.code, notes: { kind: "kit", activation: a.code } }),
    });
    const ro = await r.json().catch(() => ({}));
    if (!r.ok || !ro.id) return json({ code: r.status === 401 ? "bad_keys" : "order_failed" }, 502);
    const up = await sb.from("lc_kit_activations").update({ rzp_order_id: ro.id, updated_at: new Date().toISOString() }).eq("id", a.id).eq("status", "PENDING");
    if (up.error) return json({ code: "db" }, 500);
    return json({ order_id: ro.id, key_id: c.key_id, amount, prefill: pre });
  }

  if (b.action === "verify") {
    const oid = clip(b.order_id, 60), pid = clip(b.payment_id, 60), sig = clip(b.signature, 100);
    if (!oid || !pid || !sig) return json({ code: "bad_request" }, 400);
    if (!same(await hmac(c.secret, `${oid}|${pid}`), sig)) return json({ code: "not_verified" }, 400);
    const cf = await confirm(auth, oid, pid);
    if (!cf.ok) return json({ code: "not_captured", why: cf.why }, 409);
    const r = await paid(oid, pid, cf.amount!);
    if (r.ok) return json({ ok: true, code: r.code });
    return json({ code: r.error || "failed" }, 409);
  }

  if (b.action === "sync") {
    const lk = req.headers.get("x-lc-key") || "";
    const { data: pc } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
    if (!pc?.fn_key || !same(String(pc.fn_key), lk)) return json({ code: "forbidden" }, 403);
    const since = new Date(Date.now() - 3 * 86400000).toISOString();
    const { data: list } = await sb.from("lc_kit_activations").select("id,code,total,rzp_order_id").eq("status", "PENDING")
      .not("rzp_order_id", "is", null).gte("created_at", since).order("id", { ascending: false }).limit(40);
    const out: any[] = [];
    for (const a of list || []) {
      try {
        const g = await fetch(`https://api.razorpay.com/v1/orders/${a.rzp_order_id}/payments`, { headers: { Authorization: auth } });
        const gj = await g.json().catch(() => ({}));
        const items: any[] = (gj && gj.items) || [];
        const cap = items.find((x) => x.status === "captured" && Number(x.amount) === a.total * 100);
        let st = !g.ok ? "rzp_error" : items.length ? items.map((x) => x.status).join(",") : "no_payment";
        if (cap) { const r = await paid(String(a.rzp_order_id), String(cap.id), Number(cap.amount)); st = r.ok ? "activated" : (r.error || "failed"); }
        out.push({ code: a.code, state: st });
      } catch { out.push({ code: a.code, state: "error" }); }
    }
    const { data: bl } = await sb.from("lc_kit_bulk_orders").select("id,code,total,rzp_order_id").eq("status", "PENDING")
      .not("rzp_order_id", "is", null).gte("created_at", since).order("id", { ascending: false }).limit(20);
    for (const a of bl || []) {
      try {
        const g = await fetch(`https://api.razorpay.com/v1/orders/${a.rzp_order_id}/payments`, { headers: { Authorization: auth } });
        const gj = await g.json().catch(() => ({}));
        const items: any[] = (gj && gj.items) || [];
        const cap = items.find((x) => x.status === "captured" && Number(x.amount) === a.total * 100);
        let st = !g.ok ? "rzp_error" : items.length ? items.map((x) => x.status).join(",") : "no_payment";
        if (cap) { const r = await paid(String(a.rzp_order_id), String(cap.id), Number(cap.amount)); st = r.ok ? "paid" : (r.error || "failed"); }
        out.push({ code: a.code, state: st });
      } catch { out.push({ code: a.code, state: "error" }); }
    }
    return json({ ok: true, checked: out });
  }

  return json({ code: "bad_request" }, 400);
});
