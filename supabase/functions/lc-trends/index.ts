// LiveCard "आज के ट्रेंडिंग टॉपिक" (28 Dec 2026).
// Once each morning (cron lc-tt-fetch -> lc_tt_kick, header x-lc-key = lc_print_cfg.fn_key) this reads
//   1) Google Trends India (daily trending searches RSS) - what India is searching for today, and
//   2) for each trend, the news reports Google lists with it - a trend is kept ONLY when at least one
//      report is from an established outlet or an official (.gov.in / .nic.in) site in the list below.
// Topics about politics, crime, deaths, accidents, disasters, disease, gossip, betting and the like are dropped
// (word filter first, then Claude checks again). Claude writes a short Hindi title, 2 lines and a share line in its
// own words (no copied headline or article text, no pictures). If Claude is not available, fixed Hindi templates are
// used for the clearly safe categories only. If Google Trends gives too few safe topics, Google News India sections
// (sports, entertainment, tech, business, science) from the same trusted outlets fill up the list (Claude needed).
// Nothing is saved when fewer than 3 safe topics are found: the app then keeps showing the last good list.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-lc-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
function same(a: string, b: string) { if (!a || !b || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

// trusted outlets (registrable domain -> display name). A report counts only if its URL is on one of these.
const TRUST: Record<string, string> = {
  "timesofindia.indiatimes.com": "The Times of India", "economictimes.indiatimes.com": "The Economic Times", "navbharattimes.indiatimes.com": "Navbharat Times",
  "hindustantimes.com": "Hindustan Times", "livehindustan.com": "Live Hindustan", "ndtv.com": "NDTV", "ndtvprofit.com": "NDTV Profit", "gadgets360.com": "Gadgets 360",
  "indianexpress.com": "The Indian Express", "newindianexpress.com": "The New Indian Express", "thehindu.com": "The Hindu", "thehindubusinessline.com": "BusinessLine",
  "indiatoday.in": "India Today", "aajtak.in": "Aaj Tak", "news18.com": "News18", "moneycontrol.com": "Moneycontrol", "livemint.com": "Mint",
  "business-standard.com": "Business Standard", "financialexpress.com": "Financial Express", "espncricinfo.com": "ESPNcricinfo", "cricbuzz.com": "Cricbuzz",
  "zeenews.india.com": "Zee News", "abplive.com": "ABP Live", "bhaskar.com": "Dainik Bhaskar", "amarujala.com": "Amar Ujala", "jagran.com": "Dainik Jagran",
  "jagranjosh.com": "Jagran Josh", "deccanherald.com": "Deccan Herald", "tribuneindia.com": "The Tribune", "firstpost.com": "Firstpost", "wionews.com": "WION",
  "timesnownews.com": "Times Now", "reuters.com": "Reuters", "bbc.com": "BBC", "bbc.co.uk": "BBC", "theweek.in": "The Week", "outlookindia.com": "Outlook",
  "deccanchronicle.com": "Deccan Chronicle", "telegraphindia.com": "The Telegraph", "dnaindia.com": "DNA", "mid-day.com": "Mid-day",
  "bollywoodhungama.com": "Bollywood Hungama", "olympics.com": "Olympics.com", "icc-cricket.com": "ICC", "bcci.tv": "BCCI", "iplt20.com": "IPL", "fifa.com": "FIFA",
  "sportstar.thehindu.com": "Sportstar", "businesstoday.in": "Business Today", "cnbctv18.com": "CNBC-TV18", "thehansindia.com": "The Hans India",
};
function trustOf(u: string): string | null {
  let h = ""; try { const x = new URL(u); if (x.protocol !== "https:" && x.protocol !== "http:") return null; h = x.hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
  if (/(^|\.)(gov\.in|nic\.in)$/.test(h)) return "सरकारी वेबसाइट";
  for (const d in TRUST) if (h === d || h.endsWith("." + d)) return TRUST[d];
  return null;
}

// topics we never show (checked on the trend word and on every headline)
const BLOCK = new RegExp([
  "politic", "election", "\\bpolls?\\b", "\\bbjp\\b", "congress", "\\baap\\b", "\\btmc\\b", "minister", "\\bmla\\b", "parliament", "lok sabha", "rajya sabha", "\\bmodi\\b", "rahul gandhi",
  "kejriwal", "yogi", "amit shah", "owaisi", "mamata", "\\bcm\\b", "governor", "party", "protest", "murder", "\\bkill", "\\bdead\\b", "death", "\\bdie[sd]?\\b", "passes away", "passed away", "\\brip\\b",
  "funeral", "accident", "crash", "collision", "injur", "rape", "assault", "molest", "arrest", "police", "\\bfir\\b", "court", "verdict", "\\bjail", "\\bbail", "\\bcbi\\b", "\\braid",
  "terror", "blast", "bomb", "shoot", "\\bgun", "\\bwar\\b", "missile", "riot", "violence", "stampede", "collapse", "\\bfire\\b", "blaze", "earthquake",
  "flood", "cyclone", "tsunami", "landslide", "suicide", "scam", "fraud", "divorce", "affair", "dating", "girlfriend", "boyfriend", "breakup", "cheat", "leak", "\\bmms\\b", "nude", "obscene",
  "controvers", "slams", "\\brow\\b", "troll", "outrage", "boycott", "\\bban\\b", "banned", "\\bhate", "abuse", "threat", "kidnap", "missing", "communal", "caste", "virus", "outbreak",
  "pandemic", "covid", "share price", "stock price", "\\bipo\\b", "\\bshares?\\b", "crypto", "bitcoin", "lottery", "satta", "matka", "\\bbet\\b", "betting", "casino", "dream11", "gambl", "adult", "\\bsex", "porn", "drug", "\\bdrunk", "liquor", "dowry", "custody",
  "चुनाव", "मंत्री", "भाजपा", "कांग्रेस", "(^|\\s)सपा(\\s|$)", "बसपा", "(^|\\s)नेता", "विधायक", "सांसद", "हत्या", "मौत", "(^|\\s)मृत", "निधन", "हादसा", "दुर्घटना", "गिरफ्तार", "पुलिस", "अदालत", "कोर्ट", "आतंक",
  "धमाका", "हमला", "युद्ध", "दंगा", "हिंसा", "बलात्कार", "आत्महत्या", "घोटाला", "तलाक", "विवाद", "बाढ़", "भूकंप", "लॉटरी", "सट्टा",
].join("|"), "i");

// category guess from words (used to decide safe categories when Claude is not available)
const CATS: [string, RegExp][] = [
  ["sport", /cricket|\bvs\b|\bv\/s\b|ipl|odi|\bt20|test match|wpl|isl|football|hockey|kabaddi|tennis|badminton|olympic|fifa|chess|wwe|match|score|cup\b|trophy|league|bcci|icc|क्रिकेट|मैच/i],
  ["film", /movie|film|box office|trailer|teaser|ott|netflix|prime video|jiohotstar|hotstar|web series|season \d|bigg boss|song|album|actor|actress|bollywood|tollywood|kollywood|फिल्म|गाना/i],
  ["tech", /iphone|samsung|galaxy|oneplus|pixel|xiaomi|redmi|vivo|oppo|realme|launch|smartphone|\b5g\b|\bai\b|chatgpt|gemini|whatsapp|instagram|android|ios\b|update|laptop|apple|google/i],
  ["biz", /sensex|nifty|stock|share price|\bipo\b|gold rate|gold price|silver rate|petrol|diesel|rupee|budget|gst|rbi|repo rate|bank holiday|upi|income tax|\bitr\b|market/i],
  ["edu", /result|exam|admit card|cbse|icse|\bjee\b|neet|upsc|ssc|cat 20|gate 20|cuet|board|recruitment|vacancy|answer key|syllabus|scholarship/i],
  ["weather", /weather|rain|fog|cold wave|winter|snowfall|\bimd\b|temperature|मौसम|ठंड|कोहरा/i],
  ["fest", /christmas|new year|diwali|holi|eid|lohri|sankranti|pongal|navratri|durga|ganesh|janmashtami|raksha|karwa|chhath|guru nanak|gurpurab|jayanti|festival|त्योहार|पर्व/i],
  ["science", /isro|nasa|spacex|chandrayaan|gaganyaan|aditya|rocket|satellite|eclipse|meteor|comet|space|planet|moon\b|grahan/i],
  ["auto", /\bcar\b|bike|scooter|ev\b|electric vehicle|tata motors|mahindra|maruti|hyundai|kia|toyota|royal enfield|ola electric|ather|tesla/i],
];
const CAT_OK = ["sport", "film", "tech", "biz", "edu", "weather", "fest", "science", "auto", "other"];
const NAME: Record<string, string> = { sport: "खेल", film: "मनोरंजन", tech: "टेक", biz: "कारोबार", edu: "पढ़ाई-नौकरी", weather: "मौसम", fest: "त्योहार", science: "विज्ञान", auto: "गाड़ियाँ", other: "चर्चा में" };
// templates when Claude is not available (word only, never a headline)
const TPL: Record<string, [string, string]> = {
  sport: ["आज खेल प्रेमी इसके बारे में सबसे ज़्यादा जानकारी खोज रहे हैं।", "खेल की दुनिया की आज की बड़ी चर्चा।"],
  film: ["फ़िल्म और मनोरंजन की दुनिया में आज इसकी खूब चर्चा है।", "मनोरंजन की दुनिया में आज का चर्चित नाम।"],
  tech: ["टेक्नोलॉजी में दिलचस्पी रखने वाले आज इसके बारे में खूब खोज रहे हैं।", "टेक की दुनिया की आज की बड़ी चर्चा।"],
  biz: ["कारोबार और पैसों से जुड़ी इस जानकारी को आज लोग खूब खोज रहे हैं।", "कारोबार की दुनिया में आज इसकी चर्चा।"],
  edu: ["छात्र और नौकरी चाहने वाले आज इसकी ताज़ा जानकारी खोज रहे हैं।", "सभी छात्रों को ढेरों शुभकामनाएँ।"],
  weather: ["मौसम से जुड़ी इस जानकारी को आज देशभर में खोजा जा रहा है।", "मौसम का ध्यान रखें, सुरक्षित रहें।"],
  fest: ["त्योहार और परंपरा से जुड़ी इस जानकारी को आज लोग खूब खोज रहे हैं।", "आपको और आपके परिवार को शुभकामनाएँ।"],
  science: ["विज्ञान और अंतरिक्ष से जुड़ी यह बात आज लोगों की दिलचस्पी में है।", "विज्ञान की दुनिया की आज की बड़ी चर्चा।"],
  auto: ["गाड़ियों के शौकीन आज इसके बारे में खूब जानकारी खोज रहे हैं।", "गाड़ियों की दुनिया की आज की चर्चा।"],
};

const dec = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
const tag = (x: string, t: string) => { const m = x.match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">")); return m ? dec(m[1]) : ""; };
const UA = { "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8" };

type Src = { n: string; u: string };
type Cand = { k: string; term: string; traffic: number; heads: string[]; srcs: Src[]; via: "trends" | "news"; cat?: string };

function traffic(s: string) { const m = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([KkMm]?)/); if (!m) return 0; return Math.round(+m[1] * (m[2].toLowerCase() === "k" ? 1e3 : m[2].toLowerCase() === "m" ? 1e6 : 1)); }
function guessCat(t: string) { for (const [c, r] of CATS) if (r.test(t)) return c; return ""; }

