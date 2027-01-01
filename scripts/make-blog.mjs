// Hindi blog for livecard.in. Writes public/dyname/blog/ (index + one folder per post)
// and adds the URLs to public/dyname/sitemap.xml without removing existing ones.
// Run: node scripts/make-blog.mjs   Add a new post by adding an object to POSTS (newest first).
import fs from 'fs';
const ROOT = new URL('../public/dyname/', import.meta.url).pathname;
const O = 'https://livecard.in';

const POSTS = [
{slug:'visiting-card-design-kaise-chune', date:'2026-12-25',
 title:'विज़िटिंग कार्ड डिज़ाइन कैसे चुनें: रंग, फ़ॉर्मेट, साइज़ और क्या लिखें',
 desc:'अच्छा विज़िटिंग कार्ड डिज़ाइन कैसे चुनें: कौन सा रंग किस बिज़नेस पर जँचता है, कार्ड में क्या और किस क्रम में लिखें, सही साइज़, और मोबाइल से फ़्री में डिज़ाइन कैसे बनाएँ।',
 short:'रंग, फ़ॉर्मेट, साइज़ और लिखने का सही क्रम, ताकि आपका कार्ड एक नज़र में समझ आए।',
 body:`
<p>विज़िटिंग कार्ड देखने वाला उसे 2-3 सेकंड ही देखता है। इतने में उसे समझ आना चाहिए कि आप कौन हैं, क्या काम करते हैं और आपसे कैसे बात करें। अच्छा डिज़ाइन यही काम आसान करता है।</p>

<h2>1. रंग अपने काम के हिसाब से चुनिए</h2>
<ul>
<li><b>हरा या फ़िरोज़ी:</b> डॉक्टर, क्लिनिक, खाने-पीने और ऑर्गेनिक सामान के लिए।</li>
<li><b>नीला या गहरा नीला:</b> CA, बैंक, इंश्योरेंस, ऑफ़िस और IT के लिए।</li>
<li><b>लाल या नारंगी:</b> दुकान, ऑफ़र और जल्दी ध्यान खींचने वाले काम के लिए।</li>
<li><b>काला-गोल्ड:</b> ज्वेलर, प्रॉपर्टी और प्रीमियम सर्विस के लिए।</li>
<li><b>गुलाबी या बैंगनी:</b> ब्यूटी पार्लर, बुटीक और इवेंट के काम के लिए।</li>
</ul>
<p>LiveCard के डिजिटल कार्ड में ये सब मिलाकर 10 रंग की थीम हैं, जिन्हें आप कभी भी बदल सकते हैं। लिंक और QR वही रहते हैं।</p>

<h2>2. सही क्रम में लिखिए</h2>
<ol>
<li>सबसे ऊपर और सबसे बड़ा: आपका नाम या दुकान का नाम</li>
<li>उसके नीचे: आपका काम, जैसे "मोबाइल रिपेयर · एक्सेसरीज़"</li>
<li>मोबाइल और WhatsApp नंबर (तीन नंबर से एक साफ़ नंबर बेहतर)</li>
<li>पता या इलाका</li>
<li>एक लाइन जो याद रहे, जैसे "उसी दिन रिपेयर" या "20 साल का अनुभव"</li>
<li>QR कोड, ताकि लोग स्कैन करके नंबर सेव कर लें</li>
</ol>
<p>अलग-अलग काम के तैयार टेम्पलेट <a href="/dyname/visiting-card-format/">विज़िटिंग कार्ड फ़ॉर्मेट</a> पेज पर हैं।</p>

<h2>3. लोगो या फ़ोटो</h2>
<p>दुकान और कंपनी के लिए लोगो अच्छा रहता है। डॉक्टर, वकील, एजेंट और फ़्रीलांसर के लिए साफ़ चेहरे वाली फ़ोटो से भरोसा बढ़ता है।</p>

<h2>4. छपवाना है तो साइज़ का ध्यान रखिए</h2>
<p>भारत में आम विज़िटिंग कार्ड 3.5 × 2 इंच (लगभग 89 × 51 mm) का होता है, और PVC कार्ड ATM कार्ड जितना, 85.6 × 54 mm। किनारे से कम से कम 3 mm अंदर ही नाम और नंबर रखें। पूरी जानकारी <a href="/dyname/visiting-card-size/">विज़िटिंग कार्ड साइज़</a> पेज पर है।</p>

<h2>5. डिजिटल कार्ड भी बनाइए</h2>
<p>छपे कार्ड पर नंबर बदला तो पूरा डिब्बा बेकार। <a href="/dyname/visiting-card-design/">LiveCard पर कार्ड डिज़ाइन</a> कीजिए: मोबाइल से 2 मिनट में, कॉल, WhatsApp और रास्ते के बटन के साथ। डिजिटल कार्ड अभी फ़्री है। हाथ में देने के लिए <a href="/dyname/store/pvc-smart-card/">PVC कार्ड ₹299</a> या <a href="/dyname/store/nfc-smart-card/">NFC कार्ड ₹499</a> मँगा सकते हैं, जिनकी पूरे भारत में डिलीवरी शुल्क अलग से है। छपे कार्ड LiveCard के अपने लाल-सफ़ेद डिज़ाइन में आपके नाम, QR और LiveCard ID के साथ बनते हैं।</p>

<h2>अक्सर पूछे जाने वाले सवाल</h2>
<p><b>क्या विज़िटिंग कार्ड डिज़ाइन फ़्री में बन सकता है?</b> हाँ, LiveCard पर डिजिटल कार्ड का डिज़ाइन और शेयर करना अभी फ़्री है।</p>
<p><b>क्या कार्ड हिंदी में बन सकता है?</b> हाँ, हिंदी, अंग्रेज़ी या दोनों में।</p>
<p><b>बाद में रंग या जानकारी बदल सकते हैं?</b> हाँ, कभी भी। लिंक और QR वही रहते हैं।</p>
`},

{slug:'visiting-card-kaise-banaye', date:'2026-12-22',
 title:'विज़िटिंग कार्ड कैसे बनाएँ? मोबाइल से फ़्री डिजिटल, PVC और NFC कार्ड बनाने का तरीका',
 desc:'मोबाइल से विज़िटिंग कार्ड कैसे बनाएँ: कार्ड पर क्या लिखें, डिज़ाइन कैसे चुनें, फ़्री डिजिटल कार्ड, ₹299 का PVC कार्ड और ₹499 का NFC कार्ड, पूरी जानकारी हिंदी में।',
 short:'कार्ड पर क्या लिखें, डिज़ाइन कैसे चुनें और मोबाइल से 2 मिनट में कार्ड कैसे बनाएँ।',
 body:`
<p>विज़िटिंग कार्ड आपके काम की पहली पहचान है। ग्राहक कार्ड देखकर ही तय करता है कि आपको याद रखे या नहीं। आजकल विज़िटिंग कार्ड तीन तरह के बनते हैं: <b>डिजिटल कार्ड</b> (लिंक और QR), <b>PVC कार्ड</b> (ATM कार्ड जैसा मज़बूत) और <b>NFC कार्ड</b> (फ़ोन से छुआते ही खुलने वाला)। इस लेख में तीनों बनाने का आसान तरीका है।</p>

<h2>विज़िटिंग कार्ड पर क्या-क्या लिखें</h2>
<ul>
<li><b>नाम और काम:</b> आपका नाम, दुकान या कंपनी का नाम, और एक लाइन में आप क्या करते हैं।</li>
<li><b>मोबाइल और WhatsApp नंबर:</b> वही नंबर जिस पर आप सच में जवाब देते हैं।</li>
<li><b>पता और लैंडमार्क:</b> दुकान है तो पूरा पता, नहीं तो सिर्फ़ इलाका।</li>
<li><b>लोगो या फ़ोटो:</b> लोगो न हो तो अपनी साफ़ फ़ोटो।</li>
<li><b>ईमेल, वेबसाइट, सोशल लिंक:</b> जो हों, वही डालें।</li>
<li><b>QR कोड:</b> स्कैन करते ही नंबर सेव हो जाए, यही आज का सबसे काम का हिस्सा है।</li>
</ul>

<h2>मोबाइल से डिजिटल विज़िटिंग कार्ड बनाने के स्टेप</h2>
<ol>
<li>फ़ोन में <a href="/studio/?go=visiting">livecard.in/studio</a> खोलें और मोबाइल नंबर से साइन इन करें।</li>
<li>अपने काम के हिसाब से डिज़ाइन चुनें: दुकान, डॉक्टर, एजेंट, प्रोफ़ेशनल वगैरह।</li>
<li>नाम, नंबर, पता, लोगो और सर्विस भरें। हिंदी और अंग्रेज़ी दोनों में लिख सकते हैं।</li>
<li><b>पब्लिश</b> दबाएँ। आपका कार्ड अपने लिंक (जैसे livecard.in/v/LC1234567) और QR कोड के साथ तैयार है।</li>
<li>लिंक WhatsApp पर भेजें और QR काउंटर, बिल या बोर्ड पर लगाएँ।</li>
</ol>
<p>डिजिटल कार्ड अभी फ़्री है। नंबर या पता बदले तो कार्ड में बदल दीजिए, वही लिंक और वही QR नई जानकारी दिखाएगा।</p>

<h2>छपा हुआ कार्ड चाहिए? PVC या NFC</h2>
<table><tr><th>कार्ड</th><th>कीमत</th><th>किसके लिए</th></tr>
<tr><td>डिजिटल विज़िटिंग कार्ड</td><td>अभी फ़्री</td><td>WhatsApp, Instagram, Google प्रोफ़ाइल पर शेयर करने के लिए</td></tr>
<tr><td><a href="/dyname/pvc-visiting-card/">PVC विज़िटिंग कार्ड</a></td><td>₹299</td><td>हाथ में देने के लिए मज़बूत कार्ड, आपके QR के साथ</td></tr>
<tr><td><a href="/dyname/nfc-visiting-card/">NFC विज़िटिंग कार्ड</a></td><td>₹499</td><td>फ़ोन से छुआते ही कार्ड खुले, QR भी साथ में</td></tr></table>
<p>दोनों छपे कार्ड पर ✔ Verified टैग होता है और ऑफ़िस में लगाने के लिए QR स्टिकर साथ आता है। <a href="/dyname/store/">LiveCard स्टोर</a> से ऑनलाइन भुगतान करके मँगाइए, पूरे भारत में डिलीवरी शुल्क अलग से है।</p>

<h2>अच्छे कार्ड के 5 टिप्स</h2>
<ol>
<li>ज़्यादा जानकारी न भरें, जो ग्राहक के काम की हो वही रखें।</li>
<li>नाम बड़ा और साफ़ रखें, रंग दो-तीन से ज़्यादा न हों।</li>
<li>हर जगह एक ही नंबर और नाम रखें: कार्ड, बोर्ड, Google और WhatsApp पर।</li>
<li>QR को कम से कम 2 सेंटीमीटर बड़ा छापें, ताकि आसानी से स्कैन हो।</li>
<li>कार्ड बनाकर ख़ुद अपने फ़ोन से स्कैन करके देखें कि सब बटन चल रहे हैं।</li>
</ol>

<h2>अक्सर पूछे जाने वाले सवाल</h2>
<p><b>क्या फ़्री में विज़िटिंग कार्ड बन सकता है?</b> हाँ, LiveCard पर डिजिटल विज़िटिंग कार्ड अभी फ़्री है। PVC (₹299) और NFC (₹499) छपे कार्ड पैसे वाले हैं।</p>
<p><b>क्या कंप्यूटर चाहिए?</b> नहीं, सब कुछ मोबाइल से हो जाता है।</p>
<p><b>कार्ड देखने वाले को ऐप डाउनलोड करना होगा?</b> नहीं, कार्ड किसी भी फ़ोन के ब्राउज़र में खुलता है।</p>

<div class="box">ख़ुद बनाने का समय नहीं? <a href="/dyname/card-banwaiye/">अपना नाम और नंबर भेजिए</a>, LiveCard टीम आपका डिजिटल कार्ड बनाकर देगी।</div>
`},

{slug:'nfc-card-kya-hai', date:'2026-12-22',
 title:'NFC कार्ड क्या है? NFC विज़िटिंग कार्ड कैसे काम करता है, कीमत और फ़ायदे',
 desc:'NFC कार्ड क्या होता है, NFC विज़िटिंग कार्ड फ़ोन से छुआते ही कैसे खुलता है, किन फ़ोन में चलता है, और LiveCard NFC कार्ड ₹499 में क्या मिलता है।',
 short:'फ़ोन से छुआते ही खुलने वाला NFC विज़िटिंग कार्ड कैसे काम करता है और किन फ़ोन में चलता है।',
 body:`
<p>NFC का पूरा नाम है <b>Near Field Communication</b>। यह एक छोटी चिप होती है जो पास लाने पर फ़ोन से बात कर लेती है। मेट्रो कार्ड और टैप करके पेमेंट करने वाले कार्ड इसी से चलते हैं। NFC विज़िटिंग कार्ड में यही चिप होती है, जिसमें आपके डिजिटल कार्ड का लिंक लिखा होता है।</p>

<h2>NFC विज़िटिंग कार्ड कैसे काम करता है</h2>
<ol>
<li>आप अपना कार्ड सामने वाले के फ़ोन के पीछे छुआते हैं।</li>
<li>फ़ोन चिप में लिखा लिंक पढ़ता है और स्क्रीन पर आपका कार्ड खोलने को कहता है।</li>
<li>आपका डिजिटल कार्ड खुलता है: कॉल, WhatsApp, रास्ता और नंबर सेव करने के बटन के साथ।</li>
</ol>
<p>सामने वाले को कोई ऐप डाउनलोड नहीं करना पड़ता। जिन फ़ोन में NFC बंद है या नहीं है, उनके लिए कार्ड पर छपा <a href="/dyname/qr-code-visiting-card/">QR कोड</a> स्कैन कर सकते हैं।</p>

<h2>किन फ़ोन में चलता है</h2>
<ul>
<li>ज़्यादातर नए Android फ़ोन में NFC होता है। सेटिंग में <b>NFC</b> चालू होना चाहिए।</li>
<li>नए iPhone (iPhone XS और उसके बाद वाले) NFC टैग पढ़ लेते हैं।</li>
<li>जिस फ़ोन में NFC न हो, वहाँ QR कोड से वही कार्ड खुलता है।</li>
</ul>

<h2>NFC कार्ड के फ़ायदे</h2>
<ul>
<li><b>एक टैप में कॉन्टैक्ट:</b> मीटिंग या दुकान पर नंबर बोलने-लिखने की ज़रूरत नहीं।</li>
<li><b>जानकारी बदले तो नया कार्ड नहीं:</b> चिप में लिंक है, कार्ड की जानकारी आप कभी भी बदल सकते हैं।</li>
<li><b>अलग पहचान:</b> ग्राहक को टैप करके कार्ड खुलना याद रहता है।</li>
<li><b>गिनती:</b> LiveCard में देख सकते हैं कि कितनी बार NFC से कार्ड खुला।</li>
</ul>

<h2>LiveCard NFC कार्ड की कीमत</h2>
<p><a href="/dyname/store/nfc-smart-card/">LiveCard NFC स्मार्ट कार्ड</a> की कीमत <b>₹499</b> है। इसमें मज़बूत PVC कार्ड के अंदर NFC चिप, कार्ड पर आपका QR कोड, ✔ Verified टैग और ऑफ़िस में लगाने के लिए QR स्टिकर मिलता है। सिर्फ़ QR वाला कार्ड चाहिए तो <a href="/dyname/pvc-visiting-card/">PVC कार्ड ₹299</a> का है। आपका डिजिटल कार्ड अभी फ़्री है।</p>

<h2>अक्सर पूछे जाने वाले सवाल</h2>
<p><b>क्या NFC कार्ड को चार्ज करना पड़ता है?</b> नहीं, इसमें बैटरी नहीं होती। फ़ोन पास आते ही चिप काम करती है।</p>
<p><b>क्या NFC कार्ड से कोई मेरा डेटा चुरा सकता है?</b> चिप में सिर्फ़ आपके कार्ड का लिंक होता है, वही जानकारी जो आप सबको दिखाना चाहते हैं।</p>
<p><b>नंबर बदल गया तो?</b> अपना डिजिटल कार्ड एडिट कीजिए, वही NFC कार्ड नया नंबर दिखाएगा।</p>
`},

{slug:'pvc-ya-paper-visiting-card', date:'2026-12-22',
 title:'PVC विज़िटिंग कार्ड या कागज़ का कार्ड: कौन सा बेहतर है? कीमत और फ़र्क',
 desc:'PVC विज़िटिंग कार्ड और कागज़ के विज़िटिंग कार्ड में क्या फ़र्क है, कौन ज़्यादा चलता है, QR वाले PVC कार्ड के फ़ायदे और LiveCard PVC कार्ड ₹299 की जानकारी।',
 short:'कागज़ का कार्ड या मज़बूत PVC कार्ड, आपके काम के लिए कौन सा सही है।',
 body:`
<p>ज़्यादातर दुकानदार और प्रोफ़ेशनल आज भी कागज़ के विज़िटिंग कार्ड छपवाते हैं। पर कागज़ का कार्ड जेब में मुड़ जाता है, पानी से ख़राब होता है, और नंबर बदलते ही पूरा डिब्बा बेकार हो जाता है। इसीलिए अब बहुत लोग <b>PVC विज़िटिंग कार्ड</b> बनवा रहे हैं।</p>

<h2>PVC कार्ड क्या होता है?</h2>
<p>PVC एक मज़बूत प्लास्टिक है। ATM कार्ड, आधार PVC कार्ड और ऑफ़िस ID कार्ड इसी से बनते हैं। PVC विज़िटिंग कार्ड इसी साइज़ और मज़बूती का होता है, जिस पर आपकी जानकारी दोनों तरफ़ छपती है।</p>

<h2>कागज़ और PVC कार्ड में फ़र्क</h2>
<table><tr><th></th><th>कागज़ का कार्ड</th><th>LiveCard PVC कार्ड</th></tr>
<tr><td>मज़बूती</td><td>मुड़ता और फटता है</td><td>ATM कार्ड जैसा मज़बूत</td></tr>
<tr><td>नंबर या पता बदले</td><td>दोबारा छपवाना पड़ता है</td><td>डिजिटल कार्ड बदलिए, छपा QR नई जानकारी दिखाएगा</td></tr>
<tr><td>QR स्कैन</td><td>आम तौर पर नहीं</td><td>आपका अपना QR, स्कैन करते ही कॉल और WhatsApp बटन</td></tr>
<tr><td>भरोसा</td><td>सादा कार्ड</td><td>✔ Verified टैग</td></tr>
<tr><td>किसके लिए अच्छा</td><td>बहुत ज़्यादा संख्या में बाँटना</td><td>ख़ास ग्राहक, मीटिंग, पहली मुलाक़ात</td></tr></table>

<h2>कौन सा चुनें?</h2>
<ul>
<li>अगर आपको सैकड़ों कार्ड बाँटने हैं, तो कागज़ के कार्ड पर अपना <a href="/dyname/qr-code-visiting-card/">LiveCard QR</a> छपवा लीजिए।</li>
<li>अगर आप अपनी जेब के लिए एक मज़बूत, अलग दिखने वाला कार्ड चाहते हैं, तो <a href="/dyname/pvc-visiting-card/">PVC कार्ड</a> लीजिए।</li>
<li>अगर आप चाहते हैं कि फ़ोन से छुआते ही कार्ड खुले, तो <a href="/dyname/nfc-visiting-card/">NFC कार्ड</a> लीजिए।</li>
</ul>

<h2>LiveCard PVC कार्ड में क्या मिलता है</h2>
<p><a href="/dyname/store/pvc-smart-card/">LiveCard PVC स्मार्ट कार्ड</a> <b>₹299</b> का है: आपकी जानकारी के साथ दोनों तरफ़ छपा मज़बूत कार्ड, आपका अपना QR कोड, ✔ Verified टैग और ऑफ़िस के लिए QR स्टिकर। भुगतान Razorpay से (UPI, कार्ड, नेट बैंकिंग), डिलीवरी शुल्क अलग से। डिजिटल कार्ड अभी फ़्री है।</p>

<h2>अक्सर पूछे जाने वाले सवाल</h2>
<p><b>PVC कार्ड पर कौन सी जानकारी छपती है?</b> आपके LiveCard डिजिटल कार्ड की जानकारी और आपका अपना QR कोड, इसलिए पहले फ़्री डिजिटल कार्ड बनाइए, फिर स्टोर से PVC कार्ड मँगाइए।</p>
<p><b>नंबर बदल गया तो PVC कार्ड बेकार हो जाएगा?</b> नहीं, डिजिटल कार्ड में नया नंबर डालिए, छपा हुआ QR नया नंबर दिखाएगा।</p>
`},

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
<p>यह एक छोटा मोबाइल पेज है जिस पर आपका नाम, बिज़नेस, फ़ोन, WhatsApp, पता, नक्शा, फ़ोटो और सेवाएँ होती हैं। इसका अपना लिंक होता है, जैसे <i>livecard.in/v/LC1234567</i>, और एक QR कोड। लिंक भेजिए या QR स्कैन करवाइए, सामने वाले के फ़ोन में आपका कार्ड खुल जाएगा। उसे कोई ऐप डाउनलोड नहीं करनी पड़ती।</p>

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
