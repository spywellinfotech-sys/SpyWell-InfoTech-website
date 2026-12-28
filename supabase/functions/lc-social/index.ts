// LiveCard social auto-posting (28 Dec 2026).
// 1) Users: connect their own Facebook Page (+ linked Instagram professional account) once; the daily post (आज का पोस्ट)
//    is then made as a 7 s video by the GitHub Actions runner (livecard repo, .github/workflows/social.yml, headless Chrome
//    on livecard.in/studio/dp/render.html — no load on this server) and posted at the user's chosen hour, only while the
//    user's own switch is on. A user can also post now from the phone (/studio/social/ "अभी पोस्ट करें").
// 2) LiveCard's OWN Facebook Page, Instagram and YouTube: reels posted from the Admin app (/studio/socialpost/), each
//    post is the admin's own press (now or at a chosen time; cron lc-social-tick runs scheduled ones).
// Tokens are AES-GCM encrypted here with vault lc_social_key; Meta App secret and Google client secret live in vault.
// The runner proves itself with a GitHub OIDC token (no stored secret); cron uses x-lc-key = lc_print_cfg.fn_key.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const G = "https://graph.facebook.com/v24.0";
const FN = "https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-social";
const SITE = "https://livecard.in";
const MEDIA = "https://rxhanrtoaplwphmwpgqg.supabase.co/storage/v1/object/public/lc-social/";
const SCOPES = "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management";
const YT_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";
const RUNNER_REPO = "spywellinfotech-sys/livecard";
const RUNNER_WF = "spywellinfotech-sys/livecard/.github/workflows/social.yml@refs/heads/main";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key, x-gh-oidc", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const go = (u: string) => new Response(null, { status: 302, headers: { Location: u } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const te = new TextEncoder(), td = new TextDecoder();
function same(a: string, b: string) { if (!a || !b || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const hex = (h: string) => Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));
const istDate = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const istHour = () => new Date(Date.now() + 5.5 * 3600e3).getUTCHours();
const rnd = () => b64u(crypto.getRandomValues(new Uint8Array(12)));

type Cfg = { app_id: string | null; config_id?: string | null; secret: string | null; yt_id: string | null; yt_secret: string | null; key: string; fn_key: string | null; mode: string };
let CFG: Cfg | null = null, CFG_AT = 0;
async function cfg(): Promise<Cfg> {
  if (CFG && Date.now() - CFG_AT < 60e3) return CFG;
  const { data, error } = await sb.rpc("lc_social_cfg"); if (error || !data) throw new Error("cfg");
  CFG = data as Cfg; CFG_AT = Date.now(); return CFG;
}
async function aes(k: string) { return crypto.subtle.importKey("raw", hex(k) as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]); }
async function enc(s: string) { const c = await cfg(), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, await aes(c.key), te.encode(s) as BufferSource)); const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return b64u(o); }
async function dec(s: string | null) { if (!s) return ""; const c = await cfg(), b = unb64u(s); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) as BufferSource }, await aes(c.key), b.slice(12) as BufferSource)); }
async function hmac(key: Uint8Array, msg: string) { const k = await crypto.subtle.importKey("raw", key as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode(msg))); }
async function mkState(o: Record<string, unknown>) { const c = await cfg(); const p = b64u(te.encode(JSON.stringify({ ...o, t: Date.now() }))); return p + "." + b64u(await hmac(hex(c.key), p)); }
async function rdState(s: string) { const c = await cfg(); const [p, g] = String(s || "").split("."); if (!p || !g) return null; if (!same(b64u(await hmac(hex(c.key), p)), g)) return null; const o = JSON.parse(td.decode(unb64u(p))); if (Date.now() - o.t > 30 * 60e3) return null; return o; }

