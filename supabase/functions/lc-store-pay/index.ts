// LiveCard store: pay a placed store order with Razorpay (18 Dec 2026).
// Keys are pasted by the admin on /studio/razorpay/ and kept in Supabase Vault (read here via lc_rzp_creds, service role only).
// Only stores owned by an admin (LiveCard's own) take Razorpay. Amount always comes from the saved order, never from the browser.
// Actions (no login, buyer is a guest): create {slug, order, mobile} -> Razorpay order; verify {order_id, payment_id, signature}.
// Webhook: Razorpay POST with x-razorpay-signature (events payment.captured, order.paid), checked with the webhook secret.
// 28 Dec 2026 Refer & Earn: an order can use the buyer's reward balance (studio_store_orders.credit_inr, set by lc_pp_redeem_apply).
// Razorpay is charged only total - credit_inr. A fully covered order is marked paid in the database (pay='credit'); action credit_done mails it.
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

// order emails (Brevo from admin@livecard.in since 23 Dec 2026; Zoho info@ is not used any more): full details + card copy + address to the admin, confirmation to the buyer. Each sent once.
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
async function mailOrder(id: number) {
  try {
    const { data: o } = await sb.rpc("lc_store_order_mail", { p_order: id });
    if (!o || (o.mail_admin_at && (o.mail_buyer_at || !o.email))) return;
    // 23 Dec 2026 (John: "Agar Zoho Se jate the to vo Brevo se bhijwa do", "Aage ke liye"): Brevo only. No key -> red alert to the admin, no mail.
    const { data: bk } = await sb.rpc("lc_pr_test_key");
    const brevoKey = bk ? String(bk) : "";
    if (!brevoKey) { try { await sb.rpc("lc_notify_admin", { p_kind: "alert", p_title: "⚠️ ऑर्डर #" + id + " की मेल नहीं गई: Brevo key नहीं है", p_body: "सेटअप पेज पर Brevo API key डालें", p_url: "/studio/setup/" }); } catch { /* ignore */ } return; }
    // Brevo free plan nearly used up today: keep the last sends for login codes (John: paid plan before 300/day)
    const { data: low } = await sb.rpc("lc_brevo_low");
    if (low === true) { try { await sb.rpc("lc_notify_admin", { p_kind: "alert", p_title: "⚠️ ऑर्डर #" + id + " की मेल रोकी: आज की Brevo मेल लगभग खत्म", p_body: "Brevo का पेड प्लान लें", p_url: "/studio/setup/" }); } catch { /* ignore */ } return; }
    const ADMIN = "admin@livecard.in";
    const items = (o.items || []).map((i: any) => `${i.name} × ${i.q} = ₹${i.price * i.q}`);
    const f = o.card?.fields || {}, link = o.card?.slug ? `https://livecard.in/v/${encodeURIComponent(o.card.slug)}` : "";
    const cardRows: [string, string][] = [["Name", f.name], ["Business", f.business], ["Designation", f.designation], ["Mobile", f.mobile], ["WhatsApp", f.whatsapp], ["Email", f.email], ["Website", f.website], ["Address", [f.address, f.city, f.state, f.pin].filter(Boolean).join(", ")]].filter((r) => r[1]) as any;
    const { data: cr } = await sb.from("studio_store_orders").select("credit_inr,pay").eq("id", id).maybeSingle();
    const credit = Number(cr?.credit_inr || 0), byCredit = cr?.pay === "credit";
    const paidTxt = (o.paid_at ? (byCredit ? "Paid fully from Refer & Earn balance" : `Paid online (Razorpay ${o.payment || ""})`) : o.pay === "upi" ? "UPI (check payment)" : o.pay === "rzp" ? "Razorpay — not paid yet" : "Cash on delivery")
      + (credit > 0 && !byCredit ? ` · Refer & Earn balance ₹${credit}, online ₹${o.total - credit}` : "");
    const paidHi = o.paid_at ? (byCredit ? "पूरा भुगतान आपके रेफ़र इनाम से" : "भुगतान मिल गया" + (credit > 0 ? ` (रेफ़र इनाम से ₹${credit}, ऑनलाइन ₹${o.total - credit})` : "")) : paidTxt;
    const tbl = (rows: [string, string][]) => `<table style="border-collapse:collapse;font:14px Arial">${rows.map(([k, v]) => `<tr><td style="padding:4px 10px 4px 0;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join("")}</table>`;
    const send = async (to: string, subject: string, html: string, text: string) => {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": brevoKey, "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: { email: ADMIN, name: "LiveCard" }, to: [{ email: to }], replyTo: { email: ADMIN, name: "LiveCard" }, subject, htmlContent: html, textContent: text, tags: ["store-order"] }) });
      if (!r.ok) throw new Error("brevo " + r.status + " " + (await r.text()).slice(0, 160));
    };
    if (!o.mail_admin_at) {
      const html = `<div style="font:14px Arial;color:#222"><h2 style="color:#d4141c;margin:0 0 8px">New LiveCard order ${esc(o.code || "#" + o.id)} (#${o.id})</h2>
<p>${items.map(esc).join("<br>")}<br><b>Total: ₹${o.total}</b> · ${esc(paidTxt)}</p>
<h3 style="margin:16px 0 6px">🚚 Delivery address</h3>${tbl([["Name", o.name], ["Mobile", o.mobile], ["Address", o.addr], ["Note", o.note]].filter((r) => r[1]) as any)}
<h3 style="margin:16px 0 6px">🖨 Card to print (design copy)</h3>${link ? `<p><a href="${link}">${link}</a> (live card)</p>` : "<p>No card chosen</p>"}${tbl(cardRows)}
<p style="color:#666;margin-top:16px">Print-ready: open LiveCard Admin → Print card. Add courier &amp; tracking in Store → Orders.</p></div>`;
      const text = `New LiveCard order ${o.code || ""} (#${o.id})\n${items.join("\n")}\nTotal: Rs ${o.total} (${paidTxt})\n\nDelivery: ${o.name}, ${o.mobile}\n${o.addr}\n\nCard: ${link}\n${cardRows.map(([k, v]) => k + ": " + v).join("\n")}`;
      await send(ADMIN, `New order ${o.code || "#" + o.id} · ₹${o.total} · ${o.name}`, html, text);
      await sb.from("studio_store_orders").update({ mail_admin_at: new Date().toISOString() }).eq("id", o.id);
    }
    if (o.email && !o.mail_buyer_at) {
      const html = `<div style="font:14px Arial;color:#222"><h2 style="color:#d4141c;margin:0 0 8px">✅ आपका LiveCard ऑर्डर मिल गया (${esc(o.code || "")})</h2>
<p>${items.map(esc).join("<br>")}<br><b>कुल: ₹${o.total}</b> · ${esc(paidHi)}</p>
<h3 style="margin:16px 0 6px">🚚 डिलीवरी पता</h3>${tbl([["नाम", o.name], ["मोबाइल", o.mobile], ["पता", o.addr]])}
${link ? `<p>🖨 प्रिंट होने वाला कार्ड: <a href="${link}">${link}</a></p>` : ""}
<p>कूरियर और ट्रैकिंग नंबर आपके LiveCard खाते में "मेरे ऑर्डर" में दिखेगा: <a href="https://livecard.in/store/#orders">livecard.in/store</a></p>
<p style="color:#666">Thank you · LiveCard.in</p></div>`;
      const text = `Your LiveCard order ${o.code || ""} is received.\n${items.join("\n")}\nTotal: Rs ${o.total}\nDelivery: ${o.name}, ${o.mobile}, ${o.addr}\nCard: ${link}\nTrack: https://livecard.in/store/#orders`;
      try { await send(o.email, `आपका LiveCard ऑर्डर ${o.code || ""} मिल गया`, html, text); await sb.from("studio_store_orders").update({ mail_buyer_at: new Date().toISOString() }).eq("id", o.id); } catch { /* bad buyer address */ }
    }
  } catch (e) { console.log("mail", String((e as Error)?.message || e)); }
}

