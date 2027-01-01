// LiveCard: Server-side Daily Post + 12-Rashi Rashifal generator using the existing Anthropic (Claude) API secret.
// Matches lc-trends auth pattern: cron/server passes header `x-lc-key` (= lc_print_cfg.fn_key),
// OR a signed-in Admin calls it with their Supabase JWT.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
function same(a: string, b: string) { if (!a || !b || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
function istDate() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return `${g("year")}-${g("month")}-${g("day")}`;
}

const RASHIS = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const SYS = `You write warm, crisp, positive daily Hindi (Devanagari) content for LiveCard.in, an Indian small-business app.
Return ONLY valid JSON with NO markdown fences and NO extra text:
{
  "daily_post": {
    "title": "Short Hindi title (max 45 chars)",
    "h": "Banner heading (max 50 chars)",
    "m": ["Line 1 warm positive wish/quote in Hindi", "Line 2 business/growth message in Hindi"],
    "th": "suvichar",
    "tag": "#LiveCard #Suvichar"
  },
  "rashifal": [
    // EXACTLY 12 objects in order: मेष, वृषभ, मिथुन, कर्क, सिंह, कन्या, तुला, वृश्चिक, धनु, मकर, कुंभ, मीन
    {
      "stars": 4,
      "main": "2 short positive Hindi sentences",
      "work": "1 short line",
      "money": "1 short line",
      "love": "1 short line",
      "health": "1 short line",
      "upay": "1 simple positive tip",
      "color": "पीला",
      "colorHex": "#f2b705",
      "num": 5,
      "time": "सुबह 10 से 12"
    }
  ]
}
Keep everything respectful, uplifting, general, and completely free of fear/politics/medical claims.`;

async function callClaude(d: string, key: string) {
  const model = Deno.env.get("LC_TT_MODEL") || Deno.env.get("STUDIO_HELP_MODEL") || "claude-haiku-5-5";
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: 4000,
      system: SYS,
      messages: [{ role: "user", content: `Generate today's fresh Hindi Daily Post and 12-Rashi Rashifal for India date ${d} (IST).` }],
    }),
  });
  if (!r.ok) throw new Error(`Anthropic HTTP ${r.status}`);
  const j = await r.json();
  const txt = (j?.content || []).map((b: { text?: string }) => b.text || "").join("").trim();
  const clean = txt.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  return JSON.parse(clean);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sbUrl = Deno.env.get("SUPABASE_URL") || "";
    const svcKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const sb = createClient(sbUrl, svcKey);

    // Auth: either cron x-lc-key matching lc_print_cfg.fn_key, OR signed-in admin JWT
    let allowed = false;
    const xKey = req.headers.get("x-lc-key") || "";
    if (xKey) {
      const { data: pc } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
      if (pc?.fn_key && same(String(pc.fn_key), xKey)) allowed = true;
    }
    if (!allowed) {
      const auth = req.headers.get("authorization") || "";
      if (auth.startsWith("Bearer ")) {
        const uClient = createClient(sbUrl, Deno.env.get("SUPABASE_ANON_KEY") || svcKey, {
          global: { headers: { Authorization: auth } },
        });
        const { data: isAdm } = await uClient.rpc("studio_is_admin");
        if (isAdm === true) allowed = true;
      }
    }
    if (!allowed) return json({ ok: false, error: "forbidden" }, 403);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY") || "";
    if (!apiKey) return json({ ok: false, error: "missing ANTHROPIC_API_KEY" }, 500);

    const body = await req.json().catch(() => ({}));
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(body?.d || "")) ? String(body.d) : istDate();
    const out = await callClaude(d, apiKey);

    const dp = out?.daily_post;
    const rf = out?.rashifal;
    if (!dp?.title || !Array.isArray(rf) || rf.length < 12) {
      return json({ ok: false, error: "incomplete AI output" }, 502);
    }

    const dpRes = await sb.rpc("lc_dp_save", {
      p_d: d,
      p_title: String(dp.title),
      p_h: String(dp.h || dp.title),
      p_m: Array.isArray(dp.m) ? dp.m.slice(0, 3).map(String) : [String(dp.title)],
      p_th: String(dp.th || "suvichar"),
      p_tag: String(dp.tag || "#LiveCard #Suvichar"),
      p_ai: true,
      p_src: "claude",
    });
    if (dpRes.error) return json({ ok: false, error: dpRes.error.message }, 500);

    const normRf = rf.slice(0, 12).map((x: Record<string, unknown>, i: number) => ({
      name: RASHIS[i],
      stars: Math.min(5, Math.max(3, Number(x.stars) || 4)),
      main: String(x.main || ""),
      work: String(x.work || ""),
      money: String(x.money || ""),
      love: String(x.love || ""),
      health: String(x.health || ""),
      upay: String(x.upay || ""),
      color: String(x.color || "पीला"),
      colorHex: /^#[0-9a-fA-F]{6}$/.test(String(x.colorHex || "")) ? String(x.colorHex) : "#f2b705",
      num: Math.min(9, Math.max(1, Number(x.num) || 5)),
      time: String(x.time || "सुबह 10 से 12"),
    }));
    const rfRes = await sb.rpc("lc_rf_save", { p_d: d, p_items: normRf, p_ai: true, p_src: "claude" });
    if (rfRes.error) return json({ ok: false, error: rfRes.error.message }, 500);

    return json({ ok: true, date: d, dp_title: dp.title, rashifal_count: normRf.length });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});
