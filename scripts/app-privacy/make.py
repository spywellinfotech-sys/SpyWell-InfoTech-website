"""Build bilingual privacy policy pages for SpyWell Android apps.
Run from the repo root: python3 scripts/app-privacy/make.py
Writes public/apps/<slug>/privacy/index.html for every app in apps.json.
"""
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
data = json.load(open(os.path.join(ROOT, "scripts", "app-privacy", "apps.json"), encoding="utf-8"))
EMAIL = "spywellinfotech@gmail.com"
e = html.escape


def ul(items):
    return "<ul>" + "".join(f"<li>{e(i)}</li>" for i in items) + "</ul>"


def page(slug, a):
    name = a["name"]
    perms_en = "".join(f"<li><b>{e(p[0])}</b>: {e(p[2])}</li>" for p in a["perms"]) or "<li>This app does not ask for any special permission.</li>"
    perms_hi = "".join(f"<li><b>{e(p[1])}</b>: {e(p[3])}</li>" for p in a["perms"]) or "<li>यह ऐप कोई ख़ास अनुमति नहीं माँगता।</li>"
    third = "".join(f'<li><a href="{e(u)}" rel="noopener">{e(n)}</a></li>' for n, u in a["third"])
    third_en = f"<h2>Third-party services</h2><ul>{third}</ul>" if third else ""
    third_hi = f"<h2>दूसरी कंपनियों की सेवाएँ</h2><ul>{third}</ul>" if third else ""
    acct_en = a.get("account_en", "")
    acct_hi = a.get("account_hi", "")
    acct_en = f"<h2>Your account and deleting data</h2>{ul(acct_en)}" if acct_en else "<h2>Deleting data</h2><ul><li>All data stays on your phone. Uninstalling the app or clearing its storage deletes it completely.</li></ul>"
    acct_hi = f"<h2>आपका अकाउंट और डेटा हटाना</h2>{ul(acct_hi)}" if acct_hi else "<h2>डेटा हटाना</h2><ul><li>सारा डेटा आपके फ़ोन में ही रहता है। ऐप हटाने या उसका स्टोरेज साफ़ करने से सब पूरी तरह मिट जाता है।</li></ul>"
    title = f"Privacy Policy | {name} | SpyWell InfoTech"
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="Privacy policy of the {e(name)} Android app by SpyWell InfoTech.">
<link rel="canonical" href="https://spywell.in/apps/{slug}/privacy/"><link rel="icon" href="/favicon.png">
<style>
:root{{--b:#0b1f4b;--a:#1f6feb;--m:#5b6475;--l:#e6e8ef}}
*{{box-sizing:border-box}}body{{margin:0;font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,'Noto Sans Devanagari',sans-serif;color:#1a1f2b;background:#f6f8fc}}
header{{background:linear-gradient(135deg,var(--b),var(--a));color:#fff;padding:18px 16px}}header a{{color:#fff;text-decoration:none;font-weight:700}}
.wrap{{max-width:780px;margin:0 auto}}h1{{font-size:26px;margin:6px 0 2px}}.sub{{opacity:.85;font-size:14px}}
main{{max-width:780px;margin:0 auto;padding:16px}}section{{background:#fff;border:1px solid var(--l);border-radius:14px;padding:6px 20px 14px;margin:14px 0}}
h2{{font-size:18px;color:var(--b);margin:18px 0 6px}}li{{margin:4px 0}}a{{color:var(--a)}}.tabs{{display:flex;gap:8px;margin:10px 0 0}}
.tabs a{{background:rgba(255,255,255,.16);padding:6px 14px;border-radius:20px;font-size:14px}}footer{{text-align:center;color:var(--m);font-size:13px;padding:20px}}
</style></head><body>
<header><div class="wrap"><a href="https://spywell.in/">SpyWell InfoTech</a><h1>{e(name)}: Privacy Policy</h1>
<div class="sub">Android app · package {e(a["package"])} · Last updated {e(data["updated"])}</div>
<div class="tabs"><a href="#en">English</a><a href="#hi">हिंदी</a></div></div></header>
<main>
<section id="en">
<p>This policy explains how the <b>{e(name)}</b> Android app ("the app"), made by SpyWell InfoTech, Saharanpur, Uttar Pradesh, India, handles your information.</p>
<h2>What information the app uses</h2>{ul(a["collect_en"])}
<h2>Permissions and why</h2><ul>{perms_en}</ul>
{third_en}
{acct_en}
<h2>Children</h2><ul><li>The app is not directed at children under 13 and does not knowingly collect information from them.</li></ul>
<h2>Security</h2><ul><li>Any data sent over the internet uses encrypted connections (HTTPS).</li></ul>
<h2>Changes</h2><ul><li>If this policy changes, we will update this page and the date above.</li></ul>
<h2>Contact</h2><ul><li>SpyWell InfoTech, 189 Meerpur Gandewer, Behat, Chakrata Road, Saharanpur, Uttar Pradesh, India</li><li>Email: <a href="mailto:{EMAIL}">{EMAIL}</a> · Website: <a href="https://spywell.in">spywell.in</a></li></ul>
</section>
<section id="hi">
<p>यह नीति बताती है कि SpyWell InfoTech, सहारनपुर, उत्तर प्रदेश, भारत का बनाया <b>{e(name)}</b> Android ऐप आपकी जानकारी कैसे संभालता है।</p>
<h2>ऐप कौन-सी जानकारी इस्तेमाल करता है</h2>{ul(a["collect_hi"])}
<h2>अनुमतियाँ और उनकी वजह</h2><ul>{perms_hi}</ul>
{third_hi}
{acct_hi}
<h2>बच्चे</h2><ul><li>यह ऐप 13 साल से कम उम्र के बच्चों के लिए नहीं बना है और जानबूझकर उनसे कोई जानकारी नहीं लेता।</li></ul>
<h2>सुरक्षा</h2><ul><li>इंटरनेट पर भेजा गया कोई भी डेटा सुरक्षित (HTTPS) कनेक्शन से जाता है।</li></ul>
<h2>बदलाव</h2><ul><li>नीति बदलने पर हम यह पेज और ऊपर की तारीख़ बदल देंगे।</li></ul>
<h2>संपर्क</h2><ul><li>SpyWell InfoTech, 189 मीरपुर गंदेवर, बेहट, चकराता रोड, सहारनपुर, उत्तर प्रदेश</li><li>ईमेल: <a href="mailto:{EMAIL}">{EMAIL}</a> · वेबसाइट: <a href="https://spywell.in">spywell.in</a></li></ul>
</section>
</main><footer>© SpyWell InfoTech</footer></body></html>
"""


for slug, a in data["apps"].items():
    d = os.path.join(ROOT, "public", "apps", slug, "privacy")
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(page(slug, a))
    print("wrote", slug)
