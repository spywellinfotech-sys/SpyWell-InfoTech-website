// SpyWell Digital Studio: buy AI-read credits with Razorpay. Credits are added once per paid order (idempotent).
// Actions (customer access token required): info, create, verify, sync. Optional Razorpay webhook (signature checked).
// Secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, optional RAZORPAY_WEBHOOK_SECRET.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-razorpay-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(secret: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function settings() {
  const { data } = await sb.from("studio_settings").select("k,v").in("k", ["ai_price_inr", "ai_pack_credits", "pub_price_invitation", "pub_price_visiting", "pay_bypass", "nfc_price_inr", "carqr_price_inr"]);
  const m: Record<string, string> = {}; (data || []).forEach((r: any) => (m[r.k] = r.v));
  const price = parseInt(m.ai_price_inr || "0") || 0, credits = parseInt(m.ai_pack_credits || "0") || 0;
  const pub: Record<string, number> = { invitation: parseInt(m.pub_price_invitation || "0") || 0, visiting: parseInt(m.pub_price_visiting || "0") || 0 };
  return { price, credits, pub, bypass: m.pay_bypass === "1", nfc: parseInt(m.nfc_price_inr || "0") || 0, carqr: parseInt(m.carqr_price_inr || "0") || 0 };
}

// Mark an order paid exactly once: yearly plan (studio_subs) or one-time publish fee (studio_pub_paid).
const RANK: Record<string, number> = { card: 1, site: 2, domain: 3 };
async function fulfillPub(orderId: string, paymentId: string): Promise<boolean> {
  const claim = await sb.from("studio_pub_orders")
    .update({ status: "paid", rzp_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("rzp_order_id", orderId).eq("status", "created").select("design_id,plan,new_until,user_id,amount_paise,wallet_used,template_id");
  if (claim.error) return false;
  if (!claim.data || claim.data.length === 0) {
    const { data: o } = await sb.from("studio_pub_orders").select("status").eq("rzp_order_id", orderId).maybeSingle();
    return o?.status === "paid";
  }
  const o = claim.data[0] as any;
  let err: unknown = null;
  if (o.plan === "nfc") {
    const now = new Date().toISOString();
    err = (await sb.from("studio_card_prints").upsert({ design_id: o.design_id, nfc_paid_at: now, nfc_at: now, updated_at: now }, { onConflict: "design_id" })).error;
    if (!err && o.new_until) { const { data: cur } = await sb.from("studio_subs").select("plan,paid_until").eq("design_id", o.design_id).maybeSingle();
      if (!cur || new Date(cur.paid_until) < new Date()) err = (await sb.from("studio_subs").upsert({ design_id: o.design_id, plan: cur && (RANK[cur.plan] || 0) > 1 ? cur.plan : "card", paid_until: o.new_until, updated_at: now }, { onConflict: "design_id" })).error; }
    if (!err) { try { await sb.rpc("nfc_issue_paid", { p_design: o.design_id, p_amount: Math.round((o.amount_paise || 0) / 100) + (o.wallet_used || 0), p_ref: orderId }); } catch { /* NFC record must never break a paid order */ } }
  } else if (o.plan === "premium") {
    err = (await sb.from("studio_prem_paid").upsert({ design_id: o.design_id, template_id: o.template_id || "", amount: Math.round((o.amount_paise || 0) / 100) + (o.wallet_used || 0), source: "paid" }, { onConflict: "design_id,template_id", ignoreDuplicates: true })).error;
  } else if (o.plan) {
    const { data: cur } = await sb.from("studio_subs").select("plan,paid_until").eq("design_id", o.design_id).maybeSingle();
    const plan = cur && (RANK[cur.plan] || 0) > (RANK[o.plan] || 0) ? cur.plan : o.plan;
    const until = cur && new Date(cur.paid_until) > new Date(o.new_until) ? cur.paid_until : o.new_until;
    err = (await sb.from("studio_subs").upsert({ design_id: o.design_id, plan, paid_until: until, updated_at: new Date().toISOString() }, { onConflict: "design_id" })).error;
  } else {
    err = (await sb.from("studio_pub_paid").upsert({ design_id: o.design_id, source: "paid" }, { onConflict: "design_id", ignoreDuplicates: true })).error;
  }
  if (err) { await sb.from("studio_pub_orders").update({ status: "created", paid_at: null }).eq("rzp_order_id", orderId); return false; }
  try {
    if (o.wallet_used > 0) await sb.rpc("studio_wallet_spend", { p_user: o.user_id, p_amt: o.wallet_used, p_note: "प्लान भुगतान में उपयोग" });
    await sb.rpc("studio_ref_reward", { p_user: o.user_id, p_paid: Math.round((o.amount_paise || 0) / 100) });
  } catch { /* wallet/referral must never break a paid order */ }
  return true;
}

// ---- Car Call QR one-time fee ----
async function fulfillCarqr(orderId: string, paymentId: string): Promise<boolean> {
  const claim = await sb.from("studio_carqr_orders").update({ status: "paid", rzp_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("rzp_order_id", orderId).eq("status", "created").select("user_id,amount_paise,wallet_used");
  if (claim.error) return false;
  if (!claim.data || claim.data.length === 0) { const { data: o } = await sb.from("studio_carqr_orders").select("status").eq("rzp_order_id", orderId).maybeSingle(); return o?.status === "paid"; }
  const o = claim.data[0] as any;
  const e = (await sb.from("studio_carqr_paid").upsert({ user_id: o.user_id, amount: Math.round((o.amount_paise || 0) / 100) + (o.wallet_used || 0), ref: orderId }, { onConflict: "user_id", ignoreDuplicates: true })).error;
  if (e) { await sb.from("studio_carqr_orders").update({ status: "created", paid_at: null }).eq("rzp_order_id", orderId); return false; }
  try {
    if (o.wallet_used > 0) await sb.rpc("studio_wallet_spend", { p_user: o.user_id, p_amt: o.wallet_used, p_note: "कार QR भुगतान में उपयोग" });
    await sb.rpc("studio_ref_reward", { p_user: o.user_id, p_paid: Math.round((o.amount_paise || 0) / 100) });
  } catch { /* ignore */ }
  return true;
}

// ---- cart: several packages in one payment ----
type CartItem = { kind: string; design_id: string; amount: number; until?: string | null; title?: string };
async function cartQuote(userId: string, raw: any[], st: any): Promise<{ items: CartItem[]; total: number; skipped: string[] }> {
  const out: CartItem[] = [], skipped: string[] = [], seen = new Set<string>();
  const list = (Array.isArray(raw) ? raw : []).slice(0, 20);
  const subPlan: Record<string, string> = {};
  const extraP = ((await sb.rpc("studio_sub_price", { p: "card_extra" })).data as number) || 0;
  const cardAmt = (q: any) => { const n = out.filter((x) => x.kind === "card").length; return (extraP > 0 && n > 0 && (q.kind === "new" || q.kind === "renew")) ? Math.min(q.amount, extraP) : q.amount; };
  for (const r of list) { const k = clip(r?.kind, 10), did = clip(r?.design_id, 60); if (RANK[k]) { if (!subPlan[did] || RANK[k] > RANK[subPlan[did]]) subPlan[did] = k; } }
  for (const r of list) {
    const k = clip(r?.kind, 10), did = clip(r?.design_id, 60), key = k + "|" + did;
    if (!did || seen.has(key)) continue; seen.add(key);
    if (RANK[k] && subPlan[did] !== k) { skipped.push(key); continue; }
    const { data: d } = await sb.from("studio_designs").select("user_id,product_type,title").eq("id", did).maybeSingle();
    if (!d || d.user_id !== userId) { skipped.push(key); continue; }
    if (RANK[k]) {
      if (d.product_type !== "visiting") { skipped.push(key); continue; }
      const q = (await sb.rpc("studio_sub_quote", { p_id: did, p_target: k })).data as any;
      if (!q || q.kind === "none" || !(q.amount >= 1)) { skipped.push(key); continue; }
      out.push({ kind: k, design_id: did, amount: k === "card" ? cardAmt(q) : q.amount, until: q.until, title: d.title });
    } else if (k === "nfc") {
      if (d.product_type !== "visiting" || st.nfc < 1) { skipped.push(key); continue; }
      const { data: np } = await sb.from("studio_card_prints").select("nfc_paid_at").eq("design_id", did).maybeSingle();
      if (np?.nfc_paid_at) { skipped.push(key); continue; }
      out.push({ kind: "nfc", design_id: did, amount: st.nfc, title: d.title });
      if (!subPlan[did]) { const { data: cs } = await sb.from("studio_subs").select("paid_until").eq("design_id", did).maybeSingle();
        if (!cs || new Date(cs.paid_until) < new Date()) { const q = (await sb.rpc("studio_sub_quote", { p_id: did, p_target: "card" })).data as any;
          if (q && q.amount >= 1) { out.push({ kind: "card", design_id: did, amount: cardAmt(q), until: q.until, title: d.title }); subPlan[did] = "card"; } } }
    } else if (k === "inv") {
      const ip = d.product_type === "invitation" ? (((await sb.rpc("studio_inv_price", { p_id: did })).data as number) || 0) : 0;
      if (d.product_type !== "invitation" || !(ip >= 1)) { skipped.push(key); continue; }
      const { data: paid } = await sb.from("studio_pub_paid").select("design_id").eq("design_id", did).maybeSingle();
      if (paid) { skipped.push(key); continue; }
      out.push({ kind: "inv", design_id: did, amount: ip, title: d.title });
    } else skipped.push(key);
  }
  return { items: out, total: out.reduce((a, b) => a + b.amount, 0), skipped };
}
async function fulfillCart(orderId: string, paymentId: string): Promise<boolean> {
  const claim = await sb.from("studio_cart_orders").update({ status: "paid", rzp_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("rzp_order_id", orderId).eq("status", "created").select("user_id,items,amount_paise,wallet_used");
  if (claim.error) return false;
  if (!claim.data || claim.data.length === 0) { const { data: o } = await sb.from("studio_cart_orders").select("status").eq("rzp_order_id", orderId).maybeSingle(); return o?.status === "paid"; }
  const o = claim.data[0] as any, now = new Date().toISOString(); let bad = false;
  for (const it of (o.items || []) as CartItem[]) {
    try {
      if (RANK[it.kind]) {
        const { data: cur } = await sb.from("studio_subs").select("plan,paid_until").eq("design_id", it.design_id).maybeSingle();
        const plan = cur && (RANK[cur.plan] || 0) > RANK[it.kind] ? cur.plan : it.kind;
        const until = cur && it.until && new Date(cur.paid_until) > new Date(it.until) ? cur.paid_until : (it.until || cur?.paid_until);
        const e = (await sb.from("studio_subs").upsert({ design_id: it.design_id, plan, paid_until: until, updated_at: now }, { onConflict: "design_id" })).error; if (e) bad = true;
        if (RANK[it.kind] >= 2) { try { const { data: dz } = await sb.from("studio_designs").select("content_json").eq("id", it.design_id).maybeSingle(); const cj = (dz?.content_json || {}) as any; cj.style = cj.style && typeof cj.style === "object" ? cj.style : {}; if (cj.style.site !== true) { cj.style.site = true; await sb.from("studio_designs").update({ content_json: cj }).eq("id", it.design_id); } } catch { /* ignore */ } }
      } else if (it.kind === "nfc") {
        const e = (await sb.from("studio_card_prints").upsert({ design_id: it.design_id, nfc_paid_at: now, nfc_at: now, updated_at: now }, { onConflict: "design_id" })).error; if (e) bad = true;
        try { await sb.rpc("nfc_issue_paid", { p_design: it.design_id, p_amount: it.amount, p_ref: orderId + ":" + it.design_id }); } catch { /* ignore */ }
      } else if (it.kind === "inv") {
        const e = (await sb.from("studio_pub_paid").upsert({ design_id: it.design_id, source: "paid" }, { onConflict: "design_id", ignoreDuplicates: true })).error; if (e) bad = true;
      }
    } catch { bad = true; }
  }
  try {
    if (o.wallet_used > 0) await sb.rpc("studio_wallet_spend", { p_user: o.user_id, p_amt: o.wallet_used, p_note: "कार्ट भुगतान में उपयोग" });
    await sb.rpc("studio_ref_reward", { p_user: o.user_id, p_paid: Math.round((o.amount_paise || 0) / 100) });
  } catch { /* ignore */ }
  return !bad;
}

// Add the credits for a paid order exactly once.
async function fulfill(orderId: string, paymentId: string): Promise<{ ok: boolean; balance?: number; error?: string }> {
  const claim = await sb.from("studio_ai_orders")
    .update({ status: "paid", rzp_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("rzp_order_id", orderId).eq("status", "created").select("user_id,credits");
  if (claim.error) return { ok: false, error: "db" };
  if (!claim.data || claim.data.length === 0) {
    const { data: o } = await sb.from("studio_ai_orders").select("status").eq("rzp_order_id", orderId).maybeSingle();
    return o?.status === "paid" ? { ok: true } : { ok: false, error: "order not found" };
  }
  const { user_id, credits } = claim.data[0] as { user_id: string; credits: number };
  const add = await sb.rpc("studio_credit_add", { p_user: user_id, p_n: credits });
  if (add.error) {
    await sb.from("studio_ai_orders").update({ status: "created", paid_at: null }).eq("rzp_order_id", orderId);
    return { ok: false, error: "credit failed" };
  }
  return { ok: true, balance: add.data as number };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  const keyId = Deno.env.get("RAZORPAY_KEY_ID"), keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  const raw = await req.text();

  // Razorpay webhook (optional extra safety net)
  const whSig = req.headers.get("x-razorpay-signature");
  if (whSig) {
    const ws = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
    if (!ws || !same(await hmac(ws, raw), whSig)) return json({ code: "bad_signature" }, 400);
    try {
      const ev = JSON.parse(raw);
      if (ev.event === "payment.captured" || ev.event === "order.paid") {
        const p = ev.payload?.payment?.entity;
        if (p?.order_id) { const f = await fulfill(p.order_id, p.id); if (!f.ok) { const ok = await fulfillPub(p.order_id, p.id); if (!ok) { const ok2 = await fulfillCart(p.order_id, p.id); if (!ok2) await fulfillCarqr(p.order_id, p.id); } } }
      }
    } catch { /* ignore */ }
    return json({ ok: true });
  }

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ code: "unauthorized" }, 401);
  const { data: au, error: ae } = await sb.auth.getUser(token);
  const user = au?.user;
  if (ae || !user) return json({ code: "unauthorized" }, 401);
  let b: Record<string, any> = {};
  try { b = JSON.parse(raw); } catch { return json({ code: "bad_request" }, 400); }

  const st = await settings();
  const configured = !!(keyId && keySecret) && st.price >= 1 && st.credits >= 1;

  if (b.action === "info") return json({ configured, price: st.price, credits: st.credits });

  // ---- Car Call QR ----
  if (b.action === "carqr_create") {
    if (st.bypass || st.carqr < 1) return json({ code: "free" }, 400);
    const { data: pd } = await sb.from("studio_carqr_paid").select("user_id").eq("user_id", user.id).maybeSingle();
    if (pd) return json({ code: "already_paid" }, 400);
    if (!keyId || !keySecret) return json({ code: "not_configured" }, 503);
    const wu = ((await sb.rpc("studio_wallet_use", { p_user: user.id, p_amount: st.carqr })).data as number) || 0;
    const amount = (st.carqr - wu) * 100;
    const r = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) },
      body: JSON.stringify({ amount, currency: "INR", receipt: "scq_" + crypto.randomUUID().slice(0, 8), notes: { user: user.id, plan: "carqr" } }) });
    const ro = await r.json();
    if (!r.ok || !ro.id) return json({ code: "order_failed" }, 502);
    const ins = await sb.from("studio_carqr_orders").insert({ rzp_order_id: ro.id, user_id: user.id, amount_paise: amount, wallet_used: wu });
    if (ins.error) return json({ code: "db" }, 500);
    return json({ order_id: ro.id, key_id: keyId, amount, wallet_used: wu });
  }
  if (b.action === "carqr_verify") {
    const oid = clip(b.order_id, 60), pid = clip(b.payment_id, 60), sig = clip(b.signature, 100);
    if (!oid || !pid || !sig || !keySecret) return json({ code: "bad_request" }, 400);
    const { data: own } = await sb.from("studio_carqr_orders").select("user_id").eq("rzp_order_id", oid).maybeSingle();
    if (!own || own.user_id !== user.id) return json({ code: "order_not_found" }, 404);
    if (!same(await hmac(keySecret, `${oid}|${pid}`), sig)) return json({ code: "not_verified" }, 400);
    if (!(await fulfillCarqr(oid, pid))) return json({ code: "fulfill_failed" }, 500);
    return json({ ok: true });
  }

  // ---- cart ----
  if (b.action === "cart_quote") { const q = await cartQuote(user.id, b.items, st); return json(q); }
  if (b.action === "cart_create") {
    if (!keyId || !keySecret) return json({ code: "not_configured" }, 503);
    const q = await cartQuote(user.id, b.items, st);
    if (!q.items.length || q.total < 1) return json({ code: "empty", skipped: q.skipped }, 400);
    const wu = ((await sb.rpc("studio_wallet_use", { p_user: user.id, p_amount: q.total })).data as number) || 0;
    const amount = (q.total - wu) * 100;
    const r = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) },
      body: JSON.stringify({ amount, currency: "INR", receipt: "scart_" + crypto.randomUUID().slice(0, 8), notes: { user: user.id, cart: String(q.items.length) } }) });
    const ro = await r.json();
    if (!r.ok || !ro.id) return json({ code: "order_failed" }, 502);
    const ins = await sb.from("studio_cart_orders").insert({ rzp_order_id: ro.id, user_id: user.id, items: q.items, amount_paise: amount, wallet_used: wu });
    if (ins.error) return json({ code: "db" }, 500);
    return json({ order_id: ro.id, key_id: keyId, amount, wallet_used: wu, items: q.items, total: q.total });
  }
  if (b.action === "cart_verify") {
    const oid = clip(b.order_id, 60), pid = clip(b.payment_id, 60), sig = clip(b.signature, 100);
    if (!oid || !pid || !sig || !keySecret) return json({ code: "bad_request" }, 400);
    const { data: own } = await sb.from("studio_cart_orders").select("user_id").eq("rzp_order_id", oid).maybeSingle();
    if (!own || own.user_id !== user.id) return json({ code: "order_not_found" }, 404);
    if (!same(await hmac(keySecret, `${oid}|${pid}`), sig)) return json({ code: "not_verified" }, 400);
    if (!(await fulfillCart(oid, pid))) return json({ code: "fulfill_failed" }, 500);
    return json({ ok: true });
  }
  if (b.action === "cart_sync") {
    if (!keyId || !keySecret) return json({ ok: true });
    const { data: pend } = await sb.from("studio_cart_orders").select("rzp_order_id").eq("user_id", user.id).eq("status", "created").gte("created_at", new Date(Date.now() - 3 * 86400000).toISOString()).limit(5);
    for (const o of pend || []) { const r = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}/payments`, { headers: { Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) } }); if (!r.ok) continue;
      const cap = ((await r.json()).items || []).find((p: any) => p.status === "captured"); if (cap) await fulfillCart(o.rzp_order_id, cap.id); }
    return json({ ok: true });
  }

  // ---- paid publishing ----
  if (b.action === "pub_create" || b.action === "pub_verify") {
    if (b.action === "pub_create") {
      const did = clip(b.design_id, 60);
      const { data: d } = await sb.from("studio_designs").select("user_id,product_type,template_id").eq("id", did).maybeSingle();
      if (!d || d.user_id !== user.id) return json({ code: "design_not_found" }, 404);
      let price = d.product_type === "invitation" ? (((await sb.rpc("studio_inv_price", { p_id: did })).data as number) || 0) : (st.pub[d.product_type] || 0), plan: string | null = null, newUntil: string | null = null;
      if (st.bypass) return json({ code: "free" }, 400);
      let tplId: string | null = null;
      if (clip(b.plan, 10) === "nfc") {
        if (d.product_type !== "visiting" || st.nfc < 1) return json({ code: "bad_plan" }, 400);
        const { data: np } = await sb.from("studio_card_prints").select("nfc_paid_at").eq("design_id", did).maybeSingle();
        if (np?.nfc_paid_at) return json({ code: "already_paid" }, 400);
        price = st.nfc; plan = "nfc";
        const { data: cs } = await sb.from("studio_subs").select("paid_until").eq("design_id", did).maybeSingle();
        if (!cs || new Date(cs.paid_until) < new Date()) { const cq = (await sb.rpc("studio_sub_quote", { p_id: did, p_target: "card" })).data as any; const cp = (cq && cq.amount) || ((await sb.rpc("studio_sub_price", { p: "card" })).data as number) || 0; price += cp; newUntil = new Date(Date.now() + 365 * 86400000).toISOString(); }
      } else if (clip(b.plan, 10) === "premium") {
        const due = ((await sb.rpc("studio_prem_due", { p_design: did, p_tpl: d.template_id })).data as number) || 0;
        if (due < 1) return json({ code: "free" }, 400);
        price = due; plan = "premium"; tplId = d.template_id;
      } else if (d.product_type === "visiting") {
        const req = (await sb.rpc("studio_sub_required", { p_id: did })).data as string | null;
        const target = RANK[clip(b.plan, 10)] ? clip(b.plan, 10) : req;
        if (!req || !target || RANK[target] < RANK[req]) return json({ code: "bad_plan" }, 400);
        const q = (await sb.rpc("studio_sub_quote", { p_id: did, p_target: target })).data as any;
        if (!q || q.kind === "none" || !(q.amount >= 1)) return json({ code: "free" }, 400);
        price = q.amount; plan = target; newUntil = q.until;
      } else {
        if (price < 1) return json({ code: "free" }, 400);
        const { data: paid } = await sb.from("studio_pub_paid").select("design_id").eq("design_id", did).maybeSingle();
        if (paid) return json({ code: "already_paid" }, 400);
      }
      if (!keyId || !keySecret) return json({ code: "not_configured" }, 503);
      const wu = ((await sb.rpc("studio_wallet_use", { p_user: user.id, p_amount: price })).data as number) || 0;
      const amount = (price - wu) * 100;
      const r = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) },
        body: JSON.stringify({ amount, currency: "INR", receipt: "spb_" + crypto.randomUUID().slice(0, 8), notes: { user: user.id, design: did, plan: plan || "invitation" } }),
      });
      const ro = await r.json();
      if (!r.ok || !ro.id) return json({ code: "order_failed" }, 502);
      const ins = await sb.from("studio_pub_orders").insert({ rzp_order_id: ro.id, user_id: user.id, design_id: did, amount_paise: amount, plan, new_until: newUntil, wallet_used: wu, template_id: tplId });
      if (ins.error) return json({ code: "db" }, 500);
      return json({ order_id: ro.id, key_id: keyId, amount, wallet_used: wu });
    }
    const oid = clip(b.order_id, 60), pid = clip(b.payment_id, 60), sig = clip(b.signature, 100);
    if (!oid || !pid || !sig || !keySecret) return json({ code: "bad_request" }, 400);
    const { data: own } = await sb.from("studio_pub_orders").select("user_id").eq("rzp_order_id", oid).maybeSingle();
    if (!own || own.user_id !== user.id) return json({ code: "order_not_found" }, 404);
    if (!same(await hmac(keySecret, `${oid}|${pid}`), sig)) return json({ code: "not_verified" }, 400);
    if (!(await fulfillPub(oid, pid))) return json({ code: "fulfill_failed" }, 500);
    return json({ ok: true });
  }
  if (b.action === "pub_sync") {
    if (!keyId || !keySecret) return json({ ok: true });
    const { data: pend } = await sb.from("studio_pub_orders").select("rzp_order_id").eq("user_id", user.id).eq("status", "created")
      .gte("created_at", new Date(Date.now() - 3 * 86400000).toISOString()).limit(5);
    for (const o of pend || []) {
      const r = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}/payments`, { headers: { Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) } });
      if (!r.ok) continue;
      const cap = ((await r.json()).items || []).find((p: any) => p.status === "captured");
      if (cap) await fulfillPub(o.rzp_order_id, cap.id);
    }
    return json({ ok: true });
  }
  if (!configured) return json({ code: "not_configured" }, 503);

  if (b.action === "create") {
    const amount = st.price * 100;
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) },
      body: JSON.stringify({ amount, currency: "INR", receipt: "sai_" + crypto.randomUUID().slice(0, 8), notes: { user: user.id } }),
    });
    const ro = await r.json();
    if (!r.ok || !ro.id) return json({ code: "order_failed" }, 502);
    const ins = await sb.from("studio_ai_orders").insert({ rzp_order_id: ro.id, user_id: user.id, amount_paise: amount, credits: st.credits });
    if (ins.error) return json({ code: "db" }, 500);
    return json({ order_id: ro.id, key_id: keyId, amount, credits: st.credits });
  }

  if (b.action === "verify") {
    const oid = clip(b.order_id, 60), pid = clip(b.payment_id, 60), sig = clip(b.signature, 100);
    if (!oid || !pid || !sig) return json({ code: "bad_request" }, 400);
    const { data: own } = await sb.from("studio_ai_orders").select("user_id").eq("rzp_order_id", oid).maybeSingle();
    if (!own || own.user_id !== user.id) return json({ code: "order_not_found" }, 404);
    if (!same(await hmac(keySecret!, `${oid}|${pid}`), sig)) return json({ code: "not_verified" }, 400);
    const res = await fulfill(oid, pid);
    if (!res.ok) return json({ code: "credit_failed" }, 500);
    const { data: c } = await sb.from("studio_ai_credits").select("balance").eq("user_id", user.id).maybeSingle();
    return json({ ok: true, balance: c?.balance ?? 0 });
  }

  // Recovery: if the customer paid but the browser closed before "verify", ask Razorpay and credit.
  if (b.action === "sync") {
    const { data: pend } = await sb.from("studio_ai_orders").select("rzp_order_id").eq("user_id", user.id).eq("status", "created")
      .gte("created_at", new Date(Date.now() - 3 * 86400000).toISOString()).limit(5);
    for (const o of pend || []) {
      const r = await fetch(`https://api.razorpay.com/v1/orders/${o.rzp_order_id}/payments`, { headers: { Authorization: "Basic " + btoa(`${keyId}:${keySecret}`) } });
      if (!r.ok) continue;
      const pj = await r.json();
      const cap = (pj.items || []).find((p: any) => p.status === "captured");
      if (cap) await fulfill(o.rzp_order_id, cap.id);
    }
    const { data: c } = await sb.from("studio_ai_credits").select("balance").eq("user_id", user.id).maybeSingle();
    return json({ ok: true, balance: c?.balance ?? 0 });
  }

  return json({ code: "bad_request" }, 400);
});
