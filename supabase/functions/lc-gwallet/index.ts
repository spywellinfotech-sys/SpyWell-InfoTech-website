// LiveCard → Google Wallet pass (28 Dec 2026).
// John: "Koi bhi technique jo abhi Apps me chalti hai vo hamare system se missing nahi honi chahiye" -> "Koi problem na ho Better kar do".
// The card owner gets a signed "Save to Google Wallet" link for one of their own published visiting cards.
// The pass shows name, designation, business, mobile and a QR that opens the card (livecard.in/v/LC…).
// Signing uses the Google service account John adds once on livecard.in/studio/setup/#gw (key kept in Vault).
// Calls (POST JSON, Authorization: user's login):
//   {action:'link', design_id}   owner (or admin): {url} | {error}
//   {action:'admin', op:'preview'} admin: the pass JSON for the admin's own card, signed with a throw-away key (setup check, no Google call)
import { createClient } from "jsr:@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const enc = new TextEncoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uStr = (s: string) => b64u(enc.encode(s));
const clip = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const mob = (v: unknown) => { let d = String(v ?? "").replace(/\D/g, ""); if (d.length > 10) d = d.slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : ""; };
const LOGO = "https://livecard.in/studio/vicard-icon.png";

type Cfg = { mode: string; issuer: string | null; email: string | null; key: string | null };
async function cfg(): Promise<Cfg> {
  const { data, error } = await sb.rpc("lc_gw_cfg");
  if (error || !data) throw new Error("cfg");
  return data as Cfg;
}

