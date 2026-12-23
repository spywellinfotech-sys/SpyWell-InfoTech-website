// Brevo sender for lc-remind (23 Dec 2026). John: "Agar Zoho Se jate the to vo Brevo se bhijwa do, aage ke liye".
// Replaces the Zoho SMTP sender (smtp.ts, info@spywell.in, blocked for volume). From LiveCard <admin@livecard.in>,
// key from Vault (lc_pr_test_key, service role only). Same small batches as before (lc_mail_room).
export type Mail = { key: string; fromName: string; to: string; subject: string; text: string; html: string; headers?: Record<string, string> };
export const FROM = "admin@livecard.in";
export async function sendMail(m: Mail) {
  if (!m.key) throw new Error("no_brevo_key");
  const body: Record<string, unknown> = { sender: { email: FROM, name: m.fromName || "LiveCard" }, to: [{ email: m.to }], replyTo: { email: FROM, name: "LiveCard" },
    subject: m.subject, htmlContent: m.html, textContent: m.text, tags: ["reminder"] };
  const h: Record<string, string> = {};
  for (const [k, v] of Object.entries(m.headers || {})) if (/^List-Unsubscribe(-Post)?$/i.test(k)) h[k] = v;
  if (Object.keys(h).length) body.headers = h;
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 40000);
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": m.key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(body), signal: ac.signal });
    if (!r.ok) throw new Error("brevo " + r.status + " " + (await r.text()).slice(0, 200));
  } finally { clearTimeout(t); }
}
