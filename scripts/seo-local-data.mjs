// City and business-type SEO pages for livecard.in (Dec 2026).
// Used by scripts/make-landing-growth.mjs. Each page has its own local or trade-specific text;
// no invented reviews, customer counts or phone numbers. Plans: say only that they are free right now.

const CITY_FEATS = ['Your own link such as livecard.in/v/yourname','QR code to print for your counter, board or bill','Call, WhatsApp, map and save-contact buttons','Photos, services and timings','Hindi and English on the same card','Help from the LiveCard team on WhatsApp'];
const CITY_STEPS = ['Tap “Create Free Card” and sign in with your mobile number','Pick a design and add your business details','Publish, print the QR and send the link on WhatsApp'];
const freeLine = `<p>All LiveCard plans are free right now. If you cannot make the card yourself, <a href="/dyname/card-banwaiye/">send your name and mobile</a> or message us on WhatsApp and we will make it for you, free, without any visit.</p>`;
// demo card for the page hero (fictional sample business, shown with "Example with sample details")
export const mkCard = (av, name, sub, link, btns = ['📞 Call', '💬 WhatsApp', '📍 Map', '💾 Save']) =>
  `<div class="mk"><div class="mk-h"><div class="mk-av">${av}</div><div><b>${name}</b><small>${sub}</small></div></div><div class="mk-b">${btns.map(b => `<span>${b}</span>`).join('')}</div><div class="mk-l">livecard.in/v/${link}</div></div>`;
const cityLinks = n => `<p>Have a shop or showroom in ${n}? See how shops use a <a href="/dyname/digital-visiting-card-for-shops/">digital visiting card for shops</a>, or start with a <a href="/dyname/free-digital-business-card/">free digital business card</a> in two minutes.</p>`;
const chips = a => `<div class="chips">${a.map(x => `<span>${x}</span>`).join('')}</div>`;

export function city(slug, c) {
  return {
    slug, go: 'visiting', mock: 'card', mockHtml: mkCard(...c.demo),
    title: `Digital Visiting Card in ${c.name} – Free, Link & QR | LiveCard.in`,
    desc: `Free digital visiting card for shops and businesses in ${c.name}. Own link, QR and WhatsApp button. ${c.hiName} में फ़्री डिजिटल विज़िटिंग कार्ड।`,
    h1: `Digital Visiting Card in ${c.name}`,
    lead: c.lead, hi: c.hi,
    secTitle: `How businesses in ${c.name} can use it`,
    sec: c.sec + chips(c.chips) + cityLinks(c.name) + freeLine,
    feats: [c.feat, ...CITY_FEATS.slice(0, 5)], steps: CITY_STEPS,
    faq: [
      [`Do you need to visit my shop in ${c.name}?`, 'No. Everything is done online. You can make the card yourself from your phone, or send your details on WhatsApp and the LiveCard team makes it for you.'],
      c.local,
      ...c.faq,
      ['Do my customers need an app?', 'No. The card opens in any phone browser and the number can be saved to contacts in one tap.']
    ],
    rel: c.rel
  };
}

export function biz(slug, b) {
  return {
    slug, go: b.go || 'visiting', mock: b.mock || 'card', mockHtml: b.mockHtml,
    title: b.title, desc: b.desc, h1: b.h1, lead: b.lead, hi: b.hi,
    secTitle: b.secTitle, sec: b.sec + freeLine,
    feats: b.feats, steps: b.steps || CITY_STEPS,
    faq: b.noFreeFaq ? b.faq : [...b.faq, ['Is it free?', 'Yes. All LiveCard plans are free right now, and people who open your card never pay.']],
    rel: b.rel
  };
}

export const LOCAL_MOCK = {
  prop: `<div class="mk"><div class="mk-h"><div class="mk-av">🏠</div><div><b>Gupta Properties</b><small>Plots · Flats · Rent · Dehradun Road</small></div></div><div class="mk-b"><span>📞 Call</span><span>💬 WhatsApp</span><span>🖼️ Listings</span><span>📍 Office</span></div><div class="mk-l">livecard.in/v/gupta-properties</div></div>`,
  coach: `<div class="mk"><div class="mk-h"><div class="mk-av">📚</div><div><b>Bright Future Classes</b><small>Class 9–12 · Maths · Science</small></div></div><div class="mk-s">Batches · Timings · Results · Fees enquiry</div><div class="mk-b"><span>📞 Call</span><span>💬 WhatsApp</span><span>📍 Centre</span></div><div class="mk-l">livecard.in/v/bright-future</div></div>`,
  salon: `<div class="mk"><div class="mk-h"><div class="mk-av">💇</div><div><b>Glow Beauty Parlour</b><small>Bridal · Facial · Hair · Mehndi</small></div></div><div class="mk-b"><span>📞 Call</span><span>💬 WhatsApp</span><span>🖼️ Gallery</span><span>⭐ Review</span></div><div class="mk-l">livecard.in/v/glow-beauty</div></div>`,
  food: `<div class="mk"><div class="mk-h"><div class="mk-av">🍛</div><div><b>Shree Ram Sweets</b><small>Sweets · Namkeen · Catering</small></div></div><div class="mk-s">Menu · Today’s offer · Timings</div><div class="mk-b"><span>📞 Call</span><span>💬 Order on WhatsApp</span><span>📍 Map</span></div><div class="mk-l">livecard.in/v/shree-ram-sweets</div></div>`,
  agent: `<div class="mk"><div class="mk-h"><div class="mk-av">🛡️</div><div><b>Amit Verma</b><small>Insurance Advisor · Health · Life · Motor</small></div></div><div class="mk-b"><span>📞 Call</span><span>💬 WhatsApp</span><span>📧 Email</span><span>💾 Save</span></div><div class="mk-l">livecard.in/v/amit-verma</div></div>`,
  repair: `<div class="mk"><div class="mk-h"><div class="mk-av">🔧</div><div><b>Sonu Electrician</b><small>Wiring · Inverter · AC · Plumbing</small></div></div><div class="mk-b"><span>📞 Call</span><span>💬 WhatsApp</span><span>📍 Area</span><span>💾 Save</span></div><div class="mk-l">livecard.in/v/sonu-electrician</div></div>`
};