async function importKey(pem: string) {
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\\n|\s/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}
async function signJwt(payload: unknown, key: CryptoKey) {
  const head = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" })), body = b64uStr(JSON.stringify(payload));
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head + "." + body)));
  return head + "." + body + "." + b64u(sig);
}
async function shortHash(s: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
  return [...h.slice(0, 5)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const lv = (v: string) => ({ defaultValue: { language: "hi", value: v } });
const pubImg = (u: unknown) => { const s = String(u ?? ""); return s.startsWith(URL_SB + "/storage/v1/object/public/") && !s.includes("..") ? s : ""; };

// 28 Dec 2026: the pass QR carries the card's original LiveCard code (?o=t...), so scans of it count in the owner's insights. The link button stays plain.
async function withO(id: unknown, link: string) {
  try { const { data: o } = await sb.rpc("lc_qr_sig", { p_design: id, p_src: "t" }); return typeof o === "string" && /^t[0-9a-f]{8}$/.test(o) ? link + "?o=" + o : link; } catch (_) { return link; }
}
// the pass for one card (Generic pass: works for any business, no category needed)
async function passFor(issuer: string, d: any) {
  const f = (d.content_json && d.content_json.fields) || {}, im = (d.content_json && d.content_json.images) || {};
  const slug = String(d.slug || "").replace(/^lc(?=\d{6,7}$)/i, "LC");
  const link = "https://livecard.in/v/" + slug;
  const name = clip(f.name, 60) || clip(f.business, 60) || "LiveCard";
  const biz = clip(f.business || f.company, 60), des = clip(f.designation, 60);
  const m = mob(f.mobile), em = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(f.email || "")) ? clip(f.email, 100) : "";
  const pic = pubImg(im.photo && im.photo.url) || pubImg(im.logo && im.logo.url);
  const tm: any[] = [];
  if (m) tm.push({ id: "mob", header: "मोबाइल", body: "+91 " + m.slice(0, 5) + " " + m.slice(5) });
  if (em) tm.push({ id: "email", header: "ईमेल", body: em });
  const city = clip(f.city, 40); if (city) tm.push({ id: "city", header: "शहर", body: city });
  const uris: any[] = [{ id: "card", uri: link, description: "मेरा डिजिटल कार्ड" }];
  if (m) uris.push({ id: "call", uri: "tel:+91" + m, description: "कॉल करें" });
  const wa = mob(f.whatsapp) || m; if (wa) uris.push({ id: "wa", uri: "https://wa.me/91" + wa, description: "WhatsApp" });
  const ver = await shortHash(JSON.stringify([name, biz, des, m, em, city, pic, slug]));
  const obj: any = {
    id: issuer + "." + slug + "_" + ver,
    classId: issuer + ".livecard_card_v1",
    state: "ACTIVE",
    genericType: "GENERIC_TYPE_UNSPECIFIED",
    hexBackgroundColor: "#9d0b12",
    logo: { sourceUri: { uri: pic || LOGO }, contentDescription: lv(name) },
    cardTitle: lv(biz || "LiveCard"),
    header: lv(name),
    barcode: { type: "QR_CODE", value: await withO(d.id, link), alternateText: slug },
    textModulesData: tm,
    linksModuleData: { uris },
  };
  if (des) obj.subheader = lv(des);
  return { obj, slug };
}
function jwtPayload(c: { email: string; issuer: string }, obj: any) {
  return {
    iss: c.email, aud: "google", typ: "savetowallet", iat: Math.floor(Date.now() / 1000),
    origins: ["https://livecard.in", "https://www.livecard.in"],
    payload: { genericClasses: [{ id: c.issuer + ".livecard_card_v1" }], genericObjects: [obj] },
  };
}

async function userOf(req: Request) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const us = createClient(URL_SB, ANON || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data } = await us.auth.getUser(auth.slice(7));
  if (!data || !data.user) return null;
  const { data: isA } = await us.rpc("studio_is_admin");
  return { id: data.user.id, admin: isA === true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any = {}; try { b = await req.json(); } catch { return json({ error: "bad" }, 400); }
  const u = await userOf(req);
  if (!u) return json({ error: "login" }, 401);
  try {
    const c = await cfg();
    if (b.action === "admin") {
      if (!u.admin) return json({ error: "denied" }, 403);
      if (b.op === "preview") {
        const { data: d } = await sb.from("studio_designs").select("id,slug,status,content_json").eq("user_id", u.id).eq("product_type", "visiting").eq("status", "published").order("created_at", { ascending: true }).limit(1).maybeSingle();
        if (!d) return json({ error: "nocard" });
        const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
        const issuer = c.issuer || "3388000000000000000";
        const { obj } = await passFor(issuer, d);
        const jwt = await signJwt(jwtPayload({ email: c.email || "test@example.iam.gserviceaccount.com", issuer }, obj), kp.privateKey);
        return json({ ok: true, pass: obj, jwt_len: jwt.length, ready: !!(c.issuer && c.email && c.key), mode: c.mode });
      }
      return json({ error: "op" }, 400);
    }
    if (b.action === "link") {
      if (!(c.issuer && c.email && c.key)) return json({ error: "off" });
      if (c.mode !== "all" && !(c.mode === "test" && u.admin)) return json({ error: "off" });
      const id = String(b.design_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "bad" }, 400);
      const { data: d } = await sb.from("studio_designs").select("id,user_id,slug,status,product_type,content_json").eq("id", id).maybeSingle();
      if (!d || (d.user_id !== u.id && !u.admin)) return json({ error: "notyours" }, 403);
      if (d.product_type !== "visiting" || d.status !== "published" || !d.slug) return json({ error: "notlive" });
      const { obj } = await passFor(c.issuer, d);
      const key = await importKey(c.key);
      const jwt = await signJwt(jwtPayload({ email: c.email, issuer: c.issuer }, obj), key);
      try { await sb.from("lc_gw_log").insert({ design_id: d.id, user_id: u.id }); } catch (_) { /* stats only */ }
      return json({ ok: true, url: "https://pay.google.com/gp/v/save/" + jwt });
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    return json({ error: "server", detail: String((e as Error).message || e).slice(0, 120) }, 500);
  }
});
