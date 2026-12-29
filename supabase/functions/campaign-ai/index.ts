// Campaign Studio: AI text generator (captions, hashtags, announcements, reel scripts, greetings).
// Auth: the caller's Supabase access token is checked by the gateway and forwarded to the DB, so campaign_spend()
// sees the real user. Credits are spent before the call and refunded if the AI call fails.
// Secrets: ANTHROPIC_API_KEY (required), CAMPAIGN_MODEL (optional, default claude-haiku-5-5).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const COST: Record<string, number> = { caption: 1, hashtags: 1, greeting: 1, announcement: 2, reel_script: 3 };
const LANG: Record<string, string> = {
  hi: "Hindi (Devanagari script)",
  en: "English",
  hinglish: "Hinglish (Hindi written in Roman letters, mixed with English words)",
};
const TASK: Record<string, string> = {
  caption: "a short social media caption (2-3 lines) with 2-3 emojis",
  hashtags: "10 relevant hashtags, one line, separated by spaces",
  greeting: "a festival or occasion greeting message (3-4 lines)",
  announcement: "a short public announcement (4-6 lines), clear and respectful",
  reel_script: "a 30-second reel script with 4-5 scenes; each scene has a line for visuals and a line for voice-over",
};
const RULES =
  "Rules: write only what the user's topic supports. Do not invent facts, numbers, dates, quotes, endorsements, awards, or claims about other people or parties. " +
  "Do not write anything defamatory, hateful, or communal. Keep a respectful tone. Return only the content, with no preface.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "login" }, 401);

  const body = await req.json().catch(() => null);
  const kind = typeof body?.kind === "string" && COST[body.kind] ? body.kind : null;
  const lang = typeof body?.lang === "string" && LANG[body.lang] ? body.lang : "hinglish";
  const topic = String(body?.topic ?? "").slice(0, 400).trim();
  if (!kind || topic.length < 3) return json({ error: "input" }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const userDb = createClient(url, anon, { global: { headers: { Authorization: auth } } });

  const spend = await userDb.rpc("campaign_spend", { p_cost: COST[kind], p_reason: kind });
  if (spend.error) return json({ error: "spend_failed" }, 500);
  if (!spend.data?.ok) return json({ error: "no_credits", ...(spend.data || {}) }, 402);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  let text = "";
  let ok = false;
  if (key) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({
          model: Deno.env.get("CAMPAIGN_MODEL") || "claude-haiku-5-5",
          max_tokens: 700,
          system: `You write ${TASK[kind]} in ${LANG[lang]}. ${RULES}`,
          messages: [{ role: "user", content: topic }],
        }),
      });
      if (r.ok) {
        const d = await r.json();
        text = (d.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("\n").trim();
        ok = text.length > 0;
      }
    } catch (_) { ok = false; }
  }

  if (!ok) {
    // refund: the AI did not answer
    const admin = createClient(url, service);
    const { data: who } = await userDb.auth.getUser();
    const id = who?.user?.id;
    if (id) await admin.from("campaign_credit_ledger").insert({ user_id: id, delta: COST[kind], reason: "refund_" + kind });
    return json({ error: "ai_failed" }, 502);
  }

  return json({ text, credits: spend.data });
});