const C = {
  dehradun: { name: 'Dehradun', hiName: 'देहरादून',
    lead: 'Dehradun has a steady flow of students, families, tourists and new residents, and most of them look for a shop, school, café or property dealer on their phone first. A LiveCard digital visiting card gives your business one link and QR code that opens with Call, WhatsApp and Map buttons.',
    hi: 'देहरादून की दुकान, कैफ़े, स्कूल, कोचिंग या प्रॉपर्टी ऑफ़िस के लिए फ़्री डिजिटल विज़िटिंग कार्ड। लिंक और QR से ग्राहक सीधे कॉल या WhatsApp करे।',
    sec: `<p>Many people in Dehradun are new to the city: students in coaching and schools, families shifting for work, and visitors on the way to Mussoorie. They do not know your shop’s lane yet. A card with a <b>map button</b> and <b>timings</b> answers both questions at once. Cafés and homestays can add photos and a WhatsApp button for table or room enquiries; schools and coaching centres can share admission details on one link.</p>`,
    chips: ['Cafés &amp; restaurants', 'Schools &amp; coaching', 'Homestays &amp; hotels', 'Property dealers', 'Doctors &amp; clinics', 'Boutiques'],
    faq: [['Can I add Hindi text for local customers?', 'Yes. Every card can show Hindi and English together.']],
    demo: ['☕', 'Doon Hills Café', 'Café · Rajpur Road, Dehradun', 'doon-hills-cafe', ['📞 Call', '💬 WhatsApp', '🖼️ Menu', '📍 Map']],
    feat: 'Map button for people new to Dehradun who do not know your lane yet',
    local: ['Can a café or homestay in Dehradun take enquiries from the card?', 'Yes. Add photos and a WhatsApp button; guests message you directly for a table or a room.'],
    rel: ['digital-visiting-card-haridwar', 'digital-visiting-card-roorkee', 'digital-visiting-card-saharanpur', 'digital-visiting-card-for-property-dealers'] },

  haridwar: { name: 'Haridwar', hiName: 'हरिद्वार',
    lead: 'Haridwar receives pilgrims and visitors from all over India throughout the year, and the SIDCUL industrial area adds offices and suppliers. Hotels, dharamshalas, puja samagri shops, ayurvedic stores and travel operators can share a LiveCard link so a visitor finds them and calls in one tap.',
    hi: 'हरिद्वार के होटल, धर्मशाला, पूजा सामग्री, आयुर्वेदिक दुकान और ट्रैवल वालों के लिए फ़्री डिजिटल कार्ड। यात्री एक टैप में कॉल, WhatsApp या रास्ता देख सके।',
    sec: `<p>Visitors to Haridwar usually come from other states and search on the move. A card with a <b>Google Maps button</b>, <b>room or service photos</b> and a <b>WhatsApp button</b> helps them reach you instead of the first name they see. Put the QR on your reception counter and visiting slips, so guests can save your number for their next trip and share it with relatives.</p><p>Suppliers and small units in SIDCUL can use the same card as a quick company profile for purchase managers.</p>`,
    chips: ['Hotels &amp; dharamshalas', 'Puja samagri', 'Ayurvedic stores', 'Travel &amp; taxi', 'Restaurants', 'SIDCUL suppliers'],
    faq: [['Can I show room photos and prices?', 'You can add photos and service details. Price lines are optional and you can change them any time.']],
    demo: ['🛕', 'Ganga Kinare Guest House', 'Rooms · Near Har Ki Pauri, Haridwar', 'ganga-kinare', ['📞 Call', '💬 WhatsApp', '🖼️ Rooms', '📍 Map']],
    feat: 'Room or shop photos and a map pin that pilgrims can follow',
    local: ['Can pilgrims who do not read English use my card?', 'Yes. Show your hotel or shop details in Hindi and English together, with large Call and WhatsApp buttons.'],
    rel: ['digital-visiting-card-roorkee', 'digital-visiting-card-dehradun', 'digital-visiting-card-saharanpur', 'digital-visiting-card-for-restaurants'] },

  roorkee: { name: 'Roorkee', hiName: 'रुड़की',
    lead: 'Roorkee is home to IIT Roorkee and many coaching centres, PGs and student services, along with makers of survey and scientific instruments. A LiveCard digital visiting card lets each of them share contact details, photos and location on one link.',
    hi: 'रुड़की की कोचिंग, PG/हॉस्टल, स्टेशनरी, इंस्ट्रूमेंट और लोकल दुकानों के लिए फ़्री डिजिटल विज़िटिंग कार्ड, अपने लिंक और QR के साथ।',
    sec: `<p>Students and their parents compare options on WhatsApp. A PG or hostel can show <b>room photos, facilities and a map pin</b>; a coaching centre can list <b>batches and subjects</b>; an instrument maker or supplier can share a clean <b>product list</b> with a <a href="/dyname/mini-website/">mini website</a>. Every enquiry comes straight to your WhatsApp.</p>`,
    chips: ['Coaching &amp; tutors', 'PG &amp; hostels', 'Stationery &amp; books', 'Instruments &amp; suppliers', 'Cafés &amp; food', 'Mobile repair'],
    faq: [['Can a PG owner share a separate card for each building?', 'Yes. You can make more than one card from the same account.']],
    demo: ['📐', 'Sharp Minds Coaching', 'JEE · NEET · Civil Lines, Roorkee', 'sharp-minds', ['📞 Call', '💬 WhatsApp', '📅 Batches', '📍 Centre']],
    feat: 'Batch timings and admission enquiries on one link for students',
    local: ['Can a coaching centre or PG in Roorkee share admission details?', 'Yes. Add batches, timings and photos; students and parents send you a WhatsApp message from the card.'],
    rel: ['digital-visiting-card-haridwar', 'digital-visiting-card-saharanpur', 'digital-visiting-card-dehradun', 'digital-visiting-card-for-coaching-institutes'] },

  muzaffarnagar: { name: 'Muzaffarnagar', hiName: 'मुज़फ़्फ़रनगर',
    lead: 'Muzaffarnagar is known for its large jaggery (gur) market, sugar mills and paper mills, and much of its trading happens on calls and WhatsApp. A LiveCard digital visiting card gives traders, commission agents and shops a neat link to send with every rate or enquiry.',
    hi: 'मुज़फ़्फ़रनगर के गुड़ व्यापारी, आढ़ती, मिल सप्लायर और दुकानदारों के लिए फ़्री डिजिटल विज़िटिंग कार्ड। रेट भेजते समय साथ में अपना कार्ड लिंक भेजिए।',
    sec: `<p>When a buyer from another state calls about gur, shakkar or paper, they want to save your number and see who you are. Send your LiveCard link: your firm name, products, <b>GST or firm details if you choose to show them</b>, mandi location and WhatsApp in one place. Shops in town can print the QR on bills so customers can reorder.</p>`,
    chips: ['Gur &amp; shakkar traders', 'Commission agents', 'Mill suppliers', 'Transport', 'Shops &amp; showrooms', 'Doctors &amp; clinics'],
    faq: [['Can I list my products?', 'Yes. Add products or services on your card, or use a free Mini Store to take orders on WhatsApp.']],
    demo: ['🍯', 'Malik Gur Traders', 'Gur &amp; Shakkar · Mandi, Muzaffarnagar', 'malik-gur', ['📞 Call', '💬 WhatsApp', '📦 Rates', '📍 Mandi']],
    feat: 'Rate and stock enquiries on WhatsApp from outstation buyers',
    local: ['Can gur and shakkar traders share the card with buyers in other states?', 'Yes. Send the link on WhatsApp; a buyer anywhere can call you, save your number and see your mandi location.'],
    rel: ['digital-visiting-card-meerut', 'digital-visiting-card-saharanpur', 'digital-visiting-card-for-shops', 'mini-store'] },

  meerut: { name: 'Meerut', hiName: 'मेरठ',
    lead: 'Meerut is known across India for sports goods, scissors and its jewellery markets. Manufacturers, wholesalers and retail shops can share a LiveCard link that shows products, contact buttons and location, and lets buyers save the number in one tap.',
    hi: 'मेरठ के स्पोर्ट्स गुड्स, कैंची, ज्वेलरी और होलसेल कारोबार के लिए फ़्री डिजिटल विज़िटिंग कार्ड, फ़ोटो, प्रोडक्ट और WhatsApp बटन के साथ।',
    sec: `<p>Wholesale buyers from other cities ask for a catalogue before they visit. A <a href="/dyname/mini-website/">mini website</a> or <a href="/dyname/mini-store/">mini store</a> on your LiveCard link shows <b>product photos</b> and takes enquiries on WhatsApp. Retail shops can add <b>festival offer cards</b> and a <a href="/dyname/google-review-qr/">Google review QR</a> on the counter.</p>`,
    chips: ['Sports goods', 'Scissors &amp; tools', 'Jewellers', 'Wholesalers', 'Coaching', 'Clinics'],
    faq: [['Can I share a product catalogue?', 'Yes. Use the free Mini Store or Mini Website on the same link as your card.']],
    demo: ['🏏', 'Victory Sports', 'Cricket bats &amp; kits · Suraj Kund Road, Meerut', 'victory-sports', ['📞 Call', '💬 WhatsApp', '🖼️ Products', '📍 Map']],
    feat: 'Product photos for sports goods, tools and jewellery',
    local: ['Can a Meerut manufacturer show products to dealers?', 'Yes. Add product photos to the card, or start a free mini store, and share the link with dealers.'],
    rel: ['digital-visiting-card-muzaffarnagar', 'digital-visiting-card-delhi', 'digital-visiting-card-saharanpur', 'mini-store'] },

  yamunanagar: { name: 'Yamunanagar', hiName: 'यमुनानगर',
    lead: 'Yamunanagar and Jagadhri are known for plywood and metal utensils, with many factories, traders and transporters doing business with buyers outside the state. A LiveCard digital visiting card gives every firm a professional link to send with quotations.',
    hi: 'यमुनानगर-जगाधरी के प्लाईवुड, बर्तन, ट्रेडर और ट्रांसपोर्ट कारोबार के लिए फ़्री डिजिटल विज़िटिंग कार्ड। कोटेशन के साथ अपना कार्ड लिंक भेजिए।',
    sec: `<p>Plywood and utensil buyers often deal over the phone with firms they have never visited. Your LiveCard link shows <b>firm name, products, photos of the unit and location</b>, with Call and WhatsApp buttons. Sales staff can each get their own card with the same company design, see <a href="/dyname/corporate-visiting-cards/">corporate visiting cards</a>.</p>`,
    chips: ['Plywood &amp; board', 'Utensils', 'Traders', 'Transport', 'Hardware', 'Shops'],
    faq: [['Can my sales team get cards in the company design?', 'Yes. Corporate cards give every employee a card in the same branding.']],
    demo: ['🪵', 'Saini Plywood', 'Plywood &amp; board · Jagadhri Road, Yamunanagar', 'saini-plywood', ['📞 Call', '💬 WhatsApp', '🖼️ Range', '📍 Factory']],
    feat: 'Factory location and product range for plywood and utensil buyers',
    local: ['Can buyers from other states reach my Yamunanagar factory?', 'Yes. Put the factory on the map button and list your product range; buyers outside Haryana can call or WhatsApp you directly.'],
    rel: ['digital-visiting-card-saharanpur', 'digital-visiting-card-chandigarh', 'corporate-visiting-cards', 'digital-visiting-card-for-shops'] },

  lucknow: { name: 'Lucknow', hiName: 'लखनऊ',
    lead: 'Lucknow’s chikankari workshops, restaurants, coaching centres and countless local shops do a lot of their selling on WhatsApp. A LiveCard digital visiting card puts your photos, products and contact buttons on one link that customers can open and save.',
    hi: 'लखनऊ के चिकनकारी, रेस्टोरेंट, कोचिंग और लोकल दुकानों के लिए फ़्री डिजिटल विज़िटिंग कार्ड। फ़ोटो, प्रोडक्ट और WhatsApp बटन एक लिंक पर।',
    sec: `<p>Chikankari sellers can share a <b>photo gallery of suits and kurtas</b> with a WhatsApp order button through a <a href="/dyname/mini-store/">mini store</a>. Restaurants can show their <b>menu and timings</b>. Coaching centres can share batches and results. Professionals such as doctors and lawyers can use a <a href="/dyname/personal-website/">personal website</a> with the same link.</p>`,
    chips: ['Chikankari &amp; boutiques', 'Restaurants', 'Coaching', 'Doctors', 'Lawyers &amp; CAs', 'Property'],
    faq: [['Can I sell my products from the card?', 'Yes. The free Mini Store takes orders on WhatsApp, with UPI or cash on delivery.']],
    demo: ['🧵', 'Noor Chikankari', 'Chikan kurtas &amp; sarees · Aminabad, Lucknow', 'noor-chikankari', ['📞 Call', '💬 WhatsApp', '🖼️ Designs', '📍 Map']],
    feat: 'Chikankari and boutique photos that customers can forward on WhatsApp',
    local: ['Can a chikankari seller take orders from outside Lucknow?', 'Yes. Customers see your designs, message you on WhatsApp, and you can add a free mini store for products.'],
    rel: ['digital-visiting-card-delhi', 'digital-visiting-card-jaipur', 'mini-store', 'digital-visiting-card-for-restaurants'] },

  delhi: { name: 'Delhi', hiName: 'दिल्ली',
    lead: 'In Delhi’s busy markets, from Chandni Chowk and Karol Bagh to Lajpat Nagar, a shop competes with hundreds of others in the same lane. A LiveCard digital visiting card helps customers and wholesale buyers remember you, save your number and find your exact shop.',
    hi: 'दिल्ली के बाज़ारों की दुकानों, होलसेलर, सर्विस और प्रोफ़ेशनल लोगों के लिए फ़्री डिजिटल विज़िटिंग कार्ड। शॉप नंबर, मैप और WhatsApp एक लिंक पर।',
    sec: `<p>In a crowded market, the <b>shop number, gali and map pin</b> matter. Add them to your card so a customer can walk back to you. Wholesalers can send their link with every price list; service providers such as electricians, AC repair and pest control can share it after each job so the next call comes to them. Print the QR on bags and bills.</p>`,
    chips: ['Market shops', 'Wholesalers', 'Home services', 'Clinics', 'Coaching', 'Consultants'],
    faq: [['Can I show my exact shop location?', 'Yes. Add your address, landmark and a Google Maps pin, and customers get a direction button.']],
    demo: ['📱', 'Arora Mobile Hub', 'Phones &amp; accessories · Karol Bagh, Delhi', 'arora-mobile-hub', ['📞 Call', '💬 WhatsApp', '📍 Map', '💾 Save']],
    feat: 'Market name and shop number so buyers find you in a crowded lane',
    local: ['How does the card help a shop in a busy Delhi market?', 'Your card shows the market, shop number and a map pin, so a customer can find and call you instead of the shop next door.'],
    rel: ['digital-visiting-card-meerut', 'digital-visiting-card-jaipur', 'digital-visiting-card-for-electricians-plumbers', 'digital-visiting-card-for-shops'] },

  jaipur: { name: 'Jaipur', hiName: 'जयपुर',
    lead: 'Jaipur’s gem and jewellery houses, block-print and textile sellers, handicraft shops and tourism businesses deal with buyers from across India and abroad. A LiveCard digital visiting card in Hindi and English gives each of them a link with photos, contact buttons and location.',
    hi: 'जयपुर के ज्वेलरी, ब्लॉक प्रिंट, हैंडीक्राफ़्ट, होटल और टूर कारोबार के लिए फ़्री डिजिटल विज़िटिंग कार्ड, हिंदी और अंग्रेज़ी दोनों में।',
    sec: `<p>Tourists often buy, go home and then want to order again. A card with your <b>product gallery, WhatsApp button and email</b> keeps you one tap away. Hotels, guest houses and tour operators can share <b>photos and a map pin</b>. Exporters and wholesalers can add a <a href="/dyname/mini-website/">mini website</a> on the same link.</p>`,
    chips: ['Jewellery &amp; gems', 'Block print &amp; textiles', 'Handicrafts', 'Hotels', 'Tour &amp; taxi', 'Restaurants'],
    faq: [['Can I show the card in English for foreign buyers?', 'Yes. You choose the text; Hindi and English can be used together or separately.']],
    demo: ['💎', 'Shekhawat Gems', 'Gems &amp; jewellery · Johari Bazaar, Jaipur', 'shekhawat-gems', ['📞 Call', '💬 WhatsApp', '🖼️ Catalogue', '📍 Map']],
    feat: 'Catalogue photos for jewellery, textile and handicraft buyers',
    local: ['Can tourists and outstation buyers keep my Jaipur shop details?', 'Yes. They tap Save once, and your shop name, number and map stay in their phone after they go home.'],
    rel: ['digital-visiting-card-delhi', 'digital-visiting-card-lucknow', 'mini-website', 'digital-visiting-card-for-shops'] },

  chandigarh: { name: 'Chandigarh', hiName: 'चंडीगढ़',
    lead: 'In Chandigarh, Mohali and Panchkula, addresses go by sector and plot number, and people expect businesses to look professional online. A LiveCard digital visiting card shows your sector address, map pin, services and contact buttons on one clean link.',
    hi: 'चंडीगढ़, मोहाली और पंचकूला की दुकान, क्लिनिक, कोचिंग और ऑफ़िस के लिए फ़्री डिजिटल विज़िटिंग कार्ड, सेक्टर पते और मैप के साथ।',
    sec: `<p>A sector and SCO number is easy to write but hard to find. Add a <b>Google Maps pin</b> so customers get directions in one tap. Clinics, IELTS and coaching centres, salons and consultants can add <b>timings, services and photos</b>, and offices can give every employee a matching card with <a href="/dyname/corporate-visiting-cards/">corporate visiting cards</a>.</p>`,
    chips: ['Clinics', 'IELTS &amp; coaching', 'Salons', 'Consultants', 'Real estate', 'Offices'],
    faq: [['Will the map button work for a sector address?', 'Yes. Drop the pin at your exact location and the button opens it in Google Maps.']],
    demo: ['🎓', 'Global Pathway IELTS', 'IELTS coaching · Sector 34, Chandigarh', 'global-pathway', ['📞 Call', '💬 WhatsApp', '📅 Batches', '📍 Map']],
    feat: 'Sector and plot number with a map pin',
    local: ['Will the card show my sector address properly?', 'Yes. Add your sector and plot number with a map pin; visitors from Mohali and Panchkula can open directions in one tap.'],
    rel: ['digital-visiting-card-yamunanagar', 'digital-visiting-card-dehradun', 'corporate-visiting-cards', 'digital-visiting-card-for-doctors'] }
};

