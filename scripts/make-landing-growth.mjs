// Growth SEO landing pages (Dec 2026). Writes public/dyname/<slug>/index.html for the pages below
// and adds them to public/dyname/sitemap.xml without removing existing URLs.
// Run: node scripts/make-landing-growth.mjs
// Each page has its own search intent; see docs/SEO-GROWTH-REPORT.md for the keyword map.
import fs from 'fs';
import { LOCAL, LOCAL_NAMES, LOCAL_MOCK, mkCard, city, biz } from './seo-local-data.mjs';
import { INDIA_CITIES, HEAD_PAGES, HEAD_NAMES, ORDER, MORE_TRADES, MORE_TRADE_NAMES, DESIGN_PAGES, DESIGN_NAMES } from './seo-india-data.mjs';
const ROOT = new URL('../public/dyname/', import.meta.url).pathname;
const O = 'https://livecard.in';
const DATE = new Date().toISOString().slice(0, 10);

const NAMES = {
  'digital-visiting-card': 'Digital Visiting Card', 'free-digital-business-card': 'Free Digital Business Card',
  'online-visiting-card': 'Online Visiting Card', 'digital-business-card-maker': 'Digital Business Card Maker',
  'personal-website': 'Personal Website', 'invitation-card-maker': 'Invitation Card Maker',
  'wedding-invitation-card': 'Wedding Invitation Card', 'digital-address-card': 'Digital Address Card',
  'car-call-qr': 'Car Call QR', 'free-greeting-card': 'Free Greeting Card', 'mini-website': 'Mini Website',
  'portfolio-page': 'Portfolio Page', 'digital-invitation': 'Digital Invitation', 'nfc-visiting-card': 'NFC Visiting Card',
  'greeting-cards': 'Greeting & Offer Cards', 'google-review-qr': 'Google Review QR', 'free-job-posting': 'Free Job Posting', 'how-it-works': 'How it works', 'plans': 'Plans', 'crm': 'Mini CRM & FollowUp',
  'digital-visiting-card-saharanpur': 'Digital Visiting Card in Saharanpur'
};

// demo mock (fake sample data only)
const MOCK = {
  card: `<div class="mk"><div class="mk-h"><div class="mk-av">RS</div><div><b>Ravi Sharma</b><small>Sharma Electricals · Saharanpur</small></div></div><div class="mk-b"><span>📞 Call</span><span>💬 WhatsApp</span><span>📍 Map</span><span>💾 Save</span></div><div class="mk-l">livecard.in/v/LC1234567</div></div>`,
  inv: `<div class="mk inv"><div class="mk-o">॥ श्री गणेशाय नमः ॥</div><b class="mk-n">Priya ♥ Aman</b><small>Wedding · Sun, 14 Feb · 7:00 PM</small><div class="mk-b"><span>📍 Venue</span><span>🔔 Remind me</span><span>🎁 Shagun</span></div><div class="mk-l">livecard.in/inv/LC1234567</div></div>`,
  addr: `<div class="mk"><div class="mk-h"><div class="mk-av">🏠</div><div><b>Meena Verma</b><small>House 12, Gali 4, Near Shiv Mandir</small></div></div><div class="mk-b"><span>📍 Open map</span><span>📋 Copy address</span><span>💬 WhatsApp</span></div><div class="mk-l">Saharanpur, Uttar Pradesh · 247001</div></div>`,
  greet: `<div class="mk gr"><div class="mk-e">🪔</div><b class="mk-n">दीपावली की हार्दिक शुभकामनाएँ</b><small>दीयों की रोशनी से आपका घर जगमगाए</small><div class="mk-l">— Sharma Electricals · 50% तक छूट</div></div>`,
  review: `<div class="mk" style="text-align:center"><b style="font:700 22px Arial;color:#4285f4">G<span style="color:#ea4335">o</span><span style="color:#fbbc05">o</span>g<span style="color:#34a853">l</span><span style="color:#ea4335">e</span></b><div style="color:#fbbc05;font-size:28px;letter-spacing:3px">★★★★★</div><small>Sharma Electricals · Liked our service?</small><div class="mk-b" style="justify-content:center"><span style="background:#1a73e8;color:#fff;border-color:#1a73e8">⭐ Write a Google review</span></div><div class="mk-l">+ printable QR poster for your counter</div></div>`,
  job: `<div class="mk"><div class="mk-h"><div class="mk-av" style="background:#0f766e">💼</div><div><b>Counter Salesman</b><small>Sharma Electricals · Saharanpur</small></div></div><div class="mk-b"><span>Full-time</span><span>₹10,000–14,000</span><span>Fresher OK</span></div><div class="mk-b"><span style="background:#0f766e;color:#fff;border-color:#0f766e">Apply with my card</span></div><div class="mk-l">livecard.in/studio/jobs</div></div>`,
  site: `<div class="mk"><div class="mk-h"><div class="mk-av">AK</div><div><b>Dr. Anjali Kapoor</b><small>Physiotherapist · 8 years</small></div></div><div class="mk-s">About · Services · Gallery · Timings · Contact</div><div class="mk-b"><span>📅 Book</span><span>💬 WhatsApp</span><span>📍 Clinic</span></div><div class="mk-l">livecard.in/v/LC1234567</div></div>`
};

