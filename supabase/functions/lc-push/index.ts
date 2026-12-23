// Sends queued LiveCard notifications (lc_notifs) to:
//  - browsers (Web Push, VAPID keys in table lc_push_secret)
//  - Android phones with a Firebase token (FCM HTTP v1; service account in Vault, read via lc_fcm_creds). Works when the app is closed.
// Safe to call by anyone: it only sends what is already queued in lc_notifs.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
let ready = false;

async function init() {
  if (ready) return;
  const { data } = await sb.from("lc_push_secret").select("k,v");
  const m: Record<string, string> = {};
  (data || []).forEach((r: any) => (m[r.k] = r.v));
  webpush.setVapidDetails("mailto:admin@livecard.in", m.vapid_public, m.vapid_private);
  ready = true;
}

// ---- Firebase (FCM HTTP v1) ----
function b64url(data: string | ArrayBuffer) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function pemToDer(pem: string) {
  const b = atob(pem.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, ""));
  const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u.buffer;
}
let fcmTok: { at: string; exp: number; project: string } | null = null;
async function fcmAuth() {
  if (fcmTok && fcmTok.exp > Date.now() + 60e3) return fcmTok;
  const { data: raw } = await sb.rpc("lc_fcm_creds");
  if (!raw) return null;
  const sa = JSON.parse(String(raw));
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: sa.token_uri || "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim));
  const r = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: head + "." + claim + "." + b64url(sig) }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { console.error("fcm oauth", r.status, JSON.stringify(j).slice(0, 200)); return null; }
  fcmTok = { at: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000, project: sa.project_id };
  return fcmTok;
}

const J = { "content-type": "application/json" };

Deno.serve(async () => {
  try {
    const cur = await sb.from("studio_settings").select("v").eq("k", "push_web_cursor").maybeSingle();
    const since = Number(cur.data?.v || 0);
    const { data: items } = await sb.from("lc_notifs").select("id,user_id,title,body,url,created_at,aud").gt("id", since).order("id").limit(60);
    if (!items || !items.length) return new Response(JSON.stringify({ sent: 0 }), { headers: J });
    const maxId = items[items.length - 1].id;
    await sb.from("studio_settings").update({ v: String(maxId) }).eq("k", "push_web_cursor");
    const { data: devs } = await sb.from("lc_push_devices").select("key,user_id,platform,web_sub,fcm_token,created_at,app")
      .or("and(platform.eq.web,web_sub.not.is.null),fcm_token.not.is.null");
    const web = (devs || []).filter((d: any) => d.platform === "web" && d.web_sub);
    const phones = (devs || []).filter((d: any) => d.fcm_token);
    let sent = 0, fsent = 0, ffail = 0, freason = "";
    const gone: string[] = [], fgone: string[] = [];
    const jobs: Promise<void>[] = [];
    const flush = async () => { if (jobs.length >= 25) await Promise.all(jobs.splice(0)); };
    if (web.length) await init();
    const fa = phones.length ? await fcmAuth() : null;
    for (const n of items) {
      if (Date.now() - Date.parse(n.created_at) > 2 * 864e5) continue;
      // 23 Dec 2026: user-app devices get only user notifications, Admin-app devices only admin ones (lc_notifs.aud / lc_push_devices.app)
      const aud = n.aud || "user";
      const mine = (d: any) => aud === (d.app || "user") && (n.user_id ? n.user_id === d.user_id : aud === "user") && Date.parse(n.created_at) >= Date.parse(d.created_at) - 1000;
      for (const d of web) {
        if (!mine(d)) continue;
        const payload = JSON.stringify({ t: n.title, b: n.body || "", u: n.url || "/studio/", id: n.id });
        jobs.push(webpush.sendNotification(d.web_sub, payload, { TTL: 86400, urgency: "high" }).then(() => { sent++; }).catch((e: any) => {
          if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(d.key);
        }));
        await flush();
      }
      if (fa) for (const d of phones) {
        if (!mine(d)) continue;
        const msg = { message: { token: d.fcm_token, data: { id: String(n.id), t: String(n.title || "LiveCard"), b: String(n.body || ""), u: String(n.url || "/studio/") }, android: { priority: "HIGH", ttl: "86400s" } } };
        jobs.push(fetch(`https://fcm.googleapis.com/v1/projects/${fa.project}/messages:send`, {
          method: "POST", headers: { authorization: `Bearer ${fa.at}`, "content-type": "application/json" }, body: JSON.stringify(msg),
        }).then(async (r) => {
          if (r.ok) { fsent++; return; }
          ffail++;
          const t = await r.text().catch(() => "");
          if (r.status === 404 || t.includes("UNREGISTERED")) fgone.push(d.key);
          else if (!freason) freason = (r.status + " " + t).slice(0, 200);
        }).catch(() => { ffail++; }));
        await flush();
      }
    }
    await Promise.all(jobs);
    if (gone.length) await sb.from("lc_push_devices").delete().in("key", [...new Set(gone)]);
    if (fgone.length) await sb.from("lc_push_devices").update({ fcm_token: null, fcm_at: null }).in("key", [...new Set(fgone)]);
    if (freason) console.error("fcm send", freason);
    return new Response(JSON.stringify({ sent, gone: gone.length, fcm: { phones: phones.length, ready: !!fa, sent: fsent, failed: ffail, gone: fgone.length } }), { headers: J });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: J });
  }
});
