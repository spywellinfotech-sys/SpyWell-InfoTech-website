// LiveCard features listed in the reminder email (only things that exist on livecard.in, 18 Dec 2026)
const FEAT: [string, string, string][] = [
  ["🪪", "डिजिटल विज़िटिंग कार्ड", "एक लिंक में कॉल, WhatsApp, लोकेशन बटन, WhatsApp पर किसी को भी भेजें"],
  ["🌐", "मिनी वेबसाइट", "आपकी सेवाएँ, फ़ोटो गैलरी और खुलने का समय एक पेज पर"],
  ["🛍️", "मिनी स्टोर", "अपने प्रोडक्ट और सेवाएँ कीमत के साथ दिखाएँ"],
  ["💌", "इनविटेशन कार्ड", "शादी और हर फ़ंक्शन का डिजिटल निमंत्रण"],
  ["🎉", "ग्रीटिंग / ऑफ़र पोस्टर", "त्योहार की बधाई और ऑफ़र आपके नाम-नंबर के साथ"],
  ["📇", "CRM और Buy Leads", "अपने ग्राहकों की लिस्ट रखें और नए ग्राहक पाएँ"],
  ["🔍", "बिज़नेस डायरेक्टरी", "आपके शहर के लोग आपका काम खोजकर आप तक पहुँचें"],
  ["⭐", "Google रिव्यू QR और गाड़ी कॉल QR", "पोस्टर से रिव्यू पाएँ, गाड़ी पर QR से लोग सीधे कॉल करें"],
  ["💳", "QR / NFC स्मार्ट कार्ड", "छूते ही आपका कार्ड फ़ोन पर खुल जाए"],
  ["📊", "कार्ड इनसाइट", "देखें कितने लोगों ने आपका कार्ड खोला"],
  ["🎁", "Refer & Earn", "दोस्तों को जोड़ें और Reward Points कमाएँ"],
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function featuresHtml(btnHref: string, btnText: string) {
  return `<tr><td style="padding:6px 20px 4px">
<p style="margin:10px 0 8px;font:800 16px Arial,sans-serif;color:#7a0a10">LiveCard पर आपको ये सब मिलता है:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">` +
    FEAT.map(([i, t, d]) => `<tr><td width="34" valign="top" style="font:20px Arial,sans-serif;padding:7px 0">${i}</td><td style="padding:7px 0;border-bottom:1px solid #f3e6e6;font:14px/1.45 Arial,sans-serif;color:#222"><b>${esc(t)}</b><br><span style="color:#666;font-size:12.5px">${esc(d)}</span></td></tr>`).join("") +
    `</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px auto 4px"><tr><td align="center" style="border:2px solid #d4141c;border-radius:12px"><a href="${btnHref}" style="display:inline-block;padding:11px 22px;font:800 15px Arial,sans-serif;color:#d4141c;text-decoration:none">${btnText}</a></td></tr></table>
</td></tr>`;
}

export function featuresText() {
  return "LiveCard पर आपको ये सब मिलता है:\n" + FEAT.map(([i, t, d]) => `${i} ${t}: ${d}`).join("\n") + "\n\n";
}
