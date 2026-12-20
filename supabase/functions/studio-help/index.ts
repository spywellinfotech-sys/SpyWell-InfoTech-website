// LiveCard: AI help assistant for app users. Answers "how do I…" questions about the app.
// Auth: any logged-in user. Limit: 15 questions per user per day. Secret: ANTHROPIC_API_KEY. Log: studio_help_log (service role only).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const DAILY = 15;

const GUIDE = `LiveCard (livecard.in) is an Indian app to make a digital visiting card, a mini website and invitation cards, and share them on WhatsApp.
App layout (bottom bar): Home · Directory · + New (big red button) · My Circle · Menu. Top header: scan QR, my QR, chat (messages), notifications bell, refresh.

HOW TO:
- Make a visiting card: tap "+ New" → Visiting card → answer the easy questions (name, mobile, business, city) → pick a design (it moves to the next step by itself) → colours → Publish. Your link looks like livecard.in/v/yourmobile.
- Edit card: Home → My card → "Edit". Change photo/logo in the "Photo and logo" step. Pick several gallery photos at once with "+ Choose photos" (there is a max limit).
- Mini website: in the editor's Design step, turn on "Mini website button on card"; it asks the website details (about, services, photos). Without it you can publish straight away. "View full website" can link to the user's own website.
- Share card: Home → "Share Card" (WhatsApp). Each card also has a QR (header QR button). An NFC card (tap-to-open printed card) can be ordered from Home → Upgrade.
- Invitation card: "+ New" → Invitation → choose the function (wedding, birthday, engagement, griha pravesh, puja, opening, etc.) → fill names, date, venue → design → Publish → share link. Guests can save the function to their phone calendar and get reminders (1 day before and on the day). Settings: ask guest name & mobile before viewing, shagun.
- Insights: on Home next to the card selector tap "📊 Insights" – views today/7 days/total, calls, WhatsApp clicks. Notifications bell shows today's views, new enquiries, functions and follow-ups.
- Info Cards (Home): home address, office address, bank/billing details and saved locations – send any of them in one tap.
- My Circle: cards you saved + your contacts. Add many phone contacts at once ("📇 Add many from phone contacts"). Make collections (rename/delete with "⚙️ Manage"). Follow-up reminders are optional – turn them on per person.
- Saving someone's card: on their card page, the green "👤 Save contact" saves to the phone; the red floating "💾 LiveCard save" saves to My Circle.
- Directory: find business cards by name, business or city. Your card can be listed (Menu → Directory listing).
- Greetings/offers: Menu → create greeting/offer with your name and photo, share free on WhatsApp.
- Car QR: sticker for the car; people scan it to call you without seeing your number.
- Language: the app starts in English; change it from the language option (Hindi, Punjabi, Marathi, Gujarati, Urdu and more). App theme (colours, dark mode): Menu → "🎨 App theme".
- Login: email code (OTP) or Google. New users tap "Sign up". If Google login fails inside Facebook/Instagram, open livecard.in in Chrome.
- App update: the app updates itself; if asked, tap "Update now" and then Install.
- Plans/prices: see the Plans page (livecard.in/plans). Invitation price depends on the function (from ₹199). Some features are free for a limited time.
- Human support: email admin@livecard.in.

RULES: Answer only about LiveCard and how to use it. Give short step-by-step answers (max 6 short lines), simple words, for non-technical users on a phone. Never invent features, prices or numbers that are not above; if unsure, say so and suggest emailing admin@livecard.in. Never ask for passwords, OTP codes, bank or card numbers.`;