const B = {
  doctors: { mock: 'site',
    title: 'Digital Visiting Card for Doctors & Clinics – Free | LiveCard.in',
    desc: 'Free digital visiting card and clinic page for doctors: qualifications, timings, clinic map and WhatsApp for appointment enquiries. डॉक्टर और क्लिनिक के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Doctors and Clinics',
    lead: 'Patients want three things before they come: the doctor’s qualifications, the clinic timings and the way to the clinic. A LiveCard card or personal website puts all three on one link, with Call and WhatsApp buttons for appointment enquiries.',
    hi: 'डॉक्टर और क्लिनिक के लिए फ़्री डिजिटल कार्ड: डिग्री, OPD का समय, क्लिनिक का रास्ता और अपॉइंटमेंट के लिए WhatsApp बटन, सब एक लिंक पर।',
    secTitle: 'What to put on a doctor’s card',
    sec: `<ul class="f"><li><b>Name, degrees and specialisation</b>, plus registration details if you wish to show them.</li><li><b>OPD timings</b> for each day, and the clinic holiday.</li><li><b>Clinic map pin</b> and landmark, with a directions button.</li><li><b>Appointment contact:</b> the reception number for calls and WhatsApp.</li><li><b>Services</b> offered at the clinic, written in plain words patients use.</li></ul><p>Keep patient information off your public card. Share only clinic details. Clinics can also print a <a href="/dyname/google-review-qr/">Google review QR</a> for the reception desk.</p>`,
    feats: ['Clinic page with about, services, timings and gallery', 'Call and WhatsApp buttons for the reception number', 'Map button to the clinic', 'QR code for prescriptions, letterheads and the clinic board', 'Hindi and English text', 'Edit timings any time, same link'],
    faq: [['Can I add more than one clinic?', 'Yes. Add both addresses and timings, or make a separate card for each clinic.'], ['Can patients book on the card?', 'Patients can call or WhatsApp your reception from the card. There is no separate booking system on the card.']],
    rel: ['personal-website', 'google-review-qr', 'digital-visiting-card-for-shops', 'digital-visiting-card-chandigarh'] },

  shops: { noFreeFaq: true,
    mockHtml: mkCard('🛍️', 'Bansal Garments', 'Readymade · Sarees · Abu Lane, Meerut', 'bansal-garments', ['📞 Call', '💬 Order on WhatsApp', '📍 Map', '🎁 Offers']),
    title: 'Digital Visiting Card for Shops – Kirana, Garment, Mobile | LiveCard.in',
    desc: 'Digital visiting card for kirana, garment, mobile and hardware shops: counter QR, bills and bags, WhatsApp orders and festival offers. दुकान के लिए डिजिटल विज़िटिंग कार्ड।',
    h1: 'Digital Visiting Card for Shops: Kirana, Garment, Mobile & Hardware',
    lead: 'A customer who leaves your shop today may need you again next month. If your number is saved in their phone with your shop name, the next order comes to you. A LiveCard card makes that one tap, and keeps working on WhatsApp, bills and bags.',
    hi: 'किराना, कपड़ा, मोबाइल, हार्डवेयर या किसी भी दुकान के लिए फ़्री डिजिटल विज़िटिंग कार्ड। ग्राहक एक टैप में नंबर सेव करे और WhatsApp पर ऑर्डर भेजे।',
    secTitle: 'Ways shops use LiveCard',
    sec: `<ul class="f"><li><b>Counter QR:</b> customers scan to save your number and shop name.</li><li><b>Bills and bags:</b> print the QR so repeat orders come to you.</li><li><b>Products on WhatsApp:</b> add a free <a href="/dyname/mini-store/">mini store</a> and take orders with UPI or cash on delivery.</li><li><b>Festival offers:</b> send <a href="/dyname/greeting-cards/">offer cards</a> with your shop name to customers.</li><li><b>Google reviews:</b> a <a href="/dyname/google-review-qr/">review QR</a> on the counter helps new customers trust you.</li></ul>`,
    feats: ['Shop name, logo, photos and timings', 'Call, WhatsApp, map and save-contact buttons', 'Printable QR for counter, bills and bags', 'Optional free mini store for products', 'Offer and greeting cards with your shop name', 'Hindi and English'],
    faq: [['Can I take orders from the card?', 'Yes. Customers can message you on WhatsApp, and with the free Mini Store they can pick products first.'], ['Do I need a website?', 'No. Your LiveCard link works as your shop’s page.'], ['Where should I put the QR code in my shop?', 'On the billing counter, on printed bills and on carry bags. A customer scans it once and your shop is saved in their phone.'], ['Can I send festival offers to customers?', 'Yes. Make an offer card with your shop name and send it on WhatsApp to your customers.'], ['Can my staff share the same shop card?', 'Yes. Everyone can send the same link or QR, so every enquiry reaches the shop number.']],
    rel: ['mini-store', 'greeting-cards', 'google-review-qr', 'digital-visiting-card-saharanpur'] },

  'property-dealers': { mock: 'prop',
    title: 'Digital Visiting Card for Property Dealers – Free | LiveCard.in',
    desc: 'Free digital visiting card for property dealers and real estate agents: listings, photos, office location and WhatsApp on one link. प्रॉपर्टी डीलर के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Property Dealers',
    lead: 'In property, the dealer whose number the buyer saved is the one who gets the call. A LiveCard card gives you a professional link with your areas, property types, office location and WhatsApp, to send with every listing you share.',
    hi: 'प्रॉपर्टी डीलर और रियल एस्टेट एजेंट के लिए फ़्री डिजिटल विज़िटिंग कार्ड। हर प्लॉट या फ़्लैट की फ़ोटो भेजते समय अपना कार्ड लिंक भी भेजिए।',
    secTitle: 'Built for how property is sold',
    sec: `<ul class="f"><li><b>Areas and deals:</b> list the colonies, plot sizes, flats, shops or rentals you handle.</li><li><b>Photo gallery:</b> show a few current properties; update as deals close.</li><li><b>Office map pin:</b> buyers from outside the city can reach you.</li><li><b>Send with every listing:</b> add your card link under each WhatsApp property message.</li><li><b>Follow up:</b> track callers and set reminders in <a href="/dyname/crm/">Mini CRM &amp; FollowUp</a>.</li></ul>`,
    feats: ['Firm name, areas and property types', 'Photo gallery for current listings', 'Call, WhatsApp and office map buttons', 'QR for site boards and pamphlets', 'Call and follow-up tracker', 'Hindi and English'],
    faq: [['Can I add a new property every week?', 'Yes. Edit your card or gallery any time; the link stays the same.'], ['Can I put the QR on a site board?', 'Yes. Download the QR and print it on boards, pamphlets or banners.']],
    rel: ['crm', 'mini-website', 'digital-visiting-card-dehradun', 'digital-visiting-card-for-insurance-agents'] },

  'coaching-institutes': { mock: 'coach',
    title: 'Digital Card & Page for Coaching Institutes & Tutors | LiveCard.in',
    desc: 'Free digital visiting card and one-page website for coaching centres and tutors: courses, batches, timings, results and WhatsApp enquiries. कोचिंग और ट्यूटर के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Coaching Institutes and Tutors',
    lead: 'Parents ask the same questions every admission season: which classes, which subjects, what timings and where. A LiveCard page answers them on one link that you can send to every enquiry and share in school and colony WhatsApp groups.',
    hi: 'कोचिंग सेंटर और होम ट्यूटर के लिए फ़्री डिजिटल कार्ड: क्लास, विषय, बैच का समय, रिज़ल्ट की फ़ोटो और WhatsApp पर एडमिशन पूछताछ।',
    secTitle: 'What to show parents',
    sec: `<ul class="f"><li><b>Courses and classes:</b> for example Class 9–12 Maths and Science, or competitive exam batches.</li><li><b>Batch timings</b> and the start date of the next batch.</li><li><b>Results gallery:</b> share only photos you have permission to use.</li><li><b>Centre location</b> with a map button.</li><li><b>Admission enquiry</b> on WhatsApp.</li></ul><p>Home tutors can use a simple <a href="/dyname/personal-website/">personal website</a> instead.</p>`,
    feats: ['Courses, batches and timings', 'Results and classroom photos', 'WhatsApp admission enquiries', 'Map button to the centre', 'QR for pamphlets and notice boards', 'Greeting cards for festivals and results'],
    faq: [['Can I update batch timings?', 'Yes. Change them any time and the same link shows the new timings.'], ['Can I track admission enquiries?', 'Yes. FollowUp lets you note each caller and set reminders to call back.']],
    rel: ['personal-website', 'crm', 'digital-visiting-card-roorkee', 'free-greeting-card'] },

  'beauty-parlour': { mock: 'salon',
    title: 'Digital Visiting Card for Beauty Parlour & Salon – Free | LiveCard.in',
    desc: 'Free digital visiting card for beauty parlours, salons and mehndi artists: services, photo gallery, timings, WhatsApp booking enquiries. ब्यूटी पार्लर के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Beauty Parlours and Salons',
    lead: 'Most parlour and salon customers choose by looking at photos and asking friends. A LiveCard card puts your best work, services and timings on one link that customers can forward to each other on WhatsApp.',
    hi: 'ब्यूटी पार्लर, सैलून, मेकअप और मेहंदी आर्टिस्ट के लिए फ़्री डिजिटल कार्ड। अपने काम की फ़ोटो, सर्विस और WhatsApp पर बुकिंग पूछताछ।',
    secTitle: 'Show your work, get the call',
    sec: `<ul class="f"><li><b>Gallery:</b> bridal, party makeup, hair and mehndi photos (with your clients’ permission).</li><li><b>Services list:</b> facial, threading, hair, bridal packages.</li><li><b>Timings and location</b> with a map button.</li><li><b>WhatsApp enquiries</b> for bridal and party bookings.</li><li><b>Wedding season:</b> brides start looking early, so keep your card ready to forward in family WhatsApp groups.</li></ul>`,
    feats: ['Photo gallery of your work', 'Services and timings', 'WhatsApp and Call buttons', 'Google review QR for the counter', 'Festival offer cards', 'Hindi and English'],
    faq: [['Can I work from home and hide my address?', 'Yes. Show only your area or leave the address out; customers can still call or WhatsApp.']],
    rel: ['google-review-qr', 'greeting-cards', 'digital-visiting-card-for-shops', 'wedding-invitation-card'] },

  restaurants: { mock: 'food',
    title: 'Digital Card & Menu Link for Restaurants & Sweet Shops | LiveCard.in',
    desc: 'Free digital visiting card for restaurants, dhabas, cafés and sweet shops: menu, timings, map, WhatsApp orders and table QR. रेस्टोरेंट और मिठाई की दुकान के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Restaurants and Sweet Shops',
    lead: 'Hungry customers decide fast. A LiveCard link with your menu, today’s offer, timings and a WhatsApp order button lets them order or find you in one tap, from a table QR, a parcel bag or a forwarded message.',
    hi: 'रेस्टोरेंट, ढाबा, कैफ़े और मिठाई की दुकान के लिए फ़्री डिजिटल कार्ड: मेन्यू, समय, रास्ता और WhatsApp पर ऑर्डर का बटन।',
    secTitle: 'Where the QR works hardest',
    sec: `<ul class="f"><li><b>Table and counter:</b> guests scan to save your number for home delivery.</li><li><b>Parcel bags and boxes:</b> repeat orders come straight to you on WhatsApp.</li><li><b>Menu:</b> add items with a free <a href="/dyname/mini-store/">mini store</a> so customers pick before messaging.</li><li><b>Festival orders:</b> send sweet box and catering offers with <a href="/dyname/greeting-cards/">offer cards</a>.</li><li><b>Reviews:</b> a <a href="/dyname/google-review-qr/">Google review QR</a> near the billing counter.</li></ul>`,
    feats: ['Menu, timings and today’s offer', 'WhatsApp order and Call buttons', 'Map button for walk-in customers', 'QR for tables, bags and boxes', 'Free mini store for item ordering', 'Hindi and English'],
    faq: [['Can I change the menu or rates daily?', 'Yes. Edit any time; the same QR and link show the new menu.']],
    rel: ['mini-store', 'google-review-qr', 'greeting-cards', 'digital-visiting-card-haridwar'] },

  'insurance-agents': { mock: 'agent',
    title: 'Digital Visiting Card for Insurance & LIC Agents – Free | LiveCard.in',
    desc: 'Free digital visiting card for insurance, LIC and mutual fund advisors: services, contact buttons, save-contact and follow-up reminders. इंश्योरेंस एजेंट के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Insurance and LIC Agents',
    lead: 'Insurance is sold on trust and remembered at renewal time. A LiveCard card helps every client save your number with your name and services, so when they need a new policy or a claim, they call you.',
    hi: 'इंश्योरेंस, LIC और म्यूचुअल फ़ंड सलाहकार के लिए फ़्री डिजिटल विज़िटिंग कार्ड। क्लाइंट आपका नंबर नाम के साथ सेव करे और ज़रूरत पर सीधे कॉल करे।',
    secTitle: 'A card that stays in the client’s phone',
    sec: `<ul class="f"><li><b>Your services:</b> life, health, motor or other areas you advise on.</li><li><b>Save-contact button</b> so clients store your number correctly.</li><li><b>Follow-ups:</b> note calls and set reminders in <a href="/dyname/crm/">Mini CRM &amp; FollowUp</a>.</li><li><b>Festival greetings</b> with your name to stay in touch through the year.</li></ul><p>Show only the details your company allows you to publish, and keep clients’ policy details off your public card.</p>`,
    feats: ['Name, photo, company tie-ups you are allowed to show', 'Call, WhatsApp, email and save-contact', 'Festival greeting cards with your name', 'Follow-up reminders for calls', 'QR for your visiting slip or diary', 'Hindi and English'],
    faq: [['Can I share my card in WhatsApp groups?', 'Yes. Share the link anywhere; it shows a preview with your name and photo.']],
    rel: ['crm', 'free-greeting-card', 'digital-visiting-card-for-property-dealers', 'online-visiting-card'] },

  'electricians-plumbers': { mock: 'repair',
    title: 'Digital Visiting Card for Electricians, Plumbers & Repair | LiveCard.in',
    desc: 'Free digital visiting card for electricians, plumbers, AC and mobile repair: services, area, call and WhatsApp buttons, QR sticker. इलेक्ट्रीशियन, प्लंबर के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Electricians, Plumbers and Repair Services',
    lead: 'Home service work comes from word of mouth. After every job, the customer should have your number saved with your name and work, so the next call and the neighbour’s call come to you. A LiveCard card does that in one tap.',
    hi: 'इलेक्ट्रीशियन, प्लंबर, AC, RO, मोबाइल और बाकी रिपेयर वालों के लिए फ़्री डिजिटल कार्ड। काम के बाद ग्राहक को लिंक भेजिए, अगली बार कॉल आपको आएगी।',
    secTitle: 'Get the next job, not just this one',
    sec: `<ul class="f"><li><b>Services and area:</b> wiring, inverter, AC, RO, plumbing, and the colonies you cover.</li><li><b>Send after each job</b> on WhatsApp so the customer saves your number.</li><li><b>QR sticker</b> near the meter board, inverter or AC unit you serviced.</li><li><b>Photos of your work</b> to show quality.</li></ul>`,
    feats: ['Services and areas covered', 'Call, WhatsApp and save-contact buttons', 'QR sticker for appliances and meter boards', 'Work photos', 'No shop address needed', 'Hindi and English'],
    faq: [['I do not have a shop. Can I still make a card?', 'Yes. Leave the address out and show your service area instead.']],
    rel: ['digital-visiting-card-delhi', 'digital-visiting-card-for-shops', 'car-call-qr', 'online-visiting-card'] }
};

export const LOCAL = [
  ...Object.entries(C).map(([k, c]) => city(`digital-visiting-card-${k}`, c)),
  ...Object.entries(B).map(([k, b]) => biz(`digital-visiting-card-for-${k}`, b))
];

export const LOCAL_NAMES = {
  ...Object.fromEntries(Object.entries(C).map(([k, c]) => [`digital-visiting-card-${k}`, `Visiting Card in ${c.name}`])),
  'digital-visiting-card-for-doctors': 'For Doctors & Clinics',
  'digital-visiting-card-for-shops': 'For Shops',
  'digital-visiting-card-for-property-dealers': 'For Property Dealers',
  'digital-visiting-card-for-coaching-institutes': 'For Coaching & Tutors',
  'digital-visiting-card-for-beauty-parlour': 'For Beauty Parlours',
  'digital-visiting-card-for-restaurants': 'For Restaurants',
  'digital-visiting-card-for-insurance-agents': 'For Insurance Agents',
  'digital-visiting-card-for-electricians-plumbers': 'For Electricians & Plumbers',
  'mini-store': 'Mini Store', 'corporate-visiting-cards': 'Corporate Cards'
};