const S = [
{slug:'digital-visiting-card', go:'visiting', mock:'card',
 mockHtml: mkCard('🦷', 'Dr. Neha Agarwal', 'Dental Clinic · Dehradun', 'dr-neha-agarwal'),
 title:'Digital Visiting Card – Meaning, How It Works & Examples | LiveCard.in',
 desc:'What a digital visiting card is, how it works and how it compares with a paper card: one link and QR with call, WhatsApp, map and save-contact buttons. डिजिटल विज़िटिंग कार्ड क्या है।',
 h1:'Digital Visiting Card: Meaning, How It Works and Examples',
 lead:'A digital visiting card is your visiting card on a link. Instead of a printed card that ends up in a drawer, people get one link or QR code that opens your name, work, phone, WhatsApp, address and map on their phone, and saves your number in one tap.',
 hi:'छपे कार्ड की जगह एक लाइव लिंक: नाम, फ़ोन, WhatsApp, पता और काम सब एक जगह। नंबर या पता बदले तो कार्ड दोबारा छपवाने की ज़रूरत नहीं।',
 secTitle:'How a digital visiting card works',
 sec:`<ol><li><b>You fill your details once:</b> name, business, phone, WhatsApp, address, photos and services.</li><li><b>You get a link and a QR code:</b> for example livecard.in/v/LC1234567.</li><li><b>The other person opens it on their phone:</b> from WhatsApp, a scan of the QR, or an NFC tap. No app is needed.</li><li><b>They act in one tap:</b> call you, send a WhatsApp message, open the map or save your number.</li></ol>
<p>When your number, address or offer changes, you edit the card once and everyone who has the link sees the new details. A paper card cannot do that.</p>
<p><b>Examples by profession:</b> <a href="/dyname/digital-visiting-card-for-doctors/">doctors and clinics</a> · <a href="/dyname/digital-visiting-card-for-shops/">shops</a> · <a href="/dyname/digital-visiting-card-for-property-dealers/">property dealers</a> · <a href="/dyname/digital-visiting-card-for-insurance-agents/">insurance agents</a> · <a href="/dyname/digital-visiting-card-for-coaching-institutes/">coaching institutes</a></p>
<p lang="hi">हिंदी में पढ़ें: <a href="/dyname/blog/digital-visiting-card-kya-hai/">डिजिटल विज़िटिंग कार्ड क्या है?</a></p>`,
 feats:['Your own short link, for example livecard.in/v/LC1234567','Call, WhatsApp, email and Google Maps buttons','QR code you can download and print on shop boards, bills and packaging','Add products, services, photos, social links and a gallery','Change details any time: the same link always shows the latest card','Save to phone contacts in one tap','Works on every phone, no app needed to view'],
 steps:['Sign up with your mobile number','Pick a design and fill in your details','Publish and share the link or QR'],
 faq:[['What is a digital visiting card?','It is a visiting card that lives on a web link instead of paper. It opens in any phone browser and has buttons to call, WhatsApp, email, open the map and save the contact.'],['Do people need to install an app to see my card?','No. The card opens in any phone browser from a link, QR code or NFC tap.'],['Can I change my details after publishing?','Yes. Edit the card any time and the same link and QR show the updated details immediately.'],['Can I print the QR code?','Yes. Open My card, tap the QR button, then download or print it.'],['Does a digital card replace printed cards completely?','Many people keep a few printed cards and put the QR code on them. The printed card then opens your live digital card, so the details are never out of date.']],
 rel:['google-review-qr','digital-business-card-maker','online-visiting-card','free-digital-business-card','mini-website','nfc-visiting-card','corporate-visiting-cards','how-it-works']},

{slug:'free-digital-business-card', go:'visiting', mock:'card',
 mockHtml: mkCard('PM', 'Priya Malhotra', 'Interior Designer · Chandigarh', 'priya-malhotra', ['📞 Call', '💬 WhatsApp', '🖼️ Work', '💾 Save']),
 title:'Free Digital Business Card – No Charges, No Printing | LiveCard.in',
 desc:'Free digital business card for freelancers, professionals and small businesses in India: your own link and QR, ₹0 to make and share, no credit card needed. फ़्री डिजिटल बिज़नेस कार्ड बनाएँ।',
 h1:'Free Digital Business Card: ₹0 to Make, Share and Update',
 lead:'You do not need to pay a designer or a printer to get a professional business card. LiveCard gives you a live digital business card with its own link and QR code, built from your phone in about two minutes.',
 hi:'बिना किसी ख़र्च के अपना डिजिटल बिज़नेस कार्ड बनाइए। अपना लिंक और QR मिलेगा, जिसे WhatsApp, इंस्टाग्राम या दुकान के बोर्ड पर लगा सकते हैं।',
 secTitle:'What is free, exactly?',
 sec:`<p>Creating your card, publishing it on your own link, getting the QR code and sharing it are free. Visitors never pay or sign up to open your card. During the current launch offer every LiveCard feature is free; the <a href="/dyname/plans/">Plans page</a> always shows what is included today.</p>
<table><tr><th></th><th>Printed cards</th><th>LiveCard free card</th></tr>
<tr><td>Cost to update a phone number</td><td>Reprint the full box</td><td>Edit once, ₹0</td></tr>
<tr><td>Reach</td><td>Only people you meet</td><td>Anyone you send a link to</td></tr>
<tr><td>Buttons</td><td>None</td><td>Call, WhatsApp, Map, Save contact</td></tr>
<tr><td>Know who looked</td><td>No</td><td>View counts in insights</td></tr></table>`,
 feats:['Your own link such as livecard.in/v/LC1234567','Downloadable QR code for print','Call, WhatsApp, email, map and save-contact buttons','Logo or photo, tagline, services and social links','Works in Hindi and English','Edit any time, the link never changes'],
 steps:['Tap “Create Free Card” and sign in with your mobile number','Pick a design; your details are pre-filled where possible','Publish and send the link on WhatsApp'],
 faq:[['Is it really free?','Yes. Making, publishing and sharing your card is free, and people who open it never pay. Optional extras are listed on the Plans page.'],['Is there a watermark or ads on my card?','Your card carries a small LiveCard stamp. There are no third-party ads on your card.'],['Do I need a credit card to sign up?','No. Sign-up needs only your mobile number.'],['Can I make more than one card?','Yes. You can make separate cards, for example one for your shop and one for personal use.'],['Is my phone number shown publicly?','Only the details you add to your card are shown. You choose what to publish.']],
 rel:['digital-business-card-maker','online-visiting-card','digital-visiting-card','plans']},

{slug:'online-visiting-card', go:'visiting', mock:'card',
 mockHtml: mkCard('AM', 'CA Arjun Mehta', 'Chartered Accountant · Hazratganj, Lucknow', 'ca-arjun-mehta', ['📞 Call', '💬 WhatsApp', '📧 Email', '💾 Save']),
 title:'Online Visiting Card – Share on WhatsApp, Instagram & Google | LiveCard.in',
 desc:'An online visiting card lives on a link: put it in WhatsApp chats, your Instagram bio, email signature and Google Business Profile at the same time. ऑनलाइन विज़िटिंग कार्ड शेयर करें।',
 h1:'Online Visiting Card: One Link for WhatsApp, Instagram, Email and Google',
 lead:'A visiting card is only useful when people have it at the moment they need you. An online visiting card lives on a link, so it can sit in WhatsApp chats, your Instagram bio, your email signature and your Google Business profile at the same time.',
 hi:'ऑनलाइन विज़िटिंग कार्ड एक लिंक पर रहता है। ग्राहक कभी भी WhatsApp चैट से खोलकर सीधे कॉल या मैसेज कर सकता है, कार्ड खोने का डर नहीं।',
 secTitle:'Where to put your online visiting card',
 sec:`<ul class="f"><li><b>WhatsApp:</b> send it after every enquiry, or set it as your WhatsApp Business link.</li><li><b>Instagram and Facebook bio:</b> one link with all your contact options.</li><li><b>Email signature:</b> add “View my card” with your LiveCard link.</li><li><b>Google Business Profile:</b> use it as your website link if you do not have a site.</li><li><b>Shop counter, bills and delivery bags:</b> print the QR code.</li><li><b>Events and exhibitions:</b> show the QR on your phone; visitors scan and save.</li></ul>`,
 feats:['Opens in any browser, no app install for the viewer','Rich preview with your photo when shared on WhatsApp','Save-to-contacts button for one-tap saving','QR code for offline places','View count so you know your card is being opened','Hindi and English text on the same card'],
 steps:['Create your card in the Studio','Publish to get your link and QR','Paste the link in WhatsApp, bio and signature'],
 faq:[['How is an online visiting card different from a PDF card?','A PDF is a file that goes out of date. An online card is a live page: when you change a detail, everyone with the link sees the new version.'],['Will it look good on WhatsApp?','Yes. The link shows a preview with your name and image before it is opened.'],['Can people save my number from it?','Yes. The Save button adds your details to their phone contacts.'],['Does it work without the LiveCard app?','Yes. Viewers only need a browser. The app is optional and only for card owners.'],['How do I add the card to my Instagram bio?','Copy your LiveCard link from My card and paste it in the Website field of your Instagram profile.']],
 rel:['free-digital-business-card','digital-visiting-card','nfc-visiting-card','personal-website']},

{slug:'digital-business-card-maker', go:'visiting', mock:'card',
 title:'Digital Business Card Maker – Templates, QR & Link | LiveCard.in',
 desc:'Design a digital business card online with ready templates, colours, Hindi fonts, logo, QR code and contact buttons. Business card maker on your phone. बिज़नेस कार्ड मेकर।',
 h1:'Digital Business Card Maker on your phone',
 lead:'LiveCard Studio is a card maker built for phones. Choose a template, fill a short form and the card is designed for you, with the right spacing, contact buttons and QR code, ready to publish.',
 hi:'टेम्पलेट चुनिए, नाम-नंबर भरिए, और कार्ड तैयार। रंग, फ़ॉन्ट, लोगो और फ़ोटो अपने हिसाब से बदल सकते हैं।',
 secTitle:'What you can customise',
 sec:`<table><tr><th>Part</th><th>Options</th></tr>
<tr><td>Design</td><td>Ready templates, colours, light or dark styles</td></tr>
<tr><td>Text</td><td>Name, business, designation, tagline, about; Hindi and English fonts</td></tr>
<tr><td>Images</td><td>Logo, profile photo, gallery</td></tr>
<tr><td>Buttons</td><td>Call, WhatsApp, email, website, map, social profiles</td></tr>
<tr><td>Business details</td><td>Services or products, timings, address</td></tr>
<tr><td>Output</td><td>Live link, QR code, card image, printable NFC card on request</td></tr></table>`,
 feats:['Live preview while you edit','Templates for shops, professionals and companies','Upload logo and photos from your gallery','Automatic QR code for every card','Duplicate a card to make a variant','Publish and unpublish any time'],
 steps:['Open the maker and choose a template','Fill in details and switch colours or fonts','Publish, then download the QR or share the link'],
 faq:[['Do I need design skills?','No. Templates handle the layout; you only fill in your details.'],['Can I change the template later?','Yes. Switch templates without retyping your details.'],['Can I print the card?','You can download the QR for printing. Printed NFC cards can be ordered separately.'],['Does the maker work on a computer?','Yes. It works in any modern browser on phone or computer.']],
 rel:['free-digital-business-card','online-visiting-card','nfc-visiting-card','how-it-works']},

{slug:'personal-website', go:'visiting', mock:'site', demo:'/studio/sample/',
 title:'Personal Website in Minutes – Your Own Link, No Coding | LiveCard.in',
 desc:'Make a personal website for yourself: about, services, gallery, timings and contact on one link. For doctors, teachers, consultants and creators. पर्सनल वेबसाइट बनाएँ।',
 h1:'Personal Website for professionals, ready in minutes',
 lead:'Doctors, tutors, lawyers, consultants, artists and creators are often searched by name. A personal website gives that search a clear answer: who you are, what you offer, when you are available and how to reach you.',
 hi:'अपने नाम की एक वेबसाइट: परिचय, सेवाएँ, फ़ोटो, समय और संपर्क एक लिंक पर। कोडिंग या होस्टिंग की कोई झंझट नहीं।',
 secTitle:'Who uses a personal website',
 sec:`<ul class="f"><li><b>Doctors and clinics:</b> qualifications, clinic timings, location and appointment contact.</li><li><b>Teachers and tutors:</b> subjects, batches, fees enquiry and results gallery.</li><li><b>Consultants, CAs and lawyers:</b> services, experience and a professional contact page.</li><li><b>Artists, photographers and creators:</b> work samples and social links.</li><li><b>Job seekers:</b> use the <a href="/dyname/portfolio-page/">Portfolio Page</a> for a résumé-style profile.</li></ul>
<p>Need a site for a shop with products? See the <a href="/dyname/mini-website/">Mini Website</a>.</p>`,
 feats:['About, services, gallery, timings and contact sections','Call, WhatsApp and map buttons','Your own LiveCard link and QR; own domain supported on the website plan','Fast on mobile data','Edit from your phone','Search engines can read your public page'],
 steps:['Create your card in the Studio','Add the website sections you need','Publish and share your website link'],
 faq:[['Do I need to buy hosting?','No. Your website is hosted by LiveCard on your own link.'],['Can I use my own domain like mynamedoctor.com?','Yes, your own domain is supported on the website plan.'],['How is this different from a Mini Website?','The Personal Website is centred on you as a professional. The Mini Website is centred on a shop or business with products and offers.'],['Will it appear on Google?','It is a public page with your name, so Google can index it. Ranking depends on searches for your name and field.']],
 rel:['mini-website','portfolio-page','online-visiting-card','digital-business-card-maker']},

{slug:'invitation-card-maker', go:'invitation', mock:'inv',
 title:'Invitation Card Maker Online – 10 Occasions, Hindi Fonts | LiveCard.in',
 desc:'Online invitation card maker for wedding, birthday, griha pravesh, puja, opening and more. Templates, animations, map, reminder and WhatsApp sharing. निमंत्रण कार्ड मेकर।',
 h1:'Invitation Card Maker for every function',
 lead:'Make an invitation for any occasion on your phone. Pick the occasion, and LiveCard fills suggested programmes, wording and layout for it; you change names, dates and venue and send it as a link.',
 hi:'शादी, जन्मदिन, गृह प्रवेश, पूजा, उद्घाटन जैसे हर मौक़े का निमंत्रण कार्ड। सुझाए गए कार्यक्रम और संदेश पहले से तैयार, बस नाम-तारीख़ बदलिए।',
 secTitle:'Occasions you can make',
 sec:`<div class="chips"><span>Wedding</span><span>Engagement / Roka</span><span>Birthday</span><span>Anniversary</span><span>Griha Pravesh</span><span>Baby / Naamkaran / Mundan</span><span>Puja / Jagran / Katha</span><span>Opening</span><span>Terahvi / Prayer meet</span><span>Party / other</span></div>
<p>Each occasion has its own fields and programme suggestions, so a birthday card does not ask for bride and groom names and a puja card gets the right greeting line.</p>`,
 feats:['Ready templates with Hindi and English fonts','12 animation effects such as curtain, sparkle, lotus and gold','Several programmes with their own date, time and venue','Google Maps button for the venue','Calendar reminder button for guests','See how many people opened it'],
 steps:['Choose the occasion and a template','Fill names, programmes, venue and photos','Publish and send on WhatsApp'],
 faq:[['Which occasions are supported?','Wedding, engagement, birthday, anniversary, griha pravesh, baby ceremonies, puja, opening, prayer meets and parties.'],['Can I write the invitation in Hindi?','Yes. Hindi fonts are included and you can mix Hindi and English.'],['Can guests get a reminder?','Yes. The reminder button adds the function to their phone calendar.'],['Can I change the time after sending?','Yes. Edit the card and the same link shows the new details.']],
 rel:['wedding-invitation-card','digital-invitation','free-greeting-card','how-it-works']},

{slug:'wedding-invitation-card', go:'invitation', mock:'inv',
 title:'Wedding Invitation Card Online – Haldi, Mehndi, Shagun | LiveCard.in',
 desc:'Digital wedding invitation card with all functions (haldi, mehndi, sangeet, shaadi, reception), venue map, calendar reminders and shagun by UPI. शादी का ऑनलाइन कार्ड।',
 h1:'Wedding Invitation Card with every function in one link',
 lead:'An Indian wedding is many events, not one. LiveCard puts haldi, mehndi, sangeet, the wedding and the reception in one invitation, each with its own date, time and venue, so guests never mix them up.',
 hi:'हल्दी, मेहंदी, संगीत, शादी और रिसेप्शन, सारे कार्यक्रम एक ही कार्ड में अपनी-अपनी तारीख़ और जगह के साथ। मेहमान शगुन भी UPI से भेज सकते हैं।',
 secTitle:'Made for Indian weddings',
 sec:`<ul class="f"><li><b>Top line:</b> “॥ श्री गणेशाय नमः ॥” or your family’s blessing line.</li><li><b>Families:</b> bride, groom and parents’ names, plus “विनीत” and “दर्शनाभिलाषी” lines.</li><li><b>Programmes:</b> suggestions like Mahila Sangeet, Baraat Aagman, Preetibhoj and Vidaai.</li><li><b>Shagun:</b> add your UPI ID and guests see a “Send Shagun” button; leave it blank and the button is hidden.</li><li><b>Contact privacy:</b> show a contact’s name with or without the number.</li><li><b>After the wedding:</b> the card turns into a thank-you greeting automatically.</li></ul>`,
 feats:['Couple photo and separate bride and groom photos','Venue map and “open route” button','Calendar reminders for each function','Guests can save the invitation in their LiveCard','View count to see how many guests opened it','Proper WhatsApp preview with names and photo'],
 steps:['Choose Wedding and a template','Add families, functions, venue and photos','Publish and send the link to every guest'],
 faq:[['Can I add haldi, mehndi and reception separately?','Yes. Add as many functions as you need, each with its own date, time and place.'],['How does shagun work?','If you enter a UPI ID, guests see a Send Shagun button that opens their UPI app. Money goes directly to your UPI account.'],['Can I hide phone numbers?','Yes. For each contact you can show only the name.'],['What happens after the wedding date?','The card shows a thank-you message with the couple’s names instead of the event details.'],['Can I still print cards?','Yes. Many families print a few cards and send the digital one to everyone else.']],
 rel:['invitation-card-maker','digital-invitation','free-greeting-card','digital-address-card']},

{slug:'digital-address-card', go:'address', mock:'addr',
 title:'Digital Address Card – Send Home Address with Map Pin | LiveCard.in',
 desc:'Send your full address, landmark, PIN and Google Maps location as one neat card. For guests, couriers and deliveries. पता कार्ड बनाएँ और WhatsApp पर भेजें।',
 h1:'Digital Address Card: your address, landmark and map in one tap',
 lead:'“Where exactly is your house?” Every guest, courier and delivery person asks it. A digital address card sends your full address, landmark, PIN code, phone and exact map location in one neat message.',
 hi:'घर या ऑफ़िस का पूरा पता, लैंडमार्क, पिन कोड और गूगल मैप लोकेशन एक कार्ड में। मेहमान या कूरियर वाले को बार-बार रास्ता समझाने की ज़रूरत नहीं।',
 secTitle:'When it helps',
 sec:`<ul class="f"><li><b>Wedding and function guests</b> coming from out of town.</li><li><b>Couriers and online orders</b> where the written address is hard to find.</li><li><b>New home or shifted office:</b> send the new address to everyone once.</li><li><b>Villages and new colonies</b> where the landmark matters more than the street name.</li></ul>
<p>The card has a button that opens the pin in Google Maps, and the address can be copied in one tap to paste into any delivery app.</p>`,
 feats:['Name, company, full address, landmark, city, state and PIN','Exact Google Maps location from your phone','Copy address and open-map buttons','Send as a WhatsApp message or card','Home and office addresses','No app needed for the receiver'],
 steps:['Open Address Card and fill the address form','Tap the location button to attach your map pin','Send it on WhatsApp'],
 faq:[['Does the map pin need GPS?','Use the location button while at the address, or paste a Google Maps link.'],['Is my address public?','It is shared only with people you send it to. It is not listed in the business directory.'],['Can I keep two addresses?','Yes, for example home and office.'],['Will a delivery person understand it?','Yes. It shows a clean written address plus a map button, which works in any maps app.']],
 rel:['wedding-invitation-card','car-call-qr','online-visiting-card','free-digital-business-card']},

{slug:'free-greeting-card', go:'greeting', mock:'greet',
 title:'Free Greeting Card Maker – Diwali, Holi, Eid, Birthday | LiveCard.in',
 desc:'Make free festival and occasion greeting cards with your name or shop, then share on WhatsApp. Diwali, Holi, Eid, Raksha Bandhan, birthday, new year and offers. फ़्री ग्रीटिंग कार्ड।',
 h1:'Free Greeting Cards with your name, for every festival',
 lead:'Festival greetings are the easiest way for a shop or a professional to stay in touch with customers. LiveCard makes a greeting card with ready wishes, colours and your name or shop at the bottom, free to create and share.',
 hi:'दीपावली, होली, ईद, राखी, नवरात्रि, जन्मदिन, नववर्ष… तैयार शुभकामना संदेश, रंग और नीचे आपका नाम या दुकान। ग्राहकों को WhatsApp पर भेजिए।',
 secTitle:'Occasions and uses',
 sec:`<div class="chips"><span>Diwali</span><span>Holi</span><span>Eid</span><span>Raksha Bandhan</span><span>Navratri</span><span>Dussehra</span><span>Ganesh Chaturthi</span><span>New Year</span><span>Birthday</span><span>Anniversary</span><span>Good morning</span><span>Thank you</span><span>Any occasion</span></div>
<p><b>For shops:</b> add an offer line like “Up to 50% off till 30 November” so every greeting also brings customers. <b>For individuals:</b> send a personal wish to family with your name.</p>`,
 feats:['Ready messages in Hindi for each festival','Several colour themes per occasion','Your name, shop and mobile at the bottom','Optional offer and validity line','Share as image or link on WhatsApp','Free to create and share'],
 steps:['Choose the occasion','Pick a message and colour, add your name or offer','Share on WhatsApp or download'],
 faq:[['Is the greeting card free?','Yes. Creating and sharing greeting cards is free.'],['Can I add my shop offer?','Yes. Add an offer and a validity date; it appears in large text.'],['Can I write my own message?','Yes. Choose a ready message or type your own.'],['Can I send it to many customers?','Yes. Share the same greeting to as many WhatsApp chats or groups as you like.']],
 rel:['greeting-cards','invitation-card-maker','free-digital-business-card','online-visiting-card']},{slug:'free-job-posting', go:'', cta:'/studio/jobs/?tab=post', ctaText:'Post a Free Job', mock:'job',
 title:'Free Job Posting for Shops & Small Businesses – Hire Locally | LiveCard',
 desc:'Post a job free and hire local staff: salesman, accountant, driver, receptionist. Job seekers apply with their LiveCard profile in one tap. फ़्री में नौकरी पोस्ट करें, लोकल स्टाफ़ पाएँ।',
 h1:'Free Job Posting: hire local staff in a few taps',
 lead:'Small shops and businesses usually hire through word of mouth, which is slow and reaches only a few people. LiveCard Jobs lets you post a vacancy free, share it on WhatsApp groups, and receive applications from people who come with their own profile and contact card.',
 hi:'दुकान या बिज़नेस के लिए स्टाफ़ चाहिए? फ़्री में नौकरी पोस्ट कीजिए, WhatsApp ग्रुप में शेयर कीजिए, और आवेदन सीधे आपके फ़ोन पर पाइए। नौकरी ढूँढने वाले भी अपनी प्रोफ़ाइल बनाकर एक टैप में आवेदन करें।',
 secTitle:'For businesses and for job seekers',
 sec:`<table><tr><th>If you are hiring</th><th>If you need a job</th></tr>
<tr><td>Post the role, salary, timings and city in a minute</td><td>Make a job profile: work you do, city, experience, skills</td></tr>
<tr><td>Share the job link in WhatsApp groups</td><td>Search jobs by work and city and apply in one tap</td></tr>
<tr><td>Get a notification for every application, shortlist or reject</td><td>Get notified when a business sends you a job offer</td></tr>
<tr><td>Browse people who are open to work and send them an offer</td><td>Attach your <a href="/dyname/portfolio-page/">portfolio card</a> so employers see your details</td></tr></table>
<p>Phone numbers are not listed publicly in the job board. Employers and candidates reach each other through the contact card each one chooses to share.</p>`,
 feats:['Free job posts, open for 30 days and renewable','Full-time, part-time, internship, contract and work-from-home','Salary range, experience and skills on every post','Applications with the candidate’s profile and card','Talent list of people open to work, with one-tap job offers','Push notifications for applications and offers'],
 steps:['Open LiveCard Jobs and sign in with your email','Post a job, or create your job profile if you are looking for work','Share the job link on WhatsApp and respond to applications'],
 faq:[['Is posting a job free?','Yes. Posting jobs, applying and sending offers are free.'],['Who can see my job post?','Anyone who opens LiveCard Jobs can see open jobs. You can close a post at any time.'],['How do candidates contact me?','Applications arrive in your Jobs tab with the candidate’s profile and card. You decide whom to call.'],['Can I find candidates without posting a job?','Yes. The Talent tab lists people who are open to work; you can send any of them a job offer.'],['Is my phone number shown to everyone?','No. Job posts do not show phone numbers. Only the card you choose to attach is visible.']],
 rel:['portfolio-page','personal-website','free-digital-business-card','online-visiting-card']},
{slug:'google-review-qr', go:'', cta:'/studio/review-qr/', ctaText:'Make Free Review QR', mock:'review',
 title:'Google Review QR Code & Link for Your Shop – Free | LiveCard.in',
 desc:'Get more Google reviews: free printable Google Review QR poster for your counter, a review button on your digital card and one-tap WhatsApp review requests. गूगल रिव्यू QR।',
 h1:'Google Review QR Code and review button for your business',
 lead:'Most happy customers never leave a review because nobody asks at the right moment, and finding the review box on Google takes too many taps. LiveCard turns your Google review link into a counter QR poster, a button on your digital card and a ready WhatsApp message, so asking takes one second.',
 hi:'ग्राहक ख़ुश हो तब तुरंत रिव्यू माँगिए: काउंटर पर QR पोस्टर, आपके डिजिटल कार्ड पर "Google पर रिव्यू दें" बटन, और WhatsApp पर एक टैप में रिव्यू लिंक। सब फ़्री।',
 secTitle:'Three ways to ask for reviews',
 sec:`<table><tr><th>Where</th><th>How it works</th></tr>
<tr><td>At the counter</td><td>Print the A5 QR poster. Customers scan with the phone camera and the Google review box opens directly.</td></tr>
<tr><td>On your digital card</td><td>Your LiveCard shows a “Write a Google review” button to everyone who opens it.</td></tr>
<tr><td>After the sale</td><td>From the Lite CRM, tap “Ask for review” on a customer to send a polite WhatsApp message with your link.</td></tr></table>
<p><b>Play fair:</b> ask every customer, not only happy ones, and never offer gifts or discounts in exchange for reviews. Google’s policies do not allow incentivised or filtered reviews, and fake reviews can get a listing penalised.</p>`,
 feats:['Printable A5 poster with your shop name, stars and a large QR','Review button on your visiting card and mini website','WhatsApp review request in Hindi with your link','Works with your existing Google Business Profile','Download as image or print directly','Free'],
 steps:['Copy your review link from Google (Business Profile → “Ask for reviews”)','Paste it in LiveCard’s Google Review QR tool','Print the poster and share the link on WhatsApp'],
 faq:[['Where do I find my Google review link?','Open your business on Google Search or Maps while signed in as the owner, tap “Ask for reviews” and copy the link. It usually looks like g.page/r/…/review.'],['Do I need a Google Business Profile?','Yes. Reviews belong to your Google Business Profile. If you do not have one, create it free at business.google.com.'],['Will the QR open the review box directly?','Yes. When you use the review link from “Ask for reviews”, scanning opens the review form.'],['Can I offer a discount for a review?','No. Google does not allow rewards for reviews. Ask politely and let customers decide.'],['Is it free?','Yes. The poster, the card button and WhatsApp requests are free.']],
 rel:['free-digital-business-card','online-visiting-card','crm','digital-visiting-card']},
{slug:'digital-visiting-card-saharanpur', go:'visiting', mock:'card',
 title:'Digital Visiting Card in Saharanpur – Free, Ready in 2 Minutes | LiveCard.in',
 desc:'Make a free digital visiting card for your shop, clinic or business in Saharanpur. Your own link and QR code, share on WhatsApp. सहारनपुर में फ़्री डिजिटल विज़िटिंग कार्ड बनाएँ।',
 h1:'Digital Visiting Card in Saharanpur',
 lead:'LiveCard is made in Saharanpur by SpyWell InfoTech. Shops, clinics, coaching centres, property dealers and every local business can make a free digital visiting card with its own link and QR code, right from the phone.',
 hi:'सहारनपुर की दुकान, क्लिनिक, कोचिंग या किसी भी बिज़नेस के लिए फ़्री डिजिटल विज़िटिंग कार्ड बनाइए। ख़ुद नहीं बना पा रहे? WhatsApp कीजिए, हम बना देंगे।',
 secTitle:'Made for local businesses in Saharanpur',
 sec:`<p>Customers in Saharanpur find and call shops on WhatsApp more than anywhere else. A LiveCard visiting card opens on any phone, has Call, WhatsApp and Map buttons, and can be saved to contacts in one tap. Put the QR code on your counter, shop board or bill.</p>
<div class="chips"><span>Shops &amp; showrooms</span><span>Doctors &amp; clinics</span><span>Coaching &amp; schools</span><span>Property dealers</span><span>Beauty parlours</span><span>Mobile &amp; electronics</span><span>Wood carving &amp; handicraft</span><span>Transport</span></div>
<p>Have a shop or showroom in Saharanpur? See how shops use a <a href="/dyname/digital-visiting-card-for-shops/">digital visiting card for shops</a>, or start with a <a href="/dyname/free-digital-business-card/">free digital business card</a> in two minutes.</p>
<p>All LiveCard plans are free right now. If you cannot make the card yourself, <a href="/dyname/card-banwaiye/">send your name and mobile</a> or message us on WhatsApp and we will make it for you, free.</p>`,
 feats:['Your own link such as livecard.in/v/LC1234567','QR code to print for your counter or bill','Call, WhatsApp, map and save-contact buttons','Shop photos, services and timings','Works in Hindi and English','Help from the LiveCard team in Saharanpur on WhatsApp'],
 steps:['Tap “Create Free Card” and sign in with your mobile number','Pick a design and add your shop details','Publish, print the QR and send the link on WhatsApp'],
 faq:[['Can you make the card for me?','Yes. Message the LiveCard team on WhatsApp or use the “We will make it for you” form, and we will make your card for you, free.'],['Do my customers need an app?','No. The card opens in any phone browser. Customers can save your number with one tap.'],['Is this only for Saharanpur?','No. LiveCard works anywhere in India. It is made in Saharanpur, so local businesses can also get help from our team here.']],
 rel:['digital-visiting-card-dehradun','digital-visiting-card-haridwar','digital-visiting-card-roorkee','digital-visiting-card-muzaffarnagar','free-digital-business-card','plans']},
...LOCAL,
// Dec 22 2026: India-wide cities and high-volume head terms (scripts/seo-india-data.mjs)
...Object.entries(INDIA_CITIES).map(([k, c]) => city(`digital-visiting-card-${k}`, {...c, sec: c.sec + ORDER})),
...HEAD_PAGES, ...DESIGN_PAGES,
...Object.entries(MORE_TRADES).map(([k, b]) => biz(`digital-visiting-card-for-${k}`, b))
];
Object.assign(NAMES, LOCAL_NAMES, HEAD_NAMES, DESIGN_NAMES, MORE_TRADE_NAMES, Object.fromEntries(Object.entries(INDIA_CITIES).map(([k, c]) => [`digital-visiting-card-${k}`, `Visiting Card in ${c.name}`])));
Object.assign(MOCK, LOCAL_MOCK);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const CSS = `:root{--r:#ED1C24;--rd:#b8121a;--k:#1a1a1a;--m:#6b6b6b;--l:#e6e8ec}*{box-sizing:border-box}body{margin:0;font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,'Noto Sans Devanagari',sans-serif;color:var(--k);background:#fff;padding-bottom:76px}header{background:var(--r);color:#fff;padding:12px 16px;display:flex;align-items:center;gap:10px}header img{border-radius:50%;background:#fff}header a{color:#fff;text-decoration:none;font-weight:700}header .sp{margin-left:auto}main{max-width:860px;margin:0 auto;padding:18px 16px 40px}h1{font-size:28px;line-height:1.25;margin:8px 0;color:var(--rd)}h2{font-size:21px;margin:30px 0 8px;color:var(--rd)}.hi{background:#fff4f4;border:1px solid #f4c4c6;border-radius:12px;padding:12px 14px;margin:14px 0}.bc{font-size:13px;color:var(--m)}.bc a{color:var(--m)}ul.f{padding-left:20px}ul.f li{margin:7px 0}ol li{margin:7px 0}.cta{display:inline-block;background:var(--r);color:#fff;text-decoration:none;font-weight:800;padding:14px 30px;border-radius:999px;margin:10px 8px 0 0;font-size:17px;box-shadow:0 6px 18px rgba(237,28,36,.28)}.cta.o{background:#fff;color:var(--r);border:2px solid var(--r);box-shadow:none}.note{font-size:13px;color:var(--m);margin-top:6px}details{border:1px solid var(--l);border-radius:12px;padding:10px 14px;margin:8px 0}summary{font-weight:700;cursor:pointer}.rel{display:flex;flex-wrap:wrap;gap:8px}.rel a{border:1.5px solid var(--r);color:var(--r);text-decoration:none;border-radius:999px;padding:7px 14px;font-weight:700;font-size:14px}table{width:100%;border-collapse:collapse;font-size:15px;margin:10px 0}th,td{border:1px solid var(--l);padding:8px;text-align:left;vertical-align:top}th{background:#fff4f4;color:var(--rd)}.chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.chips span{background:#f6f7f9;border:1px solid var(--l);border-radius:999px;padding:5px 12px;font-size:14px}.hero{display:grid;gap:18px;align-items:center}@media(min-width:760px){.hero{grid-template-columns:1.25fr 1fr}}.mk{border-radius:20px;background:linear-gradient(160deg,#fff,#fff4f4);border:1px solid #f4c4c6;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.08);max-width:340px;margin:0 auto}.mk-h{display:flex;gap:12px;align-items:center}.mk-av{width:52px;height:52px;border-radius:50%;background:var(--r);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;flex:none}.mk small{display:block;color:var(--m);font-size:13px}.mk-b{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}.mk-b span{background:#fff;border:1px solid var(--l);border-radius:999px;padding:5px 10px;font-size:13px;font-weight:700}.mk-l{margin-top:12px;font-size:12px;color:var(--rd);font-weight:700}.mk-s{margin-top:10px;font-size:13px;color:#444}.mk.inv,.mk.gr{text-align:center;background:linear-gradient(160deg,#fff8e7,#fde7ef)}.mk-o{color:#b45309;font-size:14px}.mk-n{display:block;font-size:24px;color:#9d174d;margin:6px 0 2px}.mk.inv .mk-b,.mk.gr .mk-b{justify-content:center}.mk-e{font-size:44px}.trust{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:22px 0}@media(min-width:760px){.trust{grid-template-columns:repeat(4,1fr)}}.trust div{background:#f8f9fb;border-radius:12px;padding:10px;font-size:14px;text-align:center}.trust b{display:block;font-size:20px}.sticky{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--l);padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:center;box-shadow:0 -6px 20px rgba(0,0,0,.08);z-index:50}.sticky a{flex:1;max-width:420px;text-align:center;background:var(--r);color:#fff;text-decoration:none;font-weight:800;padding:13px;border-radius:999px}nav.hub{margin-top:26px;font-size:14px;color:var(--m);border-top:1px solid var(--l);padding-top:12px}nav.hub a{color:var(--rd)}footer{background:#111;color:#bbb;text-align:center;padding:18px 14px;font-size:13px}footer a{color:#fff;margin:0 6px}`;

