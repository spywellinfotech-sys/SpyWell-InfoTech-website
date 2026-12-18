// Hindi blog for livecard.in. Writes public/dyname/blog/ (index + one folder per post)
// and adds the URLs to public/dyname/sitemap.xml without removing existing ones.
// Run: node scripts/make-blog.mjs   Add a new post by adding an object to POSTS (newest first).
import fs from 'fs';
const ROOT = new URL('../public/dyname/', import.meta.url).pathname;
const O = 'https://livecard.in';

const POSTS = [
{slug:'google-par-dukan-kaise-jode', date:'2026-12-14',
 title:'Google पर अपनी दुकान कैसे जोड़ें: Google Business Profile फ़्री में बनाने का तरीका',
 desc:'Google Maps और Search पर अपनी दुकान या बिज़नेस फ़्री में कैसे जोड़ें, बिना दुकान वाले सर्विस बिज़नेस के लिए क्या करें, और ज़्यादा कॉल पाने के आसान तरीके।',
 short:'Google Maps पर दुकान जोड़ने का आसान, फ़्री तरीका, बिना दुकान वाले बिज़नेस के लिए भी।',
 body:`
<p>जब कोई "पास में मोबाइल रिपेयर" या "सहारनपुर में डॉक्टर" Google पर ढूँढता है, तो सबसे ऊपर नक्शे के साथ कुछ दुकानें दिखती हैं। ये दुकानें वहाँ इसलिए हैं क्योंकि उन्होंने अपनी <b>Google Business Profile</b> बनाई है। यह पूरी तरह फ़्री है और फ़ोन से 15–20 मिनट में बन जाती है।</p>

<h2>Google Business Profile क्या है?</h2>
<p>यह Google पर आपके बिज़नेस का पेज है, जो Google Search और Google Maps दोनों पर दिखता है। इसमें आपकी दुकान का नाम, पता या सर्विस एरिया, फ़ोन नंबर, खुलने का समय, फ़ोटो, वेबसाइट और ग्राहकों के रिव्यू होते हैं। ग्राहक वहीं से कॉल कर सकता है या रास्ता देख सकता है।</p>

<h2>बनाने से पहले ये तैयार रखें</h2>
<ul>
<li>एक Gmail अकाउंट, जो आप ख़ुद संभालते हैं।</li>
<li>बिज़नेस का सही नाम, जैसा बोर्ड पर लिखा है। नाम में फ़ालतू शब्द न जोड़ें।</li>
<li>दुकान का पूरा पता और लैंडमार्क, या जिन इलाकों में आप सर्विस देते हैं।</li>
<li>मोबाइल नंबर, जिस पर ग्राहक कॉल करें।</li>
<li>दुकान के अंदर-बाहर की 3–5 साफ़ फ़ोटो।</li>
</ul>

<h2>स्टेप बाय स्टेप तरीका</h2>
<ol>
<li>फ़ोन के ब्राउज़र में <b>business.google.com</b> खोलें और अपने Gmail से साइन इन करें।</li>
<li>बिज़नेस का नाम लिखें। अगर नाम पहले से दिखे तो उसे चुनकर "क्लेम" करें, नहीं तो नया बनाएँ।</li>
<li><b>कैटेगरी</b> चुनें, जैसे "Mobile phone repair shop" या "Clothing store"। सही कैटेगरी से ही सही ग्राहक आते हैं।</li>
<li>पूछा जाए कि ग्राहक आपकी जगह आते हैं या नहीं। दुकान है तो पता डालें और नक्शे पर पिन सही जगह रखें।</li>
<li>फ़ोन नंबर और वेबसाइट डालें। वेबसाइट नहीं है तो अपना <a href="/dyname/free-digital-business-card/">LiveCard डिजिटल कार्ड</a> का लिंक डाल सकते हैं।</li>
<li><b>वेरिफ़िकेशन</b> पूरा करें। Google आपको ख़ुद बताता है कि कौन सा तरीका चलेगा, जैसे दुकान का छोटा वीडियो, फ़ोन या ईमेल। वेरिफ़िकेशन के बाद ही प्रोफ़ाइल सबको दिखती है।</li>
<li>खुलने-बंद होने का समय, फ़ोटो और सेवाओं की लिस्ट भरें।</li>
</ol>

<h2>बिना दुकान वाले बिज़नेस क्या करें?</h2>
<p>इलेक्ट्रीशियन, प्लंबर, ट्यूटर, मेकअप आर्टिस्ट या घर से काम करने वाले भी प्रोफ़ाइल बना सकते हैं। सेटअप में "ग्राहक मेरी जगह नहीं आते" चुनें और <b>सर्विस एरिया</b> में अपने शहर या इलाके डालें। इससे आपका घर का पता Google पर नहीं दिखता, सिर्फ़ इलाका दिखता है।</p>

<h2>ज़्यादा कॉल पाने के 5 आसान तरीके</h2>
<ol>
<li><b>असली फ़ोटो डालें:</b> दुकान का बोर्ड, अंदर का सामान और काम की फ़ोटो। हर महीने कुछ नई जोड़ते रहें।</li>
<li><b>समय सही रखें:</b> त्योहार या छुट्टी पर बदला हुआ समय अपडेट करें, ताकि ग्राहक बंद दुकान पर न पहुँचे।</li>
<li><b>हर ग्राहक से रिव्यू माँगें:</b> काउंटर पर <a href="/dyname/google-review-qr/">Google रिव्यू QR</a> लगाएँ। रिव्यू के बदले छूट या गिफ़्ट न दें, Google इसकी इजाज़त नहीं देता।</li>
<li><b>हर रिव्यू का जवाब दें:</b> अच्छे रिव्यू पर धन्यवाद, और शिकायत पर विनम्र जवाब।</li>
<li><b>नाम और नंबर हर जगह एक जैसा:</b> Google, विज़िटिंग कार्ड, WhatsApp और बोर्ड पर एक ही नाम और नंबर रखें।</li>
</ol>

<h2>अक्सर पूछे जाने वाले सवाल</h2>
<p><b>क्या इसके पैसे लगते हैं?</b> नहीं, Google Business Profile बनाना फ़्री है। कोई कॉल करके पैसे माँगे कि "Google पर ऊपर दिखा देंगे", तो सावधान रहें।</p>
<p><b>कितने दिन में दिखेगी?</b> वेरिफ़िकेशन पूरा होने के बाद आम तौर पर कुछ दिनों में दिखने लगती है। ऊपर आना आपकी कैटेगरी, दूरी, रिव्यू और जानकारी की पूरी होने पर निर्भर करता है।</p>
<p><b>वेबसाइट न हो तो?</b> वेबसाइट ज़रूरी नहीं है। फ़्री <a href="/dyname/mini-website/">मिनी वेबसाइट</a> या डिजिटल कार्ड का लिंक भी डाल सकते हैं।</p>

<div class="box">ख़ुद नहीं बना पा रहे? LiveCard टीम को WhatsApp कीजिए, हम आपका फ़्री डिजिटल कार्ड बनाकर देंगे, जिसका लिंक आप Google प्रोफ़ाइल में डाल सकते हैं।</div>
`},

{slug:'digital-visiting-card-kya-hai', date:'2026-12-14',
 title:'डिजिटल विज़िटिंग कार्ड क्या है? फ़ायदे और फ़्री में बनाने का तरीका',
 desc:'डिजिटल विज़िटिंग कार्ड क्या होता है, छपे कार्ड से कैसे बेहतर है, उसमें क्या-क्या डालें और मोबाइल से 2 मिनट में फ़्री कैसे बनाएँ।',
 short:'छपे कार्ड की जगह एक लिंक और QR: क्या है, क्या डालें और फ़्री कैसे बनाएँ।',
 body:`
<p>पहले हर दुकानदार और प्रोफ़ेशनल के पास कागज़ के विज़िटिंग कार्ड का डिब्बा होता था। आज ग्राहक सबसे पहले WhatsApp पर नंबर माँगता है। <b>डिजिटल विज़िटिंग कार्ड</b> इसी का आसान जवाब है: आपकी पूरी जानकारी एक लिंक और QR कोड पर, जो किसी भी फ़ोन में खुल जाता है।</p>

<h2>डिजिटल विज़िटिंग कार्ड क्या है?</h2>
<p>यह एक छोटा मोबाइल पेज है जिस पर आपका नाम, बिज़नेस, फ़ोन, WhatsApp, पता, नक्शा, फ़ोटो और सेवाएँ होती हैं। इसका अपना लिंक होता है, जैसे <i>livecard.in/v/aapkanaam</i>, और एक QR कोड। लिंक भेजिए या QR स्कैन करवाइए, सामने वाले के फ़ोन में आपका कार्ड खुल जाएगा। उसे कोई ऐप डाउनलोड नहीं करनी पड़ती।</p>

<h2>छपे कार्ड और डिजिटल कार्ड में फ़र्क</h2>
<table>
<tr><th></th><th>छपा कार्ड</th><th>डिजिटल कार्ड</th></tr>
<tr><td>नंबर या पता बदला</td><td>पूरा डिब्बा दोबारा छपवाना</td><td>एक बार एडिट, लिंक वही</td></tr>
<tr><td>किसे दे सकते हैं</td><td>सिर्फ़ जिनसे मिलें</td><td>जिसे भी लिंक भेजें</td></tr>
<tr><td>बटन</td><td>नहीं</td><td>कॉल, WhatsApp, नक्शा, नंबर सेव</td></tr>
<tr><td>खोने का डर</td><td>अक्सर खो जाता है</td><td>WhatsApp चैट में हमेशा रहता है</td></tr>
<tr><td>फ़ोटो और सेवाएँ</td><td>जगह कम</td><td>गैलरी और पूरी लिस्ट</td></tr>
</table>
<p>छपे कार्ड बंद करने की ज़रूरत नहीं है। बहुत से लोग छपे कार्ड पर ही डिजिटल कार्ड का QR छपवा देते हैं।</p>

<h2>कार्ड में क्या-क्या डालें</h2>
<ul>
<li><b>नाम और बिज़नेस का नाम</b>, जैसा बोर्ड पर लिखा है।</li>
<li><b>एक लाइन में काम</b>, जैसे "सभी ब्रांड के मोबाइल रिपेयर, 1 घंटे में"।</li>
<li><b>कॉल और WhatsApp नंबर।</b></li>
<li><b>पता, लैंडमार्क और नक्शे का पिन</b>, ताकि ग्राहक सीधे पहुँचे।</li>
<li><b>खुलने का समय</b> और छुट्टी का दिन।</li>
<li><b>3–5 फ़ोटो</b> दुकान या काम की।</li>
<li><b>Google रिव्यू, Instagram, Facebook</b> के लिंक, अगर हैं।</li>
</ul>

<h2>फ़्री में कैसे बनाएँ (2 मिनट)</h2>
<ol>
<li>फ़ोन में <a href="/studio/?go=visiting">LiveCard Studio</a> खोलें और मोबाइल नंबर से साइन इन करें।</li>
<li>डिज़ाइन चुनें और अपनी जानकारी भरें। हिंदी और अंग्रेज़ी दोनों लिख सकते हैं।</li>
<li>"Publish" दबाएँ। आपका लिंक और QR तैयार है।</li>
<li>लिंक को WhatsApp स्टेटस, Instagram बायो और Google प्रोफ़ाइल में डालें, और QR को काउंटर पर लगाएँ।</li>
</ol>

<h2>कार्ड से ज़्यादा ग्राहक कैसे पाएँ</h2>
<ul>
<li>हर पूछताछ के बाद WhatsApp पर अपना कार्ड लिंक भेजें, ताकि ग्राहक नंबर नाम के साथ सेव कर ले।</li>
<li>बिल, पार्सल बैग और पैम्फलेट पर QR छपवाएँ।</li>
<li>त्योहार पर अपने नाम वाले <a href="/dyname/free-greeting-card/">शुभकामना कार्ड</a> भेजें।</li>
<li>सामान बेचते हैं तो फ़्री <a href="/dyname/mini-store/">मिनी स्टोर</a> जोड़ें और WhatsApp पर ऑर्डर लें।</li>
</ul>

<h2>अक्सर पूछे जाने वाले सवाल</h2>
<p><b>क्या LiveCard फ़्री है?</b> हाँ, अभी LiveCard के सभी प्लान फ़्री हैं, और कार्ड खोलने वाले को कभी पैसे नहीं देने होते।</p>
<p><b>क्या ग्राहक को ऐप चाहिए?</b> नहीं, कार्ड किसी भी फ़ोन के ब्राउज़र में खुलता है।</p>
<p><b>बाद में नंबर बदल सकते हैं?</b> हाँ, कभी भी एडिट करें, लिंक और QR वही रहते हैं।</p>

<div class="box">ख़ुद नहीं बना पा रहे? <a href="/dyname/card-banwaiye/">अपना नाम और नंबर भेजिए</a> या WhatsApp कीजिए, LiveCard टीम आपका कार्ड फ़्री में बनाकर भेज देगी।</div>
`}
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const CSS = `:root{--r:#ED1C24;--rd:#b8121a;--k:#1a1a1a;--m:#6b6b6b;--l:#e6e8ec}*{box-sizing:border-box}body{margin:0;font:17px/1.75 system-ui,-apple-system,Segoe UI,Roboto,'Noto Sans Devanagari',sans-serif;color:var(--k);background:#fff;padding-bottom:76px}header{background:var(--r);color:#fff;padding:12px 16px;display:flex;align-items:center;gap:10px}header img{border-radius:50%;background:#fff}header a{color:#fff;text-decoration:none;font-weight:700}header .sp{margin-left:auto}main{max-width:760px;margin:0 auto;padding:18px 16px 40px}h1{font-size:27px;line-height:1.35;margin:8px 0;color:var(--rd)}h2{font-size:21px;margin:30px 0 8px;color:var(--rd)}.bc,.meta{font-size:13px;color:var(--m)}.bc a{color:var(--m)}a{color:var(--rd)}li{margin:6px 0}table{width:100%;border-collapse:collapse;font-size:15px;margin:10px 0}th,td{border:1px solid var(--l);padding:8px;text-align:left;vertical-align:top}th{background:#fff4f4;color:var(--rd)}.box{background:#fff4f4;border:1px solid #f4c4c6;border-radius:12px;padding:12px 14px;margin:24px 0}.post{border:1px solid var(--l);border-radius:14px;padding:14px;margin:12px 0}.post a{font-weight:700;text-decoration:none;font-size:19px}.post p{margin:6px 0 0;color:var(--m)}.cta{display:inline-block;background:var(--r);color:#fff;text-decoration:none;font-weight:800;padding:13px 28px;border-radius:999px;margin:8px 0}.sticky{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--l);padding:10px 14px;display:flex;justify-content:center;box-shadow:0 -6px 20px rgba(0,0,0,.08);z-index:50}.sticky a{flex:1;max-width:420px;text-align:center;background:var(--r);color:#fff;text-decoration:none;font-weight:800;padding:13px;border-radius:999px}footer{background:#111;color:#bbb;text-align:center;padding:18px 14px;font-size:13px}footer a{color:#fff;margin:0 6px}`;
const HDR = `<header><img src="/dyname/logo.webp" width="32" height="32" alt="LiveCard"><a href="/">LiveCard</a><a class="sp" href="/dyname/blog/">ब्लॉग</a></header>`;
const FTR = `<div class="sticky"><a data-cta="blog_create" href="/studio/?go=visiting">फ़्री कार्ड बनाएँ</a></div>
<footer><a href="/">Home</a><a href="/dyname/blog/">Blog</a><a href="/dyname/plans/">Plans</a><a href="/dyname/privacy/">Privacy</a><a href="/dyname/terms/">Terms</a><div style="margin-top:8px">© LiveCard.in by SpyWell InfoTech</div></footer>
<script src="/dyname/lc-wa.js" defer></script></body></html>`;
// share row under every post: WhatsApp first, then Facebook, X and copy link (links carry utm so visits show by source)
const SB_CSS = `.share{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:18px 0 6px}.share b{font-size:15px;margin-right:2px}.share a,.share button{font:700 14px system-ui,sans-serif;border-radius:999px;padding:9px 14px;text-decoration:none;border:0;cursor:pointer}.share .wa{background:#1ea952;color:#fff}.share .fb{background:#1877f2;color:#fff}.share .x{background:#111;color:#fff}.share .cp{background:#f1f2f4;color:#1a1a1a}`;
function shareBar(title, url) {
  const u = (src) => `${url}?utm_source=${src}&utm_medium=social&utm_campaign=blog_share`;
  const wa = 'https://wa.me/?text=' + encodeURIComponent(title + '\n' + u('whatsapp'));
  const fb = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(u('facebook'));
  const x = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(title) + '&url=' + encodeURIComponent(u('x'));
  return `<div class="share"><b>शेयर करें:</b><a class="wa" data-cta="blog_share_wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a><a class="fb" data-cta="blog_share_fb" href="${esc(fb)}" target="_blank" rel="noopener">Facebook</a><a class="x" data-cta="blog_share_x" href="${esc(x)}" target="_blank" rel="noopener">X</a><button class="cp" type="button" data-u="${esc(u('copy'))}" onclick="var b=this;navigator.clipboard.writeText(b.dataset.u).then(function(){b.textContent='✓ कॉपी हो गया'},function(){prompt('लिंक कॉपी करें',b.dataset.u)})">🔗 लिंक कॉपी</button></div>`;
}
const fmt = d => new Date(d + 'T00:00:00Z').toLocaleDateString('hi-IN', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});

