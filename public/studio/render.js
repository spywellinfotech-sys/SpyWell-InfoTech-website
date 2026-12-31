/* LiveCard – template renderer.
   One engine for editor preview, template chooser and public pages.
   Input: product type + template config (studio_templates.config) + customer content (studio_designs.content_json).
   content_json shape: { fields:{}, events:[], services:[], style:{}, images:{} }
   Only text nodes are written (never innerHTML); colours, links and image URLs are validated. */
(function () {
  'use strict';
  var BUCKET = 'https://rxhanrtoaplwphmwpgqg.supabase.co/storage/v1/object/public/studio-assets/';
  var FONTS = {
    hind: ['Hind', "'Hind',sans-serif"],
    poppins: ['Poppins', "'Poppins','Hind',sans-serif"],
    mukta: ['Mukta', "'Mukta',sans-serif"],
    playfair: ['Playfair Display', "'Playfair Display','Tiro Devanagari Hindi',serif"],
    tiro: ['Tiro Devanagari Hindi', "'Tiro Devanagari Hindi',serif"],
    yatra: ['Yatra One', "'Yatra One','Tiro Devanagari Hindi',serif"],
    vibes: ['Great Vibes', "'Great Vibes','Tiro Devanagari Hindi',cursive"]
  };
  /* One font everywhere (Latin + Devanagari) and automatic sizing: long names shrink to fit. */
  var ONEF = "'Poppins','Hind',sans-serif";
  function autoFit(root) {
    function fit() {
      try {
        root.querySelectorAll('.sr-nm,.bz-nm,.pf-nm,.fl-nm').forEach(function (e) {
          e.style.fontSize = ''; if (!e.clientWidth) return;
          var base = parseFloat(getComputedStyle(e).fontSize) || 16, lh = base * 1.25, f = base, n = 0, maxL = e.textContent.length > 26 ? 2 : 1;
          while (n < 14 && f > base * 0.55 && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > lh * maxL * (f / base) + 4)) { f *= 0.93; e.style.fontSize = f + 'px'; n++; }
        });
      } catch (x) { }
    }
    try { requestAnimationFrame(fit); setTimeout(fit, 400); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); } catch (x) { }
  }
  var FIELDS = {
    invitation: [
      ['heading', 'सबसे ऊपर की पंक्ति', 'text', 60],
      ['bride', 'दुल्हन का नाम', 'text', 60],
      ['bride_parents', 'दुल्हन के माता-पिता', 'area', 200],
      ['groom', 'दूल्हे का नाम', 'text', 60],
      ['groom_parents', 'दूल्हे के माता-पिता', 'area', 200],
      ['date', 'शादी की तारीख', 'date', 10],
      ['time', 'शादी का समय', 'time', 5],
      ['venue', 'विवाह स्थल का नाम', 'text', 100],
      ['address', 'स्थल का पता', 'area', 200],
      ['maplink', 'लोकेशन लिंक (Google Maps)', 'url', 300],
      ['message', 'निमंत्रण संदेश', 'area', 500],
      ['c1_name', 'संपर्क 1 का नाम', 'text', 50],
      ['c1_phone', 'संपर्क 1 का मोबाइल', 'tel', 15],
      ['c2_name', 'संपर्क 2 का नाम', 'text', 50],
      ['c2_phone', 'संपर्क 2 का मोबाइल', 'tel', 15],
      ['upi', '🎁 शगुन के लिए UPI ID, जैसे naam@upi (खाली हो तो शगुन का बटन नहीं दिखेगा)', 'text', 60],
      ['upi_name', 'UPI पर नाम (शगुन लेने वाले का)', 'text', 50],
      ['extra', 'अन्य जानकारी', 'area', 400]
    ],
    visiting: [
      ['name', 'आपका नाम', 'text', 60],
      ['business', 'बिज़नेस का नाम', 'text', 80],
      ['industry', 'व्यवसाय का प्रकार (Industry)', 'select', 30],
      ['industry_other', 'अपना व्यवसाय लिखें', 'text', 40],
      ['designation', 'पद', 'text', 60],
      ['dealsin', 'Deals in: (छोटा विवरण, जैसे TV, फ्रिज, मोबाइल)', 'text', 160],
      ['mobile', 'मोबाइल नंबर', 'tel', 15],
      ['whatsapp', 'WhatsApp नंबर', 'tel', 15],
      ['mobile2', 'दूसरा मोबाइल नंबर (Alternate)', 'tel', 15],
      ['landline', 'ऑफ़िस का फ़िक्स नंबर (लैंडलाइन, STD कोड के साथ)', 'land', 20],
      ['sms', 'मैसेज (SMS) नंबर', 'tel', 15],
      ['email', 'ईमेल', 'email', 100],
      ['address', 'व्यवसाय का पता', 'area', 200],
      ['city', 'शहर', 'text', 40],
      ['state', 'राज्य', 'text', 40],
      ['pin', 'पिन कोड', 'tel', 6],
      ['maplink', 'लोकेशन लिंक (Google Maps)', 'url', 300],
      ['gbiz', '⭐ Google रिव्यू लिंक (कार्ड पर "रिव्यू दें" बटन दिखेगा)', 'url', 300],
      ['ytvideo', 'YouTube वीडियो लिंक (कार्ड पर वीडियो दिखेगा; चैनल का लिंक नीचे "YouTube लिंक" में)', 'url', 200],
      ['website', 'अपनी फुल वेबसाइट का लिंक (हो तो)', 'url', 150],
      ['about', 'व्यवसाय के बारे में', 'area', 400],
      ['tagline', 'टैगलाइन: एक लाइन (मिनी वेबसाइट)', 'text', 120],
      ['hours', 'खुलने का समय (मिनी वेबसाइट)', 'text', 100],
      ['since', 'स्थापना वर्ष, जैसे 2015 (मिनी वेबसाइट)', 'text', 4],
      ['skills', 'मेरी स्किल्स (कॉमा , से अलग करें) (पोर्टफोलियो)', 'area', 300],
      ['experience', 'अनुभव: कहाँ, कौन सा पद, कितने साल (पोर्टफोलियो)', 'area', 500],
      ['education', 'पढ़ाई / योग्यता (पोर्टफोलियो)', 'area', 300],
      ['resume', 'रिज़्यूमे / CV का लिंक (पोर्टफोलियो)', 'url', 300],
      ['github', 'काम के नमूनों का लिंक: GitHub / Behance आदि (पोर्टफोलियो)', 'url', 300],
      ['achievements', 'उपलब्धियाँ: हर लाइन में एक (पोर्टफोलियो)', 'area', 600],
      ['certifications', 'सर्टिफ़िकेट: हर लाइन में एक (पोर्टफोलियो)', 'area', 600],
      ['testimonials', 'ग्राहकों की राय: हर लाइन में "नाम: राय"', 'area', 1200],
      ['products', 'प्रोडक्ट: हर लाइन में "नाम - कीमत - विवरण" (मिनी वेबसाइट)', 'area', 1500],
      ['facebook', 'Facebook लिंक', 'url', 200],
      ['instagram', 'Instagram लिंक', 'url', 200],
      ['youtube', 'YouTube लिंक', 'url', 200],
      ['linkedin', 'LinkedIn लिंक', 'url', 200],
      ['telegram', 'Telegram: यूज़रनेम या t.me लिंक', 'text', 100],
      ['xhandle', 'X (Twitter): यूज़रनेम या लिंक', 'text', 100],
      ['booking', 'अपॉइंटमेंट / बुकिंग लिंक: Calendly, Practo, Google Calendar आदि (कार्ड पर "अपॉइंटमेंट लें" बटन दिखेगा)', 'url', 300],
      ['upi', '💳 पेमेंट के लिए UPI ID, जैसे naam@okicici (कार्ड पर "पेमेंट करें" बटन दिखेगा)', 'text', 60],
      ['upi_name', 'UPI पर नाम (जिसके खाते में पैसा आएगा)', 'text', 50]
    ]
  };
  var IMAGES = {
    invitation: [['couple', 'जोड़े की फ़ोटो', 150], ['bride', 'वधू की फ़ोटो (वैकल्पिक)', 110], ['groom', 'वर की फ़ोटो (वैकल्पिक)', 110], ['family', 'परिवार की फ़ोटो', 280], ['bg', 'बैकग्राउंड फ़ोटो', 0]],
    visiting: [['logo', 'लोगो', 56], ['photo', 'प्रोफ़ाइल फ़ोटो', 108], ['g1', 'गैलरी फ़ोटो 1 (मिनी वेबसाइट)', 0], ['g2', 'गैलरी फ़ोटो 2 (मिनी वेबसाइट)', 0], ['g3', 'गैलरी फ़ोटो 3 (मिनी वेबसाइट)', 0], ['g4', 'गैलरी फ़ोटो 4 (मिनी वेबसाइट)', 0], ['g5', 'गैलरी फ़ोटो 5 (मिनी वेबसाइट)', 0], ['g6', 'गैलरी फ़ोटो 6 (मिनी वेबसाइट)', 0], ['cover', 'कवर बैनर फ़ोटो (मिनी वेबसाइट, सबसे ऊपर)', 0], ['payqr', 'पेमेंट QR फ़ोटो (वैकल्पिक)', 0]]
  };
  var EVENT_PRESETS_W = ['सगाई', 'हल्दी', 'मेहंदी', 'संगीत', 'शादी', 'रिसेप्शन'], EVENT_PRESETS = EVENT_PRESETS_W;
  var MAX_EVENTS = 8, MAX_SERVICES = 12, MAX_HIGH = 8;
  var OCCASIONS = {
    wedding: { name: 'विवाह', presets: EVENT_PRESETS_W },
    engagement: { name: 'सगाई / रिंग सेरेमनी', presets: ['रोका', 'सगाई', 'रिंग सेरेमनी', 'भोज'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'पहला नाम', bride_parents: 'परिवार / परिचय (पहले नाम के लिए)', groom: 'दूसरा नाम', groom_parents: 'परिवार / परिचय (दूसरे नाम के लिए)', date: 'कार्यक्रम की तारीख', time: 'कार्यक्रम का समय', venue: 'कार्यक्रम स्थल का नाम', address: 'स्थल का पता' },
      sample: { heading: '॥ सगाई समारोह ॥', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'हमारे बच्चों की सगाई में पधारकर आशीर्वाद दें।' } },
    birthday: { name: 'जन्मदिन', presets: ['केक कटिंग', 'डिनर'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'जन्मदिन किसका है (नाम)', bride_parents: 'उम्र / परिचय (जैसे "पहला जन्मदिन")', date: 'जन्मदिन की तारीख', time: 'समय', venue: 'स्थल का नाम', address: 'स्थल का पता', message: 'बुलावा संदेश' },
      sample: { heading: '🎂 जन्मदिन की पार्टी 🎂', bride: 'आरव', bride_parents: 'पहला जन्मदिन', message: 'हमारे लाडले के जन्मदिन पर आप सपरिवार आमंत्रित हैं।' } },
    anniversary: { name: 'वर्षगाँठ', presets: ['पूजा', 'केक कटिंग', 'डिनर'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'पहला नाम', bride_parents: 'परिचय (जैसे "25वीं वर्षगाँठ")', groom: 'दूसरा नाम', groom_parents: 'परिचय', date: 'कार्यक्रम की तारीख' },
      sample: { heading: '💞 शादी की वर्षगाँठ 💞', bride: 'सुनीता', bride_parents: '25वीं वर्षगाँठ', groom: 'अनिल', message: 'हमारी खुशी में शामिल होकर इसे यादगार बनाएँ।' } },
    griha: { name: 'गृह प्रवेश', presets: ['हवन', 'पूजा', 'भोज'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'परिवार / गृह स्वामी का नाम', bride_parents: 'परिचय / नए घर का नाम', date: 'गृह प्रवेश की तारीख', time: 'मुहूर्त / समय', venue: 'नए घर का नाम', address: 'नए घर का पता', message: 'बुलावा संदेश' },
      sample: { heading: '॥ श्री गणेशाय नमः ॥', bride: 'श्री रमेश शर्मा परिवार', bride_parents: 'गृह प्रवेश', message: 'हमारे नए घर के गृह प्रवेश पर आप सपरिवार पधारें।' } },
    baby: { name: 'नामकरण', presets: ['पूजा', 'भोज'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'बच्चे का नाम (या कार्यक्रम)', bride_parents: 'माता-पिता / परिचय', date: 'कार्यक्रम की तारीख', venue: 'स्थल का नाम', message: 'बुलावा संदेश' },
      sample: { heading: '🍼 नामकरण संस्कार', bride: 'नन्हा आरव', bride_parents: 'सुपुत्र श्री अमित एवं श्रीमती नेहा', message: 'हमारे नन्हे मेहमान के नामकरण पर आशीर्वाद देने पधारें।' } },
    puja: { name: 'पूजा / कथा', presets: ['कलश यात्रा', 'कथा', 'आरती', 'भंडारा'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'कार्यक्रम का नाम (जैसे श्री सत्यनारायण कथा)', bride_parents: 'आयोजक परिवार', date: 'कार्यक्रम की तारीख', venue: 'स्थल का नाम', message: 'बुलावा संदेश' },
      sample: { heading: '॥ जय श्री राम ॥', bride: 'श्री सत्यनारायण कथा', bride_parents: 'आयोजक: श्री रमेश शर्मा परिवार', message: 'कथा श्रवण और प्रसाद ग्रहण करने पधारें।' } },
    opening: { name: 'उद्घाटन', presets: ['रिबन कटिंग', 'पूजा', 'भोज'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'बिज़नेस / संस्था का नाम', bride_parents: 'विवरण (जैसे "शुभ उद्घाटन")', date: 'उद्घाटन की तारीख', venue: 'बिज़नेस का नाम / स्थल', address: 'पता', message: 'बुलावा संदेश' },
      sample: { heading: '॥ शुभ उद्घाटन ॥', bride: 'शर्मा इलेक्ट्रॉनिक्स', bride_parents: 'हमारे नए शोरूम का उद्घाटन', message: 'आप सभी सादर आमंत्रित हैं।' } },
    terahvi: { name: 'तेरहवीं / रस्म पगड़ी / शोक सभा', presets: ['पाठ / भजन', 'रस्म पगड़ी', 'भोज'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'स्वर्गीय का नाम', bride_parents: 'परिचय (जैसे "आयु 78 वर्ष")', date: 'कार्यक्रम की तारीख', time: 'समय', venue: 'स्थल का नाम', address: 'स्थल का पता', message: 'श्रद्धांजलि संदेश' },
      sample: { heading: '॥ श्रद्धांजलि सभा ॥', bride: 'स्वर्गीय श्री रामप्रकाश शर्मा', bride_parents: 'जन्म 1949 · देहावसान 2026', message: 'ईश्वर उनकी आत्मा को शांति दें। तेरहवीं एवं रस्म पगड़ी में पधारकर श्रद्धा-सुमन अर्पित करें।' } },
    party: { name: 'पार्टी / अन्य कार्यक्रम', presets: ['स्वागत', 'डिनर'], hide: ['groom', 'groom_parents'], labels: { heading: 'सबसे ऊपर की पंक्ति', bride: 'कार्यक्रम का नाम', bride_parents: 'आयोजक', date: 'कार्यक्रम की तारीख', venue: 'स्थल का नाम', message: 'बुलावा संदेश' },
      sample: { heading: '✨ आप आमंत्रित हैं ✨', bride: 'गेट-टुगेदर पार्टी', bride_parents: 'आयोजक: शर्मा परिवार', message: 'आपके आने से रौनक बढ़ जाएगी।' } }
  };
  (function () {
    var X = function (b, name, presets, sample) { var o = OCCASIONS[b], r = { name: name, presets: presets || o.presets, hide: o.hide, labels: o.labels, sample: sample }; return r; };
    var N = {
      kitty: X('party', 'किटी पार्टी', ['स्वागत', 'गेम्स', 'लंच / डिनर'], { heading: '💃 किटी पार्टी 💃', bride: 'सखी किटी क्लब', bride_parents: 'मेज़बान: श्रीमती नेहा शर्मा', message: 'इस बार की किटी में आप सादर आमंत्रित हैं।' }),
      jagran: X('puja', 'जागरण / चौकी', ['ज्योत प्रचंड', 'भजन संध्या', 'आरती', 'भंडारा'], { heading: '॥ जय माता दी ॥', bride: 'माता का जागरण', bride_parents: 'आयोजक: श्री रमेश शर्मा परिवार', message: 'माँ के जागरण में पधारकर पुण्य के भागी बनें।' }),
      akhand: X('puja', 'अखंड पाठ', ['पाठ आरंभ', 'भोग', 'अरदास', 'लंगर'], { heading: '॥ ੴ सतनाम ॥', bride: 'श्री अखंड पाठ साहिब', bride_parents: 'आयोजक: सरदार गुरमीत सिंह परिवार', message: 'पाठ के भोग एवं लंगर में सादर आमंत्रित हैं।' }),
      roka: X('engagement', 'रोका', ['रोका', 'भोज'], { heading: '॥ रोका समारोह ॥', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'रोका की रस्म में पधारकर आशीर्वाद दें।' }),
      tilak: X('engagement', 'तिलक', ['तिलक', 'भोज'], { heading: '॥ तिलक समारोह ॥', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'तिलक की शुभ रस्म में आप सादर आमंत्रित हैं।' }),
      haldi: X('engagement', 'हल्दी', ['हल्दी', 'लंच'], { heading: '💛 हल्दी की रस्म 💛', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'हल्दी की रस्म में रंग जमाने ज़रूर आएँ।' }),
      mehndi: X('engagement', 'मेहंदी', ['मेहंदी', 'संगीत', 'डिनर'], { heading: '🌿 मेहंदी की रस्म 🌿', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'मेहंदी की शाम में आप सादर आमंत्रित हैं।' }),
      sangeet: X('engagement', 'संगीत', ['संगीत', 'डांस', 'डिनर'], { heading: '🎶 संगीत संध्या 🎶', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'संगीत की शाम में नाचने-गाने ज़रूर आएँ।' }),
      babyshower: X('baby', 'बेबी शावर / गोद भराई', ['गोद भराई', 'गेम्स', 'लंच'], { heading: '🤰 गोद भराई 🤰', bride: 'श्रीमती नेहा शर्मा', bride_parents: 'गोद भराई की रस्म', message: 'होने वाली माँ को आशीर्वाद देने पधारें।' }),
      mundan: X('baby', 'मुंडन', ['मुंडन संस्कार', 'पूजा', 'भोज'], { heading: '॥ मुंडन संस्कार ॥', bride: 'नन्हा आरव', bride_parents: 'सुपुत्र श्री अमित एवं श्रीमती नेहा', message: 'मुंडन संस्कार में आशीर्वाद देने पधारें।' }),
      annaprashan: X('baby', 'अन्नप्राशन', ['पूजा', 'अन्नप्राशन', 'भोज'], { heading: '॥ अन्नप्राशन संस्कार ॥', bride: 'नन्ही परी', bride_parents: 'सुपुत्री श्री अमित एवं श्रीमती नेहा', message: 'पहले अन्न ग्रहण के शुभ अवसर पर पधारें।' }),
      bhoomi: X('griha', 'भूमि पूजन', ['भूमि पूजन', 'हवन', 'प्रसाद'], { heading: '॥ भूमि पूजन ॥', bride: 'श्री रमेश शर्मा परिवार', bride_parents: 'नए भवन का भूमि पूजन', message: 'भूमि पूजन के शुभ अवसर पर सादर आमंत्रित हैं।' }),
      reception: X('engagement', 'रिसेप्शन', ['स्वागत', 'डिनर'], { heading: '✨ प्रीतिभोज / रिसेप्शन ✨', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा', message: 'नवदंपती को आशीर्वाद देने प्रीतिभोज में पधारें।' }),
      school: X('opening', 'स्कूल फ़ंक्शन', ['स्वागत', 'सांस्कृतिक कार्यक्रम', 'पुरस्कार वितरण'], { heading: '🎓 वार्षिकोत्सव 🎓', bride: 'सरस्वती पब्लिक स्कूल', bride_parents: 'वार्षिक समारोह 2027', message: 'आप अभिभावक एवं अतिथि सादर आमंत्रित हैं।' }),
      corporate: X('opening', 'कॉर्पोरेट इवेंट', ['रजिस्ट्रेशन', 'मुख्य सत्र', 'नेटवर्किंग डिनर'], { heading: 'You are invited', bride: 'शर्मा इंडस्ट्रीज़', bride_parents: 'वार्षिक डीलर मीट 2027', message: 'हमारे वार्षिक कार्यक्रम में आप सादर आमंत्रित हैं।' })
    };
    var ORD = ['wedding', 'birthday', 'kitty', 'puja', 'jagran', 'akhand', 'roka', 'tilak', 'haldi', 'mehndi', 'sangeet', 'anniversary', 'babyshower', 'baby', 'mundan', 'annaprashan', 'griha', 'bhoomi', 'engagement', 'opening', 'reception', 'school', 'corporate', 'party', 'terahvi'];
    var all = {}; Object.keys(OCCASIONS).forEach(function (k) { all[k] = OCCASIONS[k]; }); Object.keys(N).forEach(function (k) { all[k] = N[k]; });
    Object.keys(OCCASIONS).forEach(function (k) { delete OCCASIONS[k]; });
    ORD.forEach(function (k) { if (all[k]) OCCASIONS[k] = all[k]; }); Object.keys(all).forEach(function (k) { if (!OCCASIONS[k]) OCCASIONS[k] = all[k]; });
  })();
  var INV_PRICE = { birthday: 199, kitty: 199, puja: 199, jagran: 199, akhand: 199, roka: 249, tilak: 249, haldi: 249, mehndi: 249, sangeet: 249, anniversary: 249, babyshower: 249, baby: 249, mundan: 249, annaprashan: 249, griha: 249, bhoomi: 249, engagement: 299, opening: 299, reception: 399, school: 499, wedding: 999, corporate: 1499, party: 199, terahvi: 199 };
  function occ(cfg) { var k = cfg && typeof cfg === 'object' ? cfg.occasion : ''; return OCCASIONS[k] || OCCASIONS.wedding; }
  function fieldsFor(type, cfg) {
    var base = FIELDS[type] || []; if (type !== 'invitation') return base; var o = occ(cfg); if (!o.labels && !o.hide) return base;
    return base.filter(function (d) { return !(o.hide && o.hide.indexOf(d[0]) >= 0); }).map(function (d) { return o.labels && o.labels[d[0]] ? [d[0], o.labels[d[0]], d[2], d[3]] : d; });
  }
  function presetsFor(cfg) { return occ(cfg).presets || EVENT_PRESETS_W; }
  var SAMPLE = {
    invitation: {
      fields: { heading: '॥ शुभ विवाह ॥', bride: 'प्रिया', bride_parents: 'सुपुत्री श्री रमेश शर्मा', groom: 'राहुल', groom_parents: 'सुपुत्र श्री सुरेश वर्मा',
        date: '2027-02-14', time: '19:00', venue: 'आनंद वाटिका', address: 'स्टेशन रोड, सहारनपुर', message: 'आपकी उपस्थिति हमारे लिए सौभाग्य की बात होगी।',
        c1_name: 'रमेश शर्मा', c1_phone: '9876543210' },
      events: [{ title: 'हल्दी', date: '2027-02-13', time: '10:00', place: 'निवास स्थान' }, { title: 'शादी', date: '2027-02-14', time: '19:00', place: 'आनंद वाटिका' }]
    },
    visiting: {
      fields: { name: 'राजेश शर्मा', business: 'शर्मा इलेक्ट्रॉनिक्स', designation: 'प्रोपराइटर', mobile: '9876543210', whatsapp: '9876543210',
        email: 'rajesh@example.com', address: 'मेन बाज़ार, सहारनपुर', website: 'https://example.com', about: 'टीवी, फ्रिज और मोबाइल की बिक्री और सर्विस।' },
      services: ['बिक्री', 'रिपेयर', 'होम सर्विस']
    }
  };

  var V = {
    tel: function (v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2); if (d.length === 11 && d[0] === '0') d = d.slice(1); return /^[6-9]\d{9}$/.test(d) ? d : ''; },
    email: function (v) { v = String(v || '').trim(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 100 ? v : ''; },
    url: function (v) {
      v = String(v || '').trim(); if (!v) return '';
      if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
      try { var u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.indexOf('.') > 0 ? u.href : ''; } catch (e) { return ''; }
    },
    /* office fixed line: STD code + number = 10 digits (a leading 0 / +91 is fine), or 1800/1860 toll-free */
    land: function (v) { var d = String(v || '').replace(/\D/g, ''); if (/^1(800|860)\d{6,7}$/.test(d)) return d; if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2); if (d.length === 11 && d[0] === '0') d = d.slice(1); return /^[1-9]\d{9}$/.test(d) ? d : ''; },
    upi: function (v) { v = String(v || '').trim(); return /^[a-z0-9._-]{2,50}@[a-z][a-z0-9.-]{1,30}$/i.test(v) ? v : ''; },
    date: function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : ''; },
    time: function (v) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : ''; }
  };
  function col(v, d) { return /^#[0-9a-fA-F]{6}$/.test(v || '') ? v : d; }
  function img(u) { if (!(typeof u === 'string' && u.indexOf(BUCKET) === 0 && u.indexOf('..') < 0)) return ''; return (typeof window !== 'undefined' && window.LC_IMG_PROXY) ? proxied(u) : u; }
  /* Public pages: photos come through a free image CDN (resized webp, cached) instead of straight from Supabase storage, to keep storage egress low. */
  function proxied(u) { return 'https://wsrv.nl/?url=' + encodeURIComponent(u.replace(/^https:\/\//, '')) + '&w=1000&we&output=webp&q=80&maxage=1y'; }
  function txt(v, n) { return (v == null ? '' : String(v)).slice(0, n || 200).trim(); }
  function num(v, lo, hi, d) { v = Number(v); return isFinite(v) && v >= lo && v <= hi ? v : d; }
  var PETALS = ['none', '❀', '❦', '✦', '❤', '★'], LAYOUTS = ['frame', 'double', 'arch', 'plain', 'band', 'wave', 'side', 'diag', 'ring', 'dots', 'ribbon', 'card'],
    ORNAMENTS = ['', 'none', '❖', '❁', '❋', '✦', '❀', '❦', 'ॐ', '❤'];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function canonUrl() {
    try { var q = new URLSearchParams(location.search), t = q.get('t'), sl = q.get('s'), m = { v: 'v', i: 'inv', w: 'web' };
      if (/\/studio\/view\/?$/.test(location.pathname) && m[t] && /^[a-zA-Z0-9-]+$/.test(sl || '')) return 'https://livecard.in/' + m[t] + '/' + (/^lc\d{7}(-\d+)?$/i.test(sl) ? sl.toUpperCase() : sl);
    } catch (e) { }
    return String(location.href).split('#')[0];
  }
  function shareBar(f, opts, root) {
    var url = (opts && opts.shareUrl) || (opts && opts.demo ? 'https://livecard.in/studio/' : canonUrl());
    var nm = f.business || f.name || '', msg = (nm ? nm + ' - ' : '') + (opts && opts.kind === 'web' ? ((CARDL === 'hi' || !CARDL) ? 'वेबसाइट' : 'Website') : T('डिजिटल कार्ड')) + ': ' + url, e = encodeURIComponent;
    var box = el('div', 'sr-sharebox'); box.appendChild(el('div', 'sr-sub', T('शेयर करें')));
    var wr = el('div', 'sr-wanum'), wi = el('input'); wi.type = 'tel'; wi.setAttribute('inputmode', 'numeric'); wi.maxLength = 15; wi.placeholder = T('मोबाइल नंबर (सेव न हो तब भी)');
    var wb = el('button', '', T('💬 इस नंबर पर भेजें')); wb.type = 'button'; wb.setAttribute('data-act', 'share-wa-number');
    wb.onclick = function () { var n = wi.value.replace(/\D/g, '').slice(-10); if (n.length !== 10) { wi.style.borderColor = '#d33'; wi.placeholder = T('10 अंक का सही नंबर डालें'); wi.value = ''; return; } wi.style.borderColor = ''; window.open('https://wa.me/91' + n + '?text=' + e(msg), '_blank', 'noopener'); };
    wr.appendChild(wi); wr.appendChild(wb); box.appendChild(wr);
    var g = el('div', 'sr-act sr-share');
    function sa(label, href, act) { g.appendChild(actA(link('', label, href), act)); }
    function sb(label, act, fn) { var a = link('', label, '#'); a.onclick = function (ev) { ev.preventDefault(); try { fn(a); } catch (x) { } }; a.setAttribute('role', 'button'); g.appendChild(actA(a, act)); }
    // John 26 Dec ("हाँ, ऐसे कर दो"): one WhatsApp button (phone asks if both apps are there), no WhatsApp Business / More options, real logos
    function ico(svgIn, bg) { return '<span aria-hidden="true" style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:1.35em;height:1.35em;border-radius:.35em;margin-right:.4em;vertical-align:-.3em;background:' + bg + '">' + svgIn + '</span>'; }
    function si(a, html, txt) { a.innerHTML = html + '<span>' + txt + '</span>'; a.style.setProperty('white-space', 'nowrap'); a.style.setProperty('display', 'inline-flex'); a.style.setProperty('align-items', 'center'); a.style.setProperty('justify-content', 'center'); a.setAttribute('aria-label', txt); a.style.setProperty('flex', '1 1 40%'); return a; }
    var WAI = ico(SOCSVG.wa.replace(/width="22" height="22"/, 'width="80%" height="80%"').replace('fill="#fff"', 'fill="#fff"'), '#25D366');
    var SMI = ico('<svg viewBox="0 0 24 24" width="72%" height="72%" aria-hidden="true"><path fill="#fff" d="M4 3h16a2 2 0 012 2v11a2 2 0 01-2 2H8l-5 4V5a2 2 0 011-2zm3 6.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm5 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm5 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/></svg>', '#34a853');
    var ALI = ico('<svg viewBox="0 0 24 24" width="74%" height="74%" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/></svg>', '#7c3aed');
    var LKI = ico('<svg viewBox="0 0 24 24" width="74%" height="74%" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.2-1.2"/></svg>', '#64748b');
    sa('WhatsApp', 'https://wa.me/?text=' + e(msg), 'share-wa'); si(g.lastChild, WAI, 'WhatsApp'); g.lastChild.style.setProperty('background', '#e7f8ee'); g.lastChild.style.setProperty('border', '1px solid #1ea952'); (function (n) { n.style.setProperty('color', '#0b6b32', 'important'); var q = n.querySelectorAll ? n.querySelectorAll('span') : []; for (var i = 0; i < q.length; i++) if (!q[i].getAttribute('aria-hidden')) q[i].style.setProperty('color', '#0b6b32', 'important'); })(g.lastChild);
    var NV = null; try { NV = window.ViNative || (window.parent && window.parent !== window && window.parent.ViNative) || null; } catch (x) { }
    // John 26 Dec: "More options bhi lagao", "Facebook ki jagah laga do", "Vahi se apps ki list khul jayegi" -> system share sheet (Insta, Telegram, Signal, Facebook...) in Facebook's place
    var alT = (CARDL === 'hi' || !CARDL) ? 'और विकल्प' : 'More options';
    if (NV && NV.shareText) { sb(alT, 'share-native', function () { NV.shareText(msg); }); si(g.lastChild, ALI, alT); }
    else if (navigator.share) { sb(alT, 'share-native', function () { navigator.share({ title: nm, text: msg, url: url }).catch(function () { }); }); si(g.lastChild, ALI, alT); }
    sa('SMS', 'sms:?&body=' + e(msg), 'share-sms'); si(g.lastChild, SMI, 'SMS');
    var cpT = T('🔗 लिंक कॉपी').replace(/^\S+\s+/, ''), okT = T('✓ कॉपी हो गया');
    sb(cpT, 'share-copy', function (a) {
      var done = function () { var lb = a.querySelector('span:not([aria-hidden])'); if (lb) lb.textContent = okT; setTimeout(function () { if (lb) lb.textContent = cpT; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt(url, url); });
      else { var t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (x) { } t.remove(); }
    }); si(g.lastChild, LKI, cpT);
    box.appendChild(g); return box;
  }
  function link(cls, text, href) { var a = el('a', cls, text); a.href = href; if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; }
  function act(e, k) { e.setAttribute('data-act', k); return e; }
  var actA = act;
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  /* 28 Dec 2026 (John: "जनप्रतिनिधि पैक बनाओ"): style.kind 'neta' = card of a public representative (person first, party-neutral). */
  var LASTK = '';
  function dealP() { return LASTK === 'neta' ? (CARDL === 'hi' ? 'मुख्य काम: ' : 'Focus: ') : (CARDL === 'hi' ? 'डील करते हैं: ' : 'Deals in: '); }
  var CARDL = 'hi', CLANGS = ['en', 'pa', 'mr', 'gu', 'ur', 'bn', 'ta', 'te', 'kn', 'ml', 'or'], LOC = { hi: 'hi-IN', en: 'en-IN', pa: 'pa-IN', mr: 'mr-IN', gu: 'gu-IN', ur: 'ur-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', or: 'or-IN' }, UIK = {};
  var TW = { hi: ['सुबह', 'दोपहर', 'शाम', 'रात', 'बजे'], pa: ['ਸਵੇਰ', 'ਦੁਪਹਿਰ', 'ਸ਼ਾਮ', 'ਰਾਤ', 'ਵਜੇ'], mr: ['सकाळी', 'दुपारी', 'संध्याकाळी', 'रात्री', 'वाजता'], gu: ['સવારે', 'બપોરે', 'સાંજે', 'રાત્રે', 'વાગ્યે'], ur: ['صبح', 'دوپہر', 'شام', 'رات', 'بجے'] };
  /* ---------- opening hours helpers (same as lc-quickedit.js) ---------- */
  var WD = [['Mon', 'सोम', 'mon'], ['Tue', 'मंगल', 'tue'], ['Wed', 'बुध', 'wed'], ['Thu', 'गुरु', 'thu'], ['Fri', 'शुक्र', 'fri'], ['Sat', 'शनि', 'sat'], ['Sun', 'रवि', 'sun']];
  var HDTXT = { ms: 'Mon–Sat', mu: 'Daily', mf: 'Mon–Fri' };
  function f12(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return ''; var H = +m[1]; return ((H % 12) || 12) + ':' + m[2] + ' ' + (H < 12 ? 'AM' : 'PM'); }
  function composeHours(d, o, c, days) {
    if (d === 'h24') return 'Open 24 hours';
    if (d === 'cu' && days && days.every(Boolean)) d = 'mu';
    var dt = HDTXT[d] || '';
    if (d === 'cu' && days) { var runs = [], st = -1; for (var i = 0; i <= 7; i++) { if (i < 7 && days[i]) { if (st < 0) st = i; } else if (st >= 0) { runs.push(i - st >= 3 ? WD[st][0] + '–' + WD[i - 1][0] : WD.slice(st, i).map(function (w) { return w[0]; }).join(', ')); st = -1; } } dt = runs.join(', '); }
    var tm = f12(o) && f12(c) ? f12(o) + ' – ' + f12(c) : f12(o) ? f12(o) + ' ' + 'onwards' : '';
    if (!tm) return '';
    return (dt ? dt + ' · ' : '') + tm;
  }
  /* read an old free-text value ("8am-20pm", "10 AM – 7 PM", "सोम–शनि · 10:00 AM – 7:00 PM", "09:00-21:00") */
  function parseHours(v) {
    var r = { d: '', o: '', c: '', ok: false, days: [true, true, true, true, true, true, false] }; v = String(v || ''); if (!v) return r;
    var lw = v.toLowerCase();
    if (/24\s*(घंटे|hours?|hrs?|x\s*7)/.test(lw) && !/[\d]{1,2}\s*[:.]?\s*\d{0,2}\s*(am|pm|बजे)/.test(lw)) { r.d = 'h24'; r.ok = true; return r; }
    if (/mon\s*[–-]\s*sat|सोम\s*[–-]\s*शनि/.test(lw)) r.d = 'ms'; else if (/mon\s*[–-]\s*fri|सोम\s*[–-]\s*शुक्र/.test(lw)) r.d = 'mf'; else if (/daily|every\s*day|रोज़|रोज|सोम\s*[–-]\s*रवि|mon\s*[–-]\s*sun|all\s*days/.test(lw)) r.d = 'mu';
    if (!r.d) { var hit = WD.map(function (w) { return new RegExp('(^|[^a-z\u0900-\u097f])(' + w[2] + '[a-z]*|' + w[1] + ')(?![\u0900-\u097f])', 'i').test(v); }); if (hit.filter(Boolean).length) {
        var rg = new RegExp('(' + WD.map(function (w) { return w[2] + '[a-z]*|' + w[1]; }).join('|') + ')\\s*(?:to|till|upto|–|-|से)\\s*(' + WD.map(function (w) { return w[2] + '[a-z]*|' + w[1]; }).join('|') + ')', 'i').exec(v);
        if (rg) { var ix = function (x) { x = x.toLowerCase(); for (var j = 0; j < 7; j++) if (x === WD[j][1] || x.indexOf(WD[j][2]) === 0) return j; return -1; }, a0 = ix(rg[1]), b0 = ix(rg[2]); if (a0 >= 0 && b0 >= 0) { for (var j = a0; ; j = (j + 1) % 7) { hit[j] = true; if (j === b0) break; } } }
        var key = hit.map(function (x) { return x ? 1 : 0; }).join('');
        r.d = key === '1111110' ? 'ms' : key === '1111100' ? 'mf' : key === '1111111' ? 'mu' : 'cu'; r.days = hit; } }
    var t = [], re = /(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|बजे)?/gi, m;
    while ((m = re.exec(v)) && t.length < 3) {
      var H = +m[1], M = m[2] ? +m[2] : 0, ap = (m[3] || '').toLowerCase().replace(/[^ap]/g, '');
      if (H > 23 || M > 59) continue;
      if (ap === 'p' && H < 12) H += 12; else if (ap === 'a' && H === 12) H = 0;
      t.push({ h: H, m: M, ap: ap });
    }
    var many = t.length > 2; t = t.slice(0, 2);
    if (t.length === 2 && !t[1].ap && t[1].h <= 12 && t[1].h <= t[0].h) t[1].h += 12;
    function hh(x) { return (x.h < 10 ? '0' : '') + x.h + ':' + (x.m < 10 ? '0' : '') + x.m; }
    if (t[0]) r.o = hh(t[0]); if (t[1]) r.c = hh(t[1]);
    r.ok = !!(r.o && r.c);
    /* words we don't understand (e.g. "closed on Tuesday", "lunch 1-2") → keep the old text as it is */
    var rest = lw.replace(/(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?|सोम|मंगल|बुध|गुरु|शुक्र|शनि|रवि|a\.?\s*m\.?|p\.?\s*m\.?|hours?|hrs?|open|to|till|upto|daily|every\s*day|all\s*days|रोज़|रोज|से|तक|बजे|सुबह|शाम|रात|दोपहर|खुला|घंटे|[\d\s:.,·()–\-]/g, '');
    if (rest || many) r.ok = false;
    return r;
  }
  /* opening hours: stored as "Mon–Sat · 10:00 AM – 7:00 PM"; shown in the card's language (old Hindi text also shown in English) */
  /* opening hours shown on a business card: empty = default 9 AM – 6 PM, "none" = owner chose to hide it */
  var DEF_HOURS = 'Daily · 9:00 AM – 6:00 PM';
  function hoursOf(f, st) { var h = String((f && f.hours) || '').trim(); if (/^none$/i.test(h)) return ''; if (!h && !(st && (st.kind === 'portfolio' || st.kind === 'student'))) h = DEF_HOURS; return h ? hoursTxt(h) : ''; }
  function hoursTxt(v) {
    v = String(v || '').trim(); if (!v) return '';
    var ph = parseHours(v); if (ph.ok) v = composeHours(ph.d, ph.o, ph.c, ph.days);
    var HI = [['Open 24 hours', '24 घंटे खुला'], ['Mon–Sat', 'सोम–शनि'], ['Mon–Fri', 'सोम–शुक्र'], ['Daily', 'रोज़'], ['onwards', 'से']];
    var WK = [['Mon', 'सोम'], ['Tue', 'मंगल'], ['Wed', 'बुध'], ['Thu', 'गुरु'], ['Fri', 'शुक्र'], ['Sat', 'शनि'], ['Sun', 'रवि']];
    if (CARDL === 'hi') { HI.forEach(function (p) { v = v.split(p[0]).join(p[1]); }); WK.forEach(function (p) { v = v.replace(new RegExp('\\b' + p[0] + '\\b', 'g'), p[1]); }); return v; }
    [['24 घंटे खुला (रोज़)', 'Open 24 hours'], ['रोज़ (सोम–रवि)', 'Daily'], ['रोज़', 'Daily']].forEach(function (p) { v = v.split(p[0]).join(p[1]); });
    WK.forEach(function (p) { v = v.split(p[1]).join(p[0]); });
    return v;
  }
  function isPF(d) { var k = d && d.style && d.style.kind; return k === 'portfolio' || k === 'student'; }
  function T(s) { if (typeof s === 'string' && s.length < 90) UIK[s] = 1; return window.I18N ? window.I18N.tr(s, CARDL) : s; }
  function uiKeys() { return Object.keys(UIK).filter(function (k) { return /[\u0900-\u097F]/.test(k) && k.length < 90; }).slice(0, 80); }
  var PA_M = ['ਜਨਵਰੀ', 'ਫ਼ਰਵਰੀ', 'ਮਾਰਚ', 'ਅਪ੍ਰੈਲ', 'ਮਈ', 'ਜੂਨ', 'ਜੁਲਾਈ', 'ਅਗਸਤ', 'ਸਤੰਬਰ', 'ਅਕਤੂਬਰ', 'ਨਵੰਬਰ', 'ਦਸੰਬਰ'], PA_D = ['ਐਤਵਾਰ', 'ਸੋਮਵਾਰ', 'ਮੰਗਲਵਾਰ', 'ਬੁੱਧਵਾਰ', 'ਵੀਰਵਾਰ', 'ਸ਼ੁੱਕਰਵਾਰ', 'ਸ਼ਨੀਵਾਰ'];
  function fmtDate(v) { if (!V.date(v)) return ''; var p = v.split('-'); if (CARDL === 'pa') { var dd = new Date(+p[0], +p[1] - 1, +p[2]); return PA_D[dd.getDay()] + ', ' + (+p[2]) + ' ' + PA_M[+p[1] - 1] + ' ' + p[0]; } try { return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(LOC[CARDL] || 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return p[2] + '-' + p[1] + '-' + p[0]; } }
  function fmtTime(v) { if (!V.time(v)) return ''; var h = +v.slice(0, 2), m = v.slice(3); if (CARDL === 'en' || (CARDL !== 'hi' && !TW[CARDL])) return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM'); var w = TW[CARDL] || TW.hi, s = h < 12 ? w[0] : h < 16 ? w[1] : h < 19 ? w[2] : w[3]; return s + ' ' + ((h % 12) || 12) + ':' + m + ' ' + w[4]; }
  function maps(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }
  // John 27 Dec 2026: "Mere card me pincode show nahi ho raha" -> full address = address, city, state + " - PIN" (skips parts already written in the address, cleans stray commas).
  function fullAddr(f, keys) {
    var a = String((f && f.address) || '').replace(/\s*\n\s*/g, ', ').replace(/\s*,(\s*,)+/g, ',').replace(/[\s,]+$/, '').replace(/^[\s,]+/, '').trim(), low = a.toLowerCase(), bits = a ? [a] : [];
    (keys || ['city', 'state']).forEach(function (k) { var v = String((f && f[k]) || '').trim(); if (v && low.indexOf(v.toLowerCase()) < 0) bits.push(v); });
    var out = bits.join(', '), pn = String((f && f.pin) || '').replace(/\s+/g, '');
    if (/^[0-9]{6}$/.test(pn) && out.replace(/\s+/g, '').indexOf(pn) < 0) out += (out ? ' - ' : '') + pn;
    return out;
  }

  /* Tolerant normaliser: whatever is stored, the renderer only sees this safe shape. */
  var SVI = [[/repair|रिपेयर|मरम्मत|service|सर्विस|fix/i, '🛠️'], [/deliver|डिलीवरी|transport|ट्रांसपोर्ट|shipping|supply|सप्लाई/i, '🚚'], [/wholesale|थोक|bulk|trade|ट्रेड/i, '📦'], [/sale|बिक्री|buy|shop|दुकान|बिज़नेस|retail/i, '🛒'], [/design|डिज़ाइन|print|प्रिंट/i, '🎨'], [/consult|सलाह|advice|training|class|कोचिंग|शिक्षा/i, '🎓'], [/install|फिटिंग|इंस्टॉल|construction|निर्माण/i, '🏗️'], [/food|खाना|catering|कैटरिंग|restaurant|होटल/i, '🍽️'], [/medic|दवा|health|हेल्थ|clinic/i, '💊'], [/car|गाड़ी|taxi|टैक्सी|vehicle/i, '🚗'], [/home|घर|property|प्रॉपर्टी|land|ज़मीन/i, '🏠'], [/online|web|app|software|digital|डिजिटल/i, '💻'], [/charcoal|कोयला|wood|लकड़ी|coal/i, '🔥']], SVD = ['⭐', '✅', '💼', '📌', '🎯', '🌟'];
  function svIcon(name, i) { for (var k = 0; k < SVI.length; k++) if (SVI[k][0].test(name)) return SVI[k][1]; return SVD[i % SVD.length]; }
  function waveEl() { var d = document.createElement('div'); d.className = 'ws-wave'; d.innerHTML = '<svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20c60 30 120 30 200 10s140-20 200 5v5H0z" fill="var(--bg)"/></svg>'; return d; }
  function svParts(x) { x = String(x || ''); var i = x.indexOf('|'); return i < 0 ? [x.trim(), ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }
  function svName(x) { return svParts(x)[0]; }
/* 23 Dec 2026 (John: "हाँ, हिंदी कर दो"): the editor's card language "हिन्दी" is saved as '' and used to fall back to English labels.
     Now: an explicit language wins; with none set, a card written in Hindi (Devanagari) gets Hindi labels, other cards English. Invitations stay Hindi. */
  function autoLang(type, d) {
    var s = (d && d.style) || {}; if (s.lang) return s.lang; if (type === 'invitation') return 'hi';
    var f = (d && d.fields) || {}, t = [f.name, f.business, f.designation, f.about, f.dealsin, f.tagline, f.address, f.city].concat((d && d.services) || [], (d && d.highlights) || []).join(' ');
    return /[\u0900-\u097F]/.test(t) ? 'hi' : 'en';
  }
  function normalize(type, c) {
    c = c && typeof c === 'object' ? c : {};
    var out = { fields: {}, events: [], services: [], highlights: [], style: {}, images: {} }, f = c.fields && typeof c.fields === 'object' ? c.fields : {};
    (FIELDS[type] || []).forEach(function (d) { out.fields[d[0]] = txt(f[d[0]], d[3]); });
    if (type === 'visiting') out.fields.miniweb = txt(f.miniweb, 150);
    if (type === 'invitation' && Array.isArray(c.events)) c.events.slice(0, MAX_EVENTS).forEach(function (e) {
      e = e && typeof e === 'object' ? e : {}; out.events.push({ title: txt(e.title, 60), date: V.date(e.date), time: V.time(e.time), place: txt(e.place, 120) });
    });
    if (type === 'visiting' && Array.isArray(c.services)) c.services.slice(0, MAX_SERVICES).forEach(function (s) { s = txt(s, 160); if (s) out.services.push(s); });
    if (type === 'visiting' && Array.isArray(c.highlights)) c.highlights.slice(0, MAX_HIGH).forEach(function (s) { s = txt(s, 80); if (s) out.highlights.push(s); });
    var s = c.style && typeof c.style === 'object' ? c.style : {};
    out.style = { font: FONTS[s.font] ? s.font : '', nameFont: FONTS[s.nameFont] ? s.nameFont : '', size: num(s.size, 0.8, 1.4, 1),
      weight: [400, 500, 600, 700].indexOf(+s.weight) >= 0 ? +s.weight : 0, align: ['left', 'center', 'right'].indexOf(s.align) >= 0 ? s.align : '',
      fg: col(s.fg, ''), bg: col(s.bg, ''), ac: col(s.ac, ''),
      anim: ['rich', 'soft', 'none'].indexOf(s.anim) >= 0 ? s.anim : '', petal: PETALS.indexOf(s.petal) >= 0 ? s.petal : '',
      kind: (s.kind === 'portfolio' || s.kind === 'student' || s.kind === 'neta') ? s.kind : '', lang: CLANGS.indexOf(s.lang) >= 0 ? s.lang : '', layout: LAYOUTS.indexOf(s.layout) >= 0 ? s.layout : '', ornament: ORNAMENTS.indexOf(s.ornament) >= 0 ? s.ornament : '', flip: FLIPTH[s.flip] ? s.flip : (s.flip === 'custom' && col(s.fc, '') ? 'custom' : ''), fc: col(s.fc, '') };
    if (type === 'visiting') LASTK = out.style.kind;
    var im = c.images && typeof c.images === 'object' ? c.images : {};
    (IMAGES[type] || []).forEach(function (d) { var x = im[d[0]] && typeof im[d[0]] === 'object' ? im[d[0]] : {}; var u = img(x.url); if (u) out.images[d[0]] = { url: u, size: num(x.size, 40, 340, d[2]), pos: num(x.pos, 0, 100, 50) }; });
    return out;
  }
  function invalid(type, c) {
    var f = (c && c.fields) || {}, bad = [];
    (FIELDS[type] || []).forEach(function (d) { var v = String(f[d[0]] || '').trim(); if (!v) return; if (d[0] === 'pin') { if (!/^[0-9]{6}$/.test(v)) bad.push(d[0]); return; } if ((d[2] === 'tel' || d[2] === 'land' || d[2] === 'email' || d[2] === 'url') && !V[d[2]](v)) bad.push(d[0]); });
    return bad;
  }
  function title(type, c) {
    var f = (c && c.fields) || {};
    if (type === 'invitation') { var a = txt(f.bride, 40), b = txt(f.groom, 40); return a && b ? a + ' & ' + b : a || b || 'नया शादी कार्ड'; }
    return txt(f.name, 60) || txt(f.business, 60) || 'नया विज़िटिंग कार्ड';
  }
  function isEmpty(type, c) { var f = (c && c.fields) || {}; return !(FIELDS[type] || []).some(function (d) { return String(f[d[0]] || '').trim(); }); }

  function openLightbox(urls, i) {
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;touch-action:pan-y';
    var im = document.createElement('img'); im.style.cssText = 'max-width:96vw;max-height:88vh;object-fit:contain;border-radius:8px';
    var ct = document.createElement('div'); ct.style.cssText = 'position:absolute;top:14px;left:0;right:0;text-align:center;color:#fff;font:600 15px sans-serif';
    function show() { im.src = urls[i]; ct.textContent = (i + 1) + ' / ' + urls.length; }
    function step(d) { i = (i + d + urls.length) % urls.length; show(); }
    function btn(t, css, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'position:absolute;border:0;background:rgba(255,255,255,.18);color:#fff;font-size:28px;width:48px;height:48px;border-radius:50%;cursor:pointer;' + css; b.onclick = function (e) { e.stopPropagation(); fn(); }; ov.appendChild(b); }
    ov.appendChild(im); ov.appendChild(ct);
    if (urls.length > 1) { btn('\u2039', 'left:8px;top:50%;margin-top:-24px', function () { step(-1); }); btn('\u203A', 'right:8px;top:50%;margin-top:-24px', function () { step(1); }); }
    btn('\u2715', 'right:10px;top:8px;font-size:22px', function () { ov.remove(); });
    ov.onclick = function (e) { if (e.target === ov || e.target === im) ov.remove(); };
    var x0 = null; ov.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    ov.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50 && urls.length > 1) step(dx < 0 ? 1 : -1); }, { passive: true });
    show(); document.body.appendChild(ov);
  }

  var SOCSVG = {
    tg: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#fff" d="M21.5 4.3 2.9 11.5c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.4-1.5zM9.7 14.6l-.4 4 -1.4-4.6 10.3-6.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#fff" d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>',
    cal: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>',
    ig: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="#fff" stroke="none"/></svg>',
    yt: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="#fff"/><path d="M10 9l5 3-5 3z" fill="#e00"/></svg>',
    fb: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#fff" d="M14 8V6.5c0-.7.3-1 1-1h2V2h-3c-3 0-4.5 1.8-4.5 4.3V8H7v3.5h2.5V22H14V11.5h2.8L17.3 8z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#fff" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>'
  };
  // animated card buttons, every theme (John 26 Dec: "Har ek Button Animated ban sakta hai kya?"): pop-in, gentle hop, ring on Call/WhatsApp, shine, tap bounce; CSS only
  try { if (typeof document !== 'undefined' && !document.getElementById('lc-anim')) { var anx = document.createElement('style'); anx.id = 'lc-anim'; anx.textContent = '@keyframes lcaPop{0%{opacity:0;transform:scale(.4) translateY(10px)}70%{opacity:1;transform:scale(1.12)}100%{transform:scale(1)}}@keyframes lcaUp{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:none}}@keyframes lcaHop{0%,84%,100%{transform:none}88%{transform:translateY(-6px) scale(1.06)}92%{transform:translateY(0) scale(.97)}96%{transform:translateY(-2px)}}@keyframes lcaRing{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.55);opacity:0}}@keyframes lcaShine{0%,70%{transform:translateX(-120%) skewX(-20deg)}100%{transform:translateX(320%) skewX(-20deg)}}.fl-ics>a{animation:lcaPop .5s cubic-bezier(.3,1.4,.5,1) backwards;-webkit-tap-highlight-color:transparent}.fl-ics>a>span{position:relative;animation:lcaHop 7s ease-in-out 1.6s infinite;transition:transform .12s}.fl-ics>a:active>span{transform:scale(.86)!important;animation-play-state:paused}.fl-ics>a[data-act=whatsapp]>span::after,.fl-ics>a[data-act=call]>span::after{content:\'\';position:absolute;inset:0;border-radius:inherit;border:2px solid currentColor;opacity:0;pointer-events:none;animation:lcaRing 2.4s ease-out 1.2s infinite}.fl-ics>a[data-act=whatsapp]>span::after{border-color:#25d366}.fl-ics>a[data-act=call]>span::after{border-color:#0f9d58;animation-delay:2.4s}.fl-ics>a:nth-child(1){animation-delay:0.11s}.fl-ics>a:nth-child(1)>span{animation-delay:1.72s}.fl-ics>a:nth-child(2){animation-delay:0.17s}.fl-ics>a:nth-child(2)>span{animation-delay:1.84s}.fl-ics>a:nth-child(3){animation-delay:0.23s}.fl-ics>a:nth-child(3)>span{animation-delay:1.96s}.fl-ics>a:nth-child(4){animation-delay:0.29s}.fl-ics>a:nth-child(4)>span{animation-delay:2.08s}.fl-ics>a:nth-child(5){animation-delay:0.35s}.fl-ics>a:nth-child(5)>span{animation-delay:2.20s}.fl-ics>a:nth-child(6){animation-delay:0.41s}.fl-ics>a:nth-child(6)>span{animation-delay:2.32s}.fl-ics>a:nth-child(7){animation-delay:0.47s}.fl-ics>a:nth-child(7)>span{animation-delay:2.44s}.fl-ics>a:nth-child(8){animation-delay:0.53s}.fl-ics>a:nth-child(8)>span{animation-delay:2.56s}.fl-ics>a:nth-child(9){animation-delay:0.59s}.fl-ics>a:nth-child(9)>span{animation-delay:2.68s}.fl-ics>a:nth-child(10){animation-delay:0.65s}.fl-ics>a:nth-child(10)>span{animation-delay:2.80s}.fl-ics>a:nth-child(11){animation-delay:0.71s}.fl-ics>a:nth-child(11)>span{animation-delay:2.92s}.fl-ics>a:nth-child(12){animation-delay:0.77s}.fl-ics>a:nth-child(12)>span{animation-delay:3.04s}.fl-bt{position:relative;overflow:hidden;animation:lcaUp .5s ease-out .5s backwards;transition:transform .12s,filter .12s;-webkit-tap-highlight-color:transparent}.fl-bt:nth-of-type(2n){animation-delay:.6s}.fl-bt[data-act=savecontact]{animation:lcaUp .5s ease-out .45s backwards,svpl 2.2s ease-in-out 1s 3}.fl-bt::after{content:\'\';position:absolute;top:0;bottom:0;left:0;width:35%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.45),rgba(255,255,255,0));pointer-events:none;animation:lcaShine 4.5s ease-in-out 1.5s infinite}.fl-bt[data-act=miniweb]::after{animation-delay:3s}.fl-bt:active{transform:scale(.96);filter:brightness(.95)}.sr-act a,.sr-act button,.pf-sc,.fl-so a{animation:lcaPop .45s cubic-bezier(.3,1.4,.5,1) backwards;transition:transform .12s}.sr-act>*:nth-child(2){animation-delay:.07s}.sr-act>*:nth-child(3){animation-delay:.14s}.sr-act>*:nth-child(4){animation-delay:.21s}.sr-act>*:nth-child(5){animation-delay:.28s}.sr-act>*:nth-child(n+6){animation-delay:.35s}.sr-act a:active,.sr-act button:active,.pf-sc:active,.fl-so a:active{transform:scale(.92)}@media (prefers-reduced-motion:reduce){.fl-ics>a,.fl-ics>a>span,.fl-ics>a>span::after,.fl-bt,.fl-bt::after,.sr-act a,.sr-act button,.pf-sc,.fl-so a{animation:none!important}}'; (document.head || document.documentElement).appendChild(anx); } } catch (x) { }
  // real WhatsApp logo for every 💬 WhatsApp button/link on the page (John 26 Dec: "WhatsApp Button bhi change kar do, sab jagah")
  try { if (typeof document !== 'undefined' && !window.LCWaIcon && !document.querySelector('script[src*="lc-waicon.js"]')) { var wsx = document.createElement('script'); wsx.src = '/studio/lc-waicon.js'; wsx.async = true; (document.head || document.documentElement).appendChild(wsx); } } catch (x) { }

  function picture(cls, im, shape) {
    var i = el('img', cls); i.src = im.url; i.alt = ''; i.loading = 'lazy';
    i.style.width = im.size + 'px'; if (shape === 'circle') i.style.height = im.size + 'px';
    i.style.objectPosition = '50% ' + im.pos + '%'; return i;
  }

  var DONE_G = {
    wedding: ['🙏 विवाह सकुशल संपन्न हुआ', '💐 नवयुगल को सुखी वैवाहिक जीवन की हार्दिक शुभकामनाएँ। पधारने और आशीर्वाद देने के लिए आपका धन्यवाद।'],
    rasm: ['💐 शुभ रस्म सकुशल संपन्न हुई', 'जोड़े को आने वाले सुखी जीवन की ढेरों शुभकामनाएँ। पधारने और आशीर्वाद देने के लिए धन्यवाद।'],
    birthday: ['🎂 जन्मदिन समारोह सकुशल संपन्न हुआ', 'जन्मदिन की ढेरों शुभकामनाएँ — सदा खुश रहें, स्वस्थ रहें। आपके आने के लिए धन्यवाद।'],
    anniversary: ['💞 वर्षगाँठ समारोह सकुशल संपन्न हुआ', 'जोड़ी सदा यूँ ही सलामत रहे — ढेरों शुभकामनाएँ। आपके आने के लिए धन्यवाद।'],
    baby: ['👶 संस्कार सकुशल संपन्न हुआ', 'नन्हे मेहमान को उज्ज्वल और स्वस्थ जीवन की शुभकामनाएँ। आशीर्वाद देने के लिए आपका आभार।'],
    griha: ['🏡 शुभ कार्य सकुशल संपन्न हुआ', 'नए घर में सदा सुख, शांति और समृद्धि बनी रहे। पधारने के लिए आपका धन्यवाद।'],
    puja: ['🙏 कार्यक्रम प्रभु कृपा से सकुशल संपन्न हुआ', 'ईश्वर की कृपा आप सब पर सदा बनी रहे। पधारने के लिए धन्यवाद।'],
    opening: ['🎉 उद्घाटन सकुशल संपन्न हुआ', 'आपकी शुभकामनाओं के लिए धन्यवाद। हमें सेवा का अवसर देते रहें।'],
    formal: ['👏 कार्यक्रम सफलतापूर्वक संपन्न हुआ', 'आपकी उपस्थिति और सहयोग के लिए हार्दिक आभार।'],
    party: ['🥳 पार्टी शानदार रही', 'आपके आने से रौनक आ गई। धन्यवाद, फिर मिलेंगे!'],
    terahvi: ['🙏 आप सभी का आभार', 'दुःख की इस घड़ी में साथ देने के लिए परिवार हृदय से कृतज्ञ है। ईश्वर दिवंगत आत्मा को शांति दें।']
  };
  var DONE_K = { reception: 'wedding', engagement: 'rasm', roka: 'rasm', tilak: 'rasm', haldi: 'rasm', mehndi: 'rasm', sangeet: 'rasm', babyshower: 'baby', mundan: 'baby', annaprashan: 'baby', bhoomi: 'griha', jagran: 'puja', akhand: 'puja', school: 'formal', corporate: 'formal', kitty: 'party' };
  function invDone(d) {
    var ds = [d.fields.date].concat((d.events || []).map(function (e) { return e && e.date; })).map(function (x) { return V.date(x); }).filter(Boolean).sort();
    if (!ds.length) return false; var end = Date.parse(ds[ds.length - 1] + 'T23:59:59+05:30');
    return !isNaN(end) && Date.now() > end;
  }
  function doneGreeting(d, t, noName) {
    var k = t && t.occasion; k = DONE_G[k] ? k : (DONE_K[k] || (OCCASIONS[k] ? 'party' : 'wedding')); var g = DONE_G[k];
    var w = el('div', 'sr-done'); w.appendChild(el('div', 'sr-done-h', T(g[0])));
    var nm = [d.fields.bride, d.fields.groom].filter(Boolean).join(' & '); if (nm && !noName && k !== 'terahvi') w.appendChild(el('div', 'sr-done-n', nm));
    w.appendChild(el('div', 'sr-done-m', T(g[1]))); return w;
  }

  function buildInvitation(root, d, t, opts) {
    var f = d.fields, box = el('div', 'in');
    var isDone = !(opts && opts.demo) && invDone(d);
    if (isDone) { // all functions are over: only a thank-you card, the invitation details are hidden
      if (f.heading) box.appendChild(el('div', 'sr-h', f.heading));
      if (t.ornament) box.appendChild(el('div', 'sr-or', t.ornament));
      if (d.images.couple) box.appendChild(picture('sr-ph', d.images.couple, 'circle'));
      if (f.bride) box.appendChild(el('div', 'sr-nm', f.bride));
      if (f.bride && f.groom) box.appendChild(el('div', 'sr-amp', '&'));
      if (f.groom) box.appendChild(el('div', 'sr-nm', f.groom));
      var dd = fmtDate(f.date || ((d.events || []).filter(function (e) { return e && V.date(e.date); }).map(function (e) { return e.date; }).sort().pop() || '')); if (dd) { var db = el('div', 'sr-dt'); db.appendChild(el('div', '', dd)); box.appendChild(db); }
      var g = doneGreeting(d, t, true); g.style.margin = '1.4em 0 .4em'; box.appendChild(g);
      if (d.images.family) box.appendChild(picture('sr-fam', d.images.family, 'wide'));
      var sw0 = el('div', 'sr-cs'); sw0.appendChild(saveCardBtn(root, f)); box.appendChild(sw0);
      root.appendChild(box); return;
    }
    if (f.heading) box.appendChild(el('div', 'sr-h', f.heading));
    if (t.ornament) box.appendChild(el('div', 'sr-or', t.ornament));
    if (d.images.couple) box.appendChild(picture('sr-ph', d.images.couple, 'circle'));
    if (d.images.bride) box.appendChild(picture('sr-ph', d.images.bride, 'circle'));
    if (f.bride) box.appendChild(el('div', 'sr-nm', f.bride));
    if (f.bride_parents) box.appendChild(el('div', 'sr-par', f.bride_parents));
    if (f.bride && f.groom) box.appendChild(el('div', 'sr-amp', '&'));
    if (d.images.groom) box.appendChild(picture('sr-ph', d.images.groom, 'circle'));
    if (f.groom) box.appendChild(el('div', 'sr-nm', f.groom));
    if (f.groom_parents) box.appendChild(el('div', 'sr-par', f.groom_parents));
    if (f.message) box.appendChild(el('div', 'sr-msg', f.message));
    var dt = [fmtDate(f.date), fmtTime(f.time)].filter(Boolean);
    if (dt.length) { var b = el('div', 'sr-dt'); dt.forEach(function (x) { b.appendChild(el('div', '', x)); }); box.appendChild(b); }
    if (f.venue || f.address || V.url(f.maplink)) {
      var v = el('div', 'sr-ven'); if (f.venue) v.appendChild(el('b', '', f.venue)); if (f.address) v.appendChild(el('div', '', f.address));
      box.appendChild(v);
    }
    if (d.events.length) {
      var ev = el('div', 'sr-evs'); ev.appendChild(el('div', 'sr-sub', T('कार्यक्रम')));
      d.events.forEach(function (e) {
        if (!e.title && !e.date && !e.place) return;
        var c = el('div', 'sr-ev'); c.appendChild(el('b', '', e.title || T('कार्यक्रम')));
        var w = [fmtDate(e.date), fmtTime(e.time)].filter(Boolean).join(' · '); if (w) c.appendChild(el('div', '', w)); if (e.place) c.appendChild(el('div', '', e.place)); ev.appendChild(c);
      });
      if (ev.children.length > 1) box.appendChild(ev);
    }
    if (d.images.family) box.appendChild(picture('sr-fam', d.images.family, 'wide'));
    if (f.extra) {
      var ex = String(f.extra).split(/\s*\|\s*/).filter(Boolean); // "|" separates paragraphs: e.g. घर की रौनक | विनीत: ... | दर्शनाभिलाषी: ...
      ex.forEach(function (t, i) {
        var d = el('div', 'sr-msg'); d.style.margin = (i ? '1.3em' : '1.1em') + ' 0 0';
        var m = /^([^:：]{2,24})([:：])\s*([\s\S]+)$/.exec(t);
        if (m) { var lb = el('b', '', m[1] + m[2]); lb.style.cssText = 'display:block;color:var(--ac);margin-bottom:.3em'; d.appendChild(lb); d.appendChild(document.createTextNode(m[3])); } else d.textContent = t;
        box.appendChild(d);
      });
    }
    var cs = [[f.c1_name, V.tel(f.c1_phone)], [f.c2_name, V.tel(f.c2_phone)]].filter(function (x) { return x[1]; });
    if (cs.length) { var cw = el('div', 'sr-cs'); cw.appendChild(el('div', 'sr-sub', T('संपर्क'))); cs.forEach(function (x) { var hp = d.style && d.style.hide_phone === true; cw.appendChild(act(link('sr-call', '📞 ' + (hp ? (x[0] || T('संपर्क करें')) : (x[0] ? x[0] + ' : ' : '') + x[1].slice(0, 5) + ' ' + x[1].slice(5)), 'tel:+91' + x[1]), 'call')); }); box.appendChild(cw); }
    var mu = V.url(f.maplink) || ((f.venue || f.address) ? maps([f.venue, f.address].filter(Boolean).join(', ')) : '');
    if (mu) { var mw = el('div', 'sr-cs'); mw.appendChild(act(link('sr-call', '\uD83D\uDCCD ' + T('लोकेशन देखें / रास्ता खोलें'), mu), 'map')); box.appendChild(mw); }
    var up = (opts && opts.noShagun) ? '' : V.upi(f.upi);
    if (up) {
      var sg = el('div', 'sr-cs sr-sg'); sg.appendChild(el('div', 'sr-sub', '\uD83C\uDF81 ' + T('शगुन')));
      sg.appendChild(el('div', 'sr-msg', T('आशीर्वाद के साथ शगुन भेजना चाहें तो UPI से भेज सकते हैं।')));
      var upl = 'upi://pay?pa=' + encodeURIComponent(up) + (f.upi_name ? '&pn=' + encodeURIComponent(f.upi_name) : '') + '&cu=INR&tn=' + encodeURIComponent('Shagun');
      var pl = act(link('sr-call', '🎁 ' + T('शगुन भेजें') + (f.upi_name ? ' · ' + f.upi_name : '') + '  ▼', '#'), 'shagun');
      var dt = el('div', ''); dt.hidden = true; dt.style.cssText = 'margin-top:10px';
      pl.addEventListener('click', function (e) { e.preventDefault(); dt.hidden = !dt.hidden; pl.textContent = pl.textContent.replace(/[▼▲]$/, dt.hidden ? '▼' : '▲'); });
      sg.appendChild(pl); sg.appendChild(dt);
      dt.appendChild(el('div', 'sr-msg', T('आशीर्वाद के साथ शगुन भेजना चाहें तो नीचे QR स्कैन करें या UPI ID कॉपी करके अपने किसी भी UPI ऐप से भेजें।')));
      var qd = el('div', ''); qd.style.cssText = 'text-align:center;margin:10px 0 2px';
      try { if (window.StudioQR) { var qc = document.createElement('canvas'); window.StudioQR.draw(qc, unescape(encodeURIComponent(upl)), 300); qc.style.cssText = 'width:170px;height:170px;background:#fff;padding:8px;border-radius:12px'; qd.appendChild(qc); qd.appendChild(el('div', 'sr-sub', T('किसी भी UPI ऐप से स्कैन करें'))); } } catch (e) { }
      dt.appendChild(qd);
      var cp = el('button', 'sr-save', T('UPI ID कॉपी करें') + ': ' + up); cp.type = 'button'; cp.onclick = function () { try { navigator.clipboard.writeText(up); cp.textContent = T('✓ कॉपी हो गया'); } catch (e) { window.prompt(up, up); } };
      dt.appendChild(cp);
      var dn = el('button', 'sr-save', '✅ ' + T('मैंने शगुन भेज दिया')); dn.type = 'button'; dn.style.cssText = 'font-size:1.25em;padding:1.05em 1em;margin-top:14px;width:100%;background:#1ea952;color:#fff;border-color:#1ea952;font-weight:800'; dn.onclick = function () { shagunOverlay('form', f, opts); }; dt.appendChild(dn); box.appendChild(sg);
    }
    try {
      var rem = []; var nmz = [f.bride, f.groom].filter(Boolean).join(' & ') || f.heading || 'Invitation';
      var plc = [f.venue, f.address].filter(Boolean).join(', ');
      if (V.date(f.date)) rem.push({ t: nmz, d: f.date, m: V.time(f.time) || '', p: plc });
      (d.events || []).slice(0, 6).forEach(function (e) { if (e && V.date(e.date)) rem.push({ t: nmz + ' – ' + (e.title || 'Function'), d: e.date, m: V.time(e.time) || '', p: e.place || plc }); });
      try { window.__INV_BASE = { t: nmz, p: plc }; } catch (e5) {}
      try { window.__INV_REM = rem.map(function (e) { return { t: e.t, d: e.d, m: e.m, p: e.p, l: location.href.split('#')[0] }; }); } catch (e4) {}
      if (rem.length && !isDone) {
        var rw = el('div', 'sr-cs'); rw.appendChild(el('div', 'sr-sub', '\uD83D\uDD14 ' + T('function याद रखें')));
        var pad = function (n) { return (n < 10 ? '0' : '') + n; };
        var lt = function (x) { return x.getFullYear() + pad(x.getMonth() + 1) + pad(x.getDate()) + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00'; };
        var ie = function (x) { return String(x || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); };
        var b1 = el('button', 'sr-save', '\uD83D\uDCC5 ' + T('Calendar में reminder जोड़ें')); b1.type = 'button';
        var mkIcs = function () {
          var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LiveCard//Invitation//HI', 'CALSCALE:GREGORIAN'];
          rem.forEach(function (e, i) {
            L.push('BEGIN:VEVENT', 'UID:inv' + Date.now() + i + '@livecard.in', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''));
            var al = function (tr, tx) { L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + ie(tx), 'TRIGGER:' + tr, 'END:VALARM'); };
            if (e.m) { var st = new Date(e.d + 'T' + e.m + ':00'), en = new Date(st.getTime() + 2 * 3600e3); L.push('DTSTART:' + lt(st), 'DTEND:' + lt(en)); }
            else { var d0 = new Date(e.d + 'T00:00:00'), d1 = new Date(d0.getTime() + 864e5 + 3600e3); L.push('DTSTART;VALUE=DATE:' + lt(d0).slice(0, 8), 'DTEND;VALUE=DATE:' + lt(d1).slice(0, 8)); }
            L.push('SUMMARY:' + ie('\uD83C\uDF8A ' + e.t)); if (e.p) L.push('LOCATION:' + ie(e.p)); L.push('DESCRIPTION:' + ie(location.href));
            if (e.m) { var hh = +e.m.slice(0, 2), mm = +e.m.slice(3, 5), bm = hh * 60 + mm - 480; al('-P1D', 'Kal function hai: ' + e.t); al(bm >= 120 ? '-PT' + bm + 'M' : '-PT2H', 'Aaj function hai: ' + e.t); al('-PT1H', '1 ghante baad: ' + e.t); } else { al('-PT15H', 'Kal function hai: ' + e.t); al('PT8H', 'Aaj function hai: ' + e.t); }
            L.push('END:VEVENT');
          });
          L.push('END:VCALENDAR');
          return L.join('\r\n');
        };
        var icsDl = function () {
          var tx = mkIcs(), bl = new Blob([tx], { type: 'text/calendar;charset=utf-8' });
          try { var fl = new File([bl], 'function.ics', { type: 'text/calendar' }); if (/Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [fl] })) { navigator.share({ files: [fl], title: nmz }).catch(function () {}); return; } } catch (e6) {}
          var u = URL.createObjectURL(bl), a = document.createElement('a'); a.href = u; a.download = 'function.ics'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(u); }, 4000);
        };
        var gUrl = function (e) {
          var ds; if (e.m) { var st = new Date(e.d + 'T' + e.m + ':00'), en = new Date(st.getTime() + 2 * 3600e3); ds = lt(st) + '/' + lt(en); } else { var d0 = new Date(e.d + 'T00:00:00'), d1 = new Date(d0.getTime() + 864e5 + 3600e3); ds = lt(d0).slice(0, 8) + '/' + lt(d1).slice(0, 8); }
          return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('\uD83C\uDF8A ' + e.t) + '&dates=' + ds + '&ctz=Asia/Kolkata' + (e.p ? '&location=' + encodeURIComponent(e.p) : '') + '&details=' + encodeURIComponent(location.href.split('#')[0]);
        };
        b1.onclick = function () {
          var ov = el('div', ''); ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center';
          var bx = el('div', ''); bx.style.cssText = 'background:#fff;color:#222;width:100%;max-width:520px;max-height:90vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px;box-sizing:border-box;font:15px system-ui,sans-serif;text-align:left'; ov.appendChild(bx);
          ov.addEventListener('click', function (ev) { if (ev.target === ov) ov.remove(); });
          var hd = el('div', '', '\uD83D\uDCC5 ' + T('फ़ोन के Calendar में सेव करें')); hd.style.cssText = 'font-weight:800;font-size:17px;margin-bottom:4px'; bx.appendChild(hd);
          var sb2 = el('div', '', T('function से 1 दिन पहले और उसी दिन सुबह reminder आएगा।')); sb2.style.cssText = 'font-size:13px;color:#555;margin-bottom:12px'; bx.appendChild(sb2);
          var bst = 'display:block;width:100%;box-sizing:border-box;margin:0 0 10px;padding:13px;border-radius:12px;font:800 15px system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer';
          var p1 = el('button', '', '\uD83D\uDCF2 ' + T('फ़ोन Calendar (reminder के साथ)')); p1.type = 'button'; p1.style.cssText = bst + ';border:0;background:#8b1a2b;color:#fff'; p1.onclick = function () { icsDl(); p1.textContent = '\u2713 ' + T('Calendar खोलकर सेव/Add दबाएँ'); }; bx.appendChild(p1);
          rem.forEach(function (e) { var g = el('a', '', 'G  ' + T('Google Calendar') + (rem.length > 1 ? ' – ' + e.t.split(' – ').pop() : '')); g.href = gUrl(e); g.target = '_blank'; g.rel = 'noopener'; g.style.cssText = bst + ';border:1.5px solid #1a73e8;color:#1a73e8;background:#fff'; bx.appendChild(g); });
          var nt = el('div', '', T('Google Calendar में सेव करते समय "Notification" में 1 दिन पहले चुन लें।')); nt.style.cssText = 'font-size:12px;color:#666;margin:2px 0 10px'; bx.appendChild(nt);
          var cl = el('button', '', T('बंद करें')); cl.type = 'button'; cl.style.cssText = bst + ';border:1.5px solid #cfd4dc;background:#fff;color:#333'; cl.onclick = function () { ov.remove(); }; bx.appendChild(cl);
          document.body.appendChild(ov); b1.textContent = '\u2713 ' + T('Calendar में सेव करें');
        };
        rw.appendChild(b1);
        box.appendChild(rw);
      }
    } catch (e3) {}
    var sw = el('div', 'sr-cs'); sw.appendChild(saveCardBtn(root, f)); box.appendChild(sw);
    root.appendChild(box);
  }

  /* extra numbers on a visiting card: alternate mobile + office fixed line → [[key, label hi, label en, shown text, tel: link]] */
  function landShow(v, d) { var t = String(v || '').replace(/[^\d+\-\s()]/g, '').replace(/\s+/g, ' ').trim(); if (/[\s\-()]/.test(t)) return t; if (/^1(800|860)/.test(d)) return d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7); return '0' + d; }
  function landHref(d) { return /^1(800|860)/.test(d) ? 'tel:' + d : 'tel:+91' + d; }
  function extraPh(f) { var o = [], m = V.tel(f.mobile), a = V.tel(f.mobile2), l = V.land(f.landline);
    if (a && a !== m) o.push(['mobile2', 'दूसरा मोबाइल', 'Alternate', '+91 ' + a.slice(0, 5) + ' ' + a.slice(5), 'tel:+91' + a, '📱']);
    if (l && l !== m && l !== a) o.push(['landline', 'ऑफ़िस फ़ोन', 'Office', landShow(f.landline, l), landHref(l), '☎️']);
    return o; }
  function vesc(v) { return String(v || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function vcardText(f, compact) {
    var tel = V.tel(f.mobile), wa = V.tel(f.whatsapp), em = V.email(f.email), web = V.url(f.website), nm = f.name || f.business || '';
    if (!nm && !tel) return '';
    var L = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vesc(nm) + ';;;;', 'FN:' + vesc(nm)];
    if (f.business) L.push('ORG:' + vesc(f.business));
    if (f.designation) L.push('TITLE:' + vesc(f.designation));
    if (tel) L.push('TEL;TYPE=CELL:+91' + tel);
    if (wa && wa !== tel) L.push('TEL;TYPE=WORK:+91' + wa);
    extraPh(f).forEach(function (x) { L.push((x[0] === 'landline' ? 'TEL;TYPE=WORK,VOICE:' : 'TEL;TYPE=CELL:') + x[4].replace(/^tel:/, '')); });
    if (em) L.push('EMAIL:' + vesc(em));
    if (web) L.push('URL:' + web);
    if ((f.address || f.city || f.pin) && !compact) L.push('ADR;TYPE=WORK:;;' + vesc(String(f.address || '').replace(/\s*\n\s*/g, ', ').replace(/[\s,]+$/, '')) + ';' + vesc(f.city || '') + ';' + vesc(f.state || '') + ';' + vesc(/^[0-9]{6}$/.test(String(f.pin || '').trim()) ? String(f.pin).trim() : '') + ';India');
    L.push('END:VCARD'); return L.join('\r\n');
  }
  function saveVcard(f) {
    var t = vcardText(f, false); if (!t) return;
    var NV = null; try { NV = window.ViNative || (window.parent && window.parent !== window && window.parent.ViNative) || null; } catch (x) { }
    if (NV && NV.addContact) { try { var xp0 = extraPh(f); NV.addContact(JSON.stringify({ name: f.name || f.business || '', phone: V.tel(f.mobile) ? '+91' + V.tel(f.mobile) : '', wa: V.tel(f.whatsapp) && V.tel(f.whatsapp) !== V.tel(f.mobile) ? '+91' + V.tel(f.whatsapp) : (xp0[0] ? xp0[0][4].replace(/^tel:/, '') : ''), email: V.email(f.email) || '', org: f.business || '', title: f.designation || '', web: V.url(f.website) || '', addr: f.address || '' })); return; } catch (x2) { } }
    // Android browser: open the phone's share sheet with the contact file -> "Contacts" saves it directly (no download)
    try {
      if (/Android/i.test(navigator.userAgent) && navigator.canShare && window.File) {
        var nm0 = (f.name || f.business || 'contact').replace(/[^\w\u0900-\u097F ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'contact';
        var tps = ['text/vcard', 'text/x-vcard'];
        for (var ti = 0; ti < tps.length; ti++) {
          var vf = new File([t], nm0 + '.vcf', { type: tps[ti] });
          if (navigator.canShare({ files: [vf] })) { navigator.share({ files: [vf], title: f.name || f.business || 'Contact' }).catch(function () { }); return; }
        }
      }
    } catch (xs) { }
    try {
      if (/Android/i.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent)) {
        var E = function (k, v) { return v ? 'S.' + k + '=' + encodeURIComponent(v) + ';' : ''; }, tl = V.tel(f.mobile), wl = V.tel(f.whatsapp);
        var iu = 'intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.dir/raw_contact;' + E('name', f.name || f.business || '') + E('phone', tl ? '+91' + tl : '') + E('phone_type', tl ? '2' : '') + E('secondary_phone', wl && wl !== tl ? '+91' + wl : (extraPh(f)[0] ? extraPh(f)[0][4].replace(/^tel:/, '') : '')) + E('email', V.email(f.email) || '') + E('company', f.business || '') + E('job_title', f.designation || '') + E('postal', f.address || '') + 'end';
        var gone = false, hv = function () { if (document.hidden) gone = true; }; document.addEventListener('visibilitychange', hv);
        try { window.top.location.href = iu; } catch (x4) { location.href = iu; }
        setTimeout(function () { document.removeEventListener('visibilitychange', hv); if (!gone && !document.hidden) dlVcf(f, t); }, 1800);
        return;
      }
    } catch (x3) { }
    dlVcf(f, t);
  }
  function dlVcf(f, t) {
    var nm = (f.name || f.business || 'contact').replace(/[^\w\u0900-\u097F ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'contact';
    try {
      var b = new Blob([t], { type: 'text/vcard;charset=utf-8' }), a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = nm + '-' + Date.now().toString(36).slice(-4) + '.vcf'; document.body.appendChild(a); a.click(); vcfTip();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) { location.href = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(t); }
  }
  function vcfTip() {
    try { var hi0 = false; try { hi0 = (localStorage.getItem('sp_lang') || '') === 'hi' || /hi/i.test(document.documentElement.lang || ''); } catch (e0) { } var P = function (a, b) { return hi0 ? a : b; }; var d = document.createElement('div'); d.textContent = P('डाउनलोड होते ही नीचे "Open / खोलें" दबाएँ — नंबर कॉन्टैक्ट में सेव हो जाएगा', 'When the download finishes, tap "Open" — the number is saved to your contacts');
      d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:90px;z-index:99999;background:#111;color:#fff;padding:12px 14px;border-radius:12px;font:600 14px Hind,system-ui,sans-serif;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.3)';
      document.body.appendChild(d); setTimeout(function () { d.remove(); }, 5000); } catch (e) { }
  }
  function qrImage(f) {
    var t = vcardText(f, true); if (!t || !window.StudioQR) return null;
    try { var cv = document.createElement('canvas'); window.StudioQR.draw(cv, unescape(encodeURIComponent(t)), 320);
      var im = el('img', 'sr-qrimg'); im.src = cv.toDataURL('image/png'); im.alt = 'कॉन्टैक्ट QR कोड'; im.width = 160; im.height = 160; return im; } catch (e) { return null; }
  }
  function deliverImage(blob, nm, done, caption) {
    caption = caption || '';
    function fallbackOverlay() {
      var u = URL.createObjectURL(blob), ov = el('div', ''); ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;gap:12px';
      var im = document.createElement('img'); im.src = u; im.style.cssText = 'max-width:100%;max-height:70vh;border-radius:10px;background:#fff';
      var tx = el('div', '', T('फ़ोटो को दबाकर रखें और "इमेज सेव करें" चुनें')); tx.style.cssText = 'color:#fff;font-size:14px;text-align:center';
      var cl = el('button', '', T('बंद करें')); cl.type = 'button'; cl.style.cssText = 'padding:10px 22px;border-radius:10px;border:0;background:#fff;font-weight:600';
      cl.onclick = function () { ov.remove(); URL.revokeObjectURL(u); }; ov.appendChild(im); ov.appendChild(tx); ov.appendChild(cl); document.body.appendChild(ov);
    }
    function viaAnchor() {
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nm + '.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); } catch (e) { fallbackOverlay(); }
    }
    if (window.ViNative) {
      var rd0 = new FileReader();
      rd0.onload = function () { try { var u0 = window.ViNative.save(String(rd0.result).split(',')[1], nm + '-' + Date.now()); if (u0) { if (caption && window.ViNative.shareImgText) window.ViNative.shareImgText(u0, caption); else { if (caption) { try { navigator.clipboard.writeText(caption); var tt = el('div', '', T('लिंक कॉपी हो गया है। WhatsApp में फ़ोटो के नीचे पेस्ट कर दें।')); tt.style.cssText = 'position:fixed;left:12px;right:12px;bottom:90px;z-index:99999;background:#1b1b1b;color:#fff;padding:12px;border-radius:10px;text-align:center;font-size:14px'; document.body.appendChild(tt); setTimeout(function () { tt.remove(); }, 4500); } catch (e2) { } } window.ViNative.share(u0); } done(); return; } } catch (e) { } fallbackOverlay(); done(); };
      rd0.onerror = function () { fallbackOverlay(); done(); }; rd0.readAsDataURL(blob); return;
    }
    var C = window.Capacitor, P = C && C.Plugins;
    if (P && P.Filesystem && P.Share) {
      var rd = new FileReader();
      rd.onload = function () {
        var b64 = String(rd.result).split(',')[1];
        P.Filesystem.writeFile({ path: nm + '.png', data: b64, directory: 'CACHE' }).then(function (r) { return P.Share.share({ title: nm, text: caption || undefined, files: [r.uri], dialogTitle: T('कार्ड फ़ोटो सेव / शेयर करें') }); }).then(done, function () { fallbackOverlay(); done(); });
      };
      rd.onerror = function () { fallbackOverlay(); done(); }; rd.readAsDataURL(blob); return;
    }
    try {
      var file = new File([blob], nm + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) { navigator.share({ files: [file], title: nm, text: caption || undefined }).then(done, function () { viaAnchor(); done(); }); return; }
    } catch (e) { }
    viaAnchor(); done();
  }
  function loadImg(src) { return new Promise(function (ok) { if (!src) return ok(null); var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  function wrapText(x, t, mx, font, maxLines) {
    x.font = font; var words = String(t).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { var tt = cur ? cur + ' ' + w : w; if (x.measureText(tt).width > mx && cur) { lines.push(cur); cur = w; } else cur = tt; });
    if (cur) lines.push(cur); if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/.{1,2}$/, '…'); } return lines;
  }
  function drawVisitingImage(root, f) {
    var hdEl = root.querySelector('.hd'), cs = hdEl ? getComputedStyle(hdEl) : null, ac = (cs && cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') ? cs.backgroundColor : '#12307f', fg = (cs && cs.color) || '#ffffff';
    var lgEl = root.querySelector('img.sr-lg'), phEl = root.querySelector('.ph img, img.ph');
    var slug = ''; try { slug = new URLSearchParams(location.search).get('s') || ''; } catch (e) { }
    var url = canonUrl();
    return Promise.all([loadImg(phEl && phEl.src), loadImg(lgEl && lgEl.src)]).then(function (im) {
      var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d');
      var FF = '"Hind","Noto Sans Devanagari",system-ui,sans-serif';
      var bz0 = f.business || f.name || '', bn0 = wrapText(x, bz0, 900, '700 60px ' + FF, 2).length, y0 = (im[1] ? 50 + 90 + 20 : 105), hh = Math.max(340, y0 + 60 + (bn0 - 1) * 68 + 24 + 142);
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.fillStyle = ac; x.fillRect(0, 0, W, hh);
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      var y = (im[1] ? 50 : 105);
      if (im[1]) { var lh = 90, lw = Math.min(360, im[1].width * lh / im[1].height); x.drawImage(im[1], (W - lw) / 2, y, lw, lh); y += lh + 20; }
      x.fillStyle = fg;
      var biz = f.business || f.name || ''; var bl = wrapText(x, biz, 900, '700 60px ' + FF, 2); bl.forEach(function (l, i) { x.font = '700 60px ' + FF; x.fillText(l, W / 2, y + 60 + i * 68); });
      var cx = W / 2, cy = hh, r = 130;
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, r + 12, 0, Math.PI * 2); x.fill();
      if (im[0]) { x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip(); var s = Math.max(2 * r / im[0].width, 2 * r / im[0].height); x.drawImage(im[0], cx - im[0].width * s / 2, cy - im[0].height * s / 2, im[0].width * s, im[0].height * s); x.restore(); }
      else { x.fillStyle = ac; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.fillStyle = fg; x.font = '700 120px ' + FF; x.fillText(String(f.name || f.business || '?').trim().charAt(0).toUpperCase(), cx, cy + 42); }
      var ty = cy + r + 85; x.fillStyle = '#14203d';
      if (f.name) { x.font = '700 64px ' + FF; x.fillText(String(f.name).slice(0, 40), W / 2, ty); ty += 62; }
      if (f.designation) { x.fillStyle = '#5a6a8c'; x.font = '400 38px ' + FF; x.fillText(String(f.designation).slice(0, 50), W / 2, ty); ty += 30; }
      if (f.dealsin) { x.fillStyle = '#5a6a8c'; x.font = '400 34px ' + FF; wrapText(x, dealP() + f.dealsin, 900, '400 34px ' + FF, 2).forEach(function (l) { ty += 44; x.font = '400 34px ' + FF; x.fillText(l, W / 2, ty); }); }
      ty += 40; x.textAlign = 'left'; x.fillStyle = '#14203d';
      var rows = []; var tel = V.tel(f.mobile), wa = V.tel(f.whatsapp), em = V.email(f.email), web = V.url(f.miniweb) || V.url(f.website);
      if (tel) rows.push(['📞', '+91 ' + tel.slice(0, 5) + ' ' + tel.slice(5)]); if (wa && wa !== tel) rows.push(['\u0000wa', 'WhatsApp +91 ' + wa]);
      extraPh(f).forEach(function (x) { rows.push([x[5], x[3]]); });
      if (em) rows.push(['✉️', em]); if (web) rows.push(['🌐', String(web).replace(/^https?:\/\//, '').slice(0, 40)]);
      if (f.address) wrapText(x, fullAddr(f), 620, '400 36px ' + FF, 3).forEach(function (l, i) { rows.push([i ? '' : '📍', l]); });
      rows.forEach(function (rw) { if (ty > H - 120) return; x.font = '400 40px ' + FF; if (rw[0] === '\u0000wa') { try { var wp = new Path2D(SOCSVG.wa.split('d="')[1].split('"')[0]); x.save(); x.translate(92, ty - 36); x.scale(42 / 24, 42 / 24); x.fillStyle = '#25D366'; x.fill(wp); x.restore(); } catch (e) { x.fillText('\uD83D\uDCAC', 90, ty); } } else x.fillText(rw[0], 90, ty); x.font = '400 40px ' + FF; x.fillText(rw[1], 160, ty); ty += 62; });
      try { var qc = document.createElement('canvas'); window.StudioQR.draw(qc, unescape(encodeURIComponent(url)), 360); x.fillStyle = '#fff'; x.fillRect(W - 290, H - 290, 230, 230); x.drawImage(qc, W - 285, H - 285, 220, 220); } catch (e) { }
      x.fillStyle = '#5a6a8c'; x.font = '400 30px ' + FF; x.textAlign = 'left'; x.fillText('LiveCard · livecard.in', 90, H - 70);
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, 'image/png'); });
    });
  }
  function shagunOverlay(kind, f, opts) {
    var ov = el('div', ''); ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;gap:14px;text-align:center;font-family:system-ui,sans-serif';
    function close() { try { var v = ov.querySelector('video'); if (v) v.pause(); } catch (e) { } ov.remove(); }
    function btn(t, bg, fg, fn) { var b = el('button', '', t); b.type = 'button'; b.style.cssText = 'padding:12px 22px;border-radius:12px;border:0;font:700 16px system-ui,sans-serif;background:' + bg + ';color:' + fg + ';cursor:pointer'; b.onclick = fn; return b; }
    if (kind === 'ask') {
      var cd = el('div', ''); cd.style.cssText = 'background:#fff;border-radius:18px;padding:22px 20px;max-width:340px;width:100%';
      var h = el('div', '', '\uD83C\uDF81 ' + T('क्या आपने शगुन भेज दिया?')); h.style.cssText = 'font:700 19px system-ui,sans-serif;color:#7a0a10;margin-bottom:6px';
      var m = el('div', '', T('अपने UPI ऐप में भुगतान पूरा होने के बाद "हाँ" दबाएँ।')); m.style.cssText = 'font-size:14px;color:#555;margin-bottom:14px';
      var row = el('div', ''); row.style.cssText = 'display:flex;gap:10px;justify-content:center';
      row.appendChild(btn(T('✅ हाँ, भेज दिया'), '#1ea952', '#fff', function () { close(); shagunOverlay('form', f, opts); }));
      row.appendChild(btn(T('अभी नहीं'), '#eee', '#333', close));
      cd.appendChild(h); cd.appendChild(m); cd.appendChild(row); ov.appendChild(cd); document.body.appendChild(ov); return;
    }
    if (kind === 'form' && opts && opts.onShagun && !opts.demo) {
      var fc = el('div', ''); fc.style.cssText = 'background:#fff;border-radius:18px;padding:20px;max-width:340px;width:100%;text-align:left';
      var fh = el('div', '', '🎁 ' + T('शगुन की जानकारी')); fh.style.cssText = 'font:700 19px system-ui,sans-serif;color:#7a0a10;margin-bottom:4px';
      var fs = el('div', '', T('ताकि परिवार जान सके कि शगुन किसने भेजा।')); fs.style.cssText = 'font-size:13px;color:#666;margin-bottom:10px';
      fc.appendChild(fh); fc.appendChild(fs);
      function inp(ph, type, mode) { var i = document.createElement('input'); i.placeholder = ph; i.type = type || 'text'; if (mode) i.setAttribute('inputmode', mode); i.style.cssText = 'width:100%;box-sizing:border-box;margin:5px 0;padding:11px;border:1px solid #d9c3a0;border-radius:10px;font:16px system-ui,sans-serif'; fc.appendChild(i); return i; }
      var ni = inp(T('आपका नाम *')), ai = inp(T('भेजी गई रकम (₹)'), 'tel', 'numeric'), mi = inp(T('आपका मोबाइल (वैकल्पिक)'), 'tel', 'numeric'), gi = inp(T('शुभकामना संदेश (वैकल्पिक)'));
      ni.maxLength = 60; ai.maxLength = 7; mi.maxLength = 10; gi.maxLength = 200;
      var shotBlob = null;
      var sl = el('div', '', T('पेमेंट का स्क्रीनशॉट (वैकल्पिक)')); sl.style.cssText = 'font-size:13px;color:#555;margin-top:8px'; fc.appendChild(sl);
      var sr2 = el('div', ''); sr2.style.cssText = 'display:flex;gap:8px;margin:5px 0'; fc.appendChild(sr2);
      var sthumb = el('div', ''); sthumb.style.cssText = 'font-size:13px;color:#1b7a3a;min-height:16px'; fc.appendChild(sthumb);
      function pick(cam) {
        var fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*'; if (cam) fi.setAttribute('capture', 'environment'); fi.style.display = 'none';
        fi.onchange = function () {
          var fl = fi.files && fi.files[0]; if (!fl) return; sthumb.textContent = T('फ़ोटो तैयार हो रही है…');
          var im = new Image(), u = URL.createObjectURL(fl);
          im.onload = function () {
            var mx = 1000, sc = Math.min(1, mx / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
            cv.toBlob(function (b) { if (b && b.size < 1400000) { shotBlob = b; sthumb.textContent = '✅ ' + T('स्क्रीनशॉट जुड़ गया'); } else { shotBlob = null; sthumb.textContent = T('फ़ोटो बहुत बड़ी है, दूसरी चुनें'); } }, 'image/jpeg', 0.75);
          };
          im.onerror = function () { sthumb.textContent = T('फ़ोटो खुल नहीं पाई'); }; im.src = u;
        };
        document.body.appendChild(fi); fi.click(); setTimeout(function () { fi.remove(); }, 60000);
      }
      function sbtn(t, cam) { var b = el('button', '', t); b.type = 'button'; b.style.cssText = 'flex:1;padding:10px 6px;border:1px solid #d9c3a0;border-radius:10px;background:#fffaf0;color:#3b2a14;font:600 14px system-ui,sans-serif;cursor:pointer'; b.onclick = function () { pick(cam); }; return b; }
      sr2.appendChild(sbtn('📷 ' + T('कैमरा'), true)); sr2.appendChild(sbtn('🖼 ' + T('गैलरी'), false));
      var er = el('div', ''); er.style.cssText = 'color:#b00020;font-size:13px;min-height:16px'; fc.appendChild(er);
      var fr = el('div', ''); fr.style.cssText = 'display:flex;gap:10px;margin-top:6px';
      var sb2 = btn(T('✅ भेजें'), '#1ea952', '#fff', async function () {
        var nm = ni.value.trim(); if (!nm) { er.textContent = T('अपना नाम लिखें'); return; }
        var am = parseInt(ai.value.replace(/\D/g, '')); var mb = mi.value.replace(/\D/g, ''); if (mb && !/^[6-9][0-9]{9}$/.test(mb)) { er.textContent = T('सही 10 अंक का मोबाइल नंबर डालें'); return; }
        sb2.disabled = true; er.textContent = '';
        var r = 'err'; try { r = await opts.onShagun({ name: nm, amount: am > 0 ? am : null, message: gi.value.trim(), mobile: mb, shot: shotBlob }); } catch (e) { }
        if (r !== 'ok') { sb2.disabled = false; er.textContent = T('अभी सेव नहीं हो पाया। दोबारा कोशिश करें।'); return; }
        close(); shagunOverlay('video', f, opts);
      });
      var sk = btn(T('छोड़ें'), '#eee', '#333', function () { close(); shagunOverlay('video', f, opts); });
      fr.appendChild(sb2); fr.appendChild(sk); fc.appendChild(fr); ov.appendChild(fc); document.body.appendChild(ov); return;
    }
    var who = (f.bride && f.groom) ? f.bride + ' & ' + f.groom : (f.bride || f.groom || '');
    var v = document.createElement('video'); v.src = '/studio/media/shagun-thanks.mp4'; v.poster = '/studio/media/shagun-thanks.jpg'; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.controls = true;
    v.style.cssText = 'width:100%;max-width:560px;max-height:60vh;border-radius:14px;background:#000'; ov.appendChild(v);
    var t1 = el('div', '', '\uD83D\uDE4F ' + T('आपके शगुन और आशीर्वाद के लिए हार्दिक धन्यवाद!')); t1.style.cssText = 'color:#fff;font:700 19px system-ui,sans-serif;max-width:520px';
    ov.appendChild(t1); if (who) { var t2 = el('div', '', who); t2.style.cssText = 'color:#f5d77a;font:600 17px system-ui,sans-serif'; ov.appendChild(t2); }
    ov.appendChild(btn(T('बंद करें'), '#fff', '#333', close)); document.body.appendChild(ov);
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { }
  }
  var SG_WAIT = 0, SG_F = null, SG_O = null, SG_BOUND = false;
  function shagunWatch(f, o) {
    SG_WAIT = Date.now(); SG_F = f; SG_O = o;
    if (SG_BOUND) return; SG_BOUND = true;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden || !SG_WAIT) return; var dt = Date.now() - SG_WAIT; SG_WAIT = 0;
      if (dt > 2500 && dt < 20 * 60 * 1000) shagunOverlay('ask', SG_F, SG_O);
    });
  }
  function drawInviteImage(root, f, photoUrl) {
    var inv = root.querySelector('.sr-inv') || root, cs = getComputedStyle(inv), bg = cs.backgroundColor, n = inv;
    while ((!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') && n.parentElement) { n = n.parentElement; bg = getComputedStyle(n).backgroundColor; }
    if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = '#5a0f1a';
    var nmEl = inv.querySelector('.sr-nm'), ac = nmEl ? getComputedStyle(nmEl).color : '#e0b94a', fg = cs.color || '#ffffff', nf = nmEl ? getComputedStyle(nmEl).fontFamily : 'serif';
    var FF = '"Hind","Noto Sans Devanagari",system-ui,sans-serif';
    return loadImg(photoUrl).then(function (ph) {
      var W = 1080, P = 70, mx = W - 2 * P, cv = document.createElement('canvas'), x = cv.getContext('2d'), items = [], y = 60;
      cv.width = W; cv.height = 2400;
      function txt(t, font, color, gap, maxL, lh) { var ls = wrapText(x, t, mx, font, maxL || 4); items.push({ ls: ls, font: font, color: color, gap: gap, lh: lh }); }
      function nameFit(t) { var px = 104; x.font = '400 ' + px + 'px ' + nf; while (px > 48 && x.measureText(t).width > mx) { px -= 4; x.font = '400 ' + px + 'px ' + nf; } return px; }
      if (f.heading) txt(f.heading, '400 40px ' + FF, ac, 40, 2, 52);
      if (ph) items.push({ ph: true });
      if (f.bride) { var pb = nameFit(f.bride); items.push({ ls: [f.bride], font: '400 ' + pb + 'px ' + nf, color: ac, gap: 14, lh: pb * 1.25 }); }
      if (f.bride_parents) txt(f.bride_parents, '400 38px ' + FF, fg, 30, 3, 50);
      if (f.bride && f.groom) items.push({ ls: ['&'], font: '400 70px ' + nf, color: fg, gap: 20, lh: 80 });
      if (f.groom) { var pg = nameFit(f.groom); items.push({ ls: [f.groom], font: '400 ' + pg + 'px ' + nf, color: ac, gap: 14, lh: pg * 1.25 }); }
      if (f.groom_parents) txt(f.groom_parents, '400 38px ' + FF, fg, 30, 3, 50);
      if (f.message) txt(f.message, '400 42px ' + FF, fg, 10, 4, 58);
      var H = 60 + 14, i, it;
      items.forEach(function (o) { H += o.ph ? 300 : o.ls.length * o.lh + o.gap; });
      H += 70; cv.height = Math.max(H, 700); x = cv.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, W, cv.height); x.fillStyle = ac; x.fillRect(P, 60, mx, 10); x.fillRect(P, cv.height - 70, mx, 6);
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; y = 60 + 10 + 70;
      items.forEach(function (o) {
        if (o.ph) { var r = 120, cx = W / 2, cy = y + r; x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip(); var sc = Math.max(2 * r / ph.width, 2 * r / ph.height); x.drawImage(ph, cx - ph.width * sc / 2, cy - ph.height * sc / 2, ph.width * sc, ph.height * sc); x.restore(); x.strokeStyle = ac; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); y += 300; return; }
        x.font = o.font; x.fillStyle = o.color; o.ls.forEach(function (l) { y += o.lh; x.fillText(l, W / 2, y - o.lh * 0.25); }); y += o.gap;
      });
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, 'image/png'); });
    });
  }
  function shareInvite(root, f, caption, photoUrl, done) {
    var nm = String(f.bride || f.groom || 'invitation').replace(/[^\wऀ-ॿ ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'invitation';
    var canImg = !!(window.ViNative || (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share) || (navigator.canShare && navigator.share));
    if (!canImg) { window.open('https://wa.me/?text=' + encodeURIComponent(caption), '_blank', 'noopener'); done && done(); return; }
    drawInviteImage(root, f, photoUrl).then(function (b) { if (!b) { window.open('https://wa.me/?text=' + encodeURIComponent(caption), '_blank', 'noopener'); done && done(); return; } deliverImage(b, nm, function () { done && done(); }, caption); }, function () { done && done(); });
  }
  function saveCardImage(root, f, btn) {
    var cap = ((f.business || f.name || '') ? (f.business || f.name) + ' - ' : '') + T('डिजिटल कार्ड') + ': ' + canonUrl();
    var old = btn.textContent; btn.textContent = T('तैयार हो रहा है…'); btn.disabled = true;
    function done() { btn.textContent = old; btn.disabled = false; }
    var nm = (f.name || f.business || f.bride || 'card').replace(/[^\wऀ-ॿ ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'card';
    if (!(f.bride || f.groom)) { drawVisitingImage(root, f).then(function (b) { if (!b) { done(); return; } deliverImage(b, nm, done, cap); }, done); return; }
    function go() {
      try {
        window.html2canvas(root, { useCORS: true, scale: 2, backgroundColor: null, ignoreElements: function (n) { return n.classList && (n.classList.contains('sr-pw') || n.classList.contains('sr-save')); }, onclone: function (d) { var st = d.createElement('style'); st.textContent = '*{animation:none!important;transition:none!important}.sr-an .in>*,.sr-an .bd>*,.sr-an .hd>*,.sr-an .sr-qr,.sr-an .sr-save,.ws-rv,.ws-card,.sr-chip{opacity:1!important;transform:none!important}.sr-fxo,.sr-pw{display:none!important}.sr-nm{background:none!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;-webkit-text-fill-color:var(--ac)!important;color:var(--ac)!important}'; d.head.appendChild(st); } }).then(function (cv) {
          cv.toBlob(function (b) { if (!b) { done(); return; } deliverImage(b, nm, done, cap); }, 'image/png');
        }, done);
      } catch (e) { done(); }
    }
    if (window.html2canvas) { go(); return; }
    var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'; sc.onload = go; sc.onerror = done; document.head.appendChild(sc);
  }
  function saveCardBtn(root, f) { var b = el('button', 'sr-save sr-savecard', T('\uD83D\uDDBC कार्ड फ़ोटो सेव करें')); b.type = 'button'; b.setAttribute('data-act', 'savecard'); b.onclick = function () { saveCardImage(root, f, b); }; return b; }
  function motifStrip(m) { var d = el('div', 'sr-mt'); for (var n = 0; n < 7; n++) { var sp = el('span', '', m); sp.style.setProperty('--n', n); d.appendChild(sp); } return d; }
  function lum(h) { var m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return 0.5; var n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  /* Business-card look: front (name band + contact list + brand circle) and back (brand + big circle). Colours follow the template accent. */
  function bizCards(root, d, ac) {
    var f = d.fields, dark = lum(ac) < 0.62, onAc = dark ? '#ffffff' : '#1a1a1a', wrap = el('div', 'bz-wrap');
    var fr = el('div', 'bz bz-f'), top = el('div', 'bz-top'); top.style.color = onAc;
    if (f.name) top.appendChild(el('b', 'bz-nm', f.name)); if (f.designation) top.appendChild(el('div', 'bz-ds', f.designation));
    if (f.dealsin) top.appendChild(el('div', 'bz-ds', dealP() + f.dealsin));
    fr.appendChild(top);
    var tel = V.tel(f.mobile), em = V.email(f.email), web = V.url(f.website) || V.url(f.miniweb), ad = fullAddr(f, ['city']);
    var ls = el('div', 'bz-ls');
    [[tel && ('+91 ' + tel.slice(0, 5) + ' ' + tel.slice(5)), tel && 'tel:+91' + tel], [web && web.replace(/^https?:\/\//, '').replace(/\/$/, ''), web], [ad, ''], [em, em && 'mailto:' + em]].forEach(function (r) {
      if (!r[0]) return; var row = el('div', 'bz-r'); row.appendChild(el('i', 'bz-dot')); row.appendChild(r[1] ? link('', r[0], r[1]) : el('span', '', r[0])); ls.appendChild(row);
    });
    fr.appendChild(ls);
    var c1 = el('div', 'bz-c'); c1.style.color = onAc;
    if (d.images.logo) { var l1 = picture('bz-lg', d.images.logo, 'logo'); l1.style.width = 'auto'; l1.style.height = 'auto'; c1.appendChild(l1); } else { c1.appendChild(el('b', 'bz-bn', f.business || f.name || '')); if (f.tagline) c1.appendChild(el('small', 'bz-tg', f.tagline)); }
    fr.appendChild(c1); wrap.appendChild(fr);
    var bk = el('div', 'bz bz-b'); bk.style.color = onAc;
    var bl = el('div', 'bz-bl'); bl.appendChild(el('b', 'bz-bn bz-bn2', f.business || f.name || '')); if (f.tagline) bl.appendChild(el('small', 'bz-tg', f.tagline)); bk.appendChild(bl);
    var rg = el('div', 'bz-ring'), inn = el('div', 'bz-in');
    if (d.images.photo) { var pi = picture('bz-ph', d.images.photo, 'circle'); pi.style.width = '100%'; pi.style.height = '100%'; inn.appendChild(pi); } else if (d.images.logo) { var l2 = picture('bz-lg', d.images.logo, 'logo'); l2.style.width = '70%'; l2.style.height = 'auto'; inn.appendChild(l2); } else inn.appendChild(el('b', 'bz-ini', String(f.business || f.name || 'V').trim().charAt(0).toUpperCase()));
    rg.appendChild(inn); bk.appendChild(rg); wrap.appendChild(bk); root.appendChild(wrap);
  }
  /* Mobile profile card: curved brand header, round photo, name block, then action buttons, info box, follow-us. */
  function profileCard(root, d) {
    var f = d.fields, hd = el('div', 'pf-hd');
    if (d.images.logo) { var lg = picture('pf-lg', d.images.logo, 'logo'); lg.style.width = 'auto'; lg.style.height = 'auto'; hd.appendChild(lg); } else if (f.business) hd.appendChild(el('div', 'pf-biz', f.business));
    if (f.tagline) hd.appendChild(el('div', 'pf-tag', f.tagline));
    root.appendChild(hd);
    var pw = el('div', 'pf-id' + (d.images.photo ? '' : ' nop'));
    if (d.images.photo) { var ph = picture('pf-ph', d.images.photo, 'circle'); ph.style.width = ''; ph.style.height = ''; pw.appendChild(ph); }
    if (f.name) pw.appendChild(el('div', 'pf-nm', f.name)); if (f.designation) pw.appendChild(el('div', 'pf-ds', f.designation));
    if (f.business && d.images.logo) pw.appendChild(el('div', 'pf-co', f.business));
    if (f.dealsin) pw.appendChild(el('div', 'pf-deal', f.dealsin));
    root.appendChild(pw);
  }
  /* Compact body for the profile layout: 3 action buttons, save contact, About/Services tiles, info box, follow icons, quote/chat, share toggle. */
  var FLIPTH = {
    red: ['लाल', 'linear-gradient(135deg,#7a0a10,#d4141c 60%,#ff6a3d)'],
    blue: ['नीला', 'linear-gradient(135deg,#0b2a6b,#1a56db 60%,#38bdf8)'],
    black: ['काला-गोल्ड', 'linear-gradient(135deg,#0d0d0d,#262626 55%,#5c4a14)'],
    green: ['हरा', 'linear-gradient(135deg,#064e3b,#059669 60%,#34d399)'],
    purple: ['बैंगनी', 'linear-gradient(135deg,#3b0764,#7e22ce 60%,#c084fc)'],
    orange: ['नारंगी', 'linear-gradient(135deg,#7c2d12,#ea580c 60%,#fbbf24)'],
    pink: ['गुलाबी', 'linear-gradient(135deg,#831843,#db2777 60%,#f9a8d4)'],
    silver: ['सिल्वर', 'linear-gradient(135deg,#1f2937,#6b7280 55%,#d1d5db)'],
    teal: ['फ़िरोज़ी', 'linear-gradient(135deg,#134e4a,#0f8b84 60%,#5eead4)'],
    navy: ['गहरा नीला', 'linear-gradient(135deg,#0a1226,#0f1b33 55%,#b8860b)']
  };
  // 25 Dec 2026 (John: "theme Color Change karne ke option nahi chal rahe sab ko ye red color ka hi card ka option hai"):
  // the app's Edit screen colour (style.ac) never reached the card front; map it to the card theme when no theme is saved.
  var ACFLIP = { '#8b1a2b': 'red', '#d4141c': 'red', '#1a56db': 'blue', '#1b8a4b': 'green', '#c9a227': 'black', '#7c3aed': 'purple', '#ea6a0a': 'orange', '#0f8b84': 'teal', '#db2777': 'pink', '#f5b301': 'navy' };
  // 26 Dec 2026 (John: "Theme color me Picker laga do"): any colour picked by the user (style.flip 'custom', style.fc) -> card front gradient.
  function hexRgb(h) { h = String(h || '').replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function mixHex(h, to, t) { var a = hexRgb(h), b = hexRgb(to); return '#' + a.map(function (x, i) { var v = Math.round(x + (b[i] - x) * t); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function lumHex(h) { var c = hexRgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function customFront(fc) { return { bg: 'linear-gradient(135deg,' + mixHex(fc, '#000000', 0.45) + ',' + fc + ' 60%,' + mixHex(fc, '#ffffff', 0.3) + ')', dark: lumHex(fc) > 0.45 }; }
  function acTheme(st) { return (st && ACFLIP[String(st.ac || '').toLowerCase()]) || ''; }
  function palTheme(pal) {
    if (!pal) return ''; var c = String(pal.bg || pal.ac || '').replace('#', ''); if (!/^[0-9a-f]{6}$/i.test(c)) return '';
    var r = parseInt(c.slice(0, 2), 16) / 255, g = parseInt(c.slice(2, 4), 16) / 255, b = parseInt(c.slice(4, 6), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
    if (dd < 0.08) return l < 0.5 ? 'black' : 'silver';
    var h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h = (h * 60 + 360) % 360;
    return h < 15 || h >= 345 ? 'red' : h < 50 ? 'orange' : h < 70 ? 'black' : h < 170 ? 'green' : h < 250 ? 'blue' : h < 290 ? 'purple' : 'pink';
  }
  /* Owner's YouTube video on the card: thumbnail first, the player loads only on tap. */
  function ytId(u) { u = String(u || '').trim(); var m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }
  // 23 Dec 2026 (John: "Mere card me YouTube ka button nahi dikh raha, jab ki Url Save kiya h"): a channel link (youtube.com/@name)
  // saved in the video box is not a video, so it shows as the YouTube button instead of nothing.
  function ytLink(f) { var v = String((f && f.ytvideo) || '').trim(); return (f && f.youtube) || (v && !ytId(v) && /(^|\/\/|\.)(youtube\.com|youtu\.be)\//i.test(v) ? v : ''); }
  /* 28 Dec 2026 (feature-gap audit): Telegram, X and a booking link, like other card apps */
  function hdl(v, host, rx) { v = String(v || '').trim(); if (!v) return ''; var m = rx.exec(v); if (m) return 'https://' + host + '/' + m[1]; v = v.replace(/^@/, ''); return /^[A-Za-z0-9_]{3,32}$/.test(v) ? 'https://' + host + '/' + v : ''; }
  function tgLink(f) { return hdl(f && f.telegram, 't.me', /^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{3,32})\/?$/i); }
  function xLink(f) { return hdl(f && f.xhandle, 'x.com', /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/?(?:\?.*)?$/i); }
  function bookLink(f) { return V.url(f && f.booking); }
  function ytBox(f, title) {
    var id = ytId(f.ytvideo); if (!id) return null; var sh = /\/shorts\//.test(String(f.ytvideo));
    var w = el('div', 'yt-own'); w.style.cssText = 'margin:14px auto 0;max-width:' + (sh ? '260px' : '100%') + ';text-align:center';
    if (title) { var h = el('div', '', '▶️ ' + title); h.style.cssText = 'font-weight:800;font-size:15px;margin-bottom:8px'; w.appendChild(h); }
    var bx = el('div', ''); bx.style.cssText = 'position:relative;width:100%;aspect-ratio:' + (sh ? '9/16' : '16/9') + ';border-radius:14px;overflow:hidden;background:#000 url(https://i.ytimg.com/vi/' + id + '/hqdefault.jpg) center/cover;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.35)';
    var pl = el('div', '', '▶'); pl.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:64px;height:46px;border-radius:12px;background:#e00;color:#fff;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.4)';
    bx.appendChild(pl);
    bx.onclick = function (e) { e.stopPropagation(); var fr = document.createElement('iframe'); fr.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1'; fr.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; fr.allowFullscreen = true; fr.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0'; bx.textContent = ''; bx.appendChild(fr); try { if (window.__lcAct) window.__lcAct('video'); } catch (x) {} };
    w.appendChild(bx); return w;
  }
  /* Flip card layout (preview): debit-card style front, details on the back, actions below. */
  function flipCard(root, d, opts) {
    var f = d.fields, L = (CARDL === 'hi' || !CARDL) ? 0 : 1;
    function P(a, b) { return L ? b : a; }
    if (!document.getElementById('lc-flip-css')) { var cs = document.createElement('style'); cs.id = 'lc-flip-css'; cs.textContent =
      '.fl-wrap{padding:16px 14px 18px}.fl-sc{-webkit-perspective:1200px;perspective:1200px;max-width:380px;margin:0 auto;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}.fl-in{position:relative;width:100%;aspect-ratio:1.586;-webkit-transition:-webkit-transform .7s cubic-bezier(.3,.7,.3,1);transition:transform .7s cubic-bezier(.3,.7,.3,1);-webkit-transform-style:preserve-3d;transform-style:preserve-3d;-webkit-transform:rotateY(0deg);transform:rotateY(0deg)}.fl-sc.on .fl-in{-webkit-transform:rotateY(180deg);transform:rotateY(180deg)}' +
      '@supports not (aspect-ratio:1){.fl-in{height:0;padding-top:63.05%}}' +
      '.fl-f{-webkit-transform:rotateY(0deg) translateZ(1px);transform:rotateY(0deg) translateZ(1px);visibility:visible;-webkit-transition:visibility 0s linear .14s;transition:visibility 0s linear .14s}.fl-sc.on .fl-f{visibility:hidden}.fl-f *,.fl-b *{-webkit-backface-visibility:hidden;backface-visibility:hidden}' +
      '.fl-f,.fl-b{position:absolute;top:0;left:0;right:0;bottom:0;border-radius:16px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden;box-shadow:0 12px 26px rgba(0,0,0,.4)}' +
      '.fl-f{background:linear-gradient(135deg,#7a0a10,#d4141c 60%,#ff6a3d);color:#fff;display:flex;align-items:center;gap:14px;padding:18px 16px;text-align:left}' +
      '.fl-sc.on .fl-b{visibility:visible}.fl-b{-webkit-transform:rotateY(180deg) translateZ(1px);transform:rotateY(180deg) translateZ(1px);visibility:hidden;-webkit-transition:visibility 0s linear .14s;transition:visibility 0s linear .14s;background:#fff;color:#3a0505;padding:11px 13px;text-align:left;font-size:13px;overflow:hidden;line-height:1.35}' +
      '.fl-chip{position:absolute;left:16px;top:14px;width:36px;height:27px;border-radius:6px;background:linear-gradient(135deg,#f5d77a,#b8860b)}.fl-lg{position:absolute;left:14px;top:10px;max-height:34px;max-width:120px;background:#fff;border-radius:8px;padding:3px 6px}' +
      '.fl-nfc{position:absolute;right:14px;top:12px;font-size:18px}.fl-mk{position:absolute;right:14px;bottom:10px;font-weight:800;font-size:13px}' +
      '.fl-f .lc-stw{flex:none;margin-top:14px!important}.fl-f img.pf-ph{min-width:92px;width:92px!important;height:92px!important;border-radius:50%;border:3px solid #fff;object-fit:cover;flex:none;margin-top:14px}.fl-nm{font-size:21px;font-weight:800;line-height:1.15}.fl-f small{display:block;font-size:13px;opacity:.92;margin-top:2px}.fl-co{font-weight:700;margin-top:6px!important;opacity:1!important}' +
      '.fl-b h4{margin:0 0 3px;font-size:1.05em}.fl-hr{height:2px;border-radius:2px;margin:9px 0 2px;opacity:.85;-webkit-mask:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}.fl-hr+p{margin-top:6px!important}.fl-svl{font-weight:700;line-height:1.4}.fl-sv{display:inline-block;border:1.5px solid #7a0a10;border-radius:99px;padding:1px 8px;margin:2px 3px 2px 0;font-weight:700;font-size:11.5px}.fl-b p{margin:7px 0 0;font-weight:600}.fl-b a{color:#7a0a10}.fl-so{margin-top:6px;display:flex;gap:8px}.fl-so a{width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px;text-decoration:none}' +
      '.fl-hint{text-align:center;font-size:13px;font-weight:700;opacity:.9;margin:10px 0 4px}.fl-row{display:flex;gap:6px;margin-top:10px}.fl-row a{flex:1;text-align:center;background:#fff;color:#14203d;border-radius:12px;padding:10px 0;font-weight:800;font-size:14px;text-decoration:none}' +
      '[data-act=savecontact]{display:block!important;width:100%!important;flex:1 1 100%!important;box-sizing:border-box!important;background:linear-gradient(135deg,#16a34a,#0f7a37)!important;color:#fff!important;border:2px solid #fff!important;border-radius:14px!important;padding:13px 14px!important;font-weight:800!important;font-size:16px!important;box-shadow:0 7px 0 #0b5e2b,0 12px 18px rgba(0,0,0,.3),inset 0 2px 0 rgba(255,255,255,.4)!important;cursor:pointer;animation:svpl 2.2s ease-in-out 3}.fl-bt:active{transform:translateY(5px)!important;box-shadow:0 2px 0 rgba(0,0,0,.45)!important}@keyframes svpl{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}.fl-bt{display:block;width:100%;text-align:center;margin-top:10px;padding:12px;border-radius:14px;font-weight:800;font-size:15px;text-decoration:none;border:0;cursor:pointer;font-family:inherit;box-sizing:border-box}';
      document.head.appendChild(cs); }
    var w = el('div', 'fl-wrap'), sc = el('div', 'fl-sc'), inn = el('div', 'fl-in'), fr = el('div', 'fl-f'), bk = el('div', 'fl-b');
    // 29 Dec 2026 (John: "App theme me colour change karne se card ka 1 no ka colour bhi badlna chahiye"): on this phone the
    // app theme (lc_theme) drives card 1 unless the card has its own colour set in the editor (style.flip).
    var appFlip = null, appHex = null; try { var lt = JSON.parse(localStorage.getItem('lc_theme') || 'null'); if (lt && FLIPTH[lt.c]) appFlip = lt.c; if (lt && lt.c === 'custom' && /^#[0-9a-f]{6}$/i.test(lt.hex || '')) appHex = lt.hex; } catch (e) {}
    var fth = FLIPTH[(d.style && d.style.flip) || appFlip || acTheme(d.style) || palTheme(opts && opts.__pal) || 'red'] || FLIPTH.red; fr.style.background = fth[1];
    if (!(d.style && d.style.flip) && appHex) { var cfa = customFront(appHex); fr.style.background = cfa.bg; if (cfa.dark) { fr.style.color = '#1a1212'; fr.classList.add('fl-dk'); } }
    if (d.style && d.style.flip === 'custom' && d.style.fc) { var cf = customFront(d.style.fc); fr.style.background = cf.bg; if (cf.dark) { fr.style.color = '#1a1212'; fr.classList.add('fl-dk'); } } if (d.style && d.style.flip === 'black') fr.style.border = '1.5px solid #c9a646';
    if (d.images.logo) { var lg = picture('fl-lg', d.images.logo, 'logo'); lg.style.width = 'auto'; fr.appendChild(lg); } else fr.appendChild(el('span', 'fl-chip'));
    fr.appendChild(el('span', 'fl-nfc', '📶'));
    if (d.images.photo) { var ph = picture('pf-ph', d.images.photo, 'circle'); fr.appendChild(ph); }
    var tx = el('div', ''); tx.style.minWidth = '0'; tx.style.marginTop = '14px';
    if (f.name) tx.appendChild(el('div', 'fl-nm', f.name)); if (f.designation) tx.appendChild(el('small', '', f.designation));
    if (f.business) tx.appendChild(el('small', 'fl-co', f.business)); if (f.dealsin) tx.appendChild(el('small', '', f.dealsin.length > 60 ? f.dealsin.slice(0, 58) + '…' : f.dealsin));
    fr.appendChild(tx); fr.appendChild(el('span', 'fl-mk', 'LiveCard.in'));
    var EDF = opts && typeof opts.onEditField === 'function' ? opts.onEditField : null;
    function ed(n, key) { if (!EDF || !n) return; n.style.outline = '1.5px dashed rgba(255,255,255,.75)'; n.style.outlineOffset = '2px'; n.style.borderRadius = n.style.borderRadius || '6px'; n.style.cursor = 'pointer'; n.title = '✏️'; n.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); EDF(key); }); }
    if (EDF) { Array.prototype.forEach.call(tx.children, function (c) { var k = c.className === 'fl-nm' ? 'name' : c.className === 'fl-co' ? 'business' : (c.textContent === f.designation ? 'designation' : 'dealsin'); ed(c, k); }); ed(fr.querySelector('img.pf-ph') || fr.querySelector('.lc-stw'), 'photo'); ed(fr.querySelector('.fl-lg'), 'photo'); var eh = el('div', '', '✏️ ' + P('कार्ड पर जिस चीज़ को बदलना है उसे दबाएँ', 'Tap any text on the card to edit it')); eh.style.cssText = 'position:absolute;left:0;right:0;top:-2px;text-align:center;font-size:11px;font-weight:700;opacity:.9'; fr.appendChild(eh); }
    if (d.services.length) { bk.appendChild(el('h4', '', '⚙️ ' + P('प्रोडक्ट और सेवाएँ', 'Products & Services'))); bk.appendChild(el('div', 'fl-svl', d.services.slice(0, 6).map(function (x) { return svName(x); }).join(', ') + (d.services.length > 6 ? ' …' : ''))); var hrl = el('div', 'fl-hr'); hrl.setAttribute('role', 'separator'); try { hrl.style.background = fth[1]; } catch (x) { } bk.appendChild(hrl); }
    var ad = fullAddr(f); if (ad) { var adp = el('p', '', '📍 ' + ad); bk.appendChild(adp); if (opts && typeof opts.onEditField === 'function') { adp.style.cursor = 'pointer'; adp.addEventListener('click', function (e) { e.stopPropagation(); opts.onEditField('address'); }); } }
    var em = V.email(f.email), web = V.url(f.website), mini = V.url(f.miniweb);
    var xph = extraPh(f); if (xph.length) { var npl = el('p', ''); xph.forEach(function (x, i) { if (i) npl.appendChild(document.createTextNode('  ')); var na = actA(link('', x[5] + ' ' + x[3], x[4]), 'call'); na.onclick = function (e) { e.stopPropagation(); }; npl.appendChild(na); }); bk.appendChild(npl); }
    if (em || web) { var pl = el('p', ''); if (em) { var ea = link('', '✉️ ' + em, 'mailto:' + em); ea.onclick = function (e) { e.stopPropagation(); }; pl.appendChild(ea); } if (em && web) pl.appendChild(document.createTextNode('  ')); if (web) { var wa0 = link('', '🌐 ' + web.replace(/^https?:\/\//, '').replace(/\/$/, ''), web); wa0.onclick = function (e) { e.stopPropagation(); }; pl.appendChild(wa0); } bk.appendChild(pl); }
    var hv0 = hoursOf(f, d.style); if (hv0) bk.appendChild(el('p', '', '🕘 ' + hv0));
    if (!bk.children.length) bk.appendChild(el('p', '', P('और जानकारी जल्द', 'More details soon')));
    inn.appendChild(fr); inn.appendChild(bk); sc.appendChild(inn); var auto = true, vis = true, flipT = null;
    function setHint() { hint.textContent = sc.classList.contains('on') ? '👆 ' + P('फिर टैप करें, सामने आएगा', 'Tap again to flip back') : '👆 ' + P('कार्ड टैप करें, पलटेगा', 'Tap the card to flip'); }
    function loop() { flipT = setTimeout(function () { if (!auto || !sc.isConnected) return; if (vis && !document.hidden) { sc.classList.toggle('on'); setHint(); } loop(); }, sc.classList.contains('on') ? 4500 : 3500); }
    if (!EDF && !navigator.webdriver && !/[?&]nt=1/.test(location.search)) loop(); try { new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(sc); } catch (x) {}
    sc.onclick = function () { auto = false; clearTimeout(flipT); sc.classList.toggle('on'); hint.textContent = sc.classList.contains('on') ? '👆 ' + P('फिर टैप करें, सामने आएगा', 'Tap again to flip back') : '👆 ' + P('कार्ड टैप करें, पलटेगा', 'Tap the card to flip'); };
    function fitBk() { if (!bk.isConnected || !bk.clientHeight) return; var fs = 13; bk.style.fontSize = fs + 'px'; Array.prototype.forEach.call(bk.querySelectorAll('.fl-sv'), function (x) { x.style.fontSize = ''; }); while (bk.scrollHeight > bk.clientHeight + 1 && fs > 8.5) { fs -= 0.5; bk.style.fontSize = fs + 'px'; Array.prototype.forEach.call(bk.querySelectorAll('.fl-sv'), function (x) { x.style.fontSize = (fs - 1.5) + 'px'; }); } }
    setTimeout(fitBk, 60); setTimeout(fitBk, 700); try { window.addEventListener('resize', fitBk); } catch (x) {}
    w.appendChild(sc); var hint = el('div', 'fl-hint', '👆 ' + P('कार्ड टैप करें, पलटेगा', 'Tap the card to flip')); w.appendChild(hint);
    var tel = V.tel(f.mobile), wa = V.tel(f.whatsapp), emx = V.email(f.email), row = el('div', 'fl-ics');
    var mpu = (f.address || V.url(f.maplink)) ? (V.url(f.maplink) || maps([f.business, fullAddr(f, ['city'])].filter(Boolean).join(', '))) : '';
    function ic(lbl, href, key, bg, sym, fg) { if (!href) return; var a = actA(link('', '', href), key); a.setAttribute('aria-label', lbl); var b = el('span', '', SOCSVG[sym] ? '' : sym); if (SOCSVG[sym]) b.innerHTML = SOCSVG[sym].replace(/width="22" height="22"/, 'width="26" height="26"'); b.style.cssText = 'width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font:800 20px system-ui,sans-serif;color:' + (fg || '#fff') + ';background:' + bg + ';box-shadow:0 3px 8px rgba(0,0,0,.3)'; a.appendChild(b); a.appendChild(el('small', '', lbl)); a.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:3px;color:inherit;text-decoration:none;font-size:11px;font-weight:700;width:58px'; row.appendChild(a); }
    ic(P('कॉल', 'Call'), tel && 'tel:+91' + tel, 'call', '#0f9d58', '📞');
    extraPh(f).forEach(function (x) { ic(P(x[1], x[2]), x[4], 'call', x[0] === 'landline' ? '#5f6b7a' : '#0b8a4a', x[5]); });
    ic('WhatsApp', wa && 'https://wa.me/91' + wa, 'whatsapp', '#25d366', 'wa');
    ic(P('लोकेशन', 'Location'), mpu, 'location', '#1a73e8', '📍');
    ic(P('ईमेल', 'Email'), emx && 'mailto:' + emx, 'email', '#ea4335', '✉️');
    ic('Instagram', V.url(f.instagram), 'social', 'linear-gradient(45deg,#f9a03a,#e1306c,#7a3fd1)', 'ig');
    ic('Facebook', V.url(f.facebook), 'social', '#1877f2', 'fb');
    ic('YouTube', V.url(ytLink(f)), 'social', '#e00', 'yt');
    ic('LinkedIn', V.url(f.linkedin), 'social', '#0a66c2', 'in');
    ic('Telegram', tgLink(f), 'social', '#229ed9', 'tg');
    ic('X', xLink(f), 'social', '#111', 'x');
    ic(P('अपॉइंटमेंट', 'Appointment'), bookLink(f), 'booking', '#7c3aed', 'cal');
    ic('Google ⭐', V.url(f.gbiz), 'gbiz', '#fff', 'G', '#1a73e8');
    if (row.children.length) { row.style.cssText = 'display:flex;justify-content:center;flex-wrap:wrap;gap:12px 6px;margin:12px 0 2px'; w.appendChild(row); }
    var yv = ytBox(f, P('मेरा वीडियो', 'My Video')); if (yv) w.appendChild(yv);
    if (vcardText(f, false)) { var sv0 = el('button', 'fl-bt', '👤 ' + P('कॉन्टैक्ट सेव करें', 'Save Contact')); sv0.type = 'button'; sv0.style.background = 'linear-gradient(135deg,#16a34a,#0f7a37)'; sv0.style.color = '#fff'; sv0.style.border = '2px solid #fff'; sv0.setAttribute('data-act', 'savecontact'); sv0.onclick = function () { saveVcard(f); }; w.appendChild(sv0); }
    var pyb = payBtn(d, 'fl-bt', 'background:linear-gradient(135deg,#16a34a,#0f7a37);color:#fff;border:2px solid #fff', L); if (pyb) w.appendChild(pyb);
    if (mini) { var mb = actA(link('fl-bt', isPF(d) ? '💼 ' + P('पोर्टफ़ोलियो देखें', 'Portfolio') : '🌐 ' + P('मिनी वेबसाइट देखें', 'Mini Website'), mini), 'miniweb'); mb.style.background = 'linear-gradient(135deg,#1d4ed8,#3b82f6)'; mb.style.color = '#fff'; mb.style.border = '2px solid #fff'; mb.style.boxShadow = '0 7px 0 #1e3a8a,0 12px 18px rgba(0,0,0,.3),inset 0 2px 0 rgba(255,255,255,.4)'; w.appendChild(mb); }
    var shp = el('div', 'pf-sharep'); shp.hidden = true; var built = false;
    var shb = el('button', 'fl-bt', '🔗 ' + P('यह कार्ड शेयर करें', 'Share this Card')); shb.type = 'button'; shb.style.background = 'linear-gradient(90deg,#f59e0b,#ea580c)'; shb.style.color = '#fff'; shb.style.border = '2px solid #fff'; shb.style.boxShadow = '0 7px 0 #9a3412,0 12px 18px rgba(0,0,0,.3),inset 0 2px 0 rgba(255,255,255,.4)';
    shb.onclick = function () { if (!built) { built = true; var acts = el('div', 'sr-act'); acts.appendChild(saveCardBtn(root, f)); shp.appendChild(acts); shp.appendChild(shareBar(f, opts, root)); } shp.hidden = !shp.hidden; };
    w.appendChild(shb); w.appendChild(shp); root.appendChild(w);
  }
  function pfBody(root, d, opts, bd) {
    var f = d.fields, L = (CARDL === 'hi' || !CARDL) ? 0 : 1;
    function P(a, b) { return L ? b : a; }
    var tel = V.tel(f.mobile), wa = V.tel(f.whatsapp), em = V.email(f.email), web = V.url(f.website), mini = V.url(f.miniweb);
    var row = el('div', 'pf-3');
    if (tel) row.appendChild(actA(link('', '📞 ' + P('कॉल', 'Call'), 'tel:+91' + tel), 'call'));
    extraPh(f).forEach(function (x) { row.appendChild(actA(link('', x[5] + ' ' + P(x[1], x[2]), x[4]), 'call')); });
    if (wa) row.appendChild(actA(link('', '💬 WhatsApp', 'https://wa.me/91' + wa), 'whatsapp'));
    if (em) row.appendChild(actA(link('', '✉️ ' + P('ईमेल', 'Email'), 'mailto:' + em), 'email'));
    if (row.children.length) bd.appendChild(row);
    if (vcardText(f, false)) { var sv0 = el('button', 'sr-save pf-save', '👤 ' + P('कॉन्टैक्ट सेव करें', 'Save Contact')); sv0.type = 'button'; sv0.setAttribute('data-act', 'savecontact'); sv0.onclick = function () { saveVcard(f); }; bd.appendChild(sv0); }
    var pyb = payBtn(d, 'sr-save pf-save', 'background:linear-gradient(135deg,#16a34a,#0f7a37);color:#fff;border-color:#0f7a37', L); if (pyb) bd.appendChild(pyb);
    var panel = el('div', 'pf-panel'); panel.hidden = true;
    var tiles = el('div', 'pf-tiles'), cur = '', tb = {};
    function tile(ic, label, key, build) {
      var t = el('button', 'pf-tile'); t.type = 'button'; t.appendChild(el('i', '', ic)); t.appendChild(el('span', '', label));
      t.onclick = function () { if (cur === key) { cur = ''; panel.hidden = true; t.classList.remove('on'); return; } cur = key; panel.hidden = false; panel.textContent = ''; build(panel); Array.prototype.forEach.call(tiles.children, function (x) { x.classList.remove('on'); }); t.classList.add('on'); };
      tb[key] = t; tiles.appendChild(t);
    }
    if (f.about) tile('🏢', P('हमारे बारे में', 'About Us'), 'a', function (pn) { pn.appendChild(el('p', 'pf-about', f.about)); });
    if (d.services.length) tile('⚙️', P('प्रोडक्ट और सेवाएँ', 'Products & Services'), 's', function (pn) { var w = el('div', 'sr-svs'); d.services.forEach(function (x) { w.appendChild(el('span', 'sr-chip', svName(x))); }); pn.appendChild(w); });
    if (mini) { var tm = link('pf-tile', '', mini); tm.appendChild(el('i', '', isPF(d) ? '💼' : '🌐')); tm.appendChild(el('span', '', isPF(d) ? P('पोर्टफ़ोलियो', 'Portfolio') : P('मिनी वेबसाइट', 'Mini Website'))); tiles.appendChild(actA(tm, 'miniweb')); }
    if (tiles.children.length) { bd.appendChild(tiles); bd.appendChild(panel); var t0 = tb.s || tb.a; if (t0) t0.onclick(); }
    var ib = el('div', 'pf-info'), ad2 = fullAddr(f), wb2 = web || mini;
    [['📍', ad2, ''], ['✉️', em, em && 'mailto:' + em], ['🌐', wb2 && wb2.replace(/^https?:\/\//, '').replace(/\/$/, ''), wb2]].forEach(function (q) { if (!q[1]) return; var rw = el('div', 'pf-ir'); rw.appendChild(el('i', '', q[0])); rw.appendChild(el('span', '', q[1])); ib.appendChild(rw); });
    if (ib.children.length) bd.appendChild(ib);
    var soc = el('div', 'pf-soc');
    [['in', f.linkedin, '#0a66c2'], ['ig', f.instagram, 'linear-gradient(45deg,#f9a03a,#e1306c,#7a3fd1)'], ['yt', ytLink(f), '#e00'], ['fb', f.facebook, '#1877f2'], ['tg', tgLink(f), '#229ed9'], ['x', xLink(f), '#111']].forEach(function (x) { var u = V.url(x[1]); if (!u) return; var a = link('pf-sc', x[0], u); a.style.background = x[2]; if (SOCSVG[x[0]]) { a.innerHTML = SOCSVG[x[0]]; a.setAttribute('aria-label', ({ ig: 'Instagram', yt: 'YouTube', fb: 'Facebook', tg: 'Telegram', x: 'X' })[x[0]] || ''); a.style.display = 'inline-flex'; a.style.alignItems = 'center'; a.style.justifyContent = 'center'; } soc.appendChild(a); });
    if (soc.children.length) { bd.appendChild(el('div', 'pf-fu', P('फ़ॉलो करें', 'Follow Us'))); bd.appendChild(soc); }
    var q2 = el('div', 'pf-2');
    var mpu = (f.address || V.url(f.maplink)) ? (V.url(f.maplink) || maps([f.business, fullAddr(f, ['city'])].filter(Boolean).join(', '))) : '';
    if (mpu) q2.appendChild(actA(link('pf-chat', '📍 ' + P('लोकेशन', 'Location'), mpu), 'location'));
    var bku = bookLink(f); if (bku) { var bka = actA(link('pf-chat', '', bku), 'booking'); bka.innerHTML = '<span style="display:inline-flex;width:1.2em;height:1.2em;margin-right:.35em">' + SOCSVG.cal.replace(/width="22" height="22"/, 'width="100%" height="100%"') + '</span>'; bka.appendChild(document.createTextNode(P('अपॉइंटमेंट लें', 'Book appointment'))); bka.style.background = 'linear-gradient(135deg,#7c3aed,#5b21b6)'; bka.style.color = '#fff'; bka.style.borderColor = '#fff'; q2.appendChild(bka); }
    var rvp = reviewBox(f, P);
    if (q2.children.length) bd.appendChild(q2);
    if (rvp) bd.appendChild(rvp);
    var yv2 = ytBox(f, P('मेरा वीडियो', 'My Video')); if (yv2) bd.appendChild(yv2);
    var shp = el('div', 'pf-sharep'); shp.hidden = true; var built = false;
    var shb = el('button', 'pf-share', '🔗 ' + P('यह कार्ड शेयर करें', 'Share this Card')); shb.type = 'button';
    shb.onclick = function () { if (!built) { built = true; var acts = el('div', 'sr-act'); acts.appendChild(saveCardBtn(root, f)); shp.appendChild(acts); shp.appendChild(shareBar(f, opts, root)); } shp.hidden = !shp.hidden; };
    bd.appendChild(shb); bd.appendChild(shp);
  }
  /* ---------- payment QR (visiting cards): the owner's own UPI, money goes straight to them. Separate from the LiveCard card QR. ---------- */
  function payInfo(d) {
    var f = (d && d.fields) || {}, up = V.upi(f.upi), im = d && d.images && d.images.payqr, qr = im && im.url ? im.url : '';
    if (!up && !qr) return null;
    return { upi: up, name: txt(f.upi_name, 50) || txt(f.business, 60) || txt(f.name, 60), qr: qr };
  }
  function payUri(p, amt) { return 'upi://pay?pa=' + encodeURIComponent(p.upi) + (p.name ? '&pn=' + encodeURIComponent(p.name) : '') + (amt ? '&am=' + amt : '') + '&cu=INR'; }
  function payAmt(v) { v = String(v || '').replace(/[^0-9.]/g, ''); var n = Number(v); return isFinite(n) && n >= 1 && n <= 200000 ? (Math.round(n * 100) / 100).toString() : ''; }
  function payLink(slug) {
    try { if (!slug) { var q = new URLSearchParams(location.search); if (/^(v|w)$/.test(q.get('t') || '') || /\/studio\/pay\/?$/.test(location.pathname)) slug = q.get('s'); } } catch (e) { }
    return slug && /^[a-z0-9-]{3,60}$/i.test(slug) ? 'https://livecard.in/pay/' + (/^lc\d{7}(-\d+)?$/i.test(slug) ? String(slug).toUpperCase() : String(slug).toLowerCase()) : '';
  }
  function payLang() { return (CARDL === 'hi' || !CARDL) ? 0 : 1; }
  /* PNG for sharing: name, QR (owner's own photo or made from the UPI ID), UPI ID, small LiveCard line. */
  function payImage(p, amt, L) {
    function P(a, b) { return L ? b : a; }
    return new Promise(function (ok) {
      var W = 720, H = 1040, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d');
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
      var g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#0f7a37'); g.addColorStop(1, '#16a34a'); x.fillStyle = g; x.fillRect(0, 0, W, 150);
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 46px Poppins,Hind,system-ui,sans-serif'; x.fillText(P('💳 UPI से पेमेंट करें', '💳 Pay with UPI'), W / 2, 92);
      x.fillStyle = '#1c1414'; var nm = String(p.name || ''); x.font = '800 40px Poppins,Hind,system-ui,sans-serif'; while (nm && x.measureText(nm).width > W - 60) nm = nm.slice(0, -1); if (nm !== String(p.name || '')) nm += '…'; if (nm) x.fillText(nm, W / 2, 222);
      function rest(drawn) {
        var y = 812;
        if (amt) { x.fillStyle = '#0f7a37'; x.font = '800 44px Poppins,Hind,system-ui,sans-serif'; x.fillText('₹ ' + amt, W / 2, y); y += 56; }
        if (p.upi) { x.fillStyle = '#333'; x.font = '700 30px Poppins,system-ui,sans-serif'; x.fillText('UPI ID: ' + p.upi, W / 2, y); y += 50; }
        x.fillStyle = '#666'; x.font = '600 25px Poppins,Hind,system-ui,sans-serif'; x.fillText(P('PhonePe · Google Pay · Paytm · BHIM, किसी भी UPI ऐप से स्कैन करें', 'Scan with PhonePe · Google Pay · Paytm · BHIM'), W / 2, Math.max(y, 930));
        x.fillStyle = '#d4141c'; x.font = '700 24px Poppins,system-ui,sans-serif'; x.fillText('Created with LiveCard.in', W / 2, H - 36);
        if (!drawn) { x.fillStyle = '#b00020'; x.font = '700 28px Poppins,Hind,system-ui,sans-serif'; x.fillText(P('QR लोड नहीं हुआ', 'QR could not load'), W / 2, 520); }
        try { cv.toBlob(function (b) { ok(b); }, 'image/png'); } catch (e) { ok(null); }
      }
      var S = 520, X0 = (W - S) / 2, Y0 = 262;
      if (p.qr) { loadImg(p.qr).then(function (im) { if (!im) return rest(false); var r = Math.min(S / im.width, S / im.height), w = im.width * r, h = im.height * r; try { x.drawImage(im, X0 + (S - w) / 2, Y0 + (S - h) / 2, w, h); rest(true); } catch (e) { rest(false); } }); return; }
      try { var qc = document.createElement('canvas'); window.StudioQR.draw(qc, unescape(encodeURIComponent(payUri(p, amt))), 900); x.imageSmoothingEnabled = false; x.drawImage(qc, X0, Y0, S, S); rest(true); } catch (e) { rest(false); }
    });
  }
  /* The pay panel: amount (optional), QR, UPI ID + copy, open UPI app, share. Used in the card's sheet and on /studio/pay/. */
  function payPanel(p, o) {
    o = o || {}; var L = o.lang != null ? o.lang : payLang(); function P(a, b) { return L ? b : a; }
    var w = el('div', 'lc-pay'); w.style.cssText = 'font-family:Poppins,Hind,system-ui,sans-serif;color:#1c1414;text-align:center';
    var hd = el('div', '', '💳 ' + P('पेमेंट करें', 'Pay')); hd.style.cssText = 'font-weight:800;font-size:22px;color:#0f7a37'; w.appendChild(hd);
    if (p.name) { var nm = el('div', '', p.name); nm.style.cssText = 'font-weight:700;font-size:16px;margin-top:2px'; w.appendChild(nm); }
    var ar = el('label', ''); ar.style.cssText = 'display:flex;align-items:center;gap:8px;max-width:260px;margin:12px auto 0;border:1.5px solid #bfe3cb;border-radius:12px;padding:4px 10px;background:#f4fbf6';
    ar.appendChild(el('b', '', '₹')); var ai = document.createElement('input'); ai.type = 'number'; ai.inputMode = 'decimal'; ai.min = '1'; ai.placeholder = P('रकम (चाहें तो)', 'Amount (optional)');
    ai.style.cssText = 'flex:1;min-width:0;border:0;background:none;font:700 17px inherit;padding:8px 0;outline:0;color:#1c1414'; ar.appendChild(ai);
    if (p.upi) w.appendChild(ar);
    var qb = el('div', ''); qb.style.cssText = 'margin:12px auto 4px;width:220px;max-width:70vw;aspect-ratio:1;background:#fff;border-radius:14px;padding:8px;box-shadow:0 2px 10px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center;box-sizing:content-box'; w.appendChild(qb);
    var cv = null;
    if (p.qr) { var qi = document.createElement('img'); qi.src = p.qr; qi.alt = 'Payment QR'; qi.style.cssText = 'max-width:100%;max-height:100%;display:block'; qb.appendChild(qi); }
    else { cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block;image-rendering:pixelated'; qb.appendChild(cv); }
    var sub = el('div', '', P('PhonePe, Google Pay, Paytm, BHIM: किसी भी UPI ऐप से स्कैन करें', 'Scan with any UPI app: PhonePe, Google Pay, Paytm, BHIM')); sub.style.cssText = 'font-size:12.5px;color:#666;margin:4px 0 8px'; w.appendChild(sub);
    function bt(txt, css) { var b = el('button', '', txt); b.type = 'button'; b.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin:8px 0 0;padding:13px 10px;border-radius:12px;font:800 15.5px Poppins,Hind,system-ui,sans-serif;cursor:pointer;' + css; return b; }
    var ap = null;
    if (p.upi) {
      var idr = el('div', ''); idr.style.cssText = 'display:flex;align-items:center;gap:8px;justify-content:center;flex-wrap:wrap;font-size:14.5px;margin-top:2px';
      var idt = el('b', '', 'UPI ID: ' + p.upi); idt.style.wordBreak = 'break-all'; idr.appendChild(idt);
      var cp = el('button', '', P('कॉपी', 'Copy')); cp.type = 'button'; cp.style.cssText = 'border:1.5px solid #0f7a37;background:#fff;color:#0f7a37;border-radius:99px;padding:4px 12px;font-weight:800;font-size:13px;cursor:pointer';
      cp.onclick = function () { try { navigator.clipboard.writeText(p.upi).then(function () { cp.textContent = '✓ ' + P('कॉपी हुआ', 'Copied'); }, function () { window.prompt('UPI ID', p.upi); }); } catch (e) { window.prompt('UPI ID', p.upi); } };
      idr.appendChild(cp); w.appendChild(idr);
      ap = act(link('', '📲 ' + P('UPI ऐप से पेमेंट करें', 'Pay with UPI app'), payUri(p, '')), 'pay_app'); ap.style.cssText = 'display:block;margin:12px 0 0;padding:14px 10px;border-radius:12px;background:linear-gradient(135deg,#16a34a,#0f7a37);color:#fff;text-decoration:none;font-weight:800;font-size:16px'; w.appendChild(ap);
    }
    function paint() { var a = payAmt(ai.value); if (ap) ap.href = payUri(p, a); if (cv && p.upi) { try { window.StudioQR.draw(cv, unescape(encodeURIComponent(payUri(p, a))), 600); } catch (e) { } } }
    ai.oninput = paint; paint();
    var sh = bt('📤 ' + P('पेमेंट QR शेयर करें', 'Share payment QR'), 'border:1.5px solid #0f7a37;background:#fff;color:#0f7a37'); w.appendChild(act(sh, 'pay_share'));
    sh.onclick = function () {
      var a = payAmt(ai.value), old = sh.textContent; sh.disabled = true; sh.textContent = '⏳';
      var lk = payLink(o.slug), cap = P('UPI से पेमेंट करें', 'Pay with UPI') + (p.name ? ': ' + p.name : '') + (a ? '\n₹ ' + a : '') + (p.upi ? '\nUPI ID: ' + p.upi : '') + (lk ? '\n' + lk : '');
      payImage(p, a, L).then(function (b) { function done() { sh.disabled = false; sh.textContent = old; } if (!b) { done(); return; } deliverImage(b, 'payment-qr', done, cap); });
    };
    var nt = el('div', '', P('पैसा सीधे इसी UPI खाते में जाता है। भेजने से पहले नाम मिला लें।', 'Money goes straight to this UPI account. Check the name before you pay.')); nt.style.cssText = 'font-size:12px;color:#777;margin-top:10px'; w.appendChild(nt);
    return w;
  }
  function paySheet(p, o) {
    var ov = el('div', ''); ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center';
    var bx = el('div', ''); bx.style.cssText = 'background:#fff;width:100%;max-width:420px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box'; ov.appendChild(bx);
    bx.appendChild(payPanel(p, o));
    var L = (o && o.lang != null) ? o.lang : payLang(), cl = el('button', '', L ? 'Close' : 'बंद करें'); cl.type = 'button'; cl.style.cssText = 'display:block;width:100%;margin:10px 0 0;padding:12px;border:0;border-radius:12px;background:#eee;color:#333;font-weight:700;font-size:15px;cursor:pointer';
    function close() { ov.remove(); } cl.onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); }; bx.appendChild(cl);
    document.body.appendChild(ov);
  }
  function payBtn(d, cls, css, lang) {
    return null; /* Pay (UPI) button removed from cards (Dec 18 2026: does not work on phones) */
    var p = payInfo(d); if (!p) return null; var L = lang != null ? lang : payLang();
    var b = el('button', cls || '', '💳 ' + (L ? 'Pay (UPI)' : 'पेमेंट करें (UPI)')); b.type = 'button'; act(b, 'pay');
    if (css) b.style.cssText += ';' + css;
    b.onclick = function (e) { if (e) e.preventDefault(); paySheet(p, { lang: L }); };
    return b;
  }
  function reviewBox(f, P2) {
    var u = V.url(f.gbiz); if (!u) return null;
    var tt = P2 || function (h) { return T(h); };
    var b = el('div', 'sr-rev'); b.setAttribute('style', 'margin:14px 0;padding:14px 12px;border-radius:16px;background:#fff;border:1.5px solid #dadce0;text-align:center;color:#202124;box-shadow:0 2px 10px rgba(0,0,0,.06)');
    var g = el('div', '', 'Google'); g.setAttribute('style', 'font:700 15px/1.2 Arial,sans-serif;letter-spacing:.2px;background:linear-gradient(90deg,#4285f4 0 25%,#ea4335 25% 45%,#fbbc05 45% 62%,#4285f4 62% 78%,#34a853 78% 88%,#ea4335 88%);-webkit-background-clip:text;background-clip:text;color:transparent');
    b.appendChild(g);
    var st = el('div', '', '★★★★★'); st.setAttribute('style', 'color:#fbbc05;font-size:26px;letter-spacing:3px;line-height:1.3'); b.appendChild(st);
    var q = el('div', '', tt('हमारी सेवा कैसी लगी? Google पर अपना रिव्यू ज़रूर दें', 'Liked our service? Please leave a Google review')); q.setAttribute('style', 'font-size:14px;margin:2px 0 10px;color:#3c4043'); b.appendChild(q);
    var a = actA(link('', '⭐ ' + tt('Google पर रिव्यू दें', 'Write a Google review'), u), 'gbiz');
    a.setAttribute('style', 'display:inline-block;background:#1a73e8;color:#fff;text-decoration:none;font-weight:700;padding:11px 22px;border-radius:999px;font-size:15px');
    b.appendChild(a);
    return b;
  }
  function buildVisiting(root, d, opts) {
    var f = d.fields, hd = el('div', 'hd'), bd = el('div', 'bd'), biz = / l-biz\b/.test(' ' + root.className), pf = / bzv-7\b/.test(' ' + root.className);
    if (!(opts && opts.flip === false) && !/[?&]flip=0/.test(location.search)) { root.className += ' sr-flipon'; flipCard(root, d, opts); return; }
    if (d.images.logo) { var lg = picture('sr-lg', d.images.logo, 'logo'); lg.style.maxHeight = d.images.logo.size + 'px'; lg.style.width = 'auto'; hd.appendChild(lg); }
    if (f.business) hd.appendChild(el('div', 'sr-biz', f.business));
    if (biz) { if (pf) profileCard(root, d); else bizCards(root, d, root.style.getPropertyValue('--ac')); bd.className += ' noph'; if (pf) { pfBody(root, d, opts, bd); root.appendChild(bd); return; } } else {
    root.appendChild(hd);
    if (d.images.photo) bd.appendChild(picture('ph', d.images.photo, 'circle')); else bd.className += ' noph';
    if (f.name) bd.appendChild(el('div', 'sr-nm', f.name));
    if (f.designation) bd.appendChild(el('div', 'sr-des', f.designation)); }
    if (f.dealsin && !pf) bd.appendChild(el('div', 'sr-deal', dealP() + f.dealsin));
    if (f.about) bd.appendChild(el('div', 'sr-msg', f.about));
    var tel = V.tel(f.mobile), wa = V.tel(f.whatsapp), em = V.email(f.email), web = V.url(f.website), mini = V.url(f.miniweb), act = el('div', 'sr-act'); if (mini) web = '';
    if (tel) act.appendChild(actA(link('sr-call', T('📞 कॉल करें'), 'tel:+91' + tel), 'call'));
    if (wa) act.appendChild(actA(link('', 'WhatsApp', 'https://wa.me/91' + wa), 'whatsapp'));
    if (V.tel(f.sms)) act.appendChild(actA(link('', T('💬 मैसेज'), 'sms:+91' + V.tel(f.sms)), 'sms'));
    if (em) act.appendChild(actA(link('', T('ईमेल'), 'mailto:' + em), 'email'));
    if (mini) act.appendChild(actA(link('', isPF(d) ? T('💼 पोर्टफ़ोलियो') : T('🌐 मिनी वेबसाइट'), mini), 'miniweb')); else if (web) act.appendChild(actA(link('', T('वेबसाइट'), web), 'website'));
    if (vcardText(f, false)) { var sv0 = el('button', 'sr-save', T('\uD83D\uDCC7 कॉन्टैक्ट सेव करें')); sv0.type = 'button'; sv0.setAttribute('data-act', 'savecontact'); sv0.onclick = function () { saveVcard(f); }; act.appendChild(sv0); }
    var pyb = payBtn(d, 'sr-save', 'background:#16a34a;color:#fff;border-color:#16a34a'); if (pyb) act.appendChild(pyb);
    act.appendChild(saveCardBtn(root, f));
    if (act.children.length) bd.appendChild(act);
    var rvb = reviewBox(f); if (rvb) bd.appendChild(rvb);
    var yv3 = ytBox(f, T('मेरा वीडियो')); if (yv3) bd.appendChild(yv3);
    if (d.services.length) { var sv = el('div', 'sr-svs'); sv.appendChild(el('div', 'sr-sub', T('सेवाएँ'))); d.services.forEach(function (s) { sv.appendChild(el('span', 'sr-chip', svName(s))); }); bd.appendChild(sv); }
    if (!biz) extraPh(f).forEach(function (x) { var row = el('div', 'sr-row'); row.appendChild(el('small', '', T(x[1]))); row.appendChild(actA(link('', x[3], x[4]), 'call')); bd.appendChild(row); });
    if (!biz) [['मोबाइल', tel && ('+91 ' + tel)], ['ईमेल', em], ['पता', f.address && fullAddr(f)], ['वेबसाइट', web && web.replace(/^https?:\/\//, '').replace(/\/$/, '')], ['मिनी वेबसाइट', mini && mini.replace(/^https?:\/\//, '').replace(/\/$/, '')]].forEach(function (r) {
      if (!r[1]) return; var row = el('div', 'sr-row'); row.appendChild(el('small', '', T(r[0] === 'मिनी वेबसाइट' && isPF(d) ? 'पोर्टफ़ोलियो' : r[0]))); if (r[0] === 'मोबाइल') row.appendChild(actA(link('', r[1], 'tel:+91' + tel), 'call')); else if (r[0] === 'मिनी वेबसाइट') row.appendChild(actA(link('', r[1], mini), 'miniweb')); else row.appendChild(el('div', '', r[1])); bd.appendChild(row);
    });
    if (pf) { var ib = el('div', 'pf-info'), ad2 = fullAddr(f), wb2 = V.url(f.website) || V.url(f.miniweb); [['📍', ad2, ''], ['✉️', em, em && 'mailto:' + em], ['🌐', wb2 && wb2.replace(/^https?:\/\//, '').replace(/\/$/, ''), wb2]].forEach(function (q) { if (!q[1]) return; var rw = el('div', 'pf-ir'); rw.appendChild(el('i', '', q[0])); rw.appendChild(el('span', '', q[1])); ib.appendChild(rw); }); if (ib.children.length) bd.appendChild(ib); }
    var soc = el('div', 'sr-soc');
    [['Facebook', f.facebook], ['Instagram', f.instagram], ['YouTube', ytLink(f)], ['LinkedIn', f.linkedin], ['Telegram', tgLink(f)], ['X', xLink(f)], [T('अपॉइंटमेंट लें'), bookLink(f), 'booking']].forEach(function (s) { var u = V.url(s[1]); if (u) soc.appendChild(s[2] ? actA(link('', s[0], u), s[2]) : link('', s[0], u)); });
    if (soc.children.length) { if (pf) bd.appendChild(el('div', 'pf-fu', T('फ़ॉलो करें'))); bd.appendChild(soc); }
    bd.appendChild(shareBar(f, opts, root));
    root.appendChild(bd);
  }


  /* Premium animated effects. Particle effects get a light overlay of CSS-animated spans (no JS loop, GPU only). */
  var FXLIST = ['curtain', 'aurora', 'neon', 'flip', 'sparkle', 'hearts', 'bokeh', 'fireworks', 'grid', 'shimmer', 'lotus', 'gold'];
  var FXGLYPH = { sparkle: '✦', hearts: '❤', lotus: '❀', gold: '✶' };
  function fxOverlay(root, fx) {
    var cnt = { sparkle: 16, hearts: 12, bokeh: 9, fireworks: 5, lotus: 12, gold: 18 }[fx]; if (!cnt) return;
    var o = el('div', 'sr-fxo sr-fxo-' + fx);
    for (var n = 0; n < cnt; n++) {
      var q = el('span', '', FXGLYPH[fx] || ''); q.style.left = (4 + (n * 37) % 90) + '%'; q.style.top = (6 + (n * 53) % 84) + '%';
      q.style.animationDelay = (-(n * 1.3) % 9) + 's'; q.style.animationDuration = (fx === 'fireworks' ? 3.2 + (n % 3) * .6 : 5 + (n * 7) % 6) + 's';
      var z = fx === 'bokeh' ? 34 + (n * 17) % 60 : 10 + (n * 5) % 14; q.style.setProperty('--z', z + 'px'); q.style.setProperty('--dx', (((n % 2) ? 1 : -1) * (12 + (n * 9) % 36)) + 'px');
      o.appendChild(q);
    }
    root.appendChild(o);
  }
  function render(mount, type, tplConfig, content, opts) {
    ensureAssets();
    opts = opts || {}; var t = tplConfig && typeof tplConfig === 'object' ? tplConfig : {}; var pal = t.palette || {}; opts.__pal = pal;
    type = type === 'visiting' ? 'visiting' : 'invitation';
    var src = content;
    if (opts.demo && isEmpty(type, content)) { src = JSON.parse(JSON.stringify(SAMPLE[type])); if (type === 'invitation' && occ(t).sample) { var os = occ(t).sample; src.fields = Object.assign({}, src.fields, { groom: '', groom_parents: '' }, os); src.events = []; } src.style = (content && content.style) || {}; src.images = (content && content.images) || {}; }
    var d = normalize(type, src), s = d.style; CARDL = autoLang(type, d);
    var bg = s.bg || col(pal.bg, '#ffffff'), fg = s.fg || col(pal.fg, '#222222'), ac = s.ac || col(pal.ac, '#8b1a2b');
    var layout = s.layout ? s.layout : LAYOUTS.indexOf(t.layout) >= 0 ? t.layout : (type === 'visiting' ? 'band' : 'frame'); var bzv = 1; if (type === 'visiting') { var BZMAP = { plain: 5, side: 2, diag: 4, ring: 3, dots: 6, ribbon: 5, card: 2 }, srcL = s.layout || t.layout; bzv = (+t.bz >= 1 && +t.bz <= 7) ? +t.bz : (BZMAP[srcL] || 1); layout = 'biz'; }
    var root = el('div', 'sr ' + (type === 'visiting' ? 'sr-vc' : 'sr-inv') + ' l-' + layout + (type === 'visiting' ? ' bzv-' + bzv : '')); root.setAttribute('dir', CARDL === 'ur' ? 'rtl' : 'ltr'); root.setAttribute('lang', CARDL);
    var st = root.style;
    st.setProperty('--bg', bg); st.setProperty('--fg', fg); st.setProperty('--ac', ac);
    st.setProperty('--f', ONEF); st.setProperty('--nf', ONEF);
    st.setProperty('--soft', rgba(fg, 0.14)); st.fontSize = '16px';
    var align = s.align || (layout === 'side' || (type === 'invitation' && layout === 'plain' && t.align === 'left') ? 'left' : 'center');
    root.className += ' a-' + align;
    var fx = FXLIST.indexOf(s.fx || t.fx) >= 0 ? (s.fx || t.fx) : ''; if (fx && !(opts.demo && !opts.play)) { root.className += ' fx-' + fx; fxOverlay(root, fx); }
    if (type === 'invitation' && d.images.bg) { st.backgroundImage = 'url("' + d.images.bg.url + '")'; st.backgroundPosition = '50% ' + d.images.bg.pos + '%'; st.setProperty('--pane', rgba(bg, 0.88)); } else st.setProperty('--pane', 'transparent');
    var mo = type === 'visiting' && t.motif ? txt(t.motif, 8) : '';
    if (type === 'visiting') buildVisiting(root, d, opts); else buildInvitation(root, d, { occasion: (s.occasion || t.occasion), ornament: s.ornament === 'none' ? '' : (s.ornament || (t.ornament === 'none' ? '' : txt(t.ornament, 4))) }, opts);
    if (mo) root.insertBefore(motifStrip(mo), root.firstChild);
    var anim = s.anim || (['rich', 'soft', 'none'].indexOf(t.anim) >= 0 ? t.anim : 'rich'), play = !!opts.play || !opts.demo;
    if (anim !== 'none' && play) {
      root.className += ' sr-an sr-an-' + anim;
      var kids = root.querySelector('.in') || root.querySelector('.bd'); if (kids) Array.prototype.forEach.call(kids.children, function (c, i) { c.style.setProperty('--i', Math.min(i, 14)); });
      var pc = s.petal || (PETALS.indexOf(t.petal) >= 0 ? t.petal : type === 'invitation' ? '\u2740' : 'none');
      if (anim === 'rich' && pc !== 'none') {
        var pw = el('div', 'sr-pw'); for (var n = 0; n < 14; n++) { var q = el('span', '', pc); q.style.left = (4 + (n * 7.3) % 92) + '%'; q.style.fontSize = (12 + (n * 5) % 12) + 'px';
          q.style.animationDuration = (9 + (n * 3) % 8) + 's'; q.style.animationDelay = (-(n * 1.7) % 12) + 's'; q.style.setProperty('--dx', (((n % 2) ? 1 : -1) * (20 + (n * 11) % 50)) + 'px'); pw.appendChild(q); }
        root.appendChild(pw);
      }
    }
    if (typeof opts.onAct === 'function') root.addEventListener('click', function (ev) { var t = ev.target.closest ? ev.target.closest('[data-act]') : null; if (t) { try { opts.onAct(t.getAttribute('data-act')); } catch (e) { /* ignore */ } } });
    mount.textContent = ''; mount.appendChild(root); autoFit(root); return root;
  }

  var CSS = '.sr{font-family:var(--f);color:var(--fg);background-color:var(--bg);background-size:cover;line-height:1.5;overflow:hidden;word-break:break-word}' +
    '.sr *{box-sizing:border-box;margin:0}.sr a{color:inherit}.sr img{display:block;max-width:100%}' +
    '.sr.a-left{text-align:left}.sr.a-center{text-align:center}.sr.a-right{text-align:right}' +
    '.sr.a-center img{margin-left:auto;margin-right:auto}.sr.a-right img{margin-left:auto}' +
    '.sr-wanum{display:flex;gap:.5em;margin:.2em 0 .8em}.sr-wanum input{flex:1;min-width:0;padding:.7em .8em;border-radius:10px;border:2px solid var(--ac);background:rgba(255,255,255,.9);color:#222;font:inherit;font-size:.95em;box-sizing:border-box}.sr-wanum button{font:inherit;font-weight:700;font-size:.85em;padding:.6em .9em;border:0;border-radius:10px;background:#1f8f4e;color:#fff;cursor:pointer}' +
    '.sr-sub{font-size:.75em;letter-spacing:.12em;opacity:.7;margin-bottom:.5em;text-transform:uppercase}' +
    '.sr-btn{display:inline-block;margin:.5em .25em 0;padding:.55em 1em;border-radius:2em;background:var(--ac);color:var(--bg)!important;text-decoration:none;font-size:.85em;font-weight:600}' +
    '.sr-msg{margin:1.1em 0;font-size:.95em;white-space:pre-line}' +
    '.sr-inv{padding:1.6em 1em 2em;min-height:34em}.sr-inv .in{border:1.5px solid var(--ac);border-radius:14px;padding:1.7em 1em;background:var(--pane)}' +
    '.sr-inv.l-double .in{border:5px double var(--ac)}.sr-inv.l-arch .in{border-radius:11em 11em 14px 14px;padding-top:3.2em}' +
    '.sr-inv.l-plain .in{border:0;border-top:4px solid var(--ac);border-radius:0;padding:1.6em .4em}' +
    '.sr-h{font-size:.9em;color:var(--ac);letter-spacing:.06em}.sr-or{color:var(--ac);font-size:1.3em;margin:.2em 0}' +
    '.sr-ph{border-radius:50%;object-fit:cover;border:3px solid var(--ac);margin-top:1em;margin-bottom:1em}' +
    '.sr-inv .sr-nm{font-family:var(--nf);font-size:2.4em;line-height:1.2;color:var(--ac)}.sr-amp{font-family:var(--nf);font-size:1.4em;margin:.15em 0}' +
    '.sr-par{font-size:.82em;opacity:.85;white-space:pre-line}' +
    '.sr-dt{margin:1em 0;padding:.75em 0;border-top:1px solid var(--ac);border-bottom:1px solid var(--ac);font-weight:600;font-size:1.05em}' +
    '.sr-ven b{display:block;font-size:1.05em}.sr-evs{margin-top:1.4em}.sr-ev{border:1px solid var(--soft);border-radius:10px;padding:.6em .8em;margin:.5em 0;font-size:.9em}.sr-ev b{display:block;color:var(--ac)}' +
    '.sr-fam{border-radius:12px;object-fit:cover;aspect-ratio:4/3;margin-top:1.2em}.sr-cs{margin-top:1.4em}' +
    '.sr-vc .hd{background:var(--ac);color:var(--bg);padding:1.6em 1.1em 4em}.sr-biz{font-weight:700;font-size:1.15em}.sr-lg{object-fit:contain;margin-bottom:.5em}' +
    '.sr-vc .bd{padding:0 1.1em 1.6em}.sr-vc .bd.noph{padding-top:1.2em;margin-top:-2.4em;background:var(--bg);border-radius:18px 18px 0 0}' +
    '.sr-vc .ph{border-radius:50%;object-fit:cover;border:4px solid var(--bg);background:var(--bg);margin-top:-3.4em;margin-bottom:.5em}' +
    '.sr-vc .sr-nm{font-family:var(--nf);font-size:1.5em;font-weight:700}.sr-des{opacity:.75;font-size:.9em}.sr-deal{font-size:.88em;font-weight:600;margin:.35em 0 .1em;line-height:1.35}' +
    '.sr-act{display:flex;flex-wrap:wrap;gap:.5em;margin:1em 0}' +
    '.sr-act a{flex:1 1 6.2em;min-width:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:2.9em;background:var(--ac);color:var(--bg)!important;border-radius:10px;padding:.55em .6em;text-decoration:none;font-size:.82em;font-weight:600;text-align:center;line-height:1.25}' +
    '.sr-svs{margin:1em 0}.sr-chip{display:inline-block;border:1px solid var(--ac);color:var(--ac);border-radius:2em;padding:.15em .7em;margin:.2em;font-size:.82em}' +
    '.sr-row{text-align:left;padding:.6em 0;border-top:1px solid var(--soft);font-size:.9em}.sr-row small{display:block;opacity:.6;font-size:.75em}' +
    '.sr-soc{margin-top:.8em}.sr-soc a{display:inline-block;margin:.2em;padding:.3em .8em;border-radius:2em;border:1px solid var(--soft);text-decoration:none;font-size:.8em}' +
    '.sr-vc.l-wave .hd{border-radius:0 0 50% 50%/0 0 2.2em 2.2em;padding-bottom:4.6em}' +
    '.sr-vc.l-side .hd{background:none;color:var(--fg);border-left:6px solid var(--ac);padding:1.4em 1.1em .4em}.sr-vc.l-side .sr-biz{color:var(--ac)}' +
    '.sr-vc.l-side .bd,.sr-vc.l-side .bd.noph{border-left:6px solid var(--ac);margin-top:0;padding-top:.6em;border-radius:0;background:none}' +
    '.sr-vc.l-side .ph{margin-top:0;border-radius:16px;border:0}' +
    '.sr-vc.l-diag .hd{clip-path:polygon(0 0,100% 0,100% 74%,0 100%);padding-bottom:5.6em}.sr-vc.l-diag .ph{margin-top:-3.8em}' +
    '.sr-vc.l-ring .hd{background:none;color:var(--fg);padding:1.5em 1.1em .1em}.sr-vc.l-ring .sr-biz{color:var(--ac);letter-spacing:.14em;text-transform:uppercase;font-size:.95em}' +
    '.sr-vc.l-ring .ph{margin-top:.6em;margin-bottom:.9em;border:0;box-shadow:0 0 0 4px var(--bg),0 0 0 7px var(--ac)}.sr-vc.l-ring .bd.noph{margin-top:0;border-radius:0}' +
    '.sr-vc.l-ring .sr-nm::after{content:"";display:block;width:2.6em;height:3px;background:var(--ac);margin:.4em auto 0}' +
    '.sr-vc.l-dots .hd{background:radial-gradient(rgba(255,255,255,.28) 1.6px,transparent 1.8px) 0 0/14px 14px,var(--ac);border-radius:0 0 1.6em 1.6em;padding-bottom:4.4em}' +
    '.sr-vc.l-ribbon .hd{background:none;color:var(--ac);padding:1.3em 1.1em .2em;letter-spacing:.1em;text-transform:uppercase}.sr-vc.l-ribbon .ph{margin-top:.5em;border-radius:14px}.sr-vc.l-ribbon .bd.noph{margin-top:0;border-radius:0}' +
    '.sr-vc.l-ribbon .sr-nm{display:inline-block;background:var(--ac);color:var(--bg);padding:.3em 1.5em;margin:.2em 0 .3em;clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%)}' +
    '.sr-vc.l-card{border:2px solid var(--ac);outline:1px solid var(--ac);outline-offset:-9px}.sr-vc.l-card .hd{background:none;color:var(--ac);padding:1.7em 1.1em .6em;border-bottom:1px solid var(--soft);margin:0 1.1em;text-transform:uppercase;letter-spacing:.16em}' +
    '.sr-vc.l-card .ph{margin-top:1em;border-radius:6px;border-width:0}.sr-vc.l-card .bd,.sr-vc.l-card .bd.noph{margin-top:0;padding-top:.8em;border-radius:0;background:none}.sr-vc.l-card .sr-nm{letter-spacing:.06em}' +
    '.sr-call{display:block;margin:.6em 0 0;padding:.8em 1em;border-radius:2em;background:#1f8f4e;color:#fff!important;text-decoration:none;font-weight:700;font-size:1.05em;text-align:center;box-shadow:0 3px 10px rgba(0,0,0,.18)}' +
    '.sr-act a.sr-call{flex:1 1 100%;border-radius:2em;font-size:1.05em;padding:.8em 1em}' +
    '.sr-done{margin:0 0 1.2em;padding:1.1em 1em;border-radius:16px;border:2px solid var(--ac);background:color-mix(in srgb,var(--ac) 14%,transparent);text-align:center;animation:srdn .8s ease-out both}@keyframes srdn{from{opacity:0;transform:scale(.94)}}.sr-done-h{font-weight:800;font-size:1.25em;color:var(--ac);line-height:1.35}.sr-done-n{font-weight:700;margin-top:.35em}.sr-done-m{margin-top:.45em;line-height:1.55;opacity:.92}' +
    '.sr{position:relative}.sr-pw{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2}' +
    '.sr-pw span{position:absolute;top:-8%;color:var(--ac);opacity:0;animation:srfall linear infinite}' +
    '@keyframes srfall{0%{opacity:0;transform:translate3d(0,0,0) rotate(0)}10%{opacity:.8}100%{opacity:.5;transform:translate3d(var(--dx),115vh,0) rotate(540deg)}}' +
    '@keyframes srup{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}' +
    '@keyframes srpop{0%{opacity:0;transform:scale(.6)}70%{transform:scale(1.06)}100%{opacity:1;transform:scale(1)}}' +
    '@keyframes srflt{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}' +
    '@keyframes srshine{0%{background-position:130% 0}60%,100%{background-position:-60% 0}}' +
    '@keyframes srpls{0%,100%{box-shadow:0 0 0 0 rgba(31,143,78,.55)}70%{box-shadow:0 0 0 12px rgba(31,143,78,0)}}' +
    '.sr-an .in>*,.sr-an .bd>*,.sr-an .hd>*{opacity:0;animation:srup .8s ease forwards;animation-delay:calc(var(--i,0)*.14s)}' +
    '.sr-an .hd>*{animation-delay:.05s}.sr-an .sr-ph,.sr-an .ph{animation-name:srpop}' +
    '.sr-an .sr-or{animation:srup .8s ease forwards,srflt 3.2s ease-in-out 1.2s infinite}' +
    '.sr-an .sr-amp{animation:srpop .9s ease forwards;animation-delay:calc(var(--i,0)*.14s)}' +
    '.sr-an.sr-inv .sr-nm{background:linear-gradient(100deg,var(--ac) 40%,#fff8 50%,var(--ac) 60%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:srup .8s ease forwards,srshine 4.5s ease-in-out 1.4s infinite}' +
    '.sr-an .sr-nm{animation:srup .8s ease forwards;animation-delay:calc(var(--i,0)*.14s)}' +
    '.sr-act .sr-save{flex:1 1 100%;box-sizing:border-box;font:inherit;font-weight:700;font-size:1.02em;padding:.75em 1em;border:2px solid var(--ac);border-radius:2em;background:transparent;color:var(--ac);cursor:pointer}' +
    '.sr-qr{margin:1.4em auto .4em;text-align:center}.sr-qrimg{width:10em;height:10em;margin:0 auto;padding:.5em;background:#fff;border:2px solid var(--ac);border-radius:14px;box-shadow:0 3px 10px rgba(0,0,0,.12)}' +
    '.sr-qrt{font-size:.8em;opacity:.75;margin-top:.5em}' +
    '.sr-an .sr-save{animation:srup .8s ease forwards}.sr-an .sr-qr{animation:srpop .9s ease forwards;animation-delay:calc(var(--i,0) * .12s + .2s);opacity:0}.sr-an-rich .sr-qrimg{animation:srflt 3.2s ease-in-out 1.5s infinite}' +
    '.sr-an .sr-call{animation:srup .8s ease forwards,srpls 2s ease-out 1.4s infinite}' +
    '.fx-curtain::before,.fx-curtain::after{content:"";position:absolute;top:0;bottom:0;width:51%;z-index:5;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.25),transparent 30%,transparent 70%,rgba(0,0,0,.25)),repeating-linear-gradient(90deg,var(--ac) 0 10px,color-mix(in srgb,var(--ac) 70%,#000) 10px 20px);animation:srcl 2.2s cubic-bezier(.7,0,.2,1) .5s forwards}' +
    '.fx-curtain::before{left:0}.fx-curtain::after{right:0;--d:1}@keyframes srcl{to{transform:translateX(-102%)}}.fx-curtain::after{animation-name:srcr}@keyframes srcr{to{transform:translateX(102%)}}' +
    '.fx-curtain .in{animation:srgl 3.5s ease-in-out 3s infinite}@keyframes srgl{0%,100%{box-shadow:0 0 0 0 transparent}50%{box-shadow:0 0 22px 2px var(--ac)}}' +
    '.fx-aurora{background-image:linear-gradient(125deg,var(--bg),color-mix(in srgb,var(--ac) 38%,var(--bg)),var(--bg),color-mix(in srgb,var(--ac) 22%,var(--bg)),var(--bg));background-size:400% 400%;animation:sraur 14s ease-in-out infinite}' +
    '@keyframes sraur{0%,100%{background-position:0 50%}50%{background-position:100% 50%}}' +
    '.fx-aurora .in{animation:srgl 4s ease-in-out infinite;backdrop-filter:blur(2px)}' +
    '.fx-neon{box-shadow:inset 0 0 0 2px var(--ac),inset 0 0 18px var(--ac);animation:srnb 3s ease-in-out infinite}@keyframes srnb{0%,100%{box-shadow:inset 0 0 0 2px var(--ac),inset 0 0 8px var(--ac)}50%{box-shadow:inset 0 0 0 2px var(--ac),inset 0 0 26px var(--ac)}}' +
    '.fx-neon .sr-nm{text-shadow:0 0 8px var(--ac),0 0 18px var(--ac)}.fx-neon .sr-act a{animation:srnb2 2.6s ease-in-out infinite}@keyframes srnb2{0%,100%{box-shadow:0 0 4px var(--ac)}50%{box-shadow:0 0 14px var(--ac)}}' +
    '.fx-neon::after,.fx-flip::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.22) 50%,transparent 60%) -150% 0/250% 100% no-repeat;animation:srsw 4.5s ease-in-out 1s infinite}@keyframes srsw{0%{background-position:-150% 0}60%,100%{background-position:150% 0}}' +
    '.fx-flip{animation:srfl 1.3s cubic-bezier(.2,.8,.2,1) both;transform-origin:50% 0}@keyframes srfl{from{opacity:0;transform:perspective(700px) rotateX(-70deg)}to{opacity:1;transform:perspective(700px) rotateX(0)}}' +
    '.fx-flip .hd{animation:sraur 10s ease-in-out infinite;background-image:linear-gradient(120deg,var(--ac),color-mix(in srgb,var(--ac) 55%,#fff),var(--ac));background-size:300% 100%}' +
    '.sr-fxo{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2}.sr-fxo span{position:absolute;color:var(--ac);font-size:var(--z,14px);opacity:0}' +
    '.sr-fxo-sparkle span,.sr-fxo-gold span{animation:srtw ease-in-out infinite}@keyframes srtw{0%,100%{opacity:0;transform:scale(.3) rotate(0)}50%{opacity:.95;transform:scale(1.15) rotate(90deg)}}' +
    '.sr-fxo-gold span{color:#f5d36b;text-shadow:0 0 8px #f5d36b}' +
    '.sr-fxo-hearts span,.sr-fxo-lotus span{top:auto!important;bottom:-8%;animation:srrs linear infinite}@keyframes srrs{0%{opacity:0;transform:translate3d(0,0,0) scale(.7)}15%{opacity:.8}100%{opacity:0;transform:translate3d(var(--dx),-115vh,0) scale(1.1) rotate(25deg)}}' +
    '.sr-fxo-hearts span{color:#ff4d79}' +
    '.sr-fxo-bokeh span{width:var(--z);height:var(--z);border-radius:50%;background:radial-gradient(circle,var(--ac),transparent 70%);animation:srbk ease-in-out infinite}@keyframes srbk{0%,100%{opacity:0;transform:translate3d(0,0,0) scale(.8)}50%{opacity:.45;transform:translate3d(var(--dx),-30px,0) scale(1.2)}}' +
    '.sr-fxo-fireworks span{width:4px;height:4px;border-radius:50%;background:var(--ac);animation:srfw ease-out infinite;box-shadow:0 -34px var(--ac),24px -24px var(--ac),34px 0 var(--ac),24px 24px var(--ac),0 34px var(--ac),-24px 24px var(--ac),-34px 0 var(--ac),-24px -24px var(--ac),0 -18px #fff,13px -13px #fff,18px 0 #fff,13px 13px #fff,0 18px #fff,-13px 13px #fff,-18px 0 #fff,-13px -13px #fff}@keyframes srfw{0%{opacity:0;transform:scale(0)}12%{opacity:1}70%{opacity:.9;transform:scale(1.15)}100%{opacity:0;transform:scale(1.35)}}' +
    '.fx-grid{background-image:linear-gradient(var(--soft) 1px,transparent 1px),linear-gradient(90deg,var(--soft) 1px,transparent 1px)!important;background-size:26px 26px!important;animation:srgd 5s linear infinite}@keyframes srgd{to{background-position:0 26px}}.fx-grid .sr-nm{text-shadow:0 0 12px var(--ac)}' +
    '.fx-shimmer .sr-nm{background:linear-gradient(100deg,var(--fg) 30%,var(--ac) 48%,#fff 52%,var(--ac) 56%,var(--fg) 70%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:srsh 3.4s ease-in-out infinite}@keyframes srsh{0%{background-position:140% 0}70%,100%{background-position:-60% 0}}' +
    '.fx-shimmer::after,.fx-gold::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.2) 50%,transparent 58%) -150% 0/250% 100% no-repeat;animation:srsw 5s ease-in-out 1s infinite}' +
    '.fx-gold{box-shadow:inset 0 0 0 2px #d4af37,inset 0 0 22px rgba(212,175,55,.45)}' +
    '@media (prefers-reduced-motion:reduce){.sr-fxo{display:none}.fx-grid,.fx-shimmer .sr-nm{animation:none!important}.sr-an *,.sr-pw{animation:none!important;opacity:1!important;transform:none!important}.sr-pw{display:none}.fx-curtain::before,.fx-curtain::after{display:none}}';
  var assetsDone = false;

  /* Mini website: full-page layout built from a visiting card's data. */
  function site(mount, tplConfig, content, opts) {
    ensureAssets(); opts = opts || {};
    var t = tplConfig && typeof tplConfig === 'object' ? tplConfig : {}, pal = t.palette || {};
    var d = normalize('visiting', content), s = d.style, f = d.fields, PF = s.kind === 'portfolio' || s.kind === 'student', ST = s.kind === 'student', NT = s.kind === 'neta'; CARDL = autoLang('visiting', d);
    var bg = s.bg || col(pal.bg, '#ffffff'), fg = s.fg || col(pal.fg, '#222222'), ac = s.ac || col(pal.ac, '#8b1a2b');
    var root = el('div', 'sr sr-site'), st = root.style; root.setAttribute('dir', CARDL === 'ur' ? 'rtl' : 'ltr'); root.setAttribute('lang', CARDL);
    st.setProperty('--bg', bg); st.setProperty('--fg', fg); st.setProperty('--ac', ac);
    st.setProperty('--f', ONEF); st.setProperty('--nf', ONEF);
    st.setProperty('--soft', rgba(fg, 0.1)); st.fontSize = '16px';
    var tel = V.tel(f.mobile), wa = V.tel(f.whatsapp), em = V.email(f.email), web = V.url(f.website);
    var mapUrl = (f.address || V.url(f.maplink)) ? (V.url(f.maplink) || maps([f.address, f.city, f.state, f.pin].filter(Boolean).join(', ').replace(/\s*\n\s*/g, ', '))) : '';
    var nav = el('div', 'ws-nav'); nav.appendChild(el('b', '', (PF || NT ? f.name || f.business : f.business || f.name) || 'LiveCard'));
    if (tel) nav.appendChild(actA(link('ws-navbtn', T('📞 कॉल'), 'tel:+91' + tel), 'call'));
    root.appendChild(nav);
    var hero = el('div', 'ws-hero'), hin = el('div', 'ws-in');
    if (d.images.logo) { var lg = picture('sr-lg', d.images.logo, 'logo'); lg.style.maxHeight = d.images.logo.size + 'px'; lg.style.width = 'auto'; hin.appendChild(lg); }
    if ((PF || NT) && d.images.photo) { var pfp = picture('ph', d.images.photo, 'circle'); hin.appendChild(pfp); }
    if (f.business || f.name) hin.appendChild(el('h1', 'sr-nm', (PF || NT ? f.name || f.business : f.business || f.name)));
    var tgl = f.tagline || (PF || NT ? [f.designation, f.business].filter(Boolean).join(' · ') : ''); if (tgl) hin.appendChild(el('p', 'ws-tag', tgl));
    var act = el('div', 'sr-act ws-act');
    if (tel) act.appendChild(actA(link('sr-call', T('📞 कॉल करें'), 'tel:+91' + tel), 'call'));
    if (wa) act.appendChild(actA(link('', T('💬 WhatsApp'), 'https://wa.me/91' + wa), 'whatsapp'));
    if (V.tel(f.sms)) act.appendChild(actA(link('', T('✉️ मैसेज'), 'sms:+91' + V.tel(f.sms)), 'sms'));
    if (mapUrl) act.appendChild(actA(link('', T('📍 लोकेशन'), mapUrl), 'map'));
    if (V.url(f.gbiz)) act.appendChild(actA(link('', '⭐ Google Review', V.url(f.gbiz)), 'gbiz'));
    if (PF && V.url(f.resume)) act.appendChild(actA(link('', '📄 रिज़्यूमे', V.url(f.resume)), 'website'));
    // John 26 Dec: "Yaha SlideShow hona chahiye", "Mini website pe User ke live card ka link Or Share Website ka button bhi", "Website animated dikhni chahiye", "Har feature premium Dikhne chahiye"
    function P2(a, b) { return (CARDL === 'hi' || !CARDL) ? a : b; }
    var ssU = []; if (d.images.cover) ssU.push(d.images.cover); ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'].forEach(function (k) { if (d.images[k] && ssU.length < 6) ssU.push(d.images[k]); });
    hero.className += ' ws-ssh'; var ss = el('div', 'ws-ss'), sls = [];
    if (ssU.length) ssU.forEach(function (im) { var sl = el('div', 'ws-sl'); sl.style.backgroundImage = 'url("' + String(im.url).replace(/"/g, '%22') + '")'; sl.style.backgroundPosition = 'center ' + (im.pos == null ? 50 : im.pos) + '%'; ss.appendChild(sl); sls.push(sl); });
    else [0, 1, 2].forEach(function (n) { var sl = el('div', 'ws-sl ws-slc ws-slc' + n); ss.appendChild(sl); sls.push(sl); });
    ss.appendChild(el('div', 'ws-ssov'));
    var capL = d.services.map(function (x) { return svParts(x)[0]; }).filter(Boolean).slice(0, 6); if (!capL.length) capL = (d.highlights || []).slice(0, 6);
    var cap = null; if (capL.length) { cap = el('div', 'ws-sscap', '✦ ' + capL[0]); hin.appendChild(cap); }
    var hp = el('div', 'ws-hpills');
    var cU = opts.cardUrl || (/\/web\//.test(canonUrl()) ? String(canonUrl()).replace('/web/', '/v/') : '');
    if (cU && !opts.demo) { var cvl = link('ws-pill', '', cU); cvl.removeAttribute('target'); cvl.innerHTML = WSVG('card') + '<span>' + P2('मेरा कार्ड देखें', 'View my Card') + '</span>'; actA(cvl, 'viewcard'); hp.appendChild(cvl); }
    var shw = el('button', 'ws-pill ws-pill2'); shw.type = 'button'; shw.innerHTML = WSVG('share') + '<span>' + P2('वेबसाइट शेयर करें', 'Share Website') + '</span>'; actA(shw, 'share-site');
    shw.onclick = function () { openSiteShare(); }; hp.appendChild(shw); hin.appendChild(hp);
    function openSiteShare() {
      var bd = el('div', 'ws-shbd'), sh = el('div', 'ws-sh'), hd = el('div', 'ws-shh'); ['--bg', '--fg', '--ac', '--soft', '--f'].forEach(function (v) { bd.style.setProperty(v, root.style.getPropertyValue(v)); });
      hd.appendChild(el('b', '', P2('वेबसाइट शेयर करें', 'Share Website'))); var xb = el('button', 'ws-shx', '✕'); xb.type = 'button'; xb.setAttribute('aria-label', 'close'); hd.appendChild(xb); sh.appendChild(hd);
      sh.appendChild(shareBar(f, { shareUrl: opts.shareUrl || canonUrl(), demo: opts.demo, kind: 'web' }, root)); bd.appendChild(sh);
      function cls() { bd.classList.remove('on'); setTimeout(function () { if (bd.parentNode) bd.parentNode.removeChild(bd); }, 300); }
      xb.onclick = cls; bd.onclick = function (ev) { if (ev.target === bd) cls(); }; document.body.appendChild(bd); requestAnimationFrame(function () { requestAnimationFrame(function () { bd.classList.add('on'); }); });
    }
    var ssi = 0, ssd = null;
    if (sls.length > 1) { ssd = el('div', 'ws-ssd'); sls.forEach(function (x, i) { var db = el('button', ''); db.type = 'button'; db.setAttribute('aria-label', String(i + 1)); db.onclick = function () { ssGo(i, true); }; ssd.appendChild(db); }); }
    function ssGo(i, user) { if (!sls.length) return; ssi = (i + sls.length) % sls.length; sls.forEach(function (x, k) { x.classList.toggle('on', k === ssi); }); if (ssd) Array.prototype.forEach.call(ssd.children, function (x, k) { x.classList.toggle('on', k === ssi); }); if (cap && capL.length > 1) { cap.classList.add('out'); setTimeout(function () { cap.textContent = '✦ ' + capL[ssi % capL.length]; cap.classList.remove('out'); }, 380); } if (user) ssPlay(); }
    var ssT = null; function ssPlay() { clearInterval(ssT); if (sls.length > 1 || capL.length > 1) ssT = setInterval(function () { if (!root.isConnected) { clearInterval(ssT); return; } if (!document.hidden) ssGo(ssi + 1); }, 4800); }
    ssGo(0); ssPlay();
    (function () { var x0 = null; hero.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true }); hero.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 45 && sls.length > 1) ssGo(ssi + (dx < 0 ? 1 : -1), true); }, { passive: true }); })();
    hero.appendChild(hin); if (ssd) hero.appendChild(ssd); hero.appendChild(waveEl()); var smo = t.motif ? txt(t.motif, 8) : ''; if (smo) hero.insertBefore(motifStrip(smo), hero.firstChild); hero.insertBefore(ss, hero.firstChild); root.appendChild(hero);
    function drop(i) { if (i && i.parentNode && i.parentNode.parentNode) i.parentNode.parentNode.removeChild(i.parentNode); }
    function sec(title) { var x = el('div', 'ws-sec'), i = el('div', 'ws-in'); i.appendChild(el('h2', '', title)); i.appendChild(el('div', 'ws-bar')); x.appendChild(i); root.appendChild(x); return i; }
    var yr = /^\d{4}$/.test(f.since || '') ? f.since : '';
    var hvW = PF ? '' : hoursOf(f, s);
    if (!PF && (yr || hvW || d.services.length)) { var stt = el('div', 'ws-stats'); if (yr) { var a1 = el('div', 'ws-stat'); a1.appendChild(el('i', 'ws-si', '🏆')); a1.appendChild(el('b', '', String(Math.max(1, new Date().getFullYear() - (+yr)) ) + '+')); a1.appendChild(el('small', '', NT ? P2('साल से जनसेवा', 'Years of public service') : T('साल का अनुभव'))); stt.appendChild(a1); } if (d.services.length) { var a2 = el('div', 'ws-stat'); a2.appendChild(el('i', 'ws-si', '🧰')); a2.appendChild(el('b', '', String(d.services.length))); a2.appendChild(el('small', '', NT ? P2('जनसेवाएँ', 'Public services') : T('सेवाएँ'))); stt.appendChild(a2); } if (hvW) { var a3 = el('div', 'ws-stat'); a3.appendChild(el('i', 'ws-si', '🕘')); a3.appendChild(el('b', 'ws-hrs', NT ? P2('जनता से मिलने का समय', 'Meeting hours') : T('खुलने का समय'))); a3.appendChild(el('small', '', hvW)); stt.appendChild(a3); } root.appendChild(stt); }
    if (f.about || f.dealsin) { var abx = sec(PF ? 'मेरे बारे में' : NT ? P2('परिचय', 'About') : T('हमारे बारे में')); if (f.about) abx.appendChild(el('p', 'ws-about', f.about)); if (f.dealsin) abx.appendChild(el('p', 'ws-about sr-deal', dealP() + f.dealsin)); }
    if (PF) {
      var sk = String(f.skills || '').split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30);
      if (sk.length) { var ski = sec('💡 स्किल्स'), skw = el('div', ''); skw.style.cssText = 'display:flex;flex-wrap:wrap;gap:.45em;justify-content:center'; sk.forEach(function (x) { var c = el('span', '', x); c.style.cssText = 'border:1.5px solid var(--ac);color:var(--ac);border-radius:99px;padding:.3em .8em;font-weight:700;font-size:.9em;background:var(--soft)'; skw.appendChild(c); }); ski.appendChild(skw); }
      if (f.experience) { var exi = sec(ST ? 'उपलब्धियाँ / प्रोजेक्ट' : '💼 अनुभव'); exi.appendChild(el('p', 'ws-about', f.experience)); exi.lastChild.style.whiteSpace = 'pre-line'; }
      if (f.education) { var edi = sec(ST ? 'पढ़ाई और रिज़ल्ट' : '🎓 पढ़ाई / योग्यता'); edi.appendChild(el('p', 'ws-about', f.education)); edi.lastChild.style.whiteSpace = 'pre-line'; }
    }
    if (NT) {
      var WKL = String(f.achievements || '').split(/\n+/).map(function (x) { return x.replace(/^[-•*✔✅\s]+/, '').trim(); }).filter(Boolean).slice(0, 20);
      if (WKL.length) { var wki = sec(P2('किए गए काम', 'Work done')), wkg = el('div', 'ws-nt-wk'); WKL.forEach(function (x, ix) { var c = el('div', 'ws-nt-wi'); c.style.setProperty('--n', ix); c.appendChild(el('i', 'ws-nt-ck', '')); c.appendChild(el('span', '', x)); wkg.appendChild(c); }); wki.appendChild(wkg); }
    }
    if (d.services.length) { var si = sec(PF ? '🚀 मेरे प्रोजेक्ट' : NT ? P2('जनता के लिए सेवाएँ', 'Services for the public') : T('सेवाएँ')), g = el('div', 'ws-grid'); d.services.forEach(function (x) { var c = el('div', 'ws-card ws-sv'), p2 = svParts(x); c.appendChild(el('div', 'ws-ic', svIcon(p2[0], g.children.length))); c.appendChild(el('em', 'ws-no', String(g.children.length + 1))); c.appendChild(el('b', '', p2[0])); if (p2[1]) { c.appendChild(el('p', 'ws-sd', p2[1])); c.style.cursor = 'pointer'; c.onclick = function () { c.classList.toggle('open'); }; } g.appendChild(c); }); si.appendChild(g); }
    var PRL = String(f.products || '').split(/\n+/).map(function (x) { return x.replace(/^[-•*\s]+/, '').trim(); }).filter(Boolean).slice(0, 30);
    if (PRL.length && !PF && !NT) { var pri = sec(T('प्रोडक्ट')), prg = el('div', 'ws-grid'); PRL.forEach(function (x) { var pp = x.split(/\s+[-–|]\s+/), nm = pp[0], pr = '', ds = []; pp.slice(1).forEach(function (z) { if (!pr && /^(₹|rs\.?|inr)?\s*[\d,]+(\.\d+)?(\s*(\/|प्रति).*)?$/i.test(z.trim())) pr = z.trim(); else ds.push(z); }); var c = el('div', 'ws-card'); c.style.cssText = 'text-align:left;display:block'; c.appendChild(el('b', '', '🛍️ ' + nm)); if (pr) { var pr2 = pr.replace(/^(₹|rs\.?|inr)\s*/i, ''); if (/^\d{4,}$/.test(pr2)) pr2 = Number(pr2).toLocaleString('en-IN'); var pe = el('div', '', '₹' + pr2); pe.style.cssText = 'color:var(--ac);font-weight:800;margin-top:.2em'; c.appendChild(pe); } if (ds.length) { var de = el('p', 'ws-sd', ds.join(' - ')); de.style.cssText = 'display:block;margin:.3em 0 0;font-size:.9em;opacity:.85'; c.appendChild(de); } if (wa) { var pa = actA(link('', T('💬 पूछें'), 'https://wa.me/91' + wa + '?text=' + encodeURIComponent(nm + ' के बारे में जानकारी चाहिए')), 'whatsapp'); pa.style.cssText = 'display:inline-block;margin-top:.5em;font-size:.85em;font-weight:700;color:var(--ac)'; c.appendChild(pa); } prg.appendChild(c); }); pri.appendChild(prg); }
    if (d.highlights.length) { var hi = sec(PF ? 'मेरी खूबियाँ' : NT ? P2('हमारी प्राथमिकताएँ', 'Our priorities') : T('हमें क्यों चुनें')), hg = el('div', 'ws-grid ws-hl'); d.highlights.forEach(function (x) { var c = el('div', 'ws-card ws-hi'); c.appendChild(el('div', 'ws-ic ws-ic2', '✔')); c.appendChild(el('span', '', x)); hg.appendChild(c); }); hi.appendChild(hg); }
    var yvs = ytBox(f, ''); if (yvs) { var yvi = sec(T('वीडियो')); yvs.style.maxWidth = /\/shorts\//.test(String(f.ytvideo)) ? '300px' : '640px'; yvi.appendChild(yvs); }
    var gk = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'].filter(function (k) { return d.images[k]; });
    if (gk.length || (PF && V.url(f.github))) { var gi = sec(PF ? '🖼️ काम की गैलरी' : NT ? P2('काम की झलक', 'Glimpses of work') : T('गैलरी')), gg = el('div', 'ws-gal'); var urls = gk.map(function (k) { return d.images[k].url; });
      gk.forEach(function (k, ix) { var im = picture('ws-gp', d.images[k], 'gallery'); im.style.width = '100%'; im.style.cursor = 'zoom-in'; im.onclick = function () { openLightbox(urls, ix); }; gg.appendChild(im); }); gi.appendChild(gg); if (PF && V.url(f.github)) { var gl2 = actA(link('sr-call', '🔗 और काम देखें', V.url(f.github)), 'website'); gl2.style.cssText = 'display:inline-block;margin-top:10px'; gi.appendChild(gl2); } }
    if (PF) {
      function lines(v) { return String(v || '').split(/\n+/).map(function (x) { return x.replace(/^[-•*\s]+/, '').trim(); }).filter(Boolean).slice(0, 20); }
      function listSec(title, ic, v) { var L = lines(v); if (!L.length) return; var xi = sec(title), xg = el('div', ''); xg.style.cssText = 'text-align:left;max-width:560px;margin:0 auto'; L.forEach(function (x) { var c = el('div', ''); c.style.cssText = 'display:flex;gap:.6em;align-items:flex-start;padding:.45em .2em;border-bottom:1px solid var(--soft)'; c.appendChild(el('span', '', ic)); c.appendChild(el('span', '', x)); c.lastChild.style.fontWeight = '600'; xg.appendChild(c); }); xi.appendChild(xg); }
      listSec('🏆 उपलब्धियाँ', '🏆', f.achievements);
      listSec('📜 सर्टिफ़िकेट', '🎓', f.certifications);
    }
    var TL = String(f.testimonials || '').split(/\n+/).map(function (x) { return x.replace(/^[-•*\s]+/, '').trim(); }).filter(Boolean).slice(0, 12); if (TL.length) { var tsi = sec(PF ? '⭐ ग्राहकों की राय' : NT ? P2('जनता की राय', 'What people say') : T('⭐ ग्राहकों की राय')), tsg = el('div', 'ws-grid'); TL.forEach(function (x) { var m = x.match(/^([^:：]{1,40})[:：]\s*(.+)$/), c = el('div', 'ws-card'); c.style.textAlign = 'left'; c.appendChild(el('div', '', '⭐⭐⭐⭐⭐')); c.lastChild.style.cssText = 'color:#f5a623;font-size:.85em'; c.appendChild(el('p', 'ws-sd', '“' + (m ? m[2] : x) + '”')); c.lastChild.style.cssText = 'display:block;margin:.3em 0;font-style:italic'; if (m) { c.appendChild(el('b', '', '— ' + m[1].trim())); c.lastChild.style.fontSize = '.9em'; } tsg.appendChild(c); }); tsi.appendChild(tsg); }
    if (!PF && !NT && f.business && (f.name || d.images.photo)) { var ow = sec(T('मालिक / संपर्क व्यक्ति')), ob = el('div', 'ws-owner'); ob.style.cssText = 'text-align:center'; if (d.images.photo) ob.appendChild(picture('ph', d.images.photo, 'circle')); if (f.name) ob.appendChild(el('div', 'sr-nm', f.name)); if (f.designation) ob.appendChild(el('div', 'sr-des', f.designation)); if (opts.cardUrl) { var vcb = link('sr-call', T('📇 विज़िटिंग कार्ड देखें'), opts.cardUrl); vcb.style.cssText = 'display:inline-block;margin-top:10px'; ob.appendChild(vcb); } ow.appendChild(ob); drop(ow); }
    if (NT) {
      var ntSlug = opts.slug || (function () { try { var m = location.pathname.match(/\/(?:web|v)\/([A-Za-z0-9-]+)/); if (m) return m[1]; return new URLSearchParams(location.search).get('s') || ''; } catch (e) { return ''; } })();
      var spi = sec(P2('समर्थकों के लिए', 'For supporters')), spb = el('div', 'ws-nt-sup');
      spb.appendChild(el('p', 'ws-about', P2('त्योहार और खास दिनों पर ' + (f.name || '') + ' की फ़ोटो वाला शुभकामना पोस्ट अपने नाम से बनाइए और शेयर कीजिए। पोस्ट आपके फ़ोन पर ही बनता है।', 'Make a greeting post with ' + (f.name || '') + "'s photo and your own name for festivals and special days, and share it.")));
      var spl = link('sr-call ws-nt-btn', P2('शुभकामना पोस्ट बनाएँ', 'Make a greeting post'), ntSlug && !opts.demo ? '/studio/today/?nt=' + encodeURIComponent(ntSlug) : '/netaji/');
      spl.removeAttribute('target'); actA(spl, 'nt-post'); spb.appendChild(spl); spi.appendChild(spb);
    }
    var ci = sec(NT ? P2('जनसंपर्क कार्यालय', 'Public office') : T('संपर्क करें')), cg = el('div', 'ws-grid');
    [['मोबाइल', tel && ('+91 ' + tel), tel && 'tel:+91' + tel, 'call']].concat(extraPh(f).map(function (x) { return [x[1], x[3], x[4], 'call', x[5]]; })).concat([['ईमेल', em, em && 'mailto:' + em, 'email'], ['वेबसाइट', web && web.replace(/^https?:\/\//, '').replace(/\/$/, ''), web, 'website']]).forEach(function (r) {
      if (!r[1]) return; var c = el('div', 'ws-card ws-ct'); c.appendChild(el('div', 'ws-ic ws-ic2', r[4] || ({call: '📞', email: '✉️', map: '📍', website: '🌐'})[r[3]] || '•')); c.appendChild(el('small', '', T(r[0]))); if (r[2]) c.appendChild(actA(link('', r[1], r[2]), r[3])); else c.appendChild(el('div', '', r[1])); cg.appendChild(c);
    });
    ci.appendChild(cg);
    var soc = el('div', 'sr-soc');
    [['Facebook', f.facebook, '📘'], ['Instagram', f.instagram, '📸'], ['YouTube', ytLink(f), '▶️'], ['LinkedIn', f.linkedin, '💼'], ['Telegram', tgLink(f), ''], ['X', xLink(f), ''], [T('अपॉइंटमेंट लें'), bookLink(f), '']].forEach(function (x) { var u = V.url(x[1]); if (u) { var sl = link('', (x[2] ? x[2] + ' ' : '') + x[0], u), k = ({ 'Facebook': 'fb', 'Instagram': 'ig', 'YouTube': 'yt', 'Telegram': 'tg', 'X': 'x' })[x[0]] || (x[0] === T('अपॉइंटमेंट लें') ? 'cal' : ''); if (k) { sl.innerHTML = '<span style="display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:1.45em;height:1.45em;padding:.2em;border-radius:.4em;vertical-align:-.38em;margin-right:.4em;background:' + ({ fb: '#1877f2', ig: 'linear-gradient(45deg,#f9a03a,#e1306c,#7a3fd1)', yt: '#e00', tg: '#229ed9', x: '#111', cal: '#7c3aed' })[k] + '">' + SOCSVG[k].replace(/width="22" height="22"/, 'width="100%" height="100%"') + '</span>'; sl.appendChild(document.createTextNode(x[0])); } soc.appendChild(sl); } });
    if (soc.children.length) ci.appendChild(soc);
    var tools = el('div', 'sr-act');
    if (vcardText(f, false)) { var sv0 = el('button', 'sr-save', T('📇 कॉन्टैक्ट सेव करें')); sv0.type = 'button'; sv0.setAttribute('data-act', 'savecontact'); sv0.onclick = function () { saveVcard(f); }; tools.appendChild(sv0); }
    tools.appendChild(saveCardBtn(root, f));
    ci.appendChild(tools);
    if (PF && !opts.demo) {
      var purl = canonUrl(), pnm = f.name || '', pmsg = (pnm ? pnm + ' - ' : '') + 'मेरा पोर्टफोलियो: ' + purl;
      var pt = el('div', 'sr-act'); pt.style.marginTop = '8px';
      var psh = el('button', 'sr-save', '📤 पोर्टफोलियो शेयर करें'); psh.type = 'button'; psh.setAttribute('data-act', 'share-wa');
      psh.onclick = function () { if (navigator.share) { navigator.share({ title: pnm, text: pmsg, url: purl }).catch(function () { }); } else window.open('https://wa.me/?text=' + encodeURIComponent(pmsg), '_blank', 'noopener'); };
      var ppd = el('button', 'sr-save', '📄 पोर्टफोलियो PDF'); ppd.type = 'button';
      ppd.onclick = function () { var r = V.url(f.resume); try { window.print(); } catch (e) { if (r) window.open(r, '_blank', 'noopener'); } };
      pt.appendChild(psh); pt.appendChild(ppd); ci.appendChild(pt);
      if (window.StudioQR) { var qw = el('div', ''); qw.style.cssText = 'text-align:center;margin-top:12px'; var qcv = document.createElement('canvas'); qcv.style.cssText = 'width:150px;height:150px;background:#fff;padding:8px;border-radius:12px'; try { StudioQR.draw(qcv, unescape(encodeURIComponent(purl)), 6); qw.appendChild(qcv); qw.appendChild(el('div', 'ws-sd', 'स्कैन करें और पोर्टफोलियो खोलें')); qw.lastChild.style.cssText = 'display:block;font-size:.85em;opacity:.8;margin-top:4px'; ci.appendChild(qw); } catch (e) { } }
    }
    if (!cg.children.length && !soc.children.length) drop(ci);
    if (mapUrl) { var mi = sec(NT ? P2('कार्यालय का पता', 'Office address') : T('हमें यहाँ खोजें')); if (f.address) mi.appendChild(el('p', 'ws-about', fullAddr(f))); if (!opts.demo && f.address) { var fr = el('iframe', 'ws-map'); fr.setAttribute('loading', 'lazy'); fr.setAttribute('title', 'map'); fr.setAttribute('referrerpolicy', 'no-referrer-when-downgrade'); fr.src = 'https://maps.google.com/maps?q=' + encodeURIComponent([f.address, f.city, f.state, f.pin].filter(Boolean).join(', ').replace(/\s*\n\s*/g, ', ')) + '&output=embed'; mi.appendChild(fr); } var mb = actA(link('ws-navbtn ws-mapbtn', T('🧭 रास्ता देखें'), mapUrl), 'map'); mi.appendChild(mb); }
    if (tel || wa || mapUrl) { var cb = el('div', 'ws-cta'), cin = el('div', 'ws-in'); cin.appendChild(el('h2', '', T('आज ही संपर्क करें'))); var ca = el('div', 'sr-act ws-act'); if (tel) ca.appendChild(actA(link('sr-call', T('📞 कॉल करें'), 'tel:+91' + tel), 'call')); if (wa) ca.appendChild(actA(link('', T('💬 WhatsApp'), 'https://wa.me/91' + wa), 'whatsapp')); if (V.tel(f.sms)) ca.appendChild(actA(link('', T('✉️ मैसेज'), 'sms:+91' + V.tel(f.sms)), 'sms')); if (mapUrl) ca.appendChild(actA(link('', T('📍 लोकेशन'), mapUrl), 'map')); var pyc = payBtn(d, '', 'cursor:pointer;display:flex;align-items:center;justify-content:center;flex:1 1 9em;max-width:12em;min-height:2.8em;padding:.5em 1em;border:0;border-radius:2em;background:var(--bg);color:#0f7a37;font:inherit;font-weight:800'); if (pyc) ca.appendChild(pyc); cin.appendChild(ca); cb.appendChild(cin); root.appendChild(cb); }
    if (typeof opts.onEnquiry === 'function') {
      var es = el('div', 'ws-sec'), ei = el('div', 'ws-in'); var EQH = NT ? P2('शिकायत / सुझाव भेजें', 'Send a complaint / suggestion') : T('पूछताछ भेजें'), EQF = NT ? P2('📩 शिकायत / सुझाव', '📩 Complaint / Suggestion') : T('📩 पूछताछ');
      ei.appendChild(el('h2', '', EQH)); ei.appendChild(el('div', 'ws-bar'));
      var en = el('input', 'sr-eq'), em = el('input', 'sr-eq'), ex = el('textarea', 'sr-eq'), eb = el('button', 'sr-save', NT ? P2('📩 संदेश भेजें', '📩 Send') : T('📩 पूछताछ भेजें')), er = el('div', 'sr-eqm'), ec = el('input', 'sr-eq'), lb = el('button', 'sr-save', T('📍 मेरी लोकेशन जोड़ें')), locUrl = '';
      ec.placeholder = T('आपका शहर / गाँव (ज़रूरी नहीं)'); ec.maxLength = 80; lb.type = 'button';
      lb.onclick = function () { if (!navigator.geolocation) { er.textContent = T('इस फ़ोन में लोकेशन उपलब्ध नहीं है'); return; } lb.disabled = true; navigator.geolocation.getCurrentPosition(function (p) { lb.disabled = false; locUrl = 'https://www.google.com/maps?q=' + p.coords.latitude.toFixed(6) + ',' + p.coords.longitude.toFixed(6); lb.textContent = T('✓ लोकेशन जुड़ गई'); }, function () { lb.disabled = false; er.textContent = T('लोकेशन नहीं मिली'); }, { timeout: 12000 }); };
      en.placeholder = T('आपका नाम'); en.maxLength = 60; em.placeholder = T('मोबाइल नंबर'); em.maxLength = 12; em.type = 'tel'; em.inputMode = 'numeric'; ex.placeholder = NT ? P2('अपनी समस्या या सुझाव लिखें', 'Write your problem or suggestion') : T('आप क्या जानना चाहते हैं?'); ex.maxLength = 500; ex.rows = 3; eb.type = 'button';
      eb.onclick = function () {
        var nm = en.value.trim(), mb = em.value.replace(/\D/g, '').slice(-10), ms = ex.value.trim();
        if (!nm || !/^[6-9][0-9]{9}$/.test(mb) || !ms) { er.textContent = T('नाम, सही मोबाइल नंबर और संदेश भरें।'); return; }
        eb.disabled = true; er.textContent = T('भेजा जा रहा है…');
        Promise.resolve(opts.onEnquiry(nm, mb, ms, ec.value.trim(), locUrl)).then(function (r) {
          eb.disabled = false;
          if (r === 'ok') { er.textContent = NT ? P2('✓ आपका संदेश पहुँच गया। जवाब आने पर यहीं दिखेगा।', '✓ Your message was sent. The reply will show here.') : T('✓ आपकी पूछताछ भेज दी गई। जवाब आने पर यहीं दिखेगा।'); en.value = em.value = ex.value = ec.value = ''; locUrl = ''; lb.textContent = T('📍 मेरी लोकेशन जोड़ें'); }
          else if (r === 'limit') er.textContent = T('बहुत ज़्यादा संदेश भेजे गए, थोड़ी देर बाद कोशिश करें।');
          else er.textContent = T('अभी नहीं भेजा जा सका। दोबारा कोशिश करें।');
        }, function () { eb.disabled = false; er.textContent = T('अभी नहीं भेजा जा सका। दोबारा कोशिश करें।'); });
      };
      [en, em, ec, ex, lb, eb, er].forEach(function (x) { ei.appendChild(x); }); es.appendChild(ei);
      if (opts.demo) { root.appendChild(es); } else {
        /* frozen enquiry: a fixed button + fixed bottom sheet, always in the same place */
        var ac2 = getComputedStyle(root).getPropertyValue('--ac') || '#12307f';
        var fab = el('button', '', EQF); fab.type = 'button';
        fab.style.cssText = 'position:fixed;right:14px;bottom:170px;z-index:9000;border:0;border-radius:999px;padding:13px 20px;font:600 15px/1 system-ui,sans-serif;color:#fff;background:' + (ac2.trim() || '#12307f') + ';box-shadow:0 6px 18px rgba(0,0,0,.3);cursor:pointer';
        var sh = el('div', ''); sh.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9001;display:none;max-height:85vh;overflow:auto;background:#fff;color:#14203d;border-radius:18px 18px 0 0;box-shadow:0 -8px 28px rgba(0,0,0,.35);padding:16px 16px 22px';
        var hd2 = el('div', ''); hd2.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px';
        var hb = el('b', '', EQH); hb.style.fontSize = '18px'; var cx = el('button', '', '✕'); cx.type = 'button'; cx.setAttribute('aria-label', 'close');
        cx.style.cssText = 'border:0;background:#eef1f7;color:#14203d;width:36px;height:36px;border-radius:50%;font-size:18px;cursor:pointer';
        hd2.appendChild(hb); hd2.appendChild(cx); sh.appendChild(hd2);
        var h2 = ei.querySelector('h2'), bar = ei.querySelector('.ws-bar'); if (h2) h2.remove(); if (bar) bar.remove();
        eb.style.cssText = 'display:block;width:100%;margin-top:10px;border:0;border-radius:12px;padding:14px;font:600 16px/1 system-ui,sans-serif;color:#fff;background:' + (ac2.trim() || '#12307f') + ';cursor:pointer';
        sh.appendChild(ei);
        var thw = null, drawTh = function () { };
        if (typeof opts.onThread === 'function') {
          thw = el('div', ''); thw.style.cssText = 'margin:0 0 12px'; sh.insertBefore(thw, ei);
          var acc = (ac2.trim() || '#12307f');
          drawTh = function (list) {
            thw.textContent = ''; var any = false;
            (list || []).forEach(function (en) {
              if (!en.msgs || !en.msgs.length) return;
              if (!any) { var h0 = el('b', '', T('💬 आपकी बातचीत')); h0.style.cssText = 'display:block;font-size:16px;margin-bottom:8px'; thw.appendChild(h0); }
              any = true;
              var bx = el('div', ''); bx.style.cssText = 'border:1px solid #dfe5f2;border-radius:12px;padding:10px;margin-bottom:10px;background:#f6f8fd';
              var q0 = el('div', '', T('आपका संदेश') + ': ' + en.message); q0.style.cssText = 'font-size:13px;opacity:.75;margin-bottom:6px'; bx.appendChild(q0);
              en.msgs.forEach(function (m) { var b = el('div', '', m.body); b.style.cssText = 'max-width:88%;width:fit-content;padding:7px 10px;border-radius:12px;margin:4px 0;font-size:14px;word-break:break-word;' + (m.owner ? 'background:#fff;border:1px solid #dfe5f2;margin-right:auto' : 'background:' + acc + ';color:#fff;margin-left:auto'); bx.appendChild(b); });
              var rr = el('div', ''); rr.style.cssText = 'display:flex;gap:6px;margin-top:6px';
              var ri = el('input', ''); ri.type = 'text'; ri.maxLength = 500; ri.placeholder = T('जवाब लिखें…'); ri.style.cssText = 'flex:1;min-width:0;padding:9px;border:1px solid #cfd6e6;border-radius:10px;font:inherit';
              var rbn = el('button', '', T('भेजें')); rbn.type = 'button'; rbn.style.cssText = 'flex:none;border:0;border-radius:10px;padding:9px 14px;font:600 14px system-ui,sans-serif;color:#fff;background:' + acc + ';cursor:pointer';
              rbn.onclick = function () { var v = ri.value.trim(); if (!v || typeof opts.onThreadReply !== 'function') return; rbn.disabled = true; Promise.resolve(opts.onThreadReply(en.id, v)).then(function () { rbn.disabled = false; ri.value = ''; return opts.onThread(); }).then(drawTh, function () { rbn.disabled = false; }); };
              rr.appendChild(ri); rr.appendChild(rbn); bx.appendChild(rr); thw.appendChild(bx);
            });
            if (any && !(fab.textContent || '').match(/💬/)) fab.textContent = EQF + ' · 💬';
          };
          try { Promise.resolve(opts.onThread()).then(drawTh, function () { }); } catch (e) { }
        }
        function openSh() { sh.style.display = 'block'; fab.style.display = 'none'; if (thw) { try { Promise.resolve(opts.onThread()).then(drawTh, function () { }); } catch (e) { } } }
        function closeSh() { sh.style.display = 'none'; fab.style.display = ''; }
        fab.onclick = openSh; cx.onclick = closeSh;
        root.appendChild(fab); root.appendChild(sh);
      }
    }
    root.appendChild(el('div', 'ws-foot', '© ' + new Date().getFullYear() + ' ' + ((NT ? f.name || f.business : f.business || f.name) || '')));
    if (typeof opts.onAct === 'function') root.addEventListener('click', function (ev) { var x = ev.target.closest ? ev.target.closest('[data-act]') : null; if (x) { try { opts.onAct(x.getAttribute('data-act')); } catch (e) { } } });
    var wan = s.anim || (['rich', 'soft', 'none'].indexOf(t.anim) >= 0 ? t.anim : 'rich');
    if (wan !== 'none' && !opts.demo && 'IntersectionObserver' in window) {
      root.className += ' ws-an';
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('ws-on'); io.unobserve(e.target); } }); }, { threshold: 0.12 });
      Array.prototype.forEach.call(root.querySelectorAll('.ws-sec .ws-in'), function (x) { x.classList.add('ws-rv'); io.observe(x); });
      Array.prototype.forEach.call(root.querySelectorAll('.ws-card,.sr-chip,.sr-qr'), function (x, i) { x.style.setProperty('--k', i % 6); });
      if (wan === 'rich') { var bl = el('div', 'ws-bl'); for (var n = 0; n < 6; n++) { var b = el('i', '', smo); b.style.cssText = 'left:' + (8 + n * 16) + '%;width:' + (30 + (n * 17) % 40) + 'px;height:' + (30 + (n * 17) % 40) + 'px;animation-delay:' + (-n * 1.6) + 's;animation-duration:' + (9 + n * 2) + 's'; bl.appendChild(b); } root.querySelector('.ws-hero').appendChild(bl); }
    }
    var sfx = FXLIST.indexOf(s.fx || t.fx) >= 0 ? (s.fx || t.fx) : ''; if (sfx && !(opts.demo && !opts.play)) { root.className += ' fx-' + sfx; fxOverlay(root, sfx); }
    wsPolish(root);
    mount.textContent = ''; mount.appendChild(root); autoFit(root); return root;
  }
  // premium line icons for the mini website (no emoji as icons, John 26 Dec)
  var WSP = {
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    tools: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
    nav: '<path d="m3 11 19-9-9 19-2-8z"/>',
    contact: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0M15 9h3M15 13h3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'
  };
  function WSVG(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (WSP[k] || '') + '</svg>'; }
  var WSE = { '\uD83D\uDCDE': 'phone', '\u260E': 'phone', '\u2709': 'mail', '\uD83D\uDCE7': 'mail', '\uD83D\uDCE9': 'mail', '\uD83C\uDF10': 'globe', '\uD83D\uDCCD': 'pin', '\uD83D\uDD58': 'clock', '\uD83C\uDFC6': 'trophy', '\uD83E\uDDF0': 'tools', '\uD83E\uDDED': 'nav', '\uD83D\uDCC7': 'contact', '\uD83D\uDDBC': 'image' };
  var WSRX = /^\s*(\uD83D\uDCDE|\u260E|\u2709|\uD83D\uDCE7|\uD83D\uDCE9|\uD83C\uDF10|\uD83D\uDCCD|\uD83D\uDD58|\uD83C\uDFC6|\uD83E\uDDF0|\uD83E\uDDED|\uD83D\uDCC7|\uD83D\uDDBC)\uFE0F?\s*/;
  function wsPolish(root) {
    try {
      Array.prototype.forEach.call(root.querySelectorAll('.ws-si,.ws-ct .ws-ic'), function (x) { var m = WSRX.exec(x.textContent || ''); if (m && !x.textContent.replace(m[0], '').trim()) x.innerHTML = WSVG(WSE[m[1]]); });
      Array.prototype.forEach.call(root.querySelectorAll('a,button'), function (x) { var t = x.firstChild; if (!t || t.nodeType !== 3) return; var m = WSRX.exec(t.nodeValue || ''); if (!m) return; t.nodeValue = t.nodeValue.slice(m[0].length); var sp = document.createElement('span'); sp.className = 'ws-ico'; sp.innerHTML = WSVG(WSE[m[1]]); x.insertBefore(sp, t); });
      // count-up numbers in the stats strip when it comes into view
      var nums = Array.prototype.filter.call(root.querySelectorAll('.ws-stat b'), function (b) { return /^\d{1,4}\+?$/.test((b.textContent || '').trim()); });
      if (nums.length && 'IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        nums.forEach(function (b) { var v = (b.textContent || '').trim(); b.setAttribute('data-n', v); b.textContent = '0' + (/\+$/.test(v) ? '+' : ''); });
        var cio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; cio.unobserve(e.target); var b = e.target, v = b.getAttribute('data-n'), n = parseInt(v, 10), pl = /\+$/.test(v) ? '+' : '', t0 = null; function st(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 1100), q = 1 - Math.pow(1 - k, 3); b.textContent = Math.round(n * q) + pl; if (k < 1) requestAnimationFrame(st); } requestAnimationFrame(st); }); }, { threshold: 0.4 });
        nums.forEach(function (b) { cio.observe(b); });
      }
    } catch (x) { }
  }
  CSS += '.ws-ssh{position:relative;overflow:hidden;min-height:min(78vh,560px);display:flex;flex-direction:column;justify-content:center;padding:3.2em 0 4.4em!important;color:#fff!important;background:#0d0f14!important;animation:none!important}' +
    '.ws-ssh .ws-in{position:relative;z-index:2;color:#fff!important}.ws-ssh .sr-mt{position:relative;z-index:2}.ws-ssh .ws-bl{z-index:1}.ws-ssh .ws-wave{z-index:2}' +
    '.ws-ss{position:absolute;inset:0;z-index:0}.ws-sl{position:absolute;inset:0;background-size:cover;background-position:center;opacity:0;transform:scale(1.1);transition:opacity 1.2s ease,transform 7s ease-out;will-change:opacity,transform}.ws-sl.on{opacity:1;transform:scale(1)}' +
    '.ws-slc0{background:radial-gradient(circle at 18% 22%,color-mix(in srgb,var(--ac) 75%,#fff),transparent 55%),linear-gradient(135deg,var(--ac),color-mix(in srgb,var(--ac) 30%,#000))}' +
    '.ws-slc1{background:radial-gradient(circle at 82% 28%,color-mix(in srgb,var(--ac) 70%,#fff),transparent 50%),linear-gradient(210deg,color-mix(in srgb,var(--ac) 45%,#000),var(--ac))}' +
    '.ws-slc2{background:radial-gradient(circle at 50% 95%,color-mix(in srgb,var(--ac) 75%,#fff),transparent 55%),linear-gradient(160deg,var(--ac),color-mix(in srgb,var(--ac) 22%,#000))}' +
    '.ws-ssov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.28),rgba(0,0,0,.34) 45%,rgba(0,0,0,.72))}' +
    '.ws-ssh .sr-nm{color:#fff!important;text-shadow:0 3px 18px rgba(0,0,0,.45);font-size:2.3em;letter-spacing:-.01em;line-height:1.15}.ws-ssh .ws-tag{color:#fff!important;opacity:.95;text-shadow:0 2px 10px rgba(0,0,0,.5)}' +
    '.ws-ssh .sr-lg{background:rgba(255,255,255,.94);padding:.35em .6em;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.25)}.ws-ssh .ph{border-color:#fff!important;box-shadow:0 8px 24px rgba(0,0,0,.3)}' +
    '.ws-sscap{display:inline-flex;align-items:center;margin:.1em auto 1em;padding:.4em 1em;border-radius:99px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-weight:700;font-size:.92em;max-width:92%;transition:opacity .38s,transform .38s}.ws-sscap.out{opacity:0!important;transform:translateY(6px)}' +
    '.ws-hpills{display:flex;flex-wrap:wrap;justify-content:center;gap:.6em;margin-top:.2em}' +
    '.ws-pill{display:inline-flex;align-items:center;gap:.45em;padding:.78em 1.3em;border-radius:99px;font:inherit;font-weight:800;font-size:.95em;line-height:1;text-decoration:none;cursor:pointer;border:1px solid rgba(255,255,255,.6);background:#fff;color:#111!important;box-shadow:0 10px 26px rgba(0,0,0,.28);transition:transform .15s,box-shadow .15s;-webkit-tap-highlight-color:transparent}' +
    '.ws-pill2{background:rgba(255,255,255,.14);color:#fff!important;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}.ws-pill svg{width:1.15em;height:1.15em;flex:none}.ws-pill:active{transform:scale(.95)}@media (hover:hover){.ws-pill:hover{transform:translateY(-2px);box-shadow:0 14px 30px rgba(0,0,0,.32)}}' +
    '.ws-ssd{position:absolute;left:0;right:0;bottom:2.9em;z-index:3;display:flex;justify-content:center;gap:.45em}.ws-ssd button{width:.55em;height:.55em;min-height:0;padding:0;margin:0;border:0;border-radius:99px;background:rgba(255,255,255,.5);cursor:pointer;transition:width .3s,background .3s}.ws-ssd button.on{width:1.7em;background:#fff}' +
    '.ws-shbd{position:fixed;inset:0;z-index:99990;background:rgba(10,12,20,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .25s}.ws-shbd.on{opacity:1}' +
    '.ws-sh{width:100%;max-width:520px;max-height:88vh;overflow:auto;box-sizing:border-box;background:#fff;color:#14203d;border-radius:22px 22px 0 0;padding:16px 16px 24px;box-shadow:0 -10px 30px rgba(0,0,0,.3);transform:translateY(100%);transition:transform .32s cubic-bezier(.2,.9,.3,1);font-family:var(--f,system-ui),system-ui,sans-serif;text-align:center}.ws-shbd.on .ws-sh{transform:none}' +
    '.ws-shh{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-size:1.1em}.ws-shx{border:0;background:#eef1f7;color:#14203d;width:36px;height:36px;min-height:0;padding:0;margin:0;border-radius:50%;font-size:17px;cursor:pointer}' +
    '.ws-ico{display:inline-flex;width:1.1em;height:1.1em;vertical-align:-.18em;margin-right:.4em;flex:none}.ws-ico svg{width:100%;height:100%}.ws-si svg,.ws-ct .ws-ic svg{width:1.5em;height:1.5em}.ws-si,.ws-ct .ws-ic{color:var(--ac)}' +
    '.sr-site .ws-on .ws-card:hover,.sr-site .ws-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(0,0,0,.14)}.ws-gal{overflow:hidden}.ws-gal .ws-gp{transition:transform .45s ease,box-shadow .3s}@media (hover:hover){.ws-gal .ws-gp:hover{transform:scale(1.04);box-shadow:0 12px 26px rgba(0,0,0,.25)}}' +
    '.ws-an .ws-sec .ws-bar{transform:scaleX(0);transition:transform .8s ease .25s}.ws-an .ws-on .ws-bar{transform:scaleX(1)}.sr-site a,.sr-site button{transition:transform .15s}.sr-site .ws-act a:active,.sr-site .sr-save:active{transform:scale(.96)}html{scroll-behavior:smooth}' +
    '@media (min-width:700px){.ws-ssh{min-height:480px}.ws-ssh .sr-nm{font-size:2.8em}}' +
    '@media (prefers-reduced-motion:reduce){.ws-sl{transition:opacity .01s!important;transform:none!important}.ws-sscap{transition:none}html{scroll-behavior:auto}}';
  CSS += '.sr[dir=rtl] .sr-row{text-align:right}.sr[dir=rtl] .sr-save,.sr[dir=rtl] .sr-act a{direction:rtl}' +
    '.sr-site{max-width:820px;margin:0 auto;min-height:100vh;text-align:center}.ws-in{padding:0 1.2em}' +
    '.ws-nav{display:flex;justify-content:space-between;align-items:center;padding:.8em 1.2em;background:var(--bg);border-bottom:1px solid var(--soft);position:sticky;top:0;z-index:3}' +
    '.ws-navbtn{background:var(--ac);color:var(--bg)!important;text-decoration:none;padding:.4em .9em;border-radius:2em;font-size:.85em;font-weight:600}' +
    '.ws-owner{display:flex;flex-direction:column;align-items:center;text-align:center}.ws-owner .ph{display:block;border-radius:50%;object-fit:cover;border:3px solid var(--ac);margin:0 auto .6em;max-width:150px;max-height:150px}.ws-owner .sr-nm{font-family:var(--nf);font-size:1.25em;font-weight:700}' +
    '.ws-hero{background:var(--ac);color:var(--bg);padding:2.2em 0 2.6em}.ws-hero .ph{border-radius:50%;object-fit:cover;border:4px solid var(--bg);margin:0 auto .7em}' +
    '.ws-hero .sr-nm{font-family:var(--nf);font-size:2em;font-weight:700}.ws-hero .sr-des{opacity:.85}.ws-hero .sr-lg{margin:0 auto .6em;object-fit:contain}' +
    '.ws-hero .sr-act{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}' +
    '.ws-hero .sr-act a,.ws-hero .sr-act button{width:auto;margin:0;background:var(--bg);color:var(--ac)!important}' +
    '.ws-hero .sr-act a.sr-call,.ws-cta .ws-act a.sr-call{flex:1 1 100%;max-width:none;width:100%;box-sizing:border-box;font-size:1.05em;padding:.85em 1em;white-space:nowrap}' +
    '.ws-nt-wk{max-width:620px;margin:0 auto;text-align:left;display:grid;gap:.55em}.ws-nt-wi{display:flex;gap:.75em;align-items:flex-start;padding:.75em .9em;border-radius:14px;background:var(--soft);animation:wsNtIn .5s ease both;animation-delay:calc(var(--n) * 70ms)}.ws-nt-ck{flex:none;width:1.45em;height:1.45em;border-radius:50%;background:var(--ac);position:relative;margin-top:.05em}.ws-nt-ck::after{content:"";position:absolute;left:.48em;top:.25em;width:.35em;height:.7em;border:solid #fff;border-width:0 .16em .16em 0;transform:rotate(45deg)}@keyframes wsNtIn{from{opacity:0;transform:translateY(10px)}}.ws-nt-sup{text-align:center}.ws-nt-btn{display:inline-block;margin-top:.6em;padding:.85em 1.6em!important;border-radius:999px!important}' +
    '.ws-sec{padding:1.1em 0;border-bottom:1px solid var(--soft)}.ws-sec h2{font-family:var(--nf);font-size:1.35em;margin-bottom:.7em;color:var(--ac)}' +
    '.ws-about{max-width:34em;margin:0 auto;white-space:pre-line}.ws-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11em,1fr));gap:.7em}' +
    '.ws-card{background:var(--soft);border-radius:12px;padding:.9em;font-weight:600}.ws-card small{display:block;opacity:.65;font-weight:400;margin-bottom:.2em}' +
    '.ws-card a{text-decoration:none;word-break:break-all}' +
    '.ws-hero .ws-act a,.ws-hero .ws-act button,.ws-cta .ws-act a{flex:1 1 9em;max-width:12em;display:flex;align-items:center;justify-content:center;gap:.3em;min-height:2.8em;padding:.5em 1em;border-radius:2em;font-weight:700;text-decoration:none;box-sizing:border-box}' +
    '.ws-tag{max-width:30em;margin:.4em auto 1em;opacity:.95;font-size:1.05em}' +
    '.ws-stats{display:flex;justify-content:center;flex-wrap:wrap;gap:.8em;padding:1.2em 1em;background:var(--soft)}.ws-stat{min-width:7em;text-align:center}.ws-stat b{display:block;font-size:1.5em;color:var(--ac);font-family:var(--nf)}.ws-stat small{opacity:.75}' +
    '.ws-sv b{display:block;color:var(--ac)}.ws-sd{font-weight:400;font-size:.88em;opacity:.8;margin-top:.3em;line-height:1.4}' +
    '.ws-hl .ws-card{text-align:left}.ws-ck{color:var(--ac);font-weight:700}' +
    '.ws-gal{display:grid;grid-template-columns:repeat(auto-fit,minmax(9em,1fr));gap:.6em}.ws-gal .ws-gp{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:12px;display:block}' +
    '.ws-map{width:100%;height:14em;border:0;border-radius:12px;margin:.8em 0}.ws-mapbtn{display:inline-block}' +
    '.ws-cta{background:var(--ac);color:var(--bg);padding:2em 0}.ws-cta h2{font-family:var(--nf);margin-bottom:.7em}.ws-cta .ws-act{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}.ws-cta .ws-act a{background:var(--bg);color:var(--ac)!important}' +
    '.sr-eq{display:block;width:100%;box-sizing:border-box;margin:.5em 0;padding:.8em;border:1px solid rgba(0,0,0,.2);border-radius:10px;font:inherit}.sr-eqm{font-size:.9em;margin-top:.5em;min-height:1.2em}.ws-foot{padding:1.2em;font-size:.8em;opacity:.65}' +
    '.ws-hero{padding-bottom:3.2em}.ws-wave{position:absolute;left:0;right:0;bottom:-1px;height:2.2em;line-height:0}.ws-wave svg{width:100%;height:100%;display:block}' +
    '.ws-bar{width:3.2em;height:4px;border-radius:4px;background:var(--ac);margin:-.3em auto 1em;opacity:.8}' +
    '.ws-ic{width:2.8em;height:2.8em;border-radius:50%;background:color-mix(in srgb,var(--ac) 16%,var(--bg));display:flex;align-items:center;justify-content:center;font-size:1.4em;margin:0 auto .5em}.ws-ic2{background:var(--ac);color:var(--bg);font-size:1.1em;font-weight:700}' +
    '.ws-sv{position:relative;text-align:center}.ws-no{position:absolute;top:.5em;right:.7em;font-style:normal;font-size:.75em;font-weight:700;color:var(--ac);opacity:.7}' +
    '.ws-hi{display:flex;align-items:center;gap:.7em;text-align:left}.ws-hi .ws-ic{margin:0;flex:none;font-size:1em}' +
    '.ws-ct .ws-ic{font-size:1.1em;margin-bottom:.3em}' +
    '.ws-grid:has(.ws-ct){grid-template-columns:1fr;gap:.45em}.ws-ct{display:grid!important;grid-template-columns:2.2em 1fr;column-gap:.7em;align-items:center;text-align:left;padding:.5em .8em!important}.ws-ct .ws-ic{grid-row:1/3;width:2.2em;height:2.2em;margin:0;font-size:.95em}.ws-ct small{margin:0!important;font-size:.72em}.ws-ct a,.ws-ct div:not(.ws-ic){font-size:.95em;word-break:break-all}' +
    '.sr-site .sr-act .sr-save{padding:.5em .9em;font-size:.9em;border-width:1.5px}.sr-site .sr-act{gap:.4em}.ws-owner .ph{max-width:96px!important;max-height:96px!important;margin-bottom:.4em!important}.ws-owner .sr-call{padding:.5em 1em!important;font-size:.9em!important;min-height:0!important}' +
    '.sr-vc.l-biz{padding:14px 12px 4px}.bz-wrap{display:flex;flex-direction:column;gap:12px}.bz{position:relative;aspect-ratio:1.75/1;border-radius:18px;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.22);text-align:left}' +
    '.bz-f{background:#f1f1f1;color:#111}.bz-top{position:absolute;left:0;right:0;top:0;height:43%;background:var(--ac);padding:6% 7% 0}.bz-nm{display:block;font-family:var(--nf);font-size:1.25em;line-height:1.15;max-width:58%}.bz-ds{font-size:.85em;opacity:.9;max-width:58%;margin-top:.1em}' +
    '.bz-ls{position:absolute;left:7%;top:49%;width:50%}.bz-r{display:flex;align-items:center;gap:.6em;font-size:.78em;line-height:1.25;margin:.38em 0;word-break:break-all;color:#111}.bz-r a{color:#111!important;text-decoration:none}.bz-dot{flex:none;width:.95em;height:.95em;border-radius:50%;background:var(--ac)}' +
    '.bz-c{overflow:hidden;position:absolute;right:5%;top:19%;width:38%;aspect-ratio:1;border-radius:50%;background:var(--ac);border:.32em solid #f1f1f1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:5%;box-sizing:border-box}' +
    '.bz-bn{font-weight:800;letter-spacing:.02em;font-size:.95em;text-transform:uppercase;line-height:1.1;word-break:break-word}.bz-tg{display:block;font-size:.55em;opacity:.85;margin-top:.3em;text-transform:uppercase;line-height:1.2}.bz-lg{max-width:80%;max-height:70%;object-fit:contain}' +
    '.bz-b{background:var(--ac)}.bz-bl{position:absolute;left:8%;top:50%;transform:translateY(-50%);width:42%}.bz-bn2{font-size:1.5em}.bz-ring{position:absolute;right:6%;top:50%;transform:translateY(-50%);width:44%;aspect-ratio:1;border-radius:50%;background:#f1f1f1;padding:6%;box-sizing:border-box}' +
    '.bz-in{width:100%;height:100%;border-radius:50%;background:var(--ac);overflow:hidden;display:flex;align-items:center;justify-content:center}.bz-ph{object-fit:cover;border-radius:50%}.bz-ini{font-size:2.6em;color:inherit}' +
    '.bzv-2 .bz-top{right:auto;bottom:0;width:41%;height:auto;padding:0;display:flex;flex-direction:column;justify-content:flex-end;padding:0 5% 9%}.bzv-2 .bz-nm,.bzv-2 .bz-ds{max-width:100%}.bzv-2 .bz-nm{font-size:1.05em}.bzv-2 .bz-c{right:auto;left:6%;top:7%;width:22%;padding:2%;border-color:rgba(255,255,255,.85)}.bzv-2 .bz-c .bz-bn{font-size:.62em}.bzv-2 .bz-c .bz-tg{display:none}.bzv-2 .bz-ls{left:46%;width:49%;top:50%;transform:translateY(-50%)}.bzv-2 .bz-bl{left:auto;right:7%;text-align:right}.bzv-2 .bz-ring{right:auto;left:6%}' +
    '.bzv-3 .bz-f,.bzv-3 .bz-b{background:#0f172a}.bzv-3 .bz-top{background:transparent;color:var(--ac)!important;height:auto;padding:7% 7% 0}.bzv-3 .bz-ds{color:#cbd5e1;opacity:1}.bzv-3 .bz-r,.bzv-3 .bz-r a{color:#e2e8f0!important}.bzv-3 .bz-c{background:transparent;border:.22em solid var(--ac);color:var(--ac)!important}.bzv-3 .bz-bn,.bzv-3 .bz-tg{color:var(--ac)}.bzv-3 .bz-b{color:var(--ac)!important}.bzv-3 .bz-ring{background:var(--ac)}.bzv-3 .bz-in{background:#0f172a;color:var(--ac)}' +
    '.bzv-4 .bz-top{height:58%;clip-path:polygon(0 0,100% 0,100% 55%,0 100%)}.bzv-4 .bz-ls{top:54%}.bzv-4 .bz-c{top:17%}' +
    '.bzv-5 .bz-top{background:#fff;color:#111!important;height:auto;padding:6% 7% 0}.bzv-5 .bz-nm{color:var(--ac)}.bzv-5 .bz-ds{color:#444}.bzv-5 .bz-ls{left:0;right:0;bottom:0;top:auto;width:auto;background:var(--ac);padding:3% 7% 2%;display:grid;grid-template-columns:1fr 1fr;column-gap:.8em;color:inherit}.bzv-5 .bz-f{background:#fff}.bzv-5 .bz-r,.bzv-5 .bz-r a{color:#fff!important;font-size:.7em}.bzv-5 .bz-dot{background:#fff}.bzv-5 .bz-c{top:7%;width:25%;right:6%;padding:2%}.bzv-5 .bz-c .bz-bn,.bzv-6 .bz-c .bz-bn{font-size:.55em}.bzv-5 .bz-c .bz-tg,.bzv-6 .bz-c .bz-tg{display:none}' +
    '.bzv-6 .bz-f{background:var(--ac)}.bzv-6 .bz-top{background:transparent;height:auto;padding:6% 7% 0}.bzv-6 .bz-ls{left:5%;right:5%;bottom:6%;top:auto;width:auto;background:#fff;border-radius:14px;padding:2% 5%;display:grid;grid-template-columns:1fr 1fr;column-gap:.6em}.bzv-6 .bz-r,.bzv-6 .bz-r a{font-size:.68em;color:#111!important}.bzv-6 .bz-c{top:6%;width:25%;padding:2%;right:6%;border-color:#fff;background:transparent}' +
    '.bzv-7{padding:0!important}.pf-hd{background:var(--ac);color:#10213f;text-align:center;padding:.5em 1em 2em;border-radius:0 0 50% 50%/0 0 1.8em 1.8em}.pf-lg{max-width:70%;max-height:2.2em;object-fit:contain}.pf-biz{font-family:var(--nf);font-weight:800;font-size:1.3em;line-height:1.1}.pf-tag{font-weight:600;font-size:.85em;margin-top:.15em}' +
    '.pf-id{text-align:center;margin-top:-1.7em;padding:0 1em}.pf-id.nop{margin-top:.7em}.pf-ph{width:4.6em!important;height:4.6em!important;border-radius:50%;object-fit:cover;border:3px solid var(--ac);background:var(--bg)}.pf-nm{font-family:var(--nf);font-weight:800;font-size:1.2em;margin-top:.1em;line-height:1.15}.pf-ds{opacity:.9}.pf-co{font-weight:700;margin-top:.15em}.pf-deal{margin-top:.15em;font-size:.85em;opacity:.9}' +
    '.pf-3{display:flex;gap:.4em;margin:.1em 0}.pf-3 a{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;background:var(--ac);color:#10213f!important;font-weight:800;border-radius:10px;padding:.5em .3em;text-decoration:none;font-size:.85em;white-space:nowrap}' +
    '.pf-save{width:100%;margin:.4em 0;background:transparent;border:2px solid var(--ac);color:var(--fg)!important;border-radius:10px;padding:.45em;font-size:.9em;font:inherit;font-weight:700}' +
    '.pf-tiles{display:flex;gap:.4em;margin:.4em 0}.pf-tile{flex:1;min-width:0;background:rgba(255,255,255,.07);border:1px solid var(--ac);border-radius:14px;color:var(--fg)!important;padding:.35em .2em;text-align:center;font:inherit;font-size:.78em;display:flex;flex-direction:column;align-items:center;gap:0;text-decoration:none;cursor:pointer}.pf-tile i{font-style:normal;font-size:1.3em}.pf-tile.on{background:var(--ac);color:#10213f!important}' +
    '.pf-panel{border:1px solid var(--ac);border-radius:14px;padding:.7em .9em;text-align:left;font-size:.92em}.pf-panel[hidden]{display:none}.pf-about{white-space:pre-line;margin:0}' +
    '.pf-soc{display:flex;justify-content:center;gap:.6em;margin:.3em 0}.pf-sc{width:1.9em;height:1.9em;border-radius:.5em;display:flex;align-items:center;justify-content:center;color:#fff!important;font-weight:800;text-decoration:none}' +
    '.pf-2{display:flex;gap:.5em;margin:.4em 0}.pf-q,.pf-chat{flex:1;width:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:10px;padding:.5em .3em;font-size:.88em;font-weight:800;text-decoration:none;border:2px solid var(--ac)}.pf-q{background:#fff;color:#10213f!important}.pf-chat{background:#1a73e8;color:#fff!important;border-color:#fff}' +
    '.pf-share{width:100%;background:linear-gradient(90deg,#f59a1a,#d4141c);color:#fff;border:0;border-radius:12px;padding:.6em;font:inherit;font-size:.92em;font-weight:800;cursor:pointer;margin:.2em 0 .3em}.pf-qf .sr-eq{display:block;width:100%;box-sizing:border-box;margin:.3em 0}.pf-qf[hidden]{display:none}.pf-sharep{margin:.3em 0}.pf-sharep[hidden]{display:none}@media print{.sr-site .ws-nav,.sr-site .sr-act,.sr-site .ws-cta,.sr-site iframe,.sr-site canvas,.sr-sharebox,button{display:none!important}.sr-site .ws-sec{break-inside:avoid}body *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}' +
    '.sr-vc.bzv-7 .bd,.sr-vc.l-biz.bzv-7 .bd.noph{margin-top:8px!important;padding-top:0!important}.pf-id{padding-bottom:0!important}.pf-id>:last-child{margin-bottom:0!important}' +
    '.bzv-7 .bd{margin-top:6px;padding-top:0;background:transparent}.bzv-7 .sr-act a{border-radius:12px}.pf-info{border:1px solid var(--ac);border-radius:16px;padding:.15em .8em;margin:.4em 0;text-align:left}.pf-ir{display:flex;gap:.6em;align-items:center;margin:.15em 0;font-size:.82em;word-break:break-all}.pf-ir a{color:inherit!important;text-decoration:none}.pf-fu{text-align:center;font-weight:700;margin-top:.5em;font-size:.9em}' +
    '.sr-vc.l-biz .bd{margin-top:8px;border-radius:0;background:transparent}.sr-vc.l-biz .bd.noph{margin-top:8px}' +
    '.ws-grid:has(.ws-sv){grid-template-columns:1fr;gap:.45em}.ws-sv{display:grid!important;grid-template-columns:2.2em 1fr;column-gap:.7em;align-items:center;text-align:left!important;padding:.55em 1.6em .55em .8em!important}.ws-sv .ws-ic{grid-row:1/3;width:2.2em;height:2.2em;margin:0;font-size:.95em}.ws-sv b{font-size:.98em}.ws-sv .ws-sd{margin-top:.1em;font-size:.82em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ws-sv .ws-no{top:.35em;right:.6em}.ws-sv.open .ws-sd{display:block;-webkit-line-clamp:unset;overflow:visible}' +
    '.ws-cta{padding:1.1em 0!important}.ws-cta h2{font-size:1.1em!important;margin-bottom:.5em!important}.ws-sec h2{font-size:1.15em!important;margin-bottom:.45em!important}.ws-bar{margin-bottom:.6em!important}' +
    '.ws-stats{gap:.6em;padding:1.4em .8em}.ws-stat{flex:1 1 7em;background:var(--bg);border-radius:16px;padding:.9em .5em;box-shadow:0 2px 10px rgba(0,0,0,.07)}.ws-si{display:block;font-style:normal;font-size:1.4em;margin-bottom:.1em}.ws-hrs{font-size:1em!important;font-family:var(--f)!important}' +
    '.ws-card{box-shadow:0 1px 6px rgba(0,0,0,.05)}' +
    '.ws-hero{position:relative;overflow:hidden}.ws-hero .ws-in{position:relative;z-index:1}' +
    '.ws-an .ws-hero{background-image:linear-gradient(120deg,var(--ac),color-mix(in srgb,var(--ac) 60%,#fff),var(--ac));background-size:300% 100%;animation:sraur 12s ease-in-out infinite}' +
    '.ws-an .ws-hero .ws-in>*{opacity:0;animation:srup .8s ease forwards}.ws-an .ws-hero .ws-in>*:nth-child(2){animation-delay:.15s}.ws-an .ws-hero .ws-in>*:nth-child(3){animation-delay:.3s}.ws-an .ws-hero .ws-in>*:nth-child(4){animation-delay:.45s}.ws-an .ws-hero .ws-in>*:nth-child(5){animation-delay:.6s}' +
    '.ws-an .ws-hero .ph{animation-name:srpop}.ws-an .ws-hero .sr-call{animation:srup .8s ease forwards,srpls 2s ease-out 1.4s infinite}' +
    '.ws-bl{position:absolute;inset:0;pointer-events:none}.ws-bl i{position:absolute;bottom:-60px;border-radius:50%;background:rgba(255,255,255,.14);animation:wsbl linear infinite}@keyframes wsbl{to{transform:translateY(-340px);opacity:0}}' +
    '.ws-rv{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .7s ease}.ws-rv.ws-on{opacity:1;transform:none}' +
    '.ws-an .ws-card,.ws-an .sr-chip{opacity:0;transform:scale(.92)}.ws-an .ws-on .ws-card,.ws-an .ws-on .sr-chip{opacity:1;transform:none;transition:opacity .5s ease,transform .5s ease,box-shadow .2s;transition-delay:calc(var(--k,0)*.08s)}' +
    '.ws-an .ws-card:hover{box-shadow:0 6px 16px rgba(0,0,0,.14);transform:translateY(-3px)}' +
    '.ws-an .ws-navbtn{animation:srpls 2s ease-out 1.5s infinite}' +
    '.sr-mt{display:flex;justify-content:space-around;align-items:center;font-size:1.25em;padding:.4em .5em;background:var(--soft);overflow:hidden}.sr-mt span{display:block}.sr-vc .sr-mt+.hd{margin-top:0}' +
    '.ws-hero .sr-mt{background:rgba(255,255,255,.18);margin:-2.2em 0 1.4em}.ws-bl i{display:flex;align-items:center;justify-content:center;background:none!important;font-style:normal;font-size:26px;width:auto!important;height:auto!important}' +
    '.sr-an .sr-mt span,.ws-an .sr-mt span{animation:srflt 3s ease-in-out infinite;animation-delay:calc(var(--n)*.25s)}' +
    '@media (prefers-reduced-motion:reduce){.ws-an .ws-hero,.ws-an .ws-hero .ws-in>*,.ws-rv,.ws-an .ws-card,.ws-an .sr-chip{animation:none!important;opacity:1!important;transform:none!important;transition:none!important}.ws-bl{display:none}}';

  function ensureAssets() {
    if (assetsDone) return; assetsDone = true;
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    var l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Hind:wght@400;500;600;700&family=Mukta:wght@400;600;700&family=Playfair+Display:wght@400;600;700&family=Poppins:wght@400;500;600;700&family=Tiro+Devanagari+Hindi&family=Yatra+One&display=swap';
    document.head.appendChild(l);
  }

  /* LiveCard stamp badge on profile photos and logos of visiting cards / mini websites. */
  (function () {
    var SEL = 'img.ph,img.pf-ph,img.bz-ph';
    function stamp(img) {
      if (img.__lcs || /\/dyname\/logo/.test(img.src) || !img.closest || !img.closest('.sr-vc,.sr-site')) return;
      img.__lcs = 1;
      var run = function () {
        var w = img.offsetWidth || parseFloat(img.style.width) || 0, h = img.offsetHeight || w;
        if (w < 40 || !img.parentNode) return;
        var cs = getComputedStyle(img), wr = document.createElement('span');
        wr.className = 'lc-stw';
        wr.style.cssText = 'position:relative;display:' + (cs.display === 'block' ? 'block;width:' + w + 'px;margin-left:auto;margin-right:auto' : 'inline-block') + ';line-height:0;vertical-align:' + (cs.verticalAlign || 'top') + ';margin-top:' + cs.marginTop + ';margin-bottom:' + cs.marginBottom + ';max-width:100%';
        if (cs.display !== 'block') wr.style.marginLeft = cs.marginLeft, wr.style.marginRight = cs.marginRight;
        img.style.margin = '0';
        img.parentNode.insertBefore(wr, img); wr.appendChild(img);
        var sz = Math.max(26, Math.min(56, Math.round(Math.min(w, h || w) * 0.36))), st = document.createElement('img');
        st.src = '/studio/livecard-stamp-t.png'; st.alt = ''; st.setAttribute('aria-hidden', 'true');
        st.style.cssText = 'position:absolute;right:-' + Math.round(sz * 0.12) + 'px;bottom:-' + Math.round(sz * 0.12) + 'px;width:' + sz + 'px;height:' + sz + 'px;pointer-events:none;border:0;margin:0;border-radius:0;background:none;box-shadow:none';
        wr.appendChild(st);
      };
      if (img.complete && img.offsetWidth) run(); else img.addEventListener('load', run, { once: true });
    }
    function scan(n) { if (n.nodeType !== 1) return; if (n.matches && n.matches(SEL)) stamp(n); var l = n.querySelectorAll ? n.querySelectorAll(SEL) : []; for (var i = 0; i < l.length; i++) stamp(l[i]); }
    function start() { scan(document.body); new MutationObserver(function (m) { m.forEach(function (r) { for (var i = 0; i < r.addedNodes.length; i++) scan(r.addedNodes[i]); }); }).observe(document.body, { childList: true, subtree: true }); }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  })();

  window.StudioRender = { autoLang: autoLang, saveVcard: saveVcard, FLIPTH: FLIPTH, ACFLIP: ACFLIP, customFront: customFront, mixHex: mixHex, lumHex: lumHex, uiKeys: uiKeys, shareInvite: shareInvite, fieldsFor: fieldsFor, presetsFor: presetsFor, OCCASIONS: OCCASIONS, INV_PRICE: INV_PRICE, render: render, site: site, CLANGS: CLANGS, normalize: normalize, invalid: invalid, title: title, isEmpty: isEmpty, V: V,
    FIELDS: FIELDS, DEF_HOURS: DEF_HOURS, IMAGES: IMAGES, FONTS: FONTS, SAMPLE: SAMPLE, EVENT_PRESETS: EVENT_PRESETS, MAX_EVENTS: MAX_EVENTS, MAX_SERVICES: MAX_SERVICES, MAX_HIGH: MAX_HIGH, svParts: svParts, BUCKET: BUCKET,
    payInfo: payInfo, payPanel: payPanel, paySheet: paySheet, payImage: payImage, payUri: payUri, payLink: payLink };
})();