async function trends(): Promise<{ list: Cand[]; seen: number; err?: string }> {
  try {
    const out: Cand[] = [], seenT = new Set<string>(); let items: string[] = [], st = 0;
    for (const u of ["https://trends.google.com/trending/rss?geo=IN", "https://trends.google.com/trending/rss?geo=IN&hours=48"]) {
      try { const r = await fetch(u, { headers: UA }); st = r.status; if (r.ok) items = items.concat((await r.text()).split(/<item>/).slice(1)); } catch (_) { /* next */ }
    }
    if (!items.length) return { list: [], seen: 0, err: "trends " + st };
    for (const it of items) {
      const term = tag(it, "title"); if (!term || term.length > 80 || seenT.has(term.toLowerCase())) continue; seenT.add(term.toLowerCase());
      const heads: string[] = [], srcs: Src[] = [];
      for (const ni of it.split(/<ht:news_item>/).slice(1)) {
        const u = tag(ni, "ht:news_item_url"), h = tag(ni, "ht:news_item_title"), n = trustOf(u);
        if (h) heads.push(h);
        if (n && !srcs.some((s) => s.n === n)) srcs.push({ n, u });
      }
      out.push({ k: "t" + out.length, term, traffic: traffic(tag(it, "ht:approx_traffic")), heads: heads.slice(0, 4), srcs: srcs.slice(0, 3), via: "trends" });
    }
    return { list: out, seen: items.length };
  } catch (e) { return { list: [], seen: 0, err: "trends " + String(e).slice(0, 80) }; }
}