function head(title, desc, url, ld, type = 'article') {
  return `<!doctype html>
<html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${O}/dyname/og.jpg"><meta property="og:site_name" content="LiveCard.in"><meta property="og:locale" content="hi_IN">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${O}/dyname/og.jpg">
<meta name="theme-color" content="#ED1C24"><link rel="icon" href="/dyname/logo.png">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>${CSS}${SB_CSS}</style><script src="/studio/lc-ga.js"></script><script src="/dyname/lc-t.js" defer></script></head><body>
${HDR}`;
}

const BURL = `${O}/blog/`;
fs.mkdirSync(ROOT + 'blog', {recursive: true});
for (const p of POSTS) {
  const url = `${BURL}${p.slug}/`;
  const ld = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'BreadcrumbList', itemListElement: [{'@type': 'ListItem', position: 1, name: 'LiveCard.in', item: O + '/'}, {'@type': 'ListItem', position: 2, name: 'ब्लॉग', item: BURL}, {'@type': 'ListItem', position: 3, name: p.title, item: url}]},
    {'@type': 'BlogPosting', '@id': url, headline: p.title, description: p.desc, inLanguage: 'hi', datePublished: p.date, dateModified: p.date, mainEntityOfPage: url, image: `${O}/dyname/og.jpg`,
     author: {'@type': 'Organization', '@id': O + '/#org', name: 'LiveCard India', url: O + '/'}, publisher: {'@type': 'Organization', '@id': O + '/#org', name: 'LiveCard India', logo: {'@type': 'ImageObject', url: `${O}/logo.png`}}}]};
  const others = POSTS.filter(x => x !== p).map(x => `<div class="post"><a href="/dyname/blog/${x.slug}/">${esc(x.title)}</a><p>${esc(x.short)}</p></div>`).join('');
  const html = head(p.title, p.desc, url, ld) + `
<main>
<div class="bc"><a href="/">Home</a> › <a href="/dyname/blog/">ब्लॉग</a></div>
<article>
<h1>${esc(p.title)}</h1>
<div class="meta">LiveCard टीम · ${fmt(p.date)}</div>
${p.body}
</article>
${shareBar(p.title, url)}
<a class="cta" data-cta="blog_mid" href="/studio/?go=visiting">फ़्री डिजिटल कार्ड बनाएँ</a>
${others ? `<h2>और पढ़ें</h2>${others}` : ''}
</main>
${FTR}`;
  fs.mkdirSync(`${ROOT}blog/${p.slug}`, {recursive: true});
  fs.writeFileSync(`${ROOT}blog/${p.slug}/index.html`, html);
}
const ild = {'@context': 'https://schema.org', '@type': 'Blog', '@id': BURL, url: BURL, name: 'LiveCard ब्लॉग', inLanguage: 'hi',
  blogPost: POSTS.map(p => ({'@type': 'BlogPosting', headline: p.title, url: `${BURL}${p.slug}/`, datePublished: p.date}))};