const HUB = (() => {
  const L = k => S.filter(x => x.slug.startsWith(k)).map(x => `<a href="/dyname/${x.slug}/">${esc(NAMES[x.slug].replace(/^Digital Visiting Card in /, '').replace(/^Visiting Card in /, '').replace(/^For /, ''))}</a>`).join(' · ');
  return `<nav class="hub" aria-label="More LiveCard pages"><p><b>Cities:</b> ${L('digital-visiting-card-saharanpur')} · ${S.filter(x => /^digital-visiting-card-(?!for-|saharanpur)[a-z]+$/.test(x.slug)).map(x => `<a href="/dyname/${x.slug}/">${esc(NAMES[x.slug].replace(/^Visiting Card in /, ''))}</a>`).join(' · ')}</p><p><b>By business:</b> ${L('digital-visiting-card-for-')}</p><p><b>Popular:</b> <a href="/dyname/visiting-card-maker/">Visiting Card Maker</a> · <a href="/dyname/pvc-visiting-card/">PVC Visiting Card ₹899</a> · <a href="/dyname/nfc-visiting-card/">NFC Visiting Card ₹1199</a> · <a href="/dyname/qr-code-visiting-card/">QR Code Visiting Card</a> · <a href="/dyname/smart-visiting-card/">Smart Visiting Card</a></p><p><b>Design &amp; print:</b> <a href="/dyname/visiting-card-design/">Visiting Card Design</a> · <a href="/dyname/visiting-card-format/">Visiting Card Format</a> · <a href="/dyname/visiting-card-size/">Visiting Card Size</a> · <a href="/dyname/visiting-card-printing-online/">Visiting Card Printing Online</a></p><p><b>हिंदी लेख:</b> <a href="/dyname/blog/">LiveCard ब्लॉग</a></p></nav>`;
})();
function page(s) {
  const url = `${O}/${s.slug}/`, name = NAMES[s.slug], cta = s.cta || `/studio/?go=${s.go}`;
  const ld = {'@context':'https://schema.org','@graph':[
    {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'LiveCard.in',item:O+'/'},{'@type':'ListItem',position:2,name,item:url}]},
    {'@type':'WebPage','@id':url,url,name:s.title,description:s.desc,inLanguage:['en-IN','hi-IN'],spatialCoverage:{'@type':'Country',name:'India'},isPartOf:{'@id':O+'/#site'},publisher:{'@id':O+'/#org'}},
    {'@type':'HowTo',name:s.slug.startsWith('digital-visiting-card-')?'How to make a digital visiting card with LiveCard':`How to make a ${name.toLowerCase()} with LiveCard`,step:s.steps.map((t,i)=>({'@type':'HowToStep',position:i+1,text:t}))},
    {'@type':'FAQPage',mainEntity:s.faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]};
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(s.title)}</title>
<meta name="description" content="${esc(s.desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en-IN" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}"><meta name="geo.region" content="IN"><meta name="geo.placename" content="India">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(s.title)}"><meta property="og:description" content="${esc(s.desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${O}/dyname/og.jpg"><meta property="og:site_name" content="LiveCard.in"><meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(s.title)}"><meta name="twitter:description" content="${esc(s.desc)}"><meta name="twitter:image" content="${O}/dyname/og.jpg">
<meta name="theme-color" content="#ED1C24"><link rel="icon" href="/dyname/logo.png">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>${CSS}</style><script src="/studio/lc-ga.js"></script></head><body>
<header><img src="/dyname/logo.webp" width="32" height="32" alt="LiveCard"><a href="/">LiveCard</a><a class="sp" href="/studio/">Login</a></header>
<main>
<div class="bc"><a href="/">Home</a> › ${esc(name)}</div>
<div class="hero"><div>
<h1>${esc(s.h1)}</h1>
<p>${esc(s.lead)}</p>
<a class="cta" data-cta="hero_create" href="${cta}">${s.ctaText || 'Create Free Card'}</a>${s.demo ? `<a class="cta o" data-cta="hero_demo" href="${s.demo}">See a sample</a>` : ''}
<div class="note">Free to create · No app needed to view · Hindi &amp; English</div>
</div><div aria-label="Example (sample data)">${s.mockHtml || MOCK[s.mock]}<div class="note" style="text-align:center">Example with sample details</div></div></div>
<div class="hi" lang="hi">${esc(s.hi)}</div>
<h2>${esc(s.secTitle)}</h2>
${s.sec}
<h2>What you get</h2>
<ul class="f">${s.feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
<h2>How to make it</h2>
<ol>${s.steps.map(f => `<li>${esc(f)}</li>`).join('')}</ol>
<a class="cta" data-cta="mid_create" href="${cta}">${s.ctaText || 'Create Free Card'}</a>
<div class="trust"><div><b>₹0</b>to create and share</div><div><b>No app</b>needed to open</div><div><b>हिंदी + English</b>on every card</div><div><b>🇮🇳</b>Made in India by SpyWell InfoTech</div></div>
<h2>Frequently asked questions</h2>
${s.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
<h2>Related</h2>
<div class="rel">${s.rel.map(r => `<a href="/dyname/${r}/">${esc(NAMES[r])}</a>`).join('')}</div>
${HUB}
</main>
<div class="sticky"><a data-cta="sticky_create" href="${cta}">${s.ctaText || 'Create Free Card'}</a></div>
<footer><a href="/">Home</a><a href="/dyname/plans/">Plans</a><a href="/dyname/privacy/">Privacy</a><a href="/dyname/terms/">Terms</a><a href="/dyname/refund/">Refund</a><a href="/dyname/blog/">Blog</a><div style="margin-top:8px">© LiveCard.in by SpyWell InfoTech</div></footer>
<script src="/dyname/lc-wa.js" defer></script></body></html>`;
}

// Dec 18 2026 (John): Jobs not live yet. Its page stays as it is (noindex) and is kept out of the sitemap until JOBS_LIVE is true.
const JOBS_LIVE = false;
for (const s of S) {
  if (!JOBS_LIVE && s.slug === 'free-job-posting') continue;
  fs.mkdirSync(ROOT + s.slug, {recursive: true});
  // keep the hand-added "Which page do you need?" chooser (section.pick) when regenerating
  let out = page(s), f = `${ROOT}${s.slug}/index.html`;
  if (fs.existsSync(f)) { const m = fs.readFileSync(f, 'utf8').match(/<section class="pick"[\s\S]*?<\/section>\n/); if (m) out = out.replace('</main>', m[0] + '</main>'); }
  fs.writeFileSync(f, out);
}
// sitemap: add missing URLs, keep everything else
let sm = fs.readFileSync(ROOT + 'sitemap.xml', 'utf8');
const add = S.filter(s => (JOBS_LIVE || s.slug !== 'free-job-posting') && !sm.includes(`${O}/${s.slug}/`)).map(s => `<url><loc>${O}/${s.slug}/</loc><lastmod>${DATE}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`);
if (add.length) sm = sm.replace('</urlset>', add.join('\n') + '\n</urlset>');
fs.writeFileSync(ROOT + 'sitemap.xml', sm);
console.log('pages', S.length, 'added to sitemap', add.length);