async function news(): Promise<Cand[]> {
  const out: Cand[] = [];
  for (const sec of ["SPORTS", "ENTERTAINMENT", "TECHNOLOGY", "BUSINESS", "SCIENCE"]) {
    try {
      const r = await fetch(`https://news.google.com/rss/headlines/section/topic/${sec}?hl=en-IN&gl=IN&ceid=IN:en`, { headers: UA });
      if (!r.ok) continue;
      let n = 0;
      for (const it of (await r.text()).split(/<item>/).slice(1)) {
        const sm = it.match(/<source url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/); if (!sm) continue;
        const src = trustOf(dec(sm[1])); if (!src) continue;
        const h = tag(it, "title").replace(/\s+-\s+[^-]+$/, ""); if (!h) continue;
        out.push({ k: "n" + out.length, term: h, traffic: 0, heads: [h], srcs: [{ n: src, u: "" }], via: "news", cat: { SPORTS: "sport", ENTERTAINMENT: "film", TECHNOLOGY: "tech", BUSINESS: "biz", SCIENCE: "science" }[sec] });
        if (++n >= 8) break;
      }
    } catch (_) { /* next section */ }
  }
  return out;
}

const SYS = `You write short Hindi (Devanagari) items for an Indian small-business app's "आज के ट्रेंडिंग टॉपिक" page. Users read them and may share a post about a topic with their own name on it, so every item must be safe, neutral, positive or informative, and true.
For each candidate you get a search term or headline, a few news headlines about it, and the trusted outlets that reported it.
Return ONLY a JSON array (no other text), one object per candidate, in the same order. For a dropped candidate return just {"k": same k, "keep": false}. For a kept one: {"k": same k, "keep": true, "cat": one of sport|film|tech|biz|edu|weather|fest|science|auto|other, "title": "...", "text": "...", "msg": "..."}.
keep=false if the topic touches politics or politicians, government disputes, crime, police or courts, death, illness, accidents, disasters, war, terrorism, protests, religion or caste disputes, gossip or private life of anyone (relationships, divorce, pregnancy, health), betting or lottery, adult content, alcohol or drugs, money tips, a single company's share price, IPOs, stock or crypto advice, rumours, a website's own page title instead of a real topic, outages or hacking, or anything sad, scary, divisive or not clearly confirmed by the headlines. When unsure, keep=false.
For keep=true:
- title: 2 to 6 Hindi words naming the topic (max 40 characters). Names of people, teams, films and products may be written in Devanagari or kept in English letters if that is how Indians know them (e.g. "iPhone 17", "IPL"). Not a copy of any headline.
- text: exactly 2 short simple Hindi sentences (max 170 characters total) in your own words that say what the topic is and why people are searching for it today. State only what the headlines clearly confirm; no guesses, no numbers or dates unless every headline agrees, no opinions, no copied headline wording.
- msg: 1 short positive line (max 80 characters) a shop owner could put on a greeting-style post about this topic, e.g. good wishes to a team, "नए साल की तैयारी मुबारक", or a friendly line. No promises, no claims, no hashtags, no emoji.
Plain simple Hindi words a village shopkeeper understands. No English sentences.`;