async function userOf(req: Request) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""); if (!t) return null;
  const { data } = await sb.auth.getUser(t); return data?.user || null;
}
async function isAdmin(uid: string) { const { data } = await sb.from("studio_roles").select("user_id").eq("user_id", uid).eq("role", "admin").maybeSingle(); return !!data; }
async function visible(uid: string) { const { data } = await sb.rpc("lc_social_visible", { p_uid: uid }); return data === true; }
const JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
async function runner(req: Request) {
  const t = req.headers.get("x-gh-oidc") || ""; if (!t) return false;
  try {
    const { payload } = await jwtVerify(t, JWKS, { issuer: "https://token.actions.githubusercontent.com", audience: "lc-social" });
    return payload.repository === RUNNER_REPO && payload.workflow_ref === RUNNER_WF && payload.ref === "refs/heads/main";
  } catch { return false; }
}

// ---------- Graph helpers ----------
class GErr extends Error { code: number; constructor(m: string, c: number) { super(m); this.code = c; } }
async function gfetch(url: string, init?: RequestInit) {
  const r = await fetch(url, init); let j: any = null; try { j = await r.json(); } catch { /* */ }
  if (!r.ok || j?.error) { const e = j?.error || {}; throw new GErr(String(e.error_user_msg || e.message || ("HTTP " + r.status)).slice(0, 300), Number(e.code || r.status)); }
  return j;
}
const form = (o: Record<string, string>) => ({ method: "POST", body: new URLSearchParams(o) });
async function fbReel(page: string, tok: string, url: string, desc: string) {
  try {
    const s = await gfetch(`${G}/${page}/video_reels`, form({ upload_phase: "start", access_token: tok }));
    const up = await fetch(`https://rupload.facebook.com/video-upload/v24.0/${s.video_id}`, { method: "POST", headers: { Authorization: "OAuth " + tok, file_url: url } });
    const uj = await up.json().catch(() => ({})); if (!up.ok || !uj.success) throw new GErr("reel upload: " + JSON.stringify(uj).slice(0, 200), up.status);
    const f = await gfetch(`${G}/${page}/video_reels`, form({ upload_phase: "finish", video_id: String(s.video_id), video_state: "PUBLISHED", description: desc, access_token: tok }));
    return String(f.post_id || s.video_id);
  } catch (e) {
    if (e instanceof GErr && e.code === 190) throw e;
    const v = await gfetch(`${G}/${page}/videos`, form({ file_url: url, description: desc, access_token: tok }));
    return String(v.id);
  }
}
async function igStart(ig: string, tok: string, url: string, cap: string) {
  const c = await gfetch(`${G}/${ig}/media`, form({ media_type: "REELS", video_url: url, caption: cap, share_to_feed: "true", access_token: tok }));
  return String(c.id);
}
async function igFinish(ig: string, tok: string, cont: string): Promise<{ id?: string; wait?: boolean }> {
  const s = await gfetch(`${G}/${cont}?fields=status_code,status&access_token=${encodeURIComponent(tok)}`);
  if (s.status_code === "FINISHED") { const p = await gfetch(`${G}/${ig}/media_publish`, form({ creation_id: cont, access_token: tok })); return { id: String(p.id) }; }
  if (s.status_code === "PUBLISHED") return { id: cont };
  if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new GErr("Instagram ने वीडियो नहीं लिया: " + String(s.status || s.status_code).slice(0, 200), 0);
  return { wait: true };
}
async function ytAccess(refEnc: string) {
  const c = await cfg(); const rt = await dec(refEnc);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ client_id: c.yt_id || "", client_secret: c.yt_secret || "", refresh_token: rt, grant_type: "refresh_token" }) });
  const j = await r.json(); if (!j.access_token) throw new GErr("YouTube लॉगिन फिर से करें (" + (j.error || r.status) + ")", 190); return String(j.access_token);
}
async function ytUpload(refEnc: string, url: string, title: string, desc: string) {
  const at = await ytAccess(refEnc);
  const m = await fetch(url); if (!m.ok) throw new GErr("वीडियो फ़ाइल नहीं मिली", m.status); const buf = new Uint8Array(await m.arrayBuffer());
  const tags = (desc.match(/#[\p{L}\p{N}_]+/gu) || []).map((x) => x.slice(1)).slice(0, 15);
  const meta = { snippet: { title: title.slice(0, 100), description: desc.slice(0, 4900), categoryId: "22", tags, defaultLanguage: "hi" }, status: { privacyStatus: "public", selfDeclaredMadeForKids: false } };
  const i = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST", headers: { Authorization: "Bearer " + at, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(buf.length) }, body: JSON.stringify(meta) });
  const loc = i.headers.get("location"); if (!i.ok || !loc) throw new GErr("YouTube: " + (await i.text()).slice(0, 200), i.status);
  const u = await fetch(loc, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: buf as BodyInit });
  const j = await u.json().catch(() => ({})); if (!u.ok || !j.id) throw new GErr("YouTube: " + JSON.stringify(j).slice(0, 200), u.status);
  return String(j.id);
}
function okMedia(u: string) { return typeof u === "string" && (u.startsWith(MEDIA) || /^https:\/\/livecard\.in\/studio\/sp\/lib\/[\w.-]+\.mp4$/.test(u)) && !u.includes(".."); }

// ---------- Meta login ----------
async function metaStart(st: Record<string, unknown>) {
  const c = await cfg(); if (!c.app_id || !c.secret) return null;
  return `https://www.facebook.com/v24.0/dialog/oauth?client_id=${c.app_id}&redirect_uri=${encodeURIComponent(FN + "/fb-cb")}&response_type=code&${c.config_id ? "config_id=" + c.config_id + "&override_default_response_type=true" : "scope=" + SCOPES}&state=${encodeURIComponent(await mkState(st))}`;
}
async function pagesOf(utok: string) {
  const j = await gfetch(`${G}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=100&access_token=${encodeURIComponent(utok)}`);
  return (j.data || []) as any[];
}
function pickPage(L: any[], want?: string) { return (want && L.find((p) => p.id === want)) || L.find((p) => p.instagram_business_account) || L[0] || null; }
async function savePage(table: "lc_social" | "lc_social_brand", key: Record<string, unknown>, p: any) {
  const row: Record<string, unknown> = { page_id: p ? p.id : null, page_name: p ? p.name : null, page_tok_enc: p ? await enc(p.access_token) : null, ig_id: p?.instagram_business_account?.id || null, ig_user: p?.instagram_business_account?.username || null, updated_at: new Date().toISOString() };
  if (table === "lc_social") { row.status = p ? "ok" : "nopage"; row.last_err = null; }
  await sb.from(table).update(row).match(key);
}
async function fbCallback(u: URL) {
  const st = await rdState(u.searchParams.get("state") || ""); const back = (b: boolean, r: string, e = "") => go(`${SITE}/studio/${b ? "socialpost" : "social"}/?r=${r}${e ? "&e=" + encodeURIComponent(e) : ""}`);
  if (!st) return go(`${SITE}/studio/social/?r=err&e=state`);
  const brand = !!st.b; if (u.searchParams.get("error")) return back(brand, "err", "cancel");
  const c = await cfg(); const code = u.searchParams.get("code") || "";
  try {
    const t1 = await gfetch(`${G}/oauth/access_token?client_id=${c.app_id}&client_secret=${c.secret}&redirect_uri=${encodeURIComponent(FN + "/fb-cb")}&code=${encodeURIComponent(code)}`);
    const t2 = await gfetch(`${G}/oauth/access_token?grant_type=fb_exchange_token&client_id=${c.app_id}&client_secret=${c.secret}&fb_exchange_token=${encodeURIComponent(t1.access_token)}`);
    const ut = String(t2.access_token); const me = await gfetch(`${G}/me?fields=id,name&access_token=${encodeURIComponent(ut)}`);
    const L = await pagesOf(ut); const p = pickPage(L);
    if (brand) {
      if (!(await isAdmin(String(st.u)))) return back(true, "err", "admin");
      await sb.from("lc_social_brand").upsert({ id: 1, fb_uid: me.id, fb_name: me.name, user_tok_enc: await enc(ut) });
      await savePage("lc_social_brand", { id: 1 }, p);
    } else {
      await sb.from("lc_social").upsert({ user_id: st.u, fb_uid: me.id, fb_name: me.name, user_tok_enc: await enc(ut), user_tok_exp: t2.expires_in ? new Date(Date.now() + t2.expires_in * 1000).toISOString() : null });
      await savePage("lc_social", { user_id: st.u }, p);
    }
    return back(brand, p ? "ok" : "nopage");
  } catch (e) { return back(brand, "err", String((e as Error).message).slice(0, 120)); }
}
async function ytCallback(u: URL) {
  const st = await rdState(u.searchParams.get("state") || ""); const back = (r: string, e = "") => go(`${SITE}/studio/socialpost/?r=${r}${e ? "&e=" + encodeURIComponent(e) : ""}&k=yt`);
  if (!st || !st.y || !(await isAdmin(String(st.u)))) return back("err", "state");
  if (u.searchParams.get("error")) return back("err", "cancel");
  const c = await cfg();
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ code: u.searchParams.get("code") || "", client_id: c.yt_id || "", client_secret: c.yt_secret || "", redirect_uri: FN + "/yt-cb", grant_type: "authorization_code" }) });
  const j = await r.json(); if (!j.refresh_token) return back("err", j.error_description || j.error || "refresh_token नहीं मिला");
  const ch = await (await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: "Bearer " + j.access_token } })).json().catch(() => ({}));
  const it = ch.items && ch.items[0];
  await sb.from("lc_social_brand").upsert({ id: 1, yt_tok_enc: await enc(j.refresh_token), yt_channel: it ? it.id : null, yt_title: it ? it.snippet.title : "YouTube", updated_at: new Date().toISOString() });
  return back(it ? "ok" : "nochannel");
}
async function signedReq(sr: string) {
  const c = await cfg(); const [s, p] = String(sr || "").split("."); if (!s || !p || !c.secret) return null;
  if (!same(b64u(await hmac(te.encode(c.secret), p)), s)) return null; return JSON.parse(td.decode(unb64u(p)));
}