fs.writeFileSync(`${ROOT}blog/index.html`, head('LiveCard ब्लॉग – दुकान और बिज़नेस को ऑनलाइन बढ़ाने के आसान तरीके', 'डिजिटल विज़िटिंग कार्ड, Google पर दुकान, WhatsApp से ग्राहक और छोटे बिज़नेस को ऑनलाइन बढ़ाने पर आसान हिंदी लेख।', BURL, ild, 'website') + `
<main>
<div class="bc"><a href="/">Home</a> › ब्लॉग</div>
<h1>LiveCard ब्लॉग</h1>
<p>दुकान, क्लिनिक, कोचिंग और हर छोटे बिज़नेस को ऑनलाइन आगे बढ़ाने के आसान तरीके, सीधी हिंदी में।</p>
${POSTS.map(p => `<div class="post"><a href="/dyname/blog/${p.slug}/">${esc(p.title)}</a><p>${esc(p.short)}</p><div class="meta">${fmt(p.date)}</div></div>`).join('\n')}
</main>
${FTR}`);

let sm = fs.readFileSync(ROOT + 'sitemap.xml', 'utf8');
const urls = [BURL, ...POSTS.map(p => `${BURL}${p.slug}/`)];
const add = urls.filter(u => !sm.includes(`<loc>${u}</loc>`)).map(u => `<url><loc>${u}</loc><lastmod>${POSTS[0].date}</lastmod><changefreq>${u === BURL ? 'weekly' : 'monthly'}</changefreq><priority>0.7</priority></url>`);
if (add.length) sm = sm.replace('</urlset>', add.join('\n') + '\n</urlset>');
fs.writeFileSync(ROOT + 'sitemap.xml', sm);
console.log('blog posts', POSTS.length, 'added to sitemap', add.length);