const LANGS: Record<string, string> = { hi: "Hindi (Devanagari script)", en: "simple English", pa: "Punjabi (Gurmukhi)", mr: "Marathi", gu: "Gujarati", ur: "Urdu", bn: "Bengali", ta: "Tamil", te: "Telugu", kn: "Kannada", ml: "Malayalam", or: "Odia" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ code: "login" }, 401);
  const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: au, error: ae } = await svc.auth.getUser(token);
  if (ae || !au?.user) return json({ code: "login" }, 401);
  const uid = au.user.id;
  const { data: helpOn } = await svc.rpc("studio_help_on");
  if (helpOn === false) return json({ code: "off" }, 503);

  let body: any;
  try { body = JSON.parse(await req.text()); } catch { return json({ code: "bad_request" }, 400); }
  const q = String(body?.q || "").trim().slice(0, 800);
  if (!q) return json({ code: "empty" }, 400);
  const lang = LANGS[String(body?.lang || "en")] ? String(body.lang) : "en";
  const page = String(body?.page || "").slice(0, 80);
  const hist = Array.isArray(body?.history) ? body.history.slice(-4) : [];
  const qn = q.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, " ").trim().slice(0, 300);

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await svc.from("studio_help_log").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("created_at", since);
  if ((count || 0) >= DAILY) return json({ code: "limit" }, 429);

  // free answer: same or very similar question (no earlier chat) asked before in the same language
  if (!hist.length && qn) {
    const { data: rows } = await svc.from("studio_help_log").select("qn,a").eq("lang", lang).eq("cached", false).not("qn", "is", null)
      .gte("created_at", new Date(Date.now() - 60 * 86400000).toISOString()).order("created_at", { ascending: false }).limit(400);
    const STOP = new Set(["kaise", "kya", "hai", "ho", "me", "mein", "ka", "ki", "ke", "ko", "se", "how", "do", "i", "my", "the", "a", "to", "is", "can", "what", "कैसे", "क्या", "है", "हो", "में", "का", "की", "के", "को", "से", "मैं", "मेरा", "मेरे", "अपना", "करें", "करे", "कर", "please", "plz"]);
    const toks = (t: string) => new Set(t.split(" ").filter((w) => w && !STOP.has(w)));
    const A = toks(qn);
    let best = "", score = 0;
    for (const r of rows || []) {
      if (!r.qn || !r.a) continue;
      if (r.qn === qn) { best = r.a; score = 1; break; }
      const B = toks(r.qn); if (!A.size || !B.size) continue;
      let inter = 0; A.forEach((w) => { if (B.has(w)) inter++; });
      const j = inter / (A.size + B.size - inter);
      if (j > score) { score = j; best = r.a; }
    }
    if (best && (score === 1 || (score >= 0.75 && A.size >= 2))) {
      await svc.from("studio_help_log").insert({ user_id: uid, q, a: best, page, qn, lang, cached: true });
      return json({ a: best, left: Math.max(0, DAILY - (count || 0) - 1), cached: true });
    }
  }
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ code: "off" }, 503);
  const msgs: any[] = [];
  for (const m of hist) {
    const role = m?.r === "a" ? "assistant" : "user";
    const t = String(m?.t || "").slice(0, 800);
    if (!t) continue;
    if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += "\n" + t;
    else msgs.push({ role, content: t });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (msgs.length && msgs[msgs.length - 1].role === "user") msgs.pop();
  msgs.push({ role: "user", content: q });

  const sys = GUIDE + `\n\nReply in ${LANGS[lang]}.` + (page ? ` The user is now on this app screen: ${page}.` : "");
  let answer = "";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: Deno.env.get("STUDIO_HELP_MODEL") || "claude-haiku-5-5", max_tokens: 350, system: sys, messages: msgs }),
    });
    const j = await r.json();
    if (!r.ok) { console.error("help ai", r.status, JSON.stringify(j).slice(0, 300)); return json({ code: "ai" }, 502); }
    answer = (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
  } catch (e) { console.error("help ai", String(e)); return json({ code: "ai" }, 502); }
  if (!answer) return json({ code: "ai" }, 502);
  await svc.from("studio_help_log").insert({ user_id: uid, q, a: answer.slice(0, 4000), page, qn, lang });
  return json({ a: answer, left: Math.max(0, DAILY - (count || 0) - 1) });
});