// ---------- user posting ----------
async function notify(uid: string, title: string, body: string) {
  try { await sb.from("lc_notifs").insert({ user_id: uid, kind: "social", title, body, url: "/studio/social/", aud: "user" }); } catch { /* */ }
}
async function failAuth(uid: string, msg: string) {
  await sb.from("lc_social").update({ status: "expired", last_err: msg, updated_at: new Date().toISOString() }).eq("user_id", uid);
  await notify(uid, "Facebook को फिर से जोड़ें", "आपका रोज़ का पोस्ट रुक गया है, LiveCard में Facebook दोबारा जोड़ें।");
}
async function postFor(uid: string, d: string, path: string, caption: string, via: "auto" | "phone", force = false) {
  const { data: s } = await sb.from("lc_social").select("*").eq("user_id", uid).maybeSingle();
  if (!s || !s.page_tok_enc) return { ok: false, error: "notconnected" };
  const tok = await dec(s.page_tok_enc), url = MEDIA + path, out: Record<string, string> = {};
  const targets: ("fb" | "ig")[] = []; if (s.on_fb) targets.push("fb"); if (s.on_ig && s.ig_id) targets.push("ig");
  for (const t of targets) {
    const { data: ex } = await sb.from("lc_social_posts").select("id,status,tries").eq("user_id", uid).eq("d", d).eq("target", t).maybeSingle();
    if (ex && (ex.status === "pending" || (ex.status === "ok" && !force))) { out[t] = ex.status === "ok" ? "already" : "pending"; continue; }
    const base = { user_id: uid, d, target: t, via, media_path: path, status: "pending", err: null, cont: null, remote_id: null, tries: (ex?.tries || 0) + 1, updated_at: new Date().toISOString() };
    const { data: row } = await sb.from("lc_social_posts").upsert(base, { onConflict: "user_id,d,target" }).select("id").single();
    try {
      if (t === "fb") { const id = await fbReel(s.page_id, tok, url, caption); await sb.from("lc_social_posts").update({ status: "ok", remote_id: id, updated_at: new Date().toISOString() }).eq("id", row!.id); out.fb = "ok"; }
      else { const c = await igStart(s.ig_id, tok, url, caption); await sb.from("lc_social_posts").update({ cont: c, updated_at: new Date().toISOString() }).eq("id", row!.id); out.ig = "pending"; }
    } catch (e) {
      const m = (e as Error).message; await sb.from("lc_social_posts").update({ status: "fail", err: m, updated_at: new Date().toISOString() }).eq("id", row!.id); out[t] = "fail";
      if (e instanceof GErr && e.code === 190) { await failAuth(uid, m); break; }
    }
  }
  if (Object.values(out).some((v) => v === "ok" || v === "pending")) await sb.from("lc_social").update({ last_post_at: new Date().toISOString(), last_err: null }).eq("user_id", uid);
  return { ok: true, res: out };
}
async function finishUser(uid?: string) {
  let q = sb.from("lc_social_posts").select("id,user_id,cont,created_at,tries").eq("status", "pending").eq("target", "ig").not("cont", "is", null).limit(40);
  if (uid) q = q.eq("user_id", uid);
  const { data: L } = await q; const res: Record<string, string> = {};
  for (const p of L || []) {
    const { data: s } = await sb.from("lc_social").select("ig_id,page_tok_enc").eq("user_id", p.user_id).maybeSingle();
    try {
      if (!s?.page_tok_enc) throw new GErr("अकाउंट हटाया गया", 0);
      const r = await igFinish(s.ig_id, await dec(s.page_tok_enc), p.cont);
      if (r.id) { await sb.from("lc_social_posts").update({ status: "ok", remote_id: r.id, updated_at: new Date().toISOString() }).eq("id", p.id); res[p.id] = "ok"; }
      else if (Date.now() - new Date(p.created_at).getTime() > 60 * 60e3) { await sb.from("lc_social_posts").update({ status: "fail", err: "Instagram ने 1 घंटे में वीडियो तैयार नहीं किया", updated_at: new Date().toISOString() }).eq("id", p.id); res[p.id] = "fail"; }
      else res[p.id] = "wait";
    } catch (e) {
      await sb.from("lc_social_posts").update({ status: "fail", err: (e as Error).message, updated_at: new Date().toISOString() }).eq("id", p.id); res[p.id] = "fail";
      if (e instanceof GErr && e.code === 190) await failAuth(p.user_id, (e as Error).message);
    }
  }
  return res;
}
async function whoFor(uid: string) {
  const { data: L } = await sb.from("studio_designs").select("slug,status,content_json").eq("user_id", uid).eq("product_type", "visiting").order("created_at", { ascending: true }).limit(5);
  const dd = (L || []).find((x: any) => x.status === "published") || (L || [])[0] || null;
  const f = dd?.content_json?.fields || {}; const { data: pf } = await sb.from("studio_profiles").select("full_name,phone").eq("id", uid).maybeSingle();
  const slug = dd && dd.status === "published" && dd.slug ? String(dd.slug).replace(/^lc(?=\d{6,7}$)/i, "LC") : "";
  const im = dd?.content_json?.images || {}; const pu = (im.photo && im.photo.url) || (im.logo && im.logo.url) || "";
  return { name: String(f.name || pf?.full_name || "").trim().slice(0, 40), biz: String(f.business || f.company || "").trim().slice(0, 50), mob: String(f.mobile || pf?.phone || "").replace(/\D/g, "").slice(-10), link: slug ? "livecard.in/v/" + slug : "", photo: /^https:\/\//.test(pu) ? pu : "" };
}
async function jobs() {
  const c = await cfg(); if (c.mode === "off" || !c.app_id) return [];
  const d = istDate(), h = istHour();
  const { data: L } = await sb.from("lc_social").select("user_id,on_fb,on_ig,ig_id,hour").eq("enabled", true).eq("status", "ok").not("page_tok_enc", "is", null).lte("hour", h).limit(300);
  const out: any[] = [];
  for (const s of L || []) {
    if (!(await visible(s.user_id))) continue;
    const want = [s.on_fb ? "fb" : "", s.on_ig && s.ig_id ? "ig" : ""].filter(Boolean); if (!want.length) continue;
    const { data: P } = await sb.from("lc_social_posts").select("target,status,tries").eq("user_id", s.user_id).eq("d", d);
    const need = want.filter((t) => !(P || []).some((p: any) => p.target === t && (p.status !== "fail" || p.tries >= 2)));
    if (!need.length) continue;
    const path = `${s.user_id}/${d}-${rnd()}.mp4`; const { data: up } = await sb.storage.from("lc-social").createSignedUploadUrl(path);
    out.push({ uid: s.user_id, d, who: await whoFor(s.user_id), path, up: up?.signedUrl || null });
  }
  return out;
}

// ---------- LiveCard's own accounts ----------
async function runBrand(id: number) {
  const { data: p } = await sb.from("lc_social_brand_posts").select("*").eq("id", id).maybeSingle(); if (!p || !["wait", "run"].includes(p.state)) return p;
  const { data: b } = await sb.from("lc_social_brand").select("*").eq("id", 1).maybeSingle();
  const res: Record<string, any> = { ...(p.res || {}) };
  await sb.from("lc_social_brand_posts").update({ state: "run", updated_at: new Date().toISOString() }).eq("id", id);
  const ptok = b?.page_tok_enc ? await dec(b.page_tok_enc) : "";
  for (const t of p.targets as string[]) {
    if (res[t]?.s === "ok" || res[t]?.s === "fail" || (t === "ig" && res.ig?.cont)) continue;
    try {
      if (t === "fb") { if (!ptok) throw new Error("LiveCard का Facebook पेज नहीं जुड़ा"); res.fb = { s: "ok", id: await fbReel(b.page_id, ptok, p.media_url, p.caption) }; }
      else if (t === "ig") { if (!ptok || !b.ig_id) throw new Error("LiveCard का Instagram नहीं जुड़ा"); res.ig = { s: "wait", cont: await igStart(b.ig_id, ptok, p.media_url, p.caption) }; }
      else if (t === "yt") { if (!b?.yt_tok_enc) throw new Error("YouTube नहीं जुड़ा"); res.yt = { s: "ok", id: await ytUpload(b.yt_tok_enc, p.media_url, p.title || p.caption.split("\n")[0] || "LiveCard", p.caption) }; }
    } catch (e) { res[t] = { s: "fail", err: (e as Error).message }; }
  }
  if (res.ig?.cont && res.ig.s === "wait") {
    try { const r = await igFinish(b.ig_id, ptok, res.ig.cont); if (r.id) res.ig = { s: "ok", id: r.id }; else if (Date.now() - new Date(p.run_at).getTime() > 60 * 60e3) res.ig = { s: "fail", err: "Instagram ने 1 घंटे में वीडियो तैयार नहीं किया" }; }
    catch (e) { res.ig = { s: "fail", err: (e as Error).message }; }
  }
  const S = (p.targets as string[]).map((t) => res[t]?.s || "wait");
  const state = S.includes("wait") ? "run" : S.every((x) => x === "ok") ? "done" : S.some((x) => x === "ok") ? "part" : "fail";
  await sb.from("lc_social_brand_posts").update({ state, res, updated_at: new Date().toISOString() }).eq("id", id);
  return { ...p, state, res };
}
async function cleanup() {
  const { data: L } = await sb.rpc("lc_social_old_media"); const names = (L || []).map((x: any) => typeof x === "string" ? x : x.lc_social_old_media).filter(Boolean);
  if (names.length) await sb.storage.from("lc-social").remove(names); return names.length;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const u = new URL(req.url), tail = u.pathname.replace(/^.*\/lc-social/, "");
  try {
    if (tail === "/fb-cb") return await fbCallback(u);
    if (tail === "/yt-cb") return await ytCallback(u);
    if (tail === "/meta-deauth" || tail === "/meta-delete") {
      const fd = await req.formData().catch(() => null); const o = await signedReq(String(fd?.get("signed_request") || ""));
      if (!o?.user_id) return json({ error: "bad request" }, 400);
      await sb.from("lc_social").delete().eq("fb_uid", String(o.user_id));
      const { data: b } = await sb.from("lc_social_brand").select("fb_uid").eq("id", 1).maybeSingle();
      if (b?.fb_uid === String(o.user_id)) await sb.from("lc_social_brand").update({ fb_uid: null, fb_name: null, user_tok_enc: null, page_id: null, page_name: null, page_tok_enc: null, ig_id: null, ig_user: null }).eq("id", 1);
      const code = "LCD" + rnd().slice(0, 10).toUpperCase().replace(/[^A-Z0-9]/g, "X");
      return tail === "/meta-delete" ? json({ url: `${SITE}/data-deletion/?c=${code}`, confirmation_code: code }) : json({ ok: true });
    }
    if (req.method !== "POST") return json({ ok: true, fn: "lc-social" });
    const b = await req.json().catch(() => ({})); const a = String(b.a || "");

    // cron
    if (a === "tick") {
      const c = await cfg(); if (!c.fn_key || !same(String(c.fn_key), req.headers.get("x-lc-key") || "")) return json({ code: "forbidden" }, 403);
      const { data: due } = await sb.from("lc_social_brand_posts").select("id").in("state", ["wait", "run"]).lte("run_at", new Date(Date.now() + 60e3).toISOString()).order("id").limit(5);
      const br = []; for (const x of due || []) br.push((await runBrand(x.id))?.state);
      return json({ ok: true, brand: br, user: await finishUser(), cleaned: await cleanup() });
    }
    // GitHub Actions runner
    if (a === "jobs" || a === "rpub" || a === "rfin") {
      if (!(await runner(req))) return json({ code: "forbidden" }, 403);
      if (a === "jobs") return json({ ok: true, jobs: await jobs() });
      if (a === "rfin") return json({ ok: true, res: await finishUser() });
      if (!/^[0-9a-f-]{36}\/\d{4}-\d\d-\d\d-[\w-]+\.mp4$/.test(String(b.path)) || !String(b.path).startsWith(String(b.uid) + "/")) return json({ ok: false, error: "path" }, 400);
      return json(await postFor(String(b.uid), String(b.d), String(b.path), String(b.caption || "").slice(0, 2100), "auto"));
    }

    const user = await userOf(req); if (!user) return json({ ok: false, error: "login" }, 401);
    const uid = user.id;
    // LiveCard's own accounts (admin)
    if (a.startsWith("b")) {
      if (!(await isAdmin(uid))) return json({ ok: false, error: "admin" }, 403);
      if (a === "bstart") {
        if (b.kind === "yt") { const c = await cfg(); if (!c.yt_id || !c.yt_secret) return json({ ok: false, error: "notready" });
          return json({ ok: true, url: `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(c.yt_id)}&redirect_uri=${encodeURIComponent(FN + "/yt-cb")}&response_type=code&access_type=offline&prompt=consent&include_granted_scopes=true&scope=${encodeURIComponent(YT_SCOPES)}&state=${encodeURIComponent(await mkState({ u: uid, y: 1 }))}` }); }
        const url = await metaStart({ u: uid, b: 1 }); return json(url ? { ok: true, url } : { ok: false, error: "notready" });
      }
      if (a === "bpages" || a === "bpick") {
        const { data: s } = await sb.from("lc_social_brand").select("user_tok_enc,page_id").eq("id", 1).maybeSingle(); if (!s?.user_tok_enc) return json({ ok: false, error: "notconnected" });
        const L = await pagesOf(await dec(s.user_tok_enc));
        if (a === "bpages") return json({ ok: true, cur: s.page_id, pages: L.map((p) => ({ id: p.id, name: p.name, ig: p.instagram_business_account?.username || null })) });
        const p = L.find((x) => x.id === String(b.page_id)); if (!p) return json({ ok: false, error: "page" }); await savePage("lc_social_brand", { id: 1 }, p); return json({ ok: true });
      }
      if (a === "boff") {
        const z: Record<string, null> = b.kind === "yt" ? { yt_tok_enc: null, yt_channel: null, yt_title: null } : { fb_uid: null, fb_name: null, user_tok_enc: null, page_id: null, page_name: null, page_tok_enc: null, ig_id: null, ig_user: null };
        await sb.from("lc_social_brand").update(z).eq("id", 1); return json({ ok: true });
      }
      if (a === "bup") { const path = `brand/${istDate()}-${rnd()}.mp4`; const { data, error } = await sb.storage.from("lc-social").createSignedUploadUrl(path); if (error) return json({ ok: false, error: error.message }); return json({ ok: true, path, token: data.token, url: MEDIA + path }); }
      if (a === "bpost") {
        const T = (Array.isArray(b.targets) ? b.targets : []).filter((t: string) => ["fb", "ig", "yt"].includes(t));
        if (!T.length || !okMedia(String(b.media_url)) || !String(b.caption || "").trim()) return json({ ok: false, error: "input" });
        const at = b.run_at ? new Date(String(b.run_at)) : new Date(); if (isNaN(+at)) return json({ ok: false, error: "time" });
        const { data: row, error } = await sb.from("lc_social_brand_posts").insert({ created_by: uid, media_url: b.media_url, title: String(b.title || "").slice(0, 100) || null, caption: String(b.caption).slice(0, 2100), targets: T, run_at: at.toISOString() }).select("id").single();
        if (error) return json({ ok: false, error: error.message });
        if (+at <= Date.now() + 60e3) return json({ ok: true, post: await runBrand(row.id) });
        return json({ ok: true, post: { id: row.id, state: "wait" } });
      }
      if (a === "bfin") return json({ ok: true, post: await runBrand(Number(b.id)) });
      return json({ ok: false, error: "action" }, 400);
    }

    // users (own Page)
    if (!(await visible(uid))) return json({ ok: false, error: "hidden" }, 403);
    if (a === "start") { const url = await metaStart({ u: uid }); return json(url ? { ok: true, url } : { ok: false, error: "notready" }); }
    if (a === "pages" || a === "pick") {
      const { data: s } = await sb.from("lc_social").select("user_tok_enc,page_id").eq("user_id", uid).maybeSingle(); if (!s?.user_tok_enc) return json({ ok: false, error: "notconnected" });
      let L: any[] = []; try { L = await pagesOf(await dec(s.user_tok_enc)); } catch (e) { if (e instanceof GErr && e.code === 190) { await failAuth(uid, (e as Error).message); return json({ ok: false, error: "expired" }); } throw e; }
      if (a === "pages") return json({ ok: true, cur: s.page_id, pages: L.map((p) => ({ id: p.id, name: p.name, ig: p.instagram_business_account?.username || null })) });
      const p = L.find((x) => x.id === String(b.page_id)); if (!p) return json({ ok: false, error: "page" }); await savePage("lc_social", { user_id: uid }, p); return json({ ok: true });
    }
    if (a === "off") {
      const { data: s } = await sb.from("lc_social").select("fb_uid,user_tok_enc").eq("user_id", uid).maybeSingle();
      if (s?.user_tok_enc) { try { await fetch(`${G}/${s.fb_uid}/permissions?access_token=${encodeURIComponent(await dec(s.user_tok_enc))}`, { method: "DELETE" }); } catch { /* */ } }
      await sb.from("lc_social").delete().eq("user_id", uid); return json({ ok: true });
    }
    if (a === "up") { const path = `${uid}/${istDate()}-${rnd()}.mp4`; const { data, error } = await sb.storage.from("lc-social").createSignedUploadUrl(path); if (error) return json({ ok: false, error: error.message }); return json({ ok: true, path, token: data.token }); }
    if (a === "post") {
      const path = String(b.path || ""); if (!path.startsWith(uid + "/") || !/^[\w\/-]+\.mp4$/.test(path)) return json({ ok: false, error: "path" }, 400);
      return json(await postFor(uid, istDate(), path, String(b.caption || "").slice(0, 2100), "phone", b.force === true && (await isAdmin(uid))));
    }
    if (a === "fin") return json({ ok: true, res: await finishUser(uid) });
    return json({ ok: false, error: "action" }, 400);
  } catch (e) {
    console.error("lc-social", e);
    return json({ ok: false, error: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