// mark paid exactly once; amount (paise) must match the saved order total minus the reward balance used on it
async function markPaid(rzpOrder: string, payId: string, paise: number | null, mail = true): Promise<boolean> {
  const { data: o } = await sb.from("studio_store_orders").select("id,total,credit_inr,paid_at").eq("rzp_order_id", rzpOrder).maybeSingle();
  if (!o) return false;
  if (o.paid_at) return true;
  if (paise !== null && paise !== (o.total - (o.credit_inr || 0)) * 100) return false;
  const u = await sb.from("studio_store_orders").update({ paid_at: new Date().toISOString(), rzp_payment_id: payId, pay: "rzp" })
    .eq("id", o.id).is("paid_at", null);
  if (!u.error && mail) await mailOrder(o.id);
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
  // order paid fully from the Refer & Earn balance (database already marked it paid): send the usual order mails once
  if (b.action === "credit_done") {
    const oid = parseInt(clip(b.order, 12)) || 0, mob = clip(b.mobile, 20).replace(/\D/g, "").slice(-10);
    if (!oid || !/^[6-9]\d{9}$/.test(mob)) return json({ code: "bad_request" }, 400);
    const { data: o } = await sb.from("studio_store_orders").select("id,cust_mobile,paid_at,pay").eq("id", oid).maybeSingle();
    if (!o || o.cust_mobile !== mob || !o.paid_at || o.pay !== "credit") return json({ code: "not_found" }, 404);
    await mailOrder(o.id);
    return json({ ok: true });
  }
  if (!c.enabled || !c.key_id || !c.secret) return json({ code: "not_configured" }, 503);
  const auth = "Basic " + btoa(`${c.key_id}:${c.secret}`);

  // sync (admin only, John 20 Dec 2026 "हाँ, जोड़ दो"): ask Razorpay about unpaid online orders of admin-owned stores and mark
  // the ones Razorpay shows as captured (amount = order total) paid. Read-only towards Razorpay (no capture, no refund), sends no mail.
  if (b.action === "sync") {
    // John 22 Dec 2026 "Automatically sab hona chahiye": the database also runs this every 10 minutes (x-lc-key), so a payment whose
    // browser closed before "verify" still reaches the printer even though the Razorpay webhook is not set up.
    const lk = req.headers.get("x-lc-key");
    if (lk) {
      const { data: pc } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
      if (!pc?.fn_key || !same(String(pc.fn_key), lk)) return json({ code: "forbidden" }, 403);
    } else {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: au } = token ? await sb.auth.getUser(token) : { data: null } as any;
      if (!au?.user) return json({ code: "unauthorized" }, 401);
      const me = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } } });
      const ia = await me.rpc("studio_is_admin");
      if (ia.error || ia.data !== true) return json({ code: "forbidden" }, 403);
    }
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data: list } = await sb.from("studio_store_orders").select("id,design_id,total,credit_inr,rzp_order_id")
      .is("paid_at", null).not("rzp_order_id", "is", null).gte("created_at", since).order("id", { ascending: false }).limit(40);
    const out: any[] = [];
    for (const o of list || []) {
      const { data: okd } = await sb.rpc("lc_rzp_store_ok", { p_design: o.design_id });
      if (okd !== true) continue;
      try {
        const g = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}/payments`, { headers: { Authorization: auth } });
        const gj = await g.json().catch(() => ({}));
        const items: any[] = (gj && gj.items) || [];
        const cap = items.find((x) => x.status === "captured" && Number(x.amount) === (o.total - (o.credit_inr || 0)) * 100);
        let st = !g.ok ? "rzp_error" : items.length ? items.map((x) => x.status).join(",") : "no_payment";
        if (cap) st = (await markPaid(String(o.rzp_order_id), String(cap.id), Number(cap.amount), false)) ? "marked_paid" : "mismatch";
        out.push({ id: o.id, total: o.total, state: st });
      } catch { out.push({ id: o.id, total: o.total, state: "error" }); }
    }
    const bad = out.filter((x) => x.state === "rzp_error" || x.state === "error").length;
    try { await sb.rpc("lc_health_set", { p_k: "rzp_sync", p_ok: bad === 0 || bad < out.length, p_detail: { webhook: !!c.webhook, checked: out.length, paid: out.filter((x) => x.state === "marked_paid").length, errors: bad } }); } catch { /* ignore */ }
    return json({ ok: true, orders: out });
  }

  if (b.action === "create") {
    const slug = clip(b.slug, 80), oid = parseInt(clip(b.order, 12)) || 0, mob = clip(b.mobile, 20).replace(/\D/g, "").slice(-10);
    if (!slug || !oid || !/^[6-9]\d{9}$/.test(mob)) return json({ code: "bad_request" }, 400);
    const { data: d } = await sb.from("studio_designs").select("id,title,content_json").eq("slug", slug).eq("status", "published").maybeSingle();
    if (!d) return json({ code: "not_found" }, 404);
    const { data: o } = await sb.from("studio_store_orders").select("id,code,design_id,total,credit_inr,cust_mobile,cust_name,status,paid_at,rzp_order_id,created_at")
      .eq("id", oid).eq("design_id", d.id).maybeSingle();
    if (!o || o.cust_mobile !== mob) return json({ code: "not_found" }, 404);
    if (o.paid_at) return json({ code: "already_paid" }, 400);
    if (o.status === "cancel") return json({ code: "cancelled" }, 400);
    if (Date.now() - Date.parse(o.created_at) > 7 * 86400000) return json({ code: "too_old" }, 400);
    const { data: ok } = await sb.rpc("lc_rzp_store_ok", { p_design: d.id });
    if (ok !== true) return json({ code: "not_configured" }, 503);
    const due = o.total - (o.credit_inr || 0);
    if (!(due >= 1)) return json({ code: o.credit_inr ? "already_paid" : "bad_amount" }, 400);
    const amount = due * 100;
    const shop = clip(d.content_json?.fields?.business || d.title || "LiveCard", 60);
    if (o.rzp_order_id) {   // reuse the Razorpay order if it is still open
      const g = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}`, { headers: { Authorization: auth } });
      if (g.ok) { const go = await g.json(); if (go.amount === amount && go.status !== "paid") return json({ order_id: go.id, key_id: c.key_id, amount, name: shop, order: o.id, prefill: { name: o.cust_name, contact: "+91" + mob } }); }
    }
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify({ amount, currency: "INR", receipt: "lcstore_" + (o.code || o.id), notes: { store: slug, order: String(o.code || o.id) } }),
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