async function claude(c: Cand[], key: string) {
  const body = c.map((x) => ({ k: x.k, topic: x.term, headlines: x.heads.slice(0, 3), outlets: x.srcs.map((s) => s.n) }));
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("LC_TT_MODEL") || Deno.env.get("STUDIO_HELP_MODEL") || "claude-haiku-5-5", max_tokens: 8000, system: SYS, messages: [{ role: "user", content: JSON.stringify(body) }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("ai " + r.status + " " + JSON.stringify(j).slice(0, 160));
  const t = (j.content || []).filter((x: any) => x.type === "text").map((x: any) => x.text).join("");
  const a = t.indexOf("["), z = t.lastIndexOf("]");
  if (a < 0 || z < a) throw new Error("ai no json " + (j.stop_reason || "") + " " + t.slice(0, 80));
  return JSON.parse(t.slice(a, z + 1)) as any[];
}

const clip = (s: unknown, n: number) => String(s || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const title = (s: string) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: pc } = await sb.from("lc_print_cfg").select("fn_key").eq("id", 1).maybeSingle();
  if (!pc?.fn_key || !same(String(pc.fn_key), req.headers.get("x-lc-key") || "")) return json({ code: "forbidden" }, 403);
  let b: any = {}; try { b = await req.json(); } catch (_) { /* empty */ }
  const dry = b.dry === true, d = new Date(Date.now() + 330 * 6e4).toISOString().slice(0, 10);
  const key = Deno.env.get("ANTHROPIC_API_KEY") || "";
  const log: string[] = [];

  const T = await trends(); if (T.err) log.push(T.err);
  let cands = T.list.filter((c) => c.srcs.length > 0 && !BLOCK.test(c.term + " " + c.heads.join(" ")));
  log.push(`trends ${T.seen}, verified+safe words ${cands.length}`);
  cands.sort((a, b2) => b2.traffic - a.traffic);
  cands = cands.slice(0, 30);
  const pool: Cand[] = [...cands];
  if (cands.length < 22 && key) {
    const N = (await news()).filter((c) => !BLOCK.test(c.term));
    log.push(`news extra ${N.length}`);
    pool.push(...N.slice(0, Math.max(0, 40 - pool.length)));
  }

  let items: any[] = [], ai = false;
  if (key && pool.length) {
    try {
      const out = await claude(pool, key); ai = true;
      for (const o of out) {
        const c = pool.find((x) => x.k === o?.k); if (!c || o.keep !== true) continue;
        const cat = CAT_OK.includes(o.cat) ? o.cat : "other";
        const it = { cat, cn: NAME[cat], title: clip(o.title, 44), text: clip(o.text, 220), msg: clip(o.msg, 96), q: clip(c.term, 80), traffic: c.traffic, via: c.via, srcs: c.srcs.map((s) => ({ n: s.n, u: s.u && /^https:\/\//.test(s.u) ? s.u.slice(0, 400) : "" })) };
        if (!it.title || !it.text || BLOCK.test(it.title + " " + it.text + " " + it.msg)) continue;
        if (items.some((y) => y.title === it.title)) continue;
        items.push(it);
      }
    } catch (e) { log.push(String(e).slice(0, 160)); }
  }
  if (!ai) { // templates, clearly safe categories only, trends only
    for (const c of cands) {
      const cat = guessCat(c.term); if (!cat || !TPL[cat] || cat === "biz" || cat === "edu") continue;
      items.push({ cat, cn: NAME[cat], title: clip(title(c.term), 44), text: TPL[cat][0], msg: TPL[cat][1], q: clip(c.term, 80), traffic: c.traffic, via: "trends", srcs: c.srcs, tpl: true });
    }
  }
  // trends first (most searched first), then news fill-ups
  items.sort((a, b2) => (a.via === b2.via ? b2.traffic - a.traffic : a.via === "trends" ? -1 : 1));
  items = items.slice(0, 20).map((x, i) => ({ i, ...x }));
  log.push(`kept ${items.length}${ai ? " (ai)" : " (templates)"}`);

  if (dry) return json({ d, ai, items, log, cands: pool.map((c) => ({ k: c.k, term: c.term, traffic: c.traffic, srcs: c.srcs.map((s) => s.n) })) });
  const ok = items.length >= 3;
  const { error } = await sb.rpc("lc_tt_save", { p_d: d, p_items: ok ? items : null, p_src: T.err ? "news" : "trends", p_ai: ai, p_note: log.join(" | ").slice(0, 600) });
  if (error) return json({ code: "save", msg: error.message, log }, 500);
  return json({ ok, d, n: items.length, ai, log });
});
