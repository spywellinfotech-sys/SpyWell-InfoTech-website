// LiveCard: one-off invite to the Google Play closed-testing tester list (19 Dec 2026).
// Recipients come from table lc_tester_invite (rpc lc_tester_due). Started from SQL: select lc_tester_kick('test'|'send', n).
export const OPTIN = "https://play.google.com/apps/testing/com.spywell.vicard";
export const STORE = "https://play.google.com/store/apps/details?id=com.spywell.vicard";
const SITE = "https://livecard.in";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function buildTester(name: string, email: string, token: string) {
  const first = (name || "").trim().split(/\s+/)[0] || "";
  const subject = `${first ? first + " जी, " : ""}LiveCard ऐप टेस्ट करने का न्योता | Become a LiveCard tester`;
  const unsub = `${SITE}/studio/unsub/?t=${token}`;
  const step = (n: number, t: string) => `<tr><td width="30" valign="top" style="padding:6px 0"><div style="width:24px;height:24px;border-radius:12px;background:#d4141c;color:#fff;font:800 13px/24px Arial,sans-serif;text-align:center">${n}</div></td><td style="padding:6px 0 6px 6px;font:14.5px/1.5 Arial,sans-serif;color:#222">${t}</td></tr>`;
  const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f1ea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1ea"><tr><td align="center" style="padding:18px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #ecd9c6">
<tr><td align="center" style="background:#b30e15;padding:18px 16px 14px"><img src="${SITE}/studio/livecard-stamp.png" width="96" height="96" alt="LiveCard" style="display:block;border:0;border-radius:50%;background:#fff"><div style="font:800 18px Arial,sans-serif;color:#fff;margin-top:8px">LiveCard · डिजिटल विज़िटिंग कार्ड</div></td></tr>
<tr><td style="padding:20px 20px 6px;font:15px/1.6 Arial,sans-serif;color:#222">
<p style="margin:0 0 10px;font-weight:700">${first ? `नमस्ते ${esc(first)} जी,` : "नमस्ते,"}</p>
<p style="margin:0 0 10px">LiveCard का Android ऐप अब <b>Google Play Store</b> पर आ रहा है। अभी यह टेस्टिंग में है, और आपका ईमेल <b>${esc(email)}</b> टेस्टर लिस्ट में जोड़ा गया है। Play Store पर सबके लिए खुलने से पहले Google टेस्टर माँगता है, इसलिए आपकी मदद बहुत काम आएगी।</p>
<p style="margin:14px 0 4px;font:700 15px Arial,sans-serif;color:#7a0a10">बस 3 आसान स्टेप:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${step(1, `नीचे का लाल बटन दबाएँ। फ़ोन में यही Gmail (<b>${esc(email)}</b>) चालू होना चाहिए।`)}
${step(2, `खुले पेज पर <b>"Become a tester"</b> दबाएँ।`)}
${step(3, `फिर <b>"Download it on Google Play"</b> से LiveCard इंस्टॉल करें और कम से कम <b>14 दिन</b> फ़ोन में रखें।`)}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px auto 6px"><tr><td align="center" style="background:#d4141c;border-radius:12px"><a href="${OPTIN}" style="display:inline-block;padding:14px 26px;font:800 17px Arial,sans-serif;color:#ffffff;text-decoration:none">✅ टेस्टर बनें (Become a tester)</a></td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px auto 4px"><tr><td align="center" style="border:2px solid #d4141c;border-radius:12px"><a href="${STORE}" style="display:inline-block;padding:10px 20px;font:800 15px Arial,sans-serif;color:#d4141c;text-decoration:none">▶️ Play Store से इंस्टॉल करें</a></td></tr></table>
<p style="margin:14px 0 0;padding:10px 12px;border-radius:10px;background:#fff8e6;border:1px solid #f3dfa8;font:13.5px/1.5 Arial,sans-serif;color:#5a4300">📌 अगर फ़ोन में LiveCard का पुराना ऐप (APK) पहले से है, तो पहले उसे हटाएँ (Uninstall), फिर Play Store से इंस्टॉल करें। आपका कार्ड सुरक्षित है, बस दोबारा उसी खाते से लॉगिन करें।</p>
</td></tr>
<tr><td style="padding:14px 20px 6px;border-top:1px solid #f0e2d3;font:14px/1.6 Arial,sans-serif;color:#333">
<p style="margin:0 0 6px;font-weight:700">Hello,</p>
<p style="margin:0">The LiveCard Android app is now in testing on Google Play, and your email (${esc(email)}) is on the tester list. Open the <a href="${OPTIN}" style="color:#b30e15">tester link</a> while signed in with this same Google account, tap <b>"Become a tester"</b>, then install LiveCard from <a href="${STORE}" style="color:#b30e15">Google Play</a> and keep it for at least 14 days. If you have the old LiveCard APK installed, uninstall it first. Thank you for helping!</p>
</td></tr>
<tr><td style="padding:16px 20px 20px;border-top:1px solid #f0e2d3;font:12px/1.6 Arial,sans-serif;color:#888;text-align:center">
LiveCard · SpyWell InfoTech · <a href="${SITE}" style="color:#888">livecard.in</a><br>
आपको यह ईमेल इसलिए मिला क्योंकि आपका ईमेल LiveCard की टेस्टर लिस्ट में है।<br>
<a href="${unsub}" style="color:#888">LiveCard के ईमेल बंद करें (Unsubscribe)</a>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${first ? `नमस्ते ${first} जी,` : "नमस्ते,"}

LiveCard का Android ऐप अब Google Play Store पर आ रहा है। अभी यह टेस्टिंग में है, और आपका ईमेल ${email} टेस्टर लिस्ट में जोड़ा गया है। Play Store पर सबके लिए खुलने से पहले Google टेस्टर माँगता है, इसलिए आपकी मदद बहुत काम आएगी।

बस 3 आसान स्टेप:
1. यह लिंक खोलें (फ़ोन में यही Gmail चालू हो): ${OPTIN}
2. "Become a tester" दबाएँ।
3. फिर "Download it on Google Play" से LiveCard इंस्टॉल करें और कम से कम 14 दिन फ़ोन में रखें: ${STORE}

अगर फ़ोन में LiveCard का पुराना ऐप (APK) पहले से है, तो पहले उसे हटाएँ, फिर Play Store से इंस्टॉल करें। आपका कार्ड सुरक्षित है, बस दोबारा उसी खाते से लॉगिन करें।

Hello,
The LiveCard Android app is now in testing on Google Play, and your email (${email}) is on the tester list. Open ${OPTIN} while signed in with this same Google account, tap "Become a tester", then install LiveCard from Google Play and keep it for at least 14 days. If you have the old LiveCard APK installed, uninstall it first. Thank you for helping!

—
LiveCard · SpyWell InfoTech · livecard.in
LiveCard के ईमेल बंद करें (Unsubscribe): ${unsub}
`;
  return { subject, html, text, unsub, token };
}
